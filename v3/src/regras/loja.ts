// LOJA (rota `loja`; inventário v3/inventario/loja.md): os móveis do escritório comprados com VybeCoins, o inventário
// da pessoa e a carteira. Preço, estoque, vitrine e venda são regras do servidor (server/escritorio-economia.js); aqui
// fica o que a tela mostra e o corpo de cada pedido. Nesta parte: catálogo, comprar, inventário, vender e carteira.
// Conquistas, kits, trocas e presentes entram depois. LJ-1: a Loja vende móveis; roupa é do guarda-roupa.
import { pl } from './clientes.ts';
import { nomeDaPeca } from './personagem.ts';
// @ts-ignore: módulo puro do sistema atual, sem tipos (o nome de cada móvel em português)
import * as nomes from '../../../shared/escritorio-nome-movel.js';

type Nomes = { nomeEmPortugues: (m: { classe?: string; nome?: string; categoria?: string }) => string };
const N: Nomes = (nomes as { default?: Nomes }).default?.nomeEmPortugues ? (nomes as { default: Nomes }).default : (globalThis as unknown as { VybeNomeMovel: Nomes }).VybeNomeMovel;

export type DoCatalogo = { classe: string; nome?: string; categoria?: string };
export type Raridade = { chave: string; nome: string; preco: number; estoque?: number | null; vitrine?: number };
export type ItemDaLoja = { classe: string; raridade: string; preco: number; restante: number | null; marco?: string | null };
export type Movimento = { tipo: string; classes?: string[]; unidades?: number; valor: number; em: string; kit?: string };
export type Economia = { disponivel?: boolean; motivo?: string; saldo?: number; inventario?: { classe: string; quantidade: number }[]; essenciais?: string[]; preco?: number; vendiveis?: Record<string, [number, number][]>; historico?: Movimento[];
  loja?: { semana?: string; raridades?: Raridade[]; itens?: ItemDaLoja[]; vitrine?: string[] } | null; ritmo?: { dias?: { dia: string; moedas: number }[]; porDia?: number } | null; pontos?: { nivel?: number; xp?: number; xpProximo?: number } | null };
export const eRoupa = (classe: string) => classe.startsWith('roupa:');
export const nomeDe = (m: DoCatalogo) => { if (eRoupa(m.classe)) return nomeDaPeca(m.classe); try { return N.nomeEmPortugues(m) || m.nome || m.classe; } catch { return m.nome || m.classe; } };
const sem = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// ---------- o que a loja sabe de um móvel ----------
// LJ-3: sem a economia ligada a tela diz isso, em vez de listar tudo a 25 moedas.
export const lojaLigada = (e?: Economia | null) => Boolean(e && e.disponivel !== false);
export const avisoDaLoja = (e: Economia | null | undefined, erro: string) => (erro ? `Não foi possível carregar a loja: ${erro}` : e && e.disponivel === false ? e.motivo || 'A loja ainda está sendo ligada.' : '');
export type Estado = 'gratis' | 'marco' | 'esgotado' | 'vitrine' | 'caro' | 'comprar';
export function ficha(m: DoCatalogo, e: Economia) { const L = e.loja, it = L?.itens?.find((i) => i.classe === m.classe), comum = L?.raridades?.find((r) => r.chave === 'comum'), f = (it && L?.raridades?.find((r) => r.chave === it.raridade)) || comum;
  const preco = it?.preco ?? comum?.preco ?? e.preco ?? 25, saldo = e.saldo || 0, tenho = e.inventario?.find((i) => i.classe === m.classe)?.quantidade || 0, naVitrine = Boolean(L?.vitrine?.includes(m.classe)), soNaVitrine = (f?.vitrine || 0) > 0, restante = it ? it.restante : null;
  const estado: Estado = e.essenciais?.includes(m.classe) ? 'gratis' : it?.marco ? 'marco' : restante === 0 ? 'esgotado' : soNaVitrine && !naVitrine ? 'vitrine' : preco > saldo ? 'caro' : 'comprar';
  return { classe: m.classe, nome: nomeDe(m), categoria: m.categoria || (eRoupa(m.classe) ? 'Roupas' : ''), raridade: it?.raridade || 'comum', faixa: f?.nome || 'Comum', preco, tenho, naVitrine, restante, estado,
    apoio: [f?.nome || 'Comum', it?.marco ? 'só por conquista' : soNaVitrine ? (naVitrine ? 'vitrine da semana' : 'só na vitrine') : '', restante == null || restante === 0 ? '' : restante === 1 ? 'resta 1' : `restam ${restante}`, tenho ? (tenho === 1 ? 'você tem 1' : `você tem ${tenho}`) : ''].filter(Boolean).join(' · ') }; }
