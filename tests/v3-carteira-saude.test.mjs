// Saúde da carteira no v3 (v3/src/regras/carteiraSaude.ts) sobre a conta oficial (vybe-carteira-saude.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../v3/src/regras/carteiraSaude.ts';
import { contaDaSaude } from '../v3/src/regras/saude.ts';

const HOJE = '2026-12-10';
let n = 0;
const peca = (cliente, o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente, clientes: [cliente], formato: 'Card', grupo: '', status: 'Pode Fazer', status_chave: '', status_color: '', prazo_iso: '', veiculacao_iso: '2026-12-11', responsavel_ids: [], responsaveis: [], tem_briefing: true, origem: 'conteudo', ...o });
const CAD = [{ id: 1, nome: 'Alfa', ativo: true, status: 'Ativo', heads: 'Bia Souza, Caio Lima', responsavel: 'Vinícius', nps: 3 }, { id: 2, nome: 'Beta', ativo: true, status: 'Ativo', heads: 'Bia Souza' }, { id: 3, nome: 'Gama', ativo: true, status: 'Ativo', heads: '' }];
const PECAS = [...Array.from({ length: 6 }, () => peca('Alfa', { veiculacao_iso: '2026-12-01' })), peca('Alfa'), peca('Alfa'), peca('Alfa'), peca('Beta', { veiculacao_iso: '2026-12-02' }), peca('Beta'), peca('Beta'), peca('Beta'), peca('Gama'), peca('Gama'), peca('Gama')];
const conta = contaDaSaude(PECAS, CAD, null, HOJE);

test('saúde: a conta, os números e os filtros (as fichas seguem o head)', () => {
  assert.ok(conta, 'a conta oficial calculou'); assert.deepEqual(conta.clientes.map((c) => c.nome), ['Alfa', 'Beta', 'Gama']);
  const [alfa, beta, gama] = conta.clientes;
  assert.ok(alfa.score < 52 && beta.score > alfa.score && gama.score > beta.score);
  assert.equal(S.subtitulo(conta), '3 clientes ativos · nota de 0 a 100');
  const N = S.numeros(conta, { delta: -2.5, direcao: 'desce' });
  assert.deepEqual(N.map((x) => [x.rotulo, x.de]), [['Nota média', '/ 100'], ['Precisam de você', '/ 3'], ['Tranquilos', '/ 3'], ['Peças vencidas', '']]);
  assert.equal(N[0].sub, 'caiu 2,5 no mês'); assert.equal(S.numeros(conta, null)[0].sub, '3 ativos');
  assert.equal(N[3].valor, '7'); assert.match(N[3].sub, /^\d+ nos \d+ de baixo$/);
  assert.deepEqual(S.heads(conta), ['Bia Souza', 'Caio Lima', 'Sem head']);
  const tudo = S.contagens(conta, S.FILTRO_INICIAL), daBia = S.contagens(conta, { ...S.FILTRO_INICIAL, head: 'Bia Souza' });
  assert.equal(tudo.todos, 3); assert.equal(daBia.todos, 2); assert.equal(S.contagens(conta, { ...S.FILTRO_INICIAL, head: 'Sem head' }).todos, 1);
  assert.deepEqual(S.lista(conta, { ...S.FILTRO_INICIAL, risco: 'todos', ordem: 'melhor' }).map((c) => c.nome), ['Gama', 'Beta', 'Alfa']);
  assert.deepEqual(S.lista(conta, { ...S.FILTRO_INICIAL, risco: 'todos', ordem: 'nome', head: 'Caio Lima' }).map((c) => c.nome), ['Alfa']);
  assert.deepEqual(S.lista(conta, { ...S.FILTRO_INICIAL, risco: 'todos', causa: 'atraso de veiculação' }).map((c) => c.nome), ['Alfa', 'Beta']);
  assert.equal(S.vazio(S.FILTRO_INICIAL), 'Ninguém precisa de você agora.'); assert.equal(S.vazio({ ...S.FILTRO_INICIAL, head: 'X' }), 'Nenhum cliente neste filtro.');
  assert.deepEqual([S.proximaOrdem('risco'), S.proximaOrdem('melhor'), S.proximaOrdem('nome')], ['melhor', 'nome', 'risco']);
});

