// Os portões no v3 (v3/src/regras/portoes.ts): o que vai para o histórico da peça tem que ser letra por letra o que o
// sistema atual grava (vybe-portoes.js submitQualityChecklist, vybe-status.js submitStatusContext).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chaveDeStatus, checklistDeQualidade, notaDoChecklist, notaDoContexto, destinosDaDecisao, proximoStatus, conferenciaDe, filaDecidir, quandoVeicula, paradaHa, linkValido, regraDeContexto, SUGESTOES_DE_MOTIVO } from '../v3/src/regras/portoes.ts';

const ler = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');

test('chave do status: a mesma regra do servidor', () => {
  assert.equal(chaveDeStatus('Para agendar'), 'para_agendar');
  assert.equal(chaveDeStatus('Alteração'), 'alteracao');
  assert.equal(chaveDeStatus('Ag. Aprovação Cliente'), 'ag_aprovacao_cliente');
});

test('checklist de qualidade: as mesmas caixas do sistema atual, por formato', async () => {
  const atual = await ler('vybe-portoes.js');
  for (const fmt of ['Reels', 'Carrossel', 'Card']) for (const caixa of checklistDeQualidade({ formato: fmt })) assert.ok(atual.includes(`'${caixa}'`), `caixa fora do sistema atual: ${caixa}`);
  assert.equal(checklistDeQualidade({ formato: 'Reels' })[3], 'Capa, áudio e proporção validados');
  assert.equal(checklistDeQualidade({ formato: 'Carrossel' })[3], 'Sequência das páginas revisada');
  assert.equal(checklistDeQualidade({ formato: 'Card' })[3], 'Dimensões e identidade visual conferidas');
  assert.equal(notaDoChecklist({ formato: 'Card' }, 'Para agendar', ['A', 'B']), '[Vybe OS · Checklist de qualidade]\nDestino: Para agendar\nFormato: Card\nValidado: A | B');
});

test('contexto de status: a nota, a pergunta e as sugestões de Alteração', async () => {
  const atual = await ler('vybe-status.js');
  const regra = regraDeContexto('Alteração');
  assert.ok(atual.includes(regra.pergunta) && atual.includes(regra.ajuda));
  for (const s of SUGESTOES_DE_MOTIVO['alteração']) assert.ok(atual.includes(`'${s}'`));
  assert.equal(notaDoContexto({ de: 'Para aprovação', para: 'Alteração', motivo: 'Trocar a imagem', solicitante: 'Paulo', origem: 'WhatsApp', quemFaz: ['Bia', 'Deivid'], link: 'https://x.y' }),
    '[Vybe OS · Contexto de status]\nEtapa: Para aprovação → Alteração\nMotivo: Trocar a imagem\nSolicitante/Dependência: Paulo\nOrigem: WhatsApp\nResponsável pela próxima ação: Bia, Deivid\nReferência: https://x.y');
  assert.ok(linkValido('') && linkValido('https://a') && !linkValido('drive.google.com/x'));
});

