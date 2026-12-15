// Gestão › Diário no v3 (v3/src/regras/diario.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../v3/src/regras/diario.ts';

const HOJE = '2026-12-10', ONTEM = '2026-12-09';
const it = (id, status, veic, o = {}) => ({ id: `b${id}`, atividade_id: `vybe:${id}`, nome: `Peça ${id}`, cliente: o.cli || 'Alfa', clientes: [o.cli || 'Alfa'], formato: 'Card', status, responsavel_ids: o.quem || ['10'], prazo_iso: o.prazo || '', veiculacao_iso: veic });
const reg = (id, dia, origem, itens, hora = '13:05') => ({ id, data_referencia: dia, origem, criado_em: `${dia}T${hora}:00.000Z`, atualizado_em: `${dia}T${hora}:00.000Z`, payload: { conteudos: { total: itens.length, ativos: itens.filter((i) => i.status !== 'Finalizado').length, sem_data: 0, prazo_passado: 2 }, itens } });
const ANTES = [it(1, 'Em Andamento', '2026-12-08'), it(2, 'Pode Fazer', '2026-12-10'), it(3, 'Para aprovação', '2026-12-11', { cli: 'Beta' }), it(4, 'Finalizado', '2026-12-07'), it(5, 'Segurar Post', '2026-12-01'), it(6, 'Pode Fazer', '2026-12-09', { prazo: '2026-12-12' })];
const DEPOIS = [it(1, 'Finalizado', '2026-12-08'), it(2, 'Pode Fazer', '2026-12-10'), it(3, 'Alteração', '2026-12-11', { cli: 'Beta' }), it(4, 'Finalizado', '2026-12-07'), it(5, 'Segurar Post', '2026-12-01'), it(6, 'Pode Fazer', '2026-12-09', { prazo: '2026-12-12' }), it(7, 'Finalizado', '2026-12-10')];
const R1 = reg(1, '2026-12-08', 'cron_integridade', ANTES, '10:00'), R2 = reg(2, ONTEM, 'manual_painel', DEPOIS, '21:30'), N1 = D.numerosDe(ANTES, '2026-12-08', 'veiculacao'), N2 = D.numerosDe(DEPOIS, ONTEM, 'veiculacao');
const AGORA = [{ id: 'vybe:1', nome: 'Peça 1', cliente: 'Alfa', status: 'Finalizado', responsaveis: ['Bia'], responsavel_ids: ['10'], veiculacao_iso: '2026-12-08' }, { id: 'vybe:2', nome: 'Peça 2', cliente: 'Alfa', status: 'Em Andamento', responsaveis: ['Bia'], responsavel_ids: ['10'], veiculacao_iso: HOJE },
  { id: 'vybe:6', nome: 'Peça 6', cliente: 'Alfa', status: 'Pode Fazer', responsaveis: ['Caio'], responsavel_ids: ['11'], veiculacao_iso: ONTEM, prazo_iso: '2026-12-12' }, { id: 'vybe:7', nome: 'Peça 7', cliente: 'Alfa', status: 'Finalizado', responsaveis: [], veiculacao_iso: HOJE }];

