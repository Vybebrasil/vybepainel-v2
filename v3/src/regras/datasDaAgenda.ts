// AS DATAS COMEMORATIVAS NA AGENDA (vybe-datas-comemorativas.js:26-108, lido por inteiro nesse trecho; inventário
// agenda-e-captacoes.md §8): feriados e datas fortes do calendário sazonal aparecem na Semana e no Mês, com um rascunho
// de ideia por cliente do ramo. Profissão e sabor só entram quando há cliente daquele ramo. Módulo puro.
import { prazoInterno } from './cadastro.ts';
import { datasDoAno, type Data } from './sazonal.ts';

export type ClienteDoRamo = { nome: string; segmento?: string | string[] | null; ramo?: string | null };
const sem = (s: unknown) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
// O ramo do cliente pelo segmento do cadastro (:27).
export function ramoDe(segmento: unknown): string {
  const s = sem(Array.isArray(segmento) ? segmento.join(' ') : segmento);
  return /prefeit|camara|governo|secretar|public/.test(s) ? 'publico' : /restaur|aliment|padar|lanch|bar\b|caf|pizz|acai|sorvet|comida|bebida|hamburg|doce/.test(s) ? 'comida' : /clinic|saude|medic|odont|hospital|farm|estetic|laborat|vet/.test(s) ? 'saude'
    : /moda|loja|varej|calcad|otica|joia|boutique|cosm|papelar|celular|eletro/.test(s) ? 'loja' : /academ|fit|esporte|crossfit|luta/.test(s) ? 'academia' : /escola|educa|curso|faculd|colegio/.test(s) ? 'escola' : /cooperat|agro|rural|feij|semente|maquina/.test(s) ? 'agro' : 'empresa';
}
export const IDEIA: Record<string, string> = { comida: 'prato ou produto do dia ligado à data, com oferta e stories de bastidor', saude: 'conteúdo educativo curto + recado de cuidado da equipe', loja: 'vitrine com o produto que combina com a data e chamada para a loja', academia: 'desafio ou treino temático com a turma',
  escola: 'homenagem com alunos e professores', agro: 'homenagem ao produtor da região, com foto do campo', publico: 'mensagem institucional com serviço útil para a população', empresa: 'post institucional com a equipe e a cara da marca' };
// Quais ramos a data chama (:50): vazio = todos os clientes, se a data for forte; "__nenhum" = ninguém.
export function ramosDaData(d: Pick<Data, 'nome' | 'tema'>): string[] {
  const n = sem(d.nome);
  if (d.tema === 'sabor' || /pizza|cerveja|vinho|cafe|chocolate|queijo|hamburg|sushi|sorvete|confeit|gastronom/.test(n)) return ['comida'];
  if (/medic|saude|enferm|rosa|novembro azul|setembro amarelo|janeiro branco|cancer|dentist|odont|farmac|nutri|psicolog|fisioter|veterin|mamograf/.test(n)) return ['saude'];
  if (/professor|estudante|educac|aulas|livro/.test(n)) return ['escola'];
  if (/agricult|feijao|campo|rural|produtor/.test(n)) return ['agro'];
  if (/esport|educacao fisica|atleta|corrida|futebol/.test(n)) return ['academia'];
  if (/maes|pais|namorados|criancas|natal|black friday|cyber|consumidor|cliente|avos|amigo/.test(n)) return ['loja', 'comida', 'saude', 'academia', 'empresa'];
  return d.tema === 'profissao' ? ['__nenhum'] : [];
}
export type Sugestao = { cliente: string; ideia: string };
export function sugestoes(d: Data, clientes: ClienteDoRamo[]): Sugestao[] {
  const todos = clientes.map((c) => ({ nome: c.nome, ramo: ramoDe(c.segmento || c.ramo) })), r = ramosDaData(d);
  const alvo = r.includes('__nenhum') ? [] : r.length ? todos.filter((c) => r.includes(c.ramo)) : d.destaque ? todos : [];
  return [...(d.feriado ? [{ cliente: 'Todos os clientes', ideia: 'aviso de horário de funcionamento no feriado (story ou post)' }] : []), ...alvo.map((c) => ({ cliente: c.nome, ideia: IDEIA[c.ramo] || IDEIA.empresa }))];
}
// O que aparece na agenda (:75): feriado sempre; data forte; profissão e sabor só com cliente do ramo.
export const relevante = (d: Data, clientes: ClienteDoRamo[]) => (d.feriado ? true : !d.destaque ? false : d.tema === 'profissao' || d.tema === 'sabor' ? sugestoes(d, clientes).length > 0 : true);
export const nomeCurto = (d: Pick<Data, 'nome'>) => d.nome.split(/ — | - /)[0];
// As datas relevantes de um intervalo, por dia.
export function datasDoIntervalo(de: string, ate: string, clientes: ClienteDoRamo[], fonte: (ano: number) => Data[] = datasDoAno): Map<string, Data[]> {
  const m = new Map<string, Data[]>();
  for (const ano of [...new Set([Number(de.slice(0, 4)), Number(ate.slice(0, 4))])]) for (const d of fonte(ano)) if (d.iso >= de && d.iso <= ate && relevante(d, clientes)) m.set(d.iso, [...(m.get(d.iso) || []), d]);
  return m;
}
export const feriadoDoDia = (l?: Data[]) => l?.find((d) => d.feriado) || null;
// "Datas que pedem peça" (agv2LadoMesHtml, vybe-captacoes.js:1692): até 3 do mês, de hoje em diante no mês corrente.
export function datasQuePedemPeca(porDia: Map<string, Data[]>, mes: string, hoje: string, clientes: ClienteDoRamo[]) {
  const desde = mes === hoje.slice(0, 7) ? hoje : `${mes}-01`, l = [...porDia.entries()].filter(([iso]) => iso.startsWith(mes) && iso >= desde).sort(([a], [b]) => a.localeCompare(b)).flatMap(([, ds]) => ds).slice(0, 3);
  return { apoio: mes === hoje.slice(0, 7) ? 'até o fim do mês' : 'o mês todo', vazio: 'Nenhuma data forte no resto do mês.',
    linhas: l.map((d) => { const n = sugestoes(d, clientes).filter((s) => s.cliente !== 'Todos os clientes').length; return { d, dia: br(d.iso), nome: nomeCurto(d), det: d.feriado ? 'feriado' : n ? `${n} ${n === 1 ? 'cliente combina' : 'clientes combinam'}` : '' }; }) };
}
// O cartão da data (:101).
export function cartaoDaData(d: Data, clientes: ClienteDoRamo[], hoje: string) {
  const s = sugestoes(d, clientes), prazo = d.iso >= hoje ? prazoInterno(d.iso, hoje) : '';
  return { topo: `${br(d.iso)}${d.feriado ? ' · feriado' : ''}${prazo ? ` · cadastrar até ${br(prazo)}` : ''}`, nome: d.nome, sugestoes: s.slice(0, 6), mais: s.length > 6 ? `e mais ${s.length - 6} clientes` : '',
    vazio: s.length ? '' : 'Nenhum cliente do ramo desta data. Vale só se combinar com a marca.', nota: 'Rascunho pela regra do ramo de cada cliente. O Redator escreve a sugestão de verdade.' };
}
