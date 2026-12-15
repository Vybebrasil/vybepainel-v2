// PLANEJAMENTOS (rota `planejamentos`; inventário v3/inventario/planejamentos.md). Esta rodada: a lista da carteira —
// um cliente por linha com o planejamento do mês, a trilha, os avisos, os documentos do mês, criar e apagar — e o
// a janela do planejamento (Plano.tsx, com o editor do mês). A marca do cliente ainda abre no sistema atual.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { cascata, chega, mola } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Filtro } from '../../pecas/Filtro';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import * as P from '../../regras/planejamentos.ts';
import { Plano, type AbaDoPlano } from './Plano';
import '../telas.css';
import '../demandas/demandas.css';
import '../painel/painel.css';
import '../aprovacao/aprovacao.css';
import './planejamentos.css';

const ROTA = '/api/painel?area=planejamentos';
const postar = <T,>(corpo: { acao: string } & Record<string, unknown>) => pedir<T>(`${ROTA}&acao=${corpo.acao}`, { method: 'POST', body: JSON.stringify(corpo) });
const emBase64 = (arquivo: File) => new Promise<string>((ok, falha) => { const l = new FileReader(); l.onload = () => ok(String(l.result).split(',')[1] || ''); l.onerror = () => falha(new Error('Não deu para ler o arquivo.')); l.readAsDataURL(arquivo); });

