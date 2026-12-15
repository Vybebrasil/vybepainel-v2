// CENTRO (rota `centro`; inventário v3/inventario/centro.md): a Vybelândia, o centro comercial onde cada cliente ativo
// é uma loja. A loja herda a pior situação entre as peças em aberto dela. Nesta parte: as lojas, as contagens, a loja
// mais apertada, quem está online e as salas, e a placa de uma loja. O mapa 3D (o motor de mundo/) entra depois.
import { type Peca, type Situacao, situacaoDaPeca, diaMes, somarDias } from './fila.ts';
import { chave, pl, primeiroNome, iniciais, NOME_DA_CARTEIRA, carteiraDe, type Ficha } from './clientes.ts';
import { VybeDono } from './dono.ts';

export type Cliente = { tem_logo?: boolean; personagem?: unknown; identidade?: { personagem?: { figura?: unknown } }; id: number | string; nome: string; ativo?: boolean; ativo_de_verdade?: boolean; nao_e_cliente?: boolean; status?: string | null; segmento?: string | null; responsavel?: string | null };
export const clienteAtivo = (c: Cliente) => (typeof c.ativo_de_verdade === 'boolean' ? c.ativo_de_verdade : c.ativo !== false && !c.nao_e_cliente && !/inativ/i.test(String(c.status || '')));
// Da pior para a melhor: a loja fica com a primeira que tiver.
export const ORDEM: Situacao[] = ['atrasada', 'aprovar', 'ajuste', 'hoje', 'briefing', 'fazer', 'pronta', 'concluida'];
const NOME_DA_SITUACAO: Record<Situacao, string> = { atrasada: 'atrasada', aprovar: 'para aprovar', ajuste: 'em ajuste', hoje: 'sai hoje', briefing: 'sem briefing', fazer: 'a fazer', pronta: 'pronta', concluida: 'em dia' };
export type Grupo = 'atraso' | 'atencao' | 'dia';
export type Loja = { id: string; nome: string; segmento: string; carteira: string; total: number; por: Record<Situacao, number>; situacao: Situacao; grupo: Grupo; abertas: { d: Peca; sit: Situacao }[]; todas: Peca[] };
const zero = () => Object.fromEntries(ORDEM.map((s) => [s, 0])) as Record<Situacao, number>, dataDa = (d: Peca) => d.veiculacao_iso || d.prazo_iso || '9999';
// Uma loja por cliente ativo, em ordem alfabética. CE-1: a contagem e a lista usam as mesmas peças (produção e solicitações).
export function lojas(clientes: Cliente[], pecas: Peca[], hoje: string): Loja[] { const mapa = new Map<string, Loja>();
  for (const c of clientes) if (clienteAtivo(c) && c.nome && !mapa.has(chave(c.nome))) mapa.set(chave(c.nome), { id: String(c.id), nome: c.nome, segmento: String(c.segmento || '').trim(), carteira: carteiraDe(c.nome, c as Ficha), total: 0, por: zero(), situacao: 'concluida', grupo: 'dia', abertas: [], todas: [] });
  for (const d of pecas) for (const k of new Set((d.clientes?.length ? d.clientes : [d.cliente]).map(chave))) { const l = mapa.get(k); if (!l) continue; l.todas.push(d); const sit = situacaoDaPeca(d, hoje); if (sit === 'concluida') continue; l.total += 1; l.por[sit] += 1; l.abertas.push({ d, sit }); }
  for (const l of mapa.values()) { l.situacao = ORDEM.find((s) => l.por[s] > 0) || 'concluida'; l.grupo = l.situacao === 'atrasada' ? 'atraso' : ['aprovar', 'ajuste', 'hoje', 'briefing'].includes(l.situacao) ? 'atencao' : 'dia'; l.abertas.sort((a, b) => Number(b.sit === 'atrasada') - Number(a.sit === 'atrasada') || dataDa(a.d).localeCompare(dataDa(b.d))); }
  return [...mapa.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); }

