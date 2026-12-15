// ROTEIROS, a biblioteca da Agenda (vybe-roteiros.js, lido por inteiro; inventário agenda-e-captacoes.md §9): cada doc do
// Google Docs com o cliente, as peças que descreve e os conteúdos do painel que saíram dele. Filtro, meses, o cartão
// laranja, os clientes, os corpos das gravações e os avisos. Módulo puro.
export type Conteudo = { id: string | number; titulo: string; formato?: string; veiculacao?: string | null; prazo?: string | null; status?: string; status_cor?: string; ligado?: boolean; sugerido?: boolean };
export type Roteiro = { id: string | number; doc_id?: string; titulo: string; cliente_id?: string | number | null; cliente?: string | null; criado_em: string; pecas: string[]; origem?: string; link: string; conteudos: Conteudo[] };
export type Filtro = { cliente: string; busca: string; soSem: boolean };
export const FILTRO_INICIAL: Filtro = { cliente: '', busca: '', soSem: false };

const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const dia = (iso?: string | null) => (iso ? `${iso.slice(8, 10)} de ${MES_CURTO[Number(iso.slice(5, 7)) - 1]}` : '');
export const mes = (iso: string) => { const m = MES[Number(iso.slice(5, 7)) - 1]; return `${m.charAt(0).toUpperCase()}${m.slice(1)} de ${iso.slice(0, 4)}`; };

// O filtro (rotFiltrados, :32): o cliente ("sem" = sem cliente), a busca no título, no cliente e nas peças, e "só os sem conteúdo".
export function filtrar(lista: Roteiro[], f: Filtro): Roteiro[] {
  const b = f.busca.trim().toLowerCase();
  return lista.filter((r) => (!f.cliente || (f.cliente === 'sem' ? !r.cliente_id : String(r.cliente_id) === f.cliente)) && (!b || `${r.titulo} ${r.cliente || ''} ${(r.pecas || []).join(' ')}`.toLowerCase().includes(b)) && (!f.soSem || !r.conteudos.length));
}
// Por mês, na ordem em que vieram (o servidor manda o mais novo primeiro); o título do mês só aparece com mais de um.
export function porMes(lista: Roteiro[]): { mes: string; titulo: string; roteiros: Roteiro[] }[] {
  const meses = [...new Set(lista.map((r) => r.criado_em.slice(0, 7)))];
  return meses.map((m) => { const l = lista.filter((r) => r.criado_em.startsWith(m)); return { mes: m, titulo: meses.length > 1 ? `${mes(m)} · ${pl(l.length, 'roteiro', 'roteiros')}` : '', roteiros: l }; });
}
export const subtitulo = (lista: Roteiro[]) => { const n = new Set(lista.flatMap((r) => r.conteudos.map((c) => String(c.id)))).size; return `${pl(lista.length, 'roteiro', 'roteiros')} · ${n === 1 ? '1 conteúdo saiu deles' : `${n} conteúdos saíram deles`}`; };
export const linhaDoRoteiro = (r: Roteiro) => [r.cliente || 'sem cliente', dia(r.criado_em), r.pecas.length ? pl(r.pecas.length, 'peça', 'peças') : ''].filter(Boolean).join(' · ');
export const avisoDoRoteiro = (r: Roteiro) => (!r.cliente_id ? 'sem cliente' : !r.conteudos.length ? 'sem conteúdo ligado' : '');
// O conteúdo ligado: o título sem o formato na frente e o dia de ir ao ar (rotv2CartaoHtml, :179).
export function conteudoDoCartao(c: Conteudo): { formato: string; texto: string } {
  const t = String(c.titulo || ''), f = String(c.formato || ''), sem = f && t.toLowerCase().startsWith(f.toLowerCase()) ? t.slice(f.length).replace(/^[\s\-–·:]+/, '') || t : t, d = c.veiculacao || c.prazo;
  return { formato: f, texto: `${sem}${d ? `, ${Number(d.slice(8, 10))}/${d.slice(5, 7)}` : ''}` };
}
export const linhaDoCandidato = (c: Conteudo) => { const d = c.veiculacao || c.prazo; return [c.formato, d ? `vai ao ar ${dia(d)}` : '', c.sugerido && !c.ligado ? 'parece deste roteiro' : ''].filter(Boolean).join(' · '); };
export const VAZIOS = { nenhum: ['Nenhum roteiro ainda', 'Inclua o link de um roteiro do Google Docs ou busque os roteiros da pasta da Vybe no Drive.'], filtro: ['Nenhum roteiro com esse filtro', 'Troque o cliente ou a busca.'],
  candidatos: (busca: string) => (busca ? 'Nenhum conteúdo com esse nome' : 'Nenhum conteúdo do cliente perto da data do roteiro') };

