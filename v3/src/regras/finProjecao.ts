// FINANÇAS › PROJEÇÃO (rota `fin_projecao`; inventário v3/inventario/financas-analise-projecao-fechamento.md §4, §8.2,
// §8.3 e §9.13): três cenários para 12 meses, o "E se", o ponto de equilíbrio, os cenários guardados e as metas. A
// projeção sem mudança vem do servidor; com "E se" é refeita aqui pelo motor oficial (A.projecao3). Acidentes
// corrigidos (FJ-n do inventário) estão marcados no ponto.
import { pl } from './clientes.ts';
import { A } from './financeiroOficial.ts';
import { confianca, curtoMes, pct1, type Confianca, type Serie } from './finAnalise.ts';
import { dataCurta, mil, nomeMes, soMes } from './finHoje.ts';
import { num } from './pacotes.ts';

type MesPj = { mes: string; saldo: number };
type Cen = { meses: MesPj[]; saldo_final: number; primeiro_dia_negativo: string | null; folego_meses: number | null; menor_saldo: number };
type Premissas = { variaveis_base: number; variaveis_alto: number; variaveis_alto_regra?: string; saidas_historicas_media?: number | null; saidas_projetadas_base?: number; combinados_detalhe?: { identificados: number; embutidos: number; novos: number; valor_novos: number } | null; atraso_medio_dias: number; em_risco: string[]; pipeline: number; pipeline_ponderado: number; meses_base: string[];
  receita?: { media_recente: number; contratos: number; estimados: number; clientes_estimados: number; outras: number; deduzido: number; saiu: number; complemento: number; projetada: number } | null; cobertura?: { sem_contrato: number; pct_receita: number | null; texto: string } | null; maior_cliente?: { cliente_id: string; cliente_nome: string; valor: number; estimado: boolean } | null };
export type Pj = { meses: string[]; pessimista: Cen; base: Cen; otimista: Cen; confianca: Confianca; premissas: Premissas; receita_base?: { estimados?: { cliente_id: string; cliente_nome: string; media: number }[] } };
export type Guardado = { id: string; nome: string; contratar?: { salario: number; a_partir: number; nome?: string }[]; aumentar?: { cliente_id: string; pct: number; a_partir: number; cliente_nome?: string }[]; perder_maior?: boolean; perder_maior_a_partir?: number; ajuste_entradas_pct?: number; cortes?: unknown[]; economias?: unknown[]; clientes_novos?: unknown[]; clientes_perdidos?: unknown[]; gastos_novos?: unknown[] };
type Meta = { id: 'mrr' | 'margem' | 'caixa'; nome: string; meta: number; atual: number | null; falta: number | null; ok: boolean; pct?: number; unidade?: string };
type Contrato = { cliente_id: string; cliente_nome: string; valor_mensal: number; ativo: boolean };
type Equilibrio = { mrr: number; custo_fixo: number; custo_total: number; cobre_fixo: boolean; cobre_total: boolean; falta_fixo: number; falta_total: number; pct_do_fixo: number | null; mrr_contrato: number; estimado: boolean };
export type Dados = { hoje?: string; transacoes?: { banco: { data: string; saldo?: number | null } }[]; fixos?: object[]; salarios?: object; pessoas?: object[]; cartao?: { itens?: object[] }; projecao?: { cenarios?: Guardado[] };
  analise?: { projecao: Pj; meses_base: string[]; contratos: Contrato[]; clientes_ativos?: object[] | null; risco: string[]; pipeline: object[]; atraso_medio_dias: number | null; equilibrio: Equilibrio; metas: Meta[]; metas_guardadas?: { mrr?: number | null; margem_pct?: number | null; caixa_minimo?: number | null } } };

const an = (d: Dados) => d.analise!, diaComAno = (iso: string) => `${dataCurta(iso)}/${iso.slice(2, 4)}`, variosAnos = (l: string[]) => new Set(l.map((m) => m.slice(0, 4))).size > 1;
export const temExtrato = (d: Dados) => (d.transacoes || []).length > 0;
export const VAZIO = 'Importe o extrato da conta PJ para ver a projeção em três cenários.';

