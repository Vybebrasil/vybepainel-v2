// A SALA COM O DESENHO ORIGINAL (arte do Habbo): do perfil do dono e da camada salva para a planta que o motor 2D
// desenha. São as contas de vybe-escritorio.js (escritorioAplicarSalas, escritorioItensDaCamada, escritorioPlantaDaCena)
// e de vybe-escritorio-editor.js (altura de pouso, giro, levar o que está em cima), sem tela e testáveis no node.
import type { Item, Ponto } from './quarto.ts';

export type Movel = { classe: string; x: number; y: number; dir?: number; altura?: number; dim: { x: number; y: number; z: number }; plano?: boolean; parede?: boolean; pendurado?: boolean; origem?: { camada: string; i: number } };
export type FichaDoMovel = { pisa: boolean; senta: boolean; deita: boolean; poe: boolean; altura: number | null; logica?: string | null };
export type Medidas = { x: number; y: number; z: number; dir: number; direcoes: number[]; imagem?: { tipo?: string } };
export type PessoaNoMapa = { id: string; nome: string; x: number; y: number; dir?: number; acao?: string; perfil: Record<string, unknown>; status?: string; corStatus?: string; statusTexto?: string; rotulo?: string; local?: boolean };
export type Mapa = { prontos: Promise<unknown>; atualizarPessoas: (l: PessoaNoMapa[]) => void; mover: (id: string, x: number, y: number, dir: number, acao: string) => void; marcarFalando: (id: string, sim: boolean) => void; definirMoveis: (l: unknown[]) => Promise<unknown>; moveisEm: (x: number, y: number) => Movel[]; objetoEm: (cx: number, cy: number) => { tipo: string; item: Movel } | null; destacar: (o: { camada: string; i: number } | null) => void; medidas: (classe: string, dir: number) => Promise<Medidas>; previa: (classe: string | null, x?: number, y?: number, dir?: number, cabe?: boolean, altura?: number) => Promise<void>; grade: (a: object | null) => void;
  caminho: (de: Ponto, para: Ponto, evitar?: (x: number, y: number) => boolean) => Ponto[] | null; podePassar: (x: number, y: number, dx: number, dy: number) => boolean; bloqueadoEm: (x: number, y: number) => boolean; assentoEm: (x: number, y: number) => number | undefined; camaEm: (x: number, y: number) => number | undefined; cabeceiraEm: (x: number, y: number) => Ponto | null; camera: () => object; restaurarCamera: (c: object) => void; enquadrarQuarto: () => void; destruir: () => void };
export type Ambiente = { id: string; nome: string; pessoal?: boolean; x0: number; y0: number; x1: number; y1: number; piso: string; cor: string; porta: string; planta?: string } & Record<string, unknown>;
export type Planta = { W: number; H: number; entrada: Ponto; ambientes: Ambiente[]; divisorias: (unknown[] & { baixa?: boolean })[]; fixos: unknown[]; andavel?: (x: number, y: number) => boolean } & Record<string, unknown>;
export type Motor = { estado: { base: unknown; edicao: unknown }; criarMapaEscritorio: (el: HTMLElement, o: Record<string, unknown>) => Mapa; mapaCarregarMovel: (classe: string) => Promise<{ dados: { visualizations: { size: number; directions?: Record<string, unknown> }[] }; imagem: unknown }>; mapaDesenharMovel: (m: unknown, dir: number, estado: number, quadro: number) => { canvas: HTMLCanvasElement } | null; mapaDirecaoValida: (dados: unknown, dir: number) => number; mapaFisica: (classe: string) => FichaDoMovel; mapaTopoMovel: (m: Movel) => number; mapaDirecaoDoPasso: (dx: number, dy: number) => number;
  escritorioPlantaDoQuarto: (a: Ambiente) => Planta; escritorioMoveisDaSala: (a: Ambiente) => Item[]; escritorioDimQuarto: (a: Ambiente) => { w: number; h: number }; escritorioPisosDoPerfil: (s: unknown) => string; escritorioCeldasDoPerfil: (s: unknown) => string; escritorioParedesDoPerfil: (s: unknown) => string; escritorioTexturasDoPerfil: (s: unknown) => Map<number, string>; ESCRITORIO_PLANTA: { ambientes: Ambiente[]; PISO: Record<string, unknown> }; ESCRITORIO_PLANTA_DESDE: string; ESCRITORIO_QUARTO_MAX: number; ESCRITORIO_LUZES_SALA: [string, ...unknown[]][] };
