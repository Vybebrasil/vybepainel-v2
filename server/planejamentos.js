// Planejamentos mensais dos clientes (docs/planejamentos-plano.md,
// migrations/2026-10-20-planejamentos.sql). O agente do cliente publica, o
// head revisa e edita, manda para o cliente por um link e o cliente aprova ou
// pede ajustes. Identidade e permissão vêm da sessão; o link do cliente é um
// segredo de uso externo (só o hash fica no banco).
import { alertasDosClientes } from './alertas-clientes.js';
import { createHash, randomBytes } from 'node:crypto';
import { criarConteudoNaTransacao } from '../api/conteudo.js';
import { BOARD_PRODUCAO, BOARD_DEMANDAS } from './grupos.js';
import { pecaParaMostrar, assinaturaDaPeca, pecasComRevisao, resumoDaRevisao } from './planejamento-documento.js';
import { rotuloDaPeca } from './copy-cliente.js';
import prazoInternoComum from '../shared/prazo-interno.js';

const erro = (mensagem, status = 400) => Object.assign(new Error(mensagem), { status });
const ESTADOS = ['revisar', 'enviado', 'aprovado', 'ajustes', 'cadastrado', 'arquivado'];
const DIAS_DO_LINK = 30;
export const hashDoLink = (token) => createHash('sha256').update(String(token)).digest('hex');

export async function planejamentosProntos(sql) {
 const [r] = await sql`SELECT (to_regclass('public.vybe_planejamentos') IS NOT NULL AND to_regclass('public.vybe_planejamento_eventos') IS NOT NULL) AS existe`;
 return Boolean(r?.existe);
}
// A legenda de cada peça, como o cliente viu e aprovou no planejamento do mês (Paulo, 15/11/2026: na aprovação, "a arte,
// a legenda e os botões"). A peça liga ao planejamento por conteudo_id (cadastrarPecas). Só de planejamento já aprovado
// pelo cliente: o rascunho do head não sai. Peça cadastrada à mão não tem: fica sem legenda.
export async function legendasDasPecas(sql, clienteId, ids) {
 const alvo = new Set((ids || []).map(String));
 const mapa = new Map();
 if (!alvo.size || !clienteId || !await planejamentosProntos(sql)) return mapa;
 const planos = await sql`SELECT conteudo FROM vybe_planejamentos WHERE cliente_id=${clienteId} AND estado = ANY(${['aprovado', 'cadastrado']}) ORDER BY mes DESC, id DESC LIMIT 12`;
 for (const p of planos) {
  for (const peca of Array.isArray(p.conteudo?.pecas) ? p.conteudo.pecas : []) {
   const id = String(peca?.conteudo_id || ''), legenda = String(peca?.legenda || '').replace(/\r\n?/g, '\n').trim();
   if (alvo.has(id) && legenda && !mapa.has(id)) mapa.set(id, legenda.slice(0, 2200));
  }
 }
 return mapa;
}
// A peça do planejamento que virou esta demanda, para a conferência do checklist (Paulo, 25/11/2026: "deixa a publicação
// com a legenda e o briefing, pra conferir"): a legenda que o cliente aprovou e o pedido dela (objetivo, tema, linha,
// telas, referência, observação e o ajuste que o cliente pediu). Mesma ligação e mesma regra de legendasDasPecas
// (conteudo_id, só planejamento aprovado ou cadastrado), procurada nos clientes da peça. Só leitura; null sem nada.
export function pecaDoPlanejamentoEm(planos, conteudoId) {
 const id = String(conteudoId ?? '');
 if (!id) return null;
 const t = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max);
 for (const p of planos || []) {
  const peca = (Array.isArray(p?.conteudo?.pecas) ? p.conteudo.pecas : []).find((x) => String(x?.conteudo_id || '') === id);
  if (!peca) continue;
  const telas = (Array.isArray(peca.telas) ? peca.telas : []).map((x) => t(typeof x === 'object' ? x?.texto : x, 600)).filter(Boolean).slice(0, 20);
  return { legenda: t(peca.legenda, 5000), objetivo: t(peca.objetivo, 800), tema: t(peca.tema, 200), linha: t(peca.linha, 80), telas,
   referencia: t(peca.referencia, 6000), observacao: t(peca.observacao, 1500), ajuste_cliente: t(peca.ajuste_cliente, 1500),
   mes: String(p.mes || '').slice(0, 10) };
 }
 return null;
}
export async function pecaDoPlanejamento(sql, conteudoId) {
 const id = String(conteudoId ?? '');
 if (!/^\d{1,18}$/.test(id) || !await planejamentosProntos(sql)) return null;
 const planos = await sql`SELECT mes, conteudo FROM vybe_planejamentos
   WHERE cliente_id IN (SELECT cliente_id FROM vybe_conteudo_clientes WHERE conteudo_id = ${Number(id)})
     AND estado = ANY(${['aprovado', 'cadastrado']}) ORDER BY mes DESC, id DESC LIMIT 12`;
 return pecaDoPlanejamentoEm(planos, id);
}
// A LEGENDA EDITADA NA CONFERÊNCIA (frente s-z, Paulo, 25/11/2026: "seria bom poder editar o que não está ok... a
// legenda tá sem legenda cadastrada, poderia ter ali já a opção de editar legenda"). A conferência lê a legenda da peça
// do planejamento aprovado (pecaDoPlanejamento); editarPlanejamento recusa planejamento aprovado ("reabra antes de
// editar"), e reabrir derrubaria a aprovação do cliente inteira por uma legenda. Por isso esta gravação estreita: a MESMA
// peça que pecaDoPlanejamento escolhe (mesma consulta e mesma ordem), só o campo legenda, a mesma permissão de editar o
// planejamento (head do cliente e quem administra, podeEditarCliente), sobe a versão (uma edição aberta em outra tela
// não apaga esta) e fica nos eventos do planejamento. O estado não muda.
// 2.200 caracteres: o limite do Instagram e o corte do VybeHub (legendasDasPecas). Acima disso, recusa (nada é cortado calado).
export const LEGENDA_MAX = 2200;
async function planoDaPeca(tx, id, { travar = false } = {}) {
 const planos = travar
  ? await tx`SELECT id, cliente_id, mes, versao, conteudo FROM vybe_planejamentos
    WHERE cliente_id IN (SELECT cliente_id FROM vybe_conteudo_clientes WHERE conteudo_id = ${Number(id)})
      AND estado = ANY(${['aprovado', 'cadastrado']}) ORDER BY mes DESC, id DESC LIMIT 12 FOR UPDATE`
  : await tx`SELECT id, cliente_id, mes, versao, conteudo FROM vybe_planejamentos
    WHERE cliente_id IN (SELECT cliente_id FROM vybe_conteudo_clientes WHERE conteudo_id = ${Number(id)})
      AND estado = ANY(${['aprovado', 'cadastrado']}) ORDER BY mes DESC, id DESC LIMIT 12`;
 return (planos || []).find((p) => (Array.isArray(p?.conteudo?.pecas) ? p.conteudo.pecas : []).some((x) => String(x?.conteudo_id || '') === id)) || null;
}
// Se a pessoa pode editar a legenda que a conferência mostra (o botão só aparece com true). Sem planejamento: false.
export async function podeEditarLegendaDaPeca(sql, pessoa, conteudoId) {
 const id = String(conteudoId ?? '');
 if (!pessoa?.id && !pessoa?.admin) return false;
 if (!/^\d{1,18}$/.test(id) || !await planejamentosProntos(sql)) return false;
 const p = await planoDaPeca(sql, id);
 return p ? podeEditarCliente(sql, pessoa, p.cliente_id) : false;
}
// A tela conhece a peça pelo item (o id do Monday ou vybe:N), não pelo id do banco: o mesmo par que area=peca usa.
export async function conteudoDoItem(sql, item) {
 const ref = String(item ?? '').trim();
 if (/^vybe:\d{1,18}$/.test(ref)) return ref.slice(5);
 if (!/^\d{1,18}$/.test(ref)) return '';
 const [c] = await sql`SELECT id FROM vybe_conteudos WHERE monday_item_id = ${ref} AND removido_em IS NULL LIMIT 1`;
 return c ? String(c.id) : '';
}
export async function editarLegendaDaPeca(sql, pessoa, { item, conteudo_id: conteudoId, legenda } = {}) {
 await exigir(sql);
 const id = conteudoId != null && conteudoId !== '' ? String(conteudoId) : await conteudoDoItem(sql, item);
 if (!/^\d{1,18}$/.test(id)) throw erro('Peça inválida.');
 if (typeof legenda !== 'string') throw erro('Falta o texto da legenda. Nada foi alterado.');
 const nova = texto(legenda, 100000);
 if (nova.length > LEGENDA_MAX) throw erro(`A legenda tem ${nova.length} caracteres; o máximo é ${LEGENDA_MAX} (o limite do Instagram). Encurte e salve de novo. Nada foi alterado.`);
 return sql.comTransacao(async (tx) => {
  const p = await planoDaPeca(tx, id, { travar: true });
  if (!p) throw erro('Esta peça não está num planejamento aprovado.', 404);
  await exigirEditor(tx, pessoa, p.cliente_id);
  const pecas = Array.isArray(p.conteudo?.pecas) ? p.conteudo.pecas : [];
  const i = pecas.findIndex((x) => String(x?.conteudo_id || '') === id);
  const antes = texto(pecas[i]?.legenda, LEGENDA_MAX);
  if (antes === nova) return { planejamento_id: String(p.id), legenda: nova, mudou: false, versao: Number(p.versao) };
  const conteudo = { ...p.conteudo, pecas: pecas.map((x, k) => (k === i ? { ...x, legenda: nova } : x)) };
  const [n] = await tx`UPDATE vybe_planejamentos SET conteudo=${JSON.stringify(conteudo)}::jsonb, versao=versao+1, atualizado_em=now()
   WHERE id=${p.id} RETURNING versao`;
  // 'comentario' é o tipo que a tabela já aceita (CHECK de 2026-10-20) para nota livre, como o ajuste do head: sem migração.
  await registrar(tx, p.id, 'comentario', { autor: pessoa?.id ?? null, versao: n?.versao ?? null,
   texto: `Legenda editada na conferência (Peça ${i + 1}, ${rotuloDaPeca(pecas[i] || {})}): ${nova || '(sem legenda)'}`.slice(0, 4000) });
  return { planejamento_id: String(p.id), legenda: nova, mudou: true, versao: Number(n?.versao ?? p.versao) };
 });
}
const exigir = async (sql) => { if (!await planejamentosProntos(sql)) throw erro('Os planejamentos ainda estão sendo ligados.', 503); };

