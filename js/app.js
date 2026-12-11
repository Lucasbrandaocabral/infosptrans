import { carregar, configPadrao, deBackup, paraBackup, salvar } from './armazenamento.js';
import * as bilhete from './bilhete.js';
import { centavosParaCampo, formatarReais, lerReais } from './dinheiro.js';
import { CATEGORIAS, MODOS, descreverJanela, viagensPossiveis } from './tarifas.js';

let estado = carregar();
let abaAtual = 'inicio';

// Verdadeiro quando o app roda instalado pelo APK do Android.
const ehAppNativo = Boolean(window.Capacitor?.isNativePlatform?.());

const conteudo = document.getElementById('conteudo');
const abas = document.querySelector('.abas');
const dialogo = document.getElementById('dialogo');
const aviso = document.getElementById('aviso');

const ICONES = {
  onibus:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="3" width="15" height="14.5" rx="3"/><path d="M4.5 11h15M8 20.5v-3M16 20.5v-3M8.5 14.2h.01M15.5 14.2h.01M9 6.5h6"/></svg>',
  trilho:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="3" width="12" height="14" rx="3.5"/><path d="M6 10.5h12M9.5 13.8h.01M14.5 13.8h.01M9 17l-2.5 4M15 17l2.5 4M7.8 19.5h8.4"/></svg>',
  recarga: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  ajuste:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/></svg>',
};

const TITULOS_MOVIMENTO = {
  onibus: 'Ônibus',
  trilho: 'Metrô / Trem',
  recarga: 'Recarga',
  ajuste: 'Correção de saldo',
};

const DETALHES_COBRANCA = {
  cheia: 'Tarifa cheia',
  'integracao-gratis': 'Integração, sem custo',
  'integracao-complemento': 'Complemento da integração',
};

const ROTULOS_TARIFA = {
  onibus: 'Ônibus',
  trilho: 'Metrô / Trem',
  integracao: 'Integração ônibus + metrô/trem',
};

const ROTULOS_REGRA = {
  janelaMin: ['Duração da integração', 'minutos'],
  janelaTrilhoMin: ['Prazo para entrar no metrô/trem', 'minutos'],
  maxOnibus: ['Ônibus por integração (só ônibus)', 'ônibus'],
  maxOnibusIntegracao: ['Ônibus por integração (com metrô/trem)', 'ônibus'],
};

// ---------- utilidades ----------

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const hora = (ms) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function rotuloDia(ms) {
  const inicioDoDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((inicioDoDia(new Date()) - inicioDoDia(new Date(ms))) / 86_400_000);
  if (dias === 0) return 'Hoje';
  if (dias === 1) return 'Ontem';
  return new Date(ms).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function cartaoAtivo() {
  return estado.cartoes.find((c) => c.id === estado.cartaoAtivoId) ?? estado.cartoes[0] ?? null;
}

function movimentosDo(cartao) {
  return estado.movimentos.filter((m) => m.cartaoId === cartao.id);
}

function persistir() {
  try {
    salvar(estado);
    return true;
  } catch {
    avisar('Não foi possível salvar no celular. Verifique se há espaço livre ou se está em aba anônima.');
    return false;
  }
}

let temporizadorAviso;
function avisar(mensagem, desfazerId = null) {
  aviso.innerHTML = `<span>${esc(mensagem)}</span>${
    desfazerId ? `<button type="button" class="link" data-acao="desfazer" data-id="${esc(desfazerId)}">Desfazer</button>` : ''
  }`;
  aviso.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => (aviso.hidden = true), 6000);
}

// ---------- telas ----------

