// O motor de movimento do v3: um lugar só para as molas. Tela nenhuma escreve duração ou curva na mão.
// As referências (03/12/2026) pedem física de mola: o elemento chega com peso e assenta, como no iPhone.
import type { Transition, Variants } from 'motion/react';

export const mola = {
  // Janela, cartão e painel que chegam: firme, assenta sem quicar demais.
  assentar: { type: 'spring', stiffness: 360, damping: 30, mass: 0.9 } as Transition,
  // Indicador que desliza (aba ativa, marcador do menu): rápido e preciso.
  deslizar: { type: 'spring', stiffness: 520, damping: 38, mass: 0.7 } as Transition,
  // Toque: aperto de botão e cartão.
  toque: { type: 'spring', stiffness: 700, damping: 30, mass: 0.5 } as Transition,
  // Conteúdo grande trocando (tela inteira): mais calmo.
  calma: { type: 'spring', stiffness: 210, damping: 28, mass: 1 } as Transition,
} as const;

// Entrada em cascata: o pai solta os filhos um a um.
export const cascata = (atraso = 0.045, espera = 0.04): Variants => ({
  fora: {},
  dentro: { transition: { staggerChildren: atraso, delayChildren: espera } },
});

// O filho da cascata: sobe 14 px, sai do desfoque e assenta.
export const chega: Variants = {
  fora: { opacity: 0, y: 14, scale: 0.985, filter: 'blur(6px)' },
  dentro: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: mola.assentar },
};

// Troca de tela: a que sai recua um pouco; a que entra vem de baixo.
export const tela: Variants = {
  fora: { opacity: 0, y: 18, scale: 0.99 },
  dentro: { opacity: 1, y: 0, scale: 1, transition: mola.calma },
  saiu: { opacity: 0, y: -8, scale: 0.995, transition: { duration: 0.14, ease: [0.32, 0.72, 0, 1] } },
};
