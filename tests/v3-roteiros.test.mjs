// A biblioteca de roteiros da Agenda (v3/src/regras/roteiros.ts; vybe-roteiros.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../v3/src/regras/roteiros.ts';

const rot = (o = {}) => ({ id: '1', titulo: 'Roteiro do chef', cliente_id: '1', cliente: 'Alpha', criado_em: '2026-12-08', pecas: ['Entrevista', 'Pratos'], link: 'https://docs.google.com/document/d/x/edit', conteudos: [{ id: '201', titulo: 'Reels - Bastidores', formato: 'Reels', veiculacao: '2026-12-13', status: 'Finalizado' }], ...o });
const L = [rot(), rot({ id: '2', titulo: 'Depoimentos', cliente_id: '2', cliente: 'Beta', criado_em: '2026-11-20', pecas: [], conteudos: [] }), rot({ id: '3', titulo: 'Solto', cliente_id: null, cliente: null, criado_em: '2026-11-02', conteudos: [] }), rot({ id: '4', titulo: 'Outro do Alpha', conteudos: [{ id: '201', titulo: 'Reels - Bastidores' }, { id: '202', titulo: 'Card' }] })];

test('filtro, meses, textos do cartão e do conteúdo', () => {
  const ids = (f) => R.filtrar(L, { ...R.FILTRO_INICIAL, ...f }).map((r) => r.id).join('');
  assert.deepEqual([ids({}), ids({ cliente: '1' }), ids({ cliente: 'sem' }), ids({ busca: ' PRATOS ' }), ids({ busca: 'beta' }), ids({ soSem: true }), ids({ cliente: '1', soSem: true })], ['1234', '14', '3', '134', '2', '23', '']);
  const m = R.porMes(L);
  assert.deepEqual([m.map((x) => [x.mes, x.titulo, x.roteiros.length]), R.porMes([L[0]])[0].titulo, R.porMes([]), R.subtitulo(L), R.subtitulo([L[0]]), R.subtitulo([])],
    [[['2026-12', 'Dezembro de 2026 · 2 roteiros', 2], ['2026-11', 'Novembro de 2026 · 2 roteiros', 2]], '', [], '4 roteiros · 2 conteúdos saíram deles', '1 roteiro · 1 conteúdo saiu deles', '0 roteiros · 0 conteúdos saíram deles']);
  assert.deepEqual([R.linhaDoRoteiro(L[0]), R.linhaDoRoteiro(L[1]), R.linhaDoRoteiro(L[2]), R.avisoDoRoteiro(L[0]), R.avisoDoRoteiro(L[1]), R.avisoDoRoteiro(L[2]), R.dia(''), R.mes('2026-03')],
    ['Alpha · 08 de dez · 2 peças', 'Beta · 20 de nov', 'sem cliente · 02 de nov · 2 peças', '', 'sem conteúdo ligado', 'sem cliente', '', 'Março de 2026']);
  assert.deepEqual([R.conteudoDoCartao(L[0].conteudos[0]), R.conteudoDoCartao({ id: 1, titulo: 'Card', formato: 'Card' }), R.conteudoDoCartao({ id: 1, titulo: 'Sem formato', prazo: '2026-01-05' }), R.linhaDoCandidato({ id: 1, titulo: 'x', formato: 'Reels', veiculacao: '2026-12-13', sugerido: true }), R.linhaDoCandidato({ id: 1, titulo: 'x', sugerido: true, ligado: true }), R.VAZIOS.candidatos(''), R.VAZIOS.candidatos('a')],
    [{ formato: 'Reels', texto: 'Bastidores, 13/12' }, { formato: 'Card', texto: 'Card' }, { formato: '', texto: 'Sem formato, 5/01' }, 'Reels · vai ao ar 13 de dez · parece deste roteiro', '', 'Nenhum conteúdo do cliente perto da data do roteiro', 'Nenhum conteúdo com esse nome']);
});

test('o cartão laranja, os clientes, as recusas, os corpos e os avisos', () => {
  const a = R.laranja(L, false), b = R.laranja([L[2]], true), c = R.laranja([L[0]], false), d = R.laranja([], false);
  assert.deepEqual([[a.rotulo, a.numero, a.frase, a.apoio, a.botao, a.acao, a.roteiro.id, a.ver], [b.frase, b.apoio, b.botao, b.acao, b.ver], [c.rotulo, c.frase, c.botao, c.acao], [d.frase, d.apoio]],
    [['roteiro solto', '2', 'roteiros sem conteúdo ligado', 'Um está sem cliente. Sem ligar, a peça não sabe o que gravar.', 'Ligar conteúdos', 'ligar', '2', 'Ver os 2'], ['roteiro sem conteúdo ligado', 'Um está sem cliente. Sem ligar, a peça não sabe o que gravar.', 'Escolher o cliente', 'editar', 'Ver todos'],
      ['roteiros em dia', 'Todo roteiro tem conteúdo ligado', 'Incluir roteiro', 'incluir'], ['Nenhum roteiro ainda', 'Inclua o link do Docs ou busque a pasta da Vybe no Drive.']]);
  assert.equal(R.laranja([L[1]], false).ver, 'Ver o roteiro');
  assert.deepEqual([R.porCliente(L), R.porCliente([]), R.totalDeRoteiros(1)], [[{ id: '1', nome: 'Alpha', n: 2 }, { id: '2', nome: 'Beta', n: 1 }, { id: 'sem', nome: 'Sem cliente', n: 1 }], [], '1 roteiro']);
  const doc = 'https://docs.google.com/document/d/abc/edit';
  assert.deepEqual([R.recusaDeIncluir('https://x.com', 'a'), R.recusaDeIncluir(doc, ' '), R.recusaDeIncluir(doc, 'x'.repeat(301)), R.recusaDeIncluir(doc, 'Nome'), R.recusaDeEditar(''), R.recusaDeEditar('ok')], ['Cole o link do Google Docs do roteiro.', 'Dê um nome ao roteiro.', 'O nome passou de 300 caracteres.', '', 'Dê um nome ao roteiro.', '']);
  assert.deepEqual([R.CORPO.incluir(` ${doc} `, ' Nome ', '2'), R.CORPO.editar('7', ' N ', ''), R.CORPO.tirar('7'), R.CORPO.drive(), R.CORPO.ligar('7', '201', true)],
    [{ acao: 'incluir', link: doc, titulo: 'Nome', cliente_id: '2' }, { acao: 'editar', id: '7', titulo: 'N', cliente_id: '' }, { acao: 'editar', id: '7', remover: true }, { acao: 'drive' }, { acao: 'ligar', roteiro_id: '7', conteudo_id: '201', desfazer: true }]);
  assert.deepEqual([R.AVISO.incluido(), R.AVISO.incluido(['Não li as peças']), R.AVISO.drive(0), R.AVISO.drive(1), R.AVISO.drive(3)], ['Roteiro incluído.', 'Não li as peças', 'Nenhum roteiro novo na pasta da Vybe no Drive.', '1 roteiro novo do Drive.', '3 roteiros novos do Drive.']);
});
