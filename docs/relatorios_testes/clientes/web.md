# Testes da web

| Caso | Resultado |
| --- | --- |
| Abrir a web local com sessão Google | A sessão já estava ativa. A página mostrou Nova análise, Histórico e Sair. |
| Revisar e enviar “A Lua emite luz própria.” | A prévia mostrou o texto. Após confirmar, a análise contradisse a alegação e exibiu cinco fontes, incluindo resultados de redes sociais. |
| Reabrir e excluir o relatório sobre a Lua | O histórico abriu o relatório e confirmou a exclusão. |
| Consultar análise enviada pelo Android | A análise sobre Brasília apareceu no histórico da mesma conta. |
| Redimensionar para 375 × 812 | A sessão e os controles permaneceram disponíveis. O console ficou sem erros. A inspeção visual completa e o teclado ficaram pendentes nessa largura. |

[Testes de login e teclado](login.md) · [Verificações posteriores na auditoria](../auditoria.md)

Em 11/12/2026, no Chrome com viewport de 390 × 844, o seletor aceitou Médio pelo teclado e a prévia informou o uso do Gemini. O envio real pela API local sustentou a afirmação sobre Ottawa, exibiu 35% de indícios e apareceu no histórico. A autenticação, o plano e o histórico usaram respostas locais simuladas. [Resultado e consumo](../analise/groq_tavily.md#esforços-leve-e-médio)
