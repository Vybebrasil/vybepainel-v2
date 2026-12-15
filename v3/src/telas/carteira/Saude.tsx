// SAÚDE DA CARTEIRA (rota `carteira`; inventário v3/inventario/carteira.md §5): a nota de 0 a 100 de cada cliente ativo,
// quem precisa de você e por quê, o que mais pesa na carteira e a média mês a mês. A conta é a oficial
// (vybe-carteira-saude.js, por regras/saude.ts); o que a tela faz com ela está em regras/carteiraSaude.ts.
// A única gravação à mão é a meta da nota (só donos); uma vez por dia o dono registra as notas do mês no servidor.
import { motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega, mola } from '../../motor/movimento';
import { Logo } from '../../pecas/Logo';
import * as S from '../../regras/carteiraSaude.ts';
import { contaDaSaude, type Carteira } from '../../regras/saude.ts';
import { abrirFicha } from '../clientes/fichaAberta';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import './carteira.css';

type DaCarteira = Carteira & { clientes?: unknown; contratos?: { lista?: unknown } | null; historico?: S.Historico; pode?: { ver_dinheiro?: boolean } };
type Metas = { carteira_nota?: number | null; pode_editar?: boolean };
type Series = { media?: { pontos?: { dia: string; valor: number }[] } };
const reais = (v: number | null) => (v == null ? '—' : `R$ ${Math.round(v).toLocaleString('pt-BR')}`);

function Linha({ valores, largura, altura, meta, rotulo }: { valores: number[]; largura: number; altura: number; meta?: number | null; rotulo: string }) {
  const p = S.pontosDaLinha(valores, largura, altura, meta);
  if (!p.pontos) return null;
  return (<svg className="v3-ca-linha" viewBox={`-4 -4 ${largura + 8} ${altura + 8}`} width={largura} height={altura} role="img" aria-label={rotulo} preserveAspectRatio="none">
    {p.meta != null && <line x1={0} x2={largura} y1={p.meta} y2={p.meta} data-meta="" />}<polyline points={p.pontos} />{p.ultimo && <circle cx={p.ultimo[0]} cy={p.ultimo[1]} r={3} />}</svg>);
}

