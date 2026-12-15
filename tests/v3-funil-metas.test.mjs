// A visão Metas do funil no v3 (v3/src/regras/funilMetas.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../v3/src/regras/funilMetas.ts';

const HOJE = '2026-12-10', lim = (t) => t.replace(/\s/g, ' ');
const prog = (id, tipo, meta, realizado) => ({ id, nome: id, tipo, meta, realizado, percentual: meta ? Math.round((realizado / meta) * 1000) / 10 : null, barra: meta ? Math.min(100, (realizado / meta) * 100) : 0, falta: meta ? Math.max(0, meta - realizado) : null, batida: meta > 0 && realizado >= meta });
const D = { pode: { ver_dinheiro: true, editar_comercial: true, editar_pacotes: true }, valor_disponivel: true,
  etapas: [['empresa', 'Empresa'], ['aprovada', 'Aprovada'], ['contato_feito', 'Contato feito'], ['reuniao', 'Reunião'], ['x_visita', 'Visita à loja', true], ['proposta_comercial', 'Proposta comercial'], ['follow_up', 'Follow-up'], ['ganho', 'Ganho'], ['perdido', 'Perdido']].map(([id, nome, extra]) => ({ id, nome, ...(extra ? { extra } : {}) })),
  fases: [{ id: 'novo', nome: 'Novo', etapas: ['empresa', 'aprovada'] }, { id: 'ganho', nome: 'Ganho', etapas: ['ganho'] }, { id: 'perdido', nome: 'Perdido', etapas: ['perdido'] }],
  oportunidades: [{ id: '1', nome: 'Padaria Sol', etapa: 'reuniao', proxima_acao: 'Ligar', proxima_acao_data: '2026-12-14' }, { id: '2', nome: 'Ótica Luz', etapa: 'reuniao', proxima_acao: 'Visita', proxima_acao_data: HOJE }, { id: '3', nome: 'Velha', etapa: 'reuniao', proxima_acao: 'Ligar', proxima_acao_data: '2026-12-01' }],
  produtos: { campeao: { nome: 'Plus', ganhos: 3 }, ticket_medio_mensal: 2500, ticket_medio_avulso: null },
  mes: { periodo: { tipo: 'mensal', mes: '2026-12' }, config_disponivel: true, kpis: { atual: { leads: 7, propostas: 3, negocios: 1, mrr: 3500 }, anterior: { leads: 5, propostas: 3, negocios: 2, mrr: 5000 } },
    progresso: [prog('mrr', 'dinheiro', 12000, 3500), prog('avulso', 'dinheiro', 0, 800), prog('negocios', 'numero', 4, 4), prog('leads', 'numero', 20, 7)],
    ranking: { linhas: [{ posicao: 1, nome: 'Paulo Martins', quantidade: 2, total: 5000, pelo_cadastro: 1 }, { posicao: 2, nome: 'Bia', quantidade: 1, total: 0 }], sem_atribuicao: { quantidade: 1 } },
    series: [{ mes: '2026-07', mrr: 0, negocios: 0 }, { mes: '2026-12', mrr: 3500, negocios: 1 }, { mes: '2026-11', mrr: 7000, negocios: 2 }],
    formulario: { ativo: true, gerado_em: '2026-11-01T10:00:00Z', token: 'abc' }, leads_formulario: [{ id: '9', nome: 'Pet', etapa: 'empresa', criado_em: '2026-12-08T13:00:00Z', contato: { nome: 'Ana', empresa: 'Pet Shop', whatsapp: '5574999990000', cidade: 'Irecê', mensagem: 'Quero redes' } }, { id: '8', nome: 'Zé', etapa: 'empresa', criado_em: '2026-11-20T13:00:00Z', contato: {} }],
    metas_por_mes: { '2026-12': { mrr: 12000, avulso: 0, negocios: 4, leads: 20 } },
    metas_pessoa: { disponivel: true, linhas: [{ pessoa_id: '1', nome: 'Paulo Martins', progresso: [prog('negocios', 'numero', 3, 2)] }, { pessoa_id: '2', nome: 'Vini', progresso: [prog('leads', 'numero', 10, 4)] }], do_mes: { 1: { negocios: 3 }, 2: { leads: 10 } }, pessoas: [{ id: 1, nome: 'Paulo Martins' }, { id: 2, nome: 'Vini' }] } } };
const semDinheiro = { ...D, pode: { ver_dinheiro: false, editar_comercial: true, editar_pacotes: false } };

