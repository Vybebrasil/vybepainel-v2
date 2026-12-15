// RADAR DAS PEÇAS (o painel antigo da Direção de arte, "DA Controler"; inventário v3/inventario/direcao-de-arte.md §4
// a §6; contas de vybe-perfis.js:218-367 e :673-774). A janela, a data de referência, o risco, a escalada, a ordem de
// prioridade, a carga de cada pessoa, a mesa de comando, o mapa dos dias e a fila do dia. Módulo puro.
// O relógio do status usa `status_updated_at` (a lista do v3 não traz o contexto do status nem o `updated_at`).
import { daTacticalFormat } from './criacao.gerado.js';
import { PAPEL, TIME_DE_CRIACAO, limite, peso } from './criacao.ts';
import { EQUIPES } from './equipes.ts';
import { finalizada, somarDias, type Peca } from './fila.ts';
import { STATUS_DE_BLOQUEIO } from './mesa.ts';

export type Periodo = 'day' | 'week' | 'month';
export type Referencia = 'prazo' | 'veiculacao';
export type Pessoa = { id: string; nome: string };
export type Estado = { periodo: Periodo; n: number; ref: Referencia; pessoa: string; dia: string };
export const ESTADO_INICIAL: Estado = { periodo: 'week', n: 0, ref: 'prazo', pessoa: 'all', dia: '' };

const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const data = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
const paraIso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const diasEntre = (a: string, b: string) => Math.round((data(b).getTime() - data(a).getTime()) / 86400000);
export const diaMes = (i: string) => (i ? `${i.slice(8, 10)}/${i.slice(5, 7)}` : '');
export const diaDaSemana = (i: string) => DIA[data(i).getDay()];
export const diaCurto = (i: string) => `${diaDaSemana(i)} ${diaMes(i)}`;
export const primeiro = (nome: string) => String(nome || '').split(' ')[0];
const AGENDA = ['Para agendar', 'Agendado'];
// O status do fluxo (operationalFlowStatus, vybe-demandas.js:571): a solicitação tem nomes próprios para os mesmos estados.
const DA_SOLICITACAO: Record<string, string> = { 'Nova Demanda': 'A Fazer', 'Em execução': 'Em andamento', 'Em Execução': 'Em andamento', 'Feito': 'Finalizado', 'Aguardando Info.': 'Falta Info', 'Aguardando Aprovação': 'Para aprovação', 'Em aprovação': 'Para aprovação', 'Em Aprovação': 'Para aprovação', 'Para Aprovação': 'Para aprovação', 'Aguardando aprovação': 'Para aprovação' };
export const fluxoDe = (d: { status: string; origem?: string }) => { const st = String(d.status || '').trim(); return d.origem === 'solicitacao' ? DA_SOLICITACAO[st] || st : st; };

// A janela (daControllerPeriodRange, :237): dia, semana (segunda a domingo) ou mês, a n períodos de hoje.
export type Janela = { inicio: string; fim: string; rotulo: string; atual: boolean; dias: string[] };
export function janela(periodo: Periodo, n: number, hoje: string): Janela {
  let inicio = hoje, fim = hoje, rotulo = 'Hoje';
  if (periodo === 'day') { inicio = fim = somarDias(hoje, n); rotulo = n ? diaMes(inicio) : 'Hoje'; }
  else if (periodo === 'week') { const d = data(hoje).getDay(); inicio = somarDias(hoje, (d === 0 ? -6 : 1 - d) + n * 7); fim = somarDias(inicio, 6); rotulo = n ? `${diaMes(inicio)} a ${diaMes(fim)}` : 'Esta semana'; }
  else { const h = data(hoje), a = new Date(h.getFullYear(), h.getMonth() + n, 1); inicio = paraIso(a); fim = paraIso(new Date(a.getFullYear(), a.getMonth() + 1, 0)); rotulo = `${MES[a.getMonth()]} ${a.getFullYear()}`; }
  const lista: string[] = []; for (let i = inicio; i <= fim; i = somarDias(i, 1)) lista.push(i);
  return { inicio, fim, rotulo, atual: n === 0, dias: lista };
}
export const tituloDeAndar = (periodo: Periodo, passo: number) => `${passo < 0 ? 'Voltar' : 'Avançar'} ${periodo === 'month' ? 'um mês' : periodo === 'week' ? 'uma semana' : 'um dia'}`;
export const tituloDoHoje = (periodo: Periodo) => `Voltar para ${periodo === 'week' ? 'a semana' : periodo === 'month' ? 'o mês' : 'o dia'} de hoje`;

