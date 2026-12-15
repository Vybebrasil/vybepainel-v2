// Gestão › Visão geral no v3 (v3/src/regras/gestao.ts): as vistas de produção sobre o motor oficial.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../v3/src/regras/gestao.ts';

const AGORA = new Date(2026, 11, 3, 12), HOJE = '2026-12-03'; let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'Alfa', clientes: ['Alfa'], formato: 'Card', grupo: 'Criação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '', prazo_iso: '', veiculacao_iso: '', responsavel_ids: ['10'], responsaveis: ['Bia Souza'], tem_briefing: null, origem: 'conteudo', ...o });
const PECAS = [peca({ id: 'vybe:f1', nome: 'Card furou', veiculacao_iso: '2026-12-01', prazo_iso: '2026-11-28' }), peca({ id: 'vybe:f2', nome: 'Reels furou', cliente: 'Beta', clientes: ['Beta'], veiculacao_iso: '2026-11-30' }), peca({ id: 'vybe:h1', nome: 'Story de hoje', veiculacao_iso: HOJE, status: 'Em andamento' }),
  peca({ id: 'vybe:h2', nome: 'Feed de hoje', veiculacao_iso: HOJE, status: 'Finalizado' }), peca({ id: 'vybe:r1', nome: 'Card de amanhã', veiculacao_iso: '2026-12-04' }), peca({ id: 'vybe:x1', nome: 'Card longe', veiculacao_iso: '2026-12-20' })];
const CLIENTES = [{ nome: 'Alfa', ativo: true, heads: ['Carla'] }, { nome: 'Beta', ativo: true }, { nome: 'Gama', ativo: true }];
const S0 = { campo: 'veiculacao', passo: 0 }, N = G.numeros(PECAS, CLIENTES, [{ id: '10', nome: 'Bia Souza' }], AGORA, S0);
const nums = (l) => l.map((x) => [x.rotulo, x.valor + (x.de || ''), x.tom, x.espiar || '']);

test('gestão: sem peças, as vistas e a vista Agora', () => {
  assert.deepEqual([G.numeros([], [], [], AGORA, S0), G.vistaValida('x'), G.vistaValida('time'), G.VISTAS.length, /^atualizado às \d\d:\d\d · \d+ clientes? ativos?$/.test(G.frase(N))], [null, 'agencia', 'time', 7, true]);
  const A = G.agora(N);
  assert.deepEqual(nums(A.numeros).map((x) => x.slice(0, 2).concat(x[3])), [['Vão ao ar hoje', '1/2', ''], ['Atrasadas', '2', 'atrasadas'], ['Risco de furo', String(N.hoje.emRisco), 'emRisco'], ['Ainda não feitas hoje', '1', 'faltam'], ['Prontas da semana', `${N.semana.previstasProntas ?? N.semana.previstasEntregues}/${N.semana.previstas}`, ''], ['Clientes sem 3 posts', String(N.cobertura.sem3.length), 'sem3']]);
  assert.deepEqual([A.numeros[0].tom, A.numeros[1].tom, A.numeros[0].sub, A.alertas.length > 0, A.alertas.every((a) => /^alerta:\d+$/.test(a.chave)), A.listas.map((l) => [l.titulo, l.itens.length, l.vazio, l.espiar]), A.porPessoa[0]?.nome, A.porPessoa[0]?.espiar, A.porCliente.map((c) => c.nome).sort()],
    ['alerta', 'perigo', '50% prontas', true, true, [['Atrasadas', 2, 'Nada atrasado.', 'atrasadas'], ['Risco de furo', N.hoje.emRisco, 'Nada com risco de furo.', 'emRisco'], ['Ainda não feitas hoje', 1, 'Tudo de hoje feito.', 'faltam']], 'Bia Souza', 'pessoa:10', ['Alfa', 'Beta']]);
});

