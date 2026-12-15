// FINANÇAS › MOVIMENTO, 2ª parte (inventário v3/inventario/financas-hoje-movimento.md §6.2 b–e, §6.3, §8.5 a §8.9,
// §10.4 a §10.8): conferir em lote, os itens e as faturas do cartão, os gastos fixos (e os que parecem fixos pelo
// extrato), o previsto do mês, o que chega do grupo Vybe Financeiro e o que faltava na ficha do lançamento ("Em
// Pessoas" e "Fatura quitada"). As contas de fixos, cartão e propostas são as oficiais (shared/financeiro-extrato.js).
import { pl } from './clientes.ts';
import { X } from './financeiroOficial.ts';
import { dataCurta, mil, nomeMes, rs, soMes } from './finHoje.ts';
import { categoriasPara, comSinal, type Mov, type Tx } from './finMovimento.ts';
import { num } from './pacotes.ts';

export type Item = { id: string; cartao?: string; fatura: string; data?: string; descricao: string; valor: number; categoria?: string; cliente_id?: string | null; cliente_nome?: string; quem?: string; parcela?: string; status?: string };
export type Fatura = { cartao: string; fatura: string; total: number; pago_no_extrato?: number; falta: number; vence?: string | null };
export type Fixo = { id: string; nome: string; categoria: string; valor: number; dia: number; forma?: string; contem?: string; inicio?: string; fim?: string; ativo?: boolean; observacao?: string };
export type DoLote = { id: string; origem?: string; confianca: 'alta' | 'media' | 'baixa'; vezes?: number; contraparte?: string; sugestao?: { categoria?: string; cliente_id?: string; cliente_nome?: string; pessoa_id?: string; pessoa_nome?: string; fixo_id?: string; quem?: string } };
export type Proposta = { id: string; autor?: string; texto?: string; anexo?: string; tipo: string; valor: number; data: string; categoria?: string; cliente_id?: string | null; cliente_nome?: string; quem?: string; estado?: string; transacao_id?: string; recebido_em?: string };
export type MovMais = Omit<Mov, 'fixos' | 'cartao' | 'analise' | 'vorcaro' | 'por_cliente'> & { fixos?: Fixo[]; cartao?: { itens?: Item[]; faturas?: Fatura[]; pagamentos_sem_fatura?: unknown[]; vencimentos?: Record<string, number | null> };
  analise?: { lote?: DoLote[] }; vorcaro?: { propostas?: Proposta[] }; ligacoes_pessoas?: Record<string, { pessoa_id?: string; pessoa_nome?: string; origem?: string; tipo?: string }[]>;
  por_cliente?: { meses?: string[]; linhas?: { cliente_id: string; cliente_nome: string; total_aberto: number; meses?: { mes: string; em_aberto?: number; a_receber?: number }[] }[] } };

const semAcento = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const nomeCat = (d: MovMais, id?: string) => (d.categorias || X.CATEGORIAS).find((c) => c.id === id)?.nome || 'A classificar';
const nomeDe = (l: { id: string; nome: string }[] | undefined, id?: string | null) => (l || []).find((x) => String(x.id) === String(id || ''))?.nome || '';
const tx = (d: MovMais) => (d.transacoes || []) as Tx[], dd = (n: number) => String(n).padStart(2, '0');
const analiseDosFixos = (d: MovMais, mes: string) => X.analisarFixos(d.fixos || [], tx(d), mes, d.cartao?.itens || []);
const CARTAO = 'Cartão da agência';

// ── as quatro fichas que faltavam ──
export function fichasMais(d: MovMais, mes: string) { const P = previsto(d, mes); return [{ id: 'lote', nome: 'Em lote', n: emLote(d).length }, { id: 'cartao', nome: 'Cartão', n: (d.cartao?.itens || []).filter((i) => i.fatura === mes).length }, { id: 'fixos', nome: 'Fixos', n: analiseDosFixos(d, mes).fixos.length }, { id: 'previsto', nome: 'Previsto', n: P.length }]; }

