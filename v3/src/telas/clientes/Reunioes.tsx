// AS ABAS REUNIÕES E ONBOARDING DA FICHA (inventário clientes-ficha.md §7): a reunião em foco com pauta, ata, o que o
// VYBES tirou dela e a gravação; a pauta sugerida; as outras reuniões; o questionário de entrada. As contas estão em
// regras/reunioes.ts e a gravação em dados/gravacao.ts. Quem mexe: a administração, os sócios e o head do cliente.
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { buscar, pedir, useConsulta } from '../../dados/api';
import { gravarReuniao, pararGravacao, useGravacao } from '../../dados/gravacao';
import { atualizarPecas } from '../../dados/pecas';
import { chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as C from '../../regras/clientes.ts';
import * as R from '../../regras/reunioes.ts';
import { trocarAba } from './fichaAberta';

const ROTA = '/api/painel?area=reunioes';
export const chaveDasReunioes = (id: string) => `${ROTA}&cliente=${encodeURIComponent(id)}`;
export const useReunioes = (id: string) => useConsulta<R.Dados>(id ? chaveDasReunioes(id) : null, { validade: 2 * 60_000 });
const postar = <T,>(corpo: Record<string, unknown>) => pedir<T>(ROTA, { method: 'POST', body: JSON.stringify(corpo) });
const copiar = async (texto: string, ok: string, falha: string) => { try { await navigator.clipboard.writeText(texto); avisar(ok); } catch { avisar(falha, { tipo: 'info', ms: 6000 }); } };
const SemFicha = ({ texto }: { texto: string }) => <section className="v3-folha v3-cl-leitura"><div className="v3-vazio"><b>Este cliente ainda não tem ficha própria</b><span>{texto}</span></div></section>;

export function Reunioes({ l, hoje, aoMarcar }: { l: C.Linha; hoje: string; aoMarcar: () => void }) {
  const lido = useReunioes(l.id), d = lido.dados, g = useGravacao();
  const [clicada, setClicada] = useState(''), [janela, setJanela] = useState<{ id: string } | null>(null), [tudo, setTudo] = useState(false);
  useEffect(() => { setClicada(''); setTudo(false); }, [l.nome]);
  if (!l.id) return <SemFicha texto="Crie a ficha para registrar reuniões." />;
  if (!d) return <section className="v3-folha v3-cl-leitura">{lido.erro ? <div className="v3-falha" role="alert">Não consegui ler as reuniões: {lido.erro.message}<button type="button" className="v3-botao" onClick={lido.recarregar}>Tentar de novo</button></div> : <p className="v3-cq-estado" role="status">Lendo as reuniões…</p>}</section>;
  const o = R.ordem(d.reunioes, hoje), foco = R.emFoco(o, clicada), pode = Boolean(d.pode), gravandoAqui = g?.clienteId === l.id, L = R.laranja(d, hoje, l.proxima, gravandoAqui), S = R.saidas(d), outras = o.todas.filter((r) => r.id !== foco?.id);
  const recarregar = () => void buscar(chaveDasReunioes(l.id));
  const copiarPauta = () => void copiar(R.pautaParaCopiar(d.pauta), 'Pauta copiada.', 'Não consegui copiar. Abra Nova reunião: a pauta já vem preenchida.');
  return (<>
    <motion.div className="v3-cl-col" variants={chega}>
      {foco && (<section className="v3-folha v3-cl-bloco2" aria-label="Reunião em foco">
        <div className="v3-fl-cab"><h2>{foco.titulo || 'Reunião'} <small>· {R.nomeDoTipo(d, foco.tipo).toLowerCase()}</small></h2><small>{R.porExtenso(foco.data)} {R.quemEstava(foco).map((x, k) => <i key={k} className="v3-cl-quem">{x}</i>)}</small></div>
        <div className="v3-cl-reu"><div><h3>Pauta</h3>{R.itensDaPauta(foco.pauta).length ? <ul>{R.itensDaPauta(foco.pauta).map((p, k) => <li key={k}>{p}</li>)}</ul> : <p className="v3-cl-apoio">Sem pauta escrita.</p>}</div>
          <div><h3>Ata</h3>{foco.ata ? <p className="v3-cl-texto">{foco.ata}</p> : <p className="v3-cl-apoio">Ainda sem ata.</p>}</div></div>
        {(foco.sugestoes || foco.transcricao || foco.estado === 'transcricao_falhou') && (<details className="v3-cl-tirou" open={R.pendentes(foco).length > 0}><summary>O que o VYBES tirou da reunião{foco.sugestoes?.demandas?.length ? ` · ${C.pl(foco.sugestoes.demandas.length, 'demanda sugerida', 'demandas sugeridas')}` : ''}</summary>
          <Sugestoes key={foco.id} r={foco} pode={pode} aoGravar={recarregar} />
          {foco.transcricao && <><h3>Transcrição</h3><p className="v3-cl-texto">{tudo ? foco.transcricao : foco.transcricao.slice(0, 4000)}</p>{foco.transcricao.length > 4000 && <button type="button" className="v3-dm-link" onClick={() => setTudo((v) => !v)}>{tudo ? 'mostrar menos' : 'ver a transcrição inteira'}</button>}</>}</details>)}
        <p className="v3-cl-pe"><span>{R.gravacao(foco, g?.reuniaoId === foco.id)}</span>
          {foco.gravacao ? <a className="v3-ficha" href={R.linkDaGravacao(foco)} target="_blank" rel="noopener noreferrer">Ouvir a gravação ↗</a> : pode && g?.reuniaoId !== foco.id && <button type="button" className="v3-ficha" disabled={Boolean(g)} title={g ? 'Já tem uma gravação em andamento' : undefined} onClick={() => void gravarReuniao(l.id, foco.id, foco.titulo || `Reunião - ${l.nome}`)}>Gravar</button>}
          {pode && <button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={() => setJanela({ id: foco.id })}>Editar a ata</button>}</p>
      </section>)}
      {(d.pauta || []).length > 0 && <section className="v3-folha v3-cl-bloco2" aria-label="Pauta sugerida"><div className="v3-fl-cab"><h2>Pauta sugerida para a próxima</h2><small>o VYBES monta com o que ficou aberto</small></div><ol className="v3-cl-pauta">{d.pauta!.map((p, k) => <li key={k}>{p}</li>)}</ol></section>}
    </motion.div>
    <motion.div className="v3-cl-col" variants={chega}>
      {L.caso === 'calmo' ? <section className="v3-folha v3-cl-bloco2"><div className="v3-fl-cab"><h2>{L.titulo}</h2></div><p className="v3-fl-apoio">{L.apoio}</p></section> : (
        <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>Mateus · {L.rotulo}</small><div className="v3-guia-frase">{L.numero && <b className="v3-guia-num v3-num">{L.numero}</b>}<b>{L.titulo}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
          <span className="v3-fl-botoes">{L.caso === 'gravando' && <button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(g?.enviando)} onClick={() => void pararGravacao()}>Parar e salvar</button>}
            {L.caso === 'sugeridas' && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setClicada(L.alvo!)}>Conferir</button>}
            {L.caso === 'ata' && pode && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setJanela({ id: L.alvo! })}>Escrever a ata</button>}
            {L.caso === 'nenhuma' && pode && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setJanela({ id: '' })}>Nova reunião</button>}
            {L.caso === 'proxima' && pode && <button type="button" className="v3-botao" data-tipo="claro" onClick={aoMarcar}>Marcar reunião</button>}
            {(L.caso === 'nenhuma' || L.caso === 'proxima') && (d.pauta || []).length > 0 && <button type="button" className="v3-botao" onClick={copiarPauta}>Copiar a pauta</button>}</span></div></div>)}
      <section className="v3-folha v3-cl-bloco2" aria-label="Outras reuniões"><div className="v3-fl-cab"><h2>{o.futuras.some((r) => r.id !== foco?.id) ? 'Outras reuniões' : 'Reuniões anteriores'}</h2><small>{C.pl(o.todas.length, 'registrada', 'registradas')} {pode && <button type="button" className="v3-dm-link" aria-haspopup="dialog" onClick={() => setJanela({ id: '' })}>nova reunião</button>}</small></div>
        {!outras.length ? <p className="v3-cq-estado">{foco ? `Só a de ${R.porExtenso(foco.data).split(' de ')[1]}, por enquanto.` : 'Nenhuma reunião registrada ainda. Cada reunião fica aqui, com a pauta, a ata e a gravação.'}</p>
          : <ul className="v3-cl-venc">{outras.map((r) => { const e = R.estadoDaLinha(r, hoje); return <li key={r.id}><button type="button" title="Ver a pauta e a ata" onClick={() => setClicada(r.id)}><small className="v3-num" data-tom="cinza">{R.ddmmaaaa(r.data)}</small><span><b>{r.titulo || 'Reunião'}</b> · {R.nomeDoTipo(d, r.tipo).toLowerCase()}</span><em data-tom={e.tom}>{e.texto}</em></button></li>; })}</ul>}</section>
    </motion.div>
    <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
      <section className="v3-folha v3-cq-bloco"><header><h2>Tipos de reunião</h2></header><p className="v3-cq-estado">Rotina com o cliente, onboarding / kickoff, alinhamento, comercial e interna.</p></section>
      <section className="v3-folha v3-cq-bloco" aria-label="O que sai de uma reunião"><header><h2>O que sai de uma reunião</h2></header>
        <div className="v3-cq-item"><span><b>Demandas sugeridas</b></span><small>{S.sugeridas}</small></div>
        <div className="v3-cq-item"><span><b>Gravações no Drive</b></span><small>{S.gravadas}</small>{C.linkValido(l.acesso?.drive) && <a href={String(l.acesso!.drive)} target="_blank" rel="noopener noreferrer">pasta ↗</a>}</div></section>
    </motion.aside>
    {janela && <JanelaDaReuniao key={janela.id || 'nova'} l={l} d={d} r={o.todas.find((x) => x.id === janela.id) || null} hoje={hoje} aoFechar={() => setJanela(null)} aoGravar={(id) => { recarregar(); if (id) setClicada(id); }} />}
  </>);
}

