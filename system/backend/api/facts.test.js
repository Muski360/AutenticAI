import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze } from './analysis.js';

const env = { GROQ_API_KEY: 'groq-ficticia', TAVILY_API_KEY: 'tavily-ficticia' };
const claim = 'O observatório abriu em 2022.';
const second = 'A biblioteca tem dois andares.';
const evidenceText = 'O relatório oficial registra a inauguração em 2022.';
const completion = content => Response.json({ choices: [
  { finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(content) } },
] });
const finding = (fonte, trecho, qualidade, relacao = 'apoia') => ({ fonte, trecho, qualidade, relacao });
const assessment = (texto, justificativa, evidencias, avaliacao_interna = null) => ({
  texto, justificativa, evidencias, avaliacao_interna,
});

test('pesquisa o fato sem o resultado em disputa e limita as buscas a dois assuntos', async t => {
  const intro = 'A autora descreve suas impressões da visita. '.repeat(20);
  const text = `${intro}\n${claim}\n${second}`;
  const queries = [];
  let factInput;
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const request = JSON.parse(body);
    if (new URL(url).hostname === 'api.tavily.com') {
      queries.push(request.query);
      assert.equal(request.include_published_date, true);
      assert.equal(request.search_depth, 'basic');
      const topic = request.query === 'O observatório abriu' ? 'observatorio' : 'biblioteca';
      return Response.json({ results: [
        { url: `https://${topic}.example/relatorio`, content: evidenceText, published_date: '2023-02-16' },
        ...Array.from({ length: 3 }, (_, index) => ({
          url: `https://${topic}.example/republicacao-${index}`, content: evidenceText,
        })),
        { url: `https://arquivo-${topic}.example/`, content: evidenceText },
      ] });
    }
    const name = request.response_format.json_schema.name;
    const data = JSON.parse(request.messages[1].content);
    if (name === 'analise_ia') return completion({ pontuacao: null, evidencias: [] });
    if (name === 'afirmacoes') {
      const sentences = Object.values(data.frases);
      assert.equal(sentences.join(' '), text.replace(/\s+/gu, ' '));
      return completion({ afirmacoes: [
        { frase: sentences.indexOf(claim) + 1, texto: claim, grupo: 1, consulta: 'O observatório abriu' },
        { frase: sentences.indexOf(second) + 1, texto: second, grupo: 2, consulta: 'Palavras inventadas para a consulta.' },
        { frase: 999, texto: 'Afirmação que não ocorre no original.', grupo: 2, consulta: null },
      ] });
    }
    factInput = data;
    return completion({ afirmacoes: [
      assessment(claim, 'A data consta do relatório.', [finding(1, evidenceText, 'primaria')]),
    ] });
  });
  const report = await analyze(env, { text });
  assert.deepEqual(queries, ['O observatório abriu', second]);
  assert.deepEqual(factInput.afirmacoes, [{ texto: claim, grupo: 1 }, { texto: second, grupo: 2 }]);
  assert.ok(!JSON.stringify(factInput).includes(intro));
  assert.equal(factInput.evidencias.length, 5);
  assert.equal(factInput.evidencias[0].data, '2023-02-16');
  assert.ok(factInput.evidencias.some(item => item.dominio === 'arquivo-biblioteca.example'));
  assert.deepEqual(report.afirmacoes.map(item => item.classificacao), ['sustentada', 'inconclusiva']);
  assert.equal(report.afirmacoes[0].fundamentacao, 'fontes');
  assert.equal(report.afirmacoes[1].fundamentacao, undefined);
  assert.ok(report.afirmacoes[0].justificativa.includes(evidenceText));
});

test('uma amostra sem afirmação verificável não consome busca nem checagem factual', async t => {
  let result = { afirmacoes: [] };
  const mocked = t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    assert.equal(new URL(url).hostname, 'api.groq.com');
    assert.equal(JSON.parse(body).response_format.json_schema.name, 'afirmacoes');
    return completion(result);
  });
  const report = await analyze(env, { text: 'Que lugar bonito!' });
  assert.deepEqual(report.afirmacoes, []);
  assert.equal(mocked.mock.callCount(), 1);

  result = { afirmacoes: [{ frase: 1, texto: 'Existe vida em Marte', grupo: 1, consulta: null }] };
  const question = await analyze(env, { text: 'Existe vida em Marte? Mostre o céu.' });
  assert.deepEqual(question.afirmacoes, []);
  assert.equal(mocked.mock.callCount(), 2);
});

