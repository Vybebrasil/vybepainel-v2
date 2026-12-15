// FINANÇAS › HOJE (rota `fin_hoje`; inventário v3/inventario/financas-hoje-movimento.md §3 a §5): o que entrou, o que
// falta entrar, o que já pagou e o que falta pagar no mês do topo; como o mês fecha; os próximos dias; os gráficos do
// período e os pontos de atenção. Os números das colunas, da conta e dos dias vêm da conta oficial (`hojeDoMes`); aqui
// fica o que a tela monta em cima deles. A tela não grava nada. Só os donos leem.
import { pl } from './clientes.ts';
import { A, X, type Categoria, type GrupoDoHoje, type HojeDoMes, type ItemPrevisto } from './financeiroOficial.ts';

export type Transacao = { id: string; banco: { data: string; valor: number; saldo?: number | null; historico?: string; contraparte?: string }; real: { categoria?: string; conferido?: boolean; descricao?: string; partes?: unknown[] } };
export type Achado = { g?: number; id?: string; rot: string; det?: string; impacto?: number; texto?: string; aba?: string; sub?: string };
export type Fin = { hoje?: string; meses?: string[]; categorias?: Categoria[]; transacoes?: Transacao[]; serie?: { mes: string; entradas: number; saidas: number; cartao?: number }[]; clientes?: object[];
  por_cliente?: { linhas?: { cliente_id: string; cliente_nome: string; total_aberto: number }[] }; fixos?: object[]; cartao?: { itens?: { categoria?: string }[]; pagamentos_sem_fatura?: unknown[] };
  projecao?: { base?: { saldo_hoje?: number | null; meses_usados?: string[] } }; contas_pessoas?: { vale?: number }[]; vorcaro?: { propostas?: { estado?: string }[] };
  analise?: { extrato_parado?: { ultimo?: string; dias?: number; parado?: boolean }; achados?: Achado[]; aging?: { itens?: { cliente_id: string; valor: number; incerto?: boolean }[] } } };