// O que o bot tirou da reunião: resumo, decisões e as demandas sugeridas, para conferir e cadastrar em Solicitações.
function Sugestoes({ r, pode, aoGravar }: { r: R.Reuniao; pode: boolean; aoGravar: () => void }) {
  const s = r.sugestoes, [linhas, setLinhas] = useState<(R.Sugerida & { marcada: boolean; ja: boolean })[]>(() => (s?.demandas || []).map((x) => ({ ...x, ja: R.jaCadastrada(r, x), marcada: !R.jaCadastrada(r, x) }))), [indo, setIndo] = useState(false);
  if (!s) return r.estado === 'transcricao_falhou' ? <p className="v3-cl-apoio">O bot não conseguiu transcrever esta gravação. Escreva a ata à mão.</p> : null;
  const mudar = (k: number, v: Partial<R.Sugerida & { marcada: boolean }>) => setLinhas((l) => l.map((x, n) => (n === k ? { ...x, ...v } : x))), ja = linhas.filter((x) => x.ja).length;
  const cadastrar = async () => { const marcadas = linhas.filter((x) => x.marcada && !x.ja); if (!marcadas.length) { avisar('Marque ao menos uma demanda.', { tipo: 'info' }); return; }
    if ((await perguntar({ titulo: `Cadastrar ${C.pl(marcadas.length, 'demanda', 'demandas')} em Solicitações para este cliente?`, confirmar: 'Cadastrar' })) === null) return; setIndo(true);
    try { await postar(R.corpoDasDemandas(r.id, marcadas.map(({ marcada: _m, ja: _j, ...resto }) => resto))); avisar(`${C.pl(marcadas.length, 'demanda cadastrada', 'demandas cadastradas')} em Solicitações.`, { ms: 5000 }); aoGravar(); void atualizarPecas(); } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); } finally { setIndo(false); } };
  return (<div className="v3-cl-sug">
    {s.resumo && <p className="v3-cl-texto">{s.resumo}</p>}
    {(s.decisoes || []).length > 0 && <><h3>Decisões</h3><ul>{s.decisoes!.map((x, k) => <li key={k}>{x}</li>)}</ul></>}
    <h3>Demandas sugeridas</h3>
    {!linhas.length ? <p className="v3-cl-apoio">Nenhuma demanda sugerida.</p> : linhas.map((x, k) => (<div key={k} className="v3-cl-suglin"><input type="checkbox" aria-label={`Cadastrar ${x.titulo}`} checked={x.ja || x.marcada} disabled={x.ja || !pode} onChange={(e) => mudar(k, { marcada: e.target.checked })} />
      <input aria-label="Título" maxLength={200} value={x.titulo} disabled={x.ja || !pode} onChange={(e) => mudar(k, { titulo: e.target.value })} /><input aria-label="Formato" maxLength={60} placeholder="formato" value={x.formato || ''} disabled={x.ja || !pode} onChange={(e) => mudar(k, { formato: e.target.value })} />
      <input type="date" aria-label="Prazo" value={x.prazo || ''} disabled={x.ja || !pode} onChange={(e) => mudar(k, { prazo: e.target.value || null })} /><small>{x.ja ? '✓ cadastrada' : x.responsavel ? `sugestão: ${x.responsavel}` : ''}</small></div>))}
    {ja > 0 && <p className="v3-cl-apoio">{C.pl(ja, 'demanda já cadastrada', 'demandas já cadastradas')}.</p>}
    {pode && linhas.some((x) => !x.ja) && <button type="button" className="v3-botao" data-tipo="claro" disabled={indo} onClick={() => void cadastrar()}>{indo ? 'Cadastrando…' : 'Cadastrar as marcadas em Solicitações'}</button>}
  </div>);
}

