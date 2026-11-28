// SAFE: o que roda por trás sem ninguém ver (frente portras, Paulo, 28/11/2026: "Tem mais algo pesando ou bugando o
// sistema? Renderizando sem estar aberto? Por trás."). Fontes reais em VM, com dublês de relógio, DOM e WebGL. Sem rede,
// sem navegador, sem servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { criarAgendadorQuadros } from '../mundo/motor.mjs';

const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const office = ler('vybe-escritorio.js');

test('cena 3D pausada dorme: sem relógio de 500 ms e sem quadro; acordar() volta a desenhar', () => {
  const frames = new Map(), timers = new Map(); let id = 0, resposta = null, chamadas = 0;
  const ciclo = criarAgendadorQuadros(() => { chamadas++; return resposta; }, {
    frame: (f) => { frames.set(++id, f); return id; }, cancelarFrame: (i) => frames.delete(i),
    timer: (f) => { timers.set(++id, f); return id; }, cancelarTimer: (i) => timers.delete(i), agora: () => 0,
  });
  const roda = (fila) => { const [k, fn] = fila.entries().next().value; fila.delete(k); fn(0); };
  ciclo.acordar(); roda(frames);
  assert.equal(chamadas, 1);
  assert.equal(frames.size + timers.size, 0, 'pausada: nada agendado (antes, um relógio a cada 500 ms para sempre)');
  resposta = true; ciclo.acordar(); assert.equal(frames.size, 1, 'pausar(false)/volta da aba acordam');
  roda(frames); assert.equal(chamadas, 2);
  resposta = false; roda(frames); assert.equal(timers.size, 1, 'em repouso visível segue o relógio de sempre');
});

