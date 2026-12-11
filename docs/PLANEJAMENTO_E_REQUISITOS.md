# Planejamento e requisitos — AutenticAI

## Problema e objetivo

Verificar informações encontradas na internet pode exigir tempo e consultas a várias fontes. O AutenticAI é um projeto acadêmico do SENAI que ajuda nessa pesquisa, apresentando explicações e referências em uma interface simples.

## Requisitos funcionais

| ID | O sistema deverá permitir |
|---|---|
| RF01 | Entrar com Google ou e-mail e senha, cadastrar uma conta com confirmação por e-mail e encerrar a sessão pelo Supabase Auth. |
| RF02 | Enviar texto digitado ou print escolhido para análise na web e no Android. |
| RF03 | Solicitar a análise do texto da página ativa pela extensão Chrome. |
| RF04 | Usar um botão flutuante no Android para iniciar a captura, após as permissões necessárias. |
| RF05 | Revisar e confirmar o conteúdo antes de enviá-lo para análise, com opção de envio direto de texto ou print escolhido na web e no Android. |
| RF06 | Priorizar afirmações de todo o conteúdo, pesquisar fontes com a Tavily e indicar se a conclusão se apoia em evidências externas conferidas ou no conhecimento e raciocínio do modelo. |
| RF07 | Apresentar indícios de IA separadamente. Na web e no Android, incluir conclusão, trechos, explicações, possíveis sinais de escrita humana e pontuação heurística quando houver evidências suficientes. |
| RF08 | Consultar e excluir as próprias análises no histórico. |
| RF09 | Informar processamento, inconclusão, indisponibilidade técnica e permissões negadas. |
| RF10 | Comparar os planos e apresentar o plano atual da conta. |
| RF11 | Selecionar Leve ou Médio na web, na extensão e no Android, conforme o plano. Web e Android também mostram Alto e Ultra como demonstração. |
| RF12 | Demonstrar a ativação do Plus por PIX para uma conta autenticada quando o modo demonstrativo estiver habilitado. |
| RF13 | Alterar o nome e a preferência de confirmação, consultar conta, faturamento demonstrativo e utilização na web e no Android. |

Classificar afirmações como **sustentadas, contraditas, com evidências mistas ou inconclusivas**. Dar prioridade às evidências externas confiáveis em caso de divergência e exigir fundamentação externa para alegações recentes, controversas, específicas, médicas, jurídicas ou sujeitas a mudanças. A pontuação de indícios de IA estima características da escrita e indica o que foi observado nos trechos apresentados.

## Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF01 | Usar HTTPS e restringir o histórico a seu proprietário. |
| RNF02 | Analisar conteúdo somente por ação do usuário; informar o envio ao provedor de IA. |
| RNF03 | Salvar texto, resultado e fontes; não guardar o print original permanentemente. |
| RNF04 | Manter interfaces legíveis, responsivas e acessíveis por teclado ou toque. |
| RNF05 | Tratar erros de conexão, limites do provedor e indisponibilidade de fontes com mensagens claras. |
| RNF06 | Reservar a capacidade em transação antes dos provedores, conter concorrência e repetições e liberar a cota comercial em caso de falha. Confirmar o consumo da conta no salvamento. |
| RNF07 | Separar as instruções da análise dos dados externos, validar as respostas dos provedores no backend e calcular o índice de indícios a partir das evidências aceitas. |

## Tecnologias e entregas

| Parte | Tecnologia ou entrega |
|---|---|
| Web e API | Next.js e Cloudflare Workers |
| Extensão | Chrome Manifest V3 |
| Android | Flutter e integração nativa para sobreposição e captura |
| Dados e login | PostgreSQL e autenticação Google ou e-mail e senha no Supabase |
| Análise e pesquisa | Groq (`openai/gpt-oss-120b`), Gemini (`gemini-3.8-flash`) e Tavily Search |

O **Leve** usa Groq nas etapas textuais e o **Médio** usa Gemini. Os dois níveis usam Groq para transcrever prints e Tavily para pesquisar fontes. Alto e Ultra executam Leve na demonstração.

| Benefício | Gratuito | Plus |
|---|---|---|
| Preço | R$ 0 | R$ 20/mês |
| Cota de verificações por conta | 3 por dia | Sem cota comercial |
| Verificação de informações e indícios de IA | Sim | Sim |
| Esforços disponíveis | Leve | Leve e Médio. Alto e Ultra são demonstrativos na web e no Android. |

O checkout é uma simulação sem cobrança. A extensão abre o checkout web em outra aba. Ambos os planos seguem os limites técnicos de frequência, concorrência e capacidade do serviço. [Regras de cota e ativação](../system/backend/README.md#planos-e-cotas)

## Critérios de conclusão

A entrega deve demonstrar login, análise nas três plataformas, resultado com fontes quando disponíveis, histórico individual e tratamento de falhas. A captura Android deve respeitar as permissões e informar quando uma tela estiver protegida.
