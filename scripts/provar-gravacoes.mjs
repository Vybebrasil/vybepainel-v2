// PROVA DAS GRAVAÇÕES DO V3: cada corpo que as telas mandam (v3/src/regras/*.ts) vai para as rotas de verdade num banco
// descartável (scripts/servidor-de-teste.mjs) e, quando importa, o resultado é conferido no banco.
//   node scripts/provar-gravacoes.mjs [blocos]   (ex.: peca,financas; sobe o servidor sozinho, nada sai para a rede)
import http from 'node:http';
import { randomUUID } from 'node:crypto';

const PORTA = 4697; process.env.PORT = String(PORTA);
const so = process.argv[2], detalhe = Boolean(process.env.DETALHE), // o servidor de teste apaga o ambiente
  quer = (n) => !so || so.split(',').includes(n);
const R = (n) => import(`../v3/src/regras/${n}.ts`);
await import('./servidor-de-teste.mjs');
const log = console.log; console.log = () => {}; console.warn = () => {}; // o registro do servidor não interessa aqui
const erros = [];
console.error = (...a) => erros.push(a.map((x) => x?.stack || String(x)).join(' ').split('\n').filter((l) => !/node_modules|wasm/.test(l)).slice(0, 4).join('\n   '));

let cookie = '';
const http1 = (metodo, caminho, corpo, tipo = 'application/json') => new Promise((ok, falha) => {
  const r = http.request({ host: '127.0.0.1', port: PORTA, method: metodo, path: caminho, headers: { 'Content-Type': tipo, cookie } }, (s) => {
    let t = ''; s.on('data', (d) => { t += d; });
    s.on('end', () => {
      const c = s.headers['set-cookie']; if (c && caminho === '/api/sessao') cookie = c.map((x) => x.split(';')[0]).join('; ');
      let j; try { j = JSON.parse(t); } catch { j = { texto: t.slice(0, 200) }; }
      ok({ status: s.statusCode, d: j });
    });
  });
  r.on('error', falha); r.end(corpo === undefined ? undefined : tipo.includes('json') ? JSON.stringify(corpo) : corpo);
});
const sql = async (q) => { const r = await http1('POST', '/teste/sql', q, 'text/plain'); if (!Array.isArray(r.d)) throw new Error(`consulta: ${r.d.error}`); return r.d; };
const um = async (q) => (await sql(q))[0];
const ultimo = async (tabela) => { try { const x = await um(`select * from ${tabela} order by criado_em desc nulls last, id desc limit 1`); return x && { ...x, id: String(x.id) }; } catch { const x = await um(`select * from ${tabela} order by id desc limit 1`); return x && { ...x, id: String(x.id) }; } };
const entrar = async (email) => { cookie = ''; const r = await http1('POST', '/api/sessao', { email, senha: 'demo-local' }); if (r.status !== 200) throw new Error(`login ${email}: ${JSON.stringify(r.d)}`); };
const rota = (area) => (area.startsWith('/') ? area : `/api/painel?area=${area}`);
const ler = async (area) => { const r = await http1('GET', rota(area)); if (r.status !== 200) throw new Error(`leitura ${area}: ${r.status} ${JSON.stringify(r.d).slice(0, 200)}`); return r.d; };

let bons = 0; const ruins = [], notas = [];
async function passo(nome, area, corpo, conferir, { recusa, metodo = 'POST' } = {}) {
  erros.length = 0;
  try {
    const r = await http1(metodo, rota(area), corpo);
    if (recusa) { if (r.status !== recusa) throw new Error(`devia recusar com ${recusa} e respondeu ${r.status}: ${JSON.stringify(r.d).slice(0, 160)}`); bons += 1; return r.d; }
    if (r.status !== 200) throw new Error(`${r.status} ${JSON.stringify(r.d).slice(0, 260)} ← ${JSON.stringify(corpo)?.slice(0, 260)}${erros.length ? `\n   ${erros.join('\n   ')}` : ''}`);
    if (conferir && (await conferir(r.d)) === false) throw new Error(`respondeu 200 mas o banco não mudou: ${JSON.stringify(r.d).slice(0, 200)}`);
    bons += 1; return r.d;
  } catch (e) { ruins.push(`${nome}: ${e.message}`); return null; }
}
const bloco = async (nome, f) => {
  const a = bons, b = ruins.length;
  try { await f(); } catch (e) { ruins.push(`[${nome}] a prova parou: ${e.stack.split('\n').slice(0, 3).join(' ')}`); }
  log(`${nome}: ${bons - a} certas${ruins.length > b ? `, ${ruins.length - b} com problema` : ''}`);
};

const hoje = new Date().toISOString().slice(0, 10), mais = (n) => new Date(Date.parse(hoje) + n * 864e5).toISOString().slice(0, 10), mes = hoje.slice(0, 7);
const PROD = '7829537690', DEM = '8385559107', CONT = '/api/conteudo', DOCS = 'https://docs.google.com/document/d/1aUzIl15OyQQCJU1D9tNCW7XRxk326k0r0cYApqfCHyQ/edit';
await entrar('operador@example.test');
const pessoas = await sql('select id, nome, monday_user_id from vybe_pessoas');
const idDe = Object.fromEntries(pessoas.map((p) => [p.nome.split(' ')[0], String(p.id)])), monday = Object.fromEntries(pessoas.map((p) => [p.nome.split(' ')[0], String(p.monday_user_id)]));
const [cli, cli2, cli3] = await sql('select id::text, nome from vybe_clientes order by vybe_clientes.id limit 3');
const peca = (id) => um(`select *, prazo::text as p, veiculacao::text as v from vybe_conteudos where id=${id}`);

