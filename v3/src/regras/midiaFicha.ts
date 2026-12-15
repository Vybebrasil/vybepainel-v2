// MÍDIA › a ficha do cliente (inventário v3/inventario/midia.md §3.6 e §3.7): as cinco abas (Resumo, Histórico,
// Campanhas, Resumo da semana, Relatórios) e os canais do cliente (Meta, Google Ads e site). Os números vêm do
// VybeHub pelo servidor; aqui fica o que a tela mostra. Acidentes corrigidos (MI-n) no ponto.
import { pl } from './clientes.ts';
import { NOME_DO_TOM, decimal, inteiro, pct, reais, sinalDe, tipoDe, variacao, type Alerta, type Cliente, type Lido, type Meta } from './midia.ts';

export type MetaCheio = Meta & { alcance?: number | null; ctr?: number | null; cpm?: number | null; ontem?: { investido?: number; investido_anterior?: number } | null; orcamento_dia?: number | null; melhor_anuncio?: { nome?: string; campanha?: string; resultados?: number; tipo_resultado?: string | null; custo_resultado?: number | null } | null };
export type Registro = { tipo?: string; titulo?: string; resumo?: string; criado_em?: string };
export type DoHub = { estado?: string; motivo?: string };
export const ABAS = [['resumo', 'Resumo'], ['historico', 'Histórico'], ['campanhas', 'Campanhas'], ['semana', 'Resumo da semana'], ['relatorios', 'Relatórios']] as const;
export type Aba = (typeof ABAS)[number][0];
const dm = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : ''), LINKS = { hub: (u: string) => ({ nome: 'Admin do VybeHub', url: `${u}/admin` }), pagamento: { nome: 'Pagamentos no Meta', url: 'https://business.facebook.com/billing_hub/payment_settings' } };

// ---------- o que cada aba mostra quando o Hub não trouxe números ----------
export function estadoDoHub(estado: string, oQue: string, motivo: string | undefined, hubUrl: string): { titulo: string; texto: string; passos?: string[]; link?: { nome: string; url: string }; tentar?: boolean; nota?: string } {
  if (estado === 'sem_conta') return { titulo: 'Este cliente ainda não tem a conta do Meta ligada.', texto: `${oQue} chega aqui quando a conta de anúncios estiver vinculada no VybeHub. Até lá, o Ícaro não acompanha este cliente e ele aparece na rotina em "Para conectar".`, passos: ['No admin do VybeHub, abra este cliente.', 'Vincule a conta de anúncios do Meta (o Business da Vybe precisa ter acesso a ela).', 'Volte aqui: os números, as campanhas e os alertas aparecem sozinhos.'], link: LINKS.hub(hubUrl), nota: 'O site e o ID do Google Ads se cadastram ao lado.' };
  if (estado === 'pagamento') return { titulo: 'A conta de anúncios está com pagamento pendente no Meta.', texto: `Enquanto o pagamento não for acertado, nada entrega. ${oQue} volta a chegar quando a conta for regularizada.`, link: LINKS.pagamento };
  if (estado === 'desligado') return { titulo: 'A ponte com o VybeHub está desligada neste ambiente.', texto: `${oQue} vem do VybeHub.` };
  if (estado === 'sem_dados') return { titulo: 'Sem dados no período.', texto: motivo || 'O Hub respondeu sem números para este cliente.' };
  return { titulo: 'O VybeHub não respondeu.', texto: motivo || 'Tente de novo em instantes.', tentar: true }; }

