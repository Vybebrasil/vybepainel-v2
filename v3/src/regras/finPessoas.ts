// FINANÇAS › PESSOAS (rota `fin_pessoas`; inventário v3/inventario/financas-clientes-pessoas-assinaturas.md §6 a §8).
// A conta de cada pessoa (combinado × pago × vale) vem pronta do servidor em `contas_pessoas`; aqui fica só o que a
// tela mostra e o que cada formulário manda. Acidentes corrigidos (FP-n do inventário) estão marcados no ponto.
import { pl } from './clientes.ts';
import { X } from './financeiroOficial.ts';
import { dataCurta, mes3, mesesParaEscolher, mil, nomeMes, rs, soMes } from './finHoje.ts';
import { num } from './pacotes.ts';

export type MesP = { mes: string; combinado: number; pago: number; vale_do_mes: number; abatido: number; devolvido: number; a_pagar: number; falta_pagar: number; vale_acumulado: number; aberto?: boolean; desconto?: number; a_receber?: number; pago_nao_classificado?: number; freela?: number; reembolso?: number };
export type ItemP = { id: string; parte?: number; data: string; historico: string; mes: string; categoria: string; nome: string; valor: number; tipo?: string; origem?: string; conta?: boolean };
export type Proximo = { mes: string; combinado: number; desconto: number; a_receber: number; vale_depois: number };
export type Conta = { nome: string; pessoa_id: string; salario: { valor: number; desde?: string } | null; meses: MesP[]; vale: number; proximo: Proximo | null; a_pagar: number; itens: ItemP[]; apelidos?: string[]; duplicados?: { pessoa_id: string; nome: string }[] };
export type Ajuste = { id: string; pessoa_id: string; mes: string; tipo: string; valor: number; nota?: string };
export type Par = { ids: string[]; nomes: string[]; fica: string; sai: string; fica_nome: string; sai_nome: string; dados?: Record<string, { tem_login?: boolean; salario?: number; vales?: number; lancamentos?: number }>; bloqueio?: string };
export type Salario = { valor?: number; desde?: string; fora?: boolean };
export type Dados = { hoje?: string; transacoes?: object[]; pessoas?: { id: string; nome: string; apelidos?: string[] }[]; salarios?: Record<string, Salario>; vales?: Ajuste[]; contas_pessoas?: Conta[]; pessoas_duplicadas?: Par[];
  pessoas_extra?: { juntadas?: Record<string, { para: string; nome?: string; para_nome?: string }> } };

const ZERO = (mes: string, combinado = 0): MesP => ({ mes, combinado, pago: 0, vale_do_mes: 0, abatido: 0, devolvido: 0, a_pagar: 0, falta_pagar: 0, vale_acumulado: 0 });
const soma = (l: number[]) => Math.round(l.reduce((s, v) => s + (Number(v) || 0), 0) * 100) / 100, ehMes = (m?: string) => /^\d{4}-\d{2}$/.test(m || '');
const hojeMes = (d: Dados) => (d.hoje || '').slice(0, 7);
// G-4: o mês sem ano confunde janeiro de um ano com o de outro; fora do ano de hoje, o ano aparece.
export const mesCom = (d: Dados, m: string) => (m.slice(0, 4) === hojeMes(d).slice(0, 4) ? soMes(m) : nomeMes(m));
const mesCurto = (m: string) => `${mes3(m)}/${m.slice(2, 4)}`;
// A tabela do histórico cabe na lateral: valores sem o "R$".
const semRs = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const comVirgula = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });

