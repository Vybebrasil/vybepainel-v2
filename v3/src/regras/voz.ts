// AS REGRAS DA VOZ E DA PRESENÇA (o motor novo do v3; inventário escritorio-voz-e-barra.md §1 e §2). Tudo aqui é puro:
// recebe o estado e devolve a fase, os rótulos e os tempos. O transporte (WebSocket e a chamada) mora em v3/src/voz/.
// tests/v3-voz.test.mjs cobra que estas regras deem o mesmo resultado das funções do sistema atual
// (escritorioFaseChamada, escritorioCanal, escritorioMidiaChamada e escritorioTextoTransicao, em vybe-escritorio.js).

export type Fase = 'fora' | 'conectando' | 'na-sala' | 'reconectando' | 'caiu' | 'sem-voz' | 'outra-aba' | 'indisponivel';
export type PessoaOnline = { id: string; nome: string; sala?: string; zona?: string; status?: string; convidado?: boolean; anfitriao?: string | number; x?: number; y?: number; perfil?: unknown; pose?: unknown };
// O estado de onde tudo se lê. Só o que decide a fase; o resto (sockets, a reunião) fica com quem transporta.
export type EstadoDaVoz = {
  demo: boolean; convidado: boolean; emOutraAba: boolean;
  conectado: boolean; conectando: boolean; erroConexao: string; socketCaiu: boolean;
  zona: string; trancas: string[]; online: PessoaOnline[];
  vozPausada: boolean; naChamada: boolean; canalDaChamada: string; vozOscilou: boolean; vozCaiu: boolean;
  falhaConversa: string; entrandoChamada: boolean; etapaVoz: string;
};
export const ESTADO_INICIAL: EstadoDaVoz = { demo: false, convidado: false, emOutraAba: false, conectado: false, conectando: false, erroConexao: '', socketCaiu: false, zona: '', trancas: [], online: [],
  vozPausada: false, naChamada: false, canalDaChamada: '', vozOscilou: false, vozCaiu: false, falhaConversa: '', entrandoChamada: false, etapaVoz: '' };

// O CANAL DE VOZ (escritorioCanal): Praça/corredor e Foco não têm voz; sala trancada ou com convidado tem conversa
// própria; o convidado nunca entra na conversa única; o resto é uma reunião só ("escritorio") para os espaços abertos.
export const CANAL_GERAL = 'escritorio';
export function canalDaZona(zona: string, e: Pick<EstadoDaVoz, 'trancas' | 'online' | 'convidado'>): string | null {
  if (!zona || zona === 'foco') return null;
  if (e.trancas.includes(zona) || e.online.some((p) => p.convidado && p.zona === zona)) return zona;
  return e.convidado ? zona : CANAL_GERAL;
}
// Em qual reunião ficar: no corredor e no Foco a pessoa continua na geral, só sem microfone e sem som.
export const canalAlvo = (zona: string, e: Pick<EstadoDaVoz, 'trancas' | 'online' | 'convidado'>) => canalDaZona(zona, e) || CANAL_GERAL;

