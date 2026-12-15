// Quem responde por cada etapa (PESSOAS e EQUIPES de vybe-config.js) e a disciplina de cada peça (ownerEligibility,
// vybe-gestor.js:298). A disciplina informa quem normalmente assume; não tranca. tests/v3-acoes.test.mjs cobra que os
// ids aqui sejam os mesmos de vybe-config.js enquanto os dois existirem.
import type { Peca } from './fila.ts';

export const PESSOAS = { PAULO: '68035537', VINICIUS: '68035653', EWERTON_L: '68036687', RERISTON: '68036697', DEIVID: '68997024', BEATRIZ: '71130408', ADEMIR: '78158742', TAINARA: '80146924', EWERTON_S: '98079733', BRENO: '99331644', EDUARDO: '99331648', JADY: '100482777' } as const;
const P = PESSOAS;
export const EQUIPES = {
  design: [P.DEIVID, P.BEATRIZ, P.JADY], audiovisual: [P.RERISTON], motion: [P.DEIVID, P.BEATRIZ, P.RERISTON],
  publicacao: [P.TAINARA, P.PAULO, P.VINICIUS], aprovacaoAudiovisual: [P.PAULO, P.VINICIUS, P.EWERTON_L, P.EWERTON_S], coordenacao: [P.BEATRIZ],
} as const;

// ownerFormatKind (vybe-gestor.js:297): pelo formato e pelo título.
export function tipoDaPeca(d: Pick<Peca, 'formato' | 'nome'>): '' | 'motion' | 'audiovisual' | 'design' {
  const sinal = `${d.formato || ''} ${d.nome || ''}`.toLowerCase();
  return /motion/.test(sinal) ? 'motion' : /reels|vídeo|video/.test(sinal) ? 'audiovisual' : /card|carrossel|feed|story|fotografia/.test(sinal) ? 'design' : '';
}
export type Disciplina = { rotulo: string; ids: readonly string[]; regra: string };
export function disciplinaDe(d: Pick<Peca, 'formato' | 'nome' | 'status'>): Disciplina {
  const status = String(d.status || '').trim().toLowerCase(), tipo = tipoDaPeca(d);
  if (['para agendar', 'agendado'].includes(status)) return { rotulo: 'Publicação / Agendamento', ids: EQUIPES.publicacao, regra: 'Nesta etapa, Tainara, Paulo ou Vinícius podem assumir a responsabilidade operacional de publicação e agendamento.' };
  if (['para aprovação', 'ag. aprovação cliente', 'ag. interno'].includes(status)) {
    if (tipo === 'audiovisual') return { rotulo: 'Aprovação audiovisual', ids: EQUIPES.aprovacaoAudiovisual, regra: 'Conteúdo audiovisual segue para a fila de aprovação de Paulo, Vinícius ou Ewerton.' };
    if (tipo === 'design') return { rotulo: 'Direção de Arte', ids: [P.DEIVID], regra: 'Peças de Design em aprovação ficam sob a direção de arte de Deivid.' };
  }
  if (tipo === 'motion') return { rotulo: 'Motion · coparticipação obrigatória', ids: EQUIPES.motion, regra: 'Motion exige Reriston no audiovisual e mantém Deivid e Bia na direção e no Design & Edição.' };
  if (tipo === 'audiovisual') return { rotulo: 'Audiovisual', ids: EQUIPES.audiovisual, regra: 'Reels e Vídeos permanecem com Reriston na disciplina Audiovisual.' };
  if (tipo === 'design') return { rotulo: 'Design', ids: EQUIPES.design, regra: 'Cards, Carrosséis, Feed, Story e Fotografia permanecem com Deivid, Beatriz e Jady na disciplina Design.' };
  return { rotulo: 'Classificação pendente', ids: [], regra: 'Defina o formato da atividade antes de atribuir responsáveis.' };
}

// O agente que assina o guia do dia (guiaDe, vybe-mundo.js:835).
export function agenteDoGuia(ids: string[]): string {
  const todosEm = (l: readonly string[]) => ids.length > 0 && ids.every((i) => l.includes(i));
  if (todosEm(EQUIPES.design)) return 'Danilo';
  if (todosEm(EQUIPES.audiovisual)) return 'Lucas';
  if (todosEm([...EQUIPES.design, ...EQUIPES.audiovisual])) return 'Danilo';
  if (ids.length === 1 && ids[0] === P.TAINARA) return 'Mateus';
  return 'VYBES';
}
