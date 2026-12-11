# Testes de consumo da API

Em 04/12/2026, testamos reservas em PostgreSQL 16 local e a ordem das chamadas no Worker, com provedores simulados.

| Caso | Antes | Revisão |
| --- | --- | --- |
| Oito envios iguais da mesma conta Plus ao mesmo tempo | Oito admissões e débitos antes do salvamento. | Uma admissão, sete duplicatas e zero débitos enquanto a reserva estava aberta. |
| Quatro contas disputam a última vaga do serviço | Havia limite por conta e rede. | Uma admissão e três recusas com `429`, antes dos provedores. |
| Provedor falha, gravação falha ou conexão cai depois de salvar | A reserva já debitava a conta. | Débito e salvamento acontecem juntos. Repetir o salvamento retorna o mesmo ID. O estorno libera apenas reservas abertas. |
| Rede Gratuito cheia, conta Plus na mesma rede e reserva vencida | A reserva debitava a rede. Plus já tinha isenção da cota de rede. | Gratuito volta a ter vaga após estorno. Plus entra sujeito aos limites técnicos. Reserva vencida fica sem débito. |
| Novo envio em menos de 10 s, reenvio após sucesso e configuração inválida | Valia a cota comercial e de rede. | Os envios recebem `429` e o prazo de espera quando conhecido. A configuração inválida recebe `503`. |

O lote de oito sessões levou 117 ms antes e 114 ms na revisão. Quatro contas disputando a última vaga levaram 81 ms. Esses tempos incluem a abertura das conexões locais. Com a trava global ocupada, pedidos sem reserva ou com reserva de outra conta passaram a receber o erro de reserva `PZ002` antes de atingir o limite de 150 ms.

## Regras verificadas

- Uma análise por conta ao mesmo tempo, com intervalo mínimo de 10 s. Envio idêntico fica bloqueado durante a reserva e por 30 s após o sucesso.
- O total global conta tentativas admitidas, inclusive falhas. Conta e rede debitam só análises salvas. Uma reserva interrompida libera a vaga em até cinco minutos.
- O padrão de 100 admissões diárias equivale a até 400 chamadas da Groq e 200 buscas da Tavily. O dia segue o horário de Brasília. `ANALYSIS_DAILY_LIMIT=0` pausa admissões.

Passaram os três testes do Worker, os testes SQL e o empacotamento em simulação. Os testes também conferiram acesso entre contas e a preservação do consumo após excluir uma análise. [Testes do Worker](../../../system/backend/api/consumo.test.js) · [Testes SQL](../../../system/backend/supabase/tests/consumo_api.sql) · [Migração de reservas](../../../system/backend/supabase/migrations/20261204000000_reservas_verificacao.sql)

## Esforço alto na Groq

O teto de quatro chamadas da Groq e duas buscas da Tavily por análise se manteve. Na conta usada no teste real, as etapas de textos longos atingiram 8.000 tokens por minuto e a Groq respondeu `429`. O Worker informa o prazo disponível e deixa a nova tentativa com o usuário. [Medições com os provedores](../analise/metodologia_analise.md)

## Consumo nos níveis Leve e Médio

O Leve usa até quatro chamadas normais à Groq com print. O Médio usa até três chamadas ao Gemini, mais a transcrição na Groq quando houver print. O Worker permite uma correção por análise na Groq para `400` de geração ou `413` textual. Duas consultas idênticas consomem uma busca na Tavily.

No reteste real do texto longo, a Groq concluiu a seleção e a checagem factual. Os indícios atingiram a cota e receberam `429` com `Retry-After: 26`. O Worker salvou o resultado factual com os indícios indisponíveis. A sessão e o salvamento estavam simulados nessa rodada. [Resultados e consumo real](../analise/groq_tavily.md#esforços-leve-e-médio)
