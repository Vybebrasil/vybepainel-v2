// A casca do v3 (v3/src/regras/casca.ts): quem vê cada item do menu, os favoritos, a busca global, o tema e o sino.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerarBusca, DESTINO_BUSCA } from '../v3/gerar-regras.mjs';
import { MENU } from '../v3/src/casca/menu.ts';
import { trancado, menuVisivel, FAV_MAX, chaveDosFavoritos, lerFavoritos, alternarFavorito, favoritosVisiveis, TEMAS, FALA_DO_AUTO, temaValido, temaAplicado, buscar, painelDeAvisos, quandoFoi, rotuloDoSelo } from '../v3/src/regras/casca.ts';

const mundo = readFileSync('vybe-mundo.js', 'utf8');
const DONO = { dono: true, amplo: true }, COORD = { dono: false, amplo: true }, EQUIPE = { dono: false, amplo: false };

test('quem vê: a área que a pessoa não abre nem aparece (as mesmas travas do sistema atual)', () => {
  assert.ok(mundo.includes("const TRANCADOS = new Set(['setor:comercial', 'setor:financas', 'setor:gestao', 'agentes', 'recrutamento', 'documentos', 'visao:setor:pessoas']);"));
  for (const id of ['setor:midia', 'midia', 'setor:financas', 'fin_hoje', 'fin_fechamento', 'ai-usage']) { assert.ok(mundo.includes(`'${id}'`)); assert.equal(trancado(id, COORD), true, id); assert.equal(trancado(id, DONO), false, id); }
  const ids = (a) => menuVisivel(MENU, a).map((m) => m.id), subs = (a, setor) => menuVisivel(MENU, a).find((m) => m.id === setor)?.sub.map((s) => s.id);
  assert.deepEqual(ids(DONO), MENU.map((m) => m.id));
  assert.deepEqual(MENU.map((m) => m.id).filter((id) => !ids(COORD).includes(id)), ['setor:financas', 'setor:midia']);
  assert.deepEqual(MENU.map((m) => m.id).filter((id) => !ids(EQUIPE).includes(id)), ['setor:comercial', 'setor:financas', 'setor:gestao', 'setor:midia', 'agentes']);
  assert.deepEqual([subs(COORD, 'setor:gestao').includes('ai-usage'), subs(DONO, 'setor:gestao').includes('ai-usage'), subs(EQUIPE, 'setor:pessoas')], [false, true, ['produtividade', 'rh']]);
});

test('favoritos: por pessoa, até 12, e somem quando a área está trancada', () => {
  assert.ok(mundo.includes('const FAV_MAX = 12;') && mundo.includes("'vybe.mundo.favoritos.'"));
  assert.deepEqual([FAV_MAX, chaveDosFavoritos(7), chaveDosFavoritos(''), lerFavoritos('["a","a",3,"b"]'), lerFavoritos('quebrado')], [12, 'vybe.mundo.favoritos.7', 'vybe.mundo.favoritos.anon', ['a', 'b'], []]);
  assert.deepEqual(alternarFavorito(['a'], 'b'), { lista: ['a', 'b'] }); assert.deepEqual(alternarFavorito(['a', 'b'], 'a'), { lista: ['b'] });
  const cheia = Array.from({ length: 12 }, (_, i) => `f${i}`);
  assert.deepEqual(alternarFavorito(cheia, 'x'), { lista: cheia, aviso: 'Cabem 12 favoritos. Tire um para pôr outro.' });
  const f = favoritosVisiveis(['demandas', 'funil', 'vybehub', 'nao-existe', 'fin_hoje'], MENU, COORD);
  assert.deepEqual(f.map((x) => [x.id, x.nome, x.de, Boolean(x.url)]), [['demandas', 'Demandas', 'Produção', false], ['funil', 'CRM e funil', 'Comercial', false], ['vybehub', 'VybeHub', '', true]]);
  assert.deepEqual(favoritosVisiveis(['funil', 'demandas'], MENU, EQUIPE).map((x) => x.id), ['demandas']);
});

test('tema: fumê por padrão, auto segue o sistema, e os textos são os do sistema atual', () => {
  assert.deepEqual([temaValido('x'), temaValido('auto'), temaAplicado('auto', true), temaAplicado('auto', false), temaAplicado('fume', true)], ['fume', 'auto', 'escuro', 'claro', 'fume']);
  const tema = readFileSync('vybe-tema.js', 'utf8'), tutorial = readFileSync('vybe-mundo-tutorial.js', 'utf8');
  for (const t of TEMAS) { assert.ok(tema.includes(`resumo: '${t.resumo}'`), t.id); assert.ok(tutorial.includes(t.fala), t.id); }
  assert.ok(tutorial.includes(FALA_DO_AUTO));
});

