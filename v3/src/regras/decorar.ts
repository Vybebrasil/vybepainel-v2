// DECORAR A MINHA SALA (inventário v3/inventario/minha-sala.md §5): pôr, mover, girar e guardar móveis, e trocar o
// piso e a parede. Mexer nas peças dentro do 3D é do motor (mundo/quarto.mjs, iniciarEdicao); aqui ficam o inventário,
// o rascunho com desfazer e refazer, o que vai ao servidor e os textos. Nada vale até salvar. Só com o que a pessoa já
// tem: a Loja é outra tela.
import { pl } from './clientes.ts';
import { PISO, type Item } from './quarto.ts';

// ---------- quem pode ----------
export type Base = { demo?: boolean; convidado?: boolean; eu?: string | number; salas?: { id: string; pessoa_id?: string | number | null }[]; mapa?: { editavel?: boolean; camadas?: Record<string, { itens?: Item[]; versao?: number } | undefined> }; economia?: Economia; quartos?: { essenciais?: string[] }; equipe?: { id: string | number; perfil?: Record<string, unknown> }[] } | null | undefined;
export type Economia = { disponivel?: boolean; motivo?: string; inventario?: { classe: string; quantidade: number }[]; essenciais?: string[]; saldo?: number };
// Só o dono decora a própria sala (quem administra não decora a de outro), e só sala pessoal.
export const podeDecorar = (b: Base, zona: string) => Boolean(b && /^sala-\d+$/.test(zona) && !b.convidado && (b.mapa?.editavel || b.demo) && b.salas?.some((s) => s.id === zona && s.pessoa_id != null && String(s.pessoa_id) === String(b.eu)));

// ---------- piso e parede ----------
export const PISOS: [string, string][] = [['', 'Padrão da sala'], ['madeira', 'Madeira escura'], ['clara', 'Madeira clara'], ['concreto', 'Concreto'], ['carpete', 'Carpete azul'], ['preto', 'Preto'], ['cafe', 'Porcelanato'], ['verde', 'Verde'], ['deck', 'Deck'], ['lareira', 'Tijolo'], ['cinema', 'Azul-noite'], ['pista', 'Roxo'], ['marmore', 'Mármore'], ['gramado', 'Grama'], ['nogueira', 'Nogueira'], ['vinho', 'Vinho']];
export const PAREDES: [string, string][] = [['', 'Cor da sala'], ['#ff8a35', 'Laranja'], ['#ffb347', 'Damasco'], ['#ffd166', 'Amarelo'], ['#ff6fa8', 'Rosa'], ['#e05a5a', 'Vermelho'], ['#b48cff', 'Lilás'], ['#7c6cff', 'Violeta'], ['#5aa9ff', 'Azul'], ['#5ad1e6', 'Turquesa'], ['#7ee08a', 'Verde-claro'], ['#3fb68b', 'Verde'], ['#e8e8ee', 'Gelo'], ['#8a8f9c', 'Cinza']];
export const corDoPiso = (id: string) => PISO[id]?.[0] || '';
// Os 14 campos de acabamento que o servidor espera, como estavam no perfil; o Decorar só muda o piso e a parede.
const CAMPOS = ['sala_piso', 'sala_parede', 'sala_piso_plano', 'sala_parede_plano', 'sala_pisos', 'sala_paredes', 'sala_paredes_texturas', 'sala_taca', 'sala_luz', 'sala_porta', 'sala_sem_paredes', 'sala_espessura_parede', 'sala_espessura_piso', 'sala_altura_parede'] as const;
export type Decoracao = Record<(typeof CAMPOS)[number], string | boolean>;
export const acabamento = (perfil: Record<string, unknown> | null | undefined): Decoracao => Object.fromEntries(CAMPOS.map((k) => [k, k === 'sala_sem_paredes' ? perfil?.[k] === true : perfil?.[k] == null ? '' : String(perfil[k])])) as Decoracao;
// Escolher um piso vale para a sala toda: a pintura feita ladrilho a ladrilho sai.
export const comPiso = (d: Decoracao, id: string): Decoracao => ({ ...d, sala_piso: id, sala_pisos: '' });
export const comParede = (d: Decoracao, cor: string): Decoracao => ({ ...d, sala_parede: cor });
export const NOTA_DO_PISO = 'O piso vale para a sala toda; a pintura feita ladrilho a ladrilho no Escritório sai.', NOTA_DA_PAREDE = 'A cor das paredes da sala. Trechos pintados um a um no Escritório continuam como estão.';

// ---------- peças de parede ----------
// A ficha do móvel diz se é de parede (bit 16); a imagem enviada pela equipe fica onde está.
export const tipoDeParede = (classe: string, fisica: Record<string, [number, number?] | undefined>) => (/^vybeimg_/.test(classe) ? 'imagem' : (fisica[classe]?.[0] || 0) & 16 ? 'parede' : '');
// Onde a peça de parede encosta: a parede do fundo (direção 4) ou a da esquerda (direção 2), a mais perto do ponto.
export function lugarParede(x: number, y: number, fx: number, fy: number, w: number, h: number) { if (x < 0 || y < 0 || x >= w || y >= h) return null; const op = [...(y === 0 ? [{ dist: fy - y, dir: 4 }] : []), ...(x === 0 ? [{ dist: fx - x, dir: 2 }] : [])]; return op.length ? { lx: x, ly: y, dir: op.sort((a, b) => a.dist - b.dist)[0].dir } : null; }

