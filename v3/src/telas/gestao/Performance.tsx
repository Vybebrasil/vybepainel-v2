// GESTÃO › PERFORMANCE (rota `performance`; inventário v3/inventario/gestao-visao-diario-performance.md §19 e §20):
// quatro números, onde a fila está (por etapa), o que pede ação, entregas por semana, o cartão do Heitor e as tabelas
// por departamento, formato, pessoa e cliente. As contas são do motor do sistema atual (regras/performance.ts).
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { usePecas } from '../../dados/pecas';
import { useHoje, useMinuto } from '../../dados/relogio';
import { irPara } from '../../casca/rota';
import { cascata, chega } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import type { Peca } from '../../regras/fila.ts';
import { quandoDaPeca } from '../../regras/gestao.ts';
import * as P from '../../regras/performance.ts';
import { Barras, LinhasZero } from '../financas/Graficos';
import { abrirPeca } from '../peca/aberta';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import './gestao.css';
import { irParaVista } from './vista';

type Abrir = (chave: string) => void;
const diasGuardados = () => { try { return P.diasValidos(localStorage.getItem(P.CHAVE_DOS_DIAS)); } catch { return 30; } };
const Num = ({ n, abrir }: { n: P.Numero; abrir: Abrir }) => { const dentro = <><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}{n.de && <i>{n.de}</i>}</b><span>{n.sub}</span></>; return n.lista ? <button type="button" className="v3-folha v3-fo-num" title="Ver as peças" onClick={() => abrir(n.lista!)}>{dentro}</button> : <div className="v3-folha v3-fo-num">{dentro}</div>; };

export default function Performance() {
  const { pecas, pessoas, pronto } = usePecas(), hoje = useHoje(), minuto = useMinuto();
  const [dias, setDias] = useState(diasGuardados), [vista, setVista] = useState<'painel' | 'tabelas'>('painel'), [todas, setTodas] = useState(false), [etapa, setEtapa] = useState(''), [aberta, setAberta] = useState(''), [ajuda, setAjuda] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- o minuto refaz a conta, como a tela atual
  const X = useMemo(() => (pronto ? P.calcular(pecas, pessoas, hoje, dias) : null), [pronto, pecas, pessoas, hoje, dias, minuto]);
  const lista = useMemo(() => (aberta && X ? P.lista(aberta, X, pecas) : null), [aberta, X, pecas]);
  const trocarDias = (d: number) => { setDias(d); try { localStorage.setItem(P.CHAVE_DOS_DIAS, String(d)); } catch { /* sem guardar */ } };

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-pf" variants={cascata()} initial="fora" animate="dentro" aria-label="Gestão: Performance">
      <motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Performance</h1><p>{X ? P.frase(X, new Date()) : 'a operação inteira'}</p></div>
        <div className="v3-hoje-topo-lado"><span className="v3-seg" role="group" aria-label="Período">{P.PERIODOS.map(([d, nome]) => <button key={d} type="button" aria-pressed={dias === d} onClick={() => trocarDias(d)}>{dias === d && <span className="v3-seg-marca" />}<span>{nome}</span></button>)}</span>
          <button type="button" className="v3-botao" aria-pressed={vista === 'tabelas'} onClick={() => setVista(vista === 'tabelas' ? 'painel' : 'tabelas')}>{vista === 'tabelas' ? 'Voltar para o painel' : 'Tabelas'}</button><button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}>Como funciona</button></div></motion.header>
      <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b>{P.AJUDA.map((t) => <p key={t}>{t}</p>)}</div>}
        {!X ? <section className="v3-folha v3-cq-bloco"><p className="v3-cq-estado">Lendo as peças da produção…</p></section>
        : vista === 'tabelas' ? <Tabelas X={X} abrir={setAberta} /> : <Painel X={X} abrir={setAberta} todas={todas} setTodas={setTodas} etapa={etapa} setEtapa={setEtapa} trocarDias={trocarDias} verTabelas={() => setVista('tabelas')} />}
      </motion.div>
      {lista && <Janela key={aberta} titulo={`${lista.itens.length} · ${lista.titulo}`} sub={lista.apoio} aoFechar={() => setAberta('')}>{!lista.itens.length ? <p className="v3-cq-estado">Nada aqui.</p> : <div className="v3-ge-lista">{lista.itens.map((p) => <LinhaDaPeca key={p.id} p={p} hoje={hoje} />)}</div>}</Janela>}
    </motion.section>
  );
}
const LinhaDaPeca = ({ p, hoje }: { p: Peca; hoje: string }) => { const q = quandoDaPeca({ id: String(p.id), nome: p.nome, veiculacao_iso: p.veiculacao_iso, prazo_iso: p.prazo_iso }, hoje); return <button type="button" className="v3-ge-peca" onClick={() => abrirPeca(String(p.id))}><Logo nome={p.cliente || ''} className="v3-ge-logo" /><span><b>{p.nome}</b><small>{[p.cliente, p.status, p.responsaveis.join(', ')].filter(Boolean).join(' · ')}</small></span><em data-tom={q.vencida ? 'perigo' : undefined}>{q.texto}</em></button>; };

