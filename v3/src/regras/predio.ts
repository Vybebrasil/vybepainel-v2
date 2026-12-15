// PRÉDIO (rota `predio`; inventário v3/inventario/predio.md): o prédio da Vybe, andar por andar, com os setores, os
// agentes e as salas do time. A planta é a de mundo/planta.mjs e a situação de Criação e Atendimento é a de
// mundo/saude-andares.mjs (os mesmos arquivos puros do sistema atual). PR-9: aqui todo andar usa UMA escala só.
import { PLANTA, ZONAS_DO_PREDIO, nomeDoNivel } from '../../../mundo/planta.mjs';
// @ts-ignore: módulo puro do sistema atual, sem tipos
import { saudeDosAndares, URGENCIA } from '../../../mundo/saude-andares.mjs';
// @ts-ignore: módulo puro do sistema atual, sem tipos
import { apresentarAgente, validarAgentes } from '../../../mundo/atividade-agentes.mjs';
import { pl, primeiroNome } from './clientes.ts';
import { type Peca, situacaoDaPeca } from './fila.ts';

export type Setor = { id: string; nome: string; agente?: string; funcao?: string; papel?: string; skills?: string[]; estado?: string; modulo?: { tipo: string; alvo: string } | null };
export type Andar = { tipo?: string; id: string; nivel: number; nome: string; resumo?: string; cor?: string; setores: Setor[] };
export type Registro = { estado: string; em: string; tarefa: string; ferramenta?: string; ref?: string; resultado?: string; erro?: string };
export type Lido = { setor: string; estado: string; tarefa: string | null; desde: string | null; situacao: string; emCurso: number; ultimos: Registro[]; modo?: string };
export type Online = { id: string; nome: string; zona?: string };
const ANDARES = PLANTA as unknown as Andar[], Z = ZONAS_DO_PREDIO as Record<string, { andar: string; nome: string }>, U = URGENCIA as Record<number, { nome: string; cor: string }>;
export const zonasDo = (andar: string) => Object.entries(Z).filter(([, z]) => z.andar === andar).map(([id, z]) => ({ id, nome: z.nome }));
const TOM: Record<number, string> = { 1: 'perigo', 2: 'alerta', 3: 'alerta', 4: 'alerta', 5: '', 6: 'pronto' };
const BAHIA = 3 * 3600_000, diaBahia = (iso: string) => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t - BAHIA).toISOString().slice(0, 10) : ''; }, horaBahia = (iso: string | number) => { const t = typeof iso === 'number' ? iso : Date.parse(iso); return Number.isFinite(t) ? new Date(t - BAHIA).toISOString().slice(11, 16) : ''; };

// ---------- a central ----------
// A resposta de etapa=agentes passa pela mesma conferência do sistema atual; inválida vira erro, não tela quebrada.
export function lerCentral(d: unknown): { agentes: Lido[] | null; erro: string } { if (!d) return { agentes: null, erro: '' }; try { return { agentes: (validarAgentes(d) as { agentes: Lido[] }).agentes, erro: '' }; } catch (e) { return { agentes: null, erro: e instanceof Error ? e.message : 'Resposta inválida da central.' }; } }
export type Estado = { estado: string; rotulo: string; cor: string; tarefa: string | null; desde: string | null; ultimos: Registro[]; emCurso?: number; modo?: string };
export const estadoDo = (setor: string, lidos: Lido[] | null): Estado => apresentarAgente(lidos?.find((a) => a.setor === setor)) as Estado;
// PR-10: sem leitura nova, a tela diz desde quando; não finge que está tudo verde.
export const rodape = (o: { lidoEm?: number; erro: string; carregando: boolean }) => (o.erro ? { tom: 'alerta', texto: o.lidoEm ? `Agentes sem sinal da central desde ${horaBahia(o.lidoEm)}: os números dos agentes são da última leitura.` : 'Agentes sem sinal: a central do VYBES não respondeu.', tentar: true } : !o.lidoEm ? { tom: '', texto: o.carregando ? 'Consultando a central do VYBES…' : 'Sem leitura da central ainda.', tentar: false } : { tom: '', texto: `Central do VYBES · leitura às ${horaBahia(o.lidoEm)}`, tentar: false });

