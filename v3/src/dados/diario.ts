// O Diário da operação (area=diario): a lista dos registros vem sem as peças; o registro inteiro (com todas as peças
// do dia) é pedido só para os que a tela mostra, e fica guardado enquanto a aba estiver aberta.
import { useEffect, useSyncExternalStore } from 'react';
import type { Registro } from '../regras/diario.ts';
import { pedir, useConsulta } from './api';

export const ROTA_DO_DIARIO = '/api/painel?area=diario', LIMITE_DO_DIARIO = 30;
export const useDiario = () => useConsulta<{ snapshots?: Registro[] }>(`${ROTA_DO_DIARIO}&limite=${LIMITE_DO_DIARIO}`, { validade: 60_000 });

type Inteiro = Registro | 'lendo' | 'erro';
let inteiros = new Map<string, Inteiro>();
const ouvintes = new Set<() => void>(), publicar = () => { inteiros = new Map(inteiros); ouvintes.forEach((f) => f()); };
function pegar(id: string) { if (inteiros.has(id) && inteiros.get(id) !== 'erro') return; inteiros.set(id, 'lendo'); publicar();
  pedir<{ snapshot?: Registro }>(`${ROTA_DO_DIARIO}&id=${encodeURIComponent(id)}`).then((r) => { inteiros.set(id, r.snapshot?.payload?.itens ? r.snapshot : 'erro'); publicar(); }).catch(() => { inteiros.set(id, 'erro'); publicar(); }); }
export const tentarDeNovo = (id: string) => { inteiros.delete(id); pegar(id); };
// Depois de registrar ou apagar, o que estava guardado deixa de valer.
export const esquecerRegistros = () => { inteiros = new Map(); ouvintes.forEach((f) => f()); };
export function useRegistrosInteiros(ids: string[]): Map<string, Inteiro> {
  const m = useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => inteiros), chave = ids.join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave é a lista de ids
  useEffect(() => { for (const id of ids) if (!inteiros.has(id)) pegar(id); }, [chave]);
  return m;
}
export const registrar = () => pedir<{ snapshot?: Registro }>(ROTA_DO_DIARIO, { method: 'POST', body: '{}' });
export const apagar = (id: string) => pedir(`${ROTA_DO_DIARIO}&id=${encodeURIComponent(id)}`, { method: 'DELETE' });
