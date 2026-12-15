// GESTÃO › IA E CUSTOS (rota `ai-usage`; inventário v3/inventario/gestao-ia-automacoes-conta.md §1 a §3): o extrato
// do que a IA gastou, com quem e em quê, e o teto do mês. Só dos donos. O custo de cada pedido já vem calculado do
// servidor; aqui ficam as contas da tela (previsão, teto, o que pede ação). Acidentes corrigidos (GI-n) no ponto.
import { pl } from './clientes.ts';
import { MESES } from './sazonal.ts';

type N = number | string | null | undefined;
export type Ajustes = { brl_per_usd?: N; monthly_budget_brl?: N; gemini_billing?: 'free' | 'paid' };
export type Extrato = { period_days?: number; settings?: Ajustes; overview?: { calls?: N; cost_usd?: N; cost_brl?: N }; month?: { calls?: N; cost_brl?: N };
  providers?: { provider?: string; model?: string; calls?: N; cost_brl?: N }[]; daily?: { day: string; calls?: N; cost_brl?: N }[]; people?: { profile_name?: string; calls?: N; cost_brl?: N }[]; agents?: { agente?: string; calls?: N; cost_brl?: N }[]; clients?: { cliente?: string; calls?: N; cost_brl?: N }[] };

export const num = (x: N) => { const n = Number(x); return Number.isFinite(n) ? n : 0; };
export const brl = (x: N) => `R$ ${num(x).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const usd = (x: N) => { const n = num(x), casas = n > 0 && n < 0.01 ? 4 : 2; return `US$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}`; };
const mais = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400_000).toISOString().slice(0, 10), dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const PERIODOS = [7, 30, 90] as const;
export const frase = (dias: number) => `só donos · uso e custo da IA · últimos ${dias} dias`;
// GI-1, GI-2, GI-11: os textos dizem o que existe. O extrato mostra o que foi registrado; nenhum aviso é enviado; o
// preço é um por provedor, fixo no sistema.
export const AJUDA = ['Cada pedido registrado entra no extrato: de quem foi, em qual modelo e quanto custou, em real e em dólar. A tela mostra o que está gravado; se nada novo for registrado, o período fica vazio.',
  'Os valores são estimados por um preço fixo de cada provedor (GPT, Claude, Gemini) e pelo dólar de referência do dia do pedido; não substituem as faturas da OpenAI, do Google e da Anthropic.',
  'O teto do mês muda a cor desta tela: âmbar a partir de 80% e vermelho ao chegar a 100%. Nenhum aviso é enviado: é preciso abrir esta tela para ver.'];
export const ESTIMADO = AJUDA[1];

// ---------- as contas ----------
// GI-5: tudo no dia da Bahia que a tela já usa (`hoje`). GI-4: o gráfico tem as N+1 datas que a janela do servidor
// pega. GI-6: antes do dia 5 não há previsão (um dia caro virava o mês inteiro). GI-7: o acumulado do mês só aparece
// quando o período cobre o mês desde o dia 1.
export function contas(d: Extrato, hoje: string) { const dias = d.period_days || 30, teto = Math.max(0, num(d.settings?.monthly_budget_brl)), gastoMes = num(d.month?.cost_brl), gasto = num(d.overview?.cost_brl), pedidos = num(d.overview?.calls);
  const diaDoMes = Number(hoje.slice(8, 10)), diasNoMes = new Date(Date.UTC(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)), 0)).getUTCDate(), cedo = diaDoMes < 5;
  const previsto = gastoMes > 0 && !cedo ? (gastoMes / diaDoMes) * diasNoMes : 0, sugerido = previsto > 0 ? Math.max(50, Math.ceil((previsto * 1.4) / 50) * 50) : 0, usado = teto > 0 ? (gastoMes / teto) * 100 : 0;
  const porDia = new Map((d.daily || []).map((x) => [x.day.slice(0, 10), x])), lista = Array.from({ length: dias + 1 }, (_, i) => { const dia = mais(hoje, i - dias), x = porDia.get(dia); return { dia, valor: num(x?.cost_brl), pedidos: num(x?.calls) }; });
  const soma = lista.reduce((t, x) => t + x.valor, 0), pico = lista.reduce((a, x) => (x.valor > a.valor ? x : a), lista[0]), mes = hoje.slice(0, 7), doMes = lista.filter((x) => x.dia.slice(0, 7) === mes); let corre = 0;
  const acumulado = doMes.length >= diaDoMes && gastoMes > 0 && doMes.length > 1 ? doMes.map((x) => (corre += x.valor)) : null;
  const semPreco = (d.providers || []).filter((p) => num(p.cost_brl) === 0).reduce((t, p) => t + num(p.calls), 0);
  return { dias, teto, gastoMes, gasto, pedidos, pedidosDoMes: num(d.month?.calls), previsto, cedo, sugerido, usado, lista, media: soma / lista.length, pico: pico.valor > 0 ? pico : null, comGasto: lista.filter((x) => x.valor > 0).length, acumulado, pctSemPreco: pedidos > 0 ? Math.round((semPreco / pedidos) * 100) : 0, mesNome: MESES[Number(hoje.slice(5, 7)) - 1] }; }
export type Contas = ReturnType<typeof contas>;
const inteiro = (n: number) => `R$ ${Math.round(n).toLocaleString('pt-BR')}`;

// GI-8: "sem custo" era o pedido em modelo de custo estimado zero (plano gratuito ou modelo sem preço na tabela).
export const numeros = (d: Extrato, C: Contas) => [{ id: 'gasto', rotulo: `Gasto em ${C.dias} dias`, valor: brl(C.gasto), sub: `${usd(d.overview?.cost_usd)}${C.pedidos ? ` · ${brl(C.gasto / C.pedidos)} por pedido` : ''}` },
  { id: 'mes', rotulo: C.previsto ? `${C.mesNome} fecha perto de` : `${C.mesNome} até hoje`, valor: C.previsto ? inteiro(C.previsto) : brl(C.gastoMes), sub: C.previsto ? `até hoje, ${brl(C.gastoMes)}${C.pedidosDoMes ? ` · ${pl(C.pedidosDoMes, 'pedido', 'pedidos')}` : ''}` : C.gastoMes > 0 && C.cedo ? 'cedo para prever o fechamento' : C.pedidosDoMes ? pl(C.pedidosDoMes, 'pedido', 'pedidos') : 'nenhum pedido no mês' },
  { id: 'pedidos', rotulo: `Pedidos em ${C.dias} dias`, valor: C.pedidos.toLocaleString('pt-BR'), sub: C.pedidos ? `${C.pctSemPreco}% em modelo de custo estimado zero` : 'nenhum no período' }];

// GI-2: as linhas de 80% e 100% dizem só o que a tela faz (cor), sem prometer aviso.
export function teto(C: Contas) { const tom = !C.teto ? 'alerta' : C.usado >= 100 ? 'perigo' : C.usado >= 80 ? 'alerta' : 'pronto';
  return { lado: C.teto ? `${brl(C.gastoMes)} de ${brl(C.teto)}` : 'não definido', selo: C.teto ? `${C.usado.toFixed(0)}% usado` : 'Sem teto', tom, texto: C.teto ? `${brl(C.teto)} por mês${C.previsto ? `; ${C.mesNome.toLowerCase()} fecha perto de ${inteiro(C.previsto)}` : ''}` : 'o limite de gasto com IA', pct: Math.min(100, C.usado),
    linhas: [['80%', 'esta tela fica âmbar', C.teto && C.usado >= 80 ? 'passou' : 'ainda não'], ['100%', 'esta tela fica vermelha', C.teto && C.usado >= 100 ? 'estourado' : 'ainda não']] as [string, string, string][], botoes: C.teto ? ['mudar'] : [...(C.sugerido ? ['usar'] : []), 'definir'] }; }

// ---------- a lateral ----------
export function laranja(C: Contas): { rotulo: string; numero: string; frase: string; apoio: string; botoes: string[]; nomes: Record<string, string> } { const par = 'Parâmetros';
  if (!C.teto) return { rotulo: 'falta o teto', numero: '', frase: 'O teto mensal de IA ainda não foi definido', apoio: C.sugerido ? `Com ${inteiro(C.sugerido)} de teto, a tela muda de cor antes de estourar.` : 'Sem teto, a tela não muda de cor em 80% nem em 100%.', botoes: [C.sugerido ? 'usar' : 'definir', 'parametros'], nomes: { usar: `Usar ${inteiro(C.sugerido)}`, definir: 'Definir o teto', parametros: par } };
  if (C.usado >= 80) return { rotulo: C.usado >= 100 ? 'teto estourado' : 'perto do teto', numero: `${C.usado.toFixed(0)}%`, frase: `do teto de ${C.mesNome.toLowerCase()} já foi usado`, apoio: `${brl(C.gastoMes)} de ${brl(C.teto)}${C.previsto ? `; o mês fecha perto de ${inteiro(C.previsto)}` : ''}.`, botoes: ['definir', 'parametros'], nomes: { definir: 'Rever o teto', parametros: par } };
  if (!C.pedidos) return { rotulo: 'sem uso', numero: '', frase: `Nenhum pedido registrado em ${C.dias} dias`, apoio: `O teto de ${brl(C.teto)} segue valendo para o mês.`, botoes: [...(C.dias < 90 ? ['noventa'] : []), 'parametros'], nomes: { noventa: 'Ver 90 dias', parametros: par } };
  return { rotulo: 'dentro do teto', numero: '', frase: C.previsto ? `${C.mesNome} fecha perto de ${inteiro(C.previsto)}` : `${C.mesNome} está em ${brl(C.gastoMes)}`, apoio: `Dentro do teto de ${brl(C.teto)}: ${C.usado.toFixed(0)}% usado até hoje.`, botoes: ['parametros'], nomes: { parametros: 'Ver a conta' } }; }
export function deOlho(d: Extrato, C: Contas) { const l: { forte: string; texto: string }[] = [], g = (d.people || []).map((p) => ({ nome: p.profile_name || 'Não identificado', v: num(p.cost_brl) }));
  if (C.pico && C.gasto > 0 && C.comGasto > 2 && C.pico.valor / C.gasto >= 0.2) l.push({ forte: dm(C.pico.dia), texto: `${Math.round((C.pico.valor / C.gasto) * 100)}% do gasto, ${pl(C.pico.pedidos, 'pedido', 'pedidos')}` });
  if (g.length > 1) { const outras = g.slice(1).reduce((t, x) => t + x.v, 0) / (g.length - 1); if (outras > 0 && g[0].v / outras >= 2) l.push({ forte: g[0].nome.split(' ')[0], texto: `${(g[0].v / outras).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}× a média das outras pessoas` }); }
  return l; }

// ---------- com quem e em quê ----------
const PROVEDOR: Record<string, string> = { gpt: 'GPT', gemini: 'Gemini', claude: 'Claude' }, CORTE = { pessoa: 8, cliente: 12, agente: 12, modelo: 0 };
export type Recorte = keyof typeof CORTE;
// GI-9: pessoa, cliente, agente e modelo são quatro recortes à escolha (os modelos não somem quando há agente), e a
// nota diz quanto do total a lista cobre. GI-10: "os 6 maiores", sem inventar o total quando o servidor cortou a lista.
export function recorte(d: Extrato, qual: Recorte, C: Contas) { const bruto = qual === 'pessoa' ? (d.people || []).map((p) => ({ nome: p.profile_name || 'Não identificado', sub: '', x: p })) : qual === 'cliente' ? (d.clients || []).map((p) => ({ nome: p.cliente || '', sub: '', x: p })) : qual === 'agente' ? (d.agents || []).map((p) => ({ nome: p.agente || '', sub: '', x: p })) : (d.providers || []).map((p) => ({ nome: PROVEDOR[p.provider || ''] || p.provider || 'Provedor não identificado', sub: p.model || 'modelo não identificado', x: p }));
  const maior = Math.max(0, ...bruto.map((b) => num(b.x.cost_brl))), soma = bruto.reduce((t, b) => t + num(b.x.cost_brl), 0), cortada = CORTE[qual] > 0 && bruto.length >= CORTE[qual], falta = C.gasto - soma;
  return { linhas: bruto.slice(0, 6).map((b, i) => ({ chave: `${b.nome}:${b.sub}:${i}`, nome: qual === 'pessoa' && b.nome !== 'Não identificado' ? b.nome.split(' ')[0] : b.nome, sub: [b.sub, pl(num(b.x.calls), 'pedido', 'pedidos')].filter(Boolean).join(' · '), valor: brl(b.x.cost_brl), pct: maior > 0 ? Math.max(2, Math.round((num(b.x.cost_brl) / maior) * 100)) : 2 })),
    vazio: bruto.length ? '' : qual === 'pessoa' ? 'Sem pessoas identificadas no período.' : qual === 'cliente' ? 'Nenhum pedido do período tem cliente registrado.' : qual === 'agente' ? 'Nenhum pedido do período tem agente registrado.' : 'Sem modelos usados no período.',
    nota: [bruto.length > 6 ? `os 6 maiores${cortada ? '' : ` de ${bruto.length}`}` : '', !cortada && bruto.length > 0 && falta > 0.005 && qual !== 'modelo' && qual !== 'pessoa' ? `${brl(falta)} do período não ${qual === 'cliente' ? 'tem cliente' : 'tem agente'} registrado` : ''].filter(Boolean).join(' · ') }; }
export const RECORTES: [Recorte, string][] = [['pessoa', 'Pessoa'], ['cliente', 'Cliente'], ['agente', 'Agente'], ['modelo', 'Modelo']];
export const porDia = (C: Contas) => ({ topo: Math.max(...C.lista.map((x) => x.valor), 0.0001), media: `média ${brl(C.media)}`, datas: [0, 1, 2, 3, 4].map((i) => dm(C.lista[Math.round((i * (C.lista.length - 1)) / 4)].dia)), pico: C.pico ? `o dia mais caro: ${dm(C.pico.dia)}, ${brl(C.pico.valor)}` : '', descricao: `Gasto por dia de ${dm(C.lista[0].dia)} a ${dm(C.lista[C.lista.length - 1].dia)}${C.pico ? `; o dia mais caro foi ${dm(C.pico.dia)}, com ${brl(C.pico.valor)}` : ''}` });
export const SEM_PEDIDOS = 'Sem pedidos registrados no período. Quem pediu, em qual modelo e o gasto de cada dia aparecem aqui quando houver uso gravado.';

// ---------- os parâmetros ----------
export type Form = { teto: string; dolar: string; gemini: 'free' | 'paid' };
export const formDe = (s: Ajustes | undefined): Form => ({ teto: String(Math.max(0, num(s?.monthly_budget_brl))), dolar: String(num(s?.brl_per_usd) || 5.5), gemini: s?.gemini_billing === 'paid' ? 'paid' : 'free' });
// GI-12: o texto diz que dólar e plano valem só para os pedidos novos.
export const aberturaDosParametros = (f: Form) => `O teto muda a cor desta tela a partir de 80% e em 100%. O Gemini está ${f.gemini === 'paid' ? 'na API paga: o custo entra na conta' : 'no plano gratuito: custo estimado em R$ 0,00'}. Dólar e plano do Gemini valem só para os pedidos novos; o que já foi gravado não é recalculado.`;
const lido = (t: string) => (t.trim() === '' ? NaN : Number(t.trim().replace(',', '.')));
// GI-13: valor vazio ou inválido é recusado na tela (antes o teto vazio apagava o teto e o dólar vazio virava 5,5, calados).
export function problemaDoForm(f: Form): string { const t = lido(f.teto), d = lido(f.dolar);
  return !Number.isFinite(t) || t < 0 ? 'Escreva o teto mensal em reais. Para ficar sem teto, escreva 0.' : !Number.isFinite(d) || d < 0.01 ? 'Escreva o dólar de referência: quantos reais vale US$ 1.' : ''; }
export const corpoDoForm = (f: Form, dias: number) => ({ days: dias, monthly_budget_brl: lido(f.teto), brl_per_usd: lido(f.dolar), gemini_billing: f.gemini });
export const tiraOTeto = (f: Form, s: Ajustes | undefined) => lido(f.teto) === 0 && num(s?.monthly_budget_brl) > 0;
export const perguntaDeTirarOTeto = (s: Ajustes | undefined) => ({ titulo: 'Ficar sem teto?', texto: `O teto de ${brl(s?.monthly_budget_brl)} por mês deixa de valer e a tela para de mudar de cor em 80% e em 100%.`, confirmar: 'Ficar sem teto', perigo: true });
// GI-15: "Usar R$ x" manda só o teto; dólar e Gemini ficam como estão no servidor.
export const corpoDeUsar = (C: Contas) => ({ days: C.dias, monthly_budget_brl: C.sugerido });
export const avisoDeUsar = (C: Contas) => `Teto mensal definido em ${brl(C.sugerido)}.`;
