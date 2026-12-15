// Projetos pontuais (v3/src/regras/projetos.ts), regra a regra do inventário v3/inventario/projetos-pontuais.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../v3/src/regras/projetos.ts';

const HOJE = '2026-12-10'; // quinta-feira
let n = 0;
const et = (o = {}) => ({ id: String(++n), nome: `Etapa ${n}`, responsavel: '3', responsavel_nome: 'Bia Design', inicio: '2026-12-08', fim: '2026-12-15', esforco: 2, feita: false, ...o });
const pj = (o = {}) => ({ id: String(++n), nome: `Projeto ${n}`, tipo: 'evento', cliente: 'VOA', cliente_id: '1', descricao: '', inicio: '2026-12-01', fim: '2026-12-30', status: 'andamento', etapas: [], ...o });

test('situação, próxima, vencidas, quando, período e o tom da etapa', () => {
  const vencida = et({ fim: '2026-12-05' }), antiga = et({ fim: '2026-12-02' }), feita = et({ feita: true, fim: '2026-12-01' }), futura = et({ inicio: '2026-12-12', fim: '2026-12-20' }), curso = et();
  const p = pj({ etapas: [feita, vencida, antiga, curso, futura] });
  assert.deepEqual([P.vencidasDe(p, HOJE).map((e) => e.id), P.proximaDe(p).id, P.vencidasDe(pj({ status: 'concluido', etapas: [vencida] }), HOJE), P.contaEtapas(p.etapas), P.contaEtapas([feita]), P.contaEtapas([]), P.pctEtapas(p.etapas), P.pctEtapas([])],
    [[antiga.id, vencida.id], vencida.id, [], '1 de 5 etapas', '1 de 1 etapa', 'sem etapas', 20, 0]);
  const sit = (o) => P.situacao(pj(o), HOJE).texto;
  assert.deepEqual([sit({ status: 'cancelado' }), sit({ status: 'concluido' }), P.situacao(p, HOJE), sit({ fim: '2026-12-01' }), sit({ status: 'planejado' }), sit({})],
    ['Cancelado', 'Concluído', { texto: 'Etapa vencida', tom: 'perigo' }, 'Passou do fim', 'Planejado', 'No prazo']);
  assert.deepEqual([P.quandoEtapa(feita, HOJE), P.quandoEtapa(et({ fim: '' }), HOJE), P.quandoEtapa(et({ fim: HOJE }), HOJE), P.quandoEtapa(vencida, HOJE), P.quandoEtapa(futura, HOJE)], ['1/12', 'sem data', 'hoje', 'era 5/12', 'dom 20/12']);
  assert.deepEqual([P.periodo({ inicio: '2026-11-03', fim: '2026-11-20' }), P.periodo({ inicio: '2026-11-28', fim: '2026-12-05' }), P.periodo({ inicio: '2026-12-20', fim: '2027-01-10' }), P.periodo({ inicio: '', fim: '' })],
    ['De 3 a 20 de novembro', 'De 28 de novembro a 5 de dezembro', 'De 20 de dezembro de 2026 a 10 de janeiro de 2027', 'sem datas']);
  assert.deepEqual([feita, vencida, curso, futura].map((e) => P.tomDaEtapa(e, HOJE)), ['ok', 'atrasada', 'curso', '']);
  assert.deepEqual([P.dicaDaEtapa(vencida, HOJE), P.dicaDaEtapa(et({ responsavel_nome: null, feita: true }), HOJE), P.entregaDe(pj()), P.entregaDe(pj({ tipo: 'lancamento' })), P.entregaDe(pj({ tipo: 'site' })), P.entregaDe(pj({ fim: '' })), P.nomesJuntos(['Bia Design', 'Rui Motion', 'Dara D']), P.iniciais('Bia Design'), P.iniciais(''), P.dm('2026-12-05'), P.dm('x')],
    ['Bia Design · 8/12 a 5/12 · atrasada', 'sem responsável · 8/12 a 15/12 · feita', 'evento em 30/12', 'no ar em 30/12', 'entrega em 30/12', 'sem data de entrega', 'Bia, Rui e Dara', 'BD', '?', '5/12', '—']);
});

