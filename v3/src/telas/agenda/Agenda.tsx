// AGENDA E CAPTAÇÕES (rota `agenda`; inventário v3/inventario/agenda-e-captacoes.md §0 a §5, §11, §12, §14): a agenda do
// Google da Vybe com as captações do painel — Semana por hora, Mês e Dia —, a coluna de consulta (o que pede você agora,
// antes de gravar, hoje), o painel "Precisa de você" e o cartão do evento. As contas são as do sistema atual
// (regras/captacoes.ts). O cartão grava o que é de um clique (gravado, cliente, roteiro, soltar, apagar, tentar de novo
// no Google); marcar, levar peças, fechar gravação, reagendar e não gravou abrem as janelas de Janelas.tsx.
import { motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirCadastro } from '../../casca/criarEstado';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useClientes } from '../../dados/clientes';
import { atualizarPecas } from '../../dados/pecas';
import { useHoje, useMinuto } from '../../dados/relogio';
import { cascata, chega, mola } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as C from '../../regras/captacoes.ts';
import * as DA from '../../regras/datasDaAgenda.ts';
import { paraOCadastro, type Data } from '../../regras/sazonal.ts';
import { somarDias } from '../../regras/fila.ts';
import { abrirPeca, usePecaAberta } from '../peca/aberta';
import '../telas.css';
import '../demandas/demandas.css';
import { JanelasDaAgenda, type Pedido } from './Janelas';
import './agenda.css';

const CAMINHO = '/api/painel?area=captacoes';
const CHAVE_DO_PAINEL = 'vybeCaptInspetor';
const agoraNaBahia = () => { try { return new Date().toLocaleTimeString('en-GB', { timeZone: 'America/Bahia', hour: '2-digit', minute: '2-digit' }); } catch { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; } };
const VISTAS: C.Vista[] = ['dia', 'semana', 'mes'];

