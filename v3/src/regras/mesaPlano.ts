// MESA DE PLANEJAMENTO da Direção de arte ("Organizar agenda"; inventário v3/inventario/mesa-de-planejamento.md;
// vybe-perfis.js:793-1640): quem está na mesa, os cinco filtros, as quatro ordens, a margem do Prazo de Ouro, o gráfico
// de prazos e veiculações por dia e a proposta de "Arrumar a agenda". Módulo puro.
import { somarDias, type Peca } from './fila.ts';
import * as R from './radar.ts';

const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const data = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
const paraIso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const br = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
export const OURO = 7, CARGA_IDEAL = 5;
export const folga = (prazo: string, veic: string) => Math.round((data(veic).getTime() - data(prazo).getTime()) / 86400000);

// ── Quem está na mesa (daIndividualPlanningAllItems, :846): a união das agendas, sem repetir a peça de dois donos.
export const pecasDaMesa = (todas: Peca[], ids: string[]) => [...new Map(ids.flatMap((id) => R.daPessoa(todas, id)).map((d) => [d.id, d])).values()];
// Somar ou tirar alguém; a última pessoa nunca sai (daPlanningEscolherPessoa, :873).
export const alternarPessoa = (ids: string[], id: string) => (ids.includes(id) ? (ids.length > 1 ? ids.filter((x) => x !== id) : ids) : [...ids, id]);
export const dicaDaFicha = (nome: string, naMesa: boolean, sozinha: boolean) => (!naMesa ? `Clique para somar ${nome} à mesa` : sozinha ? 'Única agenda na mesa — some outra para comparar' : `Clique para tirar ${nome} da mesa`);
export function cabeca(time: R.Pessoa[], ids: string[]) {
  const gente = time.filter((u) => ids.includes(u.id));
  return gente.length === 1 ? { titulo: gente[0].nome, sub: `Mesa de planejamento · ${R.papelDe(gente[0].id)}` } : { titulo: gente.map((u) => R.primeiro(u.nome)).join(' + '), sub: 'Mesa de planejamento · agendas somadas, sem repetir a peça de dono compartilhado' };
}

// ── A margem do Prazo de Ouro (daIndividualPlanningGoldenState, :1149; a linha, :1227).
export type Margem = { tipo: 'pending' | 'ok' | 'slack' | 'risk' | 'venceu'; texto: string; dica: string };
export function margem(d: Pick<Peca, 'prazo_iso' | 'veiculacao_iso'>, hoje: string): Margem {
  const p = d.prazo_iso, v = d.veiculacao_iso;
  const base: Margem = !v ? { tipo: 'pending', texto: 'Sem veiculação', dica: 'Defina a veiculação para validar a margem.' } : !p ? { tipo: 'pending', texto: 'SEM PRAZO', dica: `Padrão sugerido: ${br(somarDias(v, -OURO))}.` }
    : (() => { const g = folga(p, v); return g === OURO ? { tipo: 'ok' as const, texto: '7 dias', dica: 'Prazo de Ouro protegido.' } : g > OURO ? { tipo: 'slack' as const, texto: `+${pl(g - OURO, 'dia', 'dias')} de folga`, dica: `Antecedência de ${g} dias até a veiculação.` }
      : { tipo: 'risk' as const, texto: `${pl(OURO - g, 'dia', 'dias')} abaixo`, dica: `Antecedência de ${Math.max(0, g)} dias · ideal ${br(somarDias(v, -OURO))}.` }; })();
  return p && p < hoje ? { ...base, tipo: 'venceu', texto: 'Prazo venceu' } : base;
}
const abaixo = (d: Peca) => Boolean(d.prazo_iso && d.veiculacao_iso) && folga(d.prazo_iso, d.veiculacao_iso) < OURO;

