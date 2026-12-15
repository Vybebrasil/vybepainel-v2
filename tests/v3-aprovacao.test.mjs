// A Aprovação de conteúdo (v3/src/regras/aprovacao.ts): os textos e recortes da aba Para aprovar, como no inventário
// v3/inventario/aprovacao-de-conteudo.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../v3/src/regras/aprovacao.ts';
import { filaDecidir } from '../v3/src/regras/portoes.ts';

const HOJE = '2026-12-03'; // quinta-feira
const ap = (o = {}) => ({ id: '1', ref: 'vybe:1', quadro: 'producao', titulo: 'Card - Promoção', formato: 'Card', status: 'Para aprovação', etapa: 'interna', cliente: 'VOA, Zeta', horas: 5, heads: [{ id: '10', nome: 'Vinícius' }], veiculacao: '2026-12-05', prazo: '2026-11-28', ...o });

test('topo, títulos e a espera', () => {
  const fila = filaDecidir([ap(), ap({ id: '2', ref: 'vybe:2', horas: 60 })], []);
  assert.deepEqual([A.linhaDoTopo('2026-12', null), A.linhaDoTopo('2026-12', []), A.linhaDoTopo('2026-12', fila), A.linhaDoTopo('2026-12', fila.filter((x) => x.a.horas === 5)), A.linhaDoCliente('2026-12', 1), A.linhaDoCliente('2026-01', 3)],
    ['dezembro de 2026 · lendo o que espera você', 'dezembro de 2026 · nada esperando você', 'dezembro de 2026 · 2 esperam você · a mais antiga há 3 dias', 'dezembro de 2026 · 1 espera você · a mais antiga há 5 h', 'dezembro de 2026 · 1 peça com o cliente', 'janeiro de 2026 · 3 peças com o cliente']);
  assert.deepEqual([A.esperaHa(1), A.esperaHa(47), A.esperaHa(48), A.esperaHa(100)], ['1 h', '47 h', '2 dias', '4 dias']);
  assert.deepEqual([A.tituloSemFormato(ap()), A.tituloSemFormato(ap({ titulo: 'Card' })), A.tituloSemFormato(ap({ titulo: 'Reels: Treino', formato: 'Reels' })), A.tituloSemFormato(ap({ titulo: 'Promoção', formato: '' })), A.nomeDaPeca(ap()), A.nomeDaPeca(ap({ formato: '' })), A.primeiroCliente(ap()), A.primeiroCliente(ap({ cliente: '' }))],
    ['Promoção', 'Card', 'Treino', 'Promoção', 'Card · Promoção', 'Card - Promoção', 'VOA', '']);
});

