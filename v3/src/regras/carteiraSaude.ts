// SAÚDE DA CARTEIRA (rota `carteira`; inventário v3/inventario/carteira.md §5): o que a tela faz com a conta da nota
// (regras/saude.ts, que usa vybe-carteira-saude.js): os quatro números, os filtros, a linha de cada cliente, o cartão
// do Mateus, "O que mais pesa", a visão mês a mês e as contas por head.
import { pl, primeiroNome } from './clientes.ts';
import { causaDe, motorDaSaude, precisaDeVoce, ruins, LIMITE_PRECISA, type Conta, type ContaDoHead, type DaConta, type LinhaDeContrato, type MesGuardado, type Motivo } from './saude.ts';

export type Risco = 'precisam' | 'todos' | 'alto' | 'medio' | 'baixo';
export type Ordem = 'risco' | 'melhor' | 'nome';
export type Filtro = { risco: Risco; head: string; ordem: Ordem; causa: string };
export const FILTRO_INICIAL: Filtro = { risco: 'precisam', head: '', ordem: 'risco', causa: '' };
export const SEM_HEAD = 'Sem head';
export const NOME_DO_FILTRO: Record<Risco, string> = { precisam: 'Quem precisa de você', todos: 'Todos os clientes', alto: 'Risco alto', medio: 'Risco médio', baixo: 'Risco baixo' };
export const NOME_DA_FICHA: Record<Risco, string> = { precisam: 'Precisam de você', todos: 'Todos', alto: 'Risco alto', medio: 'Risco médio', baixo: 'Risco baixo' };
export const NOME_DA_ORDEM: Record<Ordem, string> = { risco: 'pior nota primeiro', melhor: 'melhor nota primeiro', nome: 'por nome' };
export const proximaOrdem = (o: Ordem): Ordem => (o === 'risco' ? 'melhor' : o === 'melhor' ? 'nome' : 'risco');
export const NOME_DO_RISCO: Record<string, string> = { alto: 'Alto', medio: 'Médio', baixo: 'Baixo' };
export const TOM_DO_RISCO: Record<string, string> = { alto: 'perigo', medio: 'ajuste', baixo: 'pronto' };

