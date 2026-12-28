// Loja no v3 (v3/src/regras/loja.ts): o estado de cada móvel, a grade, comprar, o inventário, vender e a carteira.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../v3/src/regras/loja.ts';

const cat = [{ classe: 'shelves_norja', nome: 'Beige Bookcase', categoria: 'Estantes' }, { classe: 'sofa_raro', nome: 'Rare Sofa', categoria: 'Cadeiras e sofás' }, { classe: 'trono', nome: 'Throne', categoria: 'Cadeiras e sofás' }, { classe: 'trofeu', nome: 'Trophy', categoria: 'Troféus' }, { classe: 'piso', nome: 'Floor', categoria: 'Pisos do acervo' }, { classe: 'lustre', nome: 'Chandelier', categoria: 'Luzes' }, { classe: 'esgotado', nome: 'Sold Out', categoria: 'Luzes' }];
const eco = { disponivel: true, saldo: 100, preco: 25, essenciais: ['piso'], inventario: [{ classe: 'shelves_norja', quantidade: 3 }, { classe: 'sofa_raro', quantidade: 1 }, { classe: 'piso', quantidade: 9 }, { classe: 'roupa:x', quantidade: 1 }, { classe: 'trofeu', quantidade: 1 }], vendiveis: { shelves_norja: [[2, 25], [1, 30]] },
  loja: { semana: '2026-12-07', vitrine: ['trono'], raridades: [{ chave: 'comum', nome: 'Comum', preco: 25, vitrine: 0 }, { chave: 'raro', nome: 'Raro', preco: 90, estoque: 10, vitrine: 0 }, { chave: 'epico', nome: 'Épico', preco: 300, estoque: 3, vitrine: 6 }],
    itens: [{ classe: 'sofa_raro', raridade: 'raro', preco: 90, restante: 1 }, { classe: 'trono', raridade: 'epico', preco: 300, restante: 3 }, { classe: 'lustre', raridade: 'epico', preco: 300, restante: 2 }, { classe: 'trofeu', raridade: 'raro', preco: 90, restante: null, marco: 'duzentas' }, { classe: 'esgotado', raridade: 'raro', preco: 90, restante: 0 }] },
  ritmo: { dias: [{ dia: '2026-12-05', moedas: 10 }, { dia: '2026-12-06', moedas: 0 }, { dia: '2026-12-11', moedas: 25 }], porDia: 5 }, pontos: { nivel: 3, xp: 40, xpProximo: 140 },
  historico: [{ tipo: 'compra', classes: ['sofa_raro'], unidades: 1, valor: -90, em: '2026-12-11T12:00:00Z' }, { tipo: 'venda', classes: ['shelves_norja', 'lustre', 'trono'], unidades: 3, valor: 75, em: '2026-12-01T12:00:00Z' }] };
const F = (c) => L.ficha(cat.find((m) => m.classe === c), eco);

test('loja: o estado de cada móvel e o pé do cartão', () => {
  assert.deepEqual([F('shelves_norja').estado, F('shelves_norja').preco, F('shelves_norja').tenho], ['comprar', 25, 3]); assert.equal(L.pe(F('shelves_norja'), 100).botao, 'Comprar outra', 'LJ-5');
  assert.equal(F('sofa_raro').apoio, 'Raro · resta 1 · você tem 1'); assert.equal(F('trono').estado, 'caro'); assert.equal(F('trono').apoio, 'Épico · vitrine da semana · restam 3'); assert.equal(L.pe(F('trono'), 100).nota, 'faltam 200 moedas');
  assert.equal(F('lustre').estado, 'vitrine'); assert.match(F('lustre').apoio, /só na vitrine/); assert.equal(F('trofeu').estado, 'marco'); assert.equal(F('piso').estado, 'gratis'); assert.equal(F('esgotado').estado, 'esgotado'); assert.equal(L.pe(F('esgotado'), 100).nota, 'Esgotado');
  assert.equal(L.ficha({ classe: 'x' }, { saldo: 10 }).preco, 25, 'sem tabela de faixas vale o preço comum'); assert.equal(typeof F('shelves_norja').nome, 'string'); assert.notEqual(F('shelves_norja').nome, '');
  assert.equal(L.trocaEm('2026-12-07', '2026-12-11'), 'troca em 3 dias'); assert.equal(L.trocaEm('2026-12-07', '2026-12-14'), 'troca em 1 dia'); assert.equal(L.trocaEm(undefined, '2026-12-11'), '');
  assert.equal(L.lojaLigada(eco), true); assert.equal(L.lojaLigada({ disponivel: false }), false); assert.equal(L.avisoDaLoja({ disponivel: false }, ''), 'A loja ainda está sendo ligada.', 'LJ-3'); assert.match(L.avisoDaLoja(null, 'sem rede'), /sem rede$/); assert.equal(L.avisoDaLoja(eco, ''), '');
});

