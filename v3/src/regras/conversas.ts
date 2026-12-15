// CONVERSAS (rota `conversas`; inventário v3/inventario/comercial.md §8): o WhatsApp da Vybe, só leitura. A central do
// VYBES decide quais grupos cada pessoa vê; aqui ficam as contas de não lidas (guardadas neste aparelho, na mesma chave
// do sistema atual), a lista, as menções, a conversa com os separadores e o cartão do VYBES. Nada é enviado por aqui.
import { pl } from './clientes.ts';

export type Eu = { nome?: string; socio?: boolean; vinculado?: boolean; pessoa?: string | null };
export type Ultima = { seq: number; em: number; autor?: string; minha?: boolean; apagada?: boolean; midia?: string | null; texto?: string };
export type Conversa = { id: string; nome: string; tipo: string; cliente?: string | null; total?: number; ultima?: Ultima; recebidas?: number[] };
export type Mensagem = Ultima & { vybes?: boolean; tipo?: string; paraVoce?: boolean; citada?: string | null; editada?: boolean };
export type Mencao = Mensagem & { conversa: string; grupo: string };
export type Caixa = { seq: number; eu: Eu; conversas: Conversa[]; mencoes: Mencao[]; lidoEm?: number };
export type Aberta = { id: string; nome: string; tipo: string; cliente?: string | null; mensagens: Mensagem[] };
export type Memoria = { inicio: number; conv: Record<string, number>; mencoes: number };

