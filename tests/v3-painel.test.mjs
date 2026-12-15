// O Painel de trabalho no v3, vista Semana (v3/src/regras/painel.ts): data do cartão, etapas, fases, ordem do dia,
// título, "quando", régua, abas, coluna de consulta e De olho. Onde o sistema atual tem a regra em escopo global, o
// teste compara com o trecho copiado (painel.gerado.js); os acidentes corrigidos têm teste próprio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerarPainel, DESTINO_PAINEL } from '../v3/gerar-regras.mjs';
import { VybeDono } from '../v3/src/regras/dono.ts';
import { criarPainel } from '../v3/src/regras/painel.gerado.js';
import * as R from '../v3/src/regras/painel.ts';

const HOJE = '2026-12-03'; // quinta-feira
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: 'Criação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '',
  prazo_iso: '2026-12-01', veiculacao_iso: HOJE, responsavel_ids: ['10'], responsaveis: ['Ana Lima'], tem_briefing: true, origem: 'conteudo', ...o });
const sol = (o = {}) => peca({ origem: 'solicitacao', formato: 'Impresso', veiculacao_iso: o.conclusao_iso || o.prazo_iso || '', conclusao_iso: '', ...o });
const STATUS = ['A Fazer', 'Pode Fazer', 'Falta Info', 'Falta D.A', 'Nova Demanda', 'Em Andamento', 'Em execução', 'Alteração', 'Para aprovação', 'Ag. Aprovação Cliente', 'Em revisão', 'Aprovado', 'Para agendar', 'Agendado', 'Finalizado', 'Feito', 'Atrasado', 'Edição'];
const carteiraDe = (c) => ({ VOA: 'vinicius', Gonzalez: 'ewerton' }[c] || '');
const ids = (l) => l.map((d) => d.id).join(' ');

test('o trecho copiado está em dia; etapas, fase, tom, título, quando, hora e ordem do dia batem com o sistema atual', () => {
  assert.equal(readFileSync(DESTINO_PAINEL, 'utf8').split(String.fromCharCode(13)).join(''), gerarPainel(), 'vybe-gestor.js mudou: rode node v3/gerar-regras.mjs');
  const L = criarPainel(VybeDono.util.finalizado); L.preparar(HOJE, 'veiculacao', { 'vybe:h1': '09:00', 'vybe:h2': '14:30' });
  assert.deepEqual([...R.FASES], L.PV2_FASES.map(([, nome]) => nome));
  const lista = [];
  for (const status of STATUS) for (const extra of [{}, { tem_briefing: false }, { formato: 'Reels' }]) {
    const d = peca({ status, ...extra }); lista.push(d);
    const etapas = L.pv2Etapas(d), vez = etapas.findIndex((e) => e.daVez);
    assert.equal(R.etapaDaVez(d), vez < 0 ? 5 : vez, `etapa de ${status}`);
    assert.deepEqual(R.nomesDasEtapas(d), etapas.map((e) => e.nome), `nomes das etapas de ${d.formato}`);
    assert.equal(R.faseDaPeca(d), L.pv2FaseDaPeca(d), `fase de ${status}`);
    assert.equal(R.concluida(d), L.atividadeDoDiaConcluida(d), `concluída ${status}`);
    assert.equal(R.tom(status), { r: 'perigo', a: 'ajuste', g: 'pronto', n: '' }[L.pv2Tom(status)], `tom de ${status}`);
    assert.equal(R.grupoPorStatus(status), L.grupoDoDiaPorStatus(status));
    for (const data of ['2026-12-01', '2026-12-02', HOJE, '2026-12-05']) {
      const a = R.quando({ ...d, prazo_iso: '2026-12-02' }, data, HOJE), b = L.d3pQuando({ ...d, prazo_iso: '2026-12-02' }, data);
      assert.deepEqual([a.texto, a.tom, a.dica], [b.texto, { r: 'perigo', a: 'ajuste', '': '' }[b.tom], b.dica], `quando ${status} em ${data}`);
    }
  }
  // Solicitação: conclui pelos nomes do quadro dela; a data é a conclusão (sem ela, o prazo); no modo Prazo, o prazo.
  const s1 = sol({ status: 'Feito', prazo_iso: '2026-12-02', conclusao_iso: '2026-12-04' }), s2 = sol({ status: 'Finalizado', prazo_iso: '2026-12-02' });
  assert.deepEqual([R.concluida(s1), R.concluida(peca({ status: 'Feito' })), R.dataDoCartao(s1, 'veiculacao'), R.dataDoCartao(s2, 'veiculacao'), R.dataDoCartao(s1, 'prazo')], [true, false, '2026-12-04', '2026-12-02', '2026-12-02']);
  assert.deepEqual([L.atividadeDoDiaConcluida(s1), L.dataDoCartaoDia(s1), L.dataDoCartaoDia(s2)], [true, '2026-12-04', '2026-12-02']);
  // Ordem do dia: a mesma do sistema atual, com hora de publicar, prazo vencido e cliente no desempate.
  const dia = [...lista.slice(0, 30), peca({ id: 'vybe:h1', status: 'A Fazer', clientes: ['Zeta'] }), peca({ id: 'vybe:h2', status: 'A Fazer', clientes: ['Alfa'] }), peca({ status: 'A Fazer', prazo_iso: '2026-11-20', clientes: ['Beta'] }), peca({ status: 'Agendado', clientes: ['Alfa'] })];
  assert.equal(ids(R.ordenarPorFase(dia, HOJE, { 'vybe:h1': '09:00', 'vybe:h2': '14:30' })), ids(L.pv2OrdenarPorFase(dia, HOJE)));
  for (const [nome, formato] of [['Dia do cliente', 'Card'], ['Card - Promo', 'Card'], ['Solto', ''], ['Outro', '—']]) assert.equal(R.titulo({ nome, formato }), L.pv2Titulo({ nome, formato }));
  for (const h of ['09:00', '09:30', '14:05']) assert.equal(R.horaCurta(h), L.pv2HoraCurta(h));
  // ACIDENTE CORRIGIDO: solicitação vencida dizia "veic."; agora "concl.".
  assert.equal(R.quando(sol({ prazo_iso: '2026-11-30', conclusao_iso: '2026-12-01' }), '2026-12-01', HOJE).texto, 'concl. 1/12');
});

