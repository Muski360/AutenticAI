# Testes de indícios de IA

**Esforço alto (`high`), 11/12/2026.** Nenhuma das cinco análises elegíveis exibiu pontuação. Quatro pararam na verificação factual. Na quinta, a API rejeitou citações ausentes do texto. A Groq propôs 58% para um trecho de Machado de Assis. O ajuste final sobre grafia histórica ainda não passou por nova rodada de indícios. [Resultados com esforço alto](metodologia_analise.md#rodada-com-esforço-alto)

## Esforço baixo (`low`), 03/12/2026

Comparamos o commit `1b0d2dc` com a revisão do prompt e do filtro. Usamos GPT-OSS-120B real, temperatura 0 e simulamos uma busca vazia. Rodamos dez textos três vezes e oito textos novos duas vezes, por versão. Os textos tinham origem humana, artificial ou mista. [Amostras e procedência](indicio_IA_amostras.json)

| Medida | Original | Revisão |
| --- | ---: | ---: |
| Análises com índice no conjunto inicial | 19/30 | 14/30 |
| Análises com índice em textos novos | 11/16 | 14/16 |
| Análises com índice no total | 30/46 | 30/46 |
| Textos humanos com predomínio de indícios de IA | 2/18 | 2/18 |
| Textos de IA com predomínio de indícios de IA | 0/15 | 3/15 |
| Textos de IA com predomínio de traços humanos | 12/15 | 8/15 |
| Citações ausentes do texto exibidas | 7 | 0 |

Acima de 50% contou como predomínio de indícios de IA. Abaixo de 50%, como predomínio de traços humanos. Equilíbrio, inconclusão e textos mistos ficaram fora da contagem de acertos e erros.

O documento humano do INPE (H3) chegou a 100% duas vezes na revisão. Entre as amostras de IA, a redação I4 oscilou entre 40% e 60% e o relatório I6 ficou em 100% e 75%. Os dois textos curtos e a tabela ficaram sem índice. Uma falha de saída deixou uma repetição de M1 indisponível.

O filtro eliminou as citações ausentes que apareciam nas explicações. As 60 respostas com índice nas duas versões seguiram a fórmula usada na época. A interpretação das passagens continuou sujeita a erros. O índice estima padrões de escrita e a autoria permanece indeterminada.

<details>
<summary>Pontuações por amostra na rodada de esforço baixo</summary>

Cada valor é uma execução. O traço indica uma análise sem pontuação.

| Amostra | Original | Revisão |
| --- | --- | --- |
| H1 · Narrativa | 0 / 0 / 0 | 33 / 0 / 43 |
| H2 · Artigo de jornal | 100 / 0 / 80 | — / — / — |
| H3 · Documento técnico | 0 / 0 / — | — / 100 / 100 |
| H4 · Resumo acadêmico | — / 0 / — | — / — / — |
| I1 · Nota formal | — / 0 / 0 | 50 / 40 / 50 |
| I2 · Mensagem informal | — / 0 / 0 | 0 / 0 / — |
| I3 · Notícia simulada | 0 / 0 / 0 | 40 / 33 / — |
| M1 · Narrativa e comentário | 80 / 50 / 0 | — / 0 / 0 |
| C1 · Narrativa curta | — / — / — | — / — / — |
| C2 · Aviso curto | — / — / — | — / — / — |
| H5 · Reportagem | — / — | 0 / 0 |
| H6 · Artigo acadêmico | 50 / 0 | 50 / 50 |
| H7 · Sátira | 0 / 0 | 0 / 0 |
| I4 · Redação argumentativa | 0 / 0 | 40 / 60 |
| I5 · Mensagem informal | 0 / — | 0 / 0 |
| I6 · Relatório técnico | 0 / 0 | 100 / 75 |
| M2 · Sátira e resumo | 25 / 0 | 0 / 0 |
| C3 · Tabela | — / — | — / — |

</details>

Os 16 testes locais e o empacotamento em simulação passaram nessa rodada. [Testes do backend](../../../system/backend/api/worker.test.js) · [Caso técnico do Webb](extracao_factual.md) · [Benchmark RAID](https://aclanthology.org/2024.acl-long.674/)
