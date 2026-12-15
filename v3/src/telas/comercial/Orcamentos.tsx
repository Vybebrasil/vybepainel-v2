// ORÇAMENTOS (rota `orcamentos`; inventário v3/inventario/comercial-pacotes-orcamentos.md, parte B): a lista das
// propostas pelo que pede atenção, a proposta escolhida ao lado, o cartão do VYBES, o novo orçamento (pacotes ×
// quantidade), a conta de retorno para o cliente e o documento para imprimir. As contas estão em regras/orcamentos.ts.
// Todos leem; cria, duplica e muda a situação quem tem o Comercial.
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import { pl } from '../../regras/clientes.ts';
import * as O from '../../regras/orcamentos.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import './comercial.css';
import { cargaDosItens } from '../../regras/cargaDoTime.ts';
import { TimeAguenta } from './TimeAguenta';
import { tomarPacote } from './usar';

const COMERCIAL = '/api/painel?area=comercial', LISTA = `${COMERCIAL}&aba=orcamentos`;
type Novo = { duplicar?: O.Orc; pacote?: string };

export default function Orcamentos() {
  const hoje = useHoje(), lida = useConsulta<O.Dados>(LISTA, { validade: 60_000 }), d = lida.dados, pronto = Boolean(d?.orcamentos);
  const [ficha, setFicha] = useState('todos'), [busca, setBusca] = useState(''), [escolhido, setEscolhido] = useState(''), [novo, setNovo] = useState<Novo | null>(null), [ajuda, setAjuda] = useState(false), [todos, setTodos] = useState(false), [indo, setIndo] = useState('');
  const [roiAberto, setRoiAberto] = useState(false), [roi, setRoi] = useState<O.Roi>(O.ROI_VAZIO), [roiDe, setRoiDe] = useState('');
  useEffect(() => { if (!pronto) return; const p = tomarPacote(); if (p) setNovo({ pacote: p }); }, [pronto]);
  if (!d || !d.orcamentos) return (<section className="v3-fo v3-ca v3-fu v3-oc" aria-label="Orçamentos"><header className="v3-hoje-topo"><div><h1>Orçamentos</h1><small>propostas a partir dos pacotes</small></div></header>
    <div className="v3-folha v3-fo-estado">{!d && !lida.erro ? <p className="v3-cq-estado" role="status">Lendo os orçamentos…</p> : <div className="v3-falha" role="alert">{lida.erro?.message || 'Os orçamentos não vieram inteiros do servidor.'}<button type="button" className="v3-botao" onClick={lida.recarregar}>Tentar de novo</button></div>}</div></section>);

  const edita = O.pode(d), temPacote = (d.pacotes || []).length > 0, fichaAtual = O.fichaValida(ficha), lista = O.listar(d, fichaAtual, busca, hoje), atual = lista.find((x) => x.o.id === escolhido)?.o || lista[0]?.o, L = O.laranja(d, hoje), Z = O.deOlho(d, hoje), pede = O.pedeAcao(d, hoje), pedidos = todos ? pede : pede.slice(0, 2);
  const de = (id?: string) => (d.orcamentos || []).find((o) => o.id === id), ver = (id?: string) => { if (!id) return; setFicha('todos'); setBusca(''); setRoiAberto(false); setEscolhido(id); }, irFicha = (id: string) => { setFicha(id); setEscolhido(''); };
  const mudar = async (o: O.Orc, status: string) => { const q = O.perguntaDoStatus(o); if (q && (await perguntar({ ...q, confirmar: 'Tirar a aprovação', perigo: true })) == null) return; if (indo) return; setIndo(o.id);
    try { await pedir(COMERCIAL, { method: 'POST', body: JSON.stringify(O.corpoDoStatus(o, status)) }); avisar('Status do orçamento salvo.'); lida.recarregar(); } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); } finally { setIndo(''); } };
  const documento = async (o: O.Orc) => { const w = window.open('', '_blank'); if (!w) { avisar('O navegador bloqueou a janela da proposta. Libere as janelas deste site e tente de novo.', { tipo: 'erro', ms: 7000 }); return; } w.document.write('<p style="font:15px system-ui;margin:32px">Carregando…</p>');
    try { const r = await pedir<{ orcamento?: O.Orc }>(`${LISTA}&id=${encodeURIComponent(o.id)}`); w.document.open(); w.document.write(O.documento(r.orcamento || o, roiDe === o.id ? roi : null)); w.document.close(); } catch (e) { w.close(); avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); } };
  const duplicar = (o: O.Orc) => { const i = O.formInicial(d, hoje, { duplicar: o }); if (!Object.keys(i.form.quantidades).length) { avisar('Os pacotes deste orçamento não estão mais ativos.', { tipo: 'info', ms: 6000 }); return; } setNovo({ duplicar: o }); };
  const P = atual ? O.proposta(d, atual, hoje) : null, contas = O.roi(roi), comMensal = O.orcamentosComMensal(d);

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-oc" variants={cascata()} initial="fora" animate="dentro" aria-label="Orçamentos">
      <motion.header className="v3-hoje-topo" variants={chega}><div><h1>Orçamentos</h1><small>{O.frase(d)}</small></div>
        <div className="v3-hoje-topo-lado"><input type="search" className="v3-fo-busca" placeholder="Buscar cliente ou pacote" aria-label="Buscar cliente ou pacote" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} />
          <button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda((v) => !v)}>Como funciona</button>
          {(d.orcamentos || []).length > 0 && <button type="button" className="v3-botao" aria-pressed={roiAberto} onClick={() => setRoiAberto((v) => !v)}>Retorno para o cliente</button>}
          {edita && temPacote && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setNovo({})}>Novo orçamento</button>}</div></motion.header>

      <motion.div className="v3-ca-main v3-oc-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{O.AJUDA}</p></div>}
        <div className="v3-oc-par">
          <section className="v3-folha v3-ca-folha v3-oc-folha" aria-label="Orçamentos"><div className="v3-fl-cab"><h2>{pl((d.orcamentos || []).length, 'orçamento', 'orçamentos')}</h2></div>
            <p className="v3-fo-fichas" role="radiogroup" aria-label="Filtrar os orçamentos">{O.fichas(d, fichaAtual, hoje).map((f) => <button key={f.id} type="button" role="radio" className="v3-ficha" aria-checked={fichaAtual === f.id} onClick={() => irFicha(f.id)}>{f.nome} <b className="v3-num">{f.n}</b></button>)}</p>
            {!lista.length ? <p className="v3-cq-estado">{O.vazio(d, busca)}</p> : <div className="v3-ca-lista" role="listbox" aria-label="Orçamentos">{lista.map(({ grupo, primeiro, o }) => { const x = O.linha(o, hoje); return (
              <button key={o.id} type="button" role="option" className="v3-oc-lin" aria-selected={atual?.id === o.id && !roiAberto} onClick={() => { setRoiAberto(false); setEscolhido(o.id); }}><small data-grupo={grupo}>{primeiro ? grupo : ''}</small><span><b>{x.cliente}</b><small>{x.itens}</small></span><span className="v3-num"><b>{x.valor}</b>{x.sufixo && <small>{x.sufixo}</small>}</span><span data-tom={x.tom || undefined}><i aria-hidden="true" />{x.situacao}{x.extra && <small>{x.extra}</small>}</span></button>); })}</div>}
            <p className="v3-pk-olho"><b>De olho</b><span title="Soma por mês dos orçamentos enviados">{Z.aberto}</span>{Z.fichas.map((f) => <button key={f.id} type="button" className="v3-dm-link" data-tom={f.tom || undefined} onClick={() => irFicha(f.id)}>{f.texto}</button>)}</p></section>

          {roiAberto ? (<section className="v3-folha v3-ca-folha v3-oc-prop" aria-label="Retorno para o cliente"><div className="v3-fl-cab"><h2>Retorno para o cliente</h2><button type="button" className="v3-ficha" onClick={() => setRoiAberto(false)}>voltar à proposta</button></div>
            <div className="v3-fo-form">{comMensal.length > 0 && <label><b>Usar o valor de um orçamento</b><select aria-label="Usar o valor de um orçamento" value={roiDe} onChange={(e) => { const x = comMensal.find((c) => c.id === e.target.value); setRoiDe(e.target.value); if (x) setRoi((r) => ({ ...r, investimento: x.investimento })); }}><option value="">Nenhum (digite o investimento)</option>{comMensal.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>}
              <div className="v3-fu-par"><label><b>Investimento mensal (R$)</b><input inputMode="decimal" maxLength={14} placeholder="2.500" value={roi.investimento} onChange={(e) => setRoi({ ...roi, investimento: e.target.value })} /></label><label><b>Ticket de uma venda do cliente (R$)</b><input inputMode="decimal" maxLength={14} placeholder="180" value={roi.ticket} onChange={(e) => setRoi({ ...roi, ticket: e.target.value })} /></label></div>
              <div className="v3-fu-par"><label><b>Margem do cliente por venda (%)</b><input inputMode="decimal" maxLength={14} placeholder="35" value={roi.margem} onChange={(e) => setRoi({ ...roi, margem: e.target.value })} /></label><label><b>Vendas a mais por mês (estimativa)</b><input inputMode="decimal" maxLength={14} placeholder="60" value={roi.vendas} onChange={(e) => setRoi({ ...roi, vendas: e.target.value })} /></label></div></div>
            {!contas ? <p className="v3-cq-estado">{O.TEXTO_ROI}</p> : <dl className="v3-oc-roi">{contas.map((c) => <div key={c.rotulo}><dt>{c.rotulo}</dt><dd className="v3-num" data-tom={c.tom}>{c.valor}</dd></div>)}</dl>}
            <p className="v3-cl-apoio">{roiDe && contas ? `Este cálculo sai no documento da proposta de ${de(roiDe)?.cliente_nome || 'cliente'}. ` : ''}Nada é gravado: a conta some ao sair da tela.</p></section>)
          : !P || !atual ? (<section className="v3-folha v3-ca-folha v3-oc-prop" aria-label="Proposta"><div className="v3-fl-cab"><h2>Proposta</h2></div><p className="v3-cq-estado">A proposta escolhida aparece aqui, com os itens e o total.</p></section>)
          : (<section className="v3-folha v3-ca-folha v3-oc-prop" aria-label={P.titulo}><div className="v3-fl-cab"><h2>{P.titulo} <small>· {P.situacao}</small></h2></div><p className="v3-cl-apoio">{P.cabeca}</p>
            <div className="v3-oc-itens">{!P.itens.length ? <p className="v3-cq-estado">Sem itens.</p> : P.itens.map((i) => <div key={i.chave}><span><b>{i.nome}</b><small>{i.sub}</small></span><em className="v3-num">{i.valor}</em></div>)}
              {P.desconto && <div><span><b>Desconto</b></span><em className="v3-num">{P.desconto}</em></div>}
              <div className="v3-oc-total"><span><b>{P.total.rotulo}</b>{P.total.mais && <small>{P.total.mais}</small>}</span><em className="v3-num">{P.total.valor}</em></div></div>
            <span className="v3-fo-acoes"><button type="button" className="v3-ficha" onClick={() => void documento(atual)}>Abrir como documento</button>{P.duplicar && <button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={() => duplicar(atual)}>Duplicar</button>}{P.status.map((s) => <button key={s.status} type="button" className="v3-ficha" disabled={indo === atual.id} onClick={() => void mudar(atual, s.status)}>{s.texto}</button>)}</span></section>)}
        </div>
      </motion.div>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        <div className="v3-borda-luz v3-acao" role="status" aria-label="O que pede ação agora"><div className="v3-borda-luz-dentro v3-guia"><small>VYBES · {L.assunto}</small><div className="v3-guia-frase">{L.numero && <b className="v3-guia-num v3-num">{L.numero}</b>}<b>{L.titulo}</b></div>{L.apoio && <p className="v3-fl-apoio">{L.apoio}</p>}
          <span className="v3-fl-botoes">{L.caso === 'prazo' && <><button type="button" className="v3-botao" data-tipo="claro" onClick={() => ver(L.alvo)}>Ver a proposta</button><button type="button" className="v3-botao" onClick={() => { const o = de(L.alvo); if (o) void documento(o); }}>Abrir o documento</button></>}
            {L.caso === 'rascunho' && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => irFicha('rascunho')}>Ver os rascunhos</button>}{L.caso === 'semPacote' && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => irPara('pacotes')}>Ir para Pacotes</button>}
            {L.caso === 'vazio' && edita && temPacote && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setNovo({})}>{(d.orcamentos || []).length ? 'Novo orçamento' : 'Fazer o primeiro'}</button>}</span></div></div>
        <section className="v3-folha v3-cq-bloco" aria-label="No total"><header><h2>No total</h2><small>{pl((d.orcamentos || []).length, 'orçamento', 'orçamentos')}</small></header><div className="v3-oc-minis">{O.noTotal(d).map((m) => <span key={m.rotulo}><b className="v3-num">{m.valor}</b><small>{m.rotulo}</small></span>)}</div></section>
        {pede.length > 0 && <section className="v3-folha v3-cq-bloco" aria-label="Pede ação"><header><h2>Pede ação</h2><small>{pede.length}</small></header>
          {pedidos.map((x) => <div key={x.chave} className="v3-pk-pede"><em data-tom={x.tom}>{x.selo}</em><span>{x.texto}</span><button type="button" className="v3-dm-link" disabled={indo === x.id} onClick={() => { const o = de(x.id); if (x.faz === 'ver') ver(x.id); else if (x.faz === 'contrato') irPara('contratos'); else if (o) void mudar(o, 'enviado'); }}>{x.botao}</button></div>)}
          {pede.length > 2 && !todos && <button type="button" className="v3-dm-link" onClick={() => setTodos(true)}>+ {pede.length - 2} · mostrar</button>}</section>}
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('pacotes')}><span><b>Pacotes</b></span><small>preço, custo e margem</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('funil')}><span><b>CRM e funil</b></span></button></section>
      </motion.aside>

      {novo && <NovoOrcamento d={d} hoje={hoje} de={novo} aoFechar={() => setNovo(null)} aoGravar={lida.recarregar} />}
    </motion.section>
  );
}

