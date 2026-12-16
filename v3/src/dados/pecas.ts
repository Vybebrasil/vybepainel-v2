// As peças do Vybe OS (Produção e solicitações), lidas de /api/conteudos como o sistema atual lê:
// uma leitura inteira e, depois, só o que mudou (desde + assinatura) a cada 15 s (60 s com a aba em segundo plano).
// Inventário: v3/inventario/hoje-minhas-tarefas.md §3.1 e §3.2. Erro de leitura não apaga a última base: a tela
// continua com o que tinha e mostra que a atualização falhou.
import { useEffect, useSyncExternalStore } from 'react';
import { ErroApi, pedir } from './api';
import type { Peca } from '../regras/fila.ts';

type Cru = {
  id: string; nome?: string; cliente?: string; clientes?: string[]; formato?: string; grupo?: string; grupo_id?: string; status?: string; status_chave?: string;
  prazo_iso?: string | null; veiculacao_iso?: string | null; conclusao_iso?: string | null; responsavel_ids?: (string | number)[];
  tem_briefing?: boolean | null; status_updated_at?: string; criado_em?: string; updated_at?: string; material_bruto?: string | null; captacao_chave?: string | null;
  prioridade_chave?: string | null; tarefas?: number; tarefas_feitas?: number; cadastrado_por?: string; formato_chaves?: string[];
};
export type Catalogo = { chave: string; rotulo: string; cor?: string; ativa?: boolean; indice?: number; final?: boolean };
export type OpcaoDoQuadro = Catalogo & { coluna_id?: string };
type Resposta = {
  ok: boolean; incremental?: boolean; mudou?: boolean; gerado_em?: string; assinatura?: string; board_id?: string | number;
  itens?: Cru[]; ids?: string[]; status?: Catalogo[]; captacao?: Catalogo[]; opcoes?: OpcaoDoQuadro[]; pessoas?: { id: string | number; nome: string }[];
};
type Quadro = { board: string; crus: Map<string, Cru>; status: Catalogo[]; captacao: Catalogo[]; opcoes: OpcaoDoQuadro[]; pessoas: { id: string; nome: string }[]; gerado_em: string; assinatura: string };
export type Pessoa = { id: string; nome: string };
export type EstadoPecas = { pecas: Peca[]; pessoas: Pessoa[]; status: Catalogo[]; statusDe: Record<Peca['origem'], Catalogo[]>; quadroDe: Record<Peca['origem'], string>; captacaoDe: Catalogo[]; opcoesDe: Record<Peca['origem'], OpcaoDoQuadro[]>; pronto: boolean; erro?: ErroApi; lidoEm?: number };

const QUADROS = ['producao', 'demandas'] as const;
const url = (q: (typeof QUADROS)[number], extra = '') => `/api/conteudos${q === 'demandas' ? '?board=demandas' : ''}${extra ? (q === 'demandas' ? '&' : '?') + extra : ''}`;
const quadros = new Map<string, Quadro>();
const SEM_STATUS = { conteudo: [], solicitacao: [] };
const SEM_QUADRO = { conteudo: '', solicitacao: '' };
let estado: EstadoPecas = { pecas: [], pessoas: [], status: [], statusDe: SEM_STATUS, quadroDe: SEM_QUADRO, captacaoDe: [], opcoesDe: SEM_STATUS, pronto: false };
const ouvintes = new Set<() => void>();
const dia = (v?: string | null) => (v ? String(v).slice(0, 10) : '');

