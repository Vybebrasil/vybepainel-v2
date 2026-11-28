// SAFE: uma troca = uma pintura (Paulo, 28/11/2026: "os módulos parece que piscam um atrás do outro quando clico para
// abrir ou vou trocando"). Filmado, a transição tirava a foto da tela nova antes de ela existir (o Hoje por baixo, o
// "Carregando…"), o dado fresco redesenhava o módulo inteiro e cada redesenho refazia a animação de entrada. Aqui:
// a transição só tira a foto com a tela pronta (e não roda sem ela), o dado novo troca só o que mudou e não refaz a
// entrada, e o clique rápido seguido só mostra o último. Só roda funções de vybe-core.js com um DOM de mentira; não abre
// navegador, não chama o servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const core = ler('vybe-core.js');
const bloco = core.slice(core.indexOf('// ── SISTEMA FLUIDO'));
const solto = () => new Promise((ok) => setImmediate(ok));
const dorme = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Um navegador de mentira: a transição só segue quando o teste manda; o relógio e os timers são os de verdade (a espera
// pela tela pronta conta tempo); o MutationObserver é chamado pelo teste (mexer()).
function ambiente() {
  const vts = [];
  const observadores = new Set();
  const body = { nodeType: 1 };
  const document = { hidden: false, body, documentElement: { dataset: {} }, querySelector: () => null, querySelectorAll: () => [], getAnimations: () => [] };
  document.startViewTransition = (f) => {
    let rodar; const pronto = new Promise((r) => { rodar = r; });
    const t = { pulos: 0, seguir: () => rodar(), skipTransition() { t.pulos++; } };
    t.updateCallbackDone = pronto.then(() => f());
    t.finished = t.updateCallbackDone.then(() => {});
    vts.push(t); return t;
  };
  class MutationObserver { constructor(f) { this.f = f; } observe() { observadores.add(this); } disconnect() { observadores.delete(this); } }
  const c = vm.createContext({
    document, URL, Promise, Date, JSON, Math, Set, Map, WeakSet, Number, performance,
    MouseEvent: class { constructor(tipo, ini) { this.type = tipo; Object.assign(this, ini); } },
    matchMedia: () => ({ matches: false }), setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {},
    MutationObserver,
  });
  vm.runInContext(`let vbVoando = false;\n${bloco}`, c);
  const mexer = () => { for (const o of observadores) o.f([{ addedNodes: [{}], removedNodes: [] }]); };
  return { c, document, vts, mexer };
}
const clique = (alvo) => {
  const e = { isTrusted: true, button: 0, target: alvo, defaultPrevented: false, parou: false, clientX: 5, clientY: 5 };
  e.preventDefault = () => { e.defaultPrevented = true; };
  e.stopImmediatePropagation = () => { e.parou = true; };
  return e;
};
const item = (id, aoClicar = () => {}) => { const el = { dataset: { submodulo: id }, recebidos: 0, matches: () => false }; el.closest = (s) => (s.includes('[data-submodulo]') ? el : null); el.dispatchEvent = () => { el.recebidos++; aoClicar(); }; return el; };

test('a transição só tira a foto da tela nova quando o dado chegou e a tela parou de mudar', async () => {
  const { c, vts, mexer } = ambiente();
  let solta; const lento = () => new Promise((ok) => { solta = () => ok({ ok: true, clone() { return this; } }); });
  const buscar = c.vbEmbrulharFetch(lento);
  // O clique abre o módulo: ele pinta o esqueleto e pede os dados.
  let pedido; const a = item('financas', () => { mexer(); pedido = buscar('/api/painel?area=financeiro'); });
  c.vbInterceptarClique(clique(a));
  let fotoNova = false; vts[0].updateCallbackDone.then(() => { fotoNova = true; });
  vts[0].seguir(); await solto();
  assert.equal(a.recebidos, 1, 'o clique chegou ao módulo dentro da troca');
  await dorme(120);
  assert.equal(fotoNova, false, 'com o pedido no ar, a foto do "depois" não sai (a tela de antes continua parada)');
  solta(); await pedido; mexer(); // chegou e o módulo se desenhou com o dado
  await dorme(20);
  assert.equal(fotoNova, false, 'logo depois do desenho ainda espera a tela parar');
  await dorme(120);
  assert.equal(fotoNova, true, 'tela pronta e parada: a foto sai');
  assert.equal(vts[0].pulos, 0, 'com a tela pronta, a transição roda');
});

test('sem dado pronto no tempo, nada de transição: a tela entra direto (com o esqueleto) e se completa depois', async () => {
  const { c, vts, mexer } = ambiente();
  const buscar = c.vbEmbrulharFetch(() => new Promise(() => {})); // servidor que não responde
  const a = item('midia', () => { mexer(); buscar('/api/painel?area=midia&acao=carteira'); });
  c.vbInterceptarClique(clique(a));
  vts[0].seguir();
  await vts[0].updateCallbackDone;
  assert.equal(vts[0].pulos, 1, 'a transição foi pulada (skipTransition): a tela aparece como está, sem animação');
});

test('máquina lenta: o tempo desenhando não gasta o prazo; só a espera pelo dado conta', async () => {
  const { c, vts, mexer } = ambiente();
  let solta; const lento = () => new Promise((ok) => { solta = () => ok({ ok: true, clone() { return this; } }); });
  const buscar = c.vbEmbrulharFetch(lento);
  // O módulo leva 400 ms só desenhando (CPU lenta) e depois o dado leva 300 ms: 700 ms de relógio, 300 de espera.
  let pedido; const a = item('midia', () => { const fim = performance.now() + 400; while (performance.now() < fim) { /* ocupado */ } mexer(); pedido = buscar('/api/painel?area=midia'); });
  c.vbInterceptarClique(clique(a));
  vts[0].seguir(); await solto();
  await dorme(300); solta(); await pedido; mexer();
  await vts[0].updateCallbackDone;
  assert.equal(vts[0].pulos, 0, 'o dado chegou dentro do prazo de espera: a transição roda com a tela pronta');
  assert.match(ler('vybe-core.js'), /espera \+= Math\.min\(agora - ultima, VB_OLHADA_MS\)/);
  assert.match(ler('vybe-core.js'), /espera >= VB_PRONTO_MS \|\| agora - troca\.desde >= VB_TETO_MS/, 'e o limite de relógio nunca prende a tela');
});

test('ler a resposta (json) também segura a foto, mesmo de carona numa pré-busca já pronta', async () => {
  const { c } = ambiente();
  let solta; const lendo = new Promise((ok) => { solta = ok; });
  const resposta = { ok: true, clone() { return this; }, json: () => lendo };
  const buscar = c.vbEmbrulharFetch(() => Promise.resolve(resposta));
  const r = await buscar('/api/painel?area=financeiro');
  await solto();
  assert.equal(c.vbEsperaveis(), 0, 'a resposta chegou');
  const dado = r.json();
  assert.equal(c.vbEsperaveis(), 1, 'lendo o corpo: a troca ainda espera');
  solta({ ok: true }); await dado; await solto();
  assert.equal(c.vbEsperaveis(), 0, 'lido: pode tirar a foto quando a tela parar');
});

test('arquivo sob demanda (a janela do módulo baixa na hora) também segura a foto', async () => {
  const { c } = ambiente();
  let chega; const carga = new Promise((ok) => { chega = ok; });
  c.vbEsperarNaTroca(carga);
  assert.equal(c.vbEsperaveis(), 1);
  chega(); await carga; await solto();
  assert.equal(c.vbEsperaveis(), 0);
  assert.match(ler('vybe-sob-demanda.js'), /globalThis\.vbEsperarNaTroca\?\.\(SOB_DEMANDA_CARGAS\[grupo\]\)/, 'o carregador avisa a troca');
});

test('clique rápido seguido: só o último aparece (a tela do meio não é desenhada)', async () => {
  const { c, vts } = ambiente();
  const a = item('clientes'), b = item('fin_movimento'), d = item('midia');
  c.vbInterceptarClique(clique(a));
  vts[0].seguir(); await solto(); await solto();
  assert.equal(a.recebidos, 1, 'o primeiro entrou, mas a foto ainda não saiu');
  const eb = clique(b); c.vbInterceptarClique(eb);
  const ed = clique(d); c.vbInterceptarClique(ed);
  assert.ok(eb.defaultPrevented && ed.defaultPrevented, 'os cliques seguintes entram na mesma troca');
  assert.equal(vts.length, 1, 'uma transição só');
  assert.equal(vts[0].pulos, 0, 'sem pular (pular mostraria a tela do meio)');
  assert.equal(d.recebidos, 1, 'o último chegou');
  await vts[0].updateCallbackDone;
  assert.equal(vts.length, 1);
});

// Animações de mentira: CSSAnimation com alvo, tempo finito ou infinito, e finish().
function animacoes(c) {
  vm.runInContext('globalThis.CSSAnimation = class { constructor(alvo, fim = 300) { this.effect = { target: alvo, getComputedTiming: () => ({ endTime: fim }) }; this.playState = "running"; } finish() { this.playState = "finished"; } }', c);
  const el = (fora = false) => ({ nodeType: 1, closest: () => (fora ? {} : null) });
  return { el, nova: (alvo, fim) => new c.CSSAnimation(alvo, fim) };
}

test('o dado novo não refaz a animação de entrada: só a primeira vez anima; redesenho e "acordar" entram já no lugar', () => {
  const { c, document } = ambiente();
  const { el, nova } = animacoes(c);
  const janela = el(), grafico = el(), esqueleto = el(), menu = el(true);
  // 1ª abertura, sem troca em andamento: a entrada roda.
  const a1 = nova(janela), esq = nova(esqueleto, Infinity), m1 = nova(menu);
  document.getAnimations = () => [a1, esq, m1];
  c.vbCalarEntradas(document, false);
  assert.equal(a1.playState, 'running', 'primeira vez: anima');
  // A tela volta (o display volta e o CSS reinicia a animação no mesmo elemento): não anima de novo.
  const a2 = nova(janela); document.getAnimations = () => [a2];
  c.vbCalarEntradas(document, false);
  assert.equal(a2.playState, 'finished', 'voltou: entra já no lugar');
  // Redesenho por dado novo (conteúdo trocado dentro de algo que já estava na tela): termina na hora.
  const g = nova(grafico); const raiz = { getAnimations: () => [g] };
  c.vbCalarEntradas(raiz, true);
  assert.equal(g.playState, 'finished', 'redesenho: o gráfico não se desenha de novo');
  // Esqueleto (infinito) e menu ficam como estão.
  assert.equal(esq.playState, 'running');
  const m2 = nova(menu); document.getAnimations = () => [m2]; c.vbCalarEntradas(document, true);
  assert.equal(m2.playState, 'running', 'o menu, a listinha do setor e os avisos seguem com a animação deles');
});

test('o vigia separa redesenho (conteúdo trocado) de primeira pintura', () => {
  const { c } = ambiente();
  const quadros = []; c.requestAnimationFrame = (f) => { quadros.push(f); return quadros.length; };
  const alvo = { nodeType: 1, isConnected: true, getAnimations: () => [] };
  const bloco20 = { nodeType: 1, getElementsByTagName: () => ({ length: 30 }) };
  c.vbVigiarEntradas([{ type: 'childList', target: alvo, addedNodes: [bloco20], removedNodes: [{}] }]);
  assert.equal(quadros.length, 1, 'redesenho grande: varre antes do próximo quadro');
  c.vbVigiarEntradas([{ type: 'childList', target: alvo, addedNodes: [{ nodeType: 3 }], removedNodes: [] }]);
  assert.equal(quadros.length, 1, 'mudança pequena: não varre');
});

test('o dado novo não redesenha o módulo inteiro: o que é igual fica (o mesmo elemento), só o que mudou é trocado', () => {
  const { c } = ambiente();
  // DOM mínimo: elementos com filhos, atributos e isEqualNode, e um <template> que "analisa" uma árvore pronta.
  class No {
    constructor(nome, attrs = {}, filhos = []) { this.nodeType = 1; this.nodeName = nome; this.attrs = attrs; this.childNodes = []; filhos.forEach((f) => this.appendChild(f)); }
    static texto(t) { return { nodeType: 3, nodeValue: t, parent: null, isEqualNode(o) { return o.nodeType === 3 && o.nodeValue === this.nodeValue; }, replaceWith(n) { const p = this.parent; p.childNodes[p.childNodes.indexOf(this)] = n; n.parent = p; } }; }
    appendChild(f) { f.parent = this; this.childNodes.push(f); }
    get firstChild() { return this.childNodes[0] || null; }
    get attributes() { return Object.entries(this.attrs).map(([name, value]) => ({ name, value })); }
    getAttribute(n) { return n in this.attrs ? this.attrs[n] : null; }
    isEqualNode(o) { return o.nodeType === 1 && o.nodeName === this.nodeName && JSON.stringify(o.attrs) === JSON.stringify(this.attrs) && o.childNodes.length === this.childNodes.length && this.childNodes.every((x, i) => x.isEqualNode(o.childNodes[i])); }
    replaceWith(n) { const p = this.parent; p.childNodes[p.childNodes.indexOf(this)] = n; n.parent = p; }
    replaceChildren(...l) { this.childNodes = []; l.forEach((f) => this.appendChild(f)); }
  }
  const arvore = () => new No('DIV', {}, [new No('SECTION', { class: 'cartao' }, [No.texto('Entradas R$ 15,8 mil')]), new No('SECTION', { class: 'grafico' }, [new No('svg', { d: '1' })])]);
  let proxima = null;
  c.document.createElement = () => ({ set innerHTML(h) { this.content = proxima; }, content: null });
  const el = arvore(); const cartao = el.childNodes[0], grafico = el.childNodes[1];
  proxima = arvore(); c.vbTrocarConteudo(el, '<mesmo>');
  assert.equal(el.childNodes[0], cartao, 'resposta igual: o cartão é o mesmo elemento (nada redesenhado)');
  assert.equal(el.childNodes[1], grafico, 'o gráfico também');
  proxima = arvore(); proxima.childNodes[0].childNodes[0].nodeValue = 'Entradas R$ 16,0 mil';
  c.vbTrocarConteudo(el, '<mudou um número>');
  assert.equal(el.childNodes[0], cartao, 'o cartão fica');
  assert.equal(cartao.childNodes[0].nodeValue, 'Entradas R$ 16,0 mil', 'só o texto que mudou foi trocado');
  assert.equal(el.childNodes[1], grafico, 'o gráfico que não mudou fica');
  // Vazio (primeira pintura): o innerHTML de sempre.
  const vazio = { firstChild: null, innerHTML: '' }; c.vbTrocarConteudo(vazio, '<b>oi</b>');
  assert.equal(vazio.innerHTML, '<b>oi</b>');
  // Os módulos que redesenhavam inteiro usam a troca do que mudou.
  assert.match(ler('vybe-mundo-comercial.js'), /\(globalThis\.vbTrocarConteudo \|\| \(\(e, h\) => \{ e\.innerHTML = h; \}\)\)\(el, `/);
  assert.match(ler('vybe-mundo-pessoas.js'), /\(globalThis\.vbTrocarConteudo \|\| \(\(e, h\) => \{ e\.innerHTML = h; \}\)\)\(janela, /);
  assert.match(ler('vybe-mundo-midia.js'), /\(globalThis\.vbTrocarConteudo \|\| \(\(e, h\) => \{ e\.innerHTML = h; \}\)\)\(folha, folhaRotinaHtml\(\)\)/);
});
