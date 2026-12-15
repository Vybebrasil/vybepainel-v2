// A ficha oficial dos móveis (fisica.json, a mesma do Escritório): o que é assento, cama, de parede ou não se pisa.
// Lida uma vez por sessão; sem resposta, vale vazio (nada bloqueia, nada é de parede).
import type { Fisica } from '../regras/quarto.ts';

let fisica: Promise<Fisica> | null = null;
export const lerFisica = () => (fisica ||= fetch('/api/painel?area=escritorio&acao=arte&arquivo=fisica.json', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})) as Promise<Fisica>);