if (quer('peca')) await bloco('Peça', async () => {
  const P = await R('peca'), C = await R('corpos'), D = await R('demandas'), Pr = await R('producao');
  const nova = await passo('criar pela Produção', CONT, Pr.corpoDoNovo(PROD, 'Prova', cli.nome, 'Reels', mais(5)));
  const id = String(nova.item_id || nova.conteudo_id).split(':').pop(), it = `vybe:${id}`;
  await passo('título', CONT, P.corpoTitulo(it, 'Reels - Título novo'), async () => (await peca(id)).titulo === 'Reels - Título novo');
  await passo('briefing', CONT, P.corpoBriefing(it, 'Briefing da prova'), async () => /Briefing da prova/.test((await peca(id)).briefing));
  await passo('material bruto', CONT, P.corpoBruto(it, 'https://drive.google.com/drive/folders/abc123'), async () => /abc123/.test((await peca(id)).material_bruto));
  await passo('recado', CONT, P.corpoRecado(it, 'Recado da prova'));
  await passo('link de entrega', CONT, P.corpoLinkDeEntrega(it, 'https://drive.google.com/file/d/1'));
  const lida = await ler(`peca&item=${encodeURIComponent(it)}`).catch((e) => ({ erro: e.message }));
  const meu = Object.values(lida).concat(Object.values(lida.peca || {})).filter(Array.isArray).flat().find((u) => /Recado da prova/.test(JSON.stringify(u)));
  if (!meu) notas.push(`a leitura da peça não trouxe o recado: ${JSON.stringify(lida).slice(0, 300)}`);
  else { await passo('corrigir recado', CONT, P.corpoCorrigir(it, String(meu.update_id), 'Recado corrigido')); await passo('apagar recado', CONT, P.corpoApagar(it, String(meu.update_id))); }
  await passo('as duas datas', CONT, P.corpoDatas(it, mais(3), mais(6)), async () => { const p = await peca(id); return p.p === mais(3) && p.v === mais(6); });
  await passo('só o prazo', CONT, C.corpoData(it, 'prazo', mais(4)), async () => (await peca(id)).p === mais(4));
  await passo('só a veiculação', CONT, C.corpoData(it, 'veiculacao', mais(8)), async () => (await peca(id)).v === mais(8));
  await passo('responsáveis', CONT, C.corpoResponsaveis(it, [monday.Rui, monday.Bia]), async () => (await sql(`select 1 as x from vybe_conteudo_responsaveis where conteudo_id=${id}`)).length === 2);
  const dm = `vybe:${(await um(`select id from vybe_conteudos where board_id='${DEM}' order by id desc limit 1`)).id}`;
  await passo('subitem em peça de produção é recusado', CONT, P.corpoSubitem.criar(it, 'x'), null, { recusa: 400 });
  const s = await passo('subitem: criar', CONT, P.corpoSubitem.criar(dm, 'Item da prova')); notas.push(`subitem: ${JSON.stringify(s)}`);
  const sid = String(s?.subitem_id || s?.subitem?.id || s?.id || '');
  if (sid) {
    await passo('subitem: título', CONT, P.corpoSubitem.titulo(sid, 'Item novo')); await passo('subitem: prazo', CONT, P.corpoDoItem.prazo(sid, mais(2)));
    await passo('subitem: responsáveis', CONT, P.corpoDoItem.responsaveis(sid, [monday.Rui])); await passo('subitem: status', CONT, P.corpoDoItem.status(sid, 'feito')); await passo('subitem: remover', CONT, P.corpoSubitem.remover(sid));
  }
  await passo('opções de cliente', CONT, P.corpoClientesOpcoes(it));
  await passo('trocar clientes', CONT, P.corpoClientes(it, [cli.id, cli2.id]), async () => (await sql(`select 1 as x from vybe_conteudo_clientes where conteudo_id=${id}`)).length === 2);
  await passo('objetivo', CONT, P.corpoObjetivo(it, '', 'atracao'));
  await passo('tipo', CONT, D.corpoDoLote.tipo(it, 'card'), async () => /card/i.test((await peca(id)).formato));
  await passo('grupo', CONT, P.corpoGrupo(it, 'novo_grupo__1'), async () => (await peca(id)).grupo_id === 'novo_grupo__1');
  for (const x of await sql('select chave from vybe_captacao')) await passo(`captação ${x.chave}`, CONT, P.corpoDaCaptacao(it, x.chave), async () => (await peca(id)).captacao_chave === x.chave);
  for (const x of await sql(`select chave from vybe_status where board_id='${PROD}' order by ordem`)) await passo(`status ${x.chave}`, CONT, { acao: 'status', item: it, para: x.chave }, async () => (await peca(id)).status_chave === x.chave);
  notas.push(`automações executadas: ${JSON.stringify(await um('select count(*)::int as n from vybe_automacao_execucoes'))}`);
  await passo('status inventado é recusado', CONT, { acao: 'status', item: it, para: 'inventado' }, null, { recusa: 400 });
  await passo('arquivar', CONT, P.corpoArquivar(it, 'prova'), async () => Boolean((await peca(id)).removido_em));
  await passo('restaurar', CONT, P.corpoRestaurar(it), async () => !(await peca(id)).removido_em);
  const de = `vybe:${(await um(`select id from vybe_conteudos where board_id='${DEM}' order by id limit 1`)).id}`;
  const pr = await sql(`select coluna_id, chave from vybe_opcoes where coluna_id not like 'lista%'`); notas.push(`opções: ${JSON.stringify(pr)}`);
  for (const x of await sql(`select chave from vybe_status where board_id='${DEM}' order by ordem`)) await passo(`demanda: status ${x.chave}`, CONT, { acao: 'status', item: de, para: x.chave });
  const fim = 'novo_grupo_mkkyx8pv', auto = `vybe:${(await um(`select id from vybe_conteudos where board_id='${DEM}' and grupo_id<>'${fim}' order by id offset 2 limit 1`)).id}`;
  await passo('automação: demanda feita vai para Concluídas, sem responsável', CONT, { acao: 'status', item: auto, para: 'feito' }, async () => (await peca(auto.slice(5))).grupo_id === fim && !(await sql(`select 1 as x from vybe_conteudo_responsaveis where conteudo_id=${auto.slice(5)}`)).length);
  const alta = pr.find((x) => /prior/.test(x.coluna_id)); if (alta) await passo('demanda: prioridade', CONT, D.corpoDoLote.prioridade(de, alta.chave));
});

