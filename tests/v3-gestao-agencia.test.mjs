// Gestão › Visão geral, vista Agência no v3 (v3/src/regras/gestaoAgencia.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../v3/src/regras/gestao.ts';
import * as A from '../v3/src/regras/gestaoAgencia.ts';

const lim = (t) => String(t).replace(/\s/g, ' '), AGORA = new Date(2026, 11, 3, 12), HOJE = '2026-12-03'; let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'Alfa', clientes: ['Alfa'], formato: 'Card', grupo: 'Criação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '', prazo_iso: '', veiculacao_iso: '', responsavel_ids: ['10'], responsaveis: ['Bia Souza'], tem_briefing: null, origem: 'conteudo', ...o });
const PECAS = [peca({ nome: 'Card furou', veiculacao_iso: '2026-12-01' }), peca({ nome: 'Story de hoje', veiculacao_iso: HOJE, status: 'Em andamento' }), peca({ nome: 'Feed de hoje', veiculacao_iso: HOJE, status: 'Finalizado' }), peca({ nome: 'Card longe', veiculacao_iso: '2026-12-20' })];
const N = G.numeros(PECAS, [{ nome: 'Alfa', ativo: true }, { nome: 'Gama', ativo: true }], [{ id: '10', nome: 'Bia Souza' }], AGORA, { campo: 'veiculacao', passo: 0 });
const LIMPO = G.numeros([peca({ veiculacao_iso: '2026-12-20' })], [{ nome: 'Alfa', ativo: true }], [], AGORA, { campo: 'veiculacao', passo: 0 });
const tx = (id, data, valor, cat, saldo) => ({ id, banco: { data, ordem: 1, historico: id, valor, saldo }, real: { categoria: cat, status: 'pago', partes: [] } });
const FIN = { transacoes: [tx('a', '2026-11-05', 9000, 'receita_cliente', 9000), tx('b', '2026-11-20', -4000, 'salario', 5000), tx('c', '2026-12-01', 3000, 'receita_cliente', 8000), tx('d', '2026-12-02', -5000, 'salario', 3000)], serie: [{ mes: '2026-11', entradas: 9000, saidas: 4000 }, { mes: '2026-12', entradas: 3000, saidas: 5000 }], analise: { aging: { vencido: 12500, itens: [{ atraso_dias: 14, cliente_id: '5' }, { atraso_dias: 40, cliente_id: '6' }, { atraso_dias: 0, cliente_id: '7' }] } } };
const COM = { resumo: { em_negociacao: { quantidade: 4, mensal: 6200 } }, mes: { kpis: { atual: { negocios: 2, mrr: 3000, avulso: 500, leads: 9, propostas: 3 } }, progresso: [{ id: 'mrr', nome: 'MRR novo', meta: 5000, realizado: 3000 }, { id: 'neg', nome: 'Negócios', meta: 2, realizado: 2 }, { id: 'x', nome: 'Sem meta', meta: 0, realizado: 1 }], series: [{ mes: '2026-11', negocios: 1 }, { mes: '2026-12', negocios: 2 }] } };
const SAUDE = { clientes: [{ nome: 'Alfa', score: 40, risco: 'alto' }, { nome: 'Gama', score: 80, risco: 'baixo' }], resumo: { media: 60 } };
const CART = { contratos: { lista: [{ renovacao: '2026-12-20' }, { renovacao: '2027-03-01' }, { renovacao: null }] }, churn: { registros: [{ saiu_em: '2026-12-01' }, { saiu_em: '2026-08-10' }] } };
const DEZ = { tipo: 'mensal', mes: '2026-12' }, ANO = { tipo: 'anual', mes: '2026-12' }, lin = (c) => c.linhas.map((l) => [lim(l.texto), lim(l.quando), l.tom, l.espiar || l.rota || l.vista || '']);

