// A vista Grupos do Painel de trabalho no v3 (v3/src/regras/grupos.ts): grupos, filtros com contagem, recortes de data,
// ordenação, textos, exportação, preferências e o bloqueio do lote. Os recortes de data são comparados com o sistema
// atual (painel.gerado.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { VybeDono } from '../v3/src/regras/dono.ts';
import { criarPainel } from '../v3/src/regras/painel.gerado.js';
import * as G from '../v3/src/regras/grupos.ts';

const HOJE = '2026-12-03'; // quinta-feira
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Card - Peça ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: 'Redação', grupo_id: 'group_title', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '#fc0',
  prazo_iso: '2026-12-01', veiculacao_iso: HOJE, responsavel_ids: ['10'], responsaveis: ['Ana Lima'], tem_briefing: true, origem: 'conteudo', captacao: '', ...o });
const carteiraDe = (c) => ({ VOA: 'vinicius', Gonzalez: 'ewerton' }[c] || '');
const ids = (l) => l.map((d) => d.id).join(' ');
const F = G.FILTROS_PADRAO;
const base = [
  peca({ id: 'a' }),
  peca({ id: 'b', clientes: ['Gonzalez'], formato: 'Reels', status: 'Finalizado', veiculacao_iso: '2026-11-20', responsavel_ids: ['11'], responsaveis: ['Beto Sá'], captacao: 'Cap. agendada' }),
  peca({ id: 'c', clientes: ['VOA', 'Gonzalez'], formato: '', veiculacao_iso: '2026-11-28', responsavel_ids: [], responsaveis: [], grupo_id: 'novo_grupo__1', grupo: 'Design & Edição' }),
  peca({ id: 'd', veiculacao_iso: '2026-12-09', prazo_iso: '', status: 'Alteração', grupo_id: 'grupo_novo', grupo: 'Grupo novo' }),
  peca({ id: 'e', veiculacao_iso: '', prazo_iso: '2026-12-06', status: '' }),
  peca({ id: 's', origem: 'solicitacao' }),
];

test('os recortes de data batem com o sistema atual', () => {
  const L = criarPainel(VybeDono.util.finalizado); L.preparar(HOJE);
  assert.deepEqual(G.RECORTES_DE_DATA, L.PV2_GRUPOS_RECORTES);
  for (const [recorte] of G.RECORTES_DE_DATA) for (const campo of ['veiculacao_iso', 'prazo_iso']) for (const [de, ate] of [['', ''], ['2026-11-25', ''], ['', '2026-12-01'], ['2026-11-25', '2026-12-05']]) {
    const f = { campo, recorte, de, ate };
    assert.deepEqual(G.janelaDaData(recorte, HOJE, de, ate), L.pv2GruposJanela(recorte, HOJE, de, ate), `janela ${recorte}`);
    assert.equal(G.rotuloDaData(f), L.pv2GruposRotuloData(f), `rótulo ${recorte}`);
    for (const d of base) assert.equal(G.naData(d, f, HOJE), L.pv2GruposNaData(d, f, HOJE), `${d.id} em ${recorte}/${campo}/${de}/${ate}`);
  }
  assert.deepEqual([G.janelaDaData('semana', HOJE), G.janelaDaData('mes', '2026-02-10'), G.janelaDaData('7dias', HOJE)], [['2026-11-30', '2026-12-06'], ['2026-02-01', '2026-02-28'], [HOJE, '2026-12-09']]);
});

