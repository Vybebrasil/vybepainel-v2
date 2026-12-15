// CRM e funil no v3 (v3/src/regras/funil.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../v3/src/regras/funil.ts';

const HOJE = '2026-12-10';
const ETAPAS = [['empresa', 'Empresa'], ['qualificacao', 'Qualificação'], ['abordagem_proposta', 'Abordagem proposta'], ['aprovada', 'Aprovada'], ['contato_feito', 'Contato feito'], ['reuniao', 'Reunião'], ['proposta_comercial', 'Proposta comercial'], ['follow_up', 'Follow-up'], ['ganho', 'Ganho'], ['perdido', 'Perdido']].map(([id, nome]) => ({ id, nome }));
const FASES = [{ id: 'novo', nome: 'Novo', etapas: ['empresa', 'qualificacao', 'abordagem_proposta', 'aprovada'] }, { id: 'primeiro_contato', nome: 'Primeiro contato', etapas: ['contato_feito'] }, { id: 'apresentacao', nome: 'Apresentação', etapas: ['reuniao'] },
  { id: 'proposta', nome: 'Proposta', etapas: ['proposta_comercial'] }, { id: 'follow_up', nome: 'Follow-up', etapas: ['follow_up'] }, { id: 'ganho', nome: 'Ganho', etapas: ['ganho'] }, { id: 'perdido', nome: 'Perdido', etapas: ['perdido'] }];
const op = (id, nome, etapa, o = {}) => ({ id: String(id), nome, etapa, versao: '1', valor_mensal: 0, valor_avulso: 0, pacote_id: null, proxima_acao: '', proxima_acao_data: null, responsavel_nome: 'Paulo', origem: null, origem_tipo: 'manual', criado_dia: '2026-12-01', ...o });
const D = { pode: { ver_dinheiro: true, editar_comercial: true, editar_pacotes: true }, valor_disponivel: true, etapas: ETAPAS, fases: FASES, pacotes: [{ id: '7', nome: 'Plus' }],
  motivos: [{ id: 'preco', nome: 'Preço' }, { id: 'sem_retorno', nome: 'Sem retorno' }, { id: 'outro', nome: 'Outro' }],
  oportunidades: [op(1, 'Padaria Sol', 'proposta_comercial', { valor_mensal: 2500, pacote_id: '7', proxima_acao: 'Ligar', proxima_acao_data: '2026-12-05' }), op(2, 'Clínica Vida', 'proposta_comercial', { valor_mensal: 1800.5 }),
    op(3, 'Ótica Luz', 'abordagem_proposta', { origem_tipo: 'sdr', responsavel_nome: null, criado_dia: '2026-12-08' }), op(4, 'Loja Mar', 'reuniao', { proxima_acao: 'Reunião de apresentação da proposta', proxima_acao_data: '2026-12-12', responsavel_nome: 'Vinícius' }),
    op(5, 'Bar Céu', 'empresa', { origem: 'formulario', origem_tipo: 'formulario', criado_dia: HOJE }), op(6, 'Fechou', 'ganho', { valor_mensal: 3000, ganho_dia: '2026-12-03' }), op(7, 'Sumiu', 'perdido', { motivo_perda: 'sem_retorno', motivo_texto: 'Não atendeu mais', valor_mensal: 900 }), op(8, 'Caro', 'perdido', { motivo_perda: 'preco' })],
  resumo: { em_negociacao: { quantidade: 5, mensal: 4300.5, avulso: 0 }, taxa_ganho: 33.3, motivos_perda: [{ id: 'preco', nome: 'Preço', quantidade: 1, percentual: 50 }, { id: 'sem_retorno', nome: 'Sem retorno', quantidade: 1, percentual: 50 }] },
  mes: { periodo: { mes: '2026-12', tipo: 'mensal' }, kpis: { atual: { negocios: 1, mrr: 3000 } }, propostas: [{ oportunidade_id: '1', dia: '2026-11-28' }, { oportunidade_id: '1', dia: '2026-11-30' }, { oportunidade_id: '2', dia: '2026-12-08' }],
    progresso: [{ id: 'mrr', nome: 'MRR (recorrente)', tipo: 'dinheiro', meta: 10000, realizado: 3000, percentual: 30, barra: 30 }, { id: 'leads', nome: 'Leads novos', tipo: 'numero', meta: 20, realizado: 6, percentual: 30, barra: 30 }] } };
