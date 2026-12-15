// AS SÉRIES DO COMERCIAL (GET /api/painel?area=series&para=comercial; inventário v3/inventario/comercial.md §2.7): as
// oportunidades abertas por semana (mini linha do número "Em negociação") e o histórico de carga de um cargo (em
// "Capacidade do time"). Só leitura; sem dois pontos não há desenho.
export type Ponto = { dia: string; valor: number | null; mes?: string };
export type Series = { abertas?: { pontos?: Ponto[] }; carga?: Record<string, { pontos?: Ponto[]; meses?: Ponto[] }> };

const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const validos = (p?: Ponto[]) => (p || []).filter((x): x is Ponto & { valor: number } => x.valor != null && Number.isFinite(Number(x.valor)));
// Um ponto por semana, contando de trás para a frente a partir do último dia; os 8 mais recentes.
export function abertasPorSemana(s?: Series | null): number[] | null {
  const p = validos(s?.abertas?.pontos), l = p.filter((_, i) => i === p.length - 1 || (p.length - 1 - i) % 7 === 0).slice(-8).map((x) => Number(x.valor));
  return l.length >= 2 ? l : null;
}
// Os últimos 12 meses (com 2 meses ou mais de história) ou os últimos 30 dias.
export function historicoDeCarga(s: Series | null | undefined, cargo: string, capacidade: number): { valores: number[]; capacidade: number; legenda: string } | null {
  const c = s?.carga?.[cargo], meses = validos(c?.meses), porMes = meses.length >= 2, l = porMes ? meses.slice(-12) : validos(c?.pontos).slice(-30); if (l.length < 2) return null;
  const rot = (x: Ponto) => (porMes ? `${MES3[Number(x.dia.slice(5, 7)) - 1]}/${x.dia.slice(2, 4)}` : `${x.dia.slice(8, 10)}/${x.dia.slice(5, 7)}`);
  return { valores: l.map((x) => Number(x.valor)), capacidade, legenda: `${rot(l[0])} · ${porMes ? 'por mês' : 'dia a dia'}${capacidade > 0 ? ' · tracejado = capacidade' : ''} · ${rot(l[l.length - 1])}` };
}
// Os pontos de uma polilinha num quadro w × h (o teto cobre a linha tracejada, quando há).
export function tracado(valores: number[], w: number, h: number, teto = 0): { pontos: string; yDoTeto: number | null } {
  const max = Math.max(1, teto, ...valores), y = (v: number) => Math.round((h - 2 - (v / max) * (h - 4)) * 10) / 10, x = (i: number) => Math.round((valores.length > 1 ? (i / (valores.length - 1)) * w : 0) * 10) / 10;
  return { pontos: valores.map((v, i) => `${x(i)},${y(v)}`).join(' '), yDoTeto: teto > 0 ? y(teto) : null };
}
