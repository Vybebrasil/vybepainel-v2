// RECURSOS HUMANOS › PEDIDOS E CALENDÁRIO, segunda parte (inventário v3/inventario/rh-produtividade-pedidos.md,
// §R3.7, §R3.10 a §R3.12): a pesquisa de clima (anônima), a visão geral do quadro, as datas de RH e a folha do mês.
// As contas (eNPS, médias, headcount, tempo de casa) são do servidor; aqui fica o que a tela mostra. Acidentes
// corrigidos (RR-n) no ponto.
import { pl } from './clientes.ts';
import { nascimentoDoForm } from './rhPedidos.ts';
import { MESES } from './sazonal.ts';

const dm = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : ''), mais = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400_000).toISOString().slice(0, 10), um = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const reais = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ---------- a pesquisa de clima ----------
export type Atual = { id: string; titulo: string; abre: string; fecha: string; situacao: 'aberta' | 'agendada'; respondeu?: boolean };
export type Resultado = { respostas?: number; minimo?: number; liberado?: boolean; enps?: number | null; promotores?: number; detratores?: number; dimensoes?: { id: string; nome: string; media: number | null }[]; comentarios?: string[] };
export type Historico = { id: string; titulo: string; abre: string; fecha: string; situacao: 'aberta' | 'agendada' | 'encerrada'; resultado?: Resultado; vs?: { delta: number | null }; vsDimensoes?: Record<string, number | null> };
export type Pesquisa = { atual?: Atual | null; dimensoes?: { id: string; nome: string }[]; minimo?: number; equipe?: number; historico?: Historico[] };
export type Clima = { gestao?: boolean; rhPronto?: boolean; pesquisa?: Pesquisa };

export function consulta(d: Clima): { texto: string; acao: '' | 'responder' | 'iniciar' | 'ver'; botao: string; sub: string } { const a = d.pesquisa?.atual, h = d.pesquisa?.historico || [], resp = d.gestao && a ? h.find((x) => x.id === a.id)?.resultado?.respostas : undefined, quantos = resp != null && d.pesquisa?.equipe ? ` ${resp} de ${d.pesquisa.equipe} responderam.` : '';
  if (a?.situacao === 'aberta') return a.respondeu ? { texto: `Você já respondeu "${a.titulo}". Fica aberta até ${dm(a.fecha)}.${quantos}`, acao: d.gestao ? 'ver' : '', botao: 'Ver as pesquisas', sub: 'resultado somado' } : { texto: `"${a.titulo}" está aberta até ${dm(a.fecha)}: seis perguntas, sem nome.${quantos}`, acao: 'responder', botao: 'Responder a pesquisa', sub: 'anônima' };
  if (a?.situacao === 'agendada') return { texto: `"${a.titulo}" abre em ${dm(a.abre)}.`, acao: d.gestao ? 'ver' : '', botao: 'Ver as pesquisas', sub: 'resultado somado' };
  return { texto: 'A pesquisa de clima é anônima. Nenhuma pesquisa aberta agora.', acao: d.gestao ? (h.length ? 'ver' : 'iniciar') : '', botao: h.length ? 'Ver as pesquisas' : 'Iniciar pesquisa', sub: h.length ? 'resultado somado' : 'com período' }; }
export function situacao(d: Clima): { titulo: string; texto: string; responder: boolean } { const a = d.pesquisa?.atual;
  if (d.rhPronto === false) return { titulo: 'Ainda não disponível', texto: 'A pesquisa de clima com período ainda não está disponível. Os donos já sabem o que falta.', responder: false };
  if (a?.situacao === 'aberta') return a.respondeu ? { titulo: 'Obrigado por responder', texto: `A sua resposta entrou sem nome nem hora. "${a.titulo}" fica aberta até ${dm(a.fecha)}.`, responder: false } : { titulo: a.titulo, texto: `Aberta até ${dm(a.fecha)}. Seis perguntas rápidas, sem nome: a sua resposta entra sem nome e sem hora.`, responder: true };
  if (a?.situacao === 'agendada') return { titulo: 'Pesquisa agendada', texto: `"${a.titulo}" abre em ${dm(a.abre)} e fica até ${dm(a.fecha)}.`, responder: false };
  return { titulo: 'Nenhuma pesquisa aberta agora', texto: d.gestao ? 'Abra uma pesquisa com período: cada pessoa responde uma vez, sem nome.' : 'Quando os donos abrirem uma pesquisa, ela aparece aqui.', responder: false }; }

