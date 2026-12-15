// As ações da linha no v3: qual portão cada troca de status abre, o menu curto, o status que conclui, as equipes e os
// textos que vão para o histórico, iguais aos do sistema atual.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { portaoPara, menuCurto, statusQueConclui, regraDeContexto, statusEmFrase, notaDosResponsaveis, avisoDaData, fraseDoDesfazerData, notaDoBastao, notaDaConferenciaVisual, conferenciaDe } from '../v3/src/regras/portoes.ts';
import { PESSOAS, EQUIPES, disciplinaDe, tipoDaPeca, agenteDoGuia } from '../v3/src/regras/equipes.ts';

const ler = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');
const d = (o = {}) => ({ status: 'Em andamento', grupo_id: 'g1', formato: 'Card', nome: 'Peça', ...o });

test('qual portão cada destino abre, na ordem do sistema atual', () => {
  assert.equal(portaoPara(d(), 'Para aprovação'), 'visual');
  assert.equal(portaoPara(d(), 'Aguardando Aprovação'), 'visual');
  assert.equal(portaoPara(d(), 'Agendado'), 'material');
  assert.equal(portaoPara(d(), 'Finalizado'), 'material');
  assert.equal(portaoPara(d(), 'Feito'), 'material');
  // Finalizado na Produção e na Redação é "a minha etapa acabou": sem conferência e sem justificativa.
  assert.equal(portaoPara(d({ grupo_id: 'group_title' }), 'Finalizado'), 'direto');
  assert.equal(portaoPara(d({ grupo_id: 'novo_grupo57911__1' }), 'Feito'), 'direto');
  for (const livre of ['Em andamento', 'Pode Fazer', 'A Fazer', 'Para agendar', 'Cap. Agendada', 'Aguardo', 'Aguardo Redação', 'Falta OFF']) assert.equal(portaoPara(d({ status: 'X' }), livre), 'direto', livre);
  for (const pede of ['Alteração', 'Falta Info', 'Ag. Info Cliente', 'Ag. Interno', 'Falta D.A', 'Segurar Post', 'Ag. Aprovação Cliente', 'Status novo qualquer']) assert.equal(portaoPara(d(), pede), 'contexto', pede);
});

test('contexto: pergunta de cada destino igual à do sistema atual; destino desconhecido usa a geral', async () => {
  const atual = await ler('vybe-status.js');
  for (const s of ['Alteração', 'Falta Info', 'Ag. Info Cliente', 'Aguardo', 'Ag. Aprovação Cliente', 'Ag. Interno', 'Falta D.A', 'Finalizado', 'Segurar Post']) {
    const r = regraDeContexto(s); assert.ok(atual.includes(r.pergunta) && atual.includes(r.ajuda), s);
  }
  assert.equal(regraDeContexto('Ag. Aprovação Cliente').concluido, true);
  assert.equal(regraDeContexto('Segurar Post').origem, undefined);
  assert.equal(regraDeContexto('Aguardando Info.').pergunta, 'Por que esta demanda entra em esperando informação?');
  assert.equal(statusEmFrase('Pode Fazer'), 'pode fazer'); assert.equal(statusEmFrase('Briefing Novo'), 'Briefing Novo');
});

test('menu curto: até duas à frente (a sugerida primeiro) e uma atrás; concluir acha o status final', () => {
  const o = (rotulo, extra = {}) => ({ chave: rotulo.toLowerCase().replace(/ /g, '_'), rotulo, ...extra });
  const cat = [o('A Fazer'), o('Pode Fazer'), o('Em andamento'), o('Para aprovação'), o('Agendado'), o('Finalizado')];
  const m = menuCurto('Pode Fazer', cat, null);
  assert.deepEqual(m.frente.map((x) => x.rotulo), ['Em andamento', 'Para aprovação']); assert.equal(m.atras.rotulo, 'A Fazer');
  // No modo próprio, a sugerida vem do fluxo e não repete na lista.
  assert.deepEqual(menuCurto('Pode Fazer', cat, { modo: 'proprio', proximo: { pode_fazer: 'agendado' } }).frente.map((x) => x.rotulo), ['Agendado', 'Em andamento']);
  assert.equal(menuCurto('A Fazer', cat, null).atras, null);
  assert.equal(menuCurto('A Fazer', cat.slice(0, 4), null), null); // 4 status ou menos: lista inteira
  assert.equal(menuCurto('Fora do catálogo', cat, null), null);
  assert.equal(statusQueConclui(cat), 'Finalizado'); assert.equal(statusQueConclui([o('A Fazer'), o('Feito')]), 'Feito'); assert.equal(statusQueConclui([o('A Fazer')]), '');
});

