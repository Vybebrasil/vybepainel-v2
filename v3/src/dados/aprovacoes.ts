// As aprovações (GET /api/painel?area=aprovacoes), relidas a cada minuto como no sistema atual, e as prévias das artes
// (GET /api/painel?area=arquivos&itens=…).
import { useEffect } from 'react';
import type { PecaParaDecidir } from '../regras/portoes.ts';
import { useConsulta } from './api';
import { useMinuto } from './relogio';

export type Aprovacoes = { ok: boolean; pecas?: PecaParaDecidir[] };
export function useAprovacoes() {
  const c = useConsulta<Aprovacoes>('/api/painel?area=aprovacoes', { validade: 55_000 });
  const minuto = useMinuto();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (minuto) c.recarregar(); }, [minuto]);
  return c;
}

export type Arquivo = { total?: number; nome?: string; extensao?: string; thumb?: string | null; abrir?: string | null };
export function usePrevias(refs: string[]) {
  const chave = refs.length ? `/api/painel?area=arquivos&itens=${refs.map(encodeURIComponent).join(',')}` : null;
  return useConsulta<{ itens?: Record<string, Arquivo> }>(chave, { validade: 5 * 60_000 });
}
