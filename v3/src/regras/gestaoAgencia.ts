// GESTÃO › VISÃO GERAL, a vista AGÊNCIA (inventário v3/inventario/gestao-visao-diario-performance.md §2 e §3): um
// cartão por área (Produção, Finanças só para dono, Clientes, Comercial), o cartão laranja, "Esta semana", "Abrir" e a
// dobra de números e gráficos. A produção vem do motor oficial; o dinheiro vem do Financeiro novo (o Vybe Finanças
// antigo foi abolido); a nota vem da Saúde da carteira; o comercial, do funil. Acidentes corrigidos (GV-n) no ponto.
import { pl } from './clientes.ts';
import { X } from './financeiroOficial.ts';
import { dataCurta, mil, nomeMes, rs, soMes } from './finHoje.ts';
import type { Barra, Tudo } from './gestao.ts';

export type Periodo = { tipo: 'mensal' | 'anual'; mes: string };
type Tx = { banco: { data: string; saldo?: number | null } };
export type Fin = { transacoes?: Tx[]; serie?: { mes: string; entradas: number; saidas: number }[]; analise?: { aging?: { vencido: number; itens?: { atraso_dias: number; cliente_id: string }[] } } };
type Kpi = { negocios?: number; mrr?: number; avulso?: number; leads?: number; propostas?: number };
export type Com = { resumo?: { em_negociacao?: { quantidade?: number; mensal?: number } }; mes?: { kpis?: { atual?: Kpi }; progresso?: { id: string; nome: string; tipo?: string; meta: number; realizado: number; percentual?: number | null; barra?: number; batida?: boolean }[]; series?: ({ mes: string } & Kpi)[] } };
export type Saude = { clientes: { nome: string; score: number; risco: string }[]; resumo: { media?: number | null } };
export type Cart = { contratos?: { lista?: { renovacao?: string | null; status?: string | null }[] } | null; churn?: { registros?: { saiu_em?: string | null; saida?: string | null }[] } | null };
export type Linha = { texto: string; quando: string; tom: string; espiar?: string; vista?: string; rota?: string };
export type Cartao = { id: string; nome: string; selo?: string; elo: { texto: string; rota?: string; vista?: string }; numero: string; tom: string; frase: string; espiar?: string; grafico: { tipo: 'area' | 'barras' | 'rosca'; valores: number[]; descricao: string }; linhas: Linha[] };

const soma = (l: number[]) => Math.round(l.reduce((s, v) => s + (Number(v) || 0), 0) * 100) / 100, hojeMes = (N: Tudo) => N.hoje.dia.slice(0, 7);
// De R$ 10.000 para cima, em mil; abaixo, com centavos.
export const dinheiro = (v: number) => (Math.abs(v) >= 10_000 ? mil(v) : rs(v));
export const mesesDoPeriodo = (p: Periodo, hoje: string) => (p.tipo === 'anual' ? Array.from({ length: 12 }, (_, k) => `${p.mes.slice(0, 4)}-${String(k + 1).padStart(2, '0')}`).filter((m) => m <= hoje.slice(0, 7)) : [p.mes]);
export const nomeDoPeriodo = (p: Periodo) => (p.tipo === 'anual' ? p.mes.slice(0, 4) : nomeMes(p.mes));
export const opcoesDoPeriodo = (p: Periodo, hoje: string) => { const h = hoje.slice(0, 7), meses = Array.from({ length: 12 }, (_, k) => X.somarMeses(h, -k)); return p.tipo === 'anual' ? [...new Set(meses.map((m) => m.slice(0, 4)))].map((a) => ({ valor: `${a}-${a === h.slice(0, 4) ? h.slice(5, 7) : '12'}`, nome: a })) : meses.map((m) => ({ valor: m, nome: nomeMes(m).replace(/^./, (c) => c.toUpperCase()) })); };
const indiceDoAlerta = (N: Tudo, re: RegExp) => N.alertas.findIndex((a) => re.test(a.texto));
const espiarAlerta = (N: Tudo, re: RegExp) => { const i = indiceDoAlerta(N, re); return i >= 0 ? `alerta:${i}` : undefined; };

