// O risco operacional de cada peça, como a tela atual põe antes das contas (applyOperationalRisk, vybe-risco.js) e como
// o servidor faz nas séries (aplicarRisco, server/series-historicas.js): a regra é a do sistema atual (risco.gerado.js),
// e o tempo na etapa vem da hora da troca de status da própria peça.
import { criarRisco } from './risco.gerado.js';

const motor = criarRisco();
export function comRisco<T extends { id: string; status: string; status_updated_at?: string }>(pecas: T[], hoje: string): (T & { operational_risk?: { level: string } })[] {
  const eventos: Record<string, { status: string; tsMs: number }[]> = {};
  for (const d of pecas) {
    const ts = d.status_updated_at ? Date.parse(`${String(d.status_updated_at).slice(0, 16)}:00-03:00`) : NaN;
    if (Number.isFinite(ts)) eventos[d.id] = [{ status: d.status, tsMs: ts }];
  }
  motor.preparar(hoje, eventos);
  return pecas.map((d) => { try { return { ...d, operational_risk: motor.calcular(d) }; } catch { return d; } });
}
