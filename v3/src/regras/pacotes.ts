// PRODUTOS E PACOTES (rota `pacotes`; inventário v3/inventario/comercial-pacotes-orcamentos.md, parte A): a esteira com
// preço, custo e margem (custo e margem só para donos), as fichas, o que pede ação, o cartão do VYBES e os formulários
// de pacote e de capacidade por cargo. Margem mínima da casa: 20% (abaixo disso é zona crítica).
import { pl } from './clientes.ts';
import { reais } from './funil.ts';

export type Pacote = { id: string; nome: string; tipo: string; preco: number; entregas?: string[]; carga?: Record<string, number>; ativo?: boolean; versao?: string;
  horas?: number; custo_hora?: number; captacoes?: number; custo_captacao?: number; custo?: number; margem?: number; margem_percentual?: number | null; zona_critica?: boolean };
export type Dados = { pode?: { ver_dinheiro?: boolean; editar_comercial?: boolean; editar_pacotes?: boolean }; pacotes?: Pacote[]; capacidade?: { capacidades?: Record<string, number>; cargos?: { id: string; nome: string }[]; pessoas?: { id?: string | number; monday_user_id?: string | number; cargo?: string }[] } | null;
  produtos?: { campeao?: { pacote_id?: string; nome: string; ganhos: number } | null; ganhos?: number; ticket_medio_mensal?: number | null; ticket_medio_avulso?: number | null } };
export const MARGEM_MINIMA = 20;
export const CARGOS = [{ id: 'criacao', nome: 'Criação' }, { id: 'atendimento', nome: 'Atendimento' }, { id: 'agendamento', nome: 'Agendamento' }, { id: 'producao', nome: 'Produção' }, { id: 'gestao', nome: 'Gestão' }];
export const cargosDe = (d: Dados) => (d.capacidade?.cargos?.length ? d.capacidade.cargos : CARGOS);
const semAcento = (v: unknown) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const inteiro = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;

export const ativo = (p: Pacote) => p.ativo !== false, semPreco = (p: Pacote) => !(p.preco > 0), mensal = (p: Pacote) => p.tipo === 'recorrente';
export const dono = (d: Dados) => Boolean(d.pode?.editar_pacotes), podeOrcar = (d: Dados) => Boolean(d.pode?.editar_comercial);
export const comCusto = (d: Dados) => Boolean(d.pode?.ver_dinheiro) && (d.pacotes || []).some((p) => p.custo != null);
const critico = (p: Pacote) => ativo(p) && !semPreco(p) && Boolean(p.zona_critica);