// ---------- aba Resumo ----------
const sobre = (v: number | null, bom: 'sobe' | 'desce', sem: string) => (v == null ? sem : `${pct(v)} sobre o anterior · ${v === 0 ? 'igual' : (v > 0) === (bom === 'sobe') ? 'melhor' : 'pior'}`);
export function cartoes(m: MetaCheio, dias: number) { const vi = variacao(m.investido, m.investido_anterior), vr = variacao(m.resultados, m.resultados_anterior), vc = variacao(m.custo_resultado, m.custo_anterior), f = m.frequencia;
  return [{ rotulo: `Investido · ${dias} dias`, valor: reais(m.investido || 0), sub: vi == null ? 'sem anterior' : `${pct(vi)} sobre o anterior`, tom: '' }, { rotulo: `Resultado · ${tipoDe(m.tipo_resultado, 2)}`, valor: inteiro(m.resultados || 0), sub: sobre(vr, 'sobe', 'sem anterior comparável'), tom: '' },
    { rotulo: 'Custo por resultado', valor: m.custo_resultado == null ? '—' : reais(m.custo_resultado), sub: m.custo_resultado == null ? 'sem resultado no período' : sobre(vc, 'desce', 'sem anterior comparável'), tom: vc != null && vc >= 20 ? 'perigo' : vc != null && vc <= -10 ? 'pronto' : '' },
    { rotulo: 'Alcance', valor: m.alcance == null ? '—' : inteiro(m.alcance), sub: f == null ? '' : `frequência ${decimal(f)}${f > 3 ? ' · alta' : ''}`, tom: f != null && f > 3 ? 'alerta' : '' }]; }
// O orçamento por dia e o gasto de ontem vêm sempre dos 7 dias, e a tela diz isso.
export function indicadores(m: MetaCheio, m7: MetaCheio | undefined) { const f = m.frequencia, o = m7?.ontem, od = m7?.orcamento_dia;
  return [{ rotulo: 'CTR', valor: m.ctr == null ? '—' : `${m.ctr.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`, sub: '' }, { rotulo: 'CPM', valor: m.cpm == null ? '—' : reais(m.cpm), sub: '' }, { rotulo: 'Frequência', valor: f == null ? '—' : decimal(f), sub: f != null && f > 3 ? 'acima de 3' : '' },
    { rotulo: 'Orçamento por dia', valor: od == null ? '—' : reais(od), sub: od == null ? 'no conjunto ou sem dado' : 'campanhas ativas hoje' }, { rotulo: 'Ontem', valor: o?.investido == null ? '—' : reais(o.investido), sub: o?.investido_anterior == null ? '' : `anteontem ${reais(o.investido_anterior)}` }]; }
// MI-3: o bloco dos 7 dias usa o tom e o motivo dos 7 dias (antes mostrava os do período escolhido com o título "7 dias").
export function vistoPeloIcaro(l7: Lido | undefined) { const pronto = l7?.estado === 'pronto', S = sinalDe(l7, l7), alertas: Alerta[] = pronto ? l7!.dados?.alertas || [] : [];
  return { titulo: `O que o Ícaro viu · 7 dias até ontem${pronto ? ` · ${NOME_DO_TOM[S.tom].toLowerCase()}` : ''}`, alertas, vazio: !pronto ? 'Lendo os 7 dias…' : alertas.length ? '' : `Nada pedindo ação nem olho. ${l7!.dados?.sinal?.motivo || ''}`.trim() }; }
export type Anuncio = { nome?: string; campanha?: string; imagem?: string | null; texto?: string; investido?: number; resultados?: number; tipo_resultado?: string | null };
const cada = (a: Anuncio) => ((a.resultados || 0) > 0 ? `${inteiro(a.resultados!)} ${tipoDe(a.tipo_resultado, a.resultados!)} a ${reais((a.investido || 0) / a.resultados!)} cada` : 'sem resultado no período');
// MI-16: quando a lista de anúncios não vem, a tela diz e deixa tentar de novo (antes caía calada no "Melhor anúncio").
export function anuncios(r: (DoHub & { anuncios?: Anuncio[] }) | undefined, falhou: boolean, m: MetaCheio) { const l = r?.estado === 'ok' ? r.anuncios || [] : [], cartao = (a: Anuncio) => ({ nome: a.nome || 'Anúncio sem nome', linha: cada(a), texto: a.texto || '', campanha: a.campanha ? `Campanha ${a.campanha}` : '', imagem: a.imagem || '' });
  if (l.length) return { titulo: 'Anúncios que mais trouxeram resultado', grande: cartao(l[0]), pequenos: l.slice(1, 4).map(cartao), aviso: '', tentar: false };
  const b = m.melhor_anuncio, problema = falhou || (r && r.estado !== 'ok');
  return { titulo: 'Melhor anúncio', grande: b ? cartao({ nome: b.nome, campanha: b.campanha, resultados: b.resultados, tipo_resultado: b.tipo_resultado, investido: (b.custo_resultado || 0) * (b.resultados || 0) }) : null, pequenos: [], aviso: !r && !falhou ? 'Buscando as miniaturas…' : problema ? `As miniaturas dos anúncios não vieram${r?.motivo ? `: ${r.motivo}` : '.'}` : b ? '' : 'Nenhum anúncio com resultado no período.', tentar: Boolean(problema) }; }
