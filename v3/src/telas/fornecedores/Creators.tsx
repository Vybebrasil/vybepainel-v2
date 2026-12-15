// CREATORS (rota `creators`; inventário v3/inventario/creators.md): a mesma casa dos Fornecedores — os quatro números,
// "Pede ação, na ordem" e a lista (o alcance de cada creator; a linha abre com o contato, as campanhas e os botões); à
// direita o cartão do mais grave, "Por status", "Por nicho" e os atalhos. As contas estão em regras/creators.ts. Quem
// não pode editar o comercial vê tudo, sem os botões que gravam.
import { motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { cascata, chega, mola } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as K from '../../regras/creators.ts';
import '../telas.css';
import '../demandas/demandas.css';
import './fornecedores.css';

const CAMINHO = '/api/painel?area=comercial';
const gravar = (corpo: Record<string, unknown>) => pedir<{ ok: boolean }>(CAMINHO, { method: 'POST', body: JSON.stringify(corpo) });
type Aberta = { tipo: 'ficha'; creator: K.Creator | null } | { tipo: 'campanha'; creator: K.Creator };

export default function Creators() {
  const hoje = useHoje(), consulta = useConsulta<K.Dados>(`${CAMINHO}&aba=creators`, { validade: 60_000 });
  const [f, setF] = useState<K.Filtro>(K.FILTRO_INICIAL), [aberta, setAberta] = useState(''), [janela, setJanela] = useState<Aberta | null>(null), [todosOsNichos, setTodosOsNichos] = useState(false);
  const Q = useMemo(() => K.montar(consulta.dados || { creators: [] }, hoje), [consulta.dados, hoje]), lista = useMemo(() => K.listar(Q.todos, f), [Q, f]);
  const carregou = Boolean(consulta.dados), L = K.laranja(Q), maior = Math.max(1, ...Q.porNicho.map((x) => x.n));
  const escolher = (chave: string) => setF((x) => ({ ...x, chave: x.chave === chave ? '' : chave }));
  const abrirUm = (id: string) => { setF(K.FILTRO_INICIAL); setAberta(id); };
  useEffect(() => { if (aberta) document.querySelector(`[data-creator="${CSS.escape(aberta)}"]`)?.scrollIntoView({ block: 'nearest' }); }, [aberta]);
  const agir = (b: { abre?: string; filtro?: string; novo?: boolean; edita?: string }) => { if (b.novo) setJanela({ tipo: 'ficha', creator: null }); else if (b.edita) { const c = Q.todos.find((x) => x.id === b.edita); if (c) setJanela({ tipo: 'ficha', creator: c }); } else if (b.abre) abrirUm(b.abre); else if (b.filtro) setF((x) => ({ ...x, chave: b.filtro! })); };
  const fazer = async (corpo: Record<string, unknown>, aviso: string) => { try { await gravar(corpo); avisar(aviso); consulta.recarregar(); return true; } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); return false; } };
  const arquivar = async (c: K.Creator) => { const p = K.perguntaDeArquivar(c); if ((await perguntar({ titulo: p.titulo, texto: p.texto, confirmar: 'Arquivar', perigo: true })) !== null && (await fazer(K.corpoDeArquivar(c.id), K.AVISO.arquivado))) setAberta(''); };

  if (consulta.erro && !carregou) return <section className="v3-fo" aria-label="Creators"><header className="v3-hoje-topo"><div><h1>Creators</h1></div></header><div className="v3-folha v3-fo-estado"><div className="v3-falha" role="alert">Não deu para abrir os creators: {consulta.erro.message}<button type="button" className="v3-botao" onClick={consulta.recarregar}>Tentar de novo</button></div></div></section>;

  return (
    <motion.section className="v3-fo" variants={cascata()} initial="fora" animate="dentro" aria-label="Creators">
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div><h1>Creators</h1><small>{carregou ? K.subtitulo(Q) : 'Irecê e região'}</small></div>
        <div className="v3-hoje-topo-lado">
          <input type="search" className="v3-fo-busca" placeholder="Buscar nome ou @" aria-label="Buscar nome ou @" value={f.busca} onChange={(e) => setF((x) => ({ ...x, busca: e.target.value }))} />
          {Q.edita && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setJanela({ tipo: 'ficha', creator: null })}>Novo creator</button>}
        </div>
      </motion.header>

      <motion.div className="v3-fo-main" variants={chega}>
        <div className="v3-fo-nums">{K.numeros(Q).map((x) => <button key={x.rotulo} type="button" className="v3-folha v3-fo-num" disabled={x.filtro === null} aria-pressed={Boolean(x.filtro) && f.chave === x.filtro} title={x.dica} onClick={() => (x.filtro ? escolher(x.filtro) : x.filtro === '' ? setF((v) => ({ ...v, chave: '' })) : undefined)}><small>{x.rotulo}</small><b className="v3-num" data-tom={x.tom || undefined}>{x.valor}</b><span>{x.sub}</span></button>)}</div>
        <section className="v3-folha v3-fo-pede" aria-label="Pede ação, na ordem"><div className="v3-fl-cab"><h2>Pede ação<small>· na ordem</small></h2></div>
          {!carregou ? <p className="v3-cq-estado">Lendo os creators</p> : !K.pedeAcao(Q).length ? <p className="v3-cq-estado">{K.NADA_PEDE}</p> : <ol>{K.pedeAcao(Q).map((p) => <li key={p.titulo}><b className="v3-num">{p.n}</b><span><b>{p.titulo}</b><small>{p.sub}</small></span><button type="button" className="v3-ficha" onClick={() => agir(p)}>{p.botao}</button></li>)}</ol>}
        </section>
        <section className="v3-folha v3-fo-lista" aria-label="Creators"><div className="v3-fl-cab"><h2>Creators · alcance<small>· {f.porEngajamento ? 'por engajamento' : 'por seguidores'}</small></h2>
          {Q.todos.length > 0 && <div className="v3-fo-fichas">
            <span role="radiogroup" aria-label="Mostrar" className="v3-fo-fichas">{[...new Set(['', 'irece', 'regiao', ...(f.chave && !['irece', 'regiao'].includes(f.chave) ? [f.chave] : [])])].map((k) => <button key={k || 'todos'} type="button" role="radio" className="v3-ficha" aria-checked={f.chave === k} onClick={() => setF((x) => ({ ...x, chave: k }))}>{K.nomeDoRecorte(k)} <b className="v3-num">{Q.todos.filter((c) => K.passa(c, k)).length}</b></button>)}</span>
            {Q.cidades.length > 0 && <select className="v3-fo-sel" aria-label="Cidade da região" value={f.chave.startsWith('c:') ? f.chave : ''} onChange={(e) => setF((x) => ({ ...x, chave: e.target.value }))}><option value="">Cidade</option>{Q.cidades.map((n) => <option key={n} value={`c:${n}`}>{n}</option>)}</select>}
            {Q.nichos.length > 0 && <select className="v3-fo-sel" aria-label="Nicho" value={f.nicho} onChange={(e) => setF((x) => ({ ...x, nicho: e.target.value }))}><option value="">Todos os nichos</option>{Q.nichos.map((n) => <option key={n} value={n}>{n}</option>)}</select>}
            <button type="button" className="v3-ficha" role="switch" aria-checked={f.porEngajamento} title={f.porEngajamento ? 'Voltar para a ordem dos seguidores' : 'Pôr na frente quem engaja mais'} onClick={() => setF((x) => ({ ...x, porEngajamento: !x.porEngajamento }))}>Maior engajamento</button>
          </div>}</div>
          {!carregou ? <p className="v3-cq-estado">Lendo os creators</p> : !Q.todos.length ? <div className="v3-vazio"><b>{K.VAZIOS.nenhum[0]}</b><span>{K.VAZIOS.nenhum[1]}</span>{Q.edita && <button type="button" className="v3-botao" onClick={() => setJanela({ tipo: 'ficha', creator: null })}>Cadastrar o primeiro</button>}</div>
            : !lista.length ? <div className="v3-vazio"><b>{K.VAZIOS.filtro(f.busca)[0]}</b><span>{K.VAZIOS.filtro(f.busca)[1]}</span></div>
            : <ul>{lista.map((c) => { const l = K.linha(c), ab = aberta === c.id; return (
              <li key={c.id} data-creator={c.id} data-aberta={ab ? '' : undefined}>
                <button type="button" className="v3-fo-lin" aria-expanded={ab} title={`Abrir ${c.nome}`} onClick={() => setAberta(ab ? '' : c.id)}>
                  <i aria-hidden="true">{K.iniciais(c.nome)}</i><span><b>{c.nome}</b><small>{l.sinal && <em data-tom={l.sinal.tom}>{l.sinal.texto}</em>}{l.sinal ? ' · ' : ''}{l.apoio}</small></span>
                  <span className="v3-fo-n"><b className="v3-num">{l.numero}</b><small>{l.rotuloDoNumero}</small></span></button>
                {ab && <Detalhe c={c} l={l} Q={Q} aoFazer={fazer} aoEditar={() => setJanela({ tipo: 'ficha', creator: c })} aoCampanha={() => setJanela({ tipo: 'campanha', creator: c })} aoArquivar={() => void arquivar(c)} />}
              </li>); })}</ul>}
        </section>
      </motion.div>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        {carregou && (<>
          <div className="v3-borda-luz v3-acao"><div className="v3-borda-luz-dentro v3-guia"><small>Creators · o mais grave</small><div className="v3-guia-frase">{L.numero && <b className="v3-guia-num v3-num">{L.numero}</b>}<b>{L.frase}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
            {L.botoes.length > 0 && <span className="v3-fl-botoes">{L.botoes.map((b, i) => <motion.button key={b.texto} type="button" className="v3-botao" data-tipo={i === 0 ? 'claro' : undefined} whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => agir(b)}>{b.texto}</motion.button>)}</span>}</div></div>
          <section className="v3-folha v3-cq-bloco" aria-label="Por status"><header><h2>Por status</h2><small>{K.totalDeCreators(Q)}</small></header>
            {K.porStatus(Q).map((s) => <button key={s.chave} type="button" className="v3-cq-item v3-fo-st" role="switch" aria-checked={f.chave === s.chave} data-tom={s.tom} onClick={() => escolher(s.chave)}><span><i aria-hidden="true" />{s.rotulo}</span><small>{f.chave === s.chave ? '✓ ' : ''}{s.n}</small></button>)}
          </section>
          <section className="v3-folha v3-cq-bloco" aria-label="Por nicho"><header><h2>Por nicho</h2><small>{K.totalDeNichos(Q)}</small></header>
            {!Q.porNicho.length ? <p className="v3-cq-estado">Nenhum nicho informado ainda.</p> : (todosOsNichos ? Q.porNicho : Q.porNicho.slice(0, 3)).map((x) => { const on = f.nicho === x.nicho; return <button key={x.nicho} type="button" className="v3-cq-item v3-fo-nicho" role="switch" aria-checked={on} title={on ? 'Mostrar todos os nichos' : `Mostrar só: ${x.nicho}`} onClick={() => setF((v) => ({ ...v, nicho: on ? '' : x.nicho }))}><span>{x.nicho}<i aria-hidden="true"><u style={{ width: `${Math.round((x.n / maior) * 100)}%` }} /></i></span><small>{on ? '✓ ' : ''}{x.n}</small></button>; })}
            {Q.porNicho.length > 3 && <button type="button" className="v3-dm-link" onClick={() => setTodosOsNichos((v) => !v)}>{todosOsNichos ? 'Mostrar menos' : `+${Q.porNicho.length - 3} nichos`}</button>}
          </section>
          <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>
            <button type="button" className="v3-cq-item" onClick={() => irPara('gestor')}><span><b>Requer ação</b> · {Q.clientesEmCampanha.length ? `peças de ${Q.clientesEmCampanha.length} ${Q.clientesEmCampanha.length === 1 ? 'cliente em campanha' : 'clientes em campanha'}` : 'peças da semana'}</span></button>
            <button type="button" className="v3-cq-item" onClick={() => irPara('fornecedores')}><span><b>Fornecedores</b></span></button>
          </section>
        </>)}
      </motion.aside>

      {janela?.tipo === 'ficha' && <Ficha c={janela.creator} aoFechar={() => setJanela(null)} aoGravar={consulta.recarregar} />}
      {janela?.tipo === 'campanha' && <NovaCampanha c={janela.creator} hoje={hoje} aoFechar={() => setJanela(null)} aoGravar={consulta.recarregar} />}
    </motion.section>
  );
}

