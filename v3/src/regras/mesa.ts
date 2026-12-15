// MESA DE COMANDO e MODO REUNIÃO (inventário v3/inventario/mesa-e-reuniao.md). As contas de renderManagerIntelligence
// (vybe-agenda.js:196) e openMeetingMode (vybe-init.js:108), com os acidentes do §10 corrigidos (ver PROGRESSO.md).
// Módulo puro: recebe as peças já com o risco (regras/risco.ts) e devolve listas e textos. Nenhum dos dois grava.
import { naCarteira, type Carteira } from './demandas.ts';
import { EQUIPES, PESSOAS } from './equipes.ts';
import { diaMes, somarDias, type Peca } from './fila.ts';
import { JANELA_DAS_VENCIDAS } from './filaDoPainel.ts';

export type Risco = { level?: string; label?: string; score?: number; reason?: string; sla_label?: string; hours_in_status?: number | null };
export type ComRisco = Peca & { operational_risk?: Risco };
type Pessoa = { id: string; nome: string };
const pl = (n: number, um: string, varios: string) => (n === 1 ? um : varios);
const primeiro = (n: string) => n.split(' ')[0];

// Pronta = Finalizado, Feito ou Concluído (statusPronto, vybe-gestor.js:2079).
export const pronta = (d: Pick<Peca, 'status'>) => /^(finalizado|feito|conclu[ií]do)$/i.test(String(d.status || '').trim());
// A data de referência (getReferenceDate, :2086): prazo, senão veiculação.
export const dataDe = (d: Pick<Peca, 'prazo_iso' | 'veiculacao_iso'>) => d.prazo_iso || d.veiculacao_iso || '';
const nivel = (d: ComRisco) => d.operational_risk?.level || '';
export const critica = (d: ComRisco) => nivel(d) === 'critical' || nivel(d) === 'high';
const porRisco = <T extends ComRisco>(l: T[]) => l.map((d, i) => [d, i] as const).sort(([a, ia], [b, ib]) => (a.operational_risk?.score ?? 99) - (b.operational_risk?.score ?? 99) || dataDe(a).localeCompare(dataDe(b)) || ia - ib).map(([d]) => d);

// O ESCOPO dos dois Modos: peças de conteúdo abertas, do mês de hoje mais as vencidas dos últimos 31 dias (o mesmo
// recorte do Fechamento do dia), na carteira e das pessoas escolhidas.
// ACIDENTE CORRIGIDO (21): a Reunião ignorava a carteira e escrevia "Toda a operação".
export type Recorte = { carteira: Carteira; pessoas: string[] };
export function escopo(pecas: ComRisco[], f: Recorte, carteiraDe: (c: string) => string, hoje: string): ComRisco[] {
  const desde = somarDias(hoje, -JANELA_DAS_VENCIDAS), mes = hoje.slice(0, 7);
  return pecas.filter((d) => { const data = dataDe(d); return d.origem === 'conteudo' && !pronta(d) && Boolean(data) && (data.slice(0, 7) === mes || (data < hoje && data >= desde)) && naCarteira(d, f.carteira, carteiraDe) && (!f.pessoas.length || d.responsavel_ids.some((p) => f.pessoas.includes(p))); });
}
export const contexto = (f: Recorte, pessoas: Pessoa[], rotuloDaCarteira = '') => {
  const nomes = pessoas.filter((p) => f.pessoas.includes(p.id)).map((p) => primeiro(p.nome)).join(' + ');
  return [nomes || 'Toda a operação', f.carteira !== 'all' && rotuloDaCarteira ? `carteira ${rotuloDaCarteira}` : ''].filter(Boolean).join(' · ');
};

