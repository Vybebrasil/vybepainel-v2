// MÍDIA (rota `midia`; inventário v3/inventario/midia.md): a carteira de mídia dos clientes, com o Ícaro. Só dos
// donos. Nesta parte: a visão Hoje (a rotina com os checks), a visão Carteira (a lista dos clientes), os quatro
// números e a lateral. A ficha do cliente e o relatório ficam na próxima parte. O sinal e os alertas são do servidor;
// aqui fica o que a tela mostra. Acidentes corrigidos (MI-n) no ponto.
import { pl } from './clientes.ts';

export type Tom = 'r' | 'a' | 'g' | 'n';
export type Cliente = { id: string; nome: string; tem_site?: boolean; site?: string; google_ads?: string };
export type Alerta = { chave: string; tom: Tom | 'rotina'; cadencia: 'dia' | 'semana' | 'mes'; titulo: string; porque: string; acao: string; cliente_id?: string };
export type Meta = { estado: 'ok' | 'sem_dados' | 'pagamento' | 'sem_conta' | 'desligado' | 'erro'; motivo?: string; investido?: number; investido_anterior?: number | null; resultados?: number; resultados_anterior?: number | null; tipo_resultado?: string | null;
  custo_resultado?: number | null; custo_anterior?: number | null; frequencia?: number | null; conversas?: number; sinal?: { tom: Tom; motivo: string }; alertas?: Alerta[] };
export type Lido = { estado: 'buscando' | 'pronto' | 'falhou'; dados?: Meta; registros?: { tipo?: string; titulo?: string; resumo?: string; criado_em?: string }[]; motivo?: string };
export type Mapa = Record<string, Lido | undefined>;
export type Check = { cliente_id: string; chave: string; dia: string; feito_por_nome?: string; feito_em?: string };
export type Rotina = { hoje: string; fixos?: Alerta[]; checks?: Check[]; historico?: { dia: string; feitos: number; quem?: string[] }[] };
export type Carteira = { hub_ativo?: boolean; hub_url?: string; clientes?: Cliente[]; canais?: { id: string; nome?: string; falta?: string }[] };

const n2 = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
export const reais = (v: number) => `R$ ${v.toLocaleString('pt-BR', n2)}`, reaisCurto = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`, inteiro = (v: number) => Math.round(v).toLocaleString('pt-BR'), decimal = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const variacao = (a?: number | null, ant?: number | null) => (a == null || ant == null || !(ant > 0) ? null : Math.round(((a - ant) / ant) * 100));
export const pct = (v: number) => `${v > 0 ? '+' : ''}${v}%`;
const TIPO: Record<string, [string, string]> = { messages: ['conversa', 'conversas'], profile_visits: ['visita ao perfil', 'visitas ao perfil'], reach: ['pessoa alcançada', 'pessoas alcançadas'], impressions: ['impressão', 'impressões'], link_clicks: ['clique no link', 'cliques no link'], leads: ['cadastro', 'cadastros'], purchases: ['compra', 'compras'], video_views: ['visualização de vídeo', 'visualizações de vídeo'], follows: ['seguidor', 'seguidores'], engagement: ['interação', 'interações'] };
export const tipoDe = (t: string | null | undefined, n: number) => (TIPO[t || ''] || ['resultado', 'resultados'])[n === 1 ? 0 : 1];
export const NOME_DO_TOM: Record<Tom, string> = { r: 'Pede ação', a: 'De olho', g: 'Em dia', n: 'Sem dados' };
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), ORDEM: Record<string, number> = { r: 0, a: 1, g: 2, n: 3 };
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`, naBahia = (iso?: string) => { const t = Date.parse(iso || ''); return Number.isFinite(t) ? new Date(t - 3 * 3600_000).toISOString() : ''; };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const diaDaSemana = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
export const porExtenso = (iso: string) => (iso ? `${SEMANA[diaDaSemana(iso)]}, ${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]}` : '');

