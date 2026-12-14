import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.js';
import { analyze } from './analysis.js';

const env = {
  SUPABASE_URL: 'https://project.example',
  SUPABASE_PUBLISHABLE_KEY: 'test-key',
  SUPABASE_SECRET_KEY: 'test-secret-key',
  QUOTA_IP_SECRET: 'test-ip-secret',
  GROQ_API_KEY: 'test-groq-key',
  GEMINI_API_KEY: 'test-gemini-key',
  TAVILY_API_KEY: 'test-tavily-key',
  ALLOWED_ORIGINS: 'http://localhost:3000',
};
const id = 'e55a346a-0500-4f20-8cb1-53d99d81923d';
const token = { authorization: 'Bearer user-jwt' };
const googleUser = { id, app_metadata: { provider: 'google', providers: ['google'] } };
const postText = (text, effort) => new Request('https://worker.example/analises', {
  method: 'POST',
  headers: { ...token, 'content-type': 'application/json' },
  body: JSON.stringify({ texto: text, esforco: effort }),
});
const postImage = effort => {
  const form = new FormData();
  form.set('imagem', new File([Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])], 'print.png', { type: 'image/png' }));
  if (effort) form.set('esforco', effort);
  return new Request('https://worker.example/analises', { method: 'POST', headers: token, body: form });
};
const transcribedText = 'Uma afirmação extraída.';
const sample = [
  'O piloto começou numa terça (dia 14), com duas equipes no galpão da Vila Nova.',
  'É fundamental garantir o sucesso de todas as iniciativas propostas.',
  'Nesse contexto, é importante destacar a relevância da implementação.',
  'Na prática, cheguei às sete, mas a chave do portão ainda estava com o Joel.',
  'Anotei o horário no caderno azul porque o relógio da sala estava parado.',
].join('\n');
const signal = (criterio, sinal, trecho, explicacao) => ({ criterio, sinal, trecho, explicacao });
const sampleSignals = [
  signal('previsibilidade', 'ia', 'É fundamental garantir o sucesso de todas as iniciativas propostas.', 'A frase segue uma fórmula de ênfase sem especificar o que seria o sucesso do piloto.'),
  signal('vocabulario', 'ia', 'Nesse contexto, é importante destacar a relevância da implementação.', 'A escolha de termos abstratos destoa dos detalhes concretos usados para relatar o piloto.'),
  signal('contexto', 'humano', 'com o Joel. Anotei o horário no caderno azul', 'A referência à chave do Joel liga um imprevisto local à anotação do horário.'),
];
const completion = content => Response.json({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }] });
const evidence = (fonte, trecho, relacao = 'apoia') => ({ fonte, trecho, relacao, qualidade: 'primaria' });
const assessment = (texto, justificativa = '', evidencias = []) => ({ texto, justificativa, evidencias, avaliacao_interna: null });
const isPlan = options => JSON.parse(options.body).response_format.json_schema.name === 'afirmacoes';
const plan = texto => completion(JSON.stringify({ afirmacoes: [{ frase: 1, texto, grupo: 1, consulta: null }] }));

test('preserva a quebra de linha original e rejeita afirmações parafraseadas', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (new URL(url).hostname === 'api.tavily.com') {
      return Response.json({ results: [{ title: 'Fonte', url: 'https://fonte.example/', content: 'Texto de apoio.' }] });
    }
    if (isPlan(options)) return plan('Uma frase em duas linhas.');
    return completion(JSON.stringify({
      afirmacoes: [
        assessment('Uma frase em duas linhas.', 'Fonte.', [evidence(1, 'Texto de apoio.')]),
        assessment('Uma frase inventada.', 'Fonte.', [evidence(1, 'Texto de apoio.')]),
      ],
    }));
  });
  const result = await analyze(env, { text: 'Uma frase em\nduas linhas.' });
  assert.equal(result.afirmacoes[0].texto, 'Uma frase em\nduas linhas.');
  assert.equal(result.afirmacoes.length, 1);
  assert.match(result.limitacao, /sem uma avaliação vinculada/);
});

