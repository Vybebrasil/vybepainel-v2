// AS ABAS CONTEÚDO E DEMANDAS DA FICHA (inventário clientes-ficha.md §4): a operação de um cliente só, com os mesmos
// editores do painel (status, prazo, veiculação e dono na linha; o lote no pé). Conteúdo tem os recortes (vencidas, em
// alteração, para aprovação, por status) e o cartão do Mateus com "Reagendar"; Demandas tem abertos e concluídos.
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { abrirCadastro } from '../../casca/criarEstado';
import { irPara } from '../../casca/rota';
import { usePecas } from '../../dados/pecas';
import { chega } from '../../motor/movimento';
import { BrutoDaLinha } from '../../pecas/BrutoDaLinha';
import { useColunaDeArquivo } from '../../pecas/useColunaDeArquivo';
import * as C from '../../regras/clientes.ts';
import { marcarIntervalo } from '../../regras/demandas.ts';
import * as F from '../../regras/fichaCliente.ts';
import type { Peca } from '../../regras/fila.ts';
import { ORDEM_DOS_GRUPOS } from '../../regras/grupos.ts';
import { Lote } from '../demandas/Lote';
import { DataDaLinha, DonoDaLinha, StatusDaLinha, useFluxos } from '../hoje/Controles';
import { abrirPeca } from '../peca/aberta';
import { trocarAba } from './fichaAberta';

