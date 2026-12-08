// Operações sobre os cartões: viagens, recargas, correções e desfazer.
// Alteram o estado recebido e devolvem o movimento criado.

import { LIMITE_MOVIMENTOS } from './armazenamento.js';
import { CATEGORIAS, calcularPassagem } from './tarifas.js';

export class SaldoInsuficiente extends Error {
  constructor(saldo, valor) {
    super('Saldo insuficiente');
    this.saldo = saldo;
    this.valor = valor;
  }
}

function novoId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buscarCartao(estado, cartaoId) {
  const cartao = estado.cartoes.find((c) => c.id === cartaoId);
  if (!cartao) throw new Error('Cartão não encontrado.');
  return cartao;
}

function registrar(estado, cartao, { tipo, valor, cobranca = null, janelaDepois, agora }) {
  const movimento = {
    id: novoId(),
    cartaoId: cartao.id,
    tipo,
    valor,
    saldoAntes: cartao.saldo,
    saldoDepois: cartao.saldo + valor,
    janelaAntes: cartao.janela,
    cobranca,
    data: agora,
  };
  cartao.saldo = movimento.saldoDepois;
  cartao.janela = janelaDepois;
  estado.movimentos.push(movimento);
  if (estado.movimentos.length > LIMITE_MOVIMENTOS) {
    estado.movimentos.splice(0, estado.movimentos.length - LIMITE_MOVIMENTOS);
  }
  return movimento;
}

/** Quanto será cobrado se o cartão passar agora no ônibus ou no metrô/trem. */
export function previaPassagem(estado, cartaoId, modo, agora = Date.now()) {
  const cartao = buscarCartao(estado, cartaoId);
  return calcularPassagem({
    modo,
    janela: cartao.janela,
    agora,
    categoria: cartao.categoria,
    tarifas: estado.config.tarifas,
    regras: estado.config.regras,
  });
}

export function registrarViagem(estado, cartaoId, modo, agora = Date.now()) {
  const cartao = buscarCartao(estado, cartaoId);
  const passagem = previaPassagem(estado, cartaoId, modo, agora);
  if (passagem.valor > cartao.saldo) throw new SaldoInsuficiente(cartao.saldo, passagem.valor);
  return registrar(estado, cartao, {
    tipo: modo,
    valor: -passagem.valor,
    cobranca: passagem.tipo,
    janelaDepois: passagem.janela,
    agora,
  });
}

export function recarregar(estado, cartaoId, valor, agora = Date.now()) {
  if (!Number.isInteger(valor) || valor <= 0) throw new Error('Informe um valor de recarga maior que zero.');
  const cartao = buscarCartao(estado, cartaoId);
  return registrar(estado, cartao, { tipo: 'recarga', valor, janelaDepois: cartao.janela, agora });
}

/** Acerta o saldo para o valor mostrado pelo validador. */
export function corrigirSaldo(estado, cartaoId, saldoReal, agora = Date.now()) {
  if (!Number.isInteger(saldoReal) || saldoReal < 0) throw new Error('Informe um saldo igual ou maior que zero.');
  const cartao = buscarCartao(estado, cartaoId);
  if (saldoReal === cartao.saldo) return null;
  return registrar(estado, cartao, {
    tipo: 'ajuste',
    valor: saldoReal - cartao.saldo,
    janelaDepois: cartao.janela,
    agora,
  });
}

export function ultimoMovimento(estado, cartaoId) {
  for (let i = estado.movimentos.length - 1; i >= 0; i--) {
    if (estado.movimentos[i].cartaoId === cartaoId) return estado.movimentos[i];
  }
  return null;
}

/** Desfaz o movimento mais recente do cartão (só o mais recente pode ser desfeito). */
export function desfazer(estado, movimentoId) {
  const movimento = estado.movimentos.find((m) => m.id === movimentoId);
  if (!movimento) throw new Error('Movimento não encontrado.');
  if (ultimoMovimento(estado, movimento.cartaoId)?.id !== movimentoId) {
    throw new Error('Só dá para desfazer o último lançamento do cartão.');
  }
  const cartao = buscarCartao(estado, movimento.cartaoId);
  cartao.saldo = movimento.saldoAntes;
  cartao.janela = movimento.janelaAntes;
  estado.movimentos.splice(estado.movimentos.indexOf(movimento), 1);
  return movimento;
}

export function adicionarCartao(estado, { nome, numero = '', categoria = 'comum', saldo = 0 }, agora = Date.now()) {
  if (!Number.isInteger(saldo) || saldo < 0) throw new Error('Informe um saldo igual ou maior que zero.');
  const cartao = {
    id: novoId(),
    nome: String(nome ?? '').trim().slice(0, 40) || 'Meu cartão',
    numero: String(numero ?? '').replace(/\D/g, '').slice(0, 20),
    categoria: CATEGORIAS[categoria] ? categoria : 'comum',
    saldo,
    janela: null,
    criadoEm: agora,
  };
  estado.cartoes.push(cartao);
  estado.cartaoAtivoId = cartao.id;
  return cartao;
}

export function editarCartao(estado, cartaoId, { nome, numero, categoria }) {
  const cartao = buscarCartao(estado, cartaoId);
  if (nome !== undefined) cartao.nome = String(nome).trim().slice(0, 40) || cartao.nome;
  if (numero !== undefined) cartao.numero = String(numero).replace(/\D/g, '').slice(0, 20);
  if (categoria !== undefined && CATEGORIAS[categoria]) cartao.categoria = categoria;
  return cartao;
}

export function removerCartao(estado, cartaoId) {
  buscarCartao(estado, cartaoId);
  estado.cartoes = estado.cartoes.filter((c) => c.id !== cartaoId);
  estado.movimentos = estado.movimentos.filter((m) => m.cartaoId !== cartaoId);
  if (estado.cartaoAtivoId === cartaoId) estado.cartaoAtivoId = estado.cartoes[0]?.id ?? null;
}
