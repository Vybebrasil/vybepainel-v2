// ONBOARDING (rota `onboarding`; inventário v3/inventario/carteira.md §6): a esteira de entrada de cliente novo ou de
// contrato novo. As fichas das etapas, quem está entrando (primeiro quem pede ação), o checklist e o responsável de cada
// etapa na linha aberta, quanto cada etapa demora, o cartão do Mateus e o editor das etapas. As contas estão em
// regras/onboarding.ts. Mexem: quem administra, o Atendimento e o head do cliente.
import { motion } from 'motion/react';
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import type * as C from '../../regras/clientes.ts';
import { iniciais, pl } from '../../regras/clientes.ts';
import * as O from '../../regras/onboarding.ts';
import { Cadastro } from '../clientes/Cadastro';
import { abrirFicha } from '../clientes/fichaAberta';
import { JanelaDaReuniao } from '../clientes/Reunioes';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import './carteira.css';

const ROTA = '/api/painel?area=carteira';
const acaso = () => Math.random().toString(36).slice(2, 7);

export default function Onboarding() {
  const { estado } = useSessao(), admin = estado.fase === 'dentro' && Boolean(estado.pessoa.admin), hoje = useHoje();
  const lida = useConsulta<O.Dados>(ROTA, { validade: 2 * 60_000 }), cadastro = useConsulta<C.Dados>('/api/painel?area=clientes', { validade: 10 * 60_000 }), d = lida.dados;
  const [f, setF] = useState<O.Filtro>(O.FILTRO_INICIAL), [abertas, setAbertas] = useState<Set<string>>(new Set()), [ajuda, setAjuda] = useState(false), [novo, setNovo] = useState<'' | 'escolher' | 'contrato' | 'cliente'>(''), [escolhido, setEscolhido] = useState(''), [editor, setEditor] = useState<O.Etapa[] | null>(null), [kickoff, setKickoff] = useState<O.Onb | null>(null), [indo, setIndo] = useState(false), [inteira, setInteira] = useState(false);
  const gravar = async (corpo: Record<string, unknown>, aviso: string) => { if (indo) { avisar('Espere a gravação anterior terminar.', { tipo: 'info' }); return false; } setIndo(true);
    try { await pedir(ROTA, { method: 'POST', body: JSON.stringify(corpo) }); avisar(aviso); lida.recarregar(); return true; } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); lida.recarregar(); return false; } finally { setIndo(false); } };
  const abrirLinha = (id: string, abrir = true) => setAbertas((s) => { const x = new Set(s); if (abrir) x.add(id); else x.delete(id); return x; });
  const ligado = Boolean(d?.onboarding?.disponivel), etapas = O.etapasDe(d), cand = O.candidatos(d), podeCadastrar = admin, podeComecar = ligado && (podeCadastrar || cand.length > 0);

  if (!d) return (<section className="v3-fo v3-ca v3-ob" aria-label="Onboarding"><header className="v3-hoje-topo"><div><h1>Onboarding</h1><small>cliente novo ou contrato novo</small></div></header>
    <div className="v3-folha v3-fo-estado">{lida.erro ? <div className="v3-falha" role="alert">{lida.erro.message}<button type="button" className="v3-botao" onClick={lida.recarregar}>Tentar de novo</button></div> : <p className="v3-cq-estado" role="status">Lendo a carteira…</p>}</div></section>);

  const G = O.grupos(d, f), F = O.fichas(d, hoje), L = O.laranja(d), DO = O.deOlho(d, hoje), total = G.agora.length + G.andando.length, andando = inteira ? G.andando : G.andando.slice(0, 10);
  const focar = (id: string) => { setF((x) => ({ ...x, etapa: '', busca: '' })); abrirLinha(id); };
  const agir = (o: O.Onb, faz: ReturnType<typeof O.acao>['faz']) => { if (faz === 'encerrar') void gravar(O.CORPO.encerrar(o.cliente_id), O.AVISO.encerrado); else if (faz === 'reabrir') void gravar(O.CORPO.reabrir(o.cliente_id), O.AVISO.reaberto); else if (faz === 'kickoff') setKickoff(o); else abrirLinha(o.cliente_id); };
  const linhaDe = ({ o, s }: { o: O.Onb; s: O.Situacao }, grupo: string) => { const pode = O.podeMexer(d, o.cliente_id), T = O.trilha(o), A = O.acao(o, s, pode), aberta = abertas.has(o.cliente_id), falta = O.oQueFalta(o, etapas), dono = d.pessoas?.find((p) => String(p.id) === String(o.situacao.atual?.responsavel_id))?.nome || '', travado = !pode || s.tipo === 'encerrado';
    return (<div key={o.cliente_id} className="v3-ca-bloco" data-aberta={aberta || undefined}>
      <div className="v3-ob-lin" role="row" aria-expanded={aberta} onClick={() => abrirLinha(o.cliente_id, !aberta)}>
        <small data-tom={grupo === 'Agora' ? 'perigo' : 'cinza'}>{grupo}</small><span className="v3-ca-cli"><Logo nome={o.cliente} className="v3-cl-foto" /><b>{o.cliente}</b></span>
        <span className="v3-ob-trilha" role="img" aria-label={T.rotulo}>{T.passos.map((p, k) => <i key={k} data-passo={p} />)}</span>
        <span title={falta.length ? `Falta: ${falta.join(' · ')}` : undefined}>{o.situacao.atual?.nome || s.texto}</span><span data-tom={s.tipo === 'parado' ? 'perigo' : s.tipo === 'pronto' ? 'pronto' : undefined}>{O.quando(o, s)}</span>
        <i className="v3-cl-quem" title={dono || 'Sem responsável'}>{dono ? iniciais(dono) : '?'}</i>
        <button type="button" className="v3-ficha" disabled={indo && A.faz !== 'ver'} onClick={(e) => { e.stopPropagation(); agir(o, A.faz); }}>{A.texto}</button>
      </div>
      {aberta && (<div className="v3-ob-det">
        <div className="v3-ob-etapas">{etapas.map((e, k) => { const sit = o.situacao.etapas.find((x) => x.id === e.id), meu = o.etapas?.[e.id]; return (<section key={e.id} aria-label={e.nome} data-vez={o.situacao.atual?.id === e.id || undefined}>
          <header><b>{k + 1} · {e.nome}</b><small className="v3-num">{sit?.feitos ?? 0}/{sit?.total ?? e.itens.length}</small></header>
          <label><small>Responsável</small><select className="v3-fo-sel" disabled={travado || indo} value={String(meu?.responsavel_id || sit?.responsavel_id || '')} onChange={(ev) => void gravar(O.CORPO.responsavel(o.cliente_id, e.id, ev.target.value), O.AVISO.responsavel)}><option value="">Sem responsável</option>{(d.pessoas || []).map((p) => <option key={p.id} value={String(p.id)}>{p.nome}</option>)}</select></label>
          {!e.itens.length ? <p className="v3-cl-apoio">Etapa sem itens.</p> : e.itens.map((i) => { const m = meu?.feitos?.[i.id]; return <label key={i.id} className="v3-ob-item"><input type="checkbox" checked={Boolean(m)} disabled={travado || indo} onChange={(ev) => void gravar(O.CORPO.marcar(o.cliente_id, e.id, i.id, ev.target.checked), O.AVISO.marcado(ev.target.checked))} /><span>{i.texto}{m && <small> · {O.feitoPor(m)}</small>}</span></label>; })}</section>); })}</div>
        <p className="v3-fo-acoes">{pode ? (<>{s.tipo !== 'encerrado' && <button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={() => setKickoff(o)}>Reunião de kickoff</button>}<button type="button" className="v3-ficha" onClick={() => { abrirFicha(o.cliente, 'onboarding'); irPara('clientes'); }}>Questionário com o cliente</button></>) : <small className="v3-cl-apoio">{O.AVISO.soQuem}</small>}
          <button type="button" className="v3-ficha" onClick={() => { abrirFicha(o.cliente); irPara('clientes'); }}>Ficha</button>
          {pode && s.tipo !== 'encerrado' && <button type="button" className="v3-ficha" disabled={indo} title={s.tipo === 'pronto' ? undefined : 'Ainda há itens por marcar'} onClick={() => void gravar(O.CORPO.encerrar(o.cliente_id), O.AVISO.encerrado)}>Encerrar onboarding</button>}</p>
      </div>)}
    </div>); };

  return (
    <motion.section className="v3-fo v3-ca v3-ob" variants={cascata()} initial="fora" animate="dentro" aria-label="Onboarding">
      <motion.header className="v3-hoje-topo" variants={chega}><div><h1>Onboarding</h1><small>{O.frase(d)}</small></div>
        <div className="v3-hoje-topo-lado"><input type="search" className="v3-fo-busca" placeholder="Buscar cliente" aria-label="Buscar cliente em onboarding" maxLength={60} value={f.busca} onChange={(e) => setF((x) => ({ ...x, busca: e.target.value }))} />
          <button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda((v) => !v)}>Como funciona</button>
          {podeComecar && <button type="button" className="v3-botao" data-tipo="claro" aria-expanded={Boolean(novo)} onClick={() => setNovo((v) => (v ? '' : 'escolher'))}>Novo onboarding</button>}</div></motion.header>

      <motion.div className="v3-ca-main v3-ob-main" variants={chega}>
        {lida.erro && <div className="v3-falha" role="alert">Não deu para atualizar: {lida.erro.message}<button type="button" className="v3-botao" onClick={lida.recarregar}>Tentar de novo</button></div>}
        {novo && novo !== 'cliente' && (<section className="v3-folha v3-ob-novo" aria-label="Começar um onboarding"><b>Começar um onboarding</b>
          {novo === 'escolher' ? (<div>{podeCadastrar && <button type="button" className="v3-ob-caminho" onClick={() => setNovo('cliente')}><b>Cliente novo</b><small>Cadastra o cliente e já abre a esteira, o questionário e o kickoff.</small></button>}
            {cand.length > 0 && <button type="button" className="v3-ob-caminho" onClick={() => { setEscolhido(cand[0].id); setNovo('contrato'); }}><b>Contrato novo</b><small>Cliente da casa que renovou ou fechou um serviço novo: a esteira começa do zero.</small></button>}</div>)
            : (<div><label><small>Cliente que fechou contrato novo</small><select className="v3-fo-sel" value={escolhido} onChange={(e) => setEscolhido(e.target.value)}>{cand.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
              <button type="button" className="v3-botao" onClick={() => setNovo('')}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={indo || !escolhido} onClick={async () => { if (await gravar(O.CORPO.iniciar(escolhido, true), O.AVISO.contrato)) { setNovo(''); abrirLinha(escolhido); } }}>Começar a esteira</button></div>)}</section>)}
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><ol className="v3-cl-pauta">{etapas.map((e) => <li key={e.id}><b>{e.nome}</b>{e.itens.length ? `: ${e.itens.map((i) => i.texto).join(' · ')}` : ''}</li>)}</ol><p>{O.COMO_FUNCIONA}</p></div>}
        <div className="v3-ob-fichas" role="group" aria-label="Filtrar pela etapa">{F.etapas.map((e) => <button key={e.id} type="button" className="v3-folha v3-fo-num" aria-pressed={f.etapa === e.id} onClick={() => setF((x) => ({ ...x, etapa: x.etapa === e.id ? '' : e.id }))}><small>{e.numero} {e.nome}</small><b className="v3-num">{e.n}</b><span data-tom={e.tom || undefined}>{e.sub}</span></button>)}
          <button type="button" className="v3-folha v3-fo-num" aria-pressed={f.encerrados} disabled={!F.concluidos.tem} title={F.concluidos.tem ? undefined : 'Nenhum onboarding encerrado ainda'} onClick={() => setF((x) => ({ ...x, encerrados: !x.encerrados }))}><small>{F.concluidos.nome}</small><b className="v3-num">{F.concluidos.n}</b><span>{F.concluidos.sub}</span></button></div>
        <section className="v3-folha v3-ca-folha" aria-label="Clientes em entrada"><div className="v3-fl-cab"><h2>{pl(total, 'cliente em entrada', 'clientes em entrada')}{total > 1 && <small> · o parado há mais tempo primeiro</small>}</h2>
          {(f.etapa || f.busca) && <button type="button" className="v3-ficha" onClick={() => setF((x) => ({ ...x, etapa: '', busca: '' }))}>Ver todos</button>}</div>
          {!ligado ? <div className="v3-vazio"><b>O onboarding ainda não está disponível</b><span>Quando estiver, quem está entrando aparece aqui.{admin && d.onboarding?.migracao ? ` Falta aplicar a migração ${d.onboarding.migracao} no banco.` : ''}</span></div>
            : !total && !G.encerrados.length ? <div className="v3-vazio"><b>{f.etapa || f.busca ? 'Nenhum cliente neste filtro' : 'Nenhum cliente em entrada'}</b>{!(f.etapa || f.busca) && <span>Cliente novo ou contrato novo de um cliente da casa abre a esteira.</span>}</div> : (
            <div className="v3-ca-lista" role="table" aria-label="Clientes em entrada"><div className="v3-ob-lin v3-ca-cab" aria-hidden="true"><span /><span>Cliente</span><span>Etapas</span><span>Agora</span><span>Parado</span><span>Quem</span><span /></div>
              {G.agora.map((x, k) => linhaDe(x, k ? '' : 'Agora'))}{andando.map((x, k) => linhaDe(x, k ? '' : 'Andando'))}
              {G.andando.length > andando.length && <button type="button" className="v3-dm-link" onClick={() => setInteira(true)}>+ {pl(G.andando.length - andando.length, 'cliente andando', 'clientes andando')} · mostrar</button>}
              {G.encerrados.map((x, k) => linhaDe(x, k ? '' : 'Encerrados'))}</div>)}
        </section>
        {ligado && <section className="v3-folha v3-ca-folha v3-ob-demora" aria-label="Quanto cada etapa demora"><div className="v3-fl-cab"><h2>Quanto cada etapa demora</h2><small>média de quem já passou, em dias</small></div>
          <div>{O.demora(d).map((l) => <div key={l.id} className="v3-ob-dem"><b className="v3-num">{l.numero}</b><span><b>{l.nome}</b>{l.itens && <small>{l.itens}</small>}</span><i><i data-tom={l.tom || undefined} style={{ width: `${l.pct}%` }} /></i><span className="v3-num" data-tom={l.tom || undefined}>{l.texto}</span><small>{l.agora}</small></div>)}</div>
          <p className="v3-cl-pe"><b>De olho</b><span>{DO.tempo}</span><button type="button" onClick={() => setF((x) => ({ ...x, encerrados: true }))}>{DO.concluidos}</button>{DO.maisParado ? <button type="button" data-tom="perigo" onClick={() => focar(DO.maisParado)}>{DO.parados}</button> : <span>{DO.parados}</span>}</p></section>}
      </motion.div>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        {L.caso === 'desligado' || L.caso === 'calmo' || (L.caso === 'ninguem' && !podeComecar) ? <section className="v3-folha v3-cq-bloco"><header><h2>{L.caso === 'ninguem' ? 'Ninguém entrando agora.' : L.titulo}</h2></header><p className="v3-cq-estado">{L.caso === 'ninguem' ? 'Quando um cliente novo entrar, a esteira aparece aqui.' : L.apoio}</p></section> : (
          <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>Mateus · {L.rotulo}</small><div className="v3-guia-frase">{L.numero && <b className="v3-guia-num v3-num">{L.numero}</b>}<b>{L.titulo}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
            <span className="v3-fl-botoes">{L.caso === 'ninguem' ? <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setNovo('escolher')}>Novo onboarding</button> : <>
              <button type="button" className="v3-botao" data-tipo="claro" onClick={() => { const o = O.abertos(d).find((x) => x.cliente_id === L.alvo); if (o && L.botao === 'Marcar o kickoff' && O.podeMexer(d, o.cliente_id)) setKickoff(o); else if (L.alvo) focar(L.alvo); }}>{L.botao}</button>
              {L.caso === 'parado' && <button type="button" className="v3-botao" onClick={() => { const o = O.abertos(d).find((x) => x.cliente_id === L.alvo); if (o) { abrirFicha(o.cliente); irPara('clientes'); } }}>Abrir a ficha</button>}</>}</span></div></div>)}
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>
          {d.pode?.etapas && <button type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => setEditor(etapas.map((e) => ({ ...e, itens: e.itens.map((i) => ({ ...i })) })))}><span><b>Configurar as etapas</b></span><small>quem administra</small></button>}
          <button type="button" className="v3-cq-item" onClick={() => irPara('reunioes')}><span><b>Reuniões</b></span><small>kickoffs marcados</small></button>
          <button type="button" className="v3-cq-item" role="switch" aria-checked={f.encerrados} onClick={() => setF((x) => ({ ...x, encerrados: !x.encerrados }))}><span><b>{f.encerrados ? 'Esconder encerrados' : 'Ver encerrados'}</b></span><small>{O.encerrados(d).length}</small></button></section>
        {!podeComecar && ligado && <p className="v3-cl-apoio">Só quem administra, o Atendimento e os heads começam um onboarding.</p>}
      </motion.aside>

      {novo === 'cliente' && cadastro.dados && <Cadastro l={null} d={cadastro.dados} aoFechar={() => setNovo('')} aoGravar={(_nome, id) => { cadastro.recarregar(); if (id) void gravar(O.CORPO.iniciar(id, false), O.AVISO.novo).then((ok) => { if (ok) abrirLinha(id); }); }} />}
      {kickoff && <JanelaDaReuniao l={{ id: kickoff.cliente_id, nome: kickoff.cliente } as C.Linha} d={{}} r={null} hoje={hoje} inicial={{ tipo: 'onboarding', titulo: `Kickoff - ${kickoff.cliente}`, pauta: '' }} aoFechar={() => setKickoff(null)} aoGravar={() => lida.recarregar()} />}
      {editor && <Editor etapas={editor} padrao={d.etapas_padrao || []} aoFechar={() => setEditor(null)} aoSalvar={async (e) => { if (await gravar(O.CORPO.etapas(e), O.AVISO.etapas)) setEditor(null); }} indo={indo} />}
    </motion.section>
  );
}

