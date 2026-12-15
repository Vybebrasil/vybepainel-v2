// GESTÃO › VISÃO GERAL, a vista AGÊNCIA e os BOTS (inventário gestao-visao-diario-performance.md §2, §3 e §9): um
// cartão por área, o cartão laranja, "Esta semana", "Abrir" e a dobra de números e gráficos; e a tabela dos agentes
// do prédio, usada na vista Time. As contas estão em regras/gestaoAgencia.ts. O dinheiro só é pedido para dono.
import { useMemo, useRef, useState } from 'react';
import { irPara } from '../../casca/rota';
import { useConsulta } from '../../dados/api';
import { useClientes } from '../../dados/clientes';
import { ROTA_DO_FINANCEIRO } from '../../dados/financeiro';
import { useSessao } from '../../dados/sessao';
import type { Peca } from '../../regras/fila.ts';
import type { Tudo } from '../../regras/gestao.ts';
import * as A from '../../regras/gestaoAgencia.ts';
import { contaDaSaude } from '../../regras/saude.ts';
import { MiniLinha } from '../comercial/MiniLinha';
import { abrirFicha } from '../clientes/fichaAberta';
import { Barras, LinhasZero } from '../financas/Graficos';
// @ts-ignore -- módulo puro do prédio (o mesmo que o sistema atual usa para o estado de cada agente)
import { apresentarAgente } from '../../../../mundo/atividade-agentes.mjs';

type Abrir = (chave: string) => void;
export function PeriodoDoTopo({ per, setPer, hoje }: { per: A.Periodo; setPer: (p: A.Periodo) => void; hoje: string }) {
  const ops = A.opcoesDoPeriodo(per, hoje);
  return (<><span className="v3-seg" role="group" aria-label="Período do dinheiro e do comercial">{(['mensal', 'anual'] as const).map((t) => <button key={t} type="button" aria-pressed={per.tipo === t} onClick={() => setPer({ tipo: t, mes: t === 'anual' ? `${hoje.slice(0, 4)}-${hoje.slice(5, 7)}` : hoje.slice(0, 7) })}>{per.tipo === t && <span className="v3-seg-marca" />}<span>{t === 'mensal' ? 'Mensal' : 'Anual'}</span></button>)}</span>
    <select className="v3-ge-sel" aria-label={per.tipo === 'anual' ? 'Ano' : 'Mês'} value={ops.some((o) => o.valor === per.mes) ? per.mes : ops[0]?.valor} onChange={(e) => setPer({ ...per, mes: e.target.value })}>{ops.map((o) => <option key={o.valor} value={o.valor}>{o.nome}</option>)}</select></>);
}

function Desenho({ g }: { g: A.Cartao['grafico'] }) {
  if (g.tipo === 'rosca') return <span className="v3-ge-rosca" role="img" aria-label={`${g.descricao}: ${g.valores[0] || 0} de 100`} style={{ ['--v' as string]: g.valores[0] || 0 }} />;
  if (g.valores.length < 2 || !g.valores.some((v) => v)) return <span className="v3-ge-semdesenho" aria-hidden="true" />;
  if (g.tipo === 'barras') { const m = Math.max(1, ...g.valores); return <span className="v3-ge-minibarras" role="img" aria-label={`${g.descricao}: ${g.valores.join(', ')}`}>{g.valores.map((v, i) => <i key={i} style={{ height: `${Math.max(6, (v / m) * 100)}%` }} />)}</span>; }
  const min = Math.min(...g.valores); return <MiniLinha valores={g.valores.map((v) => v - Math.min(0, min))} descricao={g.descricao} altura={44} />;
}