test('busca global: a regra é a do sistema atual; em andamento em cima, encerradas embaixo, clientes, pessoas e módulos', () => {
  assert.equal(readFileSync(DESTINO_BUSCA, 'utf8').split(String.fromCharCode(13)).join(''), gerarBusca(), 'vybe-spotlight.js mudou: rode node v3/gerar-regras.mjs');
  let n = 0;
  const peca = (o) => ({ id: `vybe:${++n}`, nome: `Card ${n}`, cliente: 'Antonov', clientes: ['Antonov'], formato: 'Card', grupo: '', status: 'Pode Fazer', status_chave: '', status_color: '', prazo_iso: '', veiculacao_iso: '2026-12-05', responsavel_ids: ['1'], responsaveis: ['Bia Souza'], tem_briefing: null, origem: 'conteudo', ...o });
  const pecas = [peca({ id: 'vybe:a' }), peca({ id: 'vybe:b', status: 'Finalizado' }), peca({ id: 'vybe:c', veiculacao_iso: '2026-10-01' }), peca({ id: 'vybe:d', cliente: 'Alpha1', clientes: ['Alpha1'], nome: 'Reels do Antonov não' }), peca({ id: 'vybe:e', cliente: 'VOA', clientes: ['VOA'] })];
  const o = { pecas, pessoas: [{ id: '1', nome: 'Bia Souza' }], hoje: '2026-12-03', menu: MENU };
  const r = buscar('antonov', o);
  assert.deepEqual([r.andamento.map((d) => d.id), r.encerradas.map((d) => d.id).sort(), r.clientes.map((c) => [c.nome, c.ativas, c.total])], [['vybe:a', 'vybe:d'], ['vybe:b', 'vybe:c'], [['Antonov', 1, 3]]]);
  assert.equal(buscar('a', o).vazio, true); // menos de duas letras não busca
  assert.deepEqual(buscar('bia', o).pessoas.map((p) => [p.nome, p.ativas]), [['Bia Souza', 3]]);
  assert.deepEqual(buscar('demand', o).modulos.map((m) => [m.id, m.de]), [['demandas', 'Produção']]);
  assert.deepEqual(buscar('', { ...o, escopo: { tipo: 'cliente', valor: 'VOA', rotulo: 'VOA' } }).andamento.map((d) => d.id), ['vybe:e']);
  assert.equal(buscar('nada-disso-existe', o).vazio, true);
});

test('o sino: pede ação, nos seus clientes, notificações e o último aviso quando não há nada novo', () => {
  const agora = Date.parse('2026-12-03T15:00:00Z');
  assert.deepEqual([quandoFoi('2026-12-03T14:59:40Z', agora), quandoFoi('2026-12-03T14:20:00Z', agora), quandoFoi('2026-12-03T10:00:00Z', agora), quandoFoi('2026-11-30T15:00:00Z', agora), quandoFoi('', agora)], ['agora', 'há 40 min', 'há 5 h', 'há 3 d', '']);
  assert.deepEqual([rotuloDoSelo(3), rotuloDoSelo(120)], ['3', '99+']);
  const vazio = painelDeAvisos({ notificacoes: [], naoLidas: 0, pendentes: [], alertas: [] });
  assert.deepEqual([vazio.vazio, vazio.resumo, vazio.selo], [true, 'Nada novo', 0]);
  const notificacoes = [{ id: 1, texto: 'Mencionaram você', criada_em: '2026-12-01T10:00:00Z', lida_em: '2026-12-01T11:00:00Z' }, { id: 2, texto: 'Prazo perto', criada_em: '2026-12-03T10:00:00Z', lida_em: '2026-12-03T11:00:00Z' }];
  const lido = painelDeAvisos({ notificacoes, naoLidas: 0, pendentes: [], alertas: [] });
  assert.deepEqual([lido.ultimo.id, lido.anteriores.map((x) => x.id), lido.tituloDasNotificacoes, lido.resumo], [2, [1], 'Anteriores', 'Nada novo']);
  const P = painelDeAvisos({ notificacoes, naoLidas: 2, pendentes: [{ id: 9, mes: '2026-12', cliente: 'VOA' }], alertas: [{ cliente: 'Alpha1', cliente_id: 4, atrasadas_total: 2, atrasadas: [{ ref: 'vybe:5', titulo: 'Card', prazo: '2026-11-20', status: 'Pode Fazer' }], aprovar_total: 1, aprovar: [], sem_info_total: 0 }] });
  assert.deepEqual([P.resumo, P.ultimo, P.tituloDasNotificacoes, P.selo], ['1 pede ação', null, 'Notificações', 5]);
  assert.deepEqual(P.doCliente.map((x) => [x.chave, x.titulo, x.cliente, x.urgente, x.pecas]), [['4:atrasadas', '2 peças muito atrasadas', 'Alpha1', true, [{ ref: 'vybe:5', titulo: 'Card', sub: 'prazo 20/11 · Pode Fazer' }]], ['4:aprovar', '1 peça para aprovar', 'Alpha1', false, []]]);
  assert.equal(painelDeAvisos({ notificacoes: [], naoLidas: 3, pendentes: [], alertas: [] }).resumo, '3 notificações novas');
  for (const t of ['Pede ação', 'Nos seus clientes', 'Marcar como lidos', 'muito atrasada', 'O último aviso foi este:']) assert.ok(mundo.includes(t), t);
});

