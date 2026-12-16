// PAINEL DE TRABALHO, vista GRUPOS (a tabela crua): um grupo por vez, filtros com contagem, ordenação, 50 linhas,
// exportação e preferências. Inventário v3/inventario/painel-de-trabalho.md §1.8, §2.2, §4 e §11.2.
// Módulo puro. tests/v3-grupos.test.mjs compara os recortes de data com o sistema atual (painel.gerado.js).
import type { Peca } from './fila.ts';
import { somarDias } from './fila.ts';
import { GRUPOS_DE_DEMANDAS, naCarteira, type Carteira } from './demandas.ts';
import { concluida, diaMes, semDono, semanaDe } from './painel.ts';

// Os grupos do quadro de Produção, na ordem da tela (ORDEM_DOS_GRUPOS, vybe-agenda.js:1464). Desconhecido entra no fim.
export const ORDEM_DOS_GRUPOS: [string, string][] = [['group_title', 'Redação'], ['novo_grupo57911__1', 'Produção ( Foto e Vídeo, à Captar )'], ['novo_grupo__1', 'Design & Edição'], ['novo_grupo22352__1', 'Gestão de publicações'], ['novo_grupo31348__1', 'Finalizados']];
export const LINHAS_POR_GRUPO = 50;
// As solicitações de demandas entram na mesma vista, depois dos grupos da Produção (Paulo, 15/12/2026). Elas não têm
// captação e a data do cliente se chama Conclusão.
export type Quadro = Peca['origem'];
const GRUPOS_DO_QUADRO: Record<Quadro, [string, string][]> = { conteudo: ORDEM_DOS_GRUPOS, solicitacao: GRUPOS_DE_DEMANDAS };
export const nomeDaData = (campo: 'veiculacao_iso' | 'prazo_iso', quadro: Quadro = 'conteudo') => (campo === 'prazo_iso' ? 'Prazo' : quadro === 'solicitacao' ? 'Conclusão' : 'Veiculação');
const pl = (q: number, um: string, varios: string) => (q === 1 ? um : varios);
const chave = (s: string) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const preenchido = (v: unknown) => { const s = String(v ?? '').trim(); return s && s !== '—' ? s : ''; };

