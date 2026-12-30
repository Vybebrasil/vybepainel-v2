// O MOTOR DE VOZ E PRESENÇA DO V3: junta a presença (WebSocket), a chamada (RealtimeKit) e o lugar da pessoa num estado
// só, que a barra da sala, o painel Salas e o topo leem. Aqui mora o que fala com o navegador: os sockets de verdade, o
// script do motor de chamadas, os elementos de áudio, o que fica guardado e "uma aba por navegador". As decisões são as
// de regras/voz.ts; o transporte, de presenca.ts e chamada.ts.
import { useSyncExternalStore } from 'react';
import { avisar } from '../casca/avisos';
import { ErroApi, pedir } from '../dados/api';
import { CHAVE_DA_ABA, ESTADO_INICIAL, MARCA_DA_ABA_MS, PRAZO_DA_VOZ, acaoDeEntrar, avisarTransicao, canalAlvo, canalDaZona, esperaDaConversa, faseComPrazo, faseDaChamada, midiaDaChamada, msg, ouco, outraAbaConectada, pessoasOnline, salaDeConversa, salaInicial, zonasTrancadas,
  type EstadoDaVoz, type FaseAgora, type Marca, type MemoriaDeAviso, type Midia, type PessoaOnline } from '../regras/voz.ts';
import { FORCAS_DO_FILTRO, processamentoDoAudio, type PrefsDeAudio } from '../regras/voz.ts';
import { CHAVE_DA_QUALIDADE_DA_TELA, avisoDaQualidade, avisoDoPedidoDeTela, dicaDaTela, lerPedidoDeTela, nivelDaTela, nomeCurtoDaTela, pedidoAoMotorDaTela, restricaoDaTela, type NivelDaTela, type PedidoDeTela } from '../regras/voz.ts';
import { aplicarDispositivos, aplicarFiltro, aposentarFiltro, atualizarLimiteDoFiltro, criarMedidor, listarDispositivos, prefs, salvarPrefs, testarSaida, trocarDispositivo } from './audio';
import { criarChamada, type EstadoDaChamada, type Eu, type Motor, type Video } from './chamada';
import { criarPresenca, type Entrada, type EstadoDaPresenca } from './presenca';

const SDK = 'https://cdn.jsdelivr.net/npm/@cloudflare/realtimekit@2.0.1/dist/browser.js'; // a mesma versão do sistema atual
const guardar = (k: string, v: string | null, onde: Storage = localStorage) => { try { if (v == null) onde.removeItem(k); else onde.setItem(k, v); } catch { /* vale só nesta abertura */ } };
const lerGuardado = (k: string, onde: Storage = localStorage) => { try { return onde.getItem(k); } catch { return null; } };
const ABA = Math.random().toString(36).slice(2);
function aparelho(): string {
  let a = lerGuardado('vybe-escritorio-aparelho');
  if (!a || !/^[A-Za-z0-9_-]{8,64}$/.test(a)) { a = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); guardar('vybe-escritorio-aparelho', a); }
  return a;
}

