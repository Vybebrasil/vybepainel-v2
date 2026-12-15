// RECURSOS HUMANOS › PEDIDOS E CALENDÁRIO (rota `rh`; inventário v3/inventario/rh-produtividade-pedidos.md, parte 2):
// os pedidos ao RH com prazo de resposta, o calendário do time (aniversários, férias e folgas) e, para a gestão (donos
// e quem administra), os prazos por tipo. Nesta parte: pedidos, calendário, prazos e o próprio aniversário. A pesquisa
// de clima, a visão geral, as datas de RH e a folha ficam na próxima parte. O prazo e a situação de cada pedido são
// do servidor; aqui fica o que a tela mostra. Acidentes corrigidos (RR-n) no ponto.
import { pl } from './clientes.ts';
import { MESES } from './sazonal.ts';

export type Tipo = { id: string; nome: string; dias: number; formulario?: boolean };
export type Pedido = { id: string; pessoa_id: string; pessoa_nome?: string; tipo: string; titulo: string; descricao?: string; status: 'aberto' | 'andamento' | 'resolvido' | 'recusado' | 'cancelado'; resposta?: string | null; inicio?: string | null; fim?: string | null; prazo?: string | null; data_desejada?: string | null; criado_dia?: string; respondido_dia?: string | null; sla?: string; atrasoUteis?: number; idadeDias?: number | null };
export type Resposta = { hoje?: string; gestao?: boolean; eu?: { id: string; nome: string }; tipos?: Tipo[]; pedidos?: Pedido[]; indicadores?: { abertos?: number; foraDoPrazo?: number; respondidos?: number; tempoMedioDias?: number | null; noPrazoPct?: number | null }; rhPronto?: boolean; prazos?: Record<string, number>;
  aniversarios?: { pessoa_id: string; nome: string; dia: string }[]; ferias?: { pessoa_id: string; nome: string; inicio: string; fim: string }[]; meuPerfil?: { nascimento?: string | null } };

const dm = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : ''), mais = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400_000).toISOString().slice(0, 10), dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86400_000);
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], primeiro = (n?: string) => (n || '').split(' ')[0];
export const mesDe = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1].toLowerCase(), outroMes = (mes: string, passo: number) => new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + passo, 1)).toISOString().slice(0, 7);
export const dataFalada = (iso: string, hoje: string) => { const n = dias(hoje, iso); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n >= 2 && n <= 6 ? SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()] : dm(iso); };
// RR-1: a nota diz que feriado conta como dia útil (o prazo do servidor só pula sábado e domingo).
export const AJUDA = ['Pedidos ao RH (férias ou folga, documento, reembolso, equipamento) têm prazo de resposta em dias úteis por tipo, que os donos e quem administra ajustam; fora do prazo fica em vermelho. O prazo conta de segunda a sexta: feriado conta como dia útil.',
  'O calendário do time mostra os aniversários (só dia e mês), as férias e folgas aprovadas e os pedidos de férias que ainda esperam resposta.', 'A pesquisa de clima é anônima: a resposta não guarda quem respondeu nem a hora, e o resultado só aparece somado, com 3 respostas ou mais.'];

// ---------- os pedidos ----------
const aberto = (p: Pedido) => p.status === 'aberto' || p.status === 'andamento';
// RR-8: a segunda aba chama "Encerrados" (respondidos e cancelados), e o cancelado não leva selo verde.
export const ABAS = [['abertos', 'Abertos'], ['encerrados', 'Encerrados']] as const;
export function subtitulo(d: Resposta, feriados: number, mes: string) { const n = (d.pedidos || []).filter(aberto).length;
  return `Recursos Humanos · ${d.gestao ? (n ? `${pl(n, 'pedido', 'pedidos')} esperando resposta` : 'nenhum pedido esperando resposta') : n ? `${n} ${n === 1 ? 'pedido seu' : 'pedidos seus'} esperando o RH` : 'nada esperando o RH'}${feriados ? ` · ${pl(feriados, 'feriado nacional', 'feriados nacionais')} em ${mesDe(mes)}` : ''}`; }
