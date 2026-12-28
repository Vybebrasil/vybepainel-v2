// O QUARTO DA MINHA SALA (inventário v3/inventario/minha-sala.md §4.5): a sala em ladrilhos. Aqui fica o que é conta:
// a posição que trafega na presença (porcentagem) virando ladrilho e de volta, o que cada móvel bloqueia, o caminho de
// um ladrilho a outro e o passo do teclado. O desenho é do motor de mundo/quarto.mjs. Anda-se sempre de ladrilho em
// ladrilho, nas quatro direções.
export type Ponto = { x: number; y: number };
export type Item = [string, number, number, number?, ...unknown[]];

// A presença trafega em porcentagem (6 a 94) na escala do mapa geral do Escritório (80 ladrilhos); dentro de uma sala
// a posição é local e vai com a mesma conta (vybe-escritorio-planta.js: escritorioParaMapa).
const MAPA = 80;
export const paraLadrilho = (pct: number) => ((Number(pct) - 6) / 88) * MAPA;
export const paraPorcentagem = (ladrilho: number) => Math.max(6, Math.min(94, 6 + (ladrilho / MAPA) * 88));

// ---------- a sala ----------
export const LADO = 8; // toda sala pessoal tem 8 × 8 ladrilhos na planta atual
const PLANTA_DESDE = '2026-10-17T12:30:00Z'; // camada salva antes disso era de outra planta e não vale
export type Base = { mapa?: { camadas?: Record<string, { itens?: Item[]; em?: string; versao?: number } | undefined> } } | null | undefined;
// As duas cores de cada piso e a cor de parede de cada sala, as mesmas da planta do Escritório (vybe-escritorio-planta.js).
export const PISO: Record<string, [string, string]> = { madeira: ['#6b4a33', '#62432e'], clara: ['#9c7550', '#916b48'], concreto: ['#3d3f46', '#383a40'], carpete: ['#2c3444', '#27303e'], preto: ['#1b1b20', '#17171b'], cafe: ['#c9c4bd', '#bdb8b1'], verde: ['#23493a', '#1f4134'], deck: ['#8a5f3c', '#7f5736'], lareira: ['#4f3626', '#472f21'], cinema: ['#262a3c', '#222536'], pista: ['#2c2338', '#271f32'], marmore: ['#d9d6d0', '#cfccc5'], gramado: ['#4f8a43', '#467d3c'], nogueira: ['#3e2a1e', '#36241a'], vinho: ['#5a2230', '#4f1d2a'],
  sala0: ['#7a4f3a', '#704836'], sala1: ['#5e4636', '#564031'], sala2: ['#3f4a5c', '#394354'], sala3: ['#6b5a3e', '#625238'], sala4: ['#6a4555', '#613f4e'], sala5: ['#4a5a48', '#435242'], sala6: ['#5a4a6a', '#524361'], sala7: ['#7a5a3a', '#705235'], sala8: ['#45545e', '#3f4d56'] };
const CORES_DAS_SALAS = ['#ff8a35', '#ffb347', '#ffd166', '#5aa9ff', '#ff6fa8', '#7ee08a', '#b48cff', '#5ad1e6', '#e8a87c'];
export type Acabamento = { sala_piso?: string; sala_parede?: string } | null | undefined;
const ehCor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
// O piso e a parede: os que o dono escolheu no Decorar; sem escolha, os da sala na planta (cada sala tem os seus).
export function acabamentoDaSala(zona: string, d: Acabamento) { const n = Number(/^sala-(\d+)$/.exec(zona)?.[1] ?? -1); return { piso: PISO[d?.sala_piso || ''] || PISO[`sala${n}`] || null, parede: ehCor(d?.sala_parede) ? d!.sala_parede! : CORES_DAS_SALAS[n] || '#E9E2D6' }; }
export function quartoDe(base: Base, zona: string, nome: string, decoracao?: Acabamento) { const c = base?.mapa?.camadas?.[zona], vale = Boolean(c?.itens) && new Date(c?.em || 0) >= new Date(PLANTA_DESDE), itens = vale ? (c!.itens as Item[]).filter((i) => Array.isArray(i) && typeof i[0] === 'string') : [];
  const A = acabamentoDaSala(zona, decoracao);
  return { id: zona, nome: nome || 'Sala', w: LADO, h: LADO, nivelEm: null, piso: A.piso, parede: A.parede, semParedes: false, pisoEm: null, itens, nota: vale ? '' : 'Esta sala ainda não tem decoração salva: aparece vazia.' }; }
// Entra-se pela porta: embaixo, no meio da última linha.
export const entrada = (w = LADO, h = LADO): Ponto => ({ x: Math.max(0, Math.floor(w / 2) - 1), y: h - 1 });

