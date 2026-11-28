// SAFE: cache local do painel (28/11/2026, vybe-cache-local.js) — o último dado de cada módulo guardado no IndexedDB
// deste computador, servido na hora e revalidado por trás. Confere as regras de segurança (logout, troca de pessoa,
// versão nova, 401/403, dinheiro só de dono, nada de segredo, teto de tamanho), a revalidação (igual não repinta,
// diferente avisa quem repinta), a falha do IndexedDB (cai para o servidor, como antes), a gravação que invalida a área
// e as dependentes, e a pré-busca no ocioso (para com a aba escondida e com economia de dados). Roda com um IndexedDB
// de mentira em memória; não abre navegador, não chama o servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const fonte = ler('vybe-cache-local.js');
const core = ler('vybe-core.js');
const bloco = core.slice(core.indexOf('// ── SISTEMA FLUIDO'));
const esperar = (ms = 0) => new Promise((ok) => setTimeout(ok, ms));
// Espera a condição (o IndexedDB de mentira responde em tarefas, como o de verdade), até 2 s.
const ate = async (f, ms = 2000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await esperar(2); };

// IndexedDB mínimo: open/upgrade, transação que termina quando não há pedido pendente, get/put/delete/clear/getAll.
function idbDeMentira({ quebrado = false } = {}) {
  const bancos = new Map();
  const disparar = (r, fn) => setTimeout(() => {
    try { r.result = fn(); r.onsuccess?.({ target: r }); } catch (e) { r.error = e; r.onerror?.({ target: r }); }
  }, 0);
  function abrirDb(b) {
    return {
      objectStoreNames: { contains: (n) => b.lojas.has(n) },
      createObjectStore: (n, { keyPath }) => { b.lojas.set(n, { keyPath, dados: new Map() }); },
      close() {},
      transaction(nomes, modo) {
        const tx = { oncomplete: null, onerror: null, onabort: null, error: null };
        let pendentes = 0, feito = false;
        const conferir = () => setTimeout(() => { if (!feito && pendentes === 0) { feito = true; tx.oncomplete?.(); } }, 0);
        const pedir = (fn) => { pendentes++; const r = {}; setTimeout(() => { try { r.result = fn(); r.onsuccess?.({ target: r }); } catch (e) { r.error = e; r.onerror?.({ target: r }); } pendentes--; if (pendentes === 0) conferir(); }, 0); return r; };
        tx.objectStore = (n) => {
          const l = b.lojas.get(n); if (!l) throw new Error('loja ' + n);
          return {
            get: (k) => pedir(() => (l.dados.has(k) ? structuredClone(l.dados.get(k)) : undefined)),
            put: (v) => { if (modo !== 'readwrite') throw new Error('readonly'); return pedir(() => { l.dados.set(v[l.keyPath], structuredClone(v)); return v[l.keyPath]; }); },
            delete: (k) => pedir(() => { l.dados.delete(k); }),
            clear: () => pedir(() => { l.dados.clear(); }),
            getAll: () => pedir(() => [...l.dados.values()].map((x) => structuredClone(x))),
            getAllKeys: () => pedir(() => [...l.dados.keys()]),
          };
        };
        conferir();
        return tx;
      },
    };
  }
  return {
    bancos,
    open(nome) {
      if (quebrado) throw new Error('SecurityError: IndexedDB indisponível');
      const r = {};
      setTimeout(() => {
        let b = bancos.get(nome); const novo = !b;
        if (novo) { b = { lojas: new Map() }; bancos.set(nome, b); }
        r.result = abrirDb(b);
        if (novo) r.onupgradeneeded?.({ target: r });
        r.onsuccess?.({ target: r });
      }, 0);
      return r;
    },
    deleteDatabase(nome) { const r = {}; disparar(r, () => { bancos.delete(nome); }); return r; },
  };
}
function armazenamento() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}
function ambiente({ quebrado = false, idb, localStorage } = {}) {
  const c = vm.createContext({
    URL, Response, Promise, Date, JSON, Math, Map, Set, Array, Object, String, Number, Boolean, RegExp, Error, structuredClone,
    setTimeout, clearTimeout, console,
    indexedDB: idb || idbDeMentira({ quebrado }), localStorage: localStorage || armazenamento(),
  });
  vm.runInContext(fonte, c);
  return { c, cl: c.vbCacheLocal, idb: c.indexedDB, ls: c.localStorage };
}
const resp = (corpo, status = 200) => new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
// Lê tudo o que está no banco (pelo próprio módulo: _ler por chave) — aqui pelas chaves do índice do IDB de mentira.
const chaves = (idb) => [...(idb.bancos.get('vybe-cache')?.lojas.get('respostas')?.dados.keys() || [])];
const CLI = '/api/painel?area=clientes';
const FIN = '/api/painel?area=financeiro';

