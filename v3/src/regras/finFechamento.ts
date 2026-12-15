// FINANÇAS › FECHAMENTO (rota `fin_fechamento`; inventário v3/inventario/financas-analise-projecao-fechamento.md §5,
// §8.4 e §9.9): o checklist de cada mês terminado, fechar e reabrir, e o resumo para a contabilidade. O checklist vem
// do servidor; o resumo é refeito aqui pelo motor oficial (A.resumoContabil). Acidentes corrigidos (FE-n) no ponto.
import { pl } from './clientes.ts';
import { A, type ResumoContabil } from './financeiroOficial.ts';
import { dataCurta, nomeMes, rs, type Destino } from './finHoje.ts';

type Item = { id: string; nome: string; ok: boolean; det: string; aba: string; chip?: string; sub?: string };
type Totais = { entradas: number; saidas: number; resultado_caixa: number; saldo_inicial: number | null; saldo_final: number | null; resultado_competencia?: number | null; lancamentos: number };
type Registro = { situacao: 'fechado' | 'reaberto'; em?: string; por_nome?: string; totais?: Totais; observacao?: string; historico?: { acao: 'fechou' | 'reabriu'; em: string; por_nome?: string; motivo?: string }[] };
export type Chk = { mes: string; itens: Item[]; pronto: boolean; faltam: number; fechado: boolean; registro: Registro | null };
export type Dados = { hoje?: string; transacoes?: object[]; cartao?: { itens?: object[] }; analise?: { fechamento: { meses: Chk[]; fechados?: string[] } } };

const hojeMes = (d: Dados) => (d.hoje || '').slice(0, 7), primeiroNome = (n?: string) => (n || '').trim().split(' ')[0];
// O registro guarda a hora em UTC; o dia mostrado é o da Bahia (UTC−3), com o ano quando não é o de hoje (FE-9, FN-15).
const dia = (d: Dados, iso?: string) => { if (!iso) return ''; const t = Date.parse(iso), l = Number.isFinite(t) ? new Date(t - 3 * 3600_000).toISOString().slice(0, 10) : iso.slice(0, 10); return l.slice(0, 4) === (d.hoje || '').slice(0, 4) ? dataCurta(l) : `${dataCurta(l)}/${l.slice(2, 4)}`; };
// FE-8: os detalhes do servidor vêm com "(s)"; aqui saem no singular ou no plural certo.
const plural = (t: string) => { const n = Number(/^(\d+)/.exec(t)?.[1]); return Number.isFinite(n) ? t.replace(/(\w+)\(s\)/g, (_m, p: string) => (n === 1 ? p : `${p}s`)).replace(/^1 lançamentos conferidos$/, '1 lançamento conferido') : t; };

export const meses = (d: Dados): Chk[] => (d.analise?.fechamento.meses || []).filter((m) => m.mes < hojeMes(d)).slice().sort((a, b) => b.mes.localeCompare(a.mes));
// O escolhido: o que a pessoa tocou; senão o mais novo ainda não fechado; senão o mais novo.
export function escolhido(d: Dados, tocado: string): Chk | null { const l = meses(d); return l.find((m) => m.mes === tocado) || l.find((m) => !m.fechado) || l[0] || null; }
export const frase = (d: Dados) => { const l = meses(d), f = l.filter((m) => m.fechado).length; return l.length ? `${pl(l.length, 'mês terminado', 'meses terminados')} no extrato · ${pl(f, 'fechado', 'fechados')}` : 'o checklist do mês e o resumo para a contabilidade'; };
export const SEM_MESES = 'Nenhum mês terminado no extrato ainda.';

export function daLista(d: Dados, m: Chk) { const r = m.registro;
  return { mes: m.mes, nome: nomeMes(m.mes), tom: m.fechado ? 'pronto' : m.pronto ? 'alerta' : 'perigo',
    sub: m.fechado ? ['fechado', r?.em ? `em ${dia(d, r.em)}` : '', r?.por_nome ? `por ${primeiroNome(r.por_nome)}` : ''].filter(Boolean).join(' ') : r?.situacao === 'reaberto' ? `reaberto · ${m.pronto ? 'pronto para fechar' : pl(m.faltam, 'item faltando', 'itens faltando')}` : m.pronto ? 'pronto para fechar' : pl(m.faltam, 'item faltando', 'itens faltando') }; }