export default function Agenda() {
  const hoje = useHoje(), minuto = useMinuto(), pecaAberta = usePecaAberta();
  const [vista, setVista] = useState<C.Vista>('semana');
  const [dia, setDia] = useState(hoje);
  const [tipos, setTipos] = useState<C.Tipo[]>(['captacao', 'reuniao', 'outro']);
  const [sel, setSel] = useState('');
  const [painel, setPainel] = useState(() => { try { return localStorage.getItem(CHAVE_DO_PAINEL) === '1'; } catch { return false; } });
  const [aba, setAba] = useState<C.AbaDoPainel | ''>('');
  const [verParadas, setVerParadas] = useState(false);
  const [busca, setBusca] = useState('');
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [dataAberta, setDataAberta] = useState<Data | null>(null);
  const clientesDoCadastro = useClientes() as DA.ClienteDoRamo[];
  const P0 = C.periodo(vista, dia);
  const consulta = useConsulta<C.Resposta>(`${CAMINHO}&semana=${P0.de}&dias=${P0.dias}`, { validade: 60_000 }), fila = useConsulta<{ pecas?: C.PecaDaFila[] }>(`${CAMINHO}&acao=pecas`, { validade: 60_000 });
  // Trocar de período mantém na tela o que já se tinha até a resposta nova chegar (no sistema atual a folha apagava).
  const [ultima, setUltima] = useState<C.Resposta | undefined>(consulta.dados);
  useEffect(() => { if (consulta.dados) setUltima(consulta.dados); }, [consulta.dados]);
  const resposta = consulta.dados || ultima, carregou = Boolean(resposta && fila.dados);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const r = useMemo<C.Relogio>(() => ({ hoje, agora: agoraNaBahia() }), [hoje, minuto]);
  const D = useMemo<C.Dados>(() => ({ captacoes: resposta?.captacoes || [], agenda: resposta?.agenda || [], proximas: resposta?.proximas || [], recentes: resposta?.recentes || [], pecas: fila.dados?.pecas || [], verParadas }), [resposta, fila.dados, verParadas]);
  const de = P0.de, ate = somarDias(de, P0.dias - 1), seg = C.segunda(dia), semanaAtual = seg === C.segunda(hoje);
  const todos = useMemo(() => C.todos(D, r, de, ate), [D, r, de, ate]);
  const doPeriodo = useMemo(() => C.comNossas(D.agenda, D, r, de, ate).filter((e) => tipos.includes(e.tipo)), [D, r, de, ate, tipos]);
  const P = useMemo(() => C.pendencias(D, r), [D, r]);
  // Feriados e datas fortes do calendário sazonal no período à vista (profissão e sabor só com cliente do ramo).
  const datas = useMemo(() => DA.datasDoIntervalo(de, ate, clientesDoCadastro), [de, ate, clientesDoCadastro]);
  const escolhido = todos.find((e) => e.id === sel) || null;
  const recarregar = useCallback(() => { consulta.recarregar(); fila.recarregar(); }, [consulta, fila]);
  const abrirPainel = (liga: boolean, qual: C.AbaDoPainel | '' = '') => { setPainel(liga); if (qual) setAba(qual); try { localStorage.setItem(CHAVE_DO_PAINEL, liga ? '1' : '0'); } catch { /* sem armazenamento */ } };
  const verDia = (d: string) => { setDia(d); setVista('dia'); };
  const irHoje = () => setDia(hoje);
  const noPeriodoDeHoje = vista === 'dia' ? dia === hoje : vista === 'semana' ? semanaAtual : dia.slice(0, 7) === hoje.slice(0, 7);
  const alternarTipo = (t: C.Tipo) => setTipos((l) => (l.includes(t) ? (l.length > 1 ? l.filter((x) => x !== t) : l) : [...l, t]));

  // Teclado (§14): T hoje · ← → navega · D S M visão · P pendências. Não age em campo, com janela ou com a peça aberta.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || pecaAberta || (e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable], [role=dialog]') || document.querySelector('[role=dialog]')) return;
      const k = e.key.toLowerCase();
      if (k === 't') irHoje(); else if (e.key === 'ArrowLeft') setDia((d) => C.andar(vista, d, -1)); else if (e.key === 'ArrowRight') setDia((d) => C.andar(vista, d, 1));
      else if (k === 'd') setVista('dia'); else if (k === 's') setVista('semana'); else if (k === 'm') setVista('mes'); else if (k === 'p') abrirPainel(!painel); else if (k === 'n') marcar(); else return;
      e.preventDefault();
    };
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla);
  });

  const cadastrar = (cliente?: string) => abrirCadastro({ board: 'producao', client: cliente || '' });
  const marcar = (o: { cliente?: string | number; dia?: string; inicio?: string } = {}) => setPedido(o.cliente != null ? { tipo: 'montar', ...o } : { tipo: 'novo', dia: o.dia || (vista === 'dia' ? dia : hoje), inicio: o.inicio });
  // Os pedidos por evento: fechar a gravação, escolher as peças (levar para a captação que já está no Google), reagendar e não gravou.
  const pedir = (tipo: 'fechar' | 'escolher' | 'reagendar' | 'naoGravou', e: C.Evento) => { setSel(''); setPedido(tipo === 'escolher' ? { tipo: 'montar', evento: e } : { tipo, evento: e }); };
  const agir = (b: C.Laranja['botoes'][number]) => { if (b.acao === 'ver' && b.evento) setSel(b.evento.id); else if (b.acao === 'cadastrar') cadastrar(b.evento?.cliente); else if (b.acao === 'roteiro') abrirPainel(true, 'roteiro'); else if (b.acao === 'marcar') marcar(); else if (b.evento && (b.acao === 'fechar' || b.acao === 'escolher')) pedir(b.acao, b.evento); };
  const compromissosHoje = todos.filter((e) => e.dia === hoje).length;
  const captNoPeriodo = doPeriodo.filter((e) => e.tipo === 'captacao' && (vista !== 'mes' || e.dia.startsWith(dia.slice(0, 7))));
  const titulo = vista === 'semana' ? C.cabecaDaSemana(seg, captNoPeriodo.length, captNoPeriodo.filter((e) => e.dia === hoje).length, semanaAtual) : vista === 'mes' ? C.cabecaDoMes(dia, captNoPeriodo.length) : C.cabecaDoDia(dia);
  const erro = consulta.erro && !resposta ? consulta.erro : fila.erro && !fila.dados ? fila.erro : null;

  return (
    <motion.section className="v3-ac" variants={cascata()} initial="fora" animate="dentro" aria-label="Agenda e captações" data-vista={vista}>
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div><h1>Agenda e captações</h1><small>{C.subtitulo(vista, dia, hoje, carregou, compromissosHoje, P.fechar.length)}</small></div>
        <div className="v3-hoje-topo-lado">
          <div className="v3-seg v3-ac-seg" role="group" aria-label="O que ver">{VISTAS.map((v) => <button key={v} type="button" aria-pressed={vista === v} title={`${C.NOME_DA_VISTA[v]} (${C.NOME_DA_VISTA[v][0]})`} onClick={() => setVista(v)}>{vista === v && <motion.span layoutId="ac-vista" className="v3-seg-marca" transition={mola.deslizar} />}<span>{C.NOME_DA_VISTA[v]}</span></button>)}</div>
          <button type="button" className="v3-ficha" title="A biblioteca de roteiros" onClick={() => irPara('roteiros')}>Roteiros</button>
          <button type="button" className="v3-ficha" aria-label={C.rotuloDeAndar(vista, -1)} title="Anterior (←)" onClick={() => setDia((d) => C.andar(vista, d, -1))}>‹</button>
          <button type="button" className="v3-ficha" aria-label={C.rotuloDeAndar(vista, 1)} title="Seguinte (→)" onClick={() => setDia((d) => C.andar(vista, d, 1))}>›</button>
          <button type="button" className="v3-ficha" aria-pressed={painel} title="O que precisa de você (P)" onClick={() => abrirPainel(!painel)}>Precisa de você</button>
          <button type="button" className="v3-botao" data-tipo="claro" title="Marcar uma captação (ou outro compromisso) no Google Agenda da Vybe (N)" onClick={() => marcar()}>Marcar captação</button>
        </div>
      </motion.header>

      <motion.div className="v3-ac-main" variants={chega}>
        {erro ? <section className="v3-folha v3-ac-folha"><div className="v3-falha" role="alert">Não deu para ler a agenda: {erro.message}<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div></section> : !carregou ? <section className="v3-folha v3-ac-folha"><p className="v3-cq-estado">Carregando as captações</p></section> : (<>
          <section className="v3-folha v3-ac-folha" aria-busy={consulta.carregando || undefined} aria-label={titulo}>
            <div className="v3-fl-cab"><h2>{titulo}</h2>
              <div className="v3-ac-legenda" role="group" aria-label="Na agenda">{C.TIPOS_DA_LEGENDA.map(([t, nome]) => <button key={t} type="button" role="switch" aria-checked={tipos.includes(t)} data-tipo={t} title={`${tipos.includes(t) ? 'Esconder' : 'Mostrar'} ${nome} (${doPeriodo.filter((e) => e.tipo === t).length})`} onClick={() => alternarTipo(t)}><i aria-hidden="true" />{nome}</button>)}
                {!noPeriodoDeHoje && <button type="button" className="v3-ficha" title="Hoje (T)" onClick={irHoje}>Hoje</button>}</div></div>
            {resposta?.aviso_agenda && <p className="v3-ac-aviso" role="status">{resposta.aviso_agenda}</p>}
            {consulta.erro && resposta && <p className="v3-ac-aviso" role="status">Não deu para ler este período: {consulta.erro.message}</p>}
            {vista === 'mes' ? <Mes dia={dia} eventos={doPeriodo} r={r} aoDia={verDia} aoEvento={setSel} sel={sel} datas={datas} aoData={setDataAberta} /> : <Grade dias={vista === 'dia' ? [dia] : Array.from({ length: 7 }, (_, i) => somarDias(seg, i))} eventos={doPeriodo} r={r} sel={sel} aoDia={verDia} aoEvento={setSel} aoVazio={(d, h) => marcar({ dia: d, inicio: h })} datas={datas} />}
          </section>
          {vista === 'dia' && <RoteiroDoDia eventos={doPeriodo.filter((e) => e.dia === dia)} D={D} hoje={hoje} dia={dia} aoEvento={setSel} aoGravar={recarregar} aoPedir={pedir} aoMarcar={() => marcar()} />}
        </>)}
      </motion.div>

      <motion.aside className="v3-ac-lado" variants={chega} aria-label={painel ? 'O que precisa de você' : 'Consulta'}>
        {!carregou ? null : painel ? (
          <PainelDePendencias P={P} D={D} hoje={hoje} aba={C.abaInicial(P, aba)} aoAba={setAba} busca={busca} aoBusca={setBusca} verParadas={verParadas} aoParadas={setVerParadas} aoFechar={() => abrirPainel(false)} aoEvento={setSel} aoCadastrar={cadastrar} aoPedir={pedir} aoMarcar={(cliente) => marcar({ cliente })} />
        ) : (<>
          {(() => { const L = C.laranja(P, vista === 'semana' ? doPeriodo : doPeriodo.filter((e) => e.dia >= seg && e.dia <= somarDias(seg, 6)), D, r, semanaAtual); return (
            <div className="v3-borda-luz v3-acao"><div className="v3-borda-luz-dentro v3-guia"><small>Agora · {L.rotulo}</small><div className="v3-guia-frase"><b>{L.frase}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
              <span className="v3-fl-botoes">{L.botoes.map((b, i) => <motion.button key={b.texto} type="button" className="v3-botao" data-tipo={i === 0 ? 'claro' : undefined} whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => agir(b)}>{b.texto}</motion.button>)}</span></div></div>); })()}
          <section className="v3-folha v3-cq-bloco" aria-label="Antes de gravar"><header><h2>Antes de gravar</h2><small>o que falta</small></header>
            {C.antesDeGravar(P, hoje).map((l) => <button key={l.id} type="button" className="v3-cq-item" onClick={() => abrirPainel(true, l.id === 'fila' ? '' : l.id)}><span><b>{l.nome}</b>{l.det ? ` · ${l.det}` : ''}</span><small data-alerta={l.n && l.id !== 'fila' ? '' : undefined}>{l.n}</small></button>)}
          </section>
          {(semanaAtual || vista === 'mes') && (() => { const deHoje = todos.filter((e) => e.dia === hoje && tipos.includes(e.tipo)).sort((a, b) => (C.minutos(a.inicio) ?? -1) - (C.minutos(b.inicio) ?? -1)); return (
            <section className="v3-folha v3-cq-bloco" aria-label="Hoje"><header><h2>Hoje</h2><small>{deHoje.length ? C.pl(deHoje.length, 'compromisso', 'compromissos') : ''}</small></header>
              {!deHoje.length ? <p className="v3-cq-estado">Nada na agenda hoje.</p> : deHoje.slice(0, 4).map((e) => { const l = C.linhaDeHoje(e); return <button key={e.id} type="button" className="v3-cq-item v3-ac-hoje" data-tipo={e.tipo} onClick={() => setSel(e.id)}><span><b className="v3-num">{l.hora}</b> {l.texto}</span></button>; })}
              {deHoje.length > 4 && <button type="button" className="v3-cq-item" onClick={() => verDia(hoje)}><span>Mais {deHoje.length - 4} hoje</span></button>}
            </section>); })()}
          {vista === 'mes' && (() => { const Dp = DA.datasQuePedemPeca(datas, dia.slice(0, 7), hoje, clientesDoCadastro); return (
            <section className="v3-folha v3-cq-bloco" aria-label="Datas que pedem peça"><header><h2>Datas que pedem peça</h2><small>{Dp.apoio}</small></header>
              {!Dp.linhas.length ? <p className="v3-cq-estado">{Dp.vazio}</p> : Dp.linhas.map((l) => <button key={`${l.d.iso}${l.d.nome}`} type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => setDataAberta(l.d)}><span><b className="v3-num">{l.dia}</b> <b>{l.nome}</b>{l.det ? ` · ${l.det}` : ''}</span></button>)}
            </section>); })()}
          <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>
            {vista !== 'dia' && <button type="button" className="v3-cq-item" onClick={() => verDia(hoje)}><span><b>Hoje, hora a hora</b></span></button>}
            {vista === 'dia' && <button type="button" className="v3-cq-item" onClick={() => setVista('semana')}><span><b>Semana</b> · {C.pl(doPeriodo.filter((e) => e.tipo === 'captacao').length, 'captação', 'captações')}</span></button>}
            <button type="button" className="v3-cq-item" onClick={() => irPara('roteiros')}><span><b>Roteiros</b>{P.roteiro.length ? ` · ${P.roteiro.length} para escrever` : ''}</span></button>
            <button type="button" className="v3-cq-item" onClick={() => irPara('feed')}><span><b>Feed</b> · as peças dos próximos sete dias</span></button>
            <button type="button" className="v3-cq-item" onClick={() => irPara('calendario-pecas')}><span><b>Calendário das peças</b> · arrastar e agendar</span></button>
            <button type="button" className="v3-cq-item" onClick={() => irPara('gestor')}><span><b>Requer ação</b> · no Painel de trabalho</span></button>
          </section>
        </>)}
      </motion.aside>

      {escolhido && !pecaAberta && !pedido && <Cartao e={escolhido} D={D} hoje={hoje} clientes={resposta?.clientes || []} aoFechar={() => setSel('')} aoGravar={recarregar} aoCadastrar={cadastrar} aoPedir={pedir} />}
      {dataAberta && !pedido && (() => { const K = DA.cartaoDaData(dataAberta, clientesDoCadastro, hoje); return (
        <Janela titulo={K.nome} sub={K.topo} largura={480} aoFechar={() => setDataAberta(null)} pe={<button type="button" className="v3-botao" data-tipo="claro" onClick={() => { const d = dataAberta; setDataAberta(null); abrirCadastro(paraOCadastro(d)); }}>Cadastrar conteúdo</button>}>
          <div className="v3-ac-cartao">{K.vazio ? <p className="v3-ac-nota">{K.vazio}</p> : <ul className="v3-ac-ideias">{K.sugestoes.map((x) => <li key={x.cliente}><b>{x.cliente}</b> {x.ideia}</li>)}</ul>}{K.mais && <p className="v3-ac-nota">{K.mais}</p>}<p className="v3-ac-nota">{K.nota}</p></div>
        </Janela>); })()}
      {pedido && !pecaAberta && <JanelasDaAgenda key={pedido.tipo} pedido={pedido} D={D} hoje={hoje} clientes={resposta?.clientes || []} aoFechar={() => setPedido(null)} aoPedir={setPedido} aoCadastrar={cadastrar}
        aoGravar={(ir) => { recarregar(); if (ir?.dia) setDia(ir.dia); if (ir?.sel !== undefined) setSel(ir.sel); }} />}
    </motion.section>
  );
}