// ---------- o estado de cada cliente ----------
const alertasDe = (m7: Lido | undefined) => (m7?.estado === 'pronto' ? m7.dados?.alertas || [] : []);
// MI-3: o tom junta o sinal do período escolhido com os alertas dos 7 dias (antes dava bolinha verde com alerta
// vermelho, e o cliente ficava fora de "Pedem atenção").
export function sinalDe(l: Lido | undefined, l7: Lido | undefined): { tom: Tom; motivo: string } { const m = l?.estado === 'pronto' ? l.dados : undefined, base: { tom: Tom; motivo: string } = m?.estado === 'ok' ? m.sinal || { tom: 'n', motivo: '' } : m?.estado === 'pagamento' ? { tom: 'r', motivo: 'Conta com pagamento pendente no Meta.' } : { tom: 'n', motivo: m?.motivo || '' };
  const pior = alertasDe(l7).filter((a) => a.tom === 'r' || a.tom === 'a').sort((a, b) => ORDEM[a.tom] - ORDEM[b.tom])[0]; return pior && ORDEM[pior.tom] < ORDEM[base.tom] ? { tom: pior.tom as Tom, motivo: `${pior.titulo} (7 dias até ontem).` } : base; }
export const lendo = (cs: Cliente[], mapa: Mapa) => cs.filter((c) => !mapa[c.id] || mapa[c.id]!.estado === 'buscando').length;
export function hubFora(C: Carteira, mapa: Mapa): '' | 'desligado' | 'fora' { const cs = C.clientes || []; if (C.hub_ativo === false) return 'desligado';
  return cs.length > 0 && lendo(cs, mapa) === 0 && cs.every((c) => mapa[c.id]!.estado === 'falhou' || ['erro', 'desligado'].includes(mapa[c.id]!.dados?.estado || '')) ? 'fora' : ''; }
export const FAIXA_DO_HUB = { desligado: ['A ponte com o VybeHub está desligada neste ambiente.', 'Os números do Meta não chegam aqui. Site e Google Ads continuam no cadastro de cada cliente.'], fora: ['O VybeHub não respondeu para nenhum cliente agora.', 'Os números do Meta vêm de lá. Confira se o Hub está no ar e tente de novo.'] };

// ---------- a rotina de hoje ----------
export type Item = { id: string; cliente_id: string; cliente: string; chave: string; tom: Tom | 'rotina'; cadencia: Alerta['cadencia']; titulo: string; porque: string; acao: string; feito: Check | null };
export function itens(cs: Cliente[], mapa7: Mapa, R: Rotina | null | undefined): Item[] { const feito = (cid: string, chave: string) => (R?.checks || []).find((k) => String(k.cliente_id) === cid && k.chave === chave) || null, de = (a: Alerta, cid: string, cliente: string): Item => ({ id: `${cid}:${a.chave}`, cliente_id: cid, cliente, chave: a.chave, tom: a.tom, cadencia: a.cadencia, titulo: a.titulo, porque: a.porque, acao: a.acao, feito: feito(cid, a.chave) });
  return [...cs.flatMap((c) => alertasDe(mapa7[c.id]).map((a) => de(a, c.id, c.nome))), ...(R?.fixos || []).map((a) => de(a, '0', ''))]; }
const CADENCIAS: [Alerta['cadencia'], string][] = [['dia', 'Todo dia'], ['semana', 'Esta semana'], ['mes', 'Início do mês']];
export function grupos(l: Item[], busca: string) { const b = semAcento(busca.trim()), v = l.filter((i) => !b || semAcento(`${i.cliente} ${i.titulo}`).includes(b)), abertos = (x: Item[]) => [...x.filter((i) => !i.feito), ...x.filter((i) => i.feito)];
  const g = (id: string, nome: string, x: Item[], sub?: { nome: string; itens: Item[] }[]) => ({ id, nome, feitos: x.filter((i) => i.feito).length, total: x.length, itens: abertos(x), sub }), fixos = v.filter((i) => i.tom === 'rotina'), conectar = v.filter((i) => i.tom === 'n');
  return [g('r', 'Pede ação', v.filter((i) => i.tom === 'r')), g('a', 'De olho', v.filter((i) => i.tom === 'a')), g('rotina', 'Rotina do gestor', fixos, CADENCIAS.map(([c, nome]) => ({ nome, itens: abertos(fixos.filter((i) => i.cadencia === c)) })).filter((s) => s.itens.length)), g('n', 'Para conectar', conectar)].filter((x) => x.total > 0); }
