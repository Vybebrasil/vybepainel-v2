// Que sala a tela "Minha sala" mostra: vazio é a da própria pessoa. Entrar na sala de alguém leva a tela junto; nos
// espaços comuns (reunião, convivência…) só a voz muda, porque eles não têm quarto desenhado.
import { useSyncExternalStore } from 'react';
import { ehSalaDePessoa } from '../regras/minhaSala.ts';
import { irParaSala, useVoz } from '../voz/motor';
import { irPara } from './rota';

let aberta = '';
const ouvintes = new Set<() => void>();
export function mostrarSala(zona: string) { if (aberta === zona) return; aberta = zona; ouvintes.forEach((f) => f()); }
export const useSalaAberta = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => aberta);
export const verSala = (zona: string) => { mostrarSala(zona); irPara('minha-sala'); };
// Entra na voz da sala (se ainda não está nela) e, sendo a sala de alguém, abre a sala na tela.
export function useEntrarNaSala() { const v = useVoz(); return (zona: string) => { if (v.presenca.conectado ? v.zona !== zona : zona !== v.minhaSala) irParaSala(zona); if (ehSalaDePessoa(zona)) verSala(zona === v.minhaSala ? '' : zona); }; }
