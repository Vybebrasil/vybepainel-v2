// GESTÃO › PERFORMANCE (rota `performance`; inventário v3/inventario/gestao-visao-diario-performance.md §19 e §20): a
// operação inteira num período: quanto saiu, no prazo ou não, quanto tempo leva e onde trava. As contas são as do motor
// do sistema atual (VybePerformance.calcular, que usa a situação oficial de cada peça); aqui fica só o que a tela
// mostra. Acidentes corrigidos (GP-n do inventário) estão marcados no ponto.
import './dono.ts';
import '../../../vybe-mundo-performance.js';
import { pl } from './clientes.ts';
import type { Peca } from './fila.ts';

type Ids = { entregues: string[]; abertas: string[]; atrasadas: string[] };
type Grupo = { nome?: string; entregues: number; noPrazo: number; atrasadasEnt: number; noPrazoPct: number | null; tempoMediano: number | null; abertas: number; atrasadas: number; paradas: number; alteracao: number; ids: Ids };
type Etapa = { status: string; cor?: string; qtd: number; atrasadas: number; idadeMediana: number | null; ids: string[]; idsAtrasadas: string[]; atrasadasPorCliente: { cliente: string; qtd: number; dias: number }[] };
type Processos = Record<'semBriefing' | 'semResponsavel' | 'captacaoAgendar' | 'esquecidas' | 'pausadas' | 'semData' | 'solicitacoesAbertas' | 'solicitacoesVencidas', string[]>;
export type Perf = { hoje: string; dias: number; corte: string; total: Grupo; etapas: Etapa[]; grupos: Grupo[]; pessoas: Grupo[]; formatos: Grupo[]; clientes: Grupo[]; semanas: { inicio: string; entregues: number; noPrazo: number; atrasadas: number; criadas: number }[]; processos: Processos };
const Motor = (globalThis as unknown as { VybePerformance: { calcular: (o: object) => Perf | null } }).VybePerformance;

export const PERIODOS = [[7, '7 dias'], [30, '30 dias'], [90, '3 meses'], [180, '6 meses']] as const;
export const diasValidos = (d: unknown) => (PERIODOS.some(([x]) => x === Number(d)) ? Number(d) : 30);
export const nomeDoPeriodo = (dias: number) => PERIODOS.find(([d]) => d === dias)?.[1] || `${dias} dias`;
export const CHAVE_DOS_DIAS = 'vybe.performance.dias';
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`, dd = (v: number | null) => (v == null ? '—' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} d`), pc = (v: number | null) => (v == null ? '—' : `${v}%`);
export function calcular(pecas: Peca[], pessoas: { id: string; nome: string }[], hoje: string, dias: number): Perf | null {
  const prod = pecas.filter((p) => p.origem !== 'solicitacao').map((d) => ({ ...d, responsavel: d.responsaveis.join(', ') })), sol = pecas.filter((p) => p.origem === 'solicitacao');
  return Motor.calcular({ demandas: prod, solicitacoes: sol, pessoas: Object.fromEntries(pessoas.map((p) => [String(p.id), p.nome])), hoje, dias }); }
