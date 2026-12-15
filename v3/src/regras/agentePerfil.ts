// O PERFIL DE UM AGENTE (rota `agentes`, vista de um agente; inventário v3/inventario/agentes.md §3.5 a §3.7): os
// números, o que ele faz agora, as rotinas, os achados, as lições, o estado e as atribuições. A fila e quem é quem
// estão em regras/agentes.ts. Tudo aqui é texto e conta; as notas e a projeção são da central do VYBES.
import { type Achado, type Atividade, type Item, type Licao, type Modo, type Perfil, quando } from './agentes.ts';
import { pl } from './clientes.ts';

export type Rotina = { id: string; quando?: string; texto: string; evita?: string; nova?: boolean; fixa?: boolean; motor?: string; leNomes?: string[]; geraNomes?: string[]; codigo?: string; ligada?: boolean; desligadaPor?: string; ultimaRodada?: { em?: string } | null };
export type Atribuicao = { id: string; setor: string; texto: string; cliente?: string; frequencia?: string; frequenciaTexto?: string; horario?: string; estado: string; proxima?: string | null; criadaPor?: string; vezes?: number };
export type AchadoCheio = Achado & { ficha?: string; versaoSugerida?: string; fechadoEm?: string; comoFechou?: string; estado?: string };
export type PerfilCheio = Omit<Perfil, 'achados' | 'numeros' | 'projecao'> & { rotinas?: Rotina[]; achados?: { abertos?: AchadoCheio[]; resolvidos?: AchadoCheio[] };
  numeros?: { acerto?: number | null; abertos?: number; altas?: number; resolvidos7d?: number; errados7d?: number; horasAteResolver?: number | null; decididas14d?: number; aceitacao?: number | null };
  historico?: Record<string, { concluidas?: number; falhas?: number; aguardando?: number }>; projecao?: { proximas?: { em: string; tipo: string; id: string; texto: string }[]; tendencia?: string; subirNivel?: string | null } };

const ms = (iso?: string | null) => { const t = Date.parse(iso || ''); return Number.isFinite(t) ? t : 0; }, FUSO = 3 * 3600_000, SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const diaBahia = (t: number) => new Date(t - FUSO).toISOString().slice(0, 10), ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const horaCurta = (iso: string | null | undefined, agora: number) => { const t = ms(iso); if (!t) return ''; const d = Math.round((Date.parse(diaBahia(t)) - Date.parse(diaBahia(agora))) / 86400_000), hh = new Date(t - FUSO).toISOString().slice(11, 16); return `${d === 0 ? 'hoje' : d === 1 ? 'amanhã' : d === -1 ? 'ontem' : d > 1 && d < 7 ? SEM[new Date(t - FUSO).getUTCDay()] : ddmm(diaBahia(t))} ${hh}`; };

// ---------- o estado ----------
export const ESTADOS: { id: Exclude<Modo, 'planejado'>; nome: string; frase: string }[] = [{ id: 'ativo', nome: 'Ativo', frase: 'Age sozinho e conta no grupo dos sócios o que fez.' }, { id: 'sombra', nome: 'Sombra', frase: 'Trabalha, mas cada ação espera o OK de um dono.' }, { id: 'pausado', nome: 'Pausado', frase: 'Parado por um tempo; volta sozinho na data marcada.' }, { id: 'desligado', nome: 'Desligado', frase: 'Não roda nada até um dono ligar.' }];
export const NOTA_DO_ESTADO = 'Ativo faz sozinho e conta no grupo dos sócios. Sombra pede o OK de um dono no grupo dos sócios ou aqui em Depende de você. Pausado e desligado não rodam as rotinas.';
export function pilula(modo: Modo, ate: string | undefined, agora: number) { const e = ESTADOS.find((x) => x.id === modo), volta = modo === 'pausado' && ms(ate) ? `volta ${horaCurta(ate, agora)}` : '';
  return { texto: modo === 'planejado' ? 'Planejado' : `${e!.nome}${volta ? ` · ${volta}` : ''}`, tom: modo === 'ativo' ? 'pronto' : modo === 'pausado' ? 'alerta' : '', frase: modo === 'planejado' ? 'Ainda sem rotina: falta ligar as ferramentas deste setor.' : e!.frase }; }
