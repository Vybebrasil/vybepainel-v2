// A TELA REUNIÕES (rota `reunioes`; inventário v3/inventario/clientes-ficha.md §7.7): as reuniões de todos os clientes
// ativos numa lista só — as de hoje em diante primeiro, depois as feitas — com o que falta (ata, demandas sugeridas, a
// próxima reunião de cada cliente). As contas de uma reunião estão em regras/reunioes.ts.
import { pl } from './clientes.ts';
import { pendentes, nomeDoTipo, TIPOS_PADRAO, type Dados, type Reuniao } from './reunioes.ts';

export type DoCliente = Dados & { ok?: boolean; error?: string };
export type Resposta = { clientes?: Record<string, DoCliente>; tipos?: Record<string, string> };
export type Cliente = { id: string; nome: string; proxima?: string };
export type Linha = { r: Reuniao; clienteId: string; cliente: string; pode: boolean };

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'], DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const data = (iso: string) => new Date(`${iso}T12:00:00`), ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const somar = (iso: string, n: number) => { const d = data(iso); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const diasEntre = (a: string, b: string) => Math.round((data(b).getTime() - data(a).getTime()) / 864e5);
const semAcento = (v: unknown) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// A semana vai de segunda a domingo.
export const semanaDe = (hoje: string): [string, string] => { const seg = somar(hoje, -((data(hoje).getDay() + 6) % 7)); return [seg, somar(seg, 6)]; };
export const naSemana = (iso: string, hoje: string) => { const [a, b] = semanaDe(hoje); return iso >= a && iso <= b; };
export const mesDe = (hoje: string) => MESES[Number(hoje.slice(5, 7)) - 1];

// Todas as reuniões dos clientes ativos, cada uma com o cliente e se a pessoa pode mexer nela.
export const juntar = (resp: Resposta | undefined, clientes: Cliente[]): Linha[] => clientes.flatMap((c) => { const d = resp?.clientes?.[c.id]; return (d?.reunioes || []).map((r) => ({ r, clienteId: c.id, cliente: c.nome, pode: Boolean(d?.pode) })); });
// As de hoje em diante (a mais próxima primeiro), depois as passadas (a mais recente primeiro).
export const ordenar = (l: Linha[], hoje: string) => [...l.filter((x) => x.r.data >= hoje).sort((a, b) => a.r.data.localeCompare(b.r.data) || a.cliente.localeCompare(b.cliente, 'pt-BR')), ...l.filter((x) => x.r.data < hoje).sort((a, b) => b.r.data.localeCompare(a.r.data) || a.cliente.localeCompare(b.cliente, 'pt-BR'))];
export const semAta = (x: Linha, hoje: string) => x.r.data <= hoje && !x.r.ata;
export type Recorte = 'todas' | 'semana' | 'semAta';
export type Filtro = { recorte: Recorte; tipo: string; busca: string };
export const FILTRO_INICIAL: Filtro = { recorte: 'todas', tipo: '', busca: '' };
export const filtrar = (l: Linha[], f: Filtro, hoje: string) => { const b = semAcento(f.busca); return ordenar(l, hoje).filter((x) => (!f.tipo || (x.r.tipo || 'rotina') === f.tipo) && (f.recorte === 'todas' || (f.recorte === 'semana' ? naSemana(x.r.data, hoje) : semAta(x, hoje))) && (!b || semAcento(`${x.cliente} ${x.r.titulo || ''}`).includes(b))); };
export const contagens = (l: Linha[], f: Filtro, hoje: string) => { const base = l.filter((x) => !f.tipo || (x.r.tipo || 'rotina') === f.tipo); return { todas: base.length, semana: base.filter((x) => naSemana(x.r.data, hoje)).length, semAta: base.filter((x) => semAta(x, hoje)).length }; };
// Mostra todas as futuras e completa até 12; o resto fica em "+ N reuniões anteriores" (a busca mostra tudo).
export function corte(lista: Linha[], hoje: string, inteira: boolean) { const futuras = lista.filter((x) => x.r.data >= hoje).length, n = inteira ? lista.length : Math.max(futuras, Math.min(lista.length, 12)); return { visiveis: lista.slice(0, n), resto: lista.length - n }; }
export const grupoDe = (x: Linha, hoje: string) => (x.r.data < hoje ? 'Feitas' : naSemana(x.r.data, hoje) ? 'Semana' : 'Depois');

