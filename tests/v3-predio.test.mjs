// Prédio no v3 (v3/src/regras/predio.ts): os andares numa escala só, o pior andar e o painel do andar.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../v3/src/regras/predio.ts';

const HOJE = '2026-12-10', AGORA = '2026-12-10T15:00:00.000Z';
let n = 0;
const peca = (o = {}) => ({ id: `p${++n}`, nome: 'Peça', cliente: 'C', clientes: ['C'], formato: 'Card', grupo: '', status: 'Pode Fazer', status_chave: '', status_color: '', prazo_iso: '', veiculacao_iso: '2026-12-20', responsavel_ids: [], responsaveis: [], tem_briefing: null, origem: 'conteudo', ...o });
const ag = (setor, estado, o = {}) => ({ setor, andar: '', nome: setor, agente: setor, estado, tarefa: null, desde: null, situacao: '', emCurso: 0, ultimos: [], ...o });
const reg = (estado, em, o = {}) => ({ estado, em, tarefa: 'T', ferramenta: 'rotina', ref: '', resultado: '', erro: '', ...o });
const central = { ok: true, geradoEm: AGORA, agentes: [ag('orquestrador', 'executando', { tarefa: 'Resumo', emCurso: 1 }), ag('concierge', 'aguardando_aprovacao', { tarefa: 'Responder a Hellen', desde: '2026-12-10T13:30:00.000Z', modo: 'sombra' }), ag('copy', 'disponivel', { ultimos: [reg('concluida', '2026-12-10T12:00:00.000Z'), reg('concluida', '2026-12-10T02:00:00.000Z'), reg('falhou', '2026-12-09T12:00:00.000Z')] }),
  ag('automacao', 'disponivel', { ultimos: [reg('falhou', '2026-12-10T11:00:00.000Z', { erro: 'x' })] }), ag('midia', 'disponivel', { situacao: 'sem execução registrada' }), ag('bi', 'disponivel', { situacao: 'sem execução registrada' }), ag('naoexiste', 'disponivel')] };
const { agentes: lidos, erro } = P.lerCentral(central);
const pecas = [peca({ veiculacao_iso: '2026-12-01' }), peca({ veiculacao_iso: HOJE }), peca({ status: 'Para aprovação', status_updated_at: '2026-12-01T10:00:00Z' }), peca({ status: 'Para aprovação', status_updated_at: '2026-12-09T10:00:00Z' }), peca({ status: 'Finalizado' })];
const E = { pecas, hoje: HOJE, lidos, online: [{ id: '1', nome: 'Paulo Martins', zona: 'cafe' }, { id: '2', nome: 'Bia Souza', zona: 'cafe' }, { id: '3', nome: 'Rui Lima', zona: 'foco' }, { id: '4', nome: 'Ana', zona: 'recepcao' }], clientesAtivos: 15 };
const L = P.andares(E), de = (id) => L.find((a) => a.id === id);