export const contas = (d: Dados): Conta[] => d.contas_pessoas || [];
export const contaDe = (d: Dados, id: string) => contas(d).find((c) => String(c.pessoa_id) === id) || null;
const temCombinado = (c: Conta) => Number(c.salario?.valor) > 0;
const ehProLabore = (i: ItemP) => (i.tipo ? i.tipo === 'pro_labore' : ['pro_labore', 'retirada_socio'].includes(i.categoria));
// Sócio: sem combinado, com pró-labore, e tudo que conta contra o combinado é pró-labore ou não classificado.
// FP-9: freela e reembolso (fora do combinado) não tiram mais o sócio da faixa dele.
export const socio = (c: Conta) => !temCombinado(c) && c.itens.some(ehProLabore) && c.itens.filter((i) => i.conta !== false).every((i) => ehProLabore(i) || i.tipo === 'nao_classificado');
// FP-10: mês que não está na conta respeita o "desde" do combinado.
export const doMes = (c: Conta, mes: string): MesP => c.meses.find((m) => m.mes === mes) || ZERO(mes, temCombinado(c) && (!c.salario?.desde || c.salario.desde <= mes) ? Number(c.salario!.valor) : 0);
const recebeu = (m: MesP) => soma([m.pago, m.freela || 0, m.reembolso || 0]);

// ---------- gente que não é fixa ----------
type Pedaco = { id: string; parte?: number; data: string; valor: number; categoria: string; competencia?: string; status?: string; quem?: string; pessoa_nome?: string; descricao?: string };
type T = { id: string; banco: { historico: string; contraparte?: string }; real: { quem?: string; descricao?: string } };
export function freelas(d: Dados, mes: string) {
  const itens = (d.transacoes || []).flatMap((t) => (X.pedacos(t) as unknown as Pedaco[]).filter((p) => p.valor < 0 && p.categoria === 'freela' && (ehMes(p.competencia) ? p.competencia : p.data.slice(0, 7)) === mes).map((p) => { const x = t as T;
    return { chave: `${p.id}:${p.parte ?? ''}`, id: p.id, mes: p.data.slice(0, 7), data: p.data, nome: p.pessoa_nome || p.quem || x.real.quem || x.banco.contraparte || X.contraparte(x.banco.historico) || x.banco.historico, sub: [dataCurta(p.data), p.descricao || x.real.descricao || '', p.status && p.status !== 'pago' ? 'ainda não pago' : ''].filter(Boolean).join(' · '), v: Math.abs(p.valor), valor: rs(Math.abs(p.valor)) }; }))
    .sort((a, b) => b.data.localeCompare(a.data));
  return { itens, n: itens.length, total: soma(itens.map((i) => i.v)), titulo: `Gente que não é fixa · ${mesCom(d, mes)}` };
}
export const SEM_FREELA = 'Nenhum freela ou prestador neste mês. Entra aqui toda saída com a categoria "Freela / prestador": o Pix do extrato ou o que você lançar à mão.';

// ---------- os quatro números ----------
export function numeros(d: Dados, mes: string) {
  const eq = contas(d).filter((c) => !socio(c)), comb = soma(eq.map((c) => doMes(c, mes).combinado)), pago = soma(eq.map((c) => doMes(c, mes).pago)), vale = soma(contas(d).map((c) => c.vale)), f = freelas(d, mes);
  return [{ id: 'comb', rotulo: 'Combinado no mês', valor: mil(comb), sub: 'de quem tem combinado', tom: '' },
    // FP-12: pagamento a mais aparece como é (antes parava em 100%).
    { id: 'pago', rotulo: 'Já pago', valor: mil(pago), sub: comb ? `${Math.round((pago / comb) * 100)}% do combinado` : 'sem combinado informado', tom: '' },
    { id: 'vale', rotulo: 'Vale acumulado', valor: mil(vale), sub: 'o que as pessoas devem à Vybe', tom: vale > 0 ? 'roxo' : '' },
    { id: 'var', rotulo: 'Variáveis no mês', valor: mil(f.total), sub: f.n ? pl(f.n, 'pagamento a freela', 'pagamentos a freela') : 'nenhum freela neste mês', tom: '' }];
}
export const frase = (d: Dados, mes: string) => `combinado × o que cada pessoa recebeu em ${nomeMes(mes)} · ${pl(contas(d).length, 'pessoa', 'pessoas')}`;