function camposCartao(cartao = null, { comSaldo = true } = {}) {
  const categoria = cartao?.categoria ?? 'comum';
  return `
    <label class="campo">
      <span>Apelido do cartão</span>
      <input name="nome" maxlength="40" autocomplete="off" placeholder="Ex.: Trabalho" value="${esc(cartao?.nome ?? '')}">
    </label>
    <label class="campo">
      <span>Número do cartão <em>(opcional)</em></span>
      <input name="numero" inputmode="numeric" maxlength="20" autocomplete="off" placeholder="Só para você identificar" value="${esc(cartao?.numero ?? '')}">
    </label>
    <fieldset class="campo">
      <legend>Tipo de Bilhete Único</legend>
      <div class="opcoes">
        ${Object.entries(CATEGORIAS)
          .map(
            ([valor, { nome }]) => `
          <label class="opcao">
            <input type="radio" name="categoria" value="${valor}" ${valor === categoria ? 'checked' : ''}>
            <span>${nome}</span>
          </label>`,
          )
          .join('')}
      </div>
    </fieldset>
    ${
      comSaldo
        ? `<label class="campo">
      <span>Saldo atual (R$)</span>
      <input name="saldo" inputmode="decimal" autocomplete="off" placeholder="0,00" required>
      <small>Use o saldo que o validador mostrou na sua última viagem, ou o do comprovante de recarga.</small>
    </label>`
        : ''
    }
    <p class="erro" role="alert" hidden></p>`;
}

function telaBoasVindas() {
  return `
    <section class="boas-vindas">
      <div class="bv-icone">${ICONES.onibus}</div>
      <h2>Quanto tem no seu Bilhete Único?</h2>
      <p>Cadastre o cartão com o saldo atual. A cada viagem você toca num botão e o app desconta a passagem
        seguindo as regras de integração de São Paulo. Tudo fica guardado só no seu celular.</p>
      <form class="formulario painel" data-form="novo-cartao">
        ${camposCartao()}
        <button class="botao primario largo">Começar</button>
      </form>
      <p class="nota">O validador do ônibus, do metrô e do trem mostra o saldo do cartão sempre que você passa.
        Use esse valor como saldo inicial.</p>
    </section>`;
}

function seletorCartoes(ativo) {
  if (estado.cartoes.length < 2) return '';
  return `
    <div class="seletor" role="group" aria-label="Escolher cartão">
      ${estado.cartoes
        .map(
          (c) => `<button type="button" class="chip" data-acao="usar-cartao" data-id="${esc(c.id)}"
            aria-pressed="${c.id === ativo.id}">${esc(c.nome)}</button>`,
        )
        .join('')}
    </div>`;
}

function textoPrevia(cartao, modo, agora) {
  const p = bilhete.previaPassagem(estado, cartao.id, modo, agora);
  if (p.valor > cartao.saldo) return `${formatarReais(p.valor)} · saldo insuficiente`;
  if (p.valor === 0) return 'Grátis · integração';
  return p.tipo === 'cheia' ? formatarReais(p.valor) : `${formatarReais(p.valor)} · integração`;
}

function botaoViagem(cartao, modo, agora) {
  return `
    <button type="button" class="viagem viagem-${modo}" data-acao="viagem" data-modo="${modo}">
      <span class="viagem-icone">${ICONES[modo]}</span>
      <span class="viagem-nome">${MODOS[modo]}</span>
      <span class="viagem-preco" id="previa-${modo}">${textoPrevia(cartao, modo, agora)}</span>
    </button>`;
}

function blocoIntegracao(cartao, agora) {
  const d = descreverJanela(cartao.janela, agora, estado.config.regras);
  if (!d) return '';
  const detalhes = [
    d.onibusRestantes > 0 ? `${plural(d.onibusRestantes, 'ônibus restante', 'ônibus restantes')}` : 'limite de ônibus atingido',
  ];
  if (d.trilhoDisponivelAte) detalhes.push(`metrô/trem até ${hora(d.trilhoDisponivelAte)}`);
  else if (d.trilhoUsado) detalhes.push('metrô/trem já usado');
  return `
    <div class="integracao">
      <span class="integracao-ponto" aria-hidden="true"></span>
      <p><strong>Integração ativa até ${hora(d.expiraEm)}</strong><br>${detalhes.join(' · ')}</p>
    </div>`;
}

function textoValor(valor) {
  if (valor > 0) return `+ ${formatarReais(valor)}`;
  if (valor < 0) return `− ${formatarReais(-valor)}`;
  return formatarReais(0);
}