// Para onde cada item do checklist leva (os do Movimento levam também o mês; o mês do topo muda junto, como hoje).
const destino = (m: Chk, i: Item): Destino => (i.aba === 'fin_movimento' ? { aba: 'fin_movimento', chip: i.chip || 'todos', mes: m.mes } : { aba: i.aba, sub: i.sub });
export function cartao(d: Dados, m: Chk) { const r = m.registro;
  return { mes: m.mes, titulo: `Fechamento de ${nomeMes(m.mes)}`, fechado: m.fechado, pronto: m.pronto, itens: m.itens.map((i) => ({ id: i.id, nome: i.nome, ok: i.ok, det: plural(i.det), destino: destino(m, i) })),
    falta: m.fechado || m.pronto ? '' : `${m.faltam === 1 ? 'Falta 1 item' : `Faltam ${m.faltam} itens`} do checklist (dá para fechar mesmo assim).`,
    // FE-6: a nota diz o que o mês fechado trava de fato.
    nota: 'Mês fechado não deixa editar, conferir nem apagar os lançamentos dele até ser reaberto. Lançamento novo (importar extrato, lançar à mão, item de cartão) ainda entra.',
    observacao: r?.observacao || '', historico: (r?.historico || []).slice().reverse().slice(0, 20).map((h, k) => ({ chave: `${h.em}:${k}`, texto: `${h.acao === 'fechou' ? 'fechou' : 'reabriu'} em ${dia(d, h.em)}${h.por_nome ? ` por ${primeiroNome(h.por_nome)}` : ''}${h.motivo ? `: ${h.motivo}` : ''}` })) }; }

// ---------- o resumo para a contabilidade ----------
const ou = (v: number | null | undefined) => (v == null ? '—' : rs(v)), neg = (v: number) => (v ? rs(-Math.abs(v)) : rs(0));
export function resumo(d: Dados, m: Chk) {
  const R: ResumoContabil = A.resumoContabil({ lista: d.transacoes || [], mes: m.mes, itensCartao: d.cartao?.itens || [] }), comp = R.competencia?.total_resultado ?? null, t = m.fechado ? m.registro?.totais : undefined;
  const linhas = [{ rotulo: 'Saldo inicial', valor: ou(R.saldo_inicial) }, { rotulo: 'Entradas', valor: rs(R.entradas) }, { rotulo: 'Saídas', valor: neg(R.saidas) }, { rotulo: 'Cartão e transferências', valor: neg(R.cartao_e_transferencias) }, { rotulo: 'Resultado de caixa', valor: rs(R.resultado_caixa) }, { rotulo: 'Resultado por competência', valor: ou(comp) }, { rotulo: 'Saldo final', valor: ou(R.saldo_final) }, { rotulo: 'Lançamentos', valor: String(R.lancamentos) }];
  // FE-3: o que foi congelado ao fechar aparece quando difere do que o extrato diz agora.
  const perto = (a?: number | null, b?: number | null) => Math.abs((a || 0) - (b || 0)) < 0.005, mudou = t ? [!perto(t.entradas, R.entradas) ? `entradas ${rs(t.entradas)}` : '', !perto(t.saidas, R.saidas) ? `saídas ${neg(t.saidas)}` : '', !perto(t.resultado_caixa, R.resultado_caixa) ? `resultado de caixa ${rs(t.resultado_caixa)}` : '', !perto(t.saldo_final, R.saldo_final) ? `saldo final ${ou(t.saldo_final)}` : '', t.lancamentos !== R.lancamentos ? pl(t.lancamentos, 'lançamento', 'lançamentos') : ''].filter(Boolean) : [];
  return { titulo: 'Resumo para a contabilidade', linhas, categorias: R.categorias.slice().sort((a, b) => Math.abs(b.total) - Math.abs(a.total)).map((c) => ({ id: c.categoria, nome: c.nome, valor: rs(c.total) })),
    congelado: !t ? '' : mudou.length ? `Mudou depois do fechamento. No dia em que fechou: ${mudou.join(', ')}.` : 'Igual ao que foi fechado.', mudou: mudou.length > 0 }; }
