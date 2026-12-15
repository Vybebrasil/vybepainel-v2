// RECURSOS HUMANOS › RECRUTAMENTO (rota `recrutamento`; inventário v3/inventario/rh-recrutamento-documentos.md, parte
// A): vagas, candidatos por etapa e o tempo até contratar. Só donos e quem administra. Os textos e as contas estão em
// regras/recrutamento.ts.
import { motion } from 'motion/react';
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import * as R from '../../regras/recrutamento.ts';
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
const gravar = (corpo: object) => pedir(ROTA, { method: 'POST', body: JSON.stringify(corpo) });
type Form = { tipo: 'vaga'; vaga?: R.Vaga } | { tipo: 'candidato'; candidato?: R.Candidato; vagaId?: string } | { tipo: 'etapas' } | null;
type Fim = { d: R.Resposta; aoSalvar: (aviso: string) => void; aoFechar: () => void };

// O miolo comum dos três formulários: envia uma vez só, mostra a recusa e pergunta antes de descartar.
function useEnvio(aoSalvar: (aviso: string) => void, aoFechar: () => void) {
  const [indo, setIndo] = useState(false), [erro, setErro] = useState(''), [tentou, setTentou] = useState(false);
  const enviar = async (e: React.FormEvent, problema: string, corpo: object, aviso: string, antes?: () => Promise<boolean>) => { e.preventDefault(); setTentou(true); if (problema || indo) return; if (antes && !(await antes())) return; setIndo(true); setErro(''); try { await gravar(corpo); aoSalvar(aviso); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível salvar.'); setIndo(false); } };
  const fechar = async (mexeu: boolean) => { if (!mexeu || (await perguntar(R.PERGUNTA_DE_DESCARTAR)) != null) aoFechar(); };
  return { indo, erro, tentou, enviar, fechar };
}
const Pe = ({ indo, botao, aoCancelar }: { indo: boolean; botao: string; aoCancelar: () => void }) => (<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoCancelar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : botao}</button></p>);

function FormDeVaga({ d, vaga, aoSalvar, aoFechar }: Fim & { vaga?: R.Vaga }) {
  const [ini] = useState(() => (vaga ? R.vagaDe(vaga) : R.vagaNova())), [f, setF] = useState(ini), E = useEnvio(aoSalvar, aoFechar), p = R.problemaDaVaga(f);
  return (<form className="v3-fo-form" onSubmit={(e) => void E.enviar(e, p, R.corpoDaVaga(f), 'Vaga salva.', async () => { const q = R.perguntaDeTirarDoAr(f, d); return !q || (await perguntar(q)) != null; })}>
    <label><b>Título</b><input type="text" maxLength={200} autoFocus value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></label>
    <div><label><b>Cargo</b><input type="text" maxLength={100} value={f.cargo} onChange={(e) => setF({ ...f, cargo: e.target.value })} /></label><label><b>Status</b><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as R.Vaga['status'] })}>{R.STATUS.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label></div>
    <label><b>Descrição</b><textarea rows={3} maxLength={2000} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></label>
    {((E.tentou && p) || E.erro) && <p className="v3-aj-erro" role="alert">{(E.tentou && p) || E.erro}</p>}<Pe indo={E.indo} botao="Salvar vaga" aoCancelar={() => void E.fechar(R.mexeu(f, ini))} /></form>);
}