function Detalhe({ c, l, Q, aoFazer, aoEditar, aoCampanha, aoArquivar }: { c: K.Creator; l: ReturnType<typeof K.linha>; Q: K.Quadro; aoFazer: (corpo: Record<string, unknown>, aviso: string) => Promise<boolean>; aoEditar: () => void; aoCampanha: () => void; aoArquivar: () => void }) {
  const [contato, setContato] = useState(''), [indo, setIndo] = useState('');
  const salvar = async (e: FormEvent) => { e.preventDefault(); if (!contato.trim() || indo) return; setIndo('contato'); await aoFazer(K.corpoDoContato(c, contato), K.AVISO.contato); setIndo(''); };
  const encerrar = async (k: K.Campanha) => { if (indo) return; setIndo(k.id); await aoFazer(K.corpoDeEncerrar(k.id), K.AVISO.encerrada); setIndo(''); };
  return (
    <div className="v3-fo-det">
      <dl>{l.detalhes.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {l.campanhas.length > 0 && <ul className="v3-fo-camps">{l.campanhas.map((k) => <li key={k.id}><em data-tom={k.em_campanha ? 'pronto' : undefined}>{K.estadoDaCampanha(k)}</em><span>{K.linhaDaCampanha(k)}</span>{Q.edita && k.status !== 'encerrada' && <button type="button" className="v3-ficha" disabled={indo === k.id} onClick={() => void encerrar(k)}>{indo === k.id ? 'Encerrando…' : 'Encerrar'}</button>}</li>)}</ul>}
      {Q.edita && K.semContato(c) && <form onSubmit={(e) => void salvar(e)}><label htmlFor={`cc-${c.id}`}><b>Contato</b>: WhatsApp ou e-mail</label><input id={`cc-${c.id}`} maxLength={200} placeholder="WhatsApp ou e-mail" value={contato} onChange={(e) => setContato(e.target.value)} /><button type="submit" className="v3-ficha" disabled={indo === 'contato'}>{indo === 'contato' ? 'Salvando…' : 'Salvar contato'}</button></form>}
      {Q.edita && <p className="v3-fo-acoes">{Q.temCampanhas && <button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={aoCampanha}>Nova campanha</button>}<button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={aoEditar}>Editar</button><button type="button" className="v3-ficha" data-tom="perigo" onClick={aoArquivar}>Arquivar</button></p>}
    </div>);
}

function Ficha({ c, aoFechar, aoGravar }: { c: K.Creator | null; aoFechar: () => void; aoGravar: () => void }) {
  const [x, setX] = useState(() => K.fichaDe(c)), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), p = (v: Partial<K.Ficha>) => setX((a) => ({ ...a, ...v }));
  const salvar = async (e: FormEvent) => { e.preventDefault(); const recusa = K.recusaDaFicha(x); if (recusa) { setErro(recusa); return; } setErro(''); setIndo(true);
    try { await gravar(K.corpoDaFicha(x, c?.id)); avisar(K.AVISO.salvo); aoGravar(); aoFechar(); } catch (v) { setErro(mensagemDe(v)); } finally { setIndo(false); } };
  return (
    <Janela titulo={c ? 'Editar creator' : 'Novo creator'} sub="Produção · creators" largura={540} aoFechar={aoFechar}>
      <form className="v3-fo-form" onSubmit={salvar}>
        <div><label><b>Nome</b><input data-foco="" maxLength={120} value={x.nome} onChange={(e) => p({ nome: e.target.value })} /></label><label><b>@ no Instagram</b><input maxLength={60} value={x.arroba} onChange={(e) => p({ arroba: e.target.value })} /></label></div>
        <div><label><b>Seguidores</b><input inputMode="numeric" value={x.seguidores} onChange={(e) => p({ seguidores: e.target.value })} /></label><label><b>Engajamento (%)</b><input inputMode="decimal" value={x.engajamento} onChange={(e) => p({ engajamento: e.target.value })} /></label></div>
        <div><label><b>Nicho</b><input maxLength={60} value={x.nicho} onChange={(e) => p({ nicho: e.target.value })} /></label><label><b>Cidade</b><input maxLength={60} value={x.cidade} onChange={(e) => p({ cidade: e.target.value })} /></label></div>
        <label><b>Contato</b><input maxLength={200} value={x.contato} onChange={(e) => p({ contato: e.target.value })} /></label>
        <label><b>Observações</b><textarea rows={3} maxLength={2000} value={x.observacoes} onChange={(e) => p({ observacoes: e.target.value })} /></label>
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar'}</button></p>
      </form>
    </Janela>);
}

