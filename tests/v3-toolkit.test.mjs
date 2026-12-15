// Toolkit no v3 (v3/src/regras/toolkit.ts): QR, link do WhatsApp, a conta oficial de ROI e os usados por último.
import test from 'node:test';
import assert from 'node:assert/strict';
// O gerador de QR (vybe-qr.js) se registra em `window`, como no navegador.
globalThis.window = globalThis;
const T = await import('../v3/src/regras/toolkit.ts');

test('toolkit: abas, busca, QR e link do WhatsApp', () => {
  assert.equal(T.abaDaRota('whatsapp-link'), 'whatsapp'); assert.equal(T.abaDaRota('toolkit'), 'inicio'); assert.equal(T.abaDaRota('x'), 'inicio');
  assert.deepEqual(T.buscar('grafica').map((f) => f.aba), ['qr']); assert.equal(T.buscar('').length, 3); assert.deepEqual(T.buscar('zzz'), []); assert.equal(T.dica('qr')[0], 'Para a gráfica'); assert.equal(T.dica('inicio')[0], 'Para a reunião');
  const q = T.qr({ texto: ' https://vybe.com.br ', ecc: 'Q', cor: '#c2490c' }); assert.match(q.svg, /^<svg /); assert.match(q.svg, /fill="#C2490C"/); assert.equal(T.qr(T.QR_NOVO).svg, '');
  assert.match(T.qr({ texto: 'x', ecc: 'M', cor: '"/><script>' }).svg, /fill="#1F1D1A"/, 'TK-4: cor que não é hexadecimal não entra no desenho'); assert.equal(T.qr({ texto: 'a'.repeat(300), ecc: 'H', cor: '#000000' }).erro, 'Texto longo demais para o QR Code (encurte o link).');
  assert.equal(T.nomeDaCor('#c2490c'), 'Laranja Vybe'); assert.equal(T.nomeDaCor('#123456'), 'Outra'); assert.equal(T.nomeDoArquivo('https://vybe.com.br/cardápio?x=1'), 'qr-vybe-com-br-card-pio-x-1'); assert.equal(T.nomeDoArquivo('***'), 'qr-vybe'); assert.match(T.dicaDoNivel('H'), /^Máximo aguenta.*gráfica\.$/);
  for (const [e, s] of [['(74) 99999-9999', '5574999999999'], ['7433334444', '557433334444'], ['+55 74 99999-9999', '5574999999999'], ['005574999999999', '5574999999999'], ['99999-9999', ''], ['', '']]) assert.equal(T.numeroWhatsapp(e), s, e);
  assert.equal(T.linkWhatsapp({ numero: '74 99999-9999', mensagem: ' Olá! Quero saber mais. ' }), 'https://wa.me/5574999999999?text=Ol%C3%A1!%20Quero%20saber%20mais.'); assert.equal(T.linkWhatsapp({ numero: '74 99999-9999', mensagem: '' }), 'https://wa.me/5574999999999'); assert.equal(T.linkWhatsapp({ numero: '123', mensagem: 'x' }), '');
  assert.equal(T.numeroRuim({ numero: '123', mensagem: '' }), true); assert.equal(T.numeroRuim(T.WA_NOVO), false);
});

