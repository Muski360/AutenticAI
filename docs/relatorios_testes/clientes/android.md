# Testes do Android

| Caso | Resultado |
| --- | --- |
| Abrir o app no emulador Android 14 | A conta já estava autenticada. O app exibiu Nova análise, Histórico e Sair. |
| Revisar e cancelar um envio | A prévia mostrou as opções de confirmar e cancelar. O cancelamento voltou ao editor. |
| Enviar a afirmação sobre Brasília | A entrada automatizada omitiu “is”. O app analisou a frase enviada, exibiu a classificação sustentada, a justificativa e cinco fontes. |
| Abrir o histórico com a mesma conta | A análise apareceu no Android e na web. |
| Testes automatizados Flutter | Quatro testes passaram com API e captura simuladas. Cobriram interface, cancelamento, envio de print e validação de imagem. |

Nessa rodada ficaram pendentes a captura por sobreposição em aparelho, a seleção de imagem real, a exclusão pelo Android e o login desde o início. [Testes de login](login.md) · [Verificações posteriores na auditoria](../auditoria.md)

Em 11/12/2026, os 11 testes Flutter passaram, incluindo a seleção de Médio após a ativação simulada do Plus. Em execução separada, o cliente HTTP Dart enviou um print em multipart para a API local. Groq, extração do Gemini e Tavily responderam, mas a etapa factual do Gemini esgotou o teto de geração e a API retornou `502`. O teto maior foi verificado com mocks. A execução em aparelho ou emulador ficou pendente nessa rodada. [Resultado e consumo](../analise/groq_tavily.md#esforços-leve-e-médio)
