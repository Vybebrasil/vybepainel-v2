// FINANÇAS › PESSOAS (rota `fin_pessoas`; inventário v3/inventario/financas-clientes-pessoas-assinaturas.md §6 a §8):
// combinado × o que cada pessoa recebeu, o vale e o desconto no salário; gente que não é fixa; ao lado, um conteúdo
// por vez (lançar à mão, a ficha da pessoa ou "Informar o combinado"). As contas vêm do servidor; o que a tela mostra
// e manda está em regras/finPessoas.ts. Só os donos.
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { irFin, ROTA_DO_FINANCEIRO, tomarDestino, useFinanceiro, useMesDasFinancas } from '../../dados/financeiro';
import { cascata, chega } from '../../motor/movimento';
import { rs } from '../../regras/finHoje.ts';
import { perguntar } from '../../pecas/Confirmar';
import type { Mov } from '../../regras/finMovimento.ts';
import * as P from '../../regras/finPessoas.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import './financas.css';
import { LancarAMao } from './LancarAMao';
import { EstadoDasFinancas, Linhas, TopoDasFinancas } from './Pecas';

const TITULO = 'Pessoas', SUB = 'combinado × o que cada pessoa recebeu, o vale e o desconto no salário';
const postar = (corpo: Record<string, unknown>) => pedir(ROTA_DO_FINANCEIRO, { method: 'POST', body: JSON.stringify(corpo) });
type Comum = { d: P.Dados; recarregar: () => void };