// ---------- o "E se" ----------
export type Ese = { id: string; nome: string; contratar: { salario: string; a_partir: number }[]; aumentar: { cliente_id: string; pct: string; a_partir: number }[]; perder_maior: boolean; perder_maior_a_partir: number; ajuste: string };
export const ESE_LIMPO: Ese = { id: '', nome: '', contratar: [], aumentar: [], perder_maior: false, perder_maior_a_partir: 1, ajuste: '' };
const comSinalDe = (t: string) => { const s = t.trim(); return s ? num(s.replace(/^[-−+]/, '')) * (/^[-−]/.test(s) ? -1 : 1) : 0; };
export function clientesDoEse(d: Dados) { const com = an(d).contratos.filter((c) => c.ativo && c.valor_mensal > 0);
  return [...com.map((c) => ({ id: String(c.cliente_id), nome: c.cliente_nome, puro: c.cliente_nome })), ...(an(d).projecao.receita_base?.estimados || []).filter((e) => !com.some((k) => String(k.cliente_id) === String(e.cliente_id))).map((e) => ({ id: String(e.cliente_id), nome: `${e.cliente_nome} (sem contrato)`, puro: e.cliente_nome }))]; }
export function maiorCliente(d: Dados): string { const m = an(d).projecao.premissas.maior_cliente; return m ? `${m.cliente_nome} (${mil(m.valor)}/mês${m.estimado ? ', média do extrato' : ''})` : ''; }
export const mesesDoEse = (d: Dados) => { const ms = an(d).projecao.meses, anos = variosAnos(ms); return ms.map((m, k) => ({ valor: k + 1, nome: curtoMes(m, anos) })); };
// O que vai para a conta e para o servidor: contratação só com salário, aumento só com cliente e % (negativo reduz).
// FJ-11: o nome do cliente vai junto mesmo quando ele não tem contrato.
export function cenarioDe(d: Dados, f: Ese) { const cl = clientesDoEse(d);
  return { contratar: f.contratar.filter((x) => num(x.salario) > 0).map((x) => ({ salario: num(x.salario), a_partir: x.a_partir })), aumentar: f.aumentar.filter((x) => x.cliente_id && comSinalDe(x.pct)).map((x) => ({ cliente_id: x.cliente_id, pct: comSinalDe(x.pct), a_partir: x.a_partir, cliente_nome: cl.find((c) => c.id === x.cliente_id)?.puro || '' })),
    perder_maior: f.perder_maior, perder_maior_a_partir: f.perder_maior_a_partir, ajuste_entradas_pct: comSinalDe(f.ajuste) }; }
type Limpo = ReturnType<typeof cenarioDe>;
export const mexeu = (c: Limpo) => Boolean(c.contratar.length || c.aumentar.length || c.perder_maior || c.ajuste_entradas_pct);
// FJ-17: os limites do servidor valem já na simulação (antes, 500% simulava 500% e era guardado como 300%).
export function recusaDoEse(c: Limpo): string { const fora = (n: number) => !Number.isFinite(n) || n < -100 || n > 300;
  return c.contratar.length > 10 ? 'No máximo 10 contratações por cenário.' : c.aumentar.length > 30 ? 'No máximo 30 aumentos por cenário.' : c.aumentar.some((x) => fora(x.pct)) ? 'O aumento vai de -100% a 300%.' : fora(c.ajuste_entradas_pct) ? 'O ajuste das entradas vai de -100% a 300%.' : ''; }