// O time e a fonte (:5-6, :220): peças abertas com alguém do design ou do audiovisual, solicitações incluídas.
export const timeDoRadar = (pessoas: Pessoa[]) => TIME_DE_CRIACAO.map((id) => pessoas.find((p) => String(p.id) === id)).filter((p): p is Pessoa => Boolean(p));
export const fonte = (pecas: Peca[]) => pecas.filter((d) => !finalizada(d) && d.responsavel_ids.some((r) => TIME_DE_CRIACAO.includes(String(r))));
export const daPessoa = (itens: Peca[], id: string) => (id === 'all' ? itens : itens.filter((d) => d.responsavel_ids.map(String).includes(id)));
export const dataRef = (d: Peca, ref: Referencia) => (ref === 'veiculacao' ? d.veiculacao_iso : d.prazo_iso) || '';
export const naJanela = (d: Peca, j: Janela, ref: Referencia) => { const x = dataRef(d, ref); return Boolean(x) && x >= j.inicio && x <= j.fim; };
export const disciplinaDe = (id: string) => ((EQUIPES.audiovisual as readonly string[]).includes(String(id)) ? 'Audiovisual' : 'Design');
export const papelDe = (id: string) => PAPEL[id] || 'Criação';
export const donoDe = (d: Peca, time: Pessoa[]) => time.find((u) => d.responsavel_ids.map(String).includes(u.id)) || null;
export const formatoDe = (d: Peca) => String(daTacticalFormat(d));

// Risco, bloqueio, relógio do status e escalada (:271-276).
export type Risco = { nivel: 'critical' | 'high' | 'attention'; rotulo: string } | null;
export function risco(d: Peca, ref: Referencia, hoje: string): Risco {
  const x = dataRef(d, ref); if (!x || AGENDA.includes(fluxoDe(d))) return null;
  return x < hoje ? { nivel: 'critical', rotulo: 'Atrasado' } : x === hoje ? { nivel: 'high', rotulo: 'Hoje' } : x === somarDias(hoje, 1) ? { nivel: 'attention', rotulo: 'Amanhã' } : null;
}
export const bloqueada = (d: { status: string; origem?: string }) => STATUS_DE_BLOQUEIO.includes(fluxoDe(d));
export function relogio(d: Peca, hoje: string): { dias: number | null; texto: string } {
  const t = d.status_updated_at ? new Date(d.status_updated_at) : null; if (!t || Number.isNaN(t.getTime())) return { dias: null, texto: 'Sem dado de movimento' };
  const n = Math.max(0, Math.floor((new Date(`${hoje}T12:00:00`).getTime() - t.getTime()) / 86400000));
  return { dias: n, texto: n === 0 ? 'Atualizado hoje' : `${pl(n, 'dia', 'dias')} no status` };
}
export function escalada(d: Peca, ref: Referencia, hoje: string) {
  const x = dataRef(d, ref), atraso = x && x < hoje ? Math.max(1, diasEntre(x, hoje)) : 0, noStatus = relogio(d, hoje).dias ?? 0;
  const parada = bloqueada(d) || ['Para aprovação', 'Ag. Aprovação Cliente'].includes(fluxoDe(d));
  const extrema = parada && (atraso >= 14 || noStatus >= 7), critica = parada && !extrema && (atraso >= 7 || noStatus >= 4);
  return { nivel: extrema ? 'extreme' as const : critica ? 'critical' as const : null, atraso, noStatus, rotulo: extrema ? 'EXTREMA URGÊNCIA' : critica ? 'ESCALAÇÃO CRÍTICA' : '' };
}