function NovoOrcamento({ d, hoje, de, aoFechar, aoGravar }: { d: O.Dados; hoje: string; de: Novo; aoFechar: () => void; aoGravar: () => void }) {
  const [inicio] = useState(() => O.formInicial(d, hoje, de)), [f, setF] = useState<O.Form>(inicio.form), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), [filtro, setFiltro] = useState(''), ops = d.oportunidades || [], pv = O.previa(d, f), pacotes = d.pacotes || [];
  const visiveis = pacotes.filter((p) => !filtro.trim() || p.nome.toLowerCase().includes(filtro.trim().toLowerCase()) || Number(f.quantidades[String(p.id)]) > 0);
  const salvar = async (e: FormEvent) => { e.preventDefault(); const r = O.recusa(d, f); if (r) { setErro(r); return; } setErro(''); setIndo(true); try { await pedir(COMERCIAL, { method: 'POST', body: JSON.stringify(O.corpo(d, f)) }); avisar('Salvo.'); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (<Janela titulo="Novo orçamento" sub={de.duplicar ? `Cópia do orçamento de ${de.duplicar.cliente_nome}` : 'Pacotes × quantidade; nasce como rascunho'} largura={620} aoFechar={aoFechar}><form className="v3-fo-form" onSubmit={salvar}>
    {inicio.descartados.length > 0 && <p className="v3-aj-erro" role="status">Ficou de fora da cópia, porque o pacote não está mais ativo: {inicio.descartados.join(', ')}.</p>}
    {ops.length > 0 && <label><b>Oportunidade do funil</b><select value={f.oportunidade_id} onChange={(e) => setF({ ...f, oportunidade_id: e.target.value })}><option value="">Sem oportunidade (digite o cliente)</option>{ops.map((o) => <option key={o.id} value={String(o.id)}>{o.nome}</option>)}</select></label>}
    <label><b>{ops.length ? 'Cliente (vazio usa o nome da oportunidade)' : 'Cliente'}</b><input data-foco="" maxLength={200} value={f.cliente_nome} onChange={(e) => setF({ ...f, cliente_nome: e.target.value })} /></label>
    <fieldset className="v3-oc-pacotes"><legend>Pacotes (quantidade)</legend>{pacotes.length > 8 && <input type="search" placeholder="Buscar pacote" aria-label="Buscar pacote" value={filtro} onChange={(e) => setFiltro(e.target.value)} />}
      <div>{visiveis.map((p) => <label key={p.id}><span>{O.rotuloDoPacote(p)}</span><input inputMode="numeric" maxLength={3} placeholder="0" aria-label={`Quantidade de ${p.nome}`} value={f.quantidades[String(p.id)] || ''} onChange={(e) => setF({ ...f, quantidades: { ...f.quantidades, [String(p.id)]: e.target.value } })} /></label>)}</div></fieldset>
    <div className="v3-fu-par"><label><b>Desconto (%)</b><input inputMode="decimal" maxLength={6} placeholder="0" value={f.desconto} onChange={(e) => setF({ ...f, desconto: e.target.value })} /></label><label><b>Válido até</b><input type="date" value={f.validade} onChange={(e) => setF({ ...f, validade: e.target.value })} /></label></div>
    <label><b>Observações</b><textarea rows={3} maxLength={4000} value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} /></label>
    <p className="v3-pk-previa"><span>{pv.texto}</span></p>{pv.itens > 0 && <TimeAguenta cap={d.capacidade} acrescimo={cargaDosItens(O.itensEscolhidos(d, f))} />}{erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
    <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Criando…' : 'Criar orçamento'}</button></p></form></Janela>);
}
