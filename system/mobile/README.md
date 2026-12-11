# AutenticAI para Android

Cliente Flutter para Android 8 ou superior. Permite analisar texto digitado, um print escolhido no aparelho ou uma captura iniciada pelo botão flutuante.

No relatório, cada conclusão identifica sua base em fontes ou no conhecimento do modelo. A seção de indícios de IA distingue a falta de evidências no texto da indisponibilidade por falha técnica. [Contrato da API](../backend/README.md#verificação-factual)

Prepare a [configuração compartilhada](../backend/README.md#configuração) e inicie a API. No emulador, o app acessa a API local por `10.0.2.2:8787`. Em um aparelho físico com depuração USB, use `adb reverse tcp:8787 tcp:8787` e defina `ANDROID_API_URL=http://127.0.0.1:8787` no arquivo compartilhado.

O Supabase do projeto já aceita o retorno `br.edu.senai.autenticai://login-callback`. Em outro projeto, cadastre essa URL no Supabase Auth e habilite o Google.

```sh
flutter pub get
node flutter.mjs run
```

Execute os comandos em `system/mobile/`. Use `node flutter.mjs apk` para gerar um APK de teste. Com a API em HTTP, o script usa o modo de depuração. Para distribuir, configure a URL HTTPS do Worker e uma chave de assinatura de produção. A configuração atual do Gradle usa a chave de depuração também no build release. [Assinatura de apps Android](https://developer.android.com/studio/publish/app-signing)

1. Entre com Google ou e-mail e senha. Ao cadastrar uma conta, informe o código recebido no próprio app. Use **Abrir histórico** para validar a sessão no Supabase. [Configuração de e-mail](../backend/README.md#login-por-e-mail) · [Testes de login](../../docs/relatorios_testes/clientes/login.md)
2. Digite um texto e clique em **Revisar texto**, ou use **Escolher print**. A prévia permite confirmar ou cancelar. Com a confirmação desativada nas configurações, use **Enviar texto** ou **Enviar print**.
3. Para capturar outro app, use **Autorizar sobreposição** e permita que o AutenticAI apareça sobre outros apps. Volte e toque em **Ativar botão flutuante**.
4. Abra a tela desejada, toque na logo flutuante e autorize a captura no diálogo do Android. A prévia aparece no AutenticAI. Use **Cancelar prévia** para testar a captura sem gastar cota.

Segure a logo até aparecer a lixeira vermelha. Arraste a logo e solte para posicioná-la. Para remover o botão, solte sobre a lixeira ou toque em **Desativar botão flutuante** no app.

Na área de análise, use **Planos** para consultar seu plano. O Gratuito oferece três verificações por dia com esforço Leve. O Plus habilita Médio e tem verificações ilimitadas no plano. Alto e Ultra são demonstrativos e executam Leve. O upgrade via PIX ilustrativo exige sessão ativa e `DEMO_CHECKOUT_ENABLED=true` no Worker. Depois da ativação, o app volta à análise com a tag **PLUS**. [Configuração de planos e cotas](../backend/README.md#planos-e-cotas)

O Android pede consentimento para cada captura. O app encerra a sessão depois de obter uma imagem, mantém a prévia em memória e informa quando o Android não retorna uma imagem legível. Execute `flutter analyze` e `flutter test` para validar o projeto.

O menu da conta abre as **Configurações**. Nome e preferência de confirmação usam os mesmos metadados do Supabase Auth que a web. O modal também consulta plano, faturamento demonstrativo e consumo no Worker. A captura pelo botão flutuante sempre abre a prévia para confirmação. [Configuração do backend](../backend/README.md#planos-e-cotas)