export type Voz = {
  fase: FaseAgora; midia: Midia; presenca: EstadoDaPresenca; chamada: EstadoDaChamada;
  zona: string; online: PessoaOnline[]; trancas: string[]; eu: string; minhaSala: string; humor: string; recado: { n: number; de: string }; surdo: boolean; queroFalar: boolean; aberto: boolean;
  convite: { id?: string; nome: string; zona: string; chamado: boolean } | null;
  qualidadeDaTela: NivelDaTela; pedidoDeTela: PedidoDeTela | null;
  falando: string[]; meuNivel: number; audio: PrefsDeAudio; videos: Video[];
};
let zona = '', online: PessoaOnline[] = [], trancas: string[] = [], emOutraAba = false, convite: Voz['convite'] = null, aberto = false, humor = 'disponivel', recado = { n: 0, de: '' }, pedidoDeTela: PedidoDeTela | null = null;
let marca: Marca = null, memoria: MemoriaDeAviso = { vista: '', avisoEm: 0, caiuAvisado: false }, timerPrazo: ReturnType<typeof setTimeout> | null = null, timerConversa: ReturnType<typeof setTimeout> | null = null, timerAba: ReturnType<typeof setInterval> | null = null;
let microfoneQuer: boolean | undefined = (() => { const v = lerGuardado('vybe-escritorio-microfone'); return v === '1' ? true : v === '0' ? false : undefined; })();
let surdo = lerGuardado('vybe.voz.surdo', sessionStorage) === '1';
const ouvintes = new Set<() => void>();
const sons = new Map<string, HTMLAudioElement>();
// O medidor: quem está falando e o nível do meu microfone; avisa uma vez se o microfone ligado não capta nada.
let falando: string[] = [], meuNivel = 0;
const medidor = criarMedidor((m) => { falando = m.falando.map((id) => (id === 'eu' ? String(base()?.eu ?? '') : id)); meuNivel = m.meuNivel; if (m.semSom) avisar('Seu microfone não está captando som. Abra Ajustes de áudio e escolha outra entrada.', { tipo: 'info', ms: 9000 }); publicar(); });

// A VISITA (link de "Convidar amigo"): a mesma voz e presença, pela área do convidado e presa a uma sala só. O servidor já
// barra o resto; aqui a tela também só considera quem está nesta sala. `aoAcabar`: o convite venceu ou foi cancelado.
let visita: { aoAcabar: (motivo: string) => void } | null = null;
const salaDaVisita = () => (base()?.convidado as { salaAnfitriao?: string } | undefined)?.salaAnfitriao || '';
const estouNaSala = () => !visita || online.some((p) => p.id === String(base()?.eu ?? '') && p.zona === zona);
async function entradaDaVisita(): Promise<Entrada> {
  try { return await pedir<Entrada>('/api/painel?area=convite&acao=entrada', { cache: 'no-store' }); }
  catch (e) { if (e instanceof ErroApi && e.status === 401) { const v = visita; encerrarVisita(); v?.aoAcabar(e.message); } throw e; }
}
export function abrirVisita(aoAcabar: (motivo: string) => void) { visita = { aoAcabar }; abrirVoz(); }
export function encerrarVisita() { aberto = false; zona = ''; online = []; soltarAba(); void chamada.sair({ manual: true }); presenca.sair(); }

