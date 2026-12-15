// RADAR DAS PEÇAS (rota `radar`; o painel antigo da Direção de arte, inventário v3/inventario/direcao-de-arte.md §4 a
// §7.1): a cabeça com três números, a barra de controles (janela, período, data de referência e pessoa), quem está
// carregando o quê, a mesa de comando de hoje com a fila de cada cartão, o mapa dos dias e a fila do dia. As contas
// são as do sistema atual (regras/radar.ts). O estado da tela não é guardado: cada entrada começa na semana, pelo
// prazo, com toda a célula, como no sistema atual.
import { motion } from 'motion/react';
import { useCallback, useMemo, useState, type CSSProperties } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { atualizarPecas, gravarNaPeca, tirarDaLista, usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega, mola } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import { semGrito, type Peca } from '../../regras/fila.ts';
import { DIAS_NO_ARQUIVO, corpoArquivar, corpoRestaurar } from '../../regras/peca.ts';
import * as R from '../../regras/radar.ts';
import { DataDaLinha, DonoDaLinha } from '../hoje/Controles';
import { abrirPeca, usePecaAberta } from '../peca/aberta';
import { Atividade, Execucao, Saude } from './Celula';
import { MesaPlano } from './MesaPlano';
import '../telas.css';
import '../demandas/demandas.css';
import './direcao.css';
import './radar.css';

const cor = (c?: string) => (c ? ({ '--cor': c } as CSSProperties) : undefined);
const iniciais = (nome: string) => R.primeiro(nome).slice(0, 2).toUpperCase();
const PERIODOS: [R.Periodo, string][] = [['day', 'Dia'], ['week', 'Semana'], ['month', 'Mês']];
const REFERENCIAS: [R.Referencia, string][] = [['prazo', 'Prazo'], ['veiculacao', 'Veiculação']];
type Aba = 'fila' | 'execucao' | 'saude' | 'atividade';
const ABAS: [Aba, string, string][] = [['fila', 'Fila do dia', 'As entregas do dia em foco, na ordem de prioridade'], ['execucao', 'Execução', 'Controle de execução: o check-in de cada peça do dia'], ['saude', 'Saúde', 'Saúde da célula: capacidade e disciplinas'], ['atividade', 'Atividade', 'Atividade da célula: movimentações e produtividade']];