export function Operacao({ l, itens, hoje, qual }: { l: C.Linha; itens: Peca[]; hoje: string; qual: 'conteudo' | 'demandas' }) {
  const { pessoas, statusDe, quadroDe, captacaoDe, opcoesDe } = usePecas(), fluxos = useFluxos(), origem = qual === 'conteudo' ? 'conteudo' : 'solicitacao', fluxo = fluxos.dados?.fluxo?.boards?.[quadroDe[origem]];
  const [recorte, setRecorte] = useState<F.Recorte>('todas'), [juntos, setJuntos] = useState(false), [concluidos, setConcluidos] = useState(false), [marcadas, setMarcadas] = useState<string[]>([]), ultima = useRef('');
  // Trocar de cliente ou de aba começa limpo: o recorte e as marcadas não passam de um para o outro.
  useEffect(() => { setRecorte('todas'); setJuntos(false); setConcluidos(false); setMarcadas([]); }, [l.nome, qual]);
  const A = F.abaConteudo(itens, hoje, recorte, juntos), D = F.abaDemandas(itens, l.nome, concluidos), lista = qual === 'conteudo' ? A.lista : D.lista, ids = lista.map((p) => p.id), selecionadas = lista.filter((p) => marcadas.includes(p.id));
  const arquivo = useColunaDeArquivo(lista);
  const V = F.vencidasDaConta(itens, hoje), M = F.mateus(l, V, hoje), vazio = qual === 'conteudo' ? A.vazio : D.vazio, doStatus = recorte.startsWith('status:') ? recorte.slice(7) : '';
  const marcar = (id: string, sim: boolean, shift: boolean) => { setMarcadas((m) => (shift && ultima.current ? marcarIntervalo(ids, m, ultima.current, id, sim) : sim ? [...new Set([...m, id])] : m.filter((x) => x !== id))); ultima.current = id; };
  const reagendar = () => { setRecorte('vencidas'); setJuntos(false); setMarcadas(A.vencidas); };
  return (<>
    <motion.section className="v3-folha v3-cl-folha v3-cl-op" variants={chega} aria-label={qual === 'conteudo' ? 'Conteúdo' : 'Demandas'}>
      <div className="v3-fl-cab"><h2>{qual === 'conteudo' ? A.titulo : D.titulo}</h2>
        <div className="v3-fo-fichas">{qual === 'conteudo' ? (<><span role="radiogroup" aria-label="Recorte" className="v3-fo-fichas">{A.fichas.map(([k, nome, n]) => <button key={k} type="button" role="radio" className="v3-ficha" aria-checked={recorte === k} onClick={() => setRecorte(k)}>{nome} <b className="v3-num" data-tom={k === 'vencidas' && n ? 'perigo' : undefined}>{n}</b></button>)}</span>
          {doStatus && <button type="button" className="v3-ficha" role="switch" aria-checked="true" title="Tirar este recorte" onClick={() => setRecorte('todas')}>{doStatus} ×</button>}
          <button type="button" className="v3-ficha" role="switch" aria-checked={juntos} title="Juntar as peças do mesmo status" onClick={() => setJuntos((v) => !v)}>Por status</button></>)
          : <span role="radiogroup" aria-label="Mostrar" className="v3-fo-fichas"><button type="button" role="radio" className="v3-ficha" aria-checked={!concluidos} onClick={() => setConcluidos(false)}>Abertos <b className="v3-num">{D.abertos}</b></button><button type="button" role="radio" className="v3-ficha" aria-checked={concluidos} onClick={() => setConcluidos(true)}>Concluídos <b className="v3-num">{D.concluidos}</b></button></span>}</div></div>
      {!lista.length ? <div className="v3-vazio"><b>{vazio[0]}</b>{vazio[1] && <span>{vazio[1]}</span>}{qual === 'conteudo' ? recorte !== 'todas' && <button type="button" className="v3-botao" onClick={() => setRecorte('todas')}>Ver todos</button> : !concluidos && <button type="button" className="v3-botao" onClick={() => abrirCadastro({ board: 'demandas', client: l.nome })}>Nova demanda</button>}</div> : (
        <div className="v3-cl-oplista" role="table" aria-label={qual === 'conteudo' ? 'Conteúdos' : 'Pedidos'}>
          <div className="v3-cl-oplin v3-cl-opcab" aria-hidden="true"><span /><span>Tipo</span><span>{qual === 'conteudo' ? 'Conteúdo' : 'Pedido'}</span><span>Bruto</span><span>Arquivo</span><span>Status</span><span>Prazo</span><span>{qual === 'conteudo' ? 'Veiculação' : 'Conclusão'}</span><span>Quem</span></div>
          {lista.map((p) => { const [tipo, titulo] = F.partir(p), marcada = marcadas.includes(p.id); return (
            <div key={p.id} className="v3-cl-oplin" role="row" data-marcada={marcada || undefined}>
              <input type="checkbox" checked={marcada} aria-label={`Selecionar ${p.nome}`} onChange={() => undefined} onClick={(e) => marcar(p.id, !marcada, e.shiftKey)} />
              <small>{tipo}</small><button type="button" className="v3-cl-optitulo" title={`Abrir ${p.nome}`} onClick={() => abrirPeca(p.id)}>{titulo}</button>
              <BrutoDaLinha d={p} />
              {arquivo.celula(p)}
              <StatusDaLinha d={p} catalogo={statusDe[origem]} fluxo={fluxo!} />
              <span title="Prazo de produção"><DataDaLinha d={p} campo="prazo" hoje={hoje} semRotulo /></span><span title={qual === 'conteudo' ? 'Data de veiculação' : 'Data de conclusão'}><DataDaLinha d={p} campo="veiculacao" hoje={hoje} semRotulo /></span>
              <DonoDaLinha d={p} pessoas={pessoas} />
            </div>); })}
        </div>)}
      {selecionadas.length > 0 ? <Lote quadro={origem} itens={selecionadas} catalogo={statusDe[origem]} pessoas={pessoas} opcoes={opcoesDe[origem]} {...(origem === 'conteudo' ? { grupos: ORDEM_DOS_GRUPOS, captacoes: captacaoDe } : {})} aoLimpar={() => setMarcadas([])} />
        : lista.length > 0 && <p className="v3-cl-pe"><b>Nenhuma marcada</b><span>Marque as linhas para mudar a data, o dono ou o status de várias de uma vez. Com Shift, marca o intervalo.</span></p>}
    </motion.section>
    <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
      {qual === 'conteudo' ? (<>
        {V.length > 0 ? <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>Mateus · o mais grave da conta</small><div className="v3-guia-frase"><b className="v3-guia-num v3-num">{V.length}</b><b>{M.titulo}</b></div><p className="v3-fl-apoio">{M.apoio}</p>
          <span className="v3-fl-botoes"><button type="button" className="v3-botao" data-tipo="claro" title="Marca as vencidas para trocar a data de todas no pé da lista" onClick={reagendar}>{V.length === 1 ? 'Reagendar' : `Reagendar as ${V.length}`}</button><button type="button" className="v3-botao" onClick={() => { setRecorte('vencidas'); setMarcadas([]); }}>Uma a uma</button></span></div></div>
          : <section className="v3-folha v3-cq-bloco"><header><h2>Nenhuma peça vencida.</h2></header><p className="v3-cq-estado">{A.abertos ? 'Todas as datas de veiculação estão pela frente.' : 'Sem conteúdo em aberto neste cliente.'}</p></section>}
        <section className="v3-folha v3-cq-bloco" aria-label="Por status"><header><h2>Por status</h2><small>{C.pl(A.abertos, 'aberta', 'abertas')}</small></header>
          {!A.barras.length ? <p className="v3-cq-estado">Nada em aberto.</p> : A.barras.map((b) => <button key={b.status} type="button" className="v3-cq-item v3-cl-barra2" role="switch" aria-checked={doStatus === b.status} title={doStatus === b.status ? 'Tirar este recorte' : `Ver só: ${b.status}`} onClick={() => setRecorte(doStatus === b.status ? 'todas' : `status:${b.status}`)}><span><b>{b.status}</b><i style={{ width: `${b.pct}%`, background: b.cor || undefined }} /></span><small className="v3-num">{b.n}</small></button>)}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>
          <button type="button" className="v3-cq-item" onClick={() => irPara('conteudo')}><span><b>Aprovação de conteúdo</b></span><small>o feed do mês</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('planejamentos')}><span><b>Planejamentos</b></span></button></section>
      </>) : (<>
        <section className="v3-folha v3-cq-bloco" aria-label="O mensal"><header><h2>O mensal está em outra aba</h2></header><button type="button" className="v3-cq-item" onClick={() => trocarAba('conteudo')}><span><b>Conteúdo</b></span><small>{A.abertos} em aberto{V.length ? `, ${C.pl(V.length, 'vencida', 'vencidas')}` : ''}</small></button></section>
        <section className="v3-folha v3-cq-bloco" aria-label="De onde vem um pedido"><header><h2>De onde vem um pedido</h2></header><p className="v3-cq-estado">Do grupo do cliente (o VYBES avisa e propõe o card), de uma reunião (demandas sugeridas da ata) ou criado à mão.</p></section>
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('demandas')}><span><b>Todas as demandas</b></span><small>da agência</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('projetos')}><span><b>Projetos pontuais</b></span></button></section>
      </>)}
    </motion.aside>
    {arquivo.janela}
  </>);
}
