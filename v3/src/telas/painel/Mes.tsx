// PAINEL DE TRABALHO, vista MÊS: o mês inteiro numa folha. Cada dia diz quantas peças tem e quantas estão prontas; dia
// que já passou com peça aberta fica em alerta. A ficha abre a gaveta e se arrasta para outro dia; dia vazio cadastra.
// Inventário v3/inventario/painel-de-trabalho.md §1.6. Devolve a folha e a coluna (os dois filhos da grade do Painel).
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirCadastro, abrirSazonal } from '../../casca/criarEstado';
import { somarDias } from '../../regras/fila.ts';
import { irPara } from '../../casca/rota';
import { mudarData } from '../../dados/acoes';
import { useClientes } from '../../dados/clientes';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { chega } from '../../motor/movimento';
import { Filtro, Opcoes } from '../../pecas/Filtro';
import { Popover } from '../../pecas/Popover';
import { criarCarteira } from '../../regras/demandas.ts';
import type { Peca } from '../../regras/fila.ts';
import * as M from '../../regras/mes.ts';
import { concluida, type Filtros } from '../../regras/painel.ts';
import { abrirPeca } from '../peca/aberta';

const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const TIPO = 'application/x-vybe-peca';
const longo = (dia: string) => new Date(`${dia}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase());

function Ficha({ d }: { d: Peca }) {
  const dica = M.dicaDaFicha(d);
  return (
    <button type="button" className="v3-ms-ficha" data-feita={concluida(d) ? '' : undefined} style={cor(d.status_color)} draggable title={dica} aria-label={dica}
      onDragStart={(e) => { e.dataTransfer.setData(TIPO, d.id); e.dataTransfer.setData('text/plain', d.id); e.dataTransfer.effectAllowed = 'move'; }} onClick={(e) => { e.stopPropagation(); abrirPeca(d.id); }}>
      <i aria-hidden="true" /><span><b>{d.clientes[0] || 'Sem cliente'}</b> {M.tituloDaFicha(d)}</span>
    </button>
  );
}
// A lista do dia: abre pelo topo do dia e pelo "+N".
function ListaDoDia({ dia, itens, ancora, aoFechar }: { dia: string; itens: Peca[]; ancora: HTMLElement; aoFechar: () => void }) {
  return (
    <Popover ancora={ancora} aoFechar={aoFechar} rotulo={longo(dia)} largura={320}>
      <h3>{longo(dia)}<small>{M.resumoDoDia(itens)}</small></h3>
      {itens.map((d) => <button key={d.id} type="button" className="v3-popover-item" style={cor(d.status_color)} title={M.dicaDaFicha(d)} onClick={() => { aoFechar(); abrirPeca(d.id); }}><i aria-hidden="true" /><span className="v3-pn-venc"><b>{d.clientes[0] || 'Sem cliente'}</b> · {M.tituloDaFicha(d)}</span><em>{d.status}</em></button>)}
    </Popover>
  );
}

export function Mes({ f, setF, aoLinha }: { f: Filtros; setF: (muda: (f: Filtros) => Filtros) => void; aoLinha: (texto: string) => void }) {
  const { pecas, pronto, erro } = usePecas();
  const hoje = useHoje(), clientes = useClientes();
  const carteiraDe = useMemo(() => criarCarteira(clientes as { nome: string; responsavel?: string }[]), [clientes]);
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const [cliente, setCliente] = useState('');
  const [foraDoFeed, setForaDoFeed] = useState(false);
  const [sobre, setSobre] = useState(''), [gravando, setGravando] = useState('');
  const [aberto, setAberto] = useState<{ dia: string; ancora: HTMLElement } | null>(null);
  const fecharDia = useCallback(() => setAberto(null), []);
  const celulas = useRef(new Map<string, HTMLElement>());

  const r = useMemo<M.Recorte>(() => ({ carteira: f.carteira, pessoas: f.pessoas, status: f.status, soPendentes: f.soPendentes, modo: f.modo, cliente, foraDoFeed }), [f, cliente, foraDoFeed]);
  const itens = useMemo(() => M.itensDoMes(pecas, mes, r, carteiraDe), [pecas, mes, r, carteiraDe]);
  const dias = useMemo(() => M.diasDoMes(itens, mes, f.modo, hoje), [itens, mes, f.modo, hoje]);
  const semanas = useMemo(() => M.grade(mes), [mes]);
  const resumo = M.resumoDoMes(dias, mes), cabem = M.fichasQueCabem(semanas.length);
  const carteiras = M.carteirasDoMes(M.itensDoMes(pecas, mes, r, carteiraDe, { semCarteira: true }), carteiraDe);
  const semCliente = M.itensDoMes(pecas, mes, r, carteiraDe, { semCliente: true }), listaDeClientes = M.clientesDoMes(semCliente);
  const nFora = M.foraDoFeedNoMes(pecas, mes, r, carteiraDe);
  useEffect(() => { aoLinha(resumo.linha); }, [aoLinha, resumo.linha]);

  const soltar = async (e: DragEvent, destino: string) => {
    e.preventDefault(); setSobre('');
    const id = e.dataTransfer.getData(TIPO) || e.dataTransfer.getData('text/plain'), d = pecas.find((x) => x.id === id);
    if (!d || M.dataNoMes(d, f.modo) === destino) return;
    setGravando(destino);
    const falha = await mudarData(d, f.modo === 'prazo' ? 'prazo' : 'veiculacao', destino);
    setGravando('');
    if (falha) avisar(`Não foi possível mover a data: ${falha}`, { tipo: 'erro' });
  };
  const abrirDia = (dia: string, ancora?: HTMLElement | null) => { const a = ancora || celulas.current.get(dia); if (a) setAberto({ dia, ancora: a }); };
  const noMesAtual = mes === hoje.slice(0, 7);

  return (<>
    <motion.section className="v3-folha v3-ms-folha" variants={chega} aria-label={`Calendário de ${M.rotuloDoMes(mes)}`}>
      <div className="v3-fl-cab">
        <h2>{M.rotuloDoMes(mes)}<small>· {resumo.total} {resumo.total === 1 ? 'peça' : 'peças'}</small></h2>
        <span className="v3-dm-mes" role="group" aria-label="Trocar de mês"><button type="button" className="v3-ficha" aria-label="Mês anterior" title="Mês anterior" onClick={() => setMes(M.somarMes(mes, -1))}>‹</button><button type="button" className="v3-ficha" aria-label="Próximo mês" title="Próximo mês" onClick={() => setMes(M.somarMes(mes, 1))}>›</button>{!noMesAtual && <button type="button" className="v3-ficha" onClick={() => setMes(hoje.slice(0, 7))}>Hoje</button>}</span>
        <div className="v3-pn-abas" role="radiogroup" aria-label="Data de referência">{(['veiculacao', 'prazo'] as const).map((m) => <button key={m} type="button" className="v3-ficha" role="radio" aria-checked={f.modo === m} aria-pressed={f.modo === m} onClick={() => setF((x) => ({ ...x, modo: m }))}>{m === 'prazo' ? 'Prazo' : 'Veiculação'}</button>)}</div>
        <Filtro nome="" valor={cliente || f.carteira !== 'all' ? M.rotuloDoRecorte(cliente, f.carteira) : ''} vazio="Todos os clientes" largura={280} dica={`Escolher ou buscar cliente (${listaDeClientes.length} com atividade)`}>
          {(fechar) => (<><h3>Cliente</h3>
            <button type="button" className="v3-popover-item" aria-current={!cliente} onClick={() => { setCliente(''); fechar(); }}><b>Todos os clientes</b><em>{semCliente.length}</em></button>
            <Opcoes itens={listaDeClientes} texto={(c) => c.nome}>{(c) => <button key={c.nome} type="button" className="v3-popover-item" aria-current={cliente === c.nome} onClick={() => { setCliente(cliente === c.nome ? '' : c.nome); fechar(); }}>{c.nome}<em>{cliente === c.nome ? '✓' : c.n}</em></button>}</Opcoes>
            {!listaDeClientes.length && <p>Nenhum cliente encontrado.</p>}</>)}
        </Filtro>
      </div>
      <div className="v3-ms-sem" aria-hidden="true">{M.DIAS.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="v3-ms-grade" style={{ ['--linhas' as string]: semanas.length }}>
        {!pronto && !erro ? <div className="v3-vazio v3-ms-carga"><b>Carregando o mês…</b></div> : semanas.flat().map((dia, i) => {
          if (!dia) return <span key={`f${i}`} className="v3-ms-dia" data-fora="" aria-hidden="true" />;
          const d = dias.get(dia)!, mais = M.maisDoDia(d.total, Math.min(cabem, d.total, M.FICHAS_NO_DIA));
          return (
            <div key={dia} ref={(el) => { if (el) celulas.current.set(dia, el); else celulas.current.delete(dia); }} className="v3-ms-dia" role="group" aria-label={`${Number(dia.slice(8))} de ${M.nomeDoMes(mes)}`}
              data-hoje={d.hoje ? '' : undefined} data-venceu={d.venceu ? '' : undefined} data-vazio={d.total ? undefined : ''} data-sobre={sobre === dia ? '' : undefined} data-gravando={gravando === dia ? '' : undefined}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (sobre !== dia) setSobre(dia); }} onDragLeave={() => setSobre((v) => (v === dia ? '' : v))} onDrop={(e) => void soltar(e, dia)}>
              <button type="button" className="v3-ms-topo" aria-label={d.fala} title={d.total ? 'Ver as peças deste dia' : 'Cadastrar neste dia'} onClick={(e) => (d.total ? abrirDia(dia, e.currentTarget) : abrirCadastro(f.modo === 'prazo' ? { board: 'producao', client: cliente || undefined, prazo: dia, veic: somarDias(dia, 7) } : { board: 'producao', client: cliente || undefined, veic: dia }))}>
                <b className="v3-num">{Number(dia.slice(8))}</b>{d.hoje && <small>hoje</small>}{d.conta && <em className="v3-num">{d.conta}</em>}
                {d.total > 0 && <i aria-hidden="true" style={{ ['--v' as string]: `${d.pct}%` }} />}
              </button>
              {d.itens.slice(0, cabem).map((x) => <Ficha key={x.id} d={x} />)}
              {mais && <button type="button" className="v3-ms-mais" title={mais.dica} onClick={(e) => abrirDia(dia, e.currentTarget)}>{mais.texto}</button>}
            </div>);
        })}
      </div>
      <AnimatePresence>{aberto && dias.get(aberto.dia)?.itens.length ? <ListaDoDia key={aberto.dia} dia={aberto.dia} itens={dias.get(aberto.dia)!.itens} ancora={aberto.ancora} aoFechar={fecharDia} /> : null}</AnimatePresence>
    </motion.section>

    <motion.aside className="v3-fl-lado v3-pn-lado" variants={chega} aria-label="Consulta do mês">
      <div className="v3-borda-luz v3-acao" aria-label="O mês até aqui">
        <div className="v3-borda-luz-dentro v3-guia">
          <small>Heitor · o mês até aqui</small>
          <div className="v3-guia-frase">{resumo.laranja.numero != null && <b className="v3-guia-num v3-num">{resumo.laranja.numero}</b>}<b>{resumo.laranja.titulo}</b></div>
          <p className="v3-fl-apoio">{resumo.laranja.apoio}</p>
          <span className="v3-fl-botoes">
            {resumo.vencidas
              ? <><button type="button" className="v3-botao" data-tipo="claro" onClick={() => setF((x) => ({ ...x, soPendentes: true, status: '' }))}>{resumo.laranja.botoes[0]}</button><button type="button" className="v3-botao" title="Abre o dia mais antigo com peça aberta" onClick={() => abrirDia(resumo.primeiroVencido)}>Dia mais antigo</button></>
              : <button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrirCadastro({ board: 'producao', client: cliente || undefined })}>Cadastrar</button>}
          </span>
        </div>
      </div>
      <section className="v3-folha v3-dm-bloco">
        <h2>Carteiras<small>peças no mês</small></h2>
        <div className="v3-ms-carteiras" role="radiogroup" aria-label="Carteira">
          {carteiras.map((c) => { const on = c.id === 'all' ? f.carteira === 'all' && !cliente : f.carteira === c.id; return (
            <button key={c.id} type="button" role="radio" aria-checked={on} title={on && c.id !== 'all' ? 'Voltar para todos os clientes' : c.dica} onClick={() => { setCliente(''); setF((x) => ({ ...x, carteira: on ? 'all' : c.id })); }}>
              <span>{c.nome}</span><i aria-hidden="true" data-carteira={c.id} style={{ ['--v' as string]: `${c.pct}%` }} /><b className="v3-num">{c.n}</b>
            </button>); })}
        </div>
      </section>
      {nFora > 0 && (
        <section className="v3-folha v3-dm-bloco">
          <h2>Fora do feed</h2>
          <button type="button" className="v3-ms-linha" role="switch" aria-checked={foraDoFeed} title={foraDoFeed ? 'Esconder de novo as solicitações que não vão para o feed' : 'Mostrar mesmo assim no calendário'} onClick={() => setForaDoFeed((v) => !v)}>{M.textoForaDoFeed(nFora, foraDoFeed)}</button>
        </section>)}
      <section className="v3-folha v3-dm-bloco">
        <h2>Abrir</h2>
        <button type="button" className="v3-ms-linha" title="Abrir a esteira de solicitações" onClick={() => irPara('demandas')}><b>A esteira do mês</b> ›</button>
        <button type="button" className="v3-ms-linha" title="O calendário sazonal: as datas do ano, para cadastrar" onClick={() => abrirSazonal()}><b>Datas comemorativas</b> ›</button>
        <a className="v3-ms-linha" href="/anterior" title="O cadastro do cliente ainda abre na versão anterior"><b>Cliente master</b> · o cadastro do cliente ↗</a>
      </section>
    </motion.aside>
  </>);
}
