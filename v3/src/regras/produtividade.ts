// RECURSOS HUMANOS › PRODUTIVIDADE (rota `produtividade`; inventário v3/inventario/rh-produtividade-pedidos.md,
// parte 1): o score de 0 a 100 de cada pessoa no mês, as conquistas, o score por semana e, para a gestão (donos e
// quem administra), a posição de cada um, a carga da semana, os pesos e as metas. O score, as frases e as conquistas
// são do servidor (shared/pessoas-calculos.js); aqui fica o que a tela mostra. Acidentes corrigidos (RP-n) no ponto.
import { pl } from './clientes.ts';
import { MESES } from './sazonal.ts';

type Comp = 'prazo' | 'volume' | 'ajustes' | 'atrasos';
export type Pessoa = { id: string; nome: string; cargo?: string; cargoNome?: string; entregues?: number; comData?: number; noPrazo?: number; atrasadas?: number; ajustes?: number | null; metaMes?: number; meta?: number; score?: number | null; componentes?: Partial<Record<string, number | null>>; frases?: string[]; conquistas?: { id: string; titulo: string; texto: string }[]; posicao?: number | null };
export type Resposta = { gestao?: boolean; eu?: { id: string; nome: string }; mes?: string; hoje?: string; componentes?: { id: string; nome: string }[]; detalhe?: Pessoa | null; ranking?: Pessoa[]; pesos?: Record<string, number>; metas?: Record<string, number>; capacidade?: number; cargos?: Record<string, string> };
export type Serie = { score?: Record<string, { pontos?: { dia: string; valor: number | null }[] }> };
export type Carga = { semana?: string; fim?: string; capacidade?: number; carga?: { id: string; nome: string; pecas?: number; atrasadas?: number; etapas?: number; total?: number; pct?: number; nivel?: string }[] };

const n = (x: number | null | undefined) => x || 0, dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`, semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const nomeDoMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1].toLowerCase()} de ${mes.slice(0, 4)}`;
export const outroMes = (mes: string, passo: number) => new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + passo, 1)).toISOString().slice(0, 7);
export const podeAvancar = (mes: string, hoje: string) => outroMes(mes, 1) <= hoje.slice(0, 7);
// "Gestão" é dono ou quem administra (o texto antigo dizia "dos donos").
export const AJUDA = ['O score de 0 a 100 sai das demandas do painel, sem nada para preencher: entregas no prazo (a data do cliente manda), volume do mês contra a meta do cargo, peças que voltaram para ajuste e o que está atrasado na fila.',
  'Cada pessoa vê só o próprio detalhe. A posição de cada um, a carga da semana, os pesos e as metas são dos donos e de quem administra.', 'A carga da semana soma as demandas abertas do painel e as etapas de projeto de cada pessoa contra a capacidade semanal.'];
export const COMO_E_FEITO = 'Sai das demandas do painel, sem nada para preencher: prazo, volume contra a meta do cargo, retrabalho e o que está atrasado.';

// RP-3: a conquista "Mais entregas" compara com o time; quem não é gestão não a vê (o servidor ainda a manda).
export const timeDe = (d: Resposta): Pessoa[] => (d.gestao ? d.ranking || [] : d.detalhe ? [{ ...d.detalhe, conquistas: (d.detalhe.conquistas || []).filter((c) => c.id !== 'destaque') }] : []);
const comScore = (t: Pessoa[]) => t.filter((p) => p.score != null);
export const scoreDoTime = (t: Pessoa[]) => { const c = comScore(t); return c.length ? Math.round(c.reduce((s, p) => s + p.score!, 0) / c.length) : null; };
export const subtitulo = (d: Resposta, mes: string) => { const s = scoreDoTime(timeDe(d)); return `Recursos Humanos · ${nomeDoMes(mes)} · ${d.gestao ? (s == null ? 'ainda sem dado no time' : `score do time ${s}`) : s == null ? 'ainda sem dado no seu mês' : `o seu score é ${s}`}`; };
export const anel = (d: Resposta) => { const t = timeDe(d), s = scoreDoTime(t); return { valor: s, texto: s == null ? '–' : String(s), descricao: s == null ? 'Score sem dado' : `Score ${s} de 100`, legenda: s == null ? 'sem dado' : d.gestao ? `média de ${pl(comScore(t).length, 'pessoa', 'pessoas')}` : 'o seu score', tom: s != null && s < 70 ? 'alerta' : '' }; };

