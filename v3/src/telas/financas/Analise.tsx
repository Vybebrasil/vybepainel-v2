// FINANÇAS › ANÁLISE (rota `fin_analise`; inventário v3/inventario/financas-analise-projecao-fechamento.md §3): cinco
// números sempre à vista e seis subabas (DRE, Recorrente, Margem, A receber, Orçamento, Histórico). As contas vêm do
// servidor em `analise`; o que a tela mostra e manda está em regras/finAnalise.ts. Só os donos.
import { motion } from 'motion/react';
import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { irFin, ROTA_DO_FINANCEIRO, tomarDestino, useFinanceiro, useMesDasFinancas } from '../../dados/financeiro';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import * as N from '../../regras/finAnalise.ts';
import { MiniLinha } from '../comercial/MiniLinha';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import './financas.css';
import { Barras, BarrasH, Calor, Cascata } from './Graficos';
import { EstadoDasFinancas, Linhas, TopoDasFinancas } from './Pecas';

const TITULO = 'Análise', SUB = 'DRE, recorrente, margem por cliente, a receber, orçamento e histórico';
const postar = (corpo: Record<string, unknown>) => pedir(ROTA_DO_FINANCEIRO, { method: 'POST', body: JSON.stringify(corpo) });
type Comum = { d: N.Dados; recarregar: () => void };
const abrirCliente = (id: string) => irFin({ aba: 'fin_clientes', cliente: id });

// Quantos meses da DRE cabem: 6 na tela larga, 3 no celular (o total acompanha o que está à vista).
const ESTREITO = '(max-width: 760px)';
const ouvirLargura = (f: () => void) => { const m = matchMedia(ESTREITO); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
const useEstreito = () => useSyncExternalStore(ouvirLargura, () => matchMedia(ESTREITO).matches);

export default function FinAnalise() {
  const lida = useFinanceiro(), d = lida.dados as N.Dados | undefined, mes = useMesDasFinancas(lida.dados);
  const [sub, setSub] = useState('dre'), [ajuda, setAjuda] = useState(false), [rascunhos, setRascunhos] = useState<Record<string, N.Orcado>>({}), pronto = Boolean(d?.analise);
  useEffect(() => { if (!pronto) return; const x = tomarDestino('fin_analise'); if (x?.sub) setSub(N.subValida(x.sub)); }, [pronto]);
  if (!d || !d.analise) return <EstadoDasFinancas titulo={TITULO} sub={SUB} erro={lida.erro?.message || (d ? 'A análise não veio do servidor.' : '')} aoTentar={lida.recarregar} />;

  const nums = N.numeros(d), conf = N.confianca(d.analise.confianca), recarregar = lida.recarregar;
  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an" variants={cascata()} initial="fora" animate="dentro" aria-label="Finanças: Análise">
      <motion.div variants={chega} className="v3-fn-topo"><TopoDasFinancas titulo={TITULO} sub={N.frase(d, sub, mes)} d={lida.dados} mes={mes} ajuda={ajuda} aoAjuda={() => setAjuda((v) => !v)} /></motion.div>
      <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{N.AJUDA}</p></div>}
        <div className="v3-fo-nums v3-an-nums">{nums.map((n) => <button key={n.id} type="button" className="v3-folha v3-fo-num" aria-pressed={n.sub_aba ? sub === n.sub_aba : undefined} onClick={() => (n.destino ? irFin(n.destino) : setSub(n.sub_aba!))}><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}</b><span>{n.sub}</span></button>)}</div>
        <nav className="v3-an-subs" aria-label="Análises"><p className="v3-seg">{N.SUBS.map(([id, nome]) => <button key={id} type="button" aria-pressed={sub === id} aria-current={sub === id ? 'true' : undefined} onClick={() => setSub(id)}>{sub === id && <span className="v3-seg-marca" />}<span>{nome}</span></button>)}</p><em className="v3-an-conf" data-nivel={conf.nivel} title={conf.dica}>{conf.texto}</em></nav>
        {sub === 'dre' ? <Dre d={d} /> : sub === 'recorrente' ? <Recorrente d={d} mes={mes} /> : sub === 'margem' ? <Margem d={d} /> : sub === 'receber' ? <Receber d={d} recarregar={recarregar} />
        : sub === 'orcamento' ? <Orcamento key={mes} d={d} mes={mes} recarregar={recarregar} f={rascunhos[mes] || N.orcadoInicial(d, mes)} setF={(f) => setRascunhos({ ...rascunhos, [mes]: f })} limpar={() => setRascunhos(({ [mes]: _fora, ...resto }) => resto)} /> : <Historico d={d} />}
      </motion.div>
    </motion.section>
  );
}
const Vazio = ({ titulo, texto, children }: { titulo: string; texto: string; children?: React.ReactNode }) => <section className="v3-folha v3-cq-bloco" aria-label={titulo}><header><h2>{titulo}</h2></header><p className="v3-cq-estado">{texto} {children}</p></section>;
const Bloco = ({ titulo, lado, children, cls }: { titulo: string; lado?: React.ReactNode; children: React.ReactNode; cls?: string }) => <section className={`v3-folha v3-cq-bloco v3-an-bloco${cls ? ` ${cls}` : ''}`} aria-label={titulo}><header><h2>{titulo}</h2>{lado}</header>{children}</section>;
const Nums = ({ itens }: { itens: { rotulo: string; valor: string; sub: string; tom: string }[] }) => <div className="v3-fo-nums v3-an-nums">{itens.map((n) => <div key={n.rotulo} className="v3-folha v3-fo-num"><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}</b><span>{n.sub}</span></div>)}</div>;