// Uma gravação por vez: manda, avisa, relê; o erro fica no formulário que chamou.
function useAcao(recarregar: () => void) {
  const [indo, setIndo] = useState(false), [erro, setErro] = useState('');
  const rodar = async (corpo: Record<string, unknown>, aviso: string, depois?: () => void) => { if (indo) return; setErro(''); setIndo(true); try { await postar(corpo); if (aviso) avisar(aviso); recarregar(); depois?.(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return { indo, erro, setErro, rodar };
}
const abrir = (id: string, mes: string) => irFin({ aba: 'fin_movimento', chip: 'todos', lancamento: id, mes });

export default function FinPessoas() {
  const lida = useFinanceiro(), d = lida.dados as P.Dados | undefined, mes = useMesDasFinancas(lida.dados);
  const [sel, setSel] = useState(''), [mao, setMao] = useState(false), [ajuda, setAjuda] = useState(false), pronto = Boolean(d?.contas_pessoas);
  useEffect(() => { if (!pronto) return; const x = tomarDestino('fin_pessoas'); if (x?.pessoa) { setSel(String(x.pessoa)); setMao(false); } }, [pronto]);
  if (!d || !Array.isArray(d.contas_pessoas)) return <EstadoDasFinancas titulo={TITULO} sub={SUB} erro={lida.erro?.message || (d ? 'O Financeiro não veio inteiro do servidor.' : '')} aoTentar={lida.recarregar} />;

  const N = P.numeros(d, mes), L = P.lista(d, mes), V = P.freelas(d, mes), F = sel && !mao ? P.ficha(d, sel, mes) : null, recarregar = lida.recarregar;
  const linha = (x: ReturnType<typeof P.daLista>) => (<button key={x.id} type="button" role="listitem" className="v3-fp-lin" aria-pressed={sel === x.id && !mao} onClick={() => { setSel(x.id); setMao(false); }}>
    <span className="v3-fp-quem"><i data-cor={x.cor} aria-hidden="true">{x.iniciais}</i><span><b>{x.nome}</b>{x.notas.map((n) => <small key={n.texto} data-tom={n.tom || undefined}>{n.texto}</small>)}</span></span>
    {x.trilho ? <span className="v3-fp-trilho" aria-hidden="true"><i style={{ width: `${x.trilho.ate}%` }} /><i data-passou="" style={{ left: `${x.trilho.ate}%`, width: `${x.trilho.passou}%` }} />{x.trilho.marca != null && <u style={{ left: `${x.trilho.marca}%` }} />}</span> : <span className="v3-fp-ret">{x.retiradas}</span>}
    <span className="v3-num">{x.combinado}</span><span className="v3-num">{x.recebeu}</span><span className="v3-num" data-tom={x.vale !== '—' ? 'roxo' : undefined}>{x.vale}</span></button>);

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-fc v3-fp" variants={cascata()} initial="fora" animate="dentro" aria-label="Finanças: Pessoas">
      <motion.div variants={chega} className="v3-fn-topo"><TopoDasFinancas titulo={TITULO} sub={P.frase(d, mes)} d={lida.dados} mes={mes} ajuda={ajuda} aoAjuda={() => setAjuda((v) => !v)}>
        <button type="button" className="v3-botao" aria-expanded={mao} onClick={() => setMao(!mao)}>Lançar gasto variável</button></TopoDasFinancas></motion.div>

      <motion.div className="v3-ca-main v3-fp-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{P.AJUDA}</p></div>}
        <div className="v3-fo-nums v3-fc-nums">{N.map((n) => <div key={n.id} className="v3-folha v3-fo-num"><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}</b><span>{n.sub}</span></div>)}</div>
        <section className="v3-folha v3-ca-folha v3-fp-folha" aria-label="Pessoas">
          <div className="v3-fp-lin v3-fc-cab" aria-hidden="true"><span>Pessoa</span><span>Recebeu × combinado</span><span>Combinado</span><span>Recebeu</span><span>Vale</span></div>
          <div className="v3-ca-lista" role="list" aria-label="Pessoas">
            {!L.equipe.length && !L.socios.length ? <div className="v3-cq-estado">{P.LISTA_VAZIA} <button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_movimento', chip: 'saidas' })}>Abrir o Movimento</button></div>
            : <>{L.equipe.map(linha)}{L.socios.length > 0 && <p className="v3-mv-dia" role="presentation">Sócios · pró-labore e retiradas</p>}{L.socios.map(linha)}</>}
          </div><p className="v3-pk-olho">{P.PE_DA_LISTA}</p></section>
        <section className="v3-folha v3-cq-bloco v3-fp-var" aria-label={V.titulo}><header><h2>{V.titulo}</h2><small className="v3-num">{V.n ? rs(V.total) : ''}</small></header>
          {!V.n ? <p className="v3-cq-estado">{P.SEM_FREELA}</p> : <div className="v3-fc-lanc">{V.itens.map((i) => <p key={i.chave} className="v3-mv-regra"><span><b>{i.nome}</b> <small>{i.sub}</small></span><em className="v3-num">{i.valor}</em><button type="button" className="v3-dm-link" onClick={() => abrir(i.id, i.mes)}>abrir</button></p>)}</div>}</section>
      </motion.div>

      <motion.aside className="v3-fo-lado v3-mv-lado" variants={chega} aria-label={mao ? 'Lançar à mão' : F ? 'Ficha da pessoa' : 'Informar o combinado'}>
        {mao ? <><LancarAMao d={d as unknown as Mov} categoria="freela" aoFechar={() => setMao(false)} aoGravar={recarregar} /><p className="v3-folha v3-fn-nota">Aqui entra o que foi pago fora da conta do banco. O Pix a freela já vem do extrato: no Movimento, ponha a categoria "Freela / prestador".</p></>
        : F ? <Ficha key={F.id} d={d} F={F} recarregar={recarregar} aoFechar={() => setSel('')} aoTrocar={setSel} />
        : <Informar d={d} recarregar={recarregar} />}
      </motion.aside>
    </motion.section>
  );
}

function Desde({ d, valor, vazio, rotulo, aoMudar }: { d: P.Dados; valor: string; vazio: string; rotulo: string; aoMudar: (m: string) => void }) {
  return <select aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.target.value)}><option value="">{vazio}</option>{P.mesesParaDesde(d, valor).map((m) => <option key={m.mes} value={m.mes}>{m.nome}</option>)}</select>;
}