export default function Radar() {
  const { pecas, pessoas, pronto } = usePecas(), hoje = useHoje(), aberta = usePecaAberta();
  const [e, setE] = useState<R.Estado>(R.ESTADO_INICIAL);
  const [fila, setFila] = useState('');
  const [aba, setAba] = useState<Aba>('fila');
  const [mesa, setMesa] = useState('');
  const fecharMesa = useCallback(() => setMesa(''), []);
  const { estado } = useSessao(), admin = estado.fase === 'dentro' && Boolean(estado.pessoa.admin);
  // Arquivar pela fila do comando (só admin; removerPeca, vybe-peca.js:112): sai das listas e volta pelo Desfazer.
  const arquivar = async (d: Peca) => {
    const motivo = await perguntar({ titulo: `Arquivar “${d.nome}”?`, texto: `Ela sai das listas e fica no arquivo por ${DIAS_NO_ARQUIVO} dias, de onde volta com um clique.`, confirmar: 'Arquivar', perigo: true, campo: { dica: 'Por que está arquivando? (opcional, fica no histórico)' } });
    if (motivo === null) return;
    try {
      await gravarNaPeca(corpoArquivar(d.id, motivo)); tirarDaLista(d.id);
      avisar(`“${d.nome}” foi para o arquivo`, { ms: 12000, desfazer: () => { void gravarNaPeca(corpoRestaurar(d.id)).then(() => { avisar('✓ Atividade restaurada'); void atualizarPecas(); }).catch((e) => avisar(`Não foi possível restaurar: ${mensagemDe(e)}`, { tipo: 'erro' })); } });
    } catch (e) { avisar(`Não foi possível arquivar: ${mensagemDe(e)}`, { tipo: 'erro' }); }
  };
  const Q = useMemo(() => R.montarRadar(pecas, pessoas, e, hoje), [pecas, pessoas, e, hoje]);
  const numeros = R.numerosDaCabeca(Q, e), cabeca = R.cabecaDaFila(Q), cartao = Q.comando.find((c) => c.chave === fila), F = cartao ? R.filaDoComando(cartao.itens, hoje) : null;
  const nadaNoComando = Q.comando.every((c) => !c.itens.length);
  const cliente = (d: Peca) => (d.cliente || '').split(',')[0].trim();
  const selos = (d: Peca) => { const esc = R.escalada(d, e.ref, hoje); return (<>
    <em>{R.formatoDe(d)}</em><span className="v3-selo" style={cor(d.status_color)}><i aria-hidden="true" />{d.status}</span>{esc.rotulo && <em data-tom="perigo" title={`${esc.atraso} dias em atraso · ${esc.noStatus} dias no status`}>{esc.rotulo.toLowerCase()}</em>}
  </>); };

  return (
    <motion.section className="v3-rd" variants={cascata()} initial="fora" animate="dentro" aria-label="Radar das peças">
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div><h1>Radar das peças</h1><small>Direção de arte · produtividade da célula criativa</small></div>
        <div className="v3-rd-nums">{numeros.map((x) => <span key={x.rotulo} data-tom={x.tom || undefined}><b className="v3-num">{x.n}</b>{x.rotulo}</span>)}<button type="button" className="v3-ficha" title="Voltar para a tela da Direção de arte" onClick={() => irPara('direcao')}>Direção de arte</button></div>
      </motion.header>

      <motion.section className="v3-rd-barra" variants={chega} aria-label="Controles da Direção de arte">
        <span className="v3-rd-janela">
          <button type="button" className="v3-ficha" title={R.tituloDeAndar(e.periodo, -1)} aria-label={R.tituloDeAndar(e.periodo, -1)} onClick={() => setE((x) => ({ ...x, n: x.n - 1, dia: '' }))}>‹</button>
          <b data-agora={Q.j.atual || undefined}>{Q.j.rotulo}</b>
          <button type="button" className="v3-ficha" title={R.tituloDeAndar(e.periodo, 1)} aria-label={R.tituloDeAndar(e.periodo, 1)} onClick={() => setE((x) => ({ ...x, n: x.n + 1, dia: '' }))}>›</button>
          {!Q.j.atual && <button type="button" className="v3-ficha" title={R.tituloDoHoje(e.periodo)} onClick={() => setE((x) => ({ ...x, n: 0, dia: '' }))}>Hoje</button>}
        </span>
        <div className="v3-seg" role="group" aria-label="Janela de planejamento">{PERIODOS.map(([id, nome]) => <button key={id} type="button" aria-pressed={e.periodo === id} onClick={() => setE((x) => ({ ...x, periodo: id, n: 0, dia: '' }))}>{e.periodo === id && <motion.span layoutId="rd-periodo" className="v3-seg-marca" transition={mola.deslizar} />}<span>{nome}</span></button>)}</div>
        <div className="v3-seg" role="group" aria-label="Data de referência">{REFERENCIAS.map(([id, nome]) => <button key={id} type="button" aria-pressed={e.ref === id} onClick={() => setE((x) => ({ ...x, ref: id, dia: '' }))}>{e.ref === id && <motion.span layoutId="rd-ref" className="v3-seg-marca" transition={mola.deslizar} />}<span>{nome}</span></button>)}</div>
        <span className="v3-rd-pessoa">{Q.escolhida ? (<><i aria-hidden="true">{iniciais(Q.escolhida.nome)}</i><b>{R.primeiro(Q.escolhida.nome)}</b><button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={() => setMesa(Q.escolhida!.id)}>Organizar agenda</button><button type="button" className="v3-ficha" aria-label="Ver toda a célula" onClick={() => setE((x) => ({ ...x, pessoa: 'all', dia: '' }))}>Toda a célula</button></>) : <em title="Clique numa pessoa abaixo para ver só a carga dela">Toda a célula</em>}</span>
        <span className="v3-rd-vistas"><button type="button" className="v3-dm-link" title="A tabela por grupo do quadro abre no Painel de trabalho" onClick={() => irPara('gestor')}>Grupos e Calendário</button></span>
      </motion.section>

      <motion.section className="v3-folha v3-rd-carga" variants={chega} aria-label={R.CARGA.titulo}>
        <div className="v3-fl-cab"><h2>{R.CARGA.titulo}<small>· {R.CARGA.sub}</small></h2></div>
        {!Q.time.length ? <p className="v3-cq-estado">{pronto ? 'Sem o time agora' : 'Lendo as peças'}</p> : <div className="v3-rd-pessoas">{Q.time.map((u) => { const c = Q.contas.get(u.id)!, s = R.sinalDaPessoa(c), escolhida = e.pessoa === u.id, nome = R.primeiro(u.nome); return (
          <div key={u.id} className="v3-rd-pes" data-escolhida={escolhida ? '' : undefined}>
            <button type="button" aria-pressed={escolhida} title={R.dicaDaPessoa(nome, escolhida, c.capacidade.pontos)} onClick={() => setE((x) => ({ ...x, pessoa: escolhida ? 'all' : u.id, dia: '' }))}>
              <i aria-hidden="true">{iniciais(u.nome)}</i><span><b>{nome}</b><small>{R.papelDe(u.id)} · {R.disciplinaDe(u.id)}</small></span>
              <span><b className="v3-num">{c.periodo.length}</b> no período</span><em data-tom={s.tom || undefined}>{s.texto}</em>
            </button>
            <button type="button" className="v3-dm-link" aria-haspopup="dialog" aria-label={`Organizar agenda de ${nome}`} onClick={() => setMesa(u.id)}>Organizar agenda</button>
          </div>); })}</div>}
      </motion.section>

      <motion.section className="v3-folha v3-rd-comando" variants={chega} aria-label={R.COMANDO.titulo}>
        <div className="v3-fl-cab"><h2>{R.COMANDO.titulo}<small>· {R.COMANDO.ordem.join(' → ')}</small></h2></div>
        {nadaNoComando ? <p className="v3-cq-estado">{R.COMANDO.vazio}</p> : <div className="v3-rd-cartoes">{Q.comando.map((c) => (
          <button key={c.chave} type="button" className="v3-rd-cartao" disabled={!c.itens.length} aria-haspopup="dialog" title={c.itens.length ? c.texto : c.vazio} onClick={() => setFila(c.chave)}>
            <b className="v3-num">{c.itens.length}</b><span><b>{c.titulo}</b><small>{c.rotulo}</small></span>
          </button>))}</div>}
      </motion.section>

      <motion.section className="v3-folha v3-rd-mapa" variants={chega} aria-label={R.TITULO_DO_MAPA[e.periodo]} data-periodo={e.periodo}>
        <div className="v3-fl-cab"><h2>{R.TITULO_DO_MAPA[e.periodo]}</h2><small className="v3-rd-dica">{R.dicaDoMapa(Q, e)}</small></div>
        {e.periodo === 'month' && <div className="v3-rd-sem" aria-hidden="true">{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d) => <span key={d}>{d}</span>)}</div>}
        <div className="v3-rd-dias">
          {e.periodo === 'month' && Array.from({ length: new Date(`${Q.j.inicio}T12:00:00`).getDay() }, (_, i) => <span key={i} />)}
          {Q.mapa.map((m) => (
            <button key={m.dia} type="button" className="v3-rd-dia" aria-pressed={m.ativo} data-hoje={m.hoje || undefined} data-vazio={m.itens.length ? undefined : ''} title={`Abrir fila de ${R.diaCurto(m.dia)}`} onClick={() => setE((x) => ({ ...x, dia: m.dia }))}>
              <small>{e.periodo === 'month' ? m.dia.slice(8, 10) : R.diaCurto(m.dia)}</small>
              <span className="v3-rd-caras">{m.donos.map((u) => <i key={u.id} title={u.nome}>{iniciais(u.nome)}</i>)}{m.mais > 0 && <i title={`Mais ${m.mais} ${m.mais === 1 ? 'pessoa' : 'pessoas'}`}>+{m.mais}</i>}</span>
              <b>{m.itens.length ? (e.periodo === 'month' ? m.itens.length : R.entregas(m.itens.length)) : e.periodo === 'month' ? '' : 'Sem entrega'}</b>
              {m.alerta.texto && <em data-tom={m.alerta.tom || undefined}>{m.alerta.texto}</em>}
            </button>))}
        </div>
      </motion.section>

      <motion.section className="v3-folha v3-rd-fila" variants={chega} aria-label={ABAS.find((a) => a[0] === aba)![2]}>
        <div className="v3-fl-cab"><h2>{aba === 'fila' ? cabeca.titulo : ABAS.find((a) => a[0] === aba)![2].split(':')[0]}{aba === 'fila' && <small>· {cabeca.sub}</small>}</h2>
          <div className="v3-rd-abas" role="tablist" aria-label="O que ver do dia e da célula">{ABAS.map(([id, nome, dica]) => <button key={id} type="button" role="tab" className="v3-ficha" aria-selected={aba === id} title={dica} onClick={() => setAba(id)}>{nome}</button>)}</div></div>
        <div className="v3-rd-corpo">
        {aba === 'execucao' ? <Execucao Q={Q} hoje={hoje} /> : aba === 'saude' ? <Saude Q={Q} e={e} hoje={hoje} /> : aba === 'atividade' ? <Atividade Q={Q} pecas={pecas} pessoas={pessoas} hoje={hoje} /> : (<>
        {!Q.doDia.length ? <p className="v3-cq-estado">{pronto ? R.VAZIO_DA_FILA : 'Lendo as peças'}</p> : <ul className="v3-rd-linhas">{Q.doDia.map((d) => { const dono = R.donoDe(d, Q.time), bd = R.botaoDeData(d, e.ref); return (
          <li key={d.id}>
            <DonoDaLinha d={d} pessoas={pessoas} />
            <button type="button" className="v3-rd-nome" aria-label={`Abrir contexto de ${d.nome}`} onClick={() => abrirPeca(d.id)}><b>{semGrito(d.nome)}</b><small>{cliente(d) || 'Sem cliente'} · {dono ? R.primeiro(dono.nome) : 'Equipe'}</small></button>
            <span className="v3-rd-selos">{selos(d)}</span>
            <span className="v3-rd-data" data-ouro={bd.ouro || undefined} title={bd.dica}><DataDaLinha d={d} campo={e.ref} hoje={hoje} /></span>
          </li>); })}</ul>}
        </>)}
        </div>
      </motion.section>

      {mesa && <MesaPlano pessoa={mesa} referencia={e.ref} hoje={hoje} aoFechar={fecharMesa} />}
      {cartao && F && !aberta && (
        <Janela titulo={cartao.titulo} sub={F.cabeca} largura={720} aoFechar={() => setFila('')}
          pe={<>{cartao.chave === 'aprovar' && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => irPara('conteudo')}>Abrir a Aprovação</button>}<button type="button" className="v3-botao" onClick={() => setFila('')}>Fechar</button></>}>
          <p className="v3-rd-texto">{cartao.itens.length ? cartao.texto : `${cartao.rotulo} hoje.`}</p>
          <div className="v3-rd-tres">{F.numeros.map(([rotulo, n]) => <span key={rotulo}><b className="v3-num">{n}</b>{rotulo}</span>)}</div>
          {!cartao.itens.length ? <div className="v3-vazio"><b>{R.VAZIO_DO_COMANDO[0]}</b><span>{R.VAZIO_DO_COMANDO[1]}</span></div> : <ul className="v3-rd-linhas" data-janela="">{cartao.itens.map((d) => { const dono = R.donoDe(d, Q.time), atrasada = Boolean(d.prazo_iso) && d.prazo_iso < hoje, rel = R.relogio(d, hoje); return (
            <li key={d.id}>
              <Logo nome={cliente(d) || '?'} />
              <button type="button" className="v3-rd-nome" onClick={() => abrirPeca(d.id)}><b>{semGrito(d.nome)}</b><small>{cliente(d) || 'Sem cliente'} · {dono ? R.primeiro(dono.nome) : 'Equipe'}{F.variaData ? ` · ${R.dataDaLinha(d)}` : ''}</small></button>
              <span className="v3-rd-selos">{selos(d)}{atrasada && <em data-tom="perigo">Atrasado</em>}{rel.dias ? <em>{rel.texto}</em> : null}{admin && <button type="button" className="v3-dm-link" title={`Excluir ${d.nome}`} aria-label="Excluir demanda" onClick={() => void arquivar(d)}>arquivar</button>}</span>
            </li>); })}</ul>}
        </Janela>
      )}
    </motion.section>
  );
}