test('filtros (só peças), contagem de cada opção, grupos na ordem do quadro e o recorte do grupo', () => {
  const f = (o, menos) => ids(G.filtrar(base, { ...F, ...o }, HOJE, carteiraDe, menos));
  assert.equal(f({}), 'a b c d e');
  assert.deepEqual([f({ clientes: ['gonzalez'] }), f({ formatos: ['Reels', G.SEM_FORMATO] }), f({ captacoes: [G.SEM_CAPTACAO] }), f({ pessoas: ['11'] }), f({ carteira: 'ewerton' }), f({ busca: 'peça 4' }), f({ busca: 'gonz' }), f({ data: { ...G.DATA_PADRAO, recorte: 'atrasadas' } })],
    ['b c', 'b c', 'a c d e', 'b', 'b c', 'd', 'b c', 'c']);
  // A contagem de um menu ignora o filtro do próprio menu e soma os outros.
  assert.equal(f({ clientes: ['Gonzalez'], pessoas: ['11'] }, 'clientes'), 'b');
  assert.deepEqual(G.opcoesDe(G.filtrar(base, { ...F, pessoas: ['10'] }, HOJE, carteiraDe, 'clientes'), G.valores.clientes, ['Hellen']), [{ nome: 'Hellen', n: 0 }, { nome: 'VOA', n: 3 }]);
  assert.deepEqual(G.opcoesDe(base.filter((d) => d.origem === 'conteudo'), G.valores.captacoes, [], G.SEM_CAPTACAO), [{ nome: 'Cap. agendada', n: 1 }, { nome: G.SEM_CAPTACAO, n: 4 }]);
  assert.deepEqual([G.alternar(['VOA'], 'voa'), G.alternar(['VOA'], 'Hellen')], [[], ['VOA', 'Hellen']]);
  const grupos = G.porGrupo(G.filtrar(base, F, HOJE, carteiraDe), G.ORDEM_PADRAO);
  assert.deepEqual(grupos.map((g) => [g.nome, ids(g.itens)]), [['Redação', 'b a e'], ['Produção ( Foto e Vídeo, à Captar )', ''], ['Design & Edição', 'c'], ['Gestão de publicações', ''], ['Finalizados', ''], ['Grupo novo', 'd']]);
  assert.deepEqual([G.grupoEscolhido(grupos, 'novo_grupo__1').nome, G.grupoEscolhido(grupos, 'sumiu').nome, G.grupoEscolhido(grupos, 'novo_grupo31348__1').nome], ['Design & Edição', 'Redação', 'Finalizados']);
  const red = grupos[0].itens;
  assert.deepEqual(G.contasDoRecorte([...red, base[2]], HOJE), { todos: 4, sem: 1, vencidas: 1 });
  assert.deepEqual([ids(G.recortar([...red, base[2]], 'sem', '', HOJE)), ids(G.recortar([...red, base[2]], 'vencidas', '', HOJE)), ids(G.recortar(red, 'todos', G.SEM_STATUS, HOJE)), ids(G.recortar(red, 'todos', 'Finalizado', HOJE))], ['c', 'c', 'e', 'b']);
  assert.deepEqual(G.statusDoGrupo(red).map((s) => [s.status, s.n]), [['Finalizado', 1], ['Pode Fazer', 1], [G.SEM_STATUS, 1]]);
});

test('chips, rótulos dos botões e limpar', () => {
  const f = { ...F, clientes: ['VOA', 'Hellen'], status: 'Agendado', pessoas: ['10'], formatos: ['Reels'], captacoes: ['Cap. agendada'], carteira: 'ewerton', busca: ' card ', data: { campo: 'prazo_iso', recorte: 'semana', de: '', ate: '' } };
  const nomeDe = (id) => ({ 10: 'Ana Lima' }[id] || '');
  const c = G.chips(f, nomeDe, (x) => ({ ewerton: 'Ewerton' }[x]));
  assert.deepEqual(c.map((x) => x.rotulo), ['Cliente: VOA', 'Cliente: Hellen', 'Status: Agendado', 'Pessoa: Ana', 'Formato: Reels', 'Prazo: esta semana', 'Carteira: Ewerton', 'Captação: Cap. agendada', 'Busca: card']);
  assert.deepEqual([c[0].tira(f).clientes, c[2].tira(f).status, c[5].tira(f).data, c[8].tira(f).busca], [['Hellen'], '', { campo: 'prazo_iso', recorte: '', de: '', ate: '' }, '']);
  assert.deepEqual([G.rotuloDoBotao.clientes(f), G.rotuloDoBotao.clientes(F), G.rotuloDoBotao.pessoas(f, nomeDe), G.rotuloDoBotao.formatos(f), G.rotuloDoBotao.data(f), G.rotuloDoBotao.data(F), G.rotuloDoBotao.status(F)], ['2 clientes', 'todos', 'Ana', 'Reels', 'esta semana', 'qualquer', 'todos']);
  assert.deepEqual(G.limpar(f), { ...F, data: { ...G.DATA_PADRAO, campo: 'prazo_iso' } });
});

