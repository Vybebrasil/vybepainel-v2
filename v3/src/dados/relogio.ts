// O dia de hoje (AAAA-MM-DD, relógio local, nunca UTC). Vira à meia-noite sem recarregar: um relógio lento, de um
// minuto, compartilhado por todas as telas.
import { useSyncExternalStore } from 'react';

const iso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let atual = iso(), relogio: ReturnType<typeof setInterval> | null = null;
const ouvintes = new Set<() => void>();
function ouvir(f: () => void) {
  ouvintes.add(f);
  if (!relogio) relogio = setInterval(() => { const n = iso(); if (n !== atual) { atual = n; ouvintes.forEach((o) => o()); } }, 60_000);
  return () => { ouvintes.delete(f); if (!ouvintes.size && relogio) { clearInterval(relogio); relogio = null; } };
}
// Um tique por minuto, para o que relê de tempo em tempo (aprovações a cada 60 s) sem criar outro relógio.
let minuto = 0, relogioMinuto: ReturnType<typeof setInterval> | null = null;
const ouvintesMinuto = new Set<() => void>();
function ouvirMinuto(f: () => void) {
  ouvintesMinuto.add(f);
  if (!relogioMinuto) relogioMinuto = setInterval(() => { minuto++; ouvintesMinuto.forEach((o) => o()); }, 60_000);
  return () => { ouvintesMinuto.delete(f); if (!ouvintesMinuto.size && relogioMinuto) { clearInterval(relogioMinuto); relogioMinuto = null; } };
}
export const useMinuto = () => useSyncExternalStore(ouvirMinuto, () => minuto);
export const useHoje = () => useSyncExternalStore(ouvir, () => atual);
// Um tique por segundo, só enquanto alguém mostra um relógio correndo (o foco da Minha sala). `ligado` falso não cria relógio.
let segundo = 0, relogioSegundo: ReturnType<typeof setInterval> | null = null;
const ouvintesSegundo = new Set<() => void>();
function ouvirSegundo(f: () => void) {
  ouvintesSegundo.add(f);
  if (!relogioSegundo) relogioSegundo = setInterval(() => { segundo++; ouvintesSegundo.forEach((o) => o()); }, 1000);
  return () => { ouvintesSegundo.delete(f); if (!ouvintesSegundo.size && relogioSegundo) { clearInterval(relogioSegundo); relogioSegundo = null; } };
}
const semOuvir = () => () => undefined;
export const useSegundo = (ligado = true) => useSyncExternalStore(ligado ? ouvirSegundo : semOuvir, () => (ligado ? segundo : 0));
