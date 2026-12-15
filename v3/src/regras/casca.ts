// As regras da casca (inventário hoje-agencia-e-casca.md §3): quem vê cada item do menu, os favoritos do dock, a busca
// global, o tema e o painel de avisos. O menu em si mora em casca/menu.ts (igual ao TRILHO do sistema atual).
import { SPOTLIGHT_POR_ATALHO, SPOTLIGHT_POR_BLOCO, spotlightNormalizar, spotlightResultados } from './busca.gerado.js';
import { finalizada, type Peca } from './fila.ts';

// QUEM VÊ (TRANCADOS e SO_DINHEIRO, vybe-mundo.js:709-713): área que a pessoa não abre nem aparece.
// Donos e coordenação: Comercial, Gestão, Agentes, Recrutamento e Documentos. Só os donos: Finanças, Mídia e IA e custos.
const TRANCADOS = new Set(['setor:comercial', 'setor:financas', 'setor:gestao', 'agentes', 'recrutamento', 'documentos']);
const SO_DINHEIRO = new Set(['setor:midia', 'midia', 'setor:financas', 'fin_hoje', 'fin_movimento', 'fin_clientes', 'fin_pessoas', 'fin_assinaturas', 'fin_analise', 'fin_projecao', 'fin_fechamento', 'ai-usage']);
export type Acesso = { dono: boolean; amplo: boolean }; // dono: um dos quatro donos; amplo: dono ou coordenação
export const trancado = (id: string, a: Acesso) => (TRANCADOS.has(id) && !a.amplo) || (SO_DINHEIRO.has(id) && !a.dono);
// O endereço digitado à mão também respeita a tranca: a rota (ou o setor de onde ela vem) trancada não monta a tela.
// A própria conta (senha, foto, WhatsApp) é de todos: quem é da equipe chega por "Minha conta", no topo, mesmo com a Gestão trancada.
// O servidor já recusa os dados; isto evita a tela pela metade e diz de quem é a área.
export function rotaTrancada(rota: string, a: Acesso, menu: { id: string; sub?: { id: string }[] }[]): '' | 'donos' | 'gestao' { if (rota === 'conta') return '';
  const pai = menu.find((m) => m.sub?.some((s) => s.id === rota))?.id || '', ids = [rota, pai].filter(Boolean);
  return ids.some((id) => SO_DINHEIRO.has(id) && !a.dono) ? 'donos' : ids.some((id) => TRANCADOS.has(id) && !a.amplo) ? 'gestao' : ''; }
export const avisoDaTranca = (t: 'donos' | 'gestao') => (t === 'donos' ? 'Esta área é só dos donos.' : 'Esta área é dos donos e da coordenação.');
type ItemDoMenu = { id: string; nome: string; dica: string; icone?: string; grupo?: string; url?: string; sub?: { id: string; nome: string; dica: string }[] };
export function menuVisivel<T extends ItemDoMenu>(menu: T[], a: Acesso): T[] {
  return menu.filter((m) => !trancado(m.id, a)).map((m) => (m.sub ? { ...m, sub: m.sub.filter((s) => !trancado(s.id, a)) } : m)).filter((m) => !m.sub || m.sub.length > 0);
}

