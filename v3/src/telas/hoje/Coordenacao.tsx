// A visão Coordenação do Hoje (pintarCoordenacao, vybe-mundo.js:885; vybe-mundo-coordenacao.js; inventário
// hoje-criacao-e-coordenacao.md, parte B): o período (Hoje | Semana | Mês), o quadro com as abas (a grade manual, Grupos
// e Heitor) e os seis indicadores, que abrem a lista no lugar. A Beatriz distribui à mão; o Heitor só sugere; nada grava
// sem o OK. As contas são as do sistema atual (regras/coordenacao.ts).
import { AnimatePresence, motion } from 'motion/react';
import { Suspense, lazy, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { pedirStatus } from '../../dados/acoes';
import { executarPedido, gravarDoHeitor, useSerieDoSetor } from '../../dados/coordenacao';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { chega, mola } from '../../motor/movimento';
import { Numero } from '../../pecas/Numero';
import { CONTA, IND, NIVEL, ORDEM_CONTAS, ROT, ROT_ABA, baseDaCoordenacao, cargaDoTime, chavesDoLote, disciplinaDe, dm, faixaDe, formatoChave, gradeDe, heitor, indicadoresDe, janelaDe, limiteDiaDe, montarPedido, perguntaDoLoteHeitor, pesoDe, serieDaCarga, timeDaCoordenacao, diaDaSemana, type ChaveInd, type Pedido, type Periodo, type PessoaCarga } from '../../regras/coordenacao.ts';
import type { Peca } from '../../regras/fila.ts';
import { destinosDaDecisao } from '../../regras/portoes.ts';
import { abrirPeca } from '../peca/aberta';
import '../demandas/demandas.css';
import '../painel/painel.css';

// A aba Grupos é a mesma tabela do Painel de trabalho; baixa só quando a aba abre.
const Grupos = lazy(() => import('../painel/Grupos').then((m) => ({ default: m.Grupos })));
const semLinha = () => undefined;
import { Anel } from './Agencia';
import { DataDaLinha, useFluxos } from './Controles';
import { BarraMover, CoordGrade, type Filtro } from './CoordGrade';
import { acharPessoa } from './pessoaDoDia';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const curto = (nome: string) => String(nome || '').split(' ')[0];
const ler = (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const gravar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* fica nesta tela */ } };
const PERIODOS: Periodo[] = ['dia', 'semana', 'mes'];
type Aba = 'semana' | 'grupos' | 'heitor';
const SEM_PECA = 'A peça não está carregada agora. Abra as demandas e tente de novo.';

