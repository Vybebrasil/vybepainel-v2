// Servidor de TESTE das gravações: as rotas de verdade (api/*.js, server/*) com um Postgres descartável na memória.
//   node scripts/servidor-de-teste.mjs            (PORT, padrão 4600; V3: npm run v3 com V3_API apontando para cá)
// Trava dupla, para nunca encostar na produção: as variáveis de ambiente são apagadas (não há DATABASE_URL, chave do
// Drive, token do WhatsApp nem nada) e toda saída de rede é recusada. O banco nasce com os dados fictícios de
// scripts/fixtures.mjs e some quando o processo acaba.
import { createHash, generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http';
import { registerHooks } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PROJETO = resolve(fileURLToPath(new URL('..', import.meta.url)));
process.chdir(PROJETO); // parte do servidor lê arquivo pela pasta atual (na Vercel é a raiz do projeto)
const porta = Number(process.env.PORT || 4600);
const FICAM = new Set(['PATH', 'SYSTEMROOT', 'WINDIR', 'TEMP', 'TMP', 'COMSPEC', 'PATHEXT']);
for (const k of Object.keys(process.env)) if (!FICAM.has(k.toUpperCase())) delete process.env[k];
Object.assign(process.env, { TZ: 'UTC', DATABASE_URL: 'banco-de-teste-em-memoria', SESSAO_SECRET: 'so-no-servidor-de-teste-local',
  DEMO_VOLUME: '1', DEMO_DONO: '1', ESCRITORIO_SESSION_SECRET: 'so-no-servidor-de-teste-local-do-escritorio' });
// --presenca: o crachá do escritório aponta para um servidor de presença de mentira (quem testa liga o seu).
if (process.argv.includes('--presenca')) process.env.ESCRITORIO_WORKER_URL = 'https://presenca.test';
const recusadas = [];
// Um Google Drive de mentira, na memória, para provar o envio de arquivos de ponta a ponta. A chave é gerada na hora.
Object.assign(process.env, { DRIVE_PASTA_RAIZ: 'raiz-de-teste', GOOGLE_SERVICE_ACCOUNT: JSON.stringify({ client_email: 'teste@example.test',
  private_key: generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } }).privateKey }) });
