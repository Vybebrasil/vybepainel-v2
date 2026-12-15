// Finanças › Assinaturas no v3 (v3/src/regras/finAssinaturas.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../v3/src/regras/finAssinaturas.ts';

const lim = (t) => String(t).replace(/\s/g, ' '), NOV = '2026-11', DEZ = '2026-12';
const fx = (id, nome, valor, dia, o = {}) => ({ id, nome, valor, dia, categoria: 'ferramentas', forma: 'pix', contem: '', inicio: '', fim: '', ativo: true, observacao: '', ...o });
const tx = (id, data, valor, cat, h, o = {}) => ({ id, banco: { data, historico: h, valor, saldo: 1000 }, real: { categoria: cat, quem: o.quem || '', status: o.status || 'pago', fixo_id: o.fixo || null, partes: [] } });
const D = { hoje: '2026-11-29', fixos: [fx('f1', 'Editor', 100, 28, { contem: 'editor' }), fx('f2', 'Adobe', 290, 5, { forma: 'cartao', contem: 'adobe' }), fx('f3', 'Nuvem', 50, 31, { forma: 'boleto' }), fx('f4', 'Banco de imagens', 80, 10, { forma: 'cartao' }), fx('f5', 'Antiga', 40, 3, { ativo: false, fim: '2026-08' }),
    fx('f6', 'Futura', 60, 1, { inicio: '2027-02' }), fx('f7', 'Aluguel', 1200, 5, { categoria: 'estrutura' }), fx('f8', 'Agenda', 30, 12, { contem: 'agenda' })],
  transacoes: [tx('t1', '2026-11-28', -112, 'ferramentas', 'Pix Enviado Editor Online'), tx('t2', '2026-11-12', -30, 'ferramentas', 'Boleto Agenda Pro', { status: 'em_aberto' }), tx('t3', '2026-11-15', -75, 'ferramentas', 'Pagamento de Boleto Fontes Ltda', { quem: 'Fontes' }), tx('t4', '2026-11-16', -500, 'producao', 'Pix Gráfica'), tx('t5', '2026-10-20', -99, 'ferramentas', 'Pix Outro Mês')],
  cartao: { itens: [{ id: 'c1', fatura: NOV, data: '2026-11-04', descricao: 'ADOBE CREATIVE', valor: 290, categoria: 'ferramentas', status: 'pago' }, { id: 'c2', fatura: NOV, data: '2026-11-09', descricao: 'Fotos Stock', valor: 82, categoria: 'ferramentas' }, { id: 'c3', fatura: NOV, data: '2026-11-11', descricao: 'Canva Pro', valor: 35, categoria: 'ferramentas' }, { id: 'c4', fatura: NOV, data: '2026-11-11', descricao: 'Uber', valor: 20, categoria: 'viagem' }] } };

test('finanças assinaturas: os números, a lista e as paradas', () => {
  assert.deepEqual([A.frase(D, NOV), A.numeros(D, NOV).map((n) => [n.rotulo, lim(n.valor), n.de, lim(n.sub), n.tom])], ['programas e softwares em novembro de 2026 · 5 ativas, 2 paradas',
    [['Por mês', 'R$ 550,00', '', '5 assinaturas ativas', ''], ['Por ano', 'R$ 6,6 mil', '', 'se nada mudar', ''], ['Pagas em novembro', '3', 'de 5', 'falta R$ 80,00', ''], ['Cobrou diferente', '2', '', '+R$ 14,00 no mês', 'alerta']]]);
  assert.deepEqual(A.numeros({ hoje: D.hoje }, NOV).map((n) => lim(n.sub)), ['0 assinaturas ativas', 'se nada mudar', 'nenhuma cadastrada', 'tudo no valor combinado']);
  const L = A.lista(D, NOV);
  assert.deepEqual([L.cabecalho, L.ativas.map((x) => [x.nome, x.sub, x.situacao.texto, x.situacao.tom, lim(x.cobrou)]), L.paradas.map((x) => [x.nome, x.situacao.texto, x.ano])], [['Assinatura', 'Em novembro', 'Por mês', 'Por ano'],
    [['Adobe', 'Cartão · dia 5', 'na fatura · compra 04/11', 'pronto', ''], ['Editor', 'Pix · dia 28', 'pago 28/11', 'pronto', 'cobrou R$ 112,00'], ['Banco de imagens', 'Cartão · dia 10', 'na fatura · compra 09/11', 'pronto', 'cobrou R$ 82,00'], ['Nuvem', 'Boleto · dia 31', 'vence dia 30', '', ''], ['Agenda', 'Pix · dia 12', 'lançado 12/11, em aberto', 'alerta', '']],
    [['Antiga', 'parada desde agosto', '—'], ['Futura', 'começa em fevereiro de 2027', '—']]]);
  assert.deepEqual([A.lista({ ...D, hoje: '2026-12-01' }, NOV).ativas[3].situacao, A.lista(D, '2027-02').paradas.map((x) => x.nome), A.assinaturaDe(D, 'f7'), A.assinaturaDe(D, 'f1').nome], [{ texto: 'venceu dia 30', tom: 'perigo' }, ['Antiga'], null, 'Editor']);
});

test('finanças assinaturas: parece assinatura e o formulário', () => {
  const S = A.sugestoes(D, NOV);
  assert.deepEqual([S.map((s) => [s.nome, s.valor, s.dia, s.forma, s.texto]), A.sugestoes(D, DEZ), A.semSugestao(D, NOV)], [[['Fontes', 75, 15, 'boleto', 'Boleto · dia 15'], ['Canva Pro', 35, 11, 'cartao', 'Cartão · dia 11']], [], 'Nada em "Ferramentas e assinaturas" em novembro fora das cadastradas.']);
  assert.deepEqual([A.formDaSugestao(S[0]), A.formDe(D.fixos[1]), A.NOVA.forma, A.mesesDoForm(D).length, A.mesesDoForm(D, '2020-05')[0].nome], [{ nome: 'Fontes', valor: '75,00', dia: '15', forma: 'boleto', contem: 'Fontes', inicio: '', fim: '', observacao: '', ativo: true }, { nome: 'Adobe', valor: '290,00', dia: '5', forma: 'cartao', contem: 'adobe', inicio: '', fim: '', observacao: '', ativo: true }, 'cartao', 22, 'maio de 2020']);
  const f = { ...A.NOVA, nome: ' Figma ', valor: '1.200,50', dia: '7' };
  assert.deepEqual([A.recusa(A.NOVA), A.recusa({ ...f, valor: 'x' }), A.recusa({ ...f, dia: '32' }), A.recusa({ ...f, inicio: '2026-12', fim: '2026-10' }), A.recusa(f), A.corpo(f, 'f9'), A.corpo({ ...f, dia: '' }).fixo.dia, A.corpoDeApagar('f1'), A.corpoDeVolta(D.fixos[0]).fixo.id, A.perguntaDeApagar(D.fixos[0]).titulo],
    ['Dê um nome à assinatura.', 'Informe o valor por mês.', 'O dia vai de 1 a 31.', '"Até" não pode ser antes de "Desde".', '', { acao: 'fixo_salvar', fixo: { id: 'f9', nome: 'Figma', valor: 1200.5, dia: 7, categoria: 'ferramentas', forma: 'cartao', contem: '', inicio: '', fim: '', observacao: '', ativo: true } }, 1, { acao: 'fixo_remover', id: 'f1' }, 'f1', 'Apagar esta assinatura?']);
});
