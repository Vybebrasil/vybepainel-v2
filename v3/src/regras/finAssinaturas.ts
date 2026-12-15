// FINANÇAS › ASSINATURAS (rota `fin_assinaturas`; inventário v3/inventario/financas-clientes-pessoas-assinaturas.md
// §9 e §10): os gastos fixos da categoria "Ferramentas e assinaturas". Quem diz se cada uma foi paga no mês é o motor
// oficial (X.analisarFixos, pelo extrato e pela fatura do cartão). Acidentes corrigidos (FA-n) marcados no ponto.
import { pl } from './clientes.ts';
import { X } from './financeiroOficial.ts';
import { dataCurta, mesesParaEscolher, mil, nomeMes, rs, soMes } from './finHoje.ts';
import { comSinal } from './finMovimento.ts';
import { num } from './pacotes.ts';

export type Fixo = { id: string; nome: string; categoria: string; valor: number; dia: number; forma?: string; contem?: string; inicio?: string; fim?: string; ativo?: boolean; observacao?: string };
type Achado = { onde: 'extrato' | 'cartao'; id?: string; data?: string; valor: number; status?: string; ligado?: boolean };
type Linha = Fixo & { achado: Achado | null; diferenca: number | null };
type ItemDoCartao = { id: string; fatura: string; data?: string; descricao: string; valor: number; categoria?: string };
type T = { id: string; banco: { data: string; historico: string; valor: number }; real: { fixo_id?: string | null; quem?: string } };
export type Dados = { hoje?: string; fixos?: Fixo[]; transacoes?: object[]; cartao?: { itens?: ItemDoCartao[] } };

const CAT = 'ferramentas', FORMAS: Record<string, string> = { pix: 'Pix', boleto: 'Boleto', cartao: 'Cartão', debito: 'Débito automático' };
export const FORMAS_DA_ASSINATURA = Object.entries(FORMAS);
const soma = (l: number[]) => Math.round(l.reduce((s, v) => s + (Number(v) || 0), 0) * 100) / 100, semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ehMes = (m?: string) => /^\d{4}-\d{2}$/.test(m || ''), dd = (n: number) => String(n).padStart(2, '0');
// G-4: mês de outro ano aparece com o ano.
const mesCom = (d: Dados, m: string) => (m.slice(0, 4) === (d.hoje || '').slice(0, 4) ? soMes(m) : nomeMes(m));
const vigente = (f: Fixo, mes: string) => f.ativo !== false && (!f.inicio || f.inicio <= mes) && (!f.fim || f.fim >= mes);
// FA-1: o vencimento é o dia cadastrado (30 ou 31 em mês curto = último dia), não um teto no dia 28.
const venceEm = (mes: string, dia: number) => { const ult = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate(); return `${mes}-${dd(Math.min(Math.max(1, dia || 1), ult))}`; };
// FA-2: só conta como paga a que foi achada e não está marcada "não pago" ou "em aberto".
const paga = (l: Linha) => Boolean(l.achado) && (!l.achado!.status || l.achado!.status === 'pago');

export function quadro(d: Dados, mes: string) {
  const todas = X.analisarFixos(d.fixos || [], d.transacoes || [], mes, d.cartao?.itens || []).fixos as unknown as Linha[];
  return { todas, ativas: todas.filter((f) => f.categoria === CAT).sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome, 'pt-BR')), paradas: (d.fixos || []).filter((f) => f.categoria === CAT && !vigente(f, mes)) };
}
export const assinaturaDe = (d: Dados, id: string) => (d.fixos || []).find((f) => f.id === id && f.categoria === CAT) || null;
export const frase = (d: Dados, mes: string) => { const q = quadro(d, mes); return `programas e softwares em ${nomeMes(mes)} · ${pl(q.ativas.length, 'ativa', 'ativas')}${q.paradas.length ? `, ${pl(q.paradas.length, 'parada', 'paradas')}` : ''}`; };

export function numeros(d: Dados, mes: string) {
  const { ativas } = quadro(d, mes), total = soma(ativas.map((f) => f.valor)), pagas = ativas.filter(paga), faltam = soma(ativas.filter((f) => !paga(f)).map((f) => f.valor)), dif = ativas.filter((f) => f.diferenca != null && Math.abs(f.diferenca) >= 0.01);
  return [{ id: 'mes', rotulo: 'Por mês', valor: rs(total), de: '', sub: pl(ativas.length, 'assinatura ativa', 'assinaturas ativas'), tom: '' }, { id: 'ano', rotulo: 'Por ano', valor: mil(total * 12), de: '', sub: 'se nada mudar', tom: '' },
    // FA-11: sem nenhuma assinatura não diz "todas pagas".
    { id: 'pagas', rotulo: `Pagas em ${mesCom(d, mes)}`, valor: String(pagas.length), de: `de ${ativas.length}`, sub: !ativas.length ? 'nenhuma cadastrada' : faltam > 0 ? `falta ${rs(faltam)}` : 'todas pagas', tom: '' },
    { id: 'dif', rotulo: 'Cobrou diferente', valor: String(dif.length), de: '', sub: dif.length ? `${comSinal(soma(dif.map((f) => f.diferenca!)))} no mês` : 'tudo no valor combinado', tom: dif.length ? 'alerta' : '' }];
}

