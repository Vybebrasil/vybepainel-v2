// Gravação do v3 contra um Postgres de verdade (PGlite), com as funções reais de api/conteudo.js: os mesmos corpos que a
// tela manda (v3/src/regras/corpos.ts) e as mesmas notas (v3/src/regras/portoes.ts). SAFE: banco em memória, sem rede.
// O que prova: o pedido do v3 é aceito, grava o que diz e devolve o que a tela lê. O que não prova: as automações
// (o quadro de teste não é o de Produção, de propósito: o motor delas tem esquema próprio e testes próprios).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conexao } from './postgres.mjs';
import { trocarStatus, trocarData, trocarResponsaveis, comentar } from '../api/conteudo.js';
import { corpoStatus, corpoComentario, corpoData, corpoResponsaveis } from '../v3/src/regras/corpos.ts';
import { notaDoChecklist, checklistDeQualidade, notaDoContexto, conferenciaDe, notaDaConferenciaVisual, notaDosResponsaveis, destinosDaDecisao, statusQueConclui } from '../v3/src/regras/portoes.ts';

// O mesmo despacho de api/conteudo.js (handler): a ação do corpo escolhe a função e os campos que ela recebe.
const FAZER = {
  status: (sql, quem, c) => trocarStatus(sql, quem, { item: c.item, para: c.para }),
  prazo: (sql, quem, c) => trocarData(sql, quem, { item: c.item, campo: c.acao, data: c.data }),
  veiculacao: (sql, quem, c) => trocarData(sql, quem, { item: c.item, campo: c.acao, data: c.data }),
  responsaveis: (sql, quem, c) => trocarResponsaveis(sql, quem, { item: c.item, pessoas: c.pessoas }),
  comentario: (sql, quem, c) => comentar(sql, quem, { item: c.item, texto: c.texto }),
};
const postar = (sql, corpo) => FAZER[corpo.acao](sql, null, corpo);

test('o despacho deste teste é o mesmo do servidor', () => {
  const api = readFileSync('api/conteudo.js', 'utf8').replace(/\r\n/g, '\n');
  assert.match(api, /trocarStatus\(sql, quem, \{ item, para: corpo\.para \}\)/);
  assert.match(api, /trocarData\(sql, quem, \{ item, campo: acao, data: corpo\.data \}\)/);
  assert.match(api, /trocarResponsaveis\(sql, quem, \{ item, pessoas: corpo\.pessoas \}\)/);
  assert.match(api, /comentar\(sql, quem, \{ item, texto: corpo\.texto \}\)/);
});

const CATALOGO = [['a_fazer', 'A Fazer'], ['em_andamento', 'Em andamento'], ['para_aprovacao', 'Para aprovação'], ['alteracao', 'Alteração'], ['para_agendar', 'Para agendar'], ['agendado', 'Agendado'], ['finalizado', 'Finalizado']];
async function banco(t) {
  const { db, sql } = conexao(); t.after(() => db.close());
  await db.exec(`CREATE TABLE vybe_pessoas(id bigint PRIMARY KEY, monday_user_id text, nome text, email text, ativo boolean DEFAULT true);
    INSERT INTO vybe_pessoas VALUES (1,'71130408','Beatriz','bia@vybe.invalid',true),(2,'68997024','Deivid','deivid@vybe.invalid',true),(3,'80146924','Tainara','tai@vybe.invalid',true);
    CREATE TABLE vybe_conteudos(id bigint PRIMARY KEY, monday_item_id text, board_id bigint, titulo text, formato text, status_chave text, status_em timestamptz,
      prazo date, veiculacao date, grupo_id text, atualizado_em timestamptz, removido_em timestamptz);
    INSERT INTO vybe_conteudos(id, board_id, titulo, formato, status_chave, prazo, veiculacao) VALUES
      (500, 1, 'Feed - Dica rápida', 'Feed', 'para_aprovacao', '2026-12-05', '2026-12-11'),
      (501, 1, 'Reels - Bastidores', 'Reels', 'em_andamento', '2026-12-04', '2026-12-10');
    CREATE TABLE vybe_status(board_id bigint, chave text, rotulo text, monday_index int, PRIMARY KEY(board_id, chave));
    CREATE TABLE vybe_conteudo_eventos(id serial PRIMARY KEY, conteudo_id bigint, tipo text, de text, para text, autor_id bigint, texto text, em timestamptz DEFAULT now());
    CREATE TABLE vybe_conteudo_updates(id serial PRIMARY KEY, conteudo_id bigint, corpo text, autor text, autor_id bigint, editado_em timestamptz, criado_em timestamptz DEFAULT now());
    CREATE TABLE vybe_conteudo_responsaveis(conteudo_id bigint, pessoa_id bigint, ordem int DEFAULT 0, PRIMARY KEY(conteudo_id, pessoa_id));
    INSERT INTO vybe_conteudo_responsaveis VALUES (500, 1, 0), (501, 1, 0);
    CREATE TABLE vybe_conteudo_clientes(conteudo_id bigint, cliente_id bigint);`);
  for (const [chave, rotulo] of CATALOGO) await sql`INSERT INTO vybe_status VALUES (1, ${chave}, ${rotulo}, NULL)`;
  const peca = async (id) => (await sql`SELECT c.status_chave, c.prazo::text AS prazo, c.veiculacao::text AS veiculacao,
    (SELECT array_agg(p.monday_user_id ORDER BY r.ordem) FROM vybe_conteudo_responsaveis r JOIN vybe_pessoas p ON p.id = r.pessoa_id WHERE r.conteudo_id = c.id) AS donos
    FROM vybe_conteudos c WHERE c.id = ${id}`)[0];
  const notas = async (id) => (await sql`SELECT corpo FROM vybe_conteudo_updates WHERE conteudo_id = ${id} ORDER BY id`).map((n) => n.corpo);
  return { sql, peca, notas };
}
const catalogo = CATALOGO.map(([chave, rotulo]) => ({ chave, rotulo }));

