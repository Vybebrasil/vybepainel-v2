// FINANÇAS › ANÁLISE (rota `fin_analise`; inventário v3/inventario/financas-analise-projecao-fechamento.md §3, §8.1 e
// §9): cinco números e seis subabas (DRE, Recorrente, Margem, A receber, Orçamento, Histórico). As contas vêm prontas
// do servidor em `analise`; aqui fica o que a tela mostra e o que cada gravação manda. Acidentes corrigidos (FN-n do
// inventário) estão marcados no ponto.
import { pl } from './clientes.ts';
import { A } from './financeiroOficial.ts';
import { dataCurta, mes3, mil, nomeMes, rs, soMes, type Destino } from './finHoje.ts';
import { comSinal } from './finMovimento.ts';
import { num } from './pacotes.ts';

type Cat = { categoria: string; nome: string; valores: number[]; total: number };
type LinhaDre = { id: string; nome: string; sinal: 1 | -1; valores: number[]; total: number; categorias: Cat[] };
type Dre = { meses: string[]; linhas: LinhaDre[]; resultado: number[]; total_resultado: number; total_receita: number; margem: (number | null)[]; margem_total: number | null; fora: { total: number } };
type Mov = { tipo: 'novo' | 'expansao' | 'contracao' | 'perdido'; cliente_id: string; cliente_nome: string; valor: number };
type MesRec = { mes: string; mrr: number; mrr_anterior: number; novo: number; expansao: number; contracao: number; perdido: number; ativos: number; movimentos: Mov[]; primeiro?: boolean; recebido_sem_contrato: number | null; com_extrato: number | null };
type Rec = { meses: MesRec[]; mrr: number; ticket: number; vida_media_meses: number | null; churn_medio_pct: number; ltv: number | null; vidas_conhecidas: number; mrr_estimado?: number; sem_identificar?: number; estimados?: object[]; ticket_estimado?: number; ltv_estimado?: number | null; cobertura: { ativos: number; com_contrato: number; sem_contrato: number; pct_receita: number | null; texto: string } | null };
type LinhaMg = { cliente_id: string; cliente_nome: string; sem_receita: boolean; receita: number; custo_direto: number; custo_equipe: number; margem: number; margem_pct: number | null; pecas: number; custo_por_peca: number | null; por_mes: { mes: string; receita: number; custo: number; margem: number }[] };
type Margem = { meses: string[]; regra: string[]; linhas: LinhaMg[]; prejuizo: LinhaMg[]; sem_receita: LinhaMg[] };
export type ItemAging = { cliente_id: string; cliente_nome: string; mes: string; vence: string; atraso_dias: number; valor: number; faixa: string; incerto: boolean; cobrado_em?: string; cobrado_por?: string };
type Aging = { faixas: { id: string; nome: string; total: number; quantos: number }[]; itens: ItemAging[]; vencido: number; vencido_incerto: number; incertos: number; atraso_medio_dias: number };
type Or = { mes: string; tem_orcamento: boolean; orcado: number; real: number };
type Hist = { linhas: { mes: string; entradas: number; saidas: number; resultado: number; vs_anterior: { entradas: number | null; saidas: number | null } | null; vs_ano_anterior: { entradas: number | null } | null }[]; meses: number; de: string; ate: string; sazonalidade: { mes_do_ano: number; entradas: number; saidas: number }[] | null; tem_ano_anterior?: boolean; aviso_12?: string };
type Cenario = { saldo_final: number; primeiro_dia_negativo: string | null; folego_meses: number | null };
export type Confianca = { nivel: string; texto: string; motivo?: string };
export type Analise = { confianca: Confianca; meses: string[]; dre: { competencia: Dre; caixa: Dre }; recorrente: Rec; margem: Margem; aging: Aging; orcamento: { meses: Or[]; guardado: Record<string, Record<string, number>>; sugestao: Record<string, number>; grupos: string[] }; historico: Hist;
  projecao: { base: Cenario; premissas?: { fixos?: number; combinados?: number; variaveis_base?: number } } };
export type Dados = { hoje?: string; transacoes?: { banco: { saldo?: number | null } }[]; analise?: Analise };