// RR-16: quando a lista vem no limite do servidor, a nota diz que os números são dos pedidos mais recentes.
export function numeros(d: Resposta) { const i = d.indicadores || {}, t = i.tempoMedioDias, cortada = (d.pedidos || []).length >= (d.gestao ? 300 : 100);
  return [{ id: 'abertos', rotulo: 'Abertos', valor: String(i.abertos || 0), sub: 'esperando resposta', tom: '' }, { id: 'fora', rotulo: 'Fora do prazo', valor: String(i.foraDoPrazo || 0), sub: i.foraDoPrazo ? 'passaram do prazo de resposta' : 'nenhum atrasado', tom: i.foraDoPrazo ? 'perigo' : '' },
    { id: 'tempo', rotulo: 'Tempo médio de resposta', valor: t == null ? '—' : `${t.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${t === 1 ? 'dia útil' : 'dias úteis'}`, sub: `${i.noPrazoPct == null ? 'nenhum respondido ainda' : `${i.noPrazoPct}% respondidos no prazo`}${cortada ? ' · só os pedidos mais recentes' : ''}`, tom: '' }]; }
// RR-15: as contagens seguem a busca. A busca ignora acento.
export function lista(d: Resposta, aba: string, busca: string, soFora: boolean) { const b = semAcento(busca.trim()), tipos = Object.fromEntries((d.tipos || []).map((t) => [t.id, t.nome])), bate = (p: Pedido) => !b || semAcento(`${p.titulo} ${p.pessoa_nome || ''} ${tipos[p.tipo] || ''}`).includes(b), todos = (d.pedidos || []).filter(bate), ab = todos.filter(aberto), fora = ab.filter((p) => p.sla === 'atrasado');
  return { contagem: { abertos: ab.length, encerrados: todos.length - ab.length }, fora: fora.length, pedidos: aba === 'abertos' ? (soFora ? fora : ab) : todos.filter((p) => !aberto(p)) }; }
export function linha(p: Pedido, d: Resposta) { const hoje = d.hoje || '', tipo = (d.tipos || []).find((t) => t.id === p.tipo)?.nome || p.tipo, ab = aberto(p), ferias = p.tipo === 'ferias', proprio = p.pessoa_id === d.eu?.id;
  const datas = p.inicio ? (p.fim && p.fim !== p.inicio ? `${dm(p.inicio)} a ${dm(p.fim)}` : `dia ${dm(p.inicio)}`) : p.data_desejada ? `para ${dm(p.data_desejada)}` : '', idade = p.idadeDias == null ? '' : p.idadeDias === 0 ? 'aberto hoje' : p.idadeDias === 1 ? 'aberto ontem' : `aberto há ${p.idadeDias} dias`;
  const selo = !ab ? (p.status === 'recusado' ? ['Recusado', 'perigo'] : p.status === 'cancelado' ? ['Cancelado', ''] : [ferias ? 'Aprovado' : 'Respondido', 'pronto']) : p.sla === 'atrasado' ? [`Fora do prazo${p.atrasoUteis ? ` há ${pl(p.atrasoUteis, 'dia útil', 'dias úteis')}` : ''}`, 'perigo'] : p.prazo ? [`até ${dataFalada(p.prazo, hoje)}`, dias(hoje, p.prazo) <= 1 ? 'alerta' : ''] : ['Sem prazo', ''];
  return { id: p.id, titulo: p.titulo, iniciais: (p.pessoa_nome || '?').slice(0, 2).toUpperCase(), apoio: [d.gestao ? p.pessoa_nome || 'quem pediu' : '', tipo, datas, ab ? idade : p.respondido_dia ? `respondido ${dm(p.respondido_dia)}` : ''].filter(Boolean).join(' · '), descricao: ab ? p.descricao || '' : '', resposta: p.resposta || '', selo: selo[0], tom: selo[1], atrasado: ab && p.sla === 'atrasado',
    // RR-9: "em andamento" aparece na linha, e é dela que a gestão marca andamento e responde com texto.
    andamento: p.status === 'andamento', podeResponder: Boolean(d.gestao) && ab, podeAndamento: Boolean(d.gestao) && p.status === 'aberto', podeCancelar: proprio && p.status === 'aberto', porQueNaoCancela: proprio && p.status === 'andamento' ? 'Já está em andamento com o RH: para desistir, fale com quem está cuidando.' : '', resolver: ferias ? 'Aprovar' : 'Resolver', proprio, quem: primeiro(p.pessoa_nome) || 'quem pediu' }; }
