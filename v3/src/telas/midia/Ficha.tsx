// MÍDIA › a ficha do cliente (inventário v3/inventario/midia.md §3.6 e §3.7): as cinco abas e, ao lado, os canais do
// cliente com os formulários de site e Google Ads. Os textos e as contas estão em regras/midiaFicha.ts.
import { useState, type ReactNode } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirRelatorioDoMes } from '../../casca/relatorioDoMesEstado';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { ROTA_DA_MIDIA, tentarDeNovo } from '../../dados/midia';
import { useHoje } from '../../dados/relogio';
import { perguntar } from '../../pecas/Confirmar';
import * as M from '../../regras/midia.ts';
import * as F from '../../regras/midiaFicha.ts';

type Props = { cliente: M.Cliente; dias: number; l: M.Lido | undefined; l7: M.Lido | undefined; hubUrl: string; aba: F.Aba; aoTrocar: (a: F.Aba) => void; aoVoltar: () => void; voltarPara: string; itens: M.Item[]; item: (i: M.Item) => ReactNode };
type Hub<T> = F.DoHub & T;

function Miniatura({ url, nome }: { url: string; nome: string }) { const [falhou, setFalhou] = useState(false); return url && !falhou ? <img src={url} alt={`Miniatura do anúncio ${nome}`} loading="lazy" referrerPolicy="no-referrer" onError={() => setFalhou(true)} /> : <i aria-hidden="true">▶</i>; }

function Estado({ e, aoTentar }: { e: ReturnType<typeof F.estadoDoHub>; aoTentar: () => void }) {
  return (<div className="v3-cq-estado v3-mi-estado"><b>{e.titulo}</b><span>{e.texto}</span>{e.passos && <ol>{e.passos.map((p) => <li key={p}>{p}</li>)}</ol>}
    {(e.link || e.tentar) && <p>{e.link && <a className="v3-botao" href={e.link.url} target="_blank" rel="noopener noreferrer">{e.link.nome} ↗</a>}{e.tentar && <button type="button" className="v3-botao" onClick={aoTentar}>Tentar de novo</button>}</p>}{e.nota && <small>{e.nota}</small>}</div>);
}