export function JanelaDaReuniao({ l, d, r, hoje, inicial, aoFechar, aoGravar }: { l: C.Linha; d: R.Dados; r: R.Reuniao | null; hoje: string; inicial?: Partial<R.Form>; aoFechar: () => void; aoGravar: (id?: string) => void }) {
  const [f, setF] = useState<R.Form>(() => R.formDe(r, d, hoje, inicial)), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), g = useGravacao(), p = (v: Partial<R.Form>) => setF((x) => ({ ...x, ...v }));
  const salvar = async (gravar: boolean) => { setErro(''); setIndo(true);
    try { const resp = await postar<{ reuniao?: { id: string } }>(R.corpoDaReuniao(l.id, f)); avisar('Reunião salva.'); aoGravar(resp.reuniao?.id); aoFechar(); if (gravar && resp.reuniao?.id) void gravarReuniao(l.id, resp.reuniao.id, f.titulo.trim() || `Reunião - ${l.nome}`); } catch (e) { setErro(mensagemDe(e)); } finally { setIndo(false); } };
  return (
    <Janela titulo={`${r ? 'Ata da reunião' : 'Nova reunião'} · ${l.nome}`} sub={r ? 'Escreva a ata durante ou depois da reunião.' : 'Salve e grave: o áudio vai para a pasta Reuniões do cliente no Drive, e o VYBES devolve a transcrição, o resumo e as demandas sugeridas na ficha.'} largura={640} aoFechar={aoFechar}>
      <form className="v3-fo-form" onSubmit={(e: FormEvent) => { e.preventDefault(); void salvar(false); }}>
        <div><label><b>Tipo</b><select value={f.tipo} onChange={(e) => p({ tipo: e.target.value })}>{Object.entries(d.tipos || R.TIPOS_PADRAO).map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}</select></label><label><b>Data</b><input type="date" value={f.data} onChange={(e) => p({ data: e.target.value })} /></label></div>
        <label><b>Título</b><input data-foco="" maxLength={160} placeholder="Ex.: Entrada da Lil" value={f.titulo} onChange={(e) => p({ titulo: e.target.value })} /></label>
        <label><b>Participantes</b><input maxLength={600} placeholder="Quem estava" value={f.participantes} onChange={(e) => p({ participantes: e.target.value })} /></label>
        <label><b>Pauta</b><textarea rows={5} maxLength={6000} value={f.pauta} onChange={(e) => p({ pauta: e.target.value })} /><small className="v3-cl-apoio">Sugerida com o que o sistema sabe do cliente. Edite à vontade.</small></label>
        <label><b>Ata</b><textarea rows={10} maxLength={60000} placeholder="O que foi falado, o que ficou decidido, próximos passos e responsáveis" value={f.ata} onChange={(e) => p({ ata: e.target.value })} /></label>
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button>{!r?.gravacao && <button type="button" className="v3-botao" disabled={indo || Boolean(g)} title={g ? 'Já tem uma gravação em andamento' : undefined} onClick={() => void salvar(true)}>Salvar e gravar</button>}<button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar'}</button></p>
      </form>
    </Janela>);
}