export const nomeDoCenario = (f: Ese, c: Limpo) => (f.nome.trim() || [c.contratar.length ? `contratar ${c.contratar.length}` : '', c.aumentar.length ? `aumentar ${c.aumentar.length}` : '', c.perder_maior ? 'perder o maior' : '', c.ajuste_entradas_pct ? `entradas ${virgula(c.ajuste_entradas_pct)}%` : ''].filter(Boolean).join(', ')).slice(0, 60);
// FJ-8: guardar depois de "abrir" atualiza o mesmo cenário (o id vai junto); "como novo" cria outro.
export const corpoDeGuardar = (f: Ese, c: Limpo, comoNovo = false) => ({ acao: 'cenario_salvar', cenario: { ...(f.id && !comoNovo ? { id: f.id } : {}), nome: nomeDoCenario(f, c), ...c } });
export const corpoDeApagar = (id: string) => ({ acao: 'cenario_remover', id });
const virgula = (v: number) => String(v).replace('.', ',');
export const eseDe = (g: Guardado): Ese => ({ id: g.id, nome: g.nome || '', contratar: (g.contratar || []).map((x) => ({ salario: virgula(x.salario), a_partir: x.a_partir || 1 })), aumentar: (g.aumentar || []).map((x) => ({ cliente_id: String(x.cliente_id), pct: virgula(x.pct), a_partir: x.a_partir || 1 })), perder_maior: Boolean(g.perder_maior), perder_maior_a_partir: g.perder_maior_a_partir || 1, ajuste: g.ajuste_entradas_pct ? virgula(g.ajuste_entradas_pct) : '' });

// ---------- a conta ----------
const ultimoSaldo = (d: Dados) => (d.transacoes || []).filter((t) => t.banco.saldo != null).sort((a, b) => a.banco.data.localeCompare(b.banco.data)).slice(-1)[0]?.banco.saldo || 0;
export function projetar(d: Dados, cenario: object): Pj { const a = an(d);
  return A.projecao3({ hoje: d.hoje, saldo_hoje: ultimoSaldo(d), lista: d.transacoes || [], meses_base: a.meses_base, contratos: a.contratos.filter((c) => c.ativo && c.valor_mensal > 0), clientes_ativos: a.clientes_ativos || null, fixos: d.fixos || [], salarios: d.salarios || {}, pessoas: d.pessoas || [], itensCartao: d.cartao?.itens || [], risco: a.risco, pipeline: a.pipeline, atraso_medio: a.atraso_medio_dias ?? 10, horizonte: 12, cenario }) as Pj; }
// FJ-2: com "E se", a comparação é entre duas contas feitas aqui (com e sem o cenário); assim a diferença é só o cenário.
export function contas(d: Dados, f: Ese) { const c = cenarioDe(d, f), m = mexeu(c) && !recusaDoEse(c); return { cenario: c, mexeu: m, pj: m ? projetar(d, c) : an(d).projecao, sem: m ? projetar(d, {}) : null }; }

const folego = (s: Cen) => (s.folego_meses == null ? '12+ meses' : pl(s.folego_meses, 'mês', 'meses'));
// FJ-4 e FJ-5: qualquer mês que fecha negativo no base aparece no laranja, e a frase não quebra sem o dia.
export function laranja(pj: Pj): { texto: string; tom: string } { const b = pj.base, p = pj.pessimista;
  if (b.folego_meses != null) return { tom: b.folego_meses < 3 ? 'perigo' : 'alerta', texto: `No cenário base o caixa fica negativo em ${b.primeiro_dia_negativo ? diaComAno(b.primeiro_dia_negativo) : nomeMes(pj.meses[b.folego_meses] || pj.meses[0])}. Faltam ${mil(Math.abs(b.menor_saldo))} até lá.` };
  if (b.primeiro_dia_negativo) return { tom: 'alerta', texto: `No cenário base o caixa fica negativo em ${diaComAno(b.primeiro_dia_negativo)} e se recupera antes do fim do mês. Faltam ${mil(Math.abs(b.menor_saldo))} nesse dia.` };
  return p.primeiro_dia_negativo ? { tom: 'alerta', texto: `O base aguenta os 12 meses, mas no pessimista o caixa fica negativo em ${diaComAno(p.primeiro_dia_negativo)}.` } : { tom: '', texto: 'Nos três cenários o caixa aguenta os próximos 12 meses.' }; }