test('metas: período, frase, linhas, comparação e os seis meses', () => {
  assert.deepEqual([M.vizinho('2026-12', 1, 'mensal', HOJE), M.vizinho('2026-12', -1, 'mensal', HOJE), M.vizinho('2026-01', -1, 'mensal', HOJE), M.vizinho('2026-12', -1, 'anual', HOJE), M.vizinho('2026-12', 1, 'anual', HOJE), M.vizinho('2025-12', 1, 'anual', HOJE)], [null, '2026-11', '2025-12', '2025-12', null, '2026-12']);
  assert.deepEqual([M.rotuloDoPeriodo('2026-12', 'mensal'), M.rotuloDoPeriodo('2026-12', 'anual')], ['dezembro de 2026', '2026']);
  assert.equal(M.frase(D, HOJE), 'metas de dezembro · faltam 21 dias · a meta é da agência, a corrida é por pessoa'); assert.equal(M.frase({ ...D, mes: { periodo: { tipo: 'anual', mes: '2026-12' } } }, HOJE), 'metas de 2026 · a meta é da agência, a corrida é por pessoa');
  assert.deepEqual(M.linhasDeMeta(D).map((l) => [l.nome, lim(l.valor), lim(l.estado), l.pct, l.batida]), [['MRR novo, o recorrente', 'R$ 3.500 de R$ 12.000', 'faltam R$ 8.500', '29%', false], ['Avulso', 'R$ 800', 'sem meta', '—', false], ['Negócios fechados', '4 de 4', 'meta batida', '100%', true], ['Leads novos', '7 de 20', 'faltam 13', '35%', false]]);
  assert.deepEqual(M.linhasDeMeta(semDinheiro).map((l) => l.id), ['negocios', 'leads']);
  assert.deepEqual([M.vazioDasMetas(D), M.vazioDasMetas({ ...D, mes: { progresso: [] } }).slice(0, 31), M.vazioDasMetas({ ...semDinheiro, mes: { progresso: [] } }), M.vazioDasMetas({ ...D, mes: { config_disponivel: false, aviso_config: 'Esta parte ainda está sendo ligada.' } }), M.podeMetas(D), M.podeMetas(semDinheiro)], ['', 'Nenhuma meta para este período.', 'Os donos ainda não definiram as metas deste período.', 'Esta parte ainda está sendo ligada.', true, false]);
  const C = M.contra(D); assert.deepEqual([C.rotulo, C.itens.map(lim)], ['Contra novembro', ['7 leads, +2', '3 propostas, igual', '1 negócio, −1', 'R$ 3.500 MRR, −R$ 1.500']]); assert.equal(M.contra(semDinheiro).itens.length, 3);
  const S = M.seisMeses(D); assert.deepEqual([S.sub, S.barras.map((b) => [b.rotulo, b.numero, b.pct, b.atual])], ['MRR novo, em mil', [['jul', '0', 2, false], ['dez', '3,5', 50, true], ['nov', '7', 100, false]]]); assert.deepEqual([M.seisMeses(semDinheiro).sub, M.seisMeses(semDinheiro).barras[2].numero], ['negócios fechados', '2']);
  assert.equal(lim(M.campeao(D)), 'Produto campeão: Plus (3 ganhos) · ticket médio R$ 2.500/mês'); assert.equal(M.campeao({ ...D, produtos: {} }), '');
});

test('metas: a corrida, o cartão do VYBES e o formulário de leads', () => {
  const R = M.corrida(D);
  assert.deepEqual(R.linhas.map((l) => [l.posicao, l.nome, l.texto, lim(l.total), l.meta?.texto]), [[1, 'Paulo Martins', '2 negócios · 1 sem responsável (conta quem cadastrou)', 'R$ 5.000', '2 de 3'], [2, 'Bia', '1 negócio', '', undefined], [3, 'Vini', '0 negócios', '', '4 de 10 · leads novos']]);
  assert.deepEqual([R.sub, R.podePorPessoa, R.comMeta, R.semAtribuir.slice(0, 31)], ['com a meta de cada pessoa', true, 2, '1 negócio sem como atribuir (le']); assert.equal(M.corrida(semDinheiro).linhas[0].total, '');
  const L = M.laranja(D, HOJE); assert.deepEqual([L.caso, L.assunto, lim(L.numero), L.titulo, L.apoio, L.alvo], ['falta', 'meta de dezembro', 'R$ 8.500', 'faltam para a meta de MRR', 'Visita com Ótica Luz é hoje.', '2']);
  assert.equal(M.laranja({ ...D, oportunidades: [D.oportunidades[0]] }, HOJE).apoio, 'Ligar com Padaria Sol é em 14/12.'); assert.equal(M.laranja({ ...D, oportunidades: [] }, HOJE).apoio, 'Faltam 21 dias para fechar o mês.');
  const semD = M.laranja(semDinheiro, HOJE); assert.deepEqual([semD.caso, semD.titulo], ['batida', 'Meta batida']);
  assert.deepEqual([M.laranja({ ...D, mes: { ...D.mes, progresso: [] } }, HOJE).caso, M.laranja({ ...semDinheiro, mes: { ...D.mes, progresso: [] } }, HOJE).apoio], ['sem', 'Os donos definem as metas da agência e de cada pessoa.']);
  const F = M.formulario(D, 'https://painel.exemplo', HOJE);
  assert.deepEqual([F.estado, F.link, F.resumo, F.botaoGerar], ['ligado', 'https://painel.exemplo/lead/abc', '1 nesta semana', 'Trocar link']);
  assert.deepEqual(F.ultimos, [{ id: '9', nome: 'Ana', etapa: 'empresa', linha: 'Pet Shop · Irecê', contato: 'WhatsApp (74) 99999-0000 · chegou em 08/12/2026', mensagem: 'Quero redes' }, { id: '8', nome: 'Zé', etapa: 'empresa', linha: 'Sem empresa informada', contato: 'chegou em 20/11/2026', mensagem: '' }]);
  const com = (f) => M.formulario({ ...D, mes: { ...D.mes, formulario: f } }, '', HOJE);
  assert.deepEqual([com({ ativo: false, gerado_em: '2026-11-01' }).botaoGerar, com({ ativo: false, gerado_em: null }).botaoGerar, com({ ativo: false }).resumo, M.formulario(semDinheiro, '', HOJE).estado, M.formulario(semDinheiro, '', HOJE).link], ['Ligar com link novo', 'Gerar link', 'desligado', 'equipe', '']);
});