// A carga (daCapacitySignal, :217) e as contas de cada pessoa (daControllerPersonMetrics, :284).
export type EstadoDaCarga = 'saturada' | 'atenção' | 'estável';
export function capacidade(u: Pessoa, itens: Peca[]): { pontos: number; teto: number; estado: EstadoDaCarga } {
  const pontos = itens.reduce((s, d) => s + peso(d, u), 0), teto = limite(u);
  return { pontos, teto, estado: pontos >= teto ? 'saturada' : pontos >= Math.round(teto * 0.7) ? 'atenção' : 'estável' };
}
export function contasDaPessoa(u: Pessoa, itens: Peca[], j: Janela, ref: Referencia, hoje: string) {
  const dela = daPessoa(itens, u.id), periodo = dela.filter((d) => naJanela(d, j, ref));
  return { itens: dela, periodo, ativas: dela.filter((d) => fluxoDe(d) === 'Em andamento').length, atrasadas: dela.filter((d) => { const x = dataRef(d, ref); return Boolean(x) && x < hoje && !AGENDA.includes(fluxoDe(d)); }).length, bloqueadas: dela.filter(bloqueada).length, capacidade: capacidade(u, periodo) };
}
export type Contas = ReturnType<typeof contasDaPessoa>;
// O sinal do cartão (daTacticalCapacityCard, :390): o primeiro que valer.
export function sinalDaPessoa(c: Pick<Contas, 'atrasadas' | 'bloqueadas' | 'ativas'> & { capacidade: { estado: EstadoDaCarga } }): { texto: string; tom: 'perigo' | 'alerta' | 'pronto' | '' } {
  return c.atrasadas ? { texto: pl(c.atrasadas, 'atraso', 'atrasos'), tom: 'perigo' } : c.bloqueadas ? { texto: pl(c.bloqueadas, 'bloqueio', 'bloqueios'), tom: 'alerta' } : c.capacidade.estado === 'saturada' ? { texto: 'capacidade saturada', tom: 'perigo' }
    : c.capacidade.estado === 'atenção' ? { texto: 'capacidade em atenção', tom: 'alerta' } : c.ativas ? { texto: `${c.ativas} em execução`, tom: '' } : { texto: 'fila estável', tom: 'pronto' };
}
export const dicaDaPessoa = (nome: string, escolhida: boolean, pontos: number) => `Clique para ${escolhida ? 'limpar' : 'filtrar'} a visão por ${nome} · ${pontos} pontos de esforço no período`;

// A ordem de todas as listas (daTacticalPriorityContext, :353): a maior pontuação primeiro.
const PONTOS: Record<string, number> = { 'Falta D.A': 100, 'Alteração': 96, 'Para aprovação': 86, 'Ag. Interno': 82, 'Falta Info': 80, 'Ag. Info Cliente': 80, 'Aguardo': 76, 'Em andamento': 54, 'Pode Fazer': 42, 'A Fazer': 30, 'Para agendar': 8, 'Agendado': 4 };
const DE_DIRECAO = ['Falta D.A', 'Alteração', 'Para aprovação', 'Ag. Interno', 'Falta Info', 'Ag. Info Cliente', 'Aguardo'];
export function pontuacao(d: Peca, ref: Referencia, hoje: string, estadoDoDono: EstadoDaCarga | '' = ''): number {
  const r = risco(d, ref, hoje), e = escalada(d, ref, hoje), st = fluxoDe(d); let p = PONTOS[st] ?? 18;
  p += e.nivel === 'extreme' ? 260 : e.nivel === 'critical' ? 120 : 0;
  p += r?.nivel === 'critical' ? 42 : r?.nivel === 'high' ? 30 : r?.nivel === 'attention' ? 14 : 0;
  if (st === 'Em andamento' && r) p += 12;
  if (st === 'Pode Fazer' && (r?.nivel === 'high' || r?.nivel === 'attention')) p += 10;
  if (r || DE_DIRECAO.includes(st)) p += estadoDoDono === 'saturada' ? 14 : estadoDoDono === 'atenção' ? 6 : 0;
  return p;
}

// O dia em foco (daControllerInitialDay, :755): hoje se está na janela; senão a primeira data com peça de hoje em diante;
// senão a primeira com peça; senão o começo da janela.
export function diaEmFoco(guardado: string, j: Janela, datas: string[], hoje: string): string {
  if (guardado && guardado >= j.inicio && guardado <= j.fim) return guardado;
  return hoje >= j.inicio && hoje <= j.fim ? hoje : datas.find((x) => x >= hoje) || datas[0] || j.inicio;
}
// Os alertas de cada dia (daAlertasDoDia, :673): atrasada e bloqueada conta só como bloqueada.
export function alertasDoDia(l: Peca[], dia: string, hoje: string): { atrasadas: number; bloqueadas: number; texto: string; tom: 'perigo' | '' } {
  const b = l.filter(bloqueada).length, a = l.filter((d) => !bloqueada(d) && dia < hoje && !finalizada(d)).length;
  return { atrasadas: a, bloqueadas: b, texto: [a ? pl(a, 'atrasada', 'atrasadas') : '', b ? pl(b, 'bloqueada', 'bloqueadas') : ''].filter(Boolean).join(' · ') || (l.length ? 'sem alerta imediato' : ''), tom: a || b ? 'perigo' : '' };
}

