// Preserva todos os vínculos sem criar cópias da atividade.
function clientesDoItem(item) {
  const nomes = Array.isArray(item?.clientes) ? item.clientes : [item?.cliente];
  return [...new Set(nomes.filter(Boolean).map(n => normalizarCliente(String(n))))];
}
// Cliente ativo, regra única (auditoria 09/11, A1): o servidor manda `ativo_de_verdade` (ativo e não marcado "não é
// cliente"). Sem o campo (cache antigo), a mesma conta pelos dois campos. Cadastro de demanda e agenda não usam esta
// regra: a Vybe e os freelas não são clientes, mas têm peças.
function clienteAtivo(c) {
  if (!c) return false;
  if (typeof c.ativo_de_verdade === 'boolean') return c.ativo_de_verdade;
  return c.ativo !== false && !c.nao_e_cliente && !/inativ/i.test(String(c.status || ''));
}
// Status da captação (Paulo, 19/11/2026: "juntou status e status de captação... são coisas diferentes"): a captação
// tem etiqueta própria e com o nome, separada da pílula do status. Sem captação (vazio ou travessão), nada aparece.
function capRotuloHtml(d) {
  const v = String(d?.captacao || '').trim();
  if (!v || /^[—–-]+$/.test(v)) return '';
  const e = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  return `<span class="cap-rotulo" title="Status da captação: ${e(v)}"><i>Captação</i> ${e(v)}</span>`;
}
function itemTemCliente(item, nome) { return clientesDoItem(item).includes(normalizarCliente(nome)); }

function carteiraDoCliente(nome) {
  const chave = valor => normalizarCliente(String(valor || '')).normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const key = chave(nome);
  // Só o nome canônico exato participa: aproximações não podem transferir carteira.
  const cadastro = typeof CADASTRO_CLIENTES === 'undefined' ? null : CADASTRO_CLIENTES.find(c => chave(c.nome) === key);
  const definido = String(cadastro?.responsavel || '').trim();
  if (definido === 'Sem responsável geral') return '';
  if (definido === 'Vinícius') return 'vinicius';
  if (definido === 'Ewerton') return 'ewerton';
  // Valores legados são preservados; a divisão aprovada vale até edição explícita.
  const carteira = Object.keys(CARTEIRAS_CLIENTES).find(id => CARTEIRAS_CLIENTES[id].some(n => chave(n) === key));
  return carteira || '';
}
function descricaoCarteiraCliente(nome) {
  const carteira = carteiraDoCliente(nome);
  const responsavel = carteira === 'vinicius' ? 'Vinícius' : carteira === 'ewerton' ? 'Ewerton' : '';
  const site = normalizarCliente(String(nome || '')).toUpperCase() === 'VOA' ? ' · Site: Ewerton' : '';
  return responsavel ? `Responsável geral: ${responsavel}${site}` : `Responsável geral não definido${site}`;
}
function tagClienteHtml(nome, { dentroDeBotao = false } = {}) {
  const carteira = carteiraDoCliente(nome);
  const descricao = descricaoCarteiraCliente(nome);
  return `<span class="cliente-carteira" data-carteira="${carteira}" title="${safeText(descricao)}" aria-label="${safeText(nome)} — ${safeText(descricao)}"${dentroDeBotao ? '' : ' tabindex="0"'}>${safeText(nome)}</span>`;
}

// O nome do cliente em qualquer lista, cartão ou linha: sempre com a cor da carteira (Paulo, 08/11/2026: "aparece o nome do
// cliente sem a cor dele pra eu saber o head"). Sem foco próprio, porque quase sempre está dentro de um botão.
// O status de uma peça em qualquer lista: a pílula do painel, na cor do quadro (Paulo, 08/11/2026: "tem lugar que aparece o
// status sem a cor do status"). pillHtml (vybe-gestor.js) usa status_color e, sem ela, a cor do catálogo pelo nome.
function statusCor(d) {
  const s = String(d?.status || "Sem status");
  return typeof pillHtml === "function" ? pillHtml(s, d?.status_color || "", d?.status_border || "") : safeText(s);
}
function cliCor(nome) { return nome ? tagClienteHtml(String(nome), { dentroDeBotao: true }) : ""; }
// Prazo (entrega interna da equipe) e veiculação (dia em que vai ao ar) sempre com o nome, nunca uma data solta
// (Paulo, 09/11/2026: "essa data que tá aparecendo aí é veiculação ou prazo?"). Datas sem hora, sem fuso.
function pecaDatasHtml(d) {
  const dm = (v) => { const s = String(v || "").slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : ""; };
  const prazo = dm(d?.prazo_iso ?? d?.prazo), ar = dm(d?.veiculacao_iso ?? d?.veiculacao);
  return (prazo ? `<span class="peca-data"><i>Prazo</i> ${prazo}</span>` : "") + (ar ? `<span class="peca-data"><i>Veic.</i> ${ar}</span>` : "");
}
// Linha de peça nas listas curtas (espiar, Gestão): cliente com a cor da carteira, status com a cor do quadro e quem faz.
function pecaMetaHtml(d) {
  return [d?.cliente ? cliCor(d.cliente) : "", d?.status ? statusCor(d) : "", d?.responsavel ? `<span class="peca-quem">${safeText(String(d.responsavel))}</span>` : ""].filter(Boolean).join("");
}

function atualizarCoresDasCarteiras() {
  document.querySelectorAll('.cliente-carteira, .manager-calendar-client[data-carteira]').forEach(el => {
    const nome = el.dataset.cliente || el.querySelector('b')?.textContent || el.textContent;
    el.dataset.carteira = carteiraDoCliente(nome);
    el.title = descricaoCarteiraCliente(nome);
    if (el.classList.contains('cliente-carteira')) el.setAttribute('aria-label', `${nome} — ${el.title}`);
  });
}

// Um recorte compartilhado entre conteúdos, demandas e calendário.
// Uma atividade de duas carteiras aparece em ambas, sempre uma única vez.
let filtroCarteira = 'all';
function itemNaCarteira(item) {
  return filtroCarteira === 'all' || clientesDoItem(item).some(nome => carteiraDoCliente(nome) === filtroCarteira);
}
const ROTULO_CARTEIRA = { all: 'Todos', vinicius: 'Vinícius', ewerton: 'Ewerton' };
function pintarFiltroCarteira() {
  document.querySelectorAll('[data-filtro-carteira]').forEach(campo => {
    // O chip "Pessoa" do Painel de trabalho (quadro 01): o nome escolhido no chip e a opção marcada no menu.
    const rotulo = campo.querySelector?.('[data-filtro-carteira-rotulo]');
    if (!rotulo) campo.value = filtroCarteira;
    campo.dataset.carteira = filtroCarteira;
    if (rotulo) { rotulo.textContent = ROTULO_CARTEIRA[filtroCarteira] || 'Todos'; rotulo.parentElement?.classList.toggle('tem-escolha', filtroCarteira !== 'all'); }
    campo.querySelectorAll?.('[data-carteira-opcao]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.carteiraOpcao === filtroCarteira)));
  });
}
function atualizarVisoesDaCarteira() {
  pintarFiltroCarteira();
  if (activeBoard === 'demandas') { renderDemandas(); return; }
  renderCompactSummary();
  for (let n = 1; n <= (META.weeks?.length || 4); n++) renderWeek(n, currentFilter, currentDayFilter);
  renderOperationalTools();
  renderManagerCalendar();
  renderManagerIntelligence();
  updateClearFiltersState();
}
function definirFiltroCarteira(valor) {
  if (!['all', 'vinicius', 'ewerton'].includes(valor)) return;
  filtroCarteira = valor;
  atualizarVisoesDaCarteira();
  // A leitura existente traz escolhas explícitas do cadastro, inclusive alterações recentes.
  void ensureClientMasterSources();
}

// QUANDO FOI, NO RELÓGIO DE IRECÊ.
//
// O banco guarda em UTC e a Vybe trabalha em Irecê. Cortar a letra T do texto
// mostrava a hora de Londres com cara de hora daqui — três horas de diferença
// numa frase cujo trabalho é dizer quando a pessoa mexeu na peça.
//
// Morava na tela de Automações; veio para o núcleo quando o histórico da gaveta
// precisou da mesma resposta, para não nascer uma segunda versão. O ano só
// aparece quando não é o ano de agora — "18/08 às 06:14", mas "18/08/2025 às
// 06:14" —, e 'agora' entra por parâmetro para o teste não mudar de resposta
// quando o calendário virar.
function quandoNaBahia(em, agora = Date.now()) {
  const d = em ? new Date(em) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  const fuso = 'America/Bahia';
  const ano = (x) => new Date(x).toLocaleDateString('pt-BR', { timeZone: fuso, year: 'numeric' });
  const mesmoAno = ano(d) === ano(agora);
  const dia = d.toLocaleDateString('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit', ...(mesmoAno ? {} : { year: 'numeric' }) });
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: fuso, hour: '2-digit', minute: '2-digit' });
  return `${dia} às ${hora}`;
}

