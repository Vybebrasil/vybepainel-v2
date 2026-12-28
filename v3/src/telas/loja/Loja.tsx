// LOJA (rota `loja`; inventário v3/inventario/loja.md): os móveis do escritório por VybeCoins, o inventário e a
// carteira. Textos e contas em regras/loja.ts; preço, estoque e venda são decididos pelo servidor.
import { motion } from 'motion/react';
import { useMemo, useRef, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { FotoDoMovel } from '../../pecas/FotoDoMovel';
import * as L from '../../regras/loja.ts';
import { useVoz } from '../../voz/motor';
import { MiniLinha } from '../comercial/MiniLinha';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import '../gestao/gestao.css';
import '../pessoas/pessoas.css';
import './loja.css';

const ROTA = '/api/painel?area=escritorio';
type Parte = 'loja' | 'inventario' | 'carteira';
const PARTES: [Parte, string, string][] = [['loja', 'Loja', 'móveis para a sua sala, por VybeCoins'], ['inventario', 'Inventário', 'o que é seu: guardado ou na sala'], ['carteira', 'Carteira', 'o saldo, o que entrou e o que saiu']];

export default function Loja() {
  const hoje = useHoje(), v = useVoz(), lida = useConsulta<{ economia?: L.Economia }>(`${ROTA}&acao=economia`, { validade: 60_000 }), cat = useConsulta<L.DoCatalogo[]>(`${ROTA}&acao=arte&arquivo=catalogo.json`, { validade: 3600_000 });
  const [local, setLocal] = useState<L.Economia | null>(null), [parte, setParte] = useState<Parte>('loja'), [f, setF] = useState(L.FILTRO_INICIAL), [mostra, setMostra] = useState(L.POR_VEZ), [indo, setIndo] = useState(''), chaves = useRef(new Map<string, string>());
  const e = local || lida.dados?.economia || null, catalogo = useMemo(() => (Array.isArray(cat.dados) ? cat.dados : []), [cat.dados]), ligada = L.lojaLigada(e), saldo = e?.saldo ?? 0, aviso = L.avisoDaLoja(e, lida.erro && !e ? mensagemDe(lida.erro) || 'o servidor não respondeu' : '');
  const mudar = (m: Partial<L.Filtro>) => { setF({ ...f, ...m }); setMostra(L.POR_VEZ); }, G = useMemo(() => (e && ligada ? L.grade(catalogo, e, f) : []), [catalogo, e, f, ligada]);
  // O que está na sala (e no segundo andar) não se vende: conta pela decoração lida ao entrar no escritório.
  const camadas = (v.presenca.base as { mapa?: { camadas?: Record<string, { itens?: unknown[] } | undefined> } } | null)?.mapa?.camadas, naSala = useMemo(() => L.contarNaSala(v.minhaSala ? [camadas?.[v.minhaSala]?.itens, camadas?.[`${v.minhaSala}-andar-1`]?.itens] : []), [camadas, v.minhaSala]);
  // A chave do pedido fica guardada até dar certo: repetir depois de uma falha de rede não cobra nem paga duas vezes.
  const pedido = async (id: string, acao: string, corpo: (chave: string) => object, ok: string) => { if (indo) return; const chave = chaves.current.get(id) || crypto.randomUUID(); chaves.current.set(id, chave); setIndo(id);
    try { const r = await pedir<{ economia?: L.Economia }>(`${ROTA}&acao=${acao}`, { method: 'POST', body: JSON.stringify(corpo(chave)) }); chaves.current.delete(id); if (r.economia) setLocal(r.economia); else lida.recarregar(); avisar(ok, { ms: 5000 }); }
    catch (x) { const m = mensagemDe(x) || 'Não foi possível concluir agora.'; if (!/fetch|rede|network/i.test(m)) chaves.current.delete(id); avisar(m, { tipo: 'erro', ms: 8000 }); lida.recarregar(); setLocal(null); } finally { setIndo(''); } };
  const comprar = async (x: L.Ficha) => { if ((await perguntar(L.perguntaDeComprar(x, saldo))) != null) void pedido(`c:${x.classe}`, 'comprar', (k) => L.corpoDeComprar(x, k), L.avisoDeCompra(x)); };
  const vender = async (i: { classe: string; nome: string; valor: number | null }) => { if (i.valor != null && (await perguntar(L.perguntaDeVender(i.nome, i.valor, saldo))) != null) void pedido(`v:${i.classe}`, 'vender', (k) => L.corpoDeVender(i.classe, i.valor!, k), `Vendido: +${i.valor} VybeCoins.`); };
  const I = e && ligada ? L.inventario(e, catalogo, naSala, f.busca) : [], W = e && ligada ? L.carteira(e, catalogo, hoje) : null, troca = L.trocaEm(e?.loja?.semana, hoje), sub = PARTES.find((p) => p[0] === parte)![2];

  return (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-pp v3-lj" variants={cascata()} initial="fora" animate="dentro" aria-label="Loja">
    <motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Loja</h1><p>{sub}</p></div><div className="v3-hoje-topo-lado">
      <span className="v3-seg" role="radiogroup" aria-label="Partes da Loja">{PARTES.map(([id, n]) => <button key={id} type="button" role="radio" aria-checked={parte === id} aria-selected={parte === id} onClick={() => setParte(id)}>{parte === id && <span className="v3-seg-marca" />}<span>{n}</span></button>)}</span>
      {parte !== 'carteira' && <input type="search" className="v3-fo-busca" placeholder={parte === 'loja' ? 'Buscar móvel' : 'Buscar no inventário'} aria-label={parte === 'loja' ? 'Buscar móvel no catálogo' : 'Buscar no inventário'} maxLength={60} value={f.busca} onChange={(ev) => mudar({ busca: ev.target.value })} />}
      {ligada && <span className="v3-lj-saldo" title="Seu saldo de VybeCoins"><b className="v3-num">{saldo.toLocaleString('pt-BR')}</b> VybeCoins</span>}</div></motion.header>
    <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
      {!e && !aviso ? <p className="v3-cq-estado" role="status">Abrindo a loja…</p> : aviso ? <p className="v3-cq-estado" role="alert">{aviso} <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></p> : null}
      {e && ligada && parte === 'loja' && <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Catálogo"><header><h2>{L.resumoDaGrade(G.length, f)}</h2><span className="v3-seg" role="radiogroup" aria-label="O que ver">{([['destaques', 'Destaques'], ['catalogo', 'Todo o catálogo']] as const).map(([id, n]) => <button key={id} type="button" role="radio" aria-checked={f.parte === id} aria-selected={f.parte === id} onClick={() => mudar({ parte: id, categoria: id === 'destaques' ? '' : f.categoria })}>{f.parte === id && <span className="v3-seg-marca" />}<span>{n}</span></button>)}</span></header>
        <div className="v3-lj-filtros">{f.parte === 'catalogo' && <select aria-label="Categoria" value={f.categoria} onChange={(ev) => mudar({ categoria: ev.target.value })}><option value="">Todas as categorias</option>{L.categorias(catalogo).map((c) => <option key={c} value={c}>{c}</option>)}</select>}
          <select aria-label="Raridade" value={f.raridade} onChange={(ev) => mudar({ raridade: ev.target.value })}><option value="">Todas as raridades</option>{(e.loja?.raridades || []).map((r) => <option key={r.chave} value={r.chave}>{r.nome}</option>)}</select>
          <select aria-label="Ordem" value={f.ordem} onChange={(ev) => mudar({ ordem: ev.target.value as L.Filtro['ordem'] })}>{L.ORDENS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
          <button type="button" className="v3-ficha" aria-pressed={f.cabe} onClick={() => mudar({ cabe: !f.cabe })}>Cabe no saldo</button>{L.temFiltro(f) && <button type="button" className="v3-dm-link" onClick={() => { setF({ ...L.FILTRO_INICIAL, parte: f.parte }); setMostra(L.POR_VEZ); }}>Limpar filtros</button>}</div>
        {cat.erro && !catalogo.length && <p className="v3-cq-estado" role="alert">O catálogo não carregou: {mensagemDe(cat.erro) || 'o servidor não respondeu'}. <button type="button" className="v3-dm-link" onClick={cat.recarregar}>Tentar de novo</button></p>}
        {!G.length ? <p className="v3-cq-estado">{!catalogo.length && cat.carregando ? 'Lendo o catálogo…' : 'Nenhum móvel com esses filtros.'}</p> : <div className="v3-lj-grade">{G.slice(0, mostra).map((x) => { const p = L.pe(x, saldo), falta = x.estado === 'caro' ? L.quandoCabe(x.preco - saldo, e.ritmo?.porDia || 0) : '';
          return (<article key={x.classe} className="v3-lj-item" data-raridade={x.raridade} data-apagado={x.estado === 'esgotado' || x.estado === 'vitrine' || undefined}><FotoDoMovel classe={x.classe} nome={x.nome} /><div><b>{x.nome}</b><small>{x.apoio}{x.naVitrine && troca ? ` · ${troca}` : ''}</small></div>
            <p><span className="v3-num">{p.esquerda}{/^\d/.test(p.esquerda) && <small> VybeCoins</small>}</span>{p.botao ? <button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(indo)} aria-label={`${p.botao} ${x.nome} por ${x.preco} VybeCoins`} onClick={() => void comprar(x)}>{indo === `c:${x.classe}` ? 'Comprando…' : p.botao}</button> : <small title={falta || undefined}>{p.nota}{falta ? ` · ${falta}` : ''}</small>}</p></article>); })}</div>}
        {G.length > mostra && <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => setMostra(mostra + L.POR_VEZ)}>Mostrar mais ({G.length - mostra})</button></p>}
        <p className="v3-cl-apoio">A compra vai para o inventário; para pôr na sala, use Decorar em Minha sala. Móveis essenciais e de construção são grátis e não aparecem aqui.</p></section>}
      {e && ligada && parte === 'inventario' && <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Inventário"><header><h2>{I.length === 1 ? '1 móvel seu' : `${I.length} móveis seus`}{f.busca.trim() ? ` · busca "${f.busca.trim()}"` : ''}</h2><button type="button" className="v3-botao" onClick={() => irPara('minha-sala')}>Decorar a sala</button></header>
        {!I.length ? <p className="v3-cq-estado">{f.busca.trim() ? 'Nada no inventário com esse nome.' : 'Nada no inventário ainda. O que você comprar na Loja aparece aqui.'}</p> : <div className="v3-rc-vagas" role="list">{I.map((i) => <div key={i.classe} role="listitem" className="v3-lj-linha v3-lj-comfoto"><FotoDoMovel classe={i.classe} nome={i.nome} /><span><b>{i.nome}</b><small>{i.sub}</small></span>{i.vende ? <button type="button" className="v3-botao" disabled={Boolean(indo)} aria-label={`Vender ${i.nome} por ${i.valor} VybeCoins`} onClick={() => void vender(i)}>{indo === `v:${i.classe}` ? 'Vendendo…' : `Vender por ${i.valor}`}</button> : <small>{i.porQueNao}</small>}</div>)}</div>}
        <p className="v3-cl-apoio">Vende-se uma unidade por vez, pelo mesmo valor pago, e só o que foi comprado na loja e está guardado. Prêmios, presentes e trocas ficam.</p></section>}
      {e && ligada && parte === 'carteira' && W && <><div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 3 }}>{W.numeros.map((n) => <div key={n.rotulo} className="v3-fo-num"><small>{n.rotulo}</small><b className="v3-num">{n.valor}</b><span>{n.sub}</span></div>)}</div>
        <div className="v3-ge-agencia"><div className="v3-pf-meio"><section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Compras e vendas"><header><h2>Compras e vendas</h2><small>os últimos {W.linhas.length || ''} movimentos da loja</small></header>
          {!W.linhas.length ? <p className="v3-cq-estado">Nenhuma compra nem venda ainda.</p> : <div className="v3-rc-vagas" role="list">{W.linhas.map((l) => <div key={l.id} role="listitem" className="v3-lj-linha"><span><b>{l.titulo}</b><small>{[l.quando, l.sub].filter(Boolean).join(' · ')}</small></span><b className="v3-num" data-tom={l.tom || undefined}>{l.valor}</b></div>)}</div>}</section></div>
          <aside className="v3-ge-consulta" aria-label="Consulta"><section className="v3-folha v3-cq-bloco" aria-label="Ganhos dos últimos 7 dias"><header><h2>Ganhos</h2><small>últimos 7 dias</small></header>{W.barras.some(Boolean) ? <MiniLinha valores={W.barras} descricao={W.barrasTexto} altura={40} /> : <p className="v3-cq-estado">Nenhuma moeda ganha nos últimos 7 dias.</p>}<p className="v3-cl-apoio">As moedas vêm do trabalho (peça feita, aprovada, dia fechado sem furo) e das conquistas. Compra e venda não contam aqui.</p></section></aside></div></>}
    </motion.div></motion.section>);
}
