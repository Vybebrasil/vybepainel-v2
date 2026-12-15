// O passeio, os roteiros de cada tela e a Ajuda do VYBES (vybe-mundo-tutorial.js; inventário hoje-agencia-e-casca.md §3.7).
// Os textos são os do sistema atual (o passeio por trecho copiado, os roteiros pelo próprio arquivo deles). Aqui fica a
// ponte dos alvos: cada seletor da tela antiga aponta para o lugar equivalente da tela nova. Alvo sem equivalente (ou
// fora da tela) faz o passo ser pulado, como no sistema atual. Tudo o que a pessoa já viu fica só no navegador
// (vybe.tour.<id>: { passeios, dicas, semDicas }), na mesma chave.
import './passeio.preparo.ts';
import '../../../vybe-mundo-tutorial-roteiros.js';
import { PASSOS_DO_PASSEIO, type PassoAtual } from './passeio.gerado.js';
import { TELAS_DO_SISTEMA_ATUAL } from './passeio.preparo.ts';

export type Passo = { alvo: string; lado: 'direita' | 'esquerda' | 'baixo' | 'cima'; titulo: string; texto: string };
// De onde para onde: o seletor do sistema atual → o da tela nova ('' = não existe aqui; o passo é pulado).
export const PONTE: Record<string, string> = {
  '#vv-hoje': '.v3-hoje', '.vv-trilho': '.v3-trilho', '.vv-trilho-btn[data-trilho="criar"]': '.v3-trilho-criar', '.vv-barra-topo .vv-ferramentas': '.v3-topo-lado',
  '.vv-barra-topo .vv-vistas': '', '[data-trilho="centro"]': '[data-trilho="centro"]', '.vv-trilho > .sx-mais': '', '.vv-chamada': '', '.vv-trilho-btn[data-trilho="vybes"]': '[data-trilho="vybes"]',
  '#vv-hoje .d3h-ola': '.v3-hoje-topo h1', '#vv-hoje .d3h-topo .vv-seg': '[aria-label="Visão do Hoje"]', '#vv-hoje .d3h-nums': '.v3-hoje .v3-nums', '#vv-hoje .d3q-acao': '.v3-hoje .v3-acao',
  '#vv-hoje .d3h-pede': '.v3-ag-pede', '#vv-hoje .d3h-decidir': '.v3-hoje .v3-baralho', '#vv-hoje .d3q-olho': '.v3-ag-meio .v3-cli', '#vv-hoje .sw-dobra:has(> .d3q-olho) > .sw-dobra-cab': '', '#vv-hoje .d3h-lado': '.v3-ag-dir, .v3-tf-direita .v3-cq',
  '#vv-hoje .d3h-danilo': '.v3-cr-fila', '#vv-hoje .d3h-ajustes': '.v3-cr-ajustes', '#vv-hoje .d3h-time': '.v3-cr-time',
  '#vv-hoje .d3h-topo .v2t-dia': '.v3-diade, .v3-hoje-topo-lado > div > .v3-ficha', '#vv-hoje .d3h-tarefas': '.v3-tf-lista', '#vv-hoje .d3h-lado .d3h-semana': '.v3-tf-lado .v3-sem', '#vv-hoje .d3h-lado .d3h-consulta': '.v3-tf-direita .v3-cq',
  '#vv-hoje .d3h-topo .v2o-periodo': '[aria-label="Período"]', '#vv-hoje .s-m-abas': '[aria-label="Abas do quadro"]', '#vv-hoje .s-m-contas': '.v3-co-contas', '#vv-hoje .v2o-sem .v2o-fichas': '.v3-co-fichas', '#vv-hoje .s-m-semana': '.v3-co-semana',
  '#vv-hoje [data-coord-aba="heitor"]': '[aria-label="Abas do quadro"] [role="tab"]:last-child',
};
// AS OUTRAS TELAS. Os roteiros do sistema atual apontam para classes da tela antiga; as telas novas seguem um esqueleto
// comum, então cada alvo antigo vira um PAPEL (título, controles do topo, números, o laranja, a folha principal, a
// coluna de consulta, o rodapé) e o papel aponta para o lugar da tela nova. Onde o esqueleto não basta, AJUSTES diz o
// alvo daquele passo ('' = o passo não existe aqui e é pulado).
const T = '.v3-palco ';
export const PAPEIS: Record<string, string[]> = {
  titulo: [`${T}.v3-hoje-topo h1`], controles: [`${T}.v3-hoje-topo-lado`],
  numeros: [`${T}.v3-fo-nums`, `${T}.v3-nums`], laranja: [`${T}.v3-acao`],
  folha: [`${T}section.v3-folha:not(aside *)`, `${T}div.v3-folha:not(aside *)`, `${T}.v3-folha`], lado: [`${T}aside`], pe: [`${T}.v3-fo-pe`, `${T}.v3-fl-pe`, `${T}[class$="-pe"]`],
};
export function papelDe(seletor: string): string { const fim = seletor.trim().split(/\s+/).pop() || '';
  if (/(tit|ola)$/.test(fim)) return 'titulo';
  if (/laranja$|d3-acao$|fe-lar$/.test(fim)) return 'laranja';
  if (/(nums|kpis|contas)$/.test(fim)) return 'numeros';
  if (/(-pe|-nav|#pv2-pe|#pv2d-pe|#clientes-pe)$/.test(fim)) return 'pe';
  if (/(lado|lado-v|cons|olho|-caixa)$/.test(fim)) return 'lado';
  if (/(seg|vseg|vistas|abas|chips|ferr|troca|visoes|dias|periodo|ctl|topo|filtros|filtros-bt)$/.test(fim)) return 'controles';
  return 'folha'; }
// A tela nova de cada rota → o roteiro do sistema atual. Rota sem roteiro lá (Radar, Roteiros, Saúde da carteira, as
// ferramentas avulsas) fica sem tutorial próprio.
export const ROTEIRO_DA_ROTA: Record<string, string> = {
  demandas: 'demandas', conteudo: 'aprovacao', planejamentos: 'planejamentos', projetos: 'projetos', direcao: 'direcao', agenda: 'agenda', impressoes: 'impressoes', fornecedores: 'fornecedores', creators: 'creators',
  clientes: 'clientes', onboarding: 'onboarding', reunioes: 'reunioes', contratos: 'contratos', churn: 'churn', funil: 'comercial', pacotes: 'pacotes', orcamentos: 'orcamentos', conversas: 'conversas', midia: 'midia',
  fin_hoje: 'fin-hoje', fin_movimento: 'fin-movimento', fin_clientes: 'fin-clientes', fin_pessoas: 'fin-pessoas', fin_assinaturas: 'fin-assinaturas', fin_analise: 'fin-analise', fin_projecao: 'fin-projecao', fin_fechamento: 'fin-fechamento',
  gestao: 'gestao', performance: 'performance', diario: 'diario', conta: 'conta', automacoes: 'automacoes', 'ai-usage': 'ia-custos', produtividade: 'rh-produtividade', rh: 'rh-pedidos', recrutamento: 'rh-recrutamento', documentos: 'rh-documentos',
  equipe: 'equipe', academy: 'academy', agentes: 'agentes', toolkit: 'toolkit', centro: 'centro', predio: 'predio', 'minha-sala': 'minha-sala', loja: 'loja',
};
// A Produção muda de roteiro conforme a vista aberta.
export const roteiroDaProducao = (vista: string) => (vista === 'semana' ? 'producao' : vista === 'feed' ? 'feed' : `producao-${vista}`);
export const ROTEIROS_DA_PRODUCAO = ['producao', 'producao-mes', 'feed', 'producao-grupos', 'producao-equipe'];
// Onde o esqueleto não basta: roteiro → número do passo (a partir de 0) → o alvo na tela nova.
// Um texto próprio só onde a tela nova mudou de lugar o que o texto antigo aponta ("à direita", "embaixo").
export type Ajuste = string | { alvo?: string; texto: string };
const seg = (rotulo: string) => `${T}.v3-seg[aria-label="${rotulo}"]`, bloco = (rotulo: string) => `${T}[aria-label^="${rotulo}"]`;
export const AJUSTES: Record<string, Record<number, Ajuste>> = {
  demandas: { 1: seg('Vista'), 2: `${T}.v3-dm-filtros`, 4: '' }, // o laranja do Heitor não existe nas Demandas novas
  aprovacao: { 1: `${T}.v3-pn-abas[aria-label="O que ver"]`, 4: { texto: 'E à esquerda está a fila inteira, com quem é o head de cada cliente.' } },
  planejamentos: { 1: `${T}.v3-pn-abas[aria-label="Mês"]` }, direcao: { 2: `${T}.v3-da-time` }, agenda: { 1: seg('O que ver') }, impressoes: { 1: seg('Ver como') },
  fornecedores: { 1: `${T}.v3-fo-lista` }, creators: { 1: `${T}.v3-fo-lista` },
  clientes: { 1: seg('Como ver os clientes'), 3: `${T}.v3-cl-lista`, 4: `${T}.v3-acao`, 5: `${T}.v3-cl-pe` },
  producao: { 1: seg('Vista'), 2: `${T}.v3-pn-regua`, 3: `${T}.v3-pn-dia`, 4: `${T}.v3-acao`, 5: `${T}.v3-md-carga`, 7: `${T}.v3-hoje-topo-lado .v3-botao` },
  'producao-mes': { 1: `${T}.v3-pn-abas[aria-label="Data de referência"]` }, feed: { 1: `${T}.v3-pn-abas[aria-label="Período do feed"]`, 3: `${T}.v3-fd-grade` },
  'producao-grupos': { 2: `${T}.v3-dm-filtros` }, 'producao-equipe': { 2: bloco('Por formato') },
  onboarding: { 1: `${T}.v3-ob-fichas`, 3: `${T}.v3-cl-pe` }, reunioes: { 3: `${T}.v3-cl-pe` },
  comercial: { 1: seg('Visão do funil'), 3: `${T}.v3-fu-quadro` }, conversas: { 1: seg('Visão'), 3: `${T}.v3-cv-folha` },
  midia: { 1: seg('Visão'), 2: seg('Período') },
  'fin-hoje': { 2: `${T}.v3-fn-conta`, 3: `${T}.v3-fn-col[aria-label^="Entradas"]`, 4: `${T}.v3-fn-col[aria-label^="Saídas"]` },
  'fin-analise': { 2: `${T}.v3-an-subs` }, 'fin-projecao': { 2: `${T}.v3-pj-prem`, 3: bloco('E se') }, gestao: { 2: `${T}.v3-ge-cartoes` },
  pacotes: { 3: { alvo: `${T}aside [aria-label="Pede ação"]`, texto: 'Aqui ao lado, o que pede ação: o que está sem preço, na zona crítica ou com a carga alta.' } },
  orcamentos: { 3: { alvo: `${T}aside [aria-label="No total"]`, texto: 'Aqui ao lado, quanto está em aberto esperando resposta.' } },
  conta: { 2: seg('Tema'), 3: `${T}.v3-acao` }, automacoes: { 3: `${T}aside [aria-label^="O que uma regra"]` },
  'rh-pedidos': { 1: bloco('Pedidos ao RH'), 2: bloco('Calendário do time') },
  agentes: { 2: bloco('Quem é quem') }, toolkit: { 1: seg('Ferramentas do Toolkit') },
  centro: { 2: `${T}.v3-ce-mapa` }, predio: { 1: `${T}.v3-ce-mapa` }, 'minha-sala': { 1: seg('Humor') },
  loja: { 1: seg('Partes da Loja'), 2: seg('O que ver'), 4: bloco('A carteira') },
};
const comNome = (texto: string, nome: string) => texto.replaceAll('{nome}', nome || 'você');
function converter(passos: PassoAtual[], nome: string, existe: (seletor: string) => boolean, tela = ''): Passo[] {
  const out: Passo[] = [], ajustes = AJUSTES[tela];
  for (const [i, p] of passos.entries()) {
    if (p.alvo == null) { out.push({ alvo: '', lado: 'baixo', titulo: p.titulo, texto: comNome(p.texto, nome) }); continue; }
    const aj = ajustes?.[i], ajAlvo = typeof aj === 'string' ? aj : aj?.alvo, ajTexto = typeof aj === 'object' ? aj.texto : '';
    // O primeiro passo apresenta a tela: aponta para o título (em Finanças, para o mês, que é do que o texto fala).
    const candidatos = ajAlvo != null ? [ajAlvo] : (Array.isArray(p.alvo) ? p.alvo : [p.alvo]).flatMap((a) => (a in PONTE ? [PONTE[a]] : tela ? (i === 0 ? (tela.startsWith('fin-') ? [`${T}.v3-fn-mes`, ...PAPEIS.controles] : PAPEIS.titulo) : PAPEIS[papelDe(a)]) : []));
    const alvo = candidatos.find((a) => a && existe(a));
    if (!alvo) continue; // alvo que não está na tela: o passo é pulado, sem erro
    // A variante vale quando o seletor dela existe (ex.: "Seu painel" para quem tem as abas do Hoje).
    const v = p.variantes?.find((x) => x.se === '#vv-hoje .vv-seg' && existe('[aria-label="Visão do Hoje"]'));
    out.push({ alvo, lado: p.lado || 'direita', titulo: v?.titulo || p.titulo, texto: comNome(ajTexto || v?.texto || p.texto, nome) });
  }
  return out;
}
export const PASSEIO = 'boas-vindas';
export const passosDoPasseio = (nome: string, existe: (s: string) => boolean) => converter(PASSOS_DO_PASSEIO, nome, existe);
// O roteiro de cada tela do v3, pela chave da tela ("hoje-agencia", "hoje-criacao", "hoje-coordenacao", "hoje-tarefas").
export const ROTEIROS_DO_V3 = ['hoje-agencia', 'hoje-criacao', 'hoje-coordenacao', 'hoje-tarefas'] as const;
export function roteiroDaTela(id: string, nome: string, existe: (s: string) => boolean): { id: string; nome: string; resumo: string; passos: Passo[] } | null {
  const t = TELAS_DO_SISTEMA_ATUAL.find((x) => x.id === id);
  return t ? { id: t.id, nome: t.nome, resumo: t.resumo || '', passos: converter(t.passos, nome, existe, id.startsWith('hoje-') ? '' : id) } : null;
}
export const resumoDoRoteiro = (id: string) => { const t = TELAS_DO_SISTEMA_ATUAL.find((x) => x.id === id); return t ? { id: t.id, nome: t.nome, resumo: t.resumo || '' } : null; };
// A tela aberta agora → a chave do roteiro dela.
export const chaveDaTela = (rota: string, visaoDoHoje: string) => (rota === 'tarefas' ? 'hoje-tarefas' : rota === 'hoje' ? `hoje-${visaoDoHoje === 'tarefas' ? 'tarefas' : visaoDoHoje}` : ROTEIRO_DA_ROTA[rota] || '');
// O roteiro que vale agora: o Hoje e a Produção avisam o deles (dependem da aba aberta); as outras telas, pela rota.
export const telaDoPasseio = (rota: string, avisada: string) => (rota === 'hoje' || rota === 'tarefas' ? (avisada.startsWith('hoje-') ? avisada : '') : rota === 'gestor' ? (ROTEIROS_DA_PRODUCAO.includes(avisada) ? avisada : '') : ROTEIRO_DA_ROTA[rota] || '');

// O QUE JÁ FOI VISTO (só neste navegador).
export type Vistos = { passeios: Record<string, unknown>; dicas: Record<string, unknown>; semDicas?: boolean };
export const chaveDoPasseio = (pessoaId: string | number | undefined) => `vybe.tour.${String(pessoaId || '') || 'anon'}`;
export const passeioDaTela = (id: string) => `tela:${id}`; // a chave de cada roteiro de tela, como no sistema atual
export function lerVistos(cru: string | null): Vistos {
  try { const v = JSON.parse(cru || '{}'); return { passeios: v && typeof v.passeios === 'object' && v.passeios ? v.passeios : {}, dicas: v && typeof v.dicas === 'object' && v.dicas ? v.dicas : {}, semDicas: Boolean(v?.semDicas) }; }
  catch { return { passeios: {}, dicas: {} }; }
}
export const marcarVisto = (v: Vistos, passeio: string, quando: string): Vistos => ({ ...v, passeios: { ...v.passeios, [passeio]: quando } });
// O roteiro de uma tela só abre sozinho depois do passeio de boas-vindas e uma vez só.
export const abreSozinho = (v: Vistos, tela: string) => Boolean(v.passeios[PASSEIO]) && !v.passeios[passeioDaTela(tela)];
