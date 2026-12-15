// "Lançar à mão": o que não passou pela conta do banco. Usado no Movimento e em Pessoas ("Lançar gasto variável").
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { ROTA_DO_FINANCEIRO } from '../../dados/financeiro';
import { X } from '../../regras/financeiroOficial.ts';
import * as M from '../../regras/finMovimento.ts';

const postar = (corpo: Record<string, unknown>) => pedir(ROTA_DO_FINANCEIRO, { method: 'POST', body: JSON.stringify(corpo) });

export function LancarAMao({ d, aoFechar, aoGravar, categoria }: { d: M.Mov; aoFechar: () => void; aoGravar: () => void; categoria?: string }) {
  const [m, setM] = useState<M.Mao>(() => ({ ...M.maoInicial(d.hoje || ''), ...(categoria ? { categoria } : {}) })), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), p = (x: Partial<M.Mao>) => setM({ ...m, ...x }), saida = m.tipo === 'saida';
  const lancar = async () => { const r = M.recusaDaMao(d, m); if (r) { setErro(r); return; } setErro(''); setIndo(true); try { await postar(M.corpoDaMao(d, m)); avisar(M.avisoDaMao(m)); aoGravar(); aoFechar(); } catch (e) { setErro(mensagemDe(e)); } finally { setIndo(false); } };
  return (<section className="v3-folha v3-cq-bloco v3-mv-ficha" aria-label="Lançar à mão"><header><h2>Lançar à mão</h2><small>o que não passou pela conta do banco</small></header><div className="v3-fo-form v3-mv-form">
    <div className="v3-fu-par"><label><b>Tipo</b><select value={m.tipo} onChange={(e) => p({ tipo: e.target.value })}><option value="saida">saiu</option><option value="entrada">entrou</option></select></label><label><b>Valor</b><input data-foco="" inputMode="decimal" placeholder="0,00" value={m.valor} onChange={(e) => p({ valor: e.target.value })} /></label></div>
    <div className="v3-fu-par"><label><b>Dia</b><input type="date" value={m.data} onChange={(e) => p({ data: e.target.value })} /></label><label><b>Como</b><select value={m.forma} onChange={(e) => p({ forma: e.target.value })}>{X.FORMAS_LANCAMENTO.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label></div>
    <label><b>Categoria</b><select value={m.categoria} onChange={(e) => p({ categoria: e.target.value })}>{M.categoriasPara(d, saida ? 'saida' : 'entrada').map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.itens.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</optgroup>)}</select></label>
    <div className="v3-fu-par"><label><b>Cliente</b><select value={m.cliente_id} onChange={(e) => p({ cliente_id: e.target.value })}><option value="">sem cliente</option>{(d.clientes || []).filter((c) => c.ativo !== false).map((c) => <option key={c.id} value={String(c.id)}>{c.nome}</option>)}</select></label><label><b>{saida ? 'Pago a' : 'Recebido de'}</b><input maxLength={160} placeholder={saida ? 'posto, gráfica, Adobe' : 'quem mandou o dinheiro'} value={m.quem} onChange={(e) => p({ quem: e.target.value })} /></label></div>
    <div className="v3-fu-par"><label><b>Situação</b><select value={m.status} onChange={(e) => p({ status: e.target.value })}>{M.SITUACOES.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>{saida && <label><b>Repete todo mês?</b><select value={m.repete ? '1' : '0'} onChange={(e) => p({ repete: e.target.value === '1' })}><option value="0">Não, só esta vez</option><option value="1">Sim, é conta fixa</option></select></label>}</div>
    <label><b>O que foi</b><input maxLength={600} placeholder="aluguel, Adobe, internet…" value={m.texto} onChange={(e) => p({ texto: e.target.value })} /></label>
    {saida && m.repete && <label><b>Vence todo dia</b><input inputMode="numeric" maxLength={2} placeholder="o do dia acima" value={m.fixo_dia} onChange={(e) => p({ fixo_dia: e.target.value })} /></label>}
    <p className="v3-cl-apoio">Fica registrado que foi você quem lançou.{saida && m.repete ? ' Vira gasto fixo: aparece todo mês em Fixos e no Previsto, e o Vorcaro avisa se não sair.' : ''}</p>{erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
    <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={indo} onClick={() => void lancar()}>{indo ? 'Lançando…' : 'Lançar'}</button></p></div></section>);
}
