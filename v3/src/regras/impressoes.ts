// IMPRESSÕES (Produção; inventário v3/inventario/impressoes.md, de vybe-mundo-impressoes.js e server/impressoes.js): da
// arte à entrega na gráfica. As sete etapas, o que é aberta e atrasada, o filtro comum, a ordem e os grupos da lista, o
// funil, o pé "De olho", as decisões que o Nestor pede (cotação para fechar, gráfica sugerida), o cartão laranja, as
// somas, a ficha, os textos e os corpos das gravações. Módulo puro.
export type Etapa = { id: string; nome: string };
export type Evento = { de?: string | null; para: string; nota?: string | null; autor_nome?: string | null; em: string };
export type Cotacao = { id: string; fornecedor_id?: string; fornecedor_nome?: string | null; valor: number; prazo_dias?: number | null; observacao?: string | null; escolhida?: boolean };
export type Sugestao = { fornecedor_id: string; nome: string; motivo?: string };
export type Impressao = { id: string; titulo: string; cliente_id?: string | null; cliente_nome?: string | null; projeto_id?: string | null; projeto_nome?: string | null; conteudo_id?: string | null; demanda_status?: string | null;
  fornecedor_id?: string | null; fornecedor_nome?: string | null; material?: string | null; quantidade?: number | null; especificacao?: string | null; arquivo_url?: string | null; etapa: string; responsavel?: string | null; responsavel_nome?: string | null;
  pedido_em?: string | null; previsao?: string | null; entregue_em?: string | null; valor?: number | null; observacao?: string | null; atrasada?: boolean; eventos?: Evento[]; cotacoes?: Cotacao[]; sugestao?: Sugestao[] };
export type Regra = { id: string; nome: string; palavras?: string[]; responsavel_nome?: string | null; prazo_dias?: number | null; fornecedor_nome?: string | null; ativa?: boolean };
export type Aguardando = { conteudo_id: string; titulo: string; cliente?: string | null; proposta: null | { regra?: string; responsavel?: string | null; prazo?: string | null; prazo_dias?: number | null; fornecedor?: string | null } };
export type Ranking = { fornecedor_id: string; nome: string; entregues?: number; pontualidade?: number | null; prazo_medio_dias?: number | null; motivo?: string };
export type Dados = { hoje: string; gestao?: boolean; etapas: Etapa[]; impressoes: Impressao[]; clientes?: { id: string; nome: string }[]; fornecedores?: { id: string; nome: string; categoria?: string; cidade?: string; uf?: string }[]; pessoas?: { id: string; nome: string }[];
  projetos?: { id: string; nome: string; cliente_id?: string | null }[]; porFornecedor?: { fornecedor_id: string; nome: string; abertas: number; atrasadas?: number; entregues?: number; prazo_medio_dias?: number | null }[]; ranking?: Ranking[]; regras?: Regra[]; regras_ligadas?: boolean; aguardando?: Aguardando[] };

export const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const norm = (s: unknown) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const data = (iso: string) => { const [a, m, d] = String(iso).slice(0, 10).split('-').map(Number); return new Date(a, m - 1, d); };
export const ddmm = (iso?: string | null) => (iso ? `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}` : '');
export const diaCurto = (iso: string) => `${DIA[data(iso).getDay()]} ${ddmm(iso)}`;
export const reais = (v?: number | null, centavos = true) => (v == null ? '' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: centavos ? 2 : 0, minimumFractionDigits: centavos ? 2 : 0 }).replace(/ /g, ' '));
export const unidades = (i: Pick<Impressao, 'quantidade'>) => (i.quantidade ? `${Number(i.quantidade).toLocaleString('pt-BR')} un` : '');
export const mesDe = (hoje: string) => MES[Number(hoje.slice(5, 7)) - 1];