test('saúde: a linha do cliente, o teto e os textos de casa e contrato', () => {
  const [alfa, beta, gama] = conta.clientes, A = S.linha(alfa), B = S.linha(beta), G = S.linha(gama);
  assert.deepEqual([A.head, B.head, G.head], ['Bia +1', 'Bia', 'sem head']);
  assert.deepEqual(A.curtas[0], { pontos: '−35', texto: '6 vencidas', vencida: true, teto: 35 }); // 6 vencidas param no teto
  assert.match(A.perdas[0].texto, /com a veiculação vencida, no teto de −35$/);
  assert.deepEqual([B.curtas[0].pontos, B.curtas[0].texto, B.curtas[0].teto], ['−10', '1 vencida', null]);
  assert.deepEqual([A.botao, B.botao, G.botao], ['Abrir as 6', 'Abrir a peça', 'Abrir o cliente']);
  assert.match(A.rotulo, /^Alfa, nota \d+, risco alto, perdeu \d+ pontos$/); assert.equal(A.heads, 'Bia Souza, Caio Lima'); assert.equal(A.carteira, 'Vinícius');
  assert.equal(S.perdaCurta({ texto: '2 voltas para alteração em 30 dias' }, alfa), '2 alterações'); assert.equal(S.perdaCurta({ texto: '1/3 posts nesta semana' }, alfa), '1/3 posts');
  assert.equal(S.perdaCurta({ texto: 'aprovação parada há 5 dias (2 peças esperando)' }, alfa), 'aprovação 5 d'); assert.equal(S.perdaCurta({ texto: 'sem conteúdo nesta semana nem na próxima' }, alfa), 'sem calendário'); assert.equal(S.perdaCurta({ texto: 'NPS 5 (detrator)' }, alfa), 'NPS 5 (detrator)');
  assert.equal(S.casaTxt(null), 'Tempo de casa: sem data de entrada');
  assert.equal(S.casaTxt({ id: '1', nome: 'Alfa', mesesLtv: 10.2, entrada: '2026-02-01', fonteEntrada: 'contrato' }), 'Com a Vybe há 10,2 meses (desde 01/02/26, início do contrato)');
  const ct = (o) => S.contratoTxt({ id: '1', nome: 'Alfa', temContrato: true, ...o });
  assert.deepEqual([S.contratoTxt(null), ct({ vencida: true, renovacao: '2026-11-01' }), ct({ diasRestantes: 0 }), ct({ diasRestantes: 12 }), ct({ diasRestantes: 91 }), ct({ status: 'encerrado' }), ct({})],
    ['sem contrato registrado', 'renovação vencida em 01/11/26', 'renova hoje', 'faltam 12 dias para a renovação', 'faltam 3 meses para a renovação', 'contrato encerrado', 'sem data de renovação']);
  const base = [{ id: '1', nome: 'Alfa', ativo: true, entrada: '2026-02-01', entrada_fonte: 'contrato', saida: null, valor: 4500 }];
  const L = S.linhasDeContrato(base, [{ cliente_id: '1', valor_mensal: 4500, inicio: '2026-02-01', renovacao: '2027-02-01', status: 'ativo' }], HOJE).get('1');
  assert.ok(L && L.temContrato && L.diasRestantes > 0); assert.match(S.contratoTxt(L), /^faltam .* para a renovação$/); assert.match(S.casaTxt(L), /^Com a Vybe há 10,\d meses \(desde 01\/02\/26, início do contrato\)$/);
  assert.equal(S.linhasDeContrato(null, null, HOJE).size, 0);
});

test('saúde: o cartão do Mateus, o que mais pesa, mês a mês e a meta', () => {
  const M = S.mateus(conta);
  assert.deepEqual([M.causa, M.numero, M.titulo, M.pecas, M.clientes], ['atraso de veiculação', '7', 'vencidas em 2 clientes', 'Ver as 7', 'Ver por cliente']);
  assert.match(M.apoio, /^Resolvidas, a nota média vai de \d+ para \d+\.$/);
  const P = S.oQueMaisPesa(conta); assert.deepEqual([P[0].rotulo, P[0].sub, P[0].pct], ['Veiculação vencida', '2 clientes', 67]); assert.ok(P.length <= 4);
  assert.equal(S.mateus({ clientes: [], resumo: {} }), null);
  assert.deepEqual(S.comoTiraPonto(), ['−10 vencida · −5 prazo interno · teto −35', '−4 alteração · −3 risco de furo']);
  assert.match(S.ajuda(conta), /o histórico do servidor não respondeu\)\.$/); assert.match(S.ajuda({ ...conta, fonte: { sinais: 'servidor' } }), /\(30 e 60 dias\)\.$/);
  assert.equal(S.mesAMes(conta, null, HOJE).aviso, 'A média mês a mês começa a ser guardada quando a Carteira for ativada no banco.');
  assert.equal(S.mesAMes(conta, { disponivel: true, meses: [] }, HOJE).aviso, 'A média mês a mês aparece a partir do segundo mês guardado.');
  const H = S.mesAMes(conta, { disponivel: true, meses: [{ mes: '2026-10-01', media: 70, alto: 1, clientes: 3 }, { mes: '2026-11-01', media: 64, alto: 1, clientes: 3 }] }, HOJE);
  assert.deepEqual(H.serie.map((m) => S.rotuloDoMes(m.mes)), ['10/26', '11/26', '12/26']); assert.equal(H.serie.at(-1).media, conta.resumo.media); assert.equal(H.aviso, ''); assert.ok(H.variacao);
  const C = S.contasPorHead(conta, [{ id: '1', nome: 'Alfa', ativo: true, valor: 4500 }, { id: '2', nome: 'Beta', ativo: true, valor: null }, { id: '3', nome: 'Gama', ativo: true, valor: 1000 }], []);
  assert.deepEqual(C.map((x) => [x.head, x.contas]), [['Bia Souza', 2], ['Caio Lima', 1], ['Sem head', 1]]);
  assert.match(S.notaDasContas(C, true), /fora da receita\.$/); assert.doesNotMatch(S.notaDasContas(C, false), /receita/);
  assert.deepEqual(S.pontosDaLinha([50, 60, 70], 100, 40, 75), { pontos: '0,40 50,24 100,8', meta: 0, ultimo: [100, 8] }); assert.equal(S.pontosDaLinha([50], 100, 40).pontos, '');
  assert.deepEqual([S.recusaDaMeta(''), S.recusaDaMeta('80'), S.recusaDaMeta('0'), S.recusaDaMeta('7,5')], ['', '', 'Meta: um número inteiro de 1 a 100.', 'Meta: um número inteiro de 1 a 100.']);
});
