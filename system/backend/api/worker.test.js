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
const postImage = () => {
  const form = new FormData();
  form.set('imagem', new File([Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])], 'print.png', { type: 'image/png' }));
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
const signal = (criterio, sinal, trecho, explicacao, comparacao) => ({ criterio, sinal, trecho, explicacao, comparacao });
const publicSignal = ({ comparacao, ...item }) => ({ ...item, explicacao: `${item.explicacao} Trecho comparado «${comparacao}».` });
const sampleSignals = [
  signal('previsibilidade', 'ia', 'É fundamental garantir o sucesso de todas as iniciativas propostas.', 'A frase segue uma fórmula de ênfase sem especificar o que seria o sucesso do piloto.', 'com duas equipes no galpão da Vila Nova.'),
  signal('vocabulario', 'ia', 'Nesse contexto, é importante destacar a relevância da implementação.', 'A escolha de termos abstratos destoa dos detalhes concretos usados para relatar o piloto.', 'O piloto começou numa terça'),
  signal('contexto', 'humano', 'com o Joel. Anotei o horário no caderno azul', 'A referência à chave do Joel liga um imprevisto local à anotação do horário.', 'porque o relógio da sala estava parado.'),
];
const completion = content => Response.json({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content } }] });
const evidence = (fonte, trecho, relacao = 'apoia') => ({ fonte, trecho, relacao, qualidade: 'primaria' });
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
        { texto: 'Uma frase em duas linhas.', justificativa: 'Fonte.', evidencias: [evidence(1, 'Texto de apoio.')] },
        { texto: 'Uma frase inventada.', justificativa: 'Fonte.', evidencias: [evidence(1, 'Texto de apoio.')] },
      ],
    }));
  });
  const result = await analyze(env, { text: 'Uma frase em\nduas linhas.' });
  assert.equal(result.afirmacoes[0].texto, 'Uma frase em\nduas linhas.');
  assert.equal(result.afirmacoes.length, 1);
  assert.match(result.limitacao, /não puderam ser vinculadas/);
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
          { texto: input, justificativa: excerpt, evidencias: [evidence(1, excerpt)] },
          { texto: input, justificativa: 'Resposta sem citação.', evidencias: [evidence(99, excerpt, 'contraria')] },
          { texto: excerpt, justificativa: 'Trecho da fonte.', evidencias: [evidence(1, excerpt)] },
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
  const analise_ia = { pontuacao: 67, conclusao: 'Conclusão da análise.', evidencias: sampleSignals.map(publicSignal) };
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
    return Response.json([{ id, analise_ia, afirmacoes: [{
      ordem: 1, texto: 'Afirmação', afirmacao_fontes: [{ fonte_ordem: 2 }],
    }], fontes: [{ ordem: 2, titulo: 'Fonte' }] }]);
  });
  const url = 'https://worker.example/analises';
  const list = await worker.fetch(new Request(`${url}?offset=20`, { headers: token }), env);
  assert.deepEqual(await list.json(), [{ id }]);
  const item = await worker.fetch(new Request(`${url}/${id}`, { headers: token }), env);
  const report = await item.json();
  assert.deepEqual(report.afirmacoes[0].fontes, [2]);
  assert.deepEqual(report.analise_ia, analise_ia);
  const deletion = await worker.fetch(new Request(`${url}/${id}`, { method: 'DELETE', headers: token }), env);
  assert.equal(deletion.status, 204);
});

test('exige as duas chaves de análise e mantém o histórico disponível sem elas', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(new URL(url).origin, env.SUPABASE_URL);
    return Response.json(new URL(url).pathname === '/auth/v1/user' ? googleUser : []);
  });
  for (const key of ['GROQ_API_KEY', 'TAVILY_API_KEY']) {
    const response = await worker.fetch(postText('Texto enviado.'), { ...env, [key]: '' });
    assert.equal(response.status, 503);
  }
  assert.equal(fetchMock.mock.callCount(), 0);
  const history = await worker.fetch(new Request('https://worker.example/analises', { headers: token }), {
    ...env, GROQ_API_KEY: '', TAVILY_API_KEY: '',
  });
  assert.equal(history.status, 200);
  assert.deepEqual(await history.json(), []);
});

test('ignora fontes inválidas e deixa a amostra curta sem pontuação', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (new URL(url).hostname === 'api.groq.com' && isPlan(options)) return plan('Uma afirmação.');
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
  assert.match(report.analise_ia.conclusao, /Inconclusivo/);
  assert.equal(fetchMock.mock.callCount(), 2);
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
    assert.equal(request.response_format.json_schema.name, 'analise_ia');
    assert.deepEqual(JSON.parse(request.messages[1].content), { texto: sample });
    return completion(JSON.stringify({
      amostra_avaliavel: true,
      evidencias: [
        ...sampleSignals,
        signal('estrutura', 'ia', 'Trecho inventado.', 'Explicação inventada.', 'Na prática, cheguei às sete'),
        signal('repeticao', 'ia', 'é importante destacar', 'Sobrepõe um trecho anterior.', 'Na prática, cheguei às sete'),
        signal('previsibilidade', 'ia', 'Anotei o horário no caderno azul', 'Repete um critério.', 'Na prática, cheguei às sete'),
        signal('naturalidade', 'humano', 'dia 14', 'Trecho curto demais.', 'Na prática, cheguei às sete'),
      ],
    }));
  });
  const report = await analyze(env, { text: sample });
  assert.equal(report.afirmacoes[0].classificacao, 'inconclusiva');
  assert.deepEqual(report.fontes, []);
  assert.equal(fetchMock.mock.callCount(), 3);
  assert.equal(report.analise_ia.pontuacao, 56);
  assert.match(report.indicios_ia, /Predominam indícios/);
  assert.deepEqual(report.analise_ia.evidencias, [
    ...sampleSignals.slice(0, 2),
    { ...sampleSignals[2], trecho: 'com o Joel.\nAnotei o horário no caderno azul' },
  ].map(publicSignal));
});