// ---------- Produção ----------
export function producao(N: Tudo, pontos: number[]): Cartao { const H = N.hoje, n = pontos.length, mov = n > 8 ? pontos[n - 1] - pontos[n - 9] : 0, falta = H.previstas - H.previstasFeitas;
  return { id: 'producao', nome: 'Produção', elo: { texto: 'ver por etapa', rota: 'performance' }, numero: String(H.atrasadas), tom: H.atrasadas ? 'perigo' : 'pronto', espiar: 'atrasadas',
    frase: H.atrasadas ? `${H.atrasadas === 1 ? 'peça atrasada' : 'peças atrasadas'}${mov > 0 ? ', e subindo' : mov < 0 ? ', e caindo' : ''}` : 'nenhuma peça atrasada', grafico: { tipo: 'area', valores: pontos.slice(-30), descricao: 'Atrasadas dia a dia' },
    linhas: [H.previstas ? { texto: `${H.previstasFeitas} de ${H.previstas} ${H.previstas === 1 ? 'pronta' : 'prontas'} para hoje`, quando: H.previstas === 1 ? 'vai ao ar hoje' : 'vão ao ar hoje', tom: falta > 0 ? 'perigo' : 'pronto', espiar: falta > 0 ? 'faltam' : undefined } : { texto: 'Nada vai ao ar hoje', quando: 'hoje', tom: '' },
      H.emRisco ? { texto: `${H.emRisco} com risco de furo`, quando: 'em 2 dias', tom: 'alerta', espiar: 'emRisco' } : { texto: 'Nenhuma com risco de furo', quando: 'em 2 dias', tom: '' },
      H.semPostar ? { texto: `${pl(H.semPostar, 'agendada', 'agendadas')} a conferir`, quando: H.semPostar === 1 ? 'se saiu' : 'se saíram', tom: 'alerta', espiar: espiarAlerta(N, /agendad/i) } : { texto: pl(N.projecao.proximaSemana.previstas, 'prevista', 'previstas'), quando: 'semana que vem', tom: '', vista: 'semana' }] }; }