const de = (id) => D.oportunidades.find((o) => o.id === String(id));

test('funil: fases, próxima etapa, parada, filtros e para onde se pode arrastar', () => {
  assert.deepEqual(F.fasesAbertas(D).map((f) => f.id), ['novo', 'primeiro_contato', 'apresentacao', 'proposta', 'follow_up']);
  assert.deepEqual([F.proximas(D, de(4)), F.proximas(D, de(1)), F.proximas(D, de(3))], [{ proxima: 'proposta_comercial', pulo: '' }, { proxima: 'follow_up', pulo: 'ganho' }, { proxima: 'aprovada', pulo: '' }]);
  assert.deepEqual([F.paradaDe(D, de(1), HOJE), F.paradaDe(D, de(2), HOJE), F.paradaDe(D, de(4), HOJE)], [10, 2, null]); // vale o último envio da proposta
  assert.deepEqual(F.paradas(D, HOJE).map((x) => [x.o.nome, x.dias]), [['Padaria Sol', 10]]);
  assert.deepEqual(F.donos(D), { nomes: ['Paulo', 'Vinícius'], semDono: true });
  assert.deepEqual(F.emAberto(D, F.FILTRO_INICIAL, HOJE).map((o) => o.id).slice(0, 2), ['1', '2']);
  assert.deepEqual(F.emAberto(D, { ...F.FILTRO_INICIAL, dono: '-' }, HOJE).map((o) => o.nome), ['Ótica Luz']);
  assert.deepEqual(F.emAberto(D, { ...F.FILTRO_INICIAL, busca: 'otica' }, HOJE).map((o) => o.nome), ['Ótica Luz']);
  assert.deepEqual(F.daFase(D, 'perdido', { ...F.FILTRO_INICIAL, motivo: 'preco' }).map((o) => o.nome), ['Caro']); assert.equal(F.daFase(D, 'novo', F.FILTRO_INICIAL).length, 2);
  assert.deepEqual(F.aoSoltar(D, de(4), 'proposta'), { etapa: 'proposta_comercial' }); assert.deepEqual(F.aoSoltar(D, de(1), 'ganho'), { etapa: 'ganho' }); assert.deepEqual(F.aoSoltar(D, de(1), 'follow_up'), { etapa: 'follow_up' });
  assert.deepEqual(F.aoSoltar(D, de(5), 'proposta'), { erro: 'Avance uma etapa por vez.' }); assert.equal(F.aoSoltar(D, de(4), 'apresentacao'), null); assert.equal(F.aoSoltar(D, de(6), 'novo'), null);
});

