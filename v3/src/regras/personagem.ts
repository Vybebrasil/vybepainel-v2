// SEU PERSONAGEM: o boneco do Habbo de cada pessoa. A aparência é a figura que o perfil já guarda ("hd-180-1.hr-828-61…"),
// as peças e as cores vêm do catálogo oficial (figuras.json) e quem decide preço e o que se pode salvar é o servidor
// (server/escritorio-roupas.js). Aqui ficam só contas, sem tela e sem rede.
import { pl } from './clientes.ts';
// @ts-ignore: módulo puro do sistema atual, sem tipos (o boneco de quem nunca montou o seu, igual ao do mapa)
import { figuraDoPerfil } from '../../../server/escritorio-figura.js';

export type Genero = 'M' | 'F';
export type Peca = [id: number, genero: string, clube: number, cores: number];
export type Catalogo = { tipos: Record<string, { p: string | number; s: Peca[] } | undefined>; pal: Record<string, [id: number, hex: string, clube: number][] | undefined> };
export type Parte = { id: number; cores: number[] };
export type Figura = { g: Genero; partes: Record<string, Parte> };
export type Kit = { chave: string; nome: string; descricao?: string; classes: string[]; visual?: Partial<Record<Genero, string>>; preco: number; cheio: number; faltam: number; corpos?: Partial<Record<Genero, { preco: number; cheio: number; faltam: number }>> };
export type Roupas = { ativo?: boolean; faixas?: Record<string, { nome: string; preco: number } | undefined>; pecas?: Record<string, [raridade: string, preco: number | null] | undefined>; meus?: string[]; kits?: Kit[] } | null | undefined;
export type Look = { figura: string; mao?: string };

export const TIPOS: { t: string; nome: string; grupo: string; cabeca?: boolean; opcional?: boolean }[] = [
  { t: 'hd', nome: 'Rosto e pele', grupo: 'cabeca', cabeca: true }, { t: 'hr', nome: 'Cabelo', grupo: 'cabeca', cabeca: true }, { t: 'ha', nome: 'Chapéu', grupo: 'cabeca', cabeca: true, opcional: true }, { t: 'he', nome: 'Na cabeça', grupo: 'cabeca', cabeca: true, opcional: true }, { t: 'ea', nome: 'Óculos', grupo: 'cabeca', cabeca: true, opcional: true }, { t: 'fa', nome: 'Máscara e barba', grupo: 'cabeca', cabeca: true, opcional: true },
  { t: 'ch', nome: 'Camisa', grupo: 'corpo' }, { t: 'cc', nome: 'Casaco', grupo: 'corpo', opcional: true }, { t: 'ca', nome: 'Pescoço', grupo: 'corpo', opcional: true }, { t: 'cp', nome: 'Estampa', grupo: 'corpo', opcional: true }, { t: 'wa', nome: 'Cintura', grupo: 'corpo', opcional: true },
  { t: 'lg', nome: 'Calça', grupo: 'pernas' }, { t: 'sh', nome: 'Sapato', grupo: 'pernas', opcional: true }, { t: 'mc', nome: 'Efeitos', grupo: 'extras', opcional: true }, { t: 'pt', nome: 'Bichinho', grupo: 'extras', opcional: true }];
