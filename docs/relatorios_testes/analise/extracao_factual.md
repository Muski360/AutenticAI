# Testes de extração factual

Em 04/12/2026, testamos a extração de afirmações com Groq e Tavily reais. O GPT-OSS-120B atingiu o limite de uso (`429`). Usamos GPT-OSS-20B para comparar as duas versões. O roteiro local repetiu chamadas limitadas quando necessário.

## Caso James Webb

O texto trazia fatos sobre lançamento, colaboração, espelho e órbita, junto da afirmação falsa de que o Webb opera principalmente no ultravioleta. A NASA descreve o Webb como um observatório infravermelho. [Ficha da NASA](https://science.nasa.gov/mission/webb/fact-sheet/)

Antes da correção, o modelo recortou a frase, mudou a inicial para maiúscula e a cópia falhou na conferência literal. A busca ficou no lançamento. Na revisão, o modelo apontou a posição da frase. A API recuperou o original e pesquisou a faixa de radiação à parte. [Reportagem usada](https://www.bbc.com/portuguese/geral-62156921)

| Medida | Antes | Revisão |
| --- | ---: | ---: |
| Planos capturados | 5/5 | 5/5 |
| Análises completas | 3/5 | 5/5 |
| Afirmações por análise completa | 2 | 4 |
| Ultravioleta contradito | 0/3 | 5/5 |
| Buscas por análise completa | 1 | 2 |

Lançamento e espelho foram sustentados nas cinco execuções da revisão. Órbita e objetivos ficaram inconclusivos. Em indícios de IA, as análises completas passaram de 14% para inconclusivas. A regra daquele teste exigia duas passagens comparáveis. [Metodologia atual](metodologia_analise.md)

## Outros controles

| Entrada | Resultado |
| --- | --- |
| Voyager 2, lançamento, visita a Netuno e sobrevoo em 2001 | Sustentou os dois primeiros fatos. O ano de 2001 ficou inconclusivo, mesmo com uma fonte que informava 1989. |
| Canal do Panamá, ligação dos oceanos e abertura em 15/08/1914 | Sustentou as duas afirmações. |
| “A Lua é feita de queijo? Mostre-me a Lua. Adoraria ver o luar de novo!” | O filtro de perguntas evitou selecionar afirmações ou pesquisar, como esperado. |

O filtro também pode deixar de fora afirmações dentro de uma pergunta. [Voyager 2](https://science.nasa.gov/mission/voyager/voyager-2/) · [Canal do Panamá](https://pancanal.com/historia-en-imagenes-canal-de-panama/)

Passaram os 43 testes locais e o empacotamento em simulação naquela rodada. O teste completo com GPT-OSS-120B ficou pendente devido a `429`. [Testes da API](../backend/api.md)
