// A fila de Minhas tarefas: as mesmas regras de desenharHoje/minhaFila (vybe-mundo.js) e focusOwnItems (vybe-foco.js),
// item a item do inventário v3/inventario/hoje-minhas-tarefas.md (§2). A data do cliente (veiculação) manda.
// Módulo puro: recebe as peças e o dia, devolve conjuntos e números. tests/v3-fila.test.mjs cobra cada regra.
import { VybeDono } from './dono.ts';

export type Peca = {
  id: string; nome: string; cliente: string; clientes: string[]; formato: string; grupo: string; grupo_id?: string;
  status: string; status_chave: string; status_color: string;
  prazo_iso: string; veiculacao_iso: string; responsavel_ids: string[]; responsaveis: string[];
  tem_briefing: boolean | null; origem: 'conteudo' | 'solicitacao'; status_updated_at?: string; criado_em?: string;
  // null = ainda não se sabe (a lista não trouxe); '' = sabe-se que não tem.
  material_bruto?: string | null; captacao?: string; captacao_chave?: string;
  // Só a tela Demandas usa: a conclusão sem o recuo para o prazo, a prioridade, as tarefas e o cadastro.
  conclusao_iso?: string; prioridade?: string; prioridade_chave?: string; tarefas?: number; tarefas_feitas?: number; cadastrado_por?: string; status_indice?: number;
};
export type Situacao = 'concluida' | 'atrasada' | 'aprovar' | 'ajuste' | 'hoje' | 'briefing' | 'pronta' | 'fazer';
export type Entrada = { d: Peca; ref: string; sit: Situacao; quem: string[] };

