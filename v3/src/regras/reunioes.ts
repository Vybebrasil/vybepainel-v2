// REUNIÕES E ONBOARDING DE UM CLIENTE (inventário v3/inventario/clientes-ficha.md §7): a reunião em foco, as outras, o
// que o bot tirou (demandas sugeridas), o cartão do Mateus, a janela da reunião e o questionário de entrada.
import { pl, iniciais } from './clientes.ts';

export type Sugerida = { titulo: string; formato?: string; responsavel?: string; briefing?: string; prazo?: string | null; veiculacao?: string | null };
export type Reuniao = { id: string; cliente_id?: string; data: string; tipo?: string; titulo?: string; participantes?: string; pauta?: string; ata?: string; gravacao?: { id: string; bytes?: number | null } | null; transcricao?: string;
  sugestoes?: { resumo?: string; decisoes?: string[]; demandas?: Sugerida[]; cadastradas?: { titulo: string }[] } | null; estado?: string };
export type Questao = { chave: string; secao: string; rotulo: string };
export type Dados = { reunioes?: Reuniao[]; pauta?: string[]; onboarding?: { respostas?: Record<string, string>; link_ativo?: boolean } | null; pode?: boolean; em_onboarding?: boolean; tipos?: Record<string, string>; questoes?: Questao[]; acessos_pedidos?: [string, string][] };

const ddmm = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
export const ddmmaaaa = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const porExtenso = (iso: string) => (iso ? `${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]}` : '');
export const TIPOS_PADRAO: Record<string, string> = { rotina: 'Rotina com o cliente', onboarding: 'Onboarding / kickoff', alinhamento: 'Alinhamento', comercial: 'Comercial', interna: 'Interna' };
export const nomeDoTipo = (d: Dados | undefined, tipo?: string) => (d?.tipos || TIPOS_PADRAO)[tipo || 'rotina'] || 'Reunião';

// Todas por data, a mais nova primeiro. Passadas = até hoje; futuras = depois de hoje, a mais próxima primeiro.
export function ordem(reunioes: Reuniao[] | undefined, hoje: string) {
  const todas = [...(reunioes || [])].sort((a, b) => b.data.localeCompare(a.data) || Number(b.id) - Number(a.id));
  return { todas, passadas: todas.filter((r) => r.data <= hoje), futuras: todas.filter((r) => r.data > hoje).reverse() };
}
// A reunião em foco: a clicada; sem ela, a passada mais recente; sem passada, a primeira.
export const emFoco = (o: ReturnType<typeof ordem>, clicada: string) => o.todas.find((r) => r.id === clicada) || o.passadas[0] || o.todas[0] || null;
export const itensDaPauta = (texto?: string) => String(texto || '').split('\n').map((l) => l.replace(/^\s*[-•]\s*/, '').trim()).filter(Boolean);
export const quemEstava = (r: Reuniao, quantos = 4) => String(r.participantes || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, quantos).map(iniciais);
// As demandas sugeridas que ainda não viraram card (o servidor guarda o título das cadastradas).
export const pendentes = (r: Reuniao) => { const ja = new Set((r.sugestoes?.cadastradas || []).map((c) => c.titulo)); return (r.sugestoes?.demandas || []).filter((d) => !ja.has(d.titulo)); };
export const jaCadastrada = (r: Reuniao, d: Sugerida) => (r.sugestoes?.cadastradas || []).some((c) => c.titulo === d.titulo);
export function gravacao(r: Reuniao, gravandoEsta: boolean) {
  if (gravandoEsta) return 'Gravando agora · a barra de gravação fica no pé da tela';
  if (!r.gravacao) return 'Sem gravação · só a pauta e a ata escritas';
  return `Gravada · o áudio está no Drive${r.transcricao ? ', com a transcrição' : r.estado === 'transcricao_falhou' ? '; a transcrição falhou' : '; a transcrição chega quando o bot processar'}`;
}
export const linkDaGravacao = (r: Reuniao) => (r.gravacao?.id ? `https://drive.google.com/file/d/${encodeURIComponent(r.gravacao.id)}/view` : '');
export const estadoDaLinha = (r: Reuniao, hoje: string) => ({ texto: `${r.data > hoje ? 'marcada' : r.ata ? 'com ata' : 'sem ata'}${r.gravacao ? ', gravada' : ''}`, tom: r.data > hoje ? 'info' : r.ata ? 'pronto' : 'perigo' });
// A próxima reunião: a menor entre a data do cadastro e a primeira reunião futura, se ainda não passou.
export const proximaReuniao = (o: ReturnType<typeof ordem>, doCadastro: string, hoje: string) => [doCadastro, o.futuras[0]?.data || ''].filter((d) => d && d >= hoje).sort()[0] || '';

