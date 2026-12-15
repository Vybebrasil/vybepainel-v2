// As regras da fila de Minhas tarefas no v3 (v3/src/regras/fila.ts), item a item do inventário
// v3/inventario/hoje-minhas-tarefas.md §2. A data do cliente (veiculação) manda; pronta é só Finalizado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montarDia, situacaoDaPeca, pesoNoGuia, motivoNoGuia, rankStatus, etapaDe, chaveDaFila, semGrito, bate, minhaFila, grupoDaFolha, naOrdemDaFolha, semFormato, voltouComAjuste, GRUPOS_DA_FOLHA } from '../v3/src/regras/fila.ts';
import { readFileSync } from 'node:fs';

const HOJE = '2026-12-03'; // quinta; a semana vai de 30/11 a 06/12
const EU = [{ id: '10', nome: 'Bia Souza' }];
let n = 0;
const peca = (o = {}) => ({ id: `p${++n}`, nome: 'Peça', cliente: 'Cliente', clientes: ['Cliente'], formato: 'Card', grupo: 'Criação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '',
  prazo_iso: '', veiculacao_iso: '', responsavel_ids: ['10'], responsaveis: ['Bia Souza'], tem_briefing: null, origem: 'conteudo', ...o });

test('fila: só as peças da pessoa, e Finalizado sai; Agendado e Para agendar continuam', () => {
  const pecas = [peca({ status: 'Finalizado' }), peca({ status: 'Agendado' }), peca({ status: 'Para agendar' }), peca({ responsavel_ids: ['99'] }), peca({ status: 'Feito', origem: 'solicitacao' })];
  const fila = minhaFila(pecas, EU, HOJE);
  assert.deepEqual(fila.map((x) => x.d.status).sort(), ['Agendado', 'Para agendar']);
});

test('finalizada: em Demandas "Aprovado" fecha a solicitação; na Produção, não', () => {
  assert.equal(situacaoDaPeca(peca({ status: 'Aprovado', origem: 'solicitacao', veiculacao_iso: '2026-12-01' }), HOJE), 'concluida');
  assert.equal(minhaFila([peca({ status: 'Aprovado', origem: 'solicitacao' })], EU, HOJE).length, 0);
  assert.notEqual(situacaoDaPeca(peca({ status: 'Aprovado', veiculacao_iso: '2026-12-09' }), HOJE), 'concluida');
});

test('situação: a primeira regra que casar', () => {
  assert.equal(situacaoDaPeca(peca({ status: 'Finalizado' }), HOJE), 'concluida');
  assert.equal(situacaoDaPeca(peca({ veiculacao_iso: '2026-12-01' }), HOJE), 'atrasada');
  assert.equal(situacaoDaPeca(peca({ prazo_iso: '2026-12-01', veiculacao_iso: '2026-12-10' }), HOJE), 'atrasada');
  // Agendado com prazo vencido não atrasa (espera a postagem); com veiculação vencida, fura.
  assert.equal(situacaoDaPeca(peca({ status: 'Agendado', prazo_iso: '2026-12-01', veiculacao_iso: '2026-12-10' }), HOJE), 'pronta');
  assert.equal(situacaoDaPeca(peca({ status: 'Agendado', veiculacao_iso: '2026-12-01' }), HOJE), 'atrasada');
  // Pausada (Segurar Post) e esquecida (data de mais de 30 dias) não atrasam.
  assert.notEqual(situacaoDaPeca(peca({ status: 'Segurar Post', veiculacao_iso: '2026-12-01' }), HOJE), 'atrasada');
  assert.notEqual(situacaoDaPeca(peca({ veiculacao_iso: '2026-10-01' }), HOJE), 'atrasada');
  assert.equal(situacaoDaPeca(peca({ status: 'Para aprovação', veiculacao_iso: '2026-12-09' }), HOJE), 'aprovar');
  assert.equal(situacaoDaPeca(peca({ status: 'Alteração', veiculacao_iso: '2026-12-09' }), HOJE), 'ajuste');
  assert.equal(situacaoDaPeca(peca({ veiculacao_iso: HOJE }), HOJE), 'hoje');
  assert.equal(situacaoDaPeca(peca({ status: 'Ag. Info Cliente' }), HOJE), 'briefing');
  assert.equal(situacaoDaPeca(peca(), HOJE), 'fazer');
});