test('Aprovar do baralho: grava a nota do checklist e move para "Para agendar"; Desfazer volta', async (t) => {
  const { sql, peca, notas } = await banco(t);
  const d = { formato: 'Feed', status: 'Para aprovação', grupo_id: '' };
  const destino = destinosDaDecisao(d.status, catalogo, null).aprovar;
  assert.equal(destino, 'Para agendar');
  const c = conferenciaDe(d, destino);
  assert.equal(c.tipo, 'qualidade');
  await postar(sql, corpoComentario('vybe:500', c.nota(c.caixas)));
  const r = await postar(sql, corpoStatus('vybe:500', destino));
  // O que a tela lê da resposta: o rótulo de destino, o "depois" (nulo sem automação) e a pendência.
  assert.equal(r.para, 'Para agendar'); assert.equal(r.de, 'Para aprovação'); assert.equal(r.depois, null); assert.equal(r.automacao_pendente, false);
  assert.equal((await peca(500)).status_chave, 'para_agendar');
  const [nota] = await notas(500);
  assert.ok(nota.includes(notaDoChecklist(d, destino, checklistDeQualidade(d)).split('\n')[0]) && nota.includes('Destino: Para agendar') && nota.includes('Dimensões e identidade visual conferidas'));
  // Desfazer: o status de antes, pela mesma porta.
  await postar(sql, corpoStatus('vybe:500', 'Para aprovação'));
  assert.equal((await peca(500)).status_chave, 'para_aprovacao');
});

test('Pedir alteração: nota de contexto, status "Alteração" e os responsáveis escolhidos', async (t) => {
  const { sql, peca, notas } = await banco(t);
  const destino = destinosDaDecisao('Para aprovação', catalogo, null).alterar;
  const texto = notaDoContexto({ de: 'Para aprovação', para: destino, motivo: 'Trocar a imagem', solicitante: 'Paulo', origem: 'WhatsApp', quemFaz: ['Beatriz', 'Deivid'] });
  await postar(sql, corpoComentario('vybe:500', texto));
  await postar(sql, corpoStatus('vybe:500', destino));
  const r = await postar(sql, corpoResponsaveis('vybe:500', ['71130408', '68997024', '71130408']));
  assert.ok(r.para !== undefined);
  const p = await peca(500);
  assert.equal(p.status_chave, 'alteracao');
  assert.deepEqual([...p.donos].sort(), ['68997024', '71130408']);
  assert.ok((await notas(500))[0].includes('Motivo: Trocar a imagem'));
});

test('menu de status e bolinha: conferência visual, concluir pelo status final e destino desconhecido', async (t) => {
  const { sql, peca, notas } = await banco(t);
  await postar(sql, corpoComentario('vybe:501', notaDaConferenciaVisual('Em andamento', 'Para aprovação')));
  await postar(sql, corpoStatus('vybe:501', 'Para aprovação'));
  assert.equal((await peca(501)).status_chave, 'para_aprovacao');
  const fim = statusQueConclui(catalogo);
  const c = conferenciaDe({ formato: 'Reels', status: 'Para aprovação', grupo_id: '' }, fim);
  assert.equal(c.tipo, 'material');
  await postar(sql, corpoComentario('vybe:501', c.nota(c.caixas)));
  assert.equal((await postar(sql, corpoStatus('vybe:501', fim))).para, 'Finalizado');
  assert.equal((await peca(501)).status_chave, 'finalizado');
  assert.equal((await notas(501)).length, 2);
  // Status que o quadro não tem: o servidor recusa com mensagem e nada muda.
  await assert.rejects(postar(sql, corpoStatus('vybe:501', 'Status Que Não Existe')), /Status desconhecido neste board/);
  assert.equal((await peca(501)).status_chave, 'finalizado');
});

test('datas: prazo e veiculação mudam cada uma a sua; a outra fica; Desfazer volta', async (t) => {
  const { sql, peca } = await banco(t);
  const r = await postar(sql, corpoData('vybe:501', 'prazo', '2026-12-08'));
  assert.equal(r.campo, 'prazo'); assert.equal(r.para, '2026-12-08');
  assert.deepEqual(await peca(501).then((p) => [p.prazo, p.veiculacao]), ['2026-12-08', '2026-12-10']);
  await postar(sql, corpoData('vybe:501', 'veiculacao', '2026-12-20'));
  assert.deepEqual(await peca(501).then((p) => [p.prazo, p.veiculacao]), ['2026-12-08', '2026-12-20']);
  await postar(sql, corpoData('vybe:501', 'prazo', '2026-12-04'));
  assert.equal((await peca(501)).prazo, '2026-12-04');
});

test('Quem faz: troca os responsáveis, aceita ficar sem ninguém e registra a nota', async (t) => {
  const { sql, peca, notas } = await banco(t);
  await postar(sql, corpoResponsaveis('vybe:501', ['80146924']));
  assert.deepEqual((await peca(501)).donos, ['80146924']);
  await postar(sql, corpoComentario('vybe:501', notaDosResponsaveis({ antes: ['Beatriz'], depois: ['Tainara'], disciplina: 'Audiovisual', fora: ['Tainara'], quando: '03/12/2026, 15:00:00' })));
  assert.ok((await notas(501))[0].includes('Fora da disciplina: Tainara'));
  await postar(sql, corpoResponsaveis('vybe:501', []));
  assert.equal((await peca(501)).donos, null);
});
