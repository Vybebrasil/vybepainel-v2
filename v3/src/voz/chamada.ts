// A CHAMADA DE VOZ (inventário escritorio-voz-e-barra.md §3): entrar, sair, microfone, câmera, tela, quem eu ouço e as
// quedas. O transporte é o RealtimeKit 2.0.1, o mesmo do sistema atual, com as mesmas chamadas; tudo o que vem de fora
// (o pedido do acesso, o motor, o relógio, os elementos de áudio) entra por `deps`, para ser testado sem rede.
//  - o acesso é pedido por canal ("escritorio" ou a sala trancada), com prazo de 12 s; o motor, 20 s; entrar, 20 s;
//  - se o microfone falhar ao iniciar, entra só ouvindo;
//  - queda curta (roomLeft com state "disconnected"): espera 12 s a volta na mesma reunião;
//  - queda de verdade: larga a reunião velha e reentra com recuo de 1 s a 30 s, sem desistir;
//  - a queda do socket de presença não mexe aqui.
import { ESPERA_DA_OSCILACAO_MS, PRAZO_DO_TOKEN_MS, pessoaDoParticipante, recuoDaVoz } from '../regras/voz.ts';

// O que o motor de chamadas precisa oferecer (as chamadas que o sistema atual já usa).
type Emissor = { on: (evento: string, f: (...a: never[]) => void) => void };
export type Participante = { id: string; name?: string; customParticipantId?: string; audioEnabled?: boolean; audioTrack?: unknown; videoEnabled?: boolean; videoTrack?: unknown; screenShareEnabled?: boolean; screenShareTracks?: { video?: unknown } };
export type Eu = Emissor & Participante & { enableAudio: () => Promise<void>; disableAudio: () => Promise<void>; enableVideo: () => Promise<void>; disableVideo: () => Promise<void>; enableScreenShare: () => Promise<void>; disableScreenShare: () => Promise<void>; playAudio?: () => Promise<void>;
  // Dispositivos e o filtro de voz (as mesmas chamadas do sistema atual; opcionais para o motor de teste).
  rawAudioTrack?: unknown; getAudioDevices?: () => Promise<MediaDeviceInfo[]>; getSpeakerDevices?: () => Promise<MediaDeviceInfo[]>; getCurrentDevices?: () => { audio?: MediaDeviceInfo; speaker?: MediaDeviceInfo };
  setDevice?: (d: MediaDeviceInfo) => Promise<void>; addAudioMiddleware?: (f: (ctx: AudioContext) => Promise<AudioNode>) => Promise<unknown>; removeAllAudioMiddlewares?: () => Promise<unknown> };
export type Reuniao = { self: Eu; participants: { joined: Emissor & { toArray: () => Participante[] } }; join: () => Promise<void>; leave: () => Promise<void> };
export type Motor = { init: (o: { authToken: string; defaults: { audio: boolean; video: boolean; mediaConfiguration?: unknown }; modules?: unknown }) => Promise<Reuniao> };
export type Deps = {
  pedirAcesso: (canal: string) => Promise<string>;
  carregarMotor: () => Promise<Motor>;
  agendar: (f: () => void, ms: number) => unknown; cancelar: (t: unknown) => void;
  // Os elementos de áudio: um por participante que eu ouço.
  som: { tocar: (participanteId: string, faixa: unknown) => Promise<void>; parar: (participanteId: string) => void; pararTodos: () => void };
  audio: () => { noiseSupression: boolean; echoCancellation: boolean; autoGainControl: boolean }; // sic: o motor escreve "noiseSupression"
  aoEntrar?: (m: Reuniao) => void | Promise<void>; // dispositivos guardados e o filtro de voz, a cada entrada
  aoSair?: () => void;
};
// Um vídeo para o palco: a câmera ou a tela de alguém (eu incluído).
export type Video = { chave: string; pessoa: string; nome: string; tipo: 'camera' | 'tela'; faixa: unknown; meu: boolean };
export type Outro = { id: string; pessoa: string; nome: string; audio: boolean; video: boolean; tela: boolean };
export type EstadoDaChamada = { naChamada: boolean; canal: string; entrando: boolean; etapa: string; falha: string; vozCaiu: boolean; vozOscilou: boolean; pausada: boolean; somBloqueado: boolean;
  erroMic: string; erroCamera: string; audio: boolean; video: boolean; tela: boolean; outros: Outro[] };
export type Ouvintes = { aoMudar: (e: EstadoDaChamada) => void; aoAvisar: (texto: string) => void };
// O que a tela diz ao motor sobre o lugar: se a zona tem voz, se a pessoa quer falar e quem ela ouve.
export type Lugar = { temVoz: boolean; queroFalar: boolean; ouve: (pessoaId: string) => boolean };