test('números e filtros: atrasadas, para hoje, hoje, semana, feitas e amanhã', () => {
  const pecas = [
    peca({ id: 'furou', veiculacao_iso: '2026-12-01' }),                                  // atrasada (furou a data do cliente)
    peca({ id: 'desat', prazo_iso: '2026-12-01', veiculacao_iso: '2026-12-05' }),          // prazo desatualizado: NÃO conta como atrasada
    peca({ id: 'hoje', veiculacao_iso: HOJE }),
    peca({ id: 'prazohoje', prazo_iso: HOJE, veiculacao_iso: '2026-12-20' }),
    peca({ id: 'amanha', veiculacao_iso: '2026-12-04' }),
    peca({ id: 'longe', veiculacao_iso: '2026-12-15' }),
    peca({ id: 'feita', status: 'Finalizado', veiculacao_iso: HOJE }),
    peca({ id: 'feitaantiga', status: 'Finalizado', veiculacao_iso: '2026-11-20' }),
    peca({ id: 'agendada', status: 'Agendado', veiculacao_iso: '2026-12-06' }),            // não é feita: segue na fila
  ];
  const d = montarDia(pecas, EU, HOJE), ids = (l) => l.map((x) => x.d.id);
  assert.deepEqual(ids(d.atrasadas), ['furou']);
  assert.deepEqual(ids(d.deHoje).sort(), ['hoje', 'prazohoje']);
  assert.deepEqual(d.contagens, { hoje: 3, semana: 6, todas: 7, atrasadas: 1, feitas: 1 });
  assert.equal(d.feitasHoje, 1);
  assert.deepEqual(ids(d.amanha), ['amanha']);
  assert.equal(d.maisAntiga, '2026-12-01');
  assert.equal(d.daSemana, 7);
  assert.deepEqual(ids(d.desatualizadas), ['desat']);
  // A ordem da fila: primeiro o que furou a data do cliente, depois por veiculação.
  assert.deepEqual(ids(d.naFila), ['furou', 'hoje', 'amanha', 'desat', 'agendada', 'longe', 'prazohoje']);
  // O Hoje nunca fica vazio: a LISTA completa até 5 com as próximas; a contagem continua 3.
  assert.equal(d.listas.hoje.length, 5);
  assert.deepEqual(ids(d.adiantar), ['amanha', 'desat']);
});

test('adiantar não puxa o que espera aprovação ou cliente', () => {
  const d = montarDia([peca({ status: 'Para aprovação', veiculacao_iso: '2026-12-09' }), peca({ status: 'Aguardando cliente', veiculacao_iso: '2026-12-09' }), peca({ id: 'ok', veiculacao_iso: '2026-12-10' })], EU, HOJE);
  assert.deepEqual(d.adiantar.map((x) => x.d.id), ['ok']);
});

test('guia: os sete pesos e os motivos', () => {
  const x = (o) => { const d = peca(o); return { d, ref: d.prazo_iso, sit: situacaoDaPeca(d, HOJE), quem: [] }; };
  const casos = [
    [x({ veiculacao_iso: '2026-12-01' }), 0, 'Furou a data do cliente (ia ao ar 01/12)'],
    [x({ prazo_iso: '2026-12-01' }), 1, 'Prazo venceu em 01/12'],
    [x({ veiculacao_iso: HOJE }), 2, 'Vai ao ar hoje'],
    [x({ prazo_iso: HOJE, veiculacao_iso: '2026-12-08' }), 2, 'Prazo hoje · vai ao ar 08/12'],
    [x({ status: 'Alteração', veiculacao_iso: '2026-12-08' }), 3, 'Pediram ajuste: devolva antes de começar outra'],
    [x({ status: 'Para aprovação', prazo_iso: HOJE, veiculacao_iso: '2026-12-08' }), 4, 'Esperando aprovação'],
    [x({ veiculacao_iso: '2026-12-04' }), 5, 'Vai ao ar amanhã'],
    [x({ veiculacao_iso: '2026-12-12' }), 6, 'Vai ao ar 12/12'],
    [x({}), 6, 'Sem data do cliente'],
  ];
  for (const [e, peso, motivo] of casos) { assert.equal(pesoNoGuia(e, HOJE), peso, motivo); assert.equal(motivoNoGuia(e, HOJE), motivo); }
  // Prazo desatualizado (prazo vencido, veiculação adiante) não passa na frente.
  assert.equal(pesoNoGuia(x({ prazo_iso: '2026-12-01', veiculacao_iso: '2026-12-12' }), HOJE), 6);
  assert.ok(chaveDaFila(x({ veiculacao_iso: '2026-12-01' }), HOJE) < chaveDaFila(x({ veiculacao_iso: HOJE }), HOJE));
});

