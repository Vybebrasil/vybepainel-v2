// Finanças › Clientes no v3 (v3/src/regras/finClientes.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v3/src/regras/finClientes.ts';

const lim = (t) => String(t).replace(/\s/g, ' '), DEZ = '2026-12', MESES = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', DEZ];
const t = (id, data, valor, cat, o = {}) => ({ id, banco: { data, ordem: 1, historico: o.h || `Pix ${id}`, documento: '', valor, saldo: 1000 }, sugestao: {}, real: { categoria: cat, quem: '', descricao: '', cliente_id: o.cli || null, cliente_nome: '', partes: [], status: o.status || 'pago', conferido: true, competencia: o.comp || data.slice(0, 7) } });
const casa = (mes, situacao, previsto = 0, recebido = 0, em_aberto = 0, a_receber = 0) => ({ mes, situacao, previsto, recebido, em_aberto, a_receber });
const D = { hoje: '2026-12-10', transacoes: [t('a1', '2026-10-08', 2000, 'receita_cliente', { cli: '1' }), t('a2', '2026-11-12', 2000, 'receita_cliente', { cli: '1' }), t('a3', '2026-12-03', 1000, 'receita_cliente', { cli: '1', h: 'Pix Recebido Alfa' }), t('a4', '2026-12-09', 500, 'receita_cliente', { cli: '1', status: 'em_aberto' }),
    t('a5', '2026-12-05', 400, 'receita_cliente', { cli: '1', comp: '2026-11' }), t('s1', '2026-11-20', -4000, 'producao', { cli: '1' }), t('b1', '2026-12-04', 3000, 'receita_cliente', { cli: '2' })],
  clientes: [{ id: '1', nome: 'Alfa', mensalidade: 2000, ativo: true, inicio: '2026-01-01', dia_vencimento: 10, status: 'ativo', observacao: 'Redes' }, { id: '2', nome: 'Beta', mensalidade: 2800.5, ativo: true, fim: '2027-06-30', reajuste_em: '2027-01-01', reajuste_pct: 5.5 }, { id: '3', nome: 'Ótica Gama', mensalidade: 0, ativo: true }, { id: '4', nome: 'Inativo', ativo: false }, { id: '5', nome: 'Delta', mensalidade: 1500, ativo: true, dia_vencimento: 20 }],
  por_cliente: { meses: MESES, linhas: [{ cliente_id: '1', cliente_nome: 'Alfa', mensalidade: 2000, total_aberto: 0, meses: [casa('2026-07', 'fora', 2000), casa('2026-08', 'fora', 2000), casa('2026-09', 'fora', 2000), casa('2026-10', 'pago', 2000, 2000), casa('2026-11', 'pago', 2000, 2400), casa(DEZ, 'a_receber', 2000, 1000, 0, 1000)] },
    { cliente_id: '2', cliente_nome: 'Beta', mensalidade: 2800.5, total_aberto: 0, meses: [...MESES.slice(0, 5).map((m) => casa(m, 'sem')), casa(DEZ, 'pago', 2800.5, 3000)] },
    { cliente_id: '5', cliente_nome: 'Delta', mensalidade: 1500, total_aberto: 3000, meses: [...MESES.slice(0, 3).map((m) => casa(m, 'sem')), casa('2026-10', 'aberto', 1500, 0, 1500), casa('2026-11', 'aberto', 1500, 0, 1500), casa(DEZ, 'a_receber', 1500, 0, 0, 1500)] },
    { cliente_id: '9', cliente_nome: 'Futuro', mensalidade: 900, total_aberto: 0, meses: MESES.map((m) => casa(m, 'sem')) }] } };
const L = (id) => C.linhas(D).find((l) => l.cliente_id === id);

