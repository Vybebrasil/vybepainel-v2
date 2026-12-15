// RECURSOS HUMANOS › RECRUTAMENTO (rota `recrutamento`; inventário v3/inventario/rh-recrutamento-documentos.md, parte
// A): as vagas, os candidatos de cada uma andando pelas etapas do funil e o tempo até contratar. Só donos e quem
// administra. O tempo médio e a data de contratação são do servidor; aqui fica o que a tela mostra. Acidentes
// corrigidos (RC-n) no ponto.
import { pl } from './clientes.ts';
import { MESES } from './sazonal.ts';

export type Vaga = { id: string; titulo: string; cargo?: string; descricao?: string; status: 'aberta' | 'pausada' | 'fechada'; aberta_em?: string; fechada_em?: string | null };
export type Candidato = { id: string; vaga_id: string; nome: string; contato?: string; etapa: string; observacao?: string; criado_em?: string; contratado_em?: string | null };
type Tempo = { dias: number | null; contratacoes: number };
export type Resposta = { hoje?: string; provisionado?: boolean; etapas?: string[]; vagas?: Vaga[]; candidatos?: Candidato[]; periodo?: { tipo: 'mensal' | 'anual' }; indicadores?: { abertas?: number; candidatos?: number; tempoMedio?: Tempo; tempoMedioAntes?: Tempo; vs?: { delta: number | null } } };

const dias = (de?: string, ate?: string) => (de && ate ? Math.max(0, Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86400_000)) : 0), semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// RC-20: a data leva o ano quando não é o ano corrente.
export const data = (iso: string | null | undefined, hoje: string) => (!iso ? '' : `${iso.slice(8, 10)}/${iso.slice(5, 7)}${iso.slice(0, 4) !== hoje.slice(0, 4) ? `/${iso.slice(0, 4)}` : ''}`);
export const DIAS_PARADO = 5;
export const AJUDA = ['Cada vaga tem os candidatos dela, e cada candidato anda pelas etapas do funil, que são configuráveis. Só os donos e quem administra veem as vagas e os candidatos.',
  'Quando o candidato chega à etapa de contratação (a primeira que começa com "Aprovado" ou "Contratado"; sem nenhuma com esse nome, a penúltima), a data fica guardada e ele entra no tempo até contratar. Se ele sair dessa etapa, a data é apagada.',
  `"Há mais de ${DIAS_PARADO} dias no funil" conta desde o dia em que o candidato entrou, não desde a última mudança de etapa. Não dá para apagar vaga nem candidato: os dados ficam guardados.`];
const tomDaEtapa = (e: string) => (/^reprovad/i.test(e) ? 'perigo' : /^(aprovad|contratad)/i.test(e) ? 'pronto' : '');
export const etapaDeContratar = (etapas: string[]) => etapas.find((e) => /^(aprovad|contratad)/i.test(e)) || etapas[etapas.length - 2] || '';
const final = (etapas: string[], e: string) => /^(aprovad|contratad|reprovad)/i.test(e) || (etapas.length > 1 && e === etapas[etapas.length - 1]);
const porId = <T extends { id: string }>(l: T[] | undefined) => new Map((l || []).map((x) => [x.id, x]));

// ---------- quem está parado e quem ficou fora das etapas ----------
// RC-3: a idade é do funil (o servidor não manda a data da última mudança), e os textos dizem isso.
export function parados(d: Resposta) { const v = porId(d.vagas), et = d.etapas || [], hoje = d.hoje || '';
  return (d.candidatos || []).filter((c) => v.get(c.vaga_id)?.status === 'aberta' && !final(et, c.etapa) && dias(c.criado_em, hoje) > DIAS_PARADO).map((c) => ({ id: c.id, nome: c.nome, vaga: v.get(c.vaga_id)!.titulo, dias: dias(c.criado_em, hoje) })).sort((a, b) => b.dias - a.dias); }
