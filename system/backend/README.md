# API do AutenticAI

A API recebe texto ou print, pesquisa fontes com a Tavily e usa a Groq para verificar afirmações. Uma avaliação separada examina indícios linguísticos no conteúdo. O Supabase guarda o relatório no histórico da conta.

## Configuração

Execute os comandos abaixo em `system/backend/`.

1. Entre com `npx supabase login` e vincule o ambiente com `npx supabase link --project-ref REF_DO_PROJETO`. Para aplicar migrações pendentes ao projeto vinculado, rode `npx supabase db push --remote --dry-run` e depois `npx supabase db push --remote`. [Histórico](supabase/migrations/20261119000000_historico.sql) · [Planos e cotas](supabase/migrations/20261203000000_planos_e_cotas.sql) · [Configurações](supabase/migrations/20261203000100_configuracoes.sql) · [Indícios de IA](supabase/migrations/20261203000200_indicios_ia.sql)
2. Configure o provedor Google no Supabase Auth com o ID e o segredo de um cliente OAuth do Google. Cadastre no Google a URL de callback mostrada pelo Supabase e autorize no Supabase a URL de retorno do cliente. [Guia de login Google](https://supabase.com/docs/guides/auth/social-login/auth-google)
3. Use o Node.js 22 ou superior. Se você ainda não tem configuração local, copie [.env.example](.env.example) para `system/backend/.env` e preencha `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (uma chave de servidor `sb_secret_…`), `GROQ_API_KEY` e `TAVILY_API_KEY`. Gere um segredo aleatório para `QUOTA_IP_SECRET` e ajuste `ALLOWED_ORIGINS` com as origens web e da extensão, separadas por vírgula.
4. Execute `npm ci` e `npm run dev`. A API local usa `http://localhost:8787`. Reinicie o Worker após alterar as chaves. Rode `npm test` para verificar o fluxo com respostas simuladas e `npm run check` para conferir o pacote do Worker.

O `system/backend/.env` fornece a configuração local para a API e os clientes. Se `system/backend/.env.local` existir, suas variáveis têm prioridade. Os clientes recebem a URL da API e os dados públicos do Supabase. As chaves da Groq e da Tavily ficam no Worker. `API_URL` define o endereço que os clientes acessam e aceita a URL HTTPS do Worker publicado. Para um aparelho físico com `adb reverse`, defina também `ANDROID_API_URL=http://127.0.0.1:8787`. O emulador usa `10.0.2.2` quando o endereço compartilhado aponta para o computador local. [Variáveis locais no Wrangler](https://developers.cloudflare.com/workers/wrangler/environments/)

Com o Worker local em execução, use `npm run smoke` em outro terminal. O comando verifica saúde, CORS, rejeição de sessão ausente ou inválida e conexão com o Supabase. Ele também informa se os provedores Google e e-mail estão habilitados. [Relatórios de login](../../docs/relatorios_testes/login.md) · [Análise com Groq e Tavily](../../docs/relatorios_testes/groq_tavily.md)

A análise usa `openai/gpt-oss-120b` por padrão. Um print exige uma chamada de transcrição adicional à Groq. A avaliação de indícios faz uma chamada estruturada em paralelo à verificação factual quando o texto tem pelo menos 60 palavras. Cada pesquisa básica da Tavily consome um crédito. Use as cotas gratuitas das duas contas, com a cobrança por uso da Tavily desativada. [Limites da Groq](https://console.groq.com/docs/rate-limits) · [Créditos da Tavily](https://docs.tavily.com/documentation/api-credits)

## Login por e-mail

1. No Supabase hospedado, habilite **Email**, novos cadastros e **Confirm email** em Authentication → Sign In / Providers. [Configuração do Supabase Auth](https://supabase.com/docs/guides/auth/general-configuration)
2. Para confirmar por código na própria tela, configure **Confirm sign up** em Authentication → Email Templates. Use o assunto `Confirme seu e-mail no AutenticAI` e copie o [modelo de confirmação](supabase/templates/confirmation.html). Com o modelo padrão do Supabase, a pessoa confirma pelo link e volta para entrar com e-mail e senha. [Modelos de e-mail](https://supabase.com/docs/guides/auth/auth-email-templates)
3. Para entregar mensagens a usuários fora da equipe do projeto, configure SMTP próprio em Authentication. O serviço padrão do Supabase limita os destinatários aos membros da equipe. [Configuração de SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

Para testar sem enviar e-mails reais, rode `npx supabase start` em `system/backend/` com Docker ativo. O [config.toml](supabase/config.toml) já ativa a confirmação e carrega o modelo. Use a URL e a chave publicável do ambiente local na configuração de teste e abra a interface do Mailpit indicada pelo CLI para ler o código. [Testes de autenticação local](https://supabase.com/docs/guides/auth/testing-auth-flows)

## Publicação no Cloudflare

O Worker `autenticai-api` está em [autenticai-api.muski.workers.dev](https://autenticai-api.muski.workers.dev/health). As origens autorizadas são `https://autenticai-web.muski.workers.dev` e `chrome-extension://cneblicgbokemnhohbkepapiahgfnmgh`.

Para publicar uma nova versão, execute `npm test` e `npm run check` em `system/backend/`. Aplique as migrações antes de publicar o Worker. Configure `GROQ_API_KEY`, `TAVILY_API_KEY`, `SUPABASE_SECRET_KEY` e `QUOTA_IP_SECRET` como segredos do Worker. Configure também `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `ALLOWED_ORIGINS`, com os valores de produção. O histórico e a leitura do plano continuam usando o token do usuário com RLS. A chave de servidor atende à reserva de cotas e à ativação demonstrativa. Publique com `npx wrangler deploy`. [Configuração de segredos no Cloudflare](https://developers.cloudflare.com/workers/configuration/secrets/)

Se faltar uma chave de provedor, o pedido de análise retorna `503`.

Publique o Worker com suporte a sessões de e-mail antes de disponibilizar os clientes com esse método de login.

## Rotas

As rotas de análise esperam o token de acesso do Supabase em `Authorization: Bearer <token>`. O usuário obtém esse token após entrar com Google ou e-mail e senha.

| Método e rota | Comportamento |
|---|---|
| `GET /health` | Verifica se o Worker responde. |
| `POST /analises` | Recebe JSON com `texto` ou um formulário multipart com o arquivo `imagem`. Responde `201` com o ID e o relatório. |
| `GET /analises?offset=0` | Lista até 20 entradas do usuário, começando pela mais recente. |
| `GET /analises/:id` | Consulta o relatório com as afirmações e fontes. |
| `DELETE /analises/:id` | Exclui um relatório do próprio histórico e retorna `204`. |
| `GET /conta/plano` | Retorna plano, limite diário, esforços, disponibilidade do checkout e datas de ativação e renovação em Brasília. |
| `POST /conta/plano/plus-demonstrativo` | Ativa o Plus na conta autenticada e retorna suas permissões. Requer `DEMO_CHECKOUT_ENABLED=true` no Worker. |
| `GET /conta/utilizacao` | Retorna `hoje`, `mes` e `total` das verificações registradas da conta autenticada. |

O texto pode ter até 20.000 caracteres. A imagem deve ser PNG, JPEG ou WebP e ter até 5 MiB. O histórico guarda o texto analisado, as afirmações, os indícios de IA e as fontes. A imagem é processada durante a solicitação.

### Indícios de geração por IA

`POST /analises` e `GET /analises/:id` incluem `analise_ia` com `pontuacao`, `conclusao` e `evidencias`. Cada evidência informa critério, sinal compatível, trecho original e explicação. O campo textual `indicios_ia` continua disponível para os clientes existentes. Registros anteriores têm `analise_ia: null`. A migração usa a mesma função de salvamento e as políticas de histórico por conta. [Migração de indícios de IA](supabase/migrations/20261203000200_indicios_ia.sql)

A migração de indícios está aplicada no Supabase de produção e o Worker atualizado está publicado. Relatórios criados antes dessa atualização preservam o resultado original. Para obter a avaliação estruturada, envie o conteúdo em uma nova análise. A integração completa com os provedores em produção ainda precisa ser validada.

O índice é a parcela dos critérios com evidência que apontam para IA, arredondada para um inteiro de 0 a 100. O modelo recebe instruções para considerar a função de cada passagem e descartar sinais explicados pelo gênero, época ou registro, como formalidade e grafia histórica. O Worker confere os trechos e as citações entre aspas nas explicações contra o conteúdo recebido. Conta uma evidência por critério, sem sobreposição de trechos. A pontuação exige pelo menos três critérios em duas famílias entre forma, léxico e discurso. Amostras insuficientes e falhas da avaliação retornam `pontuacao: null`. A avaliação pode ser concluída mesmo quando a pesquisa termina sem fontes. O índice é heurístico, sem calibração como probabilidade de autoria. [Relatório de validação](../../docs/relatorios_testes/indicio_IA.md) · [Estudo sobre viés linguístico](https://doi.org/10.1016/j.patter.2023.100779) · [Benchmark RAID](https://aclanthology.org/2024.acl-long.674/)

Em cada afirmação, `fontes` lista as posições, a partir de 1, das fontes retornadas pela Tavily. Uma afirmação sem fonte associada fica inconclusiva.

## Planos e cotas

Contas sem um plano salvo entram no Gratuito. O Gratuito oferece três verificações por dia por conta e tem um limite compartilhado de 30 verificações por IP confiável do Cloudflare. O Worker armazena somente o HMAC desse IP. Quando a borda não fornece IP, vale a cota da conta. O Plus registra o consumo diário com verificações ilimitadas.

A migração de configurações registra novas ativações e agrega a utilização por conta. Os totais começam no primeiro consumo registrado. Assinaturas Plus anteriores à migração mantêm a data de ativação sem registro. Para novas ativações, a renovação segue o dia da ativação ou o último dia de um mês mais curto. [Migração de configurações](supabase/migrations/20261203000100_configuracoes.sql)

A reserva ocorre em uma única transação antes dos provedores. Envios aceitos consomem cota mesmo se o provedor falhar ou se a análise for excluída. A cota reinicia à meia-noite no horário de Brasília. A API retorna `429` quando um limite diário é atingido.

O campo opcional `esforco` funciona em JSON e multipart e aceita `leve`, `medio`, `alto` ou `ultra`. Envios sem o campo usam `leve`. A API retorna `403` para esforços superiores no Gratuito. Todo esforço permitido usa o pipeline Light.
