// AGENTES (rota `agentes`; inventário v3/inventario/agentes.md): o que os agentes do prédio deixaram para um dono
// decidir (pedidos de aprovação, achados urgentes, lições, falhas), o que estão vigiando e quem é quem. Nesta parte: a
// fila em lista, com as decisões, "Quem é quem" e a consulta. O perfil de cada agente (rotinas, estado, atribuições),
// a fila em cartões e "Como o VYBES pensa" ficam para as próximas. Os achados, as notas e os pedidos são da central do
// VYBES; aqui fica o que a tela mostra. Acidentes corrigidos (AG-n) no ponto.
import { pl } from './clientes.ts';

export type Modo = 'ativo' | 'sombra' | 'pausado' | 'desligado' | 'planejado';
export type DaPlanta = { setor: string; agente: string; nome: string; funcao: string; estado: string };
export type Registro = { estado: string; em: string; tarefa?: string; ferramenta?: string; ref?: string; erro?: string };
export type Atividade = { setor: string; estado?: string; tarefa?: string | null; ultimos?: Registro[]; modo?: Modo; modoAte?: string };
export type Achado = { chave: string; tipo?: string; cliente?: string; ref?: string; fato?: string; prova?: string; sugestao?: string; gravidade?: string; primeiraVez?: string; ultimaVez?: string; vezes?: number };
export type Licao = { id: string; texto: string; prova?: string; estado: string; criadaEm?: string };
export type Perfil = { achados?: { abertos?: Achado[] }; licoes?: Licao[]; numeros?: { acerto?: number | null }; projecao?: { subirNivel?: string | null } };
export type Lido = { perfil?: Perfil; error?: string; ok?: boolean };
export type Pedido = { id: string; setor: string; agente?: string; resumo?: string; destino?: string; previa?: string; status?: string; criadoEm?: string; expiraEm?: string };

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(), ms = (iso?: string) => { const t = Date.parse(iso || ''); return Number.isFinite(t) ? t : 0; };
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const quando = (iso?: string) => { const t = ms(iso); if (!t) return ''; const b = new Date(t - 3 * 3600_000); return `${SEM[b.getUTCDay()]}, ${String(b.getUTCDate()).padStart(2, '0')}/${String(b.getUTCMonth() + 1).padStart(2, '0')}, ${b.toISOString().slice(11, 16)}`; };
export const idade = (em: number, agora: number) => { const h = Math.floor((agora - em) / 3600_000); return !em ? '' : h < 1 ? 'há menos de 1 h' : h < 48 ? `há ${h} h` : `há ${Math.floor(h / 24)} dias`; };
// AG-22: com menos de uma hora, o prazo sai em minutos (antes dizia "1 h" até vencer).
export const venceEm = (expira: number, agora: number) => { const min = Math.max(1, Math.round((expira - agora) / 60_000)); return min < 60 ? `vence em ${min} min` : `vence em ${Math.round(min / 60)} h`; };
export const juntar = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l[0] || '');

// ---------- quem é quem ----------
export const modoDo = (p: DaPlanta, a?: Atividade): Modo => (a?.modo && p.estado !== 'planejado' ? a.modo : p.estado === 'ativo' || p.estado === 'sombra' ? p.estado : 'planejado');
const ESTADO: Record<Modo, [string, string]> = { ativo: ['Ativo, age e avisa', 'pronto'], sombra: ['Em sombra, só sugere', ''], pausado: ['Pausado, volta na data marcada', 'alerta'], desligado: ['Desligado', ''], planejado: ['Planejado, ainda sem rotina', ''] };
export const tomDaNota = (n: number | null) => (n == null ? '' : n >= 75 ? 'pronto' : n >= 60 ? 'alerta' : 'perigo');
export const notaDe = (l?: Lido) => { const n = l?.perfil?.numeros?.acerto; return typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : null; };

