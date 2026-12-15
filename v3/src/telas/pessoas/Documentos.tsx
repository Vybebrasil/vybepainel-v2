// RECURSOS HUMANOS › DOCUMENTOS (rota `documentos`; inventário v3/inventario/rh-recrutamento-documentos.md, parte B):
// contratos e documentos de cada pessoa do time, com a validade. Só donos e quem administra. Os textos e as contas
// estão em regras/rhDocumentos.ts.
import { motion } from 'motion/react';
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import * as D from '../../regras/rhDocumentos.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import '../gestao/gestao.css';
import './pessoas.css';

const ROTA = '/api/painel?area=setor_pessoas';

function Formulario({ d, doc, focoNaRenovacao, aoSalvar, aoFechar }: { d: D.Resposta; doc?: D.Documento; focoNaRenovacao?: boolean; aoSalvar: () => void; aoFechar: () => void }) {
  const [ini] = useState(() => (doc ? D.formDe(doc) : D.novo(d))), [f, setF] = useState(ini), [indo, setIndo] = useState(false), [erro, setErro] = useState(''), [tentou, setTentou] = useState(false), p = D.problema(f, d), notas = D.avisos(f, doc, d.hoje || '');
  const enviar = async (e: React.FormEvent) => { e.preventDefault(); setTentou(true); if (p || indo) return; setIndo(true); setErro(''); try { await pedir(ROTA, { method: 'POST', body: JSON.stringify(D.corpo(f)) }); aoSalvar(); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível salvar.'); setIndo(false); } };
  const fechar = async () => { if (!D.mexeu(f, ini) || (await perguntar(D.PERGUNTA_DE_DESCARTAR)) != null) aoFechar(); };
  return (<form className="v3-fo-form" onSubmit={enviar}>
    <div><label><b>Colaborador</b><select autoFocus={!focoNaRenovacao} value={f.pessoa_id} onChange={(e) => setF({ ...f, pessoa_id: e.target.value })}><option value="">Escolha</option>{D.opcoesDePessoa(d, doc).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label><label><b>Tipo</b><select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{Object.entries(d.tipos || {}).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label></div>
    <div><label><b>Título</b><input type="text" maxLength={200} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></label><label><b>Status</b><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as D.Form['status'] })}><option value="ativo">Ativo</option><option value="encerrado">Encerrado</option></select></label></div>
    <div><label><b>Início</b><input type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></label><label><b>Renovação</b><input type="date" autoFocus={focoNaRenovacao} value={f.renovacao} onChange={(e) => setF({ ...f, renovacao: e.target.value })} /></label></div>
    <label><b>Link do arquivo <small>(https://)</small></b><input type="text" inputMode="url" maxLength={1000} placeholder="https://drive.google.com/…" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} /></label>
    <label><b>Observação</b><textarea rows={2} maxLength={2000} value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></label>
    {notas.map((t) => <p key={t} className="v3-cl-apoio" role="status">{t}</p>)}{((tentou && p) || erro) && <p className="v3-aj-erro" role="alert">{(tentou && p) || erro}</p>}
    <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => void fechar()}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar documento'}</button></p></form>);
}

export default function Documentos() {
  const lida = useConsulta<D.Resposta>(`${ROTA}&aba=documentos`, { validade: 60_000 }), d = lida.dados;
  const [filtro, setFiltro] = useState('todos'), [tipo, setTipo] = useState(''), [busca, setBusca] = useState(''), [aberta, setAberta] = useState(''), [form, setForm] = useState<{ doc?: D.Documento; renovar?: boolean } | null>(null), [ajuda, setAjuda] = useState(false);
  const topo = (<motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Documentos</h1><p>{d ? D.subtitulo(d) : 'Recursos Humanos · contratos e documentos do time'}</p></div><div className="v3-hoje-topo-lado">
    {d && (d.documentos || []).length > 0 && !form && <input type="search" className="v3-fo-busca" placeholder="Buscar pessoa ou documento" aria-label="Buscar pessoa ou documento" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} />}<button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}>Como funciona</button>{d && !form && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setForm({})}>+ Novo documento</button>}</div></motion.header>);
  const casca = (dentro: React.ReactNode) => (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-pp v3-rh v3-dc" variants={cascata()} initial="fora" animate="dentro" aria-label="Recursos Humanos: Documentos">{topo}<motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>{ajuda && d && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b>{D.ajuda(d).map((t) => <p key={t}>{t}</p>)}</div>}{dentro}</motion.div></motion.section>);
  if (!d) return casca(<p className="v3-cq-estado">{lida.erro ? <>{mensagemDe(lida.erro) || 'Não deu para abrir agora.'} <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></> : 'Carregando Documentos…'}</p>);

  const N = D.numeros(d), Cn = D.contagens(d, tipo, busca), G = D.grupos(d, filtro, tipo, busca), PR = D.paraRenovar(d), T = D.tipos(d), abrir = (id: string, renovar = false) => { const doc = (d.documentos || []).find((x) => x.id === id); if (doc) setForm({ doc, renovar }); };
  return casca(<>
    {d.provisionado === false && <p className="v3-cq-estado" role="status">{D.NAO_LIGADO}</p>}
    <div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 3 }}>{N.map((n) => <div key={n.rotulo} className="v3-fo-num" data-tom={n.tom || undefined}><small>{n.rotulo}</small><b className="v3-num">{n.valor}</b><span>{n.sub}</span></div>)}</div>
    <div className="v3-ge-agencia"><div className="v3-pf-meio">
      <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label={form ? (form.doc ? 'Editar documento' : 'Novo documento') : 'Por colaborador'}><header><h2>{form ? (form.doc ? 'Editar documento' : 'Novo documento') : `Por colaborador${tipo ? ` · ${T.find((x) => x.id === tipo)?.nome || tipo}` : ''}`}</h2>
          {!form && <span className="v3-seg" role="radiogroup" aria-label="Quais documentos">{D.FILTROS.map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={filtro === id} aria-selected={filtro === id} onClick={() => { setFiltro(id); setAberta(''); }}>{filtro === id && <span className="v3-seg-marca" />}<span>{nome} {Cn[id]}</span></button>)}</span>}</header>
        {form ? <Formulario key={form.doc?.id || 'novo'} d={d} doc={form.doc} focoNaRenovacao={form.renovar} aoFechar={() => setForm(null)} aoSalvar={() => { setForm(null); lida.recarregar(); avisar('Documento salvo.', { ms: 5000 }); }} />
        : !G.length ? <p className="v3-cq-estado">{D.vazio(d)}{!(d.documentos || []).length && <> <button type="button" className="v3-dm-link" onClick={() => setForm({})}>Novo documento</button></>}</p>
        : <div className="v3-rc-vagas" role="list">{G.map((g) => { const ab = aberta === g.id; return (<div key={g.id} role="listitem">
            <button type="button" className="v3-rc-lin" aria-expanded={ab} aria-label={`${ab ? 'Fechar' : 'Abrir'} os documentos de ${g.nome}`} onClick={() => setAberta(ab ? '' : g.id)}><span><b>{g.nome}{g.saiu && <small> · saiu da equipe</small>}</b><small>{g.titulos}</small></span><span><em className="v3-ta-selo" data-tom={g.tom || undefined}>{g.selo}</em></span></button>
            {ab && <div className="v3-dc-aberta">{g.docs.map((x) => <div key={x.id}><p><b>{x.titulo}</b><em className="v3-ta-selo" data-tom={x.tom || undefined}>{x.selo}</em></p><small>{x.sub}</small>{x.observacao && <small>{x.observacao}</small>}<span>{x.link ? <a className="v3-dm-link" href={x.link} target="_blank" rel="noopener noreferrer">Abrir o arquivo ↗</a> : <small>sem link</small>}<button type="button" className="v3-dm-link" onClick={() => abrir(x.id)}>Editar</button></span></div>)}</div>}</div>); })}</div>}
      </section></div>
      <aside className="v3-ge-consulta" aria-label="Consulta">
        <section className="v3-folha v3-cq-bloco" aria-label="O aviso"><header><h2>O aviso</h2></header><p className="v3-cl-apoio">{D.oAviso(d)}</p></section>
        {PR.total > 0 && <section className="v3-folha v3-cq-bloco" aria-label="Para renovar"><header><h2>Para renovar</h2><small>{PR.total === 1 ? '1 documento' : `${PR.total} documentos`}</small></header>{PR.linhas.map((x) => <button key={x.id} type="button" className="v3-cq-item" onClick={() => abrir(x.id, true)}><span><b>{x.texto}</b><small data-tom={x.tom}>{x.sub}</small></span><small>Renovar</small></button>)}
          {PR.mais > 0 && <button type="button" className="v3-dm-link" onClick={() => { setTipo(''); setBusca(''); setForm(null); setFiltro(PR.temVencido ? 'vencidos' : 'renovar'); }}>e mais {PR.mais} · ver na lista</button>}</section>}
        {T.length > 0 && <section className="v3-folha v3-cq-bloco" aria-label="Tipos"><header><h2>Tipos</h2></header>{T.map((x) => <button key={x.id} type="button" className="v3-cq-item" aria-pressed={tipo === x.id} onClick={() => { setTipo(tipo === x.id ? '' : x.id); setAberta(''); setForm(null); if (x.id === 'encerrado') setFiltro('todos'); }}><span><b>{x.nome}</b></span><small className="v3-num">{x.n}</small></button>)}</section>}
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('rh')}><span><b>Pedidos ao RH</b></span></button><button type="button" className="v3-cq-item" onClick={() => irPara('recrutamento')}><span><b>Recrutamento</b></span></button></section>
      </aside></div></>);
}
