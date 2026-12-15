// A coluna de consulta de Minhas tarefas: os três mini números e o mês, os compromissos, as aprovações por etapa e o
// WhatsApp. Cada bloco diz quando está lendo, quando falhou e quando está vazio.
import { AnimatePresence, motion } from 'motion/react';
import { useState, type CSSProperties } from 'react';
import { irPara } from '../../casca/rota';
import type { Aprovacoes } from '../../dados/aprovacoes';
import { useAgenda, usePendencias } from '../../dados/consultas';
import { mola } from '../../motor/movimento';
import { COR_DO_TIPO, ESPERA_LONGA_MIN, NOME_DO_TIPO, horaCurta, mesDoCalendario, meusCompromissos, nomeDoItem, passouDoLimite, secoesDeAprovacao, tempoParado, type DadosDeAprovacao, type Evento } from '../../regras/consulta.ts';
import { diaMes, somarDias, type Filtro } from '../../regras/fila.ts';
import { AGENTES, useFilaDosAgentes } from '../../dados/agentes';
import { useSessao } from '../../dados/sessao';
import { estadoDoViram, viram } from '../../regras/agentesMais.ts';
import { abrirAgente } from '../agentes/aberto';
import { abrirPeca } from '../peca/aberta';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });

// Uma linha que abre no lugar, com contagem e um sinal à direita.
function Abre({ rotulo, n, sinal, alerta, children }: { rotulo: string; n?: number; sinal?: string; alerta?: boolean; children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="v3-cq-abre" data-aberto={aberto ? '' : undefined}>
      <button type="button" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}><span>{rotulo}</span>{n != null && <b className="v3-num">{n}</b>}<small data-alerta={alerta ? '' : undefined}>{sinal}</small><i aria-hidden="true">›</i></button>
      <AnimatePresence initial={false}>{aberto && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={mola.assentar} style={{ overflow: 'hidden' }}><div className="v3-cq-dentro">{children}</div></motion.div>}</AnimatePresence>
    </div>
  );
}

// "Agentes viram" (inventário hoje-agencia-e-casca.md §1.9 e): os três primeiros da fila "Depende de você".
function AgentesViram() { const { pode, F, lendo, semLeitura } = useFilaDosAgentes(), s = useSessao(), dono = s.estado.fase === 'dentro' && Boolean(s.estado.pessoa.dono), V = viram(F, AGENTES, dono, Date.now()), estado = estadoDoViram({ pode, lendo, semLeitura, total: V.total });
  return (<section className="v3-folha v3-cq-bloco" aria-label="Agentes viram"><header><h2>Agentes viram</h2>{pode && <button type="button" className="v3-dm-link" onClick={() => irPara('agentes')}>{V.total ? `abrir · ${V.total}` : 'abrir'}</button>}</header>
    {estado ? <p className="v3-cq-estado">{estado}</p> : V.linhas.map((x) => <button key={x.id} type="button" className="v3-cq-item" onClick={() => { if (x.peca) abrirPeca(x.peca); else { abrirAgente(x.setor); irPara('agentes'); } }}><span><b>{x.titulo}</b><small>{x.sub}</small></span></button>)}
    {!estado && V.mais && <button type="button" className="v3-dm-link" onClick={() => irPara('agentes')}>{V.mais}</button>}</section>); }

