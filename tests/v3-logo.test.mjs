// A logo do cliente no quadradinho branco do v3 (v3/src/regras/logo.ts, jeitoDaLogo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { jeitoDaLogo } from '../v3/src/regras/logo.ts';

const pontos = (n, cor) => Array.from({ length: n }, () => cor).flat();
const VAZIO = [0, 0, 0, 0], BRANCO = [255, 255, 255, 255], PRETO = [0, 0, 0, 255], LARANJA = [230, 90, 10, 255];

test('logo branca sobre transparente vira escura; com cor fica como é; quadrada e opaca ocupa tudo', () => {
  assert.equal(jeitoDaLogo(400, 400, [...pontos(60, VAZIO), ...pontos(40, BRANCO)]), 'clara');
  assert.equal(jeitoDaLogo(400, 400, [...pontos(60, VAZIO), ...pontos(20, BRANCO), ...pontos(20, LARANJA)]), 'solta');
  assert.equal(jeitoDaLogo(400, 400, [...pontos(60, VAZIO), ...pontos(34, BRANCO), ...pontos(6, LARANJA)]), 'mista');
  assert.equal(jeitoDaLogo(400, 400, [...pontos(50, PRETO), ...pontos(50, BRANCO)]), 'cheia');
  assert.equal(jeitoDaLogo(900, 300, pontos(100, LARANJA)), 'solta');
  assert.equal(jeitoDaLogo(400, 400, pontos(100, VAZIO)), 'solta');
});