if (quer('cadastro')) await bloco('Cadastro', async () => {
  const C = await R('cadastro'); notas.push(`cadastro exporta: ${Object.keys(C).join(' ')}`);
  await passo('opção nova de formato', 'opcoes', { acao: 'criar', coluna: C.QUADROS.producao.colunaDoFormato, rotulo: 'Podcast' });
  await passo('opção nova de status', 'opcoes', { acao: 'criar', coluna: 'status', board: PROD, rotulo: 'Travado' });
  await passo('grupo novo', 'grupos', { board: PROD, acao: 'criar', titulo: 'Grupo da prova', cor: '#579bfc' });
  const d = await ler('/api/conteudos'), grupos = d.grupos || [], status = (d.status || []).map((s) => s.rotulo);
  for (const quadro of ['producao', 'demandas']) for (const formato of quadro === 'producao' ? ['Card', 'Reels', 'Carrossel', 'Fotografia'] : ['Design']) {
    const g = quadro === 'producao' ? grupos : (await ler('/api/conteudos?board=demandas')).grupos || [], st = quadro === 'producao' ? status : ((await ler('/api/conteudos?board=demandas')).status || []).map((s) => s.rotulo);
    const base = C.estadoInicial({ board: quadro }, hoje, [cli.nome], () => [formato], () => g); if (!base) { notas.push('sem estado inicial no cadastro'); return; }
    const e = { ...base, quadro, formato, prioridade: '', clientes: [cli.nome], itens: [{ ...base.itens[0], titulo: `Prova ${formato}`, brief: 'Briefing', prazo: mais(3), veic: mais(5) }] };
    const destino = C.destino(quadro, formato, true, false); if (!destino) { notas.push('destino com outro nome'); return; }
    const r = await passo(`cadastrar ${quadro} ${formato}`, CONT, C.corpoDeCriar(e, e.itens[0], destino, g, st)); if (r) await passo(`checklist ${formato}`, CONT, { acao: 'comentario', item: r.item_id || `vybe:${r.conteudo_id}`, texto: C.checklist(e, e.itens[0], destino) });
  }
});

if (quer('clientes')) await bloco('Clientes', async () => {
  const C = await R('clientes'), F = await R('fichaCliente'), Fe = await R('feed');
  await passo('criar', 'clientes', C.CORPO.criar('Cliente da prova')); const id = String((await um(`select id from vybe_clientes where nome='Cliente da prova'`)).id);
  await passo('ficha', 'clientes', C.CORPO.ficha(id, { segmento: 'Saúde' }), async () => (await um(`select segmento from vybe_clientes where id=${id}`)).segmento === 'Saúde');
  await passo('cadastro', 'clientes', { acao: 'cadastro', id, campos: { telefone: '74999990000', email: 'a@example.test' } });
  await passo('responsáveis', 'clientes', F.CORPO_FICHA.heads(id, [idDe.Operador]));
  await passo('renomear segmento', 'clientes', C.CORPO.renomearSegmento('Saúde', 'Saúde e bem-estar')); await passo('apagar segmento', 'clientes', C.CORPO.apagarSegmento('Saúde e bem-estar'));
  await passo('regra do feed', 'clientes', Fe.corpoDaRegra(id, { porSemana: 3, dias: [1, 3, 5], semBuraco: true }));
  await passo('acessos', 'acessos', { cliente: id, texto: 'nada', pasta_drive: 'https://drive.google.com/drive/folders/x', link: '' });
  await passo('desativar', 'clientes', C.CORPO.desativar(id)); await passo('reativar', 'clientes', { acao: 'reativar', id });
  await passo('apagar cliente ativo é recusado', 'clientes', F.CORPO_FICHA.apagar(id, 'Cliente da prova'), null, { recusa: 409 }); await passo('desativar de novo', 'clientes', C.CORPO.desativar(id));
  await passo('apagar sem o nome certo é recusado', 'clientes', F.CORPO_FICHA.apagar(id, 'outro'), null, { recusa: 400 });
  await passo('apagar', 'clientes', F.CORPO_FICHA.apagar(id, 'Cliente da prova'));
});

if (quer('reunioes')) await bloco('Reuniões', async () => {
  const U = await R('reunioes');
  await passo('salvar', 'reunioes', U.corpoDaReuniao(cli.id, { id: '', tipo: 'rotina', data: hoje, titulo: 'Reunião da prova', participantes: 'Ana', pauta: 'pauta', ata: 'ata' }));
  const q = await ler(`reunioes&cliente=${cli.id}`); notas.push(`reuniões: ${Object.keys(q).join(' ')} ${JSON.stringify(q.questionario || q.onboarding || '').slice(0, 200)}`);
  await passo('questionário', 'reunioes', U.corpoDoQuestionario(cli.id, { objetivo: 'crescer' }, {})); await passo('link do questionário', 'reunioes', { acao: 'link-onboarding', cliente: cli.id });
});

