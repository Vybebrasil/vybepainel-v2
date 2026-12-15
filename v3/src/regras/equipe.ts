// PAINEL DE TRABALHO, vista EQUIPE: a carga de cada pessoa em quatro etapas, a divisão por formato e o cartão do
// Heitor com o que está sem dono. Inventário painel-de-trabalho.md §1.9 (pv2EquipePintar, vybe-gestor.js:3204).
// Só peças de conteúdo, do mês à vista. Módulo puro; tests/v3-equipe.test.mjs cobra cada regra.
import type { Peca } from './fila.ts';
import { naCarteira, type Carteira } from './demandas.ts';
import { concluida, dataDoCartao, type ModoDeData } from './painel.ts';
import { nomeDoMes } from './mes.ts';

const pl = (q: number, um: string, varios: string) => (q === 1 ? um : varios);

// As peças do mês: conteúdo, na carteira, com a data do modo dentro do mês.
export const pecasDoMes = (pecas: Peca[], mes: string, modo: ModoDeData, carteira: Carteira, carteiraDe: (c: string) => string) =>
  pecas.filter((d) => d.origem === 'conteudo' && dataDoCartao(d, modo).slice(0, 7) === mes && naCarteira(d, carteira, carteiraDe));

// A etapa de cada peça: pronta; esperando captação ("Aguardo" ou com "capta"); a fazer ("A Fazer", "Pode Fazer",
// "Nova Demanda" ou com "falta"); em produção (o resto).
export type Etapa = 'g' | 'p' | 'c' | 'f';
export const ETAPAS: [Etapa, string][] = [['g', 'prontas'], ['p', 'em produção'], ['c', 'esperando captação'], ['f', 'a fazer']];
export const etapaDe = (d: Peca): Etapa => (concluida(d) ? 'g' : /^aguardo$|capta/i.test(d.status || '') ? 'c' : /^(a fazer|pode fazer|nova demanda)$|falta/i.test(d.status || '') ? 'f' : 'p');
export type Carga = { total: number; g: number; p: number; c: number; f: number };
export type Linha = Carga & { id: string; nome: string; papel: string; tipo: 'pessoa' | 'fora' | 'sem' };
const vazia = (): Carga => ({ total: 0, g: 0, p: 0, c: 0, f: 0 });
export const falaDaBarra = (x: Carga) => `${x.g} prontas, ${x.p} em produção, ${x.c} esperando captação e ${x.f} a fazer`;

// Uma linha por pessoa (peça com dois donos conta nas duas), da maior carga para a menor; depois "Outras pessoas"
// (responsável que não está no time do painel) e "Sem responsável".
export function cargaPorPessoa(itens: Peca[], pessoas: { id: string; nome: string }[], papelDe: (id: string) => string = () => '') {
  const por = new Map<string, Linha>(), semDono: Linha = { ...vazia(), id: 'sem', nome: 'Sem responsável', papel: 'ninguém pegou ainda', tipo: 'sem' }, fora: Linha = { ...vazia(), id: 'fora', nome: 'Outras pessoas', papel: 'fora do time do painel', tipo: 'fora' };
  for (const d of itens) {
    const e = etapaDe(d), donos = d.responsavel_ids.map((id) => pessoas.find((p) => p.id === id)).filter((p): p is { id: string; nome: string } => Boolean(p));
    const alvos: Carga[] = donos.length ? donos.map((u) => { if (!por.has(u.id)) por.set(u.id, { ...vazia(), id: u.id, nome: u.nome.split(' ')[0], papel: papelDe(u.id), tipo: 'pessoa' }); return por.get(u.id)!; }) : [d.responsavel_ids.length || d.responsaveis.length ? fora : semDono];
    for (const a of alvos) { a.total += 1; a[e] += 1; }
  }
  const linhas = [...por.values()].sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'));
  return { linhas: [...linhas, ...(fora.total ? [fora] : []), ...(semDono.total ? [semDono] : [])], semDono, comDono: itens.length - semDono.total, total: itens.length };
}
export const cabecaDaCarga = (comDono: number) => `Carga por pessoa · ${comDono} ${pl(comDono, 'peça', 'peças')} com dono`;
export const dicaDaLinha = (l: Linha) => (l.tipo === 'pessoa' ? `Ver a semana só com as peças de ${l.nome}` : l.tipo === 'fora' ? 'Peças com responsável que não está no time do painel' : 'Ver na semana só as peças sem responsável');
export const prontasDaLinha = (l: Carga) => `${l.g} ${pl(l.g, 'pronta', 'prontas')}`;

