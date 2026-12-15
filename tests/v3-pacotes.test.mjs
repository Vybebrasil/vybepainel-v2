// Produtos e pacotes no v3 (v3/src/regras/pacotes.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../v3/src/regras/pacotes.ts';

const lim = (t) => t.replace(/\s/g, ' ');
const pk = (id, nome, o = {}) => ({ id: String(id), nome, tipo: 'recorrente', preco: 2500, entregas: ['12 posts', '8 stories', '2 reels', 'Relatório'], carga: { criacao: 12, atendimento: 2 }, ativo: true, versao: '1', horas: 20, custo_hora: 50, captacoes: 1, custo_captacao: 200, custo: 1200, margem: 1300, margem_percentual: 52, zona_critica: false, ...o });
const D = { pode: { ver_dinheiro: true, editar_comercial: true, editar_pacotes: true },
  pacotes: [pk(1, 'Presença completa'), pk(2, 'Redes essenciais', { preco: 1500, custo: 1300, margem: 200, margem_percentual: 13.3, zona_critica: true }), pk(3, 'Vídeo institucional', { tipo: 'avulso', preco: 6000, custo: 4000, margem: 2000, margem_percentual: 33.3, entregas: [], carga: {} }),
    pk(4, 'Site novo', { tipo: 'avulso', preco: 0, custo: 900, margem: -900, margem_percentual: null, zona_critica: true }), pk(5, 'Plano antigo', { ativo: false })],
  capacidade: { capacidades: { criacao: 120 }, cargos: P.CARGOS }, produtos: { campeao: { pacote_id: '1', nome: 'Presença completa', ganhos: 3 }, ganhos: 5, ticket_medio_mensal: 2500.4, ticket_medio_avulso: null } };
const equipe = { ...D, pode: { ver_dinheiro: false, editar_comercial: false, editar_pacotes: false }, pacotes: D.pacotes.map(({ horas, custo_hora, captacoes, custo_captacao, custo, margem, margem_percentual, zona_critica, ...r }) => r), produtos: { campeao: D.produtos.campeao, ganhos: 5 } };

test('pacotes: fichas, filtro, linha, detalhe e vendidos', () => {
  assert.deepEqual(P.fichas(D, 'ativos').map((f) => [f.nome, f.n]), [['Ativos', 4], ['Mensal', 2], ['Avulso', 2], ['Rascunho', 1], ['Inativos', 1], ['Todos', 5], ['Zona crítica', 1]]);
  assert.deepEqual(P.fichas(equipe, 'ativos').map((f) => f.id), ['ativos', 'mensal', 'avulso', 'rascunho', 'inativos', 'todos']); assert.deepEqual([P.fichaValida(D, 'critica'), P.fichaValida(equipe, 'critica'), P.fichaValida(D, 'xx')], ['critica', 'ativos', 'ativos']);
  assert.deepEqual([P.filtrar(D, 'ativos', '').length, P.filtrar(D, 'critica', '').map((p) => p.nome), P.filtrar(D, 'todos', 'relatorio').length, P.filtrar(D, 'todos', 'video').map((p) => p.id)], [4, ['Redes essenciais'], 4, ['3']]);
  assert.deepEqual([P.vazio({ pacotes: [] }, ''), P.vazio(D, 'x'), P.vazio(D, '')], ['Nenhum pacote ainda. Os orçamentos e a carga do time saem daqui.', 'Nenhum pacote com esse texto.', 'Nenhum pacote neste filtro.']);
  const V = P.vendidosPorPacote([{ etapa: 'ganho', pacote_id: '1' }, { etapa: 'ganho', pacote_id: 1 }, { etapa: 'ganho', pacote_id: '3' }, { etapa: 'reuniao', pacote_id: '2' }, { etapa: 'ganho' }]); assert.deepEqual([[...V], P.vendidosPorPacote(null)], [[['1', 2], ['3', 1]], null]);
  const L = (k, v = V, d = D) => { const x = P.linha(d, d.pacotes[k], v); return [x.tipo, lim(x.preco), lim(x.custo), x.margem && [x.margem.pct, x.margem.tom], x.vendidos]; };
  assert.deepEqual([L(0), L(1), L(2), L(3), L(4), L(0, null), L(0, V, equipe)], [['mensal', 'R$ 2.500', 'R$ 1.200', [52, 'pronto'], '2 clientes'], ['mensal', 'R$ 1.500', 'R$ 1.300', [13, 'perigo'], '0 clientes'], ['avulso', 'R$ 6.000', 'R$ 4.000', [33, 'alerta'], '1 venda'], ['rascunho', 'sem preço', 'R$ 900', null, '—'], ['inativo', 'R$ 2.500', 'R$ 1.200', [52, 'pronto'], '0 clientes'], ['mensal', 'R$ 2.500', 'R$ 1.200', [52, 'pronto'], '—'], ['mensal', 'R$ 2.500', '—', null, '2 clientes']]);
  assert.equal(P.linha(D, D.pacotes[0], V).entregas, '12 posts, 8 stories, 2 reels');
  const A = P.detalhe(D, D.pacotes[0]); assert.deepEqual([A.linhas.map(lim), A.usar, A.editar], [['Entra: 12 posts, 8 stories, 2 reels, Relatório', '20 h por mês · Carga: Criação 12 · Atendimento 2 por mês', 'Custo R$ 1.200 · margem 52%'], true, true]);
  assert.deepEqual([P.detalhe(D, D.pacotes[2]).linhas.map(lim), P.detalhe(D, D.pacotes[3]).usar, P.detalhe(D, D.pacotes[4]).usar], [['Sem entregas cadastradas', '20 h', 'Custo R$ 4.000 · margem 33%'], false, false]);
  const E = P.detalhe(equipe, equipe.pacotes[0]); assert.deepEqual([E.linhas, E.usar, E.editar], [['Entra: 12 posts, 8 stories, 2 reels, Relatório', 'Carga: Criação 12 · Atendimento 2 por mês'], false, false]);
});

