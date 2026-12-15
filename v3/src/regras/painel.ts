// PAINEL DE TRABALHO (Produção), vista Semana: a régua, o dia em fases, o cartão da peça, a coluna de consulta e o
// "De olho". Item a item de v3/inventario/painel-de-trabalho.md (§1.1 a §1.5, §1.10, §2.1, §5.1).
// Módulo puro. tests/v3-painel.test.mjs compara com as regras do sistema atual (painel.gerado.js, de vybe-gestor.js).
import type { Peca } from './fila.ts';
import { somarDias } from './fila.ts';
import { VybeDono } from './dono.ts';
import { DEMANDA_CONCLUIDA, naCarteira, type Carteira } from './demandas.ts';
import { tipoDaPeca } from './equipes.ts';

export const ehSolicitacao = (d: Pick<Peca, 'origem'>) => d.origem === 'solicitacao';
// Concluída é só Finalizado; solicitação conclui pelos nomes do quadro dela (atividadeDoDiaConcluida, vybe-gestor.js:734).
// ACIDENTE CORRIGIDO (§13): a tela tinha três regras de "pronta" (lista do dia, fases e régua). No v3 a lista e as
// fases usam esta; a régua soma Para agendar e Agendado à parte, como "a postar", e diz isso.
export const concluida = (d: Pick<Peca, 'origem' | 'status'>) => (ehSolicitacao(d) ? DEMANDA_CONCLUIDA.includes(d.status) : d.status === 'Finalizado');

// A data que põe o item num dia (dataDoCartaoDia, :830): veiculação, ou prazo no modo Prazo; solicitação usa a
// conclusão (sem ela, o prazo).
export type ModoDeData = 'veiculacao' | 'prazo';
export const dataDoCartao = (d: Peca, modo: ModoDeData) => (ehSolicitacao(d) && modo !== 'prazo' ? d.conclusao_iso || d.prazo_iso || '' : modo === 'prazo' ? d.prazo_iso : d.veiculacao_iso);

// A semana: segunda a domingo.
// ACIDENTE CORRIGIDO (§1.3, §13.1): a régua parava nas bordas do mês de referência e "a semana está em X%" era a conta
// do mês. No v3 a semana anda livre e os números da semana são da semana.
export function semanaDe(dia: string): string[] {
  const [a, m, d] = dia.split('-').map(Number), x = new Date(a, m - 1, d), desde = (x.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_v, i) => somarDias(dia, i - desde));
}
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], MES_LONGO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], DIA_LONGO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const sem = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).getDay(); };
const n = (iso: string) => Number(iso.slice(8, 10)), mes = (iso: string) => Number(iso.slice(5, 7)) - 1;
export const diaCurto = (iso: string) => DIA[sem(iso)];
export const diaMes = (iso: string) => (iso ? `${n(iso)}/${iso.slice(5, 7)}` : '');
export const dataDeHoje = (hoje: string) => `${DIA_LONGO[sem(hoje)]}, ${n(hoje)} ${MES[mes(hoje)]}`;
export const rotuloDaSemana = (dias: string[]) => (mes(dias[0]) === mes(dias[6]) ? `${n(dias[0])} a ${n(dias[6])} de ${MES_LONGO[mes(dias[6])]}` : `${n(dias[0])} de ${MES_LONGO[mes(dias[0])]} a ${n(dias[6])} de ${MES_LONGO[mes(dias[6])]}`);
const pl = (q: number, um: string, varios: string) => (q === 1 ? um : varios);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// §2.1 Os filtros do painel.
export type Filtros = { carteira: Carteira; status: string; soPendentes: boolean; pessoas: string[]; modo: ModoDeData; soSemDono: boolean };
export const FILTROS_PADRAO: Filtros = { carteira: 'all', status: '', soPendentes: false, pessoas: [], modo: 'veiculacao', soSemDono: false };
// ACIDENTE CORRIGIDO (§2.1): o modo Prazo contava como "filtro ativo". Ele muda a data que vale, não esconde nada.
export const temFiltro = (f: Filtros) => f.carteira !== 'all' || Boolean(f.status) || f.soPendentes || f.pessoas.length > 0 || f.soSemDono;
export const limpar = (): Filtros => FILTROS_PADRAO;
// Status e "Só pendentes" se excluem (filterByStatus / togglePendingOnly).
export const escolherStatus = (f: Filtros, status: string): Filtros => ({ ...f, status: f.status === status ? '' : status, soPendentes: false });
export const alternarPendentes = (f: Filtros): Filtros => ({ ...f, soPendentes: !f.soPendentes, status: '' });
export const alternarPessoa = (f: Filtros, id: string): Filtros => ({ ...f, pessoas: f.pessoas.includes(id) ? f.pessoas.filter((x) => x !== id) : [...f.pessoas, id] });
export const semDono = (d: Pick<Peca, 'responsavel_ids' | 'responsaveis'>) => !d.responsavel_ids.length && !d.responsaveis.length;

