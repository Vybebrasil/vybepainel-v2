// A VISÃO METAS DO FUNIL (inventário v3/inventario/comercial.md §3.6, §5.5 a §5.7 e §6): as metas da agência no mês ou
// no ano, a comparação com o período anterior, os últimos seis meses, a corrida por pessoa, o formulário público de
// leads e as três janelas dos donos (metas, metas por pessoa, etapas do funil). Dinheiro só quando o servidor manda.
import { pl } from './clientes.ts';
import { aberta, comValor, nomeDaEtapa, reais, type Dados, type Op } from './funil.ts';

export type Progresso = { id: string; nome: string; tipo: string; meta: number; realizado: number; percentual: number | null; barra: number; falta?: number | null; batida?: boolean };
type Kpi = { leads?: number; propostas?: number; negocios?: number; mrr?: number; avulso?: number };
type Metas4 = { mrr?: number; avulso?: number; negocios?: number; leads?: number };
export type Mes = { periodo?: { tipo?: string; mes?: string }; hoje?: string; propostas?: { oportunidade_id: string; dia: string }[]; kpis?: { atual?: Kpi; anterior?: Kpi }; progresso?: Progresso[];
  ranking?: { linhas?: { posicao: number; nome: string; quantidade: number; mrr?: number; avulso?: number; total?: number; pelo_cadastro?: number }[]; sem_atribuicao?: { quantidade?: number } };
  series?: ({ mes: string } & Kpi)[]; config_disponivel?: boolean; aviso_config?: string; formulario?: { ativo?: boolean; gerado_em?: string | null; token?: string };
  leads_formulario?: { id: string; nome: string; etapa: string; criado_em: string; contato?: { nome?: string; empresa?: string; whatsapp?: string; cidade?: string; interesse?: string; mensagem?: string } }[] | null;
  metas_por_mes?: Record<string, Metas4>; metas_pessoa?: { disponivel?: boolean; aviso?: string; linhas?: { pessoa_id: string; nome: string; realizado?: Kpi; progresso?: Progresso[] }[]; do_mes?: Record<string, Metas4>; pessoas?: { id: string; nome: string }[] } };
export type DadosM = Omit<Dados, 'mes'> & { mes?: Mes; produtos?: { campeao?: { nome: string; ganhos: number } | null; ticket_medio_mensal?: number | null; ticket_medio_avulso?: number | null } };