test('por status, etapas, busca e título em maiúsculas', () => {
  assert.deepEqual(['Alteração', 'Para aprovação', 'Em andamento', 'Pode Fazer', 'A Fazer', 'Ag. Info Cliente', 'Segurar Post', 'Agendado'].map(rankStatus), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(rankStatus('Aprovado'), 1); // como no sistema atual: /aprova/ casa antes
  assert.deepEqual([{ status: 'Finalizado' }, { status: 'Agendado' }, { status: 'Para aprovação' }, { status: 'Em andamento' }, { tem_briefing: false }, {}].map((o) => etapaDe(peca(o))), [5, 4, 3, 2, 0, 1]);
  const e = { d: peca({ nome: 'Reels de Natal', cliente: 'Alpha1', status: 'Pode Fazer' }), ref: '', sit: 'fazer', quem: [] };
  assert.ok(bate(e, 'alpha') && bate(e, 'NATAL') && bate(e, 'pode') && !bate(e, 'story') && bate(e, ''));
  assert.equal(semGrito('CARD DIA DO CLIENTE'), 'Card Dia Do Cliente');
  assert.equal(semGrito('Card - Equipe'), 'Card - Equipe');
});

test('segundo desenho: o grupo de cada linha, a ordem da folha e o título sem o formato', () => {
  const pecas = [
    peca({ id: 'longe', veiculacao_iso: '2026-12-15' }), peca({ id: 'semdata' }), peca({ id: 'semana', veiculacao_iso: '2026-12-06' }), peca({ id: 'amanha', veiculacao_iso: '2026-12-04' }),
    peca({ id: 'aguarda', status: 'Para aprovação', veiculacao_iso: '2026-12-09' }), peca({ id: 'ajuste', status: 'Alteração', veiculacao_iso: '2026-12-09' }),
    peca({ id: 'hoje', veiculacao_iso: HOJE }), peca({ id: 'furou', veiculacao_iso: '2026-12-01' }), peca({ id: 'feita', status: 'Finalizado', veiculacao_iso: HOJE }),
  ];
  const d = montarDia(pecas, EU, HOJE), todas = [...d.naFila, ...d.feitas];
  const grupo = (id) => grupoDaFolha(todas.find((x) => x.d.id === id), HOJE);
  assert.deepEqual(['furou', 'hoje', 'ajuste', 'aguarda', 'amanha', 'semana', 'longe', 'semdata', 'feita'].map((id) => grupo(id)[0]), [...GRUPOS_DA_FOLHA]);
  assert.deepEqual([grupo('furou')[1], grupo('hoje')[1], grupo('ajuste')[1], grupo('aguarda')[1], grupo('feita')[1]], ['perigo', 'ajuste', 'ajuste', '', 'pronto']);
  assert.deepEqual(naOrdemDaFolha(d.naFila, d.guia, HOJE).map((x) => x.d.id), ['furou', 'hoje', 'ajuste', 'aguarda', 'amanha', 'semana', 'longe', 'semdata']);
  assert.match(readFileSync('vybe-mundo.js', 'utf8'), /GRUPOS_V2 = \['Atrasou', 'Hoje', 'Ajuste', 'Aguarda', 'Amanhã', 'Semana', 'Depois', 'Sem data', 'Feita'\]/);
  assert.equal(semFormato({ nome: 'Card - Dia do cliente', formato: 'Card' }), 'Dia do cliente');
  assert.equal(semFormato({ nome: 'REELS: BASTIDORES', formato: 'Reels' }), 'Bastidores');
  assert.equal(semFormato({ nome: 'Dia do cliente', formato: 'Card' }), 'Dia do cliente');
  assert.equal(semFormato({ nome: 'Card', formato: 'Card' }), 'Card'); // sem resto, fica o título
  assert.deepEqual(d.naFila.filter(voltouComAjuste).map((x) => x.d.id), ['ajuste']);
});
