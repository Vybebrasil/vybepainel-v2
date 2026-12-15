// CONTRATOS (rota `contratos`; inventário v3/inventario/carteira.md §7): o valor, o início e a renovação de cada cliente
// ativo, com a régua dos próximos doze meses; quem venceu ou renova em 30 dias vem primeiro. Ao lado, o cartão do
// Vorcaro e os ativos em doze meses. As contas estão em regras/contratos.ts (sobre vybe-carteira-saude.js).
// Só os donos veem valores e registram contrato; o servidor confere de novo.
import { motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { cascata, chega, mola } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import { pontosDaLinha } from '../../regras/carteiraSaude.ts';
import * as K from '../../regras/contratos.ts';
import { abrirFicha } from '../clientes/fichaAberta';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import './carteira.css';

const ROTA = '/api/painel?area=carteira';
function Grafico({ valores, largura, altura, rotulo }: { valores: number[]; largura: number; altura: number; rotulo: string }) {
  const p = pontosDaLinha(valores, largura, altura);
  return p.pontos ? <svg className="v3-ca-linha" viewBox={`-4 -4 ${largura + 8} ${altura + 8}`} width={largura} height={altura} role="img" aria-label={rotulo} preserveAspectRatio="none"><polyline points={p.pontos} />{p.ultimo && <circle cx={p.ultimo[0]} cy={p.ultimo[1]} r={3} />}</svg> : null;
}

export default function Contratos() {
  const hoje = useHoje(), lida = useConsulta<K.DaCarteira>(ROTA, { validade: 2 * 60_000 }), d = lida.dados;
  const [f, setF] = useState<K.Filtro>(K.FILTRO_INICIAL), [abertas, setAbertas] = useState<Set<string>>(new Set()), [vista, setVista] = useState<'lista' | 'meses'>('lista'), [serie, setSerie] = useState<K.Serie>('ativos'), [ajuda, setAjuda] = useState(false), [form, setForm] = useState<{ id: string; campo?: string } | null>(null), [registrar, setRegistrar] = useState(false);
  const [per, setPer] = useState({ tipo: 'mensal', mes: '' }), mesDoPeriodo = per.mes || hoje.slice(0, 7), foraDeAgora = per.tipo === 'anual' || mesDoPeriodo !== hoje.slice(0, 7);
  const Q = useMemo(() => K.quadro(d, hoje, per.tipo, mesDoPeriodo), [d, hoje, per.tipo, mesDoPeriodo]), meses = useMemo(() => K.mesAMes(d, hoje), [d, hoje]);
  const dinheiro = Boolean(d?.pode?.ver_dinheiro), ligado = d?.contratos?.disponivel !== false, pode = Boolean(d?.pode?.contratos && ligado && dinheiro);
  if (!d || !Q) return (<section className="v3-fo v3-ca v3-ct" aria-label="Contratos"><header className="v3-hoje-topo"><div><h1>Contratos</h1><small>{K.frase(null, true)}</small></div></header>
    <div className="v3-folha v3-fo-estado">{!d && !lida.erro ? <p className="v3-cq-estado" role="status">Lendo a carteira…</p> : <div className="v3-falha" role="alert">{lida.erro?.message || 'A base de clientes não carregou.'}<button type="button" className="v3-botao" onClick={lida.recarregar}>Tentar de novo</button></div>}</div></section>);

  const linhas = K.lista(Q, f), cont = K.contagens(Q), nomes = K.nomeDoRecorte(Q), L = K.laranja(Q, dinheiro), R = K.resumoDaSerie(meses, serie), novosNoMes = Q.novos?.length || 0;
  const abrirLinha = (id: string) => { setVista('lista'); setF((x) => ({ ...x, recorte: 'todos', busca: '' })); setAbertas((s) => new Set(s).add(id)); };
  const daJanela = form ? Q.linhas.find((l) => String(l.id) === form.id) : null;
  return (
    <motion.section className="v3-fo v3-ca v3-ct" variants={cascata()} initial="fora" animate="dentro" aria-label="Contratos">
      <motion.header className="v3-hoje-topo" variants={chega}><div><h1>Contratos</h1><small>{K.frase(Q, dinheiro)}{foraDeAgora && Q.periodo?.rotulo ? ` · ${Q.periodo.rotulo}` : ''}</small></div>
        <div className="v3-hoje-topo-lado"><span className="v3-fo-fichas v3-ca-per" role="radiogroup" aria-label="Período">{[['mensal', 'Mês'], ['anual', 'Ano']].map(([id, nome]) => <button key={id} type="button" role="radio" className="v3-ficha" aria-checked={per.tipo === id} onClick={() => setPer({ ...per, tipo: id })}>{nome}</button>)}</span>
          <input type="month" className="v3-fo-busca v3-ch-mes" aria-label={per.tipo === 'anual' ? 'Ano (pelo mês)' : 'Mês'} max={hoje.slice(0, 7)} value={mesDoPeriodo} onChange={(e) => { if (/^\d{4}-\d{2}$/.test(e.target.value) && e.target.value <= hoje.slice(0, 7)) setPer({ ...per, mes: e.target.value }); }} />
          <div className="v3-seg v3-im-seg" role="radiogroup" aria-label="Visão">{(['lista', 'meses'] as const).map((id) => <button key={id} type="button" role="radio" aria-checked={vista === id} aria-pressed={vista === id} onClick={() => setVista(id)}>{vista === id && <motion.span layoutId="ct-vista" className="v3-seg-marca" transition={mola.deslizar} />}<span>{id === 'lista' ? 'Clientes' : 'Mês a mês'}</span></button>)}</div>
          <input type="search" className="v3-fo-busca" placeholder="Buscar cliente" aria-label="Buscar contrato por cliente" maxLength={60} value={f.busca} onChange={(e) => { setVista('lista'); setF((x) => ({ ...x, busca: e.target.value })); }} />
          <button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda((v) => !v)}>Como funciona</button>
          {pode && Q.linhas.length > 0 && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setRegistrar(true)}>Registrar contrato</button>}</div></motion.header>

      <motion.div className="v3-ca-main v3-ct-main" variants={chega}>
        {!ligado && <div className="v3-folha v3-ca-ajuda" role="status"><b>Os contratos ainda não foram ligados.</b><p>Quando estiverem ligados, o valor, o início e a renovação de cada cliente aparecem aqui. Nada se perde até lá.{d.contratos?.migracao ? ` Falta aplicar a migração ${d.contratos.migracao} no banco.` : ''}</p></div>}
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como os contratos funcionam</b>{K.AJUDA.map((t) => <p key={t}>{t}</p>)}</div>}
        {vista === 'lista' ? (<section className="v3-folha v3-ca-folha" aria-label="Clientes ativos">
          <div className="v3-fl-cab"><h2>{K.titulo(linhas.length, f)}</h2><div className="v3-fo-fichas"><span role="radiogroup" aria-label="Recorte" className="v3-fo-fichas">{(['todos', 'em30', 'sem'] as K.Recorte[]).map((r) => <button key={r} type="button" role="radio" className="v3-ficha" aria-checked={f.recorte === r} onClick={() => setF((x) => ({ ...x, recorte: r }))}>{nomes[r]} <b className="v3-num" data-tom={r === 'em30' && cont[r] ? 'perigo' : undefined}>{cont[r]}</b></button>)}</span>
            <select className="v3-fo-sel" aria-label="Ordem" value={f.ordem} onChange={(e) => setF((x) => ({ ...x, ordem: e.target.value as K.Ordem }))}><option value="renovacao">Renovação mais próxima</option>{dinheiro && <option value="valor">Maior valor primeiro</option>}<option value="nome">Nome A–Z</option></select></div></div>
          {!linhas.length ? <div className="v3-vazio"><b>{Q.linhas.length ? 'Nenhum cliente neste filtro.' : 'Nenhum cliente ativo no cadastro.'}</b>{Q.linhas.length ? <button type="button" className="v3-botao" onClick={() => setF(K.FILTRO_INICIAL)}>Ver todos</button> : <span>Quem entra no cadastro como ativo aparece aqui.</span>}</div> : (
            <div className="v3-ca-lista" role="table" aria-label="Contratos" data-dinheiro={dinheiro || undefined}><div className="v3-ct-lin v3-ca-cab" aria-hidden="true"><span /><span>Cliente</span>{dinheiro && <span>Por mês</span>}<span>Desde</span><span>{K.cabecaDaRegua(hoje)}</span><span>Renova</span></div>
              {linhas.map((l, k) => { const g = K.grupoDe(l), antes = k ? K.grupoDe(linhas[k - 1]) : '', rn = K.renova(l, pode), aberta = abertas.has(String(l.id)); return (
                <div key={l.id} className="v3-ca-bloco" data-aberta={aberta || undefined}>
                  <div className="v3-ct-lin" role="row" aria-expanded={aberta} onClick={() => setAbertas((s) => { const n = new Set(s); if (!n.delete(String(l.id))) n.add(String(l.id)); return n; })}>
                    <small data-tom={g === 'agora' ? 'perigo' : 'cinza'}>{f.ordem === 'renovacao' && g !== antes ? K.NOME_DO_GRUPO[g] : ''}</small><span className="v3-ca-cli"><Logo nome={l.nome} className="v3-cl-foto" /><b>{l.nome}</b></span>
                    {dinheiro && (l.valor == null ? <span data-tom="cinza">sem valor</span> : <b className="v3-num">{K.reais(l.valor)}</b>)}<span data-tom={l.entrada ? undefined : 'cinza'}>{K.desde(l)}</span>
                    <span className="v3-ct-regua" aria-hidden="true">{K.regua(l, hoje).map((q, n) => <i key={n} data-tom={q?.tom}>{q?.letra || ''}</i>)}</span><span data-tom={rn.tom || undefined}>{rn.texto}</span>
                  </div>
                  {aberta && <div className="v3-re-det">{K.detalhe(l, hoje, dinheiro).map((t) => <p key={t}>{t}</p>)}
                    <span className="v3-fo-acoes">{pode && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setForm({ id: String(l.id) })}>{l.temContrato ? 'Abrir o contrato' : 'Registrar contrato'}</button>}{pode && l.temContrato && <button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={() => setForm({ id: String(l.id), campo: 'renovacao' })}>Mudar a data</button>}
                      <button type="button" className="v3-ficha" onClick={() => { abrirFicha(l.nome, dinheiro ? 'financeiro' : 'resumo'); irPara('clientes'); }}>Abrir o cliente</button></span></div>}
                </div>); })}</div>)}
          <p className="v3-cl-pe"><b>De olho</b>{K.deOlho(Q, dinheiro).map((t) => <span key={t}>{t}</span>)}{cont.sem > 0 && <button type="button" role="switch" aria-checked={f.recorte === 'sem'} onClick={() => setF((x) => ({ ...x, recorte: x.recorte === 'sem' ? 'todos' : 'sem' }))}>{cont.sem} sem contrato</button>}</p>
        </section>) : (<section className="v3-folha v3-ca-folha v3-ct-meses" aria-label="Mês a mês">
          <div className="v3-fl-cab"><h2>{R.titulo}</h2><span role="radiogroup" aria-label="Série" className="v3-fo-fichas">{(['ativos', 'novos', 'ltv', 'ticket'] as K.Serie[]).filter((s) => s !== 'ticket' || dinheiro).map((s) => <button key={s} type="button" role="radio" className="v3-ficha" aria-checked={serie === s} onClick={() => setSerie(s)}>{K.NOME_DA_SERIE[s]}</button>)}</span></div>
          {meses.length < 2 ? <p className="v3-cq-estado">Sem data de entrada ainda.</p> : (<><p className="v3-ct-ult"><b className="v3-num">{R.ultimo}</b>{R.apoio && <small>{R.apoio}</small>}</p>
            <Grafico valores={K.valoresDa(meses, serie)} largura={720} altura={200} rotulo={`${K.NOME_DA_SERIE[serie]} mês a mês: ${meses.map((m, k) => `${m.rotulo} ${K.valoresDa(meses, serie)[k]}`).join(', ')}`} />
            <p className="v3-ca-meses">{meses.map((m, k) => <span key={m.mes} data-agora={m.agora || undefined}><b className="v3-num">{serie === 'ticket' ? K.reais(K.valoresDa(meses, serie)[k]) : String(K.valoresDa(meses, serie)[k]).replace('.', ',')}</b>{m.rotulo}</span>)}</p></>)}
        </section>)}
      </motion.div>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        {L.caso === 'emDia' || L.caso === 'vazio' ? <section className="v3-folha v3-cq-bloco"><header><h2>{L.titulo}</h2></header><p className="v3-cq-estado">{L.apoio}</p></section> : (
          <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>Vorcaro · {L.rotulo}</small><div className="v3-guia-frase"><b className="v3-guia-num v3-num">{L.numero}</b><b>{L.titulo}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
            <span className="v3-fl-botoes">{L.abrir && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrirLinha(L.abrir!)}>Abrir {Q.linhas.find((l) => String(l.id) === L.abrir)?.nome}</button>}{L.ver && <button type="button" className="v3-botao" data-tipo={L.abrir ? undefined : 'claro'} onClick={() => { setVista('lista'); setF((x) => ({ ...x, recorte: L.recorte!, busca: '' })); }}>{L.ver}</button>}</span></div></div>)}
        <section className="v3-folha v3-cq-bloco" aria-label="Clientes ativos"><header><h2>Clientes ativos</h2><small>{meses.length} meses</small></header>
          <button type="button" className="v3-cq-item v3-ct-ativos" title="Abrir o mês a mês" onClick={() => { setSerie('ativos'); setVista('meses'); }}><span><b className="v3-num">{Q.linhas.length}</b><small>{novosNoMes} {novosNoMes === 1 ? 'novo' : 'novos'} neste mês</small></span><Grafico valores={K.valoresDa(meses, 'ativos')} largura={110} altura={30} rotulo="Ativos em doze meses" /></button></section>
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('churn')}><span><b>Churn</b></span><small>quem saiu e por quê</small></button>
          <button type="button" className="v3-cq-item" onClick={() => irPara('carteira')}><span><b>Saúde da carteira</b></span><small>a nota de cada cliente</small></button></section>
      </motion.aside>

      {registrar && <Janela titulo="Registrar contrato" sub="Escolha o cliente" largura={440} aoFechar={() => setRegistrar(false)}><div className="v3-fo-form"><label><b>Cliente</b><select data-foco="" value="" onChange={(e) => { if (e.target.value) { setRegistrar(false); setForm({ id: e.target.value }); } }}><option value="">Escolha…</option>{K.candidatos(Q).map((l) => <option key={l.id} value={String(l.id)}>{l.nome}{l.temContrato ? '' : ' · sem contrato'}</option>)}</select></label>
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => setRegistrar(false)}>Cancelar</button></p></div></Janela>}
      {daJanela && <Formulario key={String(daJanela.id)} l={daJanela} campo={form!.campo} status={d.opcoes?.contrato_status} aoFechar={() => setForm(null)} aoGravar={() => lida.recarregar()} />}
    </motion.section>
  );
}

