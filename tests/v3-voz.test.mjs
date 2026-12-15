// O motor novo de voz e presença do v3 (v3/src/regras/voz.ts e v3/src/voz/presenca.ts). SAFE: sem rede, sem
// dispositivos. As regras são comparadas com as funções do sistema atual (vybe-escritorio.js), rodadas em VM;
// o cliente de presença roda com um socket e um relógio de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { ESTADO_INICIAL, canalDaZona, canalAlvo, faseDaChamada, faseComPrazo, avisoDaTransicao, avisarTransicao, midiaDaChamada, pessoaDoParticipante, ouco, recuoDoSocket, recuoDaVoz, esperaDaConversa, msg, urlDoSocket, lerMensagem, zonasTrancadas, pessoasOnline, outraAbaConectada, botaoDaVoz, PRAZO_DA_VOZ } from '../v3/src/regras/voz.ts';
import { criarPresenca } from '../v3/src/voz/presenca.ts';

const office = readFileSync(new URL('../vybe-escritorio.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const mundo = readFileSync(new URL('../vybe-mundo.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
function fonte(src, nome) { const ini = src.search(new RegExp(`\\n(?:async )?function ${nome}\\(`)); assert.ok(ini >= 0, nome); return src.slice(ini, src.indexOf('\n}', ini + 1) + 2); }
// As funções do sistema atual, em VM, sobre um `escritorio` que o teste monta.
const ctx = vm.createContext({ escritorio: {}, navigator: { mediaDevices: { getDisplayMedia() {} } }, escritorioOutrosNaChamada: (c) => c?.outros || [] });
for (const f of ['escritorioCanal', 'escritorioFaseChamada', 'escritorioMidiaChamada', 'escritorioTextoTransicao']) vm.runInContext(fonte(office, f), ctx);
const json = (x) => JSON.parse(JSON.stringify(x));
// O estado do v3 no formato do sistema atual.
const legado = (e) => ({ emOutraAba: e.emOutraAba, base: { demo: e.demo, convidado: e.convidado, eu: '1' }, conectado: e.conectado, conectando: e.conectando, erroConexao: e.erroConexao, socketCaiu: e.socketCaiu, vozPausada: e.vozPausada,
  zona: e.zona, trancas: new Set(e.trancas), online: e.online, chamada: e.naChamada ? {} : null, canalChamada: e.canalDaChamada, vozOscilou: e.vozOscilou, falhaConversa: e.falhaConversa, entrandoChamada: e.entrandoChamada, vozCaiu: e.vozCaiu, etapaVoz: e.etapaVoz });

test('a fase da chamada e o canal de voz dão o mesmo resultado do sistema atual, em milhares de estados', () => {
  // Um gerador simples e repetível: cada campo assume alguns valores e o conjunto é percorrido por sorteio fixo.
  let semente = 12345; const sorte = () => (semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648, um = (l) => l[Math.floor(sorte() * l.length)], bool = (p = 0.5) => sorte() < p;
  let conferidos = 0; const fases = new Set();
  for (let i = 0; i < 6000; i++) {
    const zona = um(['', 'foco', 'cafe', 'sala-2', 'reuniao']);
    const e = { ...ESTADO_INICIAL, demo: bool(0.05), convidado: bool(0.1), emOutraAba: bool(0.05), conectado: bool(0.8), conectando: bool(0.3), erroConexao: um(['', 'a conexão caiu']), socketCaiu: bool(0.1), zona,
      trancas: um([[], ['sala-2'], ['cafe', 'reuniao']]), online: um([[], [{ id: '9', nome: 'Visita', zona: 'cafe', convidado: true }], [{ id: '3', nome: 'Bia', zona: 'sala-2' }]]),
      vozPausada: bool(0.1), naChamada: bool(0.6), canalDaChamada: um(['', 'escritorio', 'sala-2', 'cafe']), vozOscilou: bool(0.15), vozCaiu: bool(0.15), falhaConversa: um(['', 'parou em: conectando o áudio']), entrandoChamada: bool(0.3), etapaVoz: um(['', 'pedindo acesso à conversa']) };
    const o = { online: bool(0.9), outraAba: bool(0.05) };
    ctx.escritorio = legado(e);
    assert.deepEqual(canalDaZona(e.zona, e), vm.runInContext('escritorioCanal(escritorio.zona)', ctx), `canal ${JSON.stringify(e)}`);
    ctx.o = o;
    const esperado = json(vm.runInContext('escritorioFaseChamada(escritorio, o)', ctx)), obtido = json(faseDaChamada(e, o));
    assert.deepEqual(obtido, esperado, `fase ${JSON.stringify({ e, o })}`);
    fases.add(obtido.fase); conferidos++;
  }
  assert.equal(conferidos, 6000);
  assert.deepEqual([...fases].sort(), ['caiu', 'conectando', 'fora', 'indisponivel', 'na-sala', 'outra-aba', 'reconectando', 'sem-voz']); // as oito fases apareceram
  assert.deepEqual([canalAlvo('', ESTADO_INICIAL), canalAlvo('foco', ESTADO_INICIAL), canalAlvo('cafe', ESTADO_INICIAL), canalAlvo('cafe', { ...ESTADO_INICIAL, trancas: ['cafe'] })], ['escritorio', 'escritorio', 'escritorio', 'cafe']);
});

test('o prazo de 15 s, o aviso de cada transição e a mídia dos botões, como no sistema atual', () => {
  assert.ok(office.includes('const ESCRITORIO_VOZ_PRAZO = 15000;')); assert.equal(PRAZO_DA_VOZ, 15000);
  const conectando = { fase: 'conectando', etapa: 'preparando a voz' };
  let r = faseComPrazo(conectando, null, 1000); assert.deepEqual(r, { marca: { fase: 'conectando', em: 1000 }, fase: { ...conectando, desde: 1000 } });
  r = faseComPrazo(conectando, r.marca, 16001); assert.deepEqual(r.fase, { fase: 'caiu', motivo: 'demorou demais para conectar', atrasado: true, etapa: 'preparando a voz', desde: 1000 });
  assert.equal(faseComPrazo({ fase: 'reconectando', motivo: 'A voz caiu' }, { fase: 'reconectando', em: 0 }, 20000).fase.motivo, 'A voz caiu');
  assert.equal(faseComPrazo({ fase: 'reconectando', motivo: 'Sem internet', semRede: true }, { fase: 'reconectando', em: 0 }, 99999).fase.fase, 'reconectando'); // sem internet não vira "caiu"
  assert.equal(faseComPrazo({ fase: 'na-sala' }, r.marca, 20000).marca.em, 20000); // mudou de fase: o relógio recomeça
  const F = ['', 'fora', 'conectando', 'na-sala', 'reconectando', 'caiu', 'sem-voz', 'outra-aba', 'indisponivel'];
  for (const a of F) for (const d of F.slice(1)) for (const jaCaiu of [false, true]) for (const motivo of ['', 'demorou demais para conectar.'])
    assert.equal(avisoDaTransicao(a, d, motivo, jaCaiu), vm.runInContext(`escritorioTextoTransicao(${JSON.stringify(a)}, ${JSON.stringify(d)}, ${JSON.stringify(motivo)}, { jaCaiu: ${jaCaiu} })`, ctx), `${a} → ${d}`);
  // A memória dos avisos: o "caiu" sai uma vez; "a voz voltou" sai ao voltar; no máximo um aviso a cada 4 s.
  let mem = { vista: 'conectando', avisoEm: 0, caiuAvisado: false }, x = avisarTransicao(mem, { fase: 'caiu', motivo: 'a conexão não voltou', desde: 0 }, 10000);
  assert.equal(x.aviso, 'A voz não conectou: a conexão não voltou. Use Tentar de novo.'); mem = x.mem;
  x = avisarTransicao(mem, { fase: 'conectando', desde: 0 }, 11000); mem = x.mem; x = avisarTransicao(mem, { fase: 'caiu', motivo: 'x', desde: 0 }, 30000); assert.equal(x.aviso, ''); mem = x.mem;
  x = avisarTransicao(mem, { fase: 'na-sala', desde: 0 }, 40000); assert.deepEqual([x.aviso, x.mem.caiuAvisado], ['A voz voltou: você está na sala de novo.', false]);
  // A mídia: mesmas respostas para as combinações de microfone, câmera, tela, erros e som bloqueado.
  for (const fase of ['na-sala', 'fora', 'conectando']) for (const audio of [true, false]) for (const video of [true, false]) for (const tela of [true, false]) for (const erro of [true, false]) for (const som of [true, false]) {
    ctx.escritorio = { base: { eu: '1' }, chamada: { self: { audioEnabled: audio, videoEnabled: video, screenShareEnabled: tela }, outros: [{ screenShareEnabled: true, customParticipantId: '7:abc' }, { screenShareEnabled: false, customParticipantId: '8:def' }] }, erroMic: erro ? {} : null, erroCamera: erro ? {} : null, somBloqueado: som };
    assert.deepEqual(midiaDaChamada(fase, { audio, video, tela, erroMic: erro, erroCamera: erro, somBloqueado: som, telaPossivel: true, eu: '1', outrosNaTela: ['7'] }), json(vm.runInContext(`escritorioMidiaChamada(${JSON.stringify(fase)})`, ctx)));
  }
  assert.equal(midiaDaChamada('na-sala', { audio: false, video: false, tela: false, erroMic: false, erroCamera: false, somBloqueado: false, telaPossivel: false, eu: '1', outrosNaTela: [] }).tela, 'sem-suporte');
  assert.deepEqual([pessoaDoParticipante('7:abc'), pessoaDoParticipante(undefined)], ['7', '']);
  const online = [{ id: '3', nome: 'Bia', zona: 'cafe' }, { id: '4', nome: 'Rui', zona: 'reuniao' }];
  assert.deepEqual([ouco('3', 'cafe', online), ouco('4', 'cafe', online), ouco('3', '', online), ouco('3', 'foco', [{ id: '3', nome: 'Bia', zona: 'foco' }])], [true, false, false, false]);
});

test('os tempos, as mensagens, uma aba por navegador e o botão da voz', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(recuoDoSocket), [600, 1200, 2400, 4800, 9600, 10000, 10000, 10000]);
  assert.ok(office.includes('Math.min(10000, 600 * 2 ** (escritorio.tentativasReconexao - 1))') || /Math\.min\(10000,\s*600\s*\*\s*2\s*\*\*/.test(office));
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 20].map(recuoDaVoz), [1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
  assert.deepEqual([esperaDaConversa('escritorio'), esperaDaConversa('sala-2')], [0, 400]);
  assert.deepEqual([msg.entrar('abc'), msg.entrar('abc', true), msg.ping(), msg.status('foco'), msg.chamar('p-12'), msg.mover({ sala: 'criacao', zona: 'sala-2', x: 50, y: 60 })],
    [{ type: 'presence:join', payload: { token: 'abc' } }, { type: 'presence:join', payload: { token: 'abc', observar: true } }, { type: 'system:ping', payload: {} }, { type: 'presence:status', payload: { status: 'foco' } }, { type: 'conversation:summon', payload: { id: '12' } }, { type: 'presence:move', payload: { sala: 'criacao', zona: 'sala-2', x: 50, y: 60 } }]);
  for (const t of ['presence:join', 'presence:move', 'presence:status', 'system:ping', 'conversation:summon', 'session:ready', 'presence:update', 'zone:locks']) assert.ok(office.includes(`"${t}"`), t);
  assert.equal(urlDoSocket('https://escritorio.exemplo.dev/'), 'wss://escritorio.exemplo.dev/room/vybe-os');
  assert.deepEqual([lerMensagem('{"type":"session:ready","payload":{}}'), lerMensagem('lixo'), lerMensagem('{"x":1}')], [{ type: 'session:ready', payload: {} }, null, null]);
  assert.deepEqual([zonasTrancadas([{ zona: 'cafe', permitidos: ['1'] }, {}]), zonasTrancadas(null), pessoasOnline([{ id: 3, nome: 'Bia', zona: 'cafe' }, null, {}]).map((p) => [p.id, p.zona])], [['cafe'], [], [['3', 'cafe']]]);
  const marca = JSON.stringify({ aba: 'outra', em: 100000 });
  assert.deepEqual([outraAbaConectada(marca, 'minha', 105000), outraAbaConectada(marca, 'minha', 112001), outraAbaConectada(marca, 'outra', 105000), outraAbaConectada('lixo', 'minha', 0)], [true, false, false, false]);
  // O botão: os mesmos rótulos e dicas de botaoVozHtml; "Entrar" só na fase "fora".
  const bt = (f) => botaoDaVoz(f);
  assert.deepEqual(['fora', 'na-sala', 'conectando', 'reconectando', 'caiu', 'outra-aba', 'indisponivel', 'sem-voz'].map((fase) => [bt({ fase }).rotulo, bt({ fase }).acao]),
    [['Entrar', 'entrar'], ['Dentro', ''], ['Conectando…', ''], ['Reconectando…', ''], ['Tentar de novo', 'tentar'], ['Usar aqui', 'usar-aqui'], ['Sem voz', ''], ['', '']]);
  assert.equal(bt({ fase: 'reconectando', semRede: true }).rotulo, 'Sem internet');
  for (const t of ['Você está na chamada desta sala', 'Entrar na chamada da sala (você entra mudo)', 'A voz está aberta em outra aba deste navegador: trazer para esta', 'voltando sozinho', 'Clique para tentar de novo']) { assert.ok(mundo.includes(t), t); }
  assert.equal(bt({ fase: 'caiu', motivo: 'a conexão caiu' }).dica, 'A voz não conectou: a conexão caiu. Clique para tentar de novo');
});

// ── O cliente de presença, com socket e relógio de mentira.
function bancada({ entrada = { ok: true, worker: 'https://w.exemplo.dev', token: 'cracha-1' } } = {}) {
  const sockets = [], timers = []; let agora = 0, n = 0, pedidos = 0;
  const deps = {
    pedirEntrada: async () => { pedidos++; if (b.entradaFalha) throw new Error('sem rede'); return { ...b.entrada, token: `cracha-${pedidos}` }; },
    novoSocket: (url) => { const s = { url, readyState: 0, enviados: [], fechado: false, send(t) { this.enviados.push(JSON.parse(t)); }, close() { this.fechado = true; this.readyState = 3; }, onopen: null, onmessage: null, onclose: null, onerror: null }; sockets.push(s); return s; },
    agendar: (f, ms) => { const t = { id: ++n, em: agora + ms, f, repete: 0 }; timers.push(t); return t; }, cancelar: (t) => { if (t) t.morto = true; },
    repetir: (f, ms) => { const t = { id: ++n, em: agora + ms, f, repete: ms }; timers.push(t); return t; }, pararDeRepetir: (t) => { if (t) t.morto = true; },
  };
  const eventos = [];
  const b = { entrada, entradaFalha: false, sockets, eventos, get pedidos() { return pedidos; },
    p: criarPresenca(deps, { aoMudar: (e) => eventos.push(['mudou', e.conectado, e.conectando, e.socketCaiu, e.erroConexao]), aoReceber: (m) => eventos.push(['recebeu', m.type]), aoEntrar: (r) => eventos.push(['entrou', r]), aoAvisar: (t) => eventos.push(['aviso', t]), aoDesistir: () => eventos.push(['desistiu']) }),
    async passar(ms) { const fim = agora + ms; for (;;) { const t = timers.filter((x) => !x.morto && x.em <= fim).sort((a, c) => a.em - c.em || a.id - c.id)[0]; if (!t) break; agora = t.em; if (t.repete) t.em += t.repete; else t.morto = true; t.f(); await new Promise((r) => setImmediate(r)); } agora = fim; },
    abrir(s) { s.readyState = 1; s.onopen?.(); }, receber(s, type, payload = {}) { s.onmessage?.({ data: JSON.stringify({ type, payload }) }); }, cair(s) { s.readyState = 3; s.onclose?.(); },
  };
  return b;
}
const pronto = async (b, i = b.sockets.length - 1) => { b.abrir(b.sockets[i]); b.receber(b.sockets[i], 'session:ready'); };

test('presença: entra com o crachá na primeira mensagem, bate o ping e troca de crachá aos 270 s sem piscar', async () => {
  const b = bancada(); await b.p.conectar();
  assert.equal(b.sockets[0].url, 'wss://w.exemplo.dev/room/vybe-os'); assert.ok(!b.sockets[0].url.includes('cracha'), 'o crachá nunca vai na URL');
  b.abrir(b.sockets[0]); assert.deepEqual(b.sockets[0].enviados, [{ type: 'presence:join', payload: { token: 'cracha-1' } }]);
  assert.equal(b.p.estado().conectado, false); b.receber(b.sockets[0], 'session:ready');
  assert.deepEqual([b.p.estado().conectado, b.p.estado().conectando, b.eventos.at(-1)], [true, false, ['entrou', false]]);
  b.receber(b.sockets[0], 'presence:update', []); assert.deepEqual(b.eventos.at(-1), ['recebeu', 'presence:update']);
  await b.passar(30_000); assert.deepEqual(b.sockets[0].enviados.at(-1), { type: 'system:ping', payload: {} });
  assert.equal(b.p.enviar({ type: 'presence:status', payload: { status: 'foco' } }), true);
  // Aos 270 s: pede crachá novo e abre outro socket; o antigo só fecha quando o novo está pronto; a tela não muda.
  const antes = b.eventos.filter((e) => e[0] === 'mudou').length;
  await b.passar(240_000); assert.equal(b.sockets.length, 2); assert.equal(b.sockets[0].fechado, false); assert.equal(b.p.estado().conectado, true);
  b.abrir(b.sockets[1]); assert.deepEqual(b.sockets[1].enviados[0], { type: 'presence:join', payload: { token: 'cracha-2' } });
  b.receber(b.sockets[1], 'session:ready');
  assert.deepEqual([b.sockets[0].fechado, b.p.estado().conectado, b.p.estado().socketCaiu, b.eventos.at(-1)], [true, true, false, ['entrou', true]]);
  assert.ok(b.eventos.filter((e) => e[0] === 'mudou').slice(antes).every((e) => e[1] === true && e[3] === false), 'ninguém viu "desconectado" durante a troca');
  b.cair(b.sockets[0]); assert.equal(b.p.estado().socketCaiu, false, 'o fechamento do socket aposentado não mexe no estado');
});

test('presença: se o socket cai estando dentro, volta com recuo e desiste na 9ª tentativa; fora, mostra o motivo', async () => {
  const b = bancada(); await b.p.conectar(); await pronto(b);
  b.cair(b.sockets[0]);
  assert.deepEqual([b.p.estado().conectado, b.p.estado().socketCaiu, b.eventos.at(-1)], [true, true, ['aviso', 'Conexão instável. Reconectando…']]);
  // Volta na primeira tentativa (0,6 s) e zera o recuo.
  await b.passar(600); assert.equal(b.sockets.length, 2); await pronto(b);
  assert.deepEqual([b.p.estado().conectado, b.p.estado().socketCaiu], [true, false]);
  // Agora a rede some de vez: oito tentativas com o recuo certo e a nona desiste.
  b.entradaFalha = true; b.cair(b.sockets[1]);
  const esperas = [600, 1200, 2400, 4800, 9600, 10000, 10000, 10000];
  for (const [i, ms] of esperas.entries()) { await b.passar(ms - 1); assert.equal(b.pedidos, 2 + i, `antes da tentativa ${i + 1}`); await b.passar(1); assert.equal(b.pedidos, 3 + i, `tentativa ${i + 1}`); }
  assert.deepEqual(b.eventos.slice(-3), [['mudou', false, false, false, 'a conexão caiu'], ['desistiu'], ['aviso', 'A conexão caiu. Use Entrar no escritório para voltar.']]);
  assert.equal(b.p.querEstarDentro(), false);
  // Primeira entrada sem resposta do servidor em 15 s: fecha o socket e diz o motivo.
  const c = bancada(); await c.p.conectar(); c.abrir(c.sockets[0]); await c.passar(15_000);
  assert.deepEqual([c.sockets[0].fechado, c.p.estado().conectado, c.p.estado().erroConexao], [true, false, 'o escritório não respondeu']);
  // Demonstração (sem Worker): fica a base, sem socket e sem erro.
  const d = bancada({ entrada: { ok: true, demo: true, worker: null, token: null } }); await d.p.conectar();
  assert.deepEqual([d.sockets.length, d.p.estado().conectado, d.p.estado().erroConexao, d.p.estado().base.demo], [0, false, '', true]);
  // Sair por vontade própria fecha tudo e não agenda volta.
  const e = bancada(); await e.p.conectar(); await pronto(e); e.p.sair(); await e.passar(60_000);
  assert.deepEqual([e.sockets[0].fechado, e.sockets.length, e.p.estado().conectado], [true, 1, false]);
  for (const t of ['Conexão instável. Reconectando…', 'A conexão caiu. Use Entrar no escritório para voltar.']) assert.ok(office.includes(t), t);
});

// ── A chamada de voz, com um motor de chamadas e um relógio de mentira.
import { criarChamada } from '../v3/src/voz/chamada.ts';
function emissor() { const ev = {}; return { on(n, f) { (ev[n] ||= []).push(f); }, emit(n, ...a) { for (const f of ev[n] || []) f(...a); } }; }
function mesa({ micNegado = false, acessoFalha = false } = {}) {
  const timers = []; let agora = 0, n = 0;
  const t = { reunioes: [], micNegado, acessoFalha, initFalhaComMic: false, joinPendente: false, pedidos: [], avisos: [], tocando: new Map(), tocarFalha: false, estados: [] };
  const motor = { init: async ({ authToken, defaults, modules }) => {
    if (defaults.audio && t.initFalhaComMic) throw new Error('microfone ocupado');
    const self = { ...emissor(), id: 'eu-1', customParticipantId: '1:aaa', audioEnabled: Boolean(defaults.audio && !t.micNegado), videoEnabled: false, screenShareEnabled: false };
    self.enableAudio = async () => { if (t.micNegado) throw new Error('negado'); self.audioEnabled = true; self.emit('audioUpdate'); };
    self.disableAudio = async () => { self.audioEnabled = false; self.emit('audioUpdate'); };
    self.enableVideo = async () => { self.videoEnabled = true; self.emit('videoUpdate'); }; self.disableVideo = async () => { self.videoEnabled = false; self.emit('videoUpdate'); };
    self.enableScreenShare = async () => { if (t.telaCancelada) throw new Error('cancelou'); self.screenShareEnabled = true; self.emit('screenShareUpdate'); }; self.disableScreenShare = async () => { self.screenShareEnabled = false; self.emit('screenShareUpdate'); };
    self.playAudio = async () => { t.playAudio = (t.playAudio || 0) + 1; };
    const joined = { ...emissor(), lista: [], toArray() { return this.lista; } };
    let soltar; const entrou = new Promise((r) => { soltar = r; });
    const m = { authToken, defaults, modules, self, participants: { joined }, saiu: false, soltar, join: () => (t.joinPendente ? entrou : Promise.resolve()), leave: async () => { m.saiu = true; } };
    t.reunioes.push(m); return m;
  } };
  const deps = {
    pedirAcesso: async (canal) => { t.pedidos.push(canal); if (t.acessoFalha) throw new Error('A voz não está configurada.'); return `acesso-${t.pedidos.length}`; },
    carregarMotor: async () => motor,
    agendar: (f, ms) => { const x = { id: ++n, em: agora + ms, f }; timers.push(x); return x; }, cancelar: (x) => { if (x) x.morto = true; },
    som: { tocar: async (id, faixa) => { if (t.tocarFalha) throw new Error('autoplay'); t.tocando.set(id, faixa); }, parar: (id) => { t.tocando.delete(id); }, pararTodos: () => { t.tocando.clear(); } },
    audio: () => ({ noiseSupression: true, echoCancellation: true, autoGainControl: true }),
  };
  t.c = criarChamada(deps, { aoMudar: (e) => t.estados.push(e), aoAvisar: (x) => t.avisos.push(x) });
  t.passar = async (ms) => { const fim = agora + ms; for (;;) { const x = timers.filter((y) => !y.morto && y.em <= fim).sort((a, b) => a.em - b.em || a.id - b.id)[0]; if (!x) break; agora = x.em; x.morto = true; x.f(); for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); } agora = fim; };
  t.respira = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
  return t;
}
const aqui = (quem = []) => ({ temVoz: true, queroFalar: false, ouve: (id) => quem.includes(id) });

test('chamada: entra muda, pede o acesso do canal, toca só quem está na mesma zona e liga o microfone a pedido', async () => {
  const t = mesa(); await t.c.sincronizar(aqui(['7'])); await t.c.entrar('escritorio', false);
  const m = t.reunioes[0];
  assert.deepEqual([t.pedidos, m.authToken, m.defaults.audio, m.defaults.video, m.modules, m.defaults.mediaConfiguration.audio.noiseSupression], [['escritorio'], 'acesso-1', false, false, { experimentalAudioPlayback: false }, true]);
  assert.deepEqual([t.c.estado().naChamada, t.c.estado().canal, t.c.estado().audio, t.avisos], [true, 'escritorio', false, ['Preparando conversa…', 'Conversa aberta. Microfone e câmera estão desligados.']]);
  // Dois na reunião geral: eu ouço só a pessoa 7 (mesma zona); a 8 está em outra sala. A minha conexão antiga não conta.
  m.participants.joined.lista = [{ id: 'p7', customParticipantId: '7:x', name: 'Bia', audioEnabled: true, audioTrack: 'faixa7' }, { id: 'p8', customParticipantId: '8:y', name: 'Rui', audioEnabled: true, audioTrack: 'faixa8' }, { id: 'velha', customParticipantId: '1:zzz', audioEnabled: true, audioTrack: 'eu' }];
  m.participants.joined.emit('participantJoined'); await t.respira();
  assert.deepEqual([[...t.tocando], t.c.estado().outros.map((p) => [p.pessoa, p.nome, p.audio])], [[['p7', 'faixa7']], [['7', 'Bia', true], ['8', 'Rui', true]]]);
  // A pessoa 8 chega na minha zona: passa a tocar; a 7 muta: para de tocar.
  await t.c.sincronizar(aqui(['7', '8'])); assert.deepEqual([...t.tocando.keys()].sort(), ['p7', 'p8']);
  m.participants.joined.lista[0].audioEnabled = false; m.participants.joined.emit('audioUpdate'); await t.respira(); assert.deepEqual([...t.tocando.keys()], ['p8']);
  // Microfone, câmera e tela.
  assert.equal(await t.c.alternar('audio'), ''); assert.equal(t.c.estado().audio, false, 'sem querer falar, o lugar desliga de novo');
  await t.c.sincronizar({ ...aqui(['8']), queroFalar: true }); assert.equal(t.c.estado().audio, true);
  await t.c.alternar('video'); await t.c.alternar('screen'); assert.deepEqual([t.c.estado().video, t.c.estado().tela], [true, true]);
  t.telaCancelada = true; await t.c.alternar('screen'); assert.equal(await t.c.alternar('screen'), 'A tela não foi compartilhada.');
  // Zona sem voz (Foco, corredor): continua na reunião, mas sem microfone, câmera, tela nem som.
  await t.c.sincronizar({ temVoz: false, queroFalar: true, ouve: () => true });
  assert.deepEqual([t.c.estado().naChamada, t.c.estado().audio, t.c.estado().video, [...t.tocando]], [true, false, false, []]);
  assert.equal(await t.c.alternar('audio'), 'Aqui não tem voz. Entre numa sala para falar.');
  // Sair por conta própria pausa a voz: não reentra sozinha.
  await t.c.sair({ manual: true }); assert.deepEqual([m.saiu, t.c.estado().naChamada, t.c.estado().pausada], [true, false, true]);
  await t.c.entrar('escritorio', false); assert.equal(t.reunioes.length, 1);
});

test('chamada: microfone que falha entra só ouvindo; falha de acesso tenta de novo com recuo; queda curta e queda de verdade', async () => {
  // O motor não inicia com microfone: entra sem ele.
  const a = mesa(); a.initFalhaComMic = true; await a.c.sincronizar({ ...aqui(), queroFalar: true }); await a.c.entrar('sala-2', true);
  assert.deepEqual([a.reunioes.length, a.reunioes[0].defaults.audio, a.c.estado().naChamada], [1, false, true]);
  // Microfone negado pelo navegador: está ouvindo, e o aviso diz o motivo.
  const b = mesa({ micNegado: true }); await b.c.sincronizar({ ...aqui(), queroFalar: true }); await b.c.entrar('escritorio', true);
  assert.deepEqual([b.c.estado().audio, b.c.estado().erroMic, b.avisos.at(-1)], [false, 'Microfone bloqueado', 'Você está ouvindo, mas seu microfone não ligou: microfone bloqueado.']);
  // O servidor da conversa falha: guarda o motivo e tenta de novo em 1, 2, 4 s… sem desistir.
  const c = mesa({ acessoFalha: true }); await c.c.entrar('escritorio', false);
  assert.deepEqual([c.c.estado().naChamada, c.c.estado().falha, c.c.estado().entrando], [false, 'A voz não está configurada.', false]);
  await c.passar(999); assert.equal(c.pedidos.length, 1); await c.passar(1); assert.equal(c.pedidos.length, 2); await c.passar(2000); assert.equal(c.pedidos.length, 3);
  c.acessoFalha = false; await c.passar(4000); assert.deepEqual([c.pedidos.length, c.c.estado().naChamada, c.c.estado().falha], [4, true, '']);
  // Entrada que não anda: em 20 s vira "parou em: …".
  const d = mesa(); d.joinPendente = true; const indo = d.c.entrar('escritorio', false); await d.respira(); assert.equal(d.c.estado().etapa, 'conectando o áudio');
  await d.passar(20_000); await indo; assert.deepEqual([d.c.estado().falha, d.reunioes[0].saiu], ['parou em: entrando na sala de voz', true]);
  // Queda curta: espera 12 s a volta na mesma reunião; voltou, segue como estava.
  const e = mesa(); await e.c.sincronizar(aqui()); await e.c.entrar('escritorio', false);
  e.reunioes[0].self.emit('roomLeft', { state: 'disconnected' }); assert.deepEqual([e.c.estado().vozOscilou, e.c.estado().naChamada], [true, true]);
  await e.passar(5000); e.reunioes[0].self.emit('roomJoined'); await e.passar(10_000); assert.deepEqual([e.c.estado().vozOscilou, e.c.estado().naChamada, e.reunioes.length], [false, true, 1]);
  // Não voltou em 12 s: larga a reunião velha, avisa e reentra.
  e.reunioes[0].self.emit('roomLeft', { state: 'disconnected' }); await e.passar(12_000);
  assert.deepEqual([e.reunioes[0].saiu, e.c.estado().vozCaiu, e.avisos.at(-1)], [true, true, 'A conversa caiu. Reconectando…']);
  await e.passar(1000); assert.deepEqual([e.reunioes.length, e.c.estado().naChamada, e.c.estado().vozCaiu], [2, true, false]);
  // Queda de verdade (outro estado): reentra direto, com o mesmo recuo.
  e.reunioes[1].self.emit('roomLeft', { state: 'ended' }); assert.equal(e.c.estado().naChamada, false); await e.passar(1000); assert.equal(e.reunioes.length, 3);
  // Som bloqueado pelo navegador: marca, e "Ativar som" destrava.
  const f = mesa(); f.tocarFalha = true; await f.c.sincronizar(aqui(['7'])); await f.c.entrar('escritorio', false);
  f.reunioes[0].participants.joined.lista = [{ id: 'p7', customParticipantId: '7:x', audioEnabled: true, audioTrack: 'faixa7' }]; f.reunioes[0].participants.joined.emit('participantJoined'); await f.respira();
  assert.equal(f.c.estado().somBloqueado, true); f.tocarFalha = false; await f.c.liberarSom(); await f.respira(); assert.deepEqual([f.c.estado().somBloqueado, f.playAudio, [...f.tocando.keys()]], [false, 1, ['p7']]);
  for (const x of ['Preparando conversa…', 'Conversa aberta. Microfone e câmera estão desligados.', 'A conversa caiu. Reconectando…', 'Aqui não tem voz. Entre numa sala para falar.', 'A tela não foi compartilhada.', 'pedindo acesso à conversa', 'carregando o motor de chamadas', 'conectando o áudio', 'experimentalAudioPlayback']) assert.ok(office.includes(x), x);
});

// ── O que a barra e o painel Salas mostram (regras de texto) e para onde a pessoa vai.
import { salaDeConversa, SALA_DE_CONVERSA, salaInicial, acaoDeEntrar, textoDaPecaDaVoz, fraseDaFase, estadoDaVozNoPainel, cartaoForaDasSalas } from '../v3/src/regras/voz.ts';
import { ZONAS_DO_PREDIO } from '../mundo/planta.mjs';

test('as salas, o botão da voz por fase e os textos da barra e do painel Salas', () => {
  // A conversa escrita de cada zona é a da planta do Escritório (CENAS e ALA_SALAS).
  const planta = readFileSync(new URL('../vybe-escritorio-planta.js', import.meta.url), 'utf8');
  for (const [zona, sala] of Object.entries(SALA_DE_CONVERSA)) assert.match(planta, new RegExp(`\["${zona}", "[^"]+", "${sala}"`), zona);
  assert.ok(planta.includes('const ALA_SALAS = ["atendimento", "atendimento", "atendimento", "criacao", "criacao", "criacao", "producao", "producao", "producao"];'));
  assert.deepEqual(['sala-0', 'sala-4', 'sala-8', 'sala-4-andar-1', 'cafe', 'auditorio', 'desconhecida'].map(salaDeConversa), ['atendimento', 'criacao', 'producao', 'criacao', 'convivencia', 'reuniao', 'convivencia']);
  for (const zona of Object.keys(ZONAS_DO_PREDIO)) assert.ok(/^sala-\d+$/.test(zona) || zona in SALA_DE_CONVERSA, `zona do prédio sem conversa: ${zona}`);
  const existe = (z) => z in ZONAS_DO_PREDIO;
  assert.deepEqual([salaInicial('cafe', 'sala-2', existe), salaInicial('foco', 'sala-2', existe), salaInicial('sumiu', 'sala-2', existe), salaInicial('', '', existe)], ['cafe', 'sala-2', 'sala-2', '']);
  // O botão: clique repetido em conectando/dentro não faz nada; "Entrar" retoma a voz pausada ou conecta.
  const dentro = { conectado: true, conectando: false, temCanal: true };
  assert.deepEqual(['conectando', 'reconectando', 'na-sala', 'indisponivel', 'sem-voz', 'caiu', 'outra-aba'].map((f) => acaoDeEntrar(f, dentro)), ['nada', 'nada', 'nada', 'nada', 'nada', 'tentar', 'assumir']);
  assert.deepEqual([acaoDeEntrar('fora', dentro), acaoDeEntrar('fora', { conectado: false, conectando: false, temCanal: false }), acaoDeEntrar('fora', { conectado: false, conectando: true, temCanal: false })], ['retomar', 'conectar', 'nada']);
  // A peça da voz.
  assert.deepEqual([textoDaPecaDaVoz({ nomeDaSala: 'Café', fase: 'na-sala', naZona: 3, naTela: [] }), textoDaPecaDaVoz({ nomeDaSala: 'Café', fase: 'na-sala', naZona: 0, naTela: [] }), textoDaPecaDaVoz({ nomeDaSala: '', fase: 'fora', naZona: 0, naTela: [] }), textoDaPecaDaVoz({ nomeDaSala: 'Café', fase: 'conectando', naZona: 2, naTela: [] }), textoDaPecaDaVoz({ nomeDaSala: 'Café', fase: 'na-sala', naZona: 2, naTela: ['Bia', 'Rui'] })],
    ['Café · 3 na voz', 'Café · vazia', 'Fora das salas · vazia', 'Café', 'Café · 2 na voz · Bia e Rui na tela']);
  assert.deepEqual([fraseDaFase({ fase: 'na-sala' }), fraseDaFase({ fase: 'caiu', motivo: 'a conexão caiu' }), fraseDaFase({ fase: 'indisponivel' })], ['Você está na chamada', 'A voz não conectou: a conexão caiu', 'Sem voz']);
  // O estado da voz no painel Salas.
  const na = { fase: { fase: 'na-sala', desde: 0 }, pausadaComCanal: false };
  assert.equal(estadoDaVozNoPainel({ ...na, naChamada: [], foraDaChamada: [] }), 'Só você na chamada');
  assert.equal(estadoDaVozNoPainel({ ...na, naChamada: [{ nome: 'Bia', mudo: false }, { nome: 'Rui', mudo: true }, { nome: 'Jota', mudo: true }], foraDaChamada: ['Dara'] }), 'Na chamada com Bia, Rui e Jota (Rui e Jota estão mudos) · Dara está na sala, fora da chamada');
  assert.equal(estadoDaVozNoPainel({ fase: { fase: 'fora', desde: 0 }, pausadaComCanal: true, naChamada: [], foraDaChamada: [] }), 'Você está na sala, mas fora da chamada');
  assert.deepEqual([estadoDaVozNoPainel({ fase: { fase: 'reconectando', semRede: true, desde: 0 }, pausadaComCanal: false, naChamada: [], foraDaChamada: [] }), estadoDaVozNoPainel({ fase: { fase: 'sem-voz', motivo: 'Foco: sem voz', desde: 0 }, pausadaComCanal: false, naChamada: [], foraDaChamada: [] })], ['Sem internet: volta sozinho', 'Foco: sem voz']);
  // O cartão de quem está fora do escritório.
  assert.deepEqual(['fora', 'caiu', 'outra-aba', 'indisponivel', 'conectando'].map((fase) => { const c = cartaoForaDasSalas({ fase }); return [c.titulo, c.botao]; }), [['Fora das salas', 'Entrar'], ['Não conectou às salas', 'Tentar de novo'], ['Voz aberta em outra aba', 'Usar nesta aba'], ['Sem voz aqui', ''], ['Conectando às salas…', '']]);
  for (const t of ['Só você na chamada', 'Você está na sala, mas fora da chamada', 'Fora das salas', 'Não conectou às salas', 'Voz aberta em outra aba', 'Só uma aba fica na chamada, para não ouvir em dobro', 'Entre para ver quem está em cada sala', 'Já já você vê quem está em cada sala', 'Ninguém nas salas agora.', 'Entrou, o microfone, a câmera e a tela ligam na barra.', 'Você está mudo: ninguém te ouve. Clique para falar', 'Silenciar as vozes só para você', 'O navegador bloqueou o som da chamada: clique para ouvir']) assert.ok(mundo.includes(t), t);
});

// ── Os ajustes de áudio: preferências, o portão do filtro de voz e o medidor.
import { lerPrefsDeAudio, processamentoDoAudio, sensibilidadeDe, limiteDoFiltro, rotuloDaSensibilidade, forcaDoFiltro, fraseDoFiltro, FORCAS_DO_FILTRO, PORTAO, passoDoPortao, nivelDoSom, nivelCru, QUALIDADES_DA_TELA, CHAVE_DO_AUDIO } from '../v3/src/regras/voz.ts';
test('ajustes de áudio: as preferências, o limite do filtro, o portão e o medidor são os do sistema atual', () => {
  assert.ok(office.includes(`const ESCRITORIO_AUDIO_PREFS = "${CHAVE_DO_AUDIO}";`));
  assert.deepEqual([lerPrefsDeAudio(null), lerPrefsDeAudio('lixo'), lerPrefsDeAudio('{"ruido":false,"sensibilidade":8}')], [{}, {}, { ruido: false, sensibilidade: 8 }]);
  assert.deepEqual([processamentoDoAudio({}), processamentoDoAudio({ ruido: false, eco: false, ganho: false })], [{ noiseSupression: true, echoCancellation: true, autoGainControl: true }, { noiseSupression: false, echoCancellation: false, autoGainControl: false }]);
  assert.ok(office.includes('return { noiseSupression: p.ruido !== false, echoCancellation: p.eco !== false, autoGainControl: p.ganho !== false };'));
  assert.deepEqual([sensibilidadeDe({}), sensibilidadeDe({ sensibilidade: 99 }), sensibilidadeDe({ sensibilidade: -3 })], [5, 10, 1]);
  assert.ok(office.includes('return 0.004 + (sens - 1) * 0.0045;'));
  assert.deepEqual([limiteDoFiltro({}), limiteDoFiltro({ sensibilidade: 1 }), limiteDoFiltro({ sensibilidade: 10 })].map((x) => Number(x.toFixed(4))), [0.022, 0.004, 0.0445]);
  assert.ok(office.includes('Number(v) <= 3 ? "Pega mais som" : Number(v) >= 8 ? "Só voz bem próxima" : "Equilibrado"'));
  assert.deepEqual([1, 3, 5, 8, 10].map(rotuloDaSensibilidade), ['Pega mais som', 'Pega mais som', 'Equilibrado', 'Só voz bem próxima', 'Só voz bem próxima']);
  assert.deepEqual([forcaDoFiltro({}), forcaDoFiltro({ sensibilidade: 3 }), forcaDoFiltro({ sensibilidade: 8 }), forcaDoFiltro({ filtro: false }), FORCAS_DO_FILTRO.map((f) => f[1])], ['Equilibrado', 'Leve', 'Forte', '', [3, 5, 8]]);
  for (const t of [fraseDoFiltro({}), fraseDoFiltro({ filtro: false })]) assert.ok(office.includes(t), t);
  // O portão: os mesmos números (110 Hz, Q 0,7, 7.500 Hz, 20 ms, 12 medições, 0,03 fechado, rampas de 0,01 e 0,08 s).
  for (const t of ['f.frequency.value = 110; f.Q.value = 0.7', 'f.frequency.value = 7500', 'aberto = 12', 'aberto > 0 ? 1 : 0.03', 'alvo === 1 ? 0.01 : 0.08', 'setTimeout(tick, 20)']) assert.ok(office.includes(t), t);
  assert.deepEqual([PORTAO.passaAlta, PORTAO.q, PORTAO.passaBaixa, PORTAO.cadaMs, PORTAO.segura, PORTAO.fechado, PORTAO.rampaAbre, PORTAO.rampaFecha], [110, 0.7, 7500, 20, 12, 0.03, 0.01, 0.08]);
  let p = passoDoPortao(0, 0.05, 0.022); assert.deepEqual(p, { aberto: 12, ganho: 1 });       // falou: abre na hora
  for (let i = 0; i < 11; i++) p = passoDoPortao(p.aberto, 0.001, 0.022); assert.deepEqual(p, { aberto: 1, ganho: 1 }); // silêncio: segura 12 medições
  p = passoDoPortao(p.aberto, 0.001, 0.022); assert.deepEqual(p, { aberto: 0, ganho: 0.03 });   // e então fecha
  // O medidor: silêncio dá 0; som forte encosta em 1.
  assert.deepEqual([nivelDoSom(new Uint8Array(512).fill(128)), nivelDoSom(Uint8Array.from({ length: 512 }, (_, i) => (i % 2 ? 228 : 28))), Number(nivelCru(Uint8Array.from({ length: 512 }, (_, i) => (i % 2 ? 132 : 124))).toFixed(4))], [0, 1, 0.0313]);
  assert.deepEqual(Object.values(QUALIDADES_DA_TELA).map((q) => [q.nome, q.largura, q.altura, q.fps]), [['Nítida (texto e planilha)', 1920, 1080, 15], ['Equilibrada', 1280, 720, 12], ['Leve (internet fraca)', 854, 480, 6]]);
  for (const q of Object.values(QUALIDADES_DA_TELA)) assert.ok(office.includes(q.nome), q.nome);
});

test('voz: a qualidade da tela (quem mostra escolhe, quem assiste pede)', async () => {
  const V = await import('../v3/src/regras/voz.ts');
  assert.deepEqual([V.NIVEIS_DA_TELA, V.nivelDaTela('leve'), V.nivelDaTela(null), V.nivelDaTela('4k'), V.NIVEIS_DA_TELA.map(V.nomeCurtoDaTela), V.detalheDaTela('nitida'), V.restricaoDaTela('leve'), V.pedidoAoMotorDaTela('equilibrada'), V.NIVEIS_DA_TELA.map(V.dicaDaTela), V.CHAVE_DA_QUALIDADE_DA_TELA],
    [['nitida', 'equilibrada', 'leve'], 'leve', 'equilibrada', 'equilibrada', ['Nítida', 'Equilibrada', 'Leve'], 'até 1920×1080, 15 quadros por segundo', { width: { max: 854 }, height: { max: 480 }, frameRate: { ideal: 6, max: 6 } }, { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 12 } }, ['text', 'detail', 'detail'], 'vybe-escritorio-qualidade-tela']);
  const p = V.lerPedidoDeTela({ de: 7, nome: 'Bia Souza', nivel: 'leve' });
  assert.deepEqual([V.msg.qualidadeDaTela('pessoa-12', 'nitida'), p, V.lerPedidoDeTela({ nivel: 'ultra' }), V.lerPedidoDeTela(null), V.lerPedidoDeTela({ nivel: 'nitida' }).nome, V.fraseDoPedidoDeTela(p, 'equilibrada'), V.fraseDoPedidoDeTela(p, 'leve'), V.avisoDaQualidade('nitida'), V.avisoDoPedidoDeTela('leve', 'Caio Dávila'), V.avisoDoPedidoDeTela('nitida', ''), /uma única versão/.test(V.NOTA_DA_QUALIDADE)],
    [{ type: 'screen:quality', payload: { para: '12', nivel: 'nitida' } }, { de: '7', nome: 'Bia Souza', nivel: 'leve' }, null, null, 'Alguém', 'Bia pediu a tela leve. Mudar vale para todos que assistem.', 'Bia pediu a tela leve, que já é a qualidade atual.', 'Tela em qualidade nítida, para todos que assistem.', 'Pedido enviado: Caio decide se muda para leve.', 'Pedido enviado: quem mostra a tela decide se muda para nítida.', true]);
});