// ---------- os andares ----------
export type Entrada = { pecas: Peca[]; hoje: string; lidos: Lido[] | null; online: Online[]; clientesAtivos: number };
export type Linha = { id: string; nivel: number; selo: string; nome: string; titulo: string; resumo: string; cor: string; saude: number; corDaSaude: string; situacao: string; tom: string; motivo: string; numeros: { valor: number; rotulo: string }[] };
const n3 = (...l: [number, string, string][]) => l.map(([valor, um, varios]) => ({ valor, rotulo: valor === 1 ? um : varios }));
export function andares(e: Entrada): Linha[] { const sit = (d: Peca) => situacaoDaPeca(d, e.hoje), abertas = e.pecas.filter((d) => sit(d) !== 'concluida'), conta = (s: string) => abertas.filter((d) => sit(d) === s).length;
  const estados = (a: Andar) => a.setores.filter((s) => s.agente).map((s) => estadoDo(s.id, e.lidos).estado), porAndar = Object.fromEntries(ANDARES.map((a) => [a.id, estados(a)]));
  const S = saudeDosAndares({ itens: e.pecas, hoje: e.hoje, situacao: (d: Peca) => { const s = sit(d); return s === 'concluida' || s === 'atrasada' ? s : 'aberta'; }, agentes: porAndar }) as Record<string, { nivel: number; motivo: string }>;
  const emAprov = abertas.filter((d) => /aprova[cç]/i.test(d.status || '')), parada = (d: Peca) => { const t = Date.parse(`${String(d.status_updated_at || '').slice(0, 10)}T00:00:00Z`); return Number.isFinite(t) && (Date.parse(`${e.hoje}T00:00:00Z`) - t) / 86400_000 > 3; };
  return [...ANDARES].sort((x, y) => y.nivel - x.nivel).map((a) => { const es = porAndar[a.id], zonas = zonasDo(a.id), aqui = e.online.filter((p) => zonas.some((z) => z.id === p.zona)), comGente = zonas.filter((z) => aqui.some((p) => p.zona === z.id)).length, q = es.filter((x) => x === 'aguardando_aprovacao').length, trab = es.filter((x) => x === 'executando').length;
    // Uma escala só: Criação e Atendimento pela regra oficial; os demais pela dos agentes do andar (PR-5, PR-6: sem inventar leitura de módulo que não existe).
    const s = a.id === 'criacao' || a.id === 'comercial' ? S[a.id] : !es.length ? { nivel: 6, motivo: aqui.length ? `${pl(aqui.length, 'pessoa', 'pessoas')} no andar agora.` : 'Ninguém no andar agora.' } : es.includes('falhou') ? { nivel: 1, motivo: 'Um agente do andar falhou na última tarefa.' } : q ? { nivel: 4, motivo: `${pl(q, 'proposta do agente espera', 'propostas dos agentes esperam')} aprovação.` } : es.every((x) => x === 'sem_execucao' || x === 'indisponivel') ? { nivel: 5, motivo: 'Agentes sem execução ou sem leitura da central.' } : { nivel: 6, motivo: 'Tudo andando.' };
    const numeros = a.id === 'terreo' ? n3([abertas.length, 'peça em aberto', 'peças em aberto'], [conta('hoje'), 'sai hoje', 'saem hoje'], [trab, 'agente trabalhando', 'agentes trabalhando']) : a.id === 'comercial' ? n3([e.clientesAtivos, 'cliente ativo', 'clientes ativos'], [emAprov.length, 'em aprovação', 'em aprovação'], [emAprov.filter(parada).length, 'parada há mais de 3 dias', 'paradas há mais de 3 dias'])
      : a.id === 'criacao' ? n3([abertas.length - conta('atrasada') - conta('aprovar'), 'em produção', 'em produção'], [conta('atrasada'), 'atrasada', 'atrasadas'], [conta('aprovar'), 'para aprovar', 'para aprovar']) : es.length ? n3([trab, 'trabalhando', 'trabalhando'], [q, 'aguardando você', 'aguardando você'], [es.filter((x) => x === 'disponivel').length, 'disponível', 'disponíveis'])
      : n3([aqui.length, 'no andar agora', 'no andar agora'], [comGente, 'sala com gente', 'salas com gente'], [zonas.length, 'sala', 'salas']);
    return { id: a.id, nivel: a.nivel, selo: a.nivel === 0 ? 'T' : a.id === 'terraco' ? 'E' : String(a.nivel), nome: a.nome.replace(/^Terraço · /, ''), titulo: `${nomeDoNivel(a)} · ${a.nome.replace(/^Terraço · /, '')}`, resumo: a.resumo || '', cor: a.cor || '', saude: s.nivel, corDaSaude: U[s.nivel].cor, situacao: U[s.nivel].nome, tom: TOM[s.nivel], motivo: s.motivo, numeros }; }); }