test('equipes: os mesmos ids de vybe-config.js; disciplina e agente do guia', async () => {
  const config = await ler('vybe-config.js');
  for (const [nome, id] of Object.entries(PESSOAS)) assert.match(config, new RegExp(`${nome}:\\s+'${id}'`), nome);
  for (const [equipe, ids] of Object.entries(EQUIPES)) {
    const linha = config.split('\n').find((l) => new RegExp(`^\\s+${equipe}:`).test(l)); assert.ok(linha, equipe);
    const nomes = [...linha.matchAll(/PESSOAS\.(\w+)/g)].map((m) => PESSOAS[m[1]]);
    assert.deepEqual([...ids], nomes, equipe);
  }
  assert.equal(tipoDaPeca({ formato: 'Reels', nome: '' }), 'audiovisual'); assert.equal(tipoDaPeca({ formato: '', nome: 'Motion de abertura' }), 'motion');
  assert.equal(disciplinaDe({ formato: 'Card', nome: '', status: 'Em andamento' }).rotulo, 'Design');
  assert.equal(disciplinaDe({ formato: 'Card', nome: '', status: 'Para aprovação' }).rotulo, 'Direção de Arte');
  assert.equal(disciplinaDe({ formato: 'Reels', nome: '', status: 'Para aprovação' }).rotulo, 'Aprovação audiovisual');
  assert.equal(disciplinaDe({ formato: 'Card', nome: '', status: 'Agendado' }).rotulo, 'Publicação / Agendamento');
  assert.equal(disciplinaDe({ formato: 'Texto', nome: '', status: 'A Fazer' }).rotulo, 'Classificação pendente');
  const gestor = await ler('vybe-gestor.js');
  for (const s of ['Em andamento', 'Para aprovação', 'Agendado']) for (const f of ['Card', 'Reels', 'Motion']) assert.ok(gestor.includes(disciplinaDe({ formato: f, nome: '', status: s }).regra));
  assert.equal(agenteDoGuia([PESSOAS.BEATRIZ]), 'Danilo'); assert.equal(agenteDoGuia([PESSOAS.RERISTON]), 'Lucas');
  assert.equal(agenteDoGuia([PESSOAS.BEATRIZ, PESSOAS.RERISTON]), 'Danilo'); assert.equal(agenteDoGuia([PESSOAS.TAINARA]), 'Mateus'); assert.equal(agenteDoGuia([PESSOAS.PAULO]), 'VYBES');
});

test('os textos que vão para o histórico e os avisos de data', () => {
  assert.equal(notaDosResponsaveis({ antes: ['Bia'], depois: ['Bia', 'Paulo'], disciplina: 'Design', fora: ['Paulo'], quando: '03/12/2026, 15:00:00' }),
    '[Vybe OS · Responsáveis atualizados]\nAnterior: Bia\nNovo: Bia, Paulo\nDisciplina: Design\nFora da disciplina: Paulo\nRegistrado em: 03/12/2026, 15:00:00');
  assert.equal(notaDosResponsaveis({ antes: [], depois: [], disciplina: '', fora: [], quando: 'x' }), '[Vybe OS · Responsáveis atualizados]\nAnterior: Sem responsável\nNovo: Sem responsável\nDisciplina: —\nRegistrado em: x');
  assert.equal(notaDaConferenciaVisual('Em andamento', 'Para aprovação'), '[Vybe OS · Conferência visual]\nEtapa: Em andamento → Para aprovação');
  assert.equal(notaDoBastao({ de: 'A', para: 'B', concluido: 'feito', proximo: 'agendar', link: 'https://x' }), '[Vybe OS · Passagem de bastão]\nEtapa: A → B\nConcluído: feito\nPróximo passo: agendar\nReferência: https://x');
  assert.equal(conferenciaDe(d(), 'Para aprovação').tipo, 'visual');
  assert.equal(avisoDaData({ campo: 'prazo', solicitacao: false, nome: 'Card', antes: '2026-12-01', depois: '2026-12-08', prazo: '2026-12-08', veiculacao: '2026-12-10' }),
    '✓ Prazo de Card: 01/12/2026 → 08/12/2026 · atenção: 2 dias de antecedência, abaixo do Prazo de Ouro');
  assert.equal(avisoDaData({ campo: 'veiculacao', solicitacao: false, nome: 'Card', antes: '', depois: '2026-12-20', prazo: '2026-12-08', veiculacao: '2026-12-20' }), '✓ Veiculação de Card: — → 20/12/2026');
  assert.equal(avisoDaData({ campo: 'veiculacao', solicitacao: true, nome: 'Site', antes: '2026-12-01', depois: '2026-12-02', prazo: '2026-12-01', veiculacao: '2026-12-02' }), '✓ Conclusão de Site: 01/12/2026 → 02/12/2026');
  assert.equal(fraseDoDesfazerData('prazo', false, '2026-12-08'), 'O prazo foi para 08/12');
  assert.equal(fraseDoDesfazerData('veiculacao', true, '2026-12-08'), 'A conclusão foi para 08/12');
});