// QUEM CADASTROU E QUANDO. Uma leitura só para tabela, cartão e ficha. Peça que
// veio do Monday não tem autor gravado — e o Monday está desligado, então não há
// de onde buscar: ela diz que foi importada, e a data é a do dia da importação.
function cadastroDaPeca({ id = '', criado_em = '', cadastrado_por = '', importada } = {}) {
  const veioDoMonday = importada ?? !String(id).startsWith('vybe:');
  const iso = String(criado_em || '');
  // A leitura do quadro manda 'YYYY-MM-DDTHH:MM' já na hora da Bahia; a ficha
  // manda o carimbo do banco, com fuso.
  const local = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(iso);
  const quando = !iso ? '' : local
    ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)} ${iso.slice(11, 16)}`
    : (() => {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      const fuso = { timeZone: 'America/Bahia' };
      return `${d.toLocaleDateString('pt-BR', { ...fuso, day: '2-digit', month: '2-digit', year: 'numeric' })} ${
        d.toLocaleTimeString('pt-BR', { ...fuso, hour: '2-digit', minute: '2-digit' })}`;
    })();
  return {
    quem: cadastrado_por || (veioDoMonday ? 'Importado do Monday' : 'Sem registro'),
    quando: quando || '—',
    // Para ordenar: o texto local já ordena; o carimbo com fuso também.
    ordem: iso,
  };
}

// vybe-core.js — núcleo: toast, GraphQL, carregamento, semanas e parsing de itens
// Extraído do <script> inline do index.html; carregado em ordem, escopo global preservado.
// ─── Modo de data (Veiculação / Prazo) ───────────────────────────────────────
// Retorna o campo ISO correto de um item conforme o modo ativo
function getDateIso(d) { return dateMode === 'prazo' ? (d.prazo_iso || '') : d.veiculacao_iso; }
function getDateFmt(d) { return dateMode === 'prazo' ? (d.prazo || '—') : d.veiculacao; }

function setDateMode(mode, btn) {
  if (dateMode === mode) return;
  dateMode = mode;
  // Atualizar visual dos botões
  document.querySelectorAll('.date-mode-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  // A referência muda: o dia anteriormente selecionado pode não existir no novo calendário.
  // Mantemos os demais filtros ativos, inclusive a seleção acumulada da equipe.
  currentDayFilter = '';
  recalcSemanas();
  populateDaySelect();
  const weeksCount = META.weeks ? META.weeks.length : 4;
  for (let s = 1; s <= weeksCount; s++) renderWeek(s, currentFilter, currentDayFilter);
  renderOperationalTools();
  renderManagerCalendar();
  renderManagerIntelligence();
  updateClearFiltersState();
}

// Recalcula o campo `semana` de cada item com base no dateMode atual
function recalcSemanas() {
  const weeks = META.weeks || [];
  [DADOS, DADOS_ALL].forEach(list => (list || []).forEach(d => {
    const iso = getDateIso(d);
    d.semana = null;
    for (let i = 0; i < weeks.length; i++) {
      if (iso && iso >= weeks[i].startIso && iso <= weeks[i].endIso) {
        d.semana = i + 1;
        break;
      }
    }
  }));
}

// ─── Toast ────────────────────────────────────────────────────────────────────
// Um aviso so, e cada chamada agendava o proprio sumico sem cancelar o
// anterior. Dois avisos seguidos e o relogio do PRIMEIRO apagava o SEGUNDO no
// meio — foi assim que a mensagem de "a referencia nao subiu" desapareceu atras
// do "✓ conteudo criado", e e o que impedia um aviso de progresso de ficar de
// pe enquanto o lote roda.
let TEMPO_DO_AVISO = null;
function showToast(msg, type='info', duration=3000) {
  // No mundo o aviso curto é um só (quadro 45): mesmo lugar (canto de cima, com os do WhatsApp) e mesmo desenho.
  if (avisoCurtoNoMundo(msg, { erro: type === 'err' || type === 'error', tempo: Math.max(duration, 4000) })) return;
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `show ${type}`;
  if (TEMPO_DO_AVISO) clearTimeout(TEMPO_DO_AVISO);
  TEMPO_DO_AVISO = setTimeout(() => { t.className = ''; TEMPO_DO_AVISO = null; }, duration);
}

// ─── Aviso curto do mundo (fase 3d, quadro 45 do moodboard) ───────────────────
// Um desenho só para os avisos que chegam (menção, mensagem do WhatsApp, aviso do sino): ícone neutro, o título
// inteiro, a frase e até duas ações. Sem faixa colorida na borda; cor só para erro. Empilham no canto de cima à direita,
// na caixa #vv-wa-avisos (decisão do Paulo de 09/11/2026), no máximo três. Fora do mundo não aparece (devolve null) e
// quem chamou segue com o aviso antigo. Parar o mouse em cima, ou chegar nele pelo teclado, segura o aviso na tela; o
// foco posto pelo código depois de um clique (o da Música) não segura: o aviso some sozinho no tempo dele.
const AVISO_CURTO_ICONES = {
  mencao: '<circle cx="12" cy="12" r="3.5"/><path d="M15.5 12v1.5a2.5 2.5 0 0 0 5 0V12a8.5 8.5 0 1 0-3.4 6.8"/>',
  conversa: '<path d="M4 5h16v11H8l-4 4z"/>',
  sino: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  musica: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  erro: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
};
// Aviso de uma frase só (toast antigo, aviso do Escritório) vira o aviso curto no mundo; fora dele devolve false.
function avisoCurtoNoMundo(texto, { erro = false, tempo = 6000, icone = 'info', acoes = [] } = {}) {
  if (typeof document === 'undefined' || !document.body?.classList?.contains('mundo') || !texto) return false;
  return Boolean(mostrarAvisoCurto({ chave: 'curto:' + String(texto).slice(0, 80), icone, titulo: String(texto), erro, tempo, acoes }));
}
// Padrão v2: aviso em pílula preta com "Desfazer", embaixo e no meio (desenho em vybe-mundo.css, #v2-desfazer).
// Um por vez: o novo toma o lugar do anterior. Some sozinho; Desfazer chama a função recebida uma única vez.
function mostrarDesfazer(texto, desfazer, tempo = 6000) {
  if (typeof document === 'undefined' || typeof desfazer !== 'function') return false;
  let el = document.getElementById('v2-desfazer');
  if (!el) { el = document.createElement('div'); el.id = 'v2-desfazer'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.append(el); }
  clearTimeout(mostrarDesfazer.relogio);
  const frase = document.createElement('span'); frase.textContent = String(texto || '');
  const botao = document.createElement('button'); botao.type = 'button'; botao.textContent = 'Desfazer';
  botao.onclick = () => { clearTimeout(mostrarDesfazer.relogio); el.hidden = true; try { desfazer(); } catch (e) { console.warn('[desfazer]', e); } };
  el.replaceChildren(frase, botao);
  el.hidden = true; void el.offsetWidth; el.hidden = false;
  mostrarDesfazer.relogio = setTimeout(() => { el.hidden = true; }, tempo);
  return true;
}
function mostrarAvisoCurto({ chave = '', icone = 'info', titulo = '', frase = '', acoes = [], erro = false, tempo = 7000 } = {}) {
  if (typeof document === 'undefined' || !document.body?.classList?.contains('mundo') || !titulo) return null;
  let caixa = document.getElementById('vv-wa-avisos');
  if (!caixa) {
    caixa = document.createElement('div'); caixa.id = 'vv-wa-avisos'; caixa.setAttribute('aria-live', 'polite'); document.body.append(caixa);
    // Na pílula da barra do topo (celular), tocar ou Enter abre o aviso inteiro.
    caixa.addEventListener('click', (e) => { if (!e.target.closest('button')) abrirPilulaDoAviso(caixa); });
    caixa.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button') && caixa.classList.contains('pilula') && !caixa.classList.contains('aberto')) { e.preventDefault(); abrirPilulaDoAviso(caixa); } });
  }
  if (chave) caixa.querySelectorAll('.vv-aviso-curto').forEach((x) => { if (x.dataset.chave === chave) x.remove(); });
  // O sino mostra o último aviso quando não há nada novo (quadro 41).
  globalThis.ULTIMO_AVISO_CURTO = { titulo: String(titulo), frase: String(frase || ''), em: new Date().toISOString() };
  const el = document.createElement('div');
  el.className = 'vv-aviso-curto' + (erro ? ' erro' : '');
  el.setAttribute('role', erro ? 'alert' : 'status');
  if (chave) el.dataset.chave = chave;
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const lista = (Array.isArray(acoes) ? acoes : []).filter((a) => a && a.rotulo && typeof a.fazer === 'function').slice(0, 2);
  el.innerHTML = `<span class="vv-aviso-curto-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16">${AVISO_CURTO_ICONES[erro ? 'erro' : icone] || AVISO_CURTO_ICONES.info}</svg></span>
    <div class="vv-aviso-curto-txt" title="${esc(frase ? `${titulo} · ${frase}` : titulo)}"><b>${esc(titulo)}</b>${frase ? `<small>${esc(frase)}</small>` : ''}${lista.length ? `<div class="vv-aviso-curto-acoes">${lista.map((a, i) => `<button type="button" class="${a.principal ? 'vc-acao' : 'vc-sec'}" data-aviso-curto="${i}">${esc(a.rotulo)}</button>`).join('')}</div>` : ''}</div>
    <button type="button" class="vc-ico vv-aviso-curto-x" aria-label="Fechar o aviso" title="Fechar"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
  el.vvDados = { chave, icone: erro ? 'erro' : icone, titulo: String(titulo), frase: String(frase || ''), erro, acoes: lista, em: new Date().toISOString() };
  let relogio = null;
  const sair = () => { clearTimeout(relogio); const ultimaAberta = Boolean(caixa.classList?.contains?.('aberto')) && caixa.children.length < 2; el.remove(); if (ultimaAberta) caixa.vvFecharPilula?.(); ajustarAvisosCurtos(); };
  const contar = () => { clearTimeout(relogio); if (tempo > 0) relogio = setTimeout(sair, tempo); };
  // No celular, o aviso que espera a vez na pilha (ajustarAvisosCurtos) não gasta o tempo dele escondido.
  el.vvPausar = () => clearTimeout(relogio);
  el.vvContar = contar;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    sair();
    if (b.dataset.avisoCurto != null) { try { lista[Number(b.dataset.avisoCurto)].fazer(); } catch { /* a ação falhou: o aviso já saiu */ } }
  });
  // Só o mouse que se mexe em cima segura o aviso: nascer debaixo de um ponteiro parado (ou do último toque) não conta.
  let comMouse = false;
  el.addEventListener('pointermove', (e) => { if (!comMouse && e.pointerType !== 'touch') { comMouse = true; clearTimeout(relogio); } });
  el.addEventListener('pointerleave', () => { comMouse = false; contar(); });
  // O foco do teclado segura o aviso, mas com teto: no máximo AVISO_CURTO_TETO_FOCO desde que ele apareceu (ou o tempo
  // dele, se for maior). Antes ficava enquanto o foco não saísse (medido: 13,5 s com o aviso da Música).
  const nasceu = Date.now(), teto = Math.max(tempo, AVISO_CURTO_TETO_FOCO);
  const restante = () => Math.max(0, nasceu + teto - Date.now());
  el.addEventListener('focusin', () => { if (AVISO_CURTO_PELO_TECLADO && tempo > 0 && !comMouse) { clearTimeout(relogio); relogio = setTimeout(sair, restante()); } });
  el.addEventListener('focusout', (e) => { if (el.contains(e.relatedTarget) || comMouse || !(tempo > 0)) return; clearTimeout(relogio); relogio = setTimeout(sair, Math.min(tempo, restante())); });
  el.vvNovo = true;
  caixa.append(el);
  guardarAvisoCurto(el.vvDados, true);
  while (caixa.children.length > 3) mandarAvisoAoSino(caixa.firstElementChild);
  contar();
  ajustarAvisosCurtos();
  if (!AVISO_CURTO_VIGIA) AVISO_CURTO_VIGIA = setInterval(vigiarAvisosCurtos, 500);
  return el;
}
// De onde veio o último gesto: só o foco que chega pelo teclado segura o aviso na tela, e por no máximo ~8 s.
let AVISO_CURTO_PELO_TECLADO = false;
let AVISO_CURTO_VIGIA = null;
const AVISO_CURTO_TETO_FOCO = 8000;
// Vigia leve (confere de diretor de arte, 19/11/2026: "a 2ª abertura é mais lenta que a 1ª"). Com um aviso na tela, o
// vigia de 500 ms refazia a conta inteira a cada vez: media todos os botões da página (getBoundingClientRect e até três
// elementsFromPoint por botão), apagava e regravava o lugar da caixa. Com a página cheia (os módulos já abertos ficam
// montados), cada volta virava uma tarefa longa, e as regravações (style e class da caixa, ~30 por segundo) não
// deixavam a tela assentar: Minhas tarefas, Agenda, Clientes e Produtividade passavam de 1 s para 6 a 10 s na segunda
// abertura. Agora o vigia só refaz a conta quando algo mudou: tamanho da janela, classes do body (troca de tela), a
// própria caixa, quantos controles há na página, ou um gesto há menos de 2 s (clique, tecla, rolagem). Quem chama
// ajustarAvisosCurtos direto (aviso novo, aviso que sai, pílula que fecha) continua refazendo na hora.
// Gesto (frente portras, 28/11/2026): depois de qualquer clique, rolagem ou tecla, o vigia refazia a conta inteira em
// toda volta por 2 s (quatro contas seguidas com a página cheia). Agora o gesto pede UMA conta, quando assenta
// (AVISO_CURTO_ASSENTA sem gesto novo): rolando sem parar, espera parar; parou, mede uma vez. A marca também ficou barata:
// contava os controles da página com o seletor inteiro a cada 500 ms; agora conta os elementos numa lista viva.
let AVISO_CURTO_MARCA = '';
const AVISO_CURTO_ASSENTA = 400;
let AVISO_CURTO_GESTO = 0;
let AVISO_CURTO_GESTO_MEDIDO = 0;
let AVISO_CURTO_TODOS = null;
function marcaDosAvisosCurtos() {
  const caixa = document.getElementById('vv-wa-avisos');
  if (!caixa) return '';
  const filhos = [...caixa.children].map((x) => (x.hidden ? 0 : 1)).join('');
  return [window.innerWidth, window.innerHeight, document.body?.className, caixa.className, caixa.getAttribute('style') || '', filhos,
    (AVISO_CURTO_TODOS ||= document.getElementsByTagName('*')).length].join('|');
}
function vigiarAvisosCurtos() {
  const caixa = document.getElementById('vv-wa-avisos');
  const marca = caixa && caixa.children.length ? marcaDosAvisosCurtos() : '';
  const gestoPendente = AVISO_CURTO_GESTO > AVISO_CURTO_GESTO_MEDIDO, assentou = Date.now() - AVISO_CURTO_GESTO >= AVISO_CURTO_ASSENTA;
  if (marca && marca === AVISO_CURTO_MARCA && !(gestoPendente && assentou)) return;
  if (gestoPendente && assentou) AVISO_CURTO_GESTO_MEDIDO = AVISO_CURTO_GESTO;
  ajustarAvisosCurtos();
  AVISO_CURTO_MARCA = marcaDosAvisosCurtos();
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  const gesto = () => { AVISO_CURTO_GESTO = Date.now(); };
  document.addEventListener('keydown', () => { AVISO_CURTO_PELO_TECLADO = true; gesto(); }, true);
  document.addEventListener('pointerdown', () => { AVISO_CURTO_PELO_TECLADO = false; gesto(); }, true);
  document.addEventListener('scroll', gesto, { capture: true, passive: true });
  if (typeof window !== 'undefined') window.addEventListener?.('resize', gesto);
}
// O aviso nunca fica sobre um controle clicável: botão de janela, campo, botão da tela, dock lateral, barra de baixo
// (quadro 29, regra 6; re-auditorias de 10/11/2026). O lugar continua o canto de cima à direita (decisão do Paulo) e vale
// quando não há nada embaixo. Havendo, nesta ordem: (1) com um painel encostado à direita e vaga entre o dock e ele, fica
// ao lado do painel, na mesma altura; (2) vai para a vaga sem controle mais perto do canto; (3) sem vaga, encolhe (uma
// linha, mais estreito) e procura de novo, primeiro no alto e depois na tela toda; (4) só então fica onde cobre menos.
// No celular, com uma janela ou o Hoje aberto, ele encolhe e fica logo acima da barra de baixo, na largura da tela; não
// usa a faixa do título nem o meio da tela.
// Roda quando um aviso entra e enquanto houver aviso na tela (uma janela pode abrir depois dele).
const AVISO_CURTO_CONTROLES = 'button,a[href],input,select,textarea,summary,[role="button"],[role="tab"],[role="switch"],[onclick],[tabindex]:not([tabindex="-1"])';
// Faixas que são só controle: contam inteiras, com os vãos entre os botões.
const AVISO_CURTO_BARRAS = '.vv-trilho,.vv-dock-salas,.vv-canto-modulo';
function ajustarAvisosCurtos() {
  const caixa = document.getElementById('vv-wa-avisos');
  if (!caixa || !caixa.children.length) {
    if (caixa?.style) { caixa.style.right = ''; caixa.style.top = ''; caixa.style.width = ''; caixa.classList?.remove('compacto', 'minimo', 'pilula', 'aberto'); }
    avisoNaBarra(false);
    clearInterval(AVISO_CURTO_VIGIA); AVISO_CURTO_VIGIA = null;
    return;
  }
  if (typeof document.elementsFromPoint !== 'function') return;
  // Com o mouse ou o foco em cima, a caixa não sai do lugar (não foge de quem vai clicar nela).
  // No celular, o aviso que chega nessa hora espera escondido (sem gastar o tempo dele): solto embaixo da pilha, ele caía
  // por cima da barra de baixo (quinta rodada).
  if (caixa.classList.contains('aberto') || (!caixa.classList.contains('pilula') && caixa.matches(':hover')) || (AVISO_CURTO_PELO_TECLADO && caixa.contains(document.activeElement))) {
    for (const x of caixa.children) if (x.vvNovo && !caixa.classList.contains('aberto') && window.innerWidth <= 600) { x.hidden = true; x.vvPausar?.(); }
    return;
  }
  for (const x of caixa.children) x.vvNovo = false;
  const W = window.innerWidth, H = window.innerHeight;
  // Os controles que estão de fato à vista (por cima de tudo, sem contar a caixa). Um "controle" do tamanho da tela é
  // uma região que rola, não um botão: não conta.
  const obstaculos = [];
  for (const c of document.querySelectorAll(AVISO_CURTO_CONTROLES)) {
    if (caixa.contains(c) || c.disabled) continue;
    const q = c.getBoundingClientRect();
    if (q.width < 3 || q.height < 3 || q.bottom <= 0 || q.top >= H || q.right <= 0 || q.left >= W || q.width * q.height > W * H * 0.35) continue;
    // O meio e, se o meio estiver coberto (rodapé preso da gaveta por cima da metade de baixo), as beiradas de cima e de
    // baixo: um botão meio à vista ainda é um botão (quinta rodada).
    const x = Math.min(W - 1, Math.max(0, q.left + q.width / 2));
    for (const y of [q.top + q.height / 2, q.top + 3, q.bottom - 3].map((v) => Math.min(H - 1, Math.max(0, v)))) {
      const visto = document.elementsFromPoint(x, y).find((e) => !caixa.contains(e));
      if (visto && (visto === c || c.contains(visto))) { obstaculos.push({ el: c, l: q.left, t: q.top, r: q.right, b: q.bottom }); break; }
    }
  }
  const barras = [...document.querySelectorAll(AVISO_CURTO_BARRAS)].map((b) => b.getBoundingClientRect()).filter((q) => q.width > 2 && q.height > 2);
  for (const q of barras) obstaculos.push({ el: null, l: q.left, t: q.top, r: q.right, b: q.bottom });
  // Computador, regra "nada cobre" (auditoria de 14/11/2026): a janela aberta (módulo, Hoje, painel do setor) conta
  // inteira, com o texto, não só os botões. O aviso fica fora dela; sem vaga, vira pílula fora da janela ou vai ao sino.
  if (W > 600) for (const q of avisoCurtoJanelas(caixa, W, H)) obstaculos.push({ el: null, l: q.left, t: q.top, r: q.right, b: q.bottom });
  const cobertos = (l, t, w, h) => obstaculos.filter((o) => o.r > l + 1 && o.l < l + w - 1 && o.b > t + 1 && o.t < t + h - 1);
  const quantos = (l, t, w, h, teto) => { let n = 0; for (const o of obstaculos) if (o.r > l + 1 && o.l < l + w - 1 && o.b > t + 1 && o.t < t + h - 1 && ++n > teto) break; return n; };
  // Volta ao lugar e ao tamanho de sempre (quem esperava a vez reaparece e o tempo dele começa) e mede de novo.
  caixa.style.right = ''; caixa.style.top = ''; caixa.style.width = ''; caixa.classList.remove('compacto', 'minimo', 'pilula');
  const esperando = [...caixa.children].filter((x) => x.hidden);
  for (const x of esperando) x.hidden = false;
  const acordar = () => { for (const x of esperando) if (!x.hidden) x.vvContar?.(); };
  const r = caixa.getBoundingClientRect(), embaixo = cobertos(r.left, r.top, r.width, r.height);
  if (W > 600) acordar();
  if (!embaixo.length && W > 600) return;
  const margem = Math.max(8, W - r.right);
  const por = (l, t, w) => { caixa.style.right = `${Math.round(W - l - w)}px`; caixa.style.top = `${Math.round(t)}px`; caixa.style.width = `${Math.round(w)}px`; };
  // A vaga mais perto do alvo dentro da área, de passo em passo; sem vaga, a posição que cobre menos controles.
  const procurar = (w, h, area, alvo) => {
    let melhor = null;
    const passo = 12, xs = [], ys = [];
    for (let x = Math.min(alvo.x, area.r - w); x >= area.l; x -= passo) xs.push(x);
    for (let x = alvo.x + passo; x <= area.r - w; x += passo) xs.push(x);
    for (let y = Math.min(alvo.y, area.b - h); y >= area.t; y -= passo) ys.push(y);
    for (let y = alvo.y + passo; y <= area.b - h; y += passo) ys.push(y);
    for (const y of ys) for (const x of xs) {
      const custo = Math.abs(x - alvo.x) + Math.abs(y - alvo.y);
      if (melhor && !melhor.n && custo >= melhor.custo) continue;
      const n = quantos(x - 4, y - 4, w + 8, h + 8, melhor ? melhor.n : Infinity);
      if (!melhor || n < melhor.n || (n === melhor.n && custo < melhor.custo)) melhor = { x, y, n, custo };
    }
    return melhor;
  };
  // O que fecha a área por baixo e pela esquerda: a barra de baixo ou o dock das salas, e o dock lateral.
  const pe = Math.min(H, ...barras.filter((q) => q.top > H / 2 && q.width > W / 3).map((q) => q.top));
  const lateral = barras.find((q) => q.left < W / 2 && q.right < W / 2 && q.height > H / 2);
  const esquerda = (lateral ? lateral.right : 0) + margem;
  if (W <= 600) {
    // No celular o título da janela também fica livre (o aviso não senta em cima do nome da tela).
    for (const t of document.querySelectorAll('h1,h2')) {
      if (caixa.contains(t)) continue;
      const q = t.getBoundingClientRect(); if (q.width < 3 || q.height < 3 || q.bottom <= 0 || q.top >= H) continue;
      const visto = document.elementsFromPoint(Math.min(W - 1, q.left + 4), q.top + q.height / 2).find((e) => !caixa.contains(e));
      if (visto && (visto === t || t.contains(visto))) obstaculos.push({ el: t, l: q.left, t: q.top, r: q.right, b: q.bottom });
    }
    avisoCurtoNoCelular({ caixa, filhos: [...caixa.children], W, margem, pe, procurar, por, acordar }); return; }
  avisoNaBarra(false);
  // (1) Painel encostado à direita (gaveta, ficha): ao lado dele, sem entrar no dock lateral.
  for (const c of embaixo) {
    if (!c.el) continue;
    let p = c.el.parentElement, q = null;
    for (; p && p !== document.body; p = p.parentElement) {
      const pos = getComputedStyle(p).position; if (pos !== 'fixed' && pos !== 'absolute') continue;
      q = p.getBoundingClientRect(); if (q.width >= 240 && q.height >= 160 && q.width < W - 2) break;
      q = null;
    }
    if (!q || q.right < W - 80) continue;
    const vaga = q.left - esquerda - margem;
    if (vaga < 240) break;
    const w = Math.min(r.width, vaga), l = q.left - margem - w;
    caixa.style.width = `${Math.round(w)}px`;
    const h = caixa.getBoundingClientRect().height;
    if (!cobertos(l - 4, r.top - 4, w + 8, h + 8).length) { por(l, r.top, w); return; }
    caixa.style.width = '';
    break;
  }
  // (2) A vaga sem controle mais perto do canto, da metade da tela para cima.
  const area = { l: esquerda, r: W - margem, t: margem, b: Math.min(pe - margem, Math.max(r.bottom, H * 0.62)) };
  let v = procurar(r.width, r.height, area, { x: r.left, y: r.top });
  if (v && !v.n) { por(v.x, v.y, r.width); return; }
  // (3) Encolhido e mais estreito, no alto e depois na tela toda; por fim só o título e a ação (a frase fica na dica e
  // no sino); (4) sem vaga nem assim, onde cobre menos.
  caixa.classList.add('compacto');
  let menor = null;
  for (const minimo of [false, true]) {
    caixa.classList.toggle('minimo', minimo);
    for (const onde of [area, { ...area, b: pe - margem }]) for (const w of [Math.min(r.width, 340), 300, 260]) {
      caixa.style.width = `${w}px`;
      const h = caixa.getBoundingClientRect().height;
      v = procurar(w, h, onde, { x: r.right - w, y: r.top });
      if (v && !v.n) { por(v.x, v.y, w); return; }
      if (v && (!menor || v.n < menor.n)) menor = { ...v, w, minimo };
    }
  }
  // (4) Pílula de uma linha (o primeiro aviso; os outros esperam a vez) numa vaga sem controle e fora da janela, perto
  // do canto de baixo à direita, ao lado da barra de baixo; tocar abre o aviso inteiro. (5) Sem vaga: vai para o sino.
  caixa.classList.remove('compacto', 'minimo'); caixa.classList.add('pilula');
  const filhos = [...caixa.children];
  filhos.forEach((x, i) => { if (i > 0 && !x.hidden) { x.hidden = true; x.vvPausar?.(); } });
  const toda = { l: esquerda, r: W - margem, t: margem, b: H - margem };
  for (const w of [Math.min(r.width, 300), 220, 170]) { // abaixo de 170 o nome do grupo some cortado: vai para o sino (acabamento 15/11/2026)
    v = procurar(w, 34, toda, { x: W - margem - w, y: H - margem - 34 });
    if (v && !v.n) { por(v.x, v.y, w); return; }
  }
  caixa.classList.remove('pilula');
  for (const x of filhos) mandarAvisoAoSino(x);
  caixa.style.right = ''; caixa.style.top = ''; caixa.style.width = '';

}
// A janela aberta embaixo do aviso: o primeiro ancestral fixo ou absoluto, grande (40% da largura, metade da altura) e
// que não é a tela inteira (o mapa 3D e o HUD não contam), achado em dois pontos do palco.
function avisoCurtoJanelas(caixa, W, H) {
  const achadas = [];
  for (const [x, y] of [[W * 0.6, H * 0.45], [W * 0.85, H * 0.25]]) {
    for (let e = document.elementsFromPoint(x, y).find((z) => !caixa.contains(z)); e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      const pos = getComputedStyle(e).position; if (pos !== 'fixed' && pos !== 'absolute') continue;
      const q = e.getBoundingClientRect();
      if (q.width >= W * 0.4 && q.height >= H * 0.5 && (q.width < W * 0.97 || q.height < H * 0.97)) { if (!achadas.some((a) => a.left === q.left && a.top === q.top && a.width === q.width)) achadas.push(q); break; }
    }
  }
  return achadas;
}

// Celular (quinta rodada, 11/11/2026; quadro 29, regra 6, e a regra do Paulo "nada cobre"): o aviso NUNCA fica sobre um
// controle. Nesta ordem: (1) a faixa livre mais perto do pé (logo acima da barra de baixo), com a pilha inteira e depois só
// o primeiro; (2) sem faixa, vira uma pílula de uma linha encaixada na barra do topo, junto do sino (o canto de cima à
// direita é dos avisos, decisão do Paulo): a busca vira só a lupa e a pílula ocupa o lugar do texto dela; tocar abre o
// aviso inteiro logo abaixo da barra; (3) sem nem isso (barra coberta pela gaveta, pela busca ou pelo Mais), o aviso vai
// direto para o sino, com o número aceso. Nenhum aviso se perde: todos ficam no sino (AVISOS_CURTOS_NO_SINO).
function avisoNaBarra(sim) {
  const b = document.body;
  if (b?.classList && b.classList.contains('vv-aviso-na-barra') !== Boolean(sim)) b.classList.toggle('vv-aviso-na-barra', Boolean(sim));
}
function avisoCurtoNoCelular({ caixa, filhos, W, margem, pe, procurar, por, acordar }) {
  const larga = W - 2 * margem;
  const barra = document.querySelector('.vv-barra-topo'), qb = barra?.getBoundingClientRect?.();
  const topo = qb && qb.height > 2 && qb.bottom > 0 ? qb.bottom : 0;
  // (1) Faixa livre: a pilha inteira; senão os mais novos esperam e tenta só o primeiro.
  caixa.classList.add('compacto'); caixa.style.width = `${Math.round(larga)}px`;
  const area = { l: margem, r: W - margem, t: Math.max(margem, topo + 8), b: pe - 8 };
  for (const n of [filhos.length, 1]) {
    filhos.forEach((x, i) => { if (i >= n && !x.hidden) { x.hidden = true; x.vvPausar?.(); } });
    const alto = caixa.getBoundingClientRect().height;
    const v = alto && area.b - area.t >= alto ? procurar(larga, alto, area, { x: margem, y: area.b - alto }) : null;
    if (v && !v.n) { avisoNaBarra(false); por(margem, v.y, larga); acordar(); return; }
    if (filhos.length < 2) break;
  }
  // (2) Pílula na barra do topo, entre a lupa e o sino. Só vale com a barra à vista (nada por cima dela).
  caixa.classList.remove('compacto'); caixa.classList.add('pilula');
  avisoNaBarra(true);
  const busca = barra?.querySelector('[data-ferr="busca"]'), sino = barra?.querySelector('[data-ferr="avisos"]');
  const rb = busca?.getBoundingClientRect?.(), rs = sino?.getBoundingClientRect?.(), qb2 = barra?.getBoundingClientRect?.();
  let cabe = Boolean(rb && rs && qb2 && rb.width > 2 && rs.width > 2 && qb2.top >= 0);
  const l = cabe ? rb.right + 6 : 0, w = cabe ? rs.left - 6 - l : 0, h = 34, t = cabe ? qb2.top + (qb2.height - h) / 2 : 0;
  if (cabe && w >= 110) {
    // A barra precisa ser o que está por cima nas pontas e no meio da vaga (a gaveta e o Mais cobrem a barra), e ali não
    // pode haver botão dela (a lupa encolhida e o sino ficam dos lados).
    for (const x of [l + 2, l + w / 2, l + w - 2]) for (const y of [t + 3, t + h / 2, t + h - 3]) {
      const visto = document.elementsFromPoint(x, y).find((e) => !caixa.contains(e));
      if (!visto || !barra.contains(visto) || visto.closest('button,a[href],input')) { cabe = false; break; }
    }
  } else cabe = false;
  if (cabe) {
    filhos.forEach((x, i) => { if (i > 0 && !x.hidden) { x.hidden = true; x.vvPausar?.(); } });
    por(l, t, w); acordar(); return;
  }
  // (3) Direto para o sino.
  caixa.classList.remove('pilula'); avisoNaBarra(false);
  for (const x of [...caixa.children]) mandarAvisoAoSino(x);
  caixa.style.right = ''; caixa.style.top = ''; caixa.style.width = '';
}
// Os avisos curtos desta sessão, para o sino: os que foram direto para ele chegam com lido=false (acendem o número); os que
// apareceram na tela ficam como lidos. Até 20, o mais novo primeiro.
globalThis.AVISOS_CURTOS_NO_SINO = globalThis.AVISOS_CURTOS_NO_SINO || [];
function guardarAvisoCurto(dados, lido) {
  if (!dados?.titulo) return;
  const lista = globalThis.AVISOS_CURTOS_NO_SINO, achado = dados.chave ? lista.find((a) => a.chave === dados.chave) : null;
  if (achado) lista.splice(lista.indexOf(achado), 1);
  lista.unshift({ ...dados, lido: Boolean(lido && (!achado || achado.lido)) });
  lista.length = Math.min(lista.length, 20);
  if (typeof CustomEvent === 'function') document.dispatchEvent?.(new CustomEvent('vybe:aviso-no-sino'));
}
function mandarAvisoAoSino(el) {
  if (!el) return;
  el.vvPausar?.(); el.remove();
  guardarAvisoCurto(el.vvDados, false);
}
// Tocar a pílula abre o aviso inteiro (e os que esperam a vez) logo abaixo da barra; tocar fora ou Esc devolve a pílula;
// o X fecha o aviso.
function abrirPilulaDoAviso(caixa) {
  if (!caixa.classList.contains('pilula') || caixa.classList.contains('aberto')) return;
  const barra = document.querySelector('.vv-barra-topo')?.getBoundingClientRect?.(), m = 8;
  const antes = caixa.getBoundingClientRect();
  caixa.classList.add('aberto');
  for (const x of caixa.children) { x.hidden = false; x.vvPausar?.(); }
  if (window.innerWidth > 600) {
    // Computador: abre no lugar da pílula, crescendo para cima (quem pediu para ver aceita cobrir, até fechar).
    const w = Math.min(360, window.innerWidth - 2 * m);
    caixa.style.width = `${w}px`; caixa.style.right = `${Math.round(Math.max(m, window.innerWidth - antes.right))}px`;
    caixa.style.top = `${Math.round(Math.max(m, antes.bottom - caixa.getBoundingClientRect().height))}px`;
  } else {
    caixa.style.width = `${Math.round(window.innerWidth - 2 * m)}px`; caixa.style.right = `${m}px`;
    caixa.style.top = `${Math.round((barra?.bottom || 56) + 6)}px`;
  }
  const fora = (e) => { if (!caixa.contains(e.target)) fechar(); };
  const tecla = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); } };
  function fechar() {
    document.removeEventListener('pointerdown', fora, true); window.removeEventListener('keydown', tecla, true);
    caixa.vvFecharPilula = null;
    if (!caixa.classList.contains('aberto')) return;
    caixa.classList.remove('aberto');
    for (const x of caixa.children) x.vvContar?.();
    ajustarAvisosCurtos();
  }
  caixa.vvFecharPilula = fechar;
  // Esc na janela, em captura: fecha o aviso aberto antes do Esc da tela de trás.
  document.addEventListener('pointerdown', fora, true); window.addEventListener('keydown', tecla, true);
}