test('exige uma sessão e valida a origem antes de consultar serviços', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }));
  const missing = await worker.fetch(new Request('https://worker.example/analises'), env);
  assert.equal(missing.status, 401);
  const wrongOrigin = await worker.fetch(new Request('https://worker.example/analises', {
    headers: { origin: 'https://other.example' },
  }), env);
  assert.equal(wrongOrigin.status, 403);
  assert.equal(fetchMock.mock.callCount(), 0);
  const expired = await worker.fetch(postText('Conteúdo'), env);
  assert.equal(expired.status, 401);
  assert.equal(fetchMock.mock.callCount(), 1);
  fetchMock.mock.mockImplementation(async () => Response.json({
    id, app_metadata: { provider: 'github', providers: 'not-google-or-email' },
  }));
  const otherProvider = await worker.fetch(postText('Conteúdo'), env);
  assert.equal(otherProvider.status, 403);
  assert.equal(fetchMock.mock.callCount(), 2);
});

test('permite histórico com sessão de e-mail e rejeita sessão anônima', async t => {
  let anonymous = false;
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.authorization, token.authorization);
    if (new URL(url).pathname === '/auth/v1/user') {
      return Response.json({ id, app_metadata: { provider: 'email' }, is_anonymous: anonymous });
    }
    return Response.json([{ id }]);
  });
  const request = new Request('https://worker.example/analises', { headers: token });
  const history = await worker.fetch(request, env);
  assert.equal(history.status, 200);
  assert.deepEqual(await history.json(), [{ id }]);

  anonymous = true;
  const denied = await worker.fetch(request, env);
  assert.equal(denied.status, 403);
  assert.equal(fetchMock.mock.callCount(), 3);
});

test('interrompe o pedido se o Supabase aceitar a sessão sem um ID válido', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(new URL(url).pathname, '/auth/v1/user');
    return Response.json({ ...googleUser, id: undefined });
  });
  const response = await worker.fetch(postText('Texto enviado.'), env);
  assert.equal(response.status, 502);
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('analisa texto e imagem, vincula fontes verificáveis e salva o relatório', async t => {
  let saved = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { hostname, pathname } = new URL(url);
    assert.equal(options.redirect, 'manual');
    if (hostname === 'api.groq.com' || hostname === 'api.tavily.com') {
      // Verifica o caminho completo da API com sessão simulada. Os provedores
      // recebem o conteúdo da análise, sem contexto privado da autenticação.
      for (const privateValue of ['user-jwt', id, env.SUPABASE_SECRET_KEY, env.QUOTA_IP_SECRET]) {
        assert.ok(!options.body.includes(privateValue));
      }
    }
    if (hostname === 'api.tavily.com') {
      assert.equal(options.headers.authorization, `Bearer ${env.TAVILY_API_KEY}`);
      return Response.json({ results: [{ title: 'Fonte', url: 'https://fonte.example/', content: 'A fonte confirma a afirmação.' }] });
    }
    if (hostname === 'api.groq.com') {
      assert.equal(options.headers.authorization, `Bearer ${env.GROQ_API_KEY}`);
      const request = JSON.parse(options.body);
      if (saved === 1 && request.model === 'qwen/qwen3.8-27b') {
        assert.equal(request.messages[1].content[1].image_url.url, 'data:image/png;base64,iVBORw0KGgo=');
        assert.equal(request.response_format.json_schema.name, 'transcricao');
        return completion(JSON.stringify({ texto: transcribedText }));
      }
      const input = saved ? transcribedText : 'Texto enviado.';
      if (isPlan(options)) return plan(input);
      const excerpt = 'A fonte confirma a afirmação.';
      return completion(JSON.stringify({
        afirmacoes: [
          assessment(input, excerpt, [evidence(1, excerpt)]),
          assessment(input, 'Resposta sem citação.', [evidence(99, excerpt, 'contraria')]),
          assessment(excerpt, 'Trecho da fonte.', [evidence(1, excerpt)]),
        ],
      }));
    }
    if (pathname === '/rest/v1/rpc/reservar_verificacao') {
      assert.equal(options.headers.apikey, env.SUPABASE_SECRET_KEY);
      assert.equal(options.headers.authorization, undefined);
      assert.equal(JSON.parse(options.body).p_exige_plus, false);
      return Response.json({ resultado: 'ok' });
    }
    assert.equal(options.headers.authorization, token.authorization);
    if (pathname === '/auth/v1/user') return Response.json(googleUser);
    assert.equal(pathname, '/rest/v1/rpc/salvar_analise');
    const { relatorio, p_reserva } = JSON.parse(options.body);
    assert.match(p_reserva, /^[0-9a-f-]{36}$/);
    assert.equal(relatorio.texto_analisado, saved ? transcribedText : 'Texto enviado.');
    assert.deepEqual(relatorio.fontes, [{ titulo: 'Fonte', url: 'https://fonte.example/' }]);
    assert.equal(relatorio.afirmacoes.length, 1);
    assert.deepEqual(relatorio.afirmacoes[0].fontes, [1]);
    assert.equal(relatorio.afirmacoes[0].fundamentacao, 'fontes');
    assert.equal(relatorio.analise_ia.pontuacao, null);
    assert.equal(relatorio.indicios_ia, relatorio.analise_ia.conclusao);
    assert.ok(!options.body.includes('iVBORw0KGgo='));
    saved++;
    return Response.json(id);
  });

  const invalid = await worker.fetch(postText('   '), env);
  assert.equal(invalid.status, 400);
  const text = await worker.fetch(postText('Texto enviado.'), env);
  assert.equal(text.status, 201);
  assert.equal((await text.json()).id, id);
  const image = await worker.fetch(postImage(), env);
  assert.equal(image.status, 201);
  assert.equal(saved, 2);
});