export const resumoDeConectar = (x: Item[]) => `${x.slice(0, 4).map((i) => i.cliente).join(', ')}${x.length > 4 ? ` e mais ${x.length - 4}` : ''}: sem a conta do Meta ligada no VybeHub, o Ícaro não acompanha.`;
// MI-10: a data do check sai no dia da Bahia (antes saía em UTC: um check das 22h aparecia como do dia seguinte).
export const feitoPor = (i: Item) => { const b = naBahia(i.feito?.feito_em), quem = i.feito?.feito_por_nome || 'Alguém'; return !i.feito ? '' : i.cadencia === 'dia' ? `Feito por ${quem} às ${b.slice(11, 16)}` : `Feito por ${quem} em ${dm(b)}`; };
export const progresso = (l: Item[]) => { const feitos = l.filter((i) => i.feito).length; return { feitos, total: l.length, pct: l.length ? Math.round((feitos / l.length) * 100) : 0 }; };
// MI-19: os links dizem para onde vão de verdade (o admin do Hub e o Gerenciador abrem no geral, não no cliente).
export function acaoDoItem(i: Item, hubUrl: string): { tipo: 'link'; nome: string; url: string } | { tipo: 'ficha'; nome: string; aba: string } | { tipo: 'carteira'; nome: string } { const a = i.acao;
  if (a === 'faturamento') return { tipo: 'link', nome: 'Pagamentos no Meta', url: 'https://business.facebook.com/billing_hub/payment_settings' }; if (a === 'gerenciador') return { tipo: 'link', nome: 'Gerenciador', url: 'https://adsmanager.facebook.com/adsmanager/manage/campaigns' }; if (a === 'vincular') return { tipo: 'link', nome: 'Admin do VybeHub', url: `${hubUrl}/admin` };
  const aba: Record<string, string> = { campanhas: 'Ver campanhas', historico: 'Ver histórico', semana: 'Resumo da semana', relatorios: 'Relatórios' }; return aba[a] && i.cliente_id !== '0' ? { tipo: 'ficha', nome: aba[a], aba: a } : { tipo: 'carteira', nome: 'Abrir a carteira' }; }
export const avisoDeLeitura = (k: number) => (k ? `Lendo o Meta de ${pl(k, 'cliente', 'clientes')}: os alertas deles entram aqui quando chegarem.` : '');
// MI-12: a frase de "ninguém pedindo ação" só aparece sem busca (com busca ela mentia sobre a carteira inteira).
export const semUrgencia = (l: Item[], k: number, hub: string, busca: string) => (!busca.trim() && !k && !hub && !l.some((i) => i.tom === 'r' || i.tom === 'a') ? 'Nenhum cliente pedindo ação nem olho nos 7 dias até ontem.' : '');
export const erroDoCheck = (i: Item, msg: string) => `Não foi possível ${i.feito ? 'desfazer' : 'marcar'} "${i.titulo}": ${msg}`;
export const corpoDoCheck = (i: Item) => ({ acao: i.feito ? 'desfazer' : 'check', chave: i.chave, cliente_id: i.cliente_id });

