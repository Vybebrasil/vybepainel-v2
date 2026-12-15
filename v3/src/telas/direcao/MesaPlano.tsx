// MESA DE PLANEJAMENTO da Direção de arte ("Organizar agenda" no Radar; inventário v3/inventario/mesa-de-planejamento.md):
// as agendas de uma ou mais pessoas numa mesa só, com filtro, ordem, o gráfico de prazos e veiculações por dia, a lista
// editável na linha, a seleção com a barra de lote e "Arrumar a agenda". As contas estão em regras/mesaPlano.ts.
// Cada abertura começa limpa (uma pessoa, "Todos", por veiculação): no sistema atual a mesa lembrava a soma de pessoas e
// o filtro da vez anterior sem avisar. Abrir uma peça põe a gaveta na frente e, ao fechar, a mesa volta como estava.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { useConsulta } from '../../dados/api';
import { enviarArquivo, recusaDoEnvio } from '../../dados/arquivos';
import { ajustarPeca, atualizarPecas, gravarNaPeca, usePecas } from '../../dados/pecas';
import { Janela } from '../../pecas/Janela';
import { marcarIntervalo } from '../../regras/demandas.ts';
import { semGrito, type Peca } from '../../regras/fila.ts';
import * as G from '../../regras/grupos.ts';
import * as M from '../../regras/mesaPlano.ts';
import * as R from '../../regras/radar.ts';
import { Lote } from '../demandas/Lote';
import { DataDaLinha, DonoDaLinha, StatusDaLinha, useFluxos } from '../hoje/Controles';
import { abrirPeca, usePecaAberta } from '../peca/aberta';
import '../painel/painel.css';

const iniciais = (nome: string) => R.primeiro(nome).slice(0, 2).toUpperCase();
const naMesaEstreita = () => typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches;

