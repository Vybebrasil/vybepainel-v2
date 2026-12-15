// FINANÇAS › MOVIMENTO (rota `fin_movimento`; inventário v3/inventario/financas-hoje-movimento.md §6 a §9): tudo que
// entrou e saiu. Nesta parte: as fichas Tudo, A conferir, Entradas e Saídas, a lista por dia, a ficha do lançamento
// (com partes e "sempre assim"), o baralho de conferir, lançar à mão, "Para onde foi" e a importação do extrato.
// Em lote, Cartão, Fixos, Previsto e o que chega do grupo ficam para a parte seguinte. Só os donos.
import { pl } from './clientes.ts';
import { X } from './financeiroOficial.ts';
import { dataCurta, diaLongo, mil, nomeMes, rs, type Fin } from './finHoje.ts';
import { num } from './pacotes.ts';

export type Parte = { valor: number | string; categoria?: string; cliente_id?: string | null; cliente_nome?: string; quem?: string; descricao?: string; pessoa_id?: string | null; pessoa_nome?: string; competencia?: string };
export type Tx = { id: string; banco: { data: string; ordem?: number; historico: string; documento?: string; valor: number; saldo?: number | null; contraparte?: string; origem?: string };
  sugestao?: { categoria?: string; quem?: string; revisar?: boolean; regra?: string; nota?: string; cliente_nome?: string; pessoa_nome?: string; opcoes?: string[] };
  real: { categoria?: string; quem?: string; descricao?: string; cliente_id?: string | null; cliente_nome?: string; pessoa_id?: string | null; pessoa_nome?: string; fixo_id?: string | null; fatura?: string; forma?: string; partes?: Parte[]; status?: string; competencia?: string; conferido?: boolean; conferido_por?: string; lancado_por?: string } };
export type Mov = Omit<Fin, 'transacoes' | 'clientes' | 'fixos'> & { transacoes?: Tx[]; clientes?: { id: string; nome: string; ativo?: boolean }[]; pessoas?: { id: string; nome: string }[]; fixos?: { id: string; nome: string; valor: number; ativo?: boolean }[];
  regras?: { id: string; quando?: { contem?: string }; categoria?: string; quem?: string; cliente_nome?: string; pessoa_nome?: string; fixo_id?: string; revisar?: boolean }[]; regras_padrao?: { id: string; quando?: { contem?: string; comeca?: string }; categoria?: string; revisar?: boolean }[];
  importacoes?: { em: string; por?: string; de?: string; ate?: string; novas?: number; repetidas?: number }[]; apagados?: { id: string; data: string; historico: string; valor: number; apagado_por?: string }[]; total_apagados?: number };

const semAcento = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const comSinal = (v: number) => (v === 0 ? rs(0) : `${v > 0 ? '+' : '−'}${rs(Math.abs(v))}`);
const cats = (d: Mov) => d.categorias || X.CATEGORIAS, cat = (d: Mov, id?: string) => cats(d).find((c) => c.id === id), nomeCat = (d: Mov, id?: string) => cat(d, id)?.nome || 'A classificar';
const lista = (d: Mov) => (d.transacoes || []) as Tx[];
export const contraparteDe = (t: Tx) => t.banco.contraparte || X.contraparte(t.banco.historico) || '';

// ── as fichas e a lista ──
export const FICHAS = [['todos', 'Tudo'], ['conferir', 'A conferir'], ['lote', 'Em lote'], ['entradas', 'Entradas'], ['saidas', 'Saídas'], ['cartao', 'Cartão'], ['fixos', 'Fixos'], ['previsto', 'Previsto']] as const;
export const DE_OUTRA_LISTA = ['lote', 'cartao', 'fixos', 'previsto'];
export type Filtro = { chip: string; grupo: string; cat: string; busca: string };
export const FILTRO_INICIAL: Filtro = { chip: 'conferir', grupo: '', cat: '', busca: '' };
export function fichas(d: Mov, mes: string) { const l = lista(d), doMes = l.filter((t) => t.banco.data.startsWith(mes));
  return [{ id: 'todos', nome: 'Tudo', n: doMes.length }, { id: 'conferir', nome: 'A conferir', n: l.filter((t) => !t.real.conferido).length }, { id: 'entradas', nome: 'Entradas', n: doMes.filter((t) => t.banco.valor > 0).length }, { id: 'saidas', nome: 'Saídas', n: doMes.filter((t) => t.banco.valor < 0).length }]; }
