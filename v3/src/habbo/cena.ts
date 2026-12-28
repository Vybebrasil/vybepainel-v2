// A SALA NA TELA, com o desenho original do Habbo: abre o motor 2D (virtual:motor-habbo) num espaço da tela e cuida de
// andar, sentar e decorar. As contas estão em regras/salaHabbo.ts. O motor não troca piso nem parede com a sala aberta:
// quando o acabamento muda, a sala é montada de novo no mesmo enquadramento.
import * as motor from 'virtual:motor-habbo';
import { PASSO_MS, type Item, type Ponto } from '../regras/quarto.ts';
import * as H from '../regras/salaHabbo.ts';
import './habbo.css';

const M = motor as unknown as H.Motor;
export type Gente = { id: string; nome: string; eu: boolean; x: number; y: number; status?: string; figura?: string; roupa?: string; pele?: string; cabelo?: string };
type Perfil = Record<string, unknown> | null | undefined;
export type Info = { tipo?: string; classe?: string; item?: Item };
export type Edicao = { itens: Item[]; aoMudar: (itens: Item[], info?: Info) => void; aoSelecionar: (i: number | null) => void; aoSegurar: (c: string | null) => void; aoAviso: (t: string) => void; aoSair: () => void; tipoDeParede: (c: string) => string };
export type Cena = { balao: HTMLElement; W: number; D: number; entrada: Ponto; itensDaSala: () => Item[]; atualizar: (base: H.BaseDaSala, perfil: Perfil) => void; pessoas: (l: Gente[], falando: string[]) => void; aoClicarPiso: (f: (p: Ponto) => void) => void; caminho: (de: Ponto, para: Ponto) => { passos: Ponto[]; aviso: string }; passo: (de: Ponto, dx: number, dy: number) => Ponto | null; verTudo: () => void; destruir: () => void;
  iniciarEdicao: (o: Edicao) => boolean; pararEdicao: () => void; selecionar: (i: number | null) => void; segurar: (classe: string | null) => void; porNoMeio: () => void; girar: () => void; guardar: () => void; definirItens: (itens: Item[]) => void; definirDecoracao: (d: Record<string, unknown>) => void };
type Ed = Edicao & { sel: number | null; novo: { classe: string; dir: number } | null; arrasto: { i: number; dx: number; dy: number; alvo: { x: number; y: number; dir?: number } | null } | null; grade: boolean; vez: number };

