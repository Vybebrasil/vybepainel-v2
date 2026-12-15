// GESTÃO › DIÁRIO (rota `diario`; inventário v3/inventario/gestao-visao-diario-performance.md, Parte B): a foto de
// agora, os registros salvos (um por dia) e o que mudou de um para o outro. Tudo é contado aqui, sobre as peças de
// agora e as peças guardadas em cada registro. Acidentes corrigidos (GD-n do inventário) estão marcados no ponto.
import { pl } from './clientes.ts';
import { VybeDono } from './dono.ts';

export type Item = { id: string; atividade_id?: string; nome: string; cliente?: string; clientes?: string[]; formato?: string; status: string; responsavel?: string; responsavel_ids?: string[]; prazo_iso?: string; veiculacao_iso?: string };
export type Registro = { id: number | string; data_referencia: string; origem?: string; criado_em?: string; atualizado_em?: string; payload?: { conteudos?: { total?: number; ativos?: number; sem_data?: number; prazo_passado?: number }; itens?: Item[] } };
export type Modo = 'veiculacao' | 'prazo';
// O que a tela precisa de uma peça de agora (as do quadro de produção e as solicitações, como no registro: GD-3).
export type PecaDeAgora = { id: string | number; nome: string; cliente?: string; clientes?: string[]; formato?: string; status: string; responsaveis?: string[]; responsavel_ids?: string[]; prazo_iso?: string; veiculacao_iso?: string };

