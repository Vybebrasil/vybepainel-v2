// A Direção de arte (v3/src/regras/direcao.ts): o que é só da tela do dock, do inventário v3/inventario/direcao-de-arte.md §3.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../v3/src/regras/direcao.ts';
import { montarCriacao } from '../v3/src/regras/criacao.ts';
import { filaDecidir } from '../v3/src/regras/portoes.ts';
import { PESSOAS as P } from '../v3/src/regras/equipes.ts';

const HOJE = '2026-12-10';
const ap = (o = {}) => ({ id: '1', ref: 'vybe:1', quadro: 'producao', titulo: 'Card - Promoção', formato: 'Card', status: 'Para aprovação', etapa: 'interna', cliente: 'VOA, Zeta', horas: 5, heads: [{ id: '10', nome: 'Vinícius Lima' }, { id: '11', nome: 'Ewerton' }], veiculacao: '2026-12-12', prazo: '2026-12-05', ...o });
let n = 0;
const peca = (o = {}) => ({ id: `p${++n}`, nome: `Card ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: 'Design', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '', prazo_iso: '2026-12-20', veiculacao_iso: '2026-12-22', responsavel_ids: [P.BEATRIZ], responsaveis: ['Beatriz Souza'], tem_briefing: true, origem: 'conteudo', ...o });
const PESSOAS = [{ id: P.DEIVID, nome: 'Deivid Alves' }, { id: P.BEATRIZ, nome: 'Beatriz Souza' }, { id: P.RERISTON, nome: 'Reriston Dias' }];

test('o topo, a espera, a origem e o cartão da primeira da fila', () => {
  assert.deepEqual([D.subtitulo('quinta, 10 dez', 1, 1), D.subtitulo('quinta, 10 dez', 3, 12)], ['quinta, 10 dez · 1 espera revisão · 1 peça aberta no time', 'quinta, 10 dez · 3 esperam revisão · 12 peças abertas no time']);
  assert.deepEqual([D.esperaDaArte(0), D.esperaDaArte(5), D.esperaDaArte(30), D.esperaDaArte(72), D.esperaDaArte(undefined)], [{ texto: 'chegou agora', tom: '' }, { texto: 'há 5 h', tom: '' }, { texto: 'parada há 30 h', tom: 'perigo' }, { texto: 'parada há 3 d', tom: 'perigo' }, { texto: 'chegou agora', tom: '' }]);
  const [x] = filaDecidir([ap()], []), [daDemanda] = filaDecidir([ap({ quadro: 'demandas' })], [peca({ id: 'vybe:1', origem: 'solicitacao', status: 'Para aprovação' })]), [carregada] = filaDecidir([ap()], [peca({ id: 'vybe:1', status: 'Para aprovação' })]);
  assert.deepEqual([D.origemDaArte(x, HOJE, undefined, true), D.origemDaArte(x, HOJE, null, false), D.origemDaArte(x, HOJE, undefined, false), D.origemDaArte(x, HOJE, { thumb: 'x' }, false), D.headsDe(x), D.headsDe(filaDecidir([ap({ heads: [] })], [])[0]), D.abreNaLista(x), D.abreNaLista(daDemanda), D.abreNaLista(carregada)],
    ['buscando a prévia', 'sem arquivo anexado', 'sem arquivo anexado', 'veicula sábado', 'head Vinícius, Ewerton', '', true, true, false]);
  assert.deepEqual(D.cartaoDaPrimeira([x, x], HOJE), { rotulo: 'Danilo · a primeira da fila, 1 de 2', numero: '5 h', titulo: 'esperando o seu parecer', apoio: 'Card de VOA, Promoção. Passou do prazo de ouro.' });
  const nova = D.cartaoDaPrimeira(filaDecidir([ap({ horas: 0, prazo: null, formato: '' })], []), HOJE), velha = D.cartaoDaPrimeira(filaDecidir([ap({ horas: 96, prazo: '2026-12-11' })], []), HOJE);
  assert.deepEqual([nova.rotulo, nova.numero, nova.titulo, nova.apoio, velha.numero, velha.apoio, D.cartaoDaPrimeira([], HOJE)], ['Danilo · a primeira da fila', '', 'Chegou agora para o seu parecer', 'Peça de VOA, Card - Promoção. Veicula sábado.', '4 d', 'Card de VOA, Promoção. Veicula sábado.', null]);
});

test('o time em tabela e o pé De olho', () => {
  const pecas = [peca({ prazo_iso: '2026-11-25', veiculacao_iso: '2026-12-01' }), peca({ veiculacao_iso: HOJE }), peca({ status: 'Ag. Aprovação Cliente' }), peca({ status: 'Alteração', responsavel_ids: [P.RERISTON], responsaveis: ['Reriston Dias'], formato: 'Reels' }), peca({ status: 'Para aprovação', responsavel_ids: [P.DEIVID], responsaveis: ['Deivid Alves'] })];
  const C = montarCriacao(pecas, PESSOAS, HOJE), linhas = D.linhasDoTime(C);
  assert.equal(linhas.length, C.porPessoa.length);
  const bia = linhas.find((l) => l.nome === 'Beatriz');
  assert.deepEqual([bia.papel, bia.abertas, bia.venceram, bia.limite > 0, ['perigo', 'alerta', 'pronto'].includes(bia.tom), bia.largura <= 100], ['Designer', 3, 1, true, true, true]);
  assert.equal(D.cabecaDoTime(C), `${C.itens.length} em aberto, ${C.deHoje.length} para hoje`);
  assert.equal(D.emAprovacaoDoCliente(C), 1);
  const olho = D.deOlho(C, 2);
  assert.deepEqual([olho.map((o) => o.texto), olho.map((o) => o.ir || ''), olho[0].tom, D.deOlho(C, 1)[0].texto, D.deOlho(C, 0)[0].tom],
    [['2 esperam revisão', `${C.ajuste.length} em ajuste`, `${C.atrasadas.length} ${C.atrasadas.length === 1 ? 'venceu' : 'venceram'}`, '1 em aprovação do cliente'], ['conteudo', 'demandas', '', ''], 'perigo', '1 espera revisão', '']);
  assert.deepEqual(D.linhasDoTime(montarCriacao([], PESSOAS, HOJE)).map((l) => [l.abertas, l.carga, l.largura, l.tom]), PESSOAS.map(() => [0, 0, 0, 'pronto']));
  assert.deepEqual(D.linhasDoTime(montarCriacao([], [], HOJE)), []);
});