export const quandoTxt = (iso: string, hoje: string) => { const n = diasEntre(hoje, iso); return n === 0 ? `hoje, ${ddmm(iso)}` : n === 1 ? `amanhã, ${ddmm(iso)}` : n > 1 && n < 7 ? `${DIAS_CURTOS[data(iso).getDay()]} ${ddmm(iso)}` : ddmm(iso); };
export const ataTxt = (x: Linha, hoje: string) => (x.r.data > hoje ? { texto: x.r.pauta ? 'com pauta' : 'pauta sugerida', tom: 'cinza' } : x.r.ata ? { texto: 'com ata', tom: 'pronto' } : { texto: `sem ata${x.r.sugestoes?.resumo ? ' · resumo pronto' : ''}`, tom: 'perigo' });
export const demandaTxt = (x: Linha) => { const p = pendentes(x.r).length, c = (x.r.sugestoes?.cadastradas || []).length; return p ? { texto: pl(p, 'sugerida', 'sugeridas'), pendentes: p } : { texto: c ? pl(c, 'demanda', 'demandas') : 'nenhuma', pendentes: 0 }; };
// O que aparece na linha aberta.
export function detalhe(x: Linha, hoje: string) {
  const r = x.r, dias = diasEntre(r.data, hoje), curto = (t?: string) => { const s = String(t || '').trim(); return s.length > 220 ? `${s.slice(0, 220)}…` : s; };
  return { pauta: curto(r.pauta) || 'Sem pauta escrita.', ata: r.ata ? curto(r.ata) : r.data > hoje ? 'depois da reunião' : `em branco ${dias <= 0 ? 'desde hoje' : `há ${pl(dias, 'dia', 'dias')}`}${r.gravacao ? (r.sugestoes?.resumo ? '; o resumo do VYBES está pronto' : '; o resumo ainda não chegou') : ''}`,
    gravacao: r.gravacao ? `na pasta Reuniões do cliente no Drive${r.transcricao ? ', já transcrita' : ''}` : 'não foi gravada', botao: !x.pode ? 'Abrir na ficha' : r.data <= hoje && !r.ata ? 'Escrever a ata' : 'Abrir a reunião' };
}

// A próxima reunião de cada cliente: a do cadastro ou uma reunião futura registrada.
export const semAProxima = (l: Linha[], clientes: Cliente[], hoje: string) => { const comFutura = new Set(l.filter((x) => x.r.data >= hoje).map((x) => x.clienteId)); return clientes.filter((c) => !comFutura.has(c.id) && !(c.proxima && c.proxima >= hoje)); };
export function frase(l: Linha[], clientes: Cliente[], hoje: string) {
  const d = data(hoje), marcadas = l.filter((x) => x.r.data >= hoje && naSemana(x.r.data, hoje)).length, sem = semAProxima(l, clientes, hoje).length;
  return `${DIAS[d.getDay()]}, ${d.getDate()} de ${mesDe(hoje)} · ${pl(marcadas, 'marcada na semana', 'marcadas na semana')} · ${pl(sem, 'cliente sem a próxima', 'clientes sem a próxima')}`;
}
const feitasNoMes = (l: Linha[], hoje: string) => l.filter((x) => x.r.data <= hoje && x.r.data.slice(0, 7) === hoje.slice(0, 7));
export const titulo = (l: Linha[], hoje: string) => `Reuniões · ${l.filter((x) => naSemana(x.r.data, hoje)).length} nesta semana, ${pl(feitasNoMes(l, hoje).length, 'feita', 'feitas')} em ${mesDe(hoje)}`;
export function deOlho(l: Linha[], hoje: string) { const f = feitasNoMes(l, hoje), s = f.filter((x) => !x.r.ata).length, sug = l.reduce((t, x) => t + pendentes(x.r).length, 0);
  return [`${pl(f.length, 'feita', 'feitas')} em ${mesDe(hoje)}${!f.length ? '' : s ? `, ${s} sem ata` : f.length === 1 ? ', com ata' : ', todas com ata'}`, `${pl(sug, 'demanda sugerida esperando', 'demandas sugeridas esperando')}`]; }