// §2.2 Os filtros próprios de Grupos (a carteira e as pessoas são os do painel).
export const RECORTES_DE_DATA: [string, string][] = [['', 'Qualquer data'], ['atrasadas', 'Atrasadas'], ['hoje', 'Hoje'], ['semana', 'Esta semana'], ['7dias', 'Próximos 7 dias'], ['mes', 'Este mês'], ['intervalo', 'De… até…']];
export type FiltroDeData = { campo: 'veiculacao_iso' | 'prazo_iso'; recorte: string; de: string; ate: string };
export type Filtros = { clientes: string[]; pessoas: string[]; formatos: string[]; captacoes: string[]; data: FiltroDeData; carteira: Carteira; status: string; busca: string };
export const DATA_PADRAO: FiltroDeData = { campo: 'veiculacao_iso', recorte: '', de: '', ate: '' };
export const FILTROS_PADRAO: Filtros = { clientes: [], pessoas: [], formatos: [], captacoes: [], data: DATA_PADRAO, carteira: 'all', status: '', busca: '' };
export const SEM_FORMATO = 'Sem formato', SEM_CAPTACAO = 'Sem captação', SEM_STATUS = 'Sem status';
const isoOk = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : '');
// A janela de cada recorte (pv2GruposJanela, vybe-gestor.js:2623): a semana vai de segunda a domingo; os 7 dias contam hoje.
export function janelaDaData(recorte: string, hoje: string, de = '', ate = ''): [string, string] | null {
  if (recorte === 'hoje') return [hoje, hoje];
  if (recorte === 'semana') { const s = semanaDe(hoje); return [s[0], s[6]]; }
  if (recorte === '7dias') return [hoje, somarDias(hoje, 6)];
  if (recorte === 'mes') { const [a, m] = hoje.split('-').map(Number), fim = new Date(a, m, 0); return [`${hoje.slice(0, 7)}-01`, `${hoje.slice(0, 7)}-${String(fim.getDate()).padStart(2, '0')}`]; }
  if (recorte === 'intervalo') return [isoOk(de), isoOk(ate)];
  return null;
}
// O intervalo sem nenhuma das duas datas ainda não filtra.
export const dataLigada = (f: FiltroDeData) => Boolean(f.recorte) && (f.recorte !== 'intervalo' || Boolean(isoOk(f.de) || isoOk(f.ate)));
export function naData(d: Peca, f: FiltroDeData, hoje: string): boolean {
  if (!dataLigada(f)) return true;
  const iso = isoOk(String(d[f.campo] || '').slice(0, 10));
  if (!iso) return false;
  if (f.recorte === 'atrasadas') return iso < hoje && !concluida(d);
  const [ini, fim] = janelaDaData(f.recorte, hoje, f.de, f.ate) || ['', ''];
  return (!ini || iso >= ini) && (!fim || iso <= fim);
}
export function rotuloDaData(f: FiltroDeData): string {
  if (f.recorte !== 'intervalo') return (RECORTES_DE_DATA.find(([k]) => k === f.recorte)?.[1] || '').toLocaleLowerCase('pt-BR');
  const de = isoOk(f.de), ate = isoOk(f.ate);
  return de && ate ? `${diaMes(de)} a ${diaMes(ate)}` : de ? `a partir de ${diaMes(de)}` : ate ? `até ${diaMes(ate)}` : '';
}
export const NOME_DO_CAMPO = { veiculacao_iso: 'Veiculação', prazo_iso: 'Prazo' } as const;
const formatoDe = (d: Peca) => preenchido(d.formato) || SEM_FORMATO, captacaoDe = (d: Peca) => preenchido(d.captacao) || SEM_CAPTACAO, statusDe = (d: Peca) => preenchido(d.status) || SEM_STATUS;
// A busca da coluna: cliente, nome do conteúdo ou ID.
const naBusca = (d: Peca, termo: string) => { const t = chave(termo); return !t || d.clientes.some((c) => chave(c).includes(t)) || chave(d.nome).includes(t) || chave(d.id).includes(t); };

// A ordem dos filtros: busca → cliente, formato, captação, data → carteira e pessoa. `menos` tira o filtro de um menu,
// para contar "quantas ficariam com esta opção somada aos outros filtros".
export type Menu = 'clientes' | 'pessoas' | 'formatos' | 'captacoes' | 'data' | 'carteira';
export function filtrar(pecas: Peca[], f: Filtros, hoje: string, carteiraDe: (c: string) => string, menos?: Menu, quadro: Quadro = 'conteudo'): Peca[] {
  const cli = new Set(f.clientes.map(chave)), fmt = new Set(f.formatos.map(chave)), cap = new Set(f.captacoes.map(chave));
  return pecas.filter((d) => d.origem === quadro && naBusca(d, f.busca)
    && (menos === 'clientes' || !cli.size || d.clientes.some((c) => cli.has(chave(c))))
    && (menos === 'formatos' || !fmt.size || fmt.has(chave(formatoDe(d))))
    && (menos === 'captacoes' || quadro === 'solicitacao' || !cap.size || cap.has(chave(captacaoDe(d))))
    && (menos === 'data' || naData(d, f.data, hoje))
    && (menos === 'carteira' || naCarteira(d, f.carteira, carteiraDe))
    && (menos === 'pessoas' || !f.pessoas.length || d.responsavel_ids.some((r) => f.pessoas.includes(r))));
}
export type Grupo = { id: string; nome: string; itens: Peca[]; quadro: Quadro };
// itensPorGrupo (vybe-agenda.js:1519): separa pelo grupo, na ordem do quadro; os desconhecidos no fim, em ordem alfabética.
export function porGrupo(itens: Peca[], ordem: Ordem, catalogos: Catalogos = {}, quadro: Quadro = 'conteudo'): Grupo[] {
  const ordemDoQuadro = GRUPOS_DO_QUADRO[quadro];
  const mapa = new Map<string, Peca[]>();
  for (const d of itens) { const id = String(d.grupo_id || ''); if (!mapa.has(id)) mapa.set(id, []); mapa.get(id)!.push(d); }
  const conhecidos = ordemDoQuadro.map(([id]) => id), novos = [...mapa.keys()].filter((id) => !conhecidos.includes(id)).sort();
  return [...conhecidos, ...novos].map((id) => ({ id, quadro, nome: ordemDoQuadro.find(([g]) => g === id)?.[1] || mapa.get(id)?.[0]?.grupo || id || 'Sem grupo', itens: ordenar(mapa.get(id) || [], ordem, catalogos) }));
}
// Um grupo por vez: o escolhido; se sumiu ou ficou sem peças e nunca foi escolhido, o primeiro com peças.
export const grupoEscolhido = (grupos: Grupo[], escolhido: string) => grupos.find((g) => g.id === escolhido) || grupos.find((g) => g.itens.length) || grupos[0];

