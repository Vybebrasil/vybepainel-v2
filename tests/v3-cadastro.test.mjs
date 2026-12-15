// O cadastro completo (v3/src/regras/cadastro.ts), regra a regra do inventário v3/inventario/cadastro.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as C from '../v3/src/regras/cadastro.ts';
import { PESSOAS as P, EQUIPES } from '../v3/src/regras/equipes.ts';

const doServidor = createRequire(import.meta.url)('../shared/prazo-interno.js');
const HOJE = '2026-12-03'; // quinta-feira
const CLIENTES = ['Academia Lions', 'Hellen', 'VOA'];
const formatos = (q) => C.QUADROS[q].formatos, grupos = (q) => C.QUADROS[q].grupos;
const novo = (ini = {}) => C.estadoInicial(ini, HOJE, CLIENTES, formatos, grupos);
const pronto = (o = {}) => ({ ...novo({ board: 'producao', client: 'VOA', format: 'Card', titulo: 'Promoção', brief: 'Texto', veic: '2026-12-20' }), ...o });
const nomeDe = (id) => ({ [P.DEIVID]: 'Deivid Alves', [P.BEATRIZ]: 'Beatriz Souza', [P.JADY]: 'Jady Lima', [P.RERISTON]: 'Reriston Dias' })[id] || '';

test('prazo de ouro: igual ao do servidor em todo dia de dois meses', () => {
  for (let i = -3; i < 70; i++) { const v = doServidor.somarDias(HOJE, i); assert.equal(C.prazoInterno(v, HOJE), doServidor.prazoInterno(v, HOJE), v); }
  assert.deepEqual([C.prazoInterno('2026-12-20', HOJE), C.prazoInterno('2026-12-08', HOJE), C.prazoInterno('2026-12-04', HOJE), C.prazoInterno('', HOJE), C.prazoInterno('20/12', HOJE)], ['2026-12-11', '2026-12-03', '2026-12-02', '', '']);
});

test('regra de entrada: as seis linhas de Produção, o Impresso e a triagem de Demandas', () => {
  const d = (f, b, m, q = 'producao') => { const x = C.destino(q, f, b, m); return [x.grupo, x.status, x.equipe.length, x.captacao, x.aguardando || '']; };
  assert.deepEqual(d('Impresso', true, true), ['group_mm187437', 'Nova Demanda', 0, false, 'Nestor']);
  assert.deepEqual(d('Card', false, false), ['group_title', 'A Fazer', 0, false, '']);
  assert.deepEqual(d('Fotografia', true, true), ['novo_grupo__1', 'Pode Fazer', 3, false, '']);
  assert.deepEqual(C.destino('producao', 'Reels', true, true).equipe, [...EQUIPES.audiovisual]);
  assert.deepEqual(d('Vídeo', true, false), ['novo_grupo57911__1', 'A Fazer', 0, true, '']);
  assert.deepEqual(d('Motion', true, false), ['novo_grupo__1', 'Falta D.A', 3, false, '']);
  assert.deepEqual(d('Card', true, false), ['novo_grupo__1', 'Pode Fazer', 3, false, '']);
  assert.deepEqual(d('Vídeo', true, true, 'demandas'), ['group_mm187437', 'Nova Demanda', 0, false, '']);
  assert.deepEqual(d('Impresso', false, false, 'demandas'), ['group_mm187437', 'Nova Demanda', 0, false, 'Nestor']);
});

