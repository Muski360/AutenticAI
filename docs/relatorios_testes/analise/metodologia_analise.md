# Testes da metodologia de análise

Os resultados da implementação dos níveis Leve e Médio estão na [rodada dos dois esforços](groq_tavily.md#esforços-leve-e-médio).

A revisão com esforço alto (`high`) ampliou o que a verificação factual consegue avaliar. Quando a busca não trouxe evidência sobre uma multiplicação, o modelo sustentou o resultado pelo cálculo e o relatório identificou essa origem. Os indícios de IA permaneceram com baixa cobertura.

| Aspecto | Esforço baixo (`low`), 04/12/2026 | Esforço alto (`high`), 11/12/2026 |
| --- | --- | --- |
| Base da conclusão factual | Dependia das fontes da busca. Fatos verificáveis ficaram inconclusivos quando a fonte ou a citação falhou. | Separa evidência externa de conhecimento do modelo. O teste confirmou um cálculo sem fonte pertinente e deixou um evento fictício sem conclusão. |
| Indícios de IA | A revisão histórica reduziu pontuações extremas. Ainda classificou parte dos textos gerados na direção errada. | Nenhuma das cinco análises elegíveis exibiu índice. O modelo atribuiu 58% de indícios a um trecho de Machado de Assis antes da validação. |

As rodadas usaram GPT-OSS-120B na Groq, temperatura 0 e testes locais. Também mudaram as instruções, as amostras e a forma de rodar as etapas. Os resultados descrevem cada versão do sistema. Para medir o efeito do nível de esforço, seria preciso manter as outras condições iguais.

## Rodada com esforço alto

### Verificação factual

| Controle | Resultado |
| --- | --- |
| Ottawa é a capital do Canadá. | Sustentada com fontes na primeira execução, em 13,12 s. |
| Sydney é a capital da Austrália. | Primeiro inconclusiva. A Groq interpretou “Sua capital é Sydney” sem identificar a qual lugar a fonte se referia. Após o ajuste, o reteste citou Canberra e contradisse a alegação. |
| A NASA divulgou as primeiras imagens do telescópio Roman em 07/12/2026. | Sustentada com trecho da NASA. |
| O Laboratório de Nuvens Íris de Latão publicou um boletim com 314 registros em 10/12/2026 (caso fictício). | Inconclusiva. A busca ficou sem evidência pertinente. |
| 43.856 × 96.353 = 4.225.657.168. | Sustentada por conhecimento do modelo, sem referências vinculadas. Os cinco resultados da Tavily não traziam a operação. Conferimos o produto com `BigInt`. |

Outro cálculo, 137 × 289 = 39.593, oscilou entre sustentado e inconclusivo com a mesma tabela. A Groq mudou a nota de qualidade da fonte. No reteste com o prompt final, o cálculo voltou a ser sustentado pela mesma tabela. O ajuste pede que o modelo avalie fatos consolidados e deduções separadamente. A API dá prioridade a fontes suficientes. [Governo da Austrália](https://www.dfat.gov.au/about-australia) · [Comunicado da NASA](https://www.nasa.gov/news-release/nasa-releases-first-images-from-nancy-grace-roman-space-telescope/) · [Tabela de multiplicação](https://math.tools/table/multiplication/289/1000)

Nos oito controles factuais concluídos ao longo das versões, todos os fatos-alvo apareceram no relatório. Seis tiveram o resultado esperado, incluindo o evento fictício inconclusivo. As cinco conclusões corresponderam ao esperado. As outras três avaliações ficaram inconclusivas. Os links exibidos vieram das buscas e os quatro resultados com fontes citaram trechos recuperados.

### Indícios de IA

| Texto | Resposta da Groq | O que apareceu no relatório |
| --- | --- | --- |
| Humano, trecho de *Dom Casmurro* | Falha na primeira tentativa. A segunda indicou 58%. | As duas tentativas ficaram sem relatório por falha factual. |
| Gerado por IA, nota institucional | 55% e 50%. | As duas tentativas ficaram sem relatório por erro de cota ou limite de tokens. |
| Misto, texto humano com comentário de IA | 30%. | Índice indisponível. A API descartou citações ausentes dos trechos. |

**Cobertura: 0 de 5 com índice exibido.** O modelo confundiu grafia histórica com erro no texto misto. O prompt final passou a orientar sobre grafia da época e citações, ajuste que ainda aguarda nova rodada de indícios. Os oito controles factuais tinham menos de 25 palavras e ficaram fora dessa contagem. [Amostras e procedência](indicio_IA_amostras.json) · [Dom Casmurro, capítulo I](https://pt.wikisource.org/wiki/Dom_Casmurro/I)

### Tempo, consumo e falhas

- O fluxo completo registrou 14 análises, 30 chamadas à Groq e 14 buscas na Tavily. Dois retestes de uma etapa elevaram o total para 32 chamadas à Groq, com 25 respostas completas, três erros de saída (`400`), três de cota (`429`) e um de tamanho estimado (`413`). Uma execução interrompida ficou fora da contagem.
- Nas nove análises com relatório, a mediana foi de 24,89 s, com mediana de 13,72 s de espera inserida pelo roteiro para respeitar a cota de 8.000 tokens por minuto. As medianas por etapa, sem essa espera, foram 3,50 s para seleção, 8,45 s para indícios, 5,92 s para verificação factual e 1,82 s para busca.
- As chamadas do fluxo completo contabilizaram 27.473 tokens de entrada e 51.990 de geração, dos quais 48.410 foram de raciocínio. As 14 buscas básicas usaram 14 créditos. [Créditos da Tavily](https://docs.tavily.com/documentation/api-credits)
- A Groq estimou 8.294 tokens na requisição factual que recebeu `413`. Com o teto de geração reduzido de 8.192 para 6.144 tokens, o mesmo caso iniciou a geração e retornou `400` após 13,28 s. O reteste do cálculo 137 × 289, com o mesmo teto e o prompt final, completou em 3,59 s.

A rodada executou a análise no Node.js. Autenticação, cotas do AutenticAI e histórico ficaram fora dessa medição. Passaram os 39 testes do backend, o empacotamento em simulação e o teste de salvamento com reserva em PostgreSQL 16 local. [Testes da API](../backend/api.md) · [Testes de consumo](../backend/consumo_api.md)

## Rodada histórica com esforço baixo

Na comparação factual de 04/12/2026, a busca por assunto encontrou a fonte da NASA para o lançamento do James Webb. A data da Apollo 11 e a capital do Canadá ficaram inconclusivas na revisão por problemas com fontes ou citações. A afirmação sobre uma biblioteca fictícia permaneceu inconclusiva. Os resultados esperados passaram de 3/5 para 2/5. Uma rodada posterior com nove textos chegou a 8/11 na revisão. [Webb](https://science.nasa.gov/mission/webb/launch/) · [Apollo 11](https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo11info.html) · [Canadá](https://www.canada.ca/en/immigration-refugees-citizenship/services/settle-canada/land-climate.html) · [Rodada de precisão factual](precisao_factual.md)

| Medida nos quatro controles factuais | Antes da revisão | Depois da revisão |
| --- | ---: | ---: |
| Chamadas à Groq | 5 | 9 |
| Buscas na Tavily | 4 | 5 |
| Tokens de entrada / geração | 6.443 / 2.711 | 8.837 / 2.556 |
| Mediana local | 3,87 s | 2,47 s |

No teste isolado de indícios, sete textos rodaram duas vezes por versão. Entre as 13 execuções completas nos dois lados, os índices publicados passaram de 9 para 10 e as pontuações extremas caíram de 4 para zero. Em seis amostras comparáveis, as mudanças de estado entre repetições caíram de 3 para 1. Nos oito resultados de textos gerados com prosa, os acertos de direção ficaram em dois e os erros subiram de três para cinco. Uma falha `400` deixou uma repetição de *O Alienista* indisponível. [Relatório de indícios](indicio_IA.md) · [O Alienista, capítulo I](https://pt.wikisource.org/wiki/O_Alienista/I)

<details>
<summary>Resultados do teste isolado de indícios</summary>

| Amostra | Antes | Revisão |
| --- | --- | --- |
| H1r · Trecho do trem em *Dom Casmurro* | 25% / 33% | 22% / 14% |
| H8 · Trecho de *O Alienista* | 50% / 0% | 8% / indisponível |
| I4 · Redação argumentativa | 50% / 0% | 31% / 42% |
| I6 · Relatório técnico | — / 0% | 28% / — |
| I7 · Narrativa sobre a entrega de uma janela | — / 25% | 17% / 17% |
| I8 · Calendário de manutenção | 100% / 100% | 78% / 78% |
| C3 · Tabela sem prosa | — / — | — / — |

O traço indica inconclusão. As 13 execuções pareadas usaram 23.366 tokens antes e 23.959 depois. O tempo mediano foi de 1,98 s antes e 1,90 s depois.

</details>
