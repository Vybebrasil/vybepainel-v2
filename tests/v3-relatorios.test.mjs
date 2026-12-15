// Relatórios no v3 (v3/src/regras/relatorios.ts): a lista do v3 confere com o que os arquivos do sistema atual registram,
// e o motor monta o documento com os dados entregues por parâmetro (sem os globais do sistema atual).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import * as R from '../v3/src/regras/relatorios.ts';

globalThis.window = globalThis; globalThis.vbIntervalo = () => {}; // o motor se registra em window e liga um intervalo; aqui não liga
const ARQUIVOS = ['vybe-dono-metricas.js', 'vybe-relatorio-graficos.js', 'vybe-relatorio.js', 'vybe-relatorio-producao.js', 'vybe-relatorio-demandas.js', 'vybe-relatorio-equipe.js', 'vybe-relatorio-performance.js', 'v3/src/relatorios/midia.js', 'v3/src/relatorios/rh.js', 'vybe-relatorio-comercial.js', 'vybe-relatorio-ranking.js', 'vybe-relatorio-impressoes.js', 'vybe-relatorio-agenda.js', 'vybe-relatorio-aprovacao.js', 'vybe-relatorio-direcao.js', 'vybe-relatorio-clientes.js', 'vybe-relatorio-gestao.js', 'vybe-relatorio-financas-abas.js', 'vybe-relatorio-financas.js'];
for (const f of ARQUIVOS) await import(pathToFileURL(new URL(`../${f}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')).href);
const M = globalThis.VybeRelatorio;

test('relatórios: a lista do v3 é a do sistema atual', () => {
  const reais = M.modulos();
  assert.deepEqual(R.MODULOS.map((m) => m.id), reais.map((m) => m.id));
  for (const real of reais) { const meu = R.MODULOS.find((m) => m.id === real.id); assert.equal(meu.nome, real.nome); assert.equal(meu.acesso, real.acesso, real.id); assert.equal(meu.agente, real.agente?.nome, real.id);
    assert.deepEqual(meu.abas.map((a) => [a.id, a.nome, a.acesso, Boolean(a.porAlvo)]), real.abas.map((a) => [a.id, a.nome, a.acesso, Boolean(a.porAlvo)]), real.id);
    for (const t of meu.telas) assert.ok(real.telas.includes(t), `${real.id}: ${t}`); }
  assert.deepEqual(R.PERIODOS.map((p) => [...p]), M.PERIODOS);
});

test('relatórios: de que tela é, quem pode e o que escolher', () => {
  const dono = { dono: true, amplo: true }, coord = { dono: false, amplo: true }, time = { dono: false, amplo: false };
  assert.equal(R.relatorioDaRota('rh', 'setor:pessoas', time).id, 'rh'); assert.equal(R.relatorioDaRota('gestor', 'setor:producao', time).id, 'producao'); assert.equal(R.relatorioDaRota('feed', 'setor:producao', time).id, 'producao', 'tela sem relatório próprio usa o do setor');
  assert.equal(R.relatorioDaRota('demandas', 'setor:producao', time).id, 'demandas'); assert.equal(R.relatorioDaRota('projetos', 'setor:producao', time), null, 'RE-22'); assert.equal(R.relatorioDaRota('hoje', '', dono), null); assert.equal(R.relatorioDaRota('loja', '', dono), null);
  assert.equal(R.relatorioDaRota('midia', 'setor:midia', coord), null); assert.equal(R.relatorioDaRota('midia', 'setor:midia', dono).id, 'midia'); assert.equal(R.relatorioDaRota('funil', 'setor:comercial', time), null); assert.equal(R.relatorioDaRota('funil', 'setor:comercial', coord).id, 'comercial'); assert.equal(R.relatorioDaRota('fin_hoje', 'setor:financas', coord), null);
  const rh = R.MODULOS.find((m) => m.id === 'rh'); assert.deepEqual(R.oQue(rh, 'rh', time).opcoes.map((o) => o.nome), ['Só esta tela (Pedidos ao RH)', 'Módulo inteiro', 'Só Produtividade']); assert.equal(R.oQue(rh, 'rh', time).inicial, 'rh'); assert.equal(R.oQue(rh, 'recrutamento', dono).opcoes.length, 5);
  const mi = R.MODULOS.find((m) => m.id === 'midia'); assert.deepEqual(R.oQue(mi, 'midia', dono).opcoes.map((o) => [o.valor, o.nome]), [['', 'Módulo inteiro'], ['hoje', 'Só Hoje'], ['carteira', 'Só Carteira de contas'], ['investimento', 'Só Investimento'], ['cliente', 'Só um cliente']]); assert.equal(R.pedeAlvo(mi, 'cliente'), true); assert.equal(R.pedeAlvo(mi, 'hoje'), false);
  assert.deepEqual(R.alvosDe(mi, [], [{ id: 7, nome: 'Zeta' }, { id: 3, nome: 'Alfa' }]), [{ id: '3', nome: 'Alfa' }, { id: '7', nome: 'Zeta' }]); assert.deepEqual(R.alvosDe(R.MODULOS.find((m) => m.id === 'clientes'), [{ id: 1, nome: 'Hellen', status: 'Ativo' }, { id: 2, nome: 'Antigo', status: 'Inativo' }, { nome: 'Sem id' }], undefined), [{ id: '1', nome: 'Hellen' }, { id: 'Sem id', nome: 'Sem id' }]);
  assert.deepEqual(R.opcoesDoMotor('mes', '', '', 'cliente', { id: '1', nome: 'Hellen' }), { periodo: 'mes', aba: 'cliente', alvo: { id: '1', nome: 'Hellen' } }); assert.equal(R.oQue(R.MODULOS.find((m) => m.id === 'demandas'), 'demandas', time).temEscolha, false);
  assert.deepEqual(R.personalizadoInicial('2026-12-11'), { de: '2026-11-12', ate: '2026-12-11' }); assert.equal(R.problemaDoPeriodo('mes', '', ''), ''); assert.equal(R.problemaDoPeriodo('personalizado', '', '2026-12-11'), 'Escolha as duas datas.'); assert.match(R.problemaDoPeriodo('personalizado', '2026-12-12', '2026-12-11'), /vem antes/);
  assert.deepEqual(R.opcoesDoMotor('personalizado', '2026-11-01', '2026-11-30', 'rh'), { periodo: { inicio: '2026-11-01', fim: '2026-11-30' }, aba: 'rh' }); assert.deepEqual(R.opcoesDoMotor('3m', '', '', ''), { periodo: '3m' });
  assert.equal(R.erroDoRelatorio('Sem acesso a esta aba.'), 'Sem acesso a esta aba.'); assert.match(R.erroDoRelatorio('x'), /\(x\)\. Tente de novo\.$/);
});

test('relatórios: o motor monta Produção e Demandas só com o que o v3 entrega', async () => {
  const peca = (id, o = {}) => ({ id, nome: `Peça ${id}`, cliente: 'Hellen', clientes: ['Hellen'], formato: 'Card', status: 'Pode Fazer', status_color: '#0D74CE', prazo_iso: '2026-12-05', veiculacao_iso: '2026-12-08', responsavel_ids: ['10'], responsaveis: ['Bia Souza'], status_updated_at: '2026-12-01T12:00:00Z', ...o });
  const dados = { pecas: () => [peca('1'), peca('2', { status: 'Finalizado', veiculacao_iso: '2026-12-03' }), peca('3', { veiculacao_iso: '2026-12-20' })], demandas: () => [peca('9', { conclusao_iso: '2026-12-09', tipo: 'Ajuste' })], equipe: () => [{ id: '10', nome: 'Bia Souza' }], clientes: () => [{ id: 1, nome: 'Hellen', ativo: true }] };
  const op = { periodo: 'mes', hoje: '2026-12-11', acesso: { dono: false, dinheiro: false, nome: 'Bia' }, dados, tokens: {}, agora: new Date('2026-12-11T15:00:00Z') };
  const P = await M.relatorioDe('producao', op); assert.equal(P.rel.titulo.length > 0, true); assert.ok(P.rel.numeros.length >= 3); assert.ok(P.rel.secoes.length >= 1); assert.ok(Array.isArray(P.rel.recomendacoes));
  const html = await M.documento('producao', op); assert.match(html, /^<!doctype html>/i); assert.match(html, /Resumo executivo/); assert.match(html, /Heitor/); assert.match(html, /Metodologia e fontes/);
  const A = await M.documento('producao', { ...op, aba: 'semana' }); assert.match(A, /Produção · Semana/);
  const D = await M.documento('demandas', op); assert.match(D, /Demandas/);
  await assert.rejects(M.documento('midia', op), /Sem acesso a este relatório\./);
});