export type FormDeResposta = { enps: string; notas: Record<string, string>; comentario: string };
export const respostaNova = (): FormDeResposta => ({ enps: '', notas: {}, comentario: '' });
export const PERGUNTA_ENPS = 'De 0 a 10, você recomendaria a Vybe como lugar para trabalhar?', NOTA_ENPS = '0 = de jeito nenhum · 10 = com certeza', NOTA_DIMENSOES = '1 = muito ruim · 5 = ótimo';
// RR-7: a nota do anonimato diz o que de fato acontece (a gestão vê quantos responderam enquanto a pesquisa está aberta).
export const notaDoAnonimato = (minimo = 3) => `A resposta entra sem nome e sem hora, e o resultado só aparece somado, com ${minimo} respostas ou mais, depois que a pesquisa encerra. Enquanto ela está aberta, quem administra vê só quantos já responderam. Evite escrever no comentário algo que identifique você.`;
export function problemaDaResposta(f: FormDeResposta, dims: { id: string; nome: string }[]) { if (f.enps === '') return 'Escolha uma nota de 0 a 10 para a recomendação.'; for (const x of dims) if (!f.notas[x.id]) return `${x.nome}: escolha de 1 a 5.`; return f.comentario.length > 1000 ? 'Comentário: até 1.000 caracteres.' : ''; }
export const corpoDaResposta = (id: string, f: FormDeResposta) => ({ acao: 'pesquisa_responder', pesquisa_id: id, enps: Number(f.enps), comentario: f.comentario.trim(), ...Object.fromEntries(Object.entries(f.notas).map(([k, v]) => [k, Number(v)])) });

export type FormDeAbrir = { titulo: string; abre: string; fecha: string };
export const abrirNova = (hoje: string): FormDeAbrir => ({ titulo: `Clima ${hoje.slice(5, 7)}/${hoje.slice(0, 4)}`, abre: hoje, fecha: mais(hoje, 7) });
export const NOTA_DE_ABRIR = 'Todos da equipe respondem uma vez: recomendação (eNPS) e cinco notas de 1 a 5. Uma pesquisa por vez; fica aberta no máximo 60 dias.';
// As recusas do servidor, ditas antes de enviar; RR-6: abertura no passado é recusada aqui (o servidor aceitaria).
export function problemaDeAbrir(f: FormDeAbrir, hoje: string) { const t = f.titulo.trim(); if (!t || t.length > 120) return 'Dê um nome de até 120 caracteres à pesquisa.'; if (!f.abre || !f.fecha) return 'Informe as datas de abertura e de fim.'; if (f.abre < hoje) return 'A abertura não pode estar no passado.'; if (f.fecha < f.abre) return 'O fim vem depois da abertura.';
  return Math.round((Date.parse(f.fecha) - Date.parse(f.abre)) / 86400_000) > 60 ? 'A pesquisa fica aberta no máximo 60 dias.' : ''; }
export const corpoDeAbrir = (f: FormDeAbrir) => ({ acao: 'pesquisa_abrir', titulo: f.titulo.trim(), abre: f.abre, fecha: f.fecha });
// RR-6: o aviso diz se ela já abriu ou se ficou agendada.
export const avisoDeAberta = (f: FormDeAbrir, hoje: string) => (f.abre > hoje ? `Pesquisa agendada: abre em ${dm(f.abre)} e a equipe responde até ${dm(f.fecha)}.` : 'Pesquisa aberta. A equipe já pode responder.');
export const perguntaDeEncerrar = (a: Atual) => ({ titulo: `Encerrar "${a.titulo}" agora?`, texto: a.situacao === 'agendada' ? 'Ela ainda não abriu: encerrando, ninguém chega a responder.' : 'Ninguém mais consegue responder, e o resultado somado aparece se houver respostas suficientes.', confirmar: 'Encerrar', perigo: true });