const presenca = criarPresenca({
  pedirEntrada: () => (visita ? entradaDaVisita() : pedir<Entrada>('/api/painel?area=escritorio&acao=entrada', { cache: 'no-store' })),
  novoSocket: (url) => new WebSocket(url) as never,
  agendar: (f, ms) => setTimeout(f, ms), cancelar: (t) => clearTimeout(t as never), repetir: (f, ms) => setInterval(f, ms), pararDeRepetir: (t) => clearInterval(t as never),
}, {
  aoMudar: () => publicar(),
  aoAvisar: (t) => avisar(t, { tipo: /caiu|inst/i.test(t) ? 'erro' : 'info' }),
  aoDesistir: () => { void chamada.sair(); },
  aoEntrar: (reconexao) => {
    if (!visita) guardar('vybe-escritorio-dentro', '1'); marcarAba();
    if (visita) zona = salaDaVisita();
    // Na primeira entrada, vai para a última sala com voz (ou a própria); numa volta, reafirma onde estava.
    if (!reconexao && !zona) zona = salaInicial(lerGuardado('vybe-escritorio-ultima-sala') || '', minhaSala(), (z) => /^sala-\d+$/.test(z) || z in { recepcao: 1, reuniao: 1, auditorio: 1, producao: 1, cafe: 1, jogos: 1, academia: 1, lounge: 1, operacao: 1 });
    presenca.enviar(msg.mover({ sala: salaDeConversa(zona), zona, x: 50, y: 50, status: 'disponivel' }));
    conversaAutomatica();
  },
  aoReceber: (m) => {
    if (m.type === 'presence:update') {
      const antes = online, todos = pessoasOnline(m.payload), eu = String(base()?.eu ?? ''); online = visita ? todos.filter((p) => p.zona === salaDaVisita()) : todos;
      const chegou = antes.length ? online.find((p) => p.convidado && String(p.anfitriao) === eu && !antes.some((x) => x.id === p.id)) : undefined;
      if (chegou) avisar(`${chegou.nome} entrou na sua sala pelo convite.`, { tipo: 'info', ms: 7000 });
      // O convidado só entra na conversa depois de o servidor confirmar que ele está na sala (trancada, ele fica de fora).
      const c = chamada.estado(); if (visita && estouNaSala() && !c.naChamada && !c.entrando && !c.pausada && !c.falha) conversaAutomatica();
      sincronizarLugar(); conversaSeMudouOCanal(); publicar(); }
    else if (m.type === 'zone:locks') { trancas = zonasTrancadas(m.payload); if (visita && !estouNaSala() && !trancas.includes(zona)) presenca.enviar(msg.mover({ sala: salaDeConversa(zona), zona, x: 50, y: 50 })); conversaSeMudouOCanal(); publicar(); }
    else if (m.type === 'conversation:invite') { const p = m.payload as { id?: string; nome?: string; zona?: string; chamado?: boolean }; convite = { id: p.id, nome: p.nome || 'Alguém', zona: p.zona || '', chamado: Boolean(p.chamado) }; if (convite.chamado) avisar(`${convite.nome} chamou você para a sala dele.`, { tipo: 'info', ms: 9000 }); publicar(); }
    // Recado novo: avisa na hora e deixa quem mostra recados (Equipe online) reler sem esperar.
    else if (m.type === 'recado:novo') { const p = (m.payload || {}) as { de?: string | number; nome?: string }; recado = { n: recado.n + 1, de: String(p.de ?? '') }; avisar(`Novo recado de ${p.nome || 'alguém'}.`, { tipo: 'info', ms: 7000 }); publicar(); }
    else if (m.type === 'screen:quality') { const p = lerPedidoDeTela(m.payload); if (p && chamada.estado().tela) { pedidoDeTela = p; publicar(); } }
    else if (m.type === 'realtime:error') avisar(String((m.payload as { message?: string })?.message || 'Erro na conexão.'), { tipo: 'erro' });
  },
});
const chamada = criarChamada({
  pedirAcesso: async (canal) => { const r = await pedir<{ authToken?: string }>(`/api/painel?area=${visita ? 'convite' : 'escritorio'}&acao=chamada`, { method: 'POST', cache: 'no-store', body: JSON.stringify({ acao: 'chamada', sala: canal, aparelho: aparelho() }) }); if (!r.authToken) throw new Error('Participante sem token de chamada.'); return r.authToken; },
  carregarMotor: carregarMotor,
  agendar: (f, ms) => setTimeout(f, ms), cancelar: (t) => clearTimeout(t as never),
  som: {
    // Um <audio> por participante que eu ouço; "Sem som" silencia todos só para mim.
    tocar: async (id, faixa) => { let el = sons.get(id); if (!el) { el = document.createElement('audio'); el.autoplay = true; el.hidden = true; document.body.append(el); sons.set(id, el); const saida = prefs().saida; if (saida) void (el as HTMLAudioElement & { setSinkId?: (i: string) => Promise<void> }).setSinkId?.(saida).catch(() => {}); } const atual = (el.srcObject as MediaStream | null)?.getAudioTracks()[0]; if (atual !== faixa) el.srcObject = new MediaStream([faixa as MediaStreamTrack]); el.muted = surdo; await el.play(); },
    parar: (id) => { const el = sons.get(id); if (el) { el.srcObject = null; el.remove(); sons.delete(id); } },
    pararTodos: () => { for (const el of sons.values()) { el.srcObject = null; el.remove(); } sons.clear(); },
  },
  audio: () => processamentoDoAudio(prefs()),
  aoEntrar: async (m) => { await aplicarDispositivos(m); await aplicarFiltro(m); },
  aoSair: () => { aposentarFiltro(); medidor.parar(); falando = []; meuNivel = 0; },
}, { aoMudar: () => { medidor.ouvir(chamada.audios(), chamada.estado().audio); publicar(); }, aoAvisar: (t) => avisar(t, { tipo: /não |caiu|bloque/i.test(t) ? 'erro' : 'info' }) });