// --- Conteúdo padrão ---------------------------------------------------------
// Todos os clientes usam a mesma estrutura (o documento sai sempre igual); a
// identidade (cores, logo, fonte, tom) vem do cadastro do cliente.
const texto = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max);
const lista = (v, max, f) => (Array.isArray(v) ? v : []).slice(0, max).map(f).filter(Boolean);
const dataIso = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
export const FORMATOS = ['Card', 'Carrossel', 'Reels', 'Fotografia', 'Vídeo', 'Stories', 'Outro'];
export function normalizarConteudo(c = {}) {
 const o = c && typeof c === 'object' ? c : {};
 return {
  resumo: texto(o.resumo, 1500),
  numeros: lista(o.numeros, 8, (n) => (texto(n?.rotulo, 60) ? { rotulo: texto(n.rotulo, 60), valor: texto(n.valor, 20) } : null)),
  linhas: lista(o.linhas, 8, (l) => (texto(l?.titulo, 80) ? { titulo: texto(l.titulo, 80), texto: texto(l.texto, 600) } : null)),
  datas: lista(o.datas, 20, (d) => (texto(d?.nome, 80) ? { data: texto(d.data, 20), nome: texto(d.nome, 80), texto: texto(d.texto, 300) } : null)),
  pecas: lista(o.pecas, 80, (p) => {
   const data = dataIso(p?.data);
   const prazo = dataIso(p?.prazo);
   for (const [nome, valor] of [['veiculação', p?.data], ['prazo', p?.prazo]]) {
    if (!valor) continue;
    const iso = dataIso(valor), d = new Date(iso + 'T12:00:00Z');
    if (!iso || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso)
     throw erro(`Informe uma data válida para ${nome} da peça "${texto(p?.tema, 80)}".`);
   }
   if (prazo && data && prazo > data) throw erro('O prazo da peça não pode ser depois da veiculação.');
   if (!data && !texto(p?.tema, 160)) return null;
   const formato = FORMATOS.find((f) => f.toLowerCase() === String(p?.formato || '').toLowerCase()) || (texto(p?.formato, 30) ? 'Outro' : 'Card');
   // conteudo_id: a demanda criada a partir da peça (cadastrarPecas).
   const cid = /^\d{1,18}$/.test(String(p?.conteudo_id || '')) ? String(p.conteudo_id) : null;
   // Limites folgados: o agente põe o texto das telas do carrossel na
   // referência, e 600 letras cortavam no meio (Paulo, 20/10/2026).
   // ajuste_cliente: o que o cliente pediu nesta peça pelo link.
   const ajuste = texto(p?.ajuste_cliente, 1500);
   // objetivo, linha e telas: o que o PDF do agente já trazia por peça e o
   // painel não tinha onde guardar (Paulo, 20/10/2026: "não copiou tudo").
   const telas = (Array.isArray(p?.telas) ? p.telas : typeof p?.telas === 'string' ? p.telas.split(/\n+/) : []).map((t) => texto(typeof t === 'object' ? t?.texto : t, 600)).filter(Boolean).slice(0, 20);
   return { data, ...(prazo ? { prazo } : {}), formato, tema: texto(p?.tema, 200), linha: texto(p?.linha, 80), objetivo: texto(p?.objetivo, 800), telas, legenda: texto(p?.legenda, 5000), referencia: texto(p?.referencia, 6000), observacao: texto(p?.observacao, 1500), ...(cid ? { conteudo_id: cid } : {}), ...(ajuste ? { ajuste_cliente: ajuste } : {}) };
  }).sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999')),
  observacoes: texto(o.observacoes, 2000),
  revisoes: normalizarRevisoes(o.revisoes),
 };
}
// Decisões por peça, pela assinatura do conteúdo. Só o servidor grava aqui
// (revisarPecaHead, marcarPecaCliente); edições e publicações trazem as
// decisões do banco, nunca as do pedido.
const quando = (v) => (Number.isNaN(Date.parse(v)) ? null : new Date(v).toISOString());
function normalizarRevisoes(r) {
 const out = {};
 for (const [k, v] of Object.entries(r && typeof r === 'object' ? r : {}).slice(0, 200)) {
  if (!/^[0-9a-f]{12}$/.test(k) || !v || typeof v !== 'object') continue;
  const x = {};
  if (['ok', 'ajustar'].includes(v.head?.estado)) x.head = { estado: v.head.estado, nota: texto(v.head.nota, 1500), por: texto(v.head.por, 80), em: quando(v.head.em) };
  if (['aprovada', 'ajuste'].includes(v.cliente?.estado)) x.cliente = { estado: v.cliente.estado, nota: texto(v.cliente.nota, 1500), nome: texto(v.cliente.nome, 80), em: quando(v.cliente.em) };
  if (x.head || x.cliente) out[k] = x;
 }
 return out;
}
// As decisões que continuam valendo: as das peças que não mudaram.
function revisoesQueValem(antigas, pecas) {
 const validas = new Set(pecas.map(assinaturaDaPeca)), r = normalizarRevisoes(antigas), out = {};
 for (const [k, v] of Object.entries(r)) if (validas.has(k)) out[k] = v;
 return out;
}
export function mesDoTexto(v) {
 const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(String(v || ''));
 if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw erro('Informe o mês como AAAA-MM.');
 return `${m[1]}-${m[2]}-01`;
}

// --- Quem pode -----------------------------------------------------------------
// Todos da equipe veem; editar e mandar é do head do cliente e de quem administra
// (decisão do Paulo, 19/10/2026: head do cliente e Paulo).
export async function podeEditarCliente(sql, pessoa, clienteId) {
 if (pessoa?.admin) return true;
 const [h] = await sql`SELECT 1 AS ok FROM vybe_cliente_pessoas WHERE cliente_id=${clienteId} AND pessoa_id=${pessoa?.id}`;
 return Boolean(h);
}
async function exigirEditor(sql, pessoa, clienteId) {
 if (!await podeEditarCliente(sql, pessoa, clienteId)) throw erro('Só o head do cliente e quem administra editam e enviam o planejamento.', 403);
}
async function registrar(tx, planejamentoId, tipo, { autor = null, externo = null, texto: t = null, versao = null } = {}) {
 await tx`INSERT INTO vybe_planejamento_eventos(planejamento_id,tipo,autor_id,autor_externo,texto,versao) VALUES(${planejamentoId},${tipo},${autor},${externo},${t},${versao})`;
}
const publico = (p) => p && ({ ...p, id: String(p.id), cliente_id: String(p.cliente_id), criado_por: p.criado_por ? String(p.criado_por) : null, mes: String(p.mes instanceof Date ? p.mes.toISOString() : p.mes).slice(0, 10), link_hash: undefined });