// ---------- o que bloqueia ----------
// A ficha oficial de cada móvel (fisica.json): bit 1 pisa, 2 senta, 4 deita, 16 é de parede. Em assento e cama se
// entra (o boneco senta ou deita); no que não se pisa, não.
export type Fisica = Record<string, [number, number?] | undefined>;
export function bloqueados(itens: Item[], fisica: Fisica, pegada: (classe: string, dir: number) => { w: number; h: number }) { const b = new Set<string>();
  for (const [classe, ix, iy, dir] of itens) { const f = fisica[classe]; if (!f || f[0] & 16 || /^vybeimg_/.test(classe) || f[0] & 1 || f[0] & 2 || f[0] & 4) continue; let p = { w: 1, h: 1 }; try { p = pegada(classe, Number(dir) || 0); } catch { /* sem medida: um ladrilho */ }
    for (let a = 0; a < p.w; a++) for (let c = 0; c < p.h; c++) b.add(`${Math.floor(Number(ix)) + a},${Math.floor(Number(iy)) + c}`); }
  return b; }

// ---------- andar ----------
export type Chao = { w: number; h: number; bloqueado: Set<string>; ocupado: Set<string> };
const k = (p: Ponto) => `${p.x},${p.y}`, dentro = (p: Ponto, c: Chao) => p.x >= 0 && p.y >= 0 && p.x < c.w && p.y < c.h;
export const livre = (p: Ponto, c: Chao) => dentro(p, c) && !c.bloqueado.has(k(p)) && !c.ocupado.has(k(p));
// O caminho mais curto de ladrilho em ladrilho (quatro direções). Devolve os passos (sem o ponto de partida) ou o aviso.
export function caminho(de: Ponto, para: Ponto, c: Chao): { passos: Ponto[]; aviso: string } { const a = { x: Math.round(de.x), y: Math.round(de.y) }, b = { x: Math.floor(para.x), y: Math.floor(para.y) };
  if (!dentro(b, c)) return { passos: [], aviso: 'Aí não se anda: clique no piso da sala.' }; if (c.bloqueado.has(k(b))) return { passos: [], aviso: 'Aí tem um móvel: clique no chão ao lado dele.' }; if (c.ocupado.has(k(b))) return { passos: [], aviso: 'Esse lugar está ocupado: clique num ladrilho ao lado.' }; if (k(a) === k(b)) return { passos: [], aviso: '' };
  const veio = new Map<string, Ponto | null>([[k(a), null]]), fila = [a];
  for (let i = 0; i < fila.length; i++) { const p = fila[i]; if (k(p) === k(b)) { const passos: Ponto[] = []; for (let q: Ponto | null = p; q && k(q) !== k(a); q = veio.get(k(q)) || null) passos.unshift(q); return { passos, aviso: '' }; }
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const n = { x: p.x + dx, y: p.y + dy }; if (!veio.has(k(n)) && livre(n, c)) { veio.set(k(n), p); fila.push(n); } } }
  return { passos: [], aviso: 'Não dá para chegar aí: há móvel ou alguém no caminho.' }; }
// W A S D e as setas: um ladrilho por toque. Na vista em diagonal, W sobe (para o fundo), S desce, A vai à esquerda e D à direita.
const TECLAS: Record<string, [number, number]> = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
export const passoDaTecla = (tecla: string, de: Ponto, c: Chao): Ponto | null => { const t = TECLAS[tecla.toLowerCase()]; if (!t) return null; const n = { x: Math.round(de.x) + t[0], y: Math.round(de.y) + t[1] }; return livre(n, c) ? n : null; };
export const direcaoDaTecla = (tecla: string): [number, number] | null => TECLAS[tecla.toLowerCase()] || null;
export const ehTeclaDeAndar = (tecla: string) => tecla.toLowerCase() in TECLAS;
// Ladrilhos por segundo: andando e correndo (Shift).
export const PASSO_MS = 385, PASSO_CORRENDO_MS = 190;

// ---------- quem está na sala ----------
export type NaSala = { id: string; nome: string; zona?: string; x?: number; y?: number; status?: string; perfil?: unknown };
// O que o motor recebe: cada pessoa desta sala no ladrilho dela. A minha posição é a local (a que eu ando); a dos
// outros vem da presença. Quem está fora da chamada chega com a posição padrão e o motor acomoda no ladrilho livre mais perto.
export function gente(online: NaSala[], zona: string, eu: string, meu: Ponto | null, w = LADO, h = LADO) { const lim = (v: number, max: number) => Math.max(0, Math.min(max - 1, Math.round(v)));
  return online.filter((p) => p.zona === zona).map((p) => { const souEu = String(p.id) === eu, f = (p.perfil || {}) as { roupa?: string; pele?: string; cabelo?: string; figura?: string };
    return { id: String(p.id), nome: souEu ? 'Você' : p.nome, zona, eu: souEu, x: souEu && meu ? meu.x : lim(paraLadrilho(p.x ?? 50), w), y: souEu && meu ? meu.y : lim(paraLadrilho(p.y ?? 50), h), roupa: f.roupa, pele: f.pele, cabelo: f.cabelo, figura: f.figura || '', status: p.status || '' }; }); }
export const ocupados = (g: { x: number; y: number; eu: boolean }[]) => new Set(g.filter((p) => !p.eu).map((p) => `${Math.round(p.x)},${Math.round(p.y)}`));
export const AJUDA = 'Clique no piso para andar e numa cadeira para sentar, ou use W A S D e as setas (Shift corre). Arraste para mover a vista; a roda aproxima.';
