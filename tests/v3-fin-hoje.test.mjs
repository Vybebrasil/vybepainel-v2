// Finanças › Hoje no v3 (v3/src/regras/finHoje.ts sobre as contas oficiais de shared/).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../v3/src/regras/finHoje.ts';
import { X } from '../v3/src/regras/financeiroOficial.ts';

const lim = (t) => String(t).replace(/\s/g, ' ');
const t = (id, data, valor, cat, saldo, o = {}) => ({ id, banco: { data, ordem: 1, historico: `PIX ${id}`, documento: '', valor, saldo, contraparte: o.cp || '' }, sugestao: {},
  real: { categoria: cat, quem: '', descricao: o.desc || '', cliente_id: o.cli || null, cliente_nome: o.cli ? 'Alfa' : '', partes: [], status: 'pago', conferido: o.conf ?? true } });
const L = [t('o1', '2026-10-05', 4000, 'receita_cliente', 4000, { cli: '1' }), t('o2', '2026-10-10', -1000, 'estrutura', 3000), t('n1', '2026-11-05', 4000, 'receita_cliente', 7000, { cli: '1' }), t('n2', '2026-11-10', -1500, 'estrutura', 5500, { desc: 'Aluguel' }),
  t('n3', '2026-11-20', -500, 'ferramentas', 5000), t('d1', '2026-12-02', 4000, 'receita_cliente', 9000, { cli: '1' }), t('d2', '2026-12-03', -1200, 'ferramentas', 7800, { conf: false, cp: 'ADOBE' }), t('d3', '2026-12-04', -300, 'juros_banco', 7500), t('d4', '2026-12-05', 900, 'receita_boleto', 8400, { conf: false })];
const MESES = ['2026-10', '2026-11', '2026-12'];
const D = { hoje: '2026-12-10', meses: MESES, categorias: X.CATEGORIAS, transacoes: L, serie: MESES.map((m) => { const r = X.resumo(L, { mes: m }); return { mes: m, entradas: r.entradas, saidas: r.saidas, cartao: r.cartao_e_transferencias }; }),
  clientes: [{ id: '1', nome: 'Alfa', ativo: true, mensalidade: 4000, dia_vencimento: 5 }, { id: '2', nome: 'Beta', ativo: true, mensalidade: 2000, dia_vencimento: 15 }, { id: '3', nome: 'Gama', ativo: true, mensalidade: 0 }],
  por_cliente: { meses: MESES, linhas: [{ cliente_id: '2', cliente_nome: 'Beta', mensalidade: 2000, meses: [{ mes: '2026-12', previsto: 2000, recebido: 0, em_aberto: 0, a_receber: 2000, situacao: 'a_receber' }], total_aberto: 500 }] },
  fixos: [], cartao: { itens: [{ categoria: 'a_classificar' }], pagamentos_sem_fatura: [] }, salarios: {}, contas_pessoas: [{ nome: 'Bia', pessoa_id: '9', vale: 300, meses: [{ mes: '2026-12', combinado: 3000, pago: 1000, a_pagar: 2000, falta_pagar: 2000, aberto: true }], itens: [] }],
  vorcaro: { propostas: [{ estado: 'pendente' }, { estado: 'lancada' }] }, analise: { extrato_parado: { ultimo: '2026-12-05', dias: 5, parado: false }, achados: [{ g: 2, id: 'mrr', rot: 'MRR caindo', det: 'de R$ 9.000,00 para R$ 8.000,00', impacto: 1000, texto: 'O recorrente caiu.', aba: 'fin_analise', sub: 'recorrente' }] } };
const h = H.hojeDoMes(D, '2026-12');

