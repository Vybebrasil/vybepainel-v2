// O mês fechado não aceita lançamento novo: nem à mão, nem pela proposta do Vorcaro, até um dono reabrir.
// SAFE: dados INVENTADOS, PGlite em memória.
import test from 'node:test';
import assert from 'node:assert/strict';
import { conexao } from './postgres.mjs';
import { escreverFinanceiro, lerFinanceiro } from '../server/financeiro.js';

const paulo = { tipo: 'sessao', pessoa: { id: 1, nome: 'Dono Ficticio', dono: true } };
const CSV = ['AGENCIA;"0000";CONTA;"00000"', '', 'Data;Histórico;Documento;Valor (R$);Saldo (R$)',
  '"12/10/2026";"Pix Enviado Posto Ficticio";"";"-150,00";"850,00"',
  '"10/10/2026";"Pix Recebido Cliente Ficticio";"";"1.000,00";"1.000,00"'].join('\r\n');
const nota = (id, data, valor = 150) => ({ id, id_externo: id, origem: 'whatsapp', autor: 'Dono Ficticio', texto: 'Posto', anexo: 'mensagem', tipo: 'saida', valor, data,
  categoria: 'combustivel', cliente_id: '', cliente_nome: '', quem: '', status: 'pago', forma: '', recebido_em: '2026-11-03T12:00:00.000Z', estado: 'pendente', transacao_id: '', decidido_por: '' });

test('mês fechado recusa lançar à mão, lançar proposta e juntar proposta; aberto e reaberto aceitam', async (t) => {
  const { db, sql } = conexao(); t.after(() => db.close());
  await db.exec(`CREATE TABLE vybe_pessoas (id bigint PRIMARY KEY, nome text, ativo boolean DEFAULT true);
    INSERT INTO vybe_pessoas (id, nome) VALUES (1,'Dono Ficticio');
    CREATE TABLE vybe_clientes (id bigint PRIMARY KEY, nome text, ativo boolean DEFAULT true, nao_e_cliente boolean DEFAULT false);
    CREATE TABLE vybe_carteira_config (chave text PRIMARY KEY CHECK (chave ~ '^[a-z_]{1,40}$'), valor jsonb NOT NULL, atualizado_em timestamptz NOT NULL DEFAULT now(), atualizado_por bigint REFERENCES vybe_pessoas(id));`);
  const ir = (b) => escreverFinanceiro(sql, paulo, b);
  const ler = () => lerFinanceiro(sql, paulo, {}, { hoje: '2026-11-15' });
  const fechado = { status: 409, message: /10\/2026 está fechado/ };
  const mao = (data) => ir({ acao: 'lancar_mao', lancamento: { tipo: 'saida', valor: 40, data, categoria: 'alimentacao', texto: 'Lanche' }, fixo: { repete: true } });

  await ir({ acao: 'importar', csv: CSV });
  // A chave das propostas é descoberta gravando uma de verdade, para não repetir o nome dela aqui.
  await ir({ acao: 'lancar_mao', lancamento: { tipo: 'saida', valor: 1, data: '2026-11-01', categoria: 'alimentacao', texto: 'x' } });
  const [cfg] = await sql`SELECT chave, valor FROM vybe_carteira_config WHERE valor ? 'propostas'`;
  const propostas = [nota('p1', '2026-10-20'), nota('p2', '2026-10-12'), nota('p3', '2026-10-21'), nota('p4', '2026-11-02')];
  await sql`UPDATE vybe_carteira_config SET valor = ${JSON.stringify({ propostas })}::jsonb WHERE chave = ${cfg.chave}`;
  await ir({ acao: 'fechar_mes', mes: '2026-10' });

  const antes = await ler(), doBanco = antes.transacoes.find((x) => x.banco.data === '2026-10-12');
  await assert.rejects(mao('2026-10-15'), fechado);
  await assert.rejects(ir({ acao: 'proposta_lancar', id: 'p1' }), fechado);
  await assert.rejects(ir({ acao: 'proposta_lancar', id: 'p4', mudanca: { data: '2026-10-30' } }), fechado, 'mudar a data para o mês fechado também não passa');
  await assert.rejects(ir({ acao: 'proposta_juntar', id: 'p2', transacao_id: doBanco.id }), fechado);
  const depois = await ler();
  assert.equal(depois.transacoes.length, antes.transacoes.length, 'nada entrou no extrato');
  assert.equal(depois.fixos.length, antes.fixos.length, 'nem a conta fixa ficou pela metade');

  await ir({ acao: 'proposta_descartar', id: 'p3' }); // descartar não mexe no mês
  await mao('2026-11-05');
  await ir({ acao: 'proposta_lancar', id: 'p4' });
  await ir({ acao: 'reabrir_mes', mes: '2026-10', motivo: 'Faltou uma nota.' });
  await mao('2026-10-15');
  await ir({ acao: 'proposta_lancar', id: 'p1' });
  await ir({ acao: 'proposta_juntar', id: 'p2', transacao_id: doBanco.id });
  assert.equal((await ler()).transacoes.length, antes.transacoes.length + 4);
});
