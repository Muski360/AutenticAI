# Auditoria e simplificação do AutenticAI

A auditoria revisou a API, as regras do banco, a web, o Android, a extensão, o protótipo e a documentação. A referência foi o fluxo de uso acadêmico descrito no repositório, com cotas aplicadas na API. As verificações foram locais.

## Número do teste

1

## Descrição

Revisar a entrada de texto e imagem, a autenticação, a reserva de cota, as respostas dos provedores e o acesso ao histórico.

## Resultado esperado

Recusar uma sessão inválida antes de qualquer operação privilegiada. Validar a cota antes de converter o print e distinguir uma resposta inválida do provedor de uma busca sem fontes.

## Resultado real

O Worker passou a exigir um identificador de usuário válido em uma sessão aceita pelo Supabase. O print é conferido antes da reserva e só é convertido em Base64 depois que a cota é aprovada. A conversão usa a implementação nativa do Worker. Respostas da Tavily sem uma lista válida de resultados retornam erro, e cada URL de fonte é interpretada uma vez. [API](../../system/backend/README.md)

`npm test` passou com 18 testes. As regressões conferem que uma sessão malformada não autoriza operações privilegiadas e que a cota recusada evita a leitura do arquivo inteiro para conversão, depois da validação do multipart. O pacote do Worker foi gerado em simulação.

No Workerd local com provedores simulados, passaram a resposta de saúde, o CORS, a recusa sem sessão e o envio de PNG até a gravação do relatório. O `npm run smoke` também passou com o Worker local e consultas de leitura ao Supabase configurado.

## Passou? S/N

S para os casos locais executados.

---

## Número do teste

2

## Descrição

Revisar requisições, estados, código compartilhado e recursos da web.

## Resultado esperado

Cancelar consultas obsoletas, manter a prévia da imagem entre as etapas da análise e preservar as rotas e o fluxo de confirmação.

## Resultado real

As consultas de histórico, plano e utilização agora são canceladas quando deixam de servir à tela. O cliente HTTP combina o cancelamento de quem chama com o tempo limite. A confirmação e a tentativa de reenvio reaproveitam o mesmo endereço temporário do print. A web compartilha a tradução de erros e ajusta a hierarquia de títulos do relatório. Foram removidos uma imagem, estilos e um alias de imports sem uso. O lint ignora a saída gerada pelo Wrangler.

Passaram o lint, os builds padrão e de exportação estática e os casos de cancelamento do cliente HTTP. O Playwright conferiu login simulado, falha e reenvio de print, remoção do endereço temporário ao iniciar nova análise, histórico, foco e quatro larguras de tela. O erro 502 simulado apareceu como esperado. Não houve exceções JavaScript no fluxo.

## Passou? S/N

S nas verificações locais.

---

## Número do teste

3

## Descrição

Revisar os fluxos Android de captura, prévia e configurações, além dos erros de abertura de fontes.

## Resultado esperado

Mostrar a captura para confirmação quando houver uma tela secundária aberta, consultar dados do plano quando necessários e apresentar um retorno útil se a fonte não puder ser aberta.

## Resultado real

A tela Geral não consulta mais o plano até que uma seção precise dele. A captura nativa volta à tela de confirmação quando Planos está aberto. O resultado da ativação fica com a tela que mantém o estado da conta. O relatório informa quando não consegue abrir uma fonte. O cliente HTTP recusa redirecionamentos em requisições autenticadas. Uma ação pendente de uma conta não obtém o token de outra conta após a troca de sessão.

Os 11 testes Flutter passaram, incluindo os casos de captura com Planos aberto, troca de conta, consulta do plano e falha ao abrir uma fonte. A análise estática terminou com nove informes preexistentes sobre a depreciação de Material. O APK de depuração compilou. O Flutter sinalizou o fim de suporte futuro às versões atuais de ferramentas Android.

## Passou? S/N

S com canal nativo simulado e build de depuração.

---

## Número do teste

4

## Descrição

Revisar autenticação e prévia na extensão, navegação e validação de arquivos no protótipo.

## Resultado esperado

Reutilizar a sessão recebida no login Google. Manter a revisão antes de enviar. Abrir a tela padrão para uma rota desconhecida e aceitar os formatos de imagem anunciados no protótipo.

## Resultado real

O login Google na extensão passou a usar a sessão já retornada pela troca de código. O painel restaura somente os botões que desativou durante a ação. O build da extensão passou. O teste local com serviços simulados conferiu a troca da sessão sem leitura adicional e, no navegador a 320 px, o foco da prévia, a confirmação, o histórico e a saída.

O protótipo abre a tela padrão com rotas inválidas, rejeita formatos fora de PNG, JPEG e WebP e mantém o conteúdo confirmado como base do relatório demonstrativo. Foram removidos ícones sem referência e uma variante de botão com regras CSS idênticas. O teste Playwright passou em 24 combinações de tela e largura, incluindo teclado, diálogo, rota inválida, imagem não suportada e movimento reduzido. [Smoke test do protótipo](../../prototype/checks/smoke.js)

## Passou? S/N

S nas simulações locais.

---

## Número do teste

5

## Descrição

Revisar dependências, arquivos gerados, links e descrições do comportamento implementado.

## Resultado esperado

Remover arquivos sem função, resolver alertas com atualizações compatíveis e manter os documentos coerentes com o código.

## Resultado real

O lockfile da raiz não tinha um manifesto ou um build correspondente e foi removido. A documentação passou a registrar o índice heurístico detalhado na web e no Android e o resumo textual na extensão. A verificação de links locais e `git diff --check` passou.

O Wrangler foi atualizado dentro da faixa já declarada para resolver o alerta de `ws` na cadeia de desenvolvimento do backend. Na web, `cross-spawn` foi atualizado de 7.0.6 para 7.1.2 no lockfile da cadeia do ESLint. O `npm audit` do backend, web e extensão terminou sem alertas. [Alerta de ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) · [Alerta de cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)

## Passou? S/N

S nas verificações executadas.

## Limites

As políticas do banco isolam os históricos por usuário. As permissões atuais deixam o titular gravar no próprio histórico, portanto um registro não atesta que foi produzido pelo Worker. Restringir essa gravação exige uma mudança coordenada no banco e no servidor. A auditoria de código não aplicou migrações remotas nem fez deploy.

O Docker estava indisponível para subir um Supabase local e repetir os testes de banco com contas distintas. A captura em aparelho físico, o login Google real e a análise ponta a ponta com os provedores reais ficaram fora da validação. A assinatura de distribuição do Android continua pendente. [Guia do Android](../../system/mobile/README.md)

O Context7 não estava disponível na sessão. A compatibilidade do Worker e das APIs de plataforma usadas nas correções foi conferida no runtime local e na documentação oficial quando necessário. [Node.js no Cloudflare Workers](https://developers.cloudflare.com/workers/runtime-apis/nodejs/)