export type Laranja = { caso: 'gravando' | 'sugeridas' | 'ata' | 'nenhuma' | 'proxima' | 'calmo'; rotulo: string; numero: string; titulo: string; apoio: string; alvo?: string };
export function laranja(d: Dados, hoje: string, doCadastro: string, gravandoAqui: boolean): Laranja {
  const o = ordem(d.reunioes, hoje), comSugestao = o.todas.filter((r) => pendentes(r).length), semAta = o.passadas.filter((r) => !r.ata), temPauta = (d.pauta || []).length > 0, prox = proximaReuniao(o, doCadastro, hoje);
  if (gravandoAqui) return { caso: 'gravando', rotulo: 'gravando agora', numero: '', titulo: 'A reunião está sendo gravada', apoio: 'Quando parar, o áudio sobe para a pasta Reuniões do cliente no Drive.' };
  if (comSugestao.length) { const n = comSugestao.reduce((t, r) => t + pendentes(r).length, 0); return { caso: 'sugeridas', rotulo: 'saiu da reunião', numero: String(n), titulo: n === 1 ? 'demanda sugerida espera seu ok' : 'demandas sugeridas esperam seu ok', apoio: `O VYBES tirou da reunião de ${ddmm(comSugestao[0].data)}.`, alvo: comSugestao[0].id }; }
  if (semAta.length) { const antiga = semAta[semAta.length - 1]; return { caso: 'ata', rotulo: 'falta a ata', numero: String(semAta.length), titulo: semAta.length === 1 ? 'reunião feita sem ata' : 'reuniões feitas sem ata', apoio: `A mais antiga é de ${ddmm(antiga.data)}.`, alvo: antiga.id }; }
  if (!o.todas.length) return { caso: 'nenhuma', rotulo: 'sem reunião', numero: '', titulo: 'Nenhuma reunião registrada ainda', apoio: 'A primeira guarda a pauta, a ata e a gravação.' };
  if (!prox) return { caso: 'proxima', rotulo: 'sem a próxima', numero: '', titulo: 'A próxima reunião ainda não tem data', apoio: `${o.passadas[0] ? `A última foi em ${ddmm(o.passadas[0].data)}. ` : ''}${temPauta ? 'A pauta sugerida já está pronta.' : ''}`.trim() };
  return { caso: 'calmo', rotulo: 'reuniões', numero: '', titulo: `Próxima reunião em ${ddmm(prox)}.`, apoio: temPauta ? 'A pauta sugerida já está pronta.' : 'Todas as reuniões feitas têm ata.' };
}
export const pautaParaCopiar = (pauta: string[] | undefined) => (pauta || []).map((p) => `- ${p}`).join('\n');
export const saidas = (d: Dados) => { const todas = d.reunioes || [], n = todas.reduce((t, r) => t + pendentes(r).length, 0), g = todas.filter((r) => r.gravacao).length; return { sugeridas: n ? `${n} esperando` : 'nenhuma esperando', gravadas: g ? pl(g, 'gravada', 'gravadas') : 'nenhuma ainda' }; };

// ── a janela da reunião ──
export type Form = { id: string; tipo: string; data: string; titulo: string; participantes: string; pauta: string; ata: string };
export const formDe = (r: Reuniao | null, d: Dados | undefined, hoje: string, inicial: Partial<Form> = {}): Form => (r ? { id: r.id, tipo: r.tipo || 'rotina', data: r.data, titulo: r.titulo || '', participantes: r.participantes || '', pauta: r.pauta || '', ata: r.ata || '' }
  : { id: '', tipo: 'rotina', data: hoje, titulo: '', participantes: '', pauta: pautaParaCopiar(d?.pauta), ata: '', ...inicial });
