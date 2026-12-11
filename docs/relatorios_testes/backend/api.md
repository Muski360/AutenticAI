# Testes da API

| Teste | Resultado |
| --- | --- |
| `npm test` | Os três testes da execução inicial passaram. Os casos cobriram sessão, origem, análise e histórico com Groq, Tavily e Supabase simulados. |
| `npm run smoke` | API e Supabase responderam. A checagem cobriu saúde, origem local e recusa de sessão ausente ou inválida. O Google estava habilitado. |
| `npm run check` | O Worker foi empacotado em simulação. |

A revisão de 11/12/2026 passou em 39 testes do backend. [Verificação da metodologia](../analise/metodologia_analise.md) · [Testes de consumo](consumo_api.md)
