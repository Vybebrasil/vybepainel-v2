// PROJETOS PONTUAIS (rota `projetos`; inventário v3/inventario/projetos-pontuais.md): evento, lançamento e site fora do
// mensal. Duas vistas (Linha do tempo e Cartões), a página do projeto com as etapas e os marcos, e o formulário de criar
// e editar (só gestão). Duas gravações: salvar o projeto e marcar/reabrir uma etapa.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { atualizarPecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { cascata, chega, mola } from '../../motor/movimento';
import { Filtro } from '../../pecas/Filtro';
import { Logo } from '../../pecas/Logo';
import * as P from '../../regras/projetos.ts';
import { abrirPeca } from '../peca/aberta';
import '../telas.css';
import '../demandas/demandas.css';
import '../painel/painel.css';
import '../aprovacao/aprovacao.css';
import './projetos.css';

const ROTA = '/api/painel?area=setor_pessoas';
const gravar = <T,>(corpo: Record<string, unknown>) => pedir<T>(ROTA, { method: 'POST', body: JSON.stringify(corpo) });
const pct = (n: number): CSSProperties => ({ left: `${n}%` });

export default function Projetos() {
  const relogio = useHoje();
  const consulta = useConsulta<P.Dados>(`${ROTA}&aba=projetos`, { validade: 60_000 });
  const d = consulta.dados, hoje = d?.hoje || relogio, todos = useMemo(() => d?.projetos || [], [d]);
  const [vista, setVista] = useState<'tempo' | 'cartoes'>('tempo'), [f, setF] = useState<P.Filtros>(P.FILTROS_PADRAO), [aberto, setAberto] = useState<string | null>(null), [form, setForm] = useState<P.Form | null>(null);
  const [ajuda, setAjuda] = useState(false), [todosOsCartoes, setTodosOsCartoes] = useState(false), [marcando, setMarcando] = useState<Record<string, boolean>>({});
  const filtrados = useMemo(() => P.filtrar(todos, f), [todos, f]), contas = P.contas(todos), opcoes = P.opcoes(todos), gestao = Boolean(d?.gestao);
  // Nos Cartões, sem escolha, o primeiro da lista já vem aberto ao lado; "Fechar" guarda '' (fechado de propósito).
  const projeto = aberto === '' ? null : todos.find((p) => p.id === aberto) || (vista === 'cartoes' && !form ? filtrados[0] || null : null);
  const naLinha = useMemo(() => new Map((d?.linha?.projetos || []).map((p) => [p.id, p])), [d]);
  const abrir = (id: string) => { setForm(null); setAberto(id); };
  const cartao = P.cartao(todos, hoje), carga = P.cargaDosProjetos(d?.carga, d?.capacidade);

  async function salvar() {
    if (!form) return; const falta = P.faltaNoForm(form); if (falta) { avisar(falta, { tipo: 'erro', ms: 6000 }); return; }
    const corpo = P.corpoDeSalvar(form);
    try { const r = await gravar<{ id?: string; demandas?: unknown[] }>(corpo); avisar(P.avisoDeSalvo(r.demandas?.length || 0), { ms: 6000 }); setForm(null); if (r.id) setAberto(String(r.id)); consulta.recarregar(); if (r.demandas?.length) void atualizarPecas().catch(() => undefined); }
    catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 8000 }); throw e; }
  }
  // Marcar ou reabrir uma etapa: muda na hora e volta se o servidor recusar.
  async function marcar(e: P.Etapa, feita: boolean) {
    const id = String(e.id); if (id in marcando) return; setMarcando((m) => ({ ...m, [id]: feita }));
    try { await gravar(P.corpoDaEtapa(id, feita)); avisar(P.avisoDaEtapa(feita), { ms: 3500 }); consulta.recarregar(); await new Promise((r) => setTimeout(r, 700)); }
    catch (erro) { avisar(mensagemDe(erro), { tipo: 'erro', ms: 7000 }); }
    finally { setMarcando((m) => { const x = { ...m }; delete x[id]; return x; }); }
  }
  const feitaAgora = (e: P.Etapa) => (String(e.id) in marcando ? marcando[String(e.id)] : Boolean(e.feita));

  const ladoDaLinha = form ? <Formulario form={form} setForm={setForm} d={d} aoSalvar={salvar} /> : projeto ? <Pagina p={projeto} d={d!} hoje={hoje} feitaAgora={feitaAgora} marcando={marcando} aoMarcar={marcar} aoFechar={() => setAberto('')} aoEditar={(nova) => setForm(P.formDe(projeto, nova, hoje))} aoVerNaLinha={() => setVista('tempo')} /> : null;

  return (
    <motion.section className="v3-pp" data-vista={vista} data-com-painel={ladoDaLinha && vista === 'tempo' ? '' : undefined} variants={cascata()} initial="fora" animate="dentro" aria-label="Projetos pontuais">
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div><h1>Projetos pontuais</h1><small>{P.subtitulo(d, Boolean(consulta.erro), vista === 'tempo')}</small></div>
        <div className="v3-hoje-topo-lado">
          {todos.length > 0 && <div className="v3-pn-abas" role="radiogroup" aria-label="Como ver os projetos">{([['tempo', 'Linha do tempo'], ['cartoes', 'Cartões']] as const).map(([id, nome]) => <button key={id} type="button" role="radio" className="v3-ficha" aria-checked={vista === id} aria-pressed={vista === id} onClick={() => setVista(id)}>{nome}</button>)}</div>}
          <input type="search" className="v3-dm-busca" placeholder="Buscar projeto" aria-label="Buscar projeto" value={f.busca} onChange={(e) => setF((x) => ({ ...x, busca: e.target.value }))} />
          {todos.length > 0 && (<>
            <Filtro nome="Mostrar" valor={f.mostrar === 'encerrados' ? 'Encerrados' : ''} vazio="em andamento" largura={220}>{(fechar) => (<>
              <button type="button" className="v3-popover-item" aria-current={f.mostrar === 'abertos'} onClick={() => { setF((x) => ({ ...x, mostrar: 'abertos' })); fechar(); }}>Em andamento <b className="v3-num">{contas.abertos}</b></button>
              <button type="button" className="v3-popover-item" aria-current={f.mostrar === 'encerrados'} onClick={() => { setF((x) => ({ ...x, mostrar: 'encerrados' })); fechar(); }}>Encerrados <b className="v3-num">{contas.encerrados}</b></button></>)}</Filtro>
            {opcoes.tipos.length > 0 && <Filtro nome="Tipo" valor={f.tipo ? P.tipoDe(f.tipo) : ''} largura={200}>{(fechar) => (<><button type="button" className="v3-popover-item" aria-current={!f.tipo} onClick={() => { setF((x) => ({ ...x, tipo: '' })); fechar(); }}>Todos</button>{opcoes.tipos.map(([k, nome]) => <button key={k} type="button" className="v3-popover-item" aria-current={f.tipo === k} onClick={() => { setF((x) => ({ ...x, tipo: k })); fechar(); }}>{nome}</button>)}</>)}</Filtro>}
            {opcoes.clientes.length > 0 && <Filtro nome="Cliente" valor={f.cliente} largura={240}>{(fechar) => (<><button type="button" className="v3-popover-item" aria-current={!f.cliente} onClick={() => { setF((x) => ({ ...x, cliente: '' })); fechar(); }}>Todos</button>{opcoes.clientes.map((c) => <button key={c} type="button" className="v3-popover-item" aria-current={f.cliente === c} onClick={() => { setF((x) => ({ ...x, cliente: c })); fechar(); }}>{c}</button>)}</>)}</Filtro>}
            {opcoes.responsaveis.length > 0 && <Filtro nome="Responsável" valor={f.resp.split(' ')[0]} largura={240} dica="Responsável por etapa">{(fechar) => (<><button type="button" className="v3-popover-item" aria-current={!f.resp} onClick={() => { setF((x) => ({ ...x, resp: '' })); fechar(); }}>Todos</button>{opcoes.responsaveis.map((c) => <button key={c} type="button" className="v3-popover-item" aria-current={f.resp === c} onClick={() => { setF((x) => ({ ...x, resp: c })); fechar(); }}>{c}</button>)}</>)}</Filtro>}
          </>)}
          {gestao && <motion.button type="button" className="v3-botao" data-tipo="acao" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => setForm(P.formNovo(hoje))}>+ Novo projeto</motion.button>}
        </div>
      </motion.header>

      <motion.section className="v3-folha v3-pp-folha" variants={chega} aria-label={vista === 'tempo' ? 'Linha do tempo dos projetos' : 'Projetos em cartões'} aria-busy={consulta.carregando}>
        {!d ? (consulta.erro ? <div className="v3-ap-vazio" role="alert"><b>Não deu para abrir agora</b><p>{consulta.erro.message}</p><button type="button" className="v3-botao" onClick={() => consulta.recarregar()}>Tentar de novo</button></div> : <div className="v3-ap-vazio" role="status"><b>Carregando os projetos</b></div>) : (<>
          {consulta.erro && <p className="v3-pp-erro" role="alert">Não foi possível atualizar: {consulta.erro.message} <button type="button" className="v3-dm-link" onClick={() => consulta.recarregar()}>Tentar de novo</button></p>}
          {d.provisionado === false && <p className="v3-dm-nota">{P.SEM_MIGRACAO}</p>}
          <div className="v3-fl-cab"><h2>{P.cabecaDaFolha(filtrados.length, f)}<small>· fora do mensal</small></h2>
            {vista === 'tempo' && <span className="v3-pp-legenda" aria-label="Legenda">{([['ok', 'feita'], ['curso', 'em curso'], ['atrasada', 'atrasada'], ['', 'a fazer']] as const).map(([tom, nome]) => <span key={nome}><i data-tom={tom || undefined} />{nome}</span>)}</span>}</div>
          {!todos.length ? <div className="v3-ap-vazio"><b>{P.VAZIO.titulo}</b><p>{P.VAZIO.texto}</p>{gestao && <button type="button" className="v3-botao" data-tipo="tinta" onClick={() => setForm(P.formNovo(hoje))}>Criar o primeiro projeto</button>}</div>
            : !filtrados.length ? <div className="v3-ap-vazio"><b>{P.VAZIO.filtro}</b><p>{P.VAZIO.filtroTexto}</p></div>
            : vista === 'tempo' ? (
              <div className="v3-pp-tempo" role="region" aria-label="Linha do tempo dos projetos" tabIndex={0}>
                <div className="v3-pp-regua"><span />{<div>{(d.linha?.semanas || []).map((s) => <small key={s.inicio} style={pct(s.esq)}>{P.dm(s.inicio)}</small>)}</div>}</div>
                <div className="v3-pp-linhas">
                  <div className="v3-pp-grade" aria-hidden="true"><span /><div>{(d.linha?.semanas || []).map((s) => <i key={s.inicio} style={pct(s.esq)} />)}{d.linha?.hoje != null && <i data-hoje="" style={pct(d.linha.hoje)} />}</div></div>
                  {filtrados.map((p) => { const l = naLinha.get(p.id) || p; return (
                    <div key={p.id} className="v3-pp-projeto" data-aberto={projeto?.id === p.id ? '' : undefined}>
                      <div className="v3-pp-cabeca"><Logo nome={p.cliente || 'Vybe'} /><button type="button" title="Abrir o projeto ao lado" onClick={() => abrir(p.id)}><b>{p.nome}</b></button><span>· {p.cliente || 'interno'}</span><em>{P.entregaDe(p)}</em></div>
                      {l.etapas.length ? l.etapas.map((e) => (
                        <button key={e.id} type="button" className="v3-pp-etapa" title={P.dicaDaEtapa(e, hoje)} onClick={() => abrir(p.id)}>
                          <span><i aria-hidden="true">{e.responsavel_nome ? P.iniciais(e.responsavel_nome) : '?'}</i>{e.nome}</span>
                          <span className="v3-pp-faixa">{e.pos && <b data-tom={P.tomDaEtapa(e, hoje) || undefined} style={{ left: `${e.pos.esq}%`, width: `${e.pos.larg}%` }} />}</span>
                        </button>)) : <p className="v3-dm-nota">Sem etapas ainda.</p>}
                    </div>); })}
                </div>
              </div>
            ) : (
              <div className="v3-pp-cartoes">
                {(todosOsCartoes ? filtrados : filtrados.slice(0, ladoDaLinha ? 4 : 6)).map((p) => { const c = P.cartaoDoProjeto(p, hoje); return (
                  <button key={p.id} type="button" className="v3-pp-cartao" aria-pressed={projeto?.id === p.id} onClick={() => abrir(p.id)}>
                    <span><small>{c.cliente}</small><em data-tom={c.situacao.tom || undefined}>{c.situacao.texto}</em></span>
                    <b>{p.nome}</b>
                    <span className="v3-ap-contra" data-uma=""><i><b style={{ width: `${c.pct}%` }} /></i></span><small>{c.conta}</small>
                    <span>{c.avatares.length > 0 && <span className="v3-pp-avatares">{c.avatares.map((a, k) => <i key={k}>{a}</i>)}{c.mais > 0 && <i>+{c.mais}</i>}</span>}<small data-tom={c.vencida ? 'perigo' : undefined}>{c.proxima}</small></span>
                  </button>); })}
                {!todosOsCartoes && filtrados.length > (ladoDaLinha ? 4 : 6) && <p className="v3-dm-nota v3-pp-resto">{P.restoDosCartoes(filtrados.slice(ladoDaLinha ? 4 : 6))} · <button type="button" className="v3-dm-link" onClick={() => setTodosOsCartoes(true)}>mostrar</button></p>}
              </div>)}
          {todos.length > 0 && vista === 'tempo' && <p className="v3-pp-pe"><b>De olho</b>{P.deOlho(todos, hoje).map((o) => <span key={o.texto} data-tom={o.tom || undefined}>{o.texto}</span>)}</p>}
        </>)}
      </motion.section>

      <motion.aside className="v3-ap-carta v3-pp-lado" variants={chega} aria-label={ladoDaLinha ? 'Projeto' : 'Consulta'}>
        <AnimatePresence mode="wait" initial={false}>
          {ladoDaLinha ? <motion.div key={form ? 'form' : `p${projeto?.id}`} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={mola.assentar}>{ladoDaLinha}</motion.div> : d && (
            <motion.div key="consulta" className="v3-pp-consulta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="v3-borda-luz v3-acao" aria-label="O que pede você agora"><div className="v3-borda-luz-dentro v3-guia">
                <small>{cartao.rotulo}</small><div className="v3-guia-frase">{cartao.numero && <b className="v3-guia-num v3-num">{cartao.numero}</b>}<b>{cartao.frase}</b></div><p className="v3-fl-apoio">{cartao.apoio}</p>
                {(cartao.projeto || gestao) && <span className="v3-fl-botoes">
                  <button type="button" className="v3-botao" data-tipo="claro" onClick={() => (cartao.projeto ? abrir(cartao.projeto.id) : setForm(P.formNovo(hoje)))}>{cartao.botao}</button>
                  {cartao.segundo && gestao && cartao.projeto && <button type="button" className="v3-botao" onClick={() => setForm(P.formDe(cartao.projeto!))}>{cartao.segundo}</button>}</span>}
              </div></div>
              <section className="v3-folha v3-dm-bloco"><h2>Carga com os projetos<small>abertas / limite</small></h2>
                {carga.length ? carga.map((c) => <div key={c.id} className="v3-ap-contra v3-pp-carga" data-tom={c.tom || undefined} title={c.dica}><span><i aria-hidden="true">{c.iniciais}</i>{c.nome}</span><i><b style={{ width: `${c.pct}%` }} /></i><em className="v3-num"><b>{c.total}</b>/{c.capacidade}</em></div>) : <p className="v3-dm-nota">Ninguém com etapa de projeto nesta semana.</p>}</section>
              <section className="v3-folha v3-dm-bloco"><h2>Abrir</h2>
                <button type="button" className="v3-dm-link" onClick={() => setVista('cartoes')}><b>Cartões</b> · um por projeto</button>
                <button type="button" className="v3-dm-link" onClick={() => { setF((x) => ({ ...x, mostrar: 'encerrados' })); setVista('cartoes'); }}><b>Encerrados</b> · {contas.encerrados}</button>
                <button type="button" className="v3-dm-link" aria-expanded={ajuda} onClick={() => setAjuda((v) => !v)}><b>Como funciona</b> · as etapas viram demandas na esteira</button>
                {ajuda && <p className="v3-dm-nota" role="note">{P.AJUDA}</p>}</section>
            </motion.div>)}
        </AnimatePresence>
      </motion.aside>
    </motion.section>
  );
}