const textoDe = (d: Mov, t: Tx) => semAcento([t.banco.historico, t.real.quem, t.real.descricao, t.real.cliente_nome, t.real.pessoa_nome, nomeCat(d, t.real.categoria), Math.abs(t.banco.valor).toFixed(2).replace('.', ','), ...(t.real.partes || []).map((p) => p.cliente_nome)].join(' '));
// "A conferir" sem filtro extra olha o extrato inteiro; as outras, o mês do topo. Com grupo ou categoria, a ficha não filtra.
export function filtrar(d: Mov, mes: string, f: Filtro): Tx[] {
  const extra = Boolean(f.grupo || f.cat), base = f.chip === 'conferir' && !extra ? lista(d) : lista(d).filter((t) => t.banco.data.startsWith(mes)), busca = semAcento(f.busca.slice(0, 60)).trim();
  return base.filter((t) => { const ps = X.pedacos(t);
    if (f.grupo && !ps.some((p) => p.valor < 0 && cat(d, p.categoria)?.grupo === f.grupo)) return false; if (f.cat && !ps.some((p) => p.categoria === f.cat)) return false;
    if (!extra && ((f.chip === 'conferir' && t.real.conferido) || (f.chip === 'entradas' && !(t.banco.valor > 0)) || (f.chip === 'saidas' && !(t.banco.valor < 0)))) return false;
    return !busca || textoDe(d, t).includes(busca); }).sort((a, b) => b.banco.data.localeCompare(a.banco.data) || (b.banco.ordem || 0) - (a.banco.ordem || 0));
}
export function linha(d: Mov, t: Tx) {
  const r = t.real, n = r.partes?.length || 0, boleto = r.categoria === 'receita_boleto' && !n, quem = n ? [...new Set(r.partes!.map((p) => p.cliente_nome || p.pessoa_nome || p.quem).filter(Boolean))].join(', ') : r.cliente_nome || r.pessoa_nome || r.quem || '';
  const selo = r.categoria === 'a_classificar' ? ['a classificar', 'perigo'] : boleto ? ['dividir', 'alerta'] : !r.conferido ? ['Vorcaro sugere', 'alerta'] : r.categoria === 'cartao_agencia' ? ['cartão', 'azul'] : n ? [`dividido em ${n}`, ''] : r.cliente_id ? ['cliente', 'pronto'] : r.pessoa_id ? ['pessoa', 'roxo'] : r.fixo_id ? ['fixo', ''] : ['conferido', ''];
  return { id: t.id, historico: t.banco.historico, selo: selo[0], tom: selo[1], texto: boleto ? 'entre clientes' : `${nomeCat(d, r.categoria)}${quem ? ` · ${quem}` : ''}`, valor: comSinal(t.banco.valor), entrada: t.banco.valor > 0, conferido: Boolean(r.conferido) };
}
// Um separador por dia; com a lista cruzando anos (em "A conferir"), o dia leva o ano.
export function porDia(l: Tx[]): { dia: string; rotulo: string; itens: Tx[] }[] {
  const anos = new Set(l.map((t) => t.banco.data.slice(0, 4))).size > 1, out: { dia: string; rotulo: string; itens: Tx[] }[] = [];
  for (const t of l) { const u = out[out.length - 1]; if (u && u.dia === t.banco.data) u.itens.push(t); else out.push({ dia: t.banco.data, rotulo: `${diaLongo(t.banco.data)}${anos ? ` de ${t.banco.data.slice(0, 4)}` : ''}`, itens: [t] }); }
  return out;
}
export const vazioDaLista = (d: Mov, f: Filtro) => (!lista(d).length ? 'Sem extrato ainda. Importe o extrato da conta PJ (OFX, CSV ou Excel).' : f.chip === 'conferir' && !f.grupo && !f.cat && !f.busca.trim() ? 'Tudo conferido.' : 'Nada com esse filtro.');
export const frase = (d: Mov, mes: string) => { const l = lista(d), n = l.filter((t) => t.banco.data.startsWith(mes)).length, c = l.filter((t) => !t.real.conferido).length; return `extrato de ${nomeMes(mes)} · ${pl(n, 'lançamento', 'lançamentos')}${c ? ` · ${c} para conferir` : ' · tudo conferido'}`; };

