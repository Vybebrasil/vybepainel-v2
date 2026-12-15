// Contratos no v3 (v3/src/regras/contratos.ts) sobre as contas oficiais (vybe-carteira-saude.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../v3/src/regras/contratos.ts';

const HOJE = '2026-12-10';
const D = { pode: { contratos: true, ver_dinheiro: true }, clientes: [
  { id: '1', nome: 'Alfa', ativo: true, entrada: '2026-02-01', entrada_fonte: 'contrato', saida: null, valor: 4500 }, { id: '2', nome: 'Beta', ativo: true, entrada: '2026-06-01', entrada_fonte: 'cadastro', saida: null, valor: 1900 },
  { id: '3', nome: 'Gama', ativo: true, entrada: '2025-12-01', entrada_fonte: 'contrato', saida: null, valor: 2800 }, { id: '4', nome: 'Delta', ativo: true, entrada: null, entrada_fonte: null, saida: null, valor: null },
  { id: '5', nome: 'Épsilon', ativo: true, entrada: '2026-01-10', entrada_fonte: 'contrato', saida: null, valor: 1000 }, { id: '9', nome: 'Saiu', ativo: false, entrada: '2025-01-01', saida: '2026-05-01', valor: 900 }],
  contratos: { disponivel: true, lista: [{ cliente_id: '1', valor_mensal: 4500, inicio: '2026-02-01', renovacao: '2027-02-01', status: 'ativo', observacao: 'Reajuste em março.' }, { cliente_id: '3', valor_mensal: 2800, inicio: '2025-12-01', renovacao: '2026-12-01', status: 'ativo', observacao: '' },
    { cliente_id: '5', valor_mensal: 1000, inicio: '2026-01-10', renovacao: '2026-12-28', status: 'aviso_previo', observacao: '' }] } };
const Q = K.quadro(D, HOJE), de = (nome) => Q.linhas.find((l) => l.nome === nome);

test('contratos: o quadro oficial, os grupos, os recortes e a ordem', () => {
  assert.ok(Q, 'a conta oficial fechou'); assert.equal(Q.linhas.length, 5); // só os ativos
  assert.deepEqual(['Alfa', 'Beta', 'Gama', 'Delta', 'Épsilon'].map((n) => K.grupoDe(de(n))), ['depois', 'falta', 'agora', 'falta', 'agora']);
  assert.deepEqual(K.contagens(Q), { todos: 5, em30: 2, sem: 2 }); assert.equal(K.nomeDoRecorte(Q).em30, 'Vencidas e em 30 dias');
  assert.deepEqual(K.lista(Q, K.FILTRO_INICIAL).map((l) => l.nome), ['Gama', 'Épsilon', 'Alfa', 'Beta', 'Delta']);
  assert.deepEqual(K.lista(Q, { ...K.FILTRO_INICIAL, ordem: 'valor' }).map((l) => l.nome), ['Alfa', 'Gama', 'Beta', 'Épsilon', 'Delta']);
  assert.deepEqual(K.lista(Q, { ...K.FILTRO_INICIAL, ordem: 'nome', recorte: 'sem' }).map((l) => l.nome), ['Beta', 'Delta']);
  assert.deepEqual(K.lista(Q, { ...K.FILTRO_INICIAL, busca: 'epsilon' }).map((l) => l.nome), ['Épsilon']);
  assert.equal(K.titulo(5, K.FILTRO_INICIAL), '5 clientes ativos · a renovação mais próxima primeiro');
  assert.equal(K.frase(Q, true), 'valor, início e renovação · 3 com contrato · 1 renova em 30 dias'); assert.match(K.frase(Q, false), /^início e renovação/); assert.equal(K.frase(null, true), 'valor, início e renovação de cada cliente ativo');
});