// GP-14: a hora é a da conta (antes era a do desenho).
export const frase = (P: Perf, agora: Date) => `a operação inteira · últimos ${nomeDoPeriodo(P.dias)} · conta das ${agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
// GP-9: a ajuda não promete mais que todo número abre lista.
export const AJUDA = ['Atrasada é a peça aberta com a data do cliente vencida (a veiculação; sem ela, o prazo). Pausada e esquecida não contam.', 'Entregue é a peça no status final; o dia da entrega é o da última troca de status.', 'No prazo é a entregue até a data do cliente. O tempo vai do cadastro à entrega (mediana); peça sem data de cadastro fica fora dessa conta.', 'Peça de duas pessoas conta para as duas. Os números sublinhados abrem as peças por trás deles.'];

export type Numero = { id: string; rotulo: string; valor: string; de?: string; sub: string; tom: string; lista?: string };
export function numeros(P: Perf): Numero[] { const T = P.total, s = P.processos.semResponsavel.length;
  return [{ id: 'ab', rotulo: 'Abertas', valor: String(T.abertas), sub: T.paradas ? `${pl(T.paradas, 'parada', 'paradas')} há 3 dias ou mais` : 'nenhuma parada há 3 dias ou mais', tom: '', lista: T.abertas ? 'total|abertas' : undefined },
    { id: 'at', rotulo: 'Atrasadas', valor: String(T.atrasadas), sub: T.abertas ? `${Math.round((T.atrasadas / T.abertas) * 100)}% da fila` : 'fila vazia', tom: T.atrasadas ? 'perigo' : '', lista: T.atrasadas ? 'total|atrasadas' : undefined },
    { id: 'al', rotulo: 'Em alteração', valor: String(T.alteracao), sub: 'retrabalho na fila', tom: T.alteracao ? 'alerta' : '' },
    { id: 'sr', rotulo: 'Sem responsável', valor: String(s), de: `/${T.abertas}`, sub: !T.abertas ? 'fila vazia' : s ? (s === 1 ? 'ninguém vai fazer esta' : 'ninguém vai fazer estas') : 'todas com dono', tom: s ? 'perigo' : '', lista: s ? 'proc|semResponsavel' : undefined }]; }

// ---------- onde a fila está ----------
export function etapas(P: Perf, todas: boolean, escolhida: string) { const E = P.etapas, vis = todas ? E : E.slice(0, 5), teto = Math.max(1, ...E.map((e) => e.qtd)), resto = E.slice(5), comAtraso = E.filter((e) => e.atrasadas), sel = comAtraso.find((e) => e.status === escolhida) || comAtraso[0] || null;
  return { linhas: vis.map((e) => ({ status: e.status, cor: e.cor || '', qtd: e.qtd, barra: Math.max(2, (e.qtd / teto) * 100), atrasadas: e.atrasadas, atrasoTexto: e.atrasadas ? pl(e.atrasadas, 'atrasada', 'atrasadas') : 'em dia', escolhida: sel?.status === e.status })),
    mais: resto.length ? (todas ? 'mostrar só as 5 maiores' : `mais ${pl(resto.length, 'etapa', 'etapas')}, com ${pl(resto.reduce((t, e) => t + e.qtd, 0), 'peça', 'peças')}`) : '',
    pe: sel ? { titulo: `Em ${sel.status}, por cliente${sel.idadeMediana != null ? ` · há ${dd(sel.idadeMediana)}` : ''}`, clientes: sel.atrasadasPorCliente.slice(0, 3).map((c, i) => ({ cliente: c.cliente, texto: `${c.qtd}${i === 0 ? `, a mais antiga há ${pl(c.dias, 'dia', 'dias')}` : ''}` })), mais: sel.atrasadasPorCliente.length > 3 ? `e mais ${sel.atrasadasPorCliente.length - 3}` : '', botao: sel.atrasadas === 1 ? 'abrir a atrasada' : `abrir as ${sel.atrasadas}`, lista: `etapaAtr|${sel.status}` } : null,
    vazio: E.length ? (comAtraso.length ? '' : 'Nenhuma etapa com peça atrasada.') : 'Nenhuma peça aberta. As etapas aparecem aqui quando houver peça na fila.' }; }

// ---------- pede ação ----------
export type Trava = { chave: string; n: number; titulo: string; apoio: string; tom: string; botao: string; lista: string };
const TRAVAS: [keyof Processos, string, string, string, string][] = [['semResponsavel', 'Sem responsável', 'ninguém vai fazer', 'perigo', 'sem responsável'], ['solicitacoesVencidas', 'Solicitações vencidas', 'a conclusão planejada já passou', 'perigo', 'solicitações vencidas'], ['semBriefing', 'Sem briefing', 'peças abertas sem o briefing preenchido', 'alerta', 'sem briefing'],
  ['captacaoAgendar', 'Captação a agendar', 'esperando a produção marcar', 'alerta', 'captações a agendar'], ['semData', 'Sem data', 'nem veiculação nem prazo', 'alerta', 'sem data'], ['esquecidas', 'Esquecidas', 'data vencida há 30 dias ou mais: limpar', 'alerta', 'esquecidas']];
// GP-8: o que é só para saber (solicitações abertas e pausadas) sai de "Pede ação" e fica numa linha própria.
// GP-7: etapa de aprovação com atraso não diz mais "esperando o cliente" (pegava a aprovação interna).
export function pedeAcao(P: Perf) { const T = P.total, com = P.etapas.filter((e) => e.atrasadas).sort((a, b) => b.atrasadas - a.atrasadas), ordem = { perigo: 0, alerta: 1 } as Record<string, number>;
  const l: Trava[] = TRAVAS.map(([k, titulo, apoio, tom]) => ({ chave: k, n: P.processos[k].length, titulo, apoio, tom, botao: 'Ver quais', lista: `proc|${k}` }));
  l.push({ chave: 'atrasadas', n: T.atrasadas, titulo: 'Atrasadas', apoio: com.slice(0, 2).map((e) => `${e.atrasadas} em ${e.status}`).join(', '), tom: 'perigo', botao: T.atrasadas === 1 ? 'Abrir a atrasada' : `Abrir as ${T.atrasadas}`, lista: 'total|atrasadas' });
  for (const e of P.etapas.filter((x) => /aprova/i.test(x.status) && x.atrasadas)) l.push({ chave: `apr:${e.status}`, n: e.atrasadas, titulo: `${e.status}: ${e.atrasadas === 1 ? 'vencida' : 'vencidas'}`, apoio: 'passaram da data esperando aprovação (já contadas em Atrasadas)', tom: 'alerta', botao: 'Ver quais', lista: `etapaAtr|${e.status}` });
  const zer = l.filter((x) => !x.n && !x.chave.startsWith('apr:')), nomeCurto = (x: Trava) => TRAVAS.find(([k]) => k === x.chave)?.[4] || 'atrasadas';
  return { linhas: l.filter((x) => x.n).sort((a, b) => ordem[a.tom] - ordem[b.tom] || b.n - a.n), zerados: zer.length ? `Zerados: ${zer.map(nomeCurto).join(', ')}.` : '', vazio: 'Nada travando a fila agora. O que trava antes de produzir aparece aqui, o mais grave primeiro.',
    saber: [{ n: P.processos.solicitacoesAbertas.length, titulo: 'Solicitações abertas', apoio: 'quadro de demandas', lista: 'proc|solicitacoesAbertas' }, { n: P.processos.pausadas.length, titulo: 'Pausadas', apoio: 'Segurar Post: não atrasam', lista: 'proc|pausadas' }].filter((x) => x.n) }; }

// ---------- entregas por semana ----------
// GP-1: a linha "entregues" soma todas as entregas da semana, como o número do pé (antes ficavam de fora as sem data).
// GP-2 e GP-3: os vazios dizem o que aparece de fato, e em 7 dias o texto manda ver um período maior.
export function entregas(P: Perf) { const S = P.semanas, T = P.total, outro = P.dias <= 30 ? 90 : P.dias === 90 ? 180 : 30;
  return { trocar: { dias: outro, texto: `ver ${nomeDoPeriodo(outro)}` }, grafico: S.length >= 2 && T.entregues ? { rotulos: S.map((s) => dm(s.inicio)), series: [{ nome: 'Entregues', valores: S.map((s) => s.entregues), cor: '2' }, { nome: 'Cadastradas', valores: S.map((s) => s.criadas), cor: 'resto', tracejada: true }] } : null,
    vazio: !T.entregues ? `Nenhuma entrega registrada em ${nomeDoPeriodo(P.dias)}. Com entregas, aparece aqui o gráfico de entregues e cadastradas por semana.` : S.length < 2 ? `Em ${nomeDoPeriodo(P.dias)} não há semanas para comparar. O gráfico aparece a partir de 30 dias.` : '',
    // GP-4: as cadastradas contam a semana inteira; as entregues, só a partir do começo do período.
    nota: S.length >= 2 && T.entregues ? `Na primeira semana, as cadastradas contam a semana inteira e as entregues só a partir de ${dm(P.corte)}.` : '',
    pe: [{ rotulo: pl(T.entregues, 'entregue', 'entregues'), lista: T.entregues ? 'total|entregues' : '' }, { rotulo: T.noPrazoPct == null ? 'no prazo: sem dado' : `${T.noPrazoPct}% no prazo`, lista: '' }, { rotulo: T.tempoMediano == null ? 'tempo até a entrega: sem dado' : `${dd(T.tempoMediano)} até a entrega`, lista: '' }] }; }

// ---------- o cartão do Heitor ----------
// GP-5: "peças em {status}" (a etapa que mais pesa), não "paradas". GP-6: o botão diz o que faz: abre a lista.
export function heitor(P: Perf) { const T = P.total, sem = P.processos.semResponsavel.length, e = P.etapas[0];
  if (!T.abertas || !e) return { rotulo: 'Heitor · onde trava', numero: '', frase: 'Nenhuma peça aberta agora', apoio: 'Quando houver fila, o Heitor mostra aqui onde ela trava.', botao: '', lista: '' };
  if (sem * 2 >= T.abertas) { const venc = P.processos.semResponsavel.filter((id) => T.ids.atrasadas.includes(id)).length; return { rotulo: 'Heitor · distribuição', numero: String(sem), frase: sem === 1 ? 'peça sem responsável' : 'peças sem responsável', apoio: `O gargalo é a distribuição, não a etapa.${venc ? ` ${venc === 1 ? '1 já passou' : `${venc} já passaram`} da data.` : ''}`, botao: sem === 1 ? 'Ver a peça sem dono' : `Ver as ${sem} sem dono`, lista: 'proc|semResponsavel' }; }
  return { rotulo: 'Heitor · onde trava', numero: String(e.qtd), frase: `${e.qtd === 1 ? 'peça' : 'peças'} em ${e.status}`, apoio: `É a etapa que mais pesa na fila (quantidade e tempo parada).${e.atrasadas ? ` ${e.atrasadas === 1 ? '1 delas já está atrasada' : `${e.atrasadas} delas já estão atrasadas`}.` : ''}`, botao: sem ? (sem === 1 ? 'Ver a peça sem dono' : `Ver as ${sem} sem dono`) : e.atrasadas ? (e.atrasadas === 1 ? 'Abrir a atrasada' : `Abrir as ${e.atrasadas}`) : `Abrir as ${e.qtd}`, lista: sem ? 'proc|semResponsavel' : e.atrasadas ? `etapaAtr|${e.status}` : `etapa|${e.status}` }; }
export const LEITURAS = [{ nome: 'Agência', sub: 'os quatro setores', vista: 'agencia' }, { nome: 'Agora', sub: 'o dia de hoje', vista: 'agora' }, { nome: 'Semana', sub: 'previstas e prontas', vista: 'semana' }, { nome: 'Clientes e carteiras', sub: 'saúde da produção', vista: 'clientes' }, { nome: 'Time e bots', sub: 'carga e agentes', vista: 'time' }, { nome: 'Histórico e projeção', sub: '12 semanas', vista: 'historico' }];

// ---------- a vista Tabelas ----------
const linhaDaTabela = (tipo: string) => (g: Grupo) => ({ nome: g.nome || '—', entregues: g.entregues, noPrazo: pc(g.noPrazoPct), tempo: dd(g.tempoMediano), abertas: g.abertas, atrasadas: g.atrasadas, paradas: g.paradas, alteracao: g.alteracao, chave: `${tipo}|${g.nome || ''}` });
export function tabelas(P: Perf) { const T = P.total, S = P.semanas, teto = (l: Grupo[], f: (g: Grupo) => number) => Math.max(1, ...l.map(f));
  return { numeros: [{ id: 'e', rotulo: 'Entregues', valor: String(T.entregues), sub: `nos últimos ${P.dias} dias`, tom: '' }, { id: 'p', rotulo: 'No prazo do cliente', valor: pc(T.noPrazoPct), sub: `${T.noPrazo} no prazo · ${T.atrasadasEnt} depois da data`, tom: T.noPrazoPct != null && T.noPrazoPct < 80 ? 'alerta' : '' }, { id: 't', rotulo: 'Tempo de entrega', valor: dd(T.tempoMediano), sub: 'mediana do cadastro à entrega', tom: '' }] as Numero[],
    semanas: S.length ? { rotulos: S.map((s) => dm(s.inicio)), series: [{ nome: 'No prazo', valores: S.map((s) => s.noPrazo), cor: '2' }, { nome: 'Depois da data', valores: S.map((s) => s.atrasadas), cor: '5' }, { nome: 'Cadastradas', valores: S.map((s) => s.criadas), cor: 'resto' }] } : null,
    departamentos: P.grupos.slice(0, 8).map((g) => ({ nome: g.nome || '—', valor: `${g.entregues} entregues · ${g.abertas} abertas`, sub: g.atrasadas ? pl(g.atrasadas, 'atrasada', 'atrasadas') : '', pct: Math.max(2, (Math.max(g.entregues, g.abertas) / teto(P.grupos.slice(0, 8), (x) => Math.max(x.entregues, x.abertas))) * 100), tom: g.atrasadas ? 'perigo' : '' })),
    formatos: P.formatos.filter((g) => g.entregues).slice(0, 8).map((g) => ({ nome: g.nome || '—', valor: `${g.entregues} · ${dd(g.tempoMediano)}`, sub: `${pl(g.abertas, 'aberta', 'abertas')} · no prazo ${pc(g.noPrazoPct)}`, pct: Math.max(2, (g.entregues / teto(P.formatos, (x) => x.entregues)) * 100), tom: '' })),
    tabelas: [{ titulo: 'Departamentos', coluna: 'Departamento', linhas: P.grupos.map(linhaDaTabela('grupos')) }, { titulo: 'Operacionais', coluna: 'Pessoa', linhas: P.pessoas.map(linhaDaTabela('pessoas')) }, { titulo: 'Clientes', coluna: 'Cliente', linhas: P.clientes.map(linhaDaTabela('clientes')) }] }; }

// ---------- a lista por trás do número ----------
const NOME_DA_TRAVA: Record<string, string> = { ...Object.fromEntries(TRAVAS.map(([k, t]) => [k, t])), solicitacoesAbertas: 'Solicitações abertas', pausadas: 'Pausadas' };
const QUAL: Record<string, string> = { entregues: 'Entregues', abertas: 'Abertas', atrasadas: 'Atrasadas' };
export function lista(chave: string, P: Perf, pecas: Peca[]): { titulo: string; apoio: string; itens: Peca[] } | null { const [tipo, a, b] = chave.split('|'), porId = new Map(pecas.map((p) => [String(p.id), p])), de = (ids?: string[]) => (ids || []).map((id) => porId.get(String(id))).filter((p): p is Peca => Boolean(p)), periodo = `últimos ${nomeDoPeriodo(P.dias)}`;
  if (tipo === 'total' && QUAL[a]) return { titulo: QUAL[a], apoio: a === 'entregues' ? periodo : 'na fila agora', itens: de(P.total.ids[a as keyof Ids]) };
  if (tipo === 'proc' && NOME_DA_TRAVA[a]) return { titulo: NOME_DA_TRAVA[a], apoio: 'na fila agora', itens: de(P.processos[a as keyof Processos]) };
  if (tipo === 'etapa' || tipo === 'etapaAtr') { const e = P.etapas.find((x) => x.status === a); return e ? { titulo: tipo === 'etapa' ? e.status : `${e.status}: atrasadas`, apoio: e.idadeMediana != null ? `há ${dd(e.idadeMediana)} na etapa (mediana)` : '', itens: de(tipo === 'etapa' ? e.ids : e.idsAtrasadas) } : null; }
  if ((tipo === 'grupos' || tipo === 'pessoas' || tipo === 'clientes') && QUAL[b]) { const g = P[tipo].find((x) => (x.nome || '') === a); return g ? { titulo: `${a}: ${QUAL[b].toLowerCase()}`, apoio: b === 'entregues' ? periodo : 'na fila agora', itens: de(g.ids[b as keyof Ids]) } : null; }
  return null; }