// ── conferir em lote ──
const ORDEM = { alta: 0, media: 1, baixa: 2 } as const, SELO = { alta: ['confiança alta', 'pronto'], media: ['confiança média', 'alerta'], baixa: ['sem pista', 'perigo'] } as const;
export function emLote(d: MovMais) {
  const por = new Map(tx(d).map((t) => [t.id, t]));
  return (d.analise?.lote || []).filter((i) => por.has(i.id)).map((i) => { const t = por.get(i.id)!, s = i.sugestao || {}, quem = s.cliente_nome || s.pessoa_nome || s.quem || '';
    return { id: i.id, texto: `${dataCurta(t.banco.data)} ${t.banco.historico}`, historico: t.banco.historico, data: t.banco.data, valor: comSinal(t.banco.valor), entrada: t.banco.valor > 0, sugerida: s.categoria || 'a_classificar', confianca: i.confianca, selo: SELO[i.confianca][0], tom: SELO[i.confianca][1],
      origem: `${i.origem === 'historico' ? `como as ${i.vezes || 0} vezes de ${i.contraparte || 'antes'}` : i.origem === 'regra' ? 'por uma regra' : 'sem pista ainda'}${quem ? ` · ${quem}` : ''}`, categorias: categoriasPara(d as unknown as Mov, t.banco.valor > 0 ? 'entrada' : 'saida') }; })
    .sort((a, b) => ORDEM[a.confianca] - ORDEM[b.confianca] || b.data.localeCompare(a.data));
}
export const resumoDoLote = (d: MovMais) => { const l = emLote(d); return [{ rotulo: 'Confiança alta', n: l.filter((x) => x.confianca === 'alta').length, tom: 'pronto' }, { rotulo: 'Média', n: l.filter((x) => x.confianca === 'media').length, tom: '' }, { rotulo: 'Sem pista', n: l.filter((x) => x.confianca === 'baixa').length, tom: 'perigo' }]; };
export const marcarDeAlta = (d: MovMais, cats: Record<string, string>) => emLote(d).filter((x) => x.confianca === 'alta' && (cats[x.id] || x.sugerida) !== 'a_classificar').map((x) => x.id);
export const marcarTodos = (d: MovMais, cats: Record<string, string>) => emLote(d).filter((x) => (cats[x.id] || x.sugerida) !== 'a_classificar').map((x) => x.id);
// Categoria igual à sugerida leva junto cliente, pessoa, "quem" e fixo da sugestão; o que está em "A classificar" fica de fora.
export function corpoDoLote(d: MovMais, ids: string[], cats: Record<string, string>, regras: boolean): { corpo?: Record<string, unknown>; recusa?: string; n: number } {
  const por = new Map((d.analise?.lote || []).map((i) => [i.id, i]));
  const itens = ids.map((id) => { const i = por.get(id); if (!i) return null; const s = i.sugestao || {}, c = cats[id] || s.categoria || 'a_classificar'; if (c === 'a_classificar') return null;
    return { id, mudanca: { categoria: c, conferido: true, ...(c === s.categoria ? { cliente_id: s.cliente_id || null, cliente_nome: s.cliente_nome || '', pessoa_id: s.pessoa_id || null, pessoa_nome: s.pessoa_nome || '', quem: s.quem || '', ...(s.fixo_id ? { fixo_id: s.fixo_id } : {}) } : {}) }, regra: true }; }).filter(Boolean);
  return itens.length ? { corpo: { acao: 'conferir_lote', itens, regras }, n: itens.length } : { recusa: 'Escolha a categoria antes de confirmar.', n: 0 };
}
export const avisoDoLote = (r: { conferidos?: number; regras_novas?: number; erros?: unknown[] }) => `${pl(r.conferidos || 0, 'lançamento conferido', 'lançamentos conferidos')}${r.regras_novas ? `, ${pl(r.regras_novas, 'regra nova', 'regras novas')}` : ''}${r.erros?.length ? `; ${pl(r.erros.length, 'não entrou', 'não entraram')}` : ''}.`;
export const TEXTO_DO_LOTE = 'O Vorcaro sugere pelo que já foi conferido com a mesma contraparte (o nome que vem no Pix ou no boleto) e pelas regras. Confirme muitos de uma vez. Com "vira regra" marcado, o próximo extrato já chega classificado.';

