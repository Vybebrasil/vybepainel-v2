// ACADEMY (rota `academy`; inventário v3/inventario/academy.md): as trilhas de treinamento. Todos veem as trilhas e
// marcam as próprias aulas; donos e quem administra montam as trilhas e atribuem a cada pessoa. Os textos e as contas
// estão em regras/academy.ts.
import { motion } from 'motion/react';
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import * as A from '../../regras/academy.ts';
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

function FormDaTrilha({ inicial, antes, aoSalvar, aoFechar }: { inicial: A.Form; antes?: A.Trilha; aoSalvar: () => void; aoFechar: () => void }) {
  const [f, setF] = useState(inicial), [indo, setIndo] = useState(false), [erro, setErro] = useState(''), [tentou, setTentou] = useState(false), p = A.problema(f);
  const aula = (i: number, m: Partial<A.FormDeAula>) => setF({ ...f, aulas: f.aulas.map((a, j) => (j === i ? { ...a, ...m } : a)) });
  const enviar = async (e: React.FormEvent) => { e.preventDefault(); setTentou(true); if (p || indo) return; const q = A.perguntaDeApagarAulas(f, antes); if (q && (await perguntar(q)) == null) return; setIndo(true); setErro(''); try { await gravar(A.corpo(f)); aoSalvar(); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível salvar.'); setIndo(false); } };
  const fechar = async () => { if (!A.mexeu(f, inicial) || (await perguntar(A.PERGUNTA_DE_DESCARTAR)) != null) aoFechar(); };
  return (<form className="v3-fo-form" onSubmit={enviar}><label><b>Nome</b><input type="text" maxLength={200} autoFocus value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></label><label><b>Descrição</b><textarea rows={2} maxLength={2000} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></label>
    {f.aulas.map((a, i) => <fieldset key={i} className="v3-ac-aula"><legend>Aula {i + 1} <button type="button" className="v3-dm-link" onClick={() => setF({ ...f, aulas: f.aulas.filter((_, j) => j !== i) })}>tirar</button></legend>
      <input type="text" maxLength={200} placeholder="Título da aula" aria-label={`Aula ${i + 1}: título`} value={a.titulo} onChange={(e) => aula(i, { titulo: e.target.value })} />
      <div><select aria-label={`Aula ${i + 1}: tipo`} value={a.tipo} onChange={(e) => aula(i, { tipo: e.target.value as 'video' | 'doc' })}><option value="video">Vídeo</option><option value="doc">Documento</option></select><input type="text" inputMode="numeric" maxLength={3} aria-label={`Aula ${i + 1}: minutos`} title="Minutos" value={a.minutos} onChange={(e) => aula(i, { minutos: e.target.value })} /></div>
      <input type="text" inputMode="url" maxLength={1000} placeholder="https://… (pode ficar vazio)" aria-label={`Aula ${i + 1}: link`} value={a.link} onChange={(e) => aula(i, { link: e.target.value })} /></fieldset>)}
    <p><button type="button" className="v3-botao" disabled={f.aulas.length >= 60} onClick={() => setF({ ...f, aulas: [...f.aulas, { ...A.AULA_NOVA }] })}>Adicionar aula</button></p>
    {((tentou && p) || erro) && <p className="v3-aj-erro" role="alert">{(tentou && p) || erro}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => void fechar()}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar trilha'}</button></p></form>);
}

function Atribuir({ d, trilha, nomeDaTrilha, aoMudar }: { d: A.Resposta; trilha: string; nomeDaTrilha: string; aoMudar: (aviso: string) => void }) {
  const [pessoa, setPessoa] = useState(''), [prazo, setPrazo] = useState(''), [indo, setIndo] = useState(false), [erro, setErro] = useState(''), P = A.opcoesDePessoa(d, trilha), jaTem = P.find((x) => x.id === pessoa)?.jaTem;
  const rodar = async (corpo: object, aviso: string) => { if (indo) return; setIndo(true); setErro(''); try { await gravar(corpo); setPessoa(''); setPrazo(''); aoMudar(aviso); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível gravar.'); } finally { setIndo(false); } };
  const l = A.linhas(d, 'ar', '').find((t) => t.id === trilha), tirar = async (pid: string, nome: string) => { if ((await perguntar(A.perguntaDeTirar(nome, nomeDaTrilha))) != null) void rodar(A.corpoDeTirar(trilha, pid), 'Trilha tirada da pessoa.'); };
  return (<div className="v3-ac-atribuir"><p className="v3-ia-cab"><b>Atribuir e acompanhar</b></p>
    <form className="v3-fo-form" onSubmit={(e) => { e.preventDefault(); if (!pessoa) { setErro('Escolha a pessoa.'); return; } void rodar(A.corpoDeAtribuir(trilha, pessoa, prazo), jaTem ? 'Prazo atualizado.' : 'Trilha atribuída.'); }}><div><label><b>Pessoa</b><select value={pessoa} onChange={(e) => { setPessoa(e.target.value); setErro(''); }}><option value="">Escolha</option>{P.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label><label><b>Prazo <small>(opcional)</small></b><input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} /></label></div>
      {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}<p className="v3-fo-pe"><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Gravando…' : jaTem ? 'Mudar o prazo' : 'Atribuir'}</button></p></form>
    {!l?.atribuidas.length ? <p className="v3-cl-apoio">Ninguém com esta trilha ainda.</p> : l.atribuidas.map((x) => <p key={x.pessoa_id} className="v3-mv-regra"><span><b className="v3-num">{x.pct}</b> {x.nome}<small data-tom={x.atrasada ? 'perigo' : undefined}> · {x.sub}</small></span><button type="button" className="v3-dm-link" disabled={indo} onClick={() => void tirar(x.pessoa_id, x.nome)}>tirar</button></p>)}</div>);
}

export default function Academy() {
  const lida = useConsulta<A.Resposta>(`${ROTA}&aba=academy`, { validade: 60_000 }), d = lida.dados;
  const [filtro, setFiltro] = useState('ar'), [busca, setBusca] = useState(''), [aberta, setAberta] = useState(''), [form, setForm] = useState<{ inicial: A.Form; antes?: A.Trilha } | null>(null), [ajuda, setAjuda] = useState(false), [marcando, setMarcando] = useState('');
  const gestao = Boolean(d?.gestao), ligado = d?.provisionado !== false, temTrilha = Boolean(d && A.trilhas(d).length);
  const topo = (<motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Academy</h1><p>{d ? A.subtitulo(d) : 'trilhas de treinamento da Vybe'}</p></div><div className="v3-hoje-topo-lado">
    {temTrilha && !form && <input type="search" className="v3-fo-busca" placeholder="Trilha, vídeo ou documento" aria-label="Buscar trilha, vídeo ou documento" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} />}<button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}>Como funciona</button>{gestao && ligado && !form && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setForm({ inicial: A.formNovo() })}>+ Nova trilha</button>}</div></motion.header>);
  const casca = (dentro: React.ReactNode) => (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-pp v3-rh v3-rc v3-ac" variants={cascata()} initial="fora" animate="dentro" aria-label="Academy">{topo}<motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>{ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b>{A.AJUDA.map((t) => <p key={t}>{t}</p>)}</div>}{dentro}</motion.div></motion.section>);
  if (!d) return casca(<p className="v3-cq-estado">{lida.erro ? <>Não deu para abrir agora. {mensagemDe(lida.erro)} <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></> : 'Carregando a Academy…'}</p>);

  const N = A.numeros(d), Cn = A.contagens(d), L = A.linhas(d, filtro, busca), At = A.pedeAtencao(d), abrir = (id: string) => { setForm(null); setFiltro('ar'); setBusca(''); setAberta(id); };
  // A caixa só muda depois que o servidor confirma.
  const marcar = async (id: string, feita: boolean) => { if (marcando) return; setMarcando(id); try { await gravar(A.corpoDaAula(id, feita)); lida.recarregar(); avisar(A.avisoDaAula(feita), { ms: 3000 }); } catch (x) { avisar(mensagemDe(x) || 'Não foi possível marcar a aula.', { tipo: 'erro', ms: 7000 }); } finally { setMarcando(''); } };
  const salvou = (aviso: string) => { setForm(null); lida.recarregar(); avisar(aviso, { ms: 5000 }); };

  return casca(<>
    {!ligado && <p className="v3-cq-estado" role="status">{A.NAO_LIGADO}</p>}
    <div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 3 }}>{N.map((n) => n.abre ? <button key={n.rotulo} type="button" className="v3-fo-num" title="Continuar a sua trilha" onClick={() => abrir(n.abre)}><small>{n.rotulo}</small><b className="v3-num">{n.valor}</b><span>{n.sub}</span></button> : <div key={n.rotulo} className="v3-fo-num"><small>{n.rotulo}</small><b className="v3-num">{n.valor}</b><span>{n.sub}</span></div>)}</div>
    <div className="v3-ge-agencia"><div className="v3-pf-meio">
      <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label={form ? (form.inicial.id ? 'Editar trilha' : 'Nova trilha') : 'Trilhas'}><header><h2>{form ? (form.inicial.id ? 'Editar trilha' : 'Nova trilha') : filtro === 'minhas' ? 'Minhas trilhas' : 'Trilhas no ar'}</h2>
          {!form && temTrilha && <span className="v3-seg" role="radiogroup" aria-label="Quais trilhas">{A.FILTROS.map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={filtro === id} aria-selected={filtro === id} onClick={() => { setFiltro(id); setAberta(''); }}>{filtro === id && <span className="v3-seg-marca" />}<span>{nome} {Cn[id]}</span></button>)}</span>}</header>
        {form ? <FormDaTrilha key={form.inicial.id || 'nova'} inicial={form.inicial} antes={form.antes} aoFechar={() => setForm(null)} aoSalvar={() => salvou('Trilha salva.')} />
        : !L.length ? <div className="v3-au-vazio"><p className="v3-cq-estado">{A.vazio(d)}{!temTrilha && gestao && ligado && <> <button type="button" className="v3-dm-link" onClick={() => setForm({ inicial: A.formNovo(d.modelo || A.TRILHA_MODELO) })}>Montar a primeira trilha</button></>}</p>{!temTrilha && <ol>{A.PASSOS.map(([t, x], i) => <li key={t}><b>{i + 1} {t}</b> {x}</li>)}</ol>}</div>
        : <div className="v3-rc-vagas" role="list">{L.map((t) => { const ab = aberta === t.id; return (<div key={t.id} role="listitem">
            <button type="button" className="v3-rc-lin v3-ac-lin" aria-expanded={ab} aria-label={`${ab ? 'Fechar' : 'Abrir'} a trilha ${t.nome}`} onClick={() => setAberta(ab ? '' : t.id)}><span><b>{t.nome}</b><small>{t.sub}</small></span><span><i><i data-cheia={t.pct >= 60 || undefined} style={{ width: `${t.pct}%` }} /></i><small>{t.texto}</small></span></button>
            {ab && <div className="v3-ac-aberta">{t.descricao && <p className="v3-cl-apoio">{t.descricao}</p>}
              {!t.aulas.length ? <p className="v3-cl-apoio">Esta trilha ainda não tem aulas.</p> : <div className="v3-ac-aulas" role="list">{t.aulas.map((a) => <p key={a.id} role="listitem" data-feita={a.feita || undefined}><button type="button" role="checkbox" className="v3-mi-check" aria-checked={a.feita} disabled={t.modelo || Boolean(marcando)} aria-label={`${a.feita ? 'Desmarcar' : 'Marcar como feita'}: ${a.titulo}`} onClick={() => void marcar(a.id, !a.feita)}>{a.feita ? '✓' : ''}</button>
                <span>{a.link ? <a className="v3-dm-link" href={a.link} target="_blank" rel="noopener noreferrer">{a.nome} ↗</a> : <b>{a.nome}</b>}<small>{a.sub}</small></span></p>)}</div>}
              {t.podeEditar && <><p><button type="button" className="v3-botao" onClick={() => { const x = (d.trilhas || []).find((y) => y.id === t.id); if (x) setForm({ inicial: A.formDe(x), antes: x }); }}>Editar trilha</button></p><Atribuir d={d} trilha={t.id} nomeDaTrilha={t.nome} aoMudar={(aviso) => { lida.recarregar(); avisar(aviso, { ms: 4000 }); }} /></>}</div>}</div>); })}</div>}
      </section></div>
      <aside className="v3-ge-consulta" aria-label="Consulta">
        <section className="v3-folha v3-cq-bloco" aria-label="Quem monta"><header><h2>Quem monta</h2></header><p className="v3-cl-apoio">{A.QUEM_MONTA}</p>{!gestao && <button type="button" className="v3-cq-item" onClick={() => irPara('rh')}><span><b>Pedir uma trilha</b></span><small>ao RH, em Pedidos e calendário</small></button>}</section>
        {At.total > 0 && <section className="v3-folha v3-cq-bloco" aria-label="Pede atenção"><header><h2>Pede atenção</h2><small>{At.total === 1 ? '1 pessoa' : `${At.total} pessoas`} sem terminar</small></header>{At.linhas.map((x) => <button key={x.chave} type="button" className="v3-cq-item" onClick={() => abrir(x.trilha)}><span><b>{x.nome}</b><small data-tom={x.tom || undefined}>{x.sub}</small></span></button>)}{At.mais > 0 && <p className="v3-cl-apoio">e mais {At.mais}</p>}</section>}
      </aside></div></>);
}
