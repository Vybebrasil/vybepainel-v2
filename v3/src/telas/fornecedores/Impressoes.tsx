// IMPRESSÕES (rota `impressoes`; inventário v3/inventario/impressoes.md): da arte à entrega na gráfica, em três vistas —
// Linhas (o funil das sete etapas, a lista e a coluna de consulta com o que o Nestor pede), Etapas (as sete colunas,
// arrastar muda a etapa) e Lista (a tabela inteira com as somas). A ficha e o formulário abrem em janela. As contas estão
// em regras/impressoes.ts. Valor e cotações são só dos donos (o servidor nem manda para os outros).
import { motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { cascata, chega, mola } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as I from '../../regras/impressoes.ts';
import { abrirPeca, usePecaAberta } from '../peca/aberta';
import { pedidoDeImpressoes } from './pedidoDeImpressoes';
import '../telas.css';
import '../demandas/demandas.css';
import './fornecedores.css';
import './impressoes.css';

const CAMINHO = '/api/painel?area=impressoes';
type Resposta = { ok: boolean; id?: string; arte_id?: string | null };
const gravar = (corpo: Record<string, unknown>) => pedir<Resposta>(CAMINHO, { method: 'POST', body: JSON.stringify(corpo) });
const iniciais = (nome?: string | null) => (nome || 'VY').trim().slice(0, 2).toUpperCase();
const ENTREGUES_NA_COLUNA = 2;

export default function Impressoes() {
  const pecaAberta = usePecaAberta();
  const [todas, setTodas] = useState(false);
  const consulta = useConsulta<I.Dados>(`${CAMINHO}${todas ? '&todas=1' : ''}`, { validade: 30_000 });
  const [ultimo, setUltimo] = useState<I.Dados | undefined>(consulta.dados);
  useEffect(() => { if (consulta.dados) setUltimo(consulta.dados); }, [consulta.dados]);
  // Só vale a resposta inteira (com o dia e as etapas): uma resposta pela metade não desenha a tela.
  const inteira = (x?: I.Dados) => (x && x.hoje && Array.isArray(x.etapas) && Array.isArray(x.impressoes) ? x : undefined), d = inteira(consulta.dados) || inteira(ultimo);
  // Recarga que falha com a tela já desenhada: os dados ficam e o erro é dito (na tela atual ele sumia calado).
  const erroDaRecarga = d && consulta.erro ? consulta.erro.message : '';
  useEffect(() => { if (erroDaRecarga) avisar(`Não deu para atualizar as impressões: ${erroDaRecarga}`, { tipo: 'erro', ms: 7000 }); }, [erroDaRecarga]);
  const [vista, setVista] = useState<I.Vista>('linhas'), [f, setF] = useState<I.Filtro>(() => ({ ...I.FILTRO_INICIAL, fornecedor: pedidoDeImpressoes.tomar() }));
  const [aba, setAba] = useState<I.Aba | ''>(''), [porGrafica, setPorGrafica] = useState(false), [sel, setSel] = useState(''), [form, setForm] = useState<I.Form | null>(null), [pulou, setPulou] = useState<string[]>([]), [deck, setDeck] = useState(0), [mais, setMais] = useState(false), [sobre, setSobre] = useState(''), [ranking, setRanking] = useState(false);
  const Q = useMemo(() => (d ? I.montar(d) : null), [d]), etapas = d?.etapas || [];
  const filtradas = useMemo(() => (d ? I.visiveis(d.impressoes || [], f) : []), [d, f]);
  const abaVale: I.Aba = aba || (vista === 'lista' ? 'todas' : 'abertas'), daVez = useMemo(() => I.ordenar(filtradas.filter((i) => I.daAba(i, abaVale)), porGrafica), [filtradas, abaVale, porGrafica]);
  const ds = useMemo(() => (Q ? I.decisoes(Q, pulou) : []), [Q, pulou]), decisao = ds[Math.min(deck, Math.max(0, ds.length - 1))] || null;
  const escolhida = d?.impressoes.find((i) => i.id === sel) || null, nomeDaGrafica = f.fornecedor ? d?.fornecedores?.find((x) => String(x.id) === f.fornecedor)?.nome || d?.impressoes.find((i) => String(i.fornecedor_id) === f.fornecedor)?.fornecedor_nome || 'esta gráfica' : '';
  const recarregar = consulta.recarregar;
  const fazer = async (corpo: Record<string, unknown>, aviso: string | ((r: Resposta) => string)) => { try { const r = await gravar(corpo); avisar(typeof aviso === 'function' ? aviso(r) : aviso, { ms: 6000 }); recarregar(); return r; } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); return null; } };
  const mudarEtapa = (i: I.Impressao, etapa: string) => { if (i.etapa === etapa) return; if (I.travada(i, etapa)) { avisar(I.SEM_GRAFICA_NAO_PASSA, { tipo: 'info', ms: 6000 }); return; } void fazer(I.CORPO.etapa(i.id, etapa), I.AVISO.etapa(I.nomeDaEtapa(etapas, etapa))); };
  const editar = (i: I.Impressao, fornecedor?: string) => { setSel(''); setForm(I.formDe(i, fornecedor)); };
  const alternarFiltro = (chave: string) => setF((x) => ({ ...x, filtro: x.filtro === chave ? '' : chave }));
  const agir = (b: I.Laranja['botoes'][number]) => {
    if (b.acao === 'nova') setForm(I.formDe(null)); else if (b.acao === 'ver' && b.id) setSel(b.id); else if (b.acao === 'grafica' && b.id) { const i = d?.impressoes.find((x) => x.id === b.id); if (i) editar(i); }
    else if (b.acao === 'pular' && decisao) setPulou((p) => [...p, decisao.chave]);
    else if (b.acao === 'aprovar' && decisao) { if (decisao.tipo === 'cotacao') void fazer(I.CORPO.escolher(decisao.cotacao.id), I.AVISO.escolhida); else editar(decisao.i, decisao.sugestao.fornecedor_id); }
  };
  const trocarVista = (v: I.Vista) => { setVista(v); setAba(''); };

  if (!d || !Q) return (
    <section className="v3-fo v3-im" aria-label="Impressões"><header className="v3-hoje-topo"><div><h1>Impressões</h1><small>{consulta.erro ? 'não deu para abrir' : 'carregando as impressões'}</small></div></header>
      <div className="v3-folha v3-fo-estado">{consulta.erro ? <div className="v3-falha" role="alert">Não deu para abrir Impressões: {consulta.erro.message}<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div> : <p className="v3-cq-estado" role="status">Carregando as impressões</p>}</div></section>);

  const L = I.laranja(Q, etapas, decisao), V = I.vazio(Q, f);
  const Abas = ({ comTodas }: { comTodas?: boolean }) => (<div className="v3-fo-fichas"><span role="radiogroup" aria-label="Mostrar" className="v3-fo-fichas">{((comTodas ? ['todas', 'abertas', 'entregues', 'canceladas'] : ['abertas', 'entregues', 'canceladas']) as I.Aba[]).map((k) => <button key={k} type="button" role="radio" className="v3-ficha" aria-checked={abaVale === k} onClick={() => setAba(k)}>{I.NOME_DA_ABA[k]} <b className="v3-num">{filtradas.filter((i) => I.daAba(i, k)).length}</b></button>)}</span>
    <button type="button" className="v3-ficha" role="switch" aria-checked={porGrafica} title="Juntar as peças de cada gráfica" onClick={() => setPorGrafica((v) => !v)}>Por gráfica</button>
    {f.fornecedor && <button type="button" className="v3-ficha" aria-checked="true" role="switch" title="Tirar o filtro da gráfica" onClick={() => setF((x) => ({ ...x, fornecedor: '' }))}>Só {nomeDaGrafica} ×</button>}
    {comTodas && <button type="button" className="v3-ficha" role="switch" aria-checked={todas} title="Sem marcar, as entregues e canceladas aparecem só dos últimos 90 dias" onClick={() => setTodas((v) => !v)}>Histórico inteiro</button>}</div>);
  const Vazio = () => <div className="v3-vazio"><b>{V[0]}</b><span>{V[1]}</span>{V[2] && <button type="button" className="v3-botao" onClick={() => setForm(I.formDe(null))}>Cadastrar a primeira</button>}</div>;
  const Grafica = ({ i }: { i: I.Impressao }) => (i.fornecedor_nome ? <span>{i.fornecedor_nome}</span> : I.aberta(i) ? <button type="button" className="v3-im-sem" title="Escolher a gráfica" onClick={(e) => { e.stopPropagation(); editar(i); }}>sem gráfica</button> : <span data-tom="cinza">sem gráfica</span>);
  const Entrega = ({ i }: { i: I.Impressao }) => { const e = I.entregaDe(i, Q.hoje); return <span data-tom={e.tom || undefined}>{e.texto}</span>; };
  const EtapaDe = ({ i }: { i: I.Impressao }) => <span className="v3-im-etapa" data-etapa={I.TOM_DA_ETAPA[i.etapa]}><i aria-hidden="true" />{I.nomeDaEtapa(etapas, i.etapa)}</span>;
  const Pe = () => <p className="v3-im-pe"><b>De olho</b>{I.deOlho(Q).map((x) => (x.filtro ? <button key={x.texto} type="button" role="switch" aria-checked={f.filtro === x.filtro} data-tom={x.tom || undefined} onClick={() => alternarFiltro(x.filtro!)}>{x.texto}</button> : <span key={x.texto} data-tom={x.tom || undefined}>{x.texto}</span>))}</p>;

  return (
    <motion.section className="v3-fo v3-im" variants={cascata()} initial="fora" animate="dentro" aria-label="Impressões" data-vista={vista}>
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div><h1>Impressões</h1><small>{I.subtitulo(Q, vista)}</small></div>
        <div className="v3-hoje-topo-lado">
          <div className="v3-seg v3-im-seg" role="radiogroup" aria-label="Ver como">{I.VISTAS.map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={vista === id} aria-pressed={vista === id} onClick={() => trocarVista(id)}>{vista === id && <motion.span layoutId="im-vista" className="v3-seg-marca" transition={mola.deslizar} />}<span>{nome}</span></button>)}</div>
          <input type="search" className="v3-fo-busca" placeholder="Buscar peça, cliente ou gráfica" aria-label="Buscar peça, cliente ou gráfica" value={f.busca} onChange={(e) => setF((x) => ({ ...x, busca: e.target.value }))} />
          <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setForm(I.formDe(null))}>Nova impressão</button>
        </div>
      </motion.header>

      {vista === 'linhas' && (<>
        <motion.div className="v3-im-main" variants={chega}>
          <div className="v3-im-funil" role="group" aria-label="As 7 etapas">{Q.funil.map((e) => { const on = f.filtro === `etapa:${e.id}`; return <button key={e.id} type="button" className="v3-folha" role="switch" aria-checked={on} title={on ? 'Mostrar todas as etapas' : `Mostrar só: ${e.nome}`} onClick={() => alternarFiltro(`etapa:${e.id}`)}><small><b className="v3-num">{e.numero}</b> {e.nome}</small><b className="v3-num">{e.n}</b><span data-tom={e.tom || undefined}>{e.nota || ' '}</span></button>; })}</div>
          <section className="v3-folha v3-im-folha" aria-label="Impressões">
            <div className="v3-fl-cab"><h2>{I.cabecaDasLinhas(Q, abaVale, porGrafica)}</h2><Abas /></div>
            {!daVez.length ? <Vazio /> : (<div className="v3-im-lista" role="table"><div className="v3-im-lin v3-im-cab" aria-hidden="true"><span /><span /><span>Cliente e peça</span><span>Arte até entregue</span><span>Etapa</span><span>Gráfica</span><span>Entrega</span>{Q.dono && <span>Valor</span>}</div>
              {daVez.map((i, k) => { const g = I.grupoDe(i, porGrafica), antes = k ? I.grupoDe(daVez[k - 1], porGrafica).nome : '', t = I.trilha(etapas, i); return (
                <div key={i.id} className="v3-im-lin" role="row" title="Abrir a ficha" onClick={() => setSel(i.id)}>
                  <span className="v3-im-grupo" data-tom={g.tom || undefined}>{g.nome !== antes ? g.nome : ''}</span><i className="v3-im-foto" aria-hidden="true">{iniciais(i.cliente_nome)}</i>
                  <span className="v3-im-nome"><b>{i.cliente_nome || 'Interno'}</b> · <button type="button" onClick={(e) => { e.stopPropagation(); setSel(i.id); }}>{i.titulo}{I.unidades(i) ? `, ${I.unidades(i)}` : ''}</button></span>
                  <span className="v3-im-trilha" role="img" aria-label={t.rotulo} data-etapa={I.TOM_DA_ETAPA[i.etapa]}>{t.passos.map((p, n) => <i key={n} data-passo={p} />)}</span>
                  <EtapaDe i={i} /><Grafica i={i} /><Entrega i={i} />{Q.dono && <span data-tom={i.valor == null ? 'cinza' : undefined}>{i.valor == null ? 'sem valor' : I.reais(i.valor)}</span>}
                </div>); })}</div>)}
            <Pe />
          </section>
        </motion.div>
        <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
          <div className="v3-borda-luz v3-acao" aria-live="polite"><div className="v3-borda-luz-dentro v3-guia">
            <small>Nestor · {L.rotulo}{Q.dono && decisao ? ' · só donos' : ''}{ds.length > 1 && <span className="v3-im-setas"><button type="button" aria-label="Pedido anterior" disabled={deck <= 0} onClick={() => setDeck((n) => Math.max(0, n - 1))}>‹</button> {Math.min(deck, ds.length - 1) + 1} de {ds.length} <button type="button" aria-label="Próximo pedido" disabled={deck >= ds.length - 1} onClick={() => setDeck((n) => Math.min(ds.length - 1, n + 1))}>›</button></span>}</small>
            <div className="v3-guia-frase">{L.numero && <b className="v3-guia-num v3-num">{L.numero}</b>}<b>{L.frase}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
            <span className="v3-fl-botoes">{L.botoes.map((b, n) => <motion.button key={b.texto} type="button" className="v3-botao" data-tipo={n === 0 ? 'claro' : undefined} whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => agir(b)}>{b.texto}</motion.button>)}</span></div></div>
          {I.nestorAparece(d) && <Nestor d={d} aoGravar={recarregar} />}
          <section className="v3-folha v3-cq-bloco" aria-label="Gráficas"><header><h2>Gráficas</h2><small>abertas · prazo médio</small></header>
            {!Q.graficas.length ? <p className="v3-cq-estado">Nenhuma peça em gráfica agora.</p> : Q.graficas.map((g) => <button key={g.fornecedor_id} type="button" className="v3-cq-item" role="switch" aria-checked={f.fornecedor === String(g.fornecedor_id)} title="Mostrar só as peças desta gráfica" onClick={() => setF((x) => ({ ...x, fornecedor: x.fornecedor === String(g.fornecedor_id) ? '' : String(g.fornecedor_id) }))}><span><b>{g.nome}</b></span><small>{f.fornecedor === String(g.fornecedor_id) ? '✓ ' : ''}{I.pl(g.abertas, 'aberta', 'abertas')}{g.prazo_medio_dias != null ? ` · ${I.pl(g.prazo_medio_dias, 'dia', 'dias')}` : ''}</small></button>)}
          </section>
          <section className="v3-folha v3-cq-bloco" aria-label="Entregues no mês"><header><h2>{I.mesDe(Q.hoje).replace(/^./, (c) => c.toUpperCase())}</h2><small>entregues</small></header><div className="v3-fo-tiles">{I.ladrilhosDoMes(Q).map(([v, r]) => <span key={r}><b className="v3-num">{v}</b>{r}</span>)}</div></section>
          <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>
            <button type="button" className="v3-cq-item" title="Gráficas, estúdios e parceiros" onClick={() => irPara('fornecedores')}><span><b>Fornecedores</b></span></button>
            {(d.ranking || []).length > 0 && <button type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => setRanking(true)}><span><b>Ranking das gráficas</b></span></button>}
            <button type="button" className="v3-cq-item" role="switch" aria-checked={todas} title="Sem marcar, as entregues e canceladas aparecem só dos últimos 90 dias" onClick={() => setTodas((v) => !v)}><span><b>Histórico inteiro</b></span><small>{todas ? '✓ ligado' : ''}</small></button>
          </section>
        </motion.aside>
      </>)}

      {vista === 'etapas' && (<motion.div className="v3-im-quadro" variants={chega}>
        {I.caminho(etapas).map((e, k) => { const todasDaColuna = filtradas.filter((i) => i.etapa === e.id), ordenadas = e.id === 'entregue' ? [...todasDaColuna].sort((a, b) => String(b.entregue_em || '').localeCompare(String(a.entregue_em || ''))) : I.ordenar(todasDaColuna, false), vista2 = e.id === 'entregue' && !mais ? ordenadas.slice(0, ENTREGUES_NA_COLUNA) : ordenadas; return (
          <section key={e.id} className="v3-folha v3-im-col" aria-label={e.nome} data-sobre={sobre === e.id ? '' : undefined}
            onDragOver={(ev) => { if (![...ev.dataTransfer.types].includes('text/vybe-impressao')) return; ev.preventDefault(); if (sobre !== e.id) setSobre(e.id); }} onDragLeave={() => setSobre((v) => (v === e.id ? '' : v))}
            onDrop={(ev) => { ev.preventDefault(); setSobre(''); const i = d.impressoes.find((x) => x.id === ev.dataTransfer.getData('text/vybe-impressao')); if (i) mudarEtapa(i, e.id); }}>
            <header><span><b className="v3-num">{k + 1}</b> {e.nome}</span><small className="v3-num">{e.id === 'entregue' ? `${Q.doMes.length} no mês` : todasDaColuna.length}</small></header>
            <div>{!vista2.length ? <p className="v3-cq-estado">{e.id === 'arquivo_enviado' ? 'Nada esperando o arquivo.' : 'Nada aqui.'}</p> : vista2.map((i) => (
              <button key={i.id} type="button" className="v3-im-cartao" data-atrasada={i.atrasada || undefined} draggable={I.aberta(i) || undefined} aria-haspopup="dialog" onDragStart={(ev) => { ev.dataTransfer.setData('text/vybe-impressao', i.id); ev.dataTransfer.effectAllowed = 'move'; }} onClick={() => setSel(i.id)}>
                <small><i className="v3-im-foto" aria-hidden="true">{iniciais(i.cliente_nome)}</i>{i.cliente_nome || 'Interno'}</small><b>{i.titulo}</b><span>{[I.unidades(i), i.fornecedor_nome || ''].filter(Boolean).join(' · ')}{!i.fornecedor_nome && <em data-tom="alerta">sem gráfica</em>}</span><Entrega i={i} />
              </button>))}
              {e.id === 'entregue' && ordenadas.length > ENTREGUES_NA_COLUNA && <button type="button" className="v3-dm-link" onClick={() => setMais((v) => !v)}>{mais ? 'recolher' : `mais ${I.pl(ordenadas.length - ENTREGUES_NA_COLUNA, 'entregue', 'entregues')}`}</button>}
              {e.id === 'arte' && <button type="button" className="v3-dm-link" onClick={() => setForm(I.formDe(null))}>+ impressão</button>}</div>
          </section>); })}
        {filtradas.some((i) => i.etapa === 'cancelado') && <p className="v3-im-nota">{I.pl(filtradas.filter((i) => i.etapa === 'cancelado').length, 'cancelada', 'canceladas')}{todas ? '' : ' nos últimos 90 dias'}: veja na vista Lista.</p>}
      </motion.div>)}

      {vista === 'lista' && (<motion.section className="v3-folha v3-im-folha v3-im-tabela" variants={chega} aria-label="Impressões">
        <div className="v3-fl-cab"><h2>{I.cabecaDaLista(Q)}</h2><Abas comTodas /></div>
        {!daVez.length ? <Vazio /> : (<div className="v3-im-lista" role="table" data-dono={Q.dono || undefined}><div className="v3-im-lin v3-im-cab" aria-hidden="true"><span /><span>Cliente e peça</span><span>Quantidade</span><span>Etapa</span><span>Gráfica</span><span>Pedido</span><span>Entrega</span>{Q.dono && <span>Valor</span>}<span>A arte na esteira</span></div>
          {daVez.map((i) => (<div key={i.id} className="v3-im-lin" role="row" title="Abrir a ficha" onClick={() => setSel(i.id)}>
            <i className="v3-im-foto" aria-hidden="true">{iniciais(i.cliente_nome)}</i><span className="v3-im-nome"><b>{i.cliente_nome || 'Interno'}</b> · <button type="button" onClick={(e) => { e.stopPropagation(); setSel(i.id); }}>{i.titulo}</button></span><span>{I.unidades(i) || '—'}</span><EtapaDe i={i} /><Grafica i={i} />
            <span data-tom={i.pedido_em ? undefined : 'cinza'}>{I.ddmm(i.pedido_em) || 'sem pedido'}</span><Entrega i={i} />{Q.dono && <span data-tom={i.valor == null ? 'cinza' : undefined}>{i.valor == null ? 'sem valor' : I.reais(i.valor)}</span>}
            {i.conteudo_id ? <button type="button" className="v3-dm-link" title="Abrir a arte" onClick={(e) => { e.stopPropagation(); abrirPeca(`vybe:${i.conteudo_id}`); }}>{i.demanda_status || 'Na esteira'}</button> : <span data-tom="cinza">sem arte ligada</span>}
          </div>))}</div>)}
        <p className="v3-im-pe"><b>Somas</b>{I.somas(Q).map((s) => <span key={s}>{s}</span>)}{I.deOlho(Q).filter((x) => x.filtro).map((x) => <button key={x.texto} type="button" role="switch" aria-checked={f.filtro === x.filtro} data-tom={x.tom || undefined} onClick={() => alternarFiltro(x.filtro!)}>{x.texto}</button>)}</p>
      </motion.section>)}

      {escolhida && !form && !pecaAberta && <Ficha i={escolhida} d={d} aoFechar={() => setSel('')} aoFazer={fazer} aoEtapa={mudarEtapa} aoEditar={editar} />}
      {form && <Formulario inicial={form} d={d} aoFechar={() => setForm(null)} aoGravar={(id) => { recarregar(); if (id) setSel(id); }} />}
      {ranking && <Janela titulo="Ranking das gráficas" sub="Quem entrega mais, mais no prazo e mais rápido" largura={480} aoFechar={() => setRanking(false)}>
        <div className="v3-im-ficha"><ul className="v3-im-hist">{(d.ranking || []).slice(0, 6).map((r) => <li key={r.fornecedor_id}><button type="button" className="v3-dm-link" title={r.motivo} onClick={() => { setF((x) => ({ ...x, fornecedor: String(r.fornecedor_id) })); setRanking(false); }}>{r.nome}</button><small>{I.linhaDoRanking(r)}</small></li>)}</ul></div></Janela>}
    </motion.section>
  );
}

