// Gestão › Performance no v3 (v3/src/regras/performance.ts sobre o motor VybePerformance.calcular).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../v3/src/regras/performance.ts';

const HOJE = '2026-12-10'; let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'Alfa', clientes: ['Alfa'], formato: 'Card', grupo: 'Criação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '#888', prazo_iso: '', veiculacao_iso: '2026-12-20', responsavel_ids: ['10'], responsaveis: ['Bia Souza'], tem_briefing: true, origem: 'conteudo', criado_em: '2026-12-01T10:00:00Z', status_updated_at: '2026-12-09T10:00:00Z', ...o });
const PECAS = [peca({ id: 'vybe:a1', nome: 'Atrasada', veiculacao_iso: '2026-12-05', cliente: 'Beta', clientes: ['Beta'] }), peca({ id: 'vybe:a2', nome: 'Aberta em dia' }), peca({ id: 'vybe:s1', nome: 'Sem dono', responsavel_ids: [], responsaveis: [], status: 'Em andamento', status_chave: 'em_andamento' }),
  peca({ id: 'vybe:e1', nome: 'Entregue no prazo', status: 'Finalizado', status_chave: 'finalizado', veiculacao_iso: '2026-12-09', status_updated_at: '2026-12-08T12:00:00Z' }), peca({ id: 'vybe:e2', nome: 'Entregue depois', status: 'Finalizado', status_chave: 'finalizado', veiculacao_iso: '2026-12-02', status_updated_at: '2026-12-04T12:00:00Z', formato: 'Reels' }),
  peca({ id: 'vybe:e0', nome: 'Entregue antiga', status: 'Finalizado', status_chave: 'finalizado', veiculacao_iso: '2026-10-02', status_updated_at: '2026-10-01T12:00:00Z', criado_em: '2026-09-20T10:00:00Z' }), peca({ id: 'vybe:b1', nome: 'Sem briefing', tem_briefing: false }),
  peca({ id: 'sol:1', nome: 'Solicitação', origem: 'solicitacao', veiculacao_iso: '', prazo_iso: '2026-12-01', conclusao_iso: '2026-12-01', status: 'A Fazer' })];
const X = P.calcular(PECAS, [{ id: '10', nome: 'Bia Souza' }], HOJE, 30), nomes = (l) => l.itens.map((i) => i.nome);

test('performance: os números, as etapas e o que pede ação', () => {
  assert.deepEqual([P.diasValidos('90'), P.diasValidos(12), P.nomeDoPeriodo(180), X.dias, X.total.entregues, X.total.abertas, X.total.atrasadas, /^a operação inteira · últimos 30 dias · conta das \d\d:\d\d$/.test(P.frase(X, new Date())), P.AJUDA.length], [90, 30, '6 meses', 30, 2, 4, 1, true, 4]);
  assert.deepEqual(P.numeros(X).map((x) => [x.rotulo, x.valor + (x.de || ''), x.tom, x.lista || '']), [['Abertas', '4', '', 'total|abertas'], ['Atrasadas', '1', 'perigo', 'total|atrasadas'], ['Em alteração', '0', '', ''], ['Sem responsável', '1/4', 'perigo', 'proc|semResponsavel']]);
  assert.deepEqual([P.numeros(X)[1].sub, P.numeros(X)[3].sub, P.numeros(P.calcular([], [], HOJE, 30)).map((x) => [x.valor, x.sub, x.lista])], ['25% da fila', 'ninguém vai fazer esta', [['0', 'nenhuma parada há 3 dias ou mais', undefined], ['0', 'fila vazia', undefined], ['0', 'retrabalho na fila', undefined], ['0', 'fila vazia', undefined]]]);
  const E = P.etapas(X, false, '');
  assert.deepEqual([E.linhas.map((l) => [l.status, l.qtd, l.atrasoTexto, l.escolhida]), E.mais, E.pe.titulo.startsWith('Em Pode Fazer, por cliente'), E.pe.clientes.map((c) => [c.cliente, c.texto]), E.pe.botao, E.pe.lista, E.vazio, P.etapas(P.calcular([], [], HOJE, 30), false, '').vazio],
    [[['Pode Fazer', 3, '1 atrasada', true], ['Em andamento', 1, 'em dia', false]], '', true, [['Beta', '1, a mais antiga há 5 dias']], 'abrir a atrasada', 'etapaAtr|Pode Fazer', '', 'Nenhuma peça aberta. As etapas aparecem aqui quando houver peça na fila.']);
  const A = P.pedeAcao(X);
  assert.deepEqual([A.linhas.map((l) => [l.titulo, l.n, l.tom, l.botao, l.lista]), A.linhas.find((l) => l.chave === 'atrasadas').apoio, A.zerados, A.saber.map((s) => [s.titulo, s.n])],
    [[['Sem responsável', 1, 'perigo', 'Ver quais', 'proc|semResponsavel'], ['Solicitações vencidas', 1, 'perigo', 'Ver quais', 'proc|solicitacoesVencidas'], ['Atrasadas', 1, 'perigo', 'Abrir a atrasada', 'total|atrasadas'], ['Sem briefing', 1, 'alerta', 'Ver quais', 'proc|semBriefing']], '1 em Pode Fazer', 'Zerados: captações a agendar, sem data, esquecidas.', [['Solicitações abertas', 1]]]);
});

