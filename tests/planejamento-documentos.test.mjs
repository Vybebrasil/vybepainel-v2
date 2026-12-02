// Documentos do mês na tela Planejamentos e apagar o planejamento (Paulo, 02/12/2026: "aqui devia eu poder apagar o
// planejamento..ou adicionar mais documentos no mes..como o doc de conteudos").
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conexao } from './postgres.mjs';
import * as P from '../server/planejamentos.js';
import * as D from '../server/planejamento-documentos.js';

async function banco(t) {
  const { db, sql } = conexao(); t.after(() => db.close());
  await db.exec(`CREATE TABLE vybe_pessoas(id bigint PRIMARY KEY,nome text,ativo boolean DEFAULT true);
  INSERT INTO vybe_pessoas VALUES(1,'Paulo',true),(3,'Vinícius',true),(24,'Ewerton',true);
  CREATE TABLE vybe_clientes(id bigint PRIMARY KEY,nome text,ativo boolean DEFAULT true,email text,responsavel text,segmento text,nao_e_cliente boolean DEFAULT false);
  INSERT INTO vybe_clientes(id,nome) VALUES(10,'Serra Grande'),(11,'Academia Lions');
  CREATE TABLE vybe_cliente_pessoas(cliente_id bigint,pessoa_id bigint,ordem int DEFAULT 0);
  INSERT INTO vybe_cliente_pessoas VALUES(10,3,0);
  CREATE TABLE vybe_conteudos(id bigint PRIMARY KEY,board_id bigint,titulo text,status_chave text,prazo date,briefing text,removido_em timestamptz,monday_item_id text);
  CREATE TABLE vybe_status(board_id bigint,chave text,rotulo text,final boolean DEFAULT false);
  CREATE TABLE vybe_conteudo_clientes(conteudo_id bigint,cliente_id bigint);
  CREATE TABLE vybe_conteudo_responsaveis(conteudo_id bigint,pessoa_id bigint,ordem int DEFAULT 0);`);
  await db.exec(readFileSync('migrations/2026-10-20-planejamentos.sql', 'utf8'));
  return { db, sql };
}
const admin = { id: 1, admin: true }, head = { id: 3 }, outro = { id: 24 };

test('documentos do mês: link e arquivo por cliente e mês; só quem edita o cliente mexe; tirar não apaga no Drive', async (t) => {
  const { sql } = await banco(t);
  const vazio = await D.documentosDoMes(sql, { mes: '2026-12' });
  assert.deepEqual(vazio, { mes: '2026-12', documentos: {} });

  const doc = await D.adicionarLink(sql, head, { cliente_id: '10', mes: '2026-12', url: 'https://docs.google.com/document/d/abc/edit' });
  assert.equal(doc.nome, 'Documento Google', 'sem nome, o tipo do link');
  assert.equal(doc.mes, '2026-12');
  await assert.rejects(D.adicionarLink(sql, outro, { cliente_id: '10', mes: '2026-12', url: 'https://x.example' }), /head do cliente/);
  await assert.rejects(D.adicionarLink(sql, head, { cliente_id: '10', mes: '2026-12', url: 'http://inseguro.example' }), /https/);
  await assert.rejects(D.adicionarLink(sql, head, { cliente_id: '10', mes: '2026-12', url: 'javascript:alert(1)' }), /https/);
  await assert.rejects(D.adicionarLink(sql, head, { cliente_id: '10', mes: 'dezembro', url: 'https://x.example' }), /AAAA-MM/);
  await D.adicionarLink(sql, admin, { cliente_id: '11', mes: '2026-12', url: 'https://www.notion.so/pagina', nome: '  Doc de conteúdos  ' });
  await D.adicionarLink(sql, admin, { cliente_id: '11', mes: '2027-01', url: 'https://drive.google.com/drive/folders/xyz' });

  let enviado = null;
  const enviar = async (a) => { enviado = a; return { id: 'drv1', link: 'https://drive.google.com/file/d/drv1/view' }; };
  const arq = await D.adicionarArquivo(sql, head, { cliente_id: '10', mes: '2026-12', nome: 'roteiros.pdf', mime: 'application/pdf', conteudo: Buffer.from('%PDF').toString('base64') }, enviar);
  assert.equal(arq.tipo, 'arquivo');
  assert.equal(enviado.cliente, 'Serra Grande', 'vai para a pasta do cliente');
  assert.equal(enviado.mes, '2026-12-01');
  await assert.rejects(D.adicionarArquivo(sql, head, { cliente_id: '10', mes: '2026-12', nome: 'x.exe', mime: 'application/x-msdownload', conteudo: 'AA==' }, enviar), /PDF, Word/);
  const grande = Buffer.alloc(D.DOC_LIMITE_BYTES + 1024).toString('base64');
  await assert.rejects(D.adicionarArquivo(sql, head, { cliente_id: '10', mes: '2026-12', nome: 'g.pdf', mime: 'application/pdf', conteudo: grande }, enviar), /3 MB/);

  const dez = await D.documentosDoMes(sql, { mes: '2026-12' });
  assert.deepEqual(Object.keys(dez.documentos).sort(), ['10', '11']);
  assert.deepEqual(dez.documentos['10'].map((d) => d.nome), ['Documento Google', 'roteiros.pdf']);
  assert.equal(dez.documentos['11'][0].nome, 'Doc de conteúdos');
  assert.equal(dez.documentos['10'][0].autor, 'Vinícius');
  assert.equal((await D.documentosDoMes(sql, { mes: '2027-01' })).documentos['11'][0].nome, 'Pasta do Drive');

  await assert.rejects(D.tirarDocumento(sql, outro, { id: doc.id }), /head do cliente/);
  await D.tirarDocumento(sql, head, { id: doc.id });
  assert.deepEqual((await D.documentosDoMes(sql, { mes: '2026-12' })).documentos['10'].map((d) => d.nome), ['roteiros.pdf']);
  await assert.rejects(D.tirarDocumento(sql, head, { id: doc.id }), /não encontrado/);
});

test('apagar o planejamento: arquiva, some da operação, o link do cliente deixa de valer e o mês fica livre', async (t) => {
  const { sql } = await banco(t);
  const p = await P.criarNoPainel(sql, head, { clienteId: '10', mes: '2026-12', titulo: 'Dezembro', conteudo: { pecas: [{ data: '2026-12-05', formato: 'Card', tema: 'Natal' }] } });
  await sql`UPDATE vybe_planejamentos SET link_hash='abc', estado='enviado' WHERE id=${p.id}`;
  await assert.rejects(P.mudarEstadoInterno(sql, outro, { id: p.id, estado: 'arquivado' }), /head do cliente/);
  await P.mudarEstadoInterno(sql, head, { id: p.id, estado: 'arquivado' });
  const [x] = await sql`SELECT estado,link_hash FROM vybe_planejamentos WHERE id=${p.id}`;
  assert.equal(x.estado, 'arquivado');
  assert.equal(x.link_hash, null, 'o link que o cliente recebeu não abre mais');
  const postos = await P.postosDaOperacao(sql, head);
  assert.equal(postos.find((q) => q.cliente_id === '10').planejamento, null);
  const novo = await P.criarNoPainel(sql, head, { clienteId: '10', mes: '2026-12', titulo: 'Dezembro de novo', conteudo: {} });
  assert.ok(novo.id && novo.id !== p.id, 'o mês ficou livre para outro planejamento');
});