// Para o campo datetime-local: a data de volta na hora da Bahia.
export const paraCampo = (iso?: string) => (ms(iso) ? new Date(ms(iso) - FUSO).toISOString().slice(0, 16) : ''), doCampo = (v: string) => (v ? new Date(`${v}:00-03:00`).toISOString() : '');
// A central exige a volta no futuro e em até 90 dias: a tela diz antes de mandar.
export const problemaDoEstado = (estado: string, ate: string, agora: number) => (estado === 'pausado' && ate && !(ms(doCampo(ate)) > agora && ms(doCampo(ate)) <= agora + 90 * 86400_000) ? 'A data de volta precisa ser no futuro, em até 90 dias.' : '');
export const corpoDoEstado = (setor: string, estado: string, ate: string) => ({ etapa: 'estado', setor, estado, ...(estado === 'pausado' && ate ? { ate: doCampo(ate) } : {}) });
// AG-3: mudar o estado sempre pergunta (antes só "Dar autonomia" perguntava).
export function perguntaDoEstado(agente: string, estado: string, ate: string, agora: number) { const e = ESTADOS.find((x) => x.id === estado)!;
  return estado === 'ativo' ? { titulo: `Dar autonomia a ${agente}?`, texto: 'Ele passa a agir sozinho, sem esperar o OK de um dono, e conta no grupo dos sócios o que fez. Dá para voltar a Sombra no Estado.', confirmar: 'Dar autonomia' }
    : { titulo: `Passar ${agente} para ${e.nome}?`, texto: `${e.frase}${estado === 'pausado' ? (ate ? ` Volta ${horaCurta(doCampo(ate), agora)}.` : ' Sem data de volta: fica parado até um dono mudar.') : ''}`, confirmar: `Passar para ${e.nome}`, perigo: estado === 'desligado' || estado === 'pausado' }; }
export const avisoDoEstado = (agente: string, estado: string) => (estado === 'ativo' ? `${agente} agora age sozinho (Ativo).` : `Estado salvo: ${ESTADOS.find((x) => x.id === estado)?.nome || estado}.`);

// ---------- os cinco números ----------
export function numeros(P: PerfilCheio | undefined, modo: Modo, erro: string) { const n = P?.numeros || {}, nota = typeof n.acerto === 'number' ? Math.round(n.acerto) : null, dec = n.decididas14d || 0;
  // "Sair da sombra": a central sugere autonomia com 20 decisões em 14 dias e 70% aceitas.
  const sombra = modo === 'planejado' ? ['—', 'planejado', 0] : modo !== 'sombra' ? ['—', modo === 'ativo' ? 'já age sozinho' : 'parado', 0] : !P ? ['—', '14 dias', 0] : [`${dec} / 20`, n.aceitacao != null ? `aceitação ${Math.round(n.aceitacao)}% (pede 70%)` : 'sem decisão contada', Math.min(100, (dec / 20) * 100)];
  return [{ rotulo: 'Acerto · 7 dias', valor: nota == null ? '—' : `${nota}%`, sub: !P ? erro || 'lendo a central…' : nota == null ? 'sem achado fechado ainda' : pl(n.errados7d || 0, 'errado', 'errados'), tom: nota != null && nota < 60 ? 'perigo' : '', pct: -1 },
    { rotulo: 'Em aberto', valor: P ? String(n.abertos ?? 0) : '—', sub: n.altas ? pl(n.altas, 'urgente', 'urgentes') : 'sem urgência', tom: n.altas ? 'perigo' : '', pct: -1 },
    { rotulo: 'Resolvidos · 7 dias', valor: P ? String(n.resolvidos7d ?? 0) : '—', sub: P?.projecao?.tendencia || 'em 7 dias', tom: '', pct: -1 },
    // AG-5: o valor é a mediana, e a tela diz isso.
    { rotulo: 'Até resolver', valor: typeof n.horasAteResolver === 'number' ? `${String(n.horasAteResolver).replace('.', ',')} h` : '—', sub: 'mediana, em 7 dias', tom: '', pct: -1 },
    { rotulo: 'Sair da sombra', valor: sombra[0] as string, sub: sombra[1] as string, tom: '', pct: modo === 'sombra' && P ? (sombra[2] as number) : -1 }]; }

// ---------- agora, o que fez, o que vem ----------
const ROTULO: Record<string, string> = { executando: 'Executando', aguardando_aprovacao: 'Aguardando aprovação', concluida: 'Concluída', falhou: 'Falhou' };
export function agora(a: Atividade | undefined, semSinal: boolean, P: PerfilCheio | undefined, t: number) { const u = a?.ultimos || [], prox = (P?.projecao?.proximas || []).filter((x) => ms(x.em) > t);
  return [semSinal ? 'Sem leitura da central do VYBES agora: a atividade aparece quando ela responder.' : a?.tarefa ? `${a.tarefa}` : u[0] ? `Último: ${u[0].tarefa || 'sem descrição'} · ${quando(u[0].em)}` : 'Nada registrado ainda.',
    prox[0] ? `Próxima execução: ${horaCurta(prox[0].em, t)}, ${prox[0].texto}${prox.length > 1 ? ` · mais ${prox.length - 1} até amanhã` : ''}` : P ? 'Nada marcado até amanhã.' : '']; }
