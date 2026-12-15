// CRM E FUNIL (rota `funil`; inventário v3/inventario/comercial.md §2 a §5): as oportunidades por fase, quem está parada
// na proposta, o selo de cada cartão, o que cada botão faz, para onde se pode arrastar, os três números, o cartão do
// VYBES e os corpos dos pedidos. Valores em reais só quando o servidor manda (donos) e o banco tem as colunas.
import { pl } from './clientes.ts';

export type Op = { id: string; nome: string; etapa: string; versao?: string; valor_mensal?: number; valor_avulso?: number; pacote_id?: string | null; proxima_acao?: string; proxima_acao_data?: string | null; responsavel_nome?: string | null; criado_por_nome?: string | null;
  origem?: string | null; origem_tipo?: string; criado_dia?: string | null; ganho_dia?: string | null; etapa_antes_perda?: string; motivo_perda?: string; motivo_texto?: string };
export type Fase = { id: string; nome: string; etapas: string[]; extra?: boolean };
export type Dados = { pode?: { ver_dinheiro?: boolean; editar_comercial?: boolean; editar_pacotes?: boolean }; etapas?: { id: string; nome: string }[]; fases?: Fase[]; motivos?: { id: string; nome: string }[]; oportunidades?: Op[];
  resumo?: { em_negociacao?: { quantidade?: number; mensal?: number; avulso?: number }; taxa_ganho?: number | null; motivos_perda?: { id: string; nome: string; quantidade: number; percentual?: number | null }[] };
  pacotes?: { id: string; nome: string; tipo?: string; preco?: number; carga?: Record<string, number> }[]; valor_disponivel?: boolean; capacidade?: { capacidades?: Record<string, number>; pessoas?: { id?: string | number; monday_user_id?: string | number; cargo?: string }[] } | null;
  mes?: { periodo?: { mes?: string; tipo?: string }; hoje?: string; kpis?: { atual?: { negocios?: number; mrr?: number } }; propostas?: { oportunidade_id: string; dia: string }[];
    progresso?: { id: string; nome: string; tipo: string; meta: number; realizado: number; percentual: number | null; barra: number }[] } };