test('guarda a resposta e serve o guardado na próxima vez, com a revalidação por trás', async () => {
  const { cl, idb } = ambiente();
  cl.entrar({ id: 7, dono: false });
  await cl.guardarResposta(CLI, resp({ ok: true, clientes: ['A'] }));
  assert.deepEqual(chaves(idb), ['7|' + CLI]);
  let pedidos = 0;
  const r = await cl.servir(CLI, () => { pedidos++; return Promise.resolve(resp({ ok: true, clientes: ['A'] })); });
  assert.equal(r.headers.get('X-Vybe-Cache'), 'guardado');
  assert.deepEqual(await r.json(), { ok: true, clientes: ['A'] });
  assert.equal(pedidos, 0, 'guardado com menos de 20 s é fresco: não pergunta de novo');
});

test('logout e troca de usuário apagam o cache inteiro', async () => {
  const { cl, idb, ls } = ambiente();
  cl.entrar({ id: 1, dono: true });
  await cl.guardarResposta(CLI, resp({ ok: true }));
  ls.setItem('vybe_os_production_cache_v2', '{"x":1}');
  assert.equal(chaves(idb).length, 1);
  cl.entrar({ id: 2, dono: false }); // outra pessoa no mesmo computador
  await ate(() => chaves(idb).length === 0);
  assert.equal(chaves(idb).length, 0, 'a troca de pessoa apaga tudo');
  assert.equal(ls.getItem('vybe_os_production_cache_v2'), null, 'a cópia da produção no localStorage sai junto');
  await cl.guardarResposta(CLI, resp({ ok: true }));
  assert.equal(chaves(idb).length, 1);
  await cl.sair();
  assert.equal(chaves(idb).length, 0, 'logout apaga tudo');
  assert.equal(ls.getItem('vybe.cache.dono'), null);
  const r = await cl.servir(CLI, () => Promise.resolve(resp({ ok: 'rede' })));
  assert.deepEqual(await r.json(), { ok: 'rede' }, 'sem sessão nada guardado aparece');
});

test('nova versão do app apaga o cache (versao.json mudou, ou a meta da página é outra)', async () => {
  const ls = armazenamento(), idb = idbDeMentira();
  const a = ambiente({ idb, localStorage: ls });
  a.cl.entrar({ id: 1 });
  await a.cl.guardarResposta(CLI, resp({ ok: true }));
  assert.equal(chaves(idb).length, 1);
  await a.cl.versaoNova();
  assert.equal(chaves(idb).length, 0, 'vybe-versao.js viu versão nova: apaga');
  await a.cl.guardarResposta(CLI, resp({ ok: true }));
  // Recarregou com outra versão publicada: a meta guardada diz a versão de antes.
  ls.setItem('vybe.cache.dono', JSON.stringify({ u: '1', v: 'versao-velha' }));
  const b = ambiente({ idb, localStorage: ls });
  b.cl.entrar({ id: 1 });
  await ate(() => chaves(idb).length === 0);
  assert.equal(chaves(idb).length, 0);
});