const COR = { disponivel: '#3fbf7f', foco: '#b9a8ff', reuniao: '#ffb27a', ausente: '#9aa0ab' } as Record<string, string>, TEXTO = { foco: 'em foco', reuniao: 'em reunião', ausente: 'ausente' } as Record<string, string>;
const SETAS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export async function abrirSala(palco: HTMLElement, o: { zona: string; nome: string; base: H.BaseDaSala; perfil: Perfil; eu: string }): Promise<Cena> {
  let base = o.base, perfil = o.perfil, itens: Item[] = [], amb: H.Ambiente, planta: H.Planta, mapa: H.Mapa, el: HTMLElement, aoPiso: (p: Ponto) => void = () => undefined, lista: Gente[] = [], falando: string[] = [], ed: Ed | null = null, vivo = true, assinatura = '';
  const sala = () => ({ w: amb.x1 - amb.x0, h: amb.y1 - amb.y0 }), assinar = () => JSON.stringify([base?.mapa?.camadas?.[o.zona]?.itens, perfil]);

  // O balão do dia flutua sobre o computador (sem computador, sobre a mesa; sem os dois, não aparece). O conteúdo é da
  // tela, que desenha dentro deste elemento; aqui só se cuida do lugar. O que se clica nele não chega ao mapa.
  const balao = document.createElement('div'); balao.className = 'v3-hb-balao'; balao.hidden = true;
  function porBalao() { const i = H.ondeFicaOBalao(itens); const no = i == null || ed ? null : pecaNaTela(i); balao.hidden = !no; if (!no) return; const w = no.offsetWidth, x = parseFloat(no.style.left) || 0, y = parseFloat(no.style.top) || 0; balao.style.left = `${x + w / 2}px`; balao.style.top = `${y}px`; const dentroDe = el.querySelector('.mapa-palco'); if (dentroDe && balao.parentElement !== dentroDe) dentroDe.append(balao); }
  const pecaNaTela = (i: number) => { const m = mapa.moveisEm(Math.floor(Number(itens[i][1])), Math.floor(Number(itens[i][2]))).find((k) => doDono(k) === i) as (H.Movel & { no?: HTMLElement }) | undefined; return m?.no || null; };

  function montar(novos?: Item[]) { const a = H.ambienteDaSala(M, base, o.zona, o.nome, perfil); if (!a) throw new Error('Sala sem planta: ' + o.zona);
    const camera = mapa! && mapa.camera(), antes = mapa! && [mapa, el] as const, mesmaMedida = amb! && amb.x1 === a.x1 && amb.y1 === a.y1; amb = a; itens = novos || H.itensDaSala(M, base, o.zona, a); planta = H.plantaDaSala(M, base, a, itens);
    el = document.createElement('div'); el.className = 'ofc-mapa'; palco.append(el);
    const m = mapa = M.criarMapaEscritorio(el, { planta, eu: o.eu, aoClicar, aoPassar, aoPegar, aoArrastar, aoSoltar, aoCancelar: () => { if (ed) ed.arrasto = null; void mapa.previa(null); } });
    if (camera && mesmaMedida) mapa.restaurarCamera(camera); else mapa.enquadrarQuarto();
    desenharGente(); if (ed) { mapa.grade(ed.grade ? planta.ambientes[0] : null); destacar(); }
    // A sala anterior só sai quando a nova está desenhada: trocar o piso não pisca.
    const pronto = m.prontos.then(() => { antes?.[0].destruir(); antes?.[1].remove(); if (vivo && m === mapa) { desenharGente(); destacar(); porBalao(); } });
    return pronto; }
  const repor = () => { void mapa.definirMoveis([...H.comOrigem(itens, o.zona), ...planta.fixos]).then(() => { if (!vivo) return; destacar(); desenharGente(); porBalao(); }); };
  const destacar = () => mapa.destacar(ed?.sel != null ? { camada: o.zona, i: ed.sel } : null);

  // ---------- as pessoas ----------
  // Quem anda um ladrilho vai em movimento contínuo no ritmo dos passos (o motor sozinho faria passo e pausa).
  const andando = new Map<string, { x: number; y: number; de: Ponto; para: Ponto; ini: number; dur: number; quadro: number; ultimo: number }>(), onde = new Map<string, Ponto>();
  const pose = (x: number, y: number) => { const s = mapa.assentoEm(x, y); if (s !== undefined) return { acao: 'sit', dir: s }; const c = mapa.camaEm(x, y); return c !== undefined ? { acao: 'lay', dir: c } : { acao: 'std' }; };
  function desenharGente() { mapa.atualizarPessoas(lista.map((p) => { const w = andando.get(p.id), s = p.status || 'disponivel'; return { id: p.id, nome: p.nome, x: w ? w.x : p.x, y: w ? w.y : p.y, ...(w ? { acao: 'wlk', local: true } : pose(p.x, p.y)), perfil: { figura: p.figura, roupa: p.roupa, pele: p.pele, cabelo: p.cabelo }, status: s, corStatus: COR[s] || COR.disponivel, statusTexto: TEXTO[s] || '', rotulo: p.nome }; }));
    for (const p of lista) mapa.marcarFalando(p.id, falando.includes(p.id)); }
  function andarAte(id: string, para: Ponto) { const agora = performance.now(), a = andando.get(id), de = a ? { x: a.x, y: a.y } : onde.get(id)!; if (a) cancelAnimationFrame(a.quadro);
    const w = { x: de.x, y: de.y, de, para, ini: agora, dur: a ? Math.max(150, Math.min(PASSO_MS, agora - a.ultimo)) : PASSO_MS, quadro: 0, ultimo: agora }; andando.set(id, w); const dir = M.mapaDirecaoDoPasso(para.x - de.x, para.y - de.y);
    const tique = (t: number) => { if (!vivo || andando.get(id) !== w) return; const k = Math.max(0, Math.min(1, (t - w.ini) / w.dur)); w.x = de.x + (para.x - de.x) * k; w.y = de.y + (para.y - de.y) * k; mapa.mover(id, w.x, w.y, dir, 'wlk');
      if (t - w.ini < w.dur + 60) w.quadro = requestAnimationFrame(tique); else { andando.delete(id); desenharGente(); } };
    mapa.mover(id, de.x, de.y, dir, 'wlk'); w.quadro = requestAnimationFrame(tique); }
  function pessoas(l: Gente[], f: string[]) { lista = l; falando = f; const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;
    for (const p of l) { const era = andando.get(p.id)?.para || onde.get(p.id); if (era && !quieto && (era.x !== p.x || era.y !== p.y) && Math.max(Math.abs(era.x - p.x), Math.abs(era.y - p.y)) <= 1.5) andarAte(p.id, { x: p.x, y: p.y }); else if (era && (era.x !== p.x || era.y !== p.y)) andando.delete(p.id); onde.set(p.id, { x: p.x, y: p.y }); }
    for (const id of onde.keys()) if (!l.some((p) => p.id === id)) { onde.delete(id); andando.delete(id); } desenharGente(); }

  // ---------- andar ----------
  const ocupado = (x: number, y: number) => lista.some((p) => !p.eu && Math.round(p.x) === x && Math.round(p.y) === y), dentro = (x: number, y: number) => x >= 0 && y >= 0 && x < sala().w && y < sala().h && planta.andavel?.(x, y) !== false;
  function caminho(de: Ponto, para: Ponto) { let x = Math.floor(para.x), y = Math.floor(para.y); if (!dentro(x, y)) return { passos: [], aviso: 'Aí não se anda: clique no piso da sala.' };
    const cama = mapa.cabeceiraEm(x, y); if (cama) ({ x, y } = cama); if (ocupado(x, y)) return { passos: [], aviso: 'Esse lugar está ocupado: clique num ladrilho ao lado.' }; if (mapa.bloqueadoEm(x, y)) return { passos: [], aviso: 'Aí tem um móvel: clique no chão ao lado dele.' };
    const passos = mapa.caminho(de, { x, y }, (a, b) => ocupado(a, b) || !dentro(a, b)); return passos ? { passos, aviso: '' } : { passos: [], aviso: 'Não dá para chegar aí: há móvel ou alguém no caminho.' }; }
  const passo = (de: Ponto, dx: number, dy: number) => { const x = Math.round(de.x), y = Math.round(de.y), n = { x: x + dx, y: y + dy }; return dentro(n.x, n.y) && !ocupado(n.x, n.y) && !mapa.bloqueadoEm(n.x, n.y) && mapa.podePassar(x, y, dx, dy) ? n : null; };

  // ---------- decorar ----------
  const doDono = (m: H.Movel | null | undefined) => (m?.origem?.camada === o.zona && Number.isInteger(m.origem.i) && itens[m.origem.i] ? m.origem.i : null), ehParede = (c: string) => Boolean(ed?.tipoDeParede(c));
  function selecionar(i: number | null) { if (!ed) return; ed.sel = i != null && itens[i] ? i : null; destacar(); ed.aoSelecionar(ed.sel); }
  function mudar(novos: Item[], info?: Info) { itens = novos; if (ed?.sel != null && !itens[ed.sel]) ed.sel = null; repor(); ed?.aoMudar(itens.map((i) => [...i] as Item), info); }
  const medir = async (classe: string, dir: number) => { try { return await mapa.medidas(classe, dir); } catch { return { x: 1, y: 1, z: 0, dir, direcoes: [dir] } as H.Medidas; } };
  function segurar(classe: string | null) { const e = ed; if (!e) return; void mapa.previa(null); e.novo = classe ? { classe, dir: 2 } : null; el.classList.toggle('v3-hb-pondo', Boolean(classe)); if (classe) { selecionar(null); grade(true); void medir(classe, 2).then((m) => { if (e.novo?.classe === classe) e.novo.dir = m.dir; }); } e.aoSegurar(classe); }
  function grade(sim: boolean) { if (!ed) return; ed.grade = sim; mapa.grade(sim ? planta.ambientes[0] : null); }
  // Onde a peça da mão (ou arrastada) cai, para o ponto do ponteiro.
  async function lugar(classe: string, dir: number, x: number, y: number, fx: number, fy: number, ignorar: Set<number>) {
    if (ehParede(classe)) { const l = H.lugarNaParede(planta.divisorias, x, y, fx, fy); return l ? { ...l, altura: 1, ok: true } : { x, y, dir, altura: 1, ok: false }; }
    const d = H.dimDe(await medir(classe, dir)), p = H.encaixar(x, y, d, sala()); return { ...p, dir, altura: H.pouso(M, mapa.moveisEm, classe, p.x, p.y, d, o.zona, ignorar), ok: dentro(x, y) }; }
  const alvoDe = (fx: number, fy: number, m: H.Movel | null) => { const mesa = m && !m.parede && M.mapaFisica(m.classe).poe ? m : null; return H.ladrilhoNoTampo(fx, fy, mesa, mesa ? M.mapaTopoMovel(mesa) : 0); };
  async function por(x: number, y: number, fx: number, fy: number) { const e = ed, n = e?.novo; if (!e || !n) return; const { classe } = n, parede = ehParede(classe), l = await lugar(classe, n.dir, x, y, fx, fy, new Set()); if (ed !== e || e.novo !== n) return;
    if (!l.ok) { e.aoAviso(parede ? 'Itens de parede vão encostados numa parede: clique no piso junto dela.' : 'Ponha dentro da sua sala.'); return; }
    segurar(null); mudar([...itens, [classe, l.x, l.y, l.dir, 0, l.altura]], { tipo: 'por', classe }); selecionar(itens.length - 1); }
  function porNoMeio() { const n = ed?.novo; if (!n) return; const s = sala(), x = Math.floor(s.w / 2), y = Math.floor(s.h / 2); if (!ehParede(n.classe)) { void por(x, y, x, y); return; }
    for (const [a, b] of [...Array.from({ length: s.w }, (_, i) => [(x + i) % s.w, 0]), ...Array.from({ length: s.h }, (_, i) => [0, i])]) if (H.lugarNaParede(planta.divisorias, a, b, a + .5, b + .2)) { void por(a, b, a + .5, b + .2); return; } ed?.aoAviso('Esta sala não tem parede para pendurar.'); }
  // Peça apoiada (ou no chão) procura apoio no lugar novo; altura escolhida à mão no Escritório continua como está.
  async function mover(i: number, x: number, y: number, dir?: number) { const e = ed, it = itens[i]; if (!e || !it) return; const d = H.dimDe(await medir(it[0], Number(it[3]) || 0)); if (ed !== e || itens[i] !== it) return;
    const junto = H.emCimaDe(itens, i, d, ehParede), fora = new Set([i, ...junto]), tinha = Number(it[5]) || 0, apoio = ehParede(it[0]) ? null : H.pouso(M, mapa.moveisEm, it[0], Number(it[1]), Number(it[2]), d, o.zona, fora), solta = apoio != null && (!tinha || Math.abs(apoio - tinha) < 0.06), altura = solta ? H.pouso(M, mapa.moveisEm, it[0], x, y, d, o.zona, fora) : undefined;
    if (x === Number(it[1]) && y === Number(it[2]) && (dir == null || dir === it[3])) return; mudar(H.moverItem(itens, i, { x, y, dir, altura }, junto), { tipo: 'mover' }); }
  function aoClicar(fx: number, fy: number, obj: { tipo: string; item: H.Movel } | null) { const m = obj?.tipo === 'movel' ? obj.item : null;
    if (!ed) { const f = m && M.mapaFisica(m.classe); aoPiso(m && f && (f.senta || f.deita) ? alvoNoMovel(fx, fy, m) : m && !f?.pisa ? { x: Math.floor(m.x), y: Math.floor(m.y) } : { x: fx, y: fy }); return; }
    if (ed.novo) { const p = ehParede(ed.novo.classe) ? { x: Math.floor(fx), y: Math.floor(fy) } : alvoDe(fx, fy, m); void por(p.x, p.y, fx, fy); return; }
    selecionar(null); grade(true); }
  // No sofá, o lugar clicado; se ele estiver ocupado, o primeiro livre.
  function alvoNoMovel(fx: number, fy: number, m: H.Movel): Ponto { const p = H.ladrilhoNoTampo(fx, fy, m, (m.altura || 0) + 0.5); if (!ocupado(p.x, p.y)) return p; for (let i = 0; i < Math.max(1, Math.round(m.dim.x)); i++) for (let j = 0; j < Math.max(1, Math.round(m.dim.y)); j++) { const q = { x: Math.floor(m.x) + i, y: Math.floor(m.y) + j }; if (!ocupado(q.x, q.y) && mapa.assentoEm(q.x, q.y) !== undefined) return q; } return p; }
  async function mostrar(classe: string, dir: number, x: number, y: number, fx: number, fy: number, ignorar: Set<number>) { const e = ed; if (!e) return null; const vez = ++e.vez, l = await lugar(classe, dir, x, y, fx, fy, ignorar); if (ed !== e || e.vez !== vez) return null; void mapa.previa(classe, l.x, l.y, l.dir, l.ok, l.altura); return l; }
  function aoPassar(x: number, y: number, cx?: number, cy?: number, fx?: number, fy?: number) { const n = ed?.novo; if (!ed || !n) return; if (x < 0 || y < 0 || cx == null || cy == null || fx == null || fy == null) { ed.vez++; void mapa.previa(null); return; }
    const obj = ehParede(n.classe) ? null : mapa.objetoEm(cx, cy), p = obj?.tipo === 'movel' ? alvoDe(fx, fy, obj.item) : { x, y }; void mostrar(n.classe, n.dir, p.x, p.y, fx, fy, new Set()); }
  function aoPegar(x: number, y: number, _fx: number, _fy: number, m: H.Movel | null) { if (!ed || ed.novo) return false; const i = doDono(m) ?? (m ? null : doDono(mapa.moveisEm(x, y).find((k) => doDono(k) != null))); if (i == null) return false; selecionar(i); const it = itens[i];
    if (ed.tipoDeParede(it[0]) === 'imagem') { ed.aoAviso('A imagem da equipe fica onde está; dá para guardar (Delete).'); ed.arrasto = null; return true; }
    ed.arrasto = { i, dx: x - Math.floor(Number(it[1])), dy: y - Math.floor(Number(it[2])), alvo: null }; return true; }
  function aoArrastar(x: number, y: number, fx: number, fy: number) { const a = ed?.arrasto; if (!ed || !a) return; const it = itens[a.i]; if (!it) return;
    if (ehParede(it[0])) { const l = H.lugarNaParede(planta.divisorias, x, y, fx, fy); a.alvo = l; void mapa.previa(it[0], l ? l.x : x, l ? l.y : y, l ? l.dir : Number(it[3]) || 0, Boolean(l), Number(it[5]) || 0); return; }
    a.alvo = { x: x - a.dx, y: y - a.dy }; void mostrar(it[0], Number(it[3]) || 0, a.alvo.x, a.alvo.y, fx, fy, new Set([a.i])); }
  async function aoSoltar(_x: number, _y: number, moveu: boolean) { const e = ed, a = e?.arrasto; if (!e || !a) return; e.arrasto = null; e.vez++; void mapa.previa(null); if (!moveu) return; const it = itens[a.i]; if (!it) return;
    if (ehParede(it[0])) { if (a.alvo) await mover(a.i, a.alvo.x, a.alvo.y, a.alvo.dir); else e.aoAviso('Solte junto de uma parede.'); return; }
    if (!a.alvo) return; const d = H.dimDe(await medir(it[0], Number(it[3]) || 0)); if (ed !== e) return; const p = H.encaixar(a.alvo.x, a.alvo.y, d, sala()); await mover(a.i, p.x, p.y); }
  async function girar() { const e = ed; if (!e) return; const n = e.novo, i = e.sel, it = i != null ? itens[i] : null, classe = n?.classe || it?.[0]; if (!classe) return; if (ehParede(classe)) { e.aoAviso(n ? 'Peça de parede segue a parede.' : 'Peça de parede segue a parede: arraste para a outra parede.'); return; }
    const dir = n ? n.dir : Number(it![3]) || 0, prox = H.proximaDirecao(dir, (await medir(classe, dir)).direcoes); if (ed !== e) return; if (prox == null) { e.aoAviso('Esse móvel não gira no Habbo.'); return; } if (n) { n.dir = prox; void mapa.previa(null); return; }
    const d = H.dimDe(await medir(classe, prox)); if (ed !== e || itens[i!] !== it) return; if (!H.cabe(Math.floor(Number(it![1])), Math.floor(Number(it![2])), d, sala())) { e.aoAviso('Girado, ele sairia da sala. Arraste para um lugar livre e gire de novo.'); return; }
    mudar(itens.map((x, k) => (k === i ? Object.assign([...x], { 3: prox }) as unknown as Item : x)), { tipo: 'girar' }); }
  function guardar() { if (!ed || ed.sel == null) return; const item = itens[ed.sel], i = ed.sel; ed.sel = null; mudar(itens.filter((_, k) => k !== i), { tipo: 'guardar', item }); ed.aoSelecionar(null); }
  async function empurrar(dx: number, dy: number) { const e = ed, i = e?.sel, it = i != null ? itens[i] : null; if (!e || i == null || !it) return; if (ehParede(it[0])) { e.aoAviso('Peça de parede: arraste para outro trecho da parede.'); return; } const d = H.dimDe(await medir(it[0], Number(it[3]) || 0)); if (ed !== e) return; const p = H.encaixar(Number(it[1]) + dx, Number(it[2]) + dy, d, sala()); await mover(i, p.x, p.y); }
  function tecla(ev: KeyboardEvent) { const alvo = ev.target as HTMLElement | null; if (!ed || ev.ctrlKey || ev.metaKey || alvo?.closest?.('input, textarea, select, [contenteditable=true]') || document.querySelector('[role=dialog], [role=alertdialog]')) return; const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (k === 'r') void girar(); else if (k === 'Delete' || k === 'Backspace') { if (ed.sel == null) return; guardar(); } else if (k === 'Escape') { if (ed.novo) segurar(null); else if (ed.sel != null) selecionar(null); else ed.aoSair(); } else if (k === 'g') grade(!ed.grade); else if (SETAS[k] && ed.sel != null && !ev.altKey) void empurrar(...SETAS[k]); else return;
    ev.preventDefault(); ev.stopPropagation(); }

  assinatura = assinar(); await montar();
  return { balao, get W() { return sala().w; }, get D() { return sala().h; }, get entrada() { return planta.entrada; }, itensDaSala: () => itens.map((i) => [...i] as Item), pessoas, caminho, passo, aoClicarPiso: (f) => { aoPiso = f; }, verTudo: () => mapa.enquadrarQuarto(),
    atualizar(b, p) { base = b; perfil = p; const nova = assinar(); if (ed || nova === assinatura) return; assinatura = nova; void montar(); },
    destruir() { vivo = false; removeEventListener('keydown', tecla, true); for (const w of andando.values()) cancelAnimationFrame(w.quadro); mapa.destruir(); palco.replaceChildren(); },
    iniciarEdicao(x) { if (!vivo) return false; ed = { ...x, sel: null, novo: null, arrasto: null, grade: true, vez: 0 }; if (JSON.stringify(x.itens) !== JSON.stringify(itens)) { itens = x.itens; repor(); } porBalao(); grade(true); addEventListener('keydown', tecla, true); return true; },
    pararEdicao() { if (!ed) return; removeEventListener('keydown', tecla, true); ed = null; el.classList.remove('v3-hb-pondo'); void mapa.previa(null); mapa.grade(null); destacar(); porBalao(); },
    selecionar, segurar, porNoMeio, girar: () => void girar(), guardar, definirItens(l) { itens = l; if (ed?.sel != null && !itens[ed.sel]) selecionar(null); repor(); },
    definirDecoracao(d) { const novo = { ...(perfil || {}), ...d }; if (JSON.stringify(novo) === JSON.stringify(perfil)) return; perfil = novo; void montar(itens); } };
}
