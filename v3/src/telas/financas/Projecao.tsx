// FINANÇAS › PROJEÇÃO (rota `fin_projecao`; inventário v3/inventario/financas-analise-projecao-fechamento.md §4): o
// recado do Vorcaro, os três cenários para 12 meses, o saldo mês a mês com as premissas, o "E se", o ponto de
// equilíbrio, os cenários guardados e as metas. As contas estão em regras/finProjecao.ts. Só os donos.
import { motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { irFin, ROTA_DO_FINANCEIRO, useFinanceiro, useMesDasFinancas } from '../../dados/financeiro';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { confianca } from '../../regras/finAnalise.ts';
import * as P from '../../regras/finProjecao.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import './financas.css';
import { LinhasZero } from './Graficos';
import { EstadoDasFinancas, TopoDasFinancas } from './Pecas';

const TITULO = 'Projeção', SUB = 'pessimista, base e otimista para 12 meses, fôlego e "E se"';
const postar = (corpo: Record<string, unknown>) => pedir(ROTA_DO_FINANCEIRO, { method: 'POST', body: JSON.stringify(corpo) });
type Comum = { d: P.Dados; recarregar: () => void };

export default function FinProjecao() {
  const lida = useFinanceiro(), d = lida.dados as P.Dados | undefined, mes = useMesDasFinancas(lida.dados);
  const [ese, setEse] = useState<P.Ese>(P.ESE_LIMPO), [ajuda, setAjuda] = useState(false);
  const K = useMemo(() => (d?.analise ? P.contas(d, ese) : null), [d, ese]);
  if (!d || !d.analise || !K) return <EstadoDasFinancas titulo={TITULO} sub={SUB} erro={lida.erro?.message || (d ? 'A projeção não veio do servidor.' : '')} aoTentar={lida.recarregar} />;
  const topo = <motion.div variants={chega} className="v3-fn-topo"><TopoDasFinancas titulo={TITULO} sub={SUB} d={lida.dados} mes={mes} ajuda={ajuda} aoAjuda={() => setAjuda((v) => !v)} /></motion.div>;
  // FJ-1: sem extrato, o vazio (antes: três cenários zerados e "o caixa aguenta os 12 meses").
  if (!P.temExtrato(d)) return (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an" variants={cascata()} initial="fora" animate="dentro" aria-label="Finanças: Projeção">{topo}
    <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}><section className="v3-folha v3-cq-bloco" aria-label="Projeção"><p className="v3-cq-estado">{P.VAZIO} <button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_movimento', chip: 'todos' })}>Abrir o Movimento</button></p></section></motion.div></motion.section>);

  const pj = K.pj, L = P.laranja(pj), G = P.grafico(pj, K.sem), conf = confianca(pj.confianca), cob = P.cobertura(pj), E = P.equilibrio(d), recarregar = lida.recarregar;
  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-pj" variants={cascata()} initial="fora" animate="dentro" aria-label="Finanças: Projeção">
      {topo}
      <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{P.AJUDA}</p></div>}
        <section className="v3-borda-luz v3-acao" aria-label="Vorcaro · Tesouraria"><div className="v3-borda-luz-dentro v3-guia"><span className="v3-pj-v" aria-hidden="true">V</span><p><small>Vorcaro · Tesouraria{K.mexeu ? ' · com o "E se"' : ''}</small><b data-tom={L.tom || undefined}>{L.texto}</b></p></div></section>
        <div className="v3-pj-cens">{P.cenarios(pj).map((c) => <div key={c.id} className="v3-folha v3-fo-num" data-base={c.id === 'base' || undefined}><small>{c.nome}</small><b className="v3-num" data-tom={c.negativo ? 'perigo' : undefined}>{c.saldo}</b><span>{c.quando}</span><span>{c.folego}</span></div>)}</div>
        <section className="v3-folha v3-cq-bloco v3-an-bloco" aria-label="Saldo nos próximos 12 meses"><header><h2>Saldo nos próximos 12 meses</h2><em className="v3-an-conf" data-nivel={conf.nivel} title={conf.dica}>{conf.texto}</em></header>
          <LinhasZero series={G.series} rotulos={G.rotulos} descricao={G.descricao} />
          <ul className="v3-pj-prem">{P.premissas(d, pj).map((p) => <li key={p.forte}><b>{p.forte}</b> {p.texto}</li>)}</ul>
          {cob && <p className="v3-fn-nota"><b>{cob.forte}</b>{cob.resto} <button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_clientes', chip: 'sem' })}>Cadastrar contratos</button></p>}</section>
        <div className="v3-fn-par"><ESe d={d} recarregar={recarregar} f={ese} setF={setEse} mexeu={K.mexeu} />
          <section className="v3-folha v3-cq-bloco v3-an-bloco" aria-label="Ponto de equilíbrio"><header><h2>Ponto de equilíbrio</h2></header><div className="v3-oc-minis">{E.minis.map((m) => <span key={m.rotulo}><b className="v3-num">{m.valor}</b><small>{m.rotulo}</small>{m.sub && <small>{m.sub}</small>}</span>)}</div>
            <p className="v3-cl-apoio">{E.frase}</p>{E.barra && <><i className="v3-pj-barra"><i style={{ width: `${E.barra.pct}%` }} /></i><p className="v3-cl-apoio">{E.barra.texto}</p></>}<p className="v3-cl-apoio">{E.nota}</p></section></div>
        <div className="v3-fn-par"><Guardados d={d} recarregar={recarregar} aoAbrir={(g) => setEse(P.eseDe(g))} aberto={ese.id} aoApagar={(id) => { if (ese.id === id) setEse({ ...ese, id: '' }); }} /><Metas key={JSON.stringify(d.analise.metas_guardadas || {})} d={d} recarregar={recarregar} /></div>
      </motion.div>
    </motion.section>
  );
}

