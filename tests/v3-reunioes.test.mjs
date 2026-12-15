// Reuniões e onboarding de um cliente no v3 (v3/src/regras/reunioes.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../v3/src/regras/reunioes.ts';

const HOJE = '2026-12-10';
const r = (id, data, o = {}) => ({ id: String(id), data, tipo: 'rotina', titulo: `Reunião ${id}`, participantes: 'Paulo Martins, Carla, Bia Souza, Rui, Ana', pauta: '- Um\n• Dois\nTrês', ata: 'ata', gravacao: null, transcricao: '', sugestoes: null, estado: 'com_ata', ...o });
const D = { pode: true, pauta: ['Retomar', 'Próximos passos'], reunioes: [r(1, '2026-11-03', { gravacao: { id: 'abc' } }), r(2, '2026-12-01', { ata: '' }), r(3, '2026-12-20'), r(4, '2026-12-15'),
  r(5, '2026-11-20', { sugestoes: { resumo: 'x', decisoes: ['a'], demandas: [{ titulo: 'Banner' }, { titulo: 'Vídeo' }], cadastradas: [{ titulo: 'Banner' }] } })] };

test('reuniões: ordem, foco, estados e a gravação', () => {
  const o = R.ordem(D.reunioes, HOJE);
  assert.deepEqual(o.todas.map((x) => x.id), ['3', '4', '2', '5', '1']); assert.deepEqual(o.passadas.map((x) => x.id), ['2', '5', '1']); assert.deepEqual(o.futuras.map((x) => x.id), ['4', '3']);
  assert.equal(R.emFoco(o, '').id, '2'); assert.equal(R.emFoco(o, '1').id, '1'); assert.equal(R.emFoco(R.ordem([r(9, '2027-01-01')], HOJE), '').id, '9'); assert.equal(R.emFoco(R.ordem([], HOJE), ''), null);
  assert.deepEqual(R.itensDaPauta(D.reunioes[0].pauta), ['Um', 'Dois', 'Três']);
  assert.deepEqual(R.quemEstava(D.reunioes[0]), ['PM', 'CA', 'BS', 'RU']);
  assert.deepEqual(R.pendentes(D.reunioes[4]).map((x) => x.titulo), ['Vídeo']); assert.equal(R.jaCadastrada(D.reunioes[4], { titulo: 'Banner' }), true);
  assert.equal(R.gravacao(D.reunioes[0], false), 'Gravada · o áudio está no Drive; a transcrição chega quando o bot processar');
  assert.equal(R.gravacao({ ...D.reunioes[0], estado: 'transcricao_falhou' }, false), 'Gravada · o áudio está no Drive; a transcrição falhou');
  assert.equal(R.gravacao(D.reunioes[1], false), 'Sem gravação · só a pauta e a ata escritas'); assert.match(R.gravacao(D.reunioes[1], true), /^Gravando agora/);
  assert.equal(R.linkDaGravacao(D.reunioes[0]), 'https://drive.google.com/file/d/abc/view');
  assert.deepEqual([R.estadoDaLinha(D.reunioes[2], HOJE), R.estadoDaLinha(D.reunioes[1], HOJE), R.estadoDaLinha(D.reunioes[0], HOJE)], [{ texto: 'marcada', tom: 'info' }, { texto: 'sem ata', tom: 'perigo' }, { texto: 'com ata, gravada', tom: 'pronto' }]);
  assert.equal(R.proximaReuniao(o, '2026-12-12', HOJE), '2026-12-12'); assert.equal(R.proximaReuniao(o, '2026-12-01', HOJE), '2026-12-15'); assert.equal(R.proximaReuniao(R.ordem([], HOJE), '', HOJE), '');
  assert.deepEqual(R.saidas(D), { sugeridas: '1 esperando', gravadas: '1 gravada' });
});

test('reuniões: o cartão do Mateus, na ordem', () => {
  const L = (d, cad = '', grav = false) => { const x = R.laranja(d, HOJE, cad, grav); return [x.caso, x.numero, x.titulo, x.alvo || '']; };
  assert.deepEqual(L(D, '', true), ['gravando', '', 'A reunião está sendo gravada', '']);
  assert.deepEqual(L(D), ['sugeridas', '1', 'demanda sugerida espera seu ok', '5']);
  const semSug = { ...D, reunioes: D.reunioes.slice(0, 4) };
  assert.deepEqual(L(semSug), ['ata', '1', 'reunião feita sem ata', '2']);
  assert.equal(R.laranja(semSug, HOJE, '', false).apoio, 'A mais antiga é de 01/12.');
  assert.deepEqual(L({ pauta: [], reunioes: [] }), ['nenhuma', '', 'Nenhuma reunião registrada ainda', '']);
  const so = { pauta: ['x'], reunioes: [D.reunioes[0]] };
  assert.equal(R.laranja(so, HOJE, '', false).apoio, 'A última foi em 03/11. A pauta sugerida já está pronta.');
  assert.deepEqual([R.laranja(so, HOJE, '2026-12-14', false).titulo, R.laranja({ ...so, pauta: [] }, HOJE, '2026-12-14', false).apoio], ['Próxima reunião em 14/12.', 'Todas as reuniões feitas têm ata.']);
  assert.equal(R.pautaParaCopiar(D.pauta), '- Retomar\n- Próximos passos');
});