// ── Filtrar e ordenar (daPlanningItemMatchesFilter, :890; daPlanningSortItems, :891).
export type Filtro = 'all' | 'atrasados' | 'fora7' | 'proximos7' | 'semveic';
export const FILTROS: [Filtro, string][] = [['all', 'Todos'], ['atrasados', 'Atrasos'], ['fora7', 'Abaixo de 7 dias'], ['proximos7', 'Próximos 7 dias'], ['semveic', 'Sem veiculação']];
export const passa = (d: Peca, f: Filtro, hoje: string) => (f === 'all' ? true : f === 'atrasados' ? Boolean(d.prazo_iso) && d.prazo_iso < hoje : f === 'fora7' ? abaixo(d) : f === 'proximos7' ? Boolean(d.veiculacao_iso) && d.veiculacao_iso >= hoje && d.veiculacao_iso <= somarDias(hoje, 7) : !d.veiculacao_iso);
export type Ordem = 'veiculacao' | 'prazo' | 'margem' | 'cliente';
export const ORDENS: [Ordem, string][] = [['veiculacao', 'Veiculação'], ['prazo', 'Prazo'], ['margem', 'Menor margem'], ['cliente', 'Cliente']];
const FIM = '9999-12-31';
export function ordenar(l: Peca[], ordem: Ordem, inverso: boolean, pontos: (d: Peca) => number = () => 0): Peca[] {
  const v = (d: Peca) => d.veiculacao_iso || FIM, p = (d: Peca) => d.prazo_iso || FIM, m = (d: Peca) => (d.prazo_iso && d.veiculacao_iso ? folga(d.prazo_iso, d.veiculacao_iso) : 999999);
  const cmp = (a: Peca, b: Peca) => (ordem === 'veiculacao' ? v(a).localeCompare(v(b)) || p(a).localeCompare(p(b)) || pontos(b) - pontos(a) : ordem === 'prazo' ? p(a).localeCompare(p(b)) || v(a).localeCompare(v(b))
    : ordem === 'margem' ? m(a) - m(b) || v(a).localeCompare(v(b)) || p(a).localeCompare(p(b)) : (a.cliente || '').localeCompare(b.cliente || '', 'pt-BR') || v(a).localeCompare(v(b)));
  return [...l].sort((a, b) => (inverso ? -cmp(a, b) : cmp(a, b)));
}
// Clicar no critério ativo inverte; trocar de critério volta ao crescente (daPlanningSetSort, :1125).
export const trocarOrdem = (atual: { ordem: Ordem; inverso: boolean }, nova: Ordem) => (atual.ordem === nova ? { ordem: nova, inverso: !atual.inverso } : { ordem: nova, inverso: false });
export const dicaDaOrdem = (rotulo: string, ativa: boolean, inverso: boolean) => `Ordenar por ${rotulo}${ativa ? ` — hoje: ${inverso ? 'maior para menor' : 'menor para maior'}` : ''}`;
// O dia clicado no gráfico deixa quem tem prazo ou veiculação nele (daPlanningItensDaLista, :898).
export const doDia = (l: Peca[], dia: string) => (dia ? l.filter((d) => d.prazo_iso === dia || d.veiculacao_iso === dia) : l);
export const VAZIO = { dia: 'Nenhuma demanda com prazo ou veiculação neste dia.', filtro: 'Nenhuma demanda nesta visão. Ajuste os filtros para ver as demais.' };

