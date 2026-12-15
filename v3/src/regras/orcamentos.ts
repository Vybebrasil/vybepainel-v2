// ORÇAMENTOS (rota `orcamentos`; inventário v3/inventario/comercial-pacotes-orcamentos.md, parte B): as propostas a
// partir dos pacotes, agrupadas pelo que pede atenção, a proposta escolhida, o cartão do VYBES, o formulário de novo
// orçamento (pacotes × quantidade), a conta de retorno para o cliente e o documento para imprimir. O orçamento não se
// edita nem se apaga: duplica-se. "Enviado" é anotação: nada sai para o cliente por aqui.
import { pl } from './clientes.ts';
import { milhar, reais } from './funil.ts';
import { num } from './pacotes.ts';

export type Item = { pacote_id?: string; nome: string; tipo: string; preco: number; entregas?: string[]; quantidade?: number };
export type Totais = { subtotal_recorrente?: number; subtotal_avulso?: number; desconto?: number; total_recorrente?: number; total_avulso?: number; total?: number };
export type Orc = { id: string; cliente_nome: string; itens?: Item[]; desconto_percentual?: number; validade?: string; status: string; criado_em?: string; criado_por_nome?: string | null; aprovado_dia?: string | null; totais?: Totais; observacoes?: string; oportunidade_id?: string | null };
export type PacoteAtivo = { id: string; nome: string; tipo: string; preco: number; carga?: Record<string, number> };
export type Dados = { pode?: { editar_comercial?: boolean }; capacidade?: { capacidades?: Record<string, number>; pessoas?: { id?: string | number; monday_user_id?: string | number; cargo?: string }[] } | null; orcamentos?: Orc[]; oportunidades?: { id: string; nome: string }[]; pacotes?: PacoteAtivo[] };

