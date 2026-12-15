// O que o passeio precisa saber da tela: qual roteiro vale agora (cada tela avisa quando abre) e o que a pessoa já viu.
import { useSyncExternalStore } from 'react';
import { chaveDoPasseio, lerVistos, marcarVisto, type Vistos } from '../regras/passeio.ts';

let tela = '';
const ouvintes = new Set<() => void>();
export function avisarTela(chave: string) { if (chave !== tela) { tela = chave; ouvintes.forEach((f) => f()); } }
export const useTelaDoPasseio = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => tela);
export const lerVistosDe = (pessoaId: string | number): Vistos => { try { return lerVistos(localStorage.getItem(chaveDoPasseio(pessoaId))); } catch { return lerVistos(null); } };
export function guardarVisto(pessoaId: string | number, passeio: string): Vistos {
  const v = marcarVisto(lerVistosDe(pessoaId), passeio, new Date().toISOString());
  try { localStorage.setItem(chaveDoPasseio(pessoaId), JSON.stringify(v)); } catch { /* sem guardar: o passeio pode voltar */ }
  return v;
}
