// GESTÃO DE CLIENTES (rota `clientes`; inventário v3/inventario/clientes-gestao.md): as contas da lista e dos cartões.
// Quem é cada linha (cadastro + quem só aparece na operação), a situação, o que está em aberto, o cadastro N de 12,
// os filtros, os recortes, a ordem, as frases e os corpos dos pedidos. A nota de saúde vem de regras/saude.ts.
import type { Peca } from './fila.ts';
import { LIMITE_PRECISA, type Nota, type Resumo } from './saude.ts';

export type Campo = { chave: string; rotulo: string; secao?: string; tipo?: string; coluna?: string; obrigatorio?: boolean };
export type Ficha = { id: number | string; nome: string; ativo?: boolean; plano?: string | null; segmento?: string | null; responsavel?: string | null; status?: string | null; dashboard?: string | null;
  proxima_reuniao?: string | null; ultima_reuniao?: string | null; nao_e_cliente?: boolean; nps?: number | string | null; cadastro?: Record<string, unknown> | null; tem_logo?: boolean; heads?: string | null; heads_ids?: (string | number)[] | null } & Record<string, unknown>;
export type Acesso = { id: string | number; nome?: string; cliente_id?: string | number | null; cliente?: string | null; drive?: string | null; link?: string | null; documento?: boolean };
export type Dados = { clientes?: Ficha[]; acessos?: Acesso[]; pessoas?: { id: string | number; nome: string }[]; cadastro_def?: { campos?: Campo[] } | null };
export type Situacao = 'ativos' | 'inativos' | 'sem';

export const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
export const chave = (v: unknown) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/dados\s*&\s*acessos\s*[-–—:]?\s*/g, '').replace(/[^a-z0-9]/g, '');
const semAcento = (v: unknown) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// Os apelidos que a operação usa para o mesmo cliente (CLIENT_NAME_ALIASES, vybe-clientes.js:5).
const APELIDOS: Record<string, string> = { acquavile: 'Acquaville', acquaville: 'Acquaville', vilareal: 'Villa Real', villareal: 'Villa Real', aceassociacaocomercial: 'ACE - Associação Comercial de Irecê (ACE)',
  aceassociacaocomercialdeireceace: 'ACE - Associação Comercial de Irecê (ACE)', associacaocomercial: 'ACE - Associação Comercial de Irecê (ACE)', prefeituracanarana: 'Prefeitura Canarana/BA', depjoaobacelar: 'João Bacelar',
  joaobacelar: 'João Bacelar', meninadosoculos: 'Óticas Menina dos Óculos', oticasmeninadosoculos: 'Óticas Menina dos Óculos', mangabaai: 'Mangaba AI', debull: 'De Bull', diacenter: 'DiaCenter', dialab: 'DiaLab',
  conectasim: 'ConectaSim', copirece: 'Copirecê', irecemodas: 'Irecê Modas', camarotesertao: 'Camarote Sertão', serragrande: 'Serra Grande Bebidas', gruposerragrande: 'Serra Grande Bebidas', experimente: 'Experimente Papelaria' };
// A divisão antiga das carteiras, que vale enquanto o cadastro não disser outra coisa (vybe-config.js:120).
const CARTEIRAS_ANTIGAS: Record<string, string[]> = { vinicius: ['VOA', 'Brussolo Ristorante', 'Academia Lions', 'ConectaSim', 'Copirecê', 'DiaCenter', 'DiaLab', 'Serra Grande Bebidas'], ewerton: ['Gonzalez', 'Antonov', 'Hellen', 'Experimente Papelaria', 'Hebravet', 'Escola Viva'] };
export const NOME_DA_CARTEIRA: Record<string, string> = { vinicius: 'Vinícius', ewerton: 'Ewerton', '': 'Sem responsável' };

