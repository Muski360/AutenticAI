# Testes de consumo da API

Execução em 4 de dezembro de 2026, com PostgreSQL 16 em uma instância local isolada e Node.js 22. As entradas eram sintéticas. Os testes do Worker simularam os provedores e verificaram a resposta HTTP e a ordem das chamadas.

## Comparação

| Entrada | Esperado na revisão | Obtido antes | Obtido depois |
| --- | --- | --- | --- |
| Oito envios simultâneos da mesma conta Plus e do mesmo conteúdo. | Uma admissão e sete duplicados. | Oito admissões e oito débitos, antes de salvar o histórico. | Uma admissão, sete duplicados e zero débitos enquanto a reserva ficou aberta. |
| Quatro contas concorrentes quando restava uma admissão no teto global. | Uma admissão, três recusas. | A versão anterior aplicava limites de conta e rede, sem teto global. | Uma admissão e três recusas. Os testes do Worker confirmaram `429` antes dos provedores. |
| Provedor lança `429`, salvamento falha ou a conexão se perde depois de salvar. | Liberar a cota reservada apenas quando o relatório não foi salvo. Repetir estorno ou salvamento sem duplicar o débito. | A reserva já debitava a conta e não havia operação de estorno. | Salvar e debitar confirmaram juntos. O estorno repetido teve efeito único e o estorno posterior ao salvamento preservou o débito. |
| Rede Gratuito com a última vaga reservada, conta Plus na mesma rede e reserva que vence. | Bloquear outro Gratuito enquanto a vaga estiver ocupada. Admitir Plus sujeito aos limites técnicos. Expirar a reserva abandonada. | A rede era debitada na reserva; Plus já ficava isento da cota de rede. | O Gratuito bloqueou durante a reserva e liberou após estorno. Plus ultrapassou a rede cheia. A reserva vencida ficou sem débito e foi rejeitada no salvamento. |
| Envio novo em menos de 10 segundos, reenvio após sucesso e configuração global inválida. | Recusar antes dos provedores e informar quando repetir, se houver prazo conhecido. | Os casos estavam sujeitos apenas às cotas comerciais e de rede. | Os dois envios receberam `429` com `Retry-After` aplicável. Configuração inválida retornou `503`. |

Os lotes de oito sessões locais levaram 117 ms antes e 114 ms depois. O lote global de quatro sessões levou 81 ms. Os tempos incluem a abertura das conexões pelo `psql`. Servem como registro da execução, sem estimar latência em produção.

Na revisão do salvamento, uma sessão manteve a trava global enquanto outra tentou gravar sem reserva ou com reserva alheia. Antes da checagem antecipada, os dois pedidos esperaram até o limite de 150 ms e retornaram `57014`. Depois, ambos retornaram `PZ002` dentro do prazo, enquanto a trava ainda estava ocupada. Dois salvamentos simultâneos da mesma reserva válida devolveram o mesmo ID e confirmaram um único débito.

## Controle aplicado

Cada conta pode iniciar uma análise a cada 10 segundos e manter uma em andamento. Reenvios do mesmo texto ou dos mesmos bytes de imagem são bloqueados enquanto a reserva estiver ativa ou por 30 segundos após o sucesso. A deduplicação usa HMAC com a conta e o tipo de entrada. A tabela guarda os hashes, sem copiar o texto ou o print. As linhas anteriores a ontem são removidas em uma admissão posterior.

O teto `ANALYSIS_DAILY_LIMIT` é compartilhado entre os planos e usa o dia de Brasília. O padrão de 100 admite até 400 chamadas da Groq e 200 buscas básicas da Tavily correspondentes às tentativas aceitas no dia. Use `0` para pausar admissões. As tentativas que falham também ocupam o teto global, pois podem ter usado o provedor. Os totais de conta e rede consideram análises salvas. A reserva é temporária e libera a vaga em até cinco minutos se o Worker for interrompido.

O caminho de sucesso conserva uma chamada ao banco para reservar e outra para salvar. Em caso de erro, o Worker tenta estornar com uma chamada adicional. O banco serializa as três operações de cota em transações curtas. O tempo de processamento da Groq e da Tavily fica fora dessas transações. [Travas transacionais do PostgreSQL](https://www.postgresql.org/docs/16/explicit-locking.html#ADVISORY-LOCKS)

## Verificação

Os três testes automatizados do Worker para consumo, as asserções em PostgreSQL local e o empacotamento em simulação passaram. Os testes incluíram autorização de RPC, separação entre contas, falha de gravação, expiração e preservação do saldo ao excluir o histórico. A execução usou um banco isolado e respostas simuladas, sem chamadas pagas aos provedores. [Testes do Worker](../../../system/backend/api/consumo.test.js) · [Testes SQL](../../../system/backend/supabase/tests/consumo_api.sql) · [Migração](../../../system/backend/supabase/migrations/20261204000000_reservas_verificacao.sql)

O teto controla admissões neste Worker. A disponibilidade também depende dos limites de tokens, da janela de cada provedor e de usos da mesma conta fora do AutenticAI. O serviço pode devolver um prazo de espera menor que o intervalo técnico interno. Os clientes recebem `429` e `Retry-After` quando o prazo é conhecido. A resolução de funções sobrecarregadas segue o contrato do PostgREST e o transporte contra uma instância remota ficou fora desta execução. [Funções sobrecarregadas no PostgREST](https://docs.postgrest.org/en/stable/references/api/functions.html#overloaded-functions)

Na revisão da metodologia, as etapas textuais passaram a usar esforço de raciocínio alto. O teto de chamadas por análise segue igual. No teste com texto longo, a Groq respondeu `429` quando as etapas combinadas atingiram a cota de 8.000 tokens por minuto da conta de teste. O Worker não repete chamadas automaticamente. [Medições com os provedores](../analise/metodologia_analise.md)