test('pacotes: a frase, os números, o pé, o cartão do VYBES e o que pede ação', () => {
  assert.deepEqual([P.frase(D), P.frase(equipe)], ['a esteira de produtos da Vybe · 4 ativos · custo e margem de cada um', 'a esteira de produtos da Vybe · 4 ativos']);
  assert.deepEqual(P.numeros(D).map((n) => [n.rotulo, lim(n.valor), n.sub, n.barra]), [['Produto campeão', 'Presença completa', '3 de 5 negócios ganhos', 60], ['Ticket mensal', 'R$ 2.500', 'média dos negócios ganhos em pacote mensal', null], ['Ticket avulso', '—', 'sem negócio avulso ganho', null]]);
  assert.deepEqual(P.numeros(equipe).map((n) => [n.rotulo, n.valor, n.sub])[1], ['Pacotes ativos', '4', '2 mensais · 2 avulsos']); assert.deepEqual(P.numeros({ pode: {}, pacotes: [] })[0].valor, 'Sem campeão');
  assert.deepEqual([P.deOlho(D), P.deOlho(equipe)], [['20% é a margem mínima da casa', '1 abaixo dela', '1 sem preço', '2 mensais e 2 avulsos'], ['1 sem preço', '2 mensais e 2 avulsos']]);
  const semRascunho = { ...D, pacotes: D.pacotes.filter((p) => p.id !== '4') }, semCritica = { ...semRascunho, pacotes: [D.pacotes[0]] };
  const c = (d) => { const l = P.laranja(d); return [l.caso, l.numero, l.titulo, l.alvo]; };
  assert.deepEqual([c(D), c(semRascunho), c(semCritica), c({ ...semCritica, produtos: {} }), c({ pode: {}, pacotes: [] })], [['semPreco', '', 'Site novo está sem preço', '4'], ['margem', '13%', 'de margem no Redes essenciais', '2'], ['campeao', '3', 'negócios ganhos com o Presença completa', undefined], ['esteira', '1', 'pacote ativo na esteira', undefined], ['vazio', '', 'Nenhum pacote cadastrado ainda', undefined]]);
  assert.equal(lim(P.laranja(semRascunho).apoio), 'O custo está em R$ 1.300. O mínimo da casa é 20%.');
  assert.deepEqual([P.pacoteDeReferencia(D).id, P.pacoteDeReferencia({ ...D, produtos: {} }).id, P.pacoteDeReferencia({ ...D, produtos: {}, pacotes: [D.pacotes[2], D.pacotes[4]] })], ['1', '1', null]);
  assert.deepEqual(P.pedeAcao(D).map((x) => [x.selo, x.texto, x.botao]), [['Zona crítica', 'Redes essenciais · margem 13%', 'Rever o pacote'], ['Sem preço', 'Site novo', 'Definir preço']]);
  assert.deepEqual(P.pedeAcao({ ...D, capacidade: { capacidades: {} } }).at(-1).selo, 'Sem capacidade'); assert.deepEqual(P.pedeAcao(equipe).map((x) => x.selo), ['Sem preço']);
});

