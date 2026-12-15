// O perfil de um agente no v3 (v3/src/regras/agentePerfil.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../v3/src/regras/agentePerfil.ts';
import * as G from '../v3/src/regras/agentes.ts';

const AGORA = Date.parse('2026-12-11T15:00:00Z'), h = (n) => new Date(AGORA - n * 3600e3).toISOString(); // 12:00 na Bahia
const perfil = { numeros: { acerto: 58.4, abertos: 3, altas: 2, resolvidos7d: 6, errados7d: 1, horasAteResolver: 7.5, decididas14d: 12, aceitacao: 75 }, projecao: { tendencia: 'mais problemas aparecendo', proximas: [{ em: h(2), tipo: 'rotina', id: 'x', texto: 'Já passou' }, { em: h(-5), tipo: 'rotina', id: 'noite', texto: 'Fechamento do dia' }, { em: h(-20), tipo: 'atribuicao', id: 'at1', texto: 'Conferir as artes' }] },
  historico: { '2026-12-11': { concluidas: 4, falhas: 1 }, '2026-12-08': { concluidas: 2, falhas: 0 }, '2026-11-01': { concluidas: 99 } },
  rotinas: [{ id: 'd.manha', texto: 'Conferência', quando: 'todo dia 07:30', motor: 'logica', evita: 'Atraso', leNomes: ['Vybe OS'], geraNomes: ['Achados'], ligada: true, ultimaRodada: { em: h(5) } }, { id: 'd.noite', texto: 'Fechamento', motor: 'qwen', ligada: false, desligadaPor: 'Paulo', nova: true }, { id: 'd.l', texto: 'Lembretes', motor: 'outro', fixa: true }],
  achados: { abertos: [{ chave: 'd1', gravidade: 'alta', cliente: 'Gonzalez', fato: 'Peça sem arte', prova: 'Card', sugestao: 'Avisar', primeiraVez: h(20), vezes: 3, ref: 'vybe:2010', ficha: 'Ficha' }, { chave: 'd3', gravidade: 'media', fato: 'Três paradas', vezes: 1 }], resolvidos: [{ chave: 'd9', fato: 'Velho', estado: 'resolvido', fechadoEm: h(30), comoFechou: 'sumiu na conferência seguinte' }] },
  licoes: [{ id: 'l1', texto: 'Regra A', estado: 'em_revisao', prova: '3 vezes' }, { id: 'l2', texto: 'Regra B', estado: 'incorporada' }, { id: 'l3', texto: 'Regra C', estado: 'contestada' }] };

test('perfil do agente: estado, números e o que vem', () => {
  assert.equal(P.horaCurta(h(-5), AGORA), 'hoje 17:00'); assert.equal(P.horaCurta(h(-20), AGORA), 'amanhã 08:00'); assert.equal(P.horaCurta(h(20), AGORA), 'ontem 16:00'); assert.equal(P.horaCurta(h(-72), AGORA), 'seg 12:00');
  assert.deepEqual(P.pilula('pausado', h(-72), AGORA), { texto: 'Pausado · volta seg 12:00', tom: 'alerta', frase: 'Parado por um tempo; volta sozinho na data marcada.' }); assert.equal(P.pilula('planejado', undefined, AGORA).texto, 'Planejado');
  assert.equal(P.paraCampo('2026-12-14T15:00:00.000Z'), '2026-12-14T12:00'); assert.equal(P.doCampo('2026-12-14T12:00'), '2026-12-14T15:00:00.000Z');
  assert.equal(P.problemaDoEstado('pausado', '2026-12-10T12:00', AGORA), 'A data de volta precisa ser no futuro, em até 90 dias.'); assert.equal(P.problemaDoEstado('pausado', '2027-06-10T12:00', AGORA) !== '', true); assert.equal(P.problemaDoEstado('pausado', '', AGORA), ''); assert.equal(P.problemaDoEstado('ativo', '2020-01-01T00:00', AGORA), '');
  assert.deepEqual(P.corpoDoEstado('design', 'pausado', '2026-12-14T12:00'), { etapa: 'estado', setor: 'design', estado: 'pausado', ate: '2026-12-14T15:00:00.000Z' }); assert.deepEqual(P.corpoDoEstado('design', 'sombra', '2026-12-14T12:00'), { etapa: 'estado', setor: 'design', estado: 'sombra' }, 'a data só vai com Pausado');
  assert.equal(P.perguntaDoEstado('Danilo', 'ativo', '', AGORA).titulo, 'Dar autonomia a Danilo?'); assert.match(P.perguntaDoEstado('Danilo', 'pausado', '', AGORA).texto, /Sem data de volta/); assert.equal(P.perguntaDoEstado('Danilo', 'desligado', '', AGORA).perigo, true, 'AG-3: mudar o estado pergunta');
  assert.equal(P.avisoDoEstado('Danilo', 'ativo'), 'Danilo agora age sozinho (Ativo).'); assert.equal(P.avisoDoEstado('Danilo', 'sombra'), 'Estado salvo: Sombra.');
  const N = P.numeros(perfil, 'sombra', ''); assert.deepEqual(N.map((n) => [n.valor, n.sub]), [['58%', '1 errado'], ['3', '2 urgentes'], ['6', 'mais problemas aparecendo'], ['7,5 h', 'mediana, em 7 dias'], ['12 / 20', 'aceitação 75% (pede 70%)']]); assert.equal(N[0].tom, 'perigo'); assert.equal(N[4].pct, 60);
  assert.equal(P.numeros(perfil, 'ativo', '')[4].sub, 'já age sozinho'); assert.deepEqual(P.numeros(undefined, 'sombra', 'Sem perfil da central agora.').map((n) => n.valor), ['—', '—', '—', '—', '—']); assert.equal(P.numeros(undefined, 'sombra', 'Sem perfil da central agora.')[0].sub, 'Sem perfil da central agora.');
  assert.deepEqual(P.agora({ setor: 'design', ultimos: [{ estado: 'concluida', em: h(4), tarefa: 'Revisar' }] }, false, perfil, AGORA), ['Último: Revisar · sex, 11/12, 08:00', 'Próxima execução: hoje 17:00, Fechamento do dia · mais 1 até amanhã']); assert.match(P.agora(undefined, true, undefined, AGORA)[0], /^Sem leitura/);
  assert.deepEqual(P.proximas(perfil, AGORA).map((x) => [x.texto, x.tipo]), [['hoje 17:00 · Fechamento do dia', 'rotina'], ['amanhã 08:00 · Conferir as artes', 'atribuição']]);
  const H = P.historico(perfil, AGORA); assert.equal(H.concluidas.length, 14); assert.equal(H.concluidas[13], 4); assert.equal(H.concluidas[10], 2); assert.equal(H.falhas[13], 1); assert.deepEqual(H.eixo, ['28/11', '05/12', 'hoje'], 'AG-16: dias de verdade'); assert.equal(H.resumo, '6 concluídas, 1 falha'); assert.equal(P.historico({}, AGORA).vazio, 'Sem execução registrada nos últimos 14 dias.');
  assert.deepEqual(P.ultimos({ setor: 'x', ultimos: [{ estado: 'falhou', em: h(1), tarefa: 'T', erro: 'E', ferramenta: 'rotina', ref: 'vybe:77' }] }), [{ id: '0', cab: 'sex, 11/12, 11:00 · Falhou', tom: 'perigo', tarefa: 'T', det: 'E · rotina', peca: '77' }]);
});

