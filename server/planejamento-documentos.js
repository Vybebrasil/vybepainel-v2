// Documentos do mês de cada cliente (Paulo, 02/12/2026, na tela Planejamentos: "adicionar mais documentos no mês…
// como o doc de conteúdos… ou documentos que vão ser trabalhados no mês ali também").
//
// Ficam por cliente e mês, não dentro do planejamento: o doc de conteúdos existe antes de o planejamento ser escrito,
// e apagar o planejamento não leva junto o que a equipe juntou para o mês. Dois jeitos de entrar: um link (Google Docs,
// Drive, Notion…) ou um arquivo pequeno, que sobe para a pasta de planejamentos do cliente no Drive (Cliente /
// Planejamentos / ano), a mesma do documento e do PDF do planejamento. Tirar da lista não apaga nada no Drive.
// Quem mexe é quem edita o planejamento do cliente (head do cliente e quem administra, podeEditarCliente).
import { umaVez } from './uma-vez.js';
import { podeEditarCliente } from './planejamentos.js';

const erro = (mensagem, status = 400) => Object.assign(new Error(mensagem), { status });
// Arquivo vai pelo corpo da requisição (base64) e a Vercel corta perto de 4,5 MB: 3 MB de arquivo cabe com folga.
export const DOC_LIMITE_BYTES = 3 * 1024 * 1024;
const MIMES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain', 'text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/vnd.ms-powerpoint']);

export function garantirTabelaDocumentos(db) { return umaVez('planejamento-documentos', db, criarTabela); }
async function criarTabela(db) {
  await db`CREATE TABLE IF NOT EXISTS vybe_planejamento_documentos (
    id BIGSERIAL PRIMARY KEY,
    cliente_id BIGINT NOT NULL,
    mes DATE NOT NULL CHECK (EXTRACT(DAY FROM mes) = 1),
    nome TEXT NOT NULL CHECK (char_length(nome) BETWEEN 1 AND 160),
    url TEXT NOT NULL CHECK (url ~ '^https://'),
    tipo TEXT NOT NULL DEFAULT 'link' CHECK (tipo IN ('link','arquivo')),
    drive_id TEXT,
    criado_por BIGINT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    tirado_em TIMESTAMPTZ,
    tirado_por BIGINT
  )`;
  await db`CREATE INDEX IF NOT EXISTS vybe_planejamento_documentos_mes ON vybe_planejamento_documentos(mes, cliente_id) WHERE tirado_em IS NULL`;
}

// "2026-12" ou "2026-12-01" → "2026-12-01".
export function mesDoDocumento(mes) {
  const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(String(mes || '').trim());
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw erro('Informe o mês como AAAA-MM.');
  return `${m[1]}-${m[2]}-01`;
}
const idValido = (v, o = 'cliente') => { if (!/^\d{1,18}$/.test(String(v ?? ''))) throw erro(`Informe o ${o}.`); return String(v); };
const publico = (d) => ({ id: String(d.id), cliente_id: String(d.cliente_id), mes: String(d.mes instanceof Date ? d.mes.toISOString() : d.mes).slice(0, 7),
  nome: d.nome, url: d.url, tipo: d.tipo, criado_em: d.criado_em, autor: d.autor || null });

// Nome que a pessoa não deu: o tipo do link, para a lista não virar uma fila de URLs.
export function nomeDoLink(url) {
  let u; try { u = new URL(url); } catch { return 'Link'; }
  const h = u.hostname.replace(/^www\./, '');
  if (h === 'docs.google.com') return ({ document: 'Documento Google', spreadsheets: 'Planilha Google', presentation: 'Apresentação Google', forms: 'Formulário Google' })[u.pathname.split('/')[1]] || 'Arquivo Google';
  if (h === 'drive.google.com') return u.pathname.includes('/folders/') ? 'Pasta do Drive' : 'Arquivo do Drive';
  if (h.endsWith('notion.so') || h.endsWith('notion.site')) return 'Página do Notion';
  if (h.endsWith('canva.com')) return 'Canva';
  if (h.endsWith('figma.com')) return 'Figma';
  return h;
}
function linkSeguro(url) {
  const t = String(url || '').trim();
  let u; try { u = new URL(t); } catch { throw erro('Cole um link completo, começando com https://'); }
  if (u.protocol !== 'https:') throw erro('Só link https:// entra (Google Docs, Drive, Notion…).');
  if (t.length > 2000) throw erro('Link longo demais.');
  return u.toString();
}
const nomeLimpo = (n) => String(n || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);

