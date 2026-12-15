// O CADASTRO COMPLETO (inventário v3/inventario/cadastro.md): a janela de quatro etapas que cria conteúdo de Produção
// ou solicitação de Demandas, uma ou várias de uma vez. As regras de cadastros_governed_v2.js, cadastrosDestiny
// (vybe-perfis.js:1640) e shared/prazo-interno.js. Módulo puro; tests/v3-cadastro.test.mjs cobra cada regra.
import { EQUIPES } from './equipes.ts';
import { somarDias, type Peca } from './fila.ts';

export type Quadro = 'producao' | 'demandas';
export type Opcao = { chave: string; rotulo: string; cor?: string; ativa?: boolean; coluna_id?: string };
export type Grupo = { id: string; nome: string };
const pl = (n: number, um: string, varios: string) => (n === 1 ? um : varios);
const semAcento = (s: string) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const diaDaSemana = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).getDay(); };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const QUADROS: Record<Quadro, { id: number; nome: string; sub: string; titulo: string; rotuloDoFormato: string; rotuloDaData: string; noAr: string; um: string; varios: string; outro: string; colunaDoFormato: string; origem: Peca['origem'];
  grupos: Grupo[]; status: string[]; formatos: string[]; statusPadrao: string }> = {
  producao: { id: 7829537690, nome: 'Produção de conteúdo', sub: 'o que a Vybe produz e publica', titulo: 'Novo conteúdo', rotuloDoFormato: 'Formato', rotuloDaData: 'Veiculação', noAr: 'No ar', um: 'conteúdo', varios: 'conteúdos', outro: '+ outro conteúdo',
    colunaDoFormato: 'lista_suspensa0__1', origem: 'conteudo', statusPadrao: 'a_fazer',
    grupos: [{ id: 'group_title', nome: 'Redação' }, { id: 'novo_grupo__1', nome: 'Design & Edição' }, { id: 'novo_grupo57911__1', nome: 'Produção (Foto e Vídeo)' }, { id: 'novo_grupo22352__1', nome: 'Gestão de publicações' }, { id: 'novo_grupo31348__1', nome: 'Finalizados' }],
    status: ['A Fazer', 'Aguardo Redação', 'Pode Fazer', 'Falta D.A', 'Em andamento', 'Aguardo', 'Ag. Aprovação Cliente', 'Ag. Info Cliente', 'Falta Info', 'Segurar Post', 'Agendado', 'Finalizado', 'Feito'],
    formatos: ['Reels', 'Vídeo', 'Fotografia', 'Carrossel', 'Feed', 'Story', 'Card', 'Motion'] },
  demandas: { id: 8385559107, nome: 'Solicitação de demanda', sub: 'pedido que chega e passa por triagem', titulo: 'Nova demanda', rotuloDoFormato: 'Tipo de demanda', rotuloDaData: 'Conclusão', noAr: 'Entrega ao cliente', um: 'demanda', varios: 'demandas', outro: '+ outra demanda',
    colunaDoFormato: 'dropdown_mkv8d52z', origem: 'solicitacao', statusPadrao: 'nova_demanda',
    grupos: [{ id: 'group_mm187437', nome: 'Novas Demandas/Ideias' }, { id: 'novo_grupo_mkmkjdqd', nome: 'A Fazer' }, { id: 'novo_grupo_mkkyfhtw', nome: 'Em Execução' }, { id: 'novo_grupo_mkkyx8pv', nome: 'Concluídas' }],
    status: ['Nova Demanda', 'Aguardando Info.', 'Para Orçar', 'Em Orçamento', 'Pode Fazer', 'Em execução', 'Em impressão', 'Em aprovação', 'Alteração', 'Aprovado', 'Feito'],
    formatos: ['Impresso', 'Fotografia', 'Card', 'Digital', 'Texto', 'Vídeo', 'Design', 'Avulso', 'Post', 'Implementação', 'Planejamento', 'Reunião'] },
};
export const COLUNA_DA_PRIORIDADE = 'color_mkwtgakv', COLUNA_DA_CAPTACAO = 'status_1__1';
export const PRIORIDADES = ['Crítica', 'Alta', 'Média', 'Baixa', 'Preventiva'];
export const CAPTACOES = ['Captação Agendada', 'Captação Feita', 'Agendar Captação', 'Editado', 'A fazer', 'Captação em Andamento'];
export const OBJETIVOS = [['atracao', 'Atração', 'traz gente nova'], ['educacao', 'Educação', 'explica e gera confiança'], ['conversao', 'Conversão', 'chama para comprar']] as const;
export type Objetivo = '' | (typeof OBJETIVOS)[number][0];
export const ETAPAS = ['Cliente e formato', 'O que é', 'Datas e responsável', 'Confere'];
export const PERGUNTAS = ['Para quem é e de que tipo?', 'O que é?', 'Para quando e com quem?', 'Confere e cadastra'];
export const APOIOS = ['onde entra, o formato e o cliente', 'título, briefing e referências', 'a data do cliente manda; o prazo interno sai dela', 'clique numa linha para voltar à etapa dela'];

