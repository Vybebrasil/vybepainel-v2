// FINANÇAS › FECHAMENTO (rota `fin_fechamento`; inventário v3/inventario/financas-analise-projecao-fechamento.md §5):
// o checklist do mês escolhido, fechar e reabrir, o histórico; ao lado, os meses terminados e o resumo para a
// contabilidade (copiar ou imprimir). As contas estão em regras/finFechamento.ts. Só os donos.
import { motion } from 'motion/react';
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { irFin, ROTA_DO_FINANCEIRO, useFinanceiro, useMesDasFinancas } from '../../dados/financeiro';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import * as F from '../../regras/finFechamento.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import './financas.css';
import { EstadoDasFinancas, TopoDasFinancas } from './Pecas';

const TITULO = 'Fechamento', SUB = 'o checklist do mês e o resumo para a contabilidade';
const postar = (corpo: Record<string, unknown>) => pedir(ROTA_DO_FINANCEIRO, { method: 'POST', body: JSON.stringify(corpo) });

export default function FinFechamento() {
  const lida = useFinanceiro(), d = lida.dados as F.Dados | undefined, mes = useMesDasFinancas(lida.dados);
  const [tocado, setTocado] = useState(''), [ajuda, setAjuda] = useState(false), [indo, setIndo] = useState(''), [erro, setErro] = useState('');
  if (!d || !d.analise) return <EstadoDasFinancas titulo={TITULO} sub={SUB} erro={lida.erro?.message || (d ? 'O fechamento não veio do servidor.' : '')} aoTentar={lida.recarregar} />;

  const L = F.meses(d), m = F.escolhido(d, tocado), C = m ? F.cartao(d, m) : null, R = m ? F.resumo(d, m) : null;
  const rodar = async (qual: string, corpo: Record<string, unknown>, aviso: string) => { if (indo) return; setErro(''); setIndo(qual); try { await postar(corpo); avisar(aviso); lida.recarregar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(''); } };
  const fechar = async () => { if (!C) return; const obs = await perguntar(F.perguntaDeFechar(C)); if (obs == null) return; setTocado(C.mes); void rodar('fechar', F.corpoDeFechar(C.mes, obs), 'Mês fechado.'); };
  const reabrir = async () => { if (!C) return; const motivo = await perguntar(F.perguntaDeReabrir(C)); if (motivo == null) return; const r = F.recusaDeReabrir(motivo); if (r) { setErro(r); return; } setTocado(C.mes); void rodar('reabrir', F.corpoDeReabrir(C.mes, motivo), 'Mês reaberto.'); };
  const copiar = async () => { if (!C || !R) return; try { await navigator.clipboard.writeText(F.texto(C, R)); avisar('Resumo copiado.'); } catch { avisar('O navegador não deixou copiar. Use "Imprimir".', { tipo: 'erro' }); } };
  // A impressão abre uma página só com o resumo; "Salvar como PDF" é escolha de quem imprime.
  const imprimir = () => { if (!C || !R) return; const j = window.open('', '_blank'); if (!j) { avisar('O navegador bloqueou a janela da impressão. Libere pop-ups para o Vybe OS e toque de novo.', { tipo: 'erro' }); return; } j.document.write(F.pagina(C, R)); j.document.close(); j.focus(); j.print(); };

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-fc v3-fe" variants={cascata()} initial="fora" animate="dentro" aria-label="Finanças: Fechamento">
      <motion.div variants={chega} className="v3-fn-topo"><TopoDasFinancas titulo={TITULO} sub={F.frase(d)} d={lida.dados} mes={mes} ajuda={ajuda} aoAjuda={() => setAjuda((v) => !v)} /></motion.div>
      <motion.div className="v3-ca-main v3-fn-main v3-fe-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{F.AJUDA}</p></div>}
        {!C ? <section className="v3-folha v3-cq-bloco" aria-label="Fechamento do mês"><header><h2>Fechamento do mês</h2></header><p className="v3-cq-estado">{F.SEM_MESES}</p></section>
        : <section className="v3-folha v3-cq-bloco v3-fe-mes" aria-label={C.titulo}><header><h2>{C.titulo}</h2><em className="v3-ta-selo" data-tom={C.fechado ? 'pronto' : C.pronto ? 'alerta' : undefined}>{C.fechado ? 'fechado' : C.pronto ? 'pronto para fechar' : 'em aberto'}</em></header>
          <div className="v3-fe-chk" role="list" aria-label="Checklist do mês">{C.itens.map((i) => <button key={i.id} type="button" role="listitem" className="v3-cq-item" onClick={() => irFin(i.destino)}><span><i className="v3-an-bola" data-tom={i.ok ? 'pronto' : 'perigo'} /><b>{i.nome}</b> <small>{i.det}</small></span><em className="v3-ta-selo" data-tom={i.ok ? 'pronto' : undefined}>{i.ok ? 'ok' : 'resolver →'}</em></button>)}</div>
          {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
          <p className="v3-fe-acoes">{C.fechado ? <button type="button" className="v3-botao" disabled={Boolean(indo)} onClick={() => void reabrir()}>{indo === 'reabrir' ? 'Reabrindo…' : 'Reabrir o mês'}</button> : <button type="button" className="v3-botao" data-tipo={C.pronto ? 'claro' : undefined} disabled={Boolean(indo)} onClick={() => void fechar()}>{indo === 'fechar' ? 'Fechando…' : 'Fechar o mês'}</button>}{C.falta && <small>{C.falta}</small>}</p>
          <p className="v3-cl-apoio">{C.nota}</p>
          {C.observacao && <p className="v3-fn-nota"><b>Observação do fechamento:</b> {C.observacao}</p>}
          {C.historico.length > 0 && <><p className="v3-cl-apoio"><b>Histórico</b></p><ul className="v3-fe-hist">{C.historico.map((h) => <li key={h.chave}>{h.texto}</li>)}</ul></>}</section>}
      </motion.div>

      <motion.aside className="v3-fo-lado v3-mv-lado" variants={chega} aria-label="Meses e resumo">
        <section className="v3-folha v3-cq-bloco" aria-label="Meses"><header><h2>Meses</h2><small>{L.length || ''}</small></header>
          {!L.length ? <p className="v3-cq-estado">{F.SEM_MESES}</p> : <div className="v3-fe-meses">{L.map((x) => { const l = F.daLista(d, x); return <button key={l.mes} type="button" className="v3-cq-item" aria-pressed={m?.mes === l.mes} onClick={() => { setErro(''); setTocado(l.mes); }}><span><i className="v3-an-bola" data-tom={l.tom} /><b>{l.nome}</b></span><small>{l.sub}</small></button>; })}</div>}</section>
        {C && R && <section className="v3-folha v3-cq-bloco" aria-label={R.titulo}><header><h2>{R.titulo}</h2></header>
          {R.linhas.map((l) => <p key={l.rotulo} className="v3-mv-regra"><span>{l.rotulo}</span><em className="v3-num">{l.valor}</em></p>)}
          {R.congelado && <p className="v3-fn-nota" data-tipo={R.mudou ? 'aviso' : undefined}>{R.congelado}</p>}
          <details className="v3-fn-passos"><summary>Por categoria</summary>{!R.categorias.length ? <p>Nenhum lançamento no mês.</p> : R.categorias.map((c) => <p key={c.id} className="v3-mv-regra"><span>{c.nome}</span><em className="v3-num">{c.valor}</em></p>)}</details>
          <p className="v3-fe-acoes"><button type="button" className="v3-botao" onClick={() => void copiar()}>Copiar o resumo</button><button type="button" className="v3-botao" onClick={imprimir}>Imprimir (PDF)</button></p>
          <p className="v3-cl-apoio">Refeito agora com os lançamentos do mês. Imprimir abre só este resumo; na impressão, escolha "Salvar como PDF".</p></section>}
      </motion.aside>
    </motion.section>
  );
}