// RC-4: candidato numa etapa que saiu da lista continua na tela, num grupo próprio.
export const orfaos = (d: Resposta) => (d.candidatos || []).filter((c) => !(d.etapas || []).includes(c.etapa));
export const subtitulo = (d: Resposta) => { const a = (d.vagas || []).filter((v) => v.status === 'aberta').length, p = parados(d).length; return `Recursos Humanos · só os donos e quem administra · ${a ? pl(a, 'vaga aberta', 'vagas abertas') : 'nenhuma vaga aberta'}${p ? ` · ${p} há mais de ${DIAS_PARADO} dias no funil` : ''}`; };

// ---------- os três números ----------
// RC-5: a variação só aparece quando o período anterior teve contratação. RC-15: "Candidatos" diz que são todos.
export function numeros(d: Resposta, ref: string) { const i = d.indicadores || {}, anual = d.periodo?.tipo === 'anual', hoje = d.hoje || '', abertas = (d.vagas || []).filter((v) => v.status === 'aberta'), antiga = abertas.map((v) => v.aberta_em || '').filter(Boolean).sort()[0], fora = (d.vagas || []).length - abertas.length;
  const novos = (d.candidatos || []).filter((c) => (c.criado_em || '').startsWith(anual ? ref.slice(0, 4) : ref)).length, t = i.tempoMedio, delta = t?.dias != null && i.tempoMedioAntes?.dias != null ? t.dias - i.tempoMedioAntes.dias : null;
  return [{ rotulo: 'Vagas abertas', valor: String(i.abertas ?? abertas.length), sub: antiga ? `a mais antiga foi criada há ${pl(dias(antiga, hoje), 'dia', 'dias')}` : fora ? `${fora} ${fora === 1 ? 'pausada ou fechada' : 'pausadas ou fechadas'}` : 'nenhuma', tom: '' },
    { rotulo: 'Candidatos', valor: String(i.candidatos ?? (d.candidatos || []).length), sub: `de todas as vagas · ${novos ? `+${novos}` : 'nenhum'} ${anual ? 'no ano' : 'no mês'}`, tom: '' },
    { rotulo: 'Tempo até contratar', valor: t?.dias == null ? 'sem dado' : pl(t.dias, 'dia', 'dias'), sub: t?.dias == null ? 'sem contratação no período' : `${pl(t.contratacoes, 'contratação', 'contratações')}${delta == null ? ' · sem período anterior para comparar' : delta === 0 ? ' · igual ao anterior' : ` · ${delta > 0 ? '▲' : '▼'} ${pl(Math.abs(delta), 'dia', 'dias')}`}`, tom: t?.dias == null ? 'apagado' : '' }]; }
// RC-7: no anual o navegador anda de ano em ano.
export const rotuloDoPeriodo = (tipo: string, ref: string) => (tipo === 'anual' ? ref.slice(0, 4) : `${MESES[Number(ref.slice(5, 7)) - 1].toLowerCase()} de ${ref.slice(0, 4)}`);
export const outroPeriodo = (tipo: string, ref: string, passo: number) => new Date(Date.UTC(Number(ref.slice(0, 4)) + (tipo === 'anual' ? passo : 0), Number(ref.slice(5, 7)) - 1 + (tipo === 'anual' ? 0 : passo), 1)).toISOString().slice(0, 7);
export const podeAvancar = (tipo: string, ref: string, hoje: string) => (tipo === 'anual' ? Number(ref.slice(0, 4)) < Number(hoje.slice(0, 4)) : ref < hoje.slice(0, 7));

// ---------- o funil e a lista de vagas ----------
// RC-8: pausada não é fechada; o terceiro filtro chama "Pausadas e fechadas".
export const FILTROS = [['abertas', 'Abertas'], ['parados', `Há mais de ${DIAS_PARADO} dias`], ['fora', 'Pausadas e fechadas']] as const;
export const contagens = (d: Resposta) => { const a = (d.vagas || []).filter((v) => v.status === 'aberta').length; return { abertas: a, parados: parados(d).length, fora: (d.vagas || []).length - a }; };
const FORA = 'Fora das etapas';
// RC-13: a faixa segue a vaga escolhida. RC-4: quem está fora das etapas ganha uma coluna própria.
export function funil(d: Resposta, vagaEscolhida: string) { const v = porId(d.vagas), base = (d.candidatos || []).filter((c) => (vagaEscolhida ? c.vaga_id === vagaEscolhida : v.get(c.vaga_id)?.status === 'aberta')), et = d.etapas || [], fora = base.filter((c) => !et.includes(c.etapa)).length;
  const col = [...et.map((e) => ({ etapa: e, n: base.filter((c) => c.etapa === e).length, tom: tomDaEtapa(e) })), ...(fora ? [{ etapa: FORA, n: fora, tom: 'alerta' }] : [])], maior = Math.max(1, ...col.map((c) => c.n));
  return base.length ? col.map((c) => ({ ...c, pct: Math.round((c.n / maior) * 100) })) : []; }