// MI-14: são as decisões e os aprendizados mais novos do cliente, de qualquer assunto (o servidor não filtra por mídia).
export const cerebro = (l: Registro[] | undefined) => ({ titulo: 'No cérebro do cliente', sub: 'as 5 decisões e aprendizados mais novos, de qualquer assunto', linhas: (l || []).map((r, i) => ({ chave: `${r.criado_em}:${i}`, titulo: r.titulo || '(sem título)', data: r.criado_em ? `${dm(r.criado_em)}/${r.criado_em.slice(0, 4)}` : '', resumo: r.resumo || '' })), vazio: 'Nenhuma decisão ou aprendizado registrado ainda.' });

// ---------- aba Histórico ----------
export type Semana = { de: string; ate: string; investido?: number | null; resultados?: number | null; tipo_resultado?: string | null; custo_resultado?: number | null };
// MI-15: a variação do resultado e do custo só sai quando as duas últimas semanas têm o mesmo tipo de resultado, e os
// gráficos avisam quando o tipo mudou no meio das 8 semanas. MI-1: sem base, o texto é "sem semana anterior para comparar".
export function historico(s: Semana[]) { if (!s.some((x) => (x.investido || 0) > 0)) return null; const u = s[s.length - 1], p = s[s.length - 2], tipo = [...s].reverse().find((x) => x.tipo_resultado)?.tipo_resultado || null, tipos = new Set(s.map((x) => x.tipo_resultado).filter(Boolean)), mesmo = Boolean(u && p && u.tipo_resultado && u.tipo_resultado === p.tipo_resultado);
  const mini = (titulo: string, de: (x: Semana) => number | null | undefined, fmt: (v: number) => string, compara: boolean) => { const vs = s.map((x) => de(x) ?? null), maior = Math.max(0, ...vs.map((v) => v || 0)), v = compara ? variacao(de(u), de(p)) : null;
    return { titulo, valor: de(u) == null ? '—' : fmt(de(u)!), apoio: v != null ? `${pct(v)} sobre a semana anterior` : !compara ? 'o tipo de resultado mudou: sem comparação' : 'sem semana anterior para comparar', barras: s.map((x, i) => ({ chave: x.de, pct: vs[i] && maior ? Math.max(4, Math.round((vs[i]! / maior) * 100)) : 0, dica: `${dm(x.de)} a ${dm(x.ate)}: ${vs[i] == null ? 'sem dado' : fmt(vs[i]!)}` })), eixo: [dm(s[0].de), dm(u.ate)] }; };
  return { minis: [mini('Investido por semana', (x) => x.investido, reais, true), mini(`Resultado · ${tipoDe(tipo, 2)}`, (x) => x.resultados, inteiro, mesmo), mini('Custo por resultado', (x) => x.custo_resultado, reais, mesmo)], aviso: tipos.size > 1 ? 'O tipo de resultado mudou nestas 8 semanas: as barras de resultado e de custo somam coisas diferentes.' : '',
    linhas: [...s].reverse().map((x) => ({ chave: x.de, semana: `${dm(x.de)} a ${dm(x.ate)}`, investido: x.investido == null ? '—' : reais(x.investido), resultado: x.resultados == null ? '—' : `${inteiro(x.resultados)} ${tipoDe(x.tipo_resultado, x.resultados)}`, custo: x.custo_resultado == null ? '—' : reais(x.custo_resultado) })) }; }

