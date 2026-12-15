// A FICHA DO CLIENTE (inventários v3/inventario/clientes-gestao.md §7 e clientes-ficha.md): as contas do Resumo (próximas
// entregas, o que pede ação, o cartão do Mateus, as vencidas, a saúde, a última reunião) e do Cadastro (a leitura por
// seção, as cinco etapas, o que falta em cada uma e o corpo do pedido).
import { emAberto, vencida, nomeNoCadastro, chave, linkValido, iniciais, pl, type Campo, type Ficha, type Linha } from './clientes.ts';
import type { Peca } from './fila.ts';

const dataDe = (p: Peca) => String(p.veiculacao_iso || p.prazo_iso || '').slice(0, 10);
const ddmm = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
export const ddmmaaaa = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const porExtenso = (iso: string) => (iso ? `${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]}` : '');
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 864e5);
// "Card - Dia do cliente" se parte em tipo e título; sem o traço, o tipo é o formato.
export const partir = (p: Peca): [string, string] => { const i = p.nome.indexOf(' - '); return i > 0 ? [p.nome.slice(0, i), p.nome.slice(i + 3)] : [p.formato || 'Peça', p.nome]; };
export const tomDoStatus = (status: string) => (/alter|ajust/i.test(status) ? 'ajuste' : /aprova/i.test(status) ? 'info' : /pront|agendad|finaliz|feito/i.test(status) ? 'pronto' : '');

// As peças e os pedidos de um cliente, pelo nome que o cadastro usa.
export const doCliente = (nome: string, fichas: Ficha[], pecas: Peca[]) => pecas.filter((p) => (p.clientes?.length ? p.clientes : [p.cliente]).some((n) => n && chave(nomeNoCadastro(n, fichas)) === chave(nome)));
export const conteudos = (itens: Peca[]) => itens.filter((p) => p.origem !== 'solicitacao');

export type Entrega = { id: string; tipo: string; titulo: string; quando: string; status: string; tom: string };
export function proximas(itens: Peca[], hoje: string): { lista: Entrega[]; vazio: string } {
  const abertas = conteudos(itens).filter(emAberto), frente = abertas.filter((p) => !dataDe(p) || dataDe(p) >= hoje).sort((a, b) => (dataDe(a) || '9999').localeCompare(dataDe(b) || '9999'));
  return { lista: frente.slice(0, 8).map((p) => { const [tipo, titulo] = partir(p), d = dataDe(p); return { id: p.id, tipo, titulo, quando: !d ? 'sem data' : d === hoje ? 'hoje' : ddmm(d), status: p.status, tom: tomDoStatus(p.status) }; }),
    vazio: abertas.length ? 'Nenhuma entrega com data pela frente.' : 'Nenhum conteúdo em aberto.' };
}
export type Vencida = { id: string; tipo: string; titulo: string; era: string; quem: string; espera: boolean };
export const vencidasDaConta = (itens: Peca[], hoje: string): Vencida[] => conteudos(itens).filter((p) => vencida(p, hoje)).sort((a, b) => dataDe(a).localeCompare(dataDe(b)))
  .map((p) => { const [tipo, titulo] = partir(p); return { id: p.id, tipo, titulo, era: ddmm(dataDe(p)), quem: p.responsaveis?.[0] ? iniciais(p.responsaveis[0]) : '', espera: /info/i.test(p.status) }; });

// Os links que a conta precisa ter: Drive, documento de acessos e o link do projeto (Manus quando é de lá).
export const ehManus = (l: Linha) => Boolean((l.acesso as { manus?: unknown } | null)?.manus) || /(^|\.)manus\.im$/.test((() => { try { return new URL(String(l.acesso?.link || '')).hostname; } catch { return ''; } })());
export const linksQueFaltam = (l: Linha) => [linkValido(l.acesso?.drive) ? '' : 'Drive', l.acesso?.documento ? '' : 'documento de acessos', linkValido(l.acesso?.link) ? '' : ehManus(l) ? 'Manus' : 'link do projeto'].filter(Boolean);