test('a semana anda livre (segunda a domingo) e os filtros recortam o dia', () => {
  const dias = R.semanaDe(HOJE);
  assert.deepEqual([dias[0], dias[6], R.semanaDe('2026-11-30')[0], R.semanaDe('2026-12-06')[0], R.semanaDe('2027-01-01').join(',').slice(0, 21)], ['2026-11-30', '2026-12-06', '2026-11-30', '2026-11-30', '2026-12-28,2026-12-29']);
  assert.deepEqual([R.rotuloDaSemana(dias), R.rotuloDaSemana(R.semanaDe('2026-12-10')), R.dataDeHoje(HOJE), R.diaMes('2026-12-03')], ['30 de novembro a 6 de dezembro', '7 a 13 de dezembro', 'quinta, 3 dez', '3/12']);
  const a = peca({ id: 'a' }), b = peca({ id: 'b', veiculacao_iso: '2026-12-04', status: 'Finalizado', responsavel_ids: ['11'] }), c = peca({ id: 'c', veiculacao_iso: '2026-12-10' }), d = peca({ id: 'd', clientes: ['Gonzalez'], responsavel_ids: [], responsaveis: [] });
  const s = sol({ id: 's', prazo_iso: '2026-12-02', conclusao_iso: '2026-12-05' }), t = sol({ id: 't', prazo_iso: '', conclusao_iso: '' }), u = sol({ id: 'u', prazo_iso: '2026-11-20', conclusao_iso: '2026-11-25', status: 'Em execução' }), v = sol({ id: 'v', prazo_iso: '2026-11-20', conclusao_iso: '2026-11-22', status: 'Feito' });
  const todas = [a, b, c, d, s, t, u, v], F = R.FILTROS_PADRAO;
  assert.equal(ids(R.itensDaSemana(todas, dias, F, carteiraDe)), 'a b d s');
  assert.equal(ids(R.itensDaSemana(todas, dias, { ...F, modo: 'prazo' }, carteiraDe)), 'a b c d s'); // todas as peças têm prazo em 01/12 e a solicitação em 02/12
  assert.equal(ids(R.itensDaSemana(todas, dias, { ...F, carteira: 'ewerton' }, carteiraDe)), 'd');
  const sem = R.itensDaSemana(todas, dias, F, carteiraDe);
  assert.deepEqual([ids(R.filtrarDoDia(sem, { ...F, pessoas: ['11'] })), ids(R.filtrarDoDia(sem, { ...F, soPendentes: true })), ids(R.filtrarDoDia(sem, { ...F, status: 'Finalizado' })), ids(R.filtrarDoDia(sem, { ...F, soSemDono: true }))], ['b', 'a d s', 'b', 'd']);
  // Pendências: não concluídas, sem data ou com data antes do dia; a mais antiga primeiro, a sem data no fim.
  assert.equal(ids(R.pendenciasDoDia(todas, HOJE, F, carteiraDe)), 'u t');
  assert.equal(ids(R.pendenciasDoDia(todas, '2026-12-06', F, carteiraDe)), 'u s t');
  const doDia = sem.filter((x) => R.dataDoCartao(x, 'veiculacao') === HOJE);
  assert.deepEqual([ids(R.listaDaAba(doDia, [u, t], 'social')), ids(R.listaDaAba([...doDia, s], [u, t], 'demandas')), ids(R.listaDaAba(doDia, [u, t], 'pendencias'))], ['a d', 's', 'u t']);
  assert.deepEqual([R.escolherStatus({ ...F, soPendentes: true }, 'Agendado'), R.escolherStatus({ ...F, status: 'Agendado' }, 'Agendado').status, R.alternarPendentes({ ...F, status: 'Agendado' }), R.alternarPessoa(R.alternarPessoa(F, '1'), '1').pessoas], [{ ...F, status: 'Agendado' }, '', { ...F, soPendentes: true }, []]);
  // ACIDENTE CORRIGIDO: o modo Prazo não conta como filtro ativo.
  assert.deepEqual([R.temFiltro({ ...F, modo: 'prazo' }), R.temFiltro({ ...F, soSemDono: true }), R.temFiltro(F)], [false, true, false]);
});

