// PAINEL DE TRABALHO, vista MÊS: o mês inteiro numa folha, de segunda a domingo. Cada dia diz quantas peças tem e
// quantas estão prontas; dia que já passou com peça aberta fica em alerta. Inventário painel-de-trabalho.md §1.6.
// Módulo puro; tests/v3-mes.test.mjs cobra cada regra.
import type { Peca } from './fila.ts';
import { naCarteira, tipoDe, type Carteira } from './demandas.ts';
import { concluida, ehSolicitacao, titulo, type Filtros } from './painel.ts';

const pl = (q: number, um: string, varios: string) => (q === 1 ? um : varios);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
export const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
export const nomeDoMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1];
export const rotuloDoMes = (mes: string) => { const n = nomeDoMes(mes); return `${n.charAt(0).toUpperCase()}${n.slice(1)} de ${mes.slice(0, 4)}`; };
export const somarMes = (mes: string, q: number) => { const [a, m] = mes.split('-').map(Number); return iso(new Date(a, m - 1 + q, 1)).slice(0, 7); };

// A grade: só as semanas com dia do mês (4 a 6); dia de fora é célula vazia ('').
export function grade(mes: string): string[][] {
  const [a, m] = mes.split('-').map(Number), primeiro = new Date(a, m - 1, 1), dias = new Date(a, m, 0).getDate(), antes = (primeiro.getDay() + 6) % 7;
  const cel = [...Array.from({ length: antes }, () => ''), ...Array.from({ length: dias }, (_v, i) => `${mes}-${String(i + 1).padStart(2, '0')}`)];
  while (cel.length % 7) cel.push('');
  return Array.from({ length: cel.length / 7 }, (_v, i) => cel.slice(i * 7, i * 7 + 7));
}

// A solicitação só entra no mês quando a etiqueta dela é de publicação (ou não tem etiqueta): solicitacaoVaiProFeed
// (vybe-demandas.js:961). As outras ficam escondidas até ligar "Fora do feed".
const TAGS_DO_FEED = ['card', 'carross', 'foto', 'reel', 'feed'];
const chaveDeTag = (t: string) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');
export const vaiProFeed = (d: Pick<Peca, 'formato'>) => { const c = chaveDeTag(tipoDe(d)); return !c || TAGS_DO_FEED.some((x) => c.startsWith(x)); };

// A data de cada item (managerCalendarItems, vybe-agenda.js:296): prazo no modo Prazo; senão veiculação (peça) ou
// conclusão (solicitação), sem recuar para a outra data.
export const dataNoMes = (d: Peca, modo: Filtros['modo']) => (modo === 'prazo' ? d.prazo_iso : ehSolicitacao(d) ? d.conclusao_iso || '' : d.veiculacao_iso) || '';
export type Recorte = Pick<Filtros, 'carteira' | 'pessoas' | 'status' | 'soPendentes' | 'modo'> & { cliente: string; foraDoFeed: boolean };
const noMes = (d: Peca, mes: string, modo: Filtros['modo']) => dataNoMes(d, modo).slice(0, 7) === mes;
const temCliente = (d: Peca, cliente: string) => !cliente || d.clientes.some((c) => c.toLocaleLowerCase('pt-BR') === cliente.toLocaleLowerCase('pt-BR'));
// Valem a carteira, as pessoas, o cliente do mês e o status ("Só pendentes" ou um status). Não valem formato, busca, dia nem "sem dono".
export function itensDoMes(pecas: Peca[], mes: string, r: Recorte, carteiraDe: (c: string) => string, o: { semCliente?: boolean; semCarteira?: boolean } = {}): Peca[] {
  return pecas.filter((d) => noMes(d, mes, r.modo)
    && (o.semCarteira || naCarteira(d, r.carteira, carteiraDe))
    && (!r.pessoas.length || d.responsavel_ids.some((p) => r.pessoas.includes(p)))
    && (!ehSolicitacao(d) || r.foraDoFeed || vaiProFeed(d))
    && (o.semCliente || o.semCarteira || temCliente(d, r.cliente))
    && (r.soPendentes ? !concluida(d) : !r.status || d.status === r.status));
}
// ACIDENTE CORRIGIDO: "N solicitações · não vão para o feed" contava todas as solicitações com data, de qualquer mês.
// No v3 a conta é do mês à vista.
export const foraDoFeedNoMes = (pecas: Peca[], mes: string, r: Recorte, carteiraDe: (c: string) => string) =>
  pecas.filter((d) => ehSolicitacao(d) && !vaiProFeed(d) && noMes(d, mes, r.modo) && naCarteira(d, r.carteira, carteiraDe) && (!r.pessoas.length || d.responsavel_ids.some((p) => r.pessoas.includes(p)))).length;