test('diário: os números de um registro, a mudança e a foto de agora', () => {
  assert.deepEqual([N1.doDia, N1.semana, N1.prontasDaSemana, N1.atrasadas, N1.alteracao, [...N1.finalizadas], [...N1.etapas]], [1, 5, 1, [], [], ['vybe:4'], [['Em Andamento', 1], ['Pode Fazer', 2], ['Para aprovação', 1], ['Segurar Post', 1]]]);
  assert.deepEqual([N2.atrasadas, N2.alteracao, N2.prontasDaSemana, D.numerosDe(DEPOIS, ONTEM, 'prazo').doDia, D.mudanca(N1, N2)], [[], ['vybe:3'], 3, 0, { prontas: ['vybe:1'], passaram: [], voltaram: ['vybe:3'] }]);
  const N3 = D.numerosDe(DEPOIS, HOJE, 'veiculacao'); assert.deepEqual([N3.atrasadas, D.mudanca(N2, N3).passaram, D.horaDe(R2), D.diaDe(R2), D.horaDe(R1), D.origemDe(R1), D.origemDe({ origem: 'manual_admin' }), D.origemDe({})], [['vybe:6'], ['vybe:6'], '18:30', ONTEM, '07:00', 'Automático (conferência da manhã)', 'Pela administração', 'Automático']);
  const F = D.foto(AGORA, HOJE, 'veiculacao', { r: R2, n: N2 }), Fs = D.foto(AGORA, HOJE, 'prazo', null), Fh = D.foto(AGORA, HOJE, 'veiculacao', { r: reg(9, HOJE, 'cron', DEPOIS), n: N2 });
  assert.deepEqual([F.titulo, F.numeros.map((n) => [n.rotulo, n.valor, n.sub, n.tom]), Fs.numeros.map((n) => [n.rotulo, n.sub]), Fh.numeros[2].sub],
    ['A foto de agora · quinta, 10 de dezembro', [['publicam hoje', '2', '', ''], ['prontas até agora', '1', 'na semana: 3 de 6 ontem', ''], ['atrasadas', '1', 'eram 0 ontem', 'perigo'], ['em alteração', '0', 'era 1 ontem', '']], [['vencem hoje', ''], ['prontas até agora', 'na semana: 2 de 4'], ['atrasadas', ''], ['em alteração', '']], 'eram 0 às 10:05']);
  assert.deepEqual([D.perguntaDeRegistrar([R2, R1], HOJE), D.perguntaDeRegistrar([reg(9, HOJE, 'resumo_manha', []), R2], HOJE).texto, D.perguntaDeApagar(R1).texto], [null, 'Já existe um registro de hoje (10:05, resumo da manhã). Fica um por dia: registrar de novo troca aquele por este.', 'O registro de 08/12 (automático (conferência da manhã)) some do diário. Não dá para desfazer.']);
});

test('diário: a linha do registro e a coluna de consulta', () => {
  const L = D.linha(R2, N2, N1, 'veiculacao', HOJE, false), L1 = D.linha(R1, N1, null, 'veiculacao', HOJE, true), Ls = D.linha(R2, null, null, 'veiculacao', HOJE, false);
  assert.deepEqual([L.rotuloDoDia, L.hora, L.origem, L.automatico, L.contagens, L.selo, L.tomDoSelo, L.mudou, L.semMudanca, L.retrato], ['Ontem · quarta, 09/12', '18:30', 'Pelo painel', false, ['3 Finalizado', '0 atrasadas', '1 em alteração'], '+1 Finalizado', 'pronto',
    [{ n: 1, texto: '1 foi para Finalizado', quem: 'Alfa', tom: 'pronto' }, { n: 1, texto: 'voltou para Alteração', quem: 'Beta', tom: 'alerta' }], '', '4 conteúdos ativos, 0 sem data, 2 com o prazo já passado (de qualquer status)']);
  assert.deepEqual([L1.rotuloDoDia, L1.automatico, L1.selo, L1.mudou, L1.semMudanca, Ls.contagens, Ls.mudou, D.linha(R2, N2, N2, 'prazo', HOJE, false).semMudanca, D.linha(R2, N2, N2, 'prazo', HOJE, false).selo, D.linha(R2, N2, null, 'prazo', HOJE, false).semMudanca],
    ['Terça, 08/12', true, '', [], 'Primeiro registro guardado.', ['4 conteúdos ativos'], null, 'Nada mudou desde o registro anterior.', 'igual', 'Sem o registro anterior para comparar.']);
  assert.deepEqual([D.cabecalho([R2, R1], HOJE, 30), D.cabecalho(Array(30).fill(R2), HOJE, 30), D.cabecalho([], HOJE, 30), D.rotuloDoDia(HOJE, HOJE)], ['último ontem 18:30 · 2 registros', 'último ontem 18:30 · os 30 mais recentes', '', 'Hoje · quinta, 10/12']);
  const h = (...a) => { const x = D.heitor(...a); return [x.rotulo, x.frase, x.apoio, x.botao, x.acao, x.ids]; }, N3 = D.numerosDe(DEPOIS, HOJE, 'veiculacao'), R3 = reg(3, HOJE, 'manual_painel', DEPOIS);
  assert.deepEqual([h([], null, null, null, null, 'veiculacao', HOJE, true, false), h([], null, null, null, null, 'veiculacao', HOJE, false, false).slice(2, 4), h([R2, R1], R2, N2, R1, N1, 'veiculacao', HOJE, true, false), h([R3, R2], R3, N3, R2, N2, 'prazo', HOJE, true, false), h([R1], R1, N1, null, null, 'veiculacao', HOJE, true, false), h([R2, R1], R2, null, R1, null, 'veiculacao', HOJE, true, true).slice(1, 5), h([R2, R1], R2, N2, R1, null, 'veiculacao', HOJE, true, false)[1]],
    [['diário vazio', 'Nenhum dia foi registrado ainda', 'O registro guarda a foto do dia da produção.', 'Registrar agora', 'registrar', []], ['Quem registra são os donos; o registro guarda a foto do dia da produção.', ''], ['08/12 → ontem', '1 foi finalizada; nenhuma passou da data de veiculação', '3 de 6 da semana em Finalizado.', 'Ver as peças', 'pecas', []],
      ['ontem → hoje', 'Nenhuma foi finalizada; 1 passou do prazo', '3 de 6 da semana em Finalizado.', 'Ver a que passou', 'pecas', ['vybe:6']], ['08/12 07:00', 'Primeiro registro: 1 finalizada na semana', '1 de 5 da semana em Finalizado.', 'Ver as peças', 'pecas', []], ['Não deu para abrir as peças deste registro', '', 'Tentar de novo', 'tentar'], '3 finalizadas na semana; sem as peças do registro anterior']);
  const M = D.oQueMudou(N2, N1, ['Pode Fazer', 'Em Andamento', 'Finalizado'], false);
  assert.deepEqual([M.linhas.map((l) => [l.status, l.qtd, l.difTexto, l.tom]), M.mais, D.oQueMudou(N2, null, [], false), D.finalizadoNaSemana([{ r: R2, n: N2 }]), D.finalizadoNaSemana([{ r: R2, n: N2 }, { r: R1, n: N1 }])],
    [[['Pode Fazer', 2, '0', ''], ['Em Andamento', 0, '−1', ''], ['Alteração', 1, '+1', ''], ['Segurar Post', 1, '0', ''], ['Para aprovação', 0, '−1', ''], ['Finalizado', 3, '+2', 'pronto']], '', null, null, { rotulos: ['ter 08/12', 'qua 09/12'], series: [{ nome: 'Com data na semana', valores: [5, 6], cor: 'resto', tracejada: true }, { nome: 'Finalizado na semana', valores: [1, 3], cor: '2' }] }]);
});