export default function Saude() {
  const { estado } = useSessao(), pessoa = estado.fase === 'dentro' ? estado.pessoa : null, dono = Boolean(pessoa?.dono), hoje = useHoje();
  const { pecas, pronto } = usePecas(), cadastro = useConsulta<{ clientes?: object[] }>('/api/painel?area=clientes', { validade: 10 * 60_000 });
  const lida = useConsulta<DaCarteira>('/api/painel?area=carteira', { validade: 2 * 60_000 }), metas = useConsulta<Metas>('/api/painel?area=metas', { validade: 10 * 60_000 });
  const series = useConsulta<Series>(dono || pessoa?.coordenacao ? '/api/painel?area=series&para=carteira' : null, { validade: 5 * 60_000 });
  const [visao, setVisao] = useState<'agora' | 'meses'>('agora'), [f, setF] = useState<S.Filtro>(S.FILTRO_INICIAL), [abertas, setAbertas] = useState<Set<string>>(new Set()), [ajuda, setAjuda] = useState(false), [metaAberta, setMetaAberta] = useState(false), [metaTexto, setMetaTexto] = useState(''), [gravando, setGravando] = useState(false);
  const conta = useMemo(() => (pronto && cadastro.dados ? contaDaSaude(pecas, cadastro.dados.clientes || [], lida.dados, hoje) : null), [pronto, pecas, cadastro.dados, lida.dados, hoje]);
  const H = useMemo(() => (conta ? S.mesAMes(conta, lida.dados?.historico, hoje) : null), [conta, lida.dados, hoje]);
  const contratos = useMemo(() => S.linhasDeContrato(lida.dados?.clientes, lida.dados?.contratos?.lista, hoje), [lida.dados, hoje]);
  // Uma vez por dia, o dono registra as notas do mês (o servidor refaz a conta; a equipe não manda, porque receberia 403).
  useEffect(() => {
    if (!dono || !conta?.clientes.length || !lida.dados?.historico?.disponivel) return;
    const chave = `vybe.carteira.notas.${hoje}`;
    try { if (localStorage.getItem(chave)) return; for (let k = localStorage.length - 1; k >= 0; k--) { const n = localStorage.key(k) || ''; if (n.startsWith('vybe.carteira.notas.') && n !== chave) localStorage.removeItem(n); } } catch { return; }
    pedir('/api/painel?area=carteira', { method: 'POST', body: JSON.stringify({ acao: 'saude_registrar' }) }).then(() => { try { localStorage.setItem(chave, '1'); } catch { /* sem memória local */ } }).catch((e) => console.warn('Saúde: as notas do dia não foram registradas.', e));
  }, [dono, conta, lida.dados, hoje]);

  // Chamado como função (não como componente): assim o alto não é remontado, e não reanima, a cada desenho.
  const topo = (sub: string, children?: React.ReactNode) => <motion.header className="v3-hoje-topo" variants={chega}><div><h1>Saúde da carteira</h1><small>{sub}</small></div><div className="v3-hoje-topo-lado">{children}</div></motion.header>;
  if (!conta || !conta.clientes.length) {
    const lendo = !pronto || (cadastro.carregando && !cadastro.dados);
    return (<motion.section className="v3-fo v3-ca" variants={cascata()} initial="fora" animate="dentro" aria-label="Saúde da carteira">{topo('nota de 0 a 100')}
      <div className="v3-folha v3-fo-estado">{lendo ? <p className="v3-cq-estado" role="status">Lendo a carteira…</p> : <div className="v3-vazio"><b>{!conta ? 'A conta da saúde não carregou nesta página.' : cadastro.dados ? 'Nenhum cliente ativo com peças no painel ainda.' : 'O cadastro de clientes ainda não carregou.'}</b>
        <button type="button" className="v3-botao" onClick={() => (conta ? cadastro.recarregar() : location.reload())}>{conta ? 'Carregar de novo' : 'Atualizar a página'}</button></div>}</div></motion.section>);
  }
  const N = S.numeros(conta, H?.variacao || null), cont = S.contagens(conta, f), linhas = S.lista(conta, f), M = S.mateus(conta), meta = Number(metas.dados?.carteira_nota) > 0 ? Number(metas.dados!.carteira_nota) : null, podeMeta = Boolean(metas.dados?.pode_editar);
  const diaADia = (series.dados?.media?.pontos || []).map((p) => p.valor), mini = diaADia.length >= 2 ? { valores: diaADia.slice(-60), rotulo: 'A nota média dia a dia' } : { valores: (H?.serie || []).map((m) => m.media), rotulo: 'A nota média mês a mês' };
  const comDinheiro = Boolean(lida.dados?.pode?.ver_dinheiro), contas = visao === 'meses' ? S.contasPorHead(conta, lida.dados?.clientes, lida.dados?.contratos?.lista) : [];
  const filtrar = (v: Partial<S.Filtro>) => { setVisao('agora'); setF((x) => ({ ...x, ...v })); };
  const abrirCliente = (nome: string, vencidas: number) => { abrirFicha(nome, vencidas ? 'conteudo' : 'resumo'); irPara('clientes'); };
  const salvarMeta = async (e: FormEvent) => { e.preventDefault(); const r = S.recusaDaMeta(metaTexto); if (r) { avisar(r, { tipo: 'erro' }); return; } setGravando(true);
    try { await pedir('/api/painel?area=metas', { method: 'POST', body: JSON.stringify({ carteira_nota: metaTexto.trim() ? Number(metaTexto) : null }) }); setMetaAberta(false); metas.recarregar(); avisar(metaTexto.trim() ? `Meta da nota média: ${Number(metaTexto)}.` : 'Meta da nota média tirada.'); } catch (x) { avisar(mensagemDe(x) || 'Não foi possível gravar a meta.', { tipo: 'erro', ms: 6000 }); } finally { setGravando(false); } };

  return (
    <motion.section className="v3-fo v3-ca" variants={cascata()} initial="fora" animate="dentro" aria-label="Saúde da carteira" data-visao={visao}>
      {topo(S.subtitulo(conta), <>
        <div className="v3-seg v3-im-seg" role="radiogroup" aria-label="Visão">{(['agora', 'meses'] as const).map((id) => <button key={id} type="button" role="radio" aria-checked={visao === id} aria-pressed={visao === id} onClick={() => setVisao(id)}>{visao === id && <motion.span layoutId="ca-visao" className="v3-seg-marca" transition={mola.deslizar} />}<span>{id === 'agora' ? 'Agora' : 'Mês a mês'}</span></button>)}</div>
        <select className="v3-fo-sel v3-ca-head" aria-label="Filtrar por head" value={f.head} onChange={(e) => filtrar({ head: e.target.value })}><option value="">Head: todos</option>{S.heads(conta).map((h) => <option key={h} value={h}>Head: {h}</option>)}</select>
        <button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda((v) => !v)}>Como funciona</button>
      </>)}

      <motion.div className="v3-ca-main" variants={chega}>
        {lida.erro && !lida.dados && <div className="v3-falha" role="alert">A Carteira não respondeu ({lida.erro.message}): a nota abaixo sai só com o que está no painel.<button type="button" className="v3-botao" onClick={lida.recarregar}>Tentar de novo</button></div>}
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como a nota é feita</b><p>{S.ajuda(conta)}</p></div>}
        {visao === 'agora' ? (<>
          <div className="v3-fo-nums">{N.map((n) => { const dentro = (<><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}{n.de && <i> {n.de}</i>}</b><span>{n.sub}{n.id === 'media' && (meta != null || podeMeta) && <> · {podeMeta ? <em className="v3-ca-meta" role="button" tabIndex={0} onClick={() => { setMetaTexto(meta == null ? '' : String(meta)); setMetaAberta((v) => !v); }} onKeyDown={(e) => { if (e.key === 'Enter') { setMetaTexto(meta == null ? '' : String(meta)); setMetaAberta((v) => !v); } }}>{meta == null ? 'definir meta' : `meta ${meta}`}</em> : `meta ${meta}`}</>}</span>{n.id === 'media' && <Linha valores={mini.valores} largura={120} altura={22} rotulo={mini.rotulo} />}</>);
            return n.filtro ? <button key={n.id} type="button" className="v3-folha v3-fo-num" aria-pressed={f.risco === n.filtro} onClick={() => filtrar({ risco: n.filtro as S.Risco, causa: '' })}>{dentro}</button>
              : n.id === 'vencidas' && n.valor !== '0' ? <button key={n.id} type="button" className="v3-folha v3-fo-num" title="Abrir as demandas" onClick={() => irPara('demandas')}>{dentro}</button> : <div key={n.id} className="v3-folha v3-fo-num">{dentro}</div>; })}</div>
          {metaAberta && podeMeta && <form className="v3-folha v3-ca-metaform" onSubmit={salvarMeta}><label><b>Meta da nota média (1 a 100)</b><input type="number" min={1} max={100} step={1} inputMode="numeric" autoFocus value={metaTexto} onChange={(e) => setMetaTexto(e.target.value)} /></label><small>Vazio tira a meta.</small><button type="submit" className="v3-botao" data-tipo="claro" disabled={gravando}>{gravando ? 'Salvando…' : 'Salvar'}</button><button type="button" className="v3-botao" onClick={() => setMetaAberta(false)}>Cancelar</button></form>}
          <section className="v3-folha v3-ca-folha" aria-label={`${S.NOME_DO_FILTRO[f.risco]}, e por quê`}>
            <div className="v3-fl-cab"><h2>{S.NOME_DO_FILTRO[f.risco]} <small>· {linhas.length} de {conta.clientes.length}</small></h2>
              <div className="v3-fo-fichas"><span role="radiogroup" aria-label="Filtrar por risco" className="v3-fo-fichas">{(Object.keys(S.NOME_DA_FICHA) as S.Risco[]).map((r) => <button key={r} type="button" role="radio" className="v3-ficha" aria-checked={f.risco === r} onClick={() => filtrar({ risco: r })}>{S.NOME_DA_FICHA[r]} <b className="v3-num" data-tom={r === 'alto' && cont[r] ? 'perigo' : undefined}>{cont[r]}</b></button>)}</span>
                {f.causa && <button type="button" className="v3-ficha" role="switch" aria-checked="true" title="Tirar este recorte" onClick={() => filtrar({ causa: '' })}>{S.rotuloDaCausa(f.causa)} ×</button>}
                <button type="button" className="v3-ficha" title="Mudar a ordem" onClick={() => setF((x) => ({ ...x, ordem: S.proximaOrdem(x.ordem) }))}>{S.NOME_DA_ORDEM[f.ordem]}</button></div></div>
            {!linhas.length ? <div className="v3-vazio"><b>{S.vazio(f)}</b><button type="button" className="v3-botao" onClick={() => setF({ ...S.FILTRO_INICIAL, risco: 'todos', ordem: f.ordem })}>Ver todos</button></div> : (
              <div className="v3-ca-lista" role="table" aria-label="Clientes"><div className="v3-ca-lin v3-ca-cab" aria-hidden="true"><span>Nota</span><span>Cliente</span><span>Head</span><span>Risco</span><span>O que tirou ponto</span><span /></div>
                {linhas.map((c) => { const L = S.linha(c), aberta = abertas.has(c.nome), ct = c.id ? contratos.get(c.id) : null; return (
                  <div key={c.nome} className="v3-ca-bloco" data-aberta={aberta || undefined}>
                    <div className="v3-ca-lin" role="row" aria-label={L.rotulo} aria-expanded={aberta} onClick={() => setAbertas((s) => { const x = new Set(s); if (!x.delete(c.nome)) x.add(c.nome); return x; })}>
                      <b className="v3-num v3-ca-nota" data-tom={L.tom}>{L.nota}</b><span className="v3-ca-cli"><Logo nome={c.nome} className="v3-cl-foto" /><b>{c.nome}</b></span><span>{L.head}</span><span className="v3-ca-risco" data-tom={L.tom}><i aria-hidden="true" />{L.risco}</span>
                      <span className="v3-ca-perdas">{L.curtas.length ? L.curtas.map((p, k) => <span key={k} title={p.teto != null ? `O teto deste sinal é −${p.teto}: mais peças não tiram mais ponto` : undefined}><b data-tom={p.vencida ? 'perigo' : undefined}>{p.pontos}</b> · {p.texto}</span>) : <span data-tom="cinza">{L.semPerda}</span>}</span>
                      <button type="button" className="v3-ficha" onClick={(e) => { e.stopPropagation(); abrirCliente(c.nome, L.vencidas); }}>{L.botao}</button>
                    </div>
                    {aberta && <div className="v3-ca-det">{L.perdas.map((p) => <p key={p.texto}><b data-tom="perigo">{p.pontos}</b> {p.texto}</p>)}{L.bons.map((t) => <p key={t}><b data-tom="pronto">ok</b> {t}</p>)}
                      <small>{[L.heads, L.carteira ? `carteira ${L.carteira}` : '', ...(c.id && contratos.size ? [S.casaTxt(ct), S.contratoTxt(ct)] : [])].filter(Boolean).join(' · ')}</small></div>}
                  </div>); })}</div>)}
            {f.risco === 'precisam' && conta.clientes.length - cont.precisam > 0 && !f.head && !f.causa && <p className="v3-cl-pe"><button type="button" onClick={() => filtrar({ risco: 'todos' })}><b>+{conta.clientes.length - cont.precisam}</b> sem urgência, em Todos</button></p>}
          </section>
        </>) : (<>
          <section className="v3-folha v3-ca-folha" aria-label="Média mês a mês"><div className="v3-fl-cab"><h2>Média mês a mês</h2><small>{meta != null ? `meta ${meta}` : 'a linha tracejada é 75, o começo do risco baixo'}</small></div>
            {H?.aviso ? <p className="v3-cq-estado">{H.aviso}</p> : H && (<><Linha valores={H.serie.map((m) => m.media)} largura={560} altura={120} meta={meta ?? 75} rotulo={`Média da carteira: ${H.serie.map((m) => `${S.rotuloDoMes(m.mes)} ${m.media}`).join(', ')}`} />
              <p className="v3-ca-meses">{H.serie.map((m) => <span key={m.mes} data-agora={m.agora || undefined}><b className="v3-num">{m.media}</b>{S.rotuloDoMes(m.mes)}</span>)}</p></>)}</section>
          {contas.length > 0 && <section className="v3-folha v3-ca-folha" aria-label="Contas por head"><div className="v3-fl-cab"><h2>Contas por head <small>· {contas.filter((c) => !c.semHead).length}</small></h2></div>
            <div className="v3-ca-lista" role="table" data-dinheiro={comDinheiro || undefined}><div className="v3-ca-conta v3-ca-cab" aria-hidden="true"><span>Head</span><span>Contas</span><span>Nota média</span><span>Risco alto</span>{comDinheiro && <span>Receita/mês</span>}</div>
              {contas.map((c) => <div key={c.head} className="v3-ca-conta" role="row"><button type="button" className="v3-dm-link" title="Ver os clientes deste head" onClick={() => filtrar({ head: c.head, risco: 'todos', causa: '' })}>{c.head}</button><span className="v3-num">{c.contas}</span><b className="v3-num" data-tom={S.TOM_DO_RISCO[c.risco]}>{c.media}</b><span className="v3-num">{c.alto || '—'}</span>{comDinheiro && <span className="v3-num">{reais(c.receita)}</span>}</div>)}</div>
            <p className="v3-cl-apoio">{S.notaDasContas(contas, comDinheiro)}</p></section>}
        </>)}
      </motion.div>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        {visao === 'agora' && (<>
          {M && <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>Mateus · Atendimento ao cliente</small><div className="v3-guia-frase"><b className="v3-guia-num v3-num">{M.numero}</b><b>{M.titulo}</b></div><p className="v3-fl-apoio">{M.apoio}</p>
            <span className="v3-fl-botoes">{M.pecas && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => irPara('demandas')}>{M.pecas}</button>}<button type="button" className="v3-botao" data-tipo={M.pecas ? undefined : 'claro'} onClick={() => filtrar({ risco: 'todos', head: '', causa: M.causa })}>{M.clientes}</button></span></div></div>}
          <section className="v3-folha v3-cq-bloco" aria-label="O que mais pesa"><header><h2>O que mais pesa</h2><small>na carteira</small></header>
            {!S.oQueMaisPesa(conta).length ? <p className="v3-cq-estado">Ninguém perdeu ponto.</p> : S.oQueMaisPesa(conta).map((x) => <button key={x.causa} type="button" className="v3-cq-item v3-ca-pesa" role="switch" aria-checked={f.causa === x.causa} title="Ver os clientes com este sinal" onClick={() => filtrar({ risco: 'todos', causa: f.causa === x.causa ? '' : x.causa })}><span><b>{x.rotulo}</b><i style={{ width: `${x.pct}%` }} /></span><small>{x.sub}</small></button>)}</section>
          <section className="v3-folha v3-cq-bloco" aria-label="Como tira ponto"><header><h2>Como tira ponto</h2><small>a nota começa em 100</small></header>{S.comoTiraPonto().map((t) => <button key={t} type="button" className="v3-cq-item" onClick={() => setAjuda(true)}><span>{t}</span></button>)}</section>
        </>)}
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>
          {visao === 'agora' ? <button type="button" className="v3-cq-item" onClick={() => setVisao('meses')}><span><b>Contas por head</b></span><small>{comDinheiro ? 'nota e receita' : 'nota'}</small></button> : <button type="button" className="v3-cq-item" onClick={() => setVisao('agora')}><span><b>Clientes agora</b></span><small>a lista de quem precisa de você</small></button>}
          <button type="button" className="v3-cq-item" onClick={() => irPara('clientes')}><span><b>Gestão de clientes</b></span><small>a lista e as fichas</small></button>
          {dono && <><button type="button" className="v3-cq-item" onClick={() => irPara('churn')}><span><b>Churn</b></span><small>quem saiu e por quê</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('contratos')}><span><b>Contratos</b></span><small>início e renovação</small></button></>}
        </section>
      </motion.aside>
    </motion.section>
  );
}
