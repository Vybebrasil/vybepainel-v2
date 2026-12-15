// Fornecedores (v3/src/regras/fornecedores.ts; fornecedoresM em vybe-mundo-comercial.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../v3/src/regras/fornecedores.ts';

const CATS = [{ id: 'grafica', nome: 'Gráfica' }, { id: 'audiovisual', nome: 'Audiovisual' }, { id: 'eventos', nome: 'Eventos' }, { id: 'brindes', nome: 'Brindes' }];
const f = (o = {}) => ({ id: '1', nome: 'Gráfica Alfa', categoria: 'grafica', bv_percentual: 10, contato: 'João', telefone: '', ativo: true, impressoes: { abertas: 0, atrasadas: 0, entregues: 0 }, ...o });
const L = [f(), f({ id: '2', nome: 'Beta Print', bv_percentual: null, impressoes: { abertas: 2, atrasadas: 1, entregues: 4 } }), f({ id: '3', nome: 'Estúdio Cé', categoria: 'audiovisual', contato: '', telefone: '' }),
  f({ id: '4', nome: 'Ômega Eventos', categoria: 'eventos', bv_percentual: 0, contato: ' ', telefone: '74 9999' }), f({ id: '5', nome: 'Velha', ativo: false, bv_percentual: null }), f({ id: '6', nome: 'Zeta Gráfica', bv_percentual: 7.5, impressoes: { abertas: 1, atrasadas: 0, entregues: 0 } })];

test('o que falta, os filtros, a busca e a ordem', () => {
  assert.deepEqual([L.map(F.semBv), L.map(F.semContato), L.map(F.incompleto), F.pc(7.5), F.pc(null), F.reais(1234.6), F.iniciais('gráfica alfa ltda'), F.nomes(L.slice(0, 1)), F.nomes(L.slice(0, 2)), F.nomes(L.slice(0, 4))],
    [[false, true, false, true, true, false], [false, false, true, false, false, false], [false, true, true, true, true, false], '7,5%', '—', 'R$ 1.235', 'GA', 'Gráfica Alfa', 'Gráfica Alfa e Beta Print', 'Gráfica Alfa, Beta Print e mais 2']);
  const ativos = L.filter((x) => x.ativo), ids = (chave, busca = '') => F.listar(ativos, chave, busca).map((x) => x.id).join('');
  assert.deepEqual([ids(''), ids('grafica'), ids('+bv'), ids('+contato'), ids('+falta'), ids('+ok'), ids('+imp'), ids('+atr'), ids('', 'JOAO'), ids('', 'omega'), ids('audiovisual', 'x'), F.nomeDoFiltro('', CATS), F.nomeDoFiltro('+falta', CATS), F.nomeDoFiltro('eventos', CATS), F.nomeDoFiltro('nova', CATS)],
    ['243' + '16', '216', '24', '3', '243', '16', '26', '2', '216', '4', '', 'Todos', 'Incompletos', 'Eventos', 'nova']);
});

test('os números, "Pede ação", o laranja, por status e o mês', () => {
  const Q = F.montar(L, CATS);
  assert.deepEqual([Q.ativos.length, Q.cats.map((c) => [c.id, c.n]), Q.noTopo, Q.nAbertas, Q.nAtr, F.subtitulo(Q), F.totalDeAtivos(Q), Q.nomeCat('grafica'), Q.nomeCat('x')],
    [5, [['grafica', 3], ['audiovisual', 1], ['eventos', 1]], ['grafica', 'audiovisual'], 3, 1, 'só donos e administração · 5 ativos · 2 com impressão em andamento', '5 ativos', 'Gráfica', 'x']);
  assert.deepEqual(F.numeros(Q).map((x) => [x.rotulo, x.n, x.sub, x.tom, x.filtro]), [['Fornecedores ativos', 5, '3 categorias', '', ''], ['Sem BV', 2, 'bonificação não combinada', 'perigo', '+bv'], ['Sem contato', 1, 'não dá para pedir orçamento', '', '+contato'], ['Impressões abertas', 3, '1 atrasada · 2 fornecedores', '', '+imp']]);
  assert.deepEqual(F.pedeAcao(Q).map((p) => [p.n, p.titulo, p.sub, p.botao, p.abre || p.filtro]), [[2, 'Fornecedores sem BV combinado', 'Beta Print e Ômega Eventos', 'Registrar', '2'], [1, 'Fornecedor sem contato', 'Estúdio Cé · sem contato não há orçamento', 'Pôr contato', '3'], [1, 'Impressão atrasada', 'Beta Print', 'Ver', '+atr'], [3, 'Cadastros incompletos', 'sem BV ou sem contato, todos juntos', 'Ver', '+falta']]);
  const a = F.laranja(Q), b = F.laranja(F.montar([L[0], L[2]], CATS)), c = F.laranja(F.montar([f({ impressoes: { abertas: 3, atrasadas: 2 } })], CATS)), d = F.laranja(F.montar([L[0]], CATS)), e = F.laranja(F.montar([L[4]], CATS));
  assert.deepEqual([[a.numero, a.frase, a.apoio, a.botoes.map((x) => x.texto)], [b.frase, b.apoio, b.botoes.map((x) => x.texto)], [c.numero, c.frase, c.botoes[0].filtro], [d.frase, d.botoes], [e.frase, e.botoes[0].novo]],
    [['2', 'fornecedores sem BV combinado', 'Beta Print e Ômega Eventos. Estúdio Cé está sem contato.', ['Registrar o BV', 'Ver os 3']], ['fornecedor sem contato', 'Estúdio Cé. Sem contato não dá para pedir o orçamento.', ['Pôr o contato']], ['2', 'impressões atrasadas', '+atr'], ['Todos com BV e contato', []], ['Nenhum fornecedor ainda', true]]);
  assert.deepEqual([F.porStatus(Q).map((s) => [s.rotulo, s.n]), F.pedeAcao(F.montar([L[0]], CATS))], [[['Em dia', 2], ['Sem BV', 2], ['Sem contato', 1], ['Impressão aberta', 2], ['Impressão atrasada', 1]], []]);
  const imp = [{ fornecedor_id: '1', etapa: 'producao', pedido_em: '2026-12-03', valor: 1000 }, { fornecedor_id: '6', etapa: 'entregue', pedido_em: '2026-12-08T10:00:00', valor: 400 }, { fornecedor_id: '1', etapa: 'cancelado', pedido_em: '2026-12-04', valor: 999 }, { fornecedor_id: '1', etapa: 'producao', pedido_em: '2026-11-30', valor: 500 }, { fornecedor_id: '2', etapa: 'producao', pedido_em: '2026-12-05', valor: null }];
  assert.deepEqual([F.noMes(Q, imp, '2026-12-10', true), F.noMes(Q, imp, '2026-12-10', false).tiles, F.noMes(Q, [], '2026-03-01', true).mes], [{ mes: 'Dezembro', tiles: [['R$ 1.400', 'gasto'], ['R$ 130', 'de BV'], ['2', 'em uso']] }, [['—', 'gasto'], ['—', 'de BV'], ['2', 'em uso']], 'Março']);
});

