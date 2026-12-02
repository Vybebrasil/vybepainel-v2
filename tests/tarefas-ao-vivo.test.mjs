// As tarefas se atualizam sozinhas (Reriston, 02/12/2026: "tenho que dar F5 pra
// ver o que mudou nas minhas atividades").
//
// Duas causas: as solicitações do quadro de Demandas eram lidas uma vez e nunca
// mais; e a releitura das peças parava depois de 20 minutos sem mexer o mouse no
// navegador — quem trabalha no Photoshop com o Vybe OS no outro monitor via a
// lista congelada.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

function contextoSync() {
  const eventos = {}, esperas = [];
  const doc = { hidden: false, addEventListener: (n, f) => { eventos['doc:' + n] = f; }, getElementById: () => null };
  const c = vm.createContext({
    document: doc, localStorage: { getItem: () => null, setItem() {} }, setInterval: () => 0,
    setTimeout: (f, ms) => { esperas.push(ms); return esperas.length; }, clearTimeout() {},
    addEventListener: (n, f) => { eventos[n] = f; }, window: { dispatchEvent() {} }, Event: class { constructor(t) { this.type = t; } }, Date, console,
  });
  vm.runInContext(readFileSync('vybe-sync.js', 'utf8'), c);
  return { c, doc, esperas };
}

test('aba à vista e pessoa em outro programa: as peças seguem relidas, de minuto em minuto', async () => {
  const { c, doc, esperas } = contextoSync();
  const agora = Date.now();
  assert.equal(vm.runInContext(`painelConsultaDevagar(${agora + 25 * 60e3})`, c), true, '25 min sem mexer, aba à vista: segue');
  assert.equal(vm.runInContext(`painelConsultaDevagar(${agora + 4 * 3600e3})`, c), false, 'ninguém há 4 horas (a noite): para');
  doc.hidden = true;
  assert.equal(vm.runInContext(`painelConsultaDevagar(${agora})`, c), false, 'aba escondida: não conta como olhando');
  doc.hidden = false;

  // O laço: sem gesto há 25 min, pergunta e marca a próxima para daqui a 60 s (antes: parava).
  let perguntas = 0;
  c.pullOperationalMirror = async () => { perguntas++; return true; };
  vm.runInContext(`PAINEL_ULTIMO_GESTO = ${agora - 25 * 60e3}`, c);
  vm.runInContext('startOperationalMirrorFeed()', c);
  await new Promise((ok) => setImmediate(ok));
  assert.equal(perguntas, 1);
  assert.deepEqual(esperas, [60000]);
});

test('com alguém mexendo, o ritmo continua o de 15 s', async () => {
  const { c, esperas } = contextoSync();
  c.pullOperationalMirror = async () => true;
  vm.runInContext('startOperationalMirrorFeed()', c);
  await new Promise((ok) => setImmediate(ok));
  assert.deepEqual(esperas, [15000]);
});

function contextoDominio(respostas) {
  const pedidos = [];
  const c = vm.createContext({
    console, localStorage: { getItem: () => null, setItem() {} },
    fetch: async (url) => { pedidos.push(String(url)); const r = respostas.shift(); return { ok: true, status: 200, json: async () => r }; },
  });
  vm.runInContext(readFileSync('vybe-dominio.js', 'utf8'), c);
  return { c, pedidos };
}

test('solicitações: a pergunta "o que mudou?" vai para o quadro de Demandas e não mexe na base das peças', async () => {
  const base = { incremental: false, itens: [{ id: 1, titulo: 'Card antigo' }], gerado_em: '2026-12-02T10:00:00.000Z', assinatura: 'a1' };
  const nova = { incremental: true, mudou: true, itens: [{ id: 2, titulo: 'Card novo' }], ids: [1, 2], gerado_em: '2026-12-02T10:00:30.000Z', assinatura: 'a2', total_no_recorte: 2 };
  const nada = { incremental: true, itens: [], gerado_em: '2026-12-02T10:01:00.000Z', assinatura: 'a2' };
  const { c, pedidos } = contextoDominio([base, nova, nada]);

  const primeira = await vm.runInContext("buscarMudancas('demandas')", c);
  assert.equal(primeira.mudou, true);
  assert.match(pedidos[0], /\/api\/conteudos\?board=demandas$/);

  const segunda = await vm.runInContext("buscarMudancas('demandas')", c);
  assert.match(pedidos[1], /\/api\/conteudos\?board=demandas&desde=2026-12-02T10%3A00%3A00\.000Z&assinatura=a1$/);
  assert.equal(segunda.mudou, true);
  assert.deepEqual(Array.from(segunda.dados.itens, (i) => i.id).sort(), [1, 2], 'a solicitação nova entra');

  const terceira = await vm.runInContext("buscarMudancas('demandas')", c);
  assert.equal(terceira.mudou, false, 'nada mudou: a tela nem redesenha');
  assert.equal(vm.runInContext('DOMINIO_ULTIMA_RESPOSTA', c), null, 'a base das peças fica intacta');
});

function contextoDemandas() {
  const c = vm.createContext({ console, window: { addEventListener() {}, removeEventListener() {} }, localStorage: { getItem: () => null, setItem() {} },
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} } });
  for (const f of ['vybe-config.js', 'vybe-demandas.js']) vm.runInContext(readFileSync(f, 'utf8'), c);
  const chamadas = { buscar: 0, pintou: 0 };
  let proxima = { dados: { itens: [] }, mudou: false };
  Object.assign(c, {
    fonteDeLeitura: () => 'dominio',
    buscarMudancas: async (q) => { assert.equal(q, 'demandas'); chamadas.buscar++; return proxima; },
    demandasComoItensDoMonday: (d) => d.itens, processDemandas: (l) => l.map((i) => ({ ...i, processada: true })),
    syncStatusLegendColors() {}, renderIntegratedOperationalViews: () => { chamadas.pintou++; },
  });
  return { c, chamadas, mudar: (p) => { proxima = p; } };
}

test('solicitações: só relê o que já foi lido uma vez, de 30 em 30 s, e só repinta quando mudou', async () => {
  const { c, chamadas, mudar } = contextoDemandas();
  const t0 = Date.now();
  assert.equal(await c.puxarDemandas({ agora: t0 }), false, 'nunca lidas: não baixa o quadro por conta própria');
  assert.equal(chamadas.buscar, 0);

  vm.runInContext("unifiedDemandasState='ready'; DADOS_DEMANDAS=[{id:1}]", c);
  assert.equal(await c.puxarDemandas({ agora: t0 }), false, 'nada mudou');
  assert.equal(chamadas.pintou, 0);

  mudar({ dados: { itens: [{ id: 1 }, { id: 2 }] }, mudou: true });
  assert.equal(await c.puxarDemandas({ agora: t0 + 10e3 }), false, 'antes dos 30 s não pergunta de novo');
  assert.equal(chamadas.buscar, 1);
  assert.equal(await c.puxarDemandas({ agora: t0 + 31e3 }), true);
  assert.deepEqual(vm.runInContext('DADOS_DEMANDAS.map(d=>d.id)', c), [1, 2]);
  assert.equal(chamadas.pintou, 1);
  // Voltou para a aba (força): pergunta na hora.
  assert.equal(await c.puxarDemandas({ agora: t0 + 32e3, forcar: true }), true);
  assert.equal(chamadas.buscar, 3);
});