const SITUACAO = { aberta: 'Aberta', agendada: 'Agendada', encerrada: 'Encerrada' };
const variacao = (v: number | null | undefined, unidade: [string, string]) => (v == null ? '' : v === 0 ? 'igual à anterior' : `${v > 0 ? '▲' : '▼'} ${um(Math.abs(v))} ${Math.abs(v) < 2 ? unidade[0] : unidade[1]} vs anterior`);
// RR-7: com a pesquisa ainda aberta a tela mostra só quantos responderam; eNPS, médias e comentários aparecem depois
// que ela encerra (antes mudavam a cada resposta nova, o que num time pequeno entrega quem respondeu).
export function resultado(h: Historico, equipe: number | undefined) { const r = h.resultado || {}, n = r.respostas || 0, cab = { periodo: `${dm(h.abre)} a ${dm(h.fecha)}`, titulo: h.titulo, situacao: SITUACAO[h.situacao] || '', de: equipe ? `${n} de ${equipe}` : String(n) };
  if (h.situacao !== 'encerrada') return { ...cab, espera: h.situacao === 'agendada' ? 'Ainda não abriu.' : `${pl(n, 'resposta', 'respostas')}${equipe ? ` de ${pl(equipe, 'pessoa', 'pessoas')}` : ''}. O resultado somado aparece quando a pesquisa encerrar.`, cartoes: [], barras: [], comentarios: [] as string[] };
  if (!r.liberado) return { ...cab, espera: `${pl(n, 'resposta', 'respostas')}${equipe ? ` de ${pl(equipe, 'pessoa', 'pessoas')}` : ''}. O resultado aparece com ${r.minimo || 3} ou mais, para ninguém ser identificado.`, cartoes: [], barras: [], comentarios: [] as string[] };
  return { ...cab, espera: '', cartoes: [{ rotulo: 'eNPS', valor: String(r.enps ?? '—'), sub: variacao(h.vs?.delta, ['ponto', 'pontos']) || 'sem pesquisa anterior para comparar' }, { rotulo: 'Respostas', valor: cab.de, sub: equipe ? 'da equipe de hoje' : '' }, { rotulo: 'Promotores (9–10)', valor: String(r.promotores || 0), sub: '' }, { rotulo: 'Detratores (0–6)', valor: String(r.detratores || 0), sub: '' }],
    barras: (r.dimensoes || []).map((x) => ({ id: x.id, nome: x.nome, valor: x.media == null ? '—' : x.media.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), pct: x.media == null ? 0 : Math.round((x.media / 5) * 100), sub: variacao(h.vsDimensoes?.[x.id], ['ponto', 'pontos']) })), comentarios: r.comentarios || [] }; }
export const NOTA_DO_RESULTADO = 'eNPS = % de promotores − % de detratores (de −100 a 100). Médias de 1 a 5. "Da equipe" é quem tem acesso hoje, não na data da pesquisa.';
export const anteriores = (h: Historico[]) => h.map((x) => { const r = x.resultado || {}, fechada = x.situacao === 'encerrada'; return { id: x.id, titulo: x.titulo, sub: `${dm(x.abre)} a ${dm(x.fecha)} · ${pl(r.respostas || 0, 'resposta', 'respostas')}${!fechada ? ` · ${SITUACAO[x.situacao].toLowerCase()}` : !r.liberado ? ' · abaixo do mínimo de respostas' : ''}`, enps: fechada && r.liberado ? String(r.enps) : '—' }; });

// ---------- a visão geral (gestão) ----------
type Bloco = { headcount?: number; admissoes?: number; desligamentos?: number; tempoMedioMeses?: number | null };
export type Visao = { periodo?: { tipo: 'mensal' | 'anual'; rotulo?: string }; atual?: Bloco; vs?: Record<string, { delta: number | null }>; semEntrada?: number };
export const rotuloDoPeriodo = (tipo: string, ref: string) => (tipo === 'anual' ? ref.slice(0, 4) : `${MESES[Number(ref.slice(5, 7)) - 1].toLowerCase()} de ${ref.slice(0, 4)}`);
export const outroPeriodo = (tipo: string, ref: string, passo: number) => new Date(Date.UTC(Number(ref.slice(0, 4)) + (tipo === 'anual' ? passo : 0), Number(ref.slice(5, 7)) - 1 + (tipo === 'anual' ? 0 : passo), 1)).toISOString().slice(0, 7);
export const podeAvancar = (tipo: string, ref: string, hoje: string) => (tipo === 'anual' ? Number(ref.slice(0, 4)) < Number(hoje.slice(0, 4)) : ref < hoje.slice(0, 7));
export function visao(v: Visao) { const anual = v.periodo?.tipo === 'anual', a = v.atual || {}, vs = (k: string) => { const dlt = v.vs?.[k]?.delta; return dlt == null ? 'sem base no período anterior' : dlt === 0 ? 'igual ao período anterior' : `${dlt > 0 ? '▲' : '▼'} ${um(Math.abs(dlt))} vs ${anual ? 'ano' : 'mês'} anterior`; }, t = a.tempoMedioMeses, s = v.semEntrada || 0;
  return { numeros: [{ rotulo: 'Headcount', valor: String(a.headcount ?? 0), sub: vs('headcount') }, { rotulo: 'Admissões', valor: String(a.admissoes ?? 0), sub: vs('admissoes') }, { rotulo: 'Desligamentos', valor: String(a.desligamentos ?? 0), sub: vs('desligamentos') }, { rotulo: 'Tempo médio de casa', valor: t == null ? '—' : `${um(t)} ${t === 1 ? 'mês' : 'meses'}`, sub: vs('tempoMedioMeses') }],
    nota: s ? `${s === 1 ? '1 pessoa está' : `${s} pessoas estão`} sem data de entrada: o tempo de casa não conta ${s === 1 ? 'ela' : 'elas'}. Preencha em Datas de RH.` : '' }; }

