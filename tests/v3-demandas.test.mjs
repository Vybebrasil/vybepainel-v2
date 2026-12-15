// A tela Demandas no v3 (v3/src/regras/demandas.ts): visões, filtros, números, ordenação, arrumações, calendário,
// preferências e lote. Onde o sistema atual tem a regra em escopo global, o teste compara com o trecho copiado
// (demandas.gerado.js); os acidentes corrigidos têm teste próprio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerarDemandas, DESTINO_DEMANDAS } from '../v3/gerar-regras.mjs';
import { criarDemandas } from '../v3/src/regras/demandas.gerado.js';
import * as R from '../v3/src/regras/demandas.ts';

const HOJE = '2026-12-03'; // quinta-feira
const EU = '10';
let n = 0;
const dem = (o = {}) => ({ id: `vybe:${++n}`, nome: `Pedido ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Impresso', grupo: 'A Fazer', grupo_id: 'novo_grupo_mkmkjdqd', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '#fc0',
  prazo_iso: '2026-12-05', veiculacao_iso: '2026-12-07', conclusao_iso: '2026-12-07', responsavel_ids: [EU], responsaveis: ['Ana Lima'], tem_briefing: true, origem: 'solicitacao', tarefas: 0, tarefas_feitas: 0, ...o });
const carteiraDe = R.criarCarteira([{ nome: 'Hellen', responsavel: 'Vinícius' }, { nome: 'Antonov', responsavel: 'Sem responsável geral' }]);
const ctx = { hoje: HOJE, eu: EU, carteiraDe };
const F = R.FILTROS_PADRAO;
const base = [
  dem({ id: 'a', prazo_iso: '2026-12-01' }),                                             // atrasada, minha
  dem({ id: 'b', prazo_iso: HOJE, status: 'Em execução', status_chave: 'em_execucao' }),  // vence hoje
  dem({ id: 'c', prazo_iso: '2026-12-09', status: 'Em Andamento', status_chave: 'em_andamento', responsavel_ids: [], responsaveis: [], cliente: 'Gonzalez', clientes: ['Gonzalez'] }), // semana (limite), sem responsável
  dem({ id: 'd', prazo_iso: '2026-12-10', formato: '', responsavel_ids: ['11'], responsaveis: ['Beto Sá'], cliente: 'Hellen', clientes: ['Hellen'] }),   // fora da semana, sem tipo
  dem({ id: 'e', prazo_iso: '', conclusao_iso: '', veiculacao_iso: '', status: 'Para Aprovação', status_chave: 'para_aprovacao' }),                      // sem data
  dem({ id: 'f', prazo_iso: '2026-11-20', status: 'Feito', status_chave: 'feito', grupo: 'Concluídas', grupo_id: 'novo_grupo_mkkyx8pv' }),               // concluída (não atrasa)
  dem({ id: 'g', prazo_iso: '2026-12-04', status: 'Alteração', status_chave: 'alteracao', clientes: ['VOA', 'Antonov'], formato: 'Vídeo', prioridade: 'Alta', tarefas: 3, tarefas_feitas: 1 }),
];
const ids = (l) => l.map((d) => d.id).join('');

test('o trecho copiado está em dia; visões, atrasada, urgência e carteira batem com o sistema atual', () => {
  assert.equal(readFileSync(DESTINO_DEMANDAS, 'utf8').split(String.fromCharCode(13)).join(''), gerarDemandas(), 'vybe-demandas.js, vybe-config.js ou vybe-core.js mudou: rode node v3/gerar-regras.mjs');
  const L = criarDemandas(); L.preparar(HOJE, { id: EU, nome: 'Ana Lima' }, [{ nome: 'Hellen', responsavel: 'Vinícius' }, { nome: 'Antonov', responsavel: 'Sem responsável geral' }]);
  assert.deepEqual(R.VISOES, L.VISOES_DEMANDAS); assert.deepEqual(R.DEMANDA_CONCLUIDA, L.DEMANDA_CONCLUIDA);
  for (const d of base) {
    for (const v of Object.keys(R.VISOES)) assert.equal(R.pertenceVisao(d, v, HOJE, EU), L.pertenceVisaoDemanda(d, v), `${d.id} na visão ${v}`);
    assert.equal(R.atrasada(d, HOJE), L.demandaAtrasada(d), `atrasada ${d.id}`);
    assert.equal(R.urgencia(d, HOJE), L.pv2dUrgencia(d, HOJE), `urgência ${d.id}`);
  }
  // Carteira: o cadastro manda (Hellen passou para o Vinícius; Antonov ficou sem responsável geral); sem cadastro, a divisão combinada.
  assert.deepEqual(['VOA', 'Gonzalez', 'Hellen', 'Antonov', 'Ninguém'].map(carteiraDe), ['vinicius', 'ewerton', 'vinicius', '', '']);
  assert.deepEqual(['VOA', 'Gonzalez', 'Hellen', 'Antonov'].map((c) => carteiraDe(c)), ['VOA', 'Gonzalez', 'Hellen', 'Antonov'].map((c) => L.carteiraDoCliente(c)));
});

test('visões e filtros: cada um recorta o que diz, e trocar de visão zera status, atrasadas e pessoa', () => {
  const v = (visao) => ids(R.filtrar(base, { ...F, visao }, ctx));
  assert.deepEqual([v('abertas'), v('minha'), v('atrasadas'), v('sem'), v('semana'), v('concluidas'), v('todas')], ['abcdeg', 'abeg', 'a', 'c', 'bcg', 'f', 'abcdefg']);
  const f = (o) => ids(R.filtrar(base, { ...F, visao: 'todas', ...o }, ctx));
  assert.equal(f({ carteira: 'ewerton' }), 'c'); assert.equal(f({ carteira: 'vinicius' }), 'abdefg');
  assert.equal(f({ busca: 'gonz' }), 'c'); assert.equal(f({ busca: 'pedido 4' }), 'd'); assert.equal(f({ cliente: 'antonov', busca: 'antonov' }), 'g');
  assert.equal(f({ pessoa: '11' }), 'd'); assert.equal(f({ status: 'Feito' }), 'f'); assert.equal(f({ tipo: R.SEM_TIPO }), 'd'); assert.equal(f({ tipo: 'Vídeo' }), 'g');
  assert.equal(f({ atrasadas: true }), 'a'); assert.equal(f({ dia: '2026-12-07' }), 'abcdfg'); assert.equal(f({ dia: HOJE, data: 'prazo' }), 'b');
  // ACIDENTE CORRIGIDO: "em execução" conta e filtra os três nomes.
  assert.equal(f({ status: 'Em execução' }), 'bc');
  assert.deepEqual(R.escolherVisao({ ...F, status: 'Feito', atrasadas: true, pessoa: '11', tipo: 'Vídeo' }, 'sem'), { ...F, visao: 'sem', tipo: 'Vídeo' });
  assert.deepEqual([R.escolherStatus(F, 'Feito').visao, R.escolherStatus({ ...F, visao: 'concluidas' }, 'Pode Fazer').visao, R.escolherStatus({ ...F, status: 'Feito' }, 'Feito').status], ['concluidas', 'abertas', '']);
  assert.deepEqual(R.escolherCliente(F, 'VOA'), { ...F, cliente: 'VOA', busca: 'VOA' }); assert.equal(R.escolherCliente({ ...F, cliente: 'VOA', busca: 'VOA' }, 'voa').cliente, '');
  assert.equal(R.digitarBusca({ ...F, cliente: 'VOA', busca: 'VOA' }, 'vo').cliente, '');
  // ACIDENTE CORRIGIDO: limpar volta para "Em aberto" e guarda o modo de data.
  assert.deepEqual(R.limpar({ ...F, visao: 'todas', carteira: 'ewerton', status: 'Feito', data: 'prazo', dia: HOJE }), { ...F, data: 'prazo' });
});

test('filtros ativos, linha do dia, resumo que filtra e as contagens de cada filtro', () => {
  const pessoas = [{ id: EU, nome: 'Ana Lima' }, { id: '11', nome: 'Beto Sá' }];
  const f = { ...F, visao: 'todas', carteira: 'vinicius', busca: 'voa', cliente: 'VOA', atrasadas: true, status: 'Feito', tipo: R.SEM_TIPO, pessoa: '11', dia: '2026-12-07' };
  assert.deepEqual(R.chips(f, pessoas).map((c) => c.rotulo), ['Vinícius', 'Cliente: VOA', 'atrasadas', 'Feito', 'sem tipo', 'Beto', 'Seg 07/12']);
  assert.deepEqual(R.chips({ ...F, busca: ' card ', pessoa: '99' }, pessoas).map((c) => c.rotulo), ['Em aberto', 'Busca: card', 'uma pessoa']);
  assert.equal(R.tirarChip({ ...f, visao: 'abertas' }, 'visao').visao, 'todas'); assert.deepEqual([R.temOQueLimpar(F), R.temOQueLimpar({ ...F, visao: 'todas' }), R.temOQueLimpar({ ...F, dia: HOJE })], [false, true, true]); assert.equal(R.tirarChip(f, 'cliente').busca, ''); assert.equal(R.tirarChip(f, 'dia').dia, '');
  assert.deepEqual([R.textoDosAtivos(3, 7, true), R.textoDosAtivos(1, 1, false)], [{ conta: '3 de 7', nota: 'filtrando por' }, { conta: '1 solicitação', nota: 'nenhum filtro — está tudo à vista' }]);
  assert.deepEqual([R.textoDoPe(7, 5), R.textoDoPe(7, 6), R.textoDoPe(7, 7)], ['2 escondidas pelos filtros · cada filtro sai no próprio ×', '1 escondida pelos filtros · cada filtro sai no próprio ×', 'Nenhuma demanda escondida pelos filtros']);
  const topo = R.numerosDoTopo(base, HOJE, 'conclusao');
  assert.deepEqual(topo, { abertas: 6, venceHoje: 1, atrasadas: 1, semData: 1 });
  assert.deepEqual([R.linhaDoDia(topo, false), R.linhaDoDia(topo, true)], [['6 abertas', '1 vence hoje', '1 atrasada'], ['6 abertas', '1 sem data']]);
  const r = R.resumo(base, F, ctx);
  assert.deepEqual(r.map((k) => [k.id, k.n, k.rotulo, k.aceso]), [['atrasadas', 1, 'atrasada', false], ['execucao', 2, 'em execução', false], ['pode', 2, 'podem fazer', false], ['minha', 4, 'na minha fila', false], ['sem', 1, 'sem responsável', false], ['semana', 3, 'vencem na semana', false], ['semtipo', 1, 'sem tipo', false]]);
  assert.deepEqual(R.resumo([dem({ prazo_iso: '2026-12-20' })], F, ctx).map((k) => k.id), ['atrasadas', 'execucao', 'pode', 'minha']);
  assert.deepEqual(R.tocarNoResumo({ ...F, visao: 'concluidas' }, 'atrasadas'), { ...F, atrasadas: true, data: 'prazo', visao: 'abertas' });
  assert.equal(R.tocarNoResumo(F, 'execucao').status, 'Em execução'); assert.equal(R.tocarNoResumo({ ...F, status: 'Em Andamento' }, 'execucao').status, '');
  assert.equal(R.tocarNoResumo(F, 'minha').visao, 'minha'); assert.equal(R.tocarNoResumo({ ...F, visao: 'minha' }, 'minha').visao, 'abertas'); assert.equal(R.tocarNoResumo(F, 'semtipo').tipo, R.SEM_TIPO);
  assert.deepEqual(['minha', 'atrasadas', 'concluidas', 'todas'].map(R.mostrarTambem), ['abertas', 'abertas', 'concluidas', 'todas']);
  assert.deepEqual(R.tiposComConta(base), [{ tipo: R.SEM_TIPO, n: 1 }, { tipo: 'Impresso', n: 5 }, { tipo: 'Vídeo', n: 1 }]);
  assert.deepEqual(R.clientesComConta(base, { ...F, cliente: 'VOA', busca: 'VOA' }, ctx), [{ nome: 'Antonov', n: 1 }, { nome: 'Gonzalez', n: 1 }, { nome: 'Hellen', n: 1 }, { nome: 'VOA', n: 4 }]);
  assert.deepEqual(R.pessoasComSolicitacao(base, [...pessoas, { id: '12', nome: 'Caio' }]).map((p) => p.id), [EU, '11']);
  assert.deepEqual(R.statusDoFiltro([{ rotulo: 'Pode Fazer', cor: '#1' }, { rotulo: 'Velho', ativa: false }], base).map((s) => s.rotulo), ['Pode Fazer', 'Em execução', 'Em Andamento', 'Para Aprovação', 'Feito', 'Alteração']);
  assert.deepEqual([R.diaCurto('2026-12-07'), R.diasComSolicitacao(base, 'prazo').length], ['Seg 07/12', 6]);
});

test('ordenar (vazio sempre no fim) e as três arrumações', () => {
  const cat = [{ chave: 'pode_fazer' }, { chave: 'em_execucao' }, { chave: 'para_aprovacao' }, { chave: 'alteracao' }, { chave: 'feito' }];
  assert.equal(ids(R.ordenar(base, { campo: 'prazo_iso', desc: false })), 'fabgcde'); assert.equal(ids(R.ordenar(base, { campo: 'prazo_iso', desc: true })), 'dcgbafe');
  assert.equal(ids(R.ordenar(base, { campo: 'status', desc: false }, cat)), 'adbegfc'); assert.equal(ids(R.ordenar(base, { campo: 'formato', desc: false })), 'abcefgd');
  assert.equal(ids(R.ordenar(base, { campo: 'nada', desc: false })).slice(-1), 'e');
  assert.deepEqual([R.tocarNaOrdem(R.ORDEM_PADRAO, 'veiculacao_iso'), R.tocarNaOrdem(R.ORDEM_PADRAO, 'nome')], [{ campo: 'veiculacao_iso', desc: true }, { campo: 'nome', desc: false }]);
  assert.deepEqual([R.rotuloDaOrdem('urgencia', R.ORDEM_PADRAO), R.rotuloDaOrdem('grupos', { campo: 'formato', desc: true })], ['Lista · ordem: concluída ↑', 'Grupos do quadro · ordem: tipo de demanda ↓']);
  assert.equal(R.CAMPOS_DE_ORDEM.map(([, r]) => r).join(' · '), 'Prazo · Criado em · ID · Demanda · Prévia · Cliente · Responsável · Status · Tipo de demanda · Prioridade · Concluída · Cadastrado por');
  // Urgência: venceu ou hoje, a semana, depois, sem prazo, concluída; dentro da faixa, a ordem escolhida.
  assert.equal(ids(R.porUrgencia(base, { campo: 'prazo_iso', desc: false }, HOJE)), 'abgcdef');
  assert.deepEqual(R.porStatus(base).map((g) => [g.status, ids(g.itens)]), [['Alteração', 'g'], ['Para Aprovação', 'e'], ['Em execução', 'b'], ['Em Andamento', 'c'], ['Pode Fazer', 'ad'], ['Feito', 'f']]);
  const g = R.porGrupo([...base, dem({ id: 'x', grupo: 'Novo', grupo_id: 'outro' })], { campo: 'prazo_iso', desc: false }, HOJE);
  assert.deepEqual(g.map((x) => [x.nome, ids(x.itens), x.conta]), [['Novas Demandas/Ideias', '', 'nada neste filtro'], ['A Fazer', 'abgcde', '1 atrasada de 6'], ['Em Execução', '', 'nada neste filtro'], ['Concluídas', 'f', '1 demanda'], ['Novo', 'x', '1 demanda']]);
  assert.equal(R.peDosVazios(g.filter((x) => !x.itens.length), false), '2 grupos sem nada neste filtro (Novas Demandas/Ideias e mais 1) ficam recolhidos · mostrar');
  assert.equal(R.POR_GRUPO, 6);
});

test('a linha: prazo, tarefas, frase, etapas do pedido e o vazio', () => {
  const [a, , , d, e, f, g] = base;
  assert.deepEqual([R.prazoDaLinha(a, HOJE), R.prazoDaLinha(e, HOJE), R.prazoDaLinha(f, HOJE), R.prazoDaLinha(base[1], HOJE)], [{ texto: '01/12', tom: 'perigo', dica: 'Venceu há 2 dias' }, { texto: 'sem prazo', dica: 'Sem prazo' }, { texto: 'feita', tom: 'pronto', dica: 'Concluída' }, { texto: '03/12', dica: 'Prazo hoje' }]);
  assert.deepEqual([R.tarefasDaLinha(g).texto, R.tarefasDaLinha(a).texto, R.tarefasDaLinha({ ...g, tarefas_feitas: 3 }).feitas], ['1 de 3', '—', true]);
  assert.deepEqual([R.subDaLinha(g), R.subDaLinha(d), R.subDaLinha({ ...d, clientes: [] })], ['VOA +1 · Vídeo', 'Hellen', 'sem cliente']);
  assert.equal(R.fraseDaLinha(g, HOJE, false), 'Ana faz · prazo é 04/12 · conclusão prevista para 07/12 · 1 de 3 tarefas feitas');
  assert.equal(R.fraseDaLinha({ ...a, responsaveis: [], cadastrado_por: 'Bia', criado_em: '2026-11-20T10:00' }, HOJE, true), 'Ninguém pegou ainda · prazo era 01/12 · conclusão prevista para 07/12 · cadastrada por Bia · criada em 20/11');
  assert.deepEqual([R.prioridadeAlta('Alta'), R.prioridadeAlta('Crítica'), R.prioridadeAlta('Média')], [true, true, false]);
  assert.deepEqual(['Nova Demanda', 'Em execução', 'Alteração', 'Para Aprovação', 'Feito'].map(R.etapaDaDemanda), [0, 1, 1, 2, 3]);
  assert.deepEqual([R.vazioDaLista(true, { ...F, status: 'Feito' }).acao, R.vazioDaLista(false, F)], ['Ver todas em aberto', { texto: 'Nenhuma demanda carregada ainda.', acao: 'Criar a primeira' }]);
});

test('calendário: a grade do mês, as fichas do dia, sem data e o campo gravado ao arrastar', () => {
  const dez = R.gradeDoMes('2026-12'), fev = R.gradeDoMes('2026-02');
  assert.deepEqual([dez.length, dez[0][0], dez[0][2], dez.at(-1).at(-1)], [5, { dia: '2026-11-29', fora: true }, { dia: '2026-12-01', fora: false }, { dia: '2027-01-02', fora: true }]);
  assert.deepEqual([fev.length, fev[0][0].dia, fev.at(-1).at(-1).dia], [4, '2026-02-01', '2026-02-28']);
  assert.deepEqual([R.somarMes('2026-12', 1), R.somarMes('2026-01', -1), R.rotuloDoMes('2026-12'), R.mesDe(HOJE)], ['2027-01', '2025-12', 'dezembro de 2026', '2026-12']);
  const porDia = R.itensPorDia(base, 'conclusao');
  assert.equal(ids(porDia.get('2026-12-07')), 'abcdfg'); assert.equal(R.itensPorDia(base, 'prazo').get(HOJE).length, 1);
  assert.deepEqual([R.fichasDoDia(porDia.get('2026-12-07')).mais, R.fichasDoDia(porDia.get('2026-12-07')).fichas.length, R.fichasDoDia(base.slice(0, 2)).mais], [5, 1, 0]);
  assert.equal(ids(R.semDataDe(base, 'conclusao')), 'e');
  assert.deepEqual([R.tituloDoDia(HOJE), R.tituloDoDia('2026-12-07', true), R.contaDoDia(1), R.notaDoCalendario('prazo')], ['Quinta, 03/12', 'Segunda-feira, 07/12/2026', '1 demanda', 'prazo · ponto = status']);
  assert.deepEqual([R.campoDoModo('prazo'), R.campoDoModo('conclusao')], ['prazo', 'veiculacao']);
  assert.equal(R.legenda(base).length, 6);
});

test('preferências (mesma chave e formato do sistema atual) e o lote', () => {
  assert.equal(R.chaveDasPreferencias(7), 'vybe_demandas_preferencias:7');
  const p = { filtros: { ...F, visao: 'semana', status: 'Feito', data: 'prazo', carteira: 'ewerton' }, ordem: { campo: 'nome', desc: true }, calendario: true, id: true, cadastro: false };
  assert.deepEqual(R.lerPreferencias(R.guardarPreferencias(p)), p);
  assert.deepEqual(JSON.parse(R.guardarPreferencias(R.PREFERENCIAS_PADRAO)), { visao: 'abertas', busca: '', cliente: '', status: 'all', pessoa: 'all', tipo: '', atrasadas: false, data: 'conclusao', dia: '', ordem: { campo: 'veiculacao_iso', desc: false }, carteira: 'all', calendario: false, id: false, cadastro: false });
  assert.deepEqual([R.lerPreferencias('{"visao":"xx","status":"all","ordem":{"campo":"zz"}}'), R.lerPreferencias('lixo'), R.lerPreferencias(null)], [R.PREFERENCIAS_PADRAO, R.PREFERENCIAS_PADRAO, R.PREFERENCIAS_PADRAO]);
  const ordem = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual([R.marcarIntervalo(ordem, ['a'], 'a', 'd', true), R.marcarIntervalo(ordem, ordem, 'e', 'c', false), R.marcarIntervalo(ordem, [], 'z', 'b', true)], [['a', 'b', 'c', 'd'], ['a', 'b'], ['b']]);
  assert.deepEqual([R.tituloDoLote(1), R.tituloDoLote(3)], ['1 demanda a alterar', '3 demandas a alterar']);
  assert.deepEqual(R.perguntaDoLote('status', 'Feito', 3), { titulo: 'Aplicar status "Feito" em 3 demandas?', texto: 'A alteração vale para todas as marcadas e cada uma fica registrada no histórico. Em lote a conferência não acontece — 3 demandas vão direto para "Feito".', botao: 'Alterar 3 demandas' });
  assert.deepEqual(R.perguntaDoLote('conclusao', '2026-12-09', 2), { titulo: 'Aplicar conclusão nas 2 demandas selecionadas?', texto: 'Nova data: 09/12/2026.', botao: 'Aplicar data' });
  assert.deepEqual([R.responsaveisDoLote(['1'], '2', 'adicionar'), R.responsaveisDoLote(['1', '2'], '2', 'remover'), R.responsaveisDoLote(['1'], '2', 'so'), R.responsaveisDoLote(['2'], '2', 'adicionar')], [['1', '2'], ['1'], ['2'], ['2']]);
  assert.deepEqual([R.perguntaDeResponsavel('Ana', 'adicionar', 2), R.perguntaDeResponsavel('Ana', 'remover', 1), R.perguntaDeResponsavel('Ana', 'so', 2)], ['Aplicar Ana como responsável em 2 demandas?', 'Aplicar a saída de Ana em 1 demanda?', 'Aplicar só Ana como responsável em 2 demandas?']);
  assert.deepEqual([R.corpoDoLote.status('1', 'Para Aprovação'), R.corpoDoLote.data('1', 'veiculacao', '2026-12-09'), R.corpoDoLote.tipo('1', 'video'), R.corpoDoLote.prioridade('1', ''), R.corpoDoLote.grupo('1', 'g'), R.corpoDoLote.arquivar('1', 'dup')],
    [{ acao: 'status', item: '1', para: 'para_aprovacao' }, { acao: 'veiculacao', item: '1', data: '2026-12-09' }, { acao: 'formato', item: '1', para: ['video'] }, { acao: 'prioridade', item: '1', para: [] }, { acao: 'grupo', item: '1', grupo_id: 'g' }, { acao: 'remover', item: '1', motivo: 'dup' }]);
  assert.deepEqual([R.fimDoLote('Status', 3, []), R.fimDoLote('Status', 2, ['x: erro'])], ['✓ Status aplicado em 3 demandas · seguem marcadas', '2 atualizadas · 1 falhou: x: erro']);
  assert.equal(R.perguntaDeArquivar(1).titulo, 'Arquivar 1 solicitação?');
});