export const GRUPOS = [['cabeca', 'Cabeça'], ['corpo', 'Corpo'], ['pernas', 'Pernas e pés'], ['extras', 'Extras'], ['skins', 'Skins'], ['meus', 'Meus']] as const;
export type Grupo = (typeof GRUPOS)[number][0];
export const MAOS: [string, string][] = [['', 'Nada'], ['crr=6', 'Café'], ['crr=1', 'Bebida'], ['crr=67', 'Refrigerante'], ['crr=42', 'Lata verde'], ['crr=62', 'Garrafa'], ['crr=126', 'Caneca de chope'], ['crr=185', 'Garrafinha de academia'], ['crr=73', 'Pipoca'], ['crr=248', 'Tigela de pipoca'], ['crr=66', 'Tigela de comida'], ['crr=105', 'Coxa de frango'], ['crr=106', 'Pão'], ['crr=220', 'Baguete'], ['crr=178', 'Fatia de bolo'], ['crr=191', 'Rosquinha'], ['crr=2', 'Cenoura'], ['crr=87', 'Prancheta'], ['crr=79', 'Livro'], ['crr=230', 'Lápis'], ['crr=282', 'Tablet'], ['crr=112', 'Robozinho'], ['crr=109', 'Frasco']];
export const POR_VEZ = 30, CORES_A_VISTA = 28, MAX_LOOKS = 5;
const PADRAO: Record<Genero, string> = { M: 'hd-180-1.hr-828-61.ch-255-1323.lg-280-110.sh-305-110', F: 'hd-600-1.hr-515-61.ch-665-1323.lg-700-110.sh-725-110' };
const tipo = (t: string) => TIPOS.find((x) => x.t === t);
export const classeDe = (t: string, id: number) => `roupa:${t}-${id}`;
export const daClasse = (c: string) => { const m = /^roupa:([a-z]{2})-(\d+)$/.exec(c); return m ? { t: m[1], id: Number(m[2]) } : null; };

// ---------- a figura ----------
// O boneco que os outros já veem: o salvo ou, para quem nunca montou, o padrão do mapa.
export const aparencia = (perfil: Record<string, unknown>) => figuraDoPerfil(perfil) as string;
export const conjunto = (c: Catalogo, t: string, id: number | undefined) => c.tipos[t]?.s.find((s) => s[0] === id);
export const paleta = (c: Catalogo, t: string) => c.pal[String(c.tipos[t]?.p ?? '')] || [];
export const serve = (p: Peca | undefined, g: Genero) => Boolean(p && (p[1] === 'U' || p[1] === g));
// O corpo vem do rosto; rosto que serve aos dois segue as outras peças do visual.
function generoDe(c: Catalogo, partes: Record<string, Parte>): Genero { const so = (t: string) => { const g = conjunto(c, t, partes[t]?.id)?.[1]; return g === 'M' || g === 'F' ? g : null; }; return so('hd') || ['ch', 'lg', 'hr', 'sh'].map(so).find(Boolean) || 'M'; }
export function lerFigura(c: Catalogo, texto: string): Figura { const partes: Record<string, Parte> = {};
  for (const p of String(texto || '').split('.')) { const [t, id, ...cores] = p.split('-'); if (/^[a-z]{2}$/.test(t) && /^\d+$/.test(id || '')) partes[t] = { id: Number(id), cores: cores.map(Number).filter((n) => n > 0).slice(0, 2) }; }
  return partes.hd ? { g: generoDe(c, partes), partes } : lerFigura(c, PADRAO.M); }
// Sem cor na figura o gerador do Habbo pinta de cinza quase branco: vai sempre uma cor.
const corPadrao = (c: Catalogo, t: string) => (t === 'hr' ? 61 : paleta(c, t)[0]?.[0] || 1);
export const escreverFigura = (c: Catalogo, f: Figura) => TIPOS.filter((x) => f.partes[x.t]).map(({ t }) => { const p = f.partes[t]; return [t, p.id, ...(p.cores.length ? p.cores : [corPadrao(c, t)])].join('-'); }).join('.');
export function vestir(c: Catalogo, f: Figura, t: string, id: number | null): Figura { const partes = { ...f.partes };
  if (id == null) { if (tipo(t)?.opcional) delete partes[t]; return { ...f, partes }; }
  const n = Math.min(2, conjunto(c, t, id)?.[3] ?? 1), pal = paleta(c, t), tinha = f.partes[t]?.cores || [];
  partes[t] = { id, cores: Array.from({ length: n }, (_, i) => tinha[i] || (i ? pal[Math.min(pal.length - 1, 8)]?.[0] : corPadrao(c, t)) || 1) }; return { ...f, partes }; }
