// O que fica ao lado da sala: a fila da pessoa e quem do time está no escritório agora. A lista mostra só as linhas
// inteiras que cabem na altura da tela, para nada rolar; o resto está a um clique ("ver todas").
import { useEffect, useRef, useState } from 'react';
import { irPara } from '../../casca/rota';
import { useEntrarNaSala } from '../../casca/salaAberta';
import type { LinhaDaFila, timeAgora } from '../../regras/minhaSala.ts';
import { abrirPeca } from '../peca/aberta';

const LINHA = 31, NO_CELULAR = 5, TIME = 3;
function useQuantasCabem() { const caixa = useRef<HTMLDivElement>(null), [n, setN] = useState(NO_CELULAR);
  useEffect(() => { const el = caixa.current; if (!el) return; const medir = () => setN(matchMedia('(max-width: 1099px)').matches ? NO_CELULAR : Math.max(1, Math.floor(el.clientHeight / LINHA))), o = new ResizeObserver(medir); o.observe(el); medir(); return () => o.disconnect(); }, []);
  return [caixa, n] as const; }

export function SuaFila({ linhas, lendo }: { linhas: LinhaDaFila[]; lendo: boolean }) {
  const [caixa, n] = useQuantasCabem(), resto = linhas.length - n;
  return (<section className="v3-folha v3-cq-bloco v3-sl-fila" aria-label="Sua fila"><header><h2>Sua fila</h2><button type="button" className="v3-dm-link" onClick={() => irPara('tarefas')}>{resto > 0 ? `ver todas (${linhas.length})` : 'abrir'}</button></header>
    <div ref={caixa}>{!linhas.length ? <p className="v3-cq-estado">{lendo ? 'Lendo as demandas…' : 'Nada na sua fila agora.'}</p> : linhas.slice(0, n).map((x) => <button key={x.id} type="button" className="v3-cq-item" title={x.nome} onClick={() => abrirPeca(x.id)}><span><b>{x.nome}</b>{x.cliente && ` · ${x.cliente}`}</span><small data-tom={x.tom || undefined}>{x.quando}</small></button>)}</div></section>);
}

export function TimeAgora({ gente, conectado, trancas }: { gente: ReturnType<typeof timeAgora>; conectado: boolean; trancas: string[] }) {
  const entrar = useEntrarNaSala(), resto = gente.length - TIME;
  return (<section className="v3-folha v3-cq-bloco v3-sl-time" aria-label="Time agora"><header><h2>Time agora</h2><button type="button" className="v3-dm-link" onClick={() => irPara('equipe')}>{resto > 0 ? `ver todos (${gente.length})` : 'equipe'}</button></header>
    {!gente.length ? <p className="v3-cq-estado">{conectado ? 'Só você no escritório agora.' : 'O escritório ainda não conectou.'}</p> : gente.slice(0, TIME).map((p) => { const fechada = !p.zona || trancas.includes(p.zona); return <button key={p.id} type="button" className="v3-cq-item" disabled={fechada} title={!p.zona ? undefined : fechada ? 'A sala está trancada' : `Ir até ${p.onde}`} onClick={() => entrar(p.zona)}><span><b>{p.nome}</b></span><small>{p.onde}</small></button>; })}</section>);
}
