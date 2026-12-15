// O resto do Comercial no v3: avisos e link das Conversas, "quem está neste número" do funil, as séries e o período anual.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v3/src/regras/conversas.ts';
import * as M from '../v3/src/regras/funilMetas.ts';
import * as S from '../v3/src/regras/series.ts';
import * as K from '../v3/src/regras/contratos.ts';
import * as H from '../v3/src/regras/churn.ts';

const lim = (t) => t.replace(/\s/g, ' ');

test('conversas: o que avisar entre duas leituras, e o link do grupo do cliente', () => {
  const conv = (id, nome, seq, o = {}) => ({ id, nome, tipo: 'interno', cliente: null, ultima: { seq, em: 0, autor: 'Bia Alves', minha: false, texto: 'Oi' }, recebidas: [seq - 1, seq], ...o });
  const antes = { seq: 100, eu: {}, conversas: [], mencoes: [] }, caixa = (conversas, mencoes = [], seq = 110) => ({ seq, eu: {}, conversas, mencoes });
  assert.deepEqual(C.novidades(antes, caixa([conv('a', 'Produção', 105)], [], 100)), []);
  assert.deepEqual(C.novidades(antes, caixa([conv('a', 'Produção', 105), conv('b', 'Velha', 90)])), [{ titulo: 'Produção', texto: 'Bia: Oi', conversa: 'a', mencao: false }]);
  assert.deepEqual(C.novidades(antes, caixa([conv('a', 'Produção', 105, { ultima: { seq: 105, minha: true, texto: 'eu' } })])), []);
  assert.deepEqual(C.novidades(antes, caixa([conv('a', 'Produção', 105)]), 'a'), []);
  const varias = C.novidades(antes, caixa([conv('a', 'Produção', 105), conv('b', '#Vybe - Padaria', 108, { tipo: 'cliente', cliente: 'Padaria Sol', recebidas: [107, 108] }), conv('c', 'Geral', 109), conv('d', 'CEO', 110)]));
  assert.deepEqual(varias, [{ titulo: 'WhatsApp da Vybe', texto: '8 mensagens novas em 4 conversas: Produção, Padaria Sol, Geral…', conversa: '', mencao: false }]);
  const mc = { seq: 106, em: 0, autor: 'Vini', texto: '@Paulo olha', conversa: 'a', grupo: 'Produção', paraVoce: true };
  assert.deepEqual(C.novidades(antes, caixa([conv('a', 'Produção', 106), conv('c', 'Geral', 109)], [mc, { ...mc, seq: 90 }])), [{ titulo: 'Vini mencionou você em Produção', texto: '@Paulo olha', conversa: 'a', mencao: true }, { titulo: 'Geral', texto: 'Bia: Oi', conversa: 'c', mencao: false }]);
  const CL = [{ nome: 'Padaria Sol', cadastro: { grupo_whatsapp: ' https://chat.whatsapp.com/AbC123_x ' } }, { nome: 'Clínica Vida', cadastro: { grupo_whatsapp: 'Grupo da clínica' } }, { nome: 'Sem cadastro' }];
  assert.deepEqual([C.linkDoWhatsapp('padaria sol', CL), C.linkDoWhatsapp('Clínica Vida', CL), C.linkDoWhatsapp('Sem cadastro', CL), C.linkDoWhatsapp(null, CL), C.linkDoWhatsapp('Outra', CL)], ['https://chat.whatsapp.com/AbC123_x', C.LINK_DO_WHATSAPP, C.LINK_DO_WHATSAPP, C.LINK_DO_WHATSAPP, C.LINK_DO_WHATSAPP]);
  assert.deepEqual([C.AVISOS.default.botao, C.AVISOS.granted.estado, C.AVISOS.denied.estado, C.AVISOS.fora.estado], ['Ativar avisos', 'ligados', 'bloqueados', 'indisponíveis']);
});