export function Ficha({ cliente: c, dias, l, l7, hubUrl, aba, aoTrocar, aoVoltar, voltarPara, itens, item }: Props) {
  const hoje = useHoje(), S = M.sinalDe(l, l7), id = encodeURIComponent(c.id), meta = l?.estado === 'pronto' ? (l.dados as F.MetaCheio) : undefined, ok = meta?.estado === 'ok';
  const an = useConsulta<Hub<{ anuncios?: F.Anuncio[] }>>(aba === 'resumo' && ok ? `${ROTA_DA_MIDIA}&acao=anuncios&cliente_id=${id}&dias=${dias}` : null, { validade: 600_000 });
  const hi = useConsulta<Hub<{ semanas?: F.Semana[] }>>(aba === 'historico' ? `${ROTA_DA_MIDIA}&acao=historico&cliente_id=${id}` : null, { validade: 600_000 });
  const ca = useConsulta<Hub<{ campanhas?: F.Campanha[]; limitado?: boolean }>>(aba === 'campanhas' ? `${ROTA_DA_MIDIA}&acao=campanhas&cliente_id=${id}&dias=${dias}` : null, { validade: 600_000 });
  const se = useConsulta<Hub<{ texto?: string }>>(aba === 'semana' ? `${ROTA_DA_MIDIA}&acao=semana&cliente_id=${id}` : null, { validade: 600_000 });
  const [copiado, setCopiado] = useState(''), [rel, setRel] = useState<Record<string, { indo?: boolean; url?: string; erro?: string }>>({});
  const doHub = <T,>(q: { dados?: Hub<T>; erro?: unknown; recarregar: () => void }, buscando: string, oQue: string, corpo: (d: Hub<T>) => ReactNode) => (!q.dados ? (q.erro ? <Estado e={F.estadoDoHub('erro', oQue, mensagemDe(q.erro), hubUrl)} aoTentar={q.recarregar} /> : <p className="v3-cq-estado">{buscando}…</p>) : q.dados.estado !== 'ok' ? <Estado e={F.estadoDoHub(q.dados.estado || 'erro', oQue, q.dados.motivo, hubUrl)} aoTentar={q.recarregar} /> : corpo(q.dados));
  const copiar = async (texto: string) => { try { await navigator.clipboard.writeText(texto); setCopiado('Copiado'); } catch { setCopiado('Não deu para copiar'); } setTimeout(() => setCopiado(''), 2000); };
  // O link do relatório fica na tela para abrir ou copiar (vale 10 minutos); nada abre sozinho.
  const pedirRelatorio = async (mes: string) => { setRel((r) => ({ ...r, [mes]: { indo: true } })); try { const r = await pedir<Hub<{ url?: string }>>(`${ROTA_DA_MIDIA}&acao=relatorio&cliente_id=${id}&mes=${mes}`); setRel((x) => ({ ...x, [mes]: r.estado === 'ok' && r.url ? { url: r.url } : { erro: F.erroDoRelatorio(r) } })); } catch (x) { setRel((r) => ({ ...r, [mes]: { erro: F.erroDoRelatorio(null, mensagemDe(x)) } })); } };

  const resumo = () => { if (!l || l.estado === 'buscando') return <p className="v3-cq-estado">Buscando o Meta deste cliente…</p>;
    const Cz = F.cerebro(l.registros), cerebro = (<div className="v3-mi-cerebro"><p className="v3-ia-cab"><b>{Cz.titulo}</b><small>{Cz.sub}</small></p>{!Cz.linhas.length ? <p className="v3-cl-apoio">{Cz.vazio}</p> : Cz.linhas.map((r) => <p key={r.chave}><b>{r.titulo}</b> <small>{r.data}</small>{r.resumo && <span>{r.resumo}</span>}</p>)}</div>);
    if (l.estado === 'falhou') return <Estado e={F.estadoDoHub('erro', 'O resumo do Meta', l.motivo, hubUrl)} aoTentar={() => tentarDeNovo(dias, c.id)} />;
    if (!ok || !meta) return <><Estado e={F.estadoDoHub(meta?.estado || 'erro', 'O resumo do Meta', meta?.motivo, hubUrl)} aoTentar={() => tentarDeNovo(dias, c.id)} />{meta?.estado !== 'sem_conta' && cerebro}</>;
    const V = F.vistoPeloIcaro(l7), A = F.anuncios(an.dados, Boolean(an.erro && !an.dados), meta), m7 = l7?.estado === 'pronto' ? (l7.dados as F.MetaCheio) : undefined;
    return (<><div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 4 }}>{F.cartoes(meta, dias).map((k) => <div key={k.rotulo} className="v3-fo-num" data-tom={k.tom || undefined}><small>{k.rotulo}</small><b className="v3-num">{k.valor}</b><span>{k.sub}</span></div>)}</div>
      <div className="v3-mi-indic" role="group" aria-label="Indicadores do período">{F.indicadores(meta, m7).map((k) => <p key={k.rotulo}><small>{k.rotulo}</small><b className="v3-num">{k.valor}</b>{k.sub && <span>{k.sub}</span>}</p>)}</div>
      <div className="v3-mi-grupo"><p><b>{V.titulo}</b></p>{V.vazio ? <p className="v3-cl-apoio">{V.vazio}</p> : <div role="list">{itens.map(item)}</div>}</div>
      <div className="v3-ia-par v3-mi-duas"><div><p className="v3-ia-cab"><b>{A.titulo}</b></p>{A.grande && <div className="v3-mi-anuncio" data-grande=""><Miniatura url={A.grande.imagem} nome={A.grande.nome} /><p><b>{A.grande.nome}</b><span>{A.grande.linha}</span>{A.grande.texto && <small>{A.grande.texto}</small>}{A.grande.campanha && <small>{A.grande.campanha}</small>}</p></div>}
        {A.pequenos.map((p, i) => <div key={i} className="v3-mi-anuncio"><Miniatura url={p.imagem} nome={p.nome} /><p><b>{p.nome}</b><span>{p.linha}</span></p></div>)}{A.aviso && <p className="v3-cl-apoio">{A.aviso}{A.tentar && <> <button type="button" className="v3-dm-link" onClick={an.recarregar}>Tentar de novo</button></>}</p>}</div>{cerebro}</div></>); };

  const historico = () => doHub(hi, 'Buscando as últimas 8 semanas', 'O histórico', (d) => { const H = F.historico(d.semanas || []); return !H ? <p className="v3-cq-estado">Sem investimento nas últimas 8 semanas.</p> : (<>
    <div className="v3-mi-minis">{H.minis.map((x) => <div key={x.titulo}><p className="v3-ia-cab"><b>{x.titulo}</b></p><b className="v3-num">{x.valor}</b><small>{x.apoio}</small><div className="v3-ia-dias v3-mi-oito" role="img" aria-label={`${x.titulo}, 8 semanas até ontem`}>{x.barras.map((b) => <i key={b.chave} title={b.dica} style={{ height: `${b.pct}%` }} />)}</div><p className="v3-ia-eixo"><small>{x.eixo[0]}</small><small>{x.eixo[1]}</small></p></div>)}</div>{H.aviso && <p className="v3-cl-apoio">{H.aviso}</p>}
    <table className="v3-an-tab v3-mi-tab"><thead><tr><th>Semana</th><th>Investido</th><th>Resultado</th><th>Custo por resultado</th></tr></thead><tbody>{H.linhas.map((x) => <tr key={x.chave}><td>{x.semana}</td><td className="v3-num">{x.investido}</td><td>{x.resultado}</td><td className="v3-num">{x.custo}</td></tr>)}</tbody></table></>); });

  const campanhas = () => doHub(ca, 'Buscando as campanhas', 'As campanhas', (d) => { const K = F.campanhas(d.campanhas || [], dias, Boolean(d.limitado)); return !K.linhas.length ? <p className="v3-cq-estado">Nenhuma campanha com gasto no período.</p> : (<><p className="v3-cl-apoio">{K.apoio}</p>
    <div className="v3-mi-lista v3-mi-camp" role="table" aria-label="Campanhas"><div role="row" className="v3-mi-cab">{F.COLUNAS_DE_CAMPANHA.map((n) => <span key={n} role="columnheader">{n}</span>)}</div>
      {K.linhas.map((x) => <div key={x.chave} role="row" className="v3-mi-lin"><span role="cell"><em className="v3-ta-selo" data-tom={x.tom || undefined}>{x.status}</em></span><span role="cell"><b>{x.nome}</b>{x.desde && <small>{x.desde}</small>}</span><span role="cell" data-r="Orçamento">{x.orcamento}</span><span role="cell" data-r="Investido"><b>{x.investido}</b></span><span role="cell" data-r="Resultado">{x.resultado}</span><span role="cell" data-r="Custo">{x.custo}</span><span role="cell" data-r="Frequência" data-tom={x.alta ? 'alerta' : undefined}>{x.frequencia}{x.alta && <small>alta</small>}</span></div>)}</div></>); });

  const semana = () => doHub(se, 'Buscando o resumo da semana', 'O resumo da semana', (d) => (<><p className="v3-cl-apoio">{F.NOTA_DA_SEMANA}</p><p><button type="button" className="v3-botao" onClick={() => void copiar(d.texto || '')}>{copiado || 'Copiar o texto'}</button></p>
    <div className="v3-mi-zap">{F.zap(d.texto || '').map((linha, i) => <p key={i}>{linha.length ? linha.map((p, j) => (p.n ? <b key={j}>{p.t}</b> : p.i ? <i key={j}>{p.t}</i> : <span key={j}>{p.t}</span>)) : ' '}</p>)}</div></>));

  const relatorios = () => (<div className="v3-ia-par v3-mi-duas"><div><p className="v3-ia-cab"><b>Relatório do mês no VybeHub</b></p><p className="v3-cl-apoio">{F.textoDoRelatorio(meta?.estado === 'sem_conta')}</p>
      {F.meses(hoje, 3).map((x) => { const r = rel[x.mes] || {}; return (<p key={x.mes} className="v3-mv-regra v3-mi-mes"><span><b>{x.nome}</b>{r.erro && <small role="alert">{r.erro}</small>}{r.url && <small>O link está pronto e vale 10 minutos.</small>}</span>{r.url ? <a className="v3-botao" data-tipo="claro" href={r.url} target="_blank" rel="noopener noreferrer">Abrir o relatório ↗</a> : <button type="button" className="v3-botao" disabled={r.indo} onClick={() => void pedirRelatorio(x.mes)}>{r.indo ? 'Pedindo ao VybeHub…' : r.erro ? 'Pedir de novo' : 'Pedir o link'}</button>}</p>); })}</div>
    <div><p className="v3-ia-cab"><b>Relatório de entregas do Vybe OS</b></p><p className="v3-cl-apoio">Peças entregues, no prazo e por formato no mês, com o que você escrever de destaques e próximos passos, para salvar em PDF.</p>{F.meses(hoje, 2).map((x) => <p key={x.mes} className="v3-mv-regra v3-mi-mes"><span><b>{x.nome}</b></span><button type="button" className="v3-botao" aria-haspopup="dialog" onClick={() => abrirRelatorioDoMes(c.nome, x.mes)}>Abrir</button></p>)}<p><a className="v3-dm-link" href={`${hubUrl}/admin`} target="_blank" rel="noopener noreferrer">Admin do VybeHub ↗</a></p></div></div>);

  return (<section className="v3-folha v3-cq-bloco v3-ge-bloco v3-mi-ficha" aria-label={`Ficha de mídia de ${c.nome}`}>
    <header><h2><button type="button" className="v3-dm-link" aria-label={voltarPara === 'Hoje' ? 'Voltar para a rotina' : 'Voltar para os clientes'} onClick={aoVoltar}>← {voltarPara}</button> <i className="v3-mi-bola" data-tom={S.tom} title={M.NOME_DO_TOM[S.tom]} /> {c.nome}</h2>
      <span className="v3-seg" role="radiogroup" aria-label="Ficha de mídia">{F.ABAS.map(([a, nome]) => <button key={a} type="button" role="radio" aria-checked={aba === a} aria-selected={aba === a} onClick={() => aoTrocar(a)}>{aba === a && <span className="v3-seg-marca" />}<span>{nome}</span></button>)}</span></header>
    {aba === 'resumo' ? resumo() : aba === 'historico' ? historico() : aba === 'campanhas' ? campanhas() : aba === 'semana' ? semana() : relatorios()}
  </section>);
}