export const corpoDaReuniao = (cliente: string, f: Form) => ({ acao: 'salvar', cliente, ...(f.id ? { id: f.id } : {}), tipo: f.tipo, data: f.data, titulo: f.titulo.trim(), participantes: f.participantes.trim(), pauta: f.pauta, ata: f.ata });
export const corpoDasDemandas = (id: string, escolhidas: Sugerida[]) => ({ acao: 'cadastrar-demandas', id, demandas: escolhidas });

// ── onboarding: o questionário de entrada ──
export const NOME_DA_PARTE: Record<string, string> = { negocio: 'Sobre o negócio', marca: 'A marca', swot: 'Análise SWOT' };
export function questionario(d: Dados | undefined) {
  const q = d?.questoes || [], resp = d?.onboarding?.respostas || {}, tem = (k: string) => Boolean(String(resp[k] || '').trim());
  const partes = [...new Set(q.map((x) => x.secao))].map((secao) => { const itens = q.filter((x) => x.secao === secao).map((x) => ({ ...x, resposta: String(resp[x.chave] || '').trim() })); return { secao, nome: NOME_DA_PARTE[secao] || secao, itens, feitas: itens.filter((i) => i.resposta).length, total: itens.length }; });
  const feitas = q.filter((x) => tem(x.chave)).length, quando = String(resp._atualizado_em || '').slice(0, 10), por = resp._por === 'link' ? 'pelo cliente' : resp._por === 'reuniao' ? 'na reunião' : '';
  return { partes, feitas, total: q.length, ultima: quando ? `${ddmm(quando)}${por ? `, ${por}` : ''}` : '' };
}
export const temOnboarding = (d: Dados | undefined) => Boolean(d?.em_onboarding) || Object.keys(d?.onboarding?.respostas || {}).some((k) => !k.startsWith('_'));
export function laranjaDoOnboarding(Q: ReturnType<typeof questionario>) {
  const faltam = Q.total - Q.feitas;
  if (Q.total && !faltam) return { completo: true, rotulo: 'questionário', numero: '', titulo: 'Questionário completo.', apoio: Q.ultima ? `Respondido pela última vez em ${Q.ultima}.` : 'Todas as perguntas têm resposta.' };
  return { completo: false, rotulo: !Q.feitas ? 'questionário em branco' : faltam > Q.feitas ? 'questionário pela metade' : 'faltam poucas', numero: `${Q.feitas} / ${Q.total}`, titulo: 'perguntas respondidas', apoio: `${Q.ultima ? `A última vez foi em ${Q.ultima}. ` : ''}${faltam === 1 ? 'Falta 1.' : `Faltam ${faltam}.`}` };
}
export const corpoDoQuestionario = (cliente: string, respostas: Record<string, string>, acessos: Record<string, string>) => ({ acao: 'onboarding-salvar', cliente, respostas, acessos: Object.fromEntries(Object.entries(acessos).filter(([, v]) => v.trim())) });
export const avisoDoQuestionario = (r: { acessos_recebidos?: number; marcados?: number; regras_novas?: number }) => ['Respostas salvas.', [r.acessos_recebidos ? `${pl(r.acessos_recebidos, 'acesso', 'acessos')} no cofre` : '', r.marcados ? `${pl(r.marcados, 'item marcado', 'itens marcados')} na esteira` : '', r.regras_novas ? `${pl(r.regras_novas, 'regra nova', 'regras novas')} do cliente` : ''].filter(Boolean).join(' · ')].filter(Boolean).join(' ');
// O nome do arquivo de áudio: o dia, o título sem os caracteres que o Drive recusa e a extensão do formato.
export const nomeDoAudio = (hoje: string, titulo: string, tipo: string) => `${hoje} ${String(titulo || 'reuniao').replace(/[\\/:*?"<>|]/g, '-').slice(0, 80)}.${/mp4/.test(tipo) ? 'm4a' : 'webm'}`;
export const relogio = (segundos: number) => `${Math.floor(segundos / 3600)}:${String(Math.floor(segundos / 60) % 60).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;
