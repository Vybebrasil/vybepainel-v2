// A gaveta da peça no v3 (v3/src/regras/peca.ts): leitura do detalhe e os corpos do que ela grava. As gravações de
// briefing, material bruto e recado rodam nas funções reais de api/conteudo.js, num Postgres em memória (PGlite).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conexao } from './postgres.mjs';
import { comentar, guardarBriefing, guardarMaterialBruto } from '../api/conteudo.js';
import { textoPuro, doSistema, tipoDaAtualizacao, corpoDaAtualizacao, possoMexer, etapaDaPeca, contextoDaEtapa, tempoPorEtapa, duracao, seloDeAtraso, destinoDoBastao, precisaDeBruto, subitemFeito,
  corpoTitulo, corpoBriefing, corpoBruto, corpoRecado, corpoLinkDeEntrega, corpoCorrigir, corpoApagar, corpoSubitem,
  prazoDeOuroDe, leituraDoPrazoDeOuro, notaDoPlanejamento, corpoDatas, corpoArquivar, corpoRestaurar, GRUPOS_DA_PRODUCAO, camposDaFicha, corpoCampoDaFicha, recusaDoArquivo, DIAS_NO_ARQUIVO,
  rotuloDoBriefing, rotuloDoBruto, rotuloDaEntrega, corpoDoItem, MODOS_DO_FLUXO, corpoDoFluxo, corpoDaCaptacao,
  OBJETIVOS, corpoObjetivo, corpoClientesOpcoes, corpoClientes, grupoSugerido, corpoGrupo } from '../v3/src/regras/peca.ts';
import { fontesDaLogo } from '../v3/src/regras/logo.ts';

test('atualizações: texto, tipo, o que é do sistema e quem pode corrigir', () => {
  assert.equal(textoPuro('<p>Linha um</p><p>Linha &amp; dois<br>três</p>'), 'Linha um\nLinha & dois\ntrês');
  const recado = { update_id: '1', body: '[Vybe OS] Cliente pediu o preço.', creator: { name: 'Bia Souza' } };
  const sistema = { update_id: '2', body: '[Vybe OS · Checklist de qualidade]\nDestino: Agendado', creator: { name: 'Bia Souza' } };
  assert.equal(doSistema(recado), false); assert.equal(doSistema(sistema), true);
  assert.equal(doSistema({ body: 'Movido', creator: { name: 'Automação de status' } }), true);
  assert.equal(tipoDaAtualizacao(recado), 'Atualização'); assert.equal(tipoDaAtualizacao(sistema), 'Checklist de qualidade');
  assert.equal(corpoDaAtualizacao(recado), 'Cliente pediu o preço.');
  assert.equal(possoMexer(recado, { nome: 'bia souza' }), true);
  assert.equal(possoMexer(recado, { nome: 'Outra Pessoa' }), false);
  assert.equal(possoMexer(recado, { nome: 'Outra Pessoa', admin: true }), true);
  assert.equal(possoMexer(sistema, { nome: 'Bia Souza', admin: true }), false); // registro do sistema ninguém reescreve
  assert.equal(possoMexer({ body: 'sem id', creator: { name: 'Bia Souza' } }, { nome: 'Bia Souza' }), false);
  assert.equal(possoMexer(recado, null), false);
});