test('finanças hoje: formatos, o mês do topo, a faixa do Vorcaro e o extrato parado', () => {
  assert.deepEqual([H.rs(1234.5), H.rs(-300), H.mil(12340), H.mil(850.4), H.mil(-2500), H.dataCurta('2026-11-13'), H.diaLongo('2026-11-13', true), H.nomeMes('2026-11'), H.mes3('2026-11')].map(lim), ['R$ 1.234,50', '-R$ 300,00', 'R$ 12,3 mil', 'R$ 850', '-R$ 2,5 mil', '13/11', '13 de novembro · sexta', 'novembro de 2026', 'nov']);
  assert.deepEqual([H.mesesDoTopo(D), H.mesInicial(D), H.mesInicial({ ...D, meses: [...MESES, '2027-02'] }), H.vizinhos(D, '2026-11'), H.vizinhos(D, '2026-12'), H.mesesDoTopo({ hoje: '2026-12-10' })], [MESES, '2026-12', '2026-12', { antes: '2026-10', depois: '2026-12' }, { antes: '2026-11', depois: '' }, ['2026-12']]);
  assert.deepEqual(H.faixa(D), { caso: 'conferir', texto: '2 lançamentos para conferir (2 com sugestão pronta) · 1 chegou pelo grupo Vybe Financeiro', botao: 'Conferir', aba: 'fin_movimento', chip: 'conferir' });
  const conferido = { ...D, transacoes: L.map((x) => ({ ...x, real: { ...x.real, conferido: true } })), vorcaro: { propostas: [] } };
  assert.deepEqual([H.faixa(conferido), H.faixa({ ...conferido, analise: {} }).caso, H.faixa({ hoje: D.hoje }).caso, H.faixa({ hoje: D.hoje }).botao], [{ caso: 'achado', texto: 'O recorrente caiu.', botao: 'Ver', aba: 'fin_analise', sub: 'recorrente' }, 'nada', 'vazio', 'Importar extrato']);
  assert.equal(H.parado(D), null); const P = H.parado({ ...D, analise: { extrato_parado: { ultimo: '2026-11-30', dias: 10, parado: true } } });
  assert.deepEqual([P.titulo, P.texto, P.apartir, H.passosDoExtrato(P.apartir)[1]], ['Extrato parado há 10 dias', 'último dia do banco 30/11: saldo e previsto são estimativa', '01/12', 'Abra Conta corrente › Extrato e escolha o período a partir de 01/12 até hoje.']);
});

test('finanças hoje: as duas colunas, a conta e os próximos dias', () => {
  assert.deepEqual([h.entradas.ja, h.entradas.n, h.entradas.vai, h.saidas.ja, h.saidas.n, h.saidas.vai, h.conta.saldo, h.conta.fecha, h.conta.resultado, h.atrasados.n], [4900, 2, 2000, 1500, 2, 2000, 8400, 8400, 3400, 1]);
  const E = H.coluna(h, 'entra', false), S = H.coluna(h, 'sai', false);
  assert.deepEqual([E.titulo, E.ja, E.vai].map((x) => JSON.parse(lim(JSON.stringify(x)))), ['Entradas', { rotulo: 'Já entrou', valor: 'R$ 4,9 mil', sub: '2 lançamentos' }, { rotulo: 'Vai entrar', valor: 'R$ 2 mil', sub: 'até 31/12 · 1 cliente' }]);
  assert.deepEqual(E.grupos.map((g) => [g.nome, lim(g.texto), g.barra, g.destino]), [['Alfa', 'R$ 4 mil', 100, { aba: 'fin_clientes', cliente: '1' }], ['Cliente sem identificar', 'R$ 900', 23, { aba: 'fin_movimento', chip: 'conferir' }]]);
  assert.equal(lim(E.nota.texto), 'Só 2 de 3 clientes ativos têm contrato ou valor cadastrado: o "vai entrar" está subestimado.'); assert.equal(E.nota.tipo, 'aviso');
  assert.deepEqual(E.itens.map((i) => [i.nome, i.data, i.atrasado, i.det, lim(i.valor), i.destino]), [['Beta', '15/12', false, 'mensalidade', 'R$ 2.000,00', { aba: 'fin_clientes', cliente: '2' }]]);
  assert.deepEqual([S.ja.rotulo, lim(S.ja.valor), S.vai.rotulo, S.vai.sub, S.nota, S.grupos.map((g) => [g.nome, g.destino.grupo])], ['Já pagou', 'R$ 1,5 mil', 'Vai pagar', 'até 31/12 · 1 conta · 1 atrasado', null, [['Estrutura', 'Estrutura'], ['Banco', 'Banco']]]);
  assert.deepEqual(S.itens.map((i) => [i.nome, i.data, i.atrasado, lim(i.det), i.destino]), [['Bia', '05/12', true, 'recebeu R$ 1.000,00 de R$ 3.000,00', { aba: 'fin_pessoas', pessoa: '9' }]]);
  const nov = H.hojeDoMes(D, '2026-11'), EN = H.coluna(nov, 'entra', false);
  assert.deepEqual([EN.vai.rotulo, EN.vai.sub, EN.vazioParaQuando, H.coluna(nov, 'sai', false).vai.rotulo, H.coluna(h, 'sai', false).vazioParaQuando, EN.vazioDeQue.length > 0], ['Não entrou', 'nada previsto', 'Nada em aberto.', 'Ficou sem pagar', 'Nada de salário, assinatura ou conta fixa faltando.', true]);
  const C = H.conta(h); assert.deepEqual([C.titulo, C.termos.map((x) => [x.op, x.rotulo, lim(x.valor), x.linha, x.perigo])], ['Como dezembro fecha', [['', 'Saldo hoje', 'R$ 8.400,00', 'extrato até 05/12', undefined], ['+', 'Vai entrar', 'R$ 2.000,00', undefined, undefined], ['−', 'Vai pagar', 'R$ 2.000,00', undefined, undefined], ['=', 'Fecha o mês com', 'R$ 8.400,00', 'não fica negativo no mês', false]]]);
  const CN = H.conta(nov); assert.deepEqual([CN.titulo, CN.termos.map((x) => [x.rotulo, lim(x.valor)]), lim(CN.termos[2].linha)], ['Resultado de novembro', [['Entrou', 'R$ 4.000,00'], ['Saiu', 'R$ 2.000,00'], ['Resultado do mês', 'R$ 2.000,00']], 'saldo no fim: R$ 5.000,00']);
  const P7 = H.proximosDias(h, 7, ''), P15 = H.proximosDias(h, 15, '');
  assert.deepEqual([P7.titulo, P7.atrasados, P7.dias.length, P7.dias[0].topo, P7.dias[5].entra, P7.dias[5].escolhido, P7.dias[0].vazio, lim(P7.dias[5].dica), P7.doDia.rotulo, P7.doDia.itens[0].nome, P15.dias.length], ['Próximos 7 dias', '1 atrasado', 7, 'hoje', '+2 mil', true, true, '15 de dezembro · terça: entra R$ 2.000,00', '15 de dezembro · terça', 'Beta', 15]);
  assert.equal(H.proximosDias({ ...h, dias: h.dias.map((x) => ({ ...x, itens: [], entra: 0 })) }, 7, '').vazio, 'Nada previsto para entrar ou sair nos próximos 7 dias.');
});