function normalizar(c: Cru, q: Quadro, origem: Peca['origem']): Peca {
  const cat = q.status.find((s) => s.chave === c.status_chave);
  const ids = (c.responsavel_ids || []).map(String);
  // Solicitação: a data do cliente é a conclusão (normalizeRequestForOperational, vybe-demandas.js:584).
  const veiculacao = origem === 'solicitacao' ? dia(c.conclusao_iso) || dia(c.veiculacao_iso) || dia(c.prazo_iso) : dia(c.veiculacao_iso);
  return {
    id: String(c.id), nome: c.nome || '', cliente: c.clientes?.[0] || c.cliente || '', clientes: c.clientes?.length ? c.clientes : c.cliente ? [c.cliente] : [],
    formato: c.formato || '', grupo: c.grupo || '', grupo_id: c.grupo_id || '', status: c.status || cat?.rotulo || '', status_chave: c.status_chave || '', status_color: cat?.cor || '',
    prazo_iso: dia(c.prazo_iso), veiculacao_iso: veiculacao, responsavel_ids: ids,
    responsaveis: ids.map((r) => q.pessoas.find((p) => p.id === r)?.nome || '').filter(Boolean),
    tem_briefing: c.tem_briefing ?? null, origem, status_updated_at: c.status_updated_at, criado_em: c.criado_em,
    material_bruto: c.material_bruto === undefined ? null : c.material_bruto || '', captacao_chave: c.captacao_chave || '', captacao: q.captacao.find((o) => o.chave === c.captacao_chave)?.rotulo || '',
    conclusao_iso: origem === 'solicitacao' ? dia(c.conclusao_iso) || dia(c.veiculacao_iso) : undefined, prioridade_chave: c.prioridade_chave || '',
    prioridade: c.prioridade_chave ? q.opcoes.find((o) => o.chave === c.prioridade_chave && o.coluna_id !== 'dropdown_mkv8d52z')?.rotulo || '' : '',
    tarefas: c.tarefas || 0, tarefas_feitas: c.tarefas_feitas || 0, cadastrado_por: c.cadastrado_por || '', status_indice: cat?.indice,
  };
}

function publicar(parcial: Partial<EstadoPecas> = {}) {
  const pecas: Peca[] = [], pessoas = new Map<string, Pessoa>(), status = new Map<string, Catalogo>();
  for (const nome of QUADROS) {
    const q = quadros.get(nome); if (!q) continue;
    const origem = nome === 'demandas' ? 'solicitacao' : 'conteudo';
    for (const c of q.crus.values()) pecas.push(normalizar(c, q, origem));
    q.pessoas.forEach((p) => pessoas.set(p.id, p)); q.status.forEach((s) => status.set(s.chave, s));
  }
  const statusDe = { conteudo: quadros.get('producao')?.status || [], solicitacao: quadros.get('demandas')?.status || [] };
  const quadroDe = { conteudo: quadros.get('producao')?.board || '', solicitacao: quadros.get('demandas')?.board || '' };
  estado = { ...estado, pecas, pessoas: [...pessoas.values()], status: [...status.values()], statusDe, quadroDe, captacaoDe: quadros.get('producao')?.captacao || [], opcoesDe: { conteudo: quadros.get('producao')?.opcoes || [], solicitacao: quadros.get('demandas')?.opcoes || [] }, ...parcial };
  ouvintes.forEach((f) => f());
}

async function lerInteiro(nome: (typeof QUADROS)[number]) {
  const r = await pedir<Resposta>(url(nome), { cache: 'no-store' });
  quadros.set(nome, {
    board: String(r.board_id ?? ''), crus: new Map((r.itens || []).map((c) => [String(c.id), c])), status: r.status || [], captacao: r.captacao || [], opcoes: r.opcoes || [],
    pessoas: (r.pessoas || []).map((p) => ({ id: String(p.id), nome: p.nome })), gerado_em: r.gerado_em || '', assinatura: r.assinatura || '',
  });
}

// Só o que mudou. Devolve true quando a base mudou (a tela só repinta nesse caso).
async function lerMudancas(nome: (typeof QUADROS)[number]): Promise<boolean> {
  const q = quadros.get(nome);
  if (!q || !q.gerado_em) { await lerInteiro(nome); return true; }
  const r = await pedir<Resposta>(url(nome, `desde=${encodeURIComponent(q.gerado_em)}&assinatura=${encodeURIComponent(q.assinatura)}`), { cache: 'no-store' });
  if (!r.incremental) { // o servidor respondeu inteiro
    quadros.set(nome, { board: String(r.board_id ?? q.board), crus: new Map((r.itens || []).map((c) => [String(c.id), c])), status: r.status || q.status, captacao: r.captacao || q.captacao, opcoes: r.opcoes || q.opcoes,
      pessoas: r.pessoas ? r.pessoas.map((p) => ({ id: String(p.id), nome: p.nome })) : q.pessoas, gerado_em: r.gerado_em || '', assinatura: r.assinatura || '' });
    return true;
  }
  const itens = r.itens || [];
  if (r.gerado_em) q.gerado_em = r.gerado_em;
  if (!itens.length && !r.ids && (r.assinatura || q.assinatura) === q.assinatura) return false;
  for (const c of itens) q.crus.set(String(c.id), c);
  if (r.ids) {
    const vale = new Set(r.ids.map(String));
    for (const id of [...q.crus.keys()]) if (!vale.has(id)) q.crus.delete(id);
    // Entrou um id que não está na base: relê tudo (como buscarMudancas, vybe-dominio.js:97).
    if ([...vale].some((id) => !q.crus.has(id))) { await lerInteiro(nome); return true; }
  }
  if (r.status) q.status = r.status;
  if (r.captacao) q.captacao = r.captacao;
  if (r.opcoes) q.opcoes = r.opcoes;
  if (r.pessoas) q.pessoas = r.pessoas.map((p) => ({ id: String(p.id), nome: p.nome }));
  if (r.assinatura) q.assinatura = r.assinatura;
  return true;
}

