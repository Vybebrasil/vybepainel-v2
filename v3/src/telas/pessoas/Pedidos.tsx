// RECURSOS HUMANOS › PEDIDOS E CALENDÁRIO (rota `rh`; inventário v3/inventario/rh-produtividade-pedidos.md, parte 2).
// Os pedidos ao RH (pedir, responder, cancelar), o calendário do time, os prazos por tipo (gestão) e o próprio
// aniversário; a pesquisa de clima, a visão geral, as datas de RH e a folha estão em PedidosMais.tsx. Os textos e as
// contas estão em regras/rhPedidos.ts e rhClima.ts.
import { motion } from 'motion/react';
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { useSessao } from '../../dados/sessao';
import * as C from '../../regras/rhClima.ts';
import * as R from '../../regras/rhPedidos.ts';
import { Clima, DatasDeRh, FolhaDoMes, VisaoGeral } from './PedidosMais';
import { MESES } from '../../regras/sazonal.ts';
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
const gravar = <T = Record<string, unknown>,>(corpo: object) => pedir<T>(ROTA, { method: 'POST', body: JSON.stringify(corpo) });
type Folha = '' | 'pedido' | 'prazos' | 'aniv' | 'clima' | 'visao' | 'datas' | 'folha';
type Tudo = R.Resposta & C.Clima & { perfis?: C.Perfil[]; pessoas?: { id: string; nome: string }[] };

