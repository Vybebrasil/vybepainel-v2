// GESTÃO › AUTOMAÇÕES (rota `automacoes`; inventário v3/inventario/gestao-ia-automacoes-conta.md §4). Nesta parte:
// as regras (números, busca, filtros, ligar e desligar, excluir), as falhas (tentar de novo e "Por que não rodou?"),
// as últimas ações, a lateral e a manutenção. O construtor de regra (criar e editar) está em Construtor.tsx.
// Os textos e as contas estão em regras/automacoes.ts. Todo mundo lê; só quem administra altera.
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as A from '../../regras/automacoes.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import './gestao.css';
import { Construtor } from './Construtor';

const ROTA = '/api/painel?area=automacoes';
const postar = <T = Record<string, unknown>,>(caminho: string, corpo: object) => pedir<T>(caminho, { method: 'POST', body: JSON.stringify(corpo) });
type Lista = { automacoes?: A.Regra[]; catalogos?: A.Catalogos };
type Aba = 'regras' | 'falhas' | 'ultimas';

export default function Automacoes() {
  const { estado } = useSessao(), admin = Boolean(estado.fase === 'dentro' && estado.pessoa.admin), hoje = useHoje();
  const lida = useConsulta<Lista>(ROTA, { validade: 60_000 }), fal = useConsulta<{ falhas?: A.Falha[] }>(`${ROTA}&falhas=1`, { validade: 60_000 }), reg = useConsulta<{ execucoes?: A.Execucao[] }>(`${ROTA}&historico=1&limite=40`, { validade: 60_000 });
  const [aba, setAba] = useState<Aba>('regras'), [filtro, setFiltro] = useState('todas'), [busca, setBusca] = useState(''), [aberta, setAberta] = useState(0), [todas, setTodas] = useState(false), [ajuda, setAjuda] = useState(false), [indo, setIndo] = useState(''), [diag, setDiag] = useState<A.Falha | null>(null), [maisAcoes, setMaisAcoes] = useState(false), [maisPede, setMaisPede] = useState(false), [editor, setEditor] = useState<{ regra: A.Regra | null } | null>(null), [ensaios, setEnsaios] = useState<Record<number, string>>({});
  const L = lida.dados?.automacoes || [], C = lida.dados?.catalogos || {}, F: A.EstadoDasFalhas = { lendo: fal.carregando && !fal.dados, erro: fal.erro && !fal.dados ? mensagemDe(fal.erro) : '', lista: fal.dados?.falhas || [] };
  const rodar = async (chave: string, f: () => Promise<string>, erro: (m: string) => string = (m) => m) => { if (indo) return; setIndo(chave); try { avisar(await f(), { ms: 6000 }); } catch (x) { avisar(erro(mensagemDe(x) || 'Não foi possível gravar.'), { tipo: 'erro', ms: 7000 }); } finally { setIndo(''); } };
  // Antes de ligar ou desligar, a regra é relida: assim a chave não regrava por cima da edição de outra pessoa.
  const alternar = async (r: A.Regra) => { if (r.ativa && (await perguntar(A.perguntaDeDesligar(r))) == null) return; void rodar(`alt:${r.id}`, async () => { const fresca = (await pedir<Lista>(ROTA)).automacoes?.find((x) => x.id === r.id); if (!fresca) throw new Error('Esta regra não existe mais. A lista foi atualizada.'); await postar(ROTA, A.corpoDeAlternar({ ...fresca, ativa: r.ativa })); lida.recarregar(); return r.ativa ? 'Regra desligada.' : 'Regra ligada.'; }, A.erroDeAlternar); };
  const excluir = async (r: A.Regra) => { if ((await perguntar(A.perguntaDeExcluir(r))) == null) return; void rodar(`exc:${r.id}`, async () => { await pedir(`${ROTA}&id=${r.id}`, { method: 'DELETE' }); setAberta(0); lida.recarregar(); reg.recarregar(); return 'Regra excluída.'; }); };
  const retomar = (f: A.Falha) => void rodar(`ret:${f.ocorrencia}`, async () => { const r = await postar<{ aplicadas?: number; ja_aplicado?: boolean }>('/api/conteudo', A.corpoDeRetomar(f)); fal.recarregar(); reg.recarregar(); return A.avisoDeRetomar(r); }, (m) => `Não foi possível retomar: ${m}`);
  const recalcular = async () => { if (indo) return; setIndo('prio'); try { const s = await postar<A.Recalculo>(`${ROTA}&acao=prioridades&seco=1`, {}); if (!s.mudancas) { avisar(A.nadaARecalcular(s), { ms: 6000 }); return; } setIndo(''); if ((await perguntar(A.perguntaDeRecalcular(s))) == null) return; setIndo('prio'); avisar(A.avisoDeRecalcular(await postar<A.Recalculo>(`${ROTA}&acao=prioridades`, {})), { ms: 6000 }); } catch (x) { avisar(`Não foi possível recalcular: ${mensagemDe(x)}`, { tipo: 'erro', ms: 7000 }); } finally { setIndo(''); } };
  const sincronizar = async () => { if ((await perguntar(A.PERGUNTA_DE_SINCRONIZAR)) == null) return; void rodar('sinc', async () => { const r = await postar(`${ROTA}&acao=semear&refazer=1`, {}); lida.recarregar(); return A.avisoDeSincronizar(r); }, (m) => `Não foi possível sincronizar: ${m}`); };

  if (!lida.dados) return (<section className="v3-fo v3-ca" aria-label="Gestão: Automações"><p className="v3-cq-estado">{lida.erro ? <>Não foi possível carregar as automações. {mensagemDe(lida.erro)} <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></> : 'Carregando as regras…'}</p></section>);
  const filtradas = A.filtrar(L, filtro, busca, C, hoje), semRecorte = filtro === 'todas' && !busca.trim(), visiveis = semRecorte && !todas ? filtradas.slice(0, 8) : filtradas, N = A.numeros(L, F, admin), O = A.laranja(F), P = A.pedeAcao(L, hoje), U = A.ultimas(reg.dados?.execucoes || [], C, hoje), V = A.falhas(F.lista, hoje);
  const pend = F.lista.filter((x) => x.estado === 'pendente').length, abas: [Aba, string][] = [['regras', `Regras ${L.length}`], ['falhas', `Falhas ${F.lendo ? '…' : F.erro ? '!' : pend}`], ...(L.length ? [['ultimas', 'Últimas ações'] as [Aba, string]] : [])];

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-au" variants={cascata()} initial="fora" animate="dentro" aria-label="Gestão: Automações">
      <motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Automações</h1><p>{A.frase(L)}</p></div><div className="v3-hoje-topo-lado">{L.length > 0 && <button type="button" className="v3-botao" onClick={() => { setAba('regras'); setTimeout(() => document.querySelector<HTMLInputElement>('.v3-au .v3-fo-busca')?.focus(), 60); }}>Buscar regra</button>}<button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}>Como funciona</button>{admin && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setEditor({ regra: null })}>Nova regra</button>}</div></motion.header>
      <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b>{A.ajuda(L).map((t) => <p key={t}>{t}</p>)}</div>}
        <div className="v3-ge-agencia"><div className="v3-pf-meio">
          <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Regras"><header><span className="v3-seg" role="tablist" aria-label="O que mostrar">{abas.map(([id, nome]) => <button key={id} type="button" role="tab" aria-selected={aba === id} onClick={() => setAba(id)}>{aba === id && <span className="v3-seg-marca" />}<span>{nome}</span></button>)}</span></header>
            {aba === 'regras' && (!L.length ? <div className="v3-au-vazio"><p className="v3-cq-estado"><b>{A.VAZIO.titulo}.</b> {A.VAZIO.texto}{admin ? '' : A.VAZIO.deQuemNaoAdministra}{admin && <> <button type="button" className="v3-dm-link" onClick={() => setEditor({ regra: null })}>Criar a primeira regra</button></>}</p><ol>{A.VAZIO.passos.map(([t, x], i) => <li key={t}><b>{i + 1} {t}</b> {x}</li>)}</ol></div>
            : <><div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 3 }}>{N.map((n) => <div key={n.id} className="v3-fo-num"><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}{n.de && <i>{n.de}</i>}</b><span>{n.sub}</span></div>)}</div>
              <p className="v3-au-filtros"><input type="search" className="v3-fo-busca" placeholder="Buscar regra" aria-label="Buscar regra" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} /><span className="v3-fo-fichas" role="radiogroup" aria-label="Filtrar as regras">{A.fichas(L, hoje).map((x) => <button key={x.id} type="button" role="radio" className="v3-ficha" aria-checked={filtro === x.id} onClick={() => setFiltro(filtro === x.id ? 'todas' : x.id)}>{x.nome} <b className="v3-num">{x.n}</b></button>)}</span></p>
              {!filtradas.length ? <p className="v3-cq-estado">Nenhuma regra neste recorte. Mude a busca ou o filtro para ver as outras. <button type="button" className="v3-dm-link" onClick={() => { setBusca(''); setFiltro('todas'); }}>Ver todas</button></p>
              : <div className="v3-au-regras" role="list">{visiveis.map((r) => { const x = A.linha(r, C, hoje), ab = aberta === r.id; return (<div key={r.id} role="listitem" data-desligada={!x.ativa || undefined}>
                {admin ? <button type="button" role="switch" className="v3-au-chave" aria-checked={x.ativa} aria-label={`${x.nome}: ${x.ativa ? 'ligada' : 'desligada'}`} title={x.ativa ? 'Ligada: toque para desligar' : 'Desligada: toque para ligar'} disabled={Boolean(indo)} onClick={() => void alternar(r)}><i /></button> : <em className="v3-ta-selo" data-tom={x.ativa ? 'pronto' : undefined}>{x.ativa ? 'Ligada' : 'Desligada'}</em>}
                <button type="button" className="v3-au-nome" aria-expanded={ab} onClick={() => setAberta(ab ? 0 : r.id)}><b>{x.nome}</b><small>{x.frase}</small></button>
                <span>{x.selo && <em className="v3-ta-selo" data-tom={x.tomDoSelo || undefined}>{x.selo}</em>}<small className="v3-num">{x.disparos}</small>{admin && <button type="button" className="v3-botao" title="Mostra o que ela faria numa peça de mentira, só na tela" aria-label={`Testar regra ${x.nome}`} onClick={() => { setAberta(r.id); setEnsaios({ [r.id]: A.ensaio(A.rascunhoDe(r), C) }); }}>Testar</button>}</span>
                {ab && <p className="v3-au-aberta">{x.extenso}{x.origem ? ` · ${x.origem}` : ''}{x.deData ? ' · roda na varredura da madrugada' : ''}{admin && <> <button type="button" className="v3-dm-link" onClick={() => setEditor({ regra: r })}>Editar a regra</button><button type="button" className="v3-dm-link" data-tom="perigo" disabled={Boolean(indo)} onClick={() => void excluir(r)}>excluir</button></>}{ensaios[r.id] && <span role="status">{ensaios[r.id]}</span>}</p>}</div>); })}
                {semRecorte && filtradas.length > 8 && <button type="button" className="v3-dm-link" onClick={() => setTodas(!todas)}>{todas ? 'recolher' : `+ ${filtradas.length - 8} ${filtradas.length - 8 === 1 ? 'regra recolhida' : 'regras recolhidas'} · mostrar`}</button>}</div>}
              <p className="v3-pk-olho">Toque numa regra para ver como ela está{admin ? ' e editar' : ''}.</p></>)}
            {aba === 'falhas' && <><p className="v3-cl-apoio">{A.TEXTO_DAS_FALHAS} <button type="button" className="v3-dm-link" onClick={fal.recarregar}>Atualizar</button></p>
              {F.lendo ? <p className="v3-cq-estado">Consultando as falhas…</p> : F.erro ? <p className="v3-cq-estado">Não foi possível consultar as falhas. {F.erro} <button type="button" className="v3-dm-link" onClick={fal.recarregar}>Tentar de novo</button></p> : !V.linhas.length ? <p className="v3-cq-estado">{A.SEM_FALHAS}</p>
              : <><p className="v3-cl-apoio">{V.contagem}</p><div className="v3-au-falhas" role="list">{V.linhas.map((f) => <div key={f.chave} role="listitem"><p><b>{f.titulo}</b><small>{[f.clientes, f.passo].filter(Boolean).join(' · ')}</small><small>{f.motivo}</small><small>{f.sub}</small></p><span><em className="v3-ta-selo" data-tom={f.tom || undefined}>{f.estado}</em>{f.podeVer && <button type="button" className="v3-botao" onClick={() => setDiag(f.falha)}>Ver diagnóstico</button>}{f.podeTentar && <button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(indo)} onClick={() => retomar(f.falha)}>{indo === `ret:${f.chave}` ? 'Tentando…' : 'Tentar novamente'}</button>}</span></div>)}</div></>}</>}
            {aba === 'ultimas' && <><p className="v3-cl-apoio">O que as regras fizeram por último, uma linha por disparo. {U.length ? (U.length === 1 ? 'o último' : `os últimos ${U.length}`) : ''}</p>
              {reg.erro && !reg.dados ? <p className="v3-cq-estado">Não foi possível ler o registro. <button type="button" className="v3-dm-link" onClick={reg.recarregar}>Tentar de novo</button></p> : !U.length ? <p className="v3-cq-estado">{A.SEM_ULTIMAS}</p>
              : <div className="v3-au-ultimas" role="list">{(maisAcoes ? U : U.slice(0, 6)).map((u) => <p key={u.id} role="listitem"><em className="v3-ta-selo">{u.selo}</em><span><b>{u.titulo}</b> · {u.feito}{maisAcoes && <small>{u.regra}</small>}</span><small className="v3-num">{u.hora}</small></p>)}{U.length > 6 && <button type="button" className="v3-dm-link" onClick={() => setMaisAcoes(!maisAcoes)}>{maisAcoes ? 'recolher' : `+ ${U.length - 6} ${U.length - 6 === 1 ? 'disparo' : 'disparos'} · mostrar`}</button>}</div>}</>}
          </section></div>
        <aside className="v3-ge-consulta" aria-label="Consulta">
          {O && <section className="v3-borda-luz v3-acao" aria-label="Falhas esperando alguém"><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>Cícero · Automação</small><p><b className="v3-num">{O.numero}</b><span>{O.frase}</span></p>{O.apoio && <p className="v3-ge-apoio">{O.apoio}</p>}
            <p className="v3-ge-botoes">{O.uma ? <><button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(indo)} onClick={() => retomar(O.uma!)}>Tentar de novo</button><button type="button" className="v3-botao" onClick={() => setDiag(O.uma)}>Ver diagnóstico</button></> : <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setAba('falhas')}>{O.botao}</button>}</p></div></section>}
          <section className="v3-folha v3-cq-bloco" aria-label="O que uma regra pode fazer"><header><h2>O que uma regra pode fazer</h2>{L.length > 0 && <small>disparos em 30 dias</small>}</header>{A.podeFazer(L).map((x) => <p key={x.nome} className="v3-mv-regra"><span><b>{x.nome}</b> · {x.sub}</span>{L.length > 0 && <em className="v3-num">{x.n}</em>}</p>)}{L.length > 0 && <p className="v3-cl-apoio">Uma regra que move e atribui conta nas duas linhas.</p>}</section>
          <section className="v3-folha v3-cq-bloco" aria-label="Pede ação"><header><h2>{L.length ? 'Pede ação' : 'Falhas'}</h2></header>{!L.length ? <p className="v3-cl-apoio">{F.lendo ? 'Conferindo as falhas…' : A.SEM_FALHAS}</p> : !P.length ? <p className="v3-cl-apoio">Nenhuma regra desligada ou parada.</p>
            : <>{(maisPede ? P : P.slice(0, 3)).map((x) => <p key={x.id} className="v3-mv-regra v3-fp-item"><span><i>{x.texto}</i><small>{x.sub}</small></span>{x.ligar && admin ? <button type="button" className="v3-dm-link" disabled={Boolean(indo)} onClick={() => { const r = L.find((y) => y.id === x.id); if (r) void alternar(r); }}>Ligar</button> : <button type="button" className="v3-dm-link" onClick={() => { setAba('regras'); setFiltro('todas'); setBusca(''); setTodas(true); setAberta(x.id); }}>Abrir</button>}</p>)}{P.length > 3 && <button type="button" className="v3-dm-link" onClick={() => setMaisPede(!maisPede)}>{maisPede ? 'recolher' : `+ ${P.length - 3} · mostrar`}</button>}</>}</section>
          <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('tarefas')}><span><b>Minhas tarefas</b></span><small>a fila na ordem do dia</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('agentes')}><span><b>Agentes</b></span><small>o que os bots fazem sozinhos</small></button></section>
          {admin && <section className="v3-folha v3-cq-bloco" aria-label="Manutenção"><header><h2>Manutenção</h2></header><button type="button" className="v3-cq-item" disabled={Boolean(indo)} onClick={() => void recalcular()}><span><b>{indo === 'prio' ? 'Calculando…' : 'Recalcular prioridades'}</b></span><small>pela veiculação</small></button><button type="button" className="v3-cq-item" disabled={Boolean(indo)} onClick={() => void sincronizar()}><span><b>{indo === 'sinc' ? 'Sincronizando…' : 'Sincronizar regras do sistema'}</b></span><small>volta ao código</small></button></section>}
        </aside></div>
      </motion.div>
      {editor && <Construtor regra={editor.regra} C={C} aoFechar={() => setEditor(null)} aoSalvar={() => { setEditor(null); lida.recarregar(); avisar('Regra salva. Vale a partir da próxima mudança.', { ms: 6000 }); }} />}
      {diag && <Diagnostico f={diag} C={C} aoFechar={() => setDiag(null)} aoRetomar={diag.estado === 'pendente' ? () => { retomar(diag); setDiag(null); } : undefined} />}
    </motion.section>
  );
}

