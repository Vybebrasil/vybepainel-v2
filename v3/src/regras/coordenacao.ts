// A visão Coordenação do Hoje (pintarCoordenacao, vybe-mundo.js:885; vybe-mundo-coordenacao.js; inventário
// hoje-criacao-e-coordenacao.md, parte B). As contas (carga e sugestões do Heitor, grade manual, indicadores, resumo)
// são as do sistema atual, copiadas por trecho em coordenacao.gerado.js. Aqui fica a montagem: o time, o conjunto base,
// o limite por dia, o pedido de "Mover" e os números da aba Heitor.
import { criarCoordenacao, type Carga, type ChaveInd, type Grade, type Indicadores, type Membro, type Periodo } from './coordenacao.gerado.js';
import { PAPEL, TIME_DE_CRIACAO, limite, peso } from './criacao.ts';
import { EQUIPES } from './equipes.ts';
import { finalizada, type Peca } from './fila.ts';

const U = criarCoordenacao();
export const { janelaDe, faixaDe, disciplinaDe, resumoTexto, formatoChave, norm, IND, ORDEM_CONTAS, CONTA, NIVEL, ROT, ROT_ABA } = U;
export type { Carga, ChaveInd, Grade, Indicadores, Membro, Periodo };
export type { Celula, Coluna, LinhaDaGrade, PessoaCarga } from './coordenacao.gerado.js';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
export const dm = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : 'sem data');
const curto = (nome: string) => String(nome || '').split(' ')[0];

// O time (timeDeCriacao com papel, disciplina e limite da semana) e o conjunto base: abertas, sem solicitações.
export const timeDaCoordenacao = (pessoas: { id: string; nome: string }[]): Membro[] => TIME_DE_CRIACAO.map((id) => pessoas.find((p) => String(p.id) === id)).filter((p): p is { id: string; nome: string } => Boolean(p))
  .map((p) => ({ id: p.id, nome: p.nome, papel: PAPEL[p.id] || 'Criação', disciplina: (EQUIPES.audiovisual as readonly string[]).includes(p.id) ? 'audiovisual' : 'design', limiteSemana: limite(p) }));
export const baseDaCoordenacao = (pecas: Peca[]) => pecas.filter((d) => !finalizada(d) && d.origem !== 'solicitacao');
const pw = (d: Peca, id: string) => Number(peso(d, { id }) || 1);

export const cargaDoTime = (itens: Peca[], time: Membro[], hoje: string, periodo: Periodo) => U.calcular({ itens, time, hoje, periodo, peso: peso as never });
export const indicadoresDe = (itens: Peca[], time: Membro[], hoje: string) => U.indicadores({ itens, time, hoje });
export const gradeDe = (o: Parameters<typeof U.gradeCalcular>[0]) => U.gradeCalcular(o);

// O limite de peças por dia (manualHtml, :395-401): o da pessoa, senão o padrão da série, senão 5. limite_dia.pessoas usa
// o id de vybe_pessoas (o sujeito da carga); a ficha usa o id do Monday.
export type SerieDoSetor = { limite_dia?: { padrao?: number; pessoas?: Record<string, number> }; carga?: Record<string, { sujeito?: string | number; monday?: string | number }> };
export function limiteDiaDe(S?: SerieDoSetor | null): (id: string) => number {
  return (id) => {
    const L = S?.limite_dia; if (!L) return U.LIMITE_DIA;
    const padrao = Number(L.padrao) > 0 ? Number(L.padrao) : U.LIMITE_DIA;
    const x = Object.values(S?.carga || {}).find((c) => String(c.monday || '') === id || String(c.sujeito) === id);
    return Number(L.pessoas?.[x ? String(x.sujeito) : id]) || padrao;
  };
}