const REGRA: Record<string, (p: Pacote) => boolean> = { ativos: ativo, mensal: (p) => ativo(p) && mensal(p), avulso: (p) => ativo(p) && !mensal(p), rascunho: semPreco, inativos: (p) => !ativo(p), todos: () => true, critica: critico };
const NOME_DA_FICHA: Record<string, string> = { ativos: 'Ativos', mensal: 'Mensal', avulso: 'Avulso', rascunho: 'Rascunho', inativos: 'Inativos', todos: 'Todos', critica: 'Zona crítica' };
// As três primeiras fichas sempre; as outras só quando têm algum pacote (ou são a escolhida). A contagem é a da lista.
export function fichas(d: Dados, atual: string) {
  const l = d.pacotes || [];
  return Object.keys(REGRA).filter((id) => id !== 'critica' || comCusto(d)).map((id) => ({ id, nome: NOME_DA_FICHA[id], n: l.filter(REGRA[id]).length })).filter((f, k) => k < 3 || f.n > 0 || f.id === atual);
}
export const fichaValida = (d: Dados, ficha: string) => (REGRA[ficha] && (ficha !== 'critica' || comCusto(d)) ? ficha : 'ativos');
export function filtrar(d: Dados, ficha: string, busca: string): Pacote[] {
  const t = semAcento(busca.slice(0, 60));
  return (d.pacotes || []).filter(REGRA[fichaValida(d, ficha)]).filter((p) => !t || semAcento(`${p.nome} ${(p.entregas || []).join(' ')}`).includes(t));
}
export const vazio = (d: Dados, busca: string) => (!(d.pacotes || []).length ? 'Nenhum pacote ainda. Os orçamentos e a carga do time saem daqui.' : busca.trim() ? 'Nenhum pacote com esse texto.' : 'Nenhum pacote neste filtro.');
// Negócios ganhos por pacote, pelas oportunidades do funil.
export function vendidosPorPacote(ops?: { etapa: string; pacote_id?: string | null }[] | null): Map<string, number> | null {
  if (!ops) return null; const m = new Map<string, number>(); for (const o of ops) if (o.etapa === 'ganho' && o.pacote_id) m.set(String(o.pacote_id), (m.get(String(o.pacote_id)) || 0) + 1); return m;
}
export function linha(d: Dados, p: Pacote, vendidos: Map<string, number> | null) {
  const pct = p.margem_percentual, v = vendidos?.get(String(p.id)) || 0;
  return { nome: p.nome, entregas: (p.entregas || []).slice(0, 3).join(', '), tipo: semPreco(p) ? 'rascunho' : !ativo(p) ? 'inativo' : mensal(p) ? 'mensal' : 'avulso', preco: semPreco(p) ? 'sem preço' : reais(p.preco), semPreco: semPreco(p), inativo: !ativo(p),
    custo: comCusto(d) && p.custo != null ? inteiro(p.custo) : '—', margem: comCusto(d) && p.custo != null && pct != null && !semPreco(p) ? { pct: Math.round(pct), barra: Math.min(100, Math.max(0, pct)), tom: p.zona_critica ? 'perigo' : pct < 40 ? 'alerta' : 'pronto' } : null,
    vendidos: !vendidos || semPreco(p) ? '—' : mensal(p) ? pl(v, 'cliente', 'clientes') : pl(v, 'venda', 'vendas') };
}
export function detalhe(d: Dados, p: Pacote) {
  const carga = cargosDe(d).filter((c) => (p.carga?.[c.id] || 0) > 0).map((c) => `${c.nome} ${p.carga![c.id]}`).join(' · ');
  return { linhas: [(p.entregas || []).length ? `Entra: ${p.entregas!.join(', ')}` : 'Sem entregas cadastradas', [p.horas != null && p.horas > 0 ? `${String(p.horas).replace('.', ',')} h${mensal(p) ? ' por mês' : ''}` : '', carga ? `Carga: ${carga}${mensal(p) ? ' por mês' : ''}` : ''].filter(Boolean).join(' · '),
    comCusto(d) && p.custo != null ? `Custo ${inteiro(p.custo)}${p.margem_percentual != null && !semPreco(p) ? ` · margem ${Math.round(p.margem_percentual)}%` : ''}` : ''].filter(Boolean), usar: podeOrcar(d) && ativo(p) && !semPreco(p), editar: dono(d) };
}

