// Agentes no v3, o resto (v3/src/regras/agentesMais.ts): cartão, aprovar em lote, meta e o mapa.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../v3/src/regras/agentesMais.ts';
import * as G from '../v3/src/regras/agentes.ts';

const AGORA = Date.parse('2026-12-11T15:00:00Z'), h = (n) => new Date(AGORA - n * 3600e3).toISOString();
const AG = [['concierge', 'Mateus', 'sombra'], ['design', 'Danilo', 'sombra'], ['automacao', 'Cícero', 'ativo']].map(([setor, agente, estado]) => ({ setor, agente, nome: setor, funcao: '', estado }));
const perfis = { concierge: { perfil: { licoes: [{ id: 'l1', texto: 'Regra A', estado: 'em_revisao' }], numeros: { acerto: 82.44 } } }, design: { perfil: { achados: { abertos: [{ chave: 'd1', gravidade: 'alta', fato: 'Peça sem arte', primeiraVez: h(20) }, { chave: 'd3', gravidade: 'media', fato: 'Paradas' }] }, numeros: { acerto: 58 } } }, automacao: { perfil: { numeros: { acerto: null } } } };
const F = G.fila({ agentes: AG, perfis, atividades: { automacao: { setor: 'automacao', ultimos: [{ estado: 'falhou', em: h(1), tarefa: 'Recalcular', erro: 'Sem resposta' }] } }, pedidos: [{ id: 'ab12', setor: 'concierge', resumo: 'Responder a Hellen', previa: 'Oi!', status: 'pendente', criadoEm: h(2), expiraEm: h(-4) }], agora: AGORA });

test('agentes: o cartão da frente, a lista compacta e aprovar em lote', () => {
  assert.deepEqual(F.decidir.map((i) => i.tipo), ['falha', 'aprovacao', 'achado', 'licao']);
  const C = M.cartao(F.decidir[1], AG, true, AGORA, false); assert.equal(C.rotulo, 'Mateus · Pedido, Pede o seu OK, vence em 4 h'); assert.equal(C.prova, 'Oi!'); assert.deepEqual(C.botoes.map((b) => b.nome), ['Aprovar', 'Recusar']); assert.equal(C.abrir, 'concierge');
  assert.deepEqual(M.cartao(F.decidir[2], AG, true, AGORA, false).botoes.map((b) => b.acao), ['resolvido', 'ignorar', 'errado'], 'AG-11'); assert.equal(M.cartao(F.decidir[0], AG, true, AGORA, false).efeito, 'Abra Cícero para ver o que parou.'); assert.equal(M.cartao(F.decidir[1], AG, false, AGORA, false).semDono, 'Só um dono decide.');
  assert.equal(M.cartao(undefined, AG, true, AGORA, true).titulo, 'Lendo o que cada agente deixou para você'); assert.equal(M.cartao(undefined, AG, true, AGORA, false).rotulo, 'VYBES · tudo em dia');
  assert.deepEqual(M.compacta(F, F.decidir[2].id, AG, AGORA).map((x) => x.marca), ['', '', 'Agora', 'Depois'], 'AG-4: a marca segue o cartão'); assert.equal(M.peDaFila(F), 'Vigiando 1 achado, sem urgência');
  const L = M.aprovaveis(F); assert.deepEqual(L.map((i) => i.tipo), ['aprovacao', 'licao']); assert.equal(M.perguntaDeTodos(L).texto, '1 pedido de agente em sombra é executado pela central agora e 1 lição passa a valer sempre.');
  assert.deepEqual(M.corposDeAprovar(L[0]), [{ etapa: 'aprovacao', id: 'ab12', decisao: 'aprovar', motivo: '' }]); assert.deepEqual(M.corposDeAprovar(L[1]), [{ etapa: 'achado', licao: 'l1', acao: 'incorporar' }]);
  assert.equal(M.avisoDeTodos(2, 2, []), '2 aprovados.'); assert.equal(M.avisoDeTodos(1, 2, [{ titulo: 'Cotação', motivo: 'sem e-mail' }]), '1 de 2 aprovados. "Cotação": sem e-mail');
});

