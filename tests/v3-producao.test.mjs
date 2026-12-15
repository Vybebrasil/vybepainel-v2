// Feed e Calendário das peças da Agenda (v3/src/regras/producao.ts; production_governed_v2.js e vybe-perfis.js:1705-1722).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../v3/src/regras/producao.ts';

const HOJE = '2026-12-10';
let n = 0;
const peca = (o = {}) => ({ id: `p${++n}`, nome: `Reels - Peça ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Reels', grupo: 'Captação', grupo_id: P.GRUPO_DE_CAPTACAO, status: 'A Fazer', status_chave: 'a_fazer', status_color: '', prazo_iso: HOJE, veiculacao_iso: '2026-12-14', responsavel_ids: ['1'], responsaveis: ['Rui Motion'], tem_briefing: true, origem: 'conteudo', ...o });

test('quem entra, a data de referência, o tipo, a prontidão e a ordem', () => {
  const l = [peca(), peca({ grupo_id: 'outro' }), peca({ grupo_id: 'outro', responsaveis: ['Mizinho Silva'] }), peca({ grupo_id: 'outro', responsaveis: ['Ana', 'ADEMIR Lima'] }), peca({ status: 'Finalizado' }), peca({ origem: 'solicitacao' })];
  assert.deepEqual([P.itens(l).length, P.referencia(l[0], 'prazo'), P.referencia(l[0], 'veiculacao'), P.referencia(peca({ prazo_iso: '' }), 'prazo'), P.referencia(peca({ veiculacao_iso: '' }), 'veiculacao'), P.referencia(peca({ prazo_iso: '', veiculacao_iso: '' }), 'prazo'), P.seteDias(HOJE)[6], P.ddmm(HOJE), P.ddmmaaaa(HOJE)],
    [3, HOJE, '2026-12-14', '2026-12-14', HOJE, '', '2026-12-16', '10/12', '10/12/2026']);
  const t = (formato) => { const x = P.tipoDe({ formato }); return [x.rotulo, x.captacao]; };
  assert.deepEqual([t('Fotografia'), t('Motion'), t('Reels'), t('Vídeo'), t('Card'), t('')], [['FOTOGRAFIA', true], ['MOTION', false], ['VÍDEO', true], ['VÍDEO', true], ['PRODUÇÃO', false], ['PRODUÇÃO', false]]);
  const p = (status) => P.prontidao({ status }).rotulo;
  assert.deepEqual([p('Alteração'), p('Agendado'), p('Em Andamento'), p('Para aprovação'), p('Pode Fazer'), p('A Captar'), p('Outro'), p(''), P.prontidao({ status: 'Aguardo' }).tom], ['BLOQUEADO', 'CAPTAÇÃO AGENDADA', 'EM EXECUÇÃO', 'EM VALIDAÇÃO', 'PRONTO PARA CAPTAÇÃO', 'PRONTO PARA CAPTAÇÃO', 'PREPARAR ORDEM', 'PREPARAR ORDEM', 'perigo']);
  const o = P.ordenar([peca({ nome: 'c', status: 'Para aprovação' }), peca({ nome: 'b', status: 'A Fazer' }), peca({ nome: 'a', status: 'A Fazer' }), peca({ nome: 'z', status: 'Aguardo' }), peca({ nome: 'y', status: 'Novo' })]).map((d) => d.nome).join('');
  assert.deepEqual([o, P.donoDe({ responsaveis: ['Rui Motion', 'Bia Design'] }), P.donoDe({ responsaveis: [] })], ['zyabc', 'Rui + Bia', 'Equipe a definir']);
});

test('a semana: trilho, foco, o que fica de fora e os textos', () => {
  const l = [peca({ nome: 'hoje' }), peca({ nome: 'foto', formato: 'Fotografia', prazo_iso: '2026-12-12' }), peca({ nome: 'card', formato: 'Card', prazo_iso: '2026-12-12' }), peca({ nome: 'velha', prazo_iso: '2026-12-01' }), peca({ nome: 'longe', prazo_iso: '2026-12-30' }), peca({ nome: 'sem', prazo_iso: '', veiculacao_iso: '' })];
  const S = P.semana(l, 'prazo', HOJE, ''), sab = S.dias[2];
  assert.deepEqual([S.todas.length, S.foco, S.focadas.map((d) => d.nome), S.dias.length, [S.dias[0].dia, S.dias[0].data, S.dias[0].hoje, S.dias[0].ativo, S.dias[0].captacoes], [sab.dia, sab.itens.length, sab.captacoes, sab.hoje], S.fora, P.notaDeFora(S.fora)],
    [6, HOJE, ['hoje'], 7, ['QUI', '10/12', true, true, 1], ['SÁB', 2, 1, false], { semData: 1, atrasadas: 1, depois: 1 }, '1 atrasada · 1 sem data · 1 depois destes sete dias']);
  const v = P.semana(l, 'veiculacao', HOJE, ''), comFoco = P.semana(l, 'prazo', HOJE, '2026-12-12'), foraDaSemana = P.semana(l, 'prazo', HOJE, '2026-12-25'), vazio = P.semana([], 'prazo', HOJE, '');
  assert.deepEqual([v.foco, v.focadas.length, comFoco.foco, comFoco.focadas.length, foraDaSemana.foco, vazio.foco, vazio.focadas, P.notaDeFora(vazio.fora), P.subtitulo('feed', S), P.subtitulo('calendario', P.semana([l[0]], 'prazo', HOJE, ''))],
    ['2026-12-14', 5, '2026-12-12', 2, HOJE, HOJE, [], '', 'Feed dos clientes · 6 peças abertas de captação e audiovisual', 'Calendário das peças · 1 peça aberta de captação e audiovisual']);
});

test('a ficha: o roteiro achado no histórico, o checklist e o novo agendamento', () => {
  const pk = P.pacote([{ body: '<p>Oi</p>' }, { body: '<p>Roteiro:&nbsp;gravar a <b>fachada</b></p>', created_at: '2026-12-09T15:30:00' }, { body: 'briefing antigo' }]);
  assert.deepEqual([pk, P.pacote([{ body: 'nada' }]), P.pacote(undefined).texto, P.atualizadoEm('2026-12-09T15:30:00'), P.atualizadoEm(''), P.atualizadoEm('x')],
    [{ texto: 'Roteiro: gravar a fachada', em: '2026-12-09T15:30:00', fonte: 'Atualização operacional registrada' }, { texto: '', em: '', fonte: 'Contexto operacional disponível' }, '', 'Atualizado: 09/12/2026, 15:30', 'Atualizado: sem horário', 'Atualizado: sem horário']);
  const c = (o, tem = true) => P.checklist(peca(o), 'prazo', tem).map((x) => [x.ok, x.texto]);
  assert.deepEqual([c({ status: 'A Fazer' }), c({ status: 'Agendado', formato: 'Card', prazo_iso: '', veiculacao_iso: '' }, false), P.checklist(peca(), 'prazo', true).map((x) => x.nome)],
    [[[true, 'Disponível no histórico'], [true, 'O status indica que a base está liberada para iniciar a captação.'], [true, '10/12'], [false, 'A confirmar']],
      [[false, 'Não localizado'], [true, 'A ordem está em etapa de agenda ou confirmação operacional.'], [false, 'Falta preencher data'], [true, 'Não é obrigatória para iniciar edição']], ['Briefing ou roteiro', 'Base liberada', 'Data de referência', 'Captação externa']]);
  assert.equal(P.checklist(peca({ status: 'Em Andamento' }), 'prazo', true)[3].texto, 'Confirmada');
  assert.deepEqual([P.campoDoModo('prazo'), P.campoDoModo('veiculacao'), P.recusaDoNovo(' ', 'VOA'), P.recusaDoNovo('Fachada', ''), P.recusaDoNovo('Fachada', 'VOA'), P.corpoDoNovo(123, ' Fachada ', 'VOA', 'Reels', '2026-12-12')],
    ['prazo', 'veiculacao', 'Dê um nome para a gravação.', 'Escolha o cliente.', '', { acao: 'criar', board: 123, grupo_id: P.GRUPO_DE_CAPTACAO, titulo: 'Reels - Fachada', cliente: 'VOA', formato: 'Reels', prazo: '2026-12-12', veiculacao: '2026-12-12', status: 'a_fazer', captacao: 'Agendar Captação' }]);
});
