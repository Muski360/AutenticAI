# AutenticAI — Leia além da frase

Filme de 42 segundos em 1920 × 1080 a 60 FPS, com trilha instrumental a 120 BPM. A extensão do Chrome lê uma aba, o Android captura a tela e a web abre dois relatórios do histórico. A assinatura **Leia além da frase.** preserva o fechamento da primeira versão e retorna à abertura em loop.

## Preview

Na pasta do filme, execute os comandos abaixo com Node.js 24.

```sh
npm ci
npm run dev
```

Abra a composição **AutenticAI** no Remotion Studio. Use a reprodução em loop para conferir a passagem da assinatura para a abertura.

## Renderização manual

```sh
npm run render
```

O comando gera `out/autenticai.mp4` em H.264 com áudio AAC. Para exibição contínua, ative a repetição no player. O primeiro e o último quadro compartilham a mesma composição visual.

## Edição

1. **Cenas e cortes** em `src/Film.tsx` e `src/timing.ts`.
2. **Chrome e Android** em `src/Platforms.tsx`. **Web e relatórios** em `src/Workspace.tsx`.
3. **Trilha e ações sonoras** em `scripts/trilha.mjs`. Use `npm run audio` para regenerar `public/trilha.wav`.

Os relatórios têm origem nas capturas fornecidas pelo usuário. Os campos transcritos estão em `src/relatorios.json`. O primeiro relatório sustenta a data de lançamento do James Webb. O segundo mostra a comparação de vocabulário registrada pelo produto. O valor **100%** é uma constante da composição do filme e vem acompanhado do selo **Demonstração visual**. [Artigo citado](https://www.periodicos.ufes.br/astronomia/pt_BR/article/view/38762)

A cena Android usa três capturas do emulador com o cliente e a autorização de tela do sistema em português. A extensão e a web recompõem os estados dos clientes com a marca e o Inter originais. As transições condensam o tempo das ações para a montagem.