const VAZIO: EstadoDaChamada = { naChamada: false, canal: '', entrando: false, etapa: '', falha: '', vozCaiu: false, vozOscilou: false, pausada: false, somBloqueado: false, erroMic: '', erroCamera: '', audio: false, video: false, tela: false, outros: [] };
const PRAZO_DO_MOTOR_MS = 20_000;
const mensagem = (e: unknown) => String((e as Error)?.message || e || 'erro');

export function criarChamada(deps: Deps, o: Ouvintes) {
  let estado = { ...VAZIO }, reuniao: Reuniao | null = null, geracao = 0, tentativas = 0;
  let timerVoz: unknown = null, timerOscilou: unknown = null, lugar: Lugar = { temVoz: false, queroFalar: false, ouve: () => false };
  let alvo = { canal: '', microfone: false }, tocando = new Set<string>();
  const mudar = (p: Partial<EstadoDaChamada>) => { estado = { ...estado, ...p }; o.aoMudar(estado); };
  // Uma espera com prazo: a etapa que estourar vira "parou em: <etapa>".
  const comPrazo = <T,>(p: Promise<T>, ms: number, etapa: string) => new Promise<T>((ok, falha) => {
    const t = deps.agendar(() => falha(new Error(`parou em: ${etapa}`)), ms);
    p.then((v) => { deps.cancelar(t); ok(v); }, (e) => { deps.cancelar(t); falha(e); });
  });
  // Os outros na chamada, sem a minha conexão antiga e um por pessoa (fica quem tem som, ou o último).
  function outros(m: Reuniao): Participante[] {
    const eu = pessoaDoParticipante(m.self.customParticipantId), porPessoa = new Map<string, Participante>();
    for (const p of m.participants.joined.toArray()) {
      const pessoa = pessoaDoParticipante(p.customParticipantId) || p.id; if (p.id === m.self.id || (eu && pessoa === eu)) continue;
      const ja = porPessoa.get(pessoa); if (!ja || p.audioEnabled || !ja.audioEnabled) porPessoa.set(pessoa, p);
    }
    return [...porPessoa.values()];
  }
  function ler(m: Reuniao) {
    mudar({ audio: Boolean(m.self.audioEnabled), video: Boolean(m.self.videoEnabled), tela: Boolean(m.self.screenShareEnabled),
      outros: outros(m).map((p) => ({ id: p.id, pessoa: pessoaDoParticipante(p.customParticipantId), nome: p.name || '', audio: Boolean(p.audioEnabled), video: Boolean(p.videoEnabled), tela: Boolean(p.screenShareEnabled) })) });
  }
  // Quem eu ouço: no canal geral, só quem está na minha zona; numa sala própria, todos. Fora de zona com voz, ninguém.
  function tocarVozes() {
    const m = reuniao; if (!m) return;
    const devem = new Map<string, unknown>();
    if (lugar.temVoz) for (const p of outros(m)) if (p.audioEnabled && p.audioTrack && lugar.ouve(pessoaDoParticipante(p.customParticipantId))) devem.set(p.id, p.audioTrack);
    for (const id of tocando) if (!devem.has(id)) { deps.som.parar(id); tocando.delete(id); }
    for (const [id, faixa] of devem) { tocando.add(id); deps.som.tocar(id, faixa).catch(() => { if (reuniao === m) mudar({ somBloqueado: true }); }); }
  }
  function pararVozes() { deps.som.pararTodos(); tocando = new Set(); deps.aoSair?.(); }
  // Os vídeos de agora: a minha câmera e a minha tela, e as de quem está na chamada.
  function videos(): Video[] {
    const m = reuniao; if (!m) return [];
    const out: Video[] = [], de = (p: Participante, meu: boolean) => {
      const pessoa = pessoaDoParticipante(p.customParticipantId), nome = meu ? 'Você' : p.name || '';
      if (p.screenShareEnabled && p.screenShareTracks?.video) out.push({ chave: `${p.id}:tela`, pessoa, nome, tipo: 'tela', faixa: p.screenShareTracks.video, meu });
      if (p.videoEnabled && p.videoTrack) out.push({ chave: `${p.id}:camera`, pessoa, nome, tipo: 'camera', faixa: p.videoTrack, meu });
    };
    de(m.self, true); for (const p of outros(m)) de(p, false);
    return out;
  }

  async function entrar(canal: string, microfone: boolean): Promise<void> {
    alvo = { canal, microfone };
    if (reuniao || estado.entrando || estado.pausada) return;
    const minha = ++geracao, cancelada = () => minha !== geracao || estado.pausada;
    mudar({ entrando: true, falha: '', etapa: 'pedindo acesso à conversa' });
    if (!tentativas && !estado.vozCaiu) o.aoAvisar('Preparando conversa…');
    let m: Reuniao | null = null;
    try {
      const authToken = await comPrazo(deps.pedirAcesso(canal), PRAZO_DO_TOKEN_MS, 'servidor da conversa');
      if (cancelada()) return;
      mudar({ etapa: 'carregando o motor de chamadas' });
      const motor = await comPrazo(deps.carregarMotor(), PRAZO_DO_MOTOR_MS, 'carregando o motor de chamadas');
      if (cancelada()) return;
      mudar({ etapa: 'conectando o áudio' });
      const iniciar = (audio: boolean) => motor.init({ authToken, defaults: { audio, video: false, mediaConfiguration: { audio: deps.audio() } }, modules: { experimentalAudioPlayback: false } });
      // Microfone que falha ao iniciar não impede de entrar: entra só ouvindo.
      try { m = await iniciar(microfone); } catch (e) { if (!microfone) throw e; m = await iniciar(false); }
      if (cancelada()) { void m.leave().catch(() => {}); return; }
      await comPrazo(m.join(), PRAZO_DO_MOTOR_MS, 'entrando na sala de voz');
      if (cancelada()) { void m.leave().catch(() => {}); return; }
      try { await deps.aoEntrar?.(m); } catch { /* ajuste de áudio que falha não impede a conversa */ }
    } catch (e) {
      (m as Reuniao | null)?.leave().catch(() => {});
      if (minha !== geracao) return;
      mudar({ entrando: false, falha: mensagem(e) });
      tentarDeNovo();
      return;
    }
    const sala = m!;
    reuniao = sala; tentativas = 0; deps.cancelar(timerVoz);
    const viva = () => reuniao === sala;
    for (const ev of ['participantJoined', 'participantLeft', 'audioUpdate', 'videoUpdate', 'screenShareUpdate']) sala.participants.joined.on(ev, () => { if (viva()) { ler(sala); tocarVozes(); } });
    for (const ev of ['audioUpdate', 'videoUpdate', 'screenShareUpdate']) sala.self.on(ev, () => { if (viva()) ler(sala); });
    sala.self.on('roomLeft', ((ev: { state?: string }) => {
      if (!viva()) return;
      if (ev?.state === 'disconnected') { mudar({ vozOscilou: true }); deps.cancelar(timerOscilou); timerOscilou = deps.agendar(() => { if (viva() && estado.vozOscilou) caiu(); }, ESPERA_DA_OSCILACAO_MS); }
      else caiu();
    }) as never);
    sala.self.on('roomJoined', () => { if (viva()) { deps.cancelar(timerOscilou); mudar({ vozOscilou: false }); } });
    sala.self.on('autoplayError', () => { if (viva()) mudar({ somBloqueado: true }); });
    const voltando = estado.vozCaiu;
    mudar({ naChamada: true, canal, entrando: false, etapa: '', falha: '', vozCaiu: false, vozOscilou: false, somBloqueado: false, erroMic: '' });
    ler(sala); tocarVozes();
    // A pessoa trocou de canal enquanto entrava: sai e entra no certo.
    if (alvo.canal !== canal) { const novo = alvo; await sair(); await entrar(novo.canal, novo.microfone); return; }
    let ligou = Boolean(sala.self.audioEnabled);
    if (microfone && !ligou) {
      o.aoAvisar('Clique em Permitir no aviso do navegador para usar o microfone.');
      try { await sala.self.enableAudio(); } catch { /* fica mudo; o motivo aparece abaixo */ }
      ligou = Boolean(sala.self.audioEnabled); if (viva()) ler(sala);
      if (!ligou && viva()) mudar({ erroMic: 'Microfone bloqueado' });
    }
    if (lugar.temVoz && !voltando && viva()) o.aoAvisar(!microfone ? 'Conversa aberta. Microfone e câmera estão desligados.' : !ligou ? `Você está ouvindo, mas seu microfone não ligou: ${estado.erroMic.toLowerCase() || 'microfone bloqueado'}.` : 'Você entrou na conversa da sala: quem está aqui ouve você. Clique no microfone para silenciar.');
  }
  // Recuo da voz: 1, 2, 4, 8, 16, 30… s, sem desistir enquanto não for pausada.
  function tentarDeNovo() {
    deps.cancelar(timerVoz); tentativas += 1;
    timerVoz = deps.agendar(() => { if (!reuniao && !estado.pausada && alvo.canal) void entrar(alvo.canal, alvo.microfone); }, recuoDaVoz(tentativas));
  }
  // A reunião caiu de verdade: solta a velha e reentra.
  function caiu() {
    const velha = reuniao; reuniao = null; geracao += 1; deps.cancelar(timerOscilou); pararVozes();
    if (velha) void velha.leave().catch(() => {});
    mudar({ naChamada: false, canal: '', vozCaiu: true, vozOscilou: false, audio: false, video: false, tela: false, outros: [], entrando: false });
    o.aoAvisar('A conversa caiu. Reconectando…');
    tentarDeNovo();
  }
  // Sair: com `manual`, a pessoa pausou a voz e ela não volta sozinha. A presença continua.
  async function sair({ manual = false } = {}): Promise<void> {
    const velha = reuniao; reuniao = null; geracao += 1; tentativas = 0;
    deps.cancelar(timerVoz); deps.cancelar(timerOscilou); pararVozes();
    mudar({ ...VAZIO, pausada: manual ? true : estado.pausada });
    if (!velha) return;
    try {
      if (velha.self.audioEnabled) await velha.self.disableAudio();
      if (velha.self.videoEnabled) await velha.self.disableVideo();
      if (velha.self.screenShareEnabled) await velha.self.disableScreenShare();
      await velha.leave();
    } catch { o.aoAvisar('A conexão da chamada foi encerrada.'); }
  }
  // Ligar e desligar microfone, câmera e tela. Devolve o aviso a mostrar ('' quando não há).
  async function alternar(tipo: 'audio' | 'video' | 'screen'): Promise<string> {
    const m = reuniao; if (!m) return '';
    const s = m.self, ligado = tipo === 'audio' ? s.audioEnabled : tipo === 'video' ? s.videoEnabled : s.screenShareEnabled;
    if (!ligado && !lugar.temVoz) return tipo === 'audio' ? 'Aqui não tem voz. Entre numa sala para falar.' : tipo === 'video' ? 'Entre na conversa de uma sala para ligar a câmera.' : 'Entre na conversa de uma sala para mostrar a tela.';
    try {
      if (tipo === 'audio') { await (ligado ? s.disableAudio() : s.enableAudio()); mudar({ erroMic: '' }); }
      else if (tipo === 'video') { await (ligado ? s.disableVideo() : s.enableVideo()); mudar({ erroCamera: '' }); }
      else await (ligado ? s.disableScreenShare() : s.enableScreenShare());
    } catch (e) {
      if (reuniao === m) ler(m);
      if (tipo === 'screen') return 'A tela não foi compartilhada.'; // cancelar a escolha do navegador não é erro
      if (tipo === 'audio') { mudar({ erroMic: 'Microfone bloqueado' }); return 'Microfone bloqueado'; }
      mudar({ erroCamera: 'Câmera bloqueada' }); return `Câmera bloqueada: ${mensagem(e)}`;
    }
    if (reuniao === m) { ler(m); await sincronizar(lugar); }
    return '';
  }
  // Microfone e som acompanham o lugar sem sair da reunião: zona sem voz desliga microfone, câmera e tela.
  async function sincronizar(novo: Lugar): Promise<void> {
    lugar = novo;
    const m = reuniao; if (!m) return;
    const s = m.self;
    try {
      if (lugar.temVoz && lugar.queroFalar && !s.audioEnabled && !estado.erroMic) await s.enableAudio();
      else if ((!lugar.temVoz || !lugar.queroFalar) && s.audioEnabled) await s.disableAudio();
      if (!lugar.temVoz) { if (s.videoEnabled) await s.disableVideo(); if (s.screenShareEnabled) await s.disableScreenShare(); }
    } catch { /* o estado lido abaixo mostra o que ficou */ }
    if (reuniao === m) { ler(m); tocarVozes(); }
  }
  // "Ativar som": o navegador bloqueou o som até um gesto da pessoa.
  async function liberarSom(): Promise<void> {
    const m = reuniao; if (!m) return;
    try { await m.self.playAudio?.(); } catch { /* segue bloqueado */ }
    mudar({ somBloqueado: false }); tocando = new Set(); tocarVozes();
  }
  // "Tentar de novo": zera a pausa, a falha e o recuo, aposenta a tentativa presa e entra já.
  function tentarJa(canal: string, microfone: boolean) { deps.cancelar(timerVoz); tentativas = 0; geracao += 1; mudar({ pausada: false, falha: '', entrando: false }); void entrar(canal, microfone); }
  const retomar = () => mudar({ pausada: false });
  // As faixas de áudio para o medidor: o meu microfone (antes do filtro) e a de cada pessoa que eu ouço.
  function audios(): Map<string, unknown> {
    const m = reuniao, out = new Map<string, unknown>(); if (!m) return out;
    if (m.self.audioEnabled && (m.self.rawAudioTrack || m.self.audioTrack)) out.set('eu', m.self.rawAudioTrack || m.self.audioTrack);
    for (const p of outros(m)) if (tocando.has(p.id) && p.audioTrack) out.set(pessoaDoParticipante(p.customParticipantId), p.audioTrack);
    return out;
  }
  return { entrar, sair, alternar, sincronizar, liberarSom, tentarJa, retomar, videos, audios, reuniao: () => reuniao, estado: () => estado };
}
export type Chamada = ReturnType<typeof criarChamada>;
