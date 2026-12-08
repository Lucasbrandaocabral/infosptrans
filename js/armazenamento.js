// Guarda os dados só no próprio aparelho (localStorage).

import { CATEGORIAS, MODOS, REGRAS_PADRAO, TARIFAS_PADRAO } from './tarifas.js';

export const CHAVE = 'meu-bilhete:v1';
export const VERSAO = 1;
export const LIMITE_MOVIMENTOS = 2000;

const TIPOS_MOVIMENTO = new Set([...Object.keys(MODOS), 'recarga', 'ajuste']);

export function configPadrao() {
  return {
    tarifas: { ...TARIFAS_PADRAO },
    regras: { ...REGRAS_PADRAO },
    alertaViagens: 2, // avisa quando o saldo pagar menos de 2 ônibus
  };
}

export function estadoInicial() {
  return { versao: VERSAO, cartaoAtivoId: null, cartoes: [], movimentos: [], config: configPadrao() };
}

const ehInteiro = (v) => Number.isInteger(v);
const inteiroOu = (v, padrao) => (ehInteiro(v) ? v : padrao);
const inteiroPositivoOu = (v, padrao) => (ehInteiro(v) && v >= 0 ? v : padrao);
const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function normalizarJanela(j) {
  if (!j || typeof j !== 'object') return null;
  if (!ehInteiro(j.inicio) || !ehInteiro(j.onibus) || !ehInteiro(j.pago)) return null;
  return { inicio: j.inicio, onibus: j.onibus, trilho: Boolean(j.trilho), pago: j.pago };
}

function normalizarCartao(c) {
  if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !c.id) return null;
  return {
    id: c.id,
    nome: texto(c.nome, 40) || 'Meu cartão',
    numero: texto(c.numero, 20).replace(/\D/g, ''),
    categoria: CATEGORIAS[c.categoria] ? c.categoria : 'comum',
    saldo: inteiroOu(c.saldo, 0),
    janela: normalizarJanela(c.janela),
    criadoEm: inteiroOu(c.criadoEm, Date.now()),
  };
}

function normalizarMovimento(m, idsCartoes) {
  if (!m || typeof m !== 'object') return null;
  if (typeof m.id !== 'string' || !idsCartoes.has(m.cartaoId) || !TIPOS_MOVIMENTO.has(m.tipo)) return null;
  if (!ehInteiro(m.valor) || !ehInteiro(m.saldoAntes) || !ehInteiro(m.data)) return null;
  return {
    id: m.id,
    cartaoId: m.cartaoId,
    tipo: m.tipo,
    valor: m.valor,
    saldoAntes: m.saldoAntes,
    saldoDepois: inteiroOu(m.saldoDepois, m.saldoAntes + m.valor),
    janelaAntes: normalizarJanela(m.janelaAntes),
    cobranca: typeof m.cobranca === 'string' ? m.cobranca : null,
    data: m.data,
  };
}

function normalizarConfig(c) {
  const padrao = configPadrao();
  if (!c || typeof c !== 'object') return padrao;
  const tarifas = {};
  for (const chave of Object.keys(padrao.tarifas)) {
    tarifas[chave] = inteiroPositivoOu(c.tarifas?.[chave], padrao.tarifas[chave]);
  }
  const regras = {};
  for (const chave of Object.keys(padrao.regras)) {
    const v = c.regras?.[chave];
    regras[chave] = ehInteiro(v) && v > 0 ? v : padrao.regras[chave];
  }
  return { tarifas, regras, alertaViagens: inteiroPositivoOu(c.alertaViagens, padrao.alertaViagens) };
}

/** Confere e completa dados lidos do aparelho ou de um backup. */
export function normalizarEstado(bruto) {
  if (!bruto || typeof bruto !== 'object' || !Array.isArray(bruto.cartoes)) {
    throw new Error('Arquivo não reconhecido como backup do Meu Bilhete.');
  }
  const cartoes = bruto.cartoes.map(normalizarCartao).filter(Boolean);
  const ids = new Set(cartoes.map((c) => c.id));
  const movimentos = (Array.isArray(bruto.movimentos) ? bruto.movimentos : [])
    .map((m) => normalizarMovimento(m, ids))
    .filter(Boolean)
    .sort((a, b) => a.data - b.data)
    .slice(-LIMITE_MOVIMENTOS);
  const cartaoAtivoId = ids.has(bruto.cartaoAtivoId) ? bruto.cartaoAtivoId : (cartoes[0]?.id ?? null);
  return { versao: VERSAO, cartaoAtivoId, cartoes, movimentos, config: normalizarConfig(bruto.config) };
}

export function carregar(storage = globalThis.localStorage) {
  let bruto = null;
  try {
    bruto = storage.getItem(CHAVE);
    return bruto ? normalizarEstado(JSON.parse(bruto)) : estadoInicial();
  } catch {
    // Guarda o conteúdo ilegível antes que seja sobrescrito.
    if (bruto) {
      try {
        storage.setItem(`${CHAVE}:ilegivel:${Date.now()}`, bruto);
      } catch {
        /* sem espaço: segue com estado vazio */
      }
    }
    return estadoInicial();
  }
}

export function salvar(estado, storage = globalThis.localStorage) {
  storage.setItem(CHAVE, JSON.stringify(estado));
}

export function paraBackup(estado) {
  return JSON.stringify({ app: 'meu-bilhete', exportadoEm: new Date().toISOString(), ...estado }, null, 2);
}

export function deBackup(textoJson) {
  let dados;
  try {
    dados = JSON.parse(textoJson);
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  return normalizarEstado(dados);
}
