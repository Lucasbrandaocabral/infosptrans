import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  CHAVE,
  carregar,
  deBackup,
  estadoInicial,
  paraBackup,
  salvar,
} from '../js/armazenamento.js';
import {
  SaldoInsuficiente,
  adicionarCartao,
  corrigirSaldo,
  desfazer,
  editarCartao,
  previaPassagem,
  recarregar,
  registrarViagem,
  removerCartao,
} from '../js/bilhete.js';

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 8, 11, 0);

function novoEstado(saldo = 2000) {
  const estado = estadoInicial();
  const cartao = adicionarCartao(estado, { nome: 'Trabalho', saldo }, T0);
  return { estado, cartao };
}

function storageFalso() {
  const dados = new Map();
  return {
    dados,
    getItem: (k) => (dados.has(k) ? dados.get(k) : null),
    setItem: (k, v) => dados.set(k, String(v)),
  };
}

test('viagem desconta do saldo e registra o movimento', () => {
  const { estado, cartao } = novoEstado(2000);
  const m = registrarViagem(estado, cartao.id, 'onibus', T0);
  assert.equal(cartao.saldo, 1470);
  assert.equal(m.valor, -530);
  assert.equal(m.saldoAntes, 2000);
  assert.equal(m.saldoDepois, 1470);
  assert.equal(m.cobranca, 'cheia');

  registrarViagem(estado, cartao.id, 'onibus', T0 + 20 * MIN);
  assert.equal(cartao.saldo, 1470, 'segundo ônibus sai de graça na integração');

  registrarViagem(estado, cartao.id, 'trilho', T0 + 40 * MIN);
  assert.equal(cartao.saldo, 2000 - 938);
});

test('prévia não altera o estado', () => {
  const { estado, cartao } = novoEstado(2000);
  assert.equal(previaPassagem(estado, cartao.id, 'trilho', T0).valor, 540);
  assert.equal(cartao.saldo, 2000);
  assert.equal(estado.movimentos.length, 0);
});

test('saldo insuficiente não registra a viagem', () => {
  const { estado, cartao } = novoEstado(500);
  assert.throws(() => registrarViagem(estado, cartao.id, 'onibus', T0), SaldoInsuficiente);
  assert.equal(cartao.saldo, 500);
  assert.equal(estado.movimentos.length, 0);
});

test('recarga e correção de saldo', () => {
  const { estado, cartao } = novoEstado(0);
  recarregar(estado, cartao.id, 5000, T0);
  assert.equal(cartao.saldo, 5000);
  const ajuste = corrigirSaldo(estado, cartao.id, 4470, T0 + MIN);
  assert.equal(ajuste.valor, -530);
  assert.equal(cartao.saldo, 4470);
  assert.equal(corrigirSaldo(estado, cartao.id, 4470, T0 + MIN), null, 'sem mudança, sem movimento');
  assert.throws(() => recarregar(estado, cartao.id, 0));
  assert.throws(() => corrigirSaldo(estado, cartao.id, -1));
});

test('desfazer volta saldo e integração', () => {
  const { estado, cartao } = novoEstado(2000);
  registrarViagem(estado, cartao.id, 'onibus', T0);
  const janelaDepoisDoPrimeiro = cartao.janela;
  const segunda = registrarViagem(estado, cartao.id, 'trilho', T0 + 10 * MIN);
  desfazer(estado, segunda.id);
  assert.equal(cartao.saldo, 1470);
  assert.deepEqual(cartao.janela, janelaDepoisDoPrimeiro);
  assert.equal(estado.movimentos.length, 1);
});

test('só o último lançamento do cartão pode ser desfeito', () => {
  const { estado, cartao } = novoEstado(2000);
  const primeiro = registrarViagem(estado, cartao.id, 'onibus', T0);
  registrarViagem(estado, cartao.id, 'onibus', T0 + MIN);
  assert.throws(() => desfazer(estado, primeiro.id));

  // Lançamentos de outro cartão não atrapalham.
  const outro = adicionarCartao(estado, { nome: 'Escola', categoria: 'estudante', saldo: 1000 }, T0);
  const ultimoDoPrimeiro = registrarViagem(estado, cartao.id, 'onibus', T0 + 2 * MIN);
  recarregar(estado, outro.id, 1000, T0 + 3 * MIN);
  desfazer(estado, ultimoDoPrimeiro.id);
});

