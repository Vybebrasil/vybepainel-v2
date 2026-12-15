// Onboarding no v3 (v3/src/regras/onboarding.ts): situação, grupos, fichas, demora, o cartão do Mateus e o editor.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as O from '../v3/src/regras/onboarding.ts';

const HOJE = '2026-12-10';
const ETAPAS = [{ id: 'cadastro', nome: 'Cadastro', itens: [{ id: 'ficha', texto: 'Ficha completa' }, { id: 'drive', texto: 'Pasta no Drive' }] }, { id: 'kickoff', nome: 'Kickoff', itens: [{ id: 'reuniao', texto: 'Reunião de kickoff' }] }, { id: 'checklist', nome: 'Checklist', itens: [{ id: 'acessos', texto: 'Acessos recebidos' }] }];
const onb = (id, cliente, atual, dias, o = {}) => { const k = atual ? ETAPAS.findIndex((e) => e.id === atual) : ETAPAS.length;
  return { cliente_id: String(id), cliente, iniciado_em: '2026-11-20T10:00:00Z', encerrado_em: null, etapas: { cadastro: { responsavel_id: '1', feitos: { ficha: { em: '2026-11-21T10:00:00Z', por: 'Paulo' } } } },
    situacao: { concluido: !atual, atual: atual ? { id: atual, nome: ETAPAS[k].nome, responsavel_id: o.semDono ? null : '1', dias_parada: dias } : null,
      etapas: ETAPAS.map((e, n) => ({ id: e.id, nome: e.nome, total: e.itens.length, feitos: n < k ? e.itens.length : 0, concluida: n < k, responsavel_id: '1', concluida_em: n < k ? `2026-11-2${2 + n * 3}T10:00:00Z` : null, dias_parada: n === k ? dias : null })) }, ...o.mais }; };
const D = { pode: { etapas: true, onboarding_todos: false }, meus_clientes: ['1', '9'], etapas: ETAPAS, pessoas: [{ id: '1', nome: 'Paulo' }], clientes: [{ id: '1', nome: 'Alfa', ativo: true }, { id: '9', nome: 'Nove', ativo: true }, { id: '8', nome: 'Oito', ativo: true }, { id: '7', nome: 'Sete', ativo: false }],
  onboarding: { disponivel: true, clientes: [onb(1, 'Alfa', 'kickoff', 9), onb(2, 'Beta', 'cadastro', 2), onb(3, 'Gama', 'cadastro', 0, { semDono: true }), onb(4, 'Delta', null, 0), onb(5, 'Épsilon', 'checklist', 7),
    onb(6, 'Zeta', null, 0, { mais: { encerrado_em: '2026-12-05T10:00:00Z' } }), onb(7, 'Eta', null, 0, { mais: { encerrado_em: '2026-11-30T10:00:00Z', iniciado_em: '2026-11-10T10:00:00Z' } })] } };
const de = (nome) => D.onboarding.clientes.find((o) => o.cliente === nome);

test('onboarding: a situação de cada um, os grupos e a frase do alto', () => {
  assert.deepEqual(['Alfa', 'Beta', 'Gama', 'Delta', 'Zeta'].map((n) => [O.situacao(de(n)).tipo, O.situacao(de(n)).texto, O.situacao(de(n)).pedeAcao]),
    [['parado', 'Parado · 9 dias', true], ['andando', 'Andando · 2 dias', false], ['semDono', 'Sem responsável', true], ['pronto', 'Pronto para encerrar', true], ['encerrado', 'Encerrado em 05/12/26', false]]);
  const G = O.grupos(D, O.FILTRO_INICIAL);
  assert.deepEqual([G.agora.map((x) => x.o.cliente), G.andando.map((x) => x.o.cliente), G.encerrados.length], [['Alfa', 'Épsilon', 'Delta', 'Gama'], ['Beta'], 0]);
  assert.deepEqual(O.grupos(D, { ...O.FILTRO_INICIAL, encerrados: true }).encerrados.map((x) => x.o.cliente), ['Zeta', 'Eta']);
  assert.deepEqual(O.grupos(D, { ...O.FILTRO_INICIAL, etapa: 'cadastro' }).agora.map((x) => x.o.cliente), ['Gama']);
  assert.deepEqual(O.grupos(D, { ...O.FILTRO_INICIAL, busca: 'EPSILON' }).agora.map((x) => x.o.cliente), ['Épsilon']); // sem acento
  assert.equal(O.frase(D), 'cliente novo ou contrato novo · 5 em entrada · 2 parados');
  assert.equal(O.frase({ onboarding: { disponivel: true, clientes: [de('Alfa')] } }), 'cliente novo ou contrato novo · 1 em entrada · 1 parado há 9 dias');
  assert.equal(O.frase({ onboarding: { disponivel: false } }), 'cliente novo ou contrato novo');
  assert.deepEqual([O.podeMexer(D, '1'), O.podeMexer(D, '2'), O.podeMexer({ ...D, pode: { onboarding_todos: true } }, '2')], [true, false, true]);
  assert.deepEqual(O.candidatos(D).map((c) => c.nome), ['Nove']); // ativo, sem esteira aberta, em que pode mexer
});

