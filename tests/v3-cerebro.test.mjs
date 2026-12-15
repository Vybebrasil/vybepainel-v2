// O cérebro do cliente no v3 (v3/src/regras/cerebro.ts) e o gerado em dia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerarCerebro, DESTINO_CEREBRO } from '../v3/gerar-regras.mjs';
import * as K from '../v3/src/regras/cerebro.ts';
import { VYBES_CEREBRO_BASE } from '../v3/src/regras/cerebro.gerado.js';

const HOJE = '2026-12-10';
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'Brussolo Ristorante', clientes: ['Brussolo Ristorante'], formato: 'Card', grupo: '', status: 'Pode Fazer', status_chave: '', status_color: '', prazo_iso: '', veiculacao_iso: '', responsavel_ids: [], responsaveis: [], tem_briefing: true, origem: 'conteudo', ...o });

test('cérebro: o gerado está em dia e acha o estudo pelo nome ou apelido', () => {
  assert.equal(readFileSync(DESTINO_CEREBRO, 'utf8').split(String.fromCharCode(13)).join(''), gerarCerebro(), 'vybe-clientes-cerebro.js mudou: rode node v3/gerar-regras.mjs');
  assert.equal(VYBES_CEREBRO_BASE.length, 19);
  assert.equal(K.estudoDe('Brussolo Ristorante').instagram, '@brussoloristorante'); assert.equal(K.estudoDe('restaurante brussolo').nome, 'Brussolo Ristorante'); assert.equal(K.estudoDe('Brus').nome, 'Brussolo Ristorante');
  assert.equal(K.estudoDe('Cliente Que Não Existe'), null); assert.equal(K.estudoDe(''), null);
  assert.equal(K.curto('REGRA CRÍTICA DE ARTE: nunca usar preço sobreposto no vídeo (pedido da dona)'), 'nunca usar preço sobreposto…'); assert.equal(K.curto('Curta'), 'Curta');
});

test('cérebro: as notas do navegador, na mesma chave e formato do sistema atual', () => {
  const agora = new Date('2026-12-10T15:00:00Z');
  assert.equal(K.recusaDaNota('regras', K.NOTA_VAZIA), 'Escreva o texto antes de guardar.'); assert.equal(K.recusaDaNota('ideias', K.NOTA_VAZIA), 'Escreva o título da ideia.'); assert.equal(K.recusaDaNota('ideias', { ...K.NOTA_VAZIA, titulo: 'x' }), '');
  let g = K.somarNota({}, 'restaurante brussolo', 'regras', { ...K.NOTA_VAZIA, texto: ' Sem fundo preto ' }, 'Paulo', agora);
  assert.deepEqual(Object.keys(g), ['brussolo ristorante']); // guarda pelo nome do estudo
  assert.deepEqual(g['brussolo ristorante'].regras[0], { id: `x${agora.getTime().toString(36)}`, autor: 'Paulo', em: agora.toISOString(), texto: 'Sem fundo preto' });
  g = K.somarNota(g, 'Brussolo Ristorante', 'ideias', { ...K.NOTA_VAZIA, titulo: 'Bastidor', formato: 'Reels' }, '', new Date(agora.getTime() + 1000));
  const N = K.notasDe(K.lerGuardado(JSON.stringify(g)), 'Brussolo Ristorante');
  assert.deepEqual([N.regras.length, N.ideias.length, N.memoria.length, N.ideias[0].autor], [1, 1, 0, 'Painel']);
  assert.equal(K.notasDe(K.tirarNota(g, 'Brussolo Ristorante', 'regras', N.regras[0].id), 'Brussolo Ristorante').regras.length, 0);
  assert.deepEqual(K.lerGuardado('quebrado{'), {}); assert.deepEqual(K.notasDe({}, 'X'), { regras: [], ideias: [], memoria: [] });
});