export const vazio = (d: Resposta, aba: string, busca: string) => (busca.trim() ? 'Nenhum pedido com essa busca. Confira o que foi digitado.' : aba === 'encerrados' ? 'Nenhum pedido encerrado ainda. O que o RH responder, e o que for cancelado, fica guardado aqui.' : d.gestao ? 'Nenhum pedido esperando resposta. Quando alguém pedir férias, folga, documento ou reembolso, o pedido aparece aqui para decidir.' : 'Nenhum pedido por aqui. Férias, folga, documento ou reembolso: peça aqui e acompanhe a resposta.');
// RR-4: aprovar, resolver e cancelar perguntam antes (pedido encerrado não reabre). RR-3: a pergunta avisa quando o pedido é de quem está decidindo.
export const perguntaDeResolver = (l: ReturnType<typeof linha>) => ({ titulo: `${l.resolver} "${l.titulo}"?`, texto: `${l.proprio ? 'Este pedido é seu: você está respondendo o próprio pedido. ' : ''}Pedido encerrado não muda mais. Dá para escrever uma resposta para ${l.proprio ? 'ficar registrada' : l.quem} (opcional).`, confirmar: l.resolver, campo: { valor: '', dica: 'Resposta (opcional)' } });
export const perguntaDeRecusar = (l: ReturnType<typeof linha>) => ({ titulo: `Recusar "${l.titulo}"?`, texto: `Escreva o motivo para ${l.proprio ? 'ficar registrado' : l.quem}. Pedido recusado não muda mais.`, confirmar: 'Recusar', perigo: true, campo: { valor: '', dica: 'Motivo da recusa, para quem pediu' } });
export const perguntaDeCancelar = (l: ReturnType<typeof linha>) => ({ titulo: `Cancelar "${l.titulo}"?`, texto: 'O pedido sai da fila do RH e não dá para reabrir: se precisar, faça outro.', confirmar: 'Cancelar pedido', perigo: true });
export const corpoDoStatus = (id: string, status: Pedido['status'], resposta = '') => ({ acao: 'pedido_status', id, status, resposta: resposta.trim() });
export const avisoDoStatus = (status: Pedido['status']) => (status === 'andamento' ? 'Pedido em andamento.' : status === 'cancelado' ? 'Pedido cancelado.' : 'Resposta enviada.');

// ---------- nova solicitação ----------
export type Form = { tipo: string; titulo: string; descricao: string; inicio: string; fim: string; desejada: string };
export const tiposDoForm = (d: Resposta) => (d.tipos || []).filter((t) => t.formulario !== false).slice(0, 5);
export const nomeDoTipo = (t: Tipo) => `${t.nome} (resposta em ${pl(t.dias, 'dia útil', 'dias úteis')})`;
export const formNovo = (d: Resposta, tipo = ''): Form => ({ tipo: tiposDoForm(d).some((t) => t.id === tipo) ? tipo : tiposDoForm(d)[0]?.id || 'ferias', titulo: '', descricao: '', inicio: '', fim: '', desejada: '' });
export function problemaDoPedido(f: Form): string { if (!f.titulo.trim()) return 'Informe o assunto.'; if (f.tipo !== 'ferias') return ''; return !f.inicio ? 'Informe o primeiro dia.' : !f.fim ? 'Informe o último dia. Folga de um dia: repita a mesma data.' : f.fim < f.inicio ? 'O último dia vem depois do primeiro.' : ''; }
// RR-5: datas que já passaram são aceitas (pode ser um registro atrasado), mas a tela avisa antes de enviar.
export const avisoDoPedido = (f: Form, hoje: string) => (f.tipo === 'ferias' && f.inicio && f.inicio < hoje ? 'O primeiro dia já passou: o pedido entra como registro de uma folga que já aconteceu.' : f.tipo !== 'ferias' && f.desejada && f.desejada < hoje ? 'A data desejada já passou.' : '');
export const corpoDoPedido = (f: Form) => ({ acao: 'pedido_criar', tipo: f.tipo, titulo: f.titulo.trim(), descricao: f.descricao.trim(), inicio: f.tipo === 'ferias' ? f.inicio : null, fim: f.tipo === 'ferias' ? f.fim : null, data_desejada: f.tipo === 'ferias' ? null : f.desejada || null });
export const avisoDeEnviado = (d: Resposta, tipo: string) => { const t = (d.tipos || []).find((x) => x.id === tipo); return t ? `Pedido enviado ao RH. Resposta em até ${pl(t.dias, 'dia útil', 'dias úteis')}.` : 'Pedido enviado ao RH.'; };
export const mexeuNoPedido = (f: Form) => Boolean(f.titulo.trim() || f.descricao.trim() || f.inicio || f.fim || f.desejada);
// RR-19: fechar com pedido digitado pergunta antes.
export const PERGUNTA_DE_DESCARTAR = { titulo: 'Descartar o que você escreveu?', texto: 'O que foi preenchido ainda não foi enviado.', confirmar: 'Descartar', perigo: true };

