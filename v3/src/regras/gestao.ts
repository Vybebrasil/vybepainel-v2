// GESTÃO › VISÃO GERAL (rota `gestao`; inventário v3/inventario/gestao-visao-diario-performance.md, Parte A): as
// vistas de produção da Gestão (Agora, Semana, Clientes, Carteiras, Time e Histórico e projeção). Todas as contas são
// do motor oficial (VybeDono.calcular); aqui fica só o que cada vista mostra. Acidentes corrigidos (GV-n) no ponto.
import { pl } from './clientes.ts';
import { VybeDono, type Alerta, type PecaDaLista } from './dono.ts';
import type { Peca } from './fila.ts';
import { comRisco } from './risco.ts';

type Listas = { atrasadas?: PecaDaLista[]; emRisco?: PecaDaLista[]; paradas?: PecaDaLista[] };
type DiaG = { dia: string; previstas: number; entregues: number };
export type ClienteG = { cliente: string; abertas: number; atrasadas: number; furos: number; emRisco: number; semana: number; proximaSemana: number; temPlanejamento: boolean | null; saude: 'critico' | 'atencao' | 'ok'; motivos: string[]; lista?: Listas };
export type PessoaG = { pessoaId: string; pessoa: string; abertas: number; atrasadas: number; emRisco: number; paradas: number; entregues7d: number; idadeMedianaDias: number; cobrar: string[]; lista?: Listas };
export type HeadG = { head: string; semHead: boolean; contas: number; clientes: string[]; saude: { critico: number; atencao: number; ok: number }; abertas: number; atrasadas: number; furos: number; emRisco: number; semana: { previstas: number; entregues: number; pct: number | null }; lista?: Listas };
export type Tudo = { geradoEm: string; fonte?: { planejamento?: string };
  hoje: { dia: string; previstas: number; previstasFeitas: number; faltam: number; atrasadas: number; emRisco: number; furosProducao: number; semPostar: number; paraAgendar?: { hoje: number }; lista: { faltam: PecaDaLista[]; prontas: PecaDaLista[]; emRisco: PecaDaLista[]; atrasadas: PecaDaLista[] } };
  semana: { inicio: string; fim: string; previstas: number; entregues: number; previstasEntregues: number; previstasProntas?: number; previstasParaAgendar?: number; previstasAgendadas?: number };
  graficoSemana: { campo: 'veiculacao' | 'prazo'; inicio: string; fim: string; porDia: DiaG[] };
  cobertura: { meta: number; clientesAtivos: number; sem3: { cliente: string; qtd: number }[]; semConteudo: string[]; semPlanejamento: (string | { cliente: string })[]; proximaSemanaSem3: { cliente: string; qtd: number }[] };
  clientes: ClienteG[]; gargalos: { status: string; qtd: number; idadeMedianaDias: number }[]; time: PessoaG[]; heads: HeadG[];
  historico: { semanas: { inicio: string; previstas: number; entregues: number; noPrazo: number; atrasadasEntregues: number }[]; medianaEntregues: number; mediaNoPrazoPct: number | null; tendencia: 'subindo' | 'estavel' | 'caindo' };
  projecao: { proximaSemana: { inicio: string; previstas: number; abertas: number; capacidadeMediana: number; folga: number; risco: string }; proximas4: { inicio: string; previstas: number }[] };
  alertas: Alerta[] };