const driveFalso = new Map(); let seqDrive = 0; // id → { nome, pasta, pai, bytes, total, publico, lixeira }
const jsonDe = (d, status = 200, headers = {}) => new Response(status === 308 ? null : JSON.stringify(d), { status: status === 308 ? 200 : status, headers });
async function googleDrive(url, o) {
  const metodo = o.method || 'GET', novo = (x) => { const id = `drive${++seqDrive}`; driveFalso.set(id, { bytes: Buffer.alloc(0), ...x }); return id; };
  if (url.hostname === 'oauth2.googleapis.com') return jsonDe({ access_token: 'teste', expires_in: 3600 });
  if (url.pathname === '/upload/drive/v3/files') {
    const tipo = url.searchParams.get('uploadType'), sessao = url.searchParams.get('upload_id');
    if (tipo === 'multipart') {
      const corpo = Buffer.from(o.body), texto = corpo.toString('latin1'), marca = /boundary=(.+)$/.exec(o.headers['Content-Type'])[1];
      const meta = JSON.parse(Buffer.from(texto.slice(texto.indexOf('\r\n\r\n') + 4, texto.indexOf(`\r\n--${marca}`, 5)), 'latin1').toString());
      const ini = texto.indexOf('\r\n\r\n', texto.indexOf(`--${marca}`, 5)) + 4, id = novo({ nome: meta.name, pai: meta.parents[0], bytes: corpo.subarray(ini, texto.lastIndexOf(`\r\n--${marca}--`)) });
      return jsonDe({ id, webViewLink: `https://drive.google.com/file/d/${id}/view` });
    }
    if (!sessao) { const meta = JSON.parse(o.body), id = novo({ nome: meta.name, pai: meta.parents[0], aberto: true });
      return jsonDe({}, 200, { location: `https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=${id}` }); }
    const f = driveFalso.get(sessao), faixa = /^bytes (?:(\d+)-(\d+)|\*)\/(\d+)$/.exec(o.headers['Content-Range']);
    if (!f) return jsonDe({}, 404);
    if (faixa[1] !== undefined) { if (Number(faixa[1]) !== f.bytes.length) return jsonDe({}, 400); f.bytes = Buffer.concat([f.bytes, Buffer.from(o.body)]); }
    if (f.bytes.length === Number(faixa[3])) { f.aberto = false; return jsonDe({ id: sessao }); }
    // O Response do Node não aceita 308: um objeto com o que o servidor lê.
    return { status: 308, ok: false, headers: new Headers(f.bytes.length ? { range: `bytes=0-${f.bytes.length - 1}` } : {}), json: async () => ({}) };
  }
  const m = /^\/drive\/v3\/files(?:\/([^/]+))?(\/permissions)?$/.exec(url.pathname), f = m?.[1] && driveFalso.get(m[1]);
  if (!m) return null;
  if (m[2] && f) { f.publico = true; return jsonDe({ id: 'p' }); }
  if (metodo === 'PATCH' && f) { f.lixeira = JSON.parse(o.body).trashed; return jsonDe({ id: m[1] }); }
  if (metodo === 'POST' && !m[1]) { const c = JSON.parse(o.body); return jsonDe({ id: novo({ nome: c.name, pai: c.parents?.[0], pasta: true }) }); }
  if (metodo === 'GET' && !m[1]) { const pai = /'([^']+)' in parents/.exec(url.searchParams.get('q') || '')?.[1];
    return jsonDe({ files: [...driveFalso].filter(([, x]) => x.pai === pai && !x.lixeira).map(([id, x]) => ({ id, name: x.nome })) }); }
  return null;
}
globalThis.fetch = async (alvo, opcoes = {}) => {
  const url = String(alvo?.url || alvo), u = new URL(url);
  if (/^(www|oauth2)\.googleapis\.com$/.test(u.hostname)) { const r = await googleDrive(u, opcoes); if (r) return r; }
  recusadas.push(url.split('?')[0]);
  throw new Error('Servidor de teste: saída de rede recusada (' + url.split('?')[0] + ').');
};

const BANCO = pathToFileURL(resolve(PROJETO, 'scripts/banco-de-teste.mjs')).href;
registerHooks({ resolve(nome, contexto, seguir) {
  if (nome === '@neondatabase/serverless') return { url: BANCO, shortCircuit: true };
  if (nome === 'postgres' || nome === 'nodemailer') return { url: 'data:text/javascript,export default new Proxy(function(){},{get(){throw new Error("Servidor de teste: sem rede.")},apply(){throw new Error("Servidor de teste: sem rede.")}})', shortCircuit: true };
  return seguir(nome, contexto);
} });

const { banco, neon } = await import('./banco-de-teste.mjs');
const sql = neon();
const dominio = await import('../vybe_dominio_store.js');
const { garantirSchemaSessao, definirSenha } = await import('../vybe_sessao.js');
const { criarSchemaAutomacoes, semear } = await import('../vybe_automacoes.js');
const { garantirMigracoesIrecity } = await import('../server/migracoes-irecity.js');
const { demoApi } = await import('./fixtures.mjs');