// chaveDeStatus (vybe-demandas.js:305): sem acento, minúsculas, o que não é letra ou número vira "_".
export const chaveDe = (rotulo: string) => semAcento(rotulo).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
// As opções de uma lista: as ativas do catálogo, pelo rótulo; sem catálogo, a rede fixa.
export const rotulosDe = (catalogo: Opcao[], fixos: string[], coluna = '') => { const l = catalogo.filter((o) => o.ativa !== false && (!coluna || o.coluna_id === coluna)).map((o) => o.rotulo).filter(Boolean); return l.length ? l : fixos; };
export const formatosDe = (quadro: Quadro, opcoes: Opcao[]) => rotulosDe(opcoes, QUADROS[quadro].formatos, QUADROS[quadro].colunaDoFormato);
export const prioridadesDe = (opcoes: Opcao[]) => rotulosDe(opcoes, PRIORIDADES, COLUNA_DA_PRIORIDADE);
export const gruposDe = (quadro: Quadro, doBanco: { board_id?: number | string; grupo_id: string; titulo: string }[]) => { const l = doBanco.filter((g) => Number(g.board_id) === QUADROS[quadro].id).map((g) => ({ id: g.grupo_id, nome: g.titulo })); return l.length ? l : QUADROS[quadro].grupos; };

// O PRAZO DE OURO (shared/prazo-interno.js): 7 dias antes da data do cliente, fim de semana volta para sexta; se já
// passou, hoje; nunca depois de 2 dias antes (aí a peça nasce atrasada). O teste compara com o arquivo do servidor.
const diaUtil = (iso: string) => { let x = iso; while ([0, 6].includes(diaDaSemana(x))) x = somarDias(x, -1); return x; };
export function prazoInterno(veiculacao: string, hoje: string): string {
  if (!ISO.test(veiculacao) || !ISO.test(hoje)) return '';
  const ouro = diaUtil(somarDias(veiculacao, -7)); if (ouro >= hoje) return ouro;
  const limite = diaUtil(somarDias(veiculacao, -2)); return hoje <= limite ? hoje : limite;
}