// Quem é do time e ainda não tem conta aqui: informar o combinado ou tirar da lista.
function Informar({ d, recarregar }: Comum) {
  const faltam = P.semConta(d), junt = P.juntadas(d), fora = P.foraDePessoas(d), a = useAcao(recarregar);
  return (<section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Informar o combinado"><header><h2>Informar o combinado</h2><small>{faltam.length || ''}</small></header>
    {!faltam.length ? <p className="v3-cq-estado">Todo mundo do time já tem conta aqui. Toque numa pessoa para abrir a ficha.</p> : faltam.map((p) => <LinhaDoCombinado key={p.id} d={d} p={p} recarregar={recarregar} />)}
    {a.erro && <p className="v3-aj-erro" role="alert">{a.erro}</p>}
    {junt.length > 0 && <details className="v3-fn-passos"><summary>Pessoas juntadas · {junt.length}</summary>{junt.map((j) => <p key={j.de} className="v3-mv-regra"><span>{j.texto}</span><button type="button" className="v3-dm-link" disabled={a.indo} onClick={() => void a.rodar(P.corpoDeSeparar(j.de), 'Junção desfeita.')}>desfazer</button></p>)}</details>}
    {fora.length > 0 && <details className="v3-fn-passos"><summary>Fora de Pessoas · {fora.length}</summary>{fora.map((p) => <p key={p.id} className="v3-mv-regra"><span>{p.nome}</span><button type="button" className="v3-dm-link" disabled={a.indo} onClick={() => void a.rodar(P.corpoDeFora(p.id, false), 'Voltou para Pessoas.')}>trazer de volta</button></p>)}<p>Quem volta por aqui vem sem combinado: informe de novo.</p></details>}</section>);
}
function LinhaDoCombinado({ d, p, recarregar }: Comum & { p: { id: string; nome: string } }) {
  const [f, setF] = useState<P.Combinado>({ valor: '', desde: '' }), a = useAcao(recarregar);
  const salvar = (e: FormEvent) => { e.preventDefault(); const r = P.recusaDoCombinado(f); if (r) { a.setErro(r); return; } void a.rodar(P.corpoDoCombinado(p.id, f), 'Combinado salvo.'); };
  const tirar = async () => { if ((await perguntar(P.perguntaDeFora(d, p.id, p.nome))) == null) return; void a.rodar(P.corpoDeFora(p.id, true), '', () => avisar(`${p.nome} saiu de Pessoas.`, { ms: 6000, desfazer: () => { void postar(P.corpoDeFora(p.id, false)).then(() => { avisar('Voltou para Pessoas.'); recarregar(); }).catch((x) => avisar(mensagemDe(x), { tipo: 'erro' })); } })); };
  return (<form className="v3-fo-form v3-mv-form v3-fp-comb" onSubmit={salvar} aria-label={`Combinado de ${p.nome}`}><b>{p.nome}</b>
    <div className="v3-fu-par"><input inputMode="decimal" placeholder="combinado" aria-label={`Combinado de ${p.nome}`} value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /><Desde d={d} valor={f.desde} vazio="desde sempre" rotulo={`Desde quando, ${p.nome}`} aoMudar={(m) => setF({ ...f, desde: m })} /></div>
    {a.erro && <p className="v3-aj-erro" role="alert">{a.erro}</p>}
    <p className="v3-fo-pe"><button type="button" className="v3-botao" disabled={a.indo} title="Não recebe da Vybe: tirar da lista" aria-label={`Tirar ${p.nome} de Pessoas`} onClick={() => void tirar()}>Tirar da lista</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={a.indo}>{a.indo ? 'Salvando…' : 'Salvar'}</button></p></form>);
}

