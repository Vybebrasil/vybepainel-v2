// Orçamentos no v3 (v3/src/regras/orcamentos.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as O from '../v3/src/regras/orcamentos.ts';

const HOJE = '2026-12-10', lim = (t) => t.replace(/\s/g, ' ');
const it = (id, nome, tipo, preco, quantidade = 1) => ({ pacote_id: String(id), nome, tipo, preco, entregas: ['12 posts'], quantidade });
const orc = (id, cliente, status, o = {}) => { const itens = o.itens || [it(1, 'Presença completa', 'recorrente', 2500)], pct = o.desconto_percentual || 0, r = itens.filter((i) => i.tipo === 'recorrente').reduce((t, i) => t + i.preco * i.quantidade, 0), a = itens.filter((i) => i.tipo !== 'recorrente').reduce((t, i) => t + i.preco * i.quantidade, 0);
  return { id: String(id), cliente_nome: cliente, itens, desconto_percentual: pct, validade: '2026-12-30', status, criado_em: '2026-12-01T15:00:00Z', criado_por_nome: 'Paulo', aprovado_dia: null, totais: { subtotal_recorrente: r, subtotal_avulso: a, desconto: (r + a) * pct / 100, total_recorrente: r * (1 - pct / 100), total_avulso: a * (1 - pct / 100), total: (r + a) * (1 - pct / 100) }, ...o, ...(o.totais ? { totais: o.totais } : {}) }; };
const D = { pode: { editar_comercial: true }, pacotes: [{ id: '1', nome: 'Presença completa', tipo: 'recorrente', preco: 2500 }, { id: '3', nome: 'Vídeo institucional', tipo: 'avulso', preco: 6000 }], oportunidades: [{ id: '7', nome: 'Ótica Luz' }],
  orcamentos: [orc(1, 'Padaria Sol', 'rascunho', { criado_em: '2026-12-10T02:00:00Z' }), orc(2, 'Clínica Vida', 'enviado'), orc(3, 'Loja Mar', 'enviado', { validade: '2026-12-15', itens: [it(1, 'Presença completa', 'recorrente', 2500, 2), it(3, 'Vídeo institucional', 'avulso', 6000)], desconto_percentual: 10 }),
    orc(4, 'Bar Céu', 'enviado', { validade: '2026-12-07', criado_em: '2026-11-20T15:00:00Z' }), orc(5, 'Hotel Rio', 'aceito', { aprovado_dia: '2026-12-05' }), orc(6, 'Ótica Antiga', 'aceito', { aprovado_dia: '2026-10-01' }), orc(7, 'Posto Sul', 'recusado', { itens: [it(9, 'Plano antigo', 'avulso', 900)] })] };
const de = (id) => D.orcamentos.find((o) => o.id === String(id)), leitor = { ...D, pode: {} };