// ── cartão: os itens das faturas do mês ──
const SITUACAO: Record<string, string> = { pago: 'Pago', nao_pago: 'Não pago', em_aberto: 'Em aberto' };
export function itensDoCartao(d: MovMais, mes: string, busca: string) { const b = semAcento(busca.slice(0, 60)).trim();
  return (d.cartao?.itens || []).filter((i) => i.fatura === mes && (!b || semAcento([i.descricao, i.quem, i.cliente_nome, nomeCat(d, i.categoria)].join(' ')).includes(b))).sort((a, b2) => String(b2.data || '').localeCompare(String(a.data || '')))
    .map((i) => { const sem = !i.categoria || i.categoria === 'a_classificar'; return { id: i.id, texto: `${i.data ? `${dataCurta(i.data)} · ` : ''}${i.descricao}${i.parcela ? ` · ${i.parcela}` : ''}`, selo: sem ? 'sem categoria' : nomeCat(d, i.categoria), tom: sem ? 'perigo' : 'azul', sub: [i.quem, i.cliente_nome].filter(Boolean).join(' · ') || SITUACAO[i.status || ''] || '', valor: rs(-Math.abs(i.valor)) }; }); }
export function faturaDoMes(d: MovMais, mes: string) {
  const fs = (d.cartao?.faturas || []).filter((f) => f.fatura === mes), total = fs.reduce((s, f) => s + f.total, 0), pago = fs.reduce((s, f) => s + (f.pago_no_extrato || 0), 0), falta = fs.reduce((s, f) => s + f.falta, 0), vence = fs.map((f) => f.vence).filter(Boolean).sort()[0] || '', venc = d.cartao?.vencimentos || {}, soltos = d.cartao?.pagamentos_sem_fatura?.length || 0;
  return { titulo: `Fatura de ${soMes(mes)}`, numeros: [{ rotulo: 'Total', valor: mil(total), tom: '' }, { rotulo: 'Pago', valor: mil(pago), tom: 'pronto' }, { rotulo: 'Falta', valor: mil(falta), tom: falta > 0 ? 'perigo' : '' }], vence: vence ? `Vence em ${dataCurta(vence)}.` : '',
    cartoes: [...new Set([...fs.map((f) => f.cartao), ...Object.keys(venc), CARTAO])].map((c) => ({ cartao: c, dia: venc[c] ? String(venc[c]) : '' })), soltos: soltos ? `${pl(soltos, 'pagamento do cartão', 'pagamentos do cartão')} no extrato sem os itens da fatura.` : '' };
}
export type ItemForm = { descricao: string; valor: string; data: string; fatura: string; categoria: string; parcela: string; cliente_id: string; quem: string; cartao: string; status: string };
export const itemInicial = (mes: string, i?: Item): ItemForm => (i ? { descricao: i.descricao, valor: String(Math.abs(i.valor)).replace('.', ','), data: i.data || '', fatura: i.fatura, categoria: i.categoria || 'a_classificar', parcela: i.parcela || '', cliente_id: i.cliente_id ? String(i.cliente_id) : '', quem: i.quem || '', cartao: i.cartao || CARTAO, status: i.status || 'em_aberto' }
  : { descricao: '', valor: '', data: `${mes}-01`, fatura: mes, categoria: 'a_classificar', parcela: '', cliente_id: '', quem: '', cartao: CARTAO, status: 'em_aberto' });