// A FASE (escritorioFaseChamada): o primeiro teste que casar vence.
export type FaseBase = { fase: Fase; motivo?: string; etapa?: string; semRede?: true };
export function faseDaChamada(e: EstadoDaVoz, o: { online?: boolean; outraAba?: boolean } = {}): FaseBase {
  if (o.outraAba || e.emOutraAba) return { fase: 'outra-aba', motivo: 'A voz está aberta em outra aba' };
  if (e.demo) return { fase: 'indisponivel', motivo: 'Sem servidor de voz nesta demonstração' };
  if (o.online === false) return { fase: 'reconectando', motivo: 'Sem internet', semRede: true };
  if (!e.conectado) {
    if (e.conectando) return { fase: 'conectando', etapa: 'abrindo o escritório' };
    if (e.erroConexao) return { fase: 'caiu', motivo: e.erroConexao };
    return { fase: 'fora' };
  }
  if (e.socketCaiu) return { fase: 'reconectando', motivo: 'A conexão oscilou' };
  if (e.vozPausada) return { fase: 'fora' };
  const canal = canalDaZona(e.zona, e);
  if (!canal) return { fase: 'sem-voz', motivo: e.zona === 'foco' ? 'Foco: sem voz' : 'Sem voz aqui' };
  if (e.naChamada && e.canalDaChamada === canal) return e.vozOscilou ? { fase: 'reconectando', motivo: 'A conexão oscilou' } : { fase: 'na-sala' };
  if (e.falhaConversa && !e.entrandoChamada) return { fase: 'caiu', motivo: e.falhaConversa };
  if (e.vozCaiu) return { fase: 'reconectando', motivo: 'A voz caiu', etapa: e.etapaVoz || '' };
  return { fase: 'conectando', etapa: e.etapaVoz || 'preparando a voz' };
}
// O PRAZO (escritorioEstadoChamada): conectando ou reconectando há mais de 15 s vira "caiu" com Tentar de novo, mesmo
// que a tentativa siga por trás. `marca` guarda quando a fase base começou; devolve a marca nova para quem chamou guardar.
export const PRAZO_DA_VOZ = 15_000;
export type Marca = { fase: Fase; em: number } | null;
export type FaseAgora = FaseBase & { desde: number; atrasado?: true };
export function faseComPrazo(base: FaseBase, marca: Marca, agora: number): { fase: FaseAgora; marca: NonNullable<Marca> } {
  const m = !marca || marca.fase !== base.fase ? { fase: base.fase, em: agora } : marca;
  if ((base.fase === 'conectando' || base.fase === 'reconectando') && !base.semRede && agora - m.em > PRAZO_DA_VOZ)
    return { marca: m, fase: { fase: 'caiu', motivo: base.fase === 'conectando' ? 'demorou demais para conectar' : base.motivo || 'a conexão não voltou', atrasado: true, etapa: base.etapa || '', desde: m.em } };
  return { marca: m, fase: { ...base, desde: m.em } };
}
// O AVISO da mudança de fase (escritorioTextoTransicao): só o que ninguém mais avisa.
export function avisoDaTransicao(antes: Fase | '' | undefined, depois: Fase, motivo = '', jaCaiu = false): string {
  if (antes === depois || (!antes && depois !== 'caiu')) return '';
  if (depois === 'na-sala' && (antes === 'reconectando' || antes === 'caiu' || jaCaiu)) return 'A voz voltou: você está na sala de novo.';
  if (depois === 'caiu' && !jaCaiu) return `A voz não conectou${motivo ? `: ${String(motivo).replace(/[.\s]+$/, '')}` : ''}. Use Tentar de novo.`;
  return '';
}
// A memória dos avisos: no máximo um a cada 4 s (o "caiu" sai sempre, uma vez só até voltar à sala).
export type MemoriaDeAviso = { vista: Fase | ''; avisoEm: number; caiuAvisado: boolean };
export function avisarTransicao(mem: MemoriaDeAviso, f: FaseAgora, agora: number): { aviso: string; mem: MemoriaDeAviso } {
  const texto = avisoDaTransicao(mem.vista, f.fase, f.motivo, mem.caiuAvisado);
  const sai = Boolean(texto) && (f.fase === 'caiu' || agora - mem.avisoEm > 4000);
  let caiuAvisado = sai && f.fase === 'caiu' ? true : mem.caiuAvisado;
  if (f.fase === 'na-sala' || f.fase === 'fora' || f.fase === 'sem-voz') caiuAvisado = false;
  return { aviso: sai ? texto : '', mem: { vista: f.fase, avisoEm: sai ? agora : mem.avisoEm, caiuAvisado } };
}

