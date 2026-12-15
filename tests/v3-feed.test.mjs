// A vista Feed do Painel de trabalho no v3 (v3/src/regras/feed.ts): a regra do feed do cliente, o formato que entra na
// grade, os clientes, a janela, a montagem (o que vai sair, os buracos e o que já saiu), o "no ar" e o arrastar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerarSazonal, DESTINO_SAZONAL } from '../v3/gerar-regras.mjs';
import * as F from '../v3/src/regras/feed.ts';

const HOJE = '2026-12-03'; // quinta-feira
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'VOA', clientes: ['VOA'], formato: 'Card', grupo: 'Redação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '',
  prazo_iso: '2026-12-10', veiculacao_iso: '2026-12-05', responsavel_ids: ['10'], responsaveis: ['Ana Lima'], tem_briefing: true, origem: 'conteudo', ...o });
const sol = (o = {}) => peca({ origem: 'solicitacao', veiculacao_iso: o.conclusao_iso || '', ...o });
const ids = (l) => l.map((x) => ('item' in x ? x.item.id : `X${x.iso.slice(8)}`)).join(' ');

test('a regra do feed do cliente, o formato que entra na grade e o @ do Instagram', () => {
  assert.deepEqual(F.regraLimpa(null), { porSemana: 3, dias: [0, 1, 2, 3, 4, 5, 6], semBuraco: false, gravada: false });
  assert.deepEqual(F.regraLimpa({ porSemana: 2, dias: [4, 0, 9, 0], semBuraco: true }), { porSemana: 2, dias: [0, 4], semBuraco: true, gravada: true });
  assert.deepEqual([F.regraLimpa({ porSemana: 8 }).porSemana, F.regraLimpa([1]).gravada, F.ordemDaRegra(F.regraLimpa(null)), F.ordemDaRegra(F.regraLimpa({ dias: [5, 1, 4] }))], [3, false, [0, 2, 4, 1, 3, 5, 6], [4, 1, 5]]);
  assert.deepEqual([F.textoDaRegra(F.regraLimpa(null)), F.textoDaRegra(F.regraLimpa({ porSemana: 1, dias: [0, 2] })), F.textoDaRegra(F.regraLimpa({ semBuraco: true })), F.textoDaRegra(F.regraLimpa({ porSemana: 0 })), F.textoDaRegra(F.regraLimpa({ dias: [] }))],
    ['3 posts por semana · qualquer dia', '1 post por semana · seg qua', 'sem meta fixa · só o que existe', 'sem post fixo na semana', '3 posts por semana · nenhum dia']);
  assert.deepEqual(['', 'Reels', 'Carrossel', 'Card', 'Fotografia', 'Feed', 'Story', 'Motion', 'Impresso'].map((f) => { const x = F.formatoDe(f); return `${x.chave}:${x.feed}`; }),
    ['post:true', 'reels:true', 'carrossel:true', 'card:true', 'foto:true', 'post:true', 'outro:false', 'outro:false', 'outro:false']);
  assert.deepEqual(['@VOA.oficial', 'https://www.instagram.com/voa_br/?hl=pt', 'instagram.com/voa/', 'tem espaço', ''].map(F.usuarioDoInstagram), ['voa.oficial', 'voa_br', 'voa', '', '']);
});