type Fazer = (corpo: Record<string, unknown>, aviso: string | ((r: Resposta) => string)) => Promise<Resposta | null>;

// A ficha de uma impressão: os dados, as ações (só aberta), as gráficas sugeridas, as cotações (só dono) e o histórico.
function Ficha({ i, d, aoFechar, aoFazer, aoEtapa, aoEditar }: { i: I.Impressao; d: I.Dados; aoFechar: () => void; aoFazer: Fazer; aoEtapa: (i: I.Impressao, etapa: string) => void; aoEditar: (i: I.Impressao, fornecedor?: string) => void }) {
  const dono = Boolean(d.gestao), F = I.fichaDe(i, d.etapas, dono), abertaAgora = I.aberta(i);
  const [cancelando, setCancelando] = useState(false), [nota, setNota] = useState(''), [cotando, setCotando] = useState(false), [cot, setCot] = useState<I.NovaCotacao>({ fornecedor_id: '', valor: '', prazo_dias: '', observacao: '' }), [erro, setErro] = useState('');
  const cancelar = async (e: FormEvent) => { e.preventDefault(); if (!nota.trim()) { setErro('Diga por que a impressão foi cancelada.'); return; } setErro(''); if (await aoFazer(I.CORPO.cancelar(i.id, nota), I.AVISO.cancelada)) { setCancelando(false); aoFechar(); } };
  const guardar = async (e: FormEvent) => { e.preventDefault(); const r = I.recusaDaCotacao(cot); if (r) { setErro(r); return; } setErro(''); if (await aoFazer(I.CORPO.cotacao(i.id, cot), I.AVISO.cotacao)) { setCotando(false); setCot({ fornecedor_id: '', valor: '', prazo_dias: '', observacao: '' }); } };
  return (
    <Janela titulo={i.titulo} sub={`${F.topo}${F.atrasada ? ' · atrasada' : ''}`} largura={560} aoFechar={aoFechar}>
      <div className="v3-im-ficha">
        <dl>{F.dados.map(([k, v]) => <div key={k}><dt>{k}</dt><dd data-tom={v === 'sem fornecedor' ? 'perigo' : undefined}>{v}</dd></div>)}
          {i.arquivo_url && <div><dt>Arquivo</dt><dd><a href={i.arquivo_url} target="_blank" rel="noopener noreferrer">abrir o arquivo ↗</a></dd></div>}
          {i.conteudo_id && <div><dt>Arte</dt><dd><button type="button" className="v3-dm-link" onClick={() => abrirPeca(`vybe:${i.conteudo_id}`)}>{i.demanda_status || 'Na esteira'} · abrir a arte</button></dd></div>}</dl>
        {abertaAgora && !cancelando && (<div className="v3-im-acoes">
          {F.avancar && <button type="button" className="v3-botao" data-tipo="claro" disabled={F.avancar.travada} title={F.avancar.travada ? 'Escolha o fornecedor antes' : undefined} onClick={() => aoEtapa(i, F.avancar!.etapa)}>{F.avancar.texto}</button>}
          <label>Mover para <select value="" onChange={(e) => { if (e.target.value) aoEtapa(i, e.target.value); }}><option value="">Escolha…</option>{F.mover.map((e) => <option key={e.id} value={e.id} disabled={e.travada}>{e.nome}</option>)}</select></label>
          <button type="button" className="v3-ficha" onClick={() => aoEditar(i)}>Editar</button><button type="button" className="v3-ficha" data-tom="perigo" onClick={() => { setErro(''); setCancelando(true); }}>Cancelar</button>
          {!i.fornecedor_id && <p className="v3-im-nota">Sem fornecedor a impressão não vai para a gráfica. Escolha em Editar.</p>}</div>)}
        {cancelando && <form className="v3-im-mini" onSubmit={(e) => void cancelar(e)}><label><b>Por que cancelar? (fica no histórico)</b><textarea rows={2} maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} /></label><p><button type="submit" className="v3-botao" data-tom="perigo">Cancelar a impressão</button><button type="button" className="v3-botao" onClick={() => setCancelando(false)}>Voltar</button></p></form>}
        {abertaAgora && !i.fornecedor_id && (i.sugestao || []).length > 0 && <section aria-label="Gráficas sugeridas"><h3>Gráficas sugeridas</h3><ul className="v3-im-hist">{i.sugestao!.map((s) => <li key={s.fornecedor_id}><span><b>{s.nome}</b><small>{s.motivo}</small></span><button type="button" className="v3-ficha" title="Abre a edição com esta gráfica; só grava quando você salvar" onClick={() => aoEditar(i, s.fornecedor_id)}>Usar</button></li>)}</ul></section>}
        {dono && abertaAgora && (<section aria-label="Cotações"><h3>Cotações</h3>
          {!(i.cotacoes || []).length ? <p className="v3-im-nota">Nenhuma cotação ainda.</p> : <ul className="v3-im-hist">{i.cotacoes!.map((c) => <li key={c.id}><span><b>{c.fornecedor_nome || 'Fornecedor'}</b><small>{I.linhaDaCotacao(c)}</small></span>{c.escolhida ? <em data-tom="pronto">escolhida</em> : <button type="button" className="v3-ficha" onClick={() => void aoFazer(I.CORPO.escolher(c.id), I.AVISO.escolhida)}>Escolher</button>}</li>)}</ul>}
          {!cotando ? ((d.fornecedores || []).length > 0 && <button type="button" className="v3-dm-link" onClick={() => { setErro(''); setCotando(true); }}>+ Nova cotação</button>) : (
            <form className="v3-im-mini" onSubmit={(e) => void guardar(e)}><div><label><b>Fornecedor</b><select value={cot.fornecedor_id} onChange={(e) => setCot({ ...cot, fornecedor_id: e.target.value })}><option value="">Escolha…</option>{(d.fornecedores || []).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label><label><b>Valor (R$)</b><input inputMode="decimal" value={cot.valor} onChange={(e) => setCot({ ...cot, valor: e.target.value })} /></label><label><b>Prazo (dias)</b><input inputMode="numeric" value={cot.prazo_dias} onChange={(e) => setCot({ ...cot, prazo_dias: e.target.value })} /></label></div>
              <label><b>Observação</b><input maxLength={300} value={cot.observacao} onChange={(e) => setCot({ ...cot, observacao: e.target.value })} /></label><p><button type="submit" className="v3-botao" data-tipo="claro">Guardar cotação</button><button type="button" className="v3-botao" onClick={() => setCotando(false)}>Voltar</button></p></form>)}
        </section>)}
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <section aria-label="Histórico"><h3>Histórico</h3>{!F.historico.length ? <p className="v3-im-nota">Sem registros.</p> : <ul className="v3-im-hist">{F.historico.map((h, n) => <li key={n}><span><b>{h.titulo}</b><small>{h.quem}</small>{h.nota && <small>{h.nota}</small>}</span></li>)}</ul>}</section>
      </div>
    </Janela>);
}

