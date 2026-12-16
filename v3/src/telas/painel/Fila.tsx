// PAINEL DE TRABALHO, a janela da FILA: "Requer ação" (por motivo, na ordem de urgência) e "Vence hoje" (por pessoa).
// Cada linha troca o status ali, abre a gaveta e pode ser marcada: a barra de lote é a mesma do resto do painel.
// "Heitor sugere" distribui as sem responsável como a Coordenação sugere; só um dono confirma.
// Inventário v3/inventario/painel-de-trabalho.md §1.10 e §3.8.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { avisar } from '../../casca/avisos';
import { salvarResponsaveis } from '../../dados/acoes';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import { BrutoDaLinha } from '../../pecas/BrutoDaLinha';
import { useColunaDeArquivo } from '../../pecas/useColunaDeArquivo';
import { baseDaCoordenacao, cargaDoTime, timeDaCoordenacao } from '../../regras/coordenacao.ts';
import { marcarIntervalo } from '../../regras/demandas.ts';
import * as F from '../../regras/filaDoPainel.ts';
import { ORDEM_DOS_GRUPOS } from '../../regras/grupos.ts';
import { dataDeHoje, dataDoCartao, diaMes, titulo, type Filtros } from '../../regras/painel.ts';
import { Lote } from '../demandas/Lote';
import { StatusDaLinha, useFluxos } from '../hoje/Controles';
import { abrirPeca, usePecaAberta } from '../peca/aberta';

const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const COR_DO_MOTIVO: Record<F.Motivo, string> = { vencido: '#ff7a88', hoje: '#ffc46b', alteracao: '#ff9ac4', info: '#c79dff', aprovacao: '#7ab6ff', semdono: '#9aa0ad', andando: '#5fd6a4' };

