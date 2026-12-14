# Arquitetura — AutenticAI

## Objetivo e escopo

O AutenticAI é um projeto acadêmico de análise de informações. A API e a migração do banco estão em `system/backend/`. O projeto remoto do Supabase já tem o esquema inicial do histórico. Os clientes usam Supabase Auth para Google com PKCE ou e-mail e senha. Eles enviam ao Worker apenas o token de acesso da sessão. A extensão usa `activeTab` para ler o texto após solicitação. O Android usa `MediaProjection` para a captura iniciada pelo botão flutuante.

Em desenvolvimento, o Worker e os três clientes usam `system/backend/.env`. As variáveis de `system/backend/.env.local` têm prioridade quando esse arquivo existe. Os clientes recebem apenas os endereços e a chave publicável do Supabase. As chaves da Groq, do Gemini e da Tavily, a chave de servidor do Supabase e o segredo usado para pseudonimizar IPs ficam no Worker. [Guia do backend](../system/backend/README.md)

| Caminho | Responsabilidade |
|---|---|
| `system/backend/api/` | Rotas e autenticação em `worker.js`, leitura de entradas em `input.js` e análise com Groq, Gemini e Tavily em `analysis.js`. |
| `system/analysis-client.mjs` | Requisições autenticadas e tratamento de erros na web e na extensão. |
| `system/password-auth.mjs` | Login, cadastro e verificação de código no Supabase para web e extensão. |
| `system/web/app/components/` | Componentes de marca e do espaço de análise. |
| `system/web/app/` e `system/web/public/llms.txt` | Geração estática de `robots.txt` e `sitemap.xml` (`robots.ts`, `sitemap.ts`, `site.ts`) e resumo público para LLMs. |
| `system/extension/assets/` | Ícone e fonte incluídos no build da extensão. |
| `system/mobile/lib/` | Cliente HTTP com respostas tipadas em `analysis_api.dart`, tela de trabalho e visualização do relatório. |

```mermaid
flowchart LR
    W[Web: Next.js] --> API[API: Cloudflare Worker]
    C[Extensão Chrome] --> API
    A[Android: Flutter] --> API
    API --> G[Groq: transcrição e análise Leve]
    API --> M[Gemini: análise Média]
    API --> T[Tavily: pesquisa de fontes]
    API --> DB[(PostgreSQL no Supabase)]
    W --> AUTH[Supabase Auth: Google ou e-mail e senha]
    C --> AUTH
    A --> AUTH
    API --> AUTH
```