// ---------- os quatro números ----------
const ok = (cs: Cliente[], mapa: Mapa) => cs.map((c) => mapa[c.id]).filter((l) => l?.estado === 'pronto' && l.dados?.estado === 'ok').map((l) => l!.dados!);
const soma = (l: Meta[], f: (m: Meta) => number | null | undefined) => l.reduce((t, m) => t + (f(m) || 0), 0);
export function contagem(cs: Cliente[], mapa: Mapa, mapa7: Mapa) { const tons = cs.map((c) => sinalDe(mapa[c.id], mapa7[c.id]).tom), r = tons.filter((t) => t === 'r').length, a = tons.filter((t) => t === 'a').length; return { r, a, atencao: r + a, sem: cs.filter((c) => mapa[c.id]?.dados?.estado === 'sem_conta').length }; }
export function numeros(cs: Cliente[], mapa: Mapa, mapa7: Mapa, R: Rotina | null | undefined, dias: number, hub: string) { const k = lendo(cs, mapa), l = ok(cs, mapa), fora = hub === 'desligado' ? 'ponte desligada' : hub === 'fora' ? 'Hub fora do ar' : k ? `lendo ${cs.length - k} de ${cs.length}` : '';
  const vi = variacao(soma(l, (m) => m.investido), soma(l, (m) => m.investido_anterior)), C = contagem(cs, mapa, mapa7), P = progresso(itens(cs, mapa7, R));
  // MI-2: a variação das conversas compara a mesma base dos dois lados (só quem tem conversa como resultado e tem anterior).
  const conv = l.filter((m) => m.tipo_resultado === 'messages' && m.resultados_anterior != null), vc = variacao(soma(conv, (m) => m.resultados), soma(conv, (m) => m.resultados_anterior));
  return [{ id: 'inv', rotulo: `Investido no Meta · ${dias} dias`, valor: hub ? '—' : reaisCurto(soma(l, (m) => m.investido)), sub: fora || `${vi == null ? 'sem anterior' : `${pct(vi)} sobre o anterior`} · ${pl(l.length, 'cliente', 'clientes')}`, tom: '' },
    { id: 'conv', rotulo: 'Conversas pelo Meta', valor: hub ? '—' : inteiro(soma(l, (m) => m.conversas)), sub: fora || (vc == null ? 'só o que é conversa' : `${pct(vc)} sobre o anterior, em quem tem conversa como resultado`), tom: '' },
    { id: 'at', rotulo: 'Pedem atenção', valor: hub ? '—' : String(C.atencao), sub: fora || `${C.atencao ? `${C.r} ${C.r === 1 ? 'pede' : 'pedem'} ação · ${C.a} de olho` : 'nenhum agora'} · ${C.sem} sem conta`, tom: !hub && C.r ? 'perigo' : '' },
    { id: 'rot', rotulo: 'Rotina de hoje', valor: R ? `${P.feitos} de ${P.total}` : '—', sub: !R ? 'buscando' : P.total - P.feitos === 0 ? 'tudo feito' : P.total - P.feitos === 1 ? '1 item falta' : `${P.total - P.feitos} itens faltam`, tom: '' }]; }
export const subtitulo = (cs: Cliente[], mapa: Mapa, mapa7: Mapa, dias: number) => { const C = contagem(cs, mapa, mapa7), k = lendo(cs, mapa); return `só donos · ${dias} dias até ontem · ${pl(cs.length, 'cliente', 'clientes')}${C.atencao ? ` · ${C.atencao} ${C.atencao === 1 ? 'pede' : 'pedem'} atenção` : ''}${k ? ` · lendo ${k}` : ''}`; };

// ---------- a carteira ----------
export const FILTROS = [['todos', 'Todos'], ['acao', 'Pedem atenção'], ['sem', 'Sem conta Meta']] as const;
export const ORDENS = [['atencao', 'Atenção'], ['nome', 'Cliente'], ['investido', 'Investido'], ['custo', 'Custo por resultado']] as const;
type Cel = { t: string; s?: string; tom?: string };
const estadoDe = (l: Lido | undefined) => (!l || l.estado === 'buscando' ? 'buscando' : l.estado === 'falhou' ? 'falhou' : l.dados?.estado || 'erro');
const passa = (c: Cliente, f: string, mapa: Mapa, mapa7: Mapa) => (f === 'acao' ? ['r', 'a'].includes(sinalDe(mapa[c.id], mapa7[c.id]).tom) : f === 'sem' ? estadoDe(mapa[c.id]) === 'sem_conta' : true);
export const fichas = (cs: Cliente[], mapa: Mapa, mapa7: Mapa) => FILTROS.map(([id, nome]) => ({ id, nome, n: cs.filter((c) => passa(c, id, mapa, mapa7)).length }));
export function linhas(cs: Cliente[], mapa: Mapa, mapa7: Mapa, filtro: string, ordem: string, busca: string) { const b = semAcento(busca.trim()), nome = (x: Cliente, y: Cliente) => x.nome.localeCompare(y.nome, 'pt-BR'), m = (c: Cliente) => (estadoDe(mapa[c.id]) === 'ok' ? mapa[c.id]!.dados! : null), inv = (c: Cliente) => m(c)?.investido ?? -1;
  const ord: Record<string, (x: Cliente, y: Cliente) => number> = { nome, investido: (x, y) => inv(y) - inv(x) || nome(x, y), atencao: (x, y) => ORDEM[sinalDe(mapa[x.id], mapa7[x.id]).tom] - ORDEM[sinalDe(mapa[y.id], mapa7[y.id]).tom] || inv(y) - inv(x) || nome(x, y),
    custo: (x, y) => { const a = m(x)?.custo_resultado, c = m(y)?.custo_resultado; return a == null || c == null ? (a == null ? 1 : 0) - (c == null ? 1 : 0) || nome(x, y) : (m(x)!.tipo_resultado || '').localeCompare(m(y)!.tipo_resultado || '') || c - a || nome(x, y); } };
  return cs.filter((c) => passa(c, filtro, mapa, mapa7) && (!b || semAcento(c.nome).includes(b))).sort(ord[ordem] || ord.atencao).map((c) => linha(c, mapa[c.id], mapa7[c.id])); }
