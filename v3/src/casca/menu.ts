// O menu do Vybe OS v3. Mesmos módulos, ids, nomes e dicas do trilho do sistema atual (TRILHO, vybe-mundo.js):
// tests/v3-menu.test.mjs cobra que os dois continuem iguais enquanto a migração durar.
// pronta: a tela já existe no v3. Sem isso, o módulo abre a tela "em migração", com o caminho para o sistema atual.
export type Sub = { id: string; nome: string; dica: string };
export type Item = {
  id: string; nome: string; dica: string; icone: string; grupo?: 'Operação' | 'Negócio' | 'Time' | 'Vybe';
  sub?: Sub[]; url?: string; soDono?: boolean; pronta?: boolean;
};

export const MENU: Item[] = [
  { id: 'hoje', nome: 'Hoje', dica: 'Seu dia', pronta: true, icone: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' },
  { id: 'setor:producao', grupo: 'Operação', nome: 'Produção', dica: 'Entregas, tarefas, projetos, agenda, aprovação, arte e parceiros', icone: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', sub: [
    { id: 'gestor', nome: 'Painel de trabalho', dica: 'Prioridades, prazos, agenda da semana e capacidade' },
    { id: 'tarefas', nome: 'Minhas tarefas', dica: 'Sua fila, na ordem do dia' },
    { id: 'demandas', nome: 'Demandas', dica: 'Todas as demandas, por grupo e status' },
    { id: 'projetos', nome: 'Projetos pontuais', dica: 'Eventos, lançamentos e sites, com a carga da equipe' },
    { id: 'agenda', nome: 'Agenda e captações', dica: 'Produção e agenda de captações' },
    { id: 'conteudo', nome: 'Aprovação de conteúdo', dica: 'Atração, educação e conversão de cada cliente; link de aprovação' },
    { id: 'planejamentos', nome: 'Planejamentos', dica: 'O planejamento de cada cliente para revisar, editar, aprovar e enviar' },
    { id: 'direcao', nome: 'Direção de arte', dica: 'Fila, radar e revisão das peças' },
    { id: 'fornecedores', nome: 'Fornecedores', dica: 'Gráficas, audiovisual, eventos, com BV' },
    { id: 'impressoes', nome: 'Impressões', dica: 'Da arte à entrega na gráfica: etapa, fornecedor e prazo' },
    { id: 'creators', nome: 'Creators', dica: 'Influenciadores de Irecê e região' },
  ] },
  { id: 'setor:clientes', grupo: 'Operação', nome: 'Clientes', dica: 'Carteira, saúde, onboarding e reuniões', icone: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', sub: [
    { id: 'clientes', nome: 'Gestão de clientes', dica: 'Todos os clientes, fichas e o cérebro de cada um' },
    { id: 'carteira', nome: 'Saúde da carteira', dica: 'Nota de saúde, risco e clientes prioritários' },
    { id: 'onboarding', nome: 'Onboarding', dica: 'Cliente novo ou contrato novo: cadastro, questionário, kickoff e checklist' },
    { id: 'reunioes', nome: 'Reuniões', dica: 'Reuniões da semana, atas e a gravação do áudio' },
  ] },
  { id: 'vybehub', grupo: 'Operação', nome: 'VybeHub', dica: 'Portal e resultados dos clientes', url: 'https://vybehub.vercel.app/', icone: '<path d="M4 5v14h16"/><path d="M8 15l3-4 3 2 4-6"/>' },
  { id: 'setor:comercial', grupo: 'Negócio', nome: 'Comercial', dica: 'CRM, conversas, produtos, orçamentos, contratos e churn', icone: '<path d="M3 11l18-7-7 18-2-8z"/>', sub: [
    { id: 'funil', nome: 'CRM e funil', dica: 'Leads, propostas, ganhos e motivos de perda' },
    { id: 'conversas', nome: 'Conversas', dica: 'O WhatsApp da Vybe: quem espera resposta (só leitura)' },
    { id: 'pacotes', nome: 'Produtos e pacotes', dica: 'A esteira de produtos da Vybe, com custo e margem' },
    { id: 'orcamentos', nome: 'Orçamentos', dica: 'Propostas a partir dos pacotes' },
    { id: 'contratos', nome: 'Contratos', dica: 'Valor, início e renovações em breve' },
    { id: 'churn', nome: 'Churn', dica: 'Quem saiu, por quê, receita perdida e retenção' },
  ] },
  { id: 'setor:financas', grupo: 'Negócio', nome: 'Finanças', dica: 'O dinheiro da Vybe', soDono: true, icone: '<path d="M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6"/>', sub: [
    { id: 'fin_hoje', nome: 'Hoje', dica: 'O que entrou, o que falta entrar, o que já pagou e o que falta pagar' },
    { id: 'fin_movimento', nome: 'Movimento', dica: 'Extrato, cartão, fixos e previsto, com a fila de conferir' },
    { id: 'fin_clientes', nome: 'Clientes', dica: 'Cada cliente mês a mês, com a margem real e a ficha' },
    { id: 'fin_pessoas', nome: 'Pessoas', dica: 'Combinado × o que cada pessoa recebeu, o vale e o desconto no salário' },
    { id: 'fin_assinaturas', nome: 'Assinaturas', dica: 'Programas e softwares: quanto custam e se já foram pagos' },
    { id: 'fin_analise', nome: 'Análise', dica: 'DRE, recorrente, margem por cliente, a receber, orçamento e histórico' },
    { id: 'fin_projecao', nome: 'Projeção', dica: 'Pessimista, base e otimista para 12 meses, fôlego e E se' },
    { id: 'fin_fechamento', nome: 'Fechamento', dica: 'O checklist do mês e o resumo para a contabilidade' },
  ] },
  { id: 'setor:gestao', grupo: 'Negócio', nome: 'Gestão', dica: 'Gestão da Vybe', icone: '<path d="M4 19h16"/><path d="M6 15l4-5 3 3 5-7"/><circle cx="18" cy="6" r="1.6"/>', sub: [
    { id: 'gestao', nome: 'Visão geral', dica: 'Agora, semana, clientes, time e bots, histórico e projeção' },
    { id: 'diario', nome: 'Diário', dica: 'O diário da operação' },
    { id: 'performance', nome: 'Performance', dica: 'Entregas, prazo, tempo, fluxo, processos, departamentos e pessoas' },
    { id: 'ai-usage', nome: 'IA e custos', dica: 'Uso e custo da IA (quem administra)' },
    { id: 'automacoes', nome: 'Automações', dica: 'Regras que movem as demandas sozinhas' },
    { id: 'conta', nome: 'Conta e equipe', dica: 'Sua conta, acessos e a equipe' },
  ] },
  { id: 'setor:midia', grupo: 'Negócio', nome: 'Mídia', dica: 'Meta, Google Ads e site dos clientes, com o Ícaro', soDono: true, icone: '<path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>', sub: [
    { id: 'midia', nome: 'Carteira de mídia', dica: 'Cada cliente canal por canal e o que pede atenção' },
  ] },
  { id: 'setor:pessoas', grupo: 'Time', nome: 'Recursos Humanos', dica: 'Produtividade, pedidos, recrutamento e documentos', icone: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14 20c0-2.5 1.5-4.5 4-4.5s3 1.5 3 4.5"/>', sub: [
    { id: 'produtividade', nome: 'Produtividade', dica: 'Score, ranking, metas e conquistas do time' },
    { id: 'rh', nome: 'Pedidos e calendário', dica: 'Pedidos ao RH, aniversários, férias e clima' },
    { id: 'recrutamento', nome: 'Recrutamento', dica: 'Vagas e candidatos' },
    { id: 'documentos', nome: 'Documentos', dica: 'Contratos e documentos do time' },
  ] },
  { id: 'equipe', grupo: 'Time', nome: 'Equipe online', dica: 'Quem está online, conversa, recados, missões e ranking', icone: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="18" cy="8" r="2"/>' },
  { id: 'academy', grupo: 'Time', nome: 'Academy', dica: 'Trilhas de treinamento da Vybe', icone: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11v5c3 2 7 2 10 0v-5"/>' },
  { id: 'agentes', grupo: 'Time', nome: 'Agentes', dica: 'Quem é quem, rotina e atribuições', icone: '<rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"/><path d="M3 13v2M21 13v2"/>' },
  { id: 'setor:toolkit', grupo: 'Vybe', nome: 'Toolkit', dica: 'QR Code, link do WhatsApp e calculadora de ROI', icone: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>', sub: [
    { id: 'toolkit', nome: 'Visão geral', dica: 'As ferramentas e o que você usou por último' },
    { id: 'qr', nome: 'QR Code', dica: 'QR para peça impressa, cardápio e evento' },
    { id: 'whatsapp-link', nome: 'Link do WhatsApp', dica: 'Link com mensagem pronta para bio e anúncio' },
    { id: 'roi', nome: 'Calculadora de ROI', dica: 'Quantas vendas pagam a Vybe e o retorno esperado' },
  ] },
  { id: 'centro', grupo: 'Vybe', nome: 'Centro', dica: 'A Vybe no meio e os clientes ao redor, com o status de cada um', icone: '<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M9 20v-6h6v6"/>' },
  { id: 'predio', grupo: 'Vybe', nome: 'Prédio', dica: 'Setores e agentes de cada andar', icone: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 7h6M9 11h6M9 15h6"/>' },
  { id: 'minha-sala', grupo: 'Vybe', nome: 'Minha sala', dica: 'O seu quarto do Escritório em voxel, com a chamada da sala', icone: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>' },
  { id: 'jogos', grupo: 'Vybe', nome: 'Jogos', dica: 'Sinuca, xadrez, pôquer, dominó, dama, velha e truco', icone: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M15.5 12h.01M18 14h.01"/>' },
  { id: 'loja', grupo: 'Vybe', nome: 'Loja', dica: 'Móveis para a sua sala com VybeCoins, o seu inventário e a carteira', icone: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>' },
  { id: 'ranking', grupo: 'Vybe', nome: 'Ranking', dica: 'XP do trabalho, superação e campeões', icone: '<path d="M4 20V12h4v8M10 20V6h4v14M16 20v-6h4v6"/>' },
  { id: 'conquistas', grupo: 'Vybe', nome: 'Conquistas', dica: 'Conquistas, troféus e títulos', icone: '<circle cx="12" cy="9" r="5"/><path d="M9 13l-2 8 5-3 5 3-2-8"/>' },
];

export const GRUPOS = ['Operação', 'Negócio', 'Time', 'Vybe'] as const;
export const COR_DO_GRUPO: Record<string, string> = {
  'Operação': 'var(--d3-mod-operacao-claro)', 'Negócio': 'var(--d3-mod-negocio-claro)', 'Time': 'var(--d3-mod-time-claro)', 'Vybe': 'var(--d3-mod-vybe-claro)',
};

// Onde uma rota mora: o item do trilho e, se for o caso, o submódulo.
// O Radar das peças é uma tela dentro da Direção de arte, e os Roteiros, dentro da Agenda: no trilho e no topo, vale o lugar delas.
const DENTRO_DE: Record<string, string> = { radar: 'direcao', roteiros: 'agenda', feed: 'agenda', 'calendario-pecas': 'agenda' };
export function acharRota(id: string): { item: Item; sub?: Sub } | null {
  id = DENTRO_DE[id] || id;
  for (const item of MENU) {
    if (item.id === id) return { item };
    const sub = item.sub?.find((s) => s.id === id); if (sub) return { item, sub };
  }
  return null;
}