test('contratos: a linha, a régua, a linha aberta e o pé', () => {
  assert.deepEqual([K.renova(de('Gama'), true), K.renova(de('Épsilon'), true), K.renova(de('Alfa'), true), K.renova(de('Beta'), true), K.renova(de('Beta'), false)],
    [{ texto: 'venceu 01/12', tom: 'perigo' }, { texto: '28/12', tom: 'ajuste' }, { texto: 'fev de 27', tom: '' }, { texto: 'Registrar', tom: 'tinta' }, { texto: 'sem contrato', tom: 'cinza' }]);
  const ra = K.regua(de('Alfa'), HOJE), rg = K.regua(de('Gama'), HOJE), rb = K.regua(de('Beta'), HOJE);
  assert.equal(ra.length, 12); assert.deepEqual(ra[2], { letra: 'f', tom: 'tinta' }); assert.equal(ra.filter(Boolean).length, 1);
  assert.deepEqual(rg[0], { letra: 'd', tom: 'perigo' }); assert.equal(rb.filter(Boolean).length, 0); // vencida fica no mês de hoje
  assert.equal(K.cabecaDaRegua(HOJE), 'dez 26 até nov 27'); assert.deepEqual([K.desde(de('Alfa')), K.desde(de('Delta'))], ['fev 26', 'sem data']);
  assert.deepEqual([K.trilha(de('Alfa'), HOJE), K.trilha(de('Gama'), HOJE), K.trilha(de('Beta'), HOJE)], ['10 de 12 meses', '12 de 12 meses', 'sem contrato']);
  const A = K.detalhe(de('Alfa'), HOJE, true);
  assert.equal(A[0], 'Início em fevereiro de 2026 · renovação em 01/02/27 · Ativo · 10 de 12 meses'); assert.match(A[1].replace(/\s/g, ' '), /^R\$ 4\.500 por mês · na casa há 10,\d meses · LTV estimado R\$ [\d.]+$/); assert.equal(A[2], '“Reajuste em março.”');
  assert.deepEqual(K.detalhe(de('Delta'), HOJE, true), ['Sem contrato registrado', 'sem valor mensal · sem data de entrada']);
  assert.doesNotMatch(K.detalhe(de('Alfa'), HOJE, false)[1], /R\$/);
  const P = K.deOlho(Q, true); assert.match(P[0].replace(/\s/g, ' '), /^R\$ [\d.]+ em contratos, por mês$/); assert.match(P[1], /ticket$/); assert.match(P[2], /tempo de casa$/);
  assert.equal(K.deOlho(Q, false)[0], '3 com contrato');
});

test('contratos: o cartão do Vorcaro, o mês a mês e o formulário', () => {
  const L = K.laranja(Q, true);
  assert.deepEqual([L.caso, L.rotulo, L.numero, L.titulo, L.abrir, L.ver, L.recorte], ['renovacao', 'renovação vencida', '2', 'contratos venceram ou renovam em 30 dias', '3', 'Ver os 2', 'em30']);
  assert.equal(L.apoio.replace(/\s/g, ' '), 'Gama venceu em 01/12 e Épsilon em 28/12: R$ 3.800 por mês.'); assert.doesNotMatch(K.laranja(Q, false).apoio, /R\$/);
  const semAgora = { ...Q, linhas: Q.linhas.filter((l) => K.grupoDe(l) !== 'agora'), vencidas: [] }, S2 = K.laranja(semAgora, true);
  assert.deepEqual([S2.caso, S2.numero, S2.titulo, S2.apoio, S2.ver], ['sem', '2', 'clientes ativos sem contrato', 'Beta, Delta. Nenhuma renovação em 30 dias.', 'Ver os 2']);
  assert.equal(K.laranja({ ...Q, linhas: [de('Alfa')] }, false).titulo, '1 contrato em dia'); assert.equal(K.laranja({ ...Q, linhas: [] }, true).caso, 'vazio');
  const M = K.mesAMes(D, HOJE);
  assert.ok(M.length >= 6 && M.length <= 12); assert.equal(M.at(-1).ativos, 5); // quem não tem data de entrada conta como antigo (regra da conta oficial)
  const R = K.resumoDaSerie(M, 'ativos'); assert.match(R.titulo, /^Mês a mês · ativos, \d+ meses$/); assert.match(R.apoio, /^[+-]?\d+ em \d+ meses$/);
  assert.equal(K.valoresDa(M, 'novos').length, M.length);
  assert.deepEqual(K.formDe(de('Alfa')), { cliente_id: '1', valor_mensal: '4500', inicio: '2026-02-01', renovacao: '2027-02-01', status: 'ativo', observacao: 'Reajuste em março.' });
  assert.deepEqual(K.formDe(de('Delta')), { cliente_id: '4', valor_mensal: '', inicio: '', renovacao: '', status: 'ativo', observacao: '' });
  assert.equal(K.recusa(K.formDe(de('Alfa'))), ''); assert.equal(K.recusa({ ...K.formDe(de('Alfa')), renovacao: '2026-01-01' }), 'A renovação não pode ser antes do início.'); assert.equal(K.recusa({ ...K.formDe(de('Alfa')), valor_mensal: 'abc' }), 'Valor mensal: um número de 0 a 10.000.000.');
  assert.deepEqual(K.corpo({ ...K.formDe(de('Alfa')), valor_mensal: ' 4.500,50 '.replace('.', '') }), { acao: 'contrato_salvar', cliente_id: '1', valor_mensal: '4500.50', inicio: '2026-02-01', renovacao: '2027-02-01', status: 'ativo', observacao: 'Reajuste em março.' });
  assert.deepEqual(K.candidatos(Q).map((l) => l.nome), ['Beta', 'Delta', 'Alfa', 'Épsilon', 'Gama']);
});
