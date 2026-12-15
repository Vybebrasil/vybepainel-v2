// A Mesa de comando e o Modo Reunião do Painel de trabalho (v3/src/regras/mesa.ts), regra a regra do inventário
// v3/inventario/mesa-e-reuniao.md, com os acidentes corrigidos.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../v3/src/regras/mesa.ts';
import { comRisco } from '../v3/src/regras/risco.ts';
import { PESSOAS as P } from '../v3/src/regras/equipes.ts';

const HOJE = '2026-12-03';
let n = 0;
const peca = (o = {}) => ({ id: String(++n), nome: `Peça ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: 'Criação', grupo_id: 'g', status: 'A Fazer', status_chave: 'a_fazer', status_color: '',
  prazo_iso: '2026-12-20', veiculacao_iso: '2026-12-22', responsavel_ids: [P.BEATRIZ], responsaveis: ['Beatriz Souza'], tem_briefing: true, origem: 'conteudo', ...o });
const PESSOAS = [{ id: P.RERISTON, nome: 'Reriston Lima' }, { id: P.DEIVID, nome: 'Deivid Alves' }, { id: P.BEATRIZ, nome: 'Beatriz Souza' }, { id: P.TAINARA, nome: 'Tainara Reis' }];
const nomeDe = (id) => PESSOAS.find((p) => p.id === id)?.nome || '';
const carteiraDe = (c) => (c === 'VOA' ? 'vinicius' : 'ewerton');
const TODOS = { carteira: 'all', pessoas: [] };

test('escopo: conteúdo aberto do mês de hoje e vencidas recentes, na carteira e das pessoas', () => {
  const l = [peca(), peca({ status: 'Finalizado' }), peca({ origem: 'solicitacao' }), peca({ prazo_iso: '2026-11-20' }), peca({ prazo_iso: '2026-10-01' }), peca({ prazo_iso: '2027-01-05' }),
    peca({ prazo_iso: '', veiculacao_iso: '' }), peca({ cliente: 'Zeta', clientes: ['Zeta'] }), peca({ responsavel_ids: [P.DEIVID] })];
  assert.deepEqual(M.escopo(l, TODOS, carteiraDe, HOJE).map((d) => d.id), [l[0].id, l[3].id, l[7].id, l[8].id]);
  assert.deepEqual(M.escopo(l, { carteira: 'vinicius', pessoas: [P.DEIVID] }, carteiraDe, HOJE).map((d) => d.id), [l[8].id]);
  assert.deepEqual([M.contexto(TODOS, PESSOAS), M.contexto({ carteira: 'vinicius', pessoas: [P.DEIVID, P.BEATRIZ] }, PESSOAS, 'Vinícius')], ['Toda a operação', 'Deivid + Beatriz · carteira Vinícius']);
  assert.deepEqual(['Finalizado', 'feito', 'Concluído', 'Agendado'].map((status) => M.pronta({ status })), [true, true, true, false]);
});

test('mesa: cada peça numa lista só, o número de cada aba é o da lista e o contador não repete', () => {
  const l = comRisco([
    peca({ nome: 'vencida do cliente', status: 'Falta Info', prazo_iso: '2026-12-01' }),   // crítica e externa: fica em Resolver hoje, com Copiar
    peca({ nome: 'de hoje', prazo_iso: HOJE }),                                             // alta
    peca({ nome: 'aprovação', status: 'Para aprovação' }),                                  // externa
    peca({ nome: 'sem dono', responsavel_ids: [], responsaveis: [] }),                      // ajuste interno
    peca({ nome: 'interno', status: 'Ag. Interno' }),                                       // ajuste interno e bloqueio
    peca({ nome: 'off', status: 'Falta OFF' }),                                             // só bloqueio
    peca({ nome: 'da foto', grupo: 'Produção (Foto e Vídeo)' }),                            // ajuste interno pelo grupo
    peca({ nome: 'tranquila' }),
  ], HOJE);
  const m = M.mesa(l, nomeDe), nomes = (x) => x.map((e) => e.d.nome);
  assert.deepEqual(nomes(m.listas.critical), ['vencida do cliente', 'de hoje']);
  assert.deepEqual([m.listas.critical[0].copia, m.listas.critical[1].copia], [true, false]);
  assert.match(m.listas.critical[0].proximo, /^Solicitar as informações ou materiais pendentes — /);
  assert.deepEqual(nomes(m.listas.external), ['aprovação']);
  assert.deepEqual(nomes(m.listas.internal).sort(), ['da foto', 'interno', 'sem dono']);
  assert.equal(m.listas.internal.find((e) => e.d.nome === 'sem dono').proximo, 'Corrigir cadastro: Sem responsável');
  assert.deepEqual(nomes(m.listas.blockers).sort(), ['interno', 'off', 'vencida do cliente']);
  assert.deepEqual(m.contagem, { critical: 2, blockers: 3, external: 1, internal: 3, capacity: 0 });
  assert.equal(m.alertas, 7); // todas menos a tranquila, cada uma uma vez
  assert.equal(m.prioridade.d.nome, 'vencida do cliente');
  assert.deepEqual(m.sinais.map((s) => [s.chave, s.n, s.aba]), [['risk', 2, 'critical'], ['external', 2, 'external'], ['sla', 1, 'critical'], ['owner', 1, 'internal']]);
  assert.deepEqual(nomes(m.listasDosSinais.external), ['vencida do cliente', 'aprovação']);
  // sem crítica, externa nem ajuste, o bloqueio vira a decisão (antes dizia "Operação estável")
  assert.equal(M.mesa(comRisco([peca({ nome: 'off', status: 'Falta OFF' })], HOJE), nomeDe).prioridade.d.nome, 'off');
  assert.equal(M.mesa(comRisco([peca()], HOJE), nomeDe).prioridade, null);
  // "Para agendar" com a data vencida entra no SLA em atenção
  assert.equal(M.mesa(comRisco([peca({ status: 'Para agendar', prazo_iso: '2026-12-01', veiculacao_iso: '2026-12-01', responsavel_ids: [P.TAINARA] })], HOJE), nomeDe).sinais.find((s) => s.chave === 'sla').n, 1);
});

test('mesa: dono da ação, severidade, selo, falha de cadastro e textos', () => {
  const dono = (o) => { const a = M.donoDaAcao(peca(o), nomeDe); return `${a.dono}|${a.origem}|${a.acao}`; };
  assert.deepEqual([dono({ responsavel_ids: [], responsaveis: [] }), dono({ status: 'Aguardo' }), dono({ status: 'Para aprovação' }), dono({ status: 'Falta D.A' }), dono({ status: 'Alteração' }), dono({ status: 'Ag. Interno' }),
    dono({ status: 'Cap. Agendada' }), dono({ status: 'Falta OFF' }), dono({ status: 'Em Andamento' }), dono({})],
  ['Operação|cadastro|atribuir um responsável antes de seguir', 'Atendimento / Cliente|cliente|cobrar o retorno ou material pendente', 'Atendimento / Cliente|cliente|pedir a aprovação do cliente', 'Deivid · D.A.|direção|definir a direção visual necessária',
    'Beatriz Souza|revisão|alinhar o ajuste e devolver o próximo passo', 'Operação|interno|definir quem valida e liberar a próxima etapa', 'Beatriz Souza|captação|confirmar a captação e o material', 'Beatriz Souza|áudio|providenciar o OFF para seguir',
    'Beatriz Souza|execução|registrar avanço ou sinalizar uma trava', 'Beatriz Souza|execução|confirmar início e proteger o prazo']);
  const [vencida, deHoje, calma] = comRisco([peca({ prazo_iso: '2026-12-01' }), peca({ prazo_iso: HOJE }), peca()], HOJE);
  assert.deepEqual([M.severidade(vencida), M.severidade(deHoje), M.severidade(calma)], ['escalar', 'ação hoje', 'informativo']);
  assert.deepEqual([M.selo(vencida).sinal, M.selo(vencida).texto, M.selo(deHoje).sinal, M.selo(deHoje).texto, M.selo(calma)], ['⚑', 'vencido', '!', 'hoje', null]);
  assert.deepEqual(M.acaoDaLinha(vencida, nomeDe), { texto: 'escalar para Beatriz Souza', dica: 'Próxima ação: confirmar início e proteger o prazo' });
  assert.deepEqual([M.falhaDeCadastro(peca({ responsavel_ids: [] })), M.falhaDeCadastro(peca({ status: 'Falta D.A', responsavel_ids: [P.TAINARA] })), M.falhaDeCadastro(peca({ status: 'Agendado' })),
    M.falhaDeCadastro(peca({ formato: 'Motion' })), M.falhaDeCadastro(peca({ formato: 'Motion', responsavel_ids: [P.RERISTON] })), M.falhaDeCadastro(peca())],
  ['Sem responsável', 'Falta D.A fora do design', 'Publicação sem responsável elegível', 'Motion fora da edição', '', '']);
  assert.equal(M.lembrete(peca({ nome: 'Card de Natal', status: 'Falta Info' })), 'Olá! Para avançarmos com “Card de Natal”, da VOA, precisamos de as informações ou materiais necessários para concluir o conteúdo. Assim que recebermos esse retorno, seguiremos com a próxima etapa.');
  assert.equal(M.lembrete(peca({ nome: 'X', cliente: '', status: 'Aguardo' })).startsWith('Olá! Para avançarmos com “X”, precisamos de'), true);
  assert.equal(M.lembrete(peca()), '');
  assert.deepEqual([M.cortar([1, 2, 3, 4], false), M.cortar([1, 2, 3, 4, 5, 6], false), M.cortar([1, 2, 3, 4, 5, 6], true).botao], [{ aVista: [1, 2, 3, 4], botao: '' }, { aVista: [1, 2, 3, 4], botao: 'Ver mais 2' }, 'Mostrar menos']);
  assert.deepEqual([M.tituloDoBotao('Toda a operação', 1), M.tituloDoBotao('Bia', 3), M.prazoDaLinha(peca({ prazo_iso: '2026-12-09' })), M.prazoDaLinha(peca({ prazo_iso: '', veiculacao_iso: '' }))],
    ['Mesa de comando · Toda a operação · 1 alerta', 'Mesa de comando · Bia · 3 alertas', 'Prazo 09/12', '']);
});

test('capacidade da equipe: o sinal de cada pessoa e a ordem por alerta', () => {
  const [vencida, andando, esperando, calma] = comRisco([peca({ prazo_iso: '2026-12-01' }), peca({ status: 'Em Andamento' }), peca({ status: 'Aguardo' }), peca()], HOJE);
  assert.deepEqual([M.sinalDaPessoa([]).texto, M.sinalDaPessoa([vencida, calma]).texto, M.sinalDaPessoa([vencida, vencida]).texto, M.sinalDaPessoa([andando, calma]).texto, M.sinalDaPessoa([andando]).texto, M.sinalDaPessoa([esperando, calma]).texto, M.sinalDaPessoa([calma]).texto],
    ['Sem fila', '1 crítico', '2 críticos', '2 ativas', '1 ativa', '1 em espera', '1 na fila']);
  const todas = comRisco([peca({ responsavel_ids: [P.DEIVID], prazo_iso: '2026-10-01' }), peca({ responsavel_ids: [P.TAINARA], status: 'Aguardo', origem: 'solicitacao' }), peca({ status: 'Finalizado', responsavel_ids: [P.BEATRIZ] })], HOJE);
  assert.deepEqual(M.capacidadeDaEquipe(todas, PESSOAS, []).map((c) => `${c.nome.split(' ')[0]}: ${c.sinal.texto}`), ['Deivid: 1 crítico', 'Tainara: 1 em espera', 'Beatriz: Sem fila', 'Reriston: Sem fila']);
  assert.deepEqual(M.capacidadeDaEquipe(todas, PESSOAS, [P.TAINARA]).map((c) => c.id), [P.TAINARA]);
  assert.deepEqual(M.capacidadeDaEquipe(todas, [{ id: '1', nome: 'Operador' }], []).map((c) => c.id), ['1']); // sem ninguém da equipe fixa, mostra quem há
});

test('reunião: decisão, métricas, capacidade da célula e as três colunas', () => {
  assert.deepEqual(M.semanaDe(HOJE), ['2026-11-30', '2026-12-06']);
  assert.deepEqual(M.semanaDe('2026-12-06'), ['2026-11-30', '2026-12-06']);
  const todas = comRisco([
    peca({ nome: 'vencida', prazo_iso: '2026-12-01', status: 'Em Andamento', responsavel_ids: [P.BEATRIZ, P.DEIVID] }),
    peca({ nome: 'de hoje', prazo_iso: HOJE, formato: 'Carrossel' }),
    peca({ nome: 'agendada de hoje', prazo_iso: HOJE, status: 'Agendado', responsavel_ids: [P.TAINARA] }),
    peca({ nome: 'travada', status: 'Falta D.A', prazo_iso: '2026-12-05' }),
    peca({ nome: 'reels', formato: 'Reels', prazo_iso: '2026-12-04', responsavel_ids: [P.RERISTON], origem: 'solicitacao' }),
    peca({ nome: 'mês que vem', prazo_iso: '2027-01-10' }),
  ], HOJE);
  const itens = M.escopo(todas, TODOS, carteiraDe, HOJE), r = M.reuniao(itens, todas, PESSOAS, HOJE, nomeDe);
  assert.deepEqual(r.principal, { d: todas[0], frase: 'VOA · Beatriz Souza deve registrar avanço ou sinalizar uma trava.' });
  assert.deepEqual(r.metricas, [[2, 'ação hoje'], [1, 'bloqueio'], [1, 'vence hoje'], [1, 'em execução']]);
  assert.deepEqual(r.colunas.map((c) => [c.titulo, c.itens.map((d) => d.nome)]), [['Ação hoje', ['vencida', 'de hoje']], ['Bloqueios e donos', ['travada']], ['Entregas do dia', ['de hoje']]]);
  assert.deepEqual(r.capacidade.map((c) => [c.nome, c.disciplina, c.pontos, c.composicao, c.estado]), [['Reriston', 'Audiovisual', 3, 'Edição / Reels 3', 'estável'], ['Deivid', 'Design', 1, 'Cards 1', 'estável'], ['Beatriz', 'Design', 4, 'Cards 2 · Carrosséis 2', 'estável']]);
  assert.equal(r.semana, 'semana de 30/11 a 06/12, pelo prazo');
  const cheia = Array.from({ length: 10 }, () => peca({ prazo_iso: HOJE }));
  assert.deepEqual([M.cargaDe(cheia, P.BEATRIZ).estado, M.cargaDe(cheia.concat(cheia.slice(0, 4)), P.BEATRIZ).estado, M.cargaDe(cheia, P.RERISTON).pontos, M.cargaDe([], P.JADY).composicao], ['atenção', 'saturada', 20, 'sem carga']);
  assert.equal(M.reuniao([], [], PESSOAS, HOJE, nomeDe).principal, null);
  assert.deepEqual([M.cortarDaReuniao([1, 2, 3]).mais, M.cortarDaReuniao([1, 2, 3, 4, 5, 6, 7, 8]).mais, M.cabecaDaReuniao('Toda a operação', 1), M.cabecaDaReuniao('Bia', 12)], ['', '+ 2 no painel', 'Toda a operação · 1 demanda aberta no contexto', 'Bia · 12 demandas abertas no contexto']);
});
