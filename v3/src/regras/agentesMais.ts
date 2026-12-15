// AGENTES, o resto da tela (inventário v3/inventario/agentes.md §3.2, §3.8, §3.9): o cartão do pedido da frente,
// aprovar vários de uma vez, a meta e a linha do acerto, e "Como o VYBES pensa" (o mapa das rotinas que a central gera
// do código). A fila está em regras/agentes.ts e o perfil em regras/agentePerfil.ts.
import { type Botao, type DaPlanta, type Fila, type Item, type Lido, corpos, linha, notaDe, quando } from './agentes.ts';
import { pl } from './clientes.ts';

// ---------- o cartão do pedido da frente ----------
const TIPO: Record<Item['tipo'], string> = { aprovacao: 'Pedido', falha: 'Falha', achado: 'Achado', grupo: 'Achados', licao: 'Regra nova', nivel: 'Autonomia' };
const efeito = (i: Item, agente: string) => (i.tipo === 'aprovacao' ? 'Aprovar: a central executa na hora. Recusar: não faz e vira aprendizado.' : i.tipo === 'falha' ? `Abra ${agente} para ver o que parou.` : i.tipo === 'achado' ? `Já resolvi: fecha o achado e conta a favor. Ignorar: fecha sem contar. Estava errado: baixa o acerto de ${agente}.`
  : i.tipo === 'grupo' ? `Resolver os ${i.membros!.length}: fecha todos de uma vez. Para decidir um a um, use "Ver um a um" na lista.` : i.tipo === 'licao' ? 'Vale sempre: vira regra do agente. Não vale: a lição é descartada.' : `Dar autonomia fica no Estado, no perfil de ${agente}.`);
export function cartao(i: Item | undefined, agentes: DaPlanta[], dono: boolean, agora: number, lendo: boolean) {
  if (!i) return { vazio: true, rotulo: lendo ? 'VYBES · lendo' : 'VYBES · tudo em dia', titulo: lendo ? 'Lendo o que cada agente deixou para você' : 'Nada depende de você agora', prova: 'Quando um agente pedir o seu OK, achar algo urgente, falhar ou quiser guardar uma lição, aparece aqui.', efeito: '', botoes: [] as Botao[], semDono: '', abrir: '', agente: '' };
  const l = linha(i, agentes, dono, agora), a = agentes.find((x) => x.setor === i.setores[0]);
  return { vazio: false, rotulo: [`${l.quem} · ${TIPO[i.tipo]}`, l.selo, l.lado].filter(Boolean).join(', '), titulo: i.titulo, prova: i.previa || i.detalhe || (i.tipo === 'aprovacao' ? 'Sem prévia do que será feito.' : ''), efeito: efeito(i, a?.agente || ''), botoes: l.botoes, semDono: l.semDono, abrir: a?.setor || '', agente: a?.agente || '' }; }
// As marcas "Agora" e "Depois" acompanham o pedido que está no cartão (AG-4), não a posição na lista.
export const compacta = (F: Fila, frente: string, agentes: DaPlanta[], agora: number) => { const k = Math.max(0, F.decidir.findIndex((i) => i.id === frente)); return F.decidir.map((i, j) => { const l = linha(i, agentes, false, agora); return { id: i.id, marca: j === k ? 'Agora' : j === k + 1 ? 'Depois' : '', titulo: i.titulo, sub: `${l.quem} · ${l.selo}`, lado: l.lado, tom: l.tom }; }); };
export const peDaFila = (F: Fila) => { const olho = F.acompanhar.reduce((t, x) => t + x.n, 0); return [olho ? `Vigiando ${pl(olho, 'achado', 'achados')}, sem urgência` : '', F.esperando.length ? `${F.esperando.length} esperando confirmação` : ''].filter(Boolean).join(' · '); };

// ---------- aprovar vários de uma vez ----------
export const aprovaveis = (F: Fila) => F.decidir.filter((i) => i.tipo === 'aprovacao' || i.tipo === 'licao');
export function perguntaDeTodos(l: Item[]) { const p = l.filter((i) => i.tipo === 'aprovacao').length, li = l.length - p;
  return { titulo: `Aprovar os ${l.length} de uma vez?`, texto: [p ? `${pl(p, 'pedido', 'pedidos')} de agente em sombra ${p === 1 ? 'é executado' : 'são executados'} pela central agora` : '', li ? `${pl(li, 'lição passa', 'lições passam')} a valer sempre` : ''].filter(Boolean).join(' e ') + '.', confirmar: `Aprovar os ${l.length}` }; }