let motor: Promise<Motor> | null = null;
function carregarMotor(): Promise<Motor> {
  const ja = (window as unknown as { RealtimeKitClient?: Motor }).RealtimeKitClient; if (ja) return Promise.resolve(ja);
  motor ||= new Promise<Motor>((ok, falha) => {
    const s = document.createElement('script'); s.src = SDK; s.async = true;
    s.onload = () => { const m = (window as unknown as { RealtimeKitClient?: Motor }).RealtimeKitClient; if (m) ok(m); else falha(new Error('Não foi possível carregar o motor de chamadas.')); };
    s.onerror = () => { motor = null; s.remove(); falha(new Error('Não foi possível carregar o motor de chamadas.')); };
    document.head.append(s);
  });
  return motor;
}

const base = () => presenca.estado().base;
const minhaSala = () => { const b = base(); return b?.eu == null ? '' : b.salas?.find((s) => s.pessoa_id != null && String(s.pessoa_id) === String(b.eu))?.id || ''; };
function estadoDaVoz(): EstadoDaVoz {
  const p = presenca.estado(), c = chamada.estado();
  return { ...ESTADO_INICIAL, demo: Boolean(p.base?.demo), convidado: Boolean(p.base?.convidado), emOutraAba, conectado: p.conectado, conectando: p.conectando, erroConexao: p.erroConexao, socketCaiu: p.socketCaiu, zona, trancas, online,
    vozPausada: c.pausada, naChamada: c.naChamada, canalDaChamada: c.canal, vozOscilou: c.vozOscilou, vozCaiu: c.vozCaiu, falhaConversa: c.falha, entrandoChamada: c.entrando, etapaVoz: c.etapa };
}
const lugar = () => { const e = estadoDaVoz(), temVoz = Boolean(canalDaZona(zona, e)), geral = canalAlvo(zona, e) === 'escritorio'; return { temVoz, queroFalar: microfoneQuer === true, ouve: (id: string) => (geral ? ouco(id, zona, online) : true) }; };
function sincronizarLugar() { void chamada.sincronizar(lugar()); }
// A conversa certa para o lugar: a geral nos espaços abertos (mesmo no corredor e no Foco, só sem microfone e sem som);
// a da sala quando ela está trancada ou tem convidado. Trocar de canal sai de uma reunião e entra na outra.
function conversaAutomatica() {
  if (timerConversa) clearTimeout(timerConversa);
  const p = presenca.estado(); if (!p.conectado || chamada.estado().pausada || !estouNaSala()) return;
  const e = estadoDaVoz(), alvo = canalAlvo(zona, e), temVoz = Boolean(canalDaZona(zona, e));
  timerConversa = setTimeout(() => { void (async () => {
    const c = chamada.estado();
    if (c.naChamada && c.canal !== alvo) await chamada.sair();
    await chamada.sincronizar(lugar());
    if (!chamada.estado().naChamada) await chamada.entrar(alvo, temVoz && microfoneQuer === true);
  })(); }, esperaDaConversa(alvo));
}
function conversaSeMudouOCanal() { const c = chamada.estado(); if (presenca.estado().conectado && !c.pausada && (c.naChamada || c.entrando) && c.canal !== canalAlvo(zona, estadoDaVoz()) && !c.entrando) conversaAutomatica(); }