// A grade por hora (Semana e Dia): cabeça de cada dia, a faixa "dia todo" e os blocos, que dividem a coluna quando se cruzam.
function Grade({ dias, eventos, r, sel, aoDia, aoEvento, aoVazio, datas }: { dias: string[]; eventos: C.Evento[]; r: C.Relogio; sel: string; aoDia: (d: string) => void; aoEvento: (id: string) => void; aoVazio: (dia: string, hora: string) => void; datas: Map<string, Data[]> }) {
  const H = C.horasDaGrade(eventos.filter((e) => dias.includes(e.dia))), total = (H.ate - H.de) * 60, horas = Array.from({ length: H.ate - H.de }, (_, i) => H.de + i);
  const porDia = dias.map((d) => ({ d, ...C.blocosDoDia(eventos.filter((e) => e.dia === d)) })), temDiaTodo = porDia.some((x) => x.diaTodo.length), agora = C.minutos(r.agora) ?? 0;
  const Bloco = ({ e, estilo }: { e: C.Evento; estilo?: React.CSSProperties }) => { const t = C.textoDoBloco(e); return (
    <button type="button" className="v3-ac-bloco" data-tipo={e.tipo} data-estado={e.estado?.chave} data-sel={sel === e.id ? '' : undefined} style={estilo} aria-label={t.dica} title={t.dica} onClick={(ev) => { ev.stopPropagation(); aoEvento(e.id); }}>
      <b><span className="v3-num">{t.hora}</span> {t.nome}</b>{t.linha && <small>{t.linha}</small>}{t.selo && <em>{t.selo}</em>}
    </button>); };
  return (
    <div className="v3-ac-grade" style={{ '--dias': dias.length } as React.CSSProperties}>
      <div className="v3-ac-cabs"><span />{dias.map((d) => { const fer = DA.feriadoDoDia(datas.get(d)); return <button key={d} type="button" data-hoje={d === r.hoje || undefined} data-feriado={fer ? '' : undefined} title={fer ? `Abrir o dia · ${fer.nome}` : 'Abrir o dia'} onClick={() => aoDia(d)}>{C.diaDaSemana(d)} <b className="v3-num">{Number(d.slice(8))}</b>{d === r.hoje ? <em>hoje</em> : fer ? <em>feriado</em> : null}</button>; })}</div>
      {temDiaTodo && <div className="v3-ac-todo"><small>dia todo</small>{porDia.map((x) => <span key={x.d}>{x.diaTodo.map((e) => <Bloco key={e.id} e={e} />)}</span>)}</div>}
      <div className="v3-ac-horas">
        <div className="v3-ac-regua" aria-hidden="true">{horas.map((h) => <small key={h} className="v3-num">{h}h</small>)}</div>
        {porDia.map((x) => (
          <div key={x.d} className="v3-ac-col" data-hoje={x.d === r.hoje || undefined} data-feriado={DA.feriadoDoDia(datas.get(x.d)) ? '' : undefined} style={{ '--horas': horas.length } as React.CSSProperties} title="Clique num horário para marcar uma captação"
            onClick={(ev) => { const q = ev.currentTarget.getBoundingClientRect(); aoVazio(x.d, C.horaDoClique((ev.clientY - q.top) / q.height, H.de, H.ate)); }}>
            {x.d === r.hoje && agora >= H.de * 60 && agora <= H.ate * 60 && <i className="v3-ac-agora" style={{ top: `${((agora - H.de * 60) / total) * 100}%` }} aria-hidden="true" />}
            {x.comHora.map((b) => <Bloco key={b.e.id} e={b.e} estilo={{ top: `${((b.a - H.de * 60) / total) * 100}%`, height: `${((b.b - b.a) / total) * 100}%`, left: `${(b.faixa / b.faixas) * 100}%`, width: `${100 / b.faixas}%` }} />)}
          </div>))}
      </div>
    </div>
  );
}

