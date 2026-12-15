// Uma linha pequena, sem eixos: as abertas por semana (no número "Em negociação") e o histórico de carga de um cargo
// (com a capacidade tracejada). O traçado vem de regras/series.ts.
import { tracado } from '../../regras/series.ts';

export function MiniLinha({ valores, teto = 0, descricao, altura = 28 }: { valores: number[]; teto?: number; descricao: string; altura?: number }) {
  const t = tracado(valores, 100, altura, teto);
  return (<svg className="v3-ml" viewBox={`0 0 100 ${altura}`} preserveAspectRatio="none" role="img" aria-label={descricao} style={{ height: altura }}>
    {t.yDoTeto != null && <line x1="0" x2="100" y1={t.yDoTeto} y2={t.yDoTeto} className="v3-ml-teto" vectorEffect="non-scaling-stroke" />}
    <polyline points={t.pontos} fill="none" vectorEffect="non-scaling-stroke" /></svg>);
}