// A MÍDIA (escritorioMidiaChamada): o que cada botão mostra. "fora" = sem chamada.
export type Midia = { mic: 'ligado' | 'bloqueado' | 'mudo' | 'fora'; camera: 'ligada' | 'bloqueada' | 'desligada' | 'fora'; tela: 'transmitindo' | 'sem-suporte' | 'parada' | 'fora'; som: 'bloqueado' | 'ouvindo'; transmitindo: string[] };
export function midiaDaChamada(fase: Fase, o: { audio: boolean; video: boolean; tela: boolean; erroMic: boolean; erroCamera: boolean; somBloqueado: boolean; telaPossivel: boolean; eu: string; outrosNaTela: string[] }): Midia {
  const dentro = fase === 'na-sala';
  return {
    mic: o.audio ? 'ligado' : dentro && o.erroMic ? 'bloqueado' : dentro ? 'mudo' : 'fora',
    camera: o.video ? 'ligada' : dentro && o.erroCamera ? 'bloqueada' : dentro ? 'desligada' : 'fora',
    tela: o.tela ? 'transmitindo' : !o.telaPossivel ? 'sem-suporte' : dentro ? 'parada' : 'fora',
    som: dentro && o.somBloqueado ? 'bloqueado' : 'ouvindo',
    transmitindo: [...(o.tela && o.eu ? [o.eu] : []), ...(dentro ? o.outrosNaTela : [])],
  };
}
// O id da pessoa de um participante da chamada: "<pessoa>:<uuid>" (custom_participant_id).
export const pessoaDoParticipante = (custom: string | undefined) => String(custom || '').split(':')[0];
// Quem eu ouço: só quem está na mesma zona (a reunião é uma só para os espaços abertos).
export const ouco = (pessoaId: string, minhaZona: string, online: PessoaOnline[]) => Boolean(minhaZona) && minhaZona !== 'foco' && online.some((p) => p.id === pessoaId && p.zona === minhaZona);

// OS TEMPOS (§2.6, §2.7 e §3.12).
export const PING_MS = 30_000, RENOVAR_MS = 270_000, PRAZO_DA_SESSAO_MS = 15_000, TENTATIVAS_DO_SOCKET = 8, ESPERA_DA_OSCILACAO_MS = 12_000, TOKEN_PREVIO_MS = 60_000, PRAZO_DO_TOKEN_MS = 12_000;
// Recuo do socket: 0,6 s · 1,2 · 2,4 · 4,8 · 9,6 · 10 · 10 · 10; na 9ª tentativa desiste.
export const recuoDoSocket = (tentativa: number) => Math.min(10_000, 600 * 2 ** (tentativa - 1));
// Recuo da voz: 1, 2, 4, 8, 16, 30, 30… s, sem desistir.
export const recuoDaVoz = (tentativa: number) => Math.min(30_000, 1000 * 2 ** Math.min(tentativa - 1, 5));
// A espera antes de entrar na conversa: nada para a geral, 0,4 s para uma sala própria.
export const esperaDaConversa = (canal: string) => (canal === CANAL_GERAL ? 0 : 400);

// AS MENSAGENS do socket (sempre { type, payload }) e o que o cliente pode mandar.
export type Mensagem = { type: string; payload: unknown };
export const STATUS = ['disponivel', 'foco', 'reuniao', 'ausente'] as const;
export type Status = (typeof STATUS)[number];
export const msg = {
  entrar: (token: string, observar = false): Mensagem => ({ type: 'presence:join', payload: observar ? { token, observar: true } : { token } }),
  mover: (p: { sala: string; zona: string; x: number; y: number; status?: Status }): Mensagem => ({ type: 'presence:move', payload: p }),
  status: (status: Status): Mensagem => ({ type: 'presence:status', payload: { status } }),
  ping: (): Mensagem => ({ type: 'system:ping', payload: {} }),
  chamar: (id: string): Mensagem => ({ type: 'conversation:summon', payload: { id: String(id).replace(/\D/g, '') } }),
  // Quem assiste pede outra qualidade a quem mostra a tela (o servidor só entrega a quem está na mesma sala).
  qualidadeDaTela: (para: string, nivel: NivelDaTela): Mensagem => ({ type: 'screen:quality', payload: { para: String(para).replace(/\D/g, ''), nivel } }),
};
// A URL do socket: a base vem do servidor (campo worker de acao=entrada); a sala é única.
export function urlDoSocket(worker: string): string { const u = new URL('/room/vybe-os', worker); u.protocol = 'wss:'; return u.toString(); }
// Lê uma mensagem recebida; texto que não é { type, payload } é ignorado.
export function lerMensagem(texto: string): Mensagem | null { try { const m = JSON.parse(texto); return m && typeof m.type === 'string' ? { type: m.type, payload: m.payload } : null; } catch { return null; } }
// As trancas chegam como [{ zona, permitidos }]; a lista de zonas trancadas é o que decide o canal.
export const zonasTrancadas = (payload: unknown): string[] => (Array.isArray(payload) ? payload.map((x) => String((x as { zona?: string })?.zona || '')).filter(Boolean) : []);
export const pessoasOnline = (payload: unknown): PessoaOnline[] => (Array.isArray(payload) ? payload.filter((p) => p && (p as PessoaOnline).id != null).map((p) => ({ ...(p as PessoaOnline), id: String((p as PessoaOnline).id), nome: String((p as PessoaOnline).nome || '') })) : []);