// ---------- o inventário ----------
// "Guardados": o que a pessoa tem menos o essencial e as imagens; livres = o que tem menos o que já está nesta sala e no segundo andar.
export function guardados(e: Economia | null | undefined, essenciais: string[], itens: Item[], outroAndar: Item[], nomeDe: (classe: string) => string) { const fora = new Set([...essenciais, ...(e?.essenciais || [])]), postos = (c: string) => [...itens, ...outroAndar].filter((i) => i?.[0] === c).length;
  return (e?.inventario || []).filter((i) => i.quantidade > 0 && !fora.has(i.classe) && !/^vybeimg_/.test(i.classe)).map((i) => { const livres = Math.max(0, i.quantidade - postos(i.classe)); return { classe: i.classe, nome: nomeDe(i.classe), total: i.quantidade, livres, rotulo: livres ? pl(livres, 'livre', 'livres') : 'todas na sala' }; }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); }
export const vazioDosGuardados = (e: Economia | null | undefined) => (e?.disponivel === false ? ['A loja ainda não está disponível', e.motivo || 'Os itens guardados aparecem aqui assim que ela estiver.'] : ['Nada guardado no inventário', 'Os móveis que você compra na Loja aparecem aqui para pôr na sala.']);
export const naSala = (itens: Item[], nomeDe: (classe: string) => string) => itens.map((it, i) => ({ i, classe: it[0], nome: /^vybeimg_/.test(it[0]) ? 'Imagem da equipe' : nomeDe(it[0]) }));
export const SEM_UNIDADE = 'Todas as unidades deste móvel já estão na sala. Compre outra na Loja.';
export const avisoDeSegurar = (tipo: string) => (tipo === 'parede' ? 'Clique no piso encostado numa parede para pendurar.' : 'Clique no chão da sala para pôr. R gira antes de pôr.');
export const avisoDaMudanca = (tipo: string | undefined, nome: string) => (tipo === 'por' ? `${nome} na sala. Arraste para ajustar; R gira.` : tipo === 'guardar' ? `${nome} saiu da sala e volta ao inventário quando você salvar.` : '');

// ---------- o rascunho: desfazer, refazer, saber se mudou ----------
export type Foto = { itens: Item[]; decoracao: Decoracao };
export type Rascunho = { passos: Foto[]; futuro: Foto[]; inicial: string };
const LIMITE = 80, copia = (f: Foto): Foto => ({ itens: f.itens.map((i) => [...i] as Item), decoracao: { ...f.decoracao } });
export const abrirRascunho = (f: Foto): Rascunho => ({ passos: [copia(f)], futuro: [], inicial: JSON.stringify(f) });
export const agora = (r: Rascunho) => r.passos[r.passos.length - 1];
export const registrar = (r: Rascunho, f: Foto): Rascunho => (JSON.stringify(f) === JSON.stringify(agora(r)) ? r : { ...r, passos: [...r.passos, copia(f)].slice(-LIMITE), futuro: [] });
export const desfazer = (r: Rascunho): Rascunho => (r.passos.length > 1 ? { ...r, passos: r.passos.slice(0, -1), futuro: [agora(r), ...r.futuro] } : r);
export const refazer = (r: Rascunho): Rascunho => (r.futuro.length ? { ...r, passos: [...r.passos, r.futuro[0]], futuro: r.futuro.slice(1) } : r);
export const mudou = (r: Rascunho) => JSON.stringify(agora(r)) !== r.inicial;
// MS-8: um nome só para cada coisa: "Salvar a sala" e "Sair" (que pergunta quando há mudança).
export const estado = (r: Rascunho, salvando: boolean) => (salvando ? 'Salvando…' : mudou(r) ? 'Mudanças sem salvar' : 'Tudo salvo');
export const PERGUNTA_DE_SAIR = { titulo: 'Sair sem salvar?', texto: 'As mudanças desta decoração não ficam na sala.', confirmar: 'Sair sem salvar', perigo: true };

// ---------- salvar ----------
export const corpoDeSalvar = (zona: string, f: Foto, versao: number) => ({ camada: zona, itens: f.itens, versao, decoracao: f.decoracao });
export const erroDeSalvar = (status: number | undefined, msg: string) => (status === 409 ? `${msg || 'Alguém salvou esta área antes.'} Suas mudanças continuam aqui.` : msg || 'Não foi possível salvar.');
export const DICA = 'Escolha um móvel guardado e clique no chão da sala; arraste para mudar de lugar, R gira e Delete guarda. Nada vale até salvar.';