test('etapas, contexto, tempo em cada etapa e selo de atraso', () => {
  assert.deepEqual(['A Fazer', 'Para aprovação', 'Ag. Interno', 'Ag. Aprovação Cliente', 'Para agendar', 'Agendado', 'Finalizado'].map(etapaDaPeca), [0, 1, 1, 2, 3, 3, 3]);
  const c = contextoDaEtapa([{ body: '[Vybe OS] oi' }, { body: '[Vybe OS · Contexto de status]\nEtapa: Para aprovação → Alteração\nMotivo: Trocar a imagem\nOrigem: WhatsApp\nResponsável pela próxima ação: Bia, Deivid', created_at: 'x', creator: { name: 'Paulo' } }]);
  assert.deepEqual([c.destino, c.motivo, c.origem, c.quemFaz, c.quem], ['Alteração', 'Trocar a imagem', 'WhatsApp', 'Bia, Deivid', 'Paulo']);
  assert.equal(contextoDaEtapa([{ body: '[Vybe OS] oi' }]), null);
  const dia = 864e5, agora = Date.UTC(2026, 11, 3), log = (k, de, para) => ({ created_at: String((agora - k * dia) * 10000), data: JSON.stringify({ previous_value: { label: { text: de } }, value: { label: { text: para } } }), autor: 'Bia' });
  const t = tempoPorEtapa([log(2, 'B', 'C'), log(7, 'A', 'B'), { created_at: 'x', data: 'ilegível' }], agora);
  assert.deepEqual(t.map((x) => [x.status, Math.round(x.ms / dia), x.ate === null]), [['C', 2, true], ['B', 5, false]]);
  assert.deepEqual([30 * 6e4, 5 * 36e5, 72 * 36e5].map(duracao), ['30 min', '5 h', '3 d']);
  assert.equal(seloDeAtraso('2026-12-01', 'Em andamento', '2026-12-03'), 'Prazo venceu há 2 dias');
  assert.equal(seloDeAtraso('2026-12-02', 'Em andamento', '2026-12-03'), 'Prazo venceu há 1 dia');
  assert.equal(seloDeAtraso('2026-12-03', 'Em andamento', '2026-12-03'), 'Prazo hoje');
  assert.equal(seloDeAtraso('2026-12-01', 'Agendado', '2026-12-03'), ''); // etapa Pronta não mostra atraso
  assert.equal(seloDeAtraso('2026-12-09', 'Em andamento', '2026-12-03'), '');
});

test('bastão, bruto, subitem e os corpos dos pedidos', () => {
  const cat = [{ chave: 'em_andamento', rotulo: 'Em andamento' }, { chave: 'para_aprovacao', rotulo: 'Para aprovação' }, { chave: 'para_agendar', rotulo: 'Para agendar' }];
  assert.equal(destinoDoBastao('Em Andamento', cat), 'Para aprovação'); assert.equal(destinoDoBastao('Para aprovação', cat), 'Para agendar'); assert.equal(destinoDoBastao('A Fazer', cat), '');
  const atual = readFileSync('vybe-portoes.js', 'utf8');
  assert.match(atual, /BASTAO_PROXIMA_ETAPA = Object\.freeze\(\{ em_andamento: 'para_aprovacao', para_aprovacao: 'para_agendar' \}\)/);
  assert.ok(precisaDeBruto('Reels') && precisaDeBruto('Story') && !precisaDeBruto('Card'));
  assert.ok(subitemFeito({ status: 'Feito' }) && subitemFeito({ status: 'Concluído' }) && !subitemFeito({ status: 'A Fazer' }) && !subitemFeito({ status: null }));
  assert.deepEqual(corpoTitulo('vybe:1', ' Novo nome '), { acao: 'titulo', item: 'vybe:1', titulo: 'Novo nome' });
  assert.deepEqual(corpoBriefing('vybe:1', ' texto '), { acao: 'briefing', item: 'vybe:1', texto: 'texto', apagar: false });
  assert.deepEqual(corpoBriefing('vybe:1', '  '), { acao: 'briefing', item: 'vybe:1', texto: '', apagar: true });
  assert.deepEqual(corpoBruto('vybe:1', 'https://x '), { acao: 'material_bruto', item: 'vybe:1', link: 'https://x' });
  assert.deepEqual(corpoRecado('vybe:1', ' oi '), { acao: 'comentario', item: 'vybe:1', texto: '[Vybe OS] oi' });
  assert.deepEqual(corpoLinkDeEntrega('vybe:1', 'https://x'), { acao: 'comentario', item: 'vybe:1', texto: '[Vybe OS · Link de entrega] https://x' });
  assert.deepEqual(corpoCorrigir('vybe:1', '9', ' a '), { acao: 'comentario_editar', item: 'vybe:1', update: '9', texto: 'a' });
  assert.deepEqual(corpoApagar('vybe:1', '9'), { acao: 'comentario_apagar', item: 'vybe:1', update: '9' });
  assert.deepEqual(corpoSubitem.criar('vybe:1', ' x '), { acao: 'subitem', operacao: 'criar', item: 'vybe:1', titulo: 'x' });
  assert.deepEqual(corpoSubitem.remover('vybe-subitem:2'), { acao: 'subitem', operacao: 'remover', subitem: 'vybe-subitem:2' });
  // O despacho do servidor para estas ações usa os mesmos campos.
  const api = readFileSync('api/conteudo.js', 'utf8');
  for (const trecho of ["acao === 'titulo'", "acao === 'briefing'", "acao === 'material_bruto'", "acao === 'comentario_editar'", "acao === 'comentario_apagar'", "acao === 'subitem'", 'corpo.titulo', 'corpo.link', 'corpo.apagar', 'update: corpo.update']) assert.ok(api.includes(trecho), trecho);
});