// ─── GraphQL Query ────────────────────────────────────────────────────────────
async function mondayQuery() {
  throw new Error('Integração Monday encerrada. Use os dados e ações do Vybe.');
}
// ─── Buscar activity logs do board (movimentações de grupo e alterações de prazo) ──────────────────────────────────────────────────────
let ACTIVITY_LOGS_CACHE = null; // cache para não rebuscar a cada render
async function fetchActivityLogs() {
  if (ACTIVITY_LOGS_CACHE) return ACTIVITY_LOGS_CACHE;
  // 90 dias: o servidor devolve 30 por padrão (api/painel.js areaHistorico); o SLA, a Taxa OK e a linha do tempo leem mais.
  const r=await fetch('/api/painel?area=historico&dias=90',{credentials:'same-origin',cache:'no-store'});
  if(!r.ok) throw new Error(`Histórico Vybe indisponível (${r.status})`);
  const dados=await r.json();
  if(!dados.logs) throw new Error('Histórico Vybe sem registros válidos.');
  ACTIVITY_LOGS_CACHE=dados.logs;
  return ACTIVITY_LOGS_CACHE;
}

// Calcula Taxa OK para um departamento: % de itens que saíram do grupo antes do prazo original
function calcTaxaOK(itens, dept, moveEvents, prazoEvents) {
  // Apenas itens que já saíram do grupo deste departamento
  const groupIds = dept.groupIds || [];
  let okCount = 0, nokCount = 0;
  const okItems = [], nokItems = [];
  for (const item of itens) {
    const pid = String(item.id);
    const moves = moveEvents[pid] || [];
    // Encontrar o momento em que saiu do grupo deste departamento
    const saidaMove = moves.find(m => groupIds.includes(m.sourceGroupId));
    if (!saidaMove) continue; // ainda não saiu do grupo, não conta
    const dataSaida = saidaMove.date; // YYYY-MM-DD
    // Encontrar o primeiro prazo cadastrado para este item
    const prazos = prazoEvents[pid] || [];
    let primeiroPrazo = null;
    if (prazos.length > 0) {
      // O primeiro evento de prazo tem previousPrazoDate (prazo anterior) ou prazoDate
      // O prazo original é o previousPrazoDate do evento mais antigo, ou o prazoDate se não há anterior
      const primEvento = prazos[0];
      primeiroPrazo = primEvento.previousPrazoDate || primEvento.prazoDate;
    }
    // Se não há log de prazo, usar o prazo atual do item
    if (!primeiroPrazo) primeiroPrazo = item.prazo_iso || null;
    if (!primeiroPrazo) continue; // sem prazo, não conta
    // Comparar: saiu antes ou no prazo = OK; saiu depois = NOK
    if (dataSaida <= primeiroPrazo) {
      okCount++;
      okItems.push({...item, _dataSaida: dataSaida, _primeiroPrazo: primeiroPrazo});
    } else {
      nokCount++;
      nokItems.push({...item, _dataSaida: dataSaida, _primeiroPrazo: primeiroPrazo});
    }
  }
  const total = okCount + nokCount;
  const pct = total > 0 ? Math.round((okCount / total) * 100) : null;
  return { okCount, nokCount, total, pct, okItems, nokItems };
}

// ─── Controle visual de carregamento ─────────────────────────────────────────
let loadingCycleId = 0;
let outboundMutationGuardUntil = 0;
let outboundMutationGuardLabel = '';
function armOutboundMutationGuard(label='alteração local') {
  outboundMutationGuardUntil = Date.now() + 45000;
  outboundMutationGuardLabel = label;
}
function outboundMutationGuardActive() {
  return Date.now() < outboundMutationGuardUntil;
}
function setLoadingState({ phase, text, count, code, system } = {}) {
  const target = (id) => document.getElementById(id);
  if (phase) target('loading-phase').textContent = phase;
  if (text) target('loading-text').textContent = text;
  if (count) target('loading-count').textContent = count;
  if (code) target('loading-stage-code').textContent = code;
  if (system) target('loading-system').textContent = system;
}
function setBootAct(act) {
  const loading = document.getElementById('loading');
  if (!loading) return;
  loading.dataset.bootAct = act;
  const order = ['link','data','stations'];
  const current = order.indexOf(act);
  document.querySelectorAll('[data-boot-act]').forEach(node => {
    const index = order.indexOf(node.dataset.bootAct);
    node.classList.toggle('done', index >= 0 && index < current);
    node.classList.toggle('active', index === current);
  });
}
function beginLoadingCycle() {
  const cycleId = ++loadingCycleId;
  const loading = document.getElementById('loading');
  const spinner = document.getElementById('loading-spinner');
  const progress = document.getElementById('loading-progress');
  // Reinicia a sequência visual para evitar estado congelado entre atualizações.
  loading.classList.remove('show','is-complete','is-unlocking');
  spinner.classList.remove('is-spinning');
  progress.style.transition = 'none';
  progress.style.width = '0%';
  setLoadingState({ phase:'ESTABELECENDO VÍNCULO', text:'Autenticando conexão com a operação Vybe...', count:'00 / 100', code:'SYNC // 00', system:'NÚCLEO EM SINCRONIA' });
  setBootAct('link');
  void spinner.offsetWidth;
  spinner.classList.add('is-spinning');
  loading.classList.add('show');
  requestAnimationFrame(() => {
    if (cycleId !== loadingCycleId) return;
    progress.style.transition = 'width .35s ease';
    progress.style.width = '5%';
  });
  return cycleId;
}
function updateLoadingProgress(page) {
  const pct = Math.min(92, 5 + page * 9);
  document.getElementById('loading-progress').style.width = `${pct}%`;
  setBootAct('data');
  setLoadingState({ phase:'DADOS MAPEADOS EM TEMPO REAL', text:`Coletando sinais da produção · pacote ${String(page).padStart(2,'0')}`, count:`${String(pct).padStart(2,'0')} / 100`, code:`SYNC // ${String(page).padStart(2,'0')}`, system:'NÚCLEO PROCESSANDO PACOTES' });
}
function finishLoadingCycle(cycleId) {
  if (cycleId !== loadingCycleId) return;
  document.getElementById('loading-progress').style.width = '100%';
  document.getElementById('loading-spinner')?.classList.remove('is-spinning');
  const loading = document.getElementById('loading');
  loading?.classList.add('is-complete','is-unlocking');
  setBootAct('stations');
  setLoadingState({ phase:'ESTAÇÕES ARMADAS', text:'Operação sincronizada. Central liberada.', count:'100 / 100', code:'SYNC // READY', system:'SISTEMA OPERACIONAL ATIVO' });
}

// ─── Buscar todos os itens com paginação ──────────────────────────────────────────────────────
async function fetchAllItems(options={}) {
  const { silent=false } = options;
  if (typeof fonteDeLeitura === 'function' && fonteDeLeitura() === 'dominio') {
    const dados = await buscarDominio();
    return dominioComoItensDoMonday(dados);
  }
  const allItems = [];
  let cursor = null;
  let page = 0;

  const loadingText = document.getElementById('loading-text');

  while (true) {
    page++;
    if (!silent) updateLoadingProgress(page);

    const query = cursor
      ? `query($cursor: String!) {
          next_items_page(limit: 200, cursor: $cursor) {
            cursor
            items {
              id name updated_at
              group { id title }
              updates(limit: 3) { id body created_at creator { name } }
              column_values(ids: ["lista_suspensa_mkmqnjbv","status","lista_suspensa0__1","person","data__1","data"]) {
                  id text value
                  ... on StatusValue { index label_style { color border } updated_at }
                }
            }
          }
        }`
      : `{
          boards(ids: [${BOARD_ID}]) {
            items_page(limit: 200) {
              cursor
              items {
                id name updated_at
                group { id title }
                updates(limit: 3) { id body created_at creator { name } }
                column_values(ids: ["lista_suspensa_mkmqnjbv","status","lista_suspensa0__1","person","data__1","data"]) {
                  id text value
                  ... on StatusValue { index label_style { color border } updated_at }
                }
              }
            }
          }
        }`;

    const data = await mondayQuery(query, cursor ? { cursor } : {});

    let items, nextCursor;
    if (cursor) {
      items = data.next_items_page.items;
      nextCursor = data.next_items_page.cursor;
    } else {
      items = data.boards[0].items_page.items;
      nextCursor = data.boards[0].items_page.cursor;
    }

    allItems.push(...items);

    if (!nextCursor || items.length < 200) break;
    cursor = nextCursor;
  }

  return allItems;
}

// ─── Opções oficiais de status ───────────────────────────────────────────────
let STATUS_OPTIONS = [];
async function fetchStatusOptions() {
  if (typeof fonteDeLeitura === 'function' && fonteDeLeitura() === 'dominio') {
    const dados = DOMINIO_ULTIMA_RESPOSTA || await buscarDominio();
    // A chave e a identidade da etiqueta; sem ela o menu nao tem como renomear,
    // recolorir nem apagar. E a ordem e a do catalogo, nao a do indice do
    // Monday: etiqueta criada aqui nao tem indice, e Number(null) daria 0 —
    // ela furaria a fila para o primeiro lugar.
    STATUS_OPTIONS = (dados.status || []).map((s) => ({
      chave: s.chave, label: s.rotulo, ativa: s.ativa !== false,
      index: s.indice === null || s.indice === undefined ? null : Number(s.indice),
      color: validStatusColor(s.cor) || '#c4c4c4',
      border: validStatusColor(s.borda) || validStatusColor(s.cor) || '#c4c4c4'
    }));
    return STATUS_OPTIONS;
  }
  const q = `{ boards(ids:[${BOARD_ID}]) { columns(ids:["status"]) { settings_str } } }`;
  const data = await mondayQuery(q);
  const raw = data?.boards?.[0]?.columns?.[0]?.settings_str || '{}';
  const settings = JSON.parse(raw);
  const labels = settings.labels || {};
  const colors = settings.labels_colors || {};
  STATUS_OPTIONS = Object.entries(labels)
    .filter(([, label]) => label)
    .map(([index, label]) => ({
      index: Number(index),
      label,
      color: validStatusColor(colors[index]?.color) || '#c4c4c4',
      border: validStatusColor(colors[index]?.border) || validStatusColor(colors[index]?.color) || '#c4c4c4'
    }))
    .sort((a, b) => a.index - b.index);
  return STATUS_OPTIONS;
}

// ─── Calcular semanas ────────────────────────────────────────────────────────────────────────────────
// Retorna as 4 (ou 5) semanas do mês atual, cada uma começando na segunda-feira.
// Se o dia 1 do mês não cai numa segunda, a Semana 01 começa na segunda-feira
// da semana anterior (garantindo que dias como 28/06–05/07 apareçam).
function calcWeeks() {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const fmt = d => `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`;
  const iso  = d => d.toISOString().slice(0,10);
  const todayFmt = `${String(today.getDate()).padStart(2,'0')}/${String(today.getMonth()+1).padStart(2,'0')}/${today.getFullYear()}`;
  // Mês-alvo com offset
  const targetDate = new Date(today);
  targetDate.setMonth(today.getMonth() + MONTH_OFFSET, 1);
  const year  = targetDate.getFullYear();
  const month = targetDate.getMonth();
  const firstDay = new Date(year, month, 1, 12, 0, 0);
  const firstDow = firstDay.getDay(); // 0=Dom, 1=Seg, ...

  // Encontrar a segunda-feira que CONTÉM o dia 1 do mês.
  // Se dia 1 é segunda (dow=1), firstMon = dia 1.
  // Senão, voltar para a segunda-feira anterior.
  let firstMon;
  if (firstDow === 1) {
    firstMon = new Date(firstDay);
  } else {
    // Voltar para a segunda anterior
    // dow 0(Dom) → voltar 6 dias; dow 2(Ter) → voltar 1; dow 3(Qua) → voltar 2; etc.
    const daysBack = firstDow === 0 ? 6 : (firstDow - 1);
    firstMon = new Date(firstDay);
    firstMon.setDate(1 - daysBack);
  }

  // Último dia do mês
  const lastDayOfMonth = new Date(year, month + 1, 0, 12, 0, 0);

  // Gerar semanas até cobrir todo o mês (normalmente 4 ou 5)
  const weeks = [];
  let weekStart = new Date(firstMon);
  while (weekStart <= lastDayOfMonth && weeks.length < 6) {
    const start = new Date(weekStart);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    weeks.push({ start, end, startFmt: fmt(start), endFmt: fmt(end), startIso: iso(start), endIso: iso(end) });
    weekStart.setDate(weekStart.getDate() + 7);
  }

  // Semana atual = semana que contém hoje (para destacar)
  const todayIso = iso(today);
  let currentWeekIdx = weeks.findIndex(w => todayIso >= w.startIso && todayIso <= w.endIso);
  if (currentWeekIdx < 0) currentWeekIdx = 0;

  const result = {
    weeks,
    currentWeekIdx,
    today: todayFmt,
    today_iso: todayIso,
    generated_at: `${todayFmt.slice(0,10)} às ${String(today.getHours()).padStart(2,'0')}:${String(today.getMinutes()).padStart(2,'0')}`,
    // Compat: manter week1/week2 apontando para semana atual e próxima
    ...(() => {
      const seguinte = weeks[currentWeekIdx + 1] || (() => {
        const seteDiasDepois = (isoStr) => {
          const d = new Date(`${isoStr}T12:00:00`);
          d.setDate(d.getDate() + 7);
          return d;
        };
        const ini = seteDiasDepois(weeks[currentWeekIdx].startIso);
        const fim = seteDiasDepois(weeks[currentWeekIdx].endIso);
        return { startIso: iso(ini), endIso: iso(fim), startFmt: fmt(ini), endFmt: fmt(fim) };
      })();
      return {
        week1_start: weeks[currentWeekIdx].startFmt, week1_end: weeks[currentWeekIdx].endFmt,
        week2_start: seguinte.startFmt, week2_end: seguinte.endFmt,
        week1_start_iso: weeks[currentWeekIdx].startIso, week1_end_iso: weeks[currentWeekIdx].endIso,
        week2_start_iso: seguinte.startIso, week2_end_iso: seguinte.endIso,
      };
    })(),
  };
  return result;
}

// ─── Processar itens brutos ───────────────────────────────────────────────
function statusContextPlainText(body='') { return String(body).replace(/<\/(p|div|li|br)>/gi,'\n').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+\n/g,'\n').replace(/\n\s+/g,'\n').trim(); }
function contextLine(text,label) { const match=String(text||'').match(new RegExp(`(?:^|\\n)${label}:\\s*([^\\n]+)`, 'i')); return match ? match[1].trim() : ''; }
function latestStatusContext(item) { const update=(item?.updates||[]).find(u=>String(u.body||'').includes('Vybe OS · Contexto de status')); if(!update) return null; const text=statusContextPlainText(update.body); return { text, target:contextLine(text,'Etapa').split('→').pop().trim(), reason:contextLine(text,'Motivo'), next:contextLine(text,'Próximo passo'), requester:contextLine(text,'Solicitante/Dependência'), source:contextLine(text,'Origem'), created_at:update.created_at||'', creator:update.creator?.name||'' }; }
function processItems(rawItems, meta) {
  // Aceitar itens de qualquer das 4 semanas do mês
  const allWeekRanges = meta.weeks || [];
  // Compat: se não tiver meta.weeks, usar as 2 semanas antigas
  const weekRanges = allWeekRanges.length > 0 ? allWeekRanges : [
    { startIso: meta.week1_start_iso, endIso: meta.week1_end_iso },
    { startIso: meta.week2_start_iso, endIso: meta.week2_end_iso }
  ];

  const processed = [];
  const seen = new Set();

  for (const item of rawItems) {
    const id = String(item.id);
    if (seen.has(id)) continue;
    seen.add(id);

    const colMap = {};
    const colValueMap = {};
    const colStyleMap = {};
    (item.column_values || []).forEach(c => {
      colMap[c.id] = c.text || '';
      colValueMap[c.id] = c.value || '';
      colStyleMap[c.id] = { ...(c.label_style || {}), index: c.index, updated_at: c.updated_at };
    });

    // Suporte a múltiplos clientes na mesma coluna (ex: "Daiana Miron, Larissa Fernanda")
    const clienteRaw = colMap[COLUNAS.producao.cliente] || '';
    if (!clienteRaw) continue;
    // Os dois quadros precisam chamar o cliente pelo mesmo nome. So Solicitacoes
    // passava por normalizarCliente; Producao lia o nome cru — e o mesmo cliente
    // aparecia em duas fichas, uma com o apelido e outra sem.
    const clientesList = (Array.isArray(item.clientes) ? item.clientes : clienteRaw.split(',')).map(s=>normalizarCliente(s.trim())).filter(Boolean);
    // Filtrar clientes inativos — se TODOS forem inativos, pular o item
    const clientesAtivos = clientesList.filter(c => !clienteDesativado(c));
    if (clientesAtivos.length === 0) continue;
    // Usar apenas o primeiro cliente ativo (evita card duplo)
    const cliente = clientesAtivos[0];

    const veiculacaoStr = colMap[COLUNAS.producao.veiculacao] || '';
    const prazoStr = colMap['data'] || '';
    // Uma demanda operacional pode existir por prazo antes de receber veiculação.
    // Só ignoramos itens realmente sem referência temporal nas duas colunas.
    if (!veiculacaoStr && !prazoStr) continue;

    const veiculacaoIso = veiculacaoStr ? veiculacaoStr.slice(0,10) : '';
    const veiculacao = veiculacaoIso ? new Date(veiculacaoIso + 'T12:00:00') : null;
    // prazoStr pode vir como YYYY-MM-DD ou vazio.
    const prazoIso = prazoStr ? prazoStr.slice(0,10) : '';
    const referenceIso = dateMode === 'prazo' ? (prazoIso || veiculacaoIso) : (veiculacaoIso || prazoIso);

    // Manter o item se prazo OU veiculação estiverem dentro da janela mensal.
    // A semana efetivamente exibida será recalculada conforme o modo ativo.
    const matchingWeeks = weekRanges
      .map((week, index) => ({ week, index }))
      .filter(({week}) => [veiculacaoIso, prazoIso].some(iso => iso && iso >= week.startIso && iso <= week.endIso));
    if (!matchingWeeks.length) continue;
    const activeWeek = weekRanges.findIndex(week => referenceIso && referenceIso >= week.startIso && referenceIso <= week.endIso);
    let semana = activeWeek >= 0 ? activeWeek + 1 : matchingWeeks[0].index + 1;

    const today = meta.today_iso;
    const prazoAtrasado = !!(prazoIso && prazoIso < today);

    const groupId = item.group?.id || '';
    const grupo = GROUP_MAP[groupId] || groupId || '—';

    const diasSem = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
    const diaSemana = veiculacao ? diasSem[veiculacao.getDay()] : (prazoIso ? diasSem[new Date(prazoIso + 'T12:00:00').getDay()] : '—');
    const fmtDate = d => d ? `${String(new Date(d+'T12:00:00').getDate()).padStart(2,'0')}/${String(new Date(d+'T12:00:00').getMonth()+1).padStart(2,'0')}` : '';

    // Extrair IDs dos responsáveis para filtro por pessoa (suporta múltiplos)
    let responsavelId = '';
    let responsavelIds = [];
    const personValue = colValueMap['person'] || '';
    if (personValue) {
      try {
        const pv = JSON.parse(personValue);
        const personsArr = pv.personsAndTeams || pv.persons || [];
        responsavelIds = personsArr.map(p => String(p.id));
        if (responsavelIds.length > 0) responsavelId = responsavelIds[0];
      } catch(e) {}
    }

    processed.push({
      id,
      nome: item.name || '',
      cliente, clientes: clientesAtivos,
      status: colMap['status'] || '—',
      status_color: colStyleMap['status']?.color || '',
      status_updated_at: colStyleMap['status']?.updated_at || '',
      status_border: colStyleMap['status']?.border || '',
      status_index: colStyleMap['status']?.index ?? null,
      formato: colMap[COLUNAS.producao.formato] || '—',
      captacao: colMap[COLUNAS.producao.captacao] || '',
      tipo_conteudo: colMap[COLUNAS.producao.etapa] || '',
      off_audio: colMap['color_mkynd7j8'] || '',
      off_audio_color: colStyleMap['color_mkynd7j8']?.color || '',
      prioridade: colMap['color_mm164yv8'] || '',
      prioridade_color: colStyleMap['color_mm164yv8']?.color || '',
      material_bruto: typeof item.material_bruto === 'string' ? item.material_bruto : null,
      tem_briefing: typeof item.tem_briefing === 'boolean' ? item.tem_briefing : null,
      criado_em: item.criado_em || '', cadastrado_por: item.cadastrado_por || '',
      responsavel: colMap['person'] || '',
      responsavel_id: responsavelId,
      responsavel_ids: responsavelIds,
      veiculacao: fmtDate(veiculacaoIso),
      veiculacao_iso: veiculacaoIso,
      dia_semana: diaSemana,
      prazo: fmtDate(prazoIso),
      prazo_iso: prazoIso,
      prazo_atrasado: prazoAtrasado,
      grupo,
      group_id: groupId,
      url: `/?vybe_item=${id}`,
      status_context: latestStatusContext(item),
      updated_at: item.updated_at || '',
      semana
    });
  }

  return processed;
}

