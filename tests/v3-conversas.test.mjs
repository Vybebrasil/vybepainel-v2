// Conversas (o WhatsApp da Vybe, só leitura) no v3 (v3/src/regras/conversas.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v3/src/regras/conversas.ts';

const HOJE = '2026-12-10', em = (dia, hora) => Date.parse(`${dia}T${hora}:00-03:00`), AGORA = em(HOJE, '15:00');
const conv = (id, nome, tipo, o = {}) => ({ id, nome, tipo, cliente: null, total: 10, ultima: { seq: 50, em: em(HOJE, '14:30'), autor: 'Bia Alves', minha: false, apagada: false, midia: null, texto: 'Subi a arte' }, recebidas: [10, 20, 30], ...o });
const X = { seq: 100, eu: { nome: 'Paulo', socio: true, vinculado: true, pessoa: '1' }, lidoEm: em(HOJE, '14:59'),
  conversas: [conv('a', 'Produção', 'interno', { recebidas: [10, 20, 95, 99] }), conv('b', '#Vybe - Padaria Sol', 'cliente', { cliente: 'Padaria Sol', recebidas: [40, 97], ultima: { seq: 97, em: em('2026-12-09', '18:00'), autor: 'Cliente Sol', minha: false, midia: '📷 Foto', texto: 'Segue a foto' } }),
    conv('c', 'Clínica Vida', 'cliente', { cliente: 'Clínica Vida', recebidas: [98], ultima: { seq: 99, em: em('2026-12-01', '09:00'), autor: 'Paulo', minha: true, texto: 'Combinado' } }), conv('d', 'Diretoria', 'interno', { ultima: { seq: 30, em: em(HOJE, '08:05'), autor: 'Vini', minha: false, apagada: true, texto: '' } }),
    ...['e', 'f', 'g', 'h', 'i', 'j'].map((k) => conv(k, `Grupo ${k}`, 'interno'))],
  mencoes: [{ seq: 99, em: em(HOJE, '13:00'), autor: 'Bia Alves', texto: '@Paulo pode olhar?', conversa: 'a', grupo: 'Produção', paraVoce: true }, { seq: 60, em: em(HOJE, '09:00'), autor: 'Vini', texto: 'antiga', conversa: 'd', grupo: 'Diretoria', paraVoce: true }] };
const M = { inicio: 90, conv: { c: 98 }, mencoes: 90 };

test('conversas: a memória do que já foi lido', () => {
  assert.equal(C.chaveDaMemoria(X.eu), 'vybe.whatsapp.v1.1'); assert.equal(C.chaveDaMemoria({ nome: 'Bia' }), 'vybe.whatsapp.v1.Bia'); assert.equal(C.chaveDaMemoria({}), 'vybe.whatsapp.v1.eu');
  assert.deepEqual([C.memoriaDe(null, 100), C.memoriaDe('x', 7), C.memoriaDe({ inicio: 5, conv: { a: 9 } }, 100)], [{ inicio: 100, conv: {}, mencoes: 100 }, { inicio: 7, conv: {}, mencoes: 7 }, { inicio: 5, conv: { a: 9 }, mencoes: 5 }]);
  assert.deepEqual(X.conversas.slice(0, 4).map((c) => C.naoLidas(c, M)), [2, 1, 0, 0]); assert.equal(C.totalNaoLidas(X, M), 3); assert.deepEqual(C.mencoesNovas(X, M).map((m) => m.seq), [99]);
  const lida = C.marcarConversa(M, 'a', 99); assert.deepEqual([C.naoLidas(X.conversas[0], lida), C.mencoesNovas(X, lida).length, C.marcarConversa(M, 'c', 50) === M], [0, 0, true]);
  assert.deepEqual([C.mencoesNovas(X, C.marcarMencoes(M, 100)).length, C.marcarMencoes(M, 80) === M], [0, true]);
  assert.deepEqual([C.seloDoMenu(3, 0), C.seloDoMenu(120, 2), C.seloDoMenu(0, 0)], [{ texto: '3', dica: '3 não lidas' }, { texto: '@2', dica: '120 não lidas, 2 menções a você' }, { texto: '', dica: '' }]);
  assert.deepEqual([C.caixaValida(X), C.caixaValida({ ok: true, pessoas: [] }), C.caixaValida(null)], [true, false, false]);
});