// O editor das etapas da esteira: nomes, ordem e itens. Se a gravação falha, a janela fica aberta com o que foi escrito.
function Editor({ etapas, padrao, aoFechar, aoSalvar, indo }: { etapas: O.Etapa[]; padrao: O.Etapa[]; aoFechar: () => void; aoSalvar: (e: O.Etapa[]) => void; indo: boolean }) {
  const [l, setL] = useState(etapas), [erro, setErro] = useState('');
  const mover = <T,>(lista: T[], k: number, para: number) => { const x = [...lista]; if (para < 0 || para >= x.length) return x; [x[k], x[para]] = [x[para], x[k]]; return x; };
  const daEtapa = (k: number, v: Partial<O.Etapa>) => setL((x) => x.map((e, n) => (n === k ? { ...e, ...v } : e)));
  const salvar = () => { const r = O.recusaDasEtapas(l); if (r) { setErro(r); return; } setErro(''); aoSalvar(l); };
  return (
    <Janela titulo="Etapas do onboarding" sub="configurar as etapas da esteira" largura={640} aoFechar={aoFechar} pe={<>{padrao.length > 0 && <button type="button" className="v3-botao" onClick={() => setL(padrao.map((e) => ({ ...e, itens: e.itens.map((i) => ({ ...i })) })))}>Voltar ao padrão</button>}<button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={indo} onClick={salvar}>{indo ? 'Salvando…' : 'Salvar etapas'}</button></>}>
      <div className="v3-ob-editor">{l.map((e, k) => (<section key={e.id}>
        <p><input aria-label={`Nome da etapa ${k + 1}`} maxLength={40} value={e.nome} onChange={(ev) => daEtapa(k, { nome: ev.target.value })} /><button type="button" className="v3-ficha" aria-label="Subir a etapa" disabled={k === 0} onClick={() => setL((x) => mover(x, k, k - 1))}>↑</button><button type="button" className="v3-ficha" aria-label="Descer a etapa" disabled={k === l.length - 1} onClick={() => setL((x) => mover(x, k, k + 1))}>↓</button><button type="button" className="v3-ficha" aria-label="Tirar a etapa" disabled={l.length === 1} onClick={() => setL((x) => x.filter((_, n) => n !== k))}>×</button></p>
        {e.itens.map((i, n) => <p key={i.id} data-item=""><input aria-label={`Item ${n + 1} de ${e.nome}`} maxLength={120} value={i.texto} onChange={(ev) => daEtapa(k, { itens: e.itens.map((x, m) => (m === n ? { ...x, texto: ev.target.value } : x)) })} /><button type="button" className="v3-ficha" aria-label="Subir o item" disabled={n === 0} onClick={() => daEtapa(k, { itens: mover(e.itens, n, n - 1) })}>↑</button><button type="button" className="v3-ficha" aria-label="Tirar o item" onClick={() => daEtapa(k, { itens: e.itens.filter((_, m) => m !== n) })}>×</button></p>)}
        <button type="button" className="v3-dm-link" disabled={e.itens.length >= 15} onClick={() => daEtapa(k, { itens: [...e.itens, { id: O.novoId('item', acaso()), texto: 'Novo item' }] })}>+ Item</button></section>))}
        <button type="button" className="v3-dm-link" disabled={l.length >= 12} onClick={() => setL((x) => [...x, { id: O.novoId('etapa', acaso()), nome: 'Nova etapa', itens: [] }])}>+ Etapa</button>
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}<p className="v3-cl-apoio">{O.NOTA_DO_EDITOR}</p></div>
    </Janela>);
}