// O recorte do grupo (Todos · Sem responsável · Vencidas) e o status do grupo.
export type Recorte = 'todos' | 'sem' | 'vencidas';
export const vencida = (d: Peca, hoje: string) => Boolean(d.veiculacao_iso) && d.veiculacao_iso < hoje && !concluida(d);
export const noRecorte = (d: Peca, recorte: Recorte, hoje: string) => (recorte === 'sem' ? semDono(d) : recorte === 'vencidas' ? vencida(d, hoje) : true);
export const contasDoRecorte = (itens: Peca[], hoje: string) => ({ todos: itens.length, sem: itens.filter(semDono).length, vencidas: itens.filter((d) => vencida(d, hoje)).length });
export const recortar = (itens: Peca[], recorte: Recorte, status: string, hoje: string) => itens.filter((d) => noRecorte(d, recorte, hoje) && (!status || statusDe(d) === status));
// Os status do grupo, com contagem, do mais cheio para o menos.
export function statusDoGrupo(itens: Peca[]): { status: string; n: number; cor: string }[] {
  const m = new Map<string, { n: number; cor: string }>();
  for (const d of itens) { const s = statusDe(d), x = m.get(s) || { n: 0, cor: d.status_color }; x.n += 1; m.set(s, x); }
  return [...m.entries()].map(([status, x]) => ({ status, ...x })).sort((a, b) => b.n - a.n || a.status.localeCompare(b.status, 'pt-BR'));
}
// As opções de cada menu com a contagem; o que está escolhido aparece mesmo com zero.
export function opcoesDe(base: Peca[], valor: (d: Peca) => string[], escolhidos: string[], vazioNoFim = ''): { nome: string; n: number }[] {
  const m = new Map<string, number>();
  for (const d of base) for (const v of valor(d)) m.set(v, (m.get(v) || 0) + 1);
  for (const e of escolhidos) if (![...m.keys()].some((k) => chave(k) === chave(e))) m.set(e, 0);
  return [...m.entries()].map(([nome, n]) => ({ nome, n })).sort((a, b) => Number(a.nome === vazioNoFim) - Number(b.nome === vazioNoFim) || a.nome.localeCompare(b.nome, 'pt-BR'));
}
export const valores = { clientes: (d: Peca) => d.clientes, formatos: (d: Peca) => [formatoDe(d)], captacoes: (d: Peca) => [captacaoDe(d)] };
export const alternar = (lista: string[], v: string) => (lista.some((x) => chave(x) === chave(v)) ? lista.filter((x) => chave(x) !== chave(v)) : [...lista, v]);