test('agentes: a meta, a linha do acerto e o mapa', () => {
  const S = { meta: { meta: 75, configurado: false }, acerto: { a: { pontos: [{ dia: '2026-12-09', valor: 80 }, { dia: '2026-12-10', valor: 90 }] }, b: { pontos: [{ dia: '2026-12-10', valor: 70 }, { dia: '2026-12-11', valor: 60 }] } } };
  assert.deepEqual(M.serieDaMedia(S), [80, 80, 60], 'a média é por dia, não por posição'); assert.deepEqual(M.serieDoAgente(S, 'a'), [80, 90]); assert.deepEqual(M.serieDoAgente(S, 'x'), []);
  assert.equal(M.textoDaMeta(S), 'Meta de acerto · 75% (padrão)'); assert.equal(M.textoDaMeta(undefined), ''); assert.equal(M.problemaDaMeta('80'), ''); for (const v of ['0', '101', '7,5', '']) assert.ok(M.problemaDaMeta(v), v);
  assert.deepEqual(M.acertosParaGravar(perfis), { concierge: 82.4, design: 58 }); assert.equal(M.notaComMeta(perfis.design, S), '17 pontos abaixo da meta de 75%'); assert.equal(M.notaComMeta(perfis.concierge, S), 'na meta de 75%'); assert.equal(M.notaComMeta(perfis.automacao, S), '');
  const D = { geradoEm: h(3), contagem: { qwen: 1, logica: 1, misto: 1, vybe_os: 0, naoMapeadas: 1, modulosParados: 1 }, nos: [{ id: 'ag:design', tipo: 'agente', nome: 'Danilo', estado: 'sombra', numeros: { abertos: 2, acerto: 58 } }, { id: 'r1', tipo: 'rotina', nome: 'Conferência', motor: 'misto', quando: 'todo dia 07:30', origem: 'core/x.js', ultimaRodada: { em: h(5) } }, { id: 'r2', tipo: 'rotina', nome: 'Fechamento', motor: 'qwen', ligada: false }, { id: 'm1', tipo: 'modulo', nome: 'Estudo', motor: 'logica', ligado: false },
    { id: 'f1', tipo: 'fonte', nome: 'Vybe OS', origem: 'vybe-api.js' }, { id: 'me1', tipo: 'memoria', nome: 'Achados' }, { id: 'motor:qwen', tipo: 'motor', fila: { ocupado: true, esperando: 2, feitos: 1, falhas: 0, descartados: 3 } }],
    ligacoes: [{ de: 'ag:design', para: 'r1', tipo: 'dono' }, { de: 'ag:design', para: 'r2', tipo: 'dono' }, { de: 'ag:design', para: 'm1', tipo: 'dono' }, { de: 'f1', para: 'r1', tipo: 'le' }, { de: 'r1', para: 'me1', tipo: 'escreve' }, { de: 'r2', para: 'me1', tipo: 'realimenta' }] };
  const T = M.mapa(D, 'todos'); assert.deepEqual(T.filtros.map((f) => f.n), [3, 1, 1, 1, 0]); assert.equal(T.gerado, 'gerado do código em sex, 11/12, 09:00');
  assert.deepEqual(T.notas, ['1 módulo de Qwen existe no código e ainda não é chamado (aparece como "parado").', '1 rotina sem origem conferida.', 'Fila do Qwen agora: trabalhando, 2 esperando, 1 feito, 0 falhas, 3 descartados.']);
  assert.equal(T.agentes[0].sub, 'sombra · 2 achados em aberto · acerto 58%'); assert.deepEqual(T.agentes[0].itens.map((i) => [i.nome, i.le, i.motores, i.escreve, i.linha, i.parado]), [['Conferência', ['Vybe OS'], ['lógica fixa', 'Qwen'], ['Achados'], 'todo dia 07:30 · última rodada sex, 11/12, 07:00', false], ['Fechamento', [], ['Qwen'], ['Achados'], 'desligada', true], ['Estudo', [], ['lógica fixa'], [], 'parado: existe no código, ninguém chama', true]]);
  assert.deepEqual(M.mapa(D, 'qwen').agentes[0].itens.map((i) => i.nome), ['Fechamento']); assert.deepEqual(M.mapa(D, 'vybe_os').agentes, []); assert.deepEqual(T.fontes.map((f) => f.sub), ['fonte · lida por 1 rotina', 'memória · lida por 0 rotinas · alimentada por 1']);
});

test('agentes: o selo do menu e o bloco do Hoje', () => {
  assert.deepEqual(M.seloDaFila(0), { texto: '', dica: '' }); assert.equal(M.seloDaFila(1).dica, '1 coisa espera você nos Agentes'); assert.equal(M.seloDaFila(120).texto, '99+');
  const V = M.viram(F, AG, true, AGORA); assert.equal(V.total, 4); assert.equal(V.mais, '+ 1'); assert.deepEqual(V.linhas.map((x) => [x.letra, x.titulo, x.sub]), [['C', 'Recalcular', 'Cícero · Parou com falha'], ['M', 'Responder a Hellen', 'Mateus · Pede o seu OK'], ['D', 'Peça sem arte', 'Danilo · Urgente']]);
  assert.equal(M.viram(F, AG, true, AGORA, 9).mais, ''); assert.equal(M.estadoDoViram({ pode: false, lendo: false, semLeitura: false, total: 0 }), 'Os achados vão para os donos'); assert.equal(M.estadoDoViram({ pode: true, lendo: true, semLeitura: false, total: 0 }), 'Lendo os agentes'); assert.equal(M.estadoDoViram({ pode: true, lendo: false, semLeitura: false, total: 0 }), 'Nada esperando você'); assert.equal(M.estadoDoViram({ pode: true, lendo: false, semLeitura: false, total: 2 }), '');
});
