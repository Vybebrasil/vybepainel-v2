// O cadastro de clientes (GET /api/painel?area=clientes), para a logo de cada um, e os roteiros das peças.
import { useMemo } from 'react';
import { useConsulta } from './api';

import { fontesDaLogo, type Cliente } from '../regras/logo.ts';
export { fontesDaLogo, type Cliente };

export const useClientes = () => useConsulta<{ clientes?: Cliente[] }>('/api/painel?area=clientes', { validade: 10 * 60_000 }).dados?.clientes || [];

// O roteiro de cada peça (roteiroDaPeca, vybe-mundo.js:617): lido uma vez; a primeira ligação de cada peça vale.
export function useRoteiros() {
  const r = useConsulta<{ roteiros?: { link?: string; titulo?: string; conteudos?: { id: string | number }[] }[] }>('/api/painel?area=roteiros', { validade: 30 * 60_000 }).dados;
  return useMemo(() => { const m = new Map<string, { link: string; titulo: string }>(); for (const x of r?.roteiros || []) for (const c of x.conteudos || []) if (x.link && !m.has(`vybe:${c.id}`)) m.set(`vybe:${c.id}`, { link: x.link, titulo: x.titulo || 'Roteiro' }); return m; }, [r]);
}