test('perfil do agente: rotinas, achados, lições e atribuições', () => {
  const R = P.rotinas(perfil); assert.deepEqual(R.map((r) => [r.motor, r.ligada, r.fixa, r.nova]), [['lógica fixa', true, false, false], ['Qwen', false, false, true], ['não mapeada', true, true, false]]);
  assert.equal(R[0].det, 'Evita: Atraso · lê Vybe OS · gera Achados · última rodada sex, 11/12, 07:00'); assert.equal(R[1].det, 'desligada por Paulo'); assert.equal(P.perguntaDaRotina('Fechamento', 'Danilo').titulo, 'Desligar "Fechamento"?');
  const A = P.achados(perfil); assert.equal(A.titulo, '2 em aberto'); assert.deepEqual(A.linhas.map((l) => [l.selo, l.aberto, l.peca]), [['Urgente', true, '2010'], ['Atenção', true, ''], ['Resolvido', false, '']]);
  assert.equal(A.linhas[0].det, 'Gonzalez · Card · Avisar · desde qui, 10/12, 16:00 · visto 3 vezes'); assert.equal(A.linhas[1].det, 'visto 1 vez'); assert.equal(A.linhas[2].det, 'sumiu na conferência seguinte qui, 10/12, 06:00');
  assert.deepEqual(G.corpos(P.itemDoAchado(A.linhas[1], 'design'), 'errado'), [{ etapa: 'achado', chave: 'd3', acao: 'errado' }]); assert.deepEqual(G.corpos(P.itemDaLicao({ id: 'l1', texto: 'Regra A' }, 'design'), 'contestar'), [{ etapa: 'achado', licao: 'l1', acao: 'contestar' }]);
  assert.deepEqual(P.licoes(perfil).map((l) => [l.selo, l.revisar]), [['Em revisão', true], ['Valendo', false], ['Não vale', false]]);
  const L = P.atribuicoes([{ id: 'a1', setor: 'design', texto: 'Conferir', frequenciaTexto: 'Todo dia', horario: '17:00', estado: 'ativa', proxima: h(-5), vezes: 8, criadaPor: 'Paulo' }, { id: 'a2', setor: 'design', texto: 'Manual', cliente: 'Hellen', frequencia: 'uma_vez', horario: '09:00', estado: 'pausada' }, { id: 'a3', setor: 'design', texto: 'Feita', estado: 'concluida' }, { id: 'a4', setor: 'copy', texto: 'Outro', estado: 'ativa' }], 'design', AGORA);
  assert.deepEqual(L.map((l) => [l.det, l.alternar?.[1] || null]), [['Todo dia às 17:00 · próxima hoje 17:00 · rodou 8x · por Paulo', 'Pausar'], ['Uma vez às 09:00 · Hellen · pausada · rodou 0x', 'Retomar'], ['concluída · rodou 0x', null]]);
  assert.equal(P.problemaDaAtribuicao(P.ATRIBUICAO_NOVA), 'Escreva o que o agente deve fazer.'); assert.equal(P.problemaDaAtribuicao({ ...P.ATRIBUICAO_NOVA, texto: 'x', horario: '' }), 'Escolha o horário.');
  assert.deepEqual(P.corpoDaAtribuicao('design', { texto: '  Revisar  ', cliente: 'Hellen', frequencia: 'semanal', horario: '08:00' }), { etapa: 'atribuir', acao: 'criar', setor: 'design', texto: 'Revisar', cliente: 'Hellen', frequencia: 'semanal', horario: '08:00' });
  assert.match(P.notaDaAtribuicao('Danilo', 'sombra'), /^Modo sombra/); assert.match(P.notaDaAtribuicao('Augusto', 'ativo'), /^Augusto está ativo/); assert.match(P.notaDaAtribuicao('Otávio', 'planejado'), /ninguém executa sozinho\.$/);
});