// ---------- contagens ----------
export const GRUPOS: { id: Grupo; nome: string; ficha: string; tom: string }[] = [{ id: 'atraso', nome: 'com atraso', ficha: 'Só com atraso', tom: 'perigo' }, { id: 'atencao', nome: 'em atenção', ficha: 'Só em atenção', tom: 'alerta' }, { id: 'dia', nome: 'em dia', ficha: 'Só em dia', tom: 'pronto' }];
export const contagem = (L: Loja[]) => ({ total: L.length, atraso: L.filter((l) => l.grupo === 'atraso').length, atencao: L.filter((l) => l.grupo === 'atencao').length, dia: L.filter((l) => l.grupo === 'dia').length, pecas: L.reduce((t, l) => t + l.total, 0) });
export const subtitulo = (L: Loja[]) => `centro comercial · a Vybe no meio e ${L.length === 1 ? 'o cliente' : L.length ? `os ${L.length} clientes` : 'os clientes'} ao redor`;
export type Online = { id: string; nome: string; zona?: string };
export type Zonas = { existe: (z: string) => boolean; nome: (z: string) => string; todas: string[] };
export function tiras(L: Loja[], online: Online[], time: number, conectado: boolean, zonas: Zonas) { const C = contagem(L), emSala = online.filter((p) => p.zona && zonas.existe(p.zona) && p.zona !== 'recepcao'), porSala = new Map<string, number>(); for (const p of emSala) porSala.set(p.zona!, (porSala.get(p.zona!) || 0) + 1);
  const cheia = [...porSala.entries()].sort((a, b) => b[1] - a[1])[0], total = Math.max(time, online.length);
  return [{ id: 'atraso', rotulo: 'Lojas com atraso', valor: String(C.atraso), sub: `de ${C.total}`, tom: C.atraso ? 'perigo' : '' }, { id: 'pecas', rotulo: 'Peças em aberto', valor: String(C.pecas), sub: pl(C.total, 'cliente', 'clientes'), tom: '' },
    // CE-3: a presença é lida ao vivo; sem conexão a tela diz isso em vez de mostrar zero.
    { id: 'online', rotulo: 'Online agora', valor: conectado ? String(online.length) : '—', sub: !conectado ? 'sem presença agora' : total ? `de ${total}` : 'agora', tom: '' }, { id: 'salas', rotulo: 'Em salas', valor: conectado ? String(emSala.length) : '—', sub: !conectado ? 'sem presença agora' : cheia ? zonas.nome(cheia[0]) : 'ninguém', tom: '' }]; }

// ---------- o laranja: a loja mais apertada ----------
export const maisApertada = (L: Loja[]) => L.filter((l) => l.por.atrasada > 0).sort((a, b) => b.por.atrasada - a.por.atrasada || b.total - a.total)[0] || null;
export function laranja(L: Loja[], carregando: boolean) { const C = contagem(L), p = maisApertada(L);
  if (!L.length) return { rotulo: 'VYBES · as lojas', numero: '', frase: carregando ? 'Os clientes aparecem assim que a produção carregar.' : 'Nenhum cliente ativo no cadastro.', apoio: 'Enquanto isso, o prédio e as salas já funcionam.', ir: null as Loja | null, ver: '', grupo: '' as Grupo | '' };
  if (p) return { rotulo: 'VYBES · a loja mais apertada', numero: String(p.por.atrasada), frase: `${p.por.atrasada === 1 ? 'peça atrasada' : 'peças atrasadas'} na ${p.nome}`, apoio: C.atraso === C.total && C.total > 1 ? `As ${C.total} lojas têm atraso. Esta é a pior.` : C.atraso === 1 ? 'Só esta loja tem atraso.' : `${C.atraso} lojas têm atraso. Esta é a pior.`, ir: p, ver: C.atraso > 1 ? `Ver as ${C.atraso}` : '', grupo: 'atraso' as const };
  if (C.atencao) return { rotulo: 'VYBES · as lojas', numero: String(C.atencao), frase: `${C.atencao === 1 ? 'loja pede' : 'lojas pedem'} atenção hoje`, apoio: 'Nenhuma loja com atraso.', ir: null, ver: C.atencao === 1 ? 'Ver a loja' : 'Ver as lojas', grupo: 'atencao' as const };
  return { rotulo: 'VYBES · as lojas', numero: String(C.total), frase: C.total === 1 ? 'loja em dia' : 'lojas em dia', apoio: 'Nada atrasado nem esperando o cliente.', ir: null, ver: '', grupo: '' as const }; }

// ---------- as lojas na tela ----------
// CE-2: filtrar só esconde; a ordem das lojas não muda. Por atraso: mais atrasadas primeiro, depois mais peças em aberto.
export function vitrine(L: Loja[], o: { grupo: Grupo | ''; busca: string; ordem: 'nome' | 'atraso' }) { const b = chave(o.busca), pior = Math.max(1, ...L.map((l) => l.por.atrasada));
  const l = L.filter((x) => (!o.grupo || x.grupo === o.grupo) && (!b || chave(x.nome).includes(b))); if (o.ordem === 'atraso') l.sort((x, y) => y.por.atrasada - x.por.atrasada || y.total - x.total || x.nome.localeCompare(y.nome, 'pt-BR'));
  return l.map((x) => ({ id: x.id, nome: x.nome, letras: iniciais(x.nome), tom: GRUPOS.find((g) => g.id === x.grupo)!.tom, selo: x.por.atrasada ? pl(x.por.atrasada, 'atrasada', 'atrasadas') : x.grupo === 'atencao' ? NOME_DA_SITUACAO[x.situacao] : x.total ? 'em dia' : 'sem peça aberta', sub: x.total ? pl(x.total, 'peça em aberto', 'peças em aberto') : 'nada em aberto', pct: Math.round((x.por.atrasada / pior) * 100) })); }