// DEPENDÊNCIAS EXTERNAS (EXTERNAL_PENDING_RULES, vybe-agenda.js:5).
export const EXTERNAS: Record<string, { rotulo: string; proximo: string; pedido: string; externa: boolean }> = {
  'Para aprovação': { rotulo: 'Aprovação', proximo: 'Solicitar aprovação do cliente', pedido: 'a aprovação final deste conteúdo', externa: true },
  'Ag. Aprovação Cliente': { rotulo: 'Aprovação cliente', proximo: 'Fazer follow-up de aprovação', pedido: 'o retorno de aprovação deste conteúdo', externa: true },
  'Falta Info': { rotulo: 'Informação', proximo: 'Solicitar as informações ou materiais pendentes', pedido: 'as informações ou materiais necessários para concluir o conteúdo', externa: true },
  'Ag. Info Cliente': { rotulo: 'Informação cliente', proximo: 'Fazer follow-up das informações solicitadas', pedido: 'as informações solicitadas para avançar com o conteúdo', externa: true },
  Aguardo: { rotulo: 'Retorno', proximo: 'Confirmar com o cliente o que falta para seguir', pedido: 'a confirmação necessária para seguirmos com o conteúdo', externa: true },
  'Alteração': { rotulo: 'Alteração', proximo: 'Solicitar ou alinhar o retorno sobre a alteração', pedido: 'o retorno sobre os ajustes solicitados', externa: true },
  'Ag. Interno': { rotulo: 'Validação interna', proximo: 'Definir quem fará a validação interna', pedido: 'a validação interna necessária para liberar o conteúdo', externa: false },
};
export const externa = (d: Pick<Peca, 'status'>) => Boolean(EXTERNAS[d.status]?.externa);
// O lembrete que "Copiar" põe na área de transferência (pendingFollowUpMessage, :22). Nada é enviado.
// ACIDENTE CORRIGIDO (18): a frase depois de "Olá!" começava com minúscula.
export function lembrete(d: Pick<Peca, 'nome' | 'cliente' | 'status'>): string {
  const regra = EXTERNAS[d.status]; if (!regra) return '';
  const cliente = d.cliente && d.cliente !== '—' ? `, da ${d.cliente}` : '';
  return `${regra.externa ? 'Olá! ' : 'Pendente interno: '}Para avançarmos com “${d.nome}”${cliente}, precisamos de ${regra.pedido}. Assim que recebermos esse retorno, seguiremos com a próxima etapa.`;
}
export const AVISO_DO_LEMBRETE = '✓ Lembrete copiado para enviar no canal de atendimento';
export const SEM_LEMBRETE = 'Não foi possível montar o lembrete desta pendência.';

// QUEM DEVE FAZER O QUÊ (riskActionOwner, vybe-risco.js:68). O solicitante do contexto de status não vem na lista
// de peças; fica o recuo de cada regra.
// ACIDENTES CORRIGIDOS (5 e 6): "Para aprovação" e os cinco status de bloqueio sem regra caíam em "confirmar início e
// proteger o prazo"; agora cada um tem a ação da própria etapa.
export type Dono = { dono: string; origem: string; acao: string };
export function donoDaAcao(d: Peca, nomeDe: (id: string) => string): Dono {
  const resp = (d.responsavel_ids[0] && nomeDe(d.responsavel_ids[0])) || d.responsaveis[0] || '', atual = resp || 'Responsável atual', s = d.status;
  if (!d.responsavel_ids.length && !d.responsaveis.length) return { dono: 'Operação', origem: 'cadastro', acao: 'atribuir um responsável antes de seguir' };
  if (['Falta Info', 'Ag. Info Cliente', 'Aguardo', 'Ag. Aprovação Cliente'].includes(s)) return { dono: 'Atendimento / Cliente', origem: 'cliente', acao: 'cobrar o retorno ou material pendente' };
  if (s === 'Para aprovação') return { dono: 'Atendimento / Cliente', origem: 'cliente', acao: 'pedir a aprovação do cliente' };
  if (s === 'Falta D.A') return { dono: 'Deivid · D.A.', origem: 'direção', acao: 'definir a direção visual necessária' };
  if (s === 'Alteração') return { dono: atual, origem: 'revisão', acao: 'alinhar o ajuste e devolver o próximo passo' };
  if (s === 'Ag. Interno') return { dono: 'Operação', origem: 'interno', acao: 'definir quem valida e liberar a próxima etapa' };
  if (['Cap. Agendada', 'Agendando Cap'].includes(s)) return { dono: atual, origem: 'captação', acao: 'confirmar a captação e o material' };
  if (s === 'Falta OFF') return { dono: atual, origem: 'áudio', acao: 'providenciar o OFF para seguir' };
  if (s === 'Aguardo Redação') return { dono: atual, origem: 'redação', acao: 'cobrar o texto para seguir' };
  if (s === 'Segurar Post') return { dono: atual, origem: 'espera', acao: 'confirmar quando o post pode seguir' };
  if (/^em andamento$/i.test(s.trim())) return { dono: atual, origem: 'execução', acao: 'registrar avanço ou sinalizar uma trava' };
  return { dono: atual, origem: 'execução', acao: 'confirmar início e proteger o prazo' };
}
export const severidade = (d: ComRisco) => (nivel(d) === 'critical' ? 'escalar' : nivel(d) === 'high' ? 'ação hoje' : nivel(d) === 'attention' ? 'atenção' : 'informativo');
// O selo de risco (riskBadgeHtml, :91): nada quando está seguro.
export function selo(d: ComRisco): { sinal: string; texto: string; motivo: string; tom: 'perigo' | 'alerta' | '' } | null {
  const n = nivel(d); if (!n || n === 'safe') return null;
  return { sinal: n === 'critical' ? '⚑' : n === 'high' ? '!' : '◌', texto: String(d.operational_risk?.label || '').replace(/^Prazo /, ''), motivo: d.operational_risk?.reason || '', tom: n === 'critical' ? 'perigo' : n === 'high' ? 'alerta' : '' };
}