function Dre({ d }: { d: N.Dados }) {
  const [base, setBase] = useState<'competencia' | 'caixa'>('competencia'), [todos, setTodos] = useState(false), [aberta, setAberta] = useState(''), estreito = useEstreito(), cabem = estreito ? 3 : 6, X = N.dre(d, base, todos && !estreito ? 0 : cabem, aberta);
  if (!X) return <Vazio titulo="DRE" texto="Sem extrato ainda." />;
  return (<>
    <Bloco titulo={X.titulo} lado={<p className="v3-seg" role="group" aria-label="Base da DRE">{(['competencia', 'caixa'] as const).map((b) => <button key={b} type="button" aria-pressed={base === b} onClick={() => setBase(b)}>{base === b && <span className="v3-seg-marca" />}<span>{b === 'caixa' ? 'Caixa' : 'Competência'}</span></button>)}</p>}>
      <table className="v3-an-dre"><thead><tr><th>Linha</th>{X.colunas.map((c, i) => <th key={`${c}:${i}`}>{c}</th>)}<th>{X.totalRotulo}</th><th className="v3-an-tend">Tendência</th></tr></thead>
        <tbody>{X.linhas.map((l) => [<tr key={l.id}><th><button type="button" className="v3-dm-link" aria-expanded={l.aberta} onClick={() => setAberta(l.aberta ? '' : l.id)}>{l.nome}</button></th>{l.valores.map((v, i) => <td key={i}>{v}</td>)}<td><b>{l.total}</b></td><td className="v3-an-tend" data-tom={l.tend.tom || undefined}>{l.tend.valores.length > 1 && <MiniLinha valores={l.tend.valores.map((v) => Math.max(0, v))} descricao={`Tendência de ${l.nome}`} altura={18} />}</td></tr>,
          ...l.cats.map((c) => <tr key={`${l.id}:${c.categoria}`} className="v3-an-sub"><th><button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_movimento', chip: 'todos', cat: c.categoria })}>{c.nome}</button></th>{c.valores.map((v, i) => <td key={i}>{v}</td>)}<td>{c.total}</td><td className="v3-an-tend" /></tr>)])}
          <tr className="v3-an-tot"><th>Resultado</th>{X.resultado.valores.map((v, i) => <td key={i} data-tom={v.tom}>{v.t}</td>)}<td data-tom={X.resultado.tom}><b>{X.resultado.total}</b></td><td className="v3-an-tend" data-tom={X.resultado.tend.tom || undefined}>{X.resultado.tend.valores.length > 1 && <MiniLinha valores={X.resultado.tend.valores.map((v) => Math.max(0, v))} descricao="Tendência do resultado" altura={18} />}</td></tr>
          <tr className="v3-an-tot"><th>Margem</th>{X.margem.valores.map((v, i) => <td key={i}>{v}</td>)}<td><b>{X.margem.total}</b></td><td className="v3-an-tend" /></tr></tbody></table>
      {X.todos > cabem && !estreito && <p><button type="button" className="v3-dm-link" onClick={() => setTodos(!todos)}>{todos ? `Ver só os últimos ${cabem} meses` : `Ver os ${X.todos} meses`}</button></p>}
      <p className="v3-cl-apoio">{X.nota}</p>
      {X.porque && <p className="v3-an-porque"><small>Por quê</small> {X.porque.texto}<b>{X.porque.forte}</b>{X.porque.resto} <button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_movimento', chip: 'todos', mes: X.porque!.mes })}>ver lançamentos</button></p>}</Bloco>
    <div className="v3-fn-par"><Bloco titulo="Receita × resultado"><Barras series={X.receita.series} rotulos={X.receita.rotulos} descricao="Receita e resultado por mês" /></Bloco>
      <Bloco titulo="Para onde vão os custos"><Barras empilhar series={X.custos.series} rotulos={X.custos.rotulos} descricao="Custos por linha da DRE, mês a mês" /></Bloco></div></>);
}

function Recorrente({ d, mes }: { d: N.Dados; mes: string }) {
  const R = N.recorrente(d, mes);
  if (!R) return <Vazio titulo="Receita recorrente" texto={N.SEM_RECORRENTE}><button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_clientes' })}>Ir para Clientes</button></Vazio>;
  return (<><Nums itens={R.numeros} />
    {R.cobertura && <p className="v3-folha v3-fn-nota"><b>{R.cobertura.forte}</b>{R.cobertura.resto} <button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_clientes', chip: 'sem' })}>Cadastrar contratos</button></p>}
    <div className="v3-fn-par"><Bloco titulo="MRR mês a mês"><Linhas series={R.serie.series} rotulos={R.serie.rotulos} descricao={R.serie.descricao} /><p className="v3-an-porque"><small>Por quê</small> {R.porque}</p></Bloco>
      <Bloco titulo={R.cascata.titulo}><Cascata passos={R.cascata.passos} descricao={R.cascata.descricao} /><p className="v3-cl-apoio">A cascata segue o mês do topo.</p></Bloco></div>
    <Bloco titulo="Quem mudou">{!R.mudou.length ? <p className="v3-cq-estado">Nenhuma mudança de contrato no período.</p> : <div className="v3-an-lista">{R.mudou.map((m) => <button key={m.chave} type="button" className="v3-cq-item" onClick={() => abrirCliente(m.cliente_id)}><span><i className="v3-an-bola" data-tom={m.tom} /><b>{m.nome}</b> <small>{m.texto}</small></span><em className="v3-num">{m.valor}</em></button>)}</div>}</Bloco></>);
}

function Margem({ d }: { d: N.Dados }) {
  const M = N.margem(d);
  if (!M) return <Vazio titulo="Margem por cliente" texto={N.SEM_MARGEM}><button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_movimento', chip: 'entradas' })}>Abrir o Movimento</button></Vazio>;
  return (<><p className="v3-folha v3-fn-nota"><b>Como a conta é feita.</b> {M.regra}</p>
    <div className="v3-fn-par"><Bloco titulo="Ranking de margem"><BarrasH itens={M.ranking} descricao="Margem por cliente, da maior para a menor" aoAbrir={abrirCliente} /></Bloco>
      <Bloco titulo="Clientes com prejuízo">{!M.prejuizo.length ? <p className="v3-cq-estado">Nenhum cliente com prejuízo no período.</p> : M.prejuizo.map((p) => <button key={p.id} type="button" className="v3-cq-item" onClick={() => abrirCliente(p.id)}><span><i className="v3-an-bola" data-tom="perigo" /><b>{p.nome} dá prejuízo</b> <small>{p.texto}</small></span><em className="v3-num" data-tom="perigo">{p.valor}</em></button>)}{M.semReceita && <p className="v3-cl-apoio">{M.semReceita}</p>}</Bloco></div>
    <Bloco titulo="Cliente × mês"><Calor meses={M.calor.meses} linhas={M.calor.linhas} descricao="Margem de cada cliente, mês a mês" aoAbrir={abrirCliente} /></Bloco>
    <Bloco titulo="Margem real por cliente"><div className="v3-an-rolo"><table className="v3-an-tab"><thead><tr><th>Cliente</th><th>Receita</th><th>Custo direto</th><th>Equipe (rateio)</th><th>Margem</th><th>%</th><th>Peças</th><th>Custo por peça</th></tr></thead>
      <tbody>{M.tabela.map((l) => <tr key={l.id}><th><button type="button" className="v3-dm-link" onClick={() => abrirCliente(l.id)}>{l.nome}</button></th><td>{l.receita}</td><td>{l.direto}</td><td>{l.equipe}</td><td data-tom={l.negativo ? 'perigo' : 'pronto'}>{l.margem}</td><td>{l.pct}</td><td>{l.pecas}</td><td>{l.porPeca}</td></tr>)}</tbody></table></div></Bloco></>);
}

function Receber({ d, recarregar }: Comum) {
  const A = N.receber(d), [indo, setIndo] = useState(''), [erro, setErro] = useState('');
  const cobrar = async (i: N.ItemAging, chave: string) => { if (indo || (await perguntar(N.perguntaDeCobrar(i))) == null) return; setErro(''); setIndo(chave); try { await postar(N.corpoDeCobrar(i)); avisar(`Cobrança de ${i.cliente_nome} registrada.`); recarregar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(''); } };
  return (<><Nums itens={A.faixas} />
    <div className="v3-fn-par"><Bloco titulo="A receber por idade"><Barras series={A.grafico.series} rotulos={A.grafico.rotulos} descricao="A receber por idade" /><p className="v3-cl-apoio">{A.nota}</p></Bloco><Bloco titulo="Cobrar"><p className="v3-cl-apoio">{N.TEXTO_DO_COBRAR}</p></Bloco></div>
    <Bloco titulo="Quem está devendo">{erro && <p className="v3-aj-erro" role="alert">{erro}</p>}{!A.itens.length ? <p className="v3-cq-estado">Nada a receber em aberto.</p> : <div className="v3-an-lista">{A.itens.map((i) => <p key={i.chave} className="v3-mv-regra v3-an-deve"><span><button type="button" className="v3-dm-link" onClick={() => abrirCliente(i.cliente_id)}><b>{i.nome}</b></button> · {i.texto} <em className="v3-ta-selo" data-tom={i.selo.tom}>{i.selo.texto}</em>{i.cobrado && <small> {i.cobrado}</small>}</span>
      {i.podeCobrar && <button type="button" className="v3-botao" disabled={Boolean(indo)} onClick={() => void cobrar(i.item, i.chave)}>{indo === i.chave ? 'Registrando…' : 'Cobrar'}</button>}<em className="v3-num">{i.valor}</em></p>)}</div>}</Bloco></>);
}

function Orcamento({ d, mes, recarregar, f, setF, limpar }: Comum & { mes: string; f: N.Orcado; setF: (f: N.Orcado) => void; limpar: () => void }) {
  const O = N.orcamento(d, mes), [pct, setPct] = useState('0'), [erro, setErro] = useState(''), [indo, setIndo] = useState(''), mudou = N.mudou(d, mes, f);
  const rodar = async (qual: string, corpo: Record<string, unknown>, aviso: string) => { if (indo) return; setErro(''); setIndo(qual); try { await postar(corpo); avisar(aviso); limpar(); recarregar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(''); } };
  const salvar = (e: FormEvent) => { e.preventDefault(); const r = N.recusaDoOrcamento(f); if (r) { setErro(r); return; } void rodar('salvar', N.corpoDoOrcamento(mes, f), N.avisoDoOrcamento(f)); };
  const copiar = async () => { const r = N.recusaDaCopia(pct); if (r) { setErro(r); return; } if (!O.anterior || (await perguntar({ titulo: `Copiar o orçamento de ${O.anterior.nome}?`, texto: 'Substitui o orçamento inteiro deste mês pelo do mês anterior, com o ajuste escolhido.', confirmar: 'Copiar' })) == null) return; void rodar('copiar', N.corpoDaCopia(O.anterior.mes, mes, pct), `Orçamento copiado de ${O.anterior.nome}.`); };
  return (<div className="v3-fn-par"><Bloco titulo={O.titulo} lado={mudou ? <small data-tom="alerta">mudou, falta salvar</small> : undefined}>
    <form onSubmit={salvar} aria-label={O.titulo} className="v3-an-orc"><table className="v3-an-tab"><thead><tr><th>Grupo</th><th>Orçado</th><th>Realizado</th><th>Desvio</th></tr></thead>
      <tbody>{O.linhas.map((l) => <tr key={l.grupo}><th>{l.grupo}</th><td><input inputMode="decimal" aria-label={`Orçado para ${l.grupo}`} placeholder={l.sugestao} value={f[l.grupo] || ''} onChange={(e) => setF({ ...f, [l.grupo]: e.target.value })} /></td><td data-tom={l.estourou ? 'perigo' : undefined}>{l.real}</td><td data-tom={l.tom || undefined}>{l.desvio}</td></tr>)}
        <tr className="v3-an-tot"><th>Total</th><td>{O.total.orcado}</td><td>{O.total.real}</td><td data-tom={O.total.tom || undefined}>{O.total.desvio}</td></tr></tbody></table>
      {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
      <p className="v3-an-acoes"><button type="submit" className="v3-botao" data-tipo="claro" disabled={Boolean(indo)}>{indo === 'salvar' ? 'Salvando…' : 'Salvar orçamento'}</button><button type="button" className="v3-botao" onClick={() => { setF(N.usarMedia(d, f)); avisar('Campos vazios preenchidos com a média. Falta salvar.'); }}>Usar a média como base</button>
        {O.anterior && <><label>Ajuste % <input inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} /></label><button type="button" className="v3-botao" disabled={Boolean(indo)} onClick={() => void copiar()}>{indo === 'copiar' ? 'Copiando…' : `Copiar de ${O.anterior.nome}`}</button></>}</p></form>
    <p className="v3-cl-apoio">{O.nota} Campo vazio deixa o grupo fora do orçamento; "0" grava zero; todos vazios apaga o orçamento do mês.</p>
    {O.porque && <p className="v3-an-porque"><small>Por quê</small> {O.porque.texto} <button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_movimento', chip: 'saidas', mes: O.porque!.mes })}>ver lançamentos</button></p>}</Bloco>
    <Bloco titulo="Orçado × realizado"><Barras series={O.grafico.series} rotulos={O.grafico.rotulos} descricao="Orçado e realizado por mês" /></Bloco></div>);
}

function Historico({ d }: { d: N.Dados }) {
  const H = N.historico(d), conf = N.confianca(d.analise!.confianca);
  if (!H) return <Vazio titulo="Histórico" texto="Sem extrato ainda." />;
  return (<><Bloco titulo={H.titulo} lado={<em className="v3-an-conf" data-nivel={conf.nivel} title={conf.dica}>{conf.texto}</em>}><Barras series={H.serie.series} rotulos={H.serie.rotulos} descricao={H.serie.descricao} altura={170} /></Bloco>
    {H.sazonalidade ? <Bloco titulo="Sazonalidade"><Barras series={H.sazonalidade.series} rotulos={H.sazonalidade.rotulos} descricao="Média de entradas e saídas por mês do ano" /></Bloco> : H.aviso ? <p className="v3-folha v3-fn-nota" data-tipo="aviso">{H.aviso}</p> : null}
    <Bloco titulo="Mês a mês"><div className="v3-an-rolo"><table className="v3-an-tab"><thead><tr><th>Mês</th><th>Entrou</th><th>Saiu</th><th>Resultado</th><th>Entradas × mês anterior</th><th>Saídas × mês anterior</th>{H.temAno && <th>× mesmo mês do ano passado</th>}</tr></thead>
      <tbody>{H.tabela.map((l) => <tr key={l.mes}><th>{l.nome}</th><td>{l.entrou}</td><td>{l.saiu}</td><td data-tom={l.negativo ? 'perigo' : 'pronto'}>{l.resultado}</td><td>{l.entradas}</td><td>{l.saidas}</td>{H.temAno && <td>{l.ano}</td>}</tr>)}</tbody></table></div></Bloco></>);
}
