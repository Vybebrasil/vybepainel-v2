export type Objetivo = 'atracao' | 'educacao' | 'conversao';
export type Conta = { total: number; atracao: number; educacao: number; conversao: number; sem: number; falta: Objetivo[]; frase: string };
export type Etapa = 'aprovar_interno' | 'alteracao_interna' | 'aprovado_interno' | 'alteracao_cliente' | 'aprovado_cliente';
export const VybeEquilibrio: {
  OBJETIVOS: Objetivo[]; ROTULO: Record<Objetivo, string>; COR: Record<Objetivo, string>; ETAPAS: [Etapa, string][]; ROTULO_ETAPA: Record<Etapa, string>;
  objetivoValido(v: unknown): Objetivo | null; dataDaPeca(p: object): string; clientesDe(p: object): string[];
  equilibrioDoMes(pecas: object[], o: { mes: string; clientes?: string[] | null }): { mes: string; clientes: (Conta & { cliente: string })[]; geral: Conta };
  etapaDeAprovacao(status: string, resposta?: string | null): Etapa | null;
  mesAnterior(mes: string): string; faltando(c: Partial<Conta>): Objetivo[]; frase(c: Conta): string; resumoCurto(c: Partial<Conta>): { texto: string; tom: 'falta' | 'ok' | 'neutro' };
};