function itemMovimento(m, { podeDesfazer = false, comDia = false } = {}) {
  const detalhe = MODOS[m.tipo] ? DETALHES_COBRANCA[m.cobranca] : m.tipo === 'ajuste' ? 'Conferido no validador' : '';
  const quando = comDia ? `${rotuloDia(m.data)}, ${hora(m.data)}` : hora(m.data);
  const classe = m.valor > 0 ? 'credito' : m.valor < 0 ? 'debito' : '';
  return `
    <li class="mov">
      <span class="mov-icone mov-${m.tipo}">${ICONES[m.tipo]}</span>
      <span class="mov-texto">
        <span class="mov-titulo">${TITULOS_MOVIMENTO[m.tipo]}</span>
        <span class="mov-detalhe">${quando}${detalhe ? ` · ${detalhe}` : ''}</span>
      </span>
      <span class="mov-valores">
        <span class="mov-valor ${classe}">${textoValor(m.valor)}</span>
        <span class="mov-saldo">saldo ${formatarReais(m.saldoDepois)}</span>
      </span>
      ${podeDesfazer ? `<button type="button" class="link mov-desfazer" data-acao="desfazer" data-id="${esc(m.id)}">Desfazer</button>` : ''}
    </li>`;
}

function telaInicio() {
  const c = cartaoAtivo();
  const agora = Date.now();
  const viagens = viagensPossiveis(c.saldo, c.categoria, estado.config.tarifas);
  const recentes = movimentosDo(c).slice(-4).reverse();
  const saldoBaixo = viagens < estado.config.alertaViagens;

  return `
    ${seletorCartoes(c)}
    <section class="cartao-visual cat-${c.categoria}" aria-label="Cartão ${esc(c.nome)}">
      <div class="cv-topo">
        <span class="cv-nome">${esc(c.nome)}${
          c.numero ? `<span class="cv-numero" aria-label="final ${esc(c.numero.slice(-4))}">•••• ${esc(c.numero.slice(-4))}</span>` : ''
        }</span>
        <span class="cv-cat">${CATEGORIAS[c.categoria].nome}</span>
      </div>
      <p class="cv-rotulo">Saldo estimado</p>
      <p class="cv-saldo">${formatarReais(c.saldo)}</p>
      <p class="cv-sub">${viagens > 0 ? `Dá para ${plural(viagens, 'viagem', 'viagens')} de ônibus` : 'Não dá para uma viagem de ônibus'}</p>
    </section>

    ${saldoBaixo ? '<p class="alerta">Saldo baixo. Faça uma recarga antes da próxima viagem.</p>' : ''}

    <div id="integracao">${blocoIntegracao(c, agora)}</div>

    <p class="instrucao">Toque quando passar na catraca:</p>
    <div class="viagens">
      ${botaoViagem(c, 'onibus', agora)}
      ${botaoViagem(c, 'trilho', agora)}
    </div>

    <div class="acoes-saldo">
      <button type="button" class="botao" data-acao="recarga">${ICONES.recarga}<span>Recarga</span></button>
      <button type="button" class="botao" data-acao="corrigir">${ICONES.ajuste}<span>Corrigir saldo</span></button>
    </div>

    <section class="painel">
      <h2 class="painel-titulo">Últimos lançamentos</h2>
      ${
        recentes.length
          ? `<ul class="movimentos">${recentes.map((m, i) => itemMovimento(m, { podeDesfazer: i === 0, comDia: true })).join('')}</ul>
             <button type="button" class="link" data-acao="ir" data-aba="historico">Ver histórico completo</button>`
          : '<p class="vazio">Nenhum lançamento ainda.</p>'
      }
    </section>

    <p class="nota">Este é o saldo calculado pelo app. O saldo oficial fica no chip do cartão e aparece no visor
      do validador quando você passa. Se estiver diferente, toque em <strong>Corrigir saldo</strong>.</p>`;
}

function gastoEmDias(movimentos, dias) {
  const desde = Date.now() - dias * 86_400_000;
  return movimentos
    .filter((m) => MODOS[m.tipo] && m.data >= desde)
    .reduce((soma, m) => ({ valor: soma.valor - m.valor, viagens: soma.viagens + 1 }), { valor: 0, viagens: 0 });
}

