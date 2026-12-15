// CONTRATOS (rota `contratos`; inventário v3/inventario/carteira.md §7): o valor, o início e a renovação de cada cliente
// ativo. As contas (renovação em 30 dias, vencida, tempo de casa, LTV, série mês a mês) são as oficiais, de
// vybe-carteira-saude.js; aqui fica o que a tela faz com elas. Valores só para quem vê dinheiro (o servidor nem manda).
import { pl } from './clientes.ts';
import { motorDaSaude, type LinhaDeContrato, type MesDaSerie, type QuadroDeContratos } from './saude.ts';

export type Linha = LinhaDeContrato;
export type DaCarteira = { clientes?: unknown; contratos?: { disponivel?: boolean; lista?: unknown; migracao?: string } | null; pode?: { contratos?: boolean; ver_dinheiro?: boolean }; opcoes?: { contrato_status?: string[] } };
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesCurto = (iso: string) => MES_CURTO[Number(iso.slice(5, 7)) - 1] || '', mesAA = (iso?: string | null) => (iso ? `${mesCurto(iso)} ${iso.slice(2, 4)}` : ''), diaMes = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
export const reais = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;
const mesesTxt = (m: number | null | undefined) => (m == null ? 'sem data' : m < 1 ? 'menos de 1 mês' : m === 1 ? '1 mês' : `${String(m).replace('.', ',')} meses`);
const semAcento = (v: unknown) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const NOME_DO_STATUS: Record<string, string> = { ativo: 'Ativo', negociando: 'Negociando', aviso_previo: 'Aviso prévio', encerrado: 'Encerrado' };

export function quadro(d: DaCarteira | undefined, hoje: string, tipo = 'mensal', mes = hoje.slice(0, 7)): QuadroDeContratos | null {
  const S = motorDaSaude(); if (!S || !Array.isArray(d?.clientes)) return null;
  try { return S.contratos({ clientes: d!.clientes, contratos: Array.isArray(d!.contratos?.lista) ? d!.contratos!.lista : [], hoje, tipo: tipo === 'anual' ? 'anual' : 'mensal', mes }); } catch (e) { console.warn('Contratos: a conta não fechou.', e); return null; }
}
// Agora: a renovação venceu ou chega em 30 dias. Depois: tem contrato. Falta: sem contrato registrado.
export type Grupo = 'agora' | 'depois' | 'falta';
export const grupoDe = (l: Linha): Grupo => (!l.temContrato ? 'falta' : l.status !== 'encerrado' && (l.vencida || l.emBreve) ? 'agora' : 'depois');
export const NOME_DO_GRUPO: Record<Grupo, string> = { agora: 'Agora', depois: 'Depois', falta: 'Falta' };
export type Recorte = 'todos' | 'em30' | 'sem';
export type Ordem = 'renovacao' | 'valor' | 'nome';
export type Filtro = { recorte: Recorte; ordem: Ordem; busca: string };
export const FILTRO_INICIAL: Filtro = { recorte: 'todos', ordem: 'renovacao', busca: '' };
export const NOME_DA_ORDEM: Record<Ordem, string> = { renovacao: 'a renovação mais próxima primeiro', valor: 'o maior valor primeiro', nome: 'de A a Z' };
const noRecorte = (l: Linha, r: Recorte) => (r === 'todos' ? true : r === 'sem' ? !l.temContrato : grupoDe(l) === 'agora');
export function lista(Q: QuadroDeContratos, f: Filtro): Linha[] {
  const b = semAcento(f.busca.slice(0, 60)), l = Q.linhas.filter((x) => noRecorte(x, f.recorte) && (!b || semAcento(x.nome).includes(b))), peso: Record<Grupo, number> = { agora: 0, depois: 1, falta: 2 }, nome = (a: Linha, c: Linha) => a.nome.localeCompare(c.nome, 'pt-BR');
  return f.ordem === 'nome' ? [...l].sort(nome) : f.ordem === 'valor' ? [...l].sort((a, c) => (c.valor ?? -1) - (a.valor ?? -1) || nome(a, c)) : [...l].sort((a, c) => peso[grupoDe(a)] - peso[grupoDe(c)] || String(a.renovacao || '9999').localeCompare(String(c.renovacao || '9999')) || nome(a, c));
}
export const contagens = (Q: QuadroDeContratos) => ({ todos: Q.linhas.length, em30: Q.linhas.filter((l) => grupoDe(l) === 'agora').length, sem: Q.linhas.filter((l) => !l.temContrato).length });
export const nomeDoRecorte = (Q: QuadroDeContratos): Record<Recorte, string> => ({ todos: 'Todos', em30: Q.vencidas.length ? 'Vencidas e em 30 dias' : 'Renovam em 30 dias', sem: 'Sem contrato' });
export const titulo = (n: number, f: Filtro) => `${pl(n, 'cliente ativo', 'clientes ativos')} · ${NOME_DA_ORDEM[f.ordem]}`;
export function frase(Q: QuadroDeContratos | null, dinheiro: boolean): string {
  if (!Q) return 'valor, início e renovação de cada cliente ativo';
  const com = Q.linhas.filter((l) => l.temContrato).length, em30 = Q.linhas.filter((l) => l.temContrato && l.status !== 'encerrado' && l.emBreve && !l.vencida).length;
  return [`${dinheiro ? 'valor, início' : 'início'} e renovação`, `${com} com contrato`, em30 ? `${em30} ${em30 === 1 ? 'renova' : 'renovam'} em 30 dias` : 'nenhuma renovação em 30 dias'].join(' · ');
}