// O PEDIDO DE "MOVER" (montarPedido, :524-540): muda a pessoa e/ou a data da referência ativa; os avisos não barram.
export type Pedido = { id: string; nome: string; de: string; para: string; col: number; campo: 'prazo' | 'veiculacao'; dataDe: string; dataPara: string; avisos: { t: string; r?: boolean }[] };
export function montarPedido(g: Grade, d: Peca, { de, para, col }: { de: string; para: string; col: number }): Pedido | null {
  const campo = g.ref, dataDe = (campo === 'prazo' ? d.prazo_iso : d.veiculacao_iso) || '';
  const dataPara = col >= 0 && g.cols[col] ? g.cols[col].inicio : dataDe;
  const prazo = campo === 'prazo' ? dataPara : d.prazo_iso || '', veic = campo === 'veiculacao' ? dataPara : d.veiculacao_iso || '';
  const avisos: Pedido['avisos'] = [];
  if (dataPara !== dataDe && campo === 'veiculacao') avisos.push({ t: 'Data do cliente' });
  if (dataPara !== dataDe && prazo && veic && prazo > veic) avisos.push({ t: 'Prazo depois da veiculação' });
  else if (dataPara !== dataDe && prazo && veic) { const folga = Math.round((new Date(`${veic}T12:00:00`).getTime() - new Date(`${prazo}T12:00:00`).getTime()) / 864e5); if (folga < 7) avisos.push({ t: `${plural(folga, 'dia', 'dias')} antes do ar` }); }
  const linha = g.todas.find((l) => l.id === para), cel = linha && col >= 0 ? linha.celulas[col] : null;
  if (cel && (para !== de || dataPara !== dataDe)) { const depois = cel.n + 1; if (depois > cel.limite) avisos.push({ t: `Passa do limite: ${depois}/${cel.limite}`, r: true }); }
  if (linha && para !== de && linha.disciplina !== disciplinaDe(d)) avisos.push({ t: 'Fora da disciplina' });
  if (para === de && dataPara === dataDe) return null;
  return { id: d.id, nome: String(d.nome || 'Peça').trim(), de, para, col, campo, dataDe, dataPara, avisos };
}
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const DOW_CURTO = DIAS;
export const diaDaSemana = (iso: string) => DIAS[new Date(`${iso}T12:00:00`).getDay()];
// "Peça: Passar para X e mudar o prazo para qui 11/12?"
export function perguntaDoPedido(p: Pedido, nome: (id: string) => string): string {
  const partes = [p.para !== p.de ? (p.para ? `passar para ${curto(nome(p.para))}` : '') : '', p.dataPara !== p.dataDe ? `mudar ${p.campo === 'prazo' ? 'o prazo' : 'a veiculação'} para ${diaDaSemana(p.dataPara)} ${dm(p.dataPara)}` : ''].filter(Boolean).join(' e ');
  return `${partes.charAt(0).toUpperCase()}${partes.slice(1)}?`;
}
// Os novos responsáveis: sai quem passa (se houver), entra quem recebe.
export const responsaveisDepois = (d: Peca, de: string, para: string) => [...new Set([...d.responsavel_ids.map(String).filter((i) => i !== de), para].filter(Boolean))];
export const fraseDoDesfazer = (p: Pedido, feito: { pessoa: boolean; data: boolean }, nome: (id: string) => string) =>
  `${p.nome}: ${[feito.pessoa ? `com ${curto(nome(p.para)) || 'a pessoa'}` : '', feito.data ? `${p.campo === 'prazo' ? 'prazo' : 'veiculação'} ${dm(p.dataPara)}` : ''].filter(Boolean).join(' · ')}`;

