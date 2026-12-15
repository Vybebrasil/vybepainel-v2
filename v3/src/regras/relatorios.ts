// RELATÓRIOS (inventário v3/inventario/relatorios.md): o relatório técnico de cada módulo, em A4, para imprimir ou
// salvar em PDF. O motor e os 15 relatórios são os do sistema atual (vybe-relatorio*.js: as contas e os textos não são
// reescritos); o v3 entrega os dados, mostra o documento ANTES de imprimir (RE-2) e diz o que falhou. Aqui fica o que
// a casca precisa saber sem baixar o motor: que relatório vale para cada tela, quem pode e os períodos.
// tests/v3-relatorios.test.mjs confere esta lista contra o que os arquivos do sistema atual registram.
export type Acesso = 'todos' | 'donos' | 'dinheiro';
export type Aba = { id: string; nome: string; acesso: Acesso; porAlvo?: boolean };
export type Modulo = { id: string; nome: string; telas: string[]; acesso: Acesso; agente: string; abas: Aba[] };
const aba = (id: string, nome: string, acesso: Acesso = 'todos', porAlvo = false): Aba => ({ id, nome, acesso, ...(porAlvo ? { porAlvo } : {}) });
export const MODULOS: Modulo[] = [
  { id: 'producao', nome: 'Produção', telas: ['setor:producao', 'gestor', 'projetos'], acesso: 'todos', agente: 'Heitor', abas: [aba('semana', 'Semana'), aba('mes', 'Mês'), aba('feed', 'Feed'), aba('grupos', 'Grupos'), aba('equipe', 'Equipe')] },
  { id: 'demandas', nome: 'Demandas', telas: ['demandas'], acesso: 'todos', agente: 'Heitor', abas: [] },
  { id: 'equipe', nome: 'Equipe', telas: ['equipe'], acesso: 'todos', agente: 'Heitor', abas: [] },
  { id: 'performance', nome: 'Performance', telas: ['performance'], acesso: 'donos', agente: 'Alex', abas: [] },
  { id: 'midia', nome: 'Mídia', telas: ['setor:midia', 'midia'], acesso: 'dinheiro', agente: 'Ícaro', abas: [aba('hoje', 'Hoje', 'dinheiro'), aba('carteira', 'Carteira de contas', 'dinheiro'), aba('investimento', 'Investimento', 'dinheiro'), aba('cliente', 'Um cliente', 'dinheiro', true)] },
  { id: 'rh', nome: 'Recursos Humanos', telas: ['setor:pessoas', 'produtividade', 'rh', 'recrutamento', 'documentos'], acesso: 'todos', agente: 'VYBES', abas: [aba('produtividade', 'Produtividade'), aba('rh', 'Pedidos ao RH'), aba('recrutamento', 'Recrutamento', 'donos'), aba('documentos', 'Documentos', 'donos')] },
  { id: 'comercial', nome: 'Comercial', telas: ['setor:comercial', 'funil', 'conversas', 'pacotes', 'orcamentos', 'contratos', 'churn'], acesso: 'donos', agente: 'VYBES', abas: [aba('funil', 'Funil', 'donos'), aba('orcamentos', 'Orçamentos', 'donos'), aba('contratos', 'Contratos', 'donos'), aba('churn', 'Churn', 'donos')] },
  { id: 'ranking', nome: 'Ranking', telas: ['ranking'], acesso: 'todos', agente: 'VYBES', abas: [] },
  { id: 'impressoes', nome: 'Impressões', telas: ['impressoes'], acesso: 'todos', agente: 'Nestor', abas: [] },
  { id: 'agenda', nome: 'Agenda e captações', telas: ['agenda'], acesso: 'todos', agente: 'Heitor', abas: [] },
  { id: 'aprovacao', nome: 'Aprovação', telas: ['conteudo', 'planejamentos'], acesso: 'todos', agente: 'Heitor', abas: [] },
  { id: 'direcao', nome: 'Direção de arte', telas: ['direcao'], acesso: 'todos', agente: 'Danilo', abas: [] },
  { id: 'clientes', nome: 'Clientes', telas: ['setor:clientes', 'clientes', 'carteira', 'onboarding', 'reunioes'], acesso: 'todos', agente: 'Mateus', abas: [aba('carteira', 'Saúde da carteira'), aba('onboarding', 'Onboarding'), aba('reunioes', 'Reuniões'), aba('cliente', 'Um cliente', 'todos', true)] },
  { id: 'gestao', nome: 'Gestão', telas: ['setor:gestao', 'gestao', 'diario', 'automacoes', 'conta'], acesso: 'donos', agente: 'Alex', abas: [] },
  { id: 'financas', nome: 'Finanças', telas: ['setor:financas', 'fin_hoje', 'fin_movimento', 'fin_clientes', 'fin_pessoas', 'fin_assinaturas', 'fin_analise', 'fin_projecao', 'fin_fechamento'], acesso: 'dinheiro', agente: 'Vorcaro',
    abas: [aba('fin_hoje', 'Hoje', 'dinheiro'), aba('fin_movimento', 'Movimento', 'dinheiro'), aba('fin_clientes', 'Clientes', 'dinheiro'), aba('fin_pessoas', 'Pessoas', 'dinheiro'), aba('fin_assinaturas', 'Assinaturas', 'dinheiro'), aba('fin_analise', 'Análise', 'dinheiro'), aba('fin_projecao', 'Projeção', 'dinheiro'), aba('fin_fechamento', 'Fechamento', 'dinheiro')] },
];

