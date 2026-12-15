// CHURN (rota `churn`; inventário v3/inventario/carteira.md §8): quem saiu, por quê e quanto tempo ficou. Os três
// números do mês, as saídas por mês, os motivos, a retenção por mês de entrada e a lista de quem saiu; ao lado, o cartão
// do VYBES, quem está em risco alto na Saúde e a retenção por ano. As contas estão em regras/churn.ts (sobre
// vybe-carteira-saude.js). Só os donos veem a receita e classificam uma saída; o servidor confere de novo.
import { motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { cascata, chega } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import * as H from '../../regras/churn.ts';
import { situacaoDe, type Ficha } from '../../regras/clientes.ts';
import { contaDaSaude } from '../../regras/saude.ts';
import { abrirFicha } from '../clientes/fichaAberta';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import './carteira.css';

const ROTA = '/api/painel?area=carteira';
type Meio = 'mes' | 'motivos' | 'retencao';

export default function Churn() {
  const hoje = useHoje(), lida = useConsulta<H.DaCarteira>(ROTA, { validade: 2 * 60_000 }), d = lida.dados, cadastro = useConsulta<{ clientes?: Ficha[] }>('/api/painel?area=clientes', { validade: 10 * 60_000 }), { pecas, pronto } = usePecas();
  const [mes, setMes] = useState(hoje.slice(0, 7)), [f, setF] = useState<H.Filtro>(H.FILTRO_INICIAL), [abertas, setAbertas] = useState<Set<string>>(new Set()), [meio, setMeio] = useState<Meio>('mes'), [ajuda, setAjuda] = useState(false), [form, setForm] = useState<H.Saida | null>(null), [registrar, setRegistrar] = useState(false);
  const [tipo, setTipo] = useState('mensal');
  const Q = useMemo(() => H.quadro(d, mes, tipo), [d, mes, tipo]), R = useMemo(() => H.retencao(d, hoje), [d, hoje]);
  const emRisco = useMemo(() => { const c = pronto && cadastro.dados ? contaDaSaude(pecas, cadastro.dados.clientes || [], d as never, hoje) : null; return (c?.clientes || []).filter((x) => x.risco === 'alto').map((x) => ({ nome: x.nome, score: x.score })); }, [pronto, pecas, cadastro.dados, d, hoje]);
  const dinheiro = Boolean(d?.pode?.ver_dinheiro), ligado = d?.churn?.disponivel !== false, pode = Boolean(d?.pode?.churn && ligado && dinheiro);
  if (!d || !Q) return (<section className="v3-fo v3-ca v3-ch" aria-label="Churn"><header className="v3-hoje-topo"><div><h1>Churn</h1><small>{H.frase(null, 0, true)}</small></div></header>
    <div className="v3-folha v3-fo-estado">{!d && !lida.erro ? <p className="v3-cq-estado" role="status">Lendo a carteira…</p> : <div className="v3-falha" role="alert">{lida.erro?.message || 'A base de clientes não carregou.'}<button type="button" className="v3-botao" onClick={lida.recarregar}>Tentar de novo</button></div>}</div></section>);

  const ativos = cadastro.dados?.clientes ? cadastro.dados.clientes.filter((c) => situacaoDe(c) === 'ativos').length : ((d.clientes as { ativo?: boolean }[]) || []).filter((c) => c.ativo !== false).length;
  const linhas = H.lista(Q, f), cont = H.contagens(Q, f), N = H.numeros(Q, dinheiro), L = H.laranja(Q, dinheiro, emRisco), V = H.vazio(Q, f), M = H.motivos(f.historico ? Q.todas : Q.lista), anos = H.porAno(d);
  const abrirCliente = (nome: string) => { abrirFicha(nome); irPara('clientes'); };
  return (
    <motion.section className="v3-fo v3-ca v3-ch" variants={cascata()} initial="fora" animate="dentro" aria-label="Churn">
      <motion.header className="v3-hoje-topo" variants={chega}><div><h1>Churn</h1><small>{H.frase(Q, ativos, dinheiro)}</small></div>
        <div className="v3-hoje-topo-lado"><span className="v3-fo-fichas v3-ca-per" role="radiogroup" aria-label="Período">{[['mensal', 'Mês'], ['anual', 'Ano']].map(([id, nome]) => <button key={id} type="button" role="radio" className="v3-ficha" aria-checked={tipo === id} onClick={() => setTipo(id)}>{nome}</button>)}</span><input type="month" className="v3-fo-busca v3-ch-mes" aria-label={tipo === 'anual' ? 'Ano (pelo mês)' : 'Mês'} max={hoje.slice(0, 7)} value={mes} onChange={(e) => { if (/^\d{4}-\d{2}$/.test(e.target.value) && e.target.value <= hoje.slice(0, 7)) setMes(e.target.value); }} />
          <input type="search" className="v3-fo-busca" placeholder="Buscar cliente" aria-label="Buscar saída por cliente" maxLength={60} value={f.busca} onChange={(e) => setF((x) => ({ ...x, busca: e.target.value }))} />
          <button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda((v) => !v)}>Como funciona</button>
          {pode && Q.todas.length > 0 && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setRegistrar(true)}>Registrar saída</button>}</div></motion.header>

      <motion.div className="v3-ca-main v3-ch-main" variants={chega}>
        {!ligado && <div className="v3-folha v3-ca-ajuda" role="status"><b>A classificação das saídas ainda não está disponível.</b><p>As saídas já aparecem pela desativação do cliente; o motivo de cada uma passa a ser guardado quando estiver.</p></div>}
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como o churn é contado</b>{H.ajuda(dinheiro).map((t) => <p key={t}>{t}</p>)}</div>}
        <div className="v3-fo-nums v3-ch-nums">{N.map((n) => <div key={n.rotulo} className="v3-folha v3-fo-num"><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}</b><span>{n.sub}</span></div>)}</div>
        <div className="v3-ch-meio">
          <section className="v3-folha v3-ca-folha" aria-label="Saídas, motivos e retenção"><div className="v3-fl-cab"><h2>{meio === 'mes' ? 'Saídas por mês' : meio === 'motivos' ? 'Motivos no histórico' : 'Retenção por mês de entrada'}</h2><span role="radiogroup" aria-label="Ver" className="v3-fo-fichas">{([['mes', 'Por mês'], ['motivos', 'Motivos'], ['retencao', 'Retenção']] as [Meio, string][]).map(([k, nome]) => <button key={k} type="button" role="radio" className="v3-ficha" aria-checked={meio === k} onClick={() => setMeio(k)}>{nome}</button>)}</span></div>
            {meio === 'mes' ? (H.porMes(Q, mes).every((x) => !x.n) ? <p className="v3-cq-estado">Ninguém saiu nestes meses.</p> : <div className="v3-ch-barras" role="img" aria-label={`Saídas por mês: ${H.porMes(Q, mes).map((x) => `${x.rotulo} ${x.n}`).join(', ')}`}>{H.porMes(Q, mes).map((x) => <span key={x.mes}><b className="v3-num">{x.n}</b><i style={{ height: `${Math.max(4, x.pct)}%` }} /><small>{x.rotulo}</small></span>)}</div>)
              : meio === 'motivos' ? (!Q.todas.length ? <p className="v3-cq-estado">Nenhuma saída até agora.</p> : <div className="v3-ch-lista">{H.motivos(Q.todas).map((x) => <div key={x.rotulo} className="v3-cq-item v3-ca-pesa"><span><b>{x.rotulo}</b><i style={{ width: `${x.pct}%` }} /></span><small className="v3-num">{x.n}</small></div>)}</div>)
              : (!R?.linhas.length ? <p className="v3-cq-estado">Sem data de entrada ainda.</p> : <div className="v3-ch-ret" role="table" aria-label="Retenção por mês de entrada"><div role="row"><span>Entrada</span><span>Clientes</span>{R.colunas.map((c) => <span key={c}>{c}º mês</span>)}</div>
                {R.linhas.map((l) => <div key={l.mes} role="row"><span>{l.rotulo}</span><span className="v3-num">{l.entraram}</span>{l.colunas.map((c) => <b key={c.mes} className="v3-num" data-tom={H.tomDaRetencao(c.pct)} title={c.pct == null ? 'ainda não chegou' : `${c.ficaram} de ${l.entraram}`}>{c.pct == null ? '·' : `${c.pct}%`}</b>)}</div>)}</div>)}</section>
          <section className="v3-folha v3-ca-folha" aria-label="Por que saíram"><div className="v3-fl-cab"><h2>Por que saíram</h2><small>{f.historico ? 'histórico' : Q.periodo.rotulo}</small></div>
            {!M.length ? <p className="v3-cq-estado">Ninguém saiu {f.historico ? 'até agora' : 'no período'}.</p> : <div className="v3-ch-lista">{M.map((x) => <div key={x.rotulo} className="v3-cq-item v3-ca-pesa"><span><b>{x.rotulo}</b><i style={{ width: `${x.pct}%` }} data-tom={x.motivo ? undefined : 'cinza'} /></span><small className="v3-num">{x.n}</small></div>)}</div>}</section>
        </div>
        <section className="v3-folha v3-ca-folha" aria-label="Quem saiu"><div className="v3-fl-cab"><h2>{H.tituloDaLista(Q, f)}</h2><div className="v3-fo-fichas"><span role="radiogroup" aria-label="Recorte" className="v3-fo-fichas">{(Object.keys(H.NOME_DO_RECORTE) as H.Recorte[]).filter((r) => r !== 'pausa' || cont.pausa > 0).map((r) => <button key={r} type="button" role="radio" className="v3-ficha" aria-checked={f.recorte === r} onClick={() => setF((x) => ({ ...x, recorte: r }))}>{H.NOME_DO_RECORTE[r]} <b className="v3-num">{cont[r]}</b></button>)}</span>
          <button type="button" className="v3-ficha" role="switch" aria-checked={f.historico} onClick={() => setF((x) => ({ ...x, historico: !x.historico }))}>{f.historico ? `só ${Q.periodo.rotulo}` : 'mostrar o histórico'}</button>
          <select className="v3-fo-sel" aria-label="Ordem" value={f.ordem} onChange={(e) => setF((x) => ({ ...x, ordem: e.target.value as H.Ordem }))}><option value="recente">Mais recente primeiro</option>{dinheiro && <option value="receita">Maior receita primeiro</option>}<option value="nome">Nome A–Z</option></select></div></div>
          {!linhas.length ? <div className="v3-vazio"><b>{V[0]}</b>{V[1] && <button type="button" className="v3-botao" onClick={() => setF((x) => (V[1] === 'Ver todas' ? { ...x, recorte: 'todas', busca: '' } : { ...x, historico: true }))}>{V[1]}</button>}</div> : (
            <div className="v3-ca-lista" role="table" aria-label="Quem saiu" data-dinheiro={dinheiro || undefined}><div className="v3-ch-lin v3-ca-cab" aria-hidden="true"><span>Cliente</span><span>Saiu em</span><span>Como</span><span>Motivo</span>{dinheiro && <span>Por mês</span>}<span>Ficou</span><span /></div>
              {linhas.map((s) => { const x = H.linha(s, dinheiro), chave = `${s.id}:${s.saida}`, aberta = abertas.has(chave); return (
                <div key={chave} className="v3-ca-bloco" data-aberta={aberta || undefined}>
                  <div className="v3-ch-lin" role="row" aria-expanded={aberta} onClick={() => setAbertas((a) => { const n = new Set(a); if (!n.delete(chave)) n.add(chave); return n; })}>
                    <span className="v3-ca-cli"><Logo nome={s.nome} className="v3-cl-foto" /><b>{s.nome}</b></span><span className="v3-num">{x.saiu}</span><span data-tom={s.tipo ? undefined : 'cinza'}>{x.como}</span><span data-tom={s.motivo ? undefined : 'ajuste'}>{x.motivo}</span>{dinheiro && <span className="v3-num" data-tom={s.receita == null ? 'cinza' : undefined}>{x.valor}</span>}<span data-tom={s.meses == null ? 'cinza' : undefined}>{x.ficou}</span>
                    {pode && !s.classificado ? <button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={(e) => { e.stopPropagation(); setForm(s); }}>Registrar motivo</button> : <button type="button" className="v3-ficha" onClick={(e) => { e.stopPropagation(); abrirCliente(s.nome); }}>Abrir a ficha</button>}
                  </div>
                  {aberta && <div className="v3-re-det">{H.detalhe(s).map((t) => <p key={t}>{t}</p>)}<span className="v3-fo-acoes">{pode && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setForm(s)}>{s.classificado ? 'Editar motivo' : 'Classificar a saída'}</button>}<button type="button" className="v3-ficha" onClick={() => abrirCliente(s.nome)}>Abrir a ficha</button></span></div>}
                </div>); })}</div>)}
        </section>
      </motion.div>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        {L.caso === 'nada' || L.caso === 'historico' ? <section className="v3-folha v3-cq-bloco"><header><h2>{L.titulo}</h2></header><p className="v3-cq-estado">{L.apoio}</p>{L.caso === 'historico' && <button type="button" className="v3-cq-item" onClick={() => setF((x) => ({ ...x, historico: true }))}><span><b>Ver o histórico</b></span></button>}</section> : (
          <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>VYBES · {L.rotulo}</small><div className="v3-guia-frase"><b className="v3-guia-num v3-num">{L.numero}</b><b>{L.titulo}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
            <span className="v3-fl-botoes">{L.caso === 'semMotivo' && pode && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setForm(L.alvo!)}>Registrar o motivo</button>}{L.caso === 'semMotivo' && <button type="button" className="v3-botao" onClick={() => abrirCliente(L.alvo!.nome)}>Abrir a ficha</button>}
              {L.caso === 'risco' && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrirCliente(L.cliente!)}>Abrir o cliente</button>}</span></div></div>)}
        <section className="v3-folha v3-cq-bloco" aria-label="Em risco agora"><header><h2>Em risco agora</h2><small>risco alto na Saúde</small></header>
          {!emRisco.length ? <p className="v3-cq-estado">Nenhum cliente em risco alto.</p> : emRisco.slice(0, 4).map((c) => <button key={c.nome} type="button" className="v3-cq-item" onClick={() => abrirCliente(c.nome)}><span><b>{c.nome}</b></span><small className="v3-num" data-tom="perigo">{c.score}</small></button>)}
          {emRisco.length > 4 && <button type="button" className="v3-cq-item" onClick={() => irPara('carteira')}><span>mais {emRisco.length - 4} na Saúde da carteira</span></button>}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Retenção"><header><h2>Retenção</h2><small>por ano de entrada</small></header>
          {!anos.length ? <p className="v3-cq-estado">Sem data de entrada ainda.</p> : anos.map((a) => <button key={a.ano} type="button" className="v3-cq-item v3-ca-pesa" title="Ver a retenção por mês de entrada" onClick={() => setMeio('retencao')}><span><b>{a.ano}</b><i style={{ width: `${a.pct}%` }} /></span><small className="v3-num">{a.pct}% · {a.sub}</small></button>)}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('contratos')}><span><b>Contratos</b></span><small>início e renovação</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('carteira')}><span><b>Saúde da carteira</b></span><small>quem pode sair</small></button></section>
      </motion.aside>

      {registrar && <Janela titulo="Registrar saída" sub="Só quem já está inativo no cadastro aparece aqui" largura={480} aoFechar={() => setRegistrar(false)}><div className="v3-fo-form"><label><b>Cliente que saiu</b><select data-foco="" value="" onChange={(e) => { const c = H.candidatos(Q).find((x) => `${x.s.id}:${x.s.saida}` === e.target.value); if (c) { setRegistrar(false); setForm(c.s); } }}><option value="">Escolha…</option>{H.candidatos(Q).map((c) => <option key={`${c.s.id}:${c.s.saida}`} value={`${c.s.id}:${c.s.saida}`}>{c.texto}</option>)}</select></label>
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => setRegistrar(false)}>Cancelar</button></p></div></Janela>}
      {form && <Formulario key={`${form.id}:${form.saida}`} s={form} hoje={hoje} dinheiro={dinheiro} aoFechar={() => setForm(null)} aoGravar={() => lida.recarregar()} />}
    </motion.section>
  );
}

