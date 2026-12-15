// A tela Reuniões no v3 (v3/src/regras/reunioesTela.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../v3/src/regras/reunioesTela.ts';

const HOJE = '2026-12-10'; // quinta-feira; a semana vai de 07/12 a 13/12
const r = (id, data, o = {}) => ({ id: String(id), data, tipo: 'rotina', titulo: `Reunião ${id}`, participantes: 'Paulo, Carla', pauta: '', ata: 'combinado', gravacao: null, transcricao: '', sugestoes: null, ...o });
const CLI = [{ id: '1', nome: 'Alfa', proxima: '' }, { id: '2', nome: 'Beta', proxima: '2026-12-20' }, { id: '3', nome: 'Gama', proxima: '2026-11-01' }, { id: '4', nome: 'Delta', proxima: '' }];
const RESP = { tipos: { rotina: 'Rotina com o cliente', onboarding: 'Onboarding / kickoff' }, clientes: {
  1: { ok: true, pode: true, reunioes: [r(1, '2026-12-12', { pauta: '- Um' }), r(2, '2026-12-02', { ata: '', gravacao: { id: 'g' }, sugestoes: { resumo: 'resumo', demandas: [] } }), r(3, '2026-11-10')] },
  2: { ok: true, pode: false, reunioes: [r(4, '2026-12-08', { tipo: 'onboarding', sugestoes: { resumo: 'x', demandas: [{ titulo: 'Banner' }, { titulo: 'Vídeo' }], cadastradas: [{ titulo: 'Banner' }] } }), r(5, '2026-12-22', { ata: '' })] },
  3: { ok: true, pode: true, reunioes: [r(6, HOJE, { ata: '' })] }, 4: { ok: false, error: 'x' } } };
const L = T.juntar(RESP, CLI), de = (id) => L.find((x) => x.r.id === String(id));

test('reuniões (tela): juntar, ordem, recortes e o corte de 12', () => {
  assert.equal(L.length, 6); assert.deepEqual([de(4).cliente, de(4).pode, de(1).pode], ['Beta', false, true]);
  assert.deepEqual(T.semanaDe(HOJE), ['2026-12-07', '2026-12-13']); assert.deepEqual(T.semanaDe('2026-12-13'), ['2026-12-07', '2026-12-13']); assert.deepEqual(T.semanaDe('2026-12-14'), ['2026-12-14', '2026-12-20']);
  assert.deepEqual(T.ordenar(L, HOJE).map((x) => x.r.id), ['6', '1', '5', '4', '2', '3']);
  assert.deepEqual(T.ordenar(L, HOJE).map((x) => T.grupoDe(x, HOJE)), ['Semana', 'Semana', 'Depois', 'Feitas', 'Feitas', 'Feitas']);
  assert.deepEqual(T.contagens(L, T.FILTRO_INICIAL, HOJE), { todas: 6, semana: 3, semAta: 2 });
  assert.deepEqual(T.filtrar(L, { ...T.FILTRO_INICIAL, recorte: 'semAta' }, HOJE).map((x) => x.r.id), ['6', '2']);
  assert.deepEqual(T.filtrar(L, { ...T.FILTRO_INICIAL, recorte: 'semana' }, HOJE).map((x) => x.r.id), ['6', '1', '4']);
  assert.deepEqual(T.filtrar(L, { ...T.FILTRO_INICIAL, tipo: 'onboarding' }, HOJE).map((x) => x.r.id), ['4']);
  assert.deepEqual(T.filtrar(L, { ...T.FILTRO_INICIAL, busca: 'gama' }, HOJE).map((x) => x.r.id), ['6']);
  const muitas = [...Array.from({ length: 14 }, (_, k) => ({ r: r(100 + k, `2026-12-${String(11 + k).padStart(2, '0')}`), clienteId: '1', cliente: 'Alfa', pode: true })), ...Array.from({ length: 5 }, (_, k) => ({ r: r(200 + k, `2026-11-0${k + 1}`), clienteId: '1', cliente: 'Alfa', pode: true }))];
  assert.deepEqual([T.corte(T.ordenar(muitas, HOJE), HOJE, false).visiveis.length, T.corte(T.ordenar(muitas, HOJE), HOJE, false).resto], [14, 5]); // todas as futuras, mesmo passando de 12
  assert.deepEqual([T.corte(T.ordenar(L, HOJE), HOJE, false).visiveis.length, T.corte(T.ordenar(muitas, HOJE), HOJE, true).resto], [6, 0]);
  assert.deepEqual(T.lotes(Array.from({ length: 450 }, (_, k) => String(k))).map((x) => x.length), [200, 200, 50]);
});

