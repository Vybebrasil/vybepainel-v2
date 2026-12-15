// FINANÇAS › MOVIMENTO (rota `fin_movimento`; inventário v3/inventario/financas-hoje-movimento.md §6 a §9): tudo que
// entrou e saiu, com a fila de conferir. Nesta parte: as fichas Tudo, A conferir, Entradas e Saídas; a lista por dia;
// ao lado, um conteúdo por vez (lançar à mão, a ficha do lançamento, o baralho de conferir ou "Para onde foi"); e a
// importação do extrato com prévia. As contas estão em regras/finMovimento.ts. Só os donos.
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { ROTA_DO_FINANCEIRO, tomarDestino, trocarMes, useFinanceiro, useMesDasFinancas } from '../../dados/financeiro';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import { X } from '../../regras/financeiroOficial.ts';
import * as M from '../../regras/finMovimento.ts';
import * as MM from '../../regras/finMovimentoMais.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import './financas.css';
import { LancarAMao } from './LancarAMao';
import { DoGrupo, LadoMais, ListaMais, UI_INICIAL, type Ui } from './MovimentoMais';
import { EstadoDasFinancas, TopoDasFinancas } from './Pecas';

const TITULO = 'Movimento', SUB = 'extrato, cartão, fixos e previsto, com a fila de conferir';
const postar = <T = Record<string, unknown>,>(corpo: Record<string, unknown>) => pedir<T>(ROTA_DO_FINANCEIRO, { method: 'POST', body: JSON.stringify(corpo) });
type Importando = { nome: string; csv: string; previa?: M.Previa; erro?: string; lendo?: boolean; gravando?: boolean };