test('diário: ver as peças e exportar', () => {
  const P = D.pecasDoRegistro(R2, AGORA, [{ id: '10', nome: 'Bia' }, { id: '11', nome: 'Caio' }], 'veiculacao', [], ''), p = (k) => P.grupos[0].itens.find((x) => x.chave === k);
  assert.deepEqual([P.titulo, P.pessoas, P.total, P.grupos.map((g) => [g.nome, g.itens.length]), [p('vybe:2').statusAgora, p('vybe:2').id, p('vybe:1').statusAgora, p('vybe:3').sumiu, p('vybe:6').responsavelAgora, p('vybe:7').responsavelAgora], P.grupos[0].itens[0].dataTexto, p('vybe:3').nome], ['09/12 às 18:30 · 7 peças', ['Bia'], 7, [['Bia', 7]], ['Em Andamento', 'vybe:2', '', true, 'Caio', 'sem responsável'], '01/12', 'Beta — Peça 3']);
  const S = D.pecasDoRegistro(R2, AGORA, [], 'veiculacao', ['vybe:6'], ''), X = D.exportar(R2, S);
  assert.deepEqual([S.titulo, S.grupos.map((g) => [g.nome, g.itens.length]), D.pecasDoRegistro(R2, AGORA, [{ id: '10', nome: 'Bia' }], 'veiculacao', [], 'Ninguém').grupos, X.nome, X.texto.split('\n').slice(0, 4), /undefined/.test(X.texto), D.itensDeAgora(AGORA)[0].atividade_id], ['09/12 às 18:30 · 1 peça', [['—', 1]], [], 'diario_2026-12-09.txt', ['Diário da operação · 09/12 às 18:30 · 1 peça · Pelo painel', '', '— (1)', '  09/12 | Card | Alfa — Peça 6 | Pode Fazer'], false, 'vybe:1']);
});

test('diário: "N Finalizado" do registro são as da semana dele, não todas as já finalizadas', () => {
  const itens = [it(1, 'Finalizado', '2026-12-08'), it(2, 'Finalizado', '2026-10-01'), it(3, 'Finalizado', '2026-09-01'), it(4, 'Pode Fazer', '2026-12-10')];
  const r = reg('x', '2026-12-09', 'manual_painel', itens), n = D.numerosDe(itens, '2026-12-09', 'veiculacao');
  assert.equal(n.finalizadas.size, 3); assert.equal(D.linha(r, n, null, 'veiculacao', '2026-12-11', true).contagens[0], '1 Finalizado');
});