// A tela inteira (renderDaControllerTactical, :760).
export function montarRadar(pecas: Peca[], pessoas: Pessoa[], e: Estado, hoje: string) {
  const time = timeDoRadar(pessoas), todas = fonte(pecas), j = janela(e.periodo, e.n, hoje), escopo = daPessoa(todas, e.pessoa);
  const contas = new Map(time.map((u) => [u.id, contasDaPessoa(u, todas, j, e.ref, hoje)]));
  const pts = (d: Peca) => pontuacao(d, e.ref, hoje, contas.get(donoDe(d, time)?.id || '')?.capacidade.estado || '');
  const ordenar = (l: Peca[]) => [...l].sort((a, b) => pts(b) - pts(a));
  const noPeriodo = escopo.filter((d) => naJanela(d, j, e.ref)), datas = [...new Set(noPeriodo.map((d) => dataRef(d, e.ref)))].sort();
  const dia = diaEmFoco(e.dia, j, datas, hoje), doDia = noPeriodo.filter((d) => dataRef(d, e.ref) === dia);
  const cabeca = e.periodo !== 'month' ? doDia : noPeriodo;
  // O passivo antigo: antes da janela e (bloqueada ou atrasada), sem a peça principal, no máximo 5 (:766-771).
  const antigo = escopo.filter((d) => { const x = dataRef(d, e.ref); return Boolean(x) && x < j.inicio && (bloqueada(d) || risco(d, e.ref, hoje)?.nivel === 'critical'); });
  const extremas = escopo.filter((d) => escalada(d, e.ref, hoje).nivel === 'extreme'), trabalho = (e.periodo === 'month' ? noPeriodo : doDia).filter((d) => !AGENDA.includes(fluxoDe(d)));
  const principal = ordenar(extremas.length ? extremas : trabalho.length ? trabalho : antigo)[0] || null;
  const passivo = antigo.filter((d) => d.id !== principal?.id).slice(0, 5).length;
  // A mesa de comando (:721-746): sempre todas as peças do time, sem a pessoa nem a janela.
  const base = ordenar(todas), EM_APROVACAO = ['Para aprovação', 'Ag. Aprovação Cliente', 'Ag. Interno'];
  const comando = [
    { chave: 'publicar', titulo: 'Publicar hoje', rotulo: 'veiculações a garantir', texto: 'Confirme material e agendamento antes do horário de publicação.', vazio: 'Nenhuma veiculação ativa na data de hoje.', itens: base.filter((d) => d.veiculacao_iso === hoje) },
    { chave: 'produzir', titulo: 'Produzir hoje', rotulo: 'demandas de criação', texto: 'Prazo de hoje que ainda exige execução da célula criativa.', vazio: 'Nenhuma produção pendente com prazo para hoje.', itens: base.filter((d) => d.prazo_iso === hoje && ![...AGENDA, ...EM_APROVACAO].includes(fluxoDe(d))) },
    { chave: 'aprovar', titulo: 'Aprovar agora', rotulo: 'decisões pendentes', texto: 'Abra prévia, decida e libere a próxima etapa.', vazio: 'Nenhuma aprovação ativa para a célula.', itens: base.filter((d) => EM_APROVACAO.includes(fluxoDe(d))) },
    { chave: 'risco', titulo: 'Risco e atraso', rotulo: 'itens a destravar', texto: 'Atrasos e bloqueios que podem quebrar a sequência.', vazio: 'Nenhum atraso ou bloqueio ativo.', itens: base.filter((d) => risco(d, e.ref, hoje)?.nivel === 'critical' || bloqueada(d)) },
  ];
  // O mapa (daWeekAgendaHtml, :684): um dia por botão, com as peças da pessoa fora de "Para agendar" e "Agendado".
  const mapa = j.dias.map((x) => { const l = escopo.filter((d) => dataRef(d, e.ref) === x && !AGENDA.includes(fluxoDe(d))); const donos = [...new Map(l.map((d) => donoDe(d, time)).filter((u): u is Pessoa => Boolean(u)).map((u) => [u.id, u])).values()];
    return { dia: x, itens: l, donos: donos.slice(0, 4), mais: Math.max(0, donos.length - 4), alerta: alertasDoDia(l, x, hoje), ativo: x === dia, hoje: x === hoje }; });
  return { time, todas, escopo, j, contas, dia, doDia: ordenar(doDia), cabeca, noPeriodo, datas, atrasos: noPeriodo.filter((d) => risco(d, e.ref, hoje)?.nivel === 'critical').length, passivo, comando, mapa, escolhida: e.pessoa === 'all' ? null : time.find((u) => u.id === e.pessoa) || null };
}
export type Quadro = ReturnType<typeof montarRadar>;