test('performance: entregas, o Heitor, as tabelas e as listas', () => {
  const G = P.entregas(X), G7 = P.entregas(P.calcular(PECAS, [], HOJE, 7)), G0 = P.entregas(P.calcular([PECAS[1]], [], HOJE, 90));
  assert.deepEqual([G.trocar, G.grafico.series.map((s) => [s.nome, s.valores.reduce((a, b) => a + b, 0)]), G.grafico.rotulos.length, G.vazio, G.nota.startsWith('Na primeira semana'), G.pe.map((p) => [p.rotulo, p.lista]), G7.grafico, G7.vazio, G0.vazio, G0.trocar.texto],
    [{ dias: 90, texto: 'ver 3 meses' }, [['Entregues', 2], ['Cadastradas', 6]], 5, '', true, [['2 entregues', 'total|entregues'], ['50% no prazo', ''], ['5 d até a entrega', '']], null, 'Em 7 dias não há semanas para comparar. O gráfico aparece a partir de 30 dias.', 'Nenhuma entrega registrada em 3 meses. Com entregas, aparece aqui o gráfico de entregues e cadastradas por semana.', 'ver 6 meses']);
  const H = P.heitor(X), Hd = P.heitor(P.calcular([PECAS[2], PECAS[0]], [], HOJE, 30)), Hv = P.heitor(P.calcular([], [], HOJE, 30));
  assert.deepEqual([H, [Hd.rotulo, Hd.numero, Hd.frase, Hd.botao, Hd.lista], [Hv.numero, Hv.frase, Hv.botao], P.LEITURAS.length], [{ rotulo: 'Heitor · onde trava', numero: '3', frase: 'peças em Pode Fazer', apoio: 'É a etapa que mais pesa na fila (quantidade e tempo parada). 1 delas já está atrasada.', botao: 'Ver a peça sem dono', lista: 'proc|semResponsavel' },
    ['Heitor · distribuição', '1', 'peça sem responsável', 'Ver a peça sem dono', 'proc|semResponsavel'], ['', 'Nenhuma peça aberta agora', ''], 6]);
  const T = P.tabelas(X);
  assert.deepEqual([T.numeros.map((x) => [x.rotulo, x.valor, x.sub, x.tom]), T.semanas.series.map((s) => s.nome), T.departamentos.map((d) => [d.nome, d.valor, d.sub]), T.formatos.map((f) => f.nome).sort(), T.tabelas.map((t) => [t.titulo, t.coluna, t.linhas.length]), T.tabelas[1].linhas[0], T.tabelas[2].linhas[0].nome],
    [[['Entregues', '2', 'nos últimos 30 dias', ''], ['No prazo do cliente', '50%', '1 no prazo · 1 depois da data', 'alerta'], ['Tempo de entrega', '5 d', 'mediana do cadastro à entrega', '']], ['No prazo', 'Depois da data', 'Cadastradas'], [['Criação', '2 entregues · 4 abertas', '1 atrasada']], ['Card', 'Reels'], [['Departamentos', 'Departamento', 1], ['Operacionais', 'Pessoa', 1], ['Clientes', 'Cliente', 2]],
      { nome: 'Bia Souza', entregues: 2, noPrazo: '50%', tempo: '5 d', abertas: 3, atrasadas: 1, paradas: 0, alteracao: 0, chave: 'pessoas|Bia Souza' }, 'Beta']);
  const l = (k) => P.lista(k, X, PECAS);
  assert.deepEqual([nomes(l('total|atrasadas')), l('total|entregues').apoio, nomes(l('total|entregues')).sort(), nomes(l('proc|semResponsavel')), nomes(l('proc|solicitacoesVencidas')), l('etapa|Pode Fazer').itens.length, nomes(l('etapaAtr|Pode Fazer')), l('clientes|Beta|atrasadas').titulo, nomes(l('pessoas|Bia Souza|entregues')).length, l('grupos|Criação|abertas').itens.length, l('xx'), l('etapa|Nada'), l('pessoas|Ninguém|abertas')],
    [['Atrasada'], 'últimos 30 dias', ['Entregue depois', 'Entregue no prazo'], ['Sem dono'], ['Solicitação'], 3, ['Atrasada'], 'Beta: atrasadas', 2, 4, null, null, null]);
});