function FormDeCandidato({ d, candidato, vagaId, aoSalvar, aoFechar }: Fim & { candidato?: R.Candidato; vagaId?: string }) {
  const [ini] = useState(() => (candidato ? R.candidatoDe(candidato) : R.candidatoNovo(d, vagaId || ''))), [f, setF] = useState(ini), E = useEnvio(aoSalvar, aoFechar), p = R.problemaDoCandidato(f, d), avisos = R.avisoDoCandidato(f, d), nota = R.notaDoCandidato(candidato, d.hoje || '');
  return (<form className="v3-fo-form" onSubmit={(e) => void E.enviar(e, p, R.corpoDoCandidato(f), 'Candidato salvo.')}>
    <div><label><b>Nome</b><input type="text" maxLength={200} autoFocus value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></label><label><b>Contato</b><input type="text" maxLength={200} value={f.contato} onChange={(e) => setF({ ...f, contato: e.target.value })} /></label></div>
    <div><label><b>Vaga</b><select value={f.vaga_id} onChange={(e) => setF({ ...f, vaga_id: e.target.value })}>{R.opcoesDeVaga(d).map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}</select></label><label><b>Etapa</b><select value={f.etapa} onChange={(e) => setF({ ...f, etapa: e.target.value })}>{R.opcoesDeEtapa(d, ini.etapa).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label></div>
    <label><b>Observação</b><textarea rows={3} maxLength={2000} value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></label>
    {nota && <p className="v3-cl-apoio">{nota}</p>}{avisos.map((t) => <p key={t} className="v3-cl-apoio" role="status">{t}</p>)}{((E.tentou && p) || E.erro) && <p className="v3-aj-erro" role="alert">{(E.tentou && p) || E.erro}</p>}<Pe indo={E.indo} botao="Salvar candidato" aoCancelar={() => void E.fechar(R.mexeu(f, ini))} /></form>);
}

function FormDeEtapas({ d, aoSalvar, aoFechar }: Fim) {
  const ini = (d.etapas || []).join('\n'), [texto, setTexto] = useState(ini), E = useEnvio(aoSalvar, aoFechar), l = R.lerEtapas(texto), p = R.problemaDasEtapas(l);
  return (<form className="v3-fo-form" onSubmit={(e) => void E.enviar(e, p, R.corpoDasEtapas(l), 'Etapas salvas.')}><label><b>Etapas do funil <small>(uma por linha, na ordem)</small></b><textarea rows={6} autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
    {!p && R.avisoDasEtapas(l, d).map((t) => <p key={t} className="v3-cl-apoio" role="status">{t}</p>)}{(p || E.erro) && <p className="v3-aj-erro" role="alert">{p || E.erro}</p>}<Pe indo={E.indo} botao="Salvar etapas" aoCancelar={() => void E.fechar(texto !== ini)} /></form>);
}

export default function Recrutamento() {
  const [tipo, setTipo] = useState<'mensal' | 'anual'>('mensal'), [refEscolhido, setRef] = useState(''), [ultimo, setUltimo] = useState<R.Resposta | null>(null);
  const lida = useConsulta<R.Resposta>(`${ROTA}&aba=recrutamento&periodo=${tipo}${refEscolhido ? `&ref=${refEscolhido}` : ''}`, { validade: 60_000 });
  if (lida.dados && lida.dados !== ultimo) setUltimo(lida.dados);
  // Trocar de período relê a aba; enquanto a resposta nova não chega, a tela segue com a anterior (sem piscar).
  const d = lida.dados || ultimo, [filtro, setFiltro] = useState('abertas'), [busca, setBusca] = useState(''), [aberta, setAberta] = useState(''), [vaga, setVaga] = useState(''), [form, setForm] = useState<Form>(null), [ajuda, setAjuda] = useState(false), [movendo, setMovendo] = useState('');
  const topo = (<motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Recrutamento</h1><p>{d ? R.subtitulo(d) : 'Recursos Humanos · só os donos e quem administra'}</p></div><div className="v3-hoje-topo-lado">
    {d && (d.vagas || []).length > 0 && !form && <input type="search" className="v3-fo-busca" placeholder="Buscar vaga ou candidato" aria-label="Buscar vaga ou candidato" maxLength={60} value={busca} onChange={(e) => { setBusca(e.target.value); setAberta(''); }} />}<button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}>Como funciona</button>{d && form?.tipo !== 'vaga' && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setForm({ tipo: 'vaga' })}>+ Nova vaga</button>}</div></motion.header>);
  const casca = (dentro: React.ReactNode) => (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-pp v3-rh v3-rc" variants={cascata()} initial="fora" animate="dentro" aria-label="Recursos Humanos: Recrutamento">{topo}<motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>{ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b>{R.AJUDA.map((t) => <p key={t}>{t}</p>)}</div>}{dentro}</motion.div></motion.section>);
  if (!d) return casca(<p className="v3-cq-estado">{lida.erro ? <>{mensagemDe(lida.erro) || 'Não deu para abrir agora.'} <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></> : 'Carregando Recrutamento…'}</p>);

  const hoje = d.hoje || '', ref = refEscolhido || hoje.slice(0, 7), N = R.numeros(d, ref), Cn = R.contagens(d), Fu = R.funil(d, vaga), L = R.vagas(d, filtro, busca, vaga), Es = R.esperando(d), PV = R.porVaga(d, vaga), semVagas = !(d.vagas || []).length;
  const salvou = (aviso: string) => { setForm(null); lida.recarregar(); avisar(aviso, { ms: 5000 }); };
  const abrirCandidato = (id: string) => { const c = (d.candidatos || []).find((x) => x.id === id); if (c) setForm({ tipo: 'candidato', candidato: c }); };
  const mover = async (id: string, etapa: string) => { if (movendo || !etapa) return; setMovendo(id); try { await gravar(R.corpoDeMover(id, etapa)); lida.recarregar(); avisar(`Candidato movido para ${etapa}.`, { ms: 4000 }); } catch (x) { avisar(mensagemDe(x) || 'Não foi possível mover.', { tipo: 'erro', ms: 7000 }); } finally { setMovendo(''); } };
  const TITULO = !form ? 'Funil' : form.tipo === 'vaga' ? (form.vaga ? 'Editar vaga' : 'Nova vaga') : form.tipo === 'etapas' ? 'Etapas do funil' : form.candidato?.nome || 'Novo candidato';

  return casca(<>
    {d.provisionado === false && <p className="v3-cq-estado" role="status">{R.NAO_LIGADO}</p>}
    <p className="v3-pp-semana v3-rc-periodo"><span className="v3-seg" role="radiogroup" aria-label="Período dos números">{(['mensal', 'anual'] as const).map((t) => <button key={t} type="button" role="radio" aria-checked={tipo === t} aria-selected={tipo === t} onClick={() => setTipo(t)}>{tipo === t && <span className="v3-seg-marca" />}<span>{t === 'mensal' ? 'Mensal' : 'Anual'}</span></button>)}</span>
      <span className="v3-pp-mes"><button type="button" className="v3-botao" aria-label="Período anterior" onClick={() => setRef(R.outroPeriodo(tipo, ref, -1))}>‹</button><b>{R.rotuloDoPeriodo(tipo, ref)}</b><button type="button" className="v3-botao" aria-label="Próximo período" disabled={!R.podeAvancar(tipo, ref, hoje)} onClick={() => setRef(R.outroPeriodo(tipo, ref, 1))}>›</button></span></p>
    <div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 3 }}>{N.map((n) => <div key={n.rotulo} className="v3-fo-num"><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}</b><span>{n.sub}</span></div>)}</div>
    <div className="v3-ge-agencia"><div className="v3-pf-meio">
      <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label={TITULO}><header><h2>{TITULO}{!form && <small> · as vagas e os candidatos de hoje, em qualquer período</small>}</h2>{!form && !semVagas && <span className="v3-seg" role="radiogroup" aria-label="Quais vagas">{R.FILTROS.map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={filtro === id} aria-selected={filtro === id} onClick={() => { setFiltro(id); setAberta(''); }}>{filtro === id && <span className="v3-seg-marca" />}<span>{nome} {Cn[id]}</span></button>)}</span>}</header>
        {form?.tipo === 'vaga' ? <FormDeVaga key={form.vaga?.id || 'nova'} d={d} vaga={form.vaga} aoSalvar={salvou} aoFechar={() => setForm(null)} /> : form?.tipo === 'candidato' ? <FormDeCandidato key={form.candidato?.id || `novo:${form.vagaId}`} d={d} candidato={form.candidato} vagaId={form.vagaId} aoSalvar={salvou} aoFechar={() => setForm(null)} /> : form?.tipo === 'etapas' ? <FormDeEtapas d={d} aoSalvar={salvou} aoFechar={() => setForm(null)} />
        : semVagas ? <div className="v3-au-vazio"><p className="v3-cq-estado"><b>{R.VAZIO.titulo}.</b> {R.VAZIO.texto} <button type="button" className="v3-dm-link" onClick={() => setForm({ tipo: 'vaga' })}>Nova vaga</button></p><ol>{R.VAZIO.passos.map(([t, x], i) => <li key={t}><b>{i + 1} {t}</b> {x}</li>)}</ol></div>
        : <>{Fu.length > 0 && <div className="v3-rc-funil" role="list" aria-label="Candidatos por etapa">{Fu.map((c) => <p key={c.etapa} role="listitem" data-tom={c.tom || undefined}><small>{c.etapa}</small><b className="v3-num">{c.n}</b><i><i style={{ width: `${c.pct}%` }} /></i></p>)}</div>}
          {!L.length ? <p className="v3-cq-estado">{R.vazioDaLista(d, filtro, busca, vaga)}</p> : <div className="v3-rc-vagas" role="list">{L.map((v) => { const ab = aberta === v.id; return (<div key={v.id} role="listitem">
            <button type="button" className="v3-rc-lin" aria-expanded={ab} aria-label={`${ab ? 'Fechar' : 'Abrir'} a vaga ${v.titulo}`} onClick={() => setAberta(ab ? '' : v.id)}><span><b>{v.titulo} <small className="v3-num">{v.n}</small></b><small>{v.sub}</small></span><span>{v.selos.map((s) => <em key={s.texto} className="v3-ta-selo" data-tom={s.tom || undefined}>{s.texto}</em>)}</span></button>
            {ab && <div className="v3-rc-aberta">{!v.grupos.length ? <p className="v3-cl-apoio">Nenhum candidato nesta vaga ainda.</p> : v.grupos.map((g) => <div key={g.etapa} data-tom={g.tom || undefined}><p><b>{g.etapa}</b>{g.parado && <small> · há mais de {R.DIAS_PARADO} dias no funil</small>}</p>
                {g.candidatos.map((c) => <p key={c.id} className="v3-rc-cand" data-parado={c.parado || undefined}><button type="button" className="v3-dm-link" aria-label={`${c.nome}, em ${c.etapa}: abrir`} onClick={() => abrirCandidato(c.id)}>{c.nome}</button><select aria-label={`Mover ${c.nome} de etapa`} value="" disabled={Boolean(movendo)} onChange={(e) => void mover(c.id, e.target.value)}><option value="">mover para…</option>{(d.etapas || []).filter((e) => e !== c.etapa).map((e) => <option key={e} value={e}>{e}</option>)}</select></p>)}</div>)}
              {v.descricao && <p className="v3-cl-apoio">{v.descricao}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => setForm({ tipo: 'candidato', vagaId: v.id })}>Novo candidato</button><button type="button" className="v3-botao" onClick={() => { const x = (d.vagas || []).find((y) => y.id === v.id); if (x) setForm({ tipo: 'vaga', vaga: x }); }}>Editar vaga</button></p></div>}</div>); })}</div>}
          <p className="v3-pk-olho">Toque numa vaga para ver os candidatos por etapa.</p></>}
      </section></div>
      <aside className="v3-ge-consulta" aria-label="Consulta">
        <section className="v3-folha v3-cq-bloco" aria-label="Quem vê"><header><h2>Quem vê</h2></header><p className="v3-cl-apoio">Só os donos e quem administra. A equipe não vê as vagas nem os candidatos. Nome, contato e observação ficam guardados: ainda não dá para apagar candidato nem vaga.</p></section>
        {Es.linhas.length > 0 && <section className="v3-folha v3-cq-bloco" aria-label="No funil há mais de 5 dias"><header><h2>No funil há mais de {R.DIAS_PARADO} dias</h2><small>desde que entrou</small></header>{Es.linhas.map((x) => <button key={x.id} type="button" className="v3-cq-item" onClick={() => abrirCandidato(x.id)}><span><b>{x.texto}</b></span><small>{x.sub}</small></button>)}{Es.mais > 0 && <p className="v3-cl-apoio">e mais {Es.mais}</p>}</section>}
        {PV.length > 0 && <section className="v3-folha v3-cq-bloco" aria-label="Por vaga"><header><h2>Por vaga</h2></header>{PV.map((x) => <button key={x.id || 'todas'} type="button" className="v3-cq-item" aria-pressed={vaga === x.id} onClick={() => { setVaga(x.id); setAberta(''); if (x.id) setFiltro((d.vagas || []).find((y) => y.id === x.id)?.status === 'aberta' ? 'abertas' : 'fora'); }}><span><b>{x.nome}</b></span><small>{x.sub}</small></button>)}</section>}
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" aria-pressed={form?.tipo === 'etapas'} onClick={() => setForm(form?.tipo === 'etapas' ? null : { tipo: 'etapas' })}><span><b>Configurar as etapas</b></span><small>{(d.etapas || []).length} etapas</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('documentos')}><span><b>Documentos do time</b></span><small>contratos e validades</small></button></section>
      </aside></div></>);
}
