type P = import('./fila.ts').Peca;
export const SPOTLIGHT_POR_BLOCO: number;
export const SPOTLIGHT_POR_ATALHO: number;
export function spotlightNormalizar(texto: string): string;
export function spotlightResultados(consulta: string, o: { itens: P[]; pessoas: { id: string; name: string }[]; hojeIso: string; escopo?: { tipo: 'cliente' | 'pessoa'; valor: string } | null; aba?: string; concluida?: (d: P) => boolean }):
  { clientes: { nome: string; ativas: number; total: number }[]; pessoas: { id: string; nome: string; ativas: number }[]; andamento: P[]; encerradas: P[] };