// O mês: só as semanas que o mês ocupa; até duas pílulas por dia e "+N", que abre o Dia.
function Mes({ dia, eventos, r, sel, aoDia, aoEvento, datas, aoData }: { dia: string; eventos: C.Evento[]; r: C.Relogio; sel: string; aoDia: (d: string) => void; aoEvento: (id: string) => void; datas: Map<string, Data[]>; aoData: (d: Data) => void }) {
  const semanas = C.semanasDoMes(dia), mes = dia.slice(0, 7);
  return (
    <div className="v3-ac-mes" style={{ '--semanas': semanas.length } as React.CSSProperties}>
      <div className="v3-ac-sem" aria-hidden="true">{['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => <span key={d}>{d}</span>)}</div>
      {semanas.map((s) => <div key={s[0]} className="v3-ac-linha">{s.map((d) => { const l = eventos.filter((e) => e.dia === d).sort((a, b) => (C.minutos(a.inicio) ?? -1) - (C.minutos(b.inicio) ?? -1)); return (
        <div key={d} className="v3-ac-cel" data-fora={d.startsWith(mes) ? undefined : ''} data-hoje={d === r.hoje || undefined}>
          <span><button type="button" className="v3-num" aria-label={`Ver ${C.diaCurto(d)}`} onClick={() => aoDia(d)}>{Number(d.slice(8))}</button>{l.length > 2 && <button type="button" className="v3-ac-mais" onClick={() => aoDia(d)}>+{l.length - 2}</button>}</span>
          {datas.get(d)?.[0] && <button type="button" className="v3-ac-data" data-feriado={datas.get(d)![0].feriado ? '' : undefined} title={datas.get(d)![0].nome} aria-haspopup="dialog" onClick={() => aoData(datas.get(d)![0])}>★ {DA.nomeCurto(datas.get(d)![0])}</button>}
          {l.slice(0, 2).map((e) => { const p = C.pilula(e, r); return <button key={e.id} type="button" className="v3-ac-pil" data-tipo={e.tipo} data-estado={e.estado?.chave} data-passou={p.passou || undefined} data-sel={sel === e.id ? '' : undefined} title={C.textoDoBloco(e).dica} onClick={() => aoEvento(e.id)}>{p.texto}</button>; })}
        </div>); })}</div>)}
    </div>
  );
}

const gravar = async (corpo: Record<string, unknown>) => pedir<{ ok: boolean; avisos?: string[]; cliente?: { nome?: string } | null }>(CAMINHO, { method: 'POST', body: JSON.stringify(corpo) });

function LinhaDaPeca({ p, hoje, extra }: { p: C.PecaDaCaptacao & { sem_material?: boolean }; hoje: string; extra?: React.ReactNode }) {
  const z = C.prazoDaPeca(p, hoje), sinal = C.sinalDoRoteiro(p);
  return (<li className="v3-ac-peca">
    {extra}<button type="button" className="v3-rd-nome" title="Abrir a peça" onClick={() => abrirPeca(`vybe:${p.id}`)}><b>{C.nomeDaPeca(p.titulo)}</b><small>{[p.formato, z.texto, p.sem_material ? C.faltaDaPeca(p) : '', p.status].filter(Boolean).join(' · ')}</small></button>
    {sinal && (p.roteiro_doc?.link ? <a href={p.roteiro_doc.link} target="_blank" rel="noopener noreferrer">{sinal}</a> : <em data-tom={sinal === 'Sem roteiro' ? 'alerta' : undefined}>{sinal}</em>)}
  </li>);
}

// O roteiro do dia (§12): cada captação com as peças; a caixa "gravado" só vale na captação do painel ainda aberta.
type Pedir = (tipo: 'fechar' | 'escolher' | 'reagendar' | 'naoGravou', e: C.Evento) => void;
function RoteiroDoDia({ eventos, D, hoje, dia, aoEvento, aoGravar, aoPedir, aoMarcar }: { eventos: C.Evento[]; D: C.Dados; hoje: string; dia: string; aoEvento: (id: string) => void; aoGravar: () => void; aoPedir: Pedir; aoMarcar: () => void }) {
  const Rd = C.roteiroDoDia(eventos, D, hoje);
  const marcar = async (k: C.Captacao, p: C.PecaDaCaptacao) => { try { await gravar(C.CORPO.gravado(k, p, Boolean(p.gravado))); avisar(p.gravado ? 'Peça desmarcada.' : '✓ Peça marcada como gravada.'); aoGravar(); void atualizarPecas(); } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 6000 }); } };
  return (
    <section className="v3-folha v3-ac-folha v3-ac-roteiro" aria-label="Roteiro do dia">
      <div className="v3-fl-cab"><h2>{Rd.cabeca}</h2></div>
      {!Rd.capt.length ? <div className="v3-vazio"><b>Nenhuma captação {dia === hoje ? 'hoje' : 'neste dia'}</b><span>Marque uma pelo botão do topo, ou clique num horário vazio.</span><button type="button" className="v3-botao" onClick={aoMarcar}>Marcar captação</button></div> : <div className="v3-ac-capts">{Rd.capt.map(({ e, ligadas, pecas }) => { const t = C.partesDoTitulo(e), aberta = ligadas && !C.fechada(e), botao = C.botaoDoDia(e, hoje); return (
        <article key={e.id}>
          <header><b className="v3-num">{e.inicio || 'dia'}</b><span><b>{t.nome}</b><small>{[t.resto, e.local].filter(Boolean).join(' · ') || C.TIPOS[e.tipo]}</small></span>{e.estado && <em data-tom={e.estado.tom}>{e.estado.texto}</em>}
            <button type="button" className="v3-ficha" onClick={() => (botao === 'Abrir a captação' ? aoEvento(e.id) : aoPedir(botao === 'Fechar gravação' ? 'fechar' : 'escolher', e))}>{botao}</button></header>
          {!pecas.length ? <p className="v3-cq-estado">Nenhuma peça para esta captação.</p> : (<>
            {!ligadas && <small className="v3-ac-nota">Ainda não ligadas a esta captação:</small>}
            <ul>{pecas.map((p) => <LinhaDaPeca key={p.id} p={p} hoje={hoje} extra={<input type="checkbox" checked={Boolean(p.gravado)} disabled={!aberta} aria-label={`${p.titulo}: ${aberta ? 'gravado' : ligadas ? 'gravação fechada' : 'ainda não ligada'}`} onChange={() => e.nossa && void marcar(e.nossa, p)} />} />)}</ul></>)}
        </article>); })}</div>}
      <p className="v3-ac-pe"><b>{dia === hoje ? 'Hoje' : 'No dia'}</b><span data-tom={Rd.semRoteiro ? 'alerta' : undefined}>{C.pl(Rd.semRoteiro, 'peça sem roteiro', 'peças sem roteiro')}</span><span>{C.pl(Rd.gravadas, 'gravada', 'gravadas')}</span></p>
    </section>
  );
}

