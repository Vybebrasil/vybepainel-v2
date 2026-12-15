// A visão Agência do Hoje (pintarAgencia, vybe-mundo.js:1540; inventário hoje-agencia-e-casca.md §1). As contas são as do
// motor oficial (VybeDono.calcular); aqui fica só o que a tela faz com elas: quais alertas aparecem e em que ordem, as
// linhas de "Pede ação", o cartão laranja, o "De olho", os clientes de olho e as listas rápidas.
import { VybeDono, type Alerta, type NumerosDoDono, type PecaDaLista } from './dono.ts';
import type { Peca } from './fila.ts';
import { comRisco } from './risco.ts';

// As peças de Produção no formato que o motor lê (o DADOS_ALL do sistema atual).
export function numerosDaAgencia(conteudos: Peca[], clientes: object[], pessoas: { id: string; nome: string }[], agora = new Date()): NumerosDoDono | null {
  if (!conteudos.length) return null;
  const iso = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
  return VybeDono.calcular({ demandas: comRisco(conteudos, iso).map((d) => ({ ...d, responsavel: d.responsaveis.join(', ') })), clientes, pessoas: Object.fromEntries(pessoas.map((p) => [p.id, p.nome])), hoje: agora });
}

// Os alertas da tela: nível até 3, no máximo seis, com os de nível 1 na frente.
export function alertasDaTela(N: NumerosDoDono): Alerta[] {
  const a = (N.alertas || []).filter((x) => x.nivel <= 3).slice(0, 6);
  return [...a.filter((x) => x.nivel === 1), ...a.filter((x) => x.nivel !== 1)];
}
export const tituloDoAlerta = (a: Alerta) => { const t = String(a.texto || ''), c = t.indexOf(':'); return c > 0 ? t.slice(0, c) : t; };
// partesD3: "17 peças furando a data do cliente (veiculação vencida)" → número, frase e o apoio dos parênteses.
export function partesDoTitulo(t: string): { n: string; frase: string; apoio: string } {
  const s = String(t || '').trim().replace(/\.$/, ''), m = s.match(/^(\d[\d.]*)\s+(.*)$/), r = m ? m[2] : s, p = r.match(/^(.*?)\s*\(([^)]*)\)$/);
  return { n: m ? m[1] : '', frase: p ? p[1] : r, apoio: p ? p[2] : '' };
}
// curtoD3: o alerta em poucas palavras para o "De olho"; os conhecidos têm a versão curta escrita.
const VAZIAS = /^(a|o|as|os|de|do|da|dos|das|e|com|sem|para|no|na|em|que|peça|peças)$/i;
const CURTOS: [RegExp, string][] = [[/agendadas? com a data passada/, 'agendadas a conferir'], [/em Para agendar com a veiculação vencida/, 'para agendar vencidas'], [/sem nenhum conteúdo nesta semana/, 'sem conteúdo na semana'],
  [/com o prazo interno vencido/, 'com o prazo interno vencido'], [/travadas? na janela de produção/, 'travadas na produção'], [/com risco de furo/, 'com risco de furo'], [/esperando o cliente/, 'esperando o cliente'], [/sem responsável/, 'sem responsável'], [/sem briefing/, 'sem briefing']];