export function Agencia({ N, per, hoje, pecas, abrir, irVista }: { N: Tudo; per: A.Periodo; hoje: string; pecas: Peca[]; abrir: Abrir; irVista: (v: string) => void }) {
  const { estado } = useSessao(), pessoa = estado.fase === 'dentro' ? estado.pessoa : null, dono = Boolean(pessoa?.dono), cadastro = useClientes(), dobraRef = useRef<HTMLDetailsElement>(null), [dobra, setDobra] = useState(false);
  const fin = useConsulta<A.Fin>(dono ? ROTA_DO_FINANCEIRO : null, { validade: 60_000 }), com = useConsulta<A.Com>(`/api/painel?area=comercial&aba=funil&mes=${per.mes}&periodo=${per.tipo}`, { validade: 60_000 });
  const cart = useConsulta<A.Cart & { sinais?: unknown }>('/api/painel?area=carteira', { validade: 2 * 60_000 }), serie = useConsulta<{ atrasadas?: { pontos?: { valor: number }[] } }>('/api/painel?area=series&para=setor', { validade: 5 * 60_000 });
  const saude = useMemo(() => (cadastro.length ? (contaDaSaude(pecas, cadastro, cart.dados as never, hoje) as A.Saude | null) : null), [pecas, cadastro, cart.dados, hoje]);
  const cartoes = [A.producao(N, (serie.dados?.atrasadas?.pontos || []).map((p) => p.valor)), ...(dono ? [A.financas(fin.dados, per, hoje)] : []), A.clientes(saude, N, cart.dados, per), A.comercial(com.dados, com.erro ? 'sem números agora' : '', dono, per)];
  const L = A.laranja(N, cartoes), S = A.estaSemana(N), D = dobra ? A.dobra(N, fin.dados, com.dados, saude, cart.dados, per, hoje, dono) : null;
  const ir = (l: { espiar?: string; vista?: string; rota?: string }) => (l.espiar ? abrir(l.espiar) : l.vista ? irVista(l.vista) : l.rota ? irPara(l.rota) : undefined);
  const abrirDobra = () => { setDobra(true); if (dobraRef.current) { dobraRef.current.open = true; dobraRef.current.scrollIntoView({ block: 'start', behavior: 'smooth' }); } };

  return (<>
    <div className="v3-ge-agencia">
      <div className="v3-ge-cartoes" data-n={cartoes.length}>{cartoes.map((c) => (<section key={c.id} className="v3-folha v3-cq-bloco v3-ge-cartao" aria-label={c.nome}>
        <header><h2>{c.nome}{c.selo && <small> · {c.selo}</small>}</h2><button type="button" className="v3-dm-link" onClick={() => ir(c.elo)}>{c.elo.texto}</button></header>
        <div className="v3-ge-topo">{c.espiar ? <button type="button" className="v3-ge-numero v3-num" data-tom={c.tom || undefined} title="Ver a lista" onClick={() => abrir(c.espiar!)}>{c.numero}</button> : <b className="v3-ge-numero v3-num" data-tom={c.tom || undefined}>{c.numero}</b>}<p>{c.frase}</p><Desenho g={c.grafico} /></div>
        <div className="v3-ge-linhas">{c.linhas.map((l) => { const dentro = <><i data-tom={l.tom || undefined} /><span>{l.texto}</span><small>{l.quando}</small></>; return l.espiar || l.vista || l.rota ? <button key={l.texto} type="button" onClick={() => ir(l)}>{dentro}</button> : <p key={l.texto}>{dentro}</p>; })}</div>
        {c.id === 'comercial' && com.erro && <button type="button" className="v3-dm-link" onClick={com.recarregar}>tentar de novo</button>}</section>))}</div>
      <aside className="v3-ge-consulta" aria-label="Onde pesa agora, a semana e atalhos">
        <section className="v3-borda-luz v3-acao" aria-label="VYBES: onde pesa agora"><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>VYBES · onde pesa agora</small><p>{L.numero && <b className="v3-num">{L.numero}</b>}<span>{L.frase}</span></p><p className="v3-ge-apoio">{L.apoio}</p>
          <p className="v3-ge-botoes">{L.botao && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrir(L.espiar)}>{L.botao}</button>}<button type="button" className="v3-botao" onClick={() => irPara('performance')}>Ver por etapa</button></p></div></section>
        <section className="v3-folha v3-cq-bloco" aria-label="Esta semana"><header><h2>Esta semana</h2><button type="button" className="v3-dm-link" onClick={() => irVista('semana')}>ver a semana</button></header>
          {S.vazio ? <p className="v3-cq-estado">{S.vazio}</p> : <><LinhasZero series={S.series} rotulos={S.rotulos} descricao="Previstas, prontas e finalizadas acumuladas na semana" altura={96} /><div className="v3-oc-minis">{S.minis.map((m) => <span key={m.rotulo}><b className="v3-num">{m.valor}</b><small>{m.rotulo}</small></span>)}</div></>}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>{A.abrir(dono).map((x) => <button key={x.nome} type="button" className="v3-cq-item" onClick={() => (x.dobra ? abrirDobra() : x.vista ? irVista(x.vista) : irPara(x.rota!))}><span><b>{x.nome}</b></span><small>{x.sub}</small></button>)}</section>
      </aside>
    </div>
    <details ref={dobraRef} className="v3-folha v3-ge-dobra" onToggle={(e) => setDobra((e.currentTarget as HTMLDetailsElement).open)}><summary>Dinheiro, comercial, clientes e time em números e gráficos</summary>
      {D && <div className="v3-ge-dentro"><div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: Math.min(5, D.kpis.length) }}>{D.kpis.map((k) => <div key={k.id} className="v3-folha v3-fo-num"><small>{k.rotulo}</small><b className="v3-num" data-tom={k.tom || undefined}>{k.valor}</b><span>{k.sub}</span></div>)}</div>
        <div className="v3-fn-par v3-ge-meio">
          {D.metas.length > 0 && <section className="v3-cq-bloco" aria-label="Metas do comercial"><header><h2>Metas do comercial</h2><button type="button" className="v3-dm-link" onClick={() => irPara('funil')}>Comercial →</button></header><div className="v3-ge-deitadas">{D.metas.map((b) => <div key={b.chave}><span><b>{b.nome}</b></span><i><i data-tom={b.tom || undefined} style={{ width: `${b.pct}%` }} /></i><em className="v3-num">{b.valor}</em></div>)}</div></section>}
          {D.dinheiro ? <section className="v3-cq-bloco" aria-label={D.dinheiro.titulo}><header><h2>{D.dinheiro.titulo}</h2><button type="button" className="v3-dm-link" onClick={() => irPara('fin_analise')}>Finanças →</button></header><Barras series={D.dinheiro.series} rotulos={D.dinheiro.rotulos} descricao="Entradas e saídas por mês" altura={120} /></section>
          : D.negocios ? <section className="v3-cq-bloco" aria-label={D.negocios.titulo}><header><h2>{D.negocios.titulo}</h2><button type="button" className="v3-dm-link" onClick={() => irPara('funil')}>Comercial →</button></header><Barras series={D.negocios.series} rotulos={D.negocios.rotulos} descricao="Negócios fechados por mês" altura={120} /></section> : null}
          <section className="v3-cq-bloco" aria-label="Clientes prioritários"><header><h2>Clientes prioritários</h2><button type="button" className="v3-dm-link" onClick={() => irPara('carteira')}>Clientes →</button></header>{!D.prioritarios.length ? <p className="v3-cq-estado">A saúde ainda está sendo calculada.</p> : <div className="v3-ge-deitadas">{D.prioritarios.map((b) => <button key={b.chave} type="button" onClick={() => abrirFicha(b.cliente!)}><span><b>{b.nome}</b></span><i><i data-tom={b.tom || undefined} style={{ width: `${b.pct}%` }} /></i><em className="v3-num">{b.valor}</em></button>)}</div>}</section>
          <section className="v3-cq-bloco" aria-label="Carteira e cobertura"><header><h2>Carteira e cobertura da semana</h2><button type="button" className="v3-dm-link" onClick={() => irVista('semana')}>Semana →</button></header>
            {D.carteira && <div className="v3-oc-minis">{D.carteira.map((m) => <span key={m.rotulo}><b className="v3-num">{m.valor}</b><small>{m.rotulo}</small></span>)}</div>}
            <div className="v3-oc-minis">{D.cobertura.map((m) => <button key={m.rotulo} type="button" onClick={() => abrir(m.espiar)}><b className="v3-num">{m.valor}</b><small>{m.rotulo}</small></button>)}</div></section>
        </div>
        <p className="v3-cl-apoio">Entregas por semana e a carga do time estão nas vistas <button type="button" className="v3-dm-link" onClick={() => irVista('historico')}>Histórico e projeção</button> e <button type="button" className="v3-dm-link" onClick={() => irVista('time')}>Time</button>.</p></div>}</details></>);
}

