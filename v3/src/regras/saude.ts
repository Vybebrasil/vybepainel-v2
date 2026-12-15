// A nota de saúde de cada cliente (0 a 100). A conta mora em vybe-carteira-saude.js, o mesmo arquivo puro que o sistema
// atual usa: nada é reescrito aqui. Este arquivo só entrega a nota no formato que as telas leem (o `dados()` e o
// `resumo()` de vybe-mundo-carteira.js:1543-1562).
import { VybeDono } from './dono.ts';
import type { Peca } from './fila.ts';
import { comRisco } from './risco.ts';
import '../../../vybe-carteira-saude.js';

export type Motivo = { texto: string; pontos: number; tom: 'ruim' | 'bom' };
export type DaConta = { id: string; nome: string; score: number; risco: 'alto' | 'medio' | 'baixo'; motivos: Motivo[]; heads: string[]; carteira?: string; numeros?: { atrasadas?: number; furos?: number } };
export type Conta = { clientes: DaConta[]; resumo: { total?: number; media?: number | null; alto?: number; medio?: number; baixo?: number }; fonte?: { sinais?: string } };
export type MesGuardado = { mes: string; media: number; alto?: number; clientes?: number; agora?: boolean };
export type ContaDoHead = { head: string; semHead: boolean; contas: number; media: number; risco: string; alto: number; receita: number | null; semValor: number; clientes: { id: string; nome: string; score: number; risco: string }[] };
export type LinhaDeContrato = { id: string; nome: string; temContrato?: boolean; valor?: number | null; valorDoCadastro?: boolean; inicio?: string | null; renovacao?: string | null; status?: string | null; observacao?: string | null; emBreve?: boolean; vencida?: boolean;
  diasRestantes?: number | null; entrada?: string | null; fonteEntrada?: string | null; mesesLtv?: number | null; receitaLtv?: number | null };
export type QuadroDeContratos = { periodo?: { rotulo: string; inicio?: string; fim?: string }; linhas: LinhaDeContrato[]; emBreve: LinhaDeContrato[]; vencidas: LinhaDeContrato[]; semContrato: number; receita: number; ticketMedio: number | null; ltvMedio: number | null; novos: { id: string; nome: string }[] };
export type Saida = { id: string; nome: string; entrada?: string | null; saida: string; saidaFonte?: string | null; tipo?: string | null; motivo?: string | null; detalhe?: string | null; registroId?: string | null; motivoLivre?: string | null; classificado?: boolean; receita?: number | null; meses?: number | null };
export type QuadroDeChurn = { periodo: { rotulo: string; inicio: string; fim: string }; saidas: number; ativosNoInicio: number; taxa: number | null; receitaPerdida: number; semReceita: number; tempoMedioMeses: number | null; semClassificar: number;
  lista: Saida[]; todas: Saida[]; porMotivo: { motivo: string; rotulo: string; vezes: number }[]; variacao?: { taxa?: { delta: number; direcao: string } | null } };
export type MesDaSerie = { mes: string; rotulo: string; agora?: boolean; ativos: number; novos: number; saidas: number; ltvMedio: number | null; receita: number; ticketMedio: number | null };
type Motor = { calcular: (o: { demandas: object[]; clientes: object[]; sinais: unknown; clima: unknown; hoje: string }) => Conta;
  historicoSaude: (o: { meses: MesGuardado[]; atual: Conta['resumo']; hoje: string }) => { serie: MesGuardado[]; anterior: MesGuardado | null; variacao: { media: { delta: number; direcao: string } | null } };
  contasPorHead: (o: { clientes: DaConta[]; base: unknown; contratos: unknown }) => ContaDoHead[];
  contratos: (o: { clientes: unknown; contratos: unknown; hoje: string; tipo: string; mes: string }) => QuadroDeContratos;
  serieMensal: (o: { clientes: unknown; contratos: unknown; hoje: string; meses?: number }) => { meses: MesDaSerie[]; semEntrada: number };
  churn: (o: { clientes: unknown; registros: unknown; contratos: unknown; tipo: string; mes: string }) => QuadroDeChurn;
  cohort: (o: { clientes: unknown; hoje: string; meses?: number }) => { colunas: number[]; linhas: { mes: string; rotulo: string; entraram: number; colunas: { mes: number; ficaram: number | null; pct: number | null }[] }[]; semEntrada: number };
  MOTIVOS_CHURN: Record<string, string>; TIPOS_CHURN: Record<string, string>;
  REGRAS: Record<string, number>; DIAS_MES: number };
const Saude = (globalThis as unknown as { VybeCarteiraSaude: Motor }).VybeCarteiraSaude;

export const LIMITE_PRECISA = 52;
export type Nota = { cliente: string; clienteId: string; score: number; risco: 'alto' | 'medio' | 'baixo'; precisa: boolean; vencidas: number; motivos: string[]; head: string; perdas?: { texto: string; pontos: number }[] };
export type Resumo = { media: number | null; total: number; limite: number; precisam: number; vencidas: number; causa: string; deAtraso: boolean; clientesDaCausa: number; semEla: number | null; tira: number; tiraIgual: boolean };
export type Carteira = { sinais?: unknown; clima?: { disponivel?: boolean } | null } | null | undefined;

