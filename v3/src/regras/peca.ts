// A peça aberta (a gaveta): as regras de leitura do detalhe (GET /api/painel?area=peca) e os corpos do que ela grava,
// como em vybe-gaveta.js, vybe-atualizacoes.js e vybe-core.js. Inventário: hoje-minhas-tarefas.md §5.
import { chaveDeStatus } from './portoes.ts';

export type Atualizacao = { id?: string | null; update_id?: string; body: string; autor_ref?: string; editado_em?: string | null; created_at?: string; creator?: { name?: string } };
export type Subitem = { id: string; ref: string; titulo: string; status?: string | null; status_cor?: string | null; prazo?: string | null; responsaveis?: string | null; responsavel_ids?: string[] };
export type Anexo = { id: string; local_id?: number; name?: string; url?: string | null; url_thumbnail?: string | null; public_url?: string | null; file_extension?: string; file_size?: number; removable?: boolean };
export type Detalhe = {
  ok: boolean; id: string; name?: string; created_at?: string;
  briefing?: string; briefing_autor?: string; briefing_em?: string; tem_briefing?: boolean;
  material_bruto?: string; material_bruto_origem?: string;
  ficha?: { cliente?: string | string[]; grupo?: string; grupo_id?: string; status?: string; captacao?: string; off_audio?: string; tipo_conteudo?: string; formato?: string; prioridade?: string; prazo?: string; veiculacao?: string; responsaveis?: string; editores?: string; criado_em?: string; cadastrado_por?: string };
  subitens?: Subitem[]; assets?: Anexo[]; updates?: Atualizacao[];
  activity_logs?: { created_at: string; data: string; autor?: string }[];
};

// O texto de uma atualização sem as marcas de HTML (o histórico guarda <p> e <br>).
export const textoPuro = (corpo: string) => String(corpo || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
// Registro do sistema: "[Vybe OS · Checklist de qualidade]" e afins. O recado da pessoa sai como "[Vybe OS] texto".
export const doSistema = (u: Atualizacao) => /^\s*\[Vybe OS\s*[·•・-]/i.test(textoPuro(u.body)) || /^(automa|vybe os$|sistema$)/i.test(String(u.creator?.name || '').trim());
// O tipo que aparece em cima de cada atualização: o que vem entre colchetes depois de "Vybe OS ·"; senão, "Atualização".
export const tipoDaAtualizacao = (u: Atualizacao) => /^\s*\[Vybe OS\s*[·•・-]\s*([^\]]+)\]/i.exec(textoPuro(u.body))?.[1]?.trim() || 'Atualização';
export const corpoDaAtualizacao = (u: Atualizacao) => textoPuro(u.body).replace(/^\s*\[Vybe OS[^\]]*\]\s*/i, '');
// Só o autor ou quem administra corrige ou apaga, e nunca um registro do sistema (possoMexerNaAtualizacao, vybe-atualizacoes.js:31).
export function possoMexer(u: Atualizacao, eu: { nome?: string; admin?: boolean } | null): boolean {
  if (!u.update_id || doSistema(u) || !eu) return false;
  if (eu.admin) return true;
  return String(eu.nome || '').trim().toLowerCase() === String(u.creator?.name || '').trim().toLowerCase();
}