export type BaseDaSala = { quartos?: { plantas?: unknown[] }; mapa?: { imagens?: unknown[]; camadas?: Record<string, { itens?: Item[]; em?: string } | undefined> } } | null | undefined;
type Perfil = Record<string, unknown> | null | undefined;

// A ordem importa: o perfil guarda o número da cor e do piso pintados ladrilho a ladrilho (vybe-escritorio-ficha.js).
const PISOS_PINTADOS = ['', 'madeira', 'clara', 'concreto', 'carpete', 'preto', 'cafe', 'verde', 'deck', 'lareira', 'cinema', 'pista', 'marmore', 'gramado', 'nogueira', 'vinho'];
const PAREDES_PINTADAS = ['', '#ff8a35', '#ffb347', '#ffd166', '#ff6fa8', '#e05a5a', '#b48cff', '#7c6cff', '#5aa9ff', '#5ad1e6', '#7ee08a', '#3fb68b', '#e8e8ee', '#8a8f9c'];
const texto = (v: unknown) => (v == null ? '' : String(v)), ehCor = (v: unknown) => /^#[0-9a-f]{6}$/i.test(texto(v));
const espessura = (v: unknown) => (v !== '' && v != null && [-2, -1, 0, 1].includes(Number(v)) ? 2 ** Number(v) : 1);
export function trecho(a: Ambiente, i: number, max: number) { const k = i % max; return [`x:${a.x0 + k},${a.y0}`, `y:${a.x0},${a.y0 + k}`, `x:${a.x0 + k},${a.y1}`, `y:${a.x1},${a.y0 + k}`][Math.floor(i / max)]; }

// ---------- a sala ----------
export function ambienteDaSala(M: Motor, base: BaseDaSala, zona: string, nome: string, perfil: Perfil): Ambiente | null {
  M.estado.base = { quartos: base?.quartos }; M.estado.edicao = null;
  const molde = M.ESCRITORIO_PLANTA.ambientes.find((x) => x.id === zona && x.pessoal); if (!molde) return null;
  const p = perfil || {}, a: Ambiente = { ...molde, nome: nome || molde.nome, planta: texto(p.sala_planta) || 'amplo', celdasLivres: M.escritorioCeldasDoPerfil(p.sala_celdas) }, dim = M.escritorioDimQuarto(a), L = M.ESCRITORIO_QUARTO_MAX, alt = p.sala_altura_parede === '' || p.sala_altura_parede == null ? -1 : Number(p.sala_altura_parede);
  a.x1 = a.x0 + dim.w; a.y1 = a.y0 + dim.h;
  if (M.ESCRITORIO_PLANTA.PISO[texto(p.sala_piso)]) a.piso = texto(p.sala_piso);
  if (ehCor(p.sala_parede)) a.cor = texto(p.sala_parede);
  if (p.sala_porta === 'baixo' || p.sala_porta === 'direita') a.porta = p.sala_porta;
  const plano = /^plano:piso:\d+$/.test(texto(p.sala_piso_plano)) ? texto(p.sala_piso_plano) : '';
  Object.assign(a, { luz: M.ESCRITORIO_LUZES_SALA.some(([id]) => id === p.sala_luz) ? p.sala_luz : '', semParedes: p.sala_sem_paredes === true, espessuraParede: espessura(p.sala_espessura_parede), espessuraPiso: espessura(p.sala_espessura_piso), alturaParedeFixa: Number.isInteger(alt) && alt >= 0 && alt <= 15 ? alt : -1,
    texturas: plano ? [{ x0: 0, y0: 0, x1: dim.w, y1: dim.h, textura: plano }] : [], texturaParede: /^plano:parede:\d+$/.test(texto(p.sala_parede_plano)) ? p.sala_parede_plano : '' });
  // O que o dono pintou ladrilho a ladrilho e trecho a trecho.
  const pisos = new Map<string, string>(), paredes = new Map<string, object>(), lp = M.escritorioPisosDoPerfil(p.sala_pisos), lw = M.escritorioParedesDoPerfil(p.sala_paredes), tex = M.escritorioTexturasDoPerfil(p.sala_paredes_texturas);
  if (lp.length === L * L) for (let i = 0; i < L * L; i++) { const k = PISOS_PINTADOS[parseInt(lp[i], 16)]; if (k) pisos.set(`${a.x0 + (i % L)},${a.y0 + Math.floor(i / L)}`, k); }
  for (let i = 0; i < L * 4; i++) { const [estilo, c, h] = lw.length === L * 12 ? lw.slice(i * 3, i * 3 + 3) : '-00'; if (estilo === '-' && !tex.has(i)) continue;
    paredes.set(trecho(a, i, L), { estilo: estilo === '-' ? 'a' : estilo, cor: PAREDES_PINTADAS[parseInt(c, 16)] || a.cor, alt: estilo === '-' || Number(h) === 2 ? undefined : [46, 82][Number(h)], ...(tex.has(i) ? { textura: tex.get(i) } : {}) }); }
  a.pintura = { pisos, paredes, texturas: [...new Set(tex.values())] }; return a; }

