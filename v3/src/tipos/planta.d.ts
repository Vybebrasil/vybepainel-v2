// mundo/planta.mjs é um módulo puro do sistema atual (as zonas do prédio); o v3 importa direto.
declare module '*/mundo/planta.mjs' {
  export const ZONAS_DO_PREDIO: Record<string, { andar: string; nome: string; dono?: string }>;
  export const PLANTA: { resumo?: string; cor?: string; id: string; nivel: number; nome?: string; setores?: { id: string; nome: string; agente?: string; funcao?: string; estado?: string; papel?: string; skills?: string[] }[] }[];
  export const SALAS_DO_TIME: string;
  export const nomeDoNivel: (a: { id: string; nivel: number }, curto?: boolean) => string;
}

// O motor 3D do Centro e do Prédio (three.js): o v3 monta o mesmo motor do sistema atual num canvas.
declare module '*/mundo/mundo-3d.mjs' {
  export const pecaDaClasse: (classe: string, tipo?: string) => { nome?: string } | null;
  export const retratoDoMovel: (classe: string, lado?: number) => Promise<string>;
  export const abrirQuarto: (canvas: HTMLCanvasElement, opcoes: { quarto: object; vitrine?: boolean }) => unknown;
  export const abrirAndar: (canvas: HTMLCanvasElement, opcoes: object) => unknown;
  export const iniciarMundo: (canvas: HTMLCanvasElement, opcoes?: { reduzirMovimento?: boolean; quantos?: number }) => Promise<unknown>;
}

// As medidas de cada móvel no chão (o mesmo arquivo do motor do andar e do quarto).
declare module '*/mundo/sala.mjs' {
  export const pegada: (classe: string, dir: number) => { w: number; h: number };
  export const porItem: (itens: unknown[], classe: string, x: number, y: number, dir: number, o?: { parede?: boolean }) => unknown[];
}