function telaHistorico() {
  const c = cartaoAtivo();
  const movimentos = movimentosDo(c);
  const semana = gastoEmDias(movimentos, 7);
  const mes = gastoEmDias(movimentos, 30);

  const grupos = new Map();
  for (const m of [...movimentos].reverse()) {
    const dia = rotuloDia(m.data);
    if (!grupos.has(dia)) grupos.set(dia, []);
    grupos.get(dia).push(m);
  }
  const ultimoId = movimentos.at(-1)?.id;

  return `
    ${seletorCartoes(c)}
    <h2 class="titulo-secao">Histórico · ${esc(c.nome)}</h2>
    <div class="resumo">
      <div><span>Últimos 7 dias</span><strong>${formatarReais(semana.valor)}</strong><small>${plural(semana.viagens, 'embarque', 'embarques')}</small></div>
      <div><span>Últimos 30 dias</span><strong>${formatarReais(mes.valor)}</strong><small>${plural(mes.viagens, 'embarque', 'embarques')}</small></div>
    </div>
    ${
      grupos.size
        ? [...grupos]
            .map(
              ([dia, itens]) => `
        <section class="painel">
          <h3 class="painel-titulo">${esc(dia)}</h3>
          <ul class="movimentos">${itens.map((m) => itemMovimento(m, { podeDesfazer: m.id === ultimoId })).join('')}</ul>
        </section>`,
            )
            .join('')
        : '<p class="vazio painel">Nenhum lançamento ainda. Registre viagens e recargas na tela Início.</p>'
    }`;
}

function telaCartoes() {
  const ativo = cartaoAtivo();
  return `
    <h2 class="titulo-secao">Seus cartões</h2>
    <ul class="lista-cartoes">
      ${estado.cartoes
        .map((c) => {
          const emUso = c.id === ativo.id;
          return `
        <li class="item-cartao painel ${emUso ? 'em-uso' : ''}">
          <div class="item-topo">
            <div>
              <strong>${esc(c.nome)}</strong>
              <span>${CATEGORIAS[c.categoria].nome}${c.numero ? ` · final ${esc(c.numero.slice(-4))}` : ''}</span>
            </div>
            <span class="item-saldo">${formatarReais(c.saldo)}</span>
          </div>
          <div class="item-acoes">
            ${
              emUso
                ? '<span class="selo">Em uso</span>'
                : `<button type="button" class="botao pequeno" data-acao="usar-cartao" data-id="${esc(c.id)}">Usar este</button>`
            }
            <button type="button" class="botao pequeno" data-acao="editar-cartao" data-id="${esc(c.id)}">Editar</button>
            <button type="button" class="botao pequeno perigo" data-acao="remover-cartao" data-id="${esc(c.id)}">Excluir</button>
          </div>
        </li>`;
        })
        .join('')}
    </ul>
    <button type="button" class="botao primario largo" data-acao="novo-cartao">Adicionar cartão</button>`;
}

