// GESTÃO › AUTOMAÇÕES (rota `automacoes`; inventário v3/inventario/gestao-ia-automacoes-conta.md §4): as regras que
// movem as demandas sozinhas, as falhas e o registro do que elas fizeram. Nesta parte: ler, buscar, filtrar, ligar e
// desligar, excluir, tentar de novo uma falha, o diagnóstico e a manutenção. O construtor de regra fica na segunda
// parte. O motor das regras é do servidor; aqui fica o que a tela mostra. Acidentes corrigidos (GA-n) no ponto.
import { pl } from './clientes.ts';

type Item = { chave: string; rotulo: string };
export type Catalogos = { status?: Item[]; captacao?: Item[]; grupos?: Item[]; pessoas?: Item[]; formatos?: Item[] };
export type Gatilho = { tipo: 'status' | 'captacao' | 'data'; para?: string; de?: string; campo?: 'prazo' | 'veiculacao'; dias?: number; hora?: string };
export type Condicao = Partial<Record<'formato_em' | 'formato_apenas' | 'formato_nao_em' | 'captacao_em' | 'board_em' | 'grupo_em' | 'status_nao_em' | 'status_em', string[]>>;
export type Acao = { tipo: 'grupo' | 'status' | 'captacao' | 'responsaveis' | 'update' | 'notificar'; para?: string; modo?: 'replace' | 'add'; pessoas?: string[]; texto?: string };
export type Regra = { id: number; nome: string; ativa: boolean; ordem: number; gatilho: Gatilho; condicao?: Condicao | null; acoes: Acao[]; origem?: string | null; execucoes_total?: number; execucoes_30_dias?: number; ultima_em?: string | null };
export type Execucao = { id: number; em: string; automacao: string; titulo?: string | null; monday_item_id?: string; feitas?: string[]; evento?: { tipo?: string; de?: string; para?: string; campo?: string } | null };
export type Falha = { ocorrencia: string; motivo: string; ultima_falha_em?: string; tentativas?: number; item: string; titulo?: string; clientes?: string; status_anterior?: string; status_destino?: string; resolvida_em?: string | null; estado: 'pendente' | 'resolvida' | 'removida' | 'superada'; total?: number };