// ---------- a fila ----------
export type Item = { tipo: 'aprovacao' | 'falha' | 'achado' | 'grupo' | 'licao' | 'nivel'; id: string; setores: string[]; em: number; titulo: string; detalhe: string; previa?: string; expira?: number; chaves?: string[]; licoes?: string[]; pedido?: string; ref?: string; membros?: Item[] };
export type Esperando = { id: string; tipo: 'acao' | 'proposta'; setor: string; titulo: string; em: number };
type Entrada = { agentes: DaPlanta[]; perfis: Record<string, Lido | undefined>; atividades: Record<string, Atividade | undefined>; pedidos: Pedido[]; agora: number };
const semCliente = (a: Achado) => { const f = (a.fato || '').trim(), c = (a.cliente || '').trim(); return c && norm(f).startsWith(norm(c)) ? f.slice(c.length).replace(/^[\s:·,-]+/, '') : f; };
const PESO: Record<Item['tipo'], number> = { falha: 0, aprovacao: 1, grupo: 2, achado: 2, licao: 3, nivel: 4 };
export function fila(e: Entrada) { const nome = new Map(e.agentes.map((a) => [a.setor, a])), decidir: Item[] = [];
  for (const p of e.pedidos) if (p.status === 'pendente' && ms(p.expiraEm) > e.agora && nome.has(p.setor)) decidir.push({ tipo: 'aprovacao', id: `ap:${p.id}`, setores: [p.setor], em: ms(p.criadoEm), titulo: p.resumo || 'Pedido sem resumo', detalhe: `${p.destino ? `Para ${p.destino} · ` : ''}${nome.get(p.setor)!.agente} está em sombra e só faz depois do OK de um dono · pedido ${quando(p.criadoEm)} · código ${p.id}`, previa: p.previa || '', expira: ms(p.expiraEm), pedido: p.id });
  const licoes = new Map<string, Item>(), vistos = new Map<string, Item & { a: Achado }>(), acompanhar: { setor: string; n: number; mais: string }[] = [], esperando: Esperando[] = [];
  for (const a of e.agentes) { const P = e.perfis[a.setor]?.perfil, at = e.atividades[a.setor], u = at?.ultimos || [];
    if (u[0]?.estado === 'falhou') decidir.push({ tipo: 'falha', id: `fa:${a.setor}`, setores: [a.setor], em: ms(u[0].em), titulo: u[0].tarefa || 'Tarefa sem nome', detalhe: `${u[0].erro || 'Sem detalhe do erro.'} · ${quando(u[0].em)}` });
    // AG-2: "pode ganhar autonomia" só aparece para quem ainda está em sombra.
    if (P?.projecao?.subirNivel && modoDo(a, at) === 'sombra') decidir.push({ tipo: 'nivel', id: `ni:${a.setor}`, setores: [a.setor], em: 0, titulo: `${a.agente} acertou o bastante para agir com menos aprovação`, detalhe: `${P.projecao.subirNivel}. Um dono decide em "Dar autonomia", na página do agente.` });
    for (const l of P?.licoes || []) if (l.estado === 'em_revisao') { const k = norm(l.texto), x = licoes.get(k); if (x) { x.setores.push(a.setor); x.licoes!.push(`${a.setor}:${l.id}`); x.em = Math.min(x.em || Infinity, ms(l.criadaEm) || Infinity); } else licoes.set(k, { tipo: 'licao', id: `li:${a.setor}:${l.id}`, setores: [a.setor], em: ms(l.criadaEm), titulo: l.texto, detalhe: `O agente viu isso se repetir e quer guardar como regra${l.prova ? ` · ${l.prova}` : ''}`, licoes: [`${a.setor}:${l.id}`] }); }
    const abertos = P?.achados?.abertos || [], olho = abertos.filter((x) => x.gravidade !== 'alta'); if (olho.length) acompanhar.push({ setor: a.setor, n: olho.length, mais: olho[0].fato || '' });
    for (const x of abertos) if (x.gravidade === 'alta') { const k = `${norm(x.cliente || '')}|${norm(semCliente(x))}|${x.ref || ''}`, v = vistos.get(k), em = ms(x.primeiraVez);
      if (v) { v.setores.push(a.setor); v.chaves!.push(x.chave); if (em && em < v.em) v.em = em; } else vistos.set(k, { tipo: 'achado', id: `ac:${x.chave}`, setores: [a.setor], em, titulo: x.fato || 'Achado sem descrição', detalhe: [x.cliente, x.prova, x.sugestao, em ? `desde ${quando(x.primeiraVez)}` : '', x.vezes ? `visto ${x.vezes}x` : ''].filter(Boolean).join(' · '), chaves: [x.chave], ref: x.ref || '', a: x }); }
    // Esperando confirmação: o que ainda aguarda o SIM de quem pediu (até 10 min) ou um dono na central (até 7 dias).
    u.forEach((r, i) => { if (r.estado !== 'aguardando_aprovacao' || r.ferramenta === 'porta_aprovacao') return; if (r.ref && u.slice(0, i).some((y) => y.ref === r.ref && y.estado !== 'aguardando_aprovacao')) return; const em = ms(r.em), acao = r.ferramenta === 'executor_aprovacao'; if (e.agora - em <= (acao ? 600_000 : 7 * 86400_000)) esperando.push({ id: `es:${a.setor}:${i}`, tipo: acao ? 'acao' : 'proposta', setor: a.setor, titulo: r.tarefa || 'Sem descrição', em }); }); }
  decidir.push(...licoes.values());
  // Achados urgentes do mesmo tipo e dos mesmos agentes viram um grupo.
  const grupos = new Map<string, (Item & { a: Achado })[]>(); for (const v of vistos.values()) { const k = `${[...v.setores].sort().join(',')}|${v.a.tipo || norm(semCliente(v.a))}`; grupos.set(k, [...(grupos.get(k) || []), v]); }
  for (const g of grupos.values()) { if (g.length === 1) { const { a: _a, ...um } = g[0]; decidir.push(um); continue; } const clientes = [...new Set(g.map((x) => x.a.cliente || '').filter(Boolean))], comum = new Set(g.map((x) => norm(semCliente(x.a)))).size === 1 ? semCliente(g[0].a) : '', em = Math.min(...g.map((x) => x.em || Infinity));
    decidir.push({ tipo: 'grupo', id: `gr:${g[0].id}`, setores: g[0].setores, em: Number.isFinite(em) ? em : 0, titulo: comum ? `${clientes.length === g.length ? `${g.length} clientes` : `${g.length} vezes`}: ${comum.charAt(0).toLowerCase()}${comum.slice(1)}` : `${g.length} achados do mesmo tipo`, detalhe: [juntar(clientes.slice(0, 6)) + (clientes.length > 6 ? ` e mais ${clientes.length - 6}` : ''), comum ? '' : `Ex.: ${g[0].titulo}`, Number.isFinite(em) && em ? `o mais antigo desde ${quando(new Date(em).toISOString())}` : ''].filter(Boolean).join(' · '), chaves: g.flatMap((x) => x.chaves || []), membros: g.map(({ a: _a, ...x }) => x) }); }
  // AG-4: a ordem é por tipo (falha, pedido, achado, lição, autonomia) e, dentro do tipo, o mais antigo primeiro; a tela diz isso.
  decidir.sort((x, y) => PESO[x.tipo] - PESO[y.tipo] || (y.membros?.length || 0) - (x.membros?.length || 0) || (x.em || Infinity) - (y.em || Infinity));
  return { decidir, acompanhar: acompanhar.sort((x, y) => y.n - x.n), esperando: esperando.sort((x, y) => y.em - x.em) }; }
