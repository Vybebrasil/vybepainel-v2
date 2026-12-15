// O CALENDÁRIO SAZONAL (a tela de vybe-sazonal.js:722-1036): as datas do ano, filtradas por escopo, mês e busca; um
// clique numa data leva ao cadastro com a veiculação, o prazo de ouro, o título e um briefing de partida. As datas e a
// conta do ano vêm de sazonal.gerado.js (cópia de vybe-sazonal.js). Módulo puro.
import { prazoInterno } from './cadastro.ts';
import { datasSazonaisDoAno } from './sazonal.gerado.js';

export type Data = ReturnType<typeof datasSazonaisDoAno>[number];
export const ESCOPOS: Record<string, { nome: string; cor: string }> = { n: { nome: 'Nacional', cor: '#00c875' }, i: { nome: 'Internacional', cor: '#579bfc' }, e: { nome: 'Bahia', cor: '#a25ddc' }, m: { nome: 'Municipal', cor: '#ff9f43' } };
export const TEMAS: Record<string, { nome: string; cor: string }> = { profissao: { nome: 'Profissão', cor: '#00d2b8' }, sabor: { nome: 'Comida e bebida', cor: '#ff7a9c' } };
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const FILTROS: [string, string][] = [['todos', 'Todas'], ['n', 'Nacionais'], ['i', 'Internacionais'], ['e', 'Bahia'], ['m', 'Municipais'], ['profissao', 'Profissões'], ['sabor', 'Comida e bebida']];
export type Filtro = { ano: number; mes: number; escopo: string; soFortes: boolean; busca: string };
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// O ano de abertura é o que ainda tem datas pela frente: depois de 20 de dezembro, o ano seguinte, em janeiro.
export function filtroDeAbertura(hoje: string): Filtro {
  const anoDeHoje = Number(hoje.slice(0, 4)), ano = hoje.slice(5) > '12-20' ? anoDeHoje + 1 : anoDeHoje;
  return { ano, mes: ano === anoDeHoje ? Number(hoje.slice(5, 7)) : 1, escopo: 'todos', soFortes: false, busca: '' };
}
export const datasDoAno = (ano: number): Data[] => { try { return datasSazonaisDoAno(ano); } catch { return []; } };
// ACIDENTE CORRIGIDO: a busca não achava "Lapão" digitando "lapao"; agora ignora acento. Com busca, o mês sai de cena.
export function filtrar(lista: Data[], f: Filtro, comMes = true): Data[] {
  const busca = semAcento(f.busca.trim()), mes = comMes && !busca ? f.mes : 0;
  return lista.filter((d) => (f.escopo === 'profissao' || f.escopo === 'sabor' ? d.tema === f.escopo : f.escopo === 'todos' || d.escopo === f.escopo)
    && (!f.soFortes || Boolean(d.destaque)) && (!busca || semAcento(d.nome).includes(busca)) && (!mes || Number(d.iso.slice(5, 7)) === mes));
}
// Quais meses têm algo depois do filtro: o mês que ficaria vazio avisa antes do clique.
export const mesesComDatas = (lista: Data[], f: Filtro) => { const tem = new Set(filtrar(lista, f, false).map((d) => Number(d.iso.slice(5, 7)))); return MESES.map((nome, i) => ({ mes: i + 1, nome: nome.slice(0, 3), vazio: !tem.has(i + 1) })); };
export function porMes(lista: Data[], ano: number): { titulo: string; datas: Data[] }[] {
  const grupos: { titulo: string; datas: Data[] }[] = [];
  for (const d of lista) { const titulo = `${MESES[Number(d.iso.slice(5, 7)) - 1]} de ${ano}`; if (grupos[grupos.length - 1]?.titulo !== titulo) grupos.push({ titulo, datas: [] }); grupos[grupos.length - 1].datas.push(d); }
  return grupos;
}
// A linha de cada data: o dia, as marcas e a logística (até quando cadastrar e quantas peças já saem no dia).
export function linha(d: Data, hoje: string, pecasNoDia: number) {
  const grupo = TEMAS[d.tema] || ESCOPOS[d.escopo] || ESCOPOS.n, [a, m, dia] = d.iso.split('-').map(Number), passou = d.iso < hoje, prazo = passou ? '' : prazoInterno(d.iso, hoje);
  return { dia: d.iso.slice(8, 10), semana: DIAS[new Date(a, m - 1, dia).getDay()], passou,
    marcas: [{ texto: grupo.nome, cor: grupo.cor }, ...(d.feriado ? [{ texto: 'Feriado', cor: '#ff5c7c' }] : []), ...(d.movel ? [{ texto: 'Muda todo ano', cor: '#849aa6' }] : [])],
    cadastrar: passou ? null : prazo <= hoje ? { texto: 'Cadastrar hoje', apertado: true } : { texto: `Cadastrar até ${prazo.slice(8, 10)}/${prazo.slice(5, 7)}`, apertado: false },
    noDia: !passou && pecasNoDia ? `${pecasNoDia} ${pecasNoDia === 1 ? 'peça' : 'peças'} no dia` : '' };
}
// O que vai para o cadastro (sazonalEscolher, :1021).
export const paraOCadastro = (d: Pick<Data, 'iso' | 'nome'>) => ({ veic: d.iso, titulo: d.nome, brief: `Conteúdo para ${d.nome} — ${d.iso.split('-').reverse().join('/')}.\n\nObjetivo:\nReferência:\nTom da marca:` });
export const avisoDeEntrada = (titulo: string, iso: string) => `${titulo || 'Data'} entrou no cadastro — veiculação em ${iso.split('-').reverse().join('/')}.`;
export const TEXTOS = { sobre: 'Calendário sazonal', titulo: 'As datas do ano', sub: 'Clique numa data para cadastrar um conteúdo dela. A veiculação e o prazo de ouro já vêm preenchidos; o cliente e o formato você escolhe no fluxo normal.',
  vazio: 'Nenhuma data com esses filtros.', pe: 'Datas em cinza já passaram: dá para cadastrar mesmo assim, ou trocar o ano no topo.' };