function telaAjustes() {
  const { tarifas, regras, alertaViagens } = estado.config;
  return `
    <h2 class="titulo-secao">Ajustes</h2>
    <form class="formulario painel" data-form="ajustes">
      <fieldset>
        <legend>Tarifas (R$)</legend>
        ${Object.entries(ROTULOS_TARIFA)
          .map(
            ([chave, rotulo]) => `
          <label class="campo campo-linha">
            <span>${rotulo}</span>
            <input name="${chave}" inputmode="decimal" autocomplete="off" required value="${centavosParaCampo(tarifas[chave])}">
          </label>`,
          )
          .join('')}
        <small>Valores em vigor desde 06/01/2026. Estudante paga metade automaticamente.</small>
      </fieldset>
      <fieldset>
        <legend>Regras de integração</legend>
        ${Object.entries(ROTULOS_REGRA)
          .map(
            ([chave, [rotulo, unidade]]) => `
          <label class="campo campo-linha">
            <span>${rotulo} <em>(${unidade})</em></span>
            <input name="${chave}" type="number" inputmode="numeric" min="1" step="1" required value="${regras[chave]}">
          </label>`,
          )
          .join('')}
      </fieldset>
      <label class="campo campo-linha">
        <span>Avisar saldo baixo quando der para menos de <em>(viagens de ônibus)</em></span>
        <input name="alertaViagens" type="number" inputmode="numeric" min="0" step="1" required value="${alertaViagens}">
      </label>
      <p class="erro" role="alert" hidden></p>
      <div class="linha-botoes">
        <button type="button" class="botao" data-acao="restaurar-padroes">Restaurar padrão</button>
        <button class="botao primario">Salvar</button>
      </div>
    </form>

    <section class="painel">
      <h3 class="painel-titulo">Cópia de segurança</h3>
      <p>Os dados ficam só neste celular. Salve uma cópia antes de trocar de aparelho ou limpar o navegador.</p>
      <div class="linha-botoes">
        <button type="button" class="botao" data-acao="exportar">Exportar</button>
        <button type="button" class="botao" data-acao="importar">Importar</button>
      </div>
    </section>

    <section class="painel texto">
      <h3 class="painel-titulo">Onde ver o saldo oficial</h3>
      <p>O Bilhete Único guarda o saldo no chip do cartão, protegido por chaves de segurança da SPTrans, e não há
        serviço público para consultar esse saldo pela internet. Por isso o app calcula o saldo a partir das suas
        viagens e recargas. Para conferir o valor oficial:</p>
      <ul>
        <li><strong>Validador</strong> do ônibus, metrô ou trem: o visor mostra o saldo quando você passa o cartão.</li>
        <li><strong>Terminais de autoatendimento</strong> e postos de atendimento do Bilhete Único.</li>
        <li><strong>Apps de recarga credenciados</strong> que leem o cartão por NFC, em celulares Android compatíveis.</li>
        <li><strong>Central 156</strong> da Prefeitura: <a href="tel:156">ligar para o 156</a>.</li>
        <li>Portal da SPTrans: <a href="https://www.sptrans.com.br/" target="_blank" rel="noopener">sptrans.com.br</a>.</li>
      </ul>
      <p>Depois de conferir, use <strong>Corrigir saldo</strong> na tela Início.</p>
    </section>

    <section class="painel texto">
      <h3 class="painel-titulo">Sobre</h3>
      <p>App independente, sem ligação com a SPTrans ou com a Prefeitura de São Paulo. Os valores são estimativas
        calculadas a partir do que você registra.</p>
    </section>`;
}

// ---------- desenho ----------

function chaveDoFoco() {
  const el = document.activeElement?.closest?.('[data-acao]');
  if (!el || !conteudo.contains(el)) return null;
  const { acao, modo = '', aba = '', id = '' } = el.dataset;
  return `[data-acao="${acao}"]${modo ? `[data-modo="${modo}"]` : ''}${aba ? `[data-aba="${aba}"]` : ''}${
    id ? `[data-id="${CSS.escape(id)}"]` : ''
  }`;
}

function render() {
  const foco = chaveDoFoco();
  const temCartao = estado.cartoes.length > 0;
  abas.hidden = !temCartao;

  if (!temCartao) {
    conteudo.innerHTML = telaBoasVindas();
  } else {
    const telas = { inicio: telaInicio, historico: telaHistorico, cartoes: telaCartoes, ajustes: telaAjustes };
    conteudo.innerHTML = (telas[abaAtual] ?? telaInicio)();
  }

  for (const botao of abas.querySelectorAll('.aba')) {
    if (botao.dataset.aba === abaAtual) botao.setAttribute('aria-current', 'page');
    else botao.removeAttribute('aria-current');
  }
  if (foco) conteudo.querySelector(foco)?.focus();
}

function atualizarPrevias() {
  const c = cartaoAtivo();
  if (!c || abaAtual !== 'inicio' || dialogo.open) return;
  const agora = Date.now();
  for (const modo of Object.keys(MODOS)) {
    const el = document.getElementById(`previa-${modo}`);
    if (el) el.textContent = textoPrevia(c, modo, agora);
  }
  const integracao = document.getElementById('integracao');
  if (integracao) integracao.innerHTML = blocoIntegracao(c, agora);
}