export function alertaCurto(t: string): string {
  const base = String(t || '').split(':')[0].replace(/\([^)]*\)/g, '').trim(), m = base.match(/^(\d[\d.]*)\s+(.*)$/);
  const pronto = m && CURTOS.find(([re]) => re.test(base));
  if (m && pronto) return `${m[1]} ${pronto[1]}`;
  const resto = (m ? m[2] : base).split(/\s+/).filter(Boolean); if (resto.length && /^(peças?|clientes?)$/i.test(resto[0]) && m) resto.shift();
  const p = resto.slice(0, 4); while (p.length > 1 && VAZIAS.test(p[p.length - 1])) p.pop();
  return (m ? `${m[1]} ` : '') + p.join(' ');
}
// As peças de um alerta: pelos ids, ou todas as abertas daquele status. As mais antigas primeiro.
export function pecasDoAlerta(a: Alerta | undefined, conteudos: Peca[]): Peca[] {
  if (!a?.ref) return [];
  const lista = a.ref.tipo === 'pecas' ? (() => { const ids = new Set((a.ref!.ids || []).map(String)); return conteudos.filter((d) => ids.has(d.id)); })()
    : a.ref.tipo === 'status' ? conteudos.filter((d) => d.status.trim() === a.ref!.status && !VybeDono.util.finalizado(d.status)) : [];
  return lista.sort((x, y) => (x.veiculacao_iso || x.prazo_iso || '9').localeCompare(y.veiculacao_iso || y.prazo_iso || '9'));
}
// "Pede ação": só os dois primeiros alertas viram linhas; o primeiro com até 3 peças (Agora), o segundo com até 2 (Depois).
// Alerta sem peça (clientes ou semana) vira uma linha só, com o título dele.
export type LinhaPede = { quando: 'Agora' | 'Depois'; primeira: boolean; peca?: Peca; alerta?: Alerta; indice: number };
export function linhasDePedeAcao(N: NumerosDoDono, conteudos: Peca[]): LinhaPede[] {
  const out: LinhaPede[] = [], porAlerta = [3, 2] as const, quando = ['Agora', 'Depois'] as const;
  alertasDaTela(N).slice(0, 2).forEach((a, k) => {
    const l = pecasDoAlerta(a, conteudos), indice = N.alertas.indexOf(a);
    if (l.length) l.slice(0, porAlerta[k]).forEach((peca, i) => out.push({ quando: quando[k], primeira: i === 0, peca, indice }));
    else out.push({ quando: quando[k], primeira: true, alerta: a, indice });
  });
  return out;
}
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const somar = (iso: string, n: number) => { const [a, m, d] = iso.split('-').map(Number); const x = new Date(a, m - 1, d + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
// quandoD3: a data da linha ("venceu 01/12", "hoje", "amanhã", "seg 08/12" até seis dias, depois só a data).
export function quandoDaLinha(d: { veiculacao_iso?: string; prazo_iso?: string }, hoje: string): [string, '' | 'perigo' | 'ajuste'] {
  const v = d.veiculacao_iso || d.prazo_iso || '';
  if (!v) return ['sem data', ''];
  if (v < hoje) return [`venceu ${dm(v)}`, 'perigo'];
  if (v === hoje) return ['hoje', 'ajuste'];
  if (v === somar(hoje, 1)) return ['amanhã', ''];
  const [a, m, dia] = v.split('-').map(Number);
  return [v <= somar(hoje, 6) ? `${DIAS[new Date(a, m - 1, dia).getDay()]} ${dm(v)}` : dm(v), ''];
}
// O cartão laranja: o alerta mais grave; sem alerta, o cliente que espera há mais tempo no WhatsApp (2 h ou mais); senão, nada urgente.
export type Laranja = { rotulo: string; numero: string; frase: string; apoio: string; botao: string; indice: number; tipo: 'alerta' | 'whatsapp' | 'nada'; cliente?: string };
export function cartaoLaranja(N: NumerosDoDono, conteudos: Peca[], esperando: { cliente: string; minutos?: number }[] = []): Laranja {
  const a1 = alertasDaTela(N)[0];
  if (a1) {
    const p = partesDoTitulo(tituloDoAlerta(a1)), l = pecasDoAlerta(a1, conteudos), antiga = l.map((d) => d.veiculacao_iso || d.prazo_iso).filter(Boolean).sort()[0];
    const clientes = new Set(l.map((d) => d.cliente).filter(Boolean)).size;
    const apoio = [p.apoio ? `${p.apoio.charAt(0).toUpperCase()}${p.apoio.slice(1)}.` : '', antiga ? `A mais antiga é de ${dm(antiga)}${clientes > 1 ? `, em ${clientes} clientes` : ''}.` : ''].filter(Boolean).join(' ');
    return { tipo: 'alerta', rotulo: 'VYBES · o mais grave agora', numero: p.n, frase: p.frase, apoio, botao: Number(p.n.replace(/\./g, '')) > 1 ? `Ver as ${p.n}` : 'Abrir', indice: N.alertas.indexOf(a1) };
  }
  const longa = esperando.filter((x) => (x.minutos || 0) >= 120).sort((x, y) => (y.minutos || 0) - (x.minutos || 0))[0];
  if (longa) { const min = longa.minutos || 0; return { tipo: 'whatsapp', rotulo: 'WhatsApp · cliente esperando', numero: '', frase: `${longa.cliente} espera resposta`, apoio: `Há ${min < 1440 ? `${Math.round(min / 60)} h` : `${Math.round(min / 1440)} d`} sem retorno.`, botao: 'Responder', indice: -1, cliente: longa.cliente }; }
  return { tipo: 'nada', rotulo: 'VYBES · agência', numero: '', frase: 'Nada urgente agora', apoio: '', botao: '', indice: -1 };
}
// "De olho": os alertas de posição 1 a 4 (o primeiro está no laranja), em contadores curtos.
export const fichasDeOlho = (N: NumerosDoDono) => alertasDaTela(N).slice(1, 5).map((a) => ({ texto: alertaCurto(tituloDoAlerta(a)), inteiro: a.texto, tom: (a.nivel === 1 ? 'perigo' : a.nivel === 2 ? 'ajuste' : '') as '' | 'perigo' | 'ajuste', indice: N.alertas.indexOf(a) }));
// Clientes de olho: quem não está "ok", na ordem do motor (crítico antes de atenção); a tela mostra três.
export const clientesDeOlho = (N: NumerosDoDono) => (N.clientes || []).filter((c) => c.saude !== 'ok');

// A LISTA RÁPIDA (conteudoEspiar): o que abre ao tocar num número, num alerta ou num cliente.
export type ItemRapido = { peca?: PecaDaLista; cliente?: string; direita?: string; sub?: string; tom?: 'perigo' | 'ajuste' };
export type ListaRapida = { titulo: string; apoio?: string; abas?: { nome: string; itens: ItemRapido[] }[]; itens?: ItemRapido[]; ordem?: string };
const antigas = (l: PecaDaLista[]) => [...l].sort((a, b) => (a.veiculacao_iso || a.prazo_iso || '9').localeCompare(b.veiculacao_iso || b.prazo_iso || '9'));
export function listaRapida(chave: string, N: NumerosDoDono, conteudos: Peca[]): ListaRapida | null {
  const L = N.hoje.lista, peca = (p: PecaDaLista): ItemRapido => ({ peca: p });
  if (chave === 'atrasadas') {
    const furando = antigas(L.atrasadas.filter((p) => p.furando)), prazo = antigas(L.atrasadas.filter((p) => !p.furando));
    return furando.length && prazo.length ? { titulo: 'Atrasadas', ordem: 'mais antigas primeiro', abas: [{ nome: 'Furando a data', itens: furando.map(peca) }, { nome: 'Só o prazo', itens: prazo.map(peca) }] }
      : { titulo: 'Atrasadas', ordem: 'mais antigas primeiro', itens: antigas(L.atrasadas).map(peca) };
  }
  if (chave === 'faltam') return { titulo: 'Vão ao ar hoje', abas: [{ nome: 'Ainda não prontas', itens: L.faltam.map(peca) }, { nome: 'Prontas', itens: L.prontas.map(peca) }] };
  if (chave === 'sem3') return { titulo: 'Clientes sem 3 posts na semana', itens: N.cobertura.sem3.map((c) => ({ cliente: c.cliente, direita: `${c.qtd}/${N.cobertura.meta}` })) };
  if (chave === 'atencao') return { titulo: 'Clientes que pedem atenção', itens: clientesDeOlho(N).map((c) => ({ cliente: c.cliente, sub: c.motivos.slice(0, 2).join(' · '), direita: c.saude === 'critico' ? 'Crítico' : 'Atenção', tom: c.saude === 'critico' ? 'perigo' : 'ajuste' })) };
  if (chave.startsWith('cliente:')) {
    const c = N.clientes.find((x) => x.cliente === chave.slice(8)); if (!c) return null;
    const vistos = new Set<string>(), pend = [...(c.lista?.atrasadas || []), ...(c.lista?.emRisco || [])].filter((p) => !vistos.has(p.id) && vistos.add(p.id));
    return { titulo: c.cliente, apoio: c.motivos.join(' · '), itens: antigas(pend).map(peca) };
  }
  if (chave.startsWith('alerta:')) {
    const a = N.alertas[Number(chave.slice(7))]; if (!a) return null;
    if (a.ref?.tipo === 'clientes') return { titulo: tituloDoAlerta(a), itens: (a.ref.nomes || []).map((cliente) => ({ cliente })) };
    if (a.ref?.tipo === 'semana') return null; // no sistema atual este alerta não abria nada; aqui o botão leva à Semana
    const l = pecasDoAlerta(a, conteudos);
    return { titulo: tituloDoAlerta(a), ordem: 'mais antigas primeiro', itens: l.map((d) => ({ peca: { id: d.id, nome: d.nome, cliente: d.cliente, status: d.status, veiculacao_iso: d.veiculacao_iso, prazo_iso: d.prazo_iso, responsavel: d.responsaveis.join(', ') } })) };
  }
  return null;
}
// Os mini números da coluna de consulta da Agência.
export function minisDaAgencia(N: NumerosDoDono, aprovacoes: { horas?: number | null; etapa: string }[], esperando: { minutos?: number }[]) {
  const limite: Record<string, number> = { interna: 24, cliente: 48, cadastrar: 24 };
  return { paradas: aprovacoes.filter((x) => x.horas != null && x.horas >= (limite[x.etapa] ?? 24)).length, whatsapp: esperando.filter((x) => (x.minutos || 0) >= 120).length, abaixoDe3: N.cobertura.sem3.length };
}
