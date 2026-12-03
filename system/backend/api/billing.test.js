import assert from 'node:assert/strict';
import test from 'node:test';
import { billingDates } from './billing.js';

test('renovação conserva o dia da ativação no calendário de Brasília', () => {
  const activation = '2028-02-01T02:00:00Z';
  const on = date => billingDates(activation, new Date(date));
  assert.deepEqual(on('2028-02-29T02:59:59Z'), {
    ativado_em: '2028-01-31',
    proxima_renovacao: '2028-02-29',
  });
  assert.equal(on('2028-02-29T03:00:00Z').proxima_renovacao, '2028-03-31');
  assert.equal(on('2028-12-31T03:00:00Z').proxima_renovacao, '2029-01-31');
  assert.deepEqual(billingDates(null), { ativado_em: null, proxima_renovacao: null });
});
