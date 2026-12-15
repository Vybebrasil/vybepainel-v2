// EQUIPE ONLINE (rota `equipe`; inventário v3/inventario/equipe-online.md): quem está no prédio agora e em que sala,
// as missões do dia de quem está logado e os recados (mensagem só para uma pessoa). Nesta parte: as fichas, as salas
// com gente, as missões do dia e os recados (ler, responder, marcar como lido). A conversa da ala, o ranking, o perfil
// e o personagem ficam para as próximas. A presença vem do motor da voz do v3; aqui fica o que a tela mostra.
// Acidentes corrigidos (EQ-n) no ponto.
import { pl } from './clientes.ts';

export type Pessoa = { id: string | number; nome: string; titulo?: { texto?: string } | string | null };
export type Online = { id: string; nome: string; zona?: string; convidado?: boolean };
export type Missao = { ref: string; quadro?: string; titulo: string; cliente?: string; atrasada?: boolean; hoje?: boolean; recompensa?: { moedas?: number } | null };
export type Missoes = { disponivel?: boolean; missoes?: Missao[] };
export type Resumo = { de: string; nao_lidos: number; ultimo?: string }[];
export type Recado = { id: string; de: string; para: string; texto: string; criado_em: string; lido_em?: string | null };
type Zonas = { nome: (z: string) => string; existe: (z: string) => boolean };

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), primeiro = (n: string) => n.split(' ')[0], iniciais = (n: string) => n.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const diaCurto = (hoje: string) => `${SEMANA[new Date(`${hoje}T12:00:00Z`).getUTCDay()]}, ${Number(hoje.slice(8, 10))} ${MES[Number(hoje.slice(5, 7)) - 1]}`;
export const juntarNomes = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l[0] || '');
const tituloDe = (p: Pessoa) => (typeof p.titulo === 'string' ? p.titulo : p.titulo?.texto || '');

// ---------- quem está e quem não está ----------
// EQ-4: Todos = a equipe mais quem está online e não é da equipe (convidado); Online + Fora sempre fecham com Todos.
export function quadro(equipe: Pessoa[], online: Online[]) { const on = new Map(online.map((p) => [String(p.id), p])), daEquipe = new Set(equipe.map((p) => String(p.id))), visitas = online.filter((p) => !daEquipe.has(String(p.id)));
  const todos = [...equipe.map((p) => ({ id: String(p.id), nome: p.nome, titulo: tituloDe(p), visita: false })), ...visitas.map((p) => ({ id: String(p.id), nome: p.nome, titulo: 'convidado', visita: true }))];
  return { todos, online: todos.filter((p) => on.has(p.id)), fora: todos.filter((p) => !on.has(p.id)), zonaDe: (id: string) => on.get(id)?.zona || '' }; }
export const subtitulo = (hoje: string, Q: ReturnType<typeof quadro>, recados: number | null, conectado: boolean) => `${diaCurto(hoje)} · ${conectado ? (Q.online.length ? `${Q.online.length} de ${Q.todos.length} online` : 'ninguém online') : 'presença desligada'} · ${recados == null ? 'lendo os recados' : recados ? `${pl(recados, 'recado esperando', 'recados esperando')} você` : 'nenhum recado esperando você'}`;
export function vistoHa(carimbo: number | undefined, agora: number) { if (!carimbo) return 'fora'; const min = Math.floor((agora - carimbo) / 60000); if (!Number.isFinite(min) || min < 0) return 'fora agora';
  return min < 2 ? 'visto há pouco' : min < 60 ? `visto há ${min} min` : min < 1440 ? `visto há ${Math.floor(min / 60)} h` : min < 2880 ? 'visto ontem' : `visto há ${Math.floor(min / 1440)} dias`; }