type DaFicha = NonNullable<ReturnType<typeof P.ficha>>;
function Ficha({ d, F, recarregar, aoFechar, aoTrocar }: Comum & { F: DaFicha; aoFechar: () => void; aoTrocar: (id: string) => void }) {
  const c = P.contaDe(d, F.id)!, a = useAcao(recarregar), v = useAcao(recarregar), h = useAcao(recarregar), [juntar, setJuntar] = useState(''), [desc, setDesc] = useState<P.Desconto | null>(null), [aj, setAj] = useState<P.AjusteForm | null>(null);
  const tirar = async () => { if ((await perguntar(P.perguntaDeFora(d, F.id, F.nome))) == null) return; const voltar = P.corposDeVoltar(d, F.id);
    void a.rodar(P.corpoDeFora(F.id, true), '', () => { aoFechar(); avisar(`${F.nome} saiu de Pessoas.`, { ms: 6000, desfazer: () => { void voltar.reduce((p, corpo) => p.then(() => postar(corpo)), Promise.resolve() as Promise<unknown>).then(() => { avisar(`${F.nome} de volta, com o combinado.`); recarregar(); }).catch((x) => avisar(mensagemDe(x), { tipo: 'erro' })); } }); }); };
  const descontar = (e: FormEvent) => { e.preventDefault(); if (!desc) return; const r = P.recusaDoDesconto(c, desc); if (r) { v.setErro(r); return; } void v.rodar(P.corpoDoDesconto(F.id, desc), P.avisoDoDesconto(d, desc), () => setDesc(null)); };
  const lancar = (e: FormEvent) => { e.preventDefault(); if (!aj) return; const r = P.recusaDoAjuste(aj); if (r) { h.setErro(r); return; } void h.rodar(P.corpoDoAjuste(F.id, aj), 'Lançado no vale.', () => setAj(null)); };
  const V = F.valeBloco, H = F.historico;
  return (<>
    <section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Ficha da pessoa"><header><h2 title={F.nome}>{F.nome}</h2><button type="button" className="v3-ficha" aria-label="Fechar ficha" onClick={aoFechar}>×</button></header><p className="v3-cl-apoio">{F.sub}</p>
      <div className="v3-oc-minis">{F.minis.map((m) => <span key={m.rotulo}><b className="v3-num" data-tom={m.tom || undefined}>{m.valor}</b><small>{m.rotulo}</small></span>)}</div>
      <Combinado d={d} id={F.id} tem={F.combinado} recarregar={recarregar} />
      {F.duplicados.map((p) => <div key={p.chave} className="v3-fp-dup" role="group" aria-label="Possível duplicado"><b>Possível duplicado</b><p>{p.texto}</p><p>Fica <b>{p.fica.nome}</b> ({p.fica.resumo})</p><p>Sai <b>{p.sai.nome}</b> ({p.sai.resumo})</p>
        {p.bloqueio ? <p data-tom="alerta">{p.bloqueio}</p> : juntar !== p.chave ? <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => setJuntar(p.chave)}>Juntar em {p.fica.nome}</button></p>
        : <><p>{p.confirma}</p><p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => setJuntar('')}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={a.indo} onClick={() => void a.rodar(P.corpoDeJuntar(p.sai.id, p.fica.id), 'Pessoas juntadas.', () => { setJuntar(''); aoTrocar(p.fica.id); })}>{a.indo ? 'Juntando…' : 'Confirmar junção'}</button></p></>}</div>)}
      {a.erro && <p className="v3-aj-erro" role="alert">{a.erro}</p>}</section>

    <section className="v3-folha v3-cq-bloco" aria-label={F.recebeu.titulo}><header><h2>{F.recebeu.titulo}</h2></header>
      {!F.recebeu.itens.length ? <p className="v3-cq-estado">{F.recebeu.vazio}</p> : <>{F.recebeu.itens.map((i) => <p key={i.chave} className="v3-mv-regra v3-fp-item"><span><i title={i.texto}>{i.texto}</i><small>{i.tipo && <em className="v3-ta-selo" data-tom={i.tom}>{i.tipo}</em>}{i.sub}{i.origem ? ` · ${i.origem}` : ''}</small></span><em className="v3-num">{i.valor}</em><button type="button" className="v3-dm-link" onClick={() => abrir(i.id, i.mes)}>abrir</button></p>)}
        {F.recebeu.totais.map((t, k) => <p key={t.rotulo} className="v3-mv-regra"><span>{k === F.recebeu.totais.length - 1 ? <b>{t.rotulo}</b> : t.rotulo}</span><em className="v3-num">{t.valor}</em></p>)}</>}</section>

    {F.salarios.map((s) => <section key={s.titulo} className="v3-folha v3-cq-bloco" aria-label={s.titulo}><header><h2>{s.titulo}</h2></header>{s.linhas.map((l) => <p key={l.rotulo} className="v3-mv-regra"><span data-tom={l.tom || undefined}>{l.rotulo}</span><em className="v3-num" data-tom={l.tom || undefined}>{l.valor}</em></p>)}</section>)}

    {(V || F.semVale) && <section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Vale"><header><h2>Vale</h2></header>
      {F.semVale && <p className="v3-cq-estado">{F.semVale}</p>}
      {V && <>{V.serie && <Linhas series={[{ nome: 'Vale acumulado', valores: V.serie.valores, cor: '4' }]} rotulos={V.serie.rotulos} descricao={V.serie.descricao} altura={90} />}
        {V.origem.length > 0 && <><p className="v3-cl-apoio">De onde vem</p>{V.origem.map((o) => <p key={o.chave} className="v3-mv-regra"><span>{o.texto}</span><em className="v3-num">{o.valor}</em></p>)}<p className="v3-mv-regra"><span><b>Vale agora</b></span><em className="v3-num" data-tom="roxo">{V.total}</em></p></>}
        {V.planos.map((p) => <p key={p.id} className="v3-mv-regra"><span data-tom={p.semEfeito ? 'alerta' : 'roxo'}>{p.texto}{p.semEfeito && <small>{P.PLANO_SEM_EFEITO}</small>}</span><em className="v3-num">{p.valor}</em><button type="button" className="v3-dm-link" disabled={v.indo} onClick={() => void v.rodar(P.corpoDeTirarAjuste(p.id), 'Ajuste desfeito.')}>tirar</button></p>)}
        {V.podeDescontar && (!desc ? <button type="button" className="v3-cq-item" onClick={() => { v.setErro(''); setDesc(P.descontoInicial(c)); }}><span><b>Jogar o vale para {P.mesCom(d, V.alvo)}</b></span><small>desconta do salário</small></button>
        : <form className="v3-fo-form v3-mv-form" onSubmit={descontar} aria-label="Descontar o vale no salário"><div className="v3-fu-par"><label><b>Descontar</b><input inputMode="decimal" value={desc.valor} onChange={(e) => setDesc({ ...desc, valor: e.target.value })} /></label><label><b>No salário de</b><select value={desc.mes} onChange={(e) => setDesc({ ...desc, mes: e.target.value })}>{P.mesesDoDesconto(c).map((m) => <option key={m} value={m}>{P.mesCom(d, m)}</option>)}</select></label></div>
          <p className="v3-cl-apoio">É um plano, não dinheiro: o vale só cai quando o mês fecha com a pessoa tendo recebido menos.</p>
          {v.erro && <p className="v3-aj-erro" role="alert">{v.erro}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => { v.setErro(''); setDesc(null); }}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={v.indo}>{v.indo ? 'Guardando…' : 'Descontar'}</button></p></form>)}{!desc && v.erro && <p className="v3-aj-erro" role="alert">{v.erro}</p>}</>}</section>}

    <section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Apelidos"><header><h2>Apelidos</h2></header><Apelidos key={F.apelidos} id={F.id} inicial={F.apelidos} recarregar={recarregar} /></section>

    <section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Histórico"><details className="v3-fn-passos v3-fp-hist"><summary>Histórico: mês a mês, Pix e ajustes à mão</summary>
      {!H.meses.length ? <p>Nenhum mês com extrato ainda.</p> : <table className="v3-fp-tab"><thead><tr><th>Mês</th><th>Comb.</th><th>Pago</th><th>No mês</th><th>Vale</th></tr></thead><tbody>{H.meses.map((m) => <tr key={m.mes}><td>{m.rotulo}</td><td>{m.combinado}</td><td>{m.pago}</td><td>{m.noMes}</td><td>{m.vale}</td></tr>)}</tbody></table>}
      <p>{P.LEGENDA_DO_VALE}</p>
      <p><b>Pix que compõem · {H.itens.length}</b></p>
      {!H.itens.length ? <p>Nenhum Pix atribuído a esta pessoa. No Movimento, escolha "Para quem".</p> : <div className="v3-fc-lanc">{H.itens.map((i) => <p key={i.chave} className="v3-mv-regra v3-fp-item"><span><i title={i.texto}>{i.texto}</i><small>{i.sub}</small></span><em className="v3-num">{i.valor}</em><button type="button" className="v3-dm-link" onClick={() => abrir(i.id, i.mes)}>abrir</button></p>)}</div>}
      <p><b>Devolveu ou abateu à mão</b></p>
      {!H.ajustes.length ? <p>Nenhum.</p> : H.ajustes.map((x) => <p key={x.id} className="v3-mv-regra"><span>{x.texto}</span><em className="v3-num">{x.valor}</em><button type="button" className="v3-dm-link" disabled={h.indo} onClick={() => void h.rodar(P.corpoDeTirarAjuste(x.id), 'Ajuste desfeito.')}>desfazer</button></p>)}
      {!aj ? <p className="v3-fo-pe"><button type="button" className="v3-botao" aria-expanded="false" onClick={() => { h.setErro(''); setAj(P.ajusteInicial(d)); }}>Devolveu / abater</button></p>
      : <form className="v3-fo-form v3-mv-form" onSubmit={lancar} aria-label="Devolveu ou abater"><div className="v3-fu-par"><label><b>Mês</b><select value={aj.mes} onChange={(e) => setAj({ ...aj, mes: e.target.value })}>{P.mesesParaDesde(d, aj.mes).map((m) => <option key={m.mes} value={m.mes}>{m.nome}</option>)}</select></label><label><b>O quê</b><select value={aj.tipo} onChange={(e) => setAj({ ...aj, tipo: e.target.value })}>{P.TIPOS_DO_AJUSTE.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label></div>
        <div className="v3-fu-par"><label><b>Valor</b><input inputMode="decimal" placeholder="0,00" value={aj.valor} onChange={(e) => setAj({ ...aj, valor: e.target.value })} /></label><label><b>Nota</b><input maxLength={160} placeholder="como foi" value={aj.nota} onChange={(e) => setAj({ ...aj, nota: e.target.value })} /></label></div>
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => { h.setErro(''); setAj(null); }}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={h.indo}>{h.indo ? 'Lançando…' : 'Lançar'}</button></p></form>}
      {h.erro && <p className="v3-aj-erro" role="alert">{h.erro}</p>}</details>
      <button type="button" className="v3-cq-item" disabled={a.indo} onClick={() => void tirar()}><span><b>Tirar de Pessoas</b></span><small>não recebe da Vybe</small></button><p className="v3-cl-apoio">Some da lista e do "Falta pagar"; os Pix continuam no Movimento.</p></section>
  </>);
}