// Os móveis: os que o dono salvou; sem nada salvo (ou salvo na planta antiga), os que vêm com a sala.
export function itensDaSala(M: Motor, base: BaseDaSala, zona: string, a: Ambiente): Item[] { const c = base?.mapa?.camadas?.[zona];
  if (Array.isArray(c?.itens) && new Date(c!.em || 0) >= new Date(M.ESCRITORIO_PLANTA_DESDE)) return c!.itens!.filter((i) => Array.isArray(i) && typeof i[0] === 'string').map((i) => [...i] as Item);
  return M.escritorioMoveisDaSala(a).map(([k, x, y, ...r]) => [k, x - a.x0, y - a.y0, ...r] as Item); }
// Onde o balão do dia pousa: o primeiro computador da sala; sem ele, a primeira mesa de trabalho.
export const ondeFicaOBalao = (itens: Item[]) => { const achar = (r: RegExp) => itens.findIndex((i) => r.test(String(i[0]))), pc = achar(/computer|laptop|deskcomp|rigpro/), mesa = pc >= 0 ? pc : achar(/(?<!bar)desk(?!lamp|tidy)/); return mesa >= 0 ? mesa : null; };
export const comOrigem = (itens: Item[], zona: string) => itens.map((it, i) => { const cfg = it[6]; return [...it.slice(0, 6), { camada: zona, i, ...(cfg && typeof cfg === 'object' && !Array.isArray(cfg) ? { cfg } : {}) }]; });
export function plantaDaSala(M: Motor, base: BaseDaSala, a: Ambiente, itens: Item[]) { const pq = M.escritorioPlantaDoQuarto(a), pt = a.pintura as { pisos: Map<string, string>; paredes: Map<string, object>; texturas: string[] };
  return { ...pq, folga: [16, -60], moveis: [...comOrigem(itens, a.id), ...pq.fixos], imagens: base?.mapa?.imagens || [], pisoLadrilho: (x: number, y: number) => pt.pisos.get(`${x},${y}`), paredeEm: (x: number, y: number, eixo: string) => pt.paredes.get(`${eixo}:${x},${y}`), texturasParede: pt.texturas }; }