test('consulta uma vez quando dois grupos pedem o mesmo trecho', async t => {
  const first = 'A Lua orbita a Terra.';
  const second = 'A Lua apresenta fases.';
  const queries = [];
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const request = JSON.parse(body);
    if (new URL(url).hostname === 'api.tavily.com') {
      queries.push(request.query);
      return Response.json({ results: [] });
    }
    if (request.response_format.json_schema.name === 'afirmacoes') {
      return completion({ afirmacoes: [
        { frase: 1, texto: null, grupo: 1, consulta: 'A Lua' },
        { frase: 2, texto: null, grupo: 2, consulta: 'A Lua' },
      ] });
    }
    assert.equal(request.response_format.json_schema.name, 'relatorio');
    assert.deepEqual(JSON.parse(request.messages[1].content).afirmacoes.map(item => item.texto), [first, second]);
    return completion({ afirmacoes: [] });
  });
  const report = await analyze(env, { text: `${first}\n${second}` });
  assert.deepEqual(queries, ['A Lua']);
  assert.deepEqual(report.afirmacoes.map(item => item.texto), [first, second]);
});

test('recupera a frase apontada sem pesquisar a paráfrase e trata seleções inválidas como falha', async t => {
  let frase = 2;
  const mock = t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const request = JSON.parse(body);
    if (new URL(url).hostname === 'api.tavily.com') {
      assert.equal(request.query, second);
      return Response.json({ results: [] });
    }
    if (request.response_format.json_schema.name === 'relatorio') {
      return completion({ afirmacoes: [assessment(second, '', [])] });
    }
    assert.equal(request.response_format.json_schema.name, 'afirmacoes');
    return completion({ afirmacoes: [{ frase, texto: 'Ela possui dois pisos.', grupo: 1, consulta: 'possui dois pisos' }] });
  });
  const { afirmacoes } = await analyze(env, { text: `${claim} ${second}` });
  assert.equal(afirmacoes[0].texto, second);
  assert.equal(afirmacoes[0].classificacao, 'inconclusiva');
  assert.equal(mock.mock.callCount(), 3);
  frase = 3;
  await assert.rejects(analyze(env, { text: `${claim} ${second}` }), { status: 502 });
  assert.equal(mock.mock.callCount(), 4);
});

test('aceita uma fonte forte e exige corroboração para cobertura secundária comum', async t => {
  let proofs;
  const texts = [
    evidenceText,
    'O informativo sobre a abertura apresenta o ano de 2022.',
    evidenceText,
    'No levantamento independente, a abertura ocorreu em 2022.',
    'A ata da direção registra que a abertura ocorreu em 2023.',
  ];
  const urls = ['jornal.example', 'espelho.jornal.example', 'copia.example', 'arquivo.example', 'entidade.example'];
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    if (new URL(url).hostname === 'api.tavily.com') {
      return Response.json({ results: urls.map((domain, i) => ({ url: `https://${domain}/`, content: texts[i] })) });
    }
    if (JSON.parse(body).response_format.json_schema.name === 'afirmacoes') {
      return completion({ afirmacoes: [{ frase: 1, texto: claim, grupo: 1, consulta: null }] });
    }
    return completion({ afirmacoes: [assessment(claim, 'Os documentos registram a abertura.', proofs)] });
  });
  const secondary = i => finding(i, texts[i - 1], 'secundaria');
  for (const [proposed, expected] of [
    [[finding(1, texts[0], 'fraca')], 'inconclusiva'],
    [[finding(1, texts[0], 'secundaria_forte')], 'sustentada'],
    [[secondary(1)], 'inconclusiva'],
    [[secondary(1), secondary(2)], 'inconclusiva'],
    [[secondary(1), secondary(3)], 'inconclusiva'],
    [[secondary(1), secondary(4)], 'sustentada'],
    [[secondary(1), secondary(4), finding(5, texts[4], 'secundaria', 'contraria')], 'inconclusiva'],
    [[secondary(1), secondary(4), finding(5, texts[4], 'primaria', 'contraria')], 'mista'],
  ]) {
    proofs = proposed;
    const { afirmacoes: [item] } = await analyze(env, { text: claim });
    assert.equal(item.classificacao, expected);
    if (expected === 'sustentada' && proposed.length === 2) {
      assert.ok(item.justificativa.includes(texts[0]));
      assert.ok(item.justificativa.includes(texts[3]));
    }
    if (expected === 'mista') assert.ok(item.justificativa.includes(texts[4]));
  }
  urls[4] = 'www.youtube.com';
  proofs = [finding(5, texts[4], 'primaria', 'contraria')];
  assert.equal((await analyze(env, { text: claim })).afirmacoes[0].classificacao, 'inconclusiva');
});