function Painel({ X, abrir, todas, setTodas, etapa, setEtapa, trocarDias, verTabelas }: { X: P.Perf; abrir: Abrir; todas: boolean; setTodas: (v: boolean) => void; etapa: string; setEtapa: (s: string) => void; trocarDias: (d: number) => void; verTabelas: () => void }) {
  const N = P.numeros(X), E = P.etapas(X, todas, etapa), A = P.pedeAcao(X), G = P.entregas(X), H = P.heitor(X);
  return (<div className="v3-ge-agencia">
    <div className="v3-pf-meio">
      <div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 4 }}>{N.map((n) => <Num key={n.id} n={n} abrir={abrir} />)}</div>
      <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Onde a fila está"><header><h2>Onde a fila está</h2><small>peças por etapa</small></header>
        {!E.linhas.length ? <p className="v3-cq-estado">{E.vazio}</p> : <><div className="v3-pf-etapas" role="list"><p className="v3-pf-cab" aria-hidden="true"><span>Etapa</span><span>Peças na etapa</span><span>Atrasadas</span></p>
          {E.linhas.map((l) => <p key={l.status} role="listitem" data-escolhida={l.escolhida || undefined}><span><i style={l.cor ? { background: l.cor } : undefined} />{l.status}</span><span><i><i style={{ width: `${l.barra}%` }} /></i><button type="button" className="v3-dm-link v3-num" title="Ver as peças" onClick={() => abrir(`etapa|${l.status}`)}>{l.qtd}</button></span>
            <span>{l.atrasadas ? <button type="button" className="v3-dm-link" data-tom="perigo" title="Ver por cliente" onClick={() => setEtapa(l.status)}>{l.atrasoTexto}</button> : <small>{l.atrasoTexto}</small>}</span></p>)}</div>
          {E.mais && <p><button type="button" className="v3-dm-link" onClick={() => setTodas(!todas)}>{E.mais}</button></p>}
          {E.pe ? <p className="v3-an-porque"><small>{E.pe.titulo}</small> {E.pe.clientes.map((c) => `${c.cliente} (${c.texto})`).join(' · ')}{E.pe.mais ? ` ${E.pe.mais}` : ''} <button type="button" className="v3-dm-link" onClick={() => abrir(E.pe!.lista)}>{E.pe.botao}</button></p> : E.vazio && <p className="v3-cl-apoio">{E.vazio}</p>}</>}</section>
      <div className="v3-fn-par v3-ge-meio">
        <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Pede ação"><header><h2>Pede ação</h2><small>trava antes de produzir</small></header>
          {!A.linhas.length ? <p className="v3-cq-estado">{A.vazio}</p> : <div className="v3-pf-travas">{A.linhas.map((l) => <p key={l.chave}><b className="v3-num" data-tom={l.tom}>{l.n}</b><span><b>{l.titulo}</b><small>{l.apoio}</small></span><button type="button" className="v3-botao" onClick={() => abrir(l.lista)}>{l.botao}</button></p>)}</div>}
          {A.zerados && <p className="v3-cl-apoio">{A.zerados}</p>}
          {A.saber.length > 0 && <p className="v3-cl-apoio">Para saber: {A.saber.map((s, i) => <span key={s.titulo}>{i > 0 && ' · '}<button type="button" className="v3-dm-link" onClick={() => abrir(s.lista)}>{s.n} {s.titulo.toLowerCase()}</button> ({s.apoio})</span>)}</p>}</section>
        <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Entregas por semana"><header><h2>Entregas por semana</h2><button type="button" className="v3-dm-link" onClick={() => trocarDias(G.trocar.dias)}>{G.trocar.texto}</button></header>
          {G.grafico ? <LinhasZero series={G.grafico.series} rotulos={G.grafico.rotulos} descricao="Entregues e cadastradas por semana" altura={130} /> : <p className="v3-cq-estado">{G.vazio}</p>}
          <p className="v3-pf-pe">{G.pe.map((x) => (x.lista ? <button key={x.rotulo} type="button" className="v3-dm-link" onClick={() => abrir(x.lista)}>{x.rotulo}</button> : <span key={x.rotulo}>{x.rotulo}</span>))}</p>{G.nota && <p className="v3-cl-apoio">{G.nota}</p>}</section>
      </div>
    </div>
    <aside className="v3-ge-consulta" aria-label="O Heitor e outras leituras">
      <section className="v3-borda-luz v3-acao" aria-label={H.rotulo}><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>{H.rotulo}</small><p>{H.numero && <b className="v3-num">{H.numero}</b>}<span>{H.frase}</span></p><p className="v3-ge-apoio">{H.apoio}</p>
        <p className="v3-ge-botoes">{H.botao && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrir(H.lista)}>{H.botao}</button>}{H.numero && <button type="button" className="v3-botao" onClick={verTabelas}>Ver por cliente</button>}</p></div></section>
      <section className="v3-folha v3-cq-bloco" aria-label="Outras leituras"><header><h2>Outras leituras</h2></header>{P.LEITURAS.map((x) => <button key={x.nome} type="button" className="v3-cq-item" onClick={() => irParaVista(x.vista)}><span><b>{x.nome}</b></span><small>{x.sub}</small></button>)}
        <button type="button" className="v3-cq-item" onClick={verTabelas}><span><b>Tabelas</b></span><small>por pessoa e cliente</small></button></section>
      <section className="v3-folha v3-cq-bloco" aria-label="As pessoas"><header><h2>As pessoas</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('produtividade')}><span><b>Produtividade</b></span><small>fica em Recursos Humanos</small></button></section>
    </aside></div>);
}

