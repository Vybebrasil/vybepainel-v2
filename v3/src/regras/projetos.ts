// PROJETOS PONTUAIS (inventário v3/inventario/projetos-pontuais.md): evento, lançamento e site fora do mensal, com
// etapas, responsáveis e datas. As contas da tela de vybe-mundo-pessoas.js (aba projetos); a linha do tempo e a carga
// já vêm prontas do servidor (shared/pessoas-calculos.js). Módulo puro.
export type Etapa = { id?: string | null; projeto_id?: string; nome: string; responsavel?: string | null; responsavel_nome?: string | null; inicio: string; fim: string; esforco?: number; feita?: boolean; ordem?: number;
  demanda_id?: string | null; demanda_status?: string | null; demanda_prazo?: string | null; demanda_final?: boolean; pos?: { esq: number; larg: number } | null; atrasada?: boolean };
export type Projeto = { id: string; nome: string; tipo?: string; cliente?: string; cliente_id?: string | null; descricao?: string; inicio: string; fim: string; status: string; etapas: Etapa[]; pos?: { esq: number; larg: number } | null };
export type Carga = { id: string; nome: string; pecas: number; atrasadas: number; etapas: number; total: number; pct: number; nivel?: string };
export type Dados = { eu?: { id: string; nome?: string }; gestao?: boolean; provisionado?: boolean; hoje?: string; semana?: string; fim?: string; capacidade?: number; clientes?: { id: string; nome: string }[]; pessoas?: { id: string; nome: string }[];
  projetos?: Projeto[]; linha?: { de: string | null; ate: string | null; dias: number; hoje: number | null; semanas: { inicio: string; esq: number }[]; projetos: Projeto[] }; carga?: Carga[] };

