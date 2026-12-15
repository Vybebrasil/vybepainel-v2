import test from 'node:test';
import assert from 'node:assert/strict';
import { briefingEmSecoes, textoDaSecao, trechos } from '../v3/src/regras/briefing.ts';

test('briefing: títulos, pares, itens e subtítulos viram seções', () => {
  const s = briefingEmSecoes('🎯 1. O CORAÇÃO DO PEDIDO\nObjetivo: vender mais\nPrazo: 07/09 | Formato: Card\n\nTelas:\n- Slide 1: abre\n- solto');
  assert.equal(s.length, 1); assert.equal(s[0].titulo, 'O CORAÇÃO DO PEDIDO');
  assert.deepEqual(s[0].linhas.map((l) => l.tipo), ['par', 'par', 'par', 'subtitulo', 'item', 'item']);
});
test('briefing: o texto da arte sai como foi escrito, e cerca sem par não engole o resto', () => {
  const s = briefingEmSecoes('LEGENDA\noi\n```text\nCHECKLIST PARA O\nDIA DO ATENDIMENTO\n```\nfim');
  assert.equal(s.length, 1); assert.equal(s[0].linhas[1].valor, 'CHECKLIST PARA O\nDIA DO ATENDIMENTO');
  assert.equal(textoDaSecao(s[0]), 'LEGENDA\noi\nCHECKLIST PARA O\nDIA DO ATENDIMENTO\nfim');
  assert.equal(briefingEmSecoes('```\nabc')[0].linhas[0].valor, 'abc');
});
test('briefing: nada do texto se perde e o endereço vira link', () => {
  const longo = Array.from({ length: 60 }, (_, i) => `linha ${i} do briefing`).join('\n');
  assert.equal(briefingEmSecoes(longo)[0].linhas.length, 60);
  assert.equal(briefingEmSecoes('https://exemplo.com/a')[0].linhas[0].valor, 'https://exemplo.com/a');
  assert.deepEqual(trechos('veja https://exemplo.com/a.'), [{ texto: 'veja ' }, { texto: 'https://exemplo.com/a', link: 'https://exemplo.com/a' }, { texto: '.' }]);
  assert.deepEqual(briefingEmSecoes(''), []);
});