test('cérebro: a aba da ficha (números, regras, ideias, pendências) e os registros', () => {
  const itens = [peca({ prazo_iso: '2026-12-01' }), peca({ prazo_iso: '2026-12-20', veiculacao_iso: '2026-12-05' }), peca({ status: 'Ag. Info Cliente' }), peca({ status: 'Em Alteração', prazo_iso: '2026-12-02' }), peca({ status: 'Finalizado', prazo_iso: '2026-11-01' })];
  const notas = { regras: [{ id: 'x1', autor: 'Paulo', em: '2026-12-09T10:00:00Z', texto: 'Sem fundo preto' }], ideias: [{ id: 'x2', titulo: 'Bastidor', formato: 'Reels' }], memoria: [] };
  const C = K.cerebroDe('Brussolo Ristorante', itens, HOJE, notas, { pendencias: ['Falta a logo em vetor'], ideias: [{ titulo: 'Série do chef', formato: 'Reels' }] });
  const base = K.estudoDe('Brussolo Ristorante');
  assert.equal(C.titulo, '@brussoloristorante'); assert.equal(C.paleta.length, Math.min(4, base.paleta.length));
  // o prazo vem antes da veiculação: a 2ª peça não está atrasada; a em alteração com prazo vencido conta como atrasada, não pendência
  assert.deepEqual(C.numeros.map((x) => [x[0], x[1], x[2]]), [[2, 'atrasados', 'perigo'], [2, 'pendências', 'alerta'], [base.datas.length + 2, 'ideias no banco', ''], [base.regras.length + 1, 'regras de arte', '']]);
  assert.deepEqual(C.pendencias.map((p) => p.origem), ['operacao', 'central']);
  assert.equal(C.regras.at(-1).sub, 'Acrescentada no painel por Paulo em 09/12 · guardada neste navegador (o bot ainda não lê)');
  assert.equal(K.notaDasRegras(C), `${base.regras.length} · o VYBES confere em cada peça · 1 só neste navegador`);
  assert.match(C.ideias[0].brief, /^Gancho: /); assert.equal(C.ideias.at(-1).origem, 'central');
  const sem = K.cerebroDe('Cliente Novo', [], HOJE, { regras: [], ideias: [], memoria: [] }, null);
  assert.deepEqual([sem.titulo, sem.estudo, sem.numeros.map((x) => x[0]), K.notaDasRegras(sem)], ['Cliente Novo', null, [0, 0, 0, 0], '']);
  assert.match(sem.frase, /^Ainda sem estudo de identidade/);
  assert.equal(K.daCentral([{ cliente: 'restaurante brussolo', pendencias: ['x'] }], 'Brussolo Ristorante').pendencias[0], 'x'); assert.equal(K.daCentral([], 'X'), null);
  assert.deepEqual(K.linhaDoRegistro({ id: 1, tipo: 'regra_de_marca', titulo: 'Sem fundo preto', status: 'enviado_ao_cliente', resumo: 'r', decisoes: 'd', proximos: null, conteudo: null, origem: 'Claude.ai · gestao', drive_erro: 'Drive 503', criado_em: '2026-12-09T10:00:00Z' }),
    { tipo: 'Regra de marca', titulo: 'Sem fundo preto', sub: '09/12/2026 · enviado ao cliente · Claude.ai · gestao · cópia no Drive falhou', blocos: [['', 'r'], ['Decisões e regras novas', 'd']] });
});

