# Arquitetura — AutenticAI

## Objetivo e escopo

O AutenticAI é um projeto acadêmico de análise de informações. A API e a migração do banco estão em `system/backend/`. O projeto remoto do Supabase já tem o esquema inicial do histórico. Os clientes usam Supabase Auth para Google com PKCE ou e-mail e senha. Eles enviam ao Worker apenas o token de acesso da sessão. A extensão usa `activeTab` para ler o texto após solicitação. O Android usa `MediaProjection` para a captura iniciada pelo botão flutuante.

Em desenvolvimento, o Worker e os três clientes usam `system/backend/.env`. As variáveis de `system/backend/.env.local` têm prioridade quando esse arquivo existe. Os clientes recebem apenas os endereços e a chave publicável do Supabase. As chaves da Groq e da Tavily, a chave de servidor do Supabase e o segredo usado para pseudonimizar IPs ficam no Worker. [Guia do backend](../system/backend/README.md)

| Caminho | Responsabilidade |
|---|---|
| `system/backend/api/` | Rotas e autenticação em `worker.js`, leitura de entradas em `input.js` e integração com Groq e Tavily em `analysis.js`. |
| `system/analysis-client.mjs` | Requisições autenticadas e tratamento de erros na web e na extensão. |
| `system/password-auth.mjs` | Login, cadastro e verificação de código no Supabase para web e extensão. |
| `system/web/app/components/` | Componentes de marca e do espaço de análise. |
| `system/extension/assets/` | Ícone e fonte incluídos no build da extensão. |
| `system/mobile/lib/` | Cliente HTTP com respostas tipadas em `analysis_api.dart`, tela de trabalho e visualização do relatório. |

```mermaid
flowchart LR
    W[Web: Next.js] --> API[API: Cloudflare Worker]
    C[Extensão Chrome] --> API
    A[Android: Flutter] --> API
    API --> G[Groq: transcrição e análise]
    API --> T[Tavily: pesquisa de fontes]
    API --> DB[(PostgreSQL no Supabase)]
    W --> AUTH[Supabase Auth: Google ou e-mail e senha]
    C --> AUTH
    A --> AUTH
    API --> AUTH
```