test('401 apaga o cache inteiro e 403 apaga a chave', async () => {
  const { cl, idb } = ambiente();
  cl.entrar({ id: 1, dono: true });
  await cl.guardarResposta(CLI, resp({ ok: true }));
  await cl.guardarResposta('/api/painel?area=carteira', resp({ ok: true }));
  assert.equal(chaves(idb).length, 2);
  await cl.guardarResposta(CLI, resp({ erro: 'sem acesso' }, 403));
  assert.deepEqual(chaves(idb), ['1|/api/painel?area=carteira'], '403 tira só aquela chave');
  await cl.guardarResposta('/api/painel?area=carteira', resp({ erro: 'sessão' }, 401));
  assert.equal(chaves(idb).length, 0, '401 tira tudo');
  // Também na revalidação por trás: guardado velho e o servidor diz 401.
  await cl.guardarResposta(CLI, resp({ ok: true }));
  const e = await cl._ler('1|' + CLI); e.t -= 60e3; await cl._gravar(e);
  let avisado = 0; cl.aoMudar('clientes', () => { avisado++; });
  const r = await cl.servir(CLI, () => Promise.resolve(resp({ erro: 'sessão' }, 401)));
  assert.equal(r.headers.get('X-Vybe-Cache'), 'guardado');
  await ate(() => avisado === 1 && chaves(idb).length === 0);
  assert.equal(chaves(idb).length, 0);
  assert.equal(avisado, 1, 'o módulo relê e recebe o 401 de verdade');
});

test('área de dinheiro só é guardada para dono, e com validade curta', async () => {
  const { cl, idb } = ambiente();
  cl.entrar({ id: 5, dono: false });
  for (const u of [FIN, '/api/painel?area=comercial&aba=funil', '/api/painel?area=midia&acao=carteira', '/api/painel?area=setor_pessoas&aba=rh', '/api/painel?area=setor_pessoas&aba=folha'])
    await cl.guardarResposta(u, resp({ ok: true, valor: 1000 }));
  assert.equal(chaves(idb).length, 0, 'quem não é dono não guarda dinheiro');
  await cl.guardarResposta('/api/painel?area=setor_pessoas&aba=produtividade', resp({ ok: true }));
  assert.equal(chaves(idb).length, 1, 'a aba sem dinheiro das Pessoas guarda');
  await cl.sair();
  cl.entrar({ id: 9, dono: true });
  await cl.guardarResposta(FIN, resp({ ok: true }));
  assert.equal(chaves(idb).length, 1, 'dono guarda');
  const p = cl.politica(FIN), rh = cl.politica('/api/painel?area=setor_pessoas&aba=rh');
  assert.ok(p.dinheiro && p.max <= 2 * 3600e3, 'validade curta');
  assert.ok(rh.dinheiro && rh.max <= 2 * 3600e3, 'folha e salários contam como dinheiro');
  assert.ok(cl.politica('/api/painel?area=aprovacoes').max <= 4 * 3600e3, 'aprovações: validade curta');
  assert.ok(cl.politica('/api/painel?area=captacoes&semana=2026-11-23').max <= 6 * 3600e3, 'agenda: validade curta');
});

test('nada de token ou credencial, nem área viva, miniatura ou chamada no cache', async () => {
  const { cl, idb } = ambiente();
  cl.entrar({ id: 1, dono: true });
  await cl.guardarResposta(CLI, resp({ ok: true, integracao: { access_token: 'abc' } }));
  await cl.guardarResposta('/api/painel?area=carteira', resp({ ok: true, senha_hub: 'x' }));
  for (const u of ['/api/painel?area=vybes', '/api/painel?area=arquivos&acao=peca', '/api/painel?area=clientes&acao=miniatura', '/api/painel?area=escritorio&acao=chamada', '/api/painel?area=sessao'])
    await cl.guardarResposta(u, resp({ ok: true }));
  assert.equal(chaves(idb).length, 0);
  assert.equal(cl.politica('/api/painel?area=vybes'), null);
});

