// DIREÇÃO DE ARTE, a tela do dock (inventário v3/inventario/direcao-de-arte.md §3): a mesma Criação do Hoje em outro
// desenho. Aqui só o que é desta tela: a espera e a origem de cada arte, o cartão da primeira da fila, a linha do time
// com pontos e limite, e o pé "De olho". As contas da Criação estão em regras/criacao.ts. Módulo puro.
import { primeiroCliente, quando, tituloSemFormato } from './aprovacao.ts';
import type { Criacao } from './criacao.ts';
import { PAPEL } from './criacao.ts';
import type { Decisao } from './portoes.ts';

const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export const subtitulo = (dia: string, artes: number, abertas: number) => `${dia} · ${artes === 1 ? '1 espera revisão' : `${artes} esperam revisão`} · ${pl(abertas, 'peça aberta', 'peças abertas')} no time`;
// A espera de cada arte (arteV2, vybe-mundo.js:2113): vermelha a partir de 24 horas.
export function esperaDaArte(horas?: number): { texto: string; tom: '' | 'perigo' } {
  const h = horas ?? 0;
  return h < 1 ? { texto: 'chegou agora', tom: '' } : h < 24 ? { texto: `há ${Math.round(h)} h`, tom: '' } : h < 48 ? { texto: `parada há ${Math.round(h)} h`, tom: 'perigo' } : { texto: `parada há ${Math.round(h / 24)} d`, tom: 'perigo' };
}
// De onde vem a prévia: undefined = ainda buscando; null = sem arquivo.
export const origemDaArte = (x: Decisao, hoje: string, previa: { thumb?: string | null } | null | undefined, buscando: boolean) => (buscando && previa === undefined ? 'buscando a prévia' : !previa ? 'sem arquivo anexado' : quando(x.a, hoje).texto);
export const headsDe = (x: Decisao) => (x.a.heads?.length ? `head ${x.a.heads.map((h) => h.nome.split(' ')[0]).join(', ')}` : '');
// A peça do quadro Demandas ou que não está carregada abre a lista de aprovação; as outras, a gaveta.
export const abreNaLista = (x: Decisao) => !x.carregada || x.d.origem === 'solicitacao';
// O cartão laranja: a primeira da fila (laranja da Direção de arte, :2129).
export function cartaoDaPrimeira(artes: Decisao[], hoje: string) {
  const x = artes[0]; if (!x) return null;
  const h = x.a.horas ?? 0, prazo = String(x.a.prazo || x.d.prazo_iso || '').slice(0, 10), venceu = Boolean(prazo) && prazo < hoje;
  return { rotulo: `Danilo · a primeira da fila${artes.length > 1 ? `, 1 de ${artes.length}` : ''}`, numero: h < 1 ? '' : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} d`, titulo: h < 1 ? 'Chegou agora para o seu parecer' : 'esperando o seu parecer',
    apoio: `${x.a.formato || 'Peça'} de ${primeiroCliente(x.a) || 'cliente sem nome'}, ${tituloSemFormato(x.a)}.${venceu ? ' Passou do prazo de ouro.' : ` ${maiuscula(quando(x.a, hoje).texto)}.`}` };
}
// O time em tabela (:2120): pontos e limite, venceram, hoje e abertas. Sem o perfil da pessoa, a carga é o número de
// peças e o limite, o maior número de peças entre as pessoas.
export function linhasDoTime(C: Criacao) {
  const maior = Math.max(1, ...C.porPessoa.map((y) => y.l.length));
  return C.porPessoa.map((x) => { const carga = x.perfil ? x.perfil.carga : x.l.length, limite = x.perfil ? x.perfil.limite : maior, pct = limite ? (carga / limite) * 100 : 0;
    return { id: x.u.id, nome: x.u.nome.split(' ')[0], papel: PAPEL[x.u.id] || 'Criação', carga, limite, largura: Math.min(100, Math.round(pct)), tom: pct > 100 ? 'perigo' : pct >= 60 ? 'alerta' : 'pronto', venceram: x.atr, hoje: x.hj, abertas: x.l.length }; });
}
export const cabecaDoTime = (C: Criacao) => `${C.itens.length} em aberto, ${C.deHoje.length} para hoje`;
// "em aprovação do cliente" é uma conta só desta tela: o status tem "cliente" e "aprova".
export const emAprovacaoDoCliente = (C: Criacao) => C.itens.filter((x) => /cliente/i.test(x.d.status) && /aprova/i.test(x.d.status)).length;
export function deOlho(C: Criacao, artes: number): { texto: string; tom: '' | 'perigo' | 'alerta'; ir?: 'conteudo' | 'demandas' }[] {
  const v = C.atrasadas.length;
  return [{ texto: artes === 1 ? '1 espera revisão' : `${artes} esperam revisão`, tom: artes ? 'perigo' : '', ir: 'conteudo' }, { texto: `${C.ajuste.length} em ajuste`, tom: C.ajuste.length ? 'alerta' : '', ir: 'demandas' },
    { texto: `${v} ${v === 1 ? 'venceu' : 'venceram'}`, tom: v ? 'perigo' : '' }, { texto: `${emAprovacaoDoCliente(C)} em aprovação do cliente`, tom: '' }];
}
export const VAZIOS = { parecer: ['Nada esperando o seu parecer', 'Quando uma arte pedir a sua decisão, ela aparece aqui.'], ajuste: 'Nenhum ajuste pedido. Quando uma peça voltar, ela aparece aqui com o que mudar.', time: 'Sem o time agora', fila: 'Nada para delegar nem cobrar agora.' };
