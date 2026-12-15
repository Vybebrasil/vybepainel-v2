// DEMANDAS (o quadro de solicitações): as regras da tela, item a item do inventário v3/inventario/demandas.md.
// Módulo puro: recebe as solicitações, os filtros e o dia; devolve conjuntos, números e textos.
// tests/v3-demandas.test.mjs compara com as regras do sistema atual (demandas.gerado.js, copiado de vybe-demandas.js).
import type { Peca } from './fila.ts';
import { somarDias } from './fila.ts';
import { chaveDeStatus } from './portoes.ts';
import { criarDemandas } from './demandas.gerado.js';

// §1.1 e §1.3: concluída é pelo nome do status; atrasada é prazo vencido e não concluída.
export const DEMANDA_CONCLUIDA = ['Feito', 'Aprovado', 'Concluído', 'Concluido', 'Finalizado'];
export const concluida = (d: Pick<Peca, 'status'>) => DEMANDA_CONCLUIDA.includes(d.status);
export const atrasada = (d: Pick<Peca, 'status' | 'prazo_iso'>, hoje: string) => Boolean(d.prazo_iso && hoje && d.prazo_iso < hoje && !concluida(d));
export const tipoDe = (d: Pick<Peca, 'formato'>) => { const t = String(d.formato || '').trim(); return t && t !== '—' ? t : ''; };
export const SEM_TIPO = '__sem__';

// A carteira de cada cliente (Responsável geral): o cadastro manda; sem cadastro, a divisão combinada (vybe-core.js:24).
export type Carteira = 'all' | 'vinicius' | 'ewerton';
export const ROTULO_CARTEIRA: Record<Carteira, string> = { all: 'Todos', vinicius: 'Vinícius', ewerton: 'Ewerton' };
export function criarCarteira(cadastro: { nome: string; responsavel?: string }[]): (cliente: string) => string {
  const motor = criarDemandas(); motor.preparar('', null, cadastro);
  const memo = new Map<string, string>();
  return (nome) => { let c = memo.get(nome); if (c === undefined) { c = motor.carteiraDoCliente(nome); memo.set(nome, c); } return c; };
}
export const naCarteira = (d: Pick<Peca, 'clientes'>, carteira: Carteira, carteiraDe: (c: string) => string) => carteira === 'all' || d.clientes.some((n) => carteiraDe(n) === carteira);

// §1.3 As visões rápidas (pertenceVisaoDemanda, vybe-demandas.js:10).
export const VISOES = { abertas: 'Em aberto', minha: 'Minha fila', atrasadas: 'Atrasadas', sem: 'Sem responsável', semana: 'Vencem na semana', concluidas: 'Concluídas', todas: 'Todas' } as const;
export type Visao = keyof typeof VISOES;
export const visaoValida = (v: unknown): Visao => (typeof v === 'string' && Object.hasOwn(VISOES, v) ? (v as Visao) : 'abertas');
export function pertenceVisao(d: Peca, visao: Visao, hoje: string, eu: string): boolean {
  const feita = concluida(d);
  if (visao === 'concluidas') return feita;
  if (visao === 'todas') return true;
  if (feita) return false;
  if (visao === 'atrasadas') return atrasada(d, hoje);
  if (visao === 'semana') return Boolean(hoje && d.prazo_iso && d.prazo_iso >= hoje && d.prazo_iso <= somarDias(hoje, 6));
  if (visao === 'sem') return !d.responsavel_ids.length;
  if (visao === 'minha') return Boolean(eu && d.responsavel_ids.includes(String(eu)));
  return true;
}

// §1.2 Os filtros. '' = sem escolha. O modo de data diz qual data vale para o dia e para o calendário.
export type ModoDeData = 'conclusao' | 'prazo';
export type Filtros = { visao: Visao; busca: string; cliente: string; status: string; pessoa: string; tipo: string; atrasadas: boolean; data: ModoDeData; dia: string; carteira: Carteira };
export const FILTROS_PADRAO: Filtros = { visao: 'abertas', busca: '', cliente: '', status: '', pessoa: '', tipo: '', atrasadas: false, data: 'conclusao', dia: '', carteira: 'all' };
export type Contexto = { hoje: string; eu: string; carteiraDe: (cliente: string) => string };
export const dataDe = (d: Peca, modo: ModoDeData) => (modo === 'prazo' ? d.prazo_iso : d.conclusao_iso || '');

// ACIDENTE CORRIGIDO (§11.2): "em execução" contava três nomes ("Em andamento", "Em Andamento", "Em execução") e o
// clique filtrava um só. No v3 o filtro por um desses nomes vale para os três, e o número bate com a lista.
export const EM_EXECUCAO = ['Em andamento', 'Em Andamento', 'Em execução'];
export const mesmoStatus = (status: string, filtro: string) => status === filtro || (EM_EXECUCAO.includes(filtro) && EM_EXECUCAO.includes(status));