test('a linha, a ficha, as recusas e os corpos', () => {
  const Q = F.montar(L, CATS), a = F.linha(L[1], Q, { dias: 4, entregues: 4 }), b = F.linha(f({ cidade: 'Irecê', uf: 'BA', telefone: '74 9', observacoes: 'Entrega no sábado', impressoes: { abertas: 1 } }), Q, null);
  assert.deepEqual([a.titulo, a.categoria, a.falta, a.apoio, a.numero, a.rotuloDoNumero, a.atraso, a.detalhes, b.titulo, b.falta, b.apoio, b.rotuloDoNumero, b.detalhes[0][1], b.detalhes[3][1], b.detalhes[4], F.linha(L[2], Q, null).titulo],
    ['Beta Print: registrar o BV', 'Gráfica', 'sem BV', 'João', 2, '1 atrasada', true, [['Contato', 'João'], ['Impressões', '2 em andamento, 1 atrasada · 4 entregues'], ['BV', 'não combinado'], ['Entrega média', '4 dias do pedido à entrega']],
      'Gráfica Alfa: abrir', '', 'João · 74 9 · BV 10%', 'aberta', 'João · 74 9 · Irecê/BA', 'sem entrega', ['Observações', 'Entrega no sábado'], 'Estúdio Cé: pôr o contato']);
  const x = F.fichaDe(L[0]), nova = F.fichaDe(null);
  assert.deepEqual([x.bv_percentual, nova, F.recusaDaFicha(nova), F.recusaDaFicha({ ...x, bv_percentual: '120' }), F.recusaDaFicha({ ...x, bv_percentual: 'abc' }), F.recusaDaFicha({ ...x, uf: 'B' }), F.recusaDaFicha({ ...x, uf: 'ba', bv_percentual: '7,5%' })],
    ['10', { nome: '', categoria: 'grafica', bv_percentual: '', contato: '', cidade: '', uf: '', telefone: '', observacoes: '' }, 'Dê um nome ao fornecedor.', 'BV: de 0 a 100 %.', 'BV: de 0 a 100 %.', 'UF: duas letras, como BA.', '']);
  assert.deepEqual([F.corpoDaFicha({ ...x, nome: ' Alfa ', uf: 'ba', bv_percentual: '7,5%' }, '1'), F.corpoDaFicha(F.fichaDe({ ...L[0], bv_percentual: null })).bv_percentual, 'id' in F.corpoDaFicha(x),
    F.recusaDoCampo('bv', ''), F.recusaDoCampo('bv', '0'), F.recusaDoCampo('bv', '101'), F.recusaDoCampo('bv', '12,5%'), F.recusaDoCampo('contato', 'Ana'), F.corpoDoCampo(L[1], 'bv', '12,5%'), F.corpoDoCampo(L[2], 'contato', ' Ana 74 ').contato, F.corpoDoCampo(L[2], 'contato', 'Ana').bv_percentual, F.corpoDeArquivar('9'), F.perguntaDeArquivar(L[1]).texto, F.perguntaDeArquivar(L[0])],
    [{ acao: 'fornecedor_salvar', id: '1', nome: 'Alfa', categoria: 'grafica', bv_percentual: 7.5, contato: 'João', cidade: '', uf: 'BA', telefone: '', observacoes: '' }, '', false, 'vazio', 'Informe o BV em %, maior que 0 e até 100.', 'Informe o BV em %, maior que 0 e até 100.', '',
      '', { acao: 'fornecedor_salvar', id: '2', nome: 'Beta Print', categoria: 'grafica', bv_percentual: 12.5, contato: 'João', cidade: '', uf: '', telefone: '', observacoes: '' }, 'Ana 74', 10, { acao: 'fornecedor_arquivar', id: '9' },
      'Ele tem 2 impressões em andamento. Arquivado, sai da lista e das escolhas das Impressões.', { titulo: 'Arquivar Gráfica Alfa?', texto: 'Sai da lista e das escolhas das Impressões.' }]);
});
