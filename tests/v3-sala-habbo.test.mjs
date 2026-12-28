// A sala com o desenho original do Habbo no v3: o motor empacotado e as contas de v3/src/regras/salaHabbo.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codigoDoMotor } from '../v3/motor-habbo.mjs';
import * as H from '../v3/src/regras/salaHabbo.ts';

const M = await import(`data:text/javascript;base64,${Buffer.from(codigoDoMotor('teste')).toString('base64')}`);
const itens = [['mesa', 1, 1, 2, 0, 0], ['copo', 1, 1, 2, 0, 1], ['cadeira', 5, 5, 4]];
const base = (em) => ({ mapa: { camadas: { 'sala-1': { itens, em } } } });

test('sala do Habbo: o acabamento do dono vira o ambiente; o que é inválido fica no padrão', () => {
  const p = H.ambienteDaSala(M, null, 'sala-1', 'Sala do Rui', { sala_piso: 'marmore', sala_parede: '#5aa9ff', sala_porta: 'direita', sala_espessura_parede: '1', sala_altura_parede: '3', sala_pisos: '1' + '0'.repeat(63) });
  assert.equal(p.nome, 'Sala do Rui'); assert.equal(p.piso, 'marmore'); assert.equal(p.cor, '#5aa9ff'); assert.equal(p.porta, 'direita'); assert.equal(p.espessuraParede, 2); assert.equal(p.alturaParedeFixa, 3); assert.equal(p.pintura.pisos.get('0,0'), 'madeira'); assert.equal(p.pintura.pisos.size, 1);
  const d = H.ambienteDaSala(M, null, 'sala-1', '', { sala_piso: 'nada', sala_parede: 'azul' }), molde = M.ESCRITORIO_PLANTA.ambientes.find((a) => a.id === 'sala-1'); assert.equal(d.piso, molde.piso); assert.equal(d.cor, molde.cor); assert.equal(d.x1 - d.x0, 8); assert.equal(d.alturaParedeFixa, -1); assert.equal(H.ambienteDaSala(M, null, 'cafe', '', {}), null);
});

test('sala do Habbo: móveis salvos; sem nada salvo ou de planta antiga, os que vêm com a sala', () => {
  const a = H.ambienteDaSala(M, null, 'sala-1', '', {}); assert.deepEqual(H.itensDaSala(M, base('2026-11-01T00:00:00Z'), 'sala-1', a), itens); assert.ok(H.itensDaSala(M, base('2026-01-01T00:00:00Z'), 'sala-1', a).length > 5); assert.ok(H.itensDaSala(M, null, 'sala-1', a).length > 5);
  assert.deepEqual(H.itensDaSala(M, { mapa: { camadas: { 'sala-1': { itens: [], em: '2026-11-01T00:00:00Z' } } } }, 'sala-1', a), [], 'quem esvaziou a sala continua com ela vazia');
  const P = H.plantaDaSala(M, null, a, itens); assert.deepEqual(P.moveis[1][6], { camada: 'sala-1', i: 1 }); assert.ok(P.entrada.y < 8);
});

test('sala do Habbo: pousar em cima, levar junto, girar e pendurar', () => {
  const movel = (classe, x, y, i, altura = 0) => ({ classe, x, y, altura, dim: { x: 1, y: 1, z: 1 }, origem: { camada: 'sala-1', i } }), F = { mapaFisica: (c) => ({ poe: c === 'mesa', senta: c === 'cadeira' }), mapaTopoMovel: (m) => (m.altura || 0) + 1 };
  const em = (x, y) => [movel('mesa', 1, 1, 0), movel('cadeira', 5, 5, 2)].filter((m) => m.x === x && m.y === y), um = { w: 1, h: 1 };
  assert.equal(H.pouso(F, em, 'copo', 1, 1, um, 'sala-1', new Set()), 1); assert.equal(H.pouso(F, em, 'copo', 1, 1, um, 'sala-1', new Set([0])), 0, 'a própria peça não conta'); assert.equal(H.pouso(F, em, 'copo', 5, 5, um, 'sala-1', new Set()), 0, 'cadeira não aceita nada em cima'); assert.equal(H.pouso(F, em, 'copo', 3, 3, um, 'sala-1', new Set()), 0);
  const junto = H.emCimaDe(itens, 0, um, () => false); assert.deepEqual(junto, [1]); assert.deepEqual(H.moverItem(itens, 0, { x: 3, y: 2 }, junto).map((i) => [i[1], i[2]]), [[3, 2], [3, 2], [5, 5]]); assert.equal(itens[0][1], 1, 'a lista de antes não muda');
  assert.deepEqual(H.moverItem(itens, 2, { x: 0, y: 0, altura: 1 })[2], ['cadeira', 0, 0, 4, 0, 1]);
  assert.equal(H.proximaDirecao(2, [4, 2]), 4); assert.equal(H.proximaDirecao(4, [4, 2]), 2); assert.equal(H.proximaDirecao(2, [2]), null);
  assert.deepEqual(H.encaixar(7, -2, { w: 2, h: 1 }, { w: 8, h: 8 }), { x: 6, y: 0 }); assert.ok(!H.cabe(7, 0, { w: 2, h: 1 }, { w: 8, h: 8 }));
  const D = [[0, 0, 8, 0], [0, 0, 0, 8], Object.assign([0, 8, 3, 8], { baixa: true })]; assert.equal(H.lugarNaParede(D, 3, 0, 3.5, 0.2).dir, 4); assert.equal(H.lugarNaParede(D, 0, 3, 0.2, 3.5).dir, 2); assert.equal(H.lugarNaParede(D, 3, 3, 3.5, 3.5), null);
  assert.deepEqual(H.ladrilhoNoTampo(0.2, 0.3, movel('mesa', 1, 1, 0), 1), { x: 1, y: 1 }); assert.deepEqual(H.ladrilhoNoTampo(2.7, 3.1, null, 0), { x: 2, y: 3 });
});
