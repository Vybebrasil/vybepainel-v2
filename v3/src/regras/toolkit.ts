// TOOLKIT (rotas `toolkit`, `qr`, `whatsapp-link`, `roi`; inventário v3/inventario/toolkit.md): QR Code, link do
// WhatsApp com mensagem pronta e a calculadora de ROI. Nada vai ao servidor: o QR sai do gerador próprio (vybe-qr.js),
// a conta é a oficial (shared/comercial-calculos.js, a mesma da proposta) e os usados ficam neste navegador.
// @ts-ignore: módulo puro do sistema atual, sem tipos
import * as calculos from '../../../shared/comercial-calculos.js';
// @ts-ignore: gerador de QR do sistema atual, sem tipos
import * as gerador from '../../../vybe-qr.js';

type Conta = { investimento: number; lucroPorVenda: number; empate: number | null; faturamento: number | null; lucro: number | null; roi: number | null };
const oficial = <T,>(m: unknown, global: string, prova: string): T => ((m as { default?: Record<string, unknown> }).default?.[prova] ? (m as { default: T }).default : (globalThis as unknown as Record<string, T>)[global]);
const C = oficial<{ roiCampanha: (r: object) => Conta | null }>(calculos, 'VybeComercialCalculos', 'roiCampanha'), Q = oficial<{ svg: (t: string, o: object) => string }>(gerador, 'VybeQR', 'svg');

export type Aba = 'inicio' | 'qr' | 'whatsapp' | 'roi';
export const ABAS: { aba: Aba; rota: string; nome: string }[] = [{ aba: 'inicio', rota: 'toolkit', nome: 'Visão geral' }, { aba: 'qr', rota: 'qr', nome: 'QR Code' }, { aba: 'whatsapp', rota: 'whatsapp-link', nome: 'Link do WhatsApp' }, { aba: 'roi', rota: 'roi', nome: 'Calculadora de ROI' }];
export const abaDaRota = (rota: string): Aba => ABAS.find((a) => a.rota === rota)?.aba || 'inicio';
export const FERRAMENTAS: { aba: Exclude<Aba, 'inicio'>; nome: string; sub: string; frase: string }[] = [{ aba: 'qr', nome: 'QR Code', sub: 'para peça impressa, cardápio e evento', frase: 'Link ou texto vira QR em PNG ou SVG para a gráfica.' },
  { aba: 'whatsapp', nome: 'Link do WhatsApp', sub: 'com mensagem pronta, para bio e anúncio', frase: 'Número e mensagem pronta num link para bio, anúncio e cardápio.' }, { aba: 'roi', nome: 'Calculadora de ROI', sub: 'quantas vendas pagam a Vybe', frase: 'Investimento e retorno para mostrar na reunião de venda.' }];
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const buscar = (q: string) => FERRAMENTAS.filter((f) => !q.trim() || norm(`${f.nome} ${f.frase}`).includes(norm(q.trim())));
export const subtitulo = (aba: Aba) => ({ inicio: 'ferramentas rápidas da Vybe · QR Code, link do WhatsApp e calculadora de ROI', qr: 'QR Code · o código muda enquanto você escreve, sem botão de gerar', whatsapp: 'Link do WhatsApp · o link aparece enquanto você escreve', roi: 'Calculadora de ROI · a conta muda enquanto você digita' })[aba];
export const dica = (aba: Aba) => ({ qr: ['Para a gráfica', 'O SVG não perde qualidade em nenhum tamanho. Para banner e fachada, mande sempre ele.'], whatsapp: ['Onde usar', 'Bio do Instagram, botão do anúncio e o QR do cardápio. O texto pronto diz de onde a pessoa veio.'] } as Record<string, string[]>)[aba] || ['Para a reunião', 'Mostre primeiro as vendas que pagam o mês: é o número que o cliente entende de cara.'];