A web Next.js é exportada como arquivos estáticos e servida por um Worker. O Worker da API valida a sessão, chama Groq e Tavily e grava o relatório no Supabase. As duas chaves de API ficam no Worker. [Publicação da web](../system/web/README.md#publicação-no-cloudflare) · [Publicação da API](../system/backend/README.md#publicação-no-cloudflare)

O Worker trata redirecionamentos dos provedores como falhas e mantém o token da sessão e as chaves restritos aos destinos configurados. [Redirecionamentos no Cloudflare Workers](https://developers.cloudflare.com/workers/runtime-apis/request/#properties)

O cadastro por e-mail envia um código de confirmação pelo Supabase. A pessoa digita o código no cliente onde iniciou o cadastro. O Worker valida o token no Supabase e aceita sessões Google ou e-mail. As políticas do PostgreSQL continuam usando o ID do usuário para restringir o histórico ao proprietário. [Configuração do e-mail e do modelo de confirmação](../system/backend/README.md#login-por-e-mail)

## Fluxo de análise

1. O usuário entra com Google ou e-mail e senha e seleciona o conteúdo na web, na extensão ou no Android.
2. Web e Android aceitam texto digitado ou print escolhido. Por padrão, mostram uma prévia e pedem confirmação. A preferência da conta permite envio direto desses conteúdos. O Android também aceita captura autorizada pelo botão flutuante e sempre pede confirmação dessa imagem. A extensão extrai o texto da página ativa e pede confirmação.
3. O Worker valida a sessão, a entrada e a permissão da conta antes de reservar a verificação. Para um print, a Groq transcreve a imagem com `qwen/qwen3.8-27b`. A Tavily faz uma busca básica com os primeiros 400 caracteres e retorna até cinco fontes. A Groq analisa o texto e os trechos retornados com `openai/gpt-oss-120b`.
4. O resultado apresenta até cinco afirmações com justificativas e referências aos links da Tavily. Quando faltam evidências, o relatório informa a limitação ou classifica a afirmação como inconclusiva. Se um provedor falhar, a API retorna uma mensagem de erro.
5. O histórico salva o texto enviado ou extraído da imagem, o resultado e as fontes, vinculados ao usuário. O print original não é armazenado permanentemente. Cada usuário pode consultar e excluir seus próprios registros.

O envio depende de uma ação do usuário. O banco restringe o histórico à conta que criou o relatório. As cotas da Groq e da Tavily limitam a quantidade de análises. Uma busca pelos primeiros 400 caracteres pode deixar afirmações posteriores sem evidências.

Os clientes aguardam até 135 segundos no envio da análise para acomodar a sequência de chamadas de um print. A consulta e a exclusão de histórico têm prazo de 25 segundos.

Os modelos do histórico, dos planos e do consumo estão no [diagrama entidade-relacionamento](DER.md).

## Android: botão flutuante e captura

O Flutter apresenta a interface; a integração nativa Android implementa a sobreposição e a captura. As permissões são diferentes: **aparecer sobre outros apps** permite mostrar o botão flutuante, mas não autoriza ler a tela.

1. O usuário habilita a sobreposição nas configurações do Android e toca no botão flutuante para iniciar uma análise.
2. O aplicativo solicita o consentimento de captura com `MediaProjection`. O Android exige novo consentimento para cada sessão de captura; não há captura silenciosa.
3. Após o consentimento, a integração usa um serviço em primeiro plano do tipo `mediaProjection`, com as declarações exigidas pela versão do Android. Captura uma imagem, encerra a sessão e exibe a prévia para confirmação.
4. Se o usuário negar uma permissão ou a tela estiver protegida, o app explica o impedimento e não envia conteúdo. Algumas telas protegidas podem aparecer vazias ou não ser capturáveis.

A captura não fica ativa continuamente. Detalhes e requisitos variam com a versão e o SDK alvo: [MediaProjection — Android Developers](https://developer.android.com/media/grow/media-projection).

## Resultado e níveis de análise

A verificação factual e os indícios de conteúdo gerado por IA são avaliados separadamente. Na web, o relatório de indícios mostra uma conclusão, trechos do conteúdo e explicações para sinais compatíveis com geração por IA ou escrita humana.

A Groq examina sete critérios em três famílias.

**Forma**

1. **Padrões linguísticos.** Variação na sintaxe e na cadência das frases.
2. **Previsibilidade.** Uso de sequências formulaicas além do esperado para o gênero do texto.
3. **Estrutura.** Organização e encadeamento do argumento.

**Léxico**

4. **Repetição.** Recorrência de formulações ou ideias sem função aparente.
5. **Vocabulário.** Precisão das escolhas de palavras no contexto.

**Discurso**

6. **Naturalidade.** Fluidez da escrita e variação de voz.
7. **Contextualização.** Relação entre os detalhes narrados e a situação descrita.

O Worker confere os trechos no texto original e conta uma evidência por critério, sem sobreposição. A pontuação exige pelo menos 60 palavras e evidências em **três ou mais critérios de pelo menos duas famílias**.

O índice de 0 a 100% é a proporção de critérios com evidência que apontam para IA. Se dois de três critérios válidos apontam para IA, o índice é 67%. A porcentagem resume os sinais observados. A autoria continua incerta. Amostras insuficientes e falhas na avaliação retornam um resultado inconclusivo sem porcentagem. [Contrato da API e migração](../system/backend/README.md#indícios-de-geração-por-ia)

Web e Android oferecem esforço Leve no Gratuito e seletores demonstrativos Médio, Alto e Ultra no Plus. Todos usam o pipeline Light com a mesma busca e os mesmos modelos. Uma implementação de maior profundidade para os níveis superiores é uma proposta futura.

O Worker valida o plano e reserva a cota em uma transação no Supabase antes de chamar os provedores. O Gratuito permite três verificações por conta a cada dia e tem um limite compartilhado de 30 por IP confiável do Cloudflare, pseudonimizado com HMAC. Na ausência desse IP, aplica-se a cota da conta. O Plus tem verificações ilimitadas. A contagem reinicia à meia-noite em Brasília e permanece após falha do provedor ou exclusão da análise. [Planos e cotas](../system/backend/README.md#planos-e-cotas)

Web e Android oferecem checkout PIX demonstrativo para contas autenticadas. A extensão abre o checkout web em uma nova aba, onde a pessoa deve entrar com a mesma conta. O Worker habilita a ativação pelo modo demonstrativo. O QR Code é ilustrativo e a ativação não envolve cobrança.

## Configurações da conta

Na web e no Android, o menu da conta reúne Geral, Conta, Faturamento e Utilização. O nome e a preferência de confirmação são salvos nos metadados do usuário no Supabase Auth. O e-mail vem da sessão autenticada. As permissões de plano e os totais são consultados no Worker.

O faturamento é demonstrativo. A API calcula a próxima renovação mensal a partir da data de ativação, usando o último dia em meses mais curtos e o horário de Brasília. Ativações anteriores sem data registrada aparecem como **Sem registro**.

A utilização soma as verificações aceitas por conta hoje, no mês e no total. A contagem inclui reservas cujo processamento falhou e independe da exclusão do histórico. Os dados começam no primeiro consumo registrado, e os períodos seguem o horário de Brasília. [Rotas e cotas](../system/backend/README.md#planos-e-cotas)

## Referências técnicas

- [Captura de tela no Android](https://developer.android.com/media/grow/media-projection)
- [Groq GPT-OSS 120B](https://console.groq.com/docs/model/openai/gpt-oss-120b) e [Tavily Search](https://docs.tavily.com/documentation/api-reference/endpoint/search)
- [Exportação estática do Next.js](https://nextjs.org/docs/app/guides/static-exports) e [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- [Login Google no Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google)
