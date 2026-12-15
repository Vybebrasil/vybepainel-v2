// Gráfico em linha que se desenha (pedido do Paulo: gráficos em linha), com um ponto de luz que percorre a curva e
// para no último valor. Desenha no tamanho real da caixa (medida uma vez e a cada mudança de tamanho, nunca em laço):
// a letra não estica nem encolhe. Curva suave por Catmull-Rom; sem biblioteca de gráfico.
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import './pecas.css';

export type PontoLinha = { rotulo: string; total: number };

function curva(p: [number, number][]): string {
  if (p.length < 2) return '';
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)], t = 0.18;
    // O controle não passa da base nem do topo: a curva não mergulha abaixo de zero entre dois dias vazios.
    const y1 = Math.min(Math.max(b[1] + (c[1] - a[1]) * t, Math.min(b[1], c[1])), Math.max(b[1], c[1]));
    const y2 = Math.min(Math.max(c[1] - (e[1] - b[1]) * t, Math.min(b[1], c[1])), Math.max(b[1], c[1]));
    d += ` C${(b[0] + (c[0] - a[0]) * t).toFixed(1)},${y1.toFixed(1)} ${(c[0] - (e[0] - b[0]) * t).toFixed(1)},${y2.toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`;
  }
  return d;
}

export function LinhaViva({ pontos, descricao }: { pontos: PontoLinha[]; descricao: string }) {
  const id = useId().replace(/:/g, ''), parado = useReducedMotion();
  const caixa = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState<{ L: number; A: number } | null>(null);
  useEffect(() => {
    const el = caixa.current; if (!el) return;
    const medir = () => { const L = Math.round(el.clientWidth), A = Math.round(el.clientHeight); if (L > 0 && A > 0) setTam((t) => (t && t.L === L && t.A === A ? t : { L, A })); };
    medir(); const ro = new ResizeObserver(medir); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const g = useMemo(() => {
    if (!tam) return null;
    const { L, A } = tam, mx = 16, topo = 30, base = A - 34;
    const max = Math.max(1, ...pontos.map((p) => p.total));
    const xy = pontos.map((p, i): [number, number] => [mx + (i * (L - 2 * mx)) / Math.max(1, pontos.length - 1), base - (p.total / max) * (base - topo)]);
    const linha = curva(xy);
    // Em caixa estreita os rótulos do eixo saltam (um sim, um não), em vez de encavalar.
    const passo = Math.max(1, Math.ceil(30 / ((L - 2 * mx) / Math.max(1, pontos.length - 1))));
    return { L, A, mx, topo, base, xy, linha, passo, area: linha ? `${linha} L${xy[xy.length - 1][0]},${base} L${xy[0][0]},${base} Z` : '' };
  }, [pontos, tam]);
  const tempo = parado ? 0 : 1.5;
  return (
    <div className="v3-linha-caixa" ref={caixa}>
      {g && g.linha && (
        <svg className="v3-linha" viewBox={`0 0 ${g.L} ${g.A}`} role="img" aria-label={descricao}>
          <defs>
            <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--d3-acao-claro)" stopOpacity=".36" /><stop offset="1" stopColor="var(--d3-acao-claro)" stopOpacity="0" /></linearGradient>
            <linearGradient id={`l${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="var(--d3-acao-claro)" stopOpacity=".55" /><stop offset="1" stopColor="var(--d3-fume-texto)" /></linearGradient>
          </defs>
          {[0, 1, 2].map((i) => <line key={i} x1={g.mx} x2={g.L - g.mx} y1={g.topo + (i * (g.base - g.topo)) / 2} y2={g.topo + (i * (g.base - g.topo)) / 2} stroke="var(--d3-fume-veu)" strokeWidth="1" />)}
          <motion.path d={g.area} fill={`url(#a${id})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: tempo * 0.55 }} />
          <motion.path d={g.linha} fill="none" stroke={`url(#l${id})`} strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: tempo, ease: [0.32, 0.72, 0, 1] }} />
          {/* O ponto de luz anda pela mesma curva (offset-path) e fica no último valor. */}
          <motion.circle r="4.5" fill="var(--d3-fume-texto)" className="luz" style={{ offsetPath: `path("${g.linha}")`, offsetRotate: '0deg' }}
            initial={{ offsetDistance: '0%', opacity: 0 }} animate={{ offsetDistance: '100%', opacity: 1 }} transition={{ offsetDistance: { duration: tempo, ease: [0.32, 0.72, 0, 1] }, opacity: { duration: 0.2 } }} />
          {g.xy.map(([x, y], i) => (
            <motion.g key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: parado ? 0 : 0.25 + (i / g.xy.length) * tempo * 0.8, duration: 0.3 }}>
              {pontos[i].total > 0 && <text className="valor" x={x} y={y - 11}>{pontos[i].total}</text>}
              {i % g.passo === 0 && <text className="eixo" x={x} y={g.A - 10}>{pontos[i].rotulo}</text>}
            </motion.g>
          ))}
        </svg>
      )}
    </div>
  );
}
