import { test } from 'node:test';
import assert from 'node:assert/strict';

import { centavosParaCampo, formatarReais, lerReais } from '../js/dinheiro.js';

test('formatarReais', () => {
  assert.equal(formatarReais(530), 'R$ 5,30');
  assert.equal(formatarReais(123456), 'R$ 1.234,56');
  assert.equal(formatarReais(0), 'R$ 0,00');
});

test('centavosParaCampo', () => {
  assert.equal(centavosParaCampo(1060), '10,60');
  assert.equal(centavosParaCampo(5), '0,05');
});

test('lerReais aceita os formatos comuns', () => {
  assert.equal(lerReais('20'), 2000);
  assert.equal(lerReais('20,5'), 2050);
  assert.equal(lerReais('20,50'), 2050);
  assert.equal(lerReais('20.50'), 2050);
  assert.equal(lerReais('R$ 1.234,56'), 123456);
  assert.equal(lerReais('1.000'), 100000);
  assert.equal(lerReais(' 5,3 '), 530);
  assert.equal(lerReais('0,10'), 10);
  assert.equal(lerReais('-3,00'), -300);
});

test('lerReais recusa texto inválido', () => {
  assert.equal(lerReais(''), null);
  assert.equal(lerReais('abc'), null);
  assert.equal(lerReais('12,345'), null);
  assert.equal(lerReais('1,2,3'), null);
  assert.equal(lerReais('12.34,5'), null);
  assert.equal(lerReais(null), null);
});