type Resumo = ReturnType<typeof resumo>; type Cartao = ReturnType<typeof cartao>;
// FE-2: copiar e imprimir levam o resumo contábil de verdade (antes o "PDF" imprimia outro relatório).
export function texto(c: Cartao, r: Resumo): string { const larg = Math.max(...r.linhas.map((l) => l.rotulo.length), ...r.categorias.map((x) => x.nome.length));
  return [`Vybe · resumo para a contabilidade · ${nomeMes(c.mes)}`, c.fechado ? 'Mês fechado.' : 'Mês em aberto.', '', ...r.linhas.map((l) => `${l.rotulo.padEnd(larg + 2)}${l.valor}`), '', 'Por categoria', ...r.categorias.map((x) => `${x.nome.padEnd(larg + 2)}${x.valor}`), '', 'Checklist', ...c.itens.map((i) => `[${i.ok ? 'ok' : '  '}] ${i.nome}: ${i.det}`), ...(c.observacao ? ['', `Observação: ${c.observacao}`] : [])].join('\n'); }
const esc = (t: string) => t.replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[x] || x);
export function pagina(c: Cartao, r: Resumo): string { const tab = (l: { a: string; b: string }[]) => `<table>${l.map((x) => `<tr><td>${esc(x.a)}</td><td class="n">${esc(x.b)}</td></tr>`).join('')}</table>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Resumo para a contabilidade · ${esc(nomeMes(c.mes))}</title><style>body{font:14px/1.5 system-ui,sans-serif;color:#111;margin:32px;max-width:720px}h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;margin:24px 0 6px}p{margin:0 0 8px;color:#444}table{width:100%;border-collapse:collapse}td{padding:5px 0;border-bottom:1px solid #ddd}.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}</style></head><body><h1>Vybe · resumo para a contabilidade</h1><p>${esc(nomeMes(c.mes))} · ${c.fechado ? 'mês fechado' : 'mês em aberto'}</p>${tab(r.linhas.map((l) => ({ a: l.rotulo, b: l.valor })))}<h2>Por categoria</h2>${tab(r.categorias.map((x) => ({ a: x.nome, b: x.valor })))}<h2>Checklist</h2>${tab(c.itens.map((i) => ({ a: `${i.nome}: ${i.det}`, b: i.ok ? 'ok' : 'pendente' })))}${c.observacao ? `<h2>Observação</h2><p>${esc(c.observacao)}</p>` : ''}</body></html>`; }

// ---------- fechar e reabrir (FE-4 e FE-5: os dois perguntam; a observação e o motivo vão no campo) ----------
export const perguntaDeFechar = (c: Cartao) => ({ titulo: `Fechar ${nomeMes(c.mes)}?`, texto: `${c.pronto ? 'O checklist está completo.' : `${c.falta.replace(' (dá para fechar mesmo assim)', '')}`} Fechado, o mês não deixa editar, conferir nem apagar lançamentos até ser reaberto. Os totais de hoje ficam guardados.`, confirmar: 'Fechar o mês', perigo: !c.pronto, campo: { dica: 'Observação para a contabilidade (opcional)' } });
export const corpoDeFechar = (mes: string, observacao: string) => ({ acao: 'fechar_mes', mes, ...(observacao.trim() ? { observacao: observacao.trim().slice(0, 1000) } : {}) });
export const perguntaDeReabrir = (c: Cartao) => ({ titulo: `Reabrir ${nomeMes(c.mes)}?`, texto: 'Os lançamentos do mês voltam a aceitar edição. Fica registrado quem reabriu e por quê.', confirmar: 'Reabrir o mês', campo: { dica: 'Por que está reabrindo?' } });
export const recusaDeReabrir = (motivo: string) => (motivo.trim().length < 3 ? 'Diga em poucas palavras por que está reabrindo.' : '');
export const corpoDeReabrir = (mes: string, motivo: string) => ({ acao: 'reabrir_mes', mes, motivo: motivo.trim().slice(0, 300) });
export const AJUDA = 'Só os quatro donos. Cada mês terminado tem um checklist de quatro itens; cada item leva à tela onde se resolve. Fechar guarda os totais do dia e trava a edição dos lançamentos do mês; reabrir destrava e registra o motivo. O resumo é o que a contabilidade pede: dá para copiar ou imprimir (e salvar em PDF pela impressão).';