if (quer('planos')) await bloco('Planejamentos', async () => {
  const L = await R('planejamentos'), vai = (n, c, f, o) => passo(n, `planejamentos&acao=${c.acao}`, c, f, o), m1 = `${mais(35).slice(0, 7)}-01`;
  await vai('criar', L.corpoDeCriar(cli.id, m1, 'Plano da prova')); const p = await ultimo('vybe_planejamentos'), id = p.id, agora = async () => um(`select estado, versao from vybe_planejamentos where id=${id}`);
  const d = await ler(`planejamentos&acao=detalhe&id=${id}`), pl = d.planejamento || d.plano || d; let cont = pl.conteudo || {};
  const E = Object.values(L).find((x) => x && typeof x === 'object' && x.novaPeca); if (E) cont = E.novaPeca(cont, m1.slice(0, 7));
  cont = { ...cont, pecas: (cont.pecas || []).map((x, i) => ({ ...x, tema: `Tema ${i}`, linha: 'Linha', legenda: 'Legenda', formato: 'Card' })) };
  await vai('editar', L.corpoDeSalvar({ id, versao: Number(pl.versao), titulo: 'Plano editado' }, cont)); await vai('comentar', L.corpos.comentar(id, 'comentário'));
  await vai('marca', L.corpoDaMarca({ cliente_id: cli.id, identidade: {} }, { logo: '', logo_drive: '', tom: '', nao_aprova: false }));
  await vai('enviar', L.corpos.enviar(id, false)); await vai('reabrir do cliente', L.corpos.estado(id, 'revisar')); await vai('aprovar', L.corpos.aprovar(id, Number((await agora()).versao))); notas.push(`plano: ${JSON.stringify(await agora())} · ${JSON.stringify(cont).slice(0, 200)}`);
  await vai('voltar a revisar', L.corpos.estado(id, 'revisar')); await vai('documento por link', L.corpoDoLink(cli2.id, m1, DOCS, 'Doc')); await vai('arquivar', L.corpoDeApagar(id));
});

if (quer('aprovacao')) await bloco('Aprovação do cliente', async () => {
  const r = await passo('gerar link', 'conteudo_modulo&acao=gerar_link', { acao: 'gerar_link', cliente_id: cli.id, dias: 15 }); notas.push(`link: ${JSON.stringify(r)}`);
  await passo('desligar link', 'conteudo_modulo&acao=revogar_link', { acao: 'revogar_link', id: (await ultimo('vybe_aprovacao_links')).id });
});

if (quer('carteira')) await bloco('Carteira', async () => {
  const H = await R('churn'), K = await R('contratos'), O = await R('onboarding');
  await passo('nota do mês', 'carteira', { acao: 'saude_registrar' }, async () => (await um('select count(*)::int as n from vybe_carteira_saude_mensal')).n > 0); await passo('meta da nota', 'metas', { carteira_nota: 80 });
  await passo('contrato', 'carteira', K.corpo({ cliente_id: cli.id, valor_mensal: '2500,50', inicio: hoje, renovacao: mais(300), status: 'ativo', observacao: 'x' }), async () => Number((await um(`select valor_mensal from vybe_cliente_contratos where cliente_id=${cli.id}`)).valor_mensal) === 2500.5);
  const q = await ler('carteira'); notas.push(`carteira: ${JSON.stringify(q, (k, v) => (Array.isArray(v) ? v.slice(0, 1) : v)).slice(0, 900)}`);
  for (const [t, m] of [['cancelamento', 'preco'], ['pausa', 'outro']]) await passo('saída', 'carteira', H.corpo({ cliente_id: cli3.id, saiu_em: hoje, tipo: t, motivo: m, receita_mensal: '1000', detalhe: 'conta' }));
  await passo('onboarding: iniciar', 'carteira', O.CORPO.iniciar(cli.id, true)); const et = q.onboarding?.etapas || q.etapas || q.config?.etapas || [];
  if (et[0]) { await passo('onboarding: marcar', 'carteira', O.CORPO.marcar(cli.id, et[0].id, et[0].itens[0].id, true)); await passo('onboarding: responsável', 'carteira', O.CORPO.responsavel(cli.id, et[0].id, idDe.Operador)); await passo('onboarding: etapas', 'carteira', { acao: 'etapas_salvar', etapas: et }); }
  await passo('onboarding: encerrar', 'carteira', O.CORPO.encerrar(cli.id)); await passo('onboarding: reabrir', 'carteira', O.CORPO.reabrir(cli.id));
});