function NovoPedido({ d, tipo, aoEnviar, aoFechar }: { d: R.Resposta; tipo: string; aoEnviar: (aviso: string) => void; aoFechar: () => void }) {
  const [f, setF] = useState(() => R.formNovo(d, tipo)), [indo, setIndo] = useState(false), [erro, setErro] = useState(''), [tentou, setTentou] = useState(false), p = R.problemaDoPedido(f), aviso = R.avisoDoPedido(f, d.hoje || ''), ferias = f.tipo === 'ferias';
  const enviar = async (e: React.FormEvent) => { e.preventDefault(); setTentou(true); if (p || indo) return; setIndo(true); setErro(''); try { await gravar(R.corpoDoPedido(f)); aoEnviar(R.avisoDeEnviado(d, f.tipo)); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível enviar.'); setIndo(false); } };
  const fechar = async () => { if (!R.mexeuNoPedido(f) || (await perguntar(R.PERGUNTA_DE_DESCARTAR)) != null) aoFechar(); };
  return (<form className="v3-fo-form" onSubmit={enviar}>
    <label><b>Tipo</b><select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{R.tiposDoForm(d).map((t) => <option key={t.id} value={t.id}>{R.nomeDoTipo(t)}</option>)}</select></label>
    <label><b>Assunto</b><input type="text" maxLength={200} autoFocus placeholder="Ex.: declaração de vínculo" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></label>
    <label><b>Descrição</b><textarea rows={3} maxLength={2000} placeholder="Conte o que precisa" value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></label>
    {ferias ? <><div><label><b>Primeiro dia</b><input type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></label><label><b>Último dia</b><input type="date" value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} /></label></div><p className="v3-cl-apoio">Folga de um dia: repita a mesma data.</p></>
      : <label><b>Data desejada <small>(opcional)</small></b><input type="date" value={f.desejada} onChange={(e) => setF({ ...f, desejada: e.target.value })} /></label>}
    {d.rhPronto === false && <p className="v3-cl-apoio">Reembolso e prazos ajustados pelos donos ainda não estão disponíveis.</p>}{aviso && <p className="v3-cl-apoio" role="status">{aviso}</p>}{((tentou && p) || erro) && <p className="v3-aj-erro" role="alert">{(tentou && p) || erro}</p>}
    <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => void fechar()}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Enviando…' : 'Enviar ao RH'}</button></p></form>);
}

function Prazos({ d, aoSalvar, aoFechar }: { d: R.Resposta; aoSalvar: () => void; aoFechar: () => void }) {
  const [f, setF] = useState(() => R.formDePrazos(d)), [indo, setIndo] = useState(false), [erro, setErro] = useState(''), p = R.problemaDosPrazos(f, d);
  const enviar = async (e: React.FormEvent) => { e.preventDefault(); if (p || indo) return; setIndo(true); setErro(''); try { await gravar(R.corpoDosPrazos(f)); aoSalvar(); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível salvar.'); } finally { setIndo(false); } };
  return (<form className="v3-fo-form v3-pp-numeros" onSubmit={enviar}><div>{R.tiposDoForm(d).map((t) => <label key={t.id}><b>{t.nome} <small>(dias úteis)</small></b><input type="text" inputMode="numeric" maxLength={2} value={f[t.id] ?? ''} onChange={(e) => setF({ ...f, [t.id]: e.target.value })} /></label>)}</div>
    <p className="v3-cl-apoio">{R.NOTA_DOS_PRAZOS}</p>{(p || erro) && <p className="v3-aj-erro" role="alert">{p || erro}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Fechar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={Boolean(p) || indo || d.rhPronto === false}>{indo ? 'Salvando…' : 'Salvar prazos'}</button></p></form>);
}

function Aniversario({ d, aoSalvar, aoFechar }: { d: R.Resposta; aoSalvar: (aviso: string) => void; aoFechar: () => void }) {
  const ini = R.aniversarioDe(d.meuPerfil?.nascimento), [dia, setDia] = useState(ini.dia), [mes, setMes] = useState(ini.mes), [indo, setIndo] = useState(false), [erro, setErro] = useState('');
  const enviar = async (e: React.FormEvent) => { e.preventDefault(); if (indo) return; const r = R.nascimentoDoForm(dia, mes, ini.ano); if ('erro' in r) { setErro(r.erro); return; } if (r.valor == null && (!d.meuPerfil?.nascimento || (await perguntar(R.PERGUNTA_DE_APAGAR_ANIVERSARIO)) == null)) { if (!d.meuPerfil?.nascimento) aoFechar(); return; }
    setIndo(true); setErro(''); try { await gravar({ acao: 'perfil', nascimento: r.valor }); aoSalvar(r.valor ? 'Aniversário salvo.' : 'Aniversário apagado.'); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível salvar.'); setIndo(false); } };
  return (<form className="v3-fo-form" onSubmit={enviar}><div><label><b>Dia</b><select value={dia} onChange={(e) => { setDia(e.target.value); setErro(''); }}><option value="">—</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label><label><b>Mês</b><select value={mes} onChange={(e) => { setMes(e.target.value); setErro(''); }}><option value="">—</option>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label></div>
    <p className="v3-cl-apoio">Só o dia e o mês aparecem no calendário do time. Para apagar, deixe os dois em "—".</p>{erro && <p className="v3-aj-erro" role="alert">{erro}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Fechar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar'}</button></p></form>);
}

export default function Pedidos() {
  const lida = useConsulta<Tudo>(`${ROTA}&aba=rh&periodo=mensal`, { validade: 60_000 }), d = lida.dados, { estado } = useSessao(), dono = Boolean(estado.fase === 'dentro' && estado.pessoa.dono);
  const [aba, setAba] = useState<'abertos' | 'encerrados'>('abertos'), [busca, setBusca] = useState(''), [soFora, setSoFora] = useState(false), [folha, setFolha] = useState<Folha>(''), [tipo, setTipo] = useState(''), [calMes, setCalMes] = useState(''), [ajuda, setAjuda] = useState(false), [indo, setIndo] = useState(''), [climaEm, setClimaEm] = useState<'' | 'responder' | 'iniciar'>('');
  const mes = calMes || (d?.hoje || '').slice(0, 7), G = d && mes ? R.grade(d, mes) : null, gestao = Boolean(d?.gestao);
  const topo = (<motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Pedidos e calendário</h1><p>{d && G ? R.subtitulo(d, G.feriados, mes) : 'Recursos Humanos'}</p></div><div className="v3-hoje-topo-lado">
    {d && (d.pedidos || []).length > 0 && !folha && <input type="search" className="v3-fo-busca" placeholder="Buscar pedido" aria-label="Buscar pedido" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} />}<button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}>Como funciona</button>{d && folha !== 'pedido' && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => { setTipo(''); setFolha('pedido'); }}>+ Nova solicitação</button>}</div></motion.header>);
  const casca = (dentro: React.ReactNode) => (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-pp v3-rh" variants={cascata()} initial="fora" animate="dentro" aria-label="Recursos Humanos: Pedidos e calendário">{topo}<motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>{ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b>{R.AJUDA.map((t) => <p key={t}>{t}</p>)}</div>}{dentro}</motion.div></motion.section>);
  if (!d || !G) return casca(<p className="v3-cq-estado">{lida.erro ? <>Não deu para abrir agora. {mensagemDe(lida.erro) || 'Não foi possível falar com o servidor.'} <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></> : 'Carregando Pedidos e calendário…'}</p>);

  const L = R.lista(d, aba, busca, soFora), N = R.numeros(d), S = R.resumoDoCalendario(d, mes, d.hoje || '');
  const mudar = async (id: string, status: R.Pedido['status'], resposta = '') => { if (indo) return; setIndo(id); try { await gravar(R.corpoDoStatus(id, status, resposta)); lida.recarregar(); avisar(R.avisoDoStatus(status), { ms: 5000 }); } catch (x) { avisar(mensagemDe(x) || 'Não foi possível gravar.', { tipo: 'erro', ms: 7000 }); } finally { setIndo(''); } };
  const resolver = async (l: ReturnType<typeof R.linha>) => { const r = await perguntar(R.perguntaDeResolver(l)); if (r != null) void mudar(l.id, 'resolvido', r); };
  const recusar = async (l: ReturnType<typeof R.linha>) => { const r = await perguntar(R.perguntaDeRecusar(l)); if (r == null) return; if (!r.trim()) { avisar('Escreva o motivo da recusa para quem pediu.', { tipo: 'erro', ms: 6000 }); return; } void mudar(l.id, 'recusado', r); };
  const cancelar = async (l: ReturnType<typeof R.linha>) => { if ((await perguntar(R.perguntaDeCancelar(l))) != null) void mudar(l.id, 'cancelado'); };
  const fechou = (aviso: string) => { setFolha(''); lida.recarregar(); avisar(aviso, { ms: 6000 }); };
  const TITULO: Record<Folha, string> = { '': gestao ? 'Pedidos ao RH' : 'Seus pedidos ao RH', pedido: 'Nova solicitação ao RH', prazos: 'Prazos de resposta por tipo', aniv: 'O seu aniversário', clima: 'Pesquisa de clima · anônima', visao: 'Visão geral do quadro', datas: 'Datas de RH · entrada, saída e aniversário', folha: 'Folha' };
  const Cl = C.consulta(d), hojeIso = d.hoje || '', alternar = (f: Folha) => setFolha(folha === f ? '' : f);

  return casca(<>
    <div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 3 }}>{N.map((n) => <div key={n.id} className="v3-fo-num"><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}</b><span>{n.sub}</span></div>)}</div>
    <div className="v3-ge-agencia"><div className="v3-pf-meio"><div className="v3-ia-par v3-pp-duas v3-rh-duas">
      <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label={TITULO[folha]}><header><h2>{TITULO[folha]}</h2>{!folha && <span className="v3-seg" role="radiogroup" aria-label="Quais pedidos">{R.ABAS.map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={aba === id} aria-selected={aba === id} onClick={() => { setAba(id); setSoFora(false); }}>{aba === id && <span className="v3-seg-marca" />}<span>{nome} {L.contagem[id]}</span></button>)}</span>}</header>
        {folha === 'pedido' ? <NovoPedido key={tipo} d={d} tipo={tipo} aoEnviar={fechou} aoFechar={() => setFolha('')} /> : folha === 'prazos' ? <Prazos d={d} aoFechar={() => setFolha('')} aoSalvar={() => fechou('Prazos salvos. Valem para os pedidos novos.')} /> : folha === 'aniv' ? <Aniversario d={d} aoFechar={() => setFolha('')} aoSalvar={fechou} />
        : folha === 'clima' ? <Clima key={climaEm} d={d} hoje={hojeIso} abrirEm={climaEm} aoFechar={() => setFolha('')} aoGravar={(a) => { setClimaEm(''); lida.recarregar(); avisar(a, { ms: 6000 }); }} /> : folha === 'visao' ? <VisaoGeral hoje={hojeIso} aoFechar={() => setFolha('')} /> : folha === 'datas' ? <DatasDeRh perfis={d.perfis || []} pessoas={d.pessoas || []} aoFechar={() => setFolha('')} aoGravar={fechou} /> : folha === 'folha' ? <FolhaDoMes hoje={hojeIso} aoFechar={() => setFolha('')} />
        : !L.pedidos.length ? <p className="v3-cq-estado">{R.vazio(d, aba, busca)}{aba === 'abertos' && !busca.trim() && <> <button type="button" className="v3-dm-link" onClick={() => { setTipo(''); setFolha('pedido'); }}>Nova solicitação</button></>}</p>
        : <><div className="v3-rh-lista" role="list">{L.pedidos.map((p) => { const l = R.linha(p, d); return (<div key={l.id} role="listitem" data-atrasado={l.atrasado || undefined}>
            <p><b>{l.titulo}</b>{l.andamento && <em className="v3-ta-selo" data-tom="alerta">Em andamento</em>}<em className="v3-ta-selo" data-tom={l.tom || undefined}>{l.selo}</em></p><small>{l.apoio}</small>{l.descricao && <small>"{l.descricao}"</small>}{l.resposta && <small><b>Resposta do RH:</b> {l.resposta}</small>}
            {(l.podeResponder || l.podeCancelar || l.porQueNaoCancela) && <span>{l.podeAndamento && <button type="button" className="v3-botao" disabled={Boolean(indo)} onClick={() => void mudar(l.id, 'andamento')}>Em andamento</button>}{l.podeResponder && <><button type="button" className="v3-botao" disabled={Boolean(indo)} onClick={() => void recusar(l)}>Recusar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(indo)} onClick={() => void resolver(l)}>{indo === l.id ? 'Gravando…' : l.resolver}</button></>}
              {l.podeCancelar && <button type="button" className="v3-dm-link" data-tom="perigo" disabled={Boolean(indo)} onClick={() => void cancelar(l)}>Cancelar pedido</button>}{l.porQueNaoCancela && !l.podeResponder && <small>{l.porQueNaoCancela}</small>}</span>}</div>); })}</div>
          {gestao && aba === 'abertos' && L.fora > 0 && <p className="v3-pk-olho">{L.fora === 1 ? '1 pedido fora do prazo' : `${L.fora} pedidos fora do prazo`} · <button type="button" className="v3-dm-link" onClick={() => setSoFora(!soFora)}>{soFora ? 'mostrar todos' : 'ver só esses'}</button></p>}</>}
      </section>
      <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Calendário do time"><header><h2>Calendário do time</h2><span className="v3-pp-mes"><button type="button" className="v3-botao" aria-label="Mês anterior" onClick={() => setCalMes(R.outroMes(mes, -1))}>‹</button><b>{R.mesDe(mes)} de {mes.slice(0, 4)}</b><button type="button" className="v3-botao" aria-label="Próximo mês" onClick={() => setCalMes(R.outroMes(mes, 1))}>›</button></span></header>
        <div className="v3-rh-cal" role="grid" aria-label={`Calendário de ${R.mesDe(mes)} de ${mes.slice(0, 4)}`}>{R.DIAS_DA_SEMANA.map((s) => <small key={s} role="columnheader">{s}</small>)}{Array.from({ length: G.vazias }, (_, i) => <span key={`v${i}`} aria-hidden="true" />)}
          {G.dias.map((c) => <div key={c.dia} role="gridcell" aria-label={c.rotulo} title={c.rotulo} data-hoje={c.hoje || undefined} data-feriado={c.feriado ? '' : undefined}><b className="v3-num">{c.numero}</b>{c.feriado && <small>{c.feriado}</small>}{c.eventos.map((e, i) => <i key={i} data-t={e.tipo}>{e.nome}</i>)}{c.mais > 0 && <small>+{c.mais}</small>}</div>)}</div>
        <p className="v3-rh-legenda">{R.LEGENDA.map(([t, nome]) => <span key={t}><i data-t={t} />{nome}</span>)}{calMes && calMes !== (d.hoje || '').slice(0, 7) && <button type="button" className="v3-dm-link" onClick={() => setCalMes('')}>este mês</button>}</p>
      </section></div></div>
    <aside className="v3-ge-consulta" aria-label="Consulta">
      <section className="v3-folha v3-cq-bloco" aria-label="O que dá para pedir"><header><h2>O que dá para pedir</h2></header>{R.tiposDoForm(d).map((t) => <button key={t.id} type="button" className="v3-cq-item" onClick={() => { setTipo(t.id); setFolha('pedido'); }}><span><b>{t.nome}</b></span><small>resposta em {t.dias === 1 ? '1 dia útil' : `${t.dias} dias úteis`}</small></button>)}</section>
      <section className="v3-folha v3-cq-bloco" aria-label="No calendário"><header><h2>No calendário</h2><small>{R.mesDe(mes)}</small></header>{S.vazio ? <p className="v3-cl-apoio">{S.vazio}</p> : S.linhas.map((t) => <p key={t} className="v3-cl-apoio">{t}</p>)}{S.antigo && <p className="v3-cl-apoio">{S.antigo}</p>}
        <p className="v3-cl-apoio">Só os feriados nacionais de data fixa e a Sexta-feira Santa aparecem.</p><button type="button" className="v3-cq-item" aria-pressed={folha === 'aniv'} onClick={() => setFolha(folha === 'aniv' ? '' : 'aniv')}><span><b>O seu aniversário</b></span><small>{R.meuAniversario(d)}</small></button></section>
      <section className="v3-folha v3-cq-bloco" aria-label="Clima"><header><h2>Clima</h2><small>anônimo</small></header><p className="v3-cl-apoio">{Cl.texto}</p>{Cl.acao ? <button type="button" className="v3-cq-item" aria-pressed={folha === 'clima'} onClick={() => { setClimaEm(Cl.acao === 'ver' ? '' : Cl.acao); setFolha('clima'); }}><span><b>{Cl.botao}</b></span><small>{Cl.sub}</small></button> : d.pesquisa?.atual && <button type="button" className="v3-cq-item" aria-pressed={folha === 'clima'} onClick={() => { setClimaEm(''); alternar('clima'); }}><span><b>Ver a pesquisa</b></span><small>anônima</small></button>}</section>
      {gestao && <section className="v3-folha v3-cq-bloco" aria-label="Só da gestão"><header><h2>Só da gestão</h2></header><button type="button" className="v3-cq-item" aria-pressed={folha === 'prazos'} onClick={() => alternar('prazos')}><span><b>Prazos de resposta</b></span><small>dias úteis por tipo</small></button>
        <button type="button" className="v3-cq-item" aria-pressed={folha === 'visao'} onClick={() => alternar('visao')}><span><b>Visão geral</b></span><small>headcount e tempo de casa</small></button><button type="button" className="v3-cq-item" aria-pressed={folha === 'datas'} onClick={() => alternar('datas')}><span><b>Datas de RH</b></span><small>entrada, saída, aniversário</small></button>
        {dono && <button type="button" className="v3-cq-item" aria-pressed={folha === 'folha'} onClick={() => alternar('folha')}><span><b>Folha</b></span><small>só donos</small></button>}</section>}
    </aside></div></>);
}