A web Next.js é exportada como arquivos estáticos e servida por um Worker. O Worker da API valida a sessão, chama os provedores de análise e grava o relatório no Supabase. [Publicação da web](../system/web/README.md#publicação-no-cloudflare) · [Publicação da API](../system/backend/README.md#publicação-no-cloudflare)

Na exportação estática da web, `system/web/app/robots.ts` e `system/web/app/sitemap.ts` geram `robots.txt` e `sitemap.xml`, enquanto `system/web/public/llms.txt` publica `llms.txt` na raiz do site. O `sitemap.xml` lista apenas as páginas públicas (`/` e `/planos`), o `robots.txt` bloqueia o rastreamento das rotas autenticadas e de entrada (`/analise`, `/historico`, `/planos/checkout` e `/planos/entrar`), e o `llms.txt` resume o funcionamento, as limitações e os endereços públicos do projeto.

O Worker trata redirecionamentos dos provedores como falhas e mantém o token da sessão e as chaves restritos aos destinos configurados. [Redirecionamentos no Cloudflare Workers](https://developers.cloudflare.com/workers/runtime-apis/request/#properties)

O cadastro por e-mail envia um código de confirmação pelo Supabase. A pessoa digita o código no cliente onde iniciou o cadastro. O Worker valida o token no Supabase e aceita sessões Google ou e-mail. As políticas do PostgreSQL continuam usando o ID do usuário para restringir o histórico ao proprietário. [Configuração do e-mail e do modelo de confirmação](../system/backend/README.md#login-por-e-mail)

## Fluxo de análise

1. O usuário entra com Google ou e-mail e senha e seleciona o conteúdo na web, na extensão ou no Android.
2. Web e Android aceitam texto digitado ou print escolhido. Por padrão, mostram uma prévia e pedem confirmação. A preferência da conta permite envio direto desses conteúdos. O Android também aceita captura autorizada pelo botão flutuante e sempre pede confirmação dessa imagem. A extensão extrai o texto da página ativa e pede confirmação.
3. O Worker valida a sessão, a entrada e o plano para reservar a verificação. Para um print, a Groq transcreve a imagem em JSON com `qwen/qwen3.8-27b`. Um modelo seleciona até cinco afirmações nas frases numeradas e as agrupa em até dois assuntos. Se o trecho copiado divergir, o Worker tenta recuperar a frase apontada. Uma seleção sem nenhum trecho válido retorna `502`. A consulta usa uma passagem literal da afirmação principal, de preferência sem o valor em disputa. A busca básica usa até cinco fontes e dá preferência a domínios distintos quando há duas consultas.
4. Na etapa factual, o modelo recebe as afirmações e os trechos disponíveis, com título, domínio e data quando houver. O Worker confere as citações e recupera o contexto entre partes descontínuas. O modelo pode avaliar fatos consolidados e deduções pelo próprio conhecimento quando a busca termina sem evidência externa decisiva. Falhas só nos indícios permitem entregar a checagem factual com o índice indisponível.
5. O histórico salva o texto enviado ou extraído da imagem, o resultado e as fontes, vinculados ao usuário. O print original não é armazenado permanentemente. Cada usuário pode consultar e excluir seus próprios registros.

A busca prioriza os assuntos selecionados, e o conteúdo pode ter outras afirmações sem cobertura. Uma fonte primária pertinente ou uma fonte secundária forte e direta pode sustentar uma conclusão. Para cobertura secundária comum, o Worker busca dois domínios e trechos distintos, com alcance limitado para identificar republicações e controle editorial comum. Evidência suficiente nos dois sentidos produz classificação mista. Oposição credível sem resolução mantém a afirmação inconclusiva. Falha da Tavily retorna erro no fluxo de análise. [Testes de precisão factual](relatorios_testes/analise/precisao_factual.md)

### Esforço e limites por etapa

No **Leve**, a Groq verifica os fatos antes de avaliar os indícios de IA. No **Médio**, o Gemini avalia os indícios em paralelo com a verificação factual.

O esforço indica quanto raciocínio o modelo usa em cada etapa. `low` significa baixo e `medium` significa médio. Os valores abaixo são limites de geração e tempo por chamada.

| Etapa | Leve · Groq | Médio · Gemini |
| --- | --- | --- |
| Seleção de afirmações | `low` · 2.048 tokens · 25 s | `low` · 2.048 tokens · 75 s |
| Verificação factual | `medium` · 3.072 tokens para 1 ou 2 afirmações, 4.608 para 3 a 5 · 45 s | `low` · 8.192 tokens · 130 s |
| Indícios de IA | `low` · 2.048 tokens · 40 s | `low` · 4.096 tokens · 75 s |

**A Groq tem um limite de 8.000 tokens por minuto para o modelo de texto.** Cada instância do Worker estima o tamanho da entrada, reserva espaço para a resposta e confere o saldo informado pela Groq. Pode reduzir o limite de saída ou aguardar até 120 segundos no total por análise. Textos longos podem demorar mais.

Nos dois níveis, a Groq transcreve prints em até 35 segundos, com limite de 1.400 tokens. A Tavily faz até duas buscas em paralelo, com até 20 segundos por busca. O prazo do cliente é de 310 segundos para análise e 25 segundos para consultar ou excluir o histórico.

Os modelos do histórico, dos planos e do consumo estão no [diagrama entidade-relacionamento](DER.md).

### Limite de confiança das análises

Cada chamada de modelo recebe uma instrução fixa do Worker e uma mensagem de dados com o texto estruturado ou a imagem anexada. As chaves dos provedores seguem no cabeçalho de autenticação de cada serviço. O token da sessão, os dados da conta e o histórico ficam no fluxo com o Supabase. As chamadas têm destinos fixos e funcionam sem ferramentas que permitam ao modelo buscar dados ou executar ações.

O Worker valida a saída JSON de cada etapa. O texto transcrito e as fontes da Tavily continuam sendo dados externos. O planejador aponta passagens para pesquisa, e apenas trechos conferidos no conteúdo podem virar consultas. A interpretação das relações e dos indícios continua sujeita a erros do modelo e à influência de conteúdo enganoso. [OWASP LLM01](https://genai.owasp.org/llm2026/llm012026-prompt-injection/) · [Relatório de segurança](relatorios_testes/backend/prompt_injection.md)

## Android: botão flutuante e captura

O Flutter apresenta a interface; a integração nativa Android implementa a sobreposição e a captura. As permissões são diferentes: **aparecer sobre outros apps** permite mostrar o botão flutuante, mas não autoriza ler a tela.

1. O usuário habilita a sobreposição nas configurações do Android e toca no botão flutuante para iniciar uma análise.
2. O aplicativo solicita o consentimento de captura com `MediaProjection`. O Android exige novo consentimento para cada sessão de captura; não há captura silenciosa.
3. Após o consentimento, a integração usa um serviço em primeiro plano do tipo `mediaProjection`, com as declarações exigidas pela versão do Android. Captura uma imagem, encerra a sessão e exibe a prévia para confirmação.
4. Se o usuário negar uma permissão ou a tela estiver protegida, o app explica o impedimento e não envia conteúdo. Algumas telas protegidas podem aparecer vazias ou não ser capturáveis.

A captura não fica ativa continuamente. Detalhes e requisitos variam com a versão e o SDK alvo: [MediaProjection — Android Developers](https://developer.android.com/media/grow/media-projection).

## Resultado e níveis de análise

A verificação factual identifica a base da conclusão em cada afirmação. “Fundamentada em fontes” indica evidência externa conferida. “Conhecimento do modelo · sem confirmação externa” indica uma avaliação de fato consolidado ou uma dedução. Alegações recentes, controversas, específicas, médicas, jurídicas ou sujeitas a mudanças exigem fontes adequadas. Quando as fontes confiáveis e o conhecimento do modelo divergem, a conclusão segue a evidência externa. Se os elementos disponíveis não bastarem, a afirmação fica inconclusiva. [Contrato da verificação factual](../system/backend/README.md#verificação-factual)

Em uma etapa separada, o modelo avalia o conjunto da escrita a partir de 25 palavras. Considera estrutura, previsibilidade, repetição, vocabulário, naturalidade, coerência e desenvolvimento das ideias. Para aceitar um índice inteiro de 0 a 100, o Worker exige pelo menos um trecho e confere os trechos citados no original. A pontuação é uma estimativa heurística de indícios, sem determinação de autoria. Amostras sem elementos suficientes ficam inconclusivas e falhas técnicas deixam a avaliação indisponível, ambas sem pontuação. A web e o Android mostram trechos e explicações. A extensão apresenta o resumo textual. [Contrato dos indícios de IA](../system/backend/README.md#indícios-de-geração-por-ia)

Web, extensão e Android oferecem Leve no Gratuito e Médio no Plus. Alto e Ultra são demonstrativos na web e no Android e executam Leve.

Antes dos provedores, o Supabase admite a análise em uma transação que considera plano, frequência, concorrência, duplicatas e capacidade diária do serviço. O Gratuito inclui três verificações diárias por conta e compartilha um teto de 30 por IP confiável do Cloudflare, pseudonimizado com HMAC. O Plus segue sem cota comercial por conta. Um salvamento bem-sucedido confirma o consumo da conta e da rede. Em caso de falha, a retenção é liberada ou expira, e a tentativa continua contando para o teto global. [Planos e cotas](../system/backend/README.md#planos-e-cotas)

Web e Android oferecem checkout PIX demonstrativo para contas autenticadas. A extensão abre o checkout web em uma nova aba, onde a pessoa deve entrar com a mesma conta. O Worker habilita a ativação pelo modo demonstrativo. O QR Code é ilustrativo e a ativação não envolve cobrança.

## Configurações da conta

Na web e no Android, o menu da conta reúne Geral, Conta, Faturamento e Utilização. O nome e a preferência de confirmação são salvos nos metadados do usuário no Supabase Auth. O e-mail vem da sessão autenticada. As permissões de plano e os totais são consultados no Worker.

O faturamento é demonstrativo. A API calcula a próxima renovação mensal a partir da data de ativação, usando o último dia em meses mais curtos e o horário de Brasília. Ativações anteriores sem data registrada aparecem como **Sem registro**.

A utilização soma o consumo confirmado por conta hoje, no mês e no total, independentemente da exclusão do histórico. Os consumos registrados antes da revisão preservam o valor histórico. Os períodos seguem o horário de Brasília. [Rotas e cotas](../system/backend/README.md#planos-e-cotas)

## Referências técnicas

- [Captura de tela no Android](https://developer.android.com/media/grow/media-projection)
- [Groq GPT-OSS 120B](https://console.groq.com/docs/model/openai/gpt-oss-120b), [Gemini 3.8 Flash](https://aistudio.google.com/docs/models/gemini-3.8-flash) e [Tavily Search](https://docs.tavily.com/documentation/api-reference/endpoint/search)
- [Exportação estática do Next.js](https://nextjs.org/docs/app/guides/static-exports) e [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- [Login Google no Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google)