test('reuniões (tela): os textos da linha e da linha aberta', () => {
  assert.deepEqual(['2026-12-10', '2026-12-11', '2026-12-14', '2026-12-22', '2026-12-02'].map((d) => T.quandoTxt(d, HOJE)), ['hoje, 10/12', 'amanhã, 11/12', 'seg 14/12', '22/12', '02/12']);
  assert.deepEqual([T.ataTxt(de(1), HOJE), T.ataTxt(de(5), HOJE), T.ataTxt(de(3), HOJE), T.ataTxt(de(2), HOJE), T.ataTxt(de(6), HOJE)].map((x) => x.texto), ['com pauta', 'pauta sugerida', 'com ata', 'sem ata · resumo pronto', 'sem ata']);
  assert.deepEqual([T.demandaTxt(de(4)), T.demandaTxt(de(3))], [{ texto: '1 sugerida', pendentes: 1 }, { texto: 'nenhuma', pendentes: 0 }]);
  assert.deepEqual(T.detalhe(de(2), HOJE), { pauta: 'Sem pauta escrita.', ata: 'em branco há 8 dias; o resumo do VYBES está pronto', gravacao: 'na pasta Reuniões do cliente no Drive', botao: 'Escrever a ata' });
  assert.deepEqual([T.detalhe(de(6), HOJE).ata, T.detalhe(de(5), HOJE).ata, T.detalhe(de(5), HOJE).botao, T.detalhe(de(4), HOJE).botao, T.detalhe(de(3), HOJE).gravacao], ['em branco desde hoje', 'depois da reunião', 'Abrir na ficha', 'Abrir na ficha', 'não foi gravada']);
  assert.equal(T.detalhe({ ...de(3), r: { ...de(3).r, ata: 'x'.repeat(300) } }, HOJE).ata.length, 221);
});

test('reuniões (tela): a frase do alto, de olho, o cartão do Mateus e os tipos do mês', () => {
  assert.deepEqual(T.semAProxima(L, CLI, HOJE).map((c) => c.nome), ['Delta']); // Alfa, Beta e Gama têm reunião de hoje em diante
  assert.equal(T.frase(L, CLI, HOJE), 'quinta-feira, 10 de dezembro · 2 marcadas na semana · 1 cliente sem a próxima');
  assert.equal(T.titulo(L, HOJE), 'Reuniões · 3 nesta semana, 3 feitas em dezembro');
  assert.deepEqual(T.deOlho(L, HOJE), ['3 feitas em dezembro, 2 sem ata', '1 demanda sugerida esperando']);
  const M = T.laranja(L, CLI, HOJE);
  assert.deepEqual([M.caso, M.numero, M.titulo, M.apoio, M.botao, M.alvo.r.id], ['sugeridas', '1', 'demanda sugerida espera seu ok', 'Saíram da reunião de Beta. Confira antes de virar demanda.', 'Ver a demanda', '4']);
  const semSug = L.filter((x) => x.r.id !== '4'), A = T.laranja(semSug, CLI, HOJE);
  assert.deepEqual([A.caso, A.numero, A.apoio, A.botao], ['ata', '2', 'A mais antiga é a de Alfa, há 8 dias. O resumo do VYBES está pronto.', 'Ver as 2']);
  assert.deepEqual([T.laranja([], CLI, HOJE).caso, T.laranja([], CLI, HOJE).botao], ['nenhuma', 'Marcar a primeira']);
  const emDia = L.filter((x) => ['1', '3', '5'].includes(x.r.id)), F = T.laranja(emDia, CLI, HOJE);
  assert.deepEqual([F.caso, F.numero, F.titulo, F.apoio], ['marcar', '2', 'clientes sem a próxima reunião', '2 clientes já têm a próxima marcada.']);
  assert.equal(T.laranja(emDia, CLI.slice(0, 2), HOJE).titulo, 'Todas as feitas têm ata e todo cliente tem a próxima.');
  assert.deepEqual(T.tiposDoMes(L, RESP, HOJE), [{ tipo: 'rotina', nome: 'Rotina com o cliente', n: 4, pct: 100 }, { tipo: 'onboarding', nome: 'Onboarding / kickoff', n: 1, pct: 25 }]);
  assert.deepEqual([T.vazio([], T.FILTRO_INICIAL)[0], T.vazio(L, T.FILTRO_INICIAL)[0]], ['Nenhuma reunião ainda.', 'Nenhuma reunião com esse filtro.']);
});
