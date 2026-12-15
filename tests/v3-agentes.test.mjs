// Agentes no v3 (v3/src/regras/agentes.ts): a fila do dono, quem é quem e as decisões.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../v3/src/regras/agentes.ts';

const AGORA = Date.parse('2026-12-11T15:00:00Z'), h = (n) => new Date(AGORA - n * 3600e3).toISOString();
const AG = [['concierge', 'Mateus', 'sombra'], ['copy', 'Augusto', 'ativo'], ['design', 'Danilo', 'sombra'], ['midia', 'Ícaro', 'sombra'], ['bi', 'Alex', 'sombra'], ['automacao', 'Cícero', 'ativo'], ['compras', 'Nestor', 'sombra'], ['sdr', 'Otávio', 'planejado']].map(([setor, agente, estado]) => ({ setor, agente, nome: `Setor ${setor}`, funcao: `Função ${setor}`, estado }));
const ach = (chave, gravidade, tipo, cliente, fato, horas, ref = '') => ({ chave, gravidade, tipo, cliente, fato, ref, prova: 'prova', sugestao: 'sugestão', primeiraVez: h(horas), vezes: 2 });
const P = (abertos = [], licoes = [], acerto = null, subirNivel = null) => ({ ok: true, perfil: { achados: { abertos }, licoes, numeros: { acerto }, projecao: { subirNivel } } });
const perfis = { concierge: P([], [{ id: 'l1', texto: 'Bar do Zé só responde depois das 14h', prova: '4 conversas', estado: 'em_revisao', criadaEm: h(50) }], 82),
  copy: P([], [{ id: 'l7', texto: 'bar do zé só responde  depois das 14h', estado: 'em_revisao', criadaEm: h(90) }, { id: 'l8', texto: 'Já vale', estado: 'incorporada' }], 91, 'acerto de 91%'),
  design: P([ach('d1', 'alta', 'prazo', 'Gonzalez', 'Gonzalez: peça vence amanhã sem arte', 20, 'vybe:2010'), ach('d2', 'alta', 'prazo', 'Hellen', 'Hellen: peça vence amanhã sem arte', 18), ach('d3', 'media', 'fila', '', 'Três peças paradas', 40)], [], 58),
  midia: P([ach('m1', 'alta', 'verba', 'Copirecê', 'Copirecê: a verba parou ontem', 14)], [], 67), bi: P([ach('m1b', 'alta', 'verba', 'Copirecê', 'Copirecê: a verba parou ontem', 13)], [], 88, '20 decisões, 85% aceitas'), compras: { ok: false, error: 'Sem perfil da central agora.' } };
const atividades = { automacao: { setor: 'automacao', modo: 'ativo', ultimos: [{ estado: 'falhou', em: h(1), tarefa: 'Recalcular prioridades', erro: 'Sem resposta' }] }, compras: { setor: 'compras', modo: 'pausado' },
  concierge: { setor: 'concierge', modo: 'sombra', ultimos: [{ estado: 'aguardando_aprovacao', em: h(0.05), tarefa: 'Lembrete da Bia', ferramenta: 'executor_aprovacao', ref: 'x9' }, { estado: 'aguardando_aprovacao', em: h(1), tarefa: 'Velho', ferramenta: 'executor_aprovacao', ref: 'x8' }, { estado: 'aguardando_aprovacao', em: h(2), tarefa: 'Pela porta', ferramenta: 'porta_aprovacao', ref: 'x7' }] },
  design: { setor: 'design', modo: 'sombra', ultimos: [{ estado: 'concluida', em: h(2), tarefa: 'Fechou', ref: 'p4' }, { estado: 'aguardando_aprovacao', em: h(30), tarefa: 'Trocar responsável', ferramenta: 'proposta', ref: 'p3' }, { estado: 'aguardando_aprovacao', em: h(40), tarefa: 'Já fechada', ferramenta: 'proposta', ref: 'p4' }] } };