// As etapas (server/impressoes.js:29): as sete do caminho e "cancelado". Da quarta em diante a peça precisa de gráfica.
export const PEDE_GRAFICA = ['arquivo_enviado', 'em_impressao', 'pronto', 'entregue'], NA_GRAFICA = ['arquivo_enviado', 'em_impressao', 'pronto'];
export const TOM_DA_ETAPA: Record<string, 'cinza' | 'perigo' | 'laranja' | 'info' | 'pronto'> = { arte: 'cinza', orcamento: 'perigo', aprovado: 'laranja', arquivo_enviado: 'info', em_impressao: 'info', pronto: 'pronto', entregue: 'pronto', cancelado: 'cinza' };
export const caminho = (etapas: Etapa[]) => etapas.filter((e) => e.id !== 'cancelado');
export const nomeDaEtapa = (etapas: Etapa[], id: string) => etapas.find((e) => e.id === id)?.nome || id;
export const aberta = (i: Pick<Impressao, 'etapa'>) => !['entregue', 'cancelado'].includes(i.etapa);
export const proxima = (etapas: Etapa[], i: Pick<Impressao, 'etapa'>) => { const c = caminho(etapas), k = c.findIndex((e) => e.id === i.etapa); return k >= 0 && k < c.length - 1 ? c[k + 1] : null; };
export const travada = (i: Pick<Impressao, 'fornecedor_id'>, etapa: string) => PEDE_GRAFICA.includes(etapa) && !i.fornecedor_id;
export function diasDeAtraso(i: Pick<Impressao, 'previsao'>, hoje: string): number { return i.previsao && i.previsao < hoje ? Math.round((data(hoje).getTime() - data(i.previsao).getTime()) / 864e5) : 0; }

// O filtro comum às três vistas (visiveis, :79) e a busca (busca2, :369).
export type Filtro = { filtro: string; fornecedor: string; busca: string };
export const FILTRO_INICIAL: Filtro = { filtro: '', fornecedor: '', busca: '' };
export function visiveis(l: Impressao[], f: Filtro): Impressao[] {
  const q = norm(f.busca).trim();
  return l.filter((i) => (!f.fornecedor || String(i.fornecedor_id) === f.fornecedor) && (f.filtro === 'atrasadas' ? Boolean(i.atrasada) : f.filtro === 'semfornecedor' ? !i.fornecedor_id && aberta(i) : f.filtro.startsWith('etapa:') ? i.etapa === f.filtro.slice(6) : true)
    && (!q || norm(`${i.titulo} ${i.cliente_nome || ''} ${i.fornecedor_nome || ''} ${i.material || ''}`).includes(q)));
}
const ordem = (a: Impressao, b: Impressao) => (b.atrasada ? 1 : 0) - (a.atrasada ? 1 : 0) || String(a.previsao || '9').localeCompare(String(b.previsao || '9'));
export type Aba = 'abertas' | 'entregues' | 'canceladas' | 'todas';
export const daAba = (i: Impressao, aba: Aba) => (aba === 'todas' ? true : aba === 'abertas' ? aberta(i) : aba === 'entregues' ? i.etapa === 'entregue' : i.etapa === 'cancelado');
// A ordem da lista (daAba2, :386): abertas antes das fechadas; as abertas, atrasadas primeiro e depois a entrega mais
// próxima; as fechadas, as mais recentes primeiro. "Por gráfica" junta pelo nome (sem gráfica por último).
export function ordenar(l: Impressao[], porGrafica: boolean): Impressao[] {
  const fech = (i: Impressao) => String(i.entregue_em || i.previsao || ''), base = (a: Impressao, b: Impressao) => (aberta(a) ? 0 : 1) - (aberta(b) ? 0 : 1) || (aberta(a) ? ordem(a, b) : fech(b).localeCompare(fech(a)));
  return [...l].sort((a, b) => (porGrafica ? (a.fornecedor_nome ? 0 : 1) - (b.fornecedor_nome ? 0 : 1) || String(a.fornecedor_nome || '').localeCompare(String(b.fornecedor_nome || ''), 'pt-BR') : 0) || base(a, b));
}
export function grupoDe(i: Impressao, porGrafica: boolean): { nome: string; tom: '' | 'perigo' | 'alerta' } {
  if (porGrafica) return i.fornecedor_nome ? { nome: i.fornecedor_nome, tom: '' } : { nome: 'Sem gráfica', tom: 'alerta' };
  return i.etapa === 'entregue' ? { nome: 'Entregue', tom: '' } : i.etapa === 'cancelado' ? { nome: 'Cancelada', tom: '' } : i.atrasada ? { nome: 'Agora', tom: 'perigo' } : NA_GRAFICA.includes(i.etapa) ? { nome: 'Na gráfica', tom: '' } : { nome: 'Antes dela', tom: '' };
}
// A entrega de cada linha (entrega2, :372), nesta ordem.
export function entregaDe(i: Impressao, hoje: string): { texto: string; tom: '' | 'cinza' | 'perigo' | 'pronto' } {
  if (i.etapa === 'entregue') return { texto: `entregue ${ddmm(i.entregue_em)}`.trim(), tom: '' };
  if (i.etapa === 'cancelado') return { texto: 'cancelada', tom: 'cinza' };
  if (i.atrasada) { const n = diasDeAtraso(i, hoje); return { texto: n ? `${pl(n, 'dia', 'dias')} de atraso` : 'atrasada', tom: 'perigo' }; }
  if (i.etapa === 'pronto') return { texto: `retirar${i.previsao ? ` · ${ddmm(i.previsao)}` : ''}`, tom: 'pronto' };
  return i.previsao ? { texto: diaCurto(i.previsao), tom: '' } : { texto: 'sem data', tom: 'cinza' };
}
export function trilha(etapas: Etapa[], i: Impressao) { const c = caminho(etapas), k = c.findIndex((e) => e.id === i.etapa); return { passos: c.map((_e, n) => (i.etapa === 'entregue' || n < k ? 'ok' as const : n === k ? 'vez' as const : 'depois' as const)), rotulo: i.etapa === 'cancelado' ? 'Cancelada' : `Etapa ${k + 1} de ${c.length}: ${nomeDaEtapa(etapas, i.etapa)}` }; }