let lendo: Promise<void> | null = null;
export function atualizarPecas(): Promise<void> {
  if (lendo) return lendo;
  lendo = (async () => {
    try {
      const mudou = await Promise.all(QUADROS.map((n) => (estado.pronto ? lerMudancas(n) : lerInteiro(n).then(() => true))));
      if (!estado.pronto || estado.erro || mudou.some(Boolean)) publicar({ pronto: true, erro: undefined, lidoEm: Date.now() });
      else estado = { ...estado, lidoEm: Date.now() };
    } catch (e) {
      publicar({ erro: e instanceof ErroApi ? e : new ErroApi(0, String((e as Error)?.message || e)) });
    } finally { lendo = null; }
  })();
  return lendo;
}
export function esquecerPecas() { quadros.clear(); estado = { pecas: [], pessoas: [], status: [], statusDe: SEM_STATUS, quadroDe: SEM_QUADRO, captacaoDe: [], opcoesDe: SEM_STATUS, pronto: false }; ouvintes.forEach((f) => f()); }

// ESCRITA. Toda gravação da peça é POST /api/conteudo (inventário hoje-minhas-tarefas.md §4): erro vira ErroApi com a
// mensagem do servidor; nada muda na tela antes da resposta.
export type RespostaStatus = { ok: boolean; de?: string; para?: string; automacoes?: unknown[]; automacao_pendente?: boolean;
  depois?: { status?: string; grupo?: string; grupo_id?: string; responsavel_ids?: (string | number)[] } | null };
export const gravarNaPeca = <T = { ok: boolean }>(corpo: Record<string, unknown>) => pedir<T>('/api/conteudo', { method: 'POST', body: JSON.stringify(corpo) });

// Depois de gravar, a base local muda na hora (a leitura incremental confirma em até 15 s).
export function ajustarPeca(id: string, mudanca: { status?: string; status_chave?: string; grupo?: string; responsavel_ids?: string[]; prazo_iso?: string; veiculacao_iso?: string; conclusao_iso?: string; captacao_chave?: string; grupo_id?: string; formato?: string; prioridade_chave?: string; material_bruto?: string }) {
  for (const q of quadros.values()) {
    const c = q.crus.get(String(id)); if (!c) continue;
    q.crus.set(String(id), { ...c, ...mudanca, status_updated_at: mudanca.status ? new Date().toISOString() : c.status_updated_at });
  }
  publicar();
}

// Arquivar tira a peça da base local na hora (a leitura incremental confirma depois).
export function tirarDaLista(id: string) { for (const q of quadros.values()) q.crus.delete(String(id)); publicar(); }

// Um relógio só para a leitura das peças, ligado enquanto alguma tela usa: 15 s com a aba à vista, 60 s escondida.
let usuarios = 0, relogio: ReturnType<typeof setTimeout> | null = null;
function agendar() {
  if (relogio) clearTimeout(relogio);
  if (!usuarios) { relogio = null; return; }
  relogio = setTimeout(() => { void atualizarPecas().finally(agendar); }, document.hidden ? 60_000 : 15_000);
}
const aoVoltar = () => { if (!document.hidden && usuarios) void atualizarPecas().finally(agendar); };

export function usePecas(): EstadoPecas & { recarregar: () => void } {
  const e = useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => estado);
  useEffect(() => {
    if (++usuarios === 1) { document.addEventListener('visibilitychange', aoVoltar); void atualizarPecas().finally(agendar); }
    return () => { if (--usuarios === 0) { document.removeEventListener('visibilitychange', aoVoltar); agendar(); } };
  }, []);
  return { ...e, recarregar: () => { void atualizarPecas(); } };
}