export const corposDeAprovar = (i: Item) => corpos(i, i.tipo === 'aprovacao' ? 'aprovar' : 'incorporar');
// AG-6: o laço não para no primeiro erro, e cada falha sai com o motivo que a central deu.
export const avisoDeTodos = (ok: number, total: number, falhas: { titulo: string; motivo: string }[]) => (!falhas.length ? `${total} aprovados.` : `${ok} de ${total} aprovados. ${falhas.map((f) => `"${f.titulo}": ${f.motivo}`).join(' · ')}`);

// ---------- a meta e a linha do acerto ----------
export type Series = { acerto?: Record<string, { pontos?: { dia: string; valor: number }[] }>; meta?: { meta?: number; configurado?: boolean } };
export const metaDe = (s?: Series) => (typeof s?.meta?.meta === 'number' ? s.meta.meta : null);
export const serieDoAgente = (s: Series | undefined, setor: string) => (s?.acerto?.[setor]?.pontos || []).slice(-30).map((p) => p.valor);
// A média dia a dia: os últimos 14 dias que têm nota, cada dia com a média de quem tem nota naquele dia (antes
// alinhava as séries pela posição, e misturava dias diferentes).
export function serieDaMedia(s: Series | undefined) { const dia = new Map<string, number[]>(); for (const a of Object.values(s?.acerto || {})) for (const p of a.pontos || []) if (Number.isFinite(p.valor)) dia.set(p.dia, [...(dia.get(p.dia) || []), p.valor]);
  return [...dia.keys()].sort().slice(-14).map((d) => { const v = dia.get(d)!; return Math.round(v.reduce((t, x) => t + x, 0) / v.length); }); }
export const problemaDaMeta = (v: string) => (/^\d{1,3}$/.test(v.trim()) && +v >= 1 && +v <= 100 ? '' : 'Meta: use um número inteiro de 1 a 100.');
export const textoDaMeta = (s?: Series) => { const m = metaDe(s); return m == null ? '' : `Meta de acerto · ${m}%${s?.meta?.configurado === false ? ' (padrão)' : ''}`; };
export const avisoDaMeta = (m: number) => `Meta de acerto salva: ${m}%.`;
// O acerto lido de cada agente vai para a série do dia (um valor por agente por dia; só dono grava).
export function acertosParaGravar(perfis: Record<string, Lido | undefined>) { const o: Record<string, number> = {}; for (const [s, l] of Object.entries(perfis)) { const n = l?.perfil?.numeros?.acerto; if (typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100) o[s] = Math.round(n * 10) / 10; } return o; }
export const notaComMeta = (l: Lido | undefined, s?: Series) => { const n = notaDe(l), m = metaDe(s); return n == null || m == null ? '' : n >= m ? `na meta de ${m}%` : `${m - n} ${m - n === 1 ? 'ponto' : 'pontos'} abaixo da meta de ${m}%`; };