// CE-6: a busca que não acha diz isso.
export const vazioDaVitrine = (L: Loja[], o: { grupo: Grupo | ''; busca: string }, carregando: boolean) => (!L.length ? (carregando ? 'Carregando as lojas…' : 'Nenhum cliente ativo no cadastro.') : o.busca.trim() ? 'Nenhuma loja com esse nome.' : `Nenhuma loja ${GRUPOS.find((g) => g.id === o.grupo)?.nome || ''} agora.`);

// ---------- online e salas ----------
export function quemEstaOnline(online: Online[], eu: string, falando: string[], fora: string[], zonas: Zonas, conectado: boolean) { const total = online.length + fora.length;
  return { lado: conectado ? `${online.length} de ${total}` : '', linhas: online.slice(0, 3).map((p) => ({ id: p.id, letras: p.id === eu ? 'Eu' : iniciais(p.nome), nome: `${p.id === eu ? 'Você' : p.nome}${falando.includes(p.id) ? ' · falando' : ''}`, onde: !p.zona ? 'recepção' : zonas.existe(p.zona) ? zonas.nome(p.zona) : 'no prédio' })), mais: online.length > 3 ? `Mais ${online.length - 3} online` : '',
    vazio: !conectado ? 'Sem presença agora: o escritório não conectou.' : online.length ? '' : `Ninguém online.${fora.length ? ` Fora: ${fora.slice(0, 4).map(primeiroNome).join(', ')}${fora.length > 4 ? `, mais ${fora.length - 4}` : ''}.` : ''}` }; }
