// CRM E FUNIL (rota `funil`; inventário v3/inventario/comercial.md §3 a §5): as oportunidades em colunas por fase (o
// cartão abre no lugar e arrasta para a fase seguinte), a lista das abertas, as fases Ganho e Perdido, os três números
// e o cartão do VYBES. As contas estão em regras/funil.ts. Edita quem tem acesso ao Comercial; valores só para donos.
// A visão Metas (metas, corrida, formulário público de leads e as janelas dos donos) está em Metas.tsx.
import { motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { cascata, chega, mola } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { pl } from '../../regras/clientes.ts';
import * as F from '../../regras/funil.ts';
import * as M from '../../regras/funilMetas.ts';
import { configurada } from '../../regras/cargaDoTime.ts';
import { abertasPorSemana, type Series } from '../../regras/series.ts';
import { MiniLinha } from './MiniLinha';
import { TimeAguenta } from './TimeAguenta';
import { tomarFase } from './usar';
import { JanelaEtapas, JanelaMetas, JanelaPessoas, MetasLado, MetasMeio, type JanelaDono } from './Metas';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import './comercial.css';

const CRM = '/api/painel?area=crm';
type Visao = 'quadro' | 'lista' | 'metas';
type Esperando = { atendimento?: { clientesEsperando?: { cliente?: string; autor?: string; texto?: string; minutos?: number }[] } };
const NOME_DA_VISAO: Record<Visao, string> = { quadro: 'Quadro', lista: 'Lista', metas: 'Metas' };
type Form = { tipo: 'lead' } | { tipo: 'valor' | 'perder' | 'ganho'; o: F.Op; para?: string };

export default function Funil() {
  const hoje = useHoje(), [per, setPer] = useState({ mes: '', periodo: 'mensal' }), mes = per.mes || hoje.slice(0, 7), [janela, setJanela] = useState<JanelaDono | null>(null);
  const lida = useConsulta<M.DadosM>(`/api/painel?area=comercial&aba=funil&mes=${mes}&periodo=${per.periodo}`, { validade: 60_000 }), d = lida.dados;
  const [visao, setVisao] = useState<Visao>('quadro'), [fase, setFase] = useState(() => tomarFase()), [f, setF] = useState<F.Filtro>(F.FILTRO_INICIAL), [aberta, setAberta] = useState(''), [form, setForm] = useState<Form | null>(null), [sobre, setSobre] = useState(''), [ajuda, setAjuda] = useState(false), [indo, setIndo] = useState('');
  const pend = useConsulta<Esperando>('/api/painel?area=vybes&etapa=pendencias', { validade: 60_000 }), esperando = pend.dados?.atendimento?.clientesEsperando || [];
  const series = useConsulta<Series>('/api/painel?area=series&para=comercial', { validade: 5 * 60_000 }).dados, semanas = abertasPorSemana(series), [espiado, setEspiado] = useState<M.Espiado | null>(null);
  const D = useMemo(() => d && { ...d, mes: d.mes ? { ...d.mes } : undefined }, [d]);
  const postar = async (corpo: Record<string, unknown>, aviso: string, id = '') => { if (indo) return false; setIndo(id || '*');
    try { await pedir(CRM, { method: 'POST', body: JSON.stringify(corpo) }); avisar(aviso, { ms: 4000 }); lida.recarregar(); return true; } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); lida.recarregar(); return false; } finally { setIndo(''); } };
  if (!D || !D.fases) return (<section className="v3-fo v3-ca v3-fu" aria-label="CRM e funil"><header className="v3-hoje-topo"><div><h1>CRM e funil</h1><small>leads, propostas, ganhos e motivos de perda</small></div></header>
    <div className="v3-folha v3-fo-estado">{!d && !lida.erro ? <p className="v3-cq-estado" role="status">Lendo o funil…</p> : <div className="v3-falha" role="alert">{lida.erro?.message || 'O funil não veio inteiro do servidor.'}<button type="button" className="v3-botao" onClick={lida.recarregar}>Tentar de novo</button></div>}</div></section>);

  const emMetas = visao === 'metas' && !fase, verOp = (id: string) => { const o = (D.oportunidades || []).find((x) => x.id === id), fs = o ? F.faseDe(D, o.etapa)?.id : ''; setVisao('quadro'); setFase(fs === 'ganho' || fs === 'perdido' ? fs : ''); setF(F.FILTRO_INICIAL); setAberta(id); };
  const val = F.comValor(D), pode = F.podeEditar(D), N = F.numeros(D, hoje), L = F.laranja(D, hoje), P = F.pe(D), PQ = F.porQueSePerde(D), dn = F.donos(D), abertas = F.emAberto(D, f, hoje), total = (D.oportunidades || []).length;
  const mover = (o: F.Op, etapa: string) => { if (etapa === 'ganho') setForm({ tipo: 'ganho', o }); else void postar(F.CORPO.mover(o, etapa), F.AVISO.etapa, o.id); };
  const agir = (o: F.Op, b: { faz: string; para: string }) => { if (b.faz === 'liguei') void postar(F.CORPO.liguei(o), 'Contato anotado no histórico.', o.id); else if (b.faz === 'mover') mover(o, b.para); else if (b.faz === 'valor') setForm({ tipo: 'valor', o }); else setForm({ tipo: 'perder', o }); };
  const soltar = (alvo: string, id: string) => { setSobre(''); const o = (D.oportunidades || []).find((x) => x.id === id); if (!o) return; const r = F.aoSoltar(D, o, alvo); if (!r) return; if ('erro' in r) avisar(r.erro, { tipo: 'info' }); else mover(o, r.etapa); };
  const focarParada = (id?: string) => { const alvo = id || F.paradas(D, hoje)[0]?.o.id; if (!alvo) return; setVisao('quadro'); setFase('proposta'); setF(F.FILTRO_INICIAL); setAberta(alvo); };
  const alvoDeSoltar = (id: string) => ({ 'data-sobre': sobre === id ? '' : undefined, onDragOver: (e: React.DragEvent) => { if (![...e.dataTransfer.types].includes('text/vybe-oportunidade')) return; e.preventDefault(); if (sobre !== id) setSobre(id); }, onDragLeave: () => setSobre((v) => (v === id ? '' : v)), onDrop: (e: React.DragEvent) => { e.preventDefault(); soltar(id, e.dataTransfer.getData('text/vybe-oportunidade')); } });
  const Detalhe = ({ o }: { o: F.Op }) => { const x = F.detalhe(D, o, hoje); const pk = (D.pacotes || []).find((p) => String(p.id) === String(o.pacote_id)), fs = F.faseDe(D, o.etapa)?.id; return <div className="v3-fu-det">{x.linhas.map((t) => <p key={t}>{t}</p>)}{pk && (fs === 'proposta' || fs === 'follow_up') && configurada(D.capacidade) && <p>Mais uma venda de {pk.nome}: <TimeAguenta compacto cap={D.capacidade} acrescimo={pk.carga || {}} /></p>}{x.botoes.length > 0 && <span className="v3-fo-acoes">{x.botoes.map((b) => <button key={b.texto} type="button" className="v3-ficha" disabled={indo === o.id} title={b.faz === 'mover' ? `Para ${F.nomeDaEtapa(D, b.para)}` : b.faz === 'liguei' ? 'Anota o contato no histórico do CRM' : undefined} onClick={(e) => { e.stopPropagation(); agir(o, b); }}>{b.texto}</button>)}</span>}</div>; };
  const Linha = ({ o }: { o: F.Op }) => { const s = F.selo(D, o, hoje), ab = aberta === o.id; return (<div className="v3-ca-bloco" data-aberta={ab || undefined}><div className="v3-fu-lin" role="row" aria-expanded={ab} onClick={() => setAberta(ab ? '' : o.id)}><i data-tom={s.tom || undefined} aria-hidden="true" /><span><b>{o.nome}</b> · {F.nomeDaEtapa(D, o.etapa)}</span><span data-tom={s.tom || undefined}>{[F.valorDe(D, o), s.texto].filter(Boolean).join(' · ')}</span><em title={o.responsavel_nome || 'Sem responsável'}>{F.iniciais(o.responsavel_nome)}</em></div>{ab && <Detalhe o={o} />}</div>); };
  const daFase = fase ? F.daFase(D, fase, f) : [], nomeDaFase = (D.fases || []).find((x) => x.id === fase)?.nome || '';

  return (
    <motion.section className="v3-fo v3-ca v3-fu" variants={cascata()} initial="fora" animate="dentro" aria-label="CRM e funil">
      <motion.header className="v3-hoje-topo" variants={chega}><div><h1>CRM e funil</h1><small>{emMetas ? M.frase(D, hoje) : F.frase(D).replace(/^CRM e funil · /, '')}</small></div>
        <div className="v3-hoje-topo-lado"><div className="v3-seg v3-im-seg" role="radiogroup" aria-label="Visão do funil">{(['quadro', 'lista', 'metas'] as Visao[]).map((id) => <button key={id} type="button" role="radio" aria-checked={!fase && visao === id} aria-pressed={!fase && visao === id} onClick={() => { setFase(''); setVisao(id); }}>{!fase && visao === id && <motion.span layoutId="fu-visao" className="v3-seg-marca" transition={mola.deslizar} />}<span>{NOME_DA_VISAO[id]}</span></button>)}</div>
          {!emMetas && <><select className="v3-fo-sel v3-ca-head" aria-label="Dono das oportunidades" value={f.dono} onChange={(e) => setF((x) => ({ ...x, dono: e.target.value }))}><option value="">Dono: todos</option>{dn.nomes.map((n) => <option key={n} value={n}>{n}</option>)}{dn.semDono && <option value={F.SEM_DONO}>sem responsável</option>}</select>
          <input type="search" className="v3-fo-busca" placeholder="Buscar empresa" aria-label="Buscar empresa" maxLength={60} value={f.busca} onChange={(e) => setF((x) => ({ ...x, busca: e.target.value }))} /></>}
          <button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda((v) => !v)}>Como funciona</button>
          {pode && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setForm({ tipo: 'lead' })}>Novo lead</button>}</div></motion.header>

      <motion.div className="v3-ca-main v3-fu-main" data-metas={emMetas || undefined} variants={chega}>
        {D.valor_disponivel === false && <div className="v3-folha v3-ca-ajuda" role="status"><p>O valor da negociação ainda não está disponível. O funil já funciona; valor e follow-up aparecem aqui assim que estiverem disponíveis.</p></div>}
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{F.AJUDA}</p></div>}
        {emMetas ? <MetasMeio d={D} hoje={hoje} mes={mes} periodo={per.periodo} aoPeriodo={(m, p) => setPer({ mes: m, periodo: p })} abrir={setJanela} recarregar={lida.recarregar} aoEspiar={(filtro, extra) => { const e = M.espiar(D, filtro, extra); if (e) setEspiado(e); }} /> : <>
        <div className="v3-fo-nums v3-ch-nums">{N.map((n) => { const dentro = <><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}{n.de && <i> {n.de}</i>}</b><span>{n.sub}</span>{n.barra != null && <i className="v3-fu-barra"><i style={{ width: `${n.barra}%` }} /></i>}{n.id === 'negociacao' && semanas && <MiniLinha valores={semanas} descricao={`Oportunidades abertas nas últimas ${semanas.length} semanas: de ${semanas[0]} para ${semanas[semanas.length - 1]}`} />}</>; return (n.id === 'paradas' && n.valor !== '0') || n.id === 'meta' ? <button key={n.id} type="button" className="v3-folha v3-fo-num" title={n.id === 'meta' ? 'Ver as metas' : 'Abrir a proposta mais parada'} onClick={() => { if (n.id === 'meta') { setFase(''); setVisao('metas'); } else focarParada(); }}>{dentro}</button> : <div key={n.id} className="v3-folha v3-fo-num">{dentro}</div>; })}</div>

        {fase ? (<section className="v3-folha v3-ca-folha v3-fu-folha" aria-label={nomeDaFase}><div className="v3-fl-cab"><h2>{nomeDaFase} <small>· {daFase.length}</small></h2><button type="button" className="v3-ficha" onClick={() => { setFase(''); setF((x) => ({ ...x, motivo: '' })); }}>voltar ao quadro</button></div>
          {fase === 'perdido' && PQ.total > 0 && <p className="v3-fo-fichas" role="radiogroup" aria-label="Filtrar perdidas por motivo"><button type="button" role="radio" className="v3-ficha" aria-checked={!f.motivo} onClick={() => setF((x) => ({ ...x, motivo: '' }))}>Todos <b className="v3-num">{PQ.total}</b></button>{(D.resumo?.motivos_perda || []).filter((m) => m.quantidade > 0).map((m) => <button key={m.id} type="button" role="radio" className="v3-ficha" aria-checked={f.motivo === m.id} title={m.percentual == null ? undefined : `${Math.round(m.percentual)}% das perdas`} onClick={() => setF((x) => ({ ...x, motivo: m.id }))}>{m.nome} <b className="v3-num">{m.quantidade}</b></button>)}</p>}
          {!daFase.length ? <p className="v3-cq-estado">{F.vazioDaFase(fase, f.motivo)}</p> : <div className="v3-ca-lista" role="table" aria-label={nomeDaFase}>{daFase.map((o) => <Linha key={o.id} o={o} />)}</div>}</section>)
        : visao === 'lista' ? (<section className="v3-folha v3-ca-folha v3-fu-folha" aria-label="Abertas"><div className="v3-fl-cab"><h2>Abertas <small>· {abertas.length} · da proposta mais parada para a mais nova</small></h2></div>
          {!abertas.length ? <p className="v3-cq-estado">{total ? 'Nenhuma oportunidade em negociação.' : 'Nenhuma oportunidade ainda.'}</p> : <div className="v3-ca-lista" role="table" aria-label="Abertas">{abertas.map((o) => <Linha key={o.id} o={o} />)}</div>}</section>)
        : (<div className="v3-fu-quadro" style={{ ['--n' as string]: F.fasesAbertas(D).length }} aria-label="Fases do funil">{F.fasesAbertas(D).map((fs) => { const c = F.coluna(D, fs, f); return (
          <section key={fs.id} className="v3-folha v3-fu-col" aria-label={`${fs.nome}: ${c.ops.length}`} {...alvoDeSoltar(fs.id)}>
            <header><span title={fs.nome}><b>{c.nome}</b> <small className="v3-num">{c.ops.length}</small></span>{c.soma && <small className="v3-num">{c.soma}</small>}</header>
            <div>{c.ops.map((o) => { const s = F.selo(D, o, hoje), ab = aberta === o.id, v = F.valorDe(D, o); return (<div key={o.id} className="v3-fu-cartao" data-aberta={ab || undefined} draggable={pode || undefined} onDragStart={(e) => { e.dataTransfer.setData('text/vybe-oportunidade', o.id); e.dataTransfer.effectAllowed = 'move'; }}>
              <button type="button" aria-expanded={ab} onClick={() => setAberta(ab ? '' : o.id)}><b>{o.nome}</b><span>{v || o.responsavel_nome || 'Sem responsável'}</span><small><span data-tom={s.tom || undefined}>{s.texto}</span><em title={o.responsavel_nome || 'Sem responsável'}>{F.iniciais(o.responsavel_nome)}</em></small></button>{ab && <Detalhe o={o} />}</div>); })}</div>
            {c.sdr && <footer><small title={c.sdr.dica || undefined}>{c.sdr.texto}</small>{pode && <button type="button" className="v3-dm-link" aria-haspopup="dialog" onClick={() => setForm({ tipo: 'lead' })}>+ lead aqui</button>}</footer>}
          </section>); })}</div>)}

        <div className="v3-fu-pe"><button type="button" className="v3-folha" aria-pressed={fase === 'ganho'} {...alvoDeSoltar('ganho')} onClick={() => setFase(fase === 'ganho' ? '' : 'ganho')}><b>Ganho</b><span>{P.ganho.texto}</span>{P.ganho.valor && <em className="v3-num">{P.ganho.valor}</em>}</button>
          <button type="button" className="v3-folha" aria-pressed={fase === 'perdido'} onClick={() => setFase(fase === 'perdido' ? '' : 'perdido')}><b>Perdido</b><span>{P.perdido.texto}</span>{P.perdido.valor && <em className="v3-num">{P.perdido.valor}</em>}</button></div></>}
      </motion.div>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        {emMetas ? <MetasLado d={D} hoje={hoje} abrir={setJanela} aoFunil={() => { setFase(''); setVisao('quadro'); }} aoVerOp={verOp} recarregar={lida.recarregar} /> : <>
        <div className="v3-borda-luz v3-acao" role="status" aria-label="O que pede ação agora"><div className="v3-borda-luz-dentro v3-guia"><small>VYBES · {L.assunto}</small><div className="v3-guia-frase">{L.numero && <b className="v3-guia-num v3-num">{L.numero}</b>}<b>{L.titulo}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
          <span className="v3-fl-botoes">{L.caso === 'parada' && <><button type="button" className="v3-botao" data-tipo="claro" onClick={() => focarParada(L.alvo)}>Ver a proposta</button><button type="button" className="v3-botao" onClick={() => irPara('conversas')}>Retomar a conversa</button></>}
            {L.caso === 'negociacao' && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => { setFase(''); setVisao(visao === 'lista' ? 'quadro' : 'lista'); }}>{visao === 'lista' && !fase ? 'Ver o quadro' : 'Ver a lista'}</button>}
            {L.caso === 'vazio' && pode && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setForm({ tipo: 'lead' })}>{total ? 'Cadastrar lead' : 'Cadastrar o primeiro lead'}</button>}</span></div></div>
        <section className="v3-folha v3-cq-bloco" aria-label="Por que se perde"><header><h2>Por que se perde</h2><small>{pl(PQ.total, 'perdida', 'perdidas')}</small></header>
          {!PQ.linhas.length ? <p className="v3-cq-estado">Nenhuma perda registrada.</p> : PQ.linhas.map((m) => <button key={m.id} type="button" className="v3-cq-item v3-ca-pesa" title={m.percentual == null ? undefined : `${Math.round(m.percentual)}% das perdas`} onClick={() => { setF((x) => ({ ...x, motivo: m.id })); setFase('perdido'); }}><span><b>{m.nome}</b><i style={{ width: `${m.pct}%` }} /></span><small className="v3-num">{m.quantidade}</small></button>)}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Conversas"><header><h2>Conversas</h2><small>WhatsApp, só leitura</small></header>{esperando.slice(0, 2).map((c, k) => <button key={`${c.cliente}:${k}`} type="button" className="v3-cq-item" title={`${c.autor || 'Cliente'}: ${c.texto || ''}`} onClick={() => irPara('conversas')}><span className="v3-fu-espera"><b>{c.cliente || 'Cliente'}</b><small>{c.texto || 'esperando resposta'}</small></span></button>)}
          {!esperando.length && <button type="button" className="v3-cq-item" onClick={() => irPara('conversas')}><span><b>Abrir as conversas</b></span><small>{pend.dados ? 'ninguém esperando' : 'quem espera resposta'}</small></button>}{esperando.length > 2 && <button type="button" className="v3-dm-link" onClick={() => irPara('conversas')}>ver os {esperando.length}</button>}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>
          <button type="button" className="v3-cq-item" onClick={() => irPara('pacotes')}><span><b>Produtos e pacotes</b></span><small>{pl((D.pacotes || []).length, 'ativo', 'ativos')}</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('orcamentos')}><span><b>Orçamentos</b></span></button>
          <button type="button" className="v3-cq-item" onClick={() => irPara('contratos')}><span><b>Contratos</b></span></button><button type="button" className="v3-cq-item" onClick={() => irPara('churn')}><span><b>Churn</b></span></button></section></>}
      </motion.aside>

      {espiado && <Janela titulo={espiado.titulo} sub="Clique para ver no funil" largura={520} aoFechar={() => setEspiado(null)}>{!espiado.itens.length ? <p className="v3-cq-estado">{espiado.vazio}</p> : <div className="v3-fm-espia">{espiado.itens.map((i) => <button key={i.id} type="button" onClick={() => { setEspiado(null); verOp(i.id); }}><span><b>{i.nome}</b><small>{i.sub}</small></span>{i.valor && <em className="v3-num">{i.valor}</em>}</button>)}</div>}</Janela>}
      {janela === 'metas' && <JanelaMetas d={D} mes={mes} aoFechar={() => setJanela(null)} aoGravar={lida.recarregar} />}
      {janela === 'pessoas' && <JanelaPessoas d={D} mes={mes} aoFechar={() => setJanela(null)} aoGravar={lida.recarregar} />}
      {janela === 'etapas' && <JanelaEtapas d={D} aoFechar={() => setJanela(null)} aoGravar={lida.recarregar} />}
      {form?.tipo === 'lead' && <NovoLead aoFechar={() => setForm(null)} aoGravar={() => lida.recarregar()} />}
      {form?.tipo === 'valor' && <ValorDaOp o={form.o} d={D} aoFechar={() => setForm(null)} aoGravar={() => lida.recarregar()} />}
      {form?.tipo === 'perder' && <Perder o={form.o} d={D} aoFechar={() => setForm(null)} aoGravar={() => lida.recarregar()} />}
      {form?.tipo === 'ganho' && (() => { const o = form.o, pacote = (D.pacotes || []).find((p) => String(p.id) === String(o.pacote_id))?.nome; return (
        <Janela titulo={`Fechar negócio · ${o.nome}`} sub="Registra o ganho no funil" largura={460} aoFechar={() => setForm(null)} pe={<><button type="button" className="v3-botao" onClick={() => setForm(null)}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(indo)} onClick={async () => { if (await postar(F.CORPO.mover(o, 'ganho'), F.AVISO.etapa, o.id)) setForm(null); }}>{indo ? 'Registrando…' : 'Registrar ganho'}</button></>}>
          <p className="v3-cl-apoio">{pacote ? <>Pacote: <b>{pacote}</b>.</> : val ? 'Sem pacote informado: informe o pacote em "Valor" antes, se quiser que ele entre na conta dos produtos.' : 'Sem pacote informado. Só os donos informam o pacote e o valor.'}{val && (o.valor_mensal || o.valor_avulso) ? ` ${F.valorDe(D, o)}.` : ''}</p>{pacote && <TimeAguenta cap={D.capacidade} acrescimo={(D.pacotes || []).find((p) => String(p.id) === String(o.pacote_id))?.carga || {}} />}</Janela>); })()}
    </motion.section>
  );
}