// ---------- a lista ----------
export function daLista(d: Dados, c: Conta, mes: string) {
  const m = doMes(c, mes), s = socio(c), notas: { texto: string; tom: string }[] = [], falta = m.aberto ? m.falta_pagar : m.a_pagar;
  if (c.proximo && c.proximo.desconto > 0) notas.push({ tom: 'roxo', texto: `${mesCom(d, c.proximo.mes)}: recebe ${rs(c.proximo.a_receber)}` }); else if ((m.desconto || 0) > 0) notas.push({ tom: 'roxo', texto: `recebe ${rs(m.a_receber || 0)} este mês` });
  if (c.duplicados?.length) notas.push({ tom: 'alerta', texto: `possível duplicado de ${c.duplicados.map((x) => x.nome).join(', ')}` });
  if ((m.pago_nao_classificado || 0) > 0) notas.push({ tom: 'alerta', texto: `${rs(m.pago_nao_classificado!)} sem categoria de pessoa: confira` });
  if (falta > 0) notas.push({ tom: '', texto: `falta pagar ${rs(falta)}` });
  const topo = Math.max(m.combinado, m.pago, 1) * 1.15, n = c.itens.filter((i) => i.mes === mes).length;
  return { id: String(c.pessoa_id), nome: c.nome, iniciais: c.nome.trim().slice(0, 2).toUpperCase(), cor: s ? 's' : String([...c.nome].reduce((t, l) => t + l.charCodeAt(0), 0) % 4), socio: s, notas,
    trilho: s ? null : { ate: ((m.combinado ? Math.min(m.pago, m.combinado) : m.pago) / topo) * 100, passou: m.combinado ? (Math.max(0, m.pago - m.combinado) / topo) * 100 : 0, marca: m.combinado ? (m.combinado / topo) * 100 : null },
    retiradas: s ? `${pl(n, 'retirada', 'retiradas')} em ${mesCom(d, mes)}` : '', combinado: m.combinado ? rs(m.combinado) : '—', recebeu: rs(recebeu(m)), vale: c.vale > 0 ? rs(c.vale) : '—' };
}
export function lista(d: Dados, mes: string) { const l = contas(d); return { equipe: l.filter((c) => !socio(c)).map((c) => daLista(d, c, mes)), socios: l.filter(socio).map((c) => daLista(d, c, mes)) }; }
export const PE_DA_LISTA = 'Recebeu é só o mês escolhido; Vale é o acumulado de todos os meses (o que passou do combinado), não se soma ao recebido. Sem combinado não há vale. Toque numa pessoa para ver de onde vem cada valor.';
export const LISTA_VAZIA = 'Nenhum Pix atribuído ao time ainda. No Movimento, diga para quem foi cada um.';

// ---------- quem ainda não tem conta, quem saiu, quem foi juntado ----------
const juntadasDe = (d: Dados) => d.pessoas_extra?.juntadas || {};
export const semConta = (d: Dados) => (d.pessoas || []).filter((p) => !contaDe(d, String(p.id)) && !d.salarios?.[String(p.id)]?.fora && !juntadasDe(d)[String(p.id)]).map((p) => ({ id: String(p.id), nome: p.nome }));
export const foraDePessoas = (d: Dados) => (d.pessoas || []).filter((p) => d.salarios?.[String(p.id)]?.fora).map((p) => ({ id: String(p.id), nome: p.nome }));
export const juntadas = (d: Dados) => Object.entries(juntadasDe(d)).map(([de, j]) => ({ de, texto: `${j.nome || de} → ${j.para_nome || j.para}` }));
export const mesesParaDesde = (d: Dados, atual = '') => { const l = mesesParaEscolher(d.hoje || ''); return (atual && !l.includes(atual) ? [atual, ...l] : l).map((m) => ({ mes: m, nome: nomeMes(m) })); };

