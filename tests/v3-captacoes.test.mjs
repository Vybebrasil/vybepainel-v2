// Agenda e captações (v3/src/regras/captacoes.ts; inventário v3/inventario/agenda-e-captacoes.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v3/src/regras/captacoes.ts';

const HOJE = '2026-12-10', R = { hoje: HOJE, agora: '12:00' }; // quinta, meio-dia
const ev = (o = {}) => ({ id: 'e1', titulo: 'Captação - Lions - treino', dia: HOJE, inicio: '09:00', fim: '10:00', tipo: 'captacao', cliente_id: 1, cliente: 'Academia Lions', captacao_id: null, ...o });
const pc = (o = {}) => ({ id: 101, titulo: 'Reels - Treino', formato: 'Reels', tipo: 'video', briefing: '', prazo: '2026-12-15', clientes: [{ id: 1, nome: 'Academia Lions' }], ...o });
const D = (o = {}) => ({ captacoes: [], agenda: [], proximas: [], recentes: [], pecas: [], verParadas: false, ...o });

test('datas, título do bloco e prazo da peça', () => {
  assert.deepEqual([C.segunda(HOJE), C.segunda('2026-12-13'), C.minutos('09:30'), C.minutos(''), C.hora(570), C.quando(HOJE, HOJE), C.quando('2026-12-09', HOJE), C.quando('2026-12-11', HOJE), C.quando('2026-12-14', HOJE), C.quando('2026-12-25', HOJE), C.diaLongo('2026-12-11', HOJE), C.diaLongo('2026-12-14', HOJE), C.horario({ inicio: '09:00', fim: '10:00' }), C.horario({})],
    ['2026-12-07', '2026-12-07', 570, null, '09:30', 'Hoje', 'Ontem', 'Amanhã', 'seg', '25/12', 'Amanhã', 'Segunda 14/12', '09:00–10:00', 'Dia inteiro']);
  const p = (titulo, tipo = 'captacao', cliente = 'Academia Lions') => C.partesDoTitulo({ titulo, tipo, cliente });
  assert.deepEqual([p('Captação - Academia Lions - treino'), p('Gavacao Lions'), p('Captação aula de dança', 'captacao', ''), p('Reunião de pauta - Academia Lions', 'reuniao'), p('Academia Lions', 'reuniao'), p('Dentista', 'outro', ''), p('', 'captacao', '')],
    [{ nome: 'Academia Lions', resto: 'treino' }, { nome: 'Academia Lions', resto: '' }, { nome: 'Aula de dança', resto: '' }, { nome: 'Reunião de pauta', resto: 'Academia Lions' }, { nome: 'Academia Lions', resto: '' }, { nome: 'Dentista', resto: '' }, { nome: 'Sem título', resto: '' }]);
  const z = (prazo) => C.prazoDaPeca({ prazo }, HOJE);
  assert.deepEqual([z(''), z('2026-12-09'), z('2026-12-01'), z(HOJE), z('2026-12-11'), z('2026-12-13'), z('2026-12-20'), C.parada({ prazo: '2026-11-01' }, HOJE), C.parada({ prazo: '2026-11-20' }, HOJE), C.temRoteiro({ briefing: ' ' }), C.temRoteiro({ roteiro_doc: {} }), C.faltaDaPeca({ tipo: 'foto' })],
    [{ texto: 'sem prazo', tom: '' }, { texto: 'venceu ontem', tom: 'alerta' }, { texto: 'venceu há 9 dias', tom: 'alerta' }, { texto: 'vence hoje', tom: 'atencao' }, { texto: 'vence em 1 dia', tom: 'atencao' }, { texto: 'vence em 3 dias', tom: 'atencao' }, { texto: 'prazo dom, 20/12', tom: '' }, true, false, false, true, 'sem banco de fotos']);
});

