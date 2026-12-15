// A janela da fila do Painel de trabalho no v3 (v3/src/regras/filaDoPainel.ts): o que pede ação, o motivo de cada peça,
// o que vence hoje, os grupos de cada aba, o corte e as sugestões do Heitor.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../v3/src/regras/filaDoPainel.ts';
import { FILTROS_PADRAO, semanaDe } from '../v3/src/regras/painel.ts';

const HOJE = '2026-12-03', DIAS = semanaDe(HOJE); // 30/11 a 06/12
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: 'Redação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '',
  prazo_iso: '2026-11-29', veiculacao_iso: '2026-12-05', responsavel_ids: ['10'], responsaveis: ['Ana Lima'], tem_briefing: true, origem: 'conteudo', ...o });
const carteiraDe = (c) => ({ VOA: 'vinicius', Gonzalez: 'ewerton' }[c] || '');
const pessoas = [{ id: '10', nome: 'Ana Lima' }, { id: '11', nome: 'Beto Sá' }];
const ids = (l) => l.map((d) => d.id).join(' ');
const base = [
  peca({ id: 'a', veiculacao_iso: '2026-12-01' }),                                   // vencida
  peca({ id: 'b', veiculacao_iso: HOJE, status: 'Alteração' }),                      // vence hoje (ganha de alteração)
  peca({ id: 'c', status: 'Alteração' }),
  peca({ id: 'd', status: 'Ag. Info Cliente' }),
  peca({ id: 'e', status: 'Para aprovação', responsavel_ids: ['11'], responsaveis: ['Beto Sá'] }),
  peca({ id: 'f', status: 'A Fazer', responsavel_ids: [], responsaveis: [] }),       // sem responsável
  peca({ id: 'g' }),                                                                 // em execução (Pode Fazer, com dono)
  peca({ id: 'h', status: 'Agendado' }),                                             // não pede ação
  peca({ id: 'i', status: 'Agendado', operational_risk: { level: 'high' } }),        // pede ação pelo risco
  peca({ id: 'j', status: 'Em Andamento', operational_risk: { level: 'critical' } }), // risco crítico = vencido
  peca({ id: 'k', veiculacao_iso: '2026-12-10' }),                                   // outra semana
  peca({ id: 'l', clientes: ['Gonzalez'] }),                                         // outra carteira
  peca({ id: 's', origem: 'solicitacao', veiculacao_iso: HOJE, conclusao_iso: HOJE }),
];
const R = { ...FILTROS_PADRAO, carteira: 'vinicius' };

test('requer ação: peças da semana com status que pede ação ou risco apontado; o motivo é o primeiro que casar', () => {
  const acao = F.requerAcao(base, DIAS, R, carteiraDe);
  assert.equal(ids(acao), 'a b c d e f g i j');
  assert.equal(ids(F.requerAcao(base, DIAS, { ...R, carteira: 'all' }, carteiraDe)), 'a b c d e f g i j l');
  assert.deepEqual(acao.map((d) => F.motivoDe(d, 'veiculacao', HOJE)), ['vencido', 'hoje', 'alteracao', 'info', 'aprovacao', 'semdono', 'andando', 'andando', 'vencido']);
  assert.equal(F.MOTIVOS.map(([, r]) => r).join(' · '), 'Prazo vencido · Vence hoje · Alteração pedida · Falta informação · Aguardando aprovação · Sem responsável · Em execução');
  const tudo = F.dadosDaAcao(acao, '', 'veiculacao', HOJE), soAlteracao = F.dadosDaAcao(acao, 'alteracao', 'veiculacao', HOJE);
  assert.deepEqual(tudo.filtros.map((x) => [x.rotulo, x.n, x.tom]), [['Todos', 9, ''], ['Prazo vencido', 2, 'perigo'], ['Vence hoje', 1, ''], ['Alteração', 1, ''], ['Falta info', 1, ''], ['Aprovação', 1, ''], ['Sem responsável', 1, ''], ['Em execução', 2, '']]);
  assert.deepEqual(tudo.grupos.map((g) => [g.rotulo, ids(g.itens)]), [['Prazo vencido', 'a j'], ['Vence hoje', 'b'], ['Alteração pedida', 'c'], ['Falta informação', 'd'], ['Aguardando aprovação', 'e'], ['Sem responsável', 'f'], ['Em execução', 'g i']]);
  assert.deepEqual([soAlteracao.grupos.map((g) => g.rotulo), tudo.semDono], [['Alteração pedida'], 1]);
});

