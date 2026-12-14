import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze } from './analysis.js';

const env = { GROQ_API_KEY: 'groq-ficticia' };
const sample = [
  'A equipe conferiu as medidas do terreno antes da chuva.',
  'Quando a água cobriu as estacas da entrada, Sofia amarrou uma fita no portão para marcar o lugar.',
  'Assim, o pessoal da manhã encontrou o marco sem precisar começar de novo.',
].join('\n');
const evidence = {
  criterio: 'contexto', sinal: 'humano',
  trecho: 'Sofia amarrou uma fita no portão para marcar o lugar',
  explicacao: 'A escolha de “uma fita no portão” resolve um problema concreto e tem consequência no desfecho.',
};

function mockSignals(t, readSignals) {
  return t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    assert.equal(new URL(url).hostname, 'api.groq.com');
    const request = JSON.parse(body);
    const { name } = request.response_format.json_schema;
    assert.equal(request.reasoning_effort, 'low');
    if (name === 'analise_ia') assert.deepEqual(JSON.parse(request.messages[1].content), { texto: sample });
    const result = name === 'analise_ia' ? readSignals() : { afirmacoes: [] };
    return Response.json({ choices: [{
      finish_reason: 'stop',
      message: { role: 'assistant', content: JSON.stringify(result) },
    }] });
  });
}

test('aceita o intervalo completo e uma evidência literal sem comparação obrigatória', async t => {
  let score;
  let proof;
  mockSignals(t, () => ({ pontuacao: score, evidencias: [proof] }));
  for (score of [0, 50, 100]) {
    proof = { ...evidence, sinal: score > 50 ? 'ia' : 'humano' };
    const { analise_ia } = await analyze(env, { text: sample });
    assert.equal(analise_ia.status, 'avaliada');
    assert.equal(analise_ia.pontuacao, score);
    assert.match(analise_ia.conclusao, /autoria permanece indeterminada/i);
    assert.deepEqual(analise_ia.evidencias, [proof]);
  }
});

test('permite que o mesmo trecho exemplifique critérios diferentes', async t => {
  const another = { ...evidence, criterio: 'vocabulario' };
  mockSignals(t, () => ({ pontuacao: 20, evidencias: [evidence, another] }));
  const { analise_ia } = await analyze(env, { text: sample });
  assert.deepEqual(analise_ia.evidencias, [evidence, another]);
  assert.equal(analise_ia.pontuacao, 20);
});

test('descarta exemplo redundante inválido sem ocultar a perda de um contraponto', async t => {
  const invalid = { ...evidence, explicacao: 'A expressão “citação ausente” ilustra o recurso.' };
  mockSignals(t, () => ({ pontuacao: 35, evidencias: [evidence, invalid] }));
  const { analise_ia } = await analyze(env, { text: sample });
  assert.equal(analise_ia.pontuacao, 35);
  assert.deepEqual(analise_ia.evidencias, [evidence]);
  invalid.sinal = 'ia';
  assert.equal((await analyze(env, { text: sample })).analise_ia.status, 'indisponivel');
});

test('distingue amostra curta ou inconclusiva de índice sem evidência validável', async t => {
  let output = { pontuacao: null, evidencias: [] };
  const fetch = mockSignals(t, () => output);
  const short = (await analyze(env, { text: 'Que lugar bonito!' })).analise_ia;
  assert.equal(short.status, 'inconclusiva');
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal((await analyze(env, { text: sample })).analise_ia.status, 'inconclusiva');

  for (output of [
    { pontuacao: 101, evidencias: [evidence] },
    { pontuacao: 50, evidencias: [] },
    { pontuacao: 100, evidencias: [evidence] },
    { pontuacao: 78, evidencias: [{ ...evidence, trecho: 'passagem ausente' }] },
    { pontuacao: 78, evidencias: [{ ...evidence, explicacao: 'O contraste usa “o pessoal da manhã”.' }] },
  ]) {
    const { analise_ia } = await analyze(env, { text: sample });
    assert.equal(analise_ia.status, 'indisponivel');
    assert.equal(analise_ia.pontuacao, null);
    assert.deepEqual(analise_ia.evidencias, []);
  }
});