// A REGRA DE ENTRADA (cadastrosDestiny, vybe-perfis.js:1640): em que grupo, com que status e com quem a peça nasce.
// ACIDENTE CORRIGIDO (13): a regra é de Produção e rodava em Demandas, onde só trocava o grupo pelo primeiro do quadro;
// em Demandas a solicitação entra na triagem ("Novas Demandas/Ideias", "Nova Demanda"), sem equipe da regra.
export type Destino = { grupo: string; grupoNome: string; status: string; equipe: string[]; captacao: boolean; porque: string; aguardando?: string };
export function destino(quadro: Quadro, formato: string, briefingPronto: boolean, materialPronto: boolean): Destino {
  if (/impresso/i.test(formato)) return { grupo: 'group_mm187437', grupoNome: 'Novas Demandas/Ideias', status: 'Nova Demanda', equipe: [], captacao: false, aguardando: 'Nestor', porque: 'Impresso: quem define responsável, prazo e gráfica é o Nestor (Compras), pelas regras de Impressos. Sem responsável escolhido aqui, a peça fica aguardando o Nestor.' };
  if (quadro === 'demandas') return { grupo: 'group_mm187437', grupoNome: 'Novas Demandas/Ideias', status: 'Nova Demanda', equipe: [], captacao: false, porque: 'Solicitação entra na triagem: quem coordena define o grupo e quem faz.' };
  if (!briefingPronto) return { grupo: 'group_title', grupoNome: 'Redação', status: 'A Fazer', equipe: [], captacao: false, porque: 'Sem briefing confirmado: entra em Redação para construir a base do conteúdo.' };
  const capta = ['Reels', 'Vídeo', 'Fotografia'].includes(formato);
  if (capta && materialPronto) return formato === 'Fotografia'
    ? { grupo: 'novo_grupo__1', grupoNome: 'Design & Edição', status: 'Pode Fazer', equipe: [...EQUIPES.design], captacao: false, porque: 'Material já fornecido. Foto tratada é Design & Edição: vai para Deivid, Beatriz e Jady.' }
    : { grupo: 'novo_grupo__1', grupoNome: 'Design & Edição', status: 'Pode Fazer', equipe: [...EQUIPES.audiovisual], captacao: false, porque: 'Material de captação já fornecido. Vai direto para edição com o Reriston.' };
  if (capta) return { grupo: 'novo_grupo57911__1', grupoNome: 'Produção (Foto e Vídeo)', status: 'A Fazer', equipe: [], captacao: true, porque: 'Formato exige captação; a demanda entra na fila de Produção Foto e Vídeo.' };
  if (formato === 'Motion') return { grupo: 'novo_grupo__1', grupoNome: 'Design & Edição', status: 'Falta D.A', equipe: [...EQUIPES.motion], captacao: false, porque: 'Motion entra em Design & Edição aguardando direção de arte.' };
  return { grupo: 'novo_grupo__1', grupoNome: 'Design & Edição', status: 'Pode Fazer', equipe: [...EQUIPES.design], captacao: false, porque: 'Briefing pronto: o conteúdo entra diretamente na produção de Design & Edição.' };
}

// O ESTADO do cadastro. O que vale para o lote todo e o que muda por item (inventário §5.1).
export type Item = { titulo: string; veic: string; prazo: string; brief: string; arquivos: File[] };
export type Estado = {
  quadro: Quadro; formato: string; clientes: string[]; itens: Item[]; aberto: number; objetivo: Objetivo;
  somados: string[]; tirados: string[]; briefingPronto: boolean; materialPronto: boolean; material: string;
  grupo: string; status: string; captacao: string | null; prioridade: string; // '' = segue a regra; captacao null = segue a regra, '' = nenhuma
};
export const itemVazio = (o: Partial<Item> = {}): Item => ({ titulo: '', veic: '', prazo: '', brief: '', arquivos: [], ...o });
// O que cada tela manda ao abrir (openCadastrosGoverned, inventário §1.1). Valor desconhecido é ignorado.
export type Inicial = { board?: Quadro; grupo_id?: string; client?: string; veic?: string; prazo?: string; titulo?: string; brief?: string; objetivo?: string; format?: string; itens?: Partial<Item>[] };
export const LOTE_DE_FORA = 20;
const chaveDoCliente = (s: string) => semAcento(s).replace(/[^a-z0-9]/g, '');
export function estadoInicial(ini: Inicial, hoje: string, clientes: string[], formatos: (q: Quadro) => string[], grupos: (q: Quadro) => Grupo[]): Estado {
  const quadro: Quadro = ini.board === 'demandas' ? 'demandas' : 'producao';
  const cliente = ini.client ? clientes.find((c) => chaveDoCliente(c) === chaveDoCliente(ini.client!)) : undefined;
  const dia = (v?: string) => (v && ISO.test(v) ? v : '');
  const um = (x: Partial<Item>): Item => { const veic = dia(x.veic); return itemVazio({ titulo: String(x.titulo || '').slice(0, 140), veic, prazo: veic ? dia(x.prazo) || prazoInterno(veic, hoje) : '', brief: String(x.brief || '').slice(0, 2000) }); };
  const itens = ini.itens?.length ? ini.itens.slice(0, LOTE_DE_FORA).map(um) : [um({ titulo: ini.titulo, veic: ini.veic, prazo: ini.prazo, brief: ini.brief })];
  return { quadro, formato: ini.format && formatos(quadro).includes(ini.format) ? ini.format : '', clientes: cliente ? [cliente] : [], itens, aberto: 0,
    objetivo: OBJETIVOS.some(([k]) => k === ini.objetivo) ? (ini.objetivo as Objetivo) : '', somados: [], tirados: [], briefingPronto: false, materialPronto: false, material: '',
    grupo: ini.grupo_id && grupos(quadro).some((g) => g.id === ini.grupo_id) ? ini.grupo_id : '', status: '', captacao: null, prioridade: '' };
}
// Trocar "onde entra" zera o que é de cada quadro (fcEscolherQuadro, :1816); cliente, itens e objetivo ficam.
export const trocarQuadro = (e: Estado, quadro: Quadro): Estado => (e.quadro === quadro ? e : { ...e, quadro, formato: '', grupo: '', status: '', captacao: null, prioridade: '' });