export function Fila({ aba, aoAba, acao, doDia, dias, f, aoFechar }: { aba: F.Aba; aoAba: (a: F.Aba) => void; acao: F.ComRisco[]; doDia: F.ComRisco[]; dias: string[]; f: Filtros; aoFechar: () => void }) {
  const { pecas, pessoas, statusDe, quadroDe, captacaoDe, opcoesDe } = usePecas();
  const hoje = useHoje(), fluxos = useFluxos();
  const { estado } = useSessao();
  const dono = estado.fase === 'dentro' && Boolean(estado.pessoa.dono);
  const [motivo, setMotivo] = useState<F.Motivo | ''>('');
  const [filtroDeHoje, setFiltroDeHoje] = useState<F.FiltroDeHoje>('todas');
  const [inteiro, setInteiro] = useState(false);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [distribuindo, setDistribuindo] = useState('');
  const ultima = useRef('');
  // Com a gaveta de uma peça aberta, a janela sai da frente (e volta, com os filtros e a seleção, quando a gaveta fecha).
  const pecaAberta = usePecaAberta();

  const dAcao = useMemo(() => F.dadosDaAcao(acao, motivo, f.modo, hoje), [acao, motivo, f.modo, hoje]);
  const dHoje = useMemo(() => F.dadosDeHoje(doDia, filtroDeHoje, f.modo, hoje, pessoas), [doDia, filtroDeHoje, f.modo, hoje, pessoas]);
  const dados = aba === 'acao' ? dAcao : dHoje, corte = F.cortar(dados.grupos, inteiro);
  const arquivo = useColunaDeArquivo(corte.grupos.flatMap((g) => g.itens));
  useEffect(() => { setInteiro(false); }, [aba, motivo, filtroDeHoje]);
  const ordemVisivel = corte.grupos.flatMap((g) => g.itens.map((d) => d.id));
  const marcar = (id: string, ligar: boolean, comShift: boolean) => {
    const antes = ultima.current; ultima.current = id;
    setMarcadas((m) => (comShift && antes ? marcarIntervalo(ordemVisivel, m, antes, id, ligar) : ligar ? [...new Set([...m, id])] : m.filter((x) => x !== id)));
  };
  const selecionadas = useMemo(() => pecas.filter((d) => marcadas.includes(d.id)), [pecas, marcadas]);

  // As sugestões do Heitor para as sem responsável desta fila (as contas da Coordenação, na semana).
  const sugestoes = useMemo(() => {
    const time = timeDaCoordenacao(pessoas); if (!time.length) return [];
    const r = cargaDoTime(baseDaCoordenacao(pecas), time, hoje, 'semana');
    return F.sugestoes(aba === 'acao' ? acao : dHoje.base, r.semDono, (id) => pessoas.find((p) => p.id === id)?.nome || '');
  }, [pessoas, pecas, hoje, aba, acao, dHoje.base]);
  const distribuir = async () => {
    const p = F.perguntaDoHeitor(sugestoes.length);
    if ((await perguntar({ titulo: p.titulo, texto: 'Cada peça ganha a pessoa sugerida, somada a quem já estiver nela.', confirmar: p.botao })) === null) return;
    let ok = 0;
    for (const [i, s] of sugestoes.entries()) { setDistribuindo(`${i + 1} de ${sugestoes.length}`); if (await salvarResponsaveis(s.d, [...new Set([...s.d.responsavel_ids, s.para])], pessoas)) ok += 1; }
    setDistribuindo('');
    avisar(F.fimDoHeitor(ok, sugestoes.length), { tipo: ok === sugestoes.length ? 'ok' : 'erro', ms: 4200 });
  };
  // Esc fecha a janela, a não ser que um menu esteja na frente.
  const fechar = () => { if (!document.querySelector('.v3-popover, .v3-ver')) aoFechar(); };
  if (pecaAberta) return null;

  return (
    <Janela titulo={aba === 'acao' ? 'Requer ação' : 'Vence hoje'} sub={F.subtitulo(aba, dias, dataDeHoje(hoje), dHoje.vencidas)} aoFechar={fechar} largura={1120}
      pe={selecionadas.length > 0 ? <Lote quadro="conteudo" itens={selecionadas} catalogo={statusDe.conteudo} pessoas={pessoas} opcoes={opcoesDe.conteudo} grupos={ORDEM_DOS_GRUPOS} captacoes={captacaoDe} aoLimpar={() => setMarcadas([])} /> : undefined}>
      <div className="v3-fi">
        <div className="v3-fi-abas" role="tablist" aria-label="Qual fila">
          {([['acao', 'Requer ação', acao.length], ['hoje', 'Vence hoje', doDia.length]] as const).map(([id, nome, q]) => <button key={id} type="button" role="tab" aria-selected={aba === id} className="v3-ficha" aria-pressed={aba === id} onClick={() => aoAba(id)}>{nome} <b className="v3-num">{q}</b></button>)}
        </div>
        <div className="v3-fi-filtros" role="group" aria-label={aba === 'acao' ? 'Filtrar por motivo' : 'Filtrar por data'}>
          {aba === 'acao'
            ? dAcao.filtros.map((x) => <button key={x.chave || 'todos'} type="button" className="v3-ficha" data-tom={x.tom || undefined} aria-pressed={motivo === x.chave} onClick={() => setMotivo(motivo === x.chave ? '' : x.chave)}>{x.rotulo} <b className="v3-num">{x.n}</b></button>)
            : dHoje.filtros.map((x) => <button key={x.chave} type="button" className="v3-ficha" data-tom={x.tom && x.n ? x.tom : undefined} aria-pressed={filtroDeHoje === x.chave} onClick={() => setFiltroDeHoje(x.chave)}>{x.rotulo} <b className="v3-num">{x.n}</b></button>)}
        </div>
        <div className="v3-fi-corpo">
          <div className="v3-fi-lista">
            {!corte.grupos.length ? <div className="v3-vazio"><b>{F.VAZIO[aba]}</b></div> : corte.grupos.map((g) => (
              <section key={g.chave} className="v3-tf-grupo">
                <h3 style={cor(aba === 'acao' ? COR_DO_MOTIVO[g.chave as F.Motivo] : undefined)}><i aria-hidden="true" />{g.rotulo}<span className="v3-num">{dados.grupos.find((x) => x.chave === g.chave)?.itens.length}</span></h3>
                <ul>{g.itens.map((d) => {
                  const marcada = marcadas.includes(d.id), data = dataDoCartao(d, f.modo), q = F.quando(data, hoje, f.modo), m = aba === 'acao' ? (g.chave as F.Motivo) : F.motivoDoDia(d, f.modo, hoje);
                  return (
                    <li key={d.id} className="v3-fi-lin" data-marcada={marcada ? '' : undefined}>
                      <input type="checkbox" checked={marcada} aria-label={`Marcar ${d.nome}`} onChange={() => undefined} onClick={(e) => marcar(d.id, !marcada, e.shiftKey)} />
                      <i className="v3-fi-marca" style={cor(COR_DO_MOTIVO[m])} title={d.operational_risk?.reason || F.rotuloDoMotivo(m)} aria-label={F.rotuloDoMotivo(m)} />
                      <Logo nome={d.clientes[0] || '?'} />
                      <button type="button" className="v3-pn-nome" title={`Abrir ${d.nome}`} onClick={() => abrirPeca(d.id)}><b>{titulo(d)}</b><span>{F.apoioDaLinha(d)}</span></button>
                      <BrutoDaLinha d={d} />
                      {arquivo.celula(d)}
                      <StatusDaLinha d={d} catalogo={statusDe.conteudo} fluxo={fluxos.dados?.fluxo?.boards?.[quadroDe.conteudo]} />
                      <span className="v3-fi-data" data-tom={q.tom || undefined}><b className="v3-num">{diaMes(data) || '—'}</b><small>{q.texto}</small></span>
                    </li>);
                })}</ul>
              </section>))}
            {corte.escondidas > 0 && <button type="button" className="v3-dm-link" onClick={() => setInteiro(true)}>Mostrar as outras {corte.escondidas}</button>}
            {inteiro && <button type="button" className="v3-dm-link" onClick={() => setInteiro(false)}>Mostrar menos</button>}
          </div>
          <aside className="v3-fi-lado" aria-label="Heitor sugere">
            <h3>Heitor sugere</h3>
            {!dados.semDono ? <p>Nenhuma peça sem responsável nesta fila.</p>
              : !sugestoes.length ? <p>{dados.semDono} sem responsável nesta fila, e a Coordenação não tem a quem sugerir agora.</p>
              : (<>
                <p>{dados.semDono} sem responsável nesta fila. A sugestão segue a carga da semana.</p>
                <ul>{sugestoes.slice(0, 6).map((s) => <li key={s.d.id}><span>{titulo(s.d)}</span><b>→ {s.nome}</b></li>)}</ul>
                {sugestoes.length > 6 && <p>e mais {sugestoes.length - 6}.</p>}
                {dono ? <button type="button" className="v3-botao" data-tipo="acao" disabled={Boolean(distribuindo)} onClick={() => void distribuir()}>{distribuindo ? `Distribuindo ${distribuindo}…` : `Distribuir assim (${sugestoes.length})`}</button> : <p>{F.SO_DONO}</p>}
              </>)}
          </aside>
        </div>
      </div>
      {arquivo.janela}
    </Janela>
  );
}