export function pintar(f: Figura, t: string, i: number, cor: number): Figura { const p = f.partes[t]; if (!p) return f; const cores = [...p.cores]; cores[i] = cor; return { ...f, partes: { ...f.partes, [t]: { ...p, cores } } }; }
// Trocar o corpo troca o que é dele (rosto, cabelo, camisa, calça, sapato) e tira só o que não serve no novo.
export function trocarCorpo(c: Catalogo, f: Figura, g: Genero): Figura { if (f.g === g) return f; const base = lerFigura(c, PADRAO[g]).partes, resto = Object.entries(f.partes).filter(([t, p]) => !base[t] && serve(conjunto(c, t, p.id), g)); return { g, partes: { ...base, ...Object.fromEntries(resto) } }; }
// Sorteia só entre o que a pessoa já pode usar: o Aleatório nunca termina em conta para pagar.
export function sortear(c: Catalogo, f: Figura, livre: (classe: string) => boolean, acaso: () => number = Math.random): Figura { const um = <T,>(l: T[]) => l[Math.floor(acaso() * l.length)]; let novo: Figura = { g: f.g, partes: {} };
  for (const { t, opcional } of TIPOS) { if (opcional && t !== 'sh' && acaso() < 0.7) continue; const s = um((c.tipos[t]?.s || []).filter((x) => serve(x, f.g) && livre(classeDe(t, x[0])))); if (!s) { if (!opcional && f.partes[t]) novo.partes[t] = f.partes[t]; continue; }
    const pal = paleta(c, t).filter((x) => !x[2]); novo = vestir(c, novo, t, s[0]); novo.partes[t].cores = novo.partes[t].cores.map(() => um(pal)?.[0] || 1); }
  return novo; }

// ---------- o que é da pessoa e o que custa ----------
export function preco(r: Roupas, classe: string) { if (!r?.ativo) return 0; const p = r.pecas?.[classe]; return p ? p[1] ?? r.faixas?.[p[0]]?.preco ?? 0 : r.faixas?.comum?.preco ?? 25; }
// Pode usar sem comprar: grátis, comprada, ou já no visual salvo (de antes de a roupa ser vendida).
export function livre(r: Roupas, salva: string) { const vestia = new Set(String(salva || '').split('.').map((p) => `roupa:${p.split('-').slice(0, 2).join('-')}`)), meus = new Set(r?.meus || []); return (classe: string) => !r?.ativo || preco(r, classe) === 0 || meus.has(classe) || vestia.has(classe); }
export const faltam = (f: Figura, r: Roupas, podeUsar: (c: string) => boolean) => Object.entries(f.partes).map(([t, p]) => classeDe(t, p.id)).filter((c) => !podeUsar(c)).map((classe) => ({ classe, preco: preco(r, classe) }));
export const nomeDaPeca = (classe: string) => { const p = daClasse(classe); return p ? `${tipo(p.t)?.nome || 'Roupa'} ${p.id}` : classe; };
// Tirar o que falta pagar: volta a peça do visual salvo; sem ela, sai (opcional) ou entra a primeira que se pode usar.
export function semFaltas(c: Catalogo, f: Figura, r: Roupas, salva: string): Figura { const pode = livre(r, salva), antes = lerFigura(c, salva); let n = f;
  for (const { classe } of faltam(f, r, pode)) { const { t } = daClasse(classe)!, a = antes.partes[t]; if (a && serve(conjunto(c, t, a.id), f.g)) n = { ...n, partes: { ...n.partes, [t]: a } }; else if (tipo(t)?.opcional) n = vestir(c, n, t, null); else { const s = c.tipos[t]?.s.find((x) => serve(x, f.g) && pode(classeDe(t, x[0]))); if (s) n = vestir(c, n, t, s[0]); } }
  return n; }
export function pecasDoTipo(c: Catalogo, t: string, g: Genero, podeUsar: (c: string) => boolean, soLivres: boolean) { const l = (c.tipos[t]?.s || []).filter((s) => serve(s, g)).map((s) => ({ id: s[0], livre: podeUsar(classeDe(t, s[0])) })); return [...l.filter((x) => x.livre), ...(soLivres ? [] : l.filter((x) => !x.livre))]; }
export const minhasPecas = (c: Catalogo, r: Roupas, g: Genero) => (r?.meus || []).map(daClasse).filter((p): p is { t: string; id: number } => Boolean(p && tipo(p.t) && serve(conjunto(c, p.t, p.id), g))).sort((a, b) => TIPOS.findIndex((x) => x.t === a.t) - TIPOS.findIndex((x) => x.t === b.t) || a.id - b.id);