// ---------- Finanças (só donos) ----------
// GV-5: em "Anual" a conta é do ano inteiro até hoje (antes mostrava um mês com nome de ano).
export function financas(f: Fin | null | undefined, p: Periodo, hoje: string): Cartao { const lista = f?.transacoes || [], meses = mesesDoPeriodo(p, hoje), R = meses.map((m) => X.resumo(lista, { mes: m })), tem = R.some((r) => r.lancamentos > 0), sobra = soma(R.map((r) => r.resultado)), ent = soma(R.map((r) => r.entradas)), sai = soma(R.map((r) => r.saidas));
  const comSaldo = lista.filter((t) => t.banco.saldo != null).sort((a, b) => a.banco.data.localeCompare(b.banco.data)), ult = comSaldo[comSaldo.length - 1], doPeriodo = comSaldo.filter((t) => meses.some((m) => t.banco.data.startsWith(m))), porDia = new Map<string, number>();
  for (const t of doPeriodo) porDia.set(p.tipo === 'anual' ? t.banco.data.slice(0, 7) : t.banco.data, t.banco.saldo!);
  const ag = f?.analise?.aging, velho = Math.max(0, ...(ag?.itens || []).map((i) => i.atraso_dias)), quantos = new Set((ag?.itens || []).filter((i) => i.atraso_dias > 0).map((i) => i.cliente_id)).size, quando = p.tipo === 'anual' ? `de ${p.mes.slice(0, 4)}` : `de ${soMes(p.mes)}`;
  return { id: 'financas', nome: 'Finanças', selo: 'só donos', elo: { texto: 'abrir Finanças', rota: 'fin_hoje' }, numero: !f ? '—' : tem ? dinheiro(sobra) : '—', tom: tem && sobra < 0 ? 'perigo' : '', frase: !f ? 'lendo o financeiro' : tem ? `${sobra < 0 ? 'falta' : 'sobra'} ${quando} até agora` : `sem extrato ${p.tipo === 'anual' ? 'no ano' : 'no mês'}`,
    grafico: { tipo: 'area', valores: [...porDia.values()], descricao: p.tipo === 'anual' ? 'Saldo da conta no fim de cada mês' : 'Saldo da conta dia a dia' },
    linhas: [tem ? { texto: `Entrou ${dinheiro(ent)}, saiu ${dinheiro(sai)}`, quando: p.tipo === 'anual' ? 'no ano' : 'no mês', tom: '', rota: 'fin_movimento' } : { texto: `Sem extrato ${p.tipo === 'anual' ? 'no ano' : 'no mês'}`, quando: 'Movimento', tom: '', rota: 'fin_movimento' },
      ag && ag.vencido > 0 ? { texto: `${dinheiro(ag.vencido)} em atraso`, quando: velho ? `há ${pl(velho, 'dia', 'dias')}` : pl(quantos, 'cliente', 'clientes'), tom: 'perigo', rota: 'fin_analise' } : { texto: 'Nada em atraso', quando: 'a receber', tom: '', rota: 'fin_analise' },
      ult ? { texto: `Caixa de ${dinheiro(ult.banco.saldo!)}`, quando: `saldo de ${dataCurta(ult.banco.data)}`, tom: '', rota: 'fin_hoje' } : { texto: 'Caixa sem saldo no extrato', quando: 'extrato', tom: '', rota: 'fin_movimento' }] }; }

// ---------- Clientes ----------
const saiuEm = (r: { saiu_em?: string | null; saida?: string | null }) => String(r.saiu_em || r.saida || '');
// GV-4: "saíram no mês" usa o mês escolhido no topo (antes era sempre o mês de hoje).
export function clientes(s: Saude | null, N: Tudo, cart: Cart | null | undefined, p: Periodo): Cartao { const media = s?.resumo.media ?? (s?.clientes.length ? Math.round(soma(s.clientes.map((c) => c.score)) / s.clientes.length) : null), alto = (s?.clientes || []).filter((c) => c.risco === 'alto').length, sem = N.cobertura.semConteudo;
  const prefixo = p.tipo === 'anual' ? p.mes.slice(0, 4) : p.mes, sairam = (cart?.churn?.registros || []).filter((r) => saiuEm(r).startsWith(prefixo)).length;
  return { id: 'clientes', nome: 'Clientes', elo: { texto: 'ver quais', rota: 'carteira' }, numero: media == null ? '—' : String(Math.round(media)), tom: media == null ? '' : media < 50 ? 'perigo' : media < 70 ? 'alerta' : 'pronto', frase: media == null ? 'a saúde ainda está sendo calculada' : 'nota média da carteira, de 100', grafico: { tipo: 'rosca', valores: [media == null ? 0 : Math.round(media)], descricao: 'Nota média da carteira' },
    linhas: [alto ? { texto: alto === 1 ? '1 cliente precisa de você' : `${alto} clientes precisam de você`, quando: 'risco alto', tom: 'perigo', rota: 'carteira' } : { texto: 'Nenhum cliente em risco alto', quando: 'na carteira', tom: '', rota: 'carteira' },
      sem.length ? { texto: `${sem.length === 1 ? sem[0] : `${sem.length} clientes`} sem conteúdo`, quando: 'nesta semana', tom: 'alerta', espiar: 'semConteudo' } : { texto: 'Todos com conteúdo', quando: 'nesta semana', tom: '' },
      { texto: `${pl(N.cobertura.clientesAtivos, 'ativo', 'ativos')}, ${sairam ? (sairam === 1 ? '1 saiu' : `${sairam} saíram`) : 'nenhum saiu'}`, quando: p.tipo === 'anual' ? 'no ano' : `em ${soMes(p.mes)}`, tom: '', rota: 'clientes' }] }; }