export function Onboarding({ l, aoCadastro }: { l: C.Linha; aoCadastro: () => void }) {
  const lido = useReunioes(l.id), d = lido.dados, [soFaltam, setSoFaltam] = useState(false), [janela, setJanela] = useState(false);
  if (!l.id) return <SemFicha texto="Crie a ficha do cliente para fazer o onboarding." />;
  if (!d) return <section className="v3-folha v3-cl-leitura">{lido.erro ? <div className="v3-falha" role="alert">Não consegui ler o questionário: {lido.erro.message}</div> : <p className="v3-cq-estado" role="status">Lendo o onboarding…</p>}</section>;
  const Q = R.questionario(d), L = R.laranjaDoOnboarding(Q), pode = Boolean(d.pode), faltam = Q.total - Q.feitas;
  const mandarLink = async () => { if ((await perguntar({ titulo: 'Gerar o link do onboarding para o cliente?', texto: 'Se já existir um link, o anterior deixa de valer.', confirmar: 'Gerar o link' })) === null) return;
    try { const r = await postar<{ url: string }>({ acao: 'link-onboarding', cliente: l.id }); try { await navigator.clipboard.writeText(r.url); avisar('Link copiado. Vale por 30 dias.', { ms: 6000 }); } catch { await perguntar({ titulo: 'Copie o link do onboarding (vale por 30 dias)', campo: { valor: r.url }, confirmar: 'Pronto' }); } } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); } };
  return (<>
    <motion.section className="v3-folha v3-cl-leitura v3-cl-onb" variants={chega} aria-label="Questionário de entrada">
      <div className="v3-fl-cab"><h2>Questionário de entrada · {Q.feitas} de {Q.total} respondidas</h2><small>{Q.ultima ? `última vez em ${Q.ultima} ` : ''}{Q.feitas > 0 && faltam > 0 && <button type="button" className="v3-dm-link" onClick={() => setSoFaltam((v) => !v)}>{soFaltam ? `ver as ${Q.total}` : `só as ${faltam} que faltam`}</button>}</small></div>
      {!Q.total ? <div className="v3-vazio"><b>O questionário ainda não tem perguntas</b><span>As perguntas chegam do servidor quando o onboarding estiver ligado.</span></div> : Q.partes.map((p) => (<section key={p.secao} aria-label={p.nome}><header><h3>{p.nome}</h3><small>{p.feitas} de {p.total}</small></header>
        <dl>{p.itens.filter((i) => !soFaltam || !i.resposta).map((i) => <div key={i.chave}><dt>{i.resposta ? '✓ ' : ''}{i.rotulo}</dt><dd data-tom={i.resposta ? undefined : 'cinza'}>{i.resposta || 'sem resposta'}</dd></div>)}</dl></section>))}
    </motion.section>
    <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
      {L.completo ? <section className="v3-folha v3-cq-bloco"><header><h2>{L.titulo}</h2></header><p className="v3-cq-estado">{L.apoio}</p>{pode && <button type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => setJanela(true)}><span><b>Rever as respostas</b></span></button>}</section> : (
        <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>Mateus · {L.rotulo}</small><div className="v3-guia-frase"><b className="v3-guia-num v3-num">{L.numero}</b><b>{L.titulo}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
          {pode && <span className="v3-fl-botoes"><button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setJanela(true)}>Preencher agora</button><button type="button" className="v3-botao" onClick={() => void mandarLink()}>Mandar o link</button></span>}</div></div>)}
      <section className="v3-folha v3-cq-bloco"><header><h2>Para onde vai cada coisa</h2></header><p className="v3-cq-estado">As respostas ficam aqui e alimentam o cérebro do cliente. Empresa, responsável e canais vão para o Cadastro; os acessos, para o cofre.</p></section>
      <section className="v3-folha v3-cq-bloco" aria-label="Por parte"><header><h2>Por parte</h2><small>{C.pl(Q.total, 'pergunta', 'perguntas')}</small></header>{Q.partes.map((p) => <div key={p.secao} className="v3-cq-item v3-cl-barra2"><span><b>{p.nome}</b><i style={{ width: `${p.total ? (p.feitas / p.total) * 100 : 0}%` }} /></span><small className="v3-num">{p.feitas} / {p.total}</small></div>)}</section>
      <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => trocarAba('cadastro')}><span><b>Cadastro</b></span><small>{l.cadastro ? `${l.cadastro.feitos} de ${l.cadastro.total} campos` : 'empresa, responsável e canais'}</small></button><button type="button" className="v3-cq-item" onClick={() => trocarAba('resumo')}><span><b>Acessos</b></span><small>links, senhas e painel</small></button></section>
    </motion.aside>
    {janela && <Questionario l={l} d={d} aoFechar={() => setJanela(false)} aoCadastro={() => { setJanela(false); aoCadastro(); }} />}
  </>);
}

