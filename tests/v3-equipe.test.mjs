// A vista Equipe do Painel de trabalho no v3 (v3/src/regras/equipe.ts): as peças do mês, a etapa de cada uma, a carga
// por pessoa, por formato, o cartão do Heitor, a linha do topo e os limites.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../v3/src/regras/equipe.ts';

const MES = '2026-12';
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: 'Redação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '',
  prazo_iso: '2026-11-29', veiculacao_iso: '2026-12-03', responsavel_ids: ['10'], responsaveis: ['Ana Lima'], tem_briefing: true, origem: 'conteudo', ...o });
const carteiraDe = (c) => ({ VOA: 'vinicius', Gonzalez: 'ewerton' }[c] || '');
const pessoas = [{ id: '10', nome: 'Ana Lima' }, { id: '11', nome: 'Beto Sá' }];
const base = [
  peca(),                                                                                   // Ana, a fazer
  peca({ status: 'Finalizado' }),                                                           // Ana, pronta
  peca({ status: 'Em Andamento', responsavel_ids: ['10', '11'], responsaveis: ['Ana Lima', 'Beto Sá'], formato: 'Reels' }), // os dois, em produção
  peca({ status: 'Ag. Captação', responsavel_ids: ['11'], responsaveis: ['Beto Sá'], formato: 'Reels' }),               // Beto, esperando captação
  peca({ status: 'Falta Info', responsavel_ids: [], responsaveis: [], formato: '' }),       // sem dono, a fazer
  peca({ status: 'Agendado', responsavel_ids: ['99'], responsaveis: [] }),                  // dono fora do time
  peca({ veiculacao_iso: '2027-01-05' }),                                                   // outro mês
  peca({ origem: 'solicitacao' }),                                                          // solicitação: fora
  peca({ clientes: ['Gonzalez'], status: 'Aguardo' }),                                      // outra carteira
];

test('as peças do mês: só conteúdo, pela data do modo, na carteira', () => {
  assert.equal(E.pecasDoMes(base, MES, 'veiculacao', 'all', carteiraDe).length, 7);
  assert.equal(E.pecasDoMes(base, MES, 'veiculacao', 'ewerton', carteiraDe).length, 1);
  assert.equal(E.pecasDoMes(base, '2026-11', 'prazo', 'all', carteiraDe).length, 8);
  assert.deepEqual(['Finalizado', 'Aguardo', 'Ag. Captação', 'A Fazer', 'Pode Fazer', 'Nova Demanda', 'Falta D.A', 'Em Andamento', 'Para aprovação', 'Agendado'].map((status) => E.etapaDe(peca({ status }))), ['g', 'c', 'c', 'f', 'f', 'f', 'f', 'p', 'p', 'p']);
});

test('carga por pessoa: dois donos contam nas duas, depois "Outras pessoas" e "Sem responsável"', () => {
  const c = E.cargaPorPessoa(E.pecasDoMes(base, MES, 'veiculacao', 'vinicius', carteiraDe), pessoas, (id) => (id === '10' ? 'Designer' : ''));
  assert.deepEqual(c.linhas.map((l) => [l.nome, l.papel, l.total, l.g, l.p, l.c, l.f, l.tipo]), [['Ana', 'Designer', 3, 1, 1, 0, 1, 'pessoa'], ['Beto', '', 2, 0, 1, 1, 0, 'pessoa'], ['Outras pessoas', 'fora do time do painel', 1, 0, 1, 0, 0, 'fora'], ['Sem responsável', 'ninguém pegou ainda', 1, 0, 0, 0, 1, 'sem']]);
  assert.deepEqual([c.total, c.comDono, E.cabecaDaCarga(c.comDono), E.cabecaDaCarga(1), E.falaDaBarra(c.linhas[0]), E.prontasDaLinha(c.linhas[0]), E.prontasDaLinha(c.linhas[1])], [6, 5, 'Carga por pessoa · 5 peças com dono', 'Carga por pessoa · 1 peça com dono', '1 prontas, 1 em produção, 0 esperando captação e 1 a fazer', '1 pronta', '0 prontas']);
  assert.deepEqual(c.linhas.map(E.dicaDaLinha), ['Ver a semana só com as peças de Ana', 'Ver a semana só com as peças de Beto', 'Peças com responsável que não está no time do painel', 'Ver na semana só as peças sem responsável']);
  assert.equal(E.ETAPAS.map(([, nome]) => nome).join(' · '), 'prontas · em produção · esperando captação · a fazer');
});

test('por formato, o cartão do Heitor, a linha do topo e os limites', () => {
  const itens = E.pecasDoMes(base, MES, 'veiculacao', 'vinicius', carteiraDe), c = E.cargaPorPessoa(itens, pessoas);
  assert.deepEqual(E.porFormato(itens).map((f) => [f.formato, f.n, f.pct, f.altura]), [['Card', 3, 50, 1], ['Reels', 2, 33, 0.67], ['Sem formato', 1, 17, 0.33]]);
  assert.deepEqual([E.porFormato(itens)[0].fala, E.cabecaDoFormato(6), E.cabecaDoFormato(1), E.porFormato([])], ['Card: 3 peças, 50% do total', 'Por formato · 6 peças no mês', 'Por formato · 1 peça no mês', []]);
  assert.deepEqual(E.laranja(c, MES, true), { quem: 'Heitor · sem dono', numero: 1, titulo: 'peça do mês sem responsável', apoio: 'É 1 a fazer. Distribuir agora alivia as próximas semanas.', botoes: [['coordenacao', 'Distribuir'], ['semDono', 'Ver a sem dono']] });
  assert.deepEqual(E.laranja(c, MES, false).botoes, [['semDono', 'Ver a sem dono']]);
  const semSemDono = E.cargaPorPessoa(itens.filter((d) => d.responsavel_ids.length), pessoas), vazio = E.cargaPorPessoa([], pessoas);
  assert.deepEqual([E.laranja(semSemDono, MES, true), E.laranja(vazio, MES, false)], [{ quem: 'Heitor · a carga do mês', numero: 5, titulo: 'peças com responsável em dezembro', apoio: 'Nenhuma peça sem responsável.', botoes: [['coordenacao', 'Abrir a Coordenação']] }, { quem: 'Heitor · a carga do mês', numero: null, titulo: 'Nenhuma peça no mês', apoio: '', botoes: [] }]);
  assert.deepEqual([E.linhaDoTopo(c, MES), E.linhaDoTopo(semSemDono, MES)], ['carga da equipe em dezembro · 6 peças · 1 ainda sem responsável', 'carga da equipe em dezembro · 5 peças']);
  assert.deepEqual(E.limites([{ id: '10', pontos: 7.25, limite: 14, pct: 52 }, { id: '11', pontos: 30, limite: 24, pct: 125 }, { id: '12', nome: 'Caio Reis', pontos: 12, limite: 14, pct: 86 }], (id) => pessoas.find((p) => p.id === id)?.nome || ''),
    [{ id: '11', nome: 'Beto', texto: '30 / 24', pct: 125, tom: 'perigo', dica: 'Beto: 30 de 24 pontos na semana (125%)' }, { id: '12', nome: 'Caio', texto: '12 / 14', pct: 86, tom: 'ajuste', dica: 'Caio: 12 de 14 pontos na semana (86%)' }, { id: '10', nome: 'Ana', texto: '7,3 / 14', pct: 52, tom: '', dica: 'Ana: 7,3 de 14 pontos na semana (52%)' }]);
});