// Versão sem filtro de semana — usada pela aba Clientes
function processItemsAll(rawItems, meta) {
  const weekRanges = meta.weeks || [];
  const processed = [];
  const seen = new Set();
  for (const item of rawItems) {
    const id = String(item.id);
    if (seen.has(id)) continue;
    seen.add(id);
    const colMap = {}, colValueMap = {}, colStyleMap = {};
    (item.column_values || []).forEach(c => {
      colMap[c.id] = c.text || '';
      colValueMap[c.id] = c.value || '';
      colStyleMap[c.id] = { ...(c.label_style || {}), index: c.index, updated_at: c.updated_at };
    });
    const clienteRaw = colMap[COLUNAS.producao.cliente] || '';
    const clientesAtivos = (Array.isArray(item.clientes) ? item.clientes : clienteRaw.split(',')).map(s=>normalizarCliente(s.trim())).filter(c => c && !clienteDesativado(c));
    // Itens sem cliente não desaparecem: entram como exceção visível para correção de cadastro.
    const cliente = clientesAtivos[0] || 'Sem cliente';
    const veiculacaoStr = colMap[COLUNAS.producao.veiculacao] || '';
    const veiculacaoIso = veiculacaoStr ? veiculacaoStr.slice(0,10) : '';
    const prazoStr = colMap['data'] || '';
    const prazoIso = prazoStr ? prazoStr.slice(0,10) : '';
    const today = meta.today_iso;
    const prazoAtrasado = !!(prazoIso && prazoIso < today && !isFinishedItem({ status: colMap['status'] || '' }));
    const groupId = item.group?.id || '';
    const grupo = GROUP_MAP[groupId] || groupId || '—';
    const fmtDate = d => d ? `${String(new Date(d+'T12:00:00').getDate()).padStart(2,'0')}/${String(new Date(d+'T12:00:00').getMonth()+1).padStart(2,'0')}` : '';
    let responsavelId = '', responsavelIds = [];
    const personValue = colValueMap['person'] || '';
    if (personValue) {
      try {
        const pv = JSON.parse(personValue);
        const arr = pv.personsAndTeams || pv.persons || [];
        responsavelIds = arr.map(p => String(p.id));
        if (responsavelIds.length > 0) responsavelId = responsavelIds[0];
      } catch(e) {}
    }
    const referenceIso = dateMode === 'prazo' ? (prazoIso || veiculacaoIso) : (veiculacaoIso || prazoIso);
    const weekIndex = weekRanges.findIndex(week => referenceIso && referenceIso >= week.startIso && referenceIso <= week.endIso);
    const semana = weekIndex >= 0 ? weekIndex + 1 : null;
    processed.push({
      id, nome: item.name || '', cliente, clientes: clientesAtivos,
      status: colMap['status'] || '—',
      status_color: colStyleMap['status']?.color || '',
      status_updated_at: colStyleMap['status']?.updated_at || '',
      status_border: colStyleMap['status']?.border || '',
      status_index: colStyleMap['status']?.index ?? null,
      formato: colMap[COLUNAS.producao.formato] || '—',
      captacao: colMap[COLUNAS.producao.captacao] || '',
      tipo_conteudo: colMap[COLUNAS.producao.etapa] || '',
      off_audio: colMap['color_mkynd7j8'] || '',
      off_audio_color: colStyleMap['color_mkynd7j8']?.color || '',
      prioridade: colMap['color_mm164yv8'] || '',
      prioridade_color: colStyleMap['color_mm164yv8']?.color || '',
      material_bruto: typeof item.material_bruto === 'string' ? item.material_bruto : null,
      tem_briefing: typeof item.tem_briefing === 'boolean' ? item.tem_briefing : null,
      criado_em: item.criado_em || '', cadastrado_por: item.cadastrado_por || '',
      responsavel: colMap['person'] || '',
      responsavel_id: responsavelId, responsavel_ids: responsavelIds,
      veiculacao: fmtDate(veiculacaoIso), veiculacao_iso: veiculacaoIso,
      prazo: fmtDate(prazoIso), prazo_iso: prazoIso, prazo_atrasado: prazoAtrasado,
      grupo, group_id: groupId,
      url: `/?vybe_item=${id}`,
      status_context: latestStatusContext(item),
      updated_at: item.updated_at || '',
      semana
    });
  }
  return processed;
}

let DADOS_ALL = []; // todos os itens de produção sem filtro de semana
let DIAS_SEMANAS = [[], [], [], []]; // DIAS para cada semana (1-4)
let producaoRefreshRunning = false;

