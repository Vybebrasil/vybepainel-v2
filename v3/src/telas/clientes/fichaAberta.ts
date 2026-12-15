// Qual ficha de cliente está aberta e em que aba. Abrir outro cliente volta para o Resumo.
import { useSyncExternalStore } from 'react';

export type Aba = 'resumo' | 'demandas' | 'conteudo' | 'reunioes' | 'onboarding' | 'financeiro' | 'ecossistema' | 'cerebro' | 'cadastro';
type Estado = { nome: string; aba: Aba };
let estado: Estado = { nome: '', aba: 'resumo' };
const ouvintes = new Set<() => void>();
const publicar = (e: Estado) => { estado = e; ouvintes.forEach((f) => f()); };
export const abrirFicha = (nome: string, aba: Aba = 'resumo') => publicar({ nome, aba });
export const trocarAba = (aba: Aba) => publicar({ ...estado, aba });
export const fecharFicha = () => publicar({ nome: '', aba: 'resumo' });
export const useFichaAberta = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => estado);