async function montarEsquema() {
  // criarSchema altera vybe_conteudo_arquivos antes de criá-la (na produção ela já existia): nasce aqui primeiro.
  await banco.exec(`CREATE TABLE vybe_conteudo_arquivos (id BIGSERIAL PRIMARY KEY, conteudo_id BIGINT NOT NULL, monday_asset_id TEXT UNIQUE,
    nome TEXT, extensao TEXT, tamanho_bytes BIGINT, url_monday TEXT, url_publica TEXT, criado_em TIMESTAMPTZ)`);
  await dominio.criarSchema();
  await garantirSchemaSessao();
  await criarSchemaAutomacoes();
  await (await import('../jarvis_usage.js')).getUsageSettings(); // cria as tabelas do uso de IA
  await cadastrarEquipe(); // algumas migrações registram quem as criou
  // As do mesmo dia dependem umas das outras fora da ordem alfabética: repete as que falharam enquanto houver avanço.
  let fila = readdirSync(resolve(PROJETO, 'migrations')).filter((f) => f.endsWith('.sql')).sort(), falhas = [];
  for (;;) {
    falhas = [];
    for (const nome of fila) {
      try { await banco.exec(readFileSync(resolve(PROJETO, 'migrations', nome), 'utf8')); }
      catch (e) { try { await banco.exec('ROLLBACK'); } catch { /* sem transação aberta */ } falhas.push({ nome, erro: e.message }); }
    }
    if (!falhas.length || falhas.length === fila.length) break;
    fila = falhas.map((x) => x.nome);
  }
  await garantirMigracoesIrecity(sql);
  await sql`ALTER TABLE vybe_clientes ADD COLUMN IF NOT EXISTS nao_e_cliente BOOLEAN NOT NULL DEFAULT FALSE`; // api/painel.js cria ao abrir Clientes
  await dominio.migrarEsquemaDeLeitura(sql); // o mesmo passo do npm run db:migrate
  return falhas.map((x) => `${x.nome}: ${x.erro}`);
}