test('loja: a grade, comprar, o inventário, vender e a carteira', () => {
  const D = L.grade(cat, eco, L.FILTRO_INICIAL); assert.deepEqual(D.map((x) => x.classe), ['trono'], 'destaques: a vitrine da semana'); assert.deepEqual(L.grade(cat, { ...eco, loja: { ...eco.loja, vitrine: [] } }, L.FILTRO_INICIAL).map((x) => x.classe), ['sofa_raro', 'lustre', 'trono', 'esgotado'], 'sem vitrine: os mais raros, sem prêmio; o que dá para comprar primeiro');
  const T = L.grade(cat, eco, { ...L.FILTRO_INICIAL, parte: 'catalogo' }); assert.equal(T.length, 5); assert.deepEqual(L.grade(cat, eco, { ...L.FILTRO_INICIAL, parte: 'catalogo', cabe: true }).map((x) => x.classe).sort(), ['shelves_norja', 'sofa_raro'], 'LJ-6: cabe no saldo pelo preço de cada um');
  assert.deepEqual(L.grade(cat, eco, { ...L.FILTRO_INICIAL, parte: 'catalogo', categoria: 'Luzes', ordem: 'nome' }).map((x) => x.classe).length, 2); assert.deepEqual(L.grade(cat, eco, { ...L.FILTRO_INICIAL, parte: 'catalogo', ordem: 'menor' })[0].classe, 'shelves_norja'); assert.deepEqual(L.grade(cat, eco, { ...L.FILTRO_INICIAL, busca: 'SOFA_RARO' }).map((x) => x.classe), ['sofa_raro'], 'a busca olha o catálogo todo');
  assert.deepEqual(L.categorias(cat), ['Cadeiras e sofás', 'Estantes', 'Luzes', 'Pisos do acervo', 'Troféus']); assert.equal(L.resumoDaGrade(4, L.FILTRO_INICIAL), '4 móveis na vitrine da semana'); assert.equal(L.resumoDaGrade(1, { ...L.FILTRO_INICIAL, parte: 'catalogo', categoria: 'Luzes', cabe: true }), '1 móvel em Luzes · cabem no saldo'); assert.equal(L.temFiltro(L.FILTRO_INICIAL), false);
  const s = F('sofa_raro'); assert.deepEqual(L.corpoDeComprar(s, 'k1'), { classe: 'sofa_raro', chave: 'k1', quantidade: 1, precoEsperado: 90 }); assert.match(L.perguntaDeComprar(s, 100).texto, /vai de 100 para 10/); assert.equal(L.perguntaDeComprar(s, 100).confirmar, 'Comprar por 90');
  const naSala = L.contarNaSala([[['shelves_norja', 1, 1], ['shelves_norja', 2, 2], ['sofa_raro', 3, 3]], [['shelves_norja', 0, 0]], undefined]); assert.deepEqual(naSala, { shelves_norja: 3, sofa_raro: 1 });
  const I = L.inventario(eco, cat, { shelves_norja: 2, sofa_raro: 1 }, ''); assert.deepEqual(I.map((x) => x.classe).sort(), ['shelves_norja', 'sofa_raro', 'trofeu'], 'sem essencial nem roupa');
  const e = I.find((x) => x.classe === 'shelves_norja'); assert.deepEqual([e.guardadas, e.valor, e.vende, e.sub], [1, 25, true, '3 unidades · 2 na sala, 1 guardada']); assert.equal(I.find((x) => x.classe === 'sofa_raro').porQueNao, 'não foi comprada na loja: não se vende'); assert.equal(L.inventario(eco, cat, { shelves_norja: 3 }, '').find((x) => x.classe === 'shelves_norja').porQueNao, 'tire da sala para vender', 'LJ-7');
  assert.deepEqual(L.corpoDeVender('shelves_norja', 25, 'k2'), { classe: 'shelves_norja', chave: 'k2', valorEsperado: 25 }); assert.match(L.perguntaDeVender('Estante', 25, 100).texto, /o mesmo valor pago.*de 100 para 125/);
  const W = L.carteira(eco, cat, '2026-12-11'); assert.deepEqual(W.numeros.map((x) => [x.valor, x.sub]), [['100', 'VybeCoins'], ['3', '40 de 140 XP'], ['35', '5 por dia, em média']]); assert.deepEqual(W.barras, [10, 0, 25]); assert.equal(W.barrasTexto, 'Moedas ganhas por dia, de 05/12 a 11/12');
  assert.deepEqual(W.linhas.map((l) => [l.quando, l.valor, l.tom, l.sub]), [['hoje', '-90', '', ''], ['01/12', '+75', 'pronto', '3 unidades']]); assert.match(W.linhas[1].titulo, /^Venda · .* e mais 1$/);
  assert.equal(L.quandoCabe(200, 5), 'no seu ritmo, cerca de 40 dias'); assert.equal(L.quandoCabe(200, 0), ''); assert.equal(L.quandoCabe(0, 5), '');
});

test('loja: roupa aparece com nome de gente e não se compra duas vezes', () => {
  const r = L.ficha({ classe: 'roupa:ch-6517' }, eco); assert.deepEqual([r.nome, r.categoria, r.estado], ['Camisa 6517', 'Roupas', 'comprar']); assert.match(L.perguntaDeComprar(r, 100).texto, /Seu personagem/); assert.match(L.avisoDeCompra(r), /Seu personagem/);
  const tem = L.ficha({ classe: 'roupa:ch-6517' }, { ...eco, inventario: [{ classe: 'roupa:ch-6517', quantidade: 1 }] }); assert.deepEqual([L.pe(tem, 100).botao, L.pe(tem, 100).nota], ['', 'já é sua, em Seu personagem']);
});