// UMA ABA POR NAVEGADOR (§2.10): a aba dona regrava a marca a cada 4 s; a marca vale 12 s.
export const MARCA_DA_ABA_MS = 4000, VALIDADE_DA_ABA_MS = 12_000, CHAVE_DA_ABA = 'vybe-escritorio-aba';
export function outraAbaConectada(cru: string | null, minhaAba: string, agora: number): boolean {
  try { const m = JSON.parse(cru || 'null'); return Boolean(m && m.aba && m.aba !== minhaAba && agora - Number(m.em || 0) < VALIDADE_DA_ABA_MS); } catch { return false; }
}

// OS RÓTULOS DA PEÇA DA VOZ e do botão (botaoVozHtml, vybe-mundo.js:3637): o "Entrar" só aparece na fase "fora".
export function botaoDaVoz(f: Pick<FaseAgora, 'fase' | 'semRede' | 'motivo' | 'etapa'>): { rotulo: string; acao: '' | 'entrar' | 'tentar' | 'usar-aqui'; girando: boolean; dica: string } {
  const motivo = f.motivo || '';
  switch (f.fase) {
    case 'na-sala': return { rotulo: 'Dentro', acao: '', girando: false, dica: 'Você está na chamada desta sala' };
    case 'conectando': return { rotulo: 'Conectando…', acao: '', girando: true, dica: `Conectando à voz${f.etapa ? `: ${f.etapa}` : ''}` };
    case 'reconectando': return { rotulo: f.semRede ? 'Sem internet' : 'Reconectando…', acao: '', girando: true, dica: `${motivo || 'A conexão caiu'}: voltando sozinho` };
    case 'caiu': return { rotulo: 'Tentar de novo', acao: 'tentar', girando: false, dica: `A voz não conectou${motivo ? `: ${motivo}` : ''}. Clique para tentar de novo` };
    case 'outra-aba': return { rotulo: 'Usar aqui', acao: 'usar-aqui', girando: false, dica: 'A voz está aberta em outra aba deste navegador: trazer para esta' };
    case 'indisponivel': return { rotulo: 'Sem voz', acao: '', girando: false, dica: motivo };
    case 'sem-voz': return { rotulo: '', acao: '', girando: false, dica: motivo }; // Foco e Praça: sem botão
    default: return { rotulo: 'Entrar', acao: 'entrar', girando: false, dica: 'Entrar na chamada da sala (você entra mudo)' };
  }
}

