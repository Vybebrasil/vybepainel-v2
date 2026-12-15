// As gravações da tela Demandas que não existem nas outras telas: o lote (uma requisição por solicitação, com
// progresso e resultado parcial) e o arquivar com Desfazer. Inventário v3/inventario/demandas.md §4.
import { avisar } from '../casca/avisos';
import type { Peca } from '../regras/fila.ts';
import { PECA, corpoDoLote, fimDoLote } from '../regras/demandas.ts';
import { chaveDeStatus } from '../regras/portoes.ts';
import { mensagemDe } from './acoes';
import { ajustarPeca, atualizarPecas, gravarNaPeca, tirarDaLista } from './pecas';

// Uma execução por vez (aplicarEmLote.emAndamento, vybe-agenda.js:2621).
let emAndamento = false;
export const loteEmAndamento = () => emAndamento;
export async function aplicarEmLote(itens: Peca[], acao: string, fazer: (d: Peca) => Promise<void>, aoAndar?: (feitas: number, total: number) => void): Promise<{ ok: number; falhas: string[] }> {
  if (emAndamento) { avisar('Aguarde o lote em andamento terminar.', { tipo: 'info' }); return { ok: 0, falhas: [] }; }
  emAndamento = true;
  const falhas: string[] = []; let ok = 0;
  try {
    for (const [i, d] of itens.entries()) {
      try { await fazer(d); ok++; } catch (e) { falhas.push(`${d.nome}: ${mensagemDe(e)}`); }
      aoAndar?.(i + 1, itens.length);
    }
  } finally { emAndamento = false; }
  avisar(fimDoLote(acao, ok, falhas, itens.every((d) => d.origem === 'conteudo') ? PECA : undefined), { tipo: falhas.length ? 'erro' : 'ok', ms: falhas.length ? 10000 : 5000 });
  void atualizarPecas();
  return { ok, falhas };
}

type RespostaStatus = { depois?: { status?: string; grupo?: string; grupo_id?: string; responsavel_ids?: (string | number)[] } | null };
export const loteDeStatus = (itens: Peca[], rotulo: string, chave: string, aoAndar?: (a: number, b: number) => void) => aplicarEmLote(itens, 'Status', async (d) => {
  const r = await gravarNaPeca<RespostaStatus>(corpoDoLote.status(d.id, rotulo)), dep = r.depois || null;
  const novo = dep?.status || rotulo;
  ajustarPeca(d.id, { status: novo, status_chave: novo === rotulo ? chave : chaveDeStatus(novo), ...(dep?.grupo ? { grupo: dep.grupo, ...(dep.grupo_id ? { grupo_id: dep.grupo_id } : {}) } : {}), ...(dep?.responsavel_ids ? { responsavel_ids: dep.responsavel_ids.map(String) } : {}) });
}, aoAndar);
export const loteDeData = (itens: Peca[], campo: 'prazo' | 'veiculacao', data: string, aoAndar?: (a: number, b: number) => void) => aplicarEmLote(itens, campo === 'prazo' ? 'Prazo' : itens.every((d) => d.origem === 'conteudo') ? 'Veiculação' : 'Conclusão', async (d) => {
  await gravarNaPeca(corpoDoLote.data(d.id, campo, data));
  ajustarPeca(d.id, campo === 'prazo' ? { prazo_iso: data } : d.origem === 'solicitacao' ? { conclusao_iso: data, veiculacao_iso: data } : { veiculacao_iso: data });
}, aoAndar);
export const loteDeResponsaveis = (itens: Peca[], nova: (d: Peca) => string[], aoAndar?: (a: number, b: number) => void) => aplicarEmLote(itens, 'Responsável', async (d) => {
  const ids = nova(d); if (ids.length === d.responsavel_ids.length && ids.every((x) => d.responsavel_ids.includes(x))) return;
  await gravarNaPeca(corpoDoLote.responsaveis(d.id, ids)); ajustarPeca(d.id, { responsavel_ids: ids });
}, aoAndar);
export const loteDeGrupo = (itens: Peca[], grupoId: string, nome: string, aoAndar?: (a: number, b: number) => void) => aplicarEmLote(itens, 'Grupo', async (d) => { await gravarNaPeca(corpoDoLote.grupo(d.id, grupoId)); ajustarPeca(d.id, { grupo: nome, grupo_id: grupoId }); }, aoAndar);
export const loteDeTipo = (itens: Peca[], chave: string, rotulo: string, aoAndar?: (a: number, b: number) => void) => aplicarEmLote(itens, 'Tipo', async (d) => { await gravarNaPeca(corpoDoLote.tipo(d.id, chave)); ajustarPeca(d.id, { formato: rotulo }); }, aoAndar);
export const loteDePrioridade = (itens: Peca[], chave: string, aoAndar?: (a: number, b: number) => void) => aplicarEmLote(itens, 'Prioridade', async (d) => { await gravarNaPeca(corpoDoLote.prioridade(d.id, chave)); ajustarPeca(d.id, { prioridade_chave: chave }); }, aoAndar);

export const loteDeCaptacao = (itens: Peca[], chave: string, aoAndar?: (a: number, b: number) => void) => aplicarEmLote(itens, 'Captação', async (d) => { await gravarNaPeca(corpoDoLote.captacao(d.id, chave)); ajustarPeca(d.id, { captacao_chave: chave }); }, aoAndar);

// Arquivar: sai das listas na hora; "Desfazer" restaura as que foram arquivadas (mostrarDesfazerArquivamentoEmLote).
export async function arquivarEmLote(itens: Peca[], motivo: string, aoAndar?: (a: number, b: number) => void): Promise<number> {
  if (emAndamento) { avisar('Aguarde o lote em andamento terminar.', { tipo: 'info' }); return 0; }
  emAndamento = true;
  const feitas: Peca[] = [], falhas: string[] = [];
  try {
    for (const [i, d] of itens.entries()) {
      try { await gravarNaPeca(corpoDoLote.arquivar(d.id, motivo)); tirarDaLista(d.id); feitas.push(d); } catch (e) { falhas.push(`${d.nome}: ${mensagemDe(e)}`); }
      aoAndar?.(i + 1, itens.length);
    }
  } finally { emAndamento = false; }
  const n = feitas.length;
  if (falhas.length) avisar(`${n} ${n === 1 ? 'arquivada' : 'arquivadas'} · ${falhas.length} não deu: ${falhas[0]}`, { tipo: 'erro', ms: 10000 });
  const peca = itens.every((d) => d.origem === 'conteudo');
  if (n) avisar(`${n} ${peca ? (n === 1 ? 'peça arquivada' : 'peças arquivadas') : n === 1 ? 'solicitação arquivada' : 'solicitações arquivadas'}`, { ms: 8000, desfazer: () => { void (async () => {
    let voltou = 0; for (const d of feitas) { try { await gravarNaPeca(corpoDoLote.restaurar(d.id)); voltou++; } catch { /* a leitura seguinte mostra o que voltou */ } }
    avisar(voltou === n ? '✓ Arquivamento desfeito' : `${voltou} de ${n} voltaram`, { tipo: voltou === n ? 'ok' : 'erro' }); void atualizarPecas();
  })(); } });
  void atualizarPecas();
  return n;
}
