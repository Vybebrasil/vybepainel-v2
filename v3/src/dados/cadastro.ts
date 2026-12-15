// A GRAVAÇÃO do cadastro (fcSubmit e fcCriarUm, cadastros_governed_v2.js:816-965; inventário cadastro.md §6): para cada
// item, em sequência, cria a peça, grava o checklist de pré-produção como comentário e sobe as referências. O que
// falhar fica na lista; o que entrou não se repete numa nova tentativa.
import { mensagemDe } from './acoes';
import { pedir } from './api';
import { enviarArquivo } from './arquivos';
import { atualizarPecas } from './pecas';
import * as C from '../regras/cadastro.ts';

type Criada = { ok?: boolean; item_id?: string; conteudo_id?: number | string; aviso_objetivo?: string };
const gravar = <T>(corpo: Record<string, unknown>) => pedir<T>('/api/conteudo', { method: 'POST', body: JSON.stringify(corpo) });

export type Resultado = { criados: number; total: number; falharam: C.Item[]; erro: string; avisos: string[]; arquivos: string[] };
let enviando = false;
export const cadastroEmAndamento = () => enviando;

export async function cadastrar(e: C.Estado, d: C.Destino, grupos: C.Grupo[], status: string[], aoAndar: (texto: string) => void): Promise<Resultado> {
  if (enviando) return { criados: 0, total: e.itens.length, falharam: e.itens, erro: 'Já há um cadastro sendo enviado.', avisos: [], arquivos: [] };
  enviando = true;
  const r: Resultado = { criados: 0, total: e.itens.length, falharam: [], erro: '', avisos: [], arquivos: [] };
  try {
    for (const [i, it] of e.itens.entries()) {
      aoAndar(C.andamento.criando(i + 1, e.itens.length));
      let id = '';
      try {
        const criada = await gravar<Criada>(C.corpoDeCriar(e, it, d, grupos, status));
        id = criada.item_id || (criada.conteudo_id ? `vybe:${criada.conteudo_id}` : '');
        if (!id) throw new Error('O banco não devolveu o ID do conteúdo criado.');
        // ACIDENTE CORRIGIDO (7): o servidor avisa quando o objetivo não entrou e a tela ignorava.
        if (criada.aviso_objetivo) r.avisos.push(criada.aviso_objetivo);
      } catch (erro) { r.falharam.push(it); if (!r.erro) r.erro = mensagemDe(erro); continue; }
      r.criados += 1;
      try { await gravar({ acao: 'comentario', item: id, texto: C.checklist(e, it, d) }); } catch { r.avisos.push('A peça foi criada. O checklist de pré-produção não pôde ser gravado no histórico.'); }
      for (const [k, arquivo] of it.arquivos.entries()) {
        aoAndar(C.andamento.arquivo(k + 1, it.arquivos.length));
        try { await enviarArquivo(id, arquivo); } catch (erro) { r.arquivos.push(`${arquivo.name}: ${mensagemDe(erro)}`); }
      }
    }
    if (r.criados) await atualizarPecas().catch(() => undefined);
  } finally { enviando = false; }
  return r;
}

// CRIAR OPÇÃO NOVA a partir do cadastro (fcSalvarNovaOpcao, :480-604; inventário §7). Só quem administra; o servidor
// confere de novo. A opção fica para toda a equipe, mesmo que o cadastro seja cancelado.
export type TipoDeOpcao = 'cliente' | 'formato' | 'status' | 'captacao' | 'prioridade' | 'grupo';
export const TITULO_DA_OPCAO = (tipo: TipoDeOpcao, q: C.Quadro) => ({ cliente: 'Novo cliente', formato: q === 'producao' ? 'Novo formato' : 'Novo tipo de demanda', status: 'Novo status', captacao: 'Nova opção de captação', prioridade: 'Nova prioridade', grupo: 'Novo grupo' })[tipo];
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export function recusaDaOpcao(tipo: TipoDeOpcao, nome: string, existentes: string[], administra: boolean): string {
  if (!administra) return 'Só quem administra pode adicionar opções.';
  if (!nome.trim()) return 'Escreva o nome para continuar.';
  if (tipo === 'formato' && nome.includes(',')) return 'Cadastre um tipo por vez, sem vírgula no nome.';
  const igual = existentes.find((x) => semAcento(x) === semAcento(nome));
  return igual ? `“${igual}” já está na lista. Cancele e selecione essa opção.` : '';
}
export async function criarOpcao(tipo: TipoDeOpcao, q: C.Quadro, nome: string): Promise<{ rotulo: string; id?: string }> {
  const post = <T>(area: string, corpo: Record<string, unknown>) => pedir<T>(`/api/painel?area=${area}`, { method: 'POST', body: JSON.stringify(corpo) });
  if (tipo === 'cliente') { const r = await post<{ cliente?: { nome?: string } }>('clientes', { acao: 'criar', nome: nome.trim() }); if (!r.cliente?.nome) throw new Error('O servidor não confirmou o cliente.'); return { rotulo: r.cliente.nome }; }
  if (tipo === 'grupo') { const r = await post<{ resultado?: { grupo_id?: string } }>('grupos', { board: C.QUADROS[q].id, acao: 'criar', titulo: nome.trim(), cor: '#579bfc' }); if (!r.resultado?.grupo_id) throw new Error('O servidor não confirmou o grupo.'); return { rotulo: nome.trim(), id: r.resultado.grupo_id }; }
  const coluna = tipo === 'formato' ? C.QUADROS[q].colunaDoFormato : tipo === 'prioridade' ? C.COLUNA_DA_PRIORIDADE : tipo === 'captacao' ? C.COLUNA_DA_CAPTACAO : 'status';
  const r = await post<{ etiqueta?: { chave?: string; rotulo?: string } }>('opcoes', { acao: 'criar', coluna, ...(tipo === 'status' ? { board: C.QUADROS[q].id } : {}), rotulo: nome.trim() });
  if (!r.etiqueta?.chave) throw new Error('O servidor não confirmou a opção.');
  return { rotulo: r.etiqueta.rotulo || nome.trim() };
}