const TRACO: Cel = { t: '—' }, com = (v: number | null, sem = 'sem anterior') => (v == null ? sem : `${pct(v)} vs anterior`);
export function linha(c: Cliente, l: Lido | undefined, l7: Lido | undefined) { const e = estadoDe(l), S = sinalDe(l, l7), d = l?.dados, meta = l?.estado === 'pronto' && !['sem_conta', 'erro', 'desligado'].includes(e);
  const base = { id: c.id, nome: c.nome, tom: S.tom, sinal: NOME_DO_TOM[S.tom], estado: e, canais: [['Meta', meta], ['Google', Boolean(c.google_ads)], ['Site', Boolean(c.tem_site || c.site)]] as [string, boolean][] }, so = (inv: Cel, alerta: Cel = { t: '' }) => ({ ...base, cel: [inv, TRACO, TRACO, TRACO, alerta] });
  if (e === 'buscando') return { ...base, cel: [] as Cel[] }; if (e === 'falhou') return so({ t: 'Não respondeu' }); if (e === 'sem_conta') return so({ t: 'Sem conta', s: 'no VybeHub' }, { t: 'Ligar a conta do Meta' }); if (e === 'pagamento') return so({ t: 'Pagamento pendente', s: 'no Meta', tom: 'perigo' }, { t: 'Conta parada até acertar', tom: 'perigo' });
  if (e === 'desligado') return so({ t: 'Ponte desligada' }); if (e === 'sem_dados') return so({ t: 'Sem dados', s: 'no período' }); if (e !== 'ok' || !d) return so({ t: 'Hub não respondeu' });
  const vc = variacao(d.custo_resultado, d.custo_anterior), a = alertasDe(l7)[0], r = d.resultados || 0;
  // MI-1: sem anterior para comparar, o texto é "sem anterior" (antes dizia "igual vs anterior" quando o anterior era zero).
  return { ...base, cel: [{ t: reais(d.investido || 0), s: com(variacao(d.investido, d.investido_anterior)) }, r > 0 ? { t: `${inteiro(r)} ${tipoDe(d.tipo_resultado, r)}`, s: d.resultados_anterior == null ? '' : com(variacao(r, d.resultados_anterior)) } : { t: 'Sem resultado', s: 'no período', tom: 'perigo' },
    d.custo_resultado == null ? TRACO : { t: reais(d.custo_resultado), s: com(vc), tom: vc != null && vc >= 20 ? 'perigo' : vc != null && vc <= -10 ? 'pronto' : '' }, d.frequencia == null ? TRACO : { t: decimal(d.frequencia), s: d.frequencia > 3 ? 'alta' : '', tom: d.frequencia > 3 ? 'alerta' : '' }, a ? { t: a.titulo, tom: a.tom === 'r' ? 'perigo' : '' } : { t: NOME_DO_TOM[S.tom], tom: 'apagado' }] as Cel[] }; }
export const listaVazia = (cs: Cliente[], mapa: Mapa, filtro: string, busca: string) => { const k = lendo(cs, mapa); return busca.trim() ? 'Nenhum cliente com esse nome.' : filtro === 'sem' ? `Todos os clientes respondidos têm conta do Meta ligada.${k ? ` Ainda lendo ${pl(k, 'cliente', 'clientes')}.` : ''}` : filtro === 'acao' ? 'Nenhum cliente pedindo atenção agora.' : 'Nenhum cliente ativo.'; };
export const NOTA_SEM_CONTA = 'A conta de anúncios de cada cliente mora no VybeHub: vincule lá e os números e alertas aparecem aqui sozinhos.';

