// A visão Coordenação no v3 (v3/src/regras/coordenacao.ts): o conjunto base, a carga e as sugestões do Heitor, a grade
// manual, os indicadores, o pedido de "Mover" e a linha da carga. As contas são as do sistema atual (coordenacao.gerado.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerarCoordenacao, DESTINO_COORDENACAO } from '../v3/gerar-regras.mjs';
import { PESSOAS } from '../v3/src/regras/equipes.ts';
import { timeDaCoordenacao, baseDaCoordenacao, cargaDoTime, indicadoresDe, gradeDe, limiteDiaDe, montarPedido, perguntaDoPedido, responsaveisDepois, fraseDoDesfazer, heitor, chavesDoLote, partesDaChave, perguntaDoLoteHeitor, serieDaCarga, linhaCargaDoSistemaAtual, faixaDaGrade, faixaDe, janelaDe, resumoTexto, CONTA, ORDEM_CONTAS } from '../v3/src/regras/coordenacao.ts';

const HOJE = '2026-12-03', { DEIVID, BEATRIZ, JADY, RERISTON, TAINARA } = PESSOAS; // quinta-feira
const pessoas = [{ id: DEIVID, nome: 'Deivid Lima' }, { id: BEATRIZ, nome: 'Beatriz Souza' }, { id: JADY, nome: 'Jady Alves' }, { id: RERISTON, nome: 'Reriston Silva' }, { id: TAINARA, nome: 'Tainara Reis' }];
const nome = (id) => pessoas.find((p) => p.id === id)?.nome || '';
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'Alfa', clientes: ['Alfa'], formato: 'Card', grupo: 'Criação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '',
  prazo_iso: '2026-12-02', veiculacao_iso: '2026-12-04', responsavel_ids: [BEATRIZ], responsaveis: ['Beatriz Souza'], tem_briefing: null, origem: 'conteudo', ...o });
const time = timeDaCoordenacao(pessoas);

test('as contas são as do sistema atual (trecho copiado, em dia com a fonte); time, limites e conjunto base', () => {
  assert.equal(readFileSync(DESTINO_COORDENACAO, 'utf8').split(String.fromCharCode(13)).join(''), gerarCoordenacao(), 'vybe-mundo-coordenacao.js mudou: rode node v3/gerar-regras.mjs');
  assert.deepEqual(time.map((p) => [p.id, p.disciplina, p.limiteSemana, p.papel]), [[DEIVID, 'design', 14, 'Direção de Arte'], [BEATRIZ, 'design', 14, 'Designer'], [JADY, 'design', 14, 'Designer Jr.'], [RERISTON, 'audiovisual', 24, 'Edição & Motion']]);
  const base = baseDaCoordenacao([peca(), peca({ status: 'Finalizado' }), peca({ origem: 'solicitacao' })]);
  assert.equal(base.length, 1);
  assert.deepEqual([janelaDe('semana', HOJE), faixaDe(janelaDe('semana', HOJE)), faixaDe(janelaDe('dia', HOJE)), faixaDe(janelaDe('mes', HOJE))], [{ inicio: '2026-11-30', fim: '2026-12-06' }, '30 nov a 06 dez', '03 dez', '01 a 31 dez']);
  assert.deepEqual(ORDEM_CONTAS.map((k) => CONTA[k][1]), ['atrasadas', 'para aprovação', 'aguardando você', 'no ar hoje', 'vão ao ar', 'da semana']);
  // O limite por dia: o da pessoa (pelo id do Monday casado com o sujeito), o padrão da série, ou 5.
  assert.equal(limiteDiaDe(null)(BEATRIZ), 5);
  const S = { limite_dia: { padrao: 4, pessoas: { 7: 6 } }, carga: { a: { sujeito: 7, monday: BEATRIZ } } };
  assert.deepEqual([limiteDiaDe(S)(BEATRIZ), limiteDiaDe(S)(JADY)], [6, 4]);
});