export type Fila = ReturnType<typeof fila>;
export const ORDEM_DA_FILA = 'por tipo (falha, pedido, achado, lição, autonomia); dentro do tipo, o mais antigo primeiro';

// ---------- como cada item aparece ----------
const SELO: Record<Item['tipo'], [string, string]> = { aprovacao: ['Pede o seu OK', 'alerta'], falha: ['Parou com falha', 'perigo'], achado: ['Urgente', 'perigo'], grupo: ['Urgente', 'perigo'], licao: ['Lição para confirmar', ''], nivel: ['Pode ganhar autonomia', ''] };
export type Botao = { acao: 'aprovar' | 'recusar' | 'resolvido' | 'ignorar' | 'errado' | 'incorporar' | 'contestar'; nome: string; dica?: string; principal?: boolean };
// AG-11: "Estava errado" continua ao alcance em todo achado. Quem não é dono não vê botão de decidir.
export function linha(i: Item, agentes: DaPlanta[], dono: boolean, agora: number) { const nomes = i.setores.map((s) => agentes.find((a) => a.setor === s)?.agente || s), n = i.chaves?.length || 0, peca = i.tipo === 'achado' && /^vybe:\d+$/.test(i.ref || '') ? i.ref! : '';
  const botoes: Botao[] = !dono ? [] : i.tipo === 'aprovacao' ? [{ acao: 'aprovar', nome: 'Aprovar', principal: true }, { acao: 'recusar', nome: 'Recusar', dica: 'Não faz e vira aprendizado do agente' }]
    : i.tipo === 'achado' ? [{ acao: 'resolvido', nome: 'Já resolvi', principal: true }, { acao: 'ignorar', nome: 'Ignorar' }, { acao: 'errado', nome: 'Estava errado', dica: 'O agente se enganou: conta no acerto dele' }]
    : i.tipo === 'grupo' ? [{ acao: 'resolvido', nome: `Resolver os ${n}`, principal: true }, { acao: 'ignorar', nome: `Ignorar os ${n}` }] : i.tipo === 'licao' ? [{ acao: 'incorporar', nome: 'Vale sempre', principal: true }, { acao: 'contestar', nome: 'Não vale' }] : [];
  return { id: i.id, selo: `${SELO[i.tipo][0]}${i.tipo === 'grupo' ? ` · ${i.membros!.length} parecidos` : ''}`, tom: i.tipo === 'aprovacao' && i.expira && i.expira - agora <= 6 * 3600_000 ? 'perigo' : SELO[i.tipo][1], quem: nomes.length > 1 ? `visto por ${juntar(nomes)}` : nomes[0], titulo: i.titulo, detalhe: i.detalhe, previa: i.previa || '', lado: i.expira ? venceEm(i.expira, agora) : idade(i.em, agora), botoes, semDono: !dono && ['aprovacao', 'achado', 'grupo', 'licao'].includes(i.tipo) ? 'Só um dono decide.' : '', peca }; }