test('pacotes: os formulários de pacote e de capacidade', () => {
  assert.deepEqual([P.num('2.500'), P.num('12.000,50'), P.num('2,5'), P.num('2.5'), P.num(''), P.num('abc')], [2500, 12000.5, 2.5, 2.5, 0, 0]);
  const F = P.formInicial(D, D.pacotes[0]); assert.deepEqual([F.nome, F.tipo, F.preco, F.entregas.split('\n').length, F.horas, F.carga.criacao, F.carga.gestao, F.ativo], ['Presença completa', 'recorrente', '2500', 4, '20', '12', '', true]);
  const N = P.formInicial(D); assert.deepEqual([N.nome, N.tipo, N.preco, N.ativo, Object.keys(N.carga).length], ['', 'recorrente', '', true, 5]);
  const pv = P.previa({ ...F, preco: '1.500', horas: '20', custo_hora: '62,5', captacoes: '1', custo_captacao: '100' }); assert.deepEqual([pv.custo, pv.margem, pv.pct, pv.critica, lim(pv.texto)], [1350, 150, 10, true, 'Custo estimado R$ 1.350 · margem R$ 150 (10%)']);
  assert.deepEqual([P.previa(F).critica, P.previa({ ...N, horas: '2', custo_hora: '10' }).critica, P.previa(N).critica], [false, true, false]);
  assert.deepEqual([P.recusa(D, N), P.recusa(D, { ...F, nome: 'x'.repeat(121) }), P.recusa(D, { ...F, preco: 'abc' }), P.recusa(D, { ...F, captacoes: '1,5' }), P.recusa(D, { ...F, entregas: Array(41).fill('a').join('\n') }), P.recusa(D, { ...F, carga: { ...F.carga, gestao: '2000' } }), P.recusa(D, F)],
    ['Informe o nome.', 'Nome: máximo de 120 caracteres.', 'Preço inválido.', 'Captações: use número inteiro.', 'No máximo 40 entregas por pacote.', 'Carga de Gestão inválida.', '']);
  assert.deepEqual(P.corpo(D, { ...F, preco: '2.600,50', entregas: ' a \n\n b ', ativo: false }, D.pacotes[0]), { acao: 'pacote_salvar', id: '1', versao: '1', nome: 'Presença completa', tipo: 'recorrente', preco: 2600.5, entregas: ['a', 'b'], horas: 20, custo_hora: 50, captacoes: 1, custo_captacao: 200, ativo: false, carga: { criacao: 12, atendimento: 2 } });
  assert.equal('id' in P.corpo(D, { ...N, nome: 'Novo' }), false);
  const C = P.capacidadeInicial(D); assert.deepEqual([C.criacao, C.gestao, P.recusaDaCapacidade(D, { ...C, gestao: '1,5' }), P.recusaDaCapacidade(D, C)], ['120', '', 'Capacidade de Gestão inválida.', '']);
  assert.deepEqual(P.corpoDaCapacidade(D, { ...C, gestao: '30' }), { acao: 'capacidade_salvar', capacidades: { criacao: 120, atendimento: 0, agendamento: 0, producao: 0, gestao: 30 } });
});
