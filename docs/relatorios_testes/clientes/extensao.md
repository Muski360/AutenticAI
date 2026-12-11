# Testes da extensão Chrome

O comando `npm run build` gerou a pasta `dist` no reteste. A primeira tentativa recebeu um erro de URL porque as variáveis do arquivo local estavam na mesma linha. Corrigimos a formatação antes de repetir o build.

O carregamento no Chrome e a análise de uma página ficaram pendentes nessa rodada. Testes posteriores simularam o login, a prévia e o histórico no popup. [Auditoria da extensão](../auditoria.md) · [Testes de login](login.md)