test('funil: o selo do cartão, o valor e a linha aberta', () => {
  const s = (id) => F.selo(D, de(id), HOJE);
  assert.deepEqual([s(1), s(2), s(4), s(3), s(5), s(6), s(7)], [{ texto: 'parada há 10 dias', tom: 'perigo' }, { texto: 'enviada há 2 dias', tom: '' }, { texto: 'próximo passo sábado', tom: 'pronto' }, { texto: 'há 2 dias', tom: '' }, { texto: 'chegou hoje', tom: '' }, { texto: 'ganho em 03/12', tom: 'pronto' }, { texto: 'sem retorno', tom: 'cinza' }]);
  assert.deepEqual(F.selo(D, op(9, 'X', 'reuniao', { proxima_acao: 'Ligar', proxima_acao_data: '2026-12-05' }), HOJE), { texto: 'ligar desde 05/12', tom: 'perigo' });
  assert.deepEqual([F.valorDe(D, de(1)).replace(/\s/g, ' '), F.valorDe(D, de(2)).replace(/\s/g, ' '), F.valorDe(D, de(3)), F.valorDe({ ...D, pode: { ver_dinheiro: false } }, de(1))], ['R$ 2.500 por mês', 'R$ 1.800,50 por mês', '', '']);
  assert.deepEqual([F.curto(1234567), F.curto(8540), F.curto(999), F.iniciais('Paulo Henrique Martins'), F.iniciais('Bia'), F.iniciais('')], ['1,2 mi', '8,5 mil', '999', 'PM', 'BI', '?']);
  const A = F.detalhe(D, de(1), HOJE);
  assert.deepEqual(A.linhas, ['Proposta enviada em 30 de novembro', 'Próximo passo: Ligar · 05/12/2026', 'Proposta comercial · Paulo · Plus']);
  assert.deepEqual(A.botoes.map((b) => [b.texto, b.para]), [['Liguei', ''], ['Avançar etapa', 'follow_up'], ['Pular para Ganho', 'ganho'], ['Valor', ''], ['Perdido', '']]);
  assert.deepEqual(F.detalhe(D, de(3), HOJE).botoes.map((b) => b.texto), ['Aprovar abordagem', 'Valor', 'Perdido']); assert.equal(F.detalhe(D, de(3), HOJE).linhas[0], 'Próximo passo: aprovar a abordagem');
  assert.equal(F.detalhe(D, de(4), HOJE).linhas[0], 'Próximo passo: Reunião de apresentação da proposta · 12/12/2026'); assert.equal(F.detalhe(D, de(5), HOJE).linhas.at(-1), 'Empresa · Paulo · veio do formulário');
  assert.deepEqual([F.detalhe(D, de(7), HOJE).linhas[0], F.detalhe(D, de(7), HOJE).botoes.length, F.detalhe({ ...D, pode: { ver_dinheiro: true } }, de(1), HOJE).botoes.length], ['Motivo: Sem retorno, Não atendeu mais', 0, 0]);
});

test('funil: a frase, os três números, as colunas, o pé, o cartão do VYBES e por que se perde', () => {
  assert.equal(F.frase(D), 'CRM e funil · dezembro de 2026 · 5 abertas · taxa de ganho de 33%');
  const N = F.numeros(D, HOJE);
  assert.deepEqual(N.map((n) => [n.rotulo, n.valor.replace(/\s/g, ' '), n.de, n.sub.replace(/\s/g, ' ')]), [['Em negociação', 'R$ 4,3 mil', '', '5 oportunidades abertas, por mês'], ['Meta de dezembro', 'R$ 3 mil', '/ 10 mil', '30% da meta, com 1 ganho'], ['Paradas há mais de 5 dias', '1', '', 'a mais antiga há 10 dias']]);
  const semDinheiro = F.numeros({ ...D, pode: { ver_dinheiro: false } }, HOJE); assert.deepEqual([semDinheiro[0].valor, semDinheiro[0].sub, semDinheiro[1].valor, semDinheiro[1].de, semDinheiro[1].sub], ['5', 'oportunidades abertas', '6', '/ 20', '30% da meta · leads novos']);
  const novo = F.coluna(D, FASES[0], F.FILTRO_INICIAL), prop = F.coluna(D, FASES[3], F.FILTRO_INICIAL), pc = F.coluna(D, FASES[1], F.FILTRO_INICIAL);
  assert.deepEqual([novo.ops.length, novo.sdr, pc.nome, pc.sdr], [2, { texto: 'SDR · 1º andar propôs 1', dica: 'Fora da conta do SDR: 1 cadastrada à mão ou pelo formulário' }, '1º contato', null]);
  assert.deepEqual([prop.ops.length, prop.soma.replace(/\s/g, ' ')], [2, 'R$ 4,3 mil']);
  const P = F.pe(D); assert.deepEqual([P.ganho.texto, P.ganho.valor.replace(/\s/g, ' '), P.perdido.texto, P.perdido.valor.replace(/\s/g, ' ')], ['1 em dezembro', 'R$ 3 mil', '2, por preço', 'R$ 900']);
  const L = F.laranja(D, HOJE); assert.deepEqual([L.caso, L.numero, L.titulo, L.apoio.replace(/\s/g, ' '), L.alvo], ['parada', '10 dias', 'sem resposta de Padaria Sol', 'Proposta de R$ 2.500 por mês. O retorno era para 05/12.', '1']);
  const semParada = { ...D, mes: { ...D.mes, propostas: [] } }; assert.deepEqual([F.laranja(semParada, HOJE).caso, F.laranja(semParada, HOJE).titulo], ['negociacao', 'por mês em negociação']);
  assert.deepEqual([F.laranja({ ...D, oportunidades: [], resumo: {} }, HOJE).titulo, F.laranja({ ...D, oportunidades: [de(6)], resumo: {} }, HOJE).titulo], ['Nenhuma oportunidade ainda', 'Nenhuma oportunidade em negociação']);
  assert.deepEqual(F.porQueSePerde(D), { total: 2, linhas: [{ id: 'preco', nome: 'Preço', quantidade: 1, percentual: 50, pct: 100 }, { id: 'sem_retorno', nome: 'Sem retorno', quantidade: 1, percentual: 50, pct: 100 }] });
  assert.deepEqual([F.vazioDaFase('ganho', ''), F.vazioDaFase('perdido', 'preco')], ['Nenhuma oportunidade nesta fase.', 'Nenhuma perda com este motivo.']);
});