// "Por que não rodou?": o servidor simula, sem mexer em nada, o que as regras fariam com esta peça pela captação e pelo status.
function Diagnostico({ f, C, aoFechar, aoRetomar }: { f: A.Falha; C: A.Catalogos; aoFechar: () => void; aoRetomar?: () => void }) {
  const [sim, setSim] = useState<{ cap?: A.Simulacao; st?: A.Simulacao; erro?: string } | null>(null);
  useEffect(() => { let vivo = true; void Promise.all([postar<A.Simulacao>(`${ROTA}&acao=simular`, A.corpoDeSimular(f.item, 'captacao')), postar<A.Simulacao>(`${ROTA}&acao=simular`, A.corpoDeSimular(f.item, 'status'))]).then(([c, s]) => { if (vivo) setSim({ cap: c, st: s }); }).catch((x) => { if (vivo) setSim({ erro: mensagemDe(x) || 'Não foi possível simular.' }); }); return () => { vivo = false; }; }, [f.item]);
  const blocos = sim && !sim.erro ? [A.bloco('Pela captação', sim.cap || {}, C), A.bloco('Pelo status', sim.st || {}, C)] : [];
  return (<Janela titulo="Por que não rodou?" sub={f.titulo || '(sem título)'} aoFechar={aoFechar} pe={<>{aoRetomar && <button type="button" className="v3-botao" onClick={aoRetomar}>Tentar encaminhamento novamente</button>}<button type="button" className="v3-botao" data-tipo="claro" onClick={aoFechar}>Entendi</button></>}>
    <p className="v3-cl-apoio">{f.motivo}</p>{!sim ? <p className="v3-cq-estado">Simulando…</p> : sim.erro ? <p className="v3-aj-erro" role="alert">{sim.erro}</p> : blocos.map((b) => <div key={b.titulo} className="v3-au-diag"><p><b>{b.titulo}</b> <small>{b.contexto}</small></p>
      <p><small>Se aplicam ({b.aplicam.length})</small>{b.aplicam.length ? b.aplicam.map((n) => <span key={n}>{n}</span>) : <span>nenhuma</span>}</p><p><small>Não pegaram esta peça ({b.naoPegaram.length})</small>{b.naoPegaram.length ? b.naoPegaram.map((n) => <span key={n.nome}>{n.nome}: {n.porque}</span>) : <span>nenhuma</span>}</p></div>)}</Janela>);
}
