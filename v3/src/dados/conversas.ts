// A leitura do WhatsApp da Vybe (GET /api/painel?area=vybes&etapa=whatsapp, só leitura) e a memória do que cada pessoa
// já leu neste aparelho (localStorage `vybe.whatsapp.v1.<pessoa>`, a mesma chave do sistema atual). Com a tela aberta e
// a aba à vista, relê a lista de 15 em 15 s; a conversa aberta é relida quando a lista mostra mensagem nova nela.
import { useEffect, useSyncExternalStore } from 'react';
import * as C from '../regras/conversas.ts';
import { buscar, useConsulta } from './api';

const LISTA = '/api/painel?area=vybes&etapa=whatsapp';

export function useCaixa(): { caixa: C.Caixa | null; erro: string; recarregar: () => void } {
  const lida = useConsulta<unknown>(LISTA, { validade: 10_000 });
  useEffect(() => {
    const reler = () => { if (!document.hidden) void buscar(LISTA); }, t = setInterval(reler, 15_000);
    document.addEventListener('visibilitychange', reler);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', reler); };
  }, []);
  const caixa = C.caixaValida(lida.dados) ? lida.dados : null;
  return { caixa, erro: lida.erro?.message || (lida.dados && !caixa ? 'Resposta inesperada da central do VYBES.' : ''), recarregar: lida.recarregar };
}

export function useConversa(id: string, ultimaSeq: number): { aberta: C.Aberta | null; erro: string; carregando: boolean } {
  const chave = id ? `${LISTA}&conversa=${encodeURIComponent(id)}` : null, lida = useConsulta<{ conversa?: C.Aberta }>(chave, { validade: 5_000 }), aberta = lida.dados?.conversa && lida.dados.conversa.id === id && Array.isArray(lida.dados.conversa.mensagens) ? lida.dados.conversa : null;
  const tenho = aberta?.mensagens.length ? aberta.mensagens[aberta.mensagens.length - 1].seq : 0;
  useEffect(() => { if (chave && aberta && ultimaSeq > tenho) void buscar(chave); }, [chave, ultimaSeq, tenho, aberta]);
  return { aberta, erro: lida.erro?.message || '', carregando: Boolean(chave) && !aberta && !lida.erro };
}

// A leitura de fundo, montada uma vez na casca: relê de 45 em 45 s mesmo com a aba escondida (o sistema atual relê de
// 40 em 40 com a janela fechada e de 60 em 60 com a aba escondida), para o selo do menu e para os avisos.
export function useCaixaDeFundo(): C.Caixa | null {
  const lida = useConsulta<unknown>(LISTA, { validade: 40_000 });
  useEffect(() => { const t = setInterval(() => { void buscar(LISTA); }, 45_000); return () => clearInterval(t); }, []);
  return C.caixaValida(lida.dados) ? lida.dados : null;
}
// O selo do menu: só lê o que a leitura de fundo trouxe.
export function useNaoLidas(): { total: number; mencoes: number } {
  const lida = useConsulta<unknown>(LISTA, { validade: 40_000 }), caixa = C.caixaValida(lida.dados) ? lida.dados : null, { memoria } = useMemoria(caixa);
  return caixa && memoria ? { total: C.totalNaoLidas(caixa, memoria), mencoes: C.mencoesNovas(caixa, memoria).length } : { total: 0, mencoes: 0 };
}

const guardadas = new Map<string, C.Memoria>(), ouvintes = new Set<() => void>();
const gravar = (chave: string, m: C.Memoria) => { guardadas.set(chave, m); try { localStorage.setItem(chave, JSON.stringify(m)); } catch { /* sem localStorage: vale até fechar a página */ } ouvintes.forEach((f) => f()); };
function ler(chave: string, seq: number): C.Memoria {
  const tem = guardadas.get(chave); if (tem) return tem;
  let bruta: unknown = null; try { bruta = JSON.parse(localStorage.getItem(chave) || 'null'); } catch { /* idem */ }
  const m = C.memoriaDe(bruta, seq); guardadas.set(chave, m); if (!bruta) try { localStorage.setItem(chave, JSON.stringify(m)); } catch { /* idem */ }
  return m;
}
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export function useMemoria(caixa: C.Caixa | null): { memoria: C.Memoria | null; mudar: (f: (m: C.Memoria) => C.Memoria) => void } {
  const chave = caixa ? C.chaveDaMemoria(caixa.eu) : '', seq = caixa?.seq || 0, memoria = useSyncExternalStore(assinar, () => (chave ? ler(chave, seq) : null));
  return { memoria, mudar: (f) => { if (!chave) return; const atual = ler(chave, seq), nova = f(atual); if (nova !== atual) gravar(chave, nova); } };
}
