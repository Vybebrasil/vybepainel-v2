// A visão Criação do Hoje (pintarCriacao, vybe-mundo.js:2041; inventário hoje-criacao-e-coordenacao.md, parte A): os
// quatro números, a Fila do Danilo (delegar e cobrar, sempre em dois cliques, e o lote "Confirmar N"), o que mudou desde
// a última olhada, o cartão laranja (o baralho "Esperando o seu parecer" ou a frase do dia), "Pediram ajuste", o time com
// carga e limite, o mês, a conversa com o Danilo e as ideias dos clientes. As contas são as do sistema atual
// (regras/criacao.ts); aqui só se desenha e se guarda o estado da tela.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { abrirPortao } from '../../dados/acoes';
import { useAprovacoes, usePrevias } from '../../dados/aprovacoes';
import { cobrar, delegar, perguntarAoDanilo, useAchados, useCobrancas } from '../../dados/criacao';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega, mola } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import { Numero } from '../../pecas/Numero';
import { quandoDaLinha } from '../../regras/agencia.ts';
import { PAPEL, assistente, enviosDaPeca, faixaDaCriacao, linhaDoEnvio, montarCriacao, numerosDaCriacao, perguntaDoLote, prontasDoLote, textoDaCobranca, textoDaDelegacao, type Cobranca, type Delegacao, type Envio, type FotoC } from '../../regras/criacao.ts';
import { semGrito, type Peca } from '../../regras/fila.ts';
import { MOTIVOS, avisoDeAbrir, primeiroCliente, tituloSemFormato } from '../../regras/aprovacao.ts';
import * as D from '../../regras/direcao.ts';
import { dataDeHoje } from '../../regras/painel.ts';
import { conferenciaDe, destinosDaDecisao, filaDecidir } from '../../regras/portoes.ts';
import { abrirPeca } from '../peca/aberta';
import { Anel } from './Agencia';
import { Baralho } from './Baralho';
import { Consulta } from './Consulta';
import { useFluxos } from './Controles';
import { acharPessoa } from './pessoaDoDia';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const iniciais = (nome?: string) => (nome ? nome.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() : '?');
const ler = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) || 'null') as T | null; } catch { return null; } };
const gravar = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* fica só nesta tela */ } };
const ADIADAS = 'vybe.criacao.adiadas', VISTO = 'vybe.criacao.visto'; // as mesmas chaves do sistema atual
type Sugestao = Delegacao | Cobranca;
type Msg = { texto: string; erro: boolean };
const ehDelegacao = (s: Sugestao): s is Delegacao => s.chave.startsWith('delegar:');

function LinhaDaPeca({ d, hoje }: { d: Peca; hoje: string }) {
  const [quando, tom] = quandoDaLinha(d, hoje), cliente = (d.cliente || '').split(',')[0].trim();
  return (
    <li><button type="button" title={`${d.nome} · ${d.cliente}`} onClick={() => abrirPeca(d.id)}>
      <Logo nome={cliente} />
      <span className="v3-tf-nome">{cliente && <><b>{cliente}</b> · </>}{semGrito(d.nome)}</span>
      <span className="v3-selo" style={cor(d.status_color)}><i aria-hidden="true" />{d.status}</span>
      <span className="v3-ag-quando" data-tom={tom || undefined}>{quando}</span>
      <i className="v3-ag-quem" title={d.responsaveis.join(', ') || 'Sem responsável'}>{iniciais(d.responsaveis[0])}</i>
    </button></li>
  );
}

