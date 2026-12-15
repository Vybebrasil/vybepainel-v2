// PAINEL DE TRABALHO, a janela da FILA: "Requer ação" (o que pede ação na semana, por motivo, na ordem de urgência) e
// "Vence hoje" (o que venceu ou vence hoje, por pessoa). Inventário painel-de-trabalho.md §1.10 e §3.8
// (getActionItems, acaoMotivoDoItem, opsTodayItems, filaV2Dados e filaV2Sugestoes, vybe-gestor.js).
// Módulo puro; tests/v3-fila-do-painel.test.mjs cobra cada regra.
import type { Peca } from './fila.ts';
import { somarDias } from './fila.ts';
import { naCarteira } from './demandas.ts';
import { dataDoCartao, semDono, type Filtros, type ModoDeData } from './painel.ts';

const pl = (q: number, um: string, varios: string) => (q === 1 ? um : varios);
export type ComRisco = Peca & { operational_risk?: { level?: string; score?: number; reason?: string } };

// REQUER AÇÃO: as peças da semana (conteúdo, na carteira) com status que pede ação ou com risco apontado.
// Sem filtro de pessoa, como no sistema atual.
export const STATUS_QUE_PEDEM_ACAO = ['A Fazer', 'Falta D.A', 'Falta Info', 'Alteração', 'Aguardo', 'Pode Fazer', 'Em andamento', 'Para aprovação', 'Ag. Aprovação Cliente', 'Ag. Info Cliente', 'Ag. Interno'];
const comRiscoApontado = (d: ComRisco) => ['critical', 'high', 'attention'].includes(d.operational_risk?.level || '');
export const pedeAcao = (d: ComRisco) => STATUS_QUE_PEDEM_ACAO.includes(d.status) || comRiscoApontado(d);
export function requerAcao(pecas: ComRisco[], dias: string[], f: Pick<Filtros, 'carteira' | 'modo'>, carteiraDe: (c: string) => string): ComRisco[] {
  const na = new Set(dias);
  return pecas.filter((d) => d.origem === 'conteudo' && na.has(dataDoCartao(d, f.modo)) && naCarteira(d, f.carteira, carteiraDe) && pedeAcao(d));
}
// O motivo de cada uma, o primeiro que casar (acaoMotivoDoItem, :1665).
export const MOTIVOS = [['vencido', 'Prazo vencido', 'Prazo vencido'], ['hoje', 'Vence hoje', 'Vence hoje'], ['alteracao', 'Alteração pedida', 'Alteração'], ['info', 'Falta informação', 'Falta info'],
  ['aprovacao', 'Aguardando aprovação', 'Aprovação'], ['semdono', 'Sem responsável', 'Sem responsável'], ['andando', 'Em execução', 'Em execução']] as const;
export type Motivo = (typeof MOTIVOS)[number][0];
const STATUS_INFO = ['Falta Info', 'Falta D.A', 'Aguardo', 'Ag. Info Cliente', 'Ag. Interno', 'Aguardo Redação'], STATUS_APROVACAO = ['Para aprovação', 'Ag. Aprovação Cliente', 'Em aprovação'];
export function motivoDe(d: ComRisco, modo: ModoDeData, hoje: string): Motivo {
  const data = dataDoCartao(d, modo);
  if (d.operational_risk?.level === 'critical' || (data && data < hoje)) return 'vencido';
  if (data && data === hoje) return 'hoje';
  if (d.status === 'Alteração') return 'alteracao';
  if (STATUS_INFO.includes(d.status)) return 'info';
  if (STATUS_APROVACAO.includes(d.status)) return 'aprovacao';
  if (!d.responsavel_ids.length) return 'semdono';
  return 'andando';
}