const pedidos = [{ id: 'ab12', setor: 'concierge', resumo: 'Responder a Hellen', destino: 'grupo da Hellen', previa: 'Oi, Hellen!', status: 'pendente', criadoEm: h(2), expiraEm: h(-4) }, { id: 'zz99', setor: 'concierge', resumo: 'Vencido', status: 'pendente', criadoEm: h(30), expiraEm: h(1) }, { id: 'cd34', setor: 'compras', resumo: 'Cotação', status: 'pendente', criadoEm: h(5), expiraEm: h(-0.5) }, { id: 'ee55', setor: 'compras', resumo: 'Decidido', status: 'aprovado', expiraEm: h(-5) }];
const F = G.fila({ agentes: AG, perfis, atividades, pedidos, agora: AGORA });

test('agentes: a fila junta pedidos, falhas, achados urgentes, lições e autonomia, na ordem dita', () => {
  assert.deepEqual(F.decidir.map((i) => i.tipo), ['falha', 'aprovacao', 'aprovacao', 'grupo', 'achado', 'licao', 'nivel']);
  assert.deepEqual(F.decidir.filter((i) => i.tipo === 'aprovacao').map((i) => i.pedido), ['cd34', 'ab12'], 'vencido e decidido ficam fora; o mais antigo primeiro');
  const g = F.decidir[3]; assert.equal(g.titulo, '2 clientes: peça vence amanhã sem arte'); assert.deepEqual(g.chaves, ['d1', 'd2']); assert.equal(g.membros.length, 2); assert.match(g.detalhe, /^Gonzalez e Hellen/);
  const a = F.decidir[4]; assert.deepEqual(a.setores, ['midia', 'bi'], 'o mesmo achado de dois agentes vira um'); assert.deepEqual(a.chaves, ['m1', 'm1b']); assert.equal(a.em, Date.parse(h(14)));
  const l = F.decidir[5]; assert.deepEqual(l.licoes, ['concierge:l1', 'copy:l7'], 'a mesma lição, escrita igual, vira uma');
  assert.deepEqual(F.decidir.filter((i) => i.tipo === 'nivel').map((i) => i.setores[0]), ['bi'], 'AG-2: quem já é ativo não pede autonomia');
  assert.deepEqual(F.acompanhar, [{ setor: 'design', n: 1, mais: 'Três peças paradas' }]);
  assert.deepEqual(F.esperando.map((x) => [x.tipo, x.titulo]), [['acao', 'Lembrete da Bia'], ['proposta', 'Trocar responsável']], 'fora: mais de 10 min, a porta de aprovação e a proposta já fechada');
});

