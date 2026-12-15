// A ARTE DA PEÇA para ver na hora (o olhinho) e a coluna Arquivo das linhas. Módulo puro.
// Junta os anexos da peça com o que está na pasta do link de entrega, como a conferência do sistema anterior
// (juntarArquivosDaPeca e midiaDaConferencia, vybe-portoes.js): sem repetir, na ordem do número no nome (01, 02…).
import type { Anexo } from './peca.ts';

export type ItemDaEntrega = { id?: string; tipo?: string; nome?: string; abrir?: string; thumb?: string | null; grande?: string | null; quadro?: string | null };
export type PreviaDaEntrega = { tipo?: string; thumb?: string | null; abrir?: string; nome?: string; n?: number; link?: string; quadro?: string | null; video?: string; itens?: ItemDaEntrega[] };
// imagem: src é a imagem grande; vídeo: src toca aqui, player é o do Drive quando não dá para tocar por aqui.
export type Midia = { tipo: 'imagem' | 'video'; src: string; player?: string; mini: string; nome: string; abrir: string; baixar?: string; capa?: boolean };
export type Arte = { itens: Midia[]; abrir: string };
type ComChave = Midia & { chave: string };

const VIDEO = /^\.?(mp4|mov|webm|m4v|avi|mkv)$/i;
export const VIDEO_ANEXO_TETO = 60 * 1024 * 1024; // o teto de area=baixar (api/painel.js)
export const formatoDeVideo = (formato?: string) => /reels|v[ií]deo|audiovisual|motion/i.test(String(formato || ''));
const numeroDoNome = (nome: string) => { const m = String(nome || '').replace(/\.[a-z0-9]{2,5}$/i, '').match(/(\d{1,4})\D*$/); return m ? Number(m[1]) : Infinity; };
export const linkSeguro = (u?: string | null) => (/^(https?:\/\/|\/)/i.test(String(u || '')) ? String(u) : '');

function doAnexo(a: Anexo & { link_drive?: string | null }): ComChave {
  const video = VIDEO.test(String(a.file_extension || '')) || /\.(mp4|mov|webm|m4v)$/i.test(String(a.name || ''));
  const baixar = a.local_id ? `/api/painel?area=baixar&arquivo=${encodeURIComponent(a.local_id)}` : undefined;
  const base = { mini: a.url_thumbnail || '', nome: a.name || 'arquivo', abrir: linkSeguro(a.link_drive) || linkSeguro(a.public_url || a.url), baixar, chave: String(a.id || '') };
  if (!video) return { ...base, tipo: 'imagem', src: a.public_url || a.url || a.url_thumbnail || '' };
  const cabe = Boolean(baixar) && Number(a.file_size) > 0 && Number(a.file_size) <= VIDEO_ANEXO_TETO;
  return { ...base, tipo: 'video', src: cabe ? baixar! : '', player: a.id ? `https://drive.google.com/file/d/${encodeURIComponent(String(a.id))}/preview` : undefined };
}

function daEntrega(x: ItemDaEntrega & { video?: string }): ComChave | null {
  const base = { mini: linkSeguro(x.thumb), nome: x.nome || (x.tipo === 'video' ? 'Vídeo da entrega' : 'Arquivo da entrega'), abrir: linkSeguro(x.abrir), chave: String(x.id || '') };
  if (x.tipo === 'video') return x.quadro || x.video ? { ...base, tipo: 'video', src: linkSeguro(x.quadro || x.video) } : null;
  const src = linkSeguro(x.grande) || base.mini;
  return src ? { ...base, tipo: 'imagem', src } : null;
}

export function arteDaPeca(anexos: Anexo[] = [], previa: PreviaDaEntrega | null = null, formato = ''): Arte {
  // A prévia de um arquivo só vem sem "grande": a mesma miniatura assinada aceita outro tamanho.
  const unico = previa && !previa.itens?.length ? [{ ...previa, grande: previa.thumb ? previa.thumb.replace(/([?&]sz=)\d+/, '$11600') : '' }] : [];
  const vistos = new Set<string>(), juntos: ComChave[] = [];
  for (const m of [...anexos.map(doAnexo), ...(previa?.itens?.length ? previa.itens : unico).map(daEntrega)]) {
    if (!m || !(m.src || m.player)) continue;
    const chaves = [m.chave && `id:${m.chave}`, m.nome && `nome:${m.nome.trim().toLowerCase()}`].filter(Boolean) as string[];
    if (chaves.some((c) => vistos.has(c))) continue;
    chaves.forEach((c) => vistos.add(c)); juntos.push(m);
  }
  // Peça de vídeo: o vídeo vem primeiro e a imagem é a capa.
  const ehVideo = formatoDeVideo(formato) || (juntos.some((m) => m.tipo === 'video') && !/carrossel/i.test(formato));
  const ordem = juntos.map((m, i) => ({ m, i, v: ehVideo && m.tipo !== 'video' ? 1 : 0, n: numeroDoNome(m.nome) }))
    .sort((a, b) => a.v - b.v || (a.n === b.n ? 0 : a.n - b.n) || a.i - b.i);
  const itens = ordem.map(({ m }): Midia => { const { chave, ...resto } = m; void chave; return ehVideo && m.tipo === 'imagem' ? { ...resto, capa: true } : resto; });
  return { itens, abrir: linkSeguro(previa?.abrir || previa?.link) || itens[0]?.abrir || '' };
}

// Em que ordem adiantar as páginas: a que está à vista, a próxima, a anterior, e assim por diante.
export function ordemDeBusca(urls: string[], vez: number): string[] {
  const l = urls.map((u, i) => ({ u, d: i >= vez ? (i - vez) * 2 : (vez - i) * 2 + 1 })).filter((x) => x.u).sort((a, b) => a.d - b.d).map((x) => x.u);
  return [...new Set(l)];
}

// O que a coluna Arquivo mostra: a miniatura e para onde o link leva; sem nada, a linha oferece "Enviar".
export type ResumoDoArquivo = { mini: string; abrir: string; total: number; nome: string; entrega: boolean; video: boolean };
export function resumoDaLinha(arquivo: { thumb?: string | null; abrir?: string | null; nome?: string; total?: number; extensao?: string } | null | undefined, previa?: PreviaDaEntrega | null): ResumoDoArquivo | null {
  if (arquivo) return { mini: linkSeguro(arquivo.thumb), abrir: linkSeguro(arquivo.abrir), total: Number(arquivo.total) || 1, nome: arquivo.nome || 'arquivo', entrega: false, video: VIDEO.test(String(arquivo.extensao || '')) };
  const abrir = linkSeguro(previa?.link || previa?.abrir);
  if (!previa || !abrir) return null;
  return { mini: linkSeguro(previa.thumb), abrir, total: previa.itens?.length || 1, nome: previa.nome || 'Link de entrega', entrega: true, video: previa.tipo === 'video' };
}
export const dicaDoResumo = (r: ResumoDoArquivo) => `${r.nome}${r.total > 1 ? ` · ${r.total} arquivos` : ''} · ${r.entrega ? 'abrir o link de entrega' : 'abrir no Drive'}`;
export const linkValido = (t: string) => /^https?:\/\/[^\s]+\.[^\s]+/i.test(t.trim());