if (quer('comercial')) await bloco('Comercial', async () => {
  const F = await R('funil'), M = await R('funilMetas'), O = await R('orcamentos'), P = await R('pacotes'), G = await R('fornecedores'), K = await R('creators'), CR = 'crm', CO = 'comercial', PA = 'comercial&aba=pacotes', OR = 'comercial&aba=orcamentos', op = () => ultimo('vybe_crm_oportunidades');
  await passo('contato novo', CR, F.CORPO.criar({ nome: 'Empresa da prova', cnpj: '', setor_empresa: 'Saúde' })); await passo('liguei', CR, F.CORPO.liguei(await op()));
  await passo('valor', CR, F.CORPO.valor(await op(), { valor_mensal: '1500', valor_avulso: '', pacote_id: '' }), async () => Number((await op()).valor_mensal) === 1500);
  const crm = await ler(CR); notas.push(`crm: ${Object.keys(crm).join(' ')} ${JSON.stringify(crm.etapas).slice(0, 300)}`); const et = (crm.etapas || []).map((e) => e.id || e.chave || e);
  await passo('mover', CR, F.CORPO.mover(await op(), et[1] || 'contato')); await passo('perder', CR, F.CORPO.perder(await op(), 'preco', 'caro'));
  let d = await ler(PA); await passo('pacote', CO, P.corpo(d, { ...P.formInicial(d), nome: 'Pacote da prova', preco: '3000', entregas: '8 cards\n4 reels', horas: '20', custo_hora: '50', captacoes: '1', custo_captacao: '200' }));
  await passo('capacidade', CO, P.corpoDaCapacidade(d, P.capacidadeInicial(d))); d = await ler(PA); const pac = d.pacotes?.[0];
  if (pac) await passo('pacote: editar', CO, P.corpo(d, { ...P.formInicial(d, pac), preco: '3200' }, pac)); else notas.push(`comercial: ${Object.keys(d).join(' ')}`);
  d = await ler(OR); const f = O.formInicial(d, hoje, pac ? { pacote: String(pac.id) } : undefined).form; await passo('orçamento', CO, O.corpo(d, { ...f, cliente_nome: 'Cliente novo' }));
  d = await ler(OR); const o = d.orcamentos?.[0]; if (o) await passo('orçamento: enviado', CO, O.corpoDoStatus(o, 'enviado')); else notas.push('orçamento não apareceu na leitura');
  notas.push(`metas exporta: ${Object.keys(M).join(' ')}`);
  const dm = await ler(`comercial&aba=funil&mes=${mes}&periodo=mensal`); await passo('metas do mês', CO, M.corpoDasMetas(mes, 'mes', { ...M.metasIniciais(dm) }));
  await passo('metas por pessoa', CO, M.corpoDasPessoas(mes, 'mes', M.pessoasIniciais(dm)));
  await passo('etapas do funil', CO, M.corpoDasEtapas([...M.etapasDoMeio(dm), { nome: 'Etapa da prova' }]));
  await passo('formulário: gerar', CO, { acao: 'formulario_gerar' }); await passo('formulário: desligar', CO, { acao: 'formulario_desligar' });
  const fi = (G.fichaInicial || G.inicial || (() => ({})))(); await passo('fornecedor', CO, G.corpoDaFicha({ telefone: '', email: '', site: '', observacoes: '', ...fi, nome: 'Gráfica da prova', categoria: 'grafica', bv_percentual: '10', contato: 'Ana', cidade: 'Irecê', uf: 'ba' }));
  await passo('creator', CO, K.corpoDaFicha({ nome: 'Creator', arroba: '@prova', seguidores: '1000', engajamento: '3,5', nicho: 'moda', cidade: 'Irecê', contato: 'x', observacoes: '' })); const k = await ultimo('vybe_comercial_creators').catch(() => null);
  if (k) { await passo('creator: campanha', CO, K.corpoDaCampanha(k.id, { ...K.campanhaInicial(hoje), cliente_nome: cli.nome })); const c = await ultimo('vybe_creator_campanhas').catch(() => null); if (c) await passo('campanha: encerrar', CO, K.corpoDeEncerrar(c.id)); await passo('creator: arquivar', CO, K.corpoDeArquivar(k.id)); } else notas.push('tabela de creators com outro nome');
});

if (quer('impressoes')) await bloco('Impressões', async () => {
  const I = await R('impressoes'), G = await R('fornecedores'), A = 'impressoes';
  await passo('fornecedor', 'comercial', G.corpoDaFicha({ telefone: '', email: '', site: '', observacoes: '', nome: 'Gráfica dois', categoria: 'grafica', bv_percentual: '', contato: '', cidade: '', uf: '' }));
  await passo('criar com arte', A, I.corpoDoForm({ ...I.formDe(), titulo: 'Banner da prova', cliente_id: cli.id, material: 'lona', quantidade: '2', previsao: mais(9), valor: '150,00', criar_arte: true }, true)); const i = await ultimo('vybe_impressoes'), g = await ultimo('vybe_comercial_fornecedores').catch(() => null);
  if (i) { await passo('etapa', A, I.CORPO.etapa(i.id, 'orcamento')); if (g) { await passo('cotação', A, I.CORPO.cotacao(i.id, { fornecedor_id: g.id, valor: '120', prazo_dias: '3', observacao: '' })); const c = await ultimo('vybe_impressao_cotacoes').catch(() => null); if (c) await passo('escolher cotação', A, I.CORPO.escolher(c.id)); } else notas.push('fornecedores com outro nome'); await passo('cancelar', A, I.CORPO.cancelar(i.id, 'prova')); }
  await passo('regra', A, I.CORPO.regra({ nome: 'Lona', palavras: 'lona, banner', responsavel: idDe.Bia, prazo_dias: '3', fornecedor_id: g ? g.id : '', ordem: '1' }));
});