// O nome de um cliente da operação, como o cadastro escreve: apelido, igualdade sem acento e, entre nomes longos, um
// contendo o outro ("Brussolo" em "Restaurante Brussolo"; "ACE" não cai em "DiaCenter").
export function nomeNoCadastro(nome: string, fichas: Ficha[]): string {
  const original = String(nome || '').trim(), k = chave(APELIDOS[chave(original)] || original);
  const igual = fichas.find((f) => chave(f.nome) === k); if (igual) return igual.nome;
  const perto = k.length >= 6 ? fichas.find((f) => { const c = chave(f.nome); return c.length >= 6 && (c.includes(k) || k.includes(c)); }) : null;
  return perto ? perto.nome : APELIDOS[chave(original)] || original;
}
export function situacaoDe(f: Ficha | null): Situacao {
  if (!f) return 'sem';
  const st = String(f.status || '').trim();
  if (f.nao_e_cliente || /inativ/i.test(st) || (!st && f.ativo === false)) return 'inativos';
  return st ? 'ativos' : 'sem';
}
export function carteiraDe(nome: string, f: Ficha | null): string {
  const r = String(f?.responsavel || '').trim();
  if (r === 'Sem responsável geral') return ''; if (r === 'Vinícius') return 'vinicius'; if (r === 'Ewerton') return 'ewerton';
  return Object.keys(CARTEIRAS_ANTIGAS).find((id) => CARTEIRAS_ANTIGAS[id].some((n) => chave(n) === chave(nome))) || '';
}
const valorDoCampo = (f: Ficha, c: Campo) => { const b = c.coluna ? f[c.coluna] : f.cadastro?.[c.chave]; return b == null ? '' : c.tipo === 'data' ? String(b).slice(0, 10) : String(b); };
export type Completude = { feitos: number; total: number; faltam: string[]; tem: string[] };
export function completude(f: Ficha | null, campos: Campo[] | undefined): Completude | null {
  if (!f || !campos?.length) return null;
  const essenciais = campos.filter((c) => c.obrigatorio), faltam = essenciais.filter((c) => !valorDoCampo(f, c).trim()).map((c) => c.rotulo);
  return { feitos: essenciais.length - faltam.length, total: essenciais.length, faltam, tem: essenciais.filter((c) => valorDoCampo(f, c).trim()).map((c) => c.rotulo) };
}
// "Dasatualizado" (com A) existe no cadastro: só é verde o que começa por "atualizad" ou termina em "em dia"/"ok".
export const painelEmDia = (v: unknown) => { const t = semAcento(v); return /^atualizad/.test(t) || /(em dia|ok)$/.test(t); };
const ISO = /^\d{4}-\d{2}-\d{2}/;
const dia = (v: unknown) => (ISO.test(String(v || '')) ? String(v).slice(0, 10) : '');
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 864e5);
export const temNps = (f: Ficha | null) => f?.nps != null && String(f.nps).trim() !== '' && Number.isFinite(Number(f.nps));
const FECHADO = /^(feito|finalizado|conclu[ií]das?)$/i;
export const emAberto = (p: Peca) => !FECHADO.test(String(p.status || '').trim());
export const vencida = (p: Peca, hoje: string) => emAberto(p) && Boolean(p.veiculacao_iso || p.prazo_iso) && String(p.veiculacao_iso || p.prazo_iso).slice(0, 10) < hoje;
export const primeiroNome = (n: string) => String(n || '').trim().split(/\s+/)[0] || '';
export const iniciais = (nome: string) => { const p = String(nome || '').trim().split(/\s+/).filter((x) => x && !/^(de|da|do|das|dos|e)$/i.test(x)); return (p.length >= 2 ? p[0][0] + p[1][0] : String(nome || '?').trim().slice(0, 2)).toUpperCase(); };

export type Linha = { nome: string; ficha: Ficha | null; id: string; situacao: Situacao; carteira: string; heads: string[]; segmento: string; plano: string; pecas: number; vencidas: number; idsVencidas: string[]; pedidos: number;
  nota: Nota | null; precisa: boolean; cadastro: Completude | null; proxima: string; ultima: string; acesso: Acesso | null };
