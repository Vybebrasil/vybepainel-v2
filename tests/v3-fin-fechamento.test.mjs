// Finanças › Fechamento no v3 (v3/src/regras/finFechamento.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../v3/src/regras/finFechamento.ts';

const lim = (t) => String(t).replace(/\s/g, ' ');
const it = (id, nome, ok, det, o = {}) => ({ id, nome, ok, det, aba: 'fin_movimento', ...o });
const chk = (mes, oks, o = {}) => ({ mes, itens: [it('extrato', 'Extrato importado até o fim do mês', oks[0], 'o extrato vai até 10/12/2026'), it('conferido', 'Tudo conferido', oks[1], oks[1] ? '1 lançamentos conferidos' : '1 sem conferir', { chip: 'conferir' }), it('cartao', 'Cartão conciliado', oks[2], oks[2] ? 'nada pendente' : '1 fatura(s) sem bater com o pagamento', { chip: 'cartao' }), it('receber', 'A receber revisado', oks[3], oks[3] ? 'todo atraso está cobrado ou pago' : '2 mensalidade(s) vencida(s) sem cobrança registrada', { aba: 'fin_analise', sub: 'receber' })], pronto: oks.every(Boolean), faltam: oks.filter((x) => !x).length, fechado: false, registro: null, ...o });
const tx = (id, data, valor, cat, saldo) => ({ id, banco: { data, ordem: 1, historico: `Pix ${id}`, valor, saldo }, real: { categoria: cat, status: 'pago', conferido: true, partes: [] } });
const REG = { situacao: 'fechado', em: '2026-11-03T01:10:00.000Z', por_nome: 'Paulo Martins', observacao: 'ok', totais: { entradas: 5000, saidas: 1200, resultado_caixa: 3800, saldo_inicial: 1000, saldo_final: 4800, lancamentos: 2 }, historico: [{ acao: 'fechou', em: '2026-11-01T12:00:00.000Z', por_nome: 'Paulo Martins' }, { acao: 'reabriu', em: '2026-11-02T12:00:00.000Z', por_nome: 'Ewerton', motivo: 'faltou um boleto' }, { acao: 'fechou', em: '2026-11-03T01:10:00.000Z', por_nome: 'Paulo Martins' }] };
const D = { hoje: '2026-12-10', cartao: { itens: [] }, transacoes: [tx('a', '2026-09-30', 1000, 'receita_cliente', 1000), tx('b', '2026-10-05', 5000, 'receita_cliente', 6000), tx('c', '2026-10-20', -1200, 'salario', 4800), tx('d', '2026-11-10', -300, 'ferramentas', 4500), tx('e', '2026-11-12', -500, 'cartao_agencia', 4000), tx('f', '2026-11-15', 2000, 'receita_cliente', 6000)],
  analise: { fechamento: { fechados: ['2026-10'], meses: [chk('2026-09', [true, true, true, true], { registro: { situacao: 'reaberto' } }), chk('2026-10', [true, true, true, true], { fechado: true, registro: REG }), chk('2026-11', [true, false, false, false]), chk('2026-12', [false, false, true, true])] } } };

test('finanças fechamento: os meses, o escolhido e o cartão do mês', () => {
  assert.deepEqual([F.meses(D).map((m) => m.mes), F.escolhido(D, '').mes, F.escolhido(D, '2026-10').mes, F.escolhido(D, '2026-12').mes, F.escolhido({ hoje: D.hoje }, ''), F.frase(D), F.frase({ hoje: D.hoje })], [['2026-11', '2026-10', '2026-09'], '2026-11', '2026-10', '2026-11', null, '3 meses terminados no extrato · 1 fechado', 'o checklist do mês e o resumo para a contabilidade']);
  assert.deepEqual(F.meses(D).map((m) => { const x = F.daLista(D, m); return [x.nome, x.tom, x.sub]; }), [['novembro de 2026', 'perigo', '3 itens faltando'], ['outubro de 2026', 'pronto', 'fechado em 02/11 por Paulo'], ['setembro de 2026', 'alerta', 'reaberto · pronto para fechar']]);
  const C = F.cartao(D, F.escolhido(D, ''));
  assert.deepEqual([C.titulo, C.fechado, C.pronto, C.falta, C.itens.map((i) => [i.nome, i.ok, i.det, i.destino])], ['Fechamento de novembro de 2026', false, false, 'Faltam 3 itens do checklist (dá para fechar mesmo assim).',
    [['Extrato importado até o fim do mês', true, 'o extrato vai até 10/12/2026', { aba: 'fin_movimento', chip: 'todos', mes: '2026-11' }], ['Tudo conferido', false, '1 sem conferir', { aba: 'fin_movimento', chip: 'conferir', mes: '2026-11' }], ['Cartão conciliado', false, '1 fatura sem bater com o pagamento', { aba: 'fin_movimento', chip: 'cartao', mes: '2026-11' }], ['A receber revisado', false, '2 mensalidades vencidas sem cobrança registrada', { aba: 'fin_analise', sub: 'receber' }]]]);
  const O = F.cartao(D, F.escolhido(D, '2026-10'));
  assert.deepEqual([O.falta, O.observacao, O.itens[1].det, O.historico.map((h) => h.texto), F.cartao(D, chk('2026-08', [true, true, true, false])).falta], ['', 'ok', '1 lançamento conferido', ['fechou em 02/11 por Paulo', 'reabriu em 02/11 por Ewerton: faltou um boleto', 'fechou em 01/11 por Paulo'], 'Falta 1 item do checklist (dá para fechar mesmo assim).']);
});