// RP-1: os nomes dizem o que o número mede ("Poucos ajustes" e "Fila sem atraso": 100% é bom). RP-10: no time, cada
// bloco soma os fatos de todos (antes era média de médias: quem entregou 1 peça pesava como quem entregou 30).
const APOIO: Record<Comp, [string, string]> = { prazo: ['a data do cliente manda', 'a data do cliente manda'], volume: ['contra a meta do cargo', 'contra a meta de cada cargo'], ajustes: ['peças que não voltaram para ajuste', 'peças que não voltaram para ajuste'], atrasos: ['o que não está vencido com você', 'o que não está vencido no time'] };
function doTime(t: Pessoa[], id: string): number | null { const s = (f: (p: Pessoa) => number) => t.reduce((a, p) => a + f(p), 0), e = s((p) => n(p.entregues));
  if (id === 'prazo') { const c = s((p) => n(p.comData)); return c ? s((p) => n(p.noPrazo)) / c : null; } if (id === 'volume') { const m = s((p) => n(p.meta)); return m ? s((p) => Math.min(n(p.entregues), n(p.meta))) / m : null; }
  if (id === 'ajustes') return e && t.some((p) => p.ajustes != null) ? Math.max(0, 1 - s((p) => n(p.ajustes)) / e) : null; if (id === 'atrasos') { const a = s((p) => n(p.atrasadas)); return e + a ? 1 - a / (e + a) : null; } return null; }
export function blocos(d: Resposta, mes: string) { const t = timeDe(d), eu = t[0];
  return (d.componentes || []).map((c) => { const v = d.gestao ? doTime(t, c.id) : eu?.componentes?.[c.id] ?? null, p = v == null ? null : Math.round(v * 100);
    return { id: c.id, nome: c.nome, apoio: (APOIO[c.id as Comp] || ['', ''])[d.gestao ? 1 : 0], valor: p == null ? `sem dado em ${nomeDoMes(mes).split(' ')[0]}` : `${p}%${c.id === 'volume' && !d.gestao && n(eu?.meta) > 0 ? ` · ${n(eu?.entregues)} de ${eu!.meta} entregas` : ''}`, tom: p == null ? 'apagado' : p >= 80 ? 'pronto' : p < 60 ? 'alerta' : '' }; }); }

// RP-11: a posição aparece e o nome vai inteiro (dois "Bia" ficavam iguais). A busca ignora acento.
export function linhas(d: Resposta, busca: string) { const b = semAcento(busca.trim()), nomes = Object.fromEntries((d.componentes || []).map((c) => [c.id, c.nome]));
  return timeDe(d).filter((p) => !b || semAcento(p.nome).includes(b)).map((p) => { const meta = n(p.meta), e = n(p.entregues), bateu = meta > 0 && e >= meta, c = p.conquistas || [];
    return { id: p.id, posicao: p.posicao ? `${p.posicao}º` : '–', nome: p.nome, cargo: p.cargoNome || '', iniciais: p.nome.slice(0, 2).toUpperCase(), metas: meta ? `${e}/${meta}` : String(e), tomDasMetas: bateu ? 'pronto' : p.score != null && p.score < 70 ? 'alerta' : '', conquistas: c.length ? String(c.length) : '—', score: p.score == null ? '–' : String(p.score), pct: p.score || 0, tom: p.score != null && p.score < 70 ? 'alerta' : '',
      // RP-2: quem não entregou nada no mês tem score 0 pela conta do servidor; a linha aberta diz o porquê.
      semEntrega: e === 0 && p.score === 0 ? 'Nenhuma entrega no mês: o score 0 vem só do volume contra a meta.' : '',
      comps: Object.keys(nomes).map((id) => { const v = p.componentes?.[id]; return { nome: nomes[id], valor: v == null ? 'sem dado' : `${Math.round(v * 100)}%`, ok: v != null && v >= 0.8 }; }), frases: (p.frases || []).join(' · '), lista: c }; }); }
export const listaVazia = (d: Resposta, busca: string) => (busca.trim() && timeDe(d).length ? 'Ninguém com esse nome. Confira a busca.' : 'Ninguém na equipe ainda. Quem pode entrar no painel aparece aqui.');
export const conquistas = (d: Resposta) => timeDe(d).flatMap((p) => (p.conquistas || []).map((c) => ({ chave: `${p.id}:${c.id}`, iniciais: p.nome.slice(0, 2).toUpperCase(), titulo: c.titulo, texto: `${d.gestao ? `${p.nome} · ` : ''}${c.texto}` })));
export const semConquistas = (mes: string) => `Nenhuma conquista em ${nomeDoMes(mes).split(' ')[0]}. As conquistas saem das entregas; o score não precisa de nada preenchido à mão.`;
export const pedeAtencao = (d: Resposta) => (d.gestao ? comScore(timeDe(d)).filter((p) => p.score! < 70).sort((a, b) => a.score! - b.score!).slice(0, 3).map((p) => ({ id: p.id, texto: `${p.nome} · score ${p.score}${n(p.atrasadas) ? `, ${pl(p.atrasadas!, 'atrasada', 'atrasadas')}` : ''}` })) : []);