// Padrão Vybe (Paulo, 21/10/2026; regras no AGENTS.md): as peças que as abas
// usam para cabeçalho, resumo e estados. Os textos chegam já em português de
// quem usa; o HTML de ação é do chamador (botões prontos).
const VB_ICONES = {
  vazio: '<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
  // Direção 3 (quadro D3-Fam-Estados): o erro do estado é o de conexão, com o wi-fi cortado.
  erro: '<path d="M2.5 8.8a14 14 0 0 1 19 0M5.8 12.3a9 9 0 0 1 12.4 0M9.1 15.7a4.3 4.3 0 0 1 5.8 0M12 19.2h.01M3.5 3.5l17 17"/>',
  ok: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.7 2.7L16 9.6"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  documento: '<path d="M6.5 3h7.5l4 4v14h-11.5z"/><path d="M14 3v4h4M9.5 12h5M9.5 16h5"/>',
  // Direção 3 (quadro D3-Fam-Estados, "Sem acesso"): o cadeado.
  cadeado: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
};
// Rótulo depois do número: "3 atrasadas"; sigla continua sigla ("NPS médio").
function vbRotulo(texto) { const t = String(texto || ''); return /^[A-ZÀ-Ý]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1); }
function vbIcone(nome) { return `<svg viewBox="0 0 24 24" aria-hidden="true">${VB_ICONES[nome] || VB_ICONES.vazio}</svg>`; }
// id: o id do título, para a janela que aponta para ele (aria-labelledby). O mesmo cabeçalho serve à página e à janela:
// na janela, o X (vbFecharHtml) é a última ação, na mesma linha do título (quadros 00 Main, 00 Sistema e 29).
function vbCabecalhoHtml({ titulo, texto = '', acoes = '', id = '' }) {
  return `<header class="vb-cabecalho"><div class="vb-cabecalho-texto"><h2${id ? ` id="${safeText(id)}"` : ''}>${safeText(titulo)}</h2>${texto ? `<p>${safeText(texto)}</p>` : ''}</div>${acoes ? `<div class="vb-cabecalho-acoes">${acoes}</div>` : ''}</header>`;
}
// O X das janelas, um desenho só (caixa de 34 px, borda fina): `attr` leva o gancho do módulo (ex. 'data-vp-fechar').
function vbFecharHtml(attr = '', classe = '') {
  return `<button type="button" class="vb-janela-x${classe ? ' ' + classe : ''}" ${attr} aria-label="Fechar" title="Fechar (Esc)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
}
// itens: [{ valor, rotulo, tom: 'alerta'|'atencao'|'ok'|'zero'|'', onclick, espiar, dica }]; tom 'zero' = texto discreto.
// espiar: a chave do mini painel (data-espiar, "quem está neste número"); dica: a explicação no ⓘ ao passar o mouse.
function vbResumoHtml(itens) {
  return `<div class="vb-resumo" role="group" aria-label="Resumo">${itens.filter(Boolean).map((x) => {
    const corpo = (x.valor === null || x.valor === undefined || x.valor === '' ? safeText(x.rotulo) : `<b>${safeText(String(x.valor))}</b>${safeText(x.rotulo)}`)
      + (x.dica ? `<span class="ar-dica vb-jogo-dica" tabindex="0" data-dica="${safeText(x.dica)}" aria-label="${safeText(x.dica)}"><span class="ar-dica-i" aria-hidden="true">i</span></span>` : '');
    // Zero não pede ação: perde a cor de estado e vira texto discreto ("0 atrasadas" não é alarme).
    const zero = x.valor === 0 || x.valor === '0';
    const cls = `vb-resumo-item${zero ? ' zero' : (x.tom ? ' ' + x.tom : '')}`;
    if (x.onclick) return `<button type="button" class="${cls}" onclick="${x.onclick}">${corpo}</button>`;
    return x.espiar ? `<span class="${cls} espiavel" data-espiar="${safeText(x.espiar)}" role="button" tabindex="0">${corpo}</span>` : `<span class="${cls}">${corpo}</span>`;
  }).join('')}</div>`;
}
// Seletor de período (Padrão Vybe): ‹ novembro de 2026 › no lugar do campo de mês. O botão leva o mês de destino
// (AAAA-MM) no atributo `attr`, que o módulo escuta; `ano: true` anda de ano em ano. Não passa de `max` (AAAA-MM).
const VB_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function vbMesSomar(mes, n) {
  const d = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
function vbMesHtml({ mes, max = '', attr = 'data-vb-mes', ano = false } = {}) {
  if (!/^\d{4}-\d{2}$/.test(mes || '')) return '';
  const passo = ano ? 12 : 1, antes = vbMesSomar(mes, -passo), depois = vbMesSomar(mes, passo), corte = ano ? 4 : 7;
  const fim = /^\d{4}-\d{2}/.test(max) && depois.slice(0, corte) > max.slice(0, corte);
  const nome = ano ? 'ano' : 'mês', seta = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  return `<div class="vb-mes" role="group" aria-label="${ano ? 'Ano' : 'Mês'}">`
    + `<button type="button" ${attr}="${antes}" aria-label="${ano ? 'Ano' : 'Mês'} anterior" title="${ano ? 'Ano' : 'Mês'} anterior">${seta('m15 6-6 6 6 6')}</button>`
    + `<b aria-live="polite">${ano ? mes.slice(0, 4) : `${VB_MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`}</b>`
    + `<button type="button" ${attr}="${depois}" aria-label="Próximo ${nome}" title="Próximo ${nome}"${fim ? ' disabled' : ''}>${seta('m9 6 6 6-6 6')}</button></div>`;
}
// tipo: 'vazio' | 'erro' | 'carregando' (vazio e carregando do padrão v2, quadro "Famílias de subtela", família 6).
// Vazio: o ícone, uma frase (o título) e uma ação (acao: HTML de um botão); o texto, quando vem, fica numa linha
// apagada embaixo. Carregando: o esqueleto com a forma da tela, nunca uma barra genérica. forma: 'lista' (bolinha,
// linha e pílula, como uma linha da lista), 'cartoes' (blocos de cartão) ou 'texto' (linhas de parágrafo); linhas: 1 a 6.
function vbEstadoHtml({ tipo = 'vazio', titulo = '', texto = '', acao = '', icone = '', forma = 'lista', linhas = 3 } = {}) {
  if (tipo === 'carregando') {
    const f = ['lista', 'cartoes', 'texto'].includes(forma) ? forma : 'lista', n = Math.max(1, Math.min(6, Number(linhas) || 3));
    const peca = f === 'cartoes' ? '<i class="vb-sk vb-esq-cartao"></i>' : f === 'texto' ? '<i class="vb-sk vb-esq-texto"></i>'
      : '<span class="vb-esq-lin"><i class="vb-sk vb-esq-av"></i><i class="vb-sk vb-esq-txt"></i><i class="vb-sk vb-esq-pil"></i></span>';
    return `<div class="vb-carregando vb-esq ${f}" role="status" aria-busy="true" aria-label="${safeText(titulo || 'Carregando')}">${peca.repeat(n)}</div>`;
  }
  const frase = titulo || texto, resto = titulo && texto ? texto : '';
  return `<div class="vb-estado ${tipo}" role="${tipo === 'erro' ? 'alert' : 'status'}"><span class="vb-estado-icone">${vbIcone(icone || tipo)}</span>${frase ? `<b>${safeText(frase)}</b>` : ''}${resto ? `<p>${safeText(resto)}</p>` : ''}${acao}</div>`;
}
// V2 · grupo E (pranchas V2-M-Estados e V2-M-*, 16/11/2026): as peças locais .d3m-e-* (CSS em padrao-v2/zm-e-casca.css e
// zm-e-estados.css). Ficam aqui, ao lado de vbEstadoHtml, até subirem para a família comum (.d3m-*).
const D3ME_IC = { vazio: '<path d="M5 12l4 4 10-10"/>', erro: '<path d="M12 7v6M12 17h.01"/>', relogio: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', baixo: '<path d="M6 9l6 6 6-6"/>', depois: '<path d="M9 6l6 6-6 6"/>', alta: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>', bot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9.5 13h.01M14.5 13h.01"/>',
  cifrao: '<path d="M12 4v16M16 8.5c0-1.4-1.8-2.5-4-2.5s-4 1.1-4 2.5 1.8 2.5 4 3 4 1.6 4 3-1.8 2.5-4 2.5-4-1.1-4-2.5"/>', agenda: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', alerta: '<path d="M12 7v6M12 17h.01"/>', lapis: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', certo: '<path d="M5 12l4 4 10-10"/>', pessoas: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14 20c0-2.5 1.5-4.5 4-4.5s3 1.5 3 4.5"/>' };
function d3mEIc(nome) { return `<svg viewBox="0 0 24 24" aria-hidden="true">${D3ME_IC[nome] || D3ME_IC.vazio}</svg>`; }
function d3mEEsc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
// Botão do estado: cheio (o primeiro passo do vazio) ou de contorno (sec: "Tentar de novo" do erro). attrs: onclick, data-*.
function d3mEEstadoBtn(rotulo, attrs = '', sec = false) { return `<button type="button" class="d3m-e-estado-btn${sec ? ' sec' : ''}" ${attrs}>${d3mEEsc(rotulo)}</button>`; }
// Estado de uma área (prancha V2-M-Estados). tipo: 'vazio' | 'erro' | 'carregando'. forma: 'lista' | 'quadro' | 'grade' |
// 'ficha' (o esqueleto de carregando tem a forma da tela; linhas: quantas linhas ou blocos). acao: HTML de d3mEEstadoBtn.
// vidro: direto no vidro fumê (letra clara). grande: a área principal da tela. icone: 'vazio' | 'erro' | 'relogio'.
function d3mEEstado({ tipo = 'vazio', forma = 'lista', titulo = '', texto = '', acao = '', icone = '', linhas = 4, vidro = false, grande = false } = {}) {
  const f = ['lista', 'quadro', 'grade', 'ficha'].includes(forma) ? forma : 'lista';
  if (tipo === 'carregando') {
    const n = Math.max(1, Math.min(12, Number(linhas) || 4)), o = (c) => `<i class="d3m-e-osso ${c}"></i>`;
    const corpo = f === 'quadro' ? [2, 1, 2].map((k) => `<span>${o('rot')}${o('cartao').repeat(k)}</span>`).join('')
      : f === 'grade' ? o('bloco').repeat(Math.max(4, n))
      : f === 'ficha' ? `${o('foto')}<span>${o('t')}${o('s')}${o('b1')}${o('b2')}</span>`
      : `<span>${o('selo')}${o('nome')}${o('fim')}</span>`.repeat(n);
    return `<div class="d3m-e-estado-carregando${vidro ? ' vidro' : ''}" data-forma="${f}" role="status" aria-busy="true" aria-label="${d3mEEsc(titulo || 'Carregando')}">${corpo}</div>`;
  }
  const t = tipo === 'erro' ? 'erro' : 'vazio';
  return `<div class="d3m-e-estado d3m-e-estado-${t}${vidro ? ' vidro' : ''}${grande ? ' grande' : ''}" data-forma="${f}" role="${t === 'erro' ? 'alert' : 'status'}"><span class="d3m-e-estado-ic">${d3mEIc(icone || t)}</span>${titulo ? `<b>${d3mEEsc(titulo)}</b>` : ''}${texto ? `<span>${d3mEEsc(texto)}</span>` : ''}${acao}</div>`;
}
// Cartão de número (pranchas V2-M-Performance e V2-M-IA-Custos): o rótulo e o selo de 24 em cima; embaixo o número de 28
// (com o "/ total" menor em de), a nota curta e, ao lado, o anel (parte do total, 0 a 100) ou a linha (serie).
// tom: 'r' | 'a' | 'g' pinta o número. selo: 't' (tinta) | 'r' | 'a' | 'g' | 'roxo' | 'i' (azul). attrs: vira botão.
function d3mEKpi({ rotulo = '', valor = '0', de = '', sub = '', tom = '', selo = 't', icone = 'agenda', anel = null, serie = null, attrs = '' } = {}) {
  const tag = attrs ? 'button' : 'div';
  const pct = anel == null ? null : Math.max(0, Math.min(100, Math.round(anel)));
  const graf = pct != null ? `<svg class="d3m-e-anel" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17"/><circle cx="22" cy="22" r="17" stroke-dasharray="${(106.8 * pct / 100).toFixed(1)} 106.8"/></svg>`
    : Array.isArray(serie) && serie.length > 1 && typeof d3LinhaSvg === 'function' ? `<span class="d3m-e-kpi-graf">${d3LinhaSvg(serie, { largura: 84, altura: 36 })}</span>` : '';
  return `<${tag}${attrs ? ` type="button" ${attrs}` : ''} class="d3m-e-kpi${tom ? ' ' + tom : ''}"><span class="d3m-e-kpi-topo"><span>${d3mEEsc(rotulo)}</span><span class="d3v-selo" data-k="${d3mEEsc(selo)}">${d3mEIc(icone)}</span></span>`
    + `<span class="d3m-e-kpi-baixo"><span class="d3m-e-kpi-txt"><b class="d3m-e-kpi-v">${valor}${de ? `<small class="d3m-e-kpi-de">${de}</small>` : ''}</b><small class="d3m-e-kpi-sub">${sub}</small></span>${graf}</span></${tag}>`;
}
// Topo da tela no vidro: o título (com a seta que troca de tela dentro do setor, quando há setor), a linha de apoio e as
// ações. setor e atual são os ids do menu lateral ("gestao", "diario"): a lista é a do próprio submenu (d3mETroca).
function d3mETopo({ titulo = '', sub = '', setor = '', atual = '', acoes = '' } = {}) {
  const h = `<span class="d3m-e-h" role="heading" aria-level="2">${d3mEEsc(titulo)}</span>`;
  const tit = setor ? `<details class="d3m-e-troca" ontoggle="if(this.open)d3mETroca(this,'${d3mEEsc(setor)}','${d3mEEsc(atual)}')"><summary title="Trocar de tela">${h}${d3mEIc('baixo')}</summary><div class="d3m-e-pop" role="group" aria-label="Outras telas"></div></details>` : h;
  return `<div class="d3m-e-topo"><div class="d3m-e-tit">${tit}${sub ? `<span class="d3m-e-sub">${d3mEEsc(sub)}</span>` : ''}</div>${acoes ? `<div class="d3m-e-acoes">${acoes}</div>` : ''}</div>`;
}
// A seta do título: as outras telas do setor, as mesmas do submenu do menu lateral (o clique é o do próprio submenu).
function d3mETroca(det, setor, atual) {
  const pop = det?.querySelector?.('.d3m-e-pop'); if (!pop) return;
  const itens = [...document.querySelectorAll(`#vv-sub-${setor} :is(button,a)`)].filter((b) => !b.hidden && (b.textContent || '').trim());
  pop.innerHTML = itens.map((b, i) => `<button type="button" data-troca="${i}"${b.dataset.submodulo === atual ? ' class="on" title="A tela aberta"' : ''}>${d3mEEsc((b.querySelector('b,span')?.textContent || b.textContent || '').trim())}</button>`).join('') || '<span>Use o menu lateral para trocar de tela.</span>';
  pop.onclick = (e) => { const bt = e.target.closest('[data-troca]'); if (!bt) return; det.open = false; itens[Number(bt.dataset.troca)]?.click(); };
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', (e) => { document.querySelectorAll('details.d3m-e-troca[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('details.d3m-e-troca[open]').forEach((d) => { d.open = false; }); });
}
// Confirmação (família 5): ação que dá para desfazer não pergunta (vira "feito" no botão e chama mostrarDesfazer);
// a janela de confirmação é só para apagar. Direção 3 (quadro D3-Fam-Confirmacoes, "Confirmação perigosa"): a lixeira
// vermelha em cima, o título, o texto, o campo "Digite APAGAR" e Cancelar e Apagar (vermelho), que só libera quando a
// palavra está escrita (sem diferença de maiúscula). Esc ou clique fora cancelam, o foco começa no campo e volta para
// onde estava; Enter no campo confirma quando a palavra bate. Devolve Promise<boolean>.
const VB_APAGAR_LIXEIRA = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
function vbConfirmarApagar({ titulo = 'Apagar?', texto = '', rotulo = 'Apagar', palavra = 'APAGAR' } = {}) {
  if (typeof document === 'undefined' || !document.body) return Promise.resolve(false);
  document.getElementById('vb-apagar')?.vbFechar?.(false);
  const exigida = String(palavra || '').trim().toUpperCase();
  return new Promise((resolve) => {
    const foco = document.activeElement;
    const fundo = document.createElement('div');
    fundo.id = 'vb-apagar'; fundo.className = 'vb-apagar';
    fundo.innerHTML = `<div class="vb-apagar-caixa" role="alertdialog" aria-modal="true" aria-labelledby="vb-apagar-t"${texto ? ' aria-describedby="vb-apagar-x"' : ''}>`
      + `<span class="vb-apagar-ic">${VB_APAGAR_LIXEIRA}</span>`
      + `<p class="vb-apagar-t" id="vb-apagar-t">${safeText(titulo)}</p>${texto ? `<p class="vb-apagar-x" id="vb-apagar-x">${safeText(texto)}</p>` : ''}`
      + (exigida ? `<label class="vb-apagar-rot" for="vb-apagar-c">Digite ${safeText(exigida)}</label><input id="vb-apagar-c" class="vb-apagar-c" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false">` : '')
      + `<div class="vb-apagar-acoes"><button type="button" class="vb-apagar-nao">Cancelar</button><button type="button" class="vb-apagar-sim"${exigida ? ' disabled' : ''}>${safeText(rotulo)}</button></div></div>`;
    let fechada = false;
    const campo = fundo.querySelector('.vb-apagar-c'), sim = fundo.querySelector('.vb-apagar-sim');
    const liberado = () => !exigida || String(campo?.value || '').trim().toUpperCase() === exigida;
    campo?.addEventListener('input', () => { sim.disabled = !liberado(); });
    campo?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (liberado()) fechar(true); } });
    const tecla = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); fechar(false); return; }
      if (e.key !== 'Tab') return;
      const ordem = [...fundo.querySelectorAll('input, button')].filter((x) => !x.disabled);
      const a = ordem[0], b = ordem[ordem.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); } else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
    };
    const fechar = (sim) => {
      if (fechada) return; fechada = true;
      window.removeEventListener('keydown', tecla, true);
      fundo.remove();
      if (foco && foco.isConnected && typeof foco.focus === 'function') foco.focus();
      resolve(Boolean(sim));
    };
    fundo.vbFechar = fechar;
    fundo.addEventListener('click', (e) => {
      if (e.target === fundo || e.target.closest?.('.vb-apagar-nao')) fechar(false);
      else if (e.target.closest?.('.vb-apagar-sim') && liberado()) fechar(true);
    });
    window.addEventListener('keydown', tecla, true);
    document.body.append(fundo);
    (campo || fundo.querySelector('.vb-apagar-nao'))?.focus();
  });
}
// Menu de linha (família 2): três pontos que abrem no lugar, no máximo 5 itens, o que apaga por último e em vermelho.
// itens: [{ rotulo, attrs = '' (atributos do botão, ex. 'data-acao="editar"'), perigo = false, desligado = false }].
function vbMenuLinhaHtml({ rotulo = 'Mais opções', itens = [] } = {}) {
  const lista = (Array.isArray(itens) ? itens : []).filter((x) => x && x.rotulo);
  const ordem = lista.filter((x) => !x.perigo).concat(lista.filter((x) => x.perigo));
  if (ordem.length > 5 && typeof console !== 'undefined') console.warn(`[menu de linha] ${ordem.length} itens: o padrão pede no máximo 5.`);
  return `<details class="vb-menu-linha"><summary class="vb-pt3" aria-label="${safeText(rotulo)}" title="${safeText(rotulo)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></summary>`
    + `<div class="vb-menu" role="menu" aria-label="${safeText(rotulo)}">${ordem.map((x) => `<button type="button" role="menuitem" class="vb-mi${x.perigo ? ' vb-mi-apaga' : ''}"${x.attrs ? ' ' + x.attrs : ''}${x.desligado ? ' disabled' : ''}>${safeText(x.rotulo)}</button>`).join('')}</div></details>`;
}
// Formulário (família 4): etapas "1 de N" em pílula (a atual preta, as feitas em verde) e o erro embaixo do campo.
function vbEtapasHtml(nomes = [], atual = 0, { attr = '' } = {}) {
  const lista = (Array.isArray(nomes) ? nomes : []).map(String);
  return `<div class="vb-etapas${lista.length > 4 ? ' muitas' : ''}" role="img" aria-label="Etapa ${Math.min(atual, lista.length - 1) + 1} de ${lista.length}">${lista.map((n, i) => `${i ? '<i aria-hidden="true"></i>' : ''}<span class="vb-etapa${i === atual ? ' atual' : i < atual ? ' feito' : ''}"${attr ? ` ${attr}="${i}"` : ''}><b>${i + 1}</b><em>${safeText(n)}</em></span>`).join('')}</div>`;
}
// Marca (ou limpa, com mensagem vazia) o erro de um campo: borda vermelha, aria-invalid e a frase logo embaixo dele.
function vbErroNoCampo(campo, mensagem = '') {
  if (!campo || typeof document === 'undefined') return null;
  const alvo = campo.type === 'hidden' ? (campo.closest?.('.workflow-field, [role="group"], label') || campo.parentElement) : campo;
  if (!alvo) return null;
  const id = (campo.id || 'campo') + '-erro';
  let aviso = document.getElementById(id);
  if (!mensagem) { aviso?.remove(); campo.removeAttribute?.('aria-invalid'); alvo.classList?.remove('vb-campo-erro'); return null; }
  if (!aviso) { aviso = document.createElement('p'); aviso.id = id; aviso.className = 'vb-erro'; aviso.setAttribute('role', 'alert'); }
  aviso.innerHTML = `<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/></svg>${safeText(mensagem)}`;
  alvo.after(aviso);
  campo.setAttribute?.('aria-invalid', 'true');
  if (campo.type !== 'hidden') { campo.setAttribute?.('aria-describedby', id); campo.classList?.add('vb-campo-erro'); } else alvo.classList?.add('vb-campo-erro');
  return aviso;
}
// Abas (família 1): pílula branca sobre #EAE6DE que desliza até a aba tocada; contador só quando há o que ver (o "0"
// some); passou de 6 abas, o resto vai em "Mais". Vale para toda lista de abas (role="tablist") do mundo, inclusive as
// que os módulos ainda desenham do jeito antigo: a peça não troca o HTML de ninguém, só marca a lista (.vb-abas), esconde
// as abas que sobram (.vb-aba-fora) e põe o menu "Mais" no fim, que clica na aba de verdade (os ouvintes são os de sempre).
// As sete partes do Seu personagem (prancha V2-S-Personagem) e as abas do Meu perfil (V2-S-Perfil-Conquistas, 19/11/2026)
// têm o desenho da prancha e cabem na janela: ficam fora da peça.
const VB_ABAS_FORA = '.v2t-fichas, .ag-faixa, .vv-personagem-abas, .pf2-abas, [aria-orientation="vertical"]';
const VB_ABAS_DONO = '[class*="ofc-"], [class*="snc-"], [class*="prov-"], .spotlight, #spotlight, .spotlight-dialog';
const VB_ABAS_POSICAO = new Map();
const VB_ABAS_MAX = 6;
function vbAbaSelecionada(aba) { return aba.getAttribute('aria-selected') === 'true' || aba.classList.contains('ativa') || aba.classList.contains('active'); }
// Listas de abas com observador de largura. A tela redesenha a lista e o pai continua na página: sem soltar, cada volta
// deixava o observador vivo segurando a lista velha (7 nós e 3 ouvintes por volta, auditoria 15/11/2026).
const VB_ABAS_OBSERVADAS = new Set();
function vbSoltarAbasForaDaTela() {
  for (const l of VB_ABAS_OBSERVADAS) if (!l.isConnected) { l.vbAbasRO?.disconnect(); l.vbAbasRO = null; VB_ABAS_OBSERVADAS.delete(l); }
}
function vbArrumarAbas(raiz = document) {
  if (typeof document === 'undefined' || !document.body?.classList?.contains('mundo')) return;
  vbSoltarAbasForaDaTela();
  for (const lista of raiz.querySelectorAll('[role="tablist"]')) {
    if (lista.matches(VB_ABAS_FORA) || lista.closest(VB_ABAS_DONO)) continue;
    const abas = [...lista.querySelectorAll('[role="tab"]')].filter((a) => !a.closest('.vb-abas-mais'));
    if (abas.length < 2) continue;
    const sel = Math.max(0, abas.findIndex(vbAbaSelecionada));
    const assinatura = `${abas.length}|${sel}|${abas.map((a) => a.textContent).join('|')}`;
    if (lista.vbAbasAssinatura === assinatura) continue;
    lista.vbAbasAssinatura = assinatura;
    if (!lista.dataset.vbAbasChave) lista.dataset.vbAbasChave = lista.getAttribute('aria-label') || lista.id || String(lista.className).split(' ')[0];
    lista.classList.add('vb-abas');
    // A largura muda sem o conteúdo mudar (a coluna do Hoje encolhe ao abrir a Minha sala, a janela muda de tamanho): mede
    // de novo. Sem isto, as abas que não cabiam ficavam cortadas em vez de irem para o "Mais" (confere de 13/11/2026).
    if (!lista.vbAbasRO && typeof ResizeObserver === 'function' && lista.parentElement) {
      let larguraVista = 0;
      lista.vbAbasRO = new ResizeObserver(([e]) => {
        if (!lista.isConnected) { vbSoltarAbasForaDaTela(); return; }
        const w = Math.round(e.contentRect.width); if (!w || w === larguraVista) return;
        const primeira = !larguraVista; larguraVista = w; if (primeira) return;
        lista.vbAbasAssinatura = ''; requestAnimationFrame(() => { try { vbArrumarAbas(lista.parentElement || document); } catch { /* segue */ } });
      });
      lista.vbAbasRO.observe(lista.parentElement); VB_ABAS_OBSERVADAS.add(lista);
    }
    // Contador: só o número que existe; zero não é o que ver.
    for (const aba of abas) for (const n of aba.querySelectorAll('b, em, small, span, i')) {
      if (n.children.length || !/^\(?\d+\)?$/.test(n.textContent.trim())) continue;
      n.classList.add('vb-aba-n');
      n.hidden = Number(n.textContent.replace(/\D/g, '')) === 0;
    }
    // Mais de 6: as 6 primeiras (a selecionada entra no lugar da sexta) e o resto no "Mais". Se nem assim couber (celular),
    // a última que não está selecionada também vai para o "Mais", até a lista caber sem rolar de lado.
    let mais = [...lista.children].find((x) => x.classList?.contains('vb-abas-mais'));
    const vistas = new Set(abas.map((a, i) => i).slice(0, VB_ABAS_MAX));
    if (!vistas.has(sel)) { vistas.delete(VB_ABAS_MAX - 1); vistas.add(sel); }
    const aplicar = () => {
      const fora = abas.map((a, i) => i).filter((i) => !vistas.has(i));
      abas.forEach((a, i) => a.classList.toggle('vb-aba-fora', fora.includes(i)));
      lista.classList.toggle('vb-abas-com-mais', fora.length > 0);
      if (!fora.length) { mais?.remove(); mais = null; return; }
      if (!mais) {
        mais = document.createElement('details'); mais.className = 'vb-abas-mais';
        mais.addEventListener('click', (e) => {
          const ir = e.target.closest?.('[data-vb-aba-ir]'); if (!ir) return;
          e.preventDefault(); mais.open = false;
          const alvo = [...lista.querySelectorAll('[role="tab"]')].filter((a) => !a.closest('.vb-abas-mais'))[Number(ir.dataset.vbAbaIr)];
          alvo?.click(); alvo?.focus?.();
        });
        lista.append(mais);
      }
      mais.innerHTML = `<summary class="vb-abas-mais-btn" aria-label="Mais abas">Mais<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div class="vb-menu" role="menu" aria-label="Mais abas">${fora.map((i) => `<button type="button" role="menuitem" class="vb-mi" data-vb-aba-ir="${i}">${safeText(abas[i].textContent.trim())}</button>`).join('')}</div>`;
    };
    aplicar();
    if (lista.getClientRects().length) {
      const larguraUtil = () => Math.min(lista.clientWidth, lista.parentElement ? lista.parentElement.clientWidth : Infinity);
      // Quadro D3-Celular: antes de mandar aba para o "Mais", as abas apertam (texto menor, a lista na largura toda).
      lista.classList.remove('vb-abas-justas');
      if (lista.scrollWidth > larguraUtil() + 1) lista.classList.add('vb-abas-justas');
      // Apertadas, as abas encolhem e a lista "cabe", mas o texto de cada uma passa da borda (Aprovação no celular: o
      // contador de uma aba colava no nome da seguinte). Aba que não cabe no próprio botão também conta como não caber.
      const naoCabe = () => lista.scrollWidth > larguraUtil() + 1 || abas.some((a) => !a.classList.contains('vb-aba-fora') && a.scrollWidth > a.clientWidth + 1);
      for (let i = abas.length - 1; i >= 0 && naoCabe() && vistas.size > 1; i--) {
        if (i === sel || !vistas.has(i)) continue;
        vistas.delete(i); aplicar();
      }
    }
    // A pílula que desliza: sai de onde estava a última seleção desta mesma lista e vai até a aba de agora.
    const aba = abas[sel];
    if (!aba.getClientRects().length) continue;
    const x = aba.offsetLeft, w = aba.offsetWidth, antes = VB_ABAS_POSICAO.get(lista.dataset.vbAbasChave);
    VB_ABAS_POSICAO.set(lista.dataset.vbAbasChave, { x, w });
    const nova = !lista.classList.contains('vb-abas-desliza');
    if (nova && antes && (antes.x !== x || antes.w !== w)) {
      lista.style.setProperty('--vb-aba-x', antes.x + 'px'); lista.style.setProperty('--vb-aba-w', antes.w + 'px');
      lista.classList.add('vb-abas-desliza'); void lista.offsetWidth;
    }
    lista.classList.add('vb-abas-desliza');
    lista.style.setProperty('--vb-aba-x', x + 'px'); lista.style.setProperty('--vb-aba-w', w + 'px');
  }
}
// ── MOVIMENTOS QUE FALTAVAM (moodboard aprovado, 12/11/2026; Paulo, 13/11/2026: "executa tudo") ─────────────────────────
// 7 · Chip que voa, 8 · Troca de visão e 11 · Cartão vira ficha usam a mesma peça: a transição de vista do navegador
// (View Transitions). Quem tem data-vt="<chave>" e está à vista antes e depois da troca "voa" da posição antiga para a
// nova (a linha da lista vira o cartão do quadro, o chip escolhido vai para a fileira dos escolhidos); o que só existe de
// um lado aparece ou some. Sem suporte no navegador, com "menos movimento" ou com a aba escondida, troca na hora, igual
// a antes. As chaves precisam ser únicas na tela: a repetida fica sem voar (o navegador recusa nome repetido).
const VB_VT_MAX = 48;
function vbVisivelNaTela(el) {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
}
function vbMarcarVoo(raiz) {
  const base = typeof raiz === 'string' ? document.querySelector(raiz) : raiz;
  if (!base) return;
  const usados = new Set();
  for (const el of base.querySelectorAll('[data-vt]')) {
    if (usados.size >= VB_VT_MAX) break;
    const nome = 'vt-' + String(el.dataset.vt).replace(/[^a-zA-Z0-9_-]/g, '_');
    if (usados.has(nome) || !vbVisivelNaTela(el)) continue;
    usados.add(nome); el.style.viewTransitionName = nome;
  }
}
function vbLimparVoo() { for (const el of document.querySelectorAll('[data-vt]')) if (el.style.viewTransitionName) el.style.viewTransitionName = ''; }
// Um voo por vez. A trava fica numa variável, não numa classe no <html>: a classe trocada no <html> fazia o navegador
// recalcular o estilo da página inteira duas vezes a cada troca de aba (sistema leve 2, 26/11/2026).
let vbVoando = false;
function vbTransicao(atualizar, { raiz = document.body, tipo = 'voa' } = {}) {
  const reduzido = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function' || reduzido || document.hidden || vbVoando) {
    atualizar(); return Promise.resolve();
  }
  vbMarcarVoo(raiz);
  vbVoando = true; document.documentElement.dataset.vbVoo = tipo;
  let t;
  try {
    t = document.startViewTransition(() => { vbLimparVoo(); atualizar(); vbMarcarVoo(raiz); });
  } catch { vbLimparVoo(); vbVoando = false; atualizar(); return Promise.resolve(); }
  const fim = () => { vbLimparVoo(); vbVoando = false; delete document.documentElement.dataset.vbVoo; };
  t.finished.then(fim, fim);
  return t.updateCallbackDone.catch(() => {});
}