function irPara(aba) {
  abaAtual = aba;
  render();
  window.scrollTo({ top: 0 });
  conteudo.focus({ preventScroll: true });
}

// ---------- diálogos ----------

function abrirDialogo(nomeFormulario, titulo, corpo, textoConfirmar) {
  dialogo.innerHTML = `
    <form class="formulario" data-form="${nomeFormulario}">
      <h2 id="dialogo-titulo">${titulo}</h2>
      ${corpo}
      <div class="linha-botoes">
        <button type="button" class="botao" data-acao="fechar">Cancelar</button>
        <button class="botao primario">${textoConfirmar}</button>
      </div>
    </form>`;
  dialogo.showModal();
  const campo = dialogo.querySelector('input:not([type="radio"])');
  campo?.focus();
  campo?.select?.();
}

function abrirRecarga() {
  const c = cartaoAtivo();
  const atalhos = [2000, 5000, 10000, 20000];
  abrirDialogo(
    'recarga',
    'Recarga',
    `
    <p class="dialogo-sub">Quanto você colocou no cartão <strong>${esc(c.nome)}</strong>?</p>
    <label class="campo">
      <span>Valor (R$)</span>
      <input name="valor" inputmode="decimal" autocomplete="off" placeholder="0,00" required>
    </label>
    <div class="atalhos">
      ${atalhos
        .map((v) => `<button type="button" class="chip" data-acao="preencher" data-valor="${centavosParaCampo(v)}">R$ ${v / 100}</button>`)
        .join('')}
    </div>
    <p class="erro" role="alert" hidden></p>`,
    'Adicionar',
  );
}

function abrirCorrecao(modoPendente = null, falta = 0) {
  const c = cartaoAtivo();
  const explicacao = modoPendente
    ? `Pelas contas do app faltam <strong>${formatarReais(falta)}</strong> para esta passagem. Se o cartão passou,
       informe o saldo que apareceu no validador e a viagem será registrada.`
    : 'Digite o saldo que apareceu no visor do validador ou no comprovante de recarga.';
  abrirDialogo(
    'corrigir',
    'Corrigir saldo',
    `
    <p class="dialogo-sub">${explicacao}</p>
    <label class="campo">
      <span>Saldo real (R$)</span>
      <input name="saldo" inputmode="decimal" autocomplete="off" required value="${centavosParaCampo(c.saldo)}">
    </label>
    <input type="hidden" name="modo" value="${modoPendente ?? ''}">
    <p class="erro" role="alert" hidden></p>`,
    'Salvar',
  );
}

function abrirCartao(cartao = null) {
  abrirDialogo(
    cartao ? 'editar-cartao' : 'novo-cartao',
    cartao ? 'Editar cartão' : 'Novo cartão',
    `${cartao ? `<input type="hidden" name="id" value="${esc(cartao.id)}">` : ''}${camposCartao(cartao, { comSaldo: !cartao })}`,
    cartao ? 'Salvar' : 'Adicionar',
  );
}

function mostrarErro(form, mensagem) {
  const erro = form.querySelector('.erro');
  if (!erro) return avisar(mensagem);
  erro.textContent = mensagem;
  erro.hidden = false;
}

function lerValor(form, campo, { permitirZero = true } = {}) {
  const valor = lerReais(new FormData(form).get(campo));
  if (valor === null || valor < 0 || (!permitirZero && valor === 0)) {
    throw new Error(permitirZero ? 'Digite um valor válido, por exemplo 25,50.' : 'Digite um valor maior que zero, por exemplo 25,50.');
  }
  return valor;
}

// ---------- ações ----------

function registrarViagem(modo) {
  const c = cartaoAtivo();
  try {
    const m = bilhete.registrarViagem(estado, c.id, modo);
    persistir();
    navigator.vibrate?.(25);
    render();
    avisar(
      m.valor === 0 ? `${MODOS[modo]}: integração, nada descontado.` : `${MODOS[modo]}: ${formatarReais(-m.valor)} descontados.`,
      m.id,
    );
  } catch (erro) {
    if (!(erro instanceof bilhete.SaldoInsuficiente)) throw erro;
    abrirCorrecao(modo, erro.valor - erro.saldo);
  }
}

