// A TELA REUNIÕES (rota `reunioes`; inventário v3/inventario/clientes-ficha.md §7.7): as reuniões de todos os clientes
// ativos numa lista só, com o que falta em cada uma (ata, demandas sugeridas) e quem está sem a próxima marcada. As
// contas estão em regras/reunioesTela.ts; a janela da reunião e a gravação são as mesmas da ficha do cliente.
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { irPara } from '../../casca/rota';
import { useConsulta } from '../../dados/api';
import { gravarReuniao, useGravacao } from '../../dados/gravacao';
import { useHoje } from '../../dados/relogio';
import { cascata, chega } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import * as C from '../../regras/clientes.ts';
import * as R from '../../regras/reunioes.ts';
import * as T from '../../regras/reunioesTela.ts';
import { abrirFicha } from './fichaAberta';
import { JanelaDaReuniao } from './Reunioes';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import './clientes.css';
import '../carteira/carteira.css';

export default function ReunioesTela() {
  const hoje = useHoje(), g = useGravacao(), cadastro = useConsulta<C.Dados>('/api/painel?area=clientes', { validade: 10 * 60_000 });
  const clientes = useMemo<T.Cliente[]>(() => (cadastro.dados?.clientes || []).filter((f) => C.situacaoDe(f) === 'ativos').map((f) => ({ id: String(f.id), nome: f.nome, proxima: String(f.proxima_reuniao || '').slice(0, 10) })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [cadastro.dados]);
  // Uma leitura para todos os clientes ativos (o servidor aceita até 200 por vez).
  const lida = useConsulta<T.Resposta>(clientes.length ? `/api/painel?area=reunioes&clientes=${T.lotes(clientes.map((c) => c.id))[0].join(',')}` : null, { validade: 2 * 60_000 }), resp = lida.dados;
  const [f, setF] = useState<T.Filtro>(T.FILTRO_INICIAL), [abertas, setAbertas] = useState<Set<string>>(new Set()), [inteira, setInteira] = useState(false), [janela, setJanela] = useState<{ clienteId: string; id: string } | null>(null), [nova, setNova] = useState(false), [semProxima, setSemProxima] = useState(false);
  const L = useMemo(() => T.juntar(resp, clientes), [resp, clientes]), lista = useMemo(() => T.filtrar(L, f, hoje), [L, f, hoje]);
  const lendo = (cadastro.carregando && !cadastro.dados) || (clientes.length > 0 && !resp && !lida.erro);
  if (lendo || (!resp && lida.erro) || (!cadastro.dados && cadastro.erro)) return (<section className="v3-fo v3-ca v3-re" aria-label="Reuniões"><header className="v3-hoje-topo"><div><h1>Reuniões</h1><small>pauta, ata e a gravação de cada reunião</small></div></header>
    <div className="v3-folha v3-fo-estado">{lendo ? <p className="v3-cq-estado" role="status">Lendo as reuniões…</p> : <div className="v3-falha" role="alert">Não consegui ler as reuniões: {(lida.erro || cadastro.erro)?.message}<button type="button" className="v3-botao" onClick={() => { cadastro.recarregar(); lida.recarregar(); }}>Tentar de novo</button></div>}</div></section>);

  const cont = T.contagens(L, f, hoje), M = T.laranja(L, clientes, hoje), K = T.corte(lista, hoje, inteira || Boolean(f.busca)), V = T.vazio(L, f), sem = T.semAProxima(L, clientes, hoje), tipos = T.tiposDoMes(L, resp, hoje), podeAlgum = clientes.some((c) => resp?.clientes?.[c.id]?.pode);
  const linhaDoCliente = (id: string) => ({ id, nome: clientes.find((c) => c.id === id)?.nome || '' }) as C.Linha, focar = (x: T.Linha) => { setF(T.FILTRO_INICIAL); setInteira(true); setAbertas((s) => new Set(s).add(x.r.id)); };
  const naJanela = janela ? L.find((x) => x.r.id === janela.id) : null;
  return (
    <motion.section className="v3-fo v3-ca v3-re" variants={cascata()} initial="fora" animate="dentro" aria-label="Reuniões">
      <motion.header className="v3-hoje-topo" variants={chega}><div><h1>Reuniões</h1><small>{T.frase(L, clientes, hoje)}</small></div>
        <div className="v3-hoje-topo-lado"><input type="search" className="v3-fo-busca" placeholder="Buscar reunião" aria-label="Buscar reunião por cliente ou título" value={f.busca} onChange={(e) => setF((x) => ({ ...x, busca: e.target.value }))} />
          <select className="v3-fo-sel v3-ca-head" aria-label="Filtrar por tipo" value={f.tipo} onChange={(e) => setF((x) => ({ ...x, tipo: e.target.value }))}><option value="">Todos os tipos</option>{Object.entries(resp?.tipos || R.TIPOS_PADRAO).map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}</select>
          {podeAlgum && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setNova(true)}>Nova reunião</button>}</div></motion.header>

      <motion.section className="v3-folha v3-ca-folha" variants={chega} aria-label="Reuniões">
        <div className="v3-fl-cab"><h2>{T.titulo(L, hoje)}</h2><span role="radiogroup" aria-label="Recorte" className="v3-fo-fichas">{([['todas', 'Todas'], ['semana', 'Esta semana'], ['semAta', 'Sem ata']] as [T.Recorte, string][]).map(([k, nome]) => <button key={k} type="button" role="radio" className="v3-ficha" aria-checked={f.recorte === k} onClick={() => setF((x) => ({ ...x, recorte: k }))}>{nome} <b className="v3-num" data-tom={k === 'semAta' && cont[k] ? 'perigo' : undefined}>{cont[k]}</b></button>)}</span></div>
        {!lista.length ? <div className="v3-vazio"><b>{V[0]}</b>{V[1] && <span>{V[1]}</span>}{L.length ? <button type="button" className="v3-botao" onClick={() => setF(T.FILTRO_INICIAL)}>Ver todas</button> : podeAlgum && <button type="button" className="v3-botao" onClick={() => setNova(true)}>Marcar a primeira</button>}</div> : (
          <div className="v3-ca-lista" role="table" aria-label="Reuniões"><div className="v3-re-lin v3-ca-cab" aria-hidden="true"><span /><span>Cliente e título</span><span>Quando</span><span>Quem</span><span>Ata</span><span>Viraram demanda</span><span /></div>
            {K.visiveis.map((x, k) => { const grupo = T.grupoDe(x, hoje), antes = k ? T.grupoDe(K.visiveis[k - 1], hoje) : '', A = T.ataTxt(x, hoje), D = T.demandaTxt(x), aberta = abertas.has(x.r.id), det = aberta ? T.detalhe(x, hoje) : null; return (
              <div key={x.r.id} className="v3-ca-bloco" data-aberta={aberta || undefined}>
                <div className="v3-re-lin" role="row" aria-expanded={aberta} onClick={() => setAbertas((s) => { const n = new Set(s); if (!n.delete(x.r.id)) n.add(x.r.id); return n; })}>
                  <small data-tom="cinza">{grupo !== antes ? grupo : ''}</small><span className="v3-ca-cli"><Logo nome={x.cliente} className="v3-cl-foto" /><b>{x.cliente}</b><span> · {x.r.titulo || R.nomeDoTipo(resp, x.r.tipo)}</span></span>
                  <span>{T.quandoTxt(x.r.data, hoje)}</span><span>{R.quemEstava(x.r, 3).map((q, n) => <i key={n} className="v3-cl-quem">{q}</i>)}</span><span data-tom={A.tom}>{A.texto}</span><span data-tom={D.pendentes ? 'ajuste' : 'cinza'}>{D.texto}</span><span className="v3-cl-seta" aria-hidden="true">›</span>
                </div>
                {det && (<div className="v3-re-det"><p><b>Pauta</b> · {det.pauta}</p><p><b>Ata</b> · {det.ata}</p><p><b>Gravação</b> · {det.gravacao}</p>
                  <span className="v3-fo-acoes"><button type="button" className="v3-botao" data-tipo="claro" onClick={() => { if (x.pode) setJanela({ clienteId: x.clienteId, id: x.r.id }); else { abrirFicha(x.cliente, 'reunioes'); irPara('clientes'); } }}>{det.botao}</button>
                    {x.r.gravacao ? <a className="v3-ficha" href={R.linkDaGravacao(x.r)} target="_blank" rel="noopener noreferrer">Ouvir a gravação ↗</a> : x.pode && x.r.data <= hoje && <button type="button" className="v3-ficha" disabled={Boolean(g)} title={g ? 'Já tem uma gravação em andamento' : undefined} onClick={() => void gravarReuniao(x.clienteId, x.r.id, x.r.titulo || `Reunião - ${x.cliente}`)}>Gravar</button>}
                    {(D.pendentes > 0 || x.r.transcricao) && <button type="button" className="v3-ficha" onClick={() => { abrirFicha(x.cliente, 'reunioes'); irPara('clientes'); }}>{D.pendentes ? (D.pendentes === 1 ? 'Conferir a demanda' : `Conferir as ${D.pendentes} demandas`) : 'Ler a transcrição'}</button>}
                    {x.pode && <button type="button" className="v3-ficha" onClick={() => { abrirFicha(x.cliente, 'reunioes'); irPara('clientes'); }}>Abrir na ficha</button>}</span></div>)}
              </div>); })}</div>)}
        <p className="v3-cl-pe"><b>De olho</b>{T.deOlho(L, hoje).map((t) => <span key={t}>{t}</span>)}{K.resto > 0 && <button type="button" onClick={() => setInteira(true)}>+ {C.pl(K.resto, 'reunião anterior', 'reuniões anteriores')}</button>}</p>
      </motion.section>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        {M.caso === 'calmo' ? <section className="v3-folha v3-cq-bloco"><header><h2>{M.titulo}</h2></header><p className="v3-cq-estado">{M.apoio}</p></section> : (
          <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>Mateus · {M.rotulo}</small><div className="v3-guia-frase"><b className="v3-guia-num v3-num">{M.numero}</b><b>{M.titulo}</b></div><p className="v3-fl-apoio">{M.apoio}</p>
            <span className="v3-fl-botoes">{(M.caso === 'sugeridas' || M.caso === 'ata') && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => { if (M.caso === 'ata') setF({ ...T.FILTRO_INICIAL, recorte: 'semAta' }); if (M.alvo) { if (M.caso === 'sugeridas') focar(M.alvo); else setAbertas((s) => new Set(s).add(M.alvo!.r.id)); } }}>{M.botao}</button>}
              {(M.caso === 'nenhuma' || M.caso === 'marcar' || M.caso === 'ata') && podeAlgum && <button type="button" className="v3-botao" data-tipo={M.caso === 'ata' ? undefined : 'claro'} onClick={() => setNova(true)}>{M.caso === 'nenhuma' ? M.botao : 'Nova reunião'}</button>}
              {M.caso === 'marcar' && <button type="button" className="v3-botao" aria-haspopup="dialog" onClick={() => setSemProxima(true)}>{sem.length === 1 ? `Ver ${sem[0].nome}` : `Ver os ${sem.length}`}</button>}</span></div></div>)}
        <section className="v3-folha v3-cq-bloco"><header><h2>Uma reunião guarda</h2></header><p className="v3-cq-estado">Pauta, ata e a gravação do áudio. O VYBES transcreve e sugere as demandas que saíram dela.</p></section>
        <section className="v3-folha v3-cq-bloco" aria-label="Tipos no mês"><header><h2>Tipos</h2><small>{T.mesDe(hoje)}</small></header>{!tipos.length ? <p className="v3-cq-estado">Nenhuma reunião neste mês.</p> : tipos.map((t) => <button key={t.tipo} type="button" className="v3-cq-item v3-ca-pesa" role="switch" aria-checked={f.tipo === t.tipo} onClick={() => setF((x) => ({ ...x, tipo: x.tipo === t.tipo ? '' : t.tipo }))}><span><b>{t.nome}</b><i style={{ width: `${t.pct}%` }} /></span><small className="v3-num">{t.n}</small></button>)}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('agenda')}><span><b>Agenda</b></span><small>reuniões e captações</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('onboarding')}><span><b>Onboarding</b></span><small>kickoffs e questionário</small></button>
          {sem.length > 0 && <button type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => setSemProxima(true)}><span><b>Sem a próxima reunião</b></span><small>{sem.length}</small></button>}</section>
      </motion.aside>

      {janela && naJanela && <JanelaDaReuniao l={linhaDoCliente(janela.clienteId)} d={resp?.clientes?.[janela.clienteId] || {}} r={naJanela.r} hoje={hoje} aoFechar={() => setJanela(null)} aoGravar={() => lida.recarregar()} />}
      {nova && <Nova clientes={clientes.filter((c) => resp?.clientes?.[c.id]?.pode)} resp={resp} hoje={hoje} aoFechar={() => setNova(false)} aoGravar={() => lida.recarregar()} />}
      {semProxima && <Janela titulo="Sem a próxima reunião" sub={C.pl(sem.length, 'cliente ativo', 'clientes ativos')} largura={440} aoFechar={() => setSemProxima(false)}><div className="v3-cl-seg"><ul>{sem.map((c) => <li key={c.id}><button type="button" title="Abrir as reuniões do cliente" onClick={() => { abrirFicha(c.nome, 'reunioes'); irPara('clientes'); }}><b>{c.nome}</b><small>abrir as reuniões dele</small></button></li>)}</ul></div></Janela>}
    </motion.section>
  );
}

// Nova reunião a partir da tela: primeiro o cliente; a pauta sugerida dele já vem escrita na janela.
function Nova({ clientes, resp, hoje, aoFechar, aoGravar }: { clientes: T.Cliente[]; resp: T.Resposta | undefined; hoje: string; aoFechar: () => void; aoGravar: () => void }) {
  const [id, setId] = useState(''), c = clientes.find((x) => x.id === id);
  if (c) return <JanelaDaReuniao l={{ id: c.id, nome: c.nome } as C.Linha} d={resp?.clientes?.[c.id] || {}} r={null} hoje={hoje} aoFechar={aoFechar} aoGravar={aoGravar} />;
  return (<Janela titulo="Nova reunião" sub="Escolha o cliente da reunião" largura={440} aoFechar={aoFechar}>
    <div className="v3-fo-form">{!clientes.length ? <p className="v3-cq-estado">Nenhum cliente em que você possa registrar reunião.</p> : <label><b>Cliente</b><select data-foco="" value={id} onChange={(e) => setId(e.target.value)}><option value="">Escolha o cliente</option>{clientes.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>}
      <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button></p></div></Janela>);
}
