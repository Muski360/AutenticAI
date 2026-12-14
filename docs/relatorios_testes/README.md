# Relatórios de testes do AutenticAI

Em 14/12/2026, o Leve concluiu a análise em produção em 5,5 segundos. No Médio, duas verificações factuais excederam o prazo durante os testes. [Resultados e limites da rodada](analise/groq_tavily.md#esforços-leve-e-médio)

| Área | Relatórios |
| --- | --- |
| Análise de conteúdo | [Metodologia](analise/metodologia_analise.md) · [Precisão factual](analise/precisao_factual.md) · [Indícios de IA](analise/indicio_IA.md) |
| Casos de análise | [Extração factual](analise/extracao_factual.md) · [Esforços Leve e Médio](analise/groq_tavily.md#esforços-leve-e-médio) · [Notícias e prints](analise/noticias_e_prints.md) |
| Backend | [API](backend/api.md) · [Consumo e cotas](backend/consumo_api.md) · [Segurança dos prompts](backend/prompt_injection.md) |
| Clientes | [Web](clientes/web.md) · [Android](clientes/android.md) · [Extensão Chrome](clientes/extensao.md) · [Login](clientes/login.md) |
| Projeto | [Auditoria geral](auditoria.md) |

## Uso de IA no projeto

A equipe usou OpenAI Codex (GPT-6.2 Sol, GPT-6.1 Terra e GPT-6 Luna) para desenvolver o código, revisar a arquitetura, corrigir problemas e executar testes. Cada tarefa recebeu instruções próprias e teve revisão humana. [Amostras de indícios de IA](analise/indicio_IA_amostras.json)
