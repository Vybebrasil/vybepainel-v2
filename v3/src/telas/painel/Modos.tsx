// PAINEL DE TRABALHO, os MODOS (inventário painel-de-trabalho.md §1.10). Aqui: o Fechamento do dia (o que foi
// finalizado hoje, o que segue em execução e os riscos que atravessam) e a Carga da semana (quem tem pendência).
// Nenhum dos dois grava. A Mesa de comando e o Modo Reunião estão em Mesa.tsx; os botões ficam aqui.
import type { CSSProperties } from 'react';
import { usePecas } from '../../dados/pecas';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import * as F from '../../regras/filaDoPainel.ts';
import { StatusDaLinha, useFluxos } from '../hoje/Controles';
import { abrirPeca, usePecaAberta } from '../peca/aberta';

const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });

export function Fechamento({ dados, aoFechar }: { dados: ReturnType<typeof F.fechamentoDoDia>; aoFechar: () => void }) {
  const { statusDe, quadroDe } = usePecas();
  const fluxos = useFluxos(), pecaAberta = usePecaAberta();
  if (pecaAberta) return null; // a gaveta da peça passa na frente; a janela volta quando ela fecha
  const lista = (itens: F.ComRisco[], vazio: string) => {
    const { aVista, mais } = F.cortarDoFechamento(itens);
    return !itens.length ? <p className="v3-dm-nota">{vazio}</p> : (<>
      <ul className="v3-md-lista">{aVista.map((d) => (
        <li key={d.id}><Logo nome={d.clientes[0] || '?'} />
          <button type="button" className="v3-pn-nome" title={`Abrir ${d.nome}`} onClick={() => abrirPeca(d.id)}><b>{d.nome}</b><span>{d.clientes[0] || 'Sem cliente'} · {d.responsaveis.map((n) => n.split(' ')[0]).join(', ') || 'sem responsável'}</span></button>
          <StatusDaLinha d={d} catalogo={statusDe.conteudo} fluxo={fluxos.dados?.fluxo?.boards?.[quadroDe.conteudo]} />
        </li>))}</ul>
      {mais && <p className="v3-dm-nota">{mais}</p>}
    </>);
  };
  return (
    <Janela titulo={dados.titulo} sub="leitura do contexto atual · não grava nada" aoFechar={() => { if (!document.querySelector('.v3-popover')) aoFechar(); }} largura={640}>
      <div className="v3-md">
        <div className="v3-md-leitura" title="Leitura do contexto atual">{dados.leitura.map(([n, rotulo]) => <span key={rotulo}><b className="v3-num">{n}</b>{rotulo}</span>)}</div>
        <section><h3 title="Clique numa peça para abrir">Em execução ao encerrar</h3>{lista(dados.emExecucao, F.VAZIO_DO_FECHAMENTO.execucao)}</section>
        <section><h3 title="Atraso ou bloqueio">Riscos que atravessam</h3>{lista(dados.riscos, F.VAZIO_DO_FECHAMENTO.riscos)}</section>
      </div>
    </Janela>
  );
}

// O bloco "Modos" da coluna de consulta da Semana.
export function BlocoDosModos({ carga, pessoasNoFiltro, alertas, dicaDaMesa, aoMesa, aoReuniao, aoFechamento, aoPessoa }: { carga: ReturnType<typeof F.cargaDaSemana>; pessoasNoFiltro: string[]; alertas: number; dicaDaMesa: string; aoMesa: () => void; aoReuniao: () => void; aoFechamento: () => void; aoPessoa: (id: string) => void }) {
  return (
    <section className="v3-folha v3-dm-bloco" aria-label="Modos">
      <h2>Modos</h2>
      <div className="v3-md-botoes">
        <button type="button" className="v3-ficha" aria-haspopup="dialog" title="O que foi finalizado hoje, o que segue em execução e os riscos que atravessam" onClick={aoFechamento}>Fechamento do dia</button>
        <button type="button" className="v3-ficha" aria-haspopup="dialog" title={dicaDaMesa} onClick={aoMesa}>Mesa de comando{alertas > 0 && <b className="v3-num">{alertas}</b>}</button>
        <button type="button" className="v3-ficha" aria-haspopup="dialog" title="A operação numa folha, para conduzir a reunião" onClick={aoReuniao}>Reunião</button>
      </div>
      <div className="v3-md-carga" role="group" aria-label="Carga da semana">
        <span>Carga da semana</span>
        {carga.length ? carga.map((p) => <button key={p.id} type="button" className="v3-ficha" style={cor()} aria-pressed={pessoasNoFiltro.includes(p.id)} title={`Filtrar pendências de ${p.nome}`} onClick={() => aoPessoa(p.id)}>{p.nome.split(' ')[0]} <b className="v3-num">{p.n}</b></button>)
          : <em>{F.SEM_PENDENCIAS}</em>}
      </div>
    </section>
  );
}
