// A visão Criação no v3 (v3/src/regras/criacao.ts): o conjunto base, as contagens, a fila do Danilo (delegar e cobrar),
// os textos das linhas e o cartão laranja. As contas do assistente são as do sistema atual (criacao.gerado.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerarCriacao, DESTINO_CRIACAO } from '../v3/gerar-regras.mjs';
import { PESSOAS } from '../v3/src/regras/equipes.ts';
import { TIME_DE_CRIACAO, PAPEL, peso, limite, montarCriacao, assistente, textoDaDelegacao, textoDaCobranca, notaDaCobranca, linhaDoEnvio, enviosDaPeca, prontasDoLote, perguntaDoLote, responsaveisDaDelegacao, faixaDaCriacao, numerosDaCriacao } from '../v3/src/regras/criacao.ts';

const HOJE = '2026-12-03', { DEIVID, BEATRIZ, JADY, RERISTON, TAINARA } = PESSOAS;
const pessoas = [{ id: DEIVID, nome: 'Deivid Lima' }, { id: BEATRIZ, nome: 'Beatriz Souza' }, { id: JADY, nome: 'Jady Alves' }, { id: RERISTON, nome: 'Reriston Silva' }, { id: TAINARA, nome: 'Tainara Reis' }];
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'Alfa', clientes: ['Alfa'], formato: 'Card', grupo: 'Criação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '',
  prazo_iso: '', veiculacao_iso: '2026-12-20', responsavel_ids: [BEATRIZ], responsaveis: ['Beatriz Souza'], tem_briefing: null, origem: 'conteudo', ...o });

test('as regras do assistente são as do sistema atual (trecho copiado, em dia com a fonte)', () => {
  assert.equal(readFileSync(DESTINO_CRIACAO, 'utf8').split(String.fromCharCode(13)).join(''), gerarCriacao(), 'vybe-mundo-criacao.js, vybe-status.js ou vybe-perfis.js mudou: rode node v3/gerar-regras.mjs');
  const perfis = readFileSync('vybe-perfis.js', 'utf8'), mundo = readFileSync('vybe-mundo.js', 'utf8');
  // Peso e limite: a mesma conta de daEffortWeight e daCapacitySignal.
  assert.ok(perfis.includes("if(discipline.key==='audiovisual') return /reels|vídeo|video|motion/.test(format)?3:2;") && perfis.includes('return /carrossel/.test(format)?2:1;'));
  assert.ok(perfis.includes("const threshold=discipline.key==='audiovisual'?24:14;"));
  assert.deepEqual([peso({ formato: 'Reels' }, { id: RERISTON }), peso({ formato: 'Card' }, { id: RERISTON }), peso({ formato: 'Carrossel' }, { id: BEATRIZ }), peso({ formato: '', nome: 'Carrossel de dicas' }, { id: JADY }), peso({ formato: 'Card' }, { id: DEIVID })], [3, 2, 2, 2, 1]);
  assert.deepEqual([limite({ id: RERISTON }), limite({ id: BEATRIZ })], [24, 14]);
  assert.deepEqual(TIME_DE_CRIACAO, [DEIVID, BEATRIZ, JADY, RERISTON]);
  for (const papel of Object.values(PAPEL)) assert.ok(perfis.includes(`'${papel}'`), papel);
  for (const t of ['O time está sem peças em aberto.', 'Revisar a 1ª', 'Ver a agência', 'acima do limite.', 'Esperam revisão', 'Em ajuste', 'Venceram', 'Em aprovação', 'nada esperando', 'chegou agora', 'nada atrasado']) assert.ok(mundo.includes(t), t);
});