// ---------- Comercial ----------
const batida = (m: { meta: number; realizado: number; batida?: boolean }) => m.batida ?? (m.meta > 0 && m.realizado >= m.meta);
// GV-16 e GV-18: uma frase só para "sem acesso" e outra, com "tentar de novo", para falha de leitura.
export function comercial(c: Com | null | undefined, falha: string, veDinheiro: boolean, p: Periodo): Cartao { const metas = (c?.mes?.progresso || []).filter((m) => m.meta > 0), b = metas.filter(batida).length, q = c?.resumo?.em_negociacao?.quantidade ?? 0, k = c?.mes?.kpis?.atual || {}, mrr = c?.resumo?.em_negociacao?.mensal || 0, serie = (c?.mes?.series || []).slice(-7);
  const noPeriodo = p.tipo === 'anual' ? 'no ano' : 'no mês';
  if (!c) return { id: 'comercial', nome: 'Comercial', elo: { texto: 'abrir Comercial', rota: 'funil' }, numero: '—', tom: '', frase: falha || 'lendo o funil', grafico: { tipo: 'barras', valores: [], descricao: 'Negócios fechados por mês' }, linhas: [{ texto: falha ? 'Comercial sem números agora' : 'Lendo o funil', quando: 'funil', tom: '', rota: 'funil' }] };
  return { id: 'comercial', nome: 'Comercial', elo: metas.length ? { texto: 'abrir Comercial', rota: 'funil' } : { texto: 'definir metas', rota: 'funil' }, numero: String(q), tom: '', frase: metas.length ? `em negociação, ${b} de ${pl(metas.length, 'meta batida', 'metas batidas')}` : `em negociação, sem meta ${noPeriodo}`,
    grafico: { tipo: 'barras', valores: serie.map((s) => s.negocios || 0), descricao: 'Negócios fechados por mês' },
    linhas: [metas.length ? { texto: `${b} de ${pl(metas.length, 'meta batida', 'metas batidas')}`, quando: nomeDoPeriodo(p), tom: b === metas.length ? 'pronto' : '', rota: 'funil' } : { texto: 'Nenhuma meta definida', quando: nomeDoPeriodo(p), tom: '', rota: 'funil' },
      q ? { texto: pl(q, 'oportunidade aberta', 'oportunidades abertas'), quando: veDinheiro && mrr ? `MRR ${dinheiro(mrr)}` : 'no funil', tom: '', rota: 'funil' } : { texto: 'Nenhuma oportunidade aberta', quando: 'funil vazio', tom: '', rota: 'funil' },
      { texto: `${pl(k.negocios || 0, 'negócio fechado', 'negócios fechados')}, ${pl(k.propostas || 0, 'proposta', 'propostas')}`, quando: noPeriodo, tom: '', rota: 'funil' }] }; }

// ---------- o cartão laranja ----------
// GV-3: quando outras áreas pedem ação, o laranja diz QUAIS (antes só "Mais N áreas pedem ação").
export function laranja(N: Tudo, cartoes: Cartao[]) { const H = N.hoje, outras = cartoes.filter((c) => c.id !== 'producao' && c.linhas.some((l) => l.tom === 'perigo')).map((c) => c.nome), resto = outras.length ? ` Também ${outras.length === 1 ? 'pede' : 'pedem'} ação: ${outras.join(', ')}.` : ' O resto não pede urgência.';
  if (H.faltam) return { numero: String(H.faltam), frase: `${H.faltam === 1 ? 'vai ao ar hoje sem estar pronta' : 'vão ao ar hoje sem estar prontas'}`, apoio: `É a Produção.${resto}`, botao: H.faltam === 1 ? 'Abrir a de hoje' : `Abrir as ${H.faltam}`, espiar: 'faltam' };
  if (H.atrasadas) return { numero: String(H.atrasadas), frase: H.atrasadas === 1 ? 'peça passou da data do cliente' : 'peças passaram da data do cliente', apoio: `É a Produção.${resto}`, botao: H.atrasadas === 1 ? 'Abrir a atrasada' : `Abrir as ${H.atrasadas}`, espiar: 'atrasadas' };
  return { numero: '', frase: 'Nada atrasado agora.', apoio: outras.length ? `${outras.length === 1 ? 'Pede' : 'Pedem'} ação: ${outras.join(', ')}.` : 'Nenhuma área pede ação agora.', botao: '', espiar: '' }; }

