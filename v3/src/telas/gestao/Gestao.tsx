// GESTÃO › VISÃO GERAL (rota `gestao`; inventário v3/inventario/gestao-visao-diario-performance.md, Parte A). Nesta
// parte: as seis vistas de produção (Agora, Semana, Clientes, Carteiras, Time, Histórico e projeção) e a lista por trás
// de cada número. As contas são as do motor oficial (regras/gestao.ts sobre VybeDono.calcular); aqui só se desenha.
// A vista Agência (os cartões por área, com dinheiro e comercial) e os bots do prédio estão em ./Agencia.tsx.
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { irPara } from '../../casca/rota';
import { useClientes } from '../../dados/clientes';
import { usePecas } from '../../dados/pecas';
import { useHoje, useMinuto } from '../../dados/relogio';
import { cascata, chega } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import type { PecaDaLista } from '../../regras/dono.ts';
import * as G from '../../regras/gestao.ts';
import { abrirFicha } from '../clientes/fichaAberta';
import { Barras } from '../financas/Graficos';
import { abrirPeca } from '../peca/aberta';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import './gestao.css';
import { tomarVista } from './vista';
import { Agencia, Bots, PeriodoDoTopo } from './Agencia';
import { frase as fraseDaAgencia, periodoInicial, type Periodo } from '../../regras/gestaoAgencia.ts';

type Abrir = (chave: string) => void;
const Nums = ({ itens, abrir }: { itens: G.Numero[]; abrir: Abrir }) => (<div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: itens.length }}>{itens.map((n) => { const dentro = <><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}{n.de && <i>{n.de}</i>}</b><span>{n.sub}</span></>;
  return n.espiar ? <button key={n.id} type="button" className="v3-folha v3-fo-num" title="Ver a lista" onClick={() => abrir(n.espiar!)}>{dentro}</button> : <div key={n.id} className="v3-folha v3-fo-num">{dentro}</div>; })}</div>);
const Bloco = ({ titulo, sub, children }: { titulo: string; sub?: string; children: React.ReactNode }) => <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label={titulo}><header><h2>{titulo}</h2>{sub && <small>{sub}</small>}</header>{children}</section>;
function Deitadas({ itens, vazio, abrir }: { itens: G.Barra[]; vazio: string; abrir: Abrir }) {
  if (!itens.length) return <p className="v3-cq-estado">{vazio}</p>;
  return (<div className="v3-ge-deitadas" role="list">{itens.map((b) => { const dentro = <><span><b>{b.nome}</b>{b.sub && <small>{b.sub}</small>}</span><i><i data-tom={b.tom || undefined} style={{ width: `${b.pct}%` }} />{b.marca != null && <u style={{ left: `${Math.min(100, b.marca)}%` }} />}</i><em className="v3-num">{b.valor}</em></>;
    return b.espiar || b.cliente ? <button key={b.chave} type="button" role="listitem" onClick={() => (b.espiar ? abrir(b.espiar) : abrirFicha(b.cliente!))}>{dentro}</button> : <div key={b.chave} role="listitem">{dentro}</div>; })}</div>);
}
const LinhaDaPeca = ({ p, hoje }: { p: PecaDaLista; hoje: string }) => { const q = G.quandoDaPeca(p, hoje); return <button type="button" className="v3-ge-peca" onClick={() => abrirPeca(String(p.id))}><Logo nome={p.cliente || ''} className="v3-ge-logo" /><span><b>{p.nome}</b><small>{[p.cliente, p.status].filter(Boolean).join(' · ')}</small></span><em data-tom={q.vencida ? 'perigo' : undefined}>{q.texto}</em></button>; };

