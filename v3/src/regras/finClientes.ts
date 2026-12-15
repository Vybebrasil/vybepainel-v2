// FINANÇAS › CLIENTES (rota `fin_clientes`; inventário v3/inventario/financas-clientes-pessoas-assinaturas.md §2 a §5):
// cada cliente mês a mês (contratado, pago, como pagou), a margem real e a ficha com o contrato. O previsto, o recebido
// e o que está em aberto vêm prontos do servidor (`por_cliente`, os seis meses até hoje); aqui fica o que a tela monta
// em cima. Margem real = o que entrou do cliente − as saídas ligadas a ele, em todo o extrato. Só os donos.
import { pl } from './clientes.ts';
import { X } from './financeiroOficial.ts';
import { dataCurta, mes3, mil, nomeMes, rs, soMes } from './finHoje.ts';
import { num } from './pacotes.ts';

export type Casa = { mes: string; previsto: number; recebido: number; em_aberto: number; a_receber?: number; situacao: string };
export type Linha = { cliente_id: string; cliente_nome: string; mensalidade: number | null; meses: Casa[]; total_recebido?: number; total_aberto: number; a_receber?: number };
export type Cliente = { id: string; nome: string; mensalidade?: number | null; ativo?: boolean; inicio?: string | null; renovacao?: string | null; observacao?: string | null; dia_vencimento?: number | null; fim?: string | null; reajuste_em?: string | null; reajuste_pct?: number | null; status?: string | null };
type Tx = { id: string; banco: { data: string; historico: string; valor: number } };
export type Dados = { hoje?: string; transacoes?: Tx[]; clientes?: Cliente[]; por_cliente?: { meses?: string[]; linhas?: Linha[] } };

const semAcento = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const dias = (de: string, ate: string) => Math.max(0, Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 864e5));
const vivo = (m: Casa) => m.situacao !== 'sem' && m.situacao !== 'fora';

// Todo cliente ativo aparece: os que têm algum mês com cobrança ou entrada, e os outros com as casas vazias.
export function linhas(d: Dados): Linha[] {
  const pc = d.por_cliente || {}, meses = pc.meses || [], com = (pc.linhas || []).filter((l) => (l.meses || []).some(vivo)), tem = new Set(com.map((l) => String(l.cliente_id)));
  return [...com, ...(d.clientes || []).filter((c) => c.ativo !== false && !tem.has(String(c.id))).map((c) => ({ cliente_id: String(c.id), cliente_nome: c.nome, mensalidade: c.mensalidade || null, meses: meses.map((mes) => ({ mes, previsto: 0, recebido: 0, em_aberto: 0, a_receber: 0, situacao: 'sem' })), total_recebido: 0, total_aberto: 0, a_receber: 0 }))];
}
export const naGrade = (d: Dados, mes: string) => (d.por_cliente?.meses || []).includes(mes);
const VAZIA = (mes: string): Casa => ({ mes, previsto: 0, recebido: 0, em_aberto: 0, a_receber: 0, situacao: 'sem' });
export const doMes = (l: Linha, mes: string): Casa => (l.meses || []).find((m) => m.mes === mes) || VAZIA(mes);
// Margem real por cliente: tudo que entrou ligado a ele menos o que saiu ligado a ele, em todo o extrato.
export function margens(d: Dados): Map<string, number | null> {
  const m = new Map<string, { e: number; s: number }>(); for (const t of d.transacoes || []) for (const p of X.pedacos(t)) { if (!p.cliente_id) continue; const x = m.get(String(p.cliente_id)) || { e: 0, s: 0 }; if (p.valor > 0) x.e += p.valor; else x.s -= p.valor; m.set(String(p.cliente_id), x); }
  return new Map([...m].map(([id, x]) => [id, x.e > 0 ? Math.round(((x.e - x.s) / x.e) * 100) : null]));
}
const desde = (l: Linha) => (l.meses || []).find((m) => m.em_aberto > 0)?.mes || '';
// O atraso conta do dia do vencimento do contrato no primeiro mês em aberto (sem dia cadastrado, do dia 1).
export function atraso(d: Dados, l: Linha): number { const m = desde(l); if (!m || !(l.total_aberto > 0)) return 0; const dia = (d.clientes || []).find((c) => String(c.id) === String(l.cliente_id))?.dia_vencimento, ult = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate(); return dias(`${m}-${String(Math.min(Math.max(1, Number(dia) || 1), ult)).padStart(2, '0')}`, d.hoje || `${m}-01`); }
const falta = (m: Casa) => (m.em_aberto || 0) + (m.a_receber || 0);

