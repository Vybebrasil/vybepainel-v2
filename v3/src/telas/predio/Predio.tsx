// PRÉDIO (rota `predio`; inventário v3/inventario/predio.md): o prédio da Vybe andar por andar. O elevador e o painel
// do andar trazem em lista tudo o que o 3D mostra (o 3D é o mesmo motor do Centro, com a câmera no prédio). Textos e
// contas em regras/predio.ts. O andar "por dentro" (as salas em voxel) ainda é da tela antiga.
import { motion } from 'motion/react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ZONAS_DO_PREDIO } from '../../../../mundo/planta.mjs';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { useConsulta } from '../../dados/api';
import { useClientes } from '../../dados/clientes';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega } from '../../motor/movimento';
import * as C from '../../regras/centro.ts';
import * as P from '../../regras/predio.ts';
import { abrirVoz, useVoz } from '../../voz/motor';
import { useEntrarNaSala } from '../../casca/salaAberta';
import { abrirAgente } from '../agentes/aberto';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import '../gestao/gestao.css';
import '../pessoas/pessoas.css';
import '../agentes/agentes.css';
import '../centro/centro.css';

const Mapa = lazy(() => import('../centro/Mapa'));
const Andar = lazy(() => import('./Andar'));
const zonas: C.Zonas = { existe: (z) => z in ZONAS_DO_PREDIO, nome: (z) => ZONAS_DO_PREDIO[z]?.nome || z, todas: Object.keys(ZONAS_DO_PREDIO) };
const SEM_LOJAS: object[] = [];