// EQ-19: o carimbo só é regravado quando muda quem está online (antes era a cada 4 segundos). É a memória deste navegador.
export const CHAVE_DOS_VISTOS = 'vybe-equipe-vistos';
export function marcarVistos(vistos: Record<string, number>, online: Online[], agora: number) { const novo = { ...vistos }; for (const p of online) novo[String(p.id)] = agora; return novo; }
// EQ-16: quem está numa zona que não é da planta aparece "em outro lugar do prédio" (antes saía "na recepção").
const ondeEsta = (zona: string, Z: Zonas) => (!zona ? 'fora das salas' : !Z.existe(zona) ? 'em outro lugar do prédio' : /^sala\b/i.test(Z.nome(zona)) ? `na ${Z.nome(zona)}` : `na sala ${Z.nome(zona)}`);
export const FILTROS = [['todos', 'Todos'], ['online', 'Online'], ['fora', 'Fora']] as const;
// EQ-5: a ficha mostra o título da pessoa quando há (a "área" antiga era a ala do chat do perfil, não o setor).
// EQ-6: eu sou sempre "Você"; sem presença, a ficha diz que estou fora das salas.
export function fichas(Q: ReturnType<typeof quadro>, o: { eu: string; filtro: string; busca: string; vistos: Record<string, number>; agora: number; zonas: Zonas }) { const b = semAcento(o.busca.trim()), on = new Set(Q.online.map((p) => p.id)), fora = [...Q.fora].sort((a, c) => (o.vistos[c.id] || 0) - (o.vistos[a.id] || 0));
  return [...(o.filtro === 'fora' ? [] : Q.online), ...(o.filtro === 'online' ? [] : fora)].map((p) => { const online = on.has(p.id), eu = p.id === o.eu, zona = Q.zonaDe(p.id), estado = online ? ondeEsta(zona, o.zonas) : eu ? 'fora das salas' : vistoHa(o.vistos[p.id], o.agora);
    return { id: p.id, nome: eu ? 'Você' : p.nome, nomeReal: p.nome, iniciais: iniciais(p.nome), titulo: p.titulo, online, estado, acao: (eu ? 'voce' : online ? 'chamar' : p.visita ? '' : 'recado') as 'voce' | 'chamar' | 'recado' | '', busca: semAcento(`${p.nome} ${p.titulo} ${zona ? o.zonas.nome(zona) : ''}`) }; }).filter((f) => !b || f.busca.includes(b)); }
// EQ-8: o estado da sala diz "sem voz" no Foco e "trancada" quando está trancada.
export function salas(online: Online[], o: { eu: string; minhaZona: string; trancas: string[]; busca: string; zonas: Zonas }) { const b = semAcento(o.busca.trim()), grupos = new Map<string, Online[]>();
  for (const p of online) { const z = p.zona && o.zonas.existe(p.zona) ? p.zona : ''; grupos.set(z, [...(grupos.get(z) || []), p]); }
  return [...grupos.entries()].map(([zona, gente]) => ({ zona, nome: zona ? o.zonas.nome(zona) : 'Fora das salas', estado: !zona ? 'ninguém ouve ninguém aqui' : o.trancas.includes(zona) ? 'sala trancada' : zona === 'foco' ? 'sem voz' : 'sala de voz aberta', aqui: Boolean(zona) && zona === o.minhaZona, podeIr: Boolean(zona) && zona !== o.minhaZona && !o.trancas.includes(zona),
    nomes: juntarNomes(gente.map((p) => (p.id === o.eu ? 'Você' : primeiro(p.nome)))), pessoas: gente.map((p) => ({ id: p.id, nome: p.id === o.eu ? 'Você' : p.nome, primeiro: primeiro(p.nome), eu: p.id === o.eu })) })).filter((g) => !b || semAcento(`${g.nome} ${g.pessoas.map((p) => p.nome).join(' ')}`).includes(b)); }
export const vazio = (Q: ReturnType<typeof quadro>, filtro: string, busca: string, conectado: boolean) => (busca.trim() ? 'Ninguém com esse nome ou sala. Tente outro nome ou sala.' : filtro === 'online' ? (conectado ? 'Ninguém online agora. Quem entrar aparece aqui, com a sala onde está.' : 'A presença está desligada: não dá para saber quem está online.') : !Q.todos.length ? 'Ninguém na equipe ainda.' : 'Ninguém neste filtro. Troque o filtro para ver o resto da equipe.');
// EQ-17: sem presença, a tela diz por quê em vez de ficar no esqueleto.
export const avisoDaPresenca = (o: { conectado: boolean; conectando: boolean; erro: string }) => (o.conectado ? '' : o.conectando ? 'Conectando ao escritório para saber quem está online…' : o.erro ? `Sem presença agora: ${o.erro}` : 'A presença está desligada neste ambiente: a lista mostra a equipe, sem dizer quem está online.');