// UMA ABA POR NAVEGADOR: a aba conectada regrava a marca a cada 4 s; as outras oferecem "Usar aqui".
const canalDasAbas = typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHAVE_DA_ABA) : null;
function marcarAba() {
  const gravar = () => guardar(CHAVE_DA_ABA, JSON.stringify({ aba: ABA, em: Date.now() }));
  gravar(); canalDasAbas?.postMessage({ tipo: 'conectou', aba: ABA });
  if (timerAba) clearInterval(timerAba); timerAba = setInterval(() => { if (presenca.estado().conectado) gravar(); }, MARCA_DA_ABA_MS);
}
function soltarAba() { if (timerAba) clearInterval(timerAba); timerAba = null; try { const m = JSON.parse(lerGuardado(CHAVE_DA_ABA) || 'null'); if (m?.aba === ABA) guardar(CHAVE_DA_ABA, null); } catch { /* sem marca */ } canalDasAbas?.postMessage({ tipo: 'saiu', aba: ABA }); }
if (canalDasAbas) canalDasAbas.onmessage = (ev) => {
  const m = ev.data as { tipo?: string; aba?: string }; if (!m || m.aba === ABA) return;
  if ((m.tipo === 'assumir' || m.tipo === 'conectou') && (presenca.estado().conectado || presenca.estado().conectando)) { void chamada.sair(); presenca.sair(); if (timerAba) clearInterval(timerAba); emOutraAba = true; publicar(); }
  if (m.tipo === 'saiu') { emOutraAba = false; publicar(); }
};

// O ESTADO QUE A TELA LÊ. A fase tem o prazo de 15 s: um despertador reavalia quando ele vence.
let visto: Voz | null = null;
function calcular(): Voz {
  const agora = Date.now(), e = estadoDaVoz(), p = presenca.estado(), c = chamada.estado();
  const outraAba = !p.conectado && !p.conectando && (emOutraAba || outraAbaConectada(lerGuardado(CHAVE_DA_ABA), ABA, agora));
  const r = faseComPrazo(faseDaChamada(e, { online: navigator.onLine !== false, outraAba }), marca, agora); marca = r.marca;
  const a = avisarTransicao(memoria, r.fase, agora); memoria = a.mem; if (a.aviso) avisar(a.aviso, { tipo: r.fase.fase === 'caiu' ? 'erro' : 'ok', ms: 7000 });
  if (timerPrazo) clearTimeout(timerPrazo); timerPrazo = null;
  if ((r.fase.fase === 'conectando' || r.fase.fase === 'reconectando') && !r.fase.semRede) timerPrazo = setTimeout(publicar, Math.max(50, marca.em + PRAZO_DA_VOZ + 20 - agora));
  const eu = String(p.base?.eu ?? '');
  const midia = midiaDaChamada(r.fase.fase, { audio: c.audio, video: c.video, tela: c.tela, erroMic: Boolean(c.erroMic), erroCamera: Boolean(c.erroCamera), somBloqueado: c.somBloqueado, telaPossivel: Boolean(navigator.mediaDevices?.getDisplayMedia), eu, outrosNaTela: c.outros.filter((x) => x.tela).map((x) => x.pessoa) });
  return { fase: r.fase, midia, presenca: p, chamada: c, zona, online, trancas, eu, minhaSala: minhaSala(), recado, humor: online.find((p) => String(p.id) === String(eu))?.status || humor, surdo, queroFalar: microfoneQuer === true, aberto, convite, falando, meuNivel, audio: prefs(), videos: chamada.videos(), qualidadeDaTela: nivelDaTela(lerGuardado(CHAVE_DA_QUALIDADE_DA_TELA)), pedidoDeTela: c.tela ? pedidoDeTela : null };
}
function publicar() { visto = calcular(); ouvintes.forEach((f) => f()); }
export const useVoz = (): Voz => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => (visto ||= calcular()));

