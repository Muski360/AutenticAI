# Testes da API

| Teste | Resultado |
| --- | --- |
| `npm test` | Os três testes da execução inicial passaram. Os casos cobriram sessão, origem, análise e histórico com Groq, Tavily e Supabase simulados. |
| `npm run smoke` | API e Supabase responderam. A checagem cobriu saúde, origem local e recusa de sessão ausente ou inválida. O Google estava habilitado. |
| `npm run check` | O Worker foi empacotado em simulação. |

A revisão de 11/12/2026 passou em 39 testes do backend. [Verificação da metodologia](../analise/metodologia_analise.md) · [Testes de consumo](consumo_api.md)

Na revisão dos níveis de esforço, os 44 testes passaram e `npm run check` empacotou o Worker em simulação. Os mocks verificaram a permissão Plus, as chaves exigidas por tipo de envio, Groq na transcrição e Gemini nas etapas textuais do Médio. Também verificaram respostas truncadas ou com propostas de ferramentas, correção limitada de `400` e `413`, `Retry-After` em `429`, relatório factual parcial e estorno de falhas. [Ensaios com provedores reais](../analise/groq_tavily.md#esforços-leve-e-médio)