function Formulario({ l, campo, status, aoFechar, aoGravar }: { l: K.Linha; campo?: string; status?: string[]; aoFechar: () => void; aoGravar: () => void }) {
  const [f, setF] = useState<K.Form>(() => K.formDe(l)), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), p = (v: Partial<K.Form>) => setF((x) => ({ ...x, ...v }));
  const salvar = async (e: FormEvent) => { e.preventDefault(); const r = K.recusa(f); if (r) { setErro(r); return; } setErro(''); setIndo(true);
    try { await pedir(ROTA, { method: 'POST', body: JSON.stringify(K.corpo(f)) }); avisar('Contrato salvo.'); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (
    <Janela titulo={l.nome} sub={l.temContrato ? 'contrato registrado: os campos abaixo substituem o atual' : 'sem contrato ainda'} largura={520} aoFechar={aoFechar}>
      <form className="v3-fo-form" onSubmit={salvar}>
        <div><label><b>Valor mensal (R$)</b><input data-foco={campo ? undefined : ''} inputMode="decimal" value={f.valor_mensal} onChange={(e) => p({ valor_mensal: e.target.value })} /></label><label><b>Status</b><select value={f.status} onChange={(e) => p({ status: e.target.value })}>{(status?.length ? status : Object.keys(K.NOME_DO_STATUS)).map((s) => <option key={s} value={s}>{K.NOME_DO_STATUS[s] || s}</option>)}</select></label></div>
        <div><label><b>Início</b><input type="date" value={f.inicio} onChange={(e) => p({ inicio: e.target.value })} /></label><label><b>Renovação</b><input type="date" data-foco={campo === 'renovacao' ? '' : undefined} value={f.renovacao} onChange={(e) => p({ renovacao: e.target.value })} /></label></div>
        <label><b>Observação</b><textarea rows={2} maxLength={1000} value={f.observacao} onChange={(e) => p({ observacao: e.target.value })} /></label>
        {l.valorDoCadastro && <p className="v3-cl-apoio">O valor veio do cadastro do cliente. Ao salvar, ele passa a ser o do contrato; deixar vazio grava o contrato sem valor.</p>}
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar contrato'}</button></p>
      </form>
    </Janela>);
}
