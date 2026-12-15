// ROTEIROS (rota `roteiros`, dentro de Agenda e captações; vybe-roteiros.js): a biblioteca dos roteiros do Google Docs —
// cada um com o cliente, as peças que descreve e os conteúdos do painel que saíram dele —, o cartão laranja do roteiro
// solto, o filtro por cliente e as janelas de incluir, editar e ligar conteúdos. As contas estão em regras/roteiros.ts.
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { cascata, chega, mola } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import * as R from '../../regras/roteiros.ts';
import '../telas.css';
import '../demandas/demandas.css';
import './agenda.css';

const CAMINHO = '/api/painel?area=roteiros';
type Cliente = { id: string | number; nome: string };
type Aberta = { tipo: 'incluir' } | { tipo: 'editar' | 'ligar'; roteiro: R.Roteiro };
const gravar = <T = { ok: boolean }>(corpo: Record<string, unknown>) => pedir<T>(CAMINHO, { method: 'POST', body: JSON.stringify(corpo) });
const cor = (c?: string) => (c ? ({ '--cor': c } as React.CSSProperties) : undefined);

export default function Roteiros() {
  const consulta = useConsulta<{ roteiros?: R.Roteiro[]; clientes?: Cliente[] }>(CAMINHO, { validade: 60_000 });
  const [f, setF] = useState<R.Filtro>(R.FILTRO_INICIAL);
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const [buscando, setBuscando] = useState(false);
  const lista = useMemo(() => consulta.dados?.roteiros || [], [consulta.dados]), clientes = consulta.dados?.clientes || [];
  const vistos = useMemo(() => R.filtrar(lista, f), [lista, f]), L = R.laranja(lista, f.soSem);
  const buscarNoDrive = async () => { if (buscando) return; setBuscando(true);
    try { const r = await gravar<{ novos?: unknown[] }>(R.CORPO.drive()), n = r.novos?.length || 0; avisar(R.AVISO.drive(n), { tipo: n ? 'ok' : 'info', ms: 6000 }); if (n) consulta.recarregar(); } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 6000 }); } finally { setBuscando(false); } };
  const agir = () => { if (L.acao === 'incluir' || !L.roteiro) setAberta({ tipo: 'incluir' }); else setAberta({ tipo: L.acao, roteiro: L.roteiro }); };
  const carregou = Boolean(consulta.dados);

  return (
    <motion.section className="v3-ac v3-ro" variants={cascata()} initial="fora" animate="dentro" aria-label="Roteiros">
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div><h1>Roteiros</h1><small>{carregou ? R.subtitulo(lista) : 'Agenda e captações · biblioteca de roteiros'}</small></div>
        <div className="v3-hoje-topo-lado">
          <input type="search" className="v3-ac-busca v3-ro-busca" placeholder="Buscar roteiro ou peça" aria-label="Buscar roteiro ou peça" value={f.busca} onChange={(e) => setF((x) => ({ ...x, busca: e.target.value }))} />
          <button type="button" className="v3-ficha" title="Voltar para a agenda da semana" onClick={() => irPara('agenda')}>Agenda</button>
          <button type="button" className="v3-ficha" disabled={buscando} title="Procurar roteiros novos na pasta da Vybe no Drive" onClick={() => void buscarNoDrive()}>{buscando ? 'Buscando…' : 'Buscar no Drive'}</button>
          <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setAberta({ tipo: 'incluir' })}>Incluir roteiro</button>
        </div>
      </motion.header>

      <motion.div className="v3-ro-lista" variants={chega} aria-label="Roteiros">
        {consulta.erro && !carregou ? <div className="v3-folha v3-ro-estado"><div className="v3-falha" role="alert">Não deu para abrir os roteiros: {consulta.erro.message}<button type="button" className="v3-botao" onClick={consulta.recarregar}>Tentar de novo</button></div></div>
          : !carregou ? <div className="v3-folha v3-ro-estado"><p className="v3-cq-estado">Carregando os roteiros</p></div>
          : !lista.length ? <div className="v3-folha v3-ro-estado"><div className="v3-vazio"><b>{R.VAZIOS.nenhum[0]}</b><span>{R.VAZIOS.nenhum[1]}</span><button type="button" className="v3-botao" onClick={() => setAberta({ tipo: 'incluir' })}>Incluir roteiro</button></div></div>
          : !vistos.length ? <div className="v3-folha v3-ro-estado"><div className="v3-vazio"><b>{R.VAZIOS.filtro[0]}</b><span>{R.VAZIOS.filtro[1]}</span><button type="button" className="v3-botao" onClick={() => setF(R.FILTRO_INICIAL)}>Ver todos</button></div></div>
          : R.porMes(vistos).map((m) => (<div key={m.mes} className="v3-ro-mes">{m.titulo && <h2>{m.titulo}</h2>}
            {m.roteiros.map((r) => { const aviso = R.avisoDoRoteiro(r); return (
              <article key={r.id} className="v3-folha v3-ro-cartao">
                <header><Logo nome={r.cliente || '+'} /><span><b title={r.titulo}>{r.titulo}</b><small>{R.linhaDoRoteiro(r)}</small></span>{aviso && <em data-tom="atencao">{aviso}</em>}
                  <button type="button" className="v3-dm-link" aria-haspopup="dialog" onClick={() => setAberta({ tipo: 'editar', roteiro: r })}>Editar</button>
                  <a className="v3-ficha" href={r.link} target="_blank" rel="noopener noreferrer">Abrir no Docs</a>
                  <button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={() => setAberta({ tipo: r.cliente_id ? 'ligar' : 'editar', roteiro: r })}>{r.cliente_id ? 'Ligar conteúdos' : 'Escolher o cliente'}</button></header>
                <div className="v3-ro-corpo">
                  <section><h3>peças do roteiro</h3>{r.pecas.length ? <ul>{r.pecas.map((p, i) => <li key={i}>{p}</li>)}</ul> : <p className="v3-ac-nota">As peças estão no doc.</p>}</section>
                  <section><h3>conteúdos que saíram dele</h3>{r.conteudos.length ? <ul>{r.conteudos.map((c) => { const x = R.conteudoDoCartao(c); return <li key={c.id}><span title={c.titulo}>{x.formato && <><b>{x.formato}</b> · </>}{x.texto}</span>{c.status && <span className="v3-selo" style={cor(c.status_cor)}><i aria-hidden="true" />{c.status}</span>}</li>; })}</ul> : <p className="v3-ac-nota" data-tom="atencao">nenhum conteúdo ligado ainda</p>}</section>
                </div>
              </article>); })}</div>))}
      </motion.div>

      <motion.aside className="v3-ac-lado" variants={chega} aria-label="Consulta">
        {carregou && (<>
          <div className="v3-borda-luz v3-acao"><div className="v3-borda-luz-dentro v3-guia"><small>Agora · {L.rotulo}</small><div className="v3-guia-frase">{L.numero && <b className="v3-guia-num v3-num">{L.numero}</b>}<b>{L.frase}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
            <span className="v3-fl-botoes"><motion.button type="button" className="v3-botao" data-tipo="claro" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={agir}>{L.botao}</motion.button>{L.ver && <motion.button type="button" className="v3-botao" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => setF((x) => ({ ...x, soSem: !x.soSem, cliente: '' }))}>{L.ver}</motion.button>}</span></div></div>
          <section className="v3-folha v3-cq-bloco" aria-label="Por cliente"><header><h2>Por cliente</h2><small>{R.totalDeRoteiros(lista.length)}</small></header>
            {!lista.length ? <p className="v3-cq-estado">Os clientes aparecem aqui com o primeiro roteiro.</p> : R.porCliente(lista).map((c) => <button key={c.id} type="button" className="v3-cq-item" role="switch" aria-checked={f.cliente === c.id} onClick={() => setF((x) => ({ ...x, cliente: x.cliente === c.id ? '' : c.id, soSem: false }))}><span>{c.id !== 'sem' && <Logo nome={c.nome} />}<b>{c.nome}</b></span><small>{f.cliente === c.id ? '✓ ' : ''}{c.n}</small></button>)}
          </section>
          <section className="v3-folha v3-cq-bloco" aria-label="Antes de gravar"><header><h2>Antes de gravar</h2><small>30 dias</small></header>
            <button type="button" className="v3-cq-item" onClick={() => irPara('agenda')}><span><b>Peças sem roteiro</b> · na Agenda, em “Precisa de você”</span></button>
          </section>
        </>)}
      </motion.aside>

      {aberta?.tipo === 'incluir' && <Incluir clientes={clientes} cliente={f.cliente && f.cliente !== 'sem' ? f.cliente : ''} aoFechar={() => setAberta(null)} aoGravar={consulta.recarregar} />}
      {aberta?.tipo === 'editar' && <Editar r={aberta.roteiro} clientes={clientes} aoFechar={() => setAberta(null)} aoGravar={consulta.recarregar} />}
      {aberta?.tipo === 'ligar' && <Ligar r={aberta.roteiro} aoFechar={(mudou) => { setAberta(null); if (mudou) consulta.recarregar(); }} />}
    </motion.section>
  );
}

