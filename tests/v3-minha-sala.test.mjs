// Minha sala no v3 (v3/src/regras/minhaSala.ts): a faixa, o foco, a cor e o seu dia.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../v3/src/regras/minhaSala.ts';
import { montarDia } from '../v3/src/regras/fila.ts';
import { ondeFicaOBalao } from '../v3/src/regras/salaHabbo.ts';

const HOJE = '2026-12-10', EU = [{ id: '10', nome: 'Bia Souza' }];
let n = 0;
const peca = (o = {}) => ({ id: `p${++n}`, nome: `Peça ${n}`, cliente: 'Hellen', clientes: ['Hellen'], formato: 'Card', grupo: '', status: 'Pode Fazer', status_chave: '', status_color: '', prazo_iso: '', veiculacao_iso: '', responsavel_ids: ['10'], responsaveis: ['Bia Souza'], tem_briefing: null, origem: 'conteudo', ...o });

test('minha sala: a faixa, o foco e a cor', () => {
  const on = [{ id: '2', nome: 'Ana Reis', zona: 'sala-4' }, { id: '10', nome: 'Bia Souza', zona: 'sala-4' }, { id: '3', nome: 'Rui Lima', zona: 'cafe' }], base = { sala: 'sala-4', nome: 'Sala da Bia', online: on, eu: '10', falando: ['2'], conectado: true, zona: 'sala-4' };
  const F = S.faixa(base); assert.equal(F.sub, 'o seu quarto do Escritório · você e Ana'); assert.equal(F.dentro, true); assert.deepEqual(F.rostos.map((r) => [r.letras, r.nome, r.fala]), [['Eu', 'Você', false], ['AR', 'Ana Reis (falando)', true]]);
  assert.match(S.faixa({ ...base, online: on.slice(1, 2) }).sub, /só você$/); assert.match(S.faixa({ ...base, online: [] }).sub, /ninguém na sala agora$/); assert.match(S.faixa({ ...base, conectado: false }).sub, /sem presença agora$/); assert.equal(S.faixa({ ...base, zona: 'cafe' }).dentro, false);
  const cheia = [...on.slice(0, 2), ...['a', 'b', 'c'].map((x, i) => ({ id: `9${i}`, nome: `P${x} Z`, zona: 'sala-4' }))]; assert.match(S.faixa({ ...base, online: cheia }).sub, /você, Ana e mais 3$/); assert.equal(S.faixa({ ...base, online: cheia }).mais, '+1'); assert.equal(S.faixa({ ...base, nome: '' }).titulo, 'Minha sala', 'MS-18');
  const T = Date.parse('2026-12-10T15:00:00Z'); assert.equal(S.relogioDoFoco('2026-12-10T14:57:55Z', T), '02:05'); assert.equal(S.relogioDoFoco('2026-12-10T12:55:00Z', T), '2:05:00', 'MS-17'); assert.equal(S.relogioDoFoco('x', T), '00:00');
  assert.equal(S.focoDeHoje({ hoje: { focos: 2, segundos: 3000 } }), '2 focos hoje · 50 min'); assert.equal(S.focoDeHoje(null), 'nenhum foco hoje');
  assert.deepEqual(S.corpoDaCor('#DCE6F8', '#dce6f8'), { acao: 'cor', cor: null }); assert.deepEqual(S.corpoDaCor(null, '#f3ebdd'), { acao: 'cor', cor: '#f3ebdd' });
  assert.deepEqual(S.corpoDoFoco(), { acao: 'foco_iniciar' }); assert.deepEqual(S.corpoDoFoco({ d: { id: 'p9', nome: 'Card da Hellen' } }), { acao: 'foco_iniciar', item: 'p9', rotulo: 'Card da Hellen' });
  assert.match(S.erroDaSala(503, 'x'), /ainda estão sendo ligados/); assert.equal(S.erroDaSala(400, 'Cor no formato #rrggbb.'), 'Cor no formato #rrggbb.'); assert.equal(S.erroDaSala(undefined, ''), 'Não foi possível acessar a sala.');
});