const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const mesPorExtenso = (m: string) => `${MES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;
export const anual = (d: DadosM) => d.mes?.periodo?.tipo === 'anual';
export const rotuloDoPeriodo = (m: string, tipo: string) => (tipo === 'anual' ? m.slice(0, 4) : mesPorExtenso(m));
// ‹ › do período: anda um mês (ou um ano) e nunca passa do mês de hoje.
export function vizinho(m: string, passo: number, tipo: string, hoje: string): string | null {
  const a = Number(m.slice(0, 4)), n = Number(m.slice(5, 7)) - 1 + (tipo === 'anual' ? passo * 12 : passo), d = new Date(Date.UTC(a, n, 1)), novo = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  if (tipo === 'anual') return Number(novo.slice(0, 4)) > Number(hoje.slice(0, 4)) ? null : novo > hoje.slice(0, 7) ? hoje.slice(0, 7) : novo;
  return novo > hoje.slice(0, 7) ? null : novo;
}
const diasQueFaltam = (m: string, hoje: string) => (m !== hoje.slice(0, 7) ? null : new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate() - Number(hoje.slice(8, 10)));
export function frase(d: DadosM, hoje: string): string {
  const m = d.mes?.periodo?.mes || hoje.slice(0, 7), f = anual(d) ? null : diasQueFaltam(m, hoje);
  return [`metas de ${anual(d) ? m.slice(0, 4) : MES[Number(m.slice(5, 7)) - 1]}`, f == null ? '' : `faltam ${pl(f, 'dia', 'dias')}`, 'a meta é da agência, a corrida é por pessoa'].filter(Boolean).join(' · ');
}

// ── as metas ──
const NOME: Record<string, string> = { mrr: 'MRR novo, o recorrente', avulso: 'Avulso', negocios: 'Negócios fechados', leads: 'Leads novos' };
const fmt = (p: { tipo: string }, v: number) => (p.tipo === 'dinheiro' ? reais(v) : String(v));
export function linhasDeMeta(d: DadosM) {
  return (d.mes?.progresso || []).filter((p) => p.tipo !== 'dinheiro' || comValor(d)).map((p) => { const tem = p.meta > 0, batida = tem && (p.batida ?? p.realizado >= p.meta);
    return { id: p.id, nome: NOME[p.id] || p.nome, valor: tem ? `${fmt(p, p.realizado)} de ${fmt(p, p.meta)}` : fmt(p, p.realizado), estado: !tem ? 'sem meta' : batida ? 'meta batida' : `faltam ${fmt(p, p.falta ?? Math.max(0, p.meta - p.realizado))}`, barra: tem ? Math.min(100, Math.max(0, p.barra)) : 0, pct: tem && p.percentual != null ? `${Math.round(p.percentual)}%` : '—', batida }; });
}
export const temMeta = (d: DadosM) => (d.mes?.progresso || []).some((p) => p.meta > 0);
export const podeMetas = (d: DadosM) => Boolean(d.pode?.editar_pacotes) && d.mes?.config_disponivel !== false;
export function vazioDasMetas(d: DadosM): string {
  if (d.mes?.config_disponivel === false) return d.mes.aviso_config || 'As metas ainda não estão disponíveis.';
  return temMeta(d) ? '' : d.pode?.editar_pacotes ? 'Nenhuma meta para este período. Em "Editar metas" você define MRR, avulso, negócios e leads.' : 'Os donos ainda não definiram as metas deste período.';
}
const sinal = (n: number, f: (v: number) => string = String) => (n === 0 ? 'igual' : `${n > 0 ? '+' : '−'}${f(Math.abs(n))}`);
export function contra(d: DadosM): { rotulo: string; itens: string[] } | null {
  const a = d.mes?.kpis?.atual, b = d.mes?.kpis?.anterior; if (!a || !b) return null;
  const m = d.mes?.periodo?.mes || '', ant = m ? new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 2, 1)).getUTCMonth() : 0;
  return { rotulo: anual(d) ? 'Contra o ano anterior' : `Contra ${MES[ant]}`, itens: [`${pl(a.leads || 0, 'lead', 'leads')}, ${sinal((a.leads || 0) - (b.leads || 0))}`, `${pl(a.propostas || 0, 'proposta', 'propostas')}, ${sinal((a.propostas || 0) - (b.propostas || 0))}`, `${pl(a.negocios || 0, 'negócio', 'negócios')}, ${sinal((a.negocios || 0) - (b.negocios || 0))}`,
    ...(comValor(d) && a.mrr != null ? [`${reais(a.mrr)} MRR, ${sinal(a.mrr - (b.mrr || 0), reais)}`] : [])] };
}
const MES3 = MES.map((m) => m.slice(0, 3));
export function seisMeses(d: DadosM) {
  const s = d.mes?.series || [], dinheiro = comValor(d) && s.some((x) => x.mrr != null), v = (x: Kpi) => (dinheiro ? x.mrr || 0 : x.negocios || 0), maior = Math.max(1, ...s.map(v));
  return { sub: dinheiro ? 'MRR novo, em mil' : 'negócios fechados', barras: s.map((x) => ({ mes: x.mes, rotulo: MES3[Number(x.mes.slice(5, 7)) - 1], numero: dinheiro ? String(Math.round(v(x) / 100) / 10).replace('.', ',') : String(v(x)), pct: Math.max(2, Math.round((v(x) / maior) * 100)), atual: x.mes === d.mes?.periodo?.mes })) };
}
export const campeao = (d: DadosM) => { const c = d.produtos?.campeao; if (!c) return ''; const t = d.produtos || {};
  return [`Produto campeão: ${c.nome} (${pl(c.ganhos, 'ganho', 'ganhos')})`, comValor(d) && t.ticket_medio_mensal ? `ticket médio ${reais(t.ticket_medio_mensal)}/mês` : '', comValor(d) && t.ticket_medio_avulso ? `${reais(t.ticket_medio_avulso)} avulso` : ''].filter(Boolean).join(' · '); };

// ── a corrida ──
export function corrida(d: DadosM) {
  const r = d.mes?.ranking?.linhas || [], mp = d.mes?.metas_pessoa, pessoas = mp?.linhas || [], v = comValor(d);
  const metaDe = (nome: string) => { const p = pessoas.find((x) => x.nome === nome)?.progresso || [], m = p.find((x) => x.id === 'negocios' && x.meta > 0) || p.find((x) => x.meta > 0 && (v || x.tipo !== 'dinheiro'));
    return m ? { barra: Math.min(100, Math.max(0, m.barra)), texto: `${fmt(m, m.realizado)} de ${fmt(m, m.meta)}${m.id === 'negocios' ? '' : ` · ${(NOME[m.id] || m.nome).toLowerCase()}`}`, batida: m.realizado >= m.meta } : null; };
  const linhas = r.map((x) => ({ posicao: x.posicao, nome: x.nome, texto: `${pl(x.quantidade, 'negócio', 'negócios')}${x.pelo_cadastro ? ` · ${x.pelo_cadastro} sem responsável (conta quem cadastrou)` : ''}`, total: v && x.total ? reais(x.total) : '', meta: metaDe(x.nome) }));
  for (const p of pessoas) if (!r.some((x) => x.nome === p.nome) && (p.progresso || []).some((m) => m.meta > 0)) linhas.push({ posicao: linhas.length + 1, nome: p.nome, texto: '0 negócios', total: '', meta: metaDe(p.nome) });
  const sem = d.mes?.ranking?.sem_atribuicao?.quantidade || 0;
  return { linhas, sub: pessoas.some((p) => (p.progresso || []).some((m) => m.meta > 0)) ? 'com a meta de cada pessoa' : 'conta quem é dono da oportunidade', aviso: mp?.disponivel === false ? mp.aviso || '' : '',
    semAtribuir: sem ? `${sem === 1 ? '1 negócio' : `${sem} negócios`} sem como atribuir (lead do formulário sem responsável): defina o responsável no CRM do 1º andar para entrar na corrida.` : '',
    podePorPessoa: Boolean(d.pode?.editar_pacotes) && mp?.disponivel !== false && Boolean(mp?.pessoas), comMeta: Object.keys(mp?.do_mes || {}).length };
}

// ── o cartão do VYBES ──
export type Laranja = { caso: 'falta' | 'batida' | 'sem'; assunto: string; numero: string; titulo: string; apoio: string; alvo?: string };
export function laranja(d: DadosM, hoje: string): Laranja {
  const m = d.mes?.periodo?.mes || hoje.slice(0, 7), v = comValor(d), prog = d.mes?.progresso || [], assunto = `meta de ${anual(d) ? m.slice(0, 4) : MES[Number(m.slice(5, 7)) - 1]}`;
  const meta = prog.find((p) => p.id === 'mrr' && p.meta > 0 && v) || prog.find((p) => p.meta > 0 && (v || p.tipo === 'numero'));
  if (!meta) return { caso: 'sem', assunto, numero: '', titulo: 'Sem meta para este período', apoio: d.pode?.editar_pacotes ? 'Defina MRR, avulso, negócios e leads: a tela mostra quanto falta.' : 'Os donos definem as metas da agência e de cada pessoa.' };
  if (meta.realizado >= meta.meta) return { caso: 'batida', assunto, numero: '', titulo: 'Meta batida', apoio: anual(d) ? 'Bom trabalho.' : 'Bom trabalho. A próxima é a do mês que vem.' };
  const prox = (d.oportunidades || []).filter((o: Op) => aberta(o) && o.proxima_acao && o.proxima_acao_data && o.proxima_acao_data >= hoje).sort((a, b) => a.proxima_acao_data!.localeCompare(b.proxima_acao_data!))[0], f = anual(d) ? null : diasQueFaltam(m, hoje);
  return { caso: 'falta', assunto, numero: fmt(meta, meta.falta ?? meta.meta - meta.realizado), titulo: meta.id === 'mrr' ? 'faltam para a meta de MRR' : `para a meta de ${(NOME[meta.id] || meta.nome).toLowerCase()}`,
    apoio: prox ? `${prox.proxima_acao} com ${prox.nome} é ${prox.proxima_acao_data === hoje ? 'hoje' : `em ${ddmm(prox.proxima_acao_data!)}`}.` : f != null ? `Faltam ${pl(f, 'dia', 'dias')} para fechar o mês.` : 'Nenhum próximo passo marcado nas abertas.', alvo: prox?.id };
}

// ── o formulário público de leads ──
export function formulario(d: DadosM, origem: string, hoje: string) {
  const f = d.mes?.formulario || {}, dono = Boolean(d.pode?.editar_pacotes), l = d.mes?.leads_formulario || [], semana = l.filter((x) => { const dia = x.criado_em.slice(0, 10); return dia <= hoje && (new Date(`${hoje}T12:00:00`).getTime() - new Date(`${dia}T12:00:00`).getTime()) / 864e5 < 7; }).length;
  const estado = d.mes?.config_disponivel === false ? 'indisponivel' as const : !dono ? 'equipe' as const : f.ativo && f.token ? 'ligado' as const : f.gerado_em ? 'desligado' as const : 'novo' as const;
  const texto = { indisponivel: 'O formulário fica disponível junto com as metas.', equipe: `Formulário ${f.ativo ? 'ligado' : 'desligado'}. Só os donos geram e trocam o link.`, ligado: 'Ponha na bio do Instagram e no site. Quem preenche entra no funil em Novo, com a etiqueta Formulário. Trocar o link invalida o antigo.',
    desligado: 'O formulário está desligado.', novo: 'Gere um link público para a bio e o site: quem preenche vira oportunidade em Novo.' }[estado];
  return { estado, texto, link: estado === 'ligado' ? `${origem}/lead/${f.token}` : '', resumo: f.ativo ? `${semana} nesta semana` : 'desligado', botaoGerar: estado === 'novo' ? 'Gerar link' : estado === 'desligado' ? 'Ligar com link novo' : estado === 'ligado' ? 'Trocar link' : '',
    ultimos: l.map((x) => { const c = x.contato || {}, w = String(c.whatsapp || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''), tel = w.length >= 10 ? `(${w.slice(0, 2)}) ${w.slice(2, w.length - 4)}-${w.slice(-4)}` : c.whatsapp || '';
      return { id: x.id, nome: c.nome || x.nome, etapa: x.etapa, linha: [c.empresa, c.cidade, c.interesse].filter(Boolean).join(' · ') || 'Sem empresa informada', contato: [tel ? `WhatsApp ${tel}` : '', `chegou em ${ddmm(x.criado_em)}/${x.criado_em.slice(0, 4)}`].filter(Boolean).join(' · '), mensagem: c.mensagem || '' }; }) };
}
export const PERGUNTA = { trocar: 'O link antigo para de funcionar na hora (troque também na bio e no site).', desligar: 'O link para de aceitar contatos até você gerar um novo.' };
export const AVISO = { link: 'Link do formulário pronto. Copie e ponha na bio e no site.', desligado: 'Formulário desligado.', copiado: 'Link copiado.', naoCopiou: 'Não deu para copiar: selecione o link e copie.', etapas: 'Etapas do funil salvas.', salvo: 'Salvo.' };

// ── as janelas dos donos ──
export type Campos = { mrr: string; avulso: string; negocios: string; leads: string };
export const CAMPOS: { id: keyof Campos; rotulo: string; curto: string; inteiro: boolean; dica?: string }[] = [{ id: 'mrr', rotulo: 'MRR novo (R$/mês)', curto: 'MRR novo (R$)', inteiro: false, dica: 'Recorrente dos negócios fechados no mês.' }, { id: 'avulso', rotulo: 'Avulso (R$)', curto: 'avulso (R$)', inteiro: false }, { id: 'negocios', rotulo: 'Negócios fechados', curto: 'negócios', inteiro: true }, { id: 'leads', rotulo: 'Leads novos', curto: 'leads', inteiro: true }];
const paraCampos = (m?: Metas4): Campos => ({ mrr: m?.mrr ? String(m.mrr) : '', avulso: m?.avulso ? String(m.avulso) : '', negocios: m?.negocios ? String(m.negocios) : '', leads: m?.leads ? String(m.leads) : '' });
export const metasIniciais = (d: DadosM, mes: string) => paraCampos(d.mes?.metas_por_mes?.[mes]);
const num = (t: string) => t.trim().replace(/\./g, '').replace(',', '.'), NOME_CURTO: Record<keyof Campos, string> = { mrr: 'MRR', avulso: 'avulso', negocios: 'negócios', leads: 'leads' };
export function recusaDasMetas(c: Campos): string {
  for (const k of CAMPOS) { const t = num(c[k.id]); if (!t) continue; const n = Number(t); if (!(n >= 0 && n <= (k.inteiro ? 100_000 : 100_000_000))) return `Meta de ${NOME_CURTO[k.id]} inválida.`; if (k.inteiro && !Number.isInteger(n)) return `Meta de ${NOME_CURTO[k.id]}: use número inteiro.`; }
  return '';
}
const paraMetas = (c: Campos) => ({ mrr: Number(num(c.mrr)) || 0, avulso: Number(num(c.avulso)) || 0, negocios: Number(num(c.negocios)) || 0, leads: Number(num(c.leads)) || 0 });
export const opcoesDeValer = (mes: string) => [{ id: 'mes', nome: `Só ${mesPorExtenso(mes)}` }, { id: 'resto_do_ano', nome: `De ${mesPorExtenso(mes)} até dezembro` }];
export const corpoDasMetas = (mes: string, aplicar: string, c: Campos) => ({ acao: 'metas_salvar', mes, aplicar, metas: paraMetas(c) });
export const pessoasIniciais = (d: DadosM) => (d.mes?.metas_pessoa?.pessoas || []).map((p) => ({ id: String(p.id), nome: p.nome, primeiro: p.nome.trim().split(/\s+/)[0], campos: paraCampos(d.mes?.metas_pessoa?.do_mes?.[String(p.id)]) }));
export const recusaDasPessoas = (l: { nome: string; campos: Campos }[]) => { if (!l.length) return 'Nenhuma pessoa da equipe para dar meta.'; for (const p of l) { const r = recusaDasMetas(p.campos); if (r) return `${p.nome}: ${r}`; } return ''; };
export const corpoDasPessoas = (mes: string, aplicar: string, l: { id: string; campos: Campos }[]) => ({ acao: 'metas_pessoa_salvar', mes, aplicar, pessoas: l.map((p) => ({ pessoa_id: p.id, metas: paraMetas(p.campos) })) });

export type Etapa = { id?: string; nome: string; extra?: boolean };
export function etapasDoMeio(d: DadosM): Etapa[] { const fixas = new Set([...((d.fases || []).find((f) => f.id === 'novo')?.etapas || []), 'ganho', 'perdido']); return ((d.etapas || []) as Etapa[]).filter((e) => !fixas.has(e.id || '')).map((e) => ({ id: e.id, nome: e.nome, extra: Boolean(e.extra) })); }
export function mexer(l: Etapa[], k: number, faz: 'subir' | 'descer' | 'tirar'): Etapa[] {
  const n = l.slice(); if (faz === 'tirar') { if (n[k]?.extra) n.splice(k, 1); return n; }
  const j = faz === 'subir' ? k - 1 : k + 1; if (j < 0 || j >= n.length) return n; [n[k], n[j]] = [n[j], n[k]]; return n;
}
export function acrescentar(l: Etapa[], nome: string): Etapa[] | { erro: string } {
  const t = nome.trim().slice(0, 60); if (!t) return l; if (l.length >= 12) return { erro: 'O meio do funil vai até 12 etapas.' };
  return l.some((e) => e.nome.toLowerCase() === t.toLowerCase()) ? { erro: 'Etapa repetida.' } : [...l, { nome: t, extra: true }];
}
export const corpoDasEtapas = (l: Etapa[]) => ({ acao: 'etapas_salvar', etapas: l.map((e) => (e.id ? { id: e.id, nome: e.nome } : { nome: e.nome })) });
export const TEXTO_ETAPAS = 'Novo (SDR e aprovação), Ganho e Perdido ficam fixos. Reordene o meio do funil e acrescente etapas. As do padrão não saem; etapa nova só sai se estiver vazia.';
export const TEXTO_METAS = 'Só os donos editam. Deixe em branco (ou 0) a meta que não quiser acompanhar. A visão anual soma os meses.';
export const TEXTO_PESSOAS = 'Só os donos editam. A meta da agência continua a mesma; esta é a de cada um na corrida. Deixe em branco a meta que não quiser acompanhar.';

// ── quem está neste número (o mini painel do sistema atual) ──
export type Espiado = { titulo: string; itens: { id: string; nome: string; sub: string; valor: string; etapa: string }[]; vazio: string };
// `filtro`: leads | formulario | fechados | propostas | corrida. `extra`: um mês AAAA-MM (os seis meses) ou a posição na corrida.
export function espiar(d: DadosM, filtro: string, extra = ''): Espiado | null {
  const m = d.mes; if (!m?.periodo?.mes) return null;
  const mesExtra = /^\d{4}-\d{2}$/.test(extra) ? extra : '', per = mesExtra || (anual(d) ? m.periodo.mes.slice(0, 4) : m.periodo.mes), quando = mesExtra ? mesPorExtenso(mesExtra) : rotuloDoPeriodo(m.periodo.mes, m.periodo.tipo || 'mensal');
  const ops = d.oportunidades || [], v = comValor(d), em = (dia?: string | null) => Boolean(dia) && dia!.startsWith(per), norm = (t?: string | null) => String(t || '').trim().toLowerCase();
  const item = (o: Op) => ({ id: o.id, nome: o.nome, sub: [nomeDaEtapa(d, o.etapa), o.responsavel_nome || 'sem responsável', o.origem === 'formulario' ? 'formulário' : ''].filter(Boolean).join(' · '), valor: v ? [o.valor_mensal ? `${reais(o.valor_mensal)}/mês` : '', o.valor_avulso ? `${reais(o.valor_avulso)} avulso` : ''].filter(Boolean).join(' + ') : '', etapa: o.etapa });
  const leads = ops.filter((o) => em(o.criado_dia)), fechados = ops.filter((o) => o.etapa === 'ganho' && em(o.ganho_dia));
  if (filtro === 'leads') return { titulo: `Leads novos · ${quando}`, itens: leads.map(item), vazio: 'Nenhum lead novo neste período.' };
  if (filtro === 'formulario') return { titulo: `Leads do formulário · ${quando}`, itens: leads.filter((o) => o.origem === 'formulario').map(item), vazio: 'Nenhum lead pelo formulário neste período.' };
  if (filtro === 'fechados') return { titulo: `Negócios fechados · ${quando}`, itens: fechados.map(item), vazio: 'Nenhum negócio fechado neste período.' };
  if (filtro === 'propostas') { const ids = new Set((m.propostas || []).filter((p) => em(p.dia)).map((p) => String(p.oportunidade_id))); return { titulo: `Propostas enviadas · ${quando}`, itens: ops.filter((o) => ids.has(String(o.id))).map(item), vazio: 'Nenhuma proposta enviada neste período.' }; }
  if (filtro === 'corrida') { const linha = (m.ranking?.linhas || []).find((x) => String(x.posicao) === String(extra)); if (!linha) return null;
    // Conta para o responsável; sem responsável, para quem cadastrou (menos no lead do formulário).
    return { titulo: `${linha.nome} · ${quando}`, itens: fechados.filter((o) => norm(o.responsavel_nome || (o.origem !== 'formulario' ? o.criado_por_nome : '')) === norm(linha.nome)).map(item), vazio: 'Nenhum negócio.' }; }
  return null;
}
// Os números do período que abrem a lista de quem está neles.
export function resumoDoPeriodo(d: DadosM): { filtro: string; texto: string }[] {
  const a = d.mes?.kpis?.atual; if (!a) return [];
  return [{ filtro: 'leads', texto: pl(a.leads || 0, 'lead novo', 'leads novos') }, { filtro: 'propostas', texto: pl(a.propostas || 0, 'proposta enviada', 'propostas enviadas') }, { filtro: 'fechados', texto: pl(a.negocios || 0, 'negócio fechado', 'negócios fechados') }];
}
