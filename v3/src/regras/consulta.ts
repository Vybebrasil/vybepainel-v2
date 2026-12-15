// A coluna de consulta do Hoje (inventário hoje-agencia-e-casca.md §1.9 e hoje-minhas-tarefas.md §1.2): o mês, os
// compromissos, as aprovações por etapa e o WhatsApp. Regras de ladoD3, meusCompromissos e aprovacoesD3Html (vybe-mundo.js).
export type Evento = { id: string; titulo: string; dia: string; inicio?: string; fim?: string; tipo?: string; cliente?: string; local?: string };
export const COR_DO_TIPO: Record<string, string> = { captacao: '#0E9A45', reuniao: '#1A8FA0', outro: '#6B7A72' };
export const NOME_DO_TIPO: Record<string, string> = { captacao: 'Captação', reuniao: 'Reunião', outro: 'Compromisso' };
const semAcento = (x: string) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const primeiroNome = (n: string) => semAcento(n).trim().split(/\s+/)[0] || '';

// meusCompromissos (vybe-mundo.js:1981): os eventos que ainda não acabaram e são da pessoa. É dela quando o primeiro
// nome (único no time) está no título; o Mizinho (Ademir) fica com toda captação; o Paulo, com tudo que não é captação.
export function meusCompromissos(eventos: Evento[], nome: string, time: string[], hoje: string, hm: string): Evento[] {
  const quem = primeiroNome(nome).replace(/[^a-z]/g, ''); if (!quem) return [];
  const unico = time.map(primeiroNome).filter((n) => n === quem).length <= 1;
  const citado = (e: Evento) => unico && new RegExp(`\\b${quem}\\b`).test(semAcento(e.titulo));
  const mizinho = quem === 'ademir' || quem === 'mizinho';
  return eventos.filter((e) => (e.dia > hoje || !e.fim || e.fim >= hm)
    && (citado(e) || (mizinho && (e.tipo === 'captacao' || /\bmizinho\b/.test(semAcento(e.titulo)))) || (quem === 'paulo' && e.tipo !== 'captacao')))
    .sort((a, b) => (a.dia + (a.inicio || '00:00')).localeCompare(b.dia + (b.inicio || '00:00')));
}
export const horaCurta = (h?: string) => (h ? h.replace(':00', 'h').replace(':', 'h') : '');

// O mês do calendário: semanas de segunda a domingo, com o tipo do primeiro compromisso de cada dia.
export function mesDoCalendario(hoje: string, eventos: Evento[]) {
  const [ano, mes] = hoje.split('-').map(Number), primeiro = new Date(ano, mes - 1, 1), dias = new Date(ano, mes, 0).getDate();
  const vazios = (primeiro.getDay() + 6) % 7;
  const tipoDe = new Map<string, string>();
  for (const e of [...eventos].sort((a, b) => (a.inicio || '').localeCompare(b.inicio || ''))) if (!tipoDe.has(e.dia)) tipoDe.set(e.dia, COR_DO_TIPO[e.tipo || ''] ? e.tipo! : 'outro');
  const celulas: ({ dia: string; n: number; tipo: string } | null)[] = Array.from({ length: vazios }, () => null);
  for (let n = 1; n <= dias; n++) { const dia = `${ano}-${String(mes).padStart(2, '0')}-${String(n).padStart(2, '0')}`; celulas.push({ dia, n, tipo: tipoDe.get(dia) || '' }); }
  const titulo = primeiro.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
  return { titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1), celulas, tipos: [...new Set(tipoDe.values())].slice(0, 4) };
}

// As aprovações por etapa (aprovacoesD3Html, vybe-mundo.js:1438): "Arte para aprovar" (só para o diretor de arte),
// "No head", "No cliente" e "Falta cadastrar". Quem tem carteira vê as suas e alterna para todas.
export type ItemDeAprovacao = { tipo: string; id: string; ref?: string; titulo?: string; mes?: string; cliente?: string; etapa: string; horas?: number | null; meu?: boolean };
export type DadosDeAprovacao = { eu?: { diretor_arte?: boolean; clientes?: unknown[] }; planejamentos?: ItemDeAprovacao[]; pecas?: ItemDeAprovacao[] };
export const LIMITE_DE_HORAS: Record<string, number> = { interna: 24, cliente: 48, cadastrar: 24 };
export const passouDoLimite = (i: ItemDeAprovacao) => i.horas != null && i.horas >= (LIMITE_DE_HORAS[i.etapa] ?? 24);
export const tempoParado = (h?: number | null) => (h == null ? '' : h < 1 ? 'agora' : h < 48 ? `${h} h` : `${Math.round(h / 24)} d`);
export function secoesDeAprovacao(d: DadosDeAprovacao, todosEscolhido?: boolean) {
  const eu = d.eu || {}, temCarteira = (eu.clientes || []).length > 0, todos = todosEscolhido ?? !temCarteira;
  const filtra = (l: ItemDeAprovacao[]) => l.filter((i) => todos || i.meu || (eu.diretor_arte && i.tipo === 'peca' && i.etapa === 'interna'));
  const itens = [...filtra(d.planejamentos || []), ...filtra(d.pecas || [])].sort((a, b) => (b.horas ?? -1) - (a.horas ?? -1));
  const arte = eu.diretor_arte ? itens.filter((i) => i.tipo === 'peca' && i.etapa === 'interna') : [];
  const secoes = ([['arte', 'Arte para aprovar', arte], ['interna', 'No head', itens.filter((i) => i.etapa === 'interna' && !arte.includes(i))], ['cliente', 'No cliente', itens.filter((i) => i.etapa === 'cliente')], ['cadastrar', 'Falta cadastrar', itens.filter((i) => i.etapa === 'cadastrar')]] as [string, string, ItemDeAprovacao[]][])
    .filter(([, , l]) => l.length).map(([chave, rotulo, lista]) => ({ chave, rotulo, lista, maisParada: Math.max(...lista.map((i) => i.horas ?? 0)), passou: lista.some(passouDoLimite) }));
  return { secoes, todos, temCarteira, total: itens.length };
}
export const nomeDoItem = (i: ItemDeAprovacao) => (i.tipo === 'planejamento' ? `Planejamento ${i.mes ? i.mes.split('-').reverse().join('/') : ''}`.trim() : i.titulo || '');

// WhatsApp: o que espera a pessoa (pendencias.paraVoce) e, para quem atende, os clientes esperando (vermelho a partir de 2 h).
export type Pendencias = { paraVoce?: { fato: string; prova?: string; sugestao?: string; grupo?: string; em?: string }[]; atendimento?: { clientesEsperando?: { cliente: string; autor?: string; texto?: string; minutos?: number }[] } };
export const ESPERA_LONGA_MIN = 120;
