// Peças comuns das telas de Finanças: o alto com o mês do topo (vale para as oito telas), o estado de carregando ou
// erro, e os desenhos sem biblioteca (linhas e rosca). Nenhum desenho anima sozinho.
import type { ReactNode } from 'react';
import { trocarMes } from '../../dados/financeiro';
import { nomeMes, vizinhos, type Fin } from '../../regras/finHoje.ts';

export function TopoDasFinancas({ titulo, sub, d, mes, ajuda, aoAjuda, children }: { titulo: string; sub: string; d?: Fin; mes: string; ajuda?: boolean; aoAjuda?: () => void; children?: ReactNode }) {
  const v = d && mes ? vizinhos(d, mes) : { antes: '', depois: '' };
  return (<header className="v3-hoje-topo"><div><h1>{titulo} <em className="v3-fn-donos" title="O Financeiro é só dos quatro donos">só donos</em></h1><small>{sub}</small></div>
    <div className="v3-hoje-topo-lado">{children}
      {mes && <span className="v3-fm-nav v3-fn-mes" role="group" aria-label="Mês"><button type="button" className="v3-ficha" aria-label="Mês anterior" disabled={!v.antes} onClick={() => trocarMes(v.antes)}>‹</button><b aria-live="polite">{nomeMes(mes)}</b><button type="button" className="v3-ficha" aria-label="Próximo mês" disabled={!v.depois} onClick={() => trocarMes(v.depois)}>›</button></span>}
      {aoAjuda && <button type="button" className="v3-botao" aria-expanded={ajuda} onClick={aoAjuda}>Como funciona</button>}</div></header>);
}
export function EstadoDasFinancas({ titulo, sub, erro, aoTentar }: { titulo: string; sub: string; erro?: string; aoTentar: () => void }) {
  return (<section className="v3-fo v3-ca v3-fu v3-fn" aria-label={titulo}><TopoDasFinancas titulo={titulo} sub={sub} mes="" />
    <div className="v3-folha v3-fo-estado">{!erro ? <p className="v3-cq-estado" role="status">Lendo o Financeiro…</p> : <div className="v3-falha" role="alert">{erro}<button type="button" className="v3-botao" onClick={aoTentar}>Tentar de novo</button></div>}</div></section>);
}

// Linhas: cada série é uma lista de valores (nulo = sem dado naquele ponto); todas no mesmo eixo, a partir do zero.
export type Serie = { nome: string; valores: (number | null)[]; tracejada?: boolean; cor: string };
export function Linhas({ series, rotulos, descricao, marca = 0, altura = 150 }: { series: Serie[]; rotulos: string[]; descricao: string; marca?: number; altura?: number }) {
  const n = Math.max(1, ...series.map((s) => s.valores.length)), max = Math.max(1, ...series.flatMap((s) => s.valores.map((v) => v || 0))), x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 50), y = (v: number) => 96 - (v / max) * 92;
  const passo = Math.max(1, Math.ceil(rotulos.length / 8));
  return (<figure className="v3-fn-linhas"><figcaption>{series.map((s) => <span key={s.nome}><i data-cor={s.cor} data-tracejada={s.tracejada || undefined} />{s.nome}</span>)}</figcaption>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={descricao} style={{ height: altura }}>
      {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2="100" y1={96 - f * 92} y2={96 - f * 92} className="v3-fn-grade" vectorEffect="non-scaling-stroke" />)}
      {marca > 0 && <line x1={x(marca - 1)} x2={x(marca - 1)} y1="2" y2="98" className="v3-fn-hoje" vectorEffect="non-scaling-stroke" />}
      {series.map((s) => { const pts = s.valores.map((v, i) => (v == null ? null : `${x(i).toFixed(2)},${y(v).toFixed(2)}`)).filter(Boolean); return pts.length > 1 ? <polyline key={s.nome} points={pts.join(' ')} fill="none" data-cor={s.cor} data-tracejada={s.tracejada || undefined} vectorEffect="non-scaling-stroke" /> : pts.length === 1 ? <circle key={s.nome} cx={pts[0]!.split(',')[0]} cy={pts[0]!.split(',')[1]} r="1.5" data-cor={s.cor} /> : null; })}
    </svg>
    <div className="v3-fn-eixo" aria-hidden="true">{rotulos.map((r, i) => (i % passo === 0 || i === rotulos.length - 1 ? <span key={`${r}:${i}`} style={{ left: `${rotulos.length > 1 ? (i / (rotulos.length - 1)) * 100 : 50}%` }}>{r}</span> : null))}</div></figure>);
}
// Rosca: cada fatia é um arco do mesmo círculo (o perímetro vale 100).
export function Rosca({ fatias, centro, sub, aoEscolher }: { fatias: { chave: string; nome: string; fracao: number; pct: number; k: number }[]; centro: string; sub: string; aoEscolher: (chave: string) => void }) {
  let corrido = 0;
  return (<svg className="v3-fn-rosca" viewBox="0 0 42 42" role="group" aria-label={`${centro} ${sub}`}>
    <circle cx="21" cy="21" r="15.9155" className="v3-fn-rosca-fundo" />
    {fatias.map((f) => { const tam = f.fracao * 100, ini = corrido; corrido += tam; return <circle key={f.chave} cx="21" cy="21" r="15.9155" data-k={f.k} data-resto={f.chave === '__resto' || undefined} strokeDasharray={`${Math.max(0, tam - 0.6)} ${100 - Math.max(0, tam - 0.6)}`} strokeDashoffset={25 - ini} onClick={() => aoEscolher(f.chave)}><title>{`${f.nome} · ${f.pct}%`}</title></circle>; })}
    <text x="21" y="20.5" textAnchor="middle" className="v3-fn-rosca-num">{centro}</text><text x="21" y="25" textAnchor="middle" className="v3-fn-rosca-sub">{sub}</text></svg>);
}