export default function Planejamentos() {
  const hoje = useHoje();
  const operacao = useConsulta<{ postos?: P.Posto[] }>(`${ROTA}&acao=operacao`, { validade: 60_000 });
  const postos = useMemo(() => operacao.dados?.postos || [], [operacao.dados]);
  const [mesEscolhido, setMes] = useState(''), mes = mesEscolhido || P.mesInicial(postos, hoje);
  const [f, setF] = useState<P.Filtros>({ ficha: 'todos', busca: '', situacao: '' }), [aberta, setAberta] = useState(''), [documento, setDocumento] = useState<P.Posto | null>(null), [novo, setNovo] = useState<P.Posto | null>(null), [abaDoPlano, setAbaDoPlano] = useState<AbaDoPlano>('documento');
  const docs = useConsulta<{ documentos?: Record<string, P.Doc[]> }>(operacao.dados ? `${ROTA}&acao=documentos&mes=${mes}` : null, { validade: 60_000 });
  const doMes = useMemo(() => P.noMes(postos, mes), [postos, mes]), contas = P.contar(doMes), visiveis = useMemo(() => P.filtrar(doMes, f), [doMes, f]), grupos = P.grupos(visiveis);
  const estado = operacao.dados ? 'pronto' : operacao.erro ? 'erro' : 'carregando', pronto = estado === 'pronto' && postos.length > 0;
  const cartao = P.cartao(doMes, mes), numeros = P.numerosDoMes(doMes), olho = P.deOlho(doMes);
  const docsDe = (x: P.Posto) => docs.dados?.documentos?.[x.cliente_id] || [];
  const trocarMes = (m: string) => { setMes(m); setAberta(''); };
  const chaveDe = (x: P.Posto) => (x.planejamento ? x.planejamento.id : `c${x.cliente_id}`);

  async function apagar(x: P.Posto) {
    const p = x.planejamento; if (!p) return;
    if ((await perguntar({ ...P.perguntaDeApagar(x.cliente, p), perigo: true })) === null) return;
    try { await postar(P.corpoDeApagar(p.id)); avisar(P.AVISOS.apagado(x.cliente), { ms: 5000 }); setAberta(''); operacao.recarregar(); }
    catch (e) { avisar(P.AVISOS.apagarFalhou(mensagemDe(e)), { tipo: 'erro', ms: 8000 }); }
  }

  return (
    <motion.section className="v3-pj" variants={cascata()} initial="fora" animate="dentro" aria-label="Planejamentos">
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div><h1>Planejamentos</h1><small>{P.subtitulo(mes, contas, pronto ? 'pronto' : estado === 'pronto' ? 'pronto' : estado)}</small></div>
        <div className="v3-hoje-topo-lado">
          <div className="v3-pn-abas" role="radiogroup" aria-label="Mês">{P.meses(postos, hoje).map((m) => <button key={m} type="button" role="radio" className="v3-ficha" aria-checked={mes === m} aria-pressed={mes === m} onClick={() => trocarMes(m)}>{P.nomeDoMes(m).replace(/^./, (c) => c.toUpperCase())}</button>)}</div>
          <input type="search" className="v3-dm-busca" placeholder="Buscar cliente" aria-label="Buscar cliente" value={f.busca} onChange={(e) => setF((x) => ({ ...x, busca: e.target.value }))} />
          <Filtro nome="Situação" valor={f.situacao ? P.ONDE[f.situacao].nome : ''} vazio="todas" largura={220}>{(fechar) => (<>
            <button type="button" className="v3-popover-item" role="menuitemradio" aria-checked={!f.situacao} aria-current={!f.situacao} onClick={() => { setF((x) => ({ ...x, situacao: '' })); fechar(); }}>Todas</button>
            {P.SITUACOES.map((s) => <button key={s} type="button" className="v3-popover-item" role="menuitemradio" aria-checked={f.situacao === s} aria-current={f.situacao === s} onClick={() => { setF((x) => ({ ...x, situacao: s })); fechar(); }}>{P.ONDE[s].nome}</button>)}
          </>)}</Filtro>
          <Filtro nome="Novo planejamento" valor="" vazio="+" largura={280} dica="Para qual cliente">{(fechar) => (!doMes.length ? <p className="v3-dm-nota">Nenhum cliente carregado.</p> : <>
            {[...doMes.filter((x) => !x.planejamento), ...doMes.filter((x) => x.planejamento)].map((x) => <button key={x.cliente_id} type="button" className="v3-popover-item" aria-label={`Começar o planejamento de ${x.cliente}`} onClick={() => { setNovo(x); fechar(); }}>{x.cliente}{!x.planejamento && <small> · sem planejamento</small>}</button>)}
          </>)}</Filtro>
        </div>
      </motion.header>

      <motion.section className="v3-folha v3-pj-folha" variants={chega} aria-label="Planejamentos do mês">
        <div className="v3-fl-cab"><h2>{P.mesComAno(mes)}{pronto && <small>{P.cabecaDaFolha(mes, contas)}</small>}</h2>
          <div className="v3-pn-abas" role="radiogroup" aria-label="Mostrar">{P.FICHAS.map(([id, nome]) => <button key={id} type="button" role="radio" className="v3-ficha" aria-checked={f.ficha === id} aria-pressed={f.ficha === id} onClick={() => setF((x) => ({ ...x, ficha: id }))}>{nome}<b className="v3-num">{contas[id]}</b></button>)}</div></div>
        <div className="v3-pj-cab" aria-hidden="true"><span /><span /><span>Cliente</span><span>Versão</span><span>Escrito até aprovado</span><span>Onde está</span><span>Peças</span><span>OK do head</span></div>
        <div className="v3-pj-lista">
          {estado === 'carregando' ? <div className="v3-ap-vazio" role="status"><b>Buscando os planejamentos</b></div>
            : estado === 'erro' ? <div className="v3-ap-vazio" role="alert"><b>Não foi possível buscar</b><p>{operacao.erro?.message}</p><button type="button" className="v3-botao" onClick={() => operacao.recarregar()}>Tentar de novo</button></div>
            : !postos.length ? <div className="v3-ap-vazio"><b>Nenhum cliente ativo</b><p>Os clientes aparecem aqui com o planejamento do mês.</p></div>
            : !visiveis.length ? <div className="v3-ap-vazio"><b>{P.vazioDoFiltro(f).titulo}</b><p>{P.vazioDoFiltro(f).texto}</p></div>
            : grupos.map((g) => g.postos.map((x, k) => { const p = x.planejamento, chave = chaveDe(x), on = aberta === chave, lista = docsDe(x), t = p ? P.trilha(p.estado) : null, ok = P.okDoHead(x); return (
              <div key={x.cliente_id} className="v3-pj-item" data-aberta={on ? '' : undefined}>
                <div className="v3-pj-lin" data-sem={p ? undefined : ''} aria-expanded={on} title={p ? 'Abrir as etapas no lugar' : undefined} onClick={(e) => { if (!(e.target as Element).closest('button, a, input')) setAberta(on ? '' : chave); }}>
                  <span className="v3-pj-g" data-tom={g.tom || undefined}>{k === 0 ? g.nome : ''}</span>
                  <Logo nome={x.cliente} />
                  <span className="v3-pj-nome">{p ? <button type="button" title={`Abrir o planejamento de ${x.cliente}`} onClick={() => { setAbaDoPlano('documento'); setDocumento(x); }}><b>{x.cliente}</b></button> : <b>{x.cliente}</b>}
                    <button type="button" className="v3-pj-clipe" data-tem={lista.length ? '' : undefined} aria-expanded={on} aria-label={`Documentos do mês de ${x.cliente}${lista.length ? `: ${lista.length}` : ''}`} title={P.dicaDoClipe(lista.length)} onClick={() => setAberta(on ? '' : chave)}>▤{lista.length > 0 && <b className="v3-num">{lista.length}</b>}</button></span>
                  <span className="v3-pj-versao">{p ? P.versao(p) : P.mesCurto(mes)}</span>
                  <span className="v3-pj-trilha" role="img" aria-label={t ? t.fala : 'Sem planejamento'}>{[0, 1, 2, 3, 4].map((i) => <i key={i} data-ok={t && i < t.feitos ? '' : undefined} data-vez={t && i === t.feitos ? t.tom : undefined} />)}</span>
                  <span className="v3-pj-onde" data-tom={p ? P.ondeDe(p.estado).tom : undefined}>{p ? <><i aria-hidden="true" />{P.ondeDe(p.estado).nome}</> : P.temMaisNovo(postos.find((o) => o.cliente_id === x.cliente_id), mes) ? 'sem planejamento à vista' : 'sem planejamento'}</span>
                  <span className="v3-pj-pecas">{p ? P.pecasDe(p) : ''}</span>
                  <span className="v3-pj-ok">{p ? <>{ok.voce && <em title="Você é head deste cliente">você</em>}{ok.conta && <span title={ok.dica} data-tudo={ok.tudo ? '' : undefined}>{ok.tudo ? '✓ ' : ''}{ok.conta}</span>}</>
                    : <button type="button" className="v3-ficha" aria-label={`Começar o planejamento de ${x.cliente}`} onClick={() => setNovo(x)}>Criar</button>}</span>
                </div>
                {on && (
                  <div className="v3-pj-det">
                    {p && (<>
                      <div className="v3-pj-etapas">{P.etapas(p).map((e) => <span key={e.nome} data-feita={e.feita ? '' : undefined} data-vez={e.daVez ? '' : undefined}>{e.feita ? '✓ ' : ''}{e.nome}</span>)}</div>
                      {P.pilulas(x.alertas).length > 0 && <div className="v3-pj-pilulas">{P.pilulas(x.alertas).map((a) => <span key={a.texto} className="v3-ficha" data-tom={a.tom || undefined}>{a.texto}</span>)}</div>}
                      <div className="v3-pj-botoes">
                        <button type="button" className="v3-ficha" data-tom="perigo" onClick={() => void apagar(x)}>Apagar planejamento</button>
                        <button type="button" className="v3-ficha" onClick={() => { setAbaDoPlano('historico'); setDocumento(x); }}>Histórico</button>
                        {!['aprovado', 'cadastrado'].includes(p.estado) && <button type="button" className="v3-ficha" onClick={() => { setAbaDoPlano('editar'); setDocumento(x); }}>Editar e revisar</button>}
                        <button type="button" className="v3-botao" data-tipo="tinta" onClick={() => { setAbaDoPlano('documento'); setDocumento(x); }}>Abrir como documento</button>
                      </div>
                    </>)}
                    <Documentos posto={x} mes={mes} lista={lista} erro={docs.erro ? `Não deu para buscar os documentos: ${docs.erro.message}` : ''} aoMudar={() => docs.recarregar()} />
                  </div>)}
              </div>); }))}
        </div>
        {pronto && <p className="v3-pj-pe"><b>De olho</b>{olho.map((o) => <span key={o.texto} data-tom={o.tom || undefined}>{o.texto}</span>)}</p>}
      </motion.section>

      <motion.aside className="v3-ap-carta" variants={chega} aria-label="Consulta">
        {pronto && (<>
          <div className="v3-borda-luz v3-acao" aria-label="O que pede você agora"><div className="v3-borda-luz-dentro v3-guia">
            <small>{cartao.rotulo}</small><div className="v3-guia-frase"><b>{cartao.frase}</b></div><p className="v3-fl-apoio">{cartao.apoio}</p>
            {cartao.botao && <span className="v3-fl-botoes">
              <motion.button type="button" className="v3-botao" data-tipo="claro" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => { if (cartao.caso === 'acao') (setAbaDoPlano('documento'), setDocumento(cartao.posto)); else if (cartao.sem === 1 && cartao.posto) setNovo(cartao.posto); else setF((x) => ({ ...x, ficha: 'sem' })); }}>{cartao.botao}</motion.button>
              {cartao.segundo && <button type="button" className="v3-botao" onClick={() => { setAbaDoPlano('editar'); setDocumento(cartao.posto); }}>{cartao.segundo}</button>}</span>}
          </div></div>
          <section className="v3-folha v3-dm-bloco"><h2>{P.nomeDoMes(mes).replace(/^./, (c) => c.toUpperCase())}<small className="v3-num">{contas.com} de {contas.todos}</small></h2>
            {numeros.map((l) => <button key={l.estado} type="button" role="switch" className="v3-ap-contra v3-pj-num" aria-checked={f.situacao === l.estado} title={f.situacao === l.estado ? 'Mostrar todas as situações' : `Mostrar só: ${l.nome}`} onClick={() => setF((x) => ({ ...x, situacao: x.situacao === l.estado ? '' : l.estado }))}><span>{l.nome}</span><i><b style={{ width: `${l.total ? (l.n / l.total) * 100 : 0}%` }} /></i><em className="v3-num">{l.n}</em></button>)}
            <button type="button" role="switch" className="v3-ap-contra v3-pj-num" aria-checked={f.ficha === 'sem'} title="Mostrar só quem está sem planejamento" onClick={() => setF((x) => ({ ...x, ficha: x.ficha === 'sem' ? 'todos' : 'sem' }))}><span>Sem planejamento</span><i><b style={{ width: `${contas.todos ? (contas.sem / contas.todos) * 100 : 0}%` }} /></i><em className="v3-num">{contas.sem}</em></button>
          </section>
          {(contas.sem > 0 || cartao.posto?.planejamento) && <section className="v3-folha v3-dm-bloco"><h2>De uma vez</h2>
            {contas.sem > 0 && <button type="button" className="v3-dm-link" onClick={() => setF((x) => ({ ...x, ficha: 'sem' }))}>{P.criarOQueFalta(contas.sem)}</button>}
            {cartao.posto?.planejamento && <button type="button" className="v3-dm-link" onClick={() => (setAbaDoPlano('documento'), setDocumento(cartao.posto))}>Abrir como documento · {cartao.posto.cliente}</button>}</section>}
          <section className="v3-folha v3-dm-bloco v3-pj-onde-aprova"><h2>Onde o cliente aprova</h2><p className="v3-dm-nota">{P.ONDE_APROVA}</p></section>
        </>)}
      </motion.aside>

      <AnimatePresence>{documento?.planejamento && <Plano key="plano" id={documento.planejamento.id} cliente={documento.cliente} abaInicial={abaDoPlano} aoFechar={() => setDocumento(null)} aoMudar={() => operacao.recarregar()} />}</AnimatePresence>
      <AnimatePresence>{novo && <Novo key="novo" posto={novo} mes={mes} hoje={hoje} maisNovo={P.temMaisNovo(postos.find((o) => o.cliente_id === novo.cliente_id), mes) ? P.mesComAno(P.mesDe(postos.find((o) => o.cliente_id === novo.cliente_id)!.planejamento)) : ''} aoFechar={() => setNovo(null)} aoCriar={() => { setNovo(null); operacao.recarregar(); }} />}</AnimatePresence>
    </motion.section>
  );
}