export default function Criacao({ ladoDoTopo, subDoTopo, aoVerDia, aoVerAgencia, desenho }: { ladoDoTopo: HTMLElement | null; subDoTopo: HTMLElement | null; aoVerDia: (ids: string[]) => void; aoVerAgencia: () => void; desenho?: 'dock' }) {
  const { estado } = useSessao();
  const sessao = estado.fase === 'dentro' ? estado.pessoa : null, dono = Boolean(sessao?.dono);
  const { pecas, pessoas, statusDe, quadroDe, pronto, erro, recarregar } = usePecas();
  const aprovacoes = useAprovacoes();
  const achados = useAchados(dono), cobrancas = useCobrancas(dono);
  const hoje = useHoje();
  const eu = useMemo(() => (sessao ? acharPessoa(sessao.nome, pessoas)?.id || '' : ''), [sessao, pessoas]);

  // O estado da fila: a confirmação aberta, a gravação em curso, o recado de cada linha, o que já foi feito, o modo
  // Editar, o lote e o que foi adiado hoje neste navegador.
  const [confirmando, setConfirmando] = useState('');
  const [gravando, setGravando] = useState('');
  const [msgs, setMsgs] = useState<Record<string, Msg>>({});
  const [feitas, setFeitas] = useState<string[]>([]);
  const [editando, setEditando] = useState(false);
  const [lote, setLote] = useState<{ pergunta: boolean; rodando: boolean; chaves: string[]; fotos: Record<string, Sugestao>; i: number; n: number; resultado: { ok: number; falhas: number; n: number } | null }>({ pergunta: false, rodando: false, chaves: [], fotos: {}, i: 0, n: 0, resultado: null });
  const [adiadas, setAdiadas] = useState<string[]>(() => { const a = ler<{ dia: string; chaves: string[] }>(ADIADAS); return a?.dia === hoje ? a.chaves || [] : []; });
  const [enviosDaqui, setEnviosDaqui] = useState<Envio[]>([]);
  const [vistoEm, setVistoEm] = useState(0);
  const [janela, setJanela] = useState<'' | 'conversa' | 'ideias'>('');
  const [conversa, setConversa] = useState({ texto: '', fala: '', erro: '', enviando: false, rascunho: '' });

  const C = useMemo(() => montarCriacao(pecas, pessoas, hoje), [pecas, pessoas, hoje]);
  const artes = useMemo(() => filaDecidir(aprovacoes.dados?.pecas || [], pecas), [aprovacoes.dados, pecas]);
  // Só o desenho do dock usa: as prévias das duas primeiras artes e o fluxo de status para decidir a primeira da fila.
  const previas = usePrevias(desenho === 'dock' ? artes.slice(0, 2).map((x) => x.d.id) : []), fluxos = useFluxos();
  // A foto do que foi visto vale só no dia; no primeiro desenho do dia ela é a de agora.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const visto = useMemo(() => { const v = ler<FotoC & { dia: string }>(VISTO); return v?.dia === hoje ? v : null; }, [hoje, vistoEm]);
  const A = useMemo(() => assistente(C, { hoje, fora: new Set([...adiadas, ...feitas]), achados: achados.lista, eu, visto }), [C, hoje, adiadas, feitas, achados.lista, eu, visto]);
  useEffect(() => { if (pronto && !visto) gravar(VISTO, { dia: hoje, ...A.foto }); }, [pronto, visto, hoje, A.foto]);
  const envios = useMemo(() => { const ids = new Set(enviosDaqui.map((x) => x.id)); return [...enviosDaqui, ...cobrancas.lista.filter((x) => !ids.has(x.id))]; }, [enviosDaqui, cobrancas.lista]);
  const prontas = prontasDoLote(A, envios);
  // Para o lote e as confirmações acharem a peça e a sugestão do momento.
  const agora = useRef({ pecas, A }); agora.current = { pecas, A };

  // Devolve true quando a confirmação fez o que devia (o lote conta por aqui). No lote, a sugestão é a da hora do OK.
  async function executar(chave: string, fotos?: Record<string, Sugestao>): Promise<boolean> {
    const s = fotos?.[chave] || agora.current.A.delegacoes.find((x) => x.chave === chave) || agora.current.A.cobrancas.find((x) => x.chave === chave);
    const d = s && agora.current.pecas.find((p) => p.id === s.id);
    const dizer = (m: Msg | null) => setMsgs((antes) => { const n = { ...antes }; if (m) n[chave] = m; else delete n[chave]; return n; });
    if (!s || !d) { dizer({ erro: true, texto: 'A peça não está carregada agora. Abra as demandas e tente de novo.' }); setConfirmando(''); return false; }
    setGravando(chave);
    try {
      if (ehDelegacao(s)) { await delegar(d, s, pessoas); setFeitas((f) => [...f, chave]); dizer(null); return true; }
      const r = await cobrar(d, s);
      setEnviosDaqui((antes) => { const ids = new Set(r.envios.map((x) => x.id)); return [...r.envios, ...antes.filter((x) => !ids.has(x.id))]; });
      cobrancas.recarregar();
      if (r.repetida) { dizer({ erro: false, texto: 'Essa cobrança já tinha sido pedida e ainda está na fila do WhatsApp.' }); return true; }
      if (r.semNota) { dizer({ erro: true, texto: 'O pedido de envio foi registrado, mas a nota no histórico da peça não gravou.' }); return false; }
      dizer(null); return true;
    } catch (e) {
      const m = ((e as Error)?.message || 'tente de novo').replace(/\.+$/, '');
      dizer({ erro: true, texto: ehDelegacao(s) ? `Não gravou: ${m}. A peça continua como estava.` : `A cobrança não saiu: ${m}. Nada foi enviado.` });
      return false;
    } finally { setGravando(''); setConfirmando(''); }
  }
  // Confirmar N: as mesmas confirmações da linha, uma por vez, na ordem da fila; o lote é o que estava na tela no OK.
  function perguntarLote() {
    if (lote.rodando || gravando || !prontas.length) return;
    const fotos = Object.fromEntries(prontas.map((k) => [k, (A.delegacoes.find((s) => s.chave === k) || A.cobrancas.find((s) => s.chave === k))!]));
    setLote({ ...lote, pergunta: true, chaves: [...prontas], fotos, resultado: null }); setConfirmando('');
  }
  async function confirmarLote() {
    if (lote.rodando || gravando || !lote.chaves.length) return;
    const { chaves, fotos } = lote; let ok = 0;
    setLote((l) => ({ ...l, pergunta: false, rodando: true, i: 0, n: chaves.length, resultado: null }));
    for (const chave of chaves) { setLote((l) => ({ ...l, i: l.i + 1 })); setConfirmando(chave); if (await executar(chave, fotos)) ok += 1; }
    setLote({ pergunta: false, rodando: false, chaves: [], fotos: {}, i: 0, n: 0, resultado: { ok, falhas: chaves.length - ok, n: chaves.length } });
  }
  const adiar = (chave: string) => { const a = [...new Set([...adiadas, chave])]; setAdiadas(a); gravar(ADIADAS, { dia: hoje, chaves: a }); };
  const copiar = (s: Cobranca) => {
    const txt = enviosDaPeca(envios, s.id).filter((r) => r.estado === 'falhou').map((r) => r.texto).filter(Boolean).join('\n\n') || s.mensagem;
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => avisar('Mensagem copiada.'), () => avisar(`Mensagem: ${txt}`, { tipo: 'info', ms: 9000 }));
    else avisar(`Mensagem: ${txt}`, { tipo: 'info', ms: 9000 });
  };
  async function perguntar(e?: FormEvent) {
    e?.preventDefault();
    const t = (e ? conversa.rascunho : conversa.texto).replace(/\s+/g, ' ').trim().slice(0, 380); if (!t || conversa.enviando) return;
    setConversa({ texto: t, fala: '', erro: '', enviando: true, rascunho: '' });
    try { const fala = await perguntarAoDanilo(t); setConversa((c) => ({ ...c, fala, enviando: false })); }
    catch (x) { setConversa((c) => ({ ...c, erro: (x as Error)?.message || 'A central não respondeu agora.', enviando: false })); }
  }

  if (!pronto) return erro
    ? <div className="v3-falha" role="alert">Não deu para ler as peças: {erro.message}<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>
    : <div className="v3-ag" aria-busy="true"><span className="v3-so-leitor">Juntando as peças do time.</span><div className="v3-nums">{[0, 1, 2, 3].map((i) => <div key={i} className="v3-esqueleto" style={{ height: 92 }} />)}</div><div className="v3-esqueleto" style={{ minHeight: 280 }} /><div className="v3-esqueleto" style={{ minHeight: 280 }} /><div className="v3-esqueleto" style={{ minHeight: 280 }} /></div>;

  const N = numerosDaCriacao(C, artes), faixa = faixaDaCriacao(C, artes, hoje);
  const sugestoes: Sugestao[] = [...A.delegacoes, ...A.cobrancas];
  const fazerFaixa = () => (faixa.acao === 'agencia' ? aoVerAgencia() : faixa.acao === 'lista' ? irPara('conteudo') : faixa.acao === 'demandas' ? irPara('demandas') : abrirPeca(faixa.ref!));
  const feito = lote.resultado && !lote.resultado.falhas && !prontas.length;

  const filaDoDanilo = (
        <section className="v3-folha v3-ag-pede v3-cr-fila" aria-label="Fila do Danilo">
          <header className="v3-tf-cab"><h2><i className="v3-cr-av" aria-hidden="true">D</i>Fila do Danilo<small>{sugestoes.length} · sugestão</small></h2></header>
          <div className="v3-cr-corpo">
            {A.semPara.length > 0 && <p className="v3-cr-lotado"><b>Acima do limite sem ter para quem passar:</b> {A.semPara.map((p) => `${p.nome.split(' ')[0]} (${p.carga} de ${p.limite})`).join(', ')}. Vale renegociar prazo com o head ou segurar peça nova.</p>}
            {!sugestoes.length ? <div className="v3-vazio"><span>{A.vazio}</span></div> : (
              <ul className="v3-cr-linhas">
                {sugestoes.map((s) => {
                  const del = ehDelegacao(s), t = del ? textoDaDelegacao(s, C.perfis, hoje) : textoDaCobranca(s, hoje);
                  const conf = confirmando === s.chave, grav = gravando === s.chave, m = msgs[s.chave];
                  const doEnvio = del ? [] : enviosDaPeca(envios, s.id), falhou = doEnvio.some((r) => r.estado === 'falhou');
                  const tc = del ? null : textoDaCobranca(s, hoje), pilula = tc ? tc.pilula : null, quem = tc ? tc.quem : '';
                  return (
                    <li key={s.chave} title={`${s.nome} · ${t.detalhe}`}>
                      <span className="v3-cr-q" data-tipo={del ? 'delegar' : 'cobrar'}>{del ? 'Delegar' : 'Cobrar'}</span>
                      <span className="v3-cr-meio">
                        <button type="button" className="v3-tf-nome" onClick={() => abrirPeca(s.id)}>{s.cliente && <><b>{s.cliente}</b> · </>}{semGrito(s.nome)}</button>
                        <small>{t.detalhe}</small>
                        {!conf && !grav && doEnvio.map((r) => { const l = linhaDoEnvio(r); return <p key={String(r.id)} className="v3-cr-msg" data-tom={l.tom || undefined} role="status">{l.texto}</p>; })}
                        {m && <p className="v3-cr-msg" data-tom={m.erro ? 'erro' : undefined} role="status">{m.texto}</p>}
                      </span>
                      {pilula && <span className="v3-ficha" data-tom={pilula[1]}>{pilula[0]}</span>}
                      {quem && <span className="v3-tf-quem"><i aria-hidden="true">{quem.slice(0, 2).toUpperCase()}</i>{quem}</span>}
                      <span className="v3-cr-acoes">
                        {conf ? (<>
                          <em>{t.confirmar}</em>
                          <button type="button" className="v3-botao" data-tipo="acao" disabled={grav} onClick={() => { if (!gravando) void executar(s.chave); }}>{grav ? 'Gravando…' : 'Confirmar'}</button>
                          <button type="button" className="v3-ficha" disabled={grav} onClick={() => setConfirmando('')}>Voltar</button>
                        </>) : doEnvio.length && !grav ? (falhou ? (<>
                          <button type="button" className="v3-botao" data-tipo="acao" onClick={() => setConfirmando(s.chave)}>Tentar de novo</button>
                          <button type="button" className="v3-ficha" title="Para você mesmo mandar" onClick={() => copiar(s as Cobranca)}>Copiar</button>
                        </>) : <span className="v3-cr-feito">pedido</span>) : (<>
                          <button type="button" className="v3-botao" data-tipo="acao" disabled={lote.rodando} onClick={() => setConfirmando(s.chave)}>{t.botao}</button>
                          {editando && del && <button type="button" className="v3-ficha" onClick={() => abrirPeca(s.id)}>Ver antes</button>}
                          {editando && <button type="button" className="v3-ficha" title={`${del ? 'Deixar como está' : 'Agora não'}: some só hoje, neste navegador`} aria-label={del ? 'Deixar como está' : 'Agora não'} onClick={() => adiar(s.chave)}>×</button>}
                        </>)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {A.avisos.length > 0 && (
              <div className="v3-cr-mudou" role="status">
                <span><b>Mudou desde que você olhou:</b> {A.avisos.slice(0, 4).map((a, i) => <span key={i}>{i > 0 && '; '}{a.antes}<b>{a.forte}</b>{a.depois}</span>)}{A.avisos.length > 4 ? `; e mais ${A.avisos.length - 4}` : ''}. A ordem acima já está refeita.</span>
                <button type="button" className="v3-ficha" onClick={() => { gravar(VISTO, { dia: hoje, ...A.foto }); setVistoEm((n) => n + 1); }}>Entendi</button>
              </div>
            )}
          </div>
          <footer className="v3-cr-pe">
            {lote.pergunta && !lote.rodando ? (<>
              <em>{perguntaDoLote(lote.chaves)}</em>
              <button type="button" className="v3-ficha" onClick={() => setLote((l) => ({ ...l, pergunta: false, chaves: [], fotos: {} }))}>Voltar</button>
              <button type="button" className="v3-botao" data-tipo="acao" onClick={() => void confirmarLote()}>Confirmar {lote.chaves.length}</button>
            </>) : (<>
              <span title="Cobrar manda no WhatsApp da pessoa e fica no histórico da peça.">{!prontas.length && !feito && !lote.rodando ? 'Nada marcado para confirmar agora.' : `${plural(A.cobrancas.length, 'cobrança', 'cobranças')} · ${plural(A.delegacoes.length, 'entrega', 'entregas')} · só com o seu OK`}</span>
              {lote.resultado && lote.resultado.falhas > 0 && !lote.rodando && <span className="v3-cr-msg" data-tom="erro" role="status">{lote.resultado.ok} de {lote.resultado.n} feitas · {plural(lote.resultado.falhas, 'falhou', 'falharam')}</span>}
              <button type="button" className="v3-ficha" aria-pressed={editando} disabled={lote.rodando} onClick={() => setEditando((v) => !v)}>{editando ? 'Pronto' : 'Editar'}</button>
              {(prontas.length > 0 || feito || lote.rodando) && <button type="button" className="v3-botao" data-tipo="acao" aria-live="polite" disabled={!prontas.length || lote.rodando || Boolean(gravando)} onClick={perguntarLote}>{lote.rodando ? `Confirmando ${lote.i}/${lote.n}…` : feito ? `✓ Confirmado ${lote.resultado!.ok}` : `Confirmar ${prontas.length}`}</button>}
            </>)}
          </footer>
        </section>
  );
  const janelas = (
      <AnimatePresence>
        {janela === 'conversa' && (
          <Janela key="conversa" titulo="Danilo · direção de arte" sub="A ordem do dia e a pergunta livre" aoFechar={() => setJanela('')} largura={620}>
            <div className="v3-cr-conversa">
              <p className="v3-cr-pergunta"><span>O que temos para hoje?</span></p>
              {/* As frases saem das regras do sistema atual, já com o texto das peças escapado e só <b> de marcação. */}
              <div className="v3-cr-resposta">{A.frases.map((t, i) => <p key={i} dangerouslySetInnerHTML={{ __html: t }} />)}</div>
              {conversa.texto && <p className="v3-cr-pergunta"><span>{conversa.texto}</span></p>}
              {conversa.enviando ? <div className="v3-cr-resposta" role="status"><p>A central está pensando…</p></div>
                : conversa.fala ? <div className="v3-cr-resposta" role="status"><p>{conversa.fala}</p></div>
                : conversa.erro ? <p className="v3-cr-msg" data-tom="erro" role="alert">{conversa.erro} <button type="button" onClick={() => void perguntar()}>Tentar de novo</button></p> : null}
              <form className="v3-cr-perguntar" onSubmit={(e) => void perguntar(e)}>
                <label className="v3-so-leitor" htmlFor="v3-cr-pergunta">Pergunte ao Danilo</label>
                <input id="v3-cr-pergunta" data-foco="" maxLength={380} autoComplete="off" placeholder="Pergunte ao Danilo" title="Ex.: quem pode pegar um Reels da VOA amanhã?" value={conversa.rascunho} disabled={conversa.enviando} onChange={(e) => setConversa((c) => ({ ...c, rascunho: e.target.value }))} />
                <button type="submit" className="v3-botao" data-tipo="acao" disabled={conversa.enviando}>Perguntar</button>
              </form>
              <p className="v3-cr-nota">A ordem acima sai das regras do painel (a mesma do guia), na hora e mesmo com a central fora do ar. A pergunta livre vai para a central do VYBES, que responde pelo Qwen. Nada muda sem o seu OK.</p>
            </div>
          </Janela>
        )}
        {janela === 'ideias' && (
          <Janela key="ideias" titulo="Clientes: confirmado × sugestão" sub="o que é demanda de verdade e o que é ideia para levar ao head" aoFechar={() => setJanela('')} largura={760}>
            {achados.erro && <p className="v3-cr-nota">Os achados do Danilo não vieram ({achados.erro}); as sugestões abaixo são só as regras do painel.</p>}
            {!A.clientes.length ? <div className="v3-vazio"><span>Sem clientes com peças do time agora.</span></div> : (
              <ul className="v3-cr-clis">
                {A.clientes.slice(0, 8).map((c) => (
                  <li key={c.cliente}>
                    <div className="v3-cr-cli-cab"><Logo nome={c.cliente} /><b>{c.cliente}</b><small>{plural(c.confirmadas.length, 'demanda', 'demandas')} · {plural(c.sugestoes.length, 'sugestão', 'sugestões')}</small></div>
                    <div><small data-tipo="confirmado">Demanda confirmada</small>
                      {c.confirmadas.length ? <>{c.confirmadas.slice(0, 3).map((p) => <button key={p.id} type="button" className="v3-cq-item" onClick={() => { setJanela(''); abrirPeca(p.id); }}><span>{semGrito(p.nome)}</span><small>{p.status}</small></button>)}{c.confirmadas.length > 3 && <small>e mais {c.confirmadas.length - 3}</small>}</> : <small>Nenhuma aberta com o time.</small>}</div>
                    <div><small data-tipo="sugestao">Sugestão (não é demanda)</small>
                      {c.sugestoes.length ? c.sugestoes.slice(0, 3).map((s, i) => <p key={i}><em>{s.origem === 'danilo' ? 'Danilo viu' : 'Regra do painel'}</em>{s.texto}{s.ref && <> <button type="button" onClick={() => { setJanela(''); abrirPeca(s.ref!); }}>abrir a peça</button></>}</p>) : <small>Nada a sugerir agora.</small>}</div>
                  </li>
                ))}
              </ul>
            )}
            {A.clientes.length > 8 && <p className="v3-cr-nota">e mais {plural(A.clientes.length - 8, 'cliente', 'clientes')} sem sugestão.</p>}
            <p className="v3-cr-nota">A análise das artes (capas, destaques, identidade) chega aqui quando o Danilo da central passar a olhar as imagens.</p>
          </Janela>
        )}
      </AnimatePresence>
  );

  // A DIREÇÃO DE ARTE (o item do dock): as mesmas contas em outro desenho — o que espera o parecer, quem pediu ajuste,
  // o time em tabela e, ao lado, a primeira da fila, a Fila do Danilo e os atalhos (inventário direcao-de-arte.md §3).
  if (desenho === 'dock') {
    const primeira = D.cartaoDaPrimeira(artes, hoje), x0 = artes[0], time = D.linhasDoTime(C);
    const decidir = (tipo: 'aprovar' | 'alterar') => {
      if (!x0) return; const d = x0.d, abrir = (motivo: string) => { avisar(avisoDeAbrir(motivo), { tipo: 'info', ms: 7000 }); abrirPeca(d.id); };
      if (!x0.carregada) { abrir(MOTIVOS.semPeca); return; }
      const destinos = destinosDaDecisao(d.status, statusDe[d.origem], fluxos.dados?.fluxo?.boards?.[quadroDe[d.origem]]), destino = tipo === 'aprovar' ? destinos.aprovar : destinos.alterar;
      if (!destino) { abrir(tipo === 'aprovar' ? MOTIVOS.semAprovar : MOTIVOS.semAlterar); return; }
      const conferencia = conferenciaDe(d, destino).tipo; if (tipo === 'aprovar' && conferencia === 'bastao') { abrir(MOTIVOS.bastao); return; }
      abrirPortao({ tipo: tipo === 'alterar' ? 'contexto' : conferencia === 'material' ? 'material' : 'qualidade', d, destino });
    };
    return (
      <motion.section className="v3-da" variants={cascata()} initial="fora" animate="dentro" aria-label="Direção de arte">
        <motion.header className="v3-hoje-topo" variants={chega}>
          <div><h1>Direção de arte</h1><small>{D.subtitulo(dataDeHoje(hoje), artes.length, C.itens.length)}</small></div>
          <div className="v3-hoje-topo-lado"><button type="button" className="v3-ficha" aria-haspopup="dialog" aria-label="Perguntar ao Danilo sobre a arte" onClick={() => setJanela('conversa')}>Perguntar ao Danilo</button>
            {dono && <button type="button" className="v3-ficha" aria-label="Ver o agente da direção de arte" onClick={() => irPara('agentes')}>Ver o agente</button>}</div>
        </motion.header>
        {erro && <div className="v3-falha" role="alert">Não deu para atualizar: {erro.message} Mostrando a última leitura.<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>}
        <div className="v3-da-main">
          <motion.section className="v3-folha v3-da-parecer" variants={chega} aria-label="Esperam o seu parecer">
            <div className="v3-da-artes">
              <div className="v3-fl-cab"><h2>Esperam o seu parecer<small>· {artes.length}{artes.length > 1 ? ' · pela data do cliente' : ''}</small></h2><button type="button" className="v3-dm-link" title="Abrir a Aprovação com a fila inteira" onClick={() => irPara('conteudo')}>ver em lista</button></div>
              {!aprovacoes.dados ? <p className="v3-cq-estado">{aprovacoes.erro ? 'Não consegui ler as aprovações' : 'Lendo as aprovações'}</p> : !artes.length ? <div className="v3-vazio"><b>{D.VAZIOS.parecer[0]}</b><span>{D.VAZIOS.parecer[1]}</span></div> : (
                <div className="v3-da-duas">
                  {artes.slice(0, 2).map((x) => { const a = previas.dados?.itens?.[x.d.id], e = D.esperaDaArte(x.a.horas); return (
                    <button key={x.d.id} type="button" className="v3-da-arte" title={`Abrir a peça: ${x.a.titulo}`} onClick={() => (D.abreNaLista(x) ? irPara('conteudo') : abrirPeca(x.d.id))}>
                      <span className="v3-da-img" data-vazia={a?.thumb ? undefined : ''}>{a?.thumb ? <img src={a.thumb} alt="" /> : null}{x.a.formato && <em>{x.a.formato}</em>}</span>
                      <b>{tituloSemFormato(x.a)}</b><span><Logo nome={primeiroCliente(x.a) || '?'} />{primeiroCliente(x.a) || 'Sem cliente'}</span>
                      {D.headsDe(x) && <small>{D.headsDe(x)}</small>}<small data-tom={e.tom || undefined}>{e.texto}</small><small>{D.origemDaArte(x, hoje, a, previas.carregando)}</small>
                    </button>); })}
                  {artes.length > 2 && <button type="button" className="v3-da-mais" title="Ver as outras na Aprovação" onClick={() => irPara('conteudo')}>+ {artes.length - 2}</button>}
                </div>)}
            </div>
            <div className="v3-da-ajuste">
              <div className="v3-fl-cab"><h2>Pediram ajuste{C.ajuste.length > 0 && <small>· {C.ajuste.length}</small>}</h2><button type="button" className="v3-dm-link" onClick={() => irPara('demandas')}>abrir as demandas</button></div>
              {!C.ajuste.length ? <p className="v3-cq-estado">{D.VAZIOS.ajuste}</p> : <ul className="v3-ag-linhas v3-cr-pecas">{C.ajuste.slice(0, 4).map((x) => <LinhaDaPeca key={x.d.id} d={x.d} hoje={hoje} />)}{C.ajuste.length > 4 && <li><button type="button" className="v3-cq-item" onClick={() => irPara('demandas')}><span>+ {C.ajuste.length - 4}</span></button></li>}</ul>}
            </div>
          </motion.section>
          <motion.section className="v3-folha v3-da-time" variants={chega} aria-label="O time">
            <div className="v3-fl-cab"><h2>O time<small>· {D.cabecaDoTime(C)}</small></h2>{dono && <button type="button" className="v3-dm-link" title="Abrir Minhas tarefas com o dia do time" onClick={() => aoVerDia(C.porPessoa.map((x) => x.u.id))}>ver o dia do time</button>}</div>
            <div className="v3-da-cab" aria-hidden="true"><span>Pessoa</span><span>Pontos e limite</span><span>Venceram</span><span>Hoje</span><span>Abertas</span></div>
            {!time.length ? <p className="v3-cq-estado">{D.VAZIOS.time}</p> : <div className="v3-da-linhas">{time.map((l) => (
              <button key={l.id} type="button" className="v3-da-lin" title={`Ver o dia de ${l.nome}`} onClick={() => aoVerDia([l.id])}>
                <span><i aria-hidden="true">{l.nome.slice(0, 2).toUpperCase()}</i><b>{l.nome}</b><small>· {l.papel}</small></span>
                <span className="v3-da-carga"><i data-tom={l.tom}><u style={{ width: `${l.largura}%` }} /></i><em><b className="v3-num">{l.carga}</b> / {l.limite}</em></span>
                <span className="v3-num" data-tom={l.venceram ? 'perigo' : undefined}>{l.venceram}</span><span className="v3-num">{l.hoje}</span><span className="v3-num">{l.abertas}</span>
              </button>))}</div>}
            <p className="v3-da-pe"><b>De olho</b>{D.deOlho(C, artes.length).map((o) => (o.ir ? <button key={o.texto} type="button" data-tom={o.tom || undefined} onClick={() => irPara(o.ir!)}>{o.texto}</button> : <span key={o.texto} data-tom={o.tom || undefined}>{o.texto}</span>))}</p>
          </motion.section>
        </div>
        <motion.aside className="v3-da-lado" variants={chega} aria-label="Consulta">
          <div className="v3-borda-luz v3-acao"><div className="v3-borda-luz-dentro v3-guia">
            {primeira ? (<>
              <small>{primeira.rotulo}</small><div className="v3-guia-frase">{primeira.numero && <b className="v3-guia-num v3-num">{primeira.numero}</b>}<b>{primeira.titulo}</b></div><p className="v3-fl-apoio">{primeira.apoio}</p>
              <span className="v3-fl-botoes"><motion.button type="button" className="v3-botao" data-tipo="claro" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => decidir('aprovar')}>Aprovar</motion.button><motion.button type="button" className="v3-botao" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => decidir('alterar')}>Pedir alteração</motion.button></span>
            </>) : (<>
              <small>Danilo · direção de arte</small><div className="v3-guia-frase"><b>{faixa.frase}</b></div>
              <span className="v3-fl-botoes"><motion.button type="button" className="v3-botao" data-tipo="claro" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={fazerFaixa}>{faixa.botao}</motion.button></span>
            </>)}
          </div></div>
          {filaDoDanilo}
          <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>
            <button type="button" className="v3-cq-item" onClick={() => irPara('radar')}><span><b>Radar das peças</b> · o painel antigo da direção de arte</span></button>
            <button type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => setJanela('ideias')}><span><b>Ideias dos clientes</b> · confirmado e sugestão</span></button>
            <button type="button" className="v3-cq-item" onClick={() => irPara('agenda')}><span><b>Calendário</b> · captações e reuniões</span></button>
          </section>
        </motion.aside>
        {janelas}
      </motion.section>
    );
  }

  return (
    <div className="v3-ag v3-cr">
      {subDoTopo && createPortal(<> · {plural(C.itens.length, 'peça aberta', 'peças abertas')} no time</>, subDoTopo)}
      {ladoDoTopo && createPortal(<>
        <button type="button" className="v3-ficha v3-ficha-vidro" aria-haspopup="dialog" onClick={() => setJanela('conversa')}>Perguntar ao Danilo</button>
        {dono && <button type="button" className="v3-ficha v3-ficha-vidro" onClick={() => irPara('agentes')}>Ver o agente</button>}
      </>, ladoDoTopo)}
      {erro && <div className="v3-falha" role="alert">Não deu para atualizar: {erro.message} Mostrando a última leitura.<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>}

      <motion.div className="v3-nums" variants={chega}>
        <motion.button type="button" className="v3-num-cartao v3-folha" style={cor('var(--d3-agente-texto)')} whileTap={{ scale: 0.98 }} transition={mola.toque} onClick={() => irPara('conteudo')}>
          <small>Esperam revisão</small>
          <b>{aprovacoes.dados ? <Numero valor={N.revisao.n} /> : '—'}</b>
          <span>{aprovacoes.erro && !aprovacoes.dados ? 'não consegui ler as aprovações' : !aprovacoes.dados ? 'lendo as aprovações' : N.revisao.sub}</span>
        </motion.button>
        <motion.button type="button" className="v3-num-cartao v3-folha" style={cor('var(--d3-ambar)')} data-ajuste={N.ajuste.n ? '' : undefined} whileTap={{ scale: 0.98 }} transition={mola.toque} onClick={() => irPara('demandas')}>
          <small>Em ajuste</small>
          <b><Numero valor={N.ajuste.n} /></b>
          <span>{N.ajuste.sub}</span>
        </motion.button>
        <div className="v3-num-cartao v3-folha" style={cor('var(--d3-perigo)')} data-alerta={N.venceram.n ? '' : undefined}>
          <small>Venceram</small>
          <b><Numero valor={N.venceram.n} /></b>
          <span>{N.venceram.sub}</span>
        </div>
        <div className="v3-num-cartao v3-folha" style={cor('var(--d3-info)')}>
          <small>Em aprovação</small>
          <b><Numero valor={N.aprovacao.n} />{N.aprovacao.total > 0 && <em> / {N.aprovacao.total}</em>}</b>
          <span>das peças abertas do time</span>
          <Anel parte={N.aprovacao.n} total={N.aprovacao.total} />
        </div>
      </motion.div>

      <motion.div className="v3-ag-esq" variants={chega}>
        {filaDoDanilo}

        <section className="v3-folha v3-cq-bloco v3-cr-ajustes" aria-label="Pediram ajuste">
          <header><h2>Pediram ajuste</h2><span className="v3-cq-aux">{C.ajuste.length} · <button type="button" onClick={() => irPara('demandas')}>demandas</button></span></header>
          {!C.ajuste.length ? <p className="v3-cq-estado">Nenhum ajuste pedido</p> : (
            <ul className="v3-ag-linhas v3-cr-pecas">
              {C.ajuste.slice(0, 6).map((x) => <LinhaDaPeca key={x.d.id} d={x.d} hoje={hoje} />)}
              {C.ajuste.length > 6 && <li><button type="button" className="v3-cq-item" onClick={() => irPara('demandas')}><span>+ {C.ajuste.length - 6}</span></button></li>}
            </ul>
          )}
        </section>
      </motion.div>

      <motion.div className="v3-ag-meio" variants={chega}>
        <div className="v3-borda-luz v3-acao">
          {artes.length > 0 ? <Baralho fila={artes} statusDe={statusDe} quadroDe={quadroDe} hoje={hoje} titulo="Esperando o seu parecer" /> : (
            <div className="v3-borda-luz-dentro v3-guia">
              <small>Danilo · direção de arte</small>
              <div className="v3-guia-frase"><b>{faixa.frase}</b></div>
              <span className="v3-fl-botoes"><motion.button type="button" className="v3-botao" data-tipo="claro" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={fazerFaixa}>{faixa.botao}</motion.button></span>
            </div>
          )}
        </div>

        <section className="v3-folha v3-cq-bloco v3-cr-time" aria-label="O time">
          <header><h2>O time</h2><span className="v3-cq-aux">{C.itens.length} em aberto · {C.deHoje.length} hoje · pontos</span></header>
          {!C.porPessoa.length ? <p className="v3-cq-estado">Sem o time agora</p> : C.porPessoa.map((x) => {
            const p = x.perfil, carga = p ? p.carga : x.l.length, lim = p ? p.limite : Math.max(1, ...C.porPessoa.map((y) => y.l.length)), escala = Math.max(carga, lim * 1.25, 1), passou = Boolean(p && p.carga > p.limite), nome = x.u.nome.split(' ')[0];
            return (
              <button key={x.u.id} type="button" className="v3-cr-pes" data-passou={passou ? '' : undefined} title={`Ver o dia de ${nome}`} onClick={() => aoVerDia([x.u.id])}>
                <span className="v3-cr-pes-top"><b>{nome}</b><small>{PAPEL[x.u.id] || 'Criação'}</small><em>{p && <><b className="v3-num">{p.carga}</b> / {p.limite} · </>}{x.l.length}</em></span>
                <span className="v3-cr-carga" aria-hidden="true"><motion.i initial={{ width: 0 }} animate={{ width: `${Math.round((carga / escala) * 100)}%` }} transition={mola.calma} /><u style={{ left: `${Math.round((lim / escala) * 100)}%` }} /></span>
                <span className="v3-cr-pes-pe">{x.atr > 0 && <span className="v3-ficha" data-tom="perigo">{plural(x.atr, 'atrasada', 'atrasadas')}</span>}{x.hj > 0 && <span className="v3-ficha">{x.hj} hoje</span>}<small>{x.l[0] ? semGrito(x.l[0].d.nome || 'Peça') : 'sem peça aberta'}</small></span>
              </button>
            );
          })}
          <p className="v3-cr-leg"><span><i />pontos</span><span data-tipo="limite"><i />limite</span></p>
        </section>
      </motion.div>

      <motion.div className="v3-ag-dir" variants={chega}>
        <Consulta so="mes" hoje={hoje} nome="" time={[]} minis={{ hoje: 0, amanha: 0, semana: 0 }} aoFiltrar={() => {}} aprovacoes={aprovacoes} />
        <section className="v3-folha v3-cq-bloco" aria-label="Ideias dos clientes">
          <header><h2>Ideias dos clientes</h2><button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={() => setJanela('ideias')}>abrir</button></header>
          <p className="v3-cq-estado">{A.clientes.length ? `${plural(A.clientes.filter((c) => c.sugestoes.length).length, 'cliente com sugestão', 'clientes com sugestão')} · confirmado e sugestão` : 'Sem clientes com peças do time agora.'}</p>
        </section>
      </motion.div>

      {janelas}
    </div>
  );
}