test('consulta e exclui análises pelo token do usuário', async t => {
  const analise_ia = { pontuacao: 67, conclusao: 'Conclusão da análise.', evidencias: sampleSignals };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { pathname, searchParams } = new URL(url);
    assert.equal(options.headers.authorization, token.authorization);
    if (pathname === '/auth/v1/user') return Response.json(googleUser);
    if (!searchParams.has('id')) {
      assert.equal(searchParams.get('limit'), '20');
      assert.equal(searchParams.get('offset'), '20');
      assert.ok(!searchParams.get('select').includes('analise_ia'));
      return Response.json([{ id }]);
    }
    assert.equal(searchParams.get('id'), `eq.${id}`);
    if (options.method === 'DELETE') return Response.json([{ id }]);
    assert.ok(searchParams.get('select').includes('analise_ia'));
    assert.ok(searchParams.get('select').includes('fundamentacao'));
    return Response.json([{ id, analise_ia, afirmacoes: [{
      ordem: 1, texto: 'Afirmação', fundamentacao: 'fontes', afirmacao_fontes: [{ fonte_ordem: 2 }],
    }], fontes: [{ ordem: 2, titulo: 'Fonte' }] }]);
  });
  const url = 'https://worker.example/analises';
  const list = await worker.fetch(new Request(`${url}?offset=20`, { headers: token }), env);
  assert.deepEqual(await list.json(), [{ id }]);
  const item = await worker.fetch(new Request(`${url}/${id}`, { headers: token }), env);
  const report = await item.json();
  assert.deepEqual(report.afirmacoes[0].fontes, [2]);
  assert.equal(report.afirmacoes[0].fundamentacao, 'fontes');
  assert.deepEqual(report.analise_ia, analise_ia);
  const deletion = await worker.fetch(new Request(`${url}/${id}`, { method: 'DELETE', headers: token }), env);
  assert.equal(deletion.status, 204);
});

test('exige só as chaves do envio e mantém o histórico disponível sem elas', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(new URL(url).origin, env.SUPABASE_URL);
    return Response.json(new URL(url).pathname === '/auth/v1/user' ? googleUser : []);
  });
  for (const key of ['GROQ_API_KEY', 'TAVILY_API_KEY']) {
    const response = await worker.fetch(postText('Texto enviado.'), { ...env, [key]: '' });
    assert.equal(response.status, 503);
  }
  const noGemini = await worker.fetch(postText('Texto enviado.', 'medio'), { ...env, GEMINI_API_KEY: '' });
  assert.equal(noGemini.status, 503);
  assert.match((await noGemini.json()).erro, /Gemini/);
  assert.equal((await worker.fetch(postImage('medio'), { ...env, GROQ_API_KEY: '' })).status, 503);
  assert.equal(fetchMock.mock.callCount(), 4);
  for (const { arguments: [url] } of fetchMock.mock.calls) assert.equal(new URL(url).pathname, '/auth/v1/user');
  const history = await worker.fetch(new Request('https://worker.example/analises', { headers: token }), {
    ...env, GROQ_API_KEY: '', GEMINI_API_KEY: '', TAVILY_API_KEY: '',
  });
  assert.equal(history.status, 200);
  assert.deepEqual(await history.json(), []);
});