const doHead = (c: DaConta, head: string) => !head || (head === SEM_HEAD ? !c.heads.length : c.heads.includes(head));
const doRisco = (c: DaConta, r: Risco) => (r === 'todos' ? true : r === 'precisam' ? precisaDeVoce(c) : c.risco === r);
const daCausa = (c: DaConta, causa: string) => !causa || ruins(c).some((m) => causaDe(m) === causa);
export const heads = (conta: Conta) => { const nomes = new Set<string>(); let sem = false; for (const c of conta.clientes) { if (!c.heads.length) sem = true; c.heads.forEach((h) => nomes.add(h)); } return [...[...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR')), ...(sem ? [SEM_HEAD] : [])]; };
// As contagens das fichas seguem o head escolhido (na tela atual contavam a carteira inteira).
export const contagens = (conta: Conta, f: Filtro) => { const base = conta.clientes.filter((c) => doHead(c, f.head) && daCausa(c, f.causa)); return Object.fromEntries((['precisam', 'todos', 'alto', 'medio', 'baixo'] as Risco[]).map((r) => [r, base.filter((c) => doRisco(c, r)).length])) as Record<Risco, number>; };
export function lista(conta: Conta, f: Filtro): DaConta[] {
  const l = conta.clientes.filter((c) => doHead(c, f.head) && doRisco(c, f.risco) && daCausa(c, f.causa));
  return f.ordem === 'melhor' ? [...l].reverse() : f.ordem === 'nome' ? [...l].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) : l;
}
export const vazio = (f: Filtro) => (f.risco === 'precisam' && !f.head && !f.causa ? 'Ninguém precisa de você agora.' : 'Nenhum cliente neste filtro.');
export const subtitulo = (conta: Conta | null) => (conta ? `${pl(conta.clientes.length, 'cliente ativo', 'clientes ativos')} · nota de 0 a 100` : 'nota de 0 a 100');

// ── os quatro números ──
export function numeros(conta: Conta, variacao: { delta: number; direcao: string } | null) {
  const total = conta.clientes.length, precisam = conta.clientes.filter(precisaDeVoce), baixos = conta.clientes.filter((c) => c.risco === 'baixo').length, vencidas = conta.clientes.reduce((t, c) => t + (c.numeros?.atrasadas || 0), 0), dosDeBaixo = precisam.reduce((t, c) => t + (c.numeros?.atrasadas || 0), 0), media = conta.resumo.media ?? null;
  return [
    { id: 'media', rotulo: 'Nota média', valor: media == null ? '—' : String(media), de: '/ 100', sub: variacao && variacao.direcao !== 'igual' ? `${variacao.direcao === 'sobe' ? 'subiu' : 'caiu'} ${String(Math.abs(variacao.delta)).replace('.', ',')} no mês` : pl(total, 'ativo', 'ativos'), tom: media != null && media < 50 ? 'perigo' : '', filtro: '' as Risco | '' },
    { id: 'precisam', rotulo: 'Precisam de você', valor: String(precisam.length), de: `/ ${total}`, sub: `risco alto ou nota abaixo de ${LIMITE_PRECISA}`, tom: precisam.length ? 'perigo' : '', filtro: 'precisam' as Risco | '' },
    { id: 'tranquilos', rotulo: 'Tranquilos', valor: String(baixos), de: `/ ${total}`, sub: baixos ? 'risco baixo · nota 75 ou mais' : 'ninguém com 75 ou mais', tom: 'pronto', filtro: 'baixo' as Risco | '' },
    { id: 'vencidas', rotulo: 'Peças vencidas', valor: String(vencidas), de: '', sub: !vencidas ? 'nenhuma peça vencida' : precisam.length ? `${dosDeBaixo} nos ${precisam.length} de baixo` : 'na carteira', tom: vencidas ? 'perigo' : '', filtro: '' as Risco | '' }];
}

// ── a linha de cada cliente ──
export function perdaCurta(m: Pick<Motivo, 'texto'>, c: DaConta): string {
  const t = String(m.texto || ''); let x: RegExpMatchArray | null;
  if (/vencid/.test(t) && /^\d/.test(t)) { const n = c.numeros?.atrasadas || Number(t.match(/^\d+/)![0]); return n === 1 ? '1 vencida' : `${n} vencidas`; }
  if ((x = t.match(/^(\d+) peças? com risco de furo/))) return Number(x[1]) === 1 ? '1 risco de furo' : `${x[1]} riscos de furo`;
  if ((x = t.match(/^(\d+) (?:voltas?|peças?) (?:para|em) alteração/))) return Number(x[1]) === 1 ? '1 alteração' : `${x[1]} alterações`;
  if ((x = t.match(/^(\d+\/\d+) posts/))) return `${x[1]} posts`;
  if ((x = t.match(/^aprovação parada há (\d+) dias/))) return `aprovação ${x[1]} d`;
  if ((x = t.match(/leva (\d+) dias para aprovar/))) return `aprova em ${x[1]} d`;
  if ((x = t.match(/^(\d+)% das entregas/))) return `${x[1]}% no prazo`;
  if (/^sem conteúdo/.test(t)) return 'sem calendário';
  return t;
}
// O teto de cada sinal: 5 e 12 vencidas tiram os mesmos −35, porque o atraso para no teto.
export function tetoDa(m: Motivo): number | null { const R = motorDaSaude()?.REGRAS || {}, k = causaDe(m); return k === 'atraso de veiculação' || k === 'prazo interno vencido' ? R.tetoAtraso ?? null : k === 'risco de furo' ? R.tetoRisco ?? null : k === 'peça voltando para alteração' ? R.tetoAjuste ?? null : k === 'entrega fora do prazo' ? R.tetoPrazo ?? null : null; }
export function linha(c: DaConta) {
  const perdas = ruins(c), bons = c.motivos.filter((m) => m.tom === 'bom'), venc = c.numeros?.atrasadas || 0, noTeto = (m: Motivo) => { const t = tetoDa(m); return t != null && -m.pontos >= t ? t : null; };
  return { nota: c.score, tom: TOM_DO_RISCO[c.risco] || '', risco: NOME_DO_RISCO[c.risco] || c.risco, head: c.heads.length ? `${primeiroNome(c.heads[0])}${c.heads.length > 1 ? ` +${c.heads.length - 1}` : ''}` : 'sem head',
    curtas: perdas.slice(0, 3).map((m) => ({ pontos: `−${-m.pontos}`, texto: perdaCurta(m, c), vencida: /vencid/.test(m.texto), teto: noTeto(m) })), semPerda: perdas.length ? '' : bons[0]?.texto || 'sem sinal de alerta',
    botao: venc > 1 ? `Abrir as ${venc}` : venc === 1 ? 'Abrir a peça' : 'Abrir o cliente', vencidas: venc,
    perdas: perdas.map((m) => ({ pontos: `−${-m.pontos}`, texto: `${m.texto}${noTeto(m) != null ? `, no teto de −${noTeto(m)}` : ''}` })), bons: bons.map((m) => m.texto), heads: c.heads.join(', ') || 'sem head', carteira: c.carteira || '',
    rotulo: `${c.nome}, nota ${c.score}, risco ${(NOME_DO_RISCO[c.risco] || '').toLowerCase()}${perdas.length ? `, perdeu ${perdas.reduce((t, m) => t - m.pontos, 0)} pontos` : ''}` };
}
// Tempo de casa e contrato, na linha aberta (só quando a base do servidor veio).
const virgula = (x: number) => String(x).replace('.', ','), mesesTxt = (m: number | null | undefined) => (m == null ? 'sem data' : m < 1 ? 'menos de 1 mês' : m === 1 ? '1 mês' : `${virgula(m)} meses`);
const curta = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : '');
const FONTE: Record<string, string> = { contrato: 'início do contrato', cadastro: 'entrada no cadastro', historico: 'primeiro registro do cliente' };
export const casaTxt = (l: LinhaDeContrato | null | undefined) => (!l || l.mesesLtv == null ? 'Tempo de casa: sem data de entrada' : `Com a Vybe há ${mesesTxt(l.mesesLtv)} (desde ${curta(l.entrada)}, ${FONTE[String(l.fonteEntrada)] || 'entrada'})`);
export function contratoTxt(l: LinhaDeContrato | null | undefined): string {
  if (!l || !l.temContrato) return 'sem contrato registrado';
  if (l.vencida) return `renovação vencida em ${curta(l.renovacao)}`;
  if (l.diasRestantes != null) return l.diasRestantes === 0 ? 'renova hoje' : l.diasRestantes < 60 ? `faltam ${pl(l.diasRestantes, 'dia', 'dias')} para a renovação` : `faltam ${mesesTxt(Math.round((l.diasRestantes / (motorDaSaude()?.DIAS_MES || 30.44)) * 10) / 10)} para a renovação`;
  return l.status === 'encerrado' ? 'contrato encerrado' : 'sem data de renovação';
}
export function linhasDeContrato(base: unknown, contratos: unknown, hoje: string): Map<string, LinhaDeContrato> {
  const S = motorDaSaude(); if (!S || !Array.isArray(base)) return new Map();
  try { return new Map(S.contratos({ clientes: base, contratos: Array.isArray(contratos) ? contratos : [], hoje, tipo: 'mensal', mes: hoje.slice(0, 7) }).linhas.map((l) => [String(l.id), l])); } catch { return new Map(); }
}

// ── o cartão do Mateus e "O que mais pesa" ──
const ROTULO_DA_CAUSA: Record<string, string> = { 'atraso de veiculação': 'Veiculação vencida', 'prazo interno vencido': 'Prazo interno vencido', 'risco de furo': 'Risco de furo', 'peça voltando para alteração': 'Volta para alteração', 'aprovação parada': 'Aprovação parada',
  'calendário abaixo da meta': 'Menos posts que a meta', 'entrega fora do prazo': 'Entrega fora do prazo', 'fim de contrato': 'Fim de contrato', 'pagamento em atraso': 'Pagamento em atraso', 'NPS baixo': 'NPS baixo', 'falta de reunião': 'Sem reunião', 'clima do grupo': 'Clima do grupo', 'outros sinais': 'Outros sinais' };
export const rotuloDaCausa = (causa: string) => ROTULO_DA_CAUSA[causa] || causa;
export function causas(conta: Conta) {
  const m = new Map<string, { causa: string; pontos: number; clientes: DaConta[] }>();
  for (const c of conta.clientes) for (const x of ruins(c)) { const k = causaDe(x), v = m.get(k) || { causa: k, pontos: 0, clientes: [] }; v.pontos -= x.pontos; if (!v.clientes.includes(c)) v.clientes.push(c); m.set(k, v); }
  return [...m.values()].sort((a, b) => b.pontos - a.pontos || a.causa.localeCompare(b.causa, 'pt-BR'));
}
export const oQueMaisPesa = (conta: Conta) => causas(conta).slice(0, 4).map((x) => ({ causa: x.causa, rotulo: rotuloDaCausa(x.causa), sub: pl(x.clientes.length, 'cliente', 'clientes'), pct: conta.clientes.length ? Math.round((x.clientes.length / conta.clientes.length) * 100) : 0 }));
export function mateus(conta: Conta) {
  const x = causas(conta)[0]; if (!x) return null;
  const media = conta.resumo.media ?? 0, pontosDe = (c: DaConta) => ruins(c).filter((m) => causaDe(m) === x.causa).reduce((s, m) => s - m.pontos, 0), semEla = Math.round(conta.clientes.reduce((t, c) => t + Math.min(100, c.score + pontosDe(c)), 0) / conta.clientes.length);
  const deAtraso = x.causa === 'atraso de veiculação' || x.causa === 'prazo interno vencido', venc = x.clientes.reduce((t, c) => t + (c.numeros?.atrasadas || 0), 0), n = x.clientes.length;
  return deAtraso && venc ? { causa: x.causa, numero: String(venc), titulo: `${venc === 1 ? 'vencida' : 'vencidas'} em ${pl(n, 'cliente', 'clientes')}`, apoio: `${venc === 1 ? 'Resolvida' : 'Resolvidas'}, a nota média vai de ${media} para ${semEla}.`, pecas: venc === 1 ? 'Ver a peça' : `Ver as ${venc}`, clientes: 'Ver por cliente' }
    : { causa: x.causa, numero: String(n), titulo: `${n === 1 ? 'cliente' : 'clientes'} com ${x.causa}`, apoio: `Resolvido, a nota média vai de ${media} para ${semEla}.`, pecas: '', clientes: n === 1 ? 'Ver o cliente' : `Ver os ${n}` };
}
export const comoTiraPonto = () => { const R = motorDaSaude()?.REGRAS || {}; return [`−${R.furo ?? 10} vencida · −${R.prazoInterno ?? 5} prazo interno · teto −${R.tetoAtraso ?? 35}`, `−${R.ajuste ?? 4} alteração · −${R.risco ?? 3} risco de furo`]; };
export const ajuda = (conta: Conta | null) => `Cada cliente ativo começa com 100 e perde pontos por peça vencida, risco de furo, volta para alteração, aprovação parada, entrega fora do prazo, calendário abaixo da meta, contrato vencendo, pagamento atrasado, NPS baixo, muito tempo sem reunião e clima ruim no grupo. Abaixo de 50 é risco alto; de 50 a 74, médio. ${conta?.fonte?.sinais === 'servidor' ? 'Alteração e aprovação pelo histórico de status (30 e 60 dias).' : 'Alteração e aprovação pelo que está na tela agora (o histórico do servidor não respondeu).'}`;

// ── mês a mês e as contas por head ──
export type Historico = { disponivel?: boolean; meses?: MesGuardado[] } | null | undefined;
export function mesAMes(conta: Conta, historico: Historico, hoje: string) {
  const S = motorDaSaude(); if (!S || !historico?.disponivel) return { serie: [] as MesGuardado[], variacao: null as { delta: number; direcao: string } | null, aviso: 'A média mês a mês começa a ser guardada quando a Carteira for ativada no banco.' };
  const h = S.historicoSaude({ meses: historico.meses || [], atual: conta.resumo, hoje });
  return { serie: h.serie, variacao: h.anterior ? h.variacao.media : null, aviso: h.serie.length < 2 ? 'A média mês a mês aparece a partir do segundo mês guardado.' : '' };
}
export const rotuloDoMes = (mes: string) => `${mes.slice(5, 7)}/${mes.slice(2, 4)}`;
export function contasPorHead(conta: Conta, base: unknown, contratos: unknown): ContaDoHead[] { const S = motorDaSaude(); if (!S) return []; try { return S.contasPorHead({ clientes: conta.clientes, base: Array.isArray(base) ? base : [], contratos: Array.isArray(contratos) ? contratos : [] }); } catch { return []; } }
export const notaDasContas = (contas: ContaDoHead[], comDinheiro: boolean) => { const sem = contas.reduce((t, c) => t + (c.semValor || 0), 0); return `Cliente com mais de um head conta para cada um. Nota média = média simples das notas de saúde dos clientes do head.${comDinheiro && sem ? ` ${sem === 1 ? '1 conta sem valor mensal fica' : `${sem} contas sem valor mensal ficam`} fora da receita.` : ''}`; };
// Os pontos de um gráfico de linha simples (0..largura, 0..altura), com a meta dentro da escala.
export function pontosDaLinha(valores: number[], largura: number, altura: number, meta?: number | null) {
  if (valores.length < 2) return { pontos: '', meta: null as number | null, ultimo: null as [number, number] | null };
  const todos = meta == null ? valores : [...valores, meta], min = Math.min(...todos), max = Math.max(...todos), y = (v: number) => (max === min ? altura / 2 : Math.round((altura - ((v - min) / (max - min)) * altura) * 10) / 10), x = (k: number) => Math.round((k / (valores.length - 1)) * largura * 10) / 10;
  return { pontos: valores.map((v, k) => `${x(k)},${y(v)}`).join(' '), meta: meta == null ? null : y(meta), ultimo: [x(valores.length - 1), y(valores[valores.length - 1])] as [number, number] };
}
export const recusaDaMeta = (texto: string) => { const t = texto.trim(); if (!t) return ''; const n = Number(t); return Number.isInteger(n) && n >= 1 && n <= 100 ? '' : 'Meta: um número inteiro de 1 a 100.'; };