test('o estado da captação e o selo do bloco', () => {
  const k = (o = {}) => ({ id: 9, cliente_id: 1, cliente: 'Academia Lions', dia: '2026-12-11', estado: 'agendada', pecas: [{ id: 1, titulo: 'A', tipo: 'video', briefing: 'x' }], ...o });
  const st = (e, d = D()) => C.estadoDe({ nossa: null, ...e }, d, R);
  const amanha = { dia: '2026-12-11' };
  assert.deepEqual([st(ev({ tipo: 'reuniao' })), st(ev({ nossa: k({ estado: 'gravada' }) })), st(ev({ nossa: k({ fechada_em: '2026-12-09T10:00:00Z' }) })).chave, st(ev()), st(ev({ dia: '2026-12-09' })).texto, st(ev({ inicio: '15:00', fim: '16:00' })).texto,
    st(ev({ ...amanha, nossa: k({ aviso: 'x' }) })), st(ev({ ...amanha, nossa: k({ pecas: [{ id: 1, titulo: 'A', gravado: true }] }) })).texto, st(ev({ ...amanha, nossa: k({ pecas: [{ id: 1, titulo: 'A', tipo: 'video' }, { id: 2, titulo: 'B', tipo: 'video', briefing: 'r' }] }) })), st(ev({ ...amanha, nossa: k() })),
    st(ev({ ...amanha, cliente_id: '', cliente: '' })), st(ev(amanha), D({ pecas: [pc(), pc({ id: 102 })] })), st(ev(amanha))],
    [null, { tom: 'ok', texto: 'Gravada', chave: 'gravada' }, 'gravada', { tom: 'fechar', texto: 'Falta fechar', chave: 'fechar' }, 'Falta fechar', 'Nada no sistema',
      { tom: 'alerta', texto: 'Fora do Google Agenda' }, 'Gravada', { tom: 'atencao', texto: '1 peça sem roteiro' }, { tom: 'ok', texto: 'Pronta · 1 peça' }, { tom: 'alerta', texto: 'Cliente não reconhecido' }, { tom: 'atencao', texto: '2 peças esperando' }, { tom: 'alerta', texto: 'Nada no sistema' }]);
  assert.deepEqual([C.seloDe(null), C.seloDe({ tom: 'ok', texto: 'Gravada' }), C.seloDe({ tom: 'alerta', texto: 'Nada no sistema' }), C.seloDe({ tom: 'alerta', texto: 'Cliente não reconhecido' }), C.seloDe({ tom: 'fechar', texto: 'Falta fechar' }), C.jaAconteceu({ dia: HOJE }, R), C.jaAconteceu({ dia: HOJE, inicio: '12:00' }, R), C.faltaFechar({ ...ev({ dia: '2026-10-20' }), nossa: null }, R)],
    ['', '', 'sem peças', 'sem cliente', 'falta fechar', false, true, false]);
  // A peça sem material só entra no evento certo: foto no evento de fotos, vídeo nos outros.
  const d = D({ pecas: [pc({ id: 1, tipo: 'foto', sem_material: true }), pc({ id: 2, sem_material: true }), pc({ id: 3 }), pc({ id: 4, prazo: '2026-10-01' }), pc({ id: 5, clientes: [{ id: 2, nome: 'Outro' }] })] });
  assert.deepEqual([C.pendentesDo(d, HOJE, 1).map((p) => p.id), C.pendentesDo(d, HOJE, '1', { titulo: 'Fotos do cardápio' }).map((p) => p.id), C.pendentesDo(d, HOJE, 1, { titulo: 'Captação Lions' }).map((p) => p.id), C.pendentesDo({ ...d, verParadas: true }, HOJE, 1).length, C.pendentesDo(d, HOJE, '').length], [[1, 2, 3], [1, 3], [2, 3], 4, 0]);
});

