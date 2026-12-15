// PRODUTOS E PACOTES (rota `pacotes`; inventário v3/inventario/comercial-pacotes-orcamentos.md, parte A): a esteira de
// produtos com preço, custo e margem, o que pede ação e os formulários de pacote e de capacidade por cargo. As contas
// estão em regras/pacotes.ts. Custo, margem e edição só para donos; "Usar em orçamento" para quem tem o Comercial.
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { cascata, chega } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import * as P from '../../regras/pacotes.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import './comercial.css';
import * as T from '../../regras/cargaDoTime.ts';
import { usePecas } from '../../dados/pecas';
import { historicoDeCarga, type Series } from '../../regras/series.ts';
import { MiniLinha } from './MiniLinha';
import { TimeAguenta, useVeredito } from './TimeAguenta';
import { usarEmOrcamento, verFaseDoFunil } from './usar';

const COMERCIAL = '/api/painel?area=comercial';
type Form = { tipo: 'pacote'; p?: P.Pacote } | { tipo: 'capacidade' };

export default function Pacotes() {
  const hoje = useHoje(), lida = useConsulta<P.Dados>(`${COMERCIAL}&aba=pacotes`, { validade: 60_000 }), d = lida.dados;
  const funil = useConsulta<{ oportunidades?: { etapa: string; pacote_id?: string | null }[] }>(`${COMERCIAL}&aba=funil&mes=${hoje.slice(0, 7)}&periodo=mensal`, { validade: 60_000 });
  const [ficha, setFicha] = useState('ativos'), [busca, setBusca] = useState(''), [aberta, setAberta] = useState(''), [form, setForm] = useState<Form | null>(null), [ajuda, setAjuda] = useState(false), [todos, setTodos] = useState(false);
  const todasPecas = usePecas(), ref = d?.pacotes ? P.pacoteDeReferencia(d) : null, carga = useVeredito(d?.capacidade, ref?.carga), apertado = carga ? T.maisApertado(carga) : null;
  if (!d || !d.pacotes) return (<section className="v3-fo v3-ca v3-fu v3-pk" aria-label="Produtos e pacotes"><header className="v3-hoje-topo"><div><h1>Produtos e pacotes</h1><small>a esteira de produtos da Vybe</small></div></header>
    <div className="v3-folha v3-fo-estado">{!d && !lida.erro ? <p className="v3-cq-estado" role="status">Lendo os pacotes…</p> : <div className="v3-falha" role="alert">{lida.erro?.message || 'Os pacotes não vieram inteiros do servidor.'}<button type="button" className="v3-botao" onClick={lida.recarregar}>Tentar de novo</button></div>}</div></section>);

  const dono = P.dono(d), custo = P.comCusto(d), fichaAtual = P.fichaValida(d, ficha), lista = P.filtrar(d, fichaAtual, busca), V = P.vendidosPorPacote(funil.dados?.oportunidades), L = P.laranja(d), pede = P.pedeAcao(d), N = P.numeros(d);
  const de = (id?: string) => (d.pacotes || []).find((p) => p.id === id), editar = (id?: string) => setForm({ tipo: 'pacote', p: de(id) }), mostrar = (id?: string) => { if (!id) return; setFicha('todos'); setBusca(''); setAberta(id); };
  // Pacote ativo cuja próxima venda não cabe no time: entra no "Pede ação" como carga alta.
  for (const p of T.configurada(d.capacidade) && todasPecas.pronto ? (d.pacotes || []).filter((x) => P.ativo(x) && Object.values(x.carga || {}).some((n) => n > 0)) : []) { const v = T.timeAguenta(d.capacidade, todasPecas.pecas, p.carga), c = v.cargos.filter((x) => x.acrescimo > 0 && x.rotulo !== 'Cabe').sort((a, b) => b.barra - a.barra || b.total - a.total)[0]; if (c) pede.push({ chave: `ca:${p.id}`, selo: 'Carga alta', tom: c.tom, texto: `${p.nome} · ${c.nome} ${c.total}/${c.capacidade || 'sem capacidade'}`, botao: 'Rever a carga', faz: 'capacidade' }); }
  const pedidos = todos ? pede : pede.slice(0, 3);

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-pk" variants={cascata()} initial="fora" animate="dentro" aria-label="Produtos e pacotes">
      <motion.header className="v3-hoje-topo" variants={chega}><div><h1>Produtos e pacotes</h1><small>{P.frase(d)}</small></div>
        <div className="v3-hoje-topo-lado"><input type="search" className="v3-fo-busca" placeholder="Buscar pacote" aria-label="Buscar pacote" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} />
          <button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda((v) => !v)}>Como funciona</button>
          {dono && <button type="button" className="v3-botao" aria-haspopup="dialog" onClick={() => setForm({ tipo: 'capacidade' })}>Capacidade do time</button>}
          {dono && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setForm({ tipo: 'pacote' })}>Novo pacote</button>}</div></motion.header>

      <motion.div className="v3-ca-main v3-fu-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{P.AJUDA}</p></div>}
        <div className="v3-fo-nums v3-ch-nums" data-n={N.length}>{N.map((n) => { const dentro = <><small>{n.rotulo}</small><b className="v3-num v3-pk-num">{n.valor}</b><span>{n.sub}</span>{n.barra != null && <i className="v3-fu-barra"><i style={{ width: `${n.barra}%` }} /></i>}</>; return n.id === 'campeao' && n.barra != null ? <button key={n.id} type="button" className="v3-folha v3-fo-num" title="Ver os negócios ganhos no funil" onClick={() => verFaseDoFunil('ganho')}>{dentro}</button> : <div key={n.id} className="v3-folha v3-fo-num">{dentro}</div>; })}</div>
        <section className="v3-folha v3-ca-folha v3-pk-folha" aria-label="A esteira"><div className="v3-fl-cab"><h2>A esteira <small>· {lista.length === 1 ? '1 pacote' : `${lista.length} pacotes`}</small></h2>
          <span className="v3-fo-fichas" role="radiogroup" aria-label="Filtrar a esteira">{P.fichas(d, fichaAtual).map((f) => <button key={f.id} type="button" role="radio" className="v3-ficha" aria-checked={fichaAtual === f.id} onClick={() => { setFicha(f.id); setAberta(''); }}>{f.nome} <b className="v3-num">{f.n}</b></button>)}</span></div>
          {!lista.length ? <p className="v3-cq-estado">{P.vazio(d, busca)}</p> : <div className="v3-ca-lista" role="table" aria-label="Pacotes" data-custo={custo || undefined}>
            <div className="v3-pk-lin v3-pk-cab" role="row" aria-hidden="true"><span>Pacote</span><span>Tipo</span><span>Preço</span>{custo && <><span>Custo</span><span>Margem</span></>}<span>Vendidos</span></div>
            {lista.map((p) => { const x = P.linha(d, p, V), ab = aberta === p.id, det = ab ? P.detalhe(d, p) : null; return (<div key={p.id} className="v3-ca-bloco" data-aberta={ab || undefined} data-inativo={x.inativo || undefined}>
              <div className="v3-pk-lin" role="row" aria-expanded={ab} tabIndex={0} onClick={() => setAberta(ab ? '' : p.id)} onKeyDown={(e) => { if (e.key === 'Enter') setAberta(ab ? '' : p.id); }}><span><b>{x.nome}</b>{x.entregas && <small> · {x.entregas}</small>}</span><span>{x.tipo}</span><span className="v3-num" data-tom={x.semPreco ? 'perigo' : undefined}>{x.preco}</span>
                {custo && <><span className="v3-num">{x.custo}</span><span className="v3-pk-margem">{x.margem ? <><i data-tom={x.margem.tom}><i style={{ width: `${x.margem.barra}%` }} /></i><em className="v3-num" data-tom={x.margem.tom}>{x.margem.pct}%</em></> : '—'}</span></>}<span className="v3-num">{x.vendidos}</span></div>
              {det && <div className="v3-fu-det">{det.linhas.map((t) => <p key={t}>{t}</p>)}{(det.usar || det.editar) && <span className="v3-fo-acoes">{det.usar && <button type="button" className="v3-ficha" onClick={() => usarEmOrcamento(p.id)}>Usar em orçamento</button>}{det.editar && <button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={() => editar(p.id)}>Editar pacote</button>}</span>}</div>}</div>); })}</div>}
          <p className="v3-pk-olho"><b>De olho</b>{P.deOlho(d).map((t) => <span key={t}>{t}</span>)}</p></section>
      </motion.div>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        <div className="v3-borda-luz v3-acao" role="status" aria-label="O que pede ação agora"><div className="v3-borda-luz-dentro v3-guia"><small>VYBES · {L.assunto}</small><div className="v3-guia-frase">{L.numero && <b className="v3-guia-num v3-num">{L.numero}</b>}<b>{L.titulo}</b></div>{L.apoio && <p className="v3-fl-apoio">{L.apoio}</p>}
          <span className="v3-fl-botoes">{L.caso === 'semPreco' && dono && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => editar(L.alvo)}>Definir preço</button>}
            {L.caso === 'margem' && <>{dono && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => editar(L.alvo)}>Rever o preço</button>}<button type="button" className="v3-botao" onClick={() => mostrar(L.alvo)}>Ver o custo</button></>}
            {L.caso === 'campeao' && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => verFaseDoFunil('ganho')}>{L.numero === '1' ? 'Ver o negócio' : 'Ver os negócios'}</button>}
            {L.caso === 'vazio' && dono && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setForm({ tipo: 'pacote' })}>Cadastrar o primeiro pacote</button>}</span></div></div>
        <section className="v3-folha v3-cq-bloco" aria-label="Pede ação"><header><h2>Pede ação</h2><small>{pede.length || 'nada agora'}</small></header>
          {pedidos.map((x) => <div key={x.chave} className="v3-pk-pede"><em data-tom={x.tom}>{x.selo}</em><span>{x.texto}</span>{(dono) && <button type="button" className="v3-dm-link" aria-haspopup="dialog" onClick={() => (x.faz === 'capacidade' ? setForm({ tipo: 'capacidade' }) : editar(x.id))}>{x.botao}</button>}</div>)}
          {pede.length > 3 && !todos && <button type="button" className="v3-dm-link" onClick={() => setTodos(true)}>+ {pede.length - 3} · mostrar</button>}</section>
        {apertado ? <section className="v3-folha v3-cq-bloco" aria-label="Carga do time"><header><h2>Carga · {apertado.nome}</h2><small>{carga?.semCarga ? 'a carga atual ainda não carregou' : 'por mês'}</small></header>
          <button type="button" className="v3-cq-item" disabled={!dono} aria-haspopup="dialog" onClick={() => setForm({ tipo: 'capacidade' })}><span><b>{apertado.atual} de {apertado.capacidade}</b>{ref && apertado.acrescimo > 0 ? ` · mais 1 ${ref.nome}` : ''}</span><small data-tom={apertado.tom}>{T.passa(apertado)}</small></button></section>
          : dono && (d.pacotes || []).some(P.ativo) && <section className="v3-folha v3-cq-bloco" aria-label="Carga do time"><header><h2>Carga do time</h2><small>sem capacidade configurada</small></header><button type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => setForm({ tipo: 'capacidade' })}><span><b>Configurar a capacidade</b></span></button></section>}
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('orcamentos')}><span><b>Orçamentos</b></span><small>propostas a partir dos pacotes</small></button>
          <button type="button" className="v3-cq-item" onClick={() => irPara('funil')}><span><b>CRM e funil</b></span></button>
          {(d.pacotes || []).some((p) => !P.ativo(p)) && <button type="button" className="v3-cq-item" onClick={() => { setFicha('inativos'); setAberta(''); }}><span><b>Pacotes desativados</b></span><small className="v3-num">{(d.pacotes || []).filter((p) => !P.ativo(p)).length}</small></button>}</section>
      </motion.aside>

      {form?.tipo === 'pacote' && <JanelaPacote d={d} p={form.p} aoFechar={() => setForm(null)} aoGravar={lida.recarregar} />}
      {form?.tipo === 'capacidade' && <JanelaCapacidade d={d} cargo={apertado ? { id: apertado.cargo, nome: apertado.nome, capacidade: apertado.capacidade } : null} aoFechar={() => setForm(null)} aoGravar={lida.recarregar} />}
    </motion.section>
  );
}