// AS AÇÕES DA TELA.
// Abrir o escritório: uma vez por carga, quem nunca escolheu entra mudo; a presença conecta e a conversa segue sozinha.
export function abrirVoz() {
  if (aberto) return; aberto = true;
  if (outraAbaConectada(lerGuardado(CHAVE_DA_ABA), ABA, Date.now())) { emOutraAba = true; publicar(); return; }
  void presenca.conectar();
}
// O botão da voz (Entrar, Tentar de novo, Usar aqui), pela fase.
export function entrarNaVoz() {
  const v = visto || calcular(), p = presenca.estado();
  switch (acaoDeEntrar(v.fase.fase, { conectado: p.conectado, conectando: p.conectando, temCanal: Boolean(canalDaZona(zona, estadoDaVoz())) })) {
    case 'tentar': marca = null; if (!p.conectado || p.socketCaiu) presenca.tentarJa(); else { const e = estadoDaVoz(); chamada.tentarJa(canalAlvo(zona, e), Boolean(canalDaZona(zona, e)) && microfoneQuer === true); } break;
    case 'assumir': canalDasAbas?.postMessage({ tipo: 'assumir', aba: ABA }); guardar(CHAVE_DA_ABA, null); emOutraAba = false; aberto = true; setTimeout(() => { void presenca.conectar(); }, 700); break;
    case 'retomar': chamada.retomar(); conversaAutomatica(); break;
    case 'conectar': aberto = true; void presenca.conectar(); break;
    default: break;
  }
  publicar();
}
// Ir para uma sala: move a presença, guarda a última sala com voz e deixa a conversa seguir o lugar.
export function irParaSala(novaZona: string) {
  if (!presenca.estado().conectado) { avisar('Entre no escritório antes de abrir uma conversa.', { tipo: 'info' }); return; }
  if (visita && novaZona !== salaDaVisita()) return; // o convidado não troca de sala
  zona = novaZona; convite = null;
  if (novaZona && novaZona !== 'foco' && !base()?.convidado) guardar('vybe-escritorio-ultima-sala', novaZona);
  presenca.enviar(msg.mover({ sala: salaDeConversa(zona), zona, x: 50, y: 50 }));
  chamada.retomar(); conversaAutomatica(); publicar();
}
// Microfone, câmera e tela. A vontade do microfone fica guardada (ligado/mudo).
export async function alternarMidia(tipo: 'audio' | 'video' | 'screen') {
  if (tipo === 'audio') { microfoneQuer = !chamada.estado().audio; guardar('vybe-escritorio-microfone', microfoneQuer ? '1' : '0'); await chamada.sincronizar(lugar()); if (microfoneQuer && !chamada.estado().audio) { const aviso = await chamada.alternar('audio'); if (aviso) avisar(aviso, { tipo: 'erro' }); } publicar(); return; }
  if (tipo === 'screen') { prepararCapturaDaTela(); if (chamada.estado().tela) pedidoDeTela = null; }
  const aviso = await chamada.alternar(tipo); if (aviso) avisar(aviso, { tipo: /bloque/i.test(aviso) ? 'erro' : 'info' });
  if (tipo === 'screen' && chamada.estado().tela) await aplicarQualidadeDaTela();
}
// A QUALIDADE DA TELA QUE EU MOSTRO. A captura já abre no teto da qualidade escolhida, sem o áudio do sistema; mudar
// durante a transmissão reaplica o teto na faixa. Vale para todos que assistem (uma única versão sai da chamada).
function prepararCapturaDaTela() {
  const md = navigator.mediaDevices as (MediaDevices & { getDisplayMedia: MediaDevices['getDisplayMedia'] & { vybeSemAudio?: boolean } }) | undefined; if (!md?.getDisplayMedia || md.getDisplayMedia.vybeSemAudio) return;
  const original = md.getDisplayMedia.bind(md);
  const semAudio = async (c: DisplayMediaStreamOptions = {}) => { const nivel = nivelDaTela(lerGuardado(CHAVE_DA_QUALIDADE_DA_TELA));
    const s = await original({ ...c, video: { ...(c.video && typeof c.video === 'object' ? c.video : {}), ...restricaoDaTela(nivel) }, audio: false, systemAudio: 'exclude', selfBrowserSurface: 'exclude', surfaceSwitching: 'include' } as DisplayMediaStreamOptions);
    try { const f = s.getVideoTracks()[0]; if (f) f.contentHint = dicaDaTela(nivel); } catch { /* navegador sem contentHint */ } return s; };
  (semAudio as typeof semAudio & { vybeSemAudio?: boolean }).vybeSemAudio = true; md.getDisplayMedia = semAudio as typeof md.getDisplayMedia;
}
async function aplicarQualidadeDaTela() {
  const eu = chamada.reuniao()?.self as (Eu & { updateScreenshareConstraints?: (c: unknown) => Promise<unknown> }) | undefined, nivel = nivelDaTela(lerGuardado(CHAVE_DA_QUALIDADE_DA_TELA)); if (!eu?.screenShareEnabled) return;
  const faixa = eu.screenShareTracks?.video as MediaStreamTrack | undefined;
  try { await eu.updateScreenshareConstraints?.(pedidoAoMotorDaTela(nivel)); } catch { /* o motor pode não aceitar: vale o teto direto na faixa */ }
  try { await faixa?.applyConstraints(restricaoDaTela(nivel)); } catch { /* a faixa pode recusar o teto */ }
  try { if (faixa) faixa.contentHint = dicaDaTela(nivel); } catch { /* navegador sem contentHint */ }
}
export async function mudarQualidadeDaTela(nivel: NivelDaTela) { guardar(CHAVE_DA_QUALIDADE_DA_TELA, nivel); pedidoDeTela = null; await aplicarQualidadeDaTela(); avisar(chamada.estado().tela ? avisoDaQualidade(nivel) : `A tela vai abrir em qualidade ${nomeCurtoDaTela(nivel).toLowerCase()}.`, { tipo: 'info' }); publicar(); }
// Quem assiste pede outra qualidade a quem mostra a tela; quem mostra vê o pedido e decide.
export function pedirQualidadeDaTela(para: string, nome: string, nivel: NivelDaTela) { if (!presenca.estado().conectado) { avisar('Entre no escritório para pedir outra qualidade.', { tipo: 'info' }); return; } presenca.enviar(msg.qualidadeDaTela(para, nivel)); avisar(avisoDoPedidoDeTela(nivel, nome), { tipo: 'info' }); }
export function dispensarPedidoDeTela() { pedidoDeTela = null; publicar(); }
// "Ouvir / Sem som": silencia as vozes só para mim, nesta aba.
export function alternarSurdo() { surdo = !surdo; guardar('vybe.voz.surdo', surdo ? '1' : '', sessionStorage); for (const el of sons.values()) el.muted = surdo; publicar(); }
export const liberarSom = () => chamada.liberarSom();
// Liberar o microfone bloqueado: abre o pedido do navegador e tenta ligar.
export async function liberarMicrofone() {
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach((t) => t.stop()); microfoneQuer = true; guardar('vybe-escritorio-microfone', '1'); const aviso = await chamada.alternar('audio'); avisar(aviso || 'Microfone liberado. Fale algo e veja a barra verde.', { tipo: aviso ? 'erro' : 'ok' }); }
  catch (e) { const n = (e as Error)?.name || ''; avisar(/NotAllowed|Security/.test(n) ? 'O navegador bloqueou o microfone' : /NotFound|Overconstrained/.test(n) ? 'Nenhum microfone encontrado' : /NotReadable|Abort/.test(n) ? 'O microfone está sendo usado por outro programa' : 'O microfone não ligou', { tipo: 'erro' }); }
  publicar();
}
// Chamar alguém para a minha sala.
export function chamarPessoa(id: string, nome: string, nomeDaMinhaSala: string) {
  if (!zona || zona === 'foco') { avisar('Entre numa sala para chamar alguém até ela.', { tipo: 'info' }); return; }
  if (!online.some((p) => p.id === id)) { avisar('Essa pessoa não está no escritório agora. Deixe um recado.', { tipo: 'info' }); return; }
  presenca.enviar(msg.chamar(id)); avisar(`Você chamou ${nome} para ${nomeDaMinhaSala}.`);
}
// O humor (Livre, Focado, Reunião, Fora) que os outros veem ao lado do nome; vale enquanto a pessoa estiver no escritório.
export function mudarHumor(status: string) { if (!presenca.estado().conectado) { avisar('Entre no escritório para mudar o humor.', { tipo: 'info' }); return; } humor = status; presenca.enviar({ type: 'presence:status', payload: { status } }); publicar(); }
// Andar dentro da sala: a posição (em porcentagem, como a presença trafega) vai a quem está no escritório. Quem decide o passo é voz/andar.ts.
export function moverNaSala(x: number, y: number) { if (presenca.estado().conectado && zona) presenca.enviar(msg.mover({ sala: salaDeConversa(zona), zona, x, y })); }
// O personagem viaja no crachá da presença: depois de salvar, renova a conexão (sem sair da conversa) para todos verem.
export function atualizarMeuPersonagem() { if (presenca.estado().conectado) presenca.tentarJa(); else if (aberto && !emOutraAba && !presenca.estado().conectando) void presenca.conectar(); }
export const recusarConvite = () => { convite = null; publicar(); };
export function aceitarConvite() { const c = convite; if (!c?.zona) return; microfoneQuer = true; guardar('vybe-escritorio-microfone', '1'); irParaSala(c.zona); avisar('Ao chegar na sala, você entra na conversa com o microfone ligado.', { tipo: 'info' }); }
// OS AJUSTES DE ÁUDIO.
export const dispositivosDeAudio = () => listarDispositivos(chamada.reuniao());
export async function trocarDispositivoDeAudio(tipo: 'audioinput' | 'audiooutput', id: string) { const r = await trocarDispositivo(chamada.reuniao(), tipo, id, sons.values()); avisar(r.texto, { tipo: r.erro ? 'erro' : 'ok' }); publicar(); }
export const testarSaidaDeSom = () => testarSaida();
// O filtro de voz vale na hora; a força tem três passos (Leve, Equilibrado, Forte) e uma régua fina de 1 a 10.
export async function mudarFiltroDeVoz(ligado: boolean) { salvarPrefs({ filtro: ligado }); await aplicarFiltro(chamada.reuniao()); avisar(ligado ? 'Filtro de voz ligado.' : 'Filtro de voz desligado.', { tipo: 'info' }); publicar(); }
export async function mudarForcaDoFiltro(nome: (typeof FORCAS_DO_FILTRO)[number][0]) { const era = prefs().filtro === false; salvarPrefs({ filtro: true, sensibilidade: FORCAS_DO_FILTRO.find((f) => f[0] === nome)![1] }); atualizarLimiteDoFiltro(); if (era) await aplicarFiltro(chamada.reuniao()); publicar(); }
export function mudarSensibilidade(v: number) { salvarPrefs({ sensibilidade: v }); atualizarLimiteDoFiltro(); publicar(); }
// Redução de ruído, eco e ganho são do navegador: mudar sai e entra de novo na conversa.
export async function mudarProcessamento(mudanca: Pick<PrefsDeAudio, 'ruido' | 'eco' | 'ganho'>) {
  salvarPrefs(mudanca); publicar();
  if (!chamada.estado().naChamada) return;
  avisar('Aplicando o ajuste: reconectando a conversa…', { tipo: 'info' });
  await chamada.sair(); conversaAutomatica();
}
export const sairDaVoz = () => { void chamada.sair({ manual: true }); };

// O NAVEGADOR: internet, aba e fechamento da página.
if (typeof addEventListener === 'function') {
  addEventListener('online', () => { publicar(); if (aberto && !presenca.estado().conectado && (visita || lerGuardado('vybe-escritorio-dentro') === '1') && !document.hidden) void presenca.conectar(); });
  addEventListener('offline', () => publicar());
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; marca = null; publicar(); if (aberto && !presenca.estado().conectado && !presenca.estado().conectando && presenca.querEstarDentro() && !emOutraAba && navigator.onLine !== false) void presenca.conectar(); });
  addEventListener('pagehide', () => { soltarAba(); void chamada.sair(); presenca.sair(); });
  addEventListener('storage', (e) => { if (e.key === CHAVE_DA_ABA) publicar(); });
}
