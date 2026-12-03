# Fluxos e prototipagem — AutenticAI

## Objetivo

Este documento descreve os fluxos dos clientes do projeto acadêmico. O [protótipo visual](../prototype/README.md) é uma demonstração separada e não realiza análises reais. Para cores e componentes, consulte a [identidade visual](IDENTIDADE_VISUAL.md).

## Fluxo principal

```mermaid
flowchart TD
    A[Entrar com Google ou e-mail e senha] --> B{Escolher conteúdo}
    B -->|Web| C[Digitar texto ou enviar print]
    B -->|Chrome| D[Ler texto da página ativa]
    B -->|Android| E[Digitar texto, escolher print ou autorizar captura pelo botão flutuante]
    C --> F[Revisar prévia]
    D --> F
    E --> F
    F -->|Confirmar| Q[Validar plano e reservar cota]
    F -->|Cancelar| B
    Q -->|Permitido| G[Pesquisar com Tavily e analisar com Groq]
    Q -->|Limite atingido| H
    G --> H[Mostrar resultado ou erro]
    H --> I[Consultar ou excluir no histórico]
```

A prévia informa que o conteúdo será enviado aos provedores. A análise é iniciada somente após confirmação. No Android, a sobreposição e a captura exigem autorizações distintas. A sessão de captura é encerrada após obter a imagem. Detalhes em [Arquitetura](ARQUITETURA.md).

Na web e no Android, o usuário escolhe Leve ou um dos níveis demonstrativos do Plus. Ao escolher um nível superior no Gratuito, a interface oferece acesso aos planos. O processamento permanece Leve em todos os níveis.

Para simular o upgrade, o usuário autenticado abre o checkout na web ou no Android, escolhe PIX e continua. O QR Code é ilustrativo e não há cobrança. A extensão abre o checkout web em outra aba, onde é necessário entrar com a mesma conta. A ativação depende do modo demonstrativo no Worker.

## Telas principais

| Tela | Conteúdo e ações |
|---|---|
| **Acesso** | Entrar com Google ou e-mail e senha, criar conta, confirmar o e-mail com um código e encerrar a sessão. |
| **Nova análise** | Na web e no Android, digitar texto, escolher print e selecionar esforço. No Android, também iniciar captura pelo botão flutuante. Na extensão, ler a aba ativa. |
| **Prévia** | Mostrar o texto ou a imagem que será enviada, informar o uso de IA e permitir confirmar ou cancelar. |
| **Resultado** | Mostrar afirmações, classificação, justificativas e fontes disponíveis. Apresentar indícios de IA separadamente, sem percentual ou garantia de autoria. |
| **Histórico** | Consultar e excluir as próprias análises; mostrar texto, resultado e fontes, sem guardar o print original. |
| **Planos e checkout** | Comparar Gratuito e Plus, consultar o plano atual e simular a ativação do Plus com PIX ilustrativo quando habilitada. |

## Estados e falhas

- **Processando:** indicar que a análise está em andamento, sem prometer tempo de resposta.
- **Inconclusivo:** explicar quando não houver evidências suficientes ou fontes disponíveis.
- **Falha de análise ou conexão:** informar o problema e permitir nova tentativa, preservando a entrada quando possível.
- **Permissão negada ou tela protegida:** explicar a restrição; não capturar nem enviar conteúdo sem autorização.
- **Sem texto verificável:** informar que não foram encontradas afirmações analisáveis, sem inventar uma classificação.

O protótipo atual inclui uma opção de link e resultados fictícios da interface anterior. Os fluxos acima definem as entradas do projeto.