// ── A segunda parte da casca: a entrada "Bom dia", o Continuar e o passeio com os roteiros.
import { entradaDoDia, lerContinuar, chaveDoContinuar, quandoAbriu, estadoDoEvento } from '../v3/src/regras/entrada.ts';
import { gerarPasseio, DESTINO_PASSEIO } from '../v3/gerar-regras.mjs';
import { PONTE, passosDoPasseio, roteiroDaTela, ROTEIROS_DO_V3, chaveDaTela, chaveDoPasseio, lerVistos, marcarVisto, abreSozinho, passeioDaTela, PASSEIO } from '../v3/src/regras/passeio.ts';

test('a entrada de depois do login: a frase, Agora / Depois / Seguir e os três números (dono e equipe)', () => {
  const r = { semFila: false, atrasadas: 2, paraHoje: 3, feitasHoje: 1, totalHoje: 4 };
  const equipe = entradaDoDia({ dono: false, N: null, r, aprovacoes: 1, maisAntigaH: 30, decidir: 1 });
  assert.deepEqual([equipe.frase, equipe.botao], ['6 coisas pedem você hoje. O resto anda.', { rotulo: 'Ver as 6', acao: 'tarefas' }]);
  assert.deepEqual(equipe.linhas.map((l) => [l.q, l.forte + l.resto, l.aux, l.acao]), [['Agora', '2 peças passaram da data', 'atrasadas', 'tarefas'], ['Depois', '3 peças para hoje', '1 feita', 'tarefas'], ['Seguir', '1 peça para você decidir', 'a mais antiga · 30 h', 'aprovacoes']]);
  assert.deepEqual(equipe.numeros, { hoje: { valor: '3', sub: 'para hoje', perigo: false }, tarefas: { valor: '1', de: '/4', sub: '', barra: 25 }, aprovacoes: { valor: '1', sub: 'a mais antiga · 30 h' } });
  const N = { hoje: { atrasadas: 17, furosProducao: 12, previstas: 10, previstasFeitas: 2 } };
  const dono = entradaDoDia({ dono: true, N, r, aprovacoes: 3, maisAntigaH: 60, decidir: 3 });
  assert.deepEqual(dono.linhas.map((l) => [l.forte + l.resto, l.aux, l.acao]), [['17 peças passaram da data', '12 furando', 'hoje'], ['8 peças vão ao ar sem estar prontas', 'hoje', 'hoje'], ['3 peças para você decidir', 'a mais antiga · 3 d', 'aprovacoes']]);
  assert.deepEqual(dono.numeros.hoje, { valor: '17', sub: 'atrasadas', perigo: true });
  assert.deepEqual([entradaDoDia({ dono: false, N: null, r: null, aprovacoes: null, maisAntigaH: 0, decidir: 0 }).frase, entradaDoDia({ dono: false, N: null, r: { ...r, semFila: true }, aprovacoes: 0, maisAntigaH: 0, decidir: 0 }).botao, entradaDoDia({ dono: false, N: null, r: { semFila: false, atrasadas: 0, paraHoje: 0, feitasHoje: 0, totalHoje: 0 }, aprovacoes: 0, maisAntigaH: 0, decidir: 0 }).frase],
    ['Lendo o seu dia.', { rotulo: 'Escolher', acao: 'hoje' }, 'Nada vence hoje na sua fila.']);
  for (const t of ['Lendo o seu dia.', 'Escolha de quem é o dia no Hoje.', 'Nada vence hoje na sua fila.', 'passaram da data', 'ao ar sem estar prontas', 'para você decidir', 'O último que você abrir aparece aqui.']) assert.ok(mundo.includes(t), t);
  assert.deepEqual([chaveDoContinuar(7), lerContinuar('{"tipo":"peca","alvo":"vybe:1","rotulo":"Card"}')?.alvo, lerContinuar('{"tipo":"outro","alvo":"x","rotulo":"y"}'), lerContinuar('x')], ['vybe.continuar.7', 'vybe:1', null, null]);
  const agora = new Date(2026, 11, 3, 15, 0);
  assert.match(quandoAbriu(new Date(2026, 11, 3, 9, 30).toISOString(), agora), /^hoje, 09:30$/); assert.match(quandoAbriu(new Date(2026, 11, 2, 18, 5).toISOString(), agora), /^ontem, 18:05$/); assert.match(quandoAbriu(new Date(2026, 10, 20, 8, 0).toISOString(), agora), /^20\/11, 08:00$/);
  assert.deepEqual([estadoDoEvento({ inicio: '09:00', fim: '10:00' }, '11:00'), estadoDoEvento({ inicio: '09:00', fim: '12:00' }, '11:00'), estadoDoEvento({ inicio: '15:00' }, '11:00')], ['feita', 'agora', '']);
});