test('finanças hoje: o período, entrou × saiu, para onde foi o dinheiro e o gasto dia a dia', () => {
  const m = (k, de = '', ate = '') => H.mesesDoPeriodo(D, '2026-12', { k, de, ate });
  assert.deepEqual([m('3'), m('6').length, m('ano').length, m('tudo'), m('custom', '2026-11', '2026-10'), m('custom').length], [MESES, 6, 12, MESES, ['2026-10', '2026-11'], 6]);
  assert.deepEqual([H.rotuloDoPeriodo(MESES), H.rotuloDoPeriodo(['2026-12']), H.rotuloDoPeriodo(['2025-11', '2026-04']), H.mesesParaEscolher('2026-12-10')[0], H.mesesParaEscolher('2026-12-10').length, H.escolherInicial('2026-12')], ['outubro a dezembro de 2026', 'dezembro de 2026', 'novembro de 2025 a abril de 2026', '2027-03', 22, { k: 'custom', de: '2026-07', ate: '2026-12' }]);
  const ES = H.entrouSaiu(D, MESES); assert.deepEqual([ES.totais.map((x) => [x.rotulo, lim(x.valor), x.tom]), ES.pontos.map((p) => [p.rotulo, p.entrou, p.saiu]), ES.vazio], [[['Entrou', 'R$ 12,9 mil', ''], ['Saiu', 'R$ 4,5 mil', ''], ['Resultado', 'R$ 8,4 mil', 'pronto'], ['Saída média/mês', 'R$ 1,5 mil', '']], [['out', 4000, 1000], ['nov', 4000, 2000], ['dez', 4900, 1500]], false]);
  assert.deepEqual([H.entrouSaiu(D, ['2026-08', '2026-09']).vazio, H.entrouSaiu(D, ['2025-12', '2026-10']).pontos.map((p) => p.rotulo)], [true, ['dez/25', 'out/26']]);
  const R = H.paraOndeFoi(D, MESES); assert.deepEqual([R.fatias.map((f) => [f.nome, lim(f.texto), f.pct]), lim(R.total), R.centro, H.paraOndeFoi(D, ['2026-12']).centro, H.paraOndeFoi(D, ['2026-08']).fatias.length], [[['Estrutura', 'R$ 4,2 mil', 93], ['Banco', 'R$ 300', 7]], 'R$ 4,5 mil', 'saiu no período', 'saiu no mês', 0]);
  const V = H.deOndeVem(D, MESES, 'Estrutura', []); assert.deepEqual([V.titulo, lim(V.sub), V.periodo, V.categorias.map((c) => [c.nome, c.sub, lim(c.valor), c.pct]), V.linhas.map((x) => [x.nome, x.sub, lim(x.valor)]), V.grupo],
    ['Estrutura', 'R$ 4.200,00 em 4 lançamentos', 'outubro a dezembro de 2026', [['Aluguel, internet, telefone, energia', '2 lançamentos', 'R$ 2.500,00', '60%'], ['Ferramentas e assinaturas', '2 lançamentos', 'R$ 1.700,00', '40%']],
      [['10/11 · Aluguel', 'Aluguel, internet, telefone, energia', 'R$ 1.500,00'], ['03/12 · ADOBE', 'Ferramentas e assinaturas · sem conferir', 'R$ 1.200,00'], ['10/10 · PIX o2', 'Aluguel, internet, telefone, energia', 'R$ 1.000,00'], ['20/11 · PIX n3', 'Ferramentas e assinaturas', 'R$ 500,00']], 'Estrutura']);
  const resto = H.deOndeVem(D, MESES, H.RESTO, ['Banco']); assert.deepEqual([resto.titulo, lim(resto.sub), resto.grupo, resto.categorias[0].sub], ['Demais grupos', 'R$ 300,00 em 1 lançamento · junta Banco', '', '1 lançamento · Banco']);
  const G = H.gastoDiaADia(D, '2026-12'); assert.deepEqual([G.titulo, lim(G.frase), G.atual.length, G.atual[9], G.anterior.length, G.hoje], ['Gasto dia a dia: dezembro × novembro', 'Até o dia 10: R$ 1.500,00, igual a novembro no mesmo dia (R$ 1.500,00).', 10, 1500, 30, 10]);
  assert.equal(lim(H.gastoDiaADia(D, '2026-11').frase), 'Até o dia 30: R$ 2.000,00, 100% a mais que outubro no mesmo dia (R$ 1.000,00).'); assert.equal(lim(H.gastoDiaADia(D, '2026-10').frase), 'Até o dia 31: R$ 1.000,00.');
});