// FAVORITOS do dock (vybe-mundo.js:744-784): cada pessoa guarda os seus neste navegador; cabem 12.
export const FAV_MAX = 12;
export const chaveDosFavoritos = (pessoaId: string | number | undefined) => `vybe.mundo.favoritos.${String(pessoaId || '') || 'anon'}`;
export const lerFavoritos = (cru: string | null): string[] => { try { const v = JSON.parse(cru || '[]'); return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))].slice(0, FAV_MAX) : []; } catch { return []; } };
export function alternarFavorito(lista: string[], id: string): { lista: string[]; aviso?: string } {
  if (lista.includes(id)) return { lista: lista.filter((x) => x !== id) };
  if (lista.length >= FAV_MAX) return { lista, aviso: `Cabem ${FAV_MAX} favoritos. Tire um para pôr outro.` };
  return { lista: [...lista, id] };
}
// O favorito com o nome, o setor de onde vem e o ícone; some se a área está trancada ou o item não existe mais.
export type Favorito = { id: string; nome: string; de: string; icone: string; url?: string };
export function favoritosVisiveis(ids: string[], menu: ItemDoMenu[], a: Acesso): Favorito[] {
  const out: Favorito[] = [];
  for (const id of ids) {
    const topo = menu.find((m) => m.id === id && !m.sub);
    if (topo) { if (!trancado(id, a)) out.push({ id, nome: topo.nome, de: '', icone: topo.icone || '', url: topo.url }); continue; }
    const setor = menu.find((m) => m.sub?.some((s) => s.id === id)), sub = setor?.sub?.find((s) => s.id === id);
    if (setor && sub && !trancado(id, a) && !trancado(setor.id, a)) out.push({ id, nome: sub.nome, de: setor.nome, icone: setor.icone || '' });
  }
  return out;
}

// TEMA (vybe-tema.js): fume | claro | escuro | auto; "auto" segue o sistema. A chave não começa com "vybe" para o Sair não apagar.
export const TEMAS = [
  { id: 'fume', nome: 'Fumê', resumo: 'Vidro fumê sobre luz quente. É o padrão do Vybe OS.', fala: 'Fumê, o padrão da casa: vidro escuro com uma luz quente por trás.' },
  { id: 'claro', nome: 'Claro', resumo: 'Tudo claro e leve, bom para sala bem iluminada.', fala: 'Claro, então: tudo leve, bom para sala bem iluminada.' },
  { id: 'escuro', nome: 'Escuro', resumo: 'Fundo escuro que descansa a vista, bom para a noite.', fala: 'Escuro: descansa a vista, e de noite ninguém reclama do brilho.' },
] as const;
export const FALA_DO_AUTO = 'Sigo o seu computador: claro de dia e escuro quando ele escurecer.';
export type Tema = 'fume' | 'claro' | 'escuro' | 'auto';
export const temaValido = (t: unknown): Tema => (t === 'claro' || t === 'escuro' || t === 'auto' ? t : 'fume');
export const temaAplicado = (escolha: Tema, sistemaEscuro: boolean): 'fume' | 'claro' | 'escuro' => (escolha === 'auto' ? (sistemaEscuro ? 'escuro' : 'claro') : escolha);

// BUSCA GLOBAL (spotlightResultados): só no que já está na memória; peças em andamento em cima, encerradas embaixo,
// clientes e pessoas como atalhos de filtro. Aqui entram também os módulos do menu, pelo nome.
export type Escopo = { tipo: 'cliente' | 'pessoa'; valor: string; rotulo: string } | null;
export function buscar(consulta: string, o: { pecas: Peca[]; pessoas: { id: string; nome: string }[]; hoje: string; escopo?: Escopo; menu?: ItemDoMenu[] }) {
  const r = spotlightResultados(consulta, { itens: o.pecas, pessoas: o.pessoas.map((p) => ({ id: p.id, name: p.nome })), hojeIso: o.hoje, escopo: o.escopo || null, concluida: finalizada });
  const q = spotlightNormalizar(consulta), termos = q ? q.split(' ') : [];
  const modulos = !o.escopo && q.length >= 2 ? (o.menu || []).flatMap((m) => (m.sub ? m.sub.map((s) => ({ id: s.id, nome: s.nome, de: m.nome, url: '' })) : [{ id: m.id, nome: m.nome, de: '', url: m.url || '' }]))
    .filter((m) => termos.every((t) => spotlightNormalizar(`${m.nome} ${m.de}`).includes(t))).slice(0, SPOTLIGHT_POR_ATALHO) : [];
  return { modulos, clientes: r.clientes.slice(0, SPOTLIGHT_POR_ATALHO), pessoas: r.pessoas.slice(0, SPOTLIGHT_POR_ATALHO), andamento: r.andamento.slice(0, SPOTLIGHT_POR_BLOCO), encerradas: r.encerradas.slice(0, SPOTLIGHT_POR_BLOCO),
    maisEmAndamento: Math.max(0, r.andamento.length - SPOTLIGHT_POR_BLOCO), maisEncerradas: Math.max(0, r.encerradas.length - SPOTLIGHT_POR_BLOCO),
    vazio: !modulos.length && !r.clientes.length && !r.pessoas.length && !r.andamento.length && !r.encerradas.length };
}

