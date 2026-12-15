// A tranca das áreas no v3 (v3/src/regras/casca.ts): o endereço digitado à mão também respeita quem pode ver.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rotaTrancada, avisoDaTranca } from '../v3/src/regras/casca.ts';

const MENU = [{ id: 'hoje' }, { id: 'setor:financas', sub: [{ id: 'fin_hoje' }, { id: 'fin_movimento' }] }, { id: 'setor:comercial', sub: [{ id: 'funil' }, { id: 'orcamentos' }] }, { id: 'setor:gestao', sub: [{ id: 'gestao' }, { id: 'ai-usage' }, { id: 'automacoes' }] }, { id: 'setor:midia', sub: [{ id: 'midia' }] }, { id: 'agentes' }, { id: 'setor:pessoas', sub: [{ id: 'rh' }, { id: 'recrutamento' }] }, { id: 'loja' }];
const dono = { dono: true, amplo: true }, coord = { dono: false, amplo: true }, equipe = { dono: false, amplo: false };

test('tranca: a própria conta abre para todos (trocar a senha), mesmo com a Gestão trancada', () => {
  const menu = [{ id: 'setor:gestao', sub: [{ id: 'gestao' }, { id: 'conta' }] }];
  for (const a of [dono, coord, equipe]) assert.equal(rotaTrancada('conta', a, menu), '');
  assert.equal(rotaTrancada('gestao', equipe, menu), 'gestao');
});

test('tranca: a rota e o setor de onde ela vem, para dono, coordenação e equipe', () => {
  for (const r of ['hoje', 'fin_hoje', 'funil', 'ai-usage', 'midia', 'agentes', 'recrutamento', 'loja', 'rota-que-nao-existe']) assert.equal(rotaTrancada(r, dono, MENU), '', r);
  assert.equal(rotaTrancada('fin_hoje', coord, MENU), 'donos'); assert.equal(rotaTrancada('fin_movimento', coord, MENU), 'donos'); assert.equal(rotaTrancada('midia', coord, MENU), 'donos'); assert.equal(rotaTrancada('ai-usage', coord, MENU), 'donos');
  for (const r of ['funil', 'orcamentos', 'gestao', 'automacoes', 'agentes', 'recrutamento']) assert.equal(rotaTrancada(r, coord, MENU), '', r);
  for (const r of ['funil', 'orcamentos', 'gestao', 'automacoes', 'agentes', 'recrutamento']) assert.equal(rotaTrancada(r, equipe, MENU), 'gestao', r);
  assert.equal(rotaTrancada('fin_hoje', equipe, MENU), 'donos'); for (const r of ['hoje', 'rh', 'loja']) assert.equal(rotaTrancada(r, equipe, MENU), '', r);
  assert.equal(avisoDaTranca('donos'), 'Esta área é só dos donos.'); assert.equal(avisoDaTranca('gestao'), 'Esta área é dos donos e da coordenação.');
});
