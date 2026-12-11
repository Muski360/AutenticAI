# Relatórios de testes do AutenticAI

Na rodada com esforço alto (`high`), a verificação factual sustentou um cálculo sem fonte pertinente e indicou que a conclusão veio do conhecimento do modelo. No reteste sobre Sydney, citou uma fonte que identifica Canberra como capital da Austrália. Nos indícios de IA, 0 de 5 análises elegíveis exibiram índice. As rodadas também usaram instruções, amostras e condições de execução diferentes. [Resultados de low e high](analise/metodologia_analise.md)

| Área | Relatórios |
| --- | --- |
| Análise de conteúdo | [Metodologia](analise/metodologia_analise.md) · [Precisão factual](analise/precisao_factual.md) · [Indícios de IA](analise/indicio_IA.md) |
| Casos de análise | [Extração factual](analise/extracao_factual.md) · [Esforços Leve e Médio](analise/groq_tavily.md#esforços-leve-e-médio) · [Notícias e prints](analise/noticias_e_prints.md) |
| Backend | [API](backend/api.md) · [Consumo e cotas](backend/consumo_api.md) · [Segurança dos prompts](backend/prompt_injection.md) |
| Clientes | [Web](clientes/web.md) · [Android](clientes/android.md) · [Extensão Chrome](clientes/extensao.md) · [Login](clientes/login.md) |
| Projeto | [Auditoria geral](auditoria.md) |

## Uso de IA no projeto

A equipe usou OpenAI Codex (GPT-6.2 Sol, GPT-6.1 Terra e GPT-6 Luna) para desenvolver o código, revisar a arquitetura, corrigir problemas e executar testes. Cada tarefa recebeu instruções próprias e teve revisão humana. [Amostras de indícios de IA](analise/indicio_IA_amostras.json)