// O quadro inteiro: contagens que não dependem da busca nem do filtro (o funil, o pé, as somas, a coluna).
export function montar(d: Dados) {
  const hoje = d.hoje, mes = hoje.slice(0, 7), todas = d.impressoes || [], abertas = todas.filter(aberta), doMes = todas.filter((i) => i.etapa === 'entregue' && String(i.entregue_em || '').startsWith(mes));
  const soma = (l: Impressao[]) => l.reduce((s, i) => s + (Number(i.valor) || 0), 0), dono = Boolean(d.gestao);
  const funil = caminho(d.etapas).map((e, k) => { const l = abertas.filter((i) => i.etapa === e.id), atr = l.filter((i) => i.atrasada).length; return e.id === 'entregue' ? { ...e, numero: k + 1, n: doMes.length, nota: 'no mês', tom: '' as const } : { ...e, numero: k + 1, n: l.length, nota: atr ? pl(atr, 'atrasada', 'atrasadas') : '', tom: atr ? 'perigo' as const : '' as const }; });
  const semGrafica = abertas.filter((i) => !i.fornecedor_id).length, atrasadas = abertas.filter((i) => i.atrasada).length, prontas = abertas.filter((i) => i.etapa === 'pronto').length, naGrafica = abertas.filter((i) => NA_GRAFICA.includes(i.etapa)).length;
  const comPrev = doMes.filter((i) => i.previsao), noPrazo = comPrev.filter((i) => String(i.entregue_em) <= String(i.previsao)).length;
  return { hoje, dono, todas, abertas, doMes, funil, semGrafica, atrasadas, prontas, naGrafica, noPrazo, emAberto: soma(abertas), emAbertoNasGraficas: soma(abertas.filter((i) => i.fornecedor_id)), gastoNoMes: soma(doMes),
    graficas: [...(d.porFornecedor || [])].filter((g) => g.abertas > 0).sort((a, b) => b.abertas - a.abertas).slice(0, 5) };
}
export type Quadro = ReturnType<typeof montar>;
export type Vista = 'linhas' | 'etapas' | 'lista';
export const VISTAS: [Vista, string][] = [['linhas', 'Linhas'], ['etapas', 'Etapas'], ['lista', 'Lista']];
export function subtitulo(Q: Quadro, vista: Vista): string {
  const n = pl(Q.abertas.length, 'aberta', 'abertas');
  return vista === 'linhas' ? `${n} · ${Q.naGrafica} na gráfica · ${Q.prontas ? pl(Q.prontas, 'pronta para retirar', 'prontas para retirar') : 'nenhuma pronta para retirar'}` : vista === 'etapas' ? `${n} · arrastar o cartão muda a etapa · sem gráfica não passa do orçamento` : `a tabela inteira, com pedido${Q.dono ? ', valor' : ''} e a arte na esteira`;
}
export const cabecaDasLinhas = (Q: Quadro, aba: Aba, porGrafica: boolean) => `${aba === 'abertas' ? pl(Q.abertas.length, 'impressão aberta', 'impressões abertas') : aba === 'entregues' ? 'Entregues' : aba === 'canceladas' ? 'Canceladas' : pl(Q.todas.length, 'impressão', 'impressões')} · ${porGrafica ? 'juntas por gráfica' : aba === 'abertas' ? 'a entrega mais próxima primeiro' : 'as mais recentes primeiro'}`;
export const cabecaDaLista = (Q: Quadro) => `${pl(Q.todas.length, 'impressão', 'impressões')} · ${pl(Q.abertas.length, 'aberta', 'abertas')} e ${pl(Q.doMes.length, 'entregue', 'entregues')} em ${mesDe(Q.hoje)}`;
export const NOME_DA_ABA: Record<Aba, string> = { todas: 'Todas', abertas: 'Abertas', entregues: 'Entregues', canceladas: 'Canceladas' };
export function vazio(Q: Quadro, f: Filtro): [string, string, boolean] { return f.busca.trim() || f.filtro || f.fornecedor ? ['Nenhuma impressão neste filtro', 'Troque a busca ou o filtro.', false] : Q.todas.length ? ['Nada nesta aba', 'Acompanhe aqui da arte à entrega na gráfica.', false] : ['Nenhuma impressão ainda', 'Acompanhe aqui da arte à entrega na gráfica.', true]; }
// O pé "De olho" (:452): os números são sobre todas as abertas, sem a busca.
export function deOlho(Q: Quadro): { texto: string; tom: '' | 'alerta' | 'perigo' | 'pronto'; filtro?: string }[] {
  return [{ texto: `${Q.semGrafica} sem gráfica escolhida`, tom: Q.semGrafica ? 'alerta' : '', filtro: 'semfornecedor' }, { texto: pl(Q.atrasadas, 'atrasada', 'atrasadas'), tom: Q.atrasadas ? 'perigo' : '', filtro: 'atrasadas' },
    { texto: pl(Q.prontas, 'pronta para retirar', 'prontas para retirar'), tom: Q.prontas ? 'pronto' : '' }, ...(Q.dono ? [{ texto: `${reais(Q.emAbertoNasGraficas)} em aberto nas gráficas`, tom: '' as const }] : [])];
}
export const somas = (Q: Quadro) => (Q.dono ? [`${reais(Q.gastoNoMes)} entregue no mês`, `${reais(Q.emAberto)} em aberto`] : [`${pl(Q.doMes.length, 'entregue', 'entregues')} no mês`]);
export const ladrilhosDoMes = (Q: Quadro): [string, string][] => [[String(Q.doMes.length), Q.doMes.length === 1 ? 'entregue' : 'entregues'], [`${Q.noPrazo} de ${Q.doMes.length}`, 'no prazo'], ...(Q.dono ? [[reais(Q.gastoNoMes, false), 'gasto'] as [string, string]] : [])];
// O ranking no menu: a pontualidade vem em fração de 0 a 1 (a tela atual escrevia "1% no prazo" para 100%).
export const linhaDoRanking = (r: Ranking) => [pl(Number(r.entregues) || 0, 'entregue', 'entregues'), r.pontualidade == null ? '' : `${Math.round(Number(r.pontualidade) * 100)}% no prazo`].filter(Boolean).join(' · ');

