// "O time aguenta?" no v3 (v3/src/regras/cargaDoTime.ts sobre shared/comercial-calculos.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../v3/src/regras/cargaDoTime.ts';

const CAP = { capacidades: { criacao: 10, atendimento: 4, producao: 0 }, pessoas: [{ id: '1', cargo: 'criacao' }, { id: '2', monday_user_id: '22', cargo: 'criacao' }, { id: '3', cargo: 'atendimento' }] };
const d = (status, ...ids) => ({ status, responsavel_ids: ids });
const PECAS = [d('A Fazer', '1'), d('Fazendo', '1', '22'), d('Em correção', '2'), d('Finalizado', '1'), d('A Fazer', '3'), d('A Fazer', '99'), d('A Fazer', '1'), d('A Fazer', '1'), d('A Fazer', '1'), d('A Fazer', '1')];

test('carga do time: a carga atual por cargo, o acréscimo de uma venda e o veredito', () => {
  const V = T.timeAguenta(CAP, PECAS);
  assert.deepEqual([V.configurado, V.rotulo, V.tom, V.semCarga, V.semCargo], [true, 'Cabe', 'pronto', false, 1]);
  assert.deepEqual(V.cargos.map((c) => [c.nome, c.atual, c.capacidade, c.barra, c.rotulo, c.texto]), [['Criação', 8, 10, 80, 'Cabe', '8 / 10'], ['Atendimento', 1, 4, 25, 'Cabe', '1 / 4']]);
  const mais = T.timeAguenta(CAP, PECAS, { criacao: 2, producao: 1 });
  assert.deepEqual([mais.rotulo, mais.tom, mais.cargos.map((c) => [c.nome, c.rotulo, c.tom, c.texto])], ['Estoura', 'perigo', [['Criação', 'Aperta', 'alerta', '8 + 2 / 10'], ['Atendimento', 'Cabe', 'pronto', '1 / 4'], ['Produção', 'Estoura', 'perigo', '0 + 1 / sem capacidade']]]);
  assert.deepEqual([T.timeAguenta(CAP, PECAS, { criacao: 2 }).rotulo, T.timeAguenta(CAP, PECAS, { criacao: 3 }).rotulo, T.timeAguenta(CAP, PECAS, { atendimento: 1 }).rotulo], ['Aperta', 'Estoura', 'Cabe']);
  const sem = T.timeAguenta(CAP, null, { criacao: 2 }); assert.deepEqual([sem.semCarga, sem.rotulo, sem.cargos[0].texto], [true, 'Cabe', '0 + 2 / 10']);
  assert.deepEqual([T.configurada(CAP), T.configurada({ capacidades: {} }), T.configurada(null), T.timeAguenta(null, PECAS).configurado], [true, false, false, false]);
  assert.deepEqual(T.cargaDosItens([{ carga: { criacao: 8, atendimento: 1 }, quantidade: 2 }, { carga: { criacao: 1 } }]), { criacao: 17, atendimento: 2 });
  const estourado = T.timeAguenta(CAP, PECAS, { criacao: 5 }), c = T.maisApertado(estourado);
  assert.deepEqual([c.nome, T.passa(c), T.passa(V.cargos[0]), T.maisApertado(T.timeAguenta(null, PECAS))], ['Criação', 'passa 3', 'cabe', null]);
});