const semAcento = (v: unknown) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// Tudo no relógio de Irecê (UTC−3).
const local = (ms: number) => new Date(ms - 3 * 3600e3), diaDe = (ms: number) => local(ms).toISOString().slice(0, 10), horaDe = (ms: number) => local(ms).toISOString().slice(11, 16);
const SEMANA = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'], ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`, vespera = (iso: string) => new Date(new Date(`${iso}T12:00:00Z`).getTime() - 864e5).toISOString().slice(0, 10);
export const primeiroNome = (n?: string) => String(n || '').trim().split(/\s+/)[0] || '';
export const iniciais = (n?: string) => { const p = String(n || '').replace(/[#@]/g, '').replace(/^vybe\s*-\s*/i, '').trim().split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)); return p.length ? (p.length > 1 ? p[0][0] + p[1][0] : p[0].slice(0, 2)).toUpperCase() : '?'; };
export const nomeDe = (c: { nome: string; tipo: string; cliente?: string | null }) => (c.tipo === 'cliente' && c.cliente ? c.cliente : c.nome);
export const resumo = (m: { apagada?: boolean; midia?: string | null; texto?: string }, max = 200) => (m.apagada ? 'mensagem apagada' : [m.midia, m.texto].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim().slice(0, max) || 'Mensagem');
export const quando = (ms: number, hoje: string) => { const d = diaDe(ms); return d === hoje ? horaDe(ms) : d === vespera(hoje) ? 'Ontem' : ddmm(d); };
const mais = (n: number) => (n > 99 ? '99+' : String(n));

// ── o que já foi lido (localStorage `vybe.whatsapp.v1.<pessoa>`, igual ao sistema atual) ──
export const chaveDaMemoria = (eu: Eu) => `vybe.whatsapp.v1.${eu.pessoa || eu.nome || 'eu'}`;
// Primeira vez neste aparelho: só conta como não lido o que chegar depois de agora.
export function memoriaDe(bruta: unknown, seq: number): Memoria {
  const m = bruta && typeof bruta === 'object' ? (bruta as Partial<Memoria>) : null;
  return m && Number.isFinite(m.inicio) ? { inicio: Number(m.inicio), conv: m.conv && typeof m.conv === 'object' ? { ...m.conv } : {}, mencoes: Number.isFinite(m.mencoes) ? Number(m.mencoes) : Number(m.inicio) } : { inicio: seq, conv: {}, mencoes: seq };
}
const lidaAte = (m: Memoria, id: string) => m.conv[id] ?? m.inicio;
export const naoLidas = (c: Conversa, m: Memoria) => (c.recebidas || []).filter((s) => s > lidaAte(m, c.id)).length;
export const totalNaoLidas = (x: Caixa, m: Memoria) => x.conversas.reduce((t, c) => t + naoLidas(c, m), 0);
export const mencaoNova = (mc: Mencao, m: Memoria) => mc.seq > Math.max(m.mencoes, lidaAte(m, mc.conversa));
export const mencoesNovas = (x: Caixa, m: Memoria) => x.mencoes.filter((mc) => mencaoNova(mc, m));
export const marcarConversa = (m: Memoria, id: string, seq: number): Memoria => (seq > lidaAte(m, id) ? { ...m, conv: { ...m.conv, [id]: seq } } : m);
export const marcarMencoes = (m: Memoria, seq: number): Memoria => (seq > m.mencoes ? { ...m, mencoes: seq } : m);

// ── o alto, as fichas e a lista ──
export function frase(x: Caixa | null, m: Memoria | null, erro: string): string {
  if (!x || !m) return erro || 'lendo as conversas'; const n = mencoesNovas(x, m).length;
  return ['o WhatsApp da Vybe', pl(x.conversas.length, 'grupo', 'grupos'), x.lidoEm ? `lido às ${horaDe(x.lidoEm)}` : '', n ? (n === 1 ? '1 menção para você' : `${n} menções para você`) : '', erro].filter(Boolean).join(' · ');
}
export const selo = (n: number) => (n ? mais(n) : '');
// O selo do menu: `@N` quando há menção não lida; senão o total de não lidas.
export const seloDoMenu = (total: number, mencoes: number) => ({ texto: mencoes ? `@${mais(mencoes)}` : selo(total), dica: [total ? pl(total, 'não lida', 'não lidas') : '', mencoes ? (mencoes === 1 ? '1 menção a você' : `${mencoes} menções a você`) : ''].filter(Boolean).join(', ') });
const REGRA: Record<string, (c: Conversa, m: Memoria) => boolean> = { todos: () => true, internos: (c) => c.tipo !== 'cliente', clientes: (c) => c.tipo === 'cliente', novas: (c, m) => naoLidas(c, m) > 0 };
export const fichas = (x: Caixa, m: Memoria) => [{ id: 'todos', nome: 'Todos', n: '' }, { id: 'internos', nome: 'Internos', n: '' }, { id: 'clientes', nome: 'Clientes', n: '' }, { id: 'novas', nome: 'Não lidas', n: selo(totalNaoLidas(x, m)) }];
// As com não lidas primeiro; das já vistas cabem max(4, 8 − não lidas) e o resto fica atrás de "mais N grupos".
export function listar(x: Caixa, m: Memoria, ficha: string, busca: string, todas: boolean): { itens: Conversa[]; escondidas: number } {
  const t = semAcento(busca.slice(0, 60)), l = x.conversas.filter((c) => (REGRA[ficha] || REGRA.todos)(c, m)).filter((c) => !t || semAcento(`${c.nome} ${c.cliente || ''}`).includes(t));
  const novas = l.filter((c) => naoLidas(c, m) > 0), vistas = l.filter((c) => naoLidas(c, m) === 0), cabem = todas || t || (ficha && ficha !== 'todos') ? vistas.length : Math.max(4, 8 - novas.length);
  return { itens: [...novas, ...vistas.slice(0, cabem)], escondidas: Math.max(0, vistas.length - cabem) };
}
export function item(c: Conversa, x: Caixa, m: Memoria, hoje: string) {
  const u = c.ultima, n = naoLidas(c, m);
  return { nome: nomeDe(c), grupo: c.nome, iniciais: iniciais(nomeDe(c)), hora: u ? quando(u.em, hoje) : '', texto: u ? `${u.minha ? 'Você' : primeiroNome(u.autor)}: ${resumo(u, 90)}` : '', mencao: x.mencoes.some((mc) => mc.conversa === c.id && mencaoNova(mc, m)), novas: selo(n), dica: n ? pl(n, 'não lida', 'não lidas') : '' };
}
export const itemDaMencao = (mc: Mencao, m: Memoria, hoje: string) => ({ grupo: mc.grupo, hora: quando(mc.em, hoje), texto: `${primeiroNome(mc.autor)}: ${resumo(mc, 110)}`, nova: mencaoNova(mc, m) });
export function vazioDaLista(x: Caixa, visao: string, ficha: string, busca: string): { titulo: string; texto: string } {
  if (x.eu.vinculado === false) return { titulo: 'Seu WhatsApp ainda não está vinculado ao Vybe OS', texto: 'Quando o seu número estiver vinculado, aparecem aqui os grupos de que você participa.' };
  if (visao === 'mencoes') return { titulo: 'Ninguém marcou você por enquanto', texto: 'Quando alguém marcar você com @ num grupo, aparece aqui.' };
  if (!x.conversas.length) return { titulo: 'Nenhuma mensagem ainda', texto: 'As conversas aparecem aqui conforme chegam ao WhatsApp do VYBES.' };
  return { titulo: 'Nada com esse filtro', texto: busca.trim() ? 'Confira a busca.' : ficha === 'todos' ? '' : 'Troque a ficha.' };
}

// ── a conversa aberta ──
export function cabeca(a: Aberta): string {
  const n = new Set(a.mensagens.filter((m) => !m.minha && m.autor).map((m) => m.autor)).size;
  return `${a.tipo === 'cliente' ? (a.cliente ? `grupo do cliente ${a.cliente}` : 'grupo de cliente') : 'grupo interno'}${n ? `, ${n === 1 ? '1 pessoa escreveu aqui' : `${n} pessoas escreveram aqui`}` : ''}`;
}
export type Linha = { tipo: 'dia'; chave: string; texto: string } | { tipo: 'novas'; chave: string; texto: string } | { tipo: 'msg'; chave: string; seq: number; lado: 'eu' | 'agente' | 'outro'; quem: string; iniciais: string; paraVoce: boolean; hora: string; citada: string; texto: string; apagada: boolean; nova: boolean };
// `lida` = até onde a pessoa já tinha lido ao abrir: o separador "N novas" entra antes da primeira recebida depois disso.
export function linhas(a: Aberta, lida: number, busca: string, hoje: string): { linhas: Linha[]; achadas: number; total: number } {
  const t = semAcento(busca.slice(0, 60)), todas = a.mensagens, l = t ? todas.filter((m) => semAcento(`${m.autor} ${m.texto} ${m.midia || ''}`).includes(t)) : todas, novas = todas.filter((m) => !m.minha && m.seq > lida).length, r: Linha[] = [];
  let dia = '', marcou = false;
  for (const m of l) {
    const d = diaDe(m.em); if (d !== dia) { dia = d; r.push({ tipo: 'dia', chave: `d:${d}`, texto: d === hoje ? 'hoje' : d === vespera(hoje) ? 'ontem' : `${SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${ddmm(d)}` }); }
    if (!t && !marcou && novas && !m.minha && m.seq > lida) { marcou = true; r.push({ tipo: 'novas', chave: 'novas', texto: novas === 1 ? '1 nova' : `${novas} novas` }); }
    r.push({ tipo: 'msg', chave: `m:${m.seq}`, seq: m.seq, lado: m.minha ? 'eu' : m.vybes ? 'agente' : 'outro', quem: m.minha ? 'Você' : `${m.autor || 'Alguém'}${m.vybes ? ' · agente' : ''}`, iniciais: iniciais(m.autor), paraVoce: Boolean(m.paraVoce), hora: `${m.editada ? 'editada · ' : ''}${horaDe(m.em)}`, citada: m.apagada ? '' : m.citada || '', texto: m.apagada ? 'Mensagem apagada' : resumo(m, 2000), apagada: Boolean(m.apagada), nova: !m.minha && m.seq > lida });
  }
  return { linhas: r, achadas: l.length, total: todas.length };
}
export const vazioDaConversa = (a: Aberta, busca: string, achadas: number) => (!a.mensagens.length ? 'Sem mensagens guardadas nesta conversa' : busca.trim() && !achadas ? 'Nada com esse texto nesta conversa' : '');
export const contagemDaBusca = (achadas: number, total: number, busca: string) => (busca.trim() ? `${achadas} de ${total}` : `${pl(total, 'mensagem guardada', 'mensagens guardadas')}`);
export const LINK_DO_WHATSAPP = 'https://web.whatsapp.com/';

// ── a consulta ──
const ha = (ms: number, agora: number) => { const min = Math.max(0, Math.round((agora - ms) / 60e3)); return min < 60 ? `${min} min` : min < 48 * 60 ? `${Math.round(min / 60)} h` : `${Math.round(min / 1440)} d`; };
export type Laranja = { caso: 'mencao' | 'novas' | 'lido'; assunto: string; numero: string; titulo: string; apoio: string; conversa?: string; seq?: number; botao?: string };
export function laranja(x: Caixa, m: Memoria, agora: number): Laranja {
  const mc = mencoesNovas(x, m).sort((a, b) => b.seq - a.seq)[0], novas = x.conversas.filter((c) => naoLidas(c, m) > 0), total = totalNaoLidas(x, m);
  if (mc) return { caso: 'mencao', assunto: 'chamaram você', numero: ha(mc.em, agora), titulo: `esperando você no grupo ${mc.grupo}`, apoio: `${primeiroNome(mc.autor)}: ${resumo(mc, 110)}`, conversa: mc.conversa, seq: mc.seq };
  if (total) { const top = novas.slice().sort((a, b) => naoLidas(b, m) - naoLidas(a, m))[0], n = naoLidas(top, m);
    return { caso: 'novas', assunto: 'mensagens novas', numero: mais(total), titulo: `${total === 1 ? 'mensagem nova' : 'mensagens novas'} em ${pl(novas.length, 'conversa', 'conversas')}`, apoio: `${nomeDe(top)}: ${n === 1 ? '1 nova' : `${n} novas`}.`, conversa: top.id, botao: `Abrir ${nomeDe(top).slice(0, 28)}` }; }
  return { caso: 'lido', assunto: 'tudo lido', numero: '', titulo: 'Nada novo desde a sua última leitura', apoio: 'As conversas chegam aqui conforme o WhatsApp do VYBES recebe.' };
}
// Grupos de cliente com mensagem que a pessoa ainda não leu e cuja última fala não é dela.
export const clientesEsperando = (x: Caixa, m: Memoria) => x.conversas.filter((c) => c.tipo === 'cliente' && naoLidas(c, m) > 0 && !c.ultima?.minha);
export const quemLe = (eu: Eu) => `${eu.socio ? 'O VYBES lê os grupos internos e os dos clientes, e você vê todos aqui.' : 'Você vê aqui os grupos de que participa.'} Grupo de cliente só recebe mensagem com autorização de um dono.`;
export const caixaValida = (x: unknown): x is Caixa => Boolean(x && typeof x === 'object' && (x as Caixa).eu && Array.isArray((x as Caixa).conversas) && Array.isArray((x as Caixa).mencoes) && Number.isFinite((x as Caixa).seq));

// ── avisos de mensagem nova e o link do grupo ──
export type Novidade = { titulo: string; texto: string; conversa: string; mencao: boolean };
// O que chegou entre duas leituras, fora da conversa que a pessoa está lendo: até 3 menções; uma conversa com novidade
// (cuja última mensagem não é da pessoa) ou o resumo de várias.
export function novidades(antes: Caixa, agora: Caixa, lendo = ''): Novidade[] {
  if (!(agora.seq > antes.seq)) return [];
  const mc = agora.mencoes.filter((m) => m.seq > antes.seq && !m.minha && m.conversa !== lendo).sort((a, b) => a.seq - b.seq).slice(-3), comMencao = new Set(mc.map((m) => m.conversa));
  const r: Novidade[] = mc.map((m) => ({ titulo: `${m.autor || 'Alguém'} mencionou você em ${m.grupo}`, texto: resumo(m, 180), conversa: m.conversa, mencao: true }));
  const novas = agora.conversas.filter((c) => c.ultima && c.ultima.seq > antes.seq && !c.ultima.minha && c.id !== lendo && !comMencao.has(c.id));
  if (novas.length === 1) r.push({ titulo: nomeDe(novas[0]), texto: `${primeiroNome(novas[0].ultima!.autor)}: ${resumo(novas[0].ultima!, 180)}`, conversa: novas[0].id, mencao: false });
  else if (novas.length > 1) { const n = novas.reduce((t, c) => t + Math.max(1, (c.recebidas || []).filter((s) => s > antes.seq).length), 0); r.push({ titulo: 'WhatsApp da Vybe', texto: `${n} mensagens novas em ${novas.length} conversas: ${novas.slice(0, 3).map(nomeDe).join(', ')}${novas.length > 3 ? '…' : ''}`, conversa: '', mencao: false }); }
  return r;
}
// O link do grupo no cadastro do cliente, quando é um convite do WhatsApp; senão o WhatsApp Web.
export function linkDoWhatsapp(cliente: string | null | undefined, clientes: { nome?: string; cadastro?: { grupo_whatsapp?: string | null } | null }[]): string {
  const g = cliente ? clientes.find((c) => semAcento(c.nome) === semAcento(cliente))?.cadastro?.grupo_whatsapp : '';
  return g && /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]+$/.test(g.trim()) ? g.trim() : LINK_DO_WHATSAPP;
}
export const AVISOS: Record<string, { estado: string; texto: string; botao?: string }> = { default: { estado: 'desligados', texto: 'Quando chegar mensagem ou alguém marcar você.', botao: 'Ativar avisos' }, granted: { estado: 'ligados', texto: 'Você recebe o aviso quando chega mensagem ou alguém marca você.' },
  denied: { estado: 'bloqueados', texto: 'O navegador bloqueou os avisos deste endereço. Libere nas permissões do site.' }, fora: { estado: 'indisponíveis', texto: 'Este navegador não mostra avisos.' } };
