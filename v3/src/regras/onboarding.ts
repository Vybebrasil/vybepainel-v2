// ONBOARDING (rota `onboarding`; inventário v3/inventario/carteira.md §6): a esteira de entrada de cliente novo ou de
// contrato novo. Quem está em que etapa, quem pede ação (parado há mais de 5 dias, sem responsável, pronto para
// encerrar), quanto cada etapa demora, o cartão do Mateus, o editor das etapas e os corpos dos pedidos.
import { pl } from './clientes.ts';

export type Item = { id: string; texto: string };
export type Etapa = { id: string; nome: string; itens: Item[] };
export type EtapaDaSituacao = { id: string; nome: string; total: number; feitos: number; concluida: boolean; responsavel_id?: string | null; concluida_em?: string | null; dias_parada?: number | null };
export type Onb = { cliente_id: string; cliente: string; etapas?: Record<string, { responsavel_id?: string | null; feitos?: Record<string, { em?: string; por?: string }> }>; iniciado_em?: string | null; encerrado_em?: string | null;
  situacao: { etapas: EtapaDaSituacao[]; concluido: boolean; pct?: number; atual: { id: string; nome: string; responsavel_id?: string | null; dias_parada?: number | null } | null } };
export type Dados = { dia?: string; admin?: boolean; atendimento?: boolean; meus_clientes?: string[]; pode?: { etapas?: boolean; onboarding_todos?: boolean }; pessoas?: { id: string | number; nome: string }[]; clientes?: { id: string; nome: string; ativo?: boolean }[] | null;
  etapas?: Etapa[]; etapas_padrao?: Etapa[]; onboarding?: { disponivel?: boolean; clientes?: Onb[]; migracao?: string } | null };