export default function FinMovimento() {
  const lida = useFinanceiro(), d = lida.dados as M.Mov | undefined, mes = useMesDasFinancas(d);
  const [f, setF] = useState<M.Filtro>(M.FILTRO_INICIAL), [mostrar, setMostrar] = useState(60), [aberta, setAberta] = useState<{ id: string; dividir?: boolean } | null>(null), [pulados, setPulados] = useState<string[]>([]), [mao, setMao] = useState(false), [ajuda, setAjuda] = useState(false), [imp, setImp] = useState<Importando | null>(null), [indo, setIndo] = useState(false), [ui, setUi] = useState<Ui>(UI_INICIAL), [grupo, setGrupo] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null), pronto = Boolean(d?.transacoes);
  // O que outra tela pediu para abrir aqui (uma ficha, um grupo, uma categoria, um lançamento).
  useEffect(() => { if (!pronto) return; const x = tomarDestino('fin_movimento'); if (!x) return; setF({ chip: M.FICHAS.some(([id]) => id === x.chip) ? x.chip! : 'todos', grupo: x.grupo || '', cat: x.cat || '', busca: x.busca || '' }); if (x.lancamento) setAberta({ id: x.lancamento }); if (x.fixo) setUi({ ...UI_INICIAL, fixo: x.fixo }); }, [pronto]);
  const itens = useMemo(() => (d && mes ? M.filtrar(d, mes, f) : []), [d, mes, f]);
  if (!d || !Array.isArray(d.transacoes)) return <EstadoDasFinancas titulo={TITULO} sub={SUB} erro={lida.erro?.message || (d ? 'O Financeiro não veio inteiro do servidor.' : '')} aoTentar={lida.recarregar} />;

  const recarregar = lida.recarregar, trocarFicha = (chip: string) => { setF({ chip, grupo: '', cat: '', busca: f.busca }); setMostrar(60); setAberta(null); setMao(false); setUi(UI_INICIAL); setGrupo(false); }, dm = d as unknown as MM.MovMais, outra = M.DE_OUTRA_LISTA.includes(f.chip) && !f.grupo && !f.cat, comum = { d: dm, mes, ui, setUi, recarregar: lida.recarregar, aoFicha: (c: string) => { setF({ chip: c, grupo: '', cat: '', busca: '' }); setMostrar(60); setAberta(null); setMao(false); setGrupo(false); } }, txAberta = aberta ? d.transacoes.find((t) => t.id === aberta.id) : undefined;
  const gravar = async (corpo: Record<string, unknown>, aviso = '') => { if (indo) return null; setIndo(true); try { const r = await postar(corpo); if (aviso) avisar(aviso); recarregar(); return r; } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); return null; } finally { setIndo(false); } };
  const escolher = async (e: ChangeEvent<HTMLInputElement>) => { const arq = e.target.files?.[0]; e.target.value = ''; if (!arq) return; setImp({ nome: arq.name, csv: '', lendo: true });
    try { const csv = await X.textoDoExtrato(await arq.arrayBuffer(), arq.name), previa = await postar<M.Previa>({ acao: 'previa', csv }); setImp({ nome: arq.name, csv, previa }); } catch (x) { setImp({ nome: arq.name, csv: '', erro: mensagemDe(x) || 'Não deu para ler o extrato.' }); } };
  const importar = async () => { if (!imp?.previa || imp.gravando) return; const P = M.previaDoExtrato(d, imp.previa, imp.nome); setImp({ ...imp, gravando: true, erro: '' });
    try { const r = await postar<{ importado?: { novas?: number; repetidas?: number } }>({ acao: 'importar', csv: imp.csv }); avisar(`${M.avisoDaImportacao(r.importado?.novas ?? imp.previa.novas, r.importado?.repetidas ?? 0)} Confira em A conferir.`, { ms: 6000 }); setImp(null); recarregar(); if (P.ultimoMes) trocarMes(P.ultimoMes); trocarFicha('conferir'); } catch (x) { setImp({ ...imp, gravando: false, erro: mensagemDe(x) }); } };
  const B = M.baralho(d, pulados), grupos = M.porDia(itens.slice(0, mostrar)), barras = M.paraOndeFoi(d, mes), regras = M.regrasDoDono(d), prontas = M.regrasProntas(d), imps = M.importacoes(d), AP = M.apagados(d), P = imp?.previa ? M.previaDoExtrato(d, imp.previa, imp.nome) : null;

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-mv" variants={cascata()} initial="fora" animate="dentro" aria-label="Finanças: Movimento">
      <motion.div variants={chega} className="v3-fn-topo"><TopoDasFinancas titulo={TITULO} sub={M.frase(d, mes)} d={d} mes={mes} ajuda={ajuda} aoAjuda={() => setAjuda((v) => !v)}>
        <input type="search" className="v3-fo-busca" placeholder="Buscar: nome, valor, cliente" aria-label="Buscar no movimento" maxLength={60} value={f.busca} onChange={(e) => { setF({ ...f, busca: e.target.value }); setMostrar(60); }} />
        <button type="button" className="v3-botao" aria-expanded={mao} onClick={() => { setMao(!mao); setAberta(null); }}>Lançar à mão</button>
        <button type="button" className="v3-botao" data-tipo="claro" onClick={() => arquivo.current?.click()}>Importar extrato</button>
        <input ref={arquivo} type="file" hidden accept=".ofx,.csv,.xlsx,.xls,text/csv,application/x-ofx" aria-label="Arquivo do extrato" onChange={(e) => void escolher(e)} /></TopoDasFinancas></motion.div>

      <motion.div className="v3-ca-main v3-mv-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{M.AJUDA}</p></div>}
        <section className="v3-folha v3-ca-folha v3-mv-folha" aria-label="Lançamentos">
          <p className="v3-fo-fichas" role="radiogroup" aria-label="Filtrar o movimento">{(() => { const a = M.fichas(d, mes), b = MM.fichasMais(dm, mes); return [a[0], a[1], b[0], a[2], a[3], b[1], b[2], b[3]]; })().map((x) => <button key={x.id} type="button" role="radio" className="v3-ficha" aria-checked={f.chip === x.id && !f.grupo && !f.cat} onClick={() => trocarFicha(x.id)}>{x.nome} <b className="v3-num">{x.n}</b></button>)}
            {f.grupo && <button type="button" className="v3-ficha" aria-checked="true" role="radio" title="Tirar o filtro do grupo" onClick={() => setF({ ...f, grupo: '' })}>{f.grupo} ×</button>}{f.cat && <button type="button" className="v3-ficha" aria-checked="true" role="radio" title="Tirar o filtro da categoria" onClick={() => setF({ ...f, cat: '' })}>{barras.find((b) => b.id === f.cat)?.nome || (d.categorias || []).find((c) => c.id === f.cat)?.nome || f.cat} ×</button>}</p>
          {outra ? <ListaMais chip={f.chip} busca={f.busca} {...comum} /> : <>
          <div className="v3-mv-lin v3-mv-cab" aria-hidden="true"><span>No banco</span><span>De verdade</span><span>Valor</span></div>
          <div className="v3-ca-lista" role="list" aria-label="Lançamentos">
            {!itens.length ? <div className="v3-cq-estado">{M.vazioDaLista(d, f)}{!d.transacoes.length && <> <button type="button" className="v3-dm-link" onClick={() => arquivo.current?.click()}>Importar extrato</button></>}</div> : grupos.map((g) => <div key={g.dia} role="group" aria-label={g.rotulo}><p className="v3-mv-dia">{g.rotulo}</p>
              {g.itens.map((t) => { const x = M.linha(d, t); return <button key={t.id} type="button" role="listitem" className="v3-mv-lin" aria-pressed={aberta?.id === t.id} data-conferido={x.conferido || undefined} onClick={() => { setMao(false); setAberta(aberta?.id === t.id ? null : { id: t.id }); }}><span>{x.historico}</span><span><em data-tom={x.tom || undefined}>{x.selo}</em>{x.texto}</span><span className="v3-num" data-tom={x.entrada ? 'pronto' : undefined}>{x.valor}</span></button>; })}</div>)}
            {itens.length > mostrar && <button type="button" className="v3-dm-link" onClick={() => setMostrar(mostrar + 100)}>Mais {Math.min(100, itens.length - mostrar)} de {itens.length - mostrar}</button>}
          </div></>}</section>
      </motion.div>

      <motion.aside className="v3-fo-lado v3-mv-lado" variants={chega} aria-label="Ficha">
        {mao ? <LancarAMao d={d} aoFechar={() => setMao(false)} aoGravar={recarregar} />
        : grupo ? <DoGrupo d={dm} recarregar={recarregar} aoFechar={() => setGrupo(false)} />
        : outra ? <LadoMais chip={f.chip} {...comum} />
        : txAberta ? <Ficha key={txAberta.id} d={d} t={txAberta} dividir={aberta?.dividir} aoFechar={() => setAberta(null)} aoIr={(id) => setAberta(id ? { id } : null)} recarregar={recarregar} />
        : f.chip === 'conferir' && !f.grupo && !f.cat ? <>
          <section className="v3-folha v3-cq-bloco v3-mv-baralho" aria-label="Conferir"><header><h2>Conferir</h2><small>{B.carta ? `${B.posicao} de ${B.total}` : ''}</small></header>
            {!B.carta ? <><p className="v3-cq-estado">{B.vazio}</p>{B.pulados > 0 && <button type="button" className="v3-botao" onClick={() => setPulados([])}>Voltar os pulados</button>}</> : <Carta key={B.carta.id} d={d} c={B.carta} indo={indo} aoConfirmar={async (sempre) => { const t = d.transacoes!.find((x) => x.id === B.carta!.id)!;
                if (sempre && B.carta!.sempre) { try { await postar(M.corpoDaRegra(d, { ...M.regraInicial(t), contem: B.carta!.sempre.contem }, M.formDe(t))); } catch (e) { avisar(`A regra não foi criada: ${mensagemDe(e)}`, { tipo: 'erro', ms: 7000 }); } } await gravar(M.corpoDeConferir(t)); }}
              aoAbrir={(dividir) => setAberta({ id: B.carta!.id, dividir })} aoPular={() => setPulados([...pulados, B.carta!.id])} />}</section>
          <section className="v3-folha v3-cq-bloco" aria-label="Também na fila"><header><h2>Na fila</h2></header><div className="v3-cq-item"><span><b>Do extrato</b></span><small className="v3-num">{B.total}</small></div><button type="button" className="v3-cq-item" onClick={() => trocarFicha('cartao')}><span><b>Itens do cartão sem categoria</b></span><small className="v3-num">{(dm.cartao?.itens || []).filter((i) => !i.categoria || i.categoria === 'a_classificar').length}</small></button><button type="button" className="v3-cq-item" onClick={() => setGrupo(true)}><span><b>Do grupo Vybe Financeiro</b></span><small className="v3-num">{MM.pendentes(dm).length}</small></button><p className="v3-cl-apoio">Print, áudio e mensagem do grupo entram aqui, com o lançamento do banco já casado quando der.</p>{B.pulados > 0 && B.carta && <button type="button" className="v3-cq-item" onClick={() => setPulados([])}><span><b>Voltar os pulados</b></span><small className="v3-num">{B.pulados}</small></button>}</section></>
        : <section className="v3-folha v3-cq-bloco" aria-label="Para onde foi"><header><h2>Para onde foi</h2><small>toque para filtrar</small></header>
          {!barras.length ? <p className="v3-cq-estado">Nada neste mês.</p> : barras.map((b) => <button key={b.id} type="button" className="v3-fn-grupo v3-mv-barra" aria-pressed={f.cat === b.id} data-tom={b.tom || undefined} onClick={() => { setF({ ...f, cat: f.cat === b.id ? '' : b.id }); setMostrar(60); }}><span>{b.nome} <small>{b.sub}</small></span><em className="v3-num">{b.valor}</em><i><i style={{ width: `${b.barra}%` }} /></i></button>)}</section>}

        {!mao && !txAberta && !grupo && !outra && <details className="v3-folha v3-mv-mais"><summary>Regras, importações e apagados</summary>
          <div className="v3-fn-bl"><small>Regras suas</small>{!regras.length ? <p className="v3-cq-estado">Nenhuma regra sua ainda.</p> : regras.map((r) => <p key={r.id} className="v3-mv-regra"><span>{r.texto}</span><button type="button" className="v3-dm-link" disabled={indo} onClick={async () => { if ((await perguntar({ titulo: 'Tirar esta regra?', texto: `${r.texto}. Os lançamentos já classificados por ela não mudam.`, confirmar: 'Tirar', perigo: true })) != null) void gravar({ acao: 'regra_remover', id: r.id }, 'Regra tirada.'); }}>tirar</button></p>)}
            <details><summary>Prontas · {prontas.length}</summary>{prontas.map((r) => <p key={r.id} className="v3-mv-regra"><span>{r.texto}</span></p>)}</details></div>
          {imps.length > 0 && <div className="v3-fn-bl"><small>Importações</small>{imps.map((i) => <p key={i.chave} className="v3-mv-regra"><span>{i.texto}</span><em className="v3-num">+{i.novas}</em></p>)}</div>}
          {AP.total > 0 && <div className="v3-fn-bl"><small>{AP.total === 1 ? '1 lançamento apagado' : `${AP.total} lançamentos apagados`}</small>{AP.itens.map((a) => <p key={a.id} className="v3-mv-regra"><span>{a.texto} · {a.valor}</span><button type="button" className="v3-dm-link" disabled={indo} onClick={() => void gravar({ acao: 'restaurar', id: a.id }, 'Lançamento de volta.')}>Restaurar</button></p>)}</div>}
        </details>}
      </motion.aside>

      {imp && <Janela titulo={imp.lendo ? 'Importar extrato' : imp.erro && !P ? 'Não deu para ler o extrato' : P?.titulo || 'Importar extrato'} sub={imp.lendo ? 'lendo' : P ? 'nada gravado ainda' : 'nada gravado'} largura={560} aoFechar={() => { if (!imp.gravando) setImp(null); }}>
        {imp.lendo ? <p className="v3-cq-estado" role="status">Lendo o extrato <b>{imp.nome}</b>…</p> : !P ? <><div className="v3-falha" role="alert">{imp.erro}</div><p className="v3-cl-apoio">Arquivo: {imp.nome}</p><p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => setImp(null)}>Fechar</button><button type="button" className="v3-botao" data-tipo="claro" onClick={() => { setImp(null); arquivo.current?.click(); }}>Escolher outro arquivo</button></p></>
        : <div className="v3-mv-previa"><p><b>{P.resumo}</b></p><p className="v3-cl-apoio">{P.arquivo}</p>{P.avisos && <p className="v3-fn-nota" data-tipo="aviso">{P.avisos}</p>}
          {P.meses.map((m) => <p key={m.mes} className="v3-mv-regra"><span><b>{m.titulo}</b></span><em>{m.texto}</em></p>)}{P.classificado && <p className="v3-cl-apoio">Como ficou classificado: {P.classificado}</p>}
          {P.ultimos.length > 0 && <details><summary>Últimos lançamentos</summary>{P.ultimos.map((u) => <p key={u.id} className="v3-mv-regra"><span>{u.texto} · <i data-tom={u.conferir ? 'alerta' : undefined}>{u.categoria}</i></span><em className="v3-num">{u.valor}</em></p>)}</details>}
          {imp.erro && <p className="v3-aj-erro" role="alert">{imp.erro}</p>}
          <p className="v3-fo-pe"><button type="button" className="v3-botao" disabled={imp.gravando} onClick={() => setImp(null)}>{imp.previa!.novas ? 'Cancelar' : 'Fechar'}</button><button type="button" className="v3-botao" data-tipo="claro" disabled={!imp.previa!.novas || imp.gravando} onClick={() => void importar()}>{imp.gravando ? 'Importando…' : imp.erro ? `Tentar de novo: ${P.botao.toLowerCase()}` : P.botao}</button></p></div>}</Janela>}
    </motion.section>
  );
}