// As decisões que o Nestor pede (decisoes, :219): por impressão aberta, a cotação mais barata sem nenhuma escolhida
// (só dono), senão a primeira gráfica sugerida para quem está sem gráfica. Atrasadas primeiro.
export type Decisao = { chave: string; tipo: 'cotacao'; i: Impressao; cotacao: Cotacao; de: number } | { chave: string; tipo: 'sugestao'; i: Impressao; sugestao: Sugestao };
export function decisoes(Q: Quadro, pulou: string[]): Decisao[] {
  return [...Q.abertas].sort(ordem).map((i): Decisao | null => {
    const cots = i.cotacoes || [];
    if (Q.dono && cots.length && !cots.some((c) => c.escolhida)) { const c = [...cots].sort((a, b) => a.valor - b.valor)[0]; return { chave: `cot:${c.id}`, tipo: 'cotacao', i, cotacao: c, de: cots.length }; }
    return !i.fornecedor_id && i.sugestao?.length ? { chave: `sug:${i.id}`, tipo: 'sugestao', i, sugestao: i.sugestao[0] } : null;
  }).filter((x): x is Decisao => Boolean(x) && !pulou.includes(x!.chave));
}
const deQuem = (i: Impressao) => `${i.titulo}${i.cliente_nome ? ` de ${i.cliente_nome}` : ''}`;
export type Laranja = { rotulo: string; numero: string; frase: string; apoio: string; botoes: { texto: string; acao: 'aprovar' | 'pular' | 'ver' | 'grafica' | 'nova'; id?: string }[] };
export function laranja(Q: Quadro, etapas: Etapa[], d: Decisao | null): Laranja {
  if (d?.tipo === 'cotacao') return { rotulo: 'cotação para fechar', numero: reais(d.cotacao.valor), frase: `para fechar ${d.i.titulo} com a ${d.cotacao.fornecedor_nome || 'gráfica'}`, apoio: `${d.de > 1 ? `A mais barata de ${d.de} cotações. ` : ''}Se aprovar, fornecedor, valor e previsão vão para a impressão.`, botoes: [{ texto: 'Aprovar', acao: 'aprovar' }, { texto: 'Agora não', acao: 'pular' }, { texto: 'Ver a peça', acao: 'ver', id: d.i.id }] };
  if (d?.tipo === 'sugestao') return { rotulo: 'gráfica sugerida', numero: '', frase: `Usar a ${d.sugestao.nome} em ${d.i.titulo}`, apoio: `${d.sugestao.motivo || 'A primeira do ranking para esta peça.'} A edição abre com ela escolhida; só grava quando você salvar.`, botoes: [{ texto: 'Aprovar', acao: 'aprovar' }, { texto: 'Agora não', acao: 'pular' }, { texto: 'Ver a peça', acao: 'ver', id: d.i.id }] };
  const urgentes = [...Q.abertas].sort(ordem), atr = urgentes.find((i) => i.atrasada), prox = urgentes.find((i) => i.previsao);
  const ver = (i: Impressao): Laranja['botoes'] => [{ texto: 'Ver a impressão', acao: 'ver', id: i.id }, ...(i.fornecedor_id ? [] : [{ texto: 'Escolher gráfica', acao: 'grafica' as const, id: i.id }])];
  if (atr) { const n = diasDeAtraso(atr, Q.hoje); return { rotulo: NA_GRAFICA.includes(atr.etapa) ? 'parada na gráfica' : 'atrasada', numero: n ? pl(n, 'dia', 'dias') : '', frase: n ? `de atraso em ${deQuem(atr)}` : `Atrasada: ${deQuem(atr)}`, apoio: `${atr.fornecedor_nome ? `Na ${atr.fornecedor_nome}. ` : 'Ainda sem gráfica. '}${atr.previsao ? `A entrega era ${diaCurto(atr.previsao)}.` : ''}`.trim(), botoes: ver(atr) }; }
  if (prox) return { rotulo: 'próxima entrega', numero: '', frase: `${deQuem(prox)} entrega ${diaCurto(prox.previsao!)}`, apoio: prox.fornecedor_nome ? `${nomeDaEtapa(etapas, prox.etapa)} na ${prox.fornecedor_nome}.` : `${nomeDaEtapa(etapas, prox.etapa)} · ainda sem gráfica.`, botoes: ver(prox) };
  return { rotulo: 'impressões em dia', numero: '', frase: Q.abertas.length ? `${pl(Q.abertas.length, 'impressão aberta', 'impressões abertas')}, nenhuma atrasada` : 'Nenhuma impressão aberta', apoio: 'Nada pede seu ok agora.', botoes: [{ texto: 'Nova impressão', acao: 'nova' }] };
}