test('os clientes do feed (um por nome e por @), o filtro e a janela', () => {
  const cadastro = [{ id: 2, nome: 'VOA', heads: 'Ana, Beto', cadastro: { instagram: '@voa', feed: { porSemana: 2 } } }, { id: 1, nome: 'Alfa', instagram: 'instagram.com/alfa' }, { id: 3, nome: 'Fora', ativo: false }, { id: 4, nome: 'Voá', instagram: 'outro' }, { id: 5, nome: 'Zeta', instagram: '@alfa' }];
  const c = F.clientesDoFeed(cadastro, (nome) => ({ VOA: 'vinicius', Alfa: 'ewerton' }[nome] || ''));
  assert.deepEqual(c.map((x) => [x.nome, x.usuario, x.carteira, x.heads, x.regra.porSemana]), [['Alfa', 'alfa', 'ewerton', [], 3], ['VOA', 'voa', 'vinicius', ['Ana', 'Beto'], 2]]);
  assert.deepEqual([F.filtrarClientes(c, 'vinicius', 'all').map((x) => x.nome), F.filtrarClientes(c, 'all', 'Beto').map((x) => x.nome), F.filtrarClientes(c, 'ewerton', 'Beto')], [['VOA'], ['VOA'], []]);
  const j = F.janela('semanas', '', HOJE), m = F.janela('mes', '2027-02', HOJE), atual = F.janela('mes', '', HOJE);
  assert.deepEqual([j.ini, j.fim, j.semanas, j.rotulo], ['2026-11-30', '2026-12-27', 4, 'nas próximas 4 semanas']);
  assert.deepEqual([m.ini, m.fim, m.seg0, m.semanas, m.rotulo, atual.mes, atual.rotulo, atual.semanas], ['2027-02-01', '2027-02-28', '2027-02-01', 4, 'em fevereiro de 2027', '2026-12', 'em dezembro', 5]);
  assert.deepEqual([F.somarMes('2026-12', 1), F.somarMes('2026-01', -1), F.tituloDasSemanas(j), F.tituloDasSemanas(m)], ['2027-01', '2025-12', 'As próximas 4 semanas', 'Fevereiro de 2027']);
});

test('a montagem: o que entra, os buracos pela regra, a ordem da grade e o que já saiu', () => {
  const pecas = [
    peca({ id: 'a', veiculacao_iso: '2026-12-05' }), peca({ id: 'b', veiculacao_iso: '2026-12-08', formato: 'Reels' }), peca({ id: 'c', veiculacao_iso: '2026-12-01', status: 'Finalizado' }),
    peca({ id: 'st', formato: 'Story' }), peca({ id: 'ca', status: 'Cancelado' }), peca({ id: 'ou', clientes: ['Outro'] }), peca({ id: 'sd', veiculacao_iso: '' }),
    sol({ id: 'sf', conclusao_iso: '2026-12-15', formato: 'Card' }), sol({ id: 'si', conclusao_iso: '2026-12-16', formato: 'Impresso' }), peca({ id: 'lo', veiculacao_iso: '2027-01-20' }),
  ];
  const jan = F.janela('semanas', '', HOJE), cli = { nome: 'VOA', regra: F.regraLimpa(null) };
  assert.equal(F.doCliente(pecas, 'voa').map((x) => x.item.id).join(' '), 'a b c sf lo');
  const g = F.montar(cli, pecas, jan);
  // Semana 1 (30/11 a 06/12): c (já saiu) + a = 2 de 3 → falta 1, no primeiro dia livre da ordem a partir de hoje: sex 04.
  // Semana 2: b = 1 → faltam 2: seg 07 e qua 09. Semana 3: sf = 1 → faltam 2: seg 14 e qua 16. Semana 4: 3: seg 21, qua 23, sex 25.
  assert.deepEqual(g.buracos.map((b) => b.iso.slice(8)), ['04', '07', '09', '14', '16', '21', '23', '25']);
  assert.equal(ids(g.grade), 'lo X25 X23 X21 X16 sf X14 X09 b X07 a X04');
  assert.deepEqual([ids(g.futuras), ids(g.publicadas), g.semanas.map((s) => [s.rotulo, s.n, s.meta])], ['a b sf', 'c', [['30 a 6 dez', 2, 3], ['7 a 13 dez', 1, 3], ['14 a 20 dez', 1, 3], ['21 a 27 dez', 0, 3]]]);
  assert.deepEqual(g.semanas[0].dias.map((d) => `${d.iso.slice(8)}:${d.n}${d.buraco ? 'x' : ''}`), ['30:0', '01:1', '02:0', '03:0', '04:0x', '05:1', '06:0']);
  // A regra do cliente: 1 por semana só às segundas; sem buraco; nenhum dia.
  const b = (regra) => F.montar({ nome: 'VOA', regra: F.regraLimpa(regra) }, pecas, jan).buracos.map((x) => x.iso.slice(8));
  assert.deepEqual([b({ porSemana: 1, dias: [0] }), b({ semBuraco: true }), b({ porSemana: 0 }), b({ porSemana: 5, dias: [5, 6] })], [['21'], [], [], ['12', '19', '26', '27']]);
  // No mês: a janela é o mês; o que está fora dela aparece na grade, sem buraco lá.
  const jm = F.janela('mes', '2027-01', HOJE), gm = F.montar(cli, pecas, jm);
  assert.deepEqual([gm.futuras.map((x) => x.item.id), gm.grade.filter((x) => 'item' in x).map((x) => x.item.id), gm.buracos[0].iso, gm.semanas.length], [['lo'], ['lo', 'sf', 'b', 'a'], '2027-01-01', 5]);
  // Três do mesmo formato em seguida e o prazo de ouro vencido.
  const tres = [peca({ veiculacao_iso: '2026-12-04', formato: 'Reels' }), peca({ veiculacao_iso: '2026-12-05', formato: 'Reels' }), peca({ veiculacao_iso: '2026-12-06', formato: 'Reels', prazo_iso: '2026-12-01' }), peca({ veiculacao_iso: '2026-12-07', prazo_iso: '2026-12-01', status: 'Agendado' })];
  const gt = F.montar(cli, tres, jan);
  assert.deepEqual([gt.repetido, gt.atrasadas, g.repetido, g.atrasadas], ['Reels', 1, '', 0]);
});