// FJ-3: negativo no meio do mês com o mês fechando positivo é dito com as duas partes.
export const cenarios = (pj: Pj) => ([['pessimista', 'Pessimista'], ['base', 'Base'], ['otimista', 'Otimista']] as const).map(([k, nome]) => { const s = pj[k];
  return { id: k, nome, saldo: mil(s.saldo_final), negativo: s.saldo_final < 0, quando: s.primeiro_dia_negativo ? `negativo em ${diaComAno(s.primeiro_dia_negativo)}${s.folego_meses == null ? ', mas todo mês fecha positivo' : ''}` : 'não fica negativo em 12 meses', folego: `fôlego: ${folego(s)} · menor saldo ${mil(s.menor_saldo)}` }; });
export function grafico(pj: Pj, sem: Pj | null) { const anos = variosAnos(pj.meses), v = (c: Cen) => c.meses.map((m) => m.saldo);
  return { rotulos: pj.meses.map((m) => curtoMes(m, anos)), descricao: 'Saldo no fim de cada mês: base, pessimista e otimista', series: [{ nome: 'Base', valores: v(pj.base), cor: '1' }, ...(sem ? [{ nome: 'Base sem o "E se"', valores: v(sem.base), cor: '0', tracejada: true }] : []), { nome: 'Pessimista', valores: v(pj.pessimista), cor: '5', tracejada: true }, { nome: 'Otimista', valores: v(pj.otimista), cor: '2', tracejada: true }] as Serie[] }; }

export function premissas(d: Dados, pj: Pj): { forte: string; texto: string }[] { const pr = pj.premissas, r = pr.receita, cb = pr.combinados_detalhe, nComb = cb ? cb.identificados + cb.embutidos + cb.novos : 0, c = confianca(pj.confianca), motivo = pj.confianca.motivo;
  return [{ forte: 'Base:', texto: `contratos ativos no dia do vencimento de cada um (fim e reajuste respeitados), cliente sem contrato no dia em que costuma pagar, os gastos fixos no dia deles, os combinados do time no dia em que o extrato mostra o pagamento (sem pagamento ligado à pessoa, espalhados como no histórico) e a média do variável (${mil(pr.variaveis_base)}/mês).` },
    ...(r ? [{ forte: 'Receita da base:', texto: `${mil(r.projetada)}/mês, contra ${mil(r.media_recente)} de média real recente: contratos ${mil(r.contratos)}${r.clientes_estimados ? `, ${pl(r.clientes_estimados, 'cliente sem contrato', 'clientes sem contrato')} pela média de cada um no extrato ${mil(r.estimados)} (estimado pelo extrato)` : ''}, e ${mil(r.outras)} das entradas sem cliente identificado e outras entradas, pela média${r.deduzido ? ` (já sem ${mil(r.deduzido)} de mensalidade de contrato que não aparece ligada ao cliente)` : ''}${r.complemento ? `; mais ${mil(r.complemento)} de complemento para não ficar abaixo de 90% da média recente` : ''}${r.saiu ? `. Fora: ${mil(r.saiu)}/mês de quem saiu` : ''}.` }] : []),
    ...(pr.saidas_historicas_media != null ? [{ forte: 'Saídas do base:', texto: `${mil(pr.saidas_projetadas_base || 0)}/mês, contra ${mil(pr.saidas_historicas_media)} de média real nos meses da base.${nComb && cb ? ` Combinados do time: ${pl(cb.identificados, 'identificado', 'identificados')} no extrato e ${pl(cb.embutidos, 'considerado embutido', 'considerados embutidos')} no histórico (sem pagamento ligado à pessoa, não somam duas vezes)${cb.novos ? `; ${pl(cb.novos, 'novo', 'novos')} depois da base, ${mil(cb.valor_novos)}/mês por cima` : ''}.` : ''}` }] : []),
    { forte: 'Pessimista:', texto: `o que vem pela média do extrato entra 15% menor, os clientes com contrato pagam ${pl(pr.atraso_medio_dias, 'dia', 'dias')} depois do vencimento (o atraso médio${an(d).atraso_medio_dias == null ? ' ainda não medido; uso 10 dias' : ' medido no extrato'}), ${pr.em_risco.length ? `${pl(pr.em_risco.length, 'cliente em risco alto sai', 'clientes em risco alto saem')} a partir do mês que vem` : 'nenhum cliente em risco alto na Carteira'}, e o variável fica no alto (${mil(pr.variaveis_alto)}/mês, ${pr.variaveis_alto_regra || 'percentil 80'}).` },
    { forte: 'Otimista:', texto: `o funil do Comercial ponderado pela chance de cada etapa (${pl(pr.pipeline, 'oportunidade', 'oportunidades')}, ${mil(pr.pipeline_ponderado)}/mês) entra a partir do mês que vem.` },
    { forte: 'Meses usados de base:', texto: `${pr.meses_base.length ? pr.meses_base.map((m) => (variosAnos(pr.meses_base) ? curtoMes(m, true) : soMes(m))).join(', ') : 'nenhum fechado ainda'}. ${c.texto}.${motivo ? ` A confiança é ${pj.confianca.nivel === 'media' ? 'média' : pj.confianca.nivel} porque ${motivo}.` : ''}` }]; }
