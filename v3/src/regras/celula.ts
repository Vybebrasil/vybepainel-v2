// RADAR DAS PEÇAS, a segunda metade (inventário v3/inventario/direcao-de-arte.md §6.7, §6.9, §7.3, §7.4, §8.2 e §8.6;
// vybe-perfis.js:204-216, :289-321, :397-481, :529-540): o controle de execução (check-in, que mora só neste navegador),
// a saúde da célula por disciplina com o detalhamento e as datas em lote, e a atividade da célula pelo histórico de
// status. Módulo puro: quem lê o relógio e o localStorage é a tela.
import { peso } from './criacao.ts';
import { somarDias, type Peca } from './fila.ts';
import * as R from './radar.ts';

const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
export const PRAZO_DE_OURO_DIAS = 7;

// ── CHECK-IN (daRegisterCheckin, :447-476) ───────────────────────────────────────────────────────────────────────
export const CHAVE_DO_CHECKIN = 'vybe_os_da_checkins_v2';
export type Acao = 'start' | 'pause' | 'resume' | 'end';
export type Registro = { itemId: string; ownerId: string; ownerName: string; events: { action: Acao; at: string }[]; updatedAt?: string };
export type Caderno = { items: Record<string, { days: Record<string, Registro> }> };
export type EstadoDoCheckin = 'idle' | 'running' | 'paused' | 'closed';
export function lerCaderno(cru: string | null): Caderno { try { const p = JSON.parse(cru || '{"items":{}}'); return p && typeof p === 'object' ? { items: p.items || {} } : { items: {} }; } catch { return { items: {} }; } }
export const registroDe = (c: Caderno, id: string, dia: string): Registro | null => c.items[String(id)]?.days?.[dia] || null;
export function estadoDoCheckin(r: Registro | null): EstadoDoCheckin { const a = r?.events?.[r.events.length - 1]?.action || ''; return a === 'start' || a === 'resume' ? 'running' : a === 'pause' ? 'paused' : a === 'end' ? 'closed' : 'idle'; }
export function tempoDoCheckin(r: Registro | null, dia: string, hoje: string, agora: number): number {
  let comecou = 0, total = 0;
  [...(r?.events || [])].sort((a, b) => String(a.at).localeCompare(String(b.at))).forEach((e) => { const ms = new Date(e.at).getTime(); if (Number.isNaN(ms)) return;
    if ((e.action === 'start' || e.action === 'resume') && !comecou) comecou = ms; if ((e.action === 'pause' || e.action === 'end') && comecou) { total += Math.max(0, ms - comecou); comecou = 0; } });
  return comecou && dia === hoje ? total + Math.max(0, agora - comecou) : total;
}
export function duracao(ms: number): string { const min = Math.max(0, Math.floor(ms / 60000)), h = Math.floor(min / 60); return h ? `${h}h ${String(min % 60).padStart(2, '0')}m` : `${min}min`; }
export function rotuloDoCheckin(r: Registro | null, dia: string, hoje: string, agora: number): string {
  const e = estadoDoCheckin(r), d = duracao(tempoDoCheckin(r, dia, hoje, agora));
  return e === 'running' ? `Em execução · ${d}` : e === 'paused' ? `Pausado · ${d}` : e === 'closed' ? `Encerrado · ${d}` : 'Sem check-in';
}
export const BOTOES_DO_CHECKIN: Record<EstadoDoCheckin, [Acao, string][]> = { idle: [['start', '▶ Iniciar']], closed: [['start', '▶ Iniciar']], running: [['pause', '⏸ Pausar'], ['end', '✓ Encerrar']], paused: [['resume', '▶ Retomar'], ['end', '✓ Encerrar']] };
const FEITO: Record<Acao, string> = { start: 'Execução iniciada', pause: 'Execução pausada', resume: 'Execução retomada', end: 'Execução encerrada' };
// Devolve o caderno novo e o aviso, ou só a recusa.
export function registrar(c: Caderno, d: Peca, dono: R.Pessoa | null, acao: Acao, dia: string, hoje: string, agora: string): { caderno?: Caderno; aviso: string; ok: boolean } {
  if (dia !== hoje) return { ok: false, aviso: 'Os check-ins só podem ser registrados na data atual.' };
  if (!dono) return { ok: false, aviso: 'Defina um responsável da célula antes de registrar a execução.' };
  const atual = registroDe(c, d.id, hoje), e = estadoDoCheckin(atual);
  const pode = (acao === 'start' && (e === 'idle' || e === 'closed')) || (acao === 'pause' && e === 'running') || (acao === 'resume' && e === 'paused') || (acao === 'end' && (e === 'running' || e === 'paused'));
  if (!pode) return { ok: false, aviso: 'Esse controle não está disponível para o estado atual do check-in.' };
  const novo: Registro = { itemId: String(d.id), ownerId: String(dono.id), ownerName: dono.nome, events: [...(atual?.events || []), { action: acao, at: agora }], updatedAt: agora };
  return { ok: true, aviso: `✓ ${FEITO[acao]} · ${R.primeiro(dono.nome)}`, caderno: { items: { ...c.items, [String(d.id)]: { days: { ...(c.items[String(d.id)]?.days || {}), [hoje]: novo } } } } };
}
export const SEM_ESPACO = 'Não foi possível salvar o check-in neste navegador.';
export const textosDaExecucao = (dia: string, hoje: string, n: number) => ({ titulo: `Execução real · ${R.diaCurto(dia)}`, total: pl(n, 'atividade', 'atividades'),
  nota: dia === hoje ? 'Use o check-in para registrar o tempo efetivo; esse registro fica só neste navegador e não cria atualização na peça.' : 'Consulta dos check-ins deste navegador nesta data; novos registros só são permitidos hoje.' });

