// A segunda metade do Radar (v3/src/regras/celula.ts): check-in, saúde da célula, detalhamento, datas em lote e atividade.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v3/src/regras/celula.ts';
import * as R from '../v3/src/regras/radar.ts';
import { PESSOAS as P } from '../v3/src/regras/equipes.ts';

const HOJE = '2026-12-10';
let n = 0;
const peca = (o = {}) => ({ id: `p${++n}`, nome: `Card ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: 'Design', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '', prazo_iso: '2026-12-10', veiculacao_iso: '2026-12-17', responsavel_ids: [P.BEATRIZ], responsaveis: ['Beatriz Souza'], tem_briefing: true, origem: 'conteudo', ...o });
const BIA = { id: P.BEATRIZ, nome: 'Beatriz Souza' }, RUI = { id: P.RERISTON, nome: 'Reriston Dias' }, DEIVID = { id: P.DEIVID, nome: 'Deivid Alves' };
const PESSOAS = [DEIVID, BIA, RUI];

test('check-in: estados, duração, recusas e o caderno', () => {
  const d = peca(), t = (h, m = 0) => new Date(2026, 11, 10, h, m).toISOString(), agora = new Date(2026, 11, 10, 12, 0).getTime();
  let c = C.lerCaderno(null);
  assert.deepEqual([C.lerCaderno('lixo'), C.lerCaderno('{"x":1}'), C.estadoDoCheckin(null), C.rotuloDoCheckin(null, HOJE, HOJE, agora)], [{ items: {} }, { items: {} }, 'idle', 'Sem check-in']);
  assert.deepEqual([C.registrar(c, d, BIA, 'start', '2026-12-09', HOJE, t(9)).aviso, C.registrar(c, d, null, 'start', HOJE, HOJE, t(9)).aviso, C.registrar(c, d, BIA, 'pause', HOJE, HOJE, t(9)).aviso],
    ['Os check-ins só podem ser registrados na data atual.', 'Defina um responsável da célula antes de registrar a execução.', 'Esse controle não está disponível para o estado atual do check-in.']);
  const passo = (acao, h, m) => { const r = C.registrar(c, d, BIA, acao, HOJE, HOJE, t(h, m)); assert.equal(r.ok, true); c = r.caderno; return r.aviso; };
  assert.equal(passo('start', 9), '✓ Execução iniciada · Beatriz');
  assert.deepEqual([C.estadoDoCheckin(C.registroDe(c, d.id, HOJE)), C.rotuloDoCheckin(C.registroDe(c, d.id, HOJE), HOJE, HOJE, agora), C.BOTOES_DO_CHECKIN.running.map((b) => b[1])], ['running', 'Em execução · 3h 00m', ['⏸ Pausar', '✓ Encerrar']]);
  assert.equal(passo('pause', 9, 40), '✓ Execução pausada · Beatriz');
  assert.equal(C.rotuloDoCheckin(C.registroDe(c, d.id, HOJE), HOJE, HOJE, agora), 'Pausado · 40min');
  passo('resume', 10); assert.equal(passo('end', 10, 30), '✓ Execução encerrada · Beatriz');
  const r = C.registroDe(c, d.id, HOJE);
  assert.deepEqual([C.rotuloDoCheckin(r, HOJE, HOJE, agora), r.events.length, r.ownerId, C.BOTOES_DO_CHECKIN.closed[0][1], C.lerCaderno(JSON.stringify(c)).items[d.id].days[HOJE].events.length], ['Encerrado · 1h 10m', 4, P.BEATRIZ, '▶ Iniciar', 4]);
  // Num dia que não é hoje, o tempo em aberto não corre.
  assert.equal(C.tempoDoCheckin({ events: [{ action: 'start', at: t(9) }] }, '2026-12-09', HOJE, agora), 0);
  assert.deepEqual([C.duracao(0), C.duracao(59_000), C.duracao(3_600_000), C.textosDaExecucao(HOJE, HOJE, 1).total, C.textosDaExecucao('2026-12-09', HOJE, 2).titulo], ['0min', '0min', '1h 00m', '1 atividade', 'Execução real · Qua 09/12']);
});

test('saúde da célula, tipo de trabalho e detalhamento', () => {
  const pecas = [peca({ nome: 'A', formato: 'Carrossel' }), peca({ nome: 'B', status: 'Alteração' }), peca({ nome: 'C', prazo_iso: '2026-12-01' }), peca({ nome: 'D', prazo_iso: '2026-12-25' }),
    peca({ nome: 'V', formato: 'Reels', responsavel_ids: [P.RERISTON], responsaveis: ['Reriston Dias'] }), peca({ nome: 'S', status: 'Aguardando Info.', origem: 'solicitacao', prazo_iso: '2026-12-11' })];
  const E = R.ESTADO_INICIAL, Q = R.montarRadar(pecas, PESSOAS, E, HOJE), [av, de] = C.saude(Q);
  assert.deepEqual([av.nome, av.linha, av.acao, de.linha, de.acao, de.dica], ['Audiovisual', '3 pontos de esforço · 0 atrasos · 0 bloqueios', 'Vídeo e motion sob controle · estimativa por complexidade', '4 pontos de esforço · 1 atraso · 2 bloqueios', 'Design equilibrado · estimativa por complexidade', 'Abrir composição de esforço, bloqueios e atrasos de Design']);
  const cheio = R.montarRadar(Array.from({ length: 14 }, () => peca()), PESSOAS, E, HOJE);
  assert.equal(C.saude(cheio)[1].acao, 'Equilibrar design entre Deivid e Beatriz · estimativa por complexidade');
  assert.deepEqual([C.tipoDeTrabalho(peca({ formato: 'Motion' }), RUI), C.tipoDeTrabalho(peca({ formato: 'Fotografia' }), RUI), C.tipoDeTrabalho(peca({ formato: 'Reels' }), RUI), C.tipoDeTrabalho(peca(), RUI), C.tipoDeTrabalho(peca({ formato: 'Carrossel' }), BIA), C.tipoDeTrabalho(peca({ formato: 'Fotografia' }), BIA), C.tipoDeTrabalho(peca(), BIA), C.tipoDeTrabalho(peca({ formato: 'Texto' }), BIA)],
    ['Motion', 'Captação', 'Edição / Reels', 'Audiovisual', 'Carrosséis', 'Fotografia', 'Cards', 'Design geral']);
  const D = C.detalhe(Q, 'Design', E, HOJE);
  assert.deepEqual([D.effort.map((x) => x.d.nome), D.pontos, D.blocked.map((x) => x.d.nome), D.late.map((x) => x.d.nome), D.abas.map((a) => a[1]), D.resumo, D.nota],
    [['A', 'B', 'S'], 4, ['B', 'S'], ['C'], ['Visão geral', '4 pts', '2 bloqueios', '1 atraso'], [[4, 'Pontos de esforço'], [2, 'Bloqueios'], [1, 'Atrasos']], 'Composição atribuída a Deivid, Beatriz. Marque itens para ajustar datas em lote.']);
  assert.deepEqual([C.aVista(D, 'overview').map((d) => d.nome), C.aVista(D, 'late').length, C.secoesDaAba('blocked'), C.SECAO.effort.total(D), C.SECAO.late.total(D), C.contextoDe(D.effort[0], 'prazo'), C.contextoDe(D.late[0], 'prazo'), C.contextoDe(D.blocked[0], 'prazo'), C.referenciaDe(pecas[0], 'prazo'), C.referenciaDe(peca({ prazo_iso: '' }), 'prazo')],
    [['A', 'B', 'S', 'C'], 1, ['blocked'], '4 pontos', '1 atraso', '2 pontos · Carrosséis', 'Prazo 01/12 · Atrasado', 'Há uma dependência ou decisão pendente nesta etapa.', 'Prazo 10/12', 'Sem data de referência']);
  assert.deepEqual([C.barraDoLote(0, 4, false), C.barraDoLote(1, 4, true).ajustar, C.barraDoLote(3, 4, true)], [{ titulo: 'Seleção em lote · 0 demandas', sub: 'Marque as atividades para alterar prazo ou veiculação de uma só vez.', visiveis: 'Marcar visíveis (4)', ajustar: 'Ajustar datas' }, 'Ajustar 1 data', { titulo: 'Seleção em lote · 3 demandas', sub: 'Marque as atividades para alterar prazo ou veiculação de uma só vez.', visiveis: 'Limpar visíveis (4)', ajustar: 'Ajustar 3 datas' }]);
});

test('datas em lote: avaliação, prévia, corpo e nota', () => {
  const l = [peca({ nome: 'Um' }), peca({ nome: 'Dois', veiculacao_iso: '2026-12-12' }), peca({ nome: 'Três', veiculacao_iso: '' })];
  assert.deepEqual([C.avaliarLote(l, 'prazo', '2026-12-10'), C.avaliarLote(l, 'prazo', '2026-12-14'), C.avaliarLote(l, 'veiculacao', '2026-12-17')], [{ invalidas: 0, excecoes: 1, semMargem: 1, total: 3 }, { invalidas: 1, excecoes: 1, semMargem: 1, total: 3 }, { invalidas: 0, excecoes: 0, semMargem: 0, total: 3 }]);
  assert.deepEqual([C.previaDoLote(l, 'prazo', ''), C.previaDoLote(l, 'prazo', '2026-12-14'), C.previaDoLote(l, 'prazo', '2026-12-10'), C.previaDoLote(l, 'veiculacao', '2026-12-17'), C.previaDoLote([l[0]], 'veiculacao', '2026-12-17').texto], [
    { texto: 'Selecione a nova data de prazo para avaliar 3 demandas.', tom: '' }, { texto: 'Não é possível aplicar: 1 demanda ficaria com o prazo depois da veiculação.', tom: 'perigo' },
    { texto: '3 demandas receberão o novo prazo em 10/12/2026. 1 ficará fora do padrão de 7 dias; o alerta visual será exibido, sem bloquear o ajuste. 1 ainda não tem as duas datas para medir a margem.', tom: 'alerta' },
    { texto: '3 demandas receberão a nova veiculação em 17/12/2026.', tom: 'pronto' }, '1 demanda receberá a nova veiculação em 17/12/2026.']);
  assert.deepEqual([C.corpoDoLote(l[0], 'prazo', '2026-12-09'), C.selecaoDoLote(l), C.selecaoDoLote(Array.from({ length: 7 }, (_, i) => peca({ nome: `N${i}` }))).endsWith('N4 · +2 demandas')], [{ acao: 'prazo', item: l[0].id, data: '2026-12-09' }, 'Um · Dois · Três', true]);
  assert.equal(C.notaDoLote(l[0], 'prazo', '2026-12-10'), '[Vybe OS · Planejamento em lote do DA]\nPrazo: 10/12/2026 → 10/12/2026\nPrazo de Ouro respeitado (7 dias antes da veiculação).\nSelecionado no detalhamento do DA.');
  assert.match(C.notaDoLote(l[1], 'prazo', '2026-12-09'), /Exceção ao Prazo de Ouro: 3 dias de antecedência\./);
  assert.match(C.notaDoLote(l[2], 'veiculacao', '2026-12-20'), /Veiculação: — → 20\/12\/2026\nExceção ao Prazo de Ouro: 10 dias/);
  assert.match(C.notaDoLote(l[2], 'prazo', '2026-12-09'), /Margem ainda não mensurável; falta uma das datas\./);
  const T = C.TEXTOS_DO_LOTE;
  assert.deepEqual([T.titulo(2), T.aplicar(1), T.pergunta(2, 'prazo', '2026-12-09'), T.fim(2, 0, 'prazo'), T.fim(1, 0, 'veiculacao'), T.fim(2, 1, 'prazo')], ['Ajustar 2 demandas', 'Aplicar em 1 demanda', 'Aplicar o prazo 09/12/2026 em 2 demandas?', '✓ 2 prazos atualizados em lote.', '✓ 1 veiculação atualizada em lote.', '2 datas aplicadas; 1 demanda falhou.']);
});

test('atividade da célula: o executor da época, os números, as pessoas e a trilha', () => {
  const ms = (dia, h, m = 0) => new Date(2026, 11, dia, h, m).getTime();
  const a = peca({ nome: 'A', status: 'Finalizado' }), b = peca({ nome: 'B', status: 'Para aprovação', responsavel_ids: [P.RERISTON] }), c = peca({ nome: 'C', status: 'Alteração' }), fora = peca({ nome: 'Fora', responsavel_ids: [P.PAULO] });
  const H = { statusEvents: {
    [a.id]: [{ tsMs: ms(10, 9), previousStatus: 'Em andamento', status: 'Para aprovação', actorId: P.BEATRIZ }, { tsMs: ms(10, 11), previousStatus: 'Para aprovação', status: 'Finalizado', actorId: P.DEIVID, actorName: 'Deivid Alves' }, { tsMs: ms(10, 11), previousStatus: 'Para aprovação', status: 'Finalizado', actorId: P.DEIVID, actorName: 'Deivid Alves' }, { tsMs: ms(9, 15), status: 'Em andamento', actorId: P.BEATRIZ }],
    [b.id]: [{ tsMs: ms(10, 10), status: 'Para aprovação', actorId: P.PAULO }], [c.id]: [{ tsMs: ms(10, 8), previousStatus: 'Para aprovação', status: 'Alteração', actorId: P.DEIVID }], [fora.id]: [{ tsMs: ms(10, 8), status: 'Finalizado', actorId: P.PAULO }] },
    // A peça B era da Bia até as 12h: às 10h quem executou foi ela.
    ownerEvents: { [b.id]: [{ tsMs: ms(10, 12), previousOwnerIds: [P.BEATRIZ] }] } };
  const nomeDe = (id) => PESSOAS.find((p) => p.id === id)?.nome || '';
  const A = C.atividade([a, b, c, fora], PESSOAS, H, HOJE, nomeDe);
  assert.deepEqual([A.movimentos.map((m) => [m.d.nome, m.status, R.primeiro(m.executor.nome), C.horaDe(m.ts)]), A.numeros, A.tres, A.porPessoa.map((x) => [R.primeiro(x.u.nome), x.texto])],
    [[['A', 'Finalizado', 'Beatriz', '11:00'], ['B', 'Para aprovação', 'Beatriz', '10:00'], ['C', 'Alteração', 'Beatriz', '08:00']], [[1, 'finalizados'], [0, 'em avanço'], [1, 'encaminhados'], [1, 'bloqueios']], [[1, 'Entregas'], [0, 'Aprovadas'], [1, 'Ajustes']], [['Beatriz', '1 finalizado']]]);
  assert.deepEqual(C.trilha(A.movimentos[0], nomeDe), [{ texto: 'Em andamento → Para aprovação', quem: 'Beatriz Souza · 10/12 09:00' }, { texto: 'Para aprovação → Finalizado', quem: 'Deivid Alves · 10/12 11:00' }]);
  const ontem = C.atividade([a, b, c], PESSOAS, H, '2026-12-09', nomeDe);
  assert.deepEqual([ontem.movimentos.length, ontem.numeros[1], ontem.porPessoa[0].texto, C.trilha(ontem.movimentos[0], nomeDe)[0].texto, C.atividade([a], PESSOAS, null, HOJE).movimentos, C.atividade([a], PESSOAS, {}, HOJE).porPessoa], [1, [1, 'em avanço'], '1 avanço', 'Etapa inicial → Em andamento', [], []]);
  assert.deepEqual([C.seteDias(HOJE), C.seteDias(HOJE).map((d) => C.fichaDoDia(d, HOJE)), C.textosDaAtividade(HOJE, HOJE).titulo, C.textosDaAtividade('2026-12-09', HOJE).titulo, C.autorDe({ actorId: '9' }, () => '')],
    [['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'], ['Sex 04', 'Sáb 05', 'Dom 06', 'Seg 07', 'Ter 08', 'Qua 09', 'Hoje'], 'O time fez hoje', 'O time fez neste dia', 'Autor não informado']);
});
