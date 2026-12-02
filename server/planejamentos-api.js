// Rotas dos planejamentos (docs/planejamentos-plano.md), servidas por
// api/painel.js para não gastar outra função da Vercel:
//   area=planejamentos  painel (sessão): listar, abrir, editar, enviar…
//   /aprovar/<token>    página do cliente (sem login; o token é o segredo)
//   area=agentes        conector MCP dos agentes de conteúdo (chave própria)
import { timingSafeEqual } from 'node:crypto';
import * as P from './planejamentos.js';
import { documentosDoMes, adicionarLink, adicionarArquivo, tirarDocumento } from './planejamento-documentos.js';
import { gradeDoPortal, responderGradeDoPortal, imagemDaGradeDoPortal } from './grade-do-cliente.js';
import { documentoHtml, nomeDoMes, pecasComRevisao } from './planejamento-documento.js';
import { enviarEmail, emailConfigurado } from './email.js';
import { FERRAMENTAS as FERRAMENTAS_ECOSSISTEMA, executarFerramenta as executarNoEcossistema } from './mcp-ecossistema.js';
import { FORMATO_DO_PLANEJAMENTO, FERRAMENTA_FORMATO, FERRAMENTA_PUBLICAR, publicarPlanejamento } from './planejamento-conector.js';
import { pastaDePlanejamento, salvarDocumentoEPdf, logosNoDrive, logoNaPastaDoCliente, baixarDoDrive, enviarParaDrive } from '../vybe_drive.js';

const corpoDe = (req) => (req.body && typeof req.body === 'object' ? req.body : (() => { try { return JSON.parse(req.body || '{}'); } catch { return {}; } })());
const base = (req) => process.env.PAINEL_URL || `https://${req.headers?.host || 'vybepainel-v2.vercel.app'}`;
const falha = (res, e) => res.status(e.status || 400).json({ error: e.message });

