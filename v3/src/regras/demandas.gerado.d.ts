type D = { status: string; prazo_iso?: string; responsavel_ids?: string[]; responsavel_id?: string };
export const CARTEIRAS_CLIENTES: Record<string, string[]>;
export function normalizarCliente(nome: string): string;
export function criarDemandas(): {
  carteiraDoCliente(nome: string): string;
  pertenceVisaoDemanda(d: D, visao?: string): boolean;
  demandaAtrasada(d: D): boolean;
  pv2dUrgencia(d: D, hoje: string): number;
  DEMANDA_CONCLUIDA: string[];
  VISOES_DEMANDAS: Record<string, string>;
  preparar(hoje: string, eu: { id: string; nome?: string } | null, cadastro: { nome: string; responsavel?: string }[]): void;
};