// ── o alto, os números, o pé e a consulta ──
const ativos = (d: Dados) => (d.pacotes || []).filter(ativo);
export const frase = (d: Dados) => `a esteira de produtos da Vybe · ${pl(ativos(d).length, 'ativo', 'ativos')}${comCusto(d) ? ' · custo e margem de cada um' : ''}`;
export function numeros(d: Dados) {
  const c = d.produtos?.campeao, g = d.produtos?.ganhos || 0, A = ativos(d), t = d.produtos || {};
  const campeao = { id: 'campeao', rotulo: 'Produto campeão', valor: c ? c.nome : 'Sem campeão', sub: c ? `${c.ganhos} de ${pl(g, 'negócio ganho', 'negócios ganhos')}` : 'nenhum negócio ganho ainda', barra: c && g ? Math.round((c.ganhos / g) * 100) : null as number | null };
  return d.pode?.ver_dinheiro ? [campeao, { id: 'mensal', rotulo: 'Ticket mensal', valor: t.ticket_medio_mensal ? inteiro(t.ticket_medio_mensal) : '—', sub: t.ticket_medio_mensal ? 'média dos negócios ganhos em pacote mensal' : 'sem negócio mensal ganho', barra: null },
    { id: 'avulso', rotulo: 'Ticket avulso', valor: t.ticket_medio_avulso ? inteiro(t.ticket_medio_avulso) : '—', sub: t.ticket_medio_avulso ? 'média dos negócios ganhos em pacote avulso' : 'sem negócio avulso ganho', barra: null }]
    : [campeao, { id: 'ativos', rotulo: 'Pacotes ativos', valor: String(A.length), sub: `${pl(A.filter(mensal).length, 'mensal', 'mensais')} · ${pl(A.filter((p) => !mensal(p)).length, 'avulso', 'avulsos')}`, barra: null }];
}
export function deOlho(d: Dados): string[] {
  const A = ativos(d), l = d.pacotes || [];
  return [...(comCusto(d) ? [`${MARGEM_MINIMA}% é a margem mínima da casa`, `${l.filter(critico).length} abaixo dela`] : []), `${l.filter(semPreco).length} sem preço`, `${pl(A.filter(mensal).length, 'mensal', 'mensais')} e ${pl(A.filter((p) => !mensal(p)).length, 'avulso', 'avulsos')}`];
}
export type Laranja = { caso: 'semPreco' | 'margem' | 'campeao' | 'esteira' | 'vazio'; assunto: string; numero: string; titulo: string; apoio: string; alvo?: string };
// O que pede ação primeiro: pacote sem preço, depois margem abaixo do mínimo, depois o campeão.
export function laranja(d: Dados): Laranja {
  const l = d.pacotes || [], sp = l.find((p) => ativo(p) && semPreco(p)) || l.find(semPreco), cr = comCusto(d) ? l.filter(critico).sort((a, b) => (a.margem_percentual ?? 0) - (b.margem_percentual ?? 0))[0] : undefined, c = d.produtos?.campeao;
  if (sp) return { caso: 'semPreco', assunto: 'pacote sem preço', numero: '', titulo: `${sp.nome} está sem preço`, apoio: 'Fica fora dos orçamentos até ter preço.', alvo: sp.id };
  if (cr) return { caso: 'margem', assunto: 'margem baixa', numero: `${Math.round(cr.margem_percentual ?? 0)}%`, titulo: `de margem no ${cr.nome}`, apoio: `O custo está em ${inteiro(cr.custo || 0)}. O mínimo da casa é ${MARGEM_MINIMA}%.`, alvo: cr.id };
  if (c) return { caso: 'campeao', assunto: 'produto campeão', numero: String(c.ganhos), titulo: `${c.ganhos === 1 ? 'negócio ganho' : 'negócios ganhos'} com o ${c.nome}`, apoio: '' };
  if (!l.length) return { caso: 'vazio', assunto: 'esteira', numero: '', titulo: 'Nenhum pacote cadastrado ainda', apoio: 'Os orçamentos e a carga do time saem daqui.' };
  return { caso: 'esteira', assunto: 'esteira', numero: String(ativos(d).length), titulo: `${ativos(d).length === 1 ? 'pacote ativo' : 'pacotes ativos'} na esteira`, apoio: 'O campeão aparece com o primeiro negócio ganho.' };
}
export type Pedido = { chave: string; selo: string; tom: string; texto: string; botao: string; faz: 'pacote' | 'capacidade'; id?: string };
export function pedeAcao(d: Dados): Pedido[] {
  const r: Pedido[] = [];
  for (const p of d.pacotes || []) { if (semPreco(p)) r.push({ chave: `sp:${p.id}`, selo: 'Sem preço', tom: 'perigo', texto: p.nome, botao: 'Definir preço', faz: 'pacote', id: p.id }); else if (comCusto(d) && critico(p)) r.push({ chave: `zc:${p.id}`, selo: 'Zona crítica', tom: 'perigo', texto: `${p.nome} · margem ${Math.round(p.margem_percentual ?? 0)}%`, botao: 'Rever o pacote', faz: 'pacote', id: p.id }); }
  if (dono(d) && ativos(d).length && !Object.values(d.capacidade?.capacidades || {}).some((n) => n > 0)) r.push({ chave: 'cap', selo: 'Sem capacidade', tom: 'alerta', texto: 'Capacidade do time', botao: 'Configurar', faz: 'capacidade' });
  return r;
}
// O pacote de referência para "mais uma venda": o campeão, ou o primeiro ativo com carga.
export const pacoteDeReferencia = (d: Dados) => { const comCarga = (p: Pacote) => ativo(p) && Object.values(p.carga || {}).some((n) => n > 0), l = d.pacotes || []; return l.find((p) => String(p.id) === String(d.produtos?.campeao?.pacote_id) && comCarga(p)) || l.find(comCarga) || null; };
export const AJUDA = 'Cada pacote tem preço, o que entra, e quanto pesa no time. O custo é horas × custo por hora + captações × custo por captação; a margem é o preço menos o custo. Abaixo de 20% de margem o pacote está em zona crítica. Pacote sem preço fica como rascunho e não entra em orçamento. Não se apaga pacote: ele vira inativo.';