test('carga e sugestões do Heitor: quem recebe o que está sem ninguém, as trocas e o lote', () => {
  const itens = [
    ...Array.from({ length: 8 }, () => peca({ formato: 'Carrossel', veiculacao_iso: '2026-12-05' })),   // Beatriz: 16 pontos (limite 14)
    peca({ id: 'vybe:s1', responsavel_ids: [], responsaveis: [], veiculacao_iso: '2026-12-04' }),             // sem ninguém, design
    peca({ id: 'vybe:s2', responsavel_ids: [], responsaveis: [], formato: 'Reels', veiculacao_iso: '2026-12-04' }), // sem ninguém, audiovisual
    peca({ id: 'vybe:x', responsavel_ids: [], responsaveis: [], prazo_iso: '', veiculacao_iso: '' }),         // sem data: fora da conta
    peca({ id: 'vybe:t', responsavel_ids: [TAINARA], veiculacao_iso: '2026-12-04' }),                         // só gente de fora do time
  ];
  const r = cargaDoTime(itens, time, HOJE, 'semana'), bia = r.pessoas.find((p) => p.id === BEATRIZ);
  assert.deepEqual([bia.pontos, bia.limite, bia.pct, bia.nivel, r.semData], [16, 14, 114, 'sobrecarregada', 1]);
  assert.deepEqual(r.semDono.map((x) => [x.d.id, x.disciplina, x.sugerido === RERISTON, x.ordem.length]), [['vybe:s1', 'design', false, 3], ['vybe:s2', 'audiovisual', true, 1]]);
  assert.ok(r.trocas.length >= 1 && r.trocas.every((t) => t.de === BEATRIZ && t.para !== BEATRIZ));
  const H = heitor(r, indicadoresDe(itens, time, HOJE).listas, nome);
  assert.deepEqual([H.numeros.semNinguem, H.numeros.acima, H.numeros.carga.sub], [{ n: 2, sub: '1 design · 1 motion' }, { n: 1, total: 4, sub: 'Beatriz 16 / 14 · 114%' }, `${H.totPontos} / 66 pontos`]);
  assert.match(H.apoio, /^Beatriz acima do limite · 2 sem ninguém$/); assert.equal(H.primeira.rotulo, 'Atribuir a 1ª');
  assert.match(H.frases, /^Na semana, Beatriz está com 16 de 14 pontos \(114%\)\./);
  const chaves = chavesDoLote(r);
  assert.deepEqual(partesDaChave(chaves[0]), { tipo: 'atribuir', id: 'vybe:s1', de: '', para: r.semDono[0].sugerido });
  assert.deepEqual(partesDaChave(`trocar:vybe:9:${BEATRIZ}:${JADY}`), { tipo: 'trocar', id: 'vybe:9', de: BEATRIZ, para: JADY });
  assert.equal(perguntaDoLoteHeitor(['atribuir:vybe:1:2', 'atribuir:vybe:2:2', 'trocar:vybe:3:1:2']), 'Atribuir 2 peças e fazer 1 troca, uma por vez?');
  // Limites por período: dia = 1/5, mês = 4,3×.
  assert.deepEqual([cargaDoTime(itens, time, HOJE, 'dia').pessoas.map((p) => p.limite), cargaDoTime(itens, time, HOJE, 'mes').pessoas.map((p) => p.limite)], [[3, 3, 3, 5], [60, 60, 60, 103]]);
  // A linha da carga: o mesmo total e o mesmo limite do gráfico do sistema atual.
  const s = serieDaCarga(r, HOJE), html = linhaCargaDoSistemaAtual(r, itens, HOJE);
  assert.match(html, new RegExp(`aria-label="Carga do time: ${s.serie.at(-1)} de ${s.limite} pontos"`));
  assert.deepEqual([s.dias.length, s.ateHoje, s.limite, serieDaCarga(cargaDoTime(itens, time, HOJE, 'dia'), HOJE)], [7, 4, 66, null]);
});