// Os doze meses da régua, a partir do mês de hoje, com a letra do mês em que o contrato renova.
export function regua(l: Linha, hoje: string) {
  const [a, m] = hoje.slice(0, 7).split('-').map(Number), meses = Array.from({ length: 12 }, (_, k) => { const d = new Date(Date.UTC(a, m - 1 + k, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; });
  const alvo = l.temContrato && l.status !== 'encerrado' && l.renovacao ? (l.vencida ? meses[0] : l.renovacao.slice(0, 7)) : '';
  return meses.map((ym) => (ym === alvo ? { letra: mesCurto(`${ym}-01`)[0], tom: l.vencida || l.emBreve ? 'perigo' : 'tinta' } : null));
}
export const cabecaDaRegua = (hoje: string) => { const [a, m] = hoje.slice(0, 7).split('-').map(Number), fim = new Date(Date.UTC(a, m - 1 + 11, 1)); return `${mesAA(hoje)} até ${mesAA(`${fim.getUTCFullYear()}-${String(fim.getUTCMonth() + 1).padStart(2, '0')}-01`)}`; };
export function renova(l: Linha, pode: boolean): { texto: string; tom: string } {
  if (!l.temContrato) return { texto: pode ? 'Registrar' : 'sem contrato', tom: pode ? 'tinta' : 'cinza' };
  if (l.status === 'encerrado') return { texto: 'encerrado', tom: 'cinza' };
  if (l.vencida) return { texto: `venceu ${diaMes(l.renovacao)}`, tom: 'perigo' };
  if (l.emBreve) return { texto: diaMes(l.renovacao), tom: 'ajuste' };
  return l.renovacao ? { texto: `${mesCurto(l.renovacao)} de ${l.renovacao.slice(2, 4)}`, tom: '' } : { texto: 'sem data', tom: 'cinza' };
}
const mesesEntre = (a: string, b: string) => Math.max(0, (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)));
// Quanto do contrato já passou: "X de N meses".
export function trilha(l: Linha, hoje: string): string {
  if (!l.temContrato) return 'sem contrato'; if (l.status === 'encerrado') return 'contrato encerrado';
  if (!l.inicio || !l.renovacao) return l.renovacao ? `renova em ${diaMes(l.renovacao)}/${l.renovacao.slice(2, 4)}` : 'sem renovação marcada';
  const total = Math.max(1, mesesEntre(l.inicio, l.renovacao)), passou = l.vencida ? total : hoje < l.inicio ? 0 : Math.min(total, mesesEntre(l.inicio, hoje));
  return `${passou} de ${pl(total, 'mês', 'meses')}`;
}
export function detalhe(l: Linha, hoje: string, dinheiro: boolean): string[] {
  const ini = l.inicio ? `Início em ${MES[Number(l.inicio.slice(5, 7)) - 1]} de ${l.inicio.slice(0, 4)}` : 'Sem data de início', ren = l.renovacao ? `renovação em ${diaMes(l.renovacao)}${l.renovacao.slice(0, 4) !== hoje.slice(0, 4) ? `/${l.renovacao.slice(2, 4)}` : ''}` : 'sem renovação marcada';
  return [l.temContrato ? [ini, ren, NOME_DO_STATUS[String(l.status)] || 'Ativo', trilha(l, hoje)].join(' · ') : 'Sem contrato registrado',
    [dinheiro ? (l.valor != null ? `${reais(l.valor)} por mês${l.valorDoCadastro ? ' (do cadastro)' : ''}` : 'sem valor mensal') : '', l.mesesLtv != null ? `na casa há ${mesesTxt(l.mesesLtv)}` : 'sem data de entrada', dinheiro && l.receitaLtv != null ? `LTV estimado ${reais(l.receitaLtv)}` : ''].filter(Boolean).join(' · '), ...(l.observacao ? [`“${l.observacao}”`] : [])];
}
export const desde = (l: Linha) => mesAA(l.entrada) || 'sem data';
export function deOlho(Q: QuadroDeContratos, dinheiro: boolean) {
  const com = Q.linhas.filter((l) => l.temContrato).length;
  return [dinheiro ? `${reais(Q.receita || 0)} em contratos, por mês` : '', dinheiro && Q.ticketMedio != null ? `${reais(Q.ticketMedio)} ticket` : `${com} com contrato`, Q.ltvMedio != null ? `${pl(Math.round(Q.ltvMedio), 'mês', 'meses')} tempo de casa` : ''].filter(Boolean);
}

export type Laranja = { caso: 'vazio' | 'renovacao' | 'sem' | 'emDia'; rotulo: string; numero: string; titulo: string; apoio: string; abrir?: string; ver?: string; recorte?: Recorte };
export function laranja(Q: QuadroDeContratos, dinheiro: boolean): Laranja {
  const agora = Q.linhas.filter((l) => grupoDe(l) === 'agora').sort((a, b) => String(a.renovacao).localeCompare(String(b.renovacao))), venc = agora.filter((l) => l.vencida), sem = Q.linhas.filter((l) => !l.temContrato), com = Q.linhas.filter((l) => l.temContrato).length;
  if (!Q.linhas.length) return { caso: 'vazio', rotulo: 'contratos', numero: '', titulo: 'Nenhum cliente ativo no cadastro', apoio: 'Quem entra no cadastro como ativo aparece aqui.' };
  if (agora.length) { const soma = agora.reduce((t, l) => t + (l.valor || 0), 0), nomes = agora.slice(0, 2).map((l) => `${l.nome} ${l.vencida ? 'venceu em' : 'em'} ${diaMes(l.renovacao)}`).join(' e '), mais = agora.length > 2 ? ` e mais ${agora.length - 2}` : '';
    return { caso: 'renovacao', rotulo: venc.length ? 'renovação vencida' : 'renovação chegando', numero: String(agora.length), titulo: venc.length === agora.length ? (agora.length === 1 ? 'renovação vencida' : 'renovações vencidas') : !venc.length ? (agora.length === 1 ? 'contrato renova em 30 dias' : 'contratos renovam em 30 dias') : 'contratos venceram ou renovam em 30 dias',
      apoio: `${nomes}${mais}${dinheiro && soma ? `: ${reais(soma)} por mês` : ''}.`, abrir: agora[0].id, ver: agora.length > 1 ? `Ver os ${agora.length}` : '', recorte: 'em30' }; }
  if (sem.length) return { caso: 'sem', rotulo: 'sem contrato', numero: String(sem.length), titulo: sem.length === 1 ? 'cliente ativo sem contrato' : 'clientes ativos sem contrato', apoio: `${sem.slice(0, 3).map((l) => l.nome).join(', ')}${sem.length > 3 ? ` e mais ${sem.length - 3}` : ''}. Nenhuma renovação em 30 dias.`, ver: sem.length === 1 ? 'Ver quem' : `Ver os ${sem.length}`, recorte: 'sem' };
  return { caso: 'emDia', rotulo: 'contratos em dia', numero: '', titulo: dinheiro ? `${reais(Q.receita || 0)} por mês em ${pl(com, 'contrato', 'contratos')}` : `${pl(com, 'contrato', 'contratos')} em dia`, apoio: 'Nenhuma renovação nos próximos 30 dias.' };
}

// ── mês a mês ──
export type Serie = 'ativos' | 'novos' | 'ltv' | 'ticket';
export const NOME_DA_SERIE: Record<Serie, string> = { ativos: 'Ativos', novos: 'Novos', ltv: 'LTV', ticket: 'Ticket' };
export function mesAMes(d: DaCarteira | undefined, hoje: string): MesDaSerie[] { const S = motorDaSaude(); if (!S || !Array.isArray(d?.clientes)) return []; try { return S.serieMensal({ clientes: d!.clientes, contratos: Array.isArray(d!.contratos?.lista) ? d!.contratos!.lista : [], hoje, meses: 12 }).meses; } catch { return []; } }
export const valoresDa = (meses: MesDaSerie[], s: Serie) => meses.map((m) => (s === 'ativos' ? m.ativos : s === 'novos' ? m.novos : s === 'ltv' ? m.ltvMedio ?? 0 : m.ticketMedio ?? 0));
export function resumoDaSerie(meses: MesDaSerie[], s: Serie) {
  const v = valoresDa(meses, s), ult = v[v.length - 1] ?? 0, texto = s === 'ticket' ? reais(ult) : s === 'ltv' ? mesesTxt(Math.round(ult * 10) / 10) : String(ult);
  const dif = s === 'ativos' ? ult - (v[0] ?? 0) : s === 'novos' ? v.reduce((t, n) => t + n, 0) : null;
  return { titulo: `Mês a mês · ${NOME_DA_SERIE[s].toLowerCase()}, ${pl(meses.length, 'mês', 'meses')}`, ultimo: texto, apoio: dif == null ? '' : s === 'ativos' ? `${dif >= 0 ? '+' : ''}${dif} em ${pl(meses.length, 'mês', 'meses')}` : `${dif} em ${pl(meses.length, 'mês', 'meses')}` };
}

// ── o formulário do contrato ──
export type Form = { cliente_id: string; valor_mensal: string; inicio: string; renovacao: string; status: string; observacao: string };
export const formDe = (l: Linha): Form => ({ cliente_id: String(l.id), valor_mensal: l.valor == null ? '' : String(l.valor), inicio: l.inicio || '', renovacao: l.renovacao || '', status: l.status || 'ativo', observacao: l.observacao || '' });
export function recusa(f: Form): string {
  const v = f.valor_mensal.trim().replace(',', '.');
  if (v && !(Number(v) >= 0 && Number(v) <= 10_000_000)) return 'Valor mensal: um número de 0 a 10.000.000.';
  if (f.inicio && f.renovacao && f.renovacao < f.inicio) return 'A renovação não pode ser antes do início.';
  return '';
}
export const corpo = (f: Form) => ({ acao: 'contrato_salvar', cliente_id: f.cliente_id, valor_mensal: f.valor_mensal.trim().replace(',', '.'), inicio: f.inicio, renovacao: f.renovacao, status: f.status, observacao: f.observacao.trim() });
// Quem entra em "Registrar contrato": primeiro os sem contrato, depois os outros, por nome.
export const candidatos = (Q: QuadroDeContratos) => [...Q.linhas].sort((a, b) => Number(Boolean(a.temContrato)) - Number(Boolean(b.temContrato)) || a.nome.localeCompare(b.nome, 'pt-BR'));
export const AJUDA = ['Cada cliente ativo aparece com o valor mensal, desde quando está na casa e quando o contrato renova. "Agora" junta quem venceu ou renova em até 30 dias; a régua mostra os próximos 12 meses com a letra do mês da renovação.',
  'Tempo de casa conta da entrada (início do contrato, entrada no cadastro ou primeiro registro) até hoje; o LTV estimado é o valor mensal vezes esses meses.',
  'O mês a mês conta quem estava ativo no fim de cada mês, quem entrou nele, o tempo de casa médio e o valor médio por contrato.',
  'É só o registro do contrato, sem assinatura eletrônica. Valor e contrato só os donos alteram.'];