test('orçamentos: prazo, fichas, grupos e a linha', () => {
  assert.deepEqual([O.criadoDia(de(1)), O.falta(de(3), HOJE), O.falta(de(4), HOJE), O.prazo(de(3), HOJE), O.prazo(de(4), HOJE), O.prazo(de(2), HOJE), O.prazo({ ...de(2), validade: HOJE }, HOJE).texto, O.prazo({ ...de(1), validade: HOJE }, HOJE)],
    ['2026-12-09', 5, -3, { texto: 'vence em 5 dias', tom: 'alerta' }, { texto: 'venceu há 3 dias', tom: 'perigo' }, null, 'vence hoje', null]);
  assert.deepEqual(O.fichas(D, 'todos', HOJE).map((f) => [f.nome, f.n]), [['Todos', 7], ['Abertos', 3], ['Aprovados', 2], ['Recusados', 1], ['Rascunho', 1], ['Vencem em 7 dias', 1], ['Vencidos', 1]]);
  assert.deepEqual(O.fichas({ orcamentos: [] }, 'todos', HOJE).length, 4); assert.equal(O.fichaValida('xx'), 'todos');
  assert.deepEqual(O.listar(D, 'todos', '', HOJE).map((x) => [x.grupo, x.primeiro, x.o.id]), [['Agora', true, '4'], ['Agora', false, '3'], ['Andando', true, '1'], ['Andando', false, '2'], ['Fechados', true, '5'], ['Fechados', false, '6'], ['Fechados', false, '7']]);
  assert.deepEqual([O.listar(D, 'vencidos', '', HOJE).map((x) => x.o.id), O.listar(D, 'todos', 'video', HOJE).map((x) => x.o.id), O.listar(D, 'todos', 'clinica', HOJE).length], [['4'], ['3'], 1]);
  assert.deepEqual([O.vazio(D, 'x'), O.vazio(D, ''), O.vazio({ orcamentos: [], pacotes: D.pacotes }, ''), O.vazio({ orcamentos: [] }, '')], ['Nenhum orçamento com esse texto.', 'Nenhum orçamento neste filtro.', 'Nenhum orçamento ainda. As propostas saem dos pacotes.', 'Nenhum orçamento ainda: falta um pacote ativo.']);
  const L = (id) => { const x = O.linha(de(id), HOJE); return [lim(x.valor), x.sufixo, x.situacao, x.tom, x.extra]; };
  assert.deepEqual([L(1), L(2), L(3), L(4), L(5), L(7)], [['R$ 2.500', 'por mês', 'Rascunho', 'cinza', 'há 1 dia'], ['R$ 2.500', 'por mês', 'Enviado', '', 'até 30/12'], ['R$ 4.500', 'por mês', 'Enviado', 'alerta', 'vence em 5 dias'], ['R$ 2.500', 'por mês', 'Enviado', 'perigo', 'venceu há 3 dias'], ['R$ 2.500', 'por mês', 'Aprovado', 'pronto', '05/12'], ['R$ 900', 'avulso', 'Recusado', 'cinza', '']]);
  assert.deepEqual([O.itensDe(de(3)), lim(O.valorDe(de(3))), O.valorDe({ id: '0', cliente_nome: 'x', status: 'rascunho' })], ['Presença completa + Vídeo institucional', 'R$ 4.500 por mês + R$ 5.400 avulso', 'R$ 0']);
});

