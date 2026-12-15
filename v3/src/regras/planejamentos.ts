// PLANEJAMENTOS, a lista da carteira (inventário v3/inventario/planejamentos.md §1 a §4, §6.1, §6.9, §6.10, §7): um
// posto por cliente ativo com o planejamento mais novo dele; filtros de mês, ficha, busca e situação; os grupos
// "Agora", "Andando" e "Falta"; a trilha de cinco etapas; o cartão do Augusto e o mês em números. As regras de
// vybe-mundo-planejamentos.js. Módulo puro.
import { QUADROS, chaveDe, destino, type Destino } from './cadastro.ts';

export type Estado = 'revisar' | 'enviado' | 'ajustes' | 'aprovado' | 'cadastrado';
export type ItemDeAlerta = { ref?: string; quadro?: string; titulo?: string; status?: string; prazo?: string; motivo?: string };
export type Alertas = { sem_info?: ItemDeAlerta[]; atrasadas?: ItemDeAlerta[]; aprovar?: ItemDeAlerta[]; total?: number; sem_info_total?: number; atrasadas_total?: number; aprovar_total?: number };
export type Revisao = { total?: number | null; head_ok?: number; head_ajustar?: number; cliente_aprovadas?: number; cliente_ajustes?: number };
export type Plano = { id: string; cliente_id?: string; mes: string; estado: Estado | string; versao?: number; revisao?: Revisao };
export type Posto = { cliente_id: string; cliente: string; segmento?: string | null; meu?: boolean; planejamento: Plano | null; alertas?: Alertas | null };
export type Doc = { id: string | number; cliente_id?: string; mes?: string; nome: string; url: string; tipo?: 'link' | 'arquivo'; criado_em?: string; autor?: string | null };