test('toolkit: a conta de ROI e os usados por último', () => {
  const R = T.retorno({ investimento: 'R$ 1.500', ticket: '180', margem: '35%', vendas: '40' }); assert.ok(R, 'TK-1: R$ e % no campo não derrubam a conta');
  assert.equal(R.grande, '24 vendas'); assert.equal(R.frase, 'pagam a Vybe no mês'); assert.match(R.comoChegou, /^R\$\s1\.500 ÷ R\$\s63,00 de lucro por venda/); assert.deepEqual(R.barra, { pct: 60, esperadas: '40 vendas esperadas', pagam: '24 pagam o mês' });
  assert.deepEqual(R.pecas.map((p) => [p.rotulo, p.valor.replace(/\s/g, ' '), p.tom]), [['Lucro por venda', 'R$ 63,00', ''], ['Faturamento', 'R$ 7.200', ''], ['Lucro do mês', 'R$ 2.520', ''], ['Retorno', '68%', 'pronto']]);
  const S = T.retorno({ investimento: '1500', ticket: '180', margem: '35', vendas: '' }); assert.equal(S.pecas.length, 1); assert.equal(S.barra, null); assert.equal(T.fraseDasVendas(S.c).replace(/\s/g, ' '), '24 vendas pagam a Vybe no mês (lucro de R$ 63,00 por venda)');
  assert.equal(T.retorno({ investimento: '63', ticket: '180', margem: '35', vendas: '' }).grande, '1 venda'); assert.equal(T.retorno({ investimento: '100', ticket: '50', margem: '0', vendas: '' }).grande, 'Nenhuma venda'); assert.equal(T.retorno({ investimento: '5000', ticket: '100', margem: '10', vendas: '10' }).pecas[3].tom, 'perigo');
  assert.equal(T.retorno(T.ROI_NOVO), null); assert.match(T.faltaNaConta(T.ROI_NOVO), /^Escreva o investimento/); assert.equal(T.faltaNaConta({ investimento: '1500', ticket: '', margem: '', vendas: '' }), 'Falta o ticket médio (um valor acima de zero).'); assert.equal(T.faltaNaConta({ investimento: '1500', ticket: '180', margem: '135', vendas: '' }), 'A margem por venda vai de 0 a 100%.', 'TK-2'); assert.equal(T.faltaNaConta({ investimento: '1500', ticket: '180', margem: '35', vendas: '' }), '');
  const AGORA = new Date(2026, 11, 11, 15, 0).getTime(); let L = T.comUso([], 'qr', { texto: 'https://a.com', ecc: 'M', cor: '#1F1D1A' }, AGORA - 1000); L = T.comUso(L, 'whatsapp', { numero: '74 99999-9999', mensagem: 'Oi' }, AGORA - 500); L = T.comUso(L, 'qr', { texto: 'https://a.com', ecc: 'M', cor: '#1F1D1A' }, AGORA);
  assert.deepEqual(L.map((u) => u.tipo), ['qr', 'whatsapp'], 'o mesmo uso sobe para o topo'); for (let i = 0; i < 9; i++) L = T.comUso(L, 'roi', { investimento: String(i), ticket: '1', margem: '1', vendas: '' }, AGORA); assert.equal(L.length, 6);
  assert.deepEqual(T.lerUsados(JSON.stringify([{ tipo: 'qr', dados: { texto: 'x' }, chave: 'k', quando: 1 }, { tipo: 'outro', dados: {} }, null, { tipo: 'roi' }])).map((u) => u.tipo), ['qr']); assert.deepEqual(T.lerUsados('{quebrado'), []); assert.deepEqual(T.lerUsados(null), []);
  assert.deepEqual(T.rotuloDoUso({ tipo: 'qr', dados: { texto: 'https://a.com/x' } }), { titulo: 'a.com/x', sub: 'QR Code' }); assert.equal(T.rotuloDoUso({ tipo: 'whatsapp', dados: { numero: '74 9', mensagem: 'Oi' } }).sub, 'Link do WhatsApp · "Oi"'); assert.match(T.rotuloDoUso({ tipo: 'roi', dados: { investimento: '1500', ticket: '180', margem: '35' } }).sub, /margem 35%$/); assert.match(T.rotuloDoUso({ tipo: 'roi', dados: { investimento: '100', retorno: '300' } }).sub, /^Conta antiga/);
  assert.deepEqual(T.refazer({ tipo: 'qr', dados: { texto: 'x', ecc: 'Z', cor: 'vermelho' } }), { aba: 'qr', qr: { texto: 'x', ecc: 'M', cor: '#1F1D1A' } }); assert.deepEqual(T.refazer({ tipo: 'roi', dados: { investimento: '100', retorno: '300' } }).roi, { investimento: '100', ticket: '', margem: '', vendas: '' });
  assert.match(T.quandoFoi(AGORA - 3600e3, AGORA), /^hoje, 14:00$/); assert.match(T.quandoFoi(AGORA - 26 * 3600e3, AGORA), /^ontem, 13:00$/); assert.match(T.quandoFoi(AGORA - 5 * 86400e3, AGORA), /^06\/12, 15:00$/); assert.equal(T.quandoFoi(0, AGORA), '');
});