export type Plano = { id: string | number; mes?: string; titulo?: string; versao?: number; estado?: string };
const mesDoPlano = (mes?: string) => (mes && /^\d{4}-\d{2}/.test(mes) ? `${MESES[Number(mes.slice(5, 7)) - 1]}` : 'mês');
const ESTADO_DO_PLANO: Record<string, string> = { rascunho: 'rascunho', revisar: 'para revisar', ajustes: 'ajustes pedidos', aprovado: 'aprovado', enviado: 'com o cliente', publicado: 'publicado' };
export const linhaDoPlano = (p: Plano): [string, string] => [`${mesDoPlano(p.mes).replace(/^./, (c) => c.toUpperCase())}, versão ${p.versao ?? 1}`, ESTADO_DO_PLANO[String(p.estado)] || String(p.estado || '')];

export type Pedido = { rotulo: string; forte: string; texto: string; acao: 'criar' | 'plano' | 'reuniao' | 'cadastro' | 'links'; botao: string; id?: string };
export function pedeAcao(l: Linha, planos: Plano[], hoje: string, admin: boolean): Pedido[] {
  if (!l.ficha) return [{ rotulo: 'Sem ficha', forte: 'Cadastro', texto: 'ainda não criado', acao: 'criar', botao: admin ? 'Criar a ficha' : '' }];
  const c = l.cadastro, faltam = linksQueFaltam(l), dias = l.ultima ? diasEntre(l.ultima, hoje) : null;
  return [
    ...planos.filter((p) => p.estado === 'ajustes' || p.estado === 'revisar').map((p): Pedido => ({ rotulo: p.estado === 'ajustes' ? 'Ajustes pedidos' : 'Para revisar', forte: `Planejamento de ${mesDoPlano(p.mes)}`, texto: `${p.titulo || 'Planejamento'}, versão ${p.versao ?? 1}`, acao: 'plano', botao: 'Abrir', id: String(p.id) })),
    ...(!l.proxima ? [{ rotulo: 'Sem data', forte: 'Próxima reunião', texto: dias === null ? 'ainda sem reunião registrada' : dias <= 0 ? 'a última foi hoje' : `a última foi há ${pl(dias, 'dia', 'dias')}`, acao: 'reuniao', botao: admin ? 'Marcar reunião' : '' } as Pedido] : []),
    ...(c && c.feitos < c.total ? [{ rotulo: `${c.feitos} de ${c.total}`, forte: 'Cadastro', texto: `faltam ${c.faltam.slice(0, 3).join(', ')}${c.faltam.length > 3 ? ` e mais ${c.faltam.length - 3}` : ''}`, acao: 'cadastro', botao: admin ? 'Completar' : 'Ver' } as Pedido] : []),
    ...(faltam.length ? [{ rotulo: faltam.length === 1 ? 'Falta 1' : `Faltam ${faltam.length}`, forte: faltam.join(', ').replace(/^./, (x) => x.toUpperCase()), texto: 'em Dados e acessos', acao: 'links', botao: admin ? (faltam.length === 1 ? 'Colar o link' : 'Colar os links') : '' } as Pedido] : []),
  ];
}
export type Mateus = { caso: 'sem' | 'vencidas' | 'reuniao' | 'ordem'; rotulo: string; numero: string; titulo: string; apoio: string };
export function mateus(l: Linha, venc: Vencida[], hoje: string): Mateus {
  if (!l.ficha) return { caso: 'sem', rotulo: 'sem ficha', numero: '', titulo: 'Este nome ainda não tem ficha', apoio: 'Aparece na operação, mas não está no cadastro.' };
  const dias = l.ultima ? diasEntre(l.ultima, hoje) : null, esperam = venc.filter((v) => v.espera).length;
  if (venc.length) return { caso: 'vencidas', rotulo: 'o mais grave da conta', numero: String(venc.length), titulo: venc.length === 1 ? 'peça passou da veiculação' : 'peças passaram da veiculação',
    apoio: `A mais antiga era para ${venc[0].era}.${esperam ? (esperam === 1 ? ' Uma espera informação do cliente.' : ` ${esperam} esperam informação do cliente.`) : ''}` };
  if (dias === null || dias >= 30) return { caso: 'reuniao', rotulo: 'o mais grave da conta', numero: dias === null ? '' : String(dias), titulo: dias === null ? 'Sem reunião registrada' : 'dias sem reunião', apoio: 'Nenhuma peça vencida. Eu começaria marcando a reunião.' };
  return { caso: 'ordem', rotulo: 'a conta', numero: '', titulo: 'A conta está em ordem.', apoio: `Nenhuma peça vencida e a última reunião foi ${dias <= 0 ? 'hoje' : `há ${pl(dias, 'dia', 'dias')}`}.` };
}
export function saude(l: Linha): { lado: string; nota: string; motivos: string[] } {
  if (!l.nota) return { lado: 'sem nota', nota: '–', motivos: ['cliente inativo ou sem peças para medir'] };
  const perdas = l.nota.perdas || [], motivos = perdas.length ? perdas.slice(0, 3).map((m) => `−${Math.abs(m.pontos)} ${/^grupo:/.test(m.texto) ? 'clima do grupo' : m.texto}`) : l.nota.motivos.slice(0, 3);
  return { lado: l.nota.risco === 'alto' ? 'risco alto' : l.nota.risco === 'medio' ? 'risco médio' : 'em dia', nota: String(l.nota.score), motivos: motivos.length ? motivos : ['nada puxando para baixo'] };
}
// ── abas Conteúdo e Demandas: a lista da operação dentro da ficha ──
export type Recorte = 'todas' | 'vencidas' | 'alteracao' | 'aprovacao' | `status:${string}`;
const noRecorte = (p: Peca, r: Recorte, hoje: string) => r === 'todas' ? true : r === 'vencidas' ? vencida(p, hoje) : r === 'alteracao' ? /altera/i.test(p.status) : r === 'aprovacao' ? /aprova/i.test(p.status) : p.status === r.slice(7);
const porData = (a: Peca, b: Peca) => (dataDe(a) || '9999').localeCompare(dataDe(b) || '9999');
export function abaConteudo(itens: Peca[], hoje: string, recorte: Recorte, juntos: boolean) {
  const abertos = conteudos(itens).filter(emAberto).sort(porData), venc = abertos.filter((p) => vencida(p, hoje));
  const lista = abertos.filter((p) => noRecorte(p, recorte, hoje)), status = new Map<string, { status: string; n: number; cor: string }>();
  for (const p of abertos) { const k = p.status || 'Sem status', x = status.get(k) || { status: k, n: 0, cor: p.status_color || '' }; x.n += 1; status.set(k, x); }
  const barras = [...status.values()].sort((a, b) => b.n - a.n || a.status.localeCompare(b.status, 'pt-BR')), maior = barras[0]?.n || 1;
  return { lista: juntos ? [...lista].sort((a, b) => a.status.localeCompare(b.status, 'pt-BR') || porData(a, b)) : lista, vencidas: venc.map((p) => p.id),
    titulo: `${pl(abertos.length, 'conteúdo em aberto', 'conteúdos em aberto')} · ${juntos ? 'juntos por status' : 'a veiculação mais antiga primeiro'}`,
    fichas: [['todas', 'Todas', abertos.length], ['vencidas', 'Vencidas', venc.length], ['alteracao', 'Em alteração', abertos.filter((p) => noRecorte(p, 'alteracao', hoje)).length], ['aprovacao', 'Para aprovação', abertos.filter((p) => noRecorte(p, 'aprovacao', hoje)).length]] as [Recorte, string, number][],
    barras: barras.slice(0, 7).map((b) => ({ ...b, pct: Math.round((b.n / maior) * 100) })), abertos: abertos.length,
    vazio: (abertos.length ? ['Nenhum conteúdo neste recorte', ''] : ['Nenhum conteúdo em aberto', 'O que entrar na produção deste cliente aparece aqui, com o status, o prazo e a veiculação.']) as [string, string] };
}
export function abaDemandas(itens: Peca[], nome: string, concluidos: boolean) {
  const pedidos = itens.filter((p) => p.origem === 'solicitacao'), abertos = pedidos.filter(emAberto).sort(porData), feitos = pedidos.filter((p) => !emAberto(p)).sort((a, b) => dataDe(b).localeCompare(dataDe(a)));
  return { lista: concluidos ? feitos : abertos, abertos: abertos.length, concluidos: feitos.length, titulo: `${concluidos ? 'Pedidos concluídos' : 'Pedidos em aberto'} · fora do conteúdo mensal`,
    vazio: (concluidos ? ['Nenhum pedido concluído ainda', 'Os pedidos entregues deste cliente ficam aqui.'] : ['Nenhuma solicitação em aberto', `Banner, site, evento, vídeo: o que ${nome} pedir fora do mensal aparece aqui, com o dono e o prazo.`]) as [string, string] };
}
// O número ao lado do nome de cada aba (só os em aberto).
export const contadores = (itens: Peca[]) => ({ conteudo: conteudos(itens).filter(emAberto).length, demandas: itens.filter((p) => p.origem === 'solicitacao' && emAberto(p)).length });
export type Reuniao = { id: string; data: string; titulo?: string; participantes?: string; ata?: string; transcricao?: string; gravacao?: unknown };
export function ultimaReuniao(reunioes: Reuniao[] | undefined) {
  const r = reunioes?.[0]; if (!r) return null;
  return { lado: `${porExtenso(r.data)}${r.gravacao ? ' · gravada' : ''}`, quem: String(r.participantes || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 2).join(', '), titulo: r.titulo || 'Reunião', tem: r.ata ? 'ata' : r.transcricao ? 'transcrição' : 'sem ata' };
}
export const metadados = (l: Linha) => ({ segmento: l.segmento || 'sem segmento', plano: l.plano || 'sem plano', head: l.heads.length ? `head ${l.heads.map((h) => h.trim().split(/\s+/)[0]).join(', ')}` : 'sem head' });