// A ficha (ficha, :112).
export function fichaDe(i: Impressao, etapas: Etapa[], dono: boolean) {
  const prox = aberta(i) ? proxima(etapas, i) : null;
  return { topo: nomeDaEtapa(etapas, i.etapa), atrasada: Boolean(i.atrasada),
    dados: [['Cliente', `${i.cliente_nome || 'interno'}${i.projeto_nome ? ` · ${i.projeto_nome}` : ''}`], ['Fornecedor', i.fornecedor_nome || 'sem fornecedor'], ['Material', [i.material, i.quantidade ? `${Number(i.quantidade).toLocaleString('pt-BR')} un.` : ''].filter(Boolean).join(' · ') || '—'],
      ...(i.especificacao ? [['Especificação', i.especificacao]] : []), ['Previsão', [ddmm(i.previsao) || '—', i.pedido_em ? `pedido em ${ddmm(i.pedido_em)}` : '', i.entregue_em ? `entregue em ${ddmm(i.entregue_em)}` : ''].filter(Boolean).join(' · ')], ['Responsável', i.responsavel_nome || '—'],
      ...(dono && i.valor != null ? [['Valor', reais(i.valor)]] : []), ...(i.observacao ? [['Observação', i.observacao]] : [])] as [string, string][],
    avancar: prox ? { etapa: prox.id, texto: `Avançar para ${prox.nome}`, travada: travada(i, prox.id) } : null,
    mover: aberta(i) ? caminho(etapas).filter((e) => e.id !== i.etapa).map((e) => ({ ...e, travada: travada(i, e.id) })) : [],
    historico: [...(i.eventos || [])].reverse().map((e) => ({ titulo: e.de ? `${nomeDaEtapa(etapas, e.de)} → ${nomeDaEtapa(etapas, e.para)}` : nomeDaEtapa(etapas, e.para), quem: [e.autor_nome || '', quando(e.em)].filter(Boolean).join(' · '), nota: e.nota || '' })) };
}
const quando = (iso: string) => { const t = new Date(iso); return Number.isNaN(t.getTime()) ? '' : `${String(t.getDate()).padStart(2, '0')}/${String(t.getMonth() + 1).padStart(2, '0')}, ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`; };
export const linhaDaCotacao = (c: Cotacao) => [reais(c.valor), c.prazo_dias != null ? pl(c.prazo_dias, 'dia', 'dias') : '', c.observacao || ''].filter(Boolean).join(' · ');
export const SEM_GRAFICA_NAO_PASSA = 'Sem gráfica a impressão não passa do orçamento: escolha a gráfica primeiro.';