export const cobertura = (pj: Pj) => { const c = pj.premissas.cobertura; return c && c.sem_contrato > 0 ? { forte: c.texto, resto: c.pct_receita != null ? ` · os contratos explicam ${c.pct_receita}% da receita recente.` : '' } : null; };

// ---------- ponto de equilíbrio (FJ-15: não muda com o "E se", e a tela diz) ----------
export function equilibrio(d: Dados) { const e = an(d).equilibrio;
  return { minis: [{ rotulo: e.estimado ? 'MRR estimado' : 'MRR', valor: mil(e.mrr), sub: e.estimado ? `de contrato: ${mil(e.mrr_contrato)}` : '' }, { rotulo: 'Custo fixo por mês', valor: mil(e.custo_fixo), sub: '' }, { rotulo: 'Com o variável', valor: mil(e.custo_total), sub: '' }],
    frase: e.cobre_total ? `O MRR cobre o fixo e o variável médio, com ${mil(e.mrr - e.custo_total)} de folga por mês.` : e.cobre_fixo ? `O MRR cobre o custo fixo, mas faltam ${mil(e.falta_total)} por mês para cobrir também o variável médio.` : `Faltam ${mil(e.falta_fixo)} de MRR por mês só para cobrir o custo fixo (gastos fixos + combinados do time).`,
    barra: e.pct_do_fixo != null ? { pct: Math.min(100, Math.max(0, e.pct_do_fixo)), texto: `O MRR é ${e.pct_do_fixo}% do custo fixo.` } : null, nota: 'Vale para hoje: não muda com o "E se".' }; }

// ---------- cenários guardados ----------
const temNovo = (g: Guardado) => Boolean(g.contratar?.length || g.aumentar?.length || g.perder_maior || g.ajuste_entradas_pct), temAntigo = (g: Guardado) => Boolean(g.cortes?.length || g.economias?.length || g.clientes_novos?.length || g.clientes_perdidos?.length || g.gastos_novos?.length);
// FJ-6: cenário do "E se" antigo aparece marcado e sem "abrir" (os campos dele não têm controle nesta tela).
export function guardados(d: Dados) { const l = (d.projecao?.cenarios || []).filter((g) => temNovo(g) || temAntigo(g)); if (!l.length) return null; const ms = an(d).projecao.meses;
  const linha = (nome: string, p: Pj, g?: Guardado) => ({ id: g?.id || '', nome, antigo: g ? temAntigo(g) : false, abre: g ? temNovo(g) : false, saldo: mil(p.base.saldo_final), negativo: p.base.saldo_final < 0, menor: mil(p.base.menor_saldo), folego: folego(p.base), dia: p.base.primeiro_dia_negativo ? diaComAno(p.base.primeiro_dia_negativo) : '—' });
  return { coluna: `Saldo em ${curtoMes(ms[ms.length - 1], true)}`, linhas: [linha('Sem mudança', projetar(d, {})), ...l.map((g) => linha(g.nome || 'sem nome', projetar(d, g), g))] }; }