test('gestão agência: o período e os cartões de Produção e Finanças', () => {
  assert.deepEqual([A.mesesDoPeriodo(DEZ, HOJE), A.mesesDoPeriodo(ANO, HOJE).length, A.mesesDoPeriodo({ tipo: 'anual', mes: '2025-12' }, HOJE).length, A.nomeDoPeriodo(DEZ), A.nomeDoPeriodo(ANO), A.opcoesDoPeriodo(DEZ, HOJE).length, A.opcoesDoPeriodo(DEZ, HOJE)[0], A.opcoesDoPeriodo(ANO, HOJE), lim(A.dinheiro(12345)), lim(A.dinheiro(999.5)), A.periodoInicial(HOJE)],
    [['2026-12'], 12, 12, 'dezembro de 2026', '2026', 12, { valor: '2026-12', nome: 'Dezembro de 2026' }, [{ valor: '2026-12', nome: '2026' }], 'R$ 12,3 mil', 'R$ 999,50', DEZ]);
  const P = A.producao(N, [1, 1, 1, 1, 1, 1, 1, 1, 1, 3]), Z = A.producao(LIMPO, []);
  assert.deepEqual([P.numero, P.tom, P.frase, P.espiar, P.elo, P.grafico.valores.length, lin(P).slice(0, 2), [Z.numero, Z.tom, Z.frase, lin(Z)[0], lin(Z)[1].slice(0, 3)]],
    ['1', 'perigo', 'peça atrasada, e subindo', 'atrasadas', { texto: 'ver por etapa', rota: 'performance' }, 10, [['1 de 2 prontas para hoje', 'vão ao ar hoje', 'perigo', 'faltam'], [`${N.hoje.emRisco} com risco de furo`, 'em 2 dias', 'alerta', 'emRisco']].map((l, i) => (i === 1 && !N.hoje.emRisco ? ['Nenhuma com risco de furo', 'em 2 dias', '', ''] : l)), ['0', 'pronto', 'nenhuma peça atrasada', ['Nada vai ao ar hoje', 'hoje', '', ''], ['Nenhuma com risco de furo', 'em 2 dias', '']]]);
  const F = A.financas(FIN, DEZ, HOJE), Fa = A.financas(FIN, ANO, HOJE), Fv = A.financas({ transacoes: [] }, DEZ, HOJE);
  assert.deepEqual([lim(F.numero), F.tom, F.frase, F.selo, F.grafico.valores, lin(F)], ['-R$ 2.000,00', 'perigo', 'falta de dezembro até agora', 'só donos', [8000, 3000], [['Entrou R$ 3.000,00, saiu R$ 5.000,00', 'no mês', '', 'fin_movimento'], ['R$ 12,5 mil em atraso', 'há 40 dias', 'perigo', 'fin_analise'], ['Caixa de R$ 3.000,00', 'saldo de 02/12', '', 'fin_hoje']]]);
  assert.deepEqual([lim(Fa.numero), Fa.frase, Fa.grafico, lin(Fa)[0], Fv.numero, Fv.frase, lin(Fv).map((l) => l[0]), A.financas(null, DEZ, HOJE).frase], ['R$ 3.000,00', 'sobra de 2026 até agora', { tipo: 'area', valores: [5000, 3000], descricao: 'Saldo da conta no fim de cada mês' }, ['Entrou R$ 12 mil, saiu R$ 9.000,00', 'no ano', '', 'fin_movimento'], '—', 'sem extrato no mês', ['Sem extrato no mês', 'Nada em atraso', 'Caixa sem saldo no extrato'], 'lendo o financeiro']);
});