test('régua, títulos, pé do dia na grade e o desenho guardado', () => {
  const dias = R.semanaDe(HOJE);
  const itens = [peca({ status: 'Finalizado' }), peca({ status: 'Para agendar' }), peca({ status: 'Agendado' }), peca({ status: 'A Fazer' }), sol({ status: 'Feito', conclusao_iso: HOJE }), sol({ status: 'Aprovado', conclusao_iso: '2026-12-04' }), peca({ veiculacao_iso: '2026-12-04', status: 'A Fazer' })];
  const r = R.regua(itens, dias, 'veiculacao', HOJE), qui = r.find((x) => x.dia === HOJE), sex = r.find((x) => x.dia === '2026-12-04');
  assert.deepEqual([qui.total, qui.prontas, qui.finalizadas, qui.aPostar, qui.detalhe], [5, 4, 2, 2, '2 finalizadas · 1 para agendar · 1 agendada']);
  assert.deepEqual([sex.total, sex.prontas, r[0].total, qui.dica], [2, 1, 0, 'Ver qui 3 · 4 de 5 prontas: 2 finalizadas · 1 para agendar · 1 agendada']);
  assert.deepEqual([R.tituloDoDia(HOJE, HOJE, qui), R.tituloDoDia('2026-12-04', HOJE), R.cabecaDoDia(HOJE, HOJE), R.cabecaDoDia('2026-12-05', HOJE)], ['Hoje, qui 3 · 4 de 5 prontas (2 finalizadas · 1 para agendar · 1 agendada)', 'Sex 4', 'Hoje · qui 3', 'Sáb 5']);
  assert.deepEqual([R.diaEscolhido('2026-12-05', dias, HOJE), R.diaEscolhido('2026-11-01', dias, HOJE), R.diaEscolhido('', R.semanaDe('2026-12-10'), HOJE)], ['2026-12-05', HOJE, '2026-12-07']);
  assert.equal(R.linhaDoDia(HOJE, dias, 3, 7), 'quinta, 3 dez · semana de 30 a 6 · 3 de 7 prontas');
  assert.deepEqual([R.peDoDia(9, 2, false, HOJE), R.peDoDia(3, 1, false, HOJE), R.peDoDia(3, 0, false, HOJE), R.peDoDia(9, 2, true, HOJE).texto],
    [{ texto: '+2 · 2 prontas', rotulo: 'Mostrar tudo de 3/12', dica: '2 a mais · 2 prontas recolhidas' }, { texto: 'Ver · 1 pronta', rotulo: 'Mostrar tudo de 3/12', dica: '1 pronta recolhida' }, null, 'Recolher']);
  assert.deepEqual([R.contarFases(itens.filter((d) => d.origem === 'conteudo')), R.POR_DIA], [[2, 0, 2, 1], 7]);
  assert.deepEqual([R.lerDesenho('grade'), R.lerDesenho('colunas'), R.lerDesenho(null), R.guardarDesenho('dia'), R.guardarDesenho('grade'), R.CHAVE_DO_LAYOUT], ['grade', 'dia', 'dia', 'colunas', 'grade', 'vybeDiasLayout']);
});