// O QUE FALTA em cada etapa, no item aberto (fcEtapaFeita e fcMostrarFaltas).
export type Falta = { campo: 'formato' | 'cliente' | 'titulo' | 'brief' | 'data' | 'datas'; texto: string };
export function conferirDatas(it: Item, hoje: string): string {
  if (it.veic && it.veic < hoje) return 'A data do cliente não pode ficar antes de hoje.';
  if (it.veic && it.prazo && it.prazo > it.veic) return 'O prazo interno precisa ser até a data do cliente.';
  return '';
}
export function faltasDaEtapa(e: Estado, etapa: number, hoje: string, item = e.itens[e.aberto]): Falta[] {
  const f: Falta[] = [];
  if (etapa === 0) { if (!e.formato) f.push({ campo: 'formato', texto: 'Escolha o formato.' }); if (!e.clientes.length) f.push({ campo: 'cliente', texto: 'Escolha o cliente.' }); }
  if (etapa === 1) { if (!item.titulo.trim()) f.push({ campo: 'titulo', texto: 'Escreva o título.' }); if (!item.brief.trim()) f.push({ campo: 'brief', texto: 'Falta o briefing.' }); }
  if (etapa === 2) { if (!item.veic || !item.prazo) f.push({ campo: 'data', texto: 'Escolha a data.' }); else { const erro = conferirDatas(item, hoje); if (erro) f.push({ campo: 'datas', texto: erro }); } }
  return f;
}
export const itemPronto = (it: Item) => Boolean(it.titulo.trim() && it.veic && it.prazo && it.brief.trim());
// A conferência geral antes de gravar: a primeira etapa (e o item) onde falta algo.
// ACIDENTE CORRIGIDO (1): Ctrl+Enter gravava sem conferir as datas; agora todo caminho passa por aqui.
export function primeiraFalta(e: Estado, hoje: string): { etapa: number; item: number; faltas: Falta[] } | null {
  const f0 = faltasDaEtapa(e, 0, hoje); if (f0.length) return { etapa: 0, item: e.aberto, faltas: f0 };
  for (const etapa of [1, 2]) for (const [i, it] of e.itens.entries()) { const f = faltasDaEtapa(e, etapa, hoje, it); if (f.length) return { etapa, item: i, faltas: f }; }
  return null;
}
// Em que etapa a janela abre: a do primeiro dado que falta (fcEtapaDoPasso, :1040). Sem nada vindo de fora, a primeira.
export function etapaDeAbertura(e: Estado, ini: Inicial, hoje: string): { etapa: number; item: number } {
  if (!(ini.client || ini.veic || ini.board || ini.titulo || ini.itens?.length)) return { etapa: 0, item: 0 };
  const falta = primeiraFalta(e, hoje); return falta ? { etapa: falta.etapa, item: falta.item } : { etapa: 3, item: 0 };
}
// O que conta como mudança para a pergunta de fechar (fcAssinatura, :1944).
export const assinatura = (e: Estado) => JSON.stringify([e.quadro, e.clientes, e.formato, e.itens.map((i) => [i.titulo, i.veic, i.prazo, i.brief, i.arquivos.length]), e.somados, e.tirados, e.briefingPronto, e.materialPronto, e.material, e.grupo, e.status, e.captacao, e.prioridade, e.objetivo]);