// BLOQUEIOS (getBlockerCommandEntries, vybe-agenda.js:152): os 11 status que travam.
export const STATUS_DE_BLOQUEIO = ['Falta Info', 'Ag. Info Cliente', 'Aguardo', 'Alteração', 'Falta D.A', 'Ag. Interno', 'Cap. Agendada', 'Agendando Cap', 'Falta OFF', 'Aguardo Redação', 'Segurar Post'];
export const bloqueada = (d: Pick<Peca, 'status'>) => STATUS_DE_BLOQUEIO.includes(d.status);
// AJUSTE INTERNO (getIntegrityIssues, :56): a primeira regra de cadastro que casar.
export function falhaDeCadastro(d: Peca): string {
  const tem = (l: readonly string[]) => d.responsavel_ids.some((p) => l.includes(p));
  if (!d.responsavel_ids.length) return 'Sem responsável';
  if (d.status === 'Falta D.A' && !tem(EQUIPES.design)) return 'Falta D.A fora do design';
  if (['Para agendar', 'Agendado'].includes(d.status) && !tem(EQUIPES.publicacao)) return 'Publicação sem responsável elegível';
  if (/motion/i.test(d.formato || '') && !d.responsavel_ids.includes(PESSOAS.RERISTON)) return 'Motion fora da edição';
  return '';
}
const daProducao = (d: Peca) => d.grupo_id === 'novo_grupo57911__1' || /produ[cç][aã]o\s*\(foto e v[ií]deo\)/i.test(d.grupo || '');

// A ENTRADA de cada lista: a peça, o próximo passo e se dá para copiar o lembrete.
export type Entrada = { d: ComRisco; proximo: string; copia: boolean };
export type Aba = 'critical' | 'blockers' | 'external' | 'internal' | 'capacity';
export type Sinal = 'risk' | 'external' | 'sla' | 'owner';
export const ABAS: [Aba, string][] = [['critical', 'Resolver hoje'], ['blockers', 'Bloqueios'], ['external', 'Depende do cliente'], ['internal', 'Ajuste interno'], ['capacity', 'Capacidade']];