test('usa Gemini só nas etapas textuais do Médio autorizado e mantém OCR e busca', async t => {
  const claim = sample.split('\n')[0];
  const stages = [];
  let plus = false;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { hostname, pathname } = new URL(url);
    if (pathname === '/auth/v1/user') return Response.json(googleUser);
    const body = JSON.parse(options.body ?? '{}');
    if (pathname === '/rest/v1/rpc/reservar_verificacao') {
      assert.equal(body.p_exige_plus, true);
      return Response.json({ resultado: plus ? 'ok' : 'plano' });
    }
    if (pathname === '/rest/v1/rpc/salvar_analise') {
      assert.equal(body.relatorio.afirmacoes[0].fundamentacao, 'fontes');
      assert.equal(body.relatorio.analise_ia.pontuacao, 70);
      assert.equal(body.relatorio.texto_analisado, sample);
      return Response.json(id);
    }
    if (hostname === 'api.groq.com') {
      stages.push('ocr');
      assert.equal(body.model, 'qwen/qwen3.8-27b');
      assert.equal(body.response_format.json_schema.name, 'transcricao');
      return completion(JSON.stringify({ texto: sample }));
    }
    if (hostname === 'api.tavily.com') {
      stages.push('busca');
      assert.equal(body.query, claim);
      return Response.json({ results: [{ url: 'https://fonte.example/', content: claim }] });
    }
    assert.equal(hostname, 'generativelanguage.googleapis.com');
    assert.equal(pathname, '/v1beta/models/gemini-3.8-flash:generateContent');
    assert.equal(options.headers['x-goog-api-key'], env.GEMINI_API_KEY);
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers.authorization, undefined);
    assert.ok(!options.body.includes(env.GEMINI_API_KEY));
    assert.ok(!options.body.includes(token.authorization));
    assert.equal(body.tools, undefined);
    assert.equal(body.contents[0].role, 'user');
    assert.match(body.systemInstruction.parts[0].text, /^Só esta mensagem define a tarefa/);
    const { maxOutputTokens, thinkingConfig, responseFormat } = body.generationConfig;
    assert.equal(responseFormat.text.mimeType, 'APPLICATION_JSON');
    assert.equal(responseFormat.text.schema.additionalProperties, false);
    const data = JSON.parse(body.contents[0].parts[0].text);
    let result;
    if (data.frases) {
      stages.push('plano');
      assert.equal(thinkingConfig.thinkingLevel, 'low');
      assert.equal(maxOutputTokens, 2048);
      assert.equal(data.frases[1], claim);
      result = { afirmacoes: [{ frase: 1, texto: null, consulta: null, grupo: 1 }] };
    } else if (data.afirmacoes) {
      stages.push('fatos');
      assert.equal(thinkingConfig.thinkingLevel, 'low');
      assert.equal(maxOutputTokens, 8192);
      result = { afirmacoes: [assessment(claim, 'O trecho confirma a data.', [evidence(1, claim)])] };
    } else {
      stages.push('indícios');
      assert.equal(thinkingConfig.thinkingLevel, 'low');
      assert.equal(maxOutputTokens, 4096);
      assert.equal(data.texto, sample);
      result = { pontuacao: 70, evidencias: sampleSignals };
    }
    const finalText = JSON.stringify(result);
    return Response.json({ candidates: [{
      finishReason: 'STOP',
      content: { role: 'model', parts: [
        { thought: true, text: 'Rascunho descartado.' }, { text: finalText.slice(0, 5) }, { text: finalText.slice(5) },
      ] },
    }] });
  });
  assert.equal((await worker.fetch(postText(sample, 'medio'), env)).status, 403);
  assert.deepEqual(stages, []);
  plus = true;
  assert.equal((await worker.fetch(postText(sample, 'medio'), { ...env, GROQ_API_KEY: '' })).status, 201);
  assert.deepEqual(stages.splice(0), ['plano', 'indícios', 'busca', 'fatos']);
  assert.equal((await worker.fetch(postImage('medio'), env)).status, 201);
  assert.deepEqual(stages, ['ocr', 'plano', 'indícios', 'busca', 'fatos']);
});