export type Ficha = ReturnType<typeof ficha>;
// O pé do cartão. LJ-5: quem já tem a peça também pode comprar outra.
export function pe(f: Ficha, saldo: number) { return f.estado === 'gratis' ? { esquerda: 'Grátis', botao: '', nota: 'já é sua no Decorar, sem limite' } : f.estado === 'marco' ? { esquerda: 'Prêmio', botao: '', nota: 'vem com uma conquista' } : eRoupa(f.classe) && f.tenho ? { esquerda: `${f.preco}`, botao: '', nota: 'já é sua, em Seu personagem' } : f.estado === 'esgotado' ? { esquerda: `${f.preco}`, botao: '', nota: 'Esgotado' }
  : f.estado === 'vitrine' ? { esquerda: `${f.preco}`, botao: '', nota: 'só quando entrar na vitrine da semana' } : f.estado === 'caro' ? { esquerda: `${f.preco}`, botao: '', nota: `faltam ${pl(f.preco - saldo, 'moeda', 'moedas')}` } : { esquerda: `${f.preco}`, botao: f.tenho ? 'Comprar outra' : 'Comprar', nota: '' }; }
export const trocaEm = (semana: string | undefined, hoje: string) => { const d = Math.round((Date.parse(`${semana}T00:00:00Z`) + 7 * 86400_000 - Date.parse(`${hoje}T00:00:00Z`)) / 86400_000); return semana && Number.isFinite(d) ? `troca em ${pl(Math.max(1, d), 'dia', 'dias')}` : ''; };

// ---------- a vitrine e o catálogo ----------
export type Filtro = { parte: 'destaques' | 'catalogo'; busca: string; categoria: string; raridade: string; cabe: boolean; ordem: 'destaque' | 'menor' | 'maior' | 'nome' };
export const FILTRO_INICIAL: Filtro = { parte: 'destaques', busca: '', categoria: '', raridade: '', cabe: false, ordem: 'destaque' };
export const ORDENS = [['destaque', 'Destaque'], ['menor', 'Menor preço'], ['maior', 'Maior preço'], ['nome', 'Nome']] as const;
export const POR_VEZ = 60;
// Destaques: a vitrine da semana (sem vitrine nesta semana, os 24 mais raros que não são prêmio). Catálogo: tudo o que se vende (sem o que é grátis nem prêmio).
// LJ-6: "cabe no saldo" olha o preço de verdade de cada móvel, não só as comuns.
export function grade(catalogo: DoCatalogo[], e: Economia, f: Filtro) { const porClasse = new Map(catalogo.map((m) => [m.classe, m])), b = sem(f.busca.trim()), peso = (x: Ficha) => (x.naVitrine ? 0 : x.estado === 'comprar' ? 1 : x.estado === 'caro' ? 2 : 3);
  const vit = e.loja?.vitrine || [], base = f.parte === 'destaques' && !b ? (vit.length ? vit : (e.loja?.itens || []).filter((i) => !i.marco).sort((x, y) => y.preco - x.preco).slice(0, 24).map((i) => i.classe)).map((c) => porClasse.get(c) || { classe: c }) : catalogo;
  let l = base.map((m) => ficha(m, e)).filter((x) => x.estado !== 'gratis' && x.estado !== 'marco' && (!b || sem(`${x.nome} ${x.classe} ${x.categoria}`).includes(b)) && (!f.categoria || x.categoria === f.categoria) && (!f.raridade || x.raridade === f.raridade) && (!f.cabe || x.estado === 'comprar'));
  l = l.sort(f.ordem === 'menor' ? (x, y) => x.preco - y.preco || x.nome.localeCompare(y.nome, 'pt-BR') : f.ordem === 'maior' ? (x, y) => y.preco - x.preco || x.nome.localeCompare(y.nome, 'pt-BR') : f.ordem === 'nome' ? (x, y) => x.nome.localeCompare(y.nome, 'pt-BR') : (x, y) => peso(x) - peso(y) || y.preco - x.preco || x.nome.localeCompare(y.nome, 'pt-BR'));
  return l; }