export function Consulta({ hoje, nome, time, minis, aoFiltrar, aprovacoes, so, semPessoais, agencia }: {
  hoje: string; nome: string; time: string[]; minis: { hoje: number; amanha: number; semana: number }; aoFiltrar: (f: Filtro) => void;
  aprovacoes: { dados?: Aprovacoes; erro?: { message: string }; carregando: boolean };
  // No segundo desenho (a folha), a consulta mostra só os compromissos e o WhatsApp.
  so?: 'compromissos-e-whatsapp' | 'mes'; // 'mes': só o calendário (Criação); o dia abre a Agenda
  // No "ver como", somem as aprovações e o WhatsApp (são de quem olha, não de quem é visto).
  semPessoais?: boolean;
  // Na visão Agência (inventário hoje-agencia-e-casca.md §1.9): os mini números são da agência, a lista é a agenda de
  // hoje e o WhatsApp mostra só os clientes esperando; as aprovações ficam no número e no baralho.
  agencia?: { paradas: number; whatsapp: number; abaixoDe3: number; aoAbrir: (chave: 'paradas' | 'sem3') => void };
}) {
  const tudo = !so, soMes = so === 'mes';
  const agenda = useAgenda(hoje), pend = usePendencias();
  const eventos: Evento[] = agenda.dados?.agenda || [];
  const mes = mesDoCalendario(hoje, eventos);
  const [dia, setDia] = useState('');
  const [todos, setTodos] = useState<boolean | undefined>(undefined);
  const hm = new Date().toTimeString().slice(0, 5);
  const meus = agencia ? [] : meusCompromissos(eventos, nome, time, hoje, hm);
  // Dia escolhido no mês: os compromissos daquele dia. Sem dia: os da pessoa; se ela não tem nenhum, a agenda de hoje.
  const lista = dia ? eventos.filter((e) => e.dia === dia) : meus.length ? meus : eventos.filter((e) => e.dia === hoje);
  const tituloDaLista = dia ? `Agenda de ${diaMes(dia)}` : meus.length ? 'Compromissos' : 'Agenda de hoje';
  const rotuloDoDia = (e: Evento) => (e.dia === hoje ? 'hoje' : e.dia === somarDias(hoje, 1) ? 'amanhã' : diaMes(e.dia));
  const apr = aprovacoes.dados ? secoesDeAprovacao(aprovacoes.dados as DadosDeAprovacao, todos) : null;
  const paraVoce = pend.dados?.paraVoce || [], esperando = pend.dados?.atendimento?.clientesEsperando || [];

  return (
    <aside className="v3-cq" aria-label="Consulta">
      {(tudo || soMes) && <section className="v3-folha v3-cq-mes">
        {soMes ? null : agencia ? <div className="v3-cq-minis">
          <button type="button" data-alerta={agencia.paradas ? '' : undefined} onClick={() => agencia.aoAbrir('paradas')}><b className="v3-num">{agencia.paradas}</b>{agencia.paradas === 1 ? 'aprovação parada' : 'aprovações paradas'}</button>
          <div data-alerta={agencia.whatsapp ? '' : undefined}><b className="v3-num">{agencia.whatsapp}</b>no WhatsApp</div>
          <button type="button" onClick={() => agencia.aoAbrir('sem3')}><b className="v3-num">{agencia.abaixoDe3}</b>abaixo de 3 posts</button>
        </div> : <div className="v3-cq-minis">
          <button type="button" onClick={() => aoFiltrar('hoje')}><b className="v3-num">{minis.hoje}</b>hoje</button>
          <button type="button" onClick={() => aoFiltrar('semana')}><b className="v3-num">{minis.amanha}</b>amanhã</button>
          <button type="button" onClick={() => aoFiltrar('semana')}><b className="v3-num">{minis.semana}</b>na semana</button>
        </div>}
        <h2>{mes.titulo}</h2>
        <div className="v3-cq-grade" role="group" aria-label={`Dias de ${mes.titulo}`}>
          {['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => <small key={d}>{d}</small>)}
          {mes.celulas.map((c, i) => (c ? (
            <button key={c.dia} type="button" data-hoje={c.dia === hoje ? '' : undefined} data-passado={c.dia < hoje ? '' : undefined} data-tem={c.tipo ? '' : undefined} aria-pressed={dia === c.dia} style={cor(COR_DO_TIPO[c.tipo])}
              title={c.tipo ? `${c.n}: ${NOME_DO_TIPO[c.tipo]}` : String(c.n)} onClick={() => (soMes ? irPara('agenda') : setDia(dia === c.dia ? '' : c.dia))}>{c.n}</button>
          ) : <span key={`v${i}`} />))}
        </div>
        {mes.tipos.length > 0 && <p className="v3-cq-legenda">{mes.tipos.map((t) => <span key={t} style={cor(COR_DO_TIPO[t])}><i aria-hidden="true" />{NOME_DO_TIPO[t]}</span>)}</p>}
      </section>}

      {!soMes && <section className="v3-folha v3-cq-bloco">
        <header><h2>{tituloDaLista}</h2>{dia ? <button type="button" className="v3-ficha" onClick={() => setDia('')}>voltar</button> : <button type="button" className="v3-ficha" onClick={() => irPara('agenda')}>abrir</button>}</header>
        {agenda.erro && !agenda.dados ? <p className="v3-cq-estado">A agenda não veio. <button type="button" onClick={agenda.recarregar}>Tentar de novo</button></p>
          : !agenda.dados ? <p className="v3-cq-estado">Lendo a agenda</p>
          : !lista.length ? <p className="v3-cq-estado">{dia ? 'Nada marcado neste dia' : 'Nada marcado hoje'}</p>
          : <ul className="v3-cq-eventos" data-compacto={agencia ? '' : undefined}>
              {lista.slice(0, 5).map((e) => <li key={e.id} style={cor(COR_DO_TIPO[e.tipo || ''] || COR_DO_TIPO.outro)}><small>{[rotuloDoDia(e), horaCurta(e.inicio)].filter(Boolean).join(' · ')} · {NOME_DO_TIPO[e.tipo || ''] || 'Compromisso'}</small><b>{e.titulo || 'Sem título'}</b>{(e.local || e.cliente) && <span>{e.local || e.cliente}</span>}</li>)}
              {lista.length > 5 && <li className="v3-cq-mais">+ {lista.length - 5}</li>}
            </ul>}
      </section>}

      {tudo && !semPessoais && !agencia && <section className="v3-folha v3-cq-bloco">
        <header><h2>Aprovações</h2>{apr && <span className="v3-cq-aux">{apr.todos ? 'todas' : 'suas peças'}{apr.temCarteira && <> · <button type="button" aria-pressed={apr.todos} onClick={() => setTodos(!apr.todos)}>{apr.todos ? 'só meus' : 'todos'}</button></>}</span>}</header>
        {aprovacoes.erro && !aprovacoes.dados ? <p className="v3-cq-estado">{aprovacoes.erro.message || 'Não consegui ler as aprovações.'}</p>
          : !apr ? <p className="v3-cq-estado">Lendo as aprovações</p>
          : !apr.secoes.length ? <p className="v3-cq-estado">Nada esperando aprovação</p>
          : apr.secoes.map((s) => (
            <Abre key={s.chave} rotulo={s.rotulo} n={s.lista.length} sinal={tempoParado(s.maisParada)} alerta={s.passou}>
              {s.lista.slice(0, 6).map((i) => (
                <button key={`${i.tipo}${i.id}`} type="button" className="v3-cq-item" onClick={() => (i.tipo === 'planejamento' ? irPara('planejamentos') : abrirPeca(String(i.ref || i.id)))}>
                  <span>{nomeDoItem(i)}{i.cliente ? ` · ${i.cliente}` : ''}</span><small data-alerta={passouDoLimite(i) ? '' : undefined}>{tempoParado(i.horas)}</small>
                </button>))}
              {s.lista.length > 6 && <button type="button" className="v3-cq-item" onClick={() => irPara('conteudo')}><span>+ {s.lista.length - 6}</span></button>}
            </Abre>))}
      </section>}

      {!semPessoais && !soMes && <section className="v3-folha v3-cq-bloco">
        <header><h2>WhatsApp</h2><span className="v3-cq-aux">{pend.erro && !pend.dados ? 'sem leitura' : !pend.dados ? 'lendo' : agencia ? `${esperando.length} esperando` : plural(paraVoce.length, 'para você', 'para você')}</span></header>
        {pend.dados && !(agencia ? 0 : paraVoce.length) && !esperando.length && <p className="v3-cq-estado">{agencia ? 'Nenhum cliente esperando' : 'Ninguém esperando você'}</p>}
        {!agencia && paraVoce.length > 0 && <ul className="v3-cq-eventos">
          {paraVoce.slice(0, 4).map((p, i) => <li key={i}><small>{p.grupo || 'WhatsApp'}{p.sugestao ? ` · ${p.sugestao}` : ''}</small><b>{p.fato}</b>{p.prova && <span>{p.prova}</span>}</li>)}
          {paraVoce.length > 4 && <li className="v3-cq-mais">+ {paraVoce.length - 4}</li>}
        </ul>}
        {esperando.length > 0 && (
          <Abre rotulo="Clientes esperando" n={esperando.length} sinal={`${Math.max(...esperando.map((c) => c.minutos || 0))} min`} alerta={esperando.some((c) => (c.minutos || 0) >= ESPERA_LONGA_MIN)}>
            {esperando.slice(0, 4).map((c, i) => <div key={i} className="v3-cq-item"><span><b>{c.cliente}</b> · {c.texto}</span><small data-alerta={(c.minutos || 0) >= ESPERA_LONGA_MIN ? '' : undefined}>{c.minutos} min</small></div>)}
            {esperando.length > 4 && <div className="v3-cq-item"><span>+ {esperando.length - 4}</span></div>}
          </Abre>)}
      </section>}
      {agencia && !semPessoais && <AgentesViram />}
    </aside>
  );
}