// itensDaSemanaGestor (:721): peças e solicitações com a data do cartão num dos dias, na carteira, cada uma uma vez.
export function itensDaSemana(pecas: Peca[], dias: string[], f: Pick<Filtros, 'carteira' | 'modo'>, carteiraDe: (c: string) => string): Peca[] {
  const na = new Set(dias), vistos = new Set<string>();
  return pecas.filter((d) => { if (!na.has(dataDoCartao(d, f.modo)) || !naCarteira(d, f.carteira, carteiraDe) || vistos.has(d.id)) return false; vistos.add(d.id); return true; });
}
// filtrarItensDoDia (:888): pessoa, status ou "Só pendentes"; e "sem dono" (só abertos sem responsável).
export function filtrarDoDia(itens: Peca[], f: Filtros): Peca[] {
  let fi = itens;
  if (f.pessoas.length) fi = fi.filter((d) => d.responsavel_ids.some((r) => f.pessoas.includes(r)));
  if (f.soPendentes) fi = fi.filter((d) => !concluida(d)); else if (f.status) fi = fi.filter((d) => d.status === f.status);
  if (f.soSemDono) fi = fi.filter((d) => !concluida(d) && semDono(d));
  return fi;
}
// Pendências do dia (:902): solicitações não concluídas, sem data ou com data anterior ao dia, da mais antiga à sem data.
export function pendenciasDoDia(pecas: Peca[], dia: string, f: Filtros, carteiraDe: (c: string) => string): Peca[] {
  const base = filtrarDoDia(pecas.filter((d) => ehSolicitacao(d) && naCarteira(d, f.carteira, carteiraDe)), f);
  return base.filter((d) => { const data = dataDoCartao(d, f.modo); return !concluida(d) && !(data && data >= dia); })
    .map((d, i) => [d, i] as const).sort((a, b) => (dataDoCartao(a[0], f.modo) || '9999').localeCompare(dataDoCartao(b[0], f.modo) || '9999') || a[1] - b[1]).map(([d]) => d);
}

// As abas da semana: Redes (o que não é solicitação), Demandas (as solicitações do dia) e Pendências.
export type Aba = 'social' | 'demandas' | 'pendencias';
export const ABAS: [Aba, string][] = [['social', 'Redes'], ['demandas', 'Demandas'], ['pendencias', 'Pendências']];
export const listaDaAba = (doDia: Peca[], pendencias: Peca[], aba: Aba) => (aba === 'pendencias' ? pendencias : doDia.filter((d) => (aba === 'demandas' ? ehSolicitacao(d) : !ehSolicitacao(d))));
export const VAZIO_DA_ABA: Record<Aba, string> = { social: 'Nada marcado neste dia.', demandas: 'Nenhuma entrega neste dia.', pendencias: 'Nada atrasado ou sem data.' };