test('descarta justificativas com citações que não ocorrem no texto original', async t => {
  const contrast = { ...sampleSignals[0], explicacao: 'A promessa de sucesso não especifica o que aconteceu no “galpão da Vila Nova”.' };
  let quote;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (new URL(url).hostname === 'api.tavily.com') return Response.json({ results: [] });
    if (isPlan(options)) return plan(sample.split('\n')[0]);
    return completion(JSON.stringify({ amostra_avaliavel: true, evidencias: [
      contrast, sampleSignals[1], { ...sampleSignals[2], explicacao: `A anotação responde ao imprevisto do ${quote}.` },
    ] }));
  });
  for (quote of ['"relógio da estação"', "'relógio da estação'", '‘relógio da estação’']) {
    const invented = (await analyze(env, { text: sample })).analise_ia;
    assert.equal(invented.pontuacao, null);
    assert.deepEqual(invented.evidencias, [contrast, sampleSignals[1]].map(publicSignal));
  }

  quote = "'relógio da sala'";
  const grounded = (await analyze(env, { text: sample })).analise_ia;
  assert.equal(grounded.pontuacao, 56);
  assert.equal(grounded.evidencias.length, 3);
});

test('recusa pontuar amostras sem contexto ou sem evidências em duas famílias', async t => {
  const formOnly = [
    sampleSignals[0],
    signal('padroes', 'ia', 'Nesse contexto, é importante destacar a relevância da implementação.', 'A oração volta a usar uma fórmula de ênfase.', 'O piloto começou numa terça'),
    signal('estrutura', 'ia', 'Anotei o horário no caderno azul porque o relógio da sala estava parado.', 'O parágrafo termina ligando as anotações a um imprevisto.', 'Na prática, cheguei às sete'),
  ];
  let assessable = false;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (new URL(url).hostname === 'api.tavily.com') return Response.json({ results: [] });
    assert.equal(new URL(url).hostname, 'api.groq.com');
    if (isPlan(options)) return plan(sample.split('\n')[0]);
    return completion(JSON.stringify({ amostra_avaliavel: assessable, evidencias: formOnly }));
  });
  const insufficient = await analyze(env, { text: sample });
  assert.equal(insufficient.analise_ia.pontuacao, null);
  assert.match(insufficient.analise_ia.conclusao, /pouco contexto/);
  assessable = true;
  const narrow = await analyze(env, { text: sample });
  assert.equal(narrow.analise_ia.pontuacao, null);
  assert.equal(narrow.analise_ia.evidencias.length, 3);
  assert.match(narrow.analise_ia.conclusao, /poucas evidências independentes/);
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
      afirmacoes: [{ texto: claim, justificativa: 'A fonte confirma o relato.', evidencias: [evidence(1, claim)] }],
    }));
  });
  for (const response of [
    () => completion('{'),
    () => completion(JSON.stringify({ amostra_avaliavel: 'sim', evidencias: [] })),
    () => new Response(null, { status: 429 }),
  ]) {
    badResponse = response;
    const report = await analyze(env, { text: sample });
    assert.equal(report.afirmacoes[0].classificacao, 'sustentada');
    assert.deepEqual(report.afirmacoes[0].fontes, [1]);
    assert.equal(report.analise_ia.pontuacao, null);
    assert.match(report.analise_ia.conclusao, /indisponível/);
  }
});

test('expõe Retry-After e preserva CORS e no-store em erros da Groq', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    if (new URL(url).pathname === '/rest/v1/rpc/reservar_verificacao') return Response.json({ resultado: 'ok' });
    switch (new URL(url).hostname) {
      case 'project.example': return Response.json(googleUser);
      case 'api.tavily.com': return Response.json({ results: [{ url: 'https://source.test/', content: 'Trecho.' }] });
      case 'api.groq.com': return new Response(null, { status: 429, headers: { 'retry-after': '12' } });
      default: throw new Error('Chamada externa inesperada.');
    }
  });
  const request = postText('Uma afirmação.');
  request.headers.set('origin', env.ALLOWED_ORIGINS);
  const response = await worker.fetch(request, env);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '12');
  assert.equal(response.headers.get('access-control-expose-headers'), 'Retry-After');
  assert.equal(response.headers.get('access-control-allow-origin'), env.ALLOWED_ORIGINS);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match((await response.json()).erro, /12 segundos/);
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
