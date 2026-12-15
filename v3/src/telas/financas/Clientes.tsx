// FINANÇAS › CLIENTES (rota `fin_clientes`; inventário v3/inventario/financas-clientes-pessoas-assinaturas.md §2 a §5):
// cada cliente no mês do topo (contratado, pago, como pagou), as casas dos meses e a margem real; ao lado, a carteira
// ou a ficha do cliente, com o contrato. As contas estão em regras/finClientes.ts. Só os donos.
import { motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { irFin, ROTA_DO_FINANCEIRO, tomarDestino, useFinanceiro, useMesDasFinancas } from '../../dados/financeiro';
import { cascata, chega } from '../../motor/movimento';
import * as C from '../../regras/finClientes.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import './financas.css';
import { EstadoDasFinancas, TopoDasFinancas } from './Pecas';

const TITULO = 'Clientes', SUB = 'cada cliente mês a mês, com a margem real e a ficha';

export default function FinClientes() {
  const lida = useFinanceiro(), d = lida.dados as C.Dados | undefined, mes = useMesDasFinancas(lida.dados);
  const [ficha, setFicha] = useState('todos'), [busca, setBusca] = useState(''), [sel, setSel] = useState(''), [ajuda, setAjuda] = useState(false), pronto = Boolean(d?.por_cliente);
  useEffect(() => { if (!pronto) return; const x = tomarDestino('fin_clientes'); if (!x) return; if (x.chip) setFicha(C.fichaValida(x.chip)); if (x.cliente) setSel(String(x.cliente)); }, [pronto]);
  const mg = useMemo(() => (d ? C.margens(d) : new Map<string, number | null>()), [d]), lista = useMemo(() => (d && mes ? C.filtrar(d, mes, ficha, busca) : []), [d, mes, ficha, busca]);
  if (!d || !Array.isArray(d.transacoes)) return <EstadoDasFinancas titulo={TITULO} sub={SUB} erro={lida.erro?.message || (d ? 'O Financeiro não veio inteiro do servidor.' : '')} aoTentar={lida.recarregar} />;

  const N = C.numeros(d, mes), cab = C.cabecalho(d, mes), K = C.carteira(d), F = sel ? C.ficha(d, sel, mes) : null, total = C.linhas(d).length;
  const irFicha = (id: string) => { setFicha(id); const visiveis = C.filtrar(d, mes, id, busca); if (sel && !visiveis.some((l) => String(l.cliente_id) === sel)) setSel(''); };

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-fc" variants={cascata()} initial="fora" animate="dentro" aria-label="Finanças: Clientes">
      <motion.div variants={chega} className="v3-fn-topo"><TopoDasFinancas titulo={TITULO} sub={C.frase(d, mes)} d={lida.dados} mes={mes} ajuda={ajuda} aoAjuda={() => setAjuda((v) => !v)}>
        <input type="search" className="v3-fo-busca" placeholder="Buscar cliente" aria-label="Buscar cliente" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} /></TopoDasFinancas></motion.div>

      <motion.div className="v3-ca-main v3-fc-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{C.AJUDA}</p></div>}
        <div className="v3-fo-nums v3-fc-nums" data-n={N.itens.length}>{N.itens.map((n) => { const dentro = <><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}</b><span>{n.sub}</span></>; return n.ficha ? <button key={n.id} type="button" className="v3-folha v3-fo-num" onClick={() => irFicha(n.ficha)}>{dentro}</button> : <div key={n.id} className="v3-folha v3-fo-num">{dentro}</div>; })}</div>
        {N.fora && <p className="v3-folha v3-fn-nota" data-tipo="aviso" role="status">{C.FORA_DA_GRADE}</p>}
        <section className="v3-folha v3-ca-folha v3-fc-folha" aria-label="Clientes">
          <p className="v3-fo-fichas" role="radiogroup" aria-label="Filtrar os clientes">{C.fichas(d, mes).map((x) => <button key={x.id} type="button" role="radio" className="v3-ficha" aria-checked={C.fichaValida(ficha) === x.id} onClick={() => irFicha(x.id)}>{x.nome} <b className="v3-num">{x.n}</b></button>)}</p>
          <div className="v3-fc-lin v3-fc-cab" aria-hidden="true" style={{ ['--m' as string]: cab.meses.length }}><span>Cliente</span><span>Contrato</span><span>{cab.pagou}</span><span>Como pagou</span><span className="v3-fc-casas">{cab.meses.map((m) => <i key={m.mes}>{m.rotulo}</i>)}</span><span>Margem</span></div>
          <div className="v3-ca-lista" role="list" aria-label="Clientes">
            {!lista.length ? <div className="v3-cq-estado">{C.vazioDaGrade(d, total > 0)}{!total && <> <button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_movimento', chip: 'entradas' })}>Ligar no Movimento</button></>}</div>
            : lista.map((l) => { const x = C.daGrade(d, l, mes, mg); return (<button key={x.id} type="button" role="listitem" className="v3-fc-lin" style={{ ['--m' as string]: cab.meses.length }} aria-pressed={sel === x.id} onClick={() => setSel(sel === x.id ? '' : x.id)}>
              <span><b>{x.nome}</b></span><span className="v3-num">{x.contrato || <em data-tom="alerta">cadastrar</em>}</span><span className="v3-num">{x.pagou}</span><span className="v3-fc-como" data-tom={x.como.tom || undefined}><i><i style={{ width: `${x.como.barra}%` }} /></i>{x.como.texto}</span>
              <span className="v3-fc-casas">{x.casas.map((c) => <i key={c.mes} data-tom={c.tom || undefined} title={c.dica}>{c.simbolo}</i>)}</span><span className="v3-num" data-tom={x.margemBaixa ? 'perigo' : undefined}>{x.margem}</span></button>); })}
          </div><p className="v3-pk-olho">{C.PE_DA_GRADE}</p></section>
      </motion.div>

      <motion.aside className="v3-fo-lado v3-mv-lado" variants={chega} aria-label={F ? 'Ficha do cliente' : 'Carteira'}>
        {!F ? <section className="v3-folha v3-cq-bloco" aria-label="Carteira"><header><h2>Carteira</h2></header><div className="v3-oc-minis">{K.minis.map((m) => <span key={m.rotulo}><b className="v3-num" data-tom={m.tom || undefined}>{m.valor}</b><small>{m.rotulo}</small></span>)}</div><p className="v3-cl-apoio">{K.texto}</p>
          {K.maior && <button type="button" className="v3-cq-item" onClick={() => { setFicha('todos'); setSel(K.maior!.id); }}><span><b>Abrir {K.maior.nome}</b></span></button>}<p className="v3-cl-apoio">Toque num cliente para abrir a ficha.</p></section>
        : <>
          <section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Ficha do cliente"><header><h2 title={F.nome}>{F.nome}</h2><button type="button" className="v3-ficha" aria-label="Fechar ficha" onClick={() => setSel('')}>×</button></header><p className="v3-cl-apoio">{F.sub}</p>
            <Contrato key={F.id} d={d} id={F.id} temContrato={F.temContrato} recarregar={lida.recarregar} /></section>
          <section className="v3-folha v3-cq-bloco" aria-label={F.pagou.titulo}><header><h2>{F.pagou.titulo}</h2></header>
            {!F.pagou.itens.length ? <p className="v3-cq-estado">{F.pagou.vazio}</p> : F.pagou.itens.map((i) => <p key={i.chave} className="v3-mv-regra"><span>{i.texto}</span><em className="v3-num">{i.valor}</em><button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_movimento', chip: 'todos', lancamento: i.id })}>abrir</button></p>)}
            <p className="v3-mv-regra"><span><b>{F.pagou.total}</b></span></p>{F.pagou.falta && <p className="v3-mv-regra"><span data-tom={F.pagou.falta.tom || undefined}>{F.pagou.falta.rotulo}</span><em className="v3-num" data-tom={F.pagou.falta.tom || undefined}>{F.pagou.falta.valor}</em></p>}
            <div className="v3-oc-minis">{F.minis.map((m) => <span key={m.rotulo}><b className="v3-num" data-tom={m.tom || undefined}>{m.valor}</b><small>{m.rotulo}</small></span>)}</div></section>
          {F.pontos.length > 0 && <section className="v3-folha v3-cq-bloco" aria-label="Dia em que pagou, mês a mês"><header><h2>Dia em que pagou</h2><small>mês a mês</small></header><DiaEmQuePagou pontos={F.pontos} descricao={F.descricaoDosPontos} /></section>}
          <section className="v3-folha v3-cq-bloco" aria-label="Lançamentos dele"><header><h2>Lançamentos dele</h2><small>{F.lancamentos.length || ''}</small></header>
            {!F.lancamentos.length ? <p className="v3-cq-estado">Nenhuma entrada ligada a este cliente no extrato.</p> : <div className="v3-fc-lanc">{F.lancamentos.map((x) => <p key={x.chave} className="v3-mv-regra"><span>{x.texto}{x.pilula && <> <em className="v3-ta-selo" data-tom={x.pilula === 'Não pago' ? 'perigo' : 'alerta'}>{x.pilula}</em></>}</span><em className="v3-num">{x.valor}</em><button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_movimento', chip: 'todos', lancamento: x.id, mes: x.mes })}>abrir</button></p>)}</div>}
            <button type="button" className="v3-cq-item" onClick={() => irFin({ aba: 'fin_movimento', chip: 'entradas', busca: F.nome })}><span><b>Ver no Movimento</b></span><small>as entradas dele</small></button></section></>}
      </motion.aside>
    </motion.section>
  );
}

// O dia do mês em que o cliente pagou (1 no alto, 31 embaixo); mês em aberto ganha um ponto vazado na base.
function DiaEmQuePagou({ pontos, descricao }: { pontos: { mes: string; rotulo: string; dia: number | null; aberto: boolean }[]; descricao: string }) {
  const n = pontos.length, x = (i: number) => (n > 1 ? 8 + (i / (n - 1)) * 84 : 50), y = (dia: number) => 10 + ((Math.min(31, dia) - 1) / 30) * 26, com = pontos.map((p, i) => ({ ...p, i })).filter((p) => p.dia != null);
  return (<svg className="v3-fc-dias" viewBox="0 0 100 52" role="img" aria-label={descricao}>
    {com.length > 1 && <polyline points={com.map((p) => `${x(p.i)},${y(p.dia!)}`).join(' ')} />}
    {pontos.map((p, i) => <g key={p.mes}>{p.dia != null ? <><circle cx={x(i)} cy={y(p.dia)} r="1.6" /><text x={x(i)} y={y(p.dia) - 3.2} textAnchor="middle">dia {p.dia}</text></> : p.aberto ? <circle cx={x(i)} cy="38" r="1.6" data-aberto="" /> : null}<text x={x(i)} y="49" textAnchor="middle" data-eixo="">{p.rotulo}</text></g>)}</svg>);
}

function Contrato({ d, id, temContrato, recarregar }: { d: C.Dados; id: string; temContrato: boolean; recarregar: () => void }) {
  const [c, setC] = useState<C.Contrato>(() => C.contratoInicial(d, id)), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), p = (m: Partial<C.Contrato>) => setC({ ...c, ...m });
  const salvar = async (e: FormEvent) => { e.preventDefault(); const r = C.recusaDoContrato(c); if (r) { setErro(r); return; } if (indo) return; setErro(''); setIndo(true);
    try { await pedir(ROTA_DO_FINANCEIRO, { method: 'POST', body: JSON.stringify(C.corpoDoContrato(id, c)) }); avisar('Contrato salvo.'); recarregar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (<form className="v3-fo-form v3-mv-form" onSubmit={salvar} aria-label="Contrato">
    <div className="v3-fu-par"><label><b>Valor por mês</b><input inputMode="decimal" placeholder="0,00" value={c.valor_mensal} onChange={(e) => p({ valor_mensal: e.target.value })} /></label><label><b>Vence todo dia</b><input inputMode="numeric" maxLength={2} placeholder="último dia" value={c.dia_vencimento} onChange={(e) => p({ dia_vencimento: e.target.value })} /></label></div>
    <div className="v3-fu-par"><label><b>Início</b><input type="date" value={c.inicio} onChange={(e) => p({ inicio: e.target.value })} /></label><label><b>Fim</b><input type="date" disabled={c.sem_fim} value={c.sem_fim ? '' : c.fim} onChange={(e) => p({ fim: e.target.value })} /></label></div>
    <label className="v3-mv-sempre"><input type="checkbox" checked={c.sem_fim} onChange={(e) => p({ sem_fim: e.target.checked })} /><span>sem fim</span></label>
    <div className="v3-fu-par"><label><b>Reajuste em</b><input type="date" value={c.reajuste_em} onChange={(e) => p({ reajuste_em: e.target.value })} /></label><label><b>Reajuste (%)</b><input inputMode="decimal" placeholder="0" maxLength={7} value={c.reajuste_pct} onChange={(e) => p({ reajuste_pct: e.target.value })} /></label></div>
    <div className="v3-fu-par"><label><b>Situação</b><select value={c.status} onChange={(e) => p({ status: e.target.value })}>{C.SITUACOES.map(([v, nome]) => <option key={v} value={v}>{nome}</option>)}</select></label><label><b>Renovação</b><input type="date" value={c.renovacao} onChange={(e) => p({ renovacao: e.target.value })} /></label></div>
    <label><b>Observação</b><input maxLength={1000} placeholder="o que está incluso, forma de pagamento" value={c.observacao} onChange={(e) => p({ observacao: e.target.value })} /></label>
    <details className="v3-fn-passos"><summary>O que cada campo muda</summary><ol>{C.NOTAS_DO_CONTRATO.map((t) => <li key={t}>{t}</li>)}</ol></details>
    {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}<p className="v3-fo-pe"><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : temContrato ? 'Salvar contrato' : 'Cadastrar contrato'}</button></p></form>);
}
