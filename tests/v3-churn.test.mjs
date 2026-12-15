// Churn no v3 (v3/src/regras/churn.ts) sobre as contas oficiais (vybe-carteira-saude.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../v3/src/regras/churn.ts';

const HOJE = '2026-12-10', MES = '2026-12';
const cli = (id, nome, entrada, o = {}) => ({ id: String(id), nome, ativo: true, entrada, entrada_fonte: 'cadastro', saida: null, saida_fonte: null, valor: 2000, motivo_saida: '', ...o });
const D = { pode: { churn: true, ver_dinheiro: true }, contratos: { lista: [] }, clientes: [cli(1, 'Alfa', '2025-01-10'), cli(2, 'Beta', '2025-06-01'), cli(3, 'Gama', '2026-02-01'), cli(4, 'Delta', '2026-03-01'),
  cli(5, 'Saiu Um', '2025-03-01', { ativo: false, saida: '2026-12-03', saida_fonte: 'registro', valor: 3000 }), cli(6, 'Saiu Dois', '2026-01-05', { ativo: false, saida: '2026-12-05', saida_fonte: 'ultima_peca', valor: 1500, motivo_saida: 'Achou caro.' }),
  cli(7, 'Saiu Antes', '2025-02-01', { ativo: false, saida: '2026-09-20', saida_fonte: 'desativacao', valor: 1000 })],
  churn: { disponivel: true, registros: [{ id: 'r1', cliente_id: '5', saiu_em: '2026-12-03', tipo: 'cancelamento', motivo: 'preco', detalhe: 'Cortou verba.', receita_mensal: 3000 }, { id: 'r2', cliente_id: '7', saiu_em: '2026-09-20', tipo: 'nao_renovou', motivo: 'resultado', detalhe: '', receita_mensal: 1000 }] } };
const Q = H.quadro(D, MES), de = (nome) => Q.todas.find((s) => s.nome === nome);

test('churn: o quadro oficial, os recortes, a ordem e os textos da linha', () => {
  assert.ok(Q, 'a conta oficial fechou'); assert.equal(Q.saidas, 2); assert.equal(Q.todas.length, 3); assert.equal(Q.periodo.rotulo, 'dezembro de 2026');
  assert.deepEqual([de('Saiu Um').classificado, de('Saiu Dois').classificado], [true, false]);
  assert.deepEqual(H.lista(Q, H.FILTRO_INICIAL).map((s) => s.nome), ['Saiu Dois', 'Saiu Um']);
  assert.deepEqual(H.lista(Q, { ...H.FILTRO_INICIAL, historico: true }).map((s) => s.nome), ['Saiu Dois', 'Saiu Um', 'Saiu Antes']);
  assert.deepEqual(H.lista(Q, { ...H.FILTRO_INICIAL, ordem: 'receita' }).map((s) => s.nome), ['Saiu Um', 'Saiu Dois']);
  assert.deepEqual(H.lista(Q, { ...H.FILTRO_INICIAL, recorte: 'sem' }).map((s) => s.nome), ['Saiu Dois']);
  assert.deepEqual(H.contagens(Q, H.FILTRO_INICIAL), { todas: 2, cancelamento: 1, nao_renovou: 0, pausa: 0, sem: 1 }); assert.equal(H.contagens(Q, { ...H.FILTRO_INICIAL, historico: true }).nao_renovou, 1);
  assert.equal(H.tituloDaLista(Q, H.FILTRO_INICIAL), 'Quem saiu · 2 em dezembro de 2026'); assert.equal(H.tituloDaLista(Q, { ...H.FILTRO_INICIAL, historico: true }), 'Quem já saiu · 3 no histórico');
  assert.deepEqual(H.vazio(Q, { ...H.FILTRO_INICIAL, recorte: 'pausa' }), ['Nenhuma saída neste filtro.', 'Ver todas']);
  assert.deepEqual(H.vazio(H.quadro(D, '2026-10'), H.FILTRO_INICIAL), ['Ninguém saiu em outubro de 2026.', 'Mostrar o histórico']);
  assert.equal(H.frase(Q, 4, true), 'quem saiu, por quê e quanto levou · dezembro de 2026 · 4 ativos hoje'); assert.match(H.frase(Q, 1, false), /quanto tempo ficou .* 1 ativo hoje$/);
  const L = H.linha(de('Saiu Um'), true); assert.deepEqual([L.saiu, L.como, L.motivo, L.valor.replace(/\s/g, ' ')], ['03/12', 'cancelou', 'Preço', 'R$ 3.000']); assert.match(L.ficou, /^\d+ meses$/);
  assert.deepEqual([H.linha(de('Saiu Dois'), true).como, H.linha(de('Saiu Dois'), true).motivo, H.linha(de('Saiu Dois'), false).valor], ['sem tipo', 'sem motivo', '']);
  assert.deepEqual(H.detalhe(de('Saiu Um')), ['Saiu em 03/12/26 · Cancelamento · Preço', '“Cortou verba.”']);
  assert.deepEqual(H.detalhe(de('Saiu Dois')), ['Saiu em 05/12/26 (estimada pela última peça) · sem tipo · sem motivo', '“Achou caro.”']);
});

