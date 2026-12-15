// "O TIME AGUENTA?": a carga atual de cada cargo (demandas abertas do painel) mais o que a venda acrescenta, contra a
// capacidade mensal. A conta está em regras/cargaDoTime.ts (que usa a oficial, de shared/comercial-calculos.js).
// `compacto` mostra só o selo Cabe / Aperta / Estoura.
import { usePecas } from '../../dados/pecas';
import * as T from '../../regras/cargaDoTime.ts';

export function useVeredito(cap: T.Capacidade, acrescimo?: Record<string, number>): T.Veredito | null {
  const { pecas, pronto } = usePecas();
  return cap && T.configurada(cap) ? T.timeAguenta(cap, pronto ? pecas : null, acrescimo) : null;
}
export function TimeAguenta({ cap, acrescimo, compacto, titulo = 'O time aguenta?' }: { cap: T.Capacidade; acrescimo?: Record<string, number>; compacto?: boolean; titulo?: string }) {
  const v = useVeredito(cap, acrescimo);
  if (!cap) return null;
  if (!v) return compacto ? null : <p className="v3-cl-apoio">{T.AVISO_SEM_CAPACIDADE}</p>;
  if (compacto) return <em className="v3-ta-selo" data-tom={v.tom} title="Mais uma venda deste pacote: o time aguenta?">{v.rotulo}</em>;
  return (<div className="v3-ta" role="group" aria-label={titulo}><header><b>{titulo}</b><em className="v3-ta-selo" data-tom={v.tom}>{v.rotulo}</em></header>
    {v.semCarga && <p>{T.AVISO_SEM_CARGA}</p>}
    <ul>{v.cargos.map((c) => <li key={c.cargo}><span>{c.nome}</span><i><i data-tom={c.tom} style={{ width: `${c.barra}%` }} /></i><small className="v3-num">{c.texto}</small><em className="v3-ta-selo" data-tom={c.tom}>{c.rotulo}</em></li>)}</ul></div>);
}
