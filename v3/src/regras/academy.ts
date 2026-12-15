// ACADEMY (rota `academy`; inventário v3/inventario/academy.md): as trilhas de treinamento. Todos veem as trilhas e
// marcam as próprias aulas; a gestão (donos e quem administra) monta as trilhas e atribui a cada pessoa, com prazo. O
// progresso é do servidor; aqui fica o que a tela mostra. Acidentes corrigidos (AC-n) no ponto.
import { pl } from './clientes.ts';

export type Aula = { id: string; titulo: string; tipo: 'video' | 'doc'; link?: string; minutos?: number };
type Progresso = { total: number; concluidas: number; pct: number };
export type Atribuida = { pessoa_id: string; nome?: string; prazo?: string | null; progresso?: Progresso };
export type Trilha = { id: string; nome: string; descricao?: string; aulas?: Aula[]; minha?: boolean; progresso?: Progresso; atribuidas?: Atribuida[]; modelo?: boolean };
export type Resposta = { hoje?: string; gestao?: boolean; provisionado?: boolean; trilhas?: Trilha[]; feitas?: string[]; modelo?: { nome: string; descricao?: string; aulas: Omit<Aula, 'id'>[] } | null; pessoas?: { id: string; nome: string }[] };

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86400_000);
export const data = (iso: string | null | undefined, hoje: string) => (!iso ? '' : `${iso.slice(8, 10)}/${iso.slice(5, 7)}${iso.slice(0, 4) !== hoje.slice(0, 4) ? `/${iso.slice(0, 4)}` : ''}`);
// AC-7: quem monta é dono ou quem administra.
export const AJUDA = ['Trilhas de treinamento para quem entra na Vybe. Cada aula é um link de vídeo ou documento; marque a aula como feita quando terminar.', 'Os donos e quem administra montam as trilhas e atribuem a cada pessoa, com prazo. Cada um vê as trilhas e marca só as próprias aulas.', 'Não dá para apagar uma trilha; tirar uma aula da trilha apaga a aula e o que foi marcado nela.'];
export const QUEM_MONTA = 'Os donos e quem administra montam as trilhas. Quem está entrando recebe a sua pelo onboarding do time.';
const progressoDe = (t: Trilha): Progresso => t.progresso || { pct: 0, concluidas: 0, total: (t.aulas || []).length };
const conta = (aulas: Aula[] | undefined) => { const docs = (aulas || []).filter((a) => a.tipo === 'doc').length; return { videos: (aulas || []).length - docs, docs }; };
export const aulasTexto = (aulas: Aula[] | undefined) => { const c = conta(aulas); return [c.videos ? pl(c.videos, 'vídeo', 'vídeos') : '', c.docs ? pl(c.docs, 'documento', 'documentos') : ''].filter(Boolean).join(' · ') || 'sem aulas ainda'; };
// As trilhas da tela: as do servidor (a minha primeiro) ou, antes da ativação, o modelo só para ver.
export function trilhas(d: Resposta): Trilha[] { const l = [...(d.trilhas || [])].sort((a, b) => Number(Boolean(b.minha)) - Number(Boolean(a.minha))); return l.length || !d.modelo ? l : [{ id: 'modelo', nome: d.modelo.nome, descricao: d.modelo.descricao, modelo: true, aulas: d.modelo.aulas.map((a, i) => ({ ...a, id: `m${i}` })) }]; }
const minhaAtual = (t: Trilha[]) => t.find((x) => x.minha && progressoDe(x).pct < 100) || t.find((x) => x.minha);
const faltamNaMinha = (t: Trilha[]) => { const m = minhaAtual(t), p = m ? progressoDe(m) : null; return p ? p.total - p.concluidas : 0; };
export function subtitulo(d: Resposta) { const t = trilhas(d), reais = t.filter((x) => !x.modelo).length, f = faltamNaMinha(t); return `trilhas de treinamento da Vybe · ${t.length ? pl(reais || t.length, 'trilha no ar', 'trilhas no ar') : 'nenhuma trilha no ar'}${f ? ` · ${f === 1 ? 'falta 1 aula' : `faltam ${f} aulas`} na sua` : ''}`; }
export function numeros(d: Resposta) { const t = trilhas(d), reais = t.filter((x) => !x.modelo), c = conta(t.flatMap((x) => x.aulas || [])), m = minhaAtual(t), pm = m ? progressoDe(m) : null, f = faltamNaMinha(t), minhas = t.filter((x) => x.minha).map(progressoDe);
  const [fe, to] = d.gestao ? [reais.reduce((s, x) => s + (x.atribuidas || []).reduce((y, a) => y + (a.progresso?.concluidas || 0), 0), 0), reais.reduce((s, x) => s + (x.atribuidas || []).reduce((y, a) => y + (a.progresso?.total || 0), 0), 0)] : [minhas.reduce((s, p) => s + p.concluidas, 0), minhas.reduce((s, p) => s + p.total, 0)];
  return [{ rotulo: 'Trilhas no ar', valor: String(t.length), sub: t.length ? `${pl(c.videos, 'vídeo', 'vídeos')} · ${pl(c.docs, 'documento', 'documentos')}` : 'nenhuma', abre: '' },
    { rotulo: 'Aulas feitas', valor: to ? `${fe} / ${to}` : 'sem dado', sub: to ? (d.gestao ? 'do time, nas trilhas atribuídas' : 'suas, nas trilhas atribuídas a você') : d.gestao ? 'ninguém atribuído' : 'sem trilha', abre: '' },
    { rotulo: 'A sua trilha', valor: pm ? `${pm.pct}%` : 'nenhuma', sub: !m ? 'nada atribuído a você' : f ? `${m.nome} · ${f === 1 ? 'falta 1 aula' : `faltam ${f} aulas`}` : `${m.nome} · concluída`, abre: m && f ? m.id : '' }]; }