// 5 · Edita no lugar: a data vira o campo ali mesmo (sem janela). Enter ou sair do campo grava; Esc desiste. Enquanto
// grava, o campo fica "gravando"; deu erro, volta o valor antigo e o erro aparece no próprio lugar.
function vbEditarDataNoLugar(alvo, { valor = '', rotulo = 'Data', aoSalvar } = {}) {
  if (!alvo || alvo.querySelector('input.vb-no-lugar')) return;
  const antes = alvo.innerHTML;
  alvo.classList.add('vb-editando');
  alvo.innerHTML = `<input type="date" class="vb-no-lugar" value="${String(valor || '').slice(0, 10)}" aria-label="${String(rotulo).replace(/"/g, '&quot;')}">`;
  const campo = alvo.querySelector('input');
  let feito = false;
  const voltar = (html = antes) => { alvo.innerHTML = html; alvo.classList.remove('vb-editando', 'vb-gravando'); };
  const gravar = async () => {
    if (feito) return; feito = true;
    const novo = campo.value;
    if (!novo || novo === String(valor || '').slice(0, 10)) { voltar(); return; }
    alvo.classList.add('vb-gravando'); campo.disabled = true;
    try { await aoSalvar?.(novo); alvo.classList.remove('vb-editando', 'vb-gravando'); }
    catch (e) { voltar(); alvo.insertAdjacentHTML('beforeend', `<em class="vb-no-lugar-erro" role="alert">Não gravou: ${String(e?.message || e).replace(/</g, '&lt;')}</em>`); setTimeout(() => alvo.querySelector('.vb-no-lugar-erro')?.remove(), 4000); }
  };
  campo.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); gravar(); } else if (e.key === 'Escape') { e.preventDefault(); feito = true; voltar(); } });
  campo.addEventListener('blur', gravar);
  campo.addEventListener('click', (e) => e.stopPropagation());
  campo.focus(); try { campo.showPicker?.(); } catch { /* sem o seletor do navegador: digita */ }
}

// O clique na data marcada com data-editar-data="prazo|veiculacao" e data-peca="<id>" (linha de Minhas tarefas, linha de
// Demandas): vira o campo ali mesmo e grava pela função de sempre (moverDataDoItem, vybe-agenda.js — a mesma do arrastar
// no calendário, com o aviso do Prazo de Ouro). Depois, "Desfazer" por alguns segundos volta a data antiga.
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('click', (e) => {
  const alvo = e.target.closest?.('[data-editar-data][data-peca]'); if (!alvo || e.target.closest('input')) return;
  const item = typeof findOperationalItem === 'function' ? findOperationalItem(alvo.dataset.peca) : null;
  if (!item || typeof moverDataDoItem !== 'function') return;
  e.preventDefault(); e.stopPropagation();
  const campo = alvo.dataset.editarData === 'prazo' ? 'prazo' : 'veiculacao';
  const pedido = typeof isRequestItem === 'function' && isRequestItem(item);
  const antigo = campo === 'prazo' ? item.prazo_iso : (pedido ? (item.conclusao_iso || item.veiculacao_iso) : item.veiculacao_iso);
  const nomeCampo = campo === 'prazo' ? 'o prazo' : pedido ? 'a conclusão' : 'a veiculação';
  vbEditarDataNoLugar(alvo, { valor: antigo, rotulo: 'Mudar ' + nomeCampo, aoSalvar: async (iso) => {
    await moverDataDoItem(item, campo, iso, { request: pedido });
    const dm = (x) => (x ? `${x.slice(8, 10)}/${x.slice(5, 7)}` : 'sem data');
    if (typeof mostrarDesfazer === 'function') mostrarDesfazer(`${nomeCampo[0].toUpperCase() + nomeCampo.slice(2)} foi para ${dm(iso)}`, () => antigo && moverDataDoItem(item, campo, antigo, { request: pedido }));
  } });
}, true);

// 10 · Cor do humor: a nota (0 a 100) vira a cor do cartão, do vermelho ao verde, e muda devagar quando a nota muda.
// Uso: style="--humor:73" e a classe v2-humor (ou vbHumorAttr(nota)).
function vbHumorAttr(nota) { const n = Math.max(0, Math.min(100, Math.round(Number(nota)))); return Number.isFinite(n) ? ` style="--humor:${n}" data-humor="${n < 40 ? 'ruim' : n < 70 ? 'atencao' : 'bom'}"` : ''; }
if (typeof window !== 'undefined') Object.assign(window, { vbEstadoHtml, vbConfirmarApagar, vbMenuLinhaHtml, vbEtapasHtml, vbErroNoCampo, vbArrumarAbas, vbTransicao, vbEditarDataNoLugar, vbHumorAttr });
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function' && typeof MutationObserver !== 'undefined') {
  let vbAbasPedido = 0;
  const pedirAbas = () => { if (vbAbasPedido) return; vbAbasPedido = requestAnimationFrame(() => { vbAbasPedido = 0; try { vbArrumarAbas(); } catch (e) { console.warn('[abas]', e); } }); };
  const ligar = () => { if (!document.body) return; new MutationObserver(pedirAbas).observe(document.body, { childList: true, subtree: true, characterData: true }); pedirAbas(); };
  if (document.body) ligar(); else document.addEventListener('DOMContentLoaded', ligar, { once: true });
  // Tamanho novo: a pílula volta para cima da aba selecionada (sem deslizar).
  window.addEventListener('resize', () => { document.querySelectorAll('.vb-abas').forEach((l) => { l.vbAbasAssinatura = ''; l.classList.remove('vb-abas-desliza'); VB_ABAS_POSICAO.delete(l.dataset.vbAbasChave); }); pedirAbas(); });
  // Menu de linha e "Mais" das abas: um aberto por vez; clicar fora, escolher um item ou Esc fecha.
  const menus = 'details.vb-menu-linha[open], details.vb-abas-mais[open]';
  document.addEventListener('click', (ev) => {
    const dentro = ev.target?.closest?.('details.vb-menu-linha, details.vb-abas-mais');
    document.querySelectorAll(menus).forEach((d) => { if (d !== dentro) d.open = false; });
    if (dentro && ev.target.closest?.('.vb-mi') && dentro.classList.contains('vb-menu-linha')) dentro.open = false;
  });
  // Gaveta (família 3): toda gaveta fecha por X, Esc ou clique fora. A da peça já fecha (vybe-gaveta.js); estas duas
  // fechavam só pelo X e pelo fundo. Uma janela por cima (apagar, pergunta, portão) recebe o Esc antes.
  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || ev.defaultPrevented || document.querySelector('#vb-apagar, #cli-pergunta, #workflow-modal, ' + menus)) return;
    if (document.getElementById('prod-v2-overlay') && typeof window.closeProductionSheet === 'function') { ev.preventDefault(); window.closeProductionSheet(); return; }
    if (document.querySelector('.manager-command-drawer.open') && typeof closeManagerCommandDrawer === 'function') { ev.preventDefault(); closeManagerCommandDrawer(); }
  });
  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    const aberto = document.querySelector(menus); if (!aberto) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); aberto.open = false; aberto.querySelector('summary')?.focus?.();
  }, true);
}
// Escolha em chip (moodboard 10/11/2026, quadros 17, 21, 30, 39, 49 e 61: "select nativo vira o menu do sistema"): um
// chip com o valor atual e um menu de opções. O valor vai num campo escondido (`campo` = os atributos dele, ex.
// 'name="nasc_mes"' ou 'data-vc-filtro="nicho"'), que dispara `change` como o select fazia: os ouvintes de sempre
// (FormData, aoMudar) continuam iguais. opcoes: [{ valor, nome, n? }]; vazio: a opção "todos"/"nenhum" (valor '');
// grade: colunas do menu (o dia do mês usa 7).
function vbEscolhaHtml({ rotulo = '', valor = '', opcoes = [], campo = '', vazio = '', grade = 0 } = {}) {
  const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const v = String(valor ?? ''), atual = opcoes.find((o) => String(o.valor) === v);
  const nomeAtual = atual ? atual.nome : (vazio || 'Escolha');
  const conta = (n) => (n === undefined || n === null || n === '' ? '' : `<em>${e(n)}</em>`);
  const lista = (vazio ? [{ valor: '', nome: vazio }] : []).concat(opcoes);
  return `<details class="vb-escolha"><summary class="vb-chip${atual ? ' vb-escolha-com' : ''}" aria-label="${e(rotulo)}: ${e(nomeAtual)}">${rotulo ? `<span class="vb-escolha-rotulo">${e(rotulo)}</span>` : ''}<b class="vb-escolha-valor">${e(nomeAtual)}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>`
    + `<input type="hidden" ${campo} value="${e(v)}">`
    + `<div class="vb-escolha-menu${grade ? ' grade' : ''}" role="listbox" aria-label="${e(rotulo)}"${grade ? ` style="--colunas:${Number(grade) || 1}"` : ''}>${lista.map((o) => `<button type="button" role="option" data-vb-escolha="${e(o.valor)}" aria-selected="${String(o.valor) === v}" aria-label="Escolher ${e(o.nome)}${o.n === undefined || o.n === null || o.n === '' ? '' : ` (${e(o.n)})`}"><span>${e(o.nome)}</span>${conta(o.n)}</button>`).join('')}</div></details>`;
}
if (typeof window !== 'undefined') { window.vbEscolhaHtml = vbEscolhaHtml; window.vbCabecalhoHtml = vbCabecalhoHtml; window.vbFecharHtml = vbFecharHtml; window.vbMesHtml = vbMesHtml; window.vbResumoHtml = vbResumoHtml; }
// Um menu aberto por vez: a opção grava no campo escondido e avisa (input e change); clicar fora ou Esc fecha.
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  const fecharEscolhas = (menos) => document.querySelectorAll('details.vb-escolha[open]').forEach((d) => { if (d !== menos) d.open = false; });
  document.addEventListener('click', (ev) => {
    const op = ev.target?.closest?.('.vb-escolha [data-vb-escolha]'), caixa = ev.target?.closest?.('details.vb-escolha');
    fecharEscolhas(op ? null : caixa);
    if (!op || !caixa) return;
    ev.preventDefault();
    const campo = caixa.querySelector(':scope > input[type=hidden]'), valor = op.dataset.vbEscolha, resumo = caixa.querySelector('summary');
    caixa.querySelectorAll('[data-vb-escolha]').forEach((b) => b.setAttribute('aria-selected', String(b === op)));
    const nome = op.querySelector('span')?.textContent || '', alvo = caixa.querySelector('.vb-escolha-valor'); if (alvo) alvo.textContent = nome;
    resumo?.setAttribute('aria-label', `${caixa.querySelector('[role=listbox]')?.getAttribute('aria-label') || ''}: ${nome}`);
    resumo?.classList.toggle('vb-escolha-com', valor !== '');
    resumo?.focus?.();
    if (campo && campo.value !== valor) { campo.value = valor; campo.dispatchEvent(new Event('input', { bubbles: true })); campo.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  // Na captura, antes das janelas: Esc com o menu aberto fecha só o menu.
  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    const aberto = document.querySelector('details.vb-escolha[open]'); if (!aberto) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); aberto.open = false; aberto.querySelector('summary')?.focus?.();
  }, true);
}
// Números que contam (Padrão Vybe): um <b data-vb-contar="463" data-vb-chave="moedas">
// sobe ou desce contando do último valor visto até o novo, como placar de
// jogo. Na primeira vez só guarda o valor; "Reduzir movimento" pula a conta.
function vbAnimarContagens(raiz = document) {
  const parado = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  for (const el of raiz.querySelectorAll('[data-vb-contar][data-vb-chave]')) {
    const novo = Number(el.dataset.vbContar), chave = 'vb-contar:' + el.dataset.vbChave;
    if (!Number.isFinite(novo)) continue;
    let antes = null;
    try { const v = sessionStorage.getItem(chave); antes = v === null ? null : Number(v); sessionStorage.setItem(chave, String(novo)); } catch {}
    if (parado || antes === null || !Number.isFinite(antes) || antes === novo) continue;
    const inicio = performance.now(), dur = Math.min(900, 350 + Math.abs(novo - antes) * 8);
    el.classList.add('vb-contando');
    const passo = (t) => {
      const p = Math.min(1, (t - inicio) / dur), suave = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(antes + (novo - antes) * suave).toLocaleString('pt-BR');
      if (p < 1 && el.isConnected) requestAnimationFrame(passo); else el.classList.remove('vb-contando');
    };
    el.textContent = antes.toLocaleString('pt-BR');
    requestAnimationFrame(passo);
  }
}

// Direção 3 (moodboard 3, aprovado em 13/11/2026): as três peças que se repetem em todas as telas. O CSS mora em
// padrao-v2/0-d3-base.css. Toda tela monta o bloco de ação, os números e os gráficos por aqui, para ficarem iguais.
const d3Esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Bloco de ação laranja: frase curta (até 12 palavras), letra do agente e um botão. attrs vai cru no botão.
function d3AcaoHtml({ frase = '', agente = 'V', botao = '', attrs = '' } = {}) {
  if (!frase) return '';
  return `<section class="d3-acao" aria-label="O que pede ação agora"><span class="d3-acao-av" aria-hidden="true">${d3Esc(String(agente).slice(0, 1).toUpperCase())}</span>`
    + `<span class="d3-acao-frase">${frase}</span>${botao ? `<button type="button" class="d3-acao-btn" ${attrs}>${d3Esc(botao)}</button>` : ''}</section>`;
}

// Frase sem ação (acabamento premium, 15/11/2026): laranja é só para ação. Quando a tela não tem o que pedir, a mesma
// frase do agente vai num cartão branco neutro, sem botão. CSS em padrao-v2/z-acab-textos.css.
function d3NotaHtml({ frase = '', agente = 'V' } = {}) {
  if (!frase) return '';
  return `<section class="d3-nota" role="status"><span class="d3-nota-av" aria-hidden="true">${d3Esc(String(agente).slice(0, 1).toUpperCase())}</span>`
    + `<span class="d3-nota-frase">${frase}</span></section>`;
}
// O bloco certo para a frase: com botão, o laranja; sem botão, a nota branca.
function d3AcaoOuNotaHtml(o = {}) { return o.botao ? d3AcaoHtml(o) : d3NotaHtml(o); }

// Gráfico em linha: valores (e meta opcional) num svg com polyline, ponto só no último valor (ou no índice `ponto`,
// quando o destaque é outro dia). desdeZero: a escala começa no zero (contagem contra uma régua).
function d3LinhaSvg(valores, { meta = null, largura = 120, altura = 32, rotulo = '', ponto = null, desdeZero = false } = {}) {
  const v = (valores || []).map(Number).filter(Number.isFinite);
  if (v.length < 2) return '';
  const todos = [...v, ...(meta != null ? [].concat(meta).map(Number) : []), ...(desdeZero ? [0] : [])];
  const min = Math.min(...todos), max = Math.max(...todos), faixa = max - min || 1, pad = 3;
  const x = (i, n) => pad + (i * (largura - 2 * pad)) / Math.max(1, n - 1);
  const y = (n) => altura - pad - ((n - min) * (altura - 2 * pad)) / faixa;
  const pts = v.map((n, i) => `${x(i, v.length).toFixed(1)},${y(n).toFixed(1)}`);
  let comp = 0;
  for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1].split(',').map(Number), [c, d] = pts[i].split(',').map(Number); comp += Math.hypot(c - a, d - b); }
  const m = meta == null ? '' : Array.isArray(meta)
    ? `<polyline class="meta" points="${meta.map((n, i) => `${x(i, meta.length).toFixed(1)},${y(Number(n)).toFixed(1)}`).join(' ')}"/>`
    : `<polyline class="meta" points="${pad},${y(Number(meta)).toFixed(1)} ${largura - pad},${y(Number(meta)).toFixed(1)}"/>`;
  const iPonto = Number.isInteger(ponto) && ponto >= 0 && ponto < pts.length ? ponto : pts.length - 1;
  const [ux, uy] = pts[iPonto].split(',');
  return `<svg class="d3-graf" viewBox="0 0 ${largura} ${altura}" style="--d3-comp:${Math.ceil(comp)}"${rotulo ? ` role="img" aria-label="${d3Esc(rotulo)}"` : ' aria-hidden="true"'}>${m}<polyline points="${pts.join(' ')}"/><circle cx="${ux}" cy="${uy}" r="3"/></svg>`;
}

// Cartão de número: rótulo curto, valor e, se vier, a mini linha (serie) ou a barra (barra, 0 a 100). tom: r, g ou a.
function d3NumHtml({ rotulo = '', valor = '', tom = '', serie = null, meta = null, barra = null, attrs = '' } = {}) {
  const tag = attrs ? 'button' : 'div';
  const extra = serie ? d3LinhaSvg(serie, { meta }) : barra != null ? `<span class="d3-barra" style="--v:${Math.max(0, Math.min(100, Math.round(barra)))}%"><i></i></span>` : '';
  return `<${tag}${attrs ? ` type="button" ${attrs}` : ''} class="d3-num${tom ? ' ' + tom : ''}"><span class="d3-num-rot">${d3Esc(rotulo)}</span><b class="d3-num-v">${valor}</b>${extra}</${tag}>`;
}