// ---------- a ficha ----------
const TIPO: Record<string, string> = { salario: 'salário', pro_labore: 'pró-labore', vale: 'vale', freela: 'freela', reembolso: 'reembolso', devolucao: 'devolução de vale', nao_classificado: 'não classificado' };
const ORIGEM: Record<string, string> = { manual: 'escolhida à mão', quem: 'pelo "Pago a"', extrato: 'pelo nome no extrato', apelido: 'pelo apelido' };
const NOME_DO_AJUSTE: Record<string, string> = { abater: 'abatido', descontar: 'desconto no salário (planejado)', devolveu: 'devolveu' };
const abertoDe = (c: Conta) => c.meses.find((m) => m.aberto) || null;
// Só estes dois meses entram na conta do desconto planejado (FP-6): o aberto e o seguinte.
export const mesesDoDesconto = (c: Conta) => [abertoDe(c)?.mes || '', c.proximo?.mes || ''].filter(Boolean);
export const alvoDoDesconto = (c: Conta) => { const a = abertoDe(c); return a && a.pago < a.combinado ? a.mes : c.proximo?.mes || a?.mes || ''; };
const combinadoEm = (c: Conta, mes: string) => (c.proximo?.mes === mes ? c.proximo.combinado : doMes(c, mes).combinado);
function resumoDaJuncao(x?: { tem_login?: boolean; salario?: number; vales?: number; lancamentos?: number }) {
  return [x?.tem_login ? 'entra no painel' : '', x?.salario ? 'tem combinado' : '', x?.vales ? pl(x.vales, 'vale', 'vales') : '', x?.lancamentos ? pl(x.lancamentos, 'lançamento ligado', 'lançamentos ligados') : ''].filter(Boolean).join(', ') || 'sem dados';
}
function blocoDoSalario(d: Dados, m: { mes: string; combinado: number; desconto?: number; a_receber?: number; pago?: number; falta_pagar?: number }) {
  const l = [{ rotulo: 'Combinado', valor: rs(m.combinado), tom: '' }];
  if ((m.desconto || 0) > 0) l.push({ rotulo: 'Desconto do vale', valor: `−${rs(m.desconto!)}`, tom: 'roxo' });
  l.push({ rotulo: 'Vai receber', valor: rs(m.a_receber ?? m.combinado), tom: '' });
  if ((m.pago || 0) > 0) l.push({ rotulo: 'Já recebeu', valor: rs(m.pago!), tom: '' }, { rotulo: 'Falta pagar', valor: rs(m.falta_pagar || 0), tom: '' });
  return { titulo: `Salário de ${mesCom(d, m.mes)}`, linhas: l };
}
export function ficha(d: Dados, id: string, mes: string) {
  const c = contaDe(d, id); if (!c) return null;
  const a = abertoDe(c), comb = temCombinado(c), ajustes = (d.vales || []).filter((x) => String(x.pessoa_id) === id), valem = mesesDoDesconto(c);
  // FP-4: o desconto jogado para o mês aberto também sai do "Depois do desconto".
  const depois = Math.max(0, soma([c.proximo ? c.proximo.vale_depois : c.vale, -(a?.desconto || 0)]));
  const doMesTopo = c.itens.filter((i) => i.mes === mes && i.valor < 0), conta = soma(doMesTopo.filter((i) => i.conta !== false).map((i) => Math.abs(i.valor))), fora = soma(doMesTopo.filter((i) => i.conta === false).map((i) => Math.abs(i.valor)));
  const seis = c.meses.slice(-6), temVale = c.vale > 0 || ajustes.some((x) => x.tipo === 'descontar') || seis.some((m) => m.vale_acumulado > 0);
  const origem = comb ? c.meses.flatMap((m) => [m.vale_do_mes > 0 ? { chave: `${m.mes}+`, texto: `${mesCom(d, m.mes)}: recebeu ${rs(m.pago)} de ${rs(m.combinado)}`, valor: `+${rs(m.vale_do_mes)}` } : null, m.abatido > 0 ? { chave: `${m.mes}a`, texto: `${mesCom(d, m.mes)}: abateu do salário`, valor: `−${rs(m.abatido)}` } : null,
    m.devolvido > 0 ? { chave: `${m.mes}d`, texto: `${mesCom(d, m.mes)}: devolveu`, valor: `−${rs(m.devolvido)}` } : null]).filter((x) => x != null) : [];
  const item = (i: ItemP) => ({ chave: `${i.id}:${i.parte ?? ''}`, id: i.id, mes: i.data.slice(0, 7) });
  return { id, nome: c.nome, combinado: comb, sub: comb ? `Combinado ${rs(c.salario!.valor)} por mês${c.salario!.desde ? ` desde ${mesCom(d, c.salario!.desde)}` : ''}` : 'Sem combinado informado', vale: c.vale,
    minis: [{ rotulo: 'Vale agora', valor: rs(c.vale), tom: c.vale > 0 ? 'roxo' : '' }, { rotulo: 'A pagar', valor: rs(c.a_pagar), tom: '' }, { rotulo: 'Depois do desconto', valor: rs(depois), tom: '' }],
    duplicados: (d.pessoas_duplicadas || []).filter((p) => p.ids.map(String).includes(id)).map((p) => ({ chave: p.ids.join('>'), texto: `${p.nomes[0]} e ${p.nomes[1]} parecem a mesma pessoa. Nada foi juntado.`, fica: { id: String(p.fica), nome: p.fica_nome, resumo: resumoDaJuncao(p.dados?.[p.fica]) }, sai: { id: String(p.sai), nome: p.sai_nome, resumo: resumoDaJuncao(p.dados?.[p.sai]) }, bloqueio: p.bloqueio || '',
      confirma: `Os lançamentos, o combinado, os vales e os apelidos de ${p.sai_nome} passam para ${p.fica_nome}; ${p.sai_nome} fica marcada como juntada (não é apagada) e dá para desfazer.` })),
    recebeu: { titulo: `Recebeu em ${mesCom(d, mes)}`, vazio: 'Nada atribuído a esta pessoa neste mês.',
      itens: doMesTopo.map((i) => ({ ...item(i), texto: `${dataCurta(i.data)} · ${i.historico}`, sub: [i.nome, i.data.slice(0, 7) !== mes ? `pago em ${mesCom(d, i.data.slice(0, 7))}` : '', i.conta === false ? 'fora do combinado' : ''].filter(Boolean).join(' · '), tipo: TIPO[i.tipo || ''] || '', tom: i.tipo === 'nao_classificado' ? 'alerta' : i.conta === false ? 'cinza' : 'roxo', origem: ORIGEM[i.origem || ''] || '', valor: rs(Math.abs(i.valor)) })),
      // FP-11: o total separa o que conta contra o combinado do que fica fora (freela e reembolso).
      totais: [...(fora > 0 ? [{ rotulo: 'Conta no combinado', valor: rs(conta) }, { rotulo: 'Fora do combinado (freela e reembolso)', valor: rs(fora) }] : []), { rotulo: 'Total do mês', valor: rs(soma([conta, fora])) }] },
    salarios: [a && a.combinado > 0 ? blocoDoSalario(d, a) : null, c.proximo && c.proximo.desconto > 0 ? blocoDoSalario(d, c.proximo) : null].filter((x) => x != null),
    valeBloco: temVale ? { serie: seis.length > 1 && seis.some((m) => m.vale_acumulado > 0) ? { valores: seis.map((m) => m.vale_acumulado), rotulos: seis.map((m) => mes3(m.mes)), descricao: `Vale de ${c.nome} de ${nomeMes(seis[0].mes)} a ${nomeMes(seis[seis.length - 1].mes)}` } : null, origem, total: rs(c.vale),
      planos: ajustes.filter((x) => x.tipo === 'descontar').map((x) => ({ id: x.id, texto: `Desconto planejado em ${mesCom(d, x.mes)}`, valor: `−${rs(x.valor)}`, semEfeito: !valem.includes(x.mes) })), podeDescontar: c.vale > 0 && valem.length > 0, alvo: alvoDoDesconto(c) } : null,
    semVale: !temVale && !comb ? `Sem combinado informado, nada do que ${c.nome} recebeu conta como vale. Informe o combinado aqui em cima para comparar.` : '',
    apelidos: (c.apelidos || []).join(', '),
    historico: { meses: c.meses.slice().reverse().map((m) => ({ mes: m.mes, rotulo: `${mesCurto(m.mes)}${m.aberto ? ' aberto' : ''}`, combinado: m.combinado ? semRs(m.combinado) : '—', pago: semRs(m.pago), noMes: m.vale_do_mes > 0 ? `+${semRs(m.vale_do_mes)}` : m.abatido + m.devolvido > 0 ? `−${semRs(soma([m.abatido, m.devolvido]))}` : m.a_pagar > 0 ? `${semRs(m.a_pagar)} a pagar` : m.falta_pagar > 0 ? `${semRs(m.falta_pagar)} falta` : '·', vale: semRs(m.vale_acumulado) })),
      // FP-16: todos os Pix, com a contagem (antes cortava em 12 sem dizer).
      itens: c.itens.map((i) => ({ ...item(i), texto: `${dataCurta(i.data)} · ${i.historico}`, sub: `${i.nome} · ref. ${mesCurto(i.mes)}`, valor: `${i.valor < 0 ? '−' : '+'}${rs(Math.abs(i.valor))}` })),
      ajustes: ajustes.map((x) => ({ id: x.id, texto: [mesCurto(x.mes), NOME_DO_AJUSTE[x.tipo] || x.tipo, x.nota || ''].filter(Boolean).join(' · '), valor: rs(x.valor) })) } };
}
export const LEGENDA_DO_VALE = 'Vale = o que passou do combinado (a pessoa deve à Vybe). Quando recebe menos que o combinado, a diferença abate o vale; sem vale, fica a pagar à pessoa.';
export const PLANO_SEM_EFEITO = 'não entra na conta: o desconto só vale no mês aberto e no seguinte';