function desfazer(id) {
  try {
    const m = bilhete.desfazer(estado, id);
    persistir();
    render();
    avisar(`${TITULOS_MOVIMENTO[m.tipo]} desfeito.`);
  } catch (erro) {
    avisar(erro.message);
  }
}

// No app instalado pelo APK o navegador embutido não baixa arquivos,
// então a cópia é gravada e compartilhada pelos recursos nativos do Android.
async function exportarNoApp(nome, texto) {
  const { uri } = await window.Capacitor.nativePromise('Filesystem', 'writeFile', {
    path: nome,
    data: texto,
    directory: 'CACHE',
    encoding: 'utf8',
  });
  try {
    await window.Capacitor.nativePromise('Share', 'share', {
      title: 'Cópia do Meu Bilhete',
      dialogTitle: 'Salvar cópia do Meu Bilhete',
      files: [uri],
    });
  } catch (erro) {
    if (/cancel/i.test(erro?.message ?? '')) return;
    throw erro;
  }
}

async function exportar() {
  const nome = `meu-bilhete-${new Date().toISOString().slice(0, 10)}.json`;
  if (ehAppNativo) {
    try {
      await exportarNoApp(nome, paraBackup(estado));
    } catch (erro) {
      avisar(`Não foi possível exportar a cópia: ${erro?.message ?? erro}`);
    }
    return;
  }
  const arquivo = new File([paraBackup(estado)], nome, { type: 'application/json' });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: 'Cópia do Meu Bilhete' });
      return;
    } catch (erro) {
      if (erro.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(arquivo);
  const link = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importar() {
  const entrada = Object.assign(document.createElement('input'), { type: 'file' });
  if (!ehAppNativo) entrada.accept = 'application/json,.json';
  entrada.addEventListener('change', async () => {
    const arquivo = entrada.files?.[0];
    if (!arquivo) return;
    try {
      const novo = deBackup(await arquivo.text());
      const n = novo.cartoes.length;
      if (!confirm(`Substituir os dados deste celular pelos da cópia (${plural(n, 'cartão', 'cartões')})?`)) return;
      estado = novo;
      persistir();
      abaAtual = 'inicio';
      render();
      avisar('Cópia restaurada.');
    } catch (erro) {
      avisar(erro.message);
    }
  });
  entrada.click();
}

const acoes = {
  ir: (el) => irPara(el.dataset.aba),
  viagem: (el) => registrarViagem(el.dataset.modo),
  recarga: () => abrirRecarga(),
  corrigir: () => abrirCorrecao(),
  desfazer: (el) => {
    aviso.hidden = true;
    desfazer(el.dataset.id);
  },
  fechar: () => dialogo.close(),
  preencher: (el) => {
    const campo = el.closest('form').querySelector('input[name="valor"]');
    campo.value = el.dataset.valor;
    campo.focus();
  },
  'usar-cartao': (el) => {
    estado.cartaoAtivoId = el.dataset.id;
    persistir();
    render();
  },
  'novo-cartao': () => abrirCartao(),
  'editar-cartao': (el) => abrirCartao(bilhete.buscarCartao(estado, el.dataset.id)),
  'remover-cartao': (el) => {
    const c = bilhete.buscarCartao(estado, el.dataset.id);
    if (!confirm(`Excluir o cartão "${c.nome}" e todo o histórico dele?`)) return;
    bilhete.removerCartao(estado, c.id);
    persistir();
    if (!estado.cartoes.length) abaAtual = 'inicio';
    render();
    avisar('Cartão excluído.');
  },
  'restaurar-padroes': () => {
    if (!confirm('Voltar tarifas, regras e aviso de saldo para os valores padrão?')) return;
    estado.config = configPadrao();
    persistir();
    render();
    avisar('Valores padrão restaurados.');
  },
  exportar: () => exportar(),
  importar: () => importar(),
};

const formularios = {
  'novo-cartao': (form) => {
    const dados = new FormData(form);
    bilhete.adicionarCartao(estado, {
      nome: dados.get('nome'),
      numero: dados.get('numero'),
      categoria: dados.get('categoria'),
      saldo: lerValor(form, 'saldo'),
    });
    persistir();
    abaAtual = 'inicio';
    return 'Cartão cadastrado.';
  },
  'editar-cartao': (form) => {
    const dados = new FormData(form);
    bilhete.editarCartao(estado, dados.get('id'), {
      nome: dados.get('nome'),
      numero: dados.get('numero'),
      categoria: dados.get('categoria'),
    });
    persistir();
    return 'Cartão atualizado.';
  },
  recarga: (form) => {
    const valor = lerValor(form, 'valor', { permitirZero: false });
    const m = bilhete.recarregar(estado, cartaoAtivo().id, valor);
    persistir();
    return [`Recarga de ${formatarReais(valor)} adicionada.`, m.id];
  },
  corrigir: (form) => {
    const c = cartaoAtivo();
    const modo = new FormData(form).get('modo');
    const m = bilhete.corrigirSaldo(estado, c.id, lerValor(form, 'saldo'));
    if (modo) {
      // Veio de uma viagem recusada por falta de saldo: tenta registrar de novo.
      try {
        const viagem = bilhete.registrarViagem(estado, c.id, modo);
        persistir();
        return ['Saldo corrigido e viagem registrada.', viagem.id];
      } catch (erro) {
        if (!(erro instanceof bilhete.SaldoInsuficiente)) throw erro;
        persistir();
        return 'Saldo corrigido, mas ainda não cobre a passagem. Faça uma recarga.';
      }
    }
    persistir();
    return m ? ['Saldo corrigido.', m.id] : 'O saldo já estava certo.';
  },
  ajustes: (form) => {
    const dados = new FormData(form);
    const tarifas = {};
    for (const [chave, rotulo] of Object.entries(ROTULOS_TARIFA)) {
      const valor = lerReais(dados.get(chave));
      if (valor === null || valor <= 0) throw new Error(`Tarifa inválida: ${rotulo}.`);
      tarifas[chave] = valor;
    }
    const regras = {};
    for (const [chave, [rotulo]] of Object.entries(ROTULOS_REGRA)) {
      const valor = Number(dados.get(chave));
      if (!Number.isInteger(valor) || valor <= 0) throw new Error(`Valor inválido: ${rotulo}.`);
      regras[chave] = valor;
    }
    const alertaViagens = Number(dados.get('alertaViagens'));
    if (!Number.isInteger(alertaViagens) || alertaViagens < 0) throw new Error('Valor inválido: aviso de saldo baixo.');
    estado.config = { tarifas, regras, alertaViagens };
    persistir();
    return 'Ajustes salvos.';
  },
};

document.addEventListener('click', (evento) => {
  const alvo = evento.target.closest('[data-acao]');
  if (alvo) acoes[alvo.dataset.acao]?.(alvo, evento);
});

document.addEventListener('submit', (evento) => {
  const form = evento.target.closest('form[data-form]');
  if (!form || !formularios[form.dataset.form]) return;
  evento.preventDefault();
  try {
    const resultado = formularios[form.dataset.form](form);
    const [mensagem, desfazerId] = Array.isArray(resultado) ? resultado : [resultado, null];
    if (dialogo.open) dialogo.close();
    render();
    avisar(mensagem, desfazerId);
  } catch (erro) {
    mostrarErro(form, erro.message);
  }
});

// Toque fora do diálogo fecha.
dialogo.addEventListener('click', (evento) => {
  if (evento.target === dialogo) dialogo.close();
});

// Mantém preços e prazo da integração em dia enquanto o app está aberto.
setInterval(atualizarPrevias, 30_000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  // Outra aba pode ter mudado os dados.
  estado = carregar();
  if (!dialogo.open) render();
});

// No APK os arquivos já estão no aparelho; o service worker só serve à versão web.
if (!ehAppNativo && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

render();
