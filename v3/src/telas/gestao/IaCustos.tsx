// GESTÃO › IA E CUSTOS (rota `ai-usage`; inventário v3/inventario/gestao-ia-automacoes-conta.md §1 a §3): o extrato
// do que a IA gastou, o teto do mês e os parâmetros da estimativa. Só dos donos. As contas e os textos estão em
// regras/iaCustos.ts.
import { motion } from 'motion/react';
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import * as I from '../../regras/iaCustos.ts';
import { MiniLinha } from '../comercial/MiniLinha';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import './gestao.css';

const ROTA = '/api/ia-custos';

export default function IaCustos() {
  const { estado } = useSessao(), dono = Boolean(estado.fase === 'dentro' && estado.pessoa.dono), hoje = useHoje();
  const [dias, setDias] = useState(30), lida = useConsulta<I.Extrato>(dono ? `${ROTA}?days=${dias}` : null, { validade: 60_000 });
  const [ajuda, setAjuda] = useState(false), [qual, setQual] = useState<I.Recorte>('pessoa'), [form, setForm] = useState<I.Form | null>(null), [indo, setIndo] = useState(''), [erro, setErro] = useState('');
  const topo = (<motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>IA e custos</h1><p>{I.frase(dias)}</p></div><div className="v3-hoje-topo-lado">
    <span className="v3-seg" role="radiogroup" aria-label="Período">{I.PERIODOS.map((n) => <button key={n} type="button" role="radio" aria-checked={dias === n} aria-selected={dias === n} onClick={() => setDias(n)}>{dias === n && <span className="v3-seg-marca" />}<span>{n} dias</span></button>)}</span>
    {dono && <button type="button" className="v3-botao" onClick={lida.recarregar}>Atualizar</button>}<button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}>Como funciona</button></div></motion.header>);
  const casca = (dentro: React.ReactNode) => (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-ia" variants={cascata()} initial="fora" animate="dentro" aria-label="Gestão: IA e custos">{topo}<motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>{ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b>{I.AJUDA.map((t) => <p key={t}>{t}</p>)}</div>}{dentro}</motion.div></motion.section>);
  if (!dono) return casca(<p className="v3-cq-estado">IA e custos é só dos donos.</p>);
  const d = lida.dados;
  if (!d || d.period_days !== dias) return casca(<p className="v3-cq-estado">{lida.erro ? <>Não foi possível ler os gastos da IA. {mensagemDe(lida.erro) || 'Não foi possível falar com o servidor.'} <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></> : 'Consultando uso e custos…'}</p>);

  const C = I.contas(d, hoje), N = I.numeros(d, C), T = I.teto(C), L = I.laranja(C), O = I.deOlho(d, C), G = I.porDia(C), R = I.recorte(d, qual, C);
  const abrir = () => { setErro(''); setForm(I.formDe(d.settings)); };
  const gravar = async (chave: string, corpo: object, aviso: string) => { if (indo) return; setIndo(chave); setErro(''); try { await pedir(ROTA, { method: 'POST', body: JSON.stringify(corpo) }); lida.recarregar(); setForm(null); avisar(aviso, { ms: 6000 }); } catch (x) { const m = mensagemDe(x) || 'Não foi possível salvar.'; setErro(m); avisar(m, { tipo: 'erro', ms: 7000 }); } finally { setIndo(''); } };
  const salvar = async () => { if (!form || I.problemaDoForm(form)) return; if (I.tiraOTeto(form, d.settings) && (await perguntar(I.perguntaDeTirarOTeto(d.settings))) == null) return; void gravar('salvar', I.corpoDoForm(form, dias), 'Parâmetros de custo atualizados.'); };
  const acao = (b: string) => (b === 'usar' ? void gravar('usar', I.corpoDeUsar(C), I.avisoDeUsar(C)) : b === 'noventa' ? setDias(90) : abrir());
  const problema = form ? I.problemaDoForm(form) : '';

  return casca(<div className="v3-ge-agencia"><div className="v3-pf-meio">
    <div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 3 }}>{N.map((n) => <div key={n.id} className="v3-fo-num"><small>{n.rotulo}</small><b className="v3-num">{n.valor}</b><span>{n.sub}</span>{n.id === 'mes' && C.acumulado && <MiniLinha valores={C.acumulado} descricao={`Gasto acumulado de ${C.mesNome.toLowerCase()}, dia a dia`} />}</div>)}</div>
    <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Teto do mês"><header><h2>Teto do mês</h2><small>{T.lado}</small></header>
      <p className="v3-ia-teto"><em className="v3-ta-selo" data-tom={T.tom}>{T.selo}</em><span><b>Teto mensal</b> · {T.texto}</span><span>{T.botoes.map((b) => <button key={b} type="button" className="v3-botao" data-tipo={b === 'usar' ? 'claro' : undefined} disabled={Boolean(indo)} onClick={() => acao(b)}>{b === 'usar' ? (indo === 'usar' ? 'Definindo…' : L.nomes.usar || 'Usar o sugerido') : b === 'mudar' ? 'Mudar' : 'Definir'}</button>)}</span></p>
      <div className="v3-ge-deitadas v3-ia-barra"><div><i><i data-tom={T.tom === 'pronto' ? undefined : T.tom} style={{ width: `${T.pct}%` }} /></i></div></div>
      {T.linhas.map(([pct, texto, lado]) => <p key={pct} className="v3-mv-regra"><span><b>{pct}</b> · {texto}</span><em>{lado}</em></p>)}</section>
    <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label={form ? 'Parâmetros' : 'Com quem e em quê'}><header><h2>{form ? 'Parâmetros' : 'Com quem e em quê'}</h2><small>{form ? 'teto, dólar e Gemini' : `${C.dias} dias`}</small></header>
      {form ? <form className="v3-fo-form" onSubmit={(e) => { e.preventDefault(); void salvar(); }}><p className="v3-cl-apoio">{I.aberturaDosParametros(form)}</p>
        <div><label><b>Teto mensal (R$)</b><input type="text" inputMode="decimal" autoFocus value={form.teto} onChange={(e) => setForm({ ...form, teto: e.target.value })} /></label><label><b>Dólar de referência (R$ por US$ 1)</b><input type="text" inputMode="decimal" value={form.dolar} onChange={(e) => setForm({ ...form, dolar: e.target.value })} /></label></div>
        <label><b>Gemini</b><select value={form.gemini} onChange={(e) => setForm({ ...form, gemini: e.target.value as 'free' | 'paid' })}><option value="free">Plano gratuito</option><option value="paid">API paga</option></select></label>
        {(problema || erro) && <p className="v3-aj-erro" role="alert">{problema || erro}</p>}
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => setForm(null)}>Voltar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={Boolean(problema) || Boolean(indo)} aria-label="Salvar o teto, o dólar e o plano do Gemini">{indo === 'salvar' ? 'Salvando…' : 'Salvar'}</button></p></form>
      : !C.pedidos ? <p className="v3-cq-estado">{I.SEM_PEDIDOS} <button type="button" className="v3-dm-link" onClick={abrir}>Parâmetros</button></p>
      : <><div className="v3-ia-par"><div><p className="v3-ia-cab"><b>Por dia</b><small>{G.media}</small></p>
          <div className="v3-ia-dias" role="img" aria-label={G.descricao}>{C.lista.map((x) => <i key={x.dia} title={`${x.dia.slice(8, 10)}/${x.dia.slice(5, 7)}: ${I.brl(x.valor)}, ${x.pedidos} pedido(s)`} data-pico={C.pico?.dia === x.dia || undefined} style={{ height: `${Math.max(x.valor > 0 ? 3 : 0, (x.valor / G.topo) * 100)}%` }} />)}</div>
          <p className="v3-ia-eixo">{G.datas.map((t, i) => <small key={i}>{t}</small>)}</p>{G.pico && <p className="v3-cl-apoio">{G.pico}</p>}</div>
        <div><p className="v3-ia-cab"><b>Dividido por</b><span className="v3-seg" role="radiogroup" aria-label="Recorte">{I.RECORTES.map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={qual === id} aria-selected={qual === id} onClick={() => setQual(id)}>{qual === id && <span className="v3-seg-marca" />}<span>{nome}</span></button>)}</span></p>
          {R.vazio ? <p className="v3-cl-apoio">{R.vazio}</p> : <div className="v3-ge-deitadas">{R.linhas.map((b) => <div key={b.chave} title={b.sub}><span><b>{b.nome}</b><small>{b.sub}</small></span><i><i style={{ width: `${b.pct}%` }} /></i><em className="v3-num">{b.valor}</em></div>)}</div>}{R.nota && <p className="v3-cl-apoio">{R.nota}</p>}</div></div>
        <p className="v3-ia-pe"><em className="v3-ta-selo" title={I.ESTIMADO}>estimado</em><em className="v3-ta-selo">preço fixo por provedor</em><button type="button" className="v3-dm-link" onClick={abrir}>Parâmetros</button></p></>}
    </section></div>
    <aside className="v3-ge-consulta" aria-label="Consulta">
      <section className="v3-borda-luz v3-acao" aria-label="O que pede ação agora"><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>Alex · {L.rotulo}</small><p>{L.numero && <b className="v3-num">{L.numero}</b>}<span>{L.frase}</span></p><p className="v3-ge-apoio">{L.apoio}</p>
        <p className="v3-ge-botoes">{L.botoes.map((b, i) => <button key={b} type="button" className="v3-botao" data-tipo={i === 0 ? 'claro' : undefined} disabled={Boolean(indo)} onClick={() => acao(b)}>{L.nomes[b]}</button>)}</p></div></section>
      <section className="v3-folha v3-cq-bloco" aria-label="O que entra na conta"><header><h2>O que entra na conta</h2></header><p className="v3-cl-apoio">Cada pedido registrado: de quem foi, em qual modelo e quanto custou, em real e em dólar.</p></section>
      {O.length > 0 && <section className="v3-folha v3-cq-bloco" aria-label="De olho"><header><h2>De olho</h2><small className="v3-num">{O.length}</small></header>{O.map((x) => <p key={x.forte} className="v3-mv-regra"><span><b>{x.forte}</b> · {x.texto}</span></p>)}</section>}
      <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('agentes')}><span><b>Agentes</b></span><small>quem pede e quem age</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('automacoes')}><span><b>Automações</b></span><small>as regras que movem sozinhas</small></button></section>
    </aside></div>);
}