// ── como pagou no mês ──
export function como(m: Casa): { tom: string; texto: string; barra: number } {
  if (m.situacao === 'fora') return { tom: '', texto: '—', barra: 0 }; // antes do primeiro extrato: não dá para dizer que não pagou
  if (!(m.previsto > 0)) return m.recebido > 0 ? { tom: 'pronto', texto: 'sem contrato', barra: 100 } : { tom: '', texto: '—', barra: 0 };
  const exato = (m.recebido / m.previsto) * 100, p = Math.round(exato);
  if (m.recebido > m.previsto) return { tom: 'pronto', texto: `pagou a mais (${p}%)`, barra: 100 }; if (m.recebido === m.previsto) return { tom: 'pronto', texto: 'integral', barra: 100 };
  if (m.recebido > 0) return { tom: 'alerta', texto: `${exato >= 45 && exato <= 55 ? 'metade' : 'parte'} (${Math.min(99, Math.max(1, p))}%)`, barra: Math.min(99, Math.max(2, p)) };
  return m.situacao === 'a_receber' ? { tom: '', texto: 'a receber', barra: 0 } : { tom: 'perigo', texto: 'não pagou', barra: 0 };
}
const CEL: Record<string, [string, string, string]> = { pago: ['✓', 'pronto', 'pago'], parcial: ['½', 'alerta', 'pagou parte'], aberto: ['!', 'perigo', 'em aberto'], a_receber: ['…', '', 'a receber'], sem: ['—', 'cinza', 'sem cobrança'], fora: ['·', 'cinza', 'sem cobrança'] };

// ── o alto, os números, as fichas e a grade ──
export const frase = (d: Dados, mes: string) => `cada cliente em ${nomeMes(mes)} · ${pl(linhas(d).length, 'cliente', 'clientes')}`;
export function numeros(d: Dados, mes: string) {
  const L = linhas(d), sem = L.filter((l) => !l.mensalidade).length; if (!naGrade(d, mes)) return { fora: true, itens: [{ id: 'sem', rotulo: 'Sem contrato', valor: String(sem), sub: sem ? 'toque para cadastrar' : 'todos com valor mensal', tom: sem ? 'alerta' : '', ficha: 'sem' }] };
  const casas = L.map((l) => doMes(l, mes)), prev = casas.reduce((s, m) => s + m.previsto, 0), rec = casas.reduce((s, m) => s + m.recebido, 0), fal = casas.reduce((s, m) => s + falta(m), 0), nf = casas.filter((m) => falta(m) > 0).length;
  return { fora: false, itens: [{ id: 'contratado', rotulo: `Contratado em ${soMes(mes)}`, valor: mil(prev), sub: pl(casas.filter((m) => m.previsto > 0).length, 'contrato ativo', 'contratos ativos'), tom: '', ficha: '' },
    { id: 'recebido', rotulo: 'Recebido', valor: mil(rec), sub: prev > 0 ? `${Math.min(100, Math.round((rec / prev) * 100))}% do contratado` : 'das entradas ligadas a cliente', tom: '', ficha: '' },
    { id: 'falta', rotulo: 'Falta receber', valor: mil(fal), sub: pl(nf, 'cliente', 'clientes'), tom: fal > 0 ? 'perigo' : '', ficha: nf ? 'falta' : '' }, { id: 'sem', rotulo: 'Sem contrato', valor: String(sem), sub: sem ? 'toque para cadastrar' : 'todos com valor mensal', tom: sem ? 'alerta' : '', ficha: sem ? 'sem' : '' }] };
}
export const FORA_DA_GRADE = 'A grade acompanha os seis meses até hoje. Neste mês mais antigo ficam só o contrato e a margem; os lançamentos dele estão no Movimento.';
type Filtro = (d: Dados, l: Linha, mes: string, mg: Map<string, number | null>) => boolean;
const REGRA: Record<string, Filtro> = { todos: () => true, aberto: (_d, l) => l.total_aberto > 0, falta: (_d, l, mes) => falta(doMes(l, mes)) > 0, mais30: (d, l) => atraso(d, l) > 30, baixa: (_d, l, _m, mg) => (mg.get(String(l.cliente_id)) ?? 100) < 20, sem: (_d, l) => !l.mensalidade };
const NOME_DA_FICHA: Record<string, string> = { todos: 'Todos', aberto: 'Em aberto', falta: 'Falta no mês', mais30: 'Mais de 30 dias', baixa: 'Margem abaixo de 20%', sem: 'Sem contrato' };
export const fichaValida = (f: string) => (REGRA[f] ? f : 'todos');
export function fichas(d: Dados, mes: string) { const L = linhas(d), mg = margens(d); return Object.keys(REGRA).map((id) => ({ id, nome: NOME_DA_FICHA[id], n: L.filter((l) => REGRA[id](d, l, mes, mg)).length })); }
export function filtrar(d: Dados, mes: string, ficha: string, busca: string): Linha[] { const mg = margens(d), b = semAcento(busca.slice(0, 60)).trim();
  return linhas(d).filter((l) => REGRA[fichaValida(ficha)](d, l, mes, mg) && (!b || semAcento(l.cliente_nome).includes(b))).sort((a, b2) => b2.total_aberto - a.total_aberto || String(a.cliente_nome).localeCompare(String(b2.cliente_nome), 'pt-BR')); }
