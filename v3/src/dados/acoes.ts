// As ações que gravam na peça. Nada é otimista aqui: a tela muda depois que o servidor confirma (como
// commitStatusChange, vybe-status.js:337), o erro aparece com a mensagem do servidor e nada é dado por feito sem resposta.
import { avisar } from '../casca/avisos';
import { corpoComentario, corpoData, corpoResponsaveis, corpoStatus } from '../regras/corpos.ts';
import { disciplinaDe } from '../regras/equipes.ts';
import { avisoDaData, chaveDeStatus, fraseDoDesfazerData, notaDosResponsaveis, portaoPara, type Portao } from '../regras/portoes.ts';
import type { Peca } from '../regras/fila.ts';
import { ErroApi } from './api';
import { useSyncExternalStore } from 'react';
import { ajustarPeca, atualizarPecas, gravarNaPeca, type Pessoa, type RespostaStatus } from './pecas';

const emGravacao = new Set<string>();
export const mensagemDe = (e: unknown) => (e instanceof ErroApi ? e.message : String((e as Error)?.message || e));

// Troca o status. Devolve true quando gravou. Com Desfazer (5 s) quando nenhuma automação mexeu na peça.
export async function mudarStatus(d: Peca, destino: string, { desfazer = true } = {}): Promise<boolean> {
  if (emGravacao.has(d.id)) { avisar('Aguarde a alteração de status desta atividade terminar.', { tipo: 'info' }); return false; }
  emGravacao.add(d.id);
  try {
    const r = await gravarNaPeca<RespostaStatus>(corpoStatus(d.id, destino));
    const dep = r.depois || null, novo = dep?.status || destino;
    const ids = dep?.responsavel_ids?.map(String);
    const mudouDono = Boolean(ids) && (ids!.length !== d.responsavel_ids.length || ids!.some((i) => !d.responsavel_ids.includes(i)));
    const mudouGrupo = Boolean(dep?.grupo) && dep!.grupo !== d.grupo;
    ajustarPeca(d.id, { status: novo, status_chave: chaveDeStatus(novo), ...(mudouGrupo ? { grupo: dep!.grupo } : {}), ...(mudouDono ? { responsavel_ids: ids } : {}) });
    if (r.automacao_pendente) avisar('Status salvo, mas o encaminhamento automático não foi concluído. Confira a peça.', { tipo: 'info', ms: 12000 });
    else if (mudouDono || mudouGrupo) avisar(`✓ ${d.nome} seguiu pela automação${mudouGrupo ? ` · agora em ${dep!.grupo}` : ''}`, { ms: 9000 });
    else if (desfazer) avisar(`Movida para ${novo}`, { desfazer: () => pedirStatus({ ...d, status: novo }, d.status) });
    else avisar(`✓ Status atualizado para ${novo}`);
    void atualizarPecas();
    return true;
  } catch (e) {
    avisar(`Não foi possível atualizar no Vybe OS: ${mensagemDe(e)}`, { tipo: 'erro' });
    return false;
  } finally { emGravacao.delete(d.id); }
}

// A nota no histórico da peça. Se a nota falhar, a troca segue e a pessoa é avisada (postItemUpdate, vybe-portoes.js:183).
export async function anotarNaPeca(d: Peca, texto: string): Promise<boolean> {
  try { await gravarNaPeca(corpoComentario(d.id, texto)); return true; }
  catch { avisar('A nota no histórico não pôde ser gravada.', { tipo: 'info', ms: 6000 }); return false; }
}

export async function trocarResponsaveis(d: Peca, ids: string[]): Promise<boolean> {
  try { await gravarNaPeca(corpoResponsaveis(d.id, ids)); ajustarPeca(d.id, { responsavel_ids: ids.map(String) }); void atualizarPecas(); return true; }
  catch (e) { avisar(`Status atualizado, mas o responsável não foi aplicado: ${mensagemDe(e)}`, { tipo: 'erro', ms: 9000 }); return false; }
}

