// Uma porta só para a API do Vybe OS (/api/*, a mesma do sistema atual). Erro vira ErroApi com o status: a tela
// distingue "sem sessão", "falhou" e "vazio" (regra do projeto: erro não vira lista vazia nem sucesso aparente).
import { useEffect, useSyncExternalStore } from 'react';

export class ErroApi extends Error {
  constructor(public status: number, mensagem: string) { super(mensagem); }
}

export async function pedir<T>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(caminho, { credentials: 'same-origin', ...opcoes,
      headers: { ...(opcoes.body ? { 'Content-Type': 'application/json' } : {}), ...opcoes.headers } });
  } catch { throw new ErroApi(0, 'Sem conexão com o Vybe OS.'); }
  const corpo = await r.json().catch(() => null);
  if (!r.ok) throw new ErroApi(r.status, corpo?.error || `O servidor respondeu ${r.status}.`);
  return corpo as T;
}

// Consulta com memória: a tela abre com o que já tem e atualiza por trás (nada de tela em branco ao voltar).
type Estado<T> = { dados?: T; erro?: ErroApi; carregando: boolean; em?: number };
const memoria = new Map<string, Estado<unknown>>();
const ouvintes = new Map<string, Set<() => void>>();
const emCurso = new Map<string, Promise<void>>();
const VAZIO: Estado<never> = { carregando: true };

function avisar(chave: string) { ouvintes.get(chave)?.forEach((f) => f()); }

export function buscar(chave: string): Promise<void> {
  const ja = emCurso.get(chave); if (ja) return ja;
  const antes = memoria.get(chave);
  memoria.set(chave, { ...antes, carregando: true }); avisar(chave);
  const p = pedir<unknown>(chave)
    .then((dados) => { memoria.set(chave, { dados, carregando: false, em: Date.now() }); })
    .catch((e) => { memoria.set(chave, { dados: antes?.dados, erro: e instanceof ErroApi ? e : new ErroApi(0, String(e?.message || e)), carregando: false, em: antes?.em }); })
    .finally(() => { emCurso.delete(chave); avisar(chave); });
  emCurso.set(chave, p); return p;
}

export function esquecerTudo() { memoria.clear(); ouvintes.forEach((s) => s.forEach((f) => f())); }

export function useConsulta<T>(chave: string | null, { validade = 30_000 } = {}): Estado<T> & { recarregar: () => void } {
  const estado = useSyncExternalStore(
    (f) => { if (!chave) return () => {}; let s = ouvintes.get(chave); if (!s) ouvintes.set(chave, s = new Set()); s.add(f); return () => { s!.delete(f); }; },
    () => (chave ? (memoria.get(chave) as Estado<T> | undefined) ?? (VAZIO as Estado<T>) : (VAZIO as Estado<T>)),
  );
  useEffect(() => {
    if (!chave) return;
    const e = memoria.get(chave);
    if (!e || (!e.carregando && (!e.em || Date.now() - e.em > validade))) void buscar(chave);
  }, [chave, validade]);
  return { ...estado, recarregar: () => { if (chave) void buscar(chave); } };
}
