// RECURSOS HUMANOS › PRODUTIVIDADE (rota `produtividade`; inventário v3/inventario/rh-produtividade-pedidos.md,
// parte 1): o score do mês, as conquistas e o score por semana; para a gestão (donos e quem administra), a posição
// de cada um, a carga da semana, os pesos e as metas. Os textos e as contas estão em regras/produtividade.ts.
import { motion } from 'motion/react';
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import * as P from '../../regras/produtividade.ts';
import { MiniLinha } from '../comercial/MiniLinha';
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

// Um formulário de números (pesos ou metas): confere antes de enviar e pergunta antes de fechar com mudança.
function Numeros({ campos, inicial, problema, nota, botao, aoSalvar, aoFechar }: { campos: [string, string][]; inicial: Record<string, string>; problema: (f: Record<string, string>) => string; nota: string; botao: string; aoSalvar: (f: Record<string, string>) => Promise<void>; aoFechar: () => void }) {
  const [f, setF] = useState(inicial), [indo, setIndo] = useState(false), [erro, setErro] = useState(''), p = problema(f);
  const enviar = async (e: React.FormEvent) => { e.preventDefault(); if (p || indo) return; setIndo(true); setErro(''); try { await aoSalvar(f); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível salvar.'); } finally { setIndo(false); } };
  const fechar = async () => { if (!P.mexeu(f, inicial) || (await perguntar(P.PERGUNTA_DE_DESCARTAR)) != null) aoFechar(); };
  return (<form className="v3-fo-form v3-pp-numeros" onSubmit={enviar}><div>{campos.map(([k, nome]) => <label key={k}><b>{nome}</b><input type="text" inputMode="numeric" maxLength={4} value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}</div>
    <p className="v3-cl-apoio">{nota}</p>{(p || erro) && <p className="v3-aj-erro" role="alert">{p || erro}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => void fechar()}>Fechar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={Boolean(p) || indo}>{indo ? 'Salvando…' : botao}</button></p></form>);
}

function CargaDaSemana({ aoMudarCapacidade }: { aoMudarCapacidade: () => void }) {
  const [semana, setSemana] = useState(''), q = useConsulta<P.Carga>(`${ROTA}&aba=projetos${semana ? `&semana=${semana}` : ''}`, { validade: 60_000 }), [cap, setCap] = useState<string | null>(null), [indo, setIndo] = useState(false), [erro, setErro] = useState('');
  if (!q.dados) return <p className="v3-cq-estado">{q.erro ? <>Não deu para ler a carga agora. <button type="button" className="v3-dm-link" onClick={q.recarregar}>Tentar de novo</button></> : 'Carregando a carga…'}</p>;
  const C = P.carga(q.dados), seg = q.dados.semana || '', problema = cap == null ? '' : P.problemaDaCapacidade(cap);
  const salvar = async (e: React.FormEvent) => { e.preventDefault(); if (cap == null || problema || indo) return; setIndo(true); setErro(''); try { await gravar({ acao: 'capacidade', semana: Number(cap.trim()) }); setCap(null); q.recarregar(); aoMudarCapacidade(); avisar('Capacidade da semana salva.', { ms: 5000 }); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível salvar.'); } finally { setIndo(false); } };
  return (<><p className="v3-pp-semana"><span>{C.apoio}</span>{seg && <span><button type="button" className="v3-botao" aria-label="Semana anterior" onClick={() => setSemana(P.outraSemana(seg, -1))}>‹</button><button type="button" className="v3-botao" onClick={() => setSemana('')}>Hoje</button><button type="button" className="v3-botao" aria-label="Próxima semana" onClick={() => setSemana(P.outraSemana(seg, 1))}>›</button></span>}</p>
    {!C.linhas.length ? <p className="v3-cq-estado">Ninguém na equipe ainda.</p> : <div className="v3-ge-deitadas v3-pp-carga">{C.linhas.map((l) => <div key={l.id}><span><b>{l.nome}</b><small>{l.sub}</small></span><i><i data-tom={l.tom || undefined} style={{ width: `${l.pct}%` }} /></i><em className="v3-num">{l.nivel && <small>{l.nivel} </small>}{l.valor}</em></div>)}</div>}
    {cap == null ? <p><button type="button" className="v3-dm-link" onClick={() => setCap(String(q.dados!.capacidade ?? 12))}>Mudar a capacidade por semana</button></p>
      : <form className="v3-fo-form v3-pp-numeros" onSubmit={salvar}><div><label><b>Itens por pessoa por semana</b><input type="text" inputMode="numeric" maxLength={3} autoFocus value={cap} onChange={(e) => setCap(e.target.value)} /></label></div>{(problema || erro) && <p className="v3-aj-erro" role="alert">{problema || erro}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => setCap(null)}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={Boolean(problema) || indo}>{indo ? 'Salvando…' : 'Salvar capacidade'}</button></p></form>}</>);
}

export default function Produtividade() {
  const hoje = useHoje(), [mesEscolhido, setMes] = useState(''), mes = mesEscolhido || hoje.slice(0, 7);
  const lida = useConsulta<P.Resposta>(`${ROTA}&aba=produtividade${mesEscolhido ? `&mes=${mesEscolhido}` : ''}`, { validade: 60_000 }), serie = useConsulta<P.Serie>('/api/painel?area=series&para=pessoas', { validade: 300_000 });
  const [busca, setBusca] = useState(''), [aberta, setAberta] = useState(''), [folha, setFolha] = useState<P.Folha>(''), [direita, setDireita] = useState<'conq' | 'semana'>('conq'), [ajuda, setAjuda] = useState(false);
  const d = lida.dados, gestao = Boolean(d?.gestao);
  const topo = (<motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Produtividade</h1><p>{d ? P.subtitulo(d, mes) : 'Recursos Humanos'}</p></div><div className="v3-hoje-topo-lado">
    {gestao && !folha && <input type="search" className="v3-fo-busca" placeholder="Buscar pessoa" aria-label="Buscar pessoa" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} />}<button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}>Como funciona</button></div></motion.header>);
  const casca = (dentro: React.ReactNode) => (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-pp" variants={cascata()} initial="fora" animate="dentro" aria-label="Recursos Humanos: Produtividade">{topo}<motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>{ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b>{P.AJUDA.map((t) => <p key={t}>{t}</p>)}</div>}{dentro}</motion.div></motion.section>);
  if (!d) return casca(<p className="v3-cq-estado">{lida.erro ? <>Não deu para abrir agora. {mensagemDe(lida.erro) || 'Não foi possível falar com o servidor.'} <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></> : 'Carregando Produtividade…'}</p>);

  const A = P.anel(d), L = P.linhas(d, busca), Q = P.conquistas(d), S = P.semanas(serie.dados, d, mes), At = P.pedeAtencao(d), raio = 52, volta = 2 * Math.PI * raio, comps = d.componentes || [];
  const navMes = (<span className="v3-pp-mes"><button type="button" className="v3-botao" aria-label="Mês anterior" onClick={() => setMes(P.outroMes(mes, -1))}>‹</button><b>{P.nomeDoMes(mes)}</b><button type="button" className="v3-botao" aria-label="Próximo mês" disabled={!P.podeAvancar(mes, hoje)} onClick={() => { const m = P.outroMes(mes, 1); setMes(m === hoje.slice(0, 7) ? '' : m); }}>›</button></span>);
  const semana = (!S ? <p className="v3-cq-estado">{serie.erro && !serie.dados ? <>Não foi possível ler o score por semana. <button type="button" className="v3-dm-link" onClick={serie.recarregar}>Tentar de novo</button></> : !serie.dados ? 'Lendo o score por semana…' : P.semSemanas(d)}</p>
    : <div className="v3-pp-linha"><p className="v3-ia-cab"><small>{S.titulo}</small><b className="v3-num">{S.ultimo}</b></p><MiniLinha valores={S.valores} teto={S.media} descricao={S.descricao} altura={90} /><p className="v3-ia-eixo">{S.rotulos.map((r, i) => <small key={i}>{r}</small>)}</p>{S.legenda && <p className="v3-cl-apoio">{S.legenda}</p>}</div>);
  const listaDeConquistas = (!Q.length ? <p className="v3-cq-estado">{P.semConquistas(mes)}</p> : <div className="v3-pp-conq" role="list">{Q.map((c) => <p key={c.chave} role="listitem"><i aria-hidden="true">{c.iniciais}</i><span><b>{c.titulo}</b><small>{c.texto}</small></span></p>)}</div>);
  const abrirPessoa = (id: string) => { setFolha(''); setBusca(''); setAberta(id); };
  const nomeDaFolha = P.FOLHAS.find((x) => x[0] === folha)?.[1] || '';

  return casca(<div className="v3-ge-agencia"><div className="v3-pf-meio">
    <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label={gestao ? 'O mês do time' : 'O seu mês'}><header><h2>{gestao ? 'O mês do time' : 'O seu mês'} <small>· score de 0 a 100</small></h2>{navMes}</header>
      <div className="v3-pp-topo"><div className="v3-pp-anel" data-tom={A.tom || undefined}><svg viewBox="0 0 120 120" role="img" aria-label={A.descricao}><circle cx="60" cy="60" r={raio} className="v3-pp-trilho" /><circle cx="60" cy="60" r={raio} className="v3-pp-arco" strokeDasharray={`${(volta * (A.valor || 0)) / 100} ${volta}`} transform="rotate(-90 60 60)" /><text x="60" y="68" textAnchor="middle">{A.texto}</text></svg><small>{A.legenda}</small></div>
        <div className="v3-pp-blocos">{P.blocos(d, mes).map((b) => <p key={b.id} data-tom={b.tom || undefined}><b>{b.nome}</b><small>{b.apoio}</small><em className="v3-num">{b.valor}</em></p>)}</div></div></section>
    <div className="v3-ia-par v3-pp-duas">
      {!gestao ? <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Score por semana"><header><h2>Score por semana</h2></header>{semana}</section>
      : folha ? <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label={nomeDaFolha}><header><h2>{nomeDaFolha} <small>· donos e quem administra</small></h2>{folha === 'carga' && <button type="button" className="v3-dm-link" onClick={() => setFolha('')}>Fechar</button>}</header>
          {folha === 'carga' ? <CargaDaSemana aoMudarCapacidade={lida.recarregar} />
          : folha === 'pesos' ? <Numeros key="pesos" campos={comps.map((c) => [c.id, c.nome])} inicial={P.formDe(d.pesos, comps.map((c) => c.id))} problema={(f) => P.problemaDosPesos(f, comps)} nota={P.NOTA_DOS_PESOS} botao="Salvar pesos" aoFechar={() => setFolha('')} aoSalvar={async (f) => { await gravar({ acao: 'pesos', pesos: P.numeros(f) }); lida.recarregar(); setFolha(''); avisar('Pesos salvos. O score já usa os novos.', { ms: 5000 }); }} />
          : <Numeros key="metas" campos={Object.entries(d.cargos || {})} inicial={P.formDe(d.metas, Object.keys(d.cargos || {}))} problema={(f) => P.problemaDasMetas(f, d.cargos || {})} nota={P.NOTA_DAS_METAS} botao="Salvar metas" aoFechar={() => setFolha('')} aoSalvar={async (f) => { await gravar({ acao: 'metas', metas: P.numeros(f) }); lida.recarregar(); setFolha(''); avisar('Metas salvas.', { ms: 5000 }); }} />}</section>
      : <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="O mês de cada um"><header><h2>O mês de cada um <small>· {L.length === 1 ? '1 pessoa' : `${L.length} pessoas`}</small></h2><small>entregas/meta · conquistas · score</small></header>
          {!L.length ? <p className="v3-cq-estado">{P.listaVazia(d, busca)}</p> : <div className="v3-pp-lista" role="list">{L.map((l) => { const ab = aberta === l.id; return (<div key={l.id} role="listitem">
            <button type="button" className="v3-pp-lin" aria-expanded={ab} aria-label={`${ab ? 'Fechar' : 'Abrir'} o mês de ${l.nome}`} onClick={() => setAberta(ab ? '' : l.id)}><small className="v3-num">{l.posicao}</small><span><b>{l.nome}</b><small>{l.cargo}</small></span><em className="v3-num" data-tom={l.tomDasMetas || undefined}>{l.metas}</em><em className="v3-num">{l.conquistas}</em><i><i data-tom={l.tom || undefined} style={{ width: `${l.pct}%` }} /></i><b className="v3-num" data-tom={l.tom || undefined}>{l.score}</b></button>
            {ab && <div className="v3-pp-aberta"><p>{l.comps.map((c) => <span key={c.nome} data-ok={c.ok || undefined}>{c.nome} <b className="v3-num">{c.valor}</b></span>)}</p>{l.semEntrega && <p className="v3-cl-apoio">{l.semEntrega}</p>}{l.frases && <p className="v3-cl-apoio">{l.frases}</p>}<p>{l.lista.length ? l.lista.map((c) => <em key={c.id} className="v3-ta-selo" data-tom="pronto" title={c.texto}>{c.titulo}</em>) : <small>As conquistas do mês aparecem aqui quando chegarem.</small>}</p></div>}</div>); })}</div>}</section>}
      <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label={direita === 'conq' || !gestao ? 'Conquistas do mês' : 'Score do time'}><header><h2>{direita === 'conq' || !gestao ? 'Conquistas do mês' : 'Score do time por semana'}</h2>
          {gestao ? <span className="v3-seg" role="radiogroup" aria-label="O que ver">{([['conq', `Conquistas ${Q.length}`], ['semana', 'Por semana']] as const).map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={direita === id} aria-selected={direita === id} onClick={() => setDireita(id)}>{direita === id && <span className="v3-seg-marca" />}<span>{nome}</span></button>)}</span> : <small className="v3-num">{Q.length}</small>}</header>
        {gestao && direita === 'semana' ? semana : listaDeConquistas}</section></div></div>
    <aside className="v3-ge-consulta" aria-label="Consulta">
      <section className="v3-folha v3-cq-bloco" aria-label="Como o score é feito"><header><h2>Como o score é feito</h2></header><p className="v3-cl-apoio">{P.COMO_E_FEITO}</p></section>
      {At.length > 0 && <section className="v3-folha v3-cq-bloco" aria-label="Pede atenção"><header><h2>Pede atenção</h2><small>{At.length === 1 ? '1 pessoa' : `${At.length} pessoas`} · score abaixo de 70</small></header>{At.map((x) => <button key={x.id} type="button" className="v3-cq-item" onClick={() => abrirPessoa(x.id)}><span><b>{x.texto}</b></span></button>)}</section>}
      <section className="v3-folha v3-cq-bloco" aria-label="Do time"><header><h2>Do time</h2></header>{gestao ? P.FOLHAS.map(([id, nome, sub]) => <button key={id} type="button" className="v3-cq-item" aria-pressed={folha === id} onClick={() => setFolha(folha === id ? '' : id)}><span><b>{nome}</b></span><small>{sub}</small></button>) : <button type="button" className="v3-cq-item" onClick={() => irPara('ranking')}><span><b>Ranking da semana</b></span><small>XP e superação, no Escritório</small></button>}</section>
      <section className="v3-folha v3-cq-bloco" aria-label="Da operação"><header><h2>Da operação</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('performance')}><span><b>Performance</b></span><small>fica em Gestão</small></button></section>
    </aside></div>);
}