// ---------- as missões do dia ----------
// EQ-2: carregando, erro e indisponível têm texto próprio. EQ-3: não existe "feita" (a missão some quando a peça é concluída).
export function missoes(m: Missoes | undefined, erro: string) { const l = m?.missoes || [], doDia = l.filter((x) => x.hoje || x.atrasada).sort((a, b) => Number(Boolean(b.atrasada)) - Number(Boolean(a.atrasada))), vale = doDia.reduce((t, x) => t + (x.recompensa?.moedas || 0), 0), depois = l.length - doDia.length;
  return { titulo: !m ? 'Missões do dia' : `Missões do dia · ${doDia.length ? `${doDia.length} em aberto` : 'nada para hoje'}`, vale: vale ? `valem ${vale} VybeCoins` : '', doDia, linhas: doDia.map((x) => ({ ref: x.ref, quadro: x.quadro || '', titulo: x.titulo, cliente: x.cliente || '', quando: x.atrasada ? 'atrasada' : 'para hoje', tom: x.atrasada ? 'perigo' : '', vale: x.recompensa?.moedas ? `${x.recompensa.moedas} VybeCoins` : '' })),
    estado: !m ? (erro ? `Não deu para ler as missões: ${erro}` : 'Lendo as missões…') : m.disponivel === false ? 'As missões ainda não estão ligadas neste ambiente.' : doDia.length ? '' : 'Nada para hoje. Quando uma tarefa chegar, ela aparece aqui com o que vale.',
    depois: depois > 0 ? `${depois === 1 ? 'Mais 1 missão aberta' : `Mais ${depois} missões abertas`} para os próximos dias. As VybeCoins entram quando a tarefa é concluída.` : doDia.length ? 'As VybeCoins entram quando a tarefa é concluída.' : '' }; }

// ---------- os recados ----------
export const naoLidos = (r: Resumo | undefined) => (r ? r.reduce((t, x) => t + (x.nao_lidos > 0 ? x.nao_lidos : 0), 0) : null);
// EQ-22: recado de quem saiu da equipe aparece como tal e sem "Responder" (o servidor recusa a resposta).
export function blocoDeRecados(r: Resumo | undefined, equipe: Pessoa[]) { const nomes = new Map(equipe.map((p) => [String(p.id), p.nome]));
  return (r || []).filter((x) => x.nao_lidos > 0).map((x) => { const nome = nomes.get(String(x.de)); return { id: String(x.de), texto: nome ? `Recado de ${primeiro(nome)}` : 'Recado de quem saiu da equipe', sub: `${x.nao_lidos} sem ler`, podeResponder: Boolean(nome) }; }); }
export function pessoasParaRecado(equipe: Pessoa[], eu: string, r: Resumo | undefined, busca: string) { const n = new Map((r || []).map((x) => [String(x.de), x.nao_lidos])), b = semAcento(busca.trim());
  return equipe.filter((p) => String(p.id) !== eu && (!b || semAcento(p.nome).includes(b))).map((p) => ({ id: String(p.id), nome: p.nome, iniciais: iniciais(p.nome), n: n.get(String(p.id)) || 0 })).sort((a, c) => c.n - a.n || a.nome.localeCompare(c.nome, 'pt-BR')); }
const naBahia = (iso: string) => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t - 3 * 3600_000).toISOString() : ''; };
export const hora = (iso: string, hoje: string) => { const b = naBahia(iso); return !b ? '' : b.slice(0, 10) === hoje ? b.slice(11, 16) : `${b.slice(8, 10)}/${b.slice(5, 7)} ${b.slice(11, 16)}`; };
// EQ-20: o servidor entrega as 60 últimas; a conversa diz isso quando chega no limite.
export function bolhas(l: Recado[], eu: string, nomeDoOutro: string, hoje: string) { return { cortada: l.length >= 60 ? 'Só os 60 recados mais recentes aparecem.' : '', linhas: l.map((x) => { const minha = String(x.de) === eu; return { id: x.id, minha, quem: minha ? 'Você' : primeiro(nomeDoOutro), texto: x.texto, hora: `${hora(x.criado_em, hoje)}${minha && x.lido_em ? ' · lido' : ''}` }; }) }; }
export const temNaoLidoParaMim = (l: Recado[], eu: string) => l.some((x) => String(x.para) === eu && !x.lido_em);
export const problemaDoRecado = (texto: string) => (!texto.trim() ? 'Escreva o recado.' : texto.length > 2000 ? 'Escreva um recado de até 2.000 caracteres.' : '');
export const corpoDoRecado = (para: string, texto: string, chave: string) => ({ acao: 'recado', para, texto: texto.trim(), chave });
export const NOTA_DOS_RECADOS = 'Mensagem só para uma pessoa. Fica guardada até ela ler, mesmo fora do escritório.';