export type SemanaEscolhida = { campo: 'veiculacao' | 'prazo'; passo: number };
export const VISTAS = [['agencia', 'Agência'], ['agora', 'Agora'], ['semana', 'Semana'], ['clientes', 'Clientes'], ['carteiras', 'Carteiras'], ['time', 'Time'], ['historico', 'Histórico e projeção']] as const;
export const vistaValida = (v?: string) => (VISTAS.some(([id]) => id === v) ? v! : 'agencia');
export const TITULOS: Record<string, string> = { agencia: 'Gestão', agora: 'Agora na agência', semana: 'Semana da agência', clientes: 'Clientes', carteiras: 'Carteiras dos heads', time: 'Time', historico: 'Passado e futuro' };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const maisDias = (dia: string, n: number) => { const d = new Date(`${dia}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };
const dm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`, dma = (dia: string) => `${dm(dia)}/${dia.slice(0, 4)}`;
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], semanaDe = (dia: string) => SEMANA[new Date(`${dia}T12:00:00`).getDay()];
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
// GV-7: sem peça nenhuma a conta não roda; a tela diz isso (antes ficava "carregando" para sempre).
export function numeros(pecas: Peca[], clientes: object[], pessoas: { id: string; nome: string }[], agora: Date, s: SemanaEscolhida): Tudo | null {
  // O motor conta os conteúdos, não as solicitações (é o DADOS_ALL do sistema atual, conferido com dados reais em
  // 11/12/2026): com as solicitações junto, a Gestão dizia 97 atrasadas enquanto o Hoje dizia 64.
  const conteudos = pecas.filter((d) => d.origem !== 'solicitacao');
  if (!conteudos.length) return null; const hoje = iso(agora);
  return (VybeDono.calcular as unknown as (o: object) => Tudo)({ demandas: comRisco(conteudos, hoje).map((d) => ({ ...d, responsavel: d.responsaveis.join(', ') })), clientes, pessoas: Object.fromEntries(pessoas.map((p) => [p.id, p.nome])), hoje: agora, graficoSemana: { campo: s.campo, referencia: maisDias(hoje, s.passo * 7), dia: '' } });
}
export const frase = (N: Tudo) => `atualizado às ${new Date(N.geradoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · ${pl(N.cobertura.clientesAtivos, 'cliente ativo', 'clientes ativos')}`;
const resumoProntas = (N: Tudo) => (VybeDono.util as unknown as { resumoProntas: (c: object, o: object) => string }).resumoProntas({ finalizadas: N.semana.previstasEntregues, paraAgendar: N.semana.previstasParaAgendar || 0, agendadas: N.semana.previstasAgendadas || 0 }, { curto: true });
const prontasDaSemana = (N: Tudo) => N.semana.previstasProntas ?? N.semana.previstasEntregues;

export type Numero = { id: string; rotulo: string; valor: string; de?: string; sub: string; tom: string; espiar?: string };
export type Barra = { chave: string; nome: string; valor: string; sub?: string; pct: number; marca?: number; tom: string; espiar?: string; cliente?: string };
const barras = <T,>(l: T[], f: (x: T) => { nome: string; v: number; valor: string; sub?: string; tom: string; espiar?: string; cliente?: string; meta?: number }): Barra[] => { const m = l.map(f), teto = Math.max(1, ...m.map((x) => Math.max(x.v, x.meta || 0)));
  return m.map((x, i) => ({ chave: `${x.nome}:${i}`, nome: x.nome, valor: x.valor, sub: x.sub, pct: x.v ? Math.max(2, (x.v / teto) * 100) : 0, marca: x.meta ? (x.meta / teto) * 100 : undefined, tom: x.tom, espiar: x.espiar, cliente: x.cliente })); };

// ---------- Agora ----------
export function agora(N: Tudo) { const H = N.hoje, C = N.cobertura, S = N.semana, p = pct(H.previstasFeitas, H.previstas);
  return { numeros: [{ id: 'hoje', rotulo: 'Vão ao ar hoje', valor: String(H.previstasFeitas), de: `/${H.previstas}`, sub: p != null ? `${p}% prontas` : 'nada previsto para hoje', tom: H.previstas && H.previstasFeitas < H.previstas ? 'alerta' : '' },
      { id: 'atr', rotulo: 'Atrasadas', valor: String(H.atrasadas), sub: `${H.furosProducao} furando a data do cliente${H.semPostar ? ` · ${pl(H.semPostar, 'pronta', 'prontas')} a conferir se ${H.semPostar === 1 ? 'saiu' : 'saíram'}` : ''}`, tom: H.atrasadas ? 'perigo' : '', espiar: 'atrasadas' },
      { id: 'risco', rotulo: 'Risco de furo', valor: String(H.emRisco), sub: 'nos próximos 2 dias', tom: H.emRisco ? 'alerta' : '', espiar: 'emRisco' },
      { id: 'faltam', rotulo: 'Ainda não feitas hoje', valor: String(H.faltam), sub: `${H.paraAgendar?.hoje || 0} para agendar hoje`, tom: '', espiar: 'faltam' },
      { id: 'sem', rotulo: 'Prontas da semana', valor: String(prontasDaSemana(N)), de: `/${S.previstas}`, sub: `${resumoProntas(N)} · ${pl(S.entregues, 'entrega registrada', 'entregas registradas')}${N.historico.medianaEntregues ? ` · mediana de ${N.historico.medianaEntregues} por semana` : ''}`, tom: '' },
      { id: 'sem3', rotulo: `Clientes sem ${C.meta} posts`, valor: String(C.sem3.length), sub: `de ${pl(C.clientesAtivos, 'ativo', 'ativos')}`, tom: C.sem3.length ? 'alerta' : '', espiar: 'sem3' }] as Numero[],
    alertas: N.alertas.slice(0, 10).map((a, i) => ({ chave: `alerta:${i}`, texto: a.texto, tom: a.nivel === 1 ? 'perigo' : a.nivel <= 3 ? 'alerta' : '', semana: a.ref?.tipo === 'semana' })),
    trava: barras(N.gargalos.slice(0, 8), (g) => ({ nome: g.status, v: g.qtd, valor: `${g.qtd} · ${g.idadeMedianaDias} d`, sub: `${g.qtd === 1 ? '1 peça, parada' : `${g.qtd} peças, paradas`} há ${pl(g.idadeMedianaDias, 'dia', 'dias')} (mediana)`, tom: g.idadeMedianaDias >= 3 ? 'perigo' : 'alerta' })),
    porPessoa: barras(N.time.filter((t) => t.atrasadas || t.emRisco).sort((a, b) => b.atrasadas - a.atrasadas || b.emRisco - a.emRisco).slice(0, 8), (t) => ({ nome: t.pessoa, v: t.atrasadas + t.emRisco, valor: `${t.atrasadas} +${t.emRisco} risco`, sub: t.cobrar[0] || '', tom: t.atrasadas ? 'perigo' : 'alerta', espiar: `pessoa:${t.pessoaId}` })),
    porCliente: barras(N.clientes.filter((c) => c.atrasadas || c.emRisco).sort((a, b) => b.atrasadas - a.atrasadas || b.emRisco - a.emRisco).slice(0, 8), (c) => ({ nome: c.cliente, v: c.atrasadas + c.emRisco, valor: `${c.atrasadas} +${c.emRisco} risco`, tom: c.atrasadas ? 'perigo' : 'alerta', espiar: `cliente:${c.cliente}` })),
    // GV-17: a lista mostra 8 e o resto abre no mesmo toque (antes era um "+ N" sem caminho).
    listas: [{ titulo: 'Atrasadas', sub: pl(H.atrasadas, 'peça', 'peças'), itens: H.lista.atrasadas, vazio: 'Nada atrasado.', espiar: 'atrasadas' }, { titulo: 'Risco de furo', sub: `${pl(H.emRisco, 'peça', 'peças')} nos próximos 2 dias`, itens: H.lista.emRisco, vazio: 'Nada com risco de furo.', espiar: 'emRisco' }, { titulo: 'Ainda não feitas hoje', sub: pl(H.faltam, 'peça', 'peças'), itens: H.lista.faltam, vazio: 'Tudo de hoje feito.', espiar: 'faltam' }] }; }

// ---------- Semana ----------
export function semana(N: Tudo, s: SemanaEscolhida) { const C = N.cobertura, S = N.semana, G = N.graficoSemana, meta = C.meta || 3, pr = prontasDaSemana(N), p = pct(pr, S.previstas), teto = Math.max(1, ...G.porDia.flatMap((d) => [d.previstas, d.entregues]));
  const porMeta = (v: number) => (v >= meta ? 'pronto' : v ? 'alerta' : 'perigo');
  return { numeros: [{ id: 'prontas', rotulo: 'Previstas da semana prontas', valor: String(pr), de: `/${S.previstas}`, sub: p != null ? `${p}% · ${resumoProntas(N)} · ${pl(S.entregues, 'entrega registrada', 'entregas registradas')}` : 'nada previsto', tom: '' },
      // GV-9: o número conta quem tem a meta; o toque abre quem está abaixo, e a linha de apoio diz isso.
      { id: 'com3', rotulo: `Clientes com ${meta}+ posts`, valor: String(C.clientesAtivos - C.sem3.length), de: `/${C.clientesAtivos}`, sub: C.sem3.length ? `toque para ver ${C.sem3.length === 1 ? 'quem está' : `os ${C.sem3.length} que estão`} abaixo` : 'todos na meta', tom: C.sem3.length ? 'alerta' : '', espiar: C.sem3.length ? 'sem3' : undefined },
      { id: 'sem0', rotulo: 'Sem nenhum conteúdo', valor: String(C.semConteudo.length), sub: 'clientes nesta semana', tom: C.semConteudo.length ? 'perigo' : '', espiar: 'semConteudo' },
      { id: 'prox', rotulo: 'Próxima semana abaixo', valor: String(C.proximaSemanaSem3.length), sub: `clientes com menos de ${meta} posts`, tom: C.proximaSemanaSem3.length ? 'alerta' : '', espiar: 'proximaSem3' },
      { id: 'plan', rotulo: 'Sem planejamento', valor: String(C.semPlanejamento.length), sub: 'do mês atual ou seguinte', tom: C.semPlanejamento.length ? 'alerta' : '', espiar: 'semPlanejamento' }] as Numero[],
    // GV-14: o gráfico anda sozinho dos números de cima, e o título diz de qual semana e por qual data ele é.
    grafico: { titulo: s.passo === 0 ? 'Dia a dia desta semana' : `Dia a dia · ${dma(G.inicio)} a ${dma(G.fim)}`, sub: `previstas por ${G.campo === 'prazo' ? 'prazo' : 'veiculação'} e entregues no dia${s.passo === 0 ? '' : ' · os números de cima são sempre da semana atual'}`, intervalo: `${dma(G.inicio)} – ${dma(G.fim)}`,
      dias: G.porDia.map((d) => ({ dia: d.dia, rotulo: `${semanaDe(d.dia)} ${dm(d.dia)}`, previstas: d.previstas, entregues: d.entregues, hPrev: (d.previstas / teto) * 100, hEnt: (d.entregues / teto) * 100, hoje: d.dia === N.hoje.dia })) },
    estaSemana: barras([...N.clientes].sort((a, b) => a.semana - b.semana).slice(0, 12), (c) => ({ nome: c.cliente, v: c.semana, meta, valor: `${c.semana}/${meta}`, tom: porMeta(c.semana), cliente: c.cliente })),
    proxima: barras([...N.clientes].sort((a, b) => a.proximaSemana - b.proximaSemana).slice(0, 12), (c) => ({ nome: c.cliente, v: c.proximaSemana, meta, valor: `${c.proximaSemana}/${meta}`, tom: porMeta(c.proximaSemana), cliente: c.cliente })),
    meta, semPlanejamento: C.semPlanejamento.map((c) => (typeof c === 'string' ? c : c.cliente)), fontePlanejamento: N.fonte?.planejamento || '' }; }

// ---------- Clientes ----------
const SAUDE = { critico: ['Crítico', 'perigo'], atencao: ['Atenção', 'alerta'], ok: ['Em dia', 'pronto'] } as const;
export function clientes(N: Tudo) { const L = N.clientes, n = (s: string) => L.filter((c) => c.saude === s).length, meta = N.cobertura.meta || 3, ab = L.reduce((t, c) => t + c.abertas, 0), at = L.reduce((t, c) => t + c.atrasadas, 0);
  return { numeros: [{ id: 'ativos', rotulo: 'Clientes ativos', valor: String(N.cobertura.clientesAtivos), sub: `${L.filter((c) => c.temPlanejamento).length} com planejamento`, tom: '' },
      // GV-8: o número dos críticos abre só os críticos.
      { id: 'crit', rotulo: 'Produção crítica', valor: String(n('critico')), sub: `furo, ${meta} ou mais atrasadas ou sem conteúdo`, tom: n('critico') ? 'perigo' : '', espiar: 'criticos' }, { id: 'aten', rotulo: 'Em atenção', valor: String(n('atencao')), sub: 'atraso, risco ou abaixo da meta', tom: n('atencao') ? 'alerta' : '', espiar: 'emAtencao' },
      { id: 'ok', rotulo: 'Em dia', valor: String(n('ok')), sub: `${pct(n('ok'), L.length) ?? 0}% da carteira`, tom: n('ok') ? 'pronto' : '' }, { id: 'ab', rotulo: 'Peças abertas', valor: String(ab), sub: pl(at, 'atrasada', 'atrasadas'), tom: '' }] as Numero[],
    porSaude: barras([['ok', 'Em dia'], ['atencao', 'Em atenção'], ['critico', 'Críticos']] as const, ([k, nome]) => ({ nome, v: n(k), valor: String(n(k)), tom: SAUDE[k][1] })),
    abertas: barras([...L].sort((a, b) => b.abertas - a.abertas).slice(0, 8), (c) => ({ nome: c.cliente, v: c.abertas, valor: String(c.abertas), sub: c.atrasadas ? pl(c.atrasadas, 'atrasada', 'atrasadas') : '', tom: c.atrasadas ? 'perigo' : '', cliente: c.cliente })),
    // GV-10: a meta vem do motor (antes "N/3" escrito à mão).
    tabela: L.map((c) => ({ cliente: c.cliente, saude: SAUDE[c.saude][0], tom: SAUDE[c.saude][1], abertas: c.abertas, atrasadas: c.atrasadas, risco: c.emRisco, semana: `${c.semana}/${meta}`, semanaBaixa: c.semana < meta, prox: c.proximaSemana, plan: c.temPlanejamento == null ? '—' : c.temPlanejamento ? 'Sim' : 'Não', porque: c.motivos.join(' · ') })) }; }

// ---------- Carteiras ----------
export function carteiras(N: Tudo) { const H = N.heads, com = H.filter((h) => !h.semHead), soma = (f: (h: HeadG) => number) => H.reduce((t, h) => t + f(h), 0);
  return { aviso: H.length && !com.length ? 'Nenhum cliente ativo tem head ainda, por isso todos aparecem em "Sem head". Os heads vêm do cadastro do cliente: preencha os heads na ficha de cada cliente.' : '',
    // GV-11: a soma por head repete a peça de cliente com dois heads; o rótulo diz.
    numeros: [{ id: 'h', rotulo: 'Heads', valor: String(com.length), sub: `${pl(soma((h) => h.contas), 'conta', 'contas')} nas carteiras`, tom: '' }, { id: 'a', rotulo: 'Atrasadas nas carteiras', valor: String(soma((h) => h.atrasadas)), sub: 'cliente com dois heads conta nas duas', tom: soma((h) => h.atrasadas) ? 'perigo' : '' },
      { id: 'r', rotulo: 'Risco de furo', valor: String(soma((h) => h.emRisco)), sub: 'nos próximos 2 dias', tom: soma((h) => h.emRisco) ? 'alerta' : '' }, { id: 'c', rotulo: 'Produção crítica', valor: String(soma((h) => h.saude.critico)), sub: 'clientes críticos nas carteiras', tom: soma((h) => h.saude.critico) ? 'perigo' : '' }] as Numero[],
    // GV-13: a barra do head conta só Finalizado; o título diz (o resto da Gestão soma Para agendar e Agendado).
    entregas: barras(H, (h) => ({ nome: h.head, v: h.semana.pct ?? 0, valor: `${h.semana.entregues} de ${h.semana.previstas}`, sub: pl(h.contas, 'conta', 'contas'), tom: h.semana.pct == null ? '' : h.semana.pct >= 80 ? 'pronto' : h.semana.pct >= 50 ? 'alerta' : 'perigo', espiar: `carteira:${h.head}` })),
    pecas: barras(H, (h) => ({ nome: h.head, v: h.abertas, valor: `${h.abertas} abertas`, sub: `${pl(h.atrasadas, 'atrasada', 'atrasadas')} · ${h.emRisco} em risco`, tom: h.atrasadas ? 'perigo' : h.emRisco ? 'alerta' : '', espiar: `head:${h.head}` })),
    tabela: H.map((h) => ({ head: h.head, contas: h.contas, saude: [h.saude.critico ? { texto: pl(h.saude.critico, 'crítico', 'críticos'), tom: 'perigo' } : null, h.saude.atencao ? { texto: `${h.saude.atencao} em atenção`, tom: 'alerta' } : null, h.saude.ok ? { texto: `${h.saude.ok} em dia`, tom: 'pronto' } : null].filter((x) => x != null), abertas: h.abertas, atrasadas: h.atrasadas, risco: h.emRisco, semana: `${h.semana.entregues}/${h.semana.previstas}` })) }; }

// ---------- Time ----------
export function time(N: Tudo) { const T = N.time, soma = (f: (t: PessoaG) => number) => T.reduce((s, t) => s + f(t), 0);
  return { numeros: [{ id: 'p', rotulo: 'Pessoas com peças', valor: String(T.length), sub: 'com peça aberta ou entrega em 7 dias', tom: '' }, { id: 'ab', rotulo: 'Peças abertas', valor: String(soma((t) => t.abertas)), sub: 'cada peça conta para cada responsável', tom: '' },
      // GV-11: aqui a conta tira o que espera o cliente e repete a peça de dois responsáveis; o apoio diz.
      { id: 'at', rotulo: 'Atrasadas com o time', valor: String(soma((t) => t.atrasadas)), sub: 'sem o que espera o cliente; peça de dois conta duas vezes', tom: soma((t) => t.atrasadas) ? 'perigo' : '' },
      { id: 'e7', rotulo: 'Entregues em 7 dias', valor: String(soma((t) => t.entregues7d)), sub: 'Finalizado ou Concluído', tom: '' }, { id: 'par', rotulo: 'Paradas há 3+ dias', valor: String(soma((t) => t.paradas)), sub: 'sem mudar de status', tom: soma((t) => t.paradas) ? 'alerta' : '' }] as Numero[],
    carga: barras([...T].sort((a, b) => b.abertas - a.abertas).slice(0, 10), (t) => ({ nome: t.pessoa, v: t.abertas, valor: String(t.abertas), sub: t.atrasadas ? pl(t.atrasadas, 'atrasada', 'atrasadas') : '', tom: t.atrasadas ? 'perigo' : '', espiar: `pessoa:${t.pessoaId}` })),
    entregues: barras([...T].filter((t) => t.entregues7d).sort((a, b) => b.entregues7d - a.entregues7d).slice(0, 10), (t) => ({ nome: t.pessoa, v: t.entregues7d, valor: String(t.entregues7d), tom: 'pronto' })),
    tabela: T.map((t) => ({ id: t.pessoaId, pessoa: t.pessoa, abertas: t.abertas, atrasadas: t.atrasadas, risco: t.emRisco, entregues: t.entregues7d, parado: `${t.idadeMedianaDias} d`, cobrar: t.cobrar.join(' · ') || '—' })) }; }

// ---------- Histórico e projeção ----------
const TENDENCIA = { subindo: ['Subindo', 'pronto'], estavel: ['Estável', ''], caindo: ['Caindo', 'perigo'] } as const;
export function historico(N: Tudo) { const Hi = N.historico, P = N.projecao.proximaSemana, S = Hi.semanas, fut = N.projecao.proximas4;
  return { // GV-15: a semana em curso é dita como "até agora" (comparada à mediana de semanas inteiras parecia queda).
    numeros: [{ id: 'e', rotulo: 'Entregues nesta semana', valor: String(N.semana.entregues), sub: `até agora · mediana de ${Hi.medianaEntregues} por semana inteira`, tom: '' }, { id: 'p', rotulo: 'No prazo', valor: Hi.mediaNoPrazoPct == null ? '—' : `${String(Hi.mediaNoPrazoPct).replace('.', ',')}%`, sub: `últimas ${S.length} semanas`, tom: Hi.mediaNoPrazoPct != null && Hi.mediaNoPrazoPct < 80 ? 'alerta' : '' },
      { id: 't', rotulo: 'Tendência', valor: TENDENCIA[Hi.tendencia][0], sub: '4 últimas semanas contra as 4 anteriores', tom: TENDENCIA[Hi.tendencia][1] }, { id: 'x', rotulo: 'Próxima semana', valor: String(P.previstas), de: `/${P.capacidadeMediana}`, sub: `previstas / capacidade · ${P.folga >= 0 ? `folga ${P.folga}` : `faltam ${-P.folga}`}`, tom: P.risco === 'alto' ? 'perigo' : P.risco === 'medio' ? 'alerta' : '' }] as Numero[],
    grafico: { titulo: `Entregas por semana · últimas ${S.length} e as próximas ${fut.length} previstas`, rotulos: [...S.map((s) => dm(s.inicio)), ...fut.map((s) => dm(s.inicio))], series: [{ nome: 'Entregues', valores: [...S.map((s) => s.entregues), ...fut.map(() => null)], cor: '2' }, { nome: 'Previstas (futuro)', valores: [...S.map(() => null), ...fut.map((s) => s.previstas)], cor: 'resto' }] as { nome: string; valores: (number | null)[]; cor: string }[], mediana: Hi.medianaEntregues },
    // GV-12: "atrasadas" aqui são as ENTREGUES depois da data, não o atraso aberto; o rótulo diz.
    prazo: { rotulos: S.map((s) => dm(s.inicio)), series: [{ nome: 'No prazo', valores: S.map((s) => s.noPrazo), cor: '2' }, { nome: 'Entregues com atraso', valores: S.map((s) => s.atrasadasEntregues), cor: '5' }] as { nome: string; valores: (number | null)[]; cor: string }[] },
    tabela: [...S].reverse().map((s) => ({ semana: dm(s.inicio), previstas: s.previstas, entregues: s.entregues, noPrazo: s.noPrazo, comAtraso: s.atrasadasEntregues })) }; }

// ---------- a lista por trás do número ----------
export type ItemDaLista = { peca?: PecaDaLista; cliente?: string; direita?: string; sub?: string; tom?: string };
export type Lista = { titulo: string; apoio?: string; vazio: string; ordem?: string; abas?: { nome: string; itens: ItemDaLista[] }[]; itens?: ItemDaLista[] };
const antigas = (l: PecaDaLista[]) => [...l].sort((a, b) => (a.veiculacao_iso || a.prazo_iso || '9').localeCompare(b.veiculacao_iso || b.prazo_iso || '9'));
const semRepetir = (l: PecaDaLista[]) => { const v = new Set<string>(); return l.filter((p) => !v.has(p.id) && v.add(p.id)); };
export function espiar(chave: string, N: Tudo, pecas: Peca[]): Lista | null { const L = N.hoje.lista, C = N.cobertura, p = (x: PecaDaLista): ItemDaLista => ({ peca: x }), meta = C.meta || 3;
  const doCliente = (c: ClienteG): ItemDaLista => ({ cliente: c.cliente, sub: c.motivos.slice(0, 2).join(' · '), direita: SAUDE[c.saude][0], tom: SAUDE[c.saude][1] });
  if (chave === 'atrasadas') { const f = antigas(L.atrasadas.filter((x) => x.furando)), s = antigas(L.atrasadas.filter((x) => !x.furando)); return { titulo: 'Atrasadas', apoio: `${f.length} furando a data do cliente`, vazio: 'Nada atrasado.', ordem: 'mais antigas primeiro', ...(f.length && s.length ? { abas: [{ nome: 'Furando a data', itens: f.map(p) }, { nome: 'Só o prazo', itens: s.map(p) }] } : { itens: antigas(L.atrasadas).map(p) }) }; }
  if (chave === 'emRisco') return { titulo: 'Risco de furo (2 dias)', apoio: 'vão ao ar nos próximos 2 dias e não estão prontas', vazio: 'Nada com risco de furo.', ordem: 'pela data do cliente', itens: antigas(L.emRisco).map(p) };
  if (chave === 'faltam') return { titulo: 'Vão ao ar hoje', apoio: `${L.prontas.length} prontas · ${L.faltam.length} ainda não estão Finalizado`, vazio: 'Tudo de hoje feito.', ordem: 'as paradas primeiro', abas: [{ nome: 'Ainda não prontas', itens: L.faltam.map(p) }, { nome: 'Prontas', itens: L.prontas.map(p) }] };
  if (chave === 'sem3') return { titulo: `Clientes sem ${meta} posts na semana`, vazio: `Todos com ${meta} posts.`, itens: C.sem3.map((c) => ({ cliente: c.cliente, direita: `${c.qtd}/${meta}` })) };
  if (chave === 'proximaSem3') return { titulo: `Próxima semana abaixo de ${meta} posts`, vazio: 'Todos na meta para a próxima semana.', itens: C.proximaSemanaSem3.map((c) => ({ cliente: c.cliente, direita: `${c.qtd}/${meta}` })) };
  if (chave === 'semConteudo') return { titulo: 'Clientes sem nenhum post na semana', vazio: 'Nenhum.', itens: C.semConteudo.map((c) => ({ cliente: c, direita: `0/${meta}` })) };
  if (chave === 'semPlanejamento') return { titulo: 'Clientes sem planejamento', vazio: 'Todos com planejamento.', itens: C.semPlanejamento.map((c) => ({ cliente: typeof c === 'string' ? c : c.cliente })) };
  if (chave === 'criticos') return { titulo: 'Clientes com produção crítica', vazio: 'Nenhum cliente crítico.', itens: N.clientes.filter((c) => c.saude === 'critico').map(doCliente) };
  if (chave === 'emAtencao') return { titulo: 'Clientes em atenção', vazio: 'Nenhum cliente em atenção.', itens: N.clientes.filter((c) => c.saude === 'atencao').map(doCliente) };
  const dois = (titulo: string, apoio: string, l?: Listas): Lista => ({ titulo, apoio, vazio: 'Nada atrasado nem em risco.', ordem: 'mais antigas primeiro', itens: antigas(semRepetir([...(l?.atrasadas || []), ...(l?.emRisco || []), ...(l?.paradas || [])])).map(p) });
  if (chave.startsWith('pessoa:')) { const t = N.time.find((x) => String(x.pessoaId) === chave.slice(7)); return t ? dois(t.pessoa, t.cobrar.join(' · ') || 'atrasadas, em risco e paradas', t.lista) : null; }
  if (chave.startsWith('cliente:')) { const c = N.clientes.find((x) => x.cliente === chave.slice(8)); return c ? dois(c.cliente, c.motivos.join(' · '), c.lista) : null; }
  if (chave.startsWith('head:')) { const h = N.heads.find((x) => x.head === chave.slice(5)); return h ? dois(h.head, `${pl(h.contas, 'conta', 'contas')} · atrasadas e em risco`, h.lista) : null; }
  if (chave.startsWith('carteira:')) { const h = N.heads.find((x) => x.head === chave.slice(9)); return h ? { titulo: `Clientes na carteira de ${h.head}`, vazio: 'Nenhum cliente ativo nesta carteira.', itens: N.clientes.filter((c) => h.clientes.includes(c.cliente)).map(doCliente) } : null; }
  if (chave.startsWith('alerta:')) { const a = N.alertas[Number(chave.slice(7))]; if (!a || a.ref?.tipo === 'semana') return null; const t = a.texto.indexOf(':') > 0 ? a.texto.slice(0, a.texto.indexOf(':')) : a.texto;
    if (a.ref?.tipo === 'clientes') return { titulo: t, vazio: 'Nada aqui.', itens: (a.ref.nomes || []).map((cliente) => ({ cliente })) };
    const ids = new Set((a.ref?.ids || []).map(String)), l = a.ref?.tipo === 'status' ? pecas.filter((d) => d.status === a.ref!.status) : pecas.filter((d) => ids.has(String(d.id)));
    return { titulo: t, vazio: 'Nada aqui.', ordem: 'mais antigas primeiro', itens: antigas(l.map((d) => ({ id: String(d.id), nome: d.nome, cliente: d.cliente, status: d.status, veiculacao_iso: d.veiculacao_iso, prazo_iso: d.prazo_iso }))).map(p) }; }
  return null; }
export const quandoDaPeca = (p: PecaDaLista, hoje: string) => { const v = p.veiculacao_iso || '', z = p.prazo_iso || ''; return { texto: [z ? `prazo ${z === hoje ? 'hoje' : dm(z)}` : '', v ? `no ar ${v === hoje ? 'hoje' : dm(v)}` : ''].filter(Boolean).join(' · '), vencida: Boolean(v && v < hoje) }; };
export const SEM_PECAS = 'Nenhuma peça de produção carregada: sem elas não há o que contar aqui.';
export const AJUDA = 'As contas são as mesmas do Hoje e da Produção: atrasada é a que passou da data do cliente ou do prazo interno sem estar pronta; pronta da semana é Finalizado, Para agendar ou Agendado. Toque num número para ver a lista por trás dele. A tela relê as peças quando elas mudam.';