// DATAS. Os quatro dias sugeridos: a partir de amanhã, sem domingo (fcDiasSugeridos, :1096).
export function diasSugeridos(hoje: string): { iso: string; dia: string; n: string }[] {
  const l: { iso: string; dia: string; n: string }[] = [];
  for (let x = somarDias(hoje, 1); l.length < 4; x = somarDias(x, 1)) if (diaDaSemana(x) !== 0) l.push({ iso: x, dia: DIAS[diaDaSemana(x)], n: String(Number(x.slice(8))) });
  return l;
}
export const dataCurta = (iso: string) => (ISO.test(iso) ? `${DIAS[diaDaSemana(iso)]}, ${iso.slice(8)}/${iso.slice(5, 7)}` : '—');
// Mudar a data do cliente refaz o prazo interno (fcItemCampo, :1530).
export const comData = (it: Item, veic: string, hoje: string): Item => ({ ...it, veic, prazo: veic ? prazoInterno(veic, hoje) : '' });

// A EQUIPE: a da regra, mais quem a pessoa somou, menos quem tirou (fcEquipeFinal, :764).
export const equipeFinal = (e: Estado, d: Destino) => [...new Set([...d.equipe, ...e.somados])].filter((id) => !e.tirados.includes(id));
export function alternarPessoa(e: Estado, d: Destino, id: string): Estado {
  const dentro = equipeFinal(e, d).includes(id), daRegra = d.equipe.includes(id);
  if (dentro) return daRegra ? { ...e, tirados: [...e.tirados, id], somados: e.somados.filter((x) => x !== id) } : { ...e, somados: e.somados.filter((x) => x !== id) };
  return { ...e, tirados: e.tirados.filter((x) => x !== id), somados: daRegra ? e.somados : [...e.somados, id] };
}
export const aceitarRegra = (e: Estado, d: Destino, aceitar: boolean): Estado => ({ ...e, tirados: aceitar ? e.tirados.filter((id) => !d.equipe.includes(id)) : [...new Set([...e.tirados, ...d.equipe])] });
export const regraAceita = (e: Estado, d: Destino) => d.equipe.length > 0 && d.equipe.some((id) => !e.tirados.includes(id));
export const nomes = (ids: string[], nomeDe: (id: string) => string) => { const l = ids.map((id) => nomeDe(id).split(' ')[0]).filter(Boolean); return l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l[0] || ''; };
export const quemFaz = (e: Estado, d: Destino, nomeDe: (id: string) => string) => nomes(equipeFinal(e, d), nomeDe) || (d.aguardando ? `aguardando o ${d.aguardando}` : 'sem dono, vai para a triagem');

// O QUE VAI DE FATO (fcSubmit, :873): grupo, status e captação escolhidos à mão, senão os da regra.
export function grupoFinal(e: Estado, d: Destino, grupos: Grupo[]): Grupo { return grupos.find((g) => g.id === e.grupo) || grupos.find((g) => g.id === d.grupo) || grupos[0] || { id: d.grupo, nome: d.grupoNome }; }
export function statusFinal(e: Estado, d: Destino, catalogo: string[]): string {
  const acha = (r: string) => catalogo.find((s) => chaveDe(s) === chaveDe(r));
  return (e.status && acha(e.status)) || acha(d.status) || catalogo.find((s) => chaveDe(s) === QUADROS[e.quadro].statusPadrao) || catalogo[0] || d.status;
}
export const captacaoFinal = (e: Estado, d: Destino) => (e.quadro !== 'producao' ? '' : e.captacao !== null ? e.captacao : d.captacao ? 'Agendar Captação' : '');