// §5.1 As etapas da peça, lidas do status (pv2Etapas, :2176). Vídeo e motion trocam Texto/Arte por Roteiro/Edição.
export function etapaDaVez(d: Peca): number {
  const st = String(d.status || '').toLocaleLowerCase('pt-BR');
  return VybeDono.util.finalizado(d.status) ? 5 : /agend|aprovad|pronta/.test(st) ? 4 : /aprova|revis/.test(st) ? 3 : /andamento|execu|produ|altera|ajuste|corre|edi/.test(st) ? 2 : d.tem_briefing === false || /briefing|info|nova/.test(st) ? 0 : 1;
}
export const nomesDasEtapas = (d: Pick<Peca, 'formato' | 'nome'>) => (['audiovisual', 'motion'].includes(tipoDaPeca(d)) ? ['Briefing', 'Roteiro', 'Edição', 'Aprovação', 'Publicar'] : ['Briefing', 'Texto', 'Arte', 'Aprovação', 'Publicar']);
export const rotuloDaEtapa = (d: Peca) => { const k = etapaDaVez(d); return k >= 5 ? 'Publicada' : `Etapa: ${nomesDasEtapas(d)[k]}`; };

// As fases do dia (PV2_FASES, pv2FaseDaPeca, :3362): Precisa fazer, Sendo feito, Para agendar, Finalizado.
export const FASES = ['Precisa fazer', 'Sendo feito', 'Para agendar', 'Finalizado'] as const;
export function faseDaPeca(d: Peca): number {
  if (concluida(d)) return 3;
  const vez = etapaDaVez(d);
  return vez >= 5 ? 2 : vez <= 1 ? 0 : vez <= 3 ? 1 : 2;
}
export const grupoPorStatus = (status: string) => { const s = String(status || '').toLocaleLowerCase('pt-BR'); return s === 'agendado' ? 3 : s === 'para agendar' ? 2 : /aprova/.test(s) ? 1 : 0; };
// Ordem do dia (pv2OrdenarPorFase, :3368): fase; prazo vencido mais antigo; hora de publicar; Para agendar antes de
// Agendado; cliente.
export function ordenarPorFase(lista: Peca[], hoje: string, horas: Record<string, string> = {}): Peca[] {
  const vencido = (d: Peca) => (d.prazo_iso && d.prazo_iso < hoje && !concluida(d) ? d.prazo_iso : '9999-12-31'), hora = (d: Peca) => horas[d.id] || '99:99';
  return lista.map((d, i) => [faseDaPeca(d), d, i] as const).sort(([fa, a, ia], [fb, b, ib]) => fa - fb || vencido(a).localeCompare(vencido(b)) || hora(a).localeCompare(hora(b)) || grupoPorStatus(a.status) - grupoPorStatus(b.status)
    || String(a.clientes[0] || '').localeCompare(String(b.clientes[0] || ''), 'pt-BR') || ia - ib).map(([, d]) => d);
}
export const contarFases = (lista: Peca[]) => lista.reduce((c, d) => { c[faseDaPeca(d)] += 1; return c; }, [0, 0, 0, 0]);
// Grade: até 7 abertas por dia; as concluídas ficam recolhidas (PV2_POR_DIA).
export const POR_DIA = 7;
export function peDoDia(abertas: number, concluidas: number, aberto: boolean, dia: string) {
  const mais = Math.max(0, abertas - POR_DIA);
  if (aberto) return { texto: 'Recolher', rotulo: `Recolher ${diaMes(dia)}`, dica: '' };
  if (!mais && !concluidas) return null;
  const dica = [mais ? `${mais} a mais` : '', concluidas ? `${concluidas} ${pl(concluidas, 'pronta recolhida', 'prontas recolhidas')}` : ''].filter(Boolean).join(' · ');
  return { texto: `${mais ? `+${mais}` : 'Ver'}${concluidas ? ` · ${concluidas} ${pl(concluidas, 'pronta', 'prontas')}` : ''}`, rotulo: `Mostrar tudo de ${diaMes(dia)}`, dica };
}

