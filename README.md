# AutenticAI

O AutenticAI é um projeto acadêmico do SENAI que ajuda a investigar informações encontradas na internet. A Tavily pesquisa fontes. Os modelos da Groq e do Gemini analisam as afirmações com base nas fontes disponíveis e podem avaliar fatos consolidados pelo próprio conhecimento ou raciocínio.

O [protótipo visual](prototype/README.md) demonstra os fluxos planejados. A [web](system/web/README.md), a [extensão Chrome](system/extension/README.md) e o [app Android](system/mobile/README.md) usam a mesma [API](system/backend/README.md). O fluxo de análise com Groq e Tavily foi validado na web local com login Google e histórico no Supabase. [Relatório de testes](docs/relatorios_testes/analise/groq_tavily.md)

A [web publicada](https://autenticai-web.muski.workers.dev/) e a [API no Cloudflare](https://autenticai-api.muski.workers.dev/health) usam o Supabase do projeto. O nível **Leve** usa a Groq e o **Médio** usa o Gemini para analisar o texto. Os dois separam a verificação factual dos indícios de IA. [Esforço e limites por etapa](docs/ARQUITETURA.md#esforço-e-limites-por-etapa)

A revisão de segurança do backend foi validada localmente. O Worker separa as instruções dos modelos do conteúdo externo e confere as evidências antes de montar o relatório. [Testes de prompt injection](docs/relatorios_testes/backend/prompt_injection.md)

## Como será usado

| Plataforma | Entrada para análise |
|---|---|
| **Web — Next.js** | Texto digitado ou print enviado pelo usuário. |
| **Extensão Chrome** | Texto da página ativa, quando o usuário solicitar. |
| **Android — Flutter** | Texto digitado, print escolhido ou captura iniciada pelo botão flutuante com autorização do Android. |

Antes de enviar, o usuário pode revisar o conteúdo. O relatório mostra afirmações e justificativas e identifica se a conclusão se baseia em fontes ou no conhecimento do modelo. Na web e no Android, também pode mostrar um **índice heurístico de indícios de IA**, com trechos e explicações. [Como interpretar o resultado](docs/ARQUITETURA.md#resultado-e-níveis-de-análise)

## Tecnologias

- **Aplicação e API:** Next.js e Cloudflare Workers.
- **Mobile:** Flutter, com integração nativa Android para a captura de tela.
- **Extensão:** Chrome, com Manifest V3.
- **Conta e dados:** Google ou e-mail e senha pelo Supabase Auth, com histórico no PostgreSQL.
- **Análise e pesquisa:** Groq (`openai/gpt-oss-120b`), Gemini (`gemini-3.8-flash`) e Tavily Search.

## Níveis de análise

O **Leve** usa Groq na análise textual. O **Médio**, disponível no Plus pela web, extensão e Android, usa Gemini nas etapas textuais. A transcrição de prints usa Groq nos dois níveis, e a Tavily pesquisa até dois assuntos por análise. **Alto** e **Ultra** continuam demonstrativos na web e no Android e executam Leve. [Planos e cotas](system/backend/README.md#planos-e-cotas)

## Documentação

A [arquitetura](docs/ARQUITETURA.md) descreve a organização do código. O [índice dos relatórios de testes](docs/relatorios_testes/README.md) reúne as validações do projeto por área.

Os relatórios registram as entradas, o ambiente e os resultados das validações da análise e das cotas. [Metodologia](docs/relatorios_testes/analise/metodologia_analise.md) · [Consumo da API](docs/relatorios_testes/backend/consumo_api.md)

Veja a [configuração do login por e-mail](system/backend/README.md#login-por-e-mail) e os [testes de login](docs/relatorios_testes/clientes/login.md).

- [Problema e referências](docs/IDENTIFICACAO_DO_PROBLEMA.md)
- [Planejamento e requisitos](docs/PLANEJAMENTO_E_REQUISITOS.md)
- [Diagrama entidade-relacionamento](docs/DER.md)
- [Fluxos e prototipagem](docs/REQUISITOS_E_PROTOTIPAGEM.md)
- [Identidade visual](docs/IDENTIDADE_VISUAL.md)