test('filtros, contas, opções e os textos do topo', () => {
  const l = [pj({ nome: 'Festa', etapas: [et({ nome: 'Convites', responsavel_nome: 'Rui Motion' })] }), pj({ nome: 'Site novo', tipo: 'site', cliente: 'Zeta', descricao: 'Lançamento em janeiro' }), pj({ status: 'concluido', tipo: 'campanha' }), pj({ status: 'cancelado', cliente: '' }), pj({ status: 'planejado', tipo: undefined, cliente: '' })];
  const nomes = (f) => P.filtrar(l, { ...P.FILTROS_PADRAO, ...f }).map((p) => p.id);
  assert.deepEqual([nomes({}), nomes({ mostrar: 'encerrados' }), nomes({ busca: 'LANCAMENTO' }), nomes({ busca: 'convites' }), nomes({ busca: 'rui' }), nomes({ cliente: 'Zeta' }), nomes({ resp: 'Rui Motion' }), nomes({ tipo: 'outro' }), nomes({ tipo: 'site', busca: 'festa' })],
    [[l[0].id, l[1].id, l[4].id], [l[2].id, l[3].id], [l[1].id], [l[0].id], [l[0].id], [l[1].id], [l[0].id], [l[4].id], []]);
  assert.deepEqual([P.contas(l), P.opcoes(l).tipos.map(([k]) => k), P.opcoes(l).clientes, P.opcoes(l).responsaveis, P.temFiltro(P.FILTROS_PADRAO), P.temFiltro({ ...P.FILTROS_PADRAO, tipo: 'site' }), P.temFiltro({ ...P.FILTROS_PADRAO, busca: 'x' })],
    [{ abertos: 3, encerrados: 2 }, ['evento', 'site', 'campanha', 'outro'], ['VOA', 'Zeta'], ['Rui Motion'], false, true, false]);
  assert.deepEqual([P.subtitulo(undefined, false, true), P.subtitulo(undefined, true, true), P.subtitulo({ projetos: l }, false, true), P.subtitulo({ projetos: l }, false, false), P.cabecaDaFolha(3, P.FILTROS_PADRAO), P.cabecaDaFolha(1, P.FILTROS_PADRAO), P.cabecaDaFolha(2, { ...P.FILTROS_PADRAO, mostrar: 'encerrados' })],
    ['carregando', 'não deu para abrir', 'evento, lançamento e site · 3 em curso · a linha vermelha é hoje', 'evento, lançamento e site · 3 em curso', '3 projetos em curso', '1 projeto em curso', '2 projetos encerrados']);
});

test('de olho, o cartão do Heitor nos três casos e a carga', () => {
  const com = pj({ nome: 'Festa', etapas: [et({ nome: 'Convites', fim: '2026-12-07' }), et({ nome: 'Roteiro' }), et({ nome: 'Cobertura', inicio: '2026-12-20', fim: '2026-12-22', responsavel_nome: null })] });
  assert.deepEqual(P.deOlho([com, pj({ status: 'concluido', etapas: [et({ fim: '2026-11-01' })] })], HOJE), [{ texto: '1 etapa atrasada', tom: 'perigo' }, { texto: '1 em curso', tom: '' }, { texto: '1 a fazer', tom: '' }, { texto: '15/12 a próxima entrega', tom: '' }]);
  const c = P.cartao([com], HOJE);
  assert.deepEqual([c.caso, c.rotulo, c.numero, c.frase, c.apoio, c.botao, c.segundo, c.projeto.id], ['vencida', 'Heitor · etapa atrasada', '3 dias', 'de atraso em Convites, de Festa', 'Está com Bia. Era para 7/12.', 'Abrir a etapa', 'Trocar o dono', com.id]);
  const semVencida = P.cartao([pj({ nome: 'Site', etapas: [et({ nome: 'Layout' })] })], HOJE), vazio = P.cartao([], HOJE), semData = P.cartao([pj(), pj()], HOJE);
  assert.deepEqual([semVencida.caso, semVencida.numero, semVencida.frase, semVencida.apoio, vazio.caso, vazio.frase, semData.frase, P.cartao([pj({ etapas: [et({ fim: '2026-12-09', responsavel_nome: null })] })], HOJE).apoio],
    ['proxima', '15/12', 'Layout, de Site', 'Com Bia. Nenhuma etapa atrasada.', 'emDia', 'Nenhum projeto andando agora', '2 projetos andando, nenhuma etapa com data', 'Sem responsável. Era para 9/12.']);
  const carga = [{ id: '1', nome: 'Bia Design', pecas: 11, atrasadas: 1, etapas: 5, total: 17, pct: 142 }, { id: '2', nome: 'Rui Motion', pecas: 7, atrasadas: 0, etapas: 2, total: 9, pct: 75 }, { id: '3', nome: 'Sem Etapa', pecas: 3, atrasadas: 0, etapas: 0, total: 3, pct: 25 }, { id: '4', nome: 'Jota', pecas: 0, atrasadas: 0, etapas: 1, total: 1, pct: 8 }];
  assert.deepEqual(P.cargaDosProjetos(carga, 12).map((x) => `${x.nome} ${x.total}/${x.capacidade} ${x.pct} ${x.tom} | ${x.dica}`),
    ['Bia 17/12 100 perigo | Bia Design: 12 demandas e 5 pontos de projeto', 'Rui 9/12 75 alerta | Rui Motion: 7 demandas e 2 pontos de projeto', 'Jota 1/12 8  | Jota: 0 demandas e 1 ponto de projeto']);
});