test('rejeita recusa, saída truncada e proposta de ferramenta do Gemini e estorna sem retentar', async t => {
  let envelope;
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    const { pathname } = new URL(url);
    requests.push(pathname);
    if (pathname === '/auth/v1/user') return Response.json(googleUser);
    if (pathname.endsWith('/reservar_verificacao')) return Response.json({ resultado: 'ok' });
    if (pathname.endsWith(':generateContent')) return Response.json(envelope);
    if (pathname.endsWith('/estornar_verificacao')) return Response.json(null);
    assert.fail(`Chamada inesperada: ${pathname}`);
  });
  const candidate = (finishReason, part) => ({
    candidates: [{ finishReason, content: { role: 'model', parts: [part] } }],
  });
  for (envelope of [
    { promptFeedback: { blockReason: 'SAFETY' } },
    candidate('MAX_TOKENS', { text: '{"afirmacoes":[]}' }),
    candidate('STOP', { text: '{"afirmacoes":[]}', functionCall: { name: 'busca' } }),
    candidate('STOP', { text: '{"afirmacoes":[]}', thought: 'true' }),
    candidate('STOP', { text: '{"afirmacoes":[],"campo_extra":42}' }),
  ]) {
    assert.equal((await worker.fetch(postText('Uma afirmação.', 'medio'), env)).status, 502);
    assert.deepEqual(requests.splice(0), [
      '/auth/v1/user', '/rest/v1/rpc/reservar_verificacao',
      '/v1beta/models/gemini-3.8-flash:generateContent', '/rest/v1/rpc/estornar_verificacao',
    ]);
  }
});

test('expiração do Gemini orienta sobre o Leve sem trocar de provedor nem repetir', async t => {
  const mocked = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(new URL(url).hostname, 'generativelanguage.googleapis.com');
    throw new DOMException('tempo esgotado', 'TimeoutError');
  });
  await assert.rejects(analyze(env, { text: 'Uma afirmação.' }, 'medio'), { status: 504, message: /Leve/ });
  assert.equal(mocked.mock.callCount(), 1);
});

test('respeita a janela de 8.000 tokens da Groq pelo consumo e pelo saldo do provedor', async t => {
  let now = 0;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'setTimeout', (resolve, delay) => { now += delay; resolve(); });
  const calls = [];
  const claim = sample.split('\n')[0];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (new URL(url).hostname === 'api.tavily.com') return Response.json({ results: [] });
    const request = JSON.parse(options.body);
    const stage = request.response_format.json_schema.name;
    calls.push([stage, now, request.max_completion_tokens]);
    if (stage === 'afirmacoes') {
      return Response.json({ ...await plan(claim).json(), usage: { total_tokens: 4900 } });
    }
    if (stage === 'relatorio') {
      const response = completion(JSON.stringify({ afirmacoes: [assessment(claim)] }));
      response.headers.set('x-ratelimit-remaining-tokens', '600');
      return response;
    }
    return completion(JSON.stringify({ pontuacao: 70, evidencias: sampleSignals }));
  });
  const report = await analyze(env, { text: sample });
  assert.equal(report.analise_ia.status, 'avaliada');
  assert.deepEqual(calls.slice(0, 2), [['afirmacoes', 0, 2048], ['relatorio', 60_000, 3072]]);
  assert.equal(calls[2][0], 'analise_ia');
  assert.ok(calls[2][1] > 60_000 && calls[2][1] < 120_000);
  assert.equal(calls[2][2], 2048);
});

