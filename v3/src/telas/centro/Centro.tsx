// CENTRO (rota `centro`; inventário v3/inventario/centro.md): a Vybelândia. Cada cliente ativo é uma loja, com a pior
// situação das peças em aberto dela. Textos e contas em regras/centro.ts. O mapa 3D entra na próxima parte.
import { motion } from 'motion/react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ZONAS_DO_PREDIO } from '../../../../mundo/planta.mjs';
import { abrirCadastro } from '../../casca/criarEstado';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { useClientes } from '../../dados/clientes';
import { useAgenda } from '../../dados/consultas';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import * as C from '../../regras/centro.ts';
import { abrirVoz, useVoz } from '../../voz/motor';
import { useEntrarNaSala } from '../../casca/salaAberta';
import { abrirFicha } from '../clientes/fichaAberta';
import { abrirPeca } from '../peca/aberta';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import '../gestao/gestao.css';
import '../pessoas/pessoas.css';
import './centro.css';

const Mapa = lazy(() => import('./Mapa'));
const zonas: C.Zonas = { existe: (z) => z in ZONAS_DO_PREDIO, nome: (z) => ZONAS_DO_PREDIO[z]?.nome || z, todas: Object.keys(ZONAS_DO_PREDIO) };

export default function Centro() {
  const hoje = useHoje(), { estado } = useSessao(), eu = estado.fase === 'dentro' ? String(estado.pessoa.id) : '', v = useVoz(), entrarNaSala = useEntrarNaSala(), clientes = useClientes() as unknown as C.Cliente[], P = usePecas();
  useEffect(() => { abrirVoz(); }, []);
  const [grupo, setGrupo] = useState<C.Grupo | ''>(''), [busca, setBusca] = useState(''), [ordem, setOrdem] = useState<'nome' | 'atraso'>('atraso'), [aberta, setAberta] = useState(''), [todasAsPecas, setTodasAsPecas] = useState(false), [cheio, setCheio] = useState(false);
  const carregando = !clientes.length || !P.pronto, L = C.lojas(clientes, P.pecas, hoje), Cn = C.contagem(L), conectado = v.presenca.conectado, online = conectado ? v.online : [], time = ((v.presenca.base?.equipe as { id: string | number; nome: string }[] | undefined) || []), fora = time.filter((p) => !online.some((o) => String(o.id) === String(p.id))).map((p) => p.nome);
  const T = C.tiras(L, online, time.length, conectado, zonas), O = C.laranja(L, carregando), V = C.vitrine(L, { grupo, busca, ordem }), Q = C.quemEstaOnline(online, eu, v.falando, fora, zonas, conectado), S = C.salas(online, v.zona, v.trancas, zonas), loja = L.find((l) => l.id === aberta), Pl = loja ? C.placa(loja, hoje, todasAsPecas) : null;
  const agenda = useAgenda(hoje), vans = useMemo(() => C.vansDeHoje(agenda.dados?.agenda as never, hoje), [agenda.dados, hoje]);
  const assinatura = C.assinaturaDoMapa(L), doMapa = useMemo(() => C.paraOMapa(L, clientes), [assinatura, clientes]), naPraca = useMemo(() => online.map((p) => ({ id: p.id, nome: p.nome, zona: p.zona || '' })), [online.map((p) => `${p.id}:${p.zona || ''}`).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const mapa = <Suspense fallback={<p className="v3-cq-estado">Montando o Centro…</p>}><Mapa captacoes={vans} dica={(a) => (a.tipo === 'cliente' ? C.dicaDaLoja(L.find((x) => x.nome === a.nome)) : null)} lojas={doMapa} assinatura={assinatura} presenca={naPraca} alerta={Cn.atraso > 0} foco={loja?.nome || ''} cheio={cheio} aoAbrir={(nome) => { const l = L.find((x) => x.nome === nome); if (l) abrir(l.id); }} aoMudarCheio={setCheio} /></Suspense>;
  const abrir = (id: string) => { setAberta(id); setTodasAsPecas(false); }, filtrar = (g: C.Grupo | '') => setGrupo(grupo === g ? '' : g), n = { '': Cn.total, atraso: Cn.atraso, atencao: Cn.atencao, dia: Cn.dia } as Record<string, number>;

  return (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-pp v3-ce" data-cheio={cheio || undefined} variants={cascata()} initial="fora" animate="dentro" aria-label="Centro: Vybelândia">
    <motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Vybelândia</h1><p>{C.subtitulo(L)}</p></div><div className="v3-hoje-topo-lado">
      <span className="v3-seg" role="radiogroup" aria-label="Vista"><button type="button" role="radio" aria-checked aria-selected><span className="v3-seg-marca" /><span>Centro</span></button><button type="button" role="radio" aria-checked={false} aria-selected={false} onClick={() => irPara('predio')}><span>Prédio</span></button></span>
      <input type="search" className="v3-fo-busca" placeholder="Buscar loja" aria-label="Buscar loja pelo nome do cliente" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} /></div></motion.header>
    <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
      {P.erro && <p className="v3-cq-estado" role="alert">Não deu para atualizar as peças: {mensagemDe(P.erro) || 'o servidor não respondeu'}. Os números podem estar velhos. <button type="button" className="v3-dm-link" onClick={P.recarregar}>Tentar de novo</button></p>}
      <div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 4 }}>{T.map((t) => { const acao = t.id === 'atraso' ? (Cn.atraso ? () => filtrar('atraso') : undefined) : t.id === 'pecas' ? undefined : () => irPara('equipe'), dentro = <><small>{t.rotulo}</small><b className="v3-num">{t.valor}</b><span>{t.sub}</span></>;
        return acao ? <button key={t.id} type="button" className="v3-fo-num v3-ce-tira" data-tom={t.tom || undefined} aria-pressed={t.id === 'atraso' ? grupo === 'atraso' : undefined} title={t.id === 'atraso' ? 'Mostrar só as lojas com atraso' : 'Abrir a Equipe online'} onClick={acao}>{dentro}</button> : <div key={t.id} className="v3-fo-num" data-tom={t.tom || undefined}>{dentro}</div>; })}</div>
      <div className="v3-ge-agencia"><div className="v3-pf-meio">
        {mapa}
        <section className="v3-borda-luz v3-acao" aria-label="VYBES sobre as lojas"><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>{O.rotulo}</small><p>{O.numero && <b className="v3-num">{O.numero}</b>}<span>{O.frase}</span></p><p className="v3-ge-apoio">{O.apoio}</p>
          {(O.ir || O.ver) && <div className="v3-ge-botoes">{O.ir && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrir(O.ir!.id)}>Ir à {O.ir.nome}</button>}{O.ver && <button type="button" className="v3-botao" onClick={() => { setGrupo(O.grupo); setOrdem('atraso'); setBusca(''); }}>{O.ver}</button>}</div>}</div></section>
        <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="As lojas"><header><h2>As lojas{busca.trim() ? ` · busca "${busca.trim()}"` : ''}</h2><span className="v3-seg" role="radiogroup" aria-label="Ordem das lojas">{([['atraso', 'Por atraso'], ['nome', 'A a Z']] as const).map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={ordem === id} aria-selected={ordem === id} onClick={() => setOrdem(id)}>{ordem === id && <span className="v3-seg-marca" />}<span>{nome}</span></button>)}</span></header>
          <div className="v3-ce-fichas" role="group" aria-label="Mostrar as lojas"><button type="button" className="v3-ficha" aria-pressed={!grupo} onClick={() => setGrupo('')}>Todas {n['']}</button>{C.GRUPOS.map((g) => <button key={g.id} type="button" className="v3-ficha" aria-pressed={grupo === g.id} disabled={!n[g.id]} onClick={() => filtrar(g.id)}><i data-tom={g.tom} aria-hidden="true" />{g.ficha} · {n[g.id]}</button>)}</div>
          {!V.length ? <p className="v3-cq-estado">{C.vazioDaVitrine(L, { grupo, busca }, carregando)}</p> : <div className="v3-ce-lojas">{V.map((x) => <button key={x.id} type="button" className="v3-ce-loja" data-tom={x.tom} aria-haspopup="dialog" onClick={() => abrir(x.id)}><i aria-hidden="true">{x.letras}</i><span><b>{x.nome}</b><small>{x.sub}</small></span><em className="v3-ta-selo" data-tom={x.tom === 'pronto' ? undefined : x.tom}>{x.selo}</em>{x.pct > 0 && <u><s style={{ width: `${x.pct}%` }} /></u>}</button>)}</div>}
          <p className="v3-cl-apoio">Cada loja fica com a pior situação entre as peças em aberto do cliente. No mapa, cada loja mostra o mesmo status no rótulo.</p></section>
      </div>
      <aside className="v3-ge-consulta" aria-label="Consulta">
        <section className="v3-folha v3-cq-bloco" aria-label="Online agora"><header><h2>Online agora</h2><small>{Q.lado}</small></header>{Q.vazio ? <p className="v3-cq-estado">{Q.vazio}</p> : Q.linhas.map((p) => <div key={p.id} className="v3-cq-item"><span><b>{p.nome}</b></span><small>{p.onde}</small></div>)}{Q.mais && <button type="button" className="v3-dm-link" onClick={() => irPara('equipe')}>{Q.mais}</button>}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Salas"><header><h2>Salas</h2><small>{S.lado}</small></header>{S.vazio ? <p className="v3-cq-estado">{S.vazio}</p> : S.linhas.map((s) => <div key={s.zona} className="v3-cq-item"><span><b>{s.texto}</b> · {s.sub}</span>{s.dentro ? <small>dentro</small> : s.trancada ? <small>trancada</small> : <button type="button" className="v3-dm-link" disabled={!conectado} onClick={() => entrarNaSala(s.zona)}>Entrar</button>}</div>)}{S.mais && <button type="button" className="v3-dm-link" onClick={() => irPara('equipe')}>{S.mais}</button>}</section>
      </aside></div>
    </motion.div>
    {loja && Pl && <Janela titulo={loja.nome} sub={Pl.pilulas.join(' · ')} largura={460} aoFechar={() => setAberta('')} pe={<><button type="button" className="v3-botao" onClick={() => { abrirFicha(loja.nome, 'cerebro'); irPara('clientes'); }}>Cérebro</button><button type="button" className="v3-botao" onClick={() => { setAberta(''); abrirCadastro({ client: loja.nome }); }}>Nova demanda</button><button type="button" className="v3-botao" data-tipo="claro" data-foco onClick={() => { abrirFicha(loja.nome); irPara('clientes'); }}>Abrir o cliente</button></>}>
      <div className="v3-ce-placa"><div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 3 }}>{Pl.ladrilhos.map((x) => <div key={x.rotulo} className="v3-fo-num" data-tom={x.tom || undefined}><b className="v3-num">{x.valor}</b><span>{x.rotulo}</span></div>)}</div>
        <p className="v3-ce-cab"><b>{Pl.cabeca}</b><small>{Pl.extras}</small></p>
        {Pl.vazio ? <p className="v3-cq-estado">{Pl.vazio}</p> : Pl.pecas.map((x) => <button key={x.id} type="button" className="v3-cq-item" onClick={() => abrirPeca(x.id)}><span><b>{x.nome}</b></span><small data-tom={x.tom || undefined}>{x.lado}</small></button>)}
        {Pl.mais && <button type="button" className="v3-dm-link" onClick={() => setTodasAsPecas(true)}>{Pl.mais}</button>}{Pl.resto && <small>{Pl.resto}</small>}
        <p className="v3-ce-cab"><b>Semana</b><small>{Pl.semana.texto}</small></p><u className="v3-ce-barra"><s style={{ width: `${Pl.semana.pct}%` }} /></u><p className="v3-cl-apoio">{Pl.quem}</p></div></Janela>}
  </motion.section>);
}