test('ordenar (vazio no fim, status pela ordem do catálogo), colunas, textos e exportação', () => {
  const pecas = base.filter((d) => d.origem === 'conteudo'), cat = { status: [{ chave: 'x', rotulo: 'Alteração' }, { chave: 'y', rotulo: 'Pode Fazer' }, { chave: 'z', rotulo: 'Finalizado' }] };
  assert.deepEqual([ids(G.ordenar(pecas, G.ORDEM_PADRAO)), ids(G.ordenar(pecas, { campo: 'veiculacao_iso', desc: true })), ids(G.ordenar(pecas, { campo: 'status', desc: false }, cat)), ids(G.ordenar(pecas, { campo: 'prazo_iso', desc: false })), ids(G.ordenar(pecas, { campo: 'formato', desc: false }))],
    ['b c a d e', 'd a c b e', 'd a b e', 'a b c e d', 'a d e b c'].map((s, i) => (i === 2 ? 'd a b c e'.replace('b c', 'c b') : s)));
  assert.deepEqual([G.tocarNaOrdem(G.ORDEM_PADRAO, 'veiculacao_iso'), G.tocarNaOrdem(G.ORDEM_PADRAO, 'nome')], [{ campo: 'veiculacao_iso', desc: true }, { campo: 'nome', desc: false }]);
  assert.deepEqual([G.dicaDaOrdem('nome', G.ORDEM_PADRAO), G.dicaDaOrdem('veiculacao_iso', G.ORDEM_PADRAO)], ['Ordenar por Conteúdo (menor para maior)', 'Ordenar por Veiculação (maior para menor)']);
  assert.deepEqual([G.colunasEscondidas(G.COLUNAS_PADRAO), G.colunasEscondidas({ captacao: true, bruto: true, arquivo: true, formato: true, id: true, extras: true })], ['3 colunas escondidas: formato, ID, prioridade e cadastro', 'todas as colunas à mostra']);
  assert.deepEqual([G.partesDoNome('Card - Dia do cliente'), G.partesDoNome('Solto'), G.quandoCadastrou('2026-11-20T10:30'), G.quandoCadastrou('')], [['Card', 'Dia do cliente'], ['Solto', ''], '20/11/2026 10:30', '']);
  assert.deepEqual([G.linhaDoTopo(5, 3), G.contaDoGrupo(1), G.peDaTabela(50, 120), G.mostrarMais(1), G.mostrarMais(70), G.marcarOuDesmarcar(false, 3, true), G.marcarOuDesmarcar(true, 1, false)],
    ['conteúdos por grupo · 5 peças · 3 grupos com peças', '1 peça', '50 de 120 na lista', 'Mostrar a outra', 'Mostrar as outras 70', 'Marcar as 3 · deste filtro', 'Desmarcar a peça · do grupo']);
  const v = (o) => G.vazio({ doGrupo: 0, busca: '', filtrando: false, recorte: 'todos', status: '', ...o });
  assert.deepEqual([v({}), v({ busca: 'x' }), v({ filtrando: true }), v({ recorte: 'sem' }), v({ recorte: 'vencidas' }), v({ status: 'Agendado' })],
    [['Nenhuma peça neste grupo.', 'Use o + para cadastrar a primeira.'], ['A busca não encontrou nada aqui.'], ['Os filtros não acharam nada aqui.'], ['Todas as peças deste grupo têm responsável.'], ['Nenhuma peça vencida neste grupo.'], ['Nenhuma peça em Agendado neste recorte.']]);
  const texto = G.csv([peca({ id: 'vybe:9', nome: 'Card "novo"', clientes: ['VOA', 'Hellen'] })]);
  assert.equal(texto, '﻿"ID";"Conteúdo";"Cliente";"Formato";"Status";"Prazo";"Veiculação";"Responsável"\r\n"vybe:9";"Card ""novo""";"VOA, Hellen";"Card";"Pode Fazer";"2026-12-01";"2026-12-03";"Ana Lima"');
  assert.equal(G.nomeDoArquivo('Design & Edição'), 'design-edição.csv');
});

