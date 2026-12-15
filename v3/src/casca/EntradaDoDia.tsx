// A entrada de depois do login (entradaHtml e mostrarEntrada, vybe-mundo.js:2634-2722): aparece uma vez, quando a pessoa
// acabou de entrar. Data e saudação, a faixa laranja do VYBES, as três linhas Agora / Depois / Seguir, três números,
// Continuar (a última coisa aberta) e a agenda do dia. Cada botão fecha a entrada e leva ao destino; Esc fecha.
import { motion } from 'motion/react';
import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useAprovacoes } from '../dados/aprovacoes';
import { useClientes } from '../dados/clientes';
import { useAgenda } from '../dados/consultas';
import { usePecas } from '../dados/pecas';
import { useHoje } from '../dados/relogio';
import type { Pessoa } from '../dados/sessao';
import { cascata, chega, mola } from '../motor/movimento';
import { numerosDaAgencia } from '../regras/agencia.ts';
import { TIPO_CONTINUAR, chaveDoContinuar, entradaDoDia, estadoDoEvento, lerContinuar, quandoAbriu, type Acao } from '../regras/entrada.ts';
import { montarDia } from '../regras/fila.ts';
import { filaDecidir } from '../regras/portoes.ts';
import { acharPessoa } from '../telas/hoje/pessoaDoDia';
import { abrirPeca } from '../telas/peca/aberta';
import { irPara } from './rota';

