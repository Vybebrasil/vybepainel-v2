// AGENDA E CAPTAÇÕES (inventário v3/inventario/agenda-e-captacoes.md; contas de vybe-captacoes.js): o evento do Google com
// a captação do painel ligada, o estado de cada captação, as peças esperando, a fila por cliente, o que precisa de alguém
// nos próximos 30 dias, o cartão laranja e os textos da Semana, do Mês e do Dia. Módulo puro: hoje e a hora vêm de fora.
import { somarDias } from './fila.ts';

export type Tipo = 'captacao' | 'reuniao' | 'outro';
export type PecaDaCaptacao = { id: number | string; titulo: string; formato?: string; briefing?: string; prazo?: string | null; veiculacao?: string | null; tipo?: 'foto' | 'video' | 'outro'; status?: string; status_cor?: string; captacao?: string; gravado?: boolean; roteiro_doc?: { titulo?: string; link?: string } | null };
export type PecaDaFila = PecaDaCaptacao & { clientes?: { id: string | number; nome: string }[]; sem_material?: boolean; status_chave?: string };
export type Captacao = { id: number | string; cliente_id?: string | number; cliente?: string; dia: string; inicio?: string | null; fim?: string | null; local?: string; observacao?: string; estado: 'agendada' | 'gravada'; na_agenda?: boolean; evento_google?: string; evento_do_painel?: boolean; aviso?: string;
  drive_link?: string; fechada_em?: string; observacao_final?: string; fechada_por?: string; pecas: PecaDaCaptacao[] };
export type EventoCru = { id: string; titulo: string; dia: string; horario?: string; inicio?: string; fim?: string; local?: string; link?: string; tipo: Tipo; cliente_id?: string | number; cliente?: string; cliente_manual?: boolean; captacao_id?: number | string | null };
export type Estado = { tom: 'ok' | 'fechar' | 'alerta' | 'atencao'; texto: string; chave?: 'gravada' | 'fechar' };
export type Evento = EventoCru & { nossa: Captacao | null; estado: Estado | null };
export type Resposta = { captacoes?: Captacao[]; clientes?: { id: string | number; nome: string }[]; agenda?: EventoCru[]; proximas?: EventoCru[]; recentes?: EventoCru[]; aviso_agenda?: string };
export type Dados = { captacoes: Captacao[]; agenda: EventoCru[]; proximas: EventoCru[]; recentes: EventoCru[]; pecas: PecaDaFila[]; verParadas: boolean };
export type Relogio = { hoje: string; agora: string };