test('orçamentos: a proposta, o alto, o pé, o cartão do VYBES e o que pede ação', () => {
  const P = O.proposta(D, de(3), HOJE);
  assert.deepEqual([P.titulo, P.situacao, P.cabeca, P.itens.map((i) => [i.nome, i.sub, lim(i.valor)]), lim(P.desconto), [P.total.rotulo, lim(P.total.valor), lim(P.total.mais)], P.status.map((s) => s.texto), P.duplicar],
    ['Proposta para Loja Mar', 'enviado', 'Criada em 1 de dezembro por Paulo. Vale até 15/12/2026.', [['Presença completa', '2× · mensal', 'R$ 5.000'], ['Vídeo institucional', '1× · avulso', 'R$ 6.000']], '10% · − R$ 1.100', ['Por mês', 'R$ 4.500', 'mais R$ 5.400 avulso'], ['Marcar aprovado', 'Marcar recusado', 'Voltar a rascunho'], true]);
  assert.deepEqual([O.proposta(D, de(4), HOJE).cabeca.endsWith('(vencida).'), O.proposta(D, de(7), HOJE).total.rotulo, O.proposta(leitor, de(3), HOJE).status, O.proposta(leitor, de(3), HOJE).duplicar], [true, 'Avulso', [], false]);
  assert.deepEqual([O.corpoDoStatus(de(1), 'enviado'), O.perguntaDoStatus(de(1)), O.perguntaDoStatus(de(5)).titulo], [{ acao: 'orcamento_status', id: '1', status: 'enviado' }, null, 'Tirar a aprovação?']);
  assert.equal(lim(O.frase(D)), 'propostas a partir dos pacotes · 3 abertas · R$ 9,5 mil por mês em aberto'); assert.equal(O.frase({ orcamentos: [] }), 'propostas a partir dos pacotes · 0 abertas');
  const Z = O.deOlho(D, HOJE); assert.deepEqual([lim(Z.aberto), Z.fichas.map((f) => [f.id, f.texto])], ['R$ 9,5 mil em aberto', [['vencendo', '1 a vencer'], ['vencidos', '1 vencido'], ['rascunho', '1 rascunho']]]);
  assert.deepEqual(O.noTotal(D).map((x) => [lim(x.valor), x.rotulo]), [['3', 'abertos'], ['2 de 3', 'aprovados'], ['R$ 5 mil', 'ganho por mês']]);
  const L = O.laranja(D, HOJE); assert.deepEqual([L.caso, L.numero, L.titulo, lim(L.apoio), L.alvo], ['prazo', '20 dias', 'desde que a proposta de Bar Céu foi criada', 'A proposta venceu há 3 dias. R$ 2.500 por mês.', '4']);
  const so = (...ids) => ({ ...D, orcamentos: ids.map(de) });
  assert.deepEqual([O.laranja(so(1, 2), HOJE).titulo, O.laranja(so(2), HOJE).titulo, O.laranja(so(5), HOJE).titulo, O.laranja(so(), HOJE).titulo, O.laranja({ orcamentos: [], pacotes: [] }, HOJE).caso], ['rascunho pronto para sair', 'por mês em aberto', 'Nenhum orçamento aberto agora', 'Nenhum orçamento ainda', 'semPacote']);
  assert.deepEqual(O.pedeAcao(D, HOJE).map((x) => [x.selo, lim(x.texto), x.botao]), [['Venceu há 3 dias', 'Bar Céu · R$ 2.500 por mês', 'Ver'], ['Vence em 5 dias', 'Loja Mar · R$ 4.500 por mês + R$ 5.400 avulso', 'Ver'], ['Aprovado', 'Hotel Rio · falta contrato', 'Registrar contrato'], ['Rascunho', 'Padaria Sol · Presença completa', 'Enviar']]);
  assert.equal(O.pedeAcao(leitor, HOJE).some((x) => x.faz === 'enviar'), false);
});

test('orçamentos: o formulário de novo orçamento, duplicar e usar um pacote', () => {
  const N = O.formInicial(D, HOJE); assert.deepEqual([N.form.validade, N.form.quantidades, N.form.cliente_nome, N.descartados], ['2026-12-25', {}, '', []]);
  const dup = O.formInicial(D, HOJE, { duplicar: { ...de(3), itens: [...de(3).itens, it(1, 'Presença completa', 'recorrente', 2500), it(9, 'Plano antigo', 'avulso', 900)] } }); assert.deepEqual([dup.form.cliente_nome, dup.form.quantidades, dup.form.desconto, dup.descartados], ['Loja Mar', { 1: '3', 3: '1' }, '10', ['Plano antigo']]);
  assert.deepEqual([O.formInicial(D, HOJE, { pacote: '3' }).form.quantidades, O.formInicial(D, HOJE, { pacote: '99' }).form.quantidades], [{ 3: '1' }, {}]);
  const f = { ...N.form, cliente_nome: ' Loja Mar ', quantidades: { 1: '2', 3: '1' }, desconto: '10' }, pv = O.previa(D, f);
  assert.deepEqual([pv.recorrente, pv.avulso, pv.desconto, pv.itens, lim(pv.texto)], [4500, 5400, 1100, 2, 'Recorrente R$ 4.500/mês · Avulso R$ 5.400 · Desconto R$ 1.100']); assert.equal(O.previa(D, N.form).texto, 'Escolha a quantidade de pelo menos um pacote.');
  assert.deepEqual([O.recusa(D, N.form), O.recusa({ ...D, oportunidades: [] }, N.form), O.recusa(D, { ...f, quantidades: {} }), O.recusa(D, { ...f, quantidades: { 1: '1,5' } }), O.recusa(D, { ...f, quantidades: { 1: '101' } }), O.recusa(D, { ...f, desconto: '120' }), O.recusa(D, { ...f, validade: '' }), O.recusa(D, f)],
    ['Escolha a oportunidade do funil ou digite o cliente.', 'Informe o cliente.', 'Escolha de 1 a 30 pacotes.', 'Quantidade de Presença completa inválida (de 0 a 100, inteira).', 'Quantidade de Presença completa inválida (de 0 a 100, inteira).', 'Desconto inválido.', 'Informe a validade.', '']);
  assert.deepEqual(O.corpo(D, f), { acao: 'orcamento_criar', cliente_nome: 'Loja Mar', desconto_percentual: 10, validade: '2026-12-25', observacoes: '', itens: [{ pacote_id: '1', quantidade: 2 }, { pacote_id: '3', quantidade: 1 }] });
  const comOp = O.corpo(D, { ...f, cliente_nome: '', oportunidade_id: '7' }); assert.deepEqual([comOp.cliente_nome, comOp.oportunidade_id], ['Ótica Luz', '7']);
  assert.deepEqual(O.itensEscolhidos({ ...D, pacotes: [{ ...D.pacotes[0], carga: { criacao: 8 } }, D.pacotes[1]] }, { ...f, quantidades: { 1: '2', 3: '' } }), [{ carga: { criacao: 8 }, quantidade: 2 }]);
  assert.deepEqual(D.pacotes.map(O.rotuloDoPacote).map(lim), ['Presença completa · R$ 2.500/mês', 'Vídeo institucional · R$ 6.000']);
});