// ---------- a lateral ----------
const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1), TEXTO_DO_HUB = { desligado: 'A ponte com o VybeHub está desligada neste ambiente.', fora: 'O VybeHub não respondeu. Tente de novo em instantes.' };
// MI-11: com o urgente feito e itens da semana, do mês ou de conectar em aberto, o cartão diz quantos faltam (antes
// dizia "Tudo marcado").
export function laranjaDeHoje(l: Item[], k: number, hub: '' | 'desligado' | 'fora') { if (hub) return { frase: 'Sem números do Meta agora', apoio: TEXTO_DO_HUB[hub], item: null as Item | null };
  const falta = l.filter((i) => !i.feito), item = falta.find((i) => i.tom === 'r') || falta.find((i) => i.tom === 'a') || falta.find((i) => i.tom === 'rotina' && i.cadencia === 'dia') || null;
  return item ? { frase: item.cliente ? `${item.cliente} · ${minuscula(item.titulo)}` : item.titulo, apoio: item.porque, item } : k ? { frase: 'Lendo o Meta de cada cliente', apoio: `Faltam ${k}.`, item } : falta.length ? { frase: 'O urgente de hoje está feito', apoio: `${falta.length === 1 ? 'Ainda há 1 item aberto' : `Ainda há ${falta.length} itens abertos`} da semana, do mês ou de conectar.`, item } : { frase: 'Rotina de hoje em dia', apoio: 'Tudo marcado. Amanhã a rotina recomeça.', item }; }
export function laranjaDaCarteira(visiveis: { nome: string; tom: Tom; id: string }[], motivoDe: (id: string) => string, k: number, hub: '' | 'desligado' | 'fora', dias: number) { if (hub) return { frase: 'Sem números do Meta agora', apoio: TEXTO_DO_HUB[hub] };
  const c = visiveis.find((x) => x.tom === 'r') || visiveis.find((x) => x.tom === 'a'); return c ? { frase: `${c.nome} · ${c.tom === 'r' ? 'pede ação' : 'de olho'}`, apoio: motivoDe(c.id) } : k ? { frase: 'Lendo o Meta de cada cliente', apoio: `Faltam ${k}.` } : { frase: 'Nenhum cliente pedindo atenção', apoio: `No período de ${dias} dias, tudo dentro do esperado.` }; }
export function seteDias(R: Rotina | null | undefined) { const h = R?.historico || [], maior = Math.max(1, ...h.map((d) => d.feitos)), curto = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  return h.map((d, i) => ({ dia: d.dia, nome: i === 0 ? 'Hoje' : i === 1 ? 'Ontem' : `${curto[diaDaSemana(d.dia)]} ${dm(d.dia)}`, n: d.feitos, pct: Math.round((d.feitos / maior) * 100), quem: (d.quem || []).join(', ') || '—' })); }
export function canais(cs: Cliente[], mapa: Mapa) { const resp = cs.filter((c) => mapa[c.id]?.estado === 'pronto'), meta = resp.filter((c) => !['sem_conta', 'erro', 'desligado'].includes(mapa[c.id]!.dados?.estado || 'erro')).length, de = resp.length || cs.length, b = (nome: string, n: number, t: number) => ({ nome, valor: `${n} de ${t}`, pct: t ? Math.round((n / t) * 100) : 0 });
  return [b('Meta Ads', meta, de), b('Google Ads (ID)', cs.filter((c) => c.google_ads).length, cs.length), b('Site', cs.filter((c) => c.tem_site || c.site).length, cs.length)]; }
export const COMO_A_ROTINA = 'Os alertas vêm dos números do Meta de cada cliente (7 dias até ontem e o dia de ontem). A rotina vale para o dia, a semana ou o início do mês. O check guarda quem fez e quando, para os quatro donos verem.';
export const COMO_O_ICARO = 'Lê o Meta de cada cliente, aponta o que pede atenção e propõe. Criar, pausar ou mudar verba só com o SIM de um dono, e tudo nasce pausado. Google Ads e site ainda não têm leitura de números: só o ID e o endereço ficam guardados.';