if (quer('financas')) await bloco('Finanças', async () => {
  const A = 'financeiro', F = await R('finMovimento'), MM = await R('finMovimentoMais'), C = await R('finClientes'), AS = await R('finAssinaturas'), AN = await R('finAnalise'), PJ = await R('finProjecao'), FE = await R('finFechamento'), PE = await R('finPessoas');
  let d = await ler(A); await passo('lançar à mão', A, F.corpoDaMao(d, { ...F.maoInicial(hoje), valor: '1.234,56', texto: 'Conta da prova' })); d = await ler(A); notas.push(`finanças: ${Object.entries(d).map(([k, v]) => `${k}${Array.isArray(v) ? `[${v.length}]` : ''}`).join(' ')}`);
  const t = (d.transacoes || d.lancamentos || d.movimento || [])[0];
  if (t) { await passo('conferir', A, F.corpoDeConferir(t)); await passo('situação', A, F.corpoDaSituacao(t, 'pago')); await passo('apagar', A, { acao: 'apagar', id: t.id }); await passo('restaurar', A, { acao: 'restaurar', id: t.id }); }
  await passo('item do cartão', A, MM.corpoDoItem(d, { ...MM.itemInicial(mes), descricao: 'Uber', valor: '35,90', data: hoje })); await passo('vencimento do cartão', A, MM.corpoDoVencimento('Cartão', '10')); await passo('conta fixa', A, MM.corpoDoFixo({ ...MM.fixoInicial(), nome: 'Internet', valor: '199,90', dia: '5' }));
  await passo('assinatura', A, AS.corpo({ ...AS.NOVA, nome: 'Adobe', valor: '300', dia: '12' })); d = await ler(A); const fx = (d.fixos || [])[0]; if (fx) await passo('assinatura: tirar', A, AS.corpoDeApagar(String(fx.id)));
  await passo('contrato', A, C.corpoDoContrato(cli.id, { ...C.contratoInicial(d, cli.id), valor_mensal: '4.000,00', dia_vencimento: '10', inicio: hoje, sem_fim: true }));
  await passo('orçado', A, AN.corpoDoOrcamento(mes, { ...AN.orcadoInicial(d, mes), Pessoas: '10.000,00' })); await passo('copiar orçado', A, AN.corpoDaCopia(mes, mais(35).slice(0, 7), '5')); await passo('cobrar atrasado', A, AN.corpoDeCobrar({ cliente_id: cli.id, cliente_nome: cli.nome, atraso_dias: 12 }));
  await passo('metas', A, PJ.corpoDasMetas({ mrr: '50000', margem_pct: '30', caixa_minimo: '20000' })); await passo('cenário', A, { acao: 'cenario_salvar', cenario: { nome: 'E se', clientes: 1 } });
  await passo('combinado', A, PE.corpoDoCombinado(idDe.Rui, { valor: '3.000', desde: mes })); await passo('desconto', A, PE.corpoDoDesconto(idDe.Rui, { mes, valor: '100' })); await passo('ajuste', A, PE.corpoDoAjuste(idDe.Rui, { mes, tipo: 'abater', valor: '50', nota: 'x' }));
  await passo('apelidos', A, PE.corpoDosApelidos(idDe.Rui, 'Ruizinho')); await passo('de fora', A, PE.corpoDeFora(idDe.Rui, true)); await passo('volta', A, PE.corpoDeFora(idDe.Rui, false));
  const csv = (await import('node:fs')).readFileSync('tests/financeiro-tabelas.test.mjs', 'utf8'); const bruto = /const CSV = (\[[\s\S]*?\]\.join\([^)]*\)|`[\s\S]*?`|'[^\n]*')/.exec(csv)?.[1];
  if (bruto) { const CSV = new Function(`return ${bruto}`)();
    await passo('extrato: prévia', A, { acao: 'previa', csv: CSV }); await passo('extrato: importar', A, { acao: 'importar', csv: CSV }); await passo('extrato: importar de novo não duplica', A, { acao: 'importar', csv: CSV }, (r) => r.importado?.novas === 0);
    d = await ler(A); const x = d.transacoes.find((y) => y.banco.valor < 0 && y.banco.data.startsWith('2026-1')), f = { categoria: 'ferramentas', cliente_id: '', quem: 'Fulano', competencia: x.banco.data.slice(0, 7), descricao: 'prova', pessoa_id: '', fixo_id: '', status: 'pago', forma: 'pix', conta_pessoal: false };
    await passo('lançamento: editar', A, F.corpoDeEditar(d, x, f, [])); await passo('lançamento: regra', A, F.corpoDaRegra(d, { contem: 'PROVA', sinal: 'saida', revisar: false }, f)); await passo('lançamento: vira fixo', A, { acao: 'fixo_de_lancamento', id: x.id });
    const rs = (await ler(A)).regras[0]; if (rs) await passo('regra: tirar', A, { acao: 'regra_remover', id: rs.id });
    const l = MM.corpoDoLote(d, [x.id], { [x.id]: 'outra_saida' }, false); if (l.corpo) await passo('conferir em lote', A, l.corpo); else notas.push(`lote: ${l.recusa}`);
  } else notas.push('sem extrato de exemplo');
  d = await ler(A); const ic = d.cartao?.itens?.[0] || (Array.isArray(d.cartao) ? d.cartao[0] : null); if (ic) await passo('cartão: tirar', A, { acao: 'cartao_remover', id: ic.id }); const ce = d.projecao?.cenarios?.find?.((c) => c.id); if (ce) await passo('cenário: tirar', A, PJ.corpoDeApagar(ce.id));
  await passo('juntar pessoas', A, PE.corpoDeJuntar(idDe.Jota, idDe.Rui)); await passo('separar pessoas', A, PE.corpoDeSeparar(idDe.Jota)); await passo('combinado: tirar', A, PE.corpoDeTirarCombinado(idDe.Rui));
  const antes = `${mes.slice(0, 4)}-${mes.slice(5) === '01' ? '01' : String(+mes.slice(5) - 1).padStart(2, '0')}`; await passo('fechar mês aberto é recusado', A, FE.corpoDeFechar(mes, ''), null, { recusa: 400 });
  await passo('fechar o mês passado', A, FE.corpoDeFechar(antes, '')); 
  await passo('lançar à mão em mês fechado é recusado', A, F.corpoDaMao(d, { ...F.maoInicial(`${antes}-10`), valor: '10', texto: 'x' }), null, { recusa: 409 }); await passo('reabrir', A, FE.corpoDeReabrir(antes, 'prova da reabertura'));
});