function Tabelas({ X, abrir }: { X: P.Perf; abrir: Abrir }) {
  const T = P.tabelas(X), cel = (n: number, chave: string, qual: string, tom?: string) => (n ? <button type="button" className="v3-dm-link" data-tom={tom} onClick={() => abrir(`${chave}|${qual}`)}>{n}</button> : 0);
  const barras = (l: { nome: string; valor: string; sub: string; pct: number; tom: string }[], vazio: string) => (!l.length ? <p className="v3-cq-estado">{vazio}</p> : <div className="v3-ge-deitadas">{l.map((b) => <div key={b.nome}><span><b>{b.nome}</b>{b.sub && <small>{b.sub}</small>}</span><i><i data-tom={b.tom || undefined} style={{ width: `${b.pct}%` }} /></i><em className="v3-num">{b.valor}</em></div>)}</div>);
  return (<><div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 3 }}>{T.numeros.map((n) => <Num key={n.id} n={n} abrir={abrir} />)}</div>
    <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Entregas e cadastros por semana"><header><h2>Entregas e cadastros por semana</h2></header>{T.semanas ? <Barras series={T.semanas.series} rotulos={T.semanas.rotulos} descricao="No prazo, depois da data e cadastradas por semana" /> : <p className="v3-cq-estado">Sem dados no período.</p>}</section>
    <div className="v3-fn-par v3-ge-meio"><section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Por departamento"><header><h2>Por departamento</h2></header>{barras(T.departamentos, 'Sem dados no período.')}</section><section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Por formato"><header><h2>Por formato</h2><small>entregues e tempo até a entrega</small></header>{barras(T.formatos, 'Sem entregas no período.')}</section></div>
    {T.tabelas.map((t) => <section key={t.titulo} className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label={t.titulo}><header><h2>{t.titulo}</h2></header>
      {!t.linhas.length ? <p className="v3-cq-estado">Sem dados no período.</p> : <table className="v3-an-tab v3-pf-tab"><thead><tr><th>{t.coluna}</th><th>Entregues</th><th>No prazo</th><th>Tempo (med.)</th><th>Abertas</th><th>Atrasadas</th><th>Paradas 3d+</th><th>Em alteração</th></tr></thead>
        <tbody>{t.linhas.map((l) => <tr key={l.chave}><th>{l.nome}</th><td>{cel(l.entregues, l.chave, 'entregues')}</td><td>{l.noPrazo}</td><td>{l.tempo}</td><td>{cel(l.abertas, l.chave, 'abertas')}</td><td>{cel(l.atrasadas, l.chave, 'atrasadas', 'perigo')}</td><td>{l.paradas}</td><td>{l.alteracao}</td></tr>)}</tbody></table>}</section>)}</>);
}