// O PORTÃO DA VEZ. Qualquer tela pede uma troca de status por pedirStatus: se o destino tem portão, a janela dele abre
// (telas/hoje/Portoes.tsx escuta este estado); sem portão, grava direto. Desfazer também passa por aqui.
export type PortaoAberto = { tipo: Exclude<Portao, 'direto'>; d: Peca; destino: string };
let portao: PortaoAberto | null = null;
const ouvintesDoPortao = new Set<() => void>();
export function abrirPortao(p: PortaoAberto | null) { portao = p; ouvintesDoPortao.forEach((f) => f()); }
export const usePortao = () => useSyncExternalStore((f) => { ouvintesDoPortao.add(f); return () => { ouvintesDoPortao.delete(f); }; }, () => portao);
export function pedirStatus(d: Peca, destino: string) {
  if (!destino || chaveDeStatus(destino) === chaveDeStatus(d.status)) return;
  const tipo = portaoPara(d, destino);
  if (tipo === 'direto') void mudarStatus(d, destino); else abrirPortao({ tipo, d, destino });
}

// Mudar o prazo ou a veiculação (em solicitação, "veiculacao" é a conclusão). Com Desfazer de 6 s quando havia data antes.
const datasEmGravacao = new Set<string>();
export async function mudarData(d: Peca, campo: 'prazo' | 'veiculacao', iso: string, { desfazer = true } = {}): Promise<string> {
  // Em solicitação a conclusão não recua para o prazo: quem não tem conclusão recebe a data mesmo que ela seja igual ao prazo.
  const antes = campo === 'prazo' ? d.prazo_iso : d.origem === 'solicitacao' && d.conclusao_iso !== undefined ? d.conclusao_iso : d.veiculacao_iso;
  if (!iso || iso === antes) return '';
  if (datasEmGravacao.has(d.id)) return 'Aguarde a gravação da data desta atividade.';
  datasEmGravacao.add(d.id);
  try {
    const r = await gravarNaPeca<{ ok: boolean; aviso?: string }>(corpoData(d.id, campo, iso));
    ajustarPeca(d.id, d.origem === 'solicitacao' && campo === 'veiculacao' ? { conclusao_iso: iso, veiculacao_iso: iso } : { [`${campo}_iso`]: iso });
    const sol = d.origem === 'solicitacao', depois = { ...d, [`${campo}_iso`]: iso } as Peca;
    avisar(avisoDaData({ campo, solicitacao: sol, nome: d.nome, antes, depois: iso, prazo: depois.prazo_iso, veiculacao: depois.veiculacao_iso }) + (r.aviso ? ` · atenção: ${r.aviso}` : ''), { ms: 6000 });
    if (antes && desfazer) avisar(fraseDoDesfazerData(campo, sol, iso), { ms: 6000, desfazer: () => { void mudarData(depois, campo, antes, { desfazer: false }); } });
    void atualizarPecas();
    return '';
  } catch (e) { return mensagemDe(e); } finally { datasEmGravacao.delete(d.id); }
}

// Trocar os responsáveis pelo menu "Quem faz": grava e registra a nota com a disciplina (gravarResponsaveisDaPeca).
export async function salvarResponsaveis(d: Peca, ids: string[], pessoas: Pessoa[]): Promise<boolean> {
  const unicos = [...new Set(ids.map(String))], nome = (id: string) => pessoas.find((p) => p.id === id)?.nome || '', regra = disciplinaDe(d);
  try {
    await gravarNaPeca(corpoResponsaveis(d.id, unicos));
    ajustarPeca(d.id, { responsavel_ids: unicos });
    const fora = unicos.filter((id) => !regra.ids.includes(id)).map((id) => nome(id).split(' ')[0]).filter(Boolean);
    void anotarNaPeca(d, notaDosResponsaveis({ antes: d.responsaveis, depois: unicos.map(nome).filter(Boolean), disciplina: regra.rotulo, fora, quando: new Date().toLocaleString('pt-BR') }));
    avisar(`✓ Responsáveis atualizados${fora.length ? ` · fora da disciplina: ${fora.join(', ')}` : ''}`);
    void atualizarPecas();
    return true;
  } catch (e) { avisar(`Não foi possível atualizar responsáveis: ${mensagemDe(e)}`, { tipo: 'erro' }); return false; }
}
