import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze } from './analysis.js';

const paragraphs = [
  ['A prefeitura conferiu as medidas do terreno.', 'Depois da chuva, a equipe revisou as estacas da entrada.'],
  ['O relatório prevê condições adequadas.', 'A ata informa apenas ações suficientes para o início.'],
  ['Sofia guardou a chave num envelope azul.', 'Na portaria, a cor indicou quem podia abrir a sala.'],
  ['O alarme tocou às sete da manhã.', 'Durante a vistoria, a sirene poupou tempo na contagem.'],
  ['As últimas linhas repetem o prazo de inscrição.', 'No rodapé, o mesmo prazo aparece antes do telefone.'],
  ['Uma placa identificava a saída de emergência.', 'A direção da seta mudou ao reformarem a escada.'],
  ['O caderno separava os registros por semana.', 'A segunda página recuperou a medição de abril.'],
];
const sample = paragraphs.flat().join('\n');
const criteria = ['padroes', 'vocabulario', 'contexto', 'estrutura', 'repeticao', 'naturalidade', 'previsibilidade'];
const proposals = criteria.map((criterio, i) => ({
  criterio,
  sinal: i === 2 ? 'humano' : 'ia',
  trecho: paragraphs[i][0],
  comparacao: paragraphs[i][1],
  explicacao: 'O efeito aparece na relação entre as duas passagens.',
}));

function mockSignals(t, evidence) {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { hostname } = new URL(url);
    if (hostname === 'api.tavily.com') return Response.json({ results: [] });
    assert.equal(hostname, 'api.groq.com');
    const { name, schema } = JSON.parse(options.body).response_format.json_schema;
    let result = { afirmacoes: [] };
    if (name === 'analise_ia') {
      // Adapta a resposta simulada ao contrato interno de cada versão para
      // comparar o comportamento, usando as mesmas propostas de evidência.
      const fields = schema.properties.evidencias.items.properties;
      result = {
        amostra_avaliavel: true,
        evidencias: evidence().map(({ comparacao, ...item }) =>
          'comparacao' in fields ? { ...item, comparacao } : item),
      };
    }
    return Response.json({ choices: [{
      finish_reason: 'stop',
      message: { role: 'assistant', content: JSON.stringify(result) },
    }] });
  });
}

test('a amplitude do índice reflete a cobertura dos critérios nas três famílias', async t => {
  let items = proposals.slice(0, 3);
  mockSignals(t, () => items);
  const inspect = async () => (await analyze({}, { text: sample })).analise_ia;
  const disputed = await inspect();
  assert.equal(disputed.pontuacao, 56);
  assert.match(disputed.conclusao, /Predominam indícios/);

  items = items.map(item => ({ ...item, sinal: 'ia' }));
  assert.equal((await inspect()).pontuacao, 72);
  items = proposals.map(item => ({ ...item, sinal: 'ia' }));
  assert.equal((await inspect()).pontuacao, 100);

  items = proposals.slice(0, 3).map(item => ({ ...item, sinal: 'humano' }));
  const contextual = await inspect();
  assert.equal(contextual.pontuacao, 28);
  assert.match(contextual.conclusao, /autoria permanece indeterminada/i);
});

test('valida o contraste e impede que a mesma passagem sustente indícios diferentes', async t => {
  let items = [
    ...proposals.slice(0, 3),
    { ...proposals[3], comparacao: paragraphs[0][0] },
    { ...proposals[4], comparacao: 'Esta passagem foi inventada.' },
    { ...proposals[5], explicacao: `O contraste usa “${paragraphs[6][0]}” fora do par.` },
  ];
  mockSignals(t, () => items);
  const report = (await analyze({}, { text: sample })).analise_ia;
  assert.deepEqual(report.evidencias.map(item => item.criterio), criteria.slice(0, 3));
  assert.ok(report.evidencias[0].explicacao.includes(paragraphs[0][1]));
  assert.ok(!('comparacao' in report.evidencias[0]));
  items = [...items].reverse();
  assert.deepEqual((await analyze({}, { text: sample })).analise_ia, report);
});

test('sinais contrários do mesmo critério ficam fora do cálculo em qualquer ordem', async t => {
  let items = [...proposals.slice(0, 3), { ...proposals[3], criterio: 'padroes', sinal: 'humano' }];
  mockSignals(t, () => items);
  const report = (await analyze({}, { text: sample })).analise_ia;
  assert.equal(report.pontuacao, null);
  assert.deepEqual(report.evidencias.map(item => item.criterio), ['vocabulario', 'contexto']);
  items = [...items].reverse();
  assert.deepEqual((await analyze({}, { text: sample })).analise_ia, report);
});

test('um contraste longo não elimina um conjunto melhor de evidências independentes', async t => {
  const intro = 'O projeto começou na primeira semana.';
  const long = {
    ...proposals[3],
    trecho: [intro, ...paragraphs[0], paragraphs[1][0]].join('\n'),
    comparacao: paragraphs[2][0],
  };
  mockSignals(t, () => [long, ...proposals.slice(0, 3)]);
  const { analise_ia } = await analyze({}, { text: `${intro}\n${sample}` });
  assert.deepEqual(analise_ia.evidencias.map(item => item.criterio), criteria.slice(0, 3));
  assert.equal(analise_ia.pontuacao, 56);
});

test('confere as aspas nas duas passagens usadas como evidência', async t => {
  let items = proposals.slice(0, 3);
  mockSignals(t, () => items);
  const inspect = async () => (await analyze({}, { text: sample })).analise_ia;
  const local = await inspect();
  assert.equal(local.pontuacao, 56);
  assert.ok(local.evidencias[0].explicacao.includes('Trecho comparado'));

  items = [{ ...items[0], explicacao: `O efeito inclui “${paragraphs[5][1]}”.` }, ...items.slice(1)];
  const ungrounded = await inspect();
  assert.equal(ungrounded.pontuacao, null);
  assert.deepEqual(ungrounded.evidencias.map(item => item.criterio), criteria.slice(1, 3));
});

test('não aceita vocabulário, organização ou fluidez em passagens isoladas como indícios', async t => {
  mockSignals(t, () => [
    { ...proposals[1], sinal: 'humano', comparacao: null, explicacao: 'O vocabulário técnico é adequado.' },
    { ...proposals[3], sinal: 'ia', comparacao: null, explicacao: 'A sequência tem ordem lógica.' },
    { ...proposals[5], sinal: 'humano', comparacao: null, explicacao: 'O relato é fluente.' },
  ]);
  const { analise_ia } = await analyze({}, { text: sample });
  assert.equal(analise_ia.pontuacao, null);
  assert.deepEqual(analise_ia.evidencias, []);
});
