// O calendário sazonal (v3/src/regras/sazonal.ts) e a data dele entrando no cadastro aberto.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../v3/src/regras/sazonal.ts';
import * as C from '../v3/src/regras/cadastro.ts';

const HOJE = '2026-12-03';

test('abertura, filtros, meses e a busca sem acento', () => {
  assert.deepEqual([S.filtroDeAbertura(HOJE), S.filtroDeAbertura('2026-12-21').ano, S.filtroDeAbertura('2026-12-21').mes, S.filtroDeAbertura('2026-12-20').ano], [{ ano: 2026, mes: 12, escopo: 'todos', soFortes: false, busca: '' }, 2027, 1, 2026]);
  const todas = S.datasDoAno(2026), f = S.filtroDeAbertura(HOJE);
  assert.ok(todas.length > 100);
  const dez = S.filtrar(todas, f);
  assert.ok(dez.length > 0 && dez.every((d) => d.iso.startsWith('2026-12-')) && dez.some((d) => d.nome === 'Natal'));
  const fortes = S.filtrar(todas, { ...f, soFortes: true });
  assert.ok(fortes.length < dez.length && fortes.every((d) => d.destaque));
  assert.ok(S.filtrar(todas, { ...f, escopo: 'profissao', mes: 0 }).every((d) => d.tema === 'profissao'));
  assert.ok(S.filtrar(todas, { ...f, escopo: 'm', mes: 0 }).every((d) => d.escopo === 'm'));
  const natal = S.filtrar(todas, { ...f, mes: 3, busca: 'NATAL' });
  assert.ok(natal.some((d) => d.nome === 'Natal'), 'a busca tira o mês de cena');
  const comAcento = todas.find((d) => /[ãáéíóúç]/.test(d.nome));
  assert.ok(S.filtrar(todas, { ...f, busca: comAcento.nome.normalize('NFD').replace(/[̀-ͯ]/g, '') }).some((d) => d.nome === comAcento.nome));
  assert.deepEqual([S.mesesComDatas(todas, f).length, S.mesesComDatas(todas, f)[11], S.mesesComDatas([], f)[0]], [12, { mes: 12, nome: 'Dez', vazio: false }, { mes: 1, nome: 'Jan', vazio: true }]);
  const grupos = S.porMes(S.filtrar(todas, { ...f, mes: 0, soFortes: true }), 2026);
  assert.equal(grupos[0].titulo, 'Janeiro de 2026'); assert.ok(grupos.length > 6);
});

test('a linha da data e o que vai para o cadastro', () => {
  const d = (o) => ({ iso: '2026-12-25', nome: 'Natal', escopo: 'n', destaque: 1, feriado: 1, tema: '', movel: 0, ...o });
  assert.deepEqual(S.linha(d(), HOJE, 3), { dia: '25', semana: 'sex', passou: false, marcas: [{ texto: 'Nacional', cor: '#00c875' }, { texto: 'Feriado', cor: '#ff5c7c' }], cadastrar: { texto: 'Cadastrar até 18/12', apertado: false }, noDia: '3 peças no dia' });
  const perto = S.linha(d({ iso: '2026-12-08', feriado: 0, movel: 1, tema: 'sabor' }), HOJE, 1);
  assert.deepEqual([perto.cadastrar, perto.marcas.map((m) => m.texto), perto.noDia], [{ texto: 'Cadastrar hoje', apertado: true }, ['Comida e bebida', 'Muda todo ano'], '1 peça no dia']);
  const passou = S.linha(d({ iso: '2026-11-01' }), HOJE, 5);
  assert.deepEqual([passou.passou, passou.cadastrar, passou.noDia], [true, null, '']);
  assert.deepEqual(S.paraOCadastro(d()), { veic: '2026-12-25', titulo: 'Natal', brief: 'Conteúdo para Natal — 25/12/2026.\n\nObjetivo:\nReferência:\nTom da marca:' });
  assert.equal(S.avisoDeEntrada('Natal', '2026-12-25'), 'Natal entrou no cadastro — veiculação em 25/12/2026.');
});

test('com o cadastro aberto, a data ocupa o item vazio ou vira um item novo', () => {
  const novo = () => C.estadoInicial({ board: 'producao', client: 'VOA', format: 'Card' }, HOJE, ['VOA'], (q) => C.QUADROS[q].formatos, (q) => C.QUADROS[q].grupos);
  const dados = S.paraOCadastro({ iso: '2026-12-25', nome: 'Natal' });
  const um = C.comDataDoCalendario(novo(), dados, HOJE);
  assert.deepEqual([um.itens.length, um.aberto, um.itens[0].titulo, um.itens[0].veic, um.itens[0].prazo, um.clientes, um.formato], [1, 0, 'Natal', '2026-12-25', '2026-12-18', ['VOA'], 'Card']);
  const dois = C.comDataDoCalendario(um, S.paraOCadastro({ iso: '2026-12-31', nome: 'Réveillon' }), HOJE);
  assert.deepEqual([dois.itens.map((i) => i.titulo), dois.aberto], [['Natal', 'Réveillon'], 1]);
  assert.equal(C.comDataDoCalendario(novo(), { titulo: 'x' }, HOJE), null);
  assert.equal(C.primeiraFalta(dois, HOJE), null);
});
