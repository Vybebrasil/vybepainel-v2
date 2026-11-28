// SAFE: fontes reais (vybe-escritorio.js, vybe-energia.js, vybe-core.js, vybe-escritorio-mapa.js e o motor do mundo) em VM,
// com dublês de getDisplayMedia, MediaStream, faixa de vídeo e DOM. Sem rede, sem câmera, sem tela de verdade.
// Tela mais leve para quem transmite (Paulo, 28/11/2026: "sinto que stremar a tela pesa muito... para quem tá
// streamando, principalmente"): a qualidade já vai no pedido da captura, a prévia usa uma cópia pequena e o mundo
// do Escritório para enquanto a pessoa mostra outra janela.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const office = ler('vybe-escritorio.js');
function fonte(src, nome) {
  const ini = src.search(new RegExp(`\\n(?:async )?function ${nome}\\(`));
  assert.ok(ini >= 0, nome);
  const fim = src.indexOf('\n}', ini + 1);
  return src.slice(ini, fim + 2);
}
function constante(src, nome) {
  const ini = src.indexOf(`\nconst ${nome} = `);
  assert.ok(ini >= 0, nome);
  const linha = src.indexOf('\n', ini + 1);
  const fim = src.slice(ini, linha).trimEnd().endsWith('};') ? linha - 3 : src.indexOf('\n};', ini + 1);
  return src.slice(ini, fim + 3).replace(`const ${nome} =`, `var ${nome} =`);
}
// Faixa de vídeo de mentira: guarda as restrições, a dica de conteúdo e se parou.
function faixa(id = 'tela-1') {
  const f = { id, kind: 'video', readyState: 'live', contentHint: '', restricoes: [], clones: [], parou: false };
  f.applyConstraints = async (r) => { f.restricoes.push(r); };
  f.stop = () => { f.parou = true; f.readyState = 'ended'; };
  f.clone = () => { const c = faixa(`${id}-copia${f.clones.length + 1}`); f.clones.push(c); return c; };
  return f;
}
class MediaStream { constructor(t = []) { this.t = t; } getVideoTracks() { return this.t.filter((x) => x.kind === 'video'); } getTracks() { return this.t; } }
function armazenamento(nivel) { const m = new Map(nivel ? [['vybe-escritorio-qualidade-tela', nivel]] : []); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; }
function contexto(extra = {}) {
  const c = vm.createContext({ MediaStream, Object, Boolean, String, Math, Promise, Error, Map, Set, console, ...extra });
  vm.runInContext(constante(office, 'ESCRITORIO_QUALIDADE_TELA'), c);
  for (const n of ['escritorioQualidadeTela', 'escritorioRestricaoTela', 'escritorioDicaTela', 'escritorioLimiteTela']) vm.runInContext(fonte(office, n), c);
  return c;
}

test('a qualidade escolhida já vai no pedido da captura (nada começa em 1080p para cair depois)', async () => {
  for (const [nivel, w, h, fps, dica] of [['leve', 854, 480, 6, 'detail'], ['equilibrada', 1280, 720, 12, 'detail'], ['nitida', 1920, 1080, 15, 'text']]) {
    const pedidos = [], f = faixa();
    const md = { getDisplayMedia: async (c) => { pedidos.push(c); return new MediaStream([f]); } };
    const c = contexto({ navigator: { mediaDevices: md }, localStorage: armazenamento(nivel), escritorio: {} });
    vm.runInContext(fonte(office, 'escritorioTelaSemAudio'), c);
    c.escritorioTelaSemAudio();
    c.escritorioTelaSemAudio(); // embrulha uma vez só
    // Como o RealtimeKit pede: com áudio e com o teto que veio do init.
    const s = await md.getDisplayMedia({ audio: true, video: { width: { max: 1920 }, height: { max: 1080 }, frameRate: { ideal: 5, max: 5 }, displaySurface: 'monitor' } });
    assert.equal(pedidos.length, 1);
    const v = pedidos[0].video;
    assert.deepEqual([v.width.max, v.height.max, v.frameRate.max, v.frameRate.ideal], [w, h, fps, fps], nivel);
    assert.equal(v.displaySurface, 'monitor', 'o resto do pedido do SDK continua');
    assert.equal(pedidos[0].audio, false, 'sem áudio do computador');
    assert.equal(pedidos[0].selfBrowserSurface, 'exclude', 'a própria aba do Vybe OS não aparece para escolher (sem espelho infinito)');
    assert.equal(s.getVideoTracks()[0].contentHint, dica, `${nivel}: o codificador sabe que é tela com texto`);
    // O init do RealtimeKit também recebe o teto da qualidade escolhida.
    const lim = c.escritorioLimiteTela();
    assert.deepEqual([lim.width.max, lim.height.max, lim.frameRate.max], [w, h, fps]);
  }
});

