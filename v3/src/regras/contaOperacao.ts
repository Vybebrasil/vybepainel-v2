// GESTÃO › CONTA E EQUIPE, as partes da OPERAÇÃO (inventário v3/inventario/gestao-ia-automacoes-conta.md §5.3 e §5.4),
// só de quem administra: Clientes (renomear, tirar do painel, trazer de volta), Opções das fichas, Credenciais e
// Manutenção. Acidentes corrigidos (GC-n do inventário) estão marcados no ponto.
import { pl } from './clientes.ts';

export type Parte = 'clientes' | 'opcoes' | 'credenciais' | 'manutencao';
export const PARTES: { id: Parte; nome: string; sub: string }[] = [{ id: 'opcoes', nome: 'Opções das fichas', sub: 'as listas das fichas' }, { id: 'manutencao', nome: 'Manutenção', sub: 'limpeza e conferência' }, { id: 'clientes', nome: 'Clientes', sub: 'renomear, tirar do painel e trazer de volta' }, { id: 'credenciais', nome: 'Credenciais', sub: 'só quem administra vê' }];
export const TITULO: Record<Parte, string> = { clientes: 'Clientes', opcoes: 'Opções das fichas', credenciais: 'Credenciais dos clientes', manutencao: 'Manutenção' };

// ---------- Clientes ----------
export type Cliente = { id: string | number; nome: string; ativo?: boolean; conteudos?: number };
export const TEXTO_DOS_CLIENTES = 'Cliente não se apaga, se desativa: apagar arrastaria junto o vínculo de todo conteúdo histórico dele. Desativado some das telas e continua no histórico.';
export const clientes = (l: Cliente[]) => ({ resumo: `${pl(l.filter((c) => c.ativo !== false).length, 'ativo', 'ativos')} · ${l.filter((c) => c.ativo === false).length} fora do painel`,
  linhas: [...l].sort((a, b) => Number(b.ativo !== false) - Number(a.ativo !== false) || a.nome.localeCompare(b.nome, 'pt-BR')).map((c) => ({ id: String(c.id), nome: c.nome, ativo: c.ativo !== false, sub: `${c.conteudos != null ? `${pl(c.conteudos, 'conteúdo', 'conteúdos')} · ` : ''}${c.ativo !== false ? 'aparece no painel' : 'fora do painel'}` })) });
// GC-13: renomear confere nome vazio, igual e repetido antes de mandar.
export const recusaDoNome = (l: Cliente[], id: string, nome: string) => { const n = nome.trim(), atual = l.find((c) => String(c.id) === id); return !n ? 'Escreva o novo nome.' : n.length > 120 ? 'Nome: máximo de 120 caracteres.' : atual && atual.nome === n ? 'O nome é o mesmo de antes.' : l.some((c) => String(c.id) !== id && c.nome.trim().toLowerCase() === n.toLowerCase()) ? `Já existe um cliente chamado "${n}".` : ''; };
export const corpoDeRenomear = (id: string, nome: string) => ({ acao: 'renomear', id, nome: nome.trim() });
// GC-14: o mesmo gesto do "subsolo" das pessoas; aqui o texto diz o que acontece com o cliente.
export const perguntaDeTirar = (nome: string) => ({ titulo: `Tirar ${nome} do painel?`, texto: 'O histórico dele continua; ele só deixa de aparecer nas telas e não pode receber conteúdo novo. Dá para trazer de volta.', confirmar: 'Tirar do painel', perigo: true });
export const corpoDoCiclo = (id: string, volta: boolean) => ({ acao: volta ? 'ativar' : 'desativar', id });
export const avisoDoCiclo = (nome: string, volta: boolean) => (volta ? `${nome} de volta ao painel.` : `${nome} fora do painel.`);

// ---------- Opções das fichas ----------
export type Opcao = { coluna_id?: string; chave: string; rotulo: string; indice?: number; ativa?: boolean; so_vybe?: boolean };
export type Opcoes = { colunas?: Record<string, string>; opcoes?: Opcao[]; captacao?: Opcao[] };
export const TEXTO_DAS_OPCOES = 'Desligar uma opção tira ela dos seletores sem apagar nada: peças que já a usam continuam mostrando.';
// GC-20: os títulos que vêm crus do quadro antigo ganham nome legível.
const TITULO_DA_COLUNA: Record<string, string> = { Priority: 'Prioridade (quadro de produção)', '🎙️ OFF': 'OFF (locução)' };
export function opcoes(d: Opcoes) { const ficha = (o: Opcao) => ({ chave: o.chave, rotulo: o.rotulo, ativa: o.ativa !== false, soVybe: Boolean(o.so_vybe) }), ordem = (a: Opcao, b: Opcao) => (a.indice ?? 0) - (b.indice ?? 0);
  return [...Object.entries(d.colunas || {}).map(([coluna, t]) => ({ coluna, titulo: TITULO_DA_COLUNA[t] || t, podeCriar: true, nota: '', itens: (d.opcoes || []).filter((o) => o.coluna_id === coluna).sort(ordem).map(ficha) })),
    ...(d.captacao ? [{ coluna: 'captacao', titulo: 'Captação', podeCriar: false, nota: 'catálogo interno: dá para ligar e desligar, não para criar', itens: [...d.captacao].sort(ordem).map(ficha) }] : [])]; }