// Um canal que só guarda um texto no cadastro (o ID do Google Ads ou o endereço do site): formulário, editar e tirar.
function CanalDeTexto({ k, cliente: c, falta, aoSalvar }: { k: (typeof F.CANAIS)[number]; cliente: M.Cliente; falta: string; aoSalvar: () => void }) {
  const atual = F.valorDoCanal(c, k.id), [editando, setEditando] = useState(false), [valor, setValor] = useState(''), [indo, setIndo] = useState(false), [erro, setErro] = useState('');
  const gravar = async (novo: string) => { if (indo) return; setIndo(true); setErro(''); try { await pedir(ROTA_DA_MIDIA, { method: 'POST', body: JSON.stringify(F.corpoDoCanal(c.id, k.id, novo)) }); setEditando(false); setValor(''); aoSalvar(); avisar(novo.trim() ? k.salvo : k.tirado, { ms: 5000 }); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível salvar.'); } finally { setIndo(false); } };
  const enviar = (e: React.FormEvent) => { e.preventDefault(); const p = F.problemaDoCanal(k.id, valor, atual); if (p) { setErro(p); return; } void gravar(valor); };
  const tirar = async () => { if ((await perguntar(F.perguntaDeTirar(k.id, c))) != null) void gravar(''); };
  return (<div><p><i className="v3-mi-bola" /><b>{k.nome}</b></p>
    {!atual || editando ? <form className="v3-fo-form" noValidate onSubmit={enviar}><input type="text" inputMode={k.modo} autoComplete="off" aria-label={k.rotulo} title={k.rotulo} placeholder={k.dica} maxLength={600} disabled={indo} value={valor} onChange={(e) => { setValor(e.target.value); setErro(''); }} />
        <p className="v3-fo-pe">{atual && <button type="button" className="v3-botao" onClick={() => { setEditando(false); setErro(''); }}>Cancelar</button>}<button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando' : 'Salvar'}</button></p>{!atual && falta && <small>{falta}</small>}</form>
      : <><small>{k.id === 'site' ? <a className="v3-dm-link" href={atual} target="_blank" rel="noopener noreferrer">{F.dominio(atual)} ↗</a> : <b>{atual}</b>}{k.id === 'google_ads' ? ' · ID salvo.' : ''} {falta || k.falta}</small>
        <p className="v3-mi-acoes">{k.id === 'google_ads' && <a className="v3-dm-link" href="https://ads.google.com/aw/overview" target="_blank" rel="noopener noreferrer" title={`Abre o Google Ads; escolha a conta ${atual}`}>Google Ads ↗</a>}<button type="button" className="v3-dm-link" onClick={() => { setEditando(true); setValor(atual); setErro(''); }}>Editar</button><button type="button" className="v3-dm-link" data-tom="perigo" disabled={indo} onClick={() => void tirar()}>Tirar</button></p></>}
    {erro && <small className="v3-aj-erro" role="alert">{erro}</small>}</div>);
}

export function LadoDaFicha({ cliente: c, l, l7, hubUrl, falta, aoSalvar }: { cliente: M.Cliente; l: M.Lido | undefined; l7: M.Lido | undefined; hubUrl: string; falta: Record<string, string>; aoSalvar: () => void }) {
  const L = F.laranjaDaFicha(l, l7), meta = F.canalMeta(l, hubUrl);
  return (<>
    <section className="v3-borda-luz v3-acao" aria-label="Ícaro: este cliente"><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>Ícaro · Mídia Paga</small><p><span>{L.frase}</span></p>{L.apoio && <p className="v3-ge-apoio">{L.apoio}</p>}</div></section>
    <section className="v3-folha v3-cq-bloco v3-mi-canal" aria-label="Canais deste cliente"><header><h2>Canais deste cliente</h2><small>só donos</small></header>
      <div><p><i className="v3-mi-bola" data-tom={meta.tom || undefined} /><b>Meta Ads</b></p><small>{meta.texto}</small>{meta.link && <a className="v3-dm-link" href={meta.link.url} target="_blank" rel="noopener noreferrer">{meta.link.nome} ↗</a>}</div>
      {F.CANAIS.map((k) => <CanalDeTexto key={`${c.id}:${k.id}`} k={k} cliente={c} falta={falta[k.id === 'site' ? 'site' : 'google'] || ''} aoSalvar={aoSalvar} />)}
    </section></>);
}
