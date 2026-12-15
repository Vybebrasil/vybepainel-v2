// FINANÇAS › ASSINATURAS (rota `fin_assinaturas`; inventário v3/inventario/financas-clientes-pessoas-assinaturas.md
// §9 e §10): os programas que a Vybe paga todo mês, quanto custam e se já foram pagos no mês do topo; ao lado, o que
// "parece assinatura" ou o formulário. As contas estão em regras/finAssinaturas.ts. Só os donos.
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { irFin, ROTA_DO_FINANCEIRO, tomarDestino, useFinanceiro, useMesDasFinancas } from '../../dados/financeiro';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import * as A from '../../regras/finAssinaturas.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import './financas.css';
import { EstadoDasFinancas, TopoDasFinancas } from './Pecas';

const TITULO = 'Assinaturas', SUB = 'programas e softwares: quanto custam e se já foram pagos';
const postar = (corpo: Record<string, unknown>) => pedir(ROTA_DO_FINANCEIRO, { method: 'POST', body: JSON.stringify(corpo) });
// O que a lateral mostra: nada (as sugestões), uma assinatura em edição, ou uma nova (em branco ou vinda de sugestão).
type Aberta = { id: string } | { nova: A.Form; chave: string } | null;

export default function FinAssinaturas() {
  const lida = useFinanceiro(), d = lida.dados as A.Dados | undefined, mes = useMesDasFinancas(lida.dados);
  const [aberta, setAberta] = useState<Aberta>(null), [ajuda, setAjuda] = useState(false), pronto = Boolean(d?.fixos);
  useEffect(() => { if (!pronto) return; const x = tomarDestino('fin_assinaturas'); if (x?.fixo) setAberta({ id: String(x.fixo) }); }, [pronto]);
  if (!d || !Array.isArray(d.fixos)) return <EstadoDasFinancas titulo={TITULO} sub={SUB} erro={lida.erro?.message || (d ? 'O Financeiro não veio inteiro do servidor.' : '')} aoTentar={lida.recarregar} />;

  const N = A.numeros(d, mes), L = A.lista(d, mes), S = A.sugestoes(d, mes), sel = aberta && 'id' in aberta ? aberta.id : '', editando = sel ? A.assinaturaDe(d, sel) : null, nova = aberta && 'nova' in aberta ? aberta : null;
  const linha = (x: (typeof L.ativas)[number], parada = false) => (<button key={x.id} type="button" role="listitem" className="v3-fa-lin" data-parada={parada || undefined} aria-pressed={sel === x.id} onClick={() => setAberta({ id: x.id })}>
    <span><b>{x.nome}</b><small>{x.sub}</small></span><span><em className="v3-ta-selo" data-tom={x.situacao.tom || undefined}>{x.situacao.texto}</em></span>
    <span className="v3-num">{x.valor}{x.cobrou && <small data-tom="alerta">{x.cobrou}</small>}</span><span className="v3-num">{x.ano}</span></button>);

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-fc v3-fa" variants={cascata()} initial="fora" animate="dentro" aria-label="Finanças: Assinaturas">
      <motion.div variants={chega} className="v3-fn-topo"><TopoDasFinancas titulo={TITULO} sub={A.frase(d, mes)} d={lida.dados} mes={mes} ajuda={ajuda} aoAjuda={() => setAjuda((v) => !v)}>
        <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setAberta({ nova: A.NOVA, chave: `nova:${Date.now()}` })}>Nova assinatura</button></TopoDasFinancas></motion.div>

      <motion.div className="v3-ca-main v3-fc-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{A.AJUDA}</p></div>}
        <div className="v3-fo-nums v3-fc-nums">{N.map((n) => <div key={n.id} className="v3-folha v3-fo-num"><small>{n.rotulo}</small><b className="v3-num" data-tom={n.tom || undefined}>{n.valor}{n.de && <i> {n.de}</i>}</b><span>{n.sub}</span></div>)}</div>
        <section className="v3-folha v3-ca-folha v3-fa-folha" aria-label="Assinaturas">
          <div className="v3-fa-lin v3-fc-cab" aria-hidden="true">{L.cabecalho.map((c) => <span key={c}>{c}</span>)}</div>
          <div className="v3-ca-lista" role="list" aria-label="Assinaturas">
            {!L.ativas.length && !L.paradas.length ? <div className="v3-cq-estado">{A.LISTA_VAZIA}</div>
            : <>{L.ativas.map((x) => linha(x))}{L.paradas.length > 0 && <p className="v3-mv-dia" role="presentation">Paradas</p>}{L.paradas.map((x) => linha(x, true))}</>}
          </div><p className="v3-pk-olho">{A.PE_DA_LISTA}</p></section>
      </motion.div>

      <motion.aside className="v3-fo-lado v3-mv-lado" variants={chega} aria-label={editando || nova ? 'Assinatura' : 'Parece assinatura'}>
        {editando ? <Formulario key={editando.id} d={d} fixo={editando} inicial={A.formDe(editando)} recarregar={lida.recarregar} aoFechar={() => setAberta(null)} />
        : nova ? <Formulario key={nova.chave} d={d} inicial={nova.nova} recarregar={lida.recarregar} aoFechar={() => setAberta(null)} />
        : <section className="v3-folha v3-cq-bloco" aria-label="Parece assinatura"><header><h2>Parece assinatura</h2><small>{S.length || ''}</small></header>
          {!S.length ? <p className="v3-cq-estado">{A.semSugestao(d, mes)}</p> : <div className="v3-fa-sug">{S.map((s) => <p key={s.chave} className="v3-mv-regra v3-fp-item"><span><i title={s.nome}>{s.nome}</i><small>{s.texto}</small></span><em className="v3-num">{s.valorTexto}</em><button type="button" className="v3-dm-link" onClick={() => setAberta({ nova: A.formDaSugestao(s), chave: s.chave })}>cadastrar</button></p>)}</div>}
          <p className="v3-cl-apoio">O que saiu em "Ferramentas e assinaturas" neste mês, no extrato ou no cartão, e não é de nenhuma cadastrada.</p>
          <button type="button" className="v3-cq-item" onClick={() => setAberta({ nova: A.NOVA, chave: `nova:${Date.now()}` })}><span><b>Nova assinatura</b></span><small>em branco</small></button></section>}
      </motion.aside>
    </motion.section>
  );
}