// "Novo planejamento": o mês (o da lista), o título e, se o agente não conseguiu publicar, o conteúdo colado.
function Novo({ posto, mes, hoje, maisNovo, aoFechar, aoCriar }: { posto: P.Posto; mes: string; hoje: string; maisNovo: string; aoFechar: () => void; aoCriar: () => void }) {
  const [m, setM] = useState(mes >= hoje.slice(0, 7) ? mes : P.somarMes(hoje.slice(0, 7), 1)), [titulo, setTitulo] = useState(P.TITULO_PADRAO), [colado, setColado] = useState(''), [criando, setCriando] = useState(false);
  async function criar() {
    const c = P.conteudoColado(colado); if (c.erro) { avisar(c.erro, { tipo: 'erro', ms: 7000 }); return; }
    setCriando(true);
    try { await postar(P.corpoDeCriar(posto.cliente_id, m, titulo, c.conteudo)); avisar(`Planejamento de ${posto.cliente} criado. Abra a linha dele e use "Editar e revisar".`, { ms: 7000 }); aoCriar(); }
    catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 8000 }); setCriando(false); }
  }
  return (
    <Janela titulo="Novo planejamento" sub={`Planejamento · ${posto.cliente}`} aoFechar={aoFechar} largura={520}
      pe={<><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="acao" disabled={criando || !/^\d{4}-\d{2}$/.test(m)} onClick={() => void criar()}>{criando ? 'Criando…' : 'Criar'}</button></>}>
      <div className="v3-pj-novo">
        <p className="v3-dm-nota">Normalmente o agente do cliente publica e você só revisa. Use isto quando for montar o mês à mão.</p>
        {maisNovo && <p className="v3-pj-aviso">{P.AVISOS.jaTemMaisNovo(posto.cliente, maisNovo)}</p>}
        <label className="v3-campo-f">Mês<input type="month" data-foco="" value={m} onChange={(e) => setM(e.target.value)} /></label>
        <label className="v3-campo-f">Título<input type="text" maxLength={160} value={titulo} onChange={(e) => setTitulo(e.target.value)} /></label>
        <label className="v3-campo-f">Conteúdo que o agente entregou<em>opcional</em><textarea rows={4} value={colado} placeholder="Cole aqui o JSON do agente, se ele não conseguiu publicar sozinho." onChange={(e) => setColado(e.target.value)} /></label>
      </div>
    </Janela>
  );
}