export function vagas(d: Resposta, filtro: string, busca: string, vagaEscolhida: string) { const hoje = d.hoje || '', et = d.etapas || [], b = semAcento(busca.trim()), P = new Set(parados(d).map((p) => p.id)), dela = (id: string) => (d.candidatos || []).filter((c) => c.vaga_id === id);
  return (d.vagas || []).filter((v) => (filtro === 'fora' ? v.status !== 'aberta' : v.status === 'aberta') && (filtro !== 'parados' || dela(v.id).some((c) => P.has(c.id))) && (!vagaEscolhida || v.id === vagaEscolhida) && (!b || semAcento(`${v.titulo} ${v.cargo || ''} ${dela(v.id).map((c) => c.nome).join(' ')}`).includes(b)))
    .map((v) => { const cs = dela(v.id), grupo = (etapa: string, l: Candidato[], tom: string) => ({ etapa, tom, parado: l.some((c) => P.has(c.id)), candidatos: l.map((c) => ({ id: c.id, nome: c.nome, etapa: c.etapa, parado: P.has(c.id) })) }), fora = cs.filter((c) => !et.includes(c.etapa));
      const grupos = [...et.map((e) => grupo(e, cs.filter((c) => c.etapa === e), tomDaEtapa(e))), ...(fora.length ? [grupo(FORA, fora, 'alerta')] : [])].filter((g) => g.candidatos.length);
      // RC-9: o texto diz "criada há" (a data não muda ao pausar e reabrir).
      return { id: v.id, titulo: v.titulo, n: cs.length, status: v.status, sub: [v.status === 'aberta' ? `criada há ${pl(dias(v.aberta_em, hoje), 'dia', 'dias')}` : v.status === 'pausada' ? 'pausada' : v.fechada_em ? `fechada em ${data(v.fechada_em, hoje)}` : 'fechada', v.cargo].filter(Boolean).join(' · '), selos: grupos.map((g) => ({ texto: `${g.etapa} ${g.candidatos.length}`, tom: g.tom })), grupos, descricao: v.descricao || '' }; }); }
// RC-10: cada vazio diz o que de fato aconteceu.
export function vazioDaLista(d: Resposta, filtro: string, busca: string, vagaEscolhida: string) { const C = contagens(d);
  return busca.trim() ? 'Nenhuma vaga com essa busca. Confira o que foi digitado.' : vagaEscolhida ? 'A vaga escolhida em "Por vaga" não está neste filtro.' : filtro === 'fora' ? 'Nenhuma vaga pausada ou fechada. Elas ficam guardadas aqui.' : filtro === 'parados' ? `Ninguém há mais de ${DIAS_PARADO} dias no funil.` : C.fora ? `Nenhuma vaga aberta agora. ${C.fora === 1 ? 'Há 1 pausada ou fechada' : `Há ${C.fora} pausadas ou fechadas`}.` : 'Nenhuma vaga aberta.'; }
export const VAZIO = { titulo: 'Nenhuma vaga cadastrada', texto: 'Abra a primeira para começar a receber candidatos no funil.', passos: [['A vaga', 'Cargo, descrição e o que se espera.'], ['As etapas', 'São configuráveis; cada candidato anda por elas.'], ['Aprovado ou contratado', 'Conta no tempo médio de contratação.']] };
// RC-16: sem as tabelas do setor, a tela diz que ainda não está ligada (antes convidava a criar a primeira vaga).
export const NAO_LIGADO = 'O recrutamento ainda está sendo ligado neste ambiente: dá para ver a tela, mas salvar ainda não funciona.';