export function EntradaDoDia({ pessoa, dono, aoFechar }: { pessoa: Pessoa; dono: boolean; aoFechar: () => void }) {
  const { pecas, pessoas, pronto } = usePecas();
  const cadastro = useClientes(), aprovacoes = useAprovacoes(), hoje = useHoje(), agenda = useAgenda(hoje);
  const eu = useMemo(() => acharPessoa(pessoa.nome, pessoas), [pessoa.nome, pessoas]);
  const dia = useMemo(() => (pronto && eu ? montarDia(pecas, [eu], hoje) : null), [pronto, eu, pecas, hoje]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const N = useMemo(() => { try { return dono && pronto ? numerosDaAgencia(pecas.filter((d) => d.origem === 'conteudo'), cadastro, pessoas) : null; } catch { return null; } }, [dono, pronto, pecas, cadastro, pessoas, hoje]);
  const fila = useMemo(() => filaDecidir(aprovacoes.dados?.pecas || [], pecas), [aprovacoes.dados, pecas]);
  const r = !pronto ? null : dia ? { semFila: false, atrasadas: dia.atrasadas.length, paraHoje: dia.deHoje.length, feitasHoje: dia.feitasHoje, totalHoje: dia.deHoje.length + dia.feitasHoje } : { semFila: true, atrasadas: 0, paraHoje: 0, feitasHoje: 0, totalHoje: 0 };
  const E = entradaDoDia({ dono, N, r, aprovacoes: aprovacoes.dados ? fila.length : null, falhouAprovacoes: Boolean(aprovacoes.erro && !aprovacoes.dados), maisAntigaH: Math.max(0, ...fila.map((x) => x.a.horas || 0)), decidir: fila.length });
  const continuar = useMemo(() => { try { return lerContinuar(localStorage.getItem(chaveDoContinuar(pessoa.id))); } catch { return null; } }, [pessoa.id]);
  const agora = new Date(), h = agora.getHours(), hm = agora.toTimeString().slice(0, 5);
  const doDia = agenda.dados?.agenda ? agenda.dados.agenda.filter((e) => e.dia === hoje).sort((a, b) => (a.inicio || '').localeCompare(b.inicio || '')) : null;
  const fazer = (acao: Acao) => {
    aoFechar();
    if (acao === 'continuar') { if (continuar && (continuar.tipo === 'peca' || continuar.tipo === 'demanda')) abrirPeca(continuar.alvo); else if (continuar) irPara(continuar.tipo === 'planejamento' ? 'planejamentos' : 'clientes'); }
    else if (acao === 'tarefas') irPara('tarefas');
    else if (acao === 'aprovacoes') irPara('conteudo');
    else { if (dono) { try { localStorage.setItem('vybe.mundo.visaoHoje', 'agencia'); } catch { /* fica nesta tela */ } } irPara('hoje'); }
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); aoFechar(); } };
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla);
  }, [aoFechar]);

  return createPortal(
    <motion.section className="v3-eb" role="dialog" aria-modal="true" aria-label="Entrada do Vybe OS" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
      <motion.div className="v3-eb-caixa" variants={cascata(0.06, 0.08)} initial="fora" animate="dentro">
        <motion.header variants={chega}>
          <small>{agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })}</small>
          <h1>{h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}{pessoa.nome ? `, ${pessoa.nome.split(' ')[0]}` : ''}</h1>
          <button type="button" className="v3-janela-x" aria-label="Fechar a entrada" title="Fechar (Esc)" onClick={aoFechar}>×</button>
        </motion.header>
        <motion.div className="v3-borda-luz v3-acao" variants={chega}>
          <div className="v3-borda-luz-dentro v3-eb-faixa"><i aria-hidden="true">V</i><b>{E.frase}</b><motion.button type="button" className="v3-botao" data-tipo="claro" autoFocus whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => fazer(E.botao.acao)}>{E.botao.rotulo}</motion.button></div>
        </motion.div>
        {E.linhas.length > 0 && (
          <motion.div className="v3-vidro v3-eb-linhas" variants={chega}>
            {E.linhas.map((l) => <button key={l.q} type="button" onClick={() => fazer(l.acao)}><span className="v3-tf-quando" data-q={l.q}>{l.q}</span><span><b>{l.forte}</b>{l.resto}</span><small>{l.aux}</small></button>)}
          </motion.div>
        )}
        <motion.div className="v3-eb-nums" variants={chega}>
          <button type="button" className="v3-vidro" onClick={() => fazer('hoje')}><small>Hoje</small><b data-tom={E.numeros.hoje.perigo ? 'perigo' : undefined}>{E.numeros.hoje.valor}</b><span>{E.numeros.hoje.sub}</span></button>
          <button type="button" className="v3-vidro" onClick={() => fazer('tarefas')}><small>Minhas tarefas</small><b>{E.numeros.tarefas.valor}<em>{E.numeros.tarefas.de}</em></b>{E.numeros.tarefas.barra != null && <i className="v3-eb-barra" aria-hidden="true"><u style={{ width: `${E.numeros.tarefas.barra}%` }} /></i>}<span>{E.numeros.tarefas.sub}</span></button>
          <button type="button" className="v3-vidro" onClick={() => fazer('aprovacoes')}><small>Aprovações</small><b>{E.numeros.aprovacoes.valor}</b><span>{E.numeros.aprovacoes.sub}</span></button>
        </motion.div>
        <motion.div className="v3-eb-baixo" variants={chega}>
          <section className="v3-vidro" aria-label="Continuar">
            <div><h2>Continuar</h2><small>{continuar ? quandoAbriu(continuar.quando) : 'nada aberto ainda'}</small></div>
            {continuar ? <><p><b>{continuar.rotulo}</b><small>{[continuar.cliente && continuar.tipo !== 'cliente' ? continuar.cliente : '', continuar.total ? `${continuar.feitas || 0} de ${continuar.total} ${continuar.conta || ''}` : continuar.sub || TIPO_CONTINUAR[continuar.tipo]].filter(Boolean).join(' · ')}</small></p>
              <button type="button" className="v3-botao" onClick={() => fazer('continuar')}>Continuar</button></> : <p className="v3-eb-vazio">O último que você abrir aparece aqui.</p>}
          </section>
          <section className="v3-vidro" aria-label="Agenda do dia">
            <div><h2>Agenda</h2><small>{doDia ? `${doDia.length} hoje` : 'lendo'}</small></div>
            {doDia?.length ? doDia.slice(0, 5).map((e) => { const st = estadoDoEvento(e, hm); return <p key={e.id} className="v3-eb-ag" data-passou={st === 'feita' ? '' : undefined}><b>{e.inicio || 'dia'}</b><span>{e.titulo || 'Sem título'}{e.cliente ? ` · ${e.cliente}` : ''}</span>{st && <em data-agora={st === 'agora' ? '' : undefined}>{st}</em>}</p>; })
              : <p className="v3-eb-vazio">{doDia ? 'Nada marcado hoje' : 'Lendo a agenda'}</p>}
          </section>
        </motion.div>
      </motion.div>
    </motion.section>, document.body);
}