// Os chips e os rótulos dos botões de filtro.
export type Chip = { id: string; rotulo: string; tira: (f: Filtros) => Filtros };
export function chips(f: Filtros, nomeDe: (id: string) => string, rotuloDaCarteira: (c: Carteira) => string, quadro: Quadro = 'conteudo'): Chip[] {
  const out: Chip[] = [];
  f.clientes.forEach((c) => out.push({ id: `cli:${c}`, rotulo: `Cliente: ${c}`, tira: (x) => ({ ...x, clientes: x.clientes.filter((y) => y !== c) }) }));
  if (f.status) out.push({ id: 'status', rotulo: `Status: ${f.status}`, tira: (x) => ({ ...x, status: '' }) });
  f.pessoas.forEach((p) => out.push({ id: `pes:${p}`, rotulo: `Pessoa: ${nomeDe(p).split(' ')[0] || 'uma pessoa'}`, tira: (x) => ({ ...x, pessoas: x.pessoas.filter((y) => y !== p) }) }));
  f.formatos.forEach((v) => out.push({ id: `fmt:${v}`, rotulo: `Formato: ${v}`, tira: (x) => ({ ...x, formatos: x.formatos.filter((y) => y !== v) }) }));
  if (dataLigada(f.data)) out.push({ id: 'data', rotulo: `${nomeDaData(f.data.campo, quadro)}: ${rotuloDaData(f.data)}`, tira: (x) => ({ ...x, data: { ...x.data, recorte: '', de: '', ate: '' } }) });
  if (f.carteira !== 'all') out.push({ id: 'carteira', rotulo: `Carteira: ${rotuloDaCarteira(f.carteira)}`, tira: (x) => ({ ...x, carteira: 'all' }) });
  if (quadro === 'conteudo') f.captacoes.forEach((v) => out.push({ id: `cap:${v}`, rotulo: `Captação: ${v}`, tira: (x) => ({ ...x, captacoes: x.captacoes.filter((y) => y !== v) }) }));
  if (f.busca.trim()) out.push({ id: 'busca', rotulo: `Busca: ${f.busca.trim()}`, tira: (x) => ({ ...x, busca: '' }) });
  return out;
}
export const rotuloDoBotao = {
  status: (f: Filtros) => f.status || 'todos',
  clientes: (f: Filtros) => (!f.clientes.length ? 'todos' : f.clientes.length === 1 ? f.clientes[0] : `${f.clientes.length} clientes`),
  pessoas: (f: Filtros, nomeDe: (id: string) => string) => (!f.pessoas.length ? 'todos' : f.pessoas.length === 1 ? nomeDe(f.pessoas[0]).split(' ')[0] : `${f.pessoas.length} pessoas`),
  formatos: (f: Filtros) => (!f.formatos.length ? 'todos' : f.formatos.length === 1 ? f.formatos[0] : `${f.formatos.length} formatos`),
  data: (f: Filtros) => (dataLigada(f.data) ? rotuloDaData(f.data) : 'qualquer'),
};
// ACIDENTE CORRIGIDO (§13): "Limpar filtros" de Grupos apagava as pessoas e a carteira do painel inteiro. No v3 os
// filtros de Grupos são só de Grupos; limpar zera todos eles e mantém o campo da data.
export const limpar = (f: Filtros): Filtros => ({ ...FILTROS_PADRAO, data: { ...DATA_PADRAO, campo: f.data.campo } });

// Ordenar: vazio sempre no fim; status e captação pela ordem do catálogo; texto sem acento nem maiúscula.
export type Ordem = { campo: string; desc: boolean };
export const ORDEM_PADRAO: Ordem = { campo: 'veiculacao_iso', desc: false };
export type Catalogos = { status?: { chave: string; rotulo: string }[]; captacao?: { chave: string; rotulo: string }[] };
const numeroDoId = (id: string) => Number(String(id).replace(/\D+/g, '')) || 0;
function valorDe(d: Peca, campo: string, c: Catalogos): string | number {
  const pos = (lista: { rotulo: string }[] | undefined, v: string) => { const i = (lista || []).findIndex((o) => o.rotulo === v); return i < 0 ? (v ? 9000 : '') : i; };
  if (campo === 'id') return numeroDoId(d.id);
  if (campo === 'nome') return chave(d.nome);
  if (campo === 'cliente') return chave(d.clientes[0] || '');
  if (campo === 'formato') return chave(preenchido(d.formato));
  if (campo === 'status') return pos(c.status, preenchido(d.status));
  if (campo === 'captacao') return pos(c.captacao, preenchido(d.captacao));
  if (campo === 'prazo_iso') return d.prazo_iso;
  if (campo === 'responsavel') return chave(d.responsaveis.join(', '));
  if (campo === 'prioridade') return chave(d.prioridade || '');
  if (campo === 'cadastrado_por') return chave(d.cadastrado_por || '');
  if (campo === 'criado_em') return d.criado_em || '';
  return d.veiculacao_iso;
}
export function ordenar(itens: Peca[], ordem: Ordem, c: Catalogos = {}): Peca[] {
  const sinal = ordem.desc ? -1 : 1, v = new Map(itens.map((d) => [d, valorDe(d, ordem.campo, c)]));
  return itens.map((d, i) => [d, i] as const).sort(([a, ia], [b, ib]) => {
    const x = v.get(a)!, y = v.get(b)!, xv = x === '', yv = y === '';
    if (xv !== yv) return xv ? 1 : -1;
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR', { numeric: true })) * sinal || ia - ib;
  }).map(([d]) => d);
}
export const tocarNaOrdem = (o: Ordem, campo: string): Ordem => (o.campo === campo ? { campo, desc: !o.desc } : { campo, desc: false });