export const mesesDaGrade = (d: Dados, mes: string) => (d.por_cliente?.meses || []).filter((m) => m <= mes).slice(-4);
export function cabecalho(d: Dados, mes: string) { return { pagou: `Pagou em ${mes3(mes)}`, meses: mesesDaGrade(d, mes).map((m) => ({ mes: m, rotulo: mes3(m) })) }; }
export function daGrade(d: Dados, l: Linha, mes: string, mg: Map<string, number | null>) {
  const m = doMes(l, mes), margem = mg.get(String(l.cliente_id));
  return { id: String(l.cliente_id), nome: l.cliente_nome || String(l.cliente_id), contrato: l.mensalidade ? rs(l.mensalidade) : '', pagou: m.recebido > 0 ? rs(m.recebido) : '—', como: como(m),
    casas: mesesDaGrade(d, mes).map((ym) => { const c = doMes(l, ym), [simbolo, tom, texto] = CEL[c.situacao] || CEL.sem; return { mes: ym, simbolo, tom, dica: `${nomeMes(ym)}: ${texto}${c.situacao === 'fora' || c.situacao === 'sem' ? '' : `, previsto ${rs(c.previsto)}, recebido ${rs(c.recebido)}`}` }; }),
    margem: margem == null ? '—' : `${margem}%`, margemBaixa: margem != null && margem < 20 };
}
export const vazioDaGrade = (d: Dados, temLinhas: boolean) => (temLinhas ? 'Ninguém com esse filtro.' : (d.transacoes || []).length ? 'Nenhuma entrada ligada a cliente ainda.' : 'Sem extrato, não dá para saber quem pagou.');
export const PE_DA_GRADE = 'Margem real = o que entrou do cliente − as saídas ligadas a ele, em todo o extrato (sem rateio de equipe; a margem da Análise é outra conta).';

// ── ao lado, sem cliente escolhido: a carteira ──
export function carteira(d: Dados) { const L = linhas(d), aberto = L.reduce((s, l) => s + l.total_aberto, 0), maior = L.filter((l) => l.total_aberto > 0).sort((a, b) => b.total_aberto - a.total_aberto)[0];
  return { minis: [{ rotulo: 'Em aberto', valor: mil(aberto), tom: aberto > 0 ? 'perigo' : '' }, { rotulo: 'Clientes', valor: String(L.length), tom: '' }, { rotulo: 'Sem contrato', valor: String(L.filter((l) => !l.mensalidade).length), tom: '' }], texto: maior ? `O maior em aberto é ${maior.cliente_nome}, com ${rs(maior.total_aberto)}.` : 'Todos em dia.', maior: maior ? { id: String(maior.cliente_id), nome: maior.cliente_nome } : null }; }