// O cartão laranja (rotv2Html, :210): o roteiro solto, ou tudo em dia.
export function laranja(lista: Roteiro[], soSem: boolean) {
  const sem = lista.filter((r) => !r.conteudos.length), semCliente = lista.filter((r) => !r.cliente_id).length, prim = sem.find((r) => r.cliente_id) || sem[0];
  if (prim) return { rotulo: 'roteiro solto', numero: String(sem.length), frase: sem.length === 1 ? 'roteiro sem conteúdo ligado' : 'roteiros sem conteúdo ligado', apoio: `${semCliente ? `${semCliente === 1 ? 'Um está' : `${semCliente} estão`} sem cliente. ` : ''}Sem ligar, a peça não sabe o que gravar.`,
    botao: prim.cliente_id ? 'Ligar conteúdos' : 'Escolher o cliente', acao: prim.cliente_id ? 'ligar' as const : 'editar' as const, roteiro: prim, ver: soSem ? 'Ver todos' : sem.length === 1 ? 'Ver o roteiro' : `Ver os ${sem.length}` };
  return { rotulo: 'roteiros em dia', numero: '', frase: lista.length ? 'Todo roteiro tem conteúdo ligado' : 'Nenhum roteiro ainda', apoio: lista.length ? 'Roteiro novo entra pelo link do Docs ou pela pasta do Drive.' : 'Inclua o link do Docs ou busque a pasta da Vybe no Drive.', botao: 'Incluir roteiro', acao: 'incluir' as const, roteiro: null, ver: '' };
}
// Os clientes que têm roteiro, do que tem mais para o que tem menos; "Sem cliente" por último.
export function porCliente(lista: Roteiro[]): { id: string; nome: string; n: number }[] {
  const m = new Map<string, { id: string; nome: string; n: number }>();
  for (const r of lista) if (r.cliente_id) { const k = String(r.cliente_id); m.set(k, { id: k, nome: r.cliente || '', n: (m.get(k)?.n || 0) + 1 }); }
  const sem = lista.filter((r) => !r.cliente_id).length;
  return [...[...m.values()].sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR')), ...(sem ? [{ id: 'sem', nome: 'Sem cliente', n: sem }] : [])];
}
export const totalDeRoteiros = (n: number) => pl(n, 'roteiro', 'roteiros');

// As gravações (todas POST /api/painel?area=roteiros, sem Desfazer).
export const linkDoDocs = (l: string) => /docs\.google\.com\/document\//.test(l);
export const recusaDeIncluir = (link: string, titulo: string) => (!linkDoDocs(link) ? 'Cole o link do Google Docs do roteiro.' : !titulo.trim() ? 'Dê um nome ao roteiro.' : titulo.trim().length > 300 ? 'O nome passou de 300 caracteres.' : '');
export const recusaDeEditar = (titulo: string) => (!titulo.trim() ? 'Dê um nome ao roteiro.' : titulo.trim().length > 300 ? 'O nome passou de 300 caracteres.' : '');
export const CORPO = {
  incluir: (link: string, titulo: string, cliente_id: string) => ({ acao: 'incluir', link: link.trim(), titulo: titulo.trim(), cliente_id }),
  editar: (id: Roteiro['id'], titulo: string, cliente_id: string) => ({ acao: 'editar', id, titulo: titulo.trim(), cliente_id }),
  tirar: (id: Roteiro['id']) => ({ acao: 'editar', id, remover: true }), drive: () => ({ acao: 'drive' }),
  ligar: (roteiro_id: Roteiro['id'], conteudo_id: Conteudo['id'], desfazer: boolean) => ({ acao: 'ligar', roteiro_id, conteudo_id, desfazer }),
};
export const AVISO = { incluido: (avisos?: string[]) => avisos?.[0] || 'Roteiro incluído.', salvo: 'Roteiro salvo.', tirado: 'Roteiro tirado da biblioteca.', drive: (n: number) => (n ? `${pl(n, 'roteiro novo', 'roteiros novos')} do Drive.` : 'Nenhum roteiro novo na pasta da Vybe no Drive.') };
export const PERGUNTA_DE_TIRAR = { titulo: 'Tirar este roteiro da biblioteca?', texto: 'O doc continua no Google Docs.' };
export const DICA_DE_INCLUIR = 'Cole o link do roteiro no Google Docs. Se o doc estiver na pasta da Vybe no Drive, o painel lê as peças sozinho.';
export const DICA_DE_LIGAR = 'Marque os conteúdos cadastrados a partir deste roteiro. Os que parecem ter saído dele vêm primeiro.';