test('eventos com as captações, a fila, as pendências, o laranja e "Antes de gravar"', () => {
  const k9 = { id: 9, cliente_id: 1, cliente: 'Academia Lions', dia: '2026-12-11', inicio: '14:00', fim: '16:00', estado: 'agendada', pecas: [{ id: 201, titulo: 'Reels - A', tipo: 'video', gravado: true }, { id: 202, titulo: 'Reels - B', tipo: 'video' }] };
  const k10 = { id: 10, cliente_id: 2, cliente: 'Brussolo', dia: '2026-12-08', estado: 'gravada', fechada_em: '2026-12-08T18:00:00', fechada_por: 'Lucas', drive_link: 'https://drive', pecas: [{ id: 301, titulo: 'Foto - Prato', tipo: 'foto', gravado: true }] };
  const amanha = ev({ id: 'a', dia: '2026-12-11', inicio: '14:00', fim: '16:00', captacao_id: 9 }), ontem = ev({ id: 'o', dia: '2026-12-09', cliente_id: 2, cliente: 'Brussolo', titulo: 'Captação Brussolo' });
  const semCliente = ev({ id: 's', dia: '2026-12-12', cliente_id: '', cliente: '', titulo: 'Captação aula de dança' }), comFila = ev({ id: 'f', dia: '2026-12-14', cliente_id: 3, cliente: 'VOA', titulo: 'Captação VOA' }), reuniao = ev({ id: 'r', tipo: 'reuniao', titulo: 'Reunião de pauta', cliente_id: '', cliente: '' });
  const d = D({ captacoes: [k9, k10], agenda: [reuniao, amanha, ontem, semCliente], proximas: [amanha, semCliente, comFila], recentes: [ontem],
    pecas: [pc({ id: 1, clientes: [{ id: 3, nome: 'VOA' }], prazo: '2026-12-01' }), pc({ id: 2, clientes: [{ id: 3, nome: 'VOA' }], tipo: 'foto' }), pc({ id: 3, clientes: [{ id: 4, nome: 'Zeta' }], briefing: 'roteiro' }), pc({ id: 4, clientes: [{ id: 5, nome: 'Alfa' }], sem_material: true })] });
  const t = C.todos(d, R, '2026-12-07', '2026-12-13');
  assert.deepEqual([t.map((e) => e.id), t.find((e) => e.id === 'a').nossa.id, t.find((e) => e.id === 'k10').titulo, t.find((e) => e.id === 'o').estado.texto, C.comNossas([], d, R, '2026-12-14', '2026-12-20').length], [['r', 'a', 'o', 's', 'k10', 'f'], 9, 'Captação · Brussolo', 'Falta fechar', 0]);
  const f = C.fila(d, HOJE);
  assert.deepEqual([f.map((g) => [g.cliente.nome, g.pecas.length, g.vencidas, g.semRoteiro, g.semMaterial, g.proxima?.id || '']), C.linhaDaFila(f[0], HOJE), C.linhaDaFila(f[1], HOJE)],
    [[['VOA', 2, 1, 1, 0, 'f'], ['Alfa', 1, 0, 1, 1, ''], ['Zeta', 1, 0, 0, 0, '']], ['2 peças', '1 vencida', '1 sem roteiro', 'captação seg'], ['1 peça', '1 sem roteiro', '1 peça fora da Captação', 'sem captação marcada']]);
  const P = C.pendencias(d, R);
  assert.deepEqual([P.fechar.map((e) => e.id), P.ligar.map((e) => e.id), P.cadastrar.map((e) => e.id), P.marcar.map((g) => g.cliente.nome), P.roteiro.map((x) => [x.p.id, x.e?.id || '']), C.contagemDoPainel(P), C.abaInicial(P, ''), C.abaInicial(P, 'roteiro'), C.semPecas(P).map((e) => e.id)],
    [['o'], ['f'], ['s'], ['Alfa', 'Zeta'], [[202, 'a'], [1, 'f'], [4, '']], { fechar: 1, pecas: 2, roteiro: 3 }, 'fechar', 'roteiro', ['s', 'f']]);
  assert.deepEqual([C.botaoDaPendencia(P.fechar[0], 'fechar', d, HOJE), C.botaoDaPendencia(P.ligar[0], 'pecas', d, HOJE), C.botaoDaPendencia(P.cadastrar[0], 'pecas', d, HOJE), C.botaoDaPendencia({ ...P.cadastrar[0], cliente: 'Novo' }, 'pecas', d, HOJE)], ['Fechar', 'Escolher', 'Ver', 'Cadastrar']);
  const L = C.laranja(P, t, d, R, true);
  assert.deepEqual([L.rotulo, L.frase, L.botoes.map((b) => b.texto)], ['gravação sem fechar', 'A gravação de ontem de Brussolo ficou sem fechar', ['Fechar gravação', 'Ver a captação']]);
  const semF = { ...P, fechar: [] }, L2 = C.laranja(semF, t, d, R, true), L3 = C.laranja({ ...semF, ligar: [], cadastrar: [] }, t, d, R, true), L4 = C.laranja({ ...semF, ligar: [], cadastrar: [], roteiro: [] }, [ev({ nossa: null, estado: null, inicio: '15:00' })], d, R, true), L5 = C.laranja({ ...semF, ligar: [], cadastrar: [], roteiro: [] }, [], d, R, false);
  assert.deepEqual([L2.frase, L2.botoes.map((b) => b.texto), L3.frase, L4.frase, L5.frase, L5.botoes[0].acao, C.laranja({ ...P, fechar: [P.fechar[0], P.fechar[0]] }, t, d, R, true).rotulo],
    ['Captação aula de dança grava sáb sem peças ligadas', ['Ver a captação'], '3 peças vão ser gravadas sem roteiro', 'Hoje tem Academia Lions às 15:00', 'Nenhuma captação na semana aberta', 'marcar', '2 gravações sem fechar']);
  assert.deepEqual(C.antesDeGravar(P, HOJE), [{ id: 'roteiro', nome: 'Peças sem roteiro', det: 'gravam amanhã', n: 3 }, { id: 'pecas', nome: 'Captações sem peças', det: 'sáb e seg', n: 2 }, { id: 'fila', nome: 'Peças esperando captação', det: '2 clientes', n: 2 }]);
  const a = t.find((e) => e.id === 'a'), o = t.find((e) => e.id === 'o'), k = t.find((e) => e.id === 'k10');
  assert.deepEqual([C.acaoDaVez(o, HOJE), C.acaoDaVez(a, HOJE), C.acaoDaVez(t.find((e) => e.id === 'f'), HOJE).texto, C.acaoDaVez({ ...t.find((e) => e.id === 's'), cliente: 'Novo' }, HOJE).texto, C.fechada(k), C.fechada(a), C.podeSoltar(a), C.podeSoltar({ ...a, nossa: { ...k9, evento_do_painel: false } }), C.resumoDasPecas(k9), C.fechadaPor(k10), C.linhaDoCartao({ ...a, local: 'Estúdio' }, HOJE), C.linhaDeHoje(reuniao)],
    [{ tipo: 'fechar', texto: 'Fechar gravação' }, null, 'Escolher o que vai ser gravado', 'Cadastrar peça de Novo', true, false, false, true, '1 de 2 peças gravadas', 'Fechada por Lucas em 08/12 às 18:00', 'Amanhã · 14:00–16:00 · Estúdio', { hora: '09:00', texto: 'Reunião · Reunião de pauta' }]);
  assert.deepEqual([C.textoDoBloco(a), C.pilula(a, R), C.pilula(o, R), C.botaoDoDia(o, HOJE), C.botaoDoDia(t.find((e) => e.id === 'f'), HOJE), C.botaoDoDia(a, HOJE)],
    [{ hora: '14:00', nome: 'Academia Lions', linha: 'Lions - treino · 2 peças', selo: '1 peça sem roteiro', dica: 'Captação: Captação - Lions - treino, sex 14:00–16:00, Academia Lions, 1 peça sem roteiro' }, { texto: '14:00 Academia Lions', passou: false }, { texto: 'Brussolo', passou: true }, 'Fechar gravação', 'Escolher peças', 'Abrir a captação']);
  const rd = C.roteiroDoDia(t.filter((e) => e.dia === '2026-12-11'), d, HOJE);
  assert.deepEqual([rd.cabeca, rd.semRoteiro, rd.gravadas, rd.capt[0].ligadas, C.roteiroDoDia([], d, HOJE).cabeca, C.nomeDaPeca('Reels - Treino de pernas'), C.nomeDaPeca('Avulso')], ['Roteiro do dia · 1 captação · 2 peças', 1, 1, true, 'Roteiro do dia · 0 captações · 0 peças', 'Reels · Treino de pernas', 'Avulso']);
  assert.deepEqual([C.alvoDe(a), C.alvoDe(k), C.CORPO.gravado(k9, k9.pecas[1], false), C.CORPO.vincular(a, 3), C.CORPO.apagar(a), C.CORPO.soltar(k9), C.CORPO.agenda(k9), C.CORPO.roteiro(k9, 'x'), C.perguntaDeApagar(a), C.perguntaDeApagar(reuniao).texto, C.linkDoDocs('https://docs.google.com/document/d/1'), C.linkDoDocs('https://x.com')],
    [{ evento: 'a', captacao_id: 9 }, { evento: '', captacao_id: 10 }, { acao: 'gravado', captacao_id: 9, conteudo_id: 202, desfazer: false }, { acao: 'vincular', evento: 'a', cliente_id: 3 }, { acao: 'apagar', evento: 'a', captacao_id: 9 }, { acao: 'cancelar', id: 9 }, { acao: 'agenda', id: 9 }, { acao: 'roteiro', captacao_id: 9, link: 'x' },
      { titulo: 'Apagar “Academia Lions” da agenda?', texto: 'O evento sai do Google Agenda. 1 peça não gravada volta para “Agendar Captação”.' }, 'O evento sai do Google Agenda.', true, false]);
});

