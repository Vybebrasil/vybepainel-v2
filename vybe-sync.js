// vybe-sync.js — espelho operacional: cache, reconciliação incremental e refresh
// Extraído do <script> inline do index.html; carregado em ordem, escopo global preservado.
// ─── Cache operacional e reconciliação incremental ─────────────────────────
// O cache guarda somente dados já normalizados. Ele acelera a abertura, mas nunca
// substitui a conferência com o Monday: a base é reconciliada em segundo plano.
const PRODUCTION_CACHE_KEY = 'vybe_os_production_cache_v2';
const PRODUCTION_CACHE_SCHEMA = 2;
const PRODUCTION_CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
let productionCacheHydrated = false;
let productionCacheSyncing = false;
const OPERATIONAL_MIRROR_API = '/api/operational-mirror';
const OPERATIONAL_MIRROR_VERSION_KEY = 'vybe_os_operational_mirror_version_v1';
let operationalMirrorVersion = Number(localStorage.getItem(OPERATIONAL_MIRROR_VERSION_KEY) || 0);
let operationalMirrorUnavailable = false;
let operationalMirrorTimer = null;
let operationalMirrorRequestRunning = false;
let operationalMirrorFailures = 0;
let operationalMirrorNextAttemptAt = 0;
const OPERATIONAL_MIRROR_VISIBLE_INTERVAL = 15000;
const OPERATIONAL_MIRROR_HIDDEN_INTERVAL = 60000;

// Consultas automáticas só com alguém olhando (Paulo, 19/10/2026: o banco não
// dormia porque cada aba aberta perguntava a cada 15–60 s, de noite também).
// Aba escondida há mais de 3 min ou ninguém mexendo há 20 min: as consultas
// periódicas param. Ao voltar (olhar a aba, mexer o mouse ou o teclado), o
// evento "vybe-retomou" pede tudo de novo na hora. Um lugar só decide.
const PAINEL_PAUSA_ESCONDIDO = 3 * 60 * 1000, PAINEL_PAUSA_PARADO = 20 * 60 * 1000;
let PAINEL_ULTIMO_GESTO = Date.now();
let PAINEL_ESCONDIDO_DESDE = typeof document !== 'undefined' && document.hidden ? Date.now() : 0;
function painelDeveConsultar(agora = Date.now()) {
  if (typeof document !== 'undefined' && document.hidden && PAINEL_ESCONDIDO_DESDE && agora - PAINEL_ESCONDIDO_DESDE > PAINEL_PAUSA_ESCONDIDO) return false;
  return agora - PAINEL_ULTIMO_GESTO <= PAINEL_PAUSA_PARADO;
}
// ABA À VISTA, PESSOA EM OUTRO PROGRAMA: DEVAGAR, MAS NÃO PARA (02/12/2026).
// Quem cria trabalha no Photoshop/Premiere com o Vybe OS aberto no outro
// monitor: olha a lista sem mexer o mouse nela. Com a parada dos 20 minutos, a
// lista congelava e a peça nova só aparecia com F5 (Reriston). Aba visível e
// alguém mexeu nas últimas 3 horas: as peças seguem relidas, de minuto em
// minuto. Aba escondida, ou ninguém há 3 horas (a noite), para como antes.
const PAINEL_PAUSA_DORMINDO = 3 * 60 * 60 * 1000;
const OPERATIONAL_MIRROR_IDLE_INTERVAL = 60000;
function painelConsultaDevagar(agora = Date.now()) {
  if (typeof document !== 'undefined' && document.hidden) return false;
  return agora - PAINEL_ULTIMO_GESTO <= PAINEL_PAUSA_DORMINDO;
}
function painelMarcarGesto() {
  const estavaParado = !painelDeveConsultar();
  PAINEL_ULTIMO_GESTO = Date.now();
  if (estavaParado && typeof window !== 'undefined') window.dispatchEvent(new Event('vybe-retomou'));
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  if (typeof addEventListener === 'function') for (const evento of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(evento, painelMarcarGesto, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { PAINEL_ESCONDIDO_DESDE = Date.now(); return; }
    // A aba já está visível aqui: a pausa se mede por quanto ficou escondida.
    const agora = Date.now();
    const estavaParado = (PAINEL_ESCONDIDO_DESDE && agora - PAINEL_ESCONDIDO_DESDE > PAINEL_PAUSA_ESCONDIDO) || agora - PAINEL_ULTIMO_GESTO > PAINEL_PAUSA_PARADO;
    PAINEL_ESCONDIDO_DESDE = 0; PAINEL_ULTIMO_GESTO = agora;
    if (estavaParado) window.dispatchEvent(new Event('vybe-retomou'));
  });
}