test('prédio: a central conferida e os andares numa escala só', () => {
  assert.equal(erro, ''); assert.equal(lidos.length, 6, 'agente que a planta não conhece é ignorado'); assert.deepEqual(P.lerCentral({ ok: true }), { agentes: null, erro: 'Resposta inválida da central.' }); assert.deepEqual(P.lerCentral(undefined), { agentes: null, erro: '' });
  assert.deepEqual(L.map((a) => a.selo), ['E', '6', '5', '4', '3', '2', '1', 'T'], 'terraço no alto, térreo embaixo'); assert.equal(de('terraco').titulo, 'Terraço · Escritório'); assert.equal(de('criacao').titulo, '2º andar · Criação e Audiovisual');
  assert.deepEqual([de('criacao').saude, de('criacao').situacao, de('criacao').motivo, de('criacao').tom], [2, 'Alto', '1 demanda atrasada.', 'alerta']);
  assert.deepEqual([de('comercial').saude, de('comercial').motivo], [1, '1 peça parada em aprovação há mais de 7 dias.'], 'a regra do Atendimento vence a espera do agente');
  assert.deepEqual([de('tecnologia').saude, de('tecnologia').motivo], [1, 'Um agente do andar falhou na última tarefa.']); assert.deepEqual([de('estrategia').saude, de('estrategia').tom], [5, '']); assert.equal(de('financeiro').saude, 5, 'PR-6: sem inventar leitura do Financeiro');
  assert.equal(de('terreo').saude, 6); assert.equal(de('terraco').motivo, '2 pessoas no andar agora.'); assert.equal(de('estudio').motivo, '1 pessoa no andar agora.');
  assert.deepEqual(de('terreo').numeros, [{ valor: 4, rotulo: 'peças em aberto' }, { valor: 1, rotulo: 'sai hoje' }, { valor: 1, rotulo: 'agente trabalhando' }]); assert.deepEqual(de('criacao').numeros.map((x) => x.valor), [1, 1, 2], 'os números usam as mesmas peças da saúde (PR-9)');
  assert.deepEqual(de('comercial').numeros.map((x) => [x.valor, x.rotulo]), [[15, 'clientes ativos'], [2, 'em aprovação'], [1, 'parada há mais de 3 dias']]); assert.deepEqual(de('terraco').numeros.map((x) => x.valor), [2, 1, 4], 'PR-16: o terraço conta as quatro salas dele'); assert.deepEqual(de('tecnologia').numeros.map((x) => x.valor), [0, 0, 0]);
  assert.equal(P.piorAndar(L).id, 'comercial', 'PR-8: entre os críticos, o de baixo; âmbar também conta'); assert.equal(P.chipDoMapa(L).andar, 'comercial'); assert.equal(P.chipDoMapa(L.filter((a) => a.saude > 4)).texto, '5 andares'); assert.equal(P.coresDosAndares(L).criacao, '#E8A317');
  assert.deepEqual(P.rodape({ lidoEm: Date.parse(AGORA), erro: '', carregando: false }), { tom: '', texto: 'Central do VYBES · leitura às 12:00', tentar: false }); assert.match(P.rodape({ lidoEm: Date.parse(AGORA), erro: 'x', carregando: false }).texto, /desde 12:00/); assert.equal(P.rodape({ erro: 'x', carregando: false }).tentar, true); assert.equal(P.rodape({ erro: '', carregando: true }).texto, 'Consultando a central do VYBES…');
});

test('prédio: o painel do andar, os módulos e os cliques do 3D', () => {
  const C = P.painel('criacao', E, false); assert.equal(C.temAgente, true); assert.deepEqual(C.operacao.map((x) => x.valor), ['1', '67%', '1', '0'], 'PR-15: "hoje" é o dia da Bahia (02:00 UTC ainda é dia 9)');
  const copy = C.linhas.find((x) => x.setor === 'copy'); assert.deepEqual([copy.fase, copy.hoje, copy.sucesso, copy.ultima, copy.estado], ['Ativo', 1, '67%', '09:00', 'Disponível']); assert.equal(C.linhas.find((x) => x.setor === 'edicao').estado, 'Sem leitura da central'); assert.equal(C.setores.length, 4); assert.deepEqual(C.setores[0].modulo, { rotulo: 'Abrir o Painel de trabalho', rota: 'gestor' });
  const M = P.painel('comercial', E, false); assert.deepEqual(M.precisa, [{ setor: 'concierge', agente: 'Mateus', texto: 'Responder a Hellen · desde 10:30' }]); assert.equal(M.linhas.find((x) => x.setor === 'concierge').fase, 'Em sombra'); assert.deepEqual(M.setores[1].modulo, { rotulo: 'Abrir o Funil', rota: 'funil' }, 'PR-7');
  assert.deepEqual(P.painel('financeiro', E, false).setores[3].modulo, { rotulo: 'Abrir Impressões', rota: 'impressoes' }); assert.equal(P.painel('tecnologia', E, false).setores[0].semModulo, 'Ainda sem sistema próprio: começa quando o setor tiver ferramenta.'); assert.equal(P.destinoDoModulo({ tipo: 'setor', alvo: 'setor:midia' }).rotulo, 'Abrir Mídia');
  const T = P.painel('terraco', E, false); assert.equal(T.temAgente, false); assert.deepEqual(T.salas.map((s) => [s.nome, s.quem]), [['Café', 'Paulo, Bia'], ['Jogos', 'ninguém agora'], ['Lounge', 'ninguém agora'], ['Academia', 'ninguém agora']]); assert.equal(T.setores[0].letras, '★');
  assert.deepEqual(P.painel('criacao', { ...E, lidos: null }, true).operacao.map((x) => x.valor), ['—', '—', '—', '—']); assert.equal(P.painel('nada', E, false), null);
  assert.equal(P.andarDoAlvo({ tipo: 'vybes' }), 'terreo'); assert.equal(P.andarDoAlvo({ tipo: 'zona', zona: 'cafe' }), 'terraco'); assert.equal(P.andarDoAlvo({ tipo: 'setor', andar: 'criacao', setor: 'copy' }), 'criacao'); assert.equal(P.andarDoAlvo(null), ''); assert.equal(P.nivelDo('criacao'), 2); assert.equal(P.nivelDo('x'), null);
});