export default function Gestao() {
  const { pecas, pessoas, pronto } = usePecas(), cadastro = useClientes(), hoje = useHoje(), minuto = useMinuto();
  const [vista, setVista] = useState(() => G.vistaValida(tomarVista())), [sem, setSem] = useState<G.SemanaEscolhida>({ campo: 'veiculacao', passo: 0 }), [aberta, setAberta] = useState(''), [ajuda, setAjuda] = useState(false), [per, setPer] = useState<Periodo>(() => periodoInicial(hoje));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- o minuto e o dia refazem a conta, como a tela atual
  const N = useMemo(() => G.numeros(pecas, cadastro, pessoas, new Date(), sem), [pecas, cadastro, pessoas, sem, hoje, minuto]);
  const lista = useMemo(() => (aberta && N ? G.espiar(aberta, N, pecas) : null), [aberta, N, pecas]);
  const abrir: Abrir = (chave) => setAberta(chave);

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge" variants={cascata()} initial="fora" animate="dentro" aria-label="Gestão: Visão geral">
      <motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>{G.TITULOS[vista]}</h1><p>{!N ? 'Gestão da Vybe' : vista === 'agencia' ? fraseDaAgencia(N, per) : G.frase(N)}</p></div>
        <div className="v3-hoje-topo-lado">{vista === 'agencia' && <PeriodoDoTopo per={per} setPer={setPer} hoje={hoje} />}<button type="button" className="v3-botao" onClick={() => irPara('performance')}>Performance</button><button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}>Como funciona</button></div></motion.header>
      <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{G.AJUDA}</p></div>}
        <nav className="v3-an-subs" aria-label="Vistas da Gestão"><p className="v3-seg" role="tablist">{G.VISTAS.map(([id, nome]) => <button key={id} type="button" role="tab" aria-selected={vista === id} onClick={() => setVista(id)}>{vista === id && <span className="v3-seg-marca" />}<span>{nome}</span></button>)}</p></nav>
        {!N ? <section className="v3-folha v3-cq-bloco"><p className="v3-cq-estado">{pronto ? G.SEM_PECAS : 'Lendo as peças da produção…'}</p></section>
        : vista === 'agencia' ? <Agencia N={N} per={per} hoje={hoje} pecas={pecas} abrir={abrir} irVista={setVista} /> : vista === 'agora' ? <Agora N={N} hoje={hoje} abrir={abrir} irSemana={() => setVista('semana')} /> : vista === 'semana' ? <Semana N={N} sem={sem} setSem={setSem} abrir={abrir} /> : vista === 'clientes' ? <Clientes N={N} abrir={abrir} />
        : vista === 'carteiras' ? <Carteiras N={N} abrir={abrir} /> : vista === 'time' ? <Time N={N} abrir={abrir} /> : <Historico N={N} />}
      </motion.div>
      {lista && N && <ListaAberta key={aberta} lista={lista} hoje={hoje} aoFechar={() => setAberta('')} />}
    </motion.section>
  );
}

function ListaAberta({ lista, hoje, aoFechar }: { lista: G.Lista; hoje: string; aoFechar: () => void }) {
  const [aba, setAba] = useState(0), itens = lista.abas ? lista.abas[Math.min(aba, lista.abas.length - 1)].itens : lista.itens || [], total = lista.abas ? lista.abas.reduce((t, a) => t + a.itens.length, 0) : itens.length;
  return (<Janela titulo={`${total} · ${lista.titulo}`} sub={lista.apoio} aoFechar={aoFechar} pe={<span className="v3-ge-conta">{lista.abas ? `${itens.length} de ${total}` : `${total} ${total === 1 ? 'item' : 'itens'}`}{lista.ordem ? ` · ${lista.ordem}` : ''}</span>}>
    {lista.abas && <p className="v3-seg v3-ge-abas" role="tablist">{lista.abas.map((a, i) => <button key={a.nome} type="button" role="tab" aria-selected={aba === i} onClick={() => setAba(i)}>{aba === i && <span className="v3-seg-marca" />}<span>{a.nome} · {a.itens.length}</span></button>)}</p>}
    {!itens.length ? <p className="v3-cq-estado">{lista.vazio}</p> : <div className="v3-ge-lista">{itens.map((i, k) => (i.peca ? <LinhaDaPeca key={`${i.peca.id}:${k}`} p={i.peca} hoje={hoje} />
      : <button key={`${i.cliente}:${k}`} type="button" className="v3-ge-peca" onClick={() => { aoFechar(); abrirFicha(i.cliente!); }}><Logo nome={i.cliente || ''} className="v3-ge-logo" /><span><b>{i.cliente}</b>{i.sub && <small>{i.sub}</small>}</span>{i.direita && <em data-tom={i.tom || undefined}>{i.direita}</em>}</button>))}</div>}</Janela>);
}

