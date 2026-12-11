# Testes da extensão Chrome

O comando `npm run build` gerou a pasta `dist` no reteste. A primeira tentativa recebeu um erro de URL porque as variáveis do arquivo local estavam na mesma linha. Corrigimos a formatação antes de repetir o build.

O carregamento no Chrome e a análise de uma página ficaram pendentes nessa rodada. Testes posteriores simularam o login, a prévia e o histórico no popup. [Auditoria da extensão](../auditoria.md) · [Testes de login](login.md)

Em 11/12/2026, o build passou. No Chrome, o popup compilado foi testado com sessão e leitura da aba simuladas. Médio ficou desabilitado no Gratuito e pôde ser selecionado no Plus. O envio real manteve o esforço certo, fez a extração e recebeu `504` após a checagem factual expirar. A prévia foi preservada e o reteste com resposta simulada exibiu o relatório. [Resultado e consumo](../analise/groq_tavily.md#esforços-leve-e-médio)
