// "Ver como" (Paulo, 09/11/2026: os donos podem ver a tela como qualquer pessoa, para conferir). Vale para a tela toda e
// só nesta aba (sessionStorage, a mesma chave do sistema atual). Só donos e quem administra podem trocar.
import { useSyncExternalStore } from 'react';

const CHAVE = 'vybe.verComo';
const ler = () => { try { return sessionStorage.getItem(CHAVE) || ''; } catch { return ''; } };
let atual = ler();
const ouvintes = new Set<() => void>();
export function definirVerComo(id: string) {
  atual = String(id || '');
  try { if (atual) sessionStorage.setItem(CHAVE, atual); else sessionStorage.removeItem(CHAVE); } catch { /* sem guardar */ }
  ouvintes.forEach((f) => f());
}
export const useVerComo = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => atual);