test('finanças clientes: as linhas, como pagou, os números e as fichas', () => {
  assert.deepEqual(C.linhas(D).map((l) => [l.cliente_id, l.mensalidade]), [['1', 2000], ['2', 2800.5], ['5', 1500], ['3', null]]);
  assert.deepEqual([C.naGrade(D, DEZ), C.naGrade(D, '2026-01'), C.doMes(L('1'), '2026-01').situacao, [...C.margens(D)], C.atraso(D, L('5')), C.atraso(D, L('1'))], [true, false, 'sem', [['1', 32], ['2', 100]], 51, 0]);
  const c = (m) => { const x = C.como(m); return [x.tom, x.texto, x.barra]; };
  assert.deepEqual([c(casa(DEZ, 'pago', 2000, 2000)), c(casa(DEZ, 'pago', 2000, 2400)), c(casa(DEZ, 'parcial', 2000, 1000)), c(casa(DEZ, 'parcial', 2000, 400)), c(casa(DEZ, 'parcial', 2000, 1992)), c(casa(DEZ, 'parcial', 2000, 5)), c(casa(DEZ, 'a_receber', 2000)), c(casa(DEZ, 'aberto', 2000)), c(casa(DEZ, 'fora', 2000)), c(casa(DEZ, 'sem', 0, 300)), c(casa(DEZ, 'sem'))],
    [['pronto', 'integral', 100], ['pronto', 'pagou a mais (120%)', 100], ['alerta', 'metade (50%)', 50], ['alerta', 'parte (20%)', 20], ['alerta', 'parte (99%)', 99], ['alerta', 'parte (1%)', 2], ['', 'a receber', 0], ['perigo', 'não pagou', 0], ['', '—', 0], ['pronto', 'sem contrato', 100], ['', '—', 0]]);
  const N = C.numeros(D, DEZ); assert.deepEqual([N.fora, N.itens.map((n) => [n.rotulo, lim(n.valor), n.sub, n.tom, n.ficha])], [false, [['Contratado em dezembro', 'R$ 6,3 mil', '3 contratos ativos', '', ''], ['Recebido', 'R$ 4 mil', '63% do contratado', '', ''], ['Falta receber', 'R$ 2,5 mil', '2 clientes', 'perigo', 'falta'], ['Sem contrato', '1', 'toque para cadastrar', 'alerta', 'sem']]]);
  assert.deepEqual([C.numeros(D, '2026-01').fora, C.numeros(D, '2026-01').itens.length, C.frase(D, DEZ)], [true, 1, 'cada cliente em dezembro de 2026 · 4 clientes']);
  assert.deepEqual(C.fichas(D, DEZ).map((f) => [f.nome, f.n]), [['Todos', 4], ['Em aberto', 1], ['Falta no mês', 2], ['Mais de 30 dias', 1], ['Margem abaixo de 20%', 0], ['Sem contrato', 1]]);
  assert.deepEqual([C.filtrar(D, DEZ, 'todos', '').map((l) => l.cliente_nome), C.filtrar(D, DEZ, 'falta', '').map((l) => l.cliente_id), C.filtrar(D, DEZ, 'todos', 'otica').map((l) => l.cliente_id), C.filtrar(D, DEZ, 'xx', 'zz').length, C.fichaValida('xx')], [['Delta', 'Alfa', 'Beta', 'Ótica Gama'], ['5', '1'], ['3'], 0, 'todos']);
});

test('finanças clientes: a grade, a carteira e a ficha', () => {
  assert.deepEqual([C.cabecalho(D, DEZ), C.cabecalho(D, '2026-08').meses.map((m) => m.rotulo), C.cabecalho(D, '2026-01').meses], [{ pagou: 'Pagou em dez', meses: [{ mes: '2026-09', rotulo: 'set' }, { mes: '2026-10', rotulo: 'out' }, { mes: '2026-11', rotulo: 'nov' }, { mes: DEZ, rotulo: 'dez' }] }, ['jul', 'ago'], []]);
  const mg = C.margens(D), g = (id) => { const x = C.daGrade(D, L(id), DEZ, mg); return [x.nome, lim(x.contrato), lim(x.pagou), x.como.texto, x.casas.map((c) => c.simbolo).join(''), x.margem, x.margemBaixa]; };
  assert.deepEqual([g('1'), g('2'), g('5'), g('3')], [['Alfa', 'R$ 2.000,00', 'R$ 1.000,00', 'metade (50%)', '·✓✓…', '32%', false], ['Beta', 'R$ 2.800,50', 'R$ 3.000,00', 'pagou a mais (107%)', '———✓', '100%', false], ['Delta', 'R$ 1.500,00', '—', 'a receber', '—!!…', '—', false], ['Ótica Gama', '', '—', '—', '————', '—', false]]);
  assert.deepEqual(C.daGrade(D, L('1'), DEZ, mg).casas.map((x) => lim(x.dica)), ['setembro de 2026: sem cobrança', 'outubro de 2026: pago, previsto R$ 2.000,00, recebido R$ 2.000,00', 'novembro de 2026: pago, previsto R$ 2.000,00, recebido R$ 2.400,00', 'dezembro de 2026: a receber, previsto R$ 2.000,00, recebido R$ 1.000,00']);
  assert.deepEqual([C.vazioDaGrade(D, true), C.vazioDaGrade(D, false), C.vazioDaGrade({}, false)], ['Ninguém com esse filtro.', 'Nenhuma entrada ligada a cliente ainda.', 'Sem extrato, não dá para saber quem pagou.']);
  const K = C.carteira(D); assert.deepEqual([K.minis.map((m) => [m.rotulo, lim(m.valor), m.tom]), lim(K.texto), K.maior], [[['Em aberto', 'R$ 3 mil', 'perigo'], ['Clientes', '4', ''], ['Sem contrato', '1', '']], 'O maior em aberto é Delta, com R$ 3.000,00.', { id: '5', nome: 'Delta' }]); assert.equal(C.carteira({ ...D, por_cliente: { meses: MESES, linhas: [D.por_cliente.linhas[0]] } }).texto, 'Todos em dia.');
  const F = C.ficha(D, '1', DEZ);
  assert.deepEqual([F.nome, lim(F.sub), F.pagou.titulo, F.pagou.itens.map((i) => [i.texto, lim(i.valor)]), lim(F.pagou.total), F.pagou.falta && [F.pagou.falta.rotulo, lim(F.pagou.falta.valor), F.pagou.falta.tom]], ['Alfa', 'Contrato mensal R$ 2.000,00', 'Pagou em dezembro', [['03/12 · Pix Recebido Alfa', 'R$ 1.000,00'], ['09/12 · Pix a4 · ainda não caiu', 'R$ 500,00']], 'Recebido de R$ 2.000,00: R$ 1.000,00', ['A receber', 'R$ 1.000,00', '']]);
  assert.deepEqual([F.minis.map((m) => [m.rotulo, lim(m.valor)]), F.pontos.map((p) => [p.rotulo, p.dia, p.aberto]), F.lancamentos.map((x) => [x.texto, x.pilula]).slice(0, 3)], [[['Em aberto', 'R$ 0'], ['Atraso', 'em dia'], ['Margem real', '32%']], [['jul', null, false], ['ago', null, false], ['set', null, false], ['out', 8, false], ['nov', 12, false], ['dez', 3, false]], [['09/12 · Pix a4 (ref. dez/26)', 'Em aberto'], ['05/12 · Pix a5 (ref. nov/26)', ''], ['03/12 · Pix Recebido Alfa (ref. dez/26)', '']]]);
  const FD = C.ficha(D, '5', DEZ); assert.deepEqual([FD.minis[1].valor, FD.minis[1].tom, FD.pontos.slice(3).map((p) => p.aberto), FD.pagou.itens, FD.lancamentos, C.ficha(D, '3', DEZ).sub, C.ficha(D, '3', DEZ).temContrato, C.ficha(D, 'zz', DEZ)], ['51 dias', 'perigo', [true, true, false], [], [], 'Sem mensalidade cadastrada', false, null]);
  assert.equal(C.ficha(D, '1', '2026-11').pagou.itens.length, 2);
});