export function MesaPlano({ pessoa, referencia, hoje, aoFechar }: { pessoa: string; referencia: R.Referencia; hoje: string; aoFechar: () => void }) {
  const { pecas, pessoas, statusDe, quadroDe, captacaoDe, opcoesDe } = usePecas(), fluxos = useFluxos(), pecaAberta = usePecaAberta();
  const time = useMemo(() => R.timeDoRadar(pessoas), [pessoas]), todas = useMemo(() => R.fonte(pecas), [pecas]);
  const [ids, setIds] = useState<string[]>([pessoa]);
  const [filtro, setFiltro] = useState<M.Filtro>('all');
  const [ordem, setOrdem] = useState<{ ordem: M.Ordem; inverso: boolean }>({ ordem: 'veiculacao', inverso: false });
  const [graf, setGraf] = useState<{ periodo: M.Periodo; n: number; dia: string }>(() => ({ periodo: naMesaEstreita() ? 'semana' : 'mes', n: 0, dia: '' }));
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [arrumar, setArrumar] = useState<M.Proposta[] | null>(null);
  const [aplicando, setAplicando] = useState('');
  const ultima = useRef('');

  const daMesa = useMemo(() => M.pecasDaMesa(todas, ids), [todas, ids]), filtradas = useMemo(() => daMesa.filter((d) => M.passa(d, filtro, hoje)), [daMesa, filtro, hoje]);
  const pontos = useCallback((d: Peca) => R.pontuacao(d, referencia, hoje), [referencia, hoje]);
  const lista = useMemo(() => M.ordenar(M.doDia(filtradas, graf.dia), ordem.ordem, ordem.inverso, pontos), [filtradas, graf.dia, ordem, pontos]);
  const g = useMemo(() => M.grafico(filtradas, graf.periodo, graf.n, hoje, graf.dia), [filtradas, graf, hoje]);
  // A proposta: uma fila por pessoa, com as peças que passam no filtro (o dia clicado não entra, como no sistema atual).
  const proposta = useMemo(() => M.proporAgenda(ids.map((id) => R.daPessoa(todas, id).filter((d) => M.passa(d, filtro, hoje))), hoje), [ids, todas, filtro, hoje]);
  const C = M.cabeca(time, ids), escolhidas = lista.filter((d) => marcadas.includes(d.id)), todasMarcadas = lista.length > 0 && lista.every((d) => marcadas.includes(d.id));
  // Mudar quem está na mesa ou o dia limpa a seleção (e a barra de lote some junto: no sistema atual ela ficava velha).
  const trocarPessoas = (novos: string[]) => { setIds(novos); setMarcadas([]); setGraf((x) => ({ ...x, dia: '' })); };
  const escolherDia = (dia: string) => { setGraf((x) => ({ ...x, dia: x.dia === dia ? '' : dia })); setMarcadas([]); };
  const marcar = (id: string, ligar: boolean, comShift: boolean) => { const antes = ultima.current; ultima.current = id; const ordemVisivel = lista.map((d) => d.id);
    setMarcadas((m) => (comShift && antes && ordemVisivel.includes(antes) ? marcarIntervalo(ordemVisivel, m, antes, id, ligar) : ligar ? [...new Set([...m, id])] : m.filter((x) => x !== id))); };
  // Esc em dois passos: com peças marcadas, o primeiro limpa a seleção; o seguinte fecha a mesa.
  const fechar = useCallback(() => aoFechar(), [aoFechar]);
  useEffect(() => {
    if (!marcadas.length || arrumar || pecaAberta) return;
    const tecla = (e: KeyboardEvent) => { if (e.key !== 'Escape' || (e.target as HTMLElement)?.matches?.('input, textarea, select')) return; e.stopImmediatePropagation(); e.preventDefault(); avisar(M.selecaoLimpa(marcadas.length), { tipo: 'info', ms: 3000 }); setMarcadas([]); };
    addEventListener('keydown', tecla, true); return () => removeEventListener('keydown', tecla, true);
  }, [marcadas.length, arrumar, pecaAberta]);

  // A coluna Arquivo: as miniaturas num pedido só; enviar pelo "+".
  const idsDosArquivos = lista.slice(0, G.ARQUIVOS_POR_PEDIDO).map((d) => d.id).join(',');
  const arquivos = useConsulta<{ itens?: Record<string, G.ArquivoDaLinha> }>(idsDosArquivos ? `/api/painel?area=arquivos&itens=${encodeURIComponent(idsDosArquivos)}` : null, { validade: 5 * 60_000 });
  const [enviando, setEnviando] = useState<Record<string, string>>({});
  const enviarPara = async (d: Peca, escolhidos: File[]) => {
    if (!escolhidos.length || enviando[d.id]) return; const foram: string[] = [], falhas: { nome: string; motivo: string }[] = [];
    for (const [i, a] of escolhidos.entries()) {
      const recusa = recusaDoEnvio(a); if (recusa) { falhas.push({ nome: a.name, motivo: recusa }); continue; }
      setEnviando((x) => ({ ...x, [d.id]: G.andamentoDoEnvio(i, escolhidos.length) }));
      try { await enviarArquivo(d.id, a, (pct) => setEnviando((x) => ({ ...x, [d.id]: G.andamentoDoEnvio(i, escolhidos.length, pct) }))); foram.push(a.name); } catch (e) { falhas.push({ nome: a.name, motivo: mensagemDe(e) }); }
    }
    setEnviando((x) => { const y = { ...x }; delete y[d.id]; return y; });
    if (foram.length) { avisar(G.avisoDoEnvio(foram), { ms: 6000 }); arquivos.recarregar(); }
    if (falhas.length) avisar(G.avisoDaFalhaDoEnvio(falhas), { tipo: 'erro', ms: 10000 });
  };
  const escolherArquivo = (d: Peca) => { const campo = document.createElement('input'); campo.type = 'file'; campo.multiple = true; campo.hidden = true; campo.accept = 'image/png,image/jpeg,image/webp,application/pdf'; campo.onchange = () => { void enviarPara(d, [...(campo.files || [])]); campo.remove(); }; document.body.appendChild(campo); campo.click(); };

  // Aplicar a proposta: uma peça por vez, com o andamento; quem falhou é dito pelo nome (no sistema atual, não).
  const aplicar = async () => {
    if (!arrumar?.length) { setArrumar(null); return; }
    let ok = 0; const falhas: string[] = [];
    for (const [i, p] of arrumar.entries()) {
      setAplicando(M.ARRUMAR.andamento(i, arrumar.length, p.nome));
      try { await gravarNaPeca(M.corpoDoPrazo(p)); ajustarPeca(p.id, { prazo_iso: p.para }); ok += 1; } catch (e) { falhas.push(`${p.nome}: ${mensagemDe(e)}`); }
    }
    setAplicando(''); setArrumar(null); void atualizarPecas();
    avisar(M.ARRUMAR.fim(ok, falhas.length) + (falhas.length ? ` (${falhas.slice(0, 3).join('; ')}${falhas.length > 3 ? '…' : ''})` : ''), { tipo: falhas.length ? 'info' : 'ok', ms: 8000 });
  };

  if (pecaAberta) return null;
  if (arrumar) { const fora = M.ARRUMAR.fora(proposta.semVeiculacao); return (
    <Janela titulo={M.ARRUMAR.titulo} sub={M.ARRUMAR.sub} largura={720} aoFechar={() => { if (!aplicando) setArrumar(null); }}
      pe={<><button type="button" className="v3-botao" disabled={Boolean(aplicando)} onClick={() => setArrumar(null)}>Cancelar</button>{arrumar.length > 0 && <button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(aplicando)} onClick={() => void aplicar()}>{aplicando ? 'Aplicando…' : M.ARRUMAR.aplicar(arrumar.length)}</button>}</>}>
      <p className="v3-rd-texto"><b>{M.ARRUMAR.resumo(arrumar.length)}</b>{filtro !== 'all' && <> {M.ARRUMAR.filtrada(M.FILTROS.find((f) => f[0] === filtro)![1])}</>}</p>
      {aplicando ? <p className="v3-rd-previa" role="status">{aplicando}</p> : <ul className="v3-mp-propostas">{arrumar.map((p) => { const l = M.ARRUMAR.linha(p); return (
        <li key={p.id}><span><b>{semGrito(p.nome)}</b><small>{l.sub}</small></span><span><s>{l.de}</s> → <b data-tom="pronto">{l.para}</b></span><em>{p.motivo}</em></li>); })}</ul>}
      {fora && <p className="v3-rd-nota"><b>{fora[0]}</b> · {fora[1]}</p>}
    </Janela>); }

  return (
    <Janela titulo={C.titulo} sub={C.sub} largura={1320} aoFechar={fechar}>
      <div className="v3-mp">
        <nav className="v3-mp-gente" aria-label="Agendas na mesa">
          {time.map((u) => { const dentro = ids.includes(u.id), nome = R.primeiro(u.nome); return (
            <button key={u.id} type="button" className="v3-ficha" aria-pressed={dentro} title={M.dicaDaFicha(nome, dentro, ids.length === 1)} onClick={() => trocarPessoas(M.alternarPessoa(ids, u.id))}><i aria-hidden="true">{iniciais(u.nome)}</i>{nome}<em>{R.daPessoa(todas, u.id).length}</em></button>); })}
          <button type="button" className="v3-ficha" aria-pressed={ids.length === time.length} title="Ver a célula inteira numa mesa só" onClick={() => trocarPessoas(time.map((u) => u.id))}>Toda a célula</button>
        </nav>

        <div className="v3-mp-barra">
          <div className="v3-mp-grupo" role="group" aria-label="Filtrar"><small>Filtrar</small>{M.FILTROS.map(([id, nome]) => <button key={id} type="button" className="v3-ficha" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{nome}</button>)}</div>
          <small className="v3-mp-conta v3-num" title="Linhas na lista agora, de todas as peças abertas de quem está na mesa">{M.contagem(lista.length, daMesa.length)}</small>
          <div className="v3-mp-grupo" role="group" aria-label="Ordenar"><small>Ordenar</small>{M.ORDENS.map(([id, nome]) => <button key={id} type="button" className="v3-ficha" aria-pressed={ordem.ordem === id} title={M.dicaDaOrdem(nome, ordem.ordem === id, ordem.inverso)} onClick={() => setOrdem((o) => M.trocarOrdem(o, id))}>{nome}{ordem.ordem === id ? (ordem.inverso ? ' ↓' : ' ↑') : ''}</button>)}</div>
          <button type="button" className="v3-botao v3-mp-arrumar" data-tipo={proposta.propostas.length ? 'claro' : undefined} aria-haspopup="dialog" disabled={!proposta.propostas.length && !proposta.semVeiculacao} title={M.ARRUMAR.dica(proposta.propostas.length)} onClick={() => setArrumar(proposta.propostas)}>Arrumar a agenda{proposta.propostas.length > 0 && <small className="v3-num"> {proposta.propostas.length}</small>}</button>
        </div>

        <section className="v3-mp-grafico" aria-label="Prazos e veiculações por dia">
          <div className="v3-mp-topo">
            <div className="v3-mp-grupo" role="group" aria-label="Período do gráfico">{(['semana', 'mes'] as M.Periodo[]).map((p) => <button key={p} type="button" className="v3-ficha" aria-pressed={graf.periodo === p} onClick={() => setGraf((x) => ({ ...x, periodo: p, n: 0, dia: '' }))}>{p === 'semana' ? 'Semana' : 'Mês'}</button>)}</div>
            <span className="v3-mp-nav"><button type="button" className="v3-ficha" aria-label={M.andar(graf.periodo, -1)} onClick={() => setGraf((x) => ({ ...x, n: x.n - 1, dia: '' }))}>‹</button><b>{g.rotulo}</b><button type="button" className="v3-ficha" aria-label={M.andar(graf.periodo, 1)} onClick={() => setGraf((x) => ({ ...x, n: x.n + 1, dia: '' }))}>›</button>
              {graf.n !== 0 && <button type="button" className="v3-ficha" onClick={() => setGraf((x) => ({ ...x, n: 0, dia: '' }))}>Hoje</button>}</span>
            <span className="v3-mp-legenda" aria-hidden="true"><i data-serie="prazo" />{M.LEGENDA[0]}<i data-serie="veic" />{M.LEGENDA[1]}<i data-serie="ideal" />{M.LEGENDA[2]}</span>
            <span className="v3-mp-etiquetas">
              {graf.dia && <button type="button" className="v3-ficha" aria-label="Voltar a ver todos os dias" onClick={() => escolherDia(graf.dia)}>Só {R.diaCurto(graf.dia)} ×</button>}
              {M.etiquetas(filtradas, hoje).map((x) => <button key={x.filtro} type="button" className="v3-ficha" data-tom={x.tom} onClick={() => setFiltro(x.filtro)}>{x.texto}</button>)}
            </span>
          </div>
          <div className="v3-mp-area">
            <small className="v3-mp-teto v3-num" aria-hidden="true">{g.teto}</small>
            <svg viewBox={`0 0 ${g.W} ${g.H}`} preserveAspectRatio="none" aria-hidden="true">
              <line x1="0" x2={g.W} y1={g.yMeio} y2={g.yMeio} data-linha="grade" /><line x1="0" x2={g.W} y1="0.5" y2="0.5" data-linha="grade" /><line x1="0" x2={g.W} y1={g.H - 0.5} y2={g.H - 0.5} data-linha="grade" />
              <line x1="0" x2={g.W} y1={g.yIdeal} y2={g.yIdeal} data-linha="ideal" />{g.xHoje !== null && <line x1={g.xHoje} x2={g.xHoje} y1="0" y2={g.H} data-linha="hoje" />}
              <path d={g.veic} data-serie="veic" /><path d={g.prazo} data-serie="prazo" />
            </svg>
            <div className="v3-mp-dias" role="group" aria-label="Demandas por dia: clique num dia para filtrar a lista" style={{ gridTemplateColumns: `repeat(${g.pontos.length}, minmax(0, 1fr))` }}>
              {g.pontos.map((x) => <button key={x.dia} type="button" aria-pressed={x.escolhido} aria-label={x.dica} title={x.resumo} data-fds={x.fds || undefined} data-hoje={x.hoje || undefined} onClick={() => escolherDia(x.dia)} />)}
            </div>
          </div>
          <div className="v3-mp-eixo" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${g.pontos.length}, minmax(0, 1fr))` }}>{g.pontos.map((x) => <small key={x.dia} data-hoje={x.hoje || undefined}>{x.rotulo}</small>)}</div>
        </section>

        {!lista.length ? <p className="v3-cq-estado">{graf.dia ? M.VAZIO.dia : M.VAZIO.filtro}</p> : (
          <div className="v3-mp-lista" role="table" aria-label="Demandas na mesa">
            <div className="v3-mp-lin v3-mp-cab" role="row">
              <span><input type="checkbox" checked={todasMarcadas} aria-label={`Marcar as ${lista.length} visíveis`} title={`${todasMarcadas ? 'Desmarcar' : 'Marcar'} as ${lista.length} visíveis`} onChange={() => setMarcadas(todasMarcadas ? [] : lista.map((d) => d.id))} /></span>
              <span>#</span><span>Demanda / cliente</span><span>Responsável</span><span>Veiculação</span><span>Prazo</span><span>Formato</span><span>Status</span><span>Prioridade</span><span>Arquivo</span><span />
            </div>
            {lista.map((d, i) => { const m = M.margem(d, hoje), marcada = marcadas.includes(d.id), esc = R.escalada(d, referencia, hoje), info = arquivos.dados?.itens?.[d.id], sabe = Boolean(arquivos.dados) || Boolean(arquivos.erro), q = Number(info?.total) || 1, sol = d.origem === 'solicitacao'; return (
              <div key={d.id} className="v3-mp-lin" role="row" data-marcada={marcada ? '' : undefined}>
                <span><input type="checkbox" checked={marcada} aria-label={`Marcar ${d.nome || 'atividade'}`} onChange={() => undefined} onClick={(e) => marcar(d.id, !marcada, e.shiftKey)} /></span>
                <span className="v3-num">{String(i + 1).padStart(2, '0')}</span>
                <button type="button" className="v3-rd-nome" title={`Abrir ${d.nome || 'a atividade'}`} onClick={() => abrirPeca(d.id)}><b>{semGrito(d.nome)}</b><small>{(d.cliente || '').split(',')[0].trim() || 'Sem cliente'} · {sol ? 'Solicitação' : 'Conteúdo'}</small></button>
                <span data-rotulo="Responsável"><DonoDaLinha d={d} pessoas={pessoas} /></span>
                <span data-rotulo={sol ? 'Conclusão' : 'Veiculação'}><DataDaLinha d={d} campo="veiculacao" hoje={hoje} semRotulo /></span>
                <span data-rotulo="Prazo" className="v3-mp-prazo"><DataDaLinha d={d} campo="prazo" hoje={hoje} semRotulo /><em data-margem={m.tipo} title={m.dica}>{m.texto}</em></span>
                <span data-rotulo="Formato">{R.formatoDe(d)}</span>
                <span data-rotulo="Status"><StatusDaLinha d={d} catalogo={statusDe[d.origem]} fluxo={fluxos.dados?.fluxo?.boards?.[quadroDe[d.origem]]} />{esc.rotulo && <em data-tom="perigo">{esc.rotulo.toLowerCase()}</em>}</span>
                <span data-rotulo="Prioridade">{d.prioridade || '—'}</span>
                <span data-rotulo="Arquivo" className="v3-gr-arq">{enviando[d.id] ? <em title="Enviando…">{enviando[d.id]}</em> : !sabe ? <em title="Conferindo os arquivos…">·</em> : (<>
                  {info && (info.thumb ? <a href={String(info.abrir || info.thumb)} target="_blank" rel="noopener noreferrer" title={G.dicaDoArquivo(info)}><img src={String(info.thumb)} alt="" loading="lazy" />{q > 1 && <i>{q}</i>}</a> : <button type="button" className="v3-gr-arq-sem" title={G.dicaDoArquivo(info)} onClick={() => abrirPeca(d.id)}>{q}</button>)}
                  <button type="button" className="v3-gr-arq-mais" aria-label="Enviar arquivo" title={G.DICA_DE_ENVIAR} onClick={() => escolherArquivo(d)}>+</button></>)}</span>
                <button type="button" className="v3-dm-link" onClick={() => abrirPeca(d.id)}>Contexto</button>
              </div>); })}
          </div>)}

        {(['conteudo', 'solicitacao'] as const).map((origem) => { const dela = escolhidas.filter((d) => d.origem === origem); return dela.length ? (
          <Lote key={origem} quadro={origem} itens={dela} catalogo={statusDe[origem]} pessoas={pessoas} opcoes={opcoesDe[origem]} {...(origem === 'conteudo' ? { grupos: G.ORDEM_DOS_GRUPOS, captacoes: captacaoDe } : {})} aoLimpar={() => setMarcadas((m) => m.filter((id) => !dela.some((d) => d.id === id)))} />) : null; })}
      </div>
    </Janela>
  );
}
