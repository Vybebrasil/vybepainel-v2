// A coluna de consulta do v3 (v3/src/regras/consulta.ts): compromissos da pessoa, o mês e as aprovações por etapa,
// pelas mesmas regras de vybe-mundo.js (meusCompromissos, ladoD3, aprovacoesD3Html).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { meusCompromissos, mesDoCalendario, secoesDeAprovacao, tempoParado, passouDoLimite, nomeDoItem, horaCurta, COR_DO_TIPO, LIMITE_DE_HORAS } from '../v3/src/regras/consulta.ts';

const HOJE = '2026-12-03', TIME = ['Paulo Martins', 'Beatriz Lima', 'Ademir Souza', 'Ewerton Lima', 'Ewerton Silva'];
const e = (o) => ({ id: String(Math.random()), titulo: 'Evento', dia: HOJE, inicio: '10:00', fim: '11:00', tipo: 'outro', ...o });

test('compromissos: os da pessoa pelo nome no título, o Mizinho com as captações e o Paulo com o resto', () => {
  const eventos = [e({ id: 'bia', titulo: 'Reunião com a Beatriz', tipo: 'reuniao' }), e({ id: 'cap', titulo: 'Captação - fachada', tipo: 'captacao' }), e({ id: 'outro', titulo: 'Reunião de pauta', tipo: 'reuniao' }),
    e({ id: 'acabou', titulo: 'Reunião com a Beatriz cedo', inicio: '07:00', fim: '08:00' }), e({ id: 'amanha', titulo: 'Beatriz - alinhamento', dia: '2026-12-04', inicio: '07:00', fim: '08:00' }), e({ id: 'ew', titulo: 'Ewerton - visita' })];
  const ids = (nome, hm = '09:00') => meusCompromissos(eventos, nome, TIME, HOJE, hm).map((x) => x.id);
  assert.deepEqual(ids('Beatriz Lima'), ['bia', 'amanha']);            // o que já acabou hoje sai; amanhã fica
  assert.deepEqual(ids('Ademir Souza'), ['cap']);                      // Mizinho: toda captação
  assert.deepEqual(ids('Paulo Martins').sort(), ['acabou', 'amanha', 'bia', 'ew', 'outro'].filter((x) => x !== 'acabou').sort()); // Paulo: tudo que não é captação e ainda não acabou
  assert.deepEqual(ids('Ewerton Lima'), []);                           // dois Ewerton: o nome não é único, ninguém é adivinhado
  assert.deepEqual(ids(''), []);
  assert.equal(horaCurta('09:00'), '09h'); assert.equal(horaCurta('09:30'), '09h30');
});

test('mês: semanas de segunda a domingo, o tipo do primeiro compromisso do dia e as cores do sistema atual', () => {
  const m = mesDoCalendario(HOJE, [e({ dia: '2026-12-05', tipo: 'captacao', inicio: '10:00' }), e({ dia: '2026-12-05', tipo: 'reuniao', inicio: '08:00' }), e({ dia: '2026-12-09', tipo: 'tipo novo' })]);
  assert.equal(m.titulo, 'Dezembro 2026');
  assert.equal(m.celulas.findIndex((c) => c?.n === 1), 1);             // 1º de dezembro de 2026 é terça: um vazio antes
  assert.equal(m.celulas.filter(Boolean).length, 31);
  assert.equal(m.celulas.find((c) => c?.n === 5).tipo, 'reuniao');     // o mais cedo do dia
  assert.equal(m.celulas.find((c) => c?.n === 9).tipo, 'outro');       // tipo desconhecido vira "outro"
  assert.deepEqual(m.tipos, ['reuniao', 'outro']);
  const mundo = readFileSync('vybe-mundo.js', 'utf8');
  for (const cor of Object.values(COR_DO_TIPO)) assert.ok(mundo.includes(cor), cor);
});

test('aprovações: seções, quem vê o quê, o limite de horas e a ordem', () => {
  const peca = (id, o) => ({ tipo: 'peca', id, ref: `vybe:${id}`, titulo: `Peça ${id}`, etapa: 'interna', horas: 5, meu: false, ...o });
  const d = { eu: { diretor_arte: false, clientes: ['1'] }, planejamentos: [{ tipo: 'planejamento', id: 'p1', mes: '2026-12', etapa: 'cadastrar', horas: 30, meu: true }],
    pecas: [peca('1', { meu: true, horas: 30 }), peca('2'), peca('3', { etapa: 'cliente', horas: 50, meu: true }), peca('4', { etapa: 'cliente', horas: 10, meu: true })] };
  const meus = secoesDeAprovacao(d);                                   // com carteira: abre nas suas
  assert.equal(meus.todos, false);
  assert.deepEqual(meus.secoes.map((s) => [s.chave, s.lista.length, s.passou]), [['interna', 1, true], ['cliente', 2, true], ['cadastrar', 1, true]]);
  assert.deepEqual(meus.secoes[1].lista.map((i) => i.id), ['3', '4']); // a mais parada primeiro
  assert.equal(secoesDeAprovacao(d, true).secoes[0].lista.length, 2);  // todas
  assert.equal(secoesDeAprovacao({ ...d, eu: { clientes: [] } }).todos, true); // sem carteira: todas
  // Diretor de arte: toda peça em aprovação interna entra em "Arte para aprovar", mesmo fora da carteira dele.
  const arte = secoesDeAprovacao({ ...d, eu: { diretor_arte: true, clientes: ['1'] } });
  assert.deepEqual(arte.secoes.map((s) => [s.chave, s.lista.length]), [['arte', 2], ['cliente', 2], ['cadastrar', 1]]);
  assert.deepEqual([null, 0.5, 5, 50].map(tempoParado), ['', 'agora', '5 h', '2 d']);
  assert.ok(passouDoLimite({ etapa: 'interna', horas: 24 }) && !passouDoLimite({ etapa: 'cliente', horas: 30 }) && passouDoLimite({ etapa: 'cliente', horas: 48 }));
  assert.equal(nomeDoItem(d.planejamentos[0]), 'Planejamento 12/2026'); assert.equal(nomeDoItem(d.pecas[0]), 'Peça 1');
  assert.match(readFileSync('vybe-mundo.js', 'utf8'), new RegExp(`LIM = \{ interna: ${LIMITE_DE_HORAS.interna}, cliente: ${LIMITE_DE_HORAS.cliente}, cadastrar: ${LIMITE_DE_HORAS.cadastrar} \}`));
});