test('resposta fresca igual não repinta; diferente guarda e avisa uma vez quem repinta', async () => {
  const { cl } = ambiente();
  cl.entrar({ id: 1 });
  await cl.guardarResposta(CLI, resp({ ok: true, n: 1 }));
  const velho = async () => { const e = await cl._ler('1|' + CLI); e.t -= 30 * 60e3; await cl._gravar(e); };
  let avisos = 0; cl.aoMudar('clientes', () => { avisos++; });
  await velho();
  const r1 = await cl.servir(CLI, () => Promise.resolve(resp({ ok: true, n: 1 })));
  assert.equal(r1.headers.get('X-Vybe-Cache'), 'guardado');
  assert.equal(cl.estado().atualizando, 1, 'passou da marca da área: aparece "atualizando"');
  for (let i = 0; i < 50 && cl.estado().atualizando; i++) await esperar(5);
  assert.equal(avisos, 0, 'igual: nada repinta');
  assert.equal(cl.estado().atualizando, 0);
  await velho();
  await cl.servir(CLI, () => Promise.resolve(resp({ ok: true, n: 2 })));
  await ate(() => avisos === 1);
  assert.equal(avisos, 1, 'diferente: avisa uma vez');
  let foiARede = 0;
  const r2 = await cl.servir(CLI, () => { foiARede++; return Promise.resolve(resp({})); });
  assert.equal(r2.headers.get('X-Vybe-Cache'), 'fresco', 'quem repinta relê a fresca da memória, sem ir à rede de novo');
  assert.deepEqual(await r2.json(), { ok: true, n: 2 });
  assert.equal(foiARede, 0);
});

test('guardado mais velho que a validade máxima da área não aparece', async () => {
  const { cl } = ambiente();
  cl.entrar({ id: 1 });
  await cl.guardarResposta('/api/painel?area=aprovacoes', resp({ ok: true, v: 'velho' }));
  const e = await cl._ler('1|/api/painel?area=aprovacoes'); e.t -= 5 * 3600e3; await cl._gravar(e);
  const r = await cl.servir('/api/painel?area=aprovacoes', () => Promise.resolve(resp({ ok: true, v: 'rede' })));
  assert.deepEqual(await r.json(), { ok: true, v: 'rede' });
});

test('gravar invalida a área e as que dependem dela (memória e disco)', async () => {
  const { cl, idb } = ambiente();
  cl.entrar({ id: 1, dono: true });
  for (const u of [CLI, '/api/painel?area=carteira', '/api/painel?area=aprovacoes', '/api/painel?area=captacoes&semana=2026-11-23'])
    await cl.guardarResposta(u, resp({ ok: true }));
  // As áreas que o vybe-core.js passa para o POST em clientes.
  const c = vm.createContext({ URL, Date, JSON, Math, Map, Set, Promise, document: { querySelectorAll: () => [] }, setTimeout, clearTimeout });
  vm.runInContext(`let vbVoando = false;\n${bloco}`, c);
  const areas = c.vbAreasAfetadas('clientes');
  assert.ok(areas.includes('clientes') && areas.includes('carteira') && areas.includes('aprovacoes'));
  await cl.invalidar(areas);
  assert.deepEqual(chaves(idb), ['1|/api/painel?area=captacoes&semana=2026-11-23'], 'só a agenda fica');
  // Resposta que saiu antes da gravação e chegou depois não é guardada.
  const t0 = Date.now() - 1000;
  await cl.guardarResposta(CLI, resp({ ok: true, velho: true }), t0);
  assert.equal(chaves(idb).length, 1);
});

test('o fetch do sistema fluido invalida no POST', async () => {
  const invalidadas = [];
  const c = vm.createContext({ URL, Date, JSON, Math, Map, Set, Promise, Response, document: { querySelectorAll: () => [] }, setTimeout, clearTimeout, location: { href: 'http://localhost/' } });
  c.vbCacheLocal = { invalidar: (a) => invalidadas.push(...a) };
  vm.runInContext(`let vbVoando = false;\n${bloco}`, c);
  const f = c.vbEmbrulharFetch(() => Promise.resolve(resp({ ok: true })));
  await f('/api/painel?area=carteira', { method: 'POST', body: '{}' });
  assert.deepEqual([...invalidadas].sort(), ['carteira', 'clientes', 'comercial']);
});