// ACIDENTES CORRIGIDOS: (1) o contador somava duas vezes a peça crítica que também depende do cliente; (2) o número da
// aba "Depende do cliente" contava as críticas que a lista não mostrava; (3) "Operação estável" aparecia com bloqueios
// ativos; (15) "SLA em atenção" deixava de fora o "Para agendar" com a data vencida.
export function mesa(itens: ComRisco[], nomeDe: (id: string) => string) {
  const usadas = new Set<string>();
  const critical: Entrada[] = porRisco(itens.filter(critica)).map((d) => {
    usadas.add(d.id); const motivo = d.operational_risk?.reason || '';
    return { d, proximo: externa(d) ? `${EXTERNAS[d.status].proximo}${motivo ? ` — ${motivo}` : ''}` : motivo || 'Definir o próximo responsável e destravar o item', copia: externa(d) };
  });
  const external: Entrada[] = itens.filter((d) => externa(d) && !usadas.has(d.id)).map((d) => { usadas.add(d.id); return { d, proximo: EXTERNAS[d.status].proximo, copia: true }; });
  const internas = new Map<string, Entrada>();
  for (const d of itens) { const falha = falhaDeCadastro(d); if (falha && !usadas.has(d.id)) internas.set(d.id, { d, proximo: `Corrigir cadastro: ${falha}`, copia: false }); }
  for (const d of itens) if (d.status === 'Ag. Interno' && !usadas.has(d.id) && !internas.has(d.id)) internas.set(d.id, { d, proximo: 'Definir quem valida internamente e liberar a próxima etapa', copia: false });
  for (const d of itens) if (daProducao(d) && !['Para agendar', 'Agendado'].includes(d.status) && !usadas.has(d.id) && !internas.has(d.id)) internas.set(d.id, { d, proximo: 'Confirmar captação, material ou responsável pela produção', copia: false });
  const ordemInterna = porRisco([...internas.values()].map((e) => e.d)), internal = ordemInterna.map((d) => internas.get(d.id)!);
  const blockers: Entrada[] = porRisco(itens.filter(bloqueada)).map((d) => { const a = donoDaAcao(d, nomeDe); return { d, proximo: `${a.dono}: ${a.acao}`, copia: false }; });
  const emSla = (d: ComRisco) => (d.operational_risk?.hours_in_status ?? 0) >= 24 || /vencido|a data passou/i.test(d.operational_risk?.reason || '');
  const sla = critical.filter((e) => emSla(e.d));
  const semDono: Entrada[] = itens.filter((d) => !d.responsavel_ids.length).map((d) => ({ d, proximo: 'Corrigir cadastro: Sem responsável', copia: false }));
  const todasExternas = itens.filter(externa);
  const prioridade = critical[0] || external[0] || internal[0] || blockers[0] || null;
  const sinais = ([
    ['risk', critical.length, 'risco de prazo', critical[0] ? `${critical[0].d.cliente || 'Sem cliente'} · ${critical[0].d.nome}` : '', 'critical'],
    ['external', todasExternas.length, 'dependências externas', todasExternas[0] ? `${todasExternas[0].cliente || 'Sem cliente'} · ${EXTERNAS[todasExternas[0].status].rotulo}` : '', 'external'],
    ['sla', sla.length, 'SLA em atenção', sla[0] ? `${sla[0].d.operational_risk?.sla_label || 'Prazo vencido'} · ${sla[0].d.nome}` : '', 'critical'],
    ['owner', semDono.length, 'sem responsável', semDono[0] ? `${semDono[0].d.cliente || 'Sem cliente'} · ${semDono[0].d.nome}` : '', 'internal'],
  ] as [Sinal, number, string, string, Aba][]).filter(([, n]) => n > 0).map(([chave, n, rotulo, detalhe, aba]) => ({ chave, n, rotulo, detalhe, aba }));
  const listasDosSinais: Record<Sinal, Entrada[]> = { risk: critical, external: todasExternas.map((d) => ({ d, proximo: EXTERNAS[d.status].proximo, copia: true })), sla, owner: semDono };
  const contagem: Record<Aba, number> = { critical: critical.length, blockers: blockers.length, external: external.length, internal: internal.length, capacity: 0 };
  const alertas = new Set([...critical, ...external, ...internal, ...blockers].map((e) => e.d.id)).size;
  return { listas: { critical, blockers, external, internal } as Record<Exclude<Aba, 'capacity'>, Entrada[]>, listasDosSinais, sinais, contagem, prioridade, alertas };
}
export type Mesa = ReturnType<typeof mesa>;