// ── "Para onde foi": uma barra por categoria do mês, entradas primeiro ──
export function paraOndeFoi(d: Mov, mes: string) {
  const c = X.resumo(lista(d), { mes }).categorias.filter((x) => x.total !== 0), maior = Math.max(1, ...c.map((x) => Math.abs(x.total))), ord = (a: typeof c[number], b: typeof c[number]) => Math.abs(b.total) - Math.abs(a.total);
  return [...c.filter((x) => x.total > 0).sort(ord), ...c.filter((x) => x.total < 0).sort(ord)].map((x) => ({ id: x.categoria, nome: x.nome, sub: pl(x.quantidade, 'lançamento', 'lançamentos'), valor: `${x.total > 0 ? '+' : ''}${mil(Math.abs(x.total)).replace('R$ ', '')}`, barra: Math.max(2, Math.round((Math.abs(x.total) / maior) * 100)), tom: x.categoria === 'a_classificar' ? 'perigo' : x.total > 0 ? 'pronto' : '' }));
}
export const regrasDoDono = (d: Mov) => (d.regras || []).map((r) => ({ id: r.id, texto: [`"${r.quando?.contem || ''}" → ${nomeCat(d, r.categoria)}`, r.pessoa_nome ? `para ${r.pessoa_nome}` : '', r.quem, r.cliente_nome, r.fixo_id ? `fixo ${(d.fixos || []).find((f) => String(f.id) === String(r.fixo_id))?.nome || ''}`.trim() : ''].filter(Boolean).join(' · ') }));
export const regrasProntas = (d: Mov) => (d.regras_padrao || []).map((r) => ({ id: r.id, texto: `"${r.quando?.contem || r.quando?.comeca || ''}" → ${nomeCat(d, r.categoria)}${r.revisar ? ' (você confere)' : ''}` }));
export const importacoes = (d: Mov) => (d.importacoes || []).slice().sort((a, b) => String(b.em).localeCompare(String(a.em))).slice(0, 4).map((i) => ({ chave: i.em, texto: [dataCurta(String(i.em).slice(0, 10)), i.por, i.de && i.ate ? `${dataCurta(i.de)} a ${dataCurta(i.ate)}` : '', i.repetidas ? `${i.repetidas} já estavam` : ''].filter(Boolean).join(' · '), novas: String(i.novas ?? 0) }));
export const apagados = (d: Mov) => ({ total: d.total_apagados ?? (d.apagados || []).length, itens: (d.apagados || []).map((a) => ({ id: a.id, texto: `${dataCurta(a.data)} · ${a.historico}${a.apagado_por ? ` · apagou ${a.apagado_por}` : ''}`, valor: comSinal(a.valor) })) });

// ── o baralho de conferir: um por vez, do mais novo para o mais antigo ──
export function baralho(d: Mov, pulados: string[]) {
  const sem = lista(d).filter((t) => !t.real.conferido).sort((a, b) => b.banco.data.localeCompare(a.banco.data)), fila = sem.filter((t) => !pulados.includes(t.id)), t = fila[0] || null;
  if (!t) return { total: sem.length, posicao: 0, carta: null, vazio: sem.length ? `Você pulou ${sem.length === 1 ? 'o 1 que falta' : `os ${sem.length} que faltam`}.` : 'Tudo conferido.', pulados: sem.length };
  const sabe = Boolean(t.real.categoria && t.real.categoria !== 'a_classificar'), quem = t.real.cliente_nome || t.real.pessoa_nome || t.sugestao?.pessoa_nome || t.real.quem || '', cp = contraparteDe(t), duas = cp.split(/\s+/).slice(0, 2).join(' ');
  return { total: sem.length, posicao: sem.length - fila.length + 1, vazio: '', pulados: sem.length - fila.length,
    carta: { id: t.id, historico: t.banco.historico, data: dataCurta(t.banco.data), valor: comSinal(t.banco.valor), entrada: t.banco.valor > 0, sabe, titulo: sabe ? 'O Vorcaro acha que é' : 'O Vorcaro ainda não sabe', palpite: sabe ? `${nomeCat(d, t.real.categoria)}${quem ? ` · ${quem}` : ''}` : 'Diga para onde foi', nota: t.sugestao?.nota || '',
      sempre: sabe && duas && !t.sugestao?.regra ? { texto: `Sempre que for ${duas}, lançar assim`, contem: duas } : null } };
}