if (quer('pessoas')) await bloco('Pessoas', async () => {
  const A = 'setor_pessoas', V = await R('recrutamento'), Y = await R('academy'), D = await R('rhDocumentos'), P = await R('rhPedidos'), K = await R('rhClima'), J = await R('projetos');
  const tabela = async (re) => (await sql(`select table_name as t from information_schema.tables where table_schema='public'`)).map((x) => x.t).find((x) => re.test(x));
  await passo('vaga', A, V.corpoDaVaga({ ...V.vagaNova(), titulo: 'Vaga da prova', cargo: 'Designer' })); await passo('etapas', A, V.corpoDasEtapas(['Triagem', 'Entrevista', 'Contratado'])); const vg = await ultimo(await tabela(/vaga/));
  await passo('candidato', A, V.corpoDoCandidato({ id: '', nome: 'Pessoa da prova', contato: 'x', vaga_id: vg.id, etapa: 'Triagem', observacao: '' })); const cd = await ultimo(await tabela(/candidato/)); if (cd) await passo('mover candidato', A, V.corpoDeMover(cd.id, 'Entrevista'));
  await passo('trilha', A, Y.corpo({ id: '', nome: 'Trilha', descricao: '', aulas: [{ ...Y.AULA_NOVA, titulo: 'Aula', link: 'https://example.test/a' }] })); const au = await ultimo('vybe_academy_aulas'), tr = await ultimo('vybe_academy_trilhas');
  await passo('atribuir trilha', A, Y.corpoDeAtribuir(tr.id, idDe.Operador, mais(10))); await passo('aula feita', A, Y.corpoDaAula(au.id, true)); await passo('tirar trilha', A, Y.corpoDeTirar(tr.id, idDe.Operador));
  await passo('documento', A, D.corpo({ id: '', pessoa_id: idDe.Rui, tipo: 'contrato', titulo: 'Contrato', status: 'ativo', inicio: hoje, renovacao: mais(300), link: '', observacao: '' }));
  await passo('pedido de férias', A, P.corpoDoPedido({ tipo: 'ferias', titulo: 'Férias', descricao: 'x', inicio: mais(40), fim: mais(50), desejada: '' })); const pd = await ultimo(await tabela(/pedido/)); if (pd) await passo('pedido: responder', A, P.corpoDoStatus(pd.id, 'resolvido', 'ok'));
  await passo('pesquisa: abrir', A, K.corpoDeAbrir({ titulo: 'Clima', abre: hoje, fecha: mais(7) })); const pq = await ultimo(await tabela(/pesquisa/)), dim = (await ler(`${A}&aba=rh`)).pesquisa?.dimensoes || [];
  await passo('pesquisa: responder', A, K.corpoDaResposta(pq.id, { enps: '9', comentario: 'bom', notas: Object.fromEntries(dim.map((x) => [x.id, '4'])) })); await passo('pesquisa: responder de novo é recusado', A, K.corpoDaResposta(pq.id, { enps: '9', comentario: '', notas: Object.fromEntries(dim.map((x) => [x.id, '4'])) }), null, { recusa: 409 }); await passo('pesquisa: encerrar', A, { acao: 'pesquisa_encerrar', id: pq.id });
  await passo('prazos do RH', A, P.corpoDosPrazos(Object.fromEntries(((await ler(`${A}&aba=rh`)).tipos || []).map((x) => [x.id, '10'])))); await passo('produtividade: capacidade', A, { acao: 'capacidade', semana: 14 });
  await passo('datas da pessoa', A, K.corpoDasDatas({ pessoa: idDe.Rui, dia: '10', mes: '5', ano: '1995', entrada: '2024-01-10', saida: '' }));
  const pf = { ...J.formNovo(hoje), nome: 'Evento da prova' }; pf.etapas[0].nome = 'Etapa 1'; await passo('projeto', A, J.corpoDeSalvar(pf)); const et = await ultimo(await tabela(/projeto_etapa/)); if (et) await passo('etapa feita', A, J.corpoDaEtapa(et.id, true));
});

if (quer('agenda')) await bloco('Agenda e roteiros', async () => {
  const K = await R('captacoes'), T = await R('roteiros'); const ag = { verParadas: true, ...(await ler('captacoes')), pecas: (await ler('captacoes&acao=pecas')).pecas || [] }, pid = String(K.pendentesDo(ag, hoje, cli.id)[0]?.id || ''); if (!pid) throw new Error('nenhuma peça esperando captação');
  await passo('marcar captação', 'captacoes', K.corpoDeMontar({ cliente_id: cli.id, pecas: [pid], dia: mais(2), inicio: '09:00', fim: '11:00', local: 'Loja', observacao: '' })); const kp = await ultimo('vybe_captacoes');
  if (kp) { await passo('roteiro da captação', 'captacoes', K.CORPO.roteiro(kp, DOCS)); await passo('gravado', 'captacoes', K.CORPO.gravado(kp, { id: pid }, false)); await passo('soltar', 'captacoes', K.CORPO.soltar(kp)); }
  const ct = Object.values(T).find((x) => x && typeof x === 'object' && x.incluir); await passo('incluir roteiro', 'roteiros', ct.incluir(DOCS.replace('1aUz', '1bUz'), 'Roteiro', cli.id)); const ro = await ultimo('vybe_roteiros');
  if (ro) { await passo('ligar roteiro', 'roteiros', ct.ligar(ro.id, pid, false)); await passo('editar roteiro', 'roteiros', ct.editar(ro.id, 'Roteiro novo', cli.id)); await passo('tirar roteiro', 'roteiros', ct.tirar(ro.id)); }
});

if (quer('gestao')) await bloco('Gestão e conta', async () => {
  const A = await R('automacoes'), C = await R('conta'), O = await R('contaOperacao'), I = await R('iaCustos'), M = await R('midiaFicha'), Pa = await R('painel');
  const au = await ler('automacoes'), todas = au.regras || au.automacoes || []; notas.push(`automações: ${Object.keys(au).join(' ')} ${JSON.stringify(todas[0])}`);
  await passo('regra nova', 'automacoes', A.corpoDeSalvar({ ...A.rascunhoNovo(), nome: 'Regra da prova', gatilho: { tipo: 'status', para: 'ajustes' }, acoes: todas[0]?.acoes || [] })); const b = await ler('automacoes'), r = (b.regras || b.automacoes || []).find((x) => x.nome === 'Regra da prova');
  if (r) { await passo('desligar regra', 'automacoes', A.corpoDeAlternar(r)); await passo('excluir regra', `automacoes&id=${r.id}`, undefined, null, { metodo: 'DELETE' }); }
  await passo('colaborador novo', 'pessoas', C.corpoDoNovo({ nome: 'Pessoa Nova', email: 'nova@example.test', papel: 'Copy' })); const np = await um(`select id::text, nome, email from vybe_pessoas where email='nova@example.test'`);
  if (np) { await passo('senha de outra pessoa', 'pessoas', C.corpoDaSenhaDeOutro(np, { senha: randomUUID() })); await passo('subsolo', 'pessoas', C.corpoDoSubsolo(np, 'prova')); await passo('volta do subsolo', 'pessoas', C.corpoDeReativar(np)); }
  await passo('opção nova', 'opcoes', O.corpoDeCriar('lista_suspensa0__1', 'Stories Pack')); await passo('opção: esconder', 'opcoes', O.corpoDeAlternar('lista_suspensa0__1', 'card')); await passo('segmento ou cliente: renomear', 'clientes', O.corpoDeRenomear(cli2.id, `${cli2.nome} Novo`));
  await passo('teto de IA', '/api/ia-custos', I.corpoDoForm({ teto: '200', dolar: '5,40', gemini: 'free' }, 30)); await passo('mídia: canal', 'midia', M.corpoDoCanal(cli.id, 'google_ads', '123-456-7890'));
  await passo('hora de publicar', 'peca_complemento', Pa.corpoDaHora('vybe:1', '18:30')); await passo('diário', 'diario', {}); await passo('avisos lidos', 'notificacoes', undefined);
});

