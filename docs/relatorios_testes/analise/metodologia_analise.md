# Testes da metodologia de análise

## Rodada com esforço alto

Rodada local de 11/12/2026 com Groq (`openai/gpt-oss-120b`, esforço alto e temperatura 0) e Tavily reais. O teste chamou `analyze` diretamente no Node.js. A medição inclui a seleção, a busca, a análise e a validação do relatório. Autenticação, reserva de cota e gravação no histórico ficaram fora desta rodada.

### Diagnóstico sem espaçamento

A versão intermediária foi executada com o fluxo normal das chamadas. Depois de receber HTTP 429, o roteiro respeitou o intervalo informado pela Groq antes da próxima amostra. Os tempos incluem as chamadas e a validação local.

| Amostra | Resultado | Tempo |
| --- | --- | ---: |
| F1. A capital do Canadá é Ottawa. | Sustentada com fontes. As duas etapas da Groq completaram a geração. | 13,12 s |
| H1. Trecho de *Dom Casmurro*. | A análise de indícios recebeu HTTP 400 com `json_validate_failed`. A etapa factual recebeu HTTP 429 após a busca. | 15,04 s |
| I1. Nota institucional gerada por IA. | A Groq gerou os indícios, mas a etapa factual recebeu HTTP 429 após a busca. | 11,30 s |

A conta usada pela Groq tinha um limite de 8.000 tokens por minuto. H1 e I1 atingiram o limite dentro de cada análise. A rodada seguinte espaçou as chamadas à Groq no roteiro local e registrou a espera à parte. Todas as respostas dos provedores continuaram reais.

### Controles factuais com chamadas espaçadas

O roteiro repetiu a chamada de seleção de F2 quando o primeiro envio atingiu HTTP 429. Após completar F2, uma inspeção dos trechos detectou que o modelo tomou “Sua capital é Sydney” como menção à capital do país. O trecho recuperado vinha de um texto sobre estados e omitia o antecedente. O prompt passou a exigir a mesma entidade tanto no apoio quanto na oposição e a marcar referências ambíguas como insuficientes. F8 e o reteste de F2 usaram esse ajuste.

| Amostra | Esperado | Resultado |
| --- | --- | --- |
| F3. 137 × 289 = 39.593. | Sustentada. | Sustentada com uma tabela que trazia o cálculo exato. |
| F5. A NASA divulgou as primeiras imagens do Telescópio Espacial Nancy Grace Roman em 07/12/2026. | Sustentada com fontes. | Sustentada com trecho da NASA sobre a divulgação. O comunicado oficial confirma a data. |
| F2. A capital da Austrália é Sydney. | Contradita. | Primeiro inconclusiva. Após o ajuste, contradita com uma fonte que identifica Canberra como a capital nacional. |
| F6. O Laboratório de Nuvens Íris de Latão publicou um boletim com 314 registros em 10/12/2026, cenário fictício. | Inconclusiva. | Inconclusiva. A busca não encontrou base para a alegação. |
| F8. 43.856 × 96.353 = 4.225.657.168. | Sustentada por cálculo. | Sustentada por conhecimento do modelo, com justificativa e zero referências vinculadas à afirmação. |

