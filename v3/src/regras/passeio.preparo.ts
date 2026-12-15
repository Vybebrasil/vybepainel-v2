// Os roteiros de cada tela moram em vybe-mundo-tutorial-roteiros.js, que só chama VybeTutorial.registrarTelas(lista).
// Este preparo deixa um receptor no lugar antes de o arquivo ser importado: os textos são os do sistema atual.
import type { PassoAtual } from './passeio.gerado.js';
export type TelaDoRoteiro = { id: string; nome: string; resumo?: string; se?: string; passos: PassoAtual[] };
export const TELAS_DO_SISTEMA_ATUAL: TelaDoRoteiro[] = [];
const g = globalThis as unknown as { VybeTutorial?: { registrarTelas: (l: TelaDoRoteiro[]) => void }; window?: unknown };
if (!g.VybeTutorial) g.VybeTutorial = { registrarTelas: (l) => { TELAS_DO_SISTEMA_ATUAL.push(...l); } };