export const linhaDeEspera = (x: Esperando, agentes: DaPlanta[]) => { const a = agentes.find((y) => y.setor === x.setor); return { id: x.id, selo: x.tipo === 'acao' ? 'Esperando o SIM de quem pediu' : 'Proposta esperando um dono', quem: a?.agente || x.setor, titulo: x.titulo,
  // AG-19: o texto diz a validade que a tela usa (10 minutos), não "5 minutos".
  detalhe: x.tipo === 'acao' ? `Só quem pediu confirma, respondendo SIM no WhatsApp; some daqui em 10 minutos · ${quando(new Date(x.em).toISOString())}` : `${a?.nome || x.setor} está em modo sombra: propõe e espera um dono na central do VYBES · ${quando(new Date(x.em).toISOString())}` }; };

// ---------- contagens e a lateral ----------
export const FILTROS = [['todos', 'Todos'], ['decidir', 'Para decidir'], ['esperando', 'Esperando'], ['achados', 'Achados']] as const;
// AG-20: a contagem de "Depende de você" é o que de fato depende (decidir); o resto é dito à parte.
export function contagens(F: Fila) { const olho = F.acompanhar.reduce((t, x) => t + x.n, 0), urg = F.decidir.filter((i) => i.tipo === 'achado' || i.tipo === 'grupo').length; return { todos: F.decidir.length + F.esperando.length + olho, decidir: F.decidir.length, esperando: F.esperando.length, achados: urg + olho, olho } as Record<string, number>; }
export const subtitulo = (hojeTexto: string, agentes: DaPlanta[], at: Record<string, Atividade | undefined>, F: Fila) => { const m = agentes.map((a) => modoDo(a, at[a.setor])), n = F.decidir.length, a = m.filter((x) => x === 'ativo').length, s = m.filter((x) => x === 'sombra').length, p = m.filter((x) => x === 'pausado' || x === 'desligado').length;
  // AG-7: pausados e desligados entram na frase.
  return `${hojeTexto} · ${a} ${a === 1 ? 'ativo' : 'ativos'}, ${s} em sombra${p ? `, ${p} ${p === 1 ? 'parado' : 'parados'}` : ''} · ${n > 1 ? `${n} pedidos dependem de você` : n === 1 ? '1 pedido depende de você' : 'nada depende de você agora'}`; };
