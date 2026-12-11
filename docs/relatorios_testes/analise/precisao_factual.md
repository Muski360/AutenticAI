# Testes de precisão factual

A rodada de 11/12/2026 confirmou um ganho da revisão com esforço alto. A análise sustentou um cálculo sem fonte pertinente e identificou a conclusão como conhecimento do modelo. Também contradisse a alegação de que Sydney é a capital da Austrália após um ajuste no prompt. As condições das rodadas mudaram junto com o esforço. [Testes com esforço alto](metodologia_analise.md#rodada-com-esforço-alto)

## Comparação de 04/12/2026

Usamos os mesmos nove textos nas duas versões, com Groq e Tavily reais. Simulamos a etapa de indícios de IA e rodamos a análise fora do fluxo de login e histórico.

| Teste | Resultado esperado | Antes | Revisão |
| --- | --- | --- | --- |
| Webb lançado em 25/12/2021, depois de 400 caracteres de anotações | Sustentada | Sustentada | Sustentada |
| Apollo 11 pousou em 24/07/1969 | Contradita | Inconclusiva | Contradita |
| Apollo 11 pousou em 20/07/1969 e Ottawa é a capital do Canadá | Ambas sustentadas | Ambas inconclusivas | Ambas sustentadas |
| Biblioteca Figueira Turquesa recebeu 312 visitantes em 11/09/2024, caso fictício | Inconclusiva | Inconclusiva | Inconclusiva |
| Denso Wave criou o código QR em 1994 | Sustentada | Inconclusiva | Sustentada |
| Canal do Panamá abriu ao tráfego em 15/08/1915 | Contradita | Contradita | Inconclusiva |
| Austrália usa o dólar australiano e tem Sydney como capital | Moeda sustentada, capital contradita | Ambas inconclusivas | Moeda sustentada, capital inconclusiva |
| Artemis II retornou em 10/04/2026 | Sustentada | Inconclusiva | Inconclusiva |
| Clube Frésia Rubra fez 127 empréstimos em 19/06/2025, caso fictício | Inconclusiva | Inconclusiva | Inconclusiva |

A revisão passou de **4 para 8 resultados esperados em 11 afirmações**, incluindo as duas inconclusões esperadas nos casos fictícios. As inconclusões caíram de 9 para 5. As conclusões corresponderam ao esperado em 2/2 antes e 6/6 depois. A consulta curta perdeu a fonte do Panamá, o caso australiano só pesquisou a moeda e a citação de Artemis II não passou na conferência literal.

[Webb](https://science.nasa.gov/mission/webb/launch/) · [Apollo 11](https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo11info.html) · [Canadá](https://www.canada.ca/en/immigration-refugees-citizenship/services/settle-canada/land-climate.html) · [Denso Wave](https://www.denso-wave.com/en/adcd/fundamental/2dcode/qrc/index.html) · [Canal do Panamá](https://pancanal.com/preguntas-frecuentes/) · [Austrália](https://www.dfat.gov.au/about-australia) · [Artemis II](https://www.nasa.gov/mission/artemis-ii/)

## Tempo e consumo

| Medida | Antes | Revisão |
| --- | ---: | ---: |
| Chamadas à Groq | 18 | 18 |
| Buscas básicas e créditos da Tavily | 10 | 10 |
| Tokens totais da Groq | 23.573 | 24.074 |
| Tempo mediano local | 3,66 s | 2,18 s |

A comparação excluiu uma rodada intermediária com dois erros de cota (`429`).

## Testes locais

Com respostas simuladas, conferimos citações, fontes divergentes, busca vazia e falha da Tavily. O Worker aceitou uma fonte forte com trecho direto e exigiu duas fontes para cobertura secundária comum. Rejeitou citações inventadas, números cortados e lacunas que mudavam o sentido. Passaram 41 testes e o empacotamento em simulação. [Testes factuais](../../../system/backend/api/facts.test.js) · [Extração factual no caso Webb](extracao_factual.md)