test('abrir: o que cada tela manda e em que etapa a janela abre', () => {
  const e = novo({ board: 'demandas', client: 'academia  LIONS', grupo_id: 'novo_grupo_mkmkjdqd', format: 'Texto', veic: '2026-12-20', titulo: 'T', brief: 'B', objetivo: 'educacao' });
  assert.deepEqual([e.quadro, e.clientes, e.grupo, e.formato, e.itens[0].prazo, e.objetivo], ['demandas', ['Academia Lions'], 'novo_grupo_mkmkjdqd', 'Texto', '2026-12-11', 'educacao']);
  const ruim = novo({ board: 'outro', client: 'Ninguém', grupo_id: 'x', format: 'Texto', objetivo: 'venda', veic: '20/12', prazo: '2026-12-01' });
  assert.deepEqual([ruim.quadro, ruim.clientes, ruim.grupo, ruim.formato, ruim.objetivo, ruim.itens[0].veic, ruim.itens[0].prazo], ['producao', [], '', '', '', '', '']);
  const lote = novo({ board: 'producao', client: 'VOA', format: 'Card', itens: Array.from({ length: 25 }, (_, i) => ({ veic: '2026-12-20', prazo: '2026-12-13', titulo: `T${i}`, brief: i ? 'b' : '' })) });
  assert.deepEqual([lote.itens.length, lote.itens[0].prazo], [20, '2026-12-13']);
  const abre = (ini) => C.etapaDeAbertura(novo(ini), ini, HOJE);
  assert.deepEqual([abre({}), abre({ format: 'Card' }), abre({ board: 'producao' }), abre({ board: 'producao', client: 'VOA', format: 'Card', veic: '2026-12-20' }), abre({ board: 'producao', client: 'VOA', format: 'Card', titulo: 'T', brief: 'B' }),
    abre({ board: 'producao', client: 'VOA', format: 'Card', titulo: 'T', brief: 'B', veic: '2026-12-20' })],
  [{ etapa: 0, item: 0 }, { etapa: 0, item: 0 }, { etapa: 0, item: 0 }, { etapa: 1, item: 0 }, { etapa: 2, item: 0 }, { etapa: 3, item: 0 }]);
  assert.deepEqual(C.etapaDeAbertura(lote, { board: 'producao', itens: [{}] }, HOJE), { etapa: 1, item: 0 });
  const trocado = C.trocarQuadro({ ...pronto(), grupo: 'g', status: 's', captacao: '', prioridade: 'Alta' }, 'demandas');
  assert.deepEqual([trocado.formato, trocado.grupo, trocado.status, trocado.captacao, trocado.prioridade, trocado.clientes, trocado.itens[0].titulo], ['', '', '', null, '', ['VOA'], 'Promoção']);
});

test('faltas de cada etapa, datas e a conferência geral', () => {
  const vazio = novo();
  assert.deepEqual(C.faltasDaEtapa(vazio, 0, HOJE).map((f) => f.texto), ['Escolha o formato.', 'Escolha o cliente.']);
  assert.deepEqual(C.faltasDaEtapa(vazio, 1, HOJE).map((f) => f.texto), ['Escreva o título.', 'Falta o briefing.']);
  assert.deepEqual(C.faltasDaEtapa(vazio, 2, HOJE).map((f) => f.texto), ['Escolha a data.']);
  const it = (o) => ({ ...C.itemVazio(), titulo: 'T', brief: 'B', veic: '2026-12-20', prazo: '2026-12-11', ...o });
  assert.deepEqual([C.conferirDatas(it({ veic: '2026-12-02' }), HOJE), C.conferirDatas(it({ veic: HOJE, prazo: HOJE }), HOJE), C.conferirDatas(it({ prazo: '2026-12-21' }), HOJE)],
    ['A data do cliente não pode ficar antes de hoje.', '', 'O prazo interno precisa ser até a data do cliente.']);
  assert.equal(C.primeiraFalta(pronto(), HOJE), null);
  const lote = pronto({ itens: [it({}), it({ brief: ' ' }), it({ prazo: '2026-12-25' })] });
  assert.deepEqual([C.primeiraFalta(lote, HOJE).etapa, C.primeiraFalta(lote, HOJE).item], [1, 1]);
  const soData = pronto({ itens: [it({}), it({ prazo: '2026-12-25' })] });
  assert.deepEqual([C.primeiraFalta(soData, HOJE).etapa, C.primeiraFalta(soData, HOJE).item, C.primeiraFalta(soData, HOJE).faltas[0].campo], [2, 1, 'datas']);
  assert.notEqual(C.assinatura(pronto()), C.assinatura(pronto({ material: 'x' })));
  assert.deepEqual(C.diasSugeridos(HOJE).map((d) => `${d.dia} ${d.n}`), ['sex 4', 'sáb 5', 'seg 7', 'ter 8']);
  assert.deepEqual([C.dataCurta('2026-12-07'), C.dataCurta(''), C.comData(C.itemVazio(), '2026-12-20', HOJE).prazo, C.comData(it({}), '', HOJE).prazo], ['seg, 07/12', '—', '2026-12-11', '']);
});

