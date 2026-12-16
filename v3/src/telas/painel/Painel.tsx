// PAINEL DE TRABALHO (Produção), vista Semana: a régua da semana, o dia em fases ou a grade dos sete dias, as abas
// Redes · Demandas · Pendências, os filtros do painel, a coluna de consulta (o que trava hoje, carga de hoje, onde a
// semana trava) e o "De olho". Inventário v3/inventario/painel-de-trabalho.md §1.1 a §1.5, §1.10, §2.1 e §5.1.
// As vistas Mês, Feed, Grupos e Equipe ainda abrem no sistema atual.
import { avisarTela } from '../../casca/passeioEstado';
import { roteiroDaProducao } from '../../regras/passeio.ts';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirCadastro } from '../../casca/criarEstado';
import { mudarData } from '../../dados/acoes';
import { ErroApi, pedir, useConsulta } from '../../dados/api';
import { useClientes } from '../../dados/clientes';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { cascata, chega, mola } from '../../motor/movimento';
import { Logo } from '../../pecas/Logo';
import { Popover } from '../../pecas/Popover';
import { BrutoDaLinha } from '../../pecas/BrutoDaLinha';
import { useColunaDeArquivo } from '../../pecas/useColunaDeArquivo';
import { ROTULO_CARTEIRA, criarCarteira, naCarteira, statusDoFiltro, type Carteira } from '../../regras/demandas.ts';
import type { Peca } from '../../regras/fila.ts';
import { somarDias } from '../../regras/fila.ts';
import * as R from '../../regras/painel.ts';
import { CHAVE_DA_VISTA, CHAVE_DO_MES } from '../../regras/grupos.ts';
import { Grupos } from './Grupos';
import { Mes } from './Mes';
import { Equipe } from './Equipe';
import { Feed } from './Feed';
import { Fila } from './Fila';
import { BlocoDosModos, Fechamento } from './Modos';
import { Mesa, Reuniao } from './Mesa';
import * as MS from '../../regras/mesa.ts';
import * as FI from '../../regras/filaDoPainel.ts';
import { comRisco } from '../../regras/risco.ts';
import { ORDEM_DOS_GRUPOS } from '../../regras/grupos.ts';
import { marcarIntervalo } from '../../regras/demandas.ts';
import { Lote } from '../demandas/Lote';
import { CaptacaoDaLinha, DataDaLinha, DonoDaLinha, StatusDaLinha, useFluxos } from '../hoje/Controles';
import { abrirPeca } from '../peca/aberta';
import '../telas.css';
import '../demandas/demandas.css';
import './painel.css';

const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const iniciais = (nome: string) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
const TIPO = 'application/x-vybe-peca';
const VISTAS = [['semana', 'Semana', 'Agenda da equipe, dia a dia'], ['mes', 'Mês', 'Calendário do mês por cliente'], ['feed', 'Feed', 'A grade do Instagram de cada cliente'], ['grupos', 'Grupos', 'Conteúdos divididos pelos grupos do quadro'], ['equipe', 'Equipe', 'Carga de cada pessoa e distribuição por formato']] as const;

function Menu({ nome, largura = 260, aceso, rotulo, children }: { nome: ReactNode; largura?: number; aceso?: boolean; rotulo: string; children: (fechar: () => void) => ReactNode }) {
  const botao = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);
  return (<>
    <button ref={botao} type="button" className="v3-ficha" data-tem={aceso ? '' : undefined} aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>{nome}</button>
    <AnimatePresence>{aberto && botao.current && <Popover ancora={botao.current} aoFechar={fechar} rotulo={rotulo} largura={largura}>{children(fechar)}</Popover>}</AnimatePresence>
  </>);
}