// ---------- prazos (gestão) ----------
export const NOTA_DOS_PRAZOS = 'Conta de segunda a sexta (feriado conta como dia útil). Vale para os pedidos novos; quem já pediu mantém o prazo que recebeu.';
export const formDePrazos = (d: Resposta) => Object.fromEntries(tiposDoForm(d).map((t) => [t.id, String(d.prazos?.[t.id] ?? t.dias)]));
export function problemaDosPrazos(f: Record<string, string>, d: Resposta) { for (const t of tiposDoForm(d)) { const v = /^\d+$/.test((f[t.id] || '').trim()) ? Number(f[t.id]) : NaN; if (!(v >= 1 && v <= 30)) return `${t.nome}: use de 1 a 30 dias úteis.`; } return ''; }
export const corpoDosPrazos = (f: Record<string, string>) => ({ acao: 'prazos_rh', prazos: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Number(v.trim())])) });

// ---------- o próprio aniversário ----------
const DIAS_DO_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const aniversarioDe = (nascimento?: string | null) => ({ dia: nascimento ? String(Number(nascimento.slice(8, 10))) : '', mes: nascimento ? String(Number(nascimento.slice(5, 7))) : '', ano: nascimento ? nascimento.slice(0, 4) : '' });
// Devolve a data a gravar, `null` para apagar, ou a recusa. Sem ano guardado grava o ano 2000 (só dia e mês aparecem).
export function nascimentoDoForm(dia: string, mes: string, ano: string): { valor: string | null } | { erro: string } { if (!dia && !mes) return { valor: null }; if (!dia || !mes) return { erro: 'Escolha o dia e o mês do aniversário.' };
  const d = Number(dia), m = Number(mes); return d > DIAS_DO_MES[m - 1] ? { erro: `${MESES[m - 1]} não tem dia ${d}.` } : { valor: `${ano || '2000'}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` }; }
// RR-21: apagar o aniversário pergunta antes.
export const PERGUNTA_DE_APAGAR_ANIVERSARIO = { titulo: 'Apagar o seu aniversário?', texto: 'Ele sai do calendário do time.', confirmar: 'Apagar', perigo: true };
export const meuAniversario = (d: Resposta) => { const n = d.meuPerfil?.nascimento; return n ? `${dm(n)} · alterar` : 'cadastrar dia e mês'; };

