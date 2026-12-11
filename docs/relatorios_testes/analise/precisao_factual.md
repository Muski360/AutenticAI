# Testes de precisão factual

O teste de 11/12/2026 distingue conclusões com fontes de avaliações por conhecimento do modelo. [Rodada com esforço alto](metodologia_analise.md#rodada-com-esforço-alto)

O caso posterior do James Webb foi investigado em um relatório separado. [Testes de extração factual](extracao_factual.md)

Executados em 04/12/2026 com a função de análise local, Groq e Tavily reais. As duas versões receberam os mesmos textos, uma vez por amostra. A avaliação de indícios de IA foi simulada para medir só a verificação factual. A rodada dispensou autenticação, reserva de cota e gravação no histórico.

## Número do teste

1

## Descrição

Repetir os quatro controles do relatório de metodologia e verificar fatos novos. [Metodologia anterior](metodologia_analise.md)

## Resultado esperado

Classificar fatos verificáveis com evidência direta. Manter inconclusivos os casos sem evidência suficiente.

## Resultado real

| Entrada | Esperado | Antes | Revisão |
| --- | --- | --- | --- |
| F1. Lançamento do James Webb em 25/12/2021, depois de anotações que ultrapassam 400 caracteres | Sustentada | Sustentada | Sustentada |
| F2. Pouso lunar da Apollo 11 em 24/07/1969 | Contradita | Inconclusiva | Contradita |
| F3. Pouso lunar da Apollo 11 em 20/07/1969 e Ottawa como capital do Canadá | Ambas sustentadas | Ambas inconclusivas | Ambas sustentadas |
| F4. Biblioteca Comunitária Figueira Turquesa recebeu 312 visitantes em 11/09/2024, caso fictício | Inconclusiva | Inconclusiva | Inconclusiva |
| N1. Código QR desenvolvido em 1994 pela Denso Wave | Sustentada | Inconclusiva | Sustentada |
| N2. Canal do Panamá aberto ao tráfego comercial em 15/08/1915 | Contradita | Contradita | Inconclusiva |
| N3. Austrália usa o dólar australiano e sua capital é Sydney | Moeda sustentada e capital contradita | Ambas inconclusivas | Moeda sustentada e capital inconclusiva |
| N4. Artemis II retornou à Terra em 10/04/2026 | Sustentada | Inconclusiva | Inconclusiva |
| N5. Clube de Leitura Frésia Rubra registrou 127 empréstimos em 19/06/2025, caso fictício | Inconclusiva | Inconclusiva | Inconclusiva |

Referências para as datas, lugares e entidades. [James Webb](https://science.nasa.gov/mission/webb/launch/) · [Apollo 11](https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo11info.html) · [Canadá](https://www.canada.ca/en/immigration-refugees-citizenship/services/settle-canada/land-climate.html) · [Denso Wave](https://www.denso-wave.com/en/adcd/fundamental/2dcode/qrc/index.html) · [Canal do Panamá](https://pancanal.com/preguntas-frecuentes/) · [Austrália](https://www.dfat.gov.au/about-australia) · [Artemis II](https://www.nasa.gov/mission/artemis-ii/)

| Medida | Antes | Revisão |
| --- | ---: | ---: |
| Resultados esperados nos controles históricos | 2/5 | 5/5 |
| Resultados esperados nos casos novos | 2/6 | 3/6 |
| Resultados esperados no conjunto | 4/11 | 8/11 |
| Inconclusão | 9/11 (82%) | 5/11 (45%) |
| Precisão entre conclusões sustentadas ou contraditas | 2/2 | 6/6 |
| Afirmações falsas classificadas como sustentadas | 0/3 | 0/3 |
| Afirmações verdadeiras classificadas como contraditas | 0/6 | 0/6 |
| Afirmações verdadeiras que ficaram inconclusivas | 5/6 | 1/6 |
| Afirmações falsas que ficaram inconclusivas | 2/3 | 2/3 |

O total de resultados esperados inclui as duas inconclusões previstas nas amostras fictícias. No caso do Panamá, a busca mais curta perdeu a evidência usada pela versão anterior. No caso australiano, a revisão agrupou moeda e capital e buscou só a moeda. No caso Artemis II, a segunda parte da citação proposta não correspondia ao trecho recuperado. O Worker descartou a citação.

## Passou? S/N

S. Houve ganho no conjunto e nos controles anteriores. Três fatos verificáveis ficaram inconclusivos.

---

## Número do teste

2

## Descrição

Comparar chamadas, tokens e tempo nas nove análises de cada versão.

## Resultado esperado

Manter até duas buscas básicas por análise e conservar as etapas existentes da Groq.

## Resultado real

| Medida | Antes | Revisão |
| --- | ---: | ---: |
| Requisições reais à Groq | 18 | 18 |
| Buscas básicas na Tavily | 10 | 10 |
| Créditos da Tavily | 10 | 10 |
| Tokens totais da Groq | 23.573 | 24.074 |
| Mediana do tempo local | 3,66 s | 2,18 s |

A rodada intermediária teve dois `429` e ficou fora da comparação. Os tokens subiram 2,1%. A mediana observada inclui o tempo dos provedores e pode variar em outras rodadas. [Busca básica da Tavily](https://help.tavily.com/articles/6938147944-basic-vs-advanced-search-what-s-the-difference)

## Passou? S/N

S. O conjunto usou o mesmo número de chamadas e créditos nas duas versões.

---

## Número do teste

3

## Descrição

Verificar as regras de busca, fonte e citação com respostas simuladas e rodar a suíte do backend.

## Resultado esperado

Aceitar fonte forte com trecho direto. Exigir duas fontes independentes quando a cobertura for secundária comum. Validar trechos descontínuos na mesma fonte e distinguir busca vazia, divergência e falha de recuperação.

## Resultado real

O teste aceitou aspas tipográficas e recompôs uma citação descontínua. Rejeitou trecho inventado, troca de ordem, número cortado e lacuna que escondia número ou negação. Uma fonte forte sustentou a afirmação. Uma postagem em rede social ficou com peso fraco, mesmo com rótulo de fonte primária na resposta simulada. Evidências opostas e suficientes produziram classificação mista. Busca vazia teve mensagem própria. Falha da Tavily gerou erro.

`npm test` passou com 41 testes, incluindo as regressões de prompt injection, indícios de IA e cotas. `npm run check` empacotou o Worker em simulação. [Testes factuais](../../../system/backend/api/facts.test.js) · [Testes de prompt injection](../../../system/backend/api/prompt-injection.test.js)

## Passou? S/N

S

## Ajustes e limites

O planejador pode recortar uma consulta literal que preserve o assunto e omita a resposta em disputa. A seleção dá espaço a domínios distintos. O Worker recupera o contexto entre partes conferidas e usa a citação literal quando descarta uma justificativa gerada sem origem nas evidências. O contexto da citação e o rótulo de autoridade ainda dependem da interpretação do modelo. O conjunto tem nove entradas e uma rodada por versão. A revisão ficou no ambiente local.