function situacao(d: Dados, f: Linha, mes: string): { texto: string; tom: string } {
  const a = f.achado;
  if (a) { const aberto = a.status && a.status !== 'pago' ? (a.status === 'nao_pago' ? 'não pago' : 'em aberto') : '', dia = a.data ? dataCurta(a.data) : '';
    return a.onde === 'cartao' ? { texto: aberto ? `na fatura, ${aberto}` : `na fatura${dia ? ` · compra ${dia}` : ''}`, tom: aberto ? 'alerta' : 'pronto' } : { texto: aberto ? `lançado ${dia}, ${aberto}` : `pago ${dia}`, tom: aberto ? 'alerta' : 'pronto' }; }
  const v = venceEm(mes, f.dia), dia = Number(v.slice(8, 10));
  return (d.hoje || '') > v ? { texto: `venceu dia ${dia}`, tom: 'perigo' } : { texto: `vence dia ${dia}`, tom: '' };
}
// FA-3: a que ainda não começou não é "parada".
function parada(d: Dados, f: Fixo, mes: string): string { return f.ativo === false ? (f.fim ? `parada desde ${mesCom(d, f.fim)}` : 'parada') : f.inicio && f.inicio > mes ? `começa em ${mesCom(d, f.inicio)}` : f.fim && f.fim < mes ? `parada desde ${mesCom(d, f.fim)}` : 'parada'; }
const sub = (f: Fixo) => `${FORMAS[f.forma || ''] || 'Pix'} · dia ${f.dia || 1}`;
export function lista(d: Dados, mes: string) {
  const q = quadro(d, mes);
  return { cabecalho: ['Assinatura', `Em ${mesCom(d, mes)}`, 'Por mês', 'Por ano'],
    ativas: q.ativas.map((f) => ({ id: f.id, nome: f.nome, sub: sub(f), situacao: situacao(d, f, mes), valor: rs(f.valor), cobrou: f.diferenca != null && Math.abs(f.diferenca) >= 0.01 ? `cobrou ${rs(f.achado!.valor)}` : '', ano: mil(f.valor * 12) })),
    paradas: q.paradas.map((f) => ({ id: f.id, nome: f.nome, sub: sub(f), situacao: { texto: parada(d, f, mes), tom: 'cinza' }, valor: rs(f.valor), cobrou: '', ano: '—' })) };
}
export const PE_DA_LISTA = 'Paga quando aparece no extrato ou na fatura do cartão do mês. Toque numa assinatura para mudar valor, dia, forma ou parar.';
export const LISTA_VAZIA = 'Nenhuma assinatura cadastrada ainda. Cadastre os programas que a Vybe paga todo mês.';

// ---------- "Parece assinatura": o que saiu em Ferramentas no mês e não é de nenhuma cadastrada ----------
export type Sugestao = { chave: string; nome: string; valor: number; dia: number; forma: string; texto: string; valorTexto: string };
type Pedaco = { valor: number; categoria: string; quem?: string };
export function sugestoes(d: Dados, mes: string): Sugestao[] {
  const q = quadro(d, mes), nomes = [...q.ativas, ...q.paradas].map((f) => semAcento(f.contem || '')).filter(Boolean), temNome = (t: string) => nomes.some((n) => semAcento(t).includes(n));
  const usados = new Set(q.todas.map((f) => f.achado?.id).filter(Boolean)), doCartao = q.todas.filter((f) => f.achado?.onde === 'cartao').map((f) => `${f.achado!.data || ''}|${Math.abs(f.achado!.valor)}`);
  const sug = (chave: string, nome: string, valor: number, dia: number, forma: string): Sugestao => ({ chave, nome, valor, dia, forma, texto: `${FORMAS[forma]} · dia ${dia}`, valorTexto: rs(valor) });
  const extrato = (d.transacoes as T[] || []).filter((t) => t.banco.data.startsWith(mes) && !usados.has(t.id) && !t.real.fixo_id && !temNome(t.banco.historico))
    // FA-5: a forma vem do lançamento (boleto, débito), não é sempre Pix.
    .flatMap((t) => (X.pedacos(t) as unknown as Pedaco[]).map((p, k) => ({ p, k })).filter(({ p }) => p.valor < 0 && p.categoria === CAT).map(({ p, k }) => { const f = X.formaDe(t); return sug(`e:${t.id}:${k}`, p.quem || t.real.quem || t.banco.historico, Math.abs(p.valor), Number(t.banco.data.slice(8, 10)), f === 'boleto' ? 'boleto' : f === 'debito' || f === 'direto' ? 'debito' : 'pix'); }));
  // FA-4: item do cartão que já pagou uma assinatura (achado pelo valor) não volta como sugestão.
  const cartao = (d.cartao?.itens || []).filter((i) => i.fatura === mes && i.categoria === CAT && !temNome(i.descricao)).filter((i) => { const k = doCartao.indexOf(`${i.data || ''}|${Math.abs(Number(i.valor))}`); if (k < 0) return true; doCartao.splice(k, 1); return false; })
    .map((i) => sug(`c:${i.id}`, i.descricao, Math.abs(Number(i.valor)), Number((i.data || '').slice(8, 10)) || 1, 'cartao'));
  return [...extrato, ...cartao];
}
export const semSugestao = (d: Dados, mes: string) => `Nada em "Ferramentas e assinaturas" em ${mesCom(d, mes)} fora das cadastradas.`;