export const ultimos = (a?: Atividade) => (a?.ultimos || []).map((r, i) => ({ id: `${i}`, cab: `${quando(r.em)} · ${ROTULO[r.estado] || r.estado}`, tom: r.estado === 'falhou' ? 'perigo' : '', tarefa: r.tarefa || 'Sem descrição', det: `${(r as { resultado?: string }).resultado || r.erro || 'Sem resultado final.'}${r.ferramenta ? ` · ${r.ferramenta}` : ''}`, peca: /^vybe:\d+$/.test(r.ref || '') ? r.ref!.split(':')[1] : '' }));
export const proximas = (P: PerfilCheio | undefined, t: number) => (P?.projecao?.proximas || []).filter((x) => ms(x.em) > t).slice(0, 8).map((x) => ({ id: `${x.tipo}:${x.id}:${x.em}`, texto: `${horaCurta(x.em, t)} · ${x.texto}`, tipo: x.tipo === 'atribuicao' ? 'atribuição' : 'rotina' }));
// AG-16: os 14 dias são dias de verdade, com zero onde não houve execução; "hoje" é hoje.
export function historico(P: PerfilCheio | undefined, t: number) { const H = P?.historico || {}, dias = Array.from({ length: 14 }, (_, i) => diaBahia(t - (13 - i) * 86400_000)), c = dias.map((d) => H[d]?.concluidas || 0), f = dias.map((d) => H[d]?.falhas || 0), tc = c.reduce((a, b) => a + b, 0), tf = f.reduce((a, b) => a + b, 0);
  return { vazio: !tc && !tf ? 'Sem execução registrada nos últimos 14 dias.' : '', concluidas: c, falhas: f, eixo: [ddmm(dias[0]), ddmm(dias[7]), 'hoje'], resumo: `${pl(tc, 'concluída', 'concluídas')}, ${pl(tf, 'falha', 'falhas')}` }; }

// ---------- rotinas ----------
const MOTOR: Record<string, [string, string]> = { qwen: ['Qwen', 'O Qwen lê e escreve o resultado.'], logica: ['lógica fixa', 'Regra escrita no código, sem modelo.'], misto: ['lógica + Qwen', 'A regra acha, o Qwen escreve.'], vybe_os: ['Vybe OS', 'Roda dentro do Vybe OS.'], nao_mapeado: ['não mapeada', 'Origem ainda não conferida no código.'] };
export const rotinas = (P: PerfilCheio | undefined) => (P?.rotinas || []).map((r) => ({ id: r.id, nome: r.texto, nova: Boolean(r.nova), quando: r.quando || '', motor: (MOTOR[r.motor || ''] || MOTOR.nao_mapeado)[0], dicaDoMotor: (MOTOR[r.motor || ''] || MOTOR.nao_mapeado)[1], fixa: Boolean(r.fixa), ligada: r.ligada !== false,
  det: [r.evita ? `Evita: ${r.evita}` : '', r.leNomes?.length ? `lê ${r.leNomes.join(', ')}` : '', r.geraNomes?.length ? `gera ${r.geraNomes.join(', ')}` : '', r.ultimaRodada?.em ? `última rodada ${quando(r.ultimaRodada.em)}` : '', r.ligada === false && r.desligadaPor ? `desligada por ${r.desligadaPor}` : ''].filter(Boolean).join(' · '), codigo: r.codigo || '' }));
// AG-3: desligar pergunta antes (ligar de volta não).
export const perguntaDaRotina = (nome: string, agente: string) => ({ titulo: `Desligar "${nome}"?`, texto: `${agente} deixa de rodar esta rotina a partir da próxima execução, até um dono ligar de novo.`, confirmar: 'Desligar', perigo: true });
export const avisoDaRotina = (ligar: boolean) => (ligar ? 'Rotina ligada.' : 'Rotina desligada: o agendador pula até ligar de novo.');

// ---------- achados e lições do agente ----------
const SELO: Record<string, [string, string]> = { alta: ['Urgente', 'perigo'], media: ['Atenção', 'alerta'], baixa: ['De olho', ''] };
export function achados(P: PerfilCheio | undefined) { const ab = P?.achados?.abertos || [], re = P?.achados?.resolvidos || [];
  const l = (a: AchadoCheio, aberto: boolean) => ({ chave: a.chave, aberto, selo: aberto ? (SELO[a.gravidade || ''] || SELO.baixa)[0] : a.estado === 'errado' ? 'Errado' : a.estado === 'ignorado' ? 'Ignorado' : 'Resolvido', tom: aberto ? (SELO[a.gravidade || ''] || SELO.baixa)[1] : '', fato: a.fato || 'Achado sem descrição',
    det: [a.cliente, a.prova, a.sugestao, aberto ? (ms(a.primeiraVez) ? `desde ${quando(a.primeiraVez)}` : '') : `${a.comoFechou || 'fechado'}${ms(a.fechadoEm) ? ` ${quando(a.fechadoEm)}` : ''}`, aberto && a.vezes ? `visto ${pl(a.vezes, 'vez', 'vezes')}` : ''].filter(Boolean).join(' · '), ficha: a.ficha || '', versao: a.versaoSugerida || '', peca: /^vybe:\d+$/.test(a.ref || '') ? a.ref!.split(':')[1] : '' });
  return { titulo: `${ab.length} em aberto`, linhas: [...ab.map((a) => l(a, true)), ...re.map((a) => l(a, false))], vazio: 'Nada em aberto nem fechado nos últimos dias.' }; }
