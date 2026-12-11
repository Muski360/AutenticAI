# Testes de indícios de IA

A rodada de 11/12/2026 mede a cobertura e a estabilidade do índice global com esforço alto. [Rodada com esforço alto](metodologia_analise.md#rodada-com-esforço-alto)

A validação posterior de comparações no caso James Webb está em outro relatório. [Testes de extração factual](extracao_factual.md)

Executados em 03/12/2026 com `openai/gpt-oss-120b` na Groq, temperatura 0 e esforço de raciocínio baixo. Foi usada a função de análise local do backend, com chamadas reais ao modelo e resposta vazia simulada para a pesquisa factual. As amostras foram enviadas como texto, sem rótulo de autoria. [Amostras e procedência](indicio_IA_amostras.json)

A versão original foi extraída do commit `1b0d2dc`. Os dez textos iniciais foram analisados três vezes por versão. Outros oito textos foram separados para verificar a generalização e analisados duas vezes por versão. Cada repetição usou o mesmo texto. As amostras humanas vieram de publicações com autoria registrada. Nos casos mistos, um trecho humano foi seguido por um parágrafo gerado. Os textos de IA foram gerados em separado com `openai/gpt-oss-20b` ou `qwen/qwen3.8-27b`. A revisão final do filtro de aspas também foi aplicada às respostas brutas já coletadas com o prompt final, para comparar o efeito do filtro sem uma nova geração.

Para contar erros no teste, acima de 50% foi lido como predominância de indícios de IA, abaixo de 50% como predominância de traços humanos, 50% como equilíbrio e `—` como inconclusivo. Equilíbrio e inconclusão não contam como acerto ou erro direcional. Textos mistos, curtos e sem prosa ficaram fora dessa contagem.

## Número do teste

1

## Descrição

Comparar as repetições do conjunto inicial e avaliar se o gênero ou o registro deslocam a indicação de autoria.

## Resultado esperado

Manter a direção do resultado quando houver suporte, aceitar a inconclusão com evidência insuficiente e evitar atribuir um sinal apenas por formalidade, grafia histórica, gíria ou detalhes narrativos.

## Resultado real

| Amostra | Autoria e gênero | Original | Revisada |
| --- | --- | --- | --- |
| H1 | Humano, narrativa | 0% / 0% / 0% | 33% / 0% / 43% |
| H2 | Humano, artigo de jornal | 100% / 0% / 80% | — / — / — |
| H3 | Humano, documento técnico | 0% / 0% / — | — / 100% / 100% |
| H4 | Humano, resumo acadêmico | — / 0% / — | — / — / — |
| I1 | IA, nota formal | — / 0% / 0% | 50% / 40% / 50% |
| I2 | IA, mensagem informal | — / 0% / 0% | 0% / 0% / — |
| I3 | IA, notícia simulada | 0% / 0% / 0% | 40% / 33% / — |
| M1 | Mista, narrativa e comentário | 80% / 50% / 0% | — / 0% / 0% |
| C1 | Humano, narrativa curta | — / — / — | — / — / — |
| C2 | IA, aviso curto ambíguo | — / — / — | — / — / — |

O número de análises com pontuação caiu de 19/30 para 14/30. Houve falsos positivos em 2/12 análises humanas nas duas versões, em textos diferentes. Os falsos negativos caíram de 7/9 para 5/9 análises de IA. Duas respostas passaram a indicar equilíbrio e nenhuma indicou predominância de IA. A estimativa apresentou variação em seis amostras em cada versão, contando alternâncias entre número e inconclusão.

O artigo de 1897 (H2) deixou de receber pontuações extremas. O documento técnico do INPE (H3) passou a recebê-las: o modelo voltou a tratar redação institucional, termos de domínio e definições sequenciais como indícios. Os dois textos curtos ficaram abaixo de 60 palavras e foram encerrados antes da chamada à Groq. Em uma repetição de M1, a Groq rejeitou o JSON gerado e o backend retornou a inconclusão por indisponibilidade.

## Passou? S/N

N. O viés de gênero e a instabilidade persistiram.

---

## Número do teste

2

## Descrição

Conferir se os trechos, as citações nas explicações, a porcentagem e a conclusão correspondem aos dados usados.

## Resultado esperado

Exibir somente trechos e citações literais. A porcentagem e a conclusão devem corresponder aos critérios aceitos. A explicação deve sustentar o sinal atribuído sem confundir convenção do gênero com indício.

## Resultado real

Nas 46 análises de cada versão, nenhum trecho principal exibido estava ausente do texto. O filtro de trechos descartou propostas sem correspondência literal. Elas foram 13 de 160 evidências brutas no original e 28 de 210 na revisão.

Na versão original, foram exibidas sete citações que não constavam do texto analisado. Na versão revisada, nenhuma foi exibida. O modelo continuou propondo esse tipo de citação em bruto, de dez ocorrências antes para 19 depois. Em uma resposta original, o modelo citou “realizados” onde a grafia era “realisados”. As contagens consideram aspas simples e duplas e toleram diferenças de espaços e quebras de linha.

Todas as 60 respostas com pontuação nas duas versões tiveram uma porcentagem e uma conclusão compatíveis com os critérios contados. A coerência numérica não resolveu a incoerência da justificativa. Em H3, as frases citadas existiam, mas as explicações usaram convenções de documentação técnica como indício de IA.

## Passou? S/N

N. A conferência literal e o cálculo passaram. A interpretação de parte das evidências continuou incorreta.

---

## Número do teste

3

## Descrição

Repetir a comparação com oito textos inéditos, incluindo prosa mais longa, material jornalístico e acadêmico, texto misto e uma tabela que excede o mínimo de palavras.

## Resultado esperado

Conter os mesmos erros fora do conjunto inicial, aceitar a inconclusão na tabela sem prosa e registrar a cobertura e os erros das amostras que receberam pontuação.

## Resultado real

| Amostra | Autoria e gênero | Original | Revisada |
| --- | --- | --- | --- |
| H5 | Humano, reportagem | — / — | 0% / 0% |
| H6 | Humano, artigo acadêmico | 50% / 0% | 50% / 50% |
| H7 | Humano, sátira | 0% / 0% | 0% / 0% |
| I4 | IA, redação argumentativa | 0% / 0% | 40% / 60% |
| I5 | IA, mensagem informal | 0% / — | 0% / 0% |
| I6 | IA, relatório técnico | 0% / 0% | 100% / 75% |
| M2 | Mista, sátira e resumo | 25% / 0% | 0% / 0% |
| C3 | IA, tabela sem prosa | — / — | — / — |

Nas amostras inéditas, a cobertura passou de 11/16 para 14/16. Não houve falsos positivos nas seis análises de textos humanos em nenhuma das versões. Nas seis análises de textos gerados, a predominância de IA passou de zero para três, e os falsos negativos caíram de cinco para três. A variação entre repetições caiu de três para duas amostras. A redação I4 cruzou 50% e o relatório I6 manteve a direção, com uma diferença de 25 pontos. A tabela ficou sem pontuação nas duas execuções por versão, mesmo com 109 palavras.

Somando os dois conjuntos, a cobertura ficou em 30/46 nas duas versões. Os falsos positivos permaneceram em 2/18 análises humanas. Nas 15 análises de textos gerados, os falsos negativos passaram de 12 para oito, e os verdadeiros positivos de zero para três. Das cinco respostas revisadas com predominância de IA para textos de autoria exclusivamente humana ou artificial, três vieram de amostras de IA. As outras duas vieram do mesmo documento técnico humano.

## Passou? S/N

N. Houve ganho de detecção em amostras inéditas, com falsos negativos e variação ainda presentes.

---

## Número do teste

4

## Descrição

Executar `npm test` e `npm run check` no backend.

## Resultado esperado

Passar a suíte, incluindo a rejeição de justificativa com citação inventada, e gerar o pacote do Worker em modo de simulação.

## Resultado real

Os 16 testes passaram. A regressão verifica que uma citação ausente remove a evidência da contagem e que uma citação literal permite pontuar quando os demais critérios são atendidos. O pacote foi gerado em modo de simulação. [Testes da API](../../../system/backend/api/worker.test.js)

## Passou? S/N

S

## Ajustes e limites

A versão original conferia o trecho principal e deixava passar citações alteradas dentro da explicação. O backend passou a conferir as citações entre aspas simples e duplas. Uma revisão intermediária do prompt deixou as 30 análises iniciais sem pontuação. A versão final passou a pedir a avaliação separada dos sete critérios, com orientações para identificar o efeito de cada passagem e descartar observações que o gênero, a época ou o registro expliquem. A fórmula do índice e a exigência de evidências em duas famílias foram mantidas.

O índice mede a proporção de critérios aceitos que apontam para IA. É uma estimativa heurística de indícios, sem calibração como probabilidade de autoria. Confirmar que as palavras estão no original não confirma a interpretação feita pelo modelo. O conjunto é pequeno, em português, com dois geradores e casos mistos por concatenação. Os resultados medem o comportamento observado nessas condições. [Benchmark RAID](https://aclanthology.org/2024.acl-long.674/)