// Por formato: da mais cheia para a menos, com o número e a parte do total.
export function porFormato(itens: Peca[]) {
  const m = new Map<string, number>();
  for (const d of itens) { const f = String(d.formato || '').trim() || 'Sem formato'; m.set(f, (m.get(f) || 0) + 1); }
  const l = [...m.entries()].map(([formato, n], i) => [formato, n, i] as const).sort((a, b) => b[1] - a[1] || a[2] - b[2]), maior = Math.max(1, ...l.map((x) => x[1]));
  return l.map(([formato, n]) => ({ formato, n, pct: Math.round((n * 100) / itens.length), altura: Math.round((n * 100) / maior) / 100, fala: `${formato}: ${n} ${pl(n, 'peça', 'peças')}, ${Math.round((n * 100) / itens.length)}% do total` }));
}
export const cabecaDoFormato = (total: number) => `Por formato · ${total} ${pl(total, 'peça', 'peças')} no mês`;

// O cartão laranja e a linha sob o título.
export function laranja(c: ReturnType<typeof cargaPorPessoa>, mes: string, coordena: boolean) {
  const s = c.semDono, nome = nomeDoMes(mes);
  return s.total
    ? { quem: 'Heitor · sem dono', numero: s.total as number | null, titulo: pl(s.total, 'peça do mês sem responsável', 'peças do mês sem responsável'), apoio: `${s.f ? `${pl(s.f, 'É 1 a fazer', `São ${s.f} a fazer`)}. ` : ''}Distribuir agora alivia as próximas semanas.`,
      botoes: [...(coordena ? [['coordenacao', 'Distribuir'] as const] : []), ['semDono', s.total === 1 ? 'Ver a sem dono' : `Ver as ${s.total}`] as const] }
    : { quem: 'Heitor · a carga do mês', numero: c.total ? c.comDono : null, titulo: c.total ? `${pl(c.comDono, 'peça com responsável', 'peças com responsável')} em ${nome}` : 'Nenhuma peça no mês', apoio: c.total ? 'Nenhuma peça sem responsável.' : '',
      botoes: coordena ? [['coordenacao', 'Abrir a Coordenação'] as const] : [] };
}
export const linhaDoTopo = (c: ReturnType<typeof cargaPorPessoa>, mes: string) => `carga da equipe em ${nomeDoMes(mes)} · ${c.total} ${pl(c.total, 'peça', 'peças')}${c.semDono.total ? ` · ${c.semDono.total} ainda sem responsável` : ''}`;

// "Limite de cada um": os pontos da semana contra o limite, maior ocupação primeiro; alerta acima de 100%, atenção a partir de 80%.
const n0 = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
export function limites(pessoas: { id: string; nome?: string; pontos: number; limite: number; pct: number }[], nomeDe: (id: string) => string) {
  return pessoas.slice().sort((a, b) => b.pct - a.pct).map((p) => { const nome = (p.nome || nomeDe(p.id) || '').split(' ')[0]; return { id: p.id, nome, texto: `${n0(p.pontos)} / ${p.limite}`, pct: p.pct, tom: p.pct > 100 ? 'perigo' as const : p.pct >= 80 ? 'ajuste' as const : '' as const, dica: `${nome}: ${n0(p.pontos)} de ${p.limite} pontos na semana (${p.pct}%)` }; });
}
