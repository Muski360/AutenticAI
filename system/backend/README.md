# API do AutenticAI

A API recebe texto ou print e pesquisa fontes com a Tavily. O modelo escolhido pelo nível avalia afirmações com base em evidência externa ou, para fatos consolidados e deduções, pelo próprio conhecimento e raciocínio. Uma etapa separada examina indícios linguísticos. O Supabase guarda o relatório no histórico da conta.

## Configuração

Execute os comandos abaixo em `system/backend/`.

1. Para testar em ambiente isolado, rode `npx supabase start` com Docker ativo e confirme que a instância local tem as migrações do projeto. O fluxo usa as RPCs da migração de reservas e salva a origem da conclusão pela migração de fundamentação factual. [Migração de reservas](supabase/migrations/20261204000000_reservas_verificacao.sql) · [Migração de fundamentação factual](supabase/migrations/20261211000000_fundamentacao_factual.sql)
2. Configure o provedor Google no Supabase Auth com o ID e o segredo de um cliente OAuth do Google. Cadastre no Google a URL de callback mostrada pelo Supabase e autorize no Supabase a URL de retorno do cliente. [Guia de login Google](https://supabase.com/docs/guides/auth/social-login/auth-google)
3. Use o Node.js 22 ou superior. Se você ainda não tem configuração local, copie [.env.example](.env.example) para `system/backend/.env` e preencha `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (uma chave de servidor `sb_secret_…`), `GROQ_API_KEY` e `TAVILY_API_KEY`. Preencha `GEMINI_API_KEY` para habilitar Médio. Gere um segredo aleatório para `QUOTA_IP_SECRET` e ajuste `ALLOWED_ORIGINS` com as origens web e da extensão, separadas por vírgula.
4. Execute `npm ci` e `npm run dev`. A API local usa `http://localhost:8787`. Reinicie o Worker após alterar as chaves. Rode `npm test` para verificar o fluxo com respostas simuladas e `npm run check` para conferir o pacote do Worker.

O `system/backend/.env` fornece a configuração local para a API e os clientes. Se `system/backend/.env.local` existir, suas variáveis têm prioridade. Os clientes recebem a URL da API e os dados públicos do Supabase. As chaves da Groq, do Gemini e da Tavily ficam no Worker. `API_URL` define o endereço que os clientes acessam e aceita a URL HTTPS do Worker publicado. Para um aparelho físico com `adb reverse`, defina também `ANDROID_API_URL=http://127.0.0.1:8787`. O emulador usa `10.0.2.2` quando o endereço compartilhado aponta para o computador local. [Segredos locais no Cloudflare](https://developers.cloudflare.com/workers/configuration/secrets/)

Com o Worker local em execução, use `npm run smoke` em outro terminal. O comando verifica saúde, CORS, rejeição de sessão ausente ou inválida e conexão com o Supabase. Ele também informa se os provedores Google e e-mail estão habilitados. [Relatórios de login](../../docs/relatorios_testes/clientes/login.md) · [Análise com Groq e Tavily](../../docs/relatorios_testes/analise/groq_tavily.md)

### Modelos e limites

- **Leve** usa [Groq GPT-OSS 120B](https://console.groq.com/docs/model/openai/gpt-oss-120b). O esforço é `medium` na verificação factual e `low` na seleção de afirmações e nos indícios de IA.
- **Médio** usa [Gemini 3.8 Flash](https://aistudio.google.com/docs/models/gemini-3.8-flash) com esforço `low` nas três etapas. Se o Gemini demorar demais, a API sugere tentar o Leve.
- **Prints** passam pela Groq (`qwen/qwen3.8-27b`) para transcrição nos dois níveis.

Para respeitar a cota de **8.000 tokens por minuto** da Groq, o Worker pode aguardar antes da próxima chamada. Veja os [limites de tokens e tempo por etapa](../../docs/ARQUITETURA.md#esforço-e-limites-por-etapa).

O fluxo pula a pesquisa e a verificação factual se nenhum fato for selecionado. A verificação factual roda quando a busca termina sem fontes. Textos com pelo menos 25 palavras passam pelos indícios após a checagem no Leve e em paralelo no Médio. Cada análise usa até duas buscas básicas distintas, de um crédito cada. [Créditos da Tavily](https://docs.tavily.com/documentation/api-credits)

O teto normal por análise é de quatro chamadas no Leve com print ou de três chamadas ao Gemini no Médio, mais a transcrição na Groq se houver print. O Worker pode fazer uma tentativa corretiva na Groq para falha de geração JSON (`400`) ou excesso de orçamento textual (`413`). Em `429`, repassa `Retry-After` quando informado. A perda de indícios ainda permite salvar a checagem factual. [Limites da Groq](https://console.groq.com/docs/rate-limits) · [Relatório de consumo](../../docs/relatorios_testes/backend/consumo_api.md)

## Login por e-mail

1. No Supabase hospedado, habilite **Email**, novos cadastros e **Confirm email** em Authentication → Sign In / Providers. [Configuração do Supabase Auth](https://supabase.com/docs/guides/auth/general-configuration)
2. Para confirmar por código na própria tela, configure **Confirm sign up** em Authentication → Email Templates. Use o assunto `Confirme seu e-mail no AutenticAI` e copie o [modelo de confirmação](supabase/templates/confirmation.html). Com o modelo padrão do Supabase, a pessoa confirma pelo link e volta para entrar com e-mail e senha. [Modelos de e-mail](https://supabase.com/docs/guides/auth/auth-email-templates)
3. Para entregar mensagens a usuários fora da equipe do projeto, configure SMTP próprio em Authentication. O serviço padrão do Supabase limita os destinatários aos membros da equipe. [Configuração de SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

Para testar sem enviar e-mails reais, rode `npx supabase start` em `system/backend/` com Docker ativo. O [config.toml](supabase/config.toml) já ativa a confirmação e carrega o modelo. Use a URL e a chave publicável do ambiente local na configuração de teste e abra a interface do Mailpit indicada pelo CLI para ler o código. [Testes de autenticação local](https://supabase.com/docs/guides/auth/testing-auth-flows)

## Publicação no Cloudflare

O Worker `autenticai-api` está em [autenticai-api.muski.workers.dev](https://autenticai-api.muski.workers.dev/health). As origens autorizadas são `https://autenticai-web.muski.workers.dev` e `chrome-extension://cneblicgbokemnhohbkepapiahgfnmgh`.

Em `system/backend/`, rode `npm ci` para preparar as dependências e `npx wrangler login` se precisar autenticar. Execute `npm run deploy` para rodar os testes, verificar o empacotamento e publicar no Cloudflare. Se uma verificação falhar, o comando para antes da publicação. O Wrangler preserva as variáveis configuradas no painel. [Comando de publicação do Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deploy)

Aplique eventuais migrações pendentes no Supabase antes da publicação. Configure `GROQ_API_KEY`, `GEMINI_API_KEY`, `TAVILY_API_KEY`, `SUPABASE_SECRET_KEY` e `QUOTA_IP_SECRET` como segredos do Worker. Configure também `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `ALLOWED_ORIGINS` com os valores de produção. O histórico e a leitura do plano usam o token do usuário com RLS. A chave de servidor atende à reserva de cotas e à ativação demonstrativa. [Configuração de segredos no Cloudflare](https://developers.cloudflare.com/workers/configuration/secrets/)

Se faltar uma chave de provedor, o pedido de análise retorna `503`.

As RPCs de reserva e salvamento da versão anterior continuam disponíveis para reversão do Worker. Em uma transição com versões simultâneas, as admissões do Worker anterior seguem as regras antigas de cota e ficam fora do contador global novo.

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

### Verificação factual

O Worker envia o conteúdo completo à etapa de seleção como frases numeradas. O modelo aponta até cinco afirmações pelo número da frase e pode selecionar um trecho literal de cada uma. Se a cópia falhar, o Worker recupera a frase indicada quando ela passa pelos filtros de tamanho e conteúdo. Uma lista vazia ou com apenas perguntas diretas encerra a seleção sem pesquisa. Uma tentativa de selecionar fatos sem nenhum vínculo válido com o original retorna `502`. [Testes de extração factual](../../docs/relatorios_testes/analise/extracao_factual.md)

Em até duas buscas, a consulta usa uma passagem literal da afirmação principal do grupo, de preferência sem a resposta em disputa. Fatos distintos sobre uma mesma entidade podem ocupar grupos diferentes. O modelo recebe título, domínio, trecho e data quando disponível para avaliar pertinência, vigência e autoridade. O campo `fontes` indexa a lista de fontes a partir de 1.

O Worker tolera diferenças de espaços e de aspas ou hífens tipográficos. Quando uma fala termina em aspas na fonte, o Worker também recupera as palavras literais se o modelo encerrar a cópia com um ponto. Partes separadas por reticências precisam ocorrer na mesma fonte, na ordem indicada. A justificativa mostra o trecho completo, e lacunas com números ou negações reconhecidas invalidam a citação.

Uma fonte primária pertinente ou uma fonte secundária forte e direta pode sustentar a conclusão. Cobertura secundária comum precisa de duas fontes com domínios e trechos distintos. Postagens em plataformas sociais têm peso fraco quando a busca não identifica quem as publicou. Evidências suficientes em sentidos opostos produzem classificação mista. Oposição credível sem resolução mantém a afirmação inconclusiva. Falhas de recuperação seguem o fluxo de erro da API. [Testes de precisão factual](../../docs/relatorios_testes/analise/precisao_factual.md)

`POST /analises` e `GET /analises/:id` informam `afirmacoes[].fundamentacao` quando há uma conclusão. `fontes` identifica conclusões sustentadas por trechos externos conferidos. `conhecimento_modelo` identifica uma avaliação de fato consolidado ou uma dedução sem confirmação externa, com `fontes: []` na afirmação. A lista geral pode conter outras fontes encontradas pela busca. Quando houver divergência, a evidência externa confiável tem prioridade. Alegações recentes, controversas, específicas, médicas, jurídicas ou sujeitas a mudanças exigem evidência externa adequada. Afirmações inconclusivas e registros anteriores podem ter `fundamentacao` ausente ou nula.

### Indícios de geração por IA

`POST /analises` e `GET /analises/:id` incluem `analise_ia` com `status`, `pontuacao`, `conclusao` e `evidencias`. Cada evidência informa critério, sinal compatível, trecho original e explicação. O campo textual `indicios_ia` mantém o resumo para os clientes existentes. Relatórios antigos podem ter `analise_ia: null` ou uma avaliação sem `status`. [Migração de indícios de IA](supabase/migrations/20261203000200_indicios_ia.sql)

O modelo avalia o conjunto da escrita, incluindo estrutura, previsibilidade, repetição, vocabulário, naturalidade, coerência e desenvolvimento das ideias. Para aceitar uma pontuação inteira entre 0 e 100, o Worker exige pelo menos um trecho e confere os trechos citados no original. O índice estima indícios linguísticos, sem determinar autoria. [Validação da metodologia](../../docs/relatorios_testes/analise/metodologia_analise.md)

- `avaliada` indica que o modelo atribuiu pontuação e o Worker conferiu os trechos citados.
- `inconclusiva` indica que o conteúdo tem menos de 25 palavras ou oferece elementos insuficientes para uma avaliação útil. Usa `pontuacao: null`.
- `indisponivel` indica falha técnica. Usa `pontuacao: null` e permite entregar a parte factual quando ela foi concluída.

### Proteção contra prompt injection

O Worker coloca as regras da tarefa na mensagem de sistema e envia texto, print, transcrição e fontes como dados externos. As integrações solicitam JSON estruturado e o Worker aplica as mesmas validações às respostas dos dois provedores. A marcação e alguns caracteres invisíveis são escapados no JSON enviado ao modelo, preservando o texto original do relatório. Os modelos operam sem ferramentas e recebem somente o contexto da análise atual.

Uma transcrição ilegível retorna `422`. Uma resposta fora do esquema na transcrição, na seleção de afirmações ou na checagem factual retorna `502`. Se só a avaliação de indícios falhar, a API pode entregar a verificação factual com o índice indisponível. O Worker confere trechos e bloqueia cópias literais de credenciais configuradas e sequências extensas dos prompts em campos gerados.

A validação reduz o risco, e o julgamento semântico das evidências e a fidelidade da transcrição continuam dependentes do modelo. As proteções foram verificadas em ambiente local. [Relatório de testes](../../docs/relatorios_testes/backend/prompt_injection.md) · [OWASP LLM01](https://genai.owasp.org/llm2026/llm012026-prompt-injection/) · [Saídas estruturadas na Groq](https://console.groq.com/docs/structured-outputs)

## Planos e cotas

Contas sem um plano salvo entram no Gratuito. O Gratuito oferece três verificações por dia por conta e tem um limite compartilhado de 30 verificações por IP confiável do Cloudflare. O Worker envia ao banco o HMAC desse IP. Quando a borda não fornece IP, vale a cota da conta. O Plus registra o consumo diário e segue sem cota comercial por conta.

A migração de configurações registra novas ativações e agrega a utilização por conta. Os totais começam no primeiro consumo registrado. Assinaturas Plus anteriores à migração mantêm a data de ativação sem registro. Para novas ativações, a renovação segue o dia da ativação ou o último dia de um mês mais curto. [Migração de configurações](supabase/migrations/20261203000100_configuracoes.sql)

Cada conta pode ter uma análise ativa e iniciar uma tentativa a cada 10 segundos. O Worker usa `QUOTA_IP_SECRET` também para assinar o conteúdo por conta. Envio idêntico é bloqueado enquanto estiver ativo ou por 30 segundos após o sucesso. Limites técnicos retornam `429` com `Retry-After` quando houver prazo conhecido.

A reserva ocorre antes dos provedores e expira em cinco minutos. Histórico e consumo da conta e da rede são confirmados juntos. A falha libera a reserva. Quando a checagem factual é salva com indícios indisponíveis, o relatório parcial confirma o consumo. A exclusão do histórico preserva o consumo já registrado. `ANALYSIS_DAILY_LIMIT` controla as admissões da API em ambos os planos. O padrão é 100 por dia de Brasília e `0` pausa novas análises. Falhas continuam contando no teto global porque podem ter custado chamadas ao provedor. [Testes de consumo](../../docs/relatorios_testes/backend/consumo_api.md)

O campo opcional `esforco` funciona em JSON e multipart e aceita `leve`, `medio`, `alto` ou `ultra`. Envios sem o campo usam `leve`. A API retorna `403` para esforços superiores no Gratuito. No Plus, `medio` seleciona Gemini nas etapas textuais. `alto` e `ultra` continuam executando Leve.