// ---------- como o VYBES pensa ----------
export type No = { id: string; tipo: string; nome?: string; origem?: string; motor?: string; quando?: string; ligada?: boolean; ligado?: boolean; ultimaRodada?: { em?: string } | null; estado?: string; numeros?: { abertos?: number; acerto?: number | null }; fila?: { ocupado?: boolean; esperando?: number; feitos?: number; falhas?: number; descartados?: number } };
export type Mapa = { geradoEm?: string; contagem?: Record<string, number>; nos?: No[]; ligacoes?: { de: string; para: string; tipo: string }[] };
const MOTOR: Record<string, string> = { qwen: 'Qwen', logica: 'lógica fixa', vybe_os: 'Vybe OS', nao_mapeado: 'não mapeada' };
export const FILTROS_DO_MAPA = [['todos', 'Todas'], ['qwen', 'Qwen'], ['logica', 'Lógica fixa'], ['misto', 'Lógica + Qwen'], ['vybe_os', 'Vybe OS']] as const;
export function mapa(d: Mapa, filtro: string) { const nos = d.nos || [], lig = d.ligacoes || [], no = new Map(nos.map((n) => [n.id, n])), k = d.contagem || {};
  const de = (id: string, tipo: string) => lig.filter((l) => l.para === id && l.tipo === tipo).map((l) => no.get(l.de)).filter(Boolean) as No[], para = (id: string) => lig.filter((l) => l.de === id && (l.tipo === 'escreve' || l.tipo === 'realimenta')).map((l) => no.get(l.para)).filter(Boolean) as No[];
  const pecas = nos.filter((n) => (n.tipo === 'rotina' || n.tipo === 'modulo') && (filtro === 'todos' || n.motor === filtro));
  const item = (p: No) => ({ id: p.id, nome: p.nome || p.id, le: de(p.id, 'le').map((x) => x.nome || x.id), motores: (p.motor === 'misto' ? ['logica', 'qwen'] : [p.motor || 'nao_mapeado']).map((m) => MOTOR[m] || m), escreve: para(p.id).map((x) => x.nome || x.id), origem: p.origem || '', parado: p.ligada === false || p.ligado === false,
    linha: [p.quando, p.tipo === 'modulo' ? (p.ligado === true ? 'ligado' : p.ligado === false ? 'parado: existe no código, ninguém chama' : 'depende de configuração') : p.ligada === false ? 'desligada' : '', p.ultimaRodada?.em ? `última rodada ${quando(p.ultimaRodada.em)}` : ''].filter(Boolean).join(' · ') });
  const fila = no.get('motor:qwen')?.fila, mp = k.modulosParados || 0;
  return { gerado: d.geradoEm ? `gerado do código em ${quando(d.geradoEm)}` : '', filtros: FILTROS_DO_MAPA.map(([id, nome]) => ({ id, nome, n: id === 'todos' ? (k.qwen || 0) + (k.logica || 0) + (k.misto || 0) + (k.vybe_os || 0) : k[id] || 0 })),
    notas: [mp ? `${mp} ${mp > 1 ? 'módulos de Qwen existem' : 'módulo de Qwen existe'} no código e ainda não ${mp > 1 ? 'são chamados' : 'é chamado'} (aparece como "parado").` : '', k.naoMapeadas ? `${pl(k.naoMapeadas, 'rotina', 'rotinas')} sem origem conferida.` : 'Toda rotina tem origem conferida.',
      fila ? `Fila do Qwen agora: ${fila.ocupado ? 'trabalhando' : 'livre'}, ${fila.esperando || 0} esperando, ${pl(fila.feitos || 0, 'feito', 'feitos')}, ${pl(fila.falhas || 0, 'falha', 'falhas')}, ${pl(fila.descartados || 0, 'descartado', 'descartados')}.` : ''].filter(Boolean),
    agentes: nos.filter((n) => n.tipo === 'agente').map((a) => ({ id: a.id, nome: a.nome || a.id, sub: [a.estado, a.numeros?.abertos ? `${pl(a.numeros.abertos, 'achado', 'achados')} em aberto` : '', a.numeros?.acerto != null ? `acerto ${a.numeros.acerto}%` : ''].filter(Boolean).join(' · '), itens: pecas.filter((p) => de(p.id, 'dono').some((x) => x.id === a.id)).map(item) })).filter((x) => x.itens.length),
    fontes: nos.filter((n) => n.tipo === 'fonte' || n.tipo === 'memoria').map((f) => { const usam = lig.filter((l) => l.de === f.id && l.tipo === 'le').length, al = lig.filter((l) => l.para === f.id && l.tipo === 'realimenta').length; return { id: f.id, nome: f.nome || f.id, sub: `${f.tipo === 'memoria' ? 'memória' : 'fonte'} · lida por ${pl(usam, 'rotina', 'rotinas')}${al ? ` · alimentada por ${al}` : ''}`, origem: f.origem || '' }; }) }; }
export const SEM_MAPA = 'O mapa do cérebro ainda não está disponível neste ambiente.';

// ---------- fora da página: o selo do menu e "Agentes viram" no Hoje ----------
export const seloDaFila = (n: number) => (n > 0 ? { texto: n > 99 ? '99+' : String(n), dica: n === 1 ? '1 coisa espera você nos Agentes' : `${n} coisas esperam você nos Agentes` } : { texto: '', dica: '' });
// Os três primeiros da fila "Depende de você"; o achado com peça abre a peça, o resto abre a página Agentes.
export function viram(F: Fila, agentes: DaPlanta[], dono: boolean, agora: number, n = 3) { const l = F.decidir.slice(0, n).map((i) => { const x = linha(i, agentes, dono, agora); return { id: i.id, letra: (agentes.find((a) => a.setor === i.setores[0])?.agente || '?').charAt(0), titulo: i.titulo, sub: `${x.quem} · ${x.selo}`, peca: x.peca ? x.peca.split(':')[1] : '', setor: i.setores[0] }; });
  return { linhas: l, mais: F.decidir.length > n ? `+ ${F.decidir.length - n}` : '', total: F.decidir.length }; }
export const estadoDoViram = (o: { pode: boolean; lendo: boolean; semLeitura: boolean; total: number }) => (!o.pode ? 'Os achados vão para os donos' : o.semLeitura ? 'sem leitura da central' : o.lendo ? 'Lendo os agentes' : o.total ? '' : 'Nada esperando você');
