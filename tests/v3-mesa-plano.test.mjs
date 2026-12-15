// A mesa de planejamento da Direção de arte (v3/src/regras/mesaPlano.ts; inventário v3/inventario/mesa-de-planejamento.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../v3/src/regras/mesaPlano.ts';
import { PESSOAS as P } from '../v3/src/regras/equipes.ts';

const HOJE = '2026-12-10'; // quinta
let n = 0;
const peca = (o = {}) => ({ id: `p${String(++n).padStart(3, '0')}`, nome: `Card ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: 'Design', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '', prazo_iso: '2026-12-10', veiculacao_iso: '2026-12-17', responsavel_ids: [P.BEATRIZ], responsaveis: ['Beatriz Souza'], tem_briefing: true, origem: 'conteudo', ...o });
const BIA = { id: P.BEATRIZ, nome: 'Beatriz Souza' }, RUI = { id: P.RERISTON, nome: 'Reriston Dias' }, DEIVID = { id: P.DEIVID, nome: 'Deivid Alves' };

test('quem está na mesa: união sem repetir, somar e tirar, cabeça', () => {
  const a = peca(), dividida = peca({ responsavel_ids: [P.BEATRIZ, P.RERISTON] }), doRui = peca({ responsavel_ids: [P.RERISTON] });
  assert.deepEqual([M.pecasDaMesa([a, dividida, doRui], [P.BEATRIZ]).length, M.pecasDaMesa([a, dividida, doRui], [P.BEATRIZ, P.RERISTON]).map((d) => d.id), M.alternarPessoa([P.BEATRIZ], P.RERISTON), M.alternarPessoa([P.BEATRIZ, P.RERISTON], P.BEATRIZ), M.alternarPessoa([P.BEATRIZ], P.BEATRIZ)],
    [2, [a.id, dividida.id, doRui.id], [P.BEATRIZ, P.RERISTON], [P.RERISTON], [P.BEATRIZ]]);
  assert.deepEqual([M.cabeca([DEIVID, BIA, RUI], [P.BEATRIZ]), M.cabeca([DEIVID, BIA, RUI], [P.RERISTON, P.DEIVID]).titulo, M.dicaDaFicha('Bia', false, false), M.dicaDaFicha('Bia', true, true), M.dicaDaFicha('Bia', true, false), M.contagem(3, 9), M.selecaoLimpa(1), M.selecaoLimpa(2)],
    [{ titulo: 'Beatriz Souza', sub: 'Mesa de planejamento · Designer' }, 'Deivid + Reriston', 'Clique para somar Bia à mesa', 'Única agenda na mesa — some outra para comparar', 'Clique para tirar Bia da mesa', '3 de 9', 'Seleção limpa · 1 demanda desmarcada', 'Seleção limpa · 2 demandas desmarcadas']);
});

test('a margem do Prazo de Ouro, os filtros e as ordens', () => {
  const m = (prazo_iso, veiculacao_iso) => M.margem({ prazo_iso, veiculacao_iso }, HOJE);
  assert.deepEqual([m('2026-12-10', ''), m('', '2026-12-20'), m('2026-12-13', '2026-12-20'), m('2026-12-10', '2026-12-20'), m('2026-12-11', '2026-12-20'), m('2026-12-15', '2026-12-20'), m('2026-12-22', '2026-12-20').dica, m('2026-12-01', '2026-12-20')], [
    { tipo: 'pending', texto: 'Sem veiculação', dica: 'Defina a veiculação para validar a margem.' }, { tipo: 'pending', texto: 'SEM PRAZO', dica: 'Padrão sugerido: 13/12/2026.' }, { tipo: 'ok', texto: '7 dias', dica: 'Prazo de Ouro protegido.' },
    { tipo: 'slack', texto: '+3 dias de folga', dica: 'Antecedência de 10 dias até a veiculação.' }, { tipo: 'slack', texto: '+2 dias de folga', dica: 'Antecedência de 9 dias até a veiculação.' }, { tipo: 'risk', texto: '2 dias abaixo', dica: 'Antecedência de 5 dias · ideal 13/12/2026.' },
    'Antecedência de 0 dias · ideal 13/12/2026.', { tipo: 'venceu', texto: 'Prazo venceu', dica: 'Antecedência de 19 dias até a veiculação.' }]);
  const atrasada = peca({ prazo_iso: '2026-12-01' }), curta = peca({ prazo_iso: '2026-12-15', veiculacao_iso: '2026-12-18' }), semV = peca({ veiculacao_iso: '' }), longe = peca({ prazo_iso: '2026-12-20', veiculacao_iso: '2026-12-30' }), naBorda = peca({ veiculacao_iso: '2026-12-17' });
  const passam = (f) => [atrasada, curta, semV, longe, naBorda].filter((d) => M.passa(d, f, HOJE)).length;
  assert.deepEqual(M.FILTROS.map(([f]) => passam(f)), [5, 1, 1, 2, 1]);
  const a = peca({ nome: 'a', cliente: 'Zeta', veiculacao_iso: '2026-12-20', prazo_iso: '2026-12-18' }), b = peca({ nome: 'b', cliente: 'Alpha', veiculacao_iso: '2026-12-15', prazo_iso: '2026-12-01' }), c = peca({ nome: 'c', cliente: 'Meio', veiculacao_iso: '', prazo_iso: '2026-12-05' });
  const nomes = (ordem, inv = false) => M.ordenar([a, b, c], ordem, inv).map((d) => d.nome).join('');
  assert.deepEqual([nomes('veiculacao'), nomes('veiculacao', true), nomes('prazo'), nomes('margem'), nomes('cliente'), M.trocarOrdem({ ordem: 'prazo', inverso: false }, 'prazo'), M.trocarOrdem({ ordem: 'prazo', inverso: true }, 'cliente'), M.dicaDaOrdem('Prazo', true, true), M.dicaDaOrdem('Prazo', false, false)],
    ['bac', 'cab', 'bca', 'abc', 'bca', { ordem: 'prazo', inverso: true }, { ordem: 'cliente', inverso: false }, 'Ordenar por Prazo — hoje: maior para menor', 'Ordenar por Prazo']);
  assert.deepEqual([M.doDia([a, b, c], '2026-12-05').map((d) => d.nome), M.doDia([a, b, c], '2026-12-20').map((d) => d.nome), M.doDia([a, b, c], '').length], [['c'], ['a'], 3]);
});

test('o gráfico: dias, séries, teto, rótulos e etiquetas', () => {
  const l = [peca(), peca(), peca({ prazo_iso: '2026-12-08', veiculacao_iso: '2026-12-10' }), peca({ prazo_iso: '2026-12-01', veiculacao_iso: '' })];
  const g = M.grafico(l, 'semana', 0, HOJE, '2026-12-08'), qui = g.pontos[3], ter = g.pontos[1];
  assert.deepEqual([g.dias[0], g.dias[6], g.rotulo, g.teto, [qui.p, qui.v, qui.hoje, qui.rotulo, qui.resumo], [ter.p, ter.escolhido, ter.dica], g.pontos[5].fds, g.xHoje, g.yIdeal, g.prazo.startsWith('M71.4 120.0 L214.3 100.0')],
    ['2026-12-07', '2026-12-13', '07/12 a 13/12', 6, [2, 1, true, 'Qui 10/12', 'Qui 10/12 · 2 de prazo · 1 de veiculação'], [1, true, 'Ter 08/12 · 1 de prazo · 0 de veiculação. Clique para ver todos os dias'], true, 500, 20, true]);
  const mes = M.grafico(Array.from({ length: 9 }, () => peca()), 'mes', 0, HOJE, ''), jan = M.grafico([], 'mes', 1, HOJE, '');
  assert.deepEqual([mes.dias.length, mes.rotulo, mes.teto, mes.pontos.filter((x) => x.rotulo).map((x) => x.rotulo), jan.rotulo, jan.xHoje, M.andar('semana', -1), M.andar('mes', 1), M.diasDoPeriodo('semana', 1, HOJE)[0]],
    [31, 'Dezembro de 2026', 10, ['1', '5', '10', '15', '20', '25', '30'], 'Janeiro de 2027', null, 'Semana anterior', 'Próximo mês', '2026-12-14']);
  assert.deepEqual([M.etiquetas(l, HOJE), M.etiquetas([peca()], HOJE), M.etiquetas([peca({ prazo_iso: '2026-12-01' }), peca({ prazo_iso: '2026-12-02' })], HOJE)[0].texto],
    [[{ texto: '2 prazos venceram', filtro: 'atrasados', tom: 'perigo' }, { texto: '1 abaixo do padrão', filtro: 'fora7', tom: 'alerta' }, { texto: '1 sem veiculação', filtro: 'semveic', tom: 'alerta' }], [], '2 prazos venceram']);
});

test('arrumar a agenda: cinco por dia útil, nunca depois do ar, motivos e textos', () => {
  // Sete peças que vão ao ar no dia 30: as cinco primeiras ficam hoje (quinta), as duas seguintes na sexta.
  const sete = Array.from({ length: 7 }, (_, i) => peca({ nome: `F${i}`, prazo_iso: i === 0 ? HOJE : i === 1 ? '' : i === 2 ? '2026-12-01' : '2026-12-20', veiculacao_iso: '2026-12-30' }));
  const r = M.proporAgenda([sete], HOJE);
  assert.deepEqual(r.propostas.map((p) => [p.nome, p.de, p.para, p.motivo]), [['F1', '', HOJE, 'estava sem prazo'], ['F2', '2026-12-01', HOJE, 'o prazo já tinha passado'], ['F3', '2026-12-20', HOJE, 'para encher o dia de trabalho'], ['F4', '2026-12-20', HOJE, 'para encher o dia de trabalho'],
    ['F5', '2026-12-20', '2026-12-11', 'para encher o dia de trabalho'], ['F6', '2026-12-20', '2026-12-11', 'para encher o dia de trabalho']]);
  // A sexta lota e a fila pula o fim de semana; quem vai ao ar antes da vez fica na própria veiculação; perto do ar, o motivo avisa.
  const doze = [...Array.from({ length: 10 }, () => peca({ prazo_iso: '2026-12-25', veiculacao_iso: '2026-12-30' })), peca({ nome: 'Seg', prazo_iso: '2026-12-25', veiculacao_iso: '2026-12-31' }), peca({ nome: 'Antes', prazo_iso: '2026-12-11', veiculacao_iso: '2026-12-12' })];
  const q = M.proporAgenda([doze], HOJE), por = Object.fromEntries(q.propostas.map((p) => [p.nome, p]));
  assert.deepEqual([por.Antes.para, por.Antes.motivo, por.Seg.para, q.propostas.length], [HOJE, 'entrou na fila do dia · fica abaixo dos 7 dias', '2026-12-14', 12]);
  const tarde = M.proporAgenda([[...Array.from({ length: 5 }, () => peca({ prazo_iso: HOJE, veiculacao_iso: '2026-12-10' })), peca({ nome: 'Ontem', prazo_iso: '2026-12-08', veiculacao_iso: '2026-12-09' })]], HOJE);
  assert.deepEqual(tarde.propostas.map((p) => [p.nome, p.para, p.motivo]), [['Ontem', '2026-12-09', 'o prazo já tinha passado']]);
  // No sábado a fila começa na segunda; sem veiculação fica de fora; a peça de dois donos entra uma vez só.
  const dividida = peca({ nome: 'Dois', prazo_iso: '', veiculacao_iso: '2026-12-30' });
  const s = M.proporAgenda([[dividida, peca({ veiculacao_iso: '' })], [dividida, peca({ nome: 'Rui', prazo_iso: '', veiculacao_iso: '2026-12-30', responsavel_ids: [P.RERISTON] })]], '2026-12-12');
  assert.deepEqual([s.propostas.map((p) => [p.nome, p.para]), s.semVeiculacao, M.proporAgenda([[peca({ prazo_iso: HOJE })]], HOJE)], [[['Dois', '2026-12-14'], ['Rui', '2026-12-14']], 1, { propostas: [], semVeiculacao: 0 }]);
  const A = M.ARRUMAR;
  assert.deepEqual([A.dica(0), A.dica(1), A.dica(3), A.resumo(1), A.resumo(2), A.resumo(0), A.linha(r.propostas[0]), A.linha(r.propostas[1]).de, A.fora(0), A.fora(2)[0], A.fora(1)[0], A.aplicar(1), A.aplicar(4), A.andamento(1, 3, 'X'), A.andamento(3, 3, 'X'), A.fim(1, 0), A.fim(3, 1), M.corpoDoPrazo(r.propostas[0])],
    ['A agenda já está na ordem de veiculação, 5 por dia útil.', '1 prazo sairia do lugar se a agenda fosse arrumada agora.', '3 prazos sairiam do lugar se a agenda fosse arrumada agora.', '1 prazo mudaria. Confira antes de aplicar.', '2 prazos mudariam. Confira antes de aplicar.', '✓ A agenda já está no padrão. Nenhum prazo precisa mudar.',
      { sub: 'VOA · veicula 30/12/2026', de: 'sem prazo', para: '10/12/2026' }, '01/12/2026', null, '2 entregas ficaram de fora', '1 entrega ficou de fora', 'Aplicar 1 prazo', 'Aplicar 4 prazos', '1 de 3 · gravando X', '3 de 3 · concluindo…', '✓ 1 prazo ajustado pela ordem de veiculação', '3 prazos ajustados · 1 não deu', { acao: 'prazo', item: r.propostas[0].id, data: HOJE }]);
});
