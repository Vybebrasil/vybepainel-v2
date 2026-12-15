// GESTÃO › DIÁRIO (rota `diario`; inventário v3/inventario/gestao-visao-diario-performance.md, Parte B): a foto de
// agora, os registros salvos (um por dia), o que mudou de um para o outro e as peças de cada registro. As contas estão
// em regras/diario.ts. Registrar: donos e quem administra. Apagar: só quem administra (é o que o servidor aceita).
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { apagar, esquecerRegistros, LIMITE_DO_DIARIO, registrar, tentarDeNovo, useDiario, useRegistrosInteiros } from '../../dados/diario';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as D from '../../regras/diario.ts';
import { LinhasZero } from '../financas/Graficos';
import { abrirPeca } from '../peca/aberta';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import './gestao.css';

const VISIVEIS = 4;
export default function Diario() {
  const { estado } = useSessao(), pessoa = estado.fase === 'dentro' ? estado.pessoa : null, pode = Boolean(pessoa?.dono || pessoa?.admin), podeApagar = Boolean(pessoa?.admin);
  const lida = useDiario(), { pecas, pessoas, status } = usePecas(), hoje = useHoje(), L = useMemo(() => lida.dados?.snapshots || [], [lida.dados]);
  const [modo, setModo] = useState<D.Modo>('veiculacao'), [mais, setMais] = useState(false), [aberta, setAberta] = useState(''), [comparado, setComparado] = useState(''), [etapas, setEtapas] = useState(false), [indo, setIndo] = useState(''), [ajuda, setAjuda] = useState(false), [vendo, setVendo] = useState<{ id: string; ids: string[] } | null>(null);
  const visiveis = mais ? L : L.slice(0, VISIVEIS), base = L.find((r) => String(r.id) === comparado) || L[0] || null, iBase = base ? L.indexOf(base) : -1, antBase = iBase >= 0 ? L[iBase + 1] || null : null;
  // As peças são pedidas só para o que aparece: as linhas à vista, a anterior da última e o registro comparado.
  const precisa = useMemo(() => [...new Set([...visiveis, L[visiveis.length], base, antBase].filter((r): r is D.Registro => Boolean(r)).map((r) => String(r.id)))], [visiveis, L, base, antBase]);
  const inteiros = useRegistrosInteiros(precisa);
  const N = useMemo(() => { const m = new Map<string, D.Numeros>(); for (const [id, r] of inteiros) if (typeof r === 'object' && r.payload?.itens) m.set(id, D.numerosDe(r.payload.itens, D.diaDe(r), modo)); return m; }, [inteiros, modo]);
  const n = (r: D.Registro | null) => (r ? N.get(String(r.id)) || null : null);
  const F = D.foto(pecas, hoje, modo, base && n(base) ? { r: base, n: n(base)! } : null), H = D.heitor(L, base, n(base), antBase, n(antBase), modo, hoje, pode, base ? inteiros.get(String(base.id)) === 'erro' : false);
  const M = D.oQueMudou(n(base), n(antBase), status.map((s) => s.rotulo), etapas), S = D.finalizadoNaSemana(L.map((r) => ({ r, n: n(r)! })).filter((x) => x.n));

  const fazRegistro = async () => { if (indo) return; const q = D.perguntaDeRegistrar(L, hoje); if (q && (await perguntar(q)) == null) return; setIndo('registrar');
    try { await registrar(); esquecerRegistros(); setComparado(''); avisar('Registro do dia salvo.'); lida.recarregar(); } catch (x) { avisar(`Não foi possível salvar o registro: ${mensagemDe(x)}`, { tipo: 'erro', ms: 6000 }); } finally { setIndo(''); } };
  const fazApagar = async (r: D.Registro) => { if (indo || (await perguntar(D.perguntaDeApagar(r))) == null) return; setIndo(`apagar:${r.id}`);
    try { await apagar(String(r.id)); esquecerRegistros(); if (comparado === String(r.id)) setComparado(''); setAberta(''); avisar('Registro apagado.'); lida.recarregar(); } catch (x) { avisar(`Não foi possível apagar: ${mensagemDe(x)}`, { tipo: 'erro', ms: 5000 }); } finally { setIndo(''); } };
  const acaoDoHeitor = () => (H.acao === 'registrar' ? void fazRegistro() : H.acao === 'tentar' && base ? tentarDeNovo(String(base.id)) : base ? setVendo({ id: String(base.id), ids: H.ids }) : undefined);
  const inteiroVisto = vendo ? inteiros.get(vendo.id) : null;

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-di" variants={cascata()} initial="fora" animate="dentro" aria-label="Gestão: Diário">
      <motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Diário</h1><p>o diário da operação · a foto de cada dia da produção</p></div>
        <div className="v3-hoje-topo-lado"><button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}>Como funciona</button></div></motion.header>
      <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{D.AJUDA}</p></div>}
        <div className="v3-ge-agencia"><div className="v3-pf-meio">
          <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="A foto de agora"><header><h2>{F.titulo}</h2><span className="v3-seg" role="radiogroup" aria-label="Data que conta">{(['veiculacao', 'prazo'] as const).map((m) => <button key={m} type="button" role="radio" aria-checked={modo === m} aria-pressed={modo === m} onClick={() => setModo(m)}>{modo === m && <span className="v3-seg-marca" />}<span>{m === 'prazo' ? 'Prazo' : 'Veiculação'}</span></button>)}</span></header>
            <div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 4 }}>{F.numeros.map((x) => <div key={x.id} className="v3-fo-num"><small>{x.rotulo}</small><b className="v3-num" data-tom={x.tom || undefined}>{x.valor}</b><span>{x.sub}</span></div>)}</div>
            <p className="v3-di-pe"><span>{pode ? D.PE_COM : D.PE_SEM}</span>{pode && <button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(indo)} onClick={() => void fazRegistro()}>{indo === 'registrar' ? 'Registrando…' : 'Registrar agora'}</button>}{comparado && <button type="button" className="v3-botao" onClick={() => setComparado('')}>Voltar ao mais recente</button>}</p></section>
          <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Registros salvos"><header><h2>Registros salvos</h2><small>{D.cabecalho(L, hoje, LIMITE_DO_DIARIO)}</small></header>
            {lida.carregando && !lida.dados ? <p className="v3-cq-estado">Abrindo os registros…</p> : lida.erro && !lida.dados ? <p className="v3-cq-estado">Os registros não vieram. {mensagemDe(lida.erro)} <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></p> : !L.length ? <p className="v3-cq-estado">{D.VAZIO}</p>
            : <div className="v3-di-lista">{visiveis.map((r, i) => { const id = String(r.id), ant = L[L.indexOf(r) + 1] || null, x = D.linha(r, n(r), n(ant), modo, hoje, !ant), est = inteiros.get(id), abertaEsta = aberta === id;
              return (<div key={id} className="v3-di-reg" data-aberta={abertaEsta || undefined} data-base={base && String(base.id) === id ? '' : undefined}>
                {(i === 0 || D.diaDe(visiveis[i - 1]) !== x.dia) && <p className="v3-mv-dia">{x.rotuloDoDia}</p>}
                <button type="button" className="v3-di-lin" aria-expanded={abertaEsta} onClick={() => setAberta(abertaEsta ? '' : id)}><b className="v3-num">{x.hora}</b><i title={x.origem} data-auto={x.automatico || undefined}>{x.automatico ? 'VY' : 'eu'}</i><span>{x.contagens.join(' · ')}</span>{x.selo && <em className="v3-ta-selo" data-tom={x.tomDoSelo || undefined}>{x.selo}</em>}</button>
                {abertaEsta && <div className="v3-di-dentro">
                  {est === 'erro' ? <p className="v3-cl-apoio">Não deu para abrir as peças deste registro. <button type="button" className="v3-dm-link" onClick={() => tentarDeNovo(id)}>tentar de novo</button></p> : !x.mudou ? <p className="v3-cl-apoio">Abrindo as peças…</p>
                  : x.semMudanca ? <p className="v3-cl-apoio">{x.semMudanca}</p> : <div className="v3-di-mudou">{x.mudou.map((m) => <p key={m.texto} data-tom={m.tom}><b className="v3-num">{m.n}</b><span>{m.texto}{m.quem && <small>{m.quem}</small>}</span></p>)}</div>}
                  <p className="v3-cl-apoio">{x.retrato}</p>
                  <p className="v3-di-acoes"><small>{x.origem}</small>{(!base || String(base.id) !== id) && <button type="button" className="v3-botao" onClick={() => setComparado(id)}>Comparar</button>}<button type="button" className="v3-botao" onClick={() => setVendo({ id, ids: [] })}>Ver as peças</button>{podeApagar && <button type="button" className="v3-botao" data-tom="perigo" disabled={Boolean(indo)} onClick={() => void fazApagar(r)}>Apagar registro</button>}</p></div>}</div>); })}
              {L.length > VISIVEIS && <button type="button" className="v3-dm-link" onClick={() => setMais(!mais)}>{mais ? 'Mostrar menos' : `+${L.length - VISIVEIS} ${L.length - VISIVEIS === 1 ? 'registro' : 'registros'}`}</button>}</div>}</section>
        </div>
        <aside className="v3-ge-consulta" aria-label="O Heitor, o que mudou e atalhos">
          <section className="v3-borda-luz v3-acao" aria-label={`Heitor: ${H.rotulo}`}><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>Heitor · {H.rotulo}</small><p><span>{H.frase}</span></p>{H.apoio && <p className="v3-ge-apoio">{H.apoio}</p>}{H.botao && <p className="v3-ge-botoes"><button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(indo)} onClick={acaoDoHeitor}>{H.botao}</button></p>}</div></section>
          {!L.length ? <section className="v3-folha v3-cq-bloco" aria-label="Para que serve"><header><h2>Para que serve</h2></header><p className="v3-cl-apoio">{D.PARA_QUE_SERVE}</p></section> : <>
            <section className="v3-folha v3-cq-bloco" aria-label="O que mudou"><header><h2>O que mudou</h2><small>{antBase && base ? `${D.rotuloDoDia(D.diaDe(antBase), hoje).split(' · ')[0].toLowerCase()} → ${D.rotuloDoDia(D.diaDe(base), hoje).split(' · ')[0].toLowerCase()}` : ''}</small></header>
              {!antBase ? <p className="v3-cq-estado">Falta um segundo registro.</p> : !M ? <p className="v3-cq-estado">Abrindo as peças destes registros…</p> : <><div className="v3-di-etapas">{M.linhas.map((e) => <p key={e.status}><span>{e.status}</span><i><i style={{ width: `${e.barra}%` }} /></i><b className="v3-num">{e.qtd}</b><em className="v3-num" data-tom={e.tom || undefined}>{e.difTexto}</em></p>)}</div>{M.mais && <button type="button" className="v3-dm-link" onClick={() => setEtapas(!etapas)}>{M.mais}</button>}</>}</section>
            {S && <section className="v3-folha v3-cq-bloco" aria-label="Finalizado na semana"><header><h2>Finalizado na semana</h2></header><LinhasZero series={S.series} rotulos={S.rotulos} descricao="Finalizado na semana, registro a registro" altura={90} /></section>}</>}
          <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('performance')}><span><b>Performance</b></span><small>a operação em 30 dias</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('gestor')}><span><b>Produção</b></span><small>a semana de hoje</small></button></section>
        </aside></div>
      </motion.div>
      {vendo && (typeof inteiroVisto === 'object' && inteiroVisto ? <Pecas r={inteiroVisto} soIds={vendo.ids} pecas={pecas} pessoas={pessoas} modo={modo} setModo={setModo} aoFechar={() => setVendo(null)} />
        : <Janela titulo="Peças do registro" aoFechar={() => setVendo(null)}><p className="v3-cq-estado">{inteiroVisto === 'erro' ? <>Não deu para abrir as peças deste registro. <button type="button" className="v3-dm-link" onClick={() => tentarDeNovo(vendo.id)}>tentar de novo</button></> : 'Abrindo as peças…'}</p></Janela>)}
    </motion.section>
  );
}

