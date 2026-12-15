// Decorar a Minha sala no v3 (v3/src/regras/decorar.ts): quem pode, o inventário, o rascunho e o que vai ao servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../v3/src/regras/decorar.ts';
import * as Q from '../v3/src/regras/quarto.ts';

test('decorar: quem pode, piso e parede, peças de parede', () => {
  const b = { eu: 1, mapa: { editavel: true }, salas: [{ id: 'sala-0', pessoa_id: 1 }, { id: 'sala-1', pessoa_id: 2 }] };
  assert.equal(D.podeDecorar(b, 'sala-0'), true); assert.equal(D.podeDecorar(b, 'sala-1'), false, 'a sala de outro, nem administrando'); assert.equal(D.podeDecorar(b, 'cafe'), false); assert.equal(D.podeDecorar({ ...b, convidado: true }, 'sala-0'), false); assert.equal(D.podeDecorar({ ...b, mapa: {} }, 'sala-0'), false); assert.equal(D.podeDecorar({ ...b, mapa: {}, demo: true }, 'sala-0'), true); assert.equal(D.podeDecorar(null, 'sala-0'), false);
  assert.equal(D.PISOS.length, 16); assert.equal(D.PAREDES.length, 14); for (const [id] of D.PISOS.slice(1)) assert.ok(D.corDoPiso(id), id);
  const a = D.acabamento({ sala_piso: 'clara', sala_pisos: 'abc', sala_sem_paredes: true, outra: 1 }); assert.equal(Object.keys(a).length, 14); assert.equal(a.sala_piso, 'clara'); assert.equal(a.sala_sem_paredes, true); assert.equal(a.sala_luz, ''); assert.equal(D.acabamento(null).sala_sem_paredes, false);
  assert.deepEqual([D.comPiso(a, 'deck').sala_piso, D.comPiso(a, 'deck').sala_pisos], ['deck', ''], 'escolher o piso tira a pintura por ladrilho'); assert.equal(D.comParede(a, '#5aa9ff').sala_parede, '#5aa9ff');
  assert.deepEqual(Q.acabamentoDaSala('sala-3', null), { piso: ['#6b5a3e', '#625238'], parede: '#5aa9ff' }); assert.deepEqual(Q.acabamentoDaSala('sala-3', { sala_piso: 'deck', sala_parede: '#e8e8ee' }), { piso: ['#8a5f3c', '#7f5736'], parede: '#e8e8ee' }); assert.equal(Q.acabamentoDaSala('cafe', null).piso, null);
  const f = { quadro: [16, 0], sofa: [2, 1] }; assert.equal(D.tipoDeParede('quadro', f), 'parede'); assert.equal(D.tipoDeParede('vybeimg_7', f), 'imagem'); assert.equal(D.tipoDeParede('sofa', f), ''); assert.equal(D.tipoDeParede('x', f), '');
  assert.deepEqual(D.lugarParede(3, 0, 3.5, 0.2, 8, 8), { lx: 3, ly: 0, dir: 4 }); assert.deepEqual(D.lugarParede(0, 5, 0.1, 5.5, 8, 8), { lx: 0, ly: 5, dir: 2 }); assert.equal(D.lugarParede(0, 0, 0.9, 0.1, 8, 8).dir, 4, 'no canto, a parede mais perto'); assert.equal(D.lugarParede(3, 3, 3, 3, 8, 8), null); assert.equal(D.lugarParede(9, 0, 9, 0, 8, 8), null);
});

test('decorar: o inventário, o rascunho e salvar', () => {
  const eco = { disponivel: true, inventario: [{ classe: 'shelves_norja', quantidade: 2 }, { classe: 'bling_sofa_mu', quantidade: 1 }, { classe: 'floor_tile', quantidade: 9 }, { classe: 'vybeimg_3', quantidade: 1 }, { classe: 'zerado', quantidade: 0 }], essenciais: ['floor_tile'] }, nome = (c) => ({ shelves_norja: 'Estante', bling_sofa_mu: 'Sofá' })[c] || c;
  const itens = [['shelves_norja', 1, 1, 2, 0, 0], ['vybeimg_3', 0, 0, 4, 0, 1]];
  assert.deepEqual(D.guardados(eco, [], itens, [['shelves_norja', 2, 2, 2]], nome).map((g) => [g.nome, g.livres, g.rotulo]), [['Estante', 0, 'todas na sala'], ['Sofá', 1, '1 livre']], 'sem essenciais nem imagens; o segundo andar conta');
  assert.equal(D.vazioDosGuardados({ disponivel: false })[0], 'A loja ainda não está disponível'); assert.equal(D.vazioDosGuardados(eco)[0], 'Nada guardado no inventário'); assert.deepEqual(D.naSala(itens, nome).map((x) => x.nome), ['Estante', 'Imagem da equipe']);
  assert.equal(D.avisoDaMudanca('por', 'Sofá'), 'Sofá na sala. Arraste para ajustar; R gira.'); assert.match(D.avisoDaMudanca('guardar', 'Sofá'), /volta ao inventário quando você salvar/); assert.equal(D.avisoDaMudanca('mover', 'Sofá'), ''); assert.match(D.avisoDeSegurar('parede'), /encostado numa parede/);
  const dec = D.acabamento(null), f0 = { itens, decoracao: dec }; let r = D.abrirRascunho(f0); assert.equal(D.mudou(r), false); assert.equal(D.estado(r, false), 'Tudo salvo');
  r = D.registrar(r, f0); assert.equal(r.passos.length, 1, 'foto igual não vira passo');
  const f1 = { itens: [...itens, ['bling_sofa_mu', 4, 4, 0, 0, 0]], decoracao: dec }, f2 = { itens: f1.itens, decoracao: D.comPiso(dec, 'deck') }; r = D.registrar(D.registrar(r, f1), f2); assert.equal(D.mudou(r), true); assert.equal(D.estado(r, false), 'Mudanças sem salvar'); assert.equal(D.estado(r, true), 'Salvando…');
  r = D.desfazer(r); assert.equal(D.agora(r).decoracao.sala_piso, ''); assert.equal(D.agora(r).itens.length, 3); r = D.refazer(r); assert.equal(D.agora(r).decoracao.sala_piso, 'deck'); r = D.desfazer(D.desfazer(D.desfazer(r))); assert.equal(D.mudou(r), false); assert.equal(r.passos.length, 1, 'não desfaz além do começo');
  const guardado = D.abrirRascunho(f0); itens[0][1] = 99; assert.equal(D.agora(guardado).itens[0][1], 1, 'a foto é cópia: mexer na lista depois não muda o rascunho'); itens[0][1] = 1;
  let cheio = D.abrirRascunho(f0); for (let i = 0; i < 100; i++) cheio = D.registrar(cheio, { itens: [['x', i, 0, 0]], decoracao: dec }); assert.equal(cheio.passos.length, 80);
  assert.deepEqual(D.corpoDeSalvar('sala-0', f2, 3), { camada: 'sala-0', itens: f2.itens, versao: 3, decoracao: f2.decoracao }); assert.equal(D.erroDeSalvar(409, 'Faltam no inventário: x.'), 'Faltam no inventário: x. Suas mudanças continuam aqui.'); assert.equal(D.erroDeSalvar(400, 'Item inválido.'), 'Item inválido.'); assert.equal(D.erroDeSalvar(undefined, ''), 'Não foi possível salvar.');
});