export default function Coordenacao({ ladoDoTopo, subDoTopo }: { ladoDoTopo: HTMLElement | null; subDoTopo: HTMLElement | null }) {
  const { estado } = useSessao();
  const sessao = estado.fase === 'dentro' ? estado.pessoa : null;
  const { pecas, pessoas, statusDe, quadroDe, pronto, erro, recarregar } = usePecas();
  const serie = useSerieDoSetor(), fluxos = useFluxos();
  const hoje = useHoje();
  const eu = useMemo(() => (sessao ? acharPessoa(sessao.nome, pessoas)?.id || '' : ''), [sessao, pessoas]);

  // O que fica guardado no navegador: período, aba e a ficha/referência da grade (as mesmas chaves do sistema atual).
  const [periodo, setPeriodo] = useState<Periodo>(() => (PERIODOS.includes(ler('vybe.coordenacao.periodo') as Periodo) ? (ler('vybe.coordenacao.periodo') as Periodo) : 'semana'));
  const [aba, setAba] = useState<Aba>(() => (['semana', 'grupos', 'heitor'].includes(ler('vybe.coordenacao.aba')) ? (ler('vybe.coordenacao.aba') as Aba) : 'semana'));
  const [gradeGuardada, setGradeGuardada] = useState<{ ref: 'prazo' | 'veiculacao'; pessoa: string }>(() => { try { const g = JSON.parse(ler('vybe.coordenacao.grade') || '{}'); return { ref: g.ref === 'veiculacao' ? 'veiculacao' : 'prazo', pessoa: String(g.pessoa || '') }; } catch { return { ref: 'prazo', pessoa: '' }; } });
  const guardarGrade = (g: typeof gradeGuardada) => { setGradeGuardada(g); gravar('vybe.coordenacao.grade', JSON.stringify(g)); };
  // O que não é guardado: deslocamento, filtros, busca, indicador aberto, "passando", o pedido e a pessoa aberta no Heitor.
  const [desloca, setDesloca] = useState(0);
  const [filtro, setFiltro] = useState<Filtro>({ cliente: '', formato: '', setor: '' });
  const [busca, setBusca] = useState('');
  const [ind, setInd] = useState<ChaveInd | ''>('');
  const [passando, setPassando] = useState('');
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [gravandoPedido, setGravandoPedido] = useState(false);
  const [msgGrade, setMsgGrade] = useState('');
  const [aberta, setAberta] = useState('');
  const [confirmando, setConfirmando] = useState('');
  const [gravando, setGravando] = useState('');
  const [msgHeitor, setMsgHeitor] = useState('');
  const [lote, setLote] = useState<{ pergunta: boolean; rodando: boolean; chaves: string[]; i: number; n: number; resultado: { ok: number; falhas: number; n: number } | null }>({ pergunta: false, rodando: false, chaves: [], i: 0, n: 0, resultado: null });

  const time = useMemo(() => timeDaCoordenacao(pessoas), [pessoas]);
  const itens = useMemo(() => baseDaCoordenacao(pecas), [pecas]);
  const nome = (id: string) => time.find((p) => p.id === id)?.nome || pessoas.find((p) => p.id === id)?.nome || '';
  const ids = time.map((p) => p.id);
  // A ficha aberta: a guardada; sem ela, quem está olhando, se é do time; senão, Todos (pessoaDaFicha, :383).
  const pessoa = gradeGuardada.pessoa === 'todos' || gradeGuardada.pessoa === 'ninguem' || ids.includes(gradeGuardada.pessoa) ? gradeGuardada.pessoa : ids.includes(eu) ? eu : 'todos';
  const limiteDia = useMemo(() => limiteDiaDe(serie), [serie]);
  const g = useMemo(() => gradeDe({ itens, time, hoje, periodo, desloca, ref: gradeGuardada.ref, pessoa, limiteDia, filtro, busca }), [itens, time, hoje, periodo, desloca, gradeGuardada.ref, pessoa, limiteDia, filtro, busca]);
  const I = useMemo(() => indicadoresDe(itens, time, hoje), [itens, time, hoje]);
  const r = useMemo(() => cargaDoTime(itens, time, hoje, periodo), [itens, time, hoje, periodo]);
  const H = useMemo(() => heitor(r, I.listas, (id) => time.find((p) => p.id === id)?.nome || ''), [r, I, time]);
  const agora = useRef({ pecas, pessoas }); agora.current = { pecas, pessoas };

  const trocarPeriodo = (p: Periodo) => { setPeriodo(p); gravar('vybe.coordenacao.periodo', p); setDesloca(0); setPedido(null); setAberta(''); };
  const trocarAba = (a: Aba) => { setAba(a); gravar('vybe.coordenacao.aba', a); setPassando(''); setPedido(null); };
  // "Mover": grava o pedido (responsável e/ou data) e oferece Desfazer.
  async function mover() {
    const P = pedido; if (!P || gravandoPedido) return;
    const d = agora.current.pecas.find((p) => p.id === P.id);
    if (!d) { setMsgGrade(SEM_PECA); setPedido(null); return; }
    setGravandoPedido(true); setMsgGrade('');
    const falha = await executarPedido(P, d, agora.current.pessoas, setMsgGrade);
    setGravandoPedido(false); setPedido(null); setPassando(''); if (falha) setMsgGrade(falha);
  }
  // Aprovar pelo portão de sempre: "Para agendar" ou o seguinte do quadro, nunca Alteração.
  function aprovar(d: Peca) {
    const destino = destinosDaDecisao(d.status, statusDe[d.origem], fluxos.dados?.fluxo?.boards?.[quadroDe[d.origem]]).aprovar;
    if (!destino) { setMsgGrade('O quadro desta peça não tem o status depois da aprovação.'); return; }
    pedirStatus(d, destino);
  }
  // Uma confirmação do Heitor. Devolve true quando gravou (o lote conta por aqui).
  async function gravarChave(chave: string): Promise<boolean> {
    setGravando(chave); setConfirmando('');
    try { await gravarDoHeitor(chave, agora.current.pecas, agora.current.pessoas); setMsgHeitor(''); return true; }
    catch (e) { setMsgHeitor(`Não gravou: ${(e as Error)?.message || e}`); return false; }
    finally { setGravando(''); }
  }
  async function confirmarLote() {
    if (lote.rodando || gravando || !lote.chaves.length) return;
    const chaves = lote.chaves; let ok = 0;
    setLote((l) => ({ ...l, pergunta: false, rodando: true, i: 0, n: chaves.length, resultado: null }));
    for (const chave of chaves) { setLote((l) => ({ ...l, i: l.i + 1 })); if (await gravarChave(chave)) ok += 1; }
    setLote({ pergunta: false, rodando: false, chaves: [], i: 0, n: 0, resultado: { ok, falhas: chaves.length - ok, n: chaves.length } });
    if (ok < chaves.length) setMsgHeitor(`${plural(chaves.length - ok, 'confirmação não gravou', 'confirmações não gravaram')}; as outras ficaram.`);
  }

  if (!pronto) return erro
    ? <div className="v3-falha" role="alert">Não deu para ler as peças: {erro.message}<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>
    : <div className="v3-co" aria-busy="true"><span className="v3-so-leitor">Juntando as peças do time.</span><div className="v3-esqueleto" style={{ minHeight: 420 }} /></div>;

  const sugestoes = r.semDono.length + r.trocas.length, prontas = chavesDoLote(r);
  const confirmar = (chave: string, texto: string) => (gravando === chave ? <span className="v3-co-confirma"><em>Gravando…</em></span> : confirmando === chave ? (
    <span className="v3-co-confirma" role="group" aria-label="Confirmar"><em>{texto}</em><button type="button" className="v3-botao" data-tipo="acao" onClick={() => void gravarChave(chave)}>Confirmar</button><button type="button" className="v3-ficha" onClick={() => setConfirmando('')}>Cancelar</button></span>) : null);
  const pedirConfirmacao = (chave: string) => { if (!lote.rodando && !gravando) setConfirmando(chave); };
  const pessoaDe = (id: string) => r.pessoas.find((p) => p.id === id) as PessoaCarga;
  const dataDe = (d: Peca) => d.veiculacao_iso || d.prazo_iso || '';
  const quandoDe = (d: Peca) => (dataDe(d) < hoje ? <em data-tom="perigo">venceu {dm(dataDe(d))}</em> : dataDe(d) === hoje ? 'hoje' : dm(dataDe(d)));
  const linhaPeca = (d: Peca, extra: string) => (
    <button type="button" className="v3-co-hpeca" title={`${d.nome || 'Peça'} · ${d.status || 'Sem status'}`} onClick={() => abrirPeca(d.id)}>
      <b>{d.cliente ? `${d.cliente.split(',')[0].trim()} · ` : ''}{String(d.nome || 'Peça').trim()}</b><small>{extra}{quandoDe(d)}</small>
    </button>);
  const S = serieDaCarga(r, hoje);
  const feito = lote.resultado && !lote.resultado.falhas && !prontas.length;

  return (
    <div className="v3-co">
      {subDoTopo && createPortal(<> · {faixaDe(janelaDe(periodo, hoje))}</>, subDoTopo)}
      {ladoDoTopo && createPortal(
        <div className="v3-seg" role="tablist" aria-label="Período">
          {PERIODOS.map((p) => <button key={p} type="button" role="tab" aria-selected={periodo === p} onClick={() => trocarPeriodo(p)}>{periodo === p && <motion.span layoutId="co-periodo" className="v3-seg-marca" transition={mola.deslizar} />}<span>{ROT[p]}</span></button>)}
        </div>, ladoDoTopo)}
      {erro && <div className="v3-falha" role="alert">Não deu para atualizar: {erro.message} Mostrando a última leitura.<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>}

      <motion.section className="v3-folha v3-co-quadro" variants={chega} aria-label="Quadro da coordenação">
        <header className="v3-co-cab">
          <div className="v3-seg" role="tablist" aria-label="Abas do quadro">
            {([['semana', ROT_ABA[periodo]], ['grupos', 'Grupos'], ['heitor', 'Heitor']] as const).map(([id, rot]) => (
              <button key={id} type="button" role="tab" aria-selected={aba === id} onClick={() => trocarAba(id)}>{aba === id && <motion.span layoutId="co-aba" className="v3-seg-marca" transition={mola.deslizar} />}<span>{rot}{id === 'heitor' && sugestoes > 0 && <b className="v3-num">{sugestoes}</b>}</span></button>))}
          </div>
          <div className="v3-co-contas" role="group" aria-label="Indicadores da produção">
            {ORDEM_CONTAS.map((k) => { const n = I.listas[k].length; return <button key={k} type="button" data-tom={k === 'atrasadas' && n ? 'perigo' : undefined} aria-expanded={ind === k} title={`${IND.find((x) => x[0] === k)![1]}: ver a lista`} onClick={() => setInd(ind === k ? '' : k)}><b className="v3-num">{n}</b> {CONTA[k][n === 1 ? 0 : 1]}</button>; })}
          </div>
        </header>

        <AnimatePresence initial={false}>
          {ind && (
            <motion.section key={ind} className="v3-co-ind" aria-label={IND.find((x) => x[0] === ind)![1]} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={mola.assentar}>
              <div className="v3-co-ind-cab"><h3>{IND.find((x) => x[0] === ind)![1]}</h3><button type="button" className="v3-ficha" onClick={() => setInd('')}>Fechar</button></div>
              <ul>
                {!I.listas[ind].length ? <li className="v3-co-nota">Nada aqui.</li> : I.listas[ind].slice(0, 40).map((d) => {
                  const donos = d.responsavel_ids.map(String), atribuindo = ind === 'aguardando' && passando === `${d.id}|`, doPedido = pedido && pedido.id === d.id && pedido.col === -2;
                  return (
                    <li key={d.id}>
                      <span className="v3-co-il-cli">{d.cliente ? d.cliente.split(',')[0].trim() : <i>sem cliente</i>}</span>
                      <span className="v3-co-il-nome" title={d.nome}>{String(d.nome || 'Peça').trim()}</span>
                      <span className="v3-co-il-fmt">{formatoChave(d)}</span>
                      <span className="v3-selo" style={cor(d.status_color)}><i aria-hidden="true" />{d.status || 'Sem status'}</span>
                      <span className="v3-co-il-q">{donos.length ? donos.map((i) => curto(nome(i))).filter(Boolean).join(', ') : <em>sem ninguém</em>}</span>
                      <span className="v3-tf-datas"><DataDaLinha d={d} campo="prazo" hoje={hoje} /><DataDaLinha d={d} campo="veiculacao" hoje={hoje} /></span>
                      <span className="v3-co-il-ac">
                        {ind === 'aprovar' && <button type="button" className="v3-botao" data-tipo="acao" onClick={() => aprovar(d)}>Aprovar</button>}
                        {ind === 'atrasadas' && <button type="button" className="v3-ficha" onClick={(e) => e.currentTarget.closest('li')?.querySelector<HTMLElement>('.v3-tf-datas button')?.click()}>Mudar prazo</button>}
                        {ind === 'aguardando' && <button type="button" className="v3-ficha" aria-expanded={atribuindo} onClick={() => { setPassando(atribuindo ? '' : `${d.id}|`); setPedido(null); }}>Atribuir</button>}
                        <button type="button" className="v3-ficha" onClick={() => abrirPeca(d.id)}>Abrir</button>
                      </span>
                      {atribuindo && <span className="v3-co-para" role="group" aria-label="Atribuir a">{g.todas.map((l) => <button key={l.id} type="button" className="v3-ficha" data-fora={l.disciplina === disciplinaDe(d) ? undefined : ''} onClick={() => { setPedido(montarPedido(g, d, { de: '', para: l.id, col: -2 })); setPassando(''); }}>{curto(nome(l.id))}</button>)}<button type="button" className="v3-ficha" onClick={() => setPassando('')}>Cancelar</button></span>}
                      {doPedido && <BarraMover pedido={pedido} nome={nome} gravando={gravandoPedido} aoMover={() => void mover()} aoCancelar={() => setPedido(null)} />}
                    </li>);
                })}
              </ul>
              {I.listas[ind].length > 40 && <p className="v3-co-nota">+ {I.listas[ind].length - 40} na grade</p>}
              {msgGrade && aba !== 'semana' && <p className="v3-co-msg" role="status">{msgGrade}</p>}
            </motion.section>
          )}
        </AnimatePresence>

        {aba === 'semana' && <CoordGrade g={g} I={I} time={time} hoje={hoje} eu={eu} pecas={pecas} pessoa={pessoa} aoPessoa={(id) => guardarGrade({ ...gradeGuardada, pessoa: id })} desloca={desloca} aoAndar={(n) => { setDesloca(n === 0 ? 0 : desloca + n); setPedido(null); }}
          aoRef={(ref) => { guardarGrade({ ...gradeGuardada, ref }); setPedido(null); }} filtro={filtro} aoFiltro={setFiltro} busca={busca} aoBusca={setBusca} passando={passando} aoPassar={setPassando}
          pedido={pedido && pedido.col !== -2 ? pedido : null} aoPedido={(p) => { setPedido(p); if (!p) return; setMsgGrade(''); }} gravando={gravandoPedido} aoMover={() => void mover()} msg={msgGrade} />}

        {aba === 'grupos' && (
          <div className="v3-co-grupos" role="tabpanel" aria-label="Grupos">
            <Suspense fallback={null}><Grupos aoLinha={semLinha} /></Suspense>
          </div>
        )}

        {aba === 'heitor' && (
          <div className="v3-co-heitor" role="tabpanel" aria-label="Heitor">
            {msgHeitor && <p className="v3-co-msg" role="status">{msgHeitor}</p>}
            <div className="v3-co-h-topo">
              <div className="v3-borda-luz v3-acao">
                <div className="v3-borda-luz-dentro v3-guia" title={H.frases}>
                  <small>Heitor · coordenação</small>
                  <div className="v3-guia-frase"><b>{H.prio.length ? H.prio.map((p) => p[0]).join(' · ') : H.apoio}</b></div>
                  {H.prio.length > 0 && <p className="v3-fl-apoio">{H.apoio}</p>}
                  <span className="v3-fl-botoes">
                    {H.prio[0] && <motion.button type="button" className="v3-botao" data-tipo="claro" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => setInd(H.prio[0][1])}>{H.prio[0][2]}</motion.button>}
                    {H.primeira && <button type="button" className="v3-botao" data-tipo={H.prio[0] ? undefined : 'claro'} onClick={() => pedirConfirmacao(H.primeira!.chave)}>{H.primeira.rotulo}</button>}
                  </span>
                </div>
              </div>
              <div className="v3-nums" role="group" aria-label="Os números da carga">
                <div className="v3-num-cartao v3-folha" style={cor('var(--d3-ambar)')} data-ajuste={H.numeros.semNinguem.n ? '' : undefined}><small>Sem ninguém</small><b><Numero valor={H.numeros.semNinguem.n} /></b><span>{H.numeros.semNinguem.sub}</span></div>
                <div className="v3-num-cartao v3-folha" style={cor('var(--d3-ambar)')} data-ajuste={H.numeros.acima.n ? '' : undefined}><small>Acima do limite</small><b><Numero valor={H.numeros.acima.n} /><em> / {H.numeros.acima.total}</em></b><span>{H.numeros.acima.sub}</span></div>
                <div className="v3-num-cartao v3-folha" style={cor('var(--d3-info)')}><small>Carga do time</small><b><Numero valor={H.numeros.carga.pct} sufixo="%" /></b><span>{H.numeros.carga.sub}</span><Anel parte={Math.min(100, H.numeros.carga.pct)} total={100} /></div>
                <div className="v3-num-cartao v3-folha" style={cor('var(--d3-pronto)')}><small>Trocas sugeridas</small><b><Numero valor={H.numeros.trocas.n} /></b><span data-tom={H.numeros.trocas.bom ? 'pronto' : undefined}>{H.numeros.trocas.sub}</span></div>
              </div>
            </div>
            <p className="v3-co-nota">{H.resumo} · o Heitor só sugere: nada grava sem o seu OK.</p>

            <div className="v3-co-h-grade">
              <div className="v3-co-h-col">
                <section aria-label="Sem ninguém atribuído">
                  <div className="v3-co-ind-cab"><h3>Sem ninguém atribuído</h3><small>{r.semDono.length ? 'contorno = sugerido' : '0'}</small></div>
                  <ul className="v3-co-h-lista">
                    {!r.semDono.length ? <li className="v3-co-nota">Todas as peças têm alguém</li> : r.semDono.slice(0, 8).map((x) => (
                      <li key={x.d.id}>
                        {linhaPeca(x.d, `${x.disciplina === 'audiovisual' ? 'motion' : 'design'} · ${pesoDe(x.d, x.sugerido || '')} pt · `)}
                        <span className="v3-co-chips">{x.ordem.length ? x.ordem.map((id) => { const p = pessoaDe(id), pct = Math.round(((p.pontos + pesoDe(x.d, id)) / p.limite) * 100);
                          return <button key={id} type="button" className="v3-ficha" data-sugerido={id === x.sugerido ? '' : undefined} data-tom={pct > 100 ? 'ajuste' : undefined} title={`${curto(nome(id))}: ${p.pontos} de ${p.limite} pontos agora`} onClick={() => pedirConfirmacao(`atribuir:${x.d.id}:${id}`)}>{curto(nome(id))} <small>{pct}%</small></button>; }) : <small>ninguém da disciplina</small>}</span>
                        {x.ordem.map((id) => <span key={id}>{confirmar(`atribuir:${x.d.id}:${id}`, `Atribuir a ${curto(nome(id))}?`)}</span>)}
                      </li>))}
                  </ul>
                  {r.semDono.length > 8 && <p className="v3-co-nota">+ {r.semDono.length - 8} no Painel de trabalho, em "Sem dono".</p>}
                </section>
                <section aria-label="Para equilibrar">
                  <div className="v3-co-ind-cab"><h3>Para equilibrar</h3><small>{r.trocas.length ? 'não começadas' : 'nada a trocar'}</small></div>
                  {r.trocas.length ? (
                    <ul className="v3-co-h-lista">
                      {r.trocas.map((t) => { const chave = `trocar:${t.d.id}:${t.de}:${t.para}`, de = pessoaDe(t.de), para = pessoaDe(t.para), c = confirmar(chave, `Passar para ${curto(nome(t.para))}?`);
                        return (
                          <li key={chave}>
                            {linhaPeca(t.d, `${pesoDe(t.d, t.para)} pt · `)}
                            <span className="v3-co-chips"><span className="v3-co-de">{curto(nome(t.de))} <b data-tom={de.pct > 100 ? 'perigo' : de.pct < 80 ? 'pronto' : undefined}>{de.pct}%</b></span><i aria-hidden="true">→</i>{!c && <button type="button" className="v3-ficha" data-sugerido="" onClick={() => pedirConfirmacao(chave)}>{curto(nome(t.para))} <small>{para.pct}%</small></button>}</span>
                            {c}
                          </li>); })}
                    </ul>
                  ) : <p className="v3-co-nota">{H.acima.length ? 'Quem passou do limite só tem peças já começadas ou de mais de uma pessoa: troque abrindo a pessoa' : 'A carga está dentro do limite de todo mundo'}</p>}
                  <footer className="v3-cr-pe">
                    {lote.pergunta && !lote.rodando ? (<>
                      <em>{perguntaDoLoteHeitor(lote.chaves)}</em>
                      <button type="button" className="v3-ficha" onClick={() => setLote((l) => ({ ...l, pergunta: false, chaves: [] }))}>Voltar</button>
                      <button type="button" className="v3-botao" data-tipo="acao" onClick={() => void confirmarLote()}>Confirmar {lote.chaves.length}</button>
                    </>) : (<>
                      <span>{plural(r.semDono.filter((x) => x.sugerido).length, 'entrega', 'entregas')} + {plural(r.trocas.length, 'troca', 'trocas')} · só com o seu OK</span>
                      {lote.resultado && lote.resultado.falhas > 0 && !lote.rodando && <span className="v3-cr-msg" data-tom="erro" role="status">{lote.resultado.ok} de {lote.resultado.n} feitas · {plural(lote.resultado.falhas, 'falhou', 'falharam')}</span>}
                      {(prontas.length > 0 || feito || lote.rodando) && <button type="button" className="v3-botao" data-tipo="acao" aria-live="polite" disabled={!prontas.length || lote.rodando || Boolean(gravando)} onClick={() => { setLote({ ...lote, pergunta: true, chaves: [...prontas], resultado: null }); setConfirmando(''); }}>{lote.rodando ? `Confirmando ${lote.i}/${lote.n}…` : feito ? `✓ Confirmado ${lote.resultado!.ok}` : `Confirmar ${prontas.length}`}</button>}
                    </>)}
                  </footer>
                </section>
              </div>

              <section className="v3-co-h-col" aria-label="Carga do time">
                <div className="v3-co-ind-cab"><h3>Carga do time</h3><small className="v3-cr-leg"><span><i />carga</span><span data-tipo="limite"><i />limite</span></small></div>
                <p className="v3-co-h-total"><b className="v3-num">{H.totPontos}</b> / {H.totLimite} pontos · {H.pctTime}%</p>
                {S && (() => {
                  const W = 400, A = 150, P = 8, max = Math.max(1, S.limite * 1.1, ...S.serie), X = (i: number) => P + (i * (W - 2 * P)) / Math.max(1, S.dias.length - 1), Y = (v: number) => A - P - (v / max) * (A - 2 * P);
                  const pl = (l: number[], de = 0) => l.map((v, i) => `${i ? 'L' : 'M'}${X(i + de).toFixed(1)},${Y(v).toFixed(1)}`).join(' '), u = S.ateHoje - 1;
                  return (<>
                    <svg className="v3-co-graf" viewBox={`0 0 ${W} ${A}`} role="img" aria-label={`Carga do time: ${S.serie[S.serie.length - 1]} de ${S.limite} pontos`}>
                      <line x1={P} x2={W - P} y1={Y(S.limite)} y2={Y(S.limite)} stroke="var(--d3-tinta)" strokeWidth="1.5" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />
                      {u < S.serie.length - 1 && <path d={pl(S.serie.slice(u), u)} fill="none" stroke="var(--d3-info)" strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" opacity=".6" />}
                      <motion.path key={`${periodo}${S.serie.join()}`} d={pl(S.serie.slice(0, S.ateHoje))} fill="none" stroke="var(--d3-info)" strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: [0.32, 0.72, 0, 1] }} />
                      <circle cx={X(u)} cy={Y(S.serie[u])} r="4.5" fill="var(--d3-info)" />
                    </svg>
                    <div className="v3-co-graf-dias">{S.dias.length <= 7 ? S.dias.map((d) => <span key={d} data-hoje={d === hoje ? '' : undefined}>{diaDaSemana(d)}</span>) : [S.dias[0], S.dias[Math.floor(S.dias.length / 2)], S.dias[S.dias.length - 1]].map((d) => <span key={d}>{dm(d)}</span>)}</div>
                  </>);
                })()}
                <div className="v3-co-tiles">
                  {(['design', 'audiovisual'] as const).map((disc) => { const p = r.pessoas.find((x) => x.disciplina === disc); return p ? <div key={disc}><small>Limite {disc}</small><b>{p.limite} pt/{periodo === 'dia' ? 'dia' : periodo === 'mes' ? 'mês' : 'sem'}</b></div> : null; })}
                  <div><small>Sem data</small><b>{r.semData} fora da conta</b></div>
                  <div><small>Peças no período</small><b>{new Set([...r.pessoas.flatMap((p) => p.pecas.map((d) => d.id)), ...r.semDono.map((x) => x.d.id)]).size}</b></div>
                </div>
              </section>

              <section className="v3-co-h-col" aria-label="Por pessoa">
                <div className="v3-co-ind-cab"><h3>Por pessoa</h3><small>{ROT[periodo]} · agora → depois</small></div>
                {r.pessoas.map((p) => { const depois = H.depois[p.id], pctD = H.pctDepois(p.id), escala = Math.max(p.pontos, p.limite * 1.25, 1), esta = aberta === p.id;
                  return (
                    <div key={p.id} className="v3-co-pes" data-aberta={esta ? '' : undefined}>
                      <button type="button" className="v3-cr-pes" data-passou={p.pct > 100 ? '' : undefined} aria-expanded={esta} onClick={() => setAberta(esta ? '' : p.id)}>
                        <span className="v3-cr-pes-top"><b>{curto(p.nome)}</b><small>{p.papel}</small><em><b className="v3-num">{p.pontos}</b> / {p.limite}{depois !== p.pontos && <> → <b className="v3-num" data-tom={pctD > 100 ? 'perigo' : 'pronto'}>{depois}</b></>}</em></span>
                        <span className="v3-cr-carga" aria-hidden="true"><motion.i initial={{ width: 0 }} animate={{ width: `${Math.round((p.pontos / escala) * 100)}%` }} transition={mola.calma} /><u style={{ left: `${Math.round((p.limite / escala) * 100)}%` }} /></span>
                        <span className="v3-cr-pes-pe"><span className="v3-ficha" data-tom={p.pct > 100 ? 'perigo' : p.pct < 80 ? 'pronto' : undefined}>{p.pct}%</span><small>{plural(p.pecas.length, 'peça', 'peças')}{p.atrasadas ? ` · ${plural(p.atrasadas, 'atrasada', 'atrasadas')}` : ''} · {NIVEL[p.nivel]}</small></span>
                      </button>
                      <AnimatePresence initial={false}>{esta && (
                        <motion.ul className="v3-co-h-lista" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={mola.assentar}>
                          {!p.pecas.length ? <li className="v3-co-nota">Nada neste período.</li> : p.pecas.map((d) => { const colegas = r.pessoas.filter((q) => q.id !== p.id && q.disciplina === disciplinaDe(d));
                            return (
                              <li key={d.id}>
                                {linhaPeca(d, `${d.status || 'Sem status'} · `)}
                                <span className="v3-co-chips">{colegas.length ? colegas.map((q) => <button key={q.id} type="button" className="v3-ficha" onClick={() => pedirConfirmacao(`trocar:${d.id}:${p.id}:${q.id}`)}>{curto(q.nome)} <small>{q.pct}%</small></button>) : <small>ninguém mais da disciplina</small>}</span>
                                {colegas.map((q) => <span key={q.id}>{confirmar(`trocar:${d.id}:${p.id}:${q.id}`, `Passar para ${curto(q.nome)}?`)}</span>)}
                              </li>); })}
                        </motion.ul>)}</AnimatePresence>
                    </div>);
                })}
              </section>
            </div>
          </div>
        )}
      </motion.section>
    </div>
  );
}
