// A VISÃO METAS DO FUNIL (inventário v3/inventario/comercial.md §3.6, §5.5 a §5.7 e §6): metas da agência no mês ou no
// ano, os últimos seis meses, a corrida por pessoa e o formulário público de leads; ao lado, o cartão do VYBES e o que
// só os donos editam (metas, metas por pessoa, etapas do funil). As contas estão em regras/funilMetas.ts.
import { useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import { pl } from '../../regras/clientes.ts';
import { aberta, iniciais, nomeDaEtapa } from '../../regras/funil.ts';
import * as M from '../../regras/funilMetas.ts';

const COMERCIAL = '/api/painel?area=comercial';
export type JanelaDono = 'metas' | 'pessoas' | 'etapas';
const postar = (corpo: Record<string, unknown>) => pedir<{ token?: string }>(COMERCIAL, { method: 'POST', body: JSON.stringify(corpo) });

function useFormulario(d: M.DadosM, recarregar: () => void) {
  const [indo, setIndo] = useState(false);
  const rodar = async (corpo: Record<string, unknown>, aviso: string) => { setIndo(true); try { await postar(corpo); avisar(aviso, { ms: 5000 }); recarregar(); } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); } finally { setIndo(false); } };
  return { indo,
    gerar: async () => { if (d.mes?.formulario?.ativo && (await perguntar({ titulo: 'Trocar o link?', texto: M.PERGUNTA.trocar, confirmar: 'Trocar link', perigo: true })) == null) return; await rodar({ acao: 'formulario_gerar' }, M.AVISO.link); },
    desligar: async () => { if ((await perguntar({ titulo: 'Desligar o formulário?', texto: M.PERGUNTA.desligar, confirmar: 'Desligar', perigo: true })) == null) return; await rodar({ acao: 'formulario_desligar' }, M.AVISO.desligado); },
    copiar: async (link: string) => { try { await navigator.clipboard.writeText(link); avisar(M.AVISO.copiado); } catch { avisar(M.AVISO.naoCopiou, { tipo: 'info', ms: 6000 }); } } };
}