export const categorias = (catalogo: DoCatalogo[]) => [...new Set(catalogo.map((m) => m.categoria || '').filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
export const resumoDaGrade = (n: number, f: Filtro) => `${pl(n, 'móvel', 'móveis')}${f.parte === 'destaques' && !f.busca.trim() ? ' na vitrine da semana' : f.categoria ? ` em ${f.categoria}` : ' em todo o catálogo'}${f.busca.trim() ? ` · busca "${f.busca.trim()}"` : ''}${f.cabe ? ' · cabem no saldo' : ''}`;
export const temFiltro = (f: Filtro) => Boolean(f.busca.trim() || f.categoria || f.raridade || f.cabe);

// ---------- comprar ----------
// LJ-4: comprar pergunta antes (antes era um clique, sem volta fácil).
export const perguntaDeComprar = (f: Ficha, saldo: number) => ({ titulo: `Comprar ${f.nome}?`, texto: `${pl(f.preco, 'VybeCoin', 'VybeCoins')}. Seu saldo vai de ${saldo} para ${saldo - f.preco}. ${eRoupa(f.classe) ? 'Ela fica no seu guarda-roupa; para vestir, abra Seu personagem.' : 'A peça vai para o inventário; para pôr na sala, use Decorar.'}`, confirmar: `Comprar por ${f.preco}` });
// A mesma chave vale para repetir o pedido depois de uma falha de rede: o servidor não cobra duas vezes.
export const corpoDeComprar = (f: Ficha, chave: string) => ({ classe: f.classe, chave, quantidade: 1, precoEsperado: f.preco });
export const avisoDeCompra = (f: Ficha) => (eRoupa(f.classe) ? `${f.nome} é sua: para vestir, abra Seu personagem em Minha sala.` : `${f.nome} comprado: está no seu inventário.`);

// ---------- o inventário e vender ----------
// Vende-se o que foi comprado avulso e está guardado, pelo mesmo valor pago, uma unidade por vez.
export function inventario(e: Economia, catalogo: DoCatalogo[], naSala: Record<string, number>, busca: string) { const porClasse = new Map(catalogo.map((m) => [m.classe, m])), b = sem(busca.trim()), ess = new Set(e.essenciais || []);
  return (e.inventario || []).filter((i) => i.quantidade > 0 && !ess.has(i.classe) && !/^(roupa:|vybeimg_)/.test(i.classe)).map((i) => { const posto = Math.min(i.quantidade, naSala[i.classe] || 0), guardadas = i.quantidade - posto, lote = e.vendiveis?.[i.classe]?.[0], valor = lote ? lote[1] : null;
    // LJ-7: o botão de vender só aparece quando dá: comprada na loja e com unidade guardada; senão a linha diz por quê.
    return { classe: i.classe, nome: nomeDe(porClasse.get(i.classe) || { classe: i.classe }), total: i.quantidade, guardadas, sub: `${i.quantidade === 1 ? '1 unidade' : `${i.quantidade} unidades`} · ${posto ? `${posto} na sala, ${guardadas} ${guardadas === 1 ? 'guardada' : 'guardadas'}` : guardadas === 1 ? 'guardada' : 'guardadas'}`, valor, vende: valor != null && guardadas > 0, porQueNao: valor == null ? 'não foi comprada na loja: não se vende' : guardadas > 0 ? '' : 'tire da sala para vender' }; })
    .filter((x) => !b || sem(`${x.nome} ${x.classe}`).includes(b)).sort((a, z) => a.nome.localeCompare(z.nome, 'pt-BR')); }
export const perguntaDeVender = (nome: string, valor: number, saldo: number) => ({ titulo: `Vender ${nome}?`, texto: `A loja devolve ${pl(valor, 'VybeCoin', 'VybeCoins')}, o mesmo valor pago. Seu saldo vai de ${saldo} para ${saldo + valor}. Vende uma unidade.`, confirmar: `Vender por ${valor}`, perigo: true });
export const corpoDeVender = (classe: string, valor: number, chave: string) => ({ classe, chave, valorEsperado: valor });
export const contarNaSala = (camadas: (unknown[] | undefined)[]) => { const n: Record<string, number> = {}; for (const c of camadas) for (const it of c || []) if (Array.isArray(it) && typeof it[0] === 'string') n[it[0]] = (n[it[0]] || 0) + 1; return n; };

// ---------- a carteira ----------
const TIPO: Record<string, string> = { compra: 'Compra', kit: 'Kit', venda: 'Venda', devolucao: 'Devolução' };
export function carteira(e: Economia, catalogo: DoCatalogo[], hoje: string) { const porClasse = new Map(catalogo.map((m) => [m.classe, m])), dias = e.ritmo?.dias || [], porDia = e.ritmo?.porDia || 0;
  return { numeros: [{ rotulo: 'Saldo', valor: String(e.saldo ?? 0), sub: 'VybeCoins' }, { rotulo: 'Nível', valor: e.pontos?.nivel != null ? String(e.pontos.nivel) : '—', sub: e.pontos?.xpProximo ? `${e.pontos.xp || 0} de ${e.pontos.xpProximo} XP` : 'sem pontos ainda' }, { rotulo: 'Últimos 7 dias', valor: String(dias.reduce((t, d) => t + (d.moedas || 0), 0)), sub: porDia ? `${String(porDia).replace('.', ',')} por dia, em média` : 'sem ganhos' }],
    // LJ-11: o período é o que os números somam: os últimos sete dias.
    barras: dias.map((d) => d.moedas || 0), barrasTexto: dias.length ? `Moedas ganhas por dia, de ${d2(dias[0].dia)} a ${d2(dias[dias.length - 1].dia)}` : '',
    // LJ-10: o kit comprado vai para o inventário, e a linha diz isso.
    linhas: (e.historico || []).map((m, i) => ({ id: `${m.em}:${i}`, quando: m.em.slice(0, 10) === hoje ? 'hoje' : d2(m.em.slice(0, 10)), titulo: `${TIPO[m.tipo] || m.tipo} · ${(m.classes || []).slice(0, 2).map((c) => nomeDe(porClasse.get(c) || { classe: c })).join(', ')}${(m.classes || []).length > 2 ? ` e mais ${(m.classes || []).length - 2}` : ''}`, sub: m.unidades && m.unidades > 1 ? `${m.unidades} unidades` : '', valor: `${m.valor > 0 ? '+' : ''}${m.valor}`, tom: m.valor > 0 ? 'pronto' : '' })) }; }
const d2 = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
// "Faltam N moedas: no seu ritmo, cerca de D dias."
export const quandoCabe = (falta: number, porDia: number) => (falta <= 0 ? '' : porDia > 0 ? `no seu ritmo, cerca de ${pl(Math.ceil(falta / porDia), 'dia', 'dias')}` : '');
