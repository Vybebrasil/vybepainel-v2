// MINHA SALA (rota `minha-sala`; inventário v3/inventario/minha-sala.md): a sala da pessoa no escritório. Nesta parte,
// tudo o que não é o quarto 3D: a faixa da sala (quem está, a voz), o humor, o foco, a cor, o seu dia em números, o
// laranja e a semana. O quarto em voxel e o modo Decorar entram depois (pedem decisões: andar pela sala e a Loja).
import { pl, primeiroNome, iniciais } from './clientes.ts';
import { type Dia, type Entrada, somarDias, dataDe, diaMes } from './fila.ts';
import type { Decisao } from './portoes.ts';

export const CORES = [['#f3ebdd', 'Areia'], ['#d5e5d0', 'Sálvia'], ['#dce6f8', 'Céu'], ['#fbe3d3', 'Pêssego'], ['#e6e1d9', 'Pedra']] as const;
export const HUMORES = [['disponivel', 'Livre', 'pronto'], ['foco', 'Focado', ''], ['reuniao', 'Reunião', 'alerta'], ['ausente', 'Fora', '']] as const;
export type Sala = { pessoa_id?: string | number; cor?: string | null; foco?: { id?: number; inicio: string; item?: string; rotulo?: string } | null; hoje?: { focos?: number; segundos?: number }; minha?: boolean };
export type Online = { id: string; nome: string; zona?: string };

// ---------- a faixa da sala ----------
// MS-1: quem não tem sala lê isso na hora (antes esperava 20 segundos olhando "Montando a sua sala…").
export const SEM_SALA = 'Você ainda não tem uma sala no Escritório. Peça a quem administra para vincular uma sala a você.';
export function faixa(o: { sala: string; nome: string; online: Online[]; eu: string; falando: string[]; conectado: boolean; zona: string; visitando?: boolean }) { const aqui = o.online.filter((p) => p.zona === o.sala).sort((a, b) => Number(String(b.id) === o.eu) - Number(String(a.id) === o.eu)), n = (p: Online) => (String(p.id) === o.eu ? 'você' : primeiroNome(p.nome) || 'alguém');
  const quem = !o.conectado ? 'sem presença agora' : !aqui.length ? 'ninguém na sala agora' : aqui.length === 1 && String(aqui[0].id) === o.eu ? 'só você' : aqui.length <= 3 ? (aqui.length === 1 ? n(aqui[0]) : `${aqui.slice(0, -1).map(n).join(', ')} e ${n(aqui[aqui.length - 1])}`) : `${n(aqui[0])}, ${n(aqui[1])} e mais ${aqui.length - 2}`;
  // MS-4: visitando, a tela diz de quem é a sala.
  return { titulo: o.nome || (o.visitando ? 'Sala de outra pessoa' : 'Minha sala'), sub: `${o.visitando ? 'visitando' : 'o seu quarto do Escritório'} · ${quem}`, dentro: o.zona === o.sala, rostos: aqui.slice(0, 4).map((p) => ({ id: String(p.id), letras: String(p.id) === o.eu ? 'Eu' : iniciais(p.nome), nome: `${String(p.id) === o.eu ? 'Você' : p.nome}${o.falando.includes(String(p.id)) ? ' (falando)' : ''}`, fala: o.falando.includes(String(p.id)) })), mais: aqui.length > 4 ? `+${aqui.length - 4}` : '' }; }