// Séries históricas dos quadros D3 (server/series-historicas.js, tabela vybe_serie_diaria): GET /api/painel?area=series&para=…
// d3Series(para, aoChegar, extra) devolve os dados da área (ou null enquanto lê / sem dado) e lê de novo a cada 5 minutos;
// quando a leitura chega, chama aoChegar (a tela se redesenha). Falhou: null por 5 minutos, sem novo pedido a cada desenho.
// d3SerieValores(serie) → os números de { pontos: [{ dia, valor }] } para o d3LinhaSvg (null com menos de 2 pontos).
const D3_SERIES = {};
function d3Series(para, aoChegar, extra = '') {
  const chave = para + (extra ? '&' + extra : '');
  const c = D3_SERIES[chave] || (D3_SERIES[chave] = { dados: null, lendo: false, em: 0, avisar: null });
  if (typeof aoChegar === 'function') c.avisar = aoChegar;
  if (!c.lendo && Date.now() - c.em > 300000 && typeof fetch === 'function') {
    c.lendo = true;
    fetch('/api/painel?area=series&para=' + encodeURIComponent(para) + (extra ? '&' + extra : ''), { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((d) => {
        c.lendo = false; c.em = Date.now();
        if (d && d.ok) { c.dados = d; if (typeof c.avisar === 'function') { try { c.avisar(d); } catch (e) { console.error('[séries]', e); } } }
        else if (!c.dados) c.dados = { ok: false };
      });
  }
  return c.dados && c.dados.ok ? c.dados : null;
}
function d3SerieValores(serie, { minimo = 2 } = {}) {
  const v = (serie?.pontos || []).map((p) => p?.valor).filter((n) => n != null && Number.isFinite(Number(n))).map(Number);
  return v.length >= minimo ? v : null;
}

// ── MARCAS NO LUGAR DO :has NO BODY (sistema leve 2, 26/11/2026) ────────────────────────────────────────────────────────
// "Gaveta da peça aberta" e "jogo aberto" eram body:has(> #workspace-drawer) e body:has(> #workflow-modal.ofc-xdz) com o
// alvo sem nome à direita (#mundo-hud > :not(.vv-trilho), body > :not(...)): cada vez que o :has mudava, o navegador
// recalculava a página inteira. Agora um observador só dos filhos do body (sem a subárvore) põe a marca no elemento que
// muda: com-gaveta no #mundo-hud e no canto do módulo, com-xadrez no body (lá o alvo são os próprios filhos do body). A
// classe só muda quando o estado muda (toggle com o mesmo valor não mexe no atributo).
function vbMarcasDoCorpo() {
  try {
    const b = document.body; if (!b || !b.classList) return;
    const gaveta = Boolean(b.querySelector(':scope > #workspace-drawer'));
    document.getElementById('mundo-hud')?.classList.toggle('com-gaveta', gaveta);
    for (const c of document.querySelectorAll('.vv-canto-modulo')) c.classList.toggle('com-gaveta', gaveta);
    b.classList.toggle('com-xadrez', Boolean(b.querySelector(':scope > #workflow-modal.ofc-xdz')));
  } catch { /* sem DOM de verdade (testes): nada a marcar */ }
}
if (typeof document !== 'undefined' && document.body && typeof MutationObserver === 'function') {
  try { new MutationObserver(vbMarcasDoCorpo).observe(document.body, { childList: true }); vbMarcasDoCorpo(); } catch { /* sem DOM de verdade */ }
}

// ── KICKER COM BOTÃO: MARCA NO LUGAR DO :has (sistema fluido, 27/11/2026) ─────────────────────────────────────────────────
// O rótulo pequeno (kicker) que leva um botão (o X da janela) escurece só o texto, não o botão (vybe-mundo.css). Antes era
// ":is(kickers):has(button,a,input,select) > :not(…)": com o :has fora da ponta e um alvo sem nome, cada botão ou link que
// entrava em qualquer lugar fazia o navegador recalcular o body inteiro. Medido na demo cheia: 50% a 70% dos elementos
// recalculados em cada troca de módulo vinham dessa regra. Agora a marca vb-kicker-ctl fica no próprio kicker enquanto ele
// tiver um controle dentro. O observador vê só o que entrou e o kicker em volta do que mudou (sem varrer a página), e a
// classe só muda quando o estado muda.
const VB_KICKERS = '.workflow-kicker,.abr-kicker,.workspace-delivery-kicker,.vp-kicker,.focus-next-kicker,.da-command-daily-kicker,.client-module-kicker,.vv-cb-kicker,.auto-kicker,.vc-kicker,.da-today-pulse-kicker,.cadastros-preview-kicker,.brief-kicker,.vv-missoes-kicker,.vv-decorar-kicker,.escolha-kicker,.ai-usage-kicker,.vv-plj-kicker,.vv-personagem-kicker,.sz-kicker,.dr-kicker,.arquivadas-kicker,.vv-tour-kicker,.fc-kicker';
const VB_CONTROLES = 'button,a,input,select';
function vbMarcarKicker(k) {
  const tem = Boolean(k.querySelector(VB_CONTROLES));
  if (k.classList.contains('vb-kicker-ctl') !== tem) k.classList.toggle('vb-kicker-ctl', tem);
}
function vbMarcarKickers(registros) {
  const ver = new Set();
  for (const m of registros || []) {
    const k = m.target?.nodeType === 1 ? m.target.closest?.(VB_KICKERS) : null; if (k) ver.add(k);
    for (const n of m.addedNodes || []) {
      if (n.nodeType !== 1) continue;
      if (n.matches?.(VB_KICKERS)) ver.add(n);
      for (const x of n.querySelectorAll?.(VB_KICKERS) || []) ver.add(x);
    }
  }
  for (const k of ver) if (k.isConnected !== false) vbMarcarKicker(k);
}
if (typeof document !== 'undefined' && document.documentElement && typeof MutationObserver === 'function') {
  try {
    new MutationObserver(vbMarcarKickers).observe(document.documentElement, { childList: true, subtree: true });
    for (const k of document.querySelectorAll(VB_KICKERS)) vbMarcarKicker(k);
  } catch { /* sem DOM de verdade */ }
}

if (typeof globalThis !== 'undefined') Object.assign(globalThis, { d3AcaoHtml, d3LinhaSvg, d3NumHtml, d3Series, d3SerieValores, D3_SERIES, vbMarcasDoCorpo, vbMarcarKickers, VB_KICKERS });

// ── SISTEMA FLUIDO (Paulo, 27/11/2026: "por que nosso sistema não é fluido assim?" — "Sim, ataca") ───────────────────────
// Um ponto só para a navegação: o clique no menu lateral, numa aba ou num cartão que abre a ficha passa por aqui antes de
// chegar a quem trata dele (o mesmo clique, repassado ao mesmo elemento, sem mudar nenhum caminho de antes).
// 1) Troca sem piscar (View Transitions, na mesma página): a tela de antes some e a nova entra num esmaecer curto; o menu
//    lateral fica parado e a marca do item ativo desliza do item de antes para o novo; o cartão clicado cresce até virar
//    a ficha. Os nomes de transição ficam só nesses elementos e só durante a troca (fora dela, nada muda no desenho).
//    Sem suporte no navegador, com "menos movimento", com a aba escondida ou com outra troca no meio: troca na hora.
// 2) Dados antes do clique: passar o mouse (ou o foco) num item do menu já pede o /api/painel daquele módulo; o pedido
//    igual que chega logo depois usa a mesma resposta (uma vez, por até 20 s), e dois pedidos iguais ao mesmo tempo viram
//    um. Gravou numa área (POST), o guardado dela é jogado fora. Com o navegador folgado, os módulos mais usados nesta
//    máquina já vêm buscados. A troca espera até 180 ms pelos dados que ela mesma pediu, e a tela nova entra já cheia.
// 3) Intervalos que dormem (vbIntervalo): com a aba escondida, param; o "quando" de cada um diz se a tela dele está à vista.
const VB_SEL_TELA = '.vv-trilho [data-trilho], .vv-trilho [data-submodulo], .vv-trilho [data-visao-setor], .vv-setor [data-submodulo]';
// As vistas do Painel de trabalho (#pv2-vistas: Semana, Mês, Feed…) ficam de fora: o Mês redesenha o calendário inteiro e,
// medido, a transição deixava a troca 600 ms mais lenta (o navegador pinta a tela duas vezes a mais). Lá a troca segue direta.
const VB_SEL_ABA = '.vb-abas [role="tab"], [data-visao-hoje], .fe-aba[data-fx="ir-aba"]';
// Cartão que vira ficha: o que foi clicado, o cartão em volta (o que cresce) e o destino (o que ele vira).
const VB_VIRA_FICHA = [
  { clique: '[onclick*="abrirClienteDetalhe("]', cartao: '.v2f-linha, .cv2c, .client-card, [data-cliente]', destino: '#panel-cliente-detalhe' },
  { clique: '[onclick*="openItemWorkspace("]', cartao: 'tr, li, .dem-cartao, .vv-demanda', destino: '#workspace-drawer' },
];
function vbPodeVoar() {
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function' || document.hidden || vbVoando) return false;
  return !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function vbAtivoDoTrilho() {
  const l = [...document.querySelectorAll('.vv-trilho [aria-current]')].filter((el) => el.getClientRects().length);
  return l[l.length - 1] || null;
}
// UMA TROCA = UMA PINTURA (Paulo, 28/11/2026: "os módulos parece que piscam um atrás do outro quando clico para abrir ou
// vou trocando"). Filmado quadro a quadro: a transição tirava a foto do "depois" logo depois do clique, antes de a tela
// nova existir. A janela do módulo chega depois (o arquivo dele baixa sob demanda, os dados chegam do /api/painel), então
// a foto era o Hoje por baixo (ou o "Carregando…") e a tela de verdade entrava em seguida, cada uma com a sua animação:
// Clientes → Hoje vazio → Finanças → gráficos se desenhando. Agora a foto do "depois" só é tirada com a tela nova pronta:
// nenhum pedido da página aberto desde o clique (nem arquivo sob demanda: vbEsperarNaTroca) e o DOM parado por
// VB_QUIETO_MS. Enquanto espera, o navegador continua mostrando a tela de antes (parada, inteira). Se não ficar pronta em
// VB_PRONTO_MS, não há transição: a tela entra direto como estiver (o esqueleto) e se completa quando os dados chegarem.
const VB_NA_TROCA = new Set(); // { t, p }: pedidos da página e arquivos sob demanda, com a hora em que começaram
const VB_PRONTO_MS = 450;
// O prazo conta espera (rede, arquivo), não trabalho do processador: medido com CPU 4x, só desenhar o módulo já levava
// 300 ms e a transição era pulada sem o dado ter tido tempo de chegar. Cada olhada conta no máximo VB_OLHADA_MS; o tempo
// em que a página estava ocupada desenhando não gasta o prazo. VB_TETO_MS é o limite de relógio, para nunca prender a tela.
const VB_OLHADA_MS = 32;
const VB_TETO_MS = 1200;
const VB_QUIETO_MS = 48;
let vbUltimaResposta = 0; // quem respondeu ainda vai desenhar (o json, o pintar): o silêncio conta a partir daí
function vbAgora() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }
function vbEsperarNaTroca(p) {
  if (!p || typeof p.then !== 'function') return p;
  const x = { t: vbAgora(), p }; VB_NA_TROCA.add(x);
  const s = () => { VB_NA_TROCA.delete(x); vbUltimaResposta = vbAgora(); }; p.then(s, s);
  return p;
}
function vbEsperarPronto(troca) {
  if (typeof MutationObserver !== 'function' || !document.body) return Promise.resolve(true);
  return new Promise((ok) => {
    let mexeu = vbAgora(), id = 0, ultima = vbAgora(), espera = 0, desde = troca.desde;
    const mo = new MutationObserver((rs) => { for (const r of rs) if (r.addedNodes.length || r.removedNodes.length) { mexeu = vbAgora(); return; } });
    mo.observe(document.body, { childList: true, subtree: true });
    const fim = (pronto) => { mo.disconnect(); clearTimeout(id); ok(pronto); };
    const olhar = () => {
      if (troca.morta) return fim(false);
      const agora = vbAgora();
      if (desde !== troca.desde) { desde = troca.desde; espera = 0; } // clique novo na mesma troca: a espera recomeça
      espera += Math.min(agora - ultima, VB_OLHADA_MS); ultima = agora;
      const aberto = [...VB_NA_TROCA].some((x) => x.t >= troca.desde);
      if (!aberto && agora - Math.max(mexeu, vbUltimaResposta) >= VB_QUIETO_MS) return fim(true);
      if (espera >= VB_PRONTO_MS || agora - troca.desde >= VB_TETO_MS) return fim(false);
      id = setTimeout(olhar, 16);
    };
    id = setTimeout(olhar, 16);
  });
}
// A troca em andamento. Clique novo de troca enquanto a tela nova ainda não ficou pronta (a foto do "depois" ainda não
// foi tirada): vale o último, dentro da MESMA troca. O clique vai para o item novo e a espera recomeça; a tela do meio
// nunca chega a ser desenhada (só a última aparece). Já com a animação correndo, a troca de antes é pulada e o clique novo
// abre a sua (pente fino, 27/11/2026: o segundo clique não se perde).
let vbTrocaAtual = null;
function vbPularTroca() {
  const v = vbTrocaAtual; if (!v) return false;
  v.morta = true; vbTrocaAtual = null; vbVoando = false;
  try { v.t?.skipTransition?.(); } catch { /* já terminou */ }
  return true;
}
function vbTrocarTela(atualizar, { tipo = 'tela' } = {}) {
  if (!vbPodeVoar()) { atualizar(); return Promise.resolve(false); }
  const postos = new Map();
  const por = (el, nome) => { if (!el || postos.has(el) || [...postos.values()].includes(nome)) return; el.style.viewTransitionName = nome; postos.set(el, nome); };
  const tirar = () => { for (const el of postos.keys()) el.style.viewTransitionName = ''; postos.clear(); };
  const marcar = (depois) => {
    const trilho = document.querySelector('.vv-trilho');
    if (tipo === 'tela' && trilho) { por(trilho, 'vb-trilho'); por(vbAtivoDoTrilho(), 'vb-trilho-ativo'); }
  };
  marcar(false);
  vbVoando = true; document.documentElement.dataset.vbVoo = tipo;
  const troca = { morta: false, t: null, pronta: false, desde: vbAgora(), atualizar };
  const fim = () => {
    tirar();
    if (vbTrocaAtual === troca || !vbTrocaAtual) { vbVoando = false; delete document.documentElement.dataset.vbVoo; }
    if (vbTrocaAtual === troca) vbTrocaAtual = null;
  };
  let t;
  try {
    t = document.startViewTransition(() => {
      tirar(); if (troca.morta) return undefined;
      troca.desde = vbAgora(); troca.rodou = true; troca.atualizar();
      return vbEsperarPronto(troca).then((pronto) => {
        troca.pronta = true;
        if (troca.morta) return;
        // A transição é a entrada da tela: as animações de entrada de dentro dela não rodam por cima (vbCalarEntradas).
        vbCalarEntradas(document, true);
        if (!pronto) { try { t.skipTransition(); } catch { /* já terminou */ } return; }
        marcar(true);
      });
    });
  } catch { fim(); atualizar(); return Promise.resolve(false); }
  troca.t = t; vbTrocaAtual = troca;
  t.finished.then(fim, fim);
  return t.updateCallbackDone.then(() => true, () => true);
}
// Animação de entrada só na primeira vez (mesma regra, 28/11/2026). Medido: cada redesenho por dado novo (innerHTML do
// módulo inteiro), cada volta de uma tela escondida (o display volta e o CSS reinicia a animação) e cada janela aberta
// por baixo de uma transição refaziam a entrada (deslize da janela, gráfico se desenhando, Hoje subindo). Uma animação
// CSS finita que nasce (1) durante uma troca, (2) num redesenho de algo que já estava na tela ou (3) num elemento que já
// fez a entrada uma vez termina na hora (Animation.finish, antes de o quadro ser pintado): a tela aparece já no lugar. As
// infinitas (esqueleto, pulsos) e as do menu, da listinha do setor, dos avisos e do tour seguem iguais.
const VB_SEM_REGRA = '.vv-trilho, .vv-setor, .sx-mais-folha, #toast, .vv-tour-raiz, [role="tooltip"]';
const VB_JA_ENTROU = new WeakSet();
const VB_ANIM_VISTA = new WeakSet();
function vbEntradaDe(a) {
  if (!a || typeof CSSAnimation === 'undefined' || !(a instanceof CSSAnimation) || a.playState === 'finished') return null;
  const el = a.effect?.target;
  if (!el || el.nodeType !== 1 || el === document.documentElement || a.effect.pseudoElement) return null;
  const tempo = a.effect.getComputedTiming?.();
  if (!tempo || !Number.isFinite(tempo.endTime)) return null;
  return el.closest?.(VB_SEM_REGRA) ? null : el;
}
function vbCalarEntradas(raiz, tudo = false) {
  let lista = [];
  try { lista = raiz === document ? document.getAnimations() : raiz.getAnimations({ subtree: true }); } catch { return 0; }
  let n = 0;
  for (const a of lista) {
    if (VB_ANIM_VISTA.has(a)) continue;
    // A que já terminou sozinha (a entrada da tela na abertura do painel) conta como entrada feita.
    if (a.playState === 'finished' && typeof CSSAnimation !== 'undefined' && a instanceof CSSAnimation && a.effect?.target?.nodeType === 1) { VB_ANIM_VISTA.add(a); VB_JA_ENTROU.add(a.effect.target); continue; }
    const el = vbEntradaDe(a); if (!el) continue;
    VB_ANIM_VISTA.add(a);
    if (tudo || VB_JA_ENTROU.has(el)) { try { a.finish(); n++; } catch { /* sem fim definido */ } }
    VB_JA_ENTROU.add(el);
  }
  return n;
}
// Dado novo troca só o que mudou (mesma regra, 28/11/2026). Medido: a resposta fresca do /api/painel redesenhava o
// módulo inteiro (innerHTML de 600 elementos) com o mesmo conteúdo, e cada redesenho refazia imagens, gráficos e
// animações. vbTrocarConteudo(el, html) monta o HTML novo fora da tela e compara nó a nó com o que está lá: o que é igual
// fica (o mesmo elemento, sem piscar), o que mudou é trocado. Elemento com atributo diferente é trocado inteiro (como
// antes), para não herdar estado que o código pôs nele depois. Na primeira pintura (vazio), é o innerHTML de sempre.
// Nó que outro módulo pôs dentro da tela (ex.: o botão "Gerar relatório", vybe-relatorio.js) leva data-vb-fixo: a troca
// não conta com ele nem o tira (antes ele sumia a cada dado novo e voltava meio segundo depois).
const vbFixo = (n) => n.nodeType === 1 && typeof n.hasAttribute === 'function' && n.hasAttribute('data-vb-fixo');
function vbMesclarFilhos(velho, novo) {
  const todos = [...velho.childNodes], fixos = todos.filter(vbFixo);
  const a = fixos.length ? todos.filter((n) => !vbFixo(n)) : todos, b = [...novo.childNodes];
  if (a.length !== b.length) {
    const lugar = fixos.map((f) => { let p = f.previousSibling; while (p && vbFixo(p)) p = p.previousSibling; return [f, p ? a.indexOf(p) : -1]; });
    velho.replaceChildren(...b);
    for (const [f, i] of lugar) { if (i < 0) velho.prepend(f); else if (b[i]?.parentNode === velho) b[i].after(f); }
    return;
  }
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i];
    if (x.isEqualNode(y)) continue;
    if (x.nodeType === 3 && y.nodeType === 3) { x.nodeValue = y.nodeValue; continue; }
    const mesmo = x.nodeType === 1 && y.nodeType === 1 && x.nodeName === y.nodeName && x.attributes.length === y.attributes.length
      && [...y.attributes].every((at) => x.getAttribute(at.name) === at.value) && !/^(INPUT|SELECT|TEXTAREA|OPTION|IMG|VIDEO|CANVAS|IFRAME)$/.test(x.nodeName);
    if (mesmo) vbMesclarFilhos(x, y); else x.replaceWith(y);
  }
}
function vbTrocarConteudo(el, html) {
  if (!el) return;
  if (!el.firstChild || typeof document === 'undefined' || typeof document.createElement !== 'function') { el.innerHTML = html; return; }
  const molde = document.createElement('template');
  molde.innerHTML = html;
  if (!molde.content) { el.innerHTML = html; return; }
  vbMesclarFilhos(el, molde.content);
}
// Quem chama o varredor: no máximo uma vez por quadro, antes da pintura (requestAnimationFrame), e só quando algo grande
// mudou na tela (um redesenho, uma tela que volta, uma troca em andamento).
const VB_REPINTADOS = new Set();
let vbVarrerPedido = 0, vbVarrerTudo = false;
function vbPedirVarredura(tudo = false) {
  vbVarrerTudo = vbVarrerTudo || tudo;
  if (vbVarrerPedido || typeof requestAnimationFrame !== 'function') return;
  vbVarrerPedido = requestAnimationFrame(() => {
    vbVarrerPedido = 0;
    const tudoAgora = vbVarrerTudo || vbVoando; vbVarrerTudo = false;
    for (const el of VB_REPINTADOS) if (el.isConnected) vbCalarEntradas(el, true);
    VB_REPINTADOS.clear();
    vbCalarEntradas(document, tudoAgora);
  });
}
const vbContarElementos = (n) => (n.nodeType === 1 ? 1 + (n.getElementsByTagName ? n.getElementsByTagName('*').length : 0) : 0);
function vbVigiarEntradas(rs) {
  let pedir = false;
  for (const r of rs) {
    if (r.type === 'attributes') { pedir = true; continue; }
    let novos = 0; for (const n of r.addedNodes) novos += vbContarElementos(n);
    if (!novos) continue;
    // Redesenho: o conteúdo de algo que já existia foi trocado (o innerHTML do módulo com dado novo, o "acordar").
    if (r.removedNodes.length && novos >= 20 && r.target?.nodeType === 1) VB_REPINTADOS.add(r.target);
    if (novos >= 20 || vbVoando) pedir = true;
  }
  if (pedir) vbPedirVarredura();
}
// Cartão que vira ficha: sem View Transition (medido, a captura da tela custava ~50 ms num clique que levava ~190). O
// clique segue direto; antes do primeiro quadro com a ficha aberta, a ficha parte do tamanho e do lugar do cartão e cresce
// até o dela (só transform, na placa de vídeo). Sem suporte, com menos movimento ou com a aba escondida: abre como sempre.
function vbTempoDoToken(nome, padrao) {
  try { const v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim(); const n = parseFloat(v); if (n) return /ms$/.test(v) ? n : n * 1000; } catch { /* sem folha */ }
  return padrao;
}
function vbCrescerCartao({ cartao, destino }) {
  if (typeof document === 'undefined' || document.hidden || !cartao?.getBoundingClientRect || typeof requestAnimationFrame !== 'function') return false;
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const de = cartao.getBoundingClientRect();
  if (!de.width || !de.height) return false;
  requestAnimationFrame(() => {
    const el = document.querySelector(destino);
    if (!el || typeof el.animate !== 'function') return;
    const para = el.getBoundingClientRect();
    if (!para.width || !para.height) return;
    const ida = `translate(${Math.round(de.left - para.left)}px, ${Math.round(de.top - para.top)}px) scale(${(de.width / para.width).toFixed(3)}, ${(de.height / para.height).toFixed(3)})`;
    el.animate([{ transformOrigin: '0 0', transform: ida }, { transformOrigin: '0 0', transform: 'none' }],
      { duration: vbTempoDoToken('--d3-mov-medio', 280), easing: getComputedStyle(document.documentElement).getPropertyValue('--d3-curva').trim() || 'ease-out' });
  });
  return true;
}
let vbRepassando = false;
function vbOperacaoDoClique(alvo) {
  if (!alvo?.closest) return null;
  const tela = alvo.closest(VB_SEL_TELA);
  // Com o menu estreito, o ícone do setor só abre a listinha dele (que já tem a própria entrada): não é troca de tela.
  if (tela && tela.matches('[data-trilho^="setor:"]') && !document.body?.classList?.contains('trilho-largo')) return null;
  // A volta ao Hoje já é instantânea (a tela dele fica montada por baixo): a transição só custaria um quadro.
  if (tela && tela.matches('[data-trilho="hoje"]')) return null;
  if (tela) return { tipo: 'tela', el: tela };
  const aba = alvo.closest(VB_SEL_ABA); if (aba) return { tipo: 'aba', el: aba };
  for (const r of VB_VIRA_FICHA) { const el = alvo.closest(r.clique); if (el) return { tipo: 'ficha', el, cartao: el.closest(r.cartao) || el, destino: r.destino }; }
  return null;
}
// Durante a transição o navegador entrega o clique ao <html> (a foto da tela fica por cima de tudo). Esse clique pula a
// troca e, assim que a foto sai, vai para o que está de verdade debaixo do ponteiro, como se a troca não existisse.
function vbCliqueNaFoto(e) {
  const v = vbTrocaAtual;
  if (!v || typeof document === 'undefined' || e.target !== document.documentElement) return false;
  e.preventDefault(); e.stopImmediatePropagation();
  vbPularTroca();
  const x = e.clientX, y = e.clientY;
  const ini = { bubbles: true, cancelable: true, composed: true, view: e.view, detail: e.detail, clientX: x, clientY: y, screenX: e.screenX, screenY: e.screenY, button: 0, buttons: e.buttons };
  const repassar = () => {
    const el = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(x, y) : null;
    if (!el || el === document.documentElement) return;
    vbRepassando = true; try { el.dispatchEvent(new MouseEvent('click', ini)); } finally { vbRepassando = false; }
  };
  Promise.resolve(v.t?.finished).catch(() => {}).then(() => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(repassar) : repassar()));
  return true;
}
function vbInterceptarClique(e) {
  // Só o clique de gente: o .click() que o código dá (atalhos, comandos de voz) segue na hora, como sempre.
  if (vbRepassando || !e.isTrusted || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (vbCliqueNaFoto(e)) return;
  const alvo = e.target, op = vbOperacaoDoClique(alvo);
  if (op?.tipo === 'tela') vbAnotarTela(op.el);
  if (op?.tipo === 'ficha') { vbCrescerCartao(op); return; }
  // Clique novo de troca no meio de outra, antes de a tela nova ficar pronta: vale o último, na mesma troca (a tela do meio
  // não chega a ser desenhada). Com a animação já correndo, a de antes é pulada e este abre a sua.
  const ini0 = { bubbles: true, cancelable: true, composed: true, view: e.view, detail: e.detail, clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY, button: 0, buttons: e.buttons };
  const repassar = () => { vbRepassando = true; try { alvo.dispatchEvent(new MouseEvent('click', ini0)); } finally { vbRepassando = false; } };
  const v = vbTrocaAtual;
  if (op && v && !v.morta && !v.pronta) {
    e.preventDefault(); e.stopImmediatePropagation();
    v.atualizar = repassar; v.desde = vbAgora();
    if (v.t && v.rodou) repassar(); // a troca já está esperando a tela: o item novo entra agora, ainda sem desenhar
    return;
  }
  if (op && vbPularTroca()) { if (!vbPodeVoar()) return; }
  if (!op || !vbPodeVoar() || op.el.matches('a[href], [disabled], [aria-disabled="true"], .trancado') || op.el.closest('a[href]')) return;
  // A aba que já está aberta não troca nada: o clique segue direto.
  if (op.tipo === 'aba' && op.el.matches('[aria-selected="true"], [aria-checked="true"], [aria-current="true"], [aria-pressed="true"]')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  vbTrocarTela(repassar, op);
}

// 2) Dados antes do clique.
const VB_PRE_MS = 20000;
const VB_GUARDADO = new Map(); // chave -> { t, p }: resposta pedida antes, usada uma vez
const VB_NO_AR = new Map();    // chave -> promessa do pedido GET igual em andamento
// O que cada item do menu pede na primeira vez que abre (medido na demo, 27/11/2026). Só o que a página ainda não pediu
// nenhuma vez é pré-buscado: módulo já aberto guarda os próprios dados e não pede de novo, e a pré-busca seria pedido a mais.
// Conferido de novo abrindo cada módulo (28/11/2026): o Comercial pede a aba com o mês e os postos dos Planejamentos vêm de
// acao=operacao. Os endereços antigos (area=comercial e area=planejamentos sozinhos) nunca eram pedidos pela tela: a
// pré-busca deles era pedido a mais. Endereço com data é função (o mês de hoje, na Bahia, como o módulo calcula).
const vbMesDaBahia = () => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bahia', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7); } catch { return new Date().toISOString().slice(0, 7); } };
const VB_DADOS_DE = {
  // Produção fica de fora: os dados dela (area=vybes) já chegam com o Hoje, e pré-buscar de novo era pedido pesado a mais.
  clientes: ['/api/painel?area=clientes'],
  carteira: ['/api/painel?area=carteira'], midia: ['/api/painel?area=midia&acao=carteira'],
  funil: [() => `/api/painel?area=comercial&aba=funil&mes=${vbMesDaBahia()}&periodo=mensal`],
  pacotes: ['/api/painel?area=comercial&aba=pacotes'], orcamentos: ['/api/painel?area=comercial&aba=orcamentos'],
  planejamentos: ['/api/painel?area=planejamentos&acao=operacao'],
  produtividade: ['/api/painel?area=setor_pessoas&aba=produtividade'],
  // O ícone do setor (menu estreito) abre a listinha: quem passa o mouse nele já ganha o módulo mais aberto do setor.
  'setor:clientes': ['/api/painel?area=clientes'],
  'setor:midia': ['/api/painel?area=midia&acao=carteira'], 'setor:financas': ['/api/painel?area=financeiro'],
};
for (const f of ['fin_hoje', 'fin_movimento', 'fin_clientes', 'fin_pessoas', 'fin_assinaturas', 'fin_analise', 'fin_projecao', 'fin_fechamento']) VB_DADOS_DE[f] = ['/api/painel?area=financeiro'];
for (const f of ['onboarding', 'contratos', 'churn']) VB_DADOS_DE[f] = ['/api/painel?area=carteira'];
// Cada setor e os módulos dele que a pré-busca no ocioso enche (o setor que a pessoa não pode abrir vem trancado no menu).
const VB_SETOR_MODULOS = {
  'setor:producao': ['planejamentos'], 'setor:clientes': ['clientes', 'carteira'], 'setor:comercial': ['funil', 'pacotes', 'orcamentos'],
  'setor:financas': ['fin_hoje'], 'setor:midia': ['midia'], 'setor:pessoas': ['produtividade'],
};
const vbEndereco = (u) => (typeof u === 'function' ? u() : u);
// Cada quem lê a própria cópia da resposta (quem não tem clone, como um dublê de teste, recebe a mesma).
const vbCopia = (r) => (r && typeof r.clone === 'function' ? r.clone() : r);
const VB_VISTO = new Set();     // pedidos que a própria página já fez (não a pré-busca)
const VB_PRE_NO_AR = new Set(); // promessas no ar que são pré-busca
let vbPrebuscando = false;
function vbChaveDoPedido(url) {
  try {
    const aqui = typeof location !== 'undefined' ? location.href : 'http://localhost/';
    const u = new URL(String(url), aqui);
    if (u.origin !== new URL(aqui).origin) return '';
    return u.pathname === '/api/painel' && u.searchParams.get('area') ? u.pathname + u.search : '';
  } catch { return ''; }
}
const vbAreaDe = (chave) => { try { return new URL(chave, 'http://x').searchParams.get('area') || ''; } catch { return ''; } };
function vbIdDoItem(el) {
  const d = el?.dataset || {};
  // "Visão geral" na listinha do setor: a visão daquele setor.
  if (d.submodulo === '__visao') { const setor = el.closest?.('[data-setor]')?.dataset?.setor; return setor ? 'visao:' + setor : ''; }
  return d.visaoSetor ? 'visao:' + d.visaoSetor : d.submodulo || d.trilho || '';
}
function vbAnotarTela(el) {
  const id = vbIdDoItem(el); if (!id) return;
  try { const u = JSON.parse(localStorage.getItem('vybe.fluido.usos') || '{}'); u[id] = (u[id] || 0) + 1; localStorage.setItem('vybe.fluido.usos', JSON.stringify(u)); } catch { /* sem armazenamento: só não conta */ }
}
// Ler a resposta também é espera: medido com CPU 4x, o pedido que pegou carona numa pré-busca já pronta não segurava
// nada, e o json() de uma resposta grande levava quase 1 s. A foto saía com o "Carregando…" na tela.
function vbLerNaTroca(r) {
  if (!r || typeof r !== 'object') return r;
  for (const k of ['json', 'text']) {
    const f = r[k]; if (typeof f !== 'function') continue;
    try { r[k] = function vbLer() { return vbEsperarNaTroca(f.apply(r, arguments)); }; } catch { /* resposta sem como trocar o método */ }
  }
  return r;
}
function vbEmbrulharFetch(original) {
  return function vbFetch(rec, op) {
    const url = typeof rec === 'string' || (typeof URL !== 'undefined' && rec instanceof URL) ? String(rec) : rec?.url;
    const chave = vbChaveDoPedido(url);
    if (!chave) return original(rec, op);
    const metodo = String(op?.method || (typeof rec === 'object' && rec?.method) || 'GET').toUpperCase();
    if (metodo !== 'GET') {
      // Gravou: o guardado da área (e das que dependem dela) sai da memória e do cache local (vybe-cache-local.js).
      const areas = vbAreasAfetadas(vbAreaDe(chave));
      for (const k of [...VB_GUARDADO.keys()]) if (areas.includes(vbAreaDe(k))) VB_GUARDADO.delete(k);
      try { globalThis.vbCacheLocal?.invalidar?.(areas); } catch { /* sem cache local: só a memória */ }
      return original(rec, op);
    }
    const daPagina = !vbPrebuscando;
    if (daPagina) VB_VISTO.add(chave);
    // O pedido de verdade. conta = entra na espera da troca (a foto do "depois" só sai com a resposta dele já na tela);
    // a revalidação por trás do cache local não conta: quem segura a troca é o guardado, que chega em milissegundos.
    const rede = (conta) => {
      const carona = (pr) => { if (conta) vbEsperarNaTroca(pr); return pr.then(vbCopia); };
      const g = daPagina && VB_GUARDADO.get(chave);
      if (g) { VB_GUARDADO.delete(chave); if (Date.now() - g.t < VB_PRE_MS) return carona(g.p); }
      const voando = VB_NO_AR.get(chave);
      if (voando) return carona(voando);
      const p = original(rec, op);
      VB_NO_AR.set(chave, p); if (!daPagina) VB_PRE_NO_AR.add(p); else if (conta) vbEsperarNaTroca(p);
      const solta = () => { if (VB_NO_AR.get(chave) === p) VB_NO_AR.delete(chave); VB_PRE_NO_AR.delete(p); };
      p.then(solta, solta);
      return p.then(vbCopia);
    };
    // Cache local (vybe-cache-local.js): só o pedido que o módulo marcou com vbGuardar (ele sabe se repintar quieto
    // quando o dado mudar). O guardado chega na hora; o fresco vem por trás.
    const cl = daPagina && op?.vbGuardar ? globalThis.vbCacheLocal : null;
    if (cl?.servir) {
      const g = VB_GUARDADO.get(chave);
      const naMemoria = VB_NO_AR.has(chave) || Boolean(g && Date.now() - g.t < VB_PRE_MS);
      return vbEsperarNaTroca(cl.servir(chave, rede, { naMemoria })).then(vbLerNaTroca);
    }
    return daPagina ? rede(true).then(vbLerNaTroca) : rede(false);
  };
}
// Gravar numa área muda o que outras mostram: o guardado delas sai junto (memória e cache local).
const VB_DEPENDENTES = {
  clientes: ['carteira', 'planejamentos', 'aprovacoes', 'midia'], carteira: ['clientes', 'comercial'],
  comercial: ['financeiro', 'carteira'], crm: ['comercial'], financeiro: ['comercial'],
  planejamentos: ['aprovacoes'], captacoes: ['aprovacoes'], metas: ['carteira'],
};
function vbAreasAfetadas(area) { return area ? [area, ...(VB_DEPENDENTES[area] || [])] : []; }
// Pede antes; não pede o que a página já pediu alguma vez, nem o que está guardado ou no ar. Só GET, com o mesmo crachá.
function vbPreBuscar(url, buscar = typeof window !== 'undefined' ? window.fetch : null) {
  const chave = vbChaveDoPedido(url);
  if (!chave || !buscar || VB_NO_AR.has(chave) || VB_VISTO.has(chave)) return false;
  const g = VB_GUARDADO.get(chave); if (g && Date.now() - g.t < VB_PRE_MS) return false;
  let p; vbPrebuscando = true;
  try { p = buscar(chave, { credentials: 'same-origin', cache: 'no-store' }); } finally { vbPrebuscando = false; }
  const orig = VB_NO_AR.get(chave) || p;
  VB_GUARDADO.set(chave, { t: Date.now(), p: orig });
  // Pedido que falhou não fica guardado.
  Promise.resolve(orig).then((r) => {
    if (!r || !r.ok) VB_GUARDADO.delete(chave);
    // Quem tem cache local guarda também no disco: a próxima entrada já abre com isto (vybe-cache-local.js).
    try { globalThis.vbCacheLocal?.guardarResposta?.(chave, r); } catch { /* sem cache local */ }
  }, () => VB_GUARDADO.delete(chave));
  return true;
}
function vbPreBuscarItem(el) {
  if (!el || el.classList?.contains('trancado')) return 0;
  const id = vbIdDoItem(el), lista = VB_DADOS_DE[id] || [];
  let n = 0; for (const u of lista) if (vbPreBuscar(vbEndereco(u))) n++;
  return n;
}
function vbPreBuscarMaisUsados(n = 3) {
  let usos = {}; try { usos = JSON.parse(localStorage.getItem('vybe.fluido.usos') || '{}'); } catch { /* sem armazenamento */ }
  const ids = Object.entries(usos).filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, n).map(([id]) => id);
  for (const id of ids) vbPreBuscarItem({ dataset: id.startsWith('visao:') ? { visaoSetor: id.slice(6) } : { trilho: id } });
  return ids;
}

// PRÉ-BUSCA NO OCIOSO DE TODOS OS MÓDULOS (Paulo, 28/11/2026: "abrir na hora com o último dado"). Depois que o Hoje
// assenta, cada módulo que a pessoa pode abrir (o que vem trancado no menu fica de fora) é buscado e guardado no cache
// local, um de cada vez e só com o navegador folgado: requestIdleCallback antes de cada um, e o próximo só sai depois de
// o anterior chegar. Para com a aba escondida (volta quando ela aparecer) e com a rede lenta ou em economia de dados
// (2g/3g, saveData); espera com gente mexendo (clique, tecla, rolagem nos últimos 1,5 s) ou com uma troca de tela no meio.
// Não repete o que está fresco no disco (vbCacheLocal.precisa) nem o que a página já pediu. Sem cache local não roda:
// buscar tudo só para a memória (20 s) seria pedido jogado fora.
const VB_GESTO_MS = 1500;
let vbUltimoGesto = 0;
function vbRedeFolgada(nav = typeof navigator !== 'undefined' ? navigator : null) {
  const c = nav?.connection; if (!c) return true;
  return !c.saveData && !/(^|-)(2g|3g)$/.test(String(c.effectiveType || ''));
}
function vbMotivoParaParar() {
  if (typeof document !== 'undefined' && document.hidden) return 'escondida';
  if (!vbRedeFolgada()) return 'rede';
  return '';
}
const vbOcupado = () => vbVoando || VB_NA_TROCA.size > 0 || Date.now() - vbUltimoGesto < VB_GESTO_MS;
function vbModulosQuePode(raiz = typeof document !== 'undefined' ? document : null) {
  const ids = [];
  for (const el of raiz?.querySelectorAll?.('.vv-trilho [data-trilho]') || []) {
    if (el.classList?.contains('trancado')) continue;
    const id = el.dataset?.trilho || '';
    for (const m of VB_SETOR_MODULOS[id] || (VB_DADOS_DE[id] ? [id] : [])) if (!ids.includes(m)) ids.push(m);
  }
  return ids;
}
let vbPreTudo = null;
function vbPreBuscarTudo({ ocioso, buscar = typeof window !== 'undefined' ? window.fetch : null, raiz } = {}) {
  const cl = globalThis.vbCacheLocal;
  if (vbPreTudo) return vbPreTudo;
  if (!buscar || !cl?.pode) return Promise.resolve({ feitos: 0, motivo: 'sem cache local' });
  const esperar = ocioso || ((f) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 200)));
  const folga = () => new Promise((ok) => esperar(ok));
  vbPreTudo = (async () => {
    const urls = [...new Set(vbModulosQuePode(raiz).flatMap((id) => (VB_DADOS_DE[id] || []).map(vbEndereco)))];
    let feitos = 0;
    for (const u of urls) {
      const chave = vbChaveDoPedido(u);
      if (!chave || !cl.pode(chave) || VB_VISTO.has(chave) || VB_NO_AR.has(chave)) continue;
      for (let i = 0; i < 40; i++) { await folga(); if (vbMotivoParaParar() || !vbOcupado()) break; }
      const motivo = vbMotivoParaParar(); if (motivo) return { feitos, motivo };
      if (!(await cl.precisa(chave))) continue;
      let p; vbPrebuscando = true;
      try { p = buscar(chave, { credentials: 'same-origin', cache: 'no-store' }); } catch { p = null; } finally { vbPrebuscando = false; }
      const r = await Promise.resolve(p).catch(() => null);
      if (r) { await cl.guardarResposta(chave, r); feitos++; }
    }
    return { feitos, motivo: '' };
  })().finally(() => { vbPreTudo = null; });
  return vbPreTudo;
}