function NovoLead({ aoFechar, aoGravar }: { aoFechar: () => void; aoGravar: () => void }) {
  const [l, setL] = useState<F.Lead>(F.LEAD_VAZIO), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const salvar = async (e: FormEvent) => { e.preventDefault(); const r = F.recusaDoLead(l); if (r) { setErro(r); return; } setErro(''); setIndo(true);
    try { const resp = await pedir<{ criada?: boolean }>(CRM, { method: 'POST', body: JSON.stringify(F.CORPO.criar(l)) }); if (resp.criada === false) { setErro(F.AVISO.repetida); return; } avisar(F.AVISO.salvo); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (<Janela titulo="Novo lead" sub="Entra em Novo, na etapa Empresa" largura={480} aoFechar={aoFechar}><form className="v3-fo-form" onSubmit={salvar}>
    <label><b>Empresa</b><input data-foco="" maxLength={200} value={l.nome} onChange={(e) => setL({ ...l, nome: e.target.value })} /></label>
    <div className="v3-fu-par"><label><b>CNPJ (opcional)</b><input maxLength={30} inputMode="numeric" value={l.cnpj} onChange={(e) => setL({ ...l, cnpj: e.target.value })} /><small className="v3-cl-apoio">14 dígitos; evita a mesma empresa duas vezes</small></label><label><b>Setor (opcional)</b><input maxLength={200} value={l.setor_empresa} onChange={(e) => setL({ ...l, setor_empresa: e.target.value })} /></label></div>
    <p className="v3-cl-apoio">Responsável, contato e próxima ação se definem no CRM do 1º andar.</p>{erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
    <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Pôr no funil'}</button></p></form></Janela>);
}
function ValorDaOp({ o, d, aoFechar, aoGravar }: { o: F.Op; d: F.Dados; aoFechar: () => void; aoGravar: () => void }) {
  const [v, setV] = useState<F.Valor>(() => F.valorInicial(o)), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const salvar = async (e: FormEvent) => { e.preventDefault(); const r = F.recusaDoValor(v); if (r) { setErro(r); return; } setErro(''); setIndo(true); try { await pedir(CRM, { method: 'POST', body: JSON.stringify(F.CORPO.valor(o, v)) }); avisar(F.AVISO.salvo); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (<Janela titulo={`Valor · ${o.nome}`} sub="Só os donos veem e mudam o valor" largura={480} aoFechar={aoFechar}><form className="v3-fo-form" onSubmit={salvar}>
    <div><label><b>Valor mensal (recorrente, R$)</b><input data-foco="" inputMode="decimal" value={v.valor_mensal} onChange={(e) => setV({ ...v, valor_mensal: e.target.value })} /></label><label><b>Valor avulso (R$)</b><input inputMode="decimal" value={v.valor_avulso} onChange={(e) => setV({ ...v, valor_avulso: e.target.value })} /></label></div>
    <label><b>Pacote</b><select value={v.pacote_id} onChange={(e) => setV({ ...v, pacote_id: e.target.value })}><option value="">Sem pacote</option>{(d.pacotes || []).map((p) => <option key={p.id} value={String(p.id)}>{p.nome}</option>)}</select></label>
    {v.pacote_id && <TimeAguenta cap={d.capacidade} acrescimo={(d.pacotes || []).find((p) => String(p.id) === v.pacote_id)?.carga || {}} />}
    {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar'}</button></p></form></Janela>);
}
function Perder({ o, d, aoFechar, aoGravar }: { o: F.Op; d: F.Dados; aoFechar: () => void; aoGravar: () => void }) {
  const [motivo, setMotivo] = useState(''), [texto, setTexto] = useState(''), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const salvar = async (e: FormEvent) => { e.preventDefault(); const r = F.recusaDaPerda(motivo, texto); if (r) { setErro(r); return; } setErro(''); setIndo(true); try { await pedir(CRM, { method: 'POST', body: JSON.stringify(F.CORPO.perder(o, motivo, texto)) }); avisar(F.AVISO.salvo); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (<Janela titulo={`Marcar perdido · ${o.nome}`} sub="O motivo alimenta “Por que se perde”" largura={480} aoFechar={aoFechar}><form className="v3-fo-form" onSubmit={salvar}>
    <label><b>Motivo da perda</b><select data-foco="" value={motivo} onChange={(e) => setMotivo(e.target.value)}><option value="">Escolha o motivo</option>{(d.motivos || []).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
    <label><b>Detalhe{motivo === 'outro' ? ' (obrigatório em "Outro")' : ''}</b><textarea rows={3} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
    {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}<p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tom="perigo" disabled={indo}>{indo ? 'Salvando…' : 'Marcar perdido'}</button></p></form></Janela>);
}
