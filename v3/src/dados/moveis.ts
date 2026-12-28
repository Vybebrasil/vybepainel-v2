// A ficha oficial dos móveis (fisica.json, a mesma do Escritório): o que é assento, cama, de parede ou não se pisa.
// Lida uma vez por sessão; sem resposta, vale vazio (nada bloqueia, nada é de parede).
import type { Fisica } from '../regras/quarto.ts';
import type { DoCatalogo } from '../regras/loja.ts';

let fisica: Promise<Fisica> | null = null;
export const lerFisica = () => (fisica ||= fetch('/api/painel?area=escritorio&acao=arte&arquivo=fisica.json', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})) as Promise<Fisica>);

// O nome de cada móvel em português, pelo catálogo; sem catálogo, o nome técnico.
let nomes: Promise<(classe: string) => string> | null = null;
export const lerNomes = () => (nomes ||= Promise.all([import('../regras/loja.ts'), fetch('/api/painel?area=escritorio&acao=arte&arquivo=catalogo.json', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : []), () => []) as Promise<DoCatalogo[]>]).then(([L, l]) => { const m = new Map((Array.isArray(l) ? l : []).map((x) => [x.classe, x])); return (c: string) => L.nomeDe(m.get(c) || { classe: c }); }));