// Os textos de cada grupo (commandGroupHtml, :131 e a tabela do inventário §3.5).
export const GRUPO: Record<Exclude<Aba, 'capacity'>, { nota: string; vazio: string; tom: string }> = {
  critical: { nota: 'prazo vencido, prazo de hoje ou SLA estourado', vazio: '✓ Nenhum item crítico agora', tom: 'perigo' },
  blockers: { nota: 'quem precisa destravar, por qual motivo e qual é o próximo movimento', vazio: '✓ Nenhum bloqueio ativo no contexto atual', tom: 'roxo' },
  external: { nota: 'aprovação, informação, retorno ou alteração', vazio: '✓ Nenhuma cobrança externa adicional', tom: 'azul' },
  internal: { nota: 'cadastro, captação, responsabilidade ou validação', vazio: '✓ Nenhum ajuste interno prioritário', tom: 'alerta' },
};
export const GRUPO_DO_SINAL: Record<Sinal, { nota: string; vazio: string; tom: string }> = {
  risk: { nota: 'itens críticos por prazo vencido, prazo de hoje ou risco operacional', vazio: '✓ Nenhum risco de prazo no contexto atual', tom: 'perigo' },
  external: { nota: 'itens que precisam de aprovação, informação, retorno ou alteração do cliente', vazio: '✓ Nenhuma dependência externa no contexto atual', tom: 'azul' },
  sla: { nota: 'itens há 24 horas ou mais sem movimento, ou com prazo vencido', vazio: '✓ Nenhum SLA em atenção no contexto atual', tom: 'alerta' },
  owner: { nota: 'itens que precisam de atribuição antes de seguir', vazio: '✓ Nenhuma demanda sem responsável no contexto atual', tom: 'roxo' },
};
export const LINHAS_DA_MESA = 4;
// ACIDENTE CORRIGIDO (8): o "Ver mais" era dividido entre abas e sinais; agora é de cada lista.
export const cortar = <T>(l: T[], inteiro: boolean) => ({ aVista: inteiro ? l : l.slice(0, LINHAS_DA_MESA), botao: l.length > LINHAS_DA_MESA ? (inteiro ? 'Mostrar menos' : `Ver mais ${l.length - LINHAS_DA_MESA}`) : '' });
export const tituloDoBotao = (ctx: string, n: number) => `Mesa de comando · ${ctx} · ${n} ${pl(n, 'alerta', 'alertas')}`;
export const SEM_SINAIS = 'Nenhum bloqueio precisa de decisão agora.';
export const ESTAVEL = { titulo: 'Operação estável', texto: 'Nenhum bloqueio prioritário identificado.' };
export const prazoDaLinha = (d: Peca) => (dataDe(d) ? `Prazo ${diaMes(dataDe(d))}` : '');
export const acaoDaLinha = (d: ComRisco, nomeDe: (id: string) => string) => { const a = donoDaAcao(d, nomeDe); return { texto: `${severidade(d)} para ${a.dono}`, dica: `Próxima ação: ${a.acao}` }; };

