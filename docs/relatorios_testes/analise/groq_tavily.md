# Testes com Groq e Tavily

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