// Os documentos do mês do cliente: links e arquivos (vão para a pasta de planejamentos dele no Drive).
function Documentos({ posto, mes, lista, erro, aoMudar }: { posto: P.Posto; mes: string; lista: P.Doc[]; erro: string; aoMudar: () => void }) {
  const [link, setLink] = useState<{ url: string; nome: string } | null>(null), [enviando, setEnviando] = useState('');
  useEffect(() => { setLink(null); }, [posto.cliente_id, mes]);
  async function guardar() {
    if (!link) return; if (!link.url.trim()) { avisar(P.AVISOS.semLink, { ms: 4000 }); return; }
    try { const r = await postar<{ documento?: P.Doc }>(P.corpoDoLink(posto.cliente_id, mes, link.url, link.nome)); avisar(P.AVISOS.linkGuardado(r.documento?.nome || link.nome || 'Documento'), { ms: 5000 }); setLink(null); aoMudar(); }
    catch (e) { avisar(P.AVISOS.linkFalhou(mensagemDe(e)), { tipo: 'erro', ms: 8000 }); }
  }
  async function enviar(arquivos: File[]) {
    if (enviando || !arquivos.length) return;
    const falhas: string[] = [];
    for (const a of arquivos) {
      const recusa = P.recusaDoArquivo(a); if (recusa) { falhas.push(recusa); continue; }
      setEnviando(a.name);
      try { await postar(P.corpoDoArquivo(posto.cliente_id, mes, a.name, a.type, await emBase64(a))); avisar(P.AVISOS.arquivoGuardado(a.name), { ms: 5000 }); }
      catch (e) { falhas.push(`${a.name}: ${mensagemDe(e)}`); }
    }
    setEnviando(''); if (falhas.length) avisar(P.AVISOS.arquivosFalharam(falhas), { tipo: 'erro', ms: 10000 }); aoMudar();
  }
  const escolher = () => { const campo = document.createElement('input'); campo.type = 'file'; campo.multiple = true; campo.accept = P.TIPOS_DE_DOCUMENTO; campo.onchange = () => void enviar([...(campo.files || [])]); campo.click(); };
  async function tirar(d: P.Doc) {
    try { await postar({ acao: 'documento_tirar', id: String(d.id) }); avisar(P.AVISOS.tirado(d.nome), { ms: 6000 }); aoMudar(); }
    catch (e) { avisar(P.AVISOS.tirarFalhou(mensagemDe(e)), { tipo: 'erro', ms: 8000 }); }
  }
  return (
    <div className="v3-pj-docs" role="group" aria-label={`Documentos de ${posto.cliente} em ${P.nomeDoMes(mes)}`}>
      <small>Documentos do mês</small>
      {lista.length ? <span className="v3-cd-fichas">{lista.map((d) => <span key={d.id} className="v3-ficha"><a href={d.url} target="_blank" rel="noopener noreferrer" title={P.dicaDoDoc(d)}>{d.nome}</a><button type="button" aria-label={`Tirar ${d.nome} da lista`} title="Tirar da lista (o arquivo no Drive fica)" onClick={() => void tirar(d)}>×</button></span>)}</span>
        : <p className="v3-dm-nota">{erro || P.semDocumentos(mes)}</p>}
      {enviando && <p className="v3-dm-nota" role="status">Enviando {enviando}…</p>}
      {link ? (
        <span className="v3-pj-link"><input type="url" autoFocus value={link.url} placeholder="Cole o link (Google Docs, Drive, Notion…)" aria-label="Link do documento" onChange={(e) => setLink({ ...link, url: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') void guardar(); if (e.key === 'Escape') setLink(null); }} />
          <input type="text" maxLength={160} value={link.nome} placeholder="Nome (opcional)" aria-label="Nome do documento" onChange={(e) => setLink({ ...link, nome: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') void guardar(); if (e.key === 'Escape') setLink(null); }} />
          <button type="button" className="v3-botao" data-tipo="tinta" onClick={() => void guardar()}>Guardar</button><button type="button" className="v3-ficha" onClick={() => setLink(null)}>Cancelar</button></span>
      ) : <span className="v3-cd-fichas"><button type="button" className="v3-ficha" onClick={() => setLink({ url: '', nome: '' })}>+ Link</button><button type="button" className="v3-ficha" disabled={Boolean(enviando)} title="PDF, Word, Excel, PowerPoint ou imagem até 3 MB; vai para a pasta de planejamentos do cliente no Drive" onClick={escolher}>+ Arquivo</button></span>}
    </div>
  );
}