// As peças de um registro, por responsável e por data, com o que mudou de lá para cá. O alternador de data vale aqui também.
function Pecas({ r, soIds, pecas, pessoas, modo, setModo, aoFechar }: { r: D.Registro; soIds: string[]; pecas: D.PecaDeAgora[]; pessoas: { id: string; nome: string }[]; modo: D.Modo; setModo: (m: D.Modo) => void; aoFechar: () => void }) {
  const [pessoa, setPessoa] = useState(''), P = D.pecasDoRegistro(r, pecas, pessoas, modo, soIds, pessoa);
  const exportar = () => { const x = D.exportar(r, P), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([x.texto], { type: 'text/plain;charset=utf-8' })); a.download = x.nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  return (<Janela titulo={P.titulo} sub={soIds.length ? 'só as que passaram da data' : D.origemDe(r)} aoFechar={aoFechar} largura={760} pe={<><span className="v3-seg" role="radiogroup" aria-label="Data que conta">{(['veiculacao', 'prazo'] as const).map((m) => <button key={m} type="button" role="radio" aria-checked={modo === m} aria-pressed={modo === m} onClick={() => setModo(m)}>{modo === m && <span className="v3-seg-marca" />}<span>{m === 'prazo' ? 'Prazo' : 'Veiculação'}</span></button>)}</span><button type="button" className="v3-botao" onClick={exportar}>Exportar</button></>}>
    {P.pessoas.length > 1 && <p className="v3-fo-fichas" role="radiogroup" aria-label="Filtrar por pessoa"><button type="button" role="radio" className="v3-ficha" aria-checked={!pessoa} onClick={() => setPessoa('')}>Todos <b className="v3-num">{P.total}</b></button>{P.pessoas.map((g) => <button key={g} type="button" role="radio" className="v3-ficha" aria-checked={pessoa === g} onClick={() => setPessoa(g)}>{g.split(' ')[0]}</button>)}</p>}
    {!P.grupos.length ? <p className="v3-cq-estado">Nenhuma peça para mostrar.</p> : P.grupos.map((g) => <div key={g.nome} className="v3-di-grupo"><p className="v3-mv-dia">{g.nome} · {g.itens.length === 1 ? '1 peça' : `${g.itens.length} peças`}</p>
      {g.itens.map((p) => <p key={p.chave} className="v3-di-peca"><small className="v3-num">{p.dataTexto}</small><small>{p.formato}</small>{p.id ? <button type="button" className="v3-dm-link" title="Abrir a peça" onClick={() => abrirPeca(p.id)}>{p.nome}</button> : <span title="Esta peça não está mais na lista de agora">{p.nome}</span>}
        <span>{p.statusAgora ? <><s>{p.status}</s> → {p.statusAgora} <em className="v3-ta-selo" data-tom="alerta">Mudou</em></> : p.status}{p.responsavelAgora && <small> · agora com {p.responsavelAgora}</small>}</span></p>)}</div>)}</Janela>);
}
