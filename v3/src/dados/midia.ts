// O Meta de cada cliente da carteira de mídia: uma pergunta por cliente e por período (7 ou 30 dias), quatro de cada
// vez, guardadas enquanto a página estiver aberta. Os 7 dias sempre são lidos (os alertas e a rotina vêm deles).
import { useEffect, useSyncExternalStore } from 'react';
import type { Cliente, Mapa, Meta } from '../regras/midia.ts';
import { mensagemDe } from './acoes';
import { pedir } from './api';

export const ROTA_DA_MIDIA = '/api/painel?area=midia';
let mapas: Record<number, Mapa> = { 7: {}, 30: {} }, geracao = 0, ativos = 0;
const ouvintes = new Set<() => void>(), fila: [number, string][] = [];
function guardar(dias: number, id: string, lido: Mapa[string]) { mapas = { ...mapas, [dias]: { ...mapas[dias], [id]: lido } }; ouvintes.forEach((f) => f()); }
function andar() { while (ativos < 4 && fila.length) { const [dias, id] = fila.shift()!, g = geracao; ativos += 1;
  pedir<{ meta?: Meta; registros?: NonNullable<Mapa[string]>['registros'] }>(`${ROTA_DA_MIDIA}&acao=cliente&cliente_id=${encodeURIComponent(id)}&dias=${dias}`).then((r) => { if (g === geracao) guardar(dias, id, r.meta ? { estado: 'pronto', dados: r.meta, registros: r.registros } : { estado: 'falhou', motivo: 'O painel respondeu sem o Meta deste cliente.' }); }, (x) => { if (g === geracao) guardar(dias, id, { estado: 'falhou', motivo: mensagemDe(x) || 'O painel não respondeu.' }); }).finally(() => { ativos -= 1; andar(); }); } }
function pedirOsQueFaltam(dias: number, ids: string[], hubAtivo: boolean) { for (const id of ids) { if (mapas[dias][id]) continue; if (!hubAtivo) { guardar(dias, id, { estado: 'pronto', dados: { estado: 'desligado', motivo: 'A ponte com o VybeHub está desligada neste ambiente.' } }); continue; } guardar(dias, id, { estado: 'buscando' }); fila.push([dias, id]); } andar(); }
// O que a tela já leu, no formato da rota: o relatório da Mídia usa em vez de pedir de novo.
export function fichaGuardada(id: string, dias: number): { meta: Meta; registros?: NonNullable<Mapa[string]>['registros'] } | null { const l = mapas[dias]?.[id]; return l?.estado === 'pronto' && l.dados && l.dados.estado !== 'desligado' ? { meta: l.dados, registros: l.registros } : null; }
export function tentarDeNovo(dias: number, id: string) { const m = { ...mapas[dias] }; delete m[id]; mapas = { ...mapas, [dias]: m }; pedirOsQueFaltam(dias, [id], true); }
export function esquecerOsMetas() { geracao += 1; fila.length = 0; mapas = { 7: {}, 30: {} }; ouvintes.forEach((f) => f()); }

export function useMetas(clientes: Cliente[] | undefined, dias: number, hubAtivo: boolean): { mapa: Mapa; mapa7: Mapa } {
  const m = useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => mapas), ids = (clientes || []).map((c) => c.id).join(',');
  useEffect(() => { if (!ids) return; const l = ids.split(','); pedirOsQueFaltam(7, l, hubAtivo); if (dias === 30) pedirOsQueFaltam(30, l, hubAtivo); }, [ids, dias, hubAtivo, m]);
  return { mapa: m[dias] || {}, mapa7: m[7] };
}