test('motor do mundo: pausado, fora da tela ou aba escondida devolve null (dorme); transmitindo segue conferindo', () => {
  const motor = ler('mundo/motor.mjs');
  assert.match(motor, /if \(destruido \|\| pausado \|\| !visivel \|\| document\.hidden\) return null;/);
  assert.match(motor, /ouvir\(document, 'visibilitychange', \(\) => \{ if \(!document\.hidden\) invalidar\(\); \}\);/);
  assert.match(motor, /visivel = e\.isIntersecting; if \(visivel\) invalidar\(\);/);
  assert.match(motor, /pausar: \(sim\) => \{ const antes = pausado; pausado = !!sim; if \(!sim && antes\) \{ ultimo = performance\.now\(\); invalidar\(\); \}/);
});

test('WebGL: quem destrói a cena solta o contexto (Minha sala deixava um vivo por visita)', () => {
  assert.match(ler('mundo/quarto.mjs'), /renderer\.dispose\(\); renderer\.forceContextLoss\?\.\(\);/);
  assert.match(ler('mundo/sala.mjs'), /renderer\.dispose\(\); renderer\.forceContextLoss\?\.\(\);/);
  assert.match(ler('mundo/motor.mjs'), /renderer\.dispose\(\); renderer\.forceContextLoss\?\.\(\);/);
  // O teste de suporte do mundo solta o contexto na hora.
  const linha = ler('vybe-mundo.js').split('\n').find((l) => l.includes('const semWebGL'));
  assert.match(linha, /loseContext\(\)/);
  let perdeu = 0;
  const document = { createElement: () => ({ getContext: (t) => (t === 'webgl2' ? { getExtension: () => ({ loseContext: () => { perdeu++; } }) } : null) }) };
  const semWebGL = vm.runInNewContext(`${linha.trim()}\nsemWebGL`, { document });
  assert.equal(semWebGL, false); assert.equal(perdeu, 1);
});

// Resumo dos jogos do Escritório: com o mapa fora de vista (outro módulo, Hoje, mundo voxel por cima), relê só a cada 2 min.
function montarResumo({ fora }) {
  const ini = office.indexOf('const ESCRITORIO_RESUMO_FORA_MS');
  const fim = office.indexOf('// Dado do Habbo');
  assert.ok(ini > 0 && fim > ini, 'trecho do resumo');
  const pedidos = [];
  const relogio = { t: 1_000_000 };
  const c = vm.createContext({
    Date: { now: () => relogio.t }, Number, Set, Promise, String,
    document: { hidden: false },
    escritorio: { mapa: { marcador() {} }, mapaEl: {}, base: { eu: '1', demo: false }, quarto: 'sala-0' },
    escritorioApi: (acao, corpo, q) => { pedidos.push([acao, q.camada]); return Promise.resolve({ ativas: [], convites: [] }); },
    mapaForaDeVista: () => fora.v, safeText: (x) => x, avisarConviteDeJogo() {},
  });
  vm.runInContext(office.slice(ini, fim), c);
  return { c, pedidos, relogio };
}

test('jogos-resumo: fora de vista relê a cada 2 min (antes 20 s); à vista, 20 s como sempre', () => {
  const fora = { v: true };
  const { c, pedidos, relogio } = montarResumo({ fora });
  c.escritorioResumoJogos(false); assert.equal(pedidos.length, 1, 'primeira leitura');
  for (let i = 0; i < 20; i++) { relogio.t += 5000; c.escritorioResumoJogos(false); }
  assert.equal(pedidos.length, 1, '100 s fora de vista: nenhuma leitura nova (antes eram 5)');
  relogio.t += 25000; c.escritorioResumoJogos(false); assert.equal(pedidos.length, 2, 'passou de 2 min: lê de reserva');
  fora.v = false; relogio.t += 20000; c.escritorioResumoJogos(false); assert.equal(pedidos.length, 3, 'voltou à vista: 20 s');
  c.escritorioResumoJogos(true); assert.equal(pedidos.length, 4, 'aviso de jogo lê na hora');
});

test('agentes: com a central fora, as falhas seguidas espaçam (15 s, 30 s, 1 min… até 5 min); voltou, 15 s de novo', async () => {
  const { criarFonteAgentes, AGENTES_ESPERA_MAX } = await import('../mundo/atividade-agentes.mjs');
  let t = 0, chamadas = 0, falhar = true;
  const f = criarFonteAgentes({ agora: () => t, buscar: async () => { chamadas++; if (falhar) throw new Error('503'); return { agentes: [] }; } });
  // 10 min de Hoje parado com o relógio de 5 s (sincronizar) chamando atualizar(): antes eram 40 pedidos.
  for (; t <= 600000; t += 5000) await f.atualizar();
  assert.ok(chamadas <= 9, `falhando, ${chamadas} pedidos em 10 min`);
  assert.equal(AGENTES_ESPERA_MAX, 300000);
  falhar = false; await f.atualizar(true); const n = chamadas;
  for (let i = 0; i < 12; i++) { t += 5000; await f.atualizar(); }
  assert.equal(chamadas - n, 4, 'no ar: a cada 15 s, como antes');
});

test('cartão do VYBES: com a central fora, não repete a cada 15 s para sempre', async () => {
  const src = ler('vybe-vybes.js');
  const ini = src.indexOf('let vybesConferidoEm'), fim = src.indexOf('setInterval(conferirCartaoVybes');
  assert.ok(ini >= 0 && fim > ini);
  const relogio = { t: 1_000_000 }; let pedidos = 0;
  const el = () => ({ classList: { toggle() {}, remove() {} }, innerHTML: '', textContent: '' });
  const els = { 'station-vybes': el(), 'metrica-vybes': el(), 'mode-gate': {} };
  const c = vm.createContext({ Date: { now: () => relogio.t }, Math, document: { hidden: false, getElementById: (id) => els[id] }, getComputedStyle: () => ({ display: 'block' }),
    fetch: async () => { pedidos++; return { ok: false, json: async () => ({}) }; } });
  vm.runInContext(src.slice(ini, fim), c);
  for (let i = 0; i < 60; i++) { await c.conferirCartaoVybes(); relogio.t += 10000; } // 10 min com o relógio de 10 s
  assert.ok(pedidos <= 8, `central fora: ${pedidos} pedidos em 10 min (antes eram 40)`);
});