function Agora({ N, hoje, abrir, irSemana }: { N: G.Tudo; hoje: string; abrir: Abrir; irSemana: () => void }) {
  const A = G.agora(N);
  return (<><Nums itens={A.numeros} abrir={abrir} />
    <div className="v3-fn-par"><Bloco titulo="O que pede ação agora" sub="do mais grave ao menos grave">{!A.alertas.length ? <p className="v3-cq-estado">Sem alertas agora.</p> : <div className="v3-ge-alertas">{A.alertas.map((a) => <button key={a.chave} type="button" data-tom={a.tom || undefined} onClick={() => (a.semana ? irSemana() : abrir(a.chave))}><i />{a.texto}</button>)}</div>}</Bloco>
      <Bloco titulo="Onde trava" sub="peças paradas por status, a pior primeiro"><Deitadas itens={A.trava} vazio="Nada parado na janela de produção." abrir={abrir} /></Bloco></div>
    <div className="v3-fn-par v3-ge-meio"><Bloco titulo="Atrasos por pessoa" sub="atrasadas e risco de furo de cada um"><Deitadas itens={A.porPessoa} vazio="Ninguém com atraso ou risco." abrir={abrir} /></Bloco><Bloco titulo="Atrasos por cliente" sub="atrasadas e risco de furo por cliente"><Deitadas itens={A.porCliente} vazio="Nenhum cliente com atraso ou risco." abrir={abrir} /></Bloco></div>
    <div className="v3-ge-tres">{A.listas.map((l) => <Bloco key={l.titulo} titulo={l.titulo} sub={l.sub}>{!l.itens.length ? <p className="v3-cq-estado">{l.vazio}</p> : <div className="v3-ge-lista">{l.itens.slice(0, 8).map((p) => <LinhaDaPeca key={p.id} p={p} hoje={hoje} />)}{l.itens.length > 8 && <button type="button" className="v3-dm-link" onClick={() => abrir(l.espiar)}>ver as {l.itens.length}</button>}</div>}</Bloco>)}</div></>);
}