// A demonstração responde como o painel: a lista dela vira linha de banco.
async function daDemo(caminho) {
  let corpo; const res = { setHeader() {}, writeHead() {}, end(t) { corpo = t; } };
  await demoApi({ method: 'GET', headers: { cookie: 'vybe_demo=1' } }, res, new URL(caminho, 'http://localhost'), Buffer.alloc(0));
  return JSON.parse(corpo);
}
const EQUIPE = [
  { monday: '68035537', nome: 'Operador de teste', email: 'operador@example.test', admin: true, entra: true },  // dono (server/donos.js)
  { monday: '71130408', nome: 'Bia Design', email: 'coordenacao@example.test', papel: 'Designer', disciplina: 'design', entra: true }, // coordenação
  { monday: '68036697', nome: 'Rui Motion', email: 'equipe@example.test', papel: 'Edição & Motion', disciplina: 'audiovisual', entra: true }, // equipe
  { monday: '68997024', nome: 'Dara Direção', papel: 'Direção de Arte', disciplina: 'design' },
  { monday: '100482777', nome: 'Jota Júnior', papel: 'Designer Jr.', disciplina: 'design' },
  { monday: '80146924', nome: 'Tina Publicações' },
];
async function cadastrarEquipe() {
  for (const p of EQUIPE) await sql`INSERT INTO vybe_pessoas (nome, email, papel, disciplina, monday_user_id, admin)
    VALUES (${p.nome}, ${p.email || null}, ${p.papel || null}, ${p.disciplina || null}, ${p.monday}, ${Boolean(p.admin)}) ON CONFLICT DO NOTHING`;
  for (const p of EQUIPE) if (p.entra) await definirSenha(p.email, 'demo-local');
}
async function semearDados() {
  const idPessoa = new Map((await sql`SELECT id, monday_user_id FROM vybe_pessoas`).map((p) => [String(p.monday_user_id), p.id]));
  const chave = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const clientes = new Map(), opcoes = new Set();
  const cliente = async (nome) => {
    if (!clientes.has(nome)) {
      const [c] = await sql`INSERT INTO vybe_clientes (nome, segmento, responsavel, status) VALUES (${nome}, 'Academia', ${clientes.size % 2 ? 'Ewerton' : 'Vinícius'}, 'Ativo')
        ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id`;
      clientes.set(nome, c.id);
      await sql`INSERT INTO vybe_cliente_pessoas (cliente_id, pessoa_id) VALUES (${c.id}, ${idPessoa.get('68035537')}) ON CONFLICT DO NOTHING`;
    }
    return clientes.get(nome);
  };
  for (const quadro of ['', 'demandas']) {
    const d = await daDemo('/api/conteudos' + (quadro ? '?board=demandas' : '')), board = quadro ? dominio.BOARD_DEMANDAS : dominio.BOARD_PRODUCAO;
    // As automações falam de status que a demonstração não mostra: o quadro precisa ter todos.
    const status = [...d.status, ...(quadro ? [] : [['para_agendar', 'Para agendar'], ['publicado', 'Publicado'], ['cancelado', 'Cancelado']].map(([c, r]) => ({ chave: c, rotulo: r, cor: '#9cd326' })))];
    let n = 0;
    for (const s of status) await sql`INSERT INTO vybe_status (chave, rotulo, cor, borda, ordem, monday_index, final, board_id)
      VALUES (${s.chave}, ${s.rotulo}, ${s.cor}, ${s.borda || s.cor}, ${n}, ${n++}, ${Boolean(s.final) || ['finalizado', 'publicado', 'concluido', 'concluida', 'agendado', 'feito'].includes(s.chave)}, ${board}) ON CONFLICT DO NOTHING`;
    for (const c of d.captacao || []) await sql`INSERT INTO vybe_captacao (chave, rotulo, cor) VALUES (${c.chave}, ${c.rotulo}, ${c.cor || null}) ON CONFLICT DO NOTHING`;
    for (const o of d.opcoes || []) await sql`INSERT INTO vybe_opcoes (coluna_id, chave, rotulo, cor, indice) VALUES (${o.coluna_id}, ${o.chave}, ${o.rotulo}, ${o.cor || null}, ${o.indice ?? null}) ON CONFLICT DO NOTHING`;
    const coluna = quadro ? 'tipo_demanda' : 'lista_suspensa0__1';
    for (const i of d.itens) {
      const formatos = i.formato_chaves || (i.formato ? String(i.formato).split(',').map((f) => chave(f)) : []);
      if (!quadro) for (const f of String(i.formato || '').split(',').map((x) => x.trim()).filter(Boolean)) if (!opcoes.has(f)) {
        opcoes.add(f); await sql`INSERT INTO vybe_opcoes (coluna_id, chave, rotulo, indice) VALUES (${coluna}, ${chave(f)}, ${f}, ${opcoes.size}) ON CONFLICT DO NOTHING`; }
      const nomes = i.clientes?.length ? i.clientes : i.cliente ? [i.cliente] : [];
      const [c] = await sql`INSERT INTO vybe_conteudos (titulo, formato, formato_chaves, clientes_texto, status_chave, etapa, grupo_id, prazo, veiculacao, briefing, board_id, prioridade_chave, captacao_chave, status_em)
        VALUES (${i.nome}, ${i.formato || null}, ${formatos}, ${nomes.join(', ')}, ${i.status_chave || null}, ${i.grupo || null}, ${i.grupo_id || null}, ${i.prazo_iso || null}, ${i.veiculacao_iso || null},
          ${i.briefing || null}, ${board}, ${i.prioridade_chave || null}, ${i.captacao_chave || null}, NOW()) RETURNING id`;
      for (const nome of nomes) await sql`INSERT INTO vybe_conteudo_clientes (conteudo_id, cliente_id) VALUES (${c.id}, ${await cliente(nome)}) ON CONFLICT DO NOTHING`;
      for (const [k, r] of (i.responsavel_ids || []).entries()) if (idPessoa.has(String(r)))
        await sql`INSERT INTO vybe_conteudo_responsaveis (conteudo_id, pessoa_id, ordem) VALUES (${c.id}, ${idPessoa.get(String(r))}, ${k}) ON CONFLICT DO NOTHING`;
    }
  }
  await sql`INSERT INTO vybe_captacao (chave, rotulo, cor) VALUES ('captacao_feita', 'Captação Feita', '#00c875') ON CONFLICT DO NOTHING`; // a demonstração não mostra
  for (const id of idPessoa.values()) await sql`INSERT INTO vybe_escritorio_moedas (pessoa_id, origem, quantidade) VALUES (${id}, 'teste:saldo', 5000) ON CONFLICT DO NOTHING`;
  await sql`INSERT INTO vybe_escritorio_carteiras (pessoa_id, saldo) SELECT id, 5000 FROM vybe_pessoas ON CONFLICT (pessoa_id) DO UPDATE SET saldo = 5000`;
  await semear();
}