test('as visões: período, navegação, textos, a grade por hora e o mês', () => {
  assert.deepEqual([C.periodo('semana', HOJE), C.periodo('dia', HOJE), C.periodo('mes', HOJE), C.andar('dia', HOJE, 1), C.andar('semana', HOJE, -1), C.andar('mes', HOJE, 1), C.andar('mes', '2026-01-15', -1), C.rotuloDeAndar('semana', -1), C.rotuloDeAndar('mes', 1), C.mesDe(HOJE)],
    [{ de: '2026-12-07', dias: 7 }, { de: '2026-12-07', dias: 7 }, { de: '2026-11-30', dias: 42 }, '2026-12-11', '2026-12-03', '2027-01-01', '2025-12-01', 'Semana anterior', 'Mês seguinte', 'Dezembro de 2026']);
  assert.deepEqual([C.subtitulo('semana', HOJE, HOJE, false, 0, 0), C.subtitulo('semana', HOJE, HOJE, true, 0, 0), C.subtitulo('semana', HOJE, HOJE, true, 1, 2), C.subtitulo('mes', HOJE, HOJE, true, 3, 1), C.cabecaDaSemana('2026-12-07', 3, 1, true), C.cabecaDaSemana('2026-12-28', 0, 0, false), C.cabecaDaSemana('2026-12-14', 1, 0, false), C.cabecaDoDia('2026-12-12'), C.cabecaDoMes(HOJE, 2), C.cabecaDoMes(HOJE, 0)],
    ['quinta-feira, 10 de dezembro', 'quinta-feira, 10 de dezembro · nada na agenda hoje · nenhuma gravação para fechar', 'quinta-feira, 10 de dezembro · 1 compromisso hoje · 2 gravações para fechar', 'dezembro de 2026 · 3 compromissos hoje · 1 gravação para fechar', 'Semana de 7 a 13 de dezembro · 3 captações, 1 hoje', 'Semana de 28 de dezembro a 3 de janeiro · nenhuma captação', 'Semana de 14 a 20 de dezembro · 1 captação', 'Sábado, 12 de dezembro · hora a hora', 'Dezembro de 2026 · 2 captações', 'Dezembro de 2026 · nenhuma captação']);
  assert.deepEqual([C.horasDaGrade([]), C.horasDaGrade([{ inicio: '06:30', fim: '07:00' }, { inicio: '19:00', fim: '20:30' }]), C.horasDaGrade([{ inicio: '18:30' }]), C.horaDoClique(0, 7, 18), C.horaDoClique(0.5, 7, 18), C.horaDoClique(0.999, 7, 18), C.horaDoClique(0.14, 7, 18)], [{ de: 7, ate: 18 }, { de: 6, ate: 21 }, { de: 7, ate: 20 }, '07:00', '12:30', '17:30', '08:30']);
  const e = (id, inicio, fim) => ({ ...ev({ id, inicio, fim }), nossa: null, estado: null });
  const b = C.blocosDoDia([e('a', '09:00', '10:00'), e('b', '09:30', '09:40'), e('c', '10:00', '11:00'), e('d', '', ''), e('x', '13:00', '')]);
  assert.deepEqual([b.comHora.map((x) => [x.e.id, x.a, x.b, x.faixa, x.faixas]), b.diaTodo.map((x) => x.id)], [[['a', 540, 600, 0, 2], ['b', 570, 600, 1, 2], ['c', 600, 660, 0, 1], ['x', 780, 840, 0, 1]], ['d']]);
  const s = C.semanasDoMes(HOJE), fev = C.semanasDoMes('2027-02-10');
  assert.deepEqual([s.length, s[0][0], s[4][6], fev.length, fev[0][0], fev[3][6], C.semanasDoMes('2026-08-01').length], [5, '2026-11-30', '2027-01-03', 4, '2027-02-01', '2027-02-28', 6]);
});