test('o cartão do projeto, a página (marcar, demandas, marcos) e o resto dos cartões', () => {
  const vencida = et({ nome: 'Convites', fim: '2026-12-05', responsavel_nome: 'Rui Motion' }), p = pj({ etapas: [et({ feita: true, fim: '2026-12-03', responsavel_nome: 'Dara D' }), vencida, et({ nome: 'Roteiro', responsavel_nome: 'Jota J' }), et({ responsavel_nome: 'Ana A', fim: '2026-12-28' })] });
  assert.deepEqual(P.cartaoDoProjeto(p, HOJE), { cliente: 'VOA', situacao: { texto: 'Etapa vencida', tom: 'perigo' }, pct: 25, conta: '1 de 4 etapas', avatares: ['DD', 'RM', 'JJ'], mais: 1, proxima: 'Convites · era 5/12', vencida: true });
  assert.deepEqual([P.cartaoDoProjeto(pj({ cliente: '' }), HOJE).cliente, P.cartaoDoProjeto(pj(), HOJE).proxima, P.cartaoDoProjeto(pj({ etapas: [et({ feita: true })] }), HOJE).proxima, P.cartaoDoProjeto(pj({ etapas: [et({ nome: 'Layout' })] }), HOJE).proxima],
    ['Projeto interno', 'Sem etapas ainda', 'Todas as etapas feitas', 'Layout · ter 15/12']);
  assert.deepEqual([P.restoDosCartoes([pj(), pj({ cliente: 'Zeta' })]), P.restoDosCartoes([pj(), pj()]), P.restoDosCartoes([pj({ cliente: '' })])], ['+ 2 projetos de 2 clientes', '+ 2 projetos do cliente VOA', '+ 1 projeto interno']);
  assert.deepEqual([P.podeMarcar(et(), { gestao: true }), P.podeMarcar(et(), { gestao: false, eu: { id: '3' } }), P.podeMarcar(et(), { gestao: false, eu: { id: '9' } }), P.podeMarcar(et({ responsavel: null }), { eu: { id: '' } })], [true, true, false, false]);
  const ligadas = pj({ etapas: [et({ nome: 'A', demanda_id: '30', demanda_final: true, demanda_prazo: '2026-12-01' }), et({ nome: 'B', demanda_id: '31', demanda_final: false, demanda_prazo: '2026-12-08' }), et()] });
  assert.deepEqual([P.demandasDoProjeto(ligadas, HOJE), P.demandasDoProjeto(p, HOJE), P.demandasDoProjeto(pj({ etapas: [et({ demanda_id: '5', demanda_prazo: '2026-12-20' })] }), HOJE).texto],
    [{ n: 2, texto: '2 demandas ligadas ao projeto · 1 atrasada', atrasadas: 1, alvo: 'vybe:31', dica: 'Abrir a demanda da etapa B' }, null, '1 demanda ligada ao projeto · não está atrasada']);
  assert.deepEqual([P.geraDemandas(pj()), P.geraDemandas(pj({ cliente_id: null })), P.geraDemandas(pj({ status: 'concluido' }))], [true, false, false]);
  const m = P.marcos(pj({ inicio: '2026-12-01', fim: '2026-12-21', etapas: [et({ nome: 'A', feita: true, fim: '2026-12-06' }), et({ nome: 'B', fim: '2026-12-08' }), et({ nome: 'C', fim: '2026-12-16' }), et({ nome: 'D', fim: '' })] }), HOJE);
  assert.deepEqual([m.pontos.map((x) => `${x.nome}:${x.esq}:${x.tipo}`), m.feito, m.hoje, m.inicio, m.fim, m.fala], [['A:25:ok', 'B:35:venc', 'C:75:'], 25, 45, '1/12', '21/12', 'Linha do tempo: A feita 6/12; B vencida 8/12; C 16/12']);
  assert.deepEqual([P.marcos(pj(), HOJE), P.marcos(pj({ inicio: '2026-12-10', fim: '2026-12-10', etapas: [et()] }), HOJE), P.presaNaDemanda(et({ feita: true, demanda_final: true })), P.presaNaDemanda(et({ feita: true }))], [null, null, true, false]);
});