test('quando veicula, a linha da fila, o cartão da vez e os detalhes', () => {
  const q = (o) => { const r = A.quando(ap(o), HOJE); return `${r.texto}|${r.curto}|${r.tom}`; };
  assert.deepEqual([q({ veiculacao: null }), q({ veiculacao: null, prazo: null }), q({ veiculacao: '2026-12-01' }), q({ veiculacao: HOJE }), q({ veiculacao: '2026-12-04' }), q({ veiculacao: '2026-12-08' }), q({ veiculacao: '2026-12-20' })],
    ['prazo 28/11|28/11|', 'sem data do cliente|sem data|', 'ia ao ar 01/12|01/12|perigo', 'veicula hoje|hoje|alerta', 'veicula amanhã|amanhã|alerta', 'veicula terça|terça|', 'veicula 20/12|20/12|']);
  assert.deepEqual([A.esperaDaLinha(ap({ horas: undefined }), HOJE), A.esperaDaLinha(ap({ horas: 0 }), HOJE), A.esperaDaLinha(ap({ horas: 5 }), HOJE), A.esperaDaLinha(ap({ horas: 30 }), HOJE)],
    [{ texto: 'veicula sábado', tom: '' }, { texto: 'entrou agora', tom: '' }, { texto: 'há 5 h', tom: '' }, { texto: 'parada há 30 h', tom: 'perigo' }]);
  assert.deepEqual(A.cartaoDaVez(ap(), 0, 4, HOJE), { rotulo: 'Augusto · para aprovar, 1 de 4', titulo: 'Promoção', apoio: 'VOA. Esperando há 5 h, passou do prazo de ouro.' });
  assert.deepEqual([A.cartaoDaVez(ap({ horas: 0, prazo: '2026-12-04' }), 1, 2, HOJE).apoio, A.cartaoDaVez(ap({ horas: 72, prazo: null, cliente: '' }), 1, 2, HOJE).apoio], ['VOA. Entrou agora.', 'Sem cliente. Parada há 3 dias.']);
  assert.deepEqual(A.detalhes(ap({ horas: 30 }), HOJE), [{ rotulo: 'Vai ao ar', valor: 'sáb 5', tom: undefined }, { rotulo: 'Prazo de ouro', valor: '28/11', tom: 'perigo' }, { rotulo: 'Esperando', valor: '30 h', tom: 'alerta' }, { rotulo: 'Status', valor: 'Para aprovação' }]);
  assert.deepEqual(A.detalhes(ap({ veiculacao: null, prazo: null, horas: undefined, status: '' }), HOJE).map((l) => l.valor), ['sem data do cliente', '—', 'Para aprovação']);
});

test('quem fez, as de amanhã e o que está com o cliente', () => {
  const peca = { id: 'vybe:1', nome: 'Card - Promoção', cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: '', status: 'Para aprovação', status_chave: 'para_aprovacao', status_color: '', prazo_iso: '', veiculacao_iso: '', responsavel_ids: ['1', '2'], responsaveis: ['Bia Souza', 'Vinícius Lima'], tem_briefing: true, origem: 'conteudo' };
  const [x] = filaDecidir([ap({ heads: [{ id: '10', nome: 'Vinícius' }, { id: '11', nome: 'Ewerton' }] })], [peca]);
  assert.deepEqual(A.quemFez(x), [{ nome: 'Bia', papel: 'fez a peça' }, { nome: 'Vinícius', papel: 'fez a peça' }, { nome: 'Ewerton', papel: 'head do cliente' }]);
  const [fora] = filaDecidir([ap()], []);
  assert.deepEqual([fora.carregada, A.quemFez(fora)], [false, [{ nome: 'Vinícius', papel: 'head do cliente' }]]);
  const fila = filaDecidir([ap({ veiculacao: '2026-12-04' }), ap({ id: '2', ref: 'vybe:2' }), ap({ id: '3', ref: 'vybe:3', veiculacao: '2026-12-04T03:00:00Z' })], []);
  assert.deepEqual([A.deAmanha(fila, HOJE).map((d) => d.a.id), A.botaoDeAmanha(1), A.botaoDeAmanha(3)], [['1', '3'], 'Aprovar a de amanhã', 'Aprovar as 3 de amanhã']);
  assert.deepEqual([A.esperaDoCliente(ap({ horas: 50 })), A.esperaDoCliente(ap({ horas: 0 })), A.esperaDoCliente(ap({ horas: undefined })), A.avisoDeAbrir(A.MOTIVOS.semPeca)], ['enviado há 2 dias', 'com o cliente', 'com o cliente', 'Abri a peça: ela ainda não carregou no painel.']);
});

import { readFileSync } from 'node:fs';
import { DESTINO_EQUILIBRIO, gerarEquilibrio } from '../v3/gerar-regras.mjs';