const falhas = await montarEsquema();
await semearDados();
const rotas = {};
for (const r of ['conteudo', 'conteudos', 'dominio', 'ia-custos', 'painel', 'sessao']) rotas[r] = (await import(`../api/${r}.js`)).default;

// O pedaço da Vercel que as rotas usam: req.query, req.body, res.status().json().
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost'), nome = /^\/api\/([\w-]+)$/.exec(url.pathname)?.[1];
  res.status = (n) => { res.statusCode = n; return res; };
  res.json = (d) => { if (!res.hasHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(d)); return res; };
  res.send = (d) => { res.end(typeof d === 'object' && !Buffer.isBuffer(d) ? JSON.stringify(d) : d); return res; };
  res.redirect = (a, b) => { res.writeHead(b ? a : 307, { Location: b || a }); res.end(); return res; };
  // Só para os testes conferirem o que ficou no banco (leitura).
  if (url.pathname === '/teste/sql' && req.method === 'POST') {
    const partes = []; for await (const p of req) partes.push(p);
    try { await banco.exec('SET default_transaction_read_only = on'); res.json(await sql.query(Buffer.concat(partes).toString())); }
    catch (e) { res.status(400).json({ error: e.message }); } finally { await banco.exec('SET default_transaction_read_only = off'); }
    return;
  }
  if (url.pathname === '/teste/drive') return res.json([...driveFalso].filter(([, f]) => !f.pasta).map(([id, f]) => ({ id, nome: f.nome, bytes: f.bytes.length, sha: createHash('sha256').update(f.bytes).digest('hex'), publico: Boolean(f.publico), lixeira: Boolean(f.lixeira), aberto: Boolean(f.aberto) })));
  if (url.pathname === '/teste/rede') return res.json(recusadas);
  if (!url.pathname.startsWith('/api/') && req.method === 'GET') { // o pacote de npm run build: / é a versão atual e /v3/ a nova
    const raiz = resolve(PROJETO, 'dist'); let arq = resolve(raiz, '.' + decodeURIComponent(url.pathname)); if (url.pathname.endsWith('/')) arq = resolve(arq, 'index.html'); else if (/^\/(anterior|agenda|instalar|instalar-agenda)$/.test(url.pathname)) arq += '.html';
    const ext = arq.slice(arq.lastIndexOf('.') + 1), TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2' };
    if (!arq.startsWith(raiz + sep) || !existsSync(arq) || !statSync(arq).isFile()) return res.status(404).json({ error: 'Arquivo não encontrado. Rode npm run build.' });
    res.setHeader('Content-Type', TIPOS[ext] || 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store');
    const texto = /^(html|js|mjs|css|json|svg|webmanifest)$/.test(ext), dados = readFileSync(arq); if (texto) res.setHeader('Content-Encoding', 'gzip');
    return res.end(texto ? gzipSync(dados) : dados);
  }
  if (!nome || !rotas[nome]) return res.status(404).json({ error: 'O servidor de teste só tem a API.' });
  const inicio = Date.now();
  try {
    const partes = []; for await (const p of req) partes.push(p);
    const bruto = Buffer.concat(partes), tipo = req.headers['content-type'] || '';
    req.query = Object.fromEntries(url.searchParams);
    req.cookies = Object.fromEntries(String(req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((c) => c[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
    req.body = tipo.includes('json') ? (bruto.length ? JSON.parse(bruto.toString()) : undefined) : bruto.length ? bruto : undefined;
    await rotas[nome](req, res);
  } catch (e) { console.error(e); if (!res.headersSent) res.status(500).json({ error: e.message }); }
  if (req.method !== 'GET' || res.statusCode >= 400) console.log(`${req.method} ${url.pathname}${url.search} → ${res.statusCode} (${Date.now() - inicio} ms)`);
}).listen(porta, '127.0.0.1', () => {
  console.log(`Servidor de teste em http://127.0.0.1:${porta} · banco na memória, sem rede · senha: demo-local`);
  if (falhas.length) console.log('Migrações que não rodaram aqui:\n- ' + falhas.join('\n- '));
});
