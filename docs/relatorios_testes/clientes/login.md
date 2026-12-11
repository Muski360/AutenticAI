# Testes de login

Rodada de 26/11/2026 para o requisito RF01. Os casos passaram nas condições abaixo. [Requisitos funcionais](../../PLANEJAMENTO_E_REQUISITOS.md#requisitos-funcionais)

## Acesso e cadastro

| Caso | Ambiente e resultado |
| --- | --- |
| Entrar com Google | Playwright com Google simulado na web e no popup. Os dois clientes iniciaram o fluxo com PKCE, trocaram o código e abriram a área de análise. |
| Entrar com e-mail e senha | Supabase local na web e respostas simuladas no Flutter e no popup. A senha errada exibiu erro. A correta iniciou a sessão. Sair voltou à tela de acesso. |
| Criar e confirmar uma conta | O Mailpit recebeu o código do Supabase local. A conta ficou bloqueada até confirmar. O código errado falhou e o correto iniciou a sessão. Flutter e popup também passaram com respostas simuladas. |
| Reabrir o popup durante o cadastro | Com Chrome e Supabase simulados, o popup recuperou o endereço pendente e o removeu ao confirmar. |
| Consultar e excluir histórico | Com duas contas e banco local, cada conta viu só seu histórico. Acesso ou exclusão de registro alheio retornou `404`. Exclusão própria retornou `204`. Sessão ausente ou inválida retornou `401` e a anônima retornou `403` no teste automatizado. |

## Verificações dos clientes

- Oito testes do backend, empacotamento em simulação e smoke local passaram. [Testes do Worker](../../../system/backend/api/worker.test.js)
- Lint e builds da web e da extensão passaram. O Playwright verificou foco e envio por teclado na web entre 320 e 1440 px e no popup a 320 px, sem exceções JavaScript.
- Seis testes Flutter passaram, incluindo senha inválida, saída e confirmação de cadastro. [Testes Flutter](../../../system/mobile/test/login_test.dart)

No ambiente hospedado, faltou validar o retorno real do Google e a entrega do e-mail de confirmação pelo SMTP configurado. [Configuração de e-mail](../../../system/backend/README.md#login-por-e-mail)