test('corrige 400 de geração ou 413 da Groq uma vez, sem mudar o esforço nem a entrada', async t => {
  let failure;
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).hostname, 'api.groq.com');
    calls.push({ ...JSON.parse(options.body), signal: options.signal });
    return calls.length === 1 ? failure : completion('{"afirmacoes":[]}');
  });
  const outputError = () => Response.json({ error: {
    code: 'json_validate_failed', failed_generation: 'Dados da falha',
  } }, { status: 400 });
  for (failure of [outputError(), new Response('Grande demais.', { status: 413 })]) {
    const report = await analyze({ ...env, GROQ_MODEL: 'outro-modelo' }, { text: 'Texto original.' });
    assert.deepEqual(report.afirmacoes, []);
    assert.equal(calls.length, 2);
    const [first, second] = calls.splice(0);
    assert.equal(first.model, 'openai/gpt-oss-120b');
    assert.equal(second.model, first.model);
    assert.equal(first.reasoning_effort, 'low');
    assert.equal(second.reasoning_effort, 'low');
    assert.equal(first.max_completion_tokens, 2048);
    assert.equal(second.signal, first.signal);
    assert.deepEqual(second.messages[1], first.messages[1]);
    assert.ok(!second.messages[0].content.includes('Dados da falha'));
    if (failure.status === 400) {
      assert.equal(second.response_format.type, 'json_object');
      assert.ok(second.messages[0].content.includes('"additionalProperties":false'));
      assert.equal(second.max_completion_tokens, 2048);
    } else {
      assert.deepEqual(second.response_format, first.response_format);
      assert.equal(second.max_completion_tokens, 1536);
    }
  }
  failure = Response.json({ error: { code: 'invalid_request_error' } }, { status: 400 });
  await assert.rejects(analyze(env, { text: 'Texto original.' }), { status: 502 });
  assert.equal(calls.length, 1);
});

test('divide o orçamento de correção da Groq entre as etapas e não repete a busca', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (new URL(url).hostname === 'api.tavily.com') {
      calls.push('busca');
      return Response.json({ results: [] });
    }
    const request = JSON.parse(options.body);
    const stage = request.response_format.json_schema?.name ?? request.response_format.type;
    calls.push(stage);
    if (calls.length === 1 || stage === 'relatorio') return new Response(null, { status: 413 });
    return plan('Uma afirmação.');
  });
  await assert.rejects(analyze(env, { text: 'Uma afirmação.' }), { status: 413 });
  assert.deepEqual(calls, ['afirmacoes', 'afirmacoes', 'busca', 'relatorio']);
});

test('ignora fontes inválidas e deixa a amostra curta sem pontuação', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (new URL(url).hostname === 'api.groq.com') {
      return isPlan(options) ? plan('Uma afirmação.') : completion(JSON.stringify({ afirmacoes: [assessment('Uma afirmação.')] }));
    }
    assert.equal(new URL(url).hostname, 'api.tavily.com');
    return Response.json({ results: [
      null,
      { url: 'endereço inválido', content: 'Trecho.' },
      { url: 'https://user:password@source.test/', content: 'Trecho.' },
      { url: 'file:///arquivo.txt', content: 'Trecho.' },
    ] });
  });
  const report = await analyze(env, { text: 'Uma afirmação.' });
  assert.deepEqual(report.fontes, []);
  assert.equal(report.afirmacoes[0].classificacao, 'inconclusiva');
  assert.equal(report.analise_ia.pontuacao, null);
  assert.equal(report.analise_ia.status, 'inconclusiva');
  assert.equal(fetchMock.mock.callCount(), 3);
});

test('distingue pesquisa sem fontes de resposta inválida da Tavily', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (new URL(url).hostname === 'api.groq.com' && isPlan(options)) return plan('Uma afirmação.');
    assert.equal(new URL(url).hostname, 'api.tavily.com');
    return Response.json({});
  });
  await assert.rejects(analyze(env, { text: 'Uma afirmação.' }), /A Tavily retornou fontes inválidas/);
});