test('minha sala: o seu dia em números, o laranja e a semana', () => {
  const pecas = [peca({ veiculacao_iso: '2026-12-01' }), peca({ veiculacao_iso: HOJE }), peca({ veiculacao_iso: '2026-12-11' }), peca({ veiculacao_iso: '2026-12-15' }), peca({ veiculacao_iso: '2026-12-25' }), peca({ status: 'Finalizado', veiculacao_iso: HOJE }), peca({ veiculacao_iso: HOJE, responsavel_ids: ['99'] })];
  const D = montarDia(pecas, EU, HOJE), T = S.tiras(D, 2, HOJE);
  assert.deepEqual(T.map((t) => [t.valor, t.sub]), [['1', 'de 3'], ['1', 'a mais antiga é de 01/12'], ['2', '1 para amanhã'], ['2', 'artes esperando você']]); assert.equal(T[1].tom, 'perigo'); assert.deepEqual(S.tiras(D, null, HOJE)[3].valor, '–');
  const A = S.laranja(D, 2); assert.equal(A.frase, 'peças esperam o seu ok'); assert.deepEqual(A.botoes, ['aprovar', 'dia']); assert.match(A.apoio, /^Sua primeira agora é Peça \d+ da Hellen\.$/);
  const B = S.laranja(D, 0); assert.equal(B.numero, '2'); assert.equal(B.frase, 'peças no seu dia'); assert.deepEqual(B.botoes, ['primeira', 'dia']); assert.ok(B.peca);
  const vazio = montarDia([], EU, HOJE); assert.equal(S.laranja(vazio, 0).frase, 'Fila limpa'); assert.deepEqual(S.tiras(vazio, 0, HOJE).map((t) => t.sub), ['de 0', 'nada vencido', 'semana livre', 'nenhuma arte parada']);
  assert.deepEqual(S.semana(D).map((x) => [x.rotulo, x.valor]), [['hoje', 2], ['amanhã', 1], ['na semana', D.semana.length]]);
  const muitas = montarDia(Array.from({ length: 7 }, () => peca({ veiculacao_iso: HOJE })), EU, HOJE); assert.equal(S.semana(muitas)[0].tom, 'perigo');
});

test('minha sala: visitar e as próximas datas', () => {
  const salas = [{ id: 'sala-0', pessoa_id: 1 }, { id: 'sala-1', pessoa_id: 2 }, { id: 'sala-4', pessoa_id: 10 }, { id: 'sala-7', pessoa_id: null }, { id: 'reuniao', pessoa_id: 3 }];
  assert.deepEqual(S.salasParaVisitar(salas, '10', (z) => ({ 'sala-0': 'Sala do Paulo', 'sala-1': 'Sala do Vinícius' })[z] || ''), [{ zona: 'sala-0', nome: 'Sala do Paulo' }, { zona: 'sala-1', nome: 'Sala do Vinícius' }], 'só sala pessoal com dono, sem a minha'); assert.deepEqual(S.salasParaVisitar(undefined, '10', () => ''), []);
  const V = S.faixa({ sala: 'sala-0', nome: 'Sala do Paulo', online: [{ id: '1', nome: 'Paulo Martins', zona: 'sala-0' }], eu: '10', falando: [], conectado: true, zona: 'cafe', visitando: true }); assert.equal(V.sub, 'visitando · Paulo', 'MS-4'); assert.equal(V.dentro, false);
  const doAno = (ano) => (ano === 2026 ? [{ iso: '2026-12-08', nome: 'Passou', destaque: 2 }, { iso: '2026-12-10', nome: 'Dia de hoje', destaque: 1 }, { iso: '2026-12-25', nome: 'Natal', destaque: 2 }, { iso: '2026-12-20', nome: 'Fraca', destaque: 0 }] : [{ iso: '2027-01-01', nome: 'Ano Novo', destaque: 2 }, { iso: '2027-02-09', nome: 'Carnaval', destaque: 2 }]);
  assert.deepEqual(S.proximasDatas(doAno, '2026-12-10').linhas.map((d) => [d.quando, d.nome]), [['hoje', 'Dia de hoje'], ['25/12', 'Natal'], ['01/01', 'Ano Novo']]); assert.match(S.proximasDatas(() => [], '2026-12-10').vazio, /^Sem datas fortes/);
});