test('finanças clientes: o contrato', () => {
  assert.deepEqual(C.contratoInicial(D, '1'), { valor_mensal: '2000', inicio: '2026-01-01', dia_vencimento: '10', fim: '', sem_fim: true, reajuste_em: '', reajuste_pct: '', status: 'ativo', renovacao: '', observacao: 'Redes' });
  const b = C.contratoInicial(D, '2'); assert.deepEqual([b.valor_mensal, b.fim, b.sem_fim, b.reajuste_pct, C.contratoInicial(D, '3').valor_mensal], ['2800,5', '2027-06-30', false, '5,5', '']);
  const ok = C.contratoInicial(D, '1'), r = (o) => C.recusaDoContrato({ ...ok, ...o });
  assert.deepEqual([r({ valor_mensal: '' }), r({ valor_mensal: 'abc' }), r({ valor_mensal: '0' }), r({ dia_vencimento: '40' }), r({ sem_fim: false, fim: '2025-12-01' }), r({ sem_fim: true, fim: '2025-12-01' }), r({ renovacao: '2025-01-01' }), r({ reajuste_pct: '400' }), r({ reajuste_pct: '5' }), r({ reajuste_pct: '5,5', reajuste_em: '2027-01-01' }), r({ valor_mensal: '1.800' })],
    ['Informe o valor por mês do contrato.', 'Informe o valor por mês do contrato.', 'Informe o valor por mês do contrato.', 'O vencimento é um dia de 1 a 31.', 'O fim não pode ser antes do início.', '', 'A renovação não pode ser antes do início.', 'Reajuste em % entre -100 e 300.', 'Diga a partir de quando vale o reajuste.', '', '']);
  assert.deepEqual(C.corpoDoContrato('1', { ...ok, valor_mensal: '1.800', sem_fim: true, fim: '2027-01-01', reajuste_pct: '5,5', reajuste_em: '2027-01-01', observacao: ' x ' }), { acao: 'contrato_salvar', cliente_id: '1', valor_mensal: 1800, dia_vencimento: '10', inicio: '2026-01-01', fim: '', sem_fim: true, reajuste_em: '2027-01-01', reajuste_pct: 5.5, status: 'ativo', renovacao: '', observacao: 'x' });
  assert.deepEqual([C.corpoDoContrato('2', b).fim, C.corpoDoContrato('2', b).sem_fim, C.corpoDoContrato('1', ok).reajuste_pct], ['2027-06-30', false, '']);
});