const Clientes = ({ clientes, valor, aoMudar }: { clientes: Cliente[]; valor: string; aoMudar: (v: string) => void }) => <label className="v3-aj-campo"><b>Cliente</b><select value={valor} onChange={(e) => aoMudar(e.target.value)}><option value="">Sem cliente</option>{clientes.map((c) => <option key={String(c.id)} value={String(c.id)}>{c.nome}</option>)}</select></label>;

function Incluir({ clientes, cliente, aoFechar, aoGravar }: { clientes: Cliente[]; cliente: string; aoFechar: () => void; aoGravar: () => void }) {
  const [link, setLink] = useState(''), [titulo, setTitulo] = useState(''), [cli, setCli] = useState(cliente), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const incluir = async (e: FormEvent) => { e.preventDefault(); const recusa = R.recusaDeIncluir(link, titulo); if (recusa) { setErro(recusa); return; } setErro(''); setIndo(true);
    try { const r = await gravar<{ avisos?: string[] }>(R.CORPO.incluir(link, titulo, cli)); avisar(R.AVISO.incluido(r.avisos), { tipo: r.avisos?.length ? 'info' : 'ok', ms: 7000 }); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (
    <Janela titulo="Incluir roteiro" sub="Agenda · biblioteca de roteiros" largura={520} aoFechar={aoFechar}>
      <form className="v3-aj" onSubmit={incluir}>
        <p className="v3-aj-nota">{R.DICA_DE_INCLUIR}</p>
        <label className="v3-aj-campo"><b>Link do Google Docs</b><input data-foco="" inputMode="url" placeholder="https://docs.google.com/document/d/…" value={link} onChange={(e) => setLink(e.target.value)} /></label>
        <label className="v3-aj-campo"><b>Nome</b><input maxLength={300} placeholder="Ex.: Roteiros Hellen Rocha – novembro" value={titulo} onChange={(e) => setTitulo(e.target.value)} /></label>
        <Clientes clientes={clientes} valor={cli} aoMudar={setCli} />
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <div className="v3-aj-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Incluindo…' : 'Incluir'}</button></div>
      </form>
    </Janela>);
}

function Editar({ r, clientes, aoFechar, aoGravar }: { r: R.Roteiro; clientes: Cliente[]; aoFechar: () => void; aoGravar: () => void }) {
  const [titulo, setTitulo] = useState(r.titulo), [cli, setCli] = useState(String(r.cliente_id || '')), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const enviar = async (corpo: Record<string, unknown>, aviso: string) => { setErro(''); setIndo(true); try { await gravar(corpo); avisar(aviso); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  const salvar = (e: FormEvent) => { e.preventDefault(); const recusa = R.recusaDeEditar(titulo); if (recusa) { setErro(recusa); return; } void enviar(R.CORPO.editar(r.id, titulo, cli), R.AVISO.salvo); };
  const tirar = async () => { if ((await perguntar({ titulo: R.PERGUNTA_DE_TIRAR.titulo, texto: R.PERGUNTA_DE_TIRAR.texto, confirmar: 'Tirar da biblioteca', perigo: true })) !== null) void enviar(R.CORPO.tirar(r.id), R.AVISO.tirado); };
  return (
    <Janela titulo="Editar roteiro" sub="Agenda · biblioteca de roteiros" largura={520} aoFechar={aoFechar}>
      <form className="v3-aj" onSubmit={salvar}>
        <label className="v3-aj-campo"><b>Nome</b><input data-foco="" maxLength={300} value={titulo} onChange={(e) => setTitulo(e.target.value)} /></label>
        <Clientes clientes={clientes} valor={cli} aoMudar={setCli} />
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <div className="v3-aj-pe"><button type="button" className="v3-dm-link" data-tom="perigo" disabled={indo} onClick={() => void tirar()}>Tirar da biblioteca</button><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar'}</button></div>
      </form>
    </Janela>);
}

// Ligar: os conteúdos do cliente perto da data do roteiro, os que parecem ter saído dele primeiro; a busca acha os outros.
function Ligar({ r, aoFechar }: { r: R.Roteiro; aoFechar: (mudou: boolean) => void }) {
  const [busca, setBusca] = useState(''), [termo, setTermo] = useState(''), [marcas, setMarcas] = useState<Record<string, boolean>>({}), [indo, setIndo] = useState(''), mudou = useRef(false);
  useEffect(() => { const t = setTimeout(() => setTermo(busca), 250); return () => clearTimeout(t); }, [busca]);
  const c = useConsulta<{ candidatos?: R.Conteudo[]; aviso?: string }>(`${CAMINHO}&acao=candidatos&roteiro=${encodeURIComponent(String(r.id))}&busca=${encodeURIComponent(termo)}`, { validade: 5_000 });
  const lista = c.dados?.candidatos || [], ligado = (x: R.Conteudo) => marcas[String(x.id)] ?? Boolean(x.ligado);
  const ligar = async (x: R.Conteudo) => { const novo = !ligado(x), id = String(x.id); setIndo(id);
    try { await gravar(R.CORPO.ligar(r.id, x.id, !novo)); setMarcas((m) => ({ ...m, [id]: novo })); mudou.current = true; } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 6000 }); } finally { setIndo(''); } };
  const fechar = () => aoFechar(mudou.current);
  return (
    <Janela titulo={`Conteúdos de “${r.titulo}”`} sub={r.cliente || 'Sem cliente'} largura={600} aoFechar={fechar} pe={<button type="button" className="v3-botao" data-tipo="claro" onClick={fechar}>Pronto</button>}>
      <div className="v3-aj">
        <p className="v3-aj-nota">{R.DICA_DE_LIGAR}</p>
        <input type="search" data-foco="" placeholder="Buscar conteúdo pelo nome" aria-label="Buscar conteúdo" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <section className="v3-aj-lista" aria-label="Conteúdos">
          {c.erro && !c.dados ? <small>Não deu para buscar os conteúdos: {c.erro.message}</small> : !c.dados ? <small>Procurando conteúdos</small> : !lista.length ? <small><b>{R.VAZIOS.candidatos(termo)}</b> · {c.dados.aviso || 'Busque o conteúdo pelo nome.'}</small>
            : lista.map((x) => <label key={x.id} className="v3-aj-peca" data-sugerido={x.sugerido && !ligado(x) ? '' : undefined}><input type="checkbox" checked={ligado(x)} disabled={indo === String(x.id)} aria-label={`Ligar ${x.titulo}`} onChange={() => void ligar(x)} /><span><b>{x.titulo}</b><small>{R.linhaDoCandidato(x)}</small></span>{x.status && <span className="v3-selo" style={cor(x.status_cor)}><i aria-hidden="true" />{x.status}</span>}</label>)}
        </section>
      </div>
    </Janela>);
}
