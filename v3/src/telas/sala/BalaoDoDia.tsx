// O BALÃO EM CIMA DO COMPUTADOR: quanto do dia do dono da sala já saiu e quantas atrasadas. Passar o mouse mostra a
// lista; clicar (ou tocar) a deixa aberta, e cada linha abre a demanda. O balão anda junto com a sala; a lista abre
// onde couber, dentro do quadro. Os números vêm de regras/minhaSala.ts.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Balao } from '../../regras/minhaSala.ts';
import { abrirPeca } from '../peca/aberta';

export function BalaoDoDia({ lugar, quadro, dia }: { lugar: HTMLElement; quadro: RefObject<HTMLElement | null>; dia: Balao }) {
  const [aberto, setAberto] = useState<'' | 'mouse' | 'preso'>(''), botao = useRef<HTMLButtonElement>(null), cartao = useRef<HTMLDivElement>(null), espera = useRef(0);
  const abrir = () => { clearTimeout(espera.current); setAberto((a) => a || 'mouse'); }, sair = () => { clearTimeout(espera.current); espera.current = window.setTimeout(() => setAberto((a) => (a === 'mouse' ? '' : a)), 220); };
  useEffect(() => () => clearTimeout(espera.current), []);
  // Fecha com Esc ou ao apertar fora (também ao arrastar a sala, que tiraria o balão de baixo da lista).
  useEffect(() => { if (!aberto) return; const fora = (e: Event) => { const t = e.target as Node; if (!cartao.current?.contains(t) && !botao.current?.contains(t)) setAberto(''); }, tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(''); botao.current?.focus({ preventScroll: true }); } };
    addEventListener('pointerdown', fora, true); addEventListener('wheel', fora, { capture: true, passive: true }); addEventListener('keydown', tecla); return () => { removeEventListener('pointerdown', fora, true); removeEventListener('wheel', fora, true); removeEventListener('keydown', tecla); }; }, [aberto]);
  useLayoutEffect(() => { const c = cartao.current, b = botao.current?.getBoundingClientRect(), q = quadro.current?.getBoundingClientRect(); if (!aberto || !c || !b || !q) return; const w = c.offsetWidth, h = c.offsetHeight, folga = 8, dentro = (v: number, max: number) => Math.max(folga, Math.min(max - folga, v));
    const acima = b.top - q.top - h - folga, abaixo = b.bottom - q.top + folga, cabeAbaixo = abaixo + h <= q.height - folga, lado = !cabeAbaixo && acima < folga;
    c.style.left = `${dentro(lado ? b.right - q.left + folga : b.left + b.width / 2 - q.left - w / 2, q.width - w)}px`; c.style.top = `${dentro(acima >= folga ? acima : cabeAbaixo ? abaixo : b.top - q.top, q.height - h)}px`; }, [aberto, dia]); // eslint-disable-line react-hooks/exhaustive-deps

  return (<>
    {createPortal(<button ref={botao} type="button" className="v3-hb-dia" data-completo={dia.completo || undefined} data-alerta={dia.alerta ? '' : undefined} aria-expanded={Boolean(aberto)} aria-label={`${dia.titulo}: ${dia.sub}. Ver as demandas.`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') abrir(); }} onPointerLeave={sair} onClick={() => setAberto((a) => (a === 'preso' ? '' : 'preso'))}>
      {dia.conta && <i style={{ ['--p' as string]: dia.pct }} aria-hidden="true" />}<b>{dia.texto}</b>{dia.alerta && <em title="atrasadas">{dia.alerta}</em>}</button>, lugar)}
    {aberto && <div ref={cartao} className="v3-folha v3-sl-dia" role="group" aria-label={dia.titulo} onPointerEnter={abrir} onPointerLeave={sair}>
      <header><b>{dia.titulo}</b><small>{dia.sub}</small></header>
      {dia.linhas.map((x) => <button key={x.id} type="button" className="v3-cq-item" title={x.nome} onClick={() => abrirPeca(x.id)}><span><b>{x.nome}</b>{x.cliente && ` · ${x.cliente}`}</span><small data-tom={x.tom || undefined}>{x.quando}</small></button>)}
    </div>}
  </>);
}