// §5.1 O cartão.
export const tom = (status: string): 'perigo' | 'ajuste' | 'pronto' | '' => { const s = String(status || '').toLocaleLowerCase('pt-BR'); return /atras|vencid/.test(s) ? 'perigo' : /altera|ajuste|corre|refaz/.test(s) ? 'ajuste' : /finaliz|feito|conclu|publicad|postad/.test(s) ? 'pronto' : ''; };
export function titulo(d: Pick<Peca, 'nome' | 'formato'>): string {
  const nome = String(d.nome || '').trim(), formato = String(d.formato || '').trim();
  return !formato || formato === '—' || nome.toLocaleLowerCase('pt-BR').startsWith(formato.toLocaleLowerCase('pt-BR')) ? nome : `${formato} · ${nome}`;
}
// O "quando" da linha (d3pQuando, :3290): aberta de um dia que passou diz a data vencida; senão o prazo, se for outro dia.
export function quando(d: Peca, data: string, hoje: string): { texto: string; tom: '' | 'perigo' | 'ajuste'; dica?: string } {
  if (concluida(d)) return { texto: '', tom: '' };
  if (data && data < hoje) { const q = Math.round((Date.parse(hoje) - Date.parse(data)) / 864e5); return { texto: `${data === d.prazo_iso && data !== d.veiculacao_iso ? 'prazo' : ehSolicitacao(d) ? 'concl.' : 'veic.'} ${diaMes(data)}`, dica: q === 1 ? 'venceu ontem' : `venceu há ${q} dias`, tom: 'perigo' }; }
  if (d.prazo_iso && d.prazo_iso !== data) return { texto: `prazo ${diaMes(d.prazo_iso)}`, tom: d.prazo_iso < hoje ? 'perigo' : d.prazo_iso === hoje ? 'ajuste' : '' };
  return { texto: '', tom: '' };
}
export const datasDoCartao = (d: Peca) => (ehSolicitacao(d) ? [d.prazo_iso ? `prazo ${diaMes(d.prazo_iso)}` : '', d.conclusao_iso ? `conclusão ${diaMes(d.conclusao_iso)}` : ''] : [d.prazo_iso ? `prazo ${diaMes(d.prazo_iso)}` : '', d.veiculacao_iso ? `veic. ${diaMes(d.veiculacao_iso)}` : '']).filter(Boolean).join(' · ') || 'Sem data';
export const clienteDoCartao = (d: Pick<Peca, 'clientes'>) => (d.clientes.length ? `${d.clientes[0]}${d.clientes.length > 1 ? ` +${d.clientes.length - 1}` : ''}` : 'Sem cliente');
// §3.7 A hora de publicação: só peça de conteúdo com id numérico.
export const aceitaHora = (d: Pick<Peca, 'id' | 'origem'>) => !ehSolicitacao(d) && /^(vybe:)?[0-9]{1,20}$/.test(d.id);
export const horaCurta = (h: string) => (/^\d{2}:00$/.test(h) ? `${Number(h.slice(0, 2))}h` : h.replace(':', 'h'));
export const corpoDaHora = (item: string, hora: string) => ({ item, publicar_hora: hora || null });
export const avisoDaHora = (hora: string) => (hora ? `Publica às ${horaCurta(hora)}.` : 'Hora de publicação tirada.');