const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const data = (iso: string) => new Date(`${iso}T12:00:00`), ddmm = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const diasEntre = (a: string, b: string) => Math.round((data(b).getTime() - data(a).getTime()) / 864e5);
const semAcento = (v: unknown) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const reais = (v: number) => `R$ ${Number.isInteger(v) ? v.toLocaleString('pt-BR') : v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const curto = (v: number) => (v >= 1e6 ? `${String(Math.round(v / 1e5) / 10).replace('.', ',')} mi` : v >= 1000 ? `${String(Math.round(v / 100) / 10).replace('.', ',')} mil` : String(Math.round(v)));
export const milhar = (v: number) => `R$ ${curto(v)}`;
export const iniciais = (nome?: string | null) => { const p = String(nome || '').trim().split(/\s+/).filter(Boolean); return p.length ? (p.length > 1 ? p[0][0] + p[p.length - 1][0] : p[0].slice(0, 2)).toUpperCase() : '?'; };

export const comValor = (d: Dados) => d.valor_disponivel !== false && d.pode?.ver_dinheiro !== false && Boolean(d.pode?.ver_dinheiro);
export const podeEditar = (d: Dados) => Boolean(d.pode?.editar_comercial);
export const faseDe = (d: Dados, etapa: string) => (d.fases || []).find((f) => f.etapas.includes(etapa)) || null;
export const nomeDaEtapa = (d: Dados, etapa: string) => (d.etapas || []).find((e) => e.id === etapa)?.nome || etapa;
export const aberta = (o: Op) => o.etapa !== 'ganho' && o.etapa !== 'perdido';
export const fasesAbertas = (d: Dados) => (d.fases || []).filter((f) => f.id !== 'ganho' && f.id !== 'perdido');
// A próxima etapa do funil (nunca "perdido"); quando a próxima é o Follow-up, dá para pular para a seguinte.
export function proximas(d: Dados, o: Op): { proxima: string; pulo: string } {
  const ordem = (d.etapas || []).map((e) => e.id).filter((e) => e !== 'perdido'), k = ordem.indexOf(o.etapa), prox = k >= 0 ? ordem[k + 1] || '' : '';
  return { proxima: prox, pulo: prox === 'follow_up' ? ordem[k + 2] || '' : '' };
}
// Há quantos dias a proposta saiu (só na fase Proposta, pelo histórico do CRM); mais de 5 = parada.
export function paradaDe(d: Dados, o: Op, hoje: string): number | null {
  if (faseDe(d, o.etapa)?.id !== 'proposta') return null;
  const dia = (d.mes?.propostas || []).filter((p) => String(p.oportunidade_id) === String(o.id)).map((p) => p.dia).sort().pop();
  return dia ? Math.max(0, diasEntre(dia, hoje)) : null;
}
export const diaDaProposta = (d: Dados, o: Op) => (d.mes?.propostas || []).filter((p) => String(p.oportunidade_id) === String(o.id)).map((p) => p.dia).sort().pop() || '';
export const paradas = (d: Dados, hoje: string) => (d.oportunidades || []).filter(aberta).map((o) => ({ o, dias: paradaDe(d, o, hoje) })).filter((x): x is { o: Op; dias: number } => x.dias != null && x.dias > 5).sort((a, b) => b.dias - a.dias);

export type Filtro = { dono: string; busca: string; motivo: string };
export const FILTRO_INICIAL: Filtro = { dono: '', busca: '', motivo: '' };
export const SEM_DONO = '-';
const passa = (o: Op, f: Filtro) => (!f.dono || (f.dono === SEM_DONO ? !o.responsavel_nome : o.responsavel_nome === f.dono)) && (!f.busca.trim() || semAcento(o.nome).includes(semAcento(f.busca.slice(0, 60))));
export const donos = (d: Dados) => { const l = d.oportunidades || []; return { nomes: [...new Set(l.map((o) => o.responsavel_nome).filter((n): n is string => Boolean(n)))].sort((a, b) => a.localeCompare(b, 'pt-BR')), semDono: l.some((o) => !o.responsavel_nome) }; };
export const daFase = (d: Dados, fase: string, f: Filtro) => (d.oportunidades || []).filter((o) => faseDe(d, o.etapa)?.id === fase && passa(o, f) && (fase !== 'perdido' || !f.motivo || (o.motivo_perda || 'sem_registro') === f.motivo));
export const emAberto = (d: Dados, f: Filtro, hoje: string) => (d.oportunidades || []).filter((o) => aberta(o) && passa(o, f)).sort((a, b) => (paradaDe(d, b, hoje) ?? -1) - (paradaDe(d, a, hoje) ?? -1));

// O que aparece no pé do cartão: a primeira regra que casar.
export function selo(d: Dados, o: Op, hoje: string): { texto: string; tom: string } {
  const fase = faseDe(d, o.etapa)?.id, ha = (iso: string) => { const n = diasEntre(iso, hoje); return n <= 0 ? 'hoje' : `há ${pl(n, 'dia', 'dias')}`; };
  if (o.etapa === 'ganho') return { texto: o.ganho_dia ? `ganho em ${ddmm(o.ganho_dia)}` : 'ganho', tom: 'pronto' };
  if (o.etapa === 'perdido') return { texto: ((d.motivos || []).find((m) => m.id === o.motivo_perda)?.nome || 'sem motivo').toLowerCase(), tom: 'cinza' };
  const p = paradaDe(d, o, hoje);
  if (p != null) return p > 5 ? { texto: `parada há ${p} dias`, tom: 'perigo' } : { texto: p === 0 ? 'enviada hoje' : `enviada há ${pl(p, 'dia', 'dias')}`, tom: '' };
  if (o.proxima_acao_data) { const acao = o.proxima_acao && o.proxima_acao.length <= 16 ? o.proxima_acao.toLowerCase() : 'próximo passo', n = diasEntre(hoje, o.proxima_acao_data);
    return n < 0 ? { texto: `${acao} desde ${ddmm(o.proxima_acao_data)}`, tom: 'perigo' } : { texto: `${acao} ${n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n <= 6 ? DIAS[data(o.proxima_acao_data).getDay()] : ddmm(o.proxima_acao_data)}`, tom: 'pronto' }; }
  if (fase === 'novo' && o.criado_dia) return { texto: diasEntre(o.criado_dia, hoje) <= 0 ? 'chegou hoje' : ha(o.criado_dia), tom: '' };
  if (o.origem === 'formulario') return { texto: 'Formulário', tom: '' };
  return { texto: o.criado_dia ? ha(o.criado_dia) : '', tom: '' };
}
export const valorDe = (d: Dados, o: Op) => (!comValor(d) ? '' : o.valor_mensal ? `${reais(o.valor_mensal)} por mês` : o.valor_avulso ? `${reais(o.valor_avulso)} avulso` : '');
// A linha aberta do cartão: o que se lê e o que dá para fazer.
export function detalhe(d: Dados, o: Op, _hoje: string) {
  const { proxima, pulo } = proximas(d, o), fase = faseDe(d, o.etapa)?.id, dia = diaDaProposta(d, o), pacote = (d.pacotes || []).find((p) => String(p.id) === String(o.pacote_id))?.nome || '';
  const linhas = [fase === 'proposta' && dia ? `Proposta enviada em ${Number(dia.slice(8, 10))} de ${MES[Number(dia.slice(5, 7)) - 1]}` : '',
    o.etapa === 'perdido' ? `Motivo: ${[(d.motivos || []).find((m) => m.id === o.motivo_perda)?.nome || 'não registrado', o.motivo_texto].filter(Boolean).join(', ')}` : '',
    aberta(o) ? `Próximo passo: ${o.proxima_acao ? `${o.proxima_acao}${o.proxima_acao_data ? ` · ${ddmm(o.proxima_acao_data)}/${o.proxima_acao_data.slice(0, 4)}` : ''}` : o.etapa === 'abordagem_proposta' ? 'aprovar a abordagem' : proxima ? `avançar para ${nomeDaEtapa(d, proxima)}` : 'fechar o negócio'}` : '',
    [nomeDaEtapa(d, o.etapa), o.responsavel_nome || 'Sem responsável', pacote, o.origem === 'formulario' ? 'veio do formulário' : ''].filter(Boolean).join(' · ')].filter(Boolean);
  const pode = podeEditar(d) && aberta(o);
  return { linhas, botoes: !pode ? [] : [fase !== 'novo' ? { faz: 'liguei' as const, texto: 'Liguei', para: '' } : null, proxima ? { faz: 'mover' as const, texto: o.etapa === 'abordagem_proposta' ? 'Aprovar abordagem' : 'Avançar etapa', para: proxima } : null,
    pulo ? { faz: 'mover' as const, texto: `Pular para ${nomeDaEtapa(d, pulo)}`, para: pulo } : null, comValor(d) ? { faz: 'valor' as const, texto: 'Valor', para: '' } : null, { faz: 'perder' as const, texto: 'Perdido', para: '' }].filter((b): b is NonNullable<typeof b> => Boolean(b)) };
}
// Soltar um cartão numa fase: só para a etapa seguinte (ou pulando o Follow-up) e para Ganho.
export function aoSoltar(d: Dados, o: Op, faseAlvo: string): { etapa: string } | { erro: string } | null {
  if (!aberta(o) || faseDe(d, o.etapa)?.id === faseAlvo) return null;
  const { proxima, pulo } = proximas(d, o), alvo = [proxima, pulo].filter(Boolean).find((e) => faseDe(d, e)?.id === faseAlvo);
  return alvo ? { etapa: alvo } : { erro: 'Avance uma etapa por vez.' };
}

// ── o alto, os três números e o pé ──
export function frase(d: Dados): string {
  const mes = d.mes?.periodo?.mes || '', n = d.resumo?.em_negociacao?.quantidade ?? (d.oportunidades || []).filter(aberta).length, t = d.resumo?.taxa_ganho;
  return ['CRM e funil', mes ? `${MES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}` : '', pl(n, 'aberta', 'abertas'), t == null ? '' : `taxa de ganho de ${Math.round(t)}%`].filter(Boolean).join(' · ');
}
export function numeros(d: Dados, hoje: string) {
  const v = comValor(d), neg = d.resumo?.em_negociacao || {}, q = neg.quantidade ?? (d.oportunidades || []).filter(aberta).length, P = paradas(d, hoje), prog = d.mes?.progresso || [];
  const meta = prog.find((p) => p.id === 'mrr' && p.meta > 0 && v) || prog.find((p) => p.meta > 0 && (v || p.tipo === 'numero')) || null, mes = d.mes?.periodo?.mes || '', anual = d.mes?.periodo?.tipo === 'anual';
  return [{ id: 'negociacao', rotulo: 'Em negociação', valor: v && (neg.mensal || 0) > 0 ? milhar(neg.mensal!) : String(q), de: '', sub: v && (neg.mensal || 0) > 0 ? `${pl(q, 'oportunidade aberta', 'oportunidades abertas')}, por mês${neg.avulso ? ` · avulso ${milhar(neg.avulso)}` : ''}` : q === 1 ? 'oportunidade aberta' : 'oportunidades abertas', tom: '', barra: null as number | null },
    { id: 'meta', rotulo: anual ? 'Meta do ano' : `Meta de ${mes ? MES[Number(mes.slice(5, 7)) - 1] : 'mês'}`, valor: meta ? (meta.tipo === 'dinheiro' ? milhar(meta.realizado) : String(meta.realizado)) : '—', de: meta ? `/ ${meta.tipo === 'dinheiro' ? curto(meta.meta) : meta.meta}` : '',
      sub: meta ? `${meta.percentual == null ? 0 : Math.round(meta.percentual)}% da meta${meta.id === 'mrr' ? `, com ${pl(d.mes?.kpis?.atual?.negocios || 0, 'ganho', 'ganhos')}` : ` · ${meta.nome.toLowerCase()}`}` : 'sem meta ainda', tom: '', barra: meta ? meta.barra : null },
    { id: 'paradas', rotulo: 'Paradas há mais de 5 dias', valor: String(P.length), de: '', sub: P.length ? `a mais antiga há ${pl(P[0].dias, 'dia', 'dias')}` : 'nenhuma proposta parada', tom: P.length ? 'perigo' : '', barra: null }];
}
export function coluna(d: Dados, fase: Fase, f: Filtro) {
  const ops = daFase(d, fase.id, f), soma = ops.reduce((t, o) => t + (o.valor_mensal || 0), 0), todas = (d.oportunidades || []).filter((o) => faseDe(d, o.etapa)?.id === 'novo'), propostas = todas.filter((o) => o.etapa === 'abordagem_proposta');
  const comTipo = todas.some((o) => o.origem_tipo), doSdr = comTipo ? propostas.filter((o) => o.origem_tipo === 'sdr').length : propostas.length, fora = comTipo ? todas.filter((o) => o.origem_tipo && o.origem_tipo !== 'sdr').length : 0;
  return { ops, nome: fase.nome === 'Primeiro contato' ? '1º contato' : fase.nome, soma: comValor(d) && soma > 0 ? milhar(soma) : '',
    sdr: fase.id === 'novo' ? { texto: doSdr ? `SDR · 1º andar propôs ${doSdr}` : 'SDR · nada para aprovar', dica: fora ? `Fora da conta do SDR: ${fora === 1 ? '1 cadastrada' : `${fora} cadastradas`} à mão ou pelo formulário` : '' } : null };
}
export function pe(d: Dados) {
  const l = d.oportunidades || [], ganhos = l.filter((o) => o.etapa === 'ganho'), perdidos = l.filter((o) => o.etapa === 'perdido'), v = comValor(d), mes = d.mes?.periodo?.mes, top = (d.resumo?.motivos_perda || []).slice().sort((a, b) => b.quantidade - a.quantidade)[0];
  const mrr = d.mes?.kpis?.atual?.mrr ?? ganhos.reduce((t, o) => t + (o.valor_mensal || 0), 0), perdido = perdidos.reduce((t, o) => t + (o.valor_mensal || 0), 0);
  return { ganho: { texto: d.mes?.kpis?.atual ? `${d.mes.kpis.atual.negocios || 0} em ${mes ? MES[Number(mes.slice(5, 7)) - 1] : 'mês'}` : String(ganhos.length), valor: v && mrr ? milhar(mrr) : '' },
    perdido: { texto: `${perdidos.length}${top && perdidos.length ? `, por ${top.nome.toLowerCase()}` : ''}`, valor: v && perdido > 0 ? milhar(perdido) : '' } };
}
export type Laranja = { caso: 'parada' | 'negociacao' | 'vazio'; assunto: string; numero: string; titulo: string; apoio: string; alvo?: string };
export function laranja(d: Dados, hoje: string): Laranja {
  const P = paradas(d, hoje), v = comValor(d), neg = d.resumo?.em_negociacao || {}, q = neg.quantidade ?? (d.oportunidades || []).filter(aberta).length;
  if (P.length) { const { o, dias } = P[0], venceu = o.proxima_acao_data && o.proxima_acao_data < hoje;
    return { caso: 'parada', assunto: 'proposta parada', numero: pl(dias, 'dia', 'dias'), titulo: `sem resposta de ${o.nome}`, apoio: `${v && o.valor_mensal ? `Proposta de ${reais(o.valor_mensal)} por mês.` : 'Proposta enviada e sem retorno.'}${venceu ? ` O retorno era para ${ddmm(o.proxima_acao_data)}.` : ''}`, alvo: o.id }; }
  if (q) return { caso: 'negociacao', assunto: 'em negociação', numero: v && (neg.mensal || 0) > 0 ? milhar(neg.mensal!) : String(q), titulo: v && (neg.mensal || 0) > 0 ? 'por mês em negociação' : q === 1 ? 'oportunidade aberta' : 'oportunidades abertas', apoio: 'Nenhuma proposta parada há mais de 5 dias.' };
  return { caso: 'vazio', assunto: 'funil', numero: '', titulo: (d.oportunidades || []).length ? 'Nenhuma oportunidade em negociação' : 'Nenhuma oportunidade ainda', apoio: 'O SDR propõe empresas pelo CRM do 1º andar.' };
}
export function porQueSePerde(d: Dados) { const l = (d.resumo?.motivos_perda || []).filter((m) => m.quantidade > 0).sort((a, b) => b.quantidade - a.quantidade), maior = l[0]?.quantidade || 1; return { total: l.reduce((t, m) => t + m.quantidade, 0), linhas: l.slice(0, 3).map((m) => ({ ...m, pct: Math.round((m.quantidade / maior) * 100) })) }; }
export const vazioDaFase = (fase: string, motivo: string) => (fase !== 'perdido' ? 'Nenhuma oportunidade nesta fase.' : motivo ? 'Nenhuma perda com este motivo.' : 'Nenhuma perda registrada. O motivo de cada uma aparece aqui.');
export const AJUDA = 'O SDR propõe empresas em Novo; alguém aprova a abordagem e a oportunidade anda uma etapa por vez até Ganho. Parada é a proposta enviada há mais de 5 dias sem resposta. A taxa de ganho é ganhos ÷ (ganhos + perdidos). O mês do alto vale para as metas e para a linha Ganho; o quadro mostra todas as oportunidades abertas.';

// ── formulários e pedidos (POST /api/painel?area=crm) ──
export type Lead = { nome: string; cnpj: string; setor_empresa: string };
export const LEAD_VAZIO: Lead = { nome: '', cnpj: '', setor_empresa: '' };
export const recusaDoLead = (l: Lead) => (!l.nome.trim() ? 'Informe a empresa.' : l.cnpj.trim() && l.cnpj.replace(/[.\/\-\s]/g, '').length !== 14 ? 'CNPJ deve ter 14 dígitos.' : '');
export type Valor = { valor_mensal: string; valor_avulso: string; pacote_id: string };
export const valorInicial = (o: Op): Valor => ({ valor_mensal: o.valor_mensal ? String(o.valor_mensal) : '', valor_avulso: o.valor_avulso ? String(o.valor_avulso) : '', pacote_id: o.pacote_id ? String(o.pacote_id) : '' });
const numero = (t: string) => t.trim().replace(',', '.');
export const recusaDoValor = (v: Valor) => { for (const [t, nome] of [[v.valor_mensal, 'Valor mensal'], [v.valor_avulso, 'Valor avulso']] as const) { const n = numero(t); if (n && !(Number(n) >= 0 && Number(n) <= 100_000_000)) return `${nome} inválido.`; } return ''; };
export const recusaDaPerda = (motivo: string, texto: string) => (!motivo ? 'Escolha o motivo da perda.' : motivo === 'outro' && !texto.trim() ? 'Em "Outro", escreva o motivo da perda.' : texto.length > 500 ? 'Motivo: máximo de 500 caracteres.' : '');
export const CORPO = { criar: (l: Lead) => ({ acao: 'criar', etapa: 'empresa', nome: l.nome.trim(), cnpj: l.cnpj.trim(), setor_empresa: l.setor_empresa.trim() }), mover: (o: Op, etapa: string) => ({ acao: 'mover', id: o.id, de_etapa: o.etapa, etapa }),
  perder: (o: Op, motivo: string, texto: string) => ({ acao: 'mover', id: o.id, de_etapa: o.etapa, etapa: 'perdido', motivo_perda: motivo, motivo_texto: texto.trim() }), liguei: (o: Op) => ({ acao: 'comentar', id: o.id, observacao: 'Liguei para o contato.' }),
  valor: (o: Op, v: Valor) => ({ acao: 'valor', id: o.id, versao: o.versao, valor_mensal: numero(v.valor_mensal), valor_avulso: numero(v.valor_avulso), pacote_id: v.pacote_id || null }) };
export const AVISO = { etapa: 'Etapa registrada.', salvo: 'Salvo.', repetida: 'Esta empresa já está no funil.' };