// PR-8: o pior andar é o mais urgente de verdade (não só o primeiro vermelho), e âmbar também aparece.
export const piorAndar = (L: Linha[]) => [...L].filter((a) => a.saude <= 4).sort((x, y) => x.saude - y.saude || x.nivel - y.nivel)[0] || null;
export const chipDoMapa = (L: Linha[]) => { const p = piorAndar(L); return p ? { texto: `${p.titulo}: ${p.motivo}`, andar: p.id, tom: p.tom } : { texto: pl(L.length, 'andar', 'andares'), andar: '', tom: '' }; };
// O que o motor 3D recebe: a cor da faixa de cada andar.
export const coresDosAndares = (L: Linha[]) => Object.fromEntries(L.map((a) => [a.id, a.corDaSaude]));

// ---------- o painel de um andar ----------
const FASE: Record<string, string> = { ativo: 'Ativo', sombra: 'Em sombra', planejado: 'Planejado', pausado: 'Pausado', desligado: 'Desligado' };
const MODULO: Record<string, [string, string]> = { 'modo:vybes': ['Abrir o VYBES', 'vybes'], 'quadro:clientes': ['Abrir Clientes', 'clientes'], 'modo:clientes': ['Abrir Clientes', 'clientes'], 'janela:comercial': ['Abrir o Funil', 'funil'], 'quadro:producao': ['Abrir o Painel de trabalho', 'gestor'], 'modo:controler': ['Abrir Direção de arte', 'direcao'], 'modo:producao': ['Abrir a Agenda de produção', 'agenda'],
  'setor:setor:financas': ['Abrir Finanças', 'fin_hoje'], 'janela:impressoes': ['Abrir Impressões', 'impressoes'], 'quadro:automacoes': ['Abrir Automações', 'automacoes'], 'setor:setor:midia': ['Abrir Mídia', 'midia'], 'quadro:performance': ['Abrir Performance', 'performance'], 'modo:escritorio': ['Abrir a Equipe online', 'equipe'] };
// PR-7: todo módulo da planta tem nome e destino certos no v3.
export const destinoDoModulo = (m?: { tipo: string; alvo: string } | null) => { const d = m ? MODULO[`${m.tipo}:${m.alvo}`] : undefined; return d ? { rotulo: d[0], rota: d[1] } : null; };
export function painel(id: string, e: Entrada, semSinal: boolean) { const a = ANDARES.find((x) => x.id === id); if (!a) return null; const comAgente = a.setores.filter((s) => s.agente);
  const op = comAgente.map((s) => { const E = estadoDo(s.id, e.lidos), u = E.ultimos || [], hoje = u.filter((r) => diaBahia(r.em) === e.hoje).length, ok = u.filter((r) => r.estado === 'concluida').length, falhas = u.filter((r) => r.estado === 'falhou').length; // PR-15: "hoje" é o dia da Bahia
    return { setor: s.id, agente: s.agente!, nome: s.nome, cor: E.cor, estado: E.rotulo, fase: FASE[E.modo || s.estado || ''] || '—', hoje, ok, falhas, emCurso: E.emCurso || 0, sucesso: ok + falhas ? `${Math.round((ok / (ok + falhas)) * 100)}%` : '—', ultima: u[0] ? horaBahia(u[0].em) : '—', aguarda: E.estado === 'aguardando_aprovacao' ? `${E.tarefa || 'Aguardando aprovação'}${E.desde ? ` · desde ${horaBahia(E.desde)}` : ''}` : '' }; });
  const tOk = op.reduce((t, x) => t + x.ok, 0), tF = op.reduce((t, x) => t + x.falhas, 0), sem = semSinal || !e.lidos;
  return { precisa: op.filter((x) => x.aguarda).map((x) => ({ setor: x.setor, agente: x.agente, texto: x.aguarda })), temAgente: comAgente.length > 0, semSinal: sem,
    operacao: [{ rotulo: 'execuções hoje', valor: sem ? '—' : String(op.reduce((t, x) => t + x.hoje, 0)) }, { rotulo: 'sucesso (últimas)', valor: sem || !(tOk + tF) ? '—' : `${Math.round((tOk / (tOk + tF)) * 100)}%` }, { rotulo: 'falhas', valor: sem ? '—' : String(tF) }, { rotulo: 'em curso', valor: sem ? '—' : String(op.reduce((t, x) => t + x.emCurso, 0)) }], linhas: op,
    setores: a.setores.map((s) => ({ id: s.id, letras: s.agente ? s.agente.slice(0, 2) : '★', titulo: s.agente ? `${s.nome} · ${s.agente}` : s.nome, papel: s.papel || '', estado: s.agente ? estadoDo(s.id, e.lidos) : null, skills: s.skills || [], temAgente: Boolean(s.agente), modulo: destinoDoModulo(s.modulo), semModulo: s.modulo ? '' : 'Ainda sem sistema próprio: começa quando o setor tiver ferramenta.' })),
    salas: zonasDo(a.id).map((z) => { const g = e.online.filter((p) => p.zona === z.id); return { zona: z.id, nome: z.nome, quem: g.length ? g.map((p) => primeiroNome(p.nome)).join(', ') : 'ninguém agora' }; }), notaDasSalas: 'A voz liga só com quem está na mesma sala.' }; }
