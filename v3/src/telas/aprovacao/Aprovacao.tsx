// APROVAÇÃO DE CONTEÚDO (rota `conteudo`; inventário v3/inventario/aprovacao-de-conteudo.md). Esta rodada: a aba
// "Para aprovar" — a fila de quem aprova, a arte da vez e a carta com Aprovar e Pedir alteração (que passam pelos
// portões, como no Hoje). "Com o cliente" e "Links" estão em ComCliente.tsx; "Equilíbrio do mês", em Equilibrio.tsx.
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirPortao, usePortao } from '../../dados/acoes';
import { useConsulta } from '../../dados/api';
import { useAprovacoes, usePrevias } from '../../dados/aprovacoes';
import { useClientes } from '../../dados/clientes';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { cascata, chega, mola } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import * as A from '../../regras/aprovacao.ts';
import { conferenciaDe, destinosDaDecisao, filaDecidir, type Decisao } from '../../regras/portoes.ts';
import { useFluxos } from '../hoje/Controles';
import { abrirPeca, usePecaAberta } from '../peca/aberta';
import { ComCliente, useLinks } from './ComCliente';
import { Equilibrio } from './Equilibrio';
import '../telas.css';
import '../demandas/demandas.css';
import '../painel/painel.css';
import './aprovacao.css';