// ── cadastro ──
export type Secao = { id: string; titulo: string };
export type CampoCheio = Campo & { max?: number; largo?: boolean; dica?: string; opcoes?: string[]; dinheiro?: boolean };
export const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
export const valorDe = (f: Ficha | null, c: Campo) => { if (!f) return ''; const b = c.coluna ? f[c.coluna] : f.cadastro?.[c.chave]; return b == null ? '' : c.tipo === 'data' ? String(b).slice(0, 10) : String(b); };
const reais = (v: string) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : v; };
// Como cada valor aparece na leitura: data por extenso curto, dinheiro em reais, endereço como link.
export function leitura(f: Ficha, c: CampoCheio): { texto: string; link?: string; falta: boolean } {
  const v = valorDe(f, c).trim();
  if (!v) return { texto: '—', falta: Boolean(c.obrigatorio) };
  if (c.tipo === 'data') return { texto: ddmmaaaa(v), falta: false };
  if (c.tipo === 'dinheiro') return { texto: reais(v), falta: false };
  if (c.tipo === 'url') return { texto: 'Abrir ↗', link: /^https?:\/\//i.test(v) ? v : `https://${v}`, falta: false };
  return { texto: v, falta: false };
}
export const camposDa = (campos: CampoCheio[], secao: string) => campos.filter((c) => c.secao === secao);
export type Valores = Record<string, string>;
export const valoresDe = (f: Ficha | null, campos: CampoCheio[]): Valores => Object.fromEntries(campos.map((c) => [c.chave, valorDe(f, c)]));
export const faltamNa = (campos: CampoCheio[], secao: string, v: Valores) => camposDa(campos, secao).filter((c) => c.obrigatorio && !String(v[c.chave] || '').trim()).length;
export const estadoDaEtapa = (n: number) => (n === 0 ? 'completo' : n === 1 ? 'falta 1' : `faltam ${n}`);
export const faltamNoTodo = (campos: CampoCheio[], v: Valores) => campos.filter((c) => c.obrigatorio && !String(v[c.chave] || '').trim()).length;
export const subtituloDoCadastro = (novo: boolean, n: number) => (novo ? 'um cadastro só: vale no Vybe OS, no cérebro, nos bots e no Hub' : n === 0 ? 'cadastro do cliente · ficha completa' : n === 1 ? 'cadastro do cliente · falta 1 coisa para fechar a ficha' : `cadastro do cliente · faltam ${n} coisas para fechar a ficha`);
export const fraseDoCadastro = (feitos: number, total: number) => (feitos >= total ? 'Cadastro completo.' : `${feitos} de ${total} itens essenciais preenchidos. Os que faltam estão marcados.`);
// O que a tela recusa antes de mandar (o servidor confere de novo, com as mesmas frases).
export function recusa(novo: boolean, nome: string, pasta: string, campos: CampoCheio[], v: Valores): { erro: string; secao: string } | null {
  if (novo && !nome.trim()) return { erro: 'Escreva o nome do cliente.', secao: 'empresa' };
  if (pasta.trim() && !linkValido(pasta)) return { erro: 'A pasta do Drive precisa ser um endereço (https://…).', secao: 'canais' };
  for (const c of campos) { const x = String(v[c.chave] || '').trim(); if (!x) continue; const num = x.replace(/\D/g, '');
    if (c.tipo === 'documento' && num.length !== 14 && num.length !== 11) return { erro: 'CNPJ precisa de 14 números (ou CPF, 11).', secao: c.secao || '' };
    if (c.tipo === 'telefone' && (num.length < 10 || num.length > 13)) return { erro: `${c.rotulo}: use DDD e número, como (74) 99999-9999.`, secao: c.secao || '' };
    if (c.tipo === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) return { erro: `${c.rotulo}: e-mail inválido.`, secao: c.secao || '' };
    if (c.tipo === 'dia' && !(Number(x) >= 1 && Number(x) <= 31)) return { erro: `${c.rotulo}: um dia de 1 a 31.`, secao: c.secao || '' }; }
  if (v.contrato_inicio && v.contrato_fim && v.contrato_fim < v.contrato_inicio) return { erro: 'O fim previsto do contrato vem antes do início.', secao: 'contrato' };
  return null;
}
// Vão todos os campos da definição, vazios inclusive (vazio apaga); o que não está na definição o servidor não mexe.
export const corpoDoCadastro = (id: string, nome: string, campos: CampoCheio[], v: Valores) => { const c = Object.fromEntries(campos.map((x) => [x.chave, String(v[x.chave] ?? '').trim()])); return id ? { acao: 'cadastro', id, campos: c } : { acao: 'criar', nome: nome.trim(), campos: c }; };
export const avisoDoCadastro = (novo: boolean, nome: string, r: { reativado?: boolean; ja_existia?: boolean }) => (r.reativado ? `${nome} voltou para o painel.` : r.ja_existia ? `${nome} já existia; o cadastro foi atualizado.` : novo ? `${nome} cadastrado.` : 'Cadastro salvo.');
export const CORPO_FICHA = { heads: (id: string, pessoas: string[]) => ({ acao: 'heads', id, pessoas }), apagar: (id: string, confirmacao: string) => ({ acao: 'apagar', id, confirmacao }) };

// ── aba Ecossistema: onde o cliente existe (Vybe OS, cérebro, bots, Drive, Hub) ──
export type Sistema = { id: string; nome: string; estado: 'ok' | 'falta' | 'conferir'; detalhe: string; acao?: string; link?: string };
const SUB_DO_SISTEMA: Record<string, string> = { vybe_os: 'operação e painel', cerebro: 'o que ele sabe', bots: 'o grupo do cliente', drive: 'a pasta do cliente', hub: 'o portal do cliente' };
const BOTAO_DO_SISTEMA: Record<string, string> = { cadastro: 'Completar cadastro', reativar: 'Trazer de volta', cerebro: 'Ver no cérebro', grupo: 'Informar o grupo', drive: 'Ligar a pasta' };
export function ecossistema(sistemas: Sistema[] | undefined, l: Linha, admin: boolean) {
  const linhas = (sistemas || []).map((x) => ({ ...x, sub: SUB_DO_SISTEMA[x.id] || '', situacao: x.estado === 'ok' ? 'tudo certo' : x.estado === 'falta' ? 'falta ligar' : 'para conferir', tom: x.estado === 'ok' ? 'pronto' : x.estado === 'falta' ? 'alerta' : 'cinza',
    botao: x.link && linkValido(x.link) ? 'Abrir' : x.acao && BOTAO_DO_SISTEMA[x.acao] && (admin || x.acao === 'cerebro') ? BOTAO_DO_SISTEMA[x.acao] : '' }));
  // Só o que FALTA pede ação: "para conferir" (o Hub, sempre) não entra na conta (na tela atual entrava, e "Tudo ligado." nunca aparecia).
  const faltam = linhas.filter((x) => x.estado === 'falta'), nomes = faltam.map((x) => x.nome), lista = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}` : nomes[0] || '', links = linksQueFaltam(l).length;
  return { linhas, titulo: `Onde ${l.nome} existe · ${pl(linhas.length, 'sistema', 'sistemas')}, um cadastro só`,
    resumo: [`${linhas.filter((x) => x.estado === 'ok').length} de ${linhas.length} sistemas completos`, l.cadastro ? `${l.cadastro.feitos} de ${l.cadastro.total} campos do cadastro` : '', `${pl(links, 'link faltando', 'links faltando')}`].filter(Boolean), links,
    laranja: faltam.length ? { numero: String(faltam.length), titulo: faltam.length === 1 ? 'sistema ainda sem este cliente' : 'sistemas ainda sem este cliente', apoio: `${lista}. O cadastro é um só e vale em todos.`, primeiro: faltam.find((x) => x.botao) || null }
      : { numero: '', titulo: 'Tudo ligado.', apoio: `${linhas.some((x) => x.estado === 'conferir') ? `${linhas.filter((x) => x.estado === 'conferir').map((x) => x.nome).join(', ')} fica para conferir à mão. ` : ''}Os sistemas leem o mesmo cadastro deste cliente.`, primeiro: null } };
}

// ── aba Financeiro (só donos): contrato, custo do pacote e margem; nada se edita aqui ──
export type Contrato = { cliente_id: string | number; valor_mensal?: number | null; inicio?: string | null; renovacao?: string | null; status?: string | null; observacao?: string | null };
export type DaFinanca = { cliente_id: string | number; valor_mensal?: number | null; custo?: number | null; margem_percentual?: number | null; zona_critica?: boolean; status_pagamento?: string; pacote_nome?: string | null; observacao?: string | null };
const rs = (n: number) => `R$ ${Math.round(n).toLocaleString('pt-BR')}`;
export function financeiro(contrato: Contrato | null, fin: DaFinanca | null) {
  const valor = Number(contrato?.valor_mensal) > 0 ? Number(contrato!.valor_mensal) : Number(fin?.valor_mensal) > 0 ? Number(fin!.valor_mensal) : 0, pacote = String(fin?.pacote_nome || ''), custo = fin?.custo == null ? null : Number(fin.custo), margem = fin?.margem_percentual == null || !valor || custo == null ? null : Math.round(Number(fin.margem_percentual));
  const critica = Boolean(fin?.zona_critica) && margem != null, pg = String(fin?.status_pagamento || ''), ini = String(contrato?.inicio || '').slice(0, 10), ren = String(contrato?.renovacao || '').slice(0, 10);
  const cartoes = [
    { nome: 'Contrato', numero: valor ? rs(valor) : 'sem valor', frase: valor ? ['por mês', ini ? `desde ${ddmmaaaa(ini)}` : '', ren ? `renova em ${ddmmaaaa(ren)}` : ''].filter(Boolean).join(' · ') : 'O valor mensal ainda não foi informado.', botao: valor ? 'Editar em Contratos' : 'Informar o valor', rota: 'contratos', tom: '' },
    { nome: 'Custo', numero: custo != null && custo > 0 ? rs(custo) : pacote ? 'sem custo' : 'sem pacote', frase: custo != null && custo > 0 ? `estimado pelas horas do pacote ${pacote}` : pacote ? `O pacote ${pacote} ainda não tem custo por hora.` : 'Sem pacote, o custo em horas não é estimado.', botao: pacote ? 'Trocar o pacote' : 'Escolher o pacote', rota: 'fin_clientes', tom: '' },
    { nome: 'Margem', numero: margem == null ? 'sem dado' : `${margem}%`, frase: margem == null ? 'Sai do contrato menos o custo do pacote.' : critica ? 'na zona crítica: o custo come quase todo o contrato' : 'do contrato, depois do custo do pacote', botao: 'Como é calculada', rota: '', tom: critica ? 'perigo' : '' }];
  const linhas: [string, string, string][] = [['Pagamento', pg === 'em_dia' ? 'em dia' : pg === 'atrasado' ? 'em atraso' : pg === 'inadimplente' ? 'inadimplente' : 'sem registro', pg === 'em_dia' ? 'pronto' : pg === 'atrasado' || pg === 'inadimplente' ? 'perigo' : 'cinza'], ['Início', ini ? ddmmaaaa(ini) : 'sem data', ini ? '' : 'cinza'], ['Renovação', ren ? ddmmaaaa(ren) : 'sem data', ren ? '' : 'cinza'],
    ['Contrato', contrato ? String(contrato.status || 'ativo') : 'não registrado', contrato ? '' : 'cinza'], ...(contrato?.observacao || fin?.observacao ? [['Observação', String(contrato?.observacao || fin?.observacao), ''] as [string, string, string]] : [])];
  const laranja = !valor ? { rotulo: 'falta o contrato', numero: '', titulo: 'Sem o valor mensal, a margem desta conta não fecha', apoio: 'Só os donos veem esta aba. Leva um minuto para informar.', botao: 'Informar o contrato', rota: 'contratos' }
    : pg === 'atrasado' || pg === 'inadimplente' ? { rotulo: 'pagamento', numero: '', titulo: `O pagamento desta conta está ${pg === 'atrasado' ? 'em atraso' : 'inadimplente'}`, apoio: 'A cobrança e o histórico ficam em Inadimplência.', botao: 'Ver a inadimplência', rota: 'fin_clientes' }
    : !pacote ? { rotulo: 'falta o pacote', numero: '', titulo: 'Sem o pacote, o custo desta conta não é estimado', apoio: 'Com o pacote, a margem aparece aqui.', botao: 'Escolher o pacote', rota: 'fin_clientes' }
    : critica ? { rotulo: 'margem', numero: `${margem}%`, titulo: 'de margem: a conta está na zona crítica', apoio: 'O custo do pacote come quase todo o contrato.', botao: 'Abrir Finanças', rota: 'fin_clientes' } : null;
  return { cartoes, linhas, laranja, origem: contrato ? 'como está em Contratos e em Finanças' : 'informado à mão, sem contrato', semMargem: !valor || custo == null || custo <= 0,
    calmo: valor && margem != null ? `Contrato de ${rs(valor)} por mês, com ${margem}% de margem.` : valor ? `Contrato de ${rs(valor)} por mês.` : '' };
}
export const COMO_A_MARGEM = 'Margem = valor mensal do contrato menos o custo estimado pelas horas do pacote. Com o extrato do banco, entra a margem real.';