export const SUBS = [['dre', 'DRE'], ['recorrente', 'Recorrente'], ['margem', 'Margem'], ['receber', 'A receber'], ['orcamento', 'Orçamento'], ['historico', 'Histórico']] as const;
export const subValida = (s?: string) => (SUBS.some(([id]) => id === s) ? s! : 'dre');
export type Serie = { nome: string; valores: (number | null)[]; cor: string; tracejada?: boolean };
const an = (d: Dados) => d.analise!, hojeMes = (d: Dados) => (d.hoje || '').slice(0, 7), soma = (l: number[]) => Math.round(l.reduce((s, v) => s + (Number(v) || 0), 0) * 100) / 100;
export const pct1 = (n: number | null | undefined) => (n == null ? '—' : `${String(Math.round(n * 10) / 10).replace('.', ',')}%`);
const pctInt = (n: number | null | undefined) => (n == null ? '—' : `${n > 0 ? '+' : ''}${n}%`);
// FN-16: um sinal de menos só (o mesmo hífen do `rs` e do `mil`).
export const emMil = (v: number) => { const t = (v / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('−', '-'); return t === '-0,0' ? '0,0' : t; };
const variosAnos = (l: string[]) => new Set(l.map((m) => m.slice(0, 4))).size > 1;
export const curtoMes = (m: string, anos: boolean) => (anos ? `${mes3(m)}/${m.slice(2, 4)}` : mes3(m));
const mesCom = (d: Dados, m: string) => (m.slice(0, 4) === hojeMes(d).slice(0, 4) ? soMes(m) : nomeMes(m));
// FN-3: dia de outro ano aparece com o ano.
const diaCom = (d: Dados, iso: string) => (iso.slice(0, 4) === (d.hoje || '').slice(0, 4) ? dataCurta(iso) : `${dataCurta(iso)}/${iso.slice(2, 4)}`);
export const confianca = (c: Confianca) => ({ texto: c.texto.split(' · ')[0], nivel: c.nivel, dica: `Quanto histórico a conta usou${c.motivo ? `. A confiança caiu porque ${c.motivo}.` : ''}` });
export const frase = (d: Dados, sub: string, mes: string) => (sub === 'orcamento' ? `orçamento de ${nomeMes(mes)}` : `todo o extrato, de ${nomeMes(an(d).meses[0] || hojeMes(d))} a ${nomeMes(an(d).meses[an(d).meses.length - 1] || hojeMes(d))}${sub === 'recorrente' ? ' · a cascata segue o mês do topo' : ' · o mês do topo só muda o Orçamento'}`);

// ---------- os cinco números ----------
export type Numero = { id: string; rotulo: string; valor: string; sub: string; tom: string; sub_aba?: string; destino?: Destino };
export function numeros(d: Dados): Numero[] {
  const a = an(d), b = a.projecao.base, p = a.projecao.premissas || {}, rec = a.recorrente, ult = rec.meses[rec.meses.length - 1], semBase = !(d.transacoes || []).some((t) => t.banco.saldo != null) || !(soma([p.fixos || 0, p.combinados || 0, p.variaveis_base || 0]) > 0);
  const temEst = rec.mrr_estimado != null && rec.mrr_estimado !== rec.mrr, mg = a.dre.competencia.margem_total, ag = a.aging;
  return [{ id: 'folego', rotulo: 'Fôlego do caixa', valor: b.folego_meses != null ? pl(b.folego_meses, 'mês', 'meses') : semBase ? '—' : '12+ meses', tom: b.folego_meses != null && b.folego_meses < 3 ? 'perigo' : '', sub: b.primeiro_dia_negativo ? `negativo em ${diaCom(d, b.primeiro_dia_negativo)} no base` : 'no cenário base, até ficar negativo', destino: { aba: 'fin_projecao' } },
    { id: 'mrr', rotulo: 'MRR de contrato', valor: mil(rec.mrr), tom: '', sub: temEst ? `estimado ${mil(rec.mrr_estimado!)} pelo extrato${rec.cobertura ? ` · ${rec.cobertura.com_contrato} de ${rec.cobertura.ativos} com contrato` : ''}` : pl(ult?.ativos || 0, 'contrato ativo', 'contratos ativos'), sub_aba: 'recorrente' },
    { id: 'margem', rotulo: 'Margem', valor: pct1(mg), tom: mg != null && mg < 0 ? 'perigo' : '', sub: `resultado ${mil(a.dre.competencia.total_resultado)} no período`, sub_aba: 'dre' },
    { id: 'vencido', rotulo: 'Vencido a receber', valor: mil(ag.vencido), tom: ag.vencido > 0 ? 'perigo' : '', sub: ag.vencido_incerto > 0 ? `${mil(ag.vencido_incerto)} pode já ter entrado sem cliente` : ag.vencido > 0 && ag.atraso_medio_dias ? `atraso médio de ${pl(ag.atraso_medio_dias, 'dia', 'dias')}` : 'ninguém em atraso', sub_aba: 'receber' },
    { id: 'churn', rotulo: 'Churn médio', valor: pct1(rec.churn_medio_pct), tom: '', sub: 'da receita recorrente por mês', sub_aba: 'recorrente' }];
}

// ---------- DRE ----------
const tend = (v: number[], receita: boolean) => ({ valores: v, tom: v.length < 2 ? '' : receita ? (v[v.length - 1] >= v[0] ? 'pronto' : 'perigo') : v[v.length - 1] > v[0] ? 'alerta' : '' });
// `n` = quantos meses cabem na tela (0 = todos). O total é sempre a soma do que está à vista (FN-6).
export function dre(d: Dados, base: 'competencia' | 'caixa', n: number, aberta: string) {
  const D = an(d).dre[base] || an(d).dre.competencia, M = D.meses; if (!M.length) return null;
  const de = n > 0 ? Math.max(0, M.length - n) : 0, vis = M.slice(de), anos = variosAnos(vis), corte = <T,>(l: T[]) => l.slice(de), linhaDe = (l: { valores: number[] }, sinal: number) => ({ valores: corte(l.valores).map((v) => emMil(v * sinal)), total: emMil(soma(corte(l.valores)) * sinal) });
  const linhas = D.linhas.filter((l) => l.id === 'receita' || l.total !== 0).map((l) => ({ id: l.id, nome: l.nome, ...linhaDe(l, l.sinal), tend: tend(l.valores, l.id === 'receita'), aberta: aberta === l.id,
    cats: aberta === l.id ? l.categorias.slice().sort((x, y) => Math.abs(y.total) - Math.abs(x.total)).map((c) => ({ categoria: c.categoria, nome: c.nome, ...linhaDe(c, l.sinal) })) : [] }));
  const resV = corte(D.resultado), recV = corte(D.linhas.find((l) => l.id === 'receita')?.valores || []), resT = soma(resV), recT = soma(recV);
  // FN-7: o "Por quê" compara os dois últimos meses FECHADOS (o mês de hoje ainda está pela metade).
  const fech = M.map((m, i) => ({ m, i })).filter((x) => x.m < hojeMes(d)), u = fech[fech.length - 1], pen = fech[fech.length - 2];
  let porque: { texto: string; forte: string; resto: string; mes: string } | null = null;
  if (u && pen && D.resultado[u.i] !== D.resultado[pen.i]) { const dif = D.resultado[u.i] - D.resultado[pen.i], quem = D.linhas.map((l) => ({ l, v: (l.valores[u.i] - l.valores[pen.i]) * l.sinal })).sort((x, y) => Math.abs(y.v) - Math.abs(x.v))[0];
    porque = { texto: `O resultado de ${mesCom(d, u.m)} ${dif > 0 ? 'subiu' : 'caiu'} ${mil(Math.abs(dif))} contra ${mesCom(d, pen.m)}; quem mais puxou foi `, forte: quem.l.nome, resto: ` (${quem.v >= 0 ? 'ajudou' : 'pesou'} ${mil(Math.abs(quem.v))}). Fonte: o extrato do Santander com o lado real de cada lançamento.`, mes: u.m }; }
  const todosAnos = variosAnos(M), custos = D.linhas.filter((l) => l.sinal < 0 && l.total !== 0);
  return { titulo: base === 'caixa' ? 'DRE de caixa' : 'DRE por competência', colunas: vis.map((m) => curtoMes(m, anos)), totalRotulo: de === 0 ? 'Período' : pl(vis.length, 'mês', 'meses'), linhas,
    resultado: { valores: resV.map((v) => ({ t: emMil(v), tom: v < 0 ? 'perigo' : 'pronto' })), total: emMil(resT), tom: resT < 0 ? 'perigo' : 'pronto', tend: tend(D.resultado, true) },
    margem: { valores: corte(D.margem).map(pct1), total: recT ? pct1((resT / recT) * 100) : '—' }, todos: M.length,
    // FN-5: pagar o cartão entra em Despesas gerais; a nota não diz mais que "transferência" fica fora.
    nota: `Em mil reais. ${base === 'caixa' ? 'De caixa: cada lançamento no dia em que passou no banco; o cartão entra pelo pagamento da fatura.' : 'Por competência: cada lançamento no mês a que se refere; o cartão entra pelos itens da fatura (quando lançados).'} Empréstimo, aporte e retirada de sócio ficam fora do resultado${D.fora.total ? ` (${mil(D.fora.total)} no período)` : ''}.`, porque,
    receita: { rotulos: M.map((m) => curtoMes(m, todosAnos)), series: [{ nome: 'Receita', valores: D.linhas.find((l) => l.id === 'receita')?.valores || [], cor: '2' }, { nome: 'Resultado', valores: D.resultado, cor: '1' }] as Serie[] },
    custos: { rotulos: M.map((m) => curtoMes(m, todosAnos)), series: custos.map((l, k) => ({ nome: l.nome, valores: l.valores.map((v) => Math.max(0, v)), cor: String((k + 1) % 6) })) as Serie[] } };
}

// ---------- Recorrente ----------
const VERBO = { novo: 'novo', expansao: 'aumentou', contracao: 'reduziu', perdido: 'saiu' }, TOM_DO_MOV = { novo: 'pronto', expansao: 'pronto', contracao: 'alerta', perdido: 'perigo' };
export function recorrente(d: Dados, mesTopo: string) {
  const R = an(d).recorrente, M = R.meses.filter((m) => m.mrr || m.mrr_anterior || m.movimentos.length || m.com_extrato); if (!M.length) return null;
  const ult = R.meses[R.meses.length - 1], temEst = R.mrr_estimado != null && R.mrr_estimado !== R.mrr, anos = variosAnos(M.map((m) => m.mes)), nEst = (R.estimados || []).length, semC = (R.cobertura?.sem_contrato || 0) > 0;
  const ltv = temEst ? R.ltv_estimado ?? null : R.ltv, vida = R.vida_media_meses;
  // FN-9: a cascata é do mês do topo quando ele está na série (antes era sempre o mês de hoje).
  const c = R.meses.find((m) => m.mes === mesTopo && !m.primeiro) || ult, antes = R.meses[R.meses.indexOf(c) - 1];
  const passo = (rotulo: string, v: number, total = false) => ({ rotulo, v, total, texto: total ? mil(v) : v ? comSinal(v).replace(',00', '') : '0' });
  return { numeros: [{ rotulo: 'MRR de contrato', valor: mil(R.mrr), sub: pl(ult?.ativos || 0, 'cliente com contrato', 'clientes com contrato'), tom: '' }, { rotulo: 'MRR estimado', valor: mil(temEst ? R.mrr_estimado! : R.mrr), sub: temEst ? 'contratos + o que entra todo mês pelo extrato' : 'igual ao de contrato', tom: '' },
      { rotulo: temEst ? 'Ticket estimado' : 'Ticket médio', valor: mil(temEst ? R.ticket_estimado || 0 : R.ticket), sub: temEst ? `de contrato: ${mil(R.ticket)}` : 'MRR ÷ clientes ativos', tom: '' },
      // FN-8: a vida média aparece com uma casa (7,4 meses não vira "7 meses").
      { rotulo: 'LTV', valor: ltv != null ? mil(ltv) : '—', sub: vida == null ? 'sem início de contrato para medir a vida média' : `ticket × vida média de ${String(Math.round(vida * 10) / 10).replace('.', ',')} ${vida === 1 ? 'mês' : 'meses'} (${pl(R.vidas_conhecidas, 'contrato', 'contratos')})`, tom: '' },
      { rotulo: 'Churn médio', valor: pct1(R.churn_medio_pct), sub: semC ? 'só dos contratos cadastrados' : 'receita perdida ÷ MRR do mês anterior', tom: R.churn_medio_pct > 5 ? 'perigo' : '' }],
    cobertura: semC && R.cobertura ? { forte: R.cobertura.texto, resto: R.cobertura.pct_receita != null ? ` · os contratos explicam ${R.cobertura.pct_receita}% da receita recente.` : '' } : null,
    serie: { rotulos: M.map((m) => curtoMes(m.mes, anos)), descricao: `MRR de ${nomeMes(M[0].mes)} a ${nomeMes(M[M.length - 1].mes)}`, series: [{ nome: 'MRR de contrato', valores: M.map((m) => m.mrr), cor: '1' }, ...(M.some((m) => m.recebido_sem_contrato) ? [{ nome: 'Com o que entrou sem contrato', valores: M.map((m) => m.com_extrato), cor: '2', tracejada: true }] : [])] as Serie[] },
    porque: `O MRR de contrato soma o valor por mês de cada contrato vigente (início, fim e reajuste respeitados). Quem saiu conta até o fim do contrato ou a saída registrada na Carteira. Fonte: contratos do Vybe OS.${temEst ? ` O estimado soma a isso a média, nos meses fechados do extrato, de quem paga sem contrato (${pl(nEst, 'cliente identificado', 'clientes identificados')}${R.sem_identificar ? ` e ${mil(R.sem_identificar)} de Pix ou boleto de cliente ainda sem dizer de quem` : ''}). Cliente sem contrato não aparece como novo nem perdido na cascata.` : ''}`,
    cascata: { titulo: `Cascata de ${mesCom(d, c.mes)}`, descricao: `De onde veio a mudança do MRR em ${nomeMes(c.mes)}`, passos: [passo(`MRR ${antes ? mes3(antes.mes) : 'antes'}`, c.mrr_anterior, true), passo('Novo', c.novo), passo('Expansão', c.expansao), passo('Contração', c.contracao), passo('Perdido', c.perdido), passo(`MRR ${mes3(c.mes)}`, c.mrr, true)] },
    mudou: R.meses.slice(1).reverse().flatMap((m) => m.movimentos.map((v, k) => ({ chave: `${m.mes}:${v.cliente_id}:${k}`, cliente_id: String(v.cliente_id), nome: v.cliente_nome, texto: `${VERBO[v.tipo]} em ${mesCom(d, m.mes)}`, valor: comSinal(v.valor), tom: TOM_DO_MOV[v.tipo] }))).slice(0, 14) };
}
export const SEM_RECORRENTE = 'Nenhum contrato com valor por mês. Cadastre os contratos em Clientes (valor, dia do vencimento, início e fim).';

// ---------- Margem ----------
export function margem(d: Dados) {
  const M = an(d).margem; if (!M.linhas.length) return null;
  const top = M.linhas.slice(0, 15), teto = Math.max(1, ...top.map((l) => Math.abs(l.margem))), anos = variosAnos(M.meses), maior = Math.max(1, ...top.flatMap((l) => l.por_mes.map((x) => Math.abs(x.margem)))), sr = M.sem_receita;
  const tom = (x: { receita: number; custo: number; margem: number }) => (!x.receita && !x.custo ? 'v' : x.margem === 0 ? '0' : `${x.margem > 0 ? 'p' : 'n'}${Math.max(1, Math.min(4, Math.ceil((Math.abs(x.margem) / maior) * 4)))}`);
  return { // FN-11: sem o nome da tabela do banco no texto.
    regra: `Margem = o que o cliente pagou − o custo direto dele (saídas e itens do cartão ligados a ele) − a parte dele no custo de equipe do mês. A parte da equipe é dividida ${M.regra.includes('pecas') ? 'pelas peças que cada cliente consumiu na produção (os conteúdos ligados a ele, não cancelados, pelo mês da veiculação)' : 'pela parte da receita de cada cliente (não há peças da produção registradas nesses meses)'}. Num mês sem peça, vale a parte da receita.`,
    ranking: top.map((l) => ({ id: String(l.cliente_id), nome: l.cliente_nome, valor: mil(l.margem), barra: Math.max(2, (Math.abs(l.margem) / teto) * 100), negativo: l.margem < 0, dica: `${l.margem_pct != null ? `${pct1(l.margem_pct)} · ` : ''}${pl(l.pecas, 'peça', 'peças')}` })),
    prejuizo: M.prejuizo.slice(0, 5).map((l) => ({ id: String(l.cliente_id), nome: l.cliente_nome, texto: `custou ${mil(soma([l.custo_direto, l.custo_equipe]))} e trouxe ${mil(l.receita)}`, valor: mil(l.margem) })),
    semReceita: sr.length ? `${sr.slice(0, 6).map((l) => l.cliente_nome).join(', ')}${sr.length > 6 ? ` e mais ${sr.length - 6}` : ''}: sem recebimento ligado ao cliente no extrato, então não ${sr.length === 1 ? 'entra' : 'entram'} como prejuízo. O pagamento pode estar entre as entradas sem cliente.` : '',
    calor: { meses: M.meses.map((m) => curtoMes(m, anos)), linhas: top.map((l) => ({ id: String(l.cliente_id), nome: l.cliente_nome, celulas: M.meses.map((m) => { const x = l.por_mes.find((p) => p.mes === m) || { receita: 0, custo: 0, margem: 0 }; return { mes: m, tom: tom(x), dica: `${l.cliente_nome} · ${nomeMes(m)}: ${tom(x) === 'v' ? 'sem dado' : rs(x.margem)}` }; }) })) },
    tabela: M.linhas.map((l) => ({ id: String(l.cliente_id), nome: l.cliente_nome, receita: mil(l.receita), direto: mil(l.custo_direto), equipe: mil(l.custo_equipe), margem: mil(l.margem), negativo: l.margem < 0, pct: pct1(l.margem_pct), pecas: String(l.pecas), porPeca: l.custo_por_peca != null ? rs(l.custo_por_peca) : '—' })) };
}
export const SEM_MARGEM = 'Nenhuma entrada ou saída ligada a cliente ainda. Ligue os recebimentos ao cliente no Movimento.';

// ---------- A receber ----------
const FAIXA_CURTA: Record<string, string> = { em_dia: 'Em dia', d30: '1 a 30d', d60: '31 a 60d', d90: '61 a 90d', d90mais: 'Mais de 90d' };
// FN-15: a cobrança é guardada em hora UTC; o dia mostrado é o da Bahia (UTC−3).
const diaDaBahia = (iso: string) => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t - 3 * 3600_000).toISOString().slice(0, 10) : iso.slice(0, 10); };
export function receber(d: Dados) {
  const G = an(d).aging, hoje = d.hoje || '';
  return { faixas: G.faixas.map((f) => ({ id: f.id, rotulo: f.nome, valor: mil(f.total), sub: pl(f.quantos, 'mensalidade', 'mensalidades'), tom: f.id !== 'em_dia' && f.total > 0 ? 'perigo' : '' })),
    grafico: { rotulos: G.faixas.map((f) => FAIXA_CURTA[f.id] || f.nome), series: [{ nome: 'A receber', valores: G.faixas.map((f) => f.total), cor: '4' }] as Serie[] },
    nota: `O vencimento é o dia do contrato de cada cliente (sem o dia cadastrado, o último dia do mês). Atraso médio de quem está vencido: ${pl(G.atraso_medio_dias || 0, 'dia', 'dias')}. Cliente sem contrato só aparece aqui se alguém marcou o mês em aberto: nada de vencido inventado.${G.vencido_incerto > 0 ? ` ${mil(G.vencido_incerto)} (${pl(G.incertos, 'mensalidade', 'mensalidades')}) pode já ter entrado: no mesmo mês há Pix ou boleto de cliente sem dizer de quem. Ligue a entrada ao cliente no Movimento para tirar a dúvida.` : ''}`,
    // FN-10: o que ainda não venceu diz "vence", não "venceu".
    itens: G.itens.map((i) => ({ chave: `${i.cliente_id}:${i.mes}`, item: i, cliente_id: String(i.cliente_id), nome: i.cliente_nome, texto: `${mesCom(d, i.mes)} · ${i.vence > hoje ? 'vence' : i.vence === hoje ? 'vence hoje,' : 'venceu'} ${diaCom(d, i.vence)}`,
      selo: i.incerto ? { texto: 'pode já ter entrado', tom: 'alerta' } : i.atraso_dias > 0 ? { texto: `${pl(i.atraso_dias, 'dia', 'dias')} de atraso`, tom: i.atraso_dias > 30 ? 'perigo' : 'alerta' } : { texto: 'em dia', tom: 'pronto' },
      cobrado: i.cobrado_em ? `cobrado ${dataCurta(diaDaBahia(i.cobrado_em))}${i.cobrado_por ? ` por ${i.cobrado_por.split(' ')[0]}` : ''}` : '', podeCobrar: i.atraso_dias > 0, valor: rs(i.valor) })) };
}
export const TEXTO_DO_COBRAR = '"Cobrar" só registra a cobrança e avisa os outros donos no Vybe OS. O VYBES não fala com o cliente sobre dinheiro: quem fala é um de vocês.';
export const corpoDeCobrar = (i: ItemAging) => ({ acao: 'cobrar', cliente_id: String(i.cliente_id), cliente_nome: i.cliente_nome, atraso_dias: Math.max(0, Math.round(i.atraso_dias)) });
export const perguntaDeCobrar = (i: ItemAging) => ({ titulo: `Registrar a cobrança de ${i.cliente_nome}?`, texto: `Fica anotado que você cobrou (${pl(i.atraso_dias, 'dia', 'dias')} de atraso) e os outros donos recebem o aviso no sino do Vybe OS. Nada é enviado ao cliente.`, confirmar: 'Registrar cobrança' });