const pl = (n: number, um: string, varios: string) => (n === 1 ? um : varios);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const semAcento = (s: string) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const nomeDoMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1] || '';
export const mesComAno = (mes: string) => `${maiuscula(nomeDoMes(mes))} de ${mes.slice(0, 4)}`;
export const mesCurto = (mes: string) => nomeDoMes(mes).slice(0, 3);
export const somarMes = (mes: string, q: number) => { const [a, m] = mes.split('-').map(Number), x = new Date(a, m - 1 + q, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };

// ESTADOS (ONDE, :236): o nome, o tom do ponto e quantos tracinhos da trilha de cinco já estão feitos.
// ACIDENTE CORRIGIDO (1): "Rascunho" / "Escrito" era um estado que só existia na tela; o servidor nunca manda.
export const ONDE: Record<Estado, { nome: string; tom: string; feitos: number; peso: number }> = {
  ajustes: { nome: 'Ajustes pedidos', tom: 'perigo', feitos: 3, peso: 0 }, revisar: { nome: 'Para revisar', tom: 'acao', feitos: 1, peso: 1 },
  aprovado: { nome: 'Aprovado', tom: 'pronto', feitos: 4, peso: 3 }, enviado: { nome: 'Com o cliente', tom: 'agente', feitos: 2, peso: 4 }, cadastrado: { nome: 'Peças cadastradas', tom: 'pronto', feitos: 4, peso: 5 },
};
export const SITUACOES: Estado[] = ['revisar', 'ajustes', 'aprovado', 'enviado', 'cadastrado'];
const ETAPAS_DA_TRILHA = ['Escrito', 'Para revisar', 'Com o cliente', 'Ajustes pedidos', 'Aprovado'];
export const ondeDe = (estado: string) => ONDE[estado as Estado] || { nome: estado || 'Sem estado', tom: '', feitos: 0, peso: 8 };
export const trilha = (estado: string) => { const o = ondeDe(estado); return { feitos: o.feitos, tom: o.tom, fala: `Etapa ${Math.min(5, o.feitos + 1)} de 5: ${ETAPAS_DA_TRILHA[Math.min(4, o.feitos)]}` }; };
export const pedeAcao = (p: Plano | null) => p?.estado === 'revisar' || p?.estado === 'ajustes';
// As etapas da linha aberta (etapasHtml, :114).
export function etapas(p: Plano): { nome: string; feita: boolean; daVez: boolean }[] {
  const nomes = ['Escrito', 'Revisado', 'Enviado ao cliente', ...(p.estado === 'ajustes' ? [`Ajustes da versão ${p.versao || 1}`] : []), 'Aprovado pelo cliente'];
  const feitas = ({ revisar: 1, enviado: 3, ajustes: 3, aprovado: 9, cadastrado: 9 } as Record<string, number>)[p.estado] ?? 0;
  return nomes.map((nome, i) => ({ nome, feita: i < feitas, daVez: i === feitas }));
}

// O MÊS: os que têm planejamento, mais o corrente e o próximo. Abre no mais novo que tem planejamento.
export const mesDe = (p: Plano | null) => (p ? String(p.mes).slice(0, 7) : '');
export function meses(postos: Posto[], hoje: string): string[] { const atual = hoje.slice(0, 7); return [...new Set([...postos.map((x) => mesDe(x.planejamento)).filter(Boolean), atual, somarMes(atual, 1)])].sort(); }
export function mesInicial(postos: Posto[], hoje: string): string { const com = postos.map((x) => mesDe(x.planejamento)).filter(Boolean).sort(), todos = meses(postos, hoje); return com.length ? com[com.length - 1] : todos[todos.length - 1]; }
// O servidor manda só o planejamento mais novo de cada cliente: no mês escolhido, o de outro mês não conta.
// ACIDENTE CONHECIDO (3): num mês anterior o cliente pode aparecer "sem planejamento" tendo um mais antigo; por isso
// a linha diz "sem planejamento à vista" e o "Criar" avisa do risco (o servidor recusa com 409 se já existir).
export const noMes = (postos: Posto[], mes: string): Posto[] => postos.map((x) => (mesDe(x.planejamento) === mes ? x : { ...x, planejamento: null, alertas: null }));
export const temMaisNovo = (original: Posto | undefined, mes: string) => Boolean(original?.planejamento && mesDe(original.planejamento) > mes);

// FILTROS (filtrar, :90): ficha, busca (cliente + segmento, sem acento) e situação.
export type Ficha = 'todos' | 'meus' | 'acao' | 'sem';
export const FICHAS: [Ficha, string][] = [['todos', 'Todos'], ['meus', 'Meus'], ['acao', 'Pedem ação'], ['sem', 'Sem planejamento']];
export type Filtros = { ficha: Ficha; busca: string; situacao: Estado | '' };
export function filtrar(doMes: Posto[], f: Filtros): Posto[] {
  const busca = semAcento(f.busca.trim());
  return doMes.filter((x) => (f.ficha === 'meus' ? Boolean(x.meu) : f.ficha === 'acao' ? pedeAcao(x.planejamento) : f.ficha === 'sem' ? !x.planejamento : true)
    && (!busca || semAcento(`${x.cliente} ${x.segmento || ''}`).includes(busca)) && (!f.situacao || x.planejamento?.estado === f.situacao));
}
export const contar = (doMes: Posto[]) => ({ todos: doMes.length, meus: doMes.filter((x) => x.meu).length, acao: doMes.filter((x) => pedeAcao(x.planejamento)).length, sem: doMes.filter((x) => !x.planejamento).length, com: doMes.filter((x) => x.planejamento).length });
export const ordenar = (l: Posto[]) => [...l].sort((a, b) => (a.planejamento ? ondeDe(a.planejamento.estado).peso : 9) - (b.planejamento ? ondeDe(b.planejamento.estado).peso : 9) || a.cliente.localeCompare(b.cliente, 'pt-BR'));
export type Grupo = { nome: 'Agora' | 'Andando' | 'Falta'; tom: '' | 'perigo' | 'alerta'; postos: Posto[] };
export function grupos(l: Posto[]): Grupo[] {
  const o = ordenar(l);
  return ([{ nome: 'Agora', tom: 'perigo', postos: o.filter((x) => pedeAcao(x.planejamento)) }, { nome: 'Andando', tom: '', postos: o.filter((x) => x.planejamento && !pedeAcao(x.planejamento)) }, { nome: 'Falta', tom: 'alerta', postos: o.filter((x) => !x.planejamento) }] as Grupo[]).filter((g) => g.postos.length);
}
export const vazioDoFiltro = (f: Filtros) => ({ titulo: 'Nada com esse filtro', texto: f.busca.trim() ? 'Confira a busca.' : 'Troque a ficha ou a situação.' });

// ALERTAS das peças de cada cliente. ACIDENTE CORRIGIDO (12): as contas somavam listas cortadas em 8; agora usam o total.
export const contasDoAlerta = (a?: Alertas | null) => ({ atrasadas: a?.atrasadas_total ?? a?.atrasadas?.length ?? 0, aprovar: a?.aprovar_total ?? a?.aprovar?.length ?? 0, semInfo: a?.sem_info_total ?? a?.sem_info?.length ?? 0 });
export function pilulas(a?: Alertas | null): { texto: string; tom: '' | 'perigo' }[] { const c = contasDoAlerta(a); return [c.atrasadas ? { texto: `${c.atrasadas} ${pl(c.atrasadas, 'atrasada', 'atrasadas')}`, tom: 'perigo' as const } : null, c.aprovar ? { texto: `${c.aprovar} aprovar`, tom: '' as const } : null, c.semInfo ? { texto: `${c.semInfo} sem info`, tom: '' as const } : null].filter((x): x is { texto: string; tom: '' | 'perigo' } => Boolean(x)); }
export function deOlho(doMes: Posto[]) { const s = doMes.reduce((t, x) => { const c = contasDoAlerta(x.alertas); return { aprovar: t.aprovar + c.aprovar, atrasadas: t.atrasadas + c.atrasadas, semInfo: t.semInfo + c.semInfo }; }, { aprovar: 0, atrasadas: 0, semInfo: 0 });
  return [{ texto: `${s.aprovar} ${pl(s.aprovar, 'peça para aprovar', 'peças para aprovar')}`, tom: '' }, { texto: `${s.atrasadas} ${pl(s.atrasadas, 'peça atrasada', 'peças atrasadas')}`, tom: s.atrasadas ? 'perigo' : '' }, { texto: `${s.semInfo} ${pl(s.semInfo, 'peça sem informação', 'peças sem informação')}`, tom: s.semInfo ? 'alerta' : '' }]; }

// TEXTOS da linha e do topo.
export const versao = (p: Plano) => `${mesCurto(mesDe(p))} · v${p.versao || 1}`;
export const pecasDe = (p: Plano) => (p.revisao?.total == null ? '' : `${p.revisao.total} ${pl(p.revisao.total, 'peça', 'peças')}`);
export function okDoHead(x: Posto) { const n = x.planejamento?.revisao?.total || 0, ok = x.planejamento?.revisao?.head_ok || 0; return { voce: Boolean(x.meu), conta: n > 0 ? `${ok}/${n}` : '', dica: n > 0 ? `${ok} de ${n} peças com o OK do head` : '', tudo: n > 0 && ok === n }; }
export function subtitulo(mes: string, c: ReturnType<typeof contar>, estado: 'pronto' | 'erro' | 'carregando'): string {
  if (estado === 'erro') return 'não foi possível buscar'; if (estado === 'carregando') return 'buscando os planejamentos';
  return `${nomeDoMes(mes)} de ${mes.slice(0, 4)} · ${c.com} de ${c.todos} ${pl(c.todos, 'cliente', 'clientes')} · ${c.acao ? `${c.acao} ${pl(c.acao, 'pede', 'pedem')} ação` : 'nada pedindo ação'}`;
}
export const cabecaDaFolha = (_mes: string, c: ReturnType<typeof contar>) => `· ${c.com} de ${c.todos} com planejamento`;

// A COLUNA: o cartão do Augusto (três casos) e o mês em números.
export function cartao(doMes: Posto[], mes: string) {
  const o = ordenar(doMes), prim = o.find((x) => pedeAcao(x.planejamento)), sem = o.filter((x) => !x.planejamento), rotulo = `Augusto · o que trava ${nomeDoMes(mes) || 'o mês'}`;
  if (prim?.planejamento) { const p = prim.planejamento, aj = p.estado === 'ajustes', c = contasDoAlerta(prim.alertas);
    const avisos = [c.atrasadas && `${c.atrasadas} ${pl(c.atrasadas, 'peça atrasada', 'peças atrasadas')}`, c.aprovar && `${c.aprovar} para aprovar`, c.semInfo && `${c.semInfo} sem informação`].filter(Boolean).join(' · ');
    return { caso: 'acao' as const, rotulo, frase: aj ? `${prim.cliente} pediu ajustes na versão ${p.versao || 1}` : `${prim.cliente} espera a revisão`, apoio: avisos ? `${avisos}.` : aj ? 'O cliente devolveu: ajuste e mande de novo.' : 'Revise peça a peça e mande ao cliente.',
      botao: `Abrir a versão ${p.versao || 1}`, segundo: aj ? 'Ver os ajustes' : 'Editar e revisar', posto: prim, sem: sem.length }; }
  if (sem.length) return { caso: 'sem' as const, rotulo, frase: `${sem.length} ${pl(sem.length, 'cliente', 'clientes')} sem planejamento${nomeDoMes(mes) ? ` de ${nomeDoMes(mes)}` : ''}`, apoio: 'Sem planejamento não há peça para cadastrar.', botao: sem.length === 1 ? 'Começar' : `Ver os ${sem.length}`, segundo: '', posto: sem[0], sem: sem.length };
  return { caso: 'emDia' as const, rotulo, frase: `Todos com planejamento${nomeDoMes(mes) ? ` de ${nomeDoMes(mes)}` : ''}`, apoio: 'Nada esperando revisão nem ajuste.', botao: '', segundo: '', posto: null, sem: 0 };
}
export function numerosDoMes(doMes: Posto[]): { estado: Estado; nome: string; n: number; total: number }[] {
  const n = (e: Estado) => doMes.filter((x) => x.planejamento?.estado === e).length;
  return ([['aprovado', 'Aprovados'], ['cadastrado', 'Peças cadastradas'], ['enviado', 'Com o cliente'], ['revisar', 'Para revisar'], ['ajustes', 'Ajustes pedidos']] as [Estado, string][])
    .map(([estado, nome]) => ({ estado, nome, n: n(estado), total: doMes.length })).filter((l) => l.estado !== 'cadastrado' || l.n > 0);
}
export const criarOQueFalta = (n: number) => (n === 1 ? 'Criar o que falta' : `Criar os ${n} que faltam`);
export const ONDE_APROVA = 'O cliente vê e responde a grade do mês no VybeHub. Aqui fica só o trabalho da equipe.';

// CRIAR (novoPlanejamento, vybe-planejamentos.js:66).
// ACIDENTE CORRIGIDO (4): o formulário sempre propunha o mês seguinte ao de hoje, ignorando o mês escolhido na lista.
export const TITULO_PADRAO = 'Planejamento de conteúdo';
export function conteudoColado(texto: string): { conteudo?: unknown; erro?: string } {
  const t = texto.trim(); if (!t) return {};
  try { const j = JSON.parse(t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')); return { conteudo: j && typeof j === 'object' && 'conteudo' in j ? (j as { conteudo: unknown }).conteudo : j }; }
  catch { return { erro: 'O conteúdo colado não é um JSON válido. Copie de novo a resposta do agente.' }; }
}
export const corpoDeCriar = (clienteId: string, mes: string, titulo: string, conteudo?: unknown) => ({ acao: 'criar', cliente_id: clienteId, mes, titulo: titulo.trim() || TITULO_PADRAO, ...(conteudo !== undefined ? { conteudo } : {}) });
// APAGAR (apagarPlanejamento, :339): arquiva; o mês fica livre.
// ACIDENTE CORRIGIDO (17): a confirmação exigia digitar "APAGAR" sem dizer; agora é uma pergunta com o botão vermelho.
export function perguntaDeApagar(cliente: string, p: Plano) {
  const extra = p.estado === 'enviado' || p.estado === 'ajustes' ? ' O link que o cliente recebeu deixa de abrir.' : p.estado === 'aprovado' ? ' O cliente já aprovou este planejamento.' : p.estado === 'cadastrado' ? ' As peças já cadastradas continuam na Produção.' : '';
  return { titulo: `Apagar o planejamento de ${cliente} de ${nomeDoMes(mesDe(p))}?`, texto: `Ele sai da lista e o mês fica livre para começar outro.${extra} Os documentos do mês ficam.`, confirmar: 'Apagar planejamento' };
}
export const corpoDeApagar = (id: string) => ({ acao: 'estado', id, estado: 'arquivado' });

// DOCUMENTOS DO MÊS (docsHtml, :260; §6.10): links e arquivos por cliente e mês, fora do planejamento.
export const TIPOS_DE_DOCUMENTO = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,image/png,image/jpeg,image/webp';
export const LIMITE_DO_DOCUMENTO = 3 * 1024 * 1024;
export const dicaDoClipe = (n: number) => (n ? `${n} ${pl(n, 'documento', 'documentos')} do mês` : 'Juntar documentos do mês');
export const dicaDoDoc = (d: Doc) => `${d.nome}${d.autor ? ` · por ${d.autor}` : ''}${d.tipo === 'arquivo' ? ' · no Drive' : ''}`;
export const semDocumentos = (mes: string) => `Nada guardado para ${nomeDoMes(mes)}. Doc de conteúdos, roteiros, briefing do cliente…`;
export const corpoDoLink = (clienteId: string, mes: string, url: string, nome: string) => ({ acao: 'documento_link', cliente_id: clienteId, mes, url: url.trim(), nome: nome.trim() });
export const corpoDoArquivo = (clienteId: string, mes: string, nome: string, mime: string, conteudo: string) => ({ acao: 'documento_arquivo', cliente_id: clienteId, mes, nome, mime, conteudo });
export const recusaDoArquivo = (a: { name: string; size: number }) => (a.size > LIMITE_DO_DOCUMENTO ? `${a.name}: acima de 3 MB. Suba no Drive e cole o link.` : '');
export const AVISOS = {
  semLink: 'Cole o link do documento.', linkGuardado: (nome: string) => `✓ ${nome} guardado no mês`, linkFalhou: (e: string) => `Não foi possível guardar o link: ${e}`,
  arquivoGuardado: (nome: string) => `✓ ${nome} guardado na pasta do cliente no Drive`, arquivosFalharam: (l: string[]) => `Não foi possível enviar: ${l.join(' · ')}`,
  tirado: (nome: string) => `${nome} saiu da lista do mês. O arquivo no Drive continua lá.`, tirarFalhou: (e: string) => `Não foi possível tirar: ${e}`,
  apagado: (cliente: string) => `Planejamento de ${cliente} apagado.`, apagarFalhou: (e: string) => `Não foi possível apagar: ${e}`, jaTemMaisNovo: (cliente: string, mes: string) => `${cliente} já tem um planejamento mais novo (${mes}). Se já existir um neste mês, o servidor recusa.`,
};

// A JANELA DO PLANEJAMENTO (vybe-planejamentos.js; inventário §5, §6, §9): o detalhe, as etapas com a frase e o
// placar, as ações de cada estado, o histórico e o cadastro das peças.
export type RevisaoDaPeca = { estado?: string; nota?: string; nome?: string; por?: string; em?: string } | null;
export type PecaDoPlano = { data?: string; prazo?: string; formato?: string; tema?: string; linha?: string; objetivo?: string; telas?: string[]; legenda?: string; referencia?: string; observacao?: string; conteudo_id?: string | number; ajuste_cliente?: string; assinatura?: string; revisao_cliente?: RevisaoDaPeca; revisao_head?: RevisaoDaPeca };
export type Evento = { tipo: string; texto?: string; versao?: number; em?: string; autor_externo?: string; autor?: string };
export type Detalhe = { id: string; cliente_id: string; cliente: string; cliente_email?: string; identidade?: { logo?: string; logo_drive?: string; tom?: string; nao_aprova?: boolean; cor?: string | null; cor_apoio?: string | null; fonte?: string | null } | null; mes: string; titulo?: string; estado: Estado | 'arquivado' | string; versao: number; origem?: string;
  drive_doc_id?: string | null; drive_pdf_id?: string | null; resposta_nome?: string | null; resposta_texto?: string | null; pode_editar?: boolean; revisao?: Revisao; conteudo?: { pecas?: PecaDoPlano[] }; eventos?: Evento[] };

export const ETAPAS_DA_JANELA = (estado: string) => { const atual = Math.max(0, ['revisar', 'enviado', 'aprovado', 'cadastrado'].indexOf(estado === 'ajustes' ? 'revisar' : estado)); return [estado === 'ajustes' ? 'Ajustar' : 'Revisar', 'Com o cliente', 'Aprovado', 'Cadastrado'].map((nome, i) => ({ nome, feita: i < atual, daVez: i === atual })); };
export const fraseDoEstado = (estado: string) => ({ revisar: 'Revise e mande para o cliente.', ajustes: 'O cliente pediu ajustes: corrija e mande de novo.', enviado: 'Esperando a resposta do cliente pelo link.', aprovado: 'Aprovado: cadastre as peças.', cadastrado: 'Peças cadastradas no painel.', arquivado: 'Planejamento apagado.' } as Record<string, string>)[estado] || '';
export function placar(estado: string, r?: Revisao): string[] {
  const n = r?.total || 0, l: string[] = []; if (!n) return l;
  if (estado === 'revisar' || estado === 'ajustes') l.push(`Sua revisão: ${r?.head_ok || 0} de ${n} OK${r?.head_ajustar ? ` · ${r.head_ajustar} para ajustar` : ''}`);
  const a = r?.cliente_aprovadas || 0, k = r?.cliente_ajustes || 0;
  if (['enviado', 'ajustes', 'aprovado'].includes(estado) && a + k > 0) l.push(`Cliente: ${a} ${pl(a, 'aprovada', 'aprovadas')}${k ? ` · ${k} com ajuste` : ''}${n - a - k > 0 ? ` · ${n - a - k} sem resposta` : ''}`);
  return l;
}
export const linkDoDrive = (d: Detalhe) => ({ doc: d.drive_doc_id ? `https://docs.google.com/document/d/${d.drive_doc_id}/edit` : '', pdf: d.drive_pdf_id ? `https://drive.google.com/file/d/${d.drive_pdf_id}/view` : '' });
export const SO_HEAD = 'Só o head do cliente e quem administra editam e mandam este planejamento.';
export const DICA_DA_REVISAO = 'Em cada peça: Peça OK, Ajustar ou Editar peça.';

// As ações de cada estado (pljAcoesHtml, :382). `principal` é o botão de destaque.
export type Acao = 'aprovar' | 'aprovar_cadastrar' | 'mandar' | 'reabrir' | 'link_novo' | 'ja_cadastrei' | 'cadastrar';
export function pecasPorCadastrar(d: Detalhe) { return (d.conteudo?.pecas || []).filter((p) => !p.conteudo_id); }
export function acoes(d: Detalhe): { id: Acao; texto: string; principal?: boolean }[] {
  if (!d.pode_editar) return [];
  const n = pecasPorCadastrar(d).length;
  if (d.estado === 'revisar' || d.estado === 'ajustes') return d.identidade?.nao_aprova ? [{ id: 'mandar', texto: 'Mandar para o cliente' }, { id: 'aprovar_cadastrar', texto: 'Aprovar e cadastrar →', principal: true }] : [{ id: 'aprovar', texto: 'Aprovar sem o cliente' }, { id: 'mandar', texto: 'Mandar para o cliente →', principal: true }];
  if (d.estado === 'enviado') return [{ id: 'reabrir', texto: 'Reabrir para editar' }, { id: 'link_novo', texto: 'Gerar um link novo', principal: true }];
  if (d.estado === 'aprovado') return [{ id: 'reabrir', texto: 'Reabrir para editar' }, { id: 'ja_cadastrei', texto: 'Já cadastrei à mão' }, { id: 'cadastrar', texto: `Cadastrar as ${n} ${pl(n, 'peça', 'peças')} →`, principal: true }];
  return [];
}
// O que falta de OK antes de mandar ou aprovar.
const falta = (r?: Revisao) => ({ ajustar: r?.head_ajustar || 0, semOk: Math.max(0, (r?.total || 0) - (r?.head_ok || 0) - (r?.head_ajustar || 0)) });
export function avisoAntesDeMandar(r?: Revisao): string { const f = falta(r); return f.ajustar ? `${f.ajustar} ${pl(f.ajustar, 'peça marcada', 'peças marcadas')} para ajustar. Dá para mandar assim mesmo.` : f.semOk ? `${f.semOk} ${pl(f.semOk, 'peça', 'peças')} sem o seu OK. Dá para mandar assim mesmo.` : ''; }
export function perguntaDeAprovar(d: Detalhe) { const f = falta(d.revisao);
  return { titulo: `Aprovar o planejamento de ${d.cliente} sem mandar ao cliente?`, texto: `${f.ajustar ? `${f.ajustar} ${pl(f.ajustar, 'peça está marcada', 'peças estão marcadas')} para ajustar. ` : f.semOk ? `${f.semOk} ${pl(f.semOk, 'peça está', 'peças estão')} sem o seu OK. ` : ''}Fica registrado no histórico como aprovado pelo head.`, confirmar: 'Aprovar' }; }
export const PERGUNTA_DE_REABRIR = { titulo: 'Reabrir o planejamento?', texto: 'O link que o cliente recebeu deixa de valer até você mandar de novo.', confirmar: 'Reabrir' };
export const corpos = {
  revisar: (id: string, dados: { assinatura?: string; estado?: string; nota?: string }) => ({ acao: 'revisar_peca', id, assinatura: dados.assinatura, estado: dados.estado, nota: dados.nota || '' }),
  enviar: (id: string, email: boolean) => ({ acao: 'enviar', id, email }), aprovar: (id: string, versao: number) => ({ acao: 'aprovar_head', id, versao }),
  estado: (id: string, estado: 'revisar' | 'cadastrado') => ({ acao: 'estado', id, estado }), comentar: (id: string, texto: string) => ({ acao: 'comentar', id, texto: texto.trim() }),
  cadastrar: (id: string, versao: number, destinos: Record<string, DestinoDoPlano>) => ({ acao: 'cadastrar', id, versao, destinos }),
};
export const textoDoWhatsapp = (mes: string, link: string, peloHub: boolean) => `Olá! O planejamento de conteúdo de ${nomeDoMes(mes)} de ${mes.slice(0, 4)} está ${peloHub ? 'no seu VybeHub' : 'pronto para você aprovar peça por peça'}: ${link}`;
export const NOTA_DO_LINK = 'Se você editar o planejamento, ele sai do cliente até você mandar de novo.';

// HISTÓRICO (pljHistoricoHtml, :688).
const EVENTOS: Record<string, string> = { publicado: 'Publicado pelo agente', nova_versao: 'Nova versão do agente', editado: 'Editado', enviado: 'Mandado para o cliente', aprovado: 'Aprovado', ajustes: 'Cliente pediu ajustes', cadastrado: 'Peças cadastradas', arquivado: 'Arquivado', comentario: 'Comentário', email: 'E-mail' };
export const nomeDoEvento = (tipo: string) => EVENTOS[tipo] || tipo;
export function linhaDoEvento(e: Evento): string { const d = e.em ? new Date(e.em) : null, quando = d && !Number.isNaN(d.getTime()) ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '';
  return [quando, e.autor || e.autor_externo || '', e.versao ? `versão ${e.versao}` : ''].filter(Boolean).join(' · '); }

// CADASTRAR AS PEÇAS (pljDestinos, :827; confirmarCadastroPlanejamento, :838). A regra de entrada é a do cadastro.
export const FORMATO_DO_PAINEL: Record<string, string> = { Card: 'Card', Carrossel: 'Carrossel', Reels: 'Reels', Fotografia: 'Fotografia', 'Vídeo': 'Vídeo', Stories: 'Story', Outro: 'Avulso' };
export type DestinoDoPlano = { grupo_id: string; grupo: string; status: string; statusRotulo: string; captacao: string; responsaveis: string[] };
export function destinosDoPlano(pecas: PecaDoPlano[]): Record<string, DestinoDoPlano> {
  const o: Record<string, DestinoDoPlano> = {};
  for (const f of new Set(pecas.map((p) => p.formato || 'Outro'))) { if (f === 'Outro' || !FORMATO_DO_PAINEL[f]) continue; const d: Destino = destino('producao', FORMATO_DO_PAINEL[f], true, f === 'Fotografia');
    o[f] = { grupo_id: d.grupo, grupo: d.grupoNome, status: chaveDe(d.status), statusRotulo: d.status, captacao: d.captacao ? 'Agendar Captação' : '', responsaveis: d.equipe }; }
  return o;
}
const dm = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : 'sem dia');
export function resumoDoCadastro(d: Detalhe, nomeDe: (id: string) => string) {
  const pecas = pecasPorCadastrar(d), destinos = destinosDoPlano(pecas), formatos = [...new Set(pecas.map((p) => p.formato || 'Outro'))];
  return { n: pecas.length, destinos, titulo: `Cadastrar ${pecas.length} ${pl(pecas.length, 'peça', 'peças')}`,
    texto: [`Cada peça vira uma demanda de ${d.cliente}, com o tema no título, a legenda ou roteiro no briefing e o dia como veiculação. O prazo é o Prazo de Ouro (7 dias antes); se já passou, fica para hoje, nunca a menos de 2 dias da veiculação.`, 'Entram todas de uma vez: se alguma falhar, nenhuma é criada. Depois o planejamento fica como Cadastrado.'],
    linhas: formatos.map((f) => { const doFormato = pecas.filter((p) => (p.formato || 'Outro') === f), x = destinos[f], nomes = (x?.responsaveis || []).map((id) => nomeDe(id).split(' ')[0]).filter(Boolean);
      return { formato: `${doFormato.length} ${FORMATO_DO_PAINEL[f] || 'Avulso'}`, status: x ? x.statusRotulo : 'Nova demanda', captacao: x?.captacao || '', destino: x ? x.grupo || 'Produção' : QUADROS.demandas.nome.replace('Solicitação', 'Solicitações'),
        quem: !x ? 'Sem responsável: quem faz a triagem distribui.' : !x.responsaveis.length ? 'Fila de Produção, para a captação.' : x.responsaveis.length > 1 ? `Uma por pessoa da equipe (${nomes.join(', ') || `${x.responsaveis.length} pessoas`}), para quem tem menos peças até a veiculação (no empate, quem mais fez peças de ${d.cliente}).` : `Vai para ${nomes[0] || 'a pessoa da regra'}.`,
        dias: doFormato.map((p) => dm(p.data)).join(' · ') }; }) };
}
export const avisoDoCadastro = (n: number, cliente: string) => `${n} ${pl(n, 'demanda criada', 'demandas criadas')} para ${cliente}.`;
export function demandasCriadas(d: Detalhe) { const l = (d.conteudo?.pecas || []).filter((p) => p.conteudo_id);
  return { titulo: l.length ? `${l.length} ${pl(l.length, 'demanda criada', 'demandas criadas')} a partir deste planejamento` : '', itens: l.map((p) => ({ id: `vybe:${p.conteudo_id}`, nome: `${FORMATO_DO_PAINEL[p.formato || 'Outro'] || 'Avulso'} - ${p.tema || 'Sem tema'}`, quando: `veicula ${dm(p.data)}` })) }; }

// O RASCUNHO da janela (pljSalvarPecaDoDocumento e salvarPlanejamento, vybe-planejamentos.js:320 e :653): editar uma
// peça ou as datas dela pelo documento muda só o rascunho; "Salvar alterações" grava a versão nova e, depois, as
// revisões do head que ficaram pendentes.
export type PecaNoRascunho = PecaDoPlano & { _ok_head?: boolean; _revisao_head_pendente?: { estado: string; nota: string } | null };
export type Conteudo = { pecas?: PecaNoRascunho[] } & Record<string, unknown>;
export function validarDatasDaPeca(p: PecaDoPlano): string {
  for (const [nome, valor] of [['veiculação', p.data], ['prazo', p.prazo]] as const) {
    if (!valor) continue; const ok = /^\d{4}-\d{2}-\d{2}$/.test(valor), dt = ok ? new Date(`${valor}T12:00:00Z`) : null;
    if (!dt || Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== valor) return `Informe uma data válida para ${nome} da peça "${String(p.tema || '').trim().slice(0, 80)}".`;
  }
  return p.prazo && p.data && p.prazo > p.data ? 'O prazo da peça não pode ser depois da veiculação.' : '';
}
// Editar a peça inteira deixa a peça com o OK do head; mudar só as datas tira a revisão.
export function editarNoRascunho(base: Conteudo, indice: unknown, peca: PecaDoPlano, soDatas: boolean): { conteudo?: Conteudo; erro?: string } {
  if (!Number.isInteger(indice) || (indice as number) < 0 || !base.pecas?.[indice as number]) return { erro: 'Peça não encontrada. Recarregue o planejamento.' };
  const atual: PecaNoRascunho = { ...base.pecas[indice as number], ...peca }; if (!atual.prazo) delete atual.prazo;
  const erro = validarDatasDaPeca(atual); if (erro) return { erro };
  delete atual._revisao_head_pendente;
  if (soDatas) { delete atual.revisao_head; delete atual._ok_head; } else { atual.revisao_head = { estado: 'ok', nota: '' }; atual._ok_head = true; }
  return { conteudo: { ...base, pecas: base.pecas.map((p, i) => (i === indice ? atual : p)) } };
}
// A peça mudou no rascunho e ainda não foi salva? Então a revisão dela fica no rascunho e vai no próximo Salvar.
export const mudouNoRascunho = (rasc?: PecaDoPlano, orig?: PecaDoPlano) => Boolean(rasc && (!orig || rasc.data !== orig.data || (rasc.prazo || '') !== (orig.prazo || '') || rasc.tema !== orig.tema || rasc.legenda !== orig.legenda || rasc.formato !== orig.formato));
export function revisarNoRascunho(base: Conteudo, i: number, estado: string, nota: string): Conteudo {
  return { ...base, pecas: (base.pecas || []).map((p, k) => { if (k !== i) return p; const x: PecaNoRascunho = { ...p, revisao_head: estado === 'limpar' ? null : { estado, nota }, _revisao_head_pendente: estado === 'limpar' ? null : { estado, nota } }; delete x._ok_head; return x; }) };
}
export const acharNoRascunho = (pecas: PecaDoPlano[] | undefined, indice: unknown, assinatura?: string) => (Number.isInteger(indice) ? (indice as number) : (pecas || []).findIndex((x) => x.assinatura === assinatura));
export const resumoDoRascunho = (pecas: PecaDoPlano[] = []): Revisao => ({ total: pecas.length, head_ok: pecas.filter((p) => p.revisao_head?.estado === 'ok').length, head_ajustar: pecas.filter((p) => p.revisao_head?.estado === 'ajustar').length,
  cliente_aprovadas: pecas.filter((p) => p.revisao_cliente?.estado === 'aprovada').length, cliente_ajustes: pecas.filter((p) => p.revisao_cliente?.estado === 'ajuste').length });
// As revisões a regravar depois de salvar: pela posição na ordem por data (o servidor ordena as peças assim).
// ACIDENTE CONHECIDO (13): o servidor descarta peça sem data e sem tema, e aí a posição desanda; por isso só vale a
// posição quando a quantidade de peças salvas é a mesma do rascunho.
export function revisoesPendentes(pecas: PecaNoRascunho[] = []): { posicao: number; estado: string; nota: string }[] {
  return [...pecas].sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999')).map((x, posicao) => ({ posicao, rev: x._revisao_head_pendente || (x._ok_head ? { estado: 'ok', nota: '' } : null) })).filter((x) => x.rev).map((x) => ({ posicao: x.posicao, estado: x.rev!.estado, nota: x.rev!.nota || '' }));
}
export const corpoDeSalvar = (d: Pick<Detalhe, 'id' | 'versao' | 'titulo'>, conteudo: Conteudo) => ({ acao: 'editar', id: d.id, versao: d.versao, titulo: d.titulo, conteudo });
export const PERGUNTA_DE_SALVAR_ENVIADO = { titulo: 'O planejamento está com o cliente.', texto: 'Salvar tira dele até você mandar de novo. Salvar?', confirmar: 'Salvar' };
export const avisoDeSalvo = (estadoAntes: string) => (estadoAntes === 'enviado' ? 'Salvo. O link antigo deixou de valer; mande de novo quando quiser.' : 'Planejamento salvo.');
export const SAIR_SEM_SALVAR = { titulo: 'Sair sem salvar as alterações?', texto: 'O que você mudou nas peças deste planejamento vai ser descartado.', confirmar: 'Sair sem salvar' };

// O EDITOR DO MÊS (pljEditorHtml, vybe-planejamentos.js:412-612; inventário §5.3): a lista à esquerda (as quatro partes
// do planejamento e as peças, com os filtros) e o detalhe à direita. Cada mudança vai para o rascunho.
export type Linha = { titulo?: string; texto?: string };
export type DataDoMes = { data?: string; nome?: string; texto?: string };
export type ConteudoDoMes = Conteudo & { resumo?: string; observacoes?: string; linhas?: Linha[]; datas?: DataDoMes[] };
export const FORMATOS_DO_PLANO = ['Card', 'Carrossel', 'Reels', 'Fotografia', 'Vídeo', 'Stories', 'Outro'];
export const COR_DO_FORMATO: Record<string, string> = { Card: '#d9534f', Carrossel: '#c98a12', Reels: '#7b4bd6', Fotografia: '#2f8f5b', 'Vídeo': '#2c6fb3', Stories: '#d1497a', Outro: '#6b7280' };
export const PARTES = [['mes', 'Visão do mês', 'O que o cliente lê primeiro no documento.'], ['linhas', 'Linhas de conteúdo', 'Os assuntos do mês. As peças escolhem uma delas.'], ['datas', 'Datas do mês', 'Feriados e datas que orientam o mês.'], ['obs', 'Para combinar', 'O que precisa ser combinado com o cliente: fotos, gravação, preços.']] as const;
export type Parte = (typeof PARTES)[number][0];
export const semNumero = (t?: string) => String(t || '').replace(/^\s*\d{1,2}\s*[·.\-–:)]\s*/, '');
export const pedidoDaPeca = (x: PecaDoPlano) => (x.revisao_cliente?.estado === 'ajuste' ? String(x.revisao_cliente.nota || '') : !x.revisao_cliente && x.ajuste_cliente ? String(x.ajuste_cliente) : '');
export const situacaoDaPeca = (x: PecaDoPlano): '' | 'ruim' | 'bom' => (x.revisao_cliente?.estado === 'ajuste' || x.revisao_head?.estado === 'ajustar' ? 'ruim' : x.revisao_cliente?.estado === 'aprovada' || x.revisao_head?.estado === 'ok' ? 'bom' : '');
export type FiltroDePecas = 'todas' | 'pedido' | 'sem-ok';
export const passaNoFiltro = (x: PecaDoPlano, f: FiltroDePecas) => f === 'todas' || (f === 'pedido' && (situacaoDaPeca(x) === 'ruim' || Boolean(pedidoDaPeca(x)))) || (f === 'sem-ok' && !x.revisao_head);
export const contasDoFiltro = (pecas: PecaDoPlano[] = []) => ({ todas: pecas.length, pedido: pecas.filter((x) => passaNoFiltro(x, 'pedido')).length, 'sem-ok': pecas.filter((x) => !x.revisao_head).length });
export const linhaDaPeca = (x: PecaDoPlano, i: number) => ({ n: String(i + 1).padStart(2, '0'), tema: semNumero(x.tema) || 'Sem tema', sub: `${x.formato || 'Card'} · ${x.data ? `${x.data.slice(8, 10)}/${x.data.slice(5, 7)}` : 'sem dia'}`, pedido: pedidoDaPeca(x), situacao: situacaoDaPeca(x), cor: COR_DO_FORMATO[x.formato || 'Card'] || '#6b7280' });
export const telasDe = (x: PecaDoPlano): string[] => (Array.isArray(x.telas) ? x.telas : String(x.telas || '').split('\n').filter(Boolean));
export const temTelas = (x: PecaDoPlano) => ['Card', 'Carrossel', 'Stories', 'Outro'].includes(x.formato || 'Card') || telasDe(x).length > 0;
export const ehRoteiro = (x: PecaDoPlano) => ['Reels', 'Vídeo'].includes(x.formato || '');
export function situacaoPorExtenso(x: PecaDoPlano): { texto: string; nota: string; tom: 'ruim' | 'bom' }[] {
  const l: { texto: string; nota: string; tom: 'ruim' | 'bom' }[] = [], c = x.revisao_cliente, h = x.revisao_head;
  if (c?.estado) l.push({ texto: `${c.estado === 'aprovada' ? 'Cliente aprovou' : 'Cliente pediu ajuste'}${c.nome ? ` · ${c.nome}` : ''}`, nota: c.nota || '', tom: c.estado === 'aprovada' ? 'bom' : 'ruim' });
  if (h?.estado) l.push({ texto: `${h.estado === 'ok' ? 'OK na revisão' : 'Ajustar'}${h.por ? ` · ${h.por}` : ''}`, nota: h.nota || '', tom: h.estado === 'ok' ? 'bom' : 'ruim' });
  return l;
}
// As mudanças do editor, sempre devolvendo um conteúdo novo.
const comPecas = (c: ConteudoDoMes, pecas: PecaNoRascunho[]): ConteudoDoMes => ({ ...c, pecas });
export const edicao = {
  campo: (c: ConteudoDoMes, chave: 'resumo' | 'observacoes', valor: string): ConteudoDoMes => ({ ...c, [chave]: valor }),
  peca: (c: ConteudoDoMes, i: number, mudanca: Partial<PecaDoPlano>): ConteudoDoMes => comPecas(c, (c.pecas || []).map((p, k) => { if (k !== i) return p; const x = { ...p, ...mudanca }; if ('prazo' in mudanca && !mudanca.prazo) delete x.prazo; return x; })),
  novaPeca: (c: ConteudoDoMes, mes: string): ConteudoDoMes => comPecas(c, [...(c.pecas || []), { data: /^\d{4}-\d{2}-\d{2}$/.test(mes) ? mes : `${mes.slice(0, 7)}-01`, formato: 'Card', tema: '', linha: '', objetivo: '', telas: [], legenda: '', referencia: '', observacao: '' }]),
  duplicar: (c: ConteudoDoMes, i: number): ConteudoDoMes => { const { assinatura: _a, revisao_head: _h, revisao_cliente: _c, conteudo_id: _i, ajuste_cliente: _j, _ok_head: _o, _revisao_head_pendente: _p, ...copia } = (c.pecas || [])[i] || {}; const pecas = [...(c.pecas || [])]; pecas.splice(i + 1, 0, JSON.parse(JSON.stringify(copia))); return comPecas(c, pecas); },
  tirarPeca: (c: ConteudoDoMes, i: number): ConteudoDoMes => comPecas(c, (c.pecas || []).filter((_, k) => k !== i)),
  tela: (c: ConteudoDoMes, i: number, k: number, mov: -1 | 0 | 1 | 'nova' | { texto: string }): ConteudoDoMes => { const telas = [...telasDe((c.pecas || [])[i] || {})];
    if (mov === 'nova') telas.push(''); else if (mov === 0) telas.splice(k, 1); else if (typeof mov === 'object') telas[k] = mov.texto; else if (telas[k + mov] !== undefined) [telas[k], telas[k + mov]] = [telas[k + mov], telas[k]];
    return edicao.peca(c, i, { telas }); },
  linha: (c: ConteudoDoMes, i: number, mudanca: Linha): ConteudoDoMes => ({ ...c, linhas: (c.linhas || []).map((l, k) => (k === i ? { ...l, ...mudanca } : l)) }),
  novaLinha: (c: ConteudoDoMes): ConteudoDoMes => ({ ...c, linhas: [...(c.linhas || []), { titulo: '', texto: '' }] }), tirarLinha: (c: ConteudoDoMes, i: number): ConteudoDoMes => ({ ...c, linhas: (c.linhas || []).filter((_, k) => k !== i) }),
  data: (c: ConteudoDoMes, i: number, mudanca: DataDoMes): ConteudoDoMes => ({ ...c, datas: (c.datas || []).map((l, k) => (k === i ? { ...l, ...mudanca } : l)) }),
  novaData: (c: ConteudoDoMes): ConteudoDoMes => ({ ...c, datas: [...(c.datas || []), { data: '', nome: '', texto: '' }] }), tirarData: (c: ConteudoDoMes, i: number): ConteudoDoMes => ({ ...c, datas: (c.datas || []).filter((_, k) => k !== i) }),
};
export const depoisDeTirar = (i: number, restam: number): string => (restam ? `peca:${Math.min(i, restam - 1)}` : 'mes');
export const perguntaDeTirar = (oQue: 'peca' | 'linha' | 'data', i: number) => ({ titulo: `Tirar ${oQue === 'peca' ? `a peça ${String(i + 1).padStart(2, '0')}` : oQue === 'linha' ? 'esta linha' : 'esta data'}?`, texto: 'Só vale depois de salvar.', confirmar: 'Tirar' });
export const cabecaDaPeca = (x: PecaDoPlano) => { const d = x.data && /^\d{4}-\d{2}-\d{2}$/.test(x.data) ? new Date(`${x.data}T12:00:00`) : null; return { titulo: semNumero(x.tema) || 'Peça sem tema', sub: `${x.formato || 'Card'} · ${d ? d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }) : 'sem dia'}` }; };
export const origemDoPlano = (d: Pick<Detalhe, 'versao' | 'origem'>) => `versão ${d.versao} · ${d.origem === 'agente' ? 'publicado pelo agente' : 'feito no painel'}`;

// A MARCA DO CLIENTE (inventário §5.5 e §6.8).
// ACIDENTE CORRIGIDO (15): a tela não mandava cor, cor de apoio nem fonte, e o servidor as apagava a cada salvar;
// agora elas voltam como estavam.
export type Identidade = { logo?: string; logo_drive?: string; tom?: string; nao_aprova?: boolean; cor?: string | null; cor_apoio?: string | null; fonte?: string | null };
export const logoValido = (v: string) => /^https:\/\/\S{4,500}$/.test(v);
export const corpoDaMarca = (d: Pick<Detalhe, 'cliente_id' | 'identidade'>, m: { logo: string; logo_drive: string; tom: string; nao_aprova: boolean }) => { const i = (d.identidade || {}) as Identidade;
  return { acao: 'identidade', cliente_id: d.cliente_id, logo: m.logo.trim(), logo_drive: m.logo_drive, tom: m.tom, nao_aprova: m.nao_aprova, cor: i.cor ?? null, cor_apoio: i.cor_apoio ?? null, fonte: i.fonte ?? null }; };
export const TEXTOS_DA_MARCA = { intro: 'O documento tem o visual da Vybe para todos os clientes. Daqui entra o logo do cliente, ao lado do logo da Vybe na capa, e o tom de voz que o agente segue.',
  semLogo: 'Sem logo: a capa mostra o nome do cliente.', naoAbriu: 'Não deu para abrir essa imagem.', semLogosNoDrive: 'Nenhuma imagem com "logo" e o nome do cliente no Drive. Cole o endereço de uma imagem acima.',
  naoAprova: 'O head aprova direto e o botão principal vira "Aprovar e cadastrar". Mandar ao cliente continua possível.', logoEscolhido: 'Logo escolhido. A capa já sai com ele.', salvo: 'Salvo. O documento já sai com o logo.' };