// CAPACIDADE DA EQUIPE (commandTeamRailHtml, :139 e operatorOperationalSignal, vybe-perfis.js:23): tudo o que está
// aberto com a pessoa, de qualquer mês, peças e solicitações. O chip filtra a semana pela pessoa.
// ACIDENTE CORRIGIDO (11): a nota mandava clicar em chips que não tinham clique.
export const EQUIPE_DA_CAPACIDADE: string[] = [PESSOAS.PAULO, PESSOAS.VINICIUS, PESSOAS.EWERTON_L, PESSOAS.RERISTON, PESSOAS.DEIVID, PESSOAS.BEATRIZ, PESSOAS.TAINARA, PESSOAS.BRENO, PESSOAS.EDUARDO, PESSOAS.JADY];
const STATUS_COM_SLA = ['Para aprovação', 'Ag. Aprovação Cliente', 'Ag. Interno', 'Falta Info', 'Ag. Info Cliente', 'Aguardo', 'Alteração', 'Falta D.A', 'Agendando Cap', 'Cap. Agendada', 'Falta OFF', 'Aguardo Redação', 'Segurar Post'];
export type SinalDaPessoa = { texto: string; tom: 'vazio' | 'perigo' | 'ativa' | 'espera' | 'fila'; criticos: number; espera: number; fila: number };
export function sinalDaPessoa(itens: ComRisco[]): SinalDaPessoa {
  const criticos = itens.filter(critica).length, espera = itens.filter((d) => STATUS_COM_SLA.includes(d.status)).length, fila = itens.length;
  if (!fila) return { texto: 'Sem fila', tom: 'vazio', criticos, espera, fila };
  if (criticos) return { texto: `${criticos} ${pl(criticos, 'crítico', 'críticos')}`, tom: 'perigo', criticos, espera, fila };
  if (itens.some((d) => /^em andamento$/i.test(d.status.trim()))) return { texto: `${fila} ${pl(fila, 'ativa', 'ativas')}`, tom: 'ativa', criticos, espera, fila };
  if (espera) return { texto: `${espera} em espera`, tom: 'espera', criticos, espera, fila };
  return { texto: `${fila} na fila`, tom: 'fila', criticos, espera, fila };
}
export function capacidadeDaEquipe(todas: ComRisco[], pessoas: Pessoa[], escolhidas: string[]) {
  const daEquipe = pessoas.filter((p) => EQUIPE_DA_CAPACIDADE.includes(p.id)), base = (daEquipe.length ? daEquipe : pessoas).filter((p) => !escolhidas.length || escolhidas.includes(p.id));
  const abertas = todas.filter((d) => !pronta(d));
  return base.map((p) => ({ ...p, sinal: sinalDaPessoa(abertas.filter((d) => d.responsavel_ids.includes(p.id))) }))
    .sort((a, b) => b.sinal.criticos - a.sinal.criticos || b.sinal.espera - a.sinal.espera || b.sinal.fila - a.sinal.fila || a.nome.localeCompare(b.nome));
}
export const NOTA_DA_CAPACIDADE = 'A capacidade é apresentada por alerta operacional, com tudo o que está aberto com cada pessoa. Clique numa pessoa para filtrar a semana por ela.';