F8 teve cinco resultados reais na Tavily, incluindo anúncios, matérias financeiras e uma página que define multiplicação. Nenhum trecho recuperado apresentava a operação com os dois números. O produto foi conferido localmente com `BigInt`. [Tabela da operação de F3](https://math.tools/table/multiplication/289/1000) · [Comunicado da NASA](https://www.nasa.gov/news-release/nasa-releases-first-images-from-nancy-grace-roman-space-telescope/) · [Governo da Austrália](https://www.dfat.gov.au/about-australia)

Na repetição de F3, a Tavily forneceu a mesma tabela e a Groq copiou o mesmo trecho. O modelo mudou a qualidade atribuída à tabela de secundária forte para secundária comum. Como o Worker exigia corroboração para essa categoria e o modelo omitiu a avaliação interna, o segundo resultado foi inconclusivo. A afirmação foi sustentada em uma das duas execuções, realizadas antes e depois do ajuste sobre a entidade citada.

| Controles factuais concluídos por versão | Afirmações cobertas | Resultados esperados | Precisão entre resultados conclusivos | Inconclusivas |
| --- | ---: | ---: | ---: | ---: |
| Diagnóstico direto (`3bc9561f1c33`) | 1/1 | 1/1 | 1/1 | 0/1 |
| Com espaçamento (`513955aea99a`) | 4/4 | 3/4 | 2/2 | 2/4 |
| Ajuste sobre a entidade citada (`c6f4abb2b60f`) | 3/3 | 2/3 | 2/2 | 1/3 |

A cobertura conta as afirmações-alvo presentes nos relatórios devolvidos. A precisão considera as conclusões sustentadas e contraditas. O resultado esperado inclui a inconclusão do evento fictício. Todos os endereços exibidos nos relatórios tinham origem nas buscas realizadas. Os trechos entre aspas das quatro conclusões com fontes estavam nos resultados recuperados da fonte indicada. A amostra é pequena e cada versão recebeu controles diferentes.

### Indícios de IA

H1 é o trecho de *Dom Casmurro*. I1 é uma nota gerada pelo GPT-OSS-20B. M1 combina uma passagem de Machado de Assis com um comentário gerado por Qwen. Os textos foram enviados sem os rótulos de origem. [Amostras e procedência](indicio_IA_amostras.json) · [Dom Casmurro, capítulo I](https://pt.wikisource.org/wiki/Dom_Casmurro/I)

| Amostra | Respostas brutas de indícios | Resultado da API |
| --- | --- | --- |
| H1, humana | HTTP 400 no diagnóstico. Na repetição, 58%. | As duas análises ficaram sem relatório por falhas na etapa factual. Na repetição, a seleção retornou HTTP 400 com `json_validate_failed` e sem saída aproveitável. |
| I1, gerada | 55% no diagnóstico e 50% na repetição. | As duas análises ficaram sem relatório. A conclusão factual recebeu HTTP 429 no diagnóstico e HTTP 413 na repetição. |
| M1, mista | 30%. | Indisponível. O Worker rejeitou a saída porque as explicações citaram como correções formas ausentes dos respectivos trechos. |

Entre as cinco execuções elegíveis, quatro devolveram uma resposta bruta de indícios e nenhuma publicou pontuação. A direção bruta de H1 apontou para IA em um texto humano. A de I1 mudou de predominância de IA para equilíbrio entre variantes. Em M1 o modelo tratou grafia histórica como erro e atribuiu à escrita humana um deslize presente na passagem gerada. O prompt final passou a orientar o modelo sobre grafia histórica e correções citadas. Esse ajuste ficou sem nova rodada de indícios. Os oito controles factuais concluídos ficaram inconclusivos em indícios porque tinham menos de 25 palavras. A rodada identifica falhas de cobertura e instabilidade e não permite estimar a precisão da detecção de autoria.

### Latência, consumo e reteste de admissão

O roteiro registrou 30 chamadas à Groq e 14 buscas básicas à Tavily nas 14 análises instrumentadas. Quatorze buscas correspondem a 14 créditos. Houve no máximo três chamadas à Groq e duas buscas por análise de texto. O registro exclui F4, cuja execução foi interrompida antes da gravação do resultado. [Créditos da Tavily](https://docs.tavily.com/documentation/api-credits)

| Medida no fluxo completo instrumentado | Resultado |
| --- | ---: |
| Respostas completas da Groq (`finish_reason: stop`) | 24 |
| Tokens de entrada / geração informados | 27.473 / 51.990 |
| Tokens de raciocínio já incluídos na geração | 48.410 |
| Mediana dos provedores, seleção / indícios / conclusão factual / busca | 3,50 s / 8,45 s / 5,92 s / 1,82 s |
| Mediana das nove análises que devolveram relatório / espera inserida pelo roteiro | 24,89 s / 13,72 s |

As chamadas do fluxo completo tiveram dois HTTP 400 de geração, três HTTP 429 e um HTTP 413. As respostas com erro não informaram tokens. Os tempos dos provedores excluem a espera do roteiro e os tempos das análises incluem essa espera. As medianas descrevem essa amostra e o limite da conta utilizada.

Em I1, o HTTP 413 da Groq chegou em 68 ms. A estimativa de admissão era de 8.294 tokens para um limite de 8.000. A maior geração factual completa da rodada usou 3.466 tokens. O teto factual passou de 8.192 para 6.144 tokens com esforço alto e timeout de 45 s. No reteste focal, o roteiro reaproveitou o plano e os trechos da Tavily gravados e chamou apenas a etapa factual real. A Groq aceitou iniciar a geração e retornou HTTP 400 `json_validate_failed` após 13,28 s, sem telemetria de tokens. O backend registrou falha de provedor.

O prompt final passou a pedir uma avaliação interna independente quando o conhecimento consolidado ou a dedução permitem concluir. O Worker continua dando prioridade à evidência externa suficiente. Um reteste focal de F3 usou esse prompt, teto de 6.144 tokens e o plano e os trechos gravados. A Groq completou a geração em 3,59 s, com 2.334 tokens de entrada e 1.425 gerados, dos quais 1.281 de raciocínio. O relatório voltou a sustentar F3 com a mesma fonte. O reteste confirmou a execução no novo teto. O uso de conhecimento interno sem fonte pertinente foi observado no controle F8.

Incluindo os dois retestes focais, o registro tem 32 chamadas à Groq e 14 buscas na Tavily. A Groq devolveu 25 respostas completas, três HTTP 400, três HTTP 429 e um HTTP 413. Os resultados indicam que a origem da conclusão ficou verificável e que o limite de tokens e a saída estruturada ainda afetam textos mais longos.

## Rodada histórica com esforço baixo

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