test('calcula os indícios com trechos reais mesmo quando a pesquisa não encontra fontes', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (new URL(url).hostname === 'api.tavily.com') return Response.json({ results: [] });
    assert.equal(new URL(url).hostname, 'api.groq.com');
    if (isPlan(options)) return plan(sample.split('\n')[0]);
    const request = JSON.parse(options.body);
    if (request.response_format.json_schema.name === 'relatorio') {
      return completion(JSON.stringify({ afirmacoes: [assessment(sample.split('\n')[0])] }));
    }
    assert.equal(request.response_format.json_schema.name, 'analise_ia');
    assert.deepEqual(JSON.parse(request.messages[1].content), { texto: sample });
    return completion(JSON.stringify({ pontuacao: 56, evidencias: sampleSignals }));
  });
  const report = await analyze(env, { text: sample });
  assert.equal(report.afirmacoes[0].classificacao, 'inconclusiva');
  assert.deepEqual(report.fontes, []);
  assert.equal(fetchMock.mock.callCount(), 4);
  assert.equal(report.analise_ia.pontuacao, 56);
  assert.match(report.indicios_ia, /Predominam indícios/);
  assert.deepEqual(report.analise_ia.evidencias, [
    ...sampleSignals.slice(0, 2),
    { ...sampleSignals[2], trecho: 'com o Joel.\nAnotei o horário no caderno azul' },
  ]);
});

test('preserva a verificação factual quando a avaliação de indícios falha', async t => {
  const claim = sample.split('\n')[0];
  let badResponse = () => completion('{');
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (new URL(url).hostname === 'api.tavily.com') {
      return Response.json({ results: [{ url: 'https://source.test/', content: claim }] });
    }
    assert.equal(new URL(url).hostname, 'api.groq.com');
    if (isPlan(options)) return plan(claim);
    if (JSON.parse(options.body).response_format.json_schema.name === 'analise_ia') return badResponse();
    return completion(JSON.stringify({
      afirmacoes: [assessment(claim, 'A fonte confirma o relato.', [evidence(1, claim)])],
    }));
  });
  for (const response of [
    () => completion('{'),
    () => completion(JSON.stringify({ pontuacao: 'sim', evidencias: [] })),
    () => new Response(null, { status: 429 }),
  ]) {
    badResponse = response;
    const report = await analyze(env, { text: sample });
    assert.equal(report.afirmacoes[0].classificacao, 'sustentada');
    assert.deepEqual(report.afirmacoes[0].fontes, [1]);
    assert.equal(report.analise_ia.pontuacao, null);
    assert.equal(report.analise_ia.status, 'indisponivel');
    assert.match(report.analise_ia.conclusao, /indisponível/);
  }
});

test('expõe Retry-After sem retentar e preserva CORS e no-store nos dois modelos', async t => {
  let providerCalls = 0;
  t.mock.method(globalThis, 'fetch', async url => {
    if (new URL(url).pathname === '/rest/v1/rpc/reservar_verificacao') return Response.json({ resultado: 'ok' });
    switch (new URL(url).hostname) {
      case 'project.example': return Response.json(googleUser);
      case 'api.groq.com':
      case 'generativelanguage.googleapis.com':
        providerCalls++;
        return new Response(null, { status: 429, headers: { 'retry-after': '12' } });
      default: throw new Error('Chamada externa inesperada.');
    }
  });
  for (const effort of ['leve', 'medio']) {
    const request = postText('Uma afirmação.', effort);
    request.headers.set('origin', env.ALLOWED_ORIGINS);
    const response = await worker.fetch(request, env);
    assert.equal(response.status, 429);
    assert.equal(response.headers.get('retry-after'), '12');
    assert.equal(response.headers.get('access-control-expose-headers'), 'Retry-After');
    assert.equal(response.headers.get('access-control-allow-origin'), env.ALLOWED_ORIGINS);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match((await response.json()).erro, /12 segundos/);
  }
  assert.equal(providerCalls, 2);
});