test('cérebro (tela): as nove áreas, a atividade, a lista de clientes e as sinapses', () => {
  const itens = [peca({ prazo_iso: '2026-12-01' }), peca({ veiculacao_iso: '2026-12-20' }), peca({ status: 'Ag. Info Cliente' }), peca({ origem: 'solicitacao', prazo_iso: '2026-12-18' }), peca({ status: 'Finalizado' })];
  const notas = { regras: [{ id: 'x1', texto: 'Sem fundo preto' }], ideias: [], memoria: [] }, base = K.estudoDe('Brussolo Ristorante');
  const A = K.areasDe('Brussolo Ristorante', itens, HOJE, notas, null, { drive: 'https://drive.google.com/x', planejamento: '', documento: false, atas: 2, temFicha: true });
  assert.deepEqual(A.map((a) => a.id), ['identidade', 'regras', 'instagram', 'ideias', 'atrasados', 'producao', 'solicitacoes', 'arquivos', 'aprendizados']);
  const de = (id) => A.find((a) => a.id === id);
  assert.equal(de('identidade').itens.length, base.paleta.length + 3); assert.equal(de('identidade').itens[0].cor, base.paleta[0].hex);
  assert.equal(de('regras').itens.length, base.regras.length + 1); assert.equal(de('regras').nova, 'regras');
  assert.deepEqual([de('atrasados').itens.length, de('producao').itens.length, de('solicitacoes').itens.length], [2, 1, 1]); // 1 atrasado + 1 pendência; a finalizada não entra em lugar nenhum
  assert.deepEqual(de('arquivos').itens.map((i) => [i.titulo, Boolean(i.link), Boolean(i.falta)]), [['Pasta no Drive', true, false], ['Planejamento', false, true], ['Documento de acessos', false, true], ['Reuniões e atas', false, false], ['Perfil no Instagram', true, false]]);
  assert.equal(de('arquivos').itens[3].sub, '2 reuniões registradas');
  const T = K.atividade(A, ''); assert.equal(T[0].i.quando, '2026-12-20'); assert.equal(T.at(-1).i.quando || '', '');
  assert.ok(K.atividade(A, 'operacao').every((x) => x.i.origem === 'operacao')); assert.equal(K.atividade(A, 'navegador').length, 1);
  const c = K.contagemPorOrigem(A); assert.deepEqual([c.operacao, c.navegador, c.central], [4, 1, 0]);
  const L = K.clientesDoCerebro(['Restaurante Brussolo', 'Cliente Novo'], { 'brussolo ristorante': { regras: [{ id: 'x1', texto: 'a' }] } });
  assert.equal(L.length, 20); // os 19 do estudo, um deles pelo nome do cadastro, mais o cliente novo
  assert.deepEqual(L.find((x) => x.nome === 'Restaurante Brussolo'), { nome: 'Restaurante Brussolo', regras: base.regras.length + 1, noCadastro: true });
  assert.deepEqual(L.find((x) => x.nome === 'Cliente Novo'), { nome: 'Cliente Novo', regras: 0, noCadastro: true });
  assert.equal(K.semEtiqueta('Preço alto [NOTICIA_SETOR] e [FICHA]'), 'Preço alto notícia do setor e ficha do cliente');
  const S = K.sinapses({ ultimo: { em: '2026-12-08T22:00:00Z', setor: 'Gastronomia', posicionamento: 'Alta cozinha', oportunidades: [{ texto: 'Delivery [FICHA]', prova: 'Citado na [FICHA]' }], ameacas: [], concorrentes: [{ nome: 'Cantina X', observacao: 'preço menor' }], ideias: [{ formato: 'Reels', titulo: 'Chef na cozinha', porque: 'rende' }], confirmar: ['Abre aos domingos? [INSTAGRAM]'], fontes: { ficha: true, instagram: true, noticiasSetor: 3 } } });
  assert.equal(S.cabeca, '08/12 · 3 fontes · feito pelo Alex com o Qwen'); assert.deepEqual(S.fontes, ['Ficha do cliente', 'Instagram', 'Notícias do setor (3)']);
  assert.deepEqual(S.areas.map(([n, l]) => [n, l.itens.length, l.vazio]), [['Oportunidades', 1, 'Nenhuma com prova.'], ['Ameaças', 0, 'Nenhuma com prova.'], ['Concorrentes', 1, 'Nenhum citado nas fontes.'], ['Ideias', 1, 'Nenhuma.']]);
  assert.deepEqual(S.areas[0][1].itens[0], { texto: 'Delivery ficha do cliente', prova: 'Citado na ficha do cliente' }); assert.equal(S.areas[3][1].itens[0].texto, 'Reels: Chef na cozinha'); assert.deepEqual(S.confirmar, ['Abre aos domingos? Instagram']);
  assert.equal(K.sinapses({ ultimo: null }), null); assert.equal(K.sinapses(undefined), null);
});
