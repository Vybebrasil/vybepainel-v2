// PAINEL DE TRABALHO, vista FEED: a grade do Instagram de cada cliente — o que vai sair (peças, e X onde falta post
// pela regra do cliente) e o que já está no ar. Inventário painel-de-trabalho.md §1.7 e §3.9; as regras são as de
// vybe-feed.js (feedRegraLimpa, feedFormato, feedJanela, feedDoCliente, feedMontar).
// Módulo puro; tests/v3-feed.test.mjs cobra cada regra.
import type { Peca } from './fila.ts';
import { somarDias } from './fila.ts';
import { vaiProFeed } from './mes.ts';
import { semanaDe } from './painel.ts';
import { INSTAGRAM_DO_CEREBRO, datasSazonaisDoAno } from './sazonal.gerado.js';

const pl = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;
const norma = (s: string) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const SEMANAS = 4, POR_SEMANA = 3;
// Os dias bons para um post quando a semana tem buraco: seg, qua, sex; depois ter, qui, sáb, dom (0 = segunda).
const DIAS_PADRAO = [0, 2, 4, 1, 3, 5, 6], SEMANA_CURTA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'], DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const diaDaSemana = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).getDay(); };
export const dm = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
export const quando = (iso: string) => `${DIAS[diaDaSemana(iso)]} ${dm(iso)}`;