export const recusaDoItem = (f: ItemForm) => (!f.descricao.trim() ? 'O que é esse item da fatura?' : f.descricao.trim().length > 120 ? 'O que é: máximo de 120 caracteres.' : !(num(f.valor) > 0) ? 'Informe o valor do item.' : !/^\d{4}-\d{2}$/.test(f.fatura) ? 'Escolha o mês da fatura.' : f.parcela.trim() && !/^\d{1,2}\s*\/\s*\d{1,2}$/.test(f.parcela.trim()) ? 'Parcela no formato 1/3.' : '');
export const corpoDoItem = (d: MovMais, f: ItemForm, id?: string) => ({ acao: 'cartao_salvar', item: { ...(id ? { id } : {}), descricao: f.descricao.trim(), valor: num(f.valor), data: f.data, fatura: f.fatura, categoria: f.categoria, parcela: f.parcela.replace(/\s/g, ''), cliente_id: f.cliente_id || null, cliente_nome: nomeDe(d.clientes, f.cliente_id), quem: f.quem.trim(), cartao: f.cartao.trim() || CARTAO, status: f.status } });
export const recusaDoVencimento = (dia: string) => (dia.trim() && !(/^\d{1,2}$/.test(dia.trim()) && Number(dia) >= 1 && Number(dia) <= 31) ? 'O vencimento é um dia de 1 a 31.' : '');
export const corpoDoVencimento = (cartao: string, dia: string) => ({ acao: 'cartao_vencimento', cartao, dia: dia.trim() ? Number(dia) : null });
export const avisoDoVencimento = (cartao: string, dia: string) => (dia.trim() ? `Fatura do ${cartao} vence no dia ${Number(dia)}.` : 'Vencimento tirado.');
// Colar a fatura: uma compra por linha ("12/10 ADOBE 2/12 99,90"). Sem ano, compra de mês maior que o da fatura é do ano anterior.
export function lerFaturaColada(texto: string, fatura: string) {
  const ano = Number(fatura.slice(0, 4)), mesF = Number(fatura.slice(5));
  return String(texto || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const dm = /^(\d{2})\/(\d{2})(?:\/(\d{2,4}))?\s+/.exec(l), v = /(-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+(?:\.\d{2})?)\s*$/.exec(l); if (!v) return null;
    let resto = l.slice(dm ? dm[0].length : 0, v.index).replace(/R\$\s*$/, '').trim();
    const pa = /(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(resto) || /parc(?:ela)?\s*(\d{1,2})\s*(?:de|\/)\s*(\d{1,2})/i.exec(resto), parcela = pa ? `${Number(pa[1])}/${Number(pa[2])}` : ''; if (pa) resto = resto.replace(pa[0], '').trim();
    let data = ''; if (dm) { const m = Number(dm[2]), a = dm[3] ? (dm[3].length === 2 ? 2000 + Number(dm[3]) : Number(dm[3])) : m > mesF ? ano - 1 : ano; data = `${a}-${dm[2]}-${dm[1]}`; }
    const valor = Math.abs(v[1].includes(',') ? num(v[1].replace('-', '')) : Number(v[1].replace('-', ''))); return { descricao: resto || 'Item da fatura', valor, data, parcela, fatura };
  }).filter((x): x is { descricao: string; valor: number; data: string; parcela: string; fatura: string } => Boolean(x && x.valor));
}
export const recusaDaColagem = (texto: string, fatura: string) => (!/^\d{4}-\d{2}$/.test(fatura) ? 'Escolha o mês da fatura.' : !lerFaturaColada(texto, fatura).length ? 'Não achei nenhuma linha com valor. Use uma compra por linha: 12/10 ADOBE 99,90' : '');
export const corpoDoColado = (x: { descricao: string; valor: number; data: string; parcela: string; fatura: string }, cartao: string) => ({ acao: 'cartao_salvar', item: { descricao: x.descricao.slice(0, 120), valor: x.valor, data: x.data || `${x.fatura}-01`, fatura: x.fatura, categoria: 'a_classificar', parcela: x.parcela, cartao: cartao.trim() || CARTAO, status: 'em_aberto' } });
export const avisoDoColado = (n: number, fatura: string) => `${n === 1 ? '1 item lançado' : `${n} itens lançados`} na fatura de ${nomeMes(fatura)}.`;
export const erroDoColado = (feitos: number, total: number, erro: string) => `${feitos} de ${total} itens lançados; parou no ${feitos + 1}º: ${erro}. Cole só a partir dele para não duplicar.`;

