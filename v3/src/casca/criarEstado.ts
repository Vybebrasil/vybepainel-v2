// A janela "Criar" pode ser pedida de qualquer tela (o "+" do trilho). O cadastro completo (Cadastro.tsx) também:
// cada tela manda o que já sabe (onde entra, o cliente, o dia, o grupo) e a janela abre na etapa do que falta.
import { useSyncExternalStore } from 'react';
import type { Inicial } from '../regras/cadastro.ts';

let aberta = false, cadastro: Inicial | null = null;
const ouvintes = new Set<() => void>();
const publicar = () => ouvintes.forEach((f) => f());
const ouvir = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export function abrirCriar(v = true) { aberta = v; publicar(); }
export const useCriarAberto = () => useSyncExternalStore(ouvir, () => aberta);
// ACIDENTE CORRIGIDO (3): abrir o cadastro com outro aberto descartava o primeiro sem perguntar; agora o pedido é ignorado.
export function abrirCadastro(inicial: Inicial = {}) { if (cadastro) return; aberta = false; cadastro = inicial; publicar(); }
export function fecharCadastro() { cadastro = null; publicar(); }
export const useCadastroAberto = () => useSyncExternalStore(ouvir, () => cadastro);
// O calendário sazonal abre de qualquer lugar. A data escolhida vai para o cadastro: se ele já está aberto, entra nele
// (quem ouve é a própria janela do cadastro); senão, abre um cadastro novo com ela.
let sazonal = false, ouvinteDoSazonal: ((dados: Inicial) => void) | null = null;
export function abrirSazonal(v = true) { sazonal = v; publicar(); }
export const useSazonalAberto = () => useSyncExternalStore(ouvir, () => sazonal);
export function ouvirSazonal(f: ((dados: Inicial) => void) | null) { ouvinteDoSazonal = f; }
export function escolherDoSazonal(dados: Inicial) { if (cadastro && ouvinteDoSazonal) ouvinteDoSazonal(dados); else abrirCadastro(dados); }