// ── a ficha do cliente ──
type Pedaco = { id: string; data: string; valor: number; categoria: string; cliente_id?: string; competencia?: string; status?: string };
const entradasDe = (d: Dados, id: string) => { const cats = new Map(X.CATEGORIAS.map((c) => [c.id, c.tipo])), por = new Map((d.transacoes || []).map((t) => [t.id, t])); return (d.transacoes || []).flatMap((t) => X.pedacos(t) as Pedaco[]).filter((p) => String(p.cliente_id || '') === id && p.valor > 0 && cats.get(p.categoria) === 'entrada').map((p) => ({ ...p, mes: p.competencia || p.data.slice(0, 7), historico: por.get(p.id)?.banco.historico || 'Lançamento', pago: !p.status || p.status === 'pago' })); };
export function ficha(d: Dados, id: string, mes: string) {
  const l = linhas(d).find((x) => String(x.cliente_id) === id); if (!l) return null;
  const m = doMes(l, mes), ent = entradasDe(d, id), doMesE = ent.filter((p) => p.mes === mes), pago = doMesE.filter((p) => p.pago).reduce((s, p) => s + p.valor, 0), at = atraso(d, l), mg = margens(d).get(id), grade = (d.por_cliente?.meses || []).slice(-6);
  const pontos = grade.map((ym) => { const p = ent.filter((x) => x.pago && x.mes === ym).sort((a, b) => a.data.localeCompare(b.data))[0], c = doMes(l, ym); return { mes: ym, rotulo: mes3(ym), dia: p ? Number(p.data.slice(8, 10)) : null, aberto: !p && c.em_aberto > 0 }; });
  return { id, nome: l.cliente_nome, sub: l.mensalidade ? `Contrato mensal ${rs(l.mensalidade)}` : 'Sem mensalidade cadastrada', temContrato: Boolean(l.mensalidade),
    pagou: { titulo: `Pagou em ${soMes(mes)}`, itens: doMesE.sort((a, b) => a.data.localeCompare(b.data)).map((p, k) => ({ chave: `${p.id}:${k}`, id: p.id, texto: `${dataCurta(p.data)} · ${p.historico}${p.pago ? '' : ' · ainda não caiu'}`, valor: rs(p.valor) })), vazio: 'Nada ligado a este cliente neste mês.',
      total: `Recebido${m.previsto > 0 ? ` de ${rs(m.previsto)}` : ''}: ${rs(pago)}`, falta: m.previsto > pago ? { rotulo: m.situacao === 'a_receber' ? 'A receber' : 'Falta', valor: rs(Math.round((m.previsto - pago) * 100) / 100), tom: m.situacao === 'a_receber' ? '' : 'perigo' } : null },
    minis: [{ rotulo: 'Em aberto', valor: mil(l.total_aberto), tom: l.total_aberto > 0 ? 'perigo' : '' }, { rotulo: 'Atraso', valor: at > 0 ? pl(at, 'dia', 'dias') : 'em dia', tom: at > 30 ? 'perigo' : '' }, { rotulo: 'Margem real', valor: mg == null ? '—' : `${mg}%`, tom: mg != null && mg < 20 ? 'perigo' : '' }],
    pontos, descricaoDosPontos: grade.length ? `Dia do mês em que ${l.cliente_nome} pagou, de ${soMes(grade[0])} a ${soMes(grade[grade.length - 1])}: ${pontos.map((p) => `${p.rotulo} ${p.dia ? `dia ${p.dia}` : p.aberto ? 'em aberto' : 'sem pagamento'}`).join(', ')}` : '',
    lancamentos: ent.slice().sort((a, b) => b.data.localeCompare(a.data)).map((p, k) => ({ chave: `${p.id}:${k}`, id: p.id, mes: p.data.slice(0, 7), texto: `${dataCurta(p.data)} · ${p.historico} (ref. ${mes3(p.mes)}/${p.mes.slice(2, 4)})`, pilula: p.pago ? '' : p.status === 'nao_pago' ? 'Não pago' : 'Em aberto', valor: rs(p.valor) })) };
}

