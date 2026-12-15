// O tema do Vybe OS (vybe-tema.js): a escolha fica em localStorage["irecity.tema"] (fume | claro | escuro | auto) e a
// marca "já escolheu" em "irecity.tema.escolheu" (as mesmas chaves do sistema atual). "auto" segue o sistema e reage
// à troca dele. Aplica html[data-d3-tema] e color-scheme, com esmaecer quando o navegador sabe e a pessoa não pediu menos movimento.
import { useSyncExternalStore } from 'react';
import { temaAplicado, temaValido, type Tema } from '../regras/casca.ts';

const CHAVE = 'irecity.tema', ESCOLHEU = 'irecity.tema.escolheu';
const sistema = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
const ler = (): Tema => { try { return temaValido(localStorage.getItem(CHAVE)); } catch { return 'fume'; } };
let escolha: Tema = ler();
const ouvintes = new Set<() => void>();
function aplicar() {
  const t = temaAplicado(escolha, Boolean(sistema?.matches)), raiz = document.documentElement;
  raiz.setAttribute('data-d3-tema', t); raiz.style.colorScheme = t === 'escuro' ? 'dark' : 'light';
}
sistema?.addEventListener('change', () => { if (escolha === 'auto') aplicar(); });
aplicar();

export function trocarTema(t: Tema) {
  escolha = t;
  try { localStorage.setItem(CHAVE, t); } catch { /* sem armazenamento: vale só nesta abertura */ }
  const semMovimento = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const comTransicao = (document as Document & { startViewTransition?: (f: () => void) => unknown }).startViewTransition;
  // A troca com esmaecer pode ser abortada pelo navegador (aba escondida); o tema já foi aplicado, então o erro é ignorado.
  if (comTransicao && !semMovimento) { const t = comTransicao.call(document, aplicar) as { finished?: Promise<unknown>; ready?: Promise<unknown> } | undefined; t?.finished?.catch(() => {}); t?.ready?.catch(() => {}); } else aplicar();
  ouvintes.forEach((f) => f());
}
export const useTema = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => escolha);
export const jaEscolheuTema = () => { try { return localStorage.getItem(ESCOLHEU) === '1'; } catch { return true; } };
export const marcarTemaEscolhido = () => { try { localStorage.setItem(ESCOLHEU, '1'); } catch { /* fica para a próxima */ } };