// ---------- o calendário ----------
// RR-2: a lista é só dos feriados nacionais de data fixa e da Sexta-feira Santa, e a tela diz isso (sem Carnaval,
// Corpus Christi nem feriados da Bahia e do município).
const FIXOS: Record<string, string> = { '01-01': 'Confraternização', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho', '09-07': 'Independência', '10-12': 'Aparecida', '11-02': 'Finados', '11-15': 'República', '11-20': 'Consc. Negra', '12-25': 'Natal' };
function pascoa(ano: number) { const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1; return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`; }
export function feriadosDoMes(mes: string): Record<string, string> { const f: Record<string, string> = {}; for (const [k, nome] of Object.entries(FIXOS)) if (k.slice(0, 2) === mes.slice(5, 7)) f[`${mes}-${k.slice(3)}`] = nome; const sexta = mais(pascoa(Number(mes.slice(0, 4))), -2); if (sexta.slice(0, 7) === mes) f[sexta] = 'Sexta Santa'; return f; }
export type Evento = { tipo: 'aniv' | 'ferias' | 'pend'; nome: string; frase: string };
export function eventosDoMes(d: Resposta, mes: string): Record<string, Evento[]> { const e: Record<string, Evento[]> = {}, fimDoMes = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate(), por = (dia: string, x: Evento) => { (e[dia] ||= []).push(x); };
  for (const a of d.aniversarios || []) if (a.dia.slice(0, 2) === mes.slice(5, 7)) por(`${mes}-${String(Math.min(Number(a.dia.slice(3)), fimDoMes)).padStart(2, '0')}`, { tipo: 'aniv', nome: primeiro(a.nome), frase: `aniversário de ${a.nome}` });
  const intervalo = (inicio: string, fim: string, x: Evento) => { for (let dia = inicio < `${mes}-01` ? `${mes}-01` : inicio; dia <= fim && dia.slice(0, 7) === mes; dia = mais(dia, 1)) por(dia, x); };
  for (const f of d.ferias || []) intervalo(f.inicio, f.fim, { tipo: 'ferias', nome: primeiro(f.nome), frase: `${f.nome} de férias ou folga` });
  for (const p of d.pedidos || []) if (p.tipo === 'ferias' && aberto(p) && p.inicio) intervalo(p.inicio, p.fim || p.inicio, { tipo: 'pend', nome: primeiro(p.pessoa_nome), frase: `${p.pessoa_nome || 'Alguém'} pediu férias ou folga e espera resposta` });
  return e; }
export const DIAS_DA_SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
export function grade(d: Resposta, mes: string) { const fer = feriadosDoMes(mes), ev = eventosDoMes(d, mes), n = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate(), antes = (new Date(`${mes}-01T12:00:00Z`).getUTCDay() + 6) % 7;
  const cel = Array.from({ length: n }, (_, i) => { const dia = `${mes}-${String(i + 1).padStart(2, '0')}`, e = ev[dia] || [], frases = [fer[dia] ? `feriado: ${fer[dia]}` : '', ...e.map((x) => x.frase)].filter(Boolean);
    return { dia, numero: i + 1, hoje: dia === d.hoje, feriado: fer[dia] || '', eventos: e.slice(0, 2), mais: Math.max(0, e.length - 2), rotulo: `${i + 1} de ${mesDe(mes)}${dia === d.hoje ? ', hoje' : ''}${frases.length ? `: ${frases.join('; ')}` : ''}` }; });
  return { vazias: antes, dias: cel, feriados: Object.keys(fer).length }; }
// RR-14: o resumo diz quantos ficaram de fora, e folga de um dia sai como "de folga dia X". RR-13: aviso de que
// férias terminadas há mais de um mês não aparecem.
export function resumoDoCalendario(d: Resposta, mes: string, hoje: string) { const an = (d.aniversarios || []).filter((a) => a.dia.slice(0, 2) === mes.slice(5, 7)), fe = (d.ferias || []).filter((f) => f.inicio.slice(0, 7) <= mes && f.fim.slice(0, 7) >= mes), fer = Object.keys(feriadosDoMes(mes)).length, corta = <T,>(l: T[], f: (x: T) => string) => [...l.slice(0, 3).map(f), ...(l.length > 3 ? [`e mais ${l.length - 3}`] : [])];
  const linhas = [...corta(an, (a) => `${primeiro(a.nome)} faz aniversário dia ${Number(a.dia.slice(3))}`), ...corta(fe, (f) => (f.inicio === f.fim ? `${primeiro(f.nome)} de folga dia ${dm(f.inicio)}` : `${primeiro(f.nome)} de férias ${dm(f.inicio)} a ${dm(f.fim)}`))];
  return { linhas, vazio: linhas.length ? '' : `Nenhum aniversário, férias ou folga cadastrados em ${mesDe(mes)}.${fer ? ` ${fer === 1 ? 'O feriado nacional já aparece' : `Os ${fer} feriados nacionais já aparecem`}.` : ''}`, antigo: mes < mais(hoje, -31).slice(0, 7) ? 'Férias e folgas que terminaram há mais de um mês não aparecem aqui.' : '' }; }
export const LEGENDA: [Evento['tipo'], string][] = [['aniv', 'aniversário'], ['ferias', 'férias ou folga'], ['pend', 'espera resposta']];