// Os textos da tela.
export const entregas = (n: number) => pl(n, 'entrega', 'entregas');
export function numerosDaCabeca(R: Quadro, e: Estado): { n: number; rotulo: string; tom: '' | 'perigo' | 'alerta' }[] {
  const n = R.cabeca.length, onde = e.periodo === 'month' ? 'ESTE MÊS' : diaCurto(R.dia);
  return [{ n, rotulo: `${n === 1 ? 'entrega' : 'entregas'} · ${onde}`, tom: '' }, { n: R.atrasos, rotulo: e.periodo === 'day' ? 'atrasos hoje' : e.periodo === 'week' ? 'atrasos na semana' : 'atrasos no mês', tom: 'perigo' }, { n: R.passivo, rotulo: 'passivo antigo', tom: 'alerta' }];
}
export const TITULO_DO_MAPA: Record<Periodo, string> = { week: 'Régua de entregas da semana', month: 'Mapa de entregas do mês', day: 'Dia de entrega' };
export const dicaDoMapa = (R: Quadro, e: Estado) => `${e.periodo === 'month' ? 'O mês inteiro está visível. ' : ''}Escolha um dia para abrir a fila de trabalho. Dia ativo: ${diaCurto(R.dia)}`;
export const cabecaDaFila = (R: Quadro) => ({ titulo: `Fila do dia · ${diaCurto(R.dia)}`, sub: `${entregas(R.doDia.length)} para conduzir` });
export const VAZIO_DA_FILA = 'Nenhuma entrega criativa ativa neste dia.';
export const COMANDO = { titulo: 'Mesa de comando · Hoje', sub: 'Uma ordem única de decisão para a Direção de Arte.', ordem: ['veicular', 'produzir', 'aprovar', 'destravar risco'], vazio: 'Nada para decidir hoje: sem peça para publicar, produzir, aprovar ou destravar.' };
export const CARGA = { titulo: 'Quem está carregando o quê', sub: 'Escolha quem precisa de direção.' };
// O Prazo de Ouro no botão de data da fila (daBotaoDeDataHtml, :546): menos de 7 dias entre prazo e veiculação.
export function botaoDeData(d: Peca, ref: Referencia) {
  const x = dataRef(d, ref), folga = d.prazo_iso && d.veiculacao_iso ? diasEntre(d.prazo_iso, d.veiculacao_iso) : null, ouro = folga !== null && folga < 7;
  return { texto: x ? `${ref === 'veiculacao' ? 'Veiculação' : 'Prazo'} ${diaMes(x)}` : 'Sem data', ouro, dica: folga === null ? 'Editar prazo e veiculação' : ouro ? `Menos de 7 dias entre prazo e veiculação (Prazo de Ouro): ${pl(folga, 'dia', 'dias')}. Clique para editar as datas.` : `Editar prazo e veiculação · ${folga} dias entre as duas` };
}
// A fila do comando (openDaDailyCommand, :745): três números e as linhas.
export function filaDoComando(itens: Peca[], hoje: string) {
  const refs = new Set(itens.map((d) => d.veiculacao_iso || d.prazo_iso || '')), mesma = refs.size === 1 && itens[0]?.veiculacao_iso ? ` · Veiculação ${diaMes(itens[0].veiculacao_iso)}` : '';
  return { cabeca: `Comando do dia · Direção de arte${mesma}`, variaData: !mesma, numeros: [['Na fila', itens.length], ['Atrasadas', itens.filter((d) => d.prazo_iso && d.prazo_iso < hoje).length], ['Prontas', itens.filter((d) => /para agendar|agendado|finalizado|aprovado/i.test(d.status)).length]] as [string, number][] };
}
export const dataDaLinha = (d: Peca) => (d.veiculacao_iso ? `Veiculação ${diaMes(d.veiculacao_iso)}` : d.prazo_iso ? `Prazo ${diaMes(d.prazo_iso)}` : 'Sem data');
export const VAZIO_DO_COMANDO = ['Nenhuma demanda nesta fila', 'Quando uma peça precisar entrar aqui hoje, ela aparece com o que falta.'];