test('erro do IndexedDB (aba anônima, cota cheia) cai silencioso para o servidor', async () => {
  const { cl } = ambiente({ quebrado: true });
  cl.entrar({ id: 1, dono: true });
  await cl.guardarResposta(CLI, resp({ ok: true }));
  let pedidos = 0;
  const r = await cl.servir(CLI, () => { pedidos++; return Promise.resolve(resp({ ok: 'rede' })); });
  assert.deepEqual(await r.json(), { ok: 'rede' });
  assert.equal(pedidos, 1);
  assert.equal(cl.estado().quebrado, true);
  assert.equal(await cl.precisa(CLI), false, 'a pré-busca não roda sem cache');
  // E sem IndexedDB nenhum (navegador antigo): idem.
  const c = vm.createContext({ URL, Response, Promise, Date, JSON, Math, Map, Set, setTimeout, clearTimeout, console, structuredClone });
  vm.runInContext(fonte, c);
  c.vbCacheLocal.entrar({ id: 1 });
  const r2 = await c.vbCacheLocal.servir(CLI, () => Promise.resolve(resp({ ok: 2 })));
  assert.deepEqual(await r2.json(), { ok: 2 });
});

test('teto de tamanho: passou, sai o usado há mais tempo', async () => {
  const { cl, idb } = ambiente();
  cl.entrar({ id: 1 });
  const grande = 'x'.repeat(4000);
  await cl.guardarResposta(CLI, resp({ ok: true, a: grande }));
  await esperar(5);
  await cl.guardarResposta('/api/painel?area=carteira', resp({ ok: true, b: grande }));
  const e = await cl._ler('1|' + CLI); e.t -= 10 * 60e3; await cl._gravar(e); // clientes: o mais antigo
  await cl.guardarResposta('/api/painel?area=planejamentos&acao=operacao', resp({ ok: true, c: grande }));
  const saiu = await cl.aparar(20000); // cabem 2 de ~8 KB (contado como UTF-16)
  assert.equal(saiu, 1);
  assert.ok(!chaves(idb).includes('1|' + CLI), 'saiu o mais antigo');
  assert.equal(chaves(idb).length, 2);
  assert.equal(cl.LIMITE_BYTES, 30 * 1024 * 1024);
});

test('pré-busca no ocioso: para com a aba escondida e com economia de dados, e não repete o fresco', async () => {
  const trilho = ['setor:clientes', 'setor:comercial', 'setor:financas'].map((id, i) => ({ dataset: { trilho: id }, classList: { contains: (k) => k === 'trancado' && i === 2 } }));
  function montar({ hidden = false, conexao = null, precisa = () => true } = {}) {
    const buscas = [];
    const c = vm.createContext({
      URL, Date, JSON, Math, Map, Set, Promise, Response, setTimeout, clearTimeout,
      location: { href: 'http://localhost/' },
      navigator: conexao ? { connection: conexao } : {},
      document: { hidden, querySelectorAll: (s) => (s.includes('[data-trilho]') ? trilho : []) },
    });
    vm.runInContext(`let vbVoando = false;\n${bloco}`, c);
    c.vbCacheLocal = { pode: () => ({}), precisa: async (k) => precisa(k), guardarResposta: async () => {} };
    const buscar = (u) => { buscas.push(u); return Promise.resolve(resp({ ok: true })); };
    return { c, buscas, rodar: () => c.vbPreBuscarTudo({ ocioso: (f) => setTimeout(f, 0), buscar }) };
  }
  const a = montar();
  const r = await a.rodar();
  assert.equal(r.motivo, '');
  assert.ok(a.buscas.some((u) => u.includes('area=clientes')) && a.buscas.some((u) => u.includes('area=comercial&aba=funil')));
  assert.ok(!a.buscas.some((u) => u.includes('area=financeiro')), 'o setor trancado para a pessoa fica de fora');
  assert.equal(new Set(a.buscas).size, a.buscas.length, 'um pedido por endereço');
  const esc = montar({ hidden: true });
  assert.equal((await esc.rodar()).motivo, 'escondida');
  assert.equal(esc.buscas.length, 0);
  const eco = montar({ conexao: { saveData: true, effectiveType: '4g' } });
  assert.equal((await eco.rodar()).motivo, 'rede');
  assert.equal(eco.buscas.length, 0);
  const lenta = montar({ conexao: { saveData: false, effectiveType: '3g' } });
  assert.equal((await lenta.rodar()).motivo, 'rede');
  const fresco = montar({ precisa: () => false });
  await fresco.rodar();
  assert.equal(fresco.buscas.length, 0, 'o que está fresco no disco não é pedido de novo');
});