test('o formulário: novo, editar, nova etapa, o que falta e os corpos', () => {
  assert.deepEqual(P.formNovo(HOJE), { id: null, nome: '', tipo: 'evento', cliente_id: '', clienteAntigo: '', status: 'planejado', inicio: HOJE, fim: '2026-12-24', descricao: '', etapas: [{ id: null, nome: '', responsavel: '', inicio: HOJE, fim: '2026-12-13', esforco: 1, feita: false }] });
  const p = pj({ id: '7', nome: 'Festa', cliente: 'Texto antigo', cliente_id: null, etapas: [et({ id: '70', feita: true, demanda_final: true, responsavel: null }), et({ id: '71', feita: true, fim: '2026-12-20' })] });
  const f = P.formDe(p), comNova = P.formDe(p, true, HOJE), comNovaHoje = P.formDe(pj({ etapas: [et({ fim: '2026-12-01' })] }), true, HOJE);
  assert.deepEqual([f.cliente_id, f.clienteAntigo, f.etapas.map((e) => [e.id, e.feita, e.responsavel]), comNova.etapas.length, comNova.etapas[2].inicio, comNova.etapas[2].fim, comNovaHoje.etapas[1].inicio, P.formDe(pj()).cliente_id],
    ['', 'Texto antigo', [['70', false, ''], ['71', true, '3']], 3, '2026-12-20', '2026-12-23', HOJE, '1']);
  const ok = { ...P.formNovo(HOJE), nome: 'Site', etapas: [{ ...P.etapaNova(HOJE), nome: 'Layout', responsavel: '3' }] };
  assert.deepEqual([P.faltaNoForm(ok), P.faltaNoForm({ ...ok, nome: ' ' }), P.faltaNoForm({ ...ok, inicio: '' }), P.faltaNoForm({ ...ok, fim: '2026-12-01' }), P.faltaNoForm({ ...ok, etapas: [{ ...ok.etapas[0], nome: '' }] }), P.faltaNoForm({ ...ok, etapas: [ok.etapas[0], { ...ok.etapas[0], fim: '2026-12-01' }] }), P.faltaNoForm({ ...ok, etapas: Array.from({ length: 41 }, () => ok.etapas[0]) }), P.faltaNoForm({ ...ok, etapas: [] })],
    ['', 'Informe nome do projeto.', 'Informe início.', 'O fim do projeto vem depois do início.', 'Informe etapa 1: nome.', 'Etapa 2: o fim vem depois do início.', 'Até 40 etapas por projeto.', '']);
  assert.deepEqual(P.corpoDeSalvar({ ...ok, cliente_id: '2', clienteAntigo: 'x' }), { acao: 'projeto_salvar', id: null, nome: 'Site', tipo: 'evento', cliente_id: '2', cliente: '', status: 'planejado', inicio: HOJE, fim: '2026-12-24', descricao: '',
    etapas: [{ id: null, nome: 'Layout', responsavel: '3', inicio: HOJE, fim: '2026-12-13', esforco: 1, feita: false }] });
  assert.deepEqual([P.corpoDeSalvar(f).cliente_id, P.corpoDeSalvar(f).cliente, P.corpoDeSalvar(f).etapas[0].responsavel, P.corpoDaEtapa('70', true), P.avisoDeSalvo(), P.avisoDeSalvo(1), P.avisoDeSalvo(3), P.avisoDaEtapa(true), P.avisoDaEtapa(false), P.tipoDe('lancamento'), P.tipoDe(undefined)],
    [null, 'Texto antigo', null, { acao: 'etapa_feita', id: '70', feita: true }, 'Projeto salvo.', 'Projeto salvo. 1 etapa foi para a esteira como demanda.', 'Projeto salvo. 3 etapas foram para a esteira como demanda.', 'Etapa feita.', 'Etapa reaberta.', 'Lançamento', 'Outro']);
});
