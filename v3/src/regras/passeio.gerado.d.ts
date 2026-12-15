export type PassoAtual = { id?: string; alvo: string | string[] | null; lado?: 'direita' | 'esquerda' | 'baixo' | 'cima'; titulo: string; texto: string; variantes?: { se: string; titulo: string; texto: string }[] };
export const PASSOS_DO_PASSEIO: PassoAtual[];