// ---------- QR ----------
export type Qr = { texto: string; ecc: string; cor: string };
export const QR_NOVO: Qr = { texto: '', ecc: 'M', cor: '#1F1D1A' };
export const CORES = [['#1F1D1A', 'Preto'], ['#3A3F44', 'Grafite'], ['#C2490C', 'Laranja Vybe'], ['#1F4FA8', 'Azul'], ['#11613A', 'Verde'], ['#7A1F3D', 'Vinho']] as const;
export const NIVEIS = [['M', 'Padrão', 'Lê bem em tela e em peça limpa.'], ['Q', 'Reforçado', 'Reforçado lê mesmo com a peça amassada.'], ['H', 'Máximo', 'Máximo aguenta logo por cima, no meio do QR.']] as const;
export const dicaDoNivel = (ecc: string) => `${NIVEIS.find((n) => n[0] === ecc)?.[2] || ''} Teste com a câmera do celular antes da gráfica.`;
// TK-4: a cor só entra no desenho se for um hexadecimal de seis dígitos (os usados vêm do navegador).
export const corValida = (c: unknown) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toUpperCase() : QR_NOVO.cor);
export const nomeDaCor = (c: string) => CORES.find((x) => x[0] === corValida(c))?.[1] || 'Outra';
export function qr(q: Qr) { const t = q.texto.trim(); if (!t) return { svg: '', erro: '' }; try { return { svg: Q.svg(t, { ecc: NIVEIS.some((n) => n[0] === q.ecc) ? q.ecc : 'M', cor: corValida(q.cor) }), erro: '' }; } catch (e) { return { svg: '', erro: e instanceof Error ? e.message : 'Não foi possível gerar o QR.' }; } }
export const semEsquema = (t: string) => t.trim().replace(/^https?:\/\//, '');
export const nomeDoArquivo = (texto: string) => `qr-${semEsquema(texto).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40) || 'vybe'}`;

// ---------- link do WhatsApp ----------
export type Wa = { numero: string; mensagem: string };
export const WA_NOVO: Wa = { numero: '', mensagem: '' };
// Número brasileiro → só dígitos com 55 na frente. Aceita (74) 99999-9999, 74999999999, +55 74 9…, 0055…
export function numeroWhatsapp(entrada: string) { let d = String(entrada || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.length === 10 || d.length === 11) d = `55${d}`; return /^55\d{10,11}$/.test(d) ? d : ''; }
export const linkWhatsapp = (w: Wa) => { const n = numeroWhatsapp(w.numero), m = w.mensagem.trim(); return n ? `https://wa.me/${n}${m ? `?text=${encodeURIComponent(m)}` : ''}` : ''; };
export const NUMERO_INVALIDO = 'Número inválido: use DDD + número (10 ou 11 dígitos).';
export const numeroRuim = (w: Wa) => Boolean(w.numero.trim()) && !numeroWhatsapp(w.numero);

// ---------- calculadora de ROI ----------
export type Roi = { investimento: string; ticket: string; margem: string; vendas: string };
export const ROI_NOVO: Roi = { investimento: '', ticket: '', margem: '', vendas: '' };
// TK-1: o exemplo do campo é "R$ 1.500" e "35%"; quem digita assim também tem a conta.
const limpo = (v: string) => String(v ?? '').replace(/r\$|%|\s/gi, ''), num = (v: string) => { const t = limpo(v); if (!t) return null; const x = Number(t.replace(/\./g, '').replace(',', '.')); return Number.isFinite(x) && x >= 0 ? x : null; };
export const din = (v: number | null) => (v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 })), dinCurto = (v: number | null) => (v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }));
export const conta = (r: Roi) => C.roiCampanha({ investimento: limpo(r.investimento), ticket: limpo(r.ticket), margem: limpo(r.margem), vendas: limpo(r.vendas) });
// TK-2: o que falta para a conta aparecer, dito campo a campo.
export function faltaNaConta(r: Roi) { const i = num(r.investimento), t = num(r.ticket), m = num(r.margem); if (!limpo(r.investimento) && !limpo(r.ticket) && !limpo(r.margem)) return 'Escreva o investimento, o ticket e a margem: a conta aparece aqui enquanto você digita.';
  return !i ? 'Falta o investimento por mês (um valor acima de zero).' : !t ? 'Falta o ticket médio (um valor acima de zero).' : m == null ? 'Falta a margem por venda, em %.' : m > 100 ? 'A margem por venda vai de 0 a 100%.' : ''; }