export function MetasMeio({ d, hoje, mes, periodo, aoPeriodo, abrir, recarregar, aoEspiar }: { d: M.DadosM; hoje: string; mes: string; periodo: string; aoPeriodo: (mes: string, periodo: string) => void; abrir: (j: JanelaDono) => void; recarregar: () => void; aoEspiar: (filtro: string, extra?: string) => void }) {
  const linhas = M.linhasDeMeta(d), vazio = M.vazioDasMetas(d), C = M.contra(d), S = M.seisMeses(d), R = M.corrida(d), F = M.formulario(d, window.location.origin, hoje), form = useFormulario(d, recarregar), antes = M.vizinho(mes, -1, periodo, hoje), depois = M.vizinho(mes, 1, periodo, hoje), camp = M.campeao(d);
  return (<>
    <section className="v3-folha v3-ca-folha v3-fm-bloco" aria-label="Metas da agência">
      <div className="v3-fl-cab v3-fm-cab"><h2>Metas de {M.rotuloDoPeriodo(mes, periodo)} <small>· da agência inteira{periodo === 'anual' ? ' (soma dos meses)' : ''}</small></h2>
        <span className="v3-fm-ctl"><span className="v3-fo-fichas" role="radiogroup" aria-label="Período">{[['mensal', 'Mês'], ['anual', 'Ano']].map(([id, nome]) => <button key={id} type="button" role="radio" className="v3-ficha" aria-checked={periodo === id} onClick={() => aoPeriodo(mes, id)}>{nome}</button>)}</span>
          <span className="v3-fm-nav"><button type="button" className="v3-ficha" aria-label={periodo === 'anual' ? 'Ano anterior' : 'Mês anterior'} disabled={!antes} onClick={() => antes && aoPeriodo(antes, periodo)}>‹</button><b>{M.rotuloDoPeriodo(mes, periodo)}</b><button type="button" className="v3-ficha" aria-label={periodo === 'anual' ? 'Ano seguinte' : 'Mês seguinte'} disabled={!depois} onClick={() => depois && aoPeriodo(depois, periodo)}>›</button></span>
          {M.podeMetas(d) && <button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={() => abrir('metas')}>Editar metas</button>}</span></div>
      {vazio && <p className="v3-cq-estado">{vazio}</p>}
      {(M.temMeta(d) || linhas.some((l) => l.valor !== '0' && l.valor !== 'R$ 0')) && <div className="v3-fm-metas" role="table" aria-label="Metas">{linhas.map((l) => <div key={l.id} role="row" className="v3-fm-meta" data-batida={l.batida || undefined}><button type="button" className="v3-dm-link" title="Ver quem está neste número" onClick={() => aoEspiar(l.id === 'leads' ? 'leads' : 'fechados')}>{l.nome}</button><span className="v3-num">{l.valor}</span><small>{l.estado}</small><i><i style={{ width: `${l.barra}%` }} /></i><em className="v3-num">{l.pct}</em></div>)}</div>}
      {!d.pode?.ver_dinheiro && <p className="v3-cl-apoio">Os valores em reais (MRR e avulso) aparecem só para os donos.</p>}
      {M.resumoDoPeriodo(d).length > 0 && <p className="v3-fm-contra"><b>Neste período</b>{M.resumoDoPeriodo(d).map((r) => <button key={r.filtro} type="button" className="v3-dm-link" title="Ver quem está neste número" onClick={() => aoEspiar(r.filtro)}>{r.texto}</button>)}</p>}
      {C && <p className="v3-fm-contra"><b>{C.rotulo}</b>{C.itens.map((t) => <span key={t}>{t}</span>)}</p>}{camp && <p className="v3-cl-apoio">{camp}</p>}
    </section>
    <div className="v3-fm-par">
      <section className="v3-folha v3-ca-folha v3-fm-bloco" aria-label="Últimos 6 meses"><div className="v3-fl-cab"><h2>Últimos 6 meses <small>· {S.sub}</small></h2></div>
        {!S.barras.length ? <p className="v3-cq-estado">Sem meses para mostrar ainda.</p> : <div className="v3-ch-barras v3-fm-barras" style={{ ['--n' as string]: S.barras.length }} role="group" aria-label={`${S.sub}: ${S.barras.map((b) => `${b.rotulo} ${b.numero}`).join(', ')}`}>{S.barras.map((b) => <span key={b.mes} data-atual={b.atual || undefined}><b className="v3-num">{b.numero}</b><i style={{ height: `${b.pct}%` }} /><button type="button" className="v3-dm-link" title={`Negócios fechados em ${M.mesPorExtenso(b.mes)}`} onClick={() => aoEspiar('fechados', b.mes)}>{b.rotulo}</button></span>)}</div>}</section>
      <section className="v3-folha v3-ca-folha v3-fm-bloco" aria-label="Corrida comercial"><div className="v3-fl-cab v3-fm-cab"><h2>Corrida comercial <small>· {R.sub}</small></h2>{R.podePorPessoa && <button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={() => abrir('pessoas')}>Metas por pessoa</button>}</div>
        {R.aviso && <p className="v3-cl-apoio">{R.aviso}</p>}
        {!R.linhas.length ? <p className="v3-cq-estado">Ninguém fechou negócio neste período ainda.</p> : <ol className="v3-fm-corrida">{R.linhas.map((l) => <li key={l.nome} data-primeiro={l.posicao === 1 || undefined}><em className="v3-num">{l.posicao}º</em><i aria-hidden="true">{iniciais(l.nome)}</i><span><button type="button" className="v3-dm-link" title="Ver os negócios desta pessoa" onClick={() => aoEspiar('corrida', String(l.posicao))}>{l.nome}</button><small>{l.texto}</small>{l.meta && <span className="v3-fm-pessoa" data-batida={l.meta.batida || undefined}><i><i style={{ width: `${l.meta.barra}%` }} /></i><small className="v3-num">{l.meta.texto}</small></span>}</span>{l.total && <strong className="v3-num">{l.total}</strong>}</li>)}</ol>}
        <p className="v3-cl-apoio">Conta para o responsável da oportunidade ganha; sem responsável, para quem cadastrou.{R.semAtribuir && <> <b>{R.semAtribuir}</b></>}</p></section>
    </div>
    {d.pode?.editar_comercial && <section className="v3-folha v3-ca-folha v3-fm-bloco" aria-label="Formulário de leads"><div className="v3-fl-cab"><h2>Formulário de leads <small>· {F.resumo}</small></h2><button type="button" className="v3-ficha" onClick={() => aoEspiar('formulario')}>ver os do período</button></div>
      <p className="v3-cl-apoio">{F.texto}</p>
      {F.estado === 'ligado' && <p className="v3-fm-link"><input readOnly value={F.link} aria-label="Link público do formulário" onFocus={(e) => e.currentTarget.select()} /><button type="button" className="v3-botao" data-tipo="claro" onClick={() => void form.copiar(F.link)}>Copiar link</button><a className="v3-botao" href={F.link} target="_blank" rel="noreferrer">Abrir o formulário</a></p>}
      {F.botaoGerar && <span className="v3-fo-acoes"><button type="button" className="v3-ficha" disabled={form.indo} onClick={() => void form.gerar()}>{F.botaoGerar}</button>{F.estado === 'ligado' && <button type="button" className="v3-ficha" disabled={form.indo} onClick={() => void form.desligar()}>Desligar</button>}</span>}
      {F.estado !== 'indisponivel' && <><h3 className="v3-fm-sub">Últimos que chegaram</h3>{!F.ultimos.length ? <p className="v3-cq-estado">Nenhum lead pelo formulário ainda.</p> : <div className="v3-fm-leads">{F.ultimos.map((u) => <article key={u.id}><header><b>{u.nome}</b><small>{nomeDaEtapa(d, u.etapa)}</small></header><span>{u.linha}</span><small>{u.contato}</small>{u.mensagem && <q>{u.mensagem}</q>}</article>)}</div>}</>}
    </section>}
  </>);
}