// ── O gráfico (daPlanningGraficoHtml, :1385): prazos e veiculações por dia, sobre as peças já filtradas.
export type Periodo = 'semana' | 'mes';
const MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export function diasDoPeriodo(periodo: Periodo, n: number, hoje: string): string[] {
  if (periodo === 'semana') { const d = data(hoje).getDay(), seg = somarDias(hoje, (d === 0 ? -6 : 1 - d) + n * 7); return Array.from({ length: 7 }, (_, i) => somarDias(seg, i)); }
  const h = data(hoje), a = new Date(h.getFullYear(), h.getMonth() + n, 1), fim = new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate();
  return Array.from({ length: fim }, (_, i) => paraIso(new Date(a.getFullYear(), a.getMonth(), i + 1)));
}
export const rotuloDoPeriodo = (periodo: Periodo, dias: string[]) => (periodo === 'mes' ? `${MES[data(dias[0]).getMonth()]} de ${dias[0].slice(0, 4)}` : `${R.diaMes(dias[0])} a ${R.diaMes(dias[dias.length - 1])}`);
export const andar = (periodo: Periodo, passo: number) => (periodo === 'semana' ? (passo < 0 ? 'Semana anterior' : 'Próxima semana') : passo < 0 ? 'Mês anterior' : 'Próximo mês');
export function grafico(l: Peca[], periodo: Periodo, n: number, hoje: string, escolhido: string) {
  const dias = diasDoPeriodo(periodo, n, hoje), W = 1000, H = 120, passo = W / dias.length;
  const pontos = dias.map((dia, k) => { const p = l.filter((d) => d.prazo_iso === dia).length, v = l.filter((d) => d.veiculacao_iso === dia).length, sem = data(dia).getDay(), resumo = `${R.diaCurto(dia)} · ${p} de prazo · ${v} de veiculação`;
    return { dia, p, v, x: (k + 0.5) * passo, fds: sem === 0 || sem === 6, hoje: dia === hoje, escolhido: dia === escolhido, resumo, dica: `${resumo}. Clique para ver ${dia === escolhido ? 'todos os dias' : 'só este dia'}`,
      rotulo: periodo === 'semana' ? R.diaCurto(dia) : k === 0 || dia === hoje || (k + 1) % 5 === 0 ? String(Number(dia.slice(8, 10))) : '' }; });
  const teto = Math.ceil(Math.max(6, ...pontos.map((x) => Math.max(x.p, x.v))) / 2) * 2, y = (v: number) => H - (v / teto) * H;
  const linha = (campo: 'p' | 'v') => pontos.map((x, k) => `${k ? 'L' : 'M'}${x.x.toFixed(1)} ${y(x[campo]).toFixed(1)}`).join(' ');
  return { dias, pontos, teto, W, H, rotulo: rotuloDoPeriodo(periodo, dias), prazo: linha('p'), veic: linha('v'), yIdeal: y(CARGA_IDEAL), yMeio: y(teto / 2), xHoje: pontos.find((x) => x.hoje)?.x ?? null, y };
}
// As etiquetas ao lado da legenda: só as que têm valor; cada uma liga um filtro.
export function etiquetas(l: Peca[], hoje: string): { texto: string; filtro: Filtro; tom: 'perigo' | 'alerta' }[] {
  const venc = l.filter((d) => d.prazo_iso && d.prazo_iso < hoje).length, ab = l.filter(abaixo).length, sem = l.filter((d) => !d.veiculacao_iso).length;
  return [venc ? { texto: pl(venc, 'prazo venceu', 'prazos venceram'), filtro: 'atrasados' as const, tom: 'perigo' as const } : null, ab ? { texto: `${ab} abaixo do padrão`, filtro: 'fora7' as const, tom: 'alerta' as const } : null, sem ? { texto: `${sem} sem veiculação`, filtro: 'semveic' as const, tom: 'alerta' as const } : null].filter((x): x is NonNullable<typeof x> => Boolean(x));
}
export const LEGENDA = ['Prazo', 'Veiculação', `Carga ideal · ${CARGA_IDEAL}/dia`];