// VENCE HOJE: peças abertas (fora Finalizado, Feito, Para agendar e Agendado), na carteira e das pessoas escolhidas, com
// a data até hoje. Ordem: data, nota de risco, nome.
// DIFERENÇA ASSUMIDA: o sistema atual olhava só o mês de referência (no dia 1 as vencidas de ontem sumiam). O v3 olha
// os últimos 31 dias.
export const JANELA_DAS_VENCIDAS = 31;
export const aberta = (d: Pick<Peca, 'status'>) => !['Finalizado', 'Feito', 'Para agendar', 'Agendado'].includes(d.status);
export function venceHoje(pecas: ComRisco[], f: Pick<Filtros, 'carteira' | 'modo' | 'pessoas'>, carteiraDe: (c: string) => string, hoje: string): ComRisco[] {
  const desde = somarDias(hoje, -JANELA_DAS_VENCIDAS);
  return pecas.filter((d) => { const data = dataDoCartao(d, f.modo); return d.origem === 'conteudo' && aberta(d) && Boolean(data) && data <= hoje && data >= desde && naCarteira(d, f.carteira, carteiraDe) && (!f.pessoas.length || d.responsavel_ids.some((p) => f.pessoas.includes(p))); })
    .map((d, i) => [d, i] as const).sort(([a, ia], [b, ib]) => dataDoCartao(a, f.modo).localeCompare(dataDoCartao(b, f.modo)) || Number(a.operational_risk?.score ?? 99) - Number(b.operational_risk?.score ?? 99) || a.nome.localeCompare(b.nome) || ia - ib).map(([d]) => d);
}

// Quanto falta para a data, em palavras (filaV2Quando, :1882).
export function quando(iso: string, hoje: string, modo: ModoDeData): { texto: string; tom: '' | 'perigo' } {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso || '')) return { texto: 'sem data', tom: '' };
  const dias = Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(hoje.slice(0, 10))) / 864e5);
  if (dias < 0) return { texto: `venceu há ${-dias} ${pl(-dias, 'dia', 'dias')}`, tom: 'perigo' };
  if (dias === 0) return { texto: `${modo === 'prazo' ? 'prazo' : 'no ar'} hoje`, tom: '' };
  return { texto: dias === 1 ? 'amanhã' : `em ${dias} dias`, tom: '' };
}