// ── SAÚDE DA CÉLULA (:766) e o tipo de trabalho (daWorkType, :204) ────────────────────────────────────────────────
export type Disciplina = 'Audiovisual' | 'Design';
export const DISCIPLINAS: Disciplina[] = ['Audiovisual', 'Design'];
export function tipoDeTrabalho(d: Peca, u: R.Pessoa): string {
  const f = R.formatoDe(d).toLowerCase();
  if (R.disciplinaDe(u.id) === 'Audiovisual') return /motion/.test(f) ? 'Motion' : /capta|fotografia|foto/.test(f) ? 'Captação' : /reels|vídeo|video/.test(f) ? 'Edição / Reels' : 'Audiovisual';
  return /carrossel/.test(f) ? 'Carrosséis' : /fotografia|foto/.test(f) ? 'Fotografia' : /card/.test(f) ? 'Cards' : 'Design geral';
}
export function saude(Q: R.Quadro) {
  return DISCIPLINAS.map((nome) => { const gente = Q.time.filter((u) => R.disciplinaDe(u.id) === nome), contas = gente.map((u) => Q.contas.get(u.id)!);
    const pontos = contas.reduce((s, c) => s + c.capacidade.pontos, 0), atrasos = contas.reduce((s, c) => s + c.atrasadas, 0), bloqueios = contas.reduce((s, c) => s + c.bloqueadas, 0), saturada = contas.some((c) => c.capacidade.estado === 'saturada');
    // O texto do sistema atual cita três nomes fixos; aqui vão os nomes de quem está no time.
    const acao = nome === 'Audiovisual' ? (saturada ? 'Proteger prazo e antecipar briefing' : 'Vídeo e motion sob controle') : saturada ? `Equilibrar design entre ${juntar(gente.map((u) => R.primeiro(u.nome)))}` : 'Design equilibrado';
    return { nome, gente, linha: `${pontos} pontos de esforço · ${pl(atrasos, 'atraso', 'atrasos')} · ${pl(bloqueios, 'bloqueio', 'bloqueios')}`, acao: `${acao} · estimativa por complexidade`, dica: `Abrir composição de esforço, bloqueios e atrasos de ${nome}` }; });
}
const juntar = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);

