// O CALENDÁRIO SAZONAL (abrirCalendarioSazonal, vybe-sazonal.js:932): as datas do ano. Um clique numa data leva ao
// cadastro; com o cadastro já aberto, a data entra nele (num item vazio ou num item novo) sem perder o que foi escolhido.
import { useMemo, useState } from 'react';
import { usePecas } from '../dados/pecas';
import { useHoje } from '../dados/relogio';
import { Janela } from '../pecas/Janela';
import * as S from '../regras/sazonal.ts';
import { escolherDoSazonal } from './criarEstado';

export function Sazonal({ aoFechar }: { aoFechar: () => void }) {
  const hoje = useHoje(), { pecas } = usePecas();
  const [f, setF] = useState<S.Filtro>(() => S.filtroDeAbertura(hoje));
  const todas = useMemo(() => S.datasDoAno(f.ano), [f.ano]), lista = useMemo(() => S.filtrar(todas, f), [todas, f]), grupos = S.porMes(lista, f.ano), meses = S.mesesComDatas(todas, f);
  const noDia = useMemo(() => { const m = new Map<string, number>(); for (const d of pecas) if (d.veiculacao_iso) m.set(d.veiculacao_iso, (m.get(d.veiculacao_iso) || 0) + 1); return m; }, [pecas]);
  return (
    <Janela titulo={S.TEXTOS.titulo} sub={S.TEXTOS.sobre} aoFechar={aoFechar} largura={760} pe={<small>{S.TEXTOS.pe}</small>}>
      <div className="v3-sz">
        <div className="v3-sz-topo">
          <p>{S.TEXTOS.sub}</p>
          <span className="v3-sz-ano"><button type="button" className="v3-ficha" title="Ano anterior" aria-label="Ano anterior" onClick={() => setF((x) => ({ ...x, ano: x.ano - 1 }))}>‹</button><b className="v3-num">{f.ano}</b><button type="button" className="v3-ficha" title="Próximo ano" aria-label="Próximo ano" onClick={() => setF((x) => ({ ...x, ano: x.ano + 1 }))}>›</button></span>
        </div>
        <div className="v3-cd-fichas">
          {S.FILTROS.map(([id, nome]) => <button key={id} type="button" className="v3-ficha" aria-pressed={f.escopo === id} onClick={() => setF((x) => ({ ...x, escopo: id }))}>{nome}</button>)}
          <button type="button" className="v3-ficha" aria-pressed={f.soFortes} onClick={() => setF((x) => ({ ...x, soFortes: !x.soFortes }))}>Só as principais</button>
          <input type="search" className="v3-cd-busca" data-foco="" placeholder="Buscar data..." aria-label="Buscar data" value={f.busca} onChange={(e) => setF((x) => ({ ...x, busca: e.target.value }))} />
        </div>
        <div className="v3-sz-meses" role="group" aria-label="Mês">
          <button type="button" className="v3-ficha" aria-pressed={f.mes === 0 || Boolean(f.busca.trim())} onClick={() => setF((x) => ({ ...x, mes: 0 }))}>Ano todo</button>
          {meses.map((m) => <button key={m.mes} type="button" className="v3-ficha" data-vazio={m.vazio ? '' : undefined} aria-pressed={f.mes === m.mes && !f.busca.trim()} onClick={() => setF((x) => ({ ...x, mes: m.mes }))}>{m.nome}</button>)}
        </div>
        <div className="v3-sz-lista">
          {!lista.length ? <p className="v3-dm-nota">{S.TEXTOS.vazio}</p> : grupos.map((g) => (
            <section key={g.titulo}><h3>{g.titulo}</h3>
              {g.datas.map((d) => { const l = S.linha(d, hoje, noDia.get(d.iso) || 0); return (
                <button key={`${d.iso}${d.nome}`} type="button" className="v3-sz-data" data-passou={l.passou ? '' : undefined} onClick={() => { aoFechar(); escolherDoSazonal(S.paraOCadastro(d)); }}>
                  <span className="v3-sz-dia"><b className="v3-num">{l.dia}</b><small>{l.semana}</small></span>
                  <span className="v3-sz-corpo"><b>{d.nome}</b><span>{l.marcas.map((m) => <i key={m.texto} style={{ ['--cor' as string]: m.cor }}>{m.texto}</i>)}{l.cadastrar && <i data-tom={l.cadastrar.apertado ? 'perigo' : 'alerta'}>{l.cadastrar.texto}</i>}{l.noDia && <i data-tom="pronto">{l.noDia}</i>}</span></span>
                  <em>Cadastrar →</em>
                </button>); })}
            </section>))}
        </div>
      </div>
    </Janela>
  );
}