// ---------- "Esta semana" ----------
type DiaS = { dia: string; previstas: number; prontas?: number; finalizadas?: number; entregues?: number };
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
export function estaSemana(N: Tudo) { const dias = ((N.semana as unknown as { porDia?: DiaS[] }).porDia || []), ac = (f: (d: DiaS) => number) => { let t = 0; return dias.map((d) => (t += f(d))); }, S = N.semana, H = N.hoje;
  return { rotulos: dias.map((_d, i) => DIAS[i] || ''), hoje: dias.findIndex((d) => d.dia === H.dia), series: [{ nome: 'Previstas', valores: ac((d) => d.previstas), cor: 'resto', tracejada: true }, { nome: 'Prontas', valores: ac((d) => d.prontas ?? d.entregues ?? 0), cor: '2' }, { nome: 'Só Finalizado', valores: ac((d) => d.finalizadas ?? d.entregues ?? 0), cor: '1' }],
    minis: [{ valor: `${H.previstasFeitas} / ${H.previstas}`, rotulo: 'hoje' }, { valor: `${S.previstasProntas ?? S.previstasEntregues} / ${S.previstas}`, rotulo: 'na semana' }, { valor: String(N.projecao.proximaSemana.previstas), rotulo: 'semana que vem' }], vazio: dias.length ? '' : 'Os dias da semana aparecem quando a produção carregar.' }; }

export const abrir = (dono: boolean) => [{ nome: 'Performance', sub: 'entregas, prazo e fluxo', rota: 'performance' }, { nome: 'Diário', sub: 'a foto de cada dia', rota: 'diario' }, { nome: 'Histórico e projeção', sub: '12 semanas', vista: 'historico' }, { nome: dono ? 'Faturamento e custos' : 'Números e gráficos', sub: dono ? 'só donos' : 'entregas, clientes e time', dobra: true }, { nome: 'Time', sub: 'carga, entregas e bots', vista: 'time' }];