// ── gastos fixos ──
export const FORMAS_DO_FIXO = [['pix', 'Pix'], ['boleto', 'Boleto'], ['cartao', 'Cartão'], ['debito', 'Débito automático']] as const;
const formaDoFixo = (f?: string) => FORMAS_DO_FIXO.find(([id]) => id === f)?.[1] || f || '';
// O vencimento é o dia real do fixo (dia 30 ou 31 em mês curto = último dia), não um teto no dia 28.
const venceEm = (mes: string, dia: number) => { const ult = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate(); return `${mes}-${dd(Math.min(Math.max(1, dia || 1), ult))}`; };
export function fixosDoMes(d: MovMais, mes: string) { const hoje = d.hoje || '';
  return analiseDosFixos(d, mes).fixos.map((f) => { const a = f.achado as { data?: string } | null, v = venceEm(mes, (f as unknown as Fixo).dia), naoVeio = !a && v < hoje, x = f as unknown as Fixo;
    return { id: String(f.id), texto: `dia ${dd(x.dia || 1)} · ${f.nome}`, selo: a ? `saiu ${dataCurta(a.data || v)}` : naoVeio ? 'não apareceu' : `vence ${dataCurta(v)}`, tom: a ? 'pronto' : naoVeio ? 'perigo' : '', sub: `${nomeCat(d, x.categoria)} · ${formaDoFixo(x.forma)}`, valor: rs(-f.valor), achado: Boolean(a), vence: v, naoVeio, nome: f.nome, numero: f.valor, dia: x.dia || 1 }; });
}
export function resumoDosFixos(d: MovMais, mes: string) { const a = analiseDosFixos(d, mes) as unknown as { total: number; anual: number; quantidade: number; achados: number; por_categoria: { categoria: string; nome: string; total: number; pct: number }[] };
  return { numeros: [{ rotulo: 'Por mês', valor: mil(a.total) }, { rotulo: 'No ano', valor: mil(a.anual) }, { rotulo: 'Já saíram', valor: `${a.achados} de ${a.quantidade}` }], categorias: a.por_categoria.map((c) => ({ id: c.categoria, nome: c.nome, valor: mil(c.total), barra: Math.max(2, c.pct) })) }; }
const NAO_SAO_FIXOS = ['cartao_agencia', 'salario', 'pro_labore', 'retirada_socio', 'freela', 'combustivel', 'alimentacao', 'juros_banco'], VIRAM = ['ferramentas', 'estrutura', 'emprestimo', 'impostos', 'tarifa_bancaria'];
// Saídas com o mesmo nome e valor parecido (±10%) em 2 ou mais meses, que ainda não são um fixo cadastrado.
export function parecemFixos(d: MovMais) {
  const g = new Map<string, { nome: string; categoria: string; valores: number[]; meses: Set<string>; dias: number[] }>();
  for (const t of tx(d)) { if (t.banco.valor >= 0 || NAO_SAO_FIXOS.includes(t.real.categoria || '')) continue; const nome = (t.banco.contraparte || t.banco.historico.replace(/\d[\d/.]*/g, '').trim()).slice(0, 40), k = `${semAcento(nome)}|${Math.round(Math.log(Math.abs(t.banco.valor)) * 10)}`;
    const x = g.get(k) || { nome, categoria: t.real.categoria || '', valores: [], meses: new Set<string>(), dias: [] }; x.valores.push(Math.abs(t.banco.valor)); x.meses.add(t.banco.data.slice(0, 7)); x.dias.push(Number(t.banco.data.slice(8, 10))); g.set(k, x); }
  const ja = (d.fixos || []).map((f) => semAcento(f.contem || f.nome));
  return [...g.values()].filter((x) => x.meses.size >= 2 && !ja.some((j) => j && semAcento(x.nome).includes(j))).map((x) => ({ nome: x.nome, categoria: x.categoria, meses: x.meses.size, valor: Math.round((x.valores.reduce((s, v) => s + v, 0) / x.valores.length) * 100) / 100, dia: Math.round(x.dias.reduce((s, v) => s + v, 0) / x.dias.length) }))
    .sort((a, b) => b.meses - a.meses || b.valor - a.valor).slice(0, 6).map((p) => ({ ...p, texto: `perto do dia ${p.dia} · ${p.nome}`, selo: `${p.meses} meses`, valorTexto: rs(-p.valor) }));
}
export type FixoForm = { nome: string; valor: string; dia: string; categoria: string; forma: string; contem: string; inicio: string; fim: string; observacao: string; ativo: boolean };
export const fixoInicial = (f?: Fixo): FixoForm => (f ? { nome: f.nome, valor: String(f.valor).replace('.', ','), dia: String(f.dia || ''), categoria: f.categoria, forma: f.forma || 'pix', contem: f.contem || '', inicio: f.inicio || '', fim: f.fim || '', observacao: f.observacao || '', ativo: f.ativo !== false }
  : { nome: '', valor: '', dia: '', categoria: 'ferramentas', forma: 'pix', contem: '', inicio: '', fim: '', observacao: '', ativo: true });
