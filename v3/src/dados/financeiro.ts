// A leitura do setor Finanças (GET /api/painel?area=financeiro, só donos): uma só para as oito telas. O mês do topo
// também é um só e vale para todas; vive na memória da página, como no sistema atual. O "destino" leva um filtro de uma
// tela para outra (o número do Hoje que abre o Movimento já filtrado, por exemplo).
import { useSyncExternalStore } from 'react';
import { irPara } from '../casca/rota';
import { mesInicial, mesesDoTopo, type Destino, type Fin } from '../regras/finHoje.ts';
import { useConsulta } from './api';

export const ROTA_DO_FINANCEIRO = '/api/painel?area=financeiro';
export const useFinanceiro = () => useConsulta<Fin>(ROTA_DO_FINANCEIRO, { validade: 60_000 });

let mes = '';
const ouvintes = new Set<() => void>(), assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const trocarMes = (m: string) => { if (m !== mes) { mes = m; ouvintes.forEach((f) => f()); } };
export function useMesDasFinancas(d: Fin | undefined): string {
  const guardado = useSyncExternalStore(assinar, () => mes);
  return d ? (mesesDoTopo(d).includes(guardado) ? guardado : mesInicial(d)) : guardado;
}

const pendentes = new Map<string, Destino>();
export function irFin(dest: Destino) { if (dest.mes) trocarMes(dest.mes); pendentes.set(dest.aba, dest); irPara(dest.aba); }
export function tomarDestino(aba: string): Destino | null { const d = pendentes.get(aba) || null; pendentes.delete(aba); return d; }
