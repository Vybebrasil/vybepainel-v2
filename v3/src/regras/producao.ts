// FEED e CALENDÁRIO DAS PEÇAS da Agenda (production_governed_v2.js:300-420 e :474-572, vybe-perfis.js:1705-1722, lidos por
// inteiro nesses trechos): as peças do grupo de Captação (ou de quem capta) nos próximos sete dias, com a prontidão de
// cada uma pelo status, o trilho de datas, a ficha "Roteiro e ficha técnica" e o novo agendamento. Módulo puro.
import type { Peca } from './fila.ts';
import { finalizada, somarDias } from './fila.ts';

export type Modo = 'prazo' | 'veiculacao';
export const GRUPO_DE_CAPTACAO = 'novo_grupo57911__1';
const DIA = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const data = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
export const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const ddmmaaaa = (iso: string) => `${ddmm(iso)}/${iso.slice(0, 4)}`;

// Quem entra (productionCommandRelevant, :1712): o grupo de Captação, ou peça com o Ademir ou o Mizinho; não prontas.
export const relevante = (d: Pick<Peca, 'grupo_id' | 'responsaveis'>) => d.grupo_id === GRUPO_DE_CAPTACAO || d.responsaveis.some((n) => /ademir|mizinho/i.test(n));
export const itens = (pecas: Peca[]) => pecas.filter((d) => d.origem !== 'solicitacao' && relevante(d) && !finalizada(d));
// A data de referência, com a outra como reserva (:1709).
export const referencia = (d: Pick<Peca, 'prazo_iso' | 'veiculacao_iso'>, modo: Modo) => (modo === 'veiculacao' ? d.veiculacao_iso || d.prazo_iso : d.prazo_iso || d.veiculacao_iso) || '';
export const seteDias = (hoje: string) => Array.from({ length: 7 }, (_, i) => somarDias(hoje, i));
// O tipo pelo formato (:1711). No sistema atual a tela comparava com ícones que a regra não devolvia, e o selo de
// captação nunca aparecia; aqui a captação é a fotografia e o vídeo.
export type Tipo = { chave: 'foto' | 'motion' | 'video' | 'producao'; rotulo: string; captacao: boolean };
export function tipoDe(d: Pick<Peca, 'formato'>): Tipo { const f = String(d.formato || '').toLowerCase(); return /foto|fotografia/.test(f) ? { chave: 'foto', rotulo: 'FOTOGRAFIA', captacao: true } : /motion/.test(f) ? { chave: 'motion', rotulo: 'MOTION', captacao: false } : /reels|vídeo|video/.test(f) ? { chave: 'video', rotulo: 'VÍDEO', captacao: true } : { chave: 'producao', rotulo: 'PRODUÇÃO', captacao: false }; }
// A prontidão pelo status (productionCommandReadiness, :1714).
export type Prontidao = { chave: 'blocked' | 'scheduled' | 'executing' | 'approval' | 'ready' | 'brief'; rotulo: string; tom: 'perigo' | 'azul' | 'pronto' | 'roxo' | 'alerta' | 'laranja'; frase: string };
export function prontidao(d: Pick<Peca, 'status'>): Prontidao {
  const s = String(d.status || '').trim();
  if (['Falta Info', 'Ag. Info Cliente', 'Aguardo', 'Falta D.A', 'Alteração'].includes(s)) return { chave: 'blocked', rotulo: 'BLOQUEADO', tom: 'perigo', frase: 'Há uma dependência ou decisão pendente antes da execução.' };
  if (['Para agendar', 'Agendado', 'Ag. Interno'].includes(s)) return { chave: 'scheduled', rotulo: 'CAPTAÇÃO AGENDADA', tom: 'azul', frase: 'A ordem está em etapa de agenda ou confirmação operacional.' };
  if (['Em andamento', 'Em Andamento', 'Em execução'].includes(s)) return { chave: 'executing', rotulo: 'EM EXECUÇÃO', tom: 'pronto', frase: 'A produção está em andamento; proteja material, tempo e próxima entrega.' };
  if (['Para aprovação', 'Ag. Aprovação Cliente'].includes(s)) return { chave: 'approval', rotulo: 'EM VALIDAÇÃO', tom: 'roxo', frase: 'A execução terminou esta etapa e aguarda validação para seguir.' };
  if (['Pode Fazer', 'A Captar', 'A Fazer'].includes(s)) return { chave: 'ready', rotulo: 'PRONTO PARA CAPTAÇÃO', tom: 'alerta', frase: 'O status indica que a base está liberada para iniciar a captação.' };
  return { chave: 'brief', rotulo: 'PREPARAR ORDEM', tom: 'laranja', frase: 'Conferir briefing, roteiro, responsáveis e dados de captação antes de iniciar.' };
}
const ORDEM: Record<Prontidao['chave'], number> = { blocked: 0, brief: 1, ready: 2, scheduled: 3, executing: 4, approval: 5 };
export const ordenar = (l: Peca[]) => [...l].sort((a, b) => ORDEM[prontidao(a).chave] - ORDEM[prontidao(b).chave] || String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
export const donoDe = (d: Pick<Peca, 'responsaveis'>) => (d.responsaveis.length ? d.responsaveis.map((n) => n.split(' ')[0]).join(' + ') : 'Equipe a definir');

// O trilho e as colunas: sete dias a partir de hoje, cada um com as peças da data de referência.
export function semana(pecas: Peca[], modo: Modo, hoje: string, foco: string) {
  const todas = ordenar(itens(pecas)), dias = seteDias(hoje), doDia = (iso: string) => todas.filter((d) => referencia(d, modo) === iso);
  const escolhido = foco && dias.includes(foco) ? foco : dias.find((iso) => doDia(iso).length) || dias[0];
  return { todas, foco: escolhido, focadas: doDia(escolhido), dias: dias.map((iso) => { const l = doDia(iso); return { iso, dia: DIA[data(iso).getDay()], data: ddmm(iso), itens: l, captacoes: l.filter((d) => tipoDe(d).captacao).length, hoje: iso === hoje, ativo: iso === escolhido }; }),
    // O que o sistema atual não mostra em lugar nenhum: sem data, atrasadas e depois dos sete dias.
    fora: { semData: todas.filter((d) => !referencia(d, modo)).length, atrasadas: todas.filter((d) => { const r = referencia(d, modo); return Boolean(r) && r < hoje; }).length, depois: todas.filter((d) => referencia(d, modo) > dias[6]).length } };
}
export type Semana = ReturnType<typeof semana>;
const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
export const notaDeFora = (f: Semana['fora']) => [f.atrasadas ? pl(f.atrasadas, 'atrasada', 'atrasadas') : '', f.semData ? `${f.semData} sem data` : '', f.depois ? `${f.depois} depois destes sete dias` : ''].filter(Boolean).join(' · ');
export const VAZIO_DO_FEED = 'Nada agendado para esta data. Use o Calendário para criar novos agendamentos ou arrastar as peças para cá.';
export const subtitulo = (vista: 'feed' | 'calendario', S: Semana) => `${vista === 'feed' ? 'Feed dos clientes' : 'Calendário das peças'} · ${pl(S.todas.length, 'peça aberta', 'peças abertas')} de captação e audiovisual`;

// A ficha "Roteiro e ficha técnica" (:474-572): a primeira atualização que fala de roteiro, e o checklist de prontidão.
export type Atualizacao = { body?: string; created_at?: string };
const semTags = (t: string) => String(t || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
export function pacote(atualizacoes: Atualizacao[] | undefined) {
  const u = (atualizacoes || []).find((x) => /briefing|roteiro|captaç|fotografia|pré-produção|pre-produção|checklist/i.test(semTags(x.body || ''))), texto = semTags(u?.body || '');
  return { texto, em: u?.created_at || '', fonte: u ? 'Atualização operacional registrada' : 'Contexto operacional disponível' };
}
export const SEM_ROTEIRO = 'Nenhum roteiro localizado no histórico carregado. Abra a peça para verificar as instruções iniciais da demanda.';
export function checklist(d: Peca, modo: Modo, temPacote: boolean): { ok: boolean; nome: string; texto: string }[] {
  const p = prontidao(d), ref = referencia(d, modo), capt = tipoDe(d).captacao;
  return [{ ok: temPacote, nome: 'Briefing ou roteiro', texto: temPacote ? 'Disponível no histórico' : 'Não localizado' }, { ok: ['ready', 'scheduled', 'executing', 'approval'].includes(p.chave), nome: 'Base liberada', texto: p.frase },
    { ok: Boolean(ref), nome: 'Data de referência', texto: ref ? ddmm(ref) : 'Falta preencher data' }, { ok: !capt || ['scheduled', 'executing', 'approval'].includes(p.chave), nome: 'Captação externa', texto: capt ? 'Confirmada' : 'Não é obrigatória para iniciar edição' }]
    .map((x, i) => (i === 3 && capt && !x.ok ? { ...x, texto: 'A confirmar' } : x));
}
export function atualizadoEm(iso: string): string { const t = iso ? new Date(iso) : null; return t && !Number.isNaN(t.getTime()) ? `Atualizado: ${String(t.getDate()).padStart(2, '0')}/${String(t.getMonth() + 1).padStart(2, '0')}/${t.getFullYear()}, ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}` : 'Atualizado: sem horário'; }

// Soltar no calendário e o novo agendamento (:178-275).
export const campoDoModo = (modo: Modo): 'prazo' | 'veiculacao' => (modo === 'prazo' ? 'prazo' : 'veiculacao');
export const FORMATOS_DO_NOVO = ['Fotografia', 'Vídeo', 'Reels'];
export const recusaDoNovo = (nome: string, cliente: string) => (!nome.trim() ? 'Dê um nome para a gravação.' : !cliente ? 'Escolha o cliente.' : '');
export const corpoDoNovo = (quadro: number | string, nome: string, cliente: string, formato: string, iso: string) => ({ acao: 'criar', board: quadro, grupo_id: GRUPO_DE_CAPTACAO, titulo: `${formato} - ${nome.trim()}`, cliente, formato, prazo: iso, veiculacao: iso, status: 'a_fazer', captacao: 'Agendar Captação' });
export const AVISO_DO_NOVO = 'Compromisso agendado com sucesso!';