export const textoForaDoFeed = (q: number, mostrando: boolean) => `${q} ${pl(q, 'solicitação', 'solicitações')} · ${mostrando ? 'aparecendo no mês' : pl(q, 'não vai para o feed', 'não vão para o feed')}`;

// O dia: total, prontas, abertas e se venceu (dia que passou com peça aberta). As fichas: abertas antes das concluídas,
// depois cliente, depois nome.
export type Dia = { dia: string; itens: Peca[]; total: number; prontas: number; abertas: number; venceu: boolean; hoje: boolean; conta: string; fala: string; pct: number };
export function diasDoMes(itens: Peca[], mes: string, modo: Filtros['modo'], hoje: string): Map<string, Dia> {
  const porDia = new Map<string, Peca[]>();
  for (const d of itens) { const dia = dataNoMes(d, modo); if (!porDia.has(dia)) porDia.set(dia, []); porDia.get(dia)!.push(d); }
  const out = new Map<string, Dia>();
  for (const dia of grade(mes).flat().filter(Boolean)) {
    const l = (porDia.get(dia) || []).map((d, i) => [d, i] as const).sort(([a, ia], [b, ib]) => Number(concluida(a)) - Number(concluida(b)) || String(a.clientes[0] || '').localeCompare(String(b.clientes[0] || ''), 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR') || ia - ib).map(([d]) => d);
    const total = l.length, prontas = l.filter(concluida).length, abertas = total - prontas, venceu = dia < hoje && abertas > 0, eHoje = dia === hoje, n = Number(dia.slice(8));
    const conta = !total ? '' : venceu ? `${abertas} ${pl(abertas, 'vencida', 'vencidas')}` : `${prontas} / ${total} ${pl(total, 'pronta', 'prontas')}`;
    const fala = `${n} de ${nomeDoMes(mes)}${eHoje ? ', hoje' : ''}: ${!total ? 'sem peças, cadastrar neste dia' : venceu ? `${abertas} ${pl(abertas, 'vencida', 'vencidas')} de ${total}` : `${prontas} de ${total} ${pl(total, 'pronta', 'prontas')}`}`;
    out.set(dia, { dia, itens: l, total, prontas, abertas, venceu, hoje: eHoje, conta, fala, pct: total ? Math.round((prontas * 100) / total) : 0 });
  }
  return out;
}
// Quantas fichas cabem no dia. O sistema atual mostra até 12 e rola dentro do dia; no v3 nada rola: o dia mostra as que
// cabem na altura da semana e o resto abre no "+N".
export const FICHAS_NO_DIA = 12;
export const fichasQueCabem = (semanas: number) => (semanas <= 4 ? 4 : semanas === 5 ? 3 : 2);
export const maisDoDia = (total: number, aVista: number) => { const q = total - aVista; return q > 0 ? { texto: `+${q} ${pl(q, 'peça', 'peças')}`, dica: `Ver as ${total} peças deste dia` } : null; };
export const dicaDaFicha = (d: Peca) => `${d.clientes[0] || 'Sem cliente'} · ${d.nome || 'Sem título'} · ${d.status || 'Sem status'} · ${d.responsaveis[0]?.split(' ')[0] || 'Sem responsável'}. Clique para abrir, arraste para mudar a data`;
export const tituloDaFicha = (d: Peca) => titulo(d) || 'Sem título';
export const resumoDoDia = (itens: Peca[]) => { const s = itens.filter(ehSolicitacao).length, c = itens.length - s; return [c ? `${c} ${pl(c, 'conteúdo', 'conteúdos')}` : '', s ? `${s} ${pl(s, 'solicitação', 'solicitações')}` : ''].filter(Boolean).join(' · '); };

// Os números do mês: a linha sob o título e o cartão laranja.
export function resumoDoMes(dias: Map<string, Dia>, mes: string) {
  let total = 0, prontas = 0, vencidas = 0, primeiro = '', ultimo = '';
  for (const d of dias.values()) { total += d.total; prontas += d.prontas; if (d.venceu) { vencidas += d.abertas; if (!primeiro) primeiro = d.dia; ultimo = d.dia; } }
  const n = (x: string) => Number(x.slice(8)), nome = nomeDoMes(mes);
  const faixa = !vencidas ? '' : primeiro === ultimo ? `do dia ${n(primeiro)}` : `de ${n(primeiro)} a ${n(ultimo)}`;
  const linha = `${nome} de ${mes.slice(0, 4)} · ${total} ${pl(total, 'peça', 'peças')} · ${prontas} ${pl(prontas, 'pronta', 'prontas')}${vencidas ? ` · ${vencidas} ${pl(vencidas, 'vencida', 'vencidas')} ${faixa}` : ''}`;
  const laranja = vencidas
    ? { numero: vencidas as number | null, titulo: `${pl(vencidas, 'vencida', 'vencidas')} ${faixa} de ${nome}`, apoio: 'Em vermelho, o dia ainda tem peça aberta.', botoes: [vencidas === 1 ? 'Ver a vencida' : `Ver as ${vencidas}`, 'Dia mais antigo'] }
    : { numero: total ? prontas : null, titulo: total ? `de ${total} ${pl(total, 'peça pronta', 'peças prontas')} em ${nome}` : `Nenhuma peça em ${nome}`, apoio: total ? 'Nenhum dia para trás com peça aberta.' : 'Clique em um dia para cadastrar.', botoes: ['Cadastrar'] };
  return { total, prontas, vencidas, primeiroVencido: primeiro, linha, laranja, cabeca: `${rotuloDoMes(mes)} · ${total} ${pl(total, 'peça', 'peças')}` };
}

// As carteiras da coluna (Todos, Viniceta, Galeguinho): contadas sem recorte de carteira nem de cliente.
export const CARTEIRAS_DA_AGENDA: { id: Exclude<Carteira, 'all'>; apelido: string; dono: string }[] = [{ id: 'vinicius', apelido: 'Viniceta', dono: 'Vinícius' }, { id: 'ewerton', apelido: 'Galeguinho', dono: 'Ewerton' }];
export function carteirasDoMes(semCarteira: Peca[], carteiraDe: (c: string) => string) {
  const maior = Math.max(1, semCarteira.length);
  return [{ id: 'all' as Carteira, nome: 'Todos', n: semCarteira.length, dica: 'Todos os clientes' },
    ...CARTEIRAS_DA_AGENDA.map(({ id, apelido, dono }) => ({ id: id as Carteira, nome: apelido, n: semCarteira.filter((d) => d.clientes.some((c) => carteiraDe(c) === id)).length, dica: `Só os clientes de ${dono}` }))].map((c) => ({ ...c, pct: Math.round((c.n * 100) / maior) }));
}
// O botão de recorte e a lista de clientes com a contagem do mês (sem o filtro de cliente).
export const rotuloDoRecorte = (cliente: string, carteira: Carteira) => cliente || (carteira === 'all' ? 'Todos os clientes' : `Clientes de ${CARTEIRAS_DA_AGENDA.find((c) => c.id === carteira)?.apelido}`);
export function clientesDoMes(semCliente: Peca[]): { nome: string; n: number }[] {
  const m = new Map<string, number>();
  for (const d of semCliente) for (const c of d.clientes) m.set(c, (m.get(c) || 0) + 1);
  return [...m.entries()].map(([nome, n]) => ({ nome, n })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