// 3) Intervalos que dormem.
const VB_INTERVALOS = new Set();
function vbIntervalo(fn, ms, { quando } = {}) {
  const escondida = () => typeof document !== 'undefined' && document.hidden;
  const t = { ms, id: 0, parado: false,
    // Transmitindo a tela com o Vybe OS fora de vista (vybe-escritorio.js), pinturas de tela esperam a volta.
    tique() { if (escondida() || globalThis.vbTransmitindoFora?.() || (quando && !quando())) return; fn(); },
    ligar() { if (!t.id && !t.parado && !escondida()) t.id = setInterval(t.tique, ms); },
    desligar() { if (t.id) { clearInterval(t.id); t.id = 0; } },
    parar() { t.parado = true; t.desligar(); VB_INTERVALOS.delete(t); } };
  VB_INTERVALOS.add(t); t.ligar();
  return t;
}
function vbAcordarIntervalos() { for (const t of VB_INTERVALOS) if (typeof document !== 'undefined' && document.hidden) t.desligar(); else t.ligar(); }

if (typeof window !== 'undefined' && typeof document !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('click', vbInterceptarClique, true);
  if (typeof window.fetch === 'function' && !window.fetch.vbFluido) { const f = vbEmbrulharFetch(window.fetch.bind(window)); f.vbFluido = true; window.fetch = f; }
  const quer = (e) => { const el = e.target?.closest?.(VB_SEL_TELA); if (el) vbPreBuscarItem(el); };
  document.addEventListener('pointerover', quer, { passive: true });
  document.addEventListener('focusin', quer);
  document.addEventListener('visibilitychange', vbAcordarIntervalos);
  // Vigia das animações de entrada: o que entra ou sai da árvore, o "hidden" de qualquer tela, a classe do body (o Hoje
  // volta por ela) e o display das telas antigas (#painel-…, .container).
  if (typeof MutationObserver === 'function') {
    const ligar = () => {
      if (!document.body) return;
      new MutationObserver(vbVigiarEntradas).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
      const mo = new MutationObserver(vbVigiarEntradas);
      mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      for (const el of document.querySelectorAll('body > [id^="painel-"], body > .container')) mo.observe(el, { attributes: true, attributeFilter: ['style'] });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar, { once: true }); else ligar();
    window.addEventListener('load', () => vbPedirVarredura(), { once: true });
  }
  // Depois que a tela inicial assenta, com o navegador folgado: com cache local, todos os módulos que a pessoa pode
  // abrir (um de cada vez); sem ele, os 3 mais abertos nesta máquina, como antes.
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(ev, () => { vbUltimoGesto = Date.now(); }, { capture: true, passive: true });
  const folga = (f) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 8000 }) : setTimeout(f, 3000));
  const preTudo = () => vbPreBuscarTudo().then((r) => { if (r?.motivo === 'escondida') document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(preTudo, 2000); }, { once: true }); }).catch(() => {});
  window.addEventListener('load', () => setTimeout(() => folga(() => {
    try { const cl = globalThis.vbCacheLocal, e = cl?.estado?.(); if (e && !e.quebrado && e.ctx) preTudo(); else vbPreBuscarMaisUsados(3); } catch { /* segue */ }
  }), 4000), { once: true });
}
if (typeof globalThis !== 'undefined') Object.assign(globalThis, { vbTrocarTela, vbPodeVoar, vbOperacaoDoClique, vbCrescerCartao, vbInterceptarClique, vbEmbrulharFetch, vbChaveDoPedido, vbPreBuscar, vbPreBuscarItem, vbPreBuscarMaisUsados, vbPreBuscarTudo, vbModulosQuePode, vbRedeFolgada, vbAreasAfetadas, vbIntervalo, vbAcordarIntervalos, VB_DADOS_DE, vbEsperarNaTroca, vbEsperarPronto, vbCalarEntradas, vbVigiarEntradas, vbTrocarConteudo, vbLerNaTroca, vbEsperaveis: () => VB_NA_TROCA.size });