test('finanças hoje: os pontos de atenção, com o valor vindo do dado', () => {
  const P = H.pontos(D);
  assert.deepEqual(P.map((p) => [p.rot, p.det, lim(p.valor), p.destino.aba]).filter((p) => !p[0].endsWith('subiu')), [['MRR caindo', 'de R$ 9.000,00 para R$ 8.000,00', 'R$ 1 mil', 'fin_analise'], ['Juros do limite', 'em dezembro', 'R$ 300', 'fin_movimento'], ['Boletos para dividir', '1 boleto', 'R$ 900', 'fin_movimento'], ['Mensalidade em aberto', '1 cliente', 'R$ 500', 'fin_clientes'], ['Cartão sem categoria', '1 item', '', 'fin_movimento'], ['Vale acumulado', '1 pessoa', 'R$ 300', 'fin_pessoas']]);
  assert.deepEqual([P.length, P.at(-1).roxo, P.find((p) => p.rot === 'MRR caindo').destino.sub, P.find((p) => p.rot === 'Juros do limite').destino.cat], [6, true, 'recorrente', 'juros_banco']);
  const semVale = H.pontos({ ...D, contas_pessoas: [] }); assert.equal(semVale.some((p) => p.rot.endsWith('subiu')), true); assert.equal(semVale.find((p) => p.rot.endsWith('subiu')).destino.mes, '2026-11');
  assert.deepEqual([H.pontos({ hoje: D.hoje }), H.pontos({ ...D, projecao: { base: { saldo_hoje: -1500 } } })[0].rot], [[], 'Conta no negativo']);
});