// ---------- a dobra: números e gráficos ----------
export type Kp = { id: string; rotulo: string; valor: string; sub: string; tom: string };
export function dobra(N: Tudo, f: Fin | null | undefined, c: Com | null | undefined, s: Saude | null, cart: Cart | null | undefined, p: Periodo, hoje: string, veDinheiro: boolean) {
  const k = c?.mes?.kpis?.atual || {}, Hi = N.historico, P = N.projecao.proximaSemana, S = N.semana, pr = S.previstasProntas ?? S.previstasEntregues, meses = mesesDoPeriodo(p, hoje), R = veDinheiro && f ? meses.map((m) => X.resumo(f.transacoes || [], { mes: m })) : [], noPeriodo = p.tipo === 'anual' ? 'no ano' : 'no mês';
  const alto = (s?.clientes || []).filter((x) => x.risco === 'alto').length, lista = cart?.contratos?.lista || [], em30 = X.somarMeses(hoje.slice(0, 7), 1) + hoje.slice(7), renovam = lista.filter((x) => x.renovacao && x.renovacao >= hoje && x.renovacao <= em30).length, sairam = (cart?.churn?.registros || []).filter((r) => saiuEm(r).startsWith(p.tipo === 'anual' ? p.mes.slice(0, 4) : p.mes)).length;
  const kpis: Kp[] = [...(veDinheiro ? (f ? [{ id: 'ent', rotulo: `Entrou ${noPeriodo}`, valor: dinheiro(soma(R.map((r) => r.entradas))), sub: `saiu ${dinheiro(soma(R.map((r) => r.saidas)))}`, tom: '' }, { id: 'res', rotulo: 'Resultado', valor: dinheiro(soma(R.map((r) => r.resultado))), sub: 'entradas − saídas − cartão', tom: soma(R.map((r) => r.resultado)) < 0 ? 'perigo' : '' }, { id: 'atr', rotulo: 'Em atraso', valor: dinheiro(f.analise?.aging?.vencido || 0), sub: 'vencido a receber', tom: (f.analise?.aging?.vencido || 0) > 0 ? 'perigo' : '' }] : [{ id: 'din', rotulo: 'Dinheiro', valor: '—', sub: 'lendo o financeiro', tom: '' }]) : [{ id: 'din', rotulo: 'Dinheiro', valor: '—', sub: 'só os donos veem', tom: '' }]),
    { id: 'neg', rotulo: 'Negócios fechados', valor: String(k.negocios || 0), sub: veDinheiro && (k.mrr || k.avulso) ? `MRR ${dinheiro(k.mrr || 0)} · avulso ${dinheiro(k.avulso || 0)}` : `${pl(k.leads || 0, 'lead', 'leads')} · ${pl(k.propostas || 0, 'proposta', 'propostas')}`, tom: '' },
    { id: 'cli', rotulo: 'Clientes ativos', valor: String(N.cobertura.clientesAtivos), sub: s?.resumo.media != null ? `saúde média ${Math.round(s.resumo.media)} · ${alto} em risco alto` : 'saúde em cálculo', tom: '' }, { id: 'sem', rotulo: 'Previstas da semana prontas', valor: `${pr}/${S.previstas}`, sub: S.previstas ? `${Math.round((pr / S.previstas) * 100)}%` : 'nenhuma prevista', tom: '' },
    { id: 'atz', rotulo: 'Atrasadas agora', valor: String(N.hoje.atrasadas), sub: `${N.hoje.emRisco} com risco de furo`, tom: N.hoje.atrasadas ? 'perigo' : '' }, { id: 'prz', rotulo: 'No prazo', valor: Hi.mediaNoPrazoPct == null ? '—' : `${String(Hi.mediaNoPrazoPct).replace('.', ',')}%`, sub: `últimas ${Hi.semanas.length} semanas`, tom: Hi.mediaNoPrazoPct != null && Hi.mediaNoPrazoPct < 80 ? 'alerta' : '' },
    { id: 'prox', rotulo: 'Próxima semana', valor: `${P.previstas}/${P.capacidadeMediana}`, sub: 'previstas / capacidade', tom: P.risco === 'alto' ? 'perigo' : P.risco === 'medio' ? 'alerta' : '' }];
  const metas = (c?.mes?.progresso || []).filter((m) => m.meta > 0), anos = new Set((f?.serie || []).slice(-6).map((x) => x.mes.slice(0, 4))).size > 1, rot = (m: string) => (anos ? `${soMes(m).slice(0, 3)}/${m.slice(2, 4)}` : soMes(m).slice(0, 3)), teto = Math.max(1, ...(s?.clientes || []).map(() => 100));
  return { kpis, metas: metas.map((m, i): Barra => ({ chave: `${m.id}:${i}`, nome: m.nome, valor: `${m.realizado} de ${m.meta}`, pct: Math.max(2, Math.min(100, (m.realizado / m.meta) * 100)), tom: batida(m) ? 'pronto' : '' })),
    dinheiro: veDinheiro && f?.serie?.length ? { titulo: 'Entrou × saiu', rotulos: f.serie.slice(-6).map((x) => rot(x.mes)), series: [{ nome: 'Entrou', valores: f.serie.slice(-6).map((x) => x.entradas), cor: '2' }, { nome: 'Saiu', valores: f.serie.slice(-6).map((x) => x.saidas), cor: '5' }] } : null,
    negocios: c?.mes?.series?.length ? { titulo: 'Negócios por mês', rotulos: c.mes.series.slice(-7).map((x) => rot(x.mes)), series: [{ nome: 'Negócios fechados', valores: c.mes.series.slice(-7).map((x) => x.negocios || 0), cor: '1' }] } : null,
    prioritarios: [...(s?.clientes || [])].sort((a, b) => a.score - b.score).slice(0, 6).map((x, i): Barra => ({ chave: `${x.nome}:${i}`, nome: x.nome, valor: String(Math.round(x.score)), pct: Math.max(2, (x.score / teto) * 100), tom: x.score < 50 ? 'perigo' : x.score < 70 ? 'alerta' : 'pronto', cliente: x.nome })),
    carteira: cart?.contratos ? [{ rotulo: 'Contratos', valor: String(lista.length) }, { rotulo: 'Renovam em 30 dias', valor: String(renovam) }, { rotulo: p.tipo === 'anual' ? 'Saídas no ano' : 'Saídas no mês', valor: String(sairam) }] : null,
    cobertura: [{ rotulo: `Abaixo de ${N.cobertura.meta} posts`, valor: String(N.cobertura.sem3.length), espiar: 'sem3' }, { rotulo: 'Sem nenhum post', valor: String(N.cobertura.semConteudo.length), espiar: 'semConteudo' }, { rotulo: 'Sem planejamento', valor: String(N.cobertura.semPlanejamento.length), espiar: 'semPlanejamento' }] }; }
