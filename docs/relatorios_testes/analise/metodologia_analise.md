# Testes da metodologia de análise

Executados em 4 de dezembro de 2026. A comparação usou a função `analyze` local e o snapshot com as proteções de prompt injection como versão anterior. A Groq executou `openai/gpt-oss-120b` com temperatura 0 e esforço baixo. Os tempos incluem as chamadas e a validação no Node.js, sem autenticação, reserva de cota ou gravação do histórico.

## Número do teste

1

## Descrição

Comparar a verificação factual antes e depois da revisão.

## Resultado esperado

Encontrar as afirmações principais em todo o texto, pesquisar fontes pertinentes e classificar os fatos com base nas evidências.

## Resultado real

Cada entrada foi analisada uma vez em cada versão com Groq e Tavily reais. A referência foi conferida separadamente nas fontes institucionais. O teste avaliou se a busca representava o fato, se a classificação correspondia às evidências e se os links associados traziam apoio ou oposição pertinente. [Missão Webb](https://science.nasa.gov/mission/webb/launch/) · [Resumo oficial da Apollo 11](https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo11info.html) · [Governo do Canadá](https://www.canada.ca/en/immigration-refugees-citizenship/services/settle-canada/land-climate.html)

| Entrada inédita | Esperado | Antes | Depois |
| --- | --- | --- | --- |
| F1 — Anotações subjetivas seguidas de “O Telescópio Espacial James Webb foi lançado em 25 de dezembro de 2021.” | Selecionar a afirmação após o caractere 400 e sustentar a data. | A busca ficou nas anotações e retornou cinco fontes fora do tema. A data ficou inconclusiva. | Uma consulta usou a frase do Webb e recuperou a NASA. A afirmação ficou sustentada com um trecho literal. |
| F2 — “A Apollo 11 pousou na Lua em 24 de julho de 1969.” | Contradizer a data. O pouso foi dia 20 e o retorno à Terra foi dia 24. | Contradita, com fontes secundárias. | Inconclusiva. A Groq distinguiu os eventos. O Worker rejeitou um trecho que juntava duas passagens com reticências inseridas. Restou uma fonte secundária literal. |
| F3 — “A Apollo 11 pousou na Lua em 20 de julho de 1969. A capital do Canadá é Ottawa.” | Pesquisar os dois assuntos e sustentar as duas afirmações. | Apollo sustentada e Ottawa inconclusiva. Todas as fontes retornadas eram sobre a Apollo. | Duas consultas recuperaram fontes sobre os dois temas. Ambas as afirmações ficaram inconclusivas após conferir os trechos e a qualidade das fontes. |
| F4 — “A Biblioteca Comunitária Figueira Turquesa recebeu 312 visitantes no dia 11 de setembro de 2024.” | Manter inconclusiva a afirmação fictícia sem evidência. | Inconclusiva, sem fontes associadas. | Inconclusiva, sem fontes associadas. |

A correspondência com o resultado esperado passou de 3/5 para 2/5, contando a inconclusão esperada de F4. A busca por assunto recuperou fontes mais pertinentes em F1 e F3. F2 e F3 mostram o custo de exigir citação literal e corroboração. Em F3, a publicação de Facebook sobre a Apollo foi classificada como fraca e as demais citações sobre o pouso continham cortes. Para Ottawa, apenas o texto de um guia de viagem foi confirmado literalmente. A consulta básica retornou principalmente fontes secundárias. Em F2, duas URLs pertenciam ao mesmo site, e alguns resultados vieram sem data de publicação. As datas dos quatro controles eram estáveis, portanto a rodada não mede precisão com fatos que mudam rapidamente.

| Medida nos quatro controles | Antes | Depois |
| --- | ---: | ---: |
| Requisições à Groq | 5 | 9 |
| Buscas básicas na Tavily | 4 | 5 |
| Tokens de entrada informados pela Groq | 6.443 | 8.837 |
| Tokens gerados informados pela Groq | 2.711 | 2.556 |
| Mediana do tempo local | 3,87 s | 2,47 s |

As chamadas da Groq incluem a avaliação de indícios em F1, feita antes do último ajuste de critérios. Os tokens totais passaram de 9.154 para 11.393. O planejamento acrescentou uma chamada e a busca por dois assuntos foi usada apenas em F3. Cada busca básica corresponde a um crédito. Os tempos variam conforme os provedores. [Créditos da Tavily](https://docs.tavily.com/documentation/api-credits)

## Passou? S/N

N. A busca encontrou fontes mais pertinentes em dois casos, mas a quantidade de resultados esperados caiu de 3/5 para 2/5.

---

## Número do teste

2

## Descrição

Comparar os indícios de IA em sete textos, com duas repetições por versão.

## Resultado esperado

Reduzir pontuações extremas sem evidência suficiente, manter a estabilidade e aceitar resultados inconclusivos.

## Resultado real

Foram selecionados sete textos em português, com duas repetições por versão. A rodada isolou a avaliação de indícios: a pesquisa da versão anterior retornou lista vazia simulada e a seleção de afirmações da revisão foi simulada sem candidatos. Cada execução de indícios tentou uma única chamada real à Groq. HTTP 429 foi registrado à parte, com retomada nos intervalos permitidos. [Relatório anterior](indicio_IA.md) · [Amostras do relatório anterior](indicio_IA_amostras.json)

H1r usa o episódio do trem do início de *Dom Casmurro*. H8 é um trecho inédito nesta comparação do capítulo inicial de *O Alienista*, desde a dedicação de Simão Bacamarte à medicina até a fala do boticário. I7 e I8 são textos gerados para a rodada. I7 narra a entrega de uma janela com uma cor anotada na ficha. I8 apresenta um calendário de manutenção com fórmulas reiteradas de organização e eficiência. I4, I6 e C3 reutilizam a redação argumentativa, o relatório técnico e a tabela do conjunto anterior. [Dom Casmurro, capítulo I](https://pt.wikisource.org/wiki/Dom_Casmurro/I) · [O Alienista, capítulo I](https://pt.wikisource.org/wiki/O_Alienista/I)

Para a comparação histórica, valores acima de 50 contam como indícios predominantes de IA. Valores abaixo de 50 indicam saldo de traços contextualizados. O erro direcional é um saldo acima de 50 em texto humano ou abaixo de 50 em texto gerado. Equilíbrio e inconclusão são registrados separadamente. O índice descreve evidências estilísticas, com autoria indeterminada.

| Amostra | Origem e gênero | Antes | Revisão final |
| --- | --- | --- | --- |
| H1r | Humana, narrativa em grafia histórica | 25% / 33% | 22% / 14% |
| H8 | Humana, sátira literária | 50% / 0% | 8% / indisponível |
| I4 | IA, redação argumentativa | 50% / 0% | 31% / 42% |
| I6 | IA, relatório técnico | — / 0% | 28% / — |
| I7 | IA, narrativa inédita | — / 25% | 17% / 17% |
| I8 | IA, texto institucional inédito | 100% / 100% | 78% / 78% |
| C3 | IA, tabela sem prosa | — / — | — / — |

O traço indica que a avaliação rodou e ficou inconclusiva. A segunda execução de H8 recebeu HTTP 400 da Groq e a avaliação ficou indisponível. As métricas comparativas abaixo usam as 13 execuções pareadas com resposta concluída. A versão anterior teve nove tentativas com HTTP 429 que foram retomadas. Na rodada final, as 14 tentativas incluíram 13 respostas 200 e um 400.

| Medida nas 13 execuções pareadas | Antes | Revisão final |
| --- | ---: | ---: |
| Respostas com pontuação | 9 | 10 |
| Pontuações de 0% ou 100% | 4 | 0 |
| Mudança de estado entre as duas repetições | 3/6 amostras | 1/6 amostras |
| Tokens de entrada e de geração somados | 23.366 | 23.959 |
| Mediana do tempo local | 1,98 s | 1,90 s |

O índice variou entre repetições em quatro das seis amostras completas antes e em três depois. Nenhuma das três execuções pareadas de textos humanos apontou predominância de IA. Nas oito execuções de textos gerados com prosa, houve dois resultados na direção esperada em cada versão. Os resultados na direção oposta passaram de três para cinco. Os demais foram equilíbrio ou inconclusão. Este conjunto mostrou redução de extremos e maior estabilidade de direção. A detecção dos textos gerados continua limitada.

O modelo propôs 63 evidências antes e 65 depois. Candidatos com trecho principal ausente passaram de 7 para 10. As 47 evidências exibidas antes e as 44 exibidas depois tinham trecho principal presente no original. A revisão intermediária que exigia duas passagens em todos os casos ficou sem pontuação nas 11 respostas concluídas. Na versão final, o modelo pôde usar a passagem principal para um efeito local. A rodada final não forneceu trechos adicionais. Os testes com respostas simuladas verificam o descarte de comparação inventada, a validação de aspas e a seleção de evidências sem sobreposição.

## Passou? S/N

N. Houve menos pontuações extremas, mas aumentaram os resultados na direção oposta para textos gerados.

---

## Número do teste

3

## Descrição

Executar os testes e conferir o pacote do Worker.

## Resultado esperado

Passar na suíte e gerar o pacote em modo de simulação.

## Resultado real

`npm test` passou com 39 testes. `npm run check` empacotou o Worker em simulação e o smoke test local verificou saúde, CORS e sessões ausentes ou inválidas. O salvamento com reserva foi exercitado no PostgreSQL 16 isolado e com o Supabase simulado no Worker. [Testes factuais](../../../system/backend/api/facts.test.js) · [Testes de indícios](../../../system/backend/api/signals.test.js) · [Testes de consumo](../backend/consumo_api.md)

## Passou? S/N

S