export const guardadoDe = (d: Dados, id: string) => (d.projecao?.cenarios || []).find((g) => g.id === id) || null;
export const SEM_GUARDADOS = 'Nenhum cenário guardado. Monte um "E se" e guarde para comparar lado a lado.';

// ---------- metas ----------
export type MetasForm = { mrr: string; margem_pct: string; caixa_minimo: string };
const CAMPOS = [['mrr', 'MRR por mês (R$)', 'mrr'], ['margem_pct', 'Margem (%)', 'margem'], ['caixa_minimo', 'Caixa mínimo (R$)', 'caixa']] as const;
export const metasIniciais = (d: Dados): MetasForm => { const g = an(d).metas_guardadas || {}, t = (v?: number | null) => (v == null ? '' : virgula(v)); return { mrr: t(g.mrr), margem_pct: t(g.margem_pct), caixa_minimo: t(g.caixa_minimo) }; };
export function metas(d: Dados) { return CAMPOS.map(([campo, rotulo, id]) => { const m = an(d).metas.find((x) => x.id === id), pc = m?.unidade === '%';
  // FJ-13: sem margem para medir, diz isso (antes: "falta null pontos"). FJ-14: no caixa, o "hoje" é o menor saldo projetado.
  return { campo, rotulo, barra: m ? { pct: Math.max(0, Math.min(100, m.pct ?? (m.ok ? 100 : m.meta ? Math.round(((m.atual || 0) / m.meta) * 100) : 0))), ok: m.ok } : null,
    texto: !m ? '' : `${m.ok ? 'meta batida' : m.falta == null ? 'sem margem para medir ainda' : `falta ${pc ? `${virgula(m.falta)} ${m.falta === 1 ? 'ponto' : 'pontos'}` : mil(m.falta)}`} · ${id === 'caixa' ? 'menor saldo projetado' : 'hoje'} ${pc ? pct1(m.atual) : mil(m.atual || 0)}` }; }); }
// FJ-16: meta negativa de MRR ou de caixa não é aceita (o servidor guardava e não mostrava).
export function recusaDasMetas(f: MetasForm): string { for (const [campo, rotulo] of CAMPOS) { const t = f[campo].trim(); if (!t) continue; const n = comSinalDe(t); if (!/^[-−+]?[\d.,\s]+$/.test(t) || !Number.isFinite(n)) return `Valor inválido em ${rotulo}.`;
    if (campo === 'margem_pct' ? n < -100 || n > 100 : n <= 0 || n > 100_000_000) return campo === 'margem_pct' ? 'A meta de margem vai de -100% a 100%.' : `${rotulo}: informe um valor maior que zero, ou deixe vazio para tirar a meta.`; } return ''; }
export const corpoDasMetas = (f: MetasForm) => ({ acao: 'meta_salvar', metas: Object.fromEntries(CAMPOS.map(([campo]) => [campo, f[campo].trim() ? comSinalDe(f[campo]) : ''])) });
export const NOTA_DAS_METAS = 'Salvar grava as três: campo vazio tira a meta. Caixa mínimo é comparado com o menor saldo do cenário base em 12 meses.';
export const AJUDA = 'Só os quatro donos. Três cenários para os próximos 12 meses, dia a dia, a partir do saldo de hoje no extrato. O "E se" é só simulação e vale para os três cenários; o ponto de equilíbrio e as metas não mudam com ele. O mês do topo não muda esta tela: a projeção começa sempre no mês de hoje.';