// ── Painel ───────────────────────────────────────────────────────────────────
export async function areaPlanejamentos(req, res, quem, sql) {
 const pessoa = quem?.pessoa;
 if (!pessoa) return res.status(403).json({ error: 'Entre com a sua conta para ver os planejamentos.' });
 const acao = String(req.query?.acao || corpoDe(req).acao || '');
 try {
  if (req.method === 'GET') {
   if (acao === 'detalhe') return res.status(200).json({ ok: true, planejamento: await P.detalhePlanejamento(sql, pessoa, String(req.query.id || '')) });
   if (acao === 'pendentes') return res.status(200).json({ ok: true, pendentes: await P.pendentesDoHead(sql, pessoa), alertas: await P.alertasDoHead(sql, pessoa) });
   if (acao === 'logos') {
    const clienteId = String(req.query.cliente_id || '');
    if (!await P.podeEditarCliente(sql, pessoa, clienteId)) return res.status(403).json({ error: 'Só o head do cliente e quem administra mudam a marca.' });
    const [c] = await sql`SELECT nome FROM vybe_clientes WHERE id=${clienteId}`;
    if (!c) return res.status(404).json({ error: 'Cliente não encontrado.' });
    try { return res.status(200).json({ ok: true, logos: (await logosNoDrive(c.nome)).slice(0, 24) }); }
    catch (e) { return res.status(200).json({ ok: true, logos: [], aviso: 'Não deu para procurar no Drive: ' + e.message }); }
   }
   if (acao === 'operacao') return res.status(200).json({ ok: true, postos: await P.postosDaOperacao(sql, pessoa) });
   // Documentos do mês de cada cliente (server/planejamento-documentos.js): link ou arquivo que a equipe junta para o mês.
   if (acao === 'documentos') return res.status(200).json({ ok: true, ...(await documentosDoMes(sql, { mes: req.query.mes })) });
   if (acao === 'previa') {
    const p = await P.detalhePlanejamento(sql, pessoa, String(req.query.id || ''));
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // A prévia do painel é a revisão do head: o mesmo documento, com OK/Ajustar em cada peça.
    return res.status(200).send(documentoHtml(p, { revisor: p.pode_editar ? 'head' : 'leitor' }));
   }
   const clienteId = /^\d{1,18}$/.test(String(req.query?.cliente_id || '')) ? String(req.query.cliente_id) : null;
   return res.status(200).json({ ok: true, ...(await P.listarPlanejamentos(sql, pessoa, { clienteId })), email: emailConfigurado() });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  const b = corpoDe(req);
  if (acao === 'criar') return res.status(200).json({ ok: true, planejamento: await P.criarNoPainel(sql, pessoa, { clienteId: b.cliente_id, mes: b.mes, titulo: b.titulo, conteudo: b.conteudo }) });
  if (acao === 'editar') {
   const p = await P.editarPlanejamento(sql, pessoa, b);
   const avisos = [];
   try {
    const [c] = await sql`SELECT nome,identidade FROM vybe_clientes WHERE id=${p.cliente_id}`;
    const pasta = await pastaDePlanejamento({ cliente: c.nome, mes: p.mes });
    const arq = await salvarDocumentoEPdf({ html: documentoHtml({ ...p, cliente: c.nome, identidade: c.identidade }), nome: `${c.nome} · Planejamento ${nomeDoMes(p.mes)} · v${p.versao}`, pastaId: pasta });
    if (await P.registrarArquivos(sql, p.id, { ...arq, versao: p.versao })) {
     p.drive_doc_id = arq.docId; p.drive_pdf_id = arq.pdfId;
    } else avisos.push('Outra versão foi salva durante a geração dos arquivos. Recarregue o planejamento.');
   } catch {
    avisos.push('Planejamento salvo. Não foi possível atualizar o documento e o PDF no Drive; salve novamente para tentar de novo.');
   }
   return res.status(200).json({ ok: true, planejamento: p, avisos });
  }
  if (acao === 'documento_link') return res.status(200).json({ ok: true, documento: await adicionarLink(sql, pessoa, b) });
  if (acao === 'documento_arquivo') return res.status(200).json({ ok: true, documento: await adicionarArquivo(sql, pessoa, b, async ({ nome, mime, conteudo, cliente, mes }) => enviarParaDrive({ nome, mime, conteudo, pastaId: await pastaDePlanejamento({ cliente, mes }) })) });
  if (acao === 'documento_tirar') return res.status(200).json({ ok: true, ...(await tirarDocumento(sql, pessoa, b)) });
  if (acao === 'estado') return res.status(200).json({ ok: true, planejamento: await P.mudarEstadoInterno(sql, pessoa, b) });
  if (acao === 'cadastrar') return res.status(200).json({ ok: true, ...(await P.cadastrarPecas(sql, quem, b)) });
  // Demandas já cadastradas que nasceram sem telas, objetivo e linha (até 09/11/2026): completa sem pisar em edição do time.
  if (acao === 'completar_briefings') return res.status(200).json({ ok: true, ...(await P.completarBriefings(sql, quem, b)) });
  if (acao === 'aprovar_head') return res.status(200).json({ ok: true, planejamento: await P.aprovarPeloHead(sql, pessoa, b) });
  if (acao === 'revisar_peca') return res.status(200).json({ ok: true, resumo: await P.revisarPecaHead(sql, pessoa, b) });
  if (acao === 'comentar') return res.status(200).json(await P.comentarPlanejamento(sql, pessoa, b));
  // A legenda de uma peça do planejamento aprovado, editada no Checklist de qualidade (frente s-z): só o campo legenda, a
  // mesma permissão de editar o planejamento (P.editarLegendaDaPeca).
  if (acao === 'legenda_da_peca') return res.status(200).json({ ok: true, ...(await P.editarLegendaDaPeca(sql, pessoa, b)) });
  if (acao === 'identidade') {
   if (!await P.podeEditarCliente(sql, pessoa, b.cliente_id)) return res.status(403).json({ error: 'Só o head do cliente e quem administra mudam a identidade.' });
   const limpa = { cor: /^#[0-9a-f]{6}$/i.test(b.cor || '') ? b.cor : null, cor_apoio: /^#[0-9a-f]{6}$/i.test(b.cor_apoio || '') ? b.cor_apoio : null,
    logo: /^https:\/\/\S{4,500}$/.test(b.logo || '') ? b.logo : null, logo_drive: /^[A-Za-z0-9_-]{10,80}$/.test(b.logo_drive || '') ? b.logo_drive : null, nao_aprova: b.nao_aprova === true, fonte: /^[A-Za-z0-9 ]{2,40}$/.test(b.fonte || '') ? b.fonte : null, tom: String(b.tom || '').slice(0, 400) || null };
   // O personagem do agente (Escritório) mora na mesma identidade: salvar as
   // cores não pode apagá-lo.
   await sql`UPDATE vybe_clientes SET identidade=${JSON.stringify(limpa)}::jsonb || CASE WHEN identidade ? 'personagem' THEN jsonb_build_object('personagem', identidade->'personagem') ELSE '{}'::jsonb END WHERE id=${b.cliente_id}`;
   return res.status(200).json({ ok: true, identidade: limpa });
  }
  // Avatar do agente do cliente no Escritório (Paulo, 20/10/2026: "editar o
  // avatar do cliente quando clicar nele"). Mesma permissão da identidade.
  // figura vazia volta à fantasia padrão da marca.
  if (acao === 'personagem') {
   if (!await P.podeEditarCliente(sql, pessoa, b.cliente_id)) return res.status(403).json({ error: 'Só o head do cliente e quem administra mudam o avatar do cliente.' });
   const figura = String(b.figura || '');
   if (figura && (figura.length > 400 || !/^[a-z]{2}-\d+(-\d+){0,2}(\.[a-z]{2}-\d+(-\d+){0,2})*$/.test(figura))) return res.status(400).json({ error: 'Visual do personagem inválido.' });
   const mao = String(b.mao || '');
   if (!/^(crr=\d{1,3})?$/.test(mao)) return res.status(400).json({ error: 'Objeto de mão inválido.' });
   const personagem = figura ? { figura, mao: mao || null } : null;
   if (personagem) await sql`UPDATE vybe_clientes SET identidade=COALESCE(identidade,'{}'::jsonb) || jsonb_build_object('personagem', ${JSON.stringify(personagem)}::jsonb) WHERE id=${b.cliente_id}`;
   else await sql`UPDATE vybe_clientes SET identidade=COALESCE(identidade,'{}'::jsonb) - 'personagem' WHERE id=${b.cliente_id}`;
   return res.status(200).json({ ok: true, personagem });
  }
  if (acao === 'enviar') {
   const env = await P.enviarAoCliente(sql, pessoa, { id: b.id });
   // Sem logo escolhido: usa o que o Drive tiver de mais parecido com o logo principal.
   try {
    const [c] = await sql`SELECT id,nome,identidade FROM vybe_clientes WHERE id=${env.cliente_id}`;
    if (c && !c.identidade?.logo && !c.identidade?.logo_drive) {
     const [melhor] = await logosNoDrive(c.nome);
     if (melhor && melhor.nota >= 3) await sql`UPDATE vybe_clientes SET identidade=COALESCE(identidade,'{}'::jsonb) || jsonb_build_object('logo_drive', ${melhor.id}::text) WHERE id=${c.id}`;
    }
   } catch { /* sem logo, a capa mostra o nome */ }
   const p = await P.detalhePlanejamento(sql, pessoa, env.id);
   const link = `${base(req)}/aprovar/${env.token}`;
   const avisos = [];
   // Drive e e-mail não seguram o envio: o link já vale; o que falhar fica avisado.
   try {
    const pasta = await pastaDePlanejamento({ cliente: p.cliente, mes: p.mes });
    const arq = await salvarDocumentoEPdf({ html: documentoHtml(p), nome: `${p.cliente} · Planejamento ${nomeDoMes(p.mes)} · v${p.versao}`, pastaId: pasta });
    await P.registrarArquivos(sql, p.id, { docId: arq.docId, pdfId: arq.pdfId, versao: p.versao });
   } catch (e) { avisos.push('Drive: ' + e.message); }
   if (b.email !== false) {
    try {
     const r = await enviarEmail({ para: p.cliente_email, assunto: `${p.cliente} · Planejamento de ${nomeDoMes(p.mes)} para aprovar`,
      html: `<p>Olá!</p><p>O planejamento de conteúdo de <b>${nomeDoMes(p.mes)}</b> está pronto para a sua aprovação.</p><p><a href="${link}">Ver e aprovar o planejamento</a></p><p>Qualquer ajuste, é só pedir pela mesma página.</p><p>Equipe Vybe</p>`,
      texto: `O planejamento de ${nomeDoMes(p.mes)} está pronto para a sua aprovação: ${link}` });
     await P.registrarEvento(sql, p.id, 'email', { autor: pessoa.id, texto: 'Cópia enviada para ' + r.para.join(', ') });
    } catch (e) { avisos.push('E-mail: ' + e.message); }
   }
   return res.status(200).json({ ok: true, link, avisos, planejamento: await P.detalhePlanejamento(sql, pessoa, env.id) });
  }
  return res.status(400).json({ error: 'Ação inválida.' });
 } catch (e) { return falha(res, e); }
}

// ── Logo do cliente (do Drive) ──────────────────────────────────────────────
// A capa do documento aponta para cá; o arquivo do Drive não precisa ficar público.
// Sem logo marcado (Paulo, 08/11/2026: "coloca a logo nas fachadas dos clientes, tem no drive"): procura no Drive do
// mesmo jeito do envio do planejamento (logosNoDrive, nota mínima 3) e guarda a escolha só se ainda não houver
// nenhuma; quem marcou outro logo no planejamento continua com o dele. Sem logo: 404 com cache (não repete a busca).
// Confere de 14/11/2026: a rota é pública, então responde com CSP fechada (um SVG não roda script no nosso endereço), SVG vai
// como anexo, e só quem tem sessão (comSessao) dispara a busca no Drive e a gravação da escolha; sem sessão, só o que já
// está salvo.
export async function logoDoCliente(req, res, sql, { comSessao = false, baixar = baixarDoDrive, procurar = logosNoDrive, naPasta = logoNaPastaDoCliente } = {}) {
 res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
 res.setHeader('X-Content-Type-Options', 'nosniff');
 const id = String(req.query?.c || '');
 if (!/^\d{1,18}$/.test(id)) return res.status(404).end();
 const fonte = String(req.query?.fonte || '');
 if (fonte === 'cadastro' || fonte === 'drive') return logoPorFonte(fonte, id, res, sql, { comSessao, baixar, procurar, naPasta });
 const [c] = await sql`SELECT nome, identidade->>'logo_drive' AS arquivo, identidade->>'logo' AS url FROM vybe_clientes WHERE id=${id}`;
 if (!c) return res.status(404).end();
 if (!c.arquivo && /^https:\/\/\S{4,500}$/.test(c.url || '')) { res.setHeader('Cache-Control', 'public, max-age=3600'); res.setHeader('Location', c.url); return res.status(302).end(); }
 let arquivo = c.arquivo;
 if (!arquivo && !comSessao) { res.setHeader('Cache-Control', 'no-store'); return res.status(404).end(); }
 if (!arquivo) {
  try {
   const [melhor] = await procurar(c.nome);
   if (melhor && melhor.nota >= 3) {
    arquivo = melhor.id;
    await sql`UPDATE vybe_clientes SET identidade=COALESCE(identidade,'{}'::jsonb) || jsonb_build_object('logo_drive', ${arquivo}::text) WHERE id=${id} AND COALESCE(identidade->>'logo_drive','')='' AND COALESCE(identidade->>'logo','')=''`;
   }
  } catch { /* Drive fora do ar: segue sem logo */ }
 }
 if (!arquivo) { res.setHeader('Cache-Control', 'public, max-age=3600'); return res.status(404).end(); }
 return servirLogoDoDrive(arquivo, res, baixar, 'public, max-age=86400');
}
async function servirLogoDoDrive(arquivo, res, baixar, cache) {
 try {
  const r = await baixar(arquivo);
  const tipo = String(r.headers.get('content-type') || 'image/png').split(';')[0].trim().toLowerCase();
  // Só imagem; SVG (pode carregar script) sai como anexo, nunca desenhado no nosso endereço.
  if (!/^image\//.test(tipo)) return res.status(404).end();
  res.setHeader('Content-Type', tipo);
  if (tipo === 'image/svg+xml') res.setHeader('Content-Disposition', 'attachment; filename="logo.svg"');
  res.setHeader('Cache-Control', cache);
  return res.status(200).send(Buffer.from(await r.arrayBuffer()));
 } catch { return res.status(404).end(); }
}

// A logo de cada fonte, para a mesma logo em todas as telas (Paulo, 16/11/2026: "deixa todos com sua logo... pega do insta
// ou do drive"; vybe-logo-cliente.js pede na ordem cadastro → Instagram → Drive → iniciais). As duas fontes daqui SÓ LEEM:
//   fonte=cadastro  a logo guardada: a do planejamento (identidade.logo / logo_drive) ou o campo "Logo (link no Drive)"
//                   da ficha (cadastro.logo_url). Pública como a capa do planejamento; sem logo guardada, 404.
//   fonte=drive     procura no Drive: a pasta do cliente (Dados & Acessos) → "Banco de Marca"/logo; sem ela, a busca por
//                   nome do envio do planejamento (nota mínima 3). Só com sessão; a escolha fica num cache em memória
//                   (6 h) e NÃO é gravada no banco: para fixar, grave no cadastro (scripts/logos-clientes.mjs).
const LOGO_NO_DRIVE = new Map(); // id do cliente -> { quando, arquivo }
const LOGO_NO_DRIVE_MS = 6 * 60 * 60 * 1000;
export function limparCacheDeLogos() { LOGO_NO_DRIVE.clear(); }
// O id do arquivo num link do Drive (/file/d/<id>/..., ?id=<id>, /uc?id=<id>); outro endereço não é do Drive.
export function arquivoDoLinkDoDrive(link) {
 const s = String(link || '').trim();
 if (!/^https:\/\/(drive|docs)\.google\.com\//i.test(s)) return '';
 return (s.match(/\/file\/d\/([\w-]{10,80})/) || s.match(/[?&]id=([\w-]{10,80})/) || [])[1] || '';
}
async function logoPorFonte(fonte, id, res, sql, { comSessao, baixar, procurar, naPasta }) {
 const naoTem = (cache) => { res.setHeader('Cache-Control', cache); return res.status(404).end(); };
 if (fonte === 'drive' && !comSessao) return naoTem('no-store');
 const [c] = await sql`SELECT c.nome, c.identidade->>'logo_drive' AS arquivo, c.identidade->>'logo' AS url, c.cadastro->>'logo_url' AS logo_url,
   (SELECT a.pasta_drive FROM vybe_acessos a WHERE a.cliente_id = c.id AND a.pasta_drive IS NOT NULL ORDER BY a.atualizado_em DESC NULLS LAST LIMIT 1) AS pasta
   FROM vybe_clientes c WHERE c.id=${id}`;
 if (!c) return naoTem('public, max-age=3600');
 if (fonte === 'cadastro') {
  const arquivo = /^[\w-]{10,80}$/.test(c.arquivo || '') ? c.arquivo : arquivoDoLinkDoDrive(c.logo_url);
  if (arquivo) return servirLogoDoDrive(arquivo, res, baixar, 'public, max-age=86400');
  // Um link que não é do Drive (o site do cliente, um CDN) vai direto; o link de pasta do Drive não é imagem.
  const url = [c.url, c.logo_url].find((u) => /^https:\/\/\S{4,500}$/.test(u || '') && !/^https:\/\/(drive|docs)\.google\.com\//i.test(u));
  if (!url) return naoTem('public, max-age=3600');
  res.setHeader('Cache-Control', 'public, max-age=3600'); res.setHeader('Location', url); return res.status(302).end();
 }
 const guardado = LOGO_NO_DRIVE.get(id);
 let arquivo = guardado && Date.now() - guardado.quando < LOGO_NO_DRIVE_MS ? guardado.arquivo : null;
 if (arquivo === null) {
  try {
   const pastaId = String(c.pasta || '').match(/folders\/([\w-]{10,80})/)?.[1] || '';
   let [melhor] = pastaId ? await naPasta(pastaId, c.nome) : [];
   if (!melhor) { const [achado] = await procurar(c.nome); if (achado && achado.nota >= 3) melhor = achado; }
   arquivo = melhor?.id || '';
   LOGO_NO_DRIVE.set(id, { quando: Date.now(), arquivo });
  } catch { arquivo = ''; /* Drive fora do ar: não guarda; tenta de novo na próxima */ }
 }
 if (!arquivo) return naoTem('private, max-age=3600');
 return servirLogoDoDrive(arquivo, res, baixar, 'private, max-age=86400');
}

// ── Página do cliente ───────────────────────────────────────────────────────
export async function paginaDeAprovacao(req, res, sql) {
 const token = String(req.query?.t || '');
 res.setHeader('Content-Type', 'text/html; charset=utf-8');
 res.setHeader('X-Robots-Tag', 'noindex');
 const pagina = (codigo, titulo, msg) => res.status(codigo).send(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title><style>body{font:16px/1.5 system-ui,sans-serif;background:#fbf9f4;color:#1d2227;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px}main{max-width:480px;background:#fff;border:1px solid #e6e1d6;border-radius:16px;padding:24px}</style></head><body><main><h1>${titulo}</h1><p>${msg}</p></main></body></html>`);
 try {
  if (req.method === 'POST') {
   const b = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch { return Object.fromEntries(new URLSearchParams(req.body)); } })() : req.body || {};
   // A página nova conversa por JSON: uma peça por vez (marcar) e o envio final.
   if (b.rota === 'marcar' || b.rota === 'responder') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    try {
     if (b.rota === 'marcar') return res.status(200).json({ ok: true, resumo: await P.marcarPecaPorLink(sql, token, b) });
     const r = await P.responderDoCliente(sql, token, b);
     if (r.repetido) return res.status(409).json({ error: 'Este planejamento já foi respondido.' });
     return res.status(200).json({ ok: true, estado: r.estado });
    } catch (e) { return res.status(e.status || 400).json({ error: e.message }); }
   }
   let aviso = '';
   const ajustesPecas = Object.fromEntries(Object.entries(b).filter(([k]) => /^ajuste_\d{1,3}$/.test(k)).map(([k, v]) => [k.slice(7), String(v || '')]));
   try { await P.responderDoCliente(sql, token, { acao: b.acao, nome: b.nome, texto: b.texto, ajustesPecas }); }
   catch (e) { if (e.status === 404 || e.status === 410) return pagina(e.status, 'Link indisponível', e.message); aviso = e.message; }
   const p = await P.planejamentoDoLink(sql, token);
   return res.status(200).send(documentoHtml(p, { paraCliente: true, token, aviso }));
  }
  const p = await P.planejamentoDoLink(sql, token);
  return res.status(200).send(documentoHtml(p, { paraCliente: true, token }));
 } catch (e) {
  return pagina(e.status === 410 ? 410 : 404, 'Link indisponível', e.message || 'Este link não vale mais. Peça um novo à Vybe.');
 }
}

// ── VybeHub (portal do cliente) ─────────────────────────────────────────────
// O servidor do VybeHub chama com a chave PORTAL_CHAVE (cabeçalho
// Authorization: Bearer) e o nome do cliente logado lá. Sem a chave
// configurada, recusa tudo.
const chavePortalConfere = (req) => {
 // Espaço ou quebra de linha colados junto com a chave na Vercel não contam.
 const certa = String(process.env.PORTAL_CHAVE || '').trim();
 const enviada = String(req.headers?.authorization || '').replace(/^Bearer\s+/i, '').trim();
 if (certa.length < 24) return false;
 const a = Buffer.from(enviada), b = Buffer.from(certa);
 return a.length === b.length && timingSafeEqual(a, b);
};
export async function portalDoCliente(req, res, sql, opcoes = {}) {
 if (!chavePortalConfere(req)) return res.status(401).json({ error: 'Chave do portal inválida.' });
 if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
 const b = corpoDe(req);
 try {
  // rota escolhe o que fazer; acao é a resposta do cliente (aprovar/ajustes).
  if (b.rota === 'planejamentos') return res.status(200).json({ ok: true, ...(await P.planejamentosDoPortal(sql, { cliente: b.cliente })) });
  if (b.rota === 'responder') return res.status(200).json({ ok: true, planejamento: await P.responderDoPortal(sql, b) });
  if (b.rota === 'marcar') return res.status(200).json({ ok: true, resumo: await P.marcarPecaDoPortal(sql, b) });
  // O documento com a diagramação do painel, para o VybeHub mostrar (uma diagramação só).
  if (b.rota === 'documento') { const p = await P.planejamentoDoPortal(sql, b); return res.status(200).json({ ok: true, versao: p.versao, estado: p.estado, html: documentoHtml(p, { paraCliente: true, modo: 'portal' }) }); }
  // Grade do mês no feed do cliente (server/grade-do-cliente.js): ver, responder e as imagens.
  if (b.rota === 'grade') return res.status(200).json({ ok: true, ...(await gradeDoPortal(sql, b)) });
  if (b.rota === 'grade_responder') return res.status(200).json({ ok: true, ...(await responderGradeDoPortal(sql, b, opcoes.fazer)) });
  if (b.rota === 'grade_imagem') return res.status(200).json({ ok: true, ...(await imagemDaGradeDoPortal(sql, b, { miniatura: opcoes.miniatura })) });
  return res.status(400).json({ error: 'Ação inválida.' });
 } catch (e) { return falha(res, e); }
}

// ── Conector dos agentes (MCP por HTTP, JSON-RPC) ───────────────────────────
// Os agentes de conteúdo (projetos no Claude) adicionam o painel como conector
// personalizado: <painel>/api/painel?area=agentes&chave=<AGENTES_CHAVE>.
// Formato, contrato e gravação do planejamento ficam em server/planejamento-conector.js: o Ecossistema Vybe
// (chats dos clientes) publica pelo mesmo caminho.
const FERRAMENTAS = [
 { name: 'listar_clientes', description: 'Clientes ativos no painel da Vybe (nome exato para publicar).', inputSchema: { type: 'object', properties: {} } },
 FERRAMENTA_FORMATO,
 FERRAMENTA_PUBLICAR,
 { name: 'ver_planejamento', description: 'Situação e comentários (do head e do cliente) do planejamento de um mês, para refazer ajustes.',
  inputSchema: { type: 'object', required: ['cliente', 'mes'], properties: { cliente: { type: 'string' }, mes: { type: 'string', description: 'AAAA-MM' } } } },
];
// Cadastro e registros do cliente (server/mcp-ecossistema.js, 09/11/2026): o mesmo conector que os chats já
// têm ligado ganha consultar_cliente e registrar, para não precisar de um segundo conector nas contas.
const DO_ECOSSISTEMA = ['consultar_cliente', 'registrar'];
FERRAMENTAS.push(...FERRAMENTAS_ECOSSISTEMA.filter((f) => DO_ECOSSISTEMA.includes(f.name)));
const chaveConfere = (enviada) => {
 const certa = String(process.env.AGENTES_CHAVE || '');
 if (certa.length < 24) return false;
 const a = Buffer.from(String(enviada || '')), b = Buffer.from(certa);
 return a.length === b.length && timingSafeEqual(a, b);
};
let opcoesDoConector = {};
async function chamar(sql, nome, args = {}) {
 if (DO_ECOSSISTEMA.includes(nome)) {
  return executarNoEcossistema(sql, nome, args, { conta: 'conector dos agentes', salvarNoDrive: opcoesDoConector.salvarNoDrive });
 }
 if (nome === 'listar_clientes') return (await sql`SELECT nome FROM vybe_clientes WHERE ativo IS NOT FALSE ORDER BY nome`).map((c) => c.nome).join('\n');
 if (nome === 'formato_do_planejamento') return FORMATO_DO_PLANEJAMENTO;
 if (nome === 'publicar_planejamento') return publicarPlanejamento(sql, args, { por: 'agente' });
 if (nome === 'ver_planejamento') {
  const c = await P.clientePorNomeOuId(sql, args.cliente);
  const [p] = await sql`SELECT id,estado,versao,resposta_nome,resposta_texto FROM vybe_planejamentos WHERE cliente_id=${c.id} AND mes=${P.mesDoTexto(args.mes)}::date AND estado<>'arquivado'`;
  if (!p) return `Ainda não há planejamento de ${c.nome} para ${args.mes}.`;
  const ev = await sql`SELECT tipo,texto,autor_externo,em FROM vybe_planejamento_eventos WHERE planejamento_id=${p.id} AND texto IS NOT NULL ORDER BY em DESC LIMIT 10`;
  // O que o head e o cliente pediram em cada peça, para o agente refazer só essas.
  const [cc] = await sql`SELECT conteudo FROM vybe_planejamentos WHERE id=${p.id}`;
  const pedidos = pecasComRevisao(cc?.conteudo || {}).map((x, i) => [i, x]).filter(([, x]) => x.revisao_head?.estado === 'ajustar' || x.revisao_cliente?.estado === 'ajuste')
   .map(([i, x]) => `- Peça ${i + 1} (${x.formato}, ${x.data}${x.tema ? ` · ${x.tema}` : ''}):${x.revisao_head?.estado === 'ajustar' ? ` head pediu: ${x.revisao_head.nota}.` : ''}${x.revisao_cliente?.estado === 'ajuste' ? ` cliente pediu: ${x.revisao_cliente.nota}.` : ''}`);
  return `Situação: ${p.estado} (versão ${p.versao}).${p.resposta_texto ? `\nPedido do cliente (${p.resposta_nome}): ${p.resposta_texto}` : ''}${pedidos.length ? '\nAjustes por peça (refaça estas; as outras ficam como estão):\n' + pedidos.join('\n') : ''}${ev.length ? '\nComentários:\n' + ev.map((e) => `- ${e.texto}`).join('\n') : ''}`;
 }
 throw Object.assign(new Error('Ferramenta desconhecida: ' + nome), { codigo: -32601 });
}
export async function conectorAgentes(req, res, sql, opcoes = {}) {
 opcoesDoConector = opcoes;
 if (!chaveConfere(req.query?.chave)) return res.status(401).json({ error: 'Chave do conector inválida.' });
 if (req.method === 'GET') return res.status(405).json({ error: 'Use POST (MCP).' });
 const m = corpoDe(req);
 const responder = (resultado) => res.status(200).json({ jsonrpc: '2.0', id: m.id ?? null, result: resultado });
 const erroRpc = (codigo, mensagem) => res.status(200).json({ jsonrpc: '2.0', id: m.id ?? null, error: { code: codigo, message: mensagem } });
 if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return erroRpc(-32600, 'Pedido inválido.');
 if (m.id === undefined) return res.status(202).end(); // notificação (ex.: initialized)
 if (m.method === 'initialize') return responder({ protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'painel-vybe', version: '1.0.0' },
  instructions: 'Painel da Vybe. Planejamento mensal: leia formato_do_planejamento e publique com publicar_planejamento. Ficha do cliente: consultar_cliente no começo do trabalho; registrar ao fechar uma entrega definitiva (conteúdo aprovado, roteiro, decisão do cliente, regra de marca, aprendizado). O nome do cliente é o do painel (listar_clientes).' });
 if (m.method === 'ping') return responder({});
 if (m.method === 'tools/list') return responder({ tools: FERRAMENTAS });
 if (m.method === 'tools/call') {
  try { return responder({ content: [{ type: 'text', text: await chamar(sql, m.params?.name, m.params?.arguments || {}) }] }); }
  catch (e) { if (e.codigo) return erroRpc(e.codigo, e.message); if (e.deUso) return responder({ content: [{ type: 'text', text: e.message }], isError: true }); console.error('[conector-agentes]', m.params?.name, e); return responder({ content: [{ type: 'text', text: 'Não deu: ' + e.message }], isError: true }); }
 }
 return erroRpc(-32601, 'Método não suportado: ' + m.method);
}