// Os agentes do prédio: estado, o que está em curso e o que cobrar. A central pode estar desligada (aí a tela diz).
export function Bots() {
  const lida = useConsulta<{ agentes?: A.Agente[] }>('/api/painel?area=vybes&etapa=agentes', { validade: 30_000 }), brutos = Array.isArray(lida.dados?.agentes) ? lida.dados!.agentes! : [];
  const B = A.bots(brutos.map((a) => ({ ...a, ...(apresentarAgente({ ultimos: [], ...a }) as A.Agente) })));
  return (<section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Bots (agentes do prédio)"><header><h2>Bots (agentes do prédio)</h2><small>{B.linhas.length ? `${B.numero.valor} · ${B.numero.sub}` : 'estado, tarefas em curso e falhas'}</small></header>
    {!B.linhas.length ? <p className="v3-cq-estado">{A.avisoDosBots(lida.carregando, lida.erro?.message || '')} {!lida.carregando && <button type="button" className="v3-dm-link" onClick={lida.recarregar}>tentar de novo</button>}</p>
    : <table className="v3-an-tab v3-ge-tab"><thead><tr><th>Agente</th><th>Estado</th><th>Em curso</th><th>Últimas</th><th>Falhas</th><th>O que cobrar</th></tr></thead><tbody>{B.linhas.map((l) => <tr key={l.id}><th>{l.agente}{l.nome && <small> · {l.nome}</small>}</th><td><em className="v3-ta-selo" data-tom={l.tom || undefined}>{l.estado}</em></td><td>{l.emCurso}</td><td>{l.ultimas}</td><td data-tom={l.falhas ? 'perigo' : undefined}>{l.falhas}</td><td>{l.cobrar}</td></tr>)}</tbody></table>}</section>);
}