// --- Leitura -------------------------------------------------------------------
export async function listarPlanejamentos(sql, pessoa, { clienteId = null } = {}) {
 if (!await planejamentosProntos(sql)) return { disponivel: false, planejamentos: [] };
 const linhas = clienteId
  ? await sql`SELECT p.*,c.nome AS cliente FROM vybe_planejamentos p JOIN vybe_clientes c ON c.id=p.cliente_id WHERE p.cliente_id=${clienteId} AND p.estado<>'arquivado' ORDER BY p.mes DESC LIMIT 24`
  // A lista geral só mostra cliente ativo de verdade (mesma regra de ativo_de_verdade em api/painel.js): o planejamento
  // de quem deixou de ser cliente continua guardado e abre pela ficha dele, só sai da tela (Bia, 18/11).
  : await sql`SELECT p.*,c.nome AS cliente FROM vybe_planejamentos p JOIN vybe_clientes c ON c.id=p.cliente_id WHERE p.estado<>'arquivado' AND (COALESCE(c.ativo,true) AND NOT COALESCE(c.nao_e_cliente,false)) ORDER BY p.mes DESC, c.nome LIMIT 200`;
 const editaveis = new Set();
 for (const l of linhas) if (!editaveis.has(String(l.cliente_id)) && await podeEditarCliente(sql, pessoa, l.cliente_id)) editaveis.add(String(l.cliente_id));
 return { disponivel: true, planejamentos: linhas.map((l) => ({ ...publico(l), conteudo: undefined, revisao: resumoDaRevisao(pecasComRevisao(l.conteudo || {})), pode_editar: editaveis.has(String(l.cliente_id)) })) };
}
export async function detalhePlanejamento(sql, pessoa, id) {
 await exigir(sql);
 const [p] = await sql`SELECT p.*,c.nome AS cliente,c.identidade,c.email AS cliente_email FROM vybe_planejamentos p JOIN vybe_clientes c ON c.id=p.cliente_id WHERE p.id=${id}`;
 if (!p) throw erro('Planejamento não encontrado.', 404);
 const eventos = await sql`SELECT e.tipo,e.texto,e.versao,e.em,e.autor_externo,x.nome AS autor FROM vybe_planejamento_eventos e LEFT JOIN vybe_pessoas x ON x.id=e.autor_id WHERE e.planejamento_id=${id} ORDER BY e.em DESC LIMIT 60`;
 // O editor já recebe objetivo e telas separados, mesmo nos planejamentos de antes desses campos.
 const c = p.conteudo && typeof p.conteudo === 'object' ? p.conteudo : {};
 const pecas = pecasComRevisao(c);
 const conteudo = { ...c, pecas };
 return { ...publico(p), conteudo, revisao: resumoDaRevisao(pecas), pode_editar: await podeEditarCliente(sql, pessoa, p.cliente_id), eventos };
}
// O que espera cada head: para revisar ou com ajustes pedidos, nos clientes dele
// (quem administra vê todos). Base do aviso na tela e no Centro de Operação.
export async function pendentesDoHead(sql, pessoa) {
 if (!await planejamentosProntos(sql)) return [];
 const linhas = pessoa?.admin
  ? await sql`SELECT p.id,p.cliente_id,c.nome AS cliente,p.mes,p.titulo,p.estado,p.atualizado_em FROM vybe_planejamentos p JOIN vybe_clientes c ON c.id=p.cliente_id WHERE p.estado IN ('revisar','ajustes','aprovado') ORDER BY p.atualizado_em`
  : await sql`SELECT p.id,p.cliente_id,c.nome AS cliente,p.mes,p.titulo,p.estado,p.atualizado_em FROM vybe_planejamentos p JOIN vybe_clientes c ON c.id=p.cliente_id
     JOIN vybe_cliente_pessoas h ON h.cliente_id=p.cliente_id AND h.pessoa_id=${pessoa?.id} WHERE p.estado IN ('revisar','ajustes','aprovado') ORDER BY p.atualizado_em`;
 return linhas.map(publico);
}

// Centro de Operação: um agente por cliente ativo, com o planejamento mais
// recente de cada um (os que têm planejamento vêm primeiro). Vale para todos
// da equipe; o que cada um pode fazer continua conferido ao abrir.
export async function postosDaOperacao(sql, pessoa) {
 const pronto = await planejamentosProntos(sql);
 // Só cliente ativo de verdade (ativo_de_verdade em api/painel.js): quem tem nao_e_cliente (Alpha1, Mangaba AI) não
 // entra na lista nem em "sem planejamento"; o planejamento antigo dele fica guardado.
 const clientes = await sql`SELECT id,nome,segmento,identidade->'personagem' AS personagem FROM vybe_clientes WHERE (COALESCE(ativo,true) AND NOT COALESCE(nao_e_cliente,false)) ORDER BY nome`;
 const planos = pronto ? (await sql`SELECT DISTINCT ON (cliente_id) id,cliente_id,mes,estado,versao,conteudo FROM vybe_planejamentos WHERE estado<>'arquivado' ORDER BY cliente_id, mes DESC`)
  .map(({ conteudo, ...p }) => ({ ...p, revisao: resumoDaRevisao(pecasComRevisao(conteudo || {})) })) : [];
 const heads = await sql`SELECT cliente_id FROM vybe_cliente_pessoas WHERE pessoa_id=${pessoa?.id ?? null}`;
 const meus = new Set(heads.map((h) => String(h.cliente_id)));
 const porCliente = new Map(planos.map((p) => [String(p.cliente_id), publico({ ...p, cliente_id: p.cliente_id })]));
 const alertas = await alertasDosClientes(sql);
 return clientes.map((c) => ({ cliente_id: String(c.id), cliente: c.nome, segmento: c.segmento || null, personagem: c.personagem || null, meu: meus.has(String(c.id)), planejamento: porCliente.get(String(c.id)) || null,
  alertas: alertas.get(String(c.id)) || { sem_info: [], atrasadas: [], aprovar: [], total: 0 } }))
  .sort((a, b) => Number(Boolean(b.planejamento)) - Number(Boolean(a.planejamento)) || a.cliente.localeCompare(b.cliente, 'pt-BR'));
}

// --- Agente publica ----------------------------------------------------------
// Cliente pelo id ou pelo nome (sem acento, sem caixa). Publicar de novo no
// mesmo mês vira nova versão enquanto não foi enviado; depois de enviado ou
// aprovado, o agente não sobrescreve o que o cliente está vendo.
const chave = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export async function clientePorNomeOuId(sql, cliente) {
 if (/^\d{1,18}$/.test(String(cliente || ''))) { const [c] = await sql`SELECT id,nome FROM vybe_clientes WHERE id=${cliente}`; if (c) return c; }
 const todos = await sql`SELECT id,nome FROM vybe_clientes WHERE ativo IS NOT FALSE`;
 const k = chave(cliente);
 const achados = todos.filter((c) => chave(c.nome) === k);
 if (achados.length === 1) return achados[0];
 const parecidos = todos.filter((c) => k && (chave(c.nome).includes(k) || k.includes(chave(c.nome))));
 if (parecidos.length === 1) return parecidos[0];
 throw erro(parecidos.length ? `Mais de um cliente parecido com "${cliente}": ${parecidos.map((c) => c.nome).join(', ')}.` : `Cliente "${cliente}" não encontrado no painel.`, 404);
}
// `por`: quem publicou, no histórico (o agente ou o chat do Ecossistema: 'Claude.ai · <conta>'). A origem do
// planejamento continua 'agente' nos dois casos (a coluna só aceita 'agente' ou 'painel').
export async function publicarDoAgente(sql, { cliente, mes, titulo, conteudo }, { por = 'agente' } = {}) {
 const autor = String(por || 'agente').slice(0, 80);
 await exigir(sql);
 const c = await clientePorNomeOuId(sql, cliente);
 const m = mesDoTexto(mes);
 const corpo = normalizarConteudo(conteudo);
 if (!corpo.pecas.length && !corpo.resumo) throw erro('O planejamento precisa de resumo ou de peças.');
 const t = texto(titulo, 160) || `Planejamento de ${c.nome}`;
 return sql.comTransacao(async (tx) => {
  const [atual] = await tx`SELECT id,estado,versao FROM vybe_planejamentos WHERE cliente_id=${c.id} AND mes=${m}::date AND estado<>'arquivado' FOR UPDATE`;
  if (atual && !['revisar', 'ajustes'].includes(atual.estado))
   throw erro(`O planejamento de ${c.nome} deste mês já está ${atual.estado === 'enviado' ? 'com o cliente' : atual.estado}: peça ao head para reabrir antes de publicar outra versão.`, 409);
  if (atual) {
   const [antes] = await tx`SELECT conteudo FROM vybe_planejamentos WHERE id=${atual.id}`;
   corpo.revisoes = revisoesQueValem(antes?.conteudo?.revisoes, corpo.pecas);
   const [p] = await tx`UPDATE vybe_planejamentos SET titulo=${t},conteudo=${JSON.stringify(corpo)}::jsonb,versao=versao+1,estado='revisar',atualizado_em=now() WHERE id=${atual.id} RETURNING *`;
   await registrar(tx, p.id, 'nova_versao', { externo: autor, versao: p.versao });
   return { ...publico(p), cliente: c.nome, novo: false };
  }
  corpo.revisoes = {};
  const [p] = await tx`INSERT INTO vybe_planejamentos(cliente_id,mes,titulo,conteudo,origem) VALUES(${c.id},${m}::date,${t},${JSON.stringify(corpo)}::jsonb,'agente') RETURNING *`;
  await registrar(tx, p.id, 'publicado', { externo: autor, versao: 1 });
  return { ...publico(p), cliente: c.nome, novo: true };
 });
}