test('as janelas que gravam: validação, corpo e aviso de cada uma', () => {
  const n = C.novoInicial(HOJE, '14:30');
  assert.deepEqual([n.fim, C.recusaDoNovo(n), C.recusaDoNovo({ ...n, tipo: 'reuniao' }), C.recusaDoNovo({ ...n, tipo: 'reuniao', titulo: 'Pauta', fim: '14:00' }), C.recusaDoNovo({ ...n, cliente_id: '2' }), C.corpoDoNovo({ ...n, cliente_id: '2', titulo: ' fachada ', local: ' Loja ' }), C.avisoDoNovo('Captação · X'), C.avisoDoNovo(), C.maisHoras('23:30', 2)],
    ['15:30', 'Escolha o cliente da captação.', 'Dê um título.', 'O fim precisa ser depois do início.', '', { acao: 'evento', tipo: 'captacao', titulo: 'fachada', dia: HOJE, inicio: '14:30', fim: '15:30', cliente_id: '2', local: 'Loja' }, 'No Google Agenda: Captação · X.', 'Criado no Google Agenda.', '23:59']);
  const proxima = ev({ id: 'px', dia: '2026-12-15', cliente_id: 1 }), d = D({ proximas: [proxima], pecas: [pc({ id: 1 }), pc({ id: 2, tipo: 'foto', sem_material: true }), pc({ id: 3, clientes: [{ id: 9, nome: 'Outro' }] })] });
  const m = C.montarInicial(d, HOJE, { cliente: 1 }), e = { ...ev({ id: 'g1', dia: '2026-12-12', inicio: '10:00', fim: '12:00', local: 'Estúdio' }), nossa: null, estado: null }, me = C.montarInicial(d, HOJE, { evento: e });
  assert.deepEqual([m, C.montarInicial(d, HOJE, {}).dia, me.pecas, C.recusaDeMontar({ ...m, cliente_id: '' }), C.recusaDeMontar({ ...m, pecas: [] }), C.recusaDeMontar({ ...m, fim: '08:00' }), C.recusaDeMontar({ ...m, fim: '08:00' }, e), C.recusaDeMontar(m)],
    [{ cliente_id: '1', pecas: ['1', '2'], dia: '2026-12-15', inicio: '09:00', fim: '11:00', local: '', observacao: '' }, '2026-12-11', ['1'], 'Escolha o cliente.', 'Escolha ao menos uma peça.', 'O fim precisa ser depois do início.', '', '']);
  assert.deepEqual([C.corpoDeMontar({ ...m, local: ' Loja ' }), C.corpoDeMontar(me, e), C.textosDeMontar(null, ''), C.textosDeMontar(e, 'Lions'), C.avisoDeMontar(null), C.avisoDeMontar(e), C.avisoDeMontar(null, ['Não entrou no Google Agenda: x']), C.linhaDaEscolha(pc({ status: 'A Fazer' }), HOJE)],
    [{ acao: 'montar', cliente_id: '1', pecas: ['1', '2'], observacao: '', dia: '2026-12-15', inicio: '09:00', fim: '11:00', local: 'Loja' }, { acao: 'montar', cliente_id: '1', pecas: ['1'], observacao: '', dia: '2026-12-12', inicio: '10:00', fim: '12:00', local: 'Estúdio', evento_google: 'g1' },
      { titulo: 'Marcar captação', sub: 'Captação · escolha o cliente, as peças e o horário', botao: 'Marcar captação', noGoogle: '' }, { titulo: 'Levar peças para a captação', sub: 'Captação · Lions', botao: 'Levar as peças', noGoogle: 'sáb, 12/12 · 10:00–12:00 · Estúdio' },
      'Captação marcada e no Google Agenda.', 'Peças ligadas à captação.', 'Captação marcada. Não entrou no Google Agenda: x', 'Reels · A Fazer · prazo ter, 15/12 · sem roteiro']);
  const k = { id: 9, cliente_id: 1, cliente: 'Academia Lions', dia: '2026-12-12', estado: 'agendada', pecas: [{ id: 201, titulo: 'Reels - A', veiculacao: '2026-12-20', gravado: true }, { id: 202, titulo: 'Reels - B' }] }, ek = { ...e, nossa: k };
  assert.deepEqual([C.reagendarInicial(e), C.textosDeReagendar(ek), C.textosDeReagendar(e).nota, C.recusaDeReagendar({ dia: '', inicio: '', fim: '' }), C.recusaDeReagendar({ dia: HOJE, inicio: '10:00', fim: '09:00' }), C.corpoDeReagendar(ek, { dia: '2026-12-14', inicio: '09:00', fim: '10:00' }), C.avisoDeReagendar({ dia: '2026-12-14', inicio: '09:00', fim: '' }), C.avisoDeReagendar({ dia: '2026-12-14', inicio: '', fim: '' }), C.naoGravou(ek).tirar, C.naoGravou(e).remarcar],
    [{ dia: '2026-12-12', inicio: '10:00', fim: '12:00' }, { sub: 'Academia Lions · estava em sáb, 12/12, 10:00–12:00', nota: 'As peças continuam ligadas a esta captação. Muda também no Google Agenda.' }, 'Muda também no Google Agenda.', 'Escolha o novo dia.', 'O fim precisa ser depois do início.',
      { acao: 'reagendar', evento: 'g1', captacao_id: 9, dia: '2026-12-14', inicio: '09:00', fim: '10:00' }, 'Reagendado para seg, 14/12, 09:00.', 'Reagendado para seg, 14/12.', ['Tirar da agenda', 'Caiu a pauta. As peças não gravadas voltam para “Agendar Captação”.'], ['Remarcar para outro dia', 'Muda o evento no Google Agenda.']]);
  const f = C.fecharInicial(ek), dest = (formato) => ({ grupo_id: 'g', status: formato === 'Reels' ? 'pode_fazer' : 'a_fazer', responsaveis: ['1'] }), pf = C.pecasDeFechar(ek, d, HOJE);
  assert.deepEqual([f.gravadas, pf.ligadas.length, pf.esperando.map((p) => p.id), C.subDeFechar(ek), C.recusaDeFechar({ ...f, gravadas: [] }), C.recusaDeFechar({ ...f, novas: [{ titulo: ' ', formato: 'Reels', veiculacao: '' }] }), C.recusaDeFechar({ ...f, edicoes: [{ id: '201', titulo: '', veiculacao: '' }] }), C.recusaDeFechar({ ...f, roteiro: 'https://x.com' }), C.recusaDeFechar({ ...f, drive: 'drive.google.com/x' }), C.recusaDeFechar({ ...f, drive: 'https://drive.google.com/x' })],
    [['201', '202'], 2, [1], 'Academia Lions · sáb, 12/12 · 10:00–12:00 · Estúdio', 'Marque ao menos uma peça gravada, ou adicione a que foi gravada.', 'Dê um título a cada peça nova (ou tire a linha).', 'O título de uma peça editada ficou vazio.', 'O roteiro precisa ser o link do Google Docs.', 'O link do Drive precisa começar com http:// ou https://', '']);
  assert.deepEqual([C.corpoDeFechar(ek, { ...f, novas: [{ titulo: ' Abdominal ', formato: 'Reels', veiculacao: '' }], drive: ' https://d ' }, dest), C.corpoDeFechar(e, { ...f, gravadas: ['1'] }, dest),
    C.corposDaEdicao({ id: '201', titulo: 'Reels - A2', veiculacao: '' }, k.pecas[0]), C.corposDaEdicao({ id: '201', titulo: 'Reels - A', veiculacao: '2026-12-20' }, k.pecas[0]),
    C.avisoDeFechar({ gravadas: 2, novas: 1, soltas: 1, com_drive: 2 }, 1, []), C.avisoDeFechar({ gravadas: 1, avisos: ['O roteiro não foi ligado: x'] }, 0, []), C.avisoDeFechar({ gravadas: 1 }, 0, ['título de “A”: erro'])],
    [{ acao: 'fechar', gravadas: ['201', '202'], novas: [{ titulo: 'Abdominal', formato: 'Reels', veiculacao: '', destino: { grupo_id: 'g', status: 'pode_fazer', responsaveis: ['1'] } }], roteiro: '', drive: 'https://d', observacao: '', captacao_id: 9 },
      { acao: 'fechar', gravadas: ['1'], novas: [], roteiro: '', drive: '', observacao: '', evento_google: 'g1', cliente_id: 1, dia: '2026-12-12', inicio: '10:00', fim: '12:00', local: 'Estúdio' },
      [{ acao: 'titulo', item: 'vybe:201', titulo: 'Reels - A2' }, { acao: 'veiculacao', item: 'vybe:201', data: null }], [],
      'Gravação fechada: 2 peças · 1 nova cadastrada · 1 editada · 2 com a pasta do Drive · 1 de volta para “Agendar Captação”.', 'Gravação fechada: 1 peça. O roteiro não foi ligado: x', 'Gravação fechada: 1 peça. Não deu para salvar título de “A”: erro.']);
});