test('agentes: a linha, as contagens e quem é quem dizem o que mostram', () => {
  const L = (i, dono = true) => G.linha(F.decidir[i], AG, dono, AGORA);
  assert.equal(L(1).lado, 'vence em 30 min', 'AG-22: menos de uma hora sai em minutos'); assert.equal(L(1).tom, 'perigo'); assert.equal(L(2).lado, 'vence em 4 h'); assert.deepEqual(L(2).botoes.map((b) => b.nome), ['Aprovar', 'Recusar']);
  assert.equal(L(3).selo, 'Urgente · 2 parecidos'); assert.deepEqual(L(3).botoes.map((b) => b.nome), ['Resolver os 2', 'Ignorar os 2']);
  assert.equal(L(4).quem, 'visto por Ícaro e Alex'); assert.deepEqual(L(4).botoes.map((b) => b.acao), ['resolvido', 'ignorar', 'errado'], 'AG-11: "Estava errado" ao alcance'); assert.equal(L(4).lado, 'há 14 h');
  assert.equal(G.linha(F.decidir[3].membros[0], AG, true, AGORA).peca, 'vybe:2010'); assert.equal(L(4).peca, '');
  assert.deepEqual(L(2, false).botoes, []); assert.equal(L(2, false).semDono, 'Só um dono decide.'); assert.equal(L(0, false).semDono, '');
  assert.match(G.linhaDeEspera(F.esperando[0], AG).detalhe, /10 minutos/);
  assert.deepEqual(G.contagens(F), { todos: 10, decidir: 7, esperando: 2, achados: 3, olho: 1 });
  assert.equal(G.subtitulo('sexta, 11 de dezembro', AG, atividades, F), 'sexta, 11 de dezembro · 2 ativos, 4 em sombra, 1 parado · 7 pedidos dependem de você');
  assert.deepEqual(G.fichas(AG, atividades).map((f) => [f.id, f.n]), [['todos', 8], ['ativo', 2], ['sombra', 4], ['parado', 1], ['planejado', 1]]);
  const Q = G.quemEQuem(AG, atividades, perfis, F, 'todos', '', AGORA); assert.equal(Q.length, 8, 'AG-7: a ficha mostra todos os que conta');
  const de = (s) => Q.find((x) => x.setor === s); assert.equal(de('compras').estado, 'Pausado, volta na data marcada'); assert.equal(de('compras').aperta, true); assert.equal(de('compras').nota, '—');
  assert.equal(de('design').linha, '1 pedido espera você'); assert.equal(de('design').tomDaNota, 'perigo'); assert.equal(de('sdr').linha, 'falta ligar as ferramentas'); assert.equal(de('automacao').aperta, true);
  assert.deepEqual(G.quemEQuem(AG, atividades, perfis, F, 'sombra', 'icaro', AGORA).map((x) => x.setor), ['midia']);
  assert.deepEqual(G.porAgente(F, AG).slice(0, 3).map((x) => [x.agente, x.n]), [['Mateus', 3], ['Danilo', 3], ['Alex', 2]].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')));
  const A = G.acerto(AG, atividades, perfis); assert.equal(A.valor, '77%'); assert.equal(A.lado, '5 com nota'); assert.equal(A.sub, 'Danilo abaixo de 60');
  assert.equal(G.AVISO_DA_LEITURA(3, 8, 0), 'Lendo 3 de 8 agentes na central do VYBES…'); assert.equal(G.AVISO_DA_LEITURA(8, 8, 1), 'A central não respondeu por 1 agente: a fila pode estar incompleta.');
});

test('agentes: toda decisão pergunta antes e manda um corpo por cópia', () => {
  const [, cot, ped, grupo, achado, licao] = F.decidir;
  assert.deepEqual(G.corpos(ped, 'recusar', '  não   agora '), [{ etapa: 'aprovacao', id: 'ab12', decisao: 'recusar', motivo: 'não agora' }]);
  assert.deepEqual(G.corpos(grupo, 'resolvido'), [{ etapa: 'achado', chave: 'd1', acao: 'resolvido' }, { etapa: 'achado', chave: 'd2', acao: 'resolvido' }]);
  assert.deepEqual(G.corpos(licao, 'incorporar'), [{ etapa: 'achado', licao: 'l1', acao: 'incorporar' }, { etapa: 'achado', licao: 'l7', acao: 'incorporar' }]);
  assert.match(G.perguntaDe(ped, 'aprovar', AG).texto, /Responder a Hellen\. Oi, Hellen!/); assert.ok(G.perguntaDe(ped, 'recusar', AG).campo);
  assert.equal(G.perguntaDe(grupo, 'ignorar', AG).titulo, 'Ignorar os 2 achados?'); assert.match(G.perguntaDe(achado, 'errado', AG).texto, /baixa o acerto de Ícaro e Alex\. Vale para Ícaro e Alex\./);
  assert.equal(G.avisoDe('aprovar', 1, { falhou: true, erro: 'sem e-mail' }), 'Aprovado, mas a ação falhou ao executar (sem e-mail). A decisão ficou registrada.'); assert.equal(G.avisoDe('resolvido', 2), '2 achados resolvidos.'); assert.equal(G.avisoDe('errado', 1), 'Anotado: conta no acerto do agente.');
  assert.equal(G.avisoDeParada(1, 2, 'A central recusou.'), '1 de 2 gravados. Parou: A central recusou.'); assert.ok(G.jaEstavaFeito('Esse achado já foi fechado.')); assert.equal(cot.pedido, 'cd34');
});