export default function Predio() {
  const hoje = useHoje(), { estado } = useSessao(), eu = estado.fase === 'dentro' ? String(estado.pessoa.id) : '', v = useVoz(), entrarNaSala = useEntrarNaSala(), clientes = useClientes() as unknown as C.Cliente[], Pc = usePecas();
  useEffect(() => { abrirVoz(); }, []);
  const viva = useConsulta<{ lidoEm?: number }>('/api/painel?area=vybes&etapa=agentes', { validade: 15_000 }), central = useMemo(() => P.lerCentral(viva.dados), [viva.dados]), erroDaCentral = viva.erro ? mensagemDe(viva.erro) || 'a central não respondeu' : central.erro;
  const [aberto, setAbertoE] = useState(''), [cheio, setCheio] = useState(false), [dentro, setDentro] = useState(false), setAberto = (id: string) => { setAbertoE(id); setDentro(false); };
  const conectado = v.presenca.conectado, online = conectado ? v.online : [], time = (v.presenca.base?.equipe as { id: string | number; nome: string }[] | undefined) || [], fora = time.filter((p) => !online.some((o) => String(o.id) === String(p.id))).map((p) => p.nome);
  const E: P.Entrada = { pecas: Pc.pecas, hoje, lidos: central.agentes, online, clientesAtivos: clientes.filter(C.clienteAtivo).length }, L = P.andares(E), chip = P.chipDoMapa(L), R = P.rodape({ lidoEm: viva.dados?.lidoEm, erro: erroDaCentral, carregando: viva.carregando }), andar = L.find((a) => a.id === aberto), Pn = andar ? P.painel(andar.id, E, Boolean(erroDaCentral)) : null;
  const Q = C.quemEstaOnline(online, eu, v.falando, fora, zonas, conectado), S = C.salas(online, v.zona, v.trancas, zonas), cores = P.coresDosAndares(L), naPraca = useMemo(() => online.map((p) => ({ id: p.id, nome: p.nome, zona: p.zona || '' })), [online.map((p) => `${p.id}:${p.zona || ''}`).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const PD = andar ? P.porDentro(andar.id) : null, noAndar = dentro && PD ? PD : null, gente = noAndar ? P.genteDoAndar(noAndar.id, online, eu) : [], estados = noAndar ? P.estadosPorDentro(noAndar.id, central.agentes, !erroDaCentral) : {};
  // A página Agentes é dos donos e da coordenação: para o resto do time o Prédio mostra o andar, sem o atalho para o perfil.
  const podeAgentes = estado.fase === 'dentro' && Boolean(estado.pessoa.dono || estado.pessoa.coordenacao);
  const verAgente = (setor: string) => { if (!podeAgentes) { avisar('O perfil de cada agente é dos donos e da coordenação.', { tipo: 'info' }); return; } abrirAgente(setor); irPara('agentes'); };
  // Clique no 3D: uma mesa abre o andar daquele agente; uma sala, uma faixa ou o V abrem o andar.
  const aoAlvo = (a: P.Alvo) => { const id = P.andarDoAlvo(a); if (id) { setAberto(id); setCheio(false); } };

  return (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-pp v3-ce v3-pd" data-cheio={cheio || undefined} variants={cascata()} initial="fora" animate="dentro" aria-label="Prédio da Vybe">
    <motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Prédio da Vybe</h1><p>setores e agentes de cada andar · as salas do time</p></div><div className="v3-hoje-topo-lado">
      <span className="v3-seg" role="radiogroup" aria-label="Vista"><button type="button" role="radio" aria-checked={false} aria-selected={false} onClick={() => irPara('centro')}><span>Centro</span></button><button type="button" role="radio" aria-checked aria-selected><span className="v3-seg-marca" /><span>Prédio</span></button></span></div></motion.header>
    <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
      <div className="v3-ge-agencia"><div className="v3-pf-meio">
        {noAndar ? <Suspense fallback={<p className="v3-cq-estado">Montando o andar…</p>}><Andar andar={noAndar} gente={gente} minhaZona={v.zona} estados={estados} aoSala={(zona, jogo) => { if (jogo) irPara('jogos'); else if (zona !== v.zona && conectado && !v.trancas.includes(zona)) entrarNaSala(zona); }} aoAgente={verAgente} aoMesaLivre={() => { if (podeAgentes) irPara('agentes'); }} /></Suspense>
        : <Suspense fallback={<p className="v3-cq-estado">Montando o prédio…</p>}><Mapa dica={(a) => P.dicaDoAlvo(a, L, online, central.agentes)} vista="predio" andar={andar ? andar.nivel : null} agentes={central.agentes} central={!erroDaCentral} cores={cores} aoAlvo={aoAlvo} lojas={SEM_LOJAS} assinatura="" presenca={naPraca} alerta={false} foco="" cheio={cheio} aoAbrir={() => undefined} aoMudarCheio={setCheio} /></Suspense>}
        {!andar || !Pn ? <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Prédio: elevador"><header><h2>Elevador · {L.length} andares</h2><small>toque no andar para abrir</small></header>
            {chip.andar && <p className="v3-cl-apoio">Pede atenção: <button type="button" className="v3-dm-link" onClick={() => setAberto(chip.andar)}>{chip.texto}</button></p>}
            <div role="list">{L.map((a) => <div key={a.id} role="listitem"><button type="button" className="v3-pd-andar" style={{ ['--s' as string]: a.corDaSaude }} aria-label={`${a.titulo}: ${a.situacao}. ${a.motivo}`} onClick={() => setAberto(a.id)}><i aria-hidden="true">{a.selo}</i><span><b>{a.nome}</b><small data-tom={a.tom === 'pronto' ? undefined : a.tom || undefined}>{a.motivo}</small></span><em className="v3-ta-selo" data-tom={a.tom === 'pronto' ? undefined : a.tom || undefined}>{a.numeros[0].valor} {a.numeros[0].rotulo}</em></button></div>)}</div>
            <p className="v3-pd-rodape" data-tom={R.tom || undefined} role="status">{R.texto}{R.tentar && <button type="button" className="v3-dm-link" onClick={viva.recarregar}>Tentar de novo</button>}</p></section>
          : <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label={andar.titulo}><header><h2><button type="button" className="v3-dm-link" onClick={() => setAberto('')}>‹ Andares</button> {andar.titulo}</h2><span className="v3-pd-acoes"><em className="v3-ta-selo" data-tom={andar.tom === 'pronto' ? undefined : andar.tom || undefined}>{andar.situacao}</em>{PD && <button type="button" className="v3-botao" data-tipo={dentro ? undefined : 'claro'} aria-pressed={dentro} onClick={() => { setDentro(!dentro); setCheio(false); }}>{dentro ? '‹ Voltar ao prédio' : 'Entrar no andar'}</button>}</span></header>
            <p className="v3-cl-apoio">{andar.resumo} {andar.motivo}</p>{noAndar && <p className="v3-cl-apoio"><b>{P.vozNoAndar(noAndar.id, v.zona, conectado)}</b> · {noAndar.dica}{noAndar.mesasLivres > 0 && ` Mesa livre leva à página Agentes.`}</p>}
            <div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 3 }}>{andar.numeros.map((x) => <div key={x.rotulo} className="v3-fo-num"><b className="v3-num">{x.valor}</b><span>{x.rotulo}</span></div>)}</div>
            {Pn.precisa.length > 0 && <><h3 className="v3-ag-secao">Precisa de você <small>{Pn.precisa.length}</small></h3>{Pn.precisa.map((x) => <button key={x.setor} type="button" className="v3-cq-item" onClick={() => verAgente(x.setor)}><span><b>{x.agente}</b> · {x.texto}</span><small>Ver</small></button>)}</>}
            {Pn.temAgente && <><h3 className="v3-ag-secao">Operação do andar <small>{Pn.semSinal ? `${R.texto} A tabela enche quando a central voltar.` : 'pelas últimas execuções de cada agente'}</small></h3>
              <div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 4 }}>{Pn.operacao.map((x) => <div key={x.rotulo} className="v3-fo-num"><b className="v3-num">{x.valor}</b><span>{x.rotulo}</span></div>)}</div>
              <div className="v3-pd-tabela"><p aria-hidden="true"><span>Agente</span><span>Fase</span><span>Hoje</span><span>Sucesso</span><span>Última</span></p>{Pn.linhas.map((x) => <button key={x.setor} type="button" title={`Abrir ${x.agente} na página Agentes`} aria-label={`${x.agente}, ${x.nome}: ${x.estado}, ${x.fase}, ${Pn.semSinal ? 'sem leitura' : `${x.hoje} hoje, sucesso ${x.sucesso}, última ${x.ultima}`}`} onClick={() => verAgente(x.setor)}><b><i style={{ ['--c' as string]: x.cor }} aria-hidden="true" />{x.agente}</b><small>{x.fase}</small><small className="v3-num">{Pn.semSinal ? '—' : x.hoje}</small><small className="v3-num">{Pn.semSinal ? '—' : x.sucesso}</small><small className="v3-num">{Pn.semSinal ? '—' : x.ultima}</small></button>)}</div></>}
            <h3 className="v3-ag-secao">{Pn.temAgente ? 'Agentes do andar' : 'O andar'}</h3>
            {Pn.setores.map((s) => <div key={s.id} className="v3-pd-setor"><i aria-hidden="true">{s.letras}</i><div><b>{s.titulo}</b>{s.papel && <small>{s.papel}</small>}{s.skills.length > 0 && <small>{s.skills.join(' · ')}</small>}
              <span>{s.estado && <em className="v3-ta-selo">{s.estado.rotulo}</em>}{s.temAgente && podeAgentes && <button type="button" className="v3-botao" onClick={() => verAgente(s.id)}>Ver o agente</button>}{s.modulo ? <button type="button" className="v3-botao" data-tipo="claro" onClick={() => irPara(s.modulo!.rota)}>{s.modulo.rotulo}</button> : <small>{s.semModulo}</small>}</span></div></div>)}
            {Pn.salas.length > 0 && <><h3 className="v3-ag-secao">Salas da equipe <small>{Pn.notaDasSalas}</small></h3>{Pn.salas.map((x) => <div key={x.zona} className="v3-cq-item"><span><b>{x.nome}</b> · {conectado ? x.quem : 'sem presença agora'}</span>{x.zona === v.zona ? <small>dentro</small> : v.trancas.includes(x.zona) ? <small>trancada</small> : <button type="button" className="v3-dm-link" disabled={!conectado} onClick={() => entrarNaSala(x.zona)}>Entrar</button>}</div>)}</>}
            <p className="v3-pd-rodape" data-tom={R.tom || undefined} role="status">{R.texto}{R.tentar && <button type="button" className="v3-dm-link" onClick={viva.recarregar}>Tentar de novo</button>}</p></section>}
      </div>
      <aside className="v3-ge-consulta" aria-label="Consulta">
        <section className="v3-folha v3-cq-bloco" aria-label="Online agora"><header><h2>Online agora</h2><small>{Q.lado}</small></header>{Q.vazio ? <p className="v3-cq-estado">{Q.vazio}</p> : Q.linhas.map((p) => <div key={p.id} className="v3-cq-item"><span><b>{p.nome}</b></span><small>{p.onde}</small></div>)}{Q.mais && <button type="button" className="v3-dm-link" onClick={() => irPara('equipe')}>{Q.mais}</button>}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Salas"><header><h2>Salas</h2><small>{S.lado}</small></header>{S.vazio ? <p className="v3-cq-estado">{S.vazio}</p> : S.linhas.map((s) => <div key={s.zona} className="v3-cq-item"><span><b>{s.texto}</b> · {s.sub}</span>{s.dentro ? <small>dentro</small> : s.trancada ? <small>trancada</small> : <button type="button" className="v3-dm-link" disabled={!conectado} onClick={() => entrarNaSala(s.zona)}>Entrar</button>}</div>)}{S.mais && <button type="button" className="v3-dm-link" onClick={() => irPara('equipe')}>{S.mais}</button>}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>{podeAgentes && <button type="button" className="v3-cq-item" onClick={() => irPara('agentes')}><span><b>Agentes</b> · quem é quem</span></button>}<button type="button" className="v3-cq-item" onClick={() => irPara('equipe')}><span><b>Equipe online</b></span></button></section>
      </aside></div>
    </motion.div></motion.section>);
}