test('cada cartão tem sua própria integração e categoria', () => {
  const { estado, cartao } = novoEstado(2000);
  const escola = adicionarCartao(estado, { nome: 'Escola', categoria: 'estudante', saldo: 1000 }, T0);
  assert.equal(estado.cartaoAtivoId, escola.id);
  registrarViagem(estado, cartao.id, 'onibus', T0);
  assert.equal(registrarViagem(estado, escola.id, 'onibus', T0 + MIN).valor, -265);
});

test('editar e remover cartão', () => {
  const { estado, cartao } = novoEstado(2000);
  const outro = adicionarCartao(estado, { nome: 'Outro', saldo: 1000 }, T0);
  registrarViagem(estado, outro.id, 'onibus', T0);
  editarCartao(estado, cartao.id, { nome: '  Casa ', numero: '12.34-5678', categoria: 'estudante' });
  assert.equal(cartao.nome, 'Casa');
  assert.equal(cartao.numero, '12345678');
  assert.equal(cartao.categoria, 'estudante');

  removerCartao(estado, outro.id);
  assert.equal(estado.cartoes.length, 1);
  assert.equal(estado.movimentos.length, 0);
  assert.equal(estado.cartaoAtivoId, cartao.id);
});

test('salvar e carregar mantêm os dados', () => {
  const storage = storageFalso();
  const { estado, cartao } = novoEstado(2000);
  registrarViagem(estado, cartao.id, 'onibus', T0);
  salvar(estado, storage);
  assert.deepEqual(carregar(storage), estado);
});

test('dados ilegíveis são guardados à parte em vez de perdidos', () => {
  const storage = storageFalso();
  storage.setItem(CHAVE, '{quebrado');
  const estado = carregar(storage);
  assert.equal(estado.cartoes.length, 0);
  const copia = [...storage.dados.keys()].find((k) => k.startsWith(`${CHAVE}:ilegivel:`));
  assert.equal(storage.getItem(copia), '{quebrado');
});

test('backup: exportar e importar', () => {
  const { estado, cartao } = novoEstado(2000);
  recarregar(estado, cartao.id, 1000, T0);
  assert.deepEqual(deBackup(paraBackup(estado)), estado);
  assert.throws(() => deBackup('não é json'), /JSON/);
  assert.throws(() => deBackup('{"qualquer": 1}'), /backup/);
});

test('backup com dados estranhos é limpo', () => {
  const estado = deBackup(
    JSON.stringify({
      cartoes: [
        { id: 'a', nome: '<b>x</b>', categoria: 'vip', saldo: '10' },
        { nome: 'sem id' },
      ],
      movimentos: [
        { id: 'm1', cartaoId: 'a', tipo: 'onibus', valor: -530, saldoAntes: 530, data: T0 },
        { id: 'm2', cartaoId: 'zzz', tipo: 'onibus', valor: -530, saldoAntes: 530, data: T0 },
        { id: 'm3', cartaoId: 'a', tipo: 'hack', valor: 1, saldoAntes: 0, data: T0 },
      ],
      config: { tarifas: { onibus: -5, trilho: 600 }, regras: { janelaMin: 0 } },
    }),
  );
  assert.equal(estado.cartoes.length, 1);
  assert.equal(estado.cartoes[0].categoria, 'comum');
  assert.equal(estado.cartoes[0].saldo, 0);
  assert.equal(estado.movimentos.length, 1);
  assert.equal(estado.config.tarifas.onibus, 530);
  assert.equal(estado.config.tarifas.trilho, 600);
  assert.equal(estado.config.regras.janelaMin, 180);
  assert.equal(estado.config.alertaViagens, 2);
  assert.equal(estado.cartaoAtivoId, 'a');
});