// ── DETALHAMENTO (daMetricEntries, :292; openDaMetricDetail, :319) ───────────────────────────────────────────────
export type Tipo = 'effort' | 'blocked' | 'late';
export type Aba = 'overview' | Tipo;
export type Entrada = { d: Peca; u: R.Pessoa; tipo: Tipo; pontos: number };
export function detalhe(Q: R.Quadro, disciplina: Disciplina, e: R.Estado, hoje: string) {
  const gente = Q.time.filter((u) => R.disciplinaDe(u.id) === disciplina);
  const pts = (d: Peca) => R.pontuacao(d, e.ref, hoje, Q.contas.get(R.donoDe(d, Q.time)?.id || '')?.capacidade.estado || '');
  const de = (tipo: Tipo): Entrada[] => gente.flatMap((u) => { const c = Q.contas.get(u.id)!; const fonte = tipo === 'effort' ? c.periodo : tipo === 'blocked' ? c.itens.filter(R.bloqueada) : c.itens.filter((d) => { const x = R.dataRef(d, e.ref); return Boolean(x) && x < hoje && !['Para agendar', 'Agendado'].includes(R.fluxoDe(d)); });
    return fonte.map((d) => ({ d, u, tipo, pontos: tipo === 'effort' ? peso(d, u) : 0 })); }).sort((a, b) => (tipo === 'effort' ? b.pontos - a.pontos : 0) || pts(b.d) - pts(a.d));
  const effort = de('effort'), blocked = de('blocked'), late = de('late'), pontos = effort.reduce((s, x) => s + x.pontos, 0);
  return { gente, effort, blocked, late, pontos, nota: `Composição atribuída a ${gente.map((u) => R.primeiro(u.nome)).join(', ')}. Marque itens para ajustar datas em lote.`,
    abas: [['overview', 'Visão geral'], ['effort', `${pontos} pts`], ['blocked', pl(blocked.length, 'bloqueio', 'bloqueios')], ['late', pl(late.length, 'atraso', 'atrasos')]] as [Aba, string][],
    resumo: [[pontos, 'Pontos de esforço'], [blocked.length, 'Bloqueios'], [late.length, 'Atrasos']] as [number, string][] };
}
export type Detalhe = ReturnType<typeof detalhe>;
export const SECAO: Record<Tipo, { titulo: string; vazio: string; total: (D: Detalhe) => string }> = {
  effort: { titulo: 'Pontos de esforço', vazio: 'Nenhuma atividade com esforço calculado nesta janela.', total: (D) => pl(D.pontos, 'ponto', 'pontos') },
  blocked: { titulo: 'Bloqueios ativos', vazio: 'Nenhum bloqueio ativo nesta seleção.', total: (D) => pl(D.blocked.length, 'bloqueio', 'bloqueios') },
  late: { titulo: 'Atrasos', vazio: 'Nenhum atraso nesta seleção.', total: (D) => pl(D.late.length, 'atraso', 'atrasos') },
};
export const secoesDaAba = (aba: Aba): Tipo[] => (aba === 'overview' ? ['effort', 'blocked', 'late'] : [aba]);
// As peças à vista na aba, sem repetir (a mesma peça pode estar em esforço, bloqueio e atraso).
export const aVista = (D: Detalhe, aba: Aba) => [...new Map(secoesDaAba(aba).flatMap((t) => D[t]).map((x) => [x.d.id, x.d])).values()];
export const todasDoDetalhe = (D: Detalhe) => aVista(D, 'overview');
export const referenciaDe = (d: Peca, ref: R.Referencia) => (R.dataRef(d, ref) ? `${ref === 'veiculacao' ? 'Veiculação' : 'Prazo'} ${R.diaMes(R.dataRef(d, ref))}` : 'Sem data de referência');
// O contexto em itálico de cada linha (daMetricContext, :297). O atraso mostra a data como o resto da tela (dd/mm).
export function contextoDe(x: Entrada, ref: R.Referencia): string {
  return x.tipo === 'effort' ? `${pl(x.pontos, 'ponto', 'pontos')} · ${tipoDeTrabalho(x.d, x.u)}` : x.tipo === 'late' ? `${ref === 'veiculacao' ? 'Veiculação' : 'Prazo'} ${R.diaMes(R.dataRef(x.d, ref))} · Atrasado` : 'Há uma dependência ou decisão pendente nesta etapa.';
}
export const barraDoLote = (marcadas: number, visiveis: number, todasMarcadas: boolean) => ({ titulo: `Seleção em lote · ${pl(marcadas, 'demanda', 'demandas')}`, sub: 'Marque as atividades para alterar prazo ou veiculação de uma só vez.', visiveis: `${todasMarcadas ? 'Limpar visíveis' : 'Marcar visíveis'} (${visiveis})`, ajustar: `Ajustar ${marcadas || ''} ${marcadas === 1 ? 'data' : 'datas'}`.replace('  ', ' ') });