// O que o motor 3D devolve num clique: para onde a tela vai.
export type Alvo = { tipo: string; andar?: string; setor?: string; zona?: string; nome?: string } | null;
export const andarDoAlvo = (a: Alvo) => (!a ? '' : a.tipo === 'vybes' ? 'terreo' : a.tipo === 'zona' && a.zona ? Z[a.zona]?.andar || a.andar || '' : a.andar || '');
export const nivelDo = (id: string) => ANDARES.find((a) => a.id === id)?.nivel ?? null;

// ---------- o andar por dentro ----------
// O que o motor de mundo/sala.mjs (abrirAndar) recebe: as salas do andar, a bancada com uma mesa por agente e as mesas
// livres. PR-16: sem as sobras das salas pessoais ("Vista arrumada", sala com dono), que não existem no prédio.
export function porDentro(id: string) { const a = ANDARES.find((x) => x.id === id); if (!a) return null; const zonas = zonasDo(id), ag = a.setores.filter((s) => s.agente).map((s) => ({ id: s.id, agente: s.agente!, nome: s.nome })); if (!zonas.length && !ag.length) return null;
  return { id, titulo: `${nomeDoNivel(a)} · ${a.nome.replace(/^Terraço · /, '')}`, nome: a.nome, cor: a.cor || '#FF7A2F', agentes: ag, mesasLivres: a.tipo === 'agentes' ? Math.max(0, 6 - ag.length) : 0, zonas: zonas.map((z) => ({ id: z.id, nome: z.nome, dono: null, tipo: z.id === 'recepcao' ? 'convivencia' : z.id, perfil: null, L: null, itens: [] })),
    dica: zonas.length ? 'Todo mundo do andar aparece aqui. Clique numa sala para entrar: a voz liga só com quem está nela.' : 'Os agentes do setor nas mesas. Clique numa mesa para abrir o agente.' }; }
export const estadosPorDentro = (id: string, lidos: Lido[] | null, conectado: boolean) => Object.fromEntries((porDentro(id)?.agentes || []).map((s) => { const e = estadoDo(s.id, lidos); return [s.id, { estado: e.estado, cor: e.cor, rotulo: e.rotulo, tarefa: e.tarefa || '', conectado }]; }));
export const genteDoAndar = (id: string, online: Online[], eu: string) => { const z = new Set(zonasDo(id).map((x) => x.id)); return online.filter((p) => p.zona && z.has(p.zona)).map((p) => ({ id: String(p.id), nome: String(p.id) === eu ? 'Você' : p.nome, zona: p.zona!, eu: String(p.id) === eu })); };
export const vozNoAndar = (id: string, minhaZona: string, conectado: boolean) => (!conectado ? 'Sem presença agora' : minhaZona && zonasDo(id).some((z) => z.id === minhaZona) ? `Na sala ${Z[minhaZona].nome}` : 'Fora das salas · sem voz');

// O cartão ao passar o mouse no prédio 3D: uma sala, a mesa de um agente ou a faixa de um andar.
export function dicaDoAlvo(a: Alvo, L: Linha[], online: Online[], lidos: Lido[] | null) { if (!a) return null; const andar = L.find((x) => x.id === andarDoAlvo(a));
  if (a.tipo === 'zona' && a.zona && Z[a.zona]) { const g = online.filter((p) => p.zona === a.zona); return { titulo: Z[a.zona].nome, linhas: [g.length ? `${g.map((p) => primeiroNome(p.nome)).join(', ')} aqui agora` : 'Ninguém agora', 'Clique para abrir o andar'] }; }
  if (a.tipo === 'setor' && a.setor) { const s = ANDARES.flatMap((x) => x.setores).find((x) => x.id === a.setor); if (!s) return null; return { titulo: s.nome, linhas: [`${andar?.nome || ''}${s.agente ? ` · agente ${s.agente}` : ''}`, s.agente ? estadoDo(s.id, lidos).rotulo : '', andar?.motivo || '', 'Clique para abrir o andar'].filter(Boolean) }; }
  if ((a.tipo === 'andar' || a.tipo === 'vybes') && andar) return { titulo: andar.titulo, linhas: [`${andar.situacao} · ${andar.motivo}`, 'Clique para abrir'] };
  return null; }