export default function Aprovacao() {
  const { pecas, statusDe, quadroDe } = usePecas();
  const aprov = useAprovacoes(), hoje = useHoje(), fluxos = useFluxos(), portao = usePortao(), pecaAberta = usePecaAberta();
  const [aba, setAba] = useState<A.Aba>('aprovar'), [pos, setPos] = useState(0), [emLista, setEmLista] = useState(false);
  const [lote, setLote] = useState<string[]>([]), tentada = useRef('');
  const fila = useMemo(() => (aprov.dados?.pecas ? filaDecidir(aprov.dados.pecas, pecas) : null), [aprov.dados, pecas]);
  const comCliente = useMemo(() => (aprov.dados?.pecas || []).filter((p) => p.etapa === 'cliente'), [aprov.dados]);
  const n = fila?.length || 0, i = Math.min(pos, Math.max(0, n - 1)), x = fila?.[i];
  useEffect(() => { if (pos > n - 1 && n) setPos(n - 1); }, [pos, n]);
  const refs = useMemo(() => [...new Set([...(fila || []).slice(i, i + 2), ...(fila || []).slice(0, 8)].map((d) => d.d.id).concat(comCliente.slice(0, 2).map((p) => String(p.ref || p.id))))], [fila, i, comCliente]);
  const previas = usePrevias(refs), arquivoDe = (id: string) => previas.dados?.itens?.[id];
  const passar = useCallback((k: number) => { setLote([]); setPos((p) => Math.max(0, Math.min(n - 1, p + k))); }, [n]);
  const amanha = fila ? A.deAmanha(fila, hoje) : [];
  // O mês do topo vale para o Equilíbrio e para os números do mês; a fila não tem recorte de mês.
  const [mesEscolhido, setMes] = useState(''), mes = mesEscolhido || hoje.slice(0, 7), [ajuda, setAjuda] = useState(false), [clienteAberto, setClienteAberto] = useState('');
  const modulo = useConsulta<A.Modulo>('/api/painel?area=conteudo_modulo&acao=objetivos', { validade: 2 * 60_000 }), cadastro = useClientes(), links = useLinks();
  const ativos = useMemo(() => (cadastro.length ? (cadastro as { nome: string; ativo?: boolean }[]).filter((c) => c.ativo !== false).map((c) => c.nome) : null), [cadastro]);
  const doMes = useMemo(() => A.dadosDoMes(pecas, modulo.dados || {}, ativos, mes), [pecas, modulo.dados, ativos, mes]);
  const trocarMes = (m: string) => { setMes(m === hoje.slice(0, 7) ? '' : m); setClienteAberto(''); };
  const nLinks = links.dados?.clientes ? A.linksAtivos(links.dados.clientes) : null;

  // Aprovar e Pedir alteração: a tela não grava por conta própria; abre o portão da troca de status.
  const decidir = useCallback((d: Decisao, tipo: 'aprovar' | 'alterar', daSequencia = false): boolean => {
    const abrir = (motivo: string) => { avisar(A.avisoDeAbrir(motivo), { tipo: 'info', ms: 7000 }); abrirPeca(d.d.id); return false; };
    if (!daSequencia) setLote([]);
    if (!d.carregada) return abrir(A.MOTIVOS.semPeca);
    const destinos = destinosDaDecisao(d.d.status, statusDe[d.d.origem], fluxos.dados?.fluxo?.boards?.[quadroDe[d.d.origem]]), destino = tipo === 'aprovar' ? destinos.aprovar : destinos.alterar;
    if (!destino) return abrir(tipo === 'aprovar' ? A.MOTIVOS.semAprovar : A.MOTIVOS.semAlterar);
    const conferencia = conferenciaDe(d.d, destino).tipo;
    if (tipo === 'aprovar' && conferencia === 'bastao') return abrir(A.MOTIVOS.bastao);
    abrirPortao({ tipo: tipo === 'alterar' ? 'contexto' : conferencia === 'material' ? 'material' : 'qualidade', d: d.d, destino });
    return true;
  }, [statusDe, quadroDe, fluxos.dados]);

  // "Aprovar as de amanhã": uma por vez, cada uma pelo seu portão. A peça que saiu da fila dá a vez à seguinte; se o
  // portão fechou e ela continua na fila (a pessoa desistiu), a sequência para.
  useEffect(() => {
    if (!lote.length || portao || pecaAberta || !fila) return;
    const naFila = lote.filter((id) => fila.some((d) => d.d.id === id));
    if (naFila.length !== lote.length) { setLote(naFila); return; }
    const k = fila.findIndex((d) => d.d.id === lote[0]);
    if (tentada.current === lote[0]) { tentada.current = ''; setLote([]); return; }
    tentada.current = lote[0]; setPos(k);
    if (!decidir(fila[k], 'aprovar', true)) { tentada.current = ''; setLote([]); }
  }, [lote, portao, pecaAberta, fila, decidir]);

  // Teclado (só na aba Para aprovar e sem nada por cima): setas passam; A aprova; R pede alteração.
  useEffect(() => {
    if (aba !== 'aprovar') return;
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target;
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"]:not([aria-label="Para aprovar"]), .v3-popover') || (alvo instanceof Element && alvo.closest('input, textarea, select, [contenteditable]'))) return;
      if (e.key === 'ArrowLeft') passar(-1); else if (e.key === 'ArrowRight') passar(1);
      else if (x && e.key.toLowerCase() === 'a') decidir(x, 'aprovar'); else if (x && e.key.toLowerCase() === 'r') decidir(x, 'alterar');
    };
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla);
  }, [aba, passar, decidir, x]);

  const arte = (d: Decisao, grande = false) => { const a = arquivoDe(d.d.id), video = /^(mp4|mov|webm)$/i.test(a?.extensao || ''); return a?.thumb
    ? <><img src={grande ? a.thumb.replace(/sz=w\d+/, 'sz=w960') : a.thumb} alt="" />{(video || (a.total || 0) > 1) && <em>{video ? '▶' : `1/${a.total}`}</em>}</>
    : <span className="v3-ap-sem">{grande ? (previas.carregando && !previas.dados ? 'Buscando a prévia…' : a ? a.nome || 'Arquivo anexado' : 'Sem arquivo anexado') : (d.a.formato || d.a.titulo).slice(0, 2).toUpperCase()}</span>; };
  const cartao = x ? A.cartaoDaVez(x.a, i, n, hoje) : null;
  // A tela cheia: uma peça por vez, com a arte grande. Recolhe enquanto o portão ou a gaveta estão por cima.
  const [cheia, setCheia] = useState(false);
  const vizinha = (k: number, rotulo: string) => { const v = fila?.[i + k]; return v ? <button type="button" className="v3-ap-vizinha" onClick={() => passar(k)}><small>{rotulo}</small><i className="v3-ap-mini">{arte(v)}</i><b>{A.tituloSemFormato(v.a)}</b><span>{A.primeiroCliente(v.a) || 'Sem cliente'} · {A.quando(v.a, hoje).curto}</span></button> : <span className="v3-ap-vizinha" />; };

  return (
    <motion.section className="v3-ap" variants={cascata()} initial="fora" animate="dentro" aria-label="Aprovação de conteúdo">
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div><h1>Aprovação</h1><small>{aba === 'aprovar' ? A.linhaDoTopo(mes, fila) : aba === 'cliente' || aba === 'links' ? `${A.linhaDoCliente(mes, comCliente.length)}${nLinks != null ? ` · ${A.linksTexto(nLinks)}` : ''}` : `${A.mesPorExtenso(mes)} · atração, educação e conversão de cada cliente`}</small></div>
        <div className="v3-hoje-topo-lado"><div className="v3-pn-abas" role="radiogroup" aria-label="O que ver">
          {A.ABAS.map(([id, nome]) => { const q = id === 'aprovar' ? n : id === 'cliente' ? comCliente.length : 0; return <button key={id} type="button" role="radio" className="v3-ficha" aria-checked={aba === id} aria-pressed={aba === id} onClick={() => { setLote([]); setAba(id); }}>{nome}{q > 0 && <b className="v3-num">{q}</b>}</button>; })}
        </div>
          <div className="v3-ap-mes" role="group" aria-label="Mês"><button type="button" className="v3-ficha" aria-label="Mês anterior" title="Mês anterior" onClick={() => trocarMes(A.mesAnterior(mes))}>‹</button>
            {mesEscolhido && <button type="button" className="v3-ficha" title={A.dicaDeEsteMes(mes)} onClick={() => trocarMes(hoje.slice(0, 7))}>Este mês</button>}
            <button type="button" className="v3-ficha" aria-label="Próximo mês" title="Próximo mês" onClick={() => trocarMes(A.mesSeguinte(mes))}>›</button>
            <button type="button" className="v3-ficha" aria-label="Como funciona" title="Como funciona" aria-expanded={ajuda} onClick={() => setAjuda((v) => !v)}>?</button></div></div>
      </motion.header>

      {ajuda && <div className="v3-folha v3-ap-ajuda" role="note"><b>Como funciona</b>{A.AJUDA.map((t) => <p key={t.slice(0, 24)}>{t}</p>)}</div>}
      {modulo.dados?.pronto === false && <p className="v3-folha v3-ap-aviso">{A.TEXTOS_DOS_LINKS.ligando}{modulo.dados.aviso && <small>{modulo.dados.aviso}</small>}</p>}
      {aba === 'cliente' || aba === 'links' ? <ComCliente comO={comCliente} mes={mes} aprovadas={doMes.aprovadasAgora} hoje={hoje} />
        : aba === 'equilibrio' ? <Equilibrio dados={doMes} pecas={pecas} modulo={modulo.dados || {}} mes={mes} hoje={hoje} aoGravar={() => modulo.recarregar()} aberto={clienteAberto} setAberto={setClienteAberto} />
        : (
        <div className="v3-ap-corpo">
          <motion.aside className="v3-folha v3-ap-fila" variants={chega} aria-label="Fila de aprovação">
            <h2>Esperando você<small className="v3-num">{n || ''}</small></h2>
            {amanha.length > 0 && <button type="button" className="v3-ficha" title="Abre a conferência de cada uma, uma por vez" onClick={() => { tentada.current = ''; setLote(amanha.map((d) => d.d.id)); }}>{A.botaoDeAmanha(amanha.length)}</button>}
            {!fila ? <p className="v3-dm-nota">{aprov.erro ? aprov.erro.message : 'Lendo o que espera você…'}</p> : !n ? <p className="v3-dm-nota">{A.VAZIO.titulo}</p> : (
              <ul>{fila.map((d, k) => { const e = A.esperaDaLinha(d.a, hoje); return (
                <li key={d.d.id}><button type="button" aria-current={k === i ? 'true' : undefined} title={A.nomeDaPeca(d.a)} onClick={() => { setLote([]); setPos(k); }}>
                  <i className="v3-ap-mini">{arte(d)}</i><span><b>{A.tituloSemFormato(d.a)}</b><small>{A.primeiroCliente(d.a) ? `${A.primeiroCliente(d.a)} · ${d.a.formato || 'peça'}` : 'Sem cliente'}</small><small data-tom={e.tom || undefined}>{e.texto}</small></span>
                </button></li>); })}</ul>)}
            <h2>Com o cliente<small className="v3-num">{comCliente.length || ''}</small></h2>
            {comCliente.length ? <ul>{comCliente.slice(0, 2).map((p) => (
              <li key={p.id}><button type="button" title="Ver o que está com o cliente" onClick={() => setAba('cliente')}><i className="v3-ap-mini">{arquivoDe(String(p.ref || p.id))?.thumb ? <img src={arquivoDe(String(p.ref || p.id))!.thumb!} alt="" /> : <span className="v3-ap-sem">{(p.formato || p.titulo).slice(0, 2).toUpperCase()}</span>}</i>
                <span><b>{A.tituloSemFormato(p)}</b><small>{A.primeiroCliente(p) || 'Sem cliente'} · {p.formato || 'peça'}</small><small>{A.esperaDoCliente(p)}</small></span></button></li>))}</ul>
              : <button type="button" className="v3-dm-link" onClick={() => setAba('cliente')}>Nada com o cliente agora</button>}
            {doMes.temPecas && (<>
              <h2>{A.nomeDoMes(mes).replace(/^./, (c) => c.toUpperCase())}<small className="v3-num">{doMes.aprovadasAgora} de {doMes.atual.geral.total}</small></h2>
              <div className="v3-ap-contra" data-uma=""><i><b style={{ width: `${doMes.atual.geral.total ? (doMes.aprovadasAgora / doMes.atual.geral.total) * 100 : 0}%` }} /></i></div><small className="v3-dm-nota">aprovadas pelo cliente</small>
              <h2>Equilíbrio do mês<button type="button" className="v3-dm-link" onClick={() => setAba('equilibrio')}>abrir</button></h2>
              {A.OBJETIVOS.map((o) => <div key={o} className="v3-ap-contra"><span>{A.ROTULO[o]}</span><i><b style={{ width: `${A.pct(doMes.atual.geral, o)}%`, ['--cor' as string]: `var(--ob-${o})` }} /></i><em className="v3-num">{A.pct(doMes.atual.geral, o)}%</em></div>)}
            </>)}
          </motion.aside>

          <motion.div className="v3-folha v3-ap-meio" variants={chega}>
            {!fila ? (aprov.erro ? <div className="v3-ap-vazio"><b>{aprov.erro.message}</b><button type="button" className="v3-botao" onClick={() => aprov.recarregar()}>Tentar de novo</button></div> : <div className="v3-ap-vazio"><p>Carregando o que espera aprovação…</p></div>)
              : !x ? <div className="v3-ap-vazio"><b>{A.VAZIO.titulo}</b><p>{A.VAZIO.texto}</p></div>
              : emLista ? (<>
                <div className="v3-fl-cab"><h2>Para aprovar<small>· {n} {n === 1 ? 'peça' : 'peças'}, pela data do cliente</small></h2><button type="button" className="v3-ficha" onClick={() => setEmLista(false)}>ver a arte</button></div>
                <ul className="v3-ap-lista">{fila.map((d, k) => { const q = A.quando(d.a, hoje); return <li key={d.d.id}><button type="button" aria-current={k === i ? 'true' : undefined} onClick={() => { setPos(k); setEmLista(false); }}><Logo nome={A.primeiroCliente(d.a) || '?'} /><span><b>{A.primeiroCliente(d.a) || 'Sem cliente'}</b> · {A.nomeDaPeca(d.a)}</span><em data-tom={q.tom || undefined}>{q.curto}</em></button></li>; })}</ul>
              </>) : (<>
                <div className="v3-ap-palco">
                  <button type="button" className="v3-botao" aria-label="Peça anterior" disabled={i === 0} onClick={() => passar(-1)}>‹</button>
                  <AnimatePresence initial={false} mode="popLayout">
                    <motion.button key={x.d.id} type="button" className="v3-ap-arte" title={`${A.nomeDaPeca(x.a)}: abrir em tela cheia`} onClick={() => setCheia(true)}
                      initial={{ opacity: 0, x: 40, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: -40, scale: 0.96 }} transition={mola.assentar}>{arte(x, true)}</motion.button>
                  </AnimatePresence>
                  <button type="button" className="v3-botao" aria-label="Próxima peça" disabled={i >= n - 1} onClick={() => passar(1)}>›</button>
                </div>
                <div className="v3-ap-pe">
                  {n >= 2 && n <= 12 && <span className="v3-ap-pontos" aria-hidden="true">{fila.map((d, k) => <i key={d.d.id} data-on={k === i ? '' : undefined} />)}</span>}
                  <b className="v3-num">{i + 1} de {n}</b><small>A aprova · R pede alteração · setas trocam de peça</small>
                  <button type="button" className="v3-dm-link" onClick={() => setCheia(true)}>tela cheia</button>
                  <button type="button" className="v3-dm-link" onClick={() => setEmLista(true)}>ver em lista</button>
                </div>
              </>)}
          </motion.div>

          <motion.aside className="v3-ap-carta" variants={chega} aria-label="A peça da vez">
            {x && cartao ? (<>
              <div className="v3-borda-luz v3-acao"><div className="v3-borda-luz-dentro v3-guia">
                <small>{cartao.rotulo}</small>{x.a.formato && <span className="v3-ap-formato">{x.a.formato}</span>}
                <div className="v3-guia-frase"><b>{cartao.titulo}</b></div><p className="v3-fl-apoio">{cartao.apoio}</p>
                <span className="v3-fl-botoes"><motion.button type="button" className="v3-botao" data-tipo="claro" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => decidir(x, 'aprovar')}>Aprovar</motion.button>
                  <motion.button type="button" className="v3-botao" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => decidir(x, 'alterar')}>Pedir alteração</motion.button></span>
              </div></div>
              {A.quemFez(x).length > 0 && <section className="v3-folha v3-dm-bloco"><h2>Quem fez</h2><ul className="v3-ap-quem">{A.quemFez(x).map((p) => <li key={p.nome + p.papel}><i aria-hidden="true">{p.nome.slice(0, 2).toUpperCase()}</i><span><b>{p.nome}</b> · {p.papel}</span></li>)}</ul></section>}
              <section className="v3-folha v3-dm-bloco"><h2>Detalhes<button type="button" className="v3-dm-link" onClick={() => abrirPeca(x.d.id)}>abrir a peça</button></h2>
                <dl className="v3-ap-det">{A.detalhes(x.a, hoje).map((l) => <div key={l.rotulo}><dt>{l.rotulo}</dt><dd data-tom={l.tom}>{l.valor}</dd></div>)}</dl></section>
            </>) : fila && <section className="v3-folha v3-dm-bloco"><h2>Augusto · Copy</h2><p className="v3-dm-nota">Nada esperando você.{A.faltaNoMes(doMes) && ` ${A.faltaNoMes(doMes)}`}{comCliente.length > 0 && ` ${comCliente.length} ${comCliente.length === 1 ? 'peça está' : 'peças estão'} com o cliente.`}</p></section>}
          </motion.aside>
        </div>
      )}
      <AnimatePresence>{cheia && aba === 'aprovar' && !portao && !pecaAberta && (
        <Janela key="cheia" titulo="Para aprovar" sub={x ? `${i + 1} de ${n} · ${A.nomeDaPeca(x.a)}` : 'uma peça por vez'} aoFechar={() => setCheia(false)} largura={1500}
          pe={x ? <><small>A aprova · R pede alteração · setas trocam de peça</small><button type="button" className="v3-botao" aria-label="Peça anterior" disabled={i === 0} onClick={() => passar(-1)}>‹</button>
            <button type="button" className="v3-botao" onClick={() => decidir(x, 'alterar')}>Pedir alteração</button><button type="button" className="v3-botao" data-tipo="acao" data-foco="" onClick={() => decidir(x, 'aprovar')}>Aprovar</button>
            <button type="button" className="v3-botao" aria-label="Próxima peça" disabled={i >= n - 1} onClick={() => passar(1)}>›</button></> : undefined}>
          {!x ? <div className="v3-ap-vazio"><b>Tudo aprovado por aqui.</b><p>Nada esperando a sua aprovação agora.</p><button type="button" className="v3-botao" onClick={() => setCheia(false)}>Voltar</button></div> : (
            <div className="v3-ap-cheia">
              {vizinha(-1, '‹ Anterior')}
              <div className="v3-ap-cheia-centro"><button type="button" className="v3-ap-arte" title="Abrir a peça inteira" onClick={() => abrirPeca(x.d.id)}>{arte(x, true)}</button><b>{A.tituloSemFormato(x.a)}</b><span>{x.a.cliente || 'Sem cliente'}</span></div>
              <div className="v3-ap-cheia-lado">
                {A.quemFez(x).length > 0 && <section><h3>Quem fez</h3><ul className="v3-ap-quem">{A.quemFez(x).map((q) => <li key={q.nome + q.papel}><i aria-hidden="true">{q.nome.slice(0, 2).toUpperCase()}</i><span><b>{q.nome}</b> · {q.papel}</span></li>)}</ul></section>}
                <section><h3>Detalhes</h3><dl className="v3-ap-det">{[...(x.a.formato ? [{ rotulo: 'Formato', valor: x.a.formato, tom: undefined }] : []), ...A.detalhes(x.a, hoje)].map((l) => <div key={l.rotulo}><dt>{l.rotulo}</dt><dd data-tom={l.tom}>{l.valor}</dd></div>)}</dl></section>
                {vizinha(1, 'Próxima ›')}
              </div>
            </div>)}
        </Janela>)}</AnimatePresence>
    </motion.section>
  );
}