test('onboarding: fichas, demora, de olho, a linha e o cartão do Mateus', () => {
  const F = O.fichas(D, HOJE);
  assert.deepEqual(F.etapas.map((e) => [e.numero, e.nome, e.n, e.sub, e.tom]), [[1, 'Cadastro', 2, 'há 2 dias', ''], [2, 'Kickoff', 1, 'há 9 dias', 'perigo'], [3, 'Checklist', 1, 'há 7 dias', 'perigo']]);
  assert.deepEqual(F.concluidos, { nome: 'Concluídos dez', n: 1, sub: 'em 15 dias', tem: true });
  const M = O.demora(D);
  assert.deepEqual(M.map((l) => [l.nome, l.texto, l.agora]), [['Cadastro', '4 dias', '2 clientes agora'], ['Kickoff', '3 dias', '1 cliente agora'], ['Checklist', '3 dias', '1 cliente agora']]);
  assert.equal(M[0].itens, 'ficha completa · pasta no drive'); assert.equal(M[0].pct, 100); assert.equal(M[1].pct, 75);
  assert.deepEqual(O.deOlho(D, HOJE), { tempo: '18 dias tempo médio de entrada', concluidos: '1 concluído em dez', parados: '2 parados há 6 dias ou mais', maisParado: '1' });
  assert.deepEqual(O.trilha(de('Alfa')), { passos: ['ok', 'parada', 'falta'], rotulo: 'Etapa 2 de 3' }); assert.deepEqual(O.trilha(de('Beta')).passos, ['vez', 'falta', 'falta']); assert.equal(O.trilha(de('Delta')).rotulo, 'Todas as etapas feitas');
  assert.deepEqual(O.oQueFalta(de('Beta'), ETAPAS), ['Pasta no Drive']);
  assert.deepEqual(['Alfa', 'Delta', 'Zeta', 'Beta'].map((n) => O.quando(de(n), O.situacao(de(n)))), ['há 9 dias', 'pronto', '05/12/26', 'há 2 dias']);
  const a = (n, pode = true) => O.acao(de(n), O.situacao(de(n)), pode);
  assert.deepEqual([a('Alfa'), a('Beta'), a('Gama'), a('Delta'), a('Zeta'), a('Alfa', false)].map((x) => x.texto), ['Marcar o kickoff', 'Ver o checklist', 'Definir responsável', 'Encerrar onboarding', 'Reabrir', 'Ver etapas']);
  const L = O.laranja(D);
  assert.deepEqual([L.caso, L.numero, L.titulo, L.apoio, L.botao, L.alvo], ['parado', '9 dias', 'em Kickoff com Alfa', 'Falta Reunião de kickoff. Mais 1 cliente parado.', 'Marcar o kickoff', '1']);
  const so = (lista) => O.laranja({ ...D, onboarding: { disponivel: true, clientes: lista } });
  assert.deepEqual([so([de('Gama'), de('Delta')]).titulo, so([de('Gama')]).titulo, so([de('Gama')]).botao], ['clientes pedem ação na entrada', 'Gama pede ação na entrada', 'Ver Gama']);
  assert.equal(so([de('Beta')]).titulo, '1 cliente entrando · nenhum travou.'); assert.equal(so([]).caso, 'ninguem'); assert.equal(O.laranja({ onboarding: { disponivel: false } }).caso, 'desligado');
  assert.equal(O.feitoPor({ em: '2026-11-21T10:00:00Z', por: 'Paulo' }), 'Paulo · 21/11/26'); assert.equal(O.feitoPor(undefined), '');
});

test('onboarding: o editor das etapas e os pedidos', () => {
  assert.equal(O.novoId('Reunião de Kickoff!', 'ab12c'), 'reuniao_de_kickoff_ab12c'); assert.equal(O.novoId('', 'ab12c'), 'item_ab12c'); assert.ok(O.novoId('x'.repeat(80), 'ab12c').length <= 40);
  assert.equal(O.recusaDasEtapas(ETAPAS), ''); assert.equal(O.recusaDasEtapas([]), 'A esteira tem de 1 a 12 etapas.'); assert.equal(O.recusaDasEtapas([{ id: 'a', nome: ' ', itens: [] }]), 'Toda etapa precisa de nome.');
  assert.equal(O.recusaDasEtapas([{ id: 'a', nome: 'A', itens: Array.from({ length: 16 }, (_, k) => ({ id: `i${k}`, texto: 'x' })) }]), 'Cada etapa tem até 15 itens.');
  assert.deepEqual(O.CORPO.etapas([{ id: 'a', nome: ' Cadastro ', itens: [{ id: 'i1', texto: ' Ficha ' }, { id: 'i2', texto: '  ' }] }]), { acao: 'etapas_salvar', etapas: [{ id: 'a', nome: 'Cadastro', itens: [{ id: 'i1', texto: 'Ficha' }] }] });
  assert.deepEqual(O.CORPO.iniciar('9', true), { acao: 'onboarding_iniciar', cliente_id: '9', novo_contrato: true }); assert.deepEqual(O.CORPO.iniciar('9', false), { acao: 'onboarding_iniciar', cliente_id: '9' });
  assert.deepEqual(O.CORPO.responsavel('1', 'cadastro', ''), { acao: 'onboarding_responsavel', cliente_id: '1', etapa: 'cadastro', pessoa_id: null });
  assert.deepEqual(O.CORPO.marcar('1', 'cadastro', 'ficha', true), { acao: 'onboarding_marcar', cliente_id: '1', etapa: 'cadastro', item: 'ficha', feito: true });
  assert.deepEqual(O.etapasDe({}).map((e) => e.nome), ['Cadastro', 'Questionário e kickoff', 'Checklist']); assert.equal(O.etapasDe({ etapas: [], etapas_padrao: ETAPAS }).length, 3);
});
