// O quarto da Minha sala no v3 (v3/src/regras/quarto.ts): posição em ladrilhos, bloqueios e o caminho.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as Q from '../v3/src/regras/quarto.ts';

test('quarto: a posição da presença vira ladrilho e volta; a sala e os bloqueios', () => {
  for (const t of [0, 3, 7]) assert.equal(Math.round(Q.paraLadrilho(Q.paraPorcentagem(t))), t); assert.equal(Q.paraPorcentagem(-5), 6); assert.equal(Q.paraPorcentagem(999), 94); assert.equal(Math.round(Q.paraLadrilho(50)), 40);
  const itens = [['sofa', 1, 1, 2], ['mesa', 4, 4, 0], ['tapete', 0, 6, 0], ['quadro', 0, 0, 4], ['vybeimg_3', 2, 0, 4], ['desconhecido', 6, 6, 0]];
  const base = { mapa: { camadas: { 'sala-1': { itens, em: '2026-11-01T00:00:00Z' }, 'sala-2': { itens, em: '2026-01-01T00:00:00Z' } } } };
  const A = Q.quartoDe(base, 'sala-1', 'Sala do Paulo'); assert.equal(A.w, 8); assert.equal(A.itens.length, 6); assert.equal(A.nota, ''); assert.equal(Q.quartoDe(base, 'sala-2', '').itens.length, 0, 'camada de antes da planta atual não vale'); assert.match(Q.quartoDe(null, 'sala-9', '').nota, /aparece vazia/); assert.equal(Q.quartoDe(null, 'sala-9', '').nome, 'Sala');
  assert.deepEqual(Q.entrada(), { x: 3, y: 7 });
  const fisica = { sofa: [2, 1], mesa: [0, 1], tapete: [1, 0], quadro: [16, 0], vybeimg_3: [0, 0] }, pegada = (c, d) => (c === 'mesa' ? { w: 2, h: 1 } : { w: 1, h: 1 });
  assert.deepEqual([...Q.bloqueados(itens, fisica, pegada)].sort(), ['4,4', '5,4'], 'só o que não se pisa nem se senta, pelo tamanho; parede, imagem e móvel sem ficha não bloqueiam');
  assert.deepEqual([...Q.bloqueados(itens, fisica, () => { throw new Error('sem medida'); })], ['4,4']);
});

test('quarto: o caminho por ladrilhos, o teclado e quem está na sala', () => {
  const C = { w: 5, h: 5, bloqueado: new Set(['1,0', '1,1', '1,2', '1,3']), ocupado: new Set(['4,4']) };
  const R = Q.caminho({ x: 0, y: 0 }, { x: 2, y: 0 }, C); assert.equal(R.aviso, ''); assert.equal(R.passos.length, 10, 'contorna a fileira de móveis'); assert.deepEqual(R.passos[R.passos.length - 1], { x: 2, y: 0 });
  for (let i = 1; i < R.passos.length; i++) assert.equal(Math.abs(R.passos[i].x - R.passos[i - 1].x) + Math.abs(R.passos[i].y - R.passos[i - 1].y), 1, 'um ladrilho por passo, sem diagonal');
  assert.deepEqual(Q.caminho({ x: 0, y: 0 }, { x: 0.6, y: 2.9 }, C).passos, [{ x: 0, y: 1 }, { x: 0, y: 2 }], 'o clique cai no ladrilho que o contém');
  assert.equal(Q.caminho({ x: 0, y: 0 }, { x: 1, y: 1 }, C).aviso, 'Aí tem um móvel: clique no chão ao lado dele.'); assert.equal(Q.caminho({ x: 0, y: 0 }, { x: 4, y: 4 }, C).aviso, 'Esse lugar está ocupado: clique num ladrilho ao lado.'); assert.equal(Q.caminho({ x: 0, y: 0 }, { x: 9, y: 0 }, C).aviso, 'Aí não se anda: clique no piso da sala.'); assert.deepEqual(Q.caminho({ x: 2, y: 2 }, { x: 2, y: 2 }, C), { passos: [], aviso: '' });
  const fechado = { ...C, bloqueado: new Set([...C.bloqueado, '1,4']) }; assert.equal(Q.caminho({ x: 0, y: 0 }, { x: 3, y: 3 }, fechado).aviso, 'Não dá para chegar aí: há móvel ou alguém no caminho.');
  assert.deepEqual(Q.passoDaTecla('s', { x: 0, y: 0 }, C), { x: 0, y: 1 }); assert.deepEqual(Q.passoDaTecla('ArrowDown', { x: 0, y: 0 }, C), { x: 0, y: 1 }); assert.equal(Q.passoDaTecla('d', { x: 0, y: 0 }, C), null, 'móvel'); assert.equal(Q.passoDaTecla('w', { x: 0, y: 0 }, C), null, 'borda'); assert.equal(Q.passoDaTecla('x', { x: 0, y: 0 }, C), null); assert.ok(Q.ehTeclaDeAndar('A')); assert.ok(!Q.ehTeclaDeAndar('Enter'));
  const on = [{ id: '1', nome: 'Paulo Martins', zona: 'sala-1', x: 50, y: 50, perfil: { figura: 'hr-1' } }, { id: '2', nome: 'Bia Souza', zona: 'sala-1', x: Q.paraPorcentagem(2), y: Q.paraPorcentagem(5) }, { id: '3', nome: 'Rui', zona: 'cafe' }];
  const G = Q.gente(on, 'sala-1', '1', { x: 3, y: 7 }); assert.deepEqual(G.map((p) => [p.nome, p.x, p.y, p.eu]), [['Você', 3, 7, true], ['Bia Souza', 2, 5, false]]); assert.equal(G[0].figura, 'hr-1'); assert.deepEqual(Q.gente(on, 'sala-1', '9', null).map((p) => [p.x, p.y]), [[7, 7], [2, 5]], 'posição padrão (50%) cai dentro da sala');
  assert.deepEqual([...Q.ocupados(G)], ['2,5']);
});