// As colunas. Fixas: marcar, conteúdo, cliente, status, prazo, veiculação, quem. As outras ligam e desligam.
export type Colunas = { captacao: boolean; bruto: boolean; arquivo: boolean; formato: boolean; id: boolean; extras: boolean };
export const COLUNAS_PADRAO: Colunas = { captacao: true, bruto: true, arquivo: true, formato: false, id: false, extras: false };
export const MENU_DE_COLUNAS: [keyof Colunas, string][] = [['captacao', 'Captação'], ['bruto', 'Material bruto'], ['arquivo', 'Arquivo'], ['formato', 'Formato'], ['id', 'ID'], ['extras', 'Prioridade, quem cadastrou e quando']];
export const colunasEscondidas = (c: Colunas, quadro: Quadro = 'conteudo') => { const l = MENU_DE_COLUNAS.filter(([k]) => !c[k] && (quadro === 'conteudo' || (k !== 'captacao' && k !== 'bruto'))).map(([, n]) => (n.startsWith('Prioridade') ? 'prioridade e cadastro' : n === 'ID' ? 'ID' : n.toLowerCase())); return l.length ? `${l.length} ${pl(l.length, 'coluna escondida', 'colunas escondidas')}: ${l.join(', ')}` : 'todas as colunas à mostra'; };
export const CABECALHOS: Record<string, string> = { id: 'ID', nome: 'Conteúdo', cliente: 'Cliente', formato: 'Formato', status: 'Status', captacao: 'Captação', arquivo: 'Arquivo', prazo_iso: 'Prazo', veiculacao_iso: 'Veiculação', responsavel: 'Quem', prioridade: 'Prioridade', cadastrado_por: 'Cadastrou', criado_em: 'Quando' };
export const cabecalhoDe = (campo: string, quadro: Quadro = 'conteudo') => (campo === 'veiculacao_iso' ? nomeDaData(campo, quadro) : campo === 'nome' && quadro === 'solicitacao' ? 'Demanda' : CABECALHOS[campo]);
export const dicaDaOrdem = (campo: string, o: Ordem, quadro: Quadro = 'conteudo') => `Ordenar por ${cabecalhoDe(campo, quadro)} (${o.campo === campo && !o.desc ? 'maior para menor' : 'menor para maior'})`;
// O conteúdo na linha: com " - ", a parte antes em negrito e o resto depois.
export const partesDoNome = (nome: string): [string, string] => { const i = nome.indexOf(' - '); return i < 0 ? [nome, ''] : [nome.slice(0, i), nome.slice(i + 3)]; };
export const quandoCadastrou = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}${iso.length >= 16 ? ` ${iso.slice(11, 16)}` : ''}` : '');

// A coluna Arquivo (pv2ArqCelula e pv2ArqEnviar, vybe-gestor.js:2972): a miniatura do último arquivo da peça, o "+" de
// enviar (ou soltar o arquivo na célula) e a contagem enquanto envia. Vai para a pasta do cliente no Drive.
export type ArquivoDaLinha = { thumb?: string | null; abrir?: string | null; nome?: string; total?: number } | null;
export const ARQUIVOS_POR_PEDIDO = 300;
export const dicaDoArquivo = (a: NonNullable<ArquivoDaLinha>) => { const q = Number(a.total) || 1; return `${a.nome || 'arquivo'}${q > 1 ? ` · ${q} arquivos` : ''} · ${a.thumb ? 'abrir no Drive' : 'sem prévia. Abrir a peça.'}`; };
export const DICA_DE_ENVIAR = 'Enviar arquivo (ou arraste para cá). Vai para a pasta do cliente no Drive.';
export const DICA_DA_COLUNA = 'Clique no + ou arraste o arquivo para a linha. Vai para a pasta do cliente no Drive.';
export const andamentoDoEnvio = (i: number, total: number, pct?: number) => { const de = total > 1 ? `${i + 1}/${total}` : ''; return pct != null && pct < 100 ? `${de ? `${de} · ` : ''}${pct}%` : de || '…'; };
export const avisoDoEnvio = (foram: string[]) => (foram.length === 1 ? `✓ ${foram[0]} guardado na pasta do cliente no Drive` : `✓ ${foram.length} arquivos guardados na pasta do cliente no Drive`);
export const avisoDaFalhaDoEnvio = (falhas: { nome: string; motivo: string }[]) => `Não foi possível enviar: ${falhas.map((f) => `${f.nome}: ${f.motivo}`).join(' · ')}`;

// Textos.
export const linhaDoTopo = (total: number, comPecas: number, solicitacoes = 0) => `conteúdos por grupo · ${total} ${pl(total, 'peça', 'peças')} · ${comPecas} ${pl(comPecas, 'grupo com peças', 'grupos com peças')}${solicitacoes ? ` · ${contaDoGrupo(solicitacoes, 'solicitacao')}` : ''}`;
export const contaDoGrupo = (q: number, quadro: Quadro = 'conteudo') => `${q} ${quadro === 'solicitacao' ? pl(q, 'demanda', 'demandas') : pl(q, 'peça', 'peças')}`;
export function vazio(o: { doGrupo: number; busca: string; filtrando: boolean; recorte: Recorte; status: string; quadro?: Quadro }): [string, string?] {
  if (o.quadro === 'solicitacao') return [String(vazio({ ...o, quadro: 'conteudo' })[0]).replace(/peças/g, 'demandas').replace(/peça/g, 'demanda'), vazio({ ...o, quadro: 'conteudo' })[1]];
  if (o.status) return [`Nenhuma peça em ${o.status} neste recorte.`];
  if (o.recorte === 'sem') return ['Todas as peças deste grupo têm responsável.'];
  if (o.recorte === 'vencidas') return ['Nenhuma peça vencida neste grupo.'];
  if (o.busca.trim()) return ['A busca não encontrou nada aqui.'];
  if (o.filtrando) return ['Os filtros não acharam nada aqui.'];
  return ['Nenhuma peça neste grupo.', 'Use o + para cadastrar a primeira.'];
}
export const peDaTabela = (aVista: number, recorte: number) => `${aVista} de ${recorte} na lista`;
export const mostrarMais = (faltam: number) => (faltam === 1 ? 'Mostrar a outra' : `Mostrar as outras ${faltam}`);
export const marcarOuDesmarcar = (todasMarcadas: boolean, q: number, filtrando: boolean, quadro: Quadro = 'conteudo') => `${todasMarcadas ? 'Desmarcar' : 'Marcar'} ${q === 1 ? (quadro === 'solicitacao' ? 'a demanda' : 'a peça') : `as ${q}`} · ${filtrando ? 'deste filtro' : 'do grupo'}`;

// Exportar (pv2GruposExportar, :2955): CSV com ";", BOM, o recorte inteiro.
export function csv(itens: Peca[], quadro: Quadro = 'conteudo'): string {
  const cel = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return '﻿' + [['ID', cabecalhoDe('nome', quadro), 'Cliente', 'Formato', 'Status', 'Prazo', nomeDaData('veiculacao_iso', quadro), 'Responsável'].map(cel).join(';'),
    ...itens.map((d) => [d.id, d.nome, d.clientes.join(', '), d.formato, d.status, d.prazo_iso, d.veiculacao_iso, d.responsaveis.join(', ')].map(cel).join(';'))].join('\r\n');
}
export const nomeDoArquivo = (grupo: string) => `${String(grupo || 'grupo').toLowerCase().replace(/[^a-z0-9à-ú]+/gi, '-')}.csv`;

// §11.2 Preferências: a mesma chave e o mesmo formato do sistema atual (só entram as chaves diferentes do padrão).
export const chaveDasPreferencias = (pessoaId: string | number | undefined) => `vybe_grupos_producao:${pessoaId || 'todos'}`;
export const CHAVE_DA_VISTA = 'vybe_visao_grupos';
// A vista Mês aberta também reabre na próxima visita (vybe_agenda_aberta).
export const CHAVE_DO_MES = 'vybe_agenda_aberta';
export type Preferencias = { filtros: Filtros; ordem: Ordem; colunas: Colunas };
export const PREFERENCIAS_PADRAO: Preferencias = { filtros: FILTROS_PADRAO, ordem: ORDEM_PADRAO, colunas: COLUNAS_PADRAO };
const lista = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
export function lerPreferencias(cru: string | null): Preferencias {
  try {
    const p = JSON.parse(cru || 'null'); if (!p || typeof p !== 'object') return PREFERENCIAS_PADRAO;
    const d = p.data && typeof p.data === 'object' ? p.data : {};
    return {
      filtros: { ...FILTROS_PADRAO, clientes: lista(p.clientes), formatos: lista(p.formatos), captacoes: lista(p.captacoes), pessoas: lista(p.pessoas), carteira: p.carteira === 'vinicius' || p.carteira === 'ewerton' ? p.carteira : 'all',
        data: { campo: d.campo === 'prazo_iso' ? 'prazo_iso' : 'veiculacao_iso', recorte: RECORTES_DE_DATA.some(([k]) => k === d.recorte) ? d.recorte : '', de: isoOk(d.de), ate: isoOk(d.ate) } },
      ordem: p.ordem && Object.hasOwn(CABECALHOS, p.ordem.campo) ? { campo: String(p.ordem.campo), desc: Boolean(p.ordem.desc) } : ORDEM_PADRAO,
      colunas: { captacao: !p.semCaptacao, bruto: !p.semBruto, arquivo: !p.semArquivo, formato: Boolean(p.comFormato), id: Boolean(p.comId), extras: false },
    };
  } catch { return PREFERENCIAS_PADRAO; }
}
export function guardarPreferencias(p: Preferencias): string {
  const f = p.filtros, o: Record<string, unknown> = { clientes: f.clientes, ordem: p.ordem };
  if (!p.colunas.captacao) o.semCaptacao = true; if (!p.colunas.bruto) o.semBruto = true; if (p.colunas.id) o.comId = true; if (p.colunas.formato) o.comFormato = true; if (!p.colunas.arquivo) o.semArquivo = true;
  if (f.formatos.length) o.formatos = f.formatos; if (f.captacoes.length) o.captacoes = f.captacoes;
  if (f.data.recorte || f.data.campo !== 'veiculacao_iso') o.data = f.data;
  if (f.pessoas.length) o.pessoas = f.pessoas; if (f.carteira !== 'all') o.carteira = f.carteira;
  return JSON.stringify(o);
}

// §4 O lote de peças: Prazo ou Veiculação em lote bloqueia quando alguma ficaria com o prazo depois da veiculação.
// ACIDENTE CORRIGIDO (§13.14): o aviso dizia "demandas" para peças.
export function bloqueioDoLote(itens: Peca[], campo: 'prazo' | 'veiculacao', data: string): string {
  const q = itens.filter((d) => { const prazo = campo === 'prazo' ? data : d.prazo_iso, veic = campo === 'veiculacao' ? data : d.veiculacao_iso; return Boolean(prazo && veic && prazo > veic); }).length;
  return q ? `Lote bloqueado: ${q} ${pl(q, 'peça ficaria', 'peças ficariam')} com o prazo depois da veiculação.` : '';
}
