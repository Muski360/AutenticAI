# AutenticAI na web

Cliente em Next.js para login com Google ou e-mail e senha, análise de texto ou print e histórico.

Os relatórios identificam se cada conclusão tem evidência externa ou se vem do conhecimento do modelo. A seção de indícios linguísticos apresenta conclusão, trechos do conteúdo e explicações. A pontuação heurística aparece quando há evidência no texto. A interface distingue uma avaliação inconclusiva de uma avaliação indisponível por falha técnica. [Metodologia e contrato da API](../backend/README.md#indícios-de-geração-por-ia)

A página inicial continua disponível com a sessão ativa. Use `/analise` para enviar conteúdo e `/historico` para consultar análises salvas. Ao acessar qualquer uma dessas páginas sem sessão, entre na conta para continuar.

Depois do envio, a área de análise mantém o conteúdo em uma seção expansível e mostra que a solicitação está em processamento. O resultado ocupa a mesma área, com atalhos para verificação factual, indícios de IA e fontes. Em caso de erro, o conteúdo é preservado para editar ou tentar novamente.

A seção **Planos** da página inicial e a rota `/planos` comparam Gratuito e Plus. O checkout exige login e encaminha visitantes sem sessão para `/planos/entrar`. A ativação via PIX demonstrativo requer `DEMO_CHECKOUT_ENABLED=true` no Worker. O QR Code contém apenas texto ilustrativo e o total a pagar é R$ 0,00. A cota e o acesso aos esforços vêm da API. [Configuração de planos e cotas](../backend/README.md#planos-e-cotas)

Em `system/web/`, execute:

```sh
npm ci
npm run dev
```

O Next.js lê os valores públicos da configuração compartilhada em `system/backend/`. As variáveis `NEXT_PUBLIC_*` documentadas abaixo podem sobrescrever esses valores na web. Use a mesma origem da web em `ALLOWED_ORIGINS` no backend e reinicie o Next.js após alterar as variáveis. [Configuração compartilhada](../backend/README.md#configuração)

No Supabase Auth, habilite o provedor Google e autorize `http://localhost:3000/` como URL de retorno para o ambiente local. Configure o callback do Supabase no cliente OAuth do Google. A aplicação usa a página inicial para concluir o login no mesmo navegador. [Guia do Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

Inicie a [API local](../backend/README.md) e abra [localhost:3000](http://localhost:3000). Entre com um dos métodos disponíveis. Para criar uma conta por e-mail, use **Criar conta** e digite o código recebido na própria página. [Configuração de e-mail](../backend/README.md#login-por-e-mail) · [Testes de login](../../docs/relatorios_testes/clientes/login.md)

Envie um texto com pelo menos 25 palavras e uma afirmação verificável para testar a verificação factual e a avaliação de indícios de IA. Abra o relatório pelo histórico para conferir se ele foi salvo. Use `npm run lint` e `npm run build` para validar o projeto.

No espaço autenticado, o menu da conta abre as **Configurações**. A confirmação antes do envio vem habilitada. A preferência e o nome ficam no Supabase Auth. Faturamento e utilização usam os dados da API no horário de Brasília.

## Publicação no Cloudflare

A [web publicada](https://autenticai-web.muski.workers.dev/) é servida por Workers Static Assets. A `Site URL` do Supabase aponta para essa origem, e a lista de redirecionamentos inclui `https://autenticai-web.muski.workers.dev/`. A exportação estática inclui `robots.txt` e `sitemap.xml` (com `/` e `/planos`) gerados por `app/robots.ts` e `app/sitemap.ts`, além de `public/llms.txt` na raiz.

No Windows, o pós-build de `npm run build` corrige os caminhos dos segmentos da exportação estática usados na navegação do Next.js. [Issue do Next.js](https://github.com/vercel/next.js/issues/85374)

Para republicar, instale as dependências em `system/backend/` e `system/web/`. Use os valores públicos do Supabase no arquivo compartilhado ou configure `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` no ambiente de build. Em PowerShell, execute em `system/web/`:

```powershell
$env:CLOUDFLARE_STATIC_EXPORT = '1'
$env:NEXT_PUBLIC_API_URL = 'https://autenticai-api.muski.workers.dev'
npm run build
if ($LASTEXITCODE -eq 0) {
  & ../backend/node_modules/.bin/wrangler.cmd deploy --config wrangler.jsonc
}
Remove-Item Env:CLOUDFLARE_STATIC_EXPORT
Remove-Item Env:NEXT_PUBLIC_API_URL
```