test('gestão agência: Clientes, Comercial, o laranja e a semana', () => {
  const C = A.clientes(SAUDE, N, CART, DEZ), Ca = A.clientes(SAUDE, N, CART, ANO), Cv = A.clientes(null, LIMPO, null, DEZ);
  assert.deepEqual([C.numero, C.tom, C.frase, C.grafico, lin(C), lin(Ca)[2], [Cv.numero, Cv.frase, lin(Cv).map((l) => l[0])]], ['60', 'alerta', 'nota média da carteira, de 100', { tipo: 'rosca', valores: [60], descricao: 'Nota média da carteira' },
    [['1 cliente precisa de você', 'risco alto', 'perigo', 'carteira'], ['Gama sem conteúdo', 'nesta semana', 'alerta', 'semConteudo'], ['2 ativos, 1 saiu', 'em dezembro', '', 'clientes']], ['2 ativos, 2 saíram', 'no ano', '', 'clientes'], ['—', 'a saúde ainda está sendo calculada', ['Nenhum cliente em risco alto', 'Alfa sem conteúdo', '1 ativo, nenhum saiu']]]);
  const M = A.comercial(COM, '', true, DEZ), Ms = A.comercial({ ...COM, mes: { ...COM.mes, progresso: [] } }, '', false, ANO), Mf = A.comercial(null, 'sem números agora', true, DEZ);
  assert.deepEqual([M.numero, M.frase, M.elo.texto, M.grafico.valores, lin(M).map((l) => l.slice(0, 3)), [Ms.frase, Ms.elo.texto, lin(Ms).map((l) => [l[0], l[1]])], [Mf.numero, Mf.frase, lin(Mf)[0][0]], A.comercial(null, '', true, DEZ).frase],
    ['4', 'em negociação, 1 de 2 metas batidas', 'abrir Comercial', [1, 2], [['1 de 2 metas batidas', 'dezembro de 2026', ''], ['4 oportunidades abertas', 'MRR R$ 6.200,00', ''], ['2 negócios fechados, 3 propostas', 'no mês', '']],
      ['em negociação, sem meta no ano', 'definir metas', [['Nenhuma meta definida', '2026'], ['4 oportunidades abertas', 'no funil'], ['2 negócios fechados, 3 propostas', 'no ano']]], ['—', 'sem números agora', 'Comercial sem números agora'], 'lendo o funil']);
  const cartoes = [A.producao(N, []), A.financas(FIN, DEZ, HOJE), A.clientes(SAUDE, N, CART, DEZ), M], L = A.laranja(N, cartoes), Lz = A.laranja(LIMPO, [A.producao(LIMPO, []), A.financas({ transacoes: [] }, DEZ, HOJE)]);
  assert.deepEqual([L, Lz, A.laranja(G.numeros([peca({ veiculacao_iso: '2026-11-30' })], [], [], AGORA, { campo: 'veiculacao', passo: 0 }), []).botao], [{ numero: '1', frase: 'vai ao ar hoje sem estar pronta', apoio: 'É a Produção. Também pedem ação: Finanças, Clientes.', botao: 'Abrir a de hoje', espiar: 'faltam' }, { numero: '', frase: 'Nada atrasado agora.', apoio: 'Nenhuma área pede ação agora.', botao: '', espiar: '' }, 'Abrir a atrasada']);
  const S = A.estaSemana(N);
  assert.deepEqual([S.rotulos, S.hoje, S.series.map((s) => s.nome), S.series[0].valores[6], S.minis.map((m) => m.rotulo), S.minis[0].valor, S.vazio, A.abrir(true)[3], A.abrir(false)[3].nome, /^produção e clientes de agora · dinheiro e comercial de 2026 · atualizado às \d\d:\d\d$/.test(A.frase(N, ANO))],
    [['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'], 3, ['Previstas', 'Prontas', 'Só Finalizado'], N.semana.previstas, ['hoje', 'na semana', 'semana que vem'], '1 / 2', '', { nome: 'Faturamento e custos', sub: 'só donos', dobra: true }, 'Números e gráficos', true]);
});

