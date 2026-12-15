// As leituras da coluna de consulta: a agenda (hoje + 7 dias, relida a cada 5 minutos) e as pendências do WhatsApp.
import { useEffect } from 'react';
import type { Evento, Pendencias } from '../regras/consulta.ts';
import { useConsulta } from './api';
import { useMinuto } from './relogio';

export function useAgenda(hoje: string) {
  const c = useConsulta<{ ok: boolean; agenda?: Evento[] }>(`/api/painel?area=captacoes&semana=${hoje}&dias=7`, { validade: 5 * 60_000 });
  const minuto = useMinuto();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (minuto && minuto % 5 === 0) c.recarregar(); }, [minuto]);
  return c;
}
export const usePendencias = () => useConsulta<Pendencias>('/api/painel?area=vybes&etapa=pendencias', { validade: 60_000 });