function NovaCampanha({ c, hoje, aoFechar, aoGravar }: { c: K.Creator; hoje: string; aoFechar: () => void; aoGravar: () => void }) {
  const [k, setK] = useState(() => K.campanhaInicial(hoje)), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), p = (v: Partial<K.NovaCampanha>) => setK((a) => ({ ...a, ...v }));
  const salvar = async (e: FormEvent) => { e.preventDefault(); const recusa = K.recusaDaCampanha(k); if (recusa) { setErro(recusa); return; } setErro(''); setIndo(true);
    try { await gravar(K.corpoDaCampanha(c.id, k)); avisar(K.AVISO.campanha); aoGravar(); aoFechar(); } catch (v) { setErro(mensagemDe(v)); } finally { setIndo(false); } };
  return (
    <Janela titulo={`Campanha de ${c.nome}`} sub="Produção · creators" largura={500} aoFechar={aoFechar}>
      <form className="v3-fo-form" onSubmit={salvar}>
        <label><b>Cliente</b><input data-foco="" maxLength={200} value={k.cliente_nome} onChange={(e) => p({ cliente_nome: e.target.value })} /></label>
        <div><label><b>Início</b><input type="date" value={k.inicio} onChange={(e) => p({ inicio: e.target.value })} /></label><label><b>Fim (opcional)</b><input type="date" value={k.fim} onChange={(e) => p({ fim: e.target.value })} /></label></div>
        <label><b>Situação</b><select value={k.status} onChange={(e) => p({ status: e.target.value as K.NovaCampanha['status'] })}><option value="ativa">Ativa</option><option value="planejada">Planejada</option></select></label>
        <label><b>Observação</b><textarea rows={2} maxLength={1000} value={k.observacao} onChange={(e) => p({ observacao: e.target.value })} /></label>
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar'}</button></p>
      </form>
    </Janela>);
}
