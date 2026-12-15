type D = { status: string; origem?: string; nome?: string; formato?: string; prazo_iso?: string; veiculacao_iso?: string; conclusao_iso?: string; tem_briefing?: boolean | null; clientes?: string[]; id?: string };
export function criarPainel(finalizado: (status: string) => boolean): {
  atividadeDoDiaConcluida(d: D): boolean;
  dataDoCartaoDia(d: D): string;
  grupoDoDiaPorStatus(status: string): number;
  pv2Tom(status: string): string;
  pv2Etapas(d: D): { nome: string; feita: boolean; daVez: boolean }[];
  pv2Titulo(d: D): string;
  d3pQuando(d: D, data: string): { texto: string; tom: string; dica?: string };
  pv2HoraCurta(h: string): string;
  PV2_FASES: [string, string][];
  pv2FaseDaPeca(d: D): number;
  pv2OrdenarPorFase<T extends D>(lista: T[], hoje: string): T[];
  PV2_GRUPOS_RECORTES: [string, string][];
  pv2GruposJanela(recorte: string, hoje: string, de?: string, ate?: string): [string, string] | null;
  pv2GruposNaData(item: D, filtro: { campo: string; recorte: string; de?: string; ate?: string }, hoje: string): boolean;
  pv2GruposRotuloData(f: { campo: string; recorte: string; de?: string; ate?: string }): string;
  preparar(hoje: string, modo?: string, horas?: Record<string, string> | null): void;
};
