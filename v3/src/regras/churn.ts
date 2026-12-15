// CHURN (rota `churn`; inventário v3/inventario/carteira.md §8): quem saiu, por quê e quanto tempo ficou. As contas
// (taxa, receita perdida, tempo até sair, retenção por mês de entrada) são as oficiais, de vybe-carteira-saude.js; aqui
// fica o que a tela faz com elas. Receita só para quem vê dinheiro; só os donos classificam uma saída.
import { pl } from './clientes.ts';
import { motorDaSaude, type QuadroDeChurn, type Saida } from './saude.ts';

export type { Saida };
export type DaCarteira = { clientes?: unknown; contratos?: { lista?: unknown } | null; churn?: { disponivel?: boolean; registros?: unknown; migracao?: string } | null; pode?: { churn?: boolean; ver_dinheiro?: boolean }; opcoes?: { churn_tipos?: string[]; churn_motivos?: string[] } };
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const ddmm = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : ''), ddmmaa = (iso?: string | null) => (iso ? `${ddmm(iso)}/${iso.slice(2, 4)}` : '');
export const reais = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;
const semAcento = (v: unknown) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const mesPorExtenso = (ym: string) => `${MES[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}`;
export const TIPOS = () => motorDaSaude()?.TIPOS_CHURN || { cancelamento: 'Cancelamento', nao_renovou: 'Não renovou', pausa: 'Pausa' };
export const MOTIVOS = () => motorDaSaude()?.MOTIVOS_CHURN || { preco: 'Preço', resultado: 'Resultado', atendimento: 'Atendimento', fechou_empresa: 'Fechou a empresa', internalizou: 'Internalizou', outro: 'Outro' };
const COMO: Record<string, string> = { cancelamento: 'cancelou', nao_renovou: 'não renovou', pausa: 'pausou' };

export function quadro(d: DaCarteira | undefined, mes: string, tipo = 'mensal'): QuadroDeChurn | null {
  const S = motorDaSaude(); if (!S || !Array.isArray(d?.clientes)) return null;
  try { return S.churn({ clientes: d!.clientes, registros: Array.isArray(d!.churn?.registros) ? d!.churn!.registros : [], contratos: Array.isArray(d!.contratos?.lista) ? d!.contratos!.lista : [], tipo: tipo === 'anual' ? 'anual' : 'mensal', mes }); } catch (e) { console.warn('Churn: a conta não fechou.', e); return null; }
}
export type Recorte = 'todas' | 'cancelamento' | 'nao_renovou' | 'pausa' | 'sem';
export type Ordem = 'recente' | 'receita' | 'nome';
export type Filtro = { recorte: Recorte; ordem: Ordem; busca: string; historico: boolean };
export const FILTRO_INICIAL: Filtro = { recorte: 'todas', ordem: 'recente', busca: '', historico: false };
export const NOME_DO_RECORTE: Record<Recorte, string> = { todas: 'Todas', cancelamento: 'Cancelou', nao_renovou: 'Não renovou', pausa: 'Pausou', sem: 'Sem motivo' };
const noRecorte = (s: Saida, r: Recorte) => (r === 'todas' ? true : r === 'sem' ? !s.classificado : s.tipo === r);
const base = (Q: QuadroDeChurn, f: Filtro) => (f.historico ? Q.todas : Q.lista);
export function lista(Q: QuadroDeChurn, f: Filtro): Saida[] {
  const b = semAcento(f.busca.slice(0, 60)), l = base(Q, f).filter((s) => noRecorte(s, f.recorte) && (!b || semAcento(s.nome).includes(b))), nome = (a: Saida, c: Saida) => a.nome.localeCompare(c.nome, 'pt-BR');
  return f.ordem === 'nome' ? [...l].sort(nome) : f.ordem === 'receita' ? [...l].sort((a, c) => (c.receita ?? -1) - (a.receita ?? -1) || nome(a, c)) : [...l].sort((a, c) => c.saida.localeCompare(a.saida) || nome(a, c));
}
export const contagens = (Q: QuadroDeChurn, f: Filtro) => Object.fromEntries((Object.keys(NOME_DO_RECORTE) as Recorte[]).map((r) => [r, base(Q, f).filter((s) => noRecorte(s, r)).length])) as Record<Recorte, number>;
export const tituloDaLista = (Q: QuadroDeChurn, f: Filtro) => (f.historico ? `Quem já saiu · ${Q.todas.length} no histórico` : `Quem saiu · ${Q.lista.length} em ${Q.periodo.rotulo}`);
export const vazio = (Q: QuadroDeChurn, f: Filtro): [string, string] => (f.recorte !== 'todas' || f.busca ? ['Nenhuma saída neste filtro.', 'Ver todas'] : !Q.todas.length ? ['Ninguém saiu até agora.', ''] : f.historico ? ['Ninguém saiu até agora.', ''] : [`Ninguém saiu em ${Q.periodo.rotulo}.`, 'Mostrar o histórico']);
export const frase = (Q: QuadroDeChurn | null, ativos: number, dinheiro: boolean) => (Q ? `quem saiu, por quê e ${dinheiro ? 'quanto levou' : 'quanto tempo ficou'} · ${Q.periodo.rotulo} · ${pl(ativos, 'ativo hoje', 'ativos hoje')}` : 'quem saiu, por quê e quanto tempo ficou');