// O CORPO de cada criação (fcCriarUm, :816) e o checklist que vai como comentário.
export function corpoDeCriar(e: Estado, it: Item, d: Destino, grupos: Grupo[], status: string[]) {
  const producao = e.quadro === 'producao', link = e.materialPronto ? e.material.trim() : '';
  return { acao: 'criar', board: QUADROS[e.quadro].id, titulo: `${e.formato} - ${it.titulo.trim()}`, cliente: e.clientes[0], clientes: e.clientes, formato: e.formato, prazo: it.prazo, veiculacao: it.veic,
    status: chaveDe(statusFinal(e, d, status)), grupo_id: grupoFinal(e, d, grupos).id, briefing: it.brief, tipo_conteudo: producao ? 3 : null, captacao: captacaoFinal(e, d) || null,
    prioridade: producao ? null : e.prioridade || null, material_bruto: link || null, objetivo: producao ? e.objetivo || null : null, responsaveis: equipeFinal(e, d) };
}
const escapar = (s: string) => s.replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c]!);
// ACIDENTE CORRIGIDO (8): a linha da Hellen procurava "hellen rocha" e a lista traz o apelido "Hellen".
export function checklist(e: Estado, it: Item, d: Destino): string {
  const hellen = e.clientes.some((c) => /hellen/i.test(c));
  return `<p><strong>🚀 CHECKLIST DE PRÉ-PRODUÇÃO</strong></p><p><strong>Briefing:</strong> ${escapar(it.brief)}</p><ul><li>✅ Revisar copy e adaptar ao tom da marca</li><li>✅ Selecionar referências visuais / banco de imagens</li><li>✅ Montar layout no padrão do cliente</li>${captacaoFinal(e, d) ? '<li>📸 Agendar e confirmar captação externa</li>' : ''}<li>✅ Enviar para aprovação antes de publicar</li>${hellen ? '<li>✅ Validar informações jurídicas com a Hellen antes de publicar</li>' : ''}</ul>`;
}

// LOTE (inventário §5). "+ outro": data = a última + 7, com o prazo pela regra.
// ACIDENTE CORRIGIDO (11): o "+ outro" usava a última data como prazo, sem a regra de fim de semana nem de hoje.
export function maisUm(e: Estado, hoje: string): Estado { const ultima = [...e.itens].reverse().find((i) => i.veic)?.veic || ''; const veic = ultima ? somarDias(ultima, 7) : ''; return { ...e, itens: [...e.itens, comData(itemVazio(), veic, hoje)], aberto: e.itens.length }; }
export const tirarItem = (e: Estado, n: number): Estado => (e.itens.length < 2 ? e : { ...e, itens: e.itens.filter((_, i) => i !== n), aberto: e.aberto > n ? e.aberto - 1 : Math.min(e.aberto, e.itens.length - 2) });
export const ESCALA_MAX = 60;
export function datasEmEscala(primeira: string, quantidade: number, intervalo: number, hoje: string): { erro: string; itens: Item[] } {
  if (!ISO.test(primeira)) return { erro: 'Informe a primeira data.', itens: [] };
  if (!Number.isInteger(quantidade) || quantidade < 1) return { erro: 'Informe quantos criar.', itens: [] };
  if (quantidade > ESCALA_MAX) return { erro: `No máximo ${ESCALA_MAX} por vez.`, itens: [] };
  if (!Number.isInteger(intervalo) || intervalo < 1 || intervalo > 365) return { erro: 'O intervalo precisa ser de 1 a 365 dias.', itens: [] };
  return { erro: '', itens: Array.from({ length: quantidade }, (_, i) => comData(itemVazio(), somarDias(primeira, i * intervalo), hoje)) };
}
export const previaDaEscala = (itens: Item[], q: Quadro) => (itens.length ? `${itens.length} ${pl(itens.length, QUADROS[q].um, QUADROS[q].varios)} · ${dataCurta(itens[0].veic)} até ${dataCurta(itens[itens.length - 1].veic)}` : '');
export const perguntaDaEscala = (e: Estado, n: number) => { const q = e.itens.filter((i) => i.titulo.trim() || i.brief.trim()).length; return q ? { titulo: `Trocar os cartões por ${n} ${pl(n, 'novo', 'novos')}?`, texto: q === 1 ? '1 cartão já tem título ou briefing e será trocado.' : `${q} cartões já têm título ou briefing e serão trocados.`, confirmar: 'Trocar' } : null; };
// "Colar títulos" (cadastroTitulosColados, :67): um por linha; numeração e marcadores saem.
export const titulosColados = (texto: string) => texto.split(/\r?\n/).map((l) => l.replace(/^\s*(?:\d+\s*[.)-]|[-*•])\s*/, '').trim()).filter(Boolean);
export function colarTitulos(e: Estado, texto: string): { estado: Estado; aviso: string; sobra: boolean } {
  const t = titulosColados(texto), usados = Math.min(t.length, e.itens.length), sobra = t.length - usados;
  return { estado: { ...e, itens: e.itens.map((it, i) => (i < usados ? { ...it, titulo: t[i] } : it)) }, sobra: sobra > 0,
    aviso: sobra > 0 ? `${usados} títulos preenchidos · ${sobra} ficaram de fora (há só ${e.itens.length} cartões)` : `✓ ${usados} ${pl(usados, 'título preenchido', 'títulos preenchidos')}` };
}
// "Datas de sete em sete dias" (fcEscalonarDatas, :1775): a partir do primeiro com data.
export function deSeteEmSete(e: Estado, hoje: string): Estado | null {
  const i0 = e.itens.findIndex((i) => i.veic); if (i0 < 0) return null;
  return { ...e, itens: e.itens.map((it, i) => (i > i0 ? comData(it, somarDias(e.itens[i0].veic, (i - i0) * 7), hoje) : it)) };
}
export const SEM_DATA_PARA_ESCALONAR = 'Informe a data do primeiro para escalonar os outros.';
export const proximoQueFalta = (e: Estado) => { for (let k = 1; k <= e.itens.length; k++) { const i = (e.aberto + k) % e.itens.length; if (!itemPronto(e.itens[i])) return i; } return -1; };
export function faltamTexto(e: Estado): string { const st = e.itens.filter((i) => !i.titulo.trim()).length, sb = e.itens.filter((i) => !i.brief.trim()).length, sd = e.itens.filter((i) => !i.veic || !i.prazo).length; return [st && `${st} sem título`, sb && `${sb} sem briefing`, sd && `${sd} sem data`].filter(Boolean).join(' · '); }