test('minha sala: só as salas de pessoas abrem na tela; os espaços comuns são só voz', () => {
  assert.ok(S.ehSalaDePessoa('sala-0')); assert.ok(S.ehSalaDePessoa('sala-12')); for (const z of ['reuniao', 'recepcao', 'foco', 'sala-', '']) assert.equal(S.ehSalaDePessoa(z), false, z);
});

test('minha sala: o placar, a fila ao lado e o balão do computador', () => {
  const pecas = [peca({ veiculacao_iso: '2026-12-01' }), peca({ veiculacao_iso: HOJE }), peca({ veiculacao_iso: '2026-12-11' }), peca({ status: 'Finalizado', veiculacao_iso: HOJE })], D = montarDia(pecas, EU, HOJE), dec = [{ a: {}, carregada: true, d: peca({ id: 'arte', nome: 'Arte do Natal' }) }];
  assert.deepEqual(S.placar(D, 9, HOJE).map((t) => [t.id, t.valor]), [['hoje', '2'], ['amanha', '1'], ['semana', String(D.semana.length)], ['vencidas', '1'], ['feitas', '1'], ['aprovar', '9']]);
  const F = S.suaFila(D, dec, HOJE); assert.equal(F.length, 4); assert.equal(F[0].tom, 'perigo'); assert.equal(F[0].quando, '01/12'); assert.ok(F.some((x) => x.quando === 'hoje') && F.some((x) => x.quando === 'amanhã')); assert.deepEqual([F[3].id, F[3].quando], ['arte', 'aprovar']);
  assert.equal(S.suaFila(D, [{ a: {}, carregada: true, d: pecas[1] }], HOJE).length, 3, 'a peça que já está na fila não repete');
  const B = S.balao(D, '', HOJE, dec); assert.equal(B.texto, '1 de 3'); assert.equal(B.pct, 33); assert.equal(B.alerta, '1'); assert.equal(B.titulo, 'O seu dia'); assert.match(B.sub, /^1 de 3 prontas hoje · 1 atrasada$/); assert.ok(B.linhas.length >= 2);
  const vazio = montarDia([], EU, HOJE); assert.equal(S.balao(vazio, 'Ana', HOJE).texto, 'dia livre'); assert.equal(S.balao(vazio, 'Ana', HOJE).titulo, 'O dia de Ana'); const A = S.balao(vazio, '', HOJE, dec); assert.equal(A.texto, '1 para aprovar'); assert.equal(A.linhas[0].id, 'arte');
  const feito = montarDia([pecas[3]], EU, HOJE); assert.equal(S.balao(feito, '', HOJE).completo, true); assert.equal(S.balao(montarDia(Array.from({ length: 12 }, () => peca({ veiculacao_iso: '2026-12-01' })), EU, HOJE), '', HOJE).alerta, '9+');
  assert.deepEqual(S.timeAgora([{ id: '10', nome: 'Bia' }, { id: '3', nome: 'Rui Lima' }, { id: '2', nome: 'Zeca', zona: 'sala-0' }], '10', () => 'Sala do Paulo').map((p) => [p.nome, p.onde]), [['Zeca', 'Sala do Paulo'], ['Rui Lima', 'fora das salas']]);
});

test('minha sala: o balão pousa no computador; sem ele, na mesa; sem os dois, em nada', () => {
  assert.equal(ondeFicaOBalao([['bardesk_polyfon', 1, 1, 0], ['modern_c17_desk', 2, 2, 0], ['computer_flatscreen', 2, 2, 0]]), 2); assert.equal(ondeFicaOBalao([['hygge_c25_desklamp', 1, 1, 0], ['modern_c17_desk', 2, 2, 0]]), 1); assert.equal(ondeFicaOBalao([['hygge_c25_desklamp', 1, 1, 0]]), null); assert.equal(ondeFicaOBalao([]), null);
});