// O questionário preenchido junto com o cliente. Os acessos vão direto para o cofre e não voltam para esta tela.
function Questionario({ l, d, aoFechar, aoCadastro }: { l: C.Linha; d: R.Dados; aoFechar: () => void; aoCadastro: () => void }) {
  const Q = R.questionario(d), [resp, setResp] = useState<Record<string, string>>(() => Object.fromEntries((d.questoes || []).map((q) => [q.chave, String(d.onboarding?.respostas?.[q.chave] || '')]))), [acessos, setAcessos] = useState<Record<string, string>>({}), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const salvar = async (e: FormEvent) => { e.preventDefault(); setErro(''); setIndo(true);
    try { const r = await postar<{ acessos_recebidos?: number; marcados?: number; regras_novas?: number }>(R.corpoDoQuestionario(l.id, resp, acessos)); setAcessos({}); avisar(R.avisoDoQuestionario(r), { ms: 7000 }); void buscar(chaveDasReunioes(l.id)); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (
    <Janela titulo={`Questionário de ${l.nome}`} sub="Onboarding" largura={720} aoFechar={aoFechar}>
      <form className="v3-fo-form v3-cl-quest" onSubmit={salvar}>
        <p className="v3-cl-apoio">Preencha junto com o cliente. As respostas vão para a ficha, para a memória do VYBES, para o Augusto e para os chats do Claude; o "O que nunca fazer" vira regra do cliente. Empresa, responsável e canais ficam no <button type="button" className="v3-dm-link" onClick={aoCadastro}>cadastro</button>.</p>
        {Q.partes.map((p) => (<fieldset key={p.secao} data-swot={p.secao === 'swot' || undefined}><legend>{p.nome}</legend>{p.secao === 'swot' && <p className="v3-cl-apoio">Forças e fraquezas são de dentro da empresa; oportunidades e ameaças vêm do mercado.</p>}
          {p.itens.map((i) => <label key={i.chave}><b>{i.rotulo}</b><textarea rows={p.secao === 'swot' ? 4 : 3} maxLength={4000} value={resp[i.chave] || ''} onChange={(e) => setResp((x) => ({ ...x, [i.chave]: e.target.value }))} /></label>)}</fieldset>))}
        {(d.acessos_pedidos || []).length > 0 && <fieldset><legend>Acessos</legend><p className="v3-cl-apoio">Vão direto para o cofre (Acessos), que só a administração abre, e não voltam para esta tela.</p>
          {d.acessos_pedidos!.map(([k, nome]) => <label key={k}><b>{nome}</b><textarea rows={2} maxLength={1500} placeholder="usuário / senha / observações" autoComplete="off" value={acessos[k] || ''} onChange={(e) => setAcessos((x) => ({ ...x, [k]: e.target.value }))} /></label>)}</fieldset>}
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Fechar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar respostas'}</button></p>
      </form>
    </Janela>);
}