export const pedidosDo = (setor: string, F: Fila) => F.decidir.filter((i) => i.setores.includes(setor));
export function porAgente(F: Fila, agentes: DaPlanta[]) { const n = new Map<string, number>(), soma = (s: string, k = 1) => n.set(s, (n.get(s) || 0) + k); for (const i of F.decidir) i.setores.forEach((s) => soma(s)); for (const x of F.esperando) soma(x.setor); for (const x of F.acompanhar) soma(x.setor, x.n);
  return agentes.filter((a) => n.get(a.setor)).map((a) => ({ setor: a.setor, agente: a.agente, n: n.get(a.setor)! })).sort((x, y) => y.n - x.n || x.agente.localeCompare(y.agente, 'pt-BR')).slice(0, 6); }
export const FICHAS = [['todos', 'Todos'], ['ativo', 'Ativos'], ['sombra', 'Em sombra'], ['parado', 'Parados'], ['planejado', 'Planejados']] as const;
const naFicha = (m: Modo, f: string) => f === 'todos' || (f === 'parado' ? m === 'pausado' || m === 'desligado' : m === f);
export const fichas = (agentes: DaPlanta[], at: Record<string, Atividade | undefined>) => FICHAS.map(([id, nome]) => ({ id, nome, n: agentes.filter((a) => naFicha(modoDo(a, at[a.setor]), id)).length })).filter((f) => f.id !== 'parado' || f.n > 0);
// AG-7: a ficha mostra todos os que conta (antes "Todos" contava 16 e mostrava 8). AG-9: a busca filtra esta lista e a tela diz isso.
export function quemEQuem(agentes: DaPlanta[], at: Record<string, Atividade | undefined>, perfis: Record<string, Lido | undefined>, F: Fila, ficha: string, busca: string, agora: number) { const b = norm(busca);
  return agentes.filter((a) => naFicha(modoDo(a, at[a.setor]), ficha) && (!b || norm(`${a.agente} ${a.nome} ${a.funcao}`).includes(b))).map((a) => { const m = modoDo(a, at[a.setor]), ped = pedidosDo(a.setor, F), olho = F.acompanhar.find((x) => x.setor === a.setor)?.n || 0, nota = m === 'planejado' ? null : notaDe(perfis[a.setor]), aperta = ped.some((i) => i.tipo === 'falha' || (i.tipo === 'aprovacao' && (i.expira || 0) - agora <= 6 * 3600_000));
    return { setor: a.setor, letra: a.agente.charAt(0), titulo: `${a.agente} · ${a.funcao || a.nome}`, estado: ESTADO[m][0], tomDoEstado: ESTADO[m][1], linha: ped.length ? (ped.length === 1 ? '1 pedido espera você' : `${ped.length} pedidos esperam você`) : olho ? `${pl(olho, 'achado', 'achados')} de olho, sem urgência` : m === 'planejado' ? 'falta ligar as ferramentas' : 'nada para você agora', aperta, nota: nota == null ? '—' : `${nota}%`, pct: nota || 0, tomDaNota: tomDaNota(nota), pedidos: ped.length }; }).sort((x, y) => y.pedidos - x.pedidos); }
// AG-26: a frase diz de onde a nota vem (achados fechados como resolvidos ou como errados, em 7 dias).
export function acerto(agentes: DaPlanta[], at: Record<string, Atividade | undefined>, perfis: Record<string, Lido | undefined>) { const l = agentes.filter((a) => modoDo(a, at[a.setor]) !== 'planejado').map((a) => ({ a, n: notaDe(perfis[a.setor]) })).filter((x) => x.n != null) as { a: DaPlanta; n: number }[], baixos = l.filter((x) => x.n < 60).map((x) => x.a.agente);
  return { valor: l.length ? `${Math.round(l.reduce((t, x) => t + x.n, 0) / l.length)}%` : '—', lado: l.length ? `${l.length} com nota` : 'sem nota ainda', sub: baixos.length ? `${juntar(baixos)} abaixo de 60` : l.length ? 'média simples da nota de cada agente' : 'a nota aparece quando achados forem fechados como resolvidos ou como errados', nota: 'acerto = resolvidos ÷ (resolvidos + errados), em 7 dias' }; }
export const AVISO_DA_LEITURA = (lidos: number, total: number, faltas: number) => (lidos < total ? `Lendo ${lidos} de ${total} agentes na central do VYBES…` : faltas ? `A central não respondeu por ${pl(faltas, 'agente', 'agentes')}: a fila pode estar incompleta.` : '');