// ---------- formulários ----------
export type Combinado = { valor: string; desde: string };
export const combinadoInicial = (d: Dados, id: string): Combinado => { const s = contaDe(d, id)?.salario; return { valor: s && Number(s.valor) > 0 ? comVirgula(Number(s.valor)) : '', desde: s?.desde || '' }; };
// FP-2 e FP-3: vazio, texto e zero não viram "Combinado salvo."; tirar é pelo botão próprio.
export const recusaDoCombinado = (f: Combinado) => (!f.valor.trim() ? 'Informe o valor combinado.' : !(num(f.valor) > 0) ? 'O combinado é um valor maior que zero. Para tirar, use "Tirar combinado".' : f.desde && !ehMes(f.desde) ? 'Escolha o mês do "desde".' : '');
export const corpoDoCombinado = (id: string, f: Combinado) => ({ acao: 'salario_salvar', pessoa_id: id, valor: num(f.valor), desde: f.desde });
export const corpoDeTirarCombinado = (id: string) => ({ acao: 'salario_salvar', pessoa_id: id, valor: '' });

export type Desconto = { valor: string; mes: string };
export function descontoInicial(c: Conta): Desconto { const mes = alvoDoDesconto(c), comb = combinadoEm(c, mes); return { mes, valor: comVirgula(comb > 0 ? Math.min(c.vale, comb) : c.vale) }; }
export function recusaDoDesconto(c: Conta, f: Desconto): string { const v = num(f.valor);
  if (!(v > 0)) return 'Informe o valor.'; if (!mesesDoDesconto(c).includes(f.mes)) return 'O desconto só vale no salário do mês aberto ou do seguinte.';
  if (v > c.vale) return `O vale de agora é ${rs(c.vale)}: não dá para descontar mais que isso.`; const comb = combinadoEm(c, f.mes); if (comb > 0 && v > comb) return `O combinado desse mês é ${rs(comb)}: o desconto não passa dele.`; return ''; }