// Quem vê: todos; os donos e a coordenação; ou só os quatro donos (dinheiro). É a mesma régua do motor (acesso.dono = dono ou coordenação).
export type Pessoa = { dono: boolean; amplo: boolean };
export const pode = (a: Acesso, p: Pessoa) => a === 'todos' || (a === 'donos' ? p.amplo : p.dono);
// O relatório da tela aberta: o que cita a rota; senão, o do setor de onde a rota vem. RE-22: Projetos não ganha o relatório das peças.
export function relatorioDaRota(rota: string, setor: string, p: Pessoa): Modulo | null { if (rota === 'projetos') return null; const m = MODULOS.find((x) => x.telas.includes(rota)) || MODULOS.find((x) => Boolean(setor) && x.telas.includes(setor)); return m && pode(m.acesso, p) ? m : null; }
// "O quê": a aba que é a tela aberta vem primeiro e marcada; depois o módulo inteiro; depois as outras abas que a pessoa pode ver.
// A aba "Um cliente" pede de quem é o relatório (a lista vem de alvosDe).
export function oQue(m: Modulo, rota: string, p: Pessoa) { const abas = m.abas.filter((a) => pode(a.acesso, p)), aberta = abas.find((a) => !a.porAlvo && a.id === rota);
  return { opcoes: [...(aberta ? [{ valor: aberta.id, nome: `Só esta tela (${aberta.nome})` }] : []), { valor: '', nome: 'Módulo inteiro' }, ...abas.filter((a) => a !== aberta).map((a) => ({ valor: a.id, nome: a.porAlvo ? 'Só um cliente' : `Só ${a.nome}` }))], inicial: aberta?.id || '', temEscolha: abas.length > 0 }; }
export const PERIODOS = [['mes', 'Este mês'], ['mes_passado', 'Mês passado'], ['3m', 'Últimos 3 meses'], ['6m', 'Últimos 6 meses'], ['12m', 'Últimos 12 meses'], ['personalizado', 'Personalizado']] as const;
const somar = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const personalizadoInicial = (hoje: string) => ({ de: somar(hoje, -29), ate: hoje });
export const problemaDoPeriodo = (chave: string, de: string, ate: string) => (chave !== 'personalizado' ? '' : !de || !ate ? 'Escolha as duas datas.' : de > ate ? 'A data "De" vem antes da data "Até".' : '');
export const opcoesDoMotor = (chave: string, de: string, ate: string, abaId: string, alvo: Alvo | null = null) => ({ periodo: chave === 'personalizado' ? { inicio: de, fim: ate } : chave, ...(abaId ? { aba: abaId } : {}), ...(alvo ? { alvo } : {}) });
// De quem é o relatório "Um cliente": na Mídia, as contas da carteira de mídia (pelo id da conta); em Clientes, os clientes ativos do cadastro.
export type Alvo = { id: string; nome: string };
export const pedeAlvo = (m: Modulo, abaId: string) => Boolean(m.abas.find((a) => a.id === abaId)?.porAlvo);
export function alvosDe(m: Modulo, cadastro: { id?: string | number; nome: string; ativo?: boolean; ativo_de_verdade?: boolean; nao_e_cliente?: boolean; status?: string | null }[], daMidia: { id: string | number; nome: string }[] | undefined): Alvo[] { const ativo = (c: (typeof cadastro)[number]) => (typeof c.ativo_de_verdade === 'boolean' ? c.ativo_de_verdade : c.ativo !== false && !c.nao_e_cliente && !/inativ/i.test(String(c.status || '')));
  return (m.id === 'midia' ? (daMidia || []).map((c) => ({ id: String(c.id), nome: String(c.nome) })) : cadastro.filter(ativo).map((c) => ({ id: String(c.id ?? c.nome), nome: String(c.nome) }))).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); }
export const SEM_ALVO = 'Escolha de quem é o relatório.';
// RE-4: o erro diz o que aconteceu, em vez de uma frase só para tudo.
export const erroDoRelatorio = (msg: string) => (/^Sem acesso/.test(msg) ? msg : /não montou a aba/.test(msg) ? `${msg} Gere o módulo inteiro.` : `Não deu para montar o relatório agora${msg ? ` (${msg})` : ''}. Tente de novo.`);
export const subtituloDaJanela = (m: Modulo) => `Com a análise de ${m.agente} · confira aqui e depois imprima ou salve em PDF`;