// ---------- o foco e a cor ----------
// MS-17: o relógio do foco tem horas quando passa de uma (antes mostrava "125:00").
export function relogioDoFoco(inicio: string, agora: number) { const s = Math.max(0, Math.floor((agora - Date.parse(inicio)) / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), d2 = (x: number) => String(x).padStart(2, '0'); return Number.isFinite(s) ? (h ? `${h}:${d2(m)}:${d2(s % 60)}` : `${d2(m)}:${d2(s % 60)}`) : '00:00'; }
export const focoDeHoje = (s?: Sala | null) => { const min = Math.round((s?.hoje?.segundos || 0) / 60), n = s?.hoje?.focos || 0; return n ? `${pl(n, 'foco', 'focos')} hoje · ${min} min` : 'nenhum foco hoje'; };
export const corpoDoFoco = (primeira?: Entrada) => ({ acao: 'foco_iniciar', ...(primeira ? { item: String(primeira.d.id).slice(0, 80), rotulo: String(primeira.d.nome || '').slice(0, 200) } : {}) });
export const tituloDoFoco = (primeira?: Entrada) => (primeira ? `Foco em ${primeira.d.nome}` : 'Iniciar um foco sem peça');
// Clicar na cor marcada tira a cor.
export const corpoDaCor = (atual: string | null | undefined, cor: string) => ({ acao: 'cor', cor: (atual || '').toLowerCase() === cor ? null : cor });
// MS-7: a falha de cor e de foco é dita; a leitura com erro não some com os controles.
export const erroDaSala = (status: number | undefined, msg: string) => (status === 503 ? 'A cor e o foco da sala ainda estão sendo ligados neste ambiente.' : status === 403 ? 'A sala é de uma pessoa: entre com a sua conta.' : msg || 'Não foi possível acessar a sala.');

// ---------- o seu dia ----------
export function tiras(D: Dia, paraAprovar: number | null, hoje: string) { const em7 = D.abertas.filter((x) => { const d = dataDe(x); return x.sit !== 'atrasada' && Boolean(d) && d > hoje && d <= somarDias(hoje, 7); }).length, totalDeHoje = D.hojeP.length + D.feitasHoje;
  return [{ id: 'feitas', rotulo: 'Feitas hoje', valor: String(D.feitasHoje), sub: `de ${totalDeHoje}`, tom: '' }, { id: 'vencidas', rotulo: 'Vencidas', valor: String(D.atrasadas.length), sub: D.atrasadas.length ? (D.maisAntiga ? `a mais antiga é de ${diaMes(D.maisAntiga)}` : 'sem data') : 'nada vencido', tom: D.atrasadas.length ? 'perigo' : '' },
    { id: 'semana', rotulo: 'Próximos 7 dias', valor: String(em7), sub: D.amanha.length ? `${D.amanha.length} para amanhã` : em7 ? 'nada para amanhã' : 'semana livre', tom: '' }, { id: 'aprovar', rotulo: 'Para aprovar', valor: paraAprovar == null ? '–' : String(paraAprovar), sub: paraAprovar ? 'artes esperando você' : 'nenhuma arte parada', tom: '' }]; }
export function laranja(D: Dia, paraAprovar: number | null) { const p = D.guia[0], primeira = p ? `Sua primeira agora é ${p.d.nome}${p.d.cliente ? ` da ${p.d.cliente}` : ''}.` : '';
  if (paraAprovar) return { numero: String(paraAprovar), frase: `${paraAprovar === 1 ? 'peça espera' : 'peças esperam'} o seu ok`, apoio: primeira || 'A fila está limpa. Bom momento para aprovar.', botoes: ['aprovar', 'dia'] as const, peca: '' };
  if (D.naFila.length) return { numero: String(D.hojeP.length || D.naFila.length), frase: D.hojeP.length ? `${D.hojeP.length === 1 ? 'peça' : 'peças'} no seu dia` : `${D.naFila.length === 1 ? 'peça' : 'peças'} na sua fila`, apoio: primeira, botoes: ['primeira', 'dia'] as const, peca: p ? String(p.d.id) : '' };
  return { numero: '', frase: 'Fila limpa', apoio: 'Bom momento para adiantar o que vem.', botoes: ['dia'] as const, peca: '' }; }
// "Sua semana": o que é de hoje, de amanhã e da semana; acima de 5 por dia (o limite da Coordenação) fica em vermelho.
export const LIMITE_DO_DIA = 5;
export const semana = (D: Dia) => [{ rotulo: 'hoje', valor: D.hojeP.length, tom: D.hojeP.length > LIMITE_DO_DIA ? 'perigo' : '' }, { rotulo: 'amanhã', valor: D.amanha.length, tom: D.amanha.length > LIMITE_DO_DIA ? 'perigo' : '' }, { rotulo: 'na semana', valor: D.semana.length, tom: '' }];
// O placar em cima da sala: o seu dia, a semana e o que espera você, numa linha só.
export function placar(D: Dia, paraAprovar: number | null, hoje: string) { const T = Object.fromEntries(tiras(D, paraAprovar, hoje).map((t) => [t.id, t])), [h, a, s] = semana(D);
  return [{ id: 'hoje', rotulo: 'Hoje', valor: String(h.valor), sub: h.valor ? (h.tom ? `passa de ${LIMITE_DO_DIA} no dia` : 'no seu dia') : 'dia livre', tom: h.tom }, { id: 'amanha', rotulo: 'Amanhã', valor: String(a.valor), sub: a.tom ? `passa de ${LIMITE_DO_DIA} no dia` : a.valor ? 'para amanhã' : 'nada ainda', tom: a.tom },
    { id: 'semana', rotulo: 'Na semana', valor: String(s.valor), sub: `${T.semana.valor} nos próximos 7 dias`, tom: '' }, T.vencidas, T.feitas, T.aprovar]; }

// ---------- a fila ao lado e o balão do computador ----------
const quando = (iso: string, hoje: string) => (!iso ? 'sem data' : iso === hoje ? 'hoje' : iso === somarDias(hoje, 1) ? 'amanhã' : diaMes(iso));
export type LinhaDaFila = { id: string; nome: string; cliente: string; quando: string; tom: string };
const linhaDe = (x: Entrada, hoje: string): LinhaDaFila => ({ id: String(x.d.id), nome: x.d.nome, cliente: x.d.cliente, quando: quando(x.d.prazo_iso === hoje ? hoje : dataDe(x), hoje), tom: x.sit === 'atrasada' ? 'perigo' : '' });
// Primeiro o que é de fazer, na ordem do guia; depois as artes que esperam o ok da pessoa.
export function suaFila(D: Dia, decisoes: Decisao[], hoje: string): LinhaDaFila[] { const feitas = new Set(D.guia.map((x) => String(x.d.id)));
  return [...D.guia.map((x) => linhaDe(x, hoje)), ...decisoes.filter((x) => !feitas.has(String(x.d.id))).map((x) => ({ id: String(x.d.id), nome: x.d.nome, cliente: x.d.cliente, quando: 'aprovar', tom: 'aprovar' }))]; }
// O balão em cima do computador: quanto do dia do dono da sala já saiu e o que falta. Todos veem o de todos.
export function balao(D: Dia, dono: string, hoje: string, decisoes: Decisao[] = []) { const feitas = D.feitasHoje, total = D.hojeP.length + feitas, atrasadas = D.atrasadas.length, n = decisoes.length;
  const texto = total ? `${feitas} de ${total}` : n ? `${n} para aprovar` : 'dia livre', linhas = (total || !n ? D.listas.hoje.map((x) => linhaDe(x, hoje)) : suaFila(D, decisoes, hoje)).slice(0, 6);
  return { texto, conta: total > 0, pct: total ? Math.round((feitas / total) * 100) : 0, completo: total > 0 && feitas === total, alerta: atrasadas > 9 ? '9+' : atrasadas ? String(atrasadas) : '', titulo: dono ? `O dia de ${dono}` : 'O seu dia',
    sub: total ? `${feitas} de ${total} ${total === 1 ? 'pronta' : 'prontas'} hoje${atrasadas ? ` · ${pl(atrasadas, 'atrasada', 'atrasadas')}` : ''}` : n ? `${pl(n, 'arte espera', 'artes esperam')} o seu ok` : 'nada marcado para hoje', linhas }; }
export type Balao = ReturnType<typeof balao>;
// Quem do time está no escritório agora, fora eu: quem está numa sala vem antes.
export const timeAgora = (online: Online[], eu: string, nomeDa: (zona: string) => string) => online.filter((p) => String(p.id) !== eu).map((p) => ({ id: String(p.id), nome: p.nome, zona: p.zona || '', onde: (p.zona && nomeDa(p.zona)) || 'fora das salas' })).sort((a, b) => Number(!a.zona) - Number(!b.zona) || a.nome.localeCompare(b.nome, 'pt-BR'));
export const NOTA_DO_QUARTO = 'Móveis se compram na Loja. Trocar a planta da sala ainda fica na versão anterior.';

// ---------- visitar ----------
// As salas pessoais das outras pessoas (as que têm dono na base do escritório), pelo nome da sala.
export const ehSalaDePessoa = (zona: string) => /^sala-\d+$/.test(zona);
export const salasParaVisitar = (salas: { id: string; pessoa_id?: string | number | null }[] | undefined, eu: string, nomeDa: (zona: string) => string) => (salas || []).filter((s) => ehSalaDePessoa(s.id) && s.pessoa_id != null && String(s.pessoa_id) !== eu).map((s) => ({ zona: s.id, nome: nomeDa(s.id) || s.id })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
// ---------- datas ----------
// As próximas datas fortes do calendário sazonal, de hoje em diante (vira o ano se precisar).
export function proximasDatas(doAno: (ano: number) => { iso: string; nome: string; destaque: number }[], hoje: string, n = 3) { const ano = Number(hoje.slice(0, 4)), l = [...doAno(ano), ...doAno(ano + 1)].filter((d) => d.destaque > 0 && d.iso >= hoje).sort((a, b) => a.iso.localeCompare(b.iso)).slice(0, n);
  return { linhas: l.map((d) => ({ id: `${d.iso}:${d.nome}`, quando: d.iso === hoje ? 'hoje' : diaMes(d.iso), nome: d.nome })), vazio: l.length ? '' : 'Sem datas fortes por perto. O calendário mostra o ano inteiro.' }; }