test('vence hoje: abertas com a data até hoje (últimos 31 dias), por pessoa; quanto falta em palavras', () => {
  const extra = [...base, peca({ id: 'v', veiculacao_iso: '2026-11-20', responsavel_ids: ['11'], responsaveis: ['Beto Sá'] }), peca({ id: 'w', veiculacao_iso: '2026-10-01' }), peca({ id: 'x', veiculacao_iso: HOJE, status: 'Para agendar' }), peca({ id: 'y', veiculacao_iso: '2026-12-02', responsavel_ids: ['99'], responsaveis: [] })];
  const doDia = F.venceHoje(extra, R, carteiraDe, HOJE);
  assert.equal(ids(doDia), 'v a y b');                                                  // w é antiga demais; x está para agendar
  assert.equal(ids(F.venceHoje(extra, { ...R, pessoas: ['11'] }, carteiraDe, HOJE)), 'v');
  assert.deepEqual(['Finalizado', 'Feito', 'Para agendar', 'Agendado', 'Pode Fazer'].map((status) => F.aberta({ status })), [false, false, false, false, true]);
  const hoje = F.dadosDeHoje(doDia, 'hoje', 'veiculacao', HOJE, pessoas), todas = F.dadosDeHoje(doDia, 'todas', 'veiculacao', HOJE, pessoas), venc = F.dadosDeHoje(doDia, 'vencidas', 'veiculacao', HOJE, pessoas);
  assert.deepEqual(hoje.filtros.map((x) => [x.rotulo, x.n]), [['De hoje', 1], ['Já vencidas', 3], ['Todas', 4]]);
  assert.deepEqual([hoje.grupos.map((g) => [g.rotulo, ids(g.itens)]), todas.grupos.map((g) => [g.rotulo, ids(g.itens)]), venc.vencidas, todas.semDono], [[['Ana', 'b']], [['Ana', 'a b'], ['Beto', 'v'], ['Sem responsável', 'y']], 3, 0]);
  assert.deepEqual([F.motivoDoDia(doDia[0], 'veiculacao', HOJE), F.motivoDoDia(doDia[3], 'veiculacao', HOJE), F.rotuloDoMotivo('vencido')], ['vencido', 'hoje', 'Prazo vencido']);
  assert.deepEqual([F.quando('2026-11-30', HOJE, 'veiculacao'), F.quando('2026-12-02', HOJE, 'prazo'), F.quando(HOJE, HOJE, 'veiculacao'), F.quando(HOJE, HOJE, 'prazo'), F.quando('2026-12-04', HOJE, 'prazo'), F.quando('2026-12-07', HOJE, 'prazo'), F.quando('', HOJE, 'prazo')],
    [{ texto: 'venceu há 3 dias', tom: 'perigo' }, { texto: 'venceu há 1 dia', tom: 'perigo' }, { texto: 'no ar hoje', tom: '' }, { texto: 'prazo hoje', tom: '' }, { texto: 'amanhã', tom: '' }, { texto: 'em 4 dias', tom: '' }, { texto: 'sem data', tom: '' }]);
  assert.deepEqual([F.subtitulo('acao', DIAS, 'quinta, 3 dez', 3), F.subtitulo('hoje', DIAS, 'quinta, 3 dez', 3), F.subtitulo('hoje', DIAS, 'quinta, 3 dez', 1), F.apoioDaLinha(base[0]), F.apoioDaLinha(base[5])],
    ['semana de 30 a 6 · na ordem de urgência', 'quinta, 3 dez · por pessoa · 3 já vencidas', 'quinta, 3 dez · por pessoa · 1 já vencida', 'VOA · Ana', 'VOA · sem responsável']);
});