test('o passeio e os roteiros: os textos são os do sistema atual e cada alvo tem ponte para a tela nova', () => {
  assert.equal(readFileSync(DESTINO_PASSEIO, 'utf8').split(String.fromCharCode(13)).join(''), gerarPasseio(), 'vybe-mundo-tutorial.js mudou: rode node v3/gerar-regras.mjs');
  const tudo = () => true;
  const p = passosDoPasseio('Paulo', tudo);
  assert.deepEqual(p.map((x) => x.titulo), ['Boas-vindas ao Vybe OS', 'Seu painel', 'O dock', 'Criar', 'Ferramentas', 'O Centro', 'Fale comigo', 'Pronto']); // Cidade/Prédio e a barra de voz não existem no v3: pulados
  assert.match(p[0].texto, /^Oi, Paulo\. Eu sou o VYBES/); assert.equal(p[0].alvo, ''); assert.equal(p[2].alvo, '.v3-trilho');
  assert.equal(passosDoPasseio('Ana', (s) => s !== '[aria-label="Visão do Hoje"]')[1].titulo, 'Seu dia'); // sem as abas, a fala é a da equipe
  for (const id of ROTEIROS_DO_V3) {
    const r = roteiroDaTela(id, 'Paulo', tudo);
    assert.ok(r && r.passos.length >= 5, id);
    assert.ok(r.passos.every((x) => x.alvo && x.titulo && x.texto && !x.texto.includes('{nome}')), id);
  }
  assert.deepEqual(roteiroDaTela('hoje-agencia', 'Paulo', tudo).passos.map((x) => [x.titulo, x.alvo]), [['O seu dia', '.v3-hoje-topo h1'], ['As abas', '[aria-label="Visão do Hoje"]'], ['Os quatro números', '.v3-hoje .v3-nums'], ['O laranja', '.v3-hoje .v3-acao'], ['Pede ação', '.v3-ag-pede'], ['Para você decidir', '.v3-hoje .v3-baralho'], ['Clientes de olho', '.v3-ag-meio .v3-cli'], ['A coluna de consulta', '.v3-ag-dir, .v3-tf-direita .v3-cq']]);
  assert.equal(roteiroDaTela('hoje-agencia', 'Paulo', (s) => s !== '.v3-hoje .v3-baralho').passos.length, 7); // alvo fora da tela: o passo é pulado
  // Todo alvo dos roteiros do Hoje tem entrada na ponte (mesmo que vazia de propósito).
  const roteiros = readFileSync('vybe-mundo-tutorial-roteiros.js', 'utf8'), bloco = roteiros.slice(roteiros.indexOf("id: 'hoje-agencia'"));
  for (const m of bloco.matchAll(/'(#vv-hoje [^']+)'/g)) assert.ok(m[1] in PONTE, `sem ponte: ${m[1]}`);
  assert.deepEqual([chaveDaTela('hoje', 'agencia'), chaveDaTela('hoje', 'tarefas'), chaveDaTela('tarefas', 'agencia'), chaveDaTela('radar', 'agencia')], ['hoje-agencia', 'hoje-tarefas', 'hoje-tarefas', '']);
  // O que já foi visto: a mesma chave e o mesmo formato do sistema atual; o roteiro da tela só abre depois do passeio.
  assert.deepEqual([chaveDoPasseio(7), chaveDoPasseio(''), PASSEIO, passeioDaTela('hoje-agencia')], ['vybe.tour.7', 'vybe.tour.anon', 'boas-vindas', 'tela:hoje-agencia']);
  let v = lerVistos('quebrado'); assert.equal(abreSozinho(v, 'hoje-agencia'), false);
  v = marcarVisto(v, PASSEIO, 'x'); assert.equal(abreSozinho(v, 'hoje-agencia'), true);
  v = marcarVisto(v, passeioDaTela('hoje-agencia'), 'x'); assert.equal(abreSozinho(v, 'hoje-agencia'), false);
  assert.ok(readFileSync('vybe-mundo-tutorial.js', 'utf8').includes("const passeioDaTela = (id) => 'tela:' + id;"));
});

