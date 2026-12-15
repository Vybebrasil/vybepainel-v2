// FINANÇAS › HOJE (rota `fin_hoje`; inventário v3/inventario/financas-hoje-movimento.md §3 a §5): o que entrou e o que
// falta entrar, o que já pagou e o que falta pagar, como o mês fecha, os próximos dias, os gráficos do período e os
// pontos de atenção. As contas estão em regras/finHoje.ts (sobre a conta oficial). A tela não grava nada: cada número
// leva à tela onde ele se resolve. Só os donos.
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { irFin, useFinanceiro, useMesDasFinancas } from '../../dados/financeiro';
import { cascata, chega } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import * as H from '../../regras/finHoje.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import './financas.css';
import { EstadoDasFinancas, Linhas, Rosca, TopoDasFinancas } from './Pecas';

const TITULO = 'Hoje', SUB = 'o que entrou, o que falta entrar, o que já pagou e o que falta pagar';
type ItemDaTela = ReturnType<typeof H.item>;
const Item = ({ i, semData }: { i: ItemDaTela; semData?: boolean }) => (<button type="button" className="v3-fn-item" data-lado={i.lado} data-atrasado={i.atrasado || undefined} title={i.nome} onClick={() => irFin(i.destino)}>
  <span><b>{i.nome}</b><small>{[semData ? '' : i.data, i.atrasado ? 'atrasado' : '', i.det].filter(Boolean).join(' · ')}</small></span><em className="v3-num">{i.valor}</em></button>);