export const corpoDoDesconto = (id: string, f: Desconto) => ({ acao: 'vale_ajuste_salvar', ajuste: { pessoa_id: id, mes: f.mes, tipo: 'descontar', valor: num(f.valor), nota: 'desconto do vale no salário' } });
export const avisoDoDesconto = (d: Dados, f: Desconto) => `Desconto guardado para o salário de ${mesCom(d, f.mes)}.`;

export type AjusteForm = { mes: string; tipo: string; valor: string; nota: string };
export const TIPOS_DO_AJUSTE = [['devolveu', 'Devolveu'], ['abater', 'Abater do vale']] as const;
export const ajusteInicial = (d: Dados): AjusteForm => ({ mes: hojeMes(d), tipo: 'devolveu', valor: '', nota: '' });
export const recusaDoAjuste = (f: AjusteForm) => (!(num(f.valor) > 0) ? 'Informe o valor.' : !ehMes(f.mes) ? 'Escolha o mês.' : '');
export const corpoDoAjuste = (id: string, f: AjusteForm) => ({ acao: 'vale_ajuste_salvar', ajuste: { pessoa_id: id, mes: f.mes, tipo: f.tipo === 'abater' ? 'abater' : 'devolveu', valor: num(f.valor), nota: f.nota.trim().slice(0, 160) } });
export const corpoDeTirarAjuste = (id: string) => ({ acao: 'vale_ajuste_remover', id });

