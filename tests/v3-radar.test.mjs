// O Radar das peças (v3/src/regras/radar.ts): as contas do painel antigo da Direção de arte (direcao-de-arte.md §5 e §6).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../v3/src/regras/radar.ts';
import { PESSOAS as P } from '../v3/src/regras/equipes.ts';

const HOJE = '2026-12-10'; // quinta
let n = 0;
const peca = (o = {}) => ({ id: `p${++n}`, nome: `Card ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: 'Design', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '', prazo_iso: '2026-12-10', veiculacao_iso: '2026-12-17', responsavel_ids: [P.BEATRIZ], responsaveis: ['Beatriz Souza'], tem_briefing: true, origem: 'conteudo', ...o });
const PESSOAS = [{ id: P.DEIVID, nome: 'Deivid Alves' }, { id: P.BEATRIZ, nome: 'Beatriz Souza' }, { id: P.RERISTON, nome: 'Reriston Dias' }, { id: P.PAULO, nome: 'Paulo Martins' }];
const E = R.ESTADO_INICIAL;

test('a janela: dia, semana de segunda a domingo e mês, com o rótulo e os títulos', () => {
  const s = R.janela('week', 0, HOJE), s1 = R.janela('week', 1, HOJE), m = R.janela('month', 0, HOJE), m1 = R.janela('month', 1, HOJE), d = R.janela('day', 0, HOJE), d1 = R.janela('day', -1, HOJE);
  assert.deepEqual([s.inicio, s.fim, s.rotulo, s.atual, s.dias.length], ['2026-12-07', '2026-12-13', 'Esta semana', true, 7]);
  assert.deepEqual([s1.inicio, s1.rotulo, s1.atual], ['2026-12-14', '14/12 a 20/12', false]);
  assert.deepEqual([m.inicio, m.fim, m.rotulo, m.dias.length, m1.inicio, m1.fim, m1.rotulo], ['2026-12-01', '2026-12-31', 'dez 2026', 31, '2027-01-01', '2027-01-31', 'jan 2027']);
  assert.deepEqual([d.rotulo, d.dias, d1.rotulo, d1.inicio], ['Hoje', [HOJE], '09/12', '2026-12-09']);
  assert.equal(R.janela('week', 0, '2026-12-13').inicio, '2026-12-07'); // domingo fecha a semana
  assert.deepEqual([R.tituloDeAndar('week', -1), R.tituloDeAndar('month', 1), R.tituloDeAndar('day', 1), R.tituloDoHoje('week'), R.tituloDoHoje('month')], ['Voltar uma semana', 'Avançar um mês', 'Avançar um dia', 'Voltar para a semana de hoje', 'Voltar para o mês de hoje']);
});

test('risco, bloqueio, relógio, escalada e pontuação', () => {
  const r = (o, ref = 'prazo') => R.risco(peca(o), ref, HOJE);
  assert.deepEqual([r({ prazo_iso: '2026-12-09' }), r({}), r({ prazo_iso: '2026-12-11' }), r({ prazo_iso: '2026-12-12' }), r({ prazo_iso: '' }), r({ prazo_iso: '2026-12-01', status: 'Agendado' }), r({ veiculacao_iso: HOJE }, 'veiculacao')?.rotulo],
    [{ nivel: 'critical', rotulo: 'Atrasado' }, { nivel: 'high', rotulo: 'Hoje' }, { nivel: 'attention', rotulo: 'Amanhã' }, null, null, null, 'Hoje']);
  assert.deepEqual([R.bloqueada({ status: 'Alteração' }), R.bloqueada({ status: 'Pode Fazer' })], [true, false]);
  // A solicitação tem nomes próprios para os mesmos estados do fluxo.
  assert.deepEqual([R.fluxoDe({ status: 'Em aprovação', origem: 'solicitacao' }), R.fluxoDe({ status: 'Em aprovação', origem: 'conteudo' }), R.fluxoDe({ status: 'Nova Demanda', origem: 'solicitacao' }), R.bloqueada({ status: 'Aguardando Info.', origem: 'solicitacao' }), R.bloqueada({ status: 'Aguardando Info.' }), R.pontuacao(peca({ status: 'Aguardando Aprovação', origem: 'solicitacao', prazo_iso: '2026-12-20' }), 'prazo', HOJE)],
    ['Para aprovação', 'Em aprovação', 'A Fazer', true, false, 86]);
  assert.deepEqual([R.relogio(peca(), HOJE), R.relogio(peca({ status_updated_at: '2026-12-10T08:00:00' }), HOJE).texto, R.relogio(peca({ status_updated_at: '2026-12-09T08:00:00' }), HOJE).texto, R.relogio(peca({ status_updated_at: '2026-12-05T08:00:00' }), HOJE).texto], [{ dias: null, texto: 'Sem dado de movimento' }, 'Atualizado hoje', '1 dia no status', '5 dias no status']);
  const e = (o) => R.escalada(peca(o), 'prazo', HOJE);
  assert.deepEqual([e({ status: 'Alteração', prazo_iso: '2026-11-26' }).rotulo, e({ status: 'Alteração', prazo_iso: '2026-12-03' }).rotulo, e({ status: 'Para aprovação', status_updated_at: '2026-12-02T08:00:00' }).rotulo, e({ status: 'Para aprovação', status_updated_at: '2026-12-06T08:00:00' }).rotulo, e({ prazo_iso: '2026-11-01' }).nivel, e({ status: 'Alteração', prazo_iso: '2026-12-09' }).atraso],
    ['EXTREMA URGÊNCIA', 'ESCALAÇÃO CRÍTICA', 'EXTREMA URGÊNCIA', 'ESCALAÇÃO CRÍTICA', null, 1]);
  const p = (o, dono = '') => R.pontuacao(peca(o), 'prazo', HOJE, dono);
  assert.deepEqual([p({ prazo_iso: '2026-12-20' }), p({}), p({ prazo_iso: '2026-12-11' }), p({ status: 'Em andamento' }), p({ status: 'Falta D.A', prazo_iso: '2026-12-20' }, 'saturada'), p({ status: 'Alteração', prazo_iso: '2026-11-20' }), p({ status: 'Outro', prazo_iso: '2026-12-20' }, 'saturada'), p({}, 'atenção')],
    [42, 42 + 30 + 10, 42 + 14 + 10, 54 + 30 + 12, 100 + 14, 96 + 260 + 42, 18, 42 + 30 + 10 + 6]);
});

test('o quadro: fonte, carga, cabeça, passivo, comando, mapa e fila do dia', () => {
  const pecas = [
    peca({ nome: 'A' }), peca({ nome: 'B', status: 'Alteração', prazo_iso: '2026-12-10' }), peca({ nome: 'C', prazo_iso: '2026-12-09', status: 'Em andamento' }),
    peca({ nome: 'D', prazo_iso: '2026-12-01', status: 'Aguardo' }), peca({ nome: 'E', prazo_iso: '2026-11-20' }), peca({ nome: 'F', prazo_iso: '2026-12-12', status: 'Agendado', veiculacao_iso: HOJE }),
    peca({ nome: 'G', formato: 'Reels', responsavel_ids: [P.RERISTON], responsaveis: ['Reriston Dias'], prazo_iso: '2026-12-11', status: 'Para aprovação' }),
    peca({ nome: 'Fim', status: 'Finalizado' }), peca({ nome: 'Fora', responsavel_ids: [P.PAULO] }),
  ];
  const Q = R.montarRadar(pecas, PESSOAS, E, HOJE);
  assert.deepEqual([Q.time.map((u) => R.primeiro(u.nome)), Q.todas.length, Q.dia, Q.j.rotulo], [['Deivid', 'Beatriz', 'Reriston'], 7, HOJE, 'Esta semana']);
  assert.deepEqual(Q.doDia.map((d) => d.nome), ['B', 'A']); // a alteração passa na frente
  const bia = Q.contas.get(P.BEATRIZ), rui = Q.contas.get(P.RERISTON);
  assert.deepEqual([bia.itens.length, bia.periodo.length, bia.ativas, bia.atrasadas, bia.bloqueadas, bia.capacidade, rui.capacidade], [6, 4, 1, 3, 2, { pontos: 4, teto: 14, estado: 'estável' }, { pontos: 3, teto: 24, estado: 'estável' }]);
  assert.deepEqual([R.sinalDaPessoa(bia), R.sinalDaPessoa(rui), R.sinalDaPessoa(Q.contas.get(P.DEIVID)), R.sinalDaPessoa({ ...rui, ativas: 2 }).texto, R.sinalDaPessoa({ ...rui, bloqueadas: 1 }), R.sinalDaPessoa({ ...rui, capacidade: { estado: 'saturada' } }).texto, R.sinalDaPessoa({ ...rui, capacidade: { estado: 'atenção' } }).texto],
    [{ texto: '3 atrasos', tom: 'perigo' }, { texto: 'fila estável', tom: 'pronto' }, { texto: 'fila estável', tom: 'pronto' }, '2 em execução', { texto: '1 bloqueio', tom: 'alerta' }, 'capacidade saturada', 'capacidade em atenção']);
  assert.equal(R.dicaDaPessoa('Bia', false, 4), 'Clique para filtrar a visão por Bia · 4 pontos de esforço no período');
  // Cabeça: 2 do dia em foco, 1 atraso na janela (C), passivo = D e E (antes da janela); a principal é do dia.
  assert.deepEqual(R.numerosDaCabeca(Q, E), [{ n: 2, rotulo: 'entregas · Qui 10/12', tom: '' }, { n: 1, rotulo: 'atrasos na semana', tom: 'perigo' }, { n: 2, rotulo: 'passivo antigo', tom: 'alerta' }]);
  assert.deepEqual(Q.comando.map((c) => [c.titulo, c.itens.map((d) => d.nome).sort().join('')]), [['Publicar hoje', 'F'], ['Produzir hoje', 'AB'], ['Aprovar agora', 'G'], ['Risco e atraso', 'BCDE']]);
  const hoje = Q.mapa.find((m) => m.dia === HOJE), ontem = Q.mapa.find((m) => m.dia === '2026-12-09'), sab = Q.mapa.find((m) => m.dia === '2026-12-12'), seg = Q.mapa[0];
  assert.deepEqual([Q.mapa.length, hoje.itens.length, hoje.ativo, hoje.hoje, hoje.alerta.texto, ontem.alerta.texto, ontem.alerta.tom, sab.itens.length, seg.alerta.texto, hoje.donos.map((u) => R.primeiro(u.nome))], [7, 2, true, true, '1 bloqueada', '1 atrasada', 'perigo', 0, '', ['Beatriz']]);
  assert.deepEqual([R.cabecaDaFila(Q), R.dicaDoMapa(Q, E)], [{ titulo: 'Fila do dia · Qui 10/12', sub: '2 entregas para conduzir' }, 'Escolha um dia para abrir a fila de trabalho. Dia ativo: Qui 10/12']);
  // Por pessoa, por mês e pela veiculação.
  const doRui = R.montarRadar(pecas, PESSOAS, { ...E, pessoa: P.RERISTON }, HOJE), mes = R.montarRadar(pecas, PESSOAS, { ...E, periodo: 'month' }, HOJE), veic = R.montarRadar(pecas, PESSOAS, { ...E, ref: 'veiculacao', n: 1 }, HOJE);
  assert.deepEqual([doRui.escolhida?.nome, doRui.dia, doRui.doDia.length, doRui.mapa.find((m) => m.dia === '2026-12-11').itens.length, doRui.comando[3].itens.length], ['Reriston Dias', HOJE, 0, 1, 4]);
  assert.deepEqual([R.numerosDaCabeca(mes, { ...E, periodo: 'month' })[0], mes.mapa.length, R.dicaDoMapa(mes, { ...E, periodo: 'month' }).startsWith('O mês inteiro está visível. ')], [{ n: 6, rotulo: 'entregas · ESTE MÊS', tom: '' }, 31, true]);
  assert.deepEqual([veic.j.inicio, veic.dia, veic.doDia.length], ['2026-12-14', '2026-12-17', 6]);
  assert.deepEqual([R.diaEmFoco('2026-12-08', Q.j, [], HOJE), R.diaEmFoco('2026-11-08', Q.j, [], HOJE), R.diaEmFoco('', R.janela('week', -2, HOJE), ['2026-11-24', '2026-11-26'], HOJE), R.diaEmFoco('', R.janela('week', 1, HOJE), [], HOJE)], ['2026-12-08', HOJE, '2026-11-24', '2026-12-14']);
});

test('o botão de data, a fila do comando e os textos', () => {
  assert.deepEqual([R.botaoDeData(peca(), 'prazo'), R.botaoDeData(peca({ veiculacao_iso: '2026-12-13' }), 'veiculacao'), R.botaoDeData(peca({ veiculacao_iso: '' }), 'veiculacao')],
    [{ texto: 'Prazo 10/12', ouro: false, dica: 'Editar prazo e veiculação · 7 dias entre as duas' }, { texto: 'Veiculação 13/12', ouro: true, dica: 'Menos de 7 dias entre prazo e veiculação (Prazo de Ouro): 3 dias. Clique para editar as datas.' }, { texto: 'Sem data', ouro: false, dica: 'Editar prazo e veiculação' }]);
  const l = [peca({ veiculacao_iso: HOJE, prazo_iso: '2026-12-01' }), peca({ veiculacao_iso: HOJE, status: 'Agendado' })];
  assert.deepEqual([R.filaDoComando(l, HOJE), R.filaDoComando([...l, peca()], HOJE).cabeca, R.filaDoComando([], HOJE).numeros], [{ cabeca: 'Comando do dia · Direção de arte · Veiculação 10/12', variaData: false, numeros: [['Na fila', 2], ['Atrasadas', 1], ['Prontas', 1]] }, 'Comando do dia · Direção de arte', [['Na fila', 0], ['Atrasadas', 0], ['Prontas', 0]]]);
  assert.deepEqual([R.dataDaLinha(peca()), R.dataDaLinha(peca({ veiculacao_iso: '' })), R.dataDaLinha(peca({ veiculacao_iso: '', prazo_iso: '' })), R.entregas(1), R.disciplinaDe(P.RERISTON), R.disciplinaDe(P.BEATRIZ), R.papelDe(P.BEATRIZ), R.formatoDe(peca({ formato: '', nome: 'Reels da loja' }))], ['Veiculação 17/12', 'Prazo 10/12', 'Sem data', '1 entrega', 'Audiovisual', 'Design', 'Designer', 'Reels']);
});