// A janela: filtros e grupos de cada aba. Requer ação: um bloco por motivo, na ordem de urgência. Vence hoje: um bloco
// por pessoa, filtrado em De hoje, Já vencidas ou Todas.
export type Aba = 'acao' | 'hoje';
export type FiltroDeHoje = 'hoje' | 'vencidas' | 'todas';
export type Grupo = { chave: string; rotulo: string; itens: ComRisco[] };
const ordenar = (l: ComRisco[], modo: ModoDeData) => l.map((d, i) => [d, i] as const).sort(([a, ia], [b, ib]) => (dataDoCartao(a, modo) || '9999-12-31').localeCompare(dataDoCartao(b, modo) || '9999-12-31') || String(a.clientes[0] || '').localeCompare(String(b.clientes[0] || ''), 'pt-BR') || ia - ib).map(([d]) => d);
export function dadosDaAcao(acao: ComRisco[], motivo: Motivo | '', modo: ModoDeData, hoje: string) {
  const por = new Map<Motivo, ComRisco[]>(MOTIVOS.map(([k]) => [k, []]));
  for (const d of acao) por.get(motivoDe(d, modo, hoje))!.push(d);
  const com = MOTIVOS.filter(([k]) => por.get(k)!.length);
  return {
    filtros: [{ chave: '' as Motivo | '', rotulo: 'Todos', n: acao.length, tom: '' }, ...com.map(([k, , curto]) => ({ chave: k as Motivo | '', rotulo: curto as string, n: por.get(k)!.length, tom: k === 'vencido' ? 'perigo' : '' }))],
    grupos: com.filter(([k]) => !motivo || motivo === k).map(([k, rotulo]): Grupo => ({ chave: k, rotulo, itens: ordenar(por.get(k)!, modo) })),
    semDono: acao.filter(semDono).length,
  };
}
export function dadosDeHoje(doDia: ComRisco[], filtro: FiltroDeHoje, modo: ModoDeData, hoje: string, pessoas: { id: string; nome: string }[]) {
  const deHoje = doDia.filter((d) => dataDoCartao(d, modo) === hoje), vencidas = doDia.filter((d) => dataDoCartao(d, modo) < hoje);
  const base = filtro === 'vencidas' ? vencidas : filtro === 'todas' ? doDia : deHoje;
  const por = new Map<string, { nome: string; itens: ComRisco[] }>();
  for (const d of base) {
    const donos = d.responsavel_ids.map((id) => pessoas.find((p) => p.id === id)).filter((p): p is { id: string; nome: string } => Boolean(p));
    for (const u of donos.length ? donos : [{ id: 'sem', nome: 'Sem responsável' }]) { if (!por.has(u.id)) por.set(u.id, { nome: u.id === 'sem' ? 'Sem responsável' : u.nome.split(' ')[0], itens: [] }); por.get(u.id)!.itens.push(d); }
  }
  return {
    filtros: [{ chave: 'hoje' as FiltroDeHoje, rotulo: 'De hoje', n: deHoje.length, tom: '' }, { chave: 'vencidas' as FiltroDeHoje, rotulo: 'Já vencidas', n: vencidas.length, tom: 'perigo' }, { chave: 'todas' as FiltroDeHoje, rotulo: 'Todas', n: doDia.length, tom: '' }],
    grupos: [...por.entries()].sort((a, b) => b[1].itens.length - a[1].itens.length || a[1].nome.localeCompare(b[1].nome, 'pt-BR')).map(([id, g]): Grupo => ({ chave: `p${id}`, rotulo: g.nome, itens: ordenar(g.itens, modo) })),
    base, vencidas: vencidas.length, semDono: base.filter(semDono).length,
  };
}
// O motivo de cada linha na aba de hoje: venceu ou vence hoje.
export const motivoDoDia = (d: Peca, modo: ModoDeData, hoje: string): Motivo => (dataDoCartao(d, modo) < hoje ? 'vencido' : 'hoje');
export const rotuloDoMotivo = (m: Motivo) => MOTIVOS.find(([k]) => k === m)![1];
export const subtitulo = (aba: Aba, dias: string[], hojeTexto: string, vencidas: number) => (aba === 'acao' ? `semana de ${Number(dias[0].slice(8))} a ${Number(dias[6].slice(8))} · na ordem de urgência` : `${hojeTexto} · por pessoa · ${vencidas} já ${pl(vencidas, 'vencida', 'vencidas')}`);
export const VAZIO: Record<Aba, string> = { acao: 'Nada pendente nesta semana.', hoje: 'Nada para entregar aqui.' };
// O corte: 14 linhas somadas; o resto atrás de "Mostrar as outras N".
export const LINHAS_DA_FILA = 14;
export function cortar(grupos: Grupo[], inteiro: boolean): { grupos: Grupo[]; escondidas: number } {
  const total = grupos.reduce((t, g) => t + g.itens.length, 0);
  if (inteiro || total <= LINHAS_DA_FILA) return { grupos, escondidas: 0 };
  let resta = LINHAS_DA_FILA; const out: Grupo[] = [];
  for (const g of grupos) { if (resta <= 0) break; const itens = g.itens.slice(0, resta); resta -= itens.length; out.push({ ...g, itens }); }
  return { grupos: out, escondidas: total - LINHAS_DA_FILA };
}
export const apoioDaLinha = (d: Peca) => `${d.clientes.join(' · ') || 'Sem cliente'} · ${d.responsaveis.map((n) => n.split(' ')[0]).join(', ') || 'sem responsável'}`;

// "HEITOR SUGERE": para as peças sem responsável desta fila, quem a Coordenação sugere (filaV2Sugestoes, :1838).
// Só um dono confirma; o sim soma o sugerido aos responsáveis de cada peça.
export type Sugestao = { d: Peca; para: string; nome: string };
export function sugestoes(daFila: Peca[], semDonoDaCoordenacao: { d: Peca; sugerido?: string | null }[], nomeDe: (id: string) => string): Sugestao[] {
  const ids = new Set(daFila.filter(semDono).map((d) => d.id));
  return semDonoDaCoordenacao.filter((x) => x.sugerido && ids.has(x.d.id)).map((x) => ({ d: daFila.find((d) => d.id === x.d.id) || x.d, para: String(x.sugerido), nome: nomeDe(String(x.sugerido)).split(' ')[0] || 'alguém do time' }));
}
export const perguntaDoHeitor = (q: number) => ({ titulo: `Passar ${q} ${pl(q, 'peça', 'peças')} como o Heitor sugere, uma por vez?`, botao: `Sim, distribuir ${q}` });
export const fimDoHeitor = (ok: number, total: number) => (ok === total ? `${ok} ${pl(ok, 'peça distribuída', 'peças distribuídas')} como o Heitor sugeriu.` : `${ok} de ${total} distribuídas; as outras não gravaram.`);
export const SO_DONO = 'Só um dono confirma a distribuição. Nada muda sem o sim.';