const Mes = ({ meses, valor, aoMudar }: { meses: { valor: number; nome: string }[]; valor: number; aoMudar: (n: number) => void }) => <select aria-label="A partir de" value={valor} onChange={(e) => aoMudar(Number(e.target.value))}>{meses.map((m) => <option key={m.valor} value={m.valor}>{m.nome}</option>)}</select>;

function ESe({ d, recarregar, f, setF, mexeu }: Comum & { f: P.Ese; setF: (f: P.Ese) => void; mexeu: boolean }) {
  const [erro, setErro] = useState(''), [indo, setIndo] = useState(false), meses = P.mesesDoEse(d), clientes = P.clientesDoEse(d), maior = P.maiorCliente(d), c = P.cenarioDe(d, f), recusa = P.recusaDoEse(c), tem = P.mexeu(c);
  const lin = <K extends 'contratar' | 'aumentar'>(k: K, i: number, m: Partial<P.Ese[K][number]>) => setF({ ...f, [k]: f[k].map((x, j) => (j === i ? { ...x, ...m } : x)) });
  const guardar = async (e: FormEvent | null, comoNovo = false) => { e?.preventDefault(); if (!tem) { setErro('Mude alguma coisa no "E se" antes de guardar.'); return; } if (recusa) { setErro(recusa); return; } if (indo) return; setErro(''); setIndo(true);
    try { const r = await postar(P.corpoDeGuardar(f, c, comoNovo)) as { cenario?: { id?: string; nome?: string } }; avisar(f.id && !comoNovo ? 'Cenário atualizado.' : 'Cenário guardado.'); setF({ ...f, id: r.cenario?.id || f.id, nome: r.cenario?.nome || f.nome }); recarregar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (<section className="v3-folha v3-cq-bloco v3-an-bloco" aria-label="E se"><header><h2>E se…</h2>{f.id && <small>aberto: {f.nome || 'cenário guardado'}</small>}</header>
    <form className="v3-pj-ese" onSubmit={(e) => void guardar(e)} aria-label="E se">
      <fieldset><legend>Contratar alguém</legend>{f.contratar.map((x, i) => <p key={i}><input inputMode="decimal" placeholder="salário" aria-label="Salário" value={x.salario} onChange={(e) => lin('contratar', i, { salario: e.target.value })} /><span>a partir de</span><Mes meses={meses} valor={x.a_partir} aoMudar={(n) => lin('contratar', i, { a_partir: n })} /><button type="button" className="v3-ficha" aria-label="Tirar" onClick={() => setF({ ...f, contratar: f.contratar.filter((_, j) => j !== i) })}>×</button></p>)}
        <button type="button" className="v3-botao" onClick={() => setF({ ...f, contratar: [...f.contratar, { salario: '', a_partir: Math.min(2, meses.length) }] })}>+ contratação</button></fieldset>
      <fieldset><legend>Mudar o preço de um cliente</legend>{f.aumentar.map((x, i) => <p key={i}><select aria-label="Cliente" value={x.cliente_id} onChange={(e) => lin('aumentar', i, { cliente_id: e.target.value })}><option value="">cliente</option>{clientes.map((k) => <option key={k.id} value={k.id}>{k.nome}</option>)}</select><input inputMode="decimal" placeholder="%" aria-label="Aumento em %" value={x.pct} onChange={(e) => lin('aumentar', i, { pct: e.target.value })} /><span>a partir de</span><Mes meses={meses} valor={x.a_partir} aoMudar={(n) => lin('aumentar', i, { a_partir: n })} /><button type="button" className="v3-ficha" aria-label="Tirar" onClick={() => setF({ ...f, aumentar: f.aumentar.filter((_, j) => j !== i) })}>×</button></p>)}
        <button type="button" className="v3-botao" onClick={() => setF({ ...f, aumentar: [...f.aumentar, { cliente_id: '', pct: '', a_partir: 1 }] })}>+ aumento</button><small>Número negativo reduz o preço.</small></fieldset>
      <fieldset><legend>Perder o maior cliente</legend><p><label className="v3-mv-sempre"><input type="checkbox" disabled={!maior} checked={f.perder_maior} onChange={(e) => setF({ ...f, perder_maior: e.target.checked })} /><span>{maior || 'nenhum cliente com contrato ou pagamento no extrato'}</span></label>{f.perder_maior && <><span>a partir de</span><Mes meses={meses} valor={f.perder_maior_a_partir} aoMudar={(n) => setF({ ...f, perder_maior_a_partir: n })} /></>}</p></fieldset>
      <fieldset><legend>Entradas</legend><p><span>ajustar</span><input inputMode="decimal" placeholder="0" aria-label="Ajuste das entradas em %" value={f.ajuste} onChange={(e) => setF({ ...f, ajuste: e.target.value })} /><span>%</span></p></fieldset>
      {(erro || recusa) && <p className="v3-aj-erro" role="alert">{recusa || erro}</p>}
      <p className="v3-an-acoes"><input maxLength={60} placeholder="nome do cenário" aria-label="Nome do cenário" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo || !tem}>{indo ? 'Guardando…' : f.id ? 'Atualizar cenário' : 'Guardar cenário'}</button>{f.id && <button type="button" className="v3-botao" disabled={indo || !tem} onClick={() => void guardar(null, true)}>Guardar como novo</button>}{(tem || f.id) && <button type="button" className="v3-botao" onClick={() => { setErro(''); setF(P.ESE_LIMPO); }}>Limpar</button>}</p>
      <p className="v3-cl-apoio">Só simulação: nada é lançado. O "E se" vale para os três cenários{mexeu ? '; a linha tracejada laranja é o base sem ele' : ''}.</p></form></section>);
}

function Guardados({ d, recarregar, aoAbrir, aberto, aoApagar }: Comum & { aoAbrir: (g: P.Guardado) => void; aberto: string; aoApagar: (id: string) => void }) {
  const G = useMemo(() => P.guardados(d), [d]), [indo, setIndo] = useState('');
  const apagar = async (id: string, nome: string) => { if (indo || (await perguntar({ titulo: 'Apagar este cenário?', texto: `"${nome}" sai da lista dos guardados. Não dá para desfazer.`, confirmar: 'Apagar', perigo: true })) == null) return; setIndo(id); try { await postar(P.corpoDeApagar(id)); avisar('Cenário apagado.'); aoApagar(id); recarregar(); } catch (x) { avisar(mensagemDe(x), { tipo: 'erro' }); } finally { setIndo(''); } };
  return (<section className="v3-folha v3-cq-bloco v3-an-bloco" aria-label="Cenários guardados"><header><h2>Cenários guardados</h2></header>
    {!G ? <p className="v3-cq-estado">{P.SEM_GUARDADOS}</p> : <><table className="v3-an-tab v3-pj-tab"><thead><tr><th>Cenário</th><th>{G.coluna}</th><th>Menor saldo</th><th>Fôlego</th><th>1º dia negativo</th><th /></tr></thead>
      <tbody>{G.linhas.map((l) => <tr key={l.id || 'sem'} data-aberto={(l.id && l.id === aberto) || undefined}><th>{l.nome}{l.antigo && <small> · do "E se" antigo</small>}</th><td data-tom={l.negativo ? 'perigo' : undefined}>{l.saldo}</td><td>{l.menor}</td><td>{l.folego}</td><td>{l.dia}</td>
        <td>{l.id && <>{l.abre && <button type="button" className="v3-dm-link" onClick={() => { const g = P.guardadoDe(d, l.id); if (g) aoAbrir(g); }}>abrir</button>} <button type="button" className="v3-dm-link" disabled={Boolean(indo)} onClick={() => void apagar(l.id, l.nome)}>apagar</button></>}</td></tr>)}</tbody></table>
      <p className="v3-cl-apoio">Todas as linhas são refeitas aqui com o extrato de agora, para a comparação ser só o cenário.</p></>}</section>);
}

function Metas({ d, recarregar }: Comum) {
  const [f, setF] = useState<P.MetasForm>(() => P.metasIniciais(d)), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), M = P.metas(d);
  const salvar = async (e: FormEvent) => { e.preventDefault(); const r = P.recusaDasMetas(f); if (r) { setErro(r); return; } if (indo) return; setErro(''); setIndo(true); try { await postar(P.corpoDasMetas(f)); avisar('Metas salvas.'); recarregar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (<section className="v3-folha v3-cq-bloco v3-an-bloco" aria-label="Metas"><header><h2>Metas</h2></header>
    <form className="v3-pj-metas" onSubmit={salvar} aria-label="Metas">{M.map((m) => <div key={m.campo}><label><b>{m.rotulo}</b><input inputMode="decimal" value={f[m.campo]} onChange={(e) => setF({ ...f, [m.campo]: e.target.value })} /></label>{m.barra && <i className="v3-pj-barra" data-ok={m.barra.ok || undefined}><i style={{ width: `${m.barra.pct}%` }} /></i>}{m.texto && <small>{m.texto}</small>}</div>)}
      {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}<p className="v3-an-acoes"><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar metas'}</button></p><p className="v3-cl-apoio">{P.NOTA_DAS_METAS}</p></form></section>);
}