const minusc = (s: string) => String(s || '').toLocaleLowerCase('pt-BR');
// filtrarDemandasBase (vybe-demandas.js:1112). semCliente: a mesma conta sem o filtro de cliente, para o número de cada cliente.
export function filtrar(itens: Peca[], f: Filtros, ctx: Contexto, { semCliente = false } = {}): Peca[] {
  let fi = itens.filter((d) => naCarteira(d, f.carteira, ctx.carteiraDe) && pertenceVisao(d, f.visao, ctx.hoje, ctx.eu));
  const busca = minusc(f.busca.trim()), exato = minusc(f.cliente);
  if (!semCliente && exato) fi = fi.filter((d) => d.clientes.some((n) => minusc(n) === exato));
  else if (!semCliente && busca) fi = fi.filter((d) => d.clientes.some((n) => minusc(n).includes(busca)) || minusc(d.nome).includes(busca));
  if (f.pessoa) fi = fi.filter((d) => d.responsavel_ids.includes(f.pessoa));
  if (f.status) fi = fi.filter((d) => mesmoStatus(d.status, f.status));
  if (f.tipo) fi = fi.filter((d) => (f.tipo === SEM_TIPO ? !tipoDe(d) : tipoDe(d) === f.tipo));
  if (f.atrasadas) fi = fi.filter((d) => atrasada(d, ctx.hoje));
  if (f.dia) fi = fi.filter((d) => dataDe(d, f.data) === f.dia);
  return fi;
}

// Trocar de visão zera status, atrasadas e pessoa (escolherVisaoDemanda, :27).
export const escolherVisao = (f: Filtros, visao: Visao): Filtros => ({ ...f, visao, status: '', atrasadas: false, pessoa: '' });
// Status: tocar de novo desliga; status concluído leva a "Concluídas"; outro, estando em "Concluídas", volta a "Em aberto".
export function escolherStatus(f: Filtros, status: string): Filtros {
  if (!status || mesmoStatus(f.status, status)) return { ...f, status: '' };
  const visao: Visao = DEMANDA_CONCLUIDA.includes(status) ? 'concluidas' : f.visao === 'concluidas' ? 'abertas' : f.visao;
  return { ...f, status, visao };
}
export const escolherCliente = (f: Filtros, nome: string): Filtros => (minusc(f.cliente) === minusc(nome) ? { ...f, cliente: '', busca: '' } : { ...f, cliente: nome, busca: nome });
export const digitarBusca = (f: Filtros, texto: string): Filtros => ({ ...f, busca: texto, cliente: '' });
// ACIDENTE CORRIGIDO (§11.11): "Limpar tudo" levava para "Todas"; a tela abre em "Em aberto" e é para lá que ele volta.
// O modo de data fica como está.
export const limpar = (f: Filtros): Filtros => ({ ...FILTROS_PADRAO, data: f.data });
// Há o que limpar: algum filtro ligado ou uma visão diferente da de entrada.
export const temOQueLimpar = (f: Filtros) => temFiltro(f) || f.visao !== 'abertas';
export const temFiltro = (f: Filtros) => Boolean(f.busca.trim() || f.cliente || f.status || f.pessoa || f.tipo || f.atrasadas || f.dia || f.carteira !== 'all');

// O dia como aparece nos filtros: "Seg 07/12".
const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const partes = (iso: string) => iso.split('-').map(Number) as [number, number, number];
export const diaDaSemana = (iso: string) => { const [a, m, d] = partes(iso); return new Date(a, m - 1, d).getDay(); };
export const diaMes = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
export const diaCurto = (iso: string) => (iso ? `${SEMANA[diaDaSemana(iso)]} ${diaMes(iso)}` : '');
export const diasComSolicitacao = (itens: Peca[], modo: ModoDeData) => [...new Set(itens.map((d) => dataDe(d, modo)).filter(Boolean))].sort();

// §1.2 Os filtros ativos, na ordem do sistema atual. Cada um sai no próprio ×. A visão conta como filtro ("Em aberto"
// esconde as concluídas); o × dela leva a "Todas".
export type Chip = { id: 'visao' | 'carteira' | 'cliente' | 'atrasadas' | 'status' | 'tipo' | 'pessoa' | 'dia'; rotulo: string };
export function chips(f: Filtros, pessoas: { id: string; nome: string }[]): Chip[] {
  const out: Chip[] = [];
  if (f.visao !== 'todas') out.push({ id: 'visao', rotulo: VISOES[f.visao] });
  if (f.carteira !== 'all') out.push({ id: 'carteira', rotulo: ROTULO_CARTEIRA[f.carteira] });
  if (f.cliente) out.push({ id: 'cliente', rotulo: `Cliente: ${f.cliente}` }); else if (f.busca.trim()) out.push({ id: 'cliente', rotulo: `Busca: ${f.busca.trim()}` });
  if (f.atrasadas) out.push({ id: 'atrasadas', rotulo: 'atrasadas' });
  if (f.status) out.push({ id: 'status', rotulo: f.status });
  if (f.tipo) out.push({ id: 'tipo', rotulo: f.tipo === SEM_TIPO ? 'sem tipo' : f.tipo });
  if (f.pessoa) out.push({ id: 'pessoa', rotulo: pessoas.find((p) => p.id === f.pessoa)?.nome.split(' ')[0] || 'uma pessoa' });
  if (f.dia) out.push({ id: 'dia', rotulo: diaCurto(f.dia) || f.dia });
  return out;
}
export function tirarChip(f: Filtros, id: Chip['id']): Filtros {
  if (id === 'visao') return escolherVisao(f, 'todas');
  if (id === 'carteira') return { ...f, carteira: 'all' };
  if (id === 'cliente') return { ...f, cliente: '', busca: '' };
  if (id === 'atrasadas') return { ...f, atrasadas: false };
  if (id === 'status') return { ...f, status: '' };
  if (id === 'tipo') return { ...f, tipo: '' };
  if (id === 'pessoa') return { ...f, pessoa: '' };
  return { ...f, dia: '' };
}
const pl = (n: number, um: string, varios: string) => (n === 1 ? um : varios);
export const textoDosAtivos = (mostrando: number, total: number, filtrando: boolean) =>
  (filtrando ? { conta: `${mostrando} de ${total}`, nota: 'filtrando por' } : { conta: `${total} ${pl(total, 'solicitação', 'solicitações')}`, nota: 'nenhum filtro — está tudo à vista' });