test('gestão: semana, clientes, carteiras, time e histórico', () => {
  const S = G.semana(N, S0), S1 = G.semana(G.numeros(PECAS, CLIENTES, [], AGORA, { campo: 'prazo', passo: -1 }), { campo: 'prazo', passo: -1 });
  assert.deepEqual([S.numeros.map((x) => x.rotulo), S.numeros[1].espiar, /abaixo$/.test(S.numeros[1].sub), S.grafico.titulo, S.grafico.dias.length, S.grafico.dias.filter((d) => d.hoje).length, S.grafico.dias[0].rotulo, S.meta, S.estaSemana.length, S1.grafico.titulo, /previstas por prazo .* os números de cima são sempre da semana atual$/.test(S1.grafico.sub), S1.grafico.dias[0].dia],
    [['Previstas da semana prontas', 'Clientes com 3+ posts', 'Sem nenhum conteúdo', 'Próxima semana abaixo', 'Sem planejamento'], 'sem3', true, 'Dia a dia desta semana', 7, 1, 'seg 30/11', 3, 3, 'Dia a dia · 23/11/2026 a 29/11/2026', true, '2026-11-23']);
  const C = G.clientes(N), alfa = C.tabela.find((c) => c.cliente === 'Alfa');
  assert.deepEqual([C.numeros.map((x) => [x.rotulo, x.espiar || '']), C.numeros[0].valor, C.tabela.length, [alfa.semana.endsWith('/3'), typeof alfa.porque, ['Crítico', 'Atenção', 'Em dia'].includes(alfa.saude)], C.porSaude.map((b) => b.nome), C.abertas[0].cliente],
    [[['Clientes ativos', ''], ['Produção crítica', 'criticos'], ['Em atenção', 'emAtencao'], ['Em dia', ''], ['Peças abertas', '']], '3', 3, [true, 'string', true], ['Em dia', 'Em atenção', 'Críticos'], 'Alfa']);
  const K = G.carteiras(N), T = G.time(N), H = G.historico(N);
  assert.deepEqual([K.numeros.map((x) => x.rotulo), K.aviso, K.tabela.map((h) => h.head).includes('Carla'), K.entregas.every((b) => b.espiar.startsWith('carteira:')), G.carteiras(G.numeros(PECAS, [{ nome: 'Alfa', ativo: true }], [], AGORA, S0)).aviso.startsWith('Nenhum cliente ativo tem head ainda')],
    [['Heads', 'Atrasadas nas carteiras', 'Risco de furo', 'Produção crítica'], '', true, true, true]);
  assert.deepEqual([T.numeros.map((x) => x.rotulo), T.tabela.map((t) => [t.pessoa, t.abertas, t.id]), T.carga[0].espiar, H.numeros.map((x) => x.rotulo), /^até agora · mediana de \d+ por semana inteira$/.test(H.numeros[0].sub), H.grafico.series.map((s) => s.nome), H.grafico.rotulos.length, H.prazo.series[1].nome, H.tabela.length, Object.keys(H.tabela[0])],
    [['Pessoas com peças', 'Peças abertas', 'Atrasadas com o time', 'Entregues em 7 dias', 'Paradas há 3+ dias'], [['Bia Souza', 5, '10']], 'pessoa:10', ['Entregues nesta semana', 'No prazo', 'Tendência', 'Próxima semana'], true, ['Entregues', 'Previstas (futuro)'], 16, 'Entregues com atraso', 12, ['semana', 'previstas', 'entregues', 'noPrazo', 'comAtraso']]);
});

test('gestão: a lista por trás do número', () => {
  const e = (k) => G.espiar(k, N, PECAS), nomes = (l) => (l.itens || l.abas.flatMap((a) => a.itens)).map((i) => i.peca?.nome || i.cliente);
  assert.deepEqual([e('atrasadas').titulo, nomes(e('atrasadas')).sort(), e('emRisco').titulo, e('faltam').abas.map((a) => [a.nome, a.itens.length]), e('sem3').titulo, e('sem3').itens[0].direita.endsWith('/3'), e('semConteudo').itens.map((i) => i.cliente), e('criticos').titulo, e('emAtencao').vazio, e('proximaSem3').titulo, e('xx'), e('pessoa:99'), e('alerta:99')],
    ['Atrasadas', ['Card furou', 'Reels furou'], 'Risco de furo (2 dias)', [['Ainda não prontas', 1], ['Prontas', 1]], 'Clientes sem 3 posts na semana', true, ['Gama'], 'Clientes com produção crítica', 'Nenhum cliente em atenção.', 'Próxima semana abaixo de 3 posts', null, null, null]);
  assert.deepEqual([e('pessoa:10').titulo, nomes(e('pessoa:10')).includes('Card furou'), e('cliente:Beta').itens.map((i) => i.peca.nome), e('carteira:Carla').itens.map((i) => i.cliente), e('head:Carla').titulo, G.quandoDaPeca({ id: '1', nome: 'x', veiculacao_iso: '2026-12-01', prazo_iso: HOJE }, HOJE), G.quandoDaPeca({ id: '1', nome: 'x' }, HOJE)],
    ['Bia Souza', true, ['Reels furou'], ['Alfa'], 'Carla', { texto: 'prazo hoje · no ar 01/12', vencida: true }, { texto: '', vencida: false }]);
  const i = N.alertas.findIndex((a) => a.ref?.tipo === 'pecas'); if (i >= 0) assert.ok(e(`alerta:${i}`).itens.length > 0);
});