test('o "no ar", os textos e o arrastar', () => {
  const pub = [{ item: peca({ id: 'p2' }), iso: '2026-12-02', fmt: F.formatoDe('Card'), request: false }, { item: peca({ id: 'p1' }), iso: '2026-11-20', fmt: F.formatoDe('Card'), request: false }];
  const posts = [{ codigo: 'x', link: 'https://instagram.com/p/x', data: '2026-11-25T10:00:00Z', fixado: true }, { codigo: 'y' }];
  assert.deepEqual([F.noAr(pub, null).length, F.noAr(pub, { erro: 'x' }).length, F.noAr(pub, { posts }).map((t) => ('ig' in t ? `ig:${t.ig.codigo}` : t.item.id)), F.noAr(pub, { posts, fonte: 'captura', capturado_em: '2026-11-30T00:00:00Z' }).map((t) => ('ig' in t ? `ig:${t.ig.codigo}` : t.item.id))],
    [2, 2, ['ig:x', 'ig:y'], ['p2', 'ig:x', 'ig:y']]);
  assert.deepEqual([F.origemDoNoAr(null), F.origemDoNoAr({ posts }), F.origemDoNoAr({ posts, fonte: 'meta' }), F.origemDoNoAr({ posts, fonte: 'captura', capturado_em: '2026-11-30' }), F.origemDoNoAr({ erro: 'x', posts })], ['as últimas veiculadas', 'do perfil público', 'pela conta da Meta', 'feed lido em 30/11', 'as últimas veiculadas']);
  assert.deepEqual([F.numeroDoInstagram(980), F.numeroDoInstagram(12500), F.numeroDoInstagram(2300000), F.numeroDoInstagram(undefined)], ['980', '12,5 mil', '2,3 mi', '–']);
  assert.deepEqual([F.dicaDoInstagram(posts[0]), F.dicaDoInstagram(posts[1]), F.dicaDaPublicada(pub[0]), F.quando(HOJE), F.dm('2026-12-05')], ['No ar desde 25/11 (fixado): abrir no Instagram', 'No ar: abrir no Instagram', 'Peça ' + pub[0].item.nome.slice(5) + ' · veiculada em 02/12', 'qui 03/12', '05/12']);
  const a = { item: peca({ id: 'a', nome: 'A', prazo_iso: '2026-12-01' }), iso: '2026-12-05', fmt: F.formatoDe('Reels'), request: false }, b = { item: peca({ id: 'b', nome: 'B' }), iso: '2026-12-08', fmt: F.formatoDe('Card'), request: false };
  assert.equal(F.dicaDaPeca(a, HOJE), 'A · Reels · sáb 05/12 · Pode Fazer · prazo de ouro vencido. Arraste para trocar o dia; clique para abrir.');
  assert.deepEqual([F.movimentos(a, b), F.movimentos(a, { iso: '2026-12-09', buraco: true }), F.movimentos(a, { iso: '2026-12-05', buraco: true })], [[{ item: 'a', data: '2026-12-08' }, { item: 'b', data: '2026-12-05' }], [{ item: 'a', data: '2026-12-09' }], []]);
  assert.deepEqual([F.avisoDoArrasto(a, b), F.avisoDoArrasto(a, { iso: '2026-12-09', buraco: true })], ['Trocadas: A vai para 08/12 e B para 05/12.', 'A vai ao ar em 09/12.']);
  assert.deepEqual([F.cabecaDaLista(1, 0), F.cabecaDaLista(3, 2), F.cabecaDaLista(3, 1)], [['1 cliente', 'nenhum buraco'], ['3 clientes', '2 posts faltando'], ['3 clientes', '1 post faltando']]);
  assert.deepEqual(F.ordenarPorBuracos([{ nome: 'B', buracos: 1 }, { nome: 'A', buracos: 1 }, { nome: 'C', buracos: 3 }]).map((x) => x.nome), ['C', 'A', 'B']);
  const cs = [{ nome: 'A' }, { nome: 'B' }];
  assert.deepEqual([F.linhaDoTopo(cs, 0, 'x'), F.linhaDoTopo(cs, 1, 'x'), F.linhaDoTopo([{ nome: 'A' }], 0, 'x'), F.linhaDoTopo([], 0, 'nas próximas 4 semanas')], ['feed dos clientes · A, 1 de 2 · depois vem B', 'feed dos clientes · B, 2 de 2 · depois vem A', 'feed dos clientes · A, 1 de 1', 'feed dos clientes · nenhum cliente neste filtro nas próximas 4 semanas']);
  const jan = F.janela('semanas', '', HOJE), g = F.montar({ nome: 'VOA', regra: F.regraLimpa(null) }, [peca()], jan), cheio = F.montar({ nome: 'VOA', regra: F.regraLimpa({ semBuraco: true }) }, [peca()], jan);
  assert.deepEqual([F.laranja({ nome: 'VOA', heads: ['Ana'] }, g, jan), F.laranja({ nome: 'VOA', heads: [] }, cheio, jan), F.resumoDoSair(g, jan.fim)],
    [{ quem: 'VYBES · o feed de VOA', numero: 11, titulo: 'posts faltando nas próximas 4 semanas', apoio: 'head: Ana' }, { quem: 'VYBES · o feed de VOA', numero: 1, titulo: 'post a sair nas próximas 4 semanas', apoio: '' }, '1 post até 27/12']);
});