// §1.3 A régua: por dia, prontas / total e o detalhe. Solicitação só conta como pronta quando concluída.
export function regua(itens: Peca[], dias: string[], modo: ModoDeData, hoje: string) {
  const p = VybeDono.util.previaDaSemana<Peca>({ itens, dias, dataDe: (d) => dataDoCartao(d, modo), hoje, concluida, faseDe: (d) => (ehSolicitacao(d) ? '' : VybeDono.util.faseDaPronta(d)) });
  return p.porDia.map((c) => {
    const detalhe = c.prontas ? detalheDasProntas(c) : '';
    return { dia: c.dia, total: c.total, prontas: c.prontas, finalizadas: c.finalizadas, aPostar: c.paraAgendar + c.agendadas, detalhe,
      dica: `Ver ${diaCurto(c.dia)} ${n(c.dia)} · ${c.prontas} de ${c.total} ${pl(c.prontas, 'pronta', 'prontas')}${detalhe ? `: ${detalhe}` : ''}` };
  });
}
export const detalheDasProntas = (c: { finalizadas: number; paraAgendar: number; agendadas: number }) => [`${c.finalizadas} ${pl(c.finalizadas, 'finalizada', 'finalizadas')}`, c.paraAgendar ? `${c.paraAgendar} para agendar` : '', c.agendadas ? `${c.agendadas} ${pl(c.agendadas, 'agendada', 'agendadas')}` : ''].filter(Boolean).join(' · ');
// O dia escolhido: o guardado se é desta semana; senão hoje, se hoje é desta semana; senão o primeiro dia.
export const diaEscolhido = (guardado: string, dias: string[], hoje: string) => (dias.includes(guardado) ? guardado : dias.includes(hoje) ? hoje : dias[0]);
export function tituloDoDia(dia: string, hoje: string, r?: { prontas: number; total: number; detalhe: string }): string {
  const base = `${dia === hoje ? 'Hoje, ' : ''}${dia === hoje ? diaCurto(dia) : cap(diaCurto(dia))} ${n(dia)}`;
  return r ? `${base} · ${r.prontas} de ${r.total} ${pl(r.prontas, 'pronta', 'prontas')}${r.prontas && r.detalhe ? ` (${r.detalhe})` : ''}` : base;
}
export const cabecaDoDia = (dia: string, hoje: string) => (dia === hoje ? `Hoje · ${diaCurto(dia)} ${n(dia)}` : `${cap(diaCurto(dia))} ${n(dia)}`);
export const linhaDoDia = (hoje: string, dias: string[], feitas: number, total: number) => `${dataDeHoje(hoje)} · semana de ${n(dias[0])} a ${n(dias[6])} · ${feitas} de ${total} ${pl(feitas, 'pronta', 'prontas')}`;

