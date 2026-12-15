// MÍDIA (rota `midia`; inventário v3/inventario/midia.md): a carteira de mídia dos clientes, com o Ícaro. Só dos
// donos. Aqui: a visão Hoje (a rotina com os checks), a visão Carteira (a lista), os quatro números e a
// lateral; a ficha do cliente está em Ficha.tsx. Os textos e as contas estão em regras/midia.ts e midiaFicha.ts.
import { motion } from 'motion/react';
import { useState } from 'react';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { ROTA_DA_MIDIA, esquecerOsMetas, tentarDeNovo, useMetas } from '../../dados/midia';
import { useSessao } from '../../dados/sessao';
import { cascata, chega } from '../../motor/movimento';
import * as M from '../../regras/midia.ts';
import type { Aba } from '../../regras/midiaFicha.ts';
import { Ficha, LadoDaFicha } from './Ficha';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import '../gestao/gestao.css';
import './midia.css';

const COLUNAS = ['Investido', 'Resultado', 'Custo por resultado', 'Frequência', 'Principal alerta'];

export default function Midia() {
  const { estado } = useSessao(), dono = Boolean(estado.fase === 'dentro' && estado.pessoa.dono);
  const lida = useConsulta<M.Carteira>(dono ? `${ROTA_DA_MIDIA}&acao=carteira` : null, { validade: 600_000 }), rot = useConsulta<M.Rotina>(dono ? `${ROTA_DA_MIDIA}&acao=rotina` : null, { validade: 60_000 });
  const [visao, setVisao] = useState<'hoje' | 'carteira'>('hoje'), [dias, setDias] = useState(7), [busca, setBusca] = useState(''), [filtro, setFiltro] = useState('todos'), [ordem, setOrdem] = useState('atencao'), [conectar, setConectar] = useState(false), [marcando, setMarcando] = useState<string[]>([]), [erroDoCheck, setErroDoCheck] = useState(''), [ficha, setFicha] = useState<{ id: string; aba: Aba } | null>(null);
  const C = lida.dados || {}, cs = C.clientes || [], hubUrl = /^https:\/\//.test(C.hub_url || '') ? C.hub_url!.replace(/\/$/, '') : 'https://vybehub.vercel.app', { mapa, mapa7 } = useMetas(lida.dados?.clientes, dias, C.hub_ativo !== false);
  const atualizar = () => { esquecerOsMetas(); lida.recarregar(); rot.recarregar(); };
  const R = rot.dados, I = M.itens(cs, mapa7, R), hub = lida.dados ? M.hubFora(C, mapa) : '', P = M.progresso(I), k7 = M.lendo(cs, mapa7), k = M.lendo(cs, mapa);
  // O check só muda na tela depois que o servidor confirma; a rotina é relida (os contadores e os 7 dias vêm de lá).
  const marcar = async (i: M.Item) => { if (marcando.includes(i.id)) return; setMarcando((l) => [...l, i.id]); setErroDoCheck(''); try { await pedir(ROTA_DA_MIDIA, { method: 'POST', body: JSON.stringify(M.corpoDoCheck(i)) }); rot.recarregar(); } catch (x) { setErroDoCheck(M.erroDoCheck(i, mensagemDe(x) || 'o painel não respondeu')); } finally { setMarcando((l) => l.filter((y) => y !== i.id)); } };

  const topo = (<motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Mídia</h1><p>{!dono ? 'só donos' : !lida.dados ? (lida.erro ? 'não foi possível buscar' : 'buscando os clientes') : M.subtitulo(cs, mapa, mapa7, dias)}</p></div>
    {dono && <div className="v3-hoje-topo-lado"><span className="v3-seg" role="radiogroup" aria-label="Visão">{([['hoje', `Hoje${R ? ` ${P.feitos}/${P.total}` : ''}`], ['carteira', `Carteira${cs.length ? ` ${cs.length}` : ''}`]] as const).map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={visao === id} aria-selected={visao === id} onClick={() => { setVisao(id); setFicha(null); }}>{visao === id && <span className="v3-seg-marca" />}<span>{nome}</span></button>)}</span>
      <span className="v3-seg" role="radiogroup" aria-label="Período">{[7, 30].map((n) => <button key={n} type="button" role="radio" aria-checked={dias === n} aria-selected={dias === n} onClick={() => setDias(n)}>{dias === n && <span className="v3-seg-marca" />}<span>{n} dias</span></button>)}</span>
      {!ficha && <input type="search" className="v3-fo-busca" placeholder="Buscar cliente" aria-label="Buscar cliente" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} />}<button type="button" className="v3-botao" onClick={atualizar}>Atualizar</button></div>}</motion.header>);
  const casca = (dentro: React.ReactNode) => (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-mi" variants={cascata()} initial="fora" animate="dentro" aria-label="Mídia">{topo}<motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>{dentro}</motion.div></motion.section>);
  if (!dono) return casca(<p className="v3-cq-estado">A Mídia é só dos donos.</p>);
  if (!lida.dados) return casca(<p className="v3-cq-estado">{lida.erro ? <>Não foi possível abrir a Mídia. {mensagemDe(lida.erro)} <button type="button" className="v3-dm-link" onClick={atualizar}>Tentar de novo</button></> : visao === 'hoje' ? 'Buscando a rotina de hoje…' : 'Buscando os clientes…'}</p>);

  const N = M.numeros(cs, mapa, mapa7, R, dias, hub), faixa = hub ? <p className="v3-cq-estado v3-mi-faixa"><b>{M.FAIXA_DO_HUB[hub][0]}</b> {M.FAIXA_DO_HUB[hub][1]}{hub === 'fora' && <> <button type="button" className="v3-dm-link" onClick={atualizar}>Tentar de novo</button></>}</p> : null;
  const item = (i: M.Item) => { const a = M.acaoDoItem(i, hubUrl), indo = marcando.includes(i.id); return (<div key={i.id} className="v3-mi-item" role="listitem" data-feito={i.feito ? '' : undefined}>
    <button type="button" role="checkbox" className="v3-mi-check" aria-checked={Boolean(i.feito)} disabled={indo} aria-label={`${i.feito ? 'Desfazer' : 'Marcar como feito'}: ${i.titulo}${i.cliente ? ` · ${i.cliente}` : ''}`} onClick={() => void marcar(i)}>{i.feito ? '✓' : ''}</button>
    <p>{i.tom !== 'rotina' && <i className="v3-mi-bola" data-tom={i.tom} />}<b>{i.titulo}</b><small>{i.porque}</small>{i.feito && <small className="v3-mi-feito">{M.feitoPor(i)}</small>}</p>
    <span>{i.cliente && !ficha && <button type="button" className="v3-dm-link" title="Abrir a ficha" onClick={() => setFicha({ id: i.cliente_id, aba: 'resumo' })}>{i.cliente}</button>}{a.tipo === 'link' ? <a className="v3-botao" href={a.url} target="_blank" rel="noopener noreferrer">{a.nome} ↗</a> : a.tipo === 'carteira' ? <button type="button" className="v3-botao" onClick={() => { setFicha(null); setVisao('carteira'); }}>{a.nome}</button> : <button type="button" className="v3-botao" onClick={() => setFicha({ id: i.cliente_id, aba: a.aba as Aba })}>{a.nome}</button>}</span></div>); };

  const G = M.grupos(I, busca), semUrg = M.semUrgencia(I, k7, hub, busca);
  const hoje = (<section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Rotina de hoje"><header><h2>Rotina de hoje{R ? ` · ${M.porExtenso(R.hoje)}` : ''}</h2>{R && <small>{P.feitos} de {P.total} feitos</small>}</header>
    {R && <div className="v3-ge-deitadas v3-mi-barra" role="progressbar" aria-label="Feitos hoje" aria-valuenow={P.pct} aria-valuemin={0} aria-valuemax={100}><div><i><i data-tom="pronto" style={{ width: `${P.pct}%` }} /></i></div></div>}
    {!R ? <p className="v3-cq-estado">{rot.erro ? <>Não foi possível abrir a rotina. {mensagemDe(rot.erro)} <button type="button" className="v3-dm-link" onClick={rot.recarregar}>Tentar de novo</button></> : 'Buscando a rotina de hoje…'}</p> : <>
      {faixa}{!hub && k7 > 0 && <p className="v3-cl-apoio">{M.avisoDeLeitura(k7)}</p>}{erroDoCheck && <p className="v3-aj-erro" role="alert">{erroDoCheck}</p>}{semUrg && <p className="v3-cl-apoio">{semUrg}</p>}
      {!G.length ? <p className="v3-cq-estado">{busca.trim() ? 'Nada na rotina com esse nome.' : 'Nada na rotina agora.'}</p> : G.map((g) => <div key={g.id} className="v3-mi-grupo"><p><b>{g.nome}</b><small className="v3-num">{g.feitos} de {g.total}</small></p>
        {g.id === 'n' && !conectar ? <p className="v3-cl-apoio">{M.resumoDeConectar(g.itens)} <button type="button" className="v3-dm-link" onClick={() => setConectar(true)}>Ver {g.total === 1 ? '1 cliente' : `${g.total} clientes`}</button></p>
        : g.sub ? g.sub.map((s) => <div key={s.nome} role="list" aria-label={s.nome}><small className="v3-mi-sub">{s.nome}</small>{s.itens.map(item)}</div>) : <div role="list" aria-label={g.nome}>{g.itens.map(item)}{g.id === 'n' && <button type="button" className="v3-dm-link" onClick={() => setConectar(false)}>Fechar</button>}</div>}</div>)}</>}
  </section>);

  const linhas = M.linhas(cs, mapa, mapa7, filtro, ordem, busca);
  const carteira = (<section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Clientes"><header><h2>Clientes · {dias} dias até ontem</h2><span className="v3-fo-fichas" role="radiogroup" aria-label="Mostrar">{M.fichas(cs, mapa, mapa7).map((f) => <button key={f.id} type="button" role="radio" className="v3-ficha" aria-checked={filtro === f.id} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>{f.nome} <b className="v3-num">{f.n}</b></button>)}</span></header>
    <p className="v3-mi-ordem"><small>Ordenar por</small><span className="v3-fo-fichas" role="radiogroup" aria-label="Ordenar por">{M.ORDENS.map(([id, nome]) => <button key={id} type="button" role="radio" className="v3-ficha" aria-checked={ordem === id} aria-pressed={ordem === id} onClick={() => setOrdem(id)}>{nome}</button>)}</span></p>
    {faixa}{filtro === 'sem' && linhas.length > 0 && <p className="v3-cl-apoio">{M.NOTA_SEM_CONTA} <a className="v3-dm-link" href={`${hubUrl}/admin`} target="_blank" rel="noopener noreferrer">Abrir o admin do VybeHub ↗</a></p>}
    {!linhas.length ? <p className="v3-cq-estado">{M.listaVazia(cs, mapa, filtro, busca)}</p> : <div className="v3-mi-lista" role="table" aria-label={`Clientes em ${dias} dias`}>
      <div role="row" className="v3-mi-cab"><span role="columnheader" /><span role="columnheader">Cliente</span>{COLUNAS.map((c) => <span key={c} role="columnheader">{c}</span>)}</div>
      {linhas.map((l) => <div key={l.id} role="row" className="v3-mi-lin"><span role="cell"><i className="v3-mi-bola" data-tom={l.tom} title={l.sinal} aria-label={l.sinal} /></span>
        <span role="cell"><button type="button" className="v3-mi-abrir" onClick={() => setFicha({ id: l.id, aba: 'resumo' })}>{l.nome}</button><small className="v3-mi-canais">{l.canais.map(([n, aceso]) => <i key={n} data-aceso={aceso || undefined} title={`${n}: ${aceso ? 'ligado' : 'não ligado'}`}>{n}</i>)}</small></span>
        {!l.cel.length ? <span role="cell" className="v3-mi-lendo" aria-label="Buscando o Meta">lendo o Meta…</span> : l.cel.map((c, i) => <span key={i} role="cell" data-r={COLUNAS[i]} data-tom={c.tom || undefined} data-vazio={!c.t || c.t === '—' ? '' : undefined}><b>{c.t}</b>{c.s && <small>{c.s}</small>}{l.estado === 'falhou' && i === 1 && <button type="button" className="v3-dm-link" onClick={() => tentarDeNovo(dias, l.id)}>Tentar de novo</button>}</span>)}</div>)}</div>}
    <p className="v3-pk-olho">Toque no nome do cliente para abrir a ficha.</p>
  </section>);

  const LH = M.laranjaDeHoje(I, k7, hub), LC = M.laranjaDaCarteira(linhas, (id) => M.sinalDe(mapa[id], mapa7[id]).motivo, k, hub, dias), L = visao === 'hoje' ? LH : LC, S = M.seteDias(R), CN = M.canais(cs, mapa), aberto = ficha ? cs.find((x) => x.id === ficha.id) : undefined, alvo = hub ? undefined : linhas.find((x) => x.tom === 'r') || linhas.find((x) => x.tom === 'a');
  return casca(<>
    <div className="v3-fo-nums v3-ge-nums" role="group" aria-label={`Carteira de mídia em ${dias} dias`} style={{ ['--n' as string]: 4 }}>{N.map((n) => <div key={n.id} className="v3-fo-num"><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}</b><span>{n.sub}</span></div>)}</div>
    <div className="v3-ge-agencia"><div className="v3-pf-meio">{aberto ? <Ficha cliente={aberto} dias={dias} l={mapa[aberto.id]} l7={mapa7[aberto.id]} hubUrl={hubUrl} aba={ficha!.aba} aoTrocar={(aba) => setFicha({ id: aberto.id, aba })} aoVoltar={() => setFicha(null)} voltarPara={visao === 'hoje' ? 'Hoje' : 'Clientes'} itens={I.filter((i) => i.cliente_id === aberto.id)} item={item} /> : visao === 'hoje' ? hoje : carteira}</div>
      <aside className="v3-ge-consulta" aria-label="Consulta">{aberto ? <LadoDaFicha cliente={aberto} l={mapa[aberto.id]} l7={mapa7[aberto.id]} hubUrl={hubUrl} falta={Object.fromEntries((C.canais || []).map((x) => [x.id, x.falta || '']))} aoSalvar={lida.recarregar} /> : <>
        <section className="v3-borda-luz v3-acao" aria-label="Ícaro: o que pede ação agora"><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>Ícaro · Mídia Paga</small><p><span>{L.frase}</span></p><p className="v3-ge-apoio">{L.apoio}</p>
          {visao === 'hoje' && LH.item && <p className="v3-ge-botoes"><button type="button" className="v3-botao" data-tipo="claro" disabled={marcando.includes(LH.item.id)} onClick={() => void marcar(LH.item!)}>Marcar feito</button>{LH.item.cliente && <button type="button" className="v3-botao" onClick={() => setFicha({ id: LH.item!.cliente_id, aba: 'resumo' })}>Ver o cliente</button>}</p>}
          {visao === 'carteira' && alvo && <p className="v3-ge-botoes"><button type="button" className="v3-botao" data-tipo="claro" onClick={() => setFicha({ id: alvo.id, aba: 'resumo' })}>Ver o cliente</button></p>}</div></section>
        {visao === 'hoje' ? <><section className="v3-folha v3-cq-bloco" aria-label="Últimos 7 dias"><header><h2>Últimos 7 dias</h2><small>itens feitos</small></header>{!S.length ? <p className="v3-cl-apoio">Buscando…</p> : <div className="v3-ge-deitadas v3-mi-sete">{S.map((d) => <div key={d.dia} title={d.quem}><span><b>{d.nome}</b><small>{d.quem}</small></span><i><i style={{ width: `${d.pct}%` }} /></i><em className="v3-num">{d.n}</em></div>)}</div>}</section>
          <section className="v3-folha v3-cq-bloco" aria-label="Como a rotina funciona"><header><h2>Como a rotina funciona</h2></header><p className="v3-cl-apoio">{M.COMO_A_ROTINA}</p></section></>
        : <><section className="v3-folha v3-cq-bloco" aria-label="Canais conectados"><header><h2>Canais conectados</h2><small>{cs.length === 1 ? '1 cliente' : `${cs.length} clientes`}</small></header><div className="v3-ge-deitadas">{CN.map((b) => <div key={b.nome}><span><b>{b.nome}</b></span><i><i style={{ width: `${b.pct}%` }} /></i><em className="v3-num">{b.valor}</em></div>)}</div></section>
          <section className="v3-folha v3-cq-bloco" aria-label="Como o Ícaro trabalha"><header><h2>Como o Ícaro trabalha</h2></header><p className="v3-cl-apoio">{M.COMO_O_ICARO}</p></section></>}</>}
      </aside></div></>);
}
