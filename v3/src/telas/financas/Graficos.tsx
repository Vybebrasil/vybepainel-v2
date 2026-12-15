// Os desenhos da Análise (e da Projeção): barras lado a lado ou empilhadas, cascata, mapa de calor e barras deitadas.
// Tudo em SVG ou grade, sem biblioteca. A legenda das barras liga e desliga cada série; o valor exato aparece ao
// parar o mouse (title) e vai inteiro na descrição para leitor de tela.
import { useState } from 'react';
import { rs } from '../../regras/finHoje.ts';

export type Serie = { nome: string; valores: (number | null)[]; cor: string; tracejada?: boolean };
const passo = (n: number, max: number) => Math.max(1, Math.ceil(n / max));

export function Barras({ series, rotulos, descricao, altura = 150, empilhar = false }: { series: Serie[]; rotulos: string[]; descricao: string; altura?: number; empilhar?: boolean }) {
  const [fora, setFora] = useState<string[]>([]), vis = series.filter((s) => !fora.includes(s.nome)), n = rotulos.length;
  if (!n || !series.some((s) => s.valores.some((v) => v))) return <p className="v3-cq-estado">Sem dado para desenhar ainda.</p>;
  const tot = (i: number) => vis.reduce((t, s) => t + Math.max(0, s.valores[i] || 0), 0), max = Math.max(1, ...(empilhar ? rotulos.map((_, i) => tot(i)) : vis.flatMap((s) => s.valores.map((v) => v || 0)))), min = empilhar ? 0 : Math.min(0, ...vis.flatMap((s) => s.valores.map((v) => v || 0)));
  const y = (v: number) => 96 - ((v - min) / (max - min || 1)) * 92, zero = y(0), larg = 100 / n, cada = empilhar ? larg * 0.62 : (larg * 0.76) / Math.max(1, vis.length), p = passo(n, 10);
  return (<figure className="v3-fn-linhas v3-gr"><figcaption role="group" aria-label="Séries do gráfico">{series.map((s) => <button key={s.nome} type="button" aria-pressed={!fora.includes(s.nome)} onClick={() => setFora(fora.includes(s.nome) ? fora.filter((x) => x !== s.nome) : [...fora, s.nome])}><i data-k={s.cor} />{s.nome}</button>)}</figcaption>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`${descricao}. ${rotulos.map((r, i) => `${r}: ${series.map((s) => `${s.nome} ${s.valores[i] == null ? '—' : rs(s.valores[i]!)}`).join(', ')}`).join('; ')}`} style={{ height: altura }}>
      {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2="100" y1={96 - f * 92} y2={96 - f * 92} className="v3-fn-grade" vectorEffect="non-scaling-stroke" />)}
      {min < 0 && <line x1="0" x2="100" y1={zero} y2={zero} className="v3-gr-zero" vectorEffect="non-scaling-stroke" />}
      {rotulos.map((r, i) => { let base = 0; return vis.map((s, k) => { const v = s.valores[i]; if (v == null || (empilhar && v <= 0)) return null;
        const x = empilhar ? i * larg + larg * 0.19 : i * larg + larg * 0.12 + k * cada, topo = empilhar ? y(base + v) : Math.min(y(v), zero), h = empilhar ? y(base) - y(base + v) : Math.abs(y(v) - zero); if (empilhar) base += v;
        return <rect key={`${i}:${s.nome}`} x={x} y={topo} width={Math.max(0.4, cada - (empilhar ? 0 : 0.6))} height={Math.max(0.6, h)} data-k={s.cor}><title>{`${r} · ${s.nome}: ${rs(v)}`}</title></rect>; }); })}
    </svg>
    <div className="v3-gr-eixo" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>{rotulos.map((r, i) => <span key={`${r}:${i}`}>{i % p === 0 || i === n - 1 ? r : ''}</span>)}</div></figure>);
}

// Cascata: os totais saem do zero; cada mudança sobe ou desce a partir de onde a anterior parou.
export function Cascata({ passos, descricao }: { passos: { rotulo: string; v: number; total: boolean; texto: string }[]; descricao: string }) {
  let corre = 0; const caixas = passos.map((p) => { const de = p.total ? 0 : corre, ate = p.total ? p.v : corre + p.v; corre = ate; return { ...p, baixo: Math.min(de, ate), alto: Math.max(de, ate) }; }), max = Math.max(1, ...caixas.map((c) => c.alto));
  return (<div className="v3-gr-cascata" role="img" aria-label={`${descricao}. ${passos.map((p) => `${p.rotulo}: ${p.texto}`).join('; ')}`} style={{ gridTemplateColumns: `repeat(${passos.length}, minmax(0, 1fr))` }}>
    {caixas.map((c) => <div key={c.rotulo} title={`${c.rotulo}: ${c.texto}`}><span><i data-tipo={c.total ? 'total' : c.v >= 0 ? 'sobe' : 'desce'} style={{ bottom: `${(c.baixo / max) * 100}%`, height: `${Math.max(c.v ? 1.5 : 0.5, ((c.alto - c.baixo) / max) * 100)}%` }}><b>{c.texto}</b></i></span><small>{c.rotulo}</small></div>)}</div>);
}