test('o corte de 14 linhas e as sugestões do Heitor', () => {
  const muitas = Array.from({ length: 20 }, () => peca()), grupos = [{ chave: 'a', rotulo: 'A', itens: muitas.slice(0, 10) }, { chave: 'b', rotulo: 'B', itens: muitas.slice(10, 16) }, { chave: 'c', rotulo: 'C', itens: muitas.slice(16) }];
  const c = F.cortar(grupos, false);
  assert.deepEqual([c.grupos.map((g) => g.itens.length), c.escondidas, F.cortar(grupos, true).escondidas, F.cortar(grupos.slice(0, 1), false).escondidas, F.LINHAS_DA_FILA], [[10, 4], 6, 0, 0, 14]);
  const semA = peca({ id: 'sa', responsavel_ids: [], responsaveis: [] }), semB = peca({ id: 'sb', responsavel_ids: [], responsaveis: [] }), comDono = peca({ id: 'cd' });
  const s = F.sugestoes([semA, semB, comDono], [{ d: semA, sugerido: '11' }, { d: semB, sugerido: null }, { d: comDono, sugerido: '10' }, { d: peca({ id: 'fora' }), sugerido: '10' }], (id) => pessoas.find((p) => p.id === id)?.nome || '');
  assert.deepEqual(s.map((x) => [x.d.id, x.para, x.nome]), [['sa', '11', 'Beto']]);
  assert.deepEqual([F.perguntaDoHeitor(1), F.perguntaDoHeitor(3).titulo, F.fimDoHeitor(3, 3), F.fimDoHeitor(1, 1), F.fimDoHeitor(2, 3), F.VAZIO.acao, F.VAZIO.hoje],
    [{ titulo: 'Passar 1 peça como o Heitor sugere, uma por vez?', botao: 'Sim, distribuir 1' }, 'Passar 3 peças como o Heitor sugere, uma por vez?', '3 peças distribuídas como o Heitor sugeriu.', '1 peça distribuída como o Heitor sugeriu.', '2 de 3 distribuídas; as outras não gravaram.', 'Nada pendente nesta semana.', 'Nada para entregar aqui.']);
});

test('os Modos: o fechamento do dia e a carga da semana', () => {
  const pecas = [
    peca({ id: 'f1', status: 'Finalizado', status_updated_at: `${HOJE}T10:00:00` }), peca({ id: 'f2', status: 'Finalizado', status_updated_at: '2026-12-01T10:00:00' }),
    peca({ id: 'e1', status: 'Em Andamento' }), peca({ id: 'e2', status: 'Em andamento', responsavel_ids: ['11'] }),
    peca({ id: 'r1', veiculacao_iso: '2026-12-01' }), peca({ id: 'r2', status: 'Alteração', veiculacao_iso: '2026-12-20' }), peca({ id: 'r3', veiculacao_iso: '2026-11-25', status: 'A Fazer' }),
    peca({ id: 'ok', status: 'Agendado', veiculacao_iso: '2026-12-01' }), peca({ id: 'velha', veiculacao_iso: '2026-10-01' }), peca({ id: 'jan', veiculacao_iso: '2027-01-10', status: 'Alteração' }),
    peca({ id: 's', origem: 'solicitacao', veiculacao_iso: '2026-12-01', conclusao_iso: '2026-12-01' }),
  ];
  const fch = F.fechamentoDoDia(pecas, R, carteiraDe, HOJE);
  assert.deepEqual([ids(fch.finalizadasHoje), ids(fch.emExecucao), ids(fch.riscos), fch.titulo, fch.leitura], ['f1', 'e1 e2', 'r3 r1 r2', 'Fechamento do dia · 03/12/2026', [[1, 'finalizadas hoje'], [2, 'em execução'], [3, 'riscos ou bloqueios']]]);
  assert.equal(ids(F.fechamentoDoDia(pecas, { ...R, pessoas: ['11'] }, carteiraDe, HOJE).emExecucao), 'e2');
  assert.deepEqual([F.cortarDoFechamento([1, 2, 3]), F.cortarDoFechamento([1, 2, 3, 4, 5, 6, 7]), F.VAZIO_DO_FECHAMENTO.execucao], [{ aVista: [1, 2, 3], mais: '' }, { aVista: [1, 2, 3, 4, 5], mais: '+ 2 no painel' }, 'Nenhuma entrega permanece em execução.']);
  assert.deepEqual(F.cargaDaSemana(pecas.slice(0, 7), [...pessoas, { id: '12', nome: 'Caio' }]), [{ id: '10', nome: 'Ana Lima', n: 6 }, { id: '11', nome: 'Beto Sá', n: 1 }]);
  assert.equal(F.SEM_PENDENCIAS, '✓ sem pendências nesta semana');
});