// ---------- o cartão do VYBES ----------
export function laranja(M: ReturnType<typeof missoes>, R: ReturnType<typeof blocoDeRecados>, total: number | null, online: number, conectado: boolean): { rotulo: string; frase: string; apoio: string; botao: '' | 'missao' | 'recado' } { const m0 = M.doDia[0], resto = M.doDia.length - 1;
  if (m0) return { rotulo: m0.atrasada ? 'missão atrasada' : 'missão do dia', frase: `A missão ${m0.titulo} ${m0.atrasada ? 'está atrasada' : 'é para hoje'}`, apoio: `${m0.recompensa?.moedas ? `Vale ${pl(m0.recompensa.moedas, 'VybeCoin', 'VybeCoins')}.` : 'As VybeCoins entram quando a tarefa é concluída.'}${resto === 1 ? ` A outra missão do dia ${M.doDia[1].atrasada ? 'também está atrasada' : 'é para hoje'}.` : resto > 1 ? ` Mais ${resto} missões no dia.` : ''}`, botao: 'missao' };
  if (total) return { rotulo: 'recados', frase: `${total === 1 ? '1 recado espera' : `${total} recados esperam`} a sua resposta`, apoio: R.length ? `${juntarNomes(R.map((x) => x.texto.replace('Recado de ', '')))}.` : '', botao: R.some((x) => x.podeResponder) ? 'recado' : '' };
  return { rotulo: 'equipe', frase: conectado && online ? `${pl(online, 'pessoa online', 'pessoas online')} agora` : 'Nada pede você agora', apoio: conectado && online ? '"Chamar" traz a pessoa para a sua sala.' : 'Nenhuma missão para hoje e nenhum recado esperando.', botao: '' }; }

// ---------- a conversa da ala ----------
// A conversa escrita é por ala (um grupo de salas): cada sala do prédio cai numa ala, e quem não está em sala nenhuma
// escreve na Convivência. A tela só pede a ala de onde a pessoa está.
export type Mensagem = { id: string; pessoa_id: string; nome: string; texto: string; criado_em: string };
const ALAS: Record<string, string> = { convivencia: 'Convivência', criacao: 'Criação', atendimento: 'Atendimento', producao: 'Produção', reuniao: 'Reunião', foco: 'Foco', subsolo: 'Subsolo' };
export const nomeDaAla = (ala: string) => ALAS[ala] || 'Convivência';
export const notaDaAla = (ala: string, zona: string, nomeDaZona: string) => `${zona ? `Você está em ${nomeDaZona}, que escreve na conversa de ${nomeDaAla(ala)}.` : `Fora das salas você escreve na conversa de ${nomeDaAla(ala)}.`} Quem está nas salas desta ala lê; a conversa fica guardada.`;
// O nome aparece só na primeira bolha de uma sequência da mesma pessoa.
export function bolhasDaConversa(l: Mensagem[], eu: string, hoje: string) { return { cortada: l.length >= 60 ? 'Só as 60 mensagens mais recentes aparecem.' : '', linhas: l.map((x, i) => { const minha = String(x.pessoa_id) === eu, mesma = i > 0 && String(l[i - 1].pessoa_id) === String(x.pessoa_id); return { id: x.id, minha, quem: mesma ? '' : minha ? 'Você' : x.nome, texto: x.texto, hora: hora(x.criado_em, hoje) }; }) }; }
// EQ-9: o servidor devolve as recusas da conversa como erro genérico; a tela confere antes de enviar e explica a recusa.
export const problemaDaMensagem = (texto: string) => (!texto.trim() ? 'Escreva a mensagem.' : texto.length > 2000 ? 'Escreva uma mensagem de até 2.000 caracteres.' : '');
export const corpoDaMensagem = (sala: string, texto: string, chave: string) => ({ acao: 'mensagem', sala, texto: texto.trim(), chave });
export const erroDaConversa = (msg: string) => (/algo falhou/i.test(msg) ? 'O servidor recusou. Recarregue a página e tente de novo; se continuar, a conversa desta ala pode não estar ligada.' : msg || 'Não foi possível enviar. Tente de novo.');
export const CONVERSA_VAZIA = 'Ninguém escreveu ainda. O que você escrever aqui aparece para quem está nesta conversa.';
export const RELER_A_CADA_MS = 10_000;