test('gravação em banco: briefing (salvar e apagar), material bruto e recado', async (t) => {
  const { db, sql } = conexao(); t.after(() => db.close());
  await db.exec(`CREATE TABLE vybe_pessoas(id bigint PRIMARY KEY, monday_user_id text, nome text, email text, ativo boolean DEFAULT true);
    CREATE TABLE vybe_conteudos(id bigint PRIMARY KEY, monday_item_id text, board_id bigint, titulo text, formato text, status_chave text, briefing text, briefing_em timestamptz, briefing_autor_id bigint,
      material_bruto text, material_bruto_em timestamptz, atualizado_em timestamptz, removido_em timestamptz);
    INSERT INTO vybe_conteudos(id, board_id, titulo, formato, status_chave) VALUES (700, 1, 'Reels - Bastidores', 'Reels', 'em_andamento');
    CREATE TABLE vybe_conteudo_eventos(id serial PRIMARY KEY, conteudo_id bigint, tipo text, de text, para text, autor_id bigint, texto text, em timestamptz DEFAULT now());
    CREATE TABLE vybe_conteudo_updates(id serial PRIMARY KEY, conteudo_id bigint, corpo text, autor text, autor_id bigint, editado_em timestamptz, criado_em timestamptz DEFAULT now());`);
  const b = corpoBriefing('vybe:700', 'Objetivo: mostrar o produto.');
  await guardarBriefing(sql, null, { item: b.item, texto: b.texto, apagar: b.apagar });
  assert.equal((await sql`SELECT briefing FROM vybe_conteudos WHERE id = 700`)[0].briefing, 'Objetivo: mostrar o produto.');
  const vazio = corpoBriefing('vybe:700', '');
  await guardarBriefing(sql, null, { item: vazio.item, texto: vazio.texto, apagar: vazio.apagar });
  assert.ok(!(await sql`SELECT briefing FROM vybe_conteudos WHERE id = 700`)[0].briefing);
  const bruto = corpoBruto('vybe:700', 'https://drive.google.com/drive/folders/abc');
  assert.equal((await guardarMaterialBruto(sql, null, { item: bruto.item, link: bruto.link })).para, 'https://drive.google.com/drive/folders/abc');
  const r = corpoRecado('vybe:700', 'Cliente pediu o preço.');
  await comentar(sql, null, { item: r.item, texto: r.texto });
  assert.equal((await sql`SELECT corpo FROM vybe_conteudo_updates WHERE conteudo_id = 700`)[0].corpo.includes('[Vybe OS] Cliente pediu o preço.'), true);
});