export const fixoDoProvavel = (p: { nome: string; valor: number; dia: number; categoria: string }): FixoForm => ({ ...fixoInicial(), nome: p.nome, valor: String(p.valor).replace('.', ','), dia: String(p.dia), categoria: VIRAM.includes(p.categoria) ? p.categoria : 'ferramentas', contem: p.nome });
const ehMes = (s: string) => /^\d{4}-\d{2}$/.test(s);
export const recusaDoFixo = (f: FixoForm) => (!f.nome.trim() ? 'Dê um nome ao gasto fixo.' : f.nome.trim().length > 80 ? 'Nome: máximo de 80 caracteres.' : !(num(f.valor) > 0) ? 'Informe o valor por mês.' : f.dia.trim() && !(/^\d{1,2}$/.test(f.dia.trim()) && Number(f.dia) >= 1 && Number(f.dia) <= 31) ? 'O dia vai de 1 a 31.' : f.inicio && !ehMes(f.inicio) ? 'Início no formato AAAA-MM.' : f.fim && !ehMes(f.fim) ? 'Fim no formato AAAA-MM.' : f.inicio && f.fim && f.fim < f.inicio ? 'O fim não pode ser antes do início.' : f.observacao.length > 240 ? 'Observação: máximo de 240 caracteres.' : '');
export const corpoDoFixo = (f: FixoForm, id?: string) => ({ acao: 'fixo_salvar', fixo: { ...(id ? { id } : {}), nome: f.nome.trim(), valor: num(f.valor), dia: Number(f.dia) || 1, categoria: f.categoria, forma: f.forma, contem: f.contem.trim(), inicio: f.inicio, fim: f.fim, observacao: f.observacao.trim(), ativo: f.ativo } });

// ── previsto do mês: o que falta receber, os fixos que ainda não apareceram e as faturas com falta ──
export function previsto(d: MovMais, mes: string) { const hoje = d.hoje || '';
  const receber = (d.por_cliente?.meses || []).includes(mes) ? (d.por_cliente?.linhas || []).map((l) => ({ l, m: (l.meses || []).find((x) => x.mes === mes) })).filter((x) => x.m && ((x.m.em_aberto || 0) > 0 || (x.m.a_receber || 0) > 0)) : [];
  return [...receber.map(({ l, m }) => ({ chave: `c:${l.cliente_id}`, k: `${mes}-00`, quando: `a receber · ${soMes(mes)}`, selo: m!.em_aberto ? 'em aberto' : 'a receber', tom: m!.em_aberto ? 'perigo' : '', texto: l.cliente_nome, valor: comSinal(m!.em_aberto || m!.a_receber || 0), entrada: true, ir: { tipo: 'cliente' as const, id: String(l.cliente_id) } })),
    ...fixosDoMes(d, mes).filter((f) => !f.achado).map((f) => ({ chave: `f:${f.id}`, k: f.vence, quando: `fixo · dia ${dd(f.dia)}`, selo: f.vence < hoje ? 'não apareceu' : 'fixo', tom: f.vence < hoje ? 'perigo' : '', texto: f.nome, valor: rs(-f.numero), entrada: false, ir: { tipo: 'fixo' as const, id: f.id } })),
    ...(d.cartao?.faturas || []).filter((f) => f.fatura === mes && f.falta > 0).map((f) => ({ chave: `k:${f.cartao}`, k: f.vence || `${mes}-28`, quando: `cartão${f.vence ? ` · vence ${dataCurta(f.vence)}` : ''}`, selo: 'cartão', tom: 'azul', texto: `Falta na fatura · ${f.cartao}`, valor: rs(-f.falta), entrada: false, ir: { tipo: 'cartao' as const, id: '' } }))].sort((a, b) => a.k.localeCompare(b.k));
}