const CAUSAS: [RegExp, string][] = [[/veiculação vencida/, 'atraso de veiculação'], [/prazo interno vencido/, 'prazo interno vencido'], [/risco de furo/, 'risco de furo'], [/altera/, 'peça voltando para alteração'],
  [/aprova/, 'aprovação parada'], [/sem conteúdo|posts nesta semana/, 'calendário abaixo da meta'], [/entregas no prazo/, 'entrega fora do prazo'], [/contrato/, 'fim de contrato'],
  [/pagamento/, 'pagamento em atraso'], [/NPS/, 'NPS baixo'], [/reunião/, 'falta de reunião'], [/^grupo:/, 'clima do grupo']];
export const causaDe = (m: Motivo) => (CAUSAS.find(([re]) => re.test(m.texto)) || [null, 'outros sinais'])[1] as string;
export const ruins = (c: DaConta) => c.motivos.filter((m) => m.tom === 'ruim');
export const precisaDeVoce = (c: DaConta) => c.risco === 'alto' || c.score < LIMITE_PRECISA;

// A conta inteira (o que VybeCarteiraSaude.calcular devolve), para a tela Saúde da carteira; null se não deu para calcular.
export function contaDaSaude(pecas: Peca[], cadastro: object[], carteira: Carteira, hoje: string): Conta | null {
  if (!Saude || !VybeDono) return null;
  try { return Saude.calcular({ demandas: comRisco(pecas, hoje).map((d) => ({ ...d, responsavel: d.responsaveis.join(', ') })), clientes: cadastro, sinais: carteira?.sinais || null, clima: carteira?.clima?.disponivel ? carteira.clima : null, hoje }); }
  catch (e) { console.warn('Não deu para calcular a saúde.', e); return null; }
}
export const motorDaSaude = () => Saude;
// As notas e o resumo da carteira. `conteudos` = as peças e os pedidos juntos, como na Saúde da carteira (unifiedOperationalItems); `cadastro` = os clientes do GET; `hoje` em ISO.
export function saudeDaCarteira(conteudos: Peca[], cadastro: object[], carteira: Carteira, hoje: string): { notas: Nota[]; resumo: Resumo | null } {
  if (!Saude || !VybeDono || !conteudos.length) return { notas: [], resumo: null };
  let r: ReturnType<Motor['calcular']>;
  try { r = Saude.calcular({ demandas: comRisco(conteudos, hoje).map((d) => ({ ...d, responsavel: d.responsaveis.join(', ') })), clientes: cadastro, sinais: carteira?.sinais || null, clima: carteira?.clima?.disponivel ? carteira.clima : null, hoje }); }
  catch (e) { console.warn('Não deu para calcular a saúde.', e); return { notas: [], resumo: null }; }
  const notas = r.clientes.map((c) => ({ cliente: c.nome, clienteId: c.id, score: c.score, risco: c.risco, precisa: precisaDeVoce(c), vencidas: c.numeros?.atrasadas || 0, motivos: ruins(c).map((m) => m.texto), head: c.heads.join(', '), perdas: ruins(c).map((m) => ({ texto: m.texto, pontos: m.pontos })) }));
  if (!r.clientes.length) return { notas, resumo: null };
  const soma = new Map<string, { pontos: number; clientes: Set<DaConta> }>();
  for (const c of r.clientes) for (const m of ruins(c)) { const k = causaDe(m), x = soma.get(k) || { pontos: 0, clientes: new Set<DaConta>() }; x.pontos -= m.pontos; x.clientes.add(c); soma.set(k, x); }
  const [causa, x] = [...soma.entries()].sort((a, b) => b[1].pontos - a[1].pontos)[0] || [];
  const daCausa = (c: DaConta) => ruins(c).filter((m) => causaDe(m) === causa).reduce((s, m) => s - m.pontos, 0);
  const porCliente = causa && x ? [...x.clientes].map(daCausa) : [];
  return { notas, resumo: { media: r.resumo.media ?? null, total: r.clientes.length, limite: LIMITE_PRECISA, precisam: r.clientes.filter(precisaDeVoce).length, vencidas: r.clientes.reduce((t, c) => t + (c.numeros?.atrasadas || 0), 0),
    causa: causa || '', deAtraso: causa === 'atraso de veiculação' || causa === 'prazo interno vencido', clientesDaCausa: x ? x.clientes.size : 0,
    semEla: causa ? Math.round(r.clientes.reduce((t, c) => t + Math.min(100, c.score + daCausa(c)), 0) / r.clientes.length) : null,
    tira: porCliente.length ? Math.max(...porCliente) : 0, tiraIgual: porCliente.length > 0 && porCliente.every((p) => p === porCliente[0]) } };
}