// "Precisa de você" (§4): três abas e a fila de clientes esperando captação.
function PainelDePendencias({ P, D, hoje, aba, aoAba, busca, aoBusca, verParadas, aoParadas, aoFechar, aoEvento, aoCadastrar, aoPedir, aoMarcar }: { P: C.Pend; D: C.Dados; hoje: string; aba: C.AbaDoPainel; aoAba: (a: C.AbaDoPainel) => void; busca: string; aoBusca: (b: string) => void; verParadas: boolean; aoParadas: (v: boolean) => void; aoFechar: () => void; aoEvento: (id: string) => void; aoCadastrar: (cliente?: string) => void; aoPedir: Pedir; aoMarcar: (cliente: string | number) => void }) {
  const n = C.contagemDoPainel(P), [, , frase, vazio] = C.ABAS_DO_PAINEL.find((a) => a[0] === aba)!, eventos = aba === 'fechar' ? P.fechar : aba === 'pecas' ? C.semPecas(P) : [];
  const limpo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), F = C.fila(D, hoje), filaVista = busca.trim() ? F.filter((g) => limpo(g.cliente.nome).includes(limpo(busca.trim()))) : F;
  const paradas = D.pecas.filter((p) => C.parada(p, hoje)).length;
  return (
    <section className="v3-folha v3-ac-painel">
      <div className="v3-fl-cab"><h2>Precisa de você</h2><button type="button" className="v3-janela-x" aria-label="Fechar o painel" onClick={aoFechar}>×</button></div>
      <div className="v3-rd-abas" role="tablist" aria-label="Pendências">{C.ABAS_DO_PAINEL.map(([id, nome]) => <button key={id} type="button" role="tab" className="v3-ficha" aria-selected={aba === id} onClick={() => aoAba(id)}>{nome} <b className="v3-num">{n[id]}</b></button>)}</div>
      <p className="v3-ac-nota">{frase}</p>
      <div className="v3-ac-rola">
        {aba === 'roteiro' ? (!P.roteiro.length ? <p className="v3-cq-estado">{vazio}</p> : <><ul>{P.roteiro.map(({ p, e }) => <LinhaDaPeca key={p.id} p={{ ...p, status: e ? `grava ${C.quando(e.dia, hoje).toLowerCase()}` : p.status }} hoje={hoje} />)}</ul><p className="v3-ac-nota">Clique no nome da peça para escrever o roteiro no briefing.</p></>)
          : !eventos.length ? <p className="v3-cq-estado">{vazio}</p> : <ul>{eventos.map((e) => { const botao = C.botaoDaPendencia(e, aba, D, hoje); return (
            <li key={e.id} className="v3-ac-pend"><button type="button" className="v3-rd-nome" onClick={() => aoEvento(e.id)}><b>{e.cliente || e.titulo}</b><small>{[C.quando(e.dia, hoje), e.inicio, e.titulo].filter(Boolean).join(' · ')}</small></button>
              <button type="button" className="v3-ficha" onClick={() => (botao === 'Ver' ? aoEvento(e.id) : botao === 'Cadastrar' ? aoCadastrar(e.cliente) : aoPedir(botao === 'Fechar' ? 'fechar' : 'escolher', e))}>{botao}</button></li>); })}</ul>}
        <header className="v3-ac-sub"><b>Esperando captação</b><small>{C.pl(F.length, 'cliente', 'clientes')}</small></header>
        <input type="search" className="v3-ac-busca" placeholder="Buscar cliente" aria-label="Buscar cliente" value={busca} onChange={(e) => aoBusca(e.target.value)} />
        {!F.length ? <div className="v3-vazio"><b>Nenhuma peça esperando captação</b><span>Peças em “Agendar Captação” aparecem aqui, por cliente.</span></div> : !filaVista.length ? <div className="v3-vazio"><b>Nenhum cliente com esse nome</b><span>Confira a busca.</span></div>
          : filaVista.map((g) => <details key={String(g.cliente.id)} className="v3-ac-cli"><summary><b>{g.cliente.nome}</b><small>{C.linhaDaFila(g, hoje).join(' · ')}</small></summary><ul>{g.pecas.map((p) => <LinhaDaPeca key={p.id} p={p} hoje={hoje} />)}</ul>
            <button type="button" className="v3-ficha" aria-label={`Marcar captação de ${g.cliente.nome}`} onClick={() => aoMarcar(g.cliente.id)}>Marcar</button></details>)}
        {(paradas > 0 || verParadas) && <p className="v3-ac-nota">{verParadas ? 'Peças paradas há mais de 30 dias aparecendo.' : `${C.pl(paradas, 'peça parada', 'peças paradas')} há mais de 30 dias em “Agendar Captação” ${paradas === 1 ? 'escondida' : 'escondidas'}.`} <button type="button" className="v3-dm-link" onClick={() => aoParadas(!verParadas)}>{verParadas ? 'Esconder de novo' : 'Ver paradas'}</button></p>}
      </div>
    </section>
  );
}