export type Laranja = { caso: 'sugeridas' | 'ata' | 'nenhuma' | 'marcar' | 'calmo'; rotulo: string; numero: string; titulo: string; apoio: string; botao: string; alvo?: Linha };
export function laranja(l: Linha[], clientes: Cliente[], hoje: string): Laranja {
  const comSug = ordenar(l, hoje).filter((x) => pendentes(x.r).length), nSug = comSug.reduce((t, x) => t + pendentes(x.r).length, 0), semA = l.filter((x) => semAta(x, hoje)).sort((a, b) => a.r.data.localeCompare(b.r.data)), sem = semAProxima(l, clientes, hoje), mes = feitasNoMes(l, hoje).length;
  if (nSug) return { caso: 'sugeridas', rotulo: 'do VYBES', numero: String(nSug), titulo: nSug === 1 ? 'demanda sugerida espera seu ok' : 'demandas sugeridas esperam seu ok', apoio: `${comSug.length === 1 ? `Saíram da reunião de ${comSug[0].cliente}` : `Saíram de ${comSug.length} reuniões`}. Confira antes de virar demanda.`, botao: nSug === 1 ? 'Ver a demanda' : `Ver as ${nSug}`, alvo: comSug[0] };
  if (semA.length) { const a = semA[0], dias = diasEntre(a.r.data, hoje); return { caso: 'ata', rotulo: 'falta a ata', numero: String(semA.length), titulo: semA.length === 1 ? 'reunião feita sem ata' : 'reuniões feitas sem ata', apoio: `A mais antiga é a de ${a.cliente}, ${dias <= 0 ? 'de hoje' : `há ${pl(dias, 'dia', 'dias')}`}.${a.r.sugestoes?.resumo ? ' O resumo do VYBES está pronto.' : ''}`, botao: semA.length === 1 ? 'Ver a reunião' : `Ver as ${semA.length}`, alvo: a }; }
  if (!l.length) return { caso: 'nenhuma', rotulo: 'nenhuma reunião', numero: '0', titulo: 'reuniões registradas', apoio: 'Marque a primeira: a pauta vem sugerida com o que o sistema sabe do cliente.', botao: 'Marcar a primeira' };
  if (sem.length) { const tem = clientes.length - sem.length; return { caso: 'marcar', rotulo: 'falta marcar', numero: String(sem.length), titulo: sem.length === 1 ? 'cliente sem a próxima reunião' : 'clientes sem a próxima reunião', apoio: `${mes ? `${mes === 1 ? `A de ${mesDe(hoje)} tem ata` : `As ${mes} de ${mesDe(hoje)} têm ata`}. ` : ''}${tem ? `${tem === 1 ? '1 cliente já tem' : `${tem} clientes já têm`} a próxima marcada.` : 'Nenhum cliente tem a próxima marcada.'}`, botao: 'Nova reunião' }; }
  return { caso: 'calmo', rotulo: '', numero: '', titulo: 'Todas as feitas têm ata e todo cliente tem a próxima.', apoio: `${pl(l.filter((x) => naSemana(x.r.data, hoje)).length, 'reunião', 'reuniões')} esta semana.`, botao: '' };
}
// As barras por tipo, no mês.
export function tiposDoMes(l: Linha[], resp: Resposta | undefined, hoje: string) {
  const doMes = l.filter((x) => x.r.data.slice(0, 7) === hoje.slice(0, 7)), nomes = resp?.tipos || TIPOS_PADRAO, linhas = Object.keys(nomes).map((k) => ({ tipo: k, nome: nomeDoTipo({ tipos: nomes }, k), n: doMes.filter((x) => (x.r.tipo || 'rotina') === k).length })).filter((x) => x.n), maior = Math.max(1, ...linhas.map((x) => x.n));
  return linhas.sort((a, b) => b.n - a.n).map((x) => ({ ...x, pct: Math.round((x.n / maior) * 100) }));
}
export const vazio = (l: Linha[], _f: Filtro): [string, string] => (!l.length ? ['Nenhuma reunião ainda.', 'A pauta vem sugerida com o que o sistema sabe do cliente; a gravação vai para o Drive.'] : ['Nenhuma reunião com esse filtro.', '']);
// O pedido de leitura: até 200 clientes por vez.
export const lotes = (ids: string[], tamanho = 200) => { const l: string[][] = []; for (let k = 0; k < ids.length; k += tamanho) l.push(ids.slice(k, k + tamanho)); return l; };
