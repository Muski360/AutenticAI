import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.js';

const id = 'e55a346a-0500-4f20-8cb1-53d99d81923d';
const origin = 'https://cliente.example';
const env = {
  SUPABASE_URL: 'https://supabase.example',
  SUPABASE_PUBLISHABLE_KEY: 'publica',
  SUPABASE_SECRET_KEY: 'chave-de-servidor',
  QUOTA_IP_SECRET: 'segredo-de-cota',
  GROQ_API_KEY: 'chave-groq',
  TAVILY_API_KEY: 'chave-tavily',
  ALLOWED_ORIGINS: origin,
  ANALYSIS_DAILY_LIMIT: '42',
};
const request = () => new Request('https://worker.example/analises', {
  method: 'POST',
  headers: { authorization: 'Bearer sessao', origin, 'content-type': 'application/json' },
  body: JSON.stringify({ texto: 'Conteúdo curto de teste.' }),
});
const user = { id, app_metadata: { provider: 'email' } };
const rpc = name => `/rest/v1/rpc/${name}`;

test('limites técnicos retornam 429 antes de chamar os provedores', async t => {
  let denial;
  const reserve = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { hostname, pathname } = new URL(url);
    assert.equal(hostname, 'supabase.example');
    if (pathname === '/auth/v1/user') return Response.json(user);
    assert.equal(pathname, rpc('reservar_verificacao'));
    reserve.push(JSON.parse(options.body));
    return Response.json(denial);
  });
  for (denial of [
    { resultado: 'ocupada' },
    { resultado: 'duplicada', repetir_em: 27 },
    { resultado: 'frequencia', repetir_em: 6 },
    { resultado: 'global', repetir_em: 3600 },
  ]) {
    const response = await worker.fetch(request(), env);
    assert.equal(response.status, 429);
    assert.equal(typeof (await response.json()).erro, 'string');
    assert.equal(response.headers.get('retry-after'), denial.repetir_em ? String(denial.repetir_em) : null);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    if (denial.repetir_em) assert.equal(response.headers.get('access-control-expose-headers'), 'Retry-After');
  }
  assert.equal(reserve.length, 4);
  assert.ok(reserve.every(entry => entry.p_limite_global === 42));
  assert.equal(new Set(reserve.map(entry => entry.p_impressao)).size, 1);
  assert.equal(new Set(reserve.map(entry => entry.p_reserva)).size, 4);
});

test('falhas da Groq e de salvamento pedem estorno só da reserva desta execução', async t => {
  let groqStatus = 429;
  let plano = { afirmacoes: [] };
  let reserved;
  let saveAttempts = 0;
  const releases = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { hostname, pathname } = new URL(url);
    if (pathname === '/auth/v1/user') return Response.json(user);
    if (pathname === rpc('reservar_verificacao')) {
      reserved = JSON.parse(options.body).p_reserva;
      return Response.json({ resultado: 'ok' });
    }
    if (pathname === rpc('estornar_verificacao')) {
      assert.equal(options.headers.apikey, env.SUPABASE_SECRET_KEY);
      assert.equal(options.headers.authorization, undefined);
      releases.push(JSON.parse(options.body));
      return new Response(null, { status: 204 });
    }
    if (hostname === 'api.groq.com') {
      if (groqStatus === 429) return new Response(null, { status: 429, headers: { 'retry-after': '12' } });
      return Response.json({
        choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(plano) } }],
      });
    }
    assert.equal(pathname, rpc('salvar_analise'));
    assert.equal(options.headers.authorization, 'Bearer sessao');
    assert.equal(JSON.parse(options.body).p_reserva, reserved);
    saveAttempts++;
    return new Response(null, { status: 500 });
  });

  const overLimit = await worker.fetch(request(), env);
  assert.equal(overLimit.status, 429);
  assert.equal(overLimit.headers.get('retry-after'), '12');
  assert.equal(saveAttempts, 0);
  assert.deepEqual(releases, [{ p_reserva: reserved }]);

  const first = reserved;
  groqStatus = 200;
  plano = { afirmacoes: [{ frase: 2, texto: 'Fato inventado.', consulta: null, grupo: 1 }] };
  const invalidPlan = await worker.fetch(request(), env);
  assert.equal(invalidPlan.status, 502);
  assert.equal(saveAttempts, 0);
  const second = reserved;
  assert.deepEqual(releases, [{ p_reserva: first }, { p_reserva: second }]);

  plano = { afirmacoes: [] };
  const failedSave = await worker.fetch(request(), env);
  assert.equal(failedSave.status, 502);
  assert.notEqual(reserved, first);
  assert.equal(saveAttempts, 1);
  assert.deepEqual(releases, [{ p_reserva: first }, { p_reserva: second }, { p_reserva: reserved }]);
});

test('configuração inválida não admite tentativas nem chama provedores', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(new URL(url).pathname, '/auth/v1/user');
    return Response.json(user);
  });
  for (const value of ['-1', '1.5', '2147483648']) {
    assert.equal((await worker.fetch(request(), { ...env, ANALYSIS_DAILY_LIMIT: value })).status, 503);
  }
  assert.equal(fetchMock.mock.callCount(), 3);
});