const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const meioDia = (iso: string) => new Date(`${iso}T12:00:00`).getTime(), dias = (a: string, b: string) => Math.round((meioDia(b) - meioDia(a)) / 864e5), ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`, data = (iso: string) => `${ddmm(iso)}/${iso.slice(0, 4)}`;
const semAcento = (v: unknown) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// O dia de Irecê (UTC−3) em que o orçamento foi criado.
export const criadoDia = (o: Orc) => (o.criado_em ? new Date(new Date(o.criado_em).getTime() - 3 * 3600e3).toISOString().slice(0, 10) : '');
export const pode = (d: Dados) => Boolean(d.pode?.editar_comercial);
const rec = (o: Orc) => o.totais?.total_recorrente || 0, avu = (o: Orc) => o.totais?.total_avulso || 0, mensal = (l: Orc[]) => l.reduce((t, o) => t + rec(o), 0);
export const falta = (o: Orc, hoje: string) => (o.validade ? dias(hoje, o.validade) : null);
const vencido = (o: Orc, hoje: string) => o.status === 'enviado' && (falta(o, hoje) ?? 0) < 0, vencendo = (o: Orc, hoje: string) => { const f = falta(o, hoje); return o.status === 'enviado' && f != null && f >= 0 && f <= 7; };
export const itensDe = (o: Orc) => (o.itens || []).map((i) => i.nome).join(' + ') || 'sem itens';
export const valorDe = (o: Orc) => [rec(o) ? `${reais(rec(o))} por mês` : '', avu(o) ? `${reais(avu(o))} avulso` : ''].filter(Boolean).join(' + ') || 'R$ 0';
export function prazo(o: Orc, hoje: string): { texto: string; tom: string } | null {
  const f = falta(o, hoje); if (f == null || o.status !== 'enviado') return null;
  return f < 0 ? { texto: `venceu há ${pl(-f, 'dia', 'dias')}`, tom: 'perigo' } : f === 0 ? { texto: 'vence hoje', tom: 'perigo' } : f === 1 ? { texto: 'vence amanhã', tom: 'perigo' } : f <= 7 ? { texto: `vence em ${f} dias`, tom: 'alerta' } : null;
}

// ── fichas, grupos e a linha ──
const REGRA: Record<string, (o: Orc, hoje: string) => boolean> = { todos: () => true, abertos: (o) => o.status === 'enviado', aprovados: (o) => o.status === 'aceito', recusados: (o) => o.status === 'recusado', rascunho: (o) => o.status === 'rascunho', vencendo, vencidos: vencido };
const NOME: Record<string, string> = { todos: 'Todos', abertos: 'Abertos', aprovados: 'Aprovados', recusados: 'Recusados', rascunho: 'Rascunho', vencendo: 'Vencem em 7 dias', vencidos: 'Vencidos' };
// As sete fichas ficam à vista sempre que têm algum orçamento (antes três delas sumiam ao trocar de ficha).
export const fichas = (d: Dados, atual: string, hoje: string) => Object.keys(REGRA).map((id) => ({ id, nome: NOME[id], n: (d.orcamentos || []).filter((o) => REGRA[id](o, hoje)).length })).filter((f, k) => k < 4 || f.n > 0 || f.id === atual);
export const fichaValida = (ficha: string) => (REGRA[ficha] ? ficha : 'todos');
export type Grupo = 'Agora' | 'Andando' | 'Fechados';
export function listar(d: Dados, ficha: string, busca: string, hoje: string): { grupo: Grupo; primeiro: boolean; o: Orc }[] {
  const t = semAcento(busca.slice(0, 60)), l = (d.orcamentos || []).filter((o) => REGRA[fichaValida(ficha)](o, hoje)).filter((o) => !t || semAcento(`${o.cliente_nome} ${itensDe(o)}`).includes(t));
  const agora = l.filter((o) => vencido(o, hoje) || vencendo(o, hoje)).sort((a, b) => (a.validade || '').localeCompare(b.validade || '')), andando = l.filter((o) => (o.status === 'enviado' || o.status === 'rascunho') && !agora.includes(o)), fechados = l.filter((o) => o.status === 'aceito' || o.status === 'recusado');
  return ([['Agora', agora], ['Andando', andando], ['Fechados', fechados]] as [Grupo, Orc[]][]).flatMap(([grupo, x]) => x.map((o, k) => ({ grupo, primeiro: k === 0, o })));
}
export const vazio = (d: Dados, busca: string) => ((d.orcamentos || []).length ? (busca.trim() ? 'Nenhum orçamento com esse texto.' : 'Nenhum orçamento neste filtro.') : (d.pacotes || []).length ? 'Nenhum orçamento ainda. As propostas saem dos pacotes.' : 'Nenhum orçamento ainda: falta um pacote ativo.');
const SITUACAO: Record<string, string> = { rascunho: 'Rascunho', enviado: 'Enviado', aceito: 'Aprovado', recusado: 'Recusado' };
export function linha(o: Orc, hoje: string) {
  const p = prazo(o, hoje), c = criadoDia(o), ha = c ? (dias(c, hoje) <= 0 ? 'hoje' : `há ${pl(dias(c, hoje), 'dia', 'dias')}`) : '';
  return { cliente: o.cliente_nome, itens: itensDe(o), valor: rec(o) ? reais(rec(o)) : avu(o) ? reais(avu(o)) : 'R$ 0', sufixo: rec(o) ? 'por mês' : avu(o) ? 'avulso' : '', situacao: SITUACAO[o.status] || o.status,
    tom: o.status === 'aceito' ? 'pronto' : o.status === 'recusado' ? 'cinza' : p?.tom || (o.status === 'rascunho' ? 'cinza' : ''), extra: o.status === 'enviado' ? p?.texto || (o.validade ? `até ${ddmm(o.validade)}` : '') : o.status === 'aceito' ? (o.aprovado_dia ? ddmm(o.aprovado_dia) : '') : o.status === 'rascunho' ? ha : '' };
}

// ── a proposta escolhida ──
const BOTAO: Record<string, string> = { enviado: 'Marcar como enviado', aceito: 'Marcar aprovado', recusado: 'Marcar recusado', rascunho: 'Voltar a rascunho' };
export function proposta(d: Dados, o: Orc, hoje: string) {
  const c = criadoDia(o), f = falta(o, hoje), t = o.totais || {}, r = rec(o), a = avu(o);
  return { titulo: `Proposta para ${o.cliente_nome}`, situacao: (SITUACAO[o.status] || o.status).toLowerCase(),
    cabeca: [c ? `Criada em ${Number(c.slice(8, 10))} de ${MES[Number(c.slice(5, 7)) - 1]}${o.criado_por_nome ? ` por ${o.criado_por_nome}` : ''}.` : '', o.validade ? `Vale até ${data(o.validade)}${f != null && f < 0 ? ' (vencida)' : ''}.` : ''].filter(Boolean).join(' '),
    itens: (o.itens || []).map((i, k) => ({ chave: `${k}:${i.nome}`, nome: i.nome, sub: `${i.quantidade ?? 1}× · ${i.tipo === 'recorrente' ? 'mensal' : 'avulso'}`, valor: reais(Math.round(i.preco * (i.quantidade ?? 1) * 100) / 100) })),
    desconto: (o.desconto_percentual || 0) > 0 ? `${String(o.desconto_percentual).replace('.', ',')}%${t.desconto ? ` · − ${reais(t.desconto)}` : ''}` : '',
    total: { rotulo: r ? 'Por mês' : a ? 'Avulso' : 'Total', valor: reais(r || a || 0), mais: r && a ? `mais ${reais(a)} avulso` : '' },
    status: pode(d) ? ['enviado', 'aceito', 'recusado', 'rascunho'].filter((s) => s !== o.status).map((s) => ({ status: s, texto: BOTAO[s] })) : [], duplicar: pode(d) && (d.pacotes || []).length > 0 };
}
export const corpoDoStatus = (o: Orc, status: string) => ({ acao: 'orcamento_status', id: o.id, status });
// Sair de "aprovado" apaga quem e quando aprovou: a tela pergunta antes.
export const perguntaDoStatus = (o: Orc) => (o.status === 'aceito' ? { titulo: 'Tirar a aprovação?', texto: `O orçamento de ${o.cliente_nome} deixa de constar como aprovado, e a data e quem aprovou se perdem.` } : null);

// ── o alto, o pé e a consulta ──
const de = (d: Dados, s: string) => (d.orcamentos || []).filter((o) => o.status === s);
export function frase(d: Dados) { const ab = de(d, 'enviado'), m = mensal(ab); return `propostas a partir dos pacotes · ${pl(ab.length, 'aberta', 'abertas')}${m ? ` · ${milhar(m)} por mês em aberto` : ''}`; }
export function deOlho(d: Dados, hoje: string) { const l = d.orcamentos || [];
  return { aberto: `${milhar(mensal(de(d, 'enviado')))} em aberto`, fichas: [{ id: 'vencendo', n: l.filter((o) => vencendo(o, hoje)).length, um: 'a vencer', varios: 'a vencer', tom: 'perigo' }, { id: 'vencidos', n: l.filter((o) => vencido(o, hoje)).length, um: 'vencido', varios: 'vencidos', tom: 'perigo' }, { id: 'rascunho', n: de(d, 'rascunho').length, um: 'rascunho', varios: 'rascunhos', tom: '' }].filter((f) => f.n > 0).map((f) => ({ id: f.id, texto: pl(f.n, f.um, f.varios), tom: f.tom })) }; }
export function noTotal(d: Dados) { const ap = de(d, 'aceito'), rc = de(d, 'recusado'), ab = de(d, 'enviado');
  return [{ valor: String(ab.length), rotulo: ab.length === 1 ? 'aberto' : 'abertos' }, { valor: `${ap.length} de ${ap.length + rc.length}`, rotulo: ap.length === 1 ? 'aprovado' : 'aprovados' }, { valor: milhar(mensal(ap)), rotulo: 'ganho por mês' }]; }
export type Laranja = { caso: 'prazo' | 'rascunho' | 'aberto' | 'semPacote' | 'vazio'; assunto: string; numero: string; titulo: string; apoio: string; alvo?: string };
export function laranja(d: Dados, hoje: string): Laranja {
  const l = d.orcamentos || [], urg = l.filter((o) => vencido(o, hoje) || vencendo(o, hoje)).sort((a, b) => (a.validade || '').localeCompare(b.validade || ''))[0], rs = de(d, 'rascunho'), ab = de(d, 'enviado');
  if (urg) { const p = prazo(urg, hoje), c = criadoDia(urg), n = c ? Math.max(0, dias(c, hoje)) : 0; return { caso: 'prazo', assunto: 'proposta sem resposta', numero: pl(n, 'dia', 'dias'), titulo: `desde que a proposta de ${urg.cliente_nome} foi criada`, apoio: `A proposta ${p?.texto || `vence em ${falta(urg, hoje)} dias`}. ${valorDe(urg)}.`, alvo: urg.id }; }
  if (rs.length) return { caso: 'rascunho', assunto: 'rascunho', numero: String(rs.length), titulo: rs.length === 1 ? 'rascunho pronto para sair' : 'rascunhos prontos para sair', apoio: '' };
  if (ab.length) { const m = mensal(ab); return { caso: 'aberto', assunto: 'em aberto', numero: m ? milhar(m) : String(ab.length), titulo: m ? 'por mês em aberto' : ab.length === 1 ? 'orçamento em aberto' : 'orçamentos em aberto', apoio: 'Nada vence na semana.' }; }
  if (!l.length && !(d.pacotes || []).length) return { caso: 'semPacote', assunto: 'orçamentos', numero: '', titulo: 'Nenhum orçamento ainda: falta um pacote ativo', apoio: '' };
  return { caso: 'vazio', assunto: 'orçamentos', numero: '', titulo: l.length ? 'Nenhum orçamento aberto agora' : 'Nenhum orçamento ainda', apoio: '' };
}
export type Pedido = { chave: string; selo: string; tom: string; texto: string; botao: string; faz: 'ver' | 'contrato' | 'enviar'; id: string };
// Vencidos e a vencer; aprovados nos últimos 30 dias (pela data da aprovação) que pedem contrato; rascunhos para enviar.
export function pedeAcao(d: Dados, hoje: string): Pedido[] {
  const l = d.orcamentos || [], cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  return [...l.filter((o) => vencido(o, hoje) || vencendo(o, hoje)).sort((a, b) => (a.validade || '').localeCompare(b.validade || '')).map((o) => ({ chave: `p:${o.id}`, selo: cap(prazo(o, hoje)?.texto || `vence em ${falta(o, hoje)} dias`), tom: prazo(o, hoje)?.tom || 'alerta', texto: `${o.cliente_nome} · ${valorDe(o)}`, botao: 'Ver', faz: 'ver' as const, id: o.id })),
    ...de(d, 'aceito').filter((o) => { const dia = o.aprovado_dia || criadoDia(o); return dia && dias(dia, hoje) <= 30; }).map((o) => ({ chave: `a:${o.id}`, selo: 'Aprovado', tom: 'pronto', texto: `${o.cliente_nome} · falta contrato`, botao: 'Registrar contrato', faz: 'contrato' as const, id: o.id })),
    ...(pode(d) ? de(d, 'rascunho').map((o) => ({ chave: `r:${o.id}`, selo: 'Rascunho', tom: 'cinza', texto: `${o.cliente_nome} · ${itensDe(o)}`, botao: 'Enviar', faz: 'enviar' as const, id: o.id })) : [])];
}
export const AJUDA = 'O orçamento é feito de pacotes × quantidade, com um desconto único e uma validade. Ele guarda o preço do pacote no dia: mudar o pacote depois não muda a proposta. "Marcar como enviado" é só anotação, nada sai para o cliente por aqui. Não dá para editar nem apagar: para corrigir, duplique e marque o antigo como recusado.';

// ── novo orçamento (POST area=comercial, acao orcamento_criar) ──
export type Form = { oportunidade_id: string; cliente_nome: string; quantidades: Record<string, string>; desconto: string; validade: string; observacoes: string };
const maisDias = (iso: string, n: number) => new Date(meioDia(iso) + n * 864e5).toISOString().slice(0, 10);
export function formInicial(d: Dados, hoje: string, de?: { duplicar?: Orc; pacote?: string }): { form: Form; descartados: string[] } {
  const ativos = new Set((d.pacotes || []).map((p) => String(p.id))), q: Record<string, string> = {}, fora: string[] = [];
  for (const i of de?.duplicar?.itens || []) { const id = String(i.pacote_id || ''); if (ativos.has(id)) q[id] = String(Number(q[id] || 0) + (i.quantidade ?? 1)); else fora.push(i.nome); }
  if (de?.pacote && ativos.has(String(de.pacote))) q[String(de.pacote)] = '1';
  return { form: { oportunidade_id: '', cliente_nome: de?.duplicar?.cliente_nome || '', quantidades: q, desconto: de?.duplicar?.desconto_percentual ? String(de.duplicar.desconto_percentual).replace('.', ',') : '', validade: maisDias(hoje, 15), observacoes: '' }, descartados: fora };
}
const qtd = (s?: string) => Math.trunc(num(s || ''));
// Contas em centavos inteiros, como no servidor: o desconto vale para o recorrente e para o avulso.
export function previa(d: Dados, f: Form) {
  let r = 0, a = 0; for (const p of d.pacotes || []) { const c = Math.round(p.preco * 100) * Math.max(0, qtd(f.quantidades[String(p.id)])); if (p.tipo === 'recorrente') r += c; else a += c; }
  const pct = Math.min(100, Math.max(0, num(f.desconto))), dr = Math.round((r * pct) / 100), da = Math.round((a * pct) / 100);
  return { recorrente: (r - dr) / 100, avulso: (a - da) / 100, desconto: (dr + da) / 100, itens: (d.pacotes || []).filter((p) => qtd(f.quantidades[String(p.id)]) > 0).length,
    texto: [r ? `Recorrente ${reais((r - dr) / 100)}/mês` : '', a ? `Avulso ${reais((a - da) / 100)}` : '', dr + da ? `Desconto ${reais((dr + da) / 100)}` : ''].filter(Boolean).join(' · ') || 'Escolha a quantidade de pelo menos um pacote.' };
}
export function recusa(d: Dados, f: Form): string {
  if (!f.cliente_nome.trim() && !f.oportunidade_id) return (d.oportunidades || []).length ? 'Escolha a oportunidade do funil ou digite o cliente.' : 'Informe o cliente.';
  const qs = (d.pacotes || []).map((p) => [p.nome, f.quantidades[String(p.id)] || ''] as const);
  for (const [nome, s] of qs) { const v = num(s); if (s.trim() && (!/^\d+$/.test(s.trim()) || v > 100)) return `Quantidade de ${nome} inválida (de 0 a 100, inteira).`; }
  if (!qs.some(([, s]) => qtd(s) > 0)) return 'Escolha de 1 a 30 pacotes.'; if (qs.filter(([, s]) => qtd(s) > 0).length > 30) return 'Escolha de 1 a 30 pacotes.';
  const dsc = num(f.desconto); if (f.desconto.trim() && (!/^\d+([.,]\d+)?$/.test(f.desconto.trim()) || dsc > 100)) return 'Desconto inválido.';
  if (!f.validade) return 'Informe a validade.'; if (!/^\d{4}-\d{2}-\d{2}$/.test(f.validade) || Number.isNaN(meioDia(f.validade))) return 'Validade inválida.';
  return f.observacoes.length > 4000 ? 'Observações: máximo de 4000 caracteres.' : '';
}
export const corpo = (d: Dados, f: Form) => ({ acao: 'orcamento_criar', cliente_nome: f.cliente_nome.trim() || (d.oportunidades || []).find((o) => String(o.id) === f.oportunidade_id)?.nome || '', ...(f.oportunidade_id ? { oportunidade_id: f.oportunidade_id } : {}), desconto_percentual: num(f.desconto), validade: f.validade, observacoes: f.observacoes.trim(),
  itens: (d.pacotes || []).filter((p) => qtd(f.quantidades[String(p.id)]) > 0).map((p) => ({ pacote_id: p.id, quantidade: qtd(f.quantidades[String(p.id)]) })) });
// O que o orçamento em preenchimento acrescenta à carga do time (pacote × quantidade).
export const itensEscolhidos = (d: Dados, f: Form) => (d.pacotes || []).map((p) => ({ carga: p.carga, quantidade: qtd(f.quantidades[String(p.id)]) })).filter((i) => i.quantidade > 0);
export const rotuloDoPacote = (p: PacoteAtivo) => `${p.nome} · ${reais(p.preco)}${p.tipo === 'recorrente' ? '/mês' : ''}`;

// ── retorno para o cliente (nada é gravado) ──
export type Roi = { investimento: string; ticket: string; margem: string; vendas: string };
export const ROI_VAZIO: Roi = { investimento: '', ticket: '', margem: '', vendas: '' };
export const TEXTO_ROI = 'Preencha o investimento, o ticket e a margem do cliente para ver em quantas vendas a Vybe se paga.';
export function roi(r: Roi): { rotulo: string; valor: string; tom?: string }[] | null {
  const inv = num(r.investimento), ticket = num(r.ticket), margem = num(r.margem), vendas = num(r.vendas); if (!(inv > 0 && ticket > 0 && margem > 0 && margem <= 100)) return null;
  const lucro = (ticket * margem) / 100, pagar = Math.ceil(inv / lucro), base = [{ rotulo: 'Lucro dele por venda', valor: reais(Math.round(lucro * 100) / 100) }, { rotulo: 'Vendas a mais para pagar a Vybe', valor: `${pagar} por mês` }];
  if (!(vendas > 0)) return base; const ganho = vendas * lucro, pct = Math.round(((ganho - inv) / inv) * 1000) / 10;
  return [...base, { rotulo: 'Faturamento a mais', valor: reais(Math.round(vendas * ticket * 100) / 100) }, { rotulo: 'Lucro a mais', valor: reais(Math.round(ganho * 100) / 100) }, { rotulo: 'ROI', valor: `${pct >= 0 ? '+' : '−'}${String(Math.abs(pct)).replace('.', ',')}%`, tom: pct >= 0 ? 'pronto' : 'perigo' }];
}
export const orcamentosComMensal = (d: Dados) => (d.orcamentos || []).filter((o) => rec(o) > 0).map((o) => ({ id: o.id, nome: `${o.cliente_nome} · ${reais(rec(o))}/mês`, investimento: String(rec(o)).replace('.', ',') }));

// ── o documento da proposta (abre em outra aba; o PDF é o "salvar como PDF" do navegador) ──
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export function documento(o: Orc, r?: Roi | null): string {
  const t = o.totais || {}, linhasRoi = r ? roi(r) : null, c = criadoDia(o);
  const itens = (o.itens || []).map((i) => `<tr><td><b>${esc(i.nome)}</b>${(i.entregas || []).length ? `<ul>${i.entregas!.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}</td><td>${i.tipo === 'recorrente' ? 'Mensal' : 'Avulso'}</td><td>${i.quantidade ?? 1}</td><td>${esc(reais(i.preco))}</td><td>${esc(reais(Math.round(i.preco * (i.quantidade ?? 1) * 100) / 100))}</td></tr>`).join('');
  const totais = [t.subtotal_recorrente ? `<p>Recorrente ${esc(reais(t.subtotal_recorrente))}/mês</p>` : '', t.subtotal_avulso ? `<p>Avulso ${esc(reais(t.subtotal_avulso))}</p>` : '', t.desconto ? `<p>Desconto (${esc(String(o.desconto_percentual || 0).replace('.', ','))}%) − ${esc(reais(t.desconto))}</p>` : '',
    t.total_recorrente ? `<p><b>Total mensal</b> ${esc(reais(t.total_recorrente))}</p>` : '', t.total_avulso ? `<p><b>Total avulso</b> ${esc(reais(t.total_avulso))}</p>` : ''].join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Proposta Vybe · ${esc(o.cliente_nome)}</title><style>body{font:15px/1.5 system-ui,sans-serif;color:#111;max-width:820px;margin:32px auto;padding:0 20px}small{letter-spacing:.12em;color:#666}h1{margin:4px 0}table{width:100%;border-collapse:collapse;margin:20px 0}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid #ddd;vertical-align:top}ul{margin:4px 0 0 18px;padding:0;color:#444}.t{text-align:right}.t p{margin:2px 0}h2{font-size:15px;margin:24px 0 6px}.o{white-space:pre-wrap}button{font:inherit;padding:8px 14px;margin-top:24px}@media print{button{display:none}}</style></head><body>`
    + `<small>VYBE · PROPOSTA COMERCIAL</small><h1>${esc(o.cliente_nome)}</h1><p>Proposta nº ${esc(o.id)}${c ? ` · emitida em ${data(c)}` : ''}${o.validade ? ` · válida até ${data(o.validade)}` : ''}</p>`
    + `<table><thead><tr><th>Item</th><th>Tipo</th><th>Qtd.</th><th>Preço</th><th>Subtotal</th></tr></thead><tbody>${itens}</tbody></table><div class="t">${totais}</div>`
    + (o.observacoes ? `<h2>Observações</h2><p class="o">${esc(o.observacoes)}</p>` : '')
    + (linhasRoi ? `<h2>Retorno estimado</h2>${linhasRoi.map((x) => `<p>${esc(x.rotulo)}: <b>${esc(x.valor)}</b></p>`).join('')}<p><small style="letter-spacing:0">Estimativa com os números informados pelo cliente; não é garantia de resultado.</small></p>` : '')
    + `<button onclick="print()">Imprimir ou salvar em PDF</button></body></html>`;
}