// ---------- as datas de RH (gestão) ----------
export type Perfil = { pessoa_id: string; nome: string; nascimento?: string | null; entrada?: string | null; saida?: string | null };
export type FormDeDatas = { pessoa: string; dia: string; mes: string; ano: string; entrada: string; saida: string };
export const datasVazias = (): FormDeDatas => ({ pessoa: '', dia: '', mes: '', ano: '', entrada: '', saida: '' });
export const datasDe = (p: Perfil | undefined, pessoa: string): FormDeDatas => ({ pessoa, dia: p?.nascimento ? String(Number(p.nascimento.slice(8, 10))) : '', mes: p?.nascimento ? String(Number(p.nascimento.slice(5, 7))) : '', ano: p?.nascimento ? p.nascimento.slice(0, 4) : '', entrada: p?.entrada || '', saida: p?.saida || '' });
export function problemaDasDatas(f: FormDeDatas) { if (!f.pessoa) return 'Escolha a pessoa.'; const n = nascimentoDoForm(f.dia, f.mes, f.ano); return 'erro' in n ? n.erro : f.entrada && f.saida && f.saida < f.entrada ? 'A saída vem depois da entrada.' : ''; }
export const corpoDasDatas = (f: FormDeDatas) => { const n = nascimentoDoForm(f.dia, f.mes, f.ano); return { acao: 'perfil', pessoa_id: f.pessoa, nascimento: 'valor' in n ? n.valor : null, entrada: f.entrada || null, saida: f.saida || null }; };
// RR-10: a tela diz que a saída precisa ser lançada antes de desativar a pessoa.
export const NOTA_DAS_DATAS = 'Só quem está ativo aparece na lista. Para o desligamento entrar na visão geral, lance a saída aqui antes de desativar a pessoa em Conta e equipe.';

// ---------- a folha (donos) ----------
export type Funcionario = { nome?: string; cargo?: string; combinado?: number | null; bonus?: number | null; dia_pagamento?: number | null; vigente_desde?: string | null; total?: number; variacao?: number | null; variacao_percentual?: number | null; vale?: number | null; pessoa_id?: string | null };
export type Folha = { conectado?: boolean; motivo?: string; passos?: string[]; folha?: { mes?: string; total?: number; total_anterior?: number; variacao?: number | null; variacao_percentual?: number | null; quantidade?: number; funcionarios?: Funcionario[] } };
const varia = (v?: number | null, p?: number | null) => (v == null ? '' : v === 0 ? 'igual ao mês anterior' : `${v > 0 ? '▲' : '▼'} ${p == null ? '' : `${um(Math.abs(p))}% `}(${reais(Math.abs(v))}) vs mês anterior`);
export function folha(r: Folha, mes: string) { const f = r.folha || {}, nome = MESES[Number(mes.slice(5, 7)) - 1].toLowerCase();
  if (r.conectado === false) return { conectado: false as const, motivo: r.motivo || 'O extrato do banco ainda não foi importado.', texto: 'Com o extrato importado, aparece aqui o que saiu como salário e pró-labore no mês, por pessoa, com o dia e a variação.', passos: r.passos || [] };
  return { conectado: true as const, numeros: [{ rotulo: `Total de ${nome}`, valor: reais(f.total || 0), sub: varia(f.variacao, f.variacao_percentual) }, { rotulo: 'Pessoas pagas', valor: String(f.quantidade ?? (f.funcionarios || []).length), sub: '' }, { rotulo: 'Mês anterior', valor: reais(f.total_anterior || 0), sub: '' }],
    linhas: (f.funcionarios || []).map((x, i) => ({ chave: `${x.nome}:${i}`, nome: x.nome || 'Sem nome', sub: [x.cargo, x.combinado != null ? `combinado ${reais(x.combinado)}` : '', x.bonus ? `bônus ${reais(x.bonus)}` : '', x.dia_pagamento ? `saiu dia ${x.dia_pagamento}` : '', x.vigente_desde ? `valor desde ${x.vigente_desde.slice(5, 7)}/${x.vigente_desde.slice(0, 4)}` : ''].filter(Boolean).join(' · '), total: reais(x.total || 0), variacao: varia(x.variacao, x.variacao_percentual), vale: x.vale ? `vale ${reais(x.vale)}` : 'sem vale' })),
    vazio: 'Nenhum salário no extrato do mês. Classifique no Extrato as saídas de salário e pró-labore, com quem recebeu.' }; }
export const NOTA_DA_FOLHA = 'O que saiu no extrato como salário e pró-labore no mês (pelo dia em que saiu), por quem recebeu. Variação contra o mês anterior. Para corrigir, reclassifique no Extrato.';
