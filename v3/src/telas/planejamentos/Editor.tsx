// O EDITOR DO MÊS (inventário planejamentos.md §5.3): à esquerda as partes do planejamento e as peças (com os filtros
// Todas, Pedido e Sem OK); à direita o detalhe do que está escolhido. Cada mudança vai para o rascunho da janela; quem
// grava é "Salvar alterações" (Plano.tsx).
import { useState } from 'react';
import { perguntar } from '../../pecas/Confirmar';
import * as P from '../../regras/planejamentos.ts';

type Props = { conteudo: P.ConteudoDoMes; titulo: string; mes: string; aoMudar: (c: P.ConteudoDoMes) => void; aoTitulo: (t: string) => void; inicial?: string };

export function Editor({ conteudo: c, titulo, mes, aoMudar, aoTitulo, inicial = 'mes' }: Props) {
  const [sel, setSel] = useState(inicial), [filtro, setFiltro] = useState<P.FiltroDePecas>('todas'), [inteira, setInteira] = useState(false);
  const pecas = c.pecas || [], contas = P.contasDoFiltro(pecas), i = sel.startsWith('peca:') ? Number(sel.slice(5)) : -1, x = i >= 0 ? pecas[i] : undefined;
  const parte = P.PARTES.find(([id]) => id === sel);
  const campo = (rotulo: string, valor: string | undefined, aoTrocar: (v: string) => void, o: { linhas?: number; max?: number; dica?: string; tipo?: string; placeholder?: string } = {}) => (
    <label className="v3-campo-f">{rotulo}{o.linhas ? <textarea rows={o.linhas} maxLength={o.max} value={valor || ''} placeholder={o.placeholder} onChange={(e) => aoTrocar(e.target.value)} /> : <input type={o.tipo || 'text'} maxLength={o.max} value={valor || ''} placeholder={o.placeholder} onChange={(e) => aoTrocar(e.target.value)} />}{o.dica && <p>{o.dica}</p>}</label>);
  async function tirar(oQue: 'peca' | 'linha' | 'data', k: number) {
    if ((await perguntar({ ...P.perguntaDeTirar(oQue, k), perigo: true })) === null) return;
    if (oQue === 'peca') { aoMudar(P.edicao.tirarPeca(c, k)); setSel(P.depoisDeTirar(k, pecas.length - 1)); } else aoMudar(oQue === 'linha' ? P.edicao.tirarLinha(c, k) : P.edicao.tirarData(c, k));
  }
  const telas = x ? P.telasDe(x) : [], legenda = x?.legenda || '';

  return (
    <div className="v3-ed">
      <nav className="v3-ed-lista" aria-label="Partes do planejamento">
        <small>Planejamento</small>
        {P.PARTES.map(([id, nome]) => <button key={id} type="button" aria-current={sel === id ? 'true' : undefined} onClick={() => setSel(id)}>{nome}{id === 'linhas' && <b className="v3-num">{(c.linhas || []).length}</b>}{id === 'datas' && <b className="v3-num">{(c.datas || []).length}</b>}</button>)}
        <small>Peças <b className="v3-num">{pecas.length}</b><button type="button" className="v3-ficha" aria-label="Nova peça" title="Nova peça" onClick={() => { aoMudar(P.edicao.novaPeca(c, mes)); setSel(`peca:${pecas.length}`); setFiltro('todas'); }}>+</button></small>
        <div className="v3-ed-filtros" role="group" aria-label="Filtrar peças">{([['todas', 'Todas'], ['pedido', 'Pedido'], ['sem-ok', 'Sem OK']] as [P.FiltroDePecas, string][]).map(([id, nome]) => <button key={id} type="button" className="v3-ficha" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{nome}{id !== 'todas' && <b className="v3-num">{contas[id]}</b>}</button>)}</div>
        <div className="v3-ed-pecas">
          {pecas.some((p) => P.passaNoFiltro(p, filtro)) ? pecas.map((p, k) => { if (!P.passaNoFiltro(p, filtro)) return null; const l = P.linhaDaPeca(p, k); return (
            <button key={k} type="button" className="v3-ed-peca" style={{ ['--f' as string]: l.cor }} aria-current={sel === `peca:${k}` ? 'true' : undefined} onClick={() => setSel(`peca:${k}`)}>
              <span className="v3-num">{l.n}</span><span><b>{l.tema}</b><small>{l.sub}</small></span>{l.pedido && <em title={l.pedido}>pedido</em>}{l.situacao && <i data-situacao={l.situacao} role="img" aria-label={l.situacao === 'ruim' ? 'Tem pedido de ajuste' : 'Aprovada'} />}
            </button>); }) : <p className="v3-dm-nota">Nenhuma peça neste filtro.</p>}
        </div>
      </nav>

      <div className="v3-ed-detalhe">
        {parte && <header><h3>{parte[1]}</h3><p>{parte[2]}</p></header>}
        {sel === 'mes' && (<>{campo('Título', titulo, aoTitulo, { max: 160 })}{campo('Visão do mês', c.resumo, (v) => aoMudar(P.edicao.campo(c, 'resumo', v)), { linhas: 5, max: 1500, dica: 'De 2 a 4 frases, para o cliente.' })}</>)}
        {sel === 'obs' && campo('Observações', c.observacoes, (v) => aoMudar(P.edicao.campo(c, 'observacoes', v)), { linhas: 7, max: 2000 })}
        {sel === 'linhas' && (<>
          {(c.linhas || []).map((l, k) => <fieldset key={k} className="v3-ed-bloco"><legend>Linha {k + 1}</legend>{campo('Nome', l.titulo, (v) => aoMudar(P.edicao.linha(c, k, { titulo: v })), { max: 80 })}{campo('O que é', l.texto, (v) => aoMudar(P.edicao.linha(c, k, { texto: v })), { linhas: 2, max: 600 })}
            <button type="button" className="v3-dm-link" data-tom="perigo" onClick={() => void tirar('linha', k)}>Tirar esta linha</button></fieldset>)}
          <button type="button" className="v3-ficha" onClick={() => aoMudar(P.edicao.novaLinha(c))}>+ Linha de conteúdo</button>
        </>)}
        {sel === 'datas' && (<>
          {(c.datas || []).length ? (c.datas || []).map((l, k) => <div key={k} className="v3-ed-data">{campo('Quando', l.data, (v) => aoMudar(P.edicao.data(c, k, { data: v })), { max: 20, placeholder: '02/11 · seg' })}{campo('Data', l.nome, (v) => aoMudar(P.edicao.data(c, k, { nome: v })), { max: 80 })}{campo('Por que importa', l.texto, (v) => aoMudar(P.edicao.data(c, k, { texto: v })), { max: 300 })}
            <button type="button" className="v3-janela-x" aria-label="Tirar esta data" title="Tirar esta data" onClick={() => void tirar('data', k)}>×</button></div>) : <p className="v3-dm-nota">Nenhuma data ainda.</p>}
          <button type="button" className="v3-ficha" onClick={() => aoMudar(P.edicao.novaData(c))}>+ Data</button>
        </>)}
        {x && (<>
          <header className="v3-ed-cab-peca" style={{ ['--f' as string]: P.COR_DO_FORMATO[x.formato || 'Card'] || '#6b7280' }}><span className="v3-num">{String(i + 1).padStart(2, '0')}</span><div><h3>{P.cabecaDaPeca(x).titulo}</h3><p>{P.cabecaDaPeca(x).sub}</p></div>
            <span><button type="button" className="v3-ficha" aria-label="Peça anterior" disabled={i === 0} onClick={() => setSel(`peca:${i - 1}`)}>↑</button><button type="button" className="v3-ficha" aria-label="Próxima peça" disabled={i >= pecas.length - 1} onClick={() => setSel(`peca:${i + 1}`)}>↓</button></span></header>
          {P.situacaoPorExtenso(x).map((s) => <p key={s.texto} className="v3-ed-situacao" data-tom={s.tom}><b>{s.texto}</b>{s.nota && ` ${s.nota}`}</p>)}
          {!x.revisao_cliente && x.ajuste_cliente && <p className="v3-ed-situacao" data-tom="ruim"><b>Pedido do cliente</b> {x.ajuste_cliente}</p>}
          <fieldset className="v3-ed-bloco" data-tres=""><legend>Quando e formato</legend>
            {campo('Veiculação', x.data, (v) => aoMudar(P.edicao.peca(c, i, { data: v })), { tipo: 'date' })}{campo('Prazo de produção', x.prazo, (v) => aoMudar(P.edicao.peca(c, i, { prazo: v })), { tipo: 'date', dica: 'Vazio: automático, 7 dias antes da veiculação' })}
            <label className="v3-campo-f">Formato<select value={x.formato || 'Card'} onChange={(e) => aoMudar(P.edicao.peca(c, i, { formato: e.target.value }))}>{P.FORMATOS_DO_PLANO.map((f) => <option key={f}>{f}</option>)}</select></label></fieldset>
          <fieldset className="v3-ed-bloco"><legend>Conteúdo</legend>
            {campo('Tema', x.tema, (v) => aoMudar(P.edicao.peca(c, i, { tema: v })), { max: 200 })}
            <label className="v3-campo-f">Linha de conteúdo<select value={x.linha || ''} onChange={(e) => aoMudar(P.edicao.peca(c, i, { linha: e.target.value }))}><option value="">Sem linha</option>{[...new Set([...(c.linhas || []).map((l) => l.titulo || '').filter(Boolean), ...(x.linha ? [x.linha] : [])])].map((l) => <option key={l}>{l}</option>)}</select></label>
            {campo('Objetivo', x.objetivo, (v) => aoMudar(P.edicao.peca(c, i, { objetivo: v })), { linhas: 2, max: 800, dica: 'Uma frase com o que a peça quer causar.' })}</fieldset>
          {P.temTelas(x) && <fieldset className="v3-ed-bloco"><legend>Texto das telas · {telas.length}</legend>
            <ol className="v3-ed-telas">{telas.map((t, k) => <li key={k}><span className="v3-num">{k + 1}</span><textarea rows={2} maxLength={600} value={t} aria-label={`Texto da tela ${k + 1}`} onChange={(e) => aoMudar(P.edicao.tela(c, i, k, { texto: e.target.value }))} />
              <span><button type="button" className="v3-ficha" aria-label="Subir a tela" disabled={k === 0} onClick={() => aoMudar(P.edicao.tela(c, i, k, -1))}>↑</button><button type="button" className="v3-ficha" aria-label="Descer a tela" disabled={k === telas.length - 1} onClick={() => aoMudar(P.edicao.tela(c, i, k, 1))}>↓</button><button type="button" className="v3-ficha" aria-label="Tirar a tela" onClick={() => aoMudar(P.edicao.tela(c, i, k, 0))}>×</button></span></li>)}</ol>
            <button type="button" className="v3-ficha" onClick={() => aoMudar(P.edicao.tela(c, i, telas.length, 'nova'))}>+ Tela</button></fieldset>}
          <fieldset className="v3-ed-bloco"><legend>{P.ehRoteiro(x) ? 'Roteiro' : 'Legenda'}</legend>
            <label className="v3-campo-f">{P.ehRoteiro(x) ? 'Roteiro do vídeo' : 'Legenda pronta'}<textarea rows={inteira || legenda.length <= 280 ? 8 : 3} maxLength={5000} value={legenda} onChange={(e) => aoMudar(P.edicao.peca(c, i, { legenda: e.target.value }))} />
              <p>{legenda.length} caracteres{legenda.length > 280 && <> · <button type="button" className="v3-dm-link" onClick={() => setInteira((v) => !v)}>{inteira ? 'ver menos' : 'ver tudo'}</button></>}</p></label></fieldset>
          <fieldset className="v3-ed-bloco"><legend>Apoio</legend>{campo('Referência', x.referencia, (v) => aoMudar(P.edicao.peca(c, i, { referencia: v })), { linhas: 2, max: 6000, dica: 'Link ou descrição visual.' })}{campo('Para o cliente decidir', x.observacao, (v) => aoMudar(P.edicao.peca(c, i, { observacao: v })), { linhas: 2, max: 1500 })}</fieldset>
          <footer className="v3-ed-pe"><button type="button" className="v3-dm-link" onClick={() => { aoMudar(P.edicao.duplicar(c, i)); setSel(`peca:${i + 1}`); }}>Duplicar peça</button><button type="button" className="v3-dm-link" data-tom="perigo" onClick={() => void tirar('peca', i)}>Tirar esta peça</button></footer>
        </>)}
        {sel.startsWith('peca:') && !x && <p className="v3-dm-nota">Esta peça não existe mais. Escolha outra na lista.</p>}
      </div>
    </div>
  );
}