function Carta({ d, c, indo, aoConfirmar, aoAbrir, aoPular }: { d: M.Mov; c: NonNullable<ReturnType<typeof M.baralho>['carta']>; indo: boolean; aoConfirmar: (sempre: boolean) => void; aoAbrir: (dividir?: boolean) => void; aoPular: () => void }) {
  const [sempre, setSempre] = useState(Boolean(c.sempre)); void d;
  return (<div className="v3-mv-carta"><p><b>{c.historico}</b><small>{c.data}</small></p><strong className="v3-num" data-tom={c.entrada ? 'pronto' : undefined}>{c.valor}</strong>
    <div className="v3-mv-acha"><small>{c.titulo}</small><b>{c.palpite}</b>{c.nota && <span>{c.nota}</span>}</div>
    {c.sempre && <label className="v3-mv-sempre"><input type="checkbox" checked={sempre} onChange={(e) => setSempre(e.target.checked)} /><span>{c.sempre.texto}</span></label>}
    <span className="v3-fo-acoes">{c.sabe && <button type="button" className="v3-botao" data-tipo="claro" disabled={indo} onClick={() => aoConfirmar(sempre)}>{indo ? 'Conferindo…' : 'Confirmar'}</button>}<button type="button" className="v3-botao" data-tipo={c.sabe ? undefined : 'claro'} onClick={() => aoAbrir()}>{c.sabe ? 'Outra coisa' : 'Dizer o que foi'}</button><button type="button" className="v3-botao" onClick={() => aoAbrir(true)}>Dividir</button><button type="button" className="v3-botao" onClick={aoPular}>Pular</button></span></div>);
}

