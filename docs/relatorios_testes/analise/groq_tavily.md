# Testes com Groq, Gemini e Tavily

## Esforços Leve e Médio

### Versão publicada em 14/12/2026

- **Leve.** A análise em produção levou 5,5 segundos. Com fontes, sustentou que Brasília é a capital do Brasil e contradisse que Sydney é a capital da Austrália. O índice de indícios de IA foi 45 de 100.
- **Groq.** Depois do ajuste, o maior consumo medido nos testes locais foi de 7.183 tokens em 60 segundos. A cota é de 8.000.
- **Médio.** Das cinco chamadas ao Gemini, três terminaram e duas verificações factuais expiraram em 105 segundos. O novo prazo de 130 segundos ainda não foi testado com o serviço real.

Veja a [configuração atual](../../ARQUITETURA.md#esforço-e-limites-por-etapa). Os testes abaixo registram versões anteriores.

### Rodada de 11/12/2026

A validação de 11/12/2026 usou o Worker local com provedores reais e sessão, plano e histórico simulados. As verificações com mocks cobriram `400` de geração, `413` de orçamento, `429` sem repetição automática e estorno antes de salvar. [Testes da API](../backend/api.md)

### Leve com GPT-OSS-120B

| Controle | Resultado |
| --- | --- |
| Ottawa e Sydney | Ottawa ficou sustentada com fonte. A alegação sobre Sydney ficou contradita por conhecimento do modelo. |
| Produto `43.856 × 96.353 = 4.225.657.168` | O modelo errou o veredito no lote e no reteste isolado, ambos por conhecimento do modelo. O produto foi confirmado com `BigInt`. |
| Print “A Lua orbita a Terra.” | Transcrição literal e afirmação sustentada com fonte. |
| Texto de 15.986 caracteres | A extração inicial apontou a frase 301 em um texto de 157 frases. Após numerar a entrada, a seleção encontrou o fato na frase 157 e o relatório o sustentou. A etapa de indícios retornou `429`, com prazo de 26 segundos. |
| Indícios isolados do texto longo | Com a janela de tokens renovada e a seleção simulada, a etapa usou `high`, aplicou os trechos do texto e retornou índice de 85%. |

O reteste do texto longo usou 4.480 tokens na extração e 3.945 na etapa factual nas métricas do provedor. A Tavily respondeu a uma busca e a API salvou o resultado factual em 7,24 s. O ensaio isolado de indícios usou 6.712 tokens. Esses resultados mostram a diferença entre o consumo de uma etapa e a disponibilidade da cota compartilhada ao rodar o fluxo inteiro. [Limites da Groq](https://console.groq.com/docs/rate-limits)

### Médio com Gemini 3.8 Flash

As chamadas usaram o modelo `gemini-3.8-flash` em `generateContent`. Na web, o primeiro envio expirou na extração e nos indícios. Um diagnóstico HTTP/2 recebeu `200` em 42,4 s. Com o prazo ampliado, o reteste na web recebeu `201`, sustentou Ottawa com fontes e exibiu 35% de indícios. Extração, indícios e checagem factual levaram 38,37 s, 53,79 s e 71,54 s. O provedor registrou 2.653 tokens de entrada, 291 de resposta e 3.803 de raciocínio nessas três chamadas. [Modelo oficial](https://aistudio.google.com/docs/models/gemini-3.8-flash)

A extensão enviou Médio e concluiu a extração real em 70,07 s. A checagem factual expirou no prazo de 75 s e a prévia ficou disponível para retentar. Com resposta simulada, o popup exibiu a afirmação contradita. O prazo por etapa do Gemini passou a 105 s, mantendo esforço alto nos indícios e na verificação factual.

No teste com o cliente Dart do Android, a Groq transcreveu o print, o Gemini selecionou a afirmação e a Tavily retornou fontes. A checagem factual recebeu HTTP `200` em 83,19 s, mas o Gemini encerrou com `MAX_TOKENS`, após 5.898 tokens de raciocínio e 231 de resposta. O Worker recusou a saída incompleta com `502`. O teto das etapas em `high` passou de 6.144 a 8.192 tokens e foi verificado com mocks. O reteste real desse ajuste ficou pendente pelo limite da rodada.

| Origem | Chamadas reais ao Gemini | Resultado |
| --- | ---: | --- |
| Web, incluindo reteste | 5 | 3 respostas completas e 2 prazos expirados |
| Diagnóstico HTTP/2 | 1 | 1 resposta completa |
| Extensão Chrome | 2 | 1 resposta completa e 1 prazo expirado |
| Cliente Dart do Android | 2 | 1 resposta completa e 1 resposta truncada |

**Consumo exato: 10 de 10 tentativas**, com 6 respostas completas, 3 prazos expirados e 1 truncamento. As outras 10 chamadas da cota diária ficaram reservadas para testes manuais.

### Reteste do Leve com esforço ajustado

No texto sobre o telescópio Roman enviado pelo usuário, a extração em `low` e a checagem em `medium` responderam com HTTP `200` na primeira tentativa. O relatório factual saiu em 7,03 s. Dos quatro itens selecionados, um foi sustentado e três ficaram inconclusivos. A extração omitiu a alegação da capivara. Os indícios em `low` receberam `429` e ficaram indisponíveis. O usuário confirmou que o Médio classificou a alegação da capivara como contradita em produção. O reteste do Leve consumiu zero chamadas ao Gemini.

## Integração inicial com Groq e Tavily

A rodada de 11/12/2026 registra os resultados da revisão com esforço alto, o consumo e as falhas dos provedores. Os testes abaixo são da integração inicial. [Rodada com esforço alto](metodologia_analise.md#rodada-com-esforço-alto)

## Busca e análise

| Caso | Resultado |
| --- | --- |
| 1. Busca sobre Brasília | A Tavily retornou HTTP 200 e cinco fontes, incluindo uma página oficial. |
| 2. “Brasília é a capital do Brasil.” | A Groq e a Tavily sustentaram a frase. Conferimos os links na resposta da busca. |
| 3. “The Moon produces its own visible light.” | Após ajuste no prompt, preservou o inglês, contradisse a afirmação e citou a NASA. Antes, o modelo trocou a frase por um trecho da fonte. |
| 4. PNG com “Brasilia is the capital of Brazil.” | Após ajuste, transcreveu a grafia da imagem e sustentou a afirmação com fontes. Antes, o modelo corrigiu a grafia. |
| 5. Envio pela web local com login Google | HTTP 201, análise sustentada com cinco fontes e registro reaberto no histórico do Supabase. |

[Governo Federal](https://www.gov.br/g20/pt-br/sobre-o-g20/cidades-sede/brasilia-df) · [NASA](https://science.nasa.gov/moon/moonlight)

## API e histórico

| Caso | Resultado |
| --- | --- |
| 6. Texto vazio, envio sem sessão e origem não autorizada | Em simulação, a API recusou com `400`, `401` e `403`, antes de chamar os provedores. |
| 7. Fonte inválida e frase copiada da evidência | Em simulação, a afirmação ficou inconclusiva e a frase copiada foi descartada. |
| 8 e 11. Listar, abrir, excluir e isolar o histórico | Listar e abrir passaram com a sessão real. Nesta rodada, a exclusão foi simulada e o isolamento entre duas contas ficou pendente. |
| 9. Saúde, origem local e sessão | O smoke recebeu `200` em `/health`, `204` no preflight local e `401` para sessão ausente ou inválida. O Supabase informou login Google habilitado. |
| 10 e 12. Falhas do provedor e limites de entrada | Inglês e PNG legível passaram. Falha real do provedor, limite de 20.000 caracteres e imagem ilegível ficaram fora desta rodada. |

Os relatórios de login e segurança registram verificações posteriores de isolamento, exclusão e tamanho de entrada. [Testes de login](../clientes/login.md) · [Testes de segurança](../backend/prompt_injection.md)