export const textoDoPe = (total: number, naLista: number) => { const n = Math.max(0, total - naLista); return n ? `${n} ${pl(n, 'escondida', 'escondidas')} pelos filtros · cada filtro sai no próprio ×` : 'Nenhuma demanda escondida pelos filtros'; };

// §1.1 A linha do dia: só a carteira vale; os outros filtros não mexem nestes números.
export function numerosDoTopo(itens: Peca[], hoje: string, modo: ModoDeData) {
  const abertas = itens.filter((d) => !concluida(d));
  return { abertas: abertas.length, venceHoje: abertas.filter((d) => d.prazo_iso === hoje).length, atrasadas: abertas.filter((d) => atrasada(d, hoje)).length, semData: abertas.filter((d) => !dataDe(d, modo)).length };
}
export function linhaDoDia(n: ReturnType<typeof numerosDoTopo>, calendario: boolean): string[] {
  const out = [`${n.abertas} ${pl(n.abertas, 'aberta', 'abertas')}`];
  if (calendario) out.push(`${n.semData} sem data`);
  else { if (n.venceHoje) out.push(`${n.venceHoje} ${pl(n.venceHoje, 'vence hoje', 'vencem hoje')}`); if (n.atrasadas) out.push(`${n.atrasadas} ${pl(n.atrasadas, 'atrasada', 'atrasadas')}`); }
  return out;
}

// §1.6 O Resumo: cada número filtra. Os três primeiros ficam sempre; os outros só com número ou acesos.
export type NumeroDoResumo = { id: 'atrasadas' | 'execucao' | 'pode' | 'minha' | 'sem' | 'semana' | 'semtipo'; n: number; rotulo: string; plural: string; aceso: boolean; tom?: 'perigo' };
export function resumo(naCarteiraTodas: Peca[], f: Filtros, ctx: Contexto): NumeroDoResumo[] {
  const abertas = naCarteiraTodas.filter((d) => !concluida(d));
  const visao = (id: 'minha' | 'sem' | 'semana') => abertas.filter((d) => pertenceVisao(d, id, ctx.hoje, ctx.eu)).length;
  const nAtr = abertas.filter((d) => atrasada(d, ctx.hoje)).length, nExec = naCarteiraTodas.filter((d) => EM_EXECUCAO.includes(d.status)).length, nPode = naCarteiraTodas.filter((d) => d.status === 'Pode Fazer').length;
  const todos: (NumeroDoResumo & { extra?: boolean })[] = [
    { id: 'atrasadas', n: nAtr, rotulo: pl(nAtr, 'atrasada', 'atrasadas'), plural: 'atrasadas', aceso: f.atrasadas, tom: nAtr ? 'perigo' : undefined },
    { id: 'execucao', n: nExec, rotulo: 'em execução', plural: 'em execução', aceso: EM_EXECUCAO.includes(f.status) },
    { id: 'pode', n: nPode, rotulo: pl(nPode, 'pode fazer', 'podem fazer'), plural: 'que podem fazer', aceso: f.status === 'Pode Fazer' },
    { id: 'minha', n: visao('minha'), rotulo: 'na minha fila', plural: 'da minha fila', aceso: f.visao === 'minha', extra: true },
    { id: 'sem', n: visao('sem'), rotulo: 'sem responsável', plural: 'sem responsável', aceso: f.visao === 'sem', extra: true },
    { id: 'semana', n: visao('semana'), rotulo: pl(visao('semana'), 'vence na semana', 'vencem na semana'), plural: 'que vencem na semana', aceso: f.visao === 'semana', extra: true },
    { id: 'semtipo', n: naCarteiraTodas.filter((d) => !tipoDe(d)).length, rotulo: 'sem tipo', plural: 'sem tipo', aceso: f.tipo === SEM_TIPO, extra: true },
  ];
  return todos.filter((k) => !k.extra || k.n || k.aceso).map(({ extra: _extra, ...k }) => k);
}
export function tocarNoResumo(f: Filtros, id: NumeroDoResumo['id']): Filtros {
  // focarAtrasadas: ao ligar troca o modo de data para Prazo; em "Concluídas" volta a "Em aberto".
  if (id === 'atrasadas') return f.atrasadas ? { ...f, atrasadas: false } : { ...f, atrasadas: true, data: 'prazo', visao: f.visao === 'concluidas' ? 'abertas' : f.visao };
  if (id === 'execucao') return escolherStatus(f, EM_EXECUCAO.includes(f.status) ? f.status : 'Em execução');
  if (id === 'pode') return escolherStatus(f, 'Pode Fazer');
  if (id === 'semtipo') return { ...f, tipo: f.tipo === SEM_TIPO ? '' : SEM_TIPO };
  return escolherVisao(f, f.visao === id ? 'abertas' : id);
}
// "Mostrar também": as visões de recorte (minha, sem, semana, atrasadas) aparecem como "Em aberto".
export const mostrarTambem = (v: Visao): 'abertas' | 'concluidas' | 'todas' => (v === 'concluidas' || v === 'todas' ? v : 'abertas');