// A ABA HEITOR (html, :161-244): o "depois" de cada pessoa, os quatro números, a faixa e o lote.
export function heitor(r: Carga, L: Indicadores['listas'], nome: (id: string) => string) {
  const depois: Record<string, number> = Object.fromEntries(r.pessoas.map((p) => [p.id, p.pontos]));
  for (const x of r.semDono) if (x.sugerido) depois[x.sugerido] += pw(x.d, x.sugerido);
  for (const t of r.trocas) { depois[t.de] -= pw(t.d, t.de); depois[t.para] += pw(t.d, t.para); }
  const pctDepois = (id: string) => { const p = r.pessoas.find((x) => x.id === id)!; return Math.round((depois[id] / p.limite) * 100); };
  const acima = r.pessoas.filter((p) => p.pct > 100).sort((a, b) => b.pct - a.pct);
  const totPontos = r.pessoas.reduce((s, p) => s + p.pontos, 0), totLimite = r.pessoas.reduce((s, p) => s + p.limite, 0), pctTime = totLimite ? Math.round((totPontos / totLimite) * 100) : 0;
  const porDisc = () => { const m: Record<string, number> = {}; for (const x of r.semDono) m[x.disciplina] = (m[x.disciplina] || 0) + 1; return Object.entries(m).map(([k, n]) => `${n} ${k === 'audiovisual' ? 'motion' : k}`).join(' · '); };
  const todosDentro = r.pessoas.every((p) => pctDepois(p.id) <= 100);
  // O que pede ação agora, na ordem atrasadas → no ar hoje → para aprovação (manualHtml, :519).
  const prio: [string, ChaveInd, string][] = [];
  if (L.atrasadas.length) prio.push([plural(L.atrasadas.length, 'atrasada', 'atrasadas'), 'atrasadas', 'Ver atrasadas']);
  if (L.hoje.length) prio.push([`${L.hoje.length} no ar hoje`, 'hoje', 'Ver hoje']);
  if (L.aprovar.length) prio.push([`${L.aprovar.length} para aprovar`, 'aprovar', 'Aprovar']);
  const apoio = [acima.length ? `${acima.slice(0, 2).map((p) => curto(nome(p.id))).join(' e ')} acima do limite` : 'Ninguém acima do limite', r.semDono.length ? `${r.semDono.length} sem ninguém` : ''].filter(Boolean).join(' · ');
  const s1 = r.semDono.find((x) => x.sugerido), t1 = r.trocas[0];
  const resumo = [r.semDono.length ? `${r.semDono.length} sem ninguém` : '', r.trocas.length ? plural(r.trocas.length, 'troca', 'trocas') : '', acima.length ? `${acima.length} acima do limite` : ''].filter(Boolean).join(' · ') || 'nada a sugerir';
  return {
    depois, pctDepois, acima, totPontos, totLimite, pctTime, prio, apoio, resumo,
    primeira: s1 ? { chave: `atribuir:${s1.d.id}:${s1.sugerido}`, rotulo: 'Atribuir a 1ª' } : t1 ? { chave: `trocar:${t1.d.id}:${t1.de}:${t1.para}`, rotulo: 'Passar a 1ª' } : null,
    numeros: {
      semNinguem: { n: r.semDono.length, sub: r.semDono.length ? porDisc() : 'todas com alguém' },
      acima: { n: acima.length, total: r.pessoas.length, sub: acima[0] ? `${curto(nome(acima[0].id))} ${acima[0].pontos} / ${acima[0].limite} · ${acima[0].pct}%` : 'ninguém' },
      carga: { pct: pctTime, sub: `${totPontos} / ${totLimite} pontos` },
      trocas: { n: r.trocas.length, sub: r.trocas.length || r.semDono.length ? `depois: ${todosDentro ? 'todos ≤ 100%' : 'ainda acima'}` : 'nada a trocar', bom: Boolean(r.trocas.length && todosDentro) },
    },
    frases: U.frasesDoHeitor(r, nome).replace(/<[^>]+>/g, ''),
  };
}
export const pesoDe = pw;
// As chaves do lote e de cada confirmação. O id da peça pode ter ":" ("vybe:123"): as pessoas são as últimas partes.
export const chavesDoLote = (r: Carga) => [...r.semDono.filter((x) => x.sugerido).map((x) => `atribuir:${x.d.id}:${x.sugerido}`), ...r.trocas.map((t) => `trocar:${t.d.id}:${t.de}:${t.para}`)];
export function partesDaChave(chave: string): { tipo: 'atribuir' | 'trocar'; id: string; de: string; para: string } {
  const partes = chave.split(':'), tipo = partes[0] as 'atribuir' | 'trocar', n = tipo === 'trocar' ? 2 : 1, [a, b] = partes.slice(-n);
  return { tipo, id: partes.slice(1, -n).join(':'), de: tipo === 'trocar' ? a : '', para: tipo === 'atribuir' ? a : b };
}
export function perguntaDoLoteHeitor(chaves: string[]): string {
  const na = chaves.filter((c) => c.startsWith('atribuir')).length, nt = chaves.length - na;
  const frase = [na ? `atribuir ${plural(na, 'peça', 'peças')}` : '', nt ? `fazer ${plural(nt, 'troca', 'trocas')}` : ''].filter(Boolean).join(' e ');
  return `${frase.charAt(0).toUpperCase()}${frase.slice(1)}, uma por vez?`;
}
// A linha da carga do time (linhaCarga, :144-159): o acumulado por dia das peças distintas contra o limite; as atrasadas
// contam no primeiro dia da janela. No período Hoje não há gráfico.
export function serieDaCarga(r: Carga, hoje: string): { dias: string[]; serie: number[]; limite: number; ateHoje: number } | null {
  if (r.periodo === 'dia') return null;
  const dias: string[] = []; for (let d = r.inicio; d <= r.fim; d = somar(d, 1)) dias.push(d);
  const limiteTotal = r.pessoas.reduce((s, p) => s + p.limite, 0), doTime = new Set(r.pessoas.map((p) => p.id));
  const pts = (d: Peca) => U.idsDe(d).filter((i) => doTime.has(i)).reduce((s, id) => s + pw(d, id), 0);
  const unicas = [...new Map(r.pessoas.flatMap((p) => p.pecas).map((d) => [d.id, d])).values()], data = (d: Peca) => d.veiculacao_iso || d.prazo_iso || '';
  let ac = 0; const serie = dias.map((dia) => { ac += unicas.filter((d) => (data(d) < r.inicio ? r.inicio : data(d)) === dia).reduce((s, d) => s + pts(d), 0); return ac; });
  return { dias, serie, limite: limiteTotal, ateHoje: Math.max(1, dias.filter((d) => d <= hoje).length) };
}
const somar = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const somarDia = somar;
export const linhaCargaDoSistemaAtual = (r: Carga, itens: Peca[], hoje: string) => U.linhaCarga(r, itens, peso as never, hoje);
// A faixa do período mostrado na grade ("08/12 a 14/12", "seg 08/12", "dezembro 2026").
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function faixaDaGrade(g: Grade): string {
  if (g.periodo === 'dia') return `${diaDaSemana(g.cols[0].inicio)} ${dm(g.cols[0].inicio)}`;
  if (g.periodo === 'mes') { const meio = g.cols.find((c) => !c.fora) || g.cols[0]; return `${MESES_LONGOS[Number(meio.inicio.slice(5, 7)) - 1]} ${meio.inicio.slice(0, 4)}`; }
  const seg = janelaDe('semana', g.cols[0].inicio).inicio;
  return `${dm(seg)} a ${dm(somar(seg, 6))}`;
}