test('grade manual, indicadores e o pedido de Mover', () => {
  const itens = [
    peca({ id: 'vybe:a', prazo_iso: '2026-12-03', veiculacao_iso: '2026-12-10', responsavel_ids: [BEATRIZ] }),
    peca({ id: 'vybe:b', prazo_iso: '2026-12-03', veiculacao_iso: '2026-12-03', responsavel_ids: [BEATRIZ] }),
    peca({ id: 'vybe:c', prazo_iso: '2026-11-25', veiculacao_iso: '2026-12-05', responsavel_ids: [JADY], status: 'Para aprovação' }),   // "Antes" pela referência prazo
    peca({ id: 'vybe:d', prazo_iso: '2026-12-04', veiculacao_iso: '2026-12-08', responsavel_ids: [], responsaveis: [] }),
    peca({ id: 'vybe:e', prazo_iso: '', veiculacao_iso: '2026-12-09', responsavel_ids: [JADY] }),                                         // sem prazo: fora da grade
    peca({ id: 'vybe:f', prazo_iso: '2026-12-03', responsavel_ids: [TAINARA] }),                                                           // só de fora do time
  ];
  const g = gradeDe({ itens, time, hoje: HOJE, periodo: 'semana', desloca: 0, ref: 'prazo', pessoa: 'todos', limiteDia: () => 1 });
  assert.deepEqual(g.cols.map((c) => c.inicio), ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']); // sábado e domingo vazios saem
  const bia = g.todas.find((l) => l.id === BEATRIZ), jady = g.todas.find((l) => l.id === JADY), qui = 3;
  assert.deepEqual([bia.celulas[qui].n, bia.celulas[qui].limite, bia.celulas[qui].passou, bia.celulas[qui].repetidos, jady.antes.n, g.antes, g.semData, g.ninguem.celulas[4].n], [2, 1, true, [{ cliente: 'Alfa', n: 2 }], 1, 1, 1, 1]);
  assert.deepEqual(resumoTexto(g), ['1 dia passa do limite', '1 cliente repetido']);
  assert.equal(faixaDaGrade(g), '30/11 a 06/12');
  assert.equal(gradeDe({ itens, time, hoje: HOJE, periodo: 'semana', desloca: 0, ref: 'prazo', pessoa: 'todos', limiteDia: () => 5, busca: 'nada-disso' }).todas.find((l) => l.id === BEATRIZ).celulas[qui].visiveis.length, 0); // o filtro só esconde
  const I = indicadoresDe(itens, time, HOJE);
  assert.deepEqual([I.listas.hoje.map((d) => d.id), I.listas.aguardando.map((d) => d.id), I.listas.aprovar.map((d) => d.id), I.listas.atrasadas.map((d) => d.id), I.ninguem, I.total], [['vybe:b'], ['vybe:d'], ['vybe:c'], ['vybe:c'], 1, 5]);
  // Mover: de Beatriz para Reriston (audiovisual) na sexta; o prazo fica a 6 dias do ar; a célula de destino não passa do limite.
  const a = itens[0], p = montarPedido(g, a, { de: BEATRIZ, para: RERISTON, col: 4 });
  assert.deepEqual([p.dataDe, p.dataPara, p.campo, p.avisos], ['2026-12-03', '2026-12-04', 'prazo', [{ t: '6 dias antes do ar' }, { t: 'Fora da disciplina' }]]);
  assert.equal(perguntaDoPedido(p, nome), 'Passar para Reriston e mudar o prazo para sex 04/12?');
  assert.deepEqual(responsaveisDepois(a, BEATRIZ, RERISTON), [RERISTON]);
  assert.equal(fraseDoDesfazer(p, { pessoa: true, data: true }, nome), `${a.nome}: com Reriston · prazo 04/12`);
  // Para a célula cheia da Beatriz: passa do limite (em vermelho); mesma pessoa e mesmo dia não é pedido.
  assert.deepEqual(montarPedido(g, itens[2], { de: JADY, para: BEATRIZ, col: 3 }).avisos.find((x) => x.r), { t: 'Passa do limite: 3/1', r: true });
  assert.equal(montarPedido(g, a, { de: BEATRIZ, para: BEATRIZ, col: 3 }), null);
  // Pela veiculação, mexer na data avisa que é a data do cliente; prazo depois da veiculação também.
  const gv = gradeDe({ itens, time, hoje: HOJE, periodo: 'semana', desloca: 0, ref: 'veiculacao', pessoa: 'todos', limiteDia: () => 5 });
  assert.deepEqual(montarPedido(gv, itens[1], { de: BEATRIZ, para: BEATRIZ, col: 0 }).avisos.map((x) => x.t), ['Data do cliente', 'Prazo depois da veiculação']);
  for (const t of ['Data do cliente', 'Prazo depois da veiculação', 'antes do ar', 'Passa do limite: ', 'Fora da disciplina']) assert.ok(readFileSync('vybe-mundo-coordenacao.js', 'utf8').includes(t), t);
});