// RP-6: com menos de duas semanas no mês escolhido, o gráfico mostra as últimas semanas guardadas e DIZ isso, com a
// data de cada segunda-feira (antes saía "sem 1…sem 6" sob o nome do mês). A linha de referência é a média do mês anterior.
export function semanas(s: Serie | undefined, d: Resposta, mes: string) { const pontos = ((d.gestao ? s?.score?.equipe : s?.score?.[d.eu?.id || ''])?.pontos || []).filter((p) => p.valor != null) as { dia: string; valor: number }[], deste = pontos.filter((p) => p.dia.slice(0, 7) === mes), ant = pontos.filter((p) => p.dia.slice(0, 7) === outroMes(mes, -1));
  const usa = deste.length >= 2 ? deste : pontos.slice(-6), doMes = deste.length >= 2; if (usa.length < 2) return null; const media = doMes && ant.length >= 2 ? Math.round(ant.reduce((a, p) => a + p.valor, 0) / ant.length) : 0;
  return { titulo: doMes ? `semanas de ${nomeDoMes(mes).split(' ')[0]}` : `as últimas ${usa.length} semanas guardadas`, valores: usa.map((p) => p.valor), rotulos: usa.map((p) => dm(p.dia)), ultimo: usa[usa.length - 1].valor, media, legenda: media ? `linha: média de ${nomeDoMes(outroMes(mes, -1)).split(' ')[0]}, ${media}` : '', descricao: `Score ${d.gestao ? 'do time' : 'seu'} por semana: ${usa.map((p) => `${dm(p.dia)} ${p.valor}`).join(', ')}` }; }
export const semSemanas = (d: Resposta) => `Sem histórico por semana ainda. Quando as demandas do painel${d.gestao ? '' : ' com você'} andarem, o ${d.gestao ? 'score do time' : 'seu mês'} aparece aqui, semana a semana.`;

// ---------- a gestão: carga, pesos, metas ----------
const NIVEL: Record<string, [string, string]> = { sobrecarregada: ['Sobrecarregada', 'perigo'], cheia: ['Cheia', 'alerta'], ok: ['Em dia', 'pronto'], leve: ['Folga', ''] };
export const carga = (c: Carga) => ({ apoio: c.semana && c.fim ? `${dm(c.semana)} a ${dm(c.fim)} · capacidade ${pl(n(c.capacidade), 'item', 'itens')} por pessoa` : '', linhas: (c.carga || []).map((p) => ({ id: p.id, nome: p.nome, sub: [pl(n(p.pecas), 'demanda', 'demandas'), n(p.atrasadas) ? pl(p.atrasadas!, 'atrasada', 'atrasadas') : '', n(p.etapas) ? `${pl(p.etapas!, 'ponto', 'pontos')} de projeto` : ''].filter(Boolean).join(' · '), pct: Math.min(100, n(p.pct)), valor: `${n(p.pct)}%`, nivel: (NIVEL[p.nivel || ''] || ['', ''])[0], tom: (NIVEL[p.nivel || ''] || ['', ''])[1] })) });
export const outraSemana = (segunda: string, passo: number) => new Date(Date.parse(`${segunda}T12:00:00Z`) + passo * 7 * 86400_000).toISOString().slice(0, 10);
type Form = Record<string, string>;
export const formDe = (v: Record<string, number> | undefined, chaves: string[]): Form => Object.fromEntries(chaves.map((k) => [k, String(v?.[k] ?? 0)]));
const inteiro = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t.trim()) : NaN);
// As mesmas recusas do servidor, ditas antes de enviar.
export function problemaDosPesos(f: Form, comps: { id: string; nome: string }[]) { for (const c of comps) { const v = inteiro(f[c.id] ?? ''); if (!(v >= 0 && v <= 100)) return `${c.nome}: use um número inteiro de 0 a 100.`; } return comps.some((c) => inteiro(f[c.id]) > 0) ? '' : 'Pelo menos um peso precisa ser maior que zero.'; }
export function problemaDasMetas(f: Form, cargos: Record<string, string>) { for (const [k, nome] of Object.entries(cargos)) { const v = inteiro(f[k] ?? ''); if (!(v >= 0 && v <= 1000)) return `${nome}: use um número inteiro de 0 a 1000.`; } return ''; }
export const problemaDaCapacidade = (t: string) => (inteiro(t) >= 1 && inteiro(t) <= 200 ? '' : 'Capacidade: de 1 a 200 itens por semana.');
export const numeros = (f: Form) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, inteiro(v)]));
export const mexeu = (f: Form, inicial: Form) => JSON.stringify(f) !== JSON.stringify(inicial);
// RP-13: fechar com número digitado e não salvo pergunta antes.
export const PERGUNTA_DE_DESCARTAR = { titulo: 'Descartar o que você mudou?', texto: 'Os números ainda não foram salvos.', confirmar: 'Descartar', perigo: true };
export const NOTA_DOS_PESOS = 'O score é a média ponderada: o peso conta em relação aos outros (não precisa somar 100).', NOTA_DAS_METAS = 'No mês corrente a meta vale proporcional aos dias que já passaram.';
export const FOLHAS = [['carga', 'Carga da semana', 'peças e etapas'], ['pesos', 'Pesos do score', 'donos e quem administra'], ['metas', 'Metas por cargo', 'donos e quem administra']] as const;
export type Folha = (typeof FOLHAS)[number][0] | '';