test('decisão: destino pelo catálogo do quadro, fila e textos da carta', () => {
  const o = (rotulo, extra = {}) => ({ chave: rotulo.toLowerCase().replace(/ /g, '_'), rotulo, ...extra });
  const cat = [o('A Fazer'), o('Alteração'), o('Para aprovação'), o('Para agendar'), o('Agendado')];
  assert.deepEqual(destinosDaDecisao('Para aprovação', cat, null), { aprovar: 'Para agendar', alterar: 'Alteração' });
  // Quadro sem "Para agendar": segue o fluxo (o próximo da lista), se não for alteração nem outra aprovação.
  const semAgendar = [o('A Fazer'), o('Para aprovação'), o('Agendado'), o('Finalizado')];
  assert.deepEqual(destinosDaDecisao('Para aprovação', semAgendar, null), { aprovar: 'Agendado', alterar: '' });
  assert.equal(destinosDaDecisao('Para aprovação', [o('Para aprovação'), o('Alteração')], null).aprovar, '');
  assert.equal(destinosDaDecisao('Para aprovação', semAgendar, { modo: 'perguntar' }).aprovar, '');
  assert.equal(proximoStatus('A Fazer', semAgendar, { modo: 'proprio', proximo: { a_fazer: 'finalizado' } }).rotulo, 'Finalizado');
  assert.equal(proximoStatus('A Fazer', semAgendar, { modo: 'proprio', proximo: { a_fazer: '-' } }), null);
  assert.equal(proximoStatus('Finalizado', semAgendar, null), null);
  assert.equal(proximoStatus('A Fazer', [o('A Fazer'), o('Velho', { ativa: false }), o('Novo')], null).rotulo, 'Novo');
  const p = (id, o) => ({ id, nome: id, cliente: 'C', clientes: ['C'], formato: 'Card', grupo: '', status: 'Para aprovação', status_chave: 'para_aprovacao', status_color: '', prazo_iso: '', veiculacao_iso: '', responsavel_ids: [], responsaveis: [], tem_briefing: null, origem: 'conteudo', ...o });
  const pecas = [p('a'), p('b'), p('c'), p('d', { status: 'Alteração' }), p('g', { status: 'Aprovado' })];
  const ap = (id, o) => ({ id, ref: id, titulo: id, etapa: 'interna', ...o });
  const fila = filaDecidir([ap('a', { veiculacao: '2026-12-09' }), ap('b', { veiculacao: '2026-12-05', horas: 2 }), ap('c', { prazo: '2026-12-05', horas: 30 }), ap('d'), ap('e'), ap('f', { etapa: 'cliente' }), ap('g')], pecas);
  // 'd' e 'g' já saíram da aprovação no painel; 'f' é do cliente; 'e' não está no painel e continua na fila, sem como decidir daqui.
  assert.deepEqual(fila.map((x) => x.d.id), ['c', 'b', 'a', 'e']);
  assert.deepEqual(fila.map((x) => x.carregada), [true, true, true, false]);
  assert.equal(quandoVeicula(p('x', { veiculacao_iso: '2026-12-03' }), '2026-12-03', '2026-12-04'), 'veicula hoje');
  assert.equal(quandoVeicula(p('x', { veiculacao_iso: '2026-12-01' }), '2026-12-03', '2026-12-04'), 'ia ao ar 01/12');
  assert.equal(quandoVeicula(p('x', { prazo_iso: '2026-12-08' }), '2026-12-03', '2026-12-04'), 'prazo 08/12');
  assert.deepEqual([0.5, 5, 60].map(paradaHa), ['', 'parada há 5 h', 'parada há 3 d']);
});

test('qual conferência o Aprovar abre, e a nota de cada uma', async () => {
  const atual = await ler('vybe-portoes.js');
  const d = { formato: 'Reels', status: 'Para aprovação', grupo_id: 'g1' };
  assert.equal(conferenciaDe(d, 'Para agendar').tipo, 'qualidade');
  const ag = conferenciaDe(d, 'Agendado');
  assert.equal(ag.tipo, 'material'); assert.equal(ag.titulo, 'Conferir antes de agendar'); assert.equal(ag.acao, 'Confirmar e agendar');
  assert.equal(ag.caixas[0], 'Conferi a prévia final de Reels antes do agendamento');
  assert.equal(ag.nota(['A', 'B']), '[Vybe OS · Conferência final]\nEtapa: Para aprovação → Agendado\nMaterial conferido: A | B');
  const fim = conferenciaDe(d, 'Finalizado');
  assert.equal(fim.titulo, 'Conferir antes de finalizar');
  for (const c of [...ag.caixas.slice(1), ...fim.caixas]) assert.ok(atual.includes(c), `caixa fora do sistema atual: ${c}`);
  // Finalizado na Produção e na Redação é "a minha etapa acabou": sem conferência do material.
  assert.equal(conferenciaDe({ ...d, grupo_id: 'group_title' }, 'Finalizado').tipo, 'qualidade');
  assert.equal(conferenciaDe(d, 'Ag. Aprovação Cliente').tipo, 'bastao');
});