export function Calor({ meses, linhas, descricao, aoAbrir }: { meses: string[]; linhas: { id: string; nome: string; celulas: { mes: string; tom: string; dica: string }[] }[]; descricao: string; aoAbrir: (id: string) => void }) {
  const p = passo(meses.length, 8);
  return (<div className="v3-gr-calor" role="group" aria-label={descricao} style={{ ['--m' as string]: meses.length }}>
    <div className="v3-gr-calor-lin" aria-hidden="true"><span />{meses.map((m, i) => <small key={`${m}:${i}`}>{i % p === 0 || i === meses.length - 1 ? m : ''}</small>)}</div>
    {linhas.map((l) => <div key={l.id} className="v3-gr-calor-lin"><button type="button" className="v3-dm-link" title={l.nome} onClick={() => aoAbrir(l.id)}>{l.nome}</button>{l.celulas.map((c) => <i key={c.mes} data-tom={c.tom} title={c.dica} />)}</div>)}
    <p className="v3-gr-regua" aria-hidden="true"><span>prejuízo</span>{['n4', 'n3', 'n2', 'n1', '0', 'p1', 'p2', 'p3', 'p4'].map((t) => <i key={t} data-tom={t} />)}<span>lucro</span><i data-tom="v" /><span>sem dado</span></p></div>);
}

export function BarrasH({ itens, descricao, aoAbrir }: { itens: { id: string; nome: string; valor: string; barra: number; negativo: boolean; dica: string }[]; descricao: string; aoAbrir: (id: string) => void }) {
  return (<div className="v3-gr-h" role="list" aria-label={descricao}>{itens.map((i) => <button key={i.id} type="button" role="listitem" title={`${i.nome}: ${i.valor} · ${i.dica}`} onClick={() => aoAbrir(i.id)}><span>{i.nome}</span><i><i data-negativo={i.negativo || undefined} style={{ width: `${i.barra}%` }} /></i><em className="v3-num">{i.valor}</em></button>)}</div>);
}

// Linhas que podem descer abaixo de zero (o saldo projetado): a linha do zero aparece quando alguma série fica negativa.
export function LinhasZero({ series, rotulos, descricao, altura = 180 }: { series: Serie[]; rotulos: string[]; descricao: string; altura?: number }) {
  const [fora, setFora] = useState<string[]>([]), vis = series.filter((s) => !fora.includes(s.nome)), n = rotulos.length, todos = series.flatMap((s) => s.valores.map((v) => v || 0));
  if (!n || !todos.some((v) => v)) return <p className="v3-cq-estado">Sem dado para desenhar ainda.</p>;
  const max = Math.max(1, ...todos), min = Math.min(0, ...todos), x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 50), y = (v: number) => 96 - ((v - min) / (max - min || 1)) * 92, p = passo(n, 8);
  return (<figure className="v3-fn-linhas v3-gr"><figcaption role="group" aria-label="Séries do gráfico">{series.map((s) => <button key={s.nome} type="button" aria-pressed={!fora.includes(s.nome)} onClick={() => setFora(fora.includes(s.nome) ? fora.filter((k) => k !== s.nome) : [...fora, s.nome])}><i data-k={s.cor} />{s.nome}</button>)}</figcaption>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`${descricao}. ${rotulos.map((r, i) => `${r}: ${series.map((s) => `${s.nome} ${s.valores[i] == null ? '—' : rs(s.valores[i]!)}`).join(', ')}`).join('; ')}`} style={{ height: altura }}>
      {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2="100" y1={96 - f * 92} y2={96 - f * 92} className="v3-fn-grade" vectorEffect="non-scaling-stroke" />)}
      {min < 0 && <line x1="0" x2="100" y1={y(0)} y2={y(0)} className="v3-gr-zero" vectorEffect="non-scaling-stroke" />}
      {vis.map((s) => <polyline key={s.nome} points={s.valores.map((v, i) => `${x(i).toFixed(2)},${y(v || 0).toFixed(2)}`).join(' ')} fill="none" data-cor={s.cor} data-tracejada={s.tracejada || undefined} vectorEffect="non-scaling-stroke" />)}
      {vis.slice(0, 1).map((s) => rotulos.map((_r, i) => <rect key={`${s.nome}:${i}`} x={(i / n) * 100} y="0" width={100 / n} height="100" className="v3-gr-alvo"><title>{`${rotulos[i]} · ${vis.map((k) => `${k.nome}: ${k.valores[i] == null ? '—' : rs(k.valores[i]!)}`).join(' · ')}`}</title></rect>))}
    </svg>
    <div className="v3-fn-eixo" aria-hidden="true">{rotulos.map((r, i) => (i % p === 0 || i === n - 1 ? <span key={`${r}:${i}`} style={{ left: `${x(i)}%` }}>{r}</span> : null))}</div></figure>);
}
