# AutenticAI — Protótipo visual

> A opção de link e os exemplos de resultado são demonstrativos. Consulte os [requisitos atualizados](../docs/PLANEJAMENTO_E_REQUISITOS.md) para conhecer as entradas e os fluxos do produto.

Landing page e aplicação demonstrativa em **HTML, CSS e JavaScript puro**, sem build ou dependências de execução.

## Executar

Abra `prototype/index.html` em um navegador moderno, mantendo `prototype/` e `assets/` como pastas irmãs.

Para servir o projeto localmente, execute **na raiz do repositório**:

```bash
python -m http.server 8080
```

Acesse **http://localhost:8080/prototype/**. Não é preciso instalar pacotes ou configurar variáveis de ambiente.

## Explorar

1. Percorra a landing: proposta, método, relatório ilustrativo, plataformas e privacidade.
2. Abra a aplicação e visite suas cinco telas: visão geral, nova análise, relatório, histórico e configurações.
3. Alterne entre texto, link e imagem; revise o conteúdo antes de abrir o relatório demonstrativo.
4. Use os exemplos da Lua e do Sol para explorar classificações didáticas. Outras entradas permanecem explicitamente sem verificação.
5. Navegue por teclado: há link para pular ao conteúdo, foco no título ao trocar de tela e abas com setas. O movimento reduzido respeita a preferência do sistema e a opção local.

## Direção visual

O protótipo usa superfícies de papel, azul-petróleo, ciano e títulos em Georgia. A pesquisa pelo MCP do Awwwards orientou a hierarquia tipográfica e a composição da abertura. [The Explora Journal](https://www.awwwards.com/sites/the-explora-journal) · [PodPolite](https://www.awwwards.com/sites/podpolite)

A abertura associa a afirmação demonstrativa a uma fotografia da Lua pela sonda Galileo. O WebP local é um recorte em tons de cinza da imagem creditada a NASA/JPL/USGS. [Catálogo da NASA](https://science.nasa.gov/photojournal/earths-moon/) · [Política de uso de imagens do JPL](https://www.jpl.nasa.gov/jpl-image-use-policy/)

## Arquivos e limites

- `index.html`: landing, cinco telas internas, mockups e diálogo de revisão.
- `styles.css`: composição, identidade, estados e layouts responsivos.
- `script.js`: navegação, abas, prévia local e relatórios demonstrativos.

**Não há backend, fact-checking, detecção real de IA, conta ou upload remoto.** Imagens selecionadas ficam apenas na prévia local; relatórios, histórico e fontes são exemplos. Nenhuma informação é armazenada ou enviada para análise.

O Google Fonts carrega Inter opcionalmente; a interface usa a fonte do sistema quando o serviço está indisponível.

## Verificação

Com o servidor local ativo e o Node.js instalado, execute na raiz:

```powershell
npx --yes --package @playwright/cli playwright-cli -s=autenticai open http://localhost:8080/prototype/ --browser chrome
npx --yes --package @playwright/cli playwright-cli -s=autenticai run-code --filename prototype/checks/smoke.js
```

O smoke check verifica 24 combinações de tela e largura (320, 390, 768 e 1440 px), imagens, foco, abas por teclado, diálogo, entrada sem verificação, movimento reduzido e leitura sem JavaScript/fonte externa. Não substitui testes em dispositivos reais.