test('sem escolha guardada, o padrão continua "equilibrada"', () => {
  const c = contexto({ localStorage: armazenamento(null) });
  assert.equal(c.escritorioQualidadeTela(), 'equilibrada');
  assert.equal(c.escritorioLimiteTela().width.max, 1280);
});

test('trocar a qualidade no meio da transmissão aplica teto e dica na faixa', async () => {
  const f = faixa(), sdk = [];
  const self = { screenShareEnabled: true, screenShareTracks: { video: f }, updateScreenshareConstraints: async (r) => { sdk.push(r); } };
  const c = contexto({ localStorage: armazenamento('nitida'), escritorio: { chamada: { self } } });
  vm.runInContext(fonte(office, 'aplicarQualidadeTelaEscritorio'), c);
  await c.aplicarQualidadeTelaEscritorio();
  assert.equal(sdk.length, 1);
  const ultima = f.restricoes.at(-1);
  assert.deepEqual([ultima.width.max, ultima.height.max, ultima.frameRate.max], [1920, 1080, 15]);
  assert.equal(f.contentHint, 'text');
});

// DOM mínimo para a prévia: um elemento com um <video> dentro.
function dom() {
  const els = new Map(), coluna = { filhos: [], append(e) { this.filhos.push(e); els.set(e.id, e); } };
  const document = {
    getElementById: (id) => (id === 'office-coluna' ? coluna : els.get(id) || null),
    querySelector: () => null,
    createElement: () => {
      const video = { srcObject: null };
      const e = { id: '', className: '', classList: { contains: () => false }, setAttribute() {}, innerHTML: '', querySelector: (s) => (s === 'video' ? video : null), video };
      e.remove = () => { els.delete(e.id); coluna.filhos = coluna.filhos.filter((x) => x !== e); };
      return e;
    },
  };
  return { document, els, coluna };
}
function prevContexto(extra = {}) {
  const d = dom();
  const c = contexto({ document: d.document, localStorage: armazenamento(null), escritorio: {}, safeText: String, escritorioAjustarPausaTela: () => false, ...extra });
  vm.runInContext(constante(office, 'ESCRITORIO_PREVIA_TELA'), c);
  for (const n of ['escritorioFaixaPreviaTela', 'escritorioSoltarPreviaTela', 'escritorioFecharPreviaTela', 'escritorioPreviaTela']) vm.runInContext(fonte(office, n), c);
  return { c, d };
}

test('prévia leve: a própria tela aparece numa cópia pequena e lenta, não na captura inteira', () => {
  const { c, d } = prevContexto();
  const f = faixa();
  const self = { screenShareEnabled: true, screenShareTracks: { video: f } };
  c.escritorioPreviaTela(self);
  const el = d.els.get('office-minha-tela');
  assert.ok(el, 'a prévia aparece');
  const mostrada = el.video.srcObject.getVideoTracks()[0];
  assert.notEqual(mostrada, f, 'a prévia não toca a faixa que vai para a chamada');
  assert.equal(mostrada, f.clones[0]);
  const r = mostrada.restricoes[0];
  assert.ok(r.width.max <= 480 && r.height.max <= 270, 'pequena');
  assert.ok(r.frameRate.max <= 2, 'poucos quadros por segundo');
  assert.equal(f.restricoes.length, 0, 'a faixa enviada continua com a qualidade escolhida');
  // Redesenhar a conversa não cria outra cópia; o quadradinho da conversa (e o palco que o espelha) usa a mesma.
  c.escritorioPreviaTela(self);
  assert.equal(f.clones.length, 1);
  assert.equal(c.escritorioFaixaPreviaTela(f), mostrada);
});