export const corpoDeAlternar = (coluna: string, chave: string) => ({ acao: 'alternar', coluna, chave });
// GC-13: desligar pergunta (some dos seletores de todo mundo); ligar, não.
export const perguntaDeDesligar = (rotulo: string) => ({ titulo: `Desligar "${rotulo}"?`, texto: 'Sai dos seletores de todo mundo na hora. As peças que já usam continuam mostrando, e dá para ligar de novo.', confirmar: 'Desligar' });
export const avisoDeAlternar = (rotulo: string, ligada: boolean) => `"${rotulo}" ${ligada ? 'ligada' : 'desligada'}.`;
export const recusaDaOpcao = (itens: { rotulo: string }[], rotulo: string) => { const n = rotulo.trim(); return !n ? 'Escreva o nome da opção.' : n.length > 40 ? 'O nome precisa caber em 40 caracteres.' : itens.some((o) => o.rotulo.trim().toLowerCase() === n.toLowerCase()) ? `"${n}" já está na lista.` : ''; };
export const corpoDeCriar = (coluna: string, rotulo: string) => ({ acao: 'criar', coluna, rotulo: rotulo.trim() });

// ---------- Credenciais ----------
export type Acesso = { id: string | number; nome: string; cliente?: string | null; pasta_drive?: string | null; link?: string | null; tem_documento?: boolean; tamanho?: number };
const soHttps = (u?: string | null) => (/^https:\/\//i.test(String(u || '')) ? String(u) : '');
export function credenciais(l: Acesso[]) { const sem = l.filter((a) => !a.tem_documento).length;
  // GC-12: quem vê é quem administra (donos e coordenação), e a tela diz que ninguém registra quem abriu.
  return { texto: `Guardadas no sistema da própria Vybe. Quem administra vê: os donos e a coordenação. ${sem ? `${sem === 1 ? '1 cliente está' : `${sem} clientes estão`} sem documento: falta preencher no cadastro. ` : ''}O conteúdo só é buscado quando você toca, um de cada vez, e some sozinho depois de dois minutos. O sistema não registra quem abriu.`,
    linhas: l.map((a) => ({ id: String(a.id), nome: a.nome.replace(/^Dados\s*&\s*Acessos\s*-\s*/i, ''), sub: [a.cliente || 'sem cliente vinculado', a.tem_documento ? `documento com ${pl(a.tamanho || 0, 'caractere', 'caracteres')}` : 'sem documento', soHttps(a.pasta_drive) ? 'tem pasta no Drive' : ''].filter(Boolean).join(' · '), temDocumento: Boolean(a.tem_documento), drive: soHttps(a.pasta_drive), link: soHttps(a.link) })) }; }
export const TEMPO_DA_CREDENCIAL = 120_000;

// ---------- Manutenção ----------
export const TEXTO_DA_MANUTENCAO = 'Arquivo enviado pelo painel só mostra prévia se estiver liberado para leitura por link no Drive. Os que subiram antes dessa liberação existir aparecem como "Prévia indisponível". Abrir a peça já conserta os dela.';
export type Lote = { liberados?: number; falharam?: { nome: string; erro?: string }[]; faltam?: number };
export type Previas = { voltas: number; liberados: number; falharam: string[]; faltam: number };
export const PREVIAS_INICIO: Previas = { voltas: 0, liberados: 0, falharam: [], faltam: 0 };
export const MAX_VOLTAS = 40;
export const somarLote = (p: Previas, r: Lote): Previas => ({ voltas: p.voltas + 1, liberados: p.liberados + (r.liberados || 0), falharam: [...p.falharam, ...(r.falharam || []).map((f) => f.nome)], faltam: r.faltam || 0 });
// Para quando não falta mais, quando um lote não liberou nada (só falhas) ou no limite de voltas.
export const continuar = (p: Previas, r: Lote) => p.faltam > 0 && (r.liberados || 0) > 0 && p.voltas < MAX_VOLTAS;
export const avisoDasPrevias = (p: Previas) => `${p.liberados === 1 ? '1 prévia liberada' : `${p.liberados} prévias liberadas`}.${p.liberados ? ' Recarregue a peça para ver.' : ''}${p.falharam.length ? ` ${p.falharam.length === 1 ? '1 não deu' : `${p.falharam.length} não deram`}: ${p.falharam.slice(0, 5).join(', ')}${p.falharam.length > 5 ? '…' : ''}.` : ''}${p.faltam > 0 ? ` Ainda ${p.faltam === 1 ? 'falta 1' : `faltam ${p.faltam}`}: toque de novo.` : ''}`;
// GC-16: o aviso não afirma mais que "as Notas já podem ser usadas", seja o que for que a conferência fez.
export const AVISO_DA_ESTRUTURA = 'Estrutura do banco conferida: o que faltava foi criado, e nada do que existia foi alterado.';
export const perguntaDaEstrutura = { titulo: 'Conferir a estrutura do banco?', texto: 'Cria o que falta de estrutura nova no banco de produção. Não apaga nem altera nada do que já existe.', confirmar: 'Conferir' };