// ---------- a lista ----------
export const FILTROS = [['ar', 'No ar'], ['minhas', 'Minhas']] as const;
export const contagens = (d: Resposta) => { const t = trilhas(d); return { ar: t.length, minhas: t.filter((x) => x.minha).length } as Record<string, number>; };
// AC-4: para a gestão a linha mostra o time E o progresso de quem está olhando, quando a trilha é dela também.
export function linhas(d: Resposta, filtro: string, busca: string) { const b = semAcento(busca.trim()), feitas = new Set((d.feitas || []).map(String)), hoje = d.hoje || '';
  return trilhas(d).filter((t) => (filtro !== 'minhas' || t.minha) && (!b || semAcento([t.nome, t.descricao || '', ...(t.aulas || []).map((a) => a.titulo)].join(' ')).includes(b))).map((t) => { const p = progressoDe(t), at = t.atribuidas || [], fim = at.filter((a) => (a.progresso?.pct || 0) >= 100).length, doTime = Boolean(d.gestao) && !t.modelo, meu = `${p.concluidas} de ${pl(p.total, 'aula', 'aulas')}`;
    return { id: t.id, nome: t.nome, sub: `${aulasTexto(t.aulas)}${t.minha ? ' · atribuída a você' : t.modelo ? ' · modelo' : ''}`, pct: Math.round(doTime ? (at.length ? (fim / at.length) * 100 : 0) : p.pct), texto: doTime ? `${at.length ? `${fim} de ${at.length} ${fim === 1 ? 'terminou' : 'terminaram'}` : 'ninguém atribuído'}${t.minha ? ` · você: ${meu}` : ''}` : meu, descricao: t.descricao || '', modelo: Boolean(t.modelo), podeEditar: doTime,
      // AC-9: a aula sem link diz que o link ainda não foi definido.
      aulas: (t.aulas || []).map((a, i) => ({ id: a.id, nome: `${i + 1} · ${a.titulo}`, titulo: a.titulo, feita: feitas.has(String(a.id)), link: /^https:\/\//.test(a.link || '') ? a.link! : '', sub: `${a.tipo === 'doc' ? 'documento' : 'vídeo'} · ${a.minutos ?? 10} min${a.link ? '' : ' · link a definir'}` })),
      // AC-5: o prazo leva o ano quando não é o corrente; a linha diz quando está atrasada.
      atribuidas: at.map((a) => ({ pessoa_id: a.pessoa_id, nome: a.nome || 'Pessoa', pct: `${a.progresso?.pct || 0}%`, sub: [a.prazo ? `até ${data(a.prazo, hoje)}` : 'sem prazo', a.prazo && a.prazo < hoje && (a.progresso?.pct || 0) < 100 ? `atrasada há ${pl(dias(a.prazo, hoje), 'dia', 'dias')}` : ''].filter(Boolean).join(' · '), atrasada: Boolean(a.prazo && a.prazo < hoje && (a.progresso?.pct || 0) < 100) })) }; }); }
export const vazio = (d: Resposta) => (!trilhas(d).length ? (d.gestao ? 'Nenhuma trilha ainda. Monte a primeira com os vídeos e documentos que todo mundo que chega precisa ver.' : 'Nenhuma trilha ainda. Quando uma trilha for montada, ela aparece aqui, com as aulas e o seu progresso.') : 'Nenhuma trilha neste filtro. Troque o filtro ou a busca.');
export const PASSOS = [['A trilha', 'Um assunto, com aulas em vídeo ou documento.'], ['A sua trilha', 'A que foi atribuída a você, com prazo.'], ['O progresso', 'Quantas aulas você viu e o que falta.']];
export const NAO_LIGADO = 'A Academy ainda está sendo ligada neste ambiente: a trilha abaixo é um modelo, só para ver.';
// AC-5: a lista diz quantos ficaram de fora.
export function pedeAtencao(d: Resposta) { const hoje = d.hoje || ''; if (!d.gestao) return { linhas: [], mais: 0, total: 0 };
  const l = trilhas(d).filter((t) => !t.modelo).flatMap((t) => (t.atribuidas || []).filter((a) => (a.progresso?.pct || 0) < 100).map((a) => ({ a, t, atraso: a.prazo && a.prazo < hoje ? dias(a.prazo, hoje) : 0 }))).sort((x, y) => y.atraso - x.atraso || (x.a.progresso?.pct || 0) - (y.a.progresso?.pct || 0));
  return { total: l.length, mais: Math.max(0, l.length - 4), linhas: l.slice(0, 4).map(({ a, t, atraso }) => ({ chave: `${t.id}:${a.pessoa_id}`, trilha: t.id, nome: (a.nome || 'Pessoa').split(' ')[0], sub: `${t.nome} · ${atraso ? `atrasada há ${pl(atraso, 'dia', 'dias')}` : a.progresso?.pct ? `aula ${a.progresso.concluidas} de ${a.progresso.total}` : 'não começou'}`, tom: atraso ? 'perigo' : '' })) }; }

// ---------- marcar aula, atribuir ----------
export const corpoDaAula = (id: string, feita: boolean) => ({ acao: 'aula_feita', aula_id: id, feita });
export const avisoDaAula = (feita: boolean) => (feita ? 'Aula concluída.' : 'Aula desmarcada.');
// AC-3: a lista de pessoas diz quem já tem a trilha, e o botão diz quando é só troca de prazo.
export const opcoesDePessoa = (d: Resposta, trilhaId: string) => { const at = new Map(((d.trilhas || []).find((t) => t.id === trilhaId)?.atribuidas || []).map((a) => [a.pessoa_id, a])); return (d.pessoas || []).map((p) => ({ id: p.id, nome: at.has(p.id) ? `${p.nome} (já tem)` : p.nome, jaTem: at.has(p.id) })); };
export const corpoDeAtribuir = (trilhaId: string, pessoaId: string, prazo: string) => ({ acao: 'trilha_atribuir', trilha_id: trilhaId, pessoa_id: pessoaId, prazo: prazo || null });
// AC-1: dá para tirar a trilha de uma pessoa (o servidor já aceitava; a tela não tinha o botão).
export const corpoDeTirar = (trilhaId: string, pessoaId: string) => ({ acao: 'trilha_atribuir', trilha_id: trilhaId, pessoa_id: pessoaId, remover: true });
export const perguntaDeTirar = (nome: string, trilha: string) => ({ titulo: `Tirar "${trilha}" de ${nome.split(' ')[0]}?`, texto: 'A trilha sai da lista da pessoa. As aulas que ela já marcou continuam marcadas.', confirmar: 'Tirar', perigo: true });

// ---------- o formulário da trilha ----------
export type FormDeAula = { id: string; titulo: string; tipo: 'video' | 'doc'; link: string; minutos: string };
export type Form = { id: string; nome: string; descricao: string; aulas: FormDeAula[] };
const aulaDe = (a: Partial<Aula>): FormDeAula => ({ id: a.id && !String(a.id).startsWith('m') ? String(a.id) : '', titulo: a.titulo || '', tipo: a.tipo === 'doc' ? 'doc' : 'video', link: a.link || '', minutos: String(a.minutos ?? 10) });
// A primeira trilha já nasce com o modelo do sistema (o mesmo de shared/pessoas-calculos.js, TRILHA_PADRAO), para editar.
export const TRILHA_MODELO: NonNullable<Resposta['modelo']> = { nome: 'Primeira semana na Vybe', descricao: 'O básico para começar bem: quem somos, como a produção anda e onde fica cada coisa.',
  aulas: ([['Boas-vindas: quem é a Vybe', 'video', 10], ['Como funciona o Vybe OS', 'video', 15], ['Fluxo de uma peça: do briefing à veiculação', 'doc', 15], ['Clientes ativos e as carteiras', 'doc', 10], ['Padrão visual e tom de voz', 'doc', 15], ['Combinados da equipe e o RH', 'doc', 10]] as const).map(([titulo, tipo, minutos]) => ({ titulo, tipo, minutos, link: '' })) };
export const AULA_NOVA: FormDeAula = { id: '', titulo: '', tipo: 'video', link: '', minutos: '10' };
export const formNovo = (modelo?: Resposta['modelo']): Form => ({ id: '', nome: modelo?.nome || '', descricao: modelo?.descricao || '', aulas: (modelo?.aulas || []).map(aulaDe) });
export const formDe = (t: Trilha): Form => ({ id: t.id, nome: t.nome, descricao: t.descricao || '', aulas: (t.aulas || []).map(aulaDe) });
// As recusas do servidor, ditas antes de enviar.
export function problema(f: Form): string { if (!f.nome.trim()) return 'Informe o nome da trilha.'; if (f.aulas.length > 60) return 'Até 60 aulas por trilha.';
  for (const [i, a] of f.aulas.entries()) { const n = i + 1, m = /^\d+$/.test(a.minutos.trim()) ? Number(a.minutos) : NaN, l = a.link.trim(); if (!a.titulo.trim()) return `Aula ${n}: informe o título.`; if (!(m >= 1 && m <= 600)) return `Aula ${n}: minutos de 1 a 600.`; if (l && !/^https:\/\/[^\s]+$/.test(l)) return `Aula ${n}: link: use um endereço que comece com https://`; }
  return ''; }
export const corpo = (f: Form) => ({ acao: 'trilha_salvar', id: f.id || null, nome: f.nome.trim(), descricao: f.descricao.trim(), aulas: f.aulas.map((a) => ({ id: a.id || null, titulo: a.titulo.trim(), tipo: a.tipo, link: a.link.trim(), minutos: Number(a.minutos.trim()) })) });
// AC-2: tirar da trilha uma aula que já existia apaga a aula no servidor; a tela pergunta antes de salvar.
export function perguntaDeApagarAulas(f: Form, antes: Trilha | undefined) { const ficam = new Set(f.aulas.map((a) => a.id).filter(Boolean)), saem = (antes?.aulas || []).filter((a) => !ficam.has(String(a.id)));
  return saem.length ? { titulo: saem.length === 1 ? 'Apagar 1 aula?' : `Apagar ${saem.length} aulas?`, texto: `${saem.map((a) => `"${a.titulo}"`).join(', ')} ${saem.length === 1 ? 'sai' : 'saem'} da trilha e o que foi marcado ${saem.length === 1 ? 'nela' : 'nelas'} se perde. Não dá para desfazer.`, confirmar: 'Salvar e apagar', perigo: true } : null; }
export const PERGUNTA_DE_DESCARTAR = { titulo: 'Descartar o que você montou?', texto: 'A trilha ainda não foi salva.', confirmar: 'Descartar', perigo: true };
export const mexeu = (a: Form, b: Form) => JSON.stringify(a) !== JSON.stringify(b);