test('a data comemorativa do dia, o @ do cérebro, intercalar formatos, a regra em edição e as artes', () => {
  assert.equal(readFileSync(DESTINO_SAZONAL, 'utf8').split(String.fromCharCode(13)).join(''), gerarSazonal(), 'vybe-sazonal.js ou vybe-clientes-cerebro.js mudou: rode node v3/gerar-regras.mjs');
  assert.deepEqual([F.sazonalDoDia('2026-12-25'), F.sazonalDoDia(''), typeof F.sazonalDoDia('2026-12-03')], ['Natal', '', 'string']);
  assert.deepEqual([F.instagramDoCerebro('Brussolo Ristorante'), F.instagramDoCerebro('brussolo'), F.instagramDoCerebro('Cliente que não existe')], ['@brussoloristorante', '@brussoloristorante', '']);
  assert.equal(F.clientesDoFeed([{ nome: 'Brussolo Ristorante' }], () => '')[0].usuario, 'brussoloristorante');
  const q = (id, iso, formato) => ({ item: peca({ id, nome: id.toUpperCase() }), iso, fmt: F.formatoDe(formato), request: false });
  // Dois Reels seguidos e dois Cards seguidos: intercalando, as datas são as mesmas e a ordem dos formatos alterna.
  const fut = [q('a', '2026-12-04', 'Reels'), q('b', '2026-12-05', 'Reels'), q('c', '2026-12-06', 'Card'), q('d', '2026-12-07', 'Card'), { ...q('s', '2026-12-08', 'Card'), request: true }];
  const moves = F.proporIntercalar(fut);
  assert.deepEqual(moves, [{ id: 'c', de: '2026-12-06', para: '2026-12-05', nome: 'C', fmt: 'Card' }, { id: 'b', de: '2026-12-05', para: '2026-12-06', nome: 'B', fmt: 'Reels' }]);
  assert.deepEqual([F.proporIntercalar([q('a', '2026-12-04', 'Reels'), q('b', '2026-12-05', 'Card')]), F.tituloDoIntercalar(2), F.tituloDoIntercalar(1), F.linhaDaTroca(moves[0]), F.fimDoIntercalar(2), F.fimDoIntercalar(1, 'sem rede')],
    [[], 'Intercalar formatos · 2 peças mudam de dia', 'Intercalar formatos · 1 peça muda de dia', 'C: 06/12 → 05/12', 'Formatos intercalados: 2 peças mudaram de dia.', '1 peça mudou de dia; a seguinte não gravou: sem rede']);
  // A prévia: a grade com as datas trocadas, marcadas.
  const jan = F.janela('semanas', '', HOJE), pecas = fut.map((x) => ({ ...x.item, formato: x.fmt.nome, veiculacao_iso: x.iso }));
  const g = F.montar({ nome: 'VOA', regra: F.regraLimpa({ semBuraco: true }) }, pecas, jan, new Map(moves.map((m) => [m.id, m.para])));
  assert.deepEqual(g.futuras.filter((x) => x.trocada).map((x) => `${x.item.id}:${x.iso.slice(8)}`), ['b:06', 'c:05']);
  const e = { porSemana: 3, dias: [0, 2, 4], semBuraco: false };
  assert.deepEqual([F.avisoDaRegra(e), F.avisoDaRegra({ ...e, dias: [0, 1, 2, 3, 4, 5, 6] }), F.avisoDaRegra({ ...e, semBuraco: true }), F.avisoDaRegra({ ...e, dias: [] }), F.avisoDaRegra({ ...e, porSemana: 0 })],
    ['Os X só caem em seg qua sex, até 3 posts na semana. Dia desmarcado nunca vira X.', 'Até 3 posts na semana, em qualquer dia (seg, qua e sex primeiro). Dia desmarcado nunca vira X.', 'A grade mostra só o que existe: nenhum X e nenhum "posts faltando".', 'Sem nenhum dia marcado, a grade não mostra X.', 'Zero por semana: nenhum X.']);
  assert.deepEqual([F.mudarRegra.posts(e, 1).porSemana, F.mudarRegra.posts({ ...e, porSemana: 7 }, 1).porSemana, F.mudarRegra.posts({ ...e, porSemana: 0 }, -1).porSemana, F.mudarRegra.dia(e, 2).dias, F.mudarRegra.dia(e, 1).dias, F.mudarRegra.semBuraco(e).semBuraco], [4, 7, 0, [0, 4], [0, 1, 2, 4], true]);
  assert.deepEqual([F.corpoDaRegra(7, { ...e, dias: [4, 0] }), F.corpoDaRegra(7, null)], [{ acao: 'feed_regra', id: 7, regra: { porSemana: 3, dias: [0, 4], semBuraco: false } }, { acao: 'feed_regra', id: 7, regra: null }]);
  assert.deepEqual([F.subDaRegra('VOA', true), F.subDaRegra('VOA', false), F.avisoDaRegraSalva('VOA', { porSemana: 2, dias: [0] }, false), F.avisoDaRegraSalva('VOA', null, true), F.porQueNaoEdita(false, 1), F.porQueNaoEdita(true, null), F.porQueNaoEdita(true, 1)],
    ['VOA · regra deste cliente', 'VOA · a de sempre, sem regra gravada', 'Regra do feed de VOA: 2 posts por semana · seg.', 'VOA voltou à regra de sempre.', 'Só quem administra o cadastro do cliente muda a regra.', 'Este cliente ainda não tem cadastro próprio; cadastre em Clientes para gravar a regra.', '']);
  const artes = { a: { thumb: 'https://x/y?sz=200', extensao: 'png', total: 1 }, b: null, c: { thumb: 'https://x/v', extensao: 'MP4' } };
  assert.deepEqual([F.idsDasArtes(fut), F.miniatura(artes.a), F.miniatura(artes.b), F.ehVideo(artes.c), F.ehVideo(artes.a), F.semArte(fut, artes), F.semArte(fut, undefined)], [['a', 'b', 'c', 'd'], 'https://x/y?sz=480', '', true, false, 1, 0]);
  assert.equal(F.laranja({ nome: 'VOA', heads: [] }, g, jan, 2).apoio, '2 peças ainda sem arte');
  assert.equal(F.dicaDoBuraco('2026-12-25', 'Natal'), 'Sem post em sex 25/12 (Natal): cadastrar um post para este dia; arraste uma peça para cá para trocar o dia');
});