// ── a ficha do lançamento ──
export const SITUACOES = [['pago', 'Pago'], ['nao_pago', 'Não pago'], ['em_aberto', 'Em aberto']] as const;
export function origem(t: Tx): string { const por = t.real.lancado_por || ''; return t.banco.origem === 'mao' ? `Lançado à mão${por ? ` por ${por}` : ''}` : t.banco.origem === 'whatsapp' ? `Veio do grupo Vybe Financeiro${por ? `, mandado por ${por}` : ''}` : `Veio do extrato do banco${t.real.conferido && t.real.conferido_por ? ` · conferido por ${t.real.conferido_por}` : ''}`; }
// As categorias do sentido do lançamento (mais "A classificar"; nas saídas, também as transferências), por grupo.
export function categoriasPara(d: Mov, tipo: 'entrada' | 'saida' | ''): { grupo: string; itens: { id: string; nome: string }[] }[] {
  const g = new Map<string, { id: string; nome: string }[]>(); for (const c of cats(d)) { if (tipo && c.tipo !== tipo && c.tipo !== 'indefinido' && !(tipo === 'saida' && c.tipo === 'transferencia')) continue; g.set(c.grupo, [...(g.get(c.grupo) || []), { id: c.id, nome: c.nome }]); }
  return [...g].map(([grupo, itens]) => ({ grupo, itens }));
}
export type Form = { categoria: string; cliente_id: string; quem: string; forma: string; pessoa_id: string; fixo_id: string; competencia: string; descricao: string; fatura: string };
export const formDe = (t: Tx): Form => ({ categoria: t.real.categoria || 'a_classificar', cliente_id: t.real.cliente_id ? String(t.real.cliente_id) : '', quem: t.real.quem || '', forma: X.formaDe(t) || '', pessoa_id: t.real.pessoa_id ? String(t.real.pessoa_id) : '', fixo_id: t.real.fixo_id ? String(t.real.fixo_id) : '', competencia: t.real.competencia || t.banco.data.slice(0, 7), descricao: t.real.descricao || '', fatura: t.real.fatura || '' });
export function ficha(d: Mov, t: Tx) {
  const entrada = t.banco.valor > 0, b = t.banco;
  return { titulo: b.historico, valor: comSinal(b.valor), entrada, quando: `${diaLongo(b.data, true)} · ${origem(t)}`, noBanco: [dataCurta(b.data), b.historico, b.documento ? `doc ${b.documento}` : '', comSinal(b.valor), b.saldo != null ? `saldo ${rs(b.saldo)}` : ''].filter(Boolean).join(' · '),
    categorias: categoriasPara(d, entrada ? 'entrada' : 'saida'), clientes: (d.clientes || []).filter((c) => c.ativo !== false || String(c.id) === String(t.real.cliente_id)).map((c) => ({ id: String(c.id), nome: c.nome })), pessoas: (d.pessoas || []).map((p) => ({ id: String(p.id), nome: p.nome })),
    fixos: entrada ? [] : (d.fixos || []).filter((f) => f.ativo !== false || String(f.id) === String(t.real.fixo_id)).map((f) => ({ id: String(f.id), nome: `${f.nome} · ${rs(f.valor)}` })), formas: X.FORMAS_LANCAMENTO, rotuloDeQuem: entrada ? 'Recebido de' : 'Pago a', dicaDeQuem: contraparteDe(t) || (entrada ? 'quem mandou o dinheiro' : 'posto, gráfica, Adobe'),
    sugestao: t.sugestao?.nota ? `${t.sugestao.nota}${t.sugestao.regra ? ` · regra ${t.sugestao.regra}` : ''}` : '', opcoes: (t.sugestao?.opcoes || []).map((id) => ({ id, nome: nomeCat(d, id) })), situacao: t.real.status || 'pago', doBanco: b.saldo != null,
    fixoLigado: t.real.fixo_id ? (d.fixos || []).find((f) => String(f.id) === String(t.real.fixo_id))?.nome || '' : '', podeVirarFixo: !entrada && !t.real.fixo_id };
}
// As partes: o rascunho guarda texto (o que a pessoa digita); a soma tem de bater com o valor do banco, ao centavo.
export type Rascunho = { valor: string; categoria: string; cliente_id: string; pessoa_id: string; quem: string; competencia: string };
const cent = (v: number | string) => Math.round((typeof v === 'number' ? v : num(v)) * 100), txt = (c: number) => (c / 100).toFixed(2).replace('.', ',');
const vazia = (t: Tx): Rascunho => ({ valor: '', categoria: t.real.categoria || 'a_classificar', cliente_id: '', pessoa_id: '', quem: '', competencia: t.real.competencia || t.banco.data.slice(0, 7) });
export const partesDe = (t: Tx): Rascunho[] => (t.real.partes || []).map((p) => ({ valor: txt(cent(p.valor)), categoria: p.categoria || t.real.categoria || 'a_classificar', cliente_id: p.cliente_id ? String(p.cliente_id) : '', pessoa_id: p.pessoa_id ? String(p.pessoa_id) : '', quem: p.quem || '', competencia: p.competencia || t.banco.data.slice(0, 7) }));
export function dividir(t: Tx): Rascunho[] { const total = cent(Math.abs(t.banco.valor)), meia = Math.round(total / 2); return [{ ...vazia(t), valor: txt(meia), cliente_id: t.real.cliente_id ? String(t.real.cliente_id) : '' }, { ...vazia(t), valor: txt(total - meia) }]; }
export const maisUmaParte = (t: Tx, l: Rascunho[]) => [...l, vazia(t)];
export function seloDasPartes(t: Tx, l: Rascunho[]): { texto: string; tom: string; falta: number } | null {
  if (!l.length) return null; const dif = cent(Math.abs(t.banco.valor)) - l.reduce((s, p) => s + cent(p.valor), 0);
  return dif === 0 ? { texto: 'fechou', tom: 'pronto', falta: 0 } : dif > 0 ? { texto: `faltam ${rs(dif / 100)}`, tom: 'perigo', falta: dif / 100 } : { texto: `passou ${rs(-dif / 100)}`, tom: 'perigo', falta: 0 };
}
// "Resto": põe o que falta na primeira parte sem valor, ou numa parte nova.
export function porOResto(t: Tx, l: Rascunho[]): Rascunho[] { const s = seloDasPartes(t, l); if (!s || !s.falta) return l; const k = l.findIndex((p) => !cent(p.valor)); return k >= 0 ? l.map((p, i) => (i === k ? { ...p, valor: txt(cent(s.falta)) } : p)) : [...l, { ...vazia(t), valor: txt(cent(s.falta)) }]; }
export function recusaDaFicha(t: Tx, l: Rascunho[]): string {
  if (!l.length) return ''; if (l.length > 30) return 'No máximo 30 partes.'; if (l.some((p) => !(cent(p.valor) > 0))) return 'Toda parte precisa de um valor.';
  const s = seloDasPartes(t, l)!; return s.texto === 'fechou' ? '' : `As partes somam ${txt(l.reduce((x, p) => x + cent(p.valor), 0))} e o banco mostra ${txt(cent(Math.abs(t.banco.valor)))}.`;
}
const nomeDe = (l: { id: string; nome: string }[] | undefined, id: string) => (l || []).find((x) => String(x.id) === id)?.nome || '';
export const NINGUEM = '_ninguem';
export const corpoDeEditar = (d: Mov, t: Tx, f: Form, partes: Rascunho[]) => ({ acao: 'editar', id: t.id, mudanca: { categoria: f.categoria, cliente_id: f.cliente_id || null, cliente_nome: nomeDe(d.clientes, f.cliente_id), quem: f.quem.trim(), competencia: f.competencia, descricao: f.descricao.trim(), conferido: true,
  pessoa_id: f.pessoa_id || null, pessoa_nome: f.pessoa_id === NINGUEM ? '' : nomeDe(d.pessoas, f.pessoa_id), ...(t.banco.valor < 0 ? { fixo_id: f.fixo_id || null } : {}), ...(f.forma ? { forma: f.forma } : {}), ...(f.fatura ? { fatura: f.fatura } : {}),
  partes: partes.map((p) => ({ valor: cent(p.valor) / 100, categoria: t.banco.valor > 0 ? f.categoria : p.categoria, cliente_id: p.cliente_id || null, cliente_nome: nomeDe(d.clientes, p.cliente_id), pessoa_id: p.pessoa_id || null, pessoa_nome: nomeDe(d.pessoas, p.pessoa_id), quem: p.quem.trim(), competencia: p.competencia })) } });