test('coluna de consulta e De olho: o laranja, a carga de hoje, onde trava e os números das fichas', () => {
  const pessoas = [{ id: '10', nome: 'Ana Lima' }, { id: '11', nome: 'Beto Sá' }];
  const base = [peca({ status: 'A Fazer' }), peca({ status: 'Finalizado' }), peca({ status: 'Falta Info', responsavel_ids: [], responsaveis: [] }), peca({ veiculacao_iso: '2026-12-04', status: 'Alteração', responsavel_ids: ['11'] }), sol({ conclusao_iso: HOJE, status: 'Nova Demanda', responsavel_ids: [], responsaveis: [] })];
  const dias = R.semanaDe(HOJE), sem = R.itensDaSemana(base, dias, R.FILTROS_PADRAO, carteiraDe);
  const l = R.laranja(base, sem, HOJE, 'veiculacao');
  assert.deepEqual([l.numero, l.titulo, l.apoio, l.botoes.map((b) => b.texto)], [2, 'de 3 de hoje ainda não estão prontas', '2 ainda sem dono. A semana está em 20%.', ['Distribuir as 2', 'Ver as 2']]);
  assert.deepEqual([R.laranja([], [], HOJE, 'veiculacao').titulo, R.laranja([], [], HOJE, 'veiculacao').numero, R.laranja([peca({ status: 'A Fazer' })], [], HOJE, 'veiculacao').titulo, R.laranja([peca({ status: 'Finalizado' }), peca({ status: 'Finalizado' })], [], HOJE, 'veiculacao').titulo],
    ['Hoje não publica nada', null, 'publica hoje e não está pronta', 'publicam hoje, todas prontas']);
  const muitas = Array.from({ length: 6 }, () => peca({ status: 'A Fazer' }));
  assert.deepEqual(R.cargaDeHoje([...base, ...muitas], pessoas, HOJE, 'veiculacao'), [{ id: '10', nome: 'Ana Lima', n: 7, tom: 'perigo' }]);
  assert.deepEqual(R.cargaDeHoje(base, pessoas, '2026-12-04', 'veiculacao'), [{ id: '11', nome: 'Beto Sá', n: 1, tom: '' }]);
  assert.deepEqual(R.ondeTrava(sem).map((x) => [x.nome, x.n, x.tom]), [['Falta informação do cliente', 1, 'perigo'], ['Em alteração', 1, 'ajuste']]);
  assert.equal(R.semDonoNaSemana(sem), 2);
  assert.equal(R.vencidasEDeHoje(base, HOJE, R.FILTROS_PADRAO).length, 2);
  assert.deepEqual([R.aceitaHora(peca({ id: 'vybe:12' })), R.aceitaHora(peca({ id: 'abc' })), R.aceitaHora(sol({ id: 'vybe:12' })), R.corpoDaHora('vybe:1', ''), R.avisoDaHora('09:00'), R.avisoDaHora('')], [true, false, false, { item: 'vybe:1', publicar_hora: null }, 'Publica às 9h.', 'Hora de publicação tirada.']);
  assert.deepEqual([R.clienteDoCartao({ clientes: ['A', 'B'] }), R.clienteDoCartao({ clientes: [] }), R.datasDoCartao(peca()), R.datasDoCartao(sol({ prazo_iso: '', conclusao_iso: '' })), R.rotuloDaEtapa(peca({ status: 'Finalizado' })), R.rotuloDaEtapa(peca({ status: 'Em Andamento', formato: 'Reels' }))], ['A +1', 'Sem cliente', 'prazo 1/12 · veic. 3/12', 'Sem data', 'Publicada', 'Etapa: Edição']);
});