// A página do projeto: situação, período, marcos, etapas (com a caixa de marcar), demandas ligadas e o rodapé.
function Pagina({ p, d, hoje, feitaAgora, marcando, aoMarcar, aoFechar, aoEditar, aoVerNaLinha }: { p: P.Projeto; d: P.Dados; hoje: string; feitaAgora: (e: P.Etapa) => boolean; marcando: Record<string, boolean>; aoMarcar: (e: P.Etapa, feita: boolean) => Promise<void>; aoFechar: () => void; aoEditar: (comEtapaNova: boolean) => void; aoVerNaLinha: () => void }) {
  const sit = P.situacao(p, hoje), gente = P.pessoasDe(p), m = P.marcos(p, hoje), prox = P.proximaDe(p), vencidas = P.vencidasDe(p, hoje), demandas = P.demandasDoProjeto(p, hoje), gestao = Boolean(d.gestao);
  return (
    <section className="v3-folha v3-pp-pagina" aria-label={`Projeto ${p.nome}`}>
      <header><small>{p.cliente || 'Projeto interno'}</small><em data-tom={sit.tom || undefined}>{sit.texto}</em><em>{P.tipoDe(p.tipo)}</em>
        <span>{gestao && <button type="button" className="v3-ficha" onClick={() => aoEditar(false)}>Editar</button>}<button type="button" className="v3-ficha" title="Ver na linha do tempo" onClick={aoVerNaLinha}>Linha do tempo</button><button type="button" className="v3-ficha" onClick={aoFechar}>Fechar</button></span></header>
      <div className="v3-pp-titulo"><div><h2>{p.nome}</h2><p>{P.periodo(p)}{gente.length > 0 && ` · com ${P.nomesJuntos(gente)}`}</p></div><div><b className="v3-num">{P.pctEtapas(p.etapas)}%</b><small>{P.contaEtapas(p.etapas)}</small></div></div>
      {p.descricao && <p className="v3-pp-descricao">{p.descricao}</p>}
      {m ? (
        <div className="v3-pp-marcos" role="img" aria-label={m.fala}>
          <div><i style={{ width: `${m.feito}%` }} />{m.hoje != null && <u style={pct(m.hoje)} title="hoje" />}{m.pontos.map((x) => <span key={x.nome + x.esq} data-tipo={x.tipo || undefined} style={pct(x.esq)} title={`${x.nome} · ${x.data}`} />)}</div>
          <p><small>{m.inicio}</small><small>{m.hoje != null ? 'hoje' : ''}</small><small>{m.fim}</small></p>
        </div>) : <div className="v3-ap-contra" data-uma=""><i><b style={{ width: `${P.pctEtapas(p.etapas)}%` }} /></i></div>}
      {p.etapas.length ? <ul className="v3-pp-etapas">{p.etapas.map((e) => { const feita = feitaAgora(e), pode = P.podeMarcar(e, d), presa = P.presaNaDemanda(e), vencida = vencidas.includes(e), ehProx = e === prox; return (
        <li key={e.id} data-feita={feita ? '' : undefined}>
          <button type="button" className="v3-pp-caixa" aria-pressed={feita} aria-label={`${feita ? 'Reabrir' : 'Marcar como feita'}: ${e.nome}`} disabled={!pode || presa || String(e.id) in marcando} title={presa ? P.DICA_DA_PRESA : pode ? undefined : P.SO_QUEM_CUIDA} onClick={() => void aoMarcar(e, !feita)}>{feita ? '✓' : ''}</button>
          <span data-prox={ehProx ? '' : undefined}>{e.nome}{!feita && (vencida ? <em data-tom="perigo">vencida</em> : ehProx ? <em>próxima</em> : null)}{e.demanda_id && <button type="button" className="v3-dm-link" title={`Abrir a demanda desta etapa${e.demanda_status ? ` · ${e.demanda_status}` : ''}`} onClick={() => abrirPeca(`vybe:${e.demanda_id}`)}>demanda</button>}</span>
          <small data-tom={vencida && !feita ? 'perigo' : undefined}>{P.quandoEtapa({ ...e, feita }, hoje)}</small><i title={e.responsavel_nome || 'Sem responsável'}>{e.responsavel_nome ? P.iniciais(e.responsavel_nome) : '?'}</i>
        </li>); })}</ul> : <p className="v3-dm-nota">Nenhuma etapa ainda.</p>}
      {demandas && <p className="v3-pp-demandas"><span data-tom={demandas.atrasadas ? 'perigo' : undefined}>{demandas.texto}</span><button type="button" className="v3-ficha" title={demandas.dica} onClick={() => abrirPeca(demandas.alvo)}>Abrir</button></p>}
      <footer><small>{gente.length ? `${gente.length} ${gente.length === 1 ? 'pessoa' : 'pessoas'} nas etapas` : 'Ninguém nas etapas ainda'}</small>
        {gestao && <button type="button" className="v3-ficha" onClick={() => aoEditar(true)}>Nova etapa</button>}
        {prox && P.podeMarcar(prox, d) && !P.encerrado(p) && <button type="button" className="v3-botao" data-tipo="tinta" disabled={String(prox.id) in marcando} title={`Marca como feita: ${prox.nome}`} onClick={() => void aoMarcar(prox, true)}>{String(prox.id) in marcando ? 'Concluída' : 'Concluir etapa'}</button>}</footer>
    </section>
  );
}