export const corpoDaSituacao = (t: Tx, status: string) => ({ acao: 'editar', id: t.id, mudanca: { status } });
export const corpoDeConferir = (t: Tx) => ({ acao: 'editar', id: t.id, mudanca: { conferido: true } });
// Depois de salvar: o próximo sem conferir do mesmo mês, mais antigo que este.
export function proximoAConferir(d: Mov, mes: string, depoisDe: string): string { const doMes = lista(d).filter((t) => t.banco.data.startsWith(mes)).slice().reverse(), i = doMes.findIndex((t) => t.id === depoisDe); return doMes.slice(i + 1).find((t) => !t.real.conferido)?.id || ''; }
export const perguntaDeApagar = (t: Tx) => ({ titulo: t.banco.saldo != null ? 'Apagar este lançamento do banco?' : 'Apagar este lançamento?', texto: `${dataCurta(t.banco.data)} · ${t.banco.historico} · ${comSinal(t.banco.valor)}. ${t.banco.saldo != null ? 'Ele sai das contas e não volta ao reimportar o extrato. ' : 'Ele sai das contas. '}Fica em "Apagados", de onde volta com um toque.` });

// ── "Sempre assim": a regra leva o que está no formulário naquele momento ──
export type Regra = { contem: string; sinal: string; revisar: boolean };
export function regraInicial(t: Tx): Regra { const cp = contraparteDe(t); return { contem: cp ? cp.split(/\s+/).slice(0, 2).join(' ') : t.banco.historico.split(/\s+/).slice(0, 3).join(' '), sinal: t.banco.valor < 0 ? 'saida' : 'entrada', revisar: false }; }
export const recusaDaRegra = (r: Regra) => (r.contem.trim().length < 3 ? 'Diga um pedaço do histórico com pelo menos 3 letras.' : '');
export const corpoDaRegra = (d: Mov, r: Regra, f: Form) => ({ acao: 'regra_salvar', regra: { contem: r.contem.trim(), sinal: r.sinal, revisar: r.revisar, categoria: f.categoria, quem: f.quem.trim(), cliente_id: f.cliente_id || null, cliente_nome: nomeDe(d.clientes, f.cliente_id), pessoa_id: f.pessoa_id && f.pessoa_id !== NINGUEM ? f.pessoa_id : null, pessoa_nome: f.pessoa_id === NINGUEM ? '' : nomeDe(d.pessoas, f.pessoa_id), fixo_id: f.fixo_id || null } });
export const avisoDaRegra = (n: number) => `Regra criada; ${n === 1 ? '1 lançamento mudou' : `${n} lançamentos mudaram`}.`;