// §1.2 A coluna de consulta.
// O cartão laranja (pv2PintarAlto, :2336): o que publica hoje e não está pronto. Os números de hoje são sempre pela
// veiculação e só de peças; "sem dono" conta peças e solicitações de hoje.
export function laranja(naCarteiraTodas: Peca[], daSemana: Peca[], hoje: string, modo: ModoDeData) {
  const pecas = naCarteiraTodas.filter((d) => !ehSolicitacao(d)), deHoje = pecas.filter((d) => d.veiculacao_iso === hoje), pend = deHoje.filter((d) => d.status !== 'Finalizado');
  const semDonoHoje = naCarteiraTodas.filter((d) => dataDoCartao(d, modo) === hoje && !concluida(d) && semDono(d)).length;
  const pendentes = daSemana.filter((d) => d.status === 'A Fazer' || d.status === 'Falta D.A').length;
  const total = daSemana.length, feitas = daSemana.filter(concluida).length, pct = total ? Math.round((feitas / total) * 100) : 0;
  const h = deHoje.length, p = pend.length;
  const tituloDoCartao = !h ? 'Hoje não publica nada' : p === h ? pl(h, 'publica hoje e não está pronta', 'publicam hoje, nenhuma pronta') : p ? `de ${h} de hoje ainda ${pl(p, 'não está pronta', 'não estão prontas')}` : pl(h, 'publica hoje, já pronta', 'publicam hoje, todas prontas');
  const botoes: { id: 'distribuir' | 'hoje' | 'pendentes'; texto: string }[] = [];
  if (semDonoHoje) botoes.push({ id: 'distribuir', texto: semDonoHoje === 1 ? 'Distribuir a sem dono' : `Distribuir as ${semDonoHoje}` });
  if (p) botoes.push({ id: 'hoje', texto: p === 1 ? 'Ver a de hoje' : `Ver as ${p}` }); else if (pendentes) botoes.push({ id: 'pendentes', texto: 'Ver pendentes' }); else if (h) botoes.push({ id: 'hoje', texto: 'Ver as de hoje' });
  return { numero: h ? (p || h) : null, titulo: tituloDoCartao, apoio: `${semDonoHoje ? `${semDonoHoje} ainda sem dono. ` : ''}A semana está em ${pct}%.`, botoes, hoje: h, pendentes: p, semDonoHoje, pct, feitas, total };
}
// Carga de hoje (:2361): abertas com data de hoje, por responsável; as cinco pessoas com mais.
export const LIMITE_DO_DIA = 5;
export function cargaDeHoje(naCarteiraTodas: Peca[], pessoas: { id: string; nome: string }[], hoje: string, modo: ModoDeData) {
  const conta = new Map<string, number>();
  for (const d of naCarteiraTodas) if (!concluida(d) && dataDoCartao(d, modo) === hoje) for (const r of d.responsavel_ids) conta.set(r, (conta.get(r) || 0) + 1);
  return [...conta.entries()].map(([id, q]) => ({ id, nome: pessoas.find((x) => x.id === id)?.nome || '', n: q, tom: q > LIMITE_DO_DIA ? 'perigo' as const : q / LIMITE_DO_DIA > 0.6 ? 'ajuste' as const : '' as const }))
    .filter((x) => x.nome).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, 5);
}
// Onde a semana trava (:2368): os abertos da semana, pela expressão no status.
export function ondeTrava(daSemana: Peca[]) {
  const abertos = daSemana.filter((d) => !concluida(d));
  return ([['Falta informação do cliente', /info/i, 'perigo'], ['Em alteração', /altera|ajuste|corre/i, 'ajuste'], ['Falta direção de arte', /falta d\.?\s?a/i, 'ajuste']] as const)
    .map(([nome, exp, t]) => ({ nome, tom: t, n: abertos.filter((d) => exp.test(d.status)).length, status: [...new Set(abertos.filter((d) => exp.test(d.status)).map((d) => d.status))] })).filter((x) => x.n).sort((a, b) => b.n - a.n);
}
// §1.10 De olho: sem dono na semana (peças e solicitações abertas) e vencidas e de hoje (peças abertas com a data até hoje).
export const semDonoNaSemana = (daSemana: Peca[]) => daSemana.filter((d) => !concluida(d) && semDono(d)).length;
export const vencidasEDeHoje = (naCarteiraTodas: Peca[], hoje: string, f: Filtros) => filtrarDoDia(naCarteiraTodas.filter((d) => !ehSolicitacao(d)), { ...f, status: '', soPendentes: false, soSemDono: false }).filter((d) => { const data = dataDoCartao(d, f.modo); return !concluida(d) && Boolean(data) && data <= hoje; });

// Preferência do desenho dos dias: a mesma chave do sistema atual ('grade' = todos os dias; o resto = um dia).
export const CHAVE_DO_LAYOUT = 'vybeDiasLayout';
export type Desenho = 'dia' | 'grade';
export const lerDesenho = (cru: string | null): Desenho => (cru === 'grade' ? 'grade' : 'dia');
export const guardarDesenho = (d: Desenho) => (d === 'grade' ? 'grade' : 'colunas');