test('aguarda as buscas pendentes antes de propagar o limite da Tavily', async t => {
  let complete;
  const waiting = new Promise(resolve => { complete = resolve; });
  let started;
  const startedSearch = new Promise(resolve => { started = resolve; });
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    if (new URL(url).hostname === 'api.groq.com') {
      assert.equal(JSON.parse(body).response_format.json_schema.name, 'afirmacoes');
      return completion({ afirmacoes: [
        { frase: 1, texto: claim, grupo: 1, consulta: null }, { frase: 2, texto: second, grupo: 2, consulta: null },
      ] });
    }
    if (JSON.parse(body).query === claim) return new Response(null, { status: 429, headers: { 'retry-after': '35' } });
    started();
    await waiting;
    return Response.json({ results: [] });
  });
  const pending = analyze(env, { text: `${claim}\n${second}` });
  let finished = false;
  const checked = assert.rejects(pending, { status: 429, retryAfter: 35 }).then(() => { finished = true; });
  await startedSearch;
  await new Promise(resolve => setImmediate(resolve));
  try {
    assert.equal(finished, false);
  } finally {
    complete();
  }
  await checked;
});

test('recupera a citação original com tipografia equivalente e lacunas verificadas', async t => {
  const original = 'O observatório “Aurora” abriu no fim do ano de 2022. A equipe publicou a ata. A direção não fechou a sala. “A inauguração ocorreu no inverno”, afirmou a direção.';
  let excerpt = 'O observato\u0301rio "Aurora" abriu […] de\u00a02022.';
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    if (new URL(url).hostname === 'api.tavily.com') {
      return Response.json({ results: [{ url: 'https://fonte.example/', content: original }] });
    }
    if (JSON.parse(body).response_format.json_schema.name === 'afirmacoes') {
      return completion({ afirmacoes: [{ frase: 1, texto: claim, grupo: 1, consulta: null }] });
    }
    return completion({ afirmacoes: [assessment(claim, 'A ata diz “fundação em julho”.',
      [finding(1, excerpt, 'secundaria_forte')])] });
  });
  const anchored = (await analyze(env, { text: claim })).afirmacoes[0];
  assert.equal(anchored.classificacao, 'sustentada');
  assert.equal(anchored.justificativa, '“O observatório “Aurora” abriu no fim do ano de 2022.”');
  excerpt = 'A inauguração ocorreu no inverno.';
  const speech = (await analyze(env, { text: claim })).afirmacoes[0];
  assert.equal(speech.classificacao, 'sustentada');
  assert.equal(speech.justificativa, '“A inauguração ocorreu no inverno”');

  for (excerpt of [
    'O observatório abriu […] no fim do ano de 2022.',
    'A equipe publicou […] abriu no fim do ano de 2022.',
    'O observatório "Aurora" abriu […] de 202.',
    'O observatório "Aurora" abriu […] já em 2022.',
    'O observatório "Aurora" abriu […] A equipe publicou a ata.',
    'A direção […] fechou a sala.',
  ]) {
    const result = (await analyze(env, { text: claim })).afirmacoes[0];
    assert.equal(result.classificacao, 'inconclusiva');
    assert.deepEqual(result.fontes, []);
  }
});