function Combinado({ d, id, tem, recarregar }: Comum & { id: string; tem: boolean }) {
  const [f, setF] = useState<P.Combinado>(() => P.combinadoInicial(d, id)), a = useAcao(recarregar);
  const salvar = (e: FormEvent) => { e.preventDefault(); const r = P.recusaDoCombinado(f); if (r) { a.setErro(r); return; } void a.rodar(P.corpoDoCombinado(id, f), 'Combinado salvo.'); };
  const tirar = async () => { if ((await perguntar({ titulo: 'Tirar o combinado?', texto: 'Sem combinado não há vale: o que a pessoa recebeu fica só como recebido.', confirmar: 'Tirar combinado', perigo: true })) == null) return; void a.rodar(P.corpoDeTirarCombinado(id), 'Combinado tirado.', () => setF({ valor: '', desde: '' })); };
  return (<form className="v3-fo-form v3-mv-form" onSubmit={salvar} aria-label="Combinado"><div className="v3-fu-par"><label><b>Por mês</b><input inputMode="decimal" placeholder="0,00" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></label><label><b>Desde</b><Desde d={d} valor={f.desde} vazio="sempre" rotulo="Desde" aoMudar={(m) => setF({ ...f, desde: m })} /></label></div>
    {a.erro && <p className="v3-aj-erro" role="alert">{a.erro}</p>}
    <p className="v3-fo-pe">{tem && <button type="button" className="v3-botao" disabled={a.indo} onClick={() => void tirar()}>Tirar combinado</button>}<button type="submit" className="v3-botao" data-tipo="claro" disabled={a.indo}>{a.indo ? 'Salvando…' : tem ? 'Salvar mudança' : 'Salvar combinado'}</button></p></form>);
}

function Apelidos({ id, inicial, recarregar }: { id: string; inicial: string; recarregar: () => void }) {
  const [t, setT] = useState(inicial), a = useAcao(recarregar);
  const salvar = (e: FormEvent) => { e.preventDefault(); const r = P.recusaDosApelidos(t); if (r) { a.setErro(r); return; } void a.rodar(P.corpoDosApelidos(id, t), 'Apelidos salvos.'); };
  return (<form className="v3-fo-form v3-mv-form" onSubmit={salvar} aria-label="Apelidos"><label><b>Como aparece no Pix ou no "Pago a"</b><input placeholder="separe por vírgula" value={t} onChange={(e) => setT(e.target.value)} /></label>
    {a.erro && <p className="v3-aj-erro" role="alert">{a.erro}</p>}<p className="v3-fo-pe"><button type="submit" className="v3-botao" data-tipo="claro" disabled={a.indo}>{a.indo ? 'Salvando…' : 'Salvar apelidos'}</button></p></form>);
}