// ── DATAS EM LOTE (daMetricBulkEvaluation, :315-318) ─────────────────────────────────────────────────────────────
const ouroDe = (veiculacao: string) => somarDias(veiculacao, -PRAZO_DE_OURO_DIAS);
export function avaliarLote(pecas: Peca[], campo: R.Referencia, data: string) {
  let invalidas = 0, excecoes = 0, semMargem = 0;
  pecas.forEach((d) => { const prazo = campo === 'prazo' ? data : d.prazo_iso || '', veic = campo === 'veiculacao' ? data : d.veiculacao_iso || '';
    if (prazo && veic && prazo > veic) invalidas += 1; else if (!prazo || !veic) semMargem += 1; else if (prazo !== ouroDe(veic)) excecoes += 1; });
  return { invalidas, excecoes, semMargem, total: pecas.length };
}
const br = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—');
export function previaDoLote(pecas: Peca[], campo: R.Referencia, data: string): { texto: string; tom: '' | 'perigo' | 'alerta' | 'pronto' } {
  const n = pecas.length, dem = pl(n, 'demanda', 'demandas');
  if (!data) return { texto: `Selecione a nova ${campo === 'prazo' ? 'data de prazo' : 'data de veiculação'} para avaliar ${dem}.`, tom: '' };
  const a = avaliarLote(pecas, campo, data);
  if (a.invalidas) return { texto: `Não é possível aplicar: ${pl(a.invalidas, 'demanda ficaria', 'demandas ficariam')} com o prazo depois da veiculação.`, tom: 'perigo' };
  const partes = [`${dem} ${n === 1 ? 'receberá' : 'receberão'} ${campo === 'prazo' ? 'o novo prazo' : 'a nova veiculação'} em ${br(data)}.`];
  if (a.excecoes) partes.push(`${a.excecoes} ${a.excecoes === 1 ? 'ficará' : 'ficarão'} fora do padrão de ${PRAZO_DE_OURO_DIAS} dias; o alerta visual será exibido, sem bloquear o ajuste.`);
  if (a.semMargem) partes.push(`${a.semMargem} ainda não tem as duas datas para medir a margem.`);
  return { texto: partes.join(' '), tom: a.excecoes ? 'alerta' : 'pronto' };
}
export const selecaoDoLote = (pecas: Peca[]) => `${pecas.slice(0, 5).map((d) => d.nome).join(' · ')}${pecas.length > 5 ? ` · +${pl(pecas.length - 5, 'demanda', 'demandas')}` : ''}`;
export const corpoDoLote = (d: Peca, campo: R.Referencia, data: string) => ({ acao: campo, item: String(d.id), data });
export function notaDoLote(d: Peca, campo: R.Referencia, data: string): string {
  const antes = campo === 'prazo' ? d.prazo_iso : d.veiculacao_iso, prazo = campo === 'prazo' ? data : d.prazo_iso || '', veic = campo === 'veiculacao' ? data : d.veiculacao_iso || '';
  const regra = prazo && veic ? (prazo === ouroDe(veic) ? `Prazo de Ouro respeitado (${PRAZO_DE_OURO_DIAS} dias antes da veiculação).` : `Exceção ao Prazo de Ouro: ${Math.round((new Date(`${veic}T12:00:00`).getTime() - new Date(`${prazo}T12:00:00`).getTime()) / 86400000)} dias de antecedência.`) : 'Margem ainda não mensurável; falta uma das datas.';
  return `[Vybe OS · Planejamento em lote do DA]\n${campo === 'prazo' ? 'Prazo' : 'Veiculação'}: ${br(antes)} → ${br(data)}\n${regra}\nSelecionado no detalhamento do DA.`;
}
export const TEXTOS_DO_LOTE = { titulo: (n: number) => `Ajustar ${pl(n, 'demanda', 'demandas')}`, sub: 'Defina uma data única para a seleção. O painel valida prazo, veiculação e a margem do Prazo de Ouro antes do envio.',
  regra: `Ajustes fora da margem de ${PRAZO_DE_OURO_DIAS} dias são permitidos e ficam sinalizados, sem exigir justificativa.`, aplicar: (n: number) => `Aplicar em ${pl(n, 'demanda', 'demandas')}`, semData: 'Informe a nova data antes de aplicar a seleção.',
  barrado: 'A alteração deixaria algum prazo depois da veiculação. Ajuste as datas individualmente ou escolha outra data.', pergunta: (n: number, campo: R.Referencia, data: string) => `Aplicar ${campo === 'prazo' ? 'o prazo' : 'a veiculação'} ${br(data)} em ${pl(n, 'demanda', 'demandas')}?`,
  fim: (ok: number, falhas: number, campo: R.Referencia) => (falhas ? `${pl(ok, 'data aplicada', 'datas aplicadas')}; ${pl(falhas, 'demanda falhou', 'demandas falharam')}.` : `✓ ${ok} ${campo === 'prazo' ? (ok === 1 ? 'prazo atualizado' : 'prazos atualizados') : ok === 1 ? 'veiculação atualizada' : 'veiculações atualizadas'} em lote.`) };