// AVISOS (o sino; avisosHtml, vybe-mundo.js:4842): pede ação (planejamentos), nos seus clientes, notificações.
export type Notificacao = { id: string | number; texto?: string; conteudo_id?: string | number; conteudo_nome?: string; criada_em?: string; lida_em?: string | null };
export type PlanoPendente = { id: string | number; mes?: string; cliente?: string; titulo?: string; estado?: string };
export type AlertaDeCliente = { cliente?: string; cliente_id?: string | number } & Record<string, unknown>;
const TIPOS_DE_ALERTA = [['atrasadas', 'status', 'muito atrasada', 'muito atrasadas'], ['aprovar', 'status', 'para aprovar', 'para aprovar'], ['sem_info', 'motivo', 'sem informação', 'sem informação']] as const;
export function quandoFoi(iso: string | undefined, agora = Date.now()): string {
  const t = iso ? Date.parse(iso) : NaN; if (!Number.isFinite(t)) return '';
  const min = Math.max(0, Math.round((agora - t) / 60000));
  return min < 1 ? 'agora' : min < 60 ? `há ${min} min` : min < 1440 ? `há ${Math.round(min / 60)} h` : `há ${Math.round(min / 1440)} d`;
}
export function painelDeAvisos(o: { notificacoes: Notificacao[]; naoLidas: number; pendentes: PlanoPendente[]; alertas: AlertaDeCliente[] }) {
  const doCliente = o.alertas.flatMap((a) => TIPOS_DE_ALERTA.filter(([k]) => Number(a[`${k}_total`] || 0) > 0).map(([k, campo, um, varios]) => {
    const total = Number(a[`${k}_total`]), itens = (Array.isArray(a[k]) ? a[k] : []) as { ref?: string; titulo?: string; prazo?: string; status?: string; motivo?: string; quadro?: string }[];
    return { chave: `${a.cliente_id || a.cliente}:${k}`, urgente: k === 'atrasadas', titulo: `${total} ${total === 1 ? 'peça' : 'peças'} ${total === 1 ? um : varios}`, cliente: a.cliente || 'Cliente', total,
      pecas: itens.map((x) => ({ ref: String(x.ref || ''), titulo: x.titulo || 'Peça', sub: [x.prazo ? `prazo ${String(x.prazo).slice(8, 10)}/${String(x.prazo).slice(5, 7)}` : '', x[campo]].filter(Boolean).join(' · ') })) };
  }));
  // Sem nada novo, o último aviso fica no alto, para lembrar o que foi; o resto continua embaixo.
  const ultimo = o.naoLidas ? null : [...o.notificacoes].sort((a, b) => String(b.criada_em || '').localeCompare(String(a.criada_em || '')))[0] || null;
  const resumo = o.pendentes.length ? `${o.pendentes.length} ${o.pendentes.length === 1 ? 'pede ação' : 'pedem ação'}` : o.naoLidas ? `${o.naoLidas} ${o.naoLidas === 1 ? 'notificação nova' : 'notificações novas'}` : 'Nada novo';
  return { resumo, pendentes: o.pendentes, doCliente, ultimo, anteriores: ultimo ? o.notificacoes.filter((n) => n !== ultimo) : o.notificacoes, tituloDasNotificacoes: ultimo ? 'Anteriores' : 'Notificações',
    vazio: !o.pendentes.length && !doCliente.length && !o.notificacoes.length, selo: o.naoLidas + o.pendentes.length + doCliente.length };
}
export const rotuloDoSelo = (n: number) => (n > 99 ? '99+' : String(n));