export function MetasLado({ d, hoje, abrir, aoFunil, aoVerOp, recarregar }: { d: M.DadosM; hoje: string; abrir: (j: JanelaDono) => void; aoFunil: () => void; aoVerOp: (id: string) => void; recarregar: () => void }) {
  const L = M.laranja(d, hoje), R = M.corrida(d), F = M.formulario(d, window.location.origin, hoje), form = useFormulario(d, recarregar), dono = Boolean(d.pode?.editar_pacotes), abertas = d.resumo?.em_negociacao?.quantidade ?? (d.oportunidades || []).filter(aberta).length, metas = d.mes?.metas_por_mes?.[d.mes?.periodo?.mes || ''];
  return (<>
    <div className="v3-borda-luz v3-acao" role="status" aria-label="O que pede ação agora"><div className="v3-borda-luz-dentro v3-guia"><small>VYBES · {L.assunto}</small><div className="v3-guia-frase">{L.numero && <b className="v3-guia-num v3-num">{L.numero}</b>}<b>{L.titulo}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
      <span className="v3-fl-botoes">{L.caso === 'sem' ? M.podeMetas(d) && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => abrir('metas')}>Definir metas</button> : <button type="button" className="v3-botao" data-tipo="claro" onClick={aoFunil}>Ver o funil</button>}{L.alvo && <button type="button" className="v3-botao" onClick={() => aoVerOp(L.alvo!)}>Ver a oportunidade</button>}</span></div></div>
    {dono && <section className="v3-folha v3-cq-bloco" aria-label="Só os donos"><header><h2>Editar</h2><small>só os donos</small></header>
      {M.podeMetas(d) && <button type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => abrir('metas')}><span><b>Metas do mês</b></span><small className="v3-num">{metas && M.CAMPOS.some((c) => metas[c.id]) ? M.CAMPOS.filter((c) => metas[c.id]).length + ' de 4 definidas' : 'sem meta'}</small></button>}
      {R.podePorPessoa && <button type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => abrir('pessoas')}><span><b>Metas por pessoa</b></span><small>{pl(R.comMeta, 'pessoa com meta', 'pessoas com meta')}</small></button>}
      <button type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => abrir('etapas')}><span><b>Etapas do funil</b></span><small>ordem e etapas novas</small></button></section>}
    {d.pode?.editar_comercial && <section className="v3-folha v3-cq-bloco" aria-label="Formulário de leads"><header><h2>Formulário de leads</h2><small>{F.resumo}</small></header>
      {F.estado === 'ligado' ? <button type="button" className="v3-cq-item" onClick={() => void form.copiar(F.link)}><span><b>Copiar o link</b></span><small>cai em Novo</small></button> : F.estado === 'equipe' || F.estado === 'indisponivel' ? <p className="v3-cq-estado">{F.estado === 'equipe' ? 'Os donos geram o link do formulário.' : F.texto}</p> : <button type="button" className="v3-cq-item" disabled={form.indo} onClick={() => void form.gerar()}><span><b>Gerar o link</b></span><small>para a bio e o site</small></button>}</section>}
    <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={aoFunil}><span><b>Funil</b></span><small>{pl(abertas, 'aberta', 'abertas')}</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('pacotes')}><span><b>Produtos e pacotes</b></span></button></section>
  </>);
}

