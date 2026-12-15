// FINANÇAS › MOVIMENTO, 2ª parte (inventário v3/inventario/financas-hoje-movimento.md §6.2 b–e, §6.3, §8.5 a §8.9): as
// listas das fichas Em lote, Cartão, Fixos e Previsto, o que cada uma mostra ao lado (resumo ou formulário) e o que
// chega do grupo Vybe Financeiro. As contas estão em regras/finMovimentoMais.ts. O estado do que está aberto (item,
// fixo, colar) mora na tela Movimento e chega por `ui`.
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { irFin, ROTA_DO_FINANCEIRO } from '../../dados/financeiro';
import { perguntar } from '../../pecas/Confirmar';
import { nomeMes } from '../../regras/finHoje.ts';
import { categoriasPara, SITUACOES, type Mov } from '../../regras/finMovimento.ts';
import * as MM from '../../regras/finMovimentoMais.ts';

const postar = <T = Record<string, unknown>,>(corpo: Record<string, unknown>) => pedir<T>(ROTA_DO_FINANCEIRO, { method: 'POST', body: JSON.stringify(corpo) });
export type Ui = { item: string; colar: boolean; fixo: string; rascunho: MM.FixoForm | null };
export const UI_INICIAL: Ui = { item: '', colar: false, fixo: '', rascunho: null };
type Comum = { d: MM.MovMais; mes: string; ui: Ui; setUi: (u: Ui) => void; recarregar: () => void; aoFicha: (chip: string) => void };
const NOVO = '__novo';
const Cats = ({ d, valor, aoMudar, rotulo }: { d: MM.MovMais; valor: string; aoMudar: (v: string) => void; rotulo?: string }) => (<select aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.target.value)}>{categoriasPara(d as unknown as Mov, 'saida').map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.itens.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</optgroup>)}</select>);

// ── as listas (o lado esquerdo) ──
export function ListaMais({ chip, busca, ...p }: Comum & { chip: string; busca: string }) {
  const { d, mes, ui, setUi } = p;
  if (chip === 'lote') return <Lote d={d} recarregar={p.recarregar} />;
  if (chip === 'cartao') { const l = MM.itensDoCartao(d, mes, busca); return (<><div className="v3-mv-lin v3-mv-cab" aria-hidden="true"><span>Item</span><span>Situação</span><span>Valor</span></div><div className="v3-ca-lista" role="list" aria-label="Itens do cartão">
    {!l.length ? <div className="v3-cq-estado">Nenhum item na fatura de {nomeMes(mes)}. <button type="button" className="v3-dm-link" onClick={() => setUi({ ...UI_INICIAL, colar: true })}>Colar os itens da fatura</button></div> : l.map((x) => <button key={x.id} type="button" role="listitem" className="v3-mv-lin" aria-pressed={ui.item === x.id} onClick={() => setUi({ ...UI_INICIAL, item: ui.item === x.id ? '' : x.id })}><span>{x.texto}</span><span><em data-tom={x.tom}>{x.selo}</em>{x.sub}</span><span className="v3-num">{x.valor}</span></button>)}</div></>); }
  if (chip === 'fixos') { const l = MM.fixosDoMes(d, mes), prov = MM.parecemFixos(d); return (<><div className="v3-mv-lin v3-mv-cab" aria-hidden="true"><span>Gasto</span><span>No extrato</span><span>Valor</span></div><div className="v3-ca-lista" role="list" aria-label="Gastos fixos">
    {!l.length ? <div className="v3-cq-estado">Nenhum gasto fixo cadastrado. <button type="button" className="v3-dm-link" onClick={() => setUi({ ...UI_INICIAL, fixo: NOVO })}>Novo gasto fixo</button></div> : l.map((x) => <button key={x.id} type="button" role="listitem" className="v3-mv-lin" aria-pressed={ui.fixo === x.id} onClick={() => setUi({ ...UI_INICIAL, fixo: ui.fixo === x.id ? '' : x.id })}><span>{x.texto}</span><span><em data-tom={x.tom || undefined}>{x.selo}</em>{x.sub}</span><span className="v3-num">{x.valor}</span></button>)}
    {prov.length > 0 && <><p className="v3-mv-dia">Parecem fixos pelo extrato</p>{prov.map((x) => <div key={x.texto} className="v3-mv-lin" role="listitem"><span>{x.texto}</span><span><em>{x.selo}</em><button type="button" className="v3-dm-link" onClick={() => setUi({ ...UI_INICIAL, fixo: NOVO, rascunho: MM.fixoDoProvavel(x) })}>cadastrar</button></span><span className="v3-num">{x.valorTexto}</span></div>)}</>}</div></>); }
  const l = MM.previsto(d, mes); return (<><div className="v3-mv-lin v3-mv-cab" aria-hidden="true"><span>Quando</span><span>O quê</span><span>Valor</span></div><div className="v3-ca-lista" role="list" aria-label="Previsto">
    {!l.length ? <p className="v3-cq-estado">Nada previsto até o fim do mês.</p> : l.map((x) => <button key={x.chave} type="button" role="listitem" className="v3-mv-lin" onClick={() => { if (x.ir.tipo === 'cliente') irFin({ aba: 'fin_clientes', cliente: x.ir.id }); else if (x.ir.tipo === 'fixo') { p.aoFicha('fixos'); setUi({ ...UI_INICIAL, fixo: x.ir.id }); } else p.aoFicha('cartao'); }}><span>{x.quando}</span><span><em data-tom={x.tom || undefined}>{x.selo}</em>{x.texto}</span><span className="v3-num" data-tom={x.entrada ? 'pronto' : undefined}>{x.valor}</span></button>)}
    <p className="v3-cl-apoio">Salário a pagar não aparece aqui: está no Hoje, em "Para quando".</p></div></>);
}