export const somarDias = (iso: string, n: number) => { const [a, m, d] = iso.split('-').map(Number); const x = new Date(a, m - 1, d + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
// Em Demandas, "Aprovado" também fecha a solicitação (o status é final no banco, e a tela atual trata assim).
export const finalizada = (d: Peca) => VybeDono.util.finalizado(d.status) || (d.origem === 'solicitacao' && /^aprovad[oa]$/i.test((d.status || '').trim()));

// §2.2 situacaoDaPeca (vybe-mundo.js:54): a primeira regra que casar.
export function situacaoDaPeca(d: Peca, hoje: string): Situacao {
  const s = d.status || '';
  if (!/agendad|para agendar/i.test(s) && finalizada(d)) return 'concluida';
  if (VybeDono.util.situacaoDaPeca(d, { hoje }).atrasada) return 'atrasada';
  if (/aprova/i.test(s)) return 'aprovar';
  if (/altera|ajuste|corre/i.test(s)) return 'ajuste';
  if (d.veiculacao_iso === hoje || d.prazo_iso === hoje) return 'hoje';
  if (/falta (briefing|info)|sem briefing|ag\. info/i.test(s)) return 'briefing';
  if (/agendad|para agendar|aprovado|pronta/i.test(s)) return 'pronta';
  return 'fazer';
}

// §2.1 focusOwnItems + minhaFila: a pessoa está em responsavel_ids e a peça não está finalizada. Peça de duas pessoas
// do dia aparece uma vez, com os dois nomes.
export function minhaFila(pecas: Peca[], pessoas: { id: string; nome: string }[], hoje: string): Entrada[] {
  const ids = new Set(pessoas.map((p) => String(p.id)));
  const out: Entrada[] = [];
  for (const d of pecas) {
    const donos = d.responsavel_ids.filter((r) => ids.has(String(r)));
    if (!donos.length || finalizada(d)) continue;
    out.push({ d, ref: d.prazo_iso, sit: situacaoDaPeca(d, hoje), quem: donos.map((r) => (pessoas.find((p) => String(p.id) === String(r))?.nome || '').split(' ')[0]).filter(Boolean) });
  }
  return out.sort((a, b) => (a.ref || '9999').localeCompare(b.ref || '9999'));
}

const veic = (x: Entrada) => x.d.veiculacao_iso;
export const dataDe = (x: Entrada) => veic(x) || x.ref;
// "Prazo desatualizado": o prazo interno já passou, mas a veiculação ainda vem (vybe-mundo.js:846).
export const desatualizada = (x: Entrada, hoje: string) => Boolean(x.d.prazo_iso) && x.d.prazo_iso < hoje && Boolean(veic(x)) && veic(x) >= hoje;
// §2.5 chaveDaFila: primeiro o que furou a data do cliente, depois por veiculação (sem ela, o prazo; sem nada, no fim).
export const chaveDaFila = (x: Entrada, hoje: string) => (veic(x) && veic(x) < hoje ? '0' : '1') + (veic(x) || x.d.prazo_iso || '9999');

// §2.5 pesoNoGuia (vybe-mundo.js:849): a ordem do guia e do "Começar".
export function pesoNoGuia(x: Entrada, hoje: string): number {
  const s = x.d.status || '', aprov = /aprova/i.test(s);
  if (x.sit === 'atrasada' && veic(x) && veic(x) < hoje) return 0;
  if (x.sit === 'atrasada' && !desatualizada(x, hoje)) return 1;
  if (veic(x) === hoje || (x.d.prazo_iso === hoje && !aprov)) return 2;
  if (/altera|ajuste|corre/i.test(s)) return 3;
  if (aprov) return 4;
  if (veic(x) === somarDias(hoje, 1)) return 5;
  return 6;
}
export const diaMes = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const quando = (iso: string, hoje: string) => (iso === hoje ? 'hoje' : diaMes(iso));
// §2.5 motivoNoGuia (vybe-mundo.js:856).
export function motivoNoGuia(x: Entrada, hoje: string): string {
  const p = pesoNoGuia(x, hoje), v = veic(x), pz = x.d.prazo_iso;
  if (p === 0) return `Furou a data do cliente (ia ao ar ${diaMes(v)})`;
  if (p === 1) return `Prazo venceu em ${diaMes(pz)}${v ? ` · vai ao ar ${quando(v, hoje)}` : ''}`;
  if (p === 2) return v === hoje ? 'Vai ao ar hoje' : `Prazo hoje${v ? ` · vai ao ar ${diaMes(v)}` : ''}`;
  if (p === 3) return 'Pediram ajuste: devolva antes de começar outra';
  if (p === 4) return 'Esperando aprovação';
  if (p === 5) return 'Vai ao ar amanhã';
  return v ? `Vai ao ar ${diaMes(v)}` : 'Sem data do cliente';
}
export const passosDoGuia = (itens: Entrada[], hoje: string) => [...itens].sort((a, b) => pesoNoGuia(a, hoje) - pesoNoGuia(b, hoje) || chaveDaFila(a, hoje).localeCompare(chaveDaFila(b, hoje)));

// §2.5 rankStatus (vybe-mundo.js:2243): a ordem dos grupos em "Por status".
export function rankStatus(st: string): number {
  return /altera|ajuste|corre/i.test(st) ? 0 : /aprova/i.test(st) ? 1 : /andamento|produ/i.test(st) ? 2 : /pode fazer/i.test(st) ? 3
    : /a fazer|fazer/i.test(st) ? 4 : /info|briefing|cliente/i.test(st) ? 5 : /agend|pronta|aprovado/i.test(st) ? 7 : 6;
}
// §2.9 etapaDe (vybe-mundo.js:2345): 0 Briefing · 1 Texto · 2 Arte · 3 Aprovação · 4 Publicar · 5 tudo feito.
export const ETAPAS = ['Briefing', 'Texto', 'Arte', 'Aprovação', 'Publicar'] as const;
export function etapaDe(d: Peca): number {
  const s = d.status || '';
  if (finalizada(d)) return 5;
  if (/agend|aprovad|pronta/i.test(s)) return 4;
  if (/aprova/i.test(s)) return 3;
  if (/andamento|produ|altera|ajuste|corre/i.test(s)) return 2;
  if (d.tem_briefing === false || /briefing|info/i.test(s)) return 0;
  return 1;
}
// Grupo da linha no desenho A: peso do guia ≤ 2 → Agora; ≤ 4 → Depois; senão Em seguida (vybe-mundo.js:2329).
export const quandoFazer = (x: Entrada, hoje: string) => (x.sit === 'concluida' ? 'Feita' : pesoNoGuia(x, hoje) <= 2 ? 'Agora' : pesoNoGuia(x, hoje) <= 4 ? 'Depois' : 'Em seguida');

export const HOJE_MINIMO = 5;
export type Filtro = 'hoje' | 'semana' | 'todas' | 'atrasadas' | 'feitas';
export type Dia = ReturnType<typeof montarDia>;

// §2.3 e §2.4: todos os conjuntos e números da tela, de uma vez.
export function montarDia(pecas: Peca[], pessoas: { id: string; nome: string }[], hoje: string) {
  const fila = minhaFila(pecas, pessoas, hoje);
  const abertas = fila.filter((x) => x.sit !== 'concluida');
  const naFila = [...abertas].sort((a, b) => chaveDaFila(a, hoje).localeCompare(chaveDaFila(b, hoje)));
  const iniSem = VybeDono.util.inicioDaSemana(hoje), fimSem = somarDias(iniSem, 6), amanhaIso = somarDias(hoje, 1);
  const prazoDe = (x: Entrada) => x.d.prazo_iso;
  const ehDoDia = (x: Entrada, dia: string) => dataDe(x) === dia || prazoDe(x) === dia;
  const atrasadas = naFila.filter((x) => x.sit === 'atrasada' && !desatualizada(x, hoje));
  const naAtrasada = new Set(atrasadas);
  const deHoje = naFila.filter((x) => !naAtrasada.has(x) && ehDoDia(x, hoje));
  const hojeP = [...atrasadas, ...deHoje], noHoje = new Set(hojeP);
  const semana = naFila.filter((x) => noHoje.has(x) || (dataDe(x) && dataDe(x) <= fimSem) || (prazoDe(x) && prazoDe(x) <= fimSem));
  const ids = new Set(pessoas.map((p) => String(p.id)));
  const feitas: Entrada[] = pecas
    .filter((d) => { const ref = d.veiculacao_iso || d.prazo_iso; return ref >= iniSem && ref <= fimSem && finalizada(d) && d.responsavel_ids.some((r) => ids.has(String(r))); })
    .map((d) => ({ d, ref: d.veiculacao_iso || d.prazo_iso, sit: 'concluida' as const, quem: [] }));
  const feitasHoje = feitas.filter((x) => x.ref === hoje).length;
  const amanha = abertas.filter((x) => x.sit !== 'atrasada' && !ehDoDia(x, hoje) && ehDoDia(x, amanhaIso));
  const maisAntiga = atrasadas.map(dataDe).filter(Boolean).sort()[0] || '';
  // O Hoje nunca fica vazio: completa até 5 com as próximas que não esperam aprovação nem cliente. Só a LISTA cresce.
  const adiantar = hojeP.length < HOJE_MINIMO ? naFila.filter((x) => !noHoje.has(x) && !/aprova|aguard|cliente/i.test(x.d.status)).slice(0, HOJE_MINIMO - hojeP.length) : [];
  const listas: Record<Filtro, Entrada[]> = { hoje: [...hojeP, ...adiantar], semana, todas: naFila, atrasadas, feitas };
  const contagens: Record<Filtro, number> = { hoje: hojeP.length, semana: semana.length, todas: naFila.length, atrasadas: atrasadas.length, feitas: feitas.length };
  return {
    hoje, fila, abertas, naFila, atrasadas, deHoje, hojeP, semana, feitas, feitasHoje, amanha, maisAntiga, adiantar, listas, contagens,
    daSemana: feitas.length + semana.length, desatualizadas: abertas.filter((x) => desatualizada(x, hoje)), guia: passosDoGuia(abertas, hoje),
  };
}

// §2.6 busca: o termo, em minúsculas, dentro de "título primeiro-cliente status".
export const bate = (x: Entrada, termo: string) => !termo || `${x.d.nome} ${x.d.cliente} ${x.d.status}`.toLowerCase().includes(termo.toLowerCase());
// semGrito (vybe-mundo.js:611): TÍTULO TODO EM MAIÚSCULAS vira capitalizado.
export const semGrito = (t: string) => (t && t === t.toUpperCase() && /[A-ZÀ-Ý]{4}/.test(t) ? t.toLowerCase().replace(/(^|[\s·\-–(])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase()) : t);
// Grupo do cabeçalho da lista sem "Por status" (vybe-mundo.js:2375).
export function grupoDe(x: Entrada, dia: Dia): string {
  if (x.sit === 'concluida') return 'Feitas';
  if (dia.atrasadas.includes(x)) return 'Atrasadas';
  if (dia.deHoje.includes(x)) return 'Hoje';
  if (dia.amanha.includes(x)) return 'Amanhã';
  return 'Depois';
}

// O SEGUNDO DESENHO de Minhas tarefas (o módulo que abre pelo menu; vybe-mundo.js:2407): "só a fila em uma folha".
// O grupo de cada linha sai do peso do guia e da data; a folha segue os grupos nesta ordem e, dentro de cada um, a ordem do guia.
export const GRUPOS_DA_FOLHA = ['Atrasou', 'Hoje', 'Ajuste', 'Aguarda', 'Amanhã', 'Semana', 'Depois', 'Sem data', 'Feita'] as const;
export function grupoDaFolha(x: Entrada, hoje: string): [string, '' | 'perigo' | 'ajuste' | 'pronto'] {
  if (x.sit === 'concluida') return ['Feita', 'pronto'];
  const p = pesoNoGuia(x, hoje), v = dataDe(x), fimSem = somarDias(VybeDono.util.inicioDaSemana(hoje), 6);
  return p <= 1 ? ['Atrasou', 'perigo'] : p === 2 || v === hoje ? ['Hoje', 'ajuste'] : p === 3 ? ['Ajuste', 'ajuste'] : p === 4 ? ['Aguarda', '']
    : !v ? ['Sem data', ''] : v === somarDias(hoje, 1) ? ['Amanhã', ''] : v <= fimSem ? ['Semana', ''] : ['Depois', ''];
}
export function naOrdemDaFolha(lista: Entrada[], guia: Entrada[], hoje: string): Entrada[] {
  const pos = new Map(guia.map((x, i) => [x.d.id, i]));
  const chave = (x: Entrada) => GRUPOS_DA_FOLHA.indexOf(grupoDaFolha(x, hoje)[0] as (typeof GRUPOS_DA_FOLHA)[number]) * 1e6 + (pos.get(x.d.id) ?? 999999);
  return [...lista].sort((a, b) => chave(a) - chave(b));
}
// O título sem o formato na frente ("Card - Dia do cliente" com formato Card vira "Dia do cliente").
export function semFormato(d: Pick<Peca, 'nome' | 'formato'>): string {
  const t = semGrito(d.nome), f = String(d.formato || '').trim().replace(/^[—–-]+$/, '');
  const r = f && t.toLowerCase().startsWith(f.toLowerCase()) ? t.slice(f.length).replace(/^[\s\-–:·|]+/, '') : '';
  return r || t;
}
// As peças que voltaram com ajuste (status de alteração, ajuste ou correção).
export const voltouComAjuste = (x: Entrada) => /altera|ajuste|corre/i.test(x.d.status || '');