function Formulario({ d, fixo, inicial, recarregar, aoFechar }: { d: A.Dados; fixo?: A.Fixo; inicial: A.Form; recarregar: () => void; aoFechar: () => void }) {
  const [f, setF] = useState<A.Form>(inicial), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), m = (x: Partial<A.Form>) => setF({ ...f, ...x });
  const rodar = async (corpo: Record<string, unknown>, depois: () => void) => { if (indo) return; setErro(''); setIndo(true); try { await postar(corpo); recarregar(); depois(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  const salvar = (e: FormEvent) => { e.preventDefault(); const r = A.recusa(f); if (r) { setErro(r); return; } void rodar(A.corpo(f, fixo?.id), () => { avisar('Assinatura salva.'); aoFechar(); }); };
  const apagar = async () => { if (!fixo || (await perguntar(A.perguntaDeApagar(fixo))) == null) return;
    void rodar(A.corpoDeApagar(fixo.id), () => { aoFechar(); avisar(`${fixo.nome} apagada.`, { ms: 6000, desfazer: () => { void postar(A.corpoDeVolta(fixo)).then(() => { avisar(`${fixo.nome} de volta.`); recarregar(); }).catch((x) => avisar(mensagemDe(x), { tipo: 'erro' })); } }); }); };
  const meses = (atual: string, vazio: string, rotulo: string, aoMudar: (v: string) => void) => <select aria-label={rotulo} value={atual} onChange={(e) => aoMudar(e.target.value)}><option value="">{vazio}</option>{A.mesesDoForm(d, atual).map((x) => <option key={x.mes} value={x.mes}>{x.nome}</option>)}</select>;
  return (<section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Assinatura"><header><h2 title={fixo?.nome}>{fixo ? fixo.nome : 'Nova assinatura'}</h2><button type="button" className="v3-ficha" aria-label="Fechar" onClick={aoFechar}>×</button></header>
    <form className="v3-fo-form v3-mv-form" onSubmit={salvar} aria-label="Assinatura">
      <label><b>Nome</b><input data-foco="" maxLength={80} placeholder="Adobe, Canva, Figma" value={f.nome} onChange={(e) => m({ nome: e.target.value })} /></label>
      <div className="v3-fu-par"><label><b>Valor por mês</b><input inputMode="decimal" placeholder="0,00" value={f.valor} onChange={(e) => m({ valor: e.target.value })} /></label><label><b>Dia</b><input inputMode="numeric" maxLength={2} placeholder="1" value={f.dia} onChange={(e) => m({ dia: e.target.value })} /></label></div>
      <div className="v3-fu-par"><label><b>Como paga</b><select value={f.forma} onChange={(e) => m({ forma: e.target.value })}>{A.FORMAS_DA_ASSINATURA.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label><label><b>No extrato</b><input maxLength={80} placeholder="pedaço do nome" value={f.contem} onChange={(e) => m({ contem: e.target.value })} /></label></div>
      <div className="v3-fu-par"><label><b>Desde</b>{meses(f.inicio, 'sempre', 'Desde', (v) => m({ inicio: v }))}</label><label><b>Até</b>{meses(f.fim, 'sem fim', 'Até', (v) => m({ fim: v }))}</label></div>
      <div className="v3-fu-par"><label><b>Observação</b><input maxLength={240} value={f.observacao} onChange={(e) => m({ observacao: e.target.value })} /></label><label><b>Ativa</b><select value={f.ativo ? '1' : '0'} onChange={(e) => m({ ativo: e.target.value === '1' })}><option value="1">sim</option><option value="0">parada</option></select></label></div>
      <details className="v3-fn-passos"><summary>O que cada campo muda</summary><ol>{A.NOTAS.map((t) => <li key={t}>{t}</li>)}</ol>{fixo && <p><button type="button" className="v3-dm-link" onClick={() => irFin({ aba: 'fin_movimento', chip: 'fixos', fixo: fixo.id })}>Abrir em Movimento › Fixos</button></p>}</details>
      {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
      <p className="v3-fo-pe v3-mv-pe">{fixo && <button type="button" className="v3-botao" data-tom="perigo" disabled={indo} onClick={() => void apagar()}>Apagar</button>}<button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar'}</button></p></form></section>);
}