// §1.5 "POR CLIENTE" (renderWeek e renderClientCard, vybe-gestor.js:1214 e :565): um cartão por cliente, só com as
// peças de conteúdo da semana (peça de dois clientes aparece nos dois). Ordem: nome; quem tem tudo Finalizado por
// último; com "Crítico primeiro", menos posts primeiro. Os filtros de pessoa e de status valem dentro do cartão;
// cliente sem peça no recorte não aparece.
export const MINIMO_DE_POSTS = 3;
export type CartaoDoCliente = { cliente: string; itens: Peca[]; posts: string; abaixo: boolean; feitas: number; pct: number; progresso: string; tom: 'feito' | 'pendente' | ''; porDia: { dia: string; itens: Peca[] }[] };
export function porCliente(daSemana: Peca[], f: Filtros, dias: string[], critico: boolean): CartaoDoCliente[] {
  const mapa = new Map<string, Peca[]>();
  for (const d of daSemana) if (!ehSolicitacao(d)) for (const c of d.clientes.length ? d.clientes : ['Sem cliente']) { if (!mapa.has(c)) mapa.set(c, []); mapa.get(c)!.push(d); }
  const tudoFeito = (l: Peca[]) => l.length > 0 && l.every((d) => d.status === 'Finalizado');
  let nomes = [...mapa.keys()].sort();
  nomes = nomes.map((n, i) => [n, i] as const).sort((a, b) => Number(tudoFeito(mapa.get(a[0])!)) - Number(tudoFeito(mapa.get(b[0])!)) || a[1] - b[1]).map(([n]) => n);
  if (critico) nomes = nomes.map((n, i) => [n, i] as const).sort((a, b) => mapa.get(a[0])!.length - mapa.get(b[0])!.length || a[1] - b[1]).map(([n]) => n);
  const out: CartaoDoCliente[] = [];
  for (const cliente of nomes) {
    let fi = mapa.get(cliente)!;
    if (f.pessoas.length) fi = fi.filter((d) => d.responsavel_ids.some((r) => f.pessoas.includes(r)));
    if (f.soPendentes) fi = fi.filter((d) => d.status !== 'Finalizado'); else if (f.status) fi = fi.filter((d) => d.status === f.status);
    if (f.soSemDono) fi = fi.filter((d) => !concluida(d) && semDono(d));
    if (!fi.length) continue;
    const itens = fi.map((d, i) => [d, i] as const).sort((a, b) => dataDoCartao(a[0], f.modo).localeCompare(dataDoCartao(b[0], f.modo)) || a[1] - b[1]).map(([d]) => d);
    const feitas = itens.filter((d) => d.status === 'Finalizado').length, pct = Math.round((feitas / itens.length) * 100);
    const pendente = itens.some((d) => ['A Fazer', 'Falta D.A', 'Pode Fazer', 'Aguardo', 'Alteração'].includes(d.status));
    out.push({ cliente, itens, posts: `${itens.length} ${pl(itens.length, 'post', 'posts')}`, abaixo: itens.length < MINIMO_DE_POSTS, feitas, pct, progresso: `${feitas}/${itens.length} (${pct}%)`,
      tom: feitas === itens.length ? 'feito' : pendente ? 'pendente' : '', porDia: dias.map((dia) => ({ dia, itens: itens.filter((d) => dataDoCartao(d, f.modo) === dia) })) });
  }
  return out;
}
// A linha da peça no cartão do cliente: o dia da semana e a data, "Atrasado" no modo Prazo com o prazo vencido, e o
// destaque de urgente (hoje ou amanhã e ainda não Finalizado, Agendado nem Para agendar).
export function linhaDoCliente(d: Peca, modo: ModoDeData, hoje: string) {
  const data = dataDoCartao(d, modo);
  return { quando: data ? `${cap(diaCurto(data))} ${data.slice(8, 10)}/${data.slice(5, 7)}` : 'Sem data', atrasado: modo === 'prazo' && Boolean(d.prazo_iso) && d.prazo_iso < hoje && !concluida(d),
    urgente: !['Finalizado', 'Agendado', 'Para agendar'].includes(d.status) && (data === hoje || data === somarDias(hoje, 1)) };
}
// "Menos de 3 posts": os clientes com menos de três peças na semana à vista (sem os filtros de pessoa e de status).
// DIFERENÇA ASSUMIDA: o sistema atual contava os clientes com menos de 3 em alguma semana do mês de referência.
export const clientesComPoucosPosts = (daSemana: Peca[]) => porCliente(daSemana, FILTROS_PADRAO, [], false).filter((c) => c.abaixo).length;