test('metas: as janelas dos donos (metas, metas por pessoa e etapas)', () => {
  assert.deepEqual(M.metasIniciais(D, '2026-12'), { mrr: '12000', avulso: '', negocios: '4', leads: '20' }); assert.deepEqual(M.metasIniciais(D, '2026-11'), { mrr: '', avulso: '', negocios: '', leads: '' });
  const c = (o) => ({ mrr: '', avulso: '', negocios: '', leads: '', ...o });
  assert.deepEqual([M.recusaDasMetas(c({ mrr: '12.000,50' })), M.recusaDasMetas(c({ mrr: 'abc' })), M.recusaDasMetas(c({ negocios: '2,5' })), M.recusaDasMetas(c({ leads: '200000' }))], ['', 'Meta de MRR inválida.', 'Meta de negócios: use número inteiro.', 'Meta de leads inválida.']);
  assert.deepEqual(M.corpoDasMetas('2026-12', 'resto_do_ano', c({ mrr: '12.000,50', leads: '20' })), { acao: 'metas_salvar', mes: '2026-12', aplicar: 'resto_do_ano', metas: { mrr: 12000.5, avulso: 0, negocios: 0, leads: 20 } });
  assert.deepEqual(M.opcoesDeValer('2026-10').map((o) => o.nome), ['Só outubro de 2026', 'De outubro de 2026 até dezembro']);
  const P = M.pessoasIniciais(D); assert.deepEqual(P.map((p) => [p.id, p.primeiro, p.campos.negocios, p.campos.leads]), [['1', 'Paulo', '3', ''], ['2', 'Vini', '', '10']]);
  assert.deepEqual([M.recusaDasPessoas([]), M.recusaDasPessoas([{ nome: 'Vini', campos: c({ leads: 'x' }) }]), M.recusaDasPessoas(P)], ['Nenhuma pessoa da equipe para dar meta.', 'Vini: Meta de leads inválida.', '']);
  assert.deepEqual(M.corpoDasPessoas('2026-12', 'mes', P).pessoas, [{ pessoa_id: '1', metas: { mrr: 0, avulso: 0, negocios: 3, leads: 0 } }, { pessoa_id: '2', metas: { mrr: 0, avulso: 0, negocios: 0, leads: 10 } }]);
  const E = M.etapasDoMeio(D); assert.deepEqual(E.map((e) => [e.id, e.extra]), [['contato_feito', false], ['reuniao', false], ['x_visita', true], ['proposta_comercial', false], ['follow_up', false]]);
  assert.deepEqual([M.mexer(E, 0, 'subir').map((e) => e.id)[0], M.mexer(E, 0, 'descer').map((e) => e.id).slice(0, 2), M.mexer(E, 0, 'tirar').length, M.mexer(E, 2, 'tirar').length], ['contato_feito', ['reuniao', 'contato_feito'], 5, 4]);
  const N = M.acrescentar(E, '  Degustação '); assert.deepEqual([N.at(-1), M.acrescentar(E, ' '), M.acrescentar(E, 'reunião')], [{ nome: 'Degustação', extra: true }, E, { erro: 'Etapa repetida.' }]);
  assert.deepEqual(M.corpoDasEtapas(N).etapas.slice(-2), [{ id: 'follow_up', nome: 'Follow-up' }, { nome: 'Degustação' }]);
});