// Contagens dos filtros: tipo (só carteira), cliente (com os outros filtros, sem o de cliente).
export function tiposComConta(naCarteiraTodas: Peca[]): { tipo: string; n: number }[] {
  const m = new Map<string, number>();
  for (const d of naCarteiraTodas) { const t = tipoDe(d) || SEM_TIPO; m.set(t, (m.get(t) || 0) + 1); }
  const semTipo = m.get(SEM_TIPO) || 0; m.delete(SEM_TIPO);
  const lista = [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).map(([tipo, n]) => ({ tipo, n }));
  return semTipo ? [{ tipo: SEM_TIPO, n: semTipo }, ...lista] : lista;
}
export function clientesComConta(itens: Peca[], f: Filtros, ctx: Contexto): { nome: string; n: number }[] {
  const base = filtrar(itens, f, ctx, { semCliente: true }), m = new Map<string, number>();
  for (const d of itens) for (const n of d.clientes) if (!m.has(n)) m.set(n, 0);
  for (const d of base) for (const n of d.clientes) m.set(n, (m.get(n) || 0) + 1);
  return [...m.entries()].map(([nome, n]) => ({ nome, n })).sort((a, b) => Number(!a.n) - Number(!b.n) || a.nome.localeCompare(b.nome, 'pt-BR'));
}
export const pessoasComSolicitacao = <P extends { id: string; nome: string }>(itens: Peca[], pessoas: P[]) => { const ids = new Set(itens.flatMap((d) => d.responsavel_ids)); return pessoas.filter((p) => ids.has(p.id)); };
// Os status do filtro: o catálogo do quadro somado aos que estão em uso (ACIDENTE CORRIGIDO §11.14: a lista era fixa
// no HTML, sem "Para Aprovação" e sem os status novos).
export function statusDoFiltro(catalogo: { rotulo: string; cor?: string; ativa?: boolean }[], itens: Peca[]): { rotulo: string; cor: string }[] {
  const out = catalogo.filter((o) => o.ativa !== false).map((o) => ({ rotulo: o.rotulo, cor: o.cor || '' })), tem = new Set(out.map((o) => o.rotulo));
  for (const d of itens) if (d.status && d.status !== '—' && !tem.has(d.status)) { tem.add(d.status); out.push({ rotulo: d.status, cor: d.status_color }); }
  return out;
}

// §1.6 Ordenar por. Vazio sempre no fim, subindo ou descendo (ordenarItens, vybe-agenda.js:1615).
export type Ordem = { campo: string; desc: boolean };
export const ORDEM_PADRAO: Ordem = { campo: 'veiculacao_iso', desc: false };
export const CAMPOS_DE_ORDEM: [string, string][] = [['prazo_iso', 'Prazo'], ['criado_em', 'Criado em'], ['id', 'ID'], ['nome', 'Demanda'], ['previa', 'Prévia'], ['cliente', 'Cliente'], ['responsavel', 'Responsável'],
  ['status', 'Status'], ['formato', 'Tipo de demanda'], ['prioridade', 'Prioridade'], ['veiculacao_iso', 'Concluída'], ['cadastrado_por', 'Cadastrado por']];
const texto = (s: string) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const numeroDoId = (id: string) => Number(String(id).replace(/\D+/g, '')) || 0;
function valorDe(d: Peca, campo: string, posicao: Map<string, number>): string | number {
  if (campo === 'prazo_iso') return d.prazo_iso;
  // Sem conclusão, vale o prazo (normalizeRequestForOperational, vybe-demandas.js:584).
  if (campo === 'veiculacao_iso') return d.conclusao_iso || d.prazo_iso;
  if (campo === 'criado_em') return d.criado_em || '';
  if (campo === 'id') return numeroDoId(d.id);
  if (campo === 'nome') return texto(d.nome);
  if (campo === 'previa') return d.material_bruto ? '0' : '1';
  if (campo === 'cliente') return texto(d.cliente);
  if (campo === 'responsavel') return texto(d.responsaveis.join(', '));
  if (campo === 'status') return posicao.get(d.status_chave || chaveDeStatus(d.status)) ?? Number.MAX_SAFE_INTEGER;
  if (campo === 'formato') return texto(tipoDe(d));
  if (campo === 'prioridade') return texto(d.prioridade || '');
  if (campo === 'cadastrado_por') return texto(d.cadastrado_por || '');
  return d.conclusao_iso || d.prazo_iso;
}
export function ordenar(itens: Peca[], ordem: Ordem, catalogo: { chave: string }[] = []): Peca[] {
  const campo = CAMPOS_DE_ORDEM.some(([c]) => c === ordem.campo) ? ordem.campo : 'veiculacao_iso', sinal = ordem.desc ? -1 : 1;
  const posicao = new Map(catalogo.map((o, i) => [o.chave, i])), chave = new Map(itens.map((d) => [d, valorDe(d, campo, posicao)]));
  const vazio = (v: string | number) => v === '' || v === Number.MAX_SAFE_INTEGER;
  return itens.map((d, i) => [d, i] as const).sort(([a, ia], [b, ib]) => {
    const x = chave.get(a)!, y = chave.get(b)!;
    if (vazio(x) !== vazio(y)) return vazio(x) ? 1 : -1;
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR');
    return c * sinal || ia - ib;
  }).map(([d]) => d);
}
export const tocarNaOrdem = (o: Ordem, campo: string): Ordem => (o.campo === campo ? { campo, desc: !o.desc } : { campo, desc: false });
export const ARRUMACOES = { urgencia: 'Por urgência', status: 'Por status', grupos: 'Grupos do quadro' } as const;
export type Arrumacao = keyof typeof ARRUMACOES;
export function rotuloDaOrdem(arrumacao: Arrumacao, o: Ordem): string {
  const nome = o.campo === 'veiculacao_iso' ? 'concluída' : (CAMPOS_DE_ORDEM.find(([c]) => c === o.campo)?.[1] || 'Prazo').toLowerCase();
  return `${arrumacao === 'urgencia' ? 'Lista' : ARRUMACOES[arrumacao]} · ordem: ${nome} ${o.desc ? '↓' : '↑'}`;
}