test('gestão agência: a dobra e os bots', () => {
  const D = A.dobra(N, FIN, COM, SAUDE, CART, DEZ, HOJE, true), Ds = A.dobra(N, FIN, COM, SAUDE, null, DEZ, HOJE, false);
  assert.deepEqual([D.kpis.map((k) => [k.rotulo, lim(k.valor), k.tom]).slice(0, 5), D.metas.map((m) => [m.nome, m.valor, Math.round(m.pct), m.tom]), D.dinheiro.rotulos, D.dinheiro.series.map((s) => s.valores), D.negocios.series[0].valores, D.prioritarios.map((x) => [x.nome, x.valor, x.tom]), D.carteira, D.cobertura.map((x) => [x.rotulo, x.espiar])],
    [[['Entrou no mês', 'R$ 3.000,00', ''], ['Resultado', '-R$ 2.000,00', 'perigo'], ['Em atraso', 'R$ 12,5 mil', 'perigo'], ['Negócios fechados', '2', ''], ['Clientes ativos', '2', '']], [['MRR novo', '3000 de 5000', 60, ''], ['Negócios', '2 de 2', 100, 'pronto']], ['nov', 'dez'], [[9000, 3000], [4000, 5000]], [1, 2],
      [['Alfa', '40', 'perigo'], ['Gama', '80', 'pronto']], [{ rotulo: 'Contratos', valor: '3' }, { rotulo: 'Renovam em 30 dias', valor: '1' }, { rotulo: 'Saídas no mês', valor: '1' }], [['Abaixo de 3 posts', 'sem3'], ['Sem nenhum post', 'semConteudo'], ['Sem planejamento', 'semPlanejamento']]]);
  assert.deepEqual([Ds.kpis[0], Ds.kpis[1].sub, Ds.dinheiro, Ds.carteira], [{ id: 'din', rotulo: 'Dinheiro', valor: '—', sub: 'só os donos veem', tom: '' }, '9 leads · 3 propostas', null, null]);
  const B = A.bots([{ setor: 'tesouraria', agente: 'Vorcaro', nome: 'Tesouraria', emCurso: 1, estado: 'falhou', rotulo: 'Falhou', ultimos: [{ estado: 'falhou', erro: 'sem extrato' }, { estado: 'ok' }] }, { setor: 'copy', estado: 'aguardando_aprovacao', rotulo: 'Esperando', tarefa: 'legenda', ultimos: [] }, { setor: 'midia', estado: 'trabalhando', rotulo: 'Trabalhando' }]);
  assert.deepEqual([B.numero, B.linhas.map((l) => [l.agente, l.estado, l.tom, l.emCurso, l.ultimas, l.falhas, l.cobrar]), A.bots([]).numero.sub, A.avisoDosBots(true, ''), A.avisoDosBots(false, 'x'), A.avisoDosBots(false, '')],
    [{ id: 'bots', rotulo: 'Bots', valor: '3', sub: '1 com falha recente', tom: 'perigo' }, [['Vorcaro', 'Falhou', 'perigo', 1, 2, 1, 'falhou na última execução: sem extrato'], ['copy', 'Esperando', 'alerta', 0, 0, 0, 'esperando sua aprovação: legenda'], ['midia', 'Trabalhando', 'pronto', 0, 0, 0, '—']], 'sem falhas recentes', 'Consultando a central do VYBES…', 'Agentes sem sinal: a central do VYBES não respondeu.', 'A central não devolveu nenhum agente.']);
});

test('Gestão: as solicitações não entram na conta do motor (a mesma base do Hoje)', () => {
  const s = { campo: 'veiculacao', passo: 0 }, base = [peca({ id: 'a', veiculacao_iso: '2026-11-30' })], comSolicitacao = [...base, peca({ id: 'b', origem: 'solicitacao', veiculacao_iso: '2026-11-29', conclusao_iso: '2026-11-29' })];
  assert.equal(G.numeros(comSolicitacao, [{ nome: 'Alfa', ativo: true }], [], AGORA, s).hoje.atrasadas, G.numeros(base, [{ nome: 'Alfa', ativo: true }], [], AGORA, s).hoje.atrasadas);
  assert.equal(G.numeros([peca({ id: 'b', origem: 'solicitacao' })], [], [], AGORA, s), null);
});