export const fraseDasVendas = (c: Conta) => `${c.empate == null ? 'Sem venda que pague' : `${c.empate.toLocaleString('pt-BR')} ${c.empate === 1 ? 'venda paga' : 'vendas pagam'}`} a Vybe no mês (lucro de ${din(c.lucroPorVenda)} por venda)`;
export function retorno(r: Roi) { const c = conta(r); if (!c) return null; const vd = num(r.vendas), tk = num(r.ticket), mg = num(r.margem);
  return { c, grande: c.empate == null ? 'Nenhuma venda' : `${c.empate.toLocaleString('pt-BR')} ${c.empate === 1 ? 'venda' : 'vendas'}`, frase: `${c.empate === 1 ? 'paga' : 'pagam'} a Vybe no mês`, comoChegou: c.empate == null ? 'Com margem zero, nenhuma venda paga o investimento.' : `${dinCurto(c.investimento)} ÷ ${din(c.lucroPorVenda)} de lucro por venda, arredondado para cima`,
    barra: vd && c.empate != null ? { pct: Math.max(0, Math.min(100, Math.round((c.empate / Math.max(vd, c.empate)) * 100))), esperadas: `${vd.toLocaleString('pt-BR')} vendas esperadas`, pagam: `${c.empate.toLocaleString('pt-BR')} pagam o mês` } : null,
    pecas: [{ rotulo: 'Lucro por venda', valor: din(c.lucroPorVenda), sub: `${dinCurto(tk)} × ${mg}%`, tom: '' }, ...(c.roi == null ? [] : [{ rotulo: 'Faturamento', valor: dinCurto(c.faturamento), sub: `${vd} × ${dinCurto(tk)}`, tom: '' }, { rotulo: 'Lucro do mês', valor: dinCurto(c.lucro), sub: `${vd} × ${din(c.lucroPorVenda)}`, tom: '' }, { rotulo: 'Retorno', valor: `${c.roi.toLocaleString('pt-BR')}%`, sub: `sobre ${dinCurto(c.investimento)}`, tom: c.roi >= 0 ? 'pronto' : 'perigo' }])] }; }

// ---------- usados por último (só neste navegador) ----------
export const CHAVE_DOS_USADOS = 'vybe-toolkit-recentes', MAX_USADOS = 6;
export type Uso = { tipo: 'qr' | 'whatsapp' | 'roi'; dados: Record<string, string>; chave: string; quando: number };
export function lerUsados(bruto: string | null): Uso[] { try { const l = JSON.parse(bruto || '[]'); return Array.isArray(l) ? l.filter((r) => r && r.dados && typeof r.dados === 'object' && FERRAMENTAS.some((f) => f.aba === r.tipo)).slice(0, MAX_USADOS) : []; } catch { return []; } }
// O mesmo QR, link ou conta não se repete: sobe para o topo.
export function comUso(lista: Uso[], tipo: Uso['tipo'], dados: Record<string, string>, agora: number): Uso[] { const chave = `${tipo}:${JSON.stringify(dados)}`; return [{ tipo, dados, chave, quando: agora }, ...lista.filter((r) => r.chave !== chave)].slice(0, MAX_USADOS); }
export function quandoFoi(ms: number, agora: number) { const d = new Date(ms); if (!ms || Number.isNaN(d.getTime())) return ''; const dia = (x: Date) => x.toDateString(), hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), ontem = new Date(agora); ontem.setDate(ontem.getDate() - 1);
  return `${dia(d) === dia(new Date(agora)) ? 'hoje' : dia(d) === dia(ontem) ? 'ontem' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${hora}`; }
// TK-6: o uso antigo de "investiu e voltou" continua na lista com o nome certo e abre a calculadora com o investimento.
export function rotuloDoUso(r: Uso) { const d = r.dados || {}; if (r.tipo === 'qr') return { titulo: semEsquema(String(d.texto || '')) || 'QR', sub: 'QR Code' }; if (r.tipo === 'whatsapp') return { titulo: d.numero || 'Link do WhatsApp', sub: `Link do WhatsApp${d.mensagem ? ` · "${d.mensagem}"` : ''}` };
  if (d.retorno != null) return { titulo: `Investiu ${din(num(d.investimento))} e voltou ${din(num(d.retorno))}`, sub: 'Conta antiga de retorno · abre a calculadora' }; return { titulo: `Investimento ${din(num(d.investimento))} · ticket ${din(num(d.ticket))}`, sub: `Calculadora de ROI · margem ${limpo(d.margem || '') || '—'}%` }; }
export const txt = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
export const refazer = (r: Uso) => (r.tipo === 'qr' ? { aba: 'qr' as const, qr: { texto: txt(r.dados.texto, 300), ecc: NIVEIS.some((n) => n[0] === r.dados.ecc) ? r.dados.ecc : 'M', cor: corValida(r.dados.cor) } } : r.tipo === 'whatsapp' ? { aba: 'whatsapp' as const, wa: { numero: txt(r.dados.numero, 20), mensagem: txt(r.dados.mensagem, 500) } }
  : { aba: 'roi' as const, roi: { investimento: txt(r.dados.investimento, 20), ticket: txt(r.dados.ticket, 20), margem: txt(r.dados.margem, 20), vendas: txt(r.dados.vendas, 20) } });
export const SEM_USADOS = 'Nada usado ainda neste computador. O que você gerar fica guardado aqui para baixar de novo.';
// TK-3: quando o navegador não deixa copiar, a tela diz isso e mostra o texto para copiar à mão.
export const NAO_COPIOU = 'Não deu para copiar sozinho: selecione o texto e copie.';