test('conversas: a frase, as fichas, a lista e as menções', () => {
  assert.equal(C.frase(X, M, ''), 'o WhatsApp da Vybe · 10 grupos · lido às 14:59 · 1 menção para você'); assert.deepEqual([C.frase(null, null, ''), C.frase(null, null, 'WhatsApp indisponível agora.')], ['lendo as conversas', 'WhatsApp indisponível agora.']);
  assert.deepEqual(C.fichas(X, M).map((f) => [f.nome, f.n]), [['Todos', ''], ['Internos', ''], ['Clientes', ''], ['Não lidas', '3']]);
  const L = C.listar(X, M, 'todos', '', false); assert.deepEqual([L.itens.map((c) => c.id), L.escondidas], [['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], 2]);
  assert.deepEqual([C.listar(X, M, 'todos', '', true).itens.length, C.listar(X, M, 'clientes', '', false).itens.map((c) => c.id), C.listar(X, M, 'novas', '', false).itens.length, C.listar(X, M, 'todos', 'padaria', false).itens.map((c) => c.id), C.listar(X, M, 'internos', '', false).escondidas], [10, ['b', 'c'], 2, ['b'], 0]);
  const I = (k) => { const x = C.item(X.conversas[k], X, M, HOJE); return [x.nome, x.iniciais, x.hora, x.texto, x.mencao, x.novas, x.dica]; };
  assert.deepEqual([I(0), I(1), I(2), I(3)], [['Produção', 'PR', '14:30', 'Bia: Subi a arte', true, '2', '2 não lidas'], ['Padaria Sol', 'PS', 'Ontem', 'Cliente: 📷 Foto Segue a foto', false, '1', '1 não lida'], ['Clínica Vida', 'CV', '01/12', 'Você: Combinado', false, '', ''], ['Diretoria', 'DI', '08:05', 'Vini: mensagem apagada', false, '', '']]);
  assert.deepEqual([C.iniciais('#Vybe - Padaria Sol'), C.iniciais('VYBES'), C.iniciais(''), C.resumo({ texto: '' }), C.selo(120), C.selo(0)], ['PS', 'VY', '?', 'Mensagem', '99+', '']);
  assert.deepEqual(X.mencoes.map((m) => C.itemDaMencao(m, M, HOJE)), [{ grupo: 'Produção', hora: '13:00', texto: 'Bia: @Paulo pode olhar?', nova: true }, { grupo: 'Diretoria', hora: '09:00', texto: 'Vini: antiga', nova: false }]);
  assert.deepEqual([C.vazioDaLista({ ...X, eu: { vinculado: false } }, 'conversas', 'todos', '').titulo, C.vazioDaLista(X, 'mencoes', 'todos', '').titulo, C.vazioDaLista({ ...X, conversas: [] }, 'conversas', 'todos', '').titulo, C.vazioDaLista(X, 'conversas', 'novas', ''), C.vazioDaLista(X, 'conversas', 'todos', 'zz').texto],
    ['Seu WhatsApp ainda não está vinculado ao Vybe OS', 'Ninguém marcou você por enquanto', 'Nenhuma mensagem ainda', { titulo: 'Nada com esse filtro', texto: 'Troque a ficha.' }, 'Confira a busca.']);
});

test('conversas: a conversa aberta, com dias, novas e busca', () => {
  const A = { id: 'a', nome: 'Produção', tipo: 'interno', mensagens: [{ seq: 10, em: em('2026-12-08', '10:00'), autor: 'Bia Alves', texto: 'Bom dia' }, { seq: 20, em: em('2026-12-09', '23:30'), autor: 'Paulo', minha: true, texto: 'Vi agora', editada: true },
    { seq: 95, em: em(HOJE, '09:00'), autor: 'VYBES', vybes: true, texto: 'Resumo do dia', citada: 'Bom dia' }, { seq: 99, em: em(HOJE, '13:00'), autor: 'Bia Alves', texto: '@Paulo pode olhar?', paraVoce: true, midia: '📷 Foto' }, { seq: 100, em: em(HOJE, '13:05'), autor: 'Vini', apagada: true, citada: 'x', texto: '' }] };
  assert.equal(C.cabeca(A), 'grupo interno, 3 pessoas escreveram aqui'); assert.equal(C.cabeca({ ...A, tipo: 'cliente', cliente: 'Padaria Sol', mensagens: [A.mensagens[1]] }), 'grupo do cliente Padaria Sol'); assert.equal(C.cabeca({ ...A, tipo: 'cliente', mensagens: [A.mensagens[0]] }), 'grupo de cliente, 1 pessoa escreveu aqui');
  const R = C.linhas(A, 90, '', HOJE);
  assert.deepEqual(R.linhas.map((l) => (l.tipo === 'msg' ? [l.lado, l.quem, l.hora, l.texto, l.nova] : `${l.tipo}:${l.texto}`)), ['dia:ter., 08/12', ['outro', 'Bia Alves', '10:00', 'Bom dia', false], 'dia:ontem', ['eu', 'Você', 'editada · 23:30', 'Vi agora', false], 'dia:hoje', 'novas:3 novas', ['agente', 'VYBES · agente', '09:00', 'Resumo do dia', true], ['outro', 'Bia Alves', '13:00', '📷 Foto @Paulo pode olhar?', true], ['outro', 'Vini', '13:05', 'Mensagem apagada', true]]);
  const msgs = R.linhas.filter((l) => l.tipo === 'msg'); assert.deepEqual([msgs[2].citada, msgs[3].paraVoce, msgs[4].citada, msgs[4].apagada, R.achadas, R.total], ['Bom dia', true, '', true, 5, 5]);
  const B = C.linhas(A, 90, 'foto', HOJE); assert.deepEqual([B.linhas.map((l) => l.tipo), B.achadas, C.contagemDaBusca(B.achadas, B.total, 'foto'), C.contagemDaBusca(5, 5, '')], [['dia', 'msg'], 1, '1 de 5', '5 mensagens guardadas']);
  assert.equal(C.linhas(A, 100, '', HOJE).linhas.some((l) => l.tipo === 'novas'), false);
  assert.deepEqual([C.vazioDaConversa({ ...A, mensagens: [] }, '', 0), C.vazioDaConversa(A, 'zz', 0), C.vazioDaConversa(A, 'foto', 1), C.vazioDaConversa(A, '', 5)], ['Sem mensagens guardadas nesta conversa', 'Nada com esse texto nesta conversa', '', '']);
});

test('conversas: o cartão do VYBES, clientes esperando e quem lê', () => {
  const L = C.laranja(X, M, AGORA); assert.deepEqual([L.caso, L.numero, L.titulo, L.apoio, L.conversa, L.seq], ['mencao', '2 h', 'esperando você no grupo Produção', 'Bia: @Paulo pode olhar?', 'a', 99]);
  const N = C.laranja(X, C.marcarMencoes(M, 100), AGORA); assert.deepEqual([N.caso, N.numero, N.titulo, N.apoio, N.botao, N.conversa], ['novas', '3', 'mensagens novas em 2 conversas', 'Produção: 2 novas.', 'Abrir Produção', 'a']);
  assert.deepEqual([C.laranja(X, { inicio: 100, conv: {}, mencoes: 100 }, AGORA).titulo, C.laranja(X, M, em(HOJE, '13:20')).numero, C.laranja(X, M, em('2026-12-14', '13:00')).numero], ['Nada novo desde a sua última leitura', '20 min', '4 d']);
  assert.deepEqual([C.clientesEsperando(X, M).map((c) => c.id), C.quemLe(X.eu).startsWith('O VYBES lê'), C.quemLe({}).startsWith('Você vê aqui os grupos de que participa.')], [['b'], true, true]);
});