const pl = (n: number, um: string, varios: string) => (n === 1 ? um : varios);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const ISO = /^\d{4}-\d{2}-\d{2}$/, semAcento = (s: string) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const data = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
export const dm = (iso?: string | null) => (iso && ISO.test(iso) ? `${Number(iso.slice(8))}/${iso.slice(5, 7)}` : '—');
export const somarDias = (iso: string, n: number) => { const x = data(iso); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const diasEntre = (a: string, b: string) => Math.round((data(b).getTime() - data(a).getTime()) / 864e5);
const primeiro = (n?: string | null) => String(n || '').split(' ')[0];
export const iniciais = (n?: string | null) => { const p = String(n || '').trim().split(/\s+/).filter(Boolean); return p.length ? ((p[0][0] || '') + (p.length > 1 ? p[p.length - 1][0] : p[0][1] || '')).toUpperCase() : '?'; };

export const TIPOS: [string, string][] = [['evento', 'Evento'], ['lancamento', 'Lançamento'], ['site', 'Site'], ['campanha', 'Campanha'], ['outro', 'Outro']];
export const STATUS: [string, string][] = [['planejado', 'Planejado'], ['andamento', 'Em andamento'], ['concluido', 'Concluído'], ['cancelado', 'Cancelado']];
export const ESFORCOS: [number, string][] = [[1, 'Leve'], [2, 'Médio'], [3, 'Pesado']];
export const tipoDe = (t?: string) => TIPOS.find(([k]) => k === t)?.[1] || 'Outro';

// CONTAS DE APOIO (inventário §3).
export const encerrado = (p: Projeto) => p.status === 'concluido' || p.status === 'cancelado';
export const vencidasDe = (p: Projeto, hoje: string) => (encerrado(p) ? [] : p.etapas.filter((e) => !e.feita && ISO.test(e.fim) && e.fim < hoje).sort((a, b) => a.fim.localeCompare(b.fim)));
export const proximaDe = (p: Projeto) => p.etapas.find((e) => !e.feita) || null;
export const pessoasDe = (p: Projeto) => [...new Set(p.etapas.map((e) => e.responsavel_nome || '').filter(Boolean))];
export const contaEtapas = (es: Etapa[]) => (es.length ? `${es.filter((e) => e.feita).length} de ${es.length} ${pl(es.length, 'etapa', 'etapas')}` : 'sem etapas');
export const pctEtapas = (es: Etapa[]) => (es.length ? Math.round((es.filter((e) => e.feita).length / es.length) * 100) : 0);
// ACIDENTE CORRIGIDO: o projeto cancelado sumia da tela e não havia como reabrir; agora aparece em "Encerrados" com a
// situação "Cancelado" (o servidor manda os cancelados dos últimos 30 dias), e editar o status o traz de volta.
export function situacao(p: Projeto, hoje: string): { texto: string; tom: 'pronto' | 'perigo' | '' } {
  if (p.status === 'cancelado') return { texto: 'Cancelado', tom: '' };
  if (p.status === 'concluido') return { texto: 'Concluído', tom: 'pronto' };
  if (vencidasDe(p, hoje).length) return { texto: 'Etapa vencida', tom: 'perigo' };
  if (ISO.test(p.fim) && p.fim < hoje) return { texto: 'Passou do fim', tom: 'perigo' };
  return p.status === 'planejado' ? { texto: 'Planejado', tom: '' } : { texto: 'No prazo', tom: 'pronto' };
}
export function quandoEtapa(e: Etapa, hoje: string): string {
  if (e.feita) return dm(e.fim); if (!ISO.test(e.fim)) return 'sem data';
  return e.fim === hoje ? 'hoje' : e.fim < hoje ? `era ${dm(e.fim)}` : `${DIAS[data(e.fim).getDay()]} ${dm(e.fim)}`;
}
export function periodo(p: Pick<Projeto, 'inicio' | 'fim'>): string {
  if (!ISO.test(p.inicio) || !ISO.test(p.fim)) return 'sem datas';
  const a = data(p.inicio), b = data(p.fim), mesmoAno = a.getFullYear() === b.getFullYear(), mesmoMes = mesmoAno && a.getMonth() === b.getMonth();
  return mesmoMes ? `De ${a.getDate()} a ${b.getDate()} de ${MESES[b.getMonth()]}` : mesmoAno ? `De ${a.getDate()} de ${MESES[a.getMonth()]} a ${b.getDate()} de ${MESES[b.getMonth()]}`
    : `De ${a.getDate()} de ${MESES[a.getMonth()]} de ${a.getFullYear()} a ${b.getDate()} de ${MESES[b.getMonth()]} de ${b.getFullYear()}`;
}
// O tom da barra da etapa: feita, atrasada, em curso ou a fazer.
export const tomDaEtapa = (e: Etapa, hoje: string): 'ok' | 'atrasada' | 'curso' | '' => (e.feita ? 'ok' : ISO.test(e.fim) && e.fim < hoje ? 'atrasada' : ISO.test(e.inicio) && e.inicio <= hoje ? 'curso' : '');
export const dicaDaEtapa = (e: Etapa, hoje: string) => `${e.responsavel_nome || 'sem responsável'} · ${dm(e.inicio)} a ${dm(e.fim)}${e.feita ? ' · feita' : tomDaEtapa(e, hoje) === 'atrasada' ? ' · atrasada' : ''}`;
export const entregaDe = (p: Projeto) => (ISO.test(p.fim) ? `${p.tipo === 'evento' ? 'evento em' : p.tipo === 'lancamento' ? 'no ar em' : 'entrega em'} ${dm(p.fim)}` : 'sem data de entrega');
export const nomesJuntos = (l: string[]) => { const n = l.map(primeiro).filter(Boolean); return n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}` : n[0] || ''; };

// FILTROS. "Em andamento" são os não encerrados; "Encerrados", os concluídos e os cancelados.
// ACIDENTE CORRIGIDO: a busca diferenciava acento ("lancamento" não achava "Lançamento").
export type Filtros = { busca: string; mostrar: 'abertos' | 'encerrados'; tipo: string; cliente: string; resp: string };
export const FILTROS_PADRAO: Filtros = { busca: '', mostrar: 'abertos', tipo: '', cliente: '', resp: '' };
export function filtrar(projetos: Projeto[], f: Filtros): Projeto[] {
  const busca = semAcento(f.busca.trim());
  return projetos.filter((p) => (f.mostrar === 'encerrados' ? encerrado(p) : !encerrado(p)) && (!f.cliente || (p.cliente || '') === f.cliente) && (!f.resp || p.etapas.some((e) => e.responsavel_nome === f.resp)) && (!f.tipo || (p.tipo || 'outro') === f.tipo)
    && (!busca || semAcento([p.nome, p.cliente, tipoDe(p.tipo), p.descricao, ...p.etapas.flatMap((e) => [e.nome, e.responsavel_nome])].filter(Boolean).join(' ')).includes(busca)));
}
export const contas = (projetos: Projeto[]) => ({ abertos: projetos.filter((p) => !encerrado(p)).length, encerrados: projetos.filter(encerrado).length });
export const opcoes = (projetos: Projeto[]) => ({ tipos: TIPOS.filter(([k]) => projetos.some((p) => (p.tipo || 'outro') === k)), clientes: [...new Set(projetos.map((p) => p.cliente || '').filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
  responsaveis: [...new Set(projetos.flatMap((p) => p.etapas.map((e) => e.responsavel_nome || '')).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')) });
export const temFiltro = (f: Filtros) => Boolean(f.tipo || f.cliente || f.resp || f.mostrar !== 'abertos');
export const subtitulo = (d: Dados | undefined, erro: boolean, naLinha: boolean) => (!d ? (erro ? 'não deu para abrir' : 'carregando') : `evento, lançamento e site · ${contas(d.projetos || []).abertos} em curso${naLinha ? ' · a linha vermelha é hoje' : ''}`);
export const cabecaDaFolha = (n: number, f: Filtros) => `${n} ${f.mostrar === 'encerrados' ? pl(n, 'projeto encerrado', 'projetos encerrados') : pl(n, 'projeto', 'projetos') + ' em curso'}`;

// "DE OLHO" (o pé da linha do tempo): as etapas dos projetos não encerrados, sem obedecer aos filtros.
export function deOlho(projetos: Projeto[], hoje: string) {
  const es = projetos.filter((p) => !encerrado(p)).flatMap((p) => p.etapas).filter((e) => !e.feita), atrasadas = es.filter((e) => tomDaEtapa(e, hoje) === 'atrasada').length, curso = es.filter((e) => tomDaEtapa(e, hoje) === 'curso').length;
  const proxima = es.map((e) => e.fim).filter((f) => ISO.test(f) && f >= hoje).sort()[0];
  return [{ texto: `${atrasadas} ${pl(atrasadas, 'etapa atrasada', 'etapas atrasadas')}`, tom: atrasadas ? 'perigo' : '' }, { texto: `${curso} em curso`, tom: '' }, { texto: `${es.length - atrasadas - curso} a fazer`, tom: '' }, ...(proxima ? [{ texto: `${dm(proxima)} a próxima entrega`, tom: '' }] : [])];
}

// O CARTÃO DO HEITOR (laranjaPj2, :1030): a etapa vencida mais antiga; senão a próxima entrega; senão "em dia".
export function cartao(projetos: Projeto[], hoje: string) {
  const abertos = projetos.filter((p) => !encerrado(p));
  const vencida = abertos.flatMap((p) => vencidasDe(p, hoje).map((e) => ({ p, e }))).sort((a, b) => a.e.fim.localeCompare(b.e.fim))[0];
  if (vencida) { const n = diasEntre(vencida.e.fim, hoje); return { caso: 'vencida' as const, rotulo: 'Heitor · etapa atrasada', numero: `${n} ${pl(n, 'dia', 'dias')}`, frase: `de atraso em ${vencida.e.nome}, de ${vencida.p.nome}`,
    apoio: `${vencida.e.responsavel_nome ? `Está com ${primeiro(vencida.e.responsavel_nome)}.` : 'Sem responsável.'} Era para ${dm(vencida.e.fim)}.`, botao: 'Abrir a etapa', segundo: 'Trocar o dono', projeto: vencida.p }; }
  const futura = abertos.flatMap((p) => p.etapas.filter((e) => !e.feita && ISO.test(e.fim) && e.fim >= hoje).map((e) => ({ p, e }))).sort((a, b) => a.e.fim.localeCompare(b.e.fim))[0];
  if (futura) return { caso: 'proxima' as const, rotulo: 'Heitor · próxima entrega', numero: dm(futura.e.fim), frase: `${futura.e.nome}, de ${futura.p.nome}`, apoio: `${futura.e.responsavel_nome ? `Com ${primeiro(futura.e.responsavel_nome)}. ` : ''}Nenhuma etapa atrasada.`, botao: 'Abrir o projeto', segundo: '', projeto: futura.p };
  return { caso: 'emDia' as const, rotulo: 'Heitor · projetos em dia', numero: '', frase: abertos.length ? `${abertos.length} ${pl(abertos.length, 'projeto andando', 'projetos andando')}, nenhuma etapa com data` : 'Nenhum projeto andando agora', apoio: 'Evento, lançamento ou site fora do mensal entram aqui.', botao: 'Novo projeto', segundo: '', projeto: null };
}
// A CARGA COM OS PROJETOS: quem tem etapa de projeto na semana, da mais cheia para a mais leve, até 5.
// ACIDENTE CORRIGIDO: a barra contava as demandas atrasadas e o número não; agora o número é o total que a barra mostra.
export const cargaDosProjetos = (carga: Carga[] = [], capacidade = 12) => carga.filter((c) => c.etapas > 0).sort((a, b) => b.pct - a.pct || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, 5)
  .map((c) => ({ id: c.id, nome: primeiro(c.nome), iniciais: iniciais(c.nome), total: c.total, capacidade, pct: Math.min(100, c.pct), tom: c.pct >= 100 ? 'perigo' : c.pct >= 75 ? 'alerta' : '', dica: `${c.nome}: ${c.pecas + c.atrasadas} ${pl(c.pecas + c.atrasadas, 'demanda', 'demandas')} e ${c.etapas} ${pl(c.etapas, 'ponto', 'pontos')} de projeto` }));
export const AJUDA = 'Projetos fora do mensal (evento, lançamento, site) com etapas, responsáveis e datas, na linha do tempo. Com cliente e em andamento, cada etapa aberta vira uma demanda na esteira.';
export const SEM_MIGRACAO = 'Esta parte ainda não está disponível por completo: o que você vê é o começo. Os donos já sabem o que falta.';

// O CARTÃO de cada projeto (cartaoProj, :897) e a linha "+ N projetos".
export function cartaoDoProjeto(p: Projeto, hoje: string) {
  const vencida = vencidasDe(p, hoje)[0], prox = vencida || proximaDe(p), gente = pessoasDe(p);
  return { cliente: p.cliente || 'Projeto interno', situacao: situacao(p, hoje), pct: pctEtapas(p.etapas), conta: contaEtapas(p.etapas), avatares: gente.slice(0, 3).map(iniciais), mais: Math.max(0, gente.length - 3),
    proxima: !p.etapas.length ? 'Sem etapas ainda' : prox ? `${prox.nome} · ${quandoEtapa(prox, hoje)}` : 'Todas as etapas feitas', vencida: Boolean(vencida) };
}
export function restoDosCartoes(escondidos: Projeto[]): string {
  const n = escondidos.length, clientes = [...new Set(escondidos.map((p) => p.cliente || ''))];
  return `+ ${n} ${pl(n, 'projeto', 'projetos')} ${clientes.length > 1 ? `de ${clientes.length} clientes` : clientes[0] ? `do cliente ${clientes[0]}` : pl(n, 'interno', 'internos')}`;
}

// A PÁGINA DO PROJETO (paginaProj, :941): quem pode marcar, as demandas ligadas e os marcos.
export const podeMarcar = (e: Etapa, d: Pick<Dados, 'gestao' | 'eu'>) => Boolean(d.gestao) || (Boolean(e.responsavel) && String(e.responsavel) === String(d.eu?.id || ''));
export function demandasDoProjeto(p: Projeto, hoje: string) {
  const l = p.etapas.filter((e) => e.demanda_id); if (!l.length) return null;
  const atrasadas = l.filter((e) => !e.demanda_final && String(e.demanda_prazo || e.fim) < hoje).length, alvo = l.find((e) => !e.demanda_final) || l[0];
  return { n: l.length, texto: `${l.length} ${pl(l.length, 'demanda ligada', 'demandas ligadas')} ao projeto · ${atrasadas ? `${atrasadas} ${pl(atrasadas, 'atrasada', 'atrasadas')}` : l.length === 1 ? 'não está atrasada' : 'nenhuma atrasada'}`, atrasadas, alvo: `vybe:${alvo.demanda_id}`, dica: `Abrir a demanda da etapa ${alvo.nome}` };
}
export const geraDemandas = (p: Pick<Projeto, 'cliente_id' | 'status'>) => Boolean(p.cliente_id) && !['concluido', 'cancelado'].includes(p.status);
// Os marcos (marcosProj, :916): um ponto por etapa com fim, na posição da data entre o início e o fim do projeto.
export function marcos(p: Projeto, hoje: string) {
  const comFim = p.etapas.filter((e) => ISO.test(e.fim)); if (!comFim.length) return null;
  const ini = ISO.test(p.inicio) ? p.inicio : comFim.map((e) => e.inicio).filter((x) => ISO.test(x)).sort()[0], fim = ISO.test(p.fim) ? p.fim : comFim.map((e) => e.fim).sort().pop()!;
  if (!ini || !fim || fim <= ini) return null;
  const total = diasEntre(ini, fim), em = (iso: string) => Math.max(0, Math.min(100, (diasEntre(ini, iso) / total) * 100)), prox = proximaDe(p), vencidas = vencidasDe(p, hoje);
  const pontos = comFim.map((e) => ({ nome: e.nome, esq: em(e.fim), tipo: e.feita ? 'ok' : vencidas.includes(e) ? 'venc' : e === prox ? 'at' : '', data: dm(e.fim) })).sort((a, b) => a.esq - b.esq);
  const feito = Math.max(0, ...pontos.filter((x) => x.tipo === 'ok').map((x) => x.esq)), hojeDentro = hoje >= ini && hoje <= fim ? em(hoje) : null;
  return { pontos, feito, hoje: hojeDentro, inicio: dm(ini), fim: dm(fim), fala: `Linha do tempo: ${pontos.map((x) => `${x.nome} ${x.tipo === 'ok' ? 'feita' : x.tipo === 'venc' ? 'vencida' : ''} ${x.data}`.replace(/ +/g, ' ')).join('; ')}` };
}

// O FORMULÁRIO (formProjeto, :777) e o corpo de salvar (§10.1).
export type EtapaDoForm = { id: string | null; nome: string; responsavel: string; inicio: string; fim: string; esforco: number; feita: boolean };
export type Form = { id: string | null; nome: string; tipo: string; cliente_id: string; clienteAntigo: string; status: string; inicio: string; fim: string; descricao: string; etapas: EtapaDoForm[] };
export const etapaNova = (inicio: string, dias = 3): EtapaDoForm => ({ id: null, nome: '', responsavel: '', inicio, fim: somarDias(inicio, dias), esforco: 1, feita: false });
export const formNovo = (hoje: string): Form => ({ id: null, nome: '', tipo: 'evento', cliente_id: '', clienteAntigo: '', status: 'planejado', inicio: hoje, fim: somarDias(hoje, 14), descricao: '', etapas: [etapaNova(hoje)] });
// ACIDENTE CORRIGIDO: editar gravava feita=true nas etapas que só estavam feitas por causa da demanda finalizada.
export function formDe(p: Projeto, comEtapaNova = false, hoje = ''): Form {
  const etapas = p.etapas.map((e): EtapaDoForm => ({ id: e.id || null, nome: e.nome, responsavel: e.responsavel ? String(e.responsavel) : '', inicio: e.inicio, fim: e.fim, esforco: e.esforco || 1, feita: Boolean(e.feita) && !e.demanda_final }));
  if (comEtapaNova) { const maior = p.etapas.map((e) => e.fim).filter((x) => ISO.test(x)).sort().pop() || ''; etapas.push(etapaNova(maior > hoje ? maior : hoje)); }
  return { id: p.id, nome: p.nome, tipo: p.tipo || 'outro', cliente_id: p.cliente_id ? String(p.cliente_id) : '', clienteAntigo: p.cliente_id ? '' : p.cliente || '', status: p.status, inicio: p.inicio, fim: p.fim, descricao: p.descricao || '', etapas };
}
// A conferência antes de enviar, com as mesmas frases do servidor (ele confere de novo).
export function faltaNoForm(f: Form): string {
  if (!f.nome.trim()) return 'Informe nome do projeto.'; if (!ISO.test(f.inicio)) return 'Informe início.'; if (!ISO.test(f.fim)) return 'Informe fim.'; if (f.fim < f.inicio) return 'O fim do projeto vem depois do início.';
  if (f.etapas.length > 40) return 'Até 40 etapas por projeto.';
  for (const [i, e] of f.etapas.entries()) { const n = i + 1; if (!e.nome.trim()) return `Informe etapa ${n}: nome.`; if (!ISO.test(e.inicio)) return `Informe etapa ${n}: início.`; if (!ISO.test(e.fim)) return `Informe etapa ${n}: fim.`; if (e.fim < e.inicio) return `Etapa ${n}: o fim vem depois do início.`; }
  return '';
}
export const corpoDeSalvar = (f: Form) => ({ acao: 'projeto_salvar', id: f.id, nome: f.nome.trim(), tipo: f.tipo, cliente_id: f.cliente_id || null, cliente: f.cliente_id ? '' : f.clienteAntigo, status: f.status, inicio: f.inicio, fim: f.fim, descricao: f.descricao,
  etapas: f.etapas.map((e) => ({ id: e.id, nome: e.nome.trim(), responsavel: e.responsavel || null, inicio: e.inicio, fim: e.fim, esforco: e.esforco, feita: e.feita })) });
export const corpoDaEtapa = (id: string, feita: boolean) => ({ acao: 'etapa_feita', id, feita });
export const avisoDeSalvo = (demandas = 0) => (demandas ? `Projeto salvo. ${demandas === 1 ? '1 etapa foi' : `${demandas} etapas foram`} para a esteira como demanda.` : 'Projeto salvo.');
export const avisoDaEtapa = (feita: boolean) => (feita ? 'Etapa feita.' : 'Etapa reaberta.');
// ACIDENTE CORRIGIDO: reabrir uma etapa feita por causa da demanda finalizada dizia "Etapa reaberta." e ela voltava feita.
export const presaNaDemanda = (e: Etapa) => Boolean(e.feita && e.demanda_final);
export const DICA_DA_PRESA = 'Feita porque a demanda ligada foi finalizada. Para reabrir, reabra a demanda.';
export const SO_QUEM_CUIDA = 'Só quem cuida da etapa ou da gestão marca';
export const VAZIO = { titulo: 'Nenhum projeto pontual ainda', texto: 'Evento, lançamento ou site fora do mensal: crie o projeto com as etapas e veja tudo aqui.', filtro: 'Nenhum projeto neste filtro', filtroTexto: 'Troque a busca ou o filtro.' };