export type Quadro = { linhas: Linha[]; hoje: string; resumo: Resumo | null; campos: Campo[] };

// Uma linha por nome: os do cadastro, os que só aparecem na operação e os das fichas de acesso, sem repetir.
export function montar(d: Dados, pecas: Peca[], notas: Nota[], resumo: Resumo | null, hoje: string): Quadro {
  const fichas = d.clientes || [], campos = d.cadastro_def?.campos || [], nomes = new Map<string, string>();
  const somar = (n: string) => { const nome = nomeNoCadastro(n, fichas); if (/[a-z0-9]/.test(chave(nome)) && !nomes.has(chave(nome))) nomes.set(chave(nome), nome); return chave(nome); };
  for (const f of fichas) somar(f.nome);
  const doCliente = new Map<string, Peca[]>();
  for (const p of pecas) for (const k of new Set((p.clientes?.length ? p.clientes : [p.cliente]).filter(Boolean).map(somar))) doCliente.set(k, [...(doCliente.get(k) || []), p]);
  const acessos = new Map<string, Acesso>();
  for (const a of d.acessos || []) { const n = a.cliente || String(a.nome || '').replace(/^dados\s*&\s*acessos\s*[-–—:]?\s*/i, '').trim(); if (n) acessos.set(somar(n), a); }
  const porId = new Map(notas.filter((n) => n.clienteId).map((n) => [String(n.clienteId), n])), porNome = new Map(notas.map((n) => [chave(n.cliente), n]));
  const linhas = [...nomes.entries()].map(([k, nome]): Linha => {
    const ficha = fichas.find((f) => chave(f.nome) === k) || null, situacao = situacaoDe(ficha), itens = doCliente.get(k) || [], conteudo = itens.filter((p) => p.origem !== 'solicitacao' && emAberto(p)), venc = conteudo.filter((p) => vencida(p, hoje));
    const nota = situacao === 'sem' ? null : (ficha && porId.get(String(ficha.id))) || porNome.get(k) || null;
    return { nome, ficha, id: ficha ? String(ficha.id) : '', situacao, carteira: carteiraDe(nome, ficha), heads: String(ficha?.heads || '').split(',').map((h) => h.trim()).filter(Boolean), segmento: String(ficha?.segmento || '').trim(), plano: String(ficha?.plano || '').trim(),
      pecas: conteudo.length, vencidas: venc.length, idsVencidas: venc.map((p) => p.id), pedidos: itens.filter((p) => p.origem === 'solicitacao' && emAberto(p)).length, nota,
      precisa: nota ? (typeof nota.precisa === 'boolean' ? nota.precisa : nota.risco === 'alto' || nota.score < LIMITE_PRECISA) : false, cadastro: completude(ficha, campos), proxima: dia(ficha?.proxima_reuniao), ultima: dia(ficha?.ultima_reuniao), acesso: acessos.get(k) || null };
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return { linhas, hoje, resumo, campos };
}

// ── filtros e recortes ──
export type Foco = '' | 'precisam' | 'sem-contato' | 'sem-registro' | 'sem-proxima' | 'cadastro-incompleto' | 'com-nps' | 'detratores' | 'painel-velho';
export type Filtro = { situacao: Situacao | ''; carteira: string | null; head: string; segmento: string; busca: string; foco: Foco };
export const FILTRO_INICIAL: Filtro = { situacao: 'ativos', carteira: null, head: '', segmento: '', busca: '', foco: '' };
export const SEM_HEAD = '(sem head)';
const noFoco = (l: Linha, foco: Foco, hoje: string) => {
  switch (foco) {
    case 'precisam': return l.precisa;
    case 'sem-contato': return Boolean(l.ultima) && diasEntre(l.ultima, hoje) >= 30;
    case 'sem-registro': return !l.ultima;
    case 'sem-proxima': return !l.proxima;
    case 'cadastro-incompleto': return !l.cadastro || l.cadastro.feitos < l.cadastro.total;
    case 'com-nps': return temNps(l.ficha);
    case 'detratores': return temNps(l.ficha) && Number(l.ficha!.nps) <= 6;
    case 'painel-velho': return Boolean(String(l.ficha?.dashboard || '').trim()) && !painelEmDia(l.ficha?.dashboard);
    default: return true;
  }
};
// Carteira, head e segmento: o "recorte" sobre o qual os números de situação e dos focos são contados.
export const noRecorte = (l: Linha, f: Filtro) => (f.carteira == null || l.carteira === f.carteira) && (!f.head || (f.head === SEM_HEAD ? !l.heads.length : l.heads.some((h) => semAcento(primeiroNome(h)) === f.head))) && (!f.segmento || semAcento(l.segmento) === f.segmento);
// A busca olha nome, segmento e heads, sem diferença de acento (a tela atual só achava o nome, e com o acento certo).
const naBusca = (l: Linha, busca: string) => { const t = semAcento(busca); return !t || semAcento([l.nome, l.segmento, ...l.heads].join(' ')).includes(t); };
export const visiveis = (Q: Quadro, f: Filtro) => Q.linhas.filter((l) => noRecorte(l, f) && (!f.situacao || l.situacao === f.situacao) && naBusca(l, f.busca) && noFoco(l, f.foco, Q.hoje));
export const contagem = (Q: Quadro, f: Filtro, s: Situacao) => Q.linhas.filter((l) => l.situacao === s && noRecorte(l, f)).length;
// Os números dos recortes contam só os ativos do recorte (C:760).
export const ativosDoRecorte = (Q: Quadro, f: Filtro) => Q.linhas.filter((l) => l.situacao === 'ativos' && noRecorte(l, f));
export const FOCOS: [Exclude<Foco, ''>, string][] = [['precisam', 'Precisam de você'], ['sem-contato', 'Sem contato'], ['sem-registro', 'Sem registro de reunião'], ['sem-proxima', 'Sem próxima reunião'], ['cadastro-incompleto', 'Cadastro incompleto'], ['com-nps', 'Com NPS'], ['detratores', 'Detratores'], ['painel-velho', 'Painel a atualizar']];
export const doFoco = (Q: Quadro, f: Filtro, foco: Foco) => ativosDoRecorte(Q, f).filter((l) => noFoco(l, foco, Q.hoje)).length;
// As opções de carteira, head e segmento contam os clientes da situação escolhida (a tela atual contava todas).
const daSituacao = (Q: Quadro, f: Filtro) => Q.linhas.filter((l) => !f.situacao || l.situacao === f.situacao);
export const opcoesDeCarteira = (Q: Quadro, f: Filtro) => ['vinicius', 'ewerton', ''].map((id) => ({ id, nome: NOME_DA_CARTEIRA[id], n: daSituacao(Q, f).filter((l) => l.carteira === id).length }));
export function opcoesDeHead(Q: Quadro, f: Filtro) {
  const m = new Map<string, { id: string; nome: string; n: number }>(); let sem = 0;
  for (const l of daSituacao(Q, f)) { if (!l.heads.length) { sem += 1; continue; } for (const k of new Set(l.heads.map((h) => primeiroNome(h)))) { const id = semAcento(k), x = m.get(id) || { id, nome: k, n: 0 }; x.n += 1; m.set(id, x); } }
  return [...[...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), ...(sem ? [{ id: SEM_HEAD, nome: 'Sem head', n: sem }] : [])];
}
export function opcoesDeSegmento(linhas: Linha[]) {
  const m = new Map<string, { id: string; nome: string; n: number }>();
  for (const l of linhas) if (l.segmento) { const id = semAcento(l.segmento), x = m.get(id) || { id, nome: l.segmento, n: 0 }; x.n += 1; m.set(id, x); }
  return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
export const filtrosLigados = (f: Filtro, Q: Quadro) => [f.segmento ? `Segmento: ${opcoesDeSegmento(Q.linhas).find((s) => s.id === f.segmento)?.nome || f.segmento}` : '', f.foco ? FOCOS.find(([k]) => k === f.foco)![1] : '', f.situacao === 'sem' ? 'Só na operação' : ''].filter(Boolean);

// ── ordem ──
export type Coluna = 'saude' | 'cliente' | 'head' | 'abertos' | 'reuniao' | 'cadastro';
export type Ordem = { coluna: Coluna; sentido: 1 | -1 };
export const ORDEM_INICIAL: Ordem = { coluna: 'saude', sentido: 1 };
export const NOME_DA_ORDEM: Record<Coluna, [string, string]> = { saude: ['pior nota primeiro', 'melhor nota primeiro'], cliente: ['por nome', 'por nome, de trás para a frente'], head: ['por head', 'por head, de trás para a frente'],
  abertos: ['mais vencidas primeiro', 'menos vencidas primeiro'], reuniao: ['reunião mais próxima primeiro', 'reunião mais distante primeiro'], cadastro: ['cadastro mais vazio primeiro', 'cadastro mais cheio primeiro'] };
// Quem não tem o dado fica sempre no fim, nos dois sentidos; o desempate é sempre o nome (a tela atual invertia os dois).
export function ordenar(linhas: Linha[], o: Ordem): Linha[] {
  const valor = (l: Linha): number | string | null => o.coluna === 'saude' ? l.nota?.score ?? null : o.coluna === 'cliente' ? semAcento(l.nome) : o.coluna === 'head' ? (l.heads.length ? semAcento(l.heads.join(', ')) : null)
    : o.coluna === 'abertos' ? -(l.vencidas * 1000 + l.pecas) : o.coluna === 'reuniao' ? l.proxima || null : l.cadastro ? l.cadastro.feitos / l.cadastro.total : null;
  return [...linhas].sort((a, b) => { const x = valor(a), y = valor(b); if (x === null || y === null) return x === y ? a.nome.localeCompare(b.nome, 'pt-BR') : x === null ? 1 : -1;
    const c = typeof x === 'number' ? x - (y as number) : String(x).localeCompare(String(y), 'pt-BR'); return c * o.sentido || a.nome.localeCompare(b.nome, 'pt-BR'); });
}
export const trocarOrdem = (o: Ordem, coluna: Coluna): Ordem => (o.coluna === coluna ? { coluna, sentido: o.sentido === 1 ? -1 : 1 } : { coluna, sentido: 1 });
// "Agora" na primeira de quem precisa de você e "Depois" na primeira dos demais com nota, só na ordem padrão.
export const rotuloDaMargem = (linhas: Linha[], k: number, o: Ordem) => { if (o.coluna !== 'saude' || o.sentido !== 1) return ''; const l = linhas[k]; if (!l.nota) return '';
  return l.precisa ? (linhas.findIndex((x) => x.precisa) === k ? 'Agora' : '') : linhas.findIndex((x) => x.nota && !x.precisa) === k ? 'Depois' : ''; };

// ── frases ──
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const reuniaoCurta = (iso: string) => (iso ? `${DIAS[new Date(`${iso}T12:00:00`).getDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}` : 'sem data');
export const mediaDe = (linhas: Linha[]) => { const n = linhas.filter((l) => l.nota); return n.length ? Math.round(n.reduce((t, l) => t + l.nota!.score, 0) / n.length) : null; };
export function frase(Q: Quadro): string {
  const ativos = Q.linhas.filter((l) => l.situacao === 'ativos'), porCarteira = ['vinicius', 'ewerton'].map((id) => [NOME_DA_CARTEIRA[id], ativos.filter((l) => l.carteira === id).length] as const).filter(([, n]) => n > 0);
  const media = Q.resumo?.media ?? mediaDe(ativos);
  return [pl(ativos.length, 'ativo', 'ativos'), porCarteira.map(([n, q]) => `${n} ${q}`).join(', '), media == null ? 'ainda sem nota de saúde' : `nota média ${media} de 100`].filter(Boolean).join(' · ');
}
export const cabeca = (n: number, f: Filtro, vista: 'lista' | 'fichas', o: Ordem) => `${n} ${f.situacao === 'ativos' ? (n === 1 ? 'cliente ativo' : 'clientes ativos') : f.situacao === 'inativos' ? (n === 1 ? 'cliente inativo' : 'clientes inativos') : f.situacao === 'sem' ? 'só na operação' : n === 1 ? 'cliente' : 'clientes'} · ${vista === 'fichas' ? 'pior nota primeiro' : NOME_DA_ORDEM[o.coluna][o.sentido === 1 ? 0 : 1]}`;
export const tomDaNota = (l: Linha) => (!l.nota ? '' : l.precisa ? 'perigo' : l.nota.risco === 'baixo' ? 'pronto' : 'ajuste');
export const NOME_DA_SITUACAO: Record<Situacao, string> = { ativos: 'Ativo', inativos: 'Inativo', sem: 'Sem cadastro' };
// O detalhe que abre na linha: três frases.
export function detalhe(l: Linha) {
  const c = l.cadastro, tem = c ? c.tem.slice(0, 4) : [], falta = c ? c.faltam.slice(0, 1) : [], resto = c ? c.total - tem.length - falta.length : 0;
  return { saude: l.nota ? [`Saúde ${l.nota.score}`, l.nota.motivos.slice(0, 2).join(' · ') || 'sem nada puxando para baixo'] : ['Saúde', 'sem nota: cliente inativo ou sem peças para medir'],
    aberto: [pl(l.pecas, 'peça', 'peças') + (l.vencidas ? `, ${l.vencidas} com a veiculação vencida` : ''), l.pedidos ? pl(l.pedidos, 'pedido', 'pedidos') : 'nenhum pedido', l.plano ? `plano ${l.plano}` : ''].filter(Boolean).join(' · '),
    cadastro: c ? { titulo: `Cadastro ${c.feitos} de ${c.total}`, tem, falta, resto } : { titulo: 'Cadastro', tem: [], falta: [], resto: 0, sem: l.ficha ? 'sem definição do cadastro' : 'sem ficha no cadastro' } };
}
// O pé "De olho". As vencidas contam cada peça uma vez (a tela atual contava duas vezes a peça de dois clientes).
export function deOlho(Q: Quadro, f: Filtro) {
  const A = ativosDoRecorte(Q, f), venc = new Set(A.flatMap((l) => l.idsVencidas)).size;
  return [{ n: venc, texto: venc === 1 ? 'peça vencida na carteira' : 'peças vencidas na carteira', tom: venc ? 'perigo' : '', ordem: 'abertos' as Coluna }, ...(['sem-proxima', 'cadastro-incompleto', 'com-nps'] as const).map((foco) => ({ n: doFoco(Q, f, foco), foco,
    texto: foco === 'sem-proxima' ? 'sem próxima reunião' : foco === 'cadastro-incompleto' ? 'com cadastro incompleto' : 'com NPS', tom: foco === 'sem-proxima' && doFoco(Q, f, foco) ? 'ajuste' : '' }))];
}
// O cartão laranja do Mateus: quem precisa de você; sem ninguém, o que falta registrar; sem nada, some.
export type Laranja = { rotulo: string; numero: number; titulo: string; apoio: string; abrir?: string; foco: Foco; ligar: string } | null;
export function laranja(Q: Quadro, f: Filtro): Laranja {
  const A = ativosDoRecorte(Q, f), precisam = ordenar(A.filter((l) => l.precisa), ORDEM_INICIAL), limite = Q.resumo?.limite || LIMITE_PRECISA;
  if (precisam.length) { const p = precisam[0], todosAbaixo = precisam.every((l) => (l.nota?.score ?? 100) < limite);
    return { rotulo: 'quem precisa de você', numero: precisam.length, titulo: todosAbaixo ? `${precisam.length === 1 ? 'cliente' : 'clientes'} com nota abaixo de ${limite}` : precisam.length === 1 ? 'cliente precisa de você' : 'clientes precisam de você',
      apoio: `A pior nota é de ${p.nome}: ${p.nota!.score}, com ${pl(p.vencidas, 'vencida', 'vencidas')}.`, abrir: p.nome, foco: 'precisam', ligar: precisam.length > 1 || f.foco === 'precisam' ? `Ver os ${precisam.length}` : '' }; }
  const sem = A.filter((l) => !l.ultima).length;
  if (!sem && f.foco !== 'sem-registro') return null;
  return { rotulo: 'o que falta registrar', numero: sem, titulo: `${sem === 1 ? 'cliente' : 'clientes'} sem reunião registrada`, apoio: f.foco === 'sem-registro' ? 'A lista mostra só quem não tem reunião registrada.' : 'Ninguém está abaixo da nota de alerta.', foco: 'sem-registro', ligar: 'Ver quem são' };
}
export function aCarteira(Q: Quadro): [string, string] {
  const r = Q.resumo, media = r?.media ?? mediaDe(Q.linhas.filter((l) => l.situacao === 'ativos'));
  if (!r) return [media == null ? 'Ainda sem nota' : `Nota média ${media}`, 'a conta da saúde ainda não carregou nesta tela'];
  if (!r.causa) return ['Ninguém perdeu ponto', 'nenhum sinal tirando nota da carteira'];
  const quem = r.clientesDaCausa >= r.total ? 'cada um' : pl(r.clientesDaCausa, 'cliente', 'clientes'), ate = r.tiraIgual ? '' : 'até ';
  return r.deAtraso ? [`Resolvidas as vencidas, vai a ${r.semEla}`, `hoje são elas que tiram ${ate}${r.tira} pontos de ${quem}`] : [`${r.causa.replace(/^./, (c) => c.toUpperCase())}: resolvido, vai a ${r.semEla}`, `hoje tira ${ate}${r.tira} pontos de ${quem}`];
}
export function porHead(Q: Quadro) {
  const m = new Map<string, { id: string; nome: string; linhas: Linha[] }>();
  for (const l of Q.linhas) if (l.situacao === 'ativos') for (const k of new Set(l.heads.map(primeiroNome))) { const id = semAcento(k), x = m.get(id) || { id, nome: k, linhas: [] }; x.linhas.push(l); m.set(id, x); }
  return [...m.values()].map((x) => ({ id: x.id, nome: x.nome, n: x.linhas.length, media: mediaDe(x.linhas) })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR'));
}
export const VAZIO = 'Nenhum cliente com esses filtros.';
export const linkValido = (v: unknown) => { try { const u = new URL(String(v || '').trim()); return /^https?:$/.test(u.protocol) && u.hostname.includes('.'); } catch { return false; } };

// ── pedidos (POST /api/painel?area=clientes) e avisos ──
export const CORPO = {
  criar: (nome: string) => ({ acao: 'criar', nome: nome.trim() }),
  desativar: (id: string) => ({ acao: 'desativar', id }),
  // Quem tem a marca antiga "não é cliente" volta por `reconhecer`, que também tira a marca.
  reativar: (l: Linha) => ({ acao: l.ficha?.nao_e_cliente ? 'reconhecer' : 'ativar', id: l.id }),
  ficha: (id: string, campos: Record<string, string>) => ({ acao: 'ficha', id, campos }),
  renomearSegmento: (de: string, para: string) => ({ acao: 'segmento-renomear', de, para: para.trim() }),
  apagarSegmento: (de: string) => ({ acao: 'segmento-apagar', de }),
};
export const AVISO = { atualizado: 'Cliente atualizado.', fora: 'Cliente fora do painel.', volta: 'Cliente de volta ao painel.', criado: 'Cliente criado. Ele já aparece nas telas.', reativado: 'Esse cliente já existia e voltou para o painel.',
  entrou: (nome: string) => `${nome} entrou no cadastro.`, segmento: (r: string) => `Segmento: ${r}.`, semSegmento: 'Segmento removido deste cliente.', renomeada: (n: number) => `Etiqueta renomeada em ${pl(n, 'cliente', 'clientes')}.`,
  apagada: (n: number) => `Etiqueta apagada: ${n === 1 ? '1 cliente ficou' : `${n} clientes ficaram`} sem segmento.`, endereco: 'Endereço salvo.', enderecoRuim: 'Endereço inválido: precisa começar com http:// ou https://',
  soAdmin: 'Só quem administra edita cliente.', semFicha: 'Este cliente ainda não tem cadastro próprio para editar.' };
// O lote: quem entra em cada ação e a pergunta de cada uma.
export type AcaoDoLote = 'cadastrar' | 'atualizado' | 'desatualizado' | 'desativar' | 'reativar';
export function lote(marcados: Linha[]) {
  const sem = marcados.filter((l) => l.situacao === 'sem'), ativos = marcados.filter((l) => l.situacao === 'ativos'), inativos = marcados.filter((l) => l.situacao === 'inativos'), comFicha = marcados.filter((l) => l.id);
  const n = (k: number, total: number) => (k === total ? '' : ` (${k})`);
  return [
    sem.length ? { acao: 'cadastrar' as AcaoDoLote, texto: `Cadastrar ${sem.length}`, alvo: sem, titulo: `Criar ficha em ${pl(sem.length, 'cliente', 'clientes')}?`, apoio: 'Só entram os que ainda não têm ficha; passam a contar como clientes ativos.', verbo: 'Criar fichas' } : null,
    comFicha.length ? { acao: 'atualizado' as AcaoDoLote, texto: 'Painel atualizado', alvo: comFicha, titulo: `Marcar painel como Atualizado em ${pl(comFicha.length, 'cliente', 'clientes')}?`, apoio: 'A alteração vale para todos os marcados que têm ficha.', verbo: 'Aplicar' } : null,
    comFicha.length ? { acao: 'desatualizado' as AcaoDoLote, texto: 'Painel desatualizado', alvo: comFicha, titulo: `Marcar painel como Desatualizado em ${pl(comFicha.length, 'cliente', 'clientes')}?`, apoio: 'A alteração vale para todos os marcados que têm ficha.', verbo: 'Aplicar' } : null,
    ativos.length ? { acao: 'desativar' as AcaoDoLote, texto: `Desativar${n(ativos.length, marcados.length)}`, alvo: ativos, titulo: `Desativar ${pl(ativos.length, 'cliente', 'clientes')}?`, apoio: 'Vão para Inativos: o histórico continua guardado; eles só deixam de aparecer nas telas, nas metas e na saúde da carteira. Dá para reativar em Inativos.', verbo: 'Desativar', perigo: true } : null,
    inativos.length ? { acao: 'reativar' as AcaoDoLote, texto: `Reativar${n(inativos.length, marcados.length)}`, alvo: inativos, titulo: `Reativar ${pl(inativos.length, 'cliente', 'clientes')}?`, apoio: 'Voltam para os ativos: listas, metas e saúde da carteira.', verbo: 'Reativar' } : null,
  ].filter((x): x is NonNullable<typeof x> => Boolean(x));
}
export const corpoDoLote = (acao: AcaoDoLote, l: Linha) => acao === 'cadastrar' ? CORPO.criar(l.nome) : acao === 'desativar' ? CORPO.desativar(l.id) : acao === 'reativar' ? CORPO.reativar(l) : CORPO.ficha(l.id, { dashboard: acao === 'atualizado' ? 'Atualizado' : 'Desatualizado' });
export const fimDoLote = (ok: number, falhas: string[]) => (falhas.length ? `${pl(ok, 'feito', 'feitos')} · não deu em: ${falhas.join(', ')}` : `${pl(ok, 'cliente atualizado', 'clientes atualizados')}`);
