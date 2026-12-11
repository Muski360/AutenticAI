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
    C --> P{Confirmar antes de enviar?}
    D --> F
    E --> P
    P -->|Sim ou captura Android| F[Revisar prévia]
    P -->|Desativado, texto ou print escolhido| S[Enviar conteúdo]
    S --> Q[Validar plano e reservar cota]
    F -->|Confirmar| Q[Validar plano e reservar cota]
    F -->|Cancelar| B
    Q -->|Permitido| G[Priorizar afirmações, pesquisar fontes e verificar]
    Q -->|Limite atingido| H
    G --> H[Mostrar resultado ou erro]
    H --> I[Consultar ou excluir no histórico]
```

A confirmação antes do envio vem habilitada na web e no Android. Se a pessoa desativá-la nas configurações, o envio explícito de texto ou print escolhido inicia a análise diretamente. A extensão e as capturas pelo botão flutuante do Android mostram a prévia e exigem confirmação. A interface informa o envio aos provedores. No Android, a sobreposição e a captura exigem autorizações distintas. A sessão de captura é encerrada após obter a imagem. Detalhes em [Arquitetura](ARQUITETURA.md).

O Gratuito oferece Leve e o Plus habilita Médio na web, na extensão e no Android. A web e o Android oferecem acesso aos planos quando uma escolha exige Plus. Nesses dois clientes, Alto e Ultra são demonstrativos e executam Leve.

Para simular o upgrade, o usuário autenticado abre o checkout na web ou no Android, escolhe PIX e continua. O QR Code é ilustrativo e não há cobrança. A extensão abre o checkout web em outra aba, onde é necessário entrar com a mesma conta. A ativação depende do modo demonstrativo no Worker.

## Telas principais

| Tela | Conteúdo e ações |
|---|---|
| **Acesso** | Entrar com Google ou e-mail e senha, criar conta, confirmar o e-mail com um código e encerrar a sessão. |
| **Nova análise** | Na web e no Android, digitar texto, escolher print e selecionar esforço. No Android, também iniciar captura pelo botão flutuante. Na extensão, ler a aba ativa. |
| **Prévia** | Mostrar o texto ou a imagem que será enviada, informar o uso de IA e permitir confirmar ou cancelar. |
| **Resultado** | Mostrar afirmações, classificação, justificativas e a base da conclusão, com as fontes que a sustentam quando disponíveis. Na web e no Android, apresentar indícios de IA em uma seção própria com conclusão, trechos, explicações e índice heurístico quando houver evidências suficientes. |
| **Histórico** | Consultar e excluir as próprias análises; mostrar texto, resultado e fontes, sem guardar o print original. |
| **Planos e checkout** | Comparar Gratuito e Plus, consultar o plano atual e simular a ativação do Plus com PIX ilustrativo quando habilitada. |
| **Configurações** | Na web e no Android, alterar a confirmação antes do envio e o nome, consultar e-mail e plano, faturamento demonstrativo e utilização. |

## Estados e falhas

- **Processando:** indicar que a análise está em andamento, sem prometer tempo de resposta.
- **Inconclusivo** quando faltarem elementos suficientes para avaliar a afirmação ou o padrão de escrita. Explicar a limitação.
- **Falha de análise ou conexão** quando uma etapa estiver indisponível. Informar o problema e permitir nova tentativa, preservando a entrada quando possível.
- **Limite de análise:** exibir a mensagem da API sobre envios repetidos, análises em andamento ou cotas.
- **Permissão negada ou tela protegida:** explicar a restrição; não capturar nem enviar conteúdo sem autorização.

O protótipo atual inclui uma opção de link e resultados fictícios da interface anterior. Os fluxos acima definem as entradas do projeto.