// --- Head edita, envia e cadastra ------------------------------------------------
export async function criarNoPainel(sql, pessoa, { clienteId, mes, titulo, conteudo }) {
 await exigir(sql);
 const [c] = await sql`SELECT id,nome FROM vybe_clientes WHERE id=${clienteId}`;
 if (!c) throw erro('Cliente não encontrado.', 404);
 await exigirEditor(sql, pessoa, c.id);
 const m = mesDoTexto(mes);
 return sql.comTransacao(async (tx) => {
  const [ja] = await tx`SELECT id FROM vybe_planejamentos WHERE cliente_id=${c.id} AND mes=${m}::date AND estado<>'arquivado'`;
  if (ja) throw erro('Já existe um planejamento deste cliente para esse mês.', 409);
  const [p] = await tx`INSERT INTO vybe_planejamentos(cliente_id,mes,titulo,conteudo,origem,criado_por) VALUES(${c.id},${m}::date,${texto(titulo, 160) || `Planejamento de ${c.nome}`},${JSON.stringify({ ...normalizarConteudo(conteudo), revisoes: {} })}::jsonb,'painel',${pessoa.id}) RETURNING *`;
  await registrar(tx, p.id, 'publicado', { autor: pessoa.id, versao: 1 });
  return publico(p);
 });
}
// Editar exige a versão que a pessoa abriu (duas edições ao mesmo tempo não se
// apagam). Editar algo já enviado volta para revisão e invalida o link antigo.
export async function editarPlanejamento(sql, pessoa, { id, versao, titulo, conteudo }) {
 await exigir(sql);
 return sql.comTransacao(async (tx) => {
  const [p] = await tx`SELECT * FROM vybe_planejamentos WHERE id=${id} FOR UPDATE`;
  if (!p) throw erro('Planejamento não encontrado.', 404);
  await exigirEditor(tx, pessoa, p.cliente_id);
  if (['aprovado', 'cadastrado', 'arquivado'].includes(p.estado)) throw erro('Este planejamento já foi aprovado: reabra antes de editar.', 409);
  if (Number(versao) !== Number(p.versao)) throw erro('Alguém salvou outra versão enquanto você editava. Recarregue para ver.', 409);
  const voltou = p.estado === 'enviado';
  const corpo = normalizarConteudo(conteudo);
  corpo.revisoes = revisoesQueValem(p.conteudo?.revisoes, corpo.pecas);
  const [n] = await tx`UPDATE vybe_planejamentos SET titulo=${texto(titulo, 160) || p.titulo},conteudo=${JSON.stringify(corpo)}::jsonb,
   versao=versao+1,estado=CASE WHEN estado='enviado' THEN 'revisar' ELSE estado END,
   link_hash=CASE WHEN estado='enviado' THEN NULL ELSE link_hash END,drive_doc_id=NULL,drive_pdf_id=NULL,atualizado_em=now() WHERE id=${id} RETURNING *`;
  await registrar(tx, id, 'editado', { autor: pessoa.id, versao: n.versao, texto: voltou ? 'Editado depois de enviado: o link anterior deixou de valer.' : null });
  return publico(n);
 });
}
// Gera o link de aprovação (segredo devolvido uma vez só) e marca como enviado.
export async function enviarAoCliente(sql, pessoa, { id }) {
 await exigir(sql);
 return sql.comTransacao(async (tx) => {
  const [p] = await tx`SELECT * FROM vybe_planejamentos WHERE id=${id} FOR UPDATE`;
  if (!p) throw erro('Planejamento não encontrado.', 404);
  await exigirEditor(tx, pessoa, p.cliente_id);
  if (!['revisar', 'ajustes', 'enviado'].includes(p.estado)) throw erro('Este planejamento já foi respondido pelo cliente.', 409);
  const token = randomBytes(24).toString('base64url');
  // Mandar de novo começa uma rodada nova: os pedidos da anterior saem das peças.
  const limpo = normalizarConteudo(p.conteudo);
  for (const x of limpo.pecas) delete x.ajuste_cliente;
  limpo.revisoes = revisoesQueValem(p.conteudo?.revisoes, limpo.pecas);
  const [n] = await tx`UPDATE vybe_planejamentos SET conteudo=${JSON.stringify(limpo)}::jsonb,estado='enviado',link_hash=${hashDoLink(token)},link_expira_em=now()+${DIAS_DO_LINK + ' days'}::interval,
   enviado_em=now(),respondido_em=NULL,resposta_nome=NULL,resposta_texto=NULL,atualizado_em=now() WHERE id=${id} RETURNING *`;
  await registrar(tx, id, 'enviado', { autor: pessoa.id, versao: n.versao });
  return { ...publico(n), token };
 });
}
// O head aprova direto, sem mandar ao cliente (Paulo, 20/10/2026: "tem
// cliente que não aprova, o head já aprova e o time faz"). Só o head do
// cliente e quem administra; depois segue o cadastro de sempre.
export async function aprovarPeloHead(sql, pessoa, { id, versao }) {
 await exigir(sql);
 return sql.comTransacao(async (tx) => {
  const [p] = await tx`SELECT * FROM vybe_planejamentos WHERE id=${id} FOR UPDATE`;
  if (!p) throw erro('Planejamento não encontrado.', 404);
  await exigirEditor(tx, pessoa, p.cliente_id);
  if (!['revisar', 'ajustes'].includes(p.estado)) throw erro(p.estado === 'enviado' ? 'O planejamento está com o cliente. Reabra para aprovar pelo head.' : 'Este planejamento já foi aprovado.', 409);
  if (versao !== undefined && Number(versao) !== Number(p.versao)) throw erro('O planejamento mudou enquanto você olhava. Recarregue.', 409);
  const [quem] = await tx`SELECT nome FROM vybe_pessoas WHERE id=${pessoa.id}`;
  const nome = `${quem?.nome || 'Head'} (head)`;
  const [n] = await tx`UPDATE vybe_planejamentos SET estado='aprovado',link_hash=NULL,respondido_em=now(),resposta_nome=${nome},resposta_texto=NULL,atualizado_em=now() WHERE id=${id} RETURNING *`;
  await registrar(tx, id, 'aprovado', { autor: pessoa.id, versao: n.versao, texto: 'Aprovado pelo head, sem envio ao cliente.' });
  return publico(n);
 });
}
export async function mudarEstadoInterno(sql, pessoa, { id, estado }) {
 await exigir(sql);
 if (!['cadastrado', 'arquivado', 'revisar'].includes(estado)) throw erro('Situação inválida.');
 return sql.comTransacao(async (tx) => {
  const [p] = await tx`SELECT * FROM vybe_planejamentos WHERE id=${id} FOR UPDATE`;
  if (!p) throw erro('Planejamento não encontrado.', 404);
  await exigirEditor(tx, pessoa, p.cliente_id);
  if (estado === 'cadastrado' && p.estado !== 'aprovado') throw erro('Só se marca como cadastrado depois que o cliente aprovar.', 409);
  const [n] = await tx`UPDATE vybe_planejamentos SET estado=${estado},link_hash=CASE WHEN ${estado} IN ('revisar','arquivado') THEN NULL ELSE link_hash END,atualizado_em=now() WHERE id=${id} RETURNING *`;
  await registrar(tx, id, estado === 'revisar' ? 'editado' : estado, { autor: pessoa.id, versao: n.versao, texto: estado === 'revisar' ? 'Reaberto para revisão.' : null });
  return publico(n);
 });
}
// --- Cadastrar as peças aprovadas -------------------------------------------------
// Paulo, 20/10/2026: "tiver tudo ok ele poder cadastrar cada demanda com um
// simples botão". Uma transação: ou entram todas, ou nenhuma; o planejamento
// vira "cadastrado" junto, então clicar de novo não duplica.
const somarDias = (iso, n) => { const x = new Date(`${iso}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const diaUtil = (iso) => { let x = iso; while ([0, 6].includes(new Date(`${x}T12:00:00Z`).getUTCDay())) x = somarDias(x, -1); return x; };
// Prazo de Ouro: 7 dias antes da veiculação (PRAZO_OURO_DIAS). Se já passou,
// hoje, mas nunca depois de 2 dias antes da veiculação (margem mínima do Paulo).
// Sábado e domingo voltam para a sexta.
// A regra mora em shared/prazo-interno.js (a mesma do bot e, depois, das telas).
export function prazoDaPeca(veiculacao, hoje) {
 return prazoInternoComum.prazoInterno(veiculacao, hoje);
}
// O que é conteúdo vai para Produção; "Outro" é pedido avulso e entra em Solicitações.
const FORMATO_DO_PAINEL = { Card: 'Card', Carrossel: 'Carrossel', Reels: 'Reels', Fotografia: 'Fotografia', 'Vídeo': 'Vídeo', Stories: 'Story', Outro: 'Avulso' };
// A peça inteira vai para a demanda (Paulo, 09/11/2026: "só cadastrou metade do conteúdo"). Antes iam só tema,
// legenda, referência e observação: as telas do carrossel (e o texto da arte do card), o objetivo, a linha e o
// ajuste pedido pelo cliente ficavam só no planejamento, e quem produz não via.
export function briefingDaPeca(p, mesTexto) {
 const telas = (Array.isArray(p.telas) ? p.telas : []).map((t, i) => `${i + 1}. ${t}`).join('\n');
 return [p.tema && `Tema: ${p.tema}`, p.linha && `Linha: ${p.linha}`, p.objetivo && `Objetivo: ${p.objetivo}`,
  telas && `${p.formato === 'Carrossel' ? 'Telas' : 'Texto da arte'}:\n${telas}`,
  p.legenda && `Legenda / roteiro:\n${p.legenda}`, p.referencia && `Referência: ${p.referencia}`,
  p.observacao && `Observação: ${p.observacao}`, p.ajuste_cliente && `Ajuste pedido pelo cliente: ${p.ajuste_cliente}`,
  `Do planejamento de ${mesTexto}, aprovado pelo cliente.`].filter(Boolean).join('\n\n');
}
// O briefing como saía até 09/11/2026: só serve para reconhecer a demanda que ninguém editou depois (completarBriefings).
export function briefingAntigoDaPeca(p, mesTexto) {
 return [p.tema && `Tema: ${p.tema}`, p.legenda && `Legenda / roteiro:\n${p.legenda}`, p.referencia && `Referência: ${p.referencia}`,
  p.observacao && `Observação: ${p.observacao}`, `Do planejamento de ${mesTexto}, aprovado pelo cliente.`].filter(Boolean).join('\n\n');
}
const mesPorExtenso = (p) => new Date(`${publico(p).mes}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
// O que a peça do planejamento tem e o briefing da demanda não (para o Augusto: "falta X; está na peça N do
// planejamento P"). Compara sem acento, caixa e espaço; tela curta demais (<4 letras) não conta.
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export function faltaNoBriefing(peca, briefing) {
 const b = semAcento(briefing), tem = (t) => semAcento(t).length < 4 || b.includes(semAcento(t));
 const falta = [];
 const telas = (peca.telas || []).map((t, i) => ({ n: i + 1, texto: t })).filter((t) => !tem(t.texto));
 if (telas.length) falta.push({ campo: 'telas', telas });
 for (const campo of ['objetivo', 'linha', 'ajuste_cliente', 'legenda']) if (peca[campo] && !tem(peca[campo])) falta.push({ campo });
 return falta;
}
// Consulta 'planejamento_pecas' do assistente (agentes do VYBES, só leitura, privado da administração): cada demanda
// ABERTA que veio de planejamento e está incompleta ou em "Falta Info", com a peça de origem e o briefing atual.
export async function planejamentoPecasParaAgente(sql) {
 if (!(await planejamentosProntos(sql))) return { pecas: [], total_ligadas: 0 };
 const planos = await sql`SELECT p.id,p.mes,p.conteudo,c.nome AS cliente FROM vybe_planejamentos p JOIN vybe_clientes c ON c.id=p.cliente_id
  WHERE p.estado='cadastrado' ORDER BY p.mes DESC LIMIT 40`;
 const ligadas = [];
 for (const p of planos) normalizarConteudo(p.conteudo).pecas.forEach((peca, i) => { if (peca.conteudo_id) ligadas.push({ p, peca, n: i + 1 }); });
 if (!ligadas.length) return { pecas: [], total_ligadas: 0 };
 const linhas = await sql`SELECT c.id::text AS id,c.titulo,c.briefing,c.status_chave,COALESCE(s.rotulo,c.status_chave) AS status,COALESCE(s.final,false) AS final
  FROM vybe_conteudos c LEFT JOIN vybe_status s ON s.board_id=c.board_id AND s.chave=c.status_chave
  WHERE c.id = ANY(${ligadas.map((x) => x.peca.conteudo_id)}::bigint[]) AND c.removido_em IS NULL`;
 const porId = new Map(linhas.map((l) => [l.id, l]));
 const pecas = [];
 for (const { p, peca, n } of ligadas) {
  const c = porId.get(peca.conteudo_id);
  if (!c || c.final) continue;
  const falta = faltaNoBriefing(peca, c.briefing), faltaInfo = c.status_chave === 'falta_info';
  if (!falta.length && !faltaInfo) continue;
  pecas.push({
   conteudo_id: c.id, ref: `vybe:${c.id}`, titulo: c.titulo, status: c.status, status_chave: c.status_chave, falta_info: faltaInfo,
   cliente: p.cliente, planejamento_id: String(p.id), mes: publico(p).mes.slice(0, 7), peca_n: n,
   peca: { formato: peca.formato, data: peca.data, tema: peca.tema, linha: peca.linha, objetivo: peca.objetivo, telas: peca.telas, ajuste_cliente: peca.ajuste_cliente || '' },
   briefing: String(c.briefing || '').slice(0, 2500), falta,
  });
 }
 return { pecas: pecas.slice(0, 60), total_ligadas: ligadas.length };
}
// destinos: por formato do planejamento, o que a regra do cadastro decidiu
// (cadastrosDestiny no navegador: board, grupo, status, captação e equipe).
// Quem recebe cada peça (Paulo, 09/11/2026: "colocar no prazo certinho de acordo com a carga de quem vai fazer e
// distribuir pra pessoa certa"): da equipe do formato, quem tem MENOS peças abertas até a veiculação, contando as
// que este mesmo cadastro já distribuiu; no empate, quem mais fez peças deste cliente nos últimos 120 dias. Antes ia
// tudo para quem mais fez peças do cliente (o planejamento de novembro pôs o lote inteiro com a mesma pessoa).
// O prazo é o Prazo de Ouro, mas não num dia em que essa pessoa já passou da régua (6 peças, ou 4 vídeos): vai para
// o dia útil mais perto que tenha vaga, até 2 dias antes da veiculação.
export const REGUA_CADASTRO = Object.freeze({ pecas: 6, videos: 4 });
export async function cadastrarPecas(sql, quem, { id, versao, destinos }) {
 await exigir(sql);
 const pessoa = quem?.pessoa;
 return sql.comTransacao(async (tx) => {
  const [p] = await tx`SELECT p.*,c.nome AS cliente FROM vybe_planejamentos p JOIN vybe_clientes c ON c.id=p.cliente_id WHERE p.id=${id} FOR UPDATE OF p`;
  if (!p) throw erro('Planejamento não encontrado.', 404);
  await exigirEditor(tx, pessoa, p.cliente_id);
  if (p.estado === 'cadastrado') throw erro('As peças deste planejamento já foram cadastradas.', 409);
  if (p.estado !== 'aprovado') throw erro('Só dá para cadastrar depois que o cliente aprovar.', 409);
  if (Number(versao) !== Number(p.versao)) throw erro('O planejamento mudou enquanto você olhava. Recarregue.', 409);
  const conteudo = normalizarConteudo(p.conteudo);
  const [{ hoje }] = await tx`SELECT (now() AT TIME ZONE 'America/Bahia')::date::text AS hoje`;
  const mesTexto = mesPorExtenso(p);
  const historico = new Map(), carga = new Map(); // carga: uid → Map(dia → {n, v}), já com o que este cadastro distribuiu
  const ehVideo = (f) => /reels|v[ií]deo/i.test(String(f || ''));
  const cargaDe = async (ids) => {
   const faltam = ids.filter((u) => !carga.has(u));
   if (!faltam.length) return;
   for (const u of faltam) carga.set(u, new Map());
   const linhas = await tx`SELECT pe.monday_user_id AS uid, c.prazo::text AS dia, count(*)::int AS n,
     count(*) FILTER (WHERE c.formato ~* '(reels|v[ií]deo)')::int AS v
    FROM vybe_conteudo_responsaveis r JOIN vybe_pessoas pe ON pe.id=r.pessoa_id JOIN vybe_conteudos c ON c.id=r.conteudo_id
    LEFT JOIN vybe_status s ON s.board_id=c.board_id AND s.chave=c.status_chave
    WHERE pe.monday_user_id = ANY(${faltam}::text[]) AND c.removido_em IS NULL AND c.board_id=${BOARD_PRODUCAO}
     AND NOT COALESCE(s.final, false) AND c.prazo >= ${hoje}::date AND c.prazo <= ${hoje}::date + 90
    GROUP BY 1, 2`;
   for (const l of linhas) carga.get(String(l.uid)).set(l.dia, { n: l.n, v: l.v });
  };
  const doCliente = async (ids) => {
   const chave = ids.join(',');
   if (!historico.has(chave)) {
    const linhas = await tx`SELECT pe.monday_user_id AS uid, count(DISTINCT r.conteudo_id)::int AS n FROM vybe_conteudo_responsaveis r
     JOIN vybe_pessoas pe ON pe.id=r.pessoa_id JOIN vybe_conteudo_clientes cc ON cc.conteudo_id=r.conteudo_id JOIN vybe_conteudos c ON c.id=r.conteudo_id
     WHERE cc.cliente_id=${p.cliente_id} AND pe.monday_user_id = ANY(${ids}::text[]) AND c.removido_em IS NULL
      AND COALESCE(c.veiculacao, c.prazo) >= (now() AT TIME ZONE 'America/Bahia')::date - 120
     GROUP BY 1`;
    historico.set(chave, new Map(linhas.map((l) => [String(l.uid), l.n])));
   }
   return historico.get(chave);
  };
  const noDia = (u, d) => carga.get(u)?.get(d) || { n: 0, v: 0 };
  const cheio = (u, d, video) => { const x = noDia(u, d); return x.n >= REGUA_CADASTRO.pecas || (video && x.v >= REGUA_CADASTRO.videos); };
  // Equipe de um: vai para ela. Equipe de vários: um só, pela carga até a veiculação e depois pelo histórico do cliente.
  const quemFaz = async (equipe, veiculacao) => {
   const ids = (Array.isArray(equipe) ? equipe : []).map(String).filter((x) => /^\d{1,18}$/.test(x)).slice(0, 12);
   await cargaDe(ids);
   if (ids.length <= 1) return ids;
   const hist = await doCliente(ids), ate = veiculacao || somarDias(hoje, 14);
   const ate1 = (u) => [...(carga.get(u) || new Map())].reduce((t, [d, x]) => t + (d >= hoje && d <= ate ? x.n : 0), 0);
   return [[...ids].sort((a, b) => ate1(a) - ate1(b) || (hist.get(b) || 0) - (hist.get(a) || 0) || a.localeCompare(b))[0]];
  };
  // Prazo de Ouro (ou o do head); se a pessoa já está cheia nesse dia, o dia útil mais perto com vaga, até 2 dias antes.
  const prazoPara = (base, veiculacao, u, video, fixo) => {
   if (!u || fixo || !cheio(u, base, video)) return base;
   const limite = diaUtil(somarDias(veiculacao, -2)), dias = [];
   for (let d = hoje; d <= limite; d = somarDias(d, 1)) if (![0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay())) dias.push(d);
   const perto = (d) => Math.abs(Date.parse(d) - Date.parse(base));
   const livres = dias.filter((d) => !cheio(u, d, video)).sort((a, b) => perto(a) - perto(b) || a.localeCompare(b));
   return livres[0] || base;
  };
  const anotar = (u, d, video) => { if (!carga.has(u)) carga.set(u, new Map()); const x = { ...noDia(u, d) }; x.n++; if (video) x.v++; carga.get(u).set(d, x); };
  const criadas = [];
  for (const peca of conteudo.pecas) {
   if (peca.conteudo_id) continue;
   if (!peca.data) throw erro(`A peça "${peca.tema || peca.formato}" está sem dia. Reabra o planejamento e preencha.`, 400);
   const formato = FORMATO_DO_PAINEL[peca.formato] || 'Card';
   const d = destinos?.[peca.formato] || {}, avulso = peca.formato === 'Outro', video = ehVideo(formato);
   const responsaveis = avulso ? [] : await quemFaz(d.responsaveis, peca.data);
   const prazo = prazoPara(peca.prazo || prazoDaPeca(peca.data, hoje), peca.data, responsaveis.length === 1 ? responsaveis[0] : null, video, Boolean(peca.prazo));
   for (const u of responsaveis) anotar(u, prazo, video);
   const r = await criarConteudoNaTransacao(tx, quem, {
    board: avulso ? BOARD_DEMANDAS : BOARD_PRODUCAO, titulo: `${formato} - ${peca.tema || 'Sem tema'}`.slice(0, 240), cliente: p.cliente, formato,
    prazo, veiculacao: peca.data, status: avulso ? 'nova_demanda' : d.status || 'a_fazer', grupo_id: avulso ? null : d.grupo_id || null,
    briefing: briefingDaPeca(peca, mesTexto), tipo_conteudo: avulso ? null : 3,
    captacao: avulso ? null : d.captacao || null, responsaveis,
   });
   peca.conteudo_id = String(r.conteudo_id);
   criadas.push(r);
  }
  if (!criadas.length) throw erro('Este planejamento não tem peças para cadastrar.', 400);
  const [n] = await tx`UPDATE vybe_planejamentos SET conteudo=${JSON.stringify(conteudo)}::jsonb,estado='cadastrado',atualizado_em=now() WHERE id=${id} RETURNING *`;
  await registrar(tx, id, 'cadastrado', { autor: pessoa.id, versao: n.versao, texto: `${criadas.length} ${criadas.length === 1 ? 'peça cadastrada' : 'peças cadastradas'} pelo botão.` });
  return { planejamento: { ...publico(n), cliente: p.cliente }, criadas: criadas.map((c) => ({ conteudo_id: String(c.conteudo_id), titulo: c.titulo })) };
 });
}
// Completa as demandas de um planejamento já cadastrado com o que ficou de fora (telas, objetivo, linha, ajuste).
// Só troca o briefing que está EXATAMENTE como o cadastro antigo deixou: se alguém do time já mexeu, não sobrescreve
// e devolve o título para conferir à mão. Rodar de novo não muda nada (o que já está completo fica).
export async function completarBriefings(sql, quem, { id }) {
 await exigir(sql);
 const pessoa = quem?.pessoa;
 return sql.comTransacao(async (tx) => {
  const [p] = await tx`SELECT p.*,c.nome AS cliente FROM vybe_planejamentos p JOIN vybe_clientes c ON c.id=p.cliente_id WHERE p.id=${id} FOR UPDATE OF p`;
  if (!p) throw erro('Planejamento não encontrado.', 404);
  await exigirEditor(tx, pessoa, p.cliente_id);
  if (p.estado !== 'cadastrado') throw erro('Só planejamento já cadastrado tem demandas para completar.', 409);
  const mesTexto = mesPorExtenso(p), pecas = normalizarConteudo(p.conteudo).pecas.filter((x) => x.conteudo_id);
  const ids = pecas.map((x) => x.conteudo_id);
  const linhas = ids.length ? await tx`SELECT id::text AS id,titulo,briefing FROM vybe_conteudos WHERE id = ANY(${ids}::bigint[]) AND removido_em IS NULL` : [];
  const porId = new Map(linhas.map((l) => [l.id, l]));
  const out = { completadas: [], ja_completas: 0, editadas: [], sem_demanda: 0 };
  for (const peca of pecas) {
   const c = porId.get(peca.conteudo_id);
   if (!c) { out.sem_demanda++; continue; }
   const atual = String(c.briefing || '').replace(/\r\n/g, '\n').trim(), novo = briefingDaPeca(peca, mesTexto);
   if (atual === novo) { out.ja_completas++; continue; }
   if (atual !== briefingAntigoDaPeca(peca, mesTexto)) { out.editadas.push({ conteudo_id: c.id, titulo: c.titulo }); continue; }
   await tx`UPDATE vybe_conteudos SET briefing=${novo},atualizado_em=NOW() WHERE id=${c.id}`;
   await tx`INSERT INTO vybe_conteudo_eventos (conteudo_id,tipo,de,para,autor_id) VALUES (${c.id},'briefing','tinha','tem',${pessoa?.id || null})`;
   out.completadas.push({ conteudo_id: c.id, titulo: c.titulo });
  }
  if (out.completadas.length)
   await registrar(tx, id, 'comentario', { autor: pessoa.id, versao: p.versao, texto: `${out.completadas.length} ${out.completadas.length === 1 ? 'demanda completada' : 'demandas completadas'} com telas, objetivo e linha da peça.` });
  return out;
 });
}
export async function comentarPlanejamento(sql, pessoa, { id, texto: t }) {
 await exigir(sql);
 const limpo = texto(t, 4000);
 if (!limpo) throw erro('Escreva o comentário.');
 const [p] = await sql`SELECT id FROM vybe_planejamentos WHERE id=${id}`;
 if (!p) throw erro('Planejamento não encontrado.', 404);
 await registrar(sql, id, 'comentario', { autor: pessoa.id, texto: limpo });
 return { ok: true };
}
export async function registrarArquivos(sql, id, { docId, pdfId, versao = null }) {
 // Arquivos de uma geração lenta não podem substituir os de uma edição posterior.
 const linhas = await sql`UPDATE vybe_planejamentos SET drive_doc_id=COALESCE(${docId || null},drive_doc_id),drive_pdf_id=COALESCE(${pdfId || null},drive_pdf_id)
  WHERE id=${id} AND (${versao}::int IS NULL OR versao=${versao}) RETURNING id`;
 return linhas.length > 0;
}
export async function registrarEvento(sql, id, tipo, opcoes) { await registrar(sql, id, tipo, opcoes); }

// --- Cliente (link externo) --------------------------------------------------------
export async function planejamentoDoLink(sql, token) {
 await exigir(sql);
 if (!/^[A-Za-z0-9_-]{20,64}$/.test(String(token || ''))) throw erro('Link inválido.', 404);
 const [p] = await sql`SELECT p.*,c.nome AS cliente,c.identidade FROM vybe_planejamentos p JOIN vybe_clientes c ON c.id=p.cliente_id WHERE p.link_hash=${hashDoLink(token)}`;
 if (!p) throw erro('Este link não vale mais. Peça um novo à Vybe.', 404);
 if (p.link_expira_em && new Date(p.link_expira_em) < new Date() && p.estado === 'enviado') throw erro('Este link expirou. Peça um novo à Vybe.', 410);
 return publico(p);
}
// ajustesPecas: { índice da peça: texto } — o cliente pode pedir ajuste peça a
// peça (Paulo, 20/10/2026). Qualquer peça com ajuste devolve o planejamento
// inteiro ao head; o cadastro continua só depois de tudo aprovado. A mesma
// regra vale para o link e para o VybeHub (responderDoPortal).
function lerResposta({ acao, nome, texto: t, ajustesPecas = {} }) {
 if (!['aprovar', 'ajustes'].includes(acao)) throw erro('Resposta inválida.');
 const quem = texto(nome, 80), geral = texto(t, 4000);
 const porPeca = Object.entries(ajustesPecas && typeof ajustesPecas === 'object' ? ajustesPecas : {})
  .map(([i, v]) => [Number(i), texto(v, 1500)]).filter(([i, v]) => Number.isInteger(i) && i >= 0 && i < 200 && v);
 if (!quem) throw erro('Escreva seu nome.');
 return { acao, quem, geral, porPeca };
}
async function aplicarResposta(tx, p, { acao, quem, geral, porPeca }, origem = '') {
 const conteudo = normalizarConteudo(p.conteudo);
 const rev = conteudo.revisoes, agora = new Date().toISOString();
 // Pedidos que chegam junto com a resposta (página antiga do link) viram decisão da peça.
 for (const [i, v] of porPeca) { const x = conteudo.pecas[i]; if (x) (rev[assinaturaDaPeca(x)] ||= {}).cliente = { estado: 'ajuste', nota: v, nome: quem, em: agora }; }
 // "Aprovar": o que o cliente não marcou fica aprovado junto.
 if (acao === 'aprovar') for (const x of conteudo.pecas) { const r = (rev[assinaturaDaPeca(x)] ||= {}); if (!r.cliente) r.cliente = { estado: 'aprovada', nota: '', nome: quem, em: agora }; }
 const ajustes = conteudo.pecas.map((x, i) => [i, x, rev[assinaturaDaPeca(x)]?.cliente]).filter(([, , c]) => c?.estado === 'ajuste');
 if (acao === 'ajustes' && !geral && !ajustes.length) throw erro('Conte o que precisa mudar: no geral ou em alguma peça.');
 const estado = acao === 'aprovar' && !ajustes.length ? 'aprovado' : 'ajustes';
 const dia = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : 'sem data');
 const comentario = [geral, ...ajustes.map(([i, x, c]) => `Peça ${i + 1} (${x.formato}, ${dia(x.data)}${x.tema ? ` · ${x.tema}` : ''}): ${c.nota}`)].filter(Boolean).join('\n') || null;
 const [n] = await tx`UPDATE vybe_planejamentos SET conteudo=${JSON.stringify(conteudo)}::jsonb,estado=${estado},respondido_em=now(),resposta_nome=${quem},resposta_texto=${comentario},atualizado_em=now() WHERE id=${p.id} RETURNING *`;
 await registrar(tx, p.id, estado === 'aprovado' ? 'aprovado' : 'ajustes', { externo: quem + origem, texto: comentario, versao: n.versao });
 return n;
}
// Uma decisão do cliente numa peça, salva na hora (sem concluir a resposta).
function lerMarca({ assinatura, estado, nota, nome }) {
 if (!/^[0-9a-f]{12}$/.test(String(assinatura || ''))) throw erro('Peça inválida.');
 if (!['aprovada', 'ajuste', 'limpar'].includes(estado)) throw erro('Escolha aprovar ou pedir ajuste.');
 const quem = texto(nome, 80), n = texto(nota, 1500);
 if (!quem) throw erro('Escreva seu nome no topo antes de responder.');
 if (estado === 'ajuste' && !n) throw erro('Conte o que precisa mudar nesta peça.');
 return { assinatura, estado, nota: n, quem };
}
async function aplicarMarca(tx, p, m) {
 const conteudo = normalizarConteudo(p.conteudo);
 const peca = conteudo.pecas.find((x) => assinaturaDaPeca(x) === m.assinatura);
 if (!peca) throw erro('Esta peça mudou. Recarregue a página para ver a versão nova.', 409);
 const r = (conteudo.revisoes[m.assinatura] ||= {});
 if (m.estado === 'limpar') delete r.cliente;
 else r.cliente = { estado: m.estado, nota: m.nota, nome: m.quem, em: new Date().toISOString() };
 if (!r.head && !r.cliente) delete conteudo.revisoes[m.assinatura];
 await tx`UPDATE vybe_planejamentos SET conteudo=${JSON.stringify(conteudo)}::jsonb,atualizado_em=now() WHERE id=${p.id}`;
 return resumoDaRevisao(pecasComRevisao(conteudo, { paraCliente: true }));
}
export async function marcarPecaPorLink(sql, token, corpo) {
 await exigir(sql);
 const m = lerMarca(corpo);
 return sql.comTransacao(async (tx) => {
  const [p] = await tx`SELECT * FROM vybe_planejamentos WHERE link_hash=${hashDoLink(token)} FOR UPDATE`;
  if (!p || p.estado !== 'enviado') throw erro('Este planejamento não está mais esperando sua resposta.', 409);
  return aplicarMarca(tx, p, m);
 });
}
// Revisão interna do head, peça a peça, antes de mandar ao cliente.
export async function revisarPecaHead(sql, pessoa, { id, assinatura, estado, nota }) {
 await exigir(sql);
 if (!/^[0-9a-f]{12}$/.test(String(assinatura || ''))) throw erro('Peça inválida.');
 if (!['ok', 'ajustar', 'limpar'].includes(estado)) throw erro('Escolha OK ou ajustar.');
 const n = texto(nota, 1500);
 if (estado === 'ajustar' && !n) throw erro('Escreva o que ajustar nesta peça.');
 return sql.comTransacao(async (tx) => {
  const [p] = await tx`SELECT * FROM vybe_planejamentos WHERE id=${id} FOR UPDATE`;
  if (!p) throw erro('Planejamento não encontrado.', 404);
  await exigirEditor(tx, pessoa, p.cliente_id);
  if (!['revisar', 'ajustes'].includes(p.estado)) throw erro('A revisão interna é antes de mandar ao cliente. Reabra o planejamento para revisar.', 409);
  const conteudo = normalizarConteudo(p.conteudo);
  if (!conteudo.pecas.some((x) => assinaturaDaPeca(x) === assinatura)) throw erro('Esta peça mudou. Recarregue para ver a versão nova.', 409);
  const [quem] = await tx`SELECT nome FROM vybe_pessoas WHERE id=${pessoa.id}`;
  const r = (conteudo.revisoes[assinatura] ||= {});
  if (estado === 'limpar') delete r.head; else r.head = { estado, nota: n, por: quem?.nome || '', em: new Date().toISOString() };
  if (!r.head && !r.cliente) delete conteudo.revisoes[assinatura];
  await tx`UPDATE vybe_planejamentos SET conteudo=${JSON.stringify(conteudo)}::jsonb,atualizado_em=now() WHERE id=${p.id}`;
  // O pedido do head some da revisão quando a peça é editada (revisoesQueValem). Fica também no histórico, no mesmo
  // formato do pedido do cliente, para o Augusto aprender com ele depois (server/copy-cliente.js; Paulo, 09/11/2026).
  if (estado === 'ajustar') {
   const i = conteudo.pecas.findIndex((x) => assinaturaDaPeca(x) === assinatura);
   await registrar(tx, p.id, 'comentario', { autor: pessoa.id, versao: p.versao, texto: `Ajuste do head (${(quem?.nome || 'head').slice(0, 60)}) na Peça ${i + 1} (${rotuloDaPeca(conteudo.pecas[i])}): ${n}`.slice(0, 4000) });
  }
  return resumoDaRevisao(pecasComRevisao(conteudo));
 });
}
export async function responderDoCliente(sql, token, corpo) {
 await exigir(sql);
 const r = lerResposta(corpo);
 return sql.comTransacao(async (tx) => {
  const [p] = await tx`SELECT * FROM vybe_planejamentos WHERE link_hash=${hashDoLink(token)} FOR UPDATE`;
  if (!p) throw erro('Este link não vale mais. Peça um novo à Vybe.', 404);
  if (p.estado !== 'enviado') return { ...publico(p), repetido: true };
  if (p.link_expira_em && new Date(p.link_expira_em) < new Date()) throw erro('Este link expirou. Peça um novo à Vybe.', 410);
  return publico(await aplicarResposta(tx, p, r));
 });
}

// --- VybeHub (portal do cliente) --------------------------------------------------
// Paulo, 20/10/2026: o cliente aprova pelo VybeHub dele. O portal chama o
// painel com a chave PORTAL_CHAVE (planejamentos-api.js) e o nome do cliente
// logado; as regras continuam só aqui. O cliente vê o que já foi mandado a
// ele (enviado, ajustes, aprovado, cadastrado), nunca o rascunho do head.
const VISIVEL_AO_CLIENTE = ['enviado', 'ajustes', 'aprovado', 'cadastrado'];
const doPortal = (p) => ({ id: String(p.id), mes: publico(p).mes, titulo: p.titulo, versao: p.versao, estado: p.estado,
 conteudo: (() => { const c = normalizarConteudo(p.conteudo); const { revisoes, ...resto } = c; return { ...resto, pecas: pecasComRevisao(c, { paraCliente: true }) }; })(), resposta_nome: p.resposta_nome, resposta_texto: p.resposta_texto,
 respondido_em: p.respondido_em, enviado_em: p.enviado_em, logo: p.identidade?.logo || null });
export async function planejamentosDoPortal(sql, { cliente }) {
 if (!await planejamentosProntos(sql)) return { cliente: null, planejamentos: [] };
 const c = await clientePorNomeOuId(sql, cliente);
 const linhas = await sql`SELECT p.*,cl.identidade FROM vybe_planejamentos p JOIN vybe_clientes cl ON cl.id=p.cliente_id
  WHERE p.cliente_id=${c.id} AND p.estado = ANY(${VISIVEL_AO_CLIENTE}) ORDER BY p.mes DESC LIMIT 12`;
 return { cliente: c.nome, planejamentos: linhas.map(doPortal) };
}
export async function planejamentoDoPortal(sql, { cliente, id }) {
 await exigir(sql);
 const c = await clientePorNomeOuId(sql, cliente);
 const [p] = await sql`SELECT p.*,cl.nome AS cliente,cl.identidade FROM vybe_planejamentos p JOIN vybe_clientes cl ON cl.id=p.cliente_id WHERE p.id=${id} AND p.cliente_id=${c.id} AND p.estado = ANY(${VISIVEL_AO_CLIENTE})`;
 if (!p) throw erro('Planejamento não encontrado.', 404);
 return publico(p);
}
export async function marcarPecaDoPortal(sql, { cliente, id, versao, ...corpo }) {
 await exigir(sql);
 const m = lerMarca(corpo);
 const c = await clientePorNomeOuId(sql, cliente);
 return sql.comTransacao(async (tx) => {
  const [p] = await tx`SELECT * FROM vybe_planejamentos WHERE id=${id} AND cliente_id=${c.id} FOR UPDATE`;
  if (!p) throw erro('Planejamento não encontrado.', 404);
  if (p.estado !== 'enviado') throw erro('Este planejamento não está mais esperando sua resposta.', 409);
  if (Number(versao) !== Number(p.versao)) throw erro('A Vybe mandou uma versão nova. Recarregue a página para ver.', 409);
  return aplicarMarca(tx, p, m);
 });
}
export async function responderDoPortal(sql, { cliente, id, versao, ...corpo }) {
 await exigir(sql);
 const r = lerResposta(corpo);
 const c = await clientePorNomeOuId(sql, cliente);
 return sql.comTransacao(async (tx) => {
  const [p] = await tx`SELECT p.*,cl.identidade FROM vybe_planejamentos p JOIN vybe_clientes cl ON cl.id=p.cliente_id WHERE p.id=${id} AND p.cliente_id=${c.id} FOR UPDATE OF p`;
  if (!p) throw erro('Planejamento não encontrado.', 404);
  if (p.estado !== 'enviado') throw erro(p.estado === 'revisar' ? 'A Vybe está ajustando este planejamento. Ele volta para você em breve.' : 'Este planejamento já foi respondido.', 409);
  if (Number(versao) !== Number(p.versao)) throw erro('A Vybe mandou uma versão nova. Recarregue a página para ver.', 409);
  const n = await aplicarResposta(tx, p, r, ' (VybeHub)');
  return doPortal({ ...n, identidade: p.identidade });
 });
}
export { ESTADOS };

// Aviso do head: alertas das peças dos clientes em que a pessoa é head (quem
// administra vê todos), por cliente, só onde há algo.
export async function alertasDoHead(sql, pessoa) {
 const ids = pessoa?.admin ? null : (await sql`SELECT cliente_id FROM vybe_cliente_pessoas WHERE pessoa_id=${pessoa?.id ?? null}`).map((h) => String(h.cliente_id));
 if (ids && !ids.length) return [];
 const por = await alertasDosClientes(sql, { clienteIds: ids });
 const nomes = new Map((await sql`SELECT id,nome FROM vybe_clientes`).map((c) => [String(c.id), c.nome]));
 return [...por.entries()].filter(([, a]) => a.total).map(([id, a]) => ({ cliente_id: id, cliente: nomes.get(id) || '', ...a }))
  .sort((x, y) => y.total - x.total);
}