// ── o contrato (POST area=financeiro, acao contrato_salvar; é o mesmo contrato da Carteira) ──
export const SITUACOES = [['ativo', 'Ativo'], ['negociando', 'Negociando'], ['aviso_previo', 'Aviso prévio'], ['encerrado', 'Encerrado']] as const;
export type Contrato = { valor_mensal: string; inicio: string; dia_vencimento: string; fim: string; sem_fim: boolean; reajuste_em: string; reajuste_pct: string; status: string; renovacao: string; observacao: string };
const br = (v?: number | null) => (v ? String(v).replace('.', ',') : '');
export function contratoInicial(d: Dados, id: string): Contrato { const c = (d.clientes || []).find((x) => String(x.id) === id) || ({} as Cliente), l = linhas(d).find((x) => String(x.cliente_id) === id);
  return { valor_mensal: br(l?.mensalidade ?? c.mensalidade), inicio: c.inicio || '', dia_vencimento: c.dia_vencimento ? String(c.dia_vencimento) : '', fim: c.fim || '', sem_fim: !c.fim, reajuste_em: c.reajuste_em || '', reajuste_pct: br(c.reajuste_pct), status: c.status || 'ativo', renovacao: c.renovacao || '', observacao: c.observacao || '' }; }
const valido = (s: string) => /^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+([.,]\d+)?$/.test(s.trim()), pct = (s: string) => Number(s.trim().replace(',', '.'));
export function recusaDoContrato(c: Contrato): string {
  if (!valido(c.valor_mensal) || !(num(c.valor_mensal) > 0)) return 'Informe o valor por mês do contrato.'; if (num(c.valor_mensal) > 10_000_000) return 'Valor mensal inválido.';
  if (c.dia_vencimento.trim() && !(/^\d{1,2}$/.test(c.dia_vencimento.trim()) && Number(c.dia_vencimento) >= 1 && Number(c.dia_vencimento) <= 31)) return 'O vencimento é um dia de 1 a 31.';
  if (!c.sem_fim && c.fim && c.inicio && c.fim < c.inicio) return 'O fim não pode ser antes do início.'; if (c.renovacao && c.inicio && c.renovacao < c.inicio) return 'A renovação não pode ser antes do início.';
  if (c.reajuste_pct.trim()) { const p = pct(c.reajuste_pct); if (!Number.isFinite(p) || p < -100 || p > 300) return 'Reajuste em % entre -100 e 300.'; if (!c.reajuste_em) return 'Diga a partir de quando vale o reajuste.'; }
  return c.observacao.length > 1000 ? 'Observação: máximo de 1000 caracteres.' : '';
}
export const corpoDoContrato = (id: string, c: Contrato) => ({ acao: 'contrato_salvar', cliente_id: id, valor_mensal: num(c.valor_mensal), dia_vencimento: c.dia_vencimento.trim(), inicio: c.inicio, fim: c.sem_fim ? '' : c.fim, sem_fim: c.sem_fim || !c.fim, reajuste_em: c.reajuste_em, reajuste_pct: c.reajuste_pct.trim() ? pct(c.reajuste_pct) : '', status: c.status, renovacao: c.renovacao, observacao: c.observacao.trim() });
export const NOTAS_DO_CONTRATO = ['O dia do vencimento mede o atraso e diz à Projeção em que dia o dinheiro entra.', '"Fim" corta o previsto a partir daquele mês; "Renovação" é só um lembrete.', 'O reajuste fica anotado, mas não muda o previsto: quando ele valer, troque o "Valor por mês".', 'A Situação também não muda o previsto: para parar de cobrar, ponha o "Fim".'];
export const AJUDA = 'Só os quatro donos. O previsto vem do contrato de cada cliente; o recebido, das entradas ligadas a ele no Movimento, pelo mês a que se referem. A grade acompanha os seis meses até hoje. Clique num cliente para ver o que ele pagou e cadastrar ou corrigir o contrato.';