// ---------- Orçamento ----------
export type Orcado = Record<string, string>;
const virgula = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2, useGrouping: false });
const grupos = (d: Dados) => an(d).orcamento.grupos?.length ? an(d).orcamento.grupos : A.GRUPOS_ORCAMENTO;
export const orcadoInicial = (d: Dados, mes: string): Orcado => Object.fromEntries(grupos(d).map((g) => { const v = an(d).orcamento.guardado?.[mes]?.[g]; return [g, v == null ? '' : virgula(v)]; }));
const mesAntes = (mes: string) => { const a = Number(mes.slice(0, 4)), m = Number(mes.slice(5, 7)); return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`; };
export function orcamento(d: Dados, mes: string) {
  const O = an(d).orcamento, R = A.orcadoReal(O.guardado || {}, d.transacoes || [], mes), ant = mesAntes(mes), temAnt = Boolean(O.guardado?.[ant] && Object.keys(O.guardado[ant]).length), ms = O.meses.filter((m) => m.tem_orcamento || m.real), anos = variosAnos(ms.map((m) => m.mes));
  const desvio = (l: { orcado: number; desvio: number; desvio_pct: number | null; sem_orcamento?: boolean }) => (l.sem_orcamento ? '—' : `${l.desvio > 0 ? '+' : ''}${mil(l.desvio)}${l.desvio_pct != null ? ` (${pctInt(l.desvio_pct)})` : ''}`);
  return { titulo: `Orçamento de ${mesCom(d, mes)}`, // Sempre os nove grupos, na ordem; o motor só devolve os que têm orçado ou realizado.
    linhas: grupos(d).map((g) => { const l = R.linhas.find((x) => x.grupo === g) || { grupo: g, orcado: 0, real: 0, desvio: 0, desvio_pct: null, estourou: false }, sem = O.guardado?.[mes]?.[g] == null; return { grupo: g, sugestao: O.sugestao?.[g] ? virgula(O.sugestao[g]) : '0', real: mil(l.real), desvio: desvio({ ...l, sem_orcamento: sem }), tom: sem ? '' : l.estourou ? 'perigo' : 'pronto', estourou: l.estourou }; }),
    // FN-12: o total leva o "+" e o percentual, como as linhas.
    total: { orcado: mil(R.orcado), real: mil(R.real), desvio: R.tem_orcamento ? desvio({ orcado: R.orcado, desvio: R.desvio, desvio_pct: R.orcado ? Math.round((R.desvio / R.orcado) * 100) : null }) : '—', tom: R.tem_orcamento ? (R.desvio > 0 ? 'perigo' : 'pronto') : '' },
    anterior: temAnt ? { mes: ant, nome: mesCom(d, ant) } : null, nota: `O realizado é o que saiu do banco no mês, pelo grupo da categoria. O cinza no campo é a média dos meses fechados (${confianca(an(d).confianca).texto}).`,
    porque: R.estourados.length ? { texto: `${R.estourados.map((l) => `${l.grupo} passou ${mil(l.desvio)}`).join(', ')} do orçado em ${mesCom(d, mes)}.`, mes } : null,
    // FN-21: o mês leva o ano quando o gráfico atravessa a virada.
    grafico: { rotulos: ms.map((m) => curtoMes(m.mes, anos)), series: [{ nome: 'Orçado', valores: ms.map((m) => (m.tem_orcamento ? m.orcado : null)), cor: 'resto' }, { nome: 'Realizado', valores: ms.map((m) => m.real), cor: '1' }] as Serie[] } };
}
export const mudou = (d: Dados, mes: string, f: Orcado) => { const i = orcadoInicial(d, mes); return Object.keys(i).some((g) => (f[g] || '').trim() !== i[g]); };
export const usarMedia = (d: Dados, f: Orcado): Orcado => Object.fromEntries(Object.entries(f).map(([g, v]) => [g, v.trim() ? v : an(d).orcamento.sugestao?.[g] ? virgula(an(d).orcamento.sugestao[g]) : v]));
export function recusaDoOrcamento(f: Orcado): string { for (const [g, v] of Object.entries(f)) { if (!v.trim()) continue; const n = num(v); if (!(n >= 0) || n > 10_000_000 || !/^[\d.,\s]+$/.test(v)) return `Valor inválido em ${g}.`; } return ''; }
export const corpoDoOrcamento = (mes: string, f: Orcado) => ({ acao: 'orcamento_salvar', mes, grupos: Object.fromEntries(Object.entries(f).filter(([, v]) => v.trim()).map(([g, v]) => [g, num(v)])) });
export const avisoDoOrcamento = (f: Orcado) => (Object.values(f).some((v) => v.trim()) ? 'Orçamento salvo.' : 'Orçamento do mês apagado.');
// FN-14: o ajuste fora de −90% a 300% é recusado na tela (o servidor cortava sem avisar).
export const recusaDaCopia = (pct: string) => { const n = pct.trim() ? num(pct.replace('-', '')) * (pct.trim().startsWith('-') ? -1 : 1) : 0; return !Number.isFinite(n) || n < -90 || n > 300 ? 'O ajuste vai de -90% a 300%.' : ''; };
export const corpoDaCopia = (de: string, para: string, pct: string) => ({ acao: 'orcamento_copiar', de, para, pct: pct.trim() ? num(pct.replace('-', '')) * (pct.trim().startsWith('-') ? -1 : 1) : 0 });

// ---------- Histórico ----------
const NO_ANO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function historico(d: Dados) {
  const H = an(d).historico; if (!H.linhas.length) return null; const anos = variosAnos(H.linhas.map((l) => l.mes)), temAno = H.linhas.some((l) => l.vs_ano_anterior);
  return { titulo: `Todo o período · ${pl(H.meses, 'mês', 'meses')} de extrato`, serie: { rotulos: H.linhas.map((l) => curtoMes(l.mes, anos)), descricao: `Entradas, saídas e resultado de ${nomeMes(H.de)} a ${nomeMes(H.ate)}`, series: [{ nome: 'Entrou', valores: H.linhas.map((l) => l.entradas), cor: '2' }, { nome: 'Saiu', valores: H.linhas.map((l) => l.saidas), cor: '5' }, { nome: 'Resultado', valores: H.linhas.map((l) => l.resultado), cor: '1' }] as Serie[] },
    sazonalidade: H.sazonalidade ? { rotulos: H.sazonalidade.map((s) => NO_ANO[s.mes_do_ano - 1]), series: [{ nome: 'Entra (média)', valores: H.sazonalidade.map((s) => s.entradas), cor: '2' }, { nome: 'Sai (média)', valores: H.sazonalidade.map((s) => s.saidas), cor: '5' }] as Serie[] } : null, aviso: H.sazonalidade ? '' : H.aviso_12 || '', temAno,
    tabela: H.linhas.slice().reverse().map((l) => ({ mes: l.mes, nome: nomeMes(l.mes), entrou: mil(l.entradas), saiu: mil(l.saidas), resultado: mil(l.resultado), negativo: l.resultado < 0, entradas: pctInt(l.vs_anterior?.entradas), saidas: pctInt(l.vs_anterior?.saidas), ano: l.vs_ano_anterior?.entradas != null ? `${pctInt(l.vs_ano_anterior.entradas)} entradas` : '—' })) };
}
export const AJUDA = 'Só os quatro donos. Os cinco números de cima valem para todo o extrato e cada um abre a subaba (ou a tela) onde ele se explica. Só o Orçamento segue o mês do topo; na Recorrente, a cascata também. A etiqueta de confiança diz quanto histórico as contas usaram.';