// ---------- skins (o visual inteiro) ----------
export const contaDoKit = (k: Kit, g: Genero) => k.corpos?.[g] || k;
// Rosto e cabelo continuam os da pessoa, a não ser que a skin traga os dela.
export function comKit(c: Catalogo, f: Figura, k: Kit): Figura { const dela = k.classes.map(daClasse).filter((p): p is { t: string; id: number } => Boolean(p && serve(conjunto(c, p.t, p.id), f.g))), v = k.visual?.[f.g];
  if (!v) return dela.reduce((n, p) => vestir(c, n, p.t, p.id), f);
  const partes: Record<string, Parte> = {}, V = v.split('.').map((p) => p.split('-')); for (const [t, id, ...cores] of V) if (t && id && !((t === 'hd' || t === 'hr') && !dela.some((p) => p.t === t))) partes[t] = { id: Number(id), cores: cores.map(Number).filter((n) => n > 0).slice(0, 2) };
  for (const t of ['hd', 'hr']) if (!partes[t] && f.partes[t]) partes[t] = f.partes[t]; return { g: f.g, partes }; }

// ---------- salvar e os visuais guardados ----------
// O perfil vai inteiro (o servidor grava o que recebe): parte sempre do que acabou de ser lido, para não desfazer a sala.
export const corpoDoPerfil = (lido: Record<string, unknown>, muda: { figura?: string; mao?: string; looks?: Look[] }) => ({ perfil: { ...lido, ...muda } });
export const guardarLook = (looks: Look[], novo: Look) => [...looks.filter((l) => l.figura !== novo.figura || (l.mao || '') !== (novo.mao || '')), novo].slice(-MAX_LOOKS);
export const perguntaDeComprar = (n: number, total: number, saldo: number) => ({ titulo: `Comprar ${pl(n, 'peça', 'peças')}?`, texto: `${pl(total, 'VybeCoin', 'VybeCoins')}. Seu saldo vai de ${saldo} para ${saldo - total}. As peças ficam suas, em Meus.`, confirmar: `Comprar por ${total}` });

// ---------- as imagens ----------
// O desenho sai do gerador do próprio Habbo; se ele falhar, do espelho que a versão anterior já usava.
export const imagem = (figura: string, o: { direcao?: number; cabeca?: boolean; tamanho?: 'n' | 'l'; mao?: string } = {}) => { const d = String(o.direcao ?? 2); return `https://www.habbo.com/habbo-imaging/avatarimage?${new URLSearchParams({ figure: figura, direction: d, head_direction: d, size: o.tamanho || 'n', gesture: 'sml', ...(o.cabeca ? { headonly: '1' } : {}), ...(o.mao ? { action: o.mao } : {}) })}`; };
export const reserva = (url: string) => (url.startsWith('https://www.habbo.com/') ? `https://www.habboassets.com/imaging/avatar.png?${url.split('?')[1]}` : '');
// A foto de uma roupa sozinha (na Loja): o boneco padrão do corpo certo com ela.
export function fotoDaRoupa(c: Catalogo, classe: string) { const p = daClasse(classe), s = p && conjunto(c, p.t, p.id); if (!p || !s) return ''; const g: Genero = s[1] === 'F' ? 'F' : 'M'; return imagem(escreverFigura(c, vestir(c, lerFigura(c, PADRAO[g]), p.t, p.id)), { direcao: 3, cabeca: tipo(p.t)?.cabeca }); }
// Quando o que falta é exatamente uma skin, ela sai mais barata que as peças soltas.
export const kitDasFaltas = (c: Catalogo, r: Roupas, f: Figura, classes: string[]) => (r?.kits || []).find((k) => { const pagas = k.classes.filter((x) => { const p = daClasse(x); return p && serve(conjunto(c, p.t, p.id), f.g) && classes.includes(x); }), conta = contaDoKit(k, f.g); return classes.length > 1 && pagas.length === classes.length && conta.faltam === classes.length; }) || null;