// O cartão do evento (§5): o que é, o estado, as peças e o que dá para fazer com um clique.
function Cartao({ e, D, hoje, clientes, aoFechar, aoGravar, aoCadastrar, aoPedir }: { e: C.Evento; D: C.Dados; hoje: string; clientes: { id: string | number; nome: string }[]; aoFechar: () => void; aoGravar: () => void; aoCadastrar: (cliente?: string) => void; aoPedir: Pedir }) {
  const t = C.partesDoTitulo(e), k = e.nossa, fechada = C.fechada(e), acao = C.acaoDaVez(e, hoje), esperando = !k && e.cliente_id ? C.pendentesDo(D, hoje, e.cliente_id, e) : [];
  const [cliente, setCliente] = useState(''), [trocando, setTrocando] = useState(false), [link, setLink] = useState(''), [indo, setIndo] = useState(false);
  const fazer = async (corpo: Record<string, unknown>, certo: string | ((r: Awaited<ReturnType<typeof gravar>>) => string), fecha = false) => {
    if (indo) return; setIndo(true);
    try { const r = await gravar(corpo); avisar(r.avisos?.[0] || (typeof certo === 'function' ? certo(r) : certo), { ms: 5000 }); aoGravar(); void atualizarPecas(); if (fecha) aoFechar(); } catch (x) { avisar(mensagemDe(x), { tipo: 'erro', ms: 6000 }); } finally { setIndo(false); }
  };
  const vincular = (id: string | number | '') => void fazer(C.CORPO.vincular(e, id), (r) => (id === '' ? 'Vínculo tirado; o cliente volta a sair do título.' : `Vinculado a ${r.cliente?.nome || clientes.find((c) => String(c.id) === String(id))?.nome || 'cliente'}.`)).then(() => setTrocando(false));
  const ligar = (ev: FormEvent) => { ev.preventDefault(); if (!C.linkDoDocs(link)) { avisar('Cole o link do Google Docs do roteiro.', { tipo: 'info' }); return; } if (k) void fazer(C.CORPO.roteiro(k, link.trim()), 'Roteiro ligado às peças da captação.').then(() => setLink('')); };
  const apagar = async () => { const p = C.perguntaDeApagar(e); if ((await perguntar({ titulo: p.titulo, texto: p.texto, confirmar: 'Apagar', perigo: true })) !== null) void fazer(C.CORPO.apagar(e), 'Tirado da agenda.', true); };
  const soltar = async () => { if (k && (await perguntar({ titulo: C.PERGUNTA_DE_SOLTAR.titulo, texto: C.PERGUNTA_DE_SOLTAR.texto, confirmar: 'Soltar as peças' })) !== null) void fazer(C.CORPO.soltar(k), 'Peças soltas da captação.'); };
  const docs = k ? [...new Map(k.pecas.filter((p) => p.roteiro_doc?.link).map((p) => [p.roteiro_doc!.link!, p.roteiro_doc!])).values()] : [];
  const seletor = (botao: string) => (<span className="v3-ac-vinc"><select value={cliente} aria-label="Escolha o cliente" onChange={(x) => setCliente(x.target.value)}><option value="">Escolha o cliente</option>{clientes.map((c) => <option key={String(c.id)} value={String(c.id)}>{c.nome}</option>)}</select><button type="button" className="v3-ficha" disabled={!cliente || indo} onClick={() => vincular(cliente)}>{botao}</button></span>);
  return (
    <Janela titulo={t.nome} sub={[t.nome !== e.titulo ? e.titulo : '', C.linhaDoCartao(e, hoje)].filter(Boolean).join(' · ')} largura={520} aoFechar={aoFechar}
      pe={<>{!fechada && <button type="button" className="v3-ficha" onClick={() => aoPedir('reagendar', e)}>Reagendar</button>}{!fechada && e.tipo === 'captacao' && <button type="button" className="v3-ficha" onClick={() => aoPedir('naoGravou', e)}>Não gravou</button>}
        {!fechada && <button type="button" className="v3-ficha" data-tom="perigo" disabled={indo} onClick={() => void apagar()}>Apagar</button>}{C.podeSoltar(e) && <button type="button" className="v3-ficha" disabled={indo} onClick={() => void soltar()}>Soltar as peças</button>}
        {e.link && <a className="v3-dm-link" href={e.link} target="_blank" rel="noopener noreferrer">Abrir no Google Agenda</a>}</>}>
      <div className="v3-ac-cartao">
        {e.tipo !== 'captacao' ? <p><b>{C.TIPOS[e.tipo]}</b>{e.cliente ? ` · ${e.cliente}` : ''}</p> : (<p className="v3-ac-estado">{k && !fechada && <b>{C.resumoDasPecas(k)}</b>}{e.estado && <em data-tom={e.estado.tom}>{e.estado.texto}</em>}</p>)}
        {acao && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => (acao.tipo === 'cadastrar' ? aoCadastrar(e.cliente) : aoPedir(acao.tipo, e))}>{acao.texto}</button>}

        {!k && (!e.cliente_id ? (<><p className="v3-ac-nota">De qual cliente é este evento? O painel guarda o vínculo; o evento no Google não muda.</p>{seletor('Vincular')}</>)
          : trocando ? seletor('Trocar') : <p className="v3-ac-nota"><button type="button" className="v3-dm-link" title={e.cliente_manual ? 'Cliente escolhido à mão; trocar por outro' : 'Não é este cliente? Escolha o certo'} onClick={() => setTrocando(true)}>Trocar cliente</button>
            {e.cliente_manual && <> · Cliente escolhido à mão. <button type="button" className="v3-dm-link" disabled={indo} onClick={() => vincular('')}>Voltar a ler pelo título</button></>}</p>)}

        {esperando.length > 0 && <><ul>{esperando.slice(0, 5).map((p) => <LinhaDaPeca key={p.id} p={p} hoje={hoje} />)}</ul>{esperando.length > 5 && <p className="v3-ac-nota">e mais {C.pl(esperando.length - 5, 'peça', 'peças')} no “Escolher o que vai ser gravado”</p>}</>}

        {k && !fechada && (<>
          {k.aviso && <p className="v3-ac-aviso" role="status">{k.aviso} <button type="button" className="v3-dm-link" disabled={indo} onClick={() => void fazer(C.CORPO.agenda(k), 'Captação no Google Agenda.')}>Tentar de novo</button></p>}
          <ul>{k.pecas.map((p) => <LinhaDaPeca key={p.id} p={p} hoje={hoje} extra={<input type="checkbox" checked={Boolean(p.gravado)} disabled={indo} title="Gravado" aria-label={`${p.titulo}: gravado`} onChange={() => void fazer(C.CORPO.gravado(k, p, Boolean(p.gravado)), p.gravado ? 'Peça desmarcada.' : '✓ Peça marcada como gravada.')} />} />)}</ul>
          {k.observacao && <p className="v3-ac-nota">{k.observacao}</p>}
        </>)}
        {k && fechada && (<>
          <p><b>{C.fechadaPor(k)}</b></p>
          {k.drive_link ? <a className="v3-botao" href={k.drive_link} target="_blank" rel="noopener noreferrer">Material bruto no Drive</a> : <p className="v3-ac-aviso">Fechada sem a pasta do Drive: cole o link do material em cada peça.</p>}
          {k.observacao_final && <p className="v3-ac-nota">{k.observacao_final}</p>}
          <header className="v3-ac-sub"><b>O que esta gravação gerou</b><small>{C.pl(k.pecas.length, 'peça', 'peças')}</small></header>
          <ul>{k.pecas.map((p) => <LinhaDaPeca key={p.id} p={p} hoje={hoje} />)}</ul>
        </>)}
        {k && k.pecas.length > 0 && (docs.length ? <p className="v3-ac-nota">Roteiro: {docs.map((d, i) => <a key={d.link} href={d.link} target="_blank" rel="noopener noreferrer">{i ? ', ' : ''}{d.titulo || 'no Docs'}</a>)}</p>
          : !fechada && <form className="v3-ac-vinc" onSubmit={ligar}><input type="url" placeholder="Link do roteiro no Google Docs" aria-label="Link do roteiro no Google Docs" value={link} onChange={(x) => setLink(x.target.value)} /><button type="submit" className="v3-ficha" disabled={indo}>Ligar roteiro</button></form>)}
      </div>
    </Janela>
  );
}