function Ficha({ d, t, dividir, aoFechar, aoIr, recarregar }: { d: M.Mov; t: M.Tx; dividir?: boolean; aoFechar: () => void; aoIr: (id: string) => void; recarregar: () => void }) {
  const dm = d as unknown as MM.MovMais, liga = MM.emPessoas(dm, t), faturas = MM.faturasParaQuitar(dm, t), F = M.ficha(d, t), [f, setForm] = useState<M.Form>(() => M.formDe(t)), [partes, setPartes] = useState<M.Rascunho[]>(() => (dividir && !(t.real.partes || []).length ? M.dividir(t) : M.partesDe(t))), [regra, setRegra] = useState<M.Regra | null>(null), [erro, setErro] = useState(''), [indo, setIndo] = useState('');
  const selo = M.seloDasPartes(t, partes), p = (m: Partial<M.Form>) => setForm({ ...f, ...m }), mudarParte = (k: number, m: Partial<M.Rascunho>) => setPartes(partes.map((x, i) => (i === k ? { ...x, ...m } : x)));
  const rodar = async (chave: string, corpo: Record<string, unknown>, depois?: (r: Record<string, unknown>) => void) => { if (indo) return; setErro(''); setIndo(chave); try { const r = await postar(corpo); recarregar(); depois?.(r); } catch (e) { setErro(mensagemDe(e)); } finally { setIndo(''); } };
  const salvar = () => { const r = M.recusaDaFicha(t, partes); if (r) { setErro(r); return; } void rodar('salvar', M.corpoDeEditar(d, t, f, partes), () => aoIr(M.proximoAConferir(d, t.banco.data.slice(0, 7), t.id))); };
  const apagar = async () => { const q = M.perguntaDeApagar(t); if ((await perguntar({ ...q, confirmar: 'Apagar', perigo: true })) == null) return; void rodar('apagar', { acao: 'apagar', id: t.id }, () => { aoFechar(); avisar('Lançamento apagado.', { ms: 6000, desfazer: () => { void postar({ acao: 'restaurar', id: t.id }).then(() => { avisar('Lançamento de volta.'); recarregar(); }).catch((e) => avisar(mensagemDe(e), { tipo: 'erro' })); } }); }); };
  const criarRegra = () => { if (!regra) return; const r = M.recusaDaRegra(regra); if (r) { setErro(r); return; } void rodar('regra', M.corpoDaRegra(d, regra, f), (x) => { setRegra(null); avisar(M.avisoDaRegra(Number(x.reaplicadas) || 0), { ms: 5000 }); }); };
  return (<section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Ficha do lançamento"><header><h2 title={F.titulo}>{F.titulo}</h2><button type="button" className="v3-ficha" aria-label="Fechar a ficha" onClick={aoFechar}>×</button></header>
    <strong className="v3-num" data-tom={F.entrada ? 'pronto' : undefined}>{F.valor}</strong><p className="v3-cl-apoio">{F.quando}</p>
    <div className="v3-fn-bl"><small>Como está no banco</small><p className="v3-cl-apoio">{F.noBanco}</p></div>
    <div className="v3-fo-form v3-mv-form"><small>Para onde foi de verdade</small>
      <label><b>Categoria</b><select value={f.categoria} onChange={(e) => p({ categoria: e.target.value })}>{F.categorias.map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.itens.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</optgroup>)}</select></label>
      {F.opcoes.length > 0 && <p className="v3-fo-fichas"><span>O que foi</span>{F.opcoes.map((o) => <button key={o.id} type="button" className="v3-ficha" aria-pressed={f.categoria === o.id} onClick={() => p({ categoria: o.id })}>{o.nome}</button>)}</p>}
      <div className="v3-fu-par"><label><b>Cliente</b><select value={f.cliente_id} onChange={(e) => p({ cliente_id: e.target.value })}><option value="">sem cliente</option>{F.clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label><label><b>{F.rotuloDeQuem}</b><input maxLength={160} placeholder={F.dicaDeQuem} value={f.quem} onChange={(e) => p({ quem: e.target.value })} /></label></div>
      <div className="v3-fu-par"><label><b>Como</b><select value={f.forma} onChange={(e) => p({ forma: e.target.value })}><option value="">escolher</option>{F.formas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label><label><b>Pessoa do time</b><select title="Se foi salário, pró-labore ou vale de alguém da Vybe" value={f.pessoa_id} onChange={(e) => p({ pessoa_id: e.target.value })}><option value="">pela regra (Pago a ou extrato)</option><option value={M.NINGUEM}>não é ninguém do time</option>{F.pessoas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label></div>
      <div className="v3-fu-par">{!F.entrada && <label><b>Gasto fixo</b><select value={f.fixo_id} onChange={(e) => p({ fixo_id: e.target.value })}><option value="">nenhum</option>{F.fixos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>}<label><b>Referente a</b><input type="month" value={f.competencia} onChange={(e) => p({ competencia: e.target.value })} /></label></div>
      {liga && <p className="v3-cl-apoio"><b>Em Pessoas:</b> {liga.join(' · ')}</p>}
      {faturas && <label><b>Fatura quitada</b><select value={f.fatura} onChange={(e) => p({ fatura: e.target.value })}><option value="">escolher</option>{faturas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>}
      <label><b>Observação</b><input maxLength={160} placeholder="o que foi" value={f.descricao} onChange={(e) => p({ descricao: e.target.value })} /></label>
      {F.sugestao && <p className="v3-cl-apoio"><em className="v3-ta-selo">Sugestão</em> {F.sugestao}</p>}
      {partes.length > 0 && <div className="v3-mv-partes" role="group" aria-label="Partes">{partes.map((x, k) => <div key={k} data-entrada={F.entrada || undefined}><input inputMode="decimal" placeholder="valor" aria-label={`Valor da parte ${k + 1}`} value={x.valor} onChange={(e) => mudarParte(k, { valor: e.target.value })} />
        {F.entrada ? <select aria-label={`Cliente da parte ${k + 1}`} value={x.cliente_id} onChange={(e) => mudarParte(k, { cliente_id: e.target.value })}><option value="">sem cliente</option>{F.clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
          : <><select aria-label={`Categoria da parte ${k + 1}`} value={x.categoria} onChange={(e) => mudarParte(k, { categoria: e.target.value })}>{F.categorias.map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.itens.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</optgroup>)}</select><input placeholder="quem / o quê" aria-label={`Quem da parte ${k + 1}`} maxLength={160} value={x.quem} onChange={(e) => mudarParte(k, { quem: e.target.value })} /></>}
        <input type="month" aria-label={`Mês da parte ${k + 1}`} value={x.competencia} onChange={(e) => mudarParte(k, { competencia: e.target.value })} /><button type="button" className="v3-ficha" aria-label={`Tirar parte ${k + 1}`} onClick={() => setPartes(partes.filter((_, i) => i !== k))}>×</button></div>)}</div>}
      <span className="v3-fo-acoes">{selo && <em className="v3-ta-selo" data-tom={selo.tom}>{selo.texto}</em>}{!partes.length ? <button type="button" className="v3-ficha" onClick={() => setPartes(M.dividir(t))}>{F.entrada ? 'Dividir entre clientes' : 'Dividir em partes'}</button> : <><button type="button" className="v3-ficha" onClick={() => setPartes(M.maisUmaParte(t, partes))}>+ parte</button>{selo && selo.falta > 0 && <button type="button" className="v3-ficha" onClick={() => setPartes(M.porOResto(t, partes))}>Pôr o resto</button>}<button type="button" className="v3-ficha" onClick={() => setPartes([])}>Não dividir</button></>}</span>
      <span className="v3-fo-fichas" role="radiogroup" aria-label="Situação">{M.SITUACOES.map(([id, nome]) => <button key={id} type="button" role="radio" className="v3-ficha" aria-checked={F.situacao === id} disabled={Boolean(indo)} onClick={() => void rodar('situacao', M.corpoDaSituacao(t, id))}>{nome}</button>)}</span>
      {regra && <div className="v3-mv-regra-form"><label><b>Quando o histórico tiver</b><input value={regra.contem} maxLength={80} onChange={(e) => setRegra({ ...regra, contem: e.target.value })} /></label><div className="v3-fu-par"><label><b>Só em</b><select value={regra.sinal} onChange={(e) => setRegra({ ...regra, sinal: e.target.value })}><option value={t.banco.valor < 0 ? 'saida' : 'entrada'}>{t.banco.valor < 0 ? 'saídas' : 'entradas'}</option><option value="">entradas e saídas</option></select></label>
        <label><b>Conferir mesmo assim</b><select value={regra.revisar ? '1' : '0'} onChange={(e) => setRegra({ ...regra, revisar: e.target.value === '1' })}><option value="0">não, já entra conferido</option><option value="1">sim, sugerir e eu confiro</option></select></label></div><p className="v3-cl-apoio">A regra leva a categoria, o cliente, a pessoa e o gasto fixo como estão acima agora.</p>
        <span className="v3-fo-acoes"><button type="button" className="v3-botao" onClick={() => setRegra(null)}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(indo)} onClick={criarRegra}>{indo === 'regra' ? 'Criando…' : 'Criar regra'}</button></span></div>}
      {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
      <p className="v3-fo-pe v3-mv-pe"><button type="button" className="v3-botao" data-tom="perigo" disabled={Boolean(indo)} onClick={() => void apagar()}>Apagar</button>{!regra && <button type="button" className="v3-botao" title={`Sempre que aparecer "${M.contraparteDe(t) || 'este histórico'}", fazer assim`} onClick={() => setRegra(M.regraInicial(t))}>Sempre assim</button>}<button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(indo)} onClick={salvar}>{indo === 'salvar' ? 'Salvando…' : 'Salvar e conferir'}</button></p></div>
    {F.podeVirarFixo ? <button type="button" className="v3-cq-item" disabled={Boolean(indo)} onClick={() => void rodar('fixo', { acao: 'fixo_de_lancamento', id: t.id }, () => avisar('Virou gasto fixo: aparece todo mês em Fixos e no Previsto.', { ms: 5000 }))}><span><b>Isto se repete todo mês</b></span><small>vira gasto fixo</small></button> : F.fixoLigado ? <p className="v3-cl-apoio">Ligado ao gasto fixo {F.fixoLigado}.</p> : null}</section>);
}
