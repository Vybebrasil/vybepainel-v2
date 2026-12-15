// O RELATÓRIO DO MÊS DO CLIENTE (inventário v3/inventario/relatorios.md §5.3): o que a Vybe entregou a um cliente no
// mês, com o que o head escreve (anúncios, destaques, próximos passos), para imprimir ou salvar em PDF. A conta é a
// oficial (vybe-relatorio-resumo.js, o mesmo arquivo puro do sistema atual); aqui ficam a situação que o cliente lê, o
// rascunho do head (neste aparelho, na mesma chave do sistema atual) e o documento.
// @ts-ignore: módulo puro do sistema atual, sem tipos
import '../../../vybe-relatorio-resumo.js';
import type { Peca } from './fila.ts';

export type DoMes = { id: string; nome: string; formato: string; data: string; status: string; entregue: boolean; noPrazo: boolean | null; atrasada: boolean; objetivo: string };
export type Resumo = { cliente: string; mes: string; rotuloMes: string; total: number; entregues: number; abertas: number; atrasadas: number; noPrazo: number; foraDoPrazo: number; semDiaDaEntrega: number; noPrazoPct: number | null; porFormato: { formato: string; total: number; entregues: number }[];
  objetivos: { disponivel: boolean; comObjetivo: number; semObjetivo: number; itens: { chave: string; rotulo: string; cor: string; total: number; pct: number }[] }; pecas: DoMes[] };
type Motor = { resumoDoMes: (o: object) => Resumo; util: { somarMeses: (m: string, n: number) => string; chaveTexto: (t: string) => string; chaveStatus: (t: string) => string; rotuloMes: (m: string) => string } };
const M = () => (globalThis as unknown as { VybeRelatorioResumo: Motor }).VybeRelatorioResumo;

// Sem mês pedido: até o dia 10 abre o mês passado (o relatório que se fecha no começo do mês); depois, o atual. RE-29: a tela diz isso.
export const mesPadrao = (hoje: string) => (Number(hoje.slice(8, 10)) <= 10 ? M().util.somarMeses(hoje.slice(0, 7), -1) : hoje.slice(0, 7));
export const outroMes = (mes: string, n: number) => M().util.somarMeses(mes, n);
export const nomeDoMes = (mes: string) => { const t = M().util.rotuloMes(mes); return t.charAt(0).toUpperCase() + t.slice(1); };
// O objetivo de cada peça (Atração, Educação, Conversão) mora no módulo Conteúdo, por id da peça: sem ele, o
// "Equilíbrio do conteúdo" não tem o que mostrar.
export const resumo = (pecas: Peca[], cliente: string, mes: string, hoje: string, objetivos: Record<string, string> = {}): Resumo => M().resumoDoMes({ pecas, cliente, mes, hoje, objetivoDe: (d: Peca) => objetivos[d.id] || '', ehSolicitacao: (d: Peca) => d.origem === 'solicitacao' });
// A situação que o cliente lê, sem os nomes internos das etapas.
const ESPERA = ['falta info', 'ag info cliente', 'aguardo', 'ag aprovacao cliente'];
export const situacao = (p: DoMes) => (p.entregue ? (p.noPrazo === false ? 'Entregue após a data' : 'Entregue') : ESPERA.includes(M().util.chaveStatus(p.status)) ? 'Aguardando o cliente' : M().util.chaveStatus(p.status) === 'segurar post' ? 'Pausada' : 'Em produção');
const d2 = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

// ---------- o que a folha mostra ----------
export function folha(r: Resumo) { const o = r.objetivos;
  return { numeros: [{ valor: String(r.total), rotulo: r.total === 1 ? 'peça no mês' : 'peças no mês' }, { valor: String(r.entregues), rotulo: r.entregues === 1 ? 'entregue' : 'entregues' }, { valor: r.noPrazoPct == null ? '–' : `${r.noPrazoPct}%`, rotulo: 'no prazo' }, { valor: String(r.abertas), rotulo: 'em andamento' }],
    notaDoPrazo: r.entregues ? `No prazo = entregue até a data de veiculação. ${r.noPrazo} no prazo, ${r.foraDoPrazo} depois${r.semDiaDaEntrega ? `, ${r.semDiaDaEntrega} sem dia de entrega registrado` : ''}.` : '',
    formatos: r.porFormato.map((f) => [f.formato, String(f.total), String(f.entregues)]),
    equilibrio: o.disponivel && o.comObjetivo > 0 ? { itens: o.itens.filter((i) => i.total > 0).map((i) => ({ cor: i.cor, pct: i.pct, texto: `${i.pct}% ${i.rotulo} · ${pl(i.total, 'peça', 'peças')}` })), semObjetivo: o.semObjetivo ? `${pl(o.semObjetivo, 'peça', 'peças')} sem objetivo marcado.` : '' } : null,
    comObjetivo: o.disponivel && o.comObjetivo > 0,
    pecas: r.pecas.map((p) => ({ id: p.id, data: d2(p.data), nome: p.nome, formato: p.formato, objetivo: o.itens.find((i) => i.chave === p.objetivo)?.rotulo || '', situacao: situacao(p) })), vazio: r.pecas.length ? '' : 'Nenhum conteúdo com data neste mês.' }; }