test('funil: os formulários e os pedidos', () => {
  assert.deepEqual([F.recusaDoLead(F.LEAD_VAZIO), F.recusaDoLead({ nome: 'X', cnpj: '12.345', setor_empresa: '' }), F.recusaDoLead({ nome: 'X', cnpj: '12.345.678/0001-90', setor_empresa: '' })], ['Informe a empresa.', 'CNPJ deve ter 14 dígitos.', '']);
  assert.deepEqual(F.CORPO.criar({ nome: ' Padaria ', cnpj: '', setor_empresa: ' Alimentação ' }), { acao: 'criar', etapa: 'empresa', nome: 'Padaria', cnpj: '', setor_empresa: 'Alimentação' });
  assert.deepEqual(F.CORPO.mover(de(4), 'proposta_comercial'), { acao: 'mover', id: '4', de_etapa: 'reuniao', etapa: 'proposta_comercial' });
  assert.deepEqual(F.CORPO.perder(de(1), 'outro', ' Fechou a loja '), { acao: 'mover', id: '1', de_etapa: 'proposta_comercial', etapa: 'perdido', motivo_perda: 'outro', motivo_texto: 'Fechou a loja' });
  assert.deepEqual([F.recusaDaPerda('', ''), F.recusaDaPerda('outro', ' '), F.recusaDaPerda('preco', ''), F.recusaDaPerda('preco', 'x'.repeat(501))], ['Escolha o motivo da perda.', 'Em "Outro", escreva o motivo da perda.', '', 'Motivo: máximo de 500 caracteres.']);
  assert.deepEqual(F.valorInicial(de(1)), { valor_mensal: '2500', valor_avulso: '', pacote_id: '7' });
  assert.deepEqual([F.recusaDoValor({ valor_mensal: '2500,50', valor_avulso: '', pacote_id: '' }), F.recusaDoValor({ valor_mensal: 'abc', valor_avulso: '', pacote_id: '' }), F.recusaDoValor({ valor_mensal: '', valor_avulso: '-1', pacote_id: '' })], ['', 'Valor mensal inválido.', 'Valor avulso inválido.']);
  assert.deepEqual(F.CORPO.valor(de(1), { valor_mensal: '2600,5', valor_avulso: '', pacote_id: '' }), { acao: 'valor', id: '1', versao: '1', valor_mensal: '2600.5', valor_avulso: '', pacote_id: null });
  assert.deepEqual(F.CORPO.liguei(de(1)), { acao: 'comentar', id: '1', observacao: 'Liguei para o contato.' });
});