test('reuniões: a janela, o questionário e o nome do áudio', () => {
  assert.deepEqual(R.formDe(null, D, HOJE), { id: '', tipo: 'rotina', data: HOJE, titulo: '', participantes: '', pauta: '- Retomar\n- Próximos passos', ata: '' });
  assert.equal(R.formDe(null, D, HOJE, { tipo: 'onboarding', titulo: 'Kickoff' }).titulo, 'Kickoff');
  assert.equal(R.formDe(D.reunioes[0], D, HOJE).id, '1');
  assert.deepEqual(R.corpoDaReuniao('7', { ...R.formDe(null, D, HOJE), titulo: ' Rotina ' }), { acao: 'salvar', cliente: '7', tipo: 'rotina', data: HOJE, titulo: 'Rotina', participantes: '', pauta: '- Retomar\n- Próximos passos', ata: '' });
  assert.equal(R.corpoDaReuniao('7', R.formDe(D.reunioes[0], D, HOJE)).id, '1');
  const O = { questoes: [{ chave: 'a', secao: 'negocio', rotulo: 'A' }, { chave: 'b', secao: 'negocio', rotulo: 'B' }, { chave: 'c', secao: 'marca', rotulo: 'C' }, { chave: 'f', secao: 'swot', rotulo: 'Forças' }], onboarding: { respostas: { a: 'sim', f: ' ', _atualizado_em: '2026-12-02T10:00:00Z', _por: 'reuniao' } } };
  const Q = R.questionario(O);
  assert.deepEqual([Q.feitas, Q.total, Q.ultima], [1, 4, '02/12, na reunião']);
  assert.deepEqual(Q.partes.map((p) => [p.nome, p.feitas, p.total]), [['Sobre o negócio', 1, 2], ['A marca', 0, 1], ['Análise SWOT', 0, 1]]);
  assert.deepEqual(R.laranjaDoOnboarding(Q), { completo: false, rotulo: 'questionário pela metade', numero: '1 / 4', titulo: 'perguntas respondidas', apoio: 'A última vez foi em 02/12, na reunião. Faltam 3.' });
  assert.equal(R.laranjaDoOnboarding(R.questionario({ ...O, onboarding: { respostas: {} } })).rotulo, 'questionário em branco');
  assert.equal(R.laranjaDoOnboarding(R.questionario({ ...O, onboarding: { respostas: { a: '1', b: '2', c: '3' } } })).rotulo, 'faltam poucas');
  assert.equal(R.laranjaDoOnboarding(R.questionario({ ...O, onboarding: { respostas: { a: '1', b: '2', c: '3', f: '4' } } })).titulo, 'Questionário completo.');
  assert.equal(R.temOnboarding(O), true); assert.equal(R.temOnboarding({ onboarding: { respostas: { _por: 'link' } } }), false); assert.equal(R.temOnboarding({ em_onboarding: true }), true);
  assert.deepEqual(R.corpoDoQuestionario('7', { a: 'x', b: '' }, { instagram: ' ', site: 'u/s' }), { acao: 'onboarding-salvar', cliente: '7', respostas: { a: 'x', b: '' }, acessos: { site: 'u/s' } });
  assert.equal(R.avisoDoQuestionario({ acessos_recebidos: 2, marcados: 0, regras_novas: 1 }), 'Respostas salvas. 2 acessos no cofre · 1 regra nova do cliente');
  assert.equal(R.avisoDoQuestionario({}), 'Respostas salvas.');
  assert.equal(R.nomeDoAudio(HOJE, 'Rotina: a/b?', 'audio/mp4'), '2026-12-10 Rotina- a-b-.m4a'); assert.equal(R.nomeDoAudio(HOJE, '', 'audio/webm;codecs=opus'), '2026-12-10 reuniao.webm');
  assert.equal(R.relogio(3725), '1:02:05'); assert.equal(R.relogio(59), '0:00:59');
});
