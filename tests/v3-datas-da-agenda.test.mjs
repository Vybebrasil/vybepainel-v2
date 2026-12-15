// As datas comemorativas na Agenda (v3/src/regras/datasDaAgenda.ts; vybe-datas-comemorativas.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../v3/src/regras/datasDaAgenda.ts';

const CLIENTES = [{ nome: 'Brussolo', segmento: 'Restaurante' }, { nome: 'Lions', segmento: ['Academia'] }, { nome: 'Clínica Sol', segmento: 'Clínica médica' }, { nome: 'Coop', segmento: 'Cooperativa' }, { nome: 'Genérica', segmento: '' }];
const dt = (o = {}) => ({ iso: '2026-12-25', nome: 'Natal', escopo: 'n', tema: '', destaque: true, feriado: true, movel: false, ...o });

test('o ramo do cliente, os ramos da data, as sugestões e o que é relevante', () => {
  assert.deepEqual(['Restaurante', 'Clínica médica', 'Loja de moda', ['Academia'], 'Escola', 'Cooperativa agro', 'Prefeitura', 'Contabilidade', null].map(D.ramoDe), ['comida', 'saude', 'loja', 'academia', 'escola', 'agro', 'publico', 'empresa', 'empresa']);
  assert.deepEqual([D.ramosDaData({ nome: 'Dia da Pizza', tema: '' }), D.ramosDaData({ nome: 'Qualquer', tema: 'sabor' }), D.ramosDaData({ nome: 'Outubro Rosa', tema: '' }), D.ramosDaData({ nome: 'Dia do Professor', tema: 'profissao' }), D.ramosDaData({ nome: 'Dia das Mães', tema: '' }), D.ramosDaData({ nome: 'Dia do Contador', tema: 'profissao' }), D.ramosDaData({ nome: 'Tiradentes', tema: '' })],
    [['comida'], ['comida'], ['saude'], ['escola'], ['loja', 'comida', 'saude', 'academia', 'empresa'], ['__nenhum'], []]);
  const natal = D.sugestoes(dt(), CLIENTES), pizza = D.sugestoes(dt({ nome: 'Dia da Pizza', feriado: false }), CLIENTES), contador = D.sugestoes(dt({ nome: 'Dia do Contador', tema: 'profissao', feriado: false }), CLIENTES), fraca = D.sugestoes(dt({ nome: 'Tiradentes', destaque: false, feriado: false }), CLIENTES);
  assert.deepEqual([natal.map((s) => s.cliente), natal[0].ideia, natal[1].ideia, pizza, contador, fraca, D.sugestoes(dt({ nome: 'Tiradentes', feriado: false }), CLIENTES).length],
    [['Todos os clientes', 'Brussolo', 'Lions', 'Clínica Sol', 'Genérica'], 'aviso de horário de funcionamento no feriado (story ou post)', D.IDEIA.comida, [{ cliente: 'Brussolo', ideia: D.IDEIA.comida }], [], [], 5]);
  assert.deepEqual([D.relevante(dt({ destaque: false }), []), D.relevante(dt({ feriado: false, destaque: false }), CLIENTES), D.relevante(dt({ feriado: false, nome: 'Dia do Professor', tema: 'profissao' }), CLIENTES), D.relevante(dt({ feriado: false, nome: 'Dia da Pizza', tema: 'sabor' }), CLIENTES), D.relevante(dt({ feriado: false, nome: 'Dia da Pizza', tema: 'sabor' }), []), D.relevante(dt({ feriado: false, nome: 'Dia das Mães' }), [])],
    [true, false, false, true, false, true]);
  assert.deepEqual([D.nomeCurto({ nome: 'Natal — véspera' }), D.nomeCurto({ nome: 'Dia do Cliente - comércio' }), D.nomeCurto({ nome: 'Natal' })], ['Natal', 'Dia do Cliente', 'Natal']);
});

test('as datas do intervalo, as que pedem peça e o cartão', () => {
  const fonte = (ano) => (ano === 2026 ? [dt({ iso: '2026-12-08', nome: 'Dia da Pizza', tema: 'sabor', feriado: false }), dt({ iso: '2026-12-12', nome: 'Fraca', destaque: false, feriado: false }), dt({ iso: '2026-12-20', nome: 'Dia das Mães — teste', feriado: false }), dt(), dt({ iso: '2026-12-25', nome: 'Outra do dia 25', feriado: false }), dt({ iso: '2026-12-31', nome: 'Réveillon', feriado: false })] : [dt({ iso: '2027-01-01', nome: 'Confraternização Universal' })]);
  const m = D.datasDoIntervalo('2026-11-30', '2027-01-03', CLIENTES, fonte);
  assert.deepEqual([[...m.keys()], m.get('2026-12-25').map((d) => d.nome), D.feriadoDoDia(m.get('2026-12-25')).nome, D.feriadoDoDia(m.get('2026-12-08')), D.feriadoDoDia(undefined), D.datasDoIntervalo('2026-12-01', '2026-12-31', [], fonte).has('2026-12-08')],
    [['2026-12-08', '2026-12-20', '2026-12-25', '2026-12-31', '2027-01-01'], ['Natal', 'Outra do dia 25'], 'Natal', null, null, false]);
  const p = D.datasQuePedemPeca(m, '2026-12', '2026-12-10', CLIENTES), outro = D.datasQuePedemPeca(m, '2027-01', '2026-12-10', CLIENTES), vazio = D.datasQuePedemPeca(new Map(), '2026-12', '2026-12-10', CLIENTES);
  assert.deepEqual([p.apoio, p.linhas.map((l) => [l.dia, l.nome, l.det]), outro.apoio, outro.linhas.map((l) => l.det), vazio.linhas, vazio.vazio],
    ['até o fim do mês', [['20/12', 'Dia das Mães', '4 clientes combinam'], ['25/12', 'Natal', 'feriado'], ['25/12', 'Outra do dia 25', '5 clientes combinam']], 'o mês todo', ['feriado'], [], 'Nenhuma data forte no resto do mês.']);
  const c = D.cartaoDaData(dt(), CLIENTES, '2026-12-10'), passado = D.cartaoDaData(dt({ iso: '2026-12-01', feriado: false, nome: 'Dia do Contador', tema: 'profissao' }), CLIENTES, '2026-12-10'), muitos = D.cartaoDaData(dt({ feriado: false }), Array.from({ length: 9 }, (_, i) => ({ nome: `C${i}`, segmento: 'Loja' })), '2026-12-10');
  assert.deepEqual([c.topo, c.nome, c.sugestoes.length, c.mais, c.vazio, passado.topo, passado.vazio, muitos.sugestoes.length, muitos.mais], ['25/12 · feriado · cadastrar até 18/12', 'Natal', 5, '', '', '01/12', 'Nenhum cliente do ramo desta data. Vale só se combinar com a marca.', 6, 'e mais 3 clientes']);
});