if (quer('sala')) await bloco('Loja, sala e equipe', async () => {
  const E = await R('equipeOnline'), S = await R('minhaSala');
  await passo('recado', 'escritorio&acao=recado', E.corpoDoRecado(idDe.Rui, 'oi', randomUUID())); await passo('cor da sala', 'minha_sala', S.corpoDaCor(null, '#ff642e')); await passo('foco', 'minha_sala', S.corpoDoFoco()); await passo('parar o foco', 'minha_sala', { acao: 'foco_parar' });
  await passo('convite sem a chave do servidor é recusado', 'escritorio&acao=convite', {}, null, { recusa: 503 }); await passo('mensagem da sala', 'escritorio&acao=mensagem', E.corpoDaMensagem('convivencia', 'bom dia', randomUUID())); await passo('recados lidos', 'escritorio&acao=recados-lidos', { acao: 'recados-lidos', com: idDe.Rui });
  const Lo = await R('loja'), ec = (await ler('escritorio&acao=economia')).economia, it = (ec.loja?.itens || []).filter((x) => x.preco > 0 && x.preco <= ec.saldo && !x.marco && x.restante !== 0).sort((a, b) => a.preco - b.preco)[0]; notas.push(`loja: saldo ${ec.saldo}, ${ec.loja?.itens?.length} móveis à venda, item ${JSON.stringify(it)}`);
  if (it) { const c = randomUUID(); const r = await passo('loja: comprar', 'escritorio&acao=comprar', Lo.corpoDeComprar(it, c), (x) => x.economia.saldo === ec.saldo - it.preco); await passo('loja: repetir o pedido não cobra de novo', 'escritorio&acao=comprar', Lo.corpoDeComprar(it, c), (x) => x.economia.saldo === ec.saldo - it.preco);
    const v = r?.economia?.vendiveis?.[it.classe]; notas.push(`vende por ${JSON.stringify(v)}`); if (v) await passo('loja: vender', 'escritorio&acao=vender', Lo.corpoDeVender(it.classe, v[0][1], randomUUID())); }
  await passo('cancelar convite', 'escritorio&acao=convite-cancelar', {});
});

// QUEM NÃO É DONO: o dinheiro e a administração têm que recusar; o trabalho do dia tem que passar.
if (quer('travas')) await bloco('Travas de quem não é dono', async () => {
  await entrar('equipe@example.test'); const nao = { recusa: 403 };
  await passo('finanças: ler', 'financeiro', undefined, null, { ...nao, metodo: 'GET' }); await passo('finanças: lançar', 'financeiro', { acao: 'lancar_mao', lancamento: {} }, null, nao);
  await passo('contrato', 'carteira', { acao: 'contrato_salvar', cliente_id: cli.id }, null, nao); await passo('nota do mês', 'carteira', { acao: 'saude_registrar' }, null, nao);
  await passo('cliente: apagar', 'clientes', { acao: 'apagar', id: cli.id, confirmacao: cli.nome }, null, nao); await passo('equipe: subsolo', 'pessoas', { acao: 'desativar', id: idDe.Bia, motivo: 'x' }, null, nao);
  await passo('automação', 'automacoes', { nome: 'x', ativa: true, ordem: 1, gatilho: { tipo: 'status', para: 'ajustes' }, acoes: [] }, null, nao); await passo('senha de outro', 'pessoas', { acao: 'senha', email: 'operador@example.test', senha: randomUUID() }, null, nao);
  await passo('comentar a peça pode', CONT, { acao: 'comentario', item: 'vybe:1', texto: 'da equipe' });
  { const [u] = await sql(`select max(id) as id from vybe_conteudo_updates where conteudo_id=1`), c = (update) => ({ acao: 'comentario_editar', item: 'vybe:1', update, texto: 'corrigido' });
    await passo('corrigir o próprio comentário pode', CONT, c(String(u.id))); for (const x of [undefined, 'undefined', 'NaN']) await passo(`corrigir comentário sem número (${x}) é recusado`, CONT, c(x), null, { recusa: 400 });
    await passo('apagar comentário sem número é recusado', CONT, { acao: 'comentario_apagar', item: 'vybe:1' }, null, { recusa: 400 }); }
  await passo('mudar o status pode', CONT, { acao: 'status', item: 'vybe:1', para: 'em_andamento' });
});

log(`\n${bons} certas, ${ruins.length} com problema`);
if (ruins.length) log('\nPROBLEMAS\n- ' + ruins.join('\n- '));
if (so || detalhe) log('\nNOTAS\n- ' + notas.join('\n- '));
process.exit(ruins.length ? 1 : 0);