// ---------- mexer nos móveis ----------
export type Dim = { w: number; h: number };
export const dimDe = (m: Medidas): Dim => ({ w: Math.max(1, Math.round(m.x)), h: Math.max(1, Math.round(m.y)) });
export const encaixar = (x: number, y: number, d: Dim, sala: Dim): Ponto => ({ x: Math.max(0, Math.min(Math.max(0, sala.w - d.w), Math.floor(x))), y: Math.max(0, Math.min(Math.max(0, sala.h - d.h), Math.floor(y))) });
export const cabe = (x: number, y: number, d: Dim, sala: Dim) => x >= 0 && y >= 0 && x + d.w <= sala.w && y + d.h <= sala.h;
// As direções em que a peça foi desenhada, em volta; null: não gira.
export function proximaDirecao(dir: number, direcoes: number[]) { const l = [...new Set(direcoes)].sort((a, b) => a - b); return l.length < 2 ? null : l[(l.indexOf(Number(dir)) + 1) % l.length]; }
// Em que altura a peça pousa, como no Habbo: em cima do que aceita coisas em cima (mesa, balcão, bloco), no tampo mais
// alto; ao lado do resto, no chão. O ladrilho de altura manda na altura dele.
export function pouso(M: Pick<Motor, 'mapaFisica' | 'mapaTopoMovel'>, moveisEm: (x: number, y: number) => Movel[], classe: string, x: number, y: number, d: Dim, zona: string, ignorar: Set<number>) {
  if (M.mapaFisica(classe).logica === 'altura') return 0; let alto = 0, magico: number | null = null;
  for (let i = 0; i < d.w; i++) for (let j = 0; j < d.h; j++) { const aqui = moveisEm(Math.floor(x) + i, Math.floor(y) + j).filter((m) => !m.parede && !m.pendurado && !(m.origem?.camada === zona && ignorar.has(m.origem.i)));
    const l = aqui.find((m) => M.mapaFisica(m.classe).logica === 'altura'); if (l) { magico = Math.max(magico ?? 0, l.altura || 0); continue; } if (!aqui.length) continue;
    const topo = aqui.reduce((a, b) => (M.mapaTopoMovel(b) > M.mapaTopoMovel(a) ? b : a)), f = M.mapaFisica(topo.classe); if (!f.poe && !topo.plano) continue; alto = Math.max(alto, f.senta ? topo.altura || 0 : M.mapaTopoMovel(topo)); }
  return Math.round(Math.min(40, magico ?? alto) * 100) / 100; }
// Quem está em cima da peça i (centro dentro da área dela): vai junto quando ela anda.
export const emCimaDe = (itens: Item[], i: number, d: Dim, ehParede: (c: string) => boolean) => { const b = itens[i], x = Number(b?.[1]), y = Number(b?.[2]); return !b || Number(b[5]) > 0 || ehParede(b[0]) ? [] : itens.flatMap((o, j) => { const cx = Number(o[1]) + 0.5, cy = Number(o[2]) + 0.5; return j !== i && Number(o[5]) > 0 && !ehParede(o[0]) && cx >= x && cx < x + d.w && cy >= y && cy < y + d.h ? [j] : []; }); };
export function moverItem(itens: Item[], i: number, para: { x: number; y: number; dir?: number; altura?: number }, junto: number[] = []): Item[] { const r = (v: number) => Math.round(v * 100) / 100, dx = para.x - Number(itens[i][1]), dy = para.y - Number(itens[i][2]);
  return itens.map((o, j) => { const n = [...o] as Item; if (j === i) { n[1] = para.x; n[2] = para.y; if (para.dir != null) n[3] = para.dir; if (para.altura != null) { while (n.length < 6) n.push(0); n[5] = para.altura; } } else if (junto.includes(j)) { n[1] = r(Number(o[1]) + dx); n[2] = r(Number(o[2]) + dy); } return n; }); }
// A parede alta mais perto do ponto: a do fundo (direção 4) ou a da esquerda (direção 2).
export function lugarNaParede(divisorias: Planta['divisorias'], x: number, y: number, fx: number, fy: number) { const altas = divisorias.filter((d) => !d.baixa) as unknown as [number, number, number, number][];
  const op = [...(altas.some(([x0, y0, x1, y1]) => y0 === y1 && y0 === y && x >= x0 && x < x1) ? [{ dist: fy - y, dir: 4 }] : []), ...(altas.some(([x0, y0, x1, y1]) => x0 === x1 && x0 === x && y >= y0 && y < y1) ? [{ dist: fx - x, dir: 2 }] : [])];
  return op.length ? { x, y, dir: op.sort((a, b) => a.dist - b.dist)[0].dir } : null; }
// O ponteiro em cima do tampo de uma mesa aponta para o ladrilho dela, não para o de trás.
export function ladrilhoNoTampo(fx: number, fy: number, m: Movel | null, topo: number): Ponto { if (!m) return { x: Math.floor(fx), y: Math.floor(fy) }; const lim = (v: number, a: number, n: number) => Math.max(Math.floor(a), Math.min(Math.floor(a) + Math.max(1, Math.round(n)) - 1, Math.floor(v))); return { x: lim(fx + topo, m.x, m.dim.x), y: lim(fy + topo, m.y, m.dim.y) }; }