// ── formatos (§1.10) ──
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], SEM3 = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const rs = (v: number) => `${v < 0 ? '-' : ''}R$ ${Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const mil = (v: number) => { const a = Math.abs(v), s = v < 0 ? '-' : ''; return a >= 1000 ? `${s}R$ ${(Math.round(a / 100) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : `${s}R$ ${Math.round(a)}`; };
const semRs = (v: number) => mil(v).replace('R$ ', '');
export const soMes = (m: string) => MES[Number(m.slice(5, 7)) - 1] || '', nomeMes = (m: string) => `${soMes(m)} de ${m.slice(0, 4)}`, mes3 = (m: string) => soMes(m).slice(0, 3);
export const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const semana = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
export const diaLongo = (iso: string, comSemana = false) => `${Number(iso.slice(8, 10))} de ${soMes(iso)}${comSemana ? ` · ${SEMANA[semana(iso)]}` : ''}`;
const fimDoMes = (m: string) => `${m}-${String(new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate()).padStart(2, '0')}`;

// ── o mês do topo: os meses com lançamento mais o de hoje (vale para as oito telas de Finanças) ──
export function mesesDoTopo(d: Fin): string[] { const h = (d.hoje || '').slice(0, 7); return [...new Set([...(d.meses || []), ...(h ? [h] : [])])].sort(); }
// O mês inicial é o de hoje (no sistema atual era o último da lista, que podia ser um mês futuro lançado à mão).
export const mesInicial = (d: Fin) => { const l = mesesDoTopo(d), h = (d.hoje || '').slice(0, 7); return l.includes(h) ? h : l[l.length - 1] || h; };
export const vizinhos = (d: Fin, mes: string) => { const l = mesesDoTopo(d), k = l.indexOf(mes); return { antes: k > 0 ? l[k - 1] : '', depois: k >= 0 && k < l.length - 1 ? l[k + 1] : '' }; };
export const hojeDoMes = (d: Fin, mes: string): HojeDoMes => A.hojeDoMes(d, { mes, dias: 15 });

// ── a faixa do Vorcaro e o extrato parado (§3.1) ──
export type Faixa = { caso: 'vazio' | 'conferir' | 'achado' | 'nada'; texto: string; botao: string; aba?: string; chip?: string; sub?: string };
export function faixa(d: Fin): Faixa {
  const l = d.transacoes || [], sem = l.filter((t) => !t.real.conferido), pend = (d.vorcaro?.propostas || []).filter((p) => p.estado === 'pendente').length, a = (d.analise?.achados || []).find((x) => x.id !== 'extrato_parado');
  if (!l.length) return { caso: 'vazio', texto: 'Ainda sem extrato. Importe o extrato da conta PJ do Santander (OFX, CSV ou Excel) e eu digo para onde foi cada lançamento.', botao: 'Importar extrato', aba: 'fin_movimento' };
  if (sem.length || pend) { const pronta = sem.filter((t) => t.real.categoria && t.real.categoria !== 'a_classificar').length;
    return { caso: 'conferir', texto: [sem.length ? `${pl(sem.length, 'lançamento', 'lançamentos')} para conferir${pronta ? ` (${pronta} com sugestão pronta)` : ''}` : '', pend ? `${pend} ${pend === 1 ? 'chegou' : 'chegaram'} pelo grupo Vybe Financeiro` : ''].filter(Boolean).join(' · '), botao: 'Conferir', aba: 'fin_movimento', chip: 'conferir' }; }
  if (a) return { caso: 'achado', texto: a.texto || a.rot, botao: a.aba ? 'Ver' : '', aba: a.aba ? abaDe(a.aba) : undefined, sub: a.sub };
  return { caso: 'nada', texto: 'Tudo conferido. Nada pedindo decisão agora.', botao: '' };
}
export function parado(d: Fin): { titulo: string; texto: string; apartir: string } | null {
  const p = d.analise?.extrato_parado; if (!p?.parado || !p.ultimo) return null;
  const seguinte = new Date(new Date(`${p.ultimo}T12:00:00Z`).getTime() + 864e5).toISOString().slice(0, 10);
  return { titulo: `Extrato parado há ${pl(p.dias || 0, 'dia', 'dias')}`, texto: `último dia do banco ${dataCurta(p.ultimo)}: saldo e previsto são estimativa`, apartir: dataCurta(seguinte) };
}
export const passosDoExtrato = (apartir: string) => ['Entre no Santander Empresas (internet banking ou app) da conta PJ.', `Abra Conta corrente › Extrato e escolha o período a partir de ${apartir} até hoje.`, 'Exporte em OFX (Money/Quicken) ou, se não tiver, em CSV ou Excel (.xlsx).', 'Volte ao Movimento e toque em Importar extrato: a prévia mostra o que entra antes de gravar, e o que já estava não duplica.'];

// ── para onde cada coisa leva (as outras telas de Finanças) ──
export type Destino = { aba: string; busca?: string; chip?: string; grupo?: string; cat?: string; mes?: string; cliente?: string; pessoa?: string; fixo?: string; sub?: string; lancamento?: string };
const ABA: Record<string, string> = { projecao: 'fin_projecao', extrato: 'fin_movimento', clientes_mes: 'fin_clientes', fixos: 'fin_movimento', cartao: 'fin_movimento', vales: 'fin_pessoas', fechamento: 'fin_fechamento', analise: 'fin_analise' };
const abaDe = (a: string) => (a.startsWith('fin_') ? a : ABA[a] || 'fin_movimento');
export const destinoDoGrupo = (lado: 'entra' | 'sai', g: GrupoDoHoje): Destino => (g.ir?.fx === 'fe-cli' ? { aba: 'fin_clientes', cliente: g.ir.valor } : g.ir?.fx === 'fe-grupo' ? { aba: 'fin_movimento', chip: 'todos', grupo: g.ir.valor } : { aba: 'fin_movimento', chip: g.ir?.chip || (lado === 'entra' ? 'entradas' : 'saidas') });
export const destinoDoItem = (i: ItemPrevisto): Destino => (i.tipo === 'cliente' ? { aba: 'fin_clientes', cliente: i.id } : i.tipo === 'salario' ? { aba: 'fin_pessoas', pessoa: i.id } : i.tipo === 'assinatura' ? { aba: 'fin_assinaturas', fixo: i.id } : { aba: 'fin_movimento', chip: 'fixos', fixo: i.id });

// ── as duas colunas (§3.2) ──
export function coluna(h: HojeDoMes, lado: 'entra' | 'sai', aberta: boolean) {
  const L = lado === 'entra' ? h.entradas : h.saidas, ent = lado === 'entra', mes = soMes(h.mes), atr = L.itens.filter((i) => i.atrasado).length, maior = Math.max(1, ...L.grupos.map((g) => g.valor)), topo = L.grupos.slice(0, 4), resto = L.grupos.slice(4);
  const p = h.previsao, nota = !ent ? null : p.incompleta && !h.futuro ? { tipo: 'aviso' as const, texto: `${p.com_contrato ? `Só ${p.com_contrato} de ${pl(p.ativos, 'cliente ativo', 'clientes ativos')} ${p.com_contrato === 1 ? 'tem' : 'têm'}` : `Nenhum dos ${pl(p.ativos, 'cliente ativo', 'clientes ativos')} tem`} contrato ou valor cadastrado: o "vai entrar" está subestimado${p.entra_difere && p.media_entra != null ? ` (pela média dos meses: ${mil(p.media_entra)})` : ''}.` }
    : p.entra_difere && p.media_entra != null ? { tipo: 'media' as const, texto: `Por contrato: ${mil(L.vai)} · pela média dos meses: ${mil(p.media_entra)} até o fim do mês` } : null;
  return { titulo: ent ? 'Entradas' : 'Saídas', chip: ent ? 'entradas' : 'saidas',
    ja: { rotulo: ent ? 'Já entrou' : 'Já pagou', valor: mil(L.ja), sub: pl(L.n, 'lançamento', 'lançamentos') },
    vai: { rotulo: h.corrente ? (ent ? 'Vai entrar' : 'Vai pagar') : h.futuro ? 'Previsto' : ent ? 'Não entrou' : 'Ficou sem pagar', valor: mil(L.vai),
      sub: L.itens.length ? `${h.corrente ? `até ${dataCurta(fimDoMes(h.mes))} · ` : ''}${ent ? pl(L.itens.length, 'cliente', 'clientes') : pl(L.itens.length, 'conta', 'contas')}${h.corrente && atr ? ` · ${pl(atr, 'atrasado', 'atrasados')}` : ''}` : 'nada previsto' },
    nota, grupos: topo.map((g) => ({ ...g, texto: mil(g.valor), barra: Math.max(2, Math.round((g.valor / maior) * 100)), destino: destinoDoGrupo(lado, g) })), mais: resto.length ? { n: resto.length, valor: mil(resto.reduce((t, g) => t + g.valor, 0)) } : null,
    vazioDeQue: ent ? `Nada entrou em ${mes} ainda.` : `Nada saiu em ${mes} ainda.`, itens: (aberta ? L.itens : L.itens.slice(0, 3)).map(item), total: L.itens.length,
    vazioParaQuando: !h.corrente ? 'Nada em aberto.' : ent ? 'Nenhuma mensalidade prevista para o resto do mês.' : 'Nada de salário, assinatura ou conta fixa faltando.' };
}
export const item = (i: ItemPrevisto) => ({ chave: `${i.lado}:${i.tipo}:${i.id}:${i.data}`, nome: i.nome, data: dataCurta(i.data), atrasado: Boolean(i.atrasado), det: i.det || '', valor: rs(i.valor), lado: i.lado, destino: destinoDoItem(i) });

// ── a conta (§3.3) ──
export type Termo = { op: '' | '+' | '−' | '='; rotulo: string; valor: string; linha?: string; perigo?: boolean; destino?: Destino };
export function conta(h: HojeDoMes): { titulo: string; termos: Termo[]; nota: string } {
  const c = h.conta, mes = soMes(h.mes);
  if (c.fecha != null && c.saldo != null) { const v = c.vira_negativo;
    return { titulo: `Como ${mes} fecha`, termos: [{ op: '', rotulo: 'Saldo hoje', valor: rs(c.saldo), linha: c.saldo_data ? `extrato até ${dataCurta(c.saldo_data)}` : '', destino: { aba: 'fin_movimento', chip: 'todos' } }, { op: '+', rotulo: 'Vai entrar', valor: rs(h.entradas.vai) }, { op: '−', rotulo: 'Vai pagar', valor: rs(h.saidas.vai) },
      { op: '=', rotulo: 'Fecha o mês com', valor: rs(c.fecha), perigo: c.fecha < 0 || Boolean(v), linha: v?.ja ? 'o saldo já está negativo' : v ? `fica negativo em ${dataCurta(v.data)}` : c.fecha < 0 ? 'fecha negativo' : 'não fica negativo no mês', destino: { aba: 'fin_projecao' } }],
      nota: c.projecao_negativo && c.projecao_negativo !== v?.data ? `Pela projeção (média dos meses), o saldo fica negativo em ${dataCurta(c.projecao_negativo)}.` : '' }; }
  return { titulo: `Resultado de ${mes}`, termos: [{ op: '', rotulo: 'Entrou', valor: rs(h.entradas.ja), destino: { aba: 'fin_movimento', chip: 'entradas' } }, { op: '−', rotulo: 'Saiu', valor: rs(h.saidas.ja), destino: { aba: 'fin_movimento', chip: 'saidas' } },
    { op: '=', rotulo: 'Resultado do mês', valor: rs(c.resultado), perigo: c.resultado < 0, linha: c.saldo != null ? `saldo no fim: ${rs(c.saldo)}` : '', destino: { aba: 'fin_analise' } }], nota: '' };
}

// ── os próximos dias (§3.4), só no mês corrente ──
export function proximosDias(h: HojeDoMes, n: 7 | 15, escolhido: string) {
  const dias = h.dias.slice(0, n), comItem = dias.find((x) => x.itens.length), sel = dias.find((x) => x.data === escolhido && x.itens.length) || comItem || null;
  return { titulo: `Próximos ${n} dias`, atrasados: h.atrasados.n ? pl(h.atrasados.n, 'atrasado', 'atrasados') : '', vazio: comItem ? '' : `Nada previsto para entrar ou sair nos próximos ${n} dias.`,
    dias: dias.map((x) => ({ data: x.data, topo: x.data === h.hoje ? 'hoje' : SEM3[semana(x.data)], dia: Number(x.data.slice(8, 10)), entra: x.entra ? `+${semRs(x.entra)}` : '', sai: x.sai ? `−${semRs(x.sai)}` : '', vazio: !x.itens.length, escolhido: sel?.data === x.data,
      dica: `${diaLongo(x.data, true)}: ${x.itens.length ? [x.entra ? `entra ${rs(x.entra)}` : '', x.sai ? `sai ${rs(x.sai)}` : ''].filter(Boolean).join(', ') : 'nada previsto'}` })),
    doDia: sel ? { rotulo: diaLongo(sel.data, true), itens: sel.itens.map(item) } : null };
}

// ── o período dos gráficos (§3.5, §5.4) ──
export type Periodo = { k: string; de: string; ate: string };
export const PERIODOS = [['3', '3 meses'], ['6', '6 meses'], ['12', '12 meses'], ['ano', 'Este ano'], ['tudo', 'Tudo'], ['custom', 'Escolher']] as const;
export const PERIODO_INICIAL: Periodo = { k: '6', de: '', ate: '' };
export function mesesDoPeriodo(d: Fin, mes: string, p: Periodo): string[] {
  let de: string, ate = mes;
  if (p.k === 'custom' && p.de && p.ate) [de, ate] = p.de <= p.ate ? [p.de, p.ate] : [p.ate, p.de];
  else if (p.k === 'ano') de = `${mes.slice(0, 4)}-01`; else if (p.k === 'tudo') de = (d.serie || [])[0]?.mes || mes; else de = X.somarMeses(mes, -(Number(p.k === 'custom' ? 6 : p.k) - 1));
  const out: string[] = []; for (let m = de; m <= ate && out.length < 120; m = X.somarMeses(m, 1)) out.push(m); return out;
}
export const rotuloDoPeriodo = (l: string[]) => (!l.length ? '' : l.length === 1 ? nomeMes(l[0]) : `${l[0].slice(0, 4) === l[l.length - 1].slice(0, 4) ? soMes(l[0]) : nomeMes(l[0])} a ${nomeMes(l[l.length - 1])}`);
export const mesesParaEscolher = (hoje: string) => Array.from({ length: 22 }, (_, k) => X.somarMeses(hoje.slice(0, 7), 3 - k));
export const escolherInicial = (mes: string): Periodo => ({ k: 'custom', de: X.somarMeses(mes, -5), ate: mes });

// ── Entrou × saiu (§3.6): um ponto por mês do período; mês sem lançamento fica sem ponto ──
export function entrouSaiu(d: Fin, meses: string[]) {
  const por = new Map((d.serie || []).map((s) => [s.mes, s])), pts = meses.map((m) => { const s = por.get(m); return { mes: m, rotulo: meses[0].slice(0, 4) === meses[meses.length - 1].slice(0, 4) ? mes3(m) : `${mes3(m)}/${m.slice(2, 4)}`, entrou: s ? s.entradas : null, saiu: s ? s.saidas + (s.cartao || 0) : null }; });
  const com = pts.filter((p) => p.entrou != null), e = com.reduce((t, p) => t + (p.entrou || 0), 0), s = com.reduce((t, p) => t + (p.saiu || 0), 0), r = Math.round((e - s) * 100) / 100;
  return { pontos: pts, vazio: !com.length, totais: [{ rotulo: 'Entrou', valor: mil(e), tom: '' }, { rotulo: 'Saiu', valor: mil(s), tom: '' }, { rotulo: 'Resultado', valor: r < 0 ? `−${mil(-r)}` : mil(r), tom: r < 0 ? 'perigo' : 'pronto' }, { rotulo: 'Saída média/mês', valor: mil(com.length ? s / com.length : 0), tom: '' }],
    descricao: `Entrou e saiu de ${rotuloDoPeriodo(meses)}: ${com.map((p) => `${p.rotulo} entrou ${mil(p.entrou || 0)}, saiu ${mil(p.saiu || 0)}`).join('; ')}` };
}

// ── Para onde foi o dinheiro (§3.7, §5.5): as saídas por grupo no período; até 6 pedaços e o resto junto ──
const grupoDe = (d: Fin, cat: string) => (d.categorias || X.CATEGORIAS).find((c) => c.id === cat)?.grupo || 'A classificar';
export const RESTO = '__resto';
export function paraOndeFoi(d: Fin, meses: string[]) {
  const g = new Map<string, number>(); for (const m of meses) for (const c of X.resumo(d.transacoes || [], { mes: m }).categorias) if (c.total < 0) g.set(grupoDe(d, c.categoria), (g.get(grupoDe(d, c.categoria)) || 0) - c.total);
  const todos = [...g].map(([grupo, total]) => ({ grupo, total })).sort((a, b) => b.total - a.total), total = todos.reduce((t, x) => t + x.total, 0), topo = todos.slice(0, 6), resto = todos.slice(6);
  const fatias = [...topo.map((x) => ({ chave: x.grupo, nome: x.grupo, total: x.total })), ...(resto.length ? [{ chave: RESTO, nome: 'Demais grupos', total: resto.reduce((t, x) => t + x.total, 0) }] : [])].map((f, k) => ({ ...f, k, texto: mil(f.total), pct: total ? Math.round((f.total / total) * 100) : 0, fracao: total ? f.total / total : 0 }));
  return { fatias, total: mil(total), centro: meses.length > 1 ? 'saiu no período' : 'saiu no mês', vazio: meses.length > 1 ? 'Nenhuma saída neste período.' : 'Nenhuma saída neste mês.', gruposDoResto: resto.map((x) => x.grupo) };
}
// De onde vem um pedaço: por categoria e cada lançamento, do maior para o menor (pedaço a pedaço, só o que saiu).
export function deOndeVem(d: Fin, meses: string[], chave: string, gruposDoResto: string[]) {
  const dentro = new Set(meses), alvo = chave === RESTO ? new Set(gruposDoResto) : new Set([chave]), cats = new Map((d.categorias || X.CATEGORIAS).map((c) => [c.id, c])), porId = new Map((d.transacoes || []).map((t) => [t.id, t]));
  const ps = (d.transacoes || []).filter((t) => dentro.has(t.banco.data.slice(0, 7))).flatMap((t) => X.pedacos(t)).filter((p) => p.valor < 0 && alvo.has(grupoDe(d, p.categoria))).sort((a, b) => a.valor - b.valor), total = ps.reduce((t, p) => t - p.valor, 0);
  const porCat = new Map<string, { n: number; total: number }>(); for (const p of ps) { const x = porCat.get(p.categoria) || { n: 0, total: 0 }; x.n++; x.total -= p.valor; porCat.set(p.categoria, x); }
  return { titulo: chave === RESTO ? 'Demais grupos' : chave, sub: `${rs(total)} em ${pl(ps.length, 'lançamento', 'lançamentos')}${chave === RESTO ? ` · junta ${gruposDoResto.join(', ')}` : ''}`, periodo: rotuloDoPeriodo(meses),
    categorias: [...porCat].map(([id, x]) => ({ id, nome: cats.get(id)?.nome || id, sub: `${pl(x.n, 'lançamento', 'lançamentos')}${chave === RESTO ? ` · ${grupoDe(d, id)}` : ''}`, valor: rs(x.total), pct: total ? `${Math.round((x.total / total) * 100)}%` : '' })).sort((a, b) => (porCat.get(b.id)!.total - porCat.get(a.id)!.total)),
    linhas: ps.slice(0, 80).map((p, k) => { const t = porId.get(p.id), nome = t?.real.descricao || t?.banco.contraparte || t?.banco.historico || 'Lançamento'; return { chave: `${p.id}:${p.parte ?? k}`, id: p.id, nome: `${dataCurta(p.data)} · ${nome}`, sub: `${cats.get(p.categoria)?.nome || p.categoria}${p.conferido === false ? ' · sem conferir' : ''}`, valor: rs(-p.valor) }; }),
    mais: ps.length > 80 ? `e mais ${ps.length - 80} no Movimento.` : '', grupo: chave === RESTO ? '' : chave };
}

// ── Gasto dia a dia (§3.8, §5.3): o acumulado de tudo que saiu, contra o mesmo dia do mês anterior ──
const acumulado = (l: Transacao[], mes: string) => { const dias = Number(fimDoMes(mes).slice(8, 10)), por: number[] = new Array(dias).fill(0); for (const t of l) if (t.banco.data.startsWith(mes) && t.banco.valor < 0) por[Number(t.banco.data.slice(8, 10)) - 1] += Math.abs(t.banco.valor); let s = 0; return por.map((v) => Math.round((s += v) * 100) / 100); };
export function gastoDiaADia(d: Fin, mes: string) {
  const l = d.transacoes || [], antes = X.somarMeses(mes, -1), a = acumulado(l, mes), b = acumulado(l, antes), corrente = (d.hoje || '').slice(0, 7) === mes, n = corrente ? Number((d.hoje || '').slice(8, 10)) : a.length, va = a[n - 1] || 0, vb = b[Math.min(n, b.length) - 1] || 0;
  const dif = vb > 0 ? Math.round(((va - vb) / vb) * 100) : 0;
  return { titulo: `Gasto dia a dia: ${soMes(mes)} × ${soMes(antes)}`, frase: `Até o dia ${n}: ${rs(va)}${vb > 0 ? `, ${dif === 0 ? 'igual a' : `${Math.abs(dif)}% a ${dif > 0 ? 'mais' : 'menos'} que`} ${soMes(antes)} no mesmo dia (${rs(vb)})` : ''}.`, atual: a.slice(0, n), anterior: b, hoje: corrente ? n : 0,
    descricao: `Gasto acumulado por dia em ${soMes(mes)} e ${soMes(antes)}` };
}

// ── Pontos de atenção (§3.9): os achados do servidor, os que a tela acha e o vale; o valor vem do dado, não do texto ──
export type Ponto = { chave: string; g: number; rot: string; det: string; valor: string; roxo?: boolean; destino: Destino };
export function pontos(d: Fin): Ponto[] {
  const l = d.transacoes || [], hoje = d.hoje || '', mes = hoje.slice(0, 7), out: Ponto[] = [];
  for (const a of (d.analise?.achados || []).filter((x) => x.id !== 'extrato_parado')) out.push({ chave: `s:${a.id || a.rot}`, g: a.g || 1, rot: a.rot, det: a.det || '', valor: a.impacto ? mil(Math.abs(a.impacto)) : '', destino: { aba: abaDe(a.aba || 'analise'), sub: a.sub } });
  const tem = new Set(out.map((p) => p.rot)), local = (p: Omit<Ponto, 'chave'>) => { if (!tem.has(p.rot)) out.push({ ...p, chave: `l:${p.rot}` }); };
  const saldo = d.projecao?.base?.saldo_hoje; if (saldo != null && saldo < 0) local({ g: 3, rot: 'Conta no negativo', det: 'o banco cobra juros do limite todo dia', valor: mil(Math.abs(saldo)), destino: { aba: 'fin_projecao' } });
  const proj = d.projecao?.base?.meses_usados?.length ? X.projetar(d.projecao.base, {}, 6) : null; if (proj?.primeiro_mes_negativo) local({ g: 3, rot: 'Caixa fica negativo', det: nomeMes(proj.primeiro_mes_negativo), valor: '', destino: { aba: 'fin_projecao' } });
  const juros = l.filter((t) => t.banco.data.startsWith(mes)).flatMap((t) => X.pedacos(t)).filter((p) => p.categoria === 'juros_banco').reduce((s, p) => s - p.valor, 0); if (juros > 0) local({ g: 2, rot: 'Juros do limite', det: `em ${soMes(mes)}`, valor: mil(juros), destino: { aba: 'fin_movimento', chip: 'todos', cat: 'juros_banco' } });
  const boletos = l.filter((t) => t.real.categoria === 'receita_boleto' && !t.real.partes?.length); if (boletos.length) local({ g: 2, rot: 'Boletos para dividir', det: pl(boletos.length, 'boleto', 'boletos'), valor: mil(boletos.reduce((s, t) => s + t.banco.valor, 0)), destino: { aba: 'fin_movimento', chip: 'todos', cat: 'receita_boleto' } });
  const incerto = new Map<string, number>(); for (const i of d.analise?.aging?.itens || []) if (i.incerto) incerto.set(String(i.cliente_id), (incerto.get(String(i.cliente_id)) || 0) + i.valor);
  const abertos = (d.por_cliente?.linhas || []).map((x) => Math.round((x.total_aberto - (incerto.get(String(x.cliente_id)) || 0)) * 100) / 100).filter((v) => v > 0); if (abertos.length) local({ g: 2, rot: 'Mensalidade em aberto', det: pl(abertos.length, 'cliente', 'clientes'), valor: mil(abertos.reduce((s, v) => s + v, 0)), destino: { aba: 'fin_clientes', chip: 'aberto' } });
  const semCat = (d.cartao?.itens || []).filter((i) => i.categoria === 'a_classificar').length; if (semCat) local({ g: 1, rot: 'Cartão sem categoria', det: pl(semCat, 'item', 'itens'), valor: '', destino: { aba: 'fin_movimento', chip: 'cartao' } });
  const soltos = d.cartao?.pagamentos_sem_fatura?.length || 0; if (soltos) local({ g: 1, rot: 'Pagamento sem fatura', det: pl(soltos, 'pagamento', 'pagamentos'), valor: '', destino: { aba: 'fin_movimento', chip: 'cartao' } });
  const meses = (d.meses || []).filter((m) => m < mes);
  if (meses.length >= 2) { const [a, b] = meses.slice(-2).map((m) => X.resumo(l, { mes: m }).categorias), antes = new Map(a.map((c) => [c.categoria, -c.total]));
    const s = b.filter((c) => c.total < 0 && c.categoria !== 'cartao_agencia').map((c) => ({ ...c, de: antes.get(c.categoria) || 0, para: -c.total })).filter((c) => c.para - c.de > 300 && c.para > c.de * 1.25).sort((x, y) => y.para - y.de - (x.para - x.de))[0];
    if (s) local({ g: 1, rot: `${s.nome} subiu`, det: `de ${mil(s.de)} em ${soMes(meses[meses.length - 2])}`, valor: mil(s.para), destino: { aba: 'fin_movimento', chip: 'todos', cat: s.categoria, mes: meses[meses.length - 1] } }); }
  const vale = (d.contas_pessoas || []).filter((c) => (c.vale || 0) > 0), ordenados = out.sort((x, y) => y.g - x.g);
  return vale.length ? [...ordenados.slice(0, 5), { chave: 'vale', g: 0, rot: 'Vale acumulado', det: pl(vale.length, 'pessoa', 'pessoas'), valor: mil(vale.reduce((s, c) => s + (c.vale || 0), 0)), roxo: true, destino: { aba: 'fin_pessoas' } }] : ordenados.slice(0, 6);
}
export const AJUDA = 'Só os quatro donos. O mês do topo vale para todas as telas de Finanças. O laranja é o Vorcaro: o que espera conferir ou o que pede decisão. Cada número abre a tela onde ele se resolve. "Vai pagar" não inclui a fatura do cartão em aberto: ela aparece no Movimento, em Previsto.';