export function salas(online: Online[], minhaZona: string, trancas: string[], zonas: Zonas) { const n = (z: string) => online.filter((p) => p.zona === z).length, todas = zonas.todas.filter((z) => z !== 'recepcao').map((z) => ({ zona: z, nome: zonas.nome(z), n: n(z) })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR')), cabem = online.length ? 4 : 5, comGente = todas.filter((s) => s.n).length;
  return { lado: !todas.length ? '' : comGente ? `${todas.length}, ${comGente} com gente` : `${todas.length}, todas vazias`, linhas: todas.slice(0, cabem).map((s) => ({ zona: s.zona, texto: s.nome, sub: s.n ? pl(s.n, 'pessoa', 'pessoas') : 'vazia', dentro: s.zona === minhaZona, trancada: trancas.includes(s.zona) })), mais: todas.length > cabem ? `Mais ${pl(todas.length - cabem, 'sala', 'salas')}` : '', vazio: todas.length ? '' : 'Sem salas ainda. As salas aparecem com o Escritório.' }; }

// ---------- a placa de uma loja ----------
export function placa(l: Loja, hoje: string, aberta: boolean) { const ini = VybeDono.util.inicioDaSemana(hoje), fim = somarDias(ini, 6), daSemana = l.todas.filter((d) => { const x = d.veiculacao_iso || d.prazo_iso; return Boolean(x) && x >= ini && x <= fim; }), prontas = daSemana.filter((d) => situacaoDaPeca(d, hoje) === 'concluida').length;
  const extras = [l.por.hoje ? `${l.por.hoje} ${l.por.hoje === 1 ? 'sai' : 'saem'} hoje` : '', l.por.ajuste ? `${l.por.ajuste} em ajuste` : '', l.por.briefing ? `${l.por.briefing} sem briefing` : ''].filter(Boolean).join(' · '), cabem = aberta ? 11 : 3, quem = [...new Set(l.abertas.flatMap((x) => x.d.responsaveis || []))];
  return { pilulas: [l.segmento || 'Cliente ativo', l.carteira ? `carteira ${NOME_DA_CARTEIRA[l.carteira]}` : 'sem carteira'], ladrilhos: [{ rotulo: 'atrasadas', valor: l.por.atrasada, tom: l.por.atrasada ? 'perigo' : '' }, { rotulo: 'para aprovar', valor: l.por.aprovar, tom: '' }, { rotulo: 'a fazer', valor: l.por.fazer, tom: '' }],
    cabeca: pl(l.total, 'em aberto', 'em aberto'), extras: extras || (l.total ? 'mais antigas primeiro' : ''), pecas: l.abertas.slice(0, cabem).map(({ d, sit }) => ({ id: d.id, nome: d.nome || 'Peça sem nome', lado: sit === 'atrasada' ? diaMes(d.veiculacao_iso || d.prazo_iso) || 'atrasada' : d.status || NOME_DA_SITUACAO[sit], tom: sit === 'atrasada' ? 'perigo' : '' })),
    mais: !aberta && l.abertas.length > 3 ? `+ ${l.abertas.length - 3}` : '', resto: aberta && l.abertas.length > 11 ? `+ ${l.abertas.length - 11} na ficha do cliente` : '', vazio: l.total ? '' : 'Nada em aberto',
    semana: { texto: `${prontas} / ${daSemana.length} prontas`, pct: daSemana.length ? Math.round((prontas / daSemana.length) * 100) : 0 }, quem: quem.length ? `${quem.slice(0, 3).map(primeiroNome).join(', ')}${quem.length > 3 ? ` e mais ${quem.length - 3}` : ''} na loja` : 'ninguém com peça aberta' }; }

// ---------- o mapa 3D ----------
// O que o motor de mundo/ recebe por loja (mundo/centro.mjs: definir). As cores são as da legenda do sistema atual.
const COR: Record<Situacao, string> = { atrasada: '#E5484D', aprovar: '#8E4EC6', ajuste: '#D6409F', hoje: '#F76808', briefing: '#7A8B82', fazer: '#0D74CE', pronta: '#18A957', concluida: '#8FA398' };
// CE-12: a logo só é pedida para quem tem logo no cadastro.
export function paraOMapa(L: Loja[], clientes: Cliente[]) { const cad = new Map(clientes.map((c) => [String(c.id), c]));
  return L.map((l) => { const c = cad.get(l.id); return { nome: l.nome, segmento: l.segmento, logo: c?.tem_logo && /^\d+$/.test(l.id) ? `/api/painel?area=logo&c=${l.id}` : '', personagem: c?.personagem || c?.identidade?.personagem?.figura || null, total: l.total, por: l.por, situacao: l.situacao, cor: COR[l.situacao], peso: 8 - ORDEM.indexOf(l.situacao),
    status: ORDEM.filter((s) => l.por[s] > 0).map((s) => ({ nome: NOME_DA_SITUACAO[s], n: l.por[s], cor: COR[s], ordem: ORDEM.indexOf(s) })) }; }); }
// A assinatura diz quando as lojas mudaram de verdade: só aí o mapa reconstrói (CE-4, CE-5).
export const assinaturaDoMapa = (L: Loja[]) => L.map((l) => `${l.id}:${l.situacao}:${ORDEM.map((s) => l.por[s]).join(',')}`).join('|');
// A hora do mundo fica neste navegador, no mesmo formato do sistema atual: 'auto' ou a hora (0 a 24).
export const horaDoMundo = (bruto: string | null) => { const n = Number(bruto); return bruto == null || bruto === 'auto' || !Number.isFinite(n) || n < 0 || n > 24 ? null : n; };
export const opcoesDeHora = (h: number | null) => [['auto', 'Automático'], ['12', 'Dia'], ['22', 'Noite'], ...(h != null && h !== 12 && h !== 22 ? [[String(h), `${Math.floor(h)}h${h % 1 ? '30' : ''}`]] : [])];
export const CHAVE_DA_HORA = 'vybe.mundo.hora';
// CE-11: a falta de 3D no navegador não é culpa da conexão.
export const erroDoMapa = (semWebgl: boolean) => (semWebgl ? 'Este navegador está sem aceleração 3D (WebGL): o mapa não abre aqui. As lojas continuam na lista abaixo.' : 'Não foi possível montar o mapa. As lojas continuam na lista abaixo.');
export const AJUDA_DO_MAPA = 'Arraste para andar · botão direito ou Shift para girar · roda do mouse para aproximar · clique numa loja para abrir o cliente';

// As vans de captação do dia no mapa: as captações de hoje que têm cliente (mundo-3d: definirCaptacoes).
export const vansDeHoje = (agenda: { dia?: string; tipo?: string; cliente?: string; inicio?: string; fim?: string }[] | undefined, hoje: string) => (agenda || []).filter((e) => e.dia === hoje && e.tipo === 'captacao' && Boolean(e.cliente)).map((e) => ({ cliente: e.cliente!, dia: e.dia!, inicio: e.inicio || '', fim: e.fim || '' }));
// O cartão ao passar o mouse numa loja do mapa.
export const dicaDaLoja = (l: Loja | undefined) => (l ? { titulo: l.nome, linhas: [`${l.segmento || 'Cliente ativo'} · ${l.total} em aberto`, ORDEM.filter((s) => s !== 'concluida' && l.por[s] > 0).map((s) => (s === 'atrasada' ? pl(l.por[s], 'atrasada', 'atrasadas') : s === 'pronta' ? pl(l.por[s], 'pronta', 'prontas') : `${l.por[s]} ${NOME_DA_SITUACAO[s]}`)).join(' · ') || 'em dia', 'Clique para abrir'] } : null);