// ── ATIVIDADE DA CÉLULA (daTodayProductionSnapshot, :440; "O time fez hoje", :529) ───────────────────────────────
export type Evento = { tsMs?: number; status?: string; previousStatus?: string; actorId?: string | number; actorName?: string };
export type TrocaDeDono = { tsMs?: number; previousOwnerIds?: (string | number)[] };
export type Historico = { statusEvents?: Record<string, Evento[]>; ownerEvents?: Record<string, TrocaDeDono[]> };
export const seteDias = (hoje: string) => Array.from({ length: 7 }, (_, i) => somarDias(hoje, i - 6));
export const fichaDoDia = (dia: string, hoje: string) => (dia === hoje ? 'Hoje' : `${R.diaDaSemana(dia)} ${dia.slice(8, 10)}`);
const diaLocal = (ms: number) => { const x = new Date(ms); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const PRONTO = ['Finalizado', 'Feito', 'Concluído', 'Concluido'], AVANCO = ['Em andamento', 'Pode Fazer', 'A Fazer'], ENCAMINHADO = ['Para aprovação', 'Para agendar', 'Agendado', 'Ag. Aprovação Cliente'];
// Quem tinha a peça naquele momento (daOwnerIdsAtMoment, :409): desfaz as trocas de dono feitas depois.
function donosNoMomento(d: Peca, ts: number, h: Historico): string[] {
  let ids = d.responsavel_ids.map(String);
  (h.ownerEvents?.[String(d.id)] || []).filter((t) => Number(t.tsMs || 0) > ts).sort((a, b) => Number(b.tsMs || 0) - Number(a.tsMs || 0)).forEach((t) => { if (Array.isArray(t.previousOwnerIds)) ids = t.previousOwnerIds.map(String); });
  return ids;
}
export type Movimento = { d: Peca; ts: number; status: string; autor: string; executor: R.Pessoa; eventos: Evento[] };
// O dia do evento é o do relógio de quem olha (o sistema atual usava UTC, e à noite a troca caía no dia seguinte).
// As solicitações do time entram (o sistema atual as deixava de fora, acidente 27).
export function atividade(pecas: Peca[], time: R.Pessoa[], h: Historico | null | undefined, dia: string, nomeDe: (id: string) => string = () => '') {
  const movimentos: Movimento[] = !h ? [] : pecas.map((d) => {
    const doDia = (h.statusEvents?.[String(d.id)] || []).filter((e) => diaLocal(Number(e.tsMs || 0)) === dia), eventos = [...new Map(doDia.map((e) => [`${e.tsMs}|${e.previousStatus}|${e.status}|${e.actorId}`, e])).values()];
    const com = eventos.map((e) => { const ts = Number(e.tsMs || 0), antes = donosNoMomento(d, ts, h); const executor = time.find((u) => antes.includes(u.id)) || time.find((u) => d.responsavel_ids.map(String).includes(u.id)) || time.find((u) => u.id === String(e.actorId || '')); return executor ? { e, executor } : null; })
      .filter((x): x is { e: Evento; executor: R.Pessoa } => Boolean(x)).sort((a, b) => Number(b.e.tsMs || 0) - Number(a.e.tsMs || 0));
    const ultimo = com[0]; if (!ultimo) return null;
    return { d, ts: Number(ultimo.e.tsMs || 0), status: ultimo.e.status || d.status, autor: autorDe(ultimo.e, nomeDe), executor: ultimo.executor, eventos: [...eventos].sort((a, b) => Number(a.tsMs || 0) - Number(b.tsMs || 0)) };
  }).filter((m): m is Movimento => Boolean(m)).sort((a, b) => b.ts - a.ts);
  const conta = (l: Movimento[], lista: string[]) => l.filter((m) => lista.includes(m.status)).length;
  const porPessoa = time.map((u) => { const l = movimentos.filter((m) => m.executor.id === u.id), f = conta(l, PRONTO), a = conta(l, AVANCO), en = conta(l, ENCAMINHADO);
    return { u, n: l.length, texto: f ? pl(f, 'finalizado', 'finalizados') : a ? pl(a, 'avanço', 'avanços') : en ? pl(en, 'encaminhamento', 'encaminhamentos') : pl(l.length, 'atualização', 'atualizações') }; }).filter((x) => x.n);
  return { dia, movimentos, porPessoa, numeros: [[conta(movimentos, PRONTO), 'finalizados'], [conta(movimentos, AVANCO), 'em avanço'], [conta(movimentos, ENCAMINHADO), 'encaminhados'], [movimentos.filter((m) => R.bloqueada({ status: m.status, origem: m.d.origem })).length, 'bloqueios']] as [number, string][],
    // "O time fez hoje": Entregas, Aprovadas e Ajustes (:529).
    tres: [[conta(movimentos, PRONTO), 'Entregas'], [movimentos.filter((m) => /aprovad/i.test(m.status)).length, 'Aprovadas'], [movimentos.filter((m) => /altera/i.test(m.status)).length, 'Ajustes']] as [number, string][] };
}
export const autorDe = (e: Evento, nomeDe: (id: string) => string) => e.actorName || nomeDe(String(e.actorId || '')) || 'Autor não informado';
export const textosDaAtividade = (dia: string, hoje: string) => ({ titulo: dia === hoje ? 'O time fez hoje' : 'O time fez neste dia', sub: dia === hoje ? 'Entregas da célula que avançaram hoje; cada etapa preserva quem atualizou o status.' : 'Entregas da célula que avançaram nesta data; cada etapa preserva quem atualizou o status.',
  vazio: 'Nenhuma mudança de status registrada pela célula nesta data.', semMovimento: dia === hoje ? ['Ainda não há movimentações hoje', 'Cada peça que avançar hoje entra aqui com a hora, quem fez e o status novo.'] : ['Não houve movimentações neste dia', 'As mudanças de status da célula nesta data aparecem aqui.'] });
export const horaDe = (ts: number) => { const x = new Date(ts); return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; };
// A trilha do dia: até 5 transições, "antes → depois" com quem fez e quando.
export const trilha = (m: Movimento, nomeDe: (id: string) => string) => m.eventos.slice(-5).map((e) => ({ texto: `${e.previousStatus || 'Etapa inicial'} → ${e.status || ''}`, quem: `${autorDe(e, nomeDe)} · ${R.diaMes(diaLocal(Number(e.tsMs || 0)))} ${horaDe(Number(e.tsMs || 0))}` }));
