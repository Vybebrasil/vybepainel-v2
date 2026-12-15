// ANDAR NA SALA: o meu lugar (em ladrilhos) e a caminhada, um ladrilho por vez. O caminho é decidido por
// regras/quarto.ts; aqui fica o relógio dos passos e o aviso de cada passo à presença (quem está na sala me vê andar).
import { useSyncExternalStore } from 'react';
import { PASSO_CORRENDO_MS, PASSO_MS, paraPorcentagem, type Ponto } from '../regras/quarto.ts';
import { moverNaSala } from './motor';

type Lugar = { zona: string; x: number; y: number };
let lugar: Lugar | null = null, fila: Ponto[] = [], relogio: ReturnType<typeof setTimeout> | null = null, correndo = false;
const ouvintes = new Set<() => void>(), publicar = () => ouvintes.forEach((f) => f());
const avisarPresenca = () => { if (lugar) moverNaSala(paraPorcentagem(lugar.x), paraPorcentagem(lugar.y)); };
function passo() { const p = fila.shift(); if (!p || !lugar) { relogio = null; return; } lugar = { ...lugar, x: p.x, y: p.y }; avisarPresenca(); publicar(); relogio = setTimeout(passo, correndo ? PASSO_CORRENDO_MS : PASSO_MS); }
export function parar() { fila = []; if (relogio) clearTimeout(relogio); relogio = null; }
// Chegar numa sala: aparece no ladrilho dado (a porta), parado.
export function chegar(zona: string, p: Ponto) { parar(); lugar = { zona, x: p.x, y: p.y }; avisarPresenca(); publicar(); }
// Seguir um caminho; um caminho novo substitui o anterior sem pular o passo em curso.
export function andar(passos: Ponto[], correr = false) { fila = [...passos]; correndo = correr; if (!relogio && fila.length) passo(); }
export const andando = () => fila.length > 0;
export const useMeuLugar = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => lugar);