// FP-14: apelido curto é recusado com o nome dele (o servidor descartava em silêncio).
export function recusaDosApelidos(texto: string): string { const l = texto.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean), curto = l.find((x) => x.replace(/\s/g, '').length < 3);
  return curto ? `"${curto}" é curto demais: o apelido precisa de pelo menos 3 letras.` : new Set(l).size > 10 ? 'No máximo 10 apelidos.' : l.some((x) => x.length > 60) ? 'Cada apelido tem no máximo 60 letras.' : ''; }
export const corpoDosApelidos = (id: string, texto: string) => ({ acao: 'pessoa_apelidos_salvar', pessoa_id: id, apelidos: texto });

// FP-1: tirar de Pessoas apaga o combinado no servidor; o "Desfazer" traz a pessoa E o combinado que ela tinha.
export const corpoDeFora = (id: string, fora: boolean) => ({ acao: 'pessoa_fora', pessoa_id: id, fora });
export function corposDeVoltar(d: Dados, id: string): Record<string, unknown>[] { const s = d.salarios?.[id]; return [corpoDeFora(id, false), ...(s && !s.fora && Number(s.valor) > 0 ? [{ acao: 'salario_salvar', pessoa_id: id, valor: Number(s.valor), desde: s.desde || '' }] : [])]; }
export const perguntaDeFora = (d: Dados, id: string, nome: string) => ({ titulo: `Tirar ${nome} de Pessoas?`, texto: `Some da lista e do "Falta pagar"; os Pix continuam no Movimento.${Number(d.salarios?.[id]?.valor) > 0 ? ' O combinado sai junto: o "Desfazer" (logo depois) devolve; o "trazer de volta" (mais tarde) não.' : ''}`, confirmar: 'Tirar de Pessoas', perigo: true });
export const corpoDeJuntar = (sai: string, fica: string) => ({ acao: 'pessoa_juntar', de: sai, para: fica });
export const corpoDeSeparar = (de: string) => ({ acao: 'pessoa_separar', de });
export const AJUDA = 'Só os quatro donos. Cada saída do extrato vai para uma pessoa pelo que você escolheu no Movimento, pelo "Pago a", pelo nome no Pix ou por um apelido. Salário, pró-labore e vale contam contra o combinado; freela e reembolso ficam fora. O que passa do combinado vira vale (a pessoa deve à Vybe); quando ela recebe menos, a diferença abate o vale. O desconto planejado é só um plano: vale no mês aberto e no seguinte.';