test('funil: quem está em cada número do período', () => {
  const op = (id, nome, etapa, o = {}) => ({ id: String(id), nome, etapa, criado_dia: '2026-11-10', responsavel_nome: 'Paulo', ...o });
  const D = { pode: { ver_dinheiro: true }, valor_disponivel: true, etapas: [{ id: 'reuniao', nome: 'Reunião' }, { id: 'ganho', nome: 'Ganho' }, { id: 'empresa', nome: 'Empresa' }],
    oportunidades: [op(1, 'Padaria', 'reuniao', { criado_dia: '2026-12-02' }), op(2, 'Pet', 'empresa', { criado_dia: '2026-12-09', origem: 'formulario', responsavel_nome: null, criado_por_nome: 'Paulo' }), op(3, 'Hotel', 'ganho', { ganho_dia: '2026-12-05', valor_mensal: 3500, valor_avulso: 500 }),
      op(4, 'Ótica', 'ganho', { ganho_dia: '2026-12-06', responsavel_nome: null, criado_por_nome: 'Bia' }), op(5, 'Antiga', 'ganho', { ganho_dia: '2026-11-20' }), op(6, 'Form', 'ganho', { ganho_dia: '2026-12-07', origem: 'formulario', responsavel_nome: null, criado_por_nome: 'Paulo' })],
    mes: { periodo: { tipo: 'mensal', mes: '2026-12' }, kpis: { atual: { leads: 2, propostas: 1, negocios: 3 } }, propostas: [{ oportunidade_id: '1', dia: '2026-12-04' }, { oportunidade_id: '5', dia: '2026-11-15' }], ranking: { linhas: [{ posicao: 1, nome: 'Paulo', quantidade: 1 }, { posicao: 2, nome: 'Bia', quantidade: 1 }] } } };
  const e = (f, x) => { const r = M.espiar(D, f, x); return r && [r.titulo, r.itens.map((i) => i.nome)]; };
  assert.deepEqual([e('leads'), e('formulario'), e('fechados'), e('propostas'), e('corrida', '1'), e('corrida', '2'), e('corrida', '9'), e('xx'), e('fechados', '2026-11')],
    [['Leads novos · dezembro de 2026', ['Padaria', 'Pet']], ['Leads do formulário · dezembro de 2026', ['Pet']], ['Negócios fechados · dezembro de 2026', ['Hotel', 'Ótica', 'Form']], ['Propostas enviadas · dezembro de 2026', ['Padaria']], ['Paulo · dezembro de 2026', ['Hotel']], ['Bia · dezembro de 2026', ['Ótica']], null, null, ['Negócios fechados · novembro de 2026', ['Antiga']]]);
  const i = M.espiar(D, 'fechados').itens[0]; assert.deepEqual([i.sub, lim(i.valor), M.espiar(D, 'leads').itens[1].sub, M.espiar({ ...D, pode: {} }, 'fechados').itens[0].valor], ['Ganho · Paulo', 'R$ 3.500/mês + R$ 500 avulso', 'Empresa · sem responsável · formulário', '']);
  const ano = { ...D, mes: { ...D.mes, periodo: { tipo: 'anual', mes: '2026-12' } } }; assert.deepEqual([M.espiar(ano, 'fechados').titulo, M.espiar(ano, 'fechados').itens.length, M.espiar(D, 'leads', '2026-10').vazio, M.espiar({ ...D, mes: {} }, 'leads')], ['Negócios fechados · 2026', 4, 'Nenhum lead novo neste período.', null]);
  assert.deepEqual(M.resumoDoPeriodo(D), [{ filtro: 'leads', texto: '2 leads novos' }, { filtro: 'propostas', texto: '1 proposta enviada' }, { filtro: 'fechados', texto: '3 negócios fechados' }]); assert.deepEqual(M.resumoDoPeriodo({}), []);
});

test('séries do Comercial: abertas por semana, histórico de carga e o traçado', () => {
  const dias = Array.from({ length: 30 }, (_, k) => ({ dia: `2026-11-${String(k + 1).padStart(2, '0')}`, valor: k === 3 ? null : k + 1 }));
  assert.deepEqual([S.abertasPorSemana({ abertas: { pontos: dias } }), S.abertasPorSemana({ abertas: { pontos: dias.slice(0, 1) } }), S.abertasPorSemana(null), S.abertasPorSemana({ abertas: { pontos: dias.slice(0, 8) } })], [[1, 9, 16, 23, 30], null, null, null]);
  const carga = { criacao: { pontos: dias, meses: [{ dia: '2026-09-30', valor: 40, mes: '2026-09' }, { dia: '2026-10-31', valor: 55, mes: '2026-10' }, { dia: '2026-11-30', valor: 30, mes: '2026-11' }] }, gestao: { pontos: dias.slice(0, 5), meses: [{ dia: '2026-11-05', valor: 5 }] } };
  assert.deepEqual(S.historicoDeCarga({ carga }, 'criacao', 160), { valores: [40, 55, 30], capacidade: 160, legenda: 'set/26 · por mês · tracejado = capacidade · nov/26' });
  assert.deepEqual([S.historicoDeCarga({ carga }, 'gestao', 0), S.historicoDeCarga({ carga }, 'producao', 20), S.historicoDeCarga(null, 'criacao', 1)], [{ valores: [1, 2, 3, 5], capacidade: 0, legenda: '01/11 · dia a dia · 05/11' }, null, null]);
  assert.deepEqual([S.tracado([0, 5, 10], 100, 24), S.tracado([5, 10], 100, 24, 20)], [{ pontos: '0,22 50,12 100,2', yDoTeto: null }, { pontos: '0,17 100,12', yDoTeto: 2 }]);
});

test('Contratos e Churn: o período anual', () => {
  const cli = (id, nome, o = {}) => ({ id: String(id), nome, ativo: true, entrada: '2025-01-10', entrada_fonte: 'cadastro', saida: null, saida_fonte: null, valor: 2000, motivo_saida: '', ...o });
  const D = { pode: { ver_dinheiro: true, contratos: true, churn: true }, clientes: [cli(1, 'Alfa'), cli(2, 'Beta', { ativo: false, saida: '2026-03-15', saida_fonte: 'registro' })], contratos: { lista: [{ cliente_id: '1', valor_mensal: 2000, inicio: '2025-01-10', renovacao: '2027-01-10', status: 'ativo' }] },
    churn: { disponivel: true, registros: [{ id: 'r1', cliente_id: '2', saiu_em: '2026-03-15', tipo: 'cancelamento', motivo: 'preco', detalhe: '', receita_mensal: 2000 }] } };
  const mesQ = K.quadro(D, '2026-12-10'), anoQ = K.quadro(D, '2026-12-10', 'anual', '2026-12'), antigo = K.quadro(D, '2026-12-10', 'mensal', '2026-03');
  assert.deepEqual([mesQ.periodo.rotulo, anoQ.periodo.rotulo, antigo.periodo.rotulo, K.quadro(D, '2026-12-10', 'xx').periodo.rotulo], ['dezembro de 2026', '2026', 'março de 2026', 'dezembro de 2026']);
  const dez = H.quadro(D, '2026-12'), ano = H.quadro(D, '2026-12', 'anual'), mar = H.quadro(D, '2026-03');
  assert.deepEqual([dez.periodo.rotulo, dez.saidas, ano.periodo.rotulo, ano.saidas, mar.saidas], ['dezembro de 2026', 0, '2026', 1, 1]);
});