test('finanças fechamento: o resumo, copiar, imprimir, fechar e reabrir', () => {
  const m = F.escolhido(D, ''), R = F.resumo(D, m), C = F.cartao(D, m);
  assert.deepEqual([R.linhas.map((l) => [l.rotulo, lim(l.valor)]), R.categorias.map((c) => [c.nome, lim(c.valor)]), R.congelado], [[['Saldo inicial', 'R$ 4.800,00'], ['Entradas', 'R$ 2.000,00'], ['Saídas', '-R$ 300,00'], ['Cartão e transferências', '-R$ 500,00'], ['Resultado de caixa', 'R$ 1.200,00'], ['Resultado por competência', 'R$ 1.200,00'], ['Saldo final', 'R$ 6.000,00'], ['Lançamentos', '3']],
    [['Recebimento de cliente', 'R$ 2.000,00'], ['Pagar cartão da agência', '-R$ 500,00'], ['Ferramentas e assinaturas', '-R$ 300,00']], '']);
  const out = F.escolhido(D, '2026-10'), Ro = F.resumo(D, out);
  assert.deepEqual([Ro.congelado, Ro.mudou, lim(F.resumo({ ...D, transacoes: [...D.transacoes, tx('z', '2026-10-25', -100, 'ferramentas', 4700)] }, out).congelado)], ['Igual ao que foi fechado.', false, 'Mudou depois do fechamento. No dia em que fechou: saídas -R$ 1.200,00, resultado de caixa R$ 3.800,00, saldo final R$ 4.800,00, 2 lançamentos.']);
  const T = F.texto(C, R).split('\n'), P = F.pagina(F.cartao(D, out), Ro);
  assert.deepEqual([T[0], T[1], lim(T[3]), T.includes('Por categoria'), T[T.length - 1], /<h1>Vybe · resumo para a contabilidade<\/h1><p>outubro de 2026 · mês fechado<\/p>/.test(P), /<h2>Observação<\/h2><p>ok<\/p>/.test(P), /Tudo conferido: 1 lançamento conferido<\/td><td class="n">ok/.test(P)],
    ['Vybe · resumo para a contabilidade · novembro de 2026', 'Mês em aberto.', 'Saldo inicial              R$ 4.800,00', true, '[  ] A receber revisado: 2 mensalidades vencidas sem cobrança registrada', true, true, true]);
  const pf = F.perguntaDeFechar(C), po = F.perguntaDeFechar(F.cartao(D, chk('2026-08', [true, true, true, true])));
  assert.deepEqual([pf.titulo, pf.perigo, /^Faltam 3 itens do checklist\. Fechado, o mês/.test(pf.texto), po.perigo, /^O checklist está completo\./.test(po.texto), F.corpoDeFechar('2026-11', ' tudo certo '), F.corpoDeFechar('2026-11', ''), F.perguntaDeReabrir(C).titulo, F.recusaDeReabrir(' a'), F.recusaDeReabrir('faltou nota'), F.corpoDeReabrir('2026-10', ' faltou nota ')],
    ['Fechar novembro de 2026?', true, true, false, true, { acao: 'fechar_mes', mes: '2026-11', observacao: 'tudo certo' }, { acao: 'fechar_mes', mes: '2026-11' }, 'Reabrir novembro de 2026?', 'Diga em poucas palavras por que está reabrindo.', '', { acao: 'reabrir_mes', mes: '2026-10', motivo: 'faltou nota' }]);
});