// As quatro etapas da gaveta (etapaDaPeca, vybe-gaveta.js:291).
export const ETAPAS_DA_PECA = ['Criação', 'Aprovação interna', 'Cliente', 'Pronta'] as const;
export function etapaDaPeca(status: string): number {
  const s = String(status || '').toLowerCase();
  if (/finaliz|agendad|para agendar|publicad|postad|entregue|conclu/.test(s)) return 3;
  if (/cliente/.test(s)) return 2;
  if (/aprova|ag\. interno|revis/.test(s)) return 1;
  return 0;
}
// O contexto da etapa atual: a última nota "[Vybe OS · Contexto de status]" (latestStatusContext, vybe-core.js:916).
export function contextoDaEtapa(updates: Atualizacao[] = []) {
  const u = updates.find((x) => String(x.body || '').includes('Vybe OS · Contexto de status')); if (!u) return null;
  const texto = textoPuro(u.body), linha = (rotulo: string) => new RegExp(`^${rotulo}:\\s*(.*)$`, 'm').exec(texto)?.[1]?.trim() || '';
  return { destino: linha('Etapa').split('→').pop()?.trim() || '', motivo: linha('Motivo'), quemFaz: linha('Responsável pela próxima ação'), solicitante: linha('Solicitante/Dependência'), origem: linha('Origem'), quando: u.created_at || '', quem: u.creator?.name || '' };
}
// O tempo em cada etapa, pelos registros de troca de status (o servidor carimba em décimos de microssegundo).
export function tempoPorEtapa(logs: Detalhe['activity_logs'] = [], agora = Date.now()) {
  const trocas = logs.map((l) => { let d: { value?: { label?: { text?: string } } } = {}; try { d = JSON.parse(l.data); } catch { /* registro ilegível: fica fora */ }
    return { para: d.value?.label?.text || '', em: Number(l.created_at) / 10000, autor: l.autor || '' }; }).filter((t) => t.para && Number.isFinite(t.em)).sort((a, b) => a.em - b.em);
  return trocas.map((t, i) => ({ status: t.para, desde: t.em, ate: trocas[i + 1]?.em ?? null, ms: (trocas[i + 1]?.em ?? agora) - t.em, autor: t.autor })).reverse();
}
export function duracao(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60); if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} d`;
}
// O selo de atraso do cabeçalho (gavetaAtrasoHtml, vybe-gaveta.js:301): não aparece na etapa Pronta.
export function seloDeAtraso(prazo: string, status: string, hoje: string): string {
  if (!prazo || etapaDaPeca(status) === 3 || prazo > hoje) return '';
  if (prazo === hoje) return 'Prazo hoje';
  const dias = Math.round((new Date(`${hoje}T12:00:00`).getTime() - new Date(`${prazo}T12:00:00`).getTime()) / 86400000);
  return `Prazo venceu há ${dias} dia${dias === 1 ? '' : 's'}`;
}
// "Passar bastão" pelo pé da gaveta: o destino sugerido (BASTAO_PROXIMA_ETAPA, vybe-portoes.js:996). Sem destino, só registra.
export const destinoDoBastao = (status: string, catalogo: { chave: string; rotulo: string }[]) => {
  const alvo = ({ em_andamento: 'para_aprovacao', para_aprovacao: 'para_agendar' } as Record<string, string>)[chaveDeStatus(status)];
  return alvo ? catalogo.find((o) => o.chave === alvo || chaveDeStatus(o.rotulo) === alvo)?.rotulo || '' : '';
};
export const precisaDeBruto = (formato: string) => /reels|vídeo|video|motion|fotografia|foto|story|stories|tiktok|audiovisual/i.test(formato || '');

// Os corpos de POST /api/conteudo que a gaveta manda.
export const corpoTitulo = (item: string, titulo: string) => ({ acao: 'titulo', item: String(item), titulo: titulo.trim() });
export const corpoBriefing = (item: string, texto: string) => ({ acao: 'briefing', item: String(item), texto: texto.trim(), apagar: !texto.trim() });
export const corpoBruto = (item: string, link: string) => ({ acao: 'material_bruto', item: String(item), link: link.trim() });
export const corpoRecado = (item: string, texto: string) => ({ acao: 'comentario', item: String(item), texto: `[Vybe OS] ${texto.trim()}` });
export const corpoLinkDeEntrega = (item: string, url: string) => ({ acao: 'comentario', item: String(item), texto: `[Vybe OS · Link de entrega] ${url.trim()}` });
export const corpoCorrigir = (item: string, update: string, texto: string) => ({ acao: 'comentario_editar', item: String(item), update, texto: texto.trim() });
export const corpoApagar = (item: string, update: string) => ({ acao: 'comentario_apagar', item: String(item), update });
export const corpoSubitem = {
  criar: (item: string, titulo: string) => ({ acao: 'subitem', operacao: 'criar', item: String(item), titulo: titulo.trim() }),
  titulo: (subitem: string, titulo: string) => ({ acao: 'subitem', operacao: 'titulo', subitem, titulo: titulo.trim() }),
  remover: (subitem: string) => ({ acao: 'subitem', operacao: 'remover', subitem }),
};
// Subitem feito: o status começa com feito, conclu ou aprovado (contador "feitos de total").
export const subitemFeito = (s: Subitem) => /^(feito|conclu|aprovado)/i.test(String(s.status || '').trim());

// O PRAZO DE OURO no editor de datas (leituraDoPrazoDeOuro, vybe-datas.js): 7 dias antes do ar. Avisa, não barra;
// fora do padrão, pede o motivo, que vai para o histórico.
export const PRAZO_OURO = 7;
const emDias = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000);
const dm = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const brData = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
export function prazoDeOuroDe(veiculacao: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(veiculacao)) return '';
  const d = new Date(`${veiculacao}T12:00:00`); d.setDate(d.getDate() - PRAZO_OURO);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export type LeituraDoOuro = { estado: 'pendente' | 'ok' | 'folga' | 'risco'; titulo: string; texto: string; alvo: string };
export function leituraDoPrazoDeOuro(prazo: string, veic: string): LeituraDoOuro {
  const alvo = prazoDeOuroDe(veic);
  if (!veic) return { estado: 'pendente', titulo: 'Falta a veiculação', texto: 'Sem a data do cliente não dá para medir a antecedência', alvo: '' };
  if (!prazo) return { estado: 'pendente', titulo: `Sugerido: ${dm(alvo)}`, texto: `${PRAZO_OURO} dias antes do ar`, alvo };
  const gap = emDias(prazo, veic);
  if (prazo === alvo) return { estado: 'ok', titulo: 'No padrão', texto: `${PRAZO_OURO} dias completos de antecedência`, alvo };
  if (gap > PRAZO_OURO) return { estado: 'folga', titulo: `${gap} dias de antecedência`, texto: `${gap - PRAZO_OURO} a mais que o padrão · o ideal é ${dm(alvo)}`, alvo };
  return { estado: 'risco', titulo: `${Math.max(0, gap)} dia${gap === 1 ? '' : 's'} de antecedência`, texto: `${PRAZO_OURO - gap} abaixo do padrão · o ideal é ${dm(alvo)}`, alvo };
}
// A nota "[Vybe OS · Planejamento atualizado]" (savePlanningDates, vybe-datas.js:106).
export function notaDoPlanejamento(o: { prazoAntes: string; prazo: string; veicAntes: string; veiculacao: string; motivo: string; quando: string }): string {
  const mudancas: string[] = [];
  if (o.prazo !== o.prazoAntes) mudancas.push(`Prazo: ${brData(o.prazoAntes)} → ${brData(o.prazo)}`);
  if (o.veiculacao !== o.veicAntes) mudancas.push(`Veiculação: ${brData(o.veicAntes)} → ${brData(o.veiculacao)}`);
  const noOuro = o.prazo === prazoDeOuroDe(o.veiculacao), gap = emDias(o.prazo, o.veiculacao);
  return `[Vybe OS · Planejamento atualizado]\n${mudancas.join('\n')}\nRegra: ${noOuro ? `Prazo de Ouro respeitado (${PRAZO_OURO} dias antes da veiculação)` : `Exceção ao Prazo de Ouro (${gap === 1 ? '1 dia' : `${gap} dias`} de antecedência)`}${o.motivo ? `\nMotivo: ${o.motivo}` : ''}\nRegistrado em: ${o.quando}`;
}
export const corpoDatas = (item: string, prazo: string, veiculacao: string) => ({ acao: 'datas', item: String(item), prazo, veiculacao });

// ARQUIVAR (removerPeca, vybe-peca.js:112): sai das listas e fica 15 dias no arquivo, de onde volta com um clique.
export const DIAS_NO_ARQUIVO = 15;
export const corpoArquivar = (item: string, motivo: string) => ({ acao: 'remover', item: String(item), motivo });
export const corpoRestaurar = (item: string) => ({ acao: 'restaurar', item: String(item) });

// A FICHA EDITÁVEL (workspaceFichaHtml e salvarCampoDaFicha, vybe-ficha.js): grupo e as escolhas do catálogo da peça.
export const GRUPOS_DA_PRODUCAO: [string, string][] = [['novo_grupo57911__1', 'Produção ( Foto e Vídeo, à Captar )'], ['novo_grupo__1', 'Design & Edição'], ['group_title', 'Redação'], ['novo_grupo22352__1', 'Gestão de publicações'], ['novo_grupo31348__1', 'Finalizados']];
export type OpcaoDaFicha = { chave: string; rotulo: string; ativa?: boolean; coluna_id?: string };
export type CampoDaFicha = { campo: 'grupo' | 'captacao' | 'off_audio' | 'tipo_conteudo' | 'formato' | 'prioridade'; rotulo: string; atual: string; opcoes: [string, string, boolean?][] };
const COLUNA: Record<string, string> = { off_audio: 'color_mkynd7j8', tipo_conteudo: 'lista_suspensa__1', formato: 'lista_suspensa0__1', prioridade: 'color_mm164yv8' };
export function camposDaFicha(ficha: Record<string, unknown> = {}, catalogos: { captacao?: OpcaoDaFicha[]; opcoes?: OpcaoDaFicha[] } = {}): CampoDaFicha[] {
  const por = (campo: string) => (catalogos.opcoes || []).filter((o) => o.coluna_id === COLUNA[campo]).map((o): [string, string, boolean?] => [o.chave, o.rotulo, o.ativa]);
  const um = (v: unknown) => String((Array.isArray(v) ? v[0] : v) || '');
  // Só oferece opção ativa; a atual entra mesmo desativada, para o campo preenchido não aparecer vazio.
  const ativas = (lista: [string, string, boolean?][], atual: string) => lista.filter(([v, , ativa]) => ativa !== false || v === atual);
  const campos: CampoDaFicha[] = [
    { campo: 'grupo', rotulo: 'Grupo', atual: um(ficha.grupo_id), opcoes: GRUPOS_DA_PRODUCAO },
    { campo: 'captacao', rotulo: 'Captação', atual: um(ficha.captacao_chave), opcoes: (catalogos.captacao || []).map((o): [string, string, boolean?] => [o.chave, o.rotulo, o.ativa]) },
    { campo: 'off_audio', rotulo: 'OFF / áudio', atual: um(ficha.off_audio_chave), opcoes: por('off_audio') },
    { campo: 'tipo_conteudo', rotulo: 'Tipo de conteúdo', atual: um(ficha.tipo_conteudo_chaves), opcoes: por('tipo_conteudo') },
    { campo: 'formato', rotulo: 'Formato', atual: um(ficha.formato_chaves), opcoes: por('formato') },
    { campo: 'prioridade', rotulo: 'Prioridade', atual: um(ficha.prioridade_chave), opcoes: por('prioridade') },
  ];
  return campos.map((c) => ({ ...c, opcoes: ativas(c.opcoes, c.atual) }));
}
export const corpoCampoDaFicha = (item: string, campo: CampoDaFicha['campo'], valor: string) =>
  (campo === 'grupo' ? { acao: 'grupo', item: String(item), grupo_id: valor } : { acao: campo, item: String(item), para: valor ? [valor] : [] });
// Só a captação aciona regra de automação: nos outros campos, o silêncio é o esperado.
export const CAMPOS_QUE_DISPARAM_AUTOMACAO = ['captacao'];

// ARQUIVOS (vybe-arquivos.js): PNG, JPG, WEBP ou PDF. Até 3 MB vai num pedido só; acima disso o envio é em pedaços
// (ainda não refeito no v3).
export const TIPOS_DE_ARQUIVO = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
export const LIMITE_SIMPLES = 3 * 1024 * 1024;
export function recusaDoArquivo(a: { type: string; size: number }): string {
  if (!TIPOS_DE_ARQUIVO.includes(a.type)) return 'Envie PNG, JPG, WEBP ou PDF.';
  if (a.size > 200 * 1024 * 1024) return 'Arquivo acima de 200 MB. Suba no Drive e registre o link aqui.';
  if (a.size > LIMITE_SIMPLES) return 'Arquivo acima de 3 MB: envie pela peça no sistema atual ou registre o link (o envio em partes ainda não foi refeito aqui).';
  return '';
}

// OS BOTÕES DA LINHA ABERTA (botaoDeBriefingHtml, botaoDeMaterialBrutoHtml e botaoDeEntregaHtml no sistema atual).
export const rotuloDoBriefing = (temBriefing: boolean | null) => (temBriefing === false ? 'Sem briefing' : temBriefing === true ? 'Briefing' : 'Consultar briefing');
// null = ainda não se sabe; '' = sem link; texto = o link.
export const rotuloDoBruto = (link: string | null | undefined) => (link == null ? 'Consultar bruto' : link ? 'Bruto' : 'Sem bruto');
const JA_ENTREGUE = new Set(['para aprovação', 'para aprovacao', 'em aprovação', 'em aprovacao', 'aguardando aprovação', 'aguardando aprovacao', 'ag. aprovação cliente', 'ag. interno', 'aprovado', 'para agendar', 'agendado', 'finalizado', 'feito']);
export const rotuloDaEntrega = (status: string) => (JA_ENTREGUE.has(String(status || '').trim().toLowerCase()) ? 'Prévia' : 'Entregar');
// A coluna Bruto das listas: 'falta' só nas peças de vídeo e foto que ainda vão ser produzidas.
export const situacaoDoBruto = (d: { formato: string; status: string; material_bruto?: string | null }): 'tem' | 'falta' | 'opcional' => (d.material_bruto ? 'tem' : d.material_bruto === '' && precisaDeBruto(d.formato) && rotuloDaEntrega(d.status) === 'Entregar' ? 'falta' : 'opcional');

// O resto do checklist (mexerNaTarefa, vybe-subitens.js:111): status, prazo e responsáveis de cada item.
export const corpoDoItem = {
  status: (subitem: string, chave: string) => ({ acao: 'subitem', operacao: 'status', subitem, para: chave }),
  prazo: (subitem: string, data: string) => ({ acao: 'subitem', operacao: 'prazo', subitem, data }),
  responsaveis: (subitem: string, ids: string[]) => ({ acao: 'subitem', operacao: 'responsaveis', subitem, pessoas: [...new Set(ids.map(String))] }),
};

// "ORDEM E PRÓXIMO PASSO" (abrirFluxoDoStatus e salvarFluxoDoStatus, vybe-status.js:780): vale para todo mundo; só admin grava.
export const MODOS_DO_FLUXO = [['ordem', 'Seguir a lista', 'vai ao de baixo'], ['proprio', 'Escolher o próximo', 'o resto segue a lista'], ['perguntar', 'Sempre perguntar', 'abre o menu']] as const;
export const corpoDoFluxo = (board: string, modo: string, proximo: Record<string, string>) => ({ acao: 'fluxo-status', coluna: 'status', board, modo, proximo: modo === 'proprio' ? proximo : {} });
export const corpoDaCaptacao = (item: string, chave: string) => ({ acao: 'captacao', item: String(item), para: chave ? [chave] : [] });

// O OBJETIVO da peça (campoObjetivoHtml, vybe-mundo-conteudo.js:80): Atração, Educação ou Conversão; tocar no marcado tira.
export const OBJETIVOS = [['atracao', 'Atração'], ['educacao', 'Educação'], ['conversao', 'Conversão']] as const;
export const corpoObjetivo = (item: string, atual: string, tocado: string) => ({ acao: 'objetivo', item: String(item), objetivo: tocado && tocado !== atual ? tocado : '' });
// O seletor de clientes da peça (abrirClientesDoItem, vybe-agenda.js:3308).
export const corpoClientesOpcoes = (item: string) => ({ acao: 'clientes_opcoes', item: String(item) });
export const corpoClientes = (item: string, ids: string[]) => ({ acao: 'clientes', item: String(item), clientes: [...new Set(ids.map(String))] });
// O grupo de destino no portão de contexto (grupoSugeridoPara, vybe-status.js:494): o atual, ou Design & Edição quando a
// peça volta para alteração e ainda não está lá.
export function grupoSugerido(grupoAtual: string, destino: string): string {
  if (!/altera/i.test(destino || '')) return grupoAtual;
  return GRUPOS_DA_PRODUCAO.find(([, nome]) => /design/i.test(nome))?.[0] || grupoAtual;
}
export const corpoGrupo = (item: string, grupoId: string) => ({ acao: 'grupo', item: String(item), grupo_id: String(grupoId) });
