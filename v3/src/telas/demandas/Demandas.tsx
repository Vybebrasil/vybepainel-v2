// DEMANDAS (o quadro de solicitações), item a item de v3/inventario/demandas.md: a lista em três arrumações, as sete
// visões, os filtros à vista, o resumo que filtra, ordenar, colunas, o calendário e o lote. As regras vêm de
// regras/demandas.ts; a gaveta, o menu de status, a data e o "quem faz" são os mesmos do resto do v3.
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { abrirCadastro } from '../../casca/criarEstado';
import { useClientes } from '../../dados/clientes';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { useVerComo } from '../../dados/verComo';
import { cascata, chega, mola } from '../../motor/movimento';
import { Logo } from '../../pecas/Logo';
import { Filtro, Opcoes } from '../../pecas/Filtro';
import { useColunaDeArquivo } from '../../pecas/useColunaDeArquivo';
import type { Peca } from '../../regras/fila.ts';
import * as R from '../../regras/demandas.ts';
import { DataDaLinha, DonoDaLinha, StatusDaLinha, useFluxos } from '../hoje/Controles';
import { acharPessoa } from '../hoje/pessoaDoDia';
import { abrirPeca } from '../peca/aberta';
import { Calendario, LadoDoCalendario } from './Calendario';
import { Lote } from './Lote';
import '../telas.css';
import './demandas.css';

