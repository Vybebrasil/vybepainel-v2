// APROVAÇÃO DE CONTEÚDO (inventário v3/inventario/aprovacao-de-conteudo.md): os textos e recortes da tela, como em
// vybe-mundo-conteudo.js. A fila é a mesma do baralho do Hoje (filaDecidir, regras/portoes.ts). Módulo puro.
import { somarDias } from './fila.ts';
import { VybeEquilibrio as E, type Conta, type Objetivo } from './equilibrio.gerado.js';
import type { Peca } from './fila.ts';
import type { Decisao, PecaParaDecidir } from './portoes.ts';

const pl = (n: number, um: string, varios: string) => (n === 1 ? um : varios);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const diaDaSemana = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).getDay(); };
const dia = (v?: string | null) => (v ? String(v).slice(0, 10) : '');

export type Aba = 'aprovar' | 'cliente' | 'equilibrio' | 'links';
export const ABAS: [Aba, string][] = [['aprovar', 'Para aprovar'], ['cliente', 'Com o cliente'], ['equilibrio', 'Equilíbrio do mês'], ['links', 'Links']];
export const mesPorExtenso = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;
// esperaHa (:267): menos de 48 h em horas; depois em dias.
export const esperaHa = (h: number) => (h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} dias`);
// A linha de apoio do topo, na aba Para aprovar (linhaV2, :514).
export function linhaDoTopo(mes: string, fila: Decisao[] | null): string {
  if (!fila) return `${mesPorExtenso(mes)} · lendo o que espera você`;
  const n = fila.length, maior = Math.max(0, ...fila.map((x) => x.a.horas ?? 0));
  return `${mesPorExtenso(mes)} · ${n ? `${n} ${pl(n, 'espera', 'esperam')} você` : 'nada esperando você'}${maior >= 1 ? ` · a mais antiga há ${esperaHa(maior)}` : ''}`;
}
export const linhaDoCliente = (mes: string, comCliente: number) => `${mesPorExtenso(mes)} · ${comCliente} ${pl(comCliente, 'peça', 'peças')} com o cliente`;

// O título sem o formato na frente (tituloV2, :549) e o nome completo (nomeDaPeca, :285).
export function tituloSemFormato(a: Pick<PecaParaDecidir, 'titulo' | 'formato'>): string {
  const t = String(a.titulo || '').trim(), f = String(a.formato || '').trim();
  if (f && t.toLowerCase().startsWith(f.toLowerCase())) { const resto = t.slice(f.length).replace(/^\s*[-–—:·]\s*/, '').trim(); if (resto) return resto; }
  return t;
}
export const nomeDaPeca = (a: Pick<PecaParaDecidir, 'titulo' | 'formato'>) => (a.formato ? `${a.formato} · ${tituloSemFormato(a)}` : tituloSemFormato(a));
export const primeiroCliente = (a: Pick<PecaParaDecidir, 'cliente'>) => String(a.cliente || '').split(',')[0].trim();

// quando(i) (:257): a frase da data do cliente, longa e curta, com o tom.
export function quando(a: Pick<PecaParaDecidir, 'veiculacao' | 'prazo'>, hoje: string): { texto: string; curto: string; tom: '' | 'perigo' | 'alerta' } {
  const v = dia(a.veiculacao), p = dia(a.prazo);
  if (!v) return p ? { texto: `prazo ${dm(p)}`, curto: dm(p), tom: '' } : { texto: 'sem data do cliente', curto: 'sem data', tom: '' };
  if (v < hoje) return { texto: `ia ao ar ${dm(v)}`, curto: dm(v), tom: 'perigo' };
  if (v === hoje) return { texto: 'veicula hoje', curto: 'hoje', tom: 'alerta' };
  if (v === somarDias(hoje, 1)) return { texto: 'veicula amanhã', curto: 'amanhã', tom: 'alerta' };
  if (v <= somarDias(hoje, 6)) return { texto: `veicula ${DIAS[diaDaSemana(v)]}`, curto: DIAS[diaDaSemana(v)], tom: '' };
  return { texto: `veicula ${dm(v)}`, curto: dm(v), tom: '' };
}
// A terceira linha da fila (:555): a espera, ou a data quando não se sabe a espera.
export function esperaDaLinha(a: Pick<PecaParaDecidir, 'horas' | 'veiculacao' | 'prazo'>, hoje: string): { texto: string; tom: '' | 'perigo' | 'alerta' } {
  if (a.horas == null) { const q = quando(a, hoje); return { texto: q.texto, tom: q.tom }; }
  return a.horas < 1 ? { texto: 'entrou agora', tom: '' } : a.horas < 24 ? { texto: `há ${esperaHa(a.horas)}`, tom: '' } : { texto: `parada há ${esperaHa(a.horas)}`, tom: 'perigo' };
}
// O cartão laranja da peça da vez (laranjaV2, :510).
export function cartaoDaVez(a: PecaParaDecidir, k: number, n: number, hoje: string) {
  const h = a.horas ?? 0, p = dia(a.prazo);
  return { rotulo: `Augusto · para aprovar, ${k + 1} de ${n}`, titulo: tituloSemFormato(a),
    apoio: `${primeiroCliente(a) || 'Sem cliente'}.${h < 1 ? ' Entrou agora' : h < 24 ? ` Esperando há ${esperaHa(h)}` : ` Parada há ${esperaHa(h)}`}${p && p < hoje ? ', passou do prazo de ouro' : ''}.` };
}
// Os Detalhes da carta (:571).
export function detalhes(a: PecaParaDecidir, hoje: string): { rotulo: string; valor: string; tom?: 'perigo' | 'alerta' }[] {
  const v = dia(a.veiculacao), p = dia(a.prazo), h = a.horas;
  return [
    { rotulo: 'Vai ao ar', valor: v ? `${CURTOS[diaDaSemana(v)]} ${Number(v.slice(8))}` : quando(a, hoje).texto, tom: quando(a, hoje).tom || undefined },
    ...(p ? [{ rotulo: 'Prazo de ouro', valor: dm(p), tom: p < hoje ? ('perigo' as const) : undefined }] : []),
    { rotulo: 'Esperando', valor: h == null ? '—' : h < 1 ? 'entrou agora' : esperaHa(h), tom: h != null && h >= 24 ? ('alerta' as const) : undefined },
    { rotulo: 'Status', valor: a.status || 'Para aprovação' },
  ];
}
// Quem fez (quemFez, :277): os responsáveis da peça; depois os heads que ainda não estão na lista. Até 3.
export function quemFez(x: Decisao): { nome: string; papel: string }[] {
  const fez = x.d.responsaveis.map((n) => ({ nome: n.split(' ')[0], papel: 'fez a peça' }));
  const heads = (x.a.heads || []).map((h) => ({ nome: h.nome.split(' ')[0], papel: 'head do cliente' })).filter((h) => !fez.some((f) => f.nome === h.nome));
  return [...fez, ...heads].slice(0, 3);
}
// As peças da fila que veiculam amanhã (deAmanha, :266): a sequência "Aprovar as de amanhã".
export const deAmanha = (fila: Decisao[], hoje: string) => fila.filter((x) => dia(x.a.veiculacao) === somarDias(hoje, 1));
export const botaoDeAmanha = (n: number) => (n === 1 ? 'Aprovar a de amanhã' : `Aprovar as ${n} de amanhã`);
// Com o cliente: a espera de cada peça.
export const esperaDoCliente = (a: Pick<PecaParaDecidir, 'horas'>) => (a.horas != null && a.horas >= 1 ? `enviado há ${esperaHa(a.horas)}` : 'com o cliente');
// Por que não dá para decidir daqui (decisaoDaFila, :229).
export const MOTIVOS = { semPeca: 'ela ainda não carregou no painel', semAprovar: 'o quadro dela não tem o status depois da aprovação', semAlterar: 'o quadro dela não tem Alteração', bastao: 'mandar para a próxima etapa pede a passagem de bastão' };
export const avisoDeAbrir = (motivo: string) => `Abri a peça: ${motivo}.`;
export const VAZIO = { titulo: 'Nada esperando a sua aprovação.', texto: 'Quando uma peça entrar em Para aprovação, ela aparece aqui.' };

// O MÊS do topo: vale para o Equilíbrio e para os números do mês (a fila não tem recorte de mês).
export const mesSeguinte = (mes: string) => { const [a, m] = mes.split('-').map(Number); return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`; };
export const mesAnterior = (mes: string) => E.mesAnterior(mes);
export const nomeDoMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1];
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const dicaDeEsteMes = (mes: string) => `${maiuscula(mesPorExtenso(mes))}: voltar para este mês`;