// MODOS do Painel (inventário §1.10): o Fechamento do dia e a Carga da semana. Nenhum dos dois grava.
// FECHAMENTO DO DIA (renderDailyClose, vybe-gestor.js:1433): o que foi finalizado hoje, o que segue em execução e os
// riscos que atravessam (aberta com a data vencida ou parada num status de bloqueio). Peças de conteúdo, na carteira e
// das pessoas escolhidas.
// O escopo: o mês de hoje (como o "mês de referência" do sistema atual) mais as vencidas dos últimos 31 dias.
// ACIDENTE CORRIGIDO: "em execução" comparava com "Em andamento" exato e não contava "Em Andamento".
const BLOQUEIOS = new Set(['Falta Info', 'Falta D.A', 'Aguardo', 'Ag. Info Cliente', 'Ag. Aprovação Cliente', 'Alteração', 'Ag. Interno']);
export const LINHAS_DO_FECHAMENTO = 5;
export function fechamentoDoDia(pecas: ComRisco[], f: Pick<Filtros, 'carteira' | 'modo' | 'pessoas'>, carteiraDe: (c: string) => string, hoje: string) {
  const desde = somarDias(hoje, -JANELA_DAS_VENCIDAS), mes = hoje.slice(0, 7);
  const escopo = pecas.filter((d) => { const data = dataDoCartao(d, f.modo); return d.origem === 'conteudo' && Boolean(data) && (data.slice(0, 7) === mes || (data < hoje && data >= desde)) && naCarteira(d, f.carteira, carteiraDe) && (!f.pessoas.length || d.responsavel_ids.some((p) => f.pessoas.includes(p))); });
  const finalizadasHoje = escopo.filter((d) => ['Finalizado', 'Feito'].includes(d.status) && String(d.status_updated_at || '').slice(0, 10) === hoje);
  const emExecucao = escopo.filter((d) => /^em andamento$/i.test(d.status.trim()));
  const riscos = escopo.filter((d) => aberta(d) && (dataDoCartao(d, f.modo) < hoje || BLOQUEIOS.has(d.status)))
    .map((d, i) => [d, i] as const).sort(([a, ia], [b, ib]) => dataDoCartao(a, f.modo).localeCompare(dataDoCartao(b, f.modo)) || a.nome.localeCompare(b.nome) || ia - ib).map(([d]) => d);
  return { finalizadasHoje, emExecucao, riscos, titulo: `Fechamento do dia · ${hoje.split('-').reverse().join('/')}`,
    leitura: [[finalizadasHoje.length, 'finalizadas hoje'], [emExecucao.length, 'em execução'], [riscos.length, 'riscos ou bloqueios']] as [number, string][] };
}
export const cortarDoFechamento = <T>(l: T[]) => ({ aVista: l.slice(0, LINHAS_DO_FECHAMENTO), mais: l.length > LINHAS_DO_FECHAMENTO ? `+ ${l.length - LINHAS_DO_FECHAMENTO} no painel` : '' });
export const VAZIO_DO_FECHAMENTO = { execucao: 'Nenhuma entrega permanece em execução.', riscos: 'Nenhum risco ou bloqueio precisa atravessar para o próximo ciclo.' };
// CARGA DA SEMANA (renderTeamLoad, :1480): quantas das peças que pedem ação na semana estão com cada pessoa.
export function cargaDaSemana(acao: Peca[], pessoas: { id: string; nome: string }[]) {
  return pessoas.map((p) => ({ id: p.id, nome: p.nome, n: acao.filter((d) => d.responsavel_ids.includes(p.id)).length })).filter((p) => p.n > 0).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome));
}
export const SEM_PENDENCIAS = '✓ sem pendências nesta semana';
