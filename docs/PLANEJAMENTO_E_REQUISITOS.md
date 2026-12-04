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
| RF06 | Analisar afirmações com a Groq e apresentar justificativas com fontes encontradas pela Tavily. |
| RF07 | Apresentar indícios de IA separadamente. Na web e no Android, incluir conclusão, trechos, explicações, possíveis sinais de escrita humana e pontuação heurística quando houver evidências suficientes. |
| RF08 | Consultar e excluir as próprias análises no histórico. |
| RF09 | Informar processamento, falha, falta de evidências e permissões negadas. |
| RF10 | Comparar os planos e apresentar o plano atual da conta. |
| RF11 | Selecionar esforço na web e no Android, com acesso aos níveis demonstrativos conforme o plano. |
| RF12 | Demonstrar a ativação do Plus por PIX para uma conta autenticada quando o modo demonstrativo estiver habilitado. |
| RF13 | Alterar o nome e a preferência de confirmação, consultar conta, faturamento demonstrativo e utilização na web e no Android. |

Quando possível, classificar afirmações como **sustentadas, contraditas, com evidências mistas ou inconclusivas**. A ausência de fontes não prova que uma afirmação seja falsa. Os indícios de IA também podem estar errados e não determinam a veracidade do conteúdo.

## Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF01 | Usar HTTPS e restringir o histórico a seu proprietário. |
| RNF02 | Analisar conteúdo somente por ação do usuário; informar o envio ao provedor de IA. |
| RNF03 | Salvar texto, resultado e fontes; não guardar o print original permanentemente. |
| RNF04 | Manter interfaces legíveis, responsivas e acessíveis por teclado ou toque. |
| RNF05 | Tratar erros de conexão, limites do provedor e indisponibilidade de fontes com mensagens claras. |
| RNF06 | Validar a cota de forma atômica antes das chamadas aos provedores e manter o consumo independente do histórico. |

## Tecnologias e entregas

| Parte | Tecnologia ou entrega |
|---|---|
| Web e API | Next.js e Cloudflare Workers |
| Extensão | Chrome Manifest V3 |
| Android | Flutter e integração nativa para sobreposição e captura |
| Dados e login | PostgreSQL e autenticação Google ou e-mail e senha no Supabase |
| Análise e pesquisa | Groq (`openai/gpt-oss-120b`) e Tavily Search |

O processamento disponível é o **Light (Leve)**. Na web e no Android, Médio, Alto e Ultra estão disponíveis no Plus como seleções demonstrativas e usam o mesmo processamento Leve. Investigações mais aprofundadas para esses níveis são propostas futuras, sem recursos ou modelos definidos.

| Benefício | Gratuito | Plus |
|---|---|---|
| Preço | R$ 0 | R$ 20/mês |
| Verificações | 3 por dia | Ilimitadas |
| Verificação de informações e indícios de IA | Sim | Sim |
| Esforços disponíveis | Leve | Leve, Médio, Alto e Ultra demonstrativos |

O checkout é uma simulação sem cobrança. A extensão abre o checkout web em outra aba. As regras de cota e ativação estão no [guia do backend](../system/backend/README.md#planos-e-cotas).

## Critérios de conclusão

A entrega deve demonstrar login, análise nas três plataformas, resultado com fontes quando disponíveis, histórico individual e tratamento de falhas. A captura Android deve respeitar as permissões e informar quando uma tela estiver protegida.