export const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], DIA_LONGO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const data = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const semSinais = (t: unknown) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const mesmo = (a: unknown, b: unknown) => a != null && b != null && a !== '' && String(a) === String(b);
export const segunda = (iso: string) => somarDias(iso, -((data(iso).getDay() + 6) % 7));
export const minutos = (h?: string | null) => { const m = String(h || '').match(/^(\d{2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export const hora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const diaDaSemana = (iso: string) => DIA[data(iso).getDay()];
export const diasAte = (iso: string, hoje: string) => Math.round((data(iso).getTime() - data(hoje).getTime()) / 864e5);
export const TIPOS: Record<Tipo, string> = { captacao: 'Captação', reuniao: 'Reunião', outro: 'Compromisso' };
export const TIPOS_DA_LEGENDA: [Tipo, string, string, string][] = [['captacao', 'captação', 'captação', 'captações'], ['reuniao', 'reunião', 'reunião', 'reuniões'], ['outro', 'compromisso', 'compromisso', 'compromissos']];
// "Hoje", "Ontem", "Amanhã", o dia da semana a até 6 dias, senão D/MM (d3agQuando, :1324).
export function quando(dia: string, hoje: string): string { const n = diasAte(dia, hoje); return n === 0 ? 'Hoje' : n === -1 ? 'Ontem' : n === 1 ? 'Amanhã' : n > -7 && n < 7 ? diaDaSemana(dia) : `${Number(dia.slice(8))}/${dia.slice(5, 7)}`; }
// "Hoje", "Amanhã" ou "Quinta 10/12" (captDiaLongo, :362).
export function diaLongo(dia: string, hoje: string): string { const n = diasAte(dia, hoje); return n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : `${cap(DIA_LONGO[data(dia).getDay()])} ${dia.slice(8, 10)}/${dia.slice(5, 7)}`; }
export const diaCurto = (iso?: string | null) => (iso ? `${diaDaSemana(iso)}, ${iso.slice(8, 10)}/${iso.slice(5, 7)}` : 'sem data');
export const horario = (e: { inicio?: string | null; fim?: string | null }) => (e.inicio ? `${e.inicio}${e.fim ? `–${e.fim}` : ''}` : 'Dia inteiro');

// O título do bloco (agPartesDoTitulo, :147): na captação, o cliente sem o "Captação -"; na reunião e no compromisso, o
// nome do evento sem o cliente, que vai embaixo.
export function partesDoTitulo(e: Pick<EventoCru, 'titulo' | 'tipo' | 'cliente'>): { nome: string; resto: string } {
  const borda = /^[\s\-–·:]+|[\s\-–·:]+$/g, nomes = e.cliente ? [e.cliente, e.cliente.replace(/\s*\([^)]*\)\s*/g, ' ').trim()] : [];
  if (e.tipo && e.tipo !== 'captacao') {
    const t = String(e.titulo || ''), achado = nomes.map((n) => ({ n, i: n ? semSinais(t).indexOf(semSinais(n)) : -1 })).find((x) => x.i >= 0);
    const sem = achado ? (t.slice(0, achado.i) + t.slice(achado.i + achado.n.length)).replace(borda, '') : t;
    return { nome: sem || t || 'Sem título', resto: e.cliente && (sem || !achado) ? e.cliente : '' };
  }
  let resto = String(e.titulo || '').replace(/^\s*(capta[çc][ãa]o|grava[çc][ãa]o|gavacao)\b\s*[-–·:]?\s*/i, '');
  for (const n of nomes) { const i = n ? semSinais(resto).indexOf(semSinais(n)) : -1; if (i >= 0) { resto = resto.slice(0, i) + resto.slice(i + n.length); break; } }
  resto = resto.replace(/\s*[-–·]\s*(?=[-–·])/g, '').replace(borda, '');
  if (e.cliente && resto && semSinais(e.cliente).includes(semSinais(resto))) resto = '';
  return { nome: e.cliente || cap(resto) || e.titulo || 'Sem título', resto: e.cliente ? resto : '' };
}

// Peças: o prazo em palavras, o roteiro, as paradas e as que esperam captação de um cliente (:366-391).
export function prazoDaPeca(p: Pick<PecaDaCaptacao, 'prazo' | 'veiculacao'>, hoje: string): { texto: string; tom: '' | 'alerta' | 'atencao' } {
  const iso = p.prazo || p.veiculacao; if (!iso) return { texto: 'sem prazo', tom: '' };
  const n = diasAte(iso, hoje);
  return n < 0 ? { texto: n === -1 ? 'venceu ontem' : `venceu há ${-n} dias`, tom: 'alerta' } : n === 0 ? { texto: 'vence hoje', tom: 'atencao' } : n <= 3 ? { texto: `vence em ${pl(n, 'dia', 'dias')}`, tom: 'atencao' } : { texto: `prazo ${diaCurto(iso)}`, tom: '' };
}
export const temRoteiro = (p: Pick<PecaDaCaptacao, 'briefing' | 'roteiro_doc'>) => Boolean(String(p.briefing || '').trim() || p.roteiro_doc);
export const DIAS_DE_PARADA = 30;
export const parada = (p: Pick<PecaDaCaptacao, 'prazo' | 'veiculacao'>, hoje: string) => { const iso = p.prazo || p.veiculacao; return Boolean(iso) && diasAte(iso!, hoje) < -DIAS_DE_PARADA; };
export const pecasVivas = (D: Dados, hoje: string) => D.pecas.filter((p) => D.verParadas || !parada(p, hoje));
export const ehDeFotos = (e?: { titulo?: string } | null) => /banco de (imagem|imagens|foto|fotos)|\bfotos?\b|fotografia|ensaio/.test(semSinais(e?.titulo));
export const pendentesDo = (D: Dados, hoje: string, cliente: unknown, e: { titulo?: string } | null = null) => pecasVivas(D, hoje).filter((p) => cliente != null && cliente !== '' && p.clientes?.some((c) => mesmo(c.id, cliente)) && (!e || !p.sem_material || (p.tipo === 'foto') === ehDeFotos(e)));
export const faltaDaPeca = (p: Pick<PecaDaCaptacao, 'tipo'>) => (p.tipo === 'foto' ? 'sem banco de fotos' : 'sem captação');

// Já aconteceu, dá para fechar, falta fechar (:420-433).
export function jaAconteceu(e: Pick<EventoCru, 'dia' | 'inicio' | 'fim'>, r: Relogio): boolean {
  if (e.dia !== r.hoje) return e.dia < r.hoje;
  const fim = minutos(e.fim) ?? minutos(e.inicio); return fim !== null && fim <= (minutos(r.agora) ?? 0);
}
export const fechavel = (e: Pick<Evento, 'tipo' | 'nossa' | 'cliente_id'>) => e.tipo === 'captacao' && !e.nossa?.fechada_em && e.nossa?.estado !== 'gravada' && Boolean(e.nossa || e.cliente_id);
export const FECHAR_DESDE = '2026-10-26';
export const faltaFechar = (e: Pick<Evento, 'tipo' | 'nossa' | 'cliente_id' | 'dia' | 'inicio' | 'fim'>, r: Relogio) => fechavel(e) && e.dia >= FECHAR_DESDE && jaAconteceu(e, r);

// O estado da captação, o mesmo no bloco, na lista e no cartão (captEstado, :398).
export function estadoDe(e: Omit<Evento, 'estado'>, D: Dados, r: Relogio): Estado | null {
  if (e.tipo !== 'captacao') return null;
  const k = e.nossa;
  if (k?.fechada_em || k?.estado === 'gravada') return { tom: 'ok', texto: 'Gravada', chave: 'gravada' };
  if (faltaFechar(e, r)) return { tom: 'fechar', texto: 'Falta fechar', chave: 'fechar' };
  if (k) {
    const falta = k.pecas.filter((p) => !p.gravado && !temRoteiro(p)).length, gravadas = k.pecas.filter((p) => p.gravado).length;
    if (k.aviso) return { tom: 'alerta', texto: 'Fora do Google Agenda' };
    if (k.pecas.length && gravadas === k.pecas.length) return { tom: 'ok', texto: 'Gravada', chave: 'gravada' };
    return falta ? { tom: 'atencao', texto: `${pl(falta, 'peça', 'peças')} sem roteiro` } : { tom: 'ok', texto: `Pronta · ${pl(k.pecas.length, 'peça', 'peças')}` };
  }
  if (!e.cliente_id) return { tom: 'alerta', texto: 'Cliente não reconhecido' };
  const n = pendentesDo(D, r.hoje, e.cliente_id, e).length;
  return n ? { tom: 'atencao', texto: pl(n, 'peça esperando', 'peças esperando') } : { tom: 'alerta', texto: 'Nada no sistema' };
}
export const seloDe = (x: Estado | null) => (!x || x.tom === 'ok' ? '' : x.texto === 'Nada no sistema' ? 'sem peças' : x.texto === 'Cliente não reconhecido' ? 'sem cliente' : x.texto.charAt(0).toLowerCase() + x.texto.slice(1));

// Os eventos do Google com a captação do painel; a captação que não está no Google vira evento "k<id>" (captComNossas, :462).
export function comNossas(lista: EventoCru[], D: Dados, r: Relogio, de = '', ate = ''): Evento[] {
  const nossas = new Map(D.captacoes.map((k) => [String(k.id), k])), no = (dia: string) => !de || (dia >= de && dia <= ate);
  const fora: Omit<Evento, 'estado'>[] = lista.filter((e) => no(e.dia)).map((e) => ({ ...e, nossa: (e.captacao_id != null && nossas.get(String(e.captacao_id))) || null }));
  for (const k of D.captacoes) if (!fora.some((e) => e.nossa?.id === k.id) && no(k.dia)) fora.push({ id: `k${k.id}`, titulo: `Captação · ${k.cliente || ''}`, dia: k.dia, inicio: k.inicio || '', fim: k.fim || '', tipo: 'captacao', local: k.local, cliente: k.cliente, cliente_id: k.cliente_id, nossa: k });
  return fora.map((e) => ({ ...e, estado: estadoDe(e, D, r) }));
}
// Onde o cartão e as janelas acham o evento (captTodos, :471): a semana aberta, as próximas e as recentes, sem repetir.
// A captação que já apareceu ligada a um evento do Google não volta como evento "k<id>" (no sistema atual voltava).
export function todos(D: Dados, r: Relogio, de: string, ate: string): Evento[] {
  const vistos = new Set<string>(), l = [...comNossas(D.agenda, D, r, de, ate), ...comNossas(D.proximas, D, r), ...comNossas(D.recentes, D, r)].filter((e) => !vistos.has(e.id) && Boolean(vistos.add(e.id)));
  const ligadas = new Set(l.filter((e) => !String(e.id).startsWith('k') && e.nossa).map((e) => String(e.nossa!.id)));
  return l.filter((e) => !(String(e.id).startsWith('k') && e.nossa && ligadas.has(String(e.nossa.id))));
}
const ordemDoDia = (a: EventoCru, b: EventoCru) => (a.dia + (a.inicio || '')).localeCompare(b.dia + (b.inicio || ''));

// A fila por cliente (captFila, :443): a peça de vários clientes entra no primeiro; das mais vencidas para as outras.
export function fila(D: Dados, hoje: string) {
  const grupos = new Map<string, { cliente: { id: string | number; nome: string }; pecas: PecaDaFila[] }>();
  for (const p of pecasVivas(D, hoje)) { const c = p.clientes?.[0] || { id: '', nome: 'Sem cliente' }, k = String(c.id); if (!grupos.has(k)) grupos.set(k, { cliente: c, pecas: [] }); grupos.get(k)!.pecas.push(p); }
  const proximaDo = (id: unknown) => [...D.proximas, ...D.agenda.filter((e) => e.tipo === 'captacao')].filter((e) => mesmo(e.cliente_id, id) && e.dia >= hoje).sort(ordemDoDia)[0] || null;
  return [...grupos.values()].map((g) => { const pecas = [...g.pecas].sort((a, b) => String(a.prazo || a.veiculacao || '9999').localeCompare(String(b.prazo || b.veiculacao || '9999')));
    return { cliente: g.cliente, pecas, vencidas: pecas.filter((p) => prazoDaPeca(p, hoje).tom === 'alerta').length, semRoteiro: pecas.filter((p) => p.tipo !== 'foto' && !temRoteiro(p)).length, semMaterial: pecas.filter((p) => p.sem_material).length, proxima: proximaDo(g.cliente.id) }; })
    .sort((a, b) => b.vencidas - a.vencidas || String(a.pecas[0]?.prazo || '9999').localeCompare(String(b.pecas[0]?.prazo || '9999')) || a.cliente.nome.localeCompare(b.cliente.nome, 'pt-BR'));
}
export type Grupo = ReturnType<typeof fila>[number];
export function linhaDaFila(g: Grupo, hoje: string): string[] {
  return [pl(g.pecas.length, 'peça', 'peças'), g.vencidas ? pl(g.vencidas, 'vencida', 'vencidas') : '', g.semRoteiro ? `${g.semRoteiro} sem roteiro` : '', g.semMaterial ? `${pl(g.semMaterial, 'peça', 'peças')} fora da Captação` : '', g.proxima ? `captação ${quando(g.proxima.dia, hoje).toLowerCase()}` : 'sem captação marcada'].filter(Boolean);
}

// O que precisa de alguém nos próximos 30 dias (captPendencias, :474).
export function pendencias(D: Dados, r: Relogio) {
  const { hoje } = r, ate = somarDias(hoje, 30), futuras = comNossas(D.proximas, D, r).filter((e) => e.dia >= hoje && e.dia <= ate), semNossa = futuras.filter((e) => !e.nossa);
  const tem = (e: Evento) => Boolean(e.cliente_id) && pendentesDo(D, hoje, e.cliente_id, e).length > 0;
  const roteiro: { p: PecaDaFila | PecaDaCaptacao; e: Evento | null }[] = [], ja = (id: unknown) => roteiro.some((x) => mesmo(x.p.id, id));
  for (const e of futuras) for (const p of e.nossa ? e.nossa.pecas.filter((x) => !x.gravado) : pendentesDo(D, hoje, e.cliente_id, e)) if (p.tipo !== 'foto' && !temRoteiro(p) && !ja(p.id)) roteiro.push({ p, e });
  for (const p of pecasVivas(D, hoje)) if (p.sem_material && p.tipo === 'video' && !temRoteiro(p) && !ja(p.id)) roteiro.push({ p, e: null });
  const vistas = new Set<string>();
  const fechar = [...comNossas(D.recentes, D, r), ...comNossas(D.agenda, D, r)].filter((e) => e.dia >= somarDias(hoje, -7) && faltaFechar(e, r) && !vistas.has(e.id) && Boolean(vistas.add(e.id))).sort(ordemDoDia);
  return { fechar, ligar: semNossa.filter(tem), cadastrar: semNossa.filter((e) => !tem(e)), marcar: fila(D, hoje).filter((g) => g.cliente.id !== '' && !g.proxima), roteiro };
}
export type Pend = ReturnType<typeof pendencias>;
export const semPecas = (P: Pend) => [...P.ligar, ...P.cadastrar].sort(ordemDoDia);
export type AbaDoPainel = 'fechar' | 'pecas' | 'roteiro';
export const ABAS_DO_PAINEL: [AbaDoPainel, string, string, string][] = [
  ['fechar', 'Fechar gravação', 'Captações que já aconteceram: marque o que foi gravado e cole a pasta do Drive.', 'Toda gravação está fechada'],
  ['pecas', 'Sem peças', 'Captações na agenda sem nada ligado: escolha o que vai ser gravado ou cadastre a peça.', 'Toda captação da agenda tem peças'],
  ['roteiro', 'Sem roteiro', 'Peças que vão ser gravadas e ainda não têm roteiro: as de captação marcada primeiro.', 'Toda peça com captação marcada tem roteiro'],
];
export const contagemDoPainel = (P: Pend): Record<AbaDoPainel, number> => ({ fechar: P.fechar.length, pecas: P.ligar.length + P.cadastrar.length, roteiro: P.roteiro.length });
export const abaInicial = (P: Pend, escolhida: AbaDoPainel | ''): AbaDoPainel => escolhida || (ABAS_DO_PAINEL.find(([id]) => contagemDoPainel(P)[id] > 0)?.[0] ?? 'fechar');
// O botão da linha do painel: fechar, escolher, cadastrar ou ver.
export const botaoDaPendencia = (e: Evento, aba: AbaDoPainel, D: Dados, hoje: string): 'Fechar' | 'Escolher' | 'Cadastrar' | 'Ver' => (aba === 'fechar' ? 'Fechar' : e.cliente_id && pendentesDo(D, hoje, e.cliente_id, e).length ? 'Escolher' : e.cliente ? 'Cadastrar' : 'Ver');

// A ação da vez no cartão (captAcaoPrincipal, :519).
export function acaoDaVez(e: Evento, hoje: string): { tipo: 'fechar' | 'escolher' | 'cadastrar'; texto: string } | null {
  if (fechavel(e) && e.dia <= hoje) return { tipo: 'fechar', texto: 'Fechar gravação' };
  if (e.tipo !== 'captacao' || e.nossa) return null;
  return e.cliente_id ? { tipo: 'escolher', texto: 'Escolher o que vai ser gravado' } : e.cliente ? { tipo: 'cadastrar', texto: `Cadastrar peça de ${e.cliente}` } : null;
}
export const fechada = (e: Evento) => Boolean(e.nossa?.fechada_em) || e.nossa?.estado === 'gravada';
export const podeSoltar = (e: Evento) => e.nossa?.estado === 'agendada' && e.nossa.evento_do_painel === false;
// "Lucas" era fixo no sistema atual para qualquer pessoa; aqui o cartão fala com quem está na tela.
export type Laranja = { rotulo: string; frase: string; apoio: string; botoes: { texto: string; acao: 'fechar' | 'ver' | 'escolher' | 'cadastrar' | 'roteiro' | 'marcar'; evento?: Evento }[] };
export function laranja(P: Pend, daSemana: Evento[], D: Dados, r: Relogio, semanaAtual: boolean): Laranja {
  const nome = (e: Evento) => e.cliente || e.titulo || 'captação', qd = (e: Evento) => quando(e.dia, r.hoje).toLowerCase(), prim = P.fechar[0], sp = semPecas(P)[0], nF = P.fechar.length;
  const capt = daSemana.filter((e) => e.tipo === 'captacao'), deHoje = capt.filter((e) => e.dia === r.hoje).sort((a, b) => (minutos(a.inicio) ?? -1) - (minutos(b.inicio) ?? -1))[0];
  if (prim) return { rotulo: nF > 1 ? `${nF} gravações sem fechar` : 'gravação sem fechar', frase: `A gravação de ${qd(prim)} ${prim.cliente ? 'de ' : ''}${nome(prim)} ficou sem fechar`, apoio: 'Marque o que foi gravado e cole a pasta do bruto.', botoes: [{ texto: 'Fechar gravação', acao: 'fechar', evento: prim }, { texto: 'Ver a captação', acao: 'ver', evento: prim }] };
  if (sp) return { rotulo: 'captação sem peças', frase: `${nome(sp)} grava ${qd(sp)} sem peças ligadas`, apoio: 'Escolha o que vai ser gravado para o roteiro chegar a tempo.',
    botoes: [...(sp.cliente_id && pendentesDo(D, r.hoje, sp.cliente_id, sp).length ? [{ texto: 'Escolher peças', acao: 'escolher' as const, evento: sp }] : sp.cliente ? [{ texto: 'Cadastrar peça', acao: 'cadastrar' as const, evento: sp }] : []), { texto: 'Ver a captação', acao: 'ver', evento: sp }] };
  if (P.roteiro.length) return { rotulo: 'peças sem roteiro', frase: `${pl(P.roteiro.length, 'peça vai ser gravada', 'peças vão ser gravadas')} sem roteiro`, apoio: 'O roteiro vem antes da gravação.', botoes: [{ texto: 'Ver as peças', acao: 'roteiro' }] };
  if (semanaAtual && deHoje) return { rotulo: 'captação de hoje', frase: `Hoje tem ${nome(deHoje)}${deHoje.inicio ? ` às ${deHoje.inicio}` : ''}`, apoio: 'Tudo pronto para gravar.', botoes: [{ texto: 'Ver a captação', acao: 'ver', evento: deHoje }] };
  return { rotulo: 'agenda em dia', frase: `${capt.length ? pl(capt.length, 'captação', 'captações') : 'Nenhuma captação'} ${semanaAtual ? 'nesta semana' : 'na semana aberta'}`, apoio: 'Nenhuma gravação para fechar.', botoes: [{ texto: 'Marcar captação', acao: 'marcar' }] };
}
// "Antes de gravar": três linhas com o número (agv2LadoHtml, :1639).
export function antesDeGravar(P: Pend, hoje: string) {
  const sp = semPecas(P), rot0 = P.roteiro.find((x) => x.e);
  return [{ id: 'roteiro' as const, nome: 'Peças sem roteiro', det: rot0?.e ? `gravam ${quando(rot0.e.dia, hoje).toLowerCase()}` : '', n: P.roteiro.length }, { id: 'pecas' as const, nome: 'Captações sem peças', det: [...new Set(sp.slice(0, 3).map((e) => quando(e.dia, hoje).toLowerCase()))].join(' e '), n: sp.length },
    { id: 'fila' as const, nome: 'Peças esperando captação', det: P.marcar.length ? pl(P.marcar.length, 'cliente', 'clientes') : '', n: P.marcar.reduce((s, g) => s + g.pecas.length, 0) }];
}
export const linhaDeHoje = (e: Evento) => { const p = partesDoTitulo(e); return { hora: e.inicio || 'dia', texto: `${TIPOS[e.tipo] || 'Compromisso'} · ${[p.nome, p.resto].filter(Boolean).join(', ')}` }; };

// As visões: o período de cada uma e os textos do topo e da folha.
export type Vista = 'dia' | 'semana' | 'mes';
export function periodo(vista: Vista, dia: string): { de: string; dias: number } { return vista === 'mes' ? { de: segunda(`${dia.slice(0, 7)}-01`), dias: 42 } : { de: segunda(dia), dias: 7 }; }
export const andar = (vista: Vista, dia: string, passo: number) => (vista === 'dia' ? somarDias(dia, passo) : vista === 'semana' ? somarDias(dia, passo * 7) : (() => { const d = data(dia), x = new Date(d.getFullYear(), d.getMonth() + passo, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-01`; })());
export const NOME_DA_VISTA: Record<Vista, string> = { dia: 'Dia', semana: 'Semana', mes: 'Mês' };
export const rotuloDeAndar = (vista: Vista, passo: number) => `${vista === 'mes' ? 'Mês' : NOME_DA_VISTA[vista]} ${passo < 0 ? 'anterior' : 'seguinte'}`;
export const mesDe = (dia: string) => `${cap(MES[data(dia).getMonth()])} de ${dia.slice(0, 4)}`;
const dataLonga = (iso: string) => `${DIA_LONGO[data(iso).getDay()]}${[0, 6].includes(data(iso).getDay()) ? '' : '-feira'}, ${Number(iso.slice(8))} de ${MES[data(iso).getMonth()]}`;
export function subtitulo(vista: Vista, dia: string, hoje: string, carregou: boolean, compromissosHoje: number, paraFechar: number): string {
  const d = vista === 'mes' ? mesDe(dia).toLowerCase() : dataLonga(hoje);
  return carregou ? `${d} · ${compromissosHoje ? `${pl(compromissosHoje, 'compromisso', 'compromissos')} hoje` : 'nada na agenda hoje'} · ${paraFechar ? pl(paraFechar, 'gravação para fechar', 'gravações para fechar') : 'nenhuma gravação para fechar'}` : d;
}
export function cabecaDaSemana(seg: string, captacoes: number, deHoje: number, atual: boolean): string {
  const fim = somarDias(seg, 6), mA = MES[data(seg).getMonth()], mB = MES[data(fim).getMonth()];
  return `Semana de ${Number(seg.slice(8))}${mA !== mB ? ` de ${mA}` : ''} a ${Number(fim.slice(8))} de ${mB} · ${captacoes ? pl(captacoes, 'captação', 'captações') : 'nenhuma captação'}${atual && captacoes ? `, ${deHoje} hoje` : ''}`;
}
export const cabecaDoDia = (dia: string) => `${cap(dataLonga(dia))} · hora a hora`;
// As horas da grade: de 7h a 18h no mínimo, esticadas pelo primeiro e pelo último evento (agv2GradeHtml, :1593).
export function horasDaGrade(eventos: Pick<EventoCru, 'inicio' | 'fim'>[]): { de: number; ate: number } {
  const ini = eventos.map((e) => minutos(e.inicio)).filter((x): x is number => x !== null), fim = eventos.map((e) => minutos(e.fim) ?? (minutos(e.inicio) !== null ? minutos(e.inicio)! + 60 : null)).filter((x): x is number => x !== null);
  return { de: Math.min(7, ...ini.map((m) => Math.floor(m / 60))), ate: Math.max(18, ...fim.map((m) => Math.ceil(m / 60))) };
}
// Os blocos de um dia, com a faixa de cada um quando se cruzam (:1598): duração mínima desenhada de 30 minutos.
export function blocosDoDia(doDia: Evento[]) {
  const com = doDia.filter((e) => minutos(e.inicio) !== null).map((e) => { const a = minutos(e.inicio)!, b = Math.max(a + 30, minutos(e.fim) ?? a + 60); return { e, a, b, faixa: 0, faixas: 1 }; }).sort((x, y) => x.a - y.a || y.b - x.b);
  let grupo: typeof com = [], fimDoGrupo = -1; const fechar = () => { const n = Math.max(0, ...grupo.map((x) => x.faixa)) + 1; grupo.forEach((x) => { x.faixas = n; }); grupo = []; };
  for (const x of com) { if (grupo.length && x.a >= fimDoGrupo) fechar(); const usadas = grupo.filter((y) => y.b > x.a).map((y) => y.faixa); let f = 0; while (usadas.includes(f)) f += 1; x.faixa = f; grupo.push(x); fimDoGrupo = Math.max(fimDoGrupo, x.b); }
  if (grupo.length) fechar();
  return { comHora: com, diaTodo: doDia.filter((e) => minutos(e.inicio) === null) };
}
export function textoDoBloco(e: Evento) { const p = partesDoTitulo(e), n = e.nossa?.pecas.length || 0; return { hora: e.inicio || 'dia todo', nome: p.nome, linha: [...new Set([p.resto, e.tipo === 'captacao' && n ? pl(n, 'peça', 'peças') : '', e.estado?.chave === 'gravada' ? 'gravada' : ''].filter(Boolean))].join(' · '), selo: seloDe(e.estado),
  dica: [`${TIPOS[e.tipo] || 'Compromisso'}: ${e.titulo}`, `${diaDaSemana(e.dia)} ${horario(e)}`, e.cliente || '', e.estado?.texto || ''].filter(Boolean).join(', ') }; }
// Clique num horário vazio: a hora arredondada para baixo em meia hora (agv2HoraDoClique, :1568).
export const horaDoClique = (fracao: number, de: number, ate: number) => hora(Math.max(de * 60, Math.min(ate * 60 - 30, Math.floor((de * 60 + fracao * (ate - de) * 60) / 30) * 30)));
// O mês: só as semanas que o mês ocupa; a contagem é só dos dias do mês (no sistema atual contava as seis semanas buscadas).
export function semanasDoMes(dia: string): string[][] {
  const mes = dia.slice(0, 7), ini = segunda(`${mes}-01`), s: string[][] = [];
  for (let k = 0; k < 6; k += 1) { const sem = Array.from({ length: 7 }, (_, i) => somarDias(ini, k * 7 + i)); if (sem.some((d) => d.startsWith(mes))) s.push(sem); }
  return s;
}
export const cabecaDoMes = (dia: string, captacoes: number) => `${mesDe(dia)} · ${captacoes ? pl(captacoes, 'captação', 'captações') : 'nenhuma captação'}`;
export const pilula = (e: Evento, r: Relogio) => ({ texto: `${jaAconteceu(e, r) || !e.inicio ? '' : `${e.inicio} `}${partesDoTitulo(e).nome}`, passou: jaAconteceu(e, r) });
// O cartão do evento: a linha de quando e o resumo das peças.
export const linhaDoCartao = (e: Evento, hoje: string) => [diaLongo(e.dia, hoje), horario(e), e.local || ''].filter(Boolean).join(' · ');
export const resumoDasPecas = (k: Captacao) => `${k.pecas.filter((p) => p.gravado).length} de ${pl(k.pecas.length, 'peça gravada', 'peças gravadas')}`;
export function fechadaPor(k: Captacao): string { const t = k.fechada_em ? new Date(k.fechada_em) : null; return `Fechada${k.fechada_por ? ` por ${k.fechada_por}` : ''}${t && !Number.isNaN(t.getTime()) ? ` em ${String(t.getDate()).padStart(2, '0')}/${String(t.getMonth() + 1).padStart(2, '0')} às ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}` : ''}`; }
export const sinalDoRoteiro = (p: PecaDaCaptacao & { sem_material?: boolean }) => (p.roteiro_doc?.link ? 'Roteiro no Docs' : String(p.briefing || '').trim() ? 'Roteiro no briefing' : p.tipo === 'foto' ? '' : 'Sem roteiro');
// O roteiro do dia (agv2DiaHtml, :1705): o botão de cada captação e os números do rodapé.
export const botaoDoDia = (e: Evento, hoje: string) => (fechavel(e) && e.dia <= hoje ? 'Fechar gravação' : !e.nossa && e.cliente_id ? 'Escolher peças' : 'Abrir a captação');
export function roteiroDoDia(doDia: Evento[], D: Dados, hoje: string) {
  const capt = doDia.filter((e) => e.tipo === 'captacao').map((e) => ({ e, ligadas: Boolean(e.nossa), pecas: (e.nossa ? e.nossa.pecas : pendentesDo(D, hoje, e.cliente_id, e)) as (PecaDaCaptacao & { sem_material?: boolean })[] }));
  const pecas = capt.flatMap((c) => c.pecas);
  return { capt, cabeca: `Roteiro do dia · ${pl(capt.length, 'captação', 'captações')} · ${pl(pecas.length, 'peça', 'peças')}`, semRoteiro: pecas.filter((p) => !p.gravado && p.tipo !== 'foto' && !temRoteiro(p)).length, gravadas: pecas.filter((p) => p.gravado).length };
}
export const nomeDaPeca = (titulo: string) => { const i = titulo.indexOf(' - '); return i > 0 ? `${titulo.slice(0, i)} · ${titulo.slice(i + 3)}` : titulo; };
// Os corpos das gravações simples (§6.3, §6.4, §6.6, §6.8, §6.9).
export const alvoDe = (e: Evento) => ({ evento: String(e.id).startsWith('k') ? e.nossa?.evento_google || '' : e.id, captacao_id: e.nossa ? e.nossa.id : '' });
export const CORPO = {
  gravado: (k: Captacao, p: PecaDaCaptacao, desfazer: boolean) => ({ acao: 'gravado', captacao_id: k.id, conteudo_id: p.id, desfazer }),
  vincular: (e: Evento, cliente_id: string | number | '') => ({ acao: 'vincular', evento: e.id, cliente_id }),
  roteiro: (k: Captacao, link: string) => ({ acao: 'roteiro', captacao_id: k.id, link }),
  apagar: (e: Evento) => ({ acao: 'apagar', ...alvoDe(e) }), soltar: (k: Captacao) => ({ acao: 'cancelar', id: k.id }), agenda: (k: Captacao) => ({ acao: 'agenda', id: k.id }),
};
export const linkDoDocs = (l: string) => /docs\.google\.com\/document\//.test(l);
export function perguntaDeApagar(e: Evento) { const n = e.nossa ? e.nossa.pecas.filter((p) => !p.gravado).length : 0; return { titulo: `Apagar “${partesDoTitulo(e).nome}” da agenda?`, texto: `O evento sai do Google Agenda.${n ? ` ${n === 1 ? '1 peça não gravada volta' : `${n} peças não gravadas voltam`} para “Agendar Captação”.` : ''}` }; }
export const PERGUNTA_DE_SOLTAR = { titulo: 'Soltar as peças desta captação?', texto: 'As não gravadas voltam para “Agendar Captação”. O evento continua no Google Agenda.' };

// ── AS JANELAS QUE GRAVAM (inventário §6.1, §6.2, §6.5, §6.7, §6.8): o que cada uma confere na tela, o corpo e o aviso.
const HORA = /^\d{2}:\d{2}$/;
export const maisHoras = (h: string, n: number) => { const m = minutos(h); return m === null ? '' : hora(Math.min(23 * 60 + 59, m + n * 60)); };
const fimDepois = (inicio: string, fim: string) => !inicio || !fim || (minutos(fim) ?? 0) > (minutos(inicio) ?? 0);
// Novo na agenda (captCriarEvento, :901): cria o evento no Google; não cria captação no painel.
export type Novo = { tipo: Tipo; titulo: string; dia: string; inicio: string; fim: string; cliente_id: string; local: string };
export const novoInicial = (dia: string, inicio = '09:00', tipo: Tipo = 'captacao'): Novo => ({ tipo, titulo: '', dia, inicio, fim: maisHoras(inicio, 1), cliente_id: '', local: '' });
export function recusaDoNovo(n: Novo): string { return n.tipo === 'captacao' && !n.cliente_id ? 'Escolha o cliente da captação.' : !n.titulo.trim() && !n.cliente_id ? 'Dê um título.' : !n.dia ? 'Escolha o dia.' : !fimDepois(n.inicio, n.fim) ? 'O fim precisa ser depois do início.' : ''; }
export const corpoDoNovo = (n: Novo) => ({ acao: 'evento', tipo: n.tipo, titulo: n.titulo.trim(), dia: n.dia, inicio: n.inicio, fim: n.fim, cliente_id: n.cliente_id, local: n.local.trim() });
export const avisoDoNovo = (titulo?: string) => (titulo ? `No Google Agenda: ${titulo}.` : 'Criado no Google Agenda.');
// A reunião criada pela tela nasce amarela no Google, e a leitura da agenda descarta o amarelo (acidente 12): avisa-se.
export const AVISO_DA_REUNIAO = 'A reunião entra no Google Agenda, mas hoje a leitura da agenda esconde as reuniões criadas por aqui: ela pode não aparecer nesta tela.';

// Marcar captação / Levar peças (captMontar, :959). Com evento, as peças entram na captação que já está no Google.
export type Montar = { cliente_id: string; pecas: string[]; dia: string; inicio: string; fim: string; local: string; observacao: string };
export function montarInicial(D: Dados, hoje: string, o: { cliente?: string | number; dia?: string; inicio?: string; evento?: Evento | null }): Montar {
  const cliente = String(o.evento?.cliente_id ?? o.cliente ?? ''), proxima = cliente ? fila(D, hoje).find((g) => String(g.cliente.id) === cliente)?.proxima : null, inicio = o.inicio || '09:00';
  return { cliente_id: cliente, pecas: pendentesDo(D, hoje, cliente, o.evento || null).map((p) => String(p.id)), dia: o.dia || proxima?.dia || somarDias(hoje, 1), inicio, fim: maisHoras(inicio, 2), local: '', observacao: '' };
}
export const textosDeMontar = (evento: Evento | null | undefined, cliente: string) => ({ titulo: evento ? 'Levar peças para a captação' : 'Marcar captação', sub: cliente ? `Captação · ${cliente}` : 'Captação · escolha o cliente, as peças e o horário', botao: evento ? 'Levar as peças' : 'Marcar captação',
  noGoogle: evento ? `${[diaCurto(evento.dia), horario(evento), evento.local || ''].filter(Boolean).join(' · ')}` : '' });
export function recusaDeMontar(m: Montar, evento?: Evento | null): string { return !m.cliente_id ? 'Escolha o cliente.' : !m.pecas.length ? 'Escolha ao menos uma peça.' : m.pecas.length > 40 ? 'No máximo 40 peças por captação.' : !evento && !m.dia ? 'Escolha o dia da captação.' : !evento && !fimDepois(m.inicio, m.fim) ? 'O fim precisa ser depois do início.' : ''; }
export const corpoDeMontar = (m: Montar, evento?: Evento | null) => ({ acao: 'montar', cliente_id: m.cliente_id, pecas: m.pecas, observacao: m.observacao.trim(), ...(evento ? { dia: evento.dia, inicio: evento.inicio || '', fim: evento.fim || '', local: evento.local || '', evento_google: evento.id } : { dia: m.dia, inicio: m.inicio, fim: m.fim, local: m.local.trim() }) });
export const avisoDeMontar = (evento: Evento | null | undefined, avisos?: string[]) => (avisos?.length ? `Captação marcada. ${avisos[0]}` : evento ? 'Peças ligadas à captação.' : 'Captação marcada e no Google Agenda.');
export const linhaDaEscolha = (p: PecaDaFila, hoje: string) => [p.formato, p.status, prazoDaPeca(p, hoje).texto, p.sem_material ? faltaDaPeca(p) : '', p.tipo === 'video' && !temRoteiro(p) ? 'sem roteiro' : ''].filter(Boolean).join(' · ');

// Reagendar (captReagendar, :1081).
export type Reagendar = { dia: string; inicio: string; fim: string };
export const reagendarInicial = (e: Evento): Reagendar => ({ dia: e.dia, inicio: e.inicio || '', fim: e.fim || '' });
export const textosDeReagendar = (e: Evento) => ({ sub: `${partesDoTitulo(e).nome} · estava em ${diaCurto(e.dia)}, ${horario(e)}`, nota: `${e.nossa?.pecas.length ? 'As peças continuam ligadas a esta captação. ' : ''}Muda também no Google Agenda.` });
export const recusaDeReagendar = (x: Reagendar) => (!x.dia ? 'Escolha o novo dia.' : !fimDepois(x.inicio, x.fim) ? 'O fim precisa ser depois do início.' : '');
export const corpoDeReagendar = (e: Evento, x: Reagendar) => ({ acao: 'reagendar', ...alvoDe(e), dia: x.dia, inicio: x.inicio, fim: x.fim });
export const avisoDeReagendar = (x: Reagendar, avisos?: string[]) => avisos?.[0] || `Reagendado para ${diaCurto(x.dia)}${HORA.test(x.inicio) ? `, ${x.inicio}` : ''}.`;
// Não gravou (captAbrirNaoGravou, :1111): remarcar ou tirar da agenda.
export const naoGravou = (e: Evento) => { const tem = Boolean(e.nossa?.pecas.length); return { titulo: 'A gravação não aconteceu', remarcar: ['Remarcar para outro dia', tem ? 'As peças continuam ligadas.' : 'Muda o evento no Google Agenda.'], tirar: ['Tirar da agenda', `Caiu a pauta. ${tem ? 'As peças não gravadas voltam para “Agendar Captação”.' : 'O evento sai do Google Agenda.'}`] }; };

// Fechar gravação (captFechar, :1142): o que foi gravado, as peças novas, a pasta do Drive e o roteiro.
export const FORMATOS_DA_NOVA = ['Reels', 'Vídeo', 'Fotografia', 'Story', 'Card', 'Carrossel'];
export type Nova = { titulo: string; formato: string; veiculacao: string };
export type Edicao = { id: string; titulo: string; veiculacao: string };
export type Fechar = { gravadas: string[]; novas: Nova[]; edicoes: Edicao[]; drive: string; roteiro: string; observacao: string };
export function fecharInicial(e: Evento): Fechar { return { gravadas: (e.nossa?.pecas || []).map((p) => String(p.id)), novas: [], edicoes: [], drive: '', roteiro: '', observacao: '' }; }
// As listas da janela: as ligadas (a já gravada vem travada) e as que o cliente ainda tem esperando.
export function pecasDeFechar(e: Evento, D: Dados, hoje: string) { const ligadas = e.nossa?.pecas || []; return { ligadas, esperando: pendentesDo(D, hoje, e.nossa?.cliente_id ?? e.cliente_id, e).filter((p) => !ligadas.some((l) => String(l.id) === String(p.id))) }; }
export const subDeFechar = (e: Evento) => [e.cliente || partesDoTitulo(e).nome, diaCurto(e.dia), horario(e), e.local || ''].filter(Boolean).join(' · ');
export function recusaDeFechar(f: Fechar): string {
  return f.edicoes.some((x) => !x.titulo.trim()) ? 'O título de uma peça editada ficou vazio.' : f.novas.some((n) => !n.titulo.trim()) ? 'Dê um título a cada peça nova (ou tire a linha).' : f.novas.length > 20 ? 'No máximo 20 peças novas por gravação.'
    : !f.gravadas.length && !f.novas.length ? 'Marque ao menos uma peça gravada, ou adicione a que foi gravada.' : f.roteiro.trim() && !linkDoDocs(f.roteiro) ? 'O roteiro precisa ser o link do Google Docs.' : f.drive.trim() && !/^https?:\/\/\S+$/i.test(f.drive.trim()) ? 'O link do Drive precisa começar com http:// ou https://' : '';
}
export const PERGUNTA_SEM_DRIVE = { titulo: 'Fechar sem a pasta do Drive?', texto: 'A edição não vai achar o material pela peça.' };
// O destino de cada peça nova vem de fora (a regra do cadastro, com briefing e material prontos).
export function corpoDeFechar(e: Evento, f: Fechar, destinoDe: (formato: string) => { grupo_id: string; status: string; responsaveis: string[] }) {
  return { acao: 'fechar', gravadas: f.gravadas, novas: f.novas.map((n) => ({ titulo: n.titulo.trim(), formato: n.formato, veiculacao: n.veiculacao, destino: destinoDe(n.formato) })), roteiro: f.roteiro.trim(), drive: f.drive.trim(), observacao: f.observacao.trim(),
    ...(e.nossa ? { captacao_id: e.nossa.id } : { evento_google: e.id, cliente_id: e.cliente_id, dia: e.dia, inicio: e.inicio || '', fim: e.fim || '', local: e.local || '' }) };
}
// As edições saem depois, uma a uma, pelo caminho da peça.
export const corposDaEdicao = (x: Edicao, antes: { titulo: string; veiculacao?: string | null }) => [x.titulo.trim() !== antes.titulo ? { acao: 'titulo', item: `vybe:${x.id}`, titulo: x.titulo.trim() } : null, (x.veiculacao || '') !== (antes.veiculacao || '') ? { acao: 'veiculacao', item: `vybe:${x.id}`, data: x.veiculacao || null } : null].filter((c): c is NonNullable<typeof c> => Boolean(c));
export function avisoDeFechar(r: { gravadas?: number; novas?: number; soltas?: number; com_drive?: number; avisos?: string[] }, editadas: number, falhas: string[]): string {
  const partes = [`Gravação fechada: ${pl(r.gravadas || 0, 'peça', 'peças')}`, r.novas ? pl(r.novas, 'nova cadastrada', 'novas cadastradas') : '', editadas > 0 ? pl(editadas, 'editada', 'editadas') : '', r.com_drive ? `${r.com_drive} com a pasta do Drive` : '', r.soltas ? `${r.soltas} de volta para “Agendar Captação”` : ''].filter(Boolean).join(' · ');
  const aviso = falhas.length ? `Não deu para salvar ${falhas.join('; ')}.` : r.avisos?.[0] || '';
  return `${partes}.${aviso ? ` ${aviso}` : ''}`;
}