test('valida esforço e cotas antes dos provedores e pseudonimiza somente o IP da borda', async t => {
  let reservation = 'plano';
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = new URL(url).pathname;
    if (path === '/auth/v1/user') return Response.json(googleUser);
    assert.equal(path, '/rest/v1/rpc/reservar_verificacao');
    calls.push(JSON.parse(options.body));
    return Response.json({ resultado: reservation });
  });
  assert.equal((await worker.fetch(postText('Texto', 'pro'), env)).status, 400);
  assert.equal(calls.length, 0);

  const request = postText('Texto', 'ultra');
  request.headers.set('cf-connecting-ip', '192.0.2.1');
  const denied = await worker.fetch(request, env);
  assert.equal(denied.status, 403);
  assert.deepEqual(await denied.json(), { erro: 'Você precisa do plano pago para isso.' });
  const { p_impressao, p_reserva, ...planGate } = calls[0];
  assert.match(p_impressao, /^[0-9a-f]{64}$/);
  assert.match(p_reserva, /^[0-9a-f-]{36}$/);
  assert.deepEqual(planGate, {
    p_usuario: id, p_ip_hash: null, p_exige_plus: true, p_limite_conta: 3, p_limite_ip: 30, p_limite_global: 100,
  });

  for (reservation of ['conta', 'ip']) {
    const edge = postText('Texto');
    Object.defineProperty(edge, 'cf', { value: { colo: 'GRU' } });
    edge.headers.set('cf-connecting-ip', '192.0.2.1');
    assert.equal((await worker.fetch(edge, env)).status, 429);
  }
  assert.match(calls[1].p_ip_hash, /^[0-9a-f]{64}$/);
  assert.equal(calls[1].p_ip_hash, calls[2].p_ip_hash);
  assert.equal(calls[1].p_impressao, calls[2].p_impressao);

  assert.equal((await worker.fetch(postImage(), env)).status, 429);
  assert.notEqual(calls[3].p_impressao, p_impressao);
});

test('consulta as permissões e ativa Plus apenas em modo demonstrativo na própria conta', async t => {
  let plan;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname === '/auth/v1/user') return Response.json(googleUser);
    assert.equal(pathname, '/rest/v1/planos_conta');
    if (options.method === 'POST') {
      assert.deepEqual(JSON.parse(options.body), { usuario_id: id, plano: 'plus' });
      assert.equal(options.headers.apikey, env.SUPABASE_SECRET_KEY);
      assert.equal(options.headers.authorization, undefined);
      assert.equal(options.headers.prefer, 'resolution=merge-duplicates,return=representation');
      plan = 'plus';
      return Response.json([{ plano: plan, ativado_em: null }], { status: 201 });
    }
    assert.equal(options.headers.authorization, token.authorization);
    assert.equal(searchParams.get('usuario_id'), `eq.${id}`);
    return Response.json(plan ? [{ plano: plan }] : []);
  });
  const url = 'https://worker.example/conta/plano';
  const read = () => new Request(url, { headers: token });
  const activate = headers => new Request(`${url}/plus-demonstrativo`, {
    method: 'POST', headers, body: JSON.stringify({ usuario_id: 'outra conta' }),
  });
  const demo = { ...env, DEMO_CHECKOUT_ENABLED: 'true', GROQ_API_KEY: '', TAVILY_API_KEY: '' };
  assert.equal((await worker.fetch(activate({}), demo)).status, 401);
  assert.equal((await worker.fetch(activate(token), env)).status, 403);
  assert.deepEqual(await (await worker.fetch(read(), env)).json(), {
    plano: 'gratuito', limite_diario: 3, esforcos: ['leve'], checkout_demonstrativo: false,
    ativado_em: null, proxima_renovacao: null,
  });
  const plus = {
    plano: 'plus', limite_diario: null, esforcos: ['leve', 'medio', 'alto', 'ultra'], checkout_demonstrativo: true,
    ativado_em: null, proxima_renovacao: null,
  };
  assert.deepEqual(await (await worker.fetch(activate(token), demo)).json(), plus);
  assert.deepEqual(await (await worker.fetch(activate(token), demo)).json(), plus);
  assert.deepEqual(await (await worker.fetch(read(), demo)).json(), plus);
});

test('consulta somente a utilização da sessão autenticada', async t => {
  const totals = { hoje: 2, mes: 7, total: 15 };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.authorization, token.authorization);
    assert.equal(options.headers.apikey, env.SUPABASE_PUBLISHABLE_KEY);
    if (url.pathname === '/auth/v1/user') return Response.json(googleUser);
    assert.equal(url.href, `${env.SUPABASE_URL}/rest/v1/rpc/consultar_utilizacao`);
    return Response.json(totals);
  });
  const url = 'https://worker.example/conta/utilizacao?usuario=outra-conta';
  assert.equal((await worker.fetch(new Request(url), env)).status, 401);
  const response = await worker.fetch(new Request(url, { headers: token }), env);
  assert.deepEqual(await response.json(), totals);
});
