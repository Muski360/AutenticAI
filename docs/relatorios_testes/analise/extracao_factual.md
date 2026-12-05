# Testes de extração factual

Execução local em 04/12/2026 com Groq e Tavily reais. O ponto principal era recuperar a afirmação sobre a radiação ultravioleta e confrontá-la com as fontes. A NASA descreve o Webb como um observatório infravermelho. [Ficha técnica da NASA](https://science.nasa.gov/mission/webb/fact-sheet/)

O GPT-OSS 120B, modelo padrão, atingiu `429`. A comparação antes e depois usou GPT-OSS 20B para obter respostas reais com o mesmo esquema estrito. As novas tentativas após `429` foram feitas pelo roteiro de teste, fora do Worker. A rodada chamou a função local de análise, sem autenticação ou gravação em produção. [Modelos com esquema estrito da Groq](https://console.groq.com/docs/structured-outputs#models-with-strict-mode-strict-true)

## Número do teste

1

## Descrição

Capturar o conteúdo bruto da Groq antes da validação do Worker e conferir quais afirmações chegaram à Tavily. Verificar se a ausência de fontes escondia uma falha de seleção.

## Resultado esperado

Extrair as afirmações do original, buscar fontes adequadas e contradizer o trecho sobre ultravioleta.

> O Telescópio Espacial James Webb foi lançado em 25 de dezembro de 2021, como resultado de uma colaboração entre a NASA, a Agência Espacial Europeia e a Agência Espacial Canadense. Seu espelho principal possui 6,5 metros de diâmetro e é composto por 18 segmentos hexagonais. Diferentemente do telescópio Hubble, o James Webb opera principalmente na faixa da radiação ultravioleta. Além disso, encontra-se nas proximidades do ponto de Lagrange L2, a aproximadamente 1,5 milhão de quilômetros da Terra, e foi desenvolvido para investigar a formação das primeiras galáxias e estudar a atmosfera de exoplanetas.

## Diagnóstico

No GPT-OSS 20B, a Groq devolveu `O James Webb opera principalmente na faixa da radiação ultravioleta.`. O original dizia `Diferentemente do telescópio Hubble, o James Webb opera principalmente na faixa da radiação ultravioleta.`. A cópia com inicial maiúscula após o recorte falhou na busca literal. Dos cinco itens do plano, só lançamento e espelho passaram. A Tavily pesquisou o lançamento.

O GPT-OSS 120B devolveu a frase sobre ultravioleta literalmente em uma tentativa, mas colocou todos os itens no mesmo grupo. A consulta que sobrou após a validação foi `espelho principal possui`. A Groq respondeu com `429` na checagem factual. A resposta final sem nenhuma afirmação e sem nenhuma fonte, descrita no relato original, não ocorreu nas execuções completas. O código anterior produzia esse resultado tanto para um plano vazio como para um plano cujas propostas fossem todas descartadas. O teste automatizado cobre essa segunda situação.

## Correção

A Groq indica a posição de cada frase. Se a cópia do trecho divergir, o Worker usa a frase original selecionada quando ela passa pelos filtros. Uma tentativa de selecionar fatos sem vínculos válidos retorna `502` e segue o fluxo de estorno. Uma lista vazia ou com apenas perguntas diretas pula a busca. Se a Tavily não recuperar fontes, as afirmações selecionadas aparecem como inconclusivas. O limite segue em cinco afirmações, duas buscas e uma chamada de planejamento.

Fatos da mesma entidade podem orientar buscas distintas. A validação de citação recupera as palavras exatas quando a Groq troca as aspas finais de uma fala por um ponto.

O grupo dedicado à faixa de radiação trouxe uma reportagem da BBC que cita a NASA sobre a diferença entre Webb e Hubble. O Worker conferiu a passagem literal antes de classificar. [Reportagem usada](https://www.bbc.com/portuguese/geral-62156921)

## Resultado real

| Medida no caso Webb | Antes | Revisão |
| --- | --- | --- |
| Tentativas com plano da Groq capturado | 5/5 | 5/5 |
| Análises completas | 3/5 | 5/5 |
| Afirmações por análise completa | 2 | 4 |
| Ultravioleta classificado como contradito | 0/3 | 5/5 |
| Buscas Tavily por análise completa | 1 | 2 |
| Índice de IA | 14 nas três análises completas | Inconclusivo nas cinco |

As afirmações sobre lançamento e espelho foram sustentadas nas cinco execuções da revisão. A frase composta sobre órbita e objetivos ficou inconclusiva. Duas rodadas da versão anterior terminaram sem relatório por `429`, embora o plano bruto tenha sido capturado. Na revisão, duas das cinco rodadas precisaram de novas tentativas no roteiro para concluir. Uma rodada real adicional confirmou o caso Webb depois do ajuste para perguntas diretas. O Worker mantém os limites e o tratamento de `429`.

## Passou? S/N

S para a extração do Webb e a contradição sobre o ultravioleta com o GPT-OSS 20B.

## Número do teste

2

## Descrição

Conferir os indícios de IA retornados para o mesmo texto técnico.

## Resultado real

Antes, a Groq apresentou ordem lógica, vocabulário técnico, fluidez e ausência de repetição como razões para o rótulo `humano`. O Worker verificava se a passagem aparecia literalmente, mas aceitava observações isoladas. O caso chegou a 14 no índice.

A revisão pede duas passagens distintas e um efeito verificável na relação entre elas. O Worker descarta passagens isoladas, sobrepostas ou copiadas duas vezes. Isso também evita inverter o viés e aceitar o mesmo traço isolado como indício de IA. A interpretação da relação ainda depende do modelo. [Testes de indícios](../../../system/backend/api/signals.test.js)

## Número do teste

3

## Descrição

Verificar entradas inéditas com fatos verdadeiros, um fato falso e conteúdo sem afirmações.

| Entrada | Esperado | Revisão |
| --- | --- | --- |
| A Voyager 2 foi lançada em 20/08/1977, foi a única a visitar Netuno e sobrevoou o planeta em 2001. | Sustentar lançamento e visita. Contradizer 2001. | Lançamento e visita sustentados. 2001 inconclusivo. |
| O Canal do Panamá conecta Atlântico e Pacífico e abriu ao tráfego comercial em 15/08/1914. | Sustentar os dois fatos. | Dois fatos sustentados. |
| A Lua é feita de queijo? Mostre-me a Lua. Adoraria ver o luar de novo! | Nenhuma afirmação e nenhuma busca. | Nenhuma afirmação e nenhuma busca após o filtro de perguntas diretas. |

No caso Voyager, a pesquisa trouxe 1989, mas a Groq classificou os trechos como insuficientes para contrariar 2001. A conferência literal não corrige relações semânticas atribuídas pelo modelo. [Histórico oficial da Voyager 2](https://science.nasa.gov/mission/voyager/voyager-2/) · [Autoridade do Canal do Panamá](https://pancanal.com/historia-en-imagenes-canal-de-panama/)

Antes do filtro, a Groq tratou a pergunta sobre a Lua como afirmação. O roteiro confirmou com a Groq real que o Worker ignora a pergunta sem chamar a Tavily. O filtro também pode omitir afirmações embutidas em uma frase interrogativa.

## Verificações locais

`npm test` passou com 43 testes, incluindo recuperação de frase, plano inválido com estorno, busca sem fontes, citação e rejeição de indícios sem comparação. `npm run check` empacotou o Worker em simulação. A validação completa com GPT-OSS 120B ficou pendente devido a `429`. Nenhum deploy foi realizado.