// A CARGA DO DIA (fcSemanaPessoas, :1256): quantas peças abertas cada pessoa já tem na data escolhida, mais as deste
// cadastro. É só aviso. ACIDENTE CORRIGIDO: o título dizia "Semana de dd/mm" e a conta era do dia.
export const ehVideo = (formato: string) => /reels|vídeo|video/i.test(formato);
export const reguaDe = (formato: string) => (ehVideo(formato) ? { limite: 4, texto: 'limite de 4 vídeos por pessoa' } : { limite: 6, texto: 'limite de 6 peças por pessoa' });
export function cargaDoDia(e: Estado, d: Destino, pecas: Peca[], pessoas: { id: string; nome: string }[], dia: string) {
  if (!ISO.test(dia)) return [];
  const video = ehVideo(e.formato), equipe = equipeFinal(e, d), meus = e.itens.filter((i) => i.veic === dia).length, { limite } = reguaDe(e.formato);
  const doDia = pecas.filter((p) => p.veiculacao_iso === dia && !/^(finalizado|feito|conclu[ií]do)$/i.test(p.status.trim()) && (!video || ehVideo(`${p.formato} ${p.nome}`)));
  return pessoas.map((p) => { const faz = equipe.includes(p.id); return { id: p.id, nome: p.nome.split(' ')[0], faz, n: doDia.filter((x) => x.responsavel_ids.includes(p.id)).length + (faz ? meus : 0), limite }; })
    .filter((p) => p.faz || p.n > 0).sort((a, b) => Number(b.faz) - Number(a.faz) || b.n - a.n || a.nome.localeCompare(b.nome)).slice(0, 4).map((p) => ({ ...p, passou: p.n > p.limite }));
}