export const linha = (s: Saida, dinheiro: boolean) => ({ saiu: ddmm(s.saida), como: COMO[String(s.tipo)] || 'sem tipo', motivo: s.motivo ? MOTIVOS()[s.motivo] || s.motivo : 'sem motivo', valor: !dinheiro ? '' : s.receita == null ? 'sem valor' : reais(s.receita), ficou: s.meses == null ? 'sem data' : pl(Math.round(s.meses), 'mês', 'meses') });
export const detalhe = (s: Saida) => [[`Saiu em ${ddmmaa(s.saida)}${s.saidaFonte === 'ultima_peca' ? ' (estimada pela última peça)' : ''}`, s.tipo ? TIPOS()[s.tipo] || s.tipo : 'sem tipo', s.motivo ? MOTIVOS()[s.motivo] || s.motivo : 'sem motivo'].join(' · '), ...(s.detalhe || s.motivoLivre ? [`“${s.detalhe || s.motivoLivre}”`] : [])];

// ── os três números ──
export function numeros(Q: QuadroDeChurn, dinheiro: boolean) {
  const n = Q.saidas, mes = Q.periodo.rotulo, v = Q.variacao?.taxa, tipos = ['cancelamento', 'nao_renovou', 'pausa'].map((t) => [Q.lista.filter((s) => s.tipo === t).length, COMO[t]] as const).filter(([q]) => q), semTipo = Q.lista.filter((s) => !s.tipo).length;
  return [{ rotulo: `Taxa de churn em ${mes}`, valor: Q.taxa == null ? '—' : `${String(Q.taxa).replace('.', ',')}%`, sub: `${Q.ativosNoInicio ? `${pl(n, 'saída', 'saídas')} em ${pl(Q.ativosNoInicio, 'cliente', 'clientes')}` : 'sem base no período'}${v && v.direcao !== 'igual' ? ` · ${v.delta > 0 ? '+' : '−'}${String(Math.abs(v.delta)).replace('.', ',')} p.p.` : ''}`, tom: Q.taxa ? 'perigo' : '' },
    dinheiro ? { rotulo: 'Receita perdida', valor: reais(Q.receitaPerdida || 0), sub: n ? `por mês, com ${n === 1 ? 'a saída' : `as ${n} saídas`} de ${mes}${Q.semReceita ? ` · ${Q.semReceita} sem valor` : ''}` : 'ninguém no período', tom: Q.receitaPerdida ? 'perigo' : '' }
      : { rotulo: 'Saídas', valor: String(n), sub: n ? [...tipos.map(([q, t]) => `${q} ${t}`), semTipo ? `${semTipo} sem tipo` : ''].filter(Boolean).join(' · ') : 'ninguém no período', tom: '' },
    { rotulo: 'Tempo até sair', valor: Q.tempoMedioMeses == null ? '—' : pl(Math.round(Q.tempoMedioMeses), 'mês', 'meses'), sub: Q.tempoMedioMeses == null ? 'sem data de entrada' : `média de casa ${n === 1 ? 'da saída' : `das ${n} saídas`} de ${mes}`, tom: '' }];
}
// As saídas por mês, nos últimos seis meses até o mês escolhido.
export function porMes(Q: QuadroDeChurn, mes: string) {
  const [a, m] = mes.split('-').map(Number), meses = Array.from({ length: 6 }, (_, k) => { const d = new Date(Date.UTC(a, m - 1 - (5 - k), 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; });
  const l = meses.map((ym) => ({ mes: ym, rotulo: `${MES_CURTO[Number(ym.slice(5, 7)) - 1]}`, n: Q.todas.filter((s) => s.saida.slice(0, 7) === ym).length })), maior = Math.max(1, ...l.map((x) => x.n));
  return l.map((x) => ({ ...x, pct: Math.round((x.n / maior) * 100) }));
}
// Por que saíram: uma barra por motivo, mais "Sem motivo registrado".
export function motivos(saidas: Saida[]) {
  const M = MOTIVOS(), l = Object.keys(M).map((k) => ({ motivo: k, rotulo: M[k], n: saidas.filter((s) => s.motivo === k).length })).filter((x) => x.n).sort((a, b) => b.n - a.n), sem = saidas.filter((s) => !s.motivo).length, todos = [...l, ...(sem ? [{ motivo: '', rotulo: 'Sem motivo registrado', n: sem }] : [])], maior = Math.max(1, ...todos.map((x) => x.n));
  return todos.map((x) => ({ ...x, pct: Math.round((x.n / maior) * 100) }));
}
export function retencao(d: DaCarteira | undefined, hoje: string) { const S = motorDaSaude(); if (!S || !Array.isArray(d?.clientes)) return null; try { return S.cohort({ clientes: d!.clientes, hoje, meses: 12 }); } catch { return null; } }
export const tomDaRetencao = (pct: number | null) => (pct == null ? 'cinza' : pct >= 90 ? 'pronto' : pct >= 70 ? '' : pct >= 50 ? 'ajuste' : 'perigo');
// A retenção por ano de entrada: de quem entrou em cada ano, quantos seguem ativos.
export function porAno(d: DaCarteira | undefined) {
  const cl = (Array.isArray(d?.clientes) ? d!.clientes : []) as { entrada?: string | null; ativo?: boolean }[], anos = new Map<string, { entraram: number; ficaram: number }>();
  for (const c of cl) { const a = String(c.entrada || '').slice(0, 4); if (!/^\d{4}$/.test(a)) continue; const x = anos.get(a) || { entraram: 0, ficaram: 0 }; x.entraram += 1; if (c.ativo !== false) x.ficaram += 1; anos.set(a, x); }
  return [...anos.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 4).map(([ano, x]) => ({ ano, pct: Math.round((x.ficaram / x.entraram) * 100), sub: `${x.ficaram} de ${x.entraram}` }));
}

export type Laranja = { caso: 'semMotivo' | 'risco' | 'saidas' | 'historico' | 'nada'; rotulo: string; numero: string; titulo: string; apoio: string; alvo?: Saida; cliente?: string };
export function laranja(Q: QuadroDeChurn, dinheiro: boolean, emRisco: { nome: string; score: number }[]): Laranja {
  const sem = Q.lista.filter((s) => !s.classificado), mes = Q.periodo.rotulo, r = emRisco[0];
  if (sem.length) return { caso: 'semMotivo', rotulo: 'falta o motivo', numero: String(sem.length), titulo: `${sem.length === 1 ? 'saída' : 'saídas'} de ${mes} sem motivo`, apoio: `${sem[0].nome} saiu em ${ddmm(sem[0].saida)}. Sem o motivo, a retenção não aprende.`, alvo: sem[0] };
  if (r) return { caso: 'risco', rotulo: 'pode sair', numero: String(emRisco.length), titulo: emRisco.length === 1 ? 'cliente em risco alto' : 'clientes em risco alto', apoio: `${r.nome} está com nota ${r.score} na Saúde da carteira.`, cliente: r.nome };
  if (Q.saidas) { const top = Q.porMotivo?.[0]; return { caso: 'saidas', rotulo: 'saídas', numero: String(Q.saidas), titulo: `${Q.saidas === 1 ? 'saída' : 'saídas'} em ${mes}`, apoio: `${dinheiro && Q.receitaPerdida ? `${reais(Q.receitaPerdida)} por mês. ` : ''}${top ? `Mais por ${top.rotulo.toLowerCase()}.` : 'Todas com motivo.'}` }; }
  if (Q.todas.length) return { caso: 'historico', rotulo: 'churn', numero: '', titulo: `Ninguém saiu em ${mes}`, apoio: `${pl(Q.todas.length, 'saída', 'saídas')} no histórico.` };
  return { caso: 'nada', rotulo: 'churn', numero: '', titulo: 'Nenhum cliente saiu até agora', apoio: 'Quem for desativado no cadastro aparece aqui.' };
}

// ── o formulário da saída ──
export type Form = { cliente_id: string; saiu_em: string; tipo: string; motivo: string; receita_mensal: string; detalhe: string };
export const formDe = (s: Saida): Form => ({ cliente_id: String(s.id), saiu_em: s.saida || '', tipo: s.tipo || Object.keys(TIPOS())[0], motivo: s.motivo || Object.keys(MOTIVOS())[0], receita_mensal: s.receita == null ? '' : String(s.receita), detalhe: s.detalhe || s.motivoLivre || '' });
export function recusa(f: Form, hoje: string): string {
  if (!f.saiu_em) return 'Informe a data de saída.'; if (f.saiu_em > hoje) return 'A data de saída não pode ser no futuro.';
  if (f.motivo === 'outro' && !f.detalhe.trim()) return 'Em "Outro", conte o que aconteceu.';
  const v = f.receita_mensal.trim().replace(',', '.'); if (v && !(Number(v) >= 0 && Number(v) <= 10_000_000)) return 'Receita mensal: um número de 0 a 10.000.000.';
  return '';
}
export const corpo = (f: Form) => ({ acao: 'churn_registrar', cliente_id: f.cliente_id, saiu_em: f.saiu_em, tipo: f.tipo, motivo: f.motivo, receita_mensal: f.receita_mensal.trim().replace(',', '.'), detalhe: f.detalhe.trim() });
// Quem entra em "Registrar saída": as sem motivo primeiro, depois as outras, a mais recente na frente.
export const candidatos = (Q: QuadroDeChurn) => [...Q.todas].sort((a, b) => Number(Boolean(a.classificado)) - Number(Boolean(b.classificado)) || b.saida.localeCompare(a.saida)).map((s) => ({ s, texto: `${s.nome} · saiu em ${ddmmaa(s.saida)}${s.classificado ? '' : ' · sem motivo'}` }));
export const ajuda = (dinheiro: boolean) => [`Quem saiu (pela desativação no cadastro), com tipo e motivo. Taxa = saídas ÷ clientes ativos no começo do período.${dinheiro ? ' Receita perdida = a receita mensal de quem saiu.' : ''}`,
  'Saída = desativação no cadastro (a data do registro de churn, quando houver). Entrada = início do contrato; sem ele, a data do cadastro. A retenção mostra quantos de cada mês de entrada seguiam ativos depois de 1, 2, 3, 6 e 12 meses.',
  'Mudar a data de uma saída já classificada cria um registro novo no servidor; o antigo continua lá.'];