// ── o que chegou do grupo Vybe Financeiro ──
const ANEXO: Record<string, string> = { print: 'um print', audio: 'um áudio', mensagem: 'uma mensagem' };
export const pendentes = (d: MovMais) => (d.vorcaro?.propostas || []).filter((p) => p.estado === 'pendente');
export function proposta(d: MovMais, p: Proposta, i: number, n: number) {
  const juntadas = new Set((d.vorcaro?.propostas || []).filter((x) => x.estado === 'juntada' && x.transacao_id).map((x) => String(x.transacao_id))), cand = X.candidatosDaProposta(p, tx(d), juntadas).slice(0, 3) as Tx[];
  return { id: p.id, cabeca: `chegou pelo grupo, ${i} de ${n}`, quem: `${p.autor || 'Grupo'} mandou ${ANEXO[p.anexo || ''] || 'uma mensagem'}${p.recebido_em ? ` em ${dataCurta(String(p.recebido_em).slice(0, 10))}` : ''}`, valor: comSinal(p.tipo === 'entrada' ? p.valor : -p.valor), entrada: p.tipo === 'entrada', texto: p.texto || '(sem texto)',
    jaEsta: cand[0] ? `Já está no extrato de ${dataCurta(cand[0].banco.data)}: ${cand[0].banco.historico.slice(0, 48)}. Juntar evita lançar duas vezes.` : '', candidatos: cand.map((t) => ({ id: t.id, texto: `Juntar com ${dataCurta(t.banco.data)}`, dica: t.banco.historico })), lancar: cand.length ? 'Lançar à parte' : 'Lançar' };
}
export type PropostaForm = { tipo: string; valor: string; categoria: string; cliente_id: string; quem: string; data: string };
export const propostaInicial = (p: Proposta): PropostaForm => ({ tipo: p.tipo === 'entrada' ? 'entrada' : 'saida', valor: String(p.valor || '').replace('.', ','), categoria: p.categoria || 'a_classificar', cliente_id: p.cliente_id ? String(p.cliente_id) : '', quem: p.quem || '', data: p.data || '' });
export const recusaDaProposta = (f: PropostaForm, acao: string) => (acao !== 'descartar' && !(num(f.valor) > 0) ? 'Informe o valor.' : '');
export const corpoDaProposta = (d: MovMais, acao: 'lancar' | 'juntar' | 'descartar', id: string, f: PropostaForm, transacao?: string) => ({ acao: `proposta_${acao}`, id, mudanca: { tipo: f.tipo, valor: num(f.valor), data: f.data, categoria: f.categoria, cliente_id: f.cliente_id || null, cliente_nome: nomeDe(d.clientes, f.cliente_id), quem: f.quem.trim() }, ...(transacao ? { transacao_id: transacao } : {}) });
export const AVISO_DA_PROPOSTA = { lancar: 'Lançado no extrato.', juntar: 'Juntado ao lançamento do banco.', descartar: 'Descartado.' };

// ── o que faltava na ficha do lançamento ──
const TIPO_LIGA: Record<string, string> = { salario: 'salário', pro_labore: 'pró-labore', vale: 'vale', freela: 'freela', reembolso: 'reembolso', devolucao: 'devolução de vale', nao_classificado: 'não classificado: confira a categoria' }, ORIGEM_LIGA: Record<string, string> = { manual: 'escolhida à mão', quem: 'pelo "Pago a"', extrato: 'pelo nome no extrato', apelido: 'pelo apelido' };
export function emPessoas(d: MovMais, t: Tx): string[] | null {
  if (!d.ligacoes_pessoas || (t.banco.valor > 0 && t.real.categoria !== 'devolucao_vale')) return null; const ls = (d.ligacoes_pessoas[t.id] || []).filter((l) => l.tipo);
  return ls.length ? ls.map((l) => `${l.pessoa_nome || nomeDe(d.pessoas, l.pessoa_id) || 'Pessoa'} · ${TIPO_LIGA[l.tipo || ''] || l.tipo} (${ORIGEM_LIGA[l.origem || ''] || l.origem})`) : [t.real.pessoa_id === '_ninguem' ? 'Fora de Pessoas (marcado "não é ninguém do time").' : 'Não entra em Pessoas: nenhum nome do time no "Pago a" nem no extrato.'];
}
// "Fatura quitada": só no pagamento do cartão; as faturas com item do mês do lançamento e do anterior.
export function faturasParaQuitar(d: MovMais, t: Tx): { id: string; nome: string }[] | null {
  if (t.real.categoria !== 'cartao_agencia') return null; const m = t.banco.data.slice(0, 7), antes = X.somarMeses(m, -1);
  return (d.cartao?.faturas || []).filter((f) => f.fatura === m || f.fatura === antes).sort((a, b) => b.fatura.localeCompare(a.fatura)).map((f) => ({ id: `${f.cartao}|${f.fatura}`, nome: `${f.cartao} · ${nomeMes(f.fatura)}` }));
}