function useSalvar(aoGravar: () => void, aoFechar: () => void) {
  const [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const salvar = async (recusa: string, corpo: () => Record<string, unknown>) => { if (recusa) { setErro(recusa); return; } setErro(''); setIndo(true); try { await pedir(COMERCIAL, { method: 'POST', body: JSON.stringify(corpo()) }); avisar('Salvo.'); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return { erro, indo, salvar };
}
function JanelaPacote({ d, p, aoFechar, aoGravar }: { d: P.Dados; p?: P.Pacote; aoFechar: () => void; aoGravar: () => void }) {
  const [f, setF] = useState<P.Form>(() => P.formInicial(d, p)), s = useSalvar(aoGravar, aoFechar), pv = P.previa(f);
  const campo = (k: 'preco' | 'horas' | 'custo_hora' | 'captacoes' | 'custo_captacao', rotulo: string) => <label><b>{rotulo}</b><input inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>;
  return (<Janela titulo={p ? 'Editar pacote' : 'Novo pacote'} sub={p ? p.nome : 'Nasce ativo; sem preço fica como rascunho'} largura={620} aoFechar={aoFechar}><form className="v3-fo-form" onSubmit={(e: FormEvent) => { e.preventDefault(); void s.salvar(P.recusa(d, f), () => P.corpo(d, f, p)); }}>
    <label><b>Nome</b><input data-foco="" maxLength={120} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></label>
    <div className="v3-fu-par"><label><b>Tipo</b><select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}><option value="recorrente">Recorrente (mensal)</option><option value="avulso">Avulso</option></select></label>{campo('preco', 'Preço (R$)')}</div>
    <label><b>Entregas incluídas (uma por linha)</b><textarea rows={4} maxLength={8000} value={f.entregas} onChange={(e) => setF({ ...f, entregas: e.target.value })} /></label>
    <div className="v3-fu-par">{campo('horas', f.tipo === 'recorrente' ? 'Horas por mês' : 'Horas')}{campo('custo_hora', 'Custo/hora (R$)')}</div><div className="v3-fu-par">{campo('captacoes', 'Captações')}{campo('custo_captacao', 'Custo por captação (R$)')}</div>
    <p className="v3-pk-previa" data-critica={pv.critica || undefined}><span>{pv.texto}</span>{pv.critica && <em>Zona crítica</em>}</p>
    <fieldset className="v3-pk-carga"><legend>Carga no time (demandas por mês)</legend>{P.cargosDe(d).map((c) => <label key={c.id}><b>{c.nome}</b><input inputMode="numeric" value={f.carga[c.id] || ''} onChange={(e) => setF({ ...f, carga: { ...f.carga, [c.id]: e.target.value } })} /></label>)}</fieldset>
    {p && <label><b>Situação</b><select value={f.ativo ? '1' : '0'} onChange={(e) => setF({ ...f, ativo: e.target.value === '1' })}><option value="1">Ativo</option><option value="0">Inativo</option></select></label>}
    {s.erro && <p className="v3-aj-erro" role="alert">{s.erro}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={s.indo}>{s.indo ? 'Salvando…' : 'Salvar'}</button></p></form></Janela>);
}
function JanelaCapacidade({ d, cargo, aoFechar, aoGravar }: { d: P.Dados; cargo: { id: string; nome: string; capacidade: number } | null; aoFechar: () => void; aoGravar: () => void }) {
  const [f, setF] = useState(() => P.capacidadeInicial(d)), s = useSalvar(aoGravar, aoFechar), series = useConsulta<Series>('/api/painel?area=series&para=comercial', { validade: 5 * 60_000 }).dados, hist = cargo ? historicoDeCarga(series, cargo.id, cargo.capacidade) : null;
  return (<Janela titulo="Capacidade do time" sub="A carga de agora e quanto cada cargo dá conta por mês" largura={560} aoFechar={aoFechar}><TimeAguenta cap={d.capacidade} titulo="A carga de agora" />{cargo && <div className="v3-ta v3-pk-hist"><header><b>Carga · {cargo.nome}</b></header>{hist ? <><MiniLinha valores={hist.valores} teto={hist.capacidade} altura={56} descricao={`Carga de ${cargo.nome}: ${hist.legenda}`} /><p>{hist.legenda}</p></> : <p>sem histórico ainda</p>}</div>}<form className="v3-fo-form" onSubmit={(e: FormEvent) => { e.preventDefault(); void s.salvar(P.recusaDaCapacidade(d, f), () => P.corpoDaCapacidade(d, f)); }}>
    <p className="v3-cl-apoio">{P.TEXTO_CAPACIDADE}</p>
    <fieldset className="v3-pk-carga">{P.cargosDe(d).map((c, k) => <label key={c.id}><b>{c.nome}</b><input data-foco={k === 0 ? '' : undefined} inputMode="numeric" value={f[c.id] || ''} onChange={(e) => setF({ ...f, [c.id]: e.target.value })} /></label>)}</fieldset>
    {s.erro && <p className="v3-aj-erro" role="alert">{s.erro}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={s.indo}>{s.indo ? 'Salvando…' : 'Salvar'}</button></p></form></Janela>);
}