// §1.4 As três arrumações.
// Os grupos de verdade do quadro (ids do banco). Grupo desconhecido entra no fim.
export const GRUPOS_DE_DEMANDAS: [string, string][] = [['group_mm187437', 'Novas Demandas/Ideias'], ['novo_grupo_mkmkjdqd', 'A Fazer'], ['novo_grupo_mkkyfhtw', 'Em Execução'], ['novo_grupo_mkkyx8pv', 'Concluídas']];
// Urgência (pv2dUrgencia, :1672): 0 venceu ou vence hoje · 1 até seis dias · 2 depois · 3 sem prazo · 4 concluída.
export function urgencia(d: Peca, hoje: string): number {
  if (concluida(d)) return 4;
  if (!d.prazo_iso) return 3;
  if (!hoje || d.prazo_iso <= hoje) return 0;
  return d.prazo_iso <= somarDias(hoje, 6) ? 1 : 2;
}
export function porUrgencia(itens: Peca[], ordem: Ordem, hoje: string, catalogo: { chave: string }[] = []): Peca[] {
  // Empate na ordem escolhida: vale a ordem dos grupos do quadro (a lista do sistema atual passa por itensPorGrupo).
  const grupo = (d: Peca) => { const i = GRUPOS_DE_DEMANDAS.findIndex(([id, nome]) => (d.grupo_id ? id === d.grupo_id : nome === d.grupo)); return i < 0 ? GRUPOS_DE_DEMANDAS.length : i; };
  const base = itens.map((d, i) => [d, grupo(d), i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([d]) => d);
  return ordenar(base, ordem, catalogo).map((d, i) => [d, urgencia(d, hoje), i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([d]) => d);
}
// ACIDENTE CORRIGIDO: "Em execução" não casava com a faixa da produção (só "andamento" e "produção") e caía no fim,
// depois de "Nova Demanda". No v3 fica junto de quem está fazendo.
export const pesoDoStatus = (st: string) => (/altera|ajuste|corre/i.test(st) ? 0 : /aprova/i.test(st) ? 1 : /andamento|produ|execu/i.test(st) ? 2 : /pode fazer/i.test(st) ? 3 : /a fazer|fazer/i.test(st) ? 4 : /info|briefing|cliente/i.test(st) ? 5 : DEMANDA_CONCLUIDA.includes(st) ? 7 : 6);
export function porStatus(itens: Peca[]): { status: string; itens: Peca[] }[] {
  const m = new Map<string, Peca[]>();
  for (const d of itens.map((x, i) => [x, i] as const).sort((a, b) => (a[0].prazo_iso || '9999').localeCompare(b[0].prazo_iso || '9999') || a[1] - b[1]).map(([x]) => x)) {
    const st = String(d.status || '').trim() || 'Sem status'; if (!m.has(st)) m.set(st, []); m.get(st)!.push(d);
  }
  return [...m.entries()].map(([status, l], i) => [status, l, i] as const).sort((a, b) => pesoDoStatus(a[0]) - pesoDoStatus(b[0]) || a[2] - b[2]).map(([status, l]) => ({ status, itens: l }));
}
export const POR_GRUPO = 6;
export type GrupoDaLista = { id: string; nome: string; itens: Peca[]; conta: string };
export function porGrupo(itens: Peca[], ordem: Ordem, hoje: string, catalogo: { chave: string }[] = [], grupos: [string, string][] = GRUPOS_DE_DEMANDAS): GrupoDaLista[] {
  const base = grupos.map(([id, nome]) => ({ id, nome, itens: [] as Peca[] }));
  for (const d of ordenar(itens, ordem, catalogo)) {
    let g = base.find((x) => (d.grupo_id ? x.id === d.grupo_id : x.nome === d.grupo));
    if (!g) { g = { id: d.grupo_id || d.grupo || 'sem-grupo', nome: d.grupo || 'Sem grupo', itens: [] }; base.push(g); }
    g.itens.push(d);
  }
  return base.map((g) => {
    const abertas = g.itens.filter((d) => !concluida(d)), atr = abertas.filter((d) => atrasada(d, hoje)).length;
    const conta = !g.itens.length ? 'nada neste filtro' : atr ? `${atr} ${pl(atr, 'atrasada', 'atrasadas')} de ${abertas.length}` : `${g.itens.length} ${pl(g.itens.length, 'demanda', 'demandas')}`;
    return { ...g, conta };
  });
}
export function peDosVazios(vazios: GrupoDaLista[], mostrando: boolean): string {
  if (!vazios.length) return '';
  const nomes = vazios[0].nome + (vazios.length > 1 ? ` e mais ${vazios.length - 1}` : '');
  return `${vazios.length} ${pl(vazios.length, 'grupo sem nada neste filtro', 'grupos sem nada neste filtro')} (${nomes}) ${pl(vazios.length, 'fica recolhido', 'ficam recolhidos')} · ${mostrando ? 'recolher' : 'mostrar'}`;
}

// §2 A linha.
export function prazoDaLinha(d: Peca, hoje: string): { texto: string; tom?: 'perigo' | 'pronto'; dica: string } {
  if (concluida(d)) return { texto: 'feita', tom: 'pronto', dica: 'Concluída' };
  if (!d.prazo_iso) return { texto: 'sem prazo', dica: 'Sem prazo' };
  if (hoje && d.prazo_iso < hoje) { const n = Math.round((Date.parse(hoje) - Date.parse(d.prazo_iso)) / 864e5); return { texto: diaMes(d.prazo_iso), tom: 'perigo', dica: `Venceu há ${n} ${pl(n, 'dia', 'dias')}` }; }
  return { texto: diaMes(d.prazo_iso), dica: d.prazo_iso === hoje ? 'Prazo hoje' : 'Prazo' };
}
export const tarefasDaLinha = (d: Peca) => (d.tarefas ? { texto: `${d.tarefas_feitas || 0} de ${d.tarefas}`, feitas: (d.tarefas_feitas || 0) >= d.tarefas, dica: `${d.tarefas_feitas || 0} de ${d.tarefas} tarefas feitas` } : { texto: '—', feitas: false, dica: 'Sem tarefas' });
export const subDaLinha = (d: Peca) => `${d.clientes[0] || 'sem cliente'}${d.clientes.length > 1 ? ` +${d.clientes.length - 1}` : ''}${tipoDe(d) ? ` · ${tipoDe(d)}` : ''}`;
export const prioridadeAlta = (p: string) => /alta|urgent|crít/i.test(p || '');
export function fraseDaLinha(d: Peca, hoje: string, comCadastro: boolean): string {
  const nomes = d.responsaveis.map((n) => n.split(' ')[0]);
  const p = [nomes.length ? `${nomes.join(' e ')} ${pl(nomes.length, 'faz', 'fazem')}` : 'Ninguém pegou ainda'];
  p.push(!d.prazo_iso ? 'sem prazo' : `prazo ${concluida(d) ? 'foi' : d.prazo_iso < hoje ? 'era' : 'é'} ${diaMes(d.prazo_iso)}`);
  if (d.conclusao_iso) p.push(`conclusão prevista para ${diaMes(d.conclusao_iso)}`);
  if (d.tarefas) p.push(`${d.tarefas_feitas || 0} de ${d.tarefas} tarefas feitas`);
  if (comCadastro) { if (d.cadastrado_por) p.push(`cadastrada por ${d.cadastrado_por}`); if (d.criado_em) p.push(`criada em ${diaMes(d.criado_em.slice(0, 10))}`); }
  return p.join(' · ');
}
// ACIDENTE CORRIGIDO (§11.5): a linha de uma solicitação mostrava as etapas de conteúdo (Texto · Arte · Publicar).
// No v3 as etapas são as do pedido: Pedido · Fazendo · Aprovação · Concluída, lidas do status.
export const ETAPAS_DA_DEMANDA = ['Pedido', 'Fazendo', 'Aprovação', 'Concluída'] as const;
export const etapaDaDemanda = (status: string) => (concluida({ status }) ? 3 : /aprova/i.test(status) ? 2 : /execu|andamento|produ|altera|ajuste|corre|or[cç]amento|impress/i.test(status) ? 1 : 0);
export const vazioDaLista = (temDados: boolean, f: Filtros) => ({ texto: temDados ? 'Nenhuma demanda neste filtro.' : 'Nenhuma demanda carregada ainda.', acao: temFiltro(f) || f.visao !== 'abertas' ? 'Ver todas em aberto' : 'Criar a primeira' });

// §1.7 O calendário: domingo a sábado, com os dias vizinhos para fechar as semanas.
const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA_LONGA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
export const DIAS_DA_GRADE = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const mesDe = (dia: string) => dia.slice(0, 7);
export const somarMes = (mes: string, n: number) => { const [a, m] = mes.split('-').map(Number); return iso(new Date(a, m - 1 + n, 1)).slice(0, 7); };
export const rotuloDoMes = (mes: string) => { const [a, m] = mes.split('-').map(Number); return `${MESES[m - 1]} de ${a}`; };
export function gradeDoMes(mes: string): { dia: string; fora: boolean }[][] {
  const [a, m] = mes.split('-').map(Number), primeiro = new Date(a, m - 1, 1), ultimo = new Date(a, m, 0);
  const semanas: { dia: string; fora: boolean }[][] = [];
  for (const x = new Date(a, m - 1, 1 - primeiro.getDay()); x <= ultimo || x.getDay() !== 0; x.setDate(x.getDate() + 1)) {
    if (x.getDay() === 0) semanas.push([]);
    semanas[semanas.length - 1].push({ dia: iso(x), fora: x.getMonth() !== m - 1 });
  }
  return semanas;
}
export const FICHAS_POR_DIA = 2;
export function itensPorDia(itens: Peca[], modo: ModoDeData): Map<string, Peca[]> {
  const m = new Map<string, Peca[]>();
  for (const d of itens) { const dia = dataDe(d, modo); if (!dia) continue; if (!m.has(dia)) m.set(dia, []); m.get(dia)!.push(d); }
  for (const l of m.values()) l.sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
  return m;
}
// Mais de duas no dia: uma ficha e o botão "+ N neste dia".
export const fichasDoDia = (lista: Peca[]) => (lista.length > FICHAS_POR_DIA ? { fichas: lista.slice(0, 1), mais: lista.length - 1 } : { fichas: lista, mais: 0 });
export const semDataDe = (itens: Peca[], modo: ModoDeData) => itens.filter((d) => !dataDe(d, modo) && !concluida(d));
export const tituloDoDia = (dia: string, longo = false) => (longo ? `${SEMANA_LONGA[diaDaSemana(dia)]}, ${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}` : `${SEMANA_LONGA[diaDaSemana(dia)].split('-')[0]}, ${diaMes(dia)}`);
export const contaDoDia = (n: number) => `${n} ${pl(n, 'demanda', 'demandas')}`;
export const notaDoCalendario = (modo: ModoDeData) => `${modo === 'prazo' ? 'prazo' : 'conclusão'} · ponto = status`;
export const legenda = (itens: Peca[]) => { const m = new Map<string, string>(); for (const d of itens) if (d.status && !m.has(d.status)) m.set(d.status, d.status_color); return [...m.entries()].map(([status, cor]) => ({ status, cor })); };
// Arrastar grava a data do modo ativo: Prazo → prazo; Conclusão → veiculacao (a coluna em que a conclusão mora).
export const campoDoModo = (modo: ModoDeData): 'prazo' | 'veiculacao' => (modo === 'prazo' ? 'prazo' : 'veiculacao');

// §8.2 Preferências: a mesma chave e o mesmo formato do sistema atual (quem troca de versão não perde o jeito da tela).
export const chaveDasPreferencias = (pessoaId: string | number) => `vybe_demandas_preferencias:${pessoaId}`;
export type Preferencias = { filtros: Filtros; ordem: Ordem; calendario: boolean; id: boolean; cadastro: boolean };
export const PREFERENCIAS_PADRAO: Preferencias = { filtros: FILTROS_PADRAO, ordem: ORDEM_PADRAO, calendario: false, id: false, cadastro: false };
const nada = (v: unknown) => (typeof v === 'string' && v !== 'all' ? v : '');
export function lerPreferencias(cru: string | null): Preferencias {
  try {
    const p = JSON.parse(cru || 'null'); if (!p || typeof p !== 'object') return PREFERENCIAS_PADRAO;
    const ordem = p.ordem && CAMPOS_DE_ORDEM.some(([c]) => c === p.ordem.campo) ? { campo: String(p.ordem.campo), desc: Boolean(p.ordem.desc) } : ORDEM_PADRAO;
    return {
      filtros: { visao: visaoValida(p.visao), busca: nada(p.busca), cliente: nada(p.cliente), status: nada(p.status), pessoa: nada(p.pessoa), tipo: nada(p.tipo), atrasadas: Boolean(p.atrasadas),
        data: p.data === 'prazo' ? 'prazo' : 'conclusao', dia: /^\d{4}-\d{2}-\d{2}$/.test(p.dia || '') ? p.dia : '', carteira: p.carteira === 'vinicius' || p.carteira === 'ewerton' ? p.carteira : 'all' },
      ordem, calendario: Boolean(p.calendario), id: Boolean(p.id), cadastro: Boolean(p.cadastro),
    };
  } catch { return PREFERENCIAS_PADRAO; }
}
export const guardarPreferencias = (p: Preferencias) => JSON.stringify({ visao: p.filtros.visao, busca: p.filtros.busca, cliente: p.filtros.cliente, status: p.filtros.status || 'all', pessoa: p.filtros.pessoa || 'all', tipo: p.filtros.tipo,
  atrasadas: p.filtros.atrasadas, data: p.filtros.data, dia: p.filtros.dia, ordem: p.ordem, carteira: p.filtros.carteira, calendario: p.calendario, id: p.id, cadastro: p.cadastro });

// §4 O lote. Cada ação pergunta antes; o status em lote não passa pelos portões e avisa.
export const marcarIntervalo = (ordemVisivel: string[], marcadas: string[], ultima: string, esta: string, marcar: boolean): string[] => {
  const a = ordemVisivel.indexOf(ultima), b = ordemVisivel.indexOf(esta);
  const trecho = a < 0 || b < 0 ? [esta] : ordemVisivel.slice(Math.min(a, b), Math.max(a, b) + 1), set = new Set(marcadas);
  trecho.forEach((id) => (marcar ? set.add(id) : set.delete(id)));
  return [...set];
};
// Os nomes mudam com o quadro: "demanda" nas solicitações, "peça" na Produção (o sistema atual dizia "demandas" para tudo).
export type NomeDoItem = { um: string; varios: string; marcado: string };
export const DEMANDA: NomeDoItem = { um: 'demanda', varios: 'demandas', marcado: 'a alterar' };
export const PECA: NomeDoItem = { um: 'peça', varios: 'peças', marcado: 'marcada' };
export const tituloDoLote = (n: number, o: NomeDoItem = DEMANDA) => (o === PECA ? `${n} ${pl(n, 'marcada', 'marcadas')}` : `${n} ${pl(n, 'demanda a alterar', 'demandas a alterar')}`);
export const statusComuns = <T extends { chave: string; rotulo: string; ativa?: boolean }>(catalogo: T[]) => catalogo.filter((o) => o.ativa !== false);
export const pulaConferencia = (status: string) => /^(aprovado|agendado|finalizado|feito)$/i.test(status.trim());
export function perguntaDoLote(acao: 'status' | 'prazo' | 'conclusao' | 'veiculacao' | 'grupo' | 'tipo' | 'prioridade' | 'captação', valor: string, n: number, o: NomeDoItem = DEMANDA) {
  const dem = `${n} ${pl(n, o.um, o.varios)}`;
  if (acao === 'prazo' || acao === 'conclusao' || acao === 'veiculacao') return { titulo: `Aplicar ${acao === 'prazo' ? 'prazo' : acao === 'veiculacao' ? 'veiculação' : 'conclusão'} ${pl(n, 'na', 'nas')} ${dem} ${pl(n, 'selecionada', 'selecionadas')}?`, texto: `Nova data: ${valor.slice(8, 10)}/${valor.slice(5, 7)}/${valor.slice(0, 4)}.`, botao: 'Aplicar data' };
  const texto = 'A alteração vale para todas as marcadas e cada uma fica registrada no histórico.';
  if (acao === 'status') return { titulo: `Aplicar status "${valor}" em ${dem}?`, texto: pulaConferencia(valor) ? `${texto} Em lote a conferência não acontece — ${dem} ${pl(n, 'vai', 'vão')} direto para "${valor}".` : texto, botao: `Alterar ${dem}` };
  return { titulo: `Aplicar ${acao} "${valor}" em ${dem}?`, texto, botao: `Alterar ${dem}` };
}
export type ModoDeResponsavel = 'adicionar' | 'remover' | 'so';
export const MODOS_DE_RESPONSAVEL: [ModoDeResponsavel, string][] = [['adicionar', 'Adicionar'], ['remover', 'Remover'], ['so', 'Deixar só']];
export const responsaveisDoLote = (atuais: string[], pessoa: string, modo: ModoDeResponsavel) => (modo === 'so' ? [pessoa] : modo === 'remover' ? atuais.filter((id) => id !== pessoa) : atuais.includes(pessoa) ? atuais : [...atuais, pessoa]);
export const perguntaDeResponsavel = (nome: string, modo: ModoDeResponsavel, n: number, o: NomeDoItem = DEMANDA) => `Aplicar ${modo === 'adicionar' ? `${nome} como responsável` : modo === 'remover' ? `a saída de ${nome}` : `só ${nome} como responsável`} em ${n} ${pl(n, o.um, o.varios)}?`;
export const corpoDoLote = {
  status: (item: string, rotulo: string) => ({ acao: 'status', item, para: chaveDeStatus(rotulo) }),
  data: (item: string, campo: 'prazo' | 'veiculacao', data: string) => ({ acao: campo, item, data }),
  responsaveis: (item: string, pessoas: string[]) => ({ acao: 'responsaveis', item, pessoas }),
  grupo: (item: string, grupo_id: string) => ({ acao: 'grupo', item, grupo_id }),
  tipo: (item: string, chave: string) => ({ acao: 'formato', item, para: chave ? [chave] : [] }),
  prioridade: (item: string, chave: string) => ({ acao: 'prioridade', item, para: chave ? [chave] : [] }),
  captacao: (item: string, chave: string) => ({ acao: 'captacao', item, para: chave ? [chave] : [] }),
  arquivar: (item: string, motivo: string) => ({ acao: 'remover', item, motivo }),
  restaurar: (item: string) => ({ acao: 'restaurar', item }),
};
export const fimDoLote = (acao: string, ok: number, falhas: string[], o: NomeDoItem = DEMANDA) => (falhas.length ? `${ok} ${pl(ok, 'atualizada', 'atualizadas')} · ${falhas.length} ${pl(falhas.length, 'falhou', 'falharam')}: ${falhas[0]}` : `✓ ${acao} aplicado em ${ok} ${pl(ok, o.um, o.varios)} · ${pl(ok, 'segue marcada', 'seguem marcadas')}`);
export const perguntaDeArquivar = (n: number, o: NomeDoItem = DEMANDA) => ({ titulo: `Arquivar ${n} ${o === PECA ? pl(n, 'peça', 'peças') : pl(n, 'solicitação', 'solicitações')}?`, texto: `${pl(n, 'Ela sai das listas e fica', 'Elas saem das listas e ficam')} no Arquivo por 15 dias, de onde ${pl(n, 'volta', 'voltam')} com um clique.`, botao: `Arquivar ${n}` });
export const TIPO_DE_DEMANDA_COLUNA = 'dropdown_mkv8d52z';
export const PRIORIDADE_COLUNA = 'color_mkwtgakv';
