// Os relatórios de Mídia e de RH do v3 (v3/src/relatorios/): cada erro que o inventário achou no do sistema atual.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { NOME_DO_TOM, tipoDe } from '../v3/src/regras/midia.ts';

globalThis.window = globalThis; globalThis.vbIntervalo = () => {};
const carregar = (f) => import(pathToFileURL(new URL(`../${f}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')).href);
for (const f of ['vybe-dono-metricas.js', 'vybe-relatorio-graficos.js', 'vybe-relatorio.js', 'vybe-relatorio-producao.js', 'v3/src/relatorios/midia.js', 'v3/src/relatorios/rh.js']) await carregar(f);
const M = globalThis.VybeRelatorio, MD = globalThis.VybeRelMidia, RH = globalThis.VybeRelRh;
const texto = (rel) => JSON.stringify(rel, (k, v) => (typeof v === 'function' ? undefined : v));
const base = (api, extra = {}) => ({ periodo: 'mes', hoje: '2026-12-11', acesso: { dono: true, dinheiro: true, nome: 'Paulo' }, dados: { pecas: () => [], demandas: () => [], equipe: () => [], clientes: () => [] }, tokens: {}, api, ...extra });

test('os arquivos do sistema atual continuam como estão (as correções moram só no v3)', () => {
  assert.match(readFileSync('vybe-relatorio-midia.js', 'utf8'), /a: 'Pede olho', g: 'Andando', n: 'Sem dado'/); assert.match(readFileSync('vybe-relatorio-rh.js', 'utf8'), /vencem'\)\} ou já venceu/);
});

// ---------------- RH ----------------
const rhApi = (o = {}) => async (area, p) => { assert.equal(area, 'setor_pessoas');
  if (p.aba === 'produtividade') return { ranking: [{ nome: 'Bia', score: 80, entregues: 10, meta: 8, atrasadas: 0, cargoNome: 'Design' }] };
  if (p.aba === 'rh') return { indicadores: { abertos: 0, foraDoPrazo: 0 }, pedidos: [], ferias: [], aniversarios: [{ nome: 'Jady', dia: '12-20' }, { nome: 'Breno', dia: '01-05' }, { nome: 'Ana', dia: '01-20' }, { nome: 'Rui', dia: '12-05' }], climaResultado: o.clima || null };
  if (p.aba === 'recrutamento') return o.semRec ? null : { etapas: ['Inscrito', 'Entrevista', 'Contratado'], vagas: [{ id: 'v1', titulo: 'Designer', status: 'aberta', aberta_em: '2026-11-01' }, { id: 'v2', titulo: 'Antiga', status: 'fechada' }], candidatos: [{ vaga_id: 'v1', etapa: 'Entrevista' }, { vaga_id: 'v1', etapa: 'Triagem' }, { vaga_id: 'v2', etapa: 'Inscrito' }], indicadores: { tempoMedio: { dias: 12 } } };
  if (p.aba === 'documentos') return o.semDocs ? null : { avisoDias: 30, tipos: { nda: 'Termo de confidencialidade', contrato: 'Contrato' }, documentos: [{ pessoa_nome: 'Bia', tipo: 'nda', titulo: 'NDA', situacao: 'vencido', renovacao: '2026-11-01' }, { pessoa_nome: 'Rui', tipo: 'contrato', titulo: 'CLT', situacao: 'renovar', renovacao: '2026-12-20' }, { pessoa_nome: 'Ana', tipo: 'contrato', titulo: 'CLT', situacao: 'em_dia' }, { pessoa_nome: 'Jady', tipo: 'nda', titulo: 'NDA', situacao: 'sem_renovacao' }, { pessoa_nome: 'Ex', tipo: 'contrato', titulo: 'CLT', situacao: 'encerrado' }] };
  return null; };

test('RH: aniversários atravessam a virada do ano (RL-10)', async () => {
  const u = { diasEntre: (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) };
  assert.deepEqual(RH.proximosAniversarios([{ nome: 'Jady', dia: '12-20' }, { nome: 'Breno', dia: '01-05' }, { nome: 'Ana', dia: '01-20' }, { nome: 'Rui', dia: '12-05' }, { nome: 'Hoje', dia: '12-11' }, { nome: 'x', dia: 'ruim' }], '2026-12-11', u).map((a) => [a.nome, a.em]), [['Hoje', 0], ['Jady', 9], ['Breno', 25]]);
  const { rel } = await M.relatorioDe('rh', base(rhApi())), t = texto(rel); assert.match(t, /Aniversários nos próximos 30 dias: Jady \(20\/12\), Breno \(05\/01\)\./);
});

test('RH: o aviso de documentos não some com o clima e concorda; encerrado fica fora (RL-3, RL-7, RL-8)', async () => {
  const { rel } = await M.relatorioDe('rh', base(rhApi({ clima: { liberado: true, trimestre: '2026-T4', enps: 40, respostas: 5, promotores: 3, detratores: 1, dimensoes: [] } })));
  assert.ok(rel.resumo.includes('2 documentos vencidos ou a vencer: renovar.'), rel.resumo.join(' | ')); assert.ok(rel.resumo.some((x) => x.startsWith('Clima (2026-T4)'))); assert.doesNotMatch(texto(rel), /ou já venceu/);
});

test('RH · Documentos: nomes no lugar das chaves, só os ativos, e sem leitura não inventa zeros (RL-1, RL-2, RL-4, RL-6, RL-7)', async () => {
  const { rel } = await M.relatorioDe('rh', base(rhApi(), { aba: 'documentos' })), t = texto(rel);
  assert.equal(rel.resumo[0], '4 documentos ativos do time: 1 vencido, 1 a vencer, 1 em dia, 1 sem validade; 1 encerrado fica fora da conta.'); assert.doesNotMatch(t, /em_dia|sem_renovacao/);
  assert.equal(rel.numeros[0].valor, '4'); assert.match(t, /Termo de confidencialidade/); assert.doesNotMatch(t, /"rotulo":"nda"/); assert.match(t, /É o retrato de hoje/);
  await assert.rejects(M.relatorioDe('rh', base(rhApi({ semDocs: true }), { aba: 'documentos' })), /Os documentos não foram lidos/);
  await assert.rejects(M.relatorioDe('rh', base(rhApi({ semRec: true }), { aba: 'recrutamento' })), /O recrutamento não foi lido/);
});

test('RH · Recrutamento: o funil é o da tela e o tempo diz de onde conta (RL-5, RL-7)', async () => {
  const { rel } = await M.relatorioDe('rh', base(rhApi(), { aba: 'recrutamento' })), funil = rel.secoes.find((s) => s.titulo === 'Candidatos por etapa');
  assert.deepEqual(funil.grafico.rotulos, ['Entrevista'], 'só vaga aberta e etapa configurada: "Triagem" e a vaga fechada ficam fora'); assert.equal(rel.numeros.find((n) => n.rotulo === 'Tempo de contratação').porque, 'Da entrada do candidato no funil até a contratação.');
});

// ---------------- MÍDIA ----------------
const CLIENTES = [{ id: 1, nome: 'Alfa' }, { id: 2, nome: 'Beta' }, { id: 3, nome: 'Gama' }];
const mdApi = (o = {}) => async (area, p) => { assert.equal(area, 'midia');
  if (p.acao === 'carteira') return { clientes: o.clientes || CLIENTES };
  if (p.acao === 'rotina') return { hoje: '2026-12-11', fixos: [{ chave: 'gasto', tom: 'rotina', cadencia: 'dia', titulo: 'Conferir o gasto' }, { chave: 'resumo', tom: 'rotina', cadencia: 'semana', titulo: 'Mandar o resumo' }], checks: [{ cliente_id: '0', chave: 'gasto' }, { cliente_id: '1', chave: 'resumo' }], historico: [] };
  if (p.acao === 'historico') return { semanas: [] };
  const id = Number(p.cliente_id), sete = p.dias === 7;
  if (id === 1) return { meta: { estado: 'ok', investido: 1000, investido_anterior: 800, resultados: 100, conversas: 100, tipo_resultado: 'messages', custo_resultado: 10, sinal: { tom: 'g', motivo: '' }, campanhas: [{ nome: 'C1', investido: 600, resultados: 60, custo_resultado: 10, tipo_resultado: 'messages' }], alertas: sete ? [{ chave: 'freq', tom: 'a', cadencia: 'dia', titulo: 'Frequência acima de 3' }, { chave: 'resumo', tom: 'a', cadencia: 'semana', titulo: 'Resumo da semana' }] : [] } };
  if (id === 2) return { meta: { estado: 'pagamento' } };
  return { meta: { estado: o.gama || 'ok', investido: 500, resultados: 0, sinal: { tom: 'n', motivo: '' }, alertas: [] } }; };

test('Mídia: as palavras são as da tela (MI-24)', () => {
  assert.deepEqual(MD.TOM, NOME_DO_TOM); for (const [k, v] of Object.entries(MD.TIPO)) assert.equal(v, tipoDe(k, 1), k);
});

test('Mídia: pagamento pendente pede ação e o pior alerta dos 7 dias vale (MI-4)', async () => {
  assert.deepEqual(MD.sinalDaFicha({ meta: { estado: 'pagamento' } }), { tom: 'r', motivo: 'Conta com pagamento pendente no Meta.' });
  assert.deepEqual(MD.sinalDaFicha({ meta: { estado: 'ok', sinal: { tom: 'g', motivo: '' } }, alertas: [{ tom: 'a', titulo: 'Frequência acima de 3' }] }), { tom: 'a', motivo: 'Frequência acima de 3 (7 dias até ontem).' });
  assert.equal(MD.sinalDaFicha({ meta: { estado: 'ok', sinal: { tom: 'r', motivo: 'Verba parou.' } }, alertas: [{ tom: 'a', titulo: 'x' }] }).tom, 'r');
  const { rel } = await M.relatorioDe('midia', base(mdApi()));
  assert.equal(rel.numeros.find((n) => n.rotulo === 'Contas que pedem ação').valor, '1'); assert.equal(rel.numeros.find((n) => n.rotulo === 'Contas de olho').valor, '1');
  assert.ok(rel.resumo.some((x) => /^1 conta pede ação: Beta \(conta com pagamento pendente no Meta\)\.$/.test(x)), rel.resumo.join(' | '));
  assert.match(texto(rel), /R\$\s?10(,00)? \/ conversa/); assert.doesNotMatch(texto(rel), /\/ messages|Pede olho|Andando/);
});

test('Mídia: a rotina é a da tela e os avisos por cliente aparecem (MI-21, MI-22)', async () => {
  const itens = MD.itensDaRotina([{ c: { id: 1, nome: 'Alfa' }, alertas: [{ chave: 'resumo', titulo: 'Resumo' }] }], { fixos: [{ chave: 'resumo', titulo: 'Mandar' }], checks: [{ cliente_id: '1', chave: 'resumo' }] });
  assert.deepEqual(itens.map((i) => [i.cliente_id, i.feito]), [['1', true], ['0', false]], 'o check de um cliente não marca o item fixo de mesma chave');
  const { rel } = await M.relatorioDe('midia', base(mdApi(), { aba: 'hoje' }));
  assert.equal(rel.numeros[0].valor, '2 de 4'); assert.equal(rel.numeros[1].valor, '2'); assert.match(rel.resumo[0], /2 de 4 itens da rotina estão feitos \(2 fixos do gestor e 2 alertas de clientes\)/);
  const avisos = rel.secoes.find((s) => s.titulo === 'Avisos por cliente'); assert.deepEqual(avisos.tabela.linhas, [['Alfa', 'Frequência acima de 3', 'De olho', 'não'], ['Alfa', 'Resumo da semana', 'De olho', 'sim']]);
  assert.equal(rel.numeros.find((n) => n.rotulo === 'Contas para olhar').valor, '2');
  const inteiro = (await M.relatorioDe('midia', base(mdApi()))).rel; assert.equal(inteiro.numeros.find((n) => n.rotulo === 'Rotina de hoje').valor, '2 de 4');
});

test('Mídia: a frase do pagamento, as campanhas e o corte da carteira (MI-23, MI-25, MI-26)', async () => {
  const { rel } = await M.relatorioDe('midia', base(mdApi()));
  assert.ok(rel.resumo.includes('1 conta está com pagamento pendente.'), rel.resumo.join(' | ')); assert.doesNotMatch(rel.resumo.join(' '), /0 clientes estão sem conta/);
  const semConta = (await M.relatorioDe('midia', base(mdApi({ gama: 'sem_conta' })))).rel; assert.ok(semConta.resumo.includes('1 cliente está sem conta de anúncios ligada no VybeHub e 1 conta está com pagamento pendente.'));
  const inv = (await M.relatorioDe('midia', base(mdApi(), { aba: 'investimento' }))).rel; assert.ok(inv.numeros.some((n) => n.rotulo === 'Campanhas listadas' && /não diz se estão ativas/.test(n.porque))); assert.ok(!inv.numeros.some((n) => n.rotulo === 'Campanhas ativas')); assert.ok(inv.numeros.some((n) => n.rotulo === 'Custo por conversa'));
  assert.doesNotMatch(texto(rel.metodologia), /leu os primeiros/);
  const muitos = Array.from({ length: MD.MAX_CLIENTES + 3 }, (_, i) => ({ id: 100 + i, nome: `C${String(i).padStart(2, '0')}` }));
  const cortado = (await M.relatorioDe('midia', base(mdApi({ clientes: muitos }), { aba: 'carteira' }))).rel; assert.match(texto(cortado.metodologia), /A carteira tem 43 clientes e o relatório leu os primeiros 40, em ordem alfabética: os totais não incluem os outros 3\./);
});

test('Mídia: a ficha que a tela já leu não é pedida de novo, e o relatório avisa o andamento', async () => {
  const pedidos = [], api = mdApi(), contando = async (area, p) => { if (p.acao === 'cliente') pedidos.push(`${p.cliente_id}:${p.dias}`); return api(area, p); };
  const semMemoria = (await M.relatorioDe('midia', base(contando))).rel; assert.equal(pedidos.length, 6, '3 clientes × 30 e 7 dias');
  pedidos.length = 0; const passos = [];
  globalThis.vybeFichaDaMidia = (id, dias) => (id === '3' ? null : api('midia', { acao: 'cliente', cliente_id: id, dias })); globalThis.vybeAndamentoDoRelatorio = (f, t) => passos.push(`${f}/${t}`);
  try { const comMemoria = (await M.relatorioDe('midia', base(contando))).rel;
    assert.deepEqual(pedidos.sort(), ['3:30', '3:7'], 'só o cliente que a tela ainda não leu vai ao servidor'); assert.deepEqual(comMemoria.numeros.map((n) => n.valor), semMemoria.numeros.map((n) => n.valor), 'os números são os mesmos');
    assert.equal(passos[0], '0/6'); assert.equal(passos.at(-1), '6/6');
    pedidos.length = 0; await M.relatorioDe('midia', base(contando, { aba: 'carteira' })); assert.deepEqual(pedidos, ['3:30'], 'a Carteira não usa os 7 dias');
    globalThis.vybeFichaDaMidia = () => { throw new Error('memória quebrada'); }; pedidos.length = 0; await M.relatorioDe('midia', base(contando, { aba: 'carteira' })); assert.equal(pedidos.length, 3, 'memória com defeito: lê do servidor');
  } finally { delete globalThis.vybeFichaDaMidia; delete globalThis.vybeAndamentoDoRelatorio; }
});
