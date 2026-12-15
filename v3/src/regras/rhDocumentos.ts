// RECURSOS HUMANOS › DOCUMENTOS (rota `documentos`; inventário v3/inventario/rh-recrutamento-documentos.md, parte B):
// contratos e documentos de cada pessoa do time, com a validade. O documento guarda só um link (não há arquivo). Só
// donos e quem administra. A situação de cada documento é do servidor; aqui fica o que a tela mostra. Acidentes
// corrigidos (RD-n) no ponto.
import { pl } from './clientes.ts';

export type Situacao = 'vencido' | 'renovar' | 'em_dia' | 'sem_renovacao' | 'encerrado';
export type Documento = { id: string; pessoa_id: string; pessoa_nome?: string; tipo: string; titulo: string; inicio?: string | null; renovacao?: string | null; status: 'ativo' | 'encerrado'; link?: string; observacao?: string; situacao: Situacao };
export type Resposta = { hoje?: string; provisionado?: boolean; tipos?: Record<string, string>; avisoDias?: number; documentos?: Documento[]; pessoas?: { id: string; nome: string }[] };

const dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86400_000), semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// RD-8: contrato leva o ano na data, sempre.
export const data = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const ativos = (d: Resposta) => (d.documentos || []).filter((x) => x.situacao !== 'encerrado');
// RD-4: o "aviso" é a cor nesta tela; ninguém é avisado por fora, e os textos dizem isso.
export const ajuda = (d: Resposta) => [`Cada documento é de uma pessoa do time e guarda o tipo, as datas e um link (https) para o arquivo; o arquivo em si não fica aqui. Só os donos e quem administra veem.`,
  `Quando faltam ${d.avisoDias || 30} dias ou menos para a renovação, o documento fica âmbar; vencido, fica vermelho e sobe para o topo. Ninguém recebe aviso fora desta tela: é preciso abrir para ver.`, 'Renovar é trocar a data de renovação: a anterior não fica guardada. Não dá para apagar documento, só encerrar.'];
export const oAviso = (d: Resposta) => `${d.avisoDias || 30} dias antes de vencer, o documento fica âmbar aqui. Vencido, fica vermelho e sobe para o topo. Nenhum aviso é enviado: é preciso abrir esta tela.`;
export function subtitulo(d: Resposta) { const a = ativos(d), v = a.filter((x) => x.situacao === 'vencido').length, r = a.filter((x) => x.situacao === 'renovar').length; return `Recursos Humanos · contratos e documentos do time · ${!(d.documentos || []).length ? 'nenhum cadastrado' : v ? pl(v, 'vencido', 'vencidos') : r ? `${r} a vencer` : 'tudo em dia'}`; }
// RD-6: "em dia" não conta mais o documento sem validade, que aparece à parte.
export function numeros(d: Resposta) { const hoje = d.hoje || '', a = ativos(d), por = (s: Situacao) => a.filter((x) => x.situacao === s).sort((x, y) => String(x.renovacao).localeCompare(String(y.renovacao))), v = por('vencido'), r = por('renovar'), em = por('em_dia').length, sem = por('sem_renovacao').length, gente = new Set(a.map((x) => x.pessoa_id)).size;
  return [{ rotulo: 'Documentos do time', valor: String(a.length), sub: a.length ? `${em} em dia · ${sem} sem validade · ${pl(gente, 'pessoa', 'pessoas')}` : 'nenhuma pessoa', tom: '' }, { rotulo: `Vencem em ${d.avisoDias || 30} dias`, valor: String(r.length), sub: r.length ? (dias(hoje, r[0].renovacao!) <= 0 ? 'o primeiro vence hoje' : `o primeiro em ${pl(dias(hoje, r[0].renovacao!), 'dia', 'dias')}`) : 'nenhum', tom: r.length ? 'alerta' : '' },
    { rotulo: 'Vencidos', valor: String(v.length), sub: v.length ? `o mais antigo há ${pl(Math.max(1, dias(v[0].renovacao!, hoje)), 'dia', 'dias')}` : 'nenhum', tom: v.length ? 'perigo' : '' }]; }