const nome = (l: Item[] | undefined, k?: string) => (l || []).find((x) => x.chave === k)?.rotulo || k || '', lista = (l: Item[] | undefined, ks: string[], e = 'ou') => { const n = ks.map((k) => nome(l, k)); return n.length > 1 ? `${n.slice(0, -1).join(', ')} ${e} ${n[n.length - 1]}` : n[0] || ''; };
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`, naBahia = (iso?: string | null) => { const t = Date.parse(iso || ''); return Number.isFinite(t) ? new Date(t - 3 * 3600_000).toISOString() : ''; };
export const quando = (iso: string | null | undefined, hoje: string) => { const b = naBahia(iso); return !b ? '' : b.slice(0, 10) === hoje ? `hoje ${b.slice(11, 16)}` : `${dm(b)} ${b.slice(11, 16)}`; };

// ---------- as frases ----------
export function fraseDoGatilho(g: Gatilho, C: Catalogos): string {
  if (g.tipo === 'data') { const d = Number(g.dias) || 0, c = g.campo === 'veiculacao' ? ['a veiculação', 'da veiculação'] : ['o prazo', 'do prazo']; return d < 0 ? `${-d === 1 ? 'faltar 1 dia' : `faltarem ${-d} dias`} para ${c[0]}` : d > 0 ? `${c[0]} tiver passado há ${pl(d, 'dia', 'dias')}` : `chegar o dia ${c[1]}`; }
  const l = g.tipo === 'captacao' ? C.captacao : C.status, oQue = g.tipo === 'captacao' ? 'a captação' : 'o status';
  return !g.para ? '' : g.de ? `${oQue} passar de "${nome(l, g.de)}" para "${nome(l, g.para)}"` : `${oQue} virar "${nome(l, g.para)}"`; }
// GA-5: todas as condições que o motor entende aparecem na frase (antes só duas; a regra parecia mais ampla do que é).
export function fraseDaCondicao(c: Condicao | null | undefined, C: Catalogos): string { if (!c) return ''; const tem = (k: keyof Condicao) => (c[k] || []).length > 0;
  return [tem('formato_em') ? `o formato for ${lista(C.formatos, c.formato_em!)}` : '', tem('formato_apenas') ? `o formato for só ${lista(C.formatos, c.formato_apenas!)}` : '', tem('formato_nao_em') ? `o formato não for ${lista(C.formatos, c.formato_nao_em!, 'nem')}` : '', tem('captacao_em') ? `a captação for ${lista(C.captacao, c.captacao_em!)}` : '',
    tem('grupo_em') ? `a peça estiver em ${lista(C.grupos, c.grupo_em!)}` : '', tem('board_em') ? `a peça for ${c.board_em!.length === 1 ? 'do quadro' : 'dos quadros'} ${c.board_em!.join(' ou ')}` : '', tem('status_em') ? `o status for ${lista(C.status, c.status_em!)}` : '', tem('status_nao_em') ? `o status não for ${lista(C.status, c.status_nao_em!, 'nem')}` : ''].filter(Boolean).join(', e '); }
export function fraseDaAcao(a: Acao, C: Catalogos): string { const gente = lista(C.pessoas, a.pessoas || [], 'e');
  return a.tipo === 'grupo' ? `move para ${nome(C.grupos, a.para)}` : a.tipo === 'status' ? `muda o status para "${nome(C.status, a.para)}"` : a.tipo === 'captacao' ? `muda a captação para "${nome(C.captacao, a.para)}"` : a.tipo === 'update' ? 'escreve um comentário na peça' : a.tipo === 'notificar' ? 'avisa quem é responsável'
    : a.modo === 'add' ? (gente ? `chama também ${gente}` : 'não chama ninguém') : gente ? `passa a responsabilidade para ${gente}` : 'tira o responsável da peça'; }
export const fraseDaRegra = (r: Regra, C: Catalogos) => { const c = fraseDaCondicao(r.condicao, C); return `Quando ${fraseDoGatilho(r.gatilho, C) || 'o gatilho for escolhido'}${c ? `, só se ${c}` : ''} → então ${r.acoes.map((a) => fraseDaAcao(a, C)).join(' e ') || 'nada'}`; };

// ---------- a saúde de cada regra ----------
export type Saude = { tipo: 'desligada' | 'nunca' | 'trabalhando' | 'parada'; selo: string; extenso: string };
// GA-7: o que se conta são disparos (uma regra rodando numa peça), não ações. GA-8: a última vez vem da própria regra.
export function saude(r: Regra, hoje: string): Saude { const t = r.execucoes_total || 0, m = r.execucoes_30_dias || 0, ult = r.ultima_em ? ` · última ${quando(r.ultima_em, hoje)}` : '';
  if (!r.ativa) return { tipo: 'desligada', selo: 'Desligada', extenso: `Desligada · ${t ? `chegou a disparar ${pl(t, 'vez', 'vezes')}${ult}` : 'nunca chegou a disparar'}` };
  if (!t) return { tipo: 'nunca', selo: 'Nunca disparou', extenso: `Nunca disparou · ${r.gatilho.tipo === 'data' ? 'depende da varredura diária' : r.gatilho.tipo === 'captacao' ? 'depende de alguém mexer na captação' : r.gatilho.de ? 'a passagem exata ainda não aconteceu' : 'esse status ainda não foi usado'}` };
  return m ? { tipo: 'trabalhando', selo: '', extenso: `Trabalhando · disparou ${pl(m, 'vez', 'vezes')} em 30 dias${ult}` } : { tipo: 'parada', selo: 'Parada', extenso: `Parada · já disparou ${pl(t, 'vez', 'vezes')}, nenhuma em 30 dias${ult}` }; }

// ---------- topo, números, filtro ----------
export const frase = (l: Regra[]) => `regras que movem as demandas sozinhas · ${l.length ? `${pl(l.length, 'regra', 'regras')}, ${pl(l.filter((r) => r.ativa).length, 'ligada', 'ligadas')}` : 'nenhuma regra ainda'}`;
export const ajuda = (l: Regra[]) => ['Uma regra tem três partes: quando (o gatilho), se (a condição) e então (o que acontece). Todo mundo lê; só quem administra cria, liga e desliga.', 'A coluna Prioridade não é escrita à mão: é o espelho da veiculação. Atrasado, hoje ou amanhã é Crítica; 2 a 3 dias, Alta; 4 a 7 dias, Média; 8 dias ou mais, Baixa. Sobe e desce sozinha na varredura da madrugada; peça finalizada ou sem veiculação não é tocada.',
  ...(!l.length || l.some((r) => r.ativa && r.gatilho.tipo === 'data') ? ['As regras por data rodam numa varredura por dia, de madrugada, e não na hora que estiver escrita nelas.'] : [])];
export type EstadoDasFalhas = { lendo: boolean; erro: string; lista: Falha[] };
const pendentes = (f: EstadoDasFalhas) => f.lista.filter((x) => x.estado === 'pendente');
// GA-11: quando a consulta de falhas não volta, o número diz isso (antes mostrava "0 · nenhuma").
export function numeros(l: Regra[], f: EstadoDasFalhas, admin: boolean) { const lig = l.filter((r) => r.ativa).length, d30 = l.reduce((t, r) => t + (r.execucoes_30_dias || 0), 0), p = pendentes(f).length;
  return [{ id: 'lig', rotulo: 'Regras ligadas', valor: `${lig}`, de: `/${l.length}`, sub: admin ? (lig ? 'movem sozinhas' : 'nada se move sozinho') : 'só quem administra altera', tom: '' }, { id: 'disp', rotulo: 'Disparos em 30 dias', valor: String(d30), de: '', sub: d30 ? 'vezes que uma regra rodou numa peça' : 'nenhum no período', tom: '' },
    { id: 'fal', rotulo: 'Falhas', valor: f.lendo ? '…' : f.erro ? '!' : String(p), de: '', sub: f.lendo ? 'consultando' : f.erro ? 'a consulta não voltou' : p ? 'esperando alguém' : 'nenhuma', tom: f.erro || p ? 'perigo' : '' }]; }
export const FILTROS = [['todas', 'Todas'], ['ligadas', 'Ligadas'], ['desligadas', 'Desligadas'], ['trabalhando', 'Trabalhando'], ['parada', 'Paradas'], ['nunca', 'Nunca dispararam']] as const;
const passa = (r: Regra, f: string, hoje: string) => (f === 'ligadas' ? r.ativa : f === 'desligadas' ? !r.ativa : f === 'todas' ? true : saude(r, hoje).tipo === f);
export const fichas = (l: Regra[], hoje: string) => FILTROS.map(([id, n]) => ({ id, nome: n, n: l.filter((r) => passa(r, id, hoje)).length })).filter((x, i) => i < 3 || x.n > 0);
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function filtrar(l: Regra[], filtro: string, busca: string, C: Catalogos, hoje: string) { const b = semAcento(busca.trim()); return l.filter((r) => passa(r, filtro, hoje) && (!b || semAcento(`${r.nome} ${fraseDaRegra(r, C)}`).includes(b))); }
export const linha = (r: Regra, C: Catalogos, hoje: string) => { const s = saude(r, hoje); return { id: r.id, nome: r.nome, ativa: r.ativa, frase: fraseDaRegra(r, C), selo: s.selo, tomDoSelo: s.tipo === 'parada' ? 'alerta' : '', extenso: s.extenso, disparos: pl(r.execucoes_total || 0, 'disparo', 'disparos'), origem: r.origem || '', deData: r.gatilho.tipo === 'data' }; };
export const VAZIO = { titulo: 'Nenhuma regra ainda', texto: 'Uma regra move, atribui ou avisa sozinha quando uma peça muda.', deQuemNaoAdministra: ' Quando quem administra criar uma, ela aparece aqui.', passos: [['Quando', 'O gatilho: a peça mudou de status, a captação mudou ou uma data chegou.'], ['Se', 'A condição: de qual formato, de qual grupo, em qual status.'], ['Então', 'O que acontece: mover, atribuir a alguém ou avisar.']] };

// ---------- a lateral ----------
const temAcao = (r: Regra, tipos: string[]) => r.acoes.some((a) => tipos.includes(a.tipo));
// GA-13: "Avisar" é avisar quem é responsável (não existe aviso em grupo). GA-7: a mesma regra conta em mais de um grupo, e a tela diz.
export const podeFazer = (l: Regra[]) => [['Mover', 'trocar o grupo ou o status da peça', ['grupo', 'status', 'captacao']], ['Atribuir', 'dar ou somar um dono', ['responsaveis']], ['Avisar', 'quem é responsável, ou comentar na peça', ['notificar', 'update']]].map(([n, sub, tipos]) => ({ nome: n as string, sub: sub as string, n: l.filter((r) => temAcao(r, tipos as string[])).reduce((t, r) => t + (r.execucoes_30_dias || 0), 0) }));
export const pedeAcao = (l: Regra[], hoje: string) => l.map((r) => ({ r, s: saude(r, hoje) })).filter((x) => x.s.tipo === 'desligada' || x.s.tipo === 'parada').map((x) => ({ id: x.r.id, texto: `${x.s.tipo === 'desligada' ? 'Desligada' : 'Parada'} · ${x.r.nome}`, sub: x.s.extenso.split(' · ').slice(1).join(' · '), ligar: x.s.tipo === 'desligada' }));
export function laranja(f: EstadoDasFalhas) { const p = pendentes(f); if (!p.length) return null; const motivos = new Set(p.map((x) => x.motivo));
  return { numero: String(p.length), frase: `${p.length === 1 ? 'falha espera alguém' : 'falhas esperam alguém'}${motivos.size === 1 ? `: ${p[0].motivo}` : ''}`, apoio: p.length === 1 ? [p[0].titulo || 'peça sem título', p[0].clientes].filter(Boolean).join(' · ') : '', uma: p.length === 1 ? p[0] : null, botao: p.length === 1 ? '' : `Ver as ${p.length}` }; }

// ---------- as falhas ----------
const ESTADO: Record<string, [string, string]> = { pendente: ['Pendente', 'perigo'], resolvida: ['Resolvida', 'pronto'], superada: ['Etapa alterada', ''], removida: ['Atividade removida', ''] };
export const TEXTO_DAS_FALHAS = 'Status de Produção e Demandas que não conseguiram seguir. As resolvidas ficam no histórico; até 100, com as pendentes primeiro.';
// GA-18: a contagem diz quando a lista está cortada.
export function falhas(f: Falha[], hoje: string) { const total = f[0]?.total ?? f.length;
  return { contagem: total > f.length ? `Exibindo as ${f.length} mais importantes de ${total} ocorrências.` : pl(f.length, 'ocorrência', 'ocorrências') + '.', linhas: f.map((x) => ({ chave: x.ocorrencia, falha: x, titulo: x.titulo || '(sem título)', clientes: x.clientes || '', passo: [x.status_anterior, x.status_destino].filter(Boolean).join(' → '), estado: (ESTADO[x.estado] || ['Indisponível', ''])[0], tom: (ESTADO[x.estado] || ['', ''])[1], motivo: x.motivo,
    sub: `${pl(x.tentativas || 1, 'tentativa com falha', 'tentativas com falha')} · ${quando(x.ultima_falha_em, hoje)}${x.estado === 'resolvida' && x.resolvida_em ? ` · resolvida em ${quando(x.resolvida_em, hoje)}` : x.estado === 'superada' ? ' · a etapa atual impede retomar este evento antigo' : ''}`, podeTentar: x.estado === 'pendente', podeVer: x.estado !== 'removida' })) }; }
export const SEM_FALHAS = 'Nenhuma falha registrada. Quando uma regra não consegue rodar, a falha aparece aqui com o motivo, e nada é movido.';
export const corpoDeRetomar = (f: Falha) => ({ acao: 'retomar_encaminhamento', item: f.item, ocorrencia: f.ocorrencia });
export const avisoDeRetomar = (r: { aplicadas?: number; ja_aplicado?: boolean }) => (r.ja_aplicado ? 'Este encaminhamento já foi aplicado; nenhuma ação foi duplicada.' : (r.aplicadas || 0) > 0 ? 'Encaminhamento concluído.' : 'Nenhuma regra ativa se aplica a esta etapa. Confira o diagnóstico.');

// ---------- "Por que não rodou?" ----------
export type Simulacao = { evento?: { tipo?: string; de?: string | null; para?: string | null }; dispararia?: { id: number; nome: string }[]; descartadas?: { id: number; nome: string; motivo: string }[] };
const RECUSA: Record<string, string> = { gatilho: 'o gatilho dela é outra mudança', 'condição': 'a condição dela não bate com esta peça', condicao: 'a condição dela não bate com esta peça', desligada: 'está desligada', interrompida: 'uma regra antes dela encerrou a fila' };
export const bloco = (titulo: string, s: Simulacao, C: Catalogos) => { const l = s.evento?.tipo === 'captacao' ? C.captacao : C.status, e = s.evento;
  return { titulo, contexto: e?.para ? `última mudança: ${e.de ? `de "${nome(l, e.de)}" ` : ''}para "${nome(l, e.para)}"` : 'sem mudança registrada', aplicam: (s.dispararia || []).map((r) => r.nome), naoPegaram: (s.descartadas || []).map((r) => ({ nome: r.nome, porque: RECUSA[r.motivo] || r.motivo })) }; };
export const corpoDeSimular = (item: string, tipo: 'status' | 'captacao') => ({ conteudo_id: item, evento: { tipo } });

// ---------- as últimas ações ----------
// GA-12: a captação usa o nome dela (antes saía com nome de status, ou a chave crua).
export function ultimas(l: Execucao[], C: Catalogos, hoje: string) { const feita = (f: string) => { const [t, v] = f.split(':'); return t === 'grupo' ? `move para ${nome(C.grupos, v)}` : t === 'status' ? `status vira ${nome(C.status, v)}` : t === 'captacao' ? `captação vira ${nome(C.captacao, v)}` : t === 'responsaveis' ? (v === 'add' ? 'chama mais gente' : 'troca quem é responsável') : t === 'update' ? 'comentário na peça' : t === 'notificar' ? 'aviso enviado' : f; };
  const selo = (f?: string) => { const t = (f || '').split(':')[0]; return t === 'grupo' ? 'Moveu' : t === 'responsaveis' ? 'Atribuiu' : t === 'notificar' || t === 'update' ? 'Avisou' : t === 'status' || t === 'captacao' ? 'Mudou' : 'Disparou'; };
  return l.map((x) => { const e = x.evento, cat = e?.tipo === 'captacao' ? C.captacao : C.status; return { id: x.id, selo: selo(x.feitas?.[0]), titulo: x.titulo || '(conteúdo removido)', feito: (x.feitas || []).map(feita).join(' · '), hora: quando(x.em, hoje).replace(/^hoje /, ''),
    regra: `${x.automacao} · ${e?.tipo === 'data' ? `por ${e.campo === 'veiculacao' ? 'veiculação' : 'prazo'}` : e?.para ? `${e.de ? `${nome(cat, e.de)} → ` : ''}${nome(cat, e.para)}` : 'sem evento'}` }; }); }
export const SEM_ULTIMAS = 'Nenhuma regra disparou ainda. Cada vez que uma regra rodar numa peça aparece aqui, com a peça e a hora.';

// ---------- ligar, desligar, excluir ----------
// Ligar e desligar regrava a regra inteira (é o que o servidor pede); a tela relê a regra antes, para não desfazer a
// edição de outra pessoa (GA-3).
export const corpoDeAlternar = (r: Regra) => ({ id: r.id, nome: r.nome, ordem: r.ordem, ativa: !r.ativa, gatilho: r.gatilho, condicao: r.condicao || null, acoes: r.acoes });
export const perguntaDeDesligar = (r: Regra) => ({ titulo: `Desligar "${r.nome}"?`, texto: 'Ela para de rodar na próxima mudança. Continua registrada e dá para religar.', confirmar: 'Desligar' });
// GA-2: a recusa genérica do servidor ganha a causa mais provável.
export const erroDeAlternar = (msg: string) => (/algo falhou/i.test(msg) ? 'O servidor recusou. O mais comum é a regra citar um grupo que não existe mais: edite os destinos ou exclua a regra.' : msg);
// GA-17: a pergunta avisa que o registro perde o nome da regra.
export const perguntaDeExcluir = (r: Regra) => ({ titulo: `Excluir "${r.nome}"?`, texto: `Se a ideia é só parar de rodar, use "desligar": assim a regra continua registrada e dá para religar depois. Excluída, ${r.execucoes_total ? `os ${r.execucoes_total} disparos dela ficam no registro como "(regra excluída)"` : 'ela some da lista'}.`, confirmar: 'Excluir de vez', perigo: true });

// ---------- manutenção ----------
export type Recalculo = { consideradas?: number; ja_certas?: number; sem_etiqueta?: number; mudancas?: number; distribuicao?: Record<string, number>; aplicadas?: number };
const LIMITE = 600;
// GA-9: sem a promessa do Monday (que não recebe nada), com o limite de 600 por vez e as peças sem etiqueta ditos.
export const perguntaDeRecalcular = (s: Recalculo) => ({ titulo: `Recalcular a prioridade de ${pl(s.mudancas || 0, 'peça', 'peças')}?`, texto: `De ${s.consideradas || 0} peças abertas com data de veiculação, ${s.ja_certas || 0} já estão certas. Como fica o quadro depois: ${Object.entries(s.distribuicao || {}).map(([k, n]) => `${n} ${k}`).join(' · ')}.${(s.mudancas || 0) > LIMITE ? ` Só ${LIMITE} mudam por vez: repita depois para as outras.` : ''}${s.sem_etiqueta ? ` ${pl(s.sem_etiqueta, 'peça fica', 'peças ficam')} de fora por não ter a etiqueta de prioridade.` : ''}`, confirmar: 'Recalcular' });
export const nadaARecalcular = (s: Recalculo) => `Nada a mudar: ${s.consideradas || 0} peças já estão com a prioridade que a veiculação pede.`;
export const avisoDeRecalcular = (r: Recalculo) => `${pl(r.aplicadas || 0, 'prioridade refeita', 'prioridades refeitas')}.`;
// GA-10: a pergunta diz que as importadas editadas aqui voltam ao código e que as que saíram do código são apagadas.
export const PERGUNTA_DE_SINCRONIZAR = { titulo: 'Sincronizar as regras do sistema?', texto: 'As regras que vieram do Monday voltam ao que está no código: as que você editou aqui são sobrescritas, as que saíram do código são APAGADAS e as novas entram. Regras criadas aqui no painel não são tocadas.', confirmar: 'Sincronizar', perigo: true };
export const avisoDeSincronizar = (r: { criadas?: number; atualizadas?: number; removidas?: string[] }) => `Regras sincronizadas: ${pl(r.criadas || 0, 'nova', 'novas')}, ${pl(r.atualizadas || 0, 'corrigida', 'corrigidas')}, ${pl((r.removidas || []).length, 'apagada', 'apagadas')}${(r.removidas || []).length ? ` (${r.removidas!.join(', ')})` : ''}.`;

// ---------- o construtor (nova regra, editar regra) ----------
export type Rascunho = { id: number | null; nome: string; ordem: number | ''; ativa: boolean; gatilho: Gatilho; condicao: Condicao | null; acoes: Acao[] };
const copia = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
export const rascunhoNovo = (): Rascunho => ({ id: null, nome: '', ordem: 50, ativa: true, gatilho: { tipo: 'status', para: '' }, condicao: null, acoes: [] });
export const rascunhoDe = (r: Regra): Rascunho => ({ id: r.id, nome: r.nome || '', ordem: Number(r.ordem) || 50, ativa: r.ativa !== false, gatilho: copia(r.gatilho || { tipo: 'status', para: '' }), condicao: r.condicao ? copia(r.condicao) : null, acoes: copia(r.acoes || []) });
export const TIPOS_DE_GATILHO = [['status', 'um status mudar'], ['captacao', 'a captação mudar'], ['data', 'chegar uma data']] as const;
export const comTipo = (r: Rascunho, tipo: Gatilho['tipo']): Rascunho => (r.gatilho.tipo === tipo ? r : { ...r, gatilho: tipo === 'data' ? { tipo, campo: 'prazo', dias: -1 } : { tipo, para: '' } });
// GA-6: uma regra importada com outro número de dias mostra o valor de verdade (antes abria dizendo "3 dias antes").
export function momentos(dias: number | undefined): [number, string][] { const base: [number, string][] = [[-3, '3 dias antes'], [-2, '2 dias antes'], [-1, '1 dia antes'], [0, 'no próprio dia'], [1, '1 dia depois']], d = Number(dias);
  return Number.isFinite(d) && !base.some(([n]) => n === d) ? [...base, [d, `${pl(Math.abs(d), 'dia', 'dias')} ${d < 0 ? 'antes' : 'depois'} (veio do Monday)`] as [number, string]].sort((a, b) => a[0] - b[0]) : base; }
// GA-5: as condições que o motor entende e que têm catálogo aparecem todas (antes só formato e grupo).
export const CONDICOES: { campo: keyof Condicao; rotulo: string; catalogo: keyof Catalogos; vazio: string; mais?: boolean }[] = [{ campo: 'formato_em', rotulo: 'O formato for', catalogo: 'formatos', vazio: 'qualquer formato' }, { campo: 'grupo_em', rotulo: 'A peça estiver em', catalogo: 'grupos', vazio: 'qualquer grupo' },
  { campo: 'formato_apenas', rotulo: 'O formato for só', catalogo: 'formatos', vazio: 'sem esta condição', mais: true }, { campo: 'formato_nao_em', rotulo: 'O formato não for', catalogo: 'formatos', vazio: 'sem esta condição', mais: true }, { campo: 'captacao_em', rotulo: 'A captação for', catalogo: 'captacao', vazio: 'qualquer captação', mais: true },
  { campo: 'status_em', rotulo: 'O status for', catalogo: 'status', vazio: 'qualquer status', mais: true }, { campo: 'status_nao_em', rotulo: 'O status não for', catalogo: 'status', vazio: 'sem esta condição', mais: true }];
export const temMais = (r: Rascunho) => CONDICOES.some((c) => c.mais && (r.condicao?.[c.campo] || []).length > 0) || (r.condicao?.board_em || []).length > 0;
export function comCondicao(r: Rascunho, campo: keyof Condicao, chave: string | null): Rascunho { const c: Condicao = { ...(r.condicao || {}) }, l = [...(c[campo] || [])], em = chave == null ? -1 : l.indexOf(chave);
  if (chave == null) l.length = 0; else if (em >= 0) l.splice(em, 1); else l.push(chave); if (l.length) c[campo] = l; else delete c[campo]; return { ...r, condicao: Object.keys(c).length ? c : null }; }
export const resumoDaCondicao = (r: Rascunho, campo: keyof Condicao, C: Catalogos, vazio: string) => { const l = r.condicao?.[campo] || [], cat = CONDICOES.find((c) => c.campo === campo)?.catalogo; return l.length ? lista(cat ? C[cat] : undefined, l, campo.endsWith('nao_em') ? 'nem' : 'ou') : vazio; };
export const ACOES_DISPONIVEIS: { tipo: Acao['tipo']; rotulo: string; modo?: 'replace' | 'add'; catalogo?: keyof Catalogos; dica?: string }[] = [{ tipo: 'grupo', rotulo: 'Mover para um grupo', catalogo: 'grupos' }, { tipo: 'responsaveis', rotulo: 'Passar a responsabilidade', modo: 'replace', catalogo: 'pessoas' }, { tipo: 'responsaveis', rotulo: 'Chamar mais gente junto', modo: 'add', catalogo: 'pessoas' },
  { tipo: 'status', rotulo: 'Mudar o status', catalogo: 'status' }, { tipo: 'captacao', rotulo: 'Mudar a captação', catalogo: 'captacao' }, { tipo: 'update', rotulo: 'Escrever um comentário na peça', dica: 'Encaminhado para agendamento.' }, { tipo: 'notificar', rotulo: 'Avisar quem é responsável', dica: 'Sua entrega vence amanhã: {titulo} ({cliente}).' }];
export const modeloDe = (a: Acao) => ACOES_DISPONIVEIS.find((m) => m.tipo === a.tipo && (m.tipo !== 'responsaveis' || (m.modo || 'replace') === (a.modo || 'replace'))) || ACOES_DISPONIVEIS[0];
export const podeSomar = (r: Rascunho, i: number) => !r.acoes.some((a) => modeloDe(a) === ACOES_DISPONIVEIS[i]);
export function somarAcao(r: Rascunho, i: number): Rascunho { const m = ACOES_DISPONIVEIS[i]; if (!m || !podeSomar(r, i)) return r;
  const nova: Acao = m.tipo === 'responsaveis' ? { tipo: m.tipo, modo: m.modo, pessoas: [] } : m.tipo === 'update' || m.tipo === 'notificar' ? { tipo: m.tipo, texto: '' } : { tipo: m.tipo, para: '' }; return { ...r, acoes: [...r.acoes, nova] }; }
export const semAcao = (r: Rascunho, i: number): Rascunho => ({ ...r, acoes: r.acoes.filter((_, j) => j !== i) });
export const comAcao = (r: Rascunho, i: number, muda: Partial<Acao>): Rascunho => ({ ...r, acoes: r.acoes.map((a, j) => (j === i ? { ...a, ...muda } : a)) });
export const comPessoa = (r: Rascunho, i: number, id: string): Rascunho => { const p = r.acoes[i]?.pessoas || []; return comAcao(r, i, { pessoas: p.includes(id) ? p.filter((x) => x !== id) : [...p, id] }); };
// As frases são as da tela atual; GA-15 acrescenta a do texto vazio (comentário ou aviso sem nada escrito).
export function problemaDoRascunho(r: Rascunho): string { const g = r.gatilho;
  if (g.tipo !== 'data' && !g.para) return 'Falta escolher o que precisa acontecer para a regra disparar.';
  if (g.tipo !== 'data' && g.de && g.de === g.para) return 'O "vindo de" e o "virar" estão no mesmo valor: assim nada muda e a regra nunca dispara.';
  if (!r.acoes.length) return 'Uma regra sem ação não faz nada. Escolha pelo menos uma.';
  if (r.acoes.some((a) => (a.tipo === 'responsaveis' ? !(a.pessoas || []).length : ['grupo', 'status', 'captacao'].includes(a.tipo) && !a.para))) return 'Uma das ações está sem escolha. Complete ou tire ela.';
  if (r.acoes.some((a) => (a.tipo === 'update' || a.tipo === 'notificar') && !(a.texto || '').trim())) return 'Um comentário ou aviso está sem texto. Escreva ou tire ele.';
  return r.nome.trim() ? '' : 'Falta dar um nome à regra: é ele que aparece quando ela dispara.'; }
export function fraseDoRascunho(r: Rascunho, C: Catalogos) { const quando = fraseDoGatilho(r.gatilho, C), acoes = r.acoes.map((a) => fraseDaAcao(a, C)); if (!quando || !acoes.length) return null;
  const so = fraseDaCondicao(r.condicao, C), resto = acoes.slice(1); return { quando, meio: `${so ? `, e ${so}` : ''}, `, primeira: acoes[0], resto: `${resto.length ? (resto.length > 1 ? `, ${resto.slice(0, -1).join(', ')}` : '') + ` e ${resto[resto.length - 1]}` : ''}.` }; }
// GA-16: ordem vazia vira 50 e a menor é 1 (o servidor não guarda 0). A hora das regras importadas segue junto.
export const corpoDeSalvar = (r: Rascunho) => ({ ...(r.id ? { id: r.id } : {}), nome: r.nome.trim(), ordem: Math.max(1, Math.round(Number(r.ordem) || 50)), ativa: r.ativa, gatilho: r.gatilho.tipo === 'data' ? { tipo: 'data' as const, campo: r.gatilho.campo || 'prazo', dias: Number(r.gatilho.dias) || 0, ...(r.gatilho.hora ? { hora: r.gatilho.hora } : {}) } : { tipo: r.gatilho.tipo, para: r.gatilho.para, ...(r.gatilho.de ? { de: r.gatilho.de } : {}) },
  condicao: r.condicao && Object.keys(r.condicao).length ? r.condicao : null, acoes: r.acoes.map((a) => (a.tipo === 'update' || a.tipo === 'notificar' ? { ...a, texto: (a.texto || '').trim() } : a)) });
export const mexeu = (r: Rascunho, inicial: Rascunho) => JSON.stringify(r) !== JSON.stringify(inicial);
// GA-14: fechar com alteração pergunta antes.
export const PERGUNTA_DE_DESCARTAR = { titulo: 'Descartar o que você montou?', texto: 'A regra ainda não foi salva. Fechando agora, o que você escolheu se perde.', confirmar: 'Descartar', perigo: true };
// GA-1: a recusa genérica do servidor ganha a causa mais provável.
export const erroDeSalvar = (msg: string) => `Falha ao salvar: ${/algo falhou/i.test(msg) ? 'o servidor recusou. O mais comum é um dos grupos escolhidos não existir mais: recarregue e revise os destinos' : msg.replace(/\.$/, '')}.`;
// O ensaio é só na tela: aplica as ações numa peça de mentira. Vale para o rascunho e para a regra gravada (GA-4: o
// "Testar" antigo dizia "sem mexer em nada", mas criava uma peça de verdade e rodava todas as regras ligadas).
export function ensaio(r: Rascunho, C: Catalogos): string { const g = r.gatilho, c = r.condicao || {};
  if ((g.tipo !== 'data' && !g.para) || !r.acoes.length) return 'Para testar, escolha o gatilho e pelo menos uma ação.';
  const formato = (c.formato_em || c.formato_apenas || [])[0] || '', fica: string[] = []; let gente: string[] = [], mexeuNaGente = false, coment = 0, avisos = 0; const ult: Record<string, string> = {};
  for (const a of r.acoes) { if (['grupo', 'status', 'captacao'].includes(a.tipo) && a.para) ult[a.tipo] = a.para; else if (a.tipo === 'responsaveis') { mexeuNaGente = true; gente = a.modo === 'add' ? [...new Set([...gente, ...(a.pessoas || [])])] : [...(a.pessoas || [])]; } else if (a.tipo === 'update') coment += 1; else if (a.tipo === 'notificar') avisos += 1; }
  if (ult.status) fica.push(`status ${nome(C.status, ult.status)}`); if (ult.grupo) fica.push(`no grupo ${nome(C.grupos, ult.grupo)}`); if (ult.captacao) fica.push(`captação ${nome(C.captacao, ult.captacao)}`);
  if (mexeuNaGente) fica.push(gente.length ? `com ${lista(C.pessoas, gente, 'e')}` : 'sem responsável'); if (coment) fica.push(coment === 1 ? 'um comentário escrito' : `${coment} comentários escritos`); if (avisos) fica.push('o responsável avisado');
  return `Numa peça de ${formato ? nome(C.formatos, formato) : 'qualquer formato'}, quando ${fraseDoGatilho(g, C)}: ${fica.length ? `fica ${fica.join(', ')}` : 'nada muda (falta escolher para onde)'}. Ensaio só na tela: nada foi gravado nem avisado.`; }