test('prédio: o andar por dentro', () => {
  const C = P.porDentro('criacao'); assert.equal(C.titulo, '2º andar · Criação e Audiovisual'); assert.deepEqual(C.agentes.map((a) => a.agente), ['Augusto', 'Danilo', 'Lucas', 'Heitor']); assert.equal(C.mesasLivres, 2); assert.deepEqual(C.zonas, []); assert.match(C.dica, /^Os agentes do setor/);
  const T = P.porDentro('terraco'); assert.deepEqual(T.zonas.map((z) => [z.id, z.tipo, z.dono]), [['cafe', 'cafe', null], ['jogos', 'jogos', null], ['lounge', 'lounge', null], ['academia', 'academia', null]]); assert.equal(T.mesasLivres, 0); assert.match(T.dica, /^Todo mundo do andar/); assert.equal(P.porDentro('terreo').zonas[0].tipo, 'convivencia'); assert.equal(P.porDentro('x'), null);
  assert.deepEqual(P.estadosPorDentro('comercial', lidos, true).concierge, { estado: 'aguardando_aprovacao', cor: '#8E4EC6', rotulo: 'Aguardando aprovação', tarefa: 'Responder a Hellen', conectado: true }); assert.equal(P.estadosPorDentro('comercial', lidos, true).sdr.estado, 'indisponivel');
  assert.deepEqual(P.genteDoAndar('terraco', E.online, '1'), [{ id: '1', nome: 'Você', zona: 'cafe', eu: true }, { id: '2', nome: 'Bia Souza', zona: 'cafe', eu: false }]); assert.deepEqual(P.genteDoAndar('criacao', E.online, '1'), []);
  assert.equal(P.vozNoAndar('terraco', 'cafe', true), 'Na sala Café'); assert.equal(P.vozNoAndar('terraco', 'foco', true), 'Fora das salas · sem voz'); assert.equal(P.vozNoAndar('terraco', '', false), 'Sem presença agora');
});

test('prédio: o cartão ao passar o mouse', () => {
  assert.deepEqual(P.dicaDoAlvo({ tipo: 'zona', zona: 'cafe' }, L, E.online, lidos), { titulo: 'Café', linhas: ['Paulo, Bia aqui agora', 'Clique para abrir o andar'] }); assert.equal(P.dicaDoAlvo({ tipo: 'zona', zona: 'jogos' }, L, E.online, lidos).linhas[0], 'Ninguém agora');
  const s = P.dicaDoAlvo({ tipo: 'setor', andar: 'comercial', setor: 'concierge' }, L, E.online, lidos); assert.equal(s.titulo, 'Concierge / CS'); assert.match(s.linhas[0], /agente Mateus$/); assert.equal(s.linhas[1], 'Aguardando aprovação');
  assert.equal(P.dicaDoAlvo({ tipo: 'andar', andar: 'criacao' }, L, E.online, lidos).linhas[0], 'Alto · 1 demanda atrasada.'); assert.equal(P.dicaDoAlvo({ tipo: 'vybes' }, L, E.online, lidos).titulo, 'Térreo · Recepção'); assert.equal(P.dicaDoAlvo(null, L, E.online, lidos), null); assert.equal(P.dicaDoAlvo({ tipo: 'cliente', nome: 'x' }, L, E.online, lidos), null);
});
