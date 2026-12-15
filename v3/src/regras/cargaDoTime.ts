// "O TIME AGUENTA?" (inventário v3/inventario/comercial.md §3.8): a carga atual de cada cargo (demandas abertas, uma
// por responsável, somadas pelo cargo da pessoa) mais o que uma venda acrescenta, contra a capacidade mensal que os
// donos configuram. A conta mora em shared/comercial-calculos.js, o mesmo arquivo puro do sistema atual e do servidor:
// nada é reescrito aqui. Até 80% cabe, até 100% aperta, acima estoura.
// No navegador o arquivo se registra em globalThis; no Node (testes) ele é CommonJS e chega pelo `default`.
// @ts-ignore: módulo puro do sistema atual, sem tipos
import * as modulo from '../../../shared/comercial-calculos.js';
import { finalizada, type Peca } from './fila.ts';

type Oficial = { cargo: string; nome: string; carga_atual: number; acrescimo: number; total: number; capacidade: number; uso: number | null; estado: 'cabe' | 'aperta' | 'estoura'; rotulo: string };
type Calculos = { capacidadeTime: (p: object) => { cargos: Oficial[]; estado: Oficial['estado']; rotulo: string; sem_cargo: number; configurado: boolean }; cargaDosItens: (itens: object[]) => Record<string, number> };
const X: Calculos = (modulo as { default?: Calculos }).default?.capacidadeTime ? (modulo as { default: Calculos }).default : (globalThis as unknown as { VybeComercialCalculos: Calculos }).VybeComercialCalculos;

export type Capacidade = { capacidades?: Record<string, number>; pessoas?: { id?: string | number; monday_user_id?: string | number; cargo?: string }[] } | null | undefined;
export type Cargo = { cargo: string; nome: string; atual: number; acrescimo: number; total: number; capacidade: number; barra: number; rotulo: string; tom: string; texto: string };
export type Veredito = { configurado: boolean; rotulo: string; tom: string; cargos: Cargo[]; semCarga: boolean; semCargo: number };
const TOM = { cabe: 'pronto', aperta: 'alerta', estoura: 'perigo' } as const;
export const configurada = (cap: Capacidade) => Object.values(cap?.capacidades || {}).some((n) => Number(n) > 0);
export const cargaDosItens = (itens: { carga?: Record<string, number>; quantidade?: number }[]) => X.cargaDosItens(itens);
// `pecas` nulo = as demandas ainda não carregaram: a conta considera só o que entra agora (e a tela avisa).
export function timeAguenta(cap: Capacidade, pecas: Pick<Peca, 'status' | 'responsavel_ids'>[] | null, acrescimo: Record<string, number> = {}): Veredito {
  const demandas = (pecas || []).filter((d) => !finalizada(d as Peca)).map((d) => ({ responsavel_ids: d.responsavel_ids })), r = X.capacidadeTime({ capacidades: cap?.capacidades || {}, pessoas: cap?.pessoas || [], demandas, acrescimo });
  return { configurado: r.configurado, rotulo: r.rotulo, tom: TOM[r.estado], semCarga: !pecas, semCargo: r.sem_cargo,
    cargos: r.cargos.filter((c) => c.acrescimo > 0 || c.capacidade > 0).map((c) => ({ cargo: c.cargo, nome: c.nome, atual: c.carga_atual, acrescimo: c.acrescimo, total: c.total, capacidade: c.capacidade, barra: Math.min(100, c.uso ?? 100), rotulo: c.rotulo, tom: TOM[c.estado], texto: `${c.carga_atual}${c.acrescimo ? ` + ${c.acrescimo}` : ''} / ${c.capacidade || 'sem capacidade'}` })) };
}
// O cargo mais apertado entre os que têm capacidade (para o bloco "Carga · cargo").
export const maisApertado = (v: Veredito) => v.cargos.filter((c) => c.capacidade > 0).sort((a, b) => b.total / b.capacidade - a.total / a.capacidade)[0] || null;
export const passa = (c: Cargo) => (c.capacidade > 0 && c.total > c.capacidade ? `passa ${c.total - c.capacidade}` : 'cabe');
export const AVISO_SEM_CARGA = 'A carga atual vem das demandas abertas do painel, que ainda não carregaram: conta só o que entra agora.';
export const AVISO_SEM_CAPACIDADE = 'Os donos ainda não configuraram a capacidade mensal por cargo (em Produtos e pacotes).';