const chave = (i: Item) => String(i.atividade_id || i.id), dataDe = (i: { prazo_iso?: string; veiculacao_iso?: string }, m: Modo) => (m === 'prazo' ? i.prazo_iso || i.veiculacao_iso : i.veiculacao_iso || i.prazo_iso) || '';
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`, maisDias = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const segunda = (iso: string) => maisDias(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const semanaDe = (iso: string) => SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()];
// GD-15: o dia e a hora do registro são os da Bahia (o servidor decide o dia lá), não os do relógio do navegador.
const naBahia = (iso?: string) => { const t = Date.parse(iso || ''); return Number.isFinite(t) ? new Date(t - 3 * 3600_000).toISOString() : ''; };
export const horaDe = (r: Registro) => naBahia(r.atualizado_em || r.criado_em).slice(11, 16);
export const diaDe = (r: Registro) => String(r.data_referencia || '').slice(0, 10) || naBahia(r.atualizado_em || r.criado_em).slice(0, 10);
const quandoFoi = (dia: string, hoje: string) => (dia === hoje ? 'hoje' : dia === maisDias(hoje, -1) ? 'ontem' : dm(dia));
// GD-7: todas as origens têm nome.
const ORIGEM: Record<string, string> = { manual_painel: 'Pelo painel', cron: 'Automático', cron_integridade: 'Automático (conferência da manhã)', servico: 'VYBES', resumo_manha: 'Resumo da manhã', manual_admin: 'Pela administração' };
export const origemDe = (r: Registro) => ORIGEM[r.origem || 'cron'] || 'Automático';
const pronta = (status: string) => VybeDono.util.finalizado(status);
// GD-4: "atrasada" é a da regra oficial, a mesma da Gestão (Segurar Post e esquecida ficam fora).
const atrasada = (i: { status: string; prazo_iso?: string; veiculacao_iso?: string }, dia: string) => VybeDono.util.situacaoDaPeca(i, { hoje: dia }).atrasada;
const emAlteracao = (status: string) => !pronta(status) && /altera/i.test(status);

// ---------- os números de um conjunto de peças num dia ----------
export type Numeros = { dia: string; doDia: number; prontasDoDia: number; semana: number; prontasDaSemana: number; atrasadas: string[]; alteracao: string[]; finalizadas: Set<string>; etapas: Map<string, number>; todas: Map<string, Item> };
export function numerosDe(itens: Item[], dia: string, modo: Modo): Numeros { const ini = segunda(dia), fim = maisDias(ini, 6), N: Numeros = { dia, doDia: 0, prontasDoDia: 0, semana: 0, prontasDaSemana: 0, atrasadas: [], alteracao: [], finalizadas: new Set(), etapas: new Map(), todas: new Map() };
  for (const i of itens) { const k = chave(i), d = dataDe(i, modo), ok = pronta(i.status); N.todas.set(k, i);
    if (d === dia) { N.doDia++; if (ok) N.prontasDoDia++; } if (d >= ini && d <= fim) { N.semana++; if (ok) N.prontasDaSemana++; }
    if (ok) N.finalizadas.add(k); else { N.etapas.set(i.status, (N.etapas.get(i.status) || 0) + 1); if (atrasada(i, dia)) N.atrasadas.push(k); if (emAlteracao(i.status)) N.alteracao.push(k); } }
  return N; }
export const itensDeAgora = (pecas: PecaDeAgora[]): Item[] => pecas.map((p) => ({ id: String(p.id), atividade_id: String(p.id), nome: p.nome, cliente: p.cliente, clientes: p.clientes, formato: p.formato, status: p.status, responsavel: (p.responsaveis || []).join(', '), responsavel_ids: p.responsavel_ids, prazo_iso: p.prazo_iso, veiculacao_iso: p.veiculacao_iso }));
// O que mudou de um registro para o seguinte: quem já existia e foi finalizada, quem passou da data, quem voltou para alteração.
export function mudanca(antes: Numeros, depois: Numeros) { const eramAtr = new Set(antes.atrasadas), eramAlt = new Set(antes.alteracao);
  return { prontas: [...depois.finalizadas].filter((k) => antes.todas.has(k) && !antes.finalizadas.has(k)), passaram: depois.atrasadas.filter((k) => !eramAtr.has(k)), voltaram: depois.alteracao.filter((k) => antes.todas.has(k) && !eramAlt.has(k)) }; }

// ---------- a foto de agora ----------
export function foto(pecas: PecaDeAgora[], hoje: string, modo: Modo, comparado: { r: Registro; n: Numeros } | null) { const A = numerosDe(itensDeAgora(pecas), hoje, modo), c = comparado?.n, dia = comparado ? diaDe(comparado.r) : '';
  // GD-6: "eram 5 ontem" (antes "em ontem"); no modo Prazo o rótulo é "vencem hoje"; a linha da semana diz que é da semana.
  const quando = comparado ? (dia === hoje ? `às ${horaDe(comparado.r)}` : dia === maisDias(hoje, -1) ? 'ontem' : `em ${dm(dia)}`) : '', eram = (n: number) => `${n === 1 ? 'era' : 'eram'} ${n} ${quando}`;
  return { titulo: `A foto de agora · ${semanaDe(hoje)}, ${Number(hoje.slice(8, 10))} de ${MES[Number(hoje.slice(5, 7)) - 1]}`, agora: A,
    numeros: [{ id: 'hoje', rotulo: modo === 'prazo' ? 'vencem hoje' : 'publicam hoje', valor: String(A.doDia), sub: '', tom: '' }, { id: 'prontas', rotulo: 'prontas até agora', valor: String(A.prontasDoDia), sub: c ? `na semana: ${c.prontasDaSemana} de ${c.semana} ${quando}` : `na semana: ${A.prontasDaSemana} de ${A.semana}`, tom: !A.doDia ? '' : A.prontasDoDia === A.doDia ? 'pronto' : A.prontasDoDia === 0 ? 'perigo' : '' },
      { id: 'atr', rotulo: 'atrasadas', valor: String(A.atrasadas.length), sub: c ? eram(c.atrasadas.length) : '', tom: A.atrasadas.length ? 'perigo' : '' }, { id: 'alt', rotulo: 'em alteração', valor: String(A.alteracao.length), sub: c ? eram(c.alteracao.length) : '', tom: A.alteracao.length ? 'alerta' : '' }] }; }
export const PE_COM = 'Registrar guarda estes números como eram hoje, para comparar depois. Fica um registro por dia.', PE_SEM = 'Quem registra são os donos; o registro guarda estes números como eram no dia.';
// GD-1: um registro por dia. Registrar de novo SUBSTITUI o de hoje, e a tela pergunta antes.
export const perguntaDeRegistrar = (l: Registro[], hoje: string) => { const r = l.find((x) => diaDe(x) === hoje); return r ? { titulo: 'Substituir o registro de hoje?', texto: `Já existe um registro de hoje (${horaDe(r)}, ${origemDe(r).toLowerCase()}). Fica um por dia: registrar de novo troca aquele por este.`, confirmar: 'Substituir', perigo: true } : null; };

// ---------- os registros salvos ----------
const nomes = (ids: string[], N: Numeros) => { const c = new Map<string, number>(); for (const k of ids) { const i = N.todas.get(k), n = (i?.clientes?.[0] || i?.cliente || '').split(',')[0].trim(); if (n) c.set(n, (c.get(n) || 0) + 1); }
  const l = [...c].sort((a, b) => b[1] - a[1]); return l.slice(0, 3).map(([n, q]) => (q > 1 ? `${n} ${q}` : n)).join(', ') + (l.length > 3 ? ` e mais ${l.length - 3}` : ''); };
export const rotuloDoDia = (dia: string, hoje: string) => { const s = `${semanaDe(dia)}, ${dm(dia)}`; return dia === hoje ? `Hoje · ${s}` : dia === maisDias(hoje, -1) ? `Ontem · ${s}` : s.replace(/^./, (c) => c.toUpperCase()); };
export function linha(r: Registro, n: Numeros | null, ant: Numeros | null, modo: Modo, hoje: string, ehOMaisAntigo: boolean) { const c = r.payload?.conteudos || {}, m = n && ant ? mudanca(ant, n) : null, dia = diaDe(r);
  const selo = !m ? '' : m.prontas.length ? `+${m.prontas.length} Finalizado` : m.passaram.length ? `+${pl(m.passaram.length, 'atrasada', 'atrasadas')}` : ant && n && ant.atrasadas.length > n.atrasadas.length ? `−${pl(ant.atrasadas.length - n.atrasadas.length, 'atrasada', 'atrasadas')}` : 'igual';
  return { id: String(r.id), dia, rotuloDoDia: rotuloDoDia(dia, hoje), hora: horaDe(r), origem: origemDe(r), automatico: r.origem !== 'manual_painel',
    contagens: n ? [`${n.prontasDaSemana} Finalizado`, pl(n.atrasadas.length, 'atrasada', 'atrasadas'), `${n.alteracao.length} em alteração`] : [`${c.ativos ?? c.total ?? 0} conteúdos ativos`], selo, tomDoSelo: !m ? '' : m.prontas.length ? 'pronto' : m.passaram.length ? 'perigo' : '',
    mudou: !n ? null : !ant ? [] : [m!.prontas.length ? { n: m!.prontas.length, texto: `${pl(m!.prontas.length, 'foi para Finalizado', 'foram para Finalizado')}`, quem: nomes(m!.prontas, n), tom: 'pronto' } : null, m!.passaram.length ? { n: m!.passaram.length, texto: `${m!.passaram.length === 1 ? 'passou' : 'passaram'} ${modo === 'prazo' ? 'do prazo' : 'da data de veiculação'}`, quem: nomes(m!.passaram, n), tom: 'perigo' } : null,
      m!.voltaram.length ? { n: m!.voltaram.length, texto: `${m!.voltaram.length === 1 ? 'voltou' : 'voltaram'} para Alteração`, quem: nomes(m!.voltaram, n), tom: 'alerta' } : null].filter((x) => x != null),
    semMudanca: !n ? '' : !ant ? (ehOMaisAntigo ? 'Primeiro registro guardado.' : 'Sem o registro anterior para comparar.') : m!.prontas.length + m!.passaram.length + m!.voltaram.length ? '' : 'Nada mudou desde o registro anterior.',
    retrato: `${c.ativos ?? c.total ?? 0} conteúdos ativos, ${c.sem_data ?? 0} sem data, ${c.prazo_passado ?? 0} com o prazo já passado (de qualquer status)` }; }
// GD-12: o cabeçalho diz que são os mais recentes, não o total.
export const cabecalho = (l: Registro[], hoje: string, limite: number) => (l.length ? `último ${quandoFoi(diaDe(l[0]), hoje)} ${horaDe(l[0])} · ${l.length >= limite ? `os ${limite} mais recentes` : pl(l.length, 'registro', 'registros')}` : '');
export const VAZIO = 'Nenhum registro salvo ainda. Cada registro vira uma linha aqui, com a data e os números do dia. Com dois ou mais, aparece a comparação.';
export const perguntaDeApagar = (r: Registro) => ({ titulo: 'Apagar este registro?', texto: `O registro de ${dm(diaDe(r))} (${origemDe(r).toLowerCase()}) some do diário. Não dá para desfazer.`, confirmar: 'Apagar registro', perigo: true });

// ---------- a coluna de consulta ----------
export function heitor(l: Registro[], r: Registro | null, n: Numeros | null, antR: Registro | null, ant: Numeros | null, modo: Modo, hoje: string, pode: boolean, falhou: boolean) {
  if (!l.length || !r) return { rotulo: 'diário vazio', frase: 'Nenhum dia foi registrado ainda', apoio: pode ? 'O registro guarda a foto do dia da produção.' : 'Quem registra são os donos; o registro guarda a foto do dia da produção.', botao: pode ? 'Registrar agora' : '', acao: 'registrar' as const, ids: [] as string[] };
  const rot = antR ? `${quandoFoi(diaDe(antR), hoje)} → ${quandoFoi(diaDe(r), hoje)}` : `${quandoFoi(diaDe(r), hoje)} ${horaDe(r)}`;
  // GD-14: falha ao abrir as peças tem "tentar de novo".
  if (!n) return { rotulo: rot, frase: falhou ? 'Não deu para abrir as peças deste registro' : 'Abrindo as peças deste registro…', apoio: '', botao: falhou ? 'Tentar de novo' : '', acao: 'tentar' as const, ids: [] as string[] };
  const apoio = `${n.prontasDaSemana} de ${n.semana} da semana em Finalizado.`;
  if (!ant) return { rotulo: rot, frase: `${antR ? '' : 'Primeiro registro: '}${pl(n.prontasDaSemana, 'finalizada', 'finalizadas')} na semana${antR ? '; sem as peças do registro anterior' : ''}`, apoio, botao: 'Ver as peças', acao: 'pecas' as const, ids: [] as string[] };
  const m = mudanca(ant, n), f = m.prontas.length, p = m.passaram.length;
  // GD-5: "Ver as N" abre só as N que passaram da data (antes abria o registro inteiro).
  return { rotulo: rot, frase: `${f === 0 ? 'Nenhuma foi finalizada' : f === 1 ? '1 foi finalizada' : `${f} foram finalizadas`}; ${p === 0 ? 'nenhuma passou' : p === 1 ? '1 passou' : `${p} passaram`} ${modo === 'prazo' ? 'do prazo' : 'da data de veiculação'}`, apoio, botao: p ? (p === 1 ? 'Ver a que passou' : `Ver as ${p} que passaram`) : 'Ver as peças', acao: 'pecas' as const, ids: p ? m.passaram : [] }; }
export function oQueMudou(n: Numeros | null, ant: Numeros | null, ordem: string[], todas: boolean) { if (!n || !ant) return null;
  const status = [...new Set([...ordem.filter((s) => !pronta(s)), ...n.etapas.keys(), ...ant.etapas.keys()])].filter((s) => (n.etapas.get(s) || 0) || (ant.etapas.get(s) || 0)), fim = n.finalizadas.size, fimAnt = ant.finalizadas.size;
  const l = [...status.map((s) => ({ status: s, qtd: n.etapas.get(s) || 0, dif: (n.etapas.get(s) || 0) - (ant.etapas.get(s) || 0) })), { status: 'Finalizado', qtd: fim, dif: fim - fimAnt }], teto = Math.max(1, ...l.map((x) => x.qtd)), vis = todas ? l : l.slice(0, 6), resto = l.slice(6);
  return { linhas: vis.map((x) => ({ ...x, barra: Math.max(2, (x.qtd / teto) * 100), difTexto: x.dif > 0 ? `+${x.dif}` : x.dif < 0 ? `−${-x.dif}` : '0', tom: x.dif === 0 ? '' : x.status === 'Finalizado' ? (x.dif > 0 ? 'pronto' : 'perigo') : '' })), mais: resto.length ? (todas ? 'Mostrar menos' : `+ ${pl(resto.length, 'etapa', 'etapas')}${resto.every((x) => x.dif === 0) ? ' sem mudança' : ''}`) : '' }; }
// "Finalizado na semana": registro a registro (até 8, do mais antigo ao mais novo), contra as peças com data na semana.
export function finalizadoNaSemana(pares: { r: Registro; n: Numeros }[]) { const l = pares.slice(0, 8).reverse(); if (l.length < 2) return null;
  return { rotulos: l.map((x) => `${semanaDe(diaDe(x.r)).slice(0, 3)} ${dm(diaDe(x.r))}`), series: [{ nome: 'Com data na semana', valores: l.map((x) => x.n.semana), cor: 'resto', tracejada: true }, { nome: 'Finalizado na semana', valores: l.map((x) => x.n.prontasDaSemana), cor: '2' }] }; }
export const PARA_QUE_SERVE = 'Para saber se a semana melhorou: quantas publicavam, quantas estavam prontas e quantas atrasadas em cada dia.';

// ---------- "Ver as peças" ----------
// GD-9: a peça do registro casa com a de agora pelo id da atividade (antes usava o id do banco e quase nunca casava).
export function pecasDoRegistro(r: Registro, agora: PecaDeAgora[], pessoas: { id: string; nome: string }[], modo: Modo, soIds: string[], pessoa: string) { const porId = new Map(agora.map((p) => [String(p.id), p])), nomeDe = new Map(pessoas.map((p) => [String(p.id), p.nome])), filtro = soIds.length ? new Set(soIds) : null;
  const quem = (i: Item) => { const l = (i.responsavel_ids || []).map((id) => nomeDe.get(String(id)) || '').filter(Boolean); return l.length ? l : (i.responsavel || '').split(',').map((s) => s.trim()).filter(Boolean); };
  const todos = (r.payload?.itens || []).filter((i) => !filtro || filtro.has(chave(i))).map((i) => { const hoje = porId.get(chave(i)), resp = quem(i), respAgora = hoje ? hoje.responsaveis || [] : null;
    return { chave: chave(i), id: hoje ? String(hoje.id) : '', data: dataDe(i, modo), dataTexto: dataDe(i, modo) ? dm(dataDe(i, modo)) : 'sem data', formato: i.formato || '', nome: `${i.cliente || (i.clientes || []).join(', ') || 'Sem cliente'} — ${i.nome}`, status: i.status, statusAgora: hoje && hoje.status !== i.status ? hoje.status : '', sumiu: !hoje, responsaveis: resp, responsavelAgora: respAgora && respAgora.join(', ') !== resp.join(', ') ? respAgora.join(', ') || 'sem responsável' : '' }; });
  const gente = [...new Set(todos.flatMap((p) => (p.responsaveis.length ? p.responsaveis : ['—'])))].sort((a, b) => a.localeCompare(b, 'pt-BR')), vis = pessoa ? todos.filter((p) => (p.responsaveis.length ? p.responsaveis : ['—']).includes(pessoa)) : todos;
  return { titulo: `${dm(diaDe(r))} às ${horaDe(r)} · ${pl(vis.length, 'peça', 'peças')}`, pessoas: gente, total: todos.length, grupos: (pessoa ? [pessoa] : gente).map((g) => ({ nome: g, itens: vis.filter((p) => (p.responsaveis.length ? p.responsaveis : ['—']).includes(g)).sort((a, b) => (a.data || '9').localeCompare(b.data || '9')) })).filter((g) => g.itens.length) }; }
// GD-10: o arquivo exportado não termina mais em "| undefined".
export function exportar(r: Registro, d: ReturnType<typeof pecasDoRegistro>): { nome: string; texto: string } { return { nome: `diario_${diaDe(r)}.txt`, texto: [`Diário da operação · ${d.titulo} · ${origemDe(r)}`, '', ...d.grupos.flatMap((g) => [`${g.nome} (${g.itens.length})`, ...g.itens.map((p) => `  ${p.dataTexto} | ${p.formato || '—'} | ${p.nome} | ${p.status}${p.statusAgora ? ` → agora ${p.statusAgora}` : ''}`), ''])].join('\n') }; }
export const AJUDA = 'O diário guarda a foto da produção de cada dia: um registro por dia, com todas as peças como estavam. "Pronta" aqui é Finalizado; "atrasada" segue a regra da Gestão (data vencida, sem contar Segurar Post nem as esquecidas), mas aqui entram também as solicitações, porque o registro guarda as duas; por isso o número é maior que o da Gestão. "N Finalizado" em cada registro são as da semana dele. Abrir um registro mostra o que mudou desde o anterior; "Comparar" faz dele a base dos "eram N".';
