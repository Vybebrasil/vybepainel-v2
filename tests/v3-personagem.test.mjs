import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../v3/src/regras/personagem.ts';
const c = JSON.parse(readFileSync(new URL('../assets/escritorio/habbo/figuras.json', import.meta.url), 'utf8'));
const ACEITA = /^[a-z]{2}-\d{1,5}(-\d{1,5}){0,2}(\.[a-z]{2}-\d{1,5}(-\d{1,5}){0,2}){0,15}$/;
const M = 'hd-180-1.hr-828-61.ch-255-1408.lg-280-110.sh-305-62';

test('personagem: lê e escreve a figura sem mudar o que a pessoa já usa', () => {
  assert.equal(P.escreverFigura(c, P.lerFigura(c, M)), M); assert.equal(P.lerFigura(c, M).g, 'M'); assert.equal(P.lerFigura(c, 'hd-600-1.ch-665-1').g, 'F');
  assert.match(P.escreverFigura(c, P.lerFigura(c, '')), ACEITA, 'sem figura abre o padrão'); assert.match(P.escreverFigura(c, P.lerFigura(c, 'hd-180.hr-828')), /hr-828-61/, 'peça sem cor ganha cor');
});

test('personagem: toda peça do catálogo vestida gera figura que o servidor aceita', () => {
  for (const g of ['M', 'F']) { const f = P.trocarCorpo(c, P.lerFigura(c, M), g); assert.equal(f.g, g); for (const { t } of P.TIPOS) for (const s of c.tipos[t].s) if (P.serve(s, g)) assert.match(P.escreverFigura(c, P.vestir(c, f, t, s[0])), ACEITA, `${t}-${s[0]}`); }
  const f = P.lerFigura(c, M); assert.ok(P.vestir(c, f, 'hd', null).partes.hd, 'rosto não sai'); assert.equal(P.vestir(c, f, 'sh', null).partes.sh, undefined); assert.ok(f.partes.sh, 'não mexe na original');
  assert.equal(P.pintar(f, 'ch', 0, 92).partes.ch.cores[0], 92); assert.equal(P.pintar(f, 'ha', 0, 92), f);
});

test('personagem: preço, o que falta, tirar e sortear', () => {
  const r = { ativo: true, faixas: { comum: { nome: 'Comum', preco: 25 }, raro: { nome: 'Raro', preco: 90 } }, pecas: { 'roupa:hd-180': ['comum', 0], 'roupa:hr-828': ['comum', 0], 'roupa:ha-1010': ['raro', null] }, meus: ['roupa:ea-1404'] }, pode = P.livre(r, M);
  assert.equal(P.preco(r, 'roupa:ha-1010'), 90); assert.equal(P.preco(r, 'roupa:ha-3026'), 25); assert.equal(P.preco({ ativo: false }, 'roupa:ha-3026'), 0);
  let f = P.vestir(c, P.vestir(c, P.lerFigura(c, M), 'ha', 1010), 'ea', 1404); assert.deepEqual(P.faltam(f, r, pode), [{ classe: 'roupa:ha-1010', preco: 90 }]);
  assert.equal(P.semFaltas(c, f, r, M).partes.ha, undefined); assert.ok(P.semFaltas(c, f, r, M).partes.ea); f = P.vestir(c, f, 'ch', 3001); assert.equal(P.semFaltas(c, f, r, M).partes.ch.id, 255, 'volta a camisa salva');
  for (let i = 0; i < 50; i++) assert.deepEqual(P.faltam(P.sortear(c, P.lerFigura(c, M), pode), r, pode), [], 'o Aleatório não cobra'); assert.equal(P.pecasDoTipo(c, 'ea', 'M', pode, true).length, 1); assert.deepEqual(P.minhasPecas(c, r, 'M'), [{ t: 'ea', id: 1404 }]);
});

test('personagem: skin mantém o rosto, visuais guardados, o corpo do pedido e a foto', () => {
  const k = { chave: 'k', nome: 'Skin', classes: ['roupa:ch-3001'], visual: { M: 'hd-999-1.hr-1-1.ch-3001-92.lg-280-64' }, preco: 10, cheio: 12, faltam: 1 }, f = P.comKit(c, P.lerFigura(c, M), k); assert.deepEqual([f.partes.hd.id, f.partes.hr.id, f.partes.ch.id], [180, 828, 3001]);
  let l = []; for (let i = 1; i <= 7; i++) l = P.guardarLook(l, { figura: `hd-${i}-1` }); assert.equal(l.length, 5); assert.equal(P.guardarLook(l, { figura: 'hd-7-1', mao: '' }).length, 5, 'não repete');
  assert.deepEqual(P.corpoDoPerfil({ sala_piso: 'deck', figura: 'a' }, { figura: 'b', mao: '' }), { perfil: { sala_piso: 'deck', figura: 'b', mao: '' } }, 'a sala vai junto');
  assert.match(P.fotoDaRoupa(c, 'roupa:ch-6517'), /figure=.*ch-6517/); assert.equal(P.fotoDaRoupa(c, 'roupa:zz-1'), ''); assert.equal(P.nomeDaPeca('roupa:ch-6517'), 'Camisa 6517'); assert.match(P.reserva(P.imagem(M)), /habboassets/);
});

test('personagem: a skin entra no lugar das peças soltas só quando cobre exatamente o que falta', () => {
  const f = P.vestir(c, P.vestir(c, P.lerFigura(c, M), 'ch', 3001), 'ha', 1010), k = { chave: 'k', nome: 'Skin', classes: ['roupa:ch-3001', 'roupa:ha-1010'], preco: 40, cheio: 50, faltam: 2 }, r = { ativo: true, kits: [k] };
  assert.equal(P.kitDasFaltas(c, r, f, ['roupa:ch-3001', 'roupa:ha-1010'])?.chave, 'k'); assert.equal(P.kitDasFaltas(c, r, f, ['roupa:ch-3001']), null); assert.equal(P.kitDasFaltas(c, r, f, []), null);
});

test('personagem: quem nunca montou abre com o boneco que já aparece no mapa, sem conta para pagar', () => {
  const de = P.aparencia({ figura: '', roupa: 'laranja', cabelo: 'curto', pele: 'media' }), r = { ativo: true, faixas: { comum: { nome: 'Comum', preco: 10 } } }; assert.match(de, /ch-255-1408/);
  assert.deepEqual(P.faltam(P.lerFigura(c, de), r, P.livre(r, de)), []); assert.equal(P.aparencia({ figura: M }), M);
});
