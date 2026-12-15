// O relatório do mês do cliente no v3 (v3/src/regras/relatorioDoMes.ts), com a conta oficial do sistema atual.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../v3/src/regras/relatorioDoMes.ts';

const p = (id, o = {}) => ({ id, nome: `Peça ${id}`, cliente: 'Hellen Modas', clientes: ['Hellen Modas'], formato: 'Card', status: 'Pode Fazer', veiculacao_iso: '2026-12-05', prazo_iso: '2026-12-03', status_updated_at: '2026-12-04T12:00:00Z', origem: 'conteudo', ...o });
const pecas = [p('1', { status: 'Finalizado' }), p('2', { status: 'Finalizado', status_updated_at: '2026-12-09T12:00:00Z', formato: 'Reels' }), p('3', { status: 'Falta Info' }), p('4', { veiculacao_iso: '2026-11-30' }), p('5', { origem: 'solicitacao' }), p('6', { status: 'Segurar Post', veiculacao_iso: '2026-12-20' }), p('7', { cliente: 'Outro', clientes: ['Outro'] })];

test('relatório do mês: o mês que abre, a conta e a situação que o cliente lê', () => {
  assert.equal(R.mesPadrao('2026-12-10'), '2026-11'); assert.equal(R.mesPadrao('2026-12-11'), '2026-12'); assert.equal(R.mesPadrao('2026-01-05'), '2025-12'); assert.equal(R.outroMes('2026-12', 1), '2027-01'); assert.equal(R.nomeDoMes('2026-12'), 'Dezembro de 2026');
  const r = R.resumo(pecas, 'hellen modas', '2026-12', '2026-12-11'); assert.deepEqual([r.total, r.entregues, r.abertas, r.noPrazoPct], [4, 2, 2, 50], 'só conteúdo do cliente com data no mês');
  const F = R.folha(r); assert.deepEqual(F.numeros.map((x) => `${x.valor} ${x.rotulo}`), ['4 peças no mês', '2 entregues', '50% no prazo', '2 em andamento']); assert.equal(F.notaDoPrazo, 'No prazo = entregue até a data de veiculação. 1 no prazo, 1 depois.'); assert.deepEqual(F.formatos, [['Card', '3', '1'], ['Reels', '1', '1']]); assert.equal(F.equilibrio, null);
  assert.deepEqual(F.pecas.map((x) => x.situacao), ['Entregue', 'Entregue após a data', 'Aguardando o cliente', 'Pausada']); assert.equal(F.pecas[0].data, '05/12');
  const vazio = R.folha(R.resumo([], 'Hellen', '2026-12', '2026-12-11')); assert.equal(vazio.vazio, 'Nenhum conteúdo com data neste mês.'); assert.equal(vazio.notaDoPrazo, ''); assert.equal(vazio.numeros[2].valor, '–');
});

test('relatório do mês: o rascunho do head e o documento', () => {
  assert.equal(R.chaveDoRascunho('Hellen Modas Ltda.', '2026-12'), 'vybe.relatorio.v1.hellen modas ltda.2026-12', 'a mesma chave do sistema atual');
  assert.deepEqual(R.lerRascunho('{"investido":"R$ 500","x":3}'), { investido: 'R$ 500' }); assert.deepEqual(R.lerRascunho('{quebrado'), {}); assert.deepEqual(R.lerRascunho(null), {}); assert.deepEqual(R.lerRascunho('[1]'), {});
  assert.equal(R.paraGuardar({ investido: ' ', destaques: '' }), '', 'tudo vazio apaga'); assert.equal(R.paraGuardar({ investido: 'R$ 500', alcance: '' }), '{"investido":"R$ 500"}'); assert.equal(JSON.parse(R.paraGuardar({ destaques: 'a'.repeat(5000) })).destaques.length, 4000);
  const r = R.resumo(pecas, 'Hellen Modas', '2026-12', '2026-12-11'), d = R.documento(r, 'Hellen Modas', { investido: 'R$ 500', destaques: 'Reels <b>bombou</b>' }, '2026-12-11');
  assert.match(d, /^<!doctype html>/); assert.match(d, /<h1>Hellen Modas<\/h1>/); assert.match(d, /Dezembro de 2026/); assert.match(d, /<b>R\$ 500<\/b><span>Investido<\/span>/); assert.match(d, /Reels &lt;b&gt;bombou&lt;\/b&gt;/, 'o que o head escreve sai como texto'); assert.doesNotMatch(d, /Próximos passos/, 'bloco vazio não sai'); assert.doesNotMatch(d, /Alcance/); assert.match(d, /gerado pelo Vybe OS em 11\/12\/2026/);
  assert.doesNotMatch(R.documento(r, 'Hellen Modas', {}, '2026-12-11'), /Anúncios/);
});

test('relatório do mês: o objetivo de cada peça vem do módulo Conteúdo, e o equilíbrio aparece', () => {
  const r = R.resumo(pecas, 'Hellen Modas', '2026-12', '2026-12-11', { 1: 'Atração', 2: 'Atração', 3: 'Conversão' }), F = R.folha(r);
  assert.deepEqual(F.equilibrio.itens.map((i) => i.texto), ['67% Atração · 2 peças', '33% Conversão · 1 peça']); assert.equal(F.equilibrio.semObjetivo, '1 peça sem objetivo marcado.'); assert.equal(F.comObjetivo, true);
  assert.deepEqual(F.pecas.map((p) => p.objetivo), ['Atração', 'Atração', 'Conversão', '']);
  const d = R.documento(r, 'Hellen Modas', {}, '2026-12-11'); assert.match(d, /Equilíbrio do conteúdo/); assert.match(d, /<th>Objetivo<\/th>/);
  assert.doesNotMatch(R.documento(R.resumo(pecas, 'Hellen Modas', '2026-12', '2026-12-11'), 'Hellen Modas', {}, '2026-12-11'), /<th>Objetivo<\/th>/);
});