test('conjunto base e contagens: peças abertas com alguém do time, incluindo solicitações', () => {
  const pecas = [
    peca({ id: 'vybe:a', veiculacao_iso: '2026-12-01', responsavel_ids: [BEATRIZ] }),                      // furou a data
    peca({ id: 'vybe:b', veiculacao_iso: HOJE, status: 'Em Andamento', responsavel_ids: [JADY] }),          // vai ao ar hoje
    peca({ id: 'vybe:c', status: 'Alteração', cliente: 'Beta', clientes: ['Beta'], responsavel_ids: [JADY] }),
    peca({ id: 'vybe:d', status: 'Para aprovação', responsavel_ids: [DEIVID, TAINARA] }),
    peca({ id: 'vybe:e', origem: 'solicitacao', responsavel_ids: [RERISTON], formato: 'Reels' }),
    peca({ id: 'vybe:f', status: 'Finalizado', responsavel_ids: [BEATRIZ] }),                              // finalizada: fora
    peca({ id: 'vybe:g', responsavel_ids: [TAINARA] }),                                                    // fora do time
    peca({ id: 'vybe:h', prazo_iso: '2026-12-01', veiculacao_iso: '2026-12-10', responsavel_ids: [BEATRIZ] }), // prazo desatualizado: não é "venceu"
  ];
  const C = montarCriacao(pecas, pessoas, HOJE);
  assert.deepEqual(C.itens.map((x) => x.d.id).sort(), ['vybe:a', 'vybe:b', 'vybe:c', 'vybe:d', 'vybe:e', 'vybe:h']);
  assert.deepEqual([C.atrasadas.map((x) => x.d.id), C.deHoje.map((x) => x.d.id), C.ajuste.map((x) => x.d.id), C.aprovar.map((x) => x.d.id)], [['vybe:a'], ['vybe:b'], ['vybe:c'], ['vybe:d']]);
  assert.equal(C.ordem[0].d.id, 'vybe:a'); assert.deepEqual(C.itens.find((x) => x.d.id === 'vybe:d').quem, ['Deivid']);
  assert.deepEqual(C.comAtraso, ['Beatriz']);
  const bia = C.porPessoa.find((x) => x.u.id === BEATRIZ), rer = C.porPessoa.find((x) => x.u.id === RERISTON);
  assert.deepEqual([bia.l.length, bia.atr, bia.perfil.carga, bia.perfil.limite, rer.perfil.carga, rer.perfil.limite], [2, 1, 2, 14, 3, 24]);
  const N = numerosDaCriacao(C, []);
  assert.deepEqual(N, { revisao: { n: 0, sub: 'nada esperando' }, ajuste: { n: 1, sub: 'Beta' }, venceram: { n: 1, sub: 'Beatriz' }, aprovacao: { n: 1, total: 6 } });
  assert.deepEqual(faixaDaCriacao(C, [], HOJE), { frase: '1 atrasada no time.', botao: 'Começar', acao: 'comecar', ref: 'vybe:a' });
  assert.deepEqual(faixaDaCriacao(montarCriacao([], pessoas, HOJE), [], HOJE), { frase: 'O time está sem peças em aberto.', botao: 'Ver a agência', acao: 'agencia' });
  const arte = { a: { horas: 30 }, d: peca({ id: 'vybe:z', veiculacao_iso: HOJE }), carregada: true };
  assert.deepEqual(faixaDaCriacao(C, [arte], HOJE), { frase: '1 arte espera o seu parecer. 1ª: Alfa, veicula hoje.', botao: 'Revisar a 1ª', acao: 'revisar', ref: 'vybe:z' });
  assert.equal(numerosDaCriacao(C, [arte]).revisao.sub, 'a mais antiga · 30 h');
});