test('editor de datas: Prazo de Ouro (leitura, sugestão e a nota do histórico)', () => {
  assert.equal(prazoDeOuroDe('2026-12-20'), '2026-12-13'); assert.equal(prazoDeOuroDe(''), '');
  assert.deepEqual(leituraDoPrazoDeOuro('', ''), { estado: 'pendente', titulo: 'Falta a veiculação', texto: 'Sem a data do cliente não dá para medir a antecedência', alvo: '' });
  assert.deepEqual(leituraDoPrazoDeOuro('', '2026-12-20'), { estado: 'pendente', titulo: 'Sugerido: 13/12', texto: '7 dias antes do ar', alvo: '2026-12-13' });
  assert.equal(leituraDoPrazoDeOuro('2026-12-13', '2026-12-20').estado, 'ok');
  assert.deepEqual(leituraDoPrazoDeOuro('2026-12-10', '2026-12-20'), { estado: 'folga', titulo: '10 dias de antecedência', texto: '3 a mais que o padrão · o ideal é 13/12', alvo: '2026-12-13' });
  assert.deepEqual(leituraDoPrazoDeOuro('2026-12-19', '2026-12-20'), { estado: 'risco', titulo: '1 dia de antecedência', texto: '6 abaixo do padrão · o ideal é 13/12', alvo: '2026-12-13' });
  const atual = readFileSync('vybe-datas.js', 'utf8');
  for (const t of ['Falta a veiculação', 'No padrão', 'a mais que o padrão · o ideal é', 'abaixo do padrão · o ideal é', '[Vybe OS · Planejamento atualizado]', 'Prazo de Ouro respeitado', 'Exceção ao Prazo de Ouro']) assert.ok(atual.includes(t), t);
  assert.equal(notaDoPlanejamento({ prazoAntes: '2026-12-01', prazo: '2026-12-13', veicAntes: '2026-12-20', veiculacao: '2026-12-20', motivo: '', quando: 'x' }),
    '[Vybe OS · Planejamento atualizado]\nPrazo: 01/12/2026 → 13/12/2026\nRegra: Prazo de Ouro respeitado (7 dias antes da veiculação)\nRegistrado em: x');
  assert.equal(notaDoPlanejamento({ prazoAntes: '2026-12-01', prazo: '2026-12-19', veicAntes: '2026-12-10', veiculacao: '2026-12-20', motivo: 'urgência', quando: 'x' }),
    '[Vybe OS · Planejamento atualizado]\nPrazo: 01/12/2026 → 19/12/2026\nVeiculação: 10/12/2026 → 20/12/2026\nRegra: Exceção ao Prazo de Ouro (1 dia de antecedência)\nMotivo: urgência\nRegistrado em: x');
  assert.deepEqual(corpoDatas('vybe:1', '2026-12-13', '2026-12-20'), { acao: 'datas', item: 'vybe:1', prazo: '2026-12-13', veiculacao: '2026-12-20' });
});

test('arquivar, ficha editável e arquivos: os mesmos pedidos e opções do sistema atual', () => {
  assert.deepEqual(corpoArquivar('vybe:1', 'duplicada'), { acao: 'remover', item: 'vybe:1', motivo: 'duplicada' });
  assert.deepEqual(corpoRestaurar('vybe:1'), { acao: 'restaurar', item: 'vybe:1' });
  assert.match(readFileSync('vybe-peca.js', 'utf8'), new RegExp(`DIAS_NO_ARQUIVO\\s*=\\s*${DIAS_NO_ARQUIVO}\\b`));
  const ficha = readFileSync('vybe-ficha.js', 'utf8');
  for (const [id, nome] of GRUPOS_DA_PRODUCAO) assert.ok(ficha.includes(`['${id}', '${nome}']`), nome);
  for (const coluna of ['color_mkynd7j8', 'lista_suspensa__1', 'lista_suspensa0__1', 'color_mm164yv8']) assert.ok(ficha.includes(`por('${coluna}')`), coluna);
  const campos = camposDaFicha({ grupo_id: 'group_title', captacao_chave: 'velha', prioridade_chave: 'alta', formato_chaves: ['card'] },
    { captacao: [{ chave: 'velha', rotulo: 'Antiga', ativa: false }, { chave: 'nova', rotulo: 'Nova' }, { chave: 'fora', rotulo: 'Desligada', ativa: false }],
      opcoes: [{ coluna_id: 'color_mm164yv8', chave: 'alta', rotulo: 'Alta' }, { coluna_id: 'lista_suspensa0__1', chave: 'card', rotulo: 'Card' }, { coluna_id: 'outra', chave: 'x', rotulo: 'X' }] });
  const de = (c) => campos.find((x) => x.campo === c);
  assert.equal(de('grupo').atual, 'group_title'); assert.equal(de('grupo').opcoes.length, 5);
  // A opção atual aparece mesmo desativada; outra desativada não é oferecida.
  assert.deepEqual(de('captacao').opcoes.map((o) => o[0]), ['velha', 'nova']);
  assert.deepEqual(de('prioridade').opcoes.map((o) => o[0]), ['alta']); assert.equal(de('formato').atual, 'card'); assert.equal(de('off_audio').opcoes.length, 0);
  assert.deepEqual(corpoCampoDaFicha('vybe:1', 'grupo', 'group_title'), { acao: 'grupo', item: 'vybe:1', grupo_id: 'group_title' });
  assert.deepEqual(corpoCampoDaFicha('vybe:1', 'captacao', 'nova'), { acao: 'captacao', item: 'vybe:1', para: ['nova'] });
  assert.deepEqual(corpoCampoDaFicha('vybe:1', 'prioridade', ''), { acao: 'prioridade', item: 'vybe:1', para: [] });
  assert.equal(recusaDoArquivo({ type: 'image/png', size: 1000 }), '');
  assert.equal(recusaDoArquivo({ type: 'video/mp4', size: 1000 }), 'Envie PNG, JPG, WEBP ou PDF.');
  assert.match(recusaDoArquivo({ type: 'application/pdf', size: 5 * 1024 * 1024 }), /acima de 3 MB/);
  assert.match(recusaDoArquivo({ type: 'image/png', size: 300 * 1024 * 1024 }), /acima de 200 MB/);
});

