// Creators (v3/src/regras/creators.ts; creatorsM em vybe-mundo-comercial.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../v3/src/regras/creators.ts';

const HOJE = '2026-12-10';
const c = (o = {}) => ({ id: '1', nome: 'Ana Lima', arroba: 'analima', seguidores: 12400, engajamento: 4.2, nicho: 'Gastronomia', cidade: 'Irecê', contato: '74 9', campanhas: [], em_campanha: false, ...o });
const ativa = { id: 'k1', cliente_nome: 'Brussolo', inicio: '2026-12-01', fim: '2026-12-15', status: 'ativa', em_campanha: true }, planejada = { id: 'k2', cliente_nome: 'VOA', inicio: '2026-12-14', fim: null, status: 'planejada', em_campanha: false }, velha = { id: 'k3', cliente_nome: 'Alpha', inicio: '2026-10-01', fim: '2026-10-20', status: 'encerrada', em_campanha: false };
const L = [c({ campanhas: [ativa, velha], em_campanha: true }), c({ id: '2', nome: 'Beto Sá', arroba: '', seguidores: 1250000, engajamento: null, nicho: '', cidade: 'Lapão', contato: '', campanhas: [planejada] }), c({ id: '3', nome: 'Cida Rocha', arroba: 'cida', seguidores: 800, engajamento: 9, nicho: 'Fitness', cidade: 'irece', contato: ' ' }), c({ id: '4', nome: 'Duda', arroba: 'duda', seguidores: 0, engajamento: 1, nicho: 'fitness', cidade: 'Central' })];
const D = { creators: L, opcoes: { nichos: ['Fitness', 'Gastronomia'], cidades: ['Central', 'Irecê', 'Lapão'] }, campanhas_disponivel: true, pode: { editar_comercial: true } };

test('números curtos, recortes, busca e ordem', () => {
  assert.deepEqual([K.curto(12400), K.curto(1250000), K.curto(800), K.curto(null), K.pc(4.2), K.dm('2026-12-05'), K.iniciais('ana lima souza'), L.map(K.deIrece), L.map(K.semContato), L.map(K.semNicho)], ['12,4 mil', '1,3 mi', '800', '0', '4,2%', '05/12', 'AL', [true, false, true, false], [false, true, true, false], [false, true, false, false]]);
  const ids = (f) => K.listar(L, { ...K.FILTRO_INICIAL, ...f }).map((x) => x.id).join('');
  assert.deepEqual([ids({}), ids({ porEngajamento: true }), ids({ chave: 'irece' }), ids({ chave: 'regiao' }), ids({ chave: 'campanha' }), ids({ chave: 'sem' }), ids({ chave: 'com' }), ids({ chave: 'semnicho' }), ids({ chave: 'c:Lapão' }), ids({ nicho: 'FITNESS' }), ids({ busca: '@ANALIMA' }), ids({ busca: 'beto' }), ids({ chave: 'irece', nicho: 'Fitness', busca: 'x' }), K.nomeDoRecorte(''), K.nomeDoRecorte('c:Lapão'), K.nomeDoRecorte('semnicho')],
    ['2134', '3142', '13', '24', '1', '23', '14', '2', '2', '34', '1', '2', '', 'Todos', 'Lapão', 'Sem nicho']);
});

test('os números, "Pede ação", o cartão do mais grave, por status e por nicho', () => {
  const Q = K.montar(D, HOJE);
  assert.deepEqual([Q.nichos, Q.cidades, Q.nCamp, Q.alcance, Q.engMedio, Q.acabando.map((x) => x.k.id), Q.comecando.map((x) => x.k.id), Q.clientesEmCampanha, Q.porNicho, K.subtitulo(Q), K.totalDeCreators(Q), K.totalDeNichos(Q)],
    [['Fitness', 'Gastronomia'], ['Central', 'Lapão'], 1, 1263200, 4.7, ['k1'], ['k2'], ['Brussolo', 'VOA'], [{ nicho: 'Fitness', n: 2 }, { nicho: 'Gastronomia', n: 1 }], 'influenciadores de Irecê e região · 4 cadastrados · 2 nichos', '4 creators', '2 nichos']);
  assert.deepEqual(K.numeros(Q).map((x) => [x.rotulo, x.valor, x.sub, x.tom, x.filtro]), [['Creators', '4', '2 nichos · 2 em Irecê', '', ''], ['Sem contato', '2', 'não dá para chamar', 'perigo', 'sem'], ['Em campanha', '1', '2 clientes', '', 'campanha'], ['Alcance', '1,3 mi', 'seguidores · 4,7% de engajamento', '', null]]);
  assert.deepEqual(K.pedeAcao(Q).map((p) => [p.n, p.titulo, p.sub, p.botao, p.abre || p.edita || p.filtro]), [[2, 'Creators sem contato', 'Beto Sá e Cida Rocha · não dá para chamar na campanha', 'Completar', '2'], [1, 'Campanha acaba em até 7 dias', 'Ana Lima (Brussolo)', 'Ver', '1'], [1, 'Campanha começa em até 7 dias', 'Beto Sá (VOA)', 'Ver', '2'], [1, 'Creator sem nicho', 'Beto Sá · não aparece no filtro de nicho', 'Completar', '2']]);
  const semEditar = K.montar({ ...D, pode: {} }, HOJE), semCamp = K.montar({ ...D, campanhas_disponivel: false }, HOJE), a = K.laranja(Q), b = K.laranja(semEditar), soUm = K.laranja(K.montar({ ...D, creators: [L[1]] }, HOJE)), acaba = K.laranja(K.montar({ ...D, creators: [L[0]] }, HOJE)), emDia = K.laranja(K.montar({ ...D, creators: [L[3]] }, HOJE)), vazio = K.laranja(K.montar({ creators: [] }, HOJE));
  assert.deepEqual([K.pedeAcao(semEditar).map((p) => [p.botao, p.filtro || p.abre]), K.numeros(semCamp)[2].valor, K.numeros(semCamp)[2].filtro, K.porStatus(semCamp).length, K.porStatus(Q).map((s) => [s.rotulo, s.n]),
    [a.numero, a.frase, a.apoio, a.botoes.map((x) => x.texto)], b.botoes.map((x) => x.texto), soUm.botoes.map((x) => x.texto), [acaba.frase, acaba.apoio], [emDia.frase, emDia.apoio], [vazio.frase, vazio.botoes]],
    [[['Ver', 'sem'], ['Ver', '1'], ['Ver', '2'], ['Ver', 'semnicho']], '—', null, 3, [['Em campanha', 1], ['Com contato', 2], ['Sem contato', 2], ['Sem nicho', 1]],
      ['2', 'creators sem contato', 'Beto Sá e Cida Rocha. Sem contato não dá para chamar na campanha.', ['Completar', 'Ver os 2']], ['Ver os 2'], ['Completar'], ['campanha acaba em até 7 dias', 'Ana Lima (Brussolo).'], ['Todos com contato', 'Dá para chamar qualquer um para a campanha.'], ['Nenhum creator cadastrado', []]]);
});