test('preencher em lote: os X primeiro, depois os dias livres da regra; itens e textos', () => {
  const jan = F.janela('semanas', '', HOJE), cli = { nome: 'VOA', regra: F.regraLimpa(null) };
  const vazio = F.encaixarLote(cli, [], jan, 3), g = F.montar(cli, [], jan);
  assert.deepEqual(vazio.datas, g.buracos.map((b) => b.iso).sort().slice(0, 3));
  assert.equal(vazio.aviso, '');
  const muitas = F.encaixarLote(cli, [], jan, 20);
  assert.equal(new Set(muitas.datas).size, muitas.datas.length);
  assert.ok(muitas.datas.every((iso) => iso >= HOJE && iso <= jan.fim) && muitas.datas.length > g.buracos.length);
  const poucos = F.encaixarLote({ nome: 'VOA', regra: F.regraLimpa({ porSemana: 1, dias: [1] }) }, [], jan, 20);
  assert.ok(poucos.datas.length > 0 && poucos.datas.length < 20);
  assert.match(poucos.aviso, /^Só \d+ datas? livres? /);
  const ocupada = F.encaixarLote(cli, [peca({ veiculacao_iso: vazio.datas[0] })], jan, 20);
  assert.equal(ocupada.datas.includes(vazio.datas[0]), false);
  assert.match(F.encaixarLote({ nome: 'VOA', regra: F.regraLimpa({ dias: [] }) }, [], jan, 2).aviso || 'ok', /Não há data livre|ok/);
  assert.deepEqual(F.itensDoLote(['2026-12-25', '2026-12-08']), [{ veic: '2026-12-08', titulo: '', brief: '' }, { veic: '2026-12-25', titulo: 'Natal', brief: 'Data comemorativa: Natal.' }].map((x, i) => (i === 0 ? { ...x, titulo: F.sazonalDoDia('2026-12-08'), brief: F.sazonalDoDia('2026-12-08') ? `Data comemorativa: ${F.sazonalDoDia('2026-12-08')}.` : '' } : x)));
  assert.deepEqual([F.botaoDoLote(1, 'reels'), F.botaoDoLote(3, 'carrossel'), F.botaoDoLote(2, 'post'), F.formatoDoCadastro('post'), F.formatoDoCadastro('foto'), F.tituloDasMarcadas(['a']), F.tituloDasMarcadas(['a', 'b'])],
    ['Cadastrar 1 Reels', 'Cadastrar 3 Carrosséis', 'Cadastrar 2 Posts', 'Feed', 'Fotografia', '1 data marcada', '2 datas marcadas']);
});