test('links: a folha do cliente, o estado de cada link e quem está com o quê', () => {
  const L = (o = {}) => ({ id: 'l1', expira_em: '2026-12-17T15:30:00-03:00', ultimo_acesso_em: null, criado_por: 'Paulo', respostas: 0, ...o });
  assert.deepEqual([A.linhaDaFolha({ id: 1, nome: 'VOA', links: [L({ respostas: 2, criado_por: '' })] }).replace(/até .* ·/, 'até X ·'), A.linhaDaFolha({ id: 1, nome: 'VOA', pendentes: 1 }), A.linhaDaFolha({ id: 1, nome: 'VOA', pendentes: 3 }), A.linhaDaFolha({ id: 1, nome: 'VOA' })],
    ['link gerado por alguém do time · vale até X · 2 respostas', '1 peça esperando o cliente, sem link', '3 peças esperando o cliente, sem link', 'nada esperando o cliente']);
  assert.deepEqual([A.estadoDoLink(), A.estadoDoLink(L()), A.estadoDoLink(L({ ultimo_acesso_em: 'x' })), A.estadoDoLink(L({ ultimo_acesso_em: 'x', respostas: 1 }))],
    [{ texto: 'Sem link ativo', tom: '' }, { texto: 'Link ainda não aberto', tom: 'perigo' }, { texto: 'Aberto, sem resposta', tom: 'ajuste' }, { texto: 'Aberto, 1 resposta', tom: 'ajuste' }]);
  const comO = [ap({ id: 'a', etapa: 'cliente', cliente: 'Zeta, VOA', horas: 50 }), ap({ id: 'b', etapa: 'cliente', cliente: 'Outro', horas: 80 }), ap({ id: 'c', etapa: 'cliente', cliente: 'Voa', horas: undefined })];
  const clientes = [{ id: 1, nome: 'VOA', links: [L()] }, { id: 2, nome: 'Sem Nada' }, { id: 3, nome: 'Pendente', pendentes: 2 }];
  const r = A.clientesDosLinks(clientes, comO);
  assert.deepEqual([r.comAlgo.map((x) => [x.c.nome, x.pecas.map((p) => p.id)]), r.semNada.map((c) => c.nome), r.semLink.map((p) => p.id)], [[['VOA', ['a', 'c']], ['Pendente', []]], ['Sem Nada'], ['b']]);
  assert.deepEqual([A.linksAtivos(clientes), A.linksTexto(1), A.linksTexto(2), A.doCliente(ap({ cliente: 'Zeta,  voa ' }), 'VOA'), A.doCliente(ap({ cliente: 'Voando' }), 'VOA')], [1, '1 link ativo', '2 links ativos', true, false]);
  const cartao = A.cartaoDoCliente(comO, clientes);
  assert.deepEqual([cartao.rotulo, cartao.numero, cartao.titulo, cartao.botao, cartao.cliente], ['Augusto · sem link', '3 dias', 'e Outro ainda não respondeu', '', null]);
  const doVoa = A.cartaoDoCliente(comO.slice(0, 1), clientes);
  assert.deepEqual([doVoa.rotulo, doVoa.botao, doVoa.cliente.nome, A.cartaoDoCliente([comO[2]], clientes)], ['Augusto · link sem abrir', 'Gerar outro link', 'VOA', null]);
  assert.deepEqual([A.mesSeguinte('2026-12'), A.mesSeguinte('2026-03'), A.mesAnterior('2026-01'), A.nomeDoMes('2026-03'), A.dicaDeEsteMes('2026-11')], ['2027-01', '2026-04', '2025-12', 'março', 'Novembro de 2026: voltar para este mês']);
});