test('churn: os três números, por mês, motivos, retenção e o cartão do VYBES', () => {
  const N = H.numeros(Q, true);
  assert.equal(N[0].rotulo, 'Taxa de churn em dezembro de 2026'); assert.match(N[0].valor, /^\d+(,\d)?%$/); assert.match(N[0].sub, /^2 saídas em 6 clientes/);
  assert.deepEqual([N[1].rotulo, N[1].valor.replace(/\s/g, ' '), N[1].sub], ['Receita perdida', 'R$ 4.500', 'por mês, com as 2 saídas de dezembro de 2026']);
  assert.equal(N[2].rotulo, 'Tempo até sair'); assert.match(N[2].valor, /^\d+ meses$/);
  const semDinheiro = H.numeros(Q, false)[1]; assert.deepEqual([semDinheiro.rotulo, semDinheiro.valor, semDinheiro.sub], ['Saídas', '2', '1 cancelou · 1 sem tipo']);
  const P = H.porMes(Q, MES); assert.deepEqual(P.map((x) => [x.rotulo, x.n]), [['jul', 0], ['ago', 0], ['set', 1], ['out', 0], ['nov', 0], ['dez', 2]]); assert.deepEqual([P[5].pct, P[2].pct], [100, 50]);
  assert.deepEqual(H.motivos(Q.lista).map((x) => [x.rotulo, x.n]), [['Preço', 1], ['Sem motivo registrado', 1]]); assert.deepEqual(H.motivos(Q.todas).map((x) => x.rotulo), ['Preço', 'Resultado', 'Sem motivo registrado']);
  const R = H.retencao(D, HOJE); assert.deepEqual(R.colunas, [1, 2, 3, 6, 12]); assert.ok(R.linhas.length > 0);
  assert.deepEqual(['pronto', '', 'ajuste', 'perigo', 'cinza'], [95, 75, 55, 20, null].map(H.tomDaRetencao));
  assert.deepEqual(H.porAno(D), [{ ano: '2026', pct: 67, sub: '2 de 3' }, { ano: '2025', pct: 50, sub: '2 de 4' }]);
  const L = H.laranja(Q, true, [{ nome: 'Alfa', score: 31 }]);
  assert.deepEqual([L.caso, L.numero, L.titulo, L.apoio, L.alvo.nome], ['semMotivo', '1', 'saída de dezembro de 2026 sem motivo', 'Saiu Dois saiu em 05/12. Sem o motivo, a retenção não aprende.', 'Saiu Dois']);
  const todasCom = { ...Q, lista: Q.lista.filter((s) => s.classificado) };
  assert.deepEqual([H.laranja(todasCom, true, [{ nome: 'Alfa', score: 31 }]).caso, H.laranja(todasCom, true, [{ nome: 'Alfa', score: 31 }]).apoio], ['risco', 'Alfa está com nota 31 na Saúde da carteira.']);
  assert.equal(H.laranja(todasCom, true, []).caso, 'saidas'); assert.match(H.laranja(todasCom, true, []).apoio.replace(/\s/g, ' '), /^R\$ 4\.500 por mês\. Mais por /);
  assert.deepEqual([H.laranja(H.quadro(D, '2026-10'), true, []).titulo, H.laranja(H.quadro(D, '2026-10'), true, []).apoio], ['Ninguém saiu em outubro de 2026', '3 saídas no histórico.']);
});

test('churn: o formulário da saída e quem entra em "Registrar saída"', () => {
  assert.deepEqual(H.formDe(de('Saiu Um')), { cliente_id: '5', saiu_em: '2026-12-03', tipo: 'cancelamento', motivo: 'preco', receita_mensal: '3000', detalhe: 'Cortou verba.' });
  const novo = H.formDe(de('Saiu Dois')); assert.deepEqual([novo.tipo, novo.motivo, novo.detalhe], ['cancelamento', 'preco', 'Achou caro.']); // o motivo livre do cadastro vira o ponto de partida
  assert.equal(H.recusa(novo, HOJE), ''); assert.equal(H.recusa({ ...novo, saiu_em: '' }, HOJE), 'Informe a data de saída.'); assert.equal(H.recusa({ ...novo, saiu_em: '2026-12-11' }, HOJE), 'A data de saída não pode ser no futuro.');
  assert.equal(H.recusa({ ...novo, motivo: 'outro', detalhe: ' ' }, HOJE), 'Em "Outro", conte o que aconteceu.'); assert.equal(H.recusa({ ...novo, receita_mensal: 'x' }, HOJE), 'Receita mensal: um número de 0 a 10.000.000.');
  assert.deepEqual(H.corpo({ ...novo, receita_mensal: '1500,50', detalhe: ' Achou caro. ' }), { acao: 'churn_registrar', cliente_id: '6', saiu_em: '2026-12-05', tipo: 'cancelamento', motivo: 'preco', receita_mensal: '1500.50', detalhe: 'Achou caro.' });
  assert.deepEqual(H.candidatos(Q).map((c) => c.texto), ['Saiu Dois · saiu em 05/12/26 · sem motivo', 'Saiu Um · saiu em 03/12/26', 'Saiu Antes · saiu em 20/09/26']);
});