test('equipe: a da regra já nasce dentro; tirar, somar e aceitar', () => {
  const d = C.destino('producao', 'Card', true, false); let e = pronto({ briefingPronto: true });
  assert.deepEqual([C.equipeFinal(e, d), C.regraAceita(e, d), C.quemFaz(e, d, nomeDe)], [[...EQUIPES.design], true, 'Deivid, Beatriz e Jady']);
  e = C.alternarPessoa(e, d, P.JADY); e = C.alternarPessoa(e, d, P.RERISTON);
  assert.deepEqual([C.equipeFinal(e, d), e.tirados, e.somados], [[P.DEIVID, P.BEATRIZ, P.RERISTON], [P.JADY], [P.RERISTON]]);
  e = C.alternarPessoa(e, d, P.JADY); e = C.alternarPessoa(e, d, P.RERISTON);
  assert.deepEqual([C.equipeFinal(e, d), e.tirados, e.somados], [[...EQUIPES.design], [], []]);
  e = C.aceitarRegra(e, d, false);
  assert.deepEqual([C.equipeFinal(e, d), C.regraAceita(e, d), C.quemFaz(e, d, nomeDe)], [[], false, 'sem dono, vai para a triagem']);
  assert.equal(C.regraAceita(C.aceitarRegra(e, d, true), d), true);
  assert.equal(C.quemFaz(pronto(), C.destino('producao', 'Impresso', false, false), nomeDe), 'aguardando o Nestor');
});

test('o que vai de fato: corpo da criação e o checklist', () => {
  const G = C.QUADROS.producao.grupos, S = C.QUADROS.producao.status;
  const e = pronto({ formato: 'Reels', briefingPronto: true, objetivo: 'atracao' }), d = C.destino('producao', 'Reels', true, false);
  assert.deepEqual(C.corpoDeCriar(e, e.itens[0], d, G, S), { acao: 'criar', board: 7829537690, titulo: 'Reels - Promoção', cliente: 'VOA', clientes: ['VOA'], formato: 'Reels', prazo: '2026-12-11', veiculacao: '2026-12-20', status: 'a_fazer',
    grupo_id: 'novo_grupo57911__1', briefing: 'Texto', tipo_conteudo: 3, captacao: 'Agendar Captação', prioridade: null, material_bruto: null, objetivo: 'atracao', responsaveis: [] });
  const aMao = { ...e, grupo: 'novo_grupo22352__1', status: 'Agendado', captacao: '', materialPronto: true, material: ' https://drive/x ', somados: [P.JADY] };
  const c2 = C.corpoDeCriar(aMao, e.itens[0], C.destino('producao', 'Reels', true, true), G, S);
  assert.deepEqual([c2.grupo_id, c2.status, c2.captacao, c2.material_bruto, c2.responsaveis], ['novo_grupo22352__1', 'agendado', null, 'https://drive/x', [P.RERISTON, P.JADY]]);
  const dem = { ...novo({ board: 'demandas', client: 'Hellen', format: 'Texto', titulo: 'Ofício', brief: 'a < b & "c"', veic: '2026-12-20' }), prioridade: 'Alta', objetivo: 'atracao' }, dd = C.destino('demandas', 'Texto', false, false);
  const c3 = C.corpoDeCriar(dem, dem.itens[0], dd, C.QUADROS.demandas.grupos, C.QUADROS.demandas.status);
  assert.deepEqual([c3.board, c3.status, c3.grupo_id, c3.tipo_conteudo, c3.captacao, c3.prioridade, c3.objetivo], [8385559107, 'nova_demanda', 'group_mm187437', null, null, 'Alta', null]);
  const lista = C.checklist(dem, dem.itens[0], dd);
  assert.match(lista, /<strong>Briefing:<\/strong> a &lt; b &amp; &quot;c&quot;<\/p>/); assert.match(lista, /Hellen antes de publicar/); assert.doesNotMatch(lista, /captação externa/);
  assert.match(C.checklist(e, e.itens[0], d), /📸 Agendar e confirmar captação externa/);
  assert.equal(C.statusFinal({ ...e, status: '' }, { ...d, status: 'Não existe' }, ['Outro', 'A Fazer']), 'A Fazer');
  assert.deepEqual([C.chaveDe('Ag. Aprovação Cliente'), C.chaveDe('Falta D.A'), C.formatosDe('producao', [{ chave: 'x', rotulo: 'Meme', coluna_id: 'lista_suspensa0__1' }, { chave: 'y', rotulo: 'Fora', coluna_id: 'lista_suspensa0__1', ativa: false }, { chave: 'z', rotulo: 'Outra', coluna_id: 'k' }]), C.formatosDe('demandas', []).length,
    C.gruposDe('demandas', [{ board_id: '8385559107', grupo_id: 'g1', titulo: 'Triagem' }, { board_id: 7829537690, grupo_id: 'g2', titulo: 'Redação' }]), C.gruposDe('producao', []).length],
  ['ag_aprovacao_cliente', 'falta_d_a', ['Meme'], 12, [{ id: 'g1', nome: 'Triagem' }], 5]);
});