// ---------- a lista por colaborador ----------
export const FILTROS: [string, string, Situacao | ''][] = [['todos', 'Todos', ''], ['renovar', 'A vencer', 'renovar'], ['vencidos', 'Vencidos', 'vencido'], ['sem', 'Sem validade', 'sem_renovacao']];
const doRecorte = (d: Resposta, tipo: string, busca: string) => { const b = semAcento(busca.trim()), nomes = d.tipos || {}; return (d.documentos || []).filter((x) => (tipo === 'encerrado' ? x.situacao === 'encerrado' : x.situacao !== 'encerrado' && (!tipo || x.tipo === tipo)) && (!b || semAcento(`${x.titulo} ${x.pessoa_nome || ''} ${nomes[x.tipo] || ''}`).includes(b))); };
// RD-7: os contadores seguem o tipo escolhido e a busca.
export const contagens = (d: Resposta, tipo: string, busca: string) => { const l = doRecorte(d, tipo, busca); return Object.fromEntries(FILTROS.map(([id, , s]) => [id, s ? l.filter((x) => x.situacao === s).length : l.length])) as Record<string, number>; };
const SELO: Record<Situacao, [string, string]> = { vencido: ['Venceu em', 'perigo'], renovar: ['Vence em', 'alerta'], em_dia: ['Em dia até', 'pronto'], sem_renovacao: ['Sem validade', ''], encerrado: ['Encerrado', ''] };
export function grupos(d: Resposta, filtro: string, tipo: string, busca: string) { const s = FILTROS.find((f) => f[0] === filtro)?.[2] || '', l = doRecorte(d, tipo, busca).filter((x) => !s || x.situacao === s), naEquipe = new Set((d.pessoas || []).map((p) => p.id)), mapa = new Map<string, Documento[]>(), hoje = d.hoje || '';
  for (const x of l) mapa.set(x.pessoa_id, [...(mapa.get(x.pessoa_id) || []), x]);
  return [...mapa.entries()].map(([id, docs]) => { const v = docs.filter((x) => x.situacao === 'vencido'), r = docs.filter((x) => x.situacao === 'renovar'), prox = [...v, ...r].map((x) => x.renovacao || '').sort()[0] || '9999', nome = docs[0].pessoa_nome || 'Pessoa sem nome';
    return { id, nome, iniciais: nome.slice(0, 2).toUpperCase(), peso: v.length ? 0 : r.length ? 1 : 2, prox, titulos: docs.map((x) => x.titulo).join(', '), saiu: !naEquipe.has(id),
      selo: v.length ? (v.length === 1 ? `1 venceu em ${data(v[0].renovacao)}` : `${v.length} vencidos`) : r.length ? (r.length === 1 ? (r[0].renovacao === hoje ? '1 vence hoje' : `1 vence em ${data(r[0].renovacao)}`) : `${r.length} a vencer`) : tipo === 'encerrado' ? 'Encerrados' : 'Em dia', tom: v.length ? 'perigo' : r.length ? 'alerta' : tipo === 'encerrado' ? '' : 'pronto',
      docs: docs.map((x) => ({ id: x.id, titulo: x.titulo, sub: [(d.tipos || {})[x.tipo] || x.tipo, x.inicio ? `desde ${data(x.inicio)}` : ''].filter(Boolean).join(' · '), selo: x.renovacao && x.situacao !== 'sem_renovacao' && x.situacao !== 'encerrado' ? `${SELO[x.situacao][0]} ${data(x.renovacao)}` : SELO[x.situacao][0], tom: SELO[x.situacao][1], link: /^https:\/\//.test(x.link || '') ? x.link! : '', observacao: x.observacao || '' })) }; })
    .sort((a, b) => a.peso - b.peso || a.prox.localeCompare(b.prox) || a.nome.localeCompare(b.nome, 'pt-BR')); }
export const vazio = (d: Resposta) => (!(d.documentos || []).length ? 'Nenhum documento cadastrado. Registre contratos e documentos da equipe para ver aqui o que está perto de vencer.' : 'Nenhum documento neste filtro. Troque o filtro, o tipo ou a busca.');
// RD-14: sem as tabelas do setor, a tela diz que ainda não está ligada.
export const NAO_LIGADO = 'Os documentos ainda estão sendo ligados neste ambiente: dá para ver a tela, mas salvar ainda não funciona.';

// ---------- a lateral ----------
// RD-11: a lista mostra 5 e diz quantos ficaram de fora.
export function paraRenovar(d: Resposta) { const a = ativos(d), ord = (s: Situacao) => a.filter((x) => x.situacao === s).sort((x, y) => String(x.renovacao).localeCompare(String(y.renovacao))), l = [...ord('vencido'), ...ord('renovar')];
  return { total: l.length, linhas: l.slice(0, 5).map((x) => ({ id: x.id, texto: `${x.titulo} · ${(x.pessoa_nome || '').split(' ')[0]}`, sub: `${x.situacao === 'vencido' ? 'venceu' : x.renovacao === d.hoje ? 'vence hoje,' : 'vence'} ${data(x.renovacao)}`, tom: x.situacao === 'vencido' ? 'perigo' : 'alerta' })), mais: Math.max(0, l.length - 5), temVencido: l.some((x) => x.situacao === 'vencido') }; }
export function tipos(d: Resposta) { const a = ativos(d), enc = (d.documentos || []).length - a.length; return [...Object.entries(d.tipos || {}).map(([id, nome]) => ({ id, nome, n: a.filter((x) => x.tipo === id).length })).filter((x) => x.n > 0), ...(enc ? [{ id: 'encerrado', nome: 'Encerrados', n: enc }] : [])]; }

// ---------- o formulário ----------
export type Form = { id: string; pessoa_id: string; tipo: string; titulo: string; status: 'ativo' | 'encerrado'; inicio: string; renovacao: string; link: string; observacao: string };
export const novo = (d: Resposta): Form => ({ id: '', pessoa_id: '', tipo: Object.keys(d.tipos || { contrato: '' })[0], titulo: '', status: 'ativo', inicio: '', renovacao: '', link: '', observacao: '' });
export const formDe = (x: Documento): Form => ({ id: x.id, pessoa_id: x.pessoa_id, tipo: x.tipo, titulo: x.titulo, status: x.status, inicio: x.inicio || '', renovacao: x.renovacao || '', link: x.link || '', observacao: x.observacao || '' });
// RD-2: a pessoa que saiu continua na lista do formulário, marcada, para o documento não abrir em "Escolha".
export const opcoesDePessoa = (d: Resposta, doc?: Documento) => { const l = (d.pessoas || []).map((p) => ({ id: p.id, nome: p.nome })); return doc && !l.some((p) => p.id === doc.pessoa_id) ? [{ id: doc.pessoa_id, nome: `${doc.pessoa_nome || 'Pessoa'} (saiu da equipe)` }, ...l] : l; };
const saiu = (f: Form, d: Resposta) => Boolean(f.pessoa_id) && !(d.pessoas || []).some((p) => p.id === f.pessoa_id);
// RD-10: as recusas do servidor (link sem https, renovação antes do início) são ditas antes de enviar.
export function problema(f: Form, d: Resposta) { if (!f.pessoa_id) return 'Escolha o colaborador.'; if (saiu(f, d)) return 'Esta pessoa saiu da equipe e o servidor não aceita alterar documento de quem saiu. Para mexer neste documento, troque o colaborador.'; if (!f.titulo.trim()) return 'Informe o título.';
  const l = f.link.trim(); return l && (!/^https:\/\//.test(l) || /\s/.test(l)) ? 'Link: use um endereço que comece com https://' : f.inicio && f.renovacao && f.renovacao < f.inicio ? 'A renovação vem depois do início.' : ''; }
// RD-3: trocar a data de renovação avisa que a anterior não fica guardada.
export function avisos(f: Form, antes: Documento | undefined, hoje: string) { return [antes?.renovacao && f.renovacao !== antes.renovacao ? `A renovação anterior (${data(antes.renovacao)}) não fica guardada: se quiser o histórico, anote na observação.` : '', f.status === 'ativo' && f.renovacao && f.renovacao < hoje ? 'A renovação está no passado: o documento entra como vencido.' : '', antes?.status === 'ativo' && f.status === 'encerrado' ? 'Encerrado, o documento sai da lista principal e fica em "Encerrados". Não dá para apagar.' : ''].filter(Boolean); }
export const corpo = (f: Form) => ({ acao: 'documento_salvar', id: f.id || null, pessoa_id: f.pessoa_id, tipo: f.tipo, titulo: f.titulo.trim(), status: f.status, inicio: f.inicio || null, renovacao: f.renovacao || null, link: f.link.trim(), observacao: f.observacao.trim() });
export const PERGUNTA_DE_DESCARTAR = { titulo: 'Descartar o que você escreveu?', texto: 'O que foi preenchido ainda não foi salvo.', confirmar: 'Descartar', perigo: true };
export const mexeu = (a: Form, b: Form) => JSON.stringify(a) !== JSON.stringify(b);
