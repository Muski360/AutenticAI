# Auditoria do AutenticAI

A auditoria verificou a API, o banco, os clientes e o protótipo em ambiente local. Os casos abaixo passaram nas condições registradas.

| Área | O que mudou e como testamos |
| --- | --- |
| API | O Worker passou a recusar sessão inválida antes de operações privilegiadas e a conferir a cota antes de converter o print. Passaram 18 testes e o empacotamento em simulação. O teste local verificou saúde, origem autorizada, recusa sem sessão e análise de PNG com serviços simulados. O smoke também consultou o Supabase configurado. |
| Web | A navegação passou a cancelar consultas antigas e reaproveitar a prévia ao reenviar um print. Lint e builds passaram. O Playwright verificou reenvio, histórico, foco e quatro larguras com login simulado. |
| Android | A captura passou a abrir a prévia mesmo com Planos aberto. A troca de conta preservou o isolamento da sessão, e o relatório passou a informar falha ao abrir uma fonte. Passaram 11 testes com captura simulada e o build de depuração. A análise estática registrou nove avisos de depreciação já existentes. |
| Extensão e protótipo | A extensão reutilizou a sessão do Google e passou no build e nos fluxos simulados do popup a 320 px. O protótipo tratou rota inválida, arquivos não aceitos e confirmação de envio. O Playwright passou em 24 combinações de tela e largura. |
| Dependências e documentação | Removemos o lockfile sem projeto na raiz e atualizamos dependências de desenvolvimento com alertas. `npm audit` terminou sem alertas no backend, web e extensão. Links locais e `git diff --check` passaram. |

[Testes do protótipo](../../prototype/checks/smoke.js) · [Alerta de ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) · [Alerta de cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)

## Limites da rodada

As políticas do banco isolam o histórico entre contas. O próprio titular ainda pode gravar no seu histórico, de modo que um registro sozinho não garante que veio do Worker.

A auditoria não repetiu o teste de banco com duas contas por indisponibilidade do Docker. Captura em aparelho físico, login real do Google e análise com provedores reais ficaram fora da rodada. A assinatura do Android para distribuição ficou pendente. [Testes de login](clientes/login.md) · [Guia do Android](../../system/mobile/README.md) · [Análise com provedores reais](analise/metodologia_analise.md)