async function exigirEditor(sql, pessoa, clienteId) {
  if (!await podeEditarCliente(sql, pessoa, clienteId)) throw erro('Só o head do cliente e quem administra mexem nos documentos do mês.', 403);
}

// Todos da equipe veem os documentos do mês (como veem os planejamentos); por cliente.
export async function documentosDoMes(sql, { mes }) {
  await garantirTabelaDocumentos(sql);
  const m = mesDoDocumento(mes);
  const linhas = await sql`SELECT d.*,p.nome AS autor FROM vybe_planejamento_documentos d LEFT JOIN vybe_pessoas p ON p.id=d.criado_por
    WHERE d.mes=${m}::date AND d.tirado_em IS NULL ORDER BY d.cliente_id, d.criado_em`;
  const porCliente = {};
  for (const l of linhas) (porCliente[String(l.cliente_id)] ||= []).push(publico(l));
  return { mes: m.slice(0, 7), documentos: porCliente };
}

export async function adicionarLink(sql, pessoa, { cliente_id: clienteId, mes, url, nome } = {}) {
  await garantirTabelaDocumentos(sql);
  const c = idValido(clienteId), m = mesDoDocumento(mes), link = linkSeguro(url);
  await exigirEditor(sql, pessoa, c);
  const [d] = await sql`INSERT INTO vybe_planejamento_documentos(cliente_id,mes,nome,url,tipo,criado_por)
    VALUES(${c},${m}::date,${nomeLimpo(nome) || nomeDoLink(link)},${link},'link',${pessoa?.id ?? null}) RETURNING *`;
  return publico(d);
}

// enviar: ({ nome, mime, conteudo(base64), cliente, mes }) → { id, link } no Drive. Vem de fora para o teste não ir ao Google.
export async function adicionarArquivo(sql, pessoa, { cliente_id: clienteId, mes, nome, mime, conteudo } = {}, enviar) {
  await garantirTabelaDocumentos(sql);
  const c = idValido(clienteId), m = mesDoDocumento(mes), n = nomeLimpo(nome);
  if (!n) throw erro('O arquivo veio sem nome.');
  if (!MIMES.has(String(mime || ''))) throw erro('Envie PDF, Word, Excel, PowerPoint, texto ou imagem. Para outros, cole o link do Drive.');
  const b64 = String(conteudo || '');
  if (!b64) throw erro('O arquivo veio vazio.');
  if (Math.floor(b64.length * 3 / 4) > DOC_LIMITE_BYTES + 4) throw erro('Arquivo acima de 3 MB: suba no Drive e cole o link aqui.', 413);
  await exigirEditor(sql, pessoa, c);
  const [cli] = await sql`SELECT nome FROM vybe_clientes WHERE id=${c}`;
  if (!cli) throw erro('Cliente não encontrado.', 404);
  const arq = await enviar({ nome: n, mime, conteudo: b64, cliente: cli.nome, mes: m });
  if (!arq?.link) throw erro('O Drive não devolveu o link do arquivo.', 502);
  const [d] = await sql`INSERT INTO vybe_planejamento_documentos(cliente_id,mes,nome,url,tipo,drive_id,criado_por)
    VALUES(${c},${m}::date,${n},${linkSeguro(arq.link)},'arquivo',${arq.id || null},${pessoa?.id ?? null}) RETURNING *`;
  return publico(d);
}

// Tirar da lista do mês. O arquivo do Drive fica onde está.
export async function tirarDocumento(sql, pessoa, { id } = {}) {
  await garantirTabelaDocumentos(sql);
  const i = idValido(id, 'documento');
  const [d] = await sql`SELECT * FROM vybe_planejamento_documentos WHERE id=${i} AND tirado_em IS NULL`;
  if (!d) throw erro('Documento não encontrado.', 404);
  await exigirEditor(sql, pessoa, d.cliente_id);
  await sql`UPDATE vybe_planejamento_documentos SET tirado_em=now(), tirado_por=${pessoa?.id ?? null} WHERE id=${i}`;
  return { id: i };
}
