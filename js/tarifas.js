// Regras de cobrança do Bilhete Único (cidade de São Paulo).
// Todos os valores em centavos para evitar erros de arredondamento.

// Portaria SMT.GAB nº 005/2026, em vigor desde 06/01/2026.
export const TARIFAS_PADRAO = Object.freeze({
  onibus: 530, // ônibus municipal
  trilho: 540, // metrô ou trem (CPTM)
  integracao: 938, // ônibus + metrô/trem com Bilhete Único
});

export const REGRAS_PADRAO = Object.freeze({
  janelaMin: 180, // duração da integração, contada a partir do 1º embarque
  janelaTrilhoMin: 120, // prazo para entrar no metrô/trem dentro da integração
  maxOnibus: 4, // ônibus por integração quando não há metrô/trem
  maxOnibusIntegracao: 3, // ônibus por integração quando há metrô/trem
});

export const CATEGORIAS = Object.freeze({
  comum: { nome: 'Comum', fator: 1 },
  estudante: { nome: 'Estudante (meia)', fator: 0.5 },
});

export const MODOS = Object.freeze({
  onibus: 'Ônibus',
  trilho: 'Metrô / Trem',
});

const MINUTO = 60_000;

export function valorComCategoria(centavos, categoria) {
  const fator = CATEGORIAS[categoria]?.fator ?? 1;
  return Math.round(centavos * fator);
}

export function janelaAtiva(janela, agora, regras = REGRAS_PADRAO) {
  if (!janela) return false;
  const decorrido = agora - janela.inicio;
  return decorrido >= 0 && decorrido < regras.janelaMin * MINUTO;
}

/**
 * Calcula quanto o validador vai descontar num embarque.
 *
 * Devolve { valor, tipo, janela }:
 *  - valor: centavos a descontar
 *  - tipo: 'cheia' | 'integracao-gratis' | 'integracao-complemento'
 *  - janela: estado da integração depois do embarque
 */
export function calcularPassagem({
  modo,
  janela,
  agora,
  categoria = 'comum',
  tarifas = TARIFAS_PADRAO,
  regras = REGRAS_PADRAO,
}) {
  if (!MODOS[modo]) throw new Error(`Modo de transporte desconhecido: ${modo}`);

  const tarifa = (chave) => valorComCategoria(tarifas[chave], categoria);

  const novaIntegracao = () => {
    const valor = tarifa(modo);
    return {
      valor,
      tipo: 'cheia',
      janela: {
        inicio: agora,
        onibus: modo === 'onibus' ? 1 : 0,
        trilho: modo === 'trilho',
        pago: valor,
      },
    };
  };

  if (!janelaAtiva(janela, agora, regras)) return novaIntegracao();

  // Na integração com metrô/trem, paga-se só o que falta para a tarifa integrada.
  const complemento = () => Math.max(0, tarifa('integracao') - janela.pago);
  const tipoDe = (valor) => (valor > 0 ? 'integracao-complemento' : 'integracao-gratis');

  if (modo === 'onibus') {
    const limite = janela.trilho ? regras.maxOnibusIntegracao : regras.maxOnibus;
    if (janela.onibus >= limite) return novaIntegracao();
    const valor = janela.trilho ? complemento() : 0;
    return {
      valor,
      tipo: tipoDe(valor),
      janela: { ...janela, onibus: janela.onibus + 1, pago: janela.pago + valor },
    };
  }

  // Metrô/trem: só um embarque por integração, dentro do prazo e sem passar do limite de ônibus.
  const dentroDoPrazo = agora - janela.inicio < regras.janelaTrilhoMin * MINUTO;
  if (janela.trilho || !dentroDoPrazo || janela.onibus > regras.maxOnibusIntegracao) {
    return novaIntegracao();
  }
  const valor = complemento();
  return {
    valor,
    tipo: tipoDe(valor),
    janela: { ...janela, trilho: true, pago: janela.pago + valor },
  };
}

/** Resumo da integração em andamento, para mostrar na tela. */
export function descreverJanela(janela, agora, regras = REGRAS_PADRAO) {
  if (!janelaAtiva(janela, agora, regras)) return null;
  const limiteOnibus = janela.trilho ? regras.maxOnibusIntegracao : regras.maxOnibus;
  const fimTrilho = janela.inicio + regras.janelaTrilhoMin * MINUTO;
  const trilhoDisponivel =
    !janela.trilho && agora < fimTrilho && janela.onibus <= regras.maxOnibusIntegracao;
  return {
    expiraEm: janela.inicio + regras.janelaMin * MINUTO,
    onibusUsados: janela.onibus,
    onibusRestantes: Math.max(0, limiteOnibus - janela.onibus),
    trilhoUsado: janela.trilho,
    trilhoDisponivelAte: trilhoDisponivel ? fimTrilho : null,
  };
}

/** Quantas viagens de ônibus com tarifa cheia o saldo paga. */
export function viagensPossiveis(saldo, categoria = 'comum', tarifas = TARIFAS_PADRAO) {
  const tarifa = valorComCategoria(tarifas.onibus, categoria);
  if (tarifa <= 0 || saldo <= 0) return 0;
  return Math.floor(saldo / tarifa);
}