// O bloco do Nestor (nestorHtml, :56): os impressos sem dono e as regras.
export function propostaTxt(p: Aguardando['proposta']): string {
  if (!p) return 'sem regra que sirva: cadastre uma abaixo';
  return `${[p.responsavel ? `com ${p.responsavel}` : '', p.prazo ? `prazo ${ddmm(p.prazo)}` : p.prazo_dias != null ? 'prazo da peça mantido' : '', p.fornecedor ? `gráfica ${p.fornecedor}` : ''].filter(Boolean).join(' · ')}${p.regra ? ` (regra “${p.regra}”)` : ''}`.trim();
}
export const linhaDaRegra = (r: Regra) => [r.palavras?.length ? `quando tem ${r.palavras.join(', ')}` : 'padrão (quando nenhuma outra serve)', r.responsavel_nome || '', r.prazo_dias != null ? pl(r.prazo_dias, 'dia', 'dias') : '', r.fornecedor_nome || '', r.ativa === false ? 'desligada' : ''].filter(Boolean).join(' · ');
export const nestorAparece = (d: Dados) => Boolean(d.aguardando?.length || d.regras?.length || d.regras_ligadas === false || d.gestao);

// O formulário (formulario, :145). Os limites são os do servidor (a tela atual deixava passar 120 no material e 0 na
// quantidade, que o servidor recusa). Editar manda de volta a arte ligada (a tela atual apagava a ligação).
export type Form = { id?: string; titulo: string; cliente_id: string; projeto_id: string; fornecedor_id: string; responsavel: string; material: string; quantidade: string; previsao: string; valor: string; especificacao: string; arquivo_url: string; observacao: string; criar_arte: boolean; conteudo_id?: string | null };
export const formDe = (i?: Impressao | null, fornecedor?: string): Form => ({ ...(i ? { id: i.id, conteudo_id: i.conteudo_id ?? null } : {}), titulo: i?.titulo || '', cliente_id: i?.cliente_id || '', projeto_id: i?.projeto_id || '', fornecedor_id: fornecedor ?? i?.fornecedor_id ?? '', responsavel: i?.responsavel || '', material: i?.material || '',
  quantidade: i?.quantidade ? String(i.quantidade) : '', previsao: i?.previsao || '', valor: i?.valor == null ? '' : String(i.valor), especificacao: i?.especificacao || '', arquivo_url: i?.arquivo_url || '', observacao: i?.observacao || '', criar_arte: !i });
