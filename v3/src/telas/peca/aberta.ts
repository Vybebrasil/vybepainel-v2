// A peça aberta agora. Qualquer tela abre por abrirPeca(id); a gaveta escuta. Fica num arquivo leve, separado da gaveta,
// para a casca e as telas não carregarem a gaveta inteira só para poder abri-la.
// foco: abrir já no briefing, no material bruto ou nos arquivos (os botões da linha levam direto ao lugar).
import { useSyncExternalStore } from 'react';

export type FocoDaPeca = '' | 'briefing' | 'bruto' | 'arquivos';
let aberta = '', focoInicial: FocoDaPeca = '';
const ouvintes = new Set<() => void>();
export function abrirPeca(id: string, foco: FocoDaPeca = '') { aberta = id; focoInicial = foco; ouvintes.forEach((f) => f()); }
export const usePecaAberta = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => aberta);
export const focoDaPeca = () => focoInicial;