function Valer({ mes, valor, aoMudar }: { mes: string; valor: string; aoMudar: (v: string) => void }) { return <label><b>Valer para</b><select value={valor} onChange={(e) => aoMudar(e.target.value)}>{M.opcoesDeValer(mes).map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></label>; }
function useSalvar(aoGravar: () => void, aoFechar: () => void) {
  const [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const salvar = async (recusa: string, corpo: () => Record<string, unknown>, aviso: string) => { if (recusa) { setErro(recusa); return; } setErro(''); setIndo(true); try { await postar(corpo()); avisar(aviso); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return { erro, setErro, indo, salvar };
}
const Pe = ({ indo, aoFechar, texto }: { indo: boolean; aoFechar: () => void; texto: string }) => <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : texto}</button></p>;

export function JanelaMetas({ d, mes, aoFechar, aoGravar }: { d: M.DadosM; mes: string; aoFechar: () => void; aoGravar: () => void }) {
  const [c, setC] = useState<M.Campos>(() => M.metasIniciais(d, mes)), [aplicar, setAplicar] = useState('mes'), s = useSalvar(aoGravar, aoFechar);
  return (<Janela titulo={`Metas de ${M.mesPorExtenso(mes)}`} sub="A meta é da agência inteira" largura={500} aoFechar={aoFechar}><form className="v3-fo-form" onSubmit={(e: FormEvent) => { e.preventDefault(); void s.salvar(M.recusaDasMetas(c), () => M.corpoDasMetas(mes, aplicar, c), M.AVISO.salvo); }}>
    <p className="v3-cl-apoio">{M.TEXTO_METAS}</p>
    <div className="v3-fu-par">{M.CAMPOS.slice(0, 2).map((k, i) => <label key={k.id}><b>{k.rotulo}</b><input data-foco={i === 0 ? '' : undefined} inputMode="decimal" value={c[k.id]} onChange={(e) => setC({ ...c, [k.id]: e.target.value })} />{k.dica && <small className="v3-cl-apoio">{k.dica}</small>}</label>)}</div>
    <div className="v3-fu-par">{M.CAMPOS.slice(2).map((k) => <label key={k.id}><b>{k.rotulo}</b><input inputMode="numeric" value={c[k.id]} onChange={(e) => setC({ ...c, [k.id]: e.target.value })} /></label>)}</div>
    <Valer mes={mes} valor={aplicar} aoMudar={setAplicar} />{s.erro && <p className="v3-aj-erro" role="alert">{s.erro}</p>}<Pe indo={s.indo} aoFechar={aoFechar} texto="Salvar metas" /></form></Janela>);
}
export function JanelaPessoas({ d, mes, aoFechar, aoGravar }: { d: M.DadosM; mes: string; aoFechar: () => void; aoGravar: () => void }) {
  const [l, setL] = useState(() => M.pessoasIniciais(d)), [aplicar, setAplicar] = useState('mes'), s = useSalvar(aoGravar, aoFechar);
  const mudar = (id: string, campo: keyof M.Campos, v: string) => setL((x) => x.map((p) => (p.id === id ? { ...p, campos: { ...p.campos, [campo]: v } } : p)));
  return (<Janela titulo={`Metas por pessoa · ${M.mesPorExtenso(mes)}`} sub="A de cada um na corrida" largura={680} aoFechar={aoFechar}><form className="v3-fo-form" onSubmit={(e: FormEvent) => { e.preventDefault(); void s.salvar(M.recusaDasPessoas(l), () => M.corpoDasPessoas(mes, aplicar, l), M.AVISO.salvo); }}>
    <p className="v3-cl-apoio">{M.TEXTO_PESSOAS}</p>
    {!l.length ? <p className="v3-cq-estado">Nenhuma pessoa da equipe para dar meta.</p> : <div className="v3-fm-pessoas" role="table" aria-label="Metas por pessoa"><div role="row" className="v3-fm-pl" data-cab=""><span>Pessoa</span><span>Negócios</span><span>Leads</span><span>MRR novo (R$)</span><span>Avulso (R$)</span></div>
      {l.map((p) => <div key={p.id} role="row" className="v3-fm-pl"><b title={p.nome}>{p.primeiro}</b>{(['negocios', 'leads', 'mrr', 'avulso'] as (keyof M.Campos)[]).map((k) => <input key={k} inputMode={k === 'mrr' || k === 'avulso' ? 'decimal' : 'numeric'} aria-label={`${p.primeiro} · ${M.CAMPOS.find((c) => c.id === k)!.curto}`} value={p.campos[k]} onChange={(e) => mudar(p.id, k, e.target.value)} />)}</div>)}</div>}
    <Valer mes={mes} valor={aplicar} aoMudar={setAplicar} />{s.erro && <p className="v3-aj-erro" role="alert">{s.erro}</p>}<Pe indo={s.indo} aoFechar={aoFechar} texto="Salvar metas" /></form></Janela>);
}
export function JanelaEtapas({ d, aoFechar, aoGravar }: { d: M.DadosM; aoFechar: () => void; aoGravar: () => void }) {
  const [l, setL] = useState<M.Etapa[]>(() => M.etapasDoMeio(d)), [nova, setNova] = useState(''), s = useSalvar(aoGravar, aoFechar);
  const juntar = () => { const r = M.acrescentar(l, nova); if ('erro' in r) { s.setErro(r.erro); return; } s.setErro(''); setL(r); setNova(''); };
  return (<Janela titulo="Etapas do funil" sub="O meio do funil, na ordem" largura={520} aoFechar={aoFechar}><form className="v3-fo-form" onSubmit={(e: FormEvent) => { e.preventDefault(); void s.salvar(l.length < 1 ? 'Envie de 1 a 12 etapas do meio do funil.' : '', () => M.corpoDasEtapas(l), M.AVISO.etapas); }}>
    <p className="v3-cl-apoio">{M.TEXTO_ETAPAS}</p>
    <ol className="v3-fm-etapas">{l.map((e, k) => <li key={e.id || `nova:${e.nome}`}><em className="v3-num">{k + 1}</em><span><b>{e.nome}</b>{e.extra && <small>Nova</small>}</span><button type="button" className="v3-ficha" aria-label={`Subir ${e.nome}`} disabled={k === 0} onClick={() => setL(M.mexer(l, k, 'subir'))}>↑</button><button type="button" className="v3-ficha" aria-label={`Descer ${e.nome}`} disabled={k === l.length - 1} onClick={() => setL(M.mexer(l, k, 'descer'))}>↓</button>{e.extra ? <button type="button" className="v3-ficha" aria-label={`Tirar ${e.nome}`} onClick={() => setL(M.mexer(l, k, 'tirar'))}>Tirar</button> : <i />}</li>)}</ol>
    <p className="v3-fm-link"><input maxLength={60} placeholder="Nova etapa (ex.: Visita à loja)" aria-label="Nome da nova etapa" value={nova} onChange={(e) => setNova(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); juntar(); } }} /><button type="button" className="v3-botao" onClick={juntar}>Acrescentar</button></p>
    {s.erro && <p className="v3-aj-erro" role="alert">{s.erro}</p>}<Pe indo={s.indo} aoFechar={aoFechar} texto="Salvar etapas" /></form></Janela>);
}