test('prévia leve: parar de transmitir solta a cópia (o navegador para de capturar)', () => {
  const { c, d } = prevContexto();
  const f = faixa();
  c.escritorioPreviaTela({ screenShareEnabled: true, screenShareTracks: { video: f } });
  const copia = f.clones[0];
  c.escritorioPreviaTela({ screenShareEnabled: false, screenShareTracks: {} });
  assert.equal(copia.parou, true, 'uma cópia viva manteria a captura ligada mesmo depois de parar');
  assert.equal(d.els.get('office-minha-tela'), undefined);
  // Trocar o que mostra: nova faixa, cópia nova, a antiga para.
  const f2 = faixa('tela-2');
  c.escritorioPreviaTela({ screenShareEnabled: true, screenShareTracks: { video: f } });
  const c1 = f.clones[1];
  c.escritorioPreviaTela({ screenShareEnabled: true, screenShareTracks: { video: f2 } });
  assert.equal(c1.parou, true);
  assert.equal(d.els.get('office-minha-tela').video.srcObject.getVideoTracks()[0], f2.clones[0]);
  // Sair da chamada (queda ou saída) fecha a prévia pelo mesmo caminho.
  c.escritorioFecharPreviaTela();
  assert.equal(f2.clones[0].parou, true);
  assert.equal(d.els.get('office-minha-tela'), undefined);
});

test('o quadradinho da própria tela na conversa usa a cópia leve', () => {
  const ini = office.indexOf('if (p.screenShareEnabled && p.screenShareTracks?.video) {');
  assert.ok(ini > 0);
  const trecho = office.slice(ini, ini + 400);
  assert.match(trecho, /eu \? escritorioFaixaPreviaTela\(p\.screenShareTracks\.video\) : p\.screenShareTracks\.video/);
  // Ninguém mais remove a prévia sem soltar a cópia.
  assert.equal((office.match(/getElementById\("office-minha-tela"\)\?\.remove\(\)/g) || []).length, 1, 'só dentro de escritorioFecharPreviaTela');
});

// ---------- pausa do mundo enquanto transmite ----------
function pausaContexto({ tela = true, hidden = false, foco = true } = {}) {
  const doc = { hidden, hasFocus: () => foco };
  const chamadas = [];
  const c = contexto({ document: doc, escritorio: { chamada: { self: { screenShareEnabled: tela } } }, vbPausarPorTela: (s) => chamadas.push(s) });
  for (const n of ['escritorioTransmitindoFora', 'escritorioAjustarPausaTela']) vm.runInContext(fonte(office, n), c);
  return { c, doc, chamadas };
}

test('pausa do mundo: só quando a pessoa transmite e o Vybe OS está fora de vista', () => {
  assert.equal(pausaContexto({ tela: true, foco: false }).c.escritorioTransmitindoFora(), true, 'mostrando outra janela');
  assert.equal(pausaContexto({ tela: true, hidden: true }).c.escritorioTransmitindoFora(), true, 'aba escondida');
  assert.equal(pausaContexto({ tela: true, foco: true }).c.escritorioTransmitindoFora(), false, 'usando o Vybe OS enquanto transmite');
  assert.equal(pausaContexto({ tela: false, foco: false }).c.escritorioTransmitindoFora(), false, 'sem transmitir não muda nada');
  const m = pausaContexto({ tela: true, foco: false });
  m.c.escritorioAjustarPausaTela();
  m.doc.hasFocus = () => true;
  m.c.escritorioAjustarPausaTela();
  assert.deepEqual(m.chamadas, [true, false], 'pausa e retoma ao voltar');
});