// ---------- a lateral ----------
export const esperando = (d: Resposta) => { const p = parados(d); return { linhas: p.slice(0, 5).map((x) => ({ id: x.id, texto: `${x.nome} · ${x.vaga}`, sub: `${x.dias} dias no funil` })), mais: Math.max(0, p.length - 5) }; };
// RC-8: a vaga pausada também pode ser escolhida.
export const porVaga = (d: Resposta, escolhida: string) => ((d.vagas || []).length > 1 ? [{ id: '', nome: 'Todas as vagas', sub: pl((d.candidatos || []).length, 'candidato', 'candidatos') }, ...(d.vagas || []).filter((v) => v.status !== 'fechada' || v.id === escolhida).map((v) => ({ id: v.id, nome: v.titulo, sub: `${pl((d.candidatos || []).filter((c) => c.vaga_id === v.id).length, 'candidato', 'candidatos')}${v.status === 'aberta' ? '' : ` · ${v.status}`}` }))] : []);

// ---------- a vaga ----------
export type FormDeVaga = { id: string; titulo: string; cargo: string; status: Vaga['status']; descricao: string };
export const vagaNova = (): FormDeVaga => ({ id: '', titulo: '', cargo: '', status: 'aberta', descricao: '' });
export const vagaDe = (v: Vaga): FormDeVaga => ({ id: v.id, titulo: v.titulo, cargo: v.cargo || '', status: v.status, descricao: v.descricao || '' });
export const STATUS: [Vaga['status'], string][] = [['aberta', 'Aberta'], ['pausada', 'Pausada'], ['fechada', 'Fechada']];
export const problemaDaVaga = (f: FormDeVaga) => (f.titulo.trim() ? '' : 'Informe o título da vaga.');
export const corpoDaVaga = (f: FormDeVaga) => ({ acao: 'vaga_salvar', id: f.id || null, titulo: f.titulo.trim(), cargo: f.cargo.trim(), status: f.status, descricao: f.descricao.trim() });
// Fechar ou pausar uma vaga com gente no funil pergunta antes (a tela antiga gravava direto).
export function perguntaDeTirarDoAr(f: FormDeVaga, d: Resposta) { const antes = (d.vagas || []).find((v) => v.id === f.id), n = (d.candidatos || []).filter((c) => c.vaga_id === f.id && !final(d.etapas || [], c.etapa)).length;
  return antes?.status === 'aberta' && f.status !== 'aberta' && n ? { titulo: `${f.status === 'fechada' ? 'Fechar' : 'Pausar'} "${f.titulo.trim()}"?`, texto: `${n === 1 ? '1 candidato ainda está' : `${n} candidatos ainda estão`} no meio do funil desta vaga. ${n === 1 ? 'Ele continua guardado' : 'Eles continuam guardados'}, mas a vaga sai da lista de abertas.`, confirmar: f.status === 'fechada' ? 'Fechar a vaga' : 'Pausar a vaga' } : null; }