test('equilíbrio: o gerado está em dia, as contas do mês, o calendário e a prévia', () => {
  assert.equal(readFileSync(DESTINO_EQUILIBRIO, 'utf8').split(String.fromCharCode(13)).join(''), gerarEquilibrio(), 'vybe-conteudo-equilibrio.js mudou: rode node v3/gerar-regras.mjs');
  let n = 0;
  const peca = (o = {}) => ({ id: `p${++n}`, nome: `Peça ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: '', status: 'A Fazer', status_chave: '', status_color: '', prazo_iso: '', veiculacao_iso: '2026-12-10', responsavel_ids: [], responsaveis: [], tem_briefing: true, origem: 'conteudo', ...o });
  const pecas = [peca(), peca(), peca(), peca({ status: 'Agendado' }), peca({ clientes: ['Zeta'], cliente: 'Zeta' }), peca({ veiculacao_iso: '2026-11-20', status: 'Agendado' }), peca({ origem: 'solicitacao' }), peca({ clientes: ['Inativo'], cliente: 'Inativo' }), peca({ veiculacao_iso: '', prazo_iso: '2026-12-01', status: 'Alteração' })];
  const modulo = { objetivos: { p1: 'atracao', p2: 'atracao', p3: 'educacao', p6: 'conversao' }, respostas: { p4: { acao: 'aprovar', nome: 'Ana' }, p6: { acao: 'aprovar', nome: 'Ana' }, p9: { acao: 'ajuste', nome: 'Ana' } } };
  const d = A.dadosDoMes(pecas, modulo, ['VOA', 'Zeta'], '2026-12');
  assert.deepEqual([d.atual.geral.total, d.atual.geral.atracao, d.atual.geral.educacao, d.atual.geral.conversao, d.atual.geral.sem, d.anterior.geral.total, d.aprovadasAgora, d.aprovadasAntes, d.temPecas], [6, 2, 1, 0, 3, 1, 1, 1, true]);
  assert.deepEqual(d.atual.clientes.map((c) => [c.cliente, c.total, c.falta, A.resumoCurto(c).texto]), [['VOA', 5, ['conversao'], 'falta conversão'], ['Zeta', 1, [], 'sem objetivo marcado']]);
  assert.deepEqual([A.pct(d.atual.geral, 'atracao'), A.pct(d.atual.geral, 'conversao'), A.tituloDoMix(d, '2026-12'), A.faltaNoMes(d), A.diferenca(3, 1), A.diferenca(1, 3), A.diferenca(2, 2), A.contraOMes(3, 1, '2026-11'), A.contraOMes(1, 1, '2026-11')],
    [67, 0, '· 6 peças em dezembro', 'Falta conversão em 1 cliente neste mês.', '+2', '−2', '0', '2 a mais que em novembro', 'igual a novembro']);
  const mix = A.cartaoDoMix(d);
  assert.deepEqual([mix.numero, mix.titulo, mix.apoio, mix.botao, A.cartaoDoMix(A.dadosDoMes([], {}, null, '2026-12'))], [1, 'cliente sem mistura no mês', '3 peças estão sem objetivo marcado. Falta ao menos um objetivo em cada um deles.', 'Ver VOA', null]);
  const cal = A.calendarioDoCliente(pecas, modulo, 'voa', '2026-12', '2026-12-10');
  assert.deepEqual([cal.vazios, cal.dias.length, cal.total, cal.dias[9].hoje, cal.dias[9].pontos.map((p) => [p.objetivo, p.etapa]), cal.dias[0].pontos.map((p) => p.dica)],
    [1, 31, 5, true, [['atracao', ''], ['atracao', ''], ['educacao', ''], [null, 'aprovado_cliente']], ['Peça 9 · sem objetivo · Alteração do cliente']]);
  assert.deepEqual(A.fichaDaPrevia(pecas[3], modulo), [{ rotulo: 'Data', valor: '10/12' }, { rotulo: 'Status', valor: 'Agendado' }, { rotulo: 'Aprovação', valor: 'Aprovado pelo cliente' }, { rotulo: 'Cliente', valor: 'Aprovou · Ana' }]);
  assert.deepEqual([A.fichaDaPrevia(pecas[0], modulo).map((l) => l.valor), A.avisoDoObjetivo('educacao'), A.avisoDoObjetivo('')], [['10/12', 'A Fazer', 'Em produção'], 'Objetivo: Educação', 'Objetivo retirado']);
});
