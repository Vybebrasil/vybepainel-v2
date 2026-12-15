// A vista Mês do Painel de trabalho no v3 (v3/src/regras/mes.ts): a grade, os itens do mês, o dia (prontas, vencidas,
// ordem das fichas), o resumo do mês, as carteiras e o "fora do feed".
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../v3/src/regras/mes.ts';
import { FILTROS_PADRAO } from '../v3/src/regras/painel.ts';

const HOJE = '2026-12-03', MES = '2026-12';
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Card - Peça ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: 'Redação', grupo_id: 'group_title', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '#fc0',
  prazo_iso: '2026-11-29', veiculacao_iso: HOJE, responsavel_ids: ['10'], responsaveis: ['Ana Lima'], tem_briefing: true, origem: 'conteudo', ...o });
const sol = (o = {}) => peca({ origem: 'solicitacao', formato: 'Impresso', veiculacao_iso: o.conclusao_iso || '', conclusao_iso: '', ...o });
const carteiraDe = (c) => ({ VOA: 'vinicius', Gonzalez: 'ewerton' }[c] || '');
const R = { ...FILTROS_PADRAO, cliente: '', foraDoFeed: false };
const ids = (l) => l.map((d) => d.id).join(' ');
const base = [
  peca({ id: 'a' }),
  peca({ id: 'b', status: 'Finalizado', clientes: ['Alfa'] }),
  peca({ id: 'c', veiculacao_iso: '2026-12-01', clientes: ['Gonzalez'], responsavel_ids: ['11'], responsaveis: ['Beto Sá'] }),
  peca({ id: 'd', veiculacao_iso: '2026-12-02', status: 'Finalizado' }),
  peca({ id: 'e', veiculacao_iso: '2026-11-30' }),
  peca({ id: 'f', veiculacao_iso: '2026-12-20', clientes: ['VOA', 'Gonzalez'] }),
  sol({ id: 's', conclusao_iso: '2026-12-01' }),                       // Impresso: fora do feed
  sol({ id: 't', conclusao_iso: '2026-12-01', formato: 'Card' }),      // de feed
  sol({ id: 'u', conclusao_iso: '2026-12-10', formato: '' }),          // sem etiqueta: entra
  sol({ id: 'v', conclusao_iso: '', prazo_iso: '2026-12-05', formato: 'Card' }),        // sem conclusão: só no modo Prazo
];