// ── lançar à mão ──
export type Mao = { tipo: string; valor: string; data: string; categoria: string; forma: string; cliente_id: string; quem: string; status: string; texto: string; repete: boolean; fixo_dia: string };
export const maoInicial = (hoje: string): Mao => ({ tipo: 'saida', valor: '', data: hoje, categoria: 'a_classificar', forma: 'dinheiro', cliente_id: '', quem: '', status: 'pago', texto: '', repete: false, fixo_dia: '' });
export function recusaDaMao(d: Mov, m: Mao): string {
  if (!(num(m.valor) > 0)) return 'Informe o valor.'; if (!/^\d{4}-\d{2}-\d{2}$/.test(m.data)) return 'Informe o dia.'; if (m.texto.length > 600) return 'O que foi: máximo de 600 caracteres.';
  if (m.tipo === 'saida' && m.repete) { if (cat(d, m.categoria)?.tipo !== 'saida') return 'Escolha para onde vai a conta fixa (a categoria).'; if (!(m.texto.trim() || m.quem.trim())) return 'Dê um nome à conta fixa (em "O que foi").'; if (m.fixo_dia.trim() && !(Number(m.fixo_dia) >= 1 && Number(m.fixo_dia) <= 31)) return 'O vencimento é um dia de 1 a 31.'; }
  return '';
}
export const corpoDaMao = (d: Mov, m: Mao) => ({ acao: 'lancar_mao', lancamento: { tipo: m.tipo, valor: num(m.valor), data: m.data, categoria: m.categoria, forma: m.forma, cliente_id: m.cliente_id || null, cliente_nome: nomeDe(d.clientes, m.cliente_id), quem: m.quem.trim(), status: m.status, texto: m.texto.trim() },
  ...(m.tipo === 'saida' && m.repete ? { fixo: { repete: true, nome: m.texto.trim() || m.quem.trim(), dia: m.fixo_dia.trim() ? Number(m.fixo_dia) : Number(m.data.slice(8, 10)) } } : {}) });