function Lote({ d, recarregar }: { d: MM.MovMais; recarregar: () => void }) {
  const l = MM.emLote(d), [marc, setMarc] = useState<string[]>([]), [cats, setCats] = useState<Record<string, string>>({}), [regras, setRegras] = useState(true), [indo, setIndo] = useState(false), vivos = marc.filter((id) => l.some((x) => x.id === id));
  const confirmar = async (ids: string[]) => { const c = MM.corpoDoLote(d, ids, cats, regras); if (!c.corpo) { avisar(c.recusa || '', { tipo: 'info' }); return; } if (indo) return; setIndo(true);
    try { const r = await postar<{ conferidos?: number; regras_novas?: number; erros?: unknown[] }>(c.corpo); avisar(MM.avisoDoLote(r), { ms: 6000 }); setMarc([]); recarregar(); } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); } finally { setIndo(false); } };
  return (<><p className="v3-mv-lote-ferr"><button type="button" className="v3-ficha" onClick={() => setMarc(MM.marcarDeAlta(d, cats))}>Marcar os de confiança alta ({MM.marcarDeAlta(d, cats).length})</button><button type="button" className="v3-ficha" onClick={() => setMarc(MM.marcarTodos(d, cats))}>Marcar todos</button><button type="button" className="v3-ficha" disabled={!vivos.length} onClick={() => setMarc([])}>Desmarcar</button>
      <label><input type="checkbox" checked={regras} onChange={(e) => setRegras(e.target.checked)} /> Cada confirmação vira regra</label><button type="button" className="v3-botao" data-tipo="claro" disabled={!vivos.length || indo} onClick={() => void confirmar(vivos)}>{indo ? 'Conferindo…' : `Confirmar ${vivos.length === 1 ? '1 marcado' : `${vivos.length} marcados`}`}</button></p>
    <div className="v3-mv-lin v3-mv-cab v3-mv-lote" aria-hidden="true"><span /><span>No banco</span><span>Sugestão do Vorcaro</span><span>Valor</span></div>
    <div className="v3-ca-lista" role="list" aria-label="Conferir em lote">{!l.length ? <p className="v3-cq-estado">Nada para conferir. Tudo do extrato já tem o lado real.</p> : l.map((x) => { const on = vivos.includes(x.id), c = cats[x.id] || x.sugerida; return (
      <div key={x.id} role="listitem" className="v3-mv-lin v3-mv-lote" data-marcado={on || undefined}><input type="checkbox" aria-label={`Marcar ${x.historico}`} checked={on} onChange={(e) => setMarc(e.target.checked ? [...vivos, x.id] : vivos.filter((i) => i !== x.id))} /><span title={x.historico}>{x.texto}</span>
        <span className="v3-mv-lote-sug"><select aria-label={`Categoria de ${x.historico}`} value={c} onChange={(e) => { setCats({ ...cats, [x.id]: e.target.value }); if (e.target.value !== 'a_classificar' && !on) setMarc([...vivos, x.id]); }}>{x.categorias.map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.itens.map((k) => <option key={k.id} value={k.id}>{k.nome}</option>)}</optgroup>)}</select><small><em data-tom={x.tom}>{x.selo}</em>{x.origem}</small></span>
        <span className="v3-num" data-tom={x.entrada ? 'pronto' : undefined}>{x.valor}</span></div>); })}</div></>);
}