test('por cliente: um cartão por cliente, a ordem, os filtros dentro do cartão e "menos de 3 posts"', () => {
  const dias = R.semanaDe(HOJE), F = R.FILTROS_PADRAO;
  const sem = [
    peca({ id: 'a1', clientes: ['Alfa'], veiculacao_iso: '2026-12-04' }), peca({ id: 'a2', clientes: ['Alfa'], veiculacao_iso: '2026-12-01', status: 'Finalizado' }), peca({ id: 'a3', clientes: ['Alfa'], status: 'Em Andamento', responsavel_ids: ['11'] }),
    peca({ id: 'b1', clientes: ['Beta'], status: 'Finalizado' }), peca({ id: 'b2', clientes: ['Beta', 'Alfa'], status: 'Finalizado' }),
    peca({ id: 'c1', clientes: ['Caio'], status: 'Agendado' }),
    peca({ id: 'z', clientes: [] }), sol({ id: 's', clientes: ['Alfa'], conclusao_iso: HOJE }),
  ];
  const c = R.porCliente(sem, F, dias, false);
  assert.deepEqual(c.map((x) => [x.cliente, ids(x.itens), x.posts, x.abaixo, x.progresso, x.tom]), [
    ['Alfa', 'a2 a3 b2 a1', '4 posts', false, '2/4 (50%)', 'pendente'], ['Caio', 'c1', '1 post', true, '0/1 (0%)', ''], ['Sem cliente', 'z', '1 post', true, '0/1 (0%)', 'pendente'], ['Beta', 'b1 b2', '2 posts', true, '2/2 (100%)', 'feito']]);
  assert.deepEqual(c[0].porDia.map((d) => d.itens.length), [0, 1, 0, 2, 1, 0, 0]);
  // Crítico primeiro: menos posts primeiro (a conta é a do cliente inteiro, antes dos filtros).
  assert.deepEqual(R.porCliente(sem, F, dias, true).map((x) => x.cliente), ['Caio', 'Sem cliente', 'Beta', 'Alfa']);
  // Os filtros valem dentro do cartão; cliente sem peça no recorte não aparece. "Só pendentes" aqui é status diferente de Finalizado.
  assert.deepEqual(R.porCliente(sem, { ...F, soPendentes: true }, dias, false).map((x) => [x.cliente, ids(x.itens)]), [['Alfa', 'a3 a1'], ['Caio', 'c1'], ['Sem cliente', 'z']]);
  assert.deepEqual(R.porCliente(sem, { ...F, pessoas: ['11'] }, dias, false).map((x) => [x.cliente, ids(x.itens)]), [['Alfa', 'a3']]);
  assert.deepEqual(R.porCliente(sem, { ...F, status: 'Agendado' }, dias, false).map((x) => x.cliente), ['Caio']);
  assert.equal(R.clientesComPoucosPosts(sem), 3);
  assert.deepEqual([R.linhaDoCliente(sem[0], 'veiculacao', HOJE), R.linhaDoCliente(peca({ status: 'Agendado' }), 'veiculacao', HOJE), R.linhaDoCliente(peca({ prazo_iso: '2026-12-01' }), 'prazo', HOJE), R.linhaDoCliente(peca({ veiculacao_iso: '' }), 'veiculacao', HOJE).quando],
    [{ quando: 'Sex 04/12', atrasado: false, urgente: true }, { quando: 'Qui 03/12', atrasado: false, urgente: false }, { quando: 'Ter 01/12', atrasado: true, urgente: false }, 'Sem data']);
  assert.equal(R.MINIMO_DE_POSTS, 3);
});