function Semana({ N, sem, setSem, abrir }: { N: G.Tudo; sem: G.SemanaEscolhida; setSem: (s: G.SemanaEscolhida) => void; abrir: Abrir }) {
  const S = G.semana(N, sem);
  return (<><Nums itens={S.numeros} abrir={abrir} />
    <Bloco titulo={S.grafico.titulo} sub={S.grafico.sub}>
      <p className="v3-ge-controles"><span className="v3-seg" role="group" aria-label="Data do gráfico">{(['prazo', 'veiculacao'] as const).map((c) => <button key={c} type="button" aria-pressed={sem.campo === c} onClick={() => setSem({ ...sem, campo: c })}>{sem.campo === c && <span className="v3-seg-marca" />}<span>{c === 'prazo' ? 'Prazo' : 'Veiculação'}</span></button>)}</span>
        <span className="v3-ge-passo"><button type="button" className="v3-ficha" aria-label="Semana anterior" onClick={() => setSem({ ...sem, passo: sem.passo - 1 })}>‹</button><b className="v3-num">{S.grafico.intervalo}</b><button type="button" className="v3-ficha" aria-label="Próxima semana" onClick={() => setSem({ ...sem, passo: sem.passo + 1 })}>›</button>{sem.passo !== 0 && <button type="button" className="v3-botao" onClick={() => setSem({ ...sem, passo: 0 })}>Atual</button>}</span></p>
      <div className="v3-ge-dias" role="img" aria-label={`${S.grafico.titulo}: ${S.grafico.dias.map((d) => `${d.rotulo}, ${d.previstas} previstas e ${d.entregues} entregues`).join('; ')}`}>{S.grafico.dias.map((d) => <div key={d.dia} data-hoje={d.hoje || undefined}><span><i style={{ height: `${d.hPrev}%` }}><b>{d.previstas || ''}</b></i><i data-entregue="" style={{ height: `${d.hEnt}%` }}><b>{d.entregues || ''}</b></i></span><small>{d.rotulo}</small></div>)}</div>
      <p className="v3-ge-legenda"><i />previstas <i data-entregue="" />entregues no dia</p></Bloco>
    <div className="v3-fn-par v3-ge-meio"><Bloco titulo="Posts por cliente nesta semana" sub={`a marca é a meta de ${S.meta}; os mais longe da meta primeiro`}><Deitadas itens={S.estaSemana} vazio="Sem clientes ativos." abrir={abrir} /></Bloco><Bloco titulo="Próxima semana" sub={`posts já previstos por cliente (meta ${S.meta})`}><Deitadas itens={S.proxima} vazio="Sem clientes ativos." abrir={abrir} /></Bloco></div>
    <Bloco titulo="Sem planejamento" sub={S.fontePlanejamento}>{!S.semPlanejamento.length ? <p className="v3-cq-estado">Todos com planejamento.</p> : <p className="v3-fo-fichas">{S.semPlanejamento.map((c) => <button key={c} type="button" className="v3-ficha" onClick={() => abrirFicha(c)}>{c}</button>)}</p>}</Bloco></>);
}

function Clientes({ N, abrir }: { N: G.Tudo; abrir: Abrir }) {
  const C = G.clientes(N);
  return (<><Nums itens={C.numeros} abrir={abrir} />
    <div className="v3-fn-par v3-ge-meio"><Bloco titulo="Produção por cliente" sub="quantos em cada situação"><Deitadas itens={C.porSaude} vazio="Sem clientes ativos." abrir={abrir} /></Bloco><Bloco titulo="Peças abertas por cliente" sub="os 8 com mais peças"><Deitadas itens={C.abertas} vazio="Nenhuma peça aberta." abrir={abrir} /></Bloco></div>
    <Bloco titulo="Todos os clientes" sub="o pior primeiro; toque na linha para abrir a ficha"><table className="v3-an-tab v3-ge-tab"><thead><tr><th>Cliente</th><th>Saúde</th><th>Abertas</th><th>Atrasadas</th><th>Risco</th><th>Semana</th><th>Próx.</th><th>Planej.</th><th>Por quê</th></tr></thead>
      <tbody>{C.tabela.map((c) => <tr key={c.cliente}><th><button type="button" className="v3-dm-link" onClick={() => abrirFicha(c.cliente)}>{c.cliente}</button></th><td><em className="v3-ta-selo" data-tom={c.tom}>{c.saude}</em></td><td>{c.abertas}</td><td>{c.atrasadas ? <button type="button" className="v3-dm-link" data-tom="perigo" onClick={() => abrir(`cliente:${c.cliente}`)}>{c.atrasadas}</button> : 0}</td><td>{c.risco ? <button type="button" className="v3-dm-link" onClick={() => abrir(`cliente:${c.cliente}`)}>{c.risco}</button> : 0}</td><td data-tom={c.semanaBaixa ? 'alerta' : undefined}>{c.semana}</td><td>{c.prox}</td><td>{c.plan}</td><td>{c.porque}</td></tr>)}</tbody></table></Bloco></>);
}