// ── Os roteiros das outras telas: todo roteiro do sistema atual que tem tela no v3 abre com os passos apontados.
import { ROTEIRO_DA_ROTA, ROTEIROS_DA_PRODUCAO, AJUSTES, PAPEIS, papelDe, roteiroDaProducao, telaDoPasseio } from '../v3/src/regras/passeio.ts';
test('os roteiros das outras telas: cada rota acha o roteiro, cada passo tem alvo e os ajustes apontam para passos que existem', () => {
  const roteiros = readFileSync('vybe-mundo-tutorial-roteiros.js', 'utf8'), tudo = () => true;
  const ids = [...new Set([...Object.values(ROTEIRO_DA_ROTA), ...ROTEIROS_DA_PRODUCAO])];
  assert.ok(ids.length >= 49);
  for (const id of ids) { assert.ok(roteiros.includes(`id: '${id}'`), `roteiro que não existe no sistema atual: ${id}`);
    const r = roteiroDaTela(id, 'Paulo', tudo), pulados = Object.values(AJUSTES[id] || {}).filter((a) => a === '').length;
    assert.ok(r.passos.length >= 3 && r.passos.every((x) => x.alvo.startsWith('.v3-') && x.titulo && x.texto && !x.texto.includes('{nome}')), id);
    const total = roteiroDaTela(id, 'Paulo', tudo).passos.length + pulados; for (const i of Object.keys(AJUSTES[id] || {})) assert.ok(Number(i) < total, `${id}: ajuste do passo ${i}, que não existe`); }
  for (const id of Object.keys(AJUSTES)) assert.ok(ids.includes(id), `ajuste de roteiro sem tela: ${id}`);
  // o primeiro passo apresenta a tela (título); em Finanças, o mês
  assert.equal(roteiroDaTela('demandas', 'Paulo', tudo).passos[0].alvo, PAPEIS.titulo[0]); assert.equal(roteiroDaTela('fin-hoje', 'Paulo', tudo).passos[0].alvo, '.v3-palco .v3-fn-mes');
  // o passo que não existe na tela nova é pulado; o texto próprio só troca onde a tela mudou de lugar
  assert.deepEqual(roteiroDaTela('demandas', 'Paulo', tudo).passos.map((x) => x.titulo), ['Demandas', 'Lista ou calendário', 'Filtros', 'A lista', 'De olho']);
  assert.match(roteiroDaTela('aprovacao', 'Paulo', tudo).passos[4].texto, /^E à esquerda está a fila/);
  // sem o primeiro candidato na tela, vale o seguinte do papel
  assert.equal(roteiroDaTela('churn', 'Paulo', (s) => s !== PAPEIS.numeros[0]).passos[1].alvo, PAPEIS.numeros[1]);
  assert.deepEqual(['#x .d3m-e-tit', '#x .d3m-laranja', '#x .d3m-e-kpis', '#pv2-pe', '#x .d3m-lado .d3m-cons', '#pv2-vistas', '#x .fo2-folha'].map(papelDe), ['titulo', 'laranja', 'numeros', 'pe', 'lado', 'controles', 'folha']);
  // qual roteiro vale: o Hoje e a Produção pelo que a tela avisa; as outras pela rota; aviso velho de outra tela não vale
  assert.deepEqual([roteiroDaProducao('semana'), roteiroDaProducao('mes'), roteiroDaProducao('feed'), roteiroDaProducao('grupos'), roteiroDaProducao('equipe')], ROTEIROS_DA_PRODUCAO);
  assert.deepEqual([telaDoPasseio('hoje', 'hoje-agencia'), telaDoPasseio('hoje', 'producao'), telaDoPasseio('gestor', 'producao-mes'), telaDoPasseio('gestor', 'hoje-agencia'), telaDoPasseio('funil', 'hoje-agencia'), telaDoPasseio('radar', ''), telaDoPasseio('', '')], ['hoje-agencia', '', 'producao-mes', '', 'comercial', '', '']);
  assert.equal(chaveDaTela('demandas', 'agencia'), 'demandas');
});