test('a grade vai de segunda a domingo e só tem as semanas com dia do mês', () => {
  const dez = M.grade(MES), fev = M.grade('2027-02'), mar = M.grade('2026-03');
  assert.deepEqual([dez.length, dez[0], dez.at(-1)], [5, ['', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'], ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '', '', '']]);
  assert.deepEqual([fev.length, fev[0][0], fev.at(-1).at(-1), mar.length, mar[0].filter(Boolean).length], [4, '2027-02-01', '2027-02-28', 6, 1]);
  assert.deepEqual([M.DIAS.join(' '), M.rotuloDoMes(MES), M.somarMes(MES, 1), M.somarMes('2026-01', -1), M.fichasQueCabem(4), M.fichasQueCabem(5), M.fichasQueCabem(6)], ['seg ter qua qui sex sáb dom', 'Dezembro de 2026', '2027-01', '2025-12', 4, 3, 2]);
});

test('os itens do mês: peças e solicitações de publicação, pela data do modo; os filtros que valem', () => {
  const f = (o = {}, extra) => ids(M.itensDoMes(base, MES, { ...R, ...o }, carteiraDe, extra));
  assert.equal(f(), 'a b c d f t u');
  assert.equal(f({ foraDoFeed: true }), 'a b c d f s t u');
  assert.equal(f({ modo: 'prazo' }), 'v');                              // as peças têm prazo em novembro
  assert.deepEqual([f({ carteira: 'ewerton' }), f({ pessoas: ['11'] }), f({ cliente: 'gonzalez' }), f({ soPendentes: true }), f({ status: 'Finalizado' })], ['c f', 'c', 'c f', 'a c f t u', 'b d']);
  assert.equal(f({ carteira: 'ewerton', cliente: 'Gonzalez' }, { semCarteira: true }), 'a b c d f t u');
  assert.equal(f({ cliente: 'Gonzalez' }, { semCliente: true }), 'a b c d f t u');
  assert.deepEqual([M.vaiProFeed({ formato: 'Carrossel' }), M.vaiProFeed({ formato: 'Fotografia' }), M.vaiProFeed({ formato: '' }), M.vaiProFeed({ formato: 'Reunião' })], [true, true, true, false]);
  // ACIDENTE CORRIGIDO: a conta de "fora do feed" é do mês à vista.
  assert.deepEqual([M.foraDoFeedNoMes([...base, sol({ conclusao_iso: '2026-11-10' })], MES, R, carteiraDe), M.textoForaDoFeed(1, false), M.textoForaDoFeed(2, false), M.textoForaDoFeed(2, true)], [1, '1 solicitação · não vai para o feed', '2 solicitações · não vão para o feed', '2 solicitações · aparecendo no mês']);
});

test('o dia: prontas, vencidas, a ordem das fichas e os textos', () => {
  const dias = M.diasDoMes(M.itensDoMes(base, MES, R, carteiraDe), MES, 'veiculacao', HOJE);
  const d1 = dias.get('2026-12-01'), d2 = dias.get('2026-12-02'), d3 = dias.get(HOJE), d4 = dias.get('2026-12-04');
  assert.deepEqual([d1.total, d1.abertas, d1.venceu, d1.conta, d1.fala], [2, 2, true, '2 vencidas', '1 de dezembro: 2 vencidas de 2']);
  assert.deepEqual([d2.venceu, d2.conta, d2.pct], [false, '1 / 1 pronta', 100]);
  assert.deepEqual([d3.hoje, d3.conta, d3.fala, ids(d3.itens)], [true, '1 / 2 prontas', '3 de dezembro, hoje: 1 de 2 prontas', 'a b']); // aberta antes da concluída
  assert.deepEqual([d4.total, d4.conta, d4.fala], [0, '', '4 de dezembro: sem peças, cadastrar neste dia']);
  assert.equal(ids(M.diasDoMes([peca({ id: 'z', clientes: ['Zeta'] }), peca({ id: 'y', clientes: ['Alfa'], nome: 'B' }), peca({ id: 'x', clientes: ['Alfa'], nome: 'A' })], MES, 'veiculacao', HOJE).get(HOJE).itens), 'x y z');
  assert.deepEqual([M.maisDoDia(5, 3), M.maisDoDia(4, 3), M.maisDoDia(3, 3)], [{ texto: '+2 peças', dica: 'Ver as 5 peças deste dia' }, { texto: '+1 peça', dica: 'Ver as 4 peças deste dia' }, null]);
  assert.equal(M.dicaDaFicha(base[0]), 'VOA · Card - Peça 1 · Pode Fazer · Ana. Clique para abrir, arraste para mudar a data'.replace('Peça 1', base[0].nome.replace('Card - ', '')));
  assert.deepEqual([M.dicaDaFicha(peca({ clientes: [], responsaveis: [], nome: '', status: '' })), M.resumoDoDia([base[0], base[6], base[7]]), M.resumoDoDia([base[0]])], ['Sem cliente · Sem título · Sem status · Sem responsável. Clique para abrir, arraste para mudar a data', '1 conteúdo · 2 solicitações', '1 conteúdo']);
});

test('o resumo do mês, o cartão laranja, as carteiras e a lista de clientes', () => {
  const itens = M.itensDoMes(base, MES, R, carteiraDe), r = M.resumoDoMes(M.diasDoMes(itens, MES, 'veiculacao', HOJE), MES);
  assert.deepEqual([r.total, r.prontas, r.vencidas, r.primeiroVencido, r.linha, r.cabeca], [7, 2, 2, '2026-12-01', 'dezembro de 2026 · 7 peças · 2 prontas · 2 vencidas do dia 1', 'Dezembro de 2026 · 7 peças']);
  assert.deepEqual(r.laranja, { numero: 2, titulo: 'vencidas do dia 1 de dezembro', apoio: 'Em vermelho, o dia ainda tem peça aberta.', botoes: ['Ver as 2', 'Dia mais antigo'] });
  const varios = M.resumoDoMes(M.diasDoMes([peca({ veiculacao_iso: '2026-12-01' }), peca({ veiculacao_iso: '2026-12-02' })], MES, 'veiculacao', HOJE), MES);
  assert.equal(varios.laranja.titulo, 'vencidas de 1 a 2 de dezembro');
  const semVencida = M.resumoDoMes(M.diasDoMes([peca({ status: 'Finalizado' }), peca({ veiculacao_iso: '2026-12-09' })], MES, 'veiculacao', HOJE), MES), vazio = M.resumoDoMes(M.diasDoMes([], MES, 'veiculacao', HOJE), MES);
  assert.deepEqual([semVencida.laranja, vazio.laranja, vazio.linha], [{ numero: 1, titulo: 'de 2 peças prontas em dezembro', apoio: 'Nenhum dia para trás com peça aberta.', botoes: ['Cadastrar'] }, { numero: null, titulo: 'Nenhuma peça em dezembro', apoio: 'Clique em um dia para cadastrar.', botoes: ['Cadastrar'] }, 'dezembro de 2026 · 0 peças · 0 prontas']);
  const semCarteira = M.itensDoMes(base, MES, { ...R, carteira: 'ewerton', cliente: 'VOA' }, carteiraDe, { semCarteira: true });
  assert.deepEqual(M.carteirasDoMes(semCarteira, carteiraDe).map((c) => [c.nome, c.n, c.pct]), [['Todos', 7, 100], ['Viniceta', 5, 71], ['Galeguinho', 2, 29]]);
  assert.deepEqual([M.rotuloDoRecorte('', 'all'), M.rotuloDoRecorte('', 'vinicius'), M.rotuloDoRecorte('VOA', 'ewerton')], ['Todos os clientes', 'Clientes de Viniceta', 'VOA']);
  assert.deepEqual(M.clientesDoMes(itens), [{ nome: 'Alfa', n: 1 }, { nome: 'Gonzalez', n: 2 }, { nome: 'VOA', n: 5 }]);
});