test('botões da linha, checklist, fluxo e captação: rótulos e pedidos do sistema atual', () => {
  assert.deepEqual([false, true, null].map(rotuloDoBriefing), ['Sem briefing', 'Briefing', 'Consultar briefing']);
  assert.deepEqual([null, '', 'https://x'].map(rotuloDoBruto), ['Consultar bruto', 'Sem bruto', 'Bruto']);
  assert.deepEqual(['Em andamento', 'Para aprovação', 'Ag. Interno', 'Agendado', 'A Fazer'].map(rotuloDaEntrega), ['Entregar', 'Prévia', 'Prévia', 'Prévia', 'Entregar']);
  const risco = readFileSync('vybe-risco.js', 'utf8');
  for (const st of ['ag. aprovação cliente', 'ag. interno', 'aprovado', 'para agendar']) assert.ok(risco.includes(`'${st}'`), st);
  assert.deepEqual(corpoDoItem.status('vybe-subitem:2', 'feito'), { acao: 'subitem', operacao: 'status', subitem: 'vybe-subitem:2', para: 'feito' });
  assert.deepEqual(corpoDoItem.prazo('vybe-subitem:2', '2026-12-10'), { acao: 'subitem', operacao: 'prazo', subitem: 'vybe-subitem:2', data: '2026-12-10' });
  assert.deepEqual(corpoDoItem.responsaveis('vybe-subitem:2', ['1', '1', '2']), { acao: 'subitem', operacao: 'responsaveis', subitem: 'vybe-subitem:2', pessoas: ['1', '2'] });
  const status = readFileSync('vybe-status.js', 'utf8');
  for (const [, nome, dica] of MODOS_DO_FLUXO) assert.ok(status.includes(nome) && status.includes(dica), nome);
  assert.deepEqual(corpoDoFluxo('7829537690', 'proprio', { a_fazer: 'agendado' }), { acao: 'fluxo-status', coluna: 'status', board: '7829537690', modo: 'proprio', proximo: { a_fazer: 'agendado' } });
  assert.deepEqual(corpoDoFluxo('1', 'ordem', { a_fazer: 'x' }).proximo, {}); // fora do modo próprio, não manda escolhas
  assert.ok(readFileSync('api/painel.js', 'utf8').includes("acao === 'fluxo-status'"));
  assert.deepEqual(corpoDaCaptacao('vybe:1', 'cap_feita'), { acao: 'captacao', item: 'vybe:1', para: ['cap_feita'] });
});