test('lote: mais um, tirar, escala, colar títulos, sete em sete e o próximo que falta', () => {
  let e = C.maisUm(pronto(), HOJE);
  assert.deepEqual([e.itens.length, e.aberto, e.itens[1].veic, e.itens[1].prazo], [2, 1, '2026-12-27', '2026-12-18']);
  assert.deepEqual([C.maisUm(novo(), HOJE).itens[1].veic, C.tirarItem(pronto(), 0).itens.length], ['', 1]);
  e = C.maisUm(e, HOJE); // três itens, aberto no terceiro
  assert.deepEqual([C.tirarItem(e, 0).aberto, C.tirarItem(e, 2).aberto, C.tirarItem({ ...e, aberto: 0 }, 1).aberto, C.tirarItem(e, 1).itens.length], [1, 1, 0, 2]);
  assert.deepEqual([C.datasEmEscala('', 3, 2, HOJE).erro, C.datasEmEscala('2026-12-10', 0, 2, HOJE).erro, C.datasEmEscala('2026-12-10', 61, 2, HOJE).erro, C.datasEmEscala('2026-12-10', 3, 0, HOJE).erro],
    ['Informe a primeira data.', 'Informe quantos criar.', 'No máximo 60 por vez.', 'O intervalo precisa ser de 1 a 365 dias.']);
  const esc = C.datasEmEscala('2026-12-10', 3, 3, HOJE);
  assert.deepEqual([esc.itens.map((i) => i.veic), esc.itens.map((i) => i.prazo), C.previaDaEscala(esc.itens, 'demandas')], [['2026-12-10', '2026-12-13', '2026-12-16'], ['2026-12-03', '2026-12-04', '2026-12-09'], '3 demandas · qui, 10/12 até qua, 16/12']);
  assert.deepEqual([C.perguntaDaEscala(novo(), 5), C.perguntaDaEscala(pronto(), 5).texto, C.perguntaDaEscala(pronto(), 1).titulo], [null, '1 cartão já tem título ou briefing e será trocado.', 'Trocar os cartões por 1 novo?']);
  assert.deepEqual(C.titulosColados('1. Um\n2) Dois\n\n- Três\n• Quatro\n* Cinco\n 3- Seis\nSete'), ['Um', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete']);
  const colado = C.colarTitulos(e, 'A\nB\nC\nD');
  assert.deepEqual([colado.estado.itens.map((i) => i.titulo), colado.aviso, C.colarTitulos(e, 'A').aviso], [['A', 'B', 'C'], '3 títulos preenchidos · 1 ficaram de fora (há só 3 cartões)', '✓ 1 título preenchido']);
  assert.deepEqual([C.deSeteEmSete(e, HOJE).itens.map((i) => i.veic), C.deSeteEmSete(novo(), HOJE)], [['2026-12-20', '2026-12-27', '2027-01-03'], null]);
  assert.deepEqual([C.proximoQueFalta(e), C.proximoQueFalta(pronto()), C.faltamTexto(e), C.itemPronto(e.itens[0])], [0 === e.aberto ? 1 : 1, -1, '2 sem título · 2 sem briefing', true]);
});

test('carga do dia, clientes da lista e os textos da janela', () => {
  const peca = (o) => ({ id: 'x', nome: 'Card', cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: '', status: 'A Fazer', status_chave: '', status_color: '', prazo_iso: '', veiculacao_iso: '2026-12-20', responsavel_ids: [P.DEIVID], responsaveis: [], tem_briefing: true, origem: 'conteudo', ...o });
  const pessoas = [P.DEIVID, P.BEATRIZ, P.JADY, P.RERISTON].map((id) => ({ id, nome: nomeDe(id) }));
  const e = pronto({ briefingPronto: true }), d = C.destino('producao', 'Card', true, false);
  const pecas = [peca({}), peca({}), peca({ status: 'Finalizado' }), peca({ veiculacao_iso: '2026-12-21' }), peca({ responsavel_ids: [P.RERISTON], formato: 'Reels' }), ...Array.from({ length: 5 }, () => peca({ responsavel_ids: [P.BEATRIZ] }))];
  assert.deepEqual(C.cargaDoDia(e, d, pecas, pessoas, '2026-12-20').map((p) => `${p.nome} ${p.n}/${p.limite}${p.passou ? '!' : ''}`), ['Beatriz 6/6', 'Deivid 3/6', 'Jady 1/6', 'Reriston 1/6']);
  assert.deepEqual(C.cargaDoDia({ ...e, formato: 'Reels' }, C.destino('producao', 'Reels', true, true), pecas, pessoas, '2026-12-20').map((p) => `${p.nome} ${p.n}/${p.limite}`), ['Reriston 2/4']);
  assert.deepEqual([C.cargaDoDia(e, d, pecas, pessoas, ''), C.reguaDe('Vídeo').texto, C.reguaDe('Card').texto], [[], 'limite de 4 vídeos por pessoa', 'limite de 6 peças por pessoa']);
  const todos = ['Alpha', 'Bravo', 'Café', 'Delta', 'Eco', 'Fox', 'Golf', 'Hotel'];
  assert.deepEqual([C.clientesDaLista(todos, ['Hotel'], '', false).aVista, C.clientesDaLista(todos, [], '', false).mais, C.clientesDaLista(todos, [], 'cafe', false).aVista, C.clientesDaLista(todos, [], 'zz', false).nenhum, C.clientesDaLista(todos, [], '', true).mais],
    [['Hotel', 'Alpha', 'Bravo', 'Café', 'Delta', 'Eco'], 2, ['Café'], true, 0]);
  const lote = C.maisUm(e, HOJE), G = C.QUADROS.producao.grupos, S = C.QUADROS.producao.status;
  assert.deepEqual([C.trilha(0), C.trilha(3), C.botaoPrincipal(e, 1), C.botaoPrincipal(e, 3), C.botaoPrincipal(lote, 3), C.botaoPrincipal({ ...lote, quadro: 'demandas' }, 3)],
    ['1 de 4 · Cliente e formato', '4 de 4 · Confere', 'Continuar', 'Cadastrar', 'Cadastrar 2 conteúdos', 'Cadastrar 2 demandas']);
  assert.deepEqual(C.comoChega(lote, d, G, S, nomeDe), { titulo: 'Card - Promoção  +1', clientes: 'VOA', status: 'Pode Fazer', captacao: '', linha: 'grupo Design & Edição · Deivid, Beatriz e Jady · no ar dom 20/12', sub: 'Produção de conteúdo' });
  assert.deepEqual([C.andamento.criando(1, 1), C.andamento.criando(2, 5), C.andamento.arquivo(1, 3), C.avisoDeSucesso('producao', 1), C.avisoDeSucesso('demandas', 3), C.avisoDeFalha(0, 1, 'x'), C.avisoDeFalha(2, 5, 'x'), C.avisoDeFalha(4, 5, 'x')],
    ['Criando...', 'Criando 2 de 5...', 'Enviando referência 1 de 3...', '✓ Conteúdo criado', '✓ 3 demandas criadas', 'Não foi criado: x', '2 de 5 criados. Ficaram na lista os 3 que falharam: x', '4 de 5 criados. Ficou na lista o que falhou: x']);
  assert.deepEqual([C.tamanho(340 * 1024), C.tamanho(1.2 * 1048576), C.sigla('Academia Lions'), C.sigla('VOA'), C.avisoDeReferencias('demandas', ['a.png']), C.avisoDeReferencias('producao', ['a', 'b'])], ['340 KB', '1.2 MB', 'AL', 'VO', 'a.png vai junto com a demanda.', '2 referências vão junto com o conteúdo.']);
});