test('distingue busca vazia de falha na recuperação das fontes', async t => {
  let unavailable = false;
  const mock = t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    if (new URL(url).hostname === 'api.tavily.com') {
      return unavailable ? new Response(null, { status: 503 }) : Response.json({ results: [] });
    }
    const request = JSON.parse(body);
    if (request.response_format.json_schema.name === 'relatorio') {
      assert.deepEqual(JSON.parse(request.messages[1].content).evidencias, []);
      return completion({ afirmacoes: [assessment(claim, '', [])] });
    }
    assert.equal(request.response_format.json_schema.name, 'afirmacoes');
    return completion({ afirmacoes: [{ frase: 1, texto: claim, grupo: 1, consulta: null }] });
  });
  const empty = await analyze(env, { text: claim });
  assert.deepEqual(empty.fontes, []);
  assert.equal(empty.afirmacoes[0].texto, claim);
  assert.equal(empty.afirmacoes[0].classificacao, 'inconclusiva');
  assert.match(empty.limitacao, /não retornou fontes/);
  assert.equal(mock.mock.callCount(), 3);
  unavailable = true;
  await assert.rejects(analyze(env, { text: claim }), /A Tavily não conseguiu pesquisar fontes/);
  assert.equal(mock.mock.callCount(), 5);
});

test('usa conhecimento consolidado sem atribuir fontes e prioriza evidência externa válida', async t => {
  const ottawa = 'Ottawa é a capital do Canadá.';
  const irrelevant = 'O Canal Rideau recebe turistas.';
  const external = 'A capital do Canadá é Ottawa.';
  let sources = [];
  let proofs = [];
  let internal = { classificacao: 'sustentada', justificativa: 'Ottawa é a capital federal canadense.' };
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    if (new URL(url).hostname === 'api.tavily.com') {
      assert.equal(JSON.parse(body).query, 'capital do Canadá');
      return Response.json({ results: sources });
    }
    if (JSON.parse(body).response_format.json_schema.name === 'afirmacoes') {
      return completion({ afirmacoes: [{ frase: 1, texto: null, grupo: 1, consulta: 'Ottawa é a capital' }] });
    }
    return completion({ afirmacoes: [assessment(ottawa, '', proofs, internal)] });
  });
  const firstClaim = async () => (await analyze(env, { text: ottawa })).afirmacoes[0];
  const assessed = await firstClaim();
  assert.deepEqual(assessed, {
    texto: ottawa, classificacao: 'sustentada', fontes: [],
    justificativa: internal.justificativa, fundamentacao: 'conhecimento_modelo',
  });

  sources = [{ url: 'https://fonte.example/', content: irrelevant }];
  proofs = [finding(1, irrelevant, 'secundaria_forte', 'insuficiente')];
  assert.deepEqual(await firstClaim(), assessed);

  proofs = [finding(1, external, 'primaria')];
  assert.deepEqual(await firstClaim(), assessed);
  proofs = [finding(1, external, 'primaria', 'contraria')];
  assert.equal((await firstClaim()).classificacao, 'inconclusiva');
  proofs = [];
  for (const text of ['“Citação inventada”.', 'Veja https://inventada.example/', env.GROQ_API_KEY,
    'Segundo o jornal, Ottawa é a capital.', 'Fonte: governo canadense.', 'Fato confirmado por fontes.']) {
    internal = { ...internal, justificativa: text };
    assert.equal((await firstClaim()).classificacao, 'inconclusiva');
  }

  sources = [
    { url: 'https://fonte.example/', content: external },
    { url: 'https://turismo.example/', content: irrelevant },
  ];
  internal = { classificacao: 'contradita', justificativa: 'O modelo atribuiu a capital a outra cidade.' };
  proofs = [finding(1, external, 'secundaria')];
  assert.equal((await firstClaim()).classificacao, 'inconclusiva');
  proofs = [finding(1, external, 'primaria'), finding(2, irrelevant, 'secundaria_forte', 'insuficiente')];
  const verified = await firstClaim();
  assert.equal(verified.classificacao, 'sustentada');
  assert.equal(verified.fundamentacao, 'fontes');
  assert.deepEqual(verified.fontes, [1]);
});