// ── "Arrumar a agenda" (proporAgenda, :1294): por pessoa, as peças com veiculação em fila por quem vai ao ar primeiro,
// cinco por dia útil a partir de hoje, e o prazo nunca depois do ar. A peça de dois donos entra só na fila do primeiro
// (no sistema atual entrava nas duas e saíam duas propostas para a mesma peça).
export type Proposta = { id: string; nome: string; cliente: string; de: string; para: string; veiculacao: string; motivo: string };
const util = (dia: string) => { let x = dia; while ([0, 6].includes(data(x).getDay())) x = somarDias(x, 1); return x; };
export function proporAgenda(porPessoa: Peca[][], hoje: string): { propostas: Proposta[]; semVeiculacao: number } {
  const vistas = new Set<string>(), propostas: Proposta[] = []; let semVeiculacao = 0;
  for (const itens of porPessoa) {
    const dela = itens.filter((d) => !vistas.has(d.id)); dela.forEach((d) => vistas.add(d.id));
    semVeiculacao += dela.filter((d) => !d.veiculacao_iso).length;
    const fila = dela.filter((d) => d.veiculacao_iso).sort((a, b) => a.veiculacao_iso.localeCompare(b.veiculacao_iso) || String(a.id).localeCompare(String(b.id)));
    const carga = new Map<string, number>(); let dia = util(hoje);
    for (const d of fila) {
      while ((carga.get(dia) || 0) >= CARGA_IDEAL) dia = util(somarDias(dia, 1));
      const v = d.veiculacao_iso, escolhido = dia > v ? v : dia; carga.set(escolhido, (carga.get(escolhido) || 0) + 1);
      if (d.prazo_iso === escolhido) continue;
      const motivo = !d.prazo_iso ? 'estava sem prazo' : d.prazo_iso < hoje ? 'o prazo já tinha passado' : escolhido === v && dia > v ? 'vai ao ar antes da vez na fila' : escolhido > somarDias(v, -OURO) ? 'entrou na fila do dia · fica abaixo dos 7 dias' : 'para encher o dia de trabalho';
      propostas.push({ id: d.id, nome: d.nome || 'Sem título', cliente: d.cliente || 'Sem cliente', de: d.prazo_iso || '', para: escolhido, veiculacao: v, motivo });
    }
  }
  return { propostas, semVeiculacao };
}
export const ARRUMAR = {
  titulo: 'Arrumar a agenda', sub: `${CARGA_IDEAL} entregas por dia útil, na ordem de quem vai ao ar primeiro · prazo nunca depois do ar`,
  dica: (n: number) => (n ? (n === 1 ? '1 prazo sairia do lugar se a agenda fosse arrumada agora.' : `${n} prazos sairiam do lugar se a agenda fosse arrumada agora.`) : `A agenda já está na ordem de veiculação, ${CARGA_IDEAL} por dia útil.`),
  resumo: (n: number) => (n ? `${n === 1 ? '1 prazo mudaria' : `${n} prazos mudariam`}. Confira antes de aplicar.` : '✓ A agenda já está no padrão. Nenhum prazo precisa mudar.'),
  filtrada: (rotulo: string) => `A fila considera só o filtro “${rotulo}”: as outras peças não ocupam vaga nos dias.`,
  linha: (p: Proposta) => ({ sub: `${p.cliente} · veicula ${br(p.veiculacao)}`, de: p.de ? br(p.de) : 'sem prazo', para: br(p.para) }),
  fora: (n: number) => (n ? [n === 1 ? '1 entrega ficou de fora' : `${n} entregas ficaram de fora`, 'Sem data de veiculação não dá para calcular prazo — estas continuam como estão e precisam de uma data primeiro.'] : null),
  aplicar: (n: number) => (n === 1 ? 'Aplicar 1 prazo' : `Aplicar ${n} prazos`), andamento: (feitos: number, total: number, nome: string) => `${feitos} de ${total} · ${feitos < total ? `gravando ${nome}` : 'concluindo…'}`,
  fim: (ok: number, falhas: number) => (falhas ? `${pl(ok, 'prazo ajustado', 'prazos ajustados')} · ${falhas} não deu` : `✓ ${pl(ok, 'prazo ajustado', 'prazos ajustados')} pela ordem de veiculação`),
};
export const corpoDoPrazo = (p: Proposta) => ({ acao: 'prazo', item: String(p.id), data: p.para });
export const SEM_PESSOA = 'Selecione uma pessoa da célula para abrir o planejamento individual.';
export const selecaoLimpa = (n: number) => `Seleção limpa · ${pl(n, 'demanda desmarcada', 'demandas desmarcadas')}`;
export const contagem = (naLista: number, naMesa: number) => `${naLista} de ${naMesa}`;