// O achado e a lição do perfil viram itens da fila para reusar a mesma pergunta e o mesmo corpo de gravação.
export const itemDoAchado = (a: { chave: string; fato: string }, setor: string): Item => ({ tipo: 'achado', id: `pf:${a.chave}`, setores: [setor], em: 0, titulo: a.fato, detalhe: '', chaves: [a.chave] });
export const itemDaLicao = (l: { id: string; texto: string }, setor: string): Item => ({ tipo: 'licao', id: `pl:${l.id}`, setores: [setor], em: 0, titulo: l.texto, detalhe: '', licoes: [`${setor}:${l.id}`] });
const LICAO: Record<string, [string, string]> = { em_revisao: ['Em revisão', 'alerta'], incorporada: ['Valendo', 'pronto'], contestada: ['Não vale', ''] };
export const licoes = (P: PerfilCheio | undefined) => ((P?.licoes || []) as Licao[]).map((l) => ({ id: l.id, texto: l.texto, selo: (LICAO[l.estado] || [l.estado, ''])[0], tom: (LICAO[l.estado] || ['', ''])[1], prova: l.prova || '', revisar: l.estado === 'em_revisao' }));

// ---------- atribuições ----------
export const FREQUENCIAS = [['uma_vez', 'Uma vez'], ['diaria', 'Todo dia'], ['semanal', 'Toda semana'], ['mensal', 'Todo mês']] as const;
export const atribuicoes = (lista: Atribuicao[], setor: string, agora: number) => lista.filter((a) => a.setor === setor).map((a) => ({ id: a.id, texto: a.texto, estado: a.estado,
  det: [`${a.frequenciaTexto || FREQUENCIAS.find((f) => f[0] === a.frequencia)?.[1] || a.frequencia || ''}${a.horario ? ` às ${a.horario}` : ''}`, a.cliente, a.estado === 'ativa' ? (ms(a.proxima) ? `próxima ${horaCurta(a.proxima, agora)}` : 'ativa') : a.estado === 'concluida' ? 'concluída' : a.estado, `rodou ${a.vezes || 0}x`, a.criadaPor ? `por ${a.criadaPor}` : ''].filter(Boolean).join(' · '),
  alternar: a.estado === 'ativa' ? (['pausar', 'Pausar'] as const) : a.estado === 'pausada' ? (['retomar', 'Retomar'] as const) : null }));
export type FormDeAtribuicao = { texto: string; cliente: string; frequencia: string; horario: string };
export const ATRIBUICAO_NOVA: FormDeAtribuicao = { texto: '', cliente: '', frequencia: 'diaria', horario: '09:00' };
export const problemaDaAtribuicao = (f: FormDeAtribuicao) => (!f.texto.trim() ? 'Escreva o que o agente deve fazer.' : !/^\d\d:\d\d$/.test(f.horario) ? 'Escolha o horário.' : '');
export const corpoDaAtribuicao = (setor: string, f: FormDeAtribuicao) => ({ etapa: 'atribuir', acao: 'criar', setor, texto: f.texto.trim().slice(0, 500), cliente: f.cliente, frequencia: f.frequencia, horario: f.horario });
export const notaDaAtribuicao = (agente: string, modo: Modo) => (modo === 'ativo' ? `${agente} está ativo: quando vencer, ele faz e conta no grupo dos sócios.` : `Modo sombra: quando vencer, vira proposta de ${agente} e espera a aprovação de um dono.`) + (modo === 'planejado' ? ' Este setor ainda não tem as ferramentas ligadas: a proposta fica registrada, mas ninguém executa sozinho.' : '');
export const perguntaDeRemover = (texto: string) => ({ titulo: 'Remover esta atribuição?', texto: `"${texto}" deixa de rodar e some da lista.`, confirmar: 'Remover', perigo: true });
export const SO_DONOS = 'Só os donos (Paulo, Vinícius, Ewerton e Deivid) dão atribuições aos agentes.';
// AG-13: sem leitura da central a tela diz isso, e não "reinicie com a versão nova".
export const SEM_ATRIBUICOES = 'Sem leitura da central agora: as atribuições aparecem quando ela responder.';