// ---------- o candidato ----------
export type FormDeCandidato = { id: string; nome: string; contato: string; vaga_id: string; etapa: string; observacao: string };
export const candidatoNovo = (d: Resposta, vagaId: string): FormDeCandidato => ({ id: '', nome: '', contato: '', vaga_id: vagaId || (d.vagas || [])[0]?.id || '', etapa: (d.etapas || [])[0] || '', observacao: '' });
export const candidatoDe = (c: Candidato): FormDeCandidato => ({ id: c.id, nome: c.nome, contato: c.contato || '', vaga_id: c.vaga_id, etapa: c.etapa, observacao: c.observacao || '' });
// RC-21: a lista de vagas diz qual está pausada ou fechada.
export const opcoesDeVaga = (d: Resposta) => (d.vagas || []).map((v) => ({ id: v.id, nome: `${v.titulo}${v.status === 'aberta' ? '' : ` (${v.status})`}` }));
// RC-4: a etapa que não existe mais aparece na lista, marcada, e o salvar pede uma das atuais (antes o navegador
// escolhia a primeira etapa calado).
export const opcoesDeEtapa = (d: Resposta, atual: string) => [...(atual && !(d.etapas || []).includes(atual) ? [{ id: atual, nome: `${atual} (não existe mais)` }] : []), ...(d.etapas || []).map((e) => ({ id: e, nome: e }))];
export const problemaDoCandidato = (f: FormDeCandidato, d: Resposta) => (!f.nome.trim() ? 'Informe o nome.' : !f.vaga_id ? 'Escolha a vaga.' : !(d.etapas || []).includes(f.etapa) ? `A etapa "${f.etapa}" não existe mais: escolha uma das atuais.` : '');
// RC-11: sair da etapa de contratação apaga a data, e a tela avisa antes de salvar.
export function avisoDoCandidato(f: FormDeCandidato, d: Resposta) { const antes = (d.candidatos || []).find((c) => c.id === f.id), ct = etapaDeContratar(d.etapas || []), v = (d.vagas || []).find((x) => x.id === f.vaga_id);
  return [antes?.contratado_em && f.etapa !== ct && (d.etapas || []).includes(f.etapa) ? `Sair de "${ct}" apaga a data de contratação (${data(antes.contratado_em, d.hoje || '')}) e tira esta pessoa do tempo até contratar.` : '', !antes?.contratado_em && f.etapa === ct ? `"${ct}" é a etapa de contratação: a data de hoje fica guardada.` : '', v && v.status !== 'aberta' ? `A vaga está ${v.status}: o candidato fica guardado, mas não aparece na lista de abertas.` : ''].filter(Boolean); }
export const notaDoCandidato = (c: Candidato | undefined, hoje: string) => (c ? `No funil desde ${data(c.criado_em, hoje)}${c.contratado_em ? ` · contratado em ${data(c.contratado_em, hoje)}` : ''}.` : '');
export const corpoDoCandidato = (f: FormDeCandidato) => ({ acao: 'candidato_salvar', id: f.id || null, vaga_id: f.vaga_id, nome: f.nome.trim(), contato: f.contato.trim(), etapa: f.etapa, observacao: f.observacao.trim() });
// RC-2: mover de etapa voltou a ser um gesto só, pela ação do servidor que tinha ficado sem uso.
export const corpoDeMover = (id: string, etapa: string) => ({ acao: 'candidato_mover', id, etapa });

// ---------- as etapas ----------
export const lerEtapas = (texto: string) => texto.split('\n').map((t) => t.trim()).filter(Boolean);
export function problemaDasEtapas(l: string[]) { if (l.length < 2 || l.length > 10) return 'Use de 2 a 10 etapas.'; if (l.some((e) => e.length > 40)) return 'Cada etapa precisa de um nome de até 40 caracteres.'; return new Set(l.map((e) => e.toLowerCase())).size < l.length ? 'Há etapas repetidas.' : ''; }
// RC-4 e RC-11: antes de salvar, a tela diz quantos candidatos ficam fora das etapas e qual etapa passa a contar como contratação.
export function avisoDasEtapas(l: string[], d: Resposta) { const fora = (d.candidatos || []).filter((c) => !l.includes(c.etapa)).length, ct = etapaDeContratar(l);
  return [fora ? `${fora === 1 ? '1 candidato fica' : `${fora} candidatos ficam`} numa etapa que não está nesta lista: ${fora === 1 ? 'ele aparece' : 'eles aparecem'} em "${FORA}" até alguém mover.` : '', ct ? `Conta como contratação: "${ct}"${/^(aprovad|contratad)/i.test(ct) ? '' : ' (a penúltima, porque nenhuma começa com Aprovado ou Contratado)'}.` : ''].filter(Boolean); }
export const corpoDasEtapas = (l: string[]) => ({ acao: 'etapas_recrutamento', etapas: l });
export const PERGUNTA_DE_DESCARTAR = { titulo: 'Descartar o que você escreveu?', texto: 'O que foi preenchido ainda não foi salvo.', confirmar: 'Descartar', perigo: true };
export const mexeu = (a: object, b: object) => JSON.stringify(a) !== JSON.stringify(b);