test('orçamentos: retorno para o cliente e o documento', () => {
  assert.equal(O.roi(O.ROI_VAZIO), null); assert.equal(O.roi({ investimento: '2.500', ticket: '180', margem: '120', vendas: '' }), null);
  assert.deepEqual(O.roi({ investimento: '2.500', ticket: '180', margem: '35', vendas: '' }).map((x) => [x.rotulo, lim(x.valor)]), [['Lucro dele por venda', 'R$ 63'], ['Vendas a mais para pagar a Vybe', '40 por mês']]);
  const R = O.roi({ investimento: '2.500', ticket: '180', margem: '35', vendas: '60' }); assert.deepEqual(R.slice(2).map((x) => [x.rotulo, lim(x.valor), x.tom]), [['Faturamento a mais', 'R$ 10.800', undefined], ['Lucro a mais', 'R$ 3.780', undefined], ['ROI', '+51,2%', 'pronto']]);
  assert.deepEqual(O.roi({ investimento: '2.500', ticket: '180', margem: '35', vendas: '10' }).at(-1), { rotulo: 'ROI', valor: '−74,8%', tom: 'perigo' });
  assert.deepEqual(O.orcamentosComMensal(D).length, 6); assert.deepEqual(O.orcamentosComMensal(D)[2].investimento, '4500');
  const H = lim(O.documento({ ...de(3), cliente_nome: 'Loja <Mar>', observacoes: 'Linha 1\nLinha 2' }, { investimento: '4.500', ticket: '180', margem: '35', vendas: '' }));
  for (const t of ['<title>Proposta Vybe · Loja &lt;Mar&gt;</title>', 'Proposta nº 3 · emitida em 01/12/2026 · válida até 15/12/2026', '<li>12 posts</li>', '<td>Mensal</td><td>2</td><td>R$ 2.500</td><td>R$ 5.000</td>', 'Recorrente R$ 5.000/mês', 'Desconto (10%) − R$ 1.100', '<b>Total mensal</b> R$ 4.500', '<b>Total avulso</b> R$ 5.400', 'Linha 1\nLinha 2'.replace('\n', ' '), 'Retorno estimado', 'Imprimir ou salvar em PDF']) assert.ok(H.includes(t), t);
  assert.equal(O.documento(de(2)).includes('Retorno estimado'), false); assert.equal(O.documento(de(2)).includes('Observações'), false);
});