const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const iniciais = (nome: string) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export default function Demandas() {
  const { pecas, pessoas, statusDe, quadroDe, opcoesDe, pronto, erro, recarregar } = usePecas();
  const hoje = useHoje(), clientes = useClientes(), fluxos = useFluxos(), verComo = useVerComo();
  const { estado } = useSessao();
  const pessoa = estado.fase === 'dentro' ? estado.pessoa : null;
  const todas = useMemo(() => pecas.filter((d) => d.origem === 'solicitacao'), [pecas]);
  // "Minha fila": a pessoa da sessão; vendo como outra pessoa, a fila é a dela.
  const eu = verComo && (pessoa?.dono || pessoa?.admin) ? verComo : acharPessoa(pessoa?.nome || '', pessoas)?.id || '';
  const carteiraDe = useMemo(() => R.criarCarteira(clientes as { nome: string; responsavel?: string }[]), [clientes]);
  const ctx = useMemo(() => ({ hoje, eu, carteiraDe }), [hoje, eu, carteiraDe]);

  // Preferências: a mesma chave do sistema atual, por pessoa. Lidas ao entrar, guardadas a cada mudança.
  const chave = pessoa ? R.chaveDasPreferencias(pessoa.id) : '';
  const [prefs, setPrefs] = useState<R.Preferencias>(() => { try { return chave ? R.lerPreferencias(localStorage.getItem(chave)) : R.PREFERENCIAS_PADRAO; } catch { return R.PREFERENCIAS_PADRAO; } });
  useEffect(() => { if (!chave) return; try { localStorage.setItem(chave, R.guardarPreferencias(prefs)); } catch { /* vale só nesta abertura */ } }, [chave, prefs]);
  const f = prefs.filtros, ordem = prefs.ordem;
  const filtrarPor = useCallback((muda: (f: R.Filtros) => R.Filtros) => setPrefs((p) => ({ ...p, filtros: muda(p.filtros) })), []);

  // Só na memória, como no sistema atual: arrumação, linhas abertas, grupos inteiros, vazios à vista e a seleção.
  const [arrumacao, setArrumacao] = useState<R.Arrumacao>('urgencia');
  const [abertas, setAbertas] = useState<Set<string>>(new Set());
  const [inteiros, setInteiros] = useState<Set<string>>(new Set());
  const [verVazios, setVerVazios] = useState(false);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const ultima = useRef('');
  const [buscando, setBuscando] = useState(Boolean(f.busca && !f.cliente));
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [mes, setMes] = useState(R.mesDe(hoje));
  const [diaDoCal, setDiaDoCal] = useState(hoje);

  const naCarteira = useMemo(() => todas.filter((d) => R.naCarteira(d, f.carteira, carteiraDe)), [todas, f.carteira, carteiraDe]);
  const visiveis = useMemo(() => R.filtrar(todas, f, ctx), [todas, f, ctx]);
  const catalogo = statusDe.solicitacao, fluxo = fluxos.dados?.fluxo?.boards?.[quadroDe.solicitacao];
  const topo = R.numerosDoTopo(naCarteira, hoje, f.data), numeros = R.resumo(naCarteira, f, ctx), ativos = R.chips(f, pessoas);
  const grupos = useMemo(() => (arrumacao === 'grupos' ? R.porGrupo(visiveis, ordem, hoje, catalogo) : []), [arrumacao, visiveis, ordem, hoje, catalogo]);
  const porStatus = useMemo(() => (arrumacao === 'status' ? R.porStatus(visiveis) : []), [arrumacao, visiveis]);
  const corrida = useMemo(() => (arrumacao === 'urgencia' ? R.porUrgencia(visiveis, ordem, hoje, catalogo) : []), [arrumacao, visiveis, ordem, hoje, catalogo]);
  const comItens = grupos.filter((g) => g.itens.length), vazios = grupos.filter((g) => !g.itens.length);
  const naTela = (g: R.GrupoDaLista) => (inteiros.has(g.id) ? g.itens : g.itens.slice(0, R.POR_GRUPO));
  const ordemVisivel = useMemo(() => (arrumacao === 'grupos' ? comItens.flatMap((g) => naTela(g)) : arrumacao === 'status' ? porStatus.flatMap((g) => g.itens) : corrida).map((d) => d.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [arrumacao, grupos, porStatus, corrida, inteiros]);

  const linhasNaTela = useMemo(() => { const m = new Map(todas.map((d) => [d.id, d])); return ordemVisivel.map((id) => m.get(id)).filter(Boolean) as Peca[]; }, [todas, ordemVisivel]);
  const arquivo = useColunaDeArquivo(linhasNaTela, { ligado: !prefs.calendario });
  // A seleção vale só para o que ainda existe; Esc limpa quando nada está na frente.
  const selecionadas = useMemo(() => todas.filter((d) => marcadas.includes(d.id)), [todas, marcadas]);
  useEffect(() => {
    if (!marcadas.length) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.v3-popover, .v3-janela-fundo, .v3-gv-fundo')) setMarcadas([]); };
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla);
  }, [marcadas.length]);
  const marcar = (id: string, ligar: boolean, comShift: boolean) => {
    const antes = ultima.current; ultima.current = id;
    setMarcadas((m) => (comShift && antes ? R.marcarIntervalo(ordemVisivel, m, antes, id, ligar) : ligar ? [...new Set([...m, id])] : m.filter((x) => x !== id)));
  };
  const alternarLinha = (id: string) => setAbertas((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const linha = (d: Peca) => {
    const aberta = abertas.has(d.id), prazo = R.prazoDaLinha(d, hoje), tarefas = R.tarefasDaLinha(d), feita = R.concluida(d), etapa = R.etapaDaDemanda(d.status), marcada = marcadas.includes(d.id);
    return (
      <li key={d.id} className="v3-tf-linha v3-dm-linha" data-aberta={aberta ? '' : undefined} data-marcada={marcada ? '' : undefined}>
        <div className="v3-dm-lin">
          <input type="checkbox" checked={marcada} aria-label={`Marcar ${d.nome} para ação em lote`} title="Marcar para ação em lote (Shift marca o trecho)" onChange={() => undefined} onClick={(e) => marcar(d.id, !marcada, e.shiftKey)} />
          <span title={d.clientes.join(', ') || 'Sem cliente'}><Logo nome={d.clientes[0] || '?'} /></span>
          <button type="button" className="v3-dm-nome" aria-expanded={aberta} title={d.nome} onClick={() => alternarLinha(d.id)}>
            <b>{d.nome}</b>{prefs.id && <em>#{d.id.replace(/^vybe:/, '')}</em>}<small>{R.subDaLinha(d)}</small>
          </button>
          {arquivo.celula(d)}
          <StatusDaLinha d={d} catalogo={catalogo} fluxo={fluxo} />
          {feita
            ? <span className="v3-tf-datas"><span data-tom={prazo.tom} title={prazo.dica}>{prazo.texto}</span></span>
            : <span className="v3-tf-datas" title={prazo.dica}><DataDaLinha d={d} campo="prazo" hoje={hoje} semRotulo /></span>}
          <span className="v3-dm-tarefas" data-ok={tarefas.feitas ? '' : undefined} title={tarefas.dica}>{tarefas.texto}</span>
        </div>
        <AnimatePresence initial={false}>
          {aberta && (
            <motion.div key="mais" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={mola.assentar} style={{ overflow: 'hidden' }}>
              <div className="v3-dm-mais">
                <ol className="v3-dm-etapas" title="Pelo status da solicitação">{R.ETAPAS_DA_DEMANDA.map((e, k) => <li key={e} data-feita={k < etapa ? '' : undefined} data-agora={k === etapa ? '' : undefined} aria-current={k === etapa ? 'step' : undefined}>{e}</li>)}</ol>
                <p>{R.fraseDaLinha(d, hoje, prefs.cadastro)}</p>
                <span className="v3-tf-mais-acoes">
                  {d.prioridade && <span className="v3-ficha" data-tom={R.prioridadeAlta(d.prioridade) ? 'perigo' : undefined}>Prioridade {d.prioridade}</span>}
                  <DonoDaLinha d={d} pessoas={pessoas} />
                  <button type="button" className="v3-ficha" aria-pressed="true" onClick={() => abrirPeca(d.id)}>Abrir a solicitação</button>
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </li>
    );
  };

  const calendario = prefs.calendario, total = todas.length, vazio = R.vazioDaLista(total > 0, f), txtAtivos = R.textoDosAtivos(visiveis.length, total, ativos.length > 0);
  const tipos = R.tiposComConta(naCarteira), clientesDoFiltro = R.clientesComConta(todas, f, ctx), gente = R.pessoasComSolicitacao(todas, pessoas), dias = R.diasComSolicitacao(naCarteira, f.data);
  const nomeDoDono = f.pessoa ? pessoas.find((p) => p.id === f.pessoa)?.nome.split(' ')[0] || 'uma pessoa' : '';

  return (
    <motion.section className="v3-dm" data-vista={calendario ? 'calendario' : 'lista'} variants={cascata(0.05, 0.02)} initial="fora" animate="dentro">
      <motion.header className="v3-hoje-topo v3-dm-topo" variants={chega}>
        <div>
          <h1>Demandas</h1>
          <small>{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })} · {R.linhaDoDia(topo, calendario).join(' · ')}</small>
        </div>
        <div className="v3-hoje-topo-lado">
          <div className="v3-seg" role="radiogroup" aria-label="Vista">
            {([['lista', 'Lista', ''], ['calendario', 'Calendário', 'Agenda mensal das demandas']] as const).map(([id, nome, dica]) => (
              <button key={id} type="button" role="radio" aria-checked={calendario === (id === 'calendario')} aria-selected={calendario === (id === 'calendario')} title={dica || undefined} onClick={() => setPrefs((p) => ({ ...p, calendario: id === 'calendario' }))}>
                {calendario === (id === 'calendario') && <motion.span layoutId="dm-vista" className="v3-seg-marca" transition={mola.deslizar} />}<span>{nome}</span>
              </button>))}
          </div>
          {buscando
            ? <input type="search" className="v3-dm-busca" autoFocus value={f.cliente ? '' : f.busca} placeholder="Buscar cliente ou demanda" aria-label="Buscar cliente ou demanda" onChange={(e) => filtrarPor((x) => R.digitarBusca(x, e.target.value))} onBlur={(e) => { if (!e.target.value) setBuscando(false); }} />
            : <button type="button" className="v3-dm-icone" aria-label="Buscar cliente ou demanda" title="Buscar cliente ou demanda" onClick={() => setBuscando(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg></button>}
          {!calendario && (
            <Filtro nome="Arrumar" valor={arrumacao === 'urgencia' ? '' : R.ARRUMACOES[arrumacao]} largura={220} dica="Arrumar a lista">
              {(fechar) => (<><h3>Arrumar a lista</h3>{(Object.keys(R.ARRUMACOES) as R.Arrumacao[]).map((a) => <button key={a} type="button" className="v3-popover-item" role="radio" aria-checked={arrumacao === a} aria-current={arrumacao === a} onClick={() => { setArrumacao(a); fechar(); }}>{R.ARRUMACOES[a]}<em>{arrumacao === a ? '✓' : ''}</em></button>)}</>)}
            </Filtro>)}
          <motion.button type="button" className="v3-botao" data-tipo="acao" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => abrirCadastro({ board: 'demandas', client: f.cliente || undefined })}>+ Nova demanda</motion.button>
        </div>
      </motion.header>

      {erro && <div className="v3-falha" role="alert">{pronto ? `Não deu para atualizar: ${erro.message} Mostrando a última leitura.` : `Não foi possível ler as demandas: ${erro.message}`}<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>}

      <motion.section className="v3-folha v3-dm-folha" variants={chega} aria-label="Demandas">
        <div className="v3-fl-cab">
          <h2>{calendario ? R.rotuloDoMes(mes).replace(/^./, (c) => c.toUpperCase()) : R.VISOES[f.visao]}<small>{calendario ? R.notaDoCalendario(f.data) : R.rotuloDaOrdem(arrumacao, ordem)}</small></h2>
          {calendario && <span className="v3-dm-mes"><button type="button" className="v3-ficha" aria-label="Mês anterior" onClick={() => setMes(R.somarMes(mes, -1))}>‹</button><button type="button" className="v3-ficha" onClick={() => { setMes(R.mesDe(hoje)); setDiaDoCal(hoje); }}>Hoje</button><button type="button" className="v3-ficha" aria-label="Próximo mês" onClick={() => setMes(R.somarMes(mes, 1))}>›</button></span>}
        </div>
        <div className="v3-dm-ativos" aria-live="polite">
          <b className="v3-num">{txtAtivos.conta}</b><span>{txtAtivos.nota}</span>
          {ativos.map((c) => <span key={c.id} className="v3-ficha v3-dm-chip">{c.rotulo}<button type="button" title="Tirar este filtro" aria-label={`Tirar o filtro ${c.rotulo}`} onClick={() => filtrarPor((x) => R.tirarChip(x, c.id))}>×</button></span>)}
          {R.temOQueLimpar(f) && <button type="button" className="v3-dm-link" onClick={() => { filtrarPor(R.limpar); setBuscando(false); }}>Limpar tudo</button>}
          <button type="button" className="v3-ficha v3-dm-abrir-filtros" aria-expanded={filtrosAbertos} onClick={() => setFiltrosAbertos((v) => !v)}>{filtrosAbertos ? 'Pronto' : `Filtros${ativos.length ? ` (${ativos.length})` : ''}`}</button>
        </div>
        <div className="v3-dm-filtros" role="group" aria-label="Filtros" data-abertos={filtrosAbertos ? '' : undefined}>
          <Filtro nome="Responsável geral" valor={f.carteira === 'all' ? '' : R.ROTULO_CARTEIRA[f.carteira]} largura={230} dica="Responsável geral: a carteira de clientes de cada head">
            {(fechar) => ([['all', 'Todos'], ['vinicius', 'Vinícius · Laranja'], ['ewerton', 'Ewerton · Azul']] as const).map(([id, nome]) => <button key={id} type="button" className="v3-popover-item" aria-current={f.carteira === id} onClick={() => { filtrarPor((x) => ({ ...x, carteira: id })); fechar(); }}>{nome}<em>{f.carteira === id ? '✓' : ''}</em></button>)}
          </Filtro>
          <Filtro nome="Status" valor={f.status}>
            {(fechar) => <Opcoes itens={R.statusDoFiltro(catalogo, todas)} texto={(s) => s.rotulo}>{(s) => <button key={s.rotulo} type="button" className="v3-popover-item" style={cor(s.cor)} aria-current={R.mesmoStatus(s.rotulo, f.status)} onClick={() => { filtrarPor((x) => R.escolherStatus(x, s.rotulo)); fechar(); }}><i aria-hidden="true" />{s.rotulo}<em>{R.mesmoStatus(s.rotulo, f.status) ? '✓' : ''}</em></button>}</Opcoes>}
          </Filtro>
          <Filtro nome="Tipo" valor={f.tipo === R.SEM_TIPO ? 'sem tipo' : f.tipo}>
            {(fechar) => (<>
              <Opcoes itens={tipos} texto={(t) => (t.tipo === R.SEM_TIPO ? 'Sem tipo' : t.tipo)}>{(t) => <button key={t.tipo} type="button" className="v3-popover-item" aria-current={f.tipo === t.tipo} onClick={() => { filtrarPor((x) => ({ ...x, tipo: x.tipo === t.tipo ? '' : t.tipo })); fechar(); }}>{t.tipo === R.SEM_TIPO ? 'Sem tipo' : t.tipo}<em>{f.tipo === t.tipo ? '✓' : t.n}</em></button>}</Opcoes>
              {f.tipo && <><hr /><button type="button" className="v3-popover-item" onClick={() => { filtrarPor((x) => ({ ...x, tipo: '' })); fechar(); }}>mostrar todas</button></>}
            </>)}
          </Filtro>
          <Filtro nome="Cliente" valor={f.cliente} largura={270}>
            {(fechar) => (<>
              <button type="button" className="v3-popover-item" aria-current={!f.cliente} onClick={() => { filtrarPor((x) => ({ ...x, cliente: '', busca: '' })); fechar(); }}><b>Todos</b><em>{R.filtrar(todas, f, ctx, { semCliente: true }).length}</em></button>
              <Opcoes itens={clientesDoFiltro} texto={(c) => c.nome}>{(c) => <button key={c.nome} type="button" className="v3-popover-item" data-vazio={c.n ? undefined : ''} aria-current={f.cliente === c.nome} onClick={() => { filtrarPor((x) => R.escolherCliente(x, c.nome)); fechar(); }}><b>{c.nome}</b><em>{f.cliente === c.nome ? '✓' : c.n}</em></button>}</Opcoes>
            </>)}
          </Filtro>
          <Filtro nome="Responsável" valor={nomeDoDono} largura={260}>
            {(fechar) => (<>
              <button type="button" className="v3-popover-item" aria-current={!f.pessoa} onClick={() => { filtrarPor((x) => ({ ...x, pessoa: '' })); fechar(); }}><span className="v3-tf-foto" aria-hidden="true">∀</span>Todos<em>{!f.pessoa ? '✓' : ''}</em></button>
              <Opcoes itens={gente} texto={(p) => p.nome}>{(p) => <button key={p.id} type="button" className="v3-popover-item" aria-current={f.pessoa === p.id} onClick={() => { filtrarPor((x) => ({ ...x, pessoa: x.pessoa === p.id ? '' : p.id })); fechar(); }}><span className="v3-tf-foto" aria-hidden="true">{iniciais(p.nome)}</span>{p.nome}<em>{f.pessoa === p.id ? '✓' : ''}</em></button>}</Opcoes>
            </>)}
          </Filtro>
          <Filtro nome={f.data === 'prazo' ? 'Prazo' : 'Conclusão'} valor={f.dia ? R.diaCurto(f.dia) : ''} largura={230} dica="Qual data vale para o dia e para o calendário">
            {(fechar) => (<>
              <h3>Qual data</h3>
              <div className="v3-dm-modo" role="radiogroup" aria-label="Qual data vale">{(['conclusao', 'prazo'] as const).map((m) => <button key={m} type="button" className="v3-ficha" role="radio" aria-checked={f.data === m} aria-pressed={f.data === m} onClick={() => filtrarPor((x) => ({ ...x, data: m, dia: '' }))}>{m === 'prazo' ? 'Prazo' : 'Conclusão'}</button>)}</div>
              <hr /><h3>Dia</h3>
              <button type="button" className="v3-popover-item" aria-current={!f.dia} onClick={() => { filtrarPor((x) => ({ ...x, dia: '' })); fechar(); }}>Todos os dias<em>{!f.dia ? '✓' : ''}</em></button>
              {dias.map((d) => <button key={d} type="button" className="v3-popover-item" aria-current={f.dia === d} onClick={() => { filtrarPor((x) => ({ ...x, dia: d })); fechar(); }}>{R.diaCurto(d)}<em>{f.dia === d ? '✓' : ''}</em></button>)}
              {!dias.length && <p>Nenhum dia com solicitação neste recorte.</p>}
            </>)}
          </Filtro>
        </div>

        {calendario ? (
          <Calendario itens={visiveis} modo={f.data} hoje={hoje} mes={mes} dia={diaDoCal} aoDia={setDiaDoCal} />
        ) : (<>
          <div className="v3-dm-cols" aria-hidden="true"><span /><span /><span>Demanda</span><span>Arquivo</span><span>Status</span><span>Prazo</span><span>Tarefas</span></div>
          <div className="v3-fl-lista v3-dm-lista" aria-label={arrumacao === 'grupos' ? 'Demandas por grupo' : arrumacao === 'status' ? 'Demandas por status' : 'Demandas por urgência'}>
            {!pronto && !erro ? <div className="v3-vazio"><b>Carregando as demandas…</b></div>
              : !visiveis.length && arrumacao !== 'grupos' || (arrumacao === 'grupos' && !visiveis.length && !verVazios) ? (
                <div className="v3-vazio"><b>{erro && !total ? 'As demandas não foram lidas.' : vazio.texto}</b>
                  {erro && !total ? <button type="button" className="v3-dm-link" onClick={recarregar}>Tentar de novo</button>
                    : vazio.acao === 'Criar a primeira' ? <button type="button" className="v3-dm-link" onClick={() => abrirCadastro({ board: 'demandas', client: f.cliente || undefined })}>Criar a primeira</button>
                    : <button type="button" className="v3-dm-link" onClick={() => { filtrarPor(R.limpar); setBuscando(false); }}>Ver todas em aberto</button>}
                  {arrumacao === 'grupos' && vazios.length > 0 && <button type="button" className="v3-dm-link" onClick={() => setVerVazios(true)}>mostrar os grupos vazios</button>}
                </div>)
              : arrumacao === 'urgencia' ? <ul>{corrida.map(linha)}</ul>
              : arrumacao === 'status' ? porStatus.map((g) => <section key={g.status} className="v3-tf-grupo"><h3 style={cor(g.itens[0]?.status_color)}><i aria-hidden="true" />{g.status}<span className="v3-num">{g.itens.length}</span></h3><ul>{g.itens.map(linha)}</ul></section>)
              : (<>
                {[...comItens, ...(verVazios ? vazios : [])].map((g) => (
                  <section key={g.id} className="v3-tf-grupo v3-dm-grupo">
                    <h3><i aria-hidden="true" />{g.nome}<span>{g.conta}</span><button type="button" className="v3-dm-link" aria-label={`Nova demanda em ${g.nome}`} onClick={() => abrirCadastro({ board: 'demandas', grupo_id: g.id, client: f.cliente || undefined })}>+ Nova aqui</button></h3>
                    <ul>{naTela(g).map(linha)}</ul>
                    {g.itens.length > R.POR_GRUPO && <button type="button" className="v3-dm-link v3-dm-mais-grupo" title={inteiros.has(g.id) ? undefined : `+ ${g.itens.length - R.POR_GRUPO} neste grupo · ver todas`} onClick={() => setInteiros((s) => { const n = new Set(s); if (n.has(g.id)) n.delete(g.id); else n.add(g.id); return n; })}>{inteiros.has(g.id) ? 'Mostrar menos' : `+${g.itens.length - R.POR_GRUPO}`}</button>}
                  </section>))}
                {vazios.length > 0 && <p className="v3-dm-vazios">{R.peDosVazios(vazios, verVazios).replace(/ · (mostrar|recolher)$/, '')} · <button type="button" className="v3-dm-link" onClick={() => setVerVazios((v) => !v)}>{verVazios ? 'recolher' : 'mostrar'}</button></p>}
              </>)}
          </div>
        </>)}
        {selecionadas.length > 0
          ? <Lote itens={selecionadas} catalogo={catalogo} pessoas={pessoas} opcoes={opcoesDe.solicitacao} aoLimpar={() => setMarcadas([])} />
          : !calendario && <div className="v3-fl-pe v3-dm-pe"><span>{R.textoDoPe(total, visiveis.length)}</span></div>}
      </motion.section>

      <motion.aside className="v3-fl-lado v3-dm-lado" variants={chega} aria-label="Resumo e opções">
        {calendario ? <LadoDoCalendario itens={visiveis} modo={f.data} dia={diaDoCal} /> : (<>
          <section className="v3-folha v3-dm-bloco">
            <h2>Resumo<small>cada número filtra</small></h2>
            <div className="v3-dm-numeros">
              {numeros.map((k) => (
                <button key={k.id} type="button" role="switch" aria-checked={k.aceso} data-tom={k.tom} title={k.aceso ? 'Tocar de novo para tirar o filtro' : `Ver só as ${k.plural}`} onClick={() => filtrarPor((x) => R.tocarNoResumo(x, k.id))}><b className="v3-num">{k.n}</b><span>{k.rotulo}</span></button>))}
            </div>
          </section>
          <section className="v3-folha v3-dm-bloco">
            <h2>Ordenar por<small>{(R.CAMPOS_DE_ORDEM.find(([c]) => c === ordem.campo)?.[1] || 'Concluída')} {ordem.desc ? '↓' : '↑'}</small></h2>
            <div className="v3-dm-ordem" role="radiogroup" aria-label="Ordenar por">
              {R.CAMPOS_DE_ORDEM.map(([c, nome]) => <button key={c} type="button" className="v3-ficha" role="radio" aria-checked={ordem.campo === c} aria-pressed={ordem.campo === c} title={ordem.campo === c ? 'Tocar de novo inverte a ordem' : undefined} onClick={() => setPrefs((p) => ({ ...p, ordem: R.tocarNaOrdem(p.ordem, c) }))}>{nome}{ordem.campo === c ? (ordem.desc ? ' ↓' : ' ↑') : ''}</button>)}
            </div>
            {arrumacao === 'status' && <p className="v3-dm-nota">Por status, cada grupo segue o prazo.</p>}
          </section>
          <section className="v3-folha v3-dm-bloco">
            <h2>Colunas</h2>
            <label className="v3-dm-chave"><input type="checkbox" role="switch" checked={prefs.id} onChange={(e) => setPrefs((p) => ({ ...p, id: e.target.checked }))} />Mostrar ID</label>
            <label className="v3-dm-chave"><input type="checkbox" role="switch" checked={prefs.cadastro} onChange={(e) => setPrefs((p) => ({ ...p, cadastro: e.target.checked }))} />Mostrar cadastro e criação</label>
          </section>
          <section className="v3-folha v3-dm-bloco">
            <h2>Mostrar também</h2>
            <div className="v3-dm-ordem" role="radiogroup" aria-label="Mostrar também">
              {([['abertas', 'Em aberto'], ['concluidas', `Concluídas · ${naCarteira.filter(R.concluida).length}`], ['todas', 'Tudo']] as const).map(([v, nome]) => <button key={v} type="button" className="v3-ficha" role="radio" aria-checked={R.mostrarTambem(f.visao) === v} aria-pressed={R.mostrarTambem(f.visao) === v} onClick={() => filtrarPor((x) => R.escolherVisao(x, v))}>{nome}</button>)}
            </div>
          </section>
        </>)}
      </motion.aside>
      {arquivo.janela}
    </motion.section>
  );
}
