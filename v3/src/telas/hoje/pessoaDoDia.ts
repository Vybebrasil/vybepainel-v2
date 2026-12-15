// De quem é a fila (inventário hoje-minhas-tarefas.md §2.1). O sistema atual liga a sessão à pessoa pelo PRIMEIRO
// nome, e por isso o Ewerton S. cai na fila do Ewerton L. Aqui (acidente corrigido, Paulo 03/12/2026): casa pelo nome
// inteiro; pelo primeiro nome só quando ele é único; na dúvida, pergunta "De quem é este dia?" em vez de adivinhar.
import type { Pessoa } from '../../dados/pecas';

const limpo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function acharPessoa(nomeDaSessao: string, pessoas: Pessoa[]): Pessoa | null {
  const alvo = limpo(nomeDaSessao); if (!alvo) return null;
  const inteiro = pessoas.filter((p) => limpo(p.nome) === alvo);
  if (inteiro.length === 1) return inteiro[0];
  const primeiro = alvo.split(' ')[0], mesmos = pessoas.filter((p) => limpo(p.nome).split(' ')[0] === primeiro);
  return mesmos.length === 1 ? mesmos[0] : null;
}

const CHAVE = 'vybe.hoje.pessoas'; // a mesma chave do sistema atual
export function lerPessoasDoDia(): string[] {
  try { const v = JSON.parse(localStorage.getItem(CHAVE) || '[]'); return Array.isArray(v) ? v.map(String) : []; } catch { return []; }
}
export function gravarPessoasDoDia(ids: string[]) { try { localStorage.setItem(CHAVE, JSON.stringify(ids)); } catch { /* vale só nesta abertura */ } }

// minhaFila (vybe-mundo.js:582): há escolha guardada e (a pessoa é dona ou não foi identificada) → a escolha
// (dono: todas; não-dono: só a primeira); senão, a pessoa da sessão; sem ninguém, pergunta.
export function pessoasDaFila(escolha: string[], identificada: Pessoa | null, dono: boolean, pessoas: Pessoa[]): Pessoa[] {
  const escolhidas = escolha.map((id) => pessoas.find((p) => p.id === id)).filter((p): p is Pessoa => Boolean(p));
  if (escolhidas.length && (dono || !identificada)) return dono ? escolhidas : escolhidas.slice(0, 1);
  return identificada ? [identificada] : [];
}