// ---------- aba Campanhas ----------
export type Campanha = { nome?: string; status?: string; investido?: number; resultados?: number; tipo_resultado?: string | null; frequencia?: number | null; orcamento_dia?: number | null; orcamento_total?: number | null; inicio?: string | null };
const STATUS: Record<string, [string, string]> = { ACTIVE: ['Ativa', 'pronto'], PAUSED: ['Pausada', ''], CAMPAIGN_PAUSED: ['Pausada', ''], ADSET_PAUSED: ['Conjunto pausado', ''], ARCHIVED: ['Arquivada', ''], DELETED: ['Apagada', ''], IN_PROCESS: ['Em revisão', 'alerta'], WITH_ISSUES: ['Com problema', 'perigo'], DISAPPROVED: ['Reprovada', 'perigo'] };
export function campanhas(l: Campanha[], dias: number, limitado: boolean) { const ativas = l.filter((c) => c.status === 'ACTIVE'), porDia = ativas.reduce((t, c) => t + (c.orcamento_dia || 0), 0);
  return { apoio: `${pl(l.length, 'campanha', 'campanhas')} com gasto em ${dias} dias · ${pl(ativas.length, 'ativa', 'ativas')}${porDia > 0 ? ` · ${reais(porDia)} por dia nas ativas` : ''}${limitado ? ' · mostrando as 25 primeiras' : ''}. Mexer em campanha continua no Gerenciador, com o SIM de um dono.`,
    linhas: l.map((c, i) => { const st = STATUS[c.status || ''] || [c.status ? c.status.toLowerCase() : '—', ''], r = c.resultados || 0; return { chave: `${c.nome}:${i}`, status: st[0], tom: st[1], nome: c.nome || '(sem nome)', desde: c.inicio ? `desde ${dm(c.inicio)}` : '', orcamento: c.orcamento_dia ? `${reais(c.orcamento_dia)} por dia` : c.orcamento_total ? `${reais(c.orcamento_total)} total` : 'no conjunto', investido: reais(c.investido || 0), resultado: r > 0 ? `${inteiro(r)} ${tipoDe(c.tipo_resultado, r)}` : '—', custo: r > 0 ? reais((c.investido || 0) / r) : '—', frequencia: c.frequencia == null ? '—' : decimal(c.frequencia), alta: (c.frequencia || 0) > 3 }; }) }; }
export const COLUNAS_DE_CAMPANHA = ['Status', 'Campanha', 'Orçamento', 'Investido', 'Resultado', 'Custo', 'Frequência'];

// ---------- aba Resumo da semana ----------
export const NOTA_DA_SEMANA = 'O mesmo texto do botão "Resumo da semana" do VybeHub, que o Ícaro manda ao Ewerton na segunda às 7h para revisar e encaminhar no grupo do cliente.';
// O texto vem no formato do WhatsApp: *negrito* e _itálico_ viram pedaços marcados, linha a linha.
export const zap = (texto: string) => texto.split('\n').map((linha) => linha.split(/(\*[^*\n]+\*|_[^_\n]+_)/).filter(Boolean).map((p) => (/^\*[^*]+\*$/.test(p) ? { t: p.slice(1, -1), n: true } : /^_[^_]+_$/.test(p) ? { t: p.slice(1, -1), i: true } : { t: p })));

// ---------- aba Relatórios ----------
const MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
// Os meses saem do dia da Bahia que a tela já usa (antes, do relógio do navegador).
export const meses = (hoje: string, n: number) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)) - 1 - i, 1)), mes = d.toISOString().slice(0, 7); return { mes, nome: `${MES[d.getUTCMonth()]} de ${d.getUTCFullYear()}` }; });
export const textoDoRelatorio = (semConta: boolean) => `O BI do cliente (Meta e planilha) no mesmo relatório que o cliente vê. O link vale 10 minutos.${semConta ? ' Sem conta do Meta nem planilha de BI, o Hub não monta.' : ''}`;
export const erroDoRelatorio = (r: DoHub | null, msg = '') => (r?.estado === 'desligado' ? 'Ponte desligada.' : r?.motivo || msg || 'O Hub não abriu o relatório.');