// ---------- o que o head escreve ----------
export const ANUNCIOS = [['investido', 'Investido'], ['alcance', 'Alcance'], ['impressoes', 'Impressões'], ['cliques', 'Cliques'], ['conversas', 'Conversas'], ['resultados', 'Resultados'], ['custo', 'Custo por resultado'], ['seguidores', 'Novos seguidores']] as const;
export const TEXTOS = [['destaques', 'Destaques do mês', 'O que deu certo, as peças de mais resultado, o que o cliente precisa saber…'], ['proximos', 'Próximos passos', 'O que vem no mês que vem: datas, campanhas, o que precisamos do cliente…']] as const;
export type Rascunho = Record<string, string>;
// A mesma chave do sistema atual: o que o head escreveu lá aparece aqui, e vice-versa (por cliente e mês, neste aparelho).
export const chaveDoRascunho = (cliente: string, mes: string) => `vybe.relatorio.v1.${M().util.chaveTexto(cliente)}.${mes}`;
export const lerRascunho = (bruto: string | null): Rascunho => { try { const v = JSON.parse(bruto || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'string')) as Rascunho : {}; } catch { return {}; } };
// O que vai para o armazenamento: só campo preenchido, cortado em 4.000 letras; tudo vazio apaga a chave (devolve '').
export const paraGuardar = (r: Rascunho) => { const d = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, String(v || '').slice(0, 4000)]).filter(([, v]) => v.trim())); return Object.keys(d).length ? JSON.stringify(d) : ''; };

// ---------- o documento (A4) ----------
const esc = (t: unknown) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
// RE-28: o documento é uma página própria (só o relatório vai ao papel). Bloco e campo vazio não saem.
export function documento(r: Resumo, clienteNome: string, rascunho: Rascunho, hoje: string) { const F = folha(r), an = ANUNCIOS.filter(([k]) => (rascunho[k] || '').trim());
  const sec = (t: string, dentro: string) => `<section><h2>${esc(t)}</h2>${dentro}</section>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório de ${esc(clienteNome)} · ${esc(nomeDoMes(r.mes))}</title><style>
@page{size:A4;margin:12mm}*{box-sizing:border-box}body{margin:0;font:14px/1.5 Inter,system-ui,sans-serif;color:#1F1D1A;background:#ECE8E1}article{max-width:190mm;margin:16px auto;padding:14mm;background:#fff}
@media print{body{background:#fff}article{margin:0;padding:0;max-width:none}}header small{letter-spacing:.08em;text-transform:uppercase;color:#C2490C;font-weight:700;font-size:11px}h1{margin:2px 0 0;font-size:26px}header p{margin:0;color:#6B665E}
h2{font-size:15px;margin:22px 0 8px;padding-bottom:4px;border-bottom:1px solid #E6E0D6}.n{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.n div{padding:10px;border:1px solid #E6E0D6;border-radius:8px}.n b{display:block;font-size:24px}.n span,.nota{color:#6B665E;font-size:12px}
table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{text-align:left;padding:5px 6px;border-bottom:1px solid #EEE9E1}th{color:#6B665E;font-weight:600}.barra{display:flex;height:10px;border-radius:5px;overflow:hidden;margin:6px 0}.barra i{display:block}
p{margin:6px 0;white-space:pre-wrap}footer{margin-top:24px;color:#6B665E;font-size:11px}section{break-inside:avoid}
</style></head><body><article><header><small>Relatório mensal</small><h1>${esc(clienteNome)}</h1><p>${esc(nomeDoMes(r.mes))}</p></header>
${sec('Entregas do mês', `<div class="n">${F.numeros.map((x) => `<div><b>${esc(x.valor)}</b><span>${esc(x.rotulo)}</span></div>`).join('')}</div>${F.notaDoPrazo ? `<p class="nota">${esc(F.notaDoPrazo)}</p>` : ''}${F.formatos.length ? `<table><tr><th>Formato</th><th>Peças</th><th>Entregues</th></tr>${F.formatos.map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>` : ''}`)}
${F.equilibrio ? sec('Equilíbrio do conteúdo', `<div class="barra">${F.equilibrio.itens.map((i) => `<i style="width:${i.pct}%;background:${esc(i.cor)}"></i>`).join('')}</div>${F.equilibrio.itens.map((i) => `<p>${esc(i.texto)}</p>`).join('')}${F.equilibrio.semObjetivo ? `<p class="nota">${esc(F.equilibrio.semObjetivo)}</p>` : ''}`) : ''}
${an.length ? sec('Anúncios', `<div class="n">${an.map(([k, n]) => `<div><b>${esc(rascunho[k])}</b><span>${esc(n)}</span></div>`).join('')}</div>`) : ''}
${TEXTOS.filter(([k]) => (rascunho[k] || '').trim()).map(([k, t]) => sec(t, `<p>${esc(rascunho[k])}</p>`)).join('')}
${sec('Peças do mês', F.vazio ? `<p class="nota">${esc(F.vazio)}</p>` : `<table><tr><th>Data</th><th>Peça</th><th>Formato</th>${F.comObjetivo ? '<th>Objetivo</th>' : ''}<th>Situação</th></tr>${F.pecas.map((p) => `<tr><td>${esc(p.data)}</td><td>${esc(p.nome)}</td><td>${esc(p.formato)}</td>${F.comObjetivo ? `<td>${esc(p.objetivo)}</td>` : ''}<td>${esc(p.situacao)}</td></tr>`).join('')}</table>`)}
<footer>Vybe · Irecê-BA · gerado pelo Vybe OS em ${esc(`${hoje.slice(8, 10)}/${hoje.slice(5, 7)}/${hoje.slice(0, 4)}`)}</footer></article></body></html>`; }
