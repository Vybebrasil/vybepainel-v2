// A agenda do topo (abrirDaDireita('agenda'), vybe-mundo.js:4795): os próximos compromissos (hoje e os sete dias
// seguintes, a janela que o painel carrega) e o caminho para a agenda completa.
import { AnimatePresence } from 'motion/react';
import { useRef, useState } from 'react';
import { useAgenda } from '../dados/consultas';
import { useHoje } from '../dados/relogio';
import { Popover } from '../pecas/Popover';
import { COR_DO_TIPO, NOME_DO_TIPO, horaCurta } from '../regras/consulta.ts';
import { diaMes, somarDias } from '../regras/fila.ts';
import { irPara } from './rota';

const IC = '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>';
export function AgendaDoTopo() {
  const hoje = useHoje(), botao = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const agenda = useAgenda(hoje);
  const eventos = (agenda.dados?.agenda || []).filter((e) => e.dia >= hoje).sort((a, b) => `${a.dia}${a.inicio || ''}`.localeCompare(`${b.dia}${b.inicio || ''}`));
  const dias = [...new Set(eventos.map((e) => e.dia))];
  const rotulo = (dia: string) => (dia === hoje ? 'Hoje' : dia === somarDias(hoje, 1) ? 'Amanhã' : `${new Date(`${dia}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long' })}, ${diaMes(dia)}`);
  return (<>
    <button ref={botao} type="button" className="v3-topo-ferr" aria-haspopup="dialog" aria-expanded={aberto} aria-label="Agenda" title="Agenda" onClick={() => setAberto((v) => !v)}><svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IC }} /></button>
    <AnimatePresence>{aberto && botao.current && (
      <Popover ancora={botao.current} aoFechar={() => setAberto(false)} rotulo="Agenda" largura={360}>
        <div className="v3-sino">
          <header><div><h3>Agenda</h3><small>{agenda.erro && !agenda.dados ? 'a agenda não veio' : !agenda.dados ? 'lendo' : eventos.length ? `${eventos.length} nos próximos dias` : 'nada marcado'}</small></div>
            {agenda.erro && !agenda.dados && <button type="button" className="v3-ficha" onClick={agenda.recarregar}>Tentar de novo</button>}</header>
          <div className="v3-sino-corpo">
            {agenda.dados && !eventos.length && <div className="v3-sino-vazio"><b>Nada marcado</b><p>Captações e reuniões dos próximos sete dias aparecem aqui.</p></div>}
            {dias.map((dia) => (<div key={dia}><h4>{rotulo(dia)}</h4><ul>{eventos.filter((e) => e.dia === dia).map((e) => (
              <li key={e.id} style={{ ['--cor' as string]: COR_DO_TIPO[e.tipo || ''] || COR_DO_TIPO.outro }}><div><b><i className="v3-agenda-cor" aria-hidden="true" />{e.titulo || 'Sem título'}</b><small>{[horaCurta(e.inicio), NOME_DO_TIPO[e.tipo || ''] || 'Compromisso', e.local || e.cliente].filter(Boolean).join(' · ')}</small></div></li>))}</ul></div>))}
          </div>
          <button type="button" className="v3-popover-item" onClick={() => { setAberto(false); irPara('agenda'); }}>Abrir a agenda completa →</button>
        </div>
      </Popover>)}</AnimatePresence>
  </>);
}