// ── o lado: resumo ou formulário da ficha escolhida; devolve nulo quando a ficha não tem lado próprio ──
export function LadoMais({ chip, ...p }: Comum & { chip: string }) {
  const { d, mes, ui, setUi } = p;
  if (chip === 'lote') return (<section className="v3-folha v3-cq-bloco" aria-label="Conferir em lote"><header><h2>Conferir em lote</h2></header><div className="v3-oc-minis">{MM.resumoDoLote(d).map((x) => <span key={x.rotulo}><b className="v3-num" data-tom={x.tom && x.n ? x.tom : undefined}>{x.n}</b><small>{x.rotulo}</small></span>)}</div><p className="v3-cl-apoio">{MM.TEXTO_DO_LOTE}</p></section>);
  if (chip === 'cartao') { const item = (d.cartao?.itens || []).find((i) => i.id === ui.item), F = MM.faturaDoMes(d, mes);
    if (ui.colar) return <ColarFatura {...p} />;
    if (ui.item) return <ItemDaFatura key={ui.item} {...p} item={item} />;
    return (<section className="v3-folha v3-cq-bloco" aria-label={F.titulo}><header><h2>{F.titulo}</h2></header><div className="v3-oc-minis">{F.numeros.map((n) => <span key={n.rotulo}><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}</b><small>{n.rotulo}</small></span>)}</div>{F.vence && <p className="v3-cl-apoio">{F.vence}</p>}
      <button type="button" className="v3-cq-item" onClick={() => setUi({ ...UI_INICIAL, colar: true })}><span><b>Colar os itens da fatura</b></span><small>uma compra por linha</small></button><button type="button" className="v3-cq-item" onClick={() => setUi({ ...UI_INICIAL, item: NOVO })}><span><b>Novo item</b></span></button>
      <details className="v3-fn-passos"><summary>Dia do vencimento</summary>{F.cartoes.map((c) => <Vencimento key={c.cartao} cartao={c.cartao} dia={c.dia} recarregar={p.recarregar} />)}</details>{F.soltos && <p className="v3-cl-apoio">{F.soltos}</p>}</section>); }
  if (chip === 'fixos' || chip === 'previsto') { const fixo = (d.fixos || []).find((f) => String(f.id) === ui.fixo), R = MM.resumoDosFixos(d, mes);
    if (ui.fixo) return <GastoFixo key={ui.fixo + (ui.rascunho?.nome || '')} {...p} fixo={fixo} />;
    return (<section className="v3-folha v3-cq-bloco" aria-label="Gastos fixos"><header><h2>Gastos fixos</h2></header><div className="v3-oc-minis">{R.numeros.map((n) => <span key={n.rotulo}><b className="v3-num">{n.valor}</b><small>{n.rotulo}</small></span>)}</div>
      {R.categorias.map((c) => <div key={c.id} className="v3-fn-grupo"><span>{c.nome}</span><em className="v3-num">{c.valor}</em><i><i style={{ width: `${c.barra}%` }} /></i></div>)}<button type="button" className="v3-cq-item" onClick={() => setUi({ ...UI_INICIAL, fixo: NOVO })}><span><b>Novo gasto fixo</b></span></button></section>); }
  return null;
}

