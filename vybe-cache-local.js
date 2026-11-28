// vybe-cache-local.js — o último dado de cada módulo guardado neste computador (Paulo, 28/11/2026: "faz o que for mais
// profissional, técnico, que não vá foder nada, e arrumar os bugs e deixar o sistema mais leve e fluido").
//
// Como funciona (stale-while-revalidate, em cima da camada de fetch do sistema fluido, vybe-core.js):
// - O pedido GET do /api/painel que o módulo marcou com `vbGuardar: true` (só os que sabem se repintar com dado novo)
//   recebe na hora a última resposta guardada aqui (IndexedDB) e, por trás, o servidor é consultado de novo.
// - Resposta fresca igual à guardada (texto a texto): nada repinta. Diferente: guarda a nova e chama o "atualizar quieto"
//   que o módulo registrou (vbCacheLocal.aoMudar); o módulo relê (pega a fresca na memória, sem ir à rede de novo) e
//   repinta pelo caminho da frente pisca (vbTrocarConteudo), sem "Carregando…" e sem redesenhar tudo.
// - Cada área tem idade de marca (passou dela, aparece a marca discreta "atualizando" até o fresco chegar) e idade máxima
//   (passou dela, o guardado não aparece: espera o servidor, como antes). As de tempo (aprovações, agenda) são curtas.
//
// Segurança (o que fica guardado é dado da operação no disco desta máquina):
// - A chave é o id da pessoa + o endereço. Trocou a pessoa ou saiu (logout): apaga tudo. Versão nova do painel: apaga tudo.
// - 401 apaga tudo (a sessão caiu); 403 apaga a chave (a pessoa perdeu o acesso àquela área).
// - Área de dinheiro (financeiro, Comercial, Mídia Paga, RH) só é guardada para os quatro donos, com validade curta.
// - Nunca guarda: area=vybes (estado vivo do bot), convites/links temporários, chamada, imagens; nem resposta que traga
//   campo de senha, token, segredo ou cookie (o corpo é conferido antes de gravar).
// - Teto de 30 MB: passou, sai o usado há mais tempo.
// - IndexedDB indisponível (aba anônima, Safari privado, cota cheia, erro): tudo segue como antes, direto do servidor.
// Não há Service Worker: o cache é só desta página e só destes pedidos.
(() => {
  const G = typeof globalThis !== 'undefined' ? globalThis : window;
  const BANCO = 'vybe-cache', LOJA = 'respostas', INDICE = 'indice';
  const META = 'vybe.cache.dono'; // de quem e de que versão é o que está guardado (sai junto no logout, vybe-login.js)
  const LIMITE_BYTES = 30 * 1024 * 1024;
  const FRESCO_MS = 20000; // guardado com menos que isso é tratado como fresco: não pergunta de novo ao servidor
  const MIN = 60e3, HORA = 60 * MIN;
  // Por área (e ação, quando a área tem várias): marca = a partir de quando o guardado aparece com "atualizando";
  // max = a partir de quando ele não aparece mais sem o fresco. Decidido por área (Paulo, 28/11/2026):
  // - Aprovações e agenda mudam ao longo do dia: marca logo, e no máximo meio expediente.
  // - Cadastros (clientes, carteira, pessoas, postos dos planejamentos) mudam pouco: marca em 15 min, até 12 h.
  // - Dinheiro (só donos): marca em 5–10 min, até 1–2 h.
  const POLITICA = {
    aprovacoes: { marca: 2 * MIN, max: 4 * HORA },
    captacoes: { marca: 5 * MIN, max: 6 * HORA },
    'planejamentos:operacao': { marca: 15 * MIN, max: 12 * HORA },
    clientes: { marca: 15 * MIN, max: 12 * HORA },
    carteira: { marca: 15 * MIN, max: 12 * HORA },
    setor_pessoas: { marca: 15 * MIN, max: 12 * HORA },
    comercial: { marca: 5 * MIN, max: 2 * HORA, dinheiro: true },
    financeiro: { marca: 5 * MIN, max: 1 * HORA, dinheiro: true },
    'midia:carteira': { marca: 10 * MIN, max: 2 * HORA, dinheiro: true },
    'midia:cliente': { marca: 10 * MIN, max: 2 * HORA, dinheiro: true },
  };
  // Folha e salários (aba RH das Pessoas) contam como dinheiro.
  const ABA_DINHEIRO = /^(rh|folha|salarios?|financas|recebimentos|contas|inadimplencia|caixa|extrato|vales)$/;
  const NUNCA = /^(vybes|escritorio|arquivos|sessao|conta|notificacoes|assistente|agentes|portal)$/;
  const ACAO_NUNCA = /relatorio|convite|link|token|chamada|entrar|foto|imagem|boneco|miniatura/;
  // Campo com cara de segredo em qualquer ponto do JSON: a resposta inteira não é guardada.
  const SEGREDO = /"[^"\\]{0,40}(senha|password|passwd|token|secret|segredo|credencia|cookie|authorization|api_?key|chave_privada)[^"\\]{0,40}"\s*:/i;

  const st = {
    quebrado: false,       // IndexedDB falhou: não tenta mais nesta carga
    db: null, abrindo: null,
    ctx: null,             // { u, dono, v }: quem está e que versão roda
    limpando: Promise.resolve(),
    fresco: new Map(),     // chave -> { corpo, status, t }: resposta nova que acabou de chegar, para o módulo reler uma vez
    ouvintes: [],          // { teste(chave), fn(chave) }
    atualizando: new Set(),// chaves mostradas com o guardado velho, esperando o fresco
    falhou: new Set(),     // chaves cujo fresco não veio (sem rede): a marca diz que é o último guardado
    escritas: 0,
    invalido: new Map(),   // área -> quando foi gravada pela última vez nesta aba: guardado mais velho que isso não serve
  };

  const agora = () => Date.now();
  const versaoDoPainel = () => {
    try { return G.document?.querySelector?.('meta[name="vybe-versao"]')?.content || 'local'; } catch { return 'local'; }
  };
  function lerMeta() { try { return JSON.parse(G.localStorage?.getItem(META) || 'null'); } catch { return null; } }
  function gravarMeta(m) { try { G.localStorage?.setItem(META, JSON.stringify(m)); } catch { /* sem armazenamento: só não lembra */ } }

  function partes(chave) {
    try { const u = new URL(chave, 'http://x'); return { area: u.searchParams.get('area') || '', acao: u.searchParams.get('acao') || '', aba: u.searchParams.get('aba') || '', parte: u.searchParams.get('parte') || '' }; }
    catch { return { area: '', acao: '', aba: '', parte: '' }; }
  }
  function politica(chave) {
    const { area, acao, aba, parte } = partes(chave);
    if (!area || NUNCA.test(area) || (acao && ACAO_NUNCA.test(acao))) return null;
    const p = POLITICA[`${area}:${acao}`] || (acao ? null : POLITICA[area]);
    if (!p) return null;
    return (ABA_DINHEIRO.test(aba) || ABA_DINHEIRO.test(parte)) && !p.dinheiro ? { ...p, dinheiro: true, max: Math.min(p.max, 2 * HORA), marca: Math.min(p.marca, 5 * MIN) } : p;
  }
  function podeGuardarCorpo(txt) { return typeof txt === 'string' && txt.length > 0 && txt.length < 8 * 1024 * 1024 && !SEGREDO.test(txt); }

  // ── IndexedDB (tudo com try/catch: qualquer erro desliga o cache nesta carga e segue sem ele) ──────────────────────────
  function req(r) { return new Promise((ok, falha) => { r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); }); }
  function abrir() {
    if (st.quebrado) return Promise.resolve(null);
    if (st.db) return Promise.resolve(st.db);
    if (st.abrindo) return st.abrindo;
    st.abrindo = new Promise((ok) => {
      let pedido;
      try { pedido = G.indexedDB?.open(BANCO, 1); } catch { pedido = null; }
      if (!pedido) { st.quebrado = true; return ok(null); }
      const desiste = setTimeout(() => { st.quebrado = true; ok(null); }, 1500);
      pedido.onupgradeneeded = () => {
        const db = pedido.result;
        if (!db.objectStoreNames.contains(LOJA)) db.createObjectStore(LOJA, { keyPath: 'k' });
        if (!db.objectStoreNames.contains(INDICE)) db.createObjectStore(INDICE, { keyPath: 'k' });
      };
      pedido.onsuccess = () => { clearTimeout(desiste); st.db = pedido.result; try { st.db.onversionchange = () => { st.db.close(); st.db = null; }; } catch { /* ok */ } ok(st.db); };
      pedido.onerror = pedido.onblocked = () => { clearTimeout(desiste); st.quebrado = true; ok(null); };
    }).finally(() => { st.abrindo = null; });
    return st.abrindo;
  }
  async function transacao(lojas, modo, fn) {
    const db = await abrir(); if (!db) return null;
    try {
      const tx = db.transaction(lojas, modo);
      const feito = new Promise((ok, falha) => { tx.oncomplete = () => ok(true); tx.onerror = tx.onabort = () => falha(tx.error); });
      const r = await fn(tx);
      await feito;
      return r ?? true;
    } catch { st.quebrado = true; return null; }
  }
  async function ler(k) {
    const db = await abrir(); if (!db) return null;
    try { return (await req(db.transaction(LOJA, 'readonly').objectStore(LOJA).get(k))) || null; }
    catch { st.quebrado = true; return null; }
  }
  async function gravar(e) {
    const n = e.corpo.length * 2; // UTF-16 na memória do navegador: conta pelo pior caso
    const ok = await transacao([LOJA, INDICE], 'readwrite', (tx) => {
      tx.objectStore(LOJA).put(e);
      tx.objectStore(INDICE).put({ k: e.k, n, t: e.t, u: e.u });
    });
    if (ok === null) return false;
    if (++st.escritas % 5 === 1) aparar();
    return true;
  }
  async function tocar(k, t) {
    await transacao([LOJA, INDICE], 'readwrite', async (tx) => {
      const e = await req(tx.objectStore(LOJA).get(k)); if (!e) return;
      e.t = t; tx.objectStore(LOJA).put(e);
      const i = await req(tx.objectStore(INDICE).get(k)); if (i) { i.t = t; tx.objectStore(INDICE).put(i); }
    });
  }
  function apagar(k) { return transacao([LOJA, INDICE], 'readwrite', (tx) => { tx.objectStore(LOJA).delete(k); tx.objectStore(INDICE).delete(k); }); }
  // O teto (30 MB): conta pelo índice (só tamanhos, sem trazer os corpos) e tira o usado há mais tempo.
  async function aparar(limite = LIMITE_BYTES) {
    const db = await abrir(); if (!db) return 0;
    let tudo;
    try { tudo = await req(db.transaction(INDICE, 'readonly').objectStore(INDICE).getAll()); } catch { return 0; }
    let total = tudo.reduce((s, x) => s + (x.n || 0), 0);
    if (total <= limite) return 0;
    const fora = [];
    for (const x of tudo.sort((a, b) => a.t - b.t)) { if (total <= limite) break; fora.push(x.k); total -= x.n || 0; }
    await transacao([LOJA, INDICE], 'readwrite', (tx) => { for (const k of fora) { tx.objectStore(LOJA).delete(k); tx.objectStore(INDICE).delete(k); } });
    return fora.length;
  }
  // Apaga tudo: o banco inteiro e a cópia da produção que o vybe-sync.js guarda no localStorage.
  function limparTudo() {
    st.fresco.clear();
    try { G.localStorage?.removeItem('vybe_os_production_cache_v2'); } catch { /* ok */ }
    st.limpando = (async () => {
      if (st.quebrado && !st.db) {
        // Mesmo com o cache desligado nesta carga, tenta apagar o que ficou de outra.
        try { await new Promise((ok) => { const r = G.indexedDB?.deleteDatabase(BANCO); if (!r) return ok(); r.onsuccess = r.onerror = r.onblocked = ok; setTimeout(ok, 1500); }); } catch { /* ok */ }
        return;
      }
      await transacao([LOJA, INDICE], 'readwrite', (tx) => { tx.objectStore(LOJA).clear(); tx.objectStore(INDICE).clear(); });
    })();
    return st.limpando;
  }

  // ── Quem está (chamado na entrada, vybe-init.js, e na saída, vybe-login.js) ─────────────────────────────────────────
  // Pessoa diferente da que guardou, ou versão do painel diferente: apaga tudo antes de qualquer leitura.
  // Antes de a sessão ser conferida (/api/sessao), nada guardado aparece: o pedido vai ao servidor e, se a sessão chegar
  // antes da resposta, o guardado desta pessoa entra na frente (servir). semSessao = já se sabe que ninguém entrou.
  let soltarSessao = null;
  st.sessao = new Promise((ok) => { soltarSessao = ok; });
  st.semSessao = false;
  function entrar(sessao) {
    const u = sessao?.id != null ? String(sessao.id) : '';
    if (!u) { semSessao(); return false; }
    const v = versaoDoPainel();
    const m = lerMeta();
    if (!m || m.u !== u || m.v !== v) limparTudo();
    st.ctx = { u, dono: sessao.dono === true, v };
    st.semSessao = false; st.entrouEm = st.entrouEm || agora();
    gravarMeta({ u, v });
    soltarSessao?.(st.ctx);
    return true;
  }
  function semSessao() { st.ctx = null; st.semSessao = true; try { G.localStorage?.removeItem(META); } catch { /* ok */ } soltarSessao?.(null); return limparTudo(); }
  async function sair() { st.ctx = null; st.semSessao = true; try { G.localStorage?.removeItem(META); } catch { /* ok */ } await Promise.race([limparTudo(), new Promise((ok) => setTimeout(ok, 800))]); }
  const esperarSessao = (ms) => (st.ctx || st.semSessao ? Promise.resolve(st.ctx) : Promise.race([st.sessao, new Promise((ok) => setTimeout(() => ok(null), ms))]));
  // Versão nova publicada (vybe-versao.js): o guardado é da versão de antes.
  function versaoNova() { return limparTudo(); }

  // Gravou numa área (POST, vybe-core.js): o guardado dela e das dependentes sai. A marca na memória vale na hora (a
  // releitura que o módulo faz logo depois de gravar já vai ao servidor); a limpeza do disco vem atrás.
  function invalidar(areas) {
    const lista = (Array.isArray(areas) ? areas : [areas]).filter(Boolean); if (!lista.length) return Promise.resolve(0);
    const t = agora();
    for (const a of lista) st.invalido.set(a, t);
    for (const k of [...st.fresco.keys()]) if (lista.includes(partes(k).area)) st.fresco.delete(k);
    return (async () => {
      const db = await abrir(); if (!db) return 0;
      let tudo; try { tudo = await req(db.transaction(INDICE, 'readonly').objectStore(INDICE).getAll()); } catch { return 0; }
      const fora = tudo.filter((x) => lista.includes(partes(String(x.k).slice(String(x.k).indexOf('|') + 1)).area)).map((x) => x.k);
      if (fora.length) await transacao([LOJA, INDICE], 'readwrite', (tx) => { for (const k of fora) { tx.objectStore(LOJA).delete(k); tx.objectStore(INDICE).delete(k); } });
      return fora.length;
    })();
  }
  const invalidada = (chave, t) => (st.invalido.get(partes(chave).area) || 0) >= t;

  function pode(chave) {
    const c = st.ctx, p = politica(chave);
    if (!c || !p || st.quebrado) return null;
    if (p.dinheiro && !c.dono) return null;
    return p;
  }

  // ── A marca "atualizando" (discreta, no canto do topo; CSS em padrao-v2/cache-local.css) ─────────────────────────────
  function pintarMarca() {
    const d = G.document; if (!d?.body) return;
    const vivo = st.atualizando.size > 0, falhou = !vivo && st.falhou.size > 0;
    let el = d.getElementById('vb-atualizando');
    if (!vivo && !falhou) { if (el) el.hidden = true; return; }
    if (!el) { el = d.createElement('div'); el.id = 'vb-atualizando'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); d.body.append(el); }
    const texto = vivo ? 'atualizando' : 'último dado guardado · sem conexão';
    if (el.dataset.estado !== (vivo ? 'vivo' : 'falhou')) { el.dataset.estado = vivo ? 'vivo' : 'falhou'; el.innerHTML = `<i aria-hidden="true"></i><span>${texto}</span>`; }
    el.hidden = false;
  }

  function avisar(chave) {
    for (const o of st.ouvintes) {
      try { if (o.teste(chave)) o.fn(chave); } catch (e) { console.warn('Cache local: quem repinta falhou.', e?.message); }
    }
  }
  // O módulo diz como se atualizar quieto quando o dado dele mudar. `padrao` é a área (ou área:ação) ou uma função.
  function aoMudar(padrao, fn) {
    const teste = typeof padrao === 'function' ? padrao : (chave) => { const { area, acao } = partes(chave); return padrao === area || padrao === `${area}:${acao}`; };
    st.ouvintes.push({ teste, fn });
  }

  const resposta = (corpo, origem) => new Response(corpo, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Vybe-Cache': origem } });

  // t0 = quando o pedido saiu: se a área foi gravada depois disso, a resposta já é velha e não é guardada.
  async function guardarResposta(chave, r, t0 = agora()) {
    if (!r || invalidada(chave, t0) || !politica(chave)) return;
    // A cópia sai já (antes de quem pediu ler o corpo); a sessão pode ainda estar sendo conferida na entrada.
    let copia = null; if (r.ok) { try { copia = r.clone(); } catch { return; } }
    const c = st.ctx || await esperarSessao(4000), p = pode(chave);
    if (!c || !p) return;
    const k = `${c.u}|${chave}`;
    if (r.status === 401) { await limparTudo(); return; }
    if (r.status === 403) { await apagar(k); return; }
    if (!copia) return;
    let txt; try { txt = await copia.text(); } catch { return; }
    if (st.ctx !== c || invalidada(chave, t0)) return; // a pessoa saiu (ou a área foi gravada) enquanto lia
    if (!podeGuardarCorpo(txt)) { await apagar(k); return; }
    await gravar({ k, u: c.u, v: c.v, chave, corpo: txt, t: agora() });
  }

  // Revalida por trás: igual não faz nada; diferente guarda, deixa a fresca na memória e chama quem repinta.
  function revalidar(chave, e, buscar, comMarca) {
    const k = e.k, c = st.ctx, t0 = agora();
    if (comMarca) { st.atualizando.add(chave); pintarMarca(); }
    let pr; try { pr = Promise.resolve(buscar(false)); } catch (erro) { pr = Promise.reject(erro); }
    return pr.then(async (r) => {
      if (st.ctx !== c) return 'saiu';
      if (invalidada(chave, t0)) return 'gravado'; // gravaram nesta área enquanto ele vinha: quem gravou relê
      st.falhou.delete(chave);
      if (r.status === 401) { await limparTudo(); avisar(chave); return '401'; }
      if (r.status === 403) { await apagar(k); avisar(chave); return '403'; }
      if (!r.ok) { st.falhou.add(chave); return 'erro'; }
      const txt = await r.clone().text();
      if (txt === e.corpo) { await tocar(k, agora()); return 'igual'; }
      if (podeGuardarCorpo(txt)) await gravar({ k, u: c.u, v: c.v, chave, corpo: txt, t: agora() }); else await apagar(k);
      st.fresco.set(chave, { corpo: txt, t: agora() });
      avisar(chave);
      return 'mudou';
    }).catch(() => { st.falhou.add(chave); return 'erro'; })
      .finally(() => { st.atualizando.delete(chave); pintarMarca(); });
  }

  // buscar(conta): o pedido de verdade (pela camada do vybe-core.js); conta = entra na espera da troca de tela.
  async function servir(chave, buscar, { naMemoria = false } = {}) {
    if (!st.ctx && !st.semSessao && !st.quebrado && politica(chave)) return servirAntesDaSessao(chave, buscar);
    const p = pode(chave);
    if (!p) return buscar(true);
    const fr = st.fresco.get(chave);
    if (fr) { st.fresco.delete(chave); if (agora() - fr.t < FRESCO_MS && !invalidada(chave, fr.t)) return resposta(fr.corpo, 'fresco'); }
    if (naMemoria) { const t0 = agora(), r = await buscar(true); guardarResposta(chave, r, t0); return r; }
    const e = await lerValido(chave);
    if (!e) { const t0 = agora(), r = await buscar(true); guardarResposta(chave, r, t0); return r; }
    const idade = agora() - e.t;
    if (idade > FRESCO_MS) revalidar(chave, e, buscar, idade > pode(chave).marca);
    return resposta(e.corpo, 'guardado');
  }
  // O guardado desta pessoa e desta versão, dentro da validade da área; senão null.
  async function lerValido(chave) {
    await st.limpando;
    const c = st.ctx, p = pode(chave); if (!c || !p) return null;
    const e = await Promise.race([ler(`${c.u}|${chave}`), new Promise((ok) => setTimeout(() => ok(null), 250))]);
    if (!e || st.ctx !== c || e.u !== c.u || e.v !== c.v || agora() - e.t > p.max || invalidada(chave, e.t)) return null;
    return e;
  }
  // Pedido que sai antes de a sessão ser conferida (o Hoje pede as aprovações junto com /api/sessao): vai ao servidor na
  // hora; se a sessão chegar primeiro e houver guardado desta pessoa, ele entra e o pedido que já saiu vira a revalidação.
  async function servirAntesDaSessao(chave, buscar) {
    const t0 = agora();
    const rede = Promise.resolve(buscar(true));
    const doDisco = esperarSessao(3000).then((c) => (c && pode(chave) ? lerValido(chave) : null)).catch(() => null);
    const primeiro = await Promise.race([rede.then((r) => ({ r }), (erro) => ({ erro })), doDisco.then((e) => (e ? { e } : rede.then((r) => ({ r }), (erro) => ({ erro }))))]);
    if (primeiro.e) {
      const e = primeiro.e;
      revalidar(chave, e, () => rede, agora() - e.t > pode(chave).marca);
      return resposta(e.corpo, 'guardado');
    }
    if (primeiro.erro) throw primeiro.erro;
    guardarResposta(chave, primeiro.r, t0);
    return primeiro.r;
  }

  // Pré-busca no ocioso (vybe-core.js): guarda sem entregar a ninguém. Não repete o que está fresco (abaixo da marca).
  async function precisa(chave) {
    const p = pode(chave), c = st.ctx; if (!p || !c) return false;
    await st.limpando;
    const e = await ler(`${c.u}|${chave}`);
    return !e || e.v !== c.v || agora() - e.t > p.marca || invalidada(chave, e.t);
  }

  // ── Abertura fria (index.html põe html.vb-frio quando não há nada guardado; CSS em padrao-v2/cache-local.css) ────────
  // Some quando o Hoje está pronto (na tela, com conteúdo e sem "Carregando"), num esmaecer só. Teto: 1 s de espera pelos
  // dados depois da sessão conferida (ou 2,5 s desde a navegação); passou, a tela aparece como estiver. O login (sem
  // sessão) tira a abertura na hora.
  const ABERTURA_DADOS_MS = 1000, ABERTURA_TETO_MS = 2500;
  function hojePronto(d = G.document) {
    if (!d?.body || d.body.classList.contains('auth-pending')) return false;
    const h = d.getElementById('vv-hoje');
    if (!h || !h.getClientRects().length) return false;
    const t = h.textContent || '';
    return t.length > 200 && !/Carregando|Lendo a agenda/.test(t);
  }
  function vigiarAbertura() {
    const d = G.document, html = d?.documentElement;
    if (!html?.classList?.contains('vb-frio')) return;
    const ini = G.performance?.now?.() ?? agora();
    const menos = (() => { try { return G.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
    const sair = (motivo) => {
      html.dataset.vbAbertura = motivo;
      if (menos) { html.classList.remove('vb-frio'); return; }
      html.classList.add('vb-frio-sai');
      setTimeout(() => html.classList.remove('vb-frio', 'vb-frio-sai'), 320);
    };
    const olhar = () => {
      const t = (G.performance?.now?.() ?? agora()) - ini;
      const login = d.getElementById('login-gate');
      if (login && login.getClientRects().length) { html.classList.remove('vb-frio'); html.dataset.vbAbertura = 'login'; return; }
      if (hojePronto(d)) return sair('pronto');
      if (t > ABERTURA_TETO_MS || (st.entrouEm && agora() - st.entrouEm > ABERTURA_DADOS_MS)) return sair('teto');
      setTimeout(olhar, 50);
    };
    olhar();
  }

  const api = { entrar, semSessao, sair, versaoNova, limparTudo, invalidar, pode, politica, servir, guardarResposta, precisa, aoMudar, avisar, aparar,
    estado: () => ({ quebrado: st.quebrado, ctx: st.ctx, atualizando: st.atualizando.size, falhou: st.falhou.size, ouvintes: st.ouvintes.length }),
    _ler: ler, _gravar: gravar, hojePronto, POLITICA, LIMITE_BYTES };
  G.vbCacheLocal = api;
  try { vigiarAbertura(); } catch { /* sem DOM */ }
})();