const SYNC_HEALTH_STORAGE_KEY = 'vybe_os_sync_health_last_confirmed_v1';
const SYNC_HEALTH_MAX_AGE = 5 * 60 * 1000;
let syncHealthLastConfirmedAt = Number(localStorage.getItem(SYNC_HEALTH_STORAGE_KEY) || 0);
let syncHealthState = 'checking';
function ensureSyncHealthIndicator() {
  let el = document.getElementById('sync-health-indicator');
  if (el) return el;
  el = document.createElement('button');
  el.type = 'button'; el.id = 'sync-health-indicator'; el.className = 'sync-health-indicator checking';
  el.setAttribute('aria-live','polite');
  el.innerHTML = `<i class="sync-health-dot"></i><span class="sync-health-copy"><b>Conferindo dados</b><span>Verificando a operação…</span></span><span class="sync-health-action">↻ TENTAR</span>`;
  el.addEventListener('click', () => refreshProducao());
  posicionarIndicadorDeSincronia(el, 'checking');
  return el;
}
// Com tudo certo ele fica no cabeçalho, ao lado de "Atualizar": no canto da
// tela cobria o fim das listas. Quando os dados envelhecem ou a sincronia falha
// ele volta para o canto, porque aí precisa ser visto mesmo rolando a tela.
// Muda de pai em vez de só de CSS: o cabeçalho tem backdrop-filter, que prende
// qualquer position:fixed dentro dele.
function posicionarIndicadorDeSincronia(el, state) {
  const refresh = document.getElementById('btn-refresh');
  if (refresh && !['stale', 'error'].includes(state)) {
    if (el.nextElementSibling !== refresh) refresh.before(el);
  } else if (el.parentElement !== document.body) {
    document.body.appendChild(el);
  }
}
function syncHealthClock(timestamp) {
  if (!timestamp) return 'sem confirmação registrada';
  try { return new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date(timestamp)); }
  catch(e) { return 'hora indisponível'; }
}
// Troca o texto sem trocar o nó. `textContent =` tira e põe um nó de texto, e
// isso faz o navegador reconferir todos os `:has()` dos pais (header, body,
// html): cerca de 39 ms de estilo a cada 15 s com a tela parada. Mudar só o
// `data` do nó que já existe não mexe na árvore e sai de graça. Igual: não escreve.
function escreverTextoSemTrocarNo(el, texto) {
  if (!el) return;
  const valor = String(texto);
  const no = el.firstChild;
  if (no && no.nodeType === 3 && !no.nextSibling) { if (no.data !== valor) no.data = valor; return; }
  if (el.textContent !== valor) el.textContent = valor;
}
function setSyncHealth(state='checking', detail='') {
  syncHealthState = state;
  const el = ensureSyncHealthIndicator();
  const title = el.querySelector('b'), message = el.querySelector('.sync-health-copy span'), action = el.querySelector('.sync-health-action');
  const classe = `sync-health-indicator ${state}`;
  if (el.className !== classe) el.className = classe;
  posicionarIndicadorDeSincronia(el, state);
  let t, m, a;
  if (state === 'healthy') {
    syncHealthLastConfirmedAt = Date.now();
    localStorage.setItem(SYNC_HEALTH_STORAGE_KEY, String(syncHealthLastConfirmedAt));
    t = syncHealthClock(syncHealthLastConfirmedAt);
    m = detail || 'Dados confirmados · clique para atualizar';
    a = '↻ Atualizar';
  } else if (state === 'stale') {
    t = 'Atenção · Dados desatualizados';
    m = detail || `Sem confirmação desde ${syncHealthClock(syncHealthLastConfirmedAt)}. Não tome decisões sem atualizar.`;
    a = '↻ Atualizar agora';
  } else if (state === 'error') {
    t = 'Erro de sincronização';
    m = detail || `Última confirmação: ${syncHealthClock(syncHealthLastConfirmedAt)}. A operação pode estar desatualizada.`;
    a = '↻ Tentar agora';
  } else {
    t = 'Conferindo dados';
    m = detail || `Última confirmação: ${syncHealthClock(syncHealthLastConfirmedAt)}`;
    a = '↻ Atualizar';
  }
  escreverTextoSemTrocarNo(title, t);
  escreverTextoSemTrocarNo(message, m);
  escreverTextoSemTrocarNo(action, a);
  if (el.title !== m) el.title = m;
}
function refreshSyncHealthAge() {
  if (syncHealthState === 'error' || syncHealthState === 'checking') return;
  if (!syncHealthLastConfirmedAt || Date.now() - syncHealthLastConfirmedAt > SYNC_HEALTH_MAX_AGE) setSyncHealth('stale');
}
setInterval(refreshSyncHealthAge, 30000);
function cacheSyncLabel(text) {
  const footer = document.getElementById('footer-update');
  if (footer && text) escreverTextoSemTrocarNo(footer, text);
}
function cacheClock(iso) {
  try { return new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit'}).format(new Date(iso)); }
  catch(e) { return ''; }
}
function cachePayloadIsValid(payload) {
  return !!(payload && payload.schema === PRODUCTION_CACHE_SCHEMA && Array.isArray(payload.items) && payload.saved_at && (Date.now() - new Date(payload.saved_at).getTime()) < PRODUCTION_CACHE_MAX_AGE);
}
function loadProductionCache() {
  try {
    const payload = JSON.parse(localStorage.getItem(PRODUCTION_CACHE_KEY) || 'null');
    return cachePayloadIsValid(payload) ? payload : null;
  } catch(e) { return null; }
}
function saveProductionCache() {
  if (!Array.isArray(DADOS_ALL)) return;
  try {
    localStorage.setItem(PRODUCTION_CACHE_KEY, JSON.stringify({
      schema: PRODUCTION_CACHE_SCHEMA,
      saved_at: new Date().toISOString(),
      items: DADOS_ALL,
      status_options: STATUS_OPTIONS
    }));
  } catch(e) {
    console.warn('Cache operacional indisponível:', e);
  }
}
function visibleProductionItems(items, meta) {
  const weeks = meta?.weeks || [];
  return (items || []).filter(item => {
    const refs = [item.veiculacao_iso, item.prazo_iso].filter(Boolean);
    return refs.some(iso => weeks.some(week => iso >= week.startIso && iso <= week.endIso));
  }).map(item => ({...item}));
}
function applyCachedProductionDataset(items, statusOptions=[]) {
  META = calcWeeks();
  HOJE_ISO = META.today_iso;
  updateMonthNav();
  DADOS_ALL = (items || []).map(item => ({...item}));
  DADOS = visibleProductionItems(DADOS_ALL, META);
  if (Array.isArray(statusOptions) && statusOptions.length) STATUS_OPTIONS = statusOptions;
  recalcSemanas();
  syncStatusLegendColors('#status-legend', DADOS_ALL);
  applyOperationalRisk(DADOS);
  applyOperationalRisk(DADOS_ALL);
  DIAS_SEMANAS = META.weeks.map(w => buildDias(w.startIso, w.endIso, META.today_iso));
  DIAS_S1 = DIAS_SEMANAS[0] || [];
  DIAS_S2 = DIAS_SEMANAS[1] || [];
  const badgeS1 = document.getElementById('badge-s1');
  const badgeS2 = document.getElementById('badge-s2');
  const badgeHoje = document.getElementById('badge-hoje');
  if (badgeS1) badgeS1.textContent = `S${META.currentWeekIdx+1} · ${META.weeks[META.currentWeekIdx].startFmt}–${META.weeks[META.currentWeekIdx].endFmt}`;
  if (badgeS2) badgeS2.textContent = `S${META.currentWeekIdx+2} · ${META.week2_start}–${META.week2_end}`;
  if (badgeHoje) badgeHoje.textContent = `Hoje: ${META.today}`;
  const footer = document.getElementById('footer-update');
  if (footer) footer.textContent = `Cache operacional: ${META.generated_at}`;
  const numLabels = ['01','02','03','04','05','06'];
  for (let t=1; t<=6; t++) { const tab=document.getElementById(`tab-s${t}-label`); if (tab) tab.style.display='none'; }
  META.weeks.forEach((week,index) => {
    const n=index+1, tab=document.getElementById(`tab-s${n}-label`), title=document.getElementById(`title-s${n}`);
    if (tab) { tab.textContent=`${numLabels[index]} · ${week.startFmt}–${week.endFmt}`;
      tab.classList.toggle('e-hoje', index===META.currentWeekIdx); tab.style.display=''; }
    if (title) title.textContent=`Clientes — Semana ${numLabels[index]} (${week.startFmt}–${week.endFmt})`;
  });
  const activeTabN = META.currentWeekIdx + 1;
  document.querySelectorAll('.tab-btn').forEach(button => button.classList.remove('active'));
  document.querySelectorAll('.week-panel').forEach(panel => panel.classList.remove('active'));
  document.getElementById(`tab-s${activeTabN}-label`)?.classList.add('active');
  document.getElementById(`panel-week${activeTabN}`)?.classList.add('active');
  currentWeek = activeTabN;
  populateDaySelect(); buildPersonFilter(); renderKPIs(); renderCompactSummary();
  for (let n=1; n<=META.weeks.length; n++) renderWeek(n,currentFilter,currentDayFilter);
  renderOperationalTools(); renderTeam(); applyPanelMode(); renderManagerIntelligence(); renderIdentityOperationalPulse();
}
function hydrateProductionCache() {
  const payload = loadProductionCache();
  if (!payload) return false;
  applyCachedProductionDataset(payload.items, payload.status_options || []);
  productionCacheHydrated = true;
  const time = cacheClock(payload.saved_at);
  cacheSyncLabel(`Cache operacional de ${time || 'agora'} · confirmando o banco Vybe...`);
  showToast('⚡ Cache operacional carregado · confirmando a base própria em segundo plano.', 'info', 3200);
  return true;
}
async function fetchAllItemVersions() {
  const versions=[]; let cursor=null;
  while (true) {
    const query = cursor ? `query($cursor:String!){ next_items_page(limit:200,cursor:$cursor){ cursor items { id updated_at } } }` : `{ boards(ids:[${BOARD_ID}]) { items_page(limit:200) { cursor items { id updated_at } } } }`;
    const data=await mondayQuery(query,cursor?{cursor}:{});
    const page=cursor ? data?.next_items_page : data?.boards?.[0]?.items_page;
    const items=page?.items || [];
    versions.push(...items);
    if (!page?.cursor || items.length < 200) break;
    cursor=page.cursor;
  }
  return versions;
}
async function fetchItemsByIds(ids=[]) {
  const chunks=[];
  for (let index=0; index<ids.length; index+=100) chunks.push(ids.slice(index,index+100));
  const results = await Promise.all(chunks.map(async chunk => {
    const query = `query($ids:[ID!]) { items(ids:$ids) { id name updated_at group { id title } updates(limit:3) { id body created_at creator { name } } column_values(ids:["lista_suspensa_mkmqnjbv","status","lista_suspensa0__1","person","data__1","data"]) { id text value ... on StatusValue { index label_style { color border } updated_at } } } }`;
    const data=await mondayQuery(query,{ids:chunk});
    return data?.items || [];
  }));
  return results.flat();
}
function applyMirrorSnapshot(snapshot) {
  const rawItems = Array.isArray(snapshot?.items) ? snapshot.items : [];
  if (!rawItems.length) return false;
  if (typeof espelhoSomenteObservador === 'function' && espelhoSomenteObservador()) {
    operationalMirrorVersion = Number(snapshot.version || operationalMirrorVersion || 0);
    localStorage.setItem(OPERATIONAL_MIRROR_VERSION_KEY, String(operationalMirrorVersion));
    cacheSyncLabel(`Banco Vybe ativo · réplica Monday observada na versão ${operationalMirrorVersion}`);
    setSyncHealth('healthy', `Banco Vybe é a fonte de verdade · réplica Monday observada às ${syncHealthClock(Date.now())}`);
    return true;
  }
  const meta = calcWeeks();
  const all = processItemsAll(rawItems, meta);
  if (!all.length) return false;
  applyCachedProductionDataset(all, snapshot.status_options || []);
  operationalMirrorVersion = Number(snapshot.version || operationalMirrorVersion || 0);
  localStorage.setItem(OPERATIONAL_MIRROR_VERSION_KEY, String(operationalMirrorVersion));
  saveProductionCache();
  cacheSyncLabel(`Espelho central ativo · versão ${operationalMirrorVersion} · ${all.length} itens no board`);
  setSyncHealth('healthy', `Espelho central confirmado às ${syncHealthClock(Date.now())} · versão ${operationalMirrorVersion}`);
  return true;
}
function applyMirrorChanges(changes = [], version = 0) {
  if (!changes.length) return false;
  if (typeof espelhoSomenteObservador === 'function' && espelhoSomenteObservador()) {
    operationalMirrorVersion = Number(version || operationalMirrorVersion || 0);
    localStorage.setItem(OPERATIONAL_MIRROR_VERSION_KEY, String(operationalMirrorVersion));
    cacheSyncLabel(`Banco Vybe ativo · ${changes.length} mudança${changes.length===1?'':'s'} observada${changes.length===1?'':'s'} na réplica`);
    setSyncHealth('healthy', `Banco Vybe confirmado · réplica Monday observada às ${syncHealthClock(Date.now())}`);
    return true;
  }
  const current = new Map(DADOS_ALL.map(item => [String(item.id), item]));
  changes.forEach(change => {
    const itemId = String(change.item_id || '');
    if (!itemId) return;
    if (change.operation === 'delete') current.delete(itemId);
    else if (change.raw) {
      const processed = processItemsAll([change.raw], calcWeeks())[0];
      if (processed) current.set(itemId, processed);
    }
  });
  applyCachedProductionDataset([...current.values()], STATUS_OPTIONS);
  operationalMirrorVersion = Number(version || operationalMirrorVersion || 0);
  localStorage.setItem(OPERATIONAL_MIRROR_VERSION_KEY, String(operationalMirrorVersion));
  saveProductionCache();
  cacheSyncLabel(`Espelho central ao vivo · ${changes.length} mudança${changes.length===1?'':'s'} aplicada${changes.length===1?'':'s'}`);
  setSyncHealth('healthy', `Espelho central aplicou ${changes.length} mudança${changes.length===1?'':'s'} às ${syncHealthClock(Date.now())}`);
  showToast(`↻ ${changes.length} atualiza${changes.length===1?'ção':'ções'} recebida${changes.length===1?'':'s'} da operação.`, 'ok');
  return true;
}
async function mirrorRequest(path = '') {
  const response = await fetch(`${OPERATIONAL_MIRROR_API}${path}`, { headers: { 'Accept': 'application/json' } });
  if (!response.ok) {
    const error = new Error(`Espelho operacional indisponível (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}
function operationalMirrorRetryDelay() {
  const base = document.hidden ? OPERATIONAL_MIRROR_HIDDEN_INTERVAL : OPERATIONAL_MIRROR_VISIBLE_INTERVAL;
  return Math.min(base * Math.pow(2, Math.max(0, operationalMirrorFailures - 1)), 5 * 60 * 1000);
}
async function pullOperationalMirror(options = {}) {
  const { force = false } = options;
  if (producaoRefreshRunning || operationalMirrorRequestRunning) return false;
  if (!force && Date.now() < operationalMirrorNextAttemptAt) return false;
  operationalMirrorRequestRunning = true;
  try {
    if (typeof espelhoSomenteObservador === 'function' && espelhoSomenteObservador()) {
      // Atualizações locais não precisam produzir um evento no Monday para
      // aparecer nas outras telas. Confirma diretamente a fonte de autoridade.
      await puxarDominio();
      // As solicitações vêm na mesma volta; uma falha delas não derruba a das peças.
      if (typeof puxarDemandas === 'function') await puxarDemandas({ forcar: force }).catch((e) => console.warn('Releitura das solicitações falhou; a lista atual fica.', e?.message || e));
      operationalMirrorFailures = 0;
      operationalMirrorUnavailable = false;
      operationalMirrorNextAttemptAt = 0;
      return true;
    }
    if (!operationalMirrorVersion) {
      const snapshot = await mirrorRequest();
      if (!snapshot?.ready) throw new Error('Espelho operacional ainda não possui uma base confirmada.');
      const applied = applyMirrorSnapshot(snapshot);
      if (typeof espelhoSomenteObservador === 'function' && espelhoSomenteObservador()) await puxarDominio();
      operationalMirrorFailures = 0;
      operationalMirrorUnavailable = false;
      operationalMirrorNextAttemptAt = 0;
      return applied;
    }
    const delta = await mirrorRequest(`?action=delta&since=${encodeURIComponent(operationalMirrorVersion)}`);
    if (delta.requires_snapshot) {
      const snapshot = await mirrorRequest();
      if (!snapshot?.ready) throw new Error('O espelho solicitou uma base completa, mas ainda não está pronto.');
      const applied = applyMirrorSnapshot(snapshot);
      if (typeof espelhoSomenteObservador === 'function' && espelhoSomenteObservador()) await puxarDominio();
      operationalMirrorFailures = 0;
      operationalMirrorUnavailable = false;
      operationalMirrorNextAttemptAt = 0;
      return applied;
    }
    if (Number(delta.version || 0) > operationalMirrorVersion && Array.isArray(delta.changes) && delta.changes.length) {
      const applied = applyMirrorChanges(delta.changes, delta.version);
      if (typeof espelhoSomenteObservador === 'function' && espelhoSomenteObservador()) await puxarDominio();
      operationalMirrorFailures = 0;
      operationalMirrorUnavailable = false;
      operationalMirrorNextAttemptAt = 0;
      return applied;
    }
    if (Number(delta.version || 0) > operationalMirrorVersion) {
      operationalMirrorVersion = Number(delta.version);
      localStorage.setItem(OPERATIONAL_MIRROR_VERSION_KEY, String(operationalMirrorVersion));
    }
    operationalMirrorFailures = 0;
    operationalMirrorUnavailable = false;
    operationalMirrorNextAttemptAt = 0;
    setSyncHealth('healthy', typeof espelhoSomenteObservador === 'function' && espelhoSomenteObservador()
      ? `Banco Vybe confirmado · réplica Monday observada às ${syncHealthClock(Date.now())}`
      : `Espelho central confirmado às ${syncHealthClock(Date.now())} · sem novas mudanças`);
    return true;
  } catch(error) {
    operationalMirrorFailures += 1;
    operationalMirrorUnavailable = true;
    const retryIn = operationalMirrorRetryDelay();
    operationalMirrorNextAttemptAt = Date.now() + retryIn;
    const retrySeconds = Math.max(1, Math.ceil(retryIn / 1000));
    console.warn('Espelho operacional indisponível; mantendo a última base segura.', error.message);
    if (typeof espelhoSomenteObservador === 'function' && espelhoSomenteObservador()) {
      setSyncHealth('error', `Não foi possível atualizar o banco Vybe. Última base segura preservada; nova tentativa em ${retrySeconds}s.`);
      cacheSyncLabel(`Banco Vybe indisponível · última base preservada · nova tentativa em ${retrySeconds}s`);
    } else {
      setSyncHealth('error', `Não foi possível confirmar o espelho agora. Última base segura: ${syncHealthClock(syncHealthLastConfirmedAt)} · nova tentativa em ${retrySeconds}s.`);
      cacheSyncLabel(`Espelho indisponível · última base segura mantida · tentativa automática em ${retrySeconds}s`);
    }
    return false;
  } finally {
    operationalMirrorRequestRunning = false;
  }
}
function startOperationalMirrorFeed() {
  if (operationalMirrorTimer) return;
  const schedule = async (force = false) => {
    // Ninguém olhando: para; "vybe-retomou" (ou a aba visível) recomeça. Aba à
    // vista sem gesto há 20 min: segue, de minuto em minuto (painelConsultaDevagar).
    const devagar = !force && !painelDeveConsultar();
    if (devagar && !painelConsultaDevagar()) { operationalMirrorTimer = null; return; }
    await pullOperationalMirror({ force });
    const cadence = document.hidden ? OPERATIONAL_MIRROR_HIDDEN_INTERVAL : devagar ? OPERATIONAL_MIRROR_IDLE_INTERVAL : OPERATIONAL_MIRROR_VISIBLE_INTERVAL;
    operationalMirrorTimer = setTimeout(() => schedule(false), cadence);
  };
  void schedule(false);
  if (typeof addEventListener === 'function') addEventListener('vybe-retomou', () => {
    operationalMirrorNextAttemptAt = 0;
    if (operationalMirrorTimer) clearTimeout(operationalMirrorTimer);
    operationalMirrorTimer = null;
    void schedule(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      operationalMirrorNextAttemptAt = 0;
      if (operationalMirrorTimer) clearTimeout(operationalMirrorTimer);
      operationalMirrorTimer = null;
      void schedule(true);
    }
  });
}
async function reconcileProductionCache() {
  if (!productionCacheHydrated || productionCacheSyncing || producaoRefreshRunning) return;
  if (typeof fonteDeLeitura === 'function' && fonteDeLeitura() === 'dominio') {
    try { await puxarDominio(); }
    catch (error) { setSyncHealth('error', `Banco Vybe indisponível; cache local preservado. ${error.message}`); }
    return;
  }
  productionCacheSyncing=true;
  try {
    setSyncHealth('checking', 'Cache ativo · conferindo alterações do Monday em segundo plano…');
    cacheSyncLabel('Cache operacional ativo · conferindo alterações do Monday...');
    const remote=await fetchAllItemVersions();
    const localById=new Map(DADOS_ALL.map(item=>[String(item.id),item]));
    const remoteById=new Map(remote.map(item=>[String(item.id),item]));
    const changedIds=remote.filter(item=>!localById.has(String(item.id)) || String(localById.get(String(item.id))?.updated_at||'')!==String(item.updated_at||'')).map(item=>String(item.id));
    const removedIds=[...localById.keys()].filter(id=>!remoteById.has(id));
    if (!changedIds.length && !removedIds.length) {
      cacheSyncLabel(`Dados confirmados agora · ${DADOS_ALL.length} itens do board verificados`);
      setSyncHealth('healthy', `Monday confirmado às ${syncHealthClock(Date.now())} · ${DADOS_ALL.length} itens verificados`);
      return;
    }
    // Um lote excepcionalmente grande usa a carga completa silenciosa como contingência segura.
    if (changedIds.length > 140) { await refreshProducao({silent:true,source:'reconcile'}); return; }
    const changedRaw=await fetchItemsByIds(changedIds);
    const changedProcessed=processItemsAll(changedRaw,META);
    const merged=new Map(DADOS_ALL.map(item=>[String(item.id),item]));
    removedIds.forEach(id=>merged.delete(id));
    changedProcessed.forEach(item=>merged.set(String(item.id),item));
    applyCachedProductionDataset([...merged.values()], STATUS_OPTIONS);
    saveProductionCache();
    cacheSyncLabel(`Dados reconciliados agora · ${changedIds.length} altera${changedIds.length===1?'ção':'ções'} aplicada${changedIds.length===1?'':'s'}`);
    setSyncHealth('healthy', `Monday reconciliado às ${syncHealthClock(Date.now())} · ${changedIds.length} mudança${changedIds.length===1?'':'s'} aplicada${changedIds.length===1?'':'s'}`);
    showToast(`✓ ${changedIds.length} altera${changedIds.length===1?'ção':'ções'} sincronizada${changedIds.length===1?'':'s'} sem recarregar a tela.`, 'ok');
  } catch(error) {
    console.warn('Reconciliação em segundo plano indisponível:', error);
    setSyncHealth('error', `Não foi possível confirmar o Monday. Última base segura: ${syncHealthClock(syncHealthLastConfirmedAt)}.`);
    cacheSyncLabel('Cache operacional ativo · não foi possível confirmar o Monday agora.');
    showToast('Cache local mantido. A conferência com o Monday será tentada novamente na próxima atualização.', 'info', 5200);
  } finally { productionCacheSyncing=false; }
}

// ─── Refresh principal ────────────────────────────────────────────────────
async function refreshProducao(options={}) {
  const { silent=false, source='manual', force=false } = options;
  // Qualquer refresh não explicitamente manual é bloqueado enquanto uma alteração local
  // está sendo confirmada. A mutação deve reconciliar apenas o item editado.
  if (!silent && !force && outboundMutationGuardActive()) {
    cacheSyncLabel(`Alteração de ${outboundMutationGuardLabel || 'uma demanda'} em confirmação · carga integral bloqueada.`);
    setSyncHealth('checking', 'Alteração em confirmação · mantendo o contexto atual.');
    return { suppressed:true, reason:'outbound-mutation-guard' };
  }
  if (producaoRefreshRunning) { showToast('Atualização já está em andamento.', 'info'); return; }
  producaoRefreshRunning = true;
  const btn = document.getElementById('btn-refresh');
  const icon = document.getElementById('refresh-icon');
  const loading = document.getElementById('loading');

  if (!silent) { btn.disabled = true; icon.textContent = '↻'; icon.className = 'spin'; }
  setSyncHealth('checking', silent ? 'Reconciliação de segurança em andamento…' : 'Atualização manual em andamento…');
  const loadingCycle = silent ? null : beginLoadingCycle();
  if (!silent) showToast(fonteDeLeitura() === 'dominio' ? 'Buscando dados do banco Vybe...' : 'Buscando dados do espelho Monday...', 'info', 60000);

  try {
    META = calcWeeks();
    updateMonthNav();
    // O histórico não depende da lista: iniciar em paralelo reduz o tempo percebido de sincronização.
    ACTIVITY_LOGS_CACHE = null;
    const activityLogsPromise = fetchActivityLogs().catch(error => { console.warn('Histórico Vybe indisponível:',error); return null; });
    // A lista de itens é essencial. A legenda de status é complementar: se o relay
    // oscilar nela, preservamos as cores já conhecidas e seguimos com a atualização.
    const [rawItems] = await Promise.all([
      fetchAllItems({silent}),
      fetchStatusOptions().catch(error => {
        console.warn('Legenda de status indisponível nesta sincronização:', error);
        return STATUS_OPTIONS;
      })
    ]);
    DADOS = processItems(rawItems, META);
    DADOS_ALL = processItemsAll(rawItems, META); // todos os itens sem filtro de semana
    // Recalcular após normalizar para garantir que o modo de data ativo é a única
    // referência que decide em qual semana a demanda será exibida.
    recalcSemanas();
    syncStatusLegendColors('#status-legend', DADOS_ALL);
    // Histórico já foi buscado em paralelo à lista; se falhar, os sinais operacionais degradam de forma segura.
    window.ACTIVITY_LOGS = await activityLogsPromise;

    HOJE_ISO = META.today_iso;
    applyOperationalRisk(DADOS);
    applyOperationalRisk(DADOS_ALL);
    // Construir DIAS para cada semana
    DIAS_SEMANAS = META.weeks.map(w => buildDias(w.startIso, w.endIso, META.today_iso));
    // Compat
    DIAS_S1 = DIAS_SEMANAS[0] || [];
    DIAS_S2 = DIAS_SEMANAS[1] || [];

    document.getElementById('badge-s1').textContent = `S${META.currentWeekIdx+1} · ${META.weeks[META.currentWeekIdx].startFmt}–${META.weeks[META.currentWeekIdx].endFmt}`;
    document.getElementById('badge-s2').textContent = `S${META.currentWeekIdx+2} · ${META.week2_start}–${META.week2_end}`;
    document.getElementById('badge-hoje').textContent = `Hoje: ${META.today}`;
    document.getElementById('footer-update').textContent = `Última atualização: ${META.generated_at}`;
    setSyncHealth('healthy', fonteDeLeitura() === 'dominio'
      ? `Banco Vybe confirmado às ${syncHealthClock(Date.now())} · ${DADOS_ALL.length} itens ativos verificados`
      : `Monday confirmado às ${syncHealthClock(Date.now())} · ${DADOS_ALL.length} itens verificados`);

    // Gerar abas e painéis para todas as semanas do mês (4, 5 ou 6).
    const numLabels = ['01','02','03','04','05','06'];
    // Esconder todas as abas primeiro, depois mostrar as que existem.
    for (let t = 1; t <= 6; t++) {
      const el = document.getElementById(`tab-s${t}-label`);
      if (el) el.style.display = 'none';
    }
    META.weeks.forEach((w, i) => {
      const n = i + 1;
      const tabEl = document.getElementById(`tab-s${n}-label`);
      if (tabEl) {
        const isCurrent = i === META.currentWeekIdx;
        tabEl.textContent = `${numLabels[i]} · ${w.startFmt}–${w.endFmt}`;
        tabEl.classList.toggle('e-hoje', Boolean(isCurrent));
        tabEl.style.display = '';
      }
      const titleEl = document.getElementById(`title-s${n}`);
      if (titleEl) titleEl.textContent = `Clientes — Semana ${numLabels[i]} (${w.startFmt}–${w.endFmt})`;
    });

    // Ativar a tab da semana atual automaticamente
    const activeTabN = META.currentWeekIdx + 1;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.week-panel').forEach(p => p.classList.remove('active'));
    const activeTabEl = document.getElementById(`tab-s${activeTabN}-label`);
    if (activeTabEl) activeTabEl.classList.add('active');
    const activePanelEl = document.getElementById(`panel-week${activeTabN}`);
    if (activePanelEl) activePanelEl.classList.add('active');
    currentWeek = activeTabN;

    populateDaySelect();
    buildPersonFilter();
    renderKPIs();
    renderCompactSummary();
    for (let n = 1; n <= META.weeks.length; n++) renderWeek(n, currentFilter, currentDayFilter);
    renderOperationalTools();
    renderTeam();
    applyPanelMode();
    renderManagerIntelligence();
    renderIdentityOperationalPulse();
    // As Solicitações são uma segunda origem do mesmo fluxo e entram em segundo plano
    // para alimentar GESTOR, FOCO e DA CONTROLER sem travar a carga principal.
    if (panelMode === 'gestor' || panelMode === 'foco' || panelMode === 'controler') void ensureDemandasForOperationalViews();

    saveProductionCache();
    startOperationalMirrorFeed();
    // O Atualizar manual chamava a reconciliação do espelho do Monday, que foi
    // desligado e responde 410. O erro deixava o indicador de sincronização
    // "desatualizado" citando o Monday logo depois de uma leitura bem-sucedida.
    // O banco da Vybe já é a fonte; não há base compartilhada para conferir.
    if (!silent) {
      showToast(`✓ ${DADOS.length} itens carregados — ${META.generated_at}`, 'ok');
    }
    else cacheSyncLabel(`Dados reconciliados agora · ${DADOS_ALL.length} itens do board verificados`);
  } catch(e) {
    console.error(e);
    showToast(`Erro: ${e.message}`, 'err', 8000);
    document.getElementById('footer-update').textContent = `Erro ao atualizar — ${e.message}`;
    setSyncHealth('error', `Falha ao atualizar: ${e.message}. Última confirmação: ${syncHealthClock(syncHealthLastConfirmedAt)}.`);
  } finally {
    producaoRefreshRunning = false;
    if (!silent) {
      finishLoadingCycle(loadingCycle);
      btn.disabled = false;
      icon.className = '';
      icon.textContent = '↻';
      // Deixa o estado “Núcleo online” aparecer antes da interface entrar em cena.
      setTimeout(() => {
        if (loadingCycle !== loadingCycleId) return;
        loading.classList.remove('show');
      }, 620);
    }
  }
}