test('preferências (mesma chave e formato do sistema atual) e o bloqueio do lote de datas', () => {
  assert.deepEqual([G.chaveDasPreferencias(7), G.chaveDasPreferencias(undefined), G.CHAVE_DA_VISTA], ['vybe_grupos_producao:7', 'vybe_grupos_producao:todos', 'vybe_visao_grupos']);
  assert.deepEqual(JSON.parse(G.guardarPreferencias(G.PREFERENCIAS_PADRAO)), { clientes: [], ordem: { campo: 'veiculacao_iso', desc: false } });
  const p = { filtros: { ...F, clientes: ['VOA'], formatos: ['Reels'], captacoes: ['X'], pessoas: ['10'], carteira: 'vinicius', data: { campo: 'prazo_iso', recorte: 'mes', de: '', ate: '' } }, ordem: { campo: 'nome', desc: true }, colunas: { captacao: false, bruto: false, arquivo: false, formato: true, id: true, extras: false } };
  assert.deepEqual(JSON.parse(G.guardarPreferencias(p)), { clientes: ['VOA'], ordem: { campo: 'nome', desc: true }, semCaptacao: true, semBruto: true, comId: true, comFormato: true, semArquivo: true, formatos: ['Reels'], captacoes: ['X'], data: { campo: 'prazo_iso', recorte: 'mes', de: '', ate: '' }, pessoas: ['10'], carteira: 'vinicius' });
  assert.deepEqual(G.lerPreferencias(G.guardarPreferencias(p)), p);
  assert.deepEqual([G.lerPreferencias('lixo'), G.lerPreferencias('{"ordem":{"campo":"zz"},"data":{"recorte":"xx"}}')], [G.PREFERENCIAS_PADRAO, G.PREFERENCIAS_PADRAO]);
  assert.deepEqual([G.dicaDoArquivo({ thumb: 'x', nome: 'arte.png', total: 3 }), G.dicaDoArquivo({ nome: 'a.pdf' }), G.andamentoDoEnvio(0, 1), G.andamentoDoEnvio(1, 3), G.andamentoDoEnvio(1, 3, 40), G.andamentoDoEnvio(0, 1, 40), G.avisoDoEnvio(['a.png']), G.avisoDoEnvio(['a', 'b']), G.avisoDaFalhaDoEnvio([{ nome: 'a.png', motivo: 'grande demais' }])],
    ['arte.png · 3 arquivos · abrir no Drive', 'a.pdf · sem prévia. Abrir a peça.', '…', '2/3', '2/3 · 40%', '40%', '✓ a.png guardado na pasta do cliente no Drive', '✓ 2 arquivos guardados na pasta do cliente no Drive', 'Não foi possível enviar: a.png: grande demais']);
  const itens = [peca({ prazo_iso: '2026-12-01', veiculacao_iso: '2026-12-05' }), peca({ prazo_iso: '2026-12-08', veiculacao_iso: '2026-12-10' }), peca({ prazo_iso: '', veiculacao_iso: '' })];
  assert.deepEqual([G.bloqueioDoLote(itens, 'veiculacao', '2026-12-06'), G.bloqueioDoLote(itens, 'prazo', '2026-12-09'), G.bloqueioDoLote(itens, 'prazo', '2026-12-01'), G.bloqueioDoLote(itens, 'prazo', '2026-12-12')],
    ['Lote bloqueado: 1 peça ficaria com o prazo depois da veiculação.', 'Lote bloqueado: 1 peça ficaria com o prazo depois da veiculação.', '', 'Lote bloqueado: 2 peças ficariam com o prazo depois da veiculação.']);
});

test('as solicitações de demandas na mesma vista: grupos próprios, Conclusão no lugar de Veiculação e sem captação', () => {
  const sol = (o) => peca({ origem: 'solicitacao', formato: '', status: 'A Fazer', ...o });
  const l = [...base.filter((d) => d.id !== 's'), sol({ id: 's1', grupo_id: 'novo_grupo_mkmkjdqd', grupo: 'A Fazer' }), sol({ id: 's2', grupo_id: 'group_mm187437', grupo: 'Novas Demandas/Ideias', veiculacao_iso: '2026-11-01' }), sol({ id: 's3', grupo_id: 'x1', grupo: 'Grupo da casa' })];
  // O filtro de captação não existe nas solicitações: ligado na Produção, não esvazia as demandas.
  const f = G.filtrar(l, { ...F, captacoes: ['Cap. agendada'] }, HOJE, carteiraDe, undefined, 'solicitacao');
  assert.equal(ids(f), 's1 s2 s3');
  assert.deepEqual(G.porGrupo(f, G.ORDEM_PADRAO, {}, 'solicitacao').map((g) => [g.nome, g.quadro, ids(g.itens)]),
    [['Novas Demandas/Ideias', 'solicitacao', 's2'], ['A Fazer', 'solicitacao', 's1'], ['Em Execução', 'solicitacao', ''], ['Concluídas', 'solicitacao', ''], ['Grupo da casa', 'solicitacao', 's3']]);
  assert.equal(ids(G.filtrar(l, F, HOJE, carteiraDe)), 'a b c d e');
  assert.deepEqual([G.cabecalhoDe('veiculacao_iso', 'solicitacao'), G.cabecalhoDe('veiculacao_iso'), G.cabecalhoDe('nome', 'solicitacao'), G.contaDoGrupo(1, 'solicitacao'), G.linhaDoTopo(5, 3, 2)],
    ['Conclusão', 'Veiculação', 'Demanda', '1 demanda', 'conteúdos por grupo · 5 peças · 3 grupos com peças · 2 demandas']);
  assert.deepEqual(G.vazio({ doGrupo: 0, busca: '', filtrando: false, recorte: 'todos', status: '', quadro: 'solicitacao' }), ['Nenhuma demanda neste grupo.', 'Use o + para cadastrar a primeira.']);
  assert.deepEqual(G.chips({ ...F, captacoes: ['X'], data: { ...G.DATA_PADRAO, recorte: 'hoje' } }, String, String, 'solicitacao').map((c) => c.rotulo), ['Conclusão: hoje']);
});