// TEXTOS da janela (fcPintarProgresso, :1963; updateLivePreview, :689; §6.2 e §6.4).
export const trilha = (etapa: number) => `${etapa + 1} de 4 · ${ETAPAS[etapa]}`;
export function botaoPrincipal(e: Estado, etapa: number): string { const n = e.itens.length; return etapa < 3 ? 'Continuar' : n === 1 ? 'Cadastrar' : `Cadastrar ${n} ${QUADROS[e.quadro].varios}`; }
export const notaDoTeclado = (etapa: number) => (etapa < 3 ? 'Enter continua · Esc fecha' : 'Ctrl+Enter cadastra · Esc fecha');
export function comoChega(e: Estado, d: Destino, grupos: Grupo[], status: string[], nomeDe: (id: string) => string) {
  const it = e.itens[0], q = QUADROS[e.quadro], equipe = nomes(equipeFinal(e, d), nomeDe) || (d.aguardando ? `aguardando o ${d.aguardando}` : 'triagem');
  return { titulo: `${e.formato || 'Formato'} - ${it.titulo.trim() || 'Título pendente'}${e.itens.length > 1 ? `  +${e.itens.length - 1}` : ''}`, clientes: e.clientes.join(', ') || 'Cliente não selecionado', status: statusFinal(e, d, status), captacao: captacaoFinal(e, d),
    linha: `grupo ${grupoFinal(e, d, grupos).nome} · ${equipe} · ${it.veic ? `${e.quadro === 'producao' ? 'no ar' : 'conclusão'} ${dataCurta(it.veic).replace(',', '')}` : 'sem data'}`, sub: q.nome };
}
export const andamento = { clientes: 'Conferindo o cliente...', criando: (i: number, t: number) => (t === 1 ? 'Criando...' : `Criando ${i} de ${t}...`), arquivo: (k: number, n: number) => `Enviando referência ${k} de ${n}...` };
// ACIDENTE CORRIGIDO: os avisos diziam "conteúdo" também em Demandas.
export const avisoDeSucesso = (q: Quadro, n: number) => (q === 'producao' ? (n === 1 ? '✓ Conteúdo criado' : `✓ ${n} conteúdos criados`) : n === 1 ? '✓ Demanda criada' : `✓ ${n} demandas criadas`);
export const avisoDeFalha = (ok: number, total: number, erro: string) => (total === 1 ? `Não foi criado: ${erro}` : `${ok} de ${total} criados. ${pl(total - ok, 'Ficou na lista o que falhou', `Ficaram na lista os ${total - ok} que falharam`)}: ${erro}`);
export const avisoDeArquivos = (q: Quadro, falhas: string[]) => `${q === 'producao' ? 'O conteúdo foi criado' : 'A demanda foi criada'}, mas ${pl(falhas.length, 'uma referência não subiu', 'as referências não subiram')}. Dá para anexar de novo pela peça. ${falhas.join(' · ')}`;
export const FECHAR = { titulo: 'Fechar sem cadastrar?', texto: 'O que você preencheu neste cadastro vai ser descartado.', confirmar: 'Descartar' };
export const avisoDeReferencias = (q: Quadro, nomesDosArquivos: string[]) => (nomesDosArquivos.length === 1 ? `${nomesDosArquivos[0]} vai junto com ${q === 'producao' ? 'o conteúdo' : 'a demanda'}.` : `${nomesDosArquivos.length} referências vão junto com ${q === 'producao' ? 'o conteúdo' : 'a demanda'}.`);
export const tamanho = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
export const sigla = (nome: string) => { const p = nome.trim().split(/\s+/).filter(Boolean); return ((p[0]?.[0] || '') + (p.length > 1 ? p[1][0] : p[0]?.[1] || '')).toUpperCase(); };
export const CLIENTES_A_VISTA = 6;
// A lista de clientes da etapa 1: os escolhidos na frente; a busca olha todos (sem caixa e sem acento).
export function clientesDaLista(todos: string[], escolhidos: string[], busca: string, inteira: boolean) {
  const termo = semAcento(busca.trim()), base = [...escolhidos.filter((c) => todos.includes(c)), ...todos.filter((c) => !escolhidos.includes(c))].filter((c) => !termo || semAcento(c).includes(termo));
  const corte = termo || inteira ? base.length : Math.max(CLIENTES_A_VISTA, escolhidos.length);
  return { aVista: base.slice(0, corte), mais: base.length - Math.min(corte, base.length), nenhum: Boolean(termo) && !base.length };
}
// A data vinda do calendário sazonal com o cadastro aberto (fcPreencherDoCalendario, :2308): ocupa o primeiro item
// totalmente vazio (sem título, sem data e sem briefing) ou vira um item novo; cliente, formato e o resto ficam.
export function comDataDoCalendario(e: Estado, dados: Inicial, hoje: string): Estado | null {
  if (!dados.veic || !ISO.test(dados.veic)) return null;
  const novo = comData(itemVazio({ titulo: String(dados.titulo || '').slice(0, 140), brief: String(dados.brief || '').slice(0, 2000) }), dados.veic, hoje);
  const vazio = e.itens.findIndex((i) => !i.titulo.trim() && !i.veic && !i.brief.trim());
  return vazio >= 0 ? { ...e, itens: e.itens.map((it, i) => (i === vazio ? { ...novo, arquivos: it.arquivos } : it)), aberto: vazio } : { ...e, itens: [...e.itens, novo], aberto: e.itens.length };
}