export default function Painel() {
  const { pecas, pessoas, statusDe, quadroDe, captacaoDe, opcoesDe, pronto, erro, recarregar } = usePecas();
  const hoje = useHoje(), clientes = useClientes(), fluxos = useFluxos();
  const carteiraDe = useMemo(() => criarCarteira(clientes as { nome: string; responsavel?: string }[]), [clientes]);
  // A hora de publicação fica fora da peça (peca_complemento): lida uma vez; sem a rota, nada aparece.
  const consultaHoras = useConsulta<{ horas?: Record<string, string> }>('/api/painel?area=peca_complemento', { validade: 5 * 60_000 });
  const horas = useMemo(() => consultaHoras.dados?.horas || {}, [consultaHoras.dados]);

  // A vista: Semana, Mês ou Grupos (Mês e Grupos reabrem na próxima visita, como no sistema atual).
  type Vista = 'semana' | 'mes' | 'feed' | 'grupos' | 'equipe';
  const [vista, setVista] = useState<Vista>(() => { try { return localStorage.getItem(CHAVE_DO_MES) === '1' ? 'mes' : localStorage.getItem('vybe_feed_aberto') === '1' ? 'feed' : localStorage.getItem(CHAVE_DA_VISTA) === '1' ? 'grupos' : 'semana'; } catch { return 'semana'; } });
  useEffect(() => { avisarTela(roteiroDaProducao(vista)); return () => avisarTela(''); }, [vista]);
  const trocarVista = (v: Vista) => { setVista(v); try { localStorage.setItem(CHAVE_DA_VISTA, v === 'grupos' ? '1' : '0'); localStorage.setItem(CHAVE_DO_MES, v === 'mes' ? '1' : '0'); localStorage.setItem('vybe_feed_aberto', v === 'feed' ? '1' : '0'); } catch { /* vale só nesta abertura */ } };
  const [linhaDosGrupos, setLinhaDosGrupos] = useState(''), [linhaDoMes, setLinhaDoMes] = useState(''), [linhaDaEquipe, setLinhaDaEquipe] = useState(''), [linhaDoFeed, setLinhaDoFeed] = useState('');
  const [f, setF] = useState<R.Filtros>(R.FILTROS_PADRAO);
  const [ref, setRef] = useState(hoje);            // um dia da semana à vista
  const [dia, setDia] = useState(hoje);            // o dia escolhido na régua
  const [aba, setAba] = useState<R.Aba>('social');
  const [desenho, setDesenho] = useState<R.Desenho>(() => { try { return R.lerDesenho(localStorage.getItem(R.CHAVE_DO_LAYOUT)); } catch { return 'dia'; } });
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const [inteiros, setInteiros] = useState<Set<string>>(new Set());
  const [sobre, setSobre] = useState('');
  // A janela da fila (Requer ação ou Vence hoje) e a seleção da Semana, com a mesma barra de lote do resto do painel.
  const [fila, setFila] = useState<FI.Aba | null>(null), [fechamentoAberto, setFechamentoAberto] = useState(false), [mesaAberta, setMesaAberta] = useState(false), [reuniaoAberta, setReuniaoAberta] = useState(false);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const ultimaMarcada = useRef(''), ordemVisivel = useRef<string[]>([]);
  // "Por cliente" e "Crítico primeiro" ficam só na memória, como no sistema atual.
  const [porCliente, setPorCliente] = useState(false), [critico, setCritico] = useState(false);
  const trocarDesenho = (d: R.Desenho) => { setPorCliente(false); setDesenho(d); try { localStorage.setItem(R.CHAVE_DO_LAYOUT, R.guardarDesenho(d)); } catch { /* vale só nesta abertura */ } };

  const dias = useMemo(() => R.semanaDe(ref), [ref]);
  const escolhido = R.diaEscolhido(dia, dias, hoje);
  const naCart = useMemo(() => pecas.filter((d) => naCarteira(d, f.carteira, carteiraDe)), [pecas, f.carteira, carteiraDe]);
  const daSemana = useMemo(() => R.itensDaSemana(pecas, dias, f, carteiraDe), [pecas, dias, f, carteiraDe]);
  const filtrados = useMemo(() => R.filtrarDoDia(daSemana, f), [daSemana, f]);
  const regua = useMemo(() => R.regua(daSemana, dias, f.modo, hoje), [daSemana, dias, f.modo, hoje]);
  const doDia = (iso: string) => filtrados.filter((d) => R.dataDoCartao(d, f.modo) === iso);
  const pendencias = (iso: string) => R.pendenciasDoDia(pecas, iso, f, carteiraDe);
  // Os números das abas são do que está à vista: o dia escolhido em "Por dia", a semana inteira na grade (pv2Totais).
  const aVistaDias = desenho === 'dia' ? [escolhido] : dias, naVista = filtrados.filter((d) => aVistaDias.includes(R.dataDoCartao(d, f.modo)));
  const totais = { social: naVista.filter((d) => !R.ehSolicitacao(d)).length, demandas: naVista.filter(R.ehSolicitacao).length, pendencias: pendencias(aVistaDias[aVistaDias.length - 1]).length };
  const laranja = R.laranja(naCart, daSemana, hoje, f.modo), carga = R.cargaDeHoje(naCart, pessoas, hoje, f.modo), trava = R.ondeTrava(daSemana);
  const nSemDono = R.semDonoNaSemana(daSemana), poucosPosts = R.clientesComPoucosPosts(daSemana);
  const cartoes = useMemo(() => (porCliente ? R.porCliente(daSemana, f, dias, critico) : []), [porCliente, daSemana, f, dias, critico]);
  // O risco de cada peça entra em "Requer ação" (o mesmo cálculo da Agência).
  const comRiscoDeTodas = useMemo(() => comRisco(pecas, hoje) as FI.ComRisco[], [pecas, hoje]);
  const comRiscoDeCadaUma = useMemo(() => comRiscoDeTodas.filter((d) => d.origem === 'conteudo'), [comRiscoDeTodas]);
  // A Mesa de comando e o Modo Reunião: o mesmo recorte (mês de hoje e vencidas recentes, carteira e pessoas).
  const nomeDaPessoa = useCallback((id: string) => pessoas.find((p) => p.id === id)?.nome || '', [pessoas]);
  const escopoDaMesa = useMemo(() => MS.escopo(comRiscoDeCadaUma, f, carteiraDe, hoje), [comRiscoDeCadaUma, f, carteiraDe, hoje]);
  const mesa = useMemo(() => MS.mesa(escopoDaMesa, nomeDaPessoa), [escopoDaMesa, nomeDaPessoa]);
  const contextoDaMesa = MS.contexto(f, pessoas, ROTULO_CARTEIRA[f.carteira]);
  const capacidadeDaEquipe = useMemo(() => (mesaAberta ? MS.capacidadeDaEquipe(comRiscoDeTodas, pessoas, f.pessoas) : []), [mesaAberta, comRiscoDeTodas, pessoas, f.pessoas]);
  const reuniao = useMemo(() => (reuniaoAberta ? MS.reuniao(escopoDaMesa, comRiscoDeTodas, pessoas, hoje, nomeDaPessoa) : null), [reuniaoAberta, escopoDaMesa, comRiscoDeTodas, pessoas, hoje, nomeDaPessoa]);
  const acao = useMemo(() => FI.requerAcao(comRiscoDeCadaUma, dias, f, carteiraDe), [comRiscoDeCadaUma, dias, f, carteiraDe]);
  const vencidas = useMemo(() => FI.venceHoje(comRiscoDeCadaUma, f, carteiraDe, hoje), [comRiscoDeCadaUma, f, carteiraDe, hoje]);
  const selecionadas = useMemo(() => pecas.filter((d) => marcadas.includes(d.id)), [pecas, marcadas]);
  const cargaDaSemana = useMemo(() => FI.cargaDaSemana(acao, pessoas), [acao, pessoas]);
  const fechamento = useMemo(() => (fechamentoAberto ? FI.fechamentoDoDia(comRiscoDeCadaUma, f, carteiraDe, hoje) : null), [fechamentoAberto, comRiscoDeCadaUma, f, carteiraDe, hoje]);
  useEffect(() => {
    if (!marcadas.length || fila) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.v3-popover, .v3-janela-fundo, .v3-gv-fundo')) setMarcadas([]); };
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla);
  }, [marcadas.length, fila]);
  const marcar = (id: string, ligar: boolean, comShift: boolean) => {
    const antes = ultimaMarcada.current; ultimaMarcada.current = id;
    setMarcadas((m) => (comShift && antes ? marcarIntervalo(ordemVisivel.current, m, antes, id, ligar) : ligar ? [...new Set([...m, id])] : m.filter((x) => x !== id)));
  };
  ordemVisivel.current = [];
  // O olhinho e a coluna Arquivo: do dia aberto, ou das peças "Por cliente". A grade não tem a coluna (só o "Ver a arte").
  const comArquivo = vista !== 'semana' ? [] : porCliente ? cartoes.flatMap((c) => c.itens) : desenho === 'dia' ? R.listaDaAba(doDia(escolhido), aba === 'pendencias' ? pendencias(escolhido) : [], aba) : [];
  const arquivo = useColunaDeArquivo(comArquivo, { ordem: () => (porCliente ? comArquivo.map((d) => d.id) : [...ordemVisivel.current]) });
  const catalogo = (d: Peca) => statusDe[d.origem], fluxo = (d: Peca) => fluxos.dados?.fluxo?.boards?.[quadroDe[d.origem]];
  const irParaHoje = () => { setRef(hoje); setDia(hoje); };

  // Arrastar o cartão para outro dia (uma coluna da grade ou um dia da régua) grava a data do modo ativo.
  const pegar = (e: DragEvent, id: string) => { e.dataTransfer.setData(TIPO, id); e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; };
  const soltar = async (e: DragEvent, destino: string) => {
    e.preventDefault(); setSobre('');
    const id = e.dataTransfer.getData(TIPO) || e.dataTransfer.getData('text/plain'), d = pecas.find((x) => x.id === id);
    if (!d || R.dataDoCartao(d, f.modo) === destino) return;
    const falha = await mudarData(d, f.modo === 'prazo' ? 'prazo' : 'veiculacao', destino);
    if (falha) avisar(`Não foi possível mover a data: ${falha}`, { tipo: 'erro' });
  };
  const alvo = (iso: string) => ({ 'data-sobre': sobre === iso ? '' : undefined, onDragOver: (e: DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (sobre !== iso) setSobre(iso); }, onDragLeave: () => setSobre((v) => (v === iso ? '' : v)), onDrop: (e: DragEvent) => void soltar(e, iso) });

  const gravarHora = async (d: Peca, hora: string) => {
    if ((horas[d.id] || '') === hora) return;
    try { await pedir('/api/painel?area=peca_complemento', { method: 'POST', body: JSON.stringify(R.corpoDaHora(d.id, hora)) }); avisar(R.avisoDaHora(hora)); consultaHoras.recarregar(); }
    catch (e) { avisar(e instanceof ErroApi ? e.message : 'Não foi possível gravar a hora.', { tipo: 'erro' }); }
  };

  const cartao = (d: Peca, iso: string, compacto: boolean) => {
    ordemVisivel.current.push(d.id);
    const aberto = abertos.has(d.id), feita = R.concluida(d), etapa = R.etapaDaVez(d), nomes = R.nomesDasEtapas(d), q = R.quando(d, R.dataDoCartao(d, f.modo) || iso, hoje), hora = horas[d.id];
    return (
      <li key={d.id} className="v3-tf-linha v3-pn-cartao" data-marcada={marcadas.includes(d.id) ? '' : undefined} data-aberta={aberto ? '' : undefined} data-feita={feita ? '' : undefined} draggable onDragStart={(e) => pegar(e, d.id)}>
        <div className="v3-pn-lin" data-compacto={compacto ? '' : undefined}>
          <input type="checkbox" className="v3-pn-marcar" checked={marcadas.includes(d.id)} aria-label={`Marcar ${d.nome} para ação em lote`} title="Marcar para ação em lote (Shift marca o trecho)" onChange={() => undefined} onClick={(e) => marcar(d.id, !marcadas.includes(d.id), e.shiftKey)} />
          <span className="v3-pn-hora" title={hora ? 'Hora de publicação' : undefined}>{hora ? R.horaCurta(hora) : ''}</span>
          <span title={d.clientes.join(', ') || 'Sem cliente'}><Logo nome={d.clientes[0] || '?'} /></span>
          <button type="button" className="v3-pn-nome" aria-expanded={aberto} title={`${R.titulo(d)} · abrir no lugar. Arraste para mudar a data`} onClick={() => setAbertos((s) => { const x = new Set(s); if (x.has(d.id)) x.delete(d.id); else x.add(d.id); return x; })}>
            <b>{R.clienteDoCartao(d)}</b><span>{R.titulo(d)}</span>
          </button>
          <span className="v3-fl-trilha" role="img" aria-label={R.rotuloDaEtapa(d)} title={R.rotuloDaEtapa(d)}>{nomes.map((e, k) => <i key={e} data-ok={k < etapa ? '' : undefined} data-vez={k === etapa ? '' : undefined} />)}</span>
          {!compacto && <BrutoDaLinha d={d} />}
          {!compacto && arquivo.celula(d)}
          <StatusDaLinha d={d} catalogo={catalogo(d)} fluxo={fluxo(d)} />
          {compacto ? <span className="v3-pn-quando v3-tf-datas" title={q.dica}>{q.texto && <DataDaLinha d={d} campo={q.texto.startsWith('prazo') ? 'prazo' : 'veiculacao'} hoje={hoje} />}</span>
            : <span className="v3-pn-quando v3-tf-datas" title={q.dica}><DataDaLinha d={d} campo="prazo" hoje={hoje} /><DataDaLinha d={d} campo="veiculacao" hoje={hoje} /></span>}
          <DonoDaLinha d={d} pessoas={pessoas} />
        </div>
        <AnimatePresence initial={false}>
          {aberto && (
            <motion.div key="mais" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={mola.assentar} style={{ overflow: 'hidden' }}>
              <div className="v3-pn-mais">
                <ol className="v3-etapas" title="Pelo status da peça">{nomes.map((e, k) => <li key={e} data-feita={k < etapa ? '' : undefined} data-agora={k === etapa ? '' : undefined} aria-current={k === etapa ? 'step' : undefined}>{e}</li>)}</ol>
                <p>{R.datasDoCartao(d)}</p>{d.captacao && <span><CaptacaoDaLinha d={d} /></span>}
                <span className="v3-tf-mais-acoes">
                  {R.aceitaHora(d) && <label className="v3-pn-publica">Publica às<input type="time" step={900} defaultValue={hora || ''} key={hora || ''} aria-label="Hora de publicação (opcional)" onBlur={(e) => void gravarHora(d, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>}
                  <button type="button" className="v3-ficha" onClick={() => arquivo.ver(d.id)}>Ver a arte</button>
                  <button type="button" className="v3-ficha" aria-pressed="true" onClick={() => abrirPeca(d.id)}>{R.ehSolicitacao(d) ? 'Abrir a solicitação' : 'Abrir a peça'}</button>
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </li>
    );
  };
  // As linhas com o rótulo da fase antes da primeira de cada uma; a contagem é a do dia inteiro.
  const porFase = (aVista: Peca[], todas: Peca[], iso: string, compacto: boolean) => {
    const conta = R.contarFases(todas); let atual = -1;
    return aVista.map((d) => { const fase = R.faseDaPeca(d), rotulo = fase === atual ? null : <li key={`f${fase}`} className="v3-pn-fase" data-fase={fase} role="heading" aria-level={4}><span>{R.FASES[fase]}</span><b className="v3-num">{conta[fase]}</b></li>; atual = fase; return [rotulo, cartao(d, iso, compacto)]; });
  };
  const coluna = (iso: string, um: boolean) => {
    const lista = R.listaDaAba(doDia(iso), aba === 'pendencias' ? pendencias(iso) : [], aba), ordenada = R.ordenarPorFase(lista, hoje, horas);
    const abertas = ordenada.filter((d) => !R.concluida(d)), feitas = ordenada.filter(R.concluida), inteiro = um || inteiros.has(iso);
    const aVista = inteiro ? ordenada : abertas.slice(0, R.POR_DIA), pe = um ? null : R.peDoDia(abertas.length, feitas.length, inteiros.has(iso), iso);
    return (
      <section key={iso} className="v3-pn-dia" data-hoje={iso === hoje ? '' : undefined} aria-label={R.cabecaDoDia(iso, hoje)} {...(um ? {} : alvo(iso))}>
        {!um && <header><b>{R.cabecaDoDia(iso, hoje)}</b><span className="v3-num">{feitas.length} de {lista.length}</span></header>}
        {!lista.length ? <p className="v3-pn-vazio">{R.VAZIO_DA_ABA[aba]}</p> : !abertas.length && !inteiro ? <p className="v3-pn-vazio">Tudo concluído.</p> : <ul>{porFase(aVista, ordenada, iso, !um)}</ul>}
        {pe && <button type="button" className="v3-dm-link v3-pn-pe-dia" aria-label={pe.rotulo} title={pe.dica || undefined} onClick={() => setInteiros((s) => { const x = new Set(s); if (x.has(iso)) x.delete(iso); else x.add(iso); return x; })}>{pe.texto}</button>}
      </section>
    );
  };

  const r0 = regua.find((x) => x.dia === escolhido);
  return (
    <motion.section className="v3-pn" data-desenho={porCliente ? 'cliente' : desenho} data-vista={vista} variants={cascata(0.05, 0.02)} initial="fora" animate="dentro">
      <motion.header className="v3-hoje-topo v3-pn-topo" variants={chega}>
        <div>
          <h1>Produção</h1>
          <small>{vista === 'grupos' ? `${R.dataDeHoje(hoje)} · ${linhaDosGrupos}` : vista === 'mes' ? linhaDoMes : vista === 'equipe' ? linhaDaEquipe : vista === 'feed' ? linhaDoFeed : R.linhaDoDia(hoje, dias, laranja.feitas, laranja.total)}</small>
        </div>
        <div className="v3-hoje-topo-lado">
          <div className="v3-seg" role="radiogroup" aria-label="Vista">
            {VISTAS.map(([id, nome, dica]) => <button key={id} type="button" role="radio" aria-checked={vista === id} aria-selected={vista === id} title={dica} onClick={() => trocarVista(id)}>{vista === id && <motion.span layoutId="pn-vista" className="v3-seg-marca" transition={mola.deslizar} />}<span>{nome}</span></button>)}
          </div>
          <button type="button" className="v3-dm-icone" aria-label="Buscar peça ou cliente" title="Buscar peça ou cliente" onClick={() => dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg></button>
          <motion.button type="button" className="v3-botao" data-tipo="acao" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => abrirCadastro({ board: 'producao' })}>+ Novo conteúdo</motion.button>
        </div>
      </motion.header>

      {erro && <div className="v3-falha" role="alert">{pronto ? `Não deu para atualizar: ${erro.message} Mostrando a última leitura.` : `Não foi possível ler a produção: ${erro.message}`}<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>}

      {vista === 'feed' ? <Feed aoLinha={setLinhaDoFeed} /> : vista === 'grupos' ? <Grupos aoLinha={setLinhaDosGrupos} /> : vista === 'mes' ? <Mes f={f} setF={setF} aoLinha={setLinhaDoMes} />
        : vista === 'equipe' ? <Equipe f={f} aoLinha={setLinhaDaEquipe} aoVerPessoa={(id) => { setF((x) => ({ ...x, pessoas: [id], soSemDono: false })); trocarVista('semana'); }} aoVerSemDono={() => { setF((x) => ({ ...x, soSemDono: true })); trocarDesenho('grade'); trocarVista('semana'); }} /> : (<>
      <motion.section className="v3-folha v3-pn-folha" variants={chega} aria-label="Semana">
        <nav className="v3-pn-regua" aria-label="Dias da semana">
          <button type="button" className="v3-ficha" aria-label="Semana anterior" onClick={() => setRef(somarDias(dias[0], -7))}>‹</button>
          {regua.map((c) => (
            <button key={c.dia} type="button" className="v3-pn-regua-dia" aria-pressed={c.dia === escolhido} data-hoje={c.dia === hoje ? '' : undefined} title={c.dica} {...alvo(c.dia)}
              onClick={() => { setDia(c.dia); if (desenho === 'grade' || porCliente) trocarDesenho('dia'); }}>
              <span>{R.diaCurto(c.dia)} <b>{Number(c.dia.slice(8))}</b>{c.dia === hoje && <small>hoje</small>}</span>
              <em className="v3-num">{c.prontas} / {c.total}</em>
              <i aria-hidden="true" style={{ ['--v' as string]: c.total ? `${(c.finalizadas / c.total) * 100}%` : '0%', ['--c' as string]: c.total ? `${(c.aPostar / c.total) * 100}%` : '0%' }} />
            </button>))}
          <button type="button" className="v3-ficha" aria-label="Próxima semana" onClick={() => setRef(somarDias(dias[0], 7))}>›</button>
          {!dias.includes(hoje) && <button type="button" className="v3-ficha" onClick={irParaHoje}>Hoje</button>}
        </nav>
        <div className="v3-fl-cab v3-pn-cab">
          <h2 aria-live="polite">{desenho === 'dia' && !porCliente ? R.tituloDoDia(escolhido, hoje, r0) : R.rotuloDaSemana(dias)}</h2>
          {!porCliente && (
            <div className="v3-pn-abas" role="group" aria-label="Mostrar em todos os dias">
              {R.ABAS.map(([id, nome]) => <button key={id} type="button" className="v3-ficha" aria-pressed={aba === id} onClick={() => setAba(id)}>{nome} <b className="v3-num">{totais[id]}</b></button>)}
            </div>)}
          <div className="v3-pn-abas" role="group" aria-label="Como ver a semana">
            {([['dia', 'Por dia'], ['grade', 'Grade']] as const).map(([id, nome]) => <button key={id} type="button" className="v3-ficha" aria-pressed={!porCliente && desenho === id} onClick={() => trocarDesenho(id)}>{nome}</button>)}
            <button type="button" className="v3-ficha" aria-pressed={porCliente} title="Um cartão por cliente, só com as peças de conteúdo da semana" onClick={() => setPorCliente(true)}>Por cliente</button>
            {porCliente && <button type="button" className="v3-ficha" role="switch" aria-checked={critico} aria-pressed={critico} title="Ordenar por criticidade: clientes com menos posts primeiro" onClick={() => setCritico((v) => !v)}>Crítico primeiro</button>}
          </div>
          <Menu nome={<>Filtros{R.temFiltro(f) ? ' •' : ''}</>} aceso={R.temFiltro(f)} rotulo="Filtros" largura={300}>
            {() => (<>
              <h3>Responsável geral</h3>
              <div className="v3-dm-modo">{(['all', 'vinicius', 'ewerton'] as Carteira[]).map((c) => <button key={c} type="button" className="v3-ficha" aria-pressed={f.carteira === c} onClick={() => setF((x) => ({ ...x, carteira: c }))}>{ROTULO_CARTEIRA[c]}</button>)}</div>
              <hr /><h3>Data que vale</h3>
              <div className="v3-dm-modo">{(['veiculacao', 'prazo'] as const).map((m) => <button key={m} type="button" className="v3-ficha" aria-pressed={f.modo === m} onClick={() => setF((x) => ({ ...x, modo: m }))}>{m === 'prazo' ? 'Prazo' : 'Veiculação'}</button>)}</div>
              <hr /><h3>Status</h3>
              <div className="v3-dm-modo">
                <button type="button" className="v3-ficha" aria-pressed={f.soPendentes} title="Esconde o que já está concluído" onClick={() => setF(R.alternarPendentes)}>{f.soPendentes ? 'Mostrando pendentes' : 'Só pendentes'}</button>
                {statusDoFiltro(statusDe.conteudo, []).map((s) => <button key={s.rotulo} type="button" className="v3-ficha v3-pn-status" style={cor(s.cor)} aria-pressed={f.status === s.rotulo} onClick={() => setF((x) => R.escolherStatus(x, s.rotulo))}><i aria-hidden="true" />{s.rotulo}</button>)}
              </div>
              <hr /><h3>Equipe<small>{f.pessoas.length ? `${f.pessoas.length} escolhida${f.pessoas.length > 1 ? 's' : ''}` : 'todos'}</small></h3>
              <div className="v3-dm-modo">{pessoas.map((p) => <button key={p.id} type="button" className="v3-ficha" aria-pressed={f.pessoas.includes(p.id)} title={p.nome} onClick={() => setF((x) => R.alternarPessoa(x, p.id))}>{p.nome.split(' ')[0]}</button>)}</div>
              <hr /><button type="button" className="v3-popover-item" disabled={!R.temFiltro(f)} onClick={() => setF((x) => ({ ...R.limpar(), modo: x.modo }))}>{R.temFiltro(f) ? '✕ Limpar filtros' : '✓ Sem filtros'}</button>
            </>)}
          </Menu>
        </div>
        {desenho === 'dia' && !porCliente && <div className="v3-pn-cols" aria-hidden="true"><span /><span>Publica</span><span /><span>Cliente e peça</span><span>Briefing até publicar</span><span>Bruto</span><span>Arquivo</span><span>Status</span><span>Prazo · veic.</span><span>Quem</span></div>}
        <div className="v3-pn-corpo" data-desenho={porCliente ? 'cliente' : desenho}>
          {!pronto && !erro ? <div className="v3-vazio"><b>Carregando a semana…</b></div>
            : porCliente ? (!cartoes.length ? <div className="v3-vazio"><b>Nenhum conteúdo nesta semana com esse recorte.</b></div> : cartoes.map((c) => (
              <article key={c.cliente} className="v3-pc" data-tom={c.tom || undefined} aria-label={`${c.cliente}: ${c.posts}`}>
                <header><Logo nome={c.cliente} /><b>{c.cliente}</b><span className="v3-num" data-abaixo={c.abaixo ? '' : undefined}>{c.posts}</span>{c.abaixo && <em>Abaixo do mínimo</em>}</header>
                <div className="v3-pc-barra"><i aria-hidden="true" style={{ ['--v' as string]: `${c.pct}%` }} /><small className="v3-num">{c.progresso}</small></div>
                <div className="v3-pc-semana" aria-hidden="true">{c.porDia.map((d) => <span key={d.dia} data-hoje={d.dia === hoje ? '' : undefined}><small>{R.diaCurto(d.dia)}</small>{d.itens.map((x) => <i key={x.id} style={cor(x.status_color)} title={`${x.nome} — ${x.status}`} />)}</span>)}</div>
                <ul>{c.itens.map((d) => { const l = R.linhaDoCliente(d, f.modo, hoje); return (
                  <li key={d.id} className="v3-pc-lin" data-urgente={l.urgente ? '' : undefined}>
                    <span className="v3-pc-quando">{l.quando}{l.atrasado && <em>Atrasado</em>}</span>
                    <button type="button" className="v3-pn-nome" title={`Abrir ${d.nome}`} onClick={() => abrirPeca(d.id)}><b>{R.titulo(d)}</b>{d.captacao ? <span className="v3-selo" style={cor(captacaoDe.find((o) => o.chave === d.captacao_chave)?.cor)}><i aria-hidden="true" />{d.captacao}</span> : null}</button>
                    <BrutoDaLinha d={d} />
                    {arquivo.celula(d)}
                    <StatusDaLinha d={d} catalogo={catalogo(d)} fluxo={fluxo(d)} />
                    <DonoDaLinha d={d} pessoas={pessoas} />
                  </li>); })}</ul>
              </article>)))
            : desenho === 'dia' ? coluna(escolhido, true) : dias.map((d) => coluna(d, false))}
        </div>
        {selecionadas.length > 0 && !fila
          ? <Lote quadro="conteudo" itens={selecionadas} catalogo={statusDe.conteudo} pessoas={pessoas} opcoes={opcoesDe.conteudo} grupos={ORDEM_DOS_GRUPOS} captacoes={captacaoDe} aoLimpar={() => setMarcadas([])} />
          : (
            <div className="v3-fl-pe v3-pn-olho" aria-label="De olho">
              <span>De olho</span>
              <button type="button" className="v3-ficha" aria-haspopup="dialog" title="A fila do que pede ação, com o motivo" onClick={() => setFila('acao')}><b className="v3-num">{acao.length}</b> Requer ação</button>
              <button type="button" className="v3-ficha" aria-haspopup="dialog" title="Peças com a data vencida ou de hoje" onClick={() => setFila('hoje')}><b className="v3-num">{vencidas.length}</b> Vencidas e de hoje</button>
              <button type="button" className="v3-ficha" aria-pressed={f.soSemDono} title="Só as peças abertas da semana sem responsável" onClick={() => setF((x) => ({ ...x, soSemDono: !x.soSemDono }))}><b className="v3-num">{nSemDono}</b> Sem dono na semana</button>
              <button type="button" className="v3-ficha" aria-pressed={porCliente && critico} title="Clientes com menos de 3 posts na semana, primeiro" onClick={() => { const ligar = !(porCliente && critico); setCritico(ligar); if (ligar) setPorCliente(true); }}><b className="v3-num">{poucosPosts}</b> Menos de 3 posts</button>
            </div>)}
      </motion.section>

      <motion.aside className="v3-fl-lado v3-pn-lado" variants={chega} aria-label="Consulta">
        <div className="v3-borda-luz v3-acao" aria-label="O que pede ação agora">
          <div className="v3-borda-luz-dentro v3-guia">
            <small>Heitor · o que trava hoje</small>
            <div className="v3-guia-frase">{laranja.numero != null && <b className="v3-guia-num v3-num">{laranja.numero}</b>}<b>{laranja.titulo}</b></div>
            <p className="v3-fl-apoio">{laranja.apoio}</p>
            {laranja.botoes.length > 0 && <span className="v3-fl-botoes">{laranja.botoes.map((b, i) => (
              <button key={b.id} type="button" className="v3-botao" data-tipo={i === 0 ? 'claro' : undefined} onClick={() => { if (b.id === 'distribuir') { irParaHoje(); trocarDesenho('dia'); setAba('social'); setF((x) => ({ ...x, soSemDono: true })); } else setFila(b.id === 'hoje' ? 'hoje' : 'acao'); }}>{b.texto}</button>))}</span>}
          </div>
        </div>
        <section className="v3-folha v3-dm-bloco">
          <h2>Carga de hoje<small>abertas hoje / limite do dia</small></h2>
          {carga.length ? <ul className="v3-pn-carga">{carga.map((p) => (
            <li key={p.id}><button type="button" title={`Ver só as de ${p.nome.split(' ')[0]}`} aria-pressed={f.pessoas.includes(p.id)} onClick={() => setF((x) => R.alternarPessoa(x, p.id))}><i aria-hidden="true">{iniciais(p.nome)}</i><span>{p.nome.split(' ')[0]}</span><em data-tom={p.tom || undefined} style={{ ['--v' as string]: `${Math.min(100, (p.n / R.LIMITE_DO_DIA) * 100)}%` }} /><b className="v3-num">{p.n} / {R.LIMITE_DO_DIA}</b></button></li>))}</ul>
            : <p className="v3-dm-nota">Ninguém com peça aberta hoje.</p>}
        </section>
        <section className="v3-folha v3-dm-bloco">
          <h2>Onde a semana trava<small>por etapa</small></h2>
          {trava.length ? <ul className="v3-pn-trava">{trava.map((t) => (
            <li key={t.nome}><button type="button" data-tom={t.tom} title="Abrir a fila do que pede ação" onClick={() => setFila('acao')}><b className="v3-num">{t.n}</b><span>{t.nome}</span></button></li>))}</ul>
            : <p className="v3-dm-nota">Nada travado nesta semana.</p>}
        </section>
        <BlocoDosModos carga={cargaDaSemana} pessoasNoFiltro={f.pessoas} alertas={mesa.alertas} dicaDaMesa={MS.tituloDoBotao(contextoDaMesa, mesa.alertas)} aoMesa={() => { setFila(null); setFechamentoAberto(false); setMesaAberta(true); }} aoReuniao={() => setReuniaoAberta(true)} aoFechamento={() => setFechamentoAberto(true)} aoPessoa={(id) => setF((x) => R.alternarPessoa(x, id))} />
      </motion.aside>
      </>)}
      {arquivo.janela}
      <AnimatePresence>{mesaAberta && <Mesa key="mesa" dados={mesa} capacidade={capacidadeDaEquipe} ctx={contextoDaMesa} pessoasNoFiltro={f.pessoas} aoPessoa={(id) => setF((x) => R.alternarPessoa(x, id))} aoFechar={() => setMesaAberta(false)} />}</AnimatePresence>
      <AnimatePresence>{reuniao && <Reuniao key="reuniao" dados={reuniao} ctx={contextoDaMesa} abertas={escopoDaMesa.length} aoFechar={() => setReuniaoAberta(false)} />}</AnimatePresence>
      <AnimatePresence>{fechamento && <Fechamento key="fechamento" dados={fechamento} aoFechar={() => setFechamentoAberto(false)} />}</AnimatePresence>
      <AnimatePresence>{fila && <Fila key="fila" aba={fila} aoAba={setFila} acao={acao} doDia={vencidas} dias={dias} f={f} aoFechar={() => setFila(null)} />}</AnimatePresence>
    </motion.section>
  );
}