// MODO REUNIÃO (openMeetingMode, vybe-init.js:108).
// A CAPACIDADE DA CÉLULA CRIATIVA (daCapacitySignal, vybe-perfis.js:217): pontos por complexidade do que vence na
// semana de hoje (segunda a domingo, pelo prazo), peças e solicitações abertas.
// ACIDENTE CORRIGIDO (26): a semana vinha das escolhas de outra tela (o DA Controler), sem rótulo.
const formatoDe = (d: Peca) => { const f = d.formato && d.formato !== '—' ? d.formato : '', n = (d.nome || '').toLowerCase(); return f || (/reels|vídeo|video/.test(n) ? 'Reels' : /carrossel/.test(n) ? 'Carrossel' : /fotografia|foto/.test(n) ? 'Fotografia' : /card/.test(n) ? 'Card' : 'Conteúdo'); };
export const disciplinaDaPessoa = (id: string) => ((EQUIPES.audiovisual as readonly string[]).includes(id) ? 'Audiovisual' : 'Design');
export function pesoDe(d: Peca, disciplina: string): number { const f = formatoDe(d).toLowerCase(); return disciplina === 'Audiovisual' ? (/reels|vídeo|video|motion/.test(f) ? 3 : 2) : /carrossel/.test(f) ? 2 : 1; }
function tipoDeTrabalho(d: Peca, disciplina: string): string {
  const f = formatoDe(d).toLowerCase();
  if (disciplina === 'Audiovisual') return /motion/.test(f) ? 'Motion' : /capta|fotografia|foto/.test(f) ? 'Captação' : /reels|vídeo|video/.test(f) ? 'Edição / Reels' : 'Audiovisual';
  return /carrossel/.test(f) ? 'Carrosséis' : /fotografia|foto/.test(f) ? 'Fotografia' : /card/.test(f) ? 'Cards' : 'Design geral';
}
export function semanaDe(hoje: string): [string, string] { const [a, m, d] = hoje.split('-').map(Number), dia = new Date(a, m - 1, d).getDay(), seg = somarDias(hoje, dia === 0 ? -6 : 1 - dia); return [seg, somarDias(seg, 6)]; }
export function cargaDe(itens: Peca[], id: string) {
  const disciplina = disciplinaDaPessoa(id), limite = disciplina === 'Audiovisual' ? 24 : 14, tipos = new Map<string, number>();
  let pontos = 0;
  for (const d of itens) { const p = pesoDe(d, disciplina); pontos += p; const t = tipoDeTrabalho(d, disciplina); tipos.set(t, (tipos.get(t) || 0) + p); }
  const composicao = [...tipos].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 2).map(([t, n]) => `${t} ${n}`).join(' · ') || 'sem carga';
  return { disciplina, pontos, composicao, estado: (pontos >= limite ? 'saturada' : pontos >= Math.round(limite * 0.7) ? 'atenção' : 'estável') as 'saturada' | 'atenção' | 'estável' };
}
export const LINHAS_DA_REUNIAO = 6;
export function reuniao(itens: ComRisco[], todas: ComRisco[], pessoas: Pessoa[], hoje: string, nomeDe: (id: string) => string) {
  const critical = porRisco(itens.filter(critica)), blockers = porRisco(itens.filter(bloqueada));
  const dueToday = itens.filter((d) => dataDe(d) === hoje && !['Para agendar', 'Agendado'].includes(d.status));
  const principal = critical[0] || blockers[0] || dueToday[0] || null;
  const celula = [...EQUIPES.audiovisual, ...EQUIPES.design] as string[], daCelula = pessoas.filter((p) => celula.includes(p.id)).sort((a, b) => celula.indexOf(a.id) - celula.indexOf(b.id));
  const abertas = todas.filter((d) => !pronta(d) && d.responsavel_ids.some((p) => celula.includes(p)));
  const [de, ate] = semanaDe(hoje);
  const capacidade = daCelula.map((p) => ({ id: p.id, nome: primeiro(p.nome), ...cargaDe(abertas.filter((d) => d.responsavel_ids.includes(p.id) && Boolean(d.prazo_iso) && d.prazo_iso >= de && d.prazo_iso <= ate), p.id) }));
  // ACIDENTE CORRIGIDO (25): a peça com duas pessoas da célula contava duas vezes em "em execução".
  const emExecucao = abertas.filter((d) => /^em andamento$/i.test(d.status.trim())).length;
  const frase = (d: ComRisco) => { const a = donoDaAcao(d, nomeDe); return `${d.cliente || 'Sem cliente'} · ${a.dono} deve ${a.acao}.`; };
  return {
    principal: principal ? { d: principal, frase: frase(principal) } : null, capacidade, semana: `semana de ${diaMes(de)} a ${diaMes(ate)}, pelo prazo`,
    metricas: [[critical.length, 'ação hoje'], [blockers.length, pl(blockers.length, 'bloqueio', 'bloqueios')], [dueToday.length, pl(dueToday.length, 'vence hoje', 'vencem hoje')], [emExecucao, 'em execução']] as [number, string][],
    colunas: [
      { titulo: 'Ação hoje', itens: critical, vazio: 'Nenhuma ação crítica para esta reunião.' },
      { titulo: 'Bloqueios e donos', itens: blockers, vazio: 'Nenhum bloqueio ativo.' },
      { titulo: 'Entregas do dia', itens: dueToday, vazio: 'Nenhuma entrega operacional vence hoje.' },
    ],
  };
}
// ACIDENTE CORRIGIDO (28): o que passava de 6 linhas sumia sem aviso.
export const cortarDaReuniao = <T>(l: T[]) => ({ aVista: l.slice(0, LINHAS_DA_REUNIAO), mais: l.length > LINHAS_DA_REUNIAO ? `+ ${l.length - LINHAS_DA_REUNIAO} no painel` : '' });
export const cabecaDaReuniao = (ctx: string, n: number) => `${ctx} · ${n} ${pl(n, 'demanda aberta', 'demandas abertas')} no contexto`;
export const TEXTOS_DA_REUNIAO = {
  sobre: 'Vybe OS · Modo reunião', titulo: 'Operação em uma linha de decisão', estavel: 'Operação estável', semEscalacao: 'Nenhuma escalação crítica no contexto atual.',
  capacidade: 'Capacidade da célula criativa · estimativa por complexidade', pe: 'Use esta visão para conduzir a reunião. As demandas só abrem quando você clicar conscientemente em um contexto.',
};