// COM O CLIENTE e LINKS (corpoClienteV2, :613). As duas abas são a mesma tela.
export type Link = { id: string | number; cliente_id?: string | number; criado_em?: string; expira_em?: string; ultimo_acesso_em?: string | null; criado_por?: string; respostas?: number };
export type ClienteDosLinks = { id: string | number; nome: string; pendentes?: number; links?: Link[] };
const normal = (s: string) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// ACIDENTE CORRIGIDO (7): a peça casava com o cliente só pelo primeiro nome do texto; agora por qualquer um dos nomes.
export const doCliente = (a: Pick<PecaParaDecidir, 'cliente'>, nome: string) => String(a.cliente || '').split(',').some((c) => normal(c) === normal(nome));
export const dataEHora = (iso?: string) => { if (!iso) return ''; const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const respostasTexto = (n = 0) => (n ? `${n} ${pl(n, 'resposta', 'respostas')}` : 'nenhuma resposta');
export function linhaDaFolha(c: ClienteDosLinks): string {
  const l = c.links?.[0], p = c.pendentes || 0;
  if (l) return `link gerado por ${l.criado_por || 'alguém do time'} · vale até ${dataEHora(l.expira_em)} · ${respostasTexto(l.respostas)}`;
  return p ? `${p} ${pl(p, 'peça esperando', 'peças esperando')} o cliente, sem link` : 'nada esperando o cliente';
}
// ACIDENTE CORRIGIDO (14): só o primeiro link do cliente ganhava estado; agora cada link tem o seu.
export function estadoDoLink(l?: Link): { texto: string; tom: '' | 'perigo' | 'ajuste' } {
  if (!l) return { texto: 'Sem link ativo', tom: '' };
  if (!l.ultimo_acesso_em) return { texto: 'Link ainda não aberto', tom: 'perigo' };
  return { texto: l.respostas ? `Aberto, ${respostasTexto(l.respostas)}` : 'Aberto, sem resposta', tom: 'ajuste' };
}
export const VALIDADES = [7, 14, 30], VALIDADE_PADRAO = 14;
export function clientesDosLinks(clientes: ClienteDosLinks[], comO: PecaParaDecidir[]) {
  const pecasDe = (c: ClienteDosLinks) => comO.filter((p) => doCliente(p, c.nome));
  const comAlgo = clientes.filter((c) => (c.links?.length || 0) > 0 || (c.pendentes || 0) > 0 || pecasDe(c).length > 0);
  return { comAlgo: comAlgo.map((c) => ({ c, pecas: pecasDe(c) })), semNada: clientes.filter((c) => !comAlgo.includes(c)), semLink: comO.filter((p) => !clientes.some((c) => doCliente(p, c.nome))) };
}
export const linksAtivos = (clientes: ClienteDosLinks[]) => clientes.reduce((n, c) => n + (c.links?.length || 0), 0);
export const linksTexto = (n: number) => `${n} ${pl(n, 'link ativo', 'links ativos')}`;
// O cartão laranja da aba: a peça que espera o cliente há mais tempo.
export function cartaoDoCliente(comO: PecaParaDecidir[], clientes: ClienteDosLinks[]) {
  const p = [...comO].filter((x) => x.horas != null).sort((a, b) => (b.horas || 0) - (a.horas || 0))[0]; if (!p) return null;
  const c = clientes.find((x) => doCliente(p, x.nome)), l = c?.links?.[0];
  return { rotulo: l ? (l.ultimo_acesso_em ? 'Augusto · esperando resposta' : 'Augusto · link sem abrir') : 'Augusto · sem link', numero: esperaHa(p.horas || 0), titulo: `e ${primeiroCliente(p) || 'o cliente'} ainda não respondeu`,
    apoio: `${p.formato ? `${p.formato}, ` : ''}${tituloSemFormato(p)}.${l ? ` O link vale até ${dataEHora(l.expira_em)}.` : ''}`, cliente: c || null, botao: c ? (l ? 'Gerar outro link' : 'Gerar o link') : '' };
}
export const TEXTOS_DOS_LINKS = {
  pronto: 'Link pronto', copie: 'Copie e mande pelo canal de sempre. Ele aparece só agora.', copiado: 'Link copiado.', selecionado: 'Selecionado: use Ctrl/Cmd + C.', desligar: 'Desligar este link?', desligarTexto: 'Quem tiver o endereço não consegue mais abrir.',
  desligado: 'Link desligado.', semHead: 'Você ainda não é head de nenhum cliente.', semHeadTexto: 'O link de aprovação é gerado pelo head do cliente ou por quem administra.', ligando: 'Esta parte ainda está sendo ligada.',
  notaUm: ['Links e Com o cliente são um só', 'Cada link aparece aqui com o que foi mandado nele. Depois de gerado, o endereço aparece uma vez só: copie na hora.'], notaDois: ['Onde o cliente aprova', 'A grade do mês fica no VybeHub. Este link é para peça avulsa, quando não dá para esperar a grade.'],
};

// EQUILÍBRIO DO MÊS (dadosDoMes, :132; corpoEquilibrioV2, :651). As contas são as de vybe-conteudo-equilibrio.js.
export type Resposta = { acao?: string; nome?: string; em?: string };
export type Modulo = { pronto?: boolean; aviso?: string; objetivos?: Record<string, string>; respostas?: Record<string, Resposta> };
export const OBJETIVOS = E.OBJETIVOS, ROTULO = E.ROTULO, COR = E.COR, ETAPAS = E.ETAPAS, COR_SEM_OBJETIVO = '#B9B2A6';
export type { Conta, Objetivo };
export function dadosDoMes(pecas: Peca[], modulo: Modulo, ativos: string[] | null, mes: string) {
  const objetivos = modulo.objetivos || {}, respostas = modulo.respostas || {};
  const todas = pecas.filter((d) => d.origem === 'conteudo' && d.clientes.length > 0).map((d) => ({ ...d, objetivo: objetivos[d.id] || '' }));
  const atual = E.equilibrioDoMes(todas, { mes, clientes: ativos }), anterior = E.equilibrioDoMes(todas, { mes: mesAnterior(mes), clientes: ativos });
  const permitidos = ativos ? new Set(ativos.map(normal)) : null;
  const aprovadas = (m: string) => todas.filter((d) => E.dataDaPeca(d).startsWith(`${m}-`) && d.clientes.some((c) => !permitidos || permitidos.has(normal(c))) && E.etapaDeAprovacao(d.status, respostas[d.id]?.acao) === 'aprovado_cliente').length;
  return { atual, anterior, aprovadasAgora: aprovadas(mes), aprovadasAntes: aprovadas(mesAnterior(mes)), temPecas: todas.length > 0 };
}
export type DadosDoMes = ReturnType<typeof dadosDoMes>;
export const pct = (c: Conta, o: Objetivo) => { const cl = c.total - c.sem; return cl ? Math.round((c[o] / cl) * 100) : 0; };
export const resumoCurto = (c: Conta) => E.resumoCurto(c);
// O cartão laranja do Equilíbrio: quantos clientes estão sem mistura.
export function cartaoDoMix(d: DadosDoMes) {
  const comFalta = d.atual.clientes.filter((c) => c.falta.length > 0); if (!comFalta.length) return null;
  const sem = d.atual.geral.sem;
  return { rotulo: 'Augusto · o mix do mês', numero: comFalta.length, titulo: pl(comFalta.length, 'cliente sem mistura no mês', 'clientes sem mistura no mês'),
    apoio: `${sem ? `${sem} ${pl(sem, 'peça está', 'peças estão')} sem objetivo marcado. ` : ''}Falta ao menos um objetivo em cada um deles.`, primeiro: comFalta[0].cliente, botao: `Ver ${comFalta[0].cliente.split(' ')[0]}` };
}
export const diferenca = (agora: number, antes: number) => { const d = agora - antes; return d > 0 ? `+${d}` : d < 0 ? `−${Math.abs(d)}` : '0'; };
export const contraOMes = (agora: number, antes: number, mes: string) => { const d = agora - antes; return d > 0 ? `${d} a mais que em ${nomeDoMes(mes)}` : d < 0 ? `${Math.abs(d)} a menos que em ${nomeDoMes(mes)}` : `igual a ${nomeDoMes(mes)}`; };
export const tituloDoMix = (d: DadosDoMes, mes: string) => `· ${d.atual.geral.total} ${pl(d.atual.geral.total, 'peça', 'peças')} em ${nomeDoMes(mes)}`;
// O que falta na fila vazia (:605): o objetivo que falta em mais clientes.
export function faltaNoMes(d: DadosDoMes): string {
  const conta = OBJETIVOS.map((o) => [o, d.atual.clientes.filter((c) => c.falta.includes(o)).length] as const).sort((a, b) => b[1] - a[1])[0];
  return conta && conta[1] ? `Falta ${ROTULO[conta[0]].toLowerCase()} em ${conta[1]} ${pl(conta[1], 'cliente', 'clientes')} neste mês.` : '';
}

// O CALENDÁRIO DO CLIENTE (calendario, :758): semanas de segunda a domingo, um ponto por peça do cliente no dia.
export type Ponto = { d: Peca; objetivo: Objetivo | null; etapa: string; dica: string };
export function calendarioDoCliente(pecas: Peca[], modulo: Modulo, cliente: string, mes: string, hoje: string) {
  const objetivos = modulo.objetivos || {}, respostas = modulo.respostas || {};
  const doMes = pecas.filter((d) => d.origem === 'conteudo' && d.clientes.some((c) => normal(c) === normal(cliente)) && E.dataDaPeca(d).startsWith(`${mes}-`));
  const [a, m] = mes.split('-').map(Number), ultimo = new Date(a, m, 0).getDate(), vazios = (new Date(a, m - 1, 1).getDay() + 6) % 7;
  const dias = Array.from({ length: ultimo }, (_, k) => {
    const iso = `${mes}-${String(k + 1).padStart(2, '0')}`;
    const pontos: Ponto[] = doMes.filter((d) => E.dataDaPeca(d) === iso).map((d) => { const objetivo = E.objetivoValido(objetivos[d.id]), etapa = E.etapaDeAprovacao(d.status, respostas[d.id]?.acao);
      return { d, objetivo, etapa: etapa || '', dica: `${d.nome} · ${objetivo ? ROTULO[objetivo] : 'sem objetivo'}${etapa ? ` · ${E.ROTULO_ETAPA[etapa]}` : ''}` }; });
    return { iso, n: k + 1, hoje: iso === hoje, pontos };
  });
  return { vazios, dias, total: doMes.length };
}
export const SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
// A ficha da prévia da peça (previa, :779).
export function fichaDaPrevia(d: Peca, modulo: Modulo): { rotulo: string; valor: string }[] {
  const r = modulo.respostas?.[d.id], etapa = E.etapaDeAprovacao(d.status, r?.acao), data = E.dataDaPeca(d);
  return [{ rotulo: 'Data', valor: data ? dm(data) : '—' }, { rotulo: 'Status', valor: d.status || '—' }, { rotulo: 'Aprovação', valor: etapa ? E.ROTULO_ETAPA[etapa] : 'Em produção' },
    ...(r?.acao ? [{ rotulo: 'Cliente', valor: `${r.acao === 'aprovar' ? 'Aprovou' : 'Pediu ajuste'} · ${r.nome || 'cliente'}` }] : [])];
}
export const avisoDoObjetivo = (o: string) => (o ? `Objetivo: ${ROTULO[o as Objetivo] || o}` : 'Objetivo retirado');
export const AJUDA = [
  'Cada peça tem um objetivo: Atração traz gente nova, Educação explica e gera confiança, Conversão chama para comprar. Marque no cadastro ou na peça (gaveta → Objetivo).',
  'O equilíbrio do mês conta as peças de cada cliente pela data de veiculação e avisa o que falta: um objetivo zerado com 3 ou mais peças, ou abaixo de 20% com 5 ou mais.',
  'No calendário, a marca ao lado da bolinha mostra a aprovação: para aprovar internamente, alteração interna, aprovado internamente, alteração do cliente e aprovado pelo cliente (status do painel + resposta pelo link).',
  'Em Links de aprovação, o head gera um link com validade para o cliente aprovar ou pedir ajuste sem login. Ele só vê as peças dele em "Ag. Aprovação Cliente".',
  'Em Para aprovar, Aprovar manda a peça para Para agendar e Pedir alteração devolve com o seu recado. As duas pedem confirmação antes de gravar. Se o quadro da peça não tiver esses status, ela abre para você decidir por lá. Tocar na arte abre a peça; as setas do teclado passam para a próxima.',
];