// ── formulários (POST /api/painel?area=comercial, só donos) ──
export type Form = { nome: string; tipo: string; preco: string; entregas: string; horas: string; custo_hora: string; captacoes: string; custo_captacao: string; carga: Record<string, string>; ativo: boolean };
const t = (v?: number) => (v ? String(v).replace('.', ',') : ''), valido = (s: string) => !s.trim() || /^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+([.,]\d+)?$/.test(s.trim());
export const formInicial = (d: Dados, p?: Pacote): Form => ({ nome: p?.nome || '', tipo: p?.tipo === 'avulso' ? 'avulso' : 'recorrente', preco: t(p?.preco), entregas: (p?.entregas || []).join('\n'), horas: t(p?.horas), custo_hora: t(p?.custo_hora), captacoes: t(p?.captacoes), custo_captacao: t(p?.custo_captacao),
  carga: Object.fromEntries(cargosDe(d).map((c) => [c.id, t(p?.carga?.[c.id])])), ativo: p ? ativo(p) : true });
// "2.500" e "12.000,50" são milhares; "2,5" e "2.5" são decimais.
export const num = (s: string) => { const x = s.trim(); return Number(x.includes(',') ? x.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(x) ? x.replace(/\./g, '') : x) || 0; };
export function previa(f: Form) { const preco = num(f.preco), custo = num(f.horas) * num(f.custo_hora) + num(f.captacoes) * num(f.custo_captacao), margem = preco - custo, pct = preco > 0 ? Math.round((margem / preco) * 1000) / 10 : null;
  return { custo, margem, pct, critica: preco > 0 ? margem < preco * (MARGEM_MINIMA / 100) : custo > 0, texto: `Custo estimado ${reais(Math.round(custo * 100) / 100)} · margem ${reais(Math.round(margem * 100) / 100)}${pct == null ? '' : ` (${String(pct).replace('.', ',')}%)`}` }; }
const LIMITES: [keyof Form, string, number, boolean][] = [['preco', 'Preço', 100_000_000, false], ['horas', 'Horas', 10_000, false], ['custo_hora', 'Custo/hora', 100_000, false], ['captacoes', 'Captações', 1000, true], ['custo_captacao', 'Custo por captação', 1_000_000, false]];
export function recusa(d: Dados, f: Form): string {
  if (!f.nome.trim()) return 'Informe o nome.'; if (f.nome.trim().length > 120) return 'Nome: máximo de 120 caracteres.';
  for (const [k, nome, max, int] of LIMITES) { const s = f[k] as string, v = num(s); if (!valido(s) || v < 0 || v > max) return `${nome} inválido.`; if (int && !Number.isInteger(v)) return `${nome}: use número inteiro.`; }
  const e = f.entregas.split('\n').map((x) => x.trim()).filter(Boolean); if (e.length > 40) return 'No máximo 40 entregas por pacote.'; if (e.some((x) => x.length > 200)) return 'Cada entrega: máximo de 200 caracteres.';
  for (const c of cargosDe(d)) { const s = f.carga[c.id] || '', v = num(s); if (!valido(s) || !Number.isInteger(v) || v < 0 || v > 1000) return `Carga de ${c.nome} inválida.`; }
  return '';
}
export const corpo = (d: Dados, f: Form, p?: Pacote) => ({ acao: 'pacote_salvar', ...(p ? { id: p.id, versao: p.versao } : {}), nome: f.nome.trim(), tipo: f.tipo, preco: num(f.preco), entregas: f.entregas.split('\n').map((x) => x.trim()).filter(Boolean), horas: num(f.horas), custo_hora: num(f.custo_hora), captacoes: num(f.captacoes),
  custo_captacao: num(f.custo_captacao), ativo: f.ativo, carga: Object.fromEntries(cargosDe(d).map((c) => [c.id, num(f.carga[c.id] || '')] as const).filter(([, v]) => v > 0)) });
export const capacidadeInicial = (d: Dados): Record<string, string> => Object.fromEntries(cargosDe(d).map((c) => [c.id, t(d.capacidade?.capacidades?.[c.id])]));
export const recusaDaCapacidade = (d: Dados, f: Record<string, string>) => { for (const c of cargosDe(d)) { const s = f[c.id] || '', v = num(s); if (!valido(s) || !Number.isInteger(v) || v < 0 || v > 100_000) return `Capacidade de ${c.nome} inválida.`; } return ''; };
export const corpoDaCapacidade = (d: Dados, f: Record<string, string>) => ({ acao: 'capacidade_salvar', capacidades: Object.fromEntries(cargosDe(d).map((c) => [c.id, num(f[c.id] || '')])) });
export const TEXTO_CAPACIDADE = 'Quantas demandas cada cargo dá conta por mês. A carga atual vem das demandas abertas do painel; a do pacote, da carga cadastrada nele.';