// ---------- os canais do cliente ----------
export type Canal = 'site' | 'google_ads';
export function canalMeta(l: Lido | undefined, hubUrl: string): { tom: string; texto: string; link?: { nome: string; url: string } } { const e = !l || l.estado === 'buscando' ? 'buscando' : l.estado === 'falhou' ? 'falhou' : l.dados?.estado;
  return e === 'buscando' ? { tom: '', texto: 'Lendo do VybeHub.' } : e === 'ok' ? { tom: 'g', texto: 'Lendo do VybeHub, pela mesma ponte do bot.' } : e === 'sem_conta' ? { tom: '', texto: 'Sem conta de anúncios vinculada. A conta do Meta do cliente mora no VybeHub: vincule lá e os números aparecem aqui.', link: LINKS.hub(hubUrl) }
    : e === 'pagamento' ? { tom: 'r', texto: 'Conta ligada, com pagamento pendente no Meta.', link: LINKS.pagamento } : { tom: '', texto: l?.dados?.motivo || l?.motivo || 'O VybeHub não respondeu agora.' }; }
// MI-18: o texto do que falta para ler os números é o do servidor (antes havia duas redações).
export const CANAIS: { id: Canal; nome: string; rotulo: string; dica: string; modo: 'numeric' | 'url'; salvo: string; tirado: string; falta: string }[] = [{ id: 'google_ads', nome: 'Google Ads', rotulo: 'ID da conta do Google Ads', dica: '123-456-7890', modo: 'numeric', salvo: 'ID salvo no cadastro do cliente.', tirado: 'ID tirado do cadastro.', falta: 'ID salvo. A leitura dos números ainda não está ligada.' },
  { id: 'site', nome: 'Site', rotulo: 'Endereço do site', dica: 'cliente.com.br', modo: 'url', salvo: 'Site salvo no cadastro do cliente.', tirado: 'Site tirado do cadastro.', falta: 'A análise do site ainda não tem fonte: falta ligar o Google Analytics (GA4) do cliente.' }];
export const valorDoCanal = (c: Cliente, id: Canal) => (id === 'site' ? c.site || '' : c.google_ads || '');
export const dominio = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
// MI-7: salvar vazio sem nada guardado não vai ao servidor (antes respondia "tirado do cadastro" sem ter o que tirar).
export const problemaDoCanal = (id: Canal, valor: string, atual: string) => (valor.trim() || atual ? '' : id === 'site' ? 'Escreva o endereço do site.' : 'Escreva o ID da conta, com 10 números.');
export const corpoDoCanal = (clienteId: string, id: Canal, valor: string) => ({ acao: 'conectar', cliente_id: clienteId, [id]: valor.trim() });
// MI-6: tirar pergunta antes (o cadastro é o mesmo da ficha do cliente).
export const perguntaDeTirar = (id: Canal, c: Cliente) => ({ titulo: id === 'site' ? `Tirar o site de ${c.nome}?` : `Tirar o ID do Google Ads de ${c.nome}?`, texto: `${id === 'site' ? dominio(c.site || '') : c.google_ads} sai do cadastro do cliente, que é o mesmo da ficha dele em Clientes.`, confirmar: 'Tirar', perigo: true });
export function laranjaDaFicha(l: Lido | undefined, l7: Lido | undefined) { const e = !l || l.estado === 'buscando' ? 'buscando' : l.estado === 'falhou' ? 'falhou' : l.dados?.estado, S = sinalDe(l, l7);
  return e === 'buscando' ? { frase: 'Lendo o Meta', apoio: '' } : e === 'ok' ? { frase: NOME_DO_TOM[S.tom], apoio: S.motivo } : e === 'sem_conta' ? { frase: 'Sem conta do Meta', apoio: 'Vincule a conta de anúncios no VybeHub para o Ícaro acompanhar.' } : e === 'pagamento' ? { frase: 'Pagamento pendente', apoio: l!.dados?.motivo || '' } : { frase: 'Sem números do Meta', apoio: l?.dados?.motivo || l?.motivo || 'O painel não respondeu.' }; }