test('pausa do mundo: animações infinitas param e voltam ao parar de transmitir (vybe-energia.js)', () => {
  const energia = ler('vybe-energia.js');
  const anim = (n) => ({ n, playState: 'running', effect: { getTiming: () => ({ iterations: n === 'entrada' ? 1 : Infinity }) }, pause() { this.playState = 'paused'; }, play() { this.playState = 'running'; } });
  const lista = [anim('luz'), anim('brilho'), anim('entrada')];
  const classes = new Set();
  const doc = { getAnimations: () => lista, documentElement: { classList: { contains: (c) => classes.has(c), add: (c) => classes.add(c), remove: (c) => classes.delete(c) } } };
  const relogios = [];
  const c = vm.createContext({ document: doc, setInterval: (f, ms) => { relogios.push(ms); return relogios.length; }, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Set });
  vm.runInContext(energia.replace(/if \(typeof window !== "undefined"[\s\S]*$/, ''), c);
  c.vbPausarPorTela(true);
  assert.deepEqual(lista.map((a) => a.playState), ['paused', 'paused', 'running'], 'só os laços infinitos param');
  assert.ok(relogios.includes(5000), 'laços que começarem depois também param');
  // Mexer no mouse sobre a janela (sem foco) acorda do ocioso, mas não religa enquanto transmite fora de vista.
  classes.add('vb-ocioso');
  c.vbAcordar();
  assert.equal(classes.has('vb-ocioso'), false);
  assert.deepEqual(lista.map((a) => a.playState), ['paused', 'paused', 'running']);
  c.vbPausarPorTela(false);
  assert.deepEqual(lista.map((a) => a.playState), ['running', 'running', 'running'], 'voltou ao parar');
});

test('pausa do mundo: mapa, intervalos e motores 3D consultam vbTransmitindoFora e voltam sozinhos', () => {
  // Mapa antigo do Escritório: fora de vista enquanto transmite fora.
  const mapa = ler('vybe-escritorio-mapa.js');
  const c = vm.createContext({ document: { hidden: false, getElementById: () => null, querySelector: () => null, body: { classList: { contains: () => false } }, hasFocus: () => true }, globalThis: {}, Date });
  c.globalThis = c;
  vm.runInContext(fonte(mapa, 'mapaForaDeVista'), c);
  const el = { isConnected: true, offsetParent: {}, closest: () => null };
  c.vbTransmitindoFora = () => true;
  assert.equal(c.mapaForaDeVista(el), true);
  c.vbTransmitindoFora = () => false;
  assert.equal(c.mapaForaDeVista({ ...el }), false, 'voltou: o mapa anima de novo no tique seguinte');
  // Intervalos que dormem (vybe-core.js): o tique é pulado, o relógio continua para voltar sozinho.
  const core = ler('vybe-core.js');
  const ini = core.indexOf('const VB_INTERVALOS = new Set();'), fim = core.indexOf('\nfunction vbAcordarIntervalos');
  const ci = vm.createContext({ document: { hidden: false }, setInterval: () => 1, clearInterval() {}, Set });
  ci.globalThis = ci;
  vm.runInContext(core.slice(ini, fim), ci);
  let n = 0; const t = ci.vbIntervalo(() => n++, 1000);
  ci.vbTransmitindoFora = () => true; t.tique();
  ci.vbTransmitindoFora = () => false; t.tique();
  assert.equal(n, 1);
  // Motores 3D (cidade, sala e quarto): o mesmo portão no laço.
  assert.match(ler('mundo/motor.mjs'), /document\.hidden \|\| globalThis\.vbTransmitindoFora\?\.\(\)\) return false;/);
  assert.match(ler('mundo/sala.mjs'), /if \(document\.hidden \|\| globalThis\.vbTransmitindoFora\?\.\(\)\) return;/);
  const quarto = ler('mundo/quarto.mjs');
  assert.match(quarto, /!document\.hidden && !globalThis\.vbTransmitindoFora\?\.\(\)\) pedido = requestAnimationFrame\(passo\)/);
  assert.match(quarto, /addEventListener\('focus', aoVoltarAba\)/, 'o quarto volta a desenhar quando a pessoa volta para o Vybe OS');
  assert.match(quarto, /removeEventListener\('focus', aoVoltarAba\)/);
});

test('pausa do mundo: o escritório publica o portão e reage a foco, aba e início/fim da transmissão', () => {
  assert.match(office, /globalThis\.vbTransmitindoFora = escritorioTransmitindoFora/);
  for (const ev of ['"focus"', '"blur"']) assert.ok(office.includes(`window?.addEventListener?.(${ev}, escritorioAjustarPausaTela)`), ev);
  assert.ok(office.includes('document?.addEventListener?.("visibilitychange", escritorioAjustarPausaTela)'));
  assert.match(fonte(office, 'escritorioFecharPreviaTela'), /escritorioAjustarPausaTela\(\)/, 'sair da chamada retoma o mundo');
  assert.match(fonte(office, 'escritorioPreviaTela'), /escritorioAjustarPausaTela\(\)/, 'ligar/desligar a tela confere a pausa');
});