export const DIAS_PARADO = 5;
const dia = (v?: string | null) => String(v || '').slice(0, 10);
const curta = (v?: string | null) => { const d = dia(v); return d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}` : ''; };
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 864e5);
const semAcento = (v: unknown) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const ha = (n: number | null | undefined) => (n == null ? '' : n <= 0 ? 'hoje' : `há ${pl(n, 'dia', 'dias')}`);
export const etapasDe = (d: Dados | undefined): Etapa[] => (d?.etapas?.length ? d.etapas : d?.etapas_padrao?.length ? d.etapas_padrao : [{ id: 'cadastro', nome: 'Cadastro', itens: [] }, { id: 'kickoff', nome: 'Questionário e kickoff', itens: [] }, { id: 'checklist', nome: 'Checklist', itens: [] }]);
export const podeMexer = (d: Dados | undefined, clienteId: string) => Boolean(d?.pode?.onboarding_todos || d?.admin || d?.atendimento || (d?.meus_clientes || []).map(String).includes(String(clienteId)));

export type Situacao = { tipo: 'encerrado' | 'pronto' | 'parado' | 'semDono' | 'andando'; texto: string; pedeAcao: boolean; dias: number };
export function situacao(o: Onb): Situacao {
  const a = o.situacao.atual, dias = Number(a?.dias_parada) || 0;
  if (o.encerrado_em) return { tipo: 'encerrado', texto: `Encerrado em ${curta(o.encerrado_em)}`, pedeAcao: false, dias: 0 };
  if (o.situacao.concluido || !a) return { tipo: 'pronto', texto: 'Pronto para encerrar', pedeAcao: true, dias: 0 };
  if (dias > DIAS_PARADO) return { tipo: 'parado', texto: `Parado · ${dias} dias`, pedeAcao: true, dias };
  if (!a.responsavel_id) return { tipo: 'semDono', texto: 'Sem responsável', pedeAcao: true, dias };
  return { tipo: 'andando', texto: dias > 0 ? `Andando · ${pl(dias, 'dia', 'dias')}` : 'Andando', pedeAcao: false, dias };
}
export const abertos = (d: Dados | undefined) => (d?.onboarding?.clientes || []).filter((o) => !o.encerrado_em);
export const encerrados = (d: Dados | undefined) => (d?.onboarding?.clientes || []).filter((o) => o.encerrado_em);
export type Filtro = { etapa: string; busca: string; encerrados: boolean };
export const FILTRO_INICIAL: Filtro = { etapa: '', busca: '', encerrados: false };
// Na ordem: quem pede ação (o mais parado primeiro), quem anda e, se pedido, os encerrados (o mais recente primeiro).
export function grupos(d: Dados | undefined, f: Filtro) {
  const busca = semAcento(f.busca.slice(0, 60)), passa = (o: Onb) => (!busca || semAcento(o.cliente).includes(busca)) && (!f.etapa || o.situacao.atual?.id === f.etapa);
  const vivos = abertos(d).filter(passa).map((o) => ({ o, s: situacao(o) })), porParado = (a: { s: Situacao; o: Onb }, b: { s: Situacao; o: Onb }) => b.s.dias - a.s.dias || a.o.cliente.localeCompare(b.o.cliente, 'pt-BR');
  return { agora: vivos.filter((x) => x.s.pedeAcao).sort(porParado), andando: vivos.filter((x) => !x.s.pedeAcao).sort(porParado),
    encerrados: f.encerrados ? encerrados(d).filter((o) => !busca || semAcento(o.cliente).includes(busca)).sort((a, b) => dia(b.encerrado_em).localeCompare(dia(a.encerrado_em))).map((o) => ({ o, s: situacao(o) })) : [] };
}
export function frase(d: Dados | undefined): string {
  if (!d?.onboarding?.disponivel) return 'cliente novo ou contrato novo';
  const v = abertos(d), parados = v.map(situacao).filter((s) => s.tipo === 'parado');
  return ['cliente novo ou contrato novo', `${v.length} em entrada`, parados.length > 1 ? `${parados.length} parados` : parados.length === 1 ? `1 parado ${ha(parados[0].dias)}` : ''].filter(Boolean).join(' · ');
}
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const duracao = (o: Onb) => (o.iniciado_em && o.encerrado_em ? Math.max(1, diasEntre(dia(o.iniciado_em), dia(o.encerrado_em))) : null);
const media = (l: number[]) => (l.length ? Math.round(l.reduce((t, n) => t + n, 0) / l.length) : null);
// As fichas do alto: uma por etapa (quantos estão nela e o mais parado) e a dos concluídos no mês.
export function fichas(d: Dados | undefined, hoje: string) {
  const v = abertos(d), doMes = encerrados(d).filter((o) => dia(o.encerrado_em).slice(0, 7) === hoje.slice(0, 7)), dur = media(doMes.map(duracao).filter((n): n is number => n != null));
  return { etapas: etapasDe(d).map((e, k) => { const nela = v.filter((o) => o.situacao.atual?.id === e.id), pior = nela.reduce((m, o) => Math.max(m, Number(o.situacao.atual?.dias_parada) || 0), 0);
      return { id: e.id, numero: k + 1, nome: e.nome, n: nela.length, sub: nela.length ? ha(pior) : 'ninguém', tom: nela.length && pior > DIAS_PARADO ? 'perigo' : '' }; }),
    concluidos: { nome: `Concluídos ${MES_CURTO[Number(hoje.slice(5, 7)) - 1]}`, n: doMes.length, sub: dur != null ? `em ${pl(dur, 'dia', 'dias')}` : 'nenhum ainda', tem: encerrados(d).length > 0 } };
}
// Quanto cada etapa demora: a média, em dias, entre a conclusão da anterior (ou o início) e a conclusão dela.
export function demora(d: Dados | undefined) {
  const todos = d?.onboarding?.clientes || [], v = abertos(d);
  const linhas = etapasDe(d).map((e, k) => { const dias: number[] = [];
    for (const o of todos) { const es = o.situacao.etapas, n = es.findIndex((x) => x.id === e.id), fim = dia(es[n]?.concluida_em), ini = n > 0 ? dia(es[n - 1]?.concluida_em) : dia(o.iniciado_em); if (n >= 0 && fim && ini) dias.push(Math.max(0, diasEntre(ini, fim))); }
    const m = dias.length ? Math.round(dias.reduce((t, n) => t + n, 0) / dias.length) : null, agora = v.filter((o) => o.situacao.atual?.id === e.id).length;
    return { id: e.id, numero: k + 1, nome: e.nome, itens: e.itens.map((i) => i.texto.toLowerCase()).join(' · '), media: m, texto: m == null ? '—' : m < 1 ? '<1 dia' : pl(m, 'dia', 'dias'), tom: m != null && m > DIAS_PARADO ? 'perigo' : '', agora: agora ? `${pl(agora, 'cliente', 'clientes')} agora` : 'ninguém agora' }; });
  const teto = Math.max(1, ...linhas.map((l) => l.media || 0));
  return linhas.map((l) => ({ ...l, pct: l.media == null ? 0 : Math.max(3, Math.round((l.media / teto) * 100)) }));
}
export function deOlho(d: Dados | undefined, hoje: string) {
  const dur = media(encerrados(d).map(duracao).filter((n): n is number => n != null)), doMes = encerrados(d).filter((o) => dia(o.encerrado_em).slice(0, 7) === hoje.slice(0, 7)).length, parados = abertos(d).map((o) => ({ o, s: situacao(o) })).filter((x) => x.s.tipo === 'parado').sort((a, b) => b.s.dias - a.s.dias);
  return { tempo: `${dur == null ? '—' : pl(dur, 'dia', 'dias')} tempo médio de entrada`, concluidos: `${pl(doMes, 'concluído', 'concluídos')} em ${MES_CURTO[Number(hoje.slice(5, 7)) - 1]}`, parados: `${pl(parados.length, 'parado', 'parados')} há 6 dias ou mais`, maisParado: parados[0]?.o.cliente_id || '' };
}
export const trilha = (o: Onb) => ({ passos: o.situacao.etapas.map((e) => (e.concluida ? 'ok' : e.id === o.situacao.atual?.id ? (situacao(o).tipo === 'parado' ? 'parada' : 'vez') : 'falta')), rotulo: o.situacao.atual ? `Etapa ${o.situacao.etapas.findIndex((e) => e.id === o.situacao.atual!.id) + 1} de ${o.situacao.etapas.length}` : 'Todas as etapas feitas' });
export const oQueFalta = (o: Onb, etapas: Etapa[]) => { const e = etapas.find((x) => x.id === o.situacao.atual?.id), feitos = o.etapas?.[e?.id || '']?.feitos || {}; return (e?.itens || []).filter((i) => !feitos[i.id]).map((i) => i.texto); };
export const quando = (o: Onb, s: Situacao) => (s.tipo === 'encerrado' ? curta(o.encerrado_em) : s.tipo === 'pronto' ? 'pronto' : ha(s.dias));
// A ação da linha, para quem pode mexer; quem não pode só vê as etapas.
export function acao(o: Onb, s: Situacao, pode: boolean): { texto: string; faz: 'ver' | 'reabrir' | 'encerrar' | 'dono' | 'kickoff' } {
  if (!pode) return { texto: 'Ver etapas', faz: 'ver' };
  if (s.tipo === 'encerrado') return { texto: 'Reabrir', faz: 'reabrir' };
  if (s.tipo === 'pronto') return { texto: 'Encerrar onboarding', faz: 'encerrar' };
  if (s.tipo === 'semDono') return { texto: 'Definir responsável', faz: 'dono' };
  return o.situacao.atual?.id === 'kickoff' ? { texto: 'Marcar o kickoff', faz: 'kickoff' } : { texto: 'Ver o checklist', faz: 'ver' };
}
// Quem pode começar uma esteira de contrato novo: cliente ativo, sem onboarding aberto, em que a pessoa pode mexer.
export const candidatos = (d: Dados | undefined) => { const emAberto = new Set(abertos(d).map((o) => String(o.cliente_id))); return (d?.clientes || []).filter((c) => c.ativo !== false && !emAberto.has(String(c.id)) && podeMexer(d, c.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); };

export type Laranja = { caso: 'desligado' | 'ninguem' | 'parado' | 'acao' | 'calmo'; rotulo: string; numero: string; titulo: string; apoio: string; alvo?: string; botao?: string };
export function laranja(d: Dados | undefined): Laranja {
  if (!d?.onboarding?.disponivel) return { caso: 'desligado', rotulo: '', numero: '', titulo: 'O onboarding ainda não está disponível.', apoio: 'Quando estiver, quem está entrando aparece aqui.' };
  const v = abertos(d).map((o) => ({ o, s: situacao(o) })), parados = v.filter((x) => x.s.tipo === 'parado').sort((a, b) => b.s.dias - a.s.dias), pedem = v.filter((x) => x.s.pedeAcao).sort((a, b) => b.s.dias - a.s.dias), etapas = etapasDe(d);
  if (!v.length) return { caso: 'ninguem', rotulo: 'ninguém entrando', numero: '', titulo: 'Ninguém entrando agora.', apoio: 'Cliente novo ou contrato novo de um cliente da casa abre a esteira.' };
  if (parados.length) { const p = parados[0], falta = oQueFalta(p.o, etapas);
    return { caso: 'parado', rotulo: 'parado na entrada', numero: pl(p.s.dias, 'dia', 'dias'), titulo: `em ${p.o.situacao.atual?.nome || 'etapa'} com ${p.o.cliente}`, alvo: p.o.cliente_id, botao: p.o.situacao.atual?.id === 'kickoff' ? 'Marcar o kickoff' : 'Ver o checklist',
      apoio: [falta.length ? `Falta ${falta[0]}${falta.length > 1 ? ` e mais ${falta.length - 1}` : ''}.` : '', parados.length > 1 ? `Mais ${pl(parados.length - 1, 'cliente parado', 'clientes parados')}.` : ''].filter(Boolean).join(' ') }; }
  if (pedem.length) return { caso: 'acao', rotulo: 'pede ação', numero: String(pedem.length), titulo: pedem.length === 1 ? `${pedem[0].o.cliente} pede ação na entrada` : 'clientes pedem ação na entrada', apoio: pedem.slice(0, 3).map((x) => `${x.o.cliente}: ${x.s.texto.toLowerCase()}`).join(' · '), alvo: pedem[0].o.cliente_id, botao: pedem.length === 1 ? `Ver ${pedem[0].o.cliente}` : 'Ver o primeiro' };
  return { caso: 'calmo', rotulo: '', numero: '', titulo: `${pl(v.length, 'cliente entrando', 'clientes entrando')} · nenhum travou.`, apoio: 'Cada etapa anda com o responsável dela.' };
}
export const COMO_FUNCIONA = 'Começa quando entra um cliente novo ou um contrato novo de um cliente da casa. Cada etapa tem o checklist e o responsável dela; "parado" conta desde o último movimento da etapa de agora.';
export const feitoPor = (m?: { em?: string; por?: string }) => (m ? [m.por, curta(m.em)].filter(Boolean).join(' · ') : '');

// ── o editor das etapas ──
export const novoId = (base: string, acaso: string) => `${semAcento(base).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30) || 'item'}_${acaso}`.slice(0, 40);
export const limpar = (etapas: Etapa[]): Etapa[] => etapas.map((e) => ({ id: e.id, nome: e.nome.trim(), itens: e.itens.map((i) => ({ id: i.id, texto: i.texto.trim() })).filter((i) => i.texto) }));
export function recusaDasEtapas(etapas: Etapa[]): string {
  const l = limpar(etapas);
  if (l.length < 1 || l.length > 12) return 'A esteira tem de 1 a 12 etapas.';
  if (l.some((e) => !e.nome)) return 'Toda etapa precisa de nome.';
  if (l.some((e) => e.nome.length > 40)) return 'O nome da etapa vai até 40 letras.';
  if (l.some((e) => e.itens.length > 15)) return 'Cada etapa tem até 15 itens.';
  if (l.some((e) => e.itens.some((i) => i.texto.length > 120))) return 'O item vai até 120 letras.';
  return '';
}
export const NOTA_DO_EDITOR = 'Item tirado some da esteira; o que já foi marcado nele fica guardado e volta se o item voltar com o mesmo nome interno.';
export const CORPO = { marcar: (cliente_id: string, etapa: string, item: string, feito: boolean) => ({ acao: 'onboarding_marcar', cliente_id, etapa, item, feito }), responsavel: (cliente_id: string, etapa: string, pessoa_id: string) => ({ acao: 'onboarding_responsavel', cliente_id, etapa, pessoa_id: pessoa_id || null }),
  encerrar: (cliente_id: string) => ({ acao: 'onboarding_encerrar', cliente_id }), reabrir: (cliente_id: string) => ({ acao: 'onboarding_reabrir', cliente_id }), iniciar: (cliente_id: string, novoContrato: boolean) => ({ acao: 'onboarding_iniciar', cliente_id, ...(novoContrato ? { novo_contrato: true } : {}) }), etapas: (etapas: Etapa[]) => ({ acao: 'etapas_salvar', etapas: limpar(etapas) }) };
export const AVISO = { marcado: (feito: boolean) => (feito ? 'Marcado.' : 'Desmarcado.'), responsavel: 'Responsável salvo.', encerrado: 'Onboarding encerrado.', reaberto: 'Onboarding reaberto.', contrato: 'Esteira do contrato novo começada. Marque o kickoff.', novo: 'Cliente cadastrado e esteira começada. Marque o kickoff.', etapas: 'Etapas salvas.',
  soQuem: 'Só quem administra, o Atendimento e os heads do cliente mexem aqui.' };
