import { test } from 'node:test';
import assert from 'node:assert/strict';

import { calcularPassagem, descreverJanela, viagensPossiveis } from '../js/tarifas.js';

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 8, 11, 0); // 08/12/2026 08:00 em São Paulo

// Aplica uma sequência de embarques e devolve o valor cobrado em cada um.
function cobrancas(embarques, categoria = 'comum') {
  let janela = null;
  return embarques.map(([modo, minutos]) => {
    const r = calcularPassagem({ modo, janela, agora: T0 + minutos * MIN, categoria });
    janela = r.janela;
    return r.valor;
  });
}

test('primeiro embarque paga a tarifa cheia', () => {
  assert.deepEqual(cobrancas([['onibus', 0]]), [530]);
  assert.deepEqual(cobrancas([['trilho', 0]]), [540]);
});

test('até 4 ônibus em 3 horas pagando uma tarifa', () => {
  const r = cobrancas([['onibus', 0], ['onibus', 30], ['onibus', 90], ['onibus', 170], ['onibus', 175]]);
  assert.deepEqual(r, [530, 0, 0, 0, 530]);
});

test('depois de 3 horas começa uma nova integração', () => {
  assert.deepEqual(cobrancas([['onibus', 0], ['onibus', 180]]), [530, 530]);
  assert.deepEqual(cobrancas([['onibus', 0], ['onibus', 179]]), [530, 0]);
});

test('ônibus e depois metrô paga o complemento da integração', () => {
  // 5,30 + 4,08 = 9,38
  assert.deepEqual(cobrancas([['onibus', 0], ['trilho', 40]]), [530, 408]);
});

test('metrô e depois ônibus paga o complemento da integração', () => {
  // 5,40 + 3,98 = 9,38; os ônibus seguintes saem de graça até o limite de 3
  const r = cobrancas([['trilho', 0], ['onibus', 30], ['onibus', 60], ['onibus', 90], ['onibus', 120]]);
  assert.deepEqual(r, [540, 398, 0, 0, 530]);
});

test('na integração com metrô/trem valem no máximo 3 ônibus', () => {
  const r = cobrancas([['onibus', 0], ['onibus', 10], ['trilho', 20], ['onibus', 60], ['onibus', 70]]);
  assert.deepEqual(r, [530, 0, 408, 0, 530]);
});

test('metrô/trem fora das 2 primeiras horas não integra', () => {
  assert.deepEqual(cobrancas([['onibus', 0], ['trilho', 120]]), [530, 540]);
  assert.deepEqual(cobrancas([['onibus', 0], ['trilho', 119]]), [530, 408]);
});

test('segundo metrô/trem na mesma integração paga tarifa cheia', () => {
  assert.deepEqual(cobrancas([['trilho', 0], ['trilho', 30]]), [540, 540]);
});

test('depois de 4 ônibus o metrô/trem não integra', () => {
  const r = cobrancas([['onibus', 0], ['onibus', 5], ['onibus', 10], ['onibus', 15], ['trilho', 20]]);
  assert.deepEqual(r, [530, 0, 0, 0, 540]);
});

test('estudante paga meia em todas as tarifas', () => {
  assert.deepEqual(cobrancas([['onibus', 0], ['trilho', 30]], 'estudante'), [265, 204]);
  assert.deepEqual(cobrancas([['trilho', 0], ['onibus', 30]], 'estudante'), [270, 199]);
});

test('usa tarifas e regras personalizadas', () => {
  const r = calcularPassagem({
    modo: 'onibus',
    janela: { inicio: T0, onibus: 1, trilho: false, pago: 500 },
    agora: T0 + 61 * MIN,
    tarifas: { onibus: 500, trilho: 500, integracao: 900 },
    regras: { janelaMin: 60, janelaTrilhoMin: 30, maxOnibus: 2, maxOnibusIntegracao: 1 },
  });
  assert.equal(r.valor, 500);
  assert.equal(r.tipo, 'cheia');
});

test('tipo da cobrança', () => {
  let r = calcularPassagem({ modo: 'onibus', janela: null, agora: T0 });
  assert.equal(r.tipo, 'cheia');
  r = calcularPassagem({ modo: 'onibus', janela: r.janela, agora: T0 + MIN });
  assert.equal(r.tipo, 'integracao-gratis');
  r = calcularPassagem({ modo: 'trilho', janela: r.janela, agora: T0 + 2 * MIN });
  assert.equal(r.tipo, 'integracao-complemento');
});

test('modo desconhecido gera erro', () => {
  assert.throws(() => calcularPassagem({ modo: 'barco', janela: null, agora: T0 }));
});

test('descreverJanela resume a integração', () => {
  const janela = { inicio: T0, onibus: 2, trilho: false, pago: 530 };
  const d = descreverJanela(janela, T0 + 30 * MIN);
  assert.equal(d.expiraEm, T0 + 180 * MIN);
  assert.equal(d.onibusRestantes, 2);
  assert.equal(d.trilhoDisponivelAte, T0 + 120 * MIN);

  assert.equal(descreverJanela(janela, T0 + 130 * MIN).trilhoDisponivelAte, null);
  assert.equal(descreverJanela(janela, T0 + 180 * MIN), null);
  assert.equal(descreverJanela(null, T0), null);
});

test('viagensPossiveis', () => {
  assert.equal(viagensPossiveis(1060), 2);
  assert.equal(viagensPossiveis(1059), 1);
  assert.equal(viagensPossiveis(1060, 'estudante'), 4);
  assert.equal(viagensPossiveis(-100), 0);
});