function Carteiras({ N, abrir }: { N: G.Tudo; abrir: Abrir }) {
  const K = G.carteiras(N);
  return (<>{K.aviso && <p className="v3-folha v3-fn-nota" data-tipo="aviso">{K.aviso}</p>}<Nums itens={K.numeros} abrir={abrir} />
    <div className="v3-fn-par v3-ge-meio"><Bloco titulo="Entregas da semana por head" sub="só Finalizado, das previstas da semana"><Deitadas itens={K.entregas} vazio="Sem carteiras." abrir={abrir} /></Bloco><Bloco titulo="Peças por head" sub="abertas, atrasadas e em risco"><Deitadas itens={K.pecas} vazio="Sem carteiras." abrir={abrir} /></Bloco></div>
    <Bloco titulo="Carteiras por head"><table className="v3-an-tab v3-ge-tab"><thead><tr><th>Head</th><th>Contas</th><th>Saúde</th><th>Abertas</th><th>Atrasadas</th><th>Risco</th><th>Semana</th></tr></thead>
      <tbody>{K.tabela.map((h) => <tr key={h.head}><th><button type="button" className="v3-dm-link" onClick={() => abrir(`carteira:${h.head}`)}>{h.head}</button></th><td>{h.contas}</td><td>{h.saude.length ? h.saude.map((s) => <em key={s.texto} className="v3-ta-selo" data-tom={s.tom}>{s.texto}</em>) : '—'}</td><td>{h.abertas}</td><td>{h.atrasadas ? <button type="button" className="v3-dm-link" data-tom="perigo" onClick={() => abrir(`head:${h.head}`)}>{h.atrasadas}</button> : 0}</td><td>{h.risco}</td><td>{h.semana}</td></tr>)}</tbody></table></Bloco></>);
}

function Time({ N, abrir }: { N: G.Tudo; abrir: Abrir }) {
  const T = G.time(N);
  return (<><Nums itens={T.numeros} abrir={abrir} />
    <div className="v3-fn-par v3-ge-meio"><Bloco titulo="Carga por pessoa" sub="peças abertas"><Deitadas itens={T.carga} vazio="Ninguém com peça aberta." abrir={abrir} /></Bloco><Bloco titulo="Entregues em 7 dias"><Deitadas itens={T.entregues} vazio="Sem entregas nos últimos 7 dias." abrir={abrir} /></Bloco></div>
    <Bloco titulo="Time"><table className="v3-an-tab v3-ge-tab"><thead><tr><th>Pessoa</th><th>Abertas</th><th>Atrasadas</th><th>Risco</th><th>Entregues 7d</th><th>Parado (med.)</th><th>O que cobrar</th></tr></thead>
      <tbody>{T.tabela.map((t) => <tr key={t.id}><th><button type="button" className="v3-dm-link" onClick={() => abrir(`pessoa:${t.id}`)}>{t.pessoa}</button></th><td>{t.abertas}</td><td data-tom={t.atrasadas ? 'perigo' : undefined}>{t.atrasadas}</td><td>{t.risco}</td><td>{t.entregues}</td><td>{t.parado}</td><td>{t.cobrar}</td></tr>)}</tbody></table></Bloco>
    <Bots /></>);
}

function Historico({ N }: { N: G.Tudo }) {
  const H = G.historico(N);
  return (<><Nums itens={H.numeros} abrir={() => undefined} />
    <Bloco titulo={H.grafico.titulo} sub={`mediana de ${H.grafico.mediana} por semana`}><Barras series={H.grafico.series} rotulos={H.grafico.rotulos} descricao={H.grafico.titulo} altura={170} /></Bloco>
    <div className="v3-fn-par v3-ge-meio"><Bloco titulo="No prazo × entregues com atraso" sub="por semana"><Barras empilhar series={H.prazo.series} rotulos={H.prazo.rotulos} descricao="Entregas no prazo e com atraso, por semana" /></Bloco>
      <Bloco titulo="Semana a semana"><table className="v3-an-tab v3-ge-tab"><thead><tr><th>Semana</th><th>Previstas</th><th>Entregues</th><th>No prazo</th><th>Com atraso</th></tr></thead><tbody>{H.tabela.map((s) => <tr key={s.semana}><th>{s.semana}</th><td>{s.previstas}</td><td>{s.entregues}</td><td>{s.noPrazo}</td><td data-tom={s.comAtraso ? 'alerta' : undefined}>{s.comAtraso}</td></tr>)}</tbody></table></Bloco></div></>);
}