// GV-4: a frase do topo diz o que o período muda.
export const frase = (N: Tudo, p: Periodo) => `produção e clientes de agora · dinheiro e comercial de ${nomeDoPeriodo(p)} · atualizado às ${new Date(N.geradoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
export const periodoInicial = (hoje: string): Periodo => ({ tipo: 'mensal', mes: hoje.slice(0, 7) });
export const mesDoPeriodo = hojeMes;

// ---------- os bots do prédio (vista Time) ----------
export type Agente = { setor: string; andar?: string; agente?: string; nome?: string; emCurso?: number; estado?: string; rotulo?: string; cor?: string; tarefa?: string | null; ultimos?: { estado?: string; erro?: string }[] };
export function bots(agentes: Agente[]) { const l = agentes.map((a) => { const u = a.ultimos || [], falhas = u.filter((x) => x.estado === 'falhou').length;
    return { id: a.setor, agente: a.agente || a.setor, nome: a.nome || '', estado: a.rotulo || a.estado || '—', tom: a.estado === 'falhou' ? 'perigo' : a.estado === 'aguardando_aprovacao' ? 'alerta' : a.estado === 'trabalhando' ? 'pronto' : '', emCurso: a.emCurso || 0, ultimas: u.length, falhas,
      cobrar: a.estado === 'falhou' ? `falhou na última execução${u[0]?.erro ? `: ${u[0].erro}` : ''}` : a.estado === 'aguardando_aprovacao' ? `esperando sua aprovação${a.tarefa ? `: ${a.tarefa}` : ''}` : '—' }; });
  const f = l.filter((x) => x.falhas > 0 || x.tom === 'perigo').length; return { linhas: l, numero: { id: 'bots', rotulo: 'Bots', valor: String(l.length), sub: f ? pl(f, 'com falha recente', 'com falhas recentes') : 'sem falhas recentes', tom: f ? 'perigo' : '' } }; }
export const avisoDosBots = (carregando: boolean, erro: string) => (carregando ? 'Consultando a central do VYBES…' : erro ? 'Agentes sem sinal: a central do VYBES não respondeu.' : 'A central não devolveu nenhum agente.');