// AS SALAS (as zonas do prédio, mundo/planta.mjs) e a conversa escrita de cada uma (CENAS e ALA_SALAS, na planta do
// Escritório): é o que vai em presence:move. As salas individuais usam a ala em que ficam.
export const SALA_DE_CONVERSA: Record<string, string> = { recepcao: 'convivencia', reuniao: 'reuniao', auditorio: 'reuniao', producao: 'producao', cafe: 'convivencia', jogos: 'convivencia', foco: 'foco', academia: 'convivencia', lounge: 'convivencia', operacao: 'convivencia', subsolo: 'subsolo' };
const ALA_DAS_SALAS = ['atendimento', 'atendimento', 'atendimento', 'criacao', 'criacao', 'criacao', 'producao', 'producao', 'producao'];
export function salaDeConversa(zona: string): string { const m = /^sala-(\d+)/.exec(zona); return m ? ALA_DAS_SALAS[Number(m[1])] || 'convivencia' : SALA_DE_CONVERSA[zona] || 'convivencia'; }
// Para onde ir na primeira conexão: a última sala guardada, se ainda existe e tem voz; senão a própria sala.
export const salaInicial = (ultima: string, minha: string, existe: (z: string) => boolean) => (ultima && ultima !== 'foco' && existe(ultima) ? ultima : minha && existe(minha) ? minha : '');
// O que o botão da voz faz, pela fase (entrarPeloTopo, vybe-mundo.js:5890).
export function acaoDeEntrar(fase: Fase, o: { conectado: boolean; conectando: boolean; temCanal: boolean }): 'nada' | 'tentar' | 'assumir' | 'retomar' | 'conectar' {
  if (fase === 'conectando' || fase === 'reconectando' || fase === 'na-sala' || fase === 'indisponivel' || fase === 'sem-voz') return 'nada';
  if (fase === 'caiu') return 'tentar';
  if (fase === 'outra-aba') return 'assumir';
  if (o.conectado && o.temCanal) return 'retomar';
  return !o.conectado && !o.conectando ? 'conectar' : 'nada';
}
// O texto da peça da voz: "<sala> · N na voz" ou "· vazia" (some enquanto conecta), mais quem mostra a tela.
export function textoDaPecaDaVoz(o: { nomeDaSala: string; fase: Fase; naZona: number; naTela: string[] }): string {
  const lista = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);
  const gente = o.fase === 'conectando' || o.fase === 'reconectando' || o.fase === 'caiu' ? '' : o.naZona ? ` · ${o.naZona} na voz` : ' · vazia';
  return `${o.nomeDaSala || 'Fora das salas'}${gente}${o.naTela.length ? ` · ${lista(o.naTela)} na tela` : ''}`;
}
export const fraseDaFase = (f: Pick<FaseAgora, 'fase' | 'motivo'>) => ({ 'na-sala': 'Você está na chamada', conectando: 'Conectando à voz', reconectando: 'A conexão caiu, voltando sozinho', caiu: `A voz não conectou${f.motivo ? `: ${f.motivo}` : ''}`, fora: 'Fora da chamada', 'sem-voz': 'Lugar sem voz', 'outra-aba': 'Voz em outra aba', indisponivel: f.motivo || 'Sem voz' }[f.fase]);
// O estado da voz no topo do painel Salas (estadoVoz, vybe-mundo.js:5999).
export function estadoDaVozNoPainel(o: { fase: FaseAgora; pausadaComCanal: boolean; naChamada: { nome: string; mudo: boolean }[]; foraDaChamada: string[] }): string {
  const lista = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`), f = o.fase;
  if (f.fase === 'na-sala') {
    const mudos = o.naChamada.filter((p) => p.mudo).map((p) => p.nome);
    const base = o.naChamada.length ? `Na chamada com ${lista(o.naChamada.map((p) => p.nome))}${mudos.length ? ` (${lista(mudos)} ${mudos.length === 1 ? 'está mudo' : 'estão mudos'})` : ''}` : 'Só você na chamada';
    return `${base}${o.foraDaChamada.length ? ` · ${lista(o.foraDaChamada)} ${o.foraDaChamada.length === 1 ? 'está' : 'estão'} na sala, fora da chamada` : ''}`;
  }
  if (o.pausadaComCanal) return 'Você está na sala, mas fora da chamada';
  if (f.fase === 'conectando') return 'Conectando à voz…';
  if (f.fase === 'reconectando') return f.semRede ? 'Sem internet: volta sozinho' : 'Reconectando à voz…';
  if (f.fase === 'caiu') return `A voz não conectou${f.motivo ? `: ${f.motivo}` : ''}`;
  if (f.fase === 'indisponivel') return f.motivo || 'Sem voz aqui';
  if (f.fase === 'sem-voz') return f.motivo === 'Foco: sem voz' ? 'Foco: sem voz' : 'Sem voz na Praça';
  return 'Fora da chamada';
}
// O cartão do painel Salas quando a pessoa está fora do escritório (vybe-mundo.js:5943).
export function cartaoForaDasSalas(f: Pick<FaseAgora, 'fase' | 'motivo' | 'semRede'>): { titulo: string; frase: string; botao: string; girando: boolean } {
  switch (f.fase) {
    case 'outra-aba': return { titulo: 'Voz aberta em outra aba', frase: 'Só uma aba fica na chamada, para não ouvir em dobro', botao: 'Usar nesta aba', girando: false };
    case 'caiu': return { titulo: 'Não conectou às salas', frase: f.motivo || 'Confira a internet', botao: 'Tentar de novo', girando: false };
    case 'indisponivel': return { titulo: 'Sem voz aqui', frase: f.motivo || 'Sem servidor de voz', botao: '', girando: false };
    case 'reconectando': return { titulo: f.semRede ? 'Sem internet' : 'Reconectando…', frase: 'Volta sozinho quando a conexão voltar', botao: '', girando: false };
    case 'fora': return { titulo: 'Fora das salas', frase: 'Entre para ver quem está em cada sala', botao: 'Entrar', girando: false };
    default: return { titulo: 'Conectando às salas…', frase: 'Já já você vê quem está em cada sala', botao: '', girando: true };
  }
}

// OS AJUSTES DE ÁUDIO (localStorage "vybe-escritorio-audio"; escritorioPrefsAudio e o filtro de voz, ESC:5107-5173).
// Booleanos ausentes valem ligado; a sensibilidade vai de 1 (pega tudo) a 10 (só voz bem próxima), padrão 5.
export type PrefsDeAudio = { microfone?: string; saida?: string; ruido?: boolean; eco?: boolean; ganho?: boolean; filtro?: boolean; sensibilidade?: number };
export const CHAVE_DO_AUDIO = 'vybe-escritorio-audio';
export const lerPrefsDeAudio = (cru: string | null): PrefsDeAudio => { try { const p = JSON.parse(cru || '{}'); return p && typeof p === 'object' ? p : {}; } catch { return {}; } };
// O que vai para o motor de chamadas (sic: ele escreve "noiseSupression").
export const processamentoDoAudio = (p: PrefsDeAudio) => ({ noiseSupression: p.ruido !== false, echoCancellation: p.eco !== false, autoGainControl: p.ganho !== false });
export const sensibilidadeDe = (p: PrefsDeAudio) => Math.min(10, Math.max(1, Number(p.sensibilidade) || 5));
// O limite do portão de ruído: abaixo dele o microfone fecha.
export const limiteDoFiltro = (p: PrefsDeAudio) => 0.004 + (sensibilidadeDe(p) - 1) * 0.0045;
export const rotuloDaSensibilidade = (v: number) => (v <= 3 ? 'Pega mais som' : v >= 8 ? 'Só voz bem próxima' : 'Equilibrado');
// Os três passos do painel: Leve, Equilibrado e Forte.
export const FORCAS_DO_FILTRO = [['Leve', 3], ['Equilibrado', 5], ['Forte', 8]] as const;
export const forcaDoFiltro = (p: PrefsDeAudio): '' | 'Leve' | 'Equilibrado' | 'Forte' => { if (p.filtro === false) return ''; const s = sensibilidadeDe(p); return s <= 3 ? 'Leve' : s >= 8 ? 'Forte' : 'Equilibrado'; };
export const fraseDoFiltro = (p: PrefsDeAudio) => (p.filtro === false ? 'O filtro está desligado. Escolha um nível para ligar.' : 'Cortou o começo da frase? Diminua. Passa barulho? Aumente.');
// O portão: abre rápido quando o nível passa do limite e segura 12 medições antes de fechar (não corta o fim da palavra).
export const PORTAO = { passaAlta: 110, q: 0.7, passaBaixa: 7500, cadaMs: 20, segura: 12, fechado: 0.03, rampaAbre: 0.01, rampaFecha: 0.08 };
export function passoDoPortao(aberto: number, nivel: number, limite: number): { aberto: number; ganho: number } { const a = nivel > limite ? PORTAO.segura : Math.max(0, aberto - 1); return { aberto: a, ganho: a > 0 ? 1 : PORTAO.fechado }; }
// O medidor: o nível de 0 a 1 a partir do desvio das amostras (bytes de 0 a 255, centro em 128).
export function nivelDoSom(amostras: ArrayLike<number>): number { let soma = 0; for (let i = 0; i < amostras.length; i++) soma += (amostras[i] - 128) * (amostras[i] - 128); return Math.min(1, Math.sqrt(soma / Math.max(1, amostras.length)) / 28); }
export const nivelCru = (amostras: ArrayLike<number>) => { let soma = 0; for (let i = 0; i < amostras.length; i++) soma += (amostras[i] - 128) * (amostras[i] - 128); return Math.sqrt(soma / Math.max(1, amostras.length)) / 128; };
export const FALANDO_ACIMA_DE = 0.12, SEM_SOM_ABAIXO_DE = 0.03, SEM_SOM_POR_MS = 8000, MEDIR_A_CADA_MS = 100;
// As qualidades da tela que eu mostro.
export const QUALIDADES_DA_TELA = { nitida: { nome: 'Nítida (texto e planilha)', largura: 1920, altura: 1080, fps: 15 }, equilibrada: { nome: 'Equilibrada', largura: 1280, altura: 720, fps: 12 }, leve: { nome: 'Leve (internet fraca)', largura: 854, altura: 480, fps: 6 } } as const;

// A QUALIDADE DA TELA. Quem mostra escolhe uma das três; ela vale para todos que assistem, porque o serviço de
// chamadas manda uma única versão da tela (não há uma qualidade por espectador). Quem assiste pode pedir outra.
export type NivelDaTela = keyof typeof QUALIDADES_DA_TELA;
export const CHAVE_DA_QUALIDADE_DA_TELA = 'vybe-escritorio-qualidade-tela';
export const NIVEIS_DA_TELA = Object.keys(QUALIDADES_DA_TELA) as NivelDaTela[];
export const nivelDaTela = (cru: unknown): NivelDaTela => (typeof cru === 'string' && cru in QUALIDADES_DA_TELA ? (cru as NivelDaTela) : 'equilibrada');
export const nomeCurtoDaTela = (n: NivelDaTela) => QUALIDADES_DA_TELA[n].nome.split(' (')[0];
export const detalheDaTela = (n: NivelDaTela) => { const q = QUALIDADES_DA_TELA[n]; return `até ${q.largura}×${q.altura}, ${q.fps} quadros por segundo`; };
// O teto da captura: a tela já abre nele, e o mesmo teto é reaplicado quando a qualidade muda durante a transmissão.
export const restricaoDaTela = (n: NivelDaTela) => { const q = QUALIDADES_DA_TELA[n]; return { width: { max: q.largura }, height: { max: q.altura }, frameRate: { ideal: q.fps, max: q.fps } }; };
export const pedidoAoMotorDaTela = (n: NivelDaTela) => { const q = QUALIDADES_DA_TELA[n]; return { width: { ideal: q.largura }, height: { ideal: q.altura }, frameRate: { ideal: q.fps } }; };
// Nítida é para planilha e texto miúdo (cada letra no lugar); as outras guardam o detalhe da imagem.
export const dicaDaTela = (n: NivelDaTela) => (n === 'nitida' ? 'text' : 'detail');
export const avisoDaQualidade = (n: NivelDaTela) => `Tela em qualidade ${nomeCurtoDaTela(n).toLowerCase()}, para todos que assistem.`;
export const avisoDoPedidoDeTela = (n: NivelDaTela, nome: string) => `Pedido enviado: ${nome.split(' ')[0] || 'quem mostra a tela'} decide se muda para ${nomeCurtoDaTela(n).toLowerCase()}.`;
export type PedidoDeTela = { de: string; nome: string; nivel: NivelDaTela };
export const lerPedidoDeTela = (payload: unknown): PedidoDeTela | null => { const p = payload as { de?: unknown; nome?: unknown; nivel?: unknown } | null; return p && typeof p.nivel === 'string' && p.nivel in QUALIDADES_DA_TELA ? { de: String(p.de ?? ''), nome: String(p.nome || 'Alguém'), nivel: p.nivel as NivelDaTela } : null; };
export const fraseDoPedidoDeTela = (p: PedidoDeTela, atual: NivelDaTela) => (p.nivel === atual ? `${p.nome.split(' ')[0]} pediu a tela ${nomeCurtoDaTela(p.nivel).toLowerCase()}, que já é a qualidade atual.` : `${p.nome.split(' ')[0]} pediu a tela ${nomeCurtoDaTela(p.nivel).toLowerCase()}. Mudar vale para todos que assistem.`);
export const NOTA_DA_QUALIDADE = 'A qualidade vale para todos que assistem: a chamada manda uma única versão da sua tela.';