// ---------- as decisões ----------
// AG-3: toda decisão que muda o comportamento de um agente pergunta antes.
export function perguntaDe(i: Item, acao: Botao['acao'], agentes: DaPlanta[]) { const quem = juntar(i.setores.map((s) => agentes.find((a) => a.setor === s)?.agente || s)), n = i.chaves?.length || 0, varios = i.setores.length > 1 ? ` Vale para ${juntar(i.setores.map((s) => agentes.find((a) => a.setor === s)?.agente || s))}.` : '';
  if (acao === 'aprovar') return { titulo: `Aprovar o pedido de ${quem}?`, texto: `A central executa agora: ${i.titulo}.${i.previa ? ` ${i.previa}` : ''}`, confirmar: 'Pode fazer' };
  if (acao === 'recusar') return { titulo: `Recusar o pedido de ${quem}?`, texto: 'O agente não faz e anota como aprendizado. O motivo é opcional.', confirmar: 'Não faça', perigo: true, campo: { valor: '', dica: 'Por que não? (opcional)' } };
  if (acao === 'resolvido') return { titulo: n > 1 ? `Marcar como resolvidos os ${n} achados?` : 'Marcar o achado como resolvido?', texto: `${i.titulo}. Conta a favor do acerto de ${quem}.${varios}`, confirmar: n > 1 ? `Resolver os ${n}` : 'Já resolvi' };
  if (acao === 'ignorar') return { titulo: n > 1 ? `Ignorar os ${n} achados?` : 'Ignorar o achado?', texto: `${i.titulo}. O achado é fechado sem contar no acerto de ${quem}.${varios}`, confirmar: n > 1 ? `Ignorar os ${n}` : 'Ignorar', perigo: true };
  if (acao === 'errado') return { titulo: 'O agente se enganou?', texto: `${i.titulo}. Fechar como errado baixa o acerto de ${quem}.${varios}`, confirmar: 'Estava errado', perigo: true };
  return acao === 'incorporar' ? { titulo: 'Esta lição vale sempre?', texto: `"${i.titulo}" passa a ser regra de ${quem}.`, confirmar: 'Vale sempre' } : { titulo: 'Esta lição não vale?', texto: `"${i.titulo}" é descartada como regra de ${quem}.`, confirmar: 'Não vale', perigo: true }; }
// Os corpos, um por chamada (o mesmo achado ou a mesma lição em vários agentes vira uma chamada por cópia).
export function corpos(i: Item, acao: Botao['acao'], motivo = ''): object[] { if (acao === 'aprovar' || acao === 'recusar') return [{ etapa: 'aprovacao', id: i.pedido, decisao: acao, motivo: motivo.replace(/\s+/g, ' ').trim().slice(0, 300) }];
  if (acao === 'incorporar' || acao === 'contestar') return (i.licoes || []).map((x) => ({ etapa: 'achado', licao: x.split(':').slice(1).join(':'), acao })); return (i.chaves || []).map((chave) => ({ etapa: 'achado', chave, acao })); }
// AG-6: quando a ação aprovada falha ao executar, o motivo vem em `erro`.
export function avisoDe(acao: Botao['acao'], n: number, r?: { falhou?: boolean; erro?: string }) { if (acao === 'aprovar') return r?.falhou ? `Aprovado, mas a ação falhou ao executar${r.erro ? ` (${r.erro})` : ''}. A decisão ficou registrada.` : 'Aprovado: a central executou.'; if (acao === 'recusar') return 'Recusado: o agente não faz e anotou como aprendizado.';
  if (acao === 'incorporar' || acao === 'contestar') return n > 1 ? `Lição atualizada para os ${n} agentes que a viram.` : 'Lição atualizada.'; const feito = acao === 'resolvido' ? ['Achado fechado.', 'achados resolvidos'] : acao === 'ignorar' ? ['Achado ignorado.', 'achados ignorados'] : ['Anotado: conta no acerto do agente.', 'achados anotados como errados']; return n > 1 ? `${n} ${feito[1]}.` : feito[0]; }
export const avisoDeParada = (feitos: number, total: number, msg: string) => `${feitos} de ${total} gravados. Parou: ${msg}`;
// "Esse achado já foi fechado." conta como feito (outro dono chegou antes).
export const jaEstavaFeito = (msg: string) => /já foi fechado/i.test(msg);
