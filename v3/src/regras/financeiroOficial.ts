// AS CONTAS OFICIAIS DE FINANÇAS moram em shared/financeiro-extrato.js e shared/financeiro-analises.js, os mesmos
// arquivos puros que o servidor e o sistema atual usam: nada é reescrito aqui. No navegador eles se registram em
// globalThis (o de análises lê o de extrato, por isso a ordem dos imports); no Node (testes) são CommonJS e chegam
// pelo `default`.
// @ts-ignore: módulo puro do sistema atual, sem tipos
import * as extrato from '../../../shared/financeiro-extrato.js';
// @ts-ignore: módulo puro do sistema atual, sem tipos
import * as analises from '../../../shared/financeiro-analises.js';

export type Categoria = { id: string; nome: string; tipo: string; grupo: string };
export type Pedaco = { id: string; data: string; valor: number; categoria: string; cliente_id?: string; cliente_nome?: string; quem?: string; conferido?: boolean; parte?: number };
export type ResumoDoMes = { mes: string; lancamentos: number; entradas: number; saidas: number; cartao_e_transferencias: number; resultado: number; saldo_final: number | null; categorias: { categoria: string; nome: string; grupo: string; tipo: string; total: number; quantidade: number }[] };
export type Extrato = { CATEGORIAS: Categoria[]; FORMAS_LANCAMENTO: { id: string; nome: string }[]; formaDe: (t: object) => string; contraparte: (historico: string) => string; textoDoExtrato: (bytes: ArrayBuffer | Uint8Array, nome?: string) => Promise<string>; pedacos: (t: object) => Pedaco[]; resumo: (lista: object[], o: { mes: string }) => ResumoDoMes; somarMeses: (mes: string, n: number) => string;
  projetar: (base: object, o: object, n: number) => { primeiro_mes_negativo?: string | null }; analisarFixos: (fixos: object[], lista: object[], mes: string, itens: object[]) => { fixos: { id: string; nome: string; valor: number; achado: unknown; vence: string }[] } ; candidatosDaProposta: (p: object, lista: object[], juntadas?: Set<string>) => object[] };
export type ItemPrevisto = { lado: 'entra' | 'sai'; tipo: 'cliente' | 'salario' | 'assinatura' | 'fixo'; id: string; nome: string; valor: number; data: string; det?: string; atrasado?: boolean };
export type GrupoDoHoje = { chave: string; nome: string; valor: number; n: number; cliente_id?: string; ir?: { fx?: string; valor?: string; aba?: string; chip?: string } };
export type LadoDoHoje = { ja: number; n: number; vai: number; total: number; itens: ItemPrevisto[]; grupos: GrupoDoHoje[] };
export type HojeDoMes = { mes: string; hoje: string; corrente: boolean; futuro: boolean; entradas: LadoDoHoje; saidas: LadoDoHoje;
  conta: { saldo: number | null; saldo_data: string; fecha: number | null; resultado: number; vira_negativo: { data: string; ja: boolean } | null; projecao_negativo: string | null };
  previsao: { ativos: number; com_contrato: number; incompleta: boolean; media_entra: number | null; entra_difere: boolean };
  dias: { data: string; entra: number; sai: number; itens: ItemPrevisto[] }[]; atrasados: { n: number } };
export type LinhaDoOrcamento = { grupo: string; orcado: number; real: number; desvio: number; desvio_pct: number | null; estourou: boolean; sem_orcamento: boolean };
export type OrcadoReal = { mes: string; tem_orcamento: boolean; linhas: LinhaDoOrcamento[]; orcado: number; real: number; desvio: number; estourados: LinhaDoOrcamento[] };
export type ResumoContabil = { mes: string; saldo_inicial: number | null; saldo_final: number | null; entradas: number; saidas: number; cartao_e_transferencias: number; resultado_caixa: number; competencia?: { total_resultado: number }; lancamentos: number; categorias: { categoria: string; nome: string; total: number; quantidade?: number }[] };
export type Analises = { hojeDoMes: (d: object, o: { mes: string; dias: number }) => HojeDoMes; orcadoReal: (guardado: object, lista: object[], mes: string) => OrcadoReal; GRUPOS_ORCAMENTO: string[]; projecao3: (p: object) => unknown; resumoContabil: (p: { lista: object[]; mes: string; itensCartao: object[] }) => ResumoContabil };

type Glob = { VybeFinanceiroExtrato?: Extrato; VybeFinancasAnalises?: Analises };
const de = <T,>(m: unknown, chave: keyof Glob, prova: string): T => { const d = (m as { default?: Record<string, unknown> }).default; return (d && typeof d[prova] === 'function' ? d : (globalThis as unknown as Glob)[chave]) as T; };
export const X: Extrato = de<Extrato>(extrato, 'VybeFinanceiroExtrato', 'resumo');
export const A: Analises = de<Analises>(analises, 'VybeFinancasAnalises', 'hojeDoMes');
