// Conversão entre texto em reais e centavos.

const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatarReais(centavos) {
  // Intl usa espaço não separável depois de "R$"; trocamos por espaço comum.
  return formatador.format(centavos / 100).replace(/ /g, ' ');
}

/** Valor para preencher um campo de texto: 1060 -> "10,60". */
export function centavosParaCampo(centavos) {
  return (centavos / 100).toFixed(2).replace('.', ',');
}

/**
 * Lê valores digitados como "20", "20,50", "R$ 1.234,56" ou "20.50".
 * Devolve centavos (inteiro) ou null se o texto não for um valor válido.
 */
export function lerReais(texto) {
  let s = String(texto ?? '')
    .trim()
    .replace(/^R\$/i, '')
    .replace(/\s/g, '');
  if (!s) return null;

  let negativo = false;
  if (s.startsWith('-')) {
    negativo = true;
    s = s.slice(1);
  }

  if (s.includes(',')) {
    // Formato brasileiro: ponto separa milhar, vírgula separa centavos.
    if (!/^\d{1,3}(\.\d{3})*(,\d{0,2})?$|^\d+(,\d{0,2})?$/.test(s)) return null;
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.000" é mil reais.
    s = s.replace(/\./g, '');
  } else if (!/^\d+(\.\d{0,2})?$/.test(s)) {
    return null;
  }

  const centavos = Math.round(Number.parseFloat(s) * 100);
  if (!Number.isFinite(centavos)) return null;
  return negativo ? -centavos : centavos;
}