// A regra do feed de cada cliente (cadastro.feed): quantos posts por semana, em que dias pode sair post e "sem buraco".
// Sem regra gravada: 3 por semana, qualquer dia.
export type Regra = { porSemana: number; dias: number[]; semBuraco: boolean; gravada: boolean };
export function regraLimpa(bruto: unknown): Regra {
  const r = bruto && typeof bruto === 'object' && !Array.isArray(bruto) ? (bruto as { porSemana?: unknown; dias?: unknown; semBuraco?: unknown }) : null;
  const n = Number(r?.porSemana);
  const dias = Array.isArray(r?.dias) ? [...new Set((r!.dias as unknown[]).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b) : [0, 1, 2, 3, 4, 5, 6];
  return { porSemana: r && Number.isInteger(n) && n >= 0 && n <= 7 ? n : POR_SEMANA, dias, semBuraco: r?.semBuraco === true, gravada: Boolean(r) };
}
export const ordemDaRegra = (regra: Regra) => DIAS_PADRAO.filter((d) => regra.dias.includes(d));
export function textoDaRegra(regra: Regra): string {
  if (regra.semBuraco) return 'sem meta fixa · só o que existe';
  if (!regra.porSemana) return 'sem post fixo na semana';
  return `${pl(regra.porSemana, 'post', 'posts')} por semana · ${!regra.dias.length ? 'nenhum dia' : regra.dias.length === 7 ? 'qualquer dia' : regra.dias.map((d) => SEMANA_CURTA[d]).join(' ')}`;
}

// O formato da peça e se ela entra na grade (story, motion e vídeo solto não entram; sem formato conta como post).
export type Formato = { nome: string; feed: boolean; chave: 'post' | 'reels' | 'carrossel' | 'card' | 'foto' | 'outro' };
export function formatoDe(bruto: string): Formato {
  const k = norma(bruto);
  if (!k) return { nome: 'Post', feed: true, chave: 'post' };
  if (k.startsWith('reel')) return { nome: 'Reels', feed: true, chave: 'reels' };
  if (k.startsWith('carross')) return { nome: 'Carrossel', feed: true, chave: 'carrossel' };
  if (k.startsWith('card')) return { nome: 'Card', feed: true, chave: 'card' };
  if (k.startsWith('foto')) return { nome: 'Fotografia', feed: true, chave: 'foto' };
  if (k.startsWith('feed')) return { nome: 'Post', feed: true, chave: 'post' };
  return { nome: String(bruto).trim(), feed: vaiProFeed({ formato: bruto }), chave: 'outro' };
}
export function usuarioDoInstagram(v: unknown): string {
  let s = String(v || '').trim(); const url = s.match(/instagram\.com\/([^/?#\s]+)/i); if (url) s = url[1];
  s = s.replace(/^@+/, '').replace(/\/+$/, '').toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(s) ? s : '';
}

// Sem @ no cadastro, vale o do "cérebro" do cliente (pelo nome, por um apelido ou pelo começo do nome), como no sistema atual.
export function instagramDoCerebro(nome: string): string {
  const n = norma(nome);
  return INSTAGRAM_DO_CEREBRO.find((d) => norma(d.nome) === n || d.apelidos.some((a) => norma(a) === n) || norma(d.nome).startsWith(n) || n.startsWith(norma(d.nome)))?.instagram || '';
}
// A data comemorativa do dia: a mais forte (destaque vale 2, feriado vale 1); sem força, nenhuma (feedSazonal, vybe-feed.js:152).
const SAZONAL = new Map<number, Map<string, { nome: string; forca: number }>>();
export function sazonalDoDia(iso: string): string {
  if (!iso) return '';
  const ano = Number(iso.slice(0, 4));
  if (!SAZONAL.has(ano)) {
    const porDia = new Map<string, { nome: string; forca: number }>();
    try { for (const d of datasSazonaisDoAno(ano)) { const atual = porDia.get(d.iso), forca = (Number(d.destaque) || 0) * 2 + (d.feriado ? 1 : 0); if (forca > 0 && (!atual || forca > atual.forca)) porDia.set(d.iso, { nome: d.nome, forca }); } } catch { /* sem calendário sazonal */ }
    SAZONAL.set(ano, porDia);
  }
  return SAZONAL.get(ano)!.get(iso)?.nome || '';
}
// Os clientes do feed: ativos, por nome, com carteira, heads, o @ e a regra. O mesmo nome ou o mesmo @ aparece uma vez.
export type ClienteDoCadastro = { id?: string | number; nome: string; ativo?: boolean; heads?: string; instagram?: string; cadastro?: { instagram?: string; bio_instagram?: string; feed?: unknown } };
export type ClienteDoFeed = { nome: string; id: string | number | null; usuario: string; carteira: string; heads: string[]; bio: string; regra: Regra };
export function clientesDoFeed(cadastro: ClienteDoCadastro[], carteiraDe: (c: string) => string): ClienteDoFeed[] {
  const out: ClienteDoFeed[] = [];
  for (const c of cadastro.filter((x) => x.ativo !== false && x.nome).slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))) {
    const usuario = usuarioDoInstagram(c.cadastro?.instagram || c.instagram || instagramDoCerebro(c.nome));
    if (out.some((o) => norma(o.nome) === norma(c.nome) || (usuario && o.usuario === usuario))) continue;
    out.push({ nome: c.nome, id: c.id ?? null, usuario, carteira: carteiraDe(c.nome), heads: String(c.heads || '').split(',').map((h) => h.trim()).filter(Boolean), bio: String(c.cadastro?.bio_instagram || '').trim(), regra: regraLimpa(c.cadastro?.feed) });
  }
  return out;
}
export const filtrarClientes = (clientes: ClienteDoFeed[], carteira: string, head: string) => clientes.filter((c) => (carteira === 'all' || c.carteira === carteira) && (head === 'all' || c.heads.includes(head)));

// A janela da grade: as próximas 4 semanas (de segunda) ou um mês inteiro.
export type Janela = { modo: 'semanas' | 'mes'; mes: string; ini: string; fim: string; seg0: string; semanas: number; hoje: string; rotulo: string };
export function janela(vista: 'semanas' | 'mes', mes: string, hoje: string): Janela {
  if (vista === 'mes') {
    const m = mes || hoje.slice(0, 7), [a, n] = m.split('-').map(Number), ini = `${m}-01`, fim = `${m}-${String(new Date(a, n, 0).getDate()).padStart(2, '0')}`, seg0 = semanaDe(ini)[0];
    const dias = Math.round((Date.parse(fim) - Date.parse(seg0)) / 864e5) + 1;
    return { modo: 'mes', mes: m, ini, fim, seg0, semanas: Math.ceil(dias / 7), hoje, rotulo: `em ${MESES[n - 1]}${a !== Number(hoje.slice(0, 4)) ? ` de ${a}` : ''}` };
  }
  const seg0 = semanaDe(hoje)[0];
  return { modo: 'semanas', mes: '', ini: seg0, fim: somarDias(seg0, SEMANAS * 7 - 1), seg0, semanas: SEMANAS, hoje, rotulo: `nas próximas ${SEMANAS} semanas` };
}

// As peças do cliente que entram na grade: produção pela veiculação e solicitações de feed pela conclusão; fora o que
// foi cancelado e o que não é formato de feed.
export type Quadro = { item: Peca; iso: string; fmt: Formato; request: boolean; trocada?: boolean };
export function doCliente(pecas: Peca[], nome: string): Quadro[] {
  const alvo = norma(nome);
  return pecas.filter((d) => !/cancel/i.test(d.status || '') && d.clientes.some((c) => norma(c) === alvo) && (d.origem !== 'solicitacao' || vaiProFeed(d)))
    .map((d) => ({ item: d, request: d.origem === 'solicitacao', iso: d.origem === 'solicitacao' ? d.conclusao_iso || '' : d.veiculacao_iso, fmt: formatoDe(d.formato) }))
    .filter((x) => x.fmt.feed && /^\d{4}-\d{2}-\d{2}$/.test(x.iso));
}
// Prazo de ouro vencido e a peça ainda não chegou em Para agendar, Agendado ou Finalizado.
export const atrasada = (x: Quadro, hoje: string) => !x.request && /^\d{4}-\d{2}-\d{2}$/.test(x.item.prazo_iso || '') && x.item.prazo_iso < hoje && !/agendad|para agendar|finaliz|publicad/i.test(x.item.status || '');

// Monta a grade de um cliente (feedMontar, vybe-feed.js:219): o que vai sair, os buracos pela regra e o que já saiu.
export type Buraco = { iso: string; buraco: true; sazonal: string };
export type Semana = { ini: string; dias: { iso: string; n: number; buraco: boolean; fora: boolean }[]; n: number; meta: number; rotulo: string };
export function montar(cli: Pick<ClienteDoFeed, 'nome' | 'regra'>, pecas: Peca[], jan: Janela, troca?: Map<string, string>) {
  const hoje = jan.hoje, inicio = jan.ini > hoje ? jan.ini : hoje, fim = jan.fim, regra = cli.regra;
  const todas = doCliente(pecas, cli.nome).map((x) => (troca?.has(x.item.id) ? { ...x, iso: troca.get(x.item.id)!, trocada: true } : x)), futuras = todas.filter((x) => x.iso >= inicio && x.iso <= fim), ocupados = new Set(todas.map((x) => x.iso));
  const buracos: Buraco[] = [], semanas: Semana[] = [];
  for (let s = 0; s < jan.semanas; s += 1) {
    const ini = somarDias(jan.seg0, s * 7), fimS = somarDias(ini, 6);
    // Conta tudo da semana dentro da janela (o que já saiu também conta); buraco só de hoje em diante, sem peça no dia e
    // só nos dias da regra do cliente.
    const diasNaJanela = ordemDaRegra(regra).map((d) => somarDias(ini, d)).filter((iso) => iso >= jan.ini && iso <= fim);
    const meta = regra.semBuraco || !regra.porSemana ? 0 : Math.min(regra.porSemana, diasNaJanela.length);
    const naSemana = todas.filter((x) => x.iso >= ini && x.iso <= fimS && x.iso >= jan.ini && x.iso <= fim);
    let falta = meta - naSemana.length;
    for (const iso of diasNaJanela) {
      if (falta <= 0) break;
      if (iso < hoje || ocupados.has(iso) || buracos.some((b) => b.iso === iso)) continue;
      buracos.push({ iso, buraco: true, sazonal: sazonalDoDia(iso) }); falta -= 1;
    }
    semanas.push({ ini, n: naSemana.length, meta, rotulo: `${Number(ini.slice(8))} a ${Number(fimS.slice(8))} ${MESES[Number(fimS.slice(5, 7)) - 1].slice(0, 3)}`,
      dias: Array.from({ length: 7 }, (_v, i) => { const iso = somarDias(ini, i); return { iso, n: todas.filter((x) => x.iso === iso).length, buraco: buracos.some((b) => b.iso === iso), fora: iso < jan.ini || iso > fim }; }) });
  }
  const ordem = (a: { iso: string; buraco?: boolean }, b: { iso: string; buraco?: boolean }) => b.iso.localeCompare(a.iso) || Number(Boolean(a.buraco)) - Number(Boolean(b.buraco));
  // A grade mostra também o que vem depois da janela (e, num mês adiante, o que vem antes dele); buraco só dentro dela.
  const fora = todas.filter((x) => x.iso >= hoje && (x.iso < inicio || x.iso > fim));
  const grade: (Quadro | Buraco)[] = [...futuras, ...buracos, ...fora].sort(ordem);
  const publicadas = todas.filter((x) => x.iso < hoje).sort((a, b) => b.iso.localeCompare(a.iso));
  // Três do mesmo formato em seguida, na ordem em que vão ao ar: a grade fica repetida.
  const seq = futuras.slice().sort((a, b) => a.iso.localeCompare(b.iso));
  let repetido = '';
  for (let i = 2; i < seq.length && !repetido; i += 1) if (seq[i].fmt.chave === seq[i - 1].fmt.chave && seq[i].fmt.chave === seq[i - 2].fmt.chave && seq[i].fmt.chave !== 'post') repetido = seq[i].fmt.nome;
  return { grade, futuras, buracos, publicadas, repetido, atrasadas: futuras.filter((x) => atrasada(x, hoje)).length, semanas, regra };
}
// O "no ar": com os posts do Instagram lidos, eles; com a captura, o que a Vybe publicou depois dela vem na frente.
export type PostDoInstagram = { codigo?: string; link?: string; imagem?: string; tipo?: string; data?: string; fixado?: boolean };
export type Perfil = { usuario?: string; erro?: string; fonte?: string; capturado_em?: string; posts?: PostDoInstagram[]; seguidores?: number; total_posts?: number; bio?: string; foto?: string; nome?: string };
export function noAr(publicadas: Quadro[], perfil: Perfil | null | undefined): ({ ig: PostDoInstagram } | Quadro)[] {
  if (!perfil?.posts?.length) return publicadas;
  const desde = perfil.fonte === 'captura' ? String(perfil.capturado_em || '').slice(0, 10) : '';
  return [...(desde ? publicadas.filter((x) => x.iso > desde) : []), ...perfil.posts.map((p) => ({ ig: p }))];
}
export const NO_AR_POR_VEZ = 36;
export const origemDoNoAr = (p: Perfil | null | undefined) => (p?.erro ? 'as últimas veiculadas' : p?.fonte === 'captura' ? `feed lido em ${dm(String(p.capturado_em || '').slice(0, 10))}` : p?.fonte === 'meta' ? 'pela conta da Meta' : p?.posts?.length ? 'do perfil público' : 'as últimas veiculadas');
export function numeroDoInstagram(n: unknown): string {
  const v = Number(n); if (n == null || n === '' || !Number.isFinite(v)) return '–';
  if (v >= 1e6) return `${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (v >= 1e4) return `${(v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return v.toLocaleString('pt-BR');
}

// Textos.
export const dicaDaPeca = (x: Quadro, hoje: string) => `${x.item.nome || 'Peça'} · ${x.fmt.nome} · ${quando(x.iso)}${x.item.status ? ` · ${x.item.status}` : ''}${atrasada(x, hoje) ? ' · prazo de ouro vencido' : ''}. Arraste para trocar o dia; clique para abrir.`;
export const dicaDoBuraco = (iso: string, sazonal = '') => `Sem post em ${quando(iso)}${sazonal ? ` (${sazonal})` : ''}: cadastrar um post para este dia; arraste uma peça para cá para trocar o dia`;
export const dicaDaPublicada = (x: Quadro) => `${x.item.nome || 'Peça'} · veiculada em ${dm(x.iso)}`;
export const dicaDoInstagram = (p: PostDoInstagram) => `${p.data ? `No ar desde ${dm(String(p.data).slice(0, 10))}` : 'No ar'}${p.fixado ? ' (fixado)' : ''}: abrir no Instagram`;
export const cabecaDaLista = (clientes: number, buracos: number) => [pl(clientes, 'cliente', 'clientes'), buracos ? `${pl(buracos, 'post', 'posts')} faltando` : 'nenhum buraco'];
export const ordenarPorBuracos = <T extends { nome: string; buracos: number }>(l: T[]) => l.slice().sort((a, b) => b.buracos - a.buracos || a.nome.localeCompare(b.nome, 'pt-BR'));
export function linhaDoTopo(clientes: { nome: string }[], i: number, rotulo: string): string {
  if (!clientes.length) return `feed dos clientes · nenhum cliente neste filtro ${rotulo}`;
  const depois = clientes[(i + 1) % clientes.length];
  return `feed dos clientes · ${clientes[i].nome}, ${i + 1} de ${clientes.length}${clientes.length > 1 ? ` · depois vem ${depois.nome}` : ''}`;
}
export const resumoDoSair = (g: ReturnType<typeof montar>, fim: string) => `${pl(g.futuras.length, 'post', 'posts')} até ${dm(fim)}`;
// O cartão do VYBES: os buracos, ou o que está a sair; no apoio, o que pede atenção.
export function laranja(cli: { nome: string; heads: string[] }, g: ReturnType<typeof montar>, jan: Janela, semArte = 0) {
  const b = g.buracos.length, sair = g.futuras.length;
  const apoio = [semArte ? `${pl(semArte, 'peça', 'peças')} ainda sem arte` : '', g.atrasadas ? `${pl(g.atrasadas, 'peça', 'peças')} com o prazo de ouro vencido` : '', g.repetido ? `três ${g.repetido} em seguida` : '', cli.heads.length ? `head: ${cli.heads.join(', ')}` : ''].filter(Boolean).join(' · ');
  return { quem: `VYBES · o feed de ${cli.nome}`, numero: b || sair, titulo: b ? `${b === 1 ? 'post' : 'posts'} faltando ${jan.rotulo}` : `${sair === 1 ? 'post' : 'posts'} a sair ${jan.rotulo}${g.regra.porSemana && !g.regra.semBuraco ? `, ${g.regra.porSemana} por semana` : ''}`, apoio };
}
export const tituloDasSemanas = (jan: Janela) => (jan.modo === 'mes' ? `${MESES[Number(jan.mes.slice(5, 7)) - 1].replace(/^./, (c) => c.toUpperCase())} de ${jan.mes.slice(0, 4)}` : `As próximas ${SEMANAS} semanas`);
export const somarMes = (mes: string, q: number) => { const [a, m] = mes.split('-').map(Number), x = new Date(a, m - 1 + q, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };

// Arrastar: peça sobre peça troca as datas das duas; sobre um X ou dia livre, move. Só dentro do mesmo cliente.
export function movimentos(origem: Quadro, alvo: Quadro | Buraco): { item: string; data: string }[] {
  if (origem.iso === alvo.iso) return [];
  return 'item' in alvo ? [{ item: origem.item.id, data: alvo.iso }, { item: alvo.item.id, data: origem.iso }] : [{ item: origem.item.id, data: alvo.iso }];
}
export const avisoDoArrasto = (origem: Quadro, alvo: Quadro | Buraco) => ('item' in alvo ? `Trocadas: ${origem.item.nome} vai para ${dm(alvo.iso)} e ${alvo.item.nome} para ${dm(origem.iso)}.` : `${origem.item.nome} vai ao ar em ${dm(alvo.iso)}.`);

// INTERCALAR FORMATOS (feedIntercalarPropor, vybe-feed.js:809): as mesmas datas, outra ordem — sempre a próxima peça de
// formato diferente da anterior, quando houver. Só peças de conteúdo; a prévia aparece na grade antes de aplicar.
export type Troca = { id: string; de: string; para: string; nome: string; fmt: string };
export function proporIntercalar(futuras: Quadro[]): Troca[] {
  const pecas = futuras.filter((x) => !x.request).slice().sort((a, b) => a.iso.localeCompare(b.iso) || a.item.id.localeCompare(b.item.id));
  const datas = pecas.map((x) => x.iso), resto = pecas.slice(), ordem: Quadro[] = [];
  while (resto.length) {
    const ultimo = ordem[ordem.length - 1]?.fmt.chave;
    let i = resto.findIndex((x) => x.fmt.chave !== ultimo); if (i < 0) i = 0;
    ordem.push(resto.splice(i, 1)[0]);
  }
  return ordem.map((x, i) => ({ id: x.item.id, de: x.iso, para: datas[i], nome: x.item.nome || 'Peça', fmt: x.fmt.nome })).filter((m) => m.de !== m.para);
}
export const JA_INTERCALADOS = 'Os formatos já estão intercalados.';
export const tituloDoIntercalar = (q: number) => `Intercalar formatos · ${q} ${q === 1 ? 'peça muda' : 'peças mudam'} de dia`;
export const linhaDaTroca = (t: Troca) => `${t.nome}: ${dm(t.de)} → ${dm(t.para)}`;
export const fimDoIntercalar = (feitas: number, erro = '') => (erro ? `${feitas} ${feitas === 1 ? 'peça mudou' : 'peças mudaram'} de dia; a seguinte não gravou: ${erro}` : `Formatos intercalados: ${feitas} ${feitas === 1 ? 'peça mudou' : 'peças mudaram'} de dia.`);

// A REGRA DO FEED do cliente (feedRegraCorpoHtml e feedRegraSalvar, :1135): posts por semana, os dias em que pode sair
// post e "sem buraco". Só quem administra o cadastro grava; "Voltar ao padrão" apaga a regra do cliente.
export const DIAS_DA_REGRA = SEMANA_CURTA;
export type RegraEmEdicao = { porSemana: number; dias: number[]; semBuraco: boolean };
export function avisoDaRegra(e: RegraEmEdicao): string {
  const r = regraLimpa(e);
  if (r.semBuraco) return 'A grade mostra só o que existe: nenhum X e nenhum "posts faltando".';
  if (!r.dias.length) return 'Sem nenhum dia marcado, a grade não mostra X.';
  if (!r.porSemana) return 'Zero por semana: nenhum X.';
  return r.dias.length === 7 ? `Até ${pl(r.porSemana, 'post', 'posts')} na semana, em qualquer dia (seg, qua e sex primeiro). Dia desmarcado nunca vira X.`
    : `Os X só caem em ${r.dias.map((d) => SEMANA_CURTA[d]).join(' ')}, até ${pl(r.porSemana, 'post', 'posts')} na semana. Dia desmarcado nunca vira X.`;
}
export const mudarRegra = {
  posts: (e: RegraEmEdicao, d: number): RegraEmEdicao => ({ ...e, porSemana: Math.max(0, Math.min(7, e.porSemana + d)) }),
  dia: (e: RegraEmEdicao, d: number): RegraEmEdicao => ({ ...e, dias: e.dias.includes(d) ? e.dias.filter((x) => x !== d) : [...e.dias, d].sort((a, b) => a - b) }),
  semBuraco: (e: RegraEmEdicao): RegraEmEdicao => ({ ...e, semBuraco: !e.semBuraco }),
};
export const corpoDaRegra = (id: string | number, e: RegraEmEdicao | null) => ({ acao: 'feed_regra', id, regra: e ? { porSemana: e.porSemana, dias: [...e.dias].sort((a, b) => a - b), semBuraco: e.semBuraco } : null });
export const subDaRegra = (cliente: string, gravada: boolean) => `${cliente} · ${gravada ? 'regra deste cliente' : 'a de sempre, sem regra gravada'}`;
export const avisoDaRegraSalva = (cliente: string, regra: unknown, padrao: boolean) => (padrao ? `${cliente} voltou à regra de sempre.` : `Regra do feed de ${cliente}: ${textoDaRegra(regraLimpa(regra))}.`);
export const porQueNaoEdita = (podeEditar: boolean, id: unknown) => (!podeEditar ? 'Só quem administra o cadastro do cliente muda a regra.' : id == null ? 'Este cliente ainda não tem cadastro próprio; cadastre em Clientes para gravar a regra.' : '');

// AS ARTES dos quadros (GET /api/painel?area=arquivos&capa=1&itens=…, até 300 por pedido): a miniatura da peça; sem
// resposta ainda, não se sabe; com resposta vazia, a peça está sem arte.
export type Arte = { thumb?: string; extensao?: string; total?: number } | null;
export const ARTES_POR_PEDIDO = 300;
export const idsDasArtes = (quadros: Quadro[]) => [...new Set(quadros.filter((x) => !x.request).map((x) => x.item.id))].slice(0, ARTES_POR_PEDIDO);
export const miniatura = (a: Arte | undefined) => (a?.thumb ? String(a.thumb).replace(/sz=\d+/, 'sz=480') : '');
export const ehVideo = (a: Arte | undefined) => /^(mp4|mov|m4v|webm|avi)$/i.test(String(a?.extensao || ''));
export const semArte = (quadros: Quadro[], artes: Record<string, Arte> | undefined) => (artes ? quadros.filter((x) => !x.request && x.item.id in artes && !artes[x.item.id]?.thumb).length : 0);

// "PREENCHER EM LOTE" (feedLoteEncaixar e feedCadastrarMarcadas, vybe-feed.js:748-806): o formato e quantas peças; o
// Feed marca as próximas datas livres (os X primeiro, depois os dias da regra sem post, semana a semana) e abre o
// cadastro com uma peça por data.
export const LOTE_MAX = 20;
export const FORMATOS_DO_LOTE = [['reels', 'Reels', 'Reels', 'Reels'], ['carrossel', 'Carrossel', 'Carrosséis', 'Carrossel'], ['card', 'Card', 'Cards', 'Card'], ['foto', 'Fotografia', 'Fotografias', 'Fotografia'], ['post', 'Post', 'Posts', 'Feed']] as const;
export type FormatoDoLote = (typeof FORMATOS_DO_LOTE)[number][0];
export function encaixarLote(cli: Pick<ClienteDoFeed, 'nome' | 'regra'>, pecas: Peca[], jan: Janela, qtd: number): { datas: string[]; aviso: string } {
  const g = montar(cli, pecas, jan), ocupados = new Set(doCliente(pecas, cli.nome).map((x) => x.iso));
  const datas = g.buracos.map((b) => b.iso).sort().slice(0, qtd);
  for (let sem = 0; sem < jan.semanas && datas.length < qtd; sem += 1) {
    const ini = somarDias(jan.seg0, sem * 7);
    for (const d of ordemDaRegra(g.regra)) {
      if (datas.length >= qtd) break;
      const iso = somarDias(ini, d);
      if (iso < jan.hoje || iso < jan.ini || iso > jan.fim || ocupados.has(iso) || datas.includes(iso)) continue;
      datas.push(iso);
    }
  }
  return { datas: datas.sort(), aviso: !datas.length ? `Não há data livre ${jan.rotulo}. Troque para o mês seguinte e tente de novo.` : datas.length < qtd ? `Só ${pl(datas.length, 'data livre', 'datas livres')} ${jan.rotulo}.` : '' };
}
export const itensDoLote = (datas: string[]) => [...datas].sort().map((iso) => { const tema = sazonalDoDia(iso); return { veic: iso, titulo: tema || '', brief: tema ? `Data comemorativa: ${tema}.` : '' }; });
export const botaoDoLote = (n: number, fmt: FormatoDoLote) => { const f = FORMATOS_DO_LOTE.find(([k]) => k === fmt) || FORMATOS_DO_LOTE[0]; return `Cadastrar ${n} ${n === 1 ? f[1] : f[2]}`; };
export const formatoDoCadastro = (fmt: FormatoDoLote) => (FORMATOS_DO_LOTE.find(([k]) => k === fmt) || FORMATOS_DO_LOTE[0])[3];
export const tituloDasMarcadas = (datas: string[]) => `${pl(datas.length, 'data marcada', 'datas marcadas')}`;
export const NOTA_DO_LOTE = 'Abre o cadastro com uma peça por data, já com o dia e o prazo de ouro. Dá para mudar título e briefing de cada uma lá.';