export const avisoDaMao = (m: Mao) => (m.tipo === 'saida' && m.repete ? 'Lançado e cadastrado como conta fixa.' : 'Lançado.');

// ── importar extrato: o que a prévia do servidor diz, antes de gravar ──
export type Previa = { formato?: string; agencia?: string; conta?: string; avisos?: string[]; novas: number; repetidas?: number; de_outro_formato?: number; transacoes?: (Tx & { ja_importada?: boolean })[]; meses?: { mes: string; lancamentos: number; entradas: number; saidas: number; cartao_e_transferencias?: number }[] };
export function previaDoExtrato(d: Mov, p: Previa, nome: string) {
  const todas = p.transacoes || [], novas = todas.filter((t) => !t.ja_importada), datas = todas.map((t) => t.banco.data).sort(), porCat = new Map<string, number>(); for (const t of novas) porCat.set(t.real.categoria || 'a_classificar', (porCat.get(t.real.categoria || 'a_classificar') || 0) + 1);
  return { titulo: `Prévia: ${nome || 'extrato'}`, resumo: `${pl(p.novas, 'lançamento novo', 'lançamentos novos')}${p.repetidas ? ` · ${p.repetidas} já estavam aqui${p.de_outro_formato ? ` (${p.de_outro_formato} vieram antes em outro formato)` : ''}` : ''}`,
    arquivo: [datas.length ? `De ${dataCurta(datas[0])} a ${dataCurta(datas[datas.length - 1])}` : '', pl(todas.length, 'lançamento no arquivo', 'lançamentos no arquivo'), (p.formato || '').toUpperCase(), p.agencia || p.conta ? `agência ${p.agencia || '—'} conta ${p.conta || '—'}` : ''].filter(Boolean).join(' · '), avisos: (p.avisos || []).join(' · '),
    meses: (p.meses || []).map((m) => ({ mes: m.mes, titulo: `${nomeMes(m.mes)} · ${pl(m.lancamentos, 'lançamento', 'lançamentos')}`, texto: `entrou ${rs(m.entradas)} · saiu ${rs(m.saidas + (m.cartao_e_transferencias || 0))}` })),
    classificado: [...porCat].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${nomeCat(d, id)}: ${n}`).join(' · '), ultimos: novas.slice(-12).reverse().map((t) => ({ id: t.id, texto: `${dataCurta(t.banco.data)} · ${t.banco.historico}`, categoria: nomeCat(d, t.real.categoria), conferir: !t.real.conferido, valor: comSinal(t.banco.valor) })),
    botao: p.novas ? `Importar ${pl(p.novas, 'lançamento', 'lançamentos')}` : 'Nada novo para importar', ultimoMes: datas.length ? datas[datas.length - 1].slice(0, 7) : '' };
}
export const avisoDaImportacao = (novas: number, repetidas: number) => `${novas === 1 ? 'Entrou 1 lançamento novo' : `Entraram ${novas} lançamentos novos`}${repetidas ? ` (${repetidas} já estavam)` : ''}.`;
export const AJUDA = 'Só os quatro donos. Tudo que entrou e saiu. Em A conferir, um lançamento por vez: confirme a sugestão do Vorcaro (com "sempre assim" vira regra), diga o que foi, divida ou pule. Clicar numa linha abre a ficha para corrigir. Importar o extrato mostra uma prévia antes de gravar, e o que já estava não duplica.';