test('a linha, as campanhas, as fichas, as recusas e os corpos', () => {
  const a = K.linha(L[0]), b = K.linha(L[1]), d = K.linha(L[3]);
  assert.deepEqual([a.apoio, a.sinal, a.numero, a.rotuloDoNumero, a.detalhes, a.campanhas.map((k) => [K.estadoDaCampanha(k), K.linhaDaCampanha(k)]), b.apoio, b.sinal, b.numero, b.rotuloDoNumero, b.detalhes[0], K.estadoDaCampanha(planejada), K.linhaDaCampanha(planejada), d.numero],
    ['@analima · Gastronomia · Irecê', { texto: 'em campanha · Brussolo', tom: 'pronto' }, '12,4 mil', '4,2% eng.', [['Contato', '74 9'], ['Seguidores', '12,4 mil'], ['Engajamento', '4,2%']], [['em campanha', 'Brussolo · 01/12 a 15/12'], ['encerrada', 'Alpha · 01/10 a 20/10']],
      'sem @ · Lapão', { texto: 'sem contato', tom: 'alerta' }, '1,3 mi', 'seguidores', ['Contato', 'não informado'], 'planejada', 'VOA · 14/12', '—']);
  const x = K.fichaDe(L[0]), nova = K.fichaDe(null);
  assert.deepEqual([x.arroba, x.seguidores, nova.cidade, K.fichaDe(L[1]).cidade, K.recusaDaFicha(nova), K.recusaDaFicha({ ...x, seguidores: '1,5' }), K.recusaDaFicha({ ...x, engajamento: '120' }), K.recusaDaFicha({ ...x, engajamento: '4,2%' }), K.corpoDaFicha({ ...x, nome: ' Ana ' }, '1'), 'id' in K.corpoDaFicha(nova), K.corpoDaFicha({ ...nova, nome: 'N' }).seguidores],
    ['@analima', '12400', 'Irecê', 'Lapão', 'Dê um nome ao creator.', 'Seguidores: um número inteiro.', 'Engajamento: de 0 a 100 %.', '', { acao: 'creator_salvar', id: '1', nome: 'Ana', arroba: '@analima', seguidores: 12400, engajamento: 4.2, nicho: 'Gastronomia', cidade: 'Irecê', contato: '74 9', observacoes: '' }, false, '']);
  const k = K.campanhaInicial(HOJE);
  assert.deepEqual([K.corpoDoContato(L[1], ' 74 8 '), k, K.recusaDaCampanha(k), K.recusaDaCampanha({ ...k, cliente_nome: 'VOA', fim: '2026-12-01' }), K.recusaDaCampanha({ ...k, cliente_nome: 'VOA' }), K.corpoDaCampanha('2', { ...k, cliente_nome: ' VOA ' }), K.corpoDeEncerrar('k1'), K.corpoDeArquivar('3'), K.perguntaDeArquivar(L[0]).texto, K.perguntaDeArquivar(L[3])],
    [{ acao: 'creator_salvar', id: '2', nome: 'Beto Sá', arroba: '', seguidores: 1250000, engajamento: '', nicho: '', cidade: 'Lapão', contato: '74 8', observacoes: '' }, { cliente_nome: '', inicio: HOJE, fim: '', status: 'ativa', observacao: '' }, 'Diga de qual cliente é a campanha.', 'O fim precisa ser depois do início.', '',
      { acao: 'creator_campanha_salvar', creator_id: '2', cliente_nome: 'VOA', inicio: HOJE, fim: '', status: 'ativa', observacao: '' }, { acao: 'creator_campanha_status', id: 'k1', status: 'encerrada' }, { acao: 'creator_arquivar', id: '3' }, 'Ele está em campanha agora. Arquivado, sai da lista.', { titulo: 'Arquivar Duda?', texto: 'Sai da lista de creators.' }]);
});
