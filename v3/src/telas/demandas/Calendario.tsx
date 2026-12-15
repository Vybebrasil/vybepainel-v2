// O calendário das demandas (inventário demandas.md §1.7 e §3.4): o mês de domingo a sábado, até duas fichas por dia
// ("+ N neste dia" abre o resto), arrastar para outro dia grava a data do modo ativo, e a coluna do dia escolhido,
// das sem data e da legenda. Diferenças para o sistema atual: a ficha abre a gaveta (o cartão rápido não foi refeito)
// e arrastar tem Desfazer.
import { AnimatePresence } from 'motion/react';
import { useCallback, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { mudarData } from '../../dados/acoes';
import { Logo } from '../../pecas/Logo';
import { Popover } from '../../pecas/Popover';
import type { Peca } from '../../regras/fila.ts';
import * as R from '../../regras/demandas.ts';
import { abrirPeca } from '../peca/aberta';

const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const TIPO = 'application/x-vybe-demanda';
const arrastar = (e: DragEvent, id: string) => { e.dataTransfer.setData(TIPO, id); e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; };

function Ficha({ d, dica }: { d: Peca; dica: string }) {
  return <button type="button" className="v3-dm-cal-ficha" style={cor(d.status_color)} draggable onDragStart={(e) => arrastar(e, d.id)} title={`${d.nome} · ${d.clientes[0] || 'sem cliente'} · ${d.status} · ${dica}`} onClick={(e) => { e.stopPropagation(); abrirPeca(d.id); }}><i aria-hidden="true" /><span>{d.nome}</span></button>;
}
function MaisDoDia({ dia, lista }: { dia: string; lista: Peca[] }) {
  const botao = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);
  return (<>
    <button ref={botao} type="button" className="v3-dm-cal-mais" title={`Ver as ${lista.length} deste dia`} aria-haspopup="dialog" aria-expanded={aberto} onClick={(e) => { e.stopPropagation(); setAberto((v) => !v); }}>+ {lista.length - 1} neste dia</button>
    <AnimatePresence>{aberto && botao.current && (
      <Popover ancora={botao.current} aoFechar={fechar} rotulo={R.tituloDoDia(dia, true)} largura={280}>
        <h3>{R.tituloDoDia(dia, true)}<small>{lista.length} {lista.length === 1 ? 'solicitação' : 'solicitações'}</small></h3>
        {lista.map((d) => <button key={d.id} type="button" className="v3-popover-item" style={cor(d.status_color)} onClick={() => { fechar(); abrirPeca(d.id); }}><i aria-hidden="true" />{d.nome}<em>{d.clientes[0] || ''}</em></button>)}
      </Popover>)}</AnimatePresence>
  </>);
}

export function Calendario({ itens, modo, hoje, mes, dia, aoDia }: { itens: Peca[]; modo: R.ModoDeData; hoje: string; mes: string; dia: string; aoDia: (d: string) => void }) {
  const porDia = R.itensPorDia(itens, modo), semanas = R.gradeDoMes(mes);
  const [sobre, setSobre] = useState(''), [gravando, setGravando] = useState('');
  const soltar = async (e: DragEvent, destino: string) => {
    e.preventDefault(); setSobre('');
    const id = e.dataTransfer.getData(TIPO) || e.dataTransfer.getData('text/plain'), d = itens.find((x) => x.id === id);
    if (!d || R.dataDe(d, modo) === destino) return;
    setGravando(destino);
    const falha = await mudarData(d, R.campoDoModo(modo), destino);
    setGravando('');
    if (falha) avisar(`Não foi possível mover a data: ${falha}`, { tipo: 'erro' });
  };
  return (
    <div className="v3-dm-cal" role="grid" aria-label={`Calendário de ${R.rotuloDoMes(mes)}`} style={{ ['--semanas' as string]: semanas.length }}>
      <div className="v3-dm-cal-cab" role="row">{R.DIAS_DA_GRADE.map((n) => <span key={n} role="columnheader">{n}</span>)}</div>
      {semanas.map((s) => (
        <div key={s[0].dia} className="v3-dm-cal-sem" role="row">
          {s.map(({ dia: iso, fora }) => {
            const lista = porDia.get(iso) || [], { fichas, mais } = R.fichasDoDia(lista);
            return (
              <div key={iso} role="gridcell" tabIndex={0} className="v3-dm-cal-dia" data-fora={fora ? '' : undefined} data-hoje={iso === hoje ? '' : undefined} data-escolhido={iso === dia ? '' : undefined} data-sobre={sobre === iso ? '' : undefined} data-gravando={gravando === iso ? '' : undefined}
                aria-label={`${R.tituloDoDia(iso, true)}, ${R.contaDoDia(lista.length)}`} aria-selected={iso === dia}
                onClick={() => aoDia(iso)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aoDia(iso); } }}
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (sobre !== iso) setSobre(iso); }} onDragLeave={() => setSobre((v) => (v === iso ? '' : v))} onDrop={(e) => void soltar(e, iso)}>
                <b className="v3-num">{Number(iso.slice(8))}</b>
                {fichas.map((d) => <Ficha key={d.id} d={d} dica="arraste para mover a data" />)}
                {mais > 0 && <MaisDoDia dia={iso} lista={lista} />}
              </div>);
          })}
        </div>))}
    </div>
  );
}

export function LadoDoCalendario({ itens, modo, dia }: { itens: Peca[]; modo: R.ModoDeData; dia: string }) {
  const doDia = R.itensPorDia(itens, modo).get(dia) || [], semData = R.semDataDe(itens, modo), legenda = R.legenda(itens);
  return (<>
    <section className="v3-folha v3-dm-bloco">
      <h2>{R.tituloDoDia(dia)}<small>{R.contaDoDia(doDia.length)}</small></h2>
      {doDia.length ? <ul className="v3-dm-cal-lista">{doDia.map((d) => (
        <li key={d.id}><button type="button" onClick={() => abrirPeca(d.id)}><Logo nome={d.clientes[0] || '?'} /><span><b>{d.nome}</b> · {d.clientes[0] || 'sem cliente'}<small style={cor(d.status_color)}><i aria-hidden="true" />{d.status}</small></span></button></li>))}</ul>
        : <p className="v3-dm-nota">Nada com data neste dia.</p>}
    </section>
    <section className="v3-folha v3-dm-bloco">
      <h2>Sem data<small>{semData.length}</small></h2>
      {semData.length ? <div className="v3-dm-cal-sem-data">{semData.map((d) => <Ficha key={d.id} d={d} dica="arraste para um dia para dar a data" />)}</div> : <p className="v3-dm-nota">Toda demanda aberta tem data.</p>}
    </section>
    <section className="v3-folha v3-dm-bloco">
      <h2>Legenda</h2>
      <div className="v3-dm-legenda">{legenda.map((l) => <span key={l.status} style={cor(l.cor)}><i aria-hidden="true" />{l.status}</span>)}</div>
    </section>
  </>);
}