test('fila do Danilo: delega o que não começou da mesa do Deivid e cobra o que parou, nunca o Deivid', () => {
  const pecas = [
    peca({ id: 'vybe:1', responsavel_ids: [DEIVID], veiculacao_iso: '2026-12-05' }),                                   // da mesa do Deivid, não começou → delegar
    peca({ id: 'vybe:2', responsavel_ids: [JADY], status: 'Em Andamento', status_updated_at: '2026-11-28T12:00:00Z', veiculacao_iso: '2026-12-05' }), // parada 5 dias, data em 2 → cobrar
    peca({ id: 'vybe:3', responsavel_ids: [DEIVID], status: 'Em Andamento', status_updated_at: '2026-11-20T12:00:00Z', veiculacao_iso: '2026-12-04' }), // só do Deivid: não cobra
    peca({ id: 'vybe:4', responsavel_ids: [JADY], status: 'Para aprovação', status_updated_at: '2026-11-20T12:00:00Z', veiculacao_iso: '2026-12-04' }), // em aprovação: não cobra
  ];
  const C = montarCriacao(pecas, pessoas, HOJE), A = assistente(C, { hoje: HOJE, agora: new Date(2026, 11, 3, 10), eu: DEIVID });
  assert.deepEqual(A.delegacoes.map((s) => [s.id, s.de.id, s.para.id !== DEIVID]), [['vybe:1', DEIVID, true]]);
  assert.deepEqual(A.cobrancas.map((s) => [s.id, s.quem, s.para, s.oque, s.quando]), [['vybe:2', ['Jady'], [JADY], 'mandar a prévia', 'hoje até as 14h']]);
  const d = A.delegacoes[0], td = textoDaDelegacao(d, C.perfis, HOJE);
  assert.match(td.botao, /^→ (Beatriz|Jady) \d+%$/); assert.equal(td.confirmar, `Tirar Deivid e pôr ${d.para.nome.split(' ')[0]} na peça?`); assert.match(td.detalhe, /Deivid fica livre para a direção de arte.* · Vai ao ar 05\/12\.$/);
  assert.deepEqual(responsaveisDaDelegacao(pecas[0], d), [d.para.id]);
  const c = A.cobrancas[0], tc = textoDaCobranca(c, HOJE);
  assert.deepEqual([tc.pilula, tc.confirmar, tc.quem], [['Parada 5 dias', 'perigo'], 'Mandar a cobrança no WhatsApp de Jady e deixar no histórico da peça?', 'Jady']);
  assert.equal(tc.detalhe, 'parada há 5 dias em em andamento · vai ao ar 05/12. Cobrar hoje até as 14h. · Parada há muito tempo: pergunte se está travada em algo (briefing, material, outra peça na frente).');
  assert.equal(notaDaCobranca(c, 'Danilo'), '[Vybe OS · Cobrança da Direção de Arte]\nPara: Jady\nO quê: mandar a prévia (hoje até as 14h)\nPor quê: parada há 5 dias em em andamento · vai ao ar 05/12\nComo destravar: Parada há muito tempo: pergunte se está travada em algo (briefing, material, outra peça na frente).\nEnvio: pedido ao VYBES pelo WhatsApp (Danilo)');
  assert.ok(readFileSync('vybe-mundo-criacao.js', 'utf8').includes('[Vybe OS · Cobrança da Direção de Arte]\\nPara: ${c.quem.join(\', \')}\\nO quê: ${c.oque} (${c.quando})\\nPor quê: ${c.por}\\nComo destravar: ${c.destravar}\\nEnvio: pedido ao VYBES pelo WhatsApp (${agentes})'));
  // A conversa segue a ordem do guia; adiar tira da fila só a chave adiada.
  assert.match(A.frases[0], /^Hoje nada do time vai ao ar/); assert.match(A.frases[1], /^Primeiro, <b>/);
  assert.deepEqual(assistente(C, { hoje: HOJE, fora: new Set([d.chave]) }).delegacoes.map((s) => s.chave).includes(d.chave), false);
  // O lote: delegações e cobranças sem envio hoje (ou com envio falho).
  assert.deepEqual(prontasDoLote(A, []), [d.chave, c.chave]);
  assert.deepEqual(prontasDoLote(A, [{ id: 1, ref: 'vybe:2', estado: 'pedido' }]), [d.chave]);
  assert.deepEqual(prontasDoLote(A, [{ id: 1, conteudo_id: 2, estado: 'falhou' }]), [d.chave, c.chave]);
  assert.equal(perguntaDoLote([d.chave, c.chave]), 'Passar 1 peça e mandar 1 cobrança no WhatsApp, uma por vez?');
  assert.equal(enviosDaPeca([{ id: 1, conteudo_id: 2, estado: 'pedido' }, { id: 2, ref: 'vybe:9', estado: 'pedido' }], 'vybe:2').length, 1);
  assert.deepEqual(linhaDoEnvio({ id: 1, agente: 'Danilo', pessoa: 'Jady Alves', estado: 'pedido' }), { tom: 'espera', texto: 'Danilo vai mandar para Jady no WhatsApp. Aguardando o bot…' });
  assert.deepEqual(linhaDoEnvio({ id: 1, agente: 'Danilo', pessoa: 'Jady Alves', estado: 'falhou' }), { tom: 'erro', texto: 'Não foi para Jady: o bot não conseguiu enviar.' });
  assert.equal(linhaDoEnvio({ id: 1, agente: 'Lucas', pessoa: 'Reriston', estado: 'enviado', resolvido_em: '2026-12-03T17:05:00Z' }).texto, 'Lucas mandou para Reriston no WhatsApp às 14:05.');
});

test('o que mudou desde a última olhada e os clientes (confirmado × sugestão)', () => {
  const antes = [peca({ id: 'vybe:m1', veiculacao_iso: '2026-12-08' }), peca({ id: 'vybe:m2', veiculacao_iso: '2026-12-09' })];
  const visto = assistente(montarCriacao(antes, pessoas, HOJE), { hoje: HOJE }).foto;
  const depois = [antes[0], { ...antes[1], status: 'Alteração', nome: 'Card do ajuste' }, peca({ id: 'vybe:m3', nome: 'Card que furou', veiculacao_iso: '2026-12-01' })];
  const A = assistente(montarCriacao(depois, pessoas, HOJE), { hoje: HOJE, visto });
  assert.deepEqual(A.avisos, [{ antes: '', forte: 'Card que furou', depois: ' passou para o 1º lugar' }, { antes: 'entrou ajuste em ', forte: 'Card do ajuste', depois: '' }, { antes: '', forte: 'Card que furou', depois: ' atrasou' }]);
  assert.equal(assistente(montarCriacao(depois, pessoas, HOJE), { hoje: HOJE, visto: A.foto }).avisos.length, 0);
  const comAchado = assistente(montarCriacao(depois, pessoas, HOJE), { hoje: HOJE, achados: [{ cliente: 'Alfa', fato: 'Capa fora do padrão', sugestao: 'refazer a capa', ref: 'vybe:77' }] });
  assert.deepEqual(comAchado.clientes[0].sugestoes.at(-1), { origem: 'danilo', texto: 'Capa fora do padrão · refazer a capa', ref: 'vybe:77', chave: '' });
  assert.equal(comAchado.clientes[0].confirmadas.length, 3);
});