const num = (t: string) => Number(String(t).replace(',', '.'));
export function recusaDoForm(f: Form, dono: boolean): string {
  const q = f.quantidade.trim() ? num(f.quantidade) : null, v = f.valor.trim() ? num(f.valor) : null;
  return !f.titulo.trim() ? 'Informe o que imprimir.' : f.titulo.trim().length > 200 ? 'O que imprimir: máximo de 200 caracteres.' : f.material.trim().length > 80 ? 'Material: máximo de 80 caracteres.' : q !== null && (!Number.isInteger(q) || q < 1) ? 'Quantidade: um número inteiro a partir de 1.'
    : dono && v !== null && (Number.isNaN(v) || v < 0) ? 'Valor inválido.' : f.arquivo_url.trim() && !/^https:\/\/\S+$/.test(f.arquivo_url.trim()) ? 'Arquivo: use um endereço que comece com https://' : '';
}
export function corpoDoForm(f: Form, dono: boolean) {
  return { acao: 'impressao_salvar', ...(f.id ? { id: f.id, conteudo_id: f.conteudo_id ?? null } : { criar_arte: f.criar_arte }), titulo: f.titulo.trim(), cliente_id: f.cliente_id || null, projeto_id: f.projeto_id || null, fornecedor_id: f.fornecedor_id || null, responsavel: f.responsavel || null, material: f.material.trim(),
    quantidade: f.quantidade.trim() ? num(f.quantidade) : null, previsao: f.previsao || null, ...(dono ? { valor: f.valor.trim() ? num(f.valor) : null } : {}), especificacao: f.especificacao.trim(), arquivo_url: f.arquivo_url.trim(), observacao: f.observacao.trim() };
}
// As listas do formulário guardam o valor atual mesmo quando ele saiu da lista (cliente inativo, gráfica arquivada):
// sem isso, editar apagava o campo.
export const opcoesCom = <T extends { id: string; nome: string }>(lista: T[] | undefined, id: string | null | undefined, nome: string | null | undefined): { id: string; nome: string }[] => { const l = (lista || []).map((x) => ({ id: String(x.id), nome: x.nome })); return id && !l.some((x) => x.id === String(id)) ? [...l, { id: String(id), nome: `${nome || 'atual'} (fora da lista)` }] : l; };
export const projetosDoCliente = (projetos: Dados['projetos'], cliente: string) => (projetos || []).filter((p) => !p.cliente_id || String(p.cliente_id) === cliente);
export type NovaCotacao = { fornecedor_id: string; valor: string; prazo_dias: string; observacao: string };
export const recusaDaCotacao = (c: NovaCotacao) => { const v = num(c.valor), p = c.prazo_dias.trim() ? num(c.prazo_dias) : null; return !c.fornecedor_id ? 'Escolha o fornecedor.' : !c.valor.trim() || Number.isNaN(v) || v < 0 ? 'Informe o valor da cotação.' : p !== null && (!Number.isInteger(p) || p < 0 || p > 365) ? 'Prazo em dias, de 0 a 365.' : ''; };
export type NovaRegra = { nome: string; palavras: string; responsavel: string; prazo_dias: string; fornecedor_id: string; ordem: string };
export const REGRA_INICIAL: NovaRegra = { nome: '', palavras: '', responsavel: '', prazo_dias: '', fornecedor_id: '', ordem: '100' };
export const recusaDaRegra = (r: NovaRegra) => (!r.nome.trim() ? 'Informe nome da regra.' : !r.responsavel && !r.prazo_dias.trim() && !r.fornecedor_id ? 'A regra precisa dizer quem faz, o prazo ou a gráfica.' : r.prazo_dias.trim() && !(num(r.prazo_dias) >= 0 && num(r.prazo_dias) <= 120) ? 'Prazo em dias, de 0 a 120.' : '');
export const CORPO = {
  etapa: (id: string, etapa: string) => ({ acao: 'impressao_etapa', id, etapa }), cancelar: (id: string, nota: string) => ({ acao: 'impressao_etapa', id, etapa: 'cancelado', nota: nota.trim() }),
  cotacao: (impressao_id: string, c: NovaCotacao) => ({ acao: 'cotacao_salvar', impressao_id, fornecedor_id: c.fornecedor_id, valor: num(c.valor), prazo_dias: c.prazo_dias.trim() ? num(c.prazo_dias) : null, observacao: c.observacao.trim() }),
  escolher: (id: string) => ({ acao: 'cotacao_escolher', id }), regra: (r: NovaRegra) => ({ acao: 'regra_salvar', nome: r.nome.trim(), palavras: r.palavras.trim(), responsavel: r.responsavel, prazo_dias: r.prazo_dias.trim(), fornecedor_id: r.fornecedor_id, ordem: r.ordem.trim() }), tirarRegra: (id: string) => ({ acao: 'regra_remover', id }),
};
export const AVISO = { criada: (arte: boolean) => `Impressão criada.${arte ? ' A arte foi para Solicitações como demanda.' : ''}`, salva: 'Impressão salva.', etapa: (nome: string) => `Foi para ${nome}.`, cancelada: 'Impressão cancelada.', cotacao: 'Cotação guardada.', escolhida: 'Cotação escolhida: fornecedor, valor e previsão foram para a impressão.', regra: 'Regra guardada: o Nestor passa a usá-la.', regraTirada: 'Regra tirada.' };