test('logo do cliente: as fontes na ordem do sistema atual (cadastro, Instagram, Drive)', () => {
  const clientes = [{ id: 7, nome: 'Alfa Café', tem_logo: true, cadastro: { instagram: '@alfa.cafe', logo_url: 'https://x/logo.png' } }, { id: 8, nome: 'Beta' }, { id: 'x9', nome: 'Sem id numérico', tem_logo: true }];
  const f = fontesDaLogo('alfa cafe, outro', clientes);
  assert.equal(f.length, 3);
  assert.match(f[0], /^\/api\/painel\?area=logo&c=7&fonte=cadastro&v=/);
  assert.equal(f[1], '/api/painel?area=feed_instagram&avatar=alfa.cafe');
  assert.equal(f[2], '/api/painel?area=logo&c=7&fonte=drive');
  assert.deepEqual(fontesDaLogo('Beta', clientes), ['/api/painel?area=logo&c=8&fonte=drive']);
  assert.deepEqual(fontesDaLogo('Sem id numérico', clientes), []);
  assert.deepEqual(fontesDaLogo('Quem não existe', clientes), []);
  assert.deepEqual(fontesDaLogo('', clientes), []);
});

test('objetivo, clientes, grupo de destino e o envio em partes: os mesmos pedidos do sistema atual', () => {
  assert.deepEqual(OBJETIVOS.map((o) => o[0]), ['atracao', 'educacao', 'conversao']);
  assert.deepEqual(corpoObjetivo('vybe:1', '', 'atracao'), { acao: 'objetivo', item: 'vybe:1', objetivo: 'atracao' });
  assert.deepEqual(corpoObjetivo('vybe:1', 'atracao', 'atracao'), { acao: 'objetivo', item: 'vybe:1', objetivo: '' }); // tocar no marcado tira
  assert.ok(readFileSync('vybe-mundo-conteudo.js', 'utf8').includes("acao: 'objetivo', item: id, objetivo: novo || ''"));
  assert.deepEqual(corpoClientesOpcoes('vybe:1'), { acao: 'clientes_opcoes', item: 'vybe:1' });
  assert.deepEqual(corpoClientes('vybe:1', ['3', '3', '5']), { acao: 'clientes', item: 'vybe:1', clientes: ['3', '5'] });
  const api = readFileSync('api/conteudo.js', 'utf8');
  assert.ok(api.includes("acao === 'clientes_opcoes'") && api.includes('clientes: corpo.clientes'));
  // Voltar para alteração devolve a peça ao Design & Edição; qualquer outro destino mantém o grupo.
  assert.equal(grupoSugerido('group_title', 'Alteração'), 'novo_grupo__1');
  assert.equal(grupoSugerido('group_title', 'Falta Info'), 'group_title');
  assert.deepEqual(corpoGrupo('vybe:1', 'novo_grupo__1'), { acao: 'grupo', item: 'vybe:1', grupo_id: 'novo_grupo__1' });
  assert.ok(readFileSync('vybe-agenda.js', 'utf8').includes("acao: 'grupo', item: id, grupo_id: String(grupoId)"));
  // O envio em partes: as mesmas etapas, o mesmo tamanho de pedaço e os mesmos limites.
  const atual = readFileSync('vybe-arquivos.js', 'utf8'), novo = readFileSync('v3/src/dados/arquivos.ts', 'utf8');
  for (const etapa of ['abrir', 'consultar', 'parte', 'registrar']) assert.ok(atual.includes(`'${etapa}'`) && novo.includes(`etapa: '${etapa}'`), etapa);
  assert.ok(atual.includes('PEDACO_DO_ENVIO = 2 * 1024 * 1024') && novo.includes('PEDACO = 2 * 1024 * 1024'));
  assert.ok(atual.includes('ARQUIVO_PELO_SERVIDOR = 3 * 1024 * 1024') && novo.includes('SIMPLES = 3 * 1024 * 1024'));
  assert.ok(atual.includes('ARQUIVO_LIMITE = 200 * 1024 * 1024') && novo.includes('LIMITE = 200 * 1024 * 1024'));
  for (const campo of ['drive_file_id', 'inicio', 'total', 'contexto', 'bytes']) assert.ok(novo.includes(campo), campo);
});
