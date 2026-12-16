// A coluna Bruto das listas (v3/src/regras/peca.ts, situacaoDoBruto).
import test from 'node:test';
import assert from 'node:assert/strict';
import { situacaoDoBruto } from '../v3/src/regras/peca.ts';

test('o aviso de falta só aparece em vídeo e foto que ainda vão ser produzidos', () => {
  const s = (formato, status, material_bruto) => situacaoDoBruto({ formato, status, material_bruto });
  assert.equal(s('Reels', 'Pode Fazer', 'https://drive.google.com/x'), 'tem');
  assert.equal(s('Reels', 'Pode Fazer', ''), 'falta');
  assert.equal(s('Fotografia', 'Em andamento', ''), 'falta');
  assert.equal(s('Card', 'Pode Fazer', ''), 'opcional');
  assert.equal(s('Reels', 'Para aprovação', ''), 'opcional');
  assert.equal(s('Reels', 'Finalizado', ''), 'opcional');
  assert.equal(s('Reels', 'Pode Fazer', null), 'opcional');
});