function useGravar(recarregar: () => void) {
  const [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const gravar = async (recusa: string, corpo: () => Record<string, unknown>, depois: () => void) => { if (recusa) { setErro(recusa); return; } if (indo) return; setErro(''); setIndo(true); try { await postar(corpo()); recarregar(); depois(); } catch (e) { setErro(mensagemDe(e)); } finally { setIndo(false); } };
  return { erro, setErro, indo, setIndo, gravar };
}
function Vencimento({ cartao, dia, recarregar }: { cartao: string; dia: string; recarregar: () => void }) {
  const [v, setV] = useState(dia), g = useGravar(recarregar);
  return (<p className="v3-mv-venc"><span>{cartao}</span><label>dia <input inputMode="numeric" maxLength={2} aria-label={`Dia do vencimento da fatura do ${cartao}`} value={v} onChange={(e) => setV(e.target.value)} /></label><button type="button" className="v3-ficha" disabled={g.indo} onClick={() => void g.gravar(MM.recusaDoVencimento(v), () => MM.corpoDoVencimento(cartao, v), () => avisar(MM.avisoDoVencimento(cartao, v)))}>Salvar</button>{g.erro && <small role="alert" data-tom="perigo">{g.erro}</small>}</p>);
}
function ItemDaFatura({ d, mes, setUi, recarregar, item }: Comum & { item?: MM.Item }) {
  const [f, setF] = useState<MM.ItemForm>(() => MM.itemInicial(mes, item)), g = useGravar(recarregar), m = (x: Partial<MM.ItemForm>) => setF({ ...f, ...x }), fechar = () => setUi(UI_INICIAL);
  const tirar = async () => { if (!item || (await perguntar({ titulo: 'Tirar da fatura?', texto: `${item.descricao} sai da fatura de ${nomeMes(item.fatura)}.`, confirmar: 'Tirar', perigo: true })) == null) return; void g.gravar('', () => ({ acao: 'cartao_remover', id: item.id }), () => { avisar('Item tirado da fatura.'); fechar(); }); };
  return (<section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Item da fatura"><header><h2>{item ? 'Item da fatura' : 'Novo item da fatura'}</h2><button type="button" className="v3-ficha" aria-label="Fechar" onClick={fechar}>×</button></header><div className="v3-fo-form v3-mv-form">
    <label><b>O que é</b><input data-foco="" maxLength={120} placeholder="Adobe, almoço com cliente" value={f.descricao} onChange={(e) => m({ descricao: e.target.value })} /></label>
    <div className="v3-fu-par"><label><b>Valor</b><input inputMode="decimal" value={f.valor} onChange={(e) => m({ valor: e.target.value })} /></label><label><b>Parcela</b><input placeholder="1/3" maxLength={7} value={f.parcela} onChange={(e) => m({ parcela: e.target.value })} /></label></div>
    <div className="v3-fu-par"><label><b>Data da compra</b><input type="date" value={f.data} onChange={(e) => m({ data: e.target.value })} /></label><label><b>Fatura</b><input type="month" value={f.fatura} onChange={(e) => m({ fatura: e.target.value })} /></label></div>
    <label><b>Categoria</b><Cats d={d} valor={f.categoria} aoMudar={(v) => m({ categoria: v })} /></label>
    <div className="v3-fu-par"><label><b>Cliente</b><select value={f.cliente_id} onChange={(e) => m({ cliente_id: e.target.value })}><option value="">sem cliente</option>{(d.clientes || []).filter((c) => c.ativo !== false || String(c.id) === f.cliente_id).map((c) => <option key={c.id} value={String(c.id)}>{c.nome}</option>)}</select></label><label><b>Quem usou</b><input maxLength={80} value={f.quem} onChange={(e) => m({ quem: e.target.value })} /></label></div>
    <div className="v3-fu-par"><label><b>Cartão</b><input maxLength={60} value={f.cartao} onChange={(e) => m({ cartao: e.target.value })} /></label><label><b>Situação</b><select value={f.status} onChange={(e) => m({ status: e.target.value })}>{SITUACOES.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label></div>
    {g.erro && <p className="v3-aj-erro" role="alert">{g.erro}</p>}<p className="v3-fo-pe v3-mv-pe">{item && <button type="button" className="v3-botao" data-tom="perigo" disabled={g.indo} onClick={() => void tirar()}>Tirar da fatura</button>}<button type="button" className="v3-botao" onClick={fechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={g.indo} onClick={() => void g.gravar(MM.recusaDoItem(f), () => MM.corpoDoItem(d, f, item?.id), () => { avisar('Item salvo.'); fechar(); })}>{g.indo ? 'Salvando…' : 'Salvar'}</button></p></div></section>);
}
function ColarFatura({ mes, setUi, recarregar }: Comum) {
  const [fatura, setFatura] = useState(mes), [cartao, setCartao] = useState('Cartão da agência'), [texto, setTexto] = useState(''), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), lidos = MM.lerFaturaColada(texto, fatura);
  // Um pedido por item, em sequência: se um falhar, a tela diz onde parou para não duplicar ao colar de novo.
  const lancar = async () => { const r = MM.recusaDaColagem(texto, fatura); if (r) { setErro(r); return; } if (indo) return; setErro(''); setIndo(true); let feitos = 0;
    try { for (const x of lidos) { await postar(MM.corpoDoColado(x, cartao)); feitos++; } avisar(MM.avisoDoColado(feitos, fatura), { ms: 6000 }); recarregar(); setUi(UI_INICIAL); } catch (e) { setErro(MM.erroDoColado(feitos, lidos.length, mensagemDe(e))); if (feitos) recarregar(); } finally { setIndo(false); } };
  return (<section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Colar itens da fatura"><header><h2>Colar itens da fatura</h2><button type="button" className="v3-ficha" aria-label="Fechar" onClick={() => setUi(UI_INICIAL)}>×</button></header><div className="v3-fo-form v3-mv-form"><p className="v3-cl-apoio">Uma compra por linha: <code>12/10 ADOBE 2/12 99,90</code></p>
    <div className="v3-fu-par"><label><b>Fatura de</b><input type="month" value={fatura} onChange={(e) => setFatura(e.target.value)} /></label><label><b>Cartão</b><input maxLength={60} value={cartao} onChange={(e) => setCartao(e.target.value)} /></label></div>
    <textarea rows={7} aria-label="Itens da fatura" data-foco="" value={texto} onChange={(e) => setTexto(e.target.value)} />{texto.trim() && <p className="v3-cl-apoio">{lidos.length === 1 ? '1 linha com valor' : `${lidos.length} linhas com valor`}{lidos.length ? `: ${lidos.slice(0, 3).map((x) => x.descricao).join(', ')}${lidos.length > 3 ? '…' : ''}` : ''}</p>}
    {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" disabled={indo} onClick={() => setUi(UI_INICIAL)}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={indo} onClick={() => void lancar()}>{indo ? 'Lançando…' : 'Lançar os itens'}</button></p></div></section>);
}
function GastoFixo({ d, ui, setUi, recarregar, fixo }: Comum & { fixo?: MM.Fixo }) {
  const [f, setF] = useState<MM.FixoForm>(() => ui.rascunho || MM.fixoInicial(fixo)), g = useGravar(recarregar), m = (x: Partial<MM.FixoForm>) => setF({ ...f, ...x }), fechar = () => setUi(UI_INICIAL);
  const apagar = async () => { if (!fixo || (await perguntar({ titulo: 'Apagar este gasto fixo?', texto: `${fixo.nome} deixa de aparecer em Fixos e no Previsto. Os lançamentos já feitos não mudam.`, confirmar: 'Apagar', perigo: true })) == null) return;
    void g.gravar('', () => ({ acao: 'fixo_remover', id: fixo.id }), () => { fechar(); avisar(`${fixo.nome} apagado.`, { ms: 6000, desfazer: () => { void postar({ acao: 'fixo_salvar', fixo }).then(() => { avisar(`${fixo.nome} de volta.`); recarregar(); }).catch((e) => avisar(mensagemDe(e), { tipo: 'erro' })); } }); }); };
  return (<section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Gasto fixo"><header><h2>{fixo ? fixo.nome : 'Novo gasto fixo'}</h2><button type="button" className="v3-ficha" aria-label="Fechar" onClick={fechar}>×</button></header><div className="v3-fo-form v3-mv-form">
    <label><b>Nome</b><input data-foco="" maxLength={80} placeholder="Adobe, aluguel, contador" value={f.nome} onChange={(e) => m({ nome: e.target.value })} /></label>
    <div className="v3-fu-par"><label><b>Valor por mês</b><input inputMode="decimal" value={f.valor} onChange={(e) => m({ valor: e.target.value })} /></label><label><b>Dia</b><input inputMode="numeric" maxLength={2} placeholder="1" value={f.dia} onChange={(e) => m({ dia: e.target.value })} /></label></div>
    <label><b>Categoria</b><Cats d={d} valor={f.categoria} aoMudar={(v) => m({ categoria: v })} /></label>
    <div className="v3-fu-par"><label><b>Como paga</b><select value={f.forma} onChange={(e) => m({ forma: e.target.value })}>{MM.FORMAS_DO_FIXO.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label><label><b>No extrato</b><input maxLength={80} placeholder="pedaço do nome" value={f.contem} onChange={(e) => m({ contem: e.target.value })} /></label></div>
    <div className="v3-fu-par"><label><b>Desde</b><input type="month" value={f.inicio} onChange={(e) => m({ inicio: e.target.value })} /></label><label><b>Até</b><input type="month" value={f.fim} onChange={(e) => m({ fim: e.target.value })} /></label></div>
    <div className="v3-fu-par"><label><b>Observação</b><input maxLength={240} value={f.observacao} onChange={(e) => m({ observacao: e.target.value })} /></label><label><b>Ativo</b><select value={f.ativo ? '1' : '0'} onChange={(e) => m({ ativo: e.target.value === '1' })}><option value="1">sim</option><option value="0">parado</option></select></label></div>
    {g.erro && <p className="v3-aj-erro" role="alert">{g.erro}</p>}<p className="v3-fo-pe v3-mv-pe">{fixo && <button type="button" className="v3-botao" data-tom="perigo" disabled={g.indo} onClick={() => void apagar()}>Apagar</button>}<button type="button" className="v3-botao" onClick={fechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={g.indo} onClick={() => void g.gravar(MM.recusaDoFixo(f), () => MM.corpoDoFixo(f, fixo?.id), () => { avisar('Gasto fixo salvo.'); fechar(); })}>{g.indo ? 'Salvando…' : 'Salvar'}</button></p></div></section>);
}

// ── o que chegou do grupo Vybe Financeiro: até 3 por vez ──
export function DoGrupo({ d, recarregar, aoFechar }: { d: MM.MovMais; recarregar: () => void; aoFechar: () => void }) {
  const l = MM.pendentes(d);
  return (<><section className="v3-folha v3-cq-bloco" aria-label="Do grupo Vybe Financeiro"><header><h2>Do grupo · {l.length}</h2><button type="button" className="v3-ficha" aria-label="Fechar" onClick={aoFechar}>×</button></header>{!l.length && <p className="v3-cq-estado">Nada esperando do grupo.</p>}</section>
    {l.slice(0, 3).map((p, k) => <Proposta key={p.id} d={d} p={p} i={k + 1} n={l.length} recarregar={recarregar} />)}</>);
}
function Proposta({ d, p, i, n, recarregar }: { d: MM.MovMais; p: MM.Proposta; i: number; n: number; recarregar: () => void }) {
  const P = MM.proposta(d, p, i, n), [f, setF] = useState<MM.PropostaForm>(() => MM.propostaInicial(p)), g = useGravar(recarregar), m = (x: Partial<MM.PropostaForm>) => setF({ ...f, ...x });
  const decidir = (acao: 'lancar' | 'juntar' | 'descartar', transacao?: string) => void g.gravar(MM.recusaDaProposta(f, acao), () => MM.corpoDaProposta(d, acao, p.id, f, transacao), () => avisar(MM.AVISO_DA_PROPOSTA[acao]));
  const descartar = async () => { if ((await perguntar({ titulo: 'Descartar o que chegou?', texto: `${P.quem}: ${P.texto}. Não entra no extrato.`, confirmar: 'Descartar', perigo: true })) != null) decidir('descartar'); };
  return (<section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Chegou pelo grupo"><header><h2>{P.quem}</h2><small>{P.cabeca}</small></header><strong className="v3-num" data-tom={P.entrada ? 'pronto' : undefined}>{P.valor}</strong><p className="v3-cl-apoio">{P.texto}</p><div className="v3-fo-form v3-mv-form">
    <div className="v3-fu-par"><label><b>Tipo</b><select value={f.tipo} onChange={(e) => m({ tipo: e.target.value })}><option value="saida">saiu</option><option value="entrada">entrou</option></select></label><label><b>Valor</b><input inputMode="decimal" value={f.valor} onChange={(e) => m({ valor: e.target.value })} /></label></div>
    <label><b>Para onde foi</b><select value={f.categoria} onChange={(e) => m({ categoria: e.target.value })}>{categoriasPara(d as unknown as Mov, f.tipo === 'entrada' ? 'entrada' : 'saida').map((gr) => <optgroup key={gr.grupo} label={gr.grupo}>{gr.itens.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</optgroup>)}</select></label>
    <div className="v3-fu-par"><label><b>Cliente</b><select value={f.cliente_id} onChange={(e) => m({ cliente_id: e.target.value })}><option value="">sem cliente</option>{(d.clientes || []).filter((c) => c.ativo !== false).map((c) => <option key={c.id} value={String(c.id)}>{c.nome}</option>)}</select></label><label><b>Quem</b><input maxLength={160} value={f.quem} onChange={(e) => m({ quem: e.target.value })} /></label></div>
    <label><b>Dia</b><input type="date" value={f.data} onChange={(e) => m({ data: e.target.value })} /></label>{P.jaEsta && <p className="v3-fn-nota">{P.jaEsta}</p>}{g.erro && <p className="v3-aj-erro" role="alert">{g.erro}</p>}
    <p className="v3-fo-pe v3-mv-pe">{P.candidatos.map((c) => <button key={c.id} type="button" className="v3-botao" data-tipo="claro" title={c.dica} disabled={g.indo} onClick={() => decidir('juntar', c.id)}>{c.texto}</button>)}<button type="button" className="v3-botao" data-tipo={P.candidatos.length ? undefined : 'claro'} title="Entra como lançamento à parte (dinheiro que não passou pela conta)" disabled={g.indo} onClick={() => decidir('lancar')}>{P.lancar}</button><button type="button" className="v3-botao" disabled={g.indo} onClick={() => void descartar()}>Descartar</button></p></div></section>);
}
