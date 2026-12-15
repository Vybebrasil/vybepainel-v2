// Os portões de troca de status, como no sistema atual (vybe-portoes.js e vybe-status.js). Aqui fica o que é regra e
// texto gravado: as caixas do checklist, as perguntas do contexto e as notas que vão para o histórico da peça, letra
// por letra iguais às de hoje. tests/v3-portoes.test.mjs cobra os textos.
import type { Peca } from './fila.ts';

// A mesma regra do servidor para o rótulo virar chave (chaveDeStatus, vybe-dominio.js:305).
export const chaveDeStatus = (rotulo: string) => String(rotulo || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const normal = (s: string) => String(s || '').trim().toLowerCase();

// qualityChecklistFor (vybe-portoes.js:196): as caixas mudam com o formato.
export function checklistDeQualidade(d: Pick<Peca, 'formato'>): string[] {
  const fmt = normal(d.formato);
  const comum = ['Arquivo final correto e sem versão provisória', 'Copy, legenda e CTA revisados', 'Cliente e responsável pela publicação confirmados'];
  if (/reels|vídeo|video|motion|fotografia/.test(fmt)) return [...comum, 'Capa, áudio e proporção validados', 'Link de entrega ou arquivo final disponível'];
  if (/carrossel/.test(fmt)) return [...comum, 'Sequência das páginas revisada', 'Capa e última página com CTA confirmadas'];
  return [...comum, 'Dimensões e identidade visual conferidas', 'Link ou arquivo final disponível'];
}
// A nota do checklist no histórico (submitQualityChecklist, vybe-portoes.js:435).
export const notaDoChecklist = (d: Pick<Peca, 'formato'>, destino: string, caixas: string[]) =>
  `[Vybe OS · Checklist de qualidade]\nDestino: ${destino}\nFormato: ${d.formato || 'Conteúdo'}\nValidado: ${caixas.join(' | ')}`;

// As regras do formulário de contexto (STATUS_CONTEXT_RULES, vybe-status.js:403): a pergunta e a ajuda de cada destino,
// se pede quem solicitou e o canal, e se "o que já foi concluído" é obrigatório. Destino fora da lista usa a pergunta geral.
export type RegraDeContexto = { pergunta: string; ajuda: string; solicitante?: boolean; origem?: boolean; concluido?: boolean };
const REGRAS: Record<string, RegraDeContexto> = {
  'alteração': { pergunta: 'Qual alteração foi solicitada?', ajuda: 'Descreva o ajuste com objetividade para que a equipe não precise recuperar o contexto no WhatsApp.', solicitante: true, origem: true },
  'falta info': { pergunta: 'O que está faltando para avançar?', ajuda: 'Informe qual material, informação ou aprovação é necessária e de quem ela depende.', solicitante: true, origem: true },
  'ag. info cliente': { pergunta: 'Qual informação está sendo aguardada?', ajuda: 'Registre exatamente o que foi pedido ao cliente e o que fica bloqueado até o retorno.', solicitante: true, origem: true },
  'aguardo': { pergunta: 'O que está sendo aguardado?', ajuda: 'Explique o retorno, a decisão ou o material que impede a próxima etapa.', solicitante: true, origem: true },
  'ag. aprovação cliente': { pergunta: 'Que aprovação ainda falta?', ajuda: 'Registre qual ponto espera validação e de quem precisa vir o retorno.', solicitante: true, origem: true, concluido: true },
  'ag. interno': { pergunta: 'O que precisa de validação interna?', ajuda: 'Especifique a decisão e a área ou pessoa que precisa validar.', solicitante: true, origem: true },
  'falta d.a': { pergunta: 'Que direção de arte ou referência falta?', ajuda: 'Descreva o ponto visual que precisa ser definido antes da produção.', solicitante: true, origem: true },
  'finalizado': { pergunta: 'O que foi concluído e entregue?', ajuda: 'Registre a entrega final, o destino e qualquer pendência residual.', concluido: true },
  'segurar post': { pergunta: 'Por que a publicação está sendo segurada?', ajuda: 'Diga quem pediu para segurar e o que precisa acontecer para liberar.', solicitante: true },
};
// statusEmFrase (vybe-status.js:42): o status no meio de uma frase.
const EM_FRASE: Record<string, string> = { 'aguardando aprovação': 'esperando aprovação', 'ag. aprovação cliente': 'esperando aprovação do cliente', 'ag. info cliente': 'esperando info do cliente', 'aguardando info.': 'esperando informação', 'ag. interno': 'esperando a equipe' };
const CONHECIDOS = ['a fazer', 'pode fazer', 'em andamento', 'em produção', 'para aprovação', 'em aprovação', 'alteração', 'agendado', 'finalizado', 'pausado', 'cancelado', 'publicado'];
export const statusEmFrase = (status: string) => { const k = normal(status); return EM_FRASE[k] || (CONHECIDOS.includes(k) ? k : String(status || '').trim()); };
export const regraDeContexto = (destino: string): RegraDeContexto =>
  REGRAS[normal(destino)] || { pergunta: `Por que esta demanda entra em ${destino ? statusEmFrase(destino) : 'esta etapa'}?`, ajuda: 'Registre o motivo da mudança e o próximo passo necessário.' };
const SUG_INFO = ['Fotos do produto', 'Texto ou legenda', 'Aprovação do cliente', 'Dados do produto', 'Acesso à conta'];
export const SUGESTOES_DE_MOTIVO: Record<string, string[]> = {
  'alteração': ['Trocar a imagem', 'Mudar o texto', 'Mudar preço ou condição', 'Ajustar cores', 'Outro ajuste'],
  'ag. info cliente': SUG_INFO, 'aguardando info.': SUG_INFO, 'falta info': ['Fotos do produto', 'Texto ou legenda', 'Dados do produto', 'Acesso à conta'],
};
export const CANAIS = ['WhatsApp', 'Reunião', 'E-mail', 'Outro'] as const;

// A nota do contexto no histórico (submitStatusContext, vybe-status.js:720).
export function notaDoContexto(o: { de: string; para: string; motivo: string; concluido?: string; solicitante?: string; origem?: string; quemFaz: string[]; link?: string }): string {
  return `[Vybe OS · Contexto de status]\nEtapa: ${o.de} → ${o.para}\nMotivo: ${o.motivo}${o.concluido ? `\nConcluído: ${o.concluido}` : ''}${o.solicitante ? `\nSolicitante/Dependência: ${o.solicitante}` : ''}${o.origem ? `\nOrigem: ${o.origem}` : ''}\nResponsável pela próxima ação: ${o.quemFaz.join(', ')}${o.link ? `\nReferência: ${o.link}` : ''}`;
}
export const linkValido = (link: string) => !link || /^https?:\/\//i.test(link);

// O próximo status pelo fluxo do quadro (proximoStatusDaPeca, vybe-gaveta.js:169): por padrão, o seguinte na ordem do
// catálogo; no modo "proprio", o escolhido para o status atual; em "perguntar", nenhum.
export type Opcao = { chave: string; rotulo: string; ativa?: boolean };
export type Fluxo = { modo?: string; proximo?: Record<string, string> } | null | undefined;
export function proximoStatus(statusAtual: string, catalogo: Opcao[], fluxo: Fluxo): Opcao | null {
  const modo = ['ordem', 'proprio', 'perguntar'].includes(fluxo?.modo || '') ? fluxo!.modo : 'ordem';
  if (modo === 'perguntar') return null;
  const opcoes = catalogo.filter((o) => o && o.ativa !== false);
  const atual = opcoes.findIndex((o) => chaveDeStatus(o.rotulo) === chaveDeStatus(statusAtual));
  if (atual < 0) return null;
  if (modo === 'proprio') {
    const escolha = fluxo?.proximo?.[opcoes[atual].chave];
    if (escolha === '-') return null;
    const o = escolha ? opcoes.find((x) => x.chave === escolha) : null;
    if (o) return o;
  }
  return atual < opcoes.length - 1 ? opcoes[atual + 1] : null;
}
// Os destinos do baralho (destinosDaDecisao, vybe-mundo-conteudo.js): Aprovar vai para "Para agendar"; em quadro sem
// esse status, segue o fluxo, desde que o próximo não seja alteração, outra aprovação interna nem o próprio status.
// Pedir alteração vai para "Alteração". Devolve o rótulo, ou '' quando o quadro não tem o destino.
const semAcento = (s: string) => normal(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function destinosDaDecisao(statusAtual: string, catalogo: Opcao[], fluxo: Fluxo): { aprovar: string; alterar: string } {
  const opcoes = catalogo.filter((o) => o && o.rotulo && o.ativa !== false), seguinte = proximoStatus(statusAtual, catalogo, fluxo);
  const serve = (o: Opcao | null) => Boolean(o) && !/altera/.test(semAcento(o!.rotulo)) && !['para aprovacao', 'em aprovacao'].includes(semAcento(o!.rotulo)) && semAcento(o!.rotulo) !== semAcento(statusAtual);
  return {
    aprovar: (opcoes.find((o) => semAcento(o.rotulo) === 'para agendar') || (serve(seguinte) ? seguinte : null))?.rotulo || '',
    alterar: (opcoes.find((o) => semAcento(o.rotulo) === 'alteracao') || opcoes.find((o) => /^altera/.test(semAcento(o.rotulo))))?.rotulo || '',
  };
}

// QUAL PORTÃO uma troca de status abre (updateFocusStatus, vybe-status.js:753), nesta ordem: conferência visual
// ("Para aprovação" e os nomes antigos) · conferência do material (Agendado, Finalizado, Feito) · checklist de qualidade ·
// contexto (todo destino que não é livre) · passagem de bastão · ou nenhum, e grava direto.
const VISUAL = new Set(['para aprovação', 'para aprovacao', 'aguardando aprovação', 'aguardando aprovacao', 'em aprovação', 'em aprovacao']);
const LIVRES = new Set(['em andamento', 'em execução', 'em execucao', 'finalizado', 'feito', 'pode fazer', 'a fazer', 'para agendar', 'cap. agendada', 'aguardo', 'aguardo redação', 'aguardo redacao', 'falta off']);
const BASTAO = new Set(['ag. aprovação cliente']);
export type Portao = 'visual' | 'material' | 'qualidade' | 'contexto' | 'bastao' | 'direto';
export const pedeBastao = (d: Pick<Peca, 'status'>, destino: string) => BASTAO.has(normal(destino)) && normal(d.status) !== normal(destino);
export function portaoPara(d: Pick<Peca, 'status' | 'grupo_id'>, destino: string): Portao {
  const alvo = normal(destino), material = ['agendado', 'finalizado', 'feito'].includes(alvo);
  const dispensada = (alvo === 'finalizado' || alvo === 'feito') && GRUPOS_SEM_CONFERENCIA_FINAL.has(String(d.grupo_id || ''));
  if (VISUAL.has(alvo)) return 'visual';
  if (material && !dispensada) return 'material';
  if (alvo === 'agendado' && !material) return 'qualidade';
  if (alvo && !LIVRES.has(alvo) && !material && !VISUAL.has(alvo)) return 'contexto';
  if (pedeBastao(d, destino)) return 'bastao';
  return 'direto';
}
export const notaDaConferenciaVisual = (de: string, para: string) => `[Vybe OS · Conferência visual]\nEtapa: ${de} → ${para}`;
// O status que conclui a peça no quadro dela (acaoDoHoje 'concluir', vybe-mundo.js:2520).
export const statusQueConclui = (catalogo: Opcao[]) => (catalogo.find((o) => /^finalizad/i.test(o.rotulo.trim())) || catalogo.find((o) => /^(feito|conclu)/i.test(o.rotulo.trim())))?.rotulo || '';
// O menu curto de status (openStatusEditor, vybe-status.js:124): com mais de 4 status e o atual achado, até duas opções
// à frente (a primeira é a sugerida pelo fluxo) e uma atrás; "Todos os N status" abre a lista inteira.
export function menuCurto(statusAtual: string, catalogo: Opcao[], fluxo: Fluxo): { frente: Opcao[]; atras: Opcao | null } | null {
  const opcoes = catalogo.filter((o) => o && o.ativa !== false), atual = opcoes.findIndex((o) => chaveDeStatus(o.rotulo) === chaveDeStatus(statusAtual));
  if (opcoes.length <= 4 || atual < 0) return null;
  const sugerido = proximoStatus(statusAtual, catalogo, fluxo), frente: Opcao[] = sugerido ? [sugerido] : [];
  for (const o of opcoes.slice(atual + 1)) { if (frente.length >= 2) break; if (!frente.some((f) => f.chave === o.chave)) frente.push(o); }
  return { frente, atras: atual > 0 ? opcoes[atual - 1] : null };
}

// Qual conferência o Aprovar abre para um destino (openQualityGate, vybe-portoes.js:424): destino Agendado, Finalizado
// ou Feito pede a conferência do material (fora dos grupos em que Finalizado é só "a minha etapa acabou"); "Ag. Aprovação
// Cliente" pede a passagem de bastão (ainda não refeita no v3); o resto abre o checklist de qualidade.
const GRUPOS_SEM_CONFERENCIA_FINAL = new Set(['novo_grupo57911__1', 'group_title']);
const pedeMaterial = (destino: string) => ['agendado', 'finalizado', 'feito'].includes(normal(destino));
export type Conferencia = { tipo: 'visual' | 'qualidade' | 'material' | 'bastao'; titulo: string; sub: string; cab: string; caixas: string[]; rodape: string; acao: string; nota: (caixas: string[]) => string; depoisMaterial?: boolean };
export function conferenciaDe(d: Pick<Peca, 'formato' | 'status' | 'grupo_id'>, destino: string): Conferencia {
  const alvo = normal(destino), formato = d.formato || 'conteúdo';
  const dispensada = (alvo === 'finalizado' || alvo === 'feito') && GRUPOS_SEM_CONFERENCIA_FINAL.has(String(d.grupo_id || ''));
  if (VISUAL.has(alvo)) return { tipo: 'visual', titulo: 'Confira antes de mandar', sub: `a arte vai para ${destino}`, cab: 'A arte que vai para aprovação', caixas: [], acao: 'Confirmar',
    rodape: 'Sem campo obrigatório: olhe a arte e confirme. A troca fica no histórico da peça.', nota: () => notaDaConferenciaVisual(d.status, destino) };
  if (alvo === 'ag. aprovação cliente') return { tipo: 'bastao', titulo: '', sub: '', cab: '', caixas: [], rodape: '', acao: '', nota: () => '' };
  if (pedeMaterial(destino) && !dispensada) {
    const agendar = alvo === 'agendado';
    return {
      tipo: 'material', titulo: agendar ? 'Conferir antes de agendar' : 'Conferir antes de finalizar',
      sub: agendar ? 'a peça só muda para Agendado depois da conferência' : 'confira o material postado ou entregue antes de encerrar',
      cab: agendar ? 'Antes de liberar o agendamento' : 'Antes de marcar como finalizado',
      caixas: agendar ? [`Conferi a prévia final de ${formato} antes do agendamento`, 'Confirmei que legenda, CTA, canal e data de publicação estão corretos', 'O arquivo ou link aberto corresponde a esta demanda']
        : ['Conferi a prévia do material entregue ou publicado', 'Confirmei que o destino final corresponde a esta demanda', 'Não há pendência de publicação ou material incorreto antes de finalizar'],
      rodape: agendar ? 'A conferência fica no histórico da peça junto com a troca de status. Não é preciso justificar.' : 'A conferência fica no histórico da peça junto com a troca de status. Nenhuma justificativa é exigida para finalizar.',
      acao: agendar ? 'Confirmar e agendar' : 'Confirmar e finalizar',
      nota: (caixas) => `[Vybe OS · Conferência final]\nEtapa: ${d.status} → ${destino}\nMaterial conferido: ${caixas.join(' | ')}`,
    };
  }
  return {
    tipo: 'qualidade', titulo: 'Checklist de qualidade', sub: 'confira a prévia e os pontos essenciais antes da publicação', cab: `Antes de mandar para ${destino}`,
    caixas: checklistDeQualidade(d), rodape: 'O registro fica no histórico da peça.', acao: 'Continuar', nota: (caixas) => notaDoChecklist(d, destino, caixas), depoisMaterial: pedeMaterial(destino),
  };
}

// filaDecidir (vybe-mundo.js:970): as peças em aprovação interna, casadas com a peça do painel. Sai a que já deixou a
// aprovação no painel; a que não está no painel CONTINUA na fila (só não dá para decidir daqui). Ordem pela veiculação
// (ou prazo) que veio da aprovação e, no empate, a mais parada primeiro.
export type PecaParaDecidir = { id: string; ref: string; quadro?: string; titulo: string; formato?: string; status?: string; etapa: string; cliente?: string; horas?: number; heads?: { id: string; nome: string }[]; grupo?: string; veiculacao?: string; prazo?: string };
export type Decisao = { a: PecaParaDecidir; d: Peca; carregada: boolean };
export function filaDecidir(aprovacoes: PecaParaDecidir[], pecas: Peca[]): Decisao[] {
  const espera = (st: string) => /^(para|em|aguardando) aprova/.test(String(st || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim());
  const achar = (a: PecaParaDecidir) => {
    const ref = String(a.ref ?? ''), conteudo = pecas.find((p) => p.id === ref && p.origem === 'conteudo'), pedido = pecas.find((p) => p.id === ref && p.origem === 'solicitacao');
    return (a.quadro === 'demandas' ? pedido || (conteudo ? undefined : pedido) : conteudo || pedido) || null;
  };
  const dia = (v?: string) => (v ? String(v).slice(0, 10) : '');
  return aprovacoes.filter((a) => a.etapa === 'interna').map((a) => ({ a, item: achar(a) })).filter((x) => !x.item || espera(x.item.status))
    .sort((x, y) => String(x.a.veiculacao || x.a.prazo || '9').localeCompare(String(y.a.veiculacao || y.a.prazo || '9')) || (y.a.horas ?? -1) - (x.a.horas ?? -1))
    .map(({ a, item }): Decisao => ({ a, carregada: Boolean(item), d: item || {
      id: String(a.ref || a.id), nome: a.titulo, cliente: a.cliente || '', clientes: a.cliente ? [a.cliente] : [], formato: a.formato || '', grupo: a.grupo || '', status: a.status || '', status_chave: chaveDeStatus(a.status || ''),
      status_color: '', prazo_iso: dia(a.prazo), veiculacao_iso: dia(a.veiculacao), responsavel_ids: [], responsaveis: [], tem_briefing: null, origem: a.quadro === 'demandas' ? 'solicitacao' : 'conteudo' } }));
}
// quandoVeiculaTxt (vybe-mundo.js:997).
export function quandoVeicula(d: Peca, hoje: string, amanha: string): string {
  const v = d.veiculacao_iso, dm = (i: string) => `${i.slice(8, 10)}/${i.slice(5, 7)}`;
  if (v) return v === hoje ? 'veicula hoje' : v === amanha ? 'veicula amanhã' : v < hoje ? `ia ao ar ${dm(v)}` : `veicula ${dm(v)}`;
  return d.prazo_iso ? `prazo ${dm(d.prazo_iso)}` : 'sem data do cliente';
}
export const paradaHa = (horas = 0) => (horas < 1 ? '' : horas < 48 ? `parada há ${Math.round(horas)} h` : `parada há ${Math.round(horas / 24)} d`);

// A nota de troca de responsáveis (gravarResponsaveisDaPeca, vybe-gestor.js:487).
export function notaDosResponsaveis(o: { antes: string[]; depois: string[]; disciplina: string; fora: string[]; quando: string }): string {
  return `[Vybe OS · Responsáveis atualizados]\nAnterior: ${o.antes.join(', ') || 'Sem responsável'}\nNovo: ${o.depois.join(', ') || 'Sem responsável'}\nDisciplina: ${o.disciplina || '—'}${o.fora.length ? `\nFora da disciplina: ${o.fora.join(', ')}` : ''}\nRegistrado em: ${o.quando}`;
}
// Mudança de data (moverDataDoItem, vybe-agenda.js:870): o aviso e o alerta do Prazo de Ouro (7 dias entre o prazo
// interno e a veiculação; avisa, não barra; não vale para solicitação).
export const PRAZO_OURO_DIAS = 7;
const br = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
export function avisoDaData(o: { campo: 'prazo' | 'veiculacao'; solicitacao: boolean; nome: string; antes: string; depois: string; prazo: string; veiculacao: string }): string {
  const folga = o.prazo && o.veiculacao ? Math.round((new Date(`${o.veiculacao}T12:00:00`).getTime() - new Date(`${o.prazo}T12:00:00`).getTime()) / 86400000) : null;
  const alerta = !o.solicitacao && folga !== null && folga < PRAZO_OURO_DIAS ? ` · atenção: ${folga} dia${folga === 1 ? '' : 's'} de antecedência, abaixo do Prazo de Ouro` : '';
  return `✓ ${o.campo === 'prazo' ? 'Prazo' : o.solicitacao ? 'Conclusão' : 'Veiculação'} de ${o.nome || 'a peça'}: ${br(o.antes) || '—'} → ${br(o.depois)}${alerta}`;
}
export const fraseDoDesfazerData = (campo: 'prazo' | 'veiculacao', solicitacao: boolean, iso: string) => `${campo === 'prazo' ? 'O prazo' : solicitacao ? 'A conclusão' : 'A veiculação'} foi para ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
// A nota da passagem de bastão (submitHandoff, vybe-status.js:270).
export const notaDoBastao = (o: { de: string; para: string; concluido: string; proximo: string; link?: string }) =>
  `[Vybe OS · Passagem de bastão]\n${o.para ? `Etapa: ${o.de} → ${o.para}\n` : ''}Concluído: ${o.concluido}\nPróximo passo: ${o.proximo}${o.link ? `\nReferência: ${o.link}` : ''}`;