export default function FinHoje() {
  const lida = useFinanceiro(), d = lida.dados, mes = useMesDasFinancas(d);
  const [ajuda, setAjuda] = useState(false), [aberta, setAberta] = useState<'' | 'entra' | 'sai'>(''), [nDias, setNDias] = useState<7 | 15>(7), [dia, setDia] = useState(''), [per, setPer] = useState<H.Periodo>(H.PERIODO_INICIAL), [hud, setHud] = useState('');
  const h = useMemo(() => (d && mes ? H.hojeDoMes(d, mes) : null), [d, mes]), meses = useMemo(() => (d && mes ? H.mesesDoPeriodo(d, mes, per) : []), [d, mes, per]);
  const ES = useMemo(() => (d ? H.entrouSaiu(d, meses) : null), [d, meses]), R = useMemo(() => (d ? H.paraOndeFoi(d, meses) : null), [d, meses]), G = useMemo(() => (d && mes ? H.gastoDiaADia(d, mes) : null), [d, mes]), P = useMemo(() => (d ? H.pontos(d) : []), [d]);
  if (!d || !Array.isArray(d.transacoes) || !h || !ES || !R || !G) return <EstadoDasFinancas titulo={TITULO} sub={SUB} erro={lida.erro?.message || (d ? 'O Financeiro não veio inteiro do servidor.' : '')} aoTentar={lida.recarregar} />;

  const F = H.faixa(d), parado = H.parado(d), C = H.conta(h), D = h.corrente ? H.proximosDias(h, nDias, dia) : null, V = hud ? H.deOndeVem(d, meses, hud, R.gruposDoResto) : null, umMes = meses.length === 1 && meses[0] === mes;
  const coluna = (lado: 'entra' | 'sai') => { const c = H.coluna(h, lado, aberta === lado); return (
    <section className="v3-folha v3-ca-folha v3-fn-col" aria-label={`${c.titulo} de ${H.soMes(mes)}`}><div className="v3-fl-cab"><h2>{c.titulo}</h2><button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_movimento', chip: c.chip })}>Ver tudo</button></div>
      <div className="v3-fn-dois"><button type="button" onClick={() => irFin({ aba: 'fin_movimento', chip: c.chip })}><small>{c.ja.rotulo}</small><b className="v3-num">{c.ja.valor}</b><span>{c.ja.sub}</span></button><div><small>{c.vai.rotulo}</small><b className="v3-num">{c.vai.valor}</b><span>{c.vai.sub}</span></div></div>
      {c.nota && <p className="v3-fn-nota" data-tipo={c.nota.tipo}>{c.nota.texto} {c.nota.tipo === 'aviso' ? <button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_clientes', chip: 'sem' })}>Cadastrar</button> : <button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_projecao' })}>ver a projeção</button>}</p>}
      <div className="v3-fn-bl"><small>De quê</small>{!c.grupos.length ? <p className="v3-cq-estado">{c.vazioDeQue}</p> : <>{c.grupos.map((g) => <button key={g.chave} type="button" className="v3-fn-grupo" title={g.nome} onClick={() => irFin(g.destino)}><span>{g.nome}</span><em className="v3-num">{g.texto}</em><i><i style={{ width: `${g.barra}%` }} /></i></button>)}
        {c.mais && <button type="button" className="v3-fn-grupo" onClick={() => irFin({ aba: 'fin_movimento', chip: c.chip })}><span>Mais {c.mais.n}</span><em className="v3-num">{c.mais.valor}</em></button>}</>}</div>
      <div className="v3-fn-bl"><small>Para quando{c.total > 3 && <button type="button" className="v3-dm-link" aria-expanded={aberta === lado} onClick={() => setAberta(aberta === lado ? '' : lado)}>{aberta === lado ? 'Mostrar menos' : `Ver os ${c.total}`}</button>}</small>
        {!c.itens.length ? <p className="v3-cq-estado">{c.vazioParaQuando}</p> : c.itens.map((i) => <Item key={i.chave} i={i} />)}</div></section>); };

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn" variants={cascata()} initial="fora" animate="dentro" aria-label="Finanças: Hoje">
      <motion.div variants={chega} className="v3-fn-topo"><TopoDasFinancas titulo={TITULO} sub={SUB} d={d} mes={mes} ajuda={ajuda} aoAjuda={() => setAjuda((v) => !v)} /></motion.div>

      <motion.div className="v3-ca-main v3-fn-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{H.AJUDA}</p></div>}
        <div className="v3-fn-cols">{coluna('entra')}{coluna('sai')}</div>
        <section className="v3-folha v3-fn-conta" aria-label={C.titulo}><div>{C.termos.map((t) => { const dentro = <><small>{t.rotulo}</small><b className="v3-num" data-tom={t.perigo ? 'perigo' : undefined}>{t.valor}</b>{t.linha && <span>{t.linha}</span>}</>; return (<span key={t.rotulo} className="v3-fn-termo">{t.op && <i aria-hidden="true">{t.op}</i>}{t.destino ? <button type="button" onClick={() => irFin(t.destino!)}>{dentro}</button> : <span>{dentro}</span>}</span>); })}</div>{C.nota && <p className="v3-cl-apoio">{C.nota}</p>}</section>
        {D && <section className="v3-folha v3-ca-folha v3-fn-bloco" aria-label="Próximos dias"><div className="v3-fl-cab"><h2>{D.titulo}{D.atrasados && <small data-tom="perigo"> · {D.atrasados}</small>}</h2><span className="v3-fo-fichas" role="radiogroup" aria-label="Quantos dias">{([7, 15] as const).map((n) => <button key={n} type="button" role="radio" className="v3-ficha" aria-checked={nDias === n} onClick={() => setNDias(n)}>{n} dias</button>)}</span></div>
          <div className="v3-fn-dias" style={{ ['--n' as string]: D.dias.length }}>{D.dias.map((x) => <button key={x.data} type="button" disabled={x.vazio} aria-pressed={x.escolhido} aria-label={x.dica} onClick={() => setDia(x.escolhido ? '' : x.data)}><small>{x.topo}</small><b className="v3-num">{x.dia}</b>{x.entra && <em data-tom="pronto">{x.entra}</em>}{x.sai && <em data-tom="perigo">{x.sai}</em>}</button>)}</div>
          {D.doDia ? <div className="v3-fn-bl"><small>{D.doDia.rotulo}</small>{D.doDia.itens.map((i) => <Item key={i.chave} i={i} semData />)}</div> : <p className="v3-cq-estado">{D.vazio}</p>}</section>}

        <div className="v3-fn-periodo" role="group" aria-label="Período dos gráficos"><small>Período</small><span className="v3-fo-fichas" role="radiogroup" aria-label="Período">{H.PERIODOS.map(([k, nome]) => <button key={k} type="button" role="radio" className="v3-ficha" aria-checked={per.k === k} onClick={() => setPer(k === 'custom' ? (per.de && per.ate ? { ...per, k } : H.escolherInicial(mes)) : { ...per, k })}>{nome}</button>)}</span>
          {per.k === 'custom' && <span className="v3-fn-de-ate">{(['de', 'ate'] as const).map((c) => <label key={c}><small>{c === 'de' ? 'De' : 'Até'}</small><select value={per[c]} onChange={(e) => setPer({ ...per, [c]: e.target.value })}>{H.mesesParaEscolher(d.hoje || '').map((m) => <option key={m} value={m}>{H.nomeMes(m)}</option>)}</select></label>)}</span>}<b>{H.rotuloDoPeriodo(meses)}</b></div>
        <div className="v3-fn-par">
          <section className="v3-folha v3-ca-folha v3-fn-bloco" aria-label="Entrou × saiu"><div className="v3-fl-cab"><h2>Entrou × saiu</h2><button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_analise' })}>mais na Análise</button></div>
            <div className="v3-fn-totais">{ES.totais.map((t) => <span key={t.rotulo}><small>{t.rotulo}</small><b className="v3-num" data-tom={t.tom || undefined}>{t.valor}</b></span>)}</div>
            {ES.vazio ? <p className="v3-cq-estado">Sem dado para desenhar ainda.</p> : <Linhas descricao={ES.descricao} rotulos={ES.pontos.map((p) => p.rotulo)} series={[{ nome: 'Entrou', cor: 'pronto', valores: ES.pontos.map((p) => p.entrou) }, { nome: 'Saiu', cor: 'perigo', valores: ES.pontos.map((p) => p.saiu) }]} />}</section>
          <section className="v3-folha v3-ca-folha v3-fn-bloco" aria-label="Para onde foi o dinheiro"><div className="v3-fl-cab"><h2>Para onde foi o dinheiro{!umMes && <small> · {H.rotuloDoPeriodo(meses)}</small>}</h2>{R.fatias.length > 0 && <small>toque num pedaço para ver de onde vem</small>}</div>
            {!R.fatias.length ? <p className="v3-cq-estado">{R.vazio}</p> : <div className="v3-fn-onde"><Rosca fatias={R.fatias} centro={R.total} sub={R.centro} aoEscolher={setHud} />
              <div>{R.fatias.map((f) => <button key={f.chave} type="button" className="v3-fn-leg" aria-haspopup="dialog" onClick={() => setHud(f.chave)}><i data-k={f.k} data-resto={f.chave === H.RESTO || undefined} /><span>{f.nome}</span><em className="v3-num">{f.texto}</em><small className="v3-num">{f.pct}%</small></button>)}</div></div>}</section>
        </div>
        <section className="v3-folha v3-ca-folha v3-fn-bloco" aria-label={G.titulo}><div className="v3-fl-cab"><h2>{G.titulo}</h2></div><p className="v3-cl-apoio">{G.frase}</p>
          <Linhas descricao={G.descricao} marca={G.hoje} altura={120} rotulos={G.anterior.length >= G.atual.length ? G.anterior.map((_, i) => String(i + 1)) : G.atual.map((_, i) => String(i + 1))} series={[{ nome: H.soMes(mes), cor: 'tinta', valores: G.atual }, { nome: 'mês anterior', cor: 'rotulo', tracejada: true, valores: G.anterior }]} /></section>
      </motion.div>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="O que pede decisão">
        <div className="v3-borda-luz v3-acao" role="status" aria-label="Vorcaro · Tesouraria"><div className="v3-borda-luz-dentro v3-guia"><small>VORCARO · tesouraria</small><div className="v3-guia-frase"><b>{F.texto}</b></div>
          {F.botao && <span className="v3-fl-botoes"><button type="button" className="v3-botao" data-tipo="claro" onClick={() => irFin({ aba: F.aba || 'fin_movimento', chip: F.chip, sub: F.sub })}>{F.botao}</button></span>}</div></div>
        {parado && <section className="v3-folha v3-cq-bloco" aria-label="Extrato parado"><header><h2 data-tom="perigo">{parado.titulo}</h2></header><p className="v3-cl-apoio">{parado.texto}</p><button type="button" className="v3-cq-item" onClick={() => irFin({ aba: 'fin_movimento', chip: 'todos' })}><span><b>Importar extrato</b></span><small>no Movimento</small></button>
          <details className="v3-fn-passos"><summary>Como exportar</summary><ol>{H.passosDoExtrato(parado.apartir).map((p) => <li key={p}>{p}</li>)}</ol><p>O nome do menu pode mudar um pouco no Santander; o arquivo certo é o extrato da conta corrente, não a fatura do cartão.</p></details></section>}
        <section className="v3-folha v3-cq-bloco" aria-label="Pontos de atenção"><header><h2>Pontos de atenção</h2><small>{P.length || ''}</small></header>
          {!P.length ? <p className="v3-cq-estado">Nada pedindo atenção.</p> : P.map((p) => <button key={p.chave} type="button" className="v3-fn-ponto" onClick={() => irFin(p.destino)}><i data-g={p.roxo ? 'vale' : p.g >= 2 ? 'alto' : 'medio'} aria-hidden="true" /><span><b>{p.rot}</b>{p.det && <small>{p.det}</small>}</span><em className="v3-num">{p.valor || '›'}</em></button>)}</section>
      </motion.aside>

      {V && <Janela titulo={`De onde vem · ${V.titulo}`} sub={`${V.sub} · ${V.periodo}`} largura={560} aoFechar={() => setHud('')}>
        <div className="v3-fn-hud"><small>Por categoria</small>{!V.categorias.length ? <p className="v3-cq-estado">Nada neste período.</p> : V.categorias.map((c) => <div key={c.id}><span><b>{c.nome}</b><small>{c.sub}</small></span><em className="v3-num">{c.valor}</em><small className="v3-num">{c.pct}</small></div>)}
          <small>Cada lançamento, do maior para o menor</small>{V.linhas.map((x) => <button key={x.chave} type="button" onClick={() => { setHud(''); irFin({ aba: 'fin_movimento', chip: 'todos', lancamento: x.id }); }}><span><b>{x.nome}</b><small>{x.sub}</small></span><em className="v3-num">{x.valor}</em></button>)}{V.mais && <p className="v3-cl-apoio">{V.mais}</p>}</div>
        {V.grupo && <p className="v3-fo-pe"><button type="button" className="v3-botao" data-tipo="claro" onClick={() => { setHud(''); irFin({ aba: 'fin_movimento', chip: 'todos', grupo: V.grupo }); }}>Ver {V.grupo} no Movimento</button></p>}</Janela>}
    </motion.section>
  );
}