// ---------- o formulário ----------
export type Form = { nome: string; valor: string; dia: string; forma: string; contem: string; inicio: string; fim: string; observacao: string; ativo: boolean };
const virgula = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
export const NOVA: Form = { nome: '', valor: '', dia: '', forma: 'cartao', contem: '', inicio: '', fim: '', observacao: '', ativo: true };
export const formDe = (f: Fixo): Form => ({ nome: f.nome, valor: virgula(f.valor), dia: String(f.dia || ''), forma: FORMAS[f.forma || ''] ? f.forma! : 'pix', contem: f.contem || '', inicio: f.inicio || '', fim: f.fim || '', observacao: f.observacao || '', ativo: f.ativo !== false });
export const formDaSugestao = (s: Sugestao): Form => ({ ...NOVA, nome: s.nome.slice(0, 80), valor: virgula(s.valor), dia: String(s.dia), forma: s.forma, contem: s.nome.slice(0, 40) });
// FA-10: "Desde" e "Até" são listas de meses (o campo de mês não abre no Safari do Mac).
export const mesesDoForm = (d: Dados, atual = '') => { const l = mesesParaEscolher(d.hoje || ''); return (atual && !l.includes(atual) ? [atual, ...l] : l).map((m) => ({ mes: m, nome: nomeMes(m) })); };
// FA-6: os textos falam de assinatura, não de "gasto fixo".
export function recusa(f: Form): string {
  if (!f.nome.trim()) return 'Dê um nome à assinatura.'; if (f.nome.trim().length > 80) return 'Nome: máximo de 80 caracteres.'; if (!(num(f.valor) > 0)) return 'Informe o valor por mês.';
  if (f.dia.trim() && !(/^\d{1,2}$/.test(f.dia.trim()) && Number(f.dia) >= 1 && Number(f.dia) <= 31)) return 'O dia vai de 1 a 31.';
  if ((f.inicio && !ehMes(f.inicio)) || (f.fim && !ehMes(f.fim))) return 'Escolha os meses de "Desde" e "Até".'; if (f.inicio && f.fim && f.fim < f.inicio) return '"Até" não pode ser antes de "Desde".'; return '';
}
// FA-7: a categoria não muda por aqui (trocar tirava a assinatura da tela sem aviso); é sempre Ferramentas.
export const corpo = (f: Form, id?: string) => ({ acao: 'fixo_salvar', fixo: { ...(id ? { id } : {}), nome: f.nome.trim(), valor: num(f.valor), dia: Number(f.dia) || 1, categoria: CAT, forma: f.forma, contem: f.contem.trim(), inicio: f.inicio, fim: f.fim, observacao: f.observacao.trim().slice(0, 240), ativo: f.ativo } });
export const corpoDeApagar = (id: string) => ({ acao: 'fixo_remover', id });
export const corpoDeVolta = (f: Fixo) => ({ acao: 'fixo_salvar', fixo: f });
export const perguntaDeApagar = (f: Fixo) => ({ titulo: 'Apagar esta assinatura?', texto: `${f.nome} sai da lista, dos Fixos e do Previsto. Os lançamentos já feitos não mudam. Se ela só foi cancelada, prefira "parada": o histórico fica.`, confirmar: 'Apagar', perigo: true });
export const NOTAS = ['"No extrato" é o pedaço do nome que vem no extrato ou na fatura: é por ele que a tela acha o pagamento. Sem ele, vale o valor parecido (até 5%).', '"Por ano" é o valor × 12, sem olhar "Desde" e "Até".', 'Para mudar a categoria (deixar de ser assinatura), use Movimento › Fixos.'];
export const AJUDA = 'Só os quatro donos. Assinatura é um gasto fixo da categoria "Ferramentas e assinaturas": aparece também em Movimento › Fixos e no Previsto. Ninguém marca como paga: a tela acha o pagamento no extrato ou na fatura do cartão do mês, pelo "No extrato" ou pelo valor.';