// "Novo projeto" / "Editar projeto" (só gestão). O servidor confere tudo de novo.
function Formulario({ form: f, setForm, d, aoSalvar }: { form: P.Form; setForm: (f: P.Form | null) => void; d?: P.Dados; aoSalvar: () => Promise<void> }) {
  const [salvando, setSalvando] = useState(false), hoje = d?.hoje || '';
  useEffect(() => { const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[role="dialog"], .v3-popover')) setForm(null); }; addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla); }, [setForm]);
  const muda = (m: Partial<P.Form>) => setForm({ ...f, ...m }), etapa = (i: number, m: Partial<P.EtapaDoForm>) => muda({ etapas: f.etapas.map((e, k) => (k === i ? { ...e, ...m } : e)) });
  // ACIDENTE CORRIGIDO: dois cliques em "Salvar projeto" criavam dois projetos.
  const enviar = async () => { if (salvando) return; setSalvando(true); try { await aoSalvar(); } catch { /* o aviso já saiu */ } finally { setSalvando(false); } };
  const titulo = f.id ? 'Editar projeto' : 'Novo projeto';
  return (
    <form className="v3-folha v3-pp-form" aria-label={titulo} onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
      <h2>{titulo}</h2>
      <label className="v3-campo-f">Nome<input type="text" required maxLength={200} autoFocus value={f.nome} onChange={(e) => muda({ nome: e.target.value })} /></label>
      <div className="v3-pp-dois">
        <label className="v3-campo-f">Tipo<select value={f.tipo} onChange={(e) => muda({ tipo: e.target.value })}>{P.TIPOS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label className="v3-campo-f">Status<select value={f.status} onChange={(e) => muda({ status: e.target.value })}>{P.STATUS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      </div>
      <label className="v3-campo-f">Cliente{d?.clientes?.length ? <select value={f.cliente_id} onChange={(e) => muda({ cliente_id: e.target.value })}><option value="">{f.clienteAntigo ? `${f.clienteAntigo} (texto antigo)` : 'Projeto interno (sem cliente)'}</option>{d.clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
        : <input type="text" maxLength={200} value={f.clienteAntigo} onChange={(e) => muda({ clienteAntigo: e.target.value })} />}{f.cliente_id && !['concluido', 'cancelado'].includes(f.status) && <p>Com cliente e em andamento, cada etapa aberta vira uma demanda na esteira.</p>}</label>
      <div className="v3-pp-dois">
        <label className="v3-campo-f">Início<input type="date" required value={f.inicio} onChange={(e) => muda({ inicio: e.target.value })} /></label>
        <label className="v3-campo-f">Fim<input type="date" required value={f.fim} onChange={(e) => muda({ fim: e.target.value })} /></label>
      </div>
      <label className="v3-campo-f">Descrição<textarea rows={2} maxLength={2000} value={f.descricao} onChange={(e) => muda({ descricao: e.target.value })} /></label>
      <fieldset className="v3-pp-etapas-form"><legend>Etapas</legend>
        {f.etapas.map((e, i) => (
          <div key={i} className="v3-pp-etapa-form">
            <label className="v3-campo-f">Etapa<input type="text" required maxLength={200} value={e.nome} onChange={(ev) => etapa(i, { nome: ev.target.value })} /></label>
            <label className="v3-campo-f">Responsável<select value={e.responsavel} onChange={(ev) => etapa(i, { responsavel: ev.target.value })}><option value="">Sem responsável</option>{(d?.pessoas || []).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
            <label className="v3-campo-f">Início<input type="date" required value={e.inicio} onChange={(ev) => etapa(i, { inicio: ev.target.value })} /></label>
            <label className="v3-campo-f">Fim<input type="date" required value={e.fim} onChange={(ev) => etapa(i, { fim: ev.target.value })} /></label>
            <label className="v3-campo-f">Esforço<select value={e.esforco} onChange={(ev) => etapa(i, { esforco: Number(ev.target.value) })}>{P.ESFORCOS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
            <button type="button" className="v3-dm-link" data-tom="perigo" title={e.id ? 'Sai do projeto ao salvar. Se a etapa já virou demanda, a demanda continua na esteira.' : undefined} onClick={() => muda({ etapas: f.etapas.filter((_, k) => k !== i) })}>Remover</button>
          </div>))}
        <button type="button" className="v3-ficha" onClick={() => muda({ etapas: [...f.etapas, P.etapaNova(hoje || f.inicio)] })}>+ Adicionar etapa</button>
      </fieldset>
      <footer><button type="button" className="v3-botao" disabled={salvando} onClick={() => setForm(null)}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="acao" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar projeto'}</button></footer>
    </form>
  );
}