function Formulario({ inicial, d, aoFechar, aoGravar }: { inicial: I.Form; d: I.Dados; aoFechar: () => void; aoGravar: (id?: string) => void }) {
  const dono = Boolean(d.gestao), atual = inicial.id ? d.impressoes.find((i) => i.id === inicial.id) : null;
  const [x, setX] = useState(inicial), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), p = (v: Partial<I.Form>) => setX((a) => ({ ...a, ...v }));
  const salvar = async (e: FormEvent) => { e.preventDefault(); const r = I.recusaDoForm(x, dono); if (r) { setErro(r); return; } setErro(''); setIndo(true);
    try { const resp = await gravar(I.corpoDoForm(x, dono)); avisar(x.id ? I.AVISO.salva : I.AVISO.criada(Boolean(resp.arte_id)), { ms: 6000 }); aoGravar(x.id ? undefined : resp.id); aoFechar(); } catch (v) { setErro(mensagemDe(v)); } finally { setIndo(false); } };
  const fornecedores = I.opcoesCom(d.fornecedores?.map((f) => ({ id: f.id, nome: [f.nome, f.categoria, f.cidade ? `${f.cidade}${f.uf ? `/${f.uf}` : ''}` : ''].filter(Boolean).join(' · ') })), atual?.fornecedor_id, atual?.fornecedor_nome);
  return (
    <Janela titulo={x.id ? 'Editar impressão' : 'Nova impressão'} sub="Produção · impressões" largura={600} aoFechar={aoFechar}>
      <form className="v3-fo-form" onSubmit={salvar}>
        <label><b>O que imprimir</b><input data-foco="" maxLength={200} placeholder="Ex.: Adesivo da vitrine" value={x.titulo} onChange={(e) => p({ titulo: e.target.value })} /></label>
        <div><label><b>Cliente</b><select value={x.cliente_id} onChange={(e) => p({ cliente_id: e.target.value, projeto_id: '' })}><option value="">Interno (sem cliente)</option>{I.opcoesCom(d.clientes, atual?.cliente_id, atual?.cliente_nome).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
          <label><b>Projeto pontual</b><select value={x.projeto_id} onChange={(e) => p({ projeto_id: e.target.value })}><option value="">Sem projeto</option>{I.opcoesCom(I.projetosDoCliente(d.projetos, x.cliente_id), x.cliente_id === (atual?.cliente_id || '') ? atual?.projeto_id : null, atual?.projeto_nome).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label></div>
        <div><label><b>Fornecedor (gráfica)</b>{fornecedores.length ? <select value={x.fornecedor_id} onChange={(e) => p({ fornecedor_id: e.target.value })}><option value="">Ainda sem fornecedor</option>{fornecedores.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select> : <span className="v3-im-nota">Nenhum fornecedor cadastrado. <button type="button" className="v3-dm-link" onClick={() => irPara('fornecedores')}>Cadastrar fornecedor</button></span>}</label>
          <label><b>Responsável</b><select value={x.responsavel} onChange={(e) => p({ responsavel: e.target.value })}><option value="">Sem responsável</option>{I.opcoesCom(d.pessoas, atual?.responsavel, atual?.responsavel_nome).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label></div>
        <div><label><b>Material</b><input maxLength={80} placeholder="Adesivo vinil, lona, papel couchê…" value={x.material} onChange={(e) => p({ material: e.target.value })} /></label><label><b>Quantidade</b><input inputMode="numeric" value={x.quantidade} onChange={(e) => p({ quantidade: e.target.value })} /></label></div>
        <div><label><b>Previsão de entrega</b><input type="date" value={x.previsao} onChange={(e) => p({ previsao: e.target.value })} /></label>{dono ? <label><b>Valor (R$)</b><input inputMode="decimal" value={x.valor} onChange={(e) => p({ valor: e.target.value })} /></label> : <span />}</div>
        <label><b>Especificação</b><textarea rows={2} maxLength={2000} placeholder="Tamanho, acabamento, cores…" value={x.especificacao} onChange={(e) => p({ especificacao: e.target.value })} /></label>
        <label><b>Link do arquivo (https)</b><input type="url" maxLength={1000} placeholder="https://drive.google.com/…" value={x.arquivo_url} onChange={(e) => p({ arquivo_url: e.target.value })} /></label>
        <label><b>Observação</b><textarea rows={2} maxLength={2000} value={x.observacao} onChange={(e) => p({ observacao: e.target.value })} /></label>
        {!x.id && <label className="v3-im-caixa"><input type="checkbox" checked={x.criar_arte} onChange={(e) => p({ criar_arte: e.target.checked })} /><span>Com cliente e sem arte: criar a arte em Solicitações (a impressão anda sozinha quando a arte terminar)</span></label>}
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : x.id ? 'Salvar' : 'Criar impressão'}</button></p>
      </form>
    </Janela>);
}

// O bloco do Nestor: os impressos sem dono com a proposta de cada um e as regras (criar e tirar, só dono).
function Nestor({ d, aoGravar }: { d: I.Dados; aoGravar: () => void }) {
  const dono = Boolean(d.gestao), ag = d.aguardando || [], regras = d.regras || [], ligadas = d.regras_ligadas !== false;
  const [nova, setNova] = useState(false), [r, setR] = useState<I.NovaRegra>(I.REGRA_INICIAL), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const guardar = async (e: FormEvent) => { e.preventDefault(); const recusa = I.recusaDaRegra(r); if (recusa) { setErro(recusa); return; } setErro(''); setIndo(true); try { await gravar(I.CORPO.regra(r)); avisar(I.AVISO.regra); setNova(false); setR(I.REGRA_INICIAL); aoGravar(); } catch (v) { setErro(mensagemDe(v)); } finally { setIndo(false); } };
  const tirar = async (regra: I.Regra) => { if ((await perguntar({ titulo: `Tirar a regra “${regra.nome}”?`, texto: 'O Nestor deixa de usá-la.', confirmar: 'Tirar', perigo: true })) === null) return; try { await gravar(I.CORPO.tirarRegra(regra.id)); avisar(I.AVISO.regraTirada); aoGravar(); } catch (v) { avisar(mensagemDe(v), { tipo: 'erro', ms: 7000 }); } };
  return (
    <section className="v3-folha v3-cq-bloco v3-im-nestor" aria-label="Impressos do Nestor">
      <header><h2>Nestor · impressos sem dono</h2><small>{ag.length} aguardando</small></header>
      {!ag.length ? <p className="v3-cq-estado">Nenhum impresso esperando o Nestor.</p> : ag.slice(0, 5).map((a) => <button key={a.conteudo_id} type="button" className="v3-cq-item" title="Abrir a peça na esteira" onClick={() => abrirPeca(`vybe:${a.conteudo_id}`)}><span><b>{a.titulo}</b> · {[a.cliente, I.propostaTxt(a.proposta)].filter(Boolean).join(' · ')}</span></button>)}
      {ag.length > 5 && <p className="v3-im-nota">e mais {ag.length - 5}</p>}
      <header><h2>Regras de Impressos</h2><small>quem faz, prazo e gráfica</small></header>
      {!ligadas ? <p className="v3-cq-estado">As regras do Nestor ainda não estão no banco (falta aplicar a migração).</p> : !regras.length ? <p className="v3-cq-estado">Nenhuma regra ainda: o Nestor só avisa que o impresso está sem dono.</p>
        : regras.map((x) => <div key={x.id} className="v3-im-regra"><span><b>{x.nome}</b><small>{I.linhaDaRegra(x)}</small></span>{dono && <button type="button" className="v3-dm-link" aria-label={`Tirar a regra ${x.nome}`} onClick={() => void tirar(x)}>Tirar</button>}</div>)}
      {dono && ligadas && (!nova ? <button type="button" className="v3-dm-link" onClick={() => { setErro(''); setNova(true); }}>Nova regra</button> : (
        <form className="v3-im-mini" onSubmit={(e) => void guardar(e)}>
          <label><b>Nome</b><input maxLength={120} placeholder="Impresso de arte simples" value={r.nome} onChange={(e) => setR({ ...r, nome: e.target.value })} /></label>
          <label><b>Quando o título, o material ou o briefing tem</b><input maxLength={600} placeholder="adesivo, tag, cartão (vazio: regra padrão)" value={r.palavras} onChange={(e) => setR({ ...r, palavras: e.target.value })} /></label>
          <label><b>Quem faz a arte</b><select value={r.responsavel} onChange={(e) => setR({ ...r, responsavel: e.target.value })}><option value="">—</option>{(d.pessoas || []).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
          <div><label><b>Prazo da arte (dias)</b><input inputMode="numeric" value={r.prazo_dias} onChange={(e) => setR({ ...r, prazo_dias: e.target.value })} /></label><label><b>Ordem</b><input inputMode="numeric" value={r.ordem} onChange={(e) => setR({ ...r, ordem: e.target.value })} /></label></div>
          <label><b>Gráfica</b><select value={r.fornecedor_id} onChange={(e) => setR({ ...r, fornecedor_id: e.target.value })}><option value="">—</option>{(d.fornecedores || []).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
          {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
          <p><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Guardando…' : 'Guardar regra'}</button><button type="button" className="v3-botao" onClick={() => setNova(false)}>Cancelar</button></p>
        </form>))}
    </section>);
}