function Formulario({ s, hoje, dinheiro, aoFechar, aoGravar }: { s: H.Saida; hoje: string; dinheiro: boolean; aoFechar: () => void; aoGravar: () => void }) {
  const [f, setF] = useState<H.Form>(() => H.formDe(s)), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), p = (v: Partial<H.Form>) => setF((x) => ({ ...x, ...v })), mudouData = Boolean(s.classificado) && f.saiu_em !== s.saida;
  const salvar = async (e: FormEvent) => { e.preventDefault(); const r = H.recusa(f, hoje); if (r) { setErro(r); return; } setErro(''); setIndo(true);
    try { await pedir(ROTA, { method: 'POST', body: JSON.stringify(H.corpo(f)) }); avisar('Motivo da saída salvo.'); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (
    <Janela titulo={s.nome} sub={`saiu em ${s.saida.slice(8, 10)}/${s.saida.slice(5, 7)}/${s.saida.slice(2, 4)}`} largura={520} aoFechar={aoFechar}>
      <form className="v3-fo-form" onSubmit={salvar}>
        <div className="v3-fo-fichas" role="radiogroup" aria-label="Por quê?">{Object.entries(H.MOTIVOS()).map(([k, nome]) => <button key={k} type="button" role="radio" className="v3-ficha" aria-checked={f.motivo === k} onClick={() => p({ motivo: k })}>{nome}</button>)}</div>
        <div><label><b>Saiu em</b><input type="date" required max={hoje} value={f.saiu_em} onChange={(e) => p({ saiu_em: e.target.value })} /></label><label><b>Tipo</b><select value={f.tipo} onChange={(e) => p({ tipo: e.target.value })}>{Object.entries(H.TIPOS()).map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}</select></label></div>
        {dinheiro && <label><b>Receita mensal (R$)</b><input inputMode="decimal" value={f.receita_mensal} onChange={(e) => p({ receita_mensal: e.target.value })} /></label>}
        <label><b>O que aconteceu{f.motivo === 'outro' ? ' (obrigatório em "Outro")' : ''}</b><textarea data-foco="" rows={2} maxLength={1000} value={f.detalhe} onChange={(e) => p({ detalhe: e.target.value })} /></label>
        {mudouData && <p className="v3-cl-apoio">Você mudou a data de uma saída já classificada: o servidor cria um registro novo e o antigo continua guardado.</p>}
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar motivo'}</button></p>
      </form>
    </Janela>);
}
