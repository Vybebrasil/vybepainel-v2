// FORNECEDORES (Produção; fornecedoresM em vybe-mundo-comercial.js:1848-1931, lido por inteiro; servidor em
// server/comercial.js:289-306 e :478-492; inventário v3/inventario/fornecedores.md): gráficas, estúdios e parceiros com o
// BV e o contato. O que falta em cada cadastro, os filtros, os quatro números, "Pede ação", o cartão laranja do Nestor,
// "Por status", o mês com as gráficas e os corpos das gravações. Módulo puro.
export type Fornecedor = { id: string; nome: string; categoria: string; bv_percentual?: number | null; contato?: string | null; observacoes?: string | null; ativo: boolean; cidade?: string | null; uf?: string | null; telefone?: string | null;
  impressoes?: { abertas?: number; atrasadas?: number; entregues?: number } };
export type Categoria = { id: string; nome: string };
export type Impressao = { fornecedor_id?: string | number | null; etapa?: string; pedido_em?: string | null; valor?: number | null };
export type Entrega = { dias: number; entregues: number };

const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const semAcento = (t: unknown) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const pc = (v?: number | null) => (v == null ? '—' : `${String(v).replace('.', ',')}%`);
export const reais = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const semBv = (f: Fornecedor) => !(Number(f.bv_percentual) > 0);
export const semContato = (f: Fornecedor) => !String(f.contato || '').trim() && !String(f.telefone || '').trim();
export const incompleto = (f: Fornecedor) => semBv(f) || semContato(f);
export const abertas = (f: Fornecedor) => Number(f.impressoes?.abertas) || 0;
export const atrasadas = (f: Fornecedor) => Number(f.impressoes?.atrasadas) || 0;
export const entregues = (f: Fornecedor) => Number(f.impressoes?.entregues) || 0;
// "A e B" ou "A, B e mais N" (nomesM, :1759).
export const nomes = (l: { nome: string }[]) => { const n = l.slice(0, 2).map((x) => x.nome); return l.length > 2 ? `${n.join(', ')} e mais ${l.length - 2}` : n.join(' e '); };
export const iniciais = (nome: string) => nome.trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase();

// Os filtros: '' = todos, o id de uma categoria, ou um dos recortes com "+".
export type Recorte = '+imp' | '+bv' | '+contato' | '+falta' | '+ok' | '+atr';
export const RECORTES: Record<Recorte, [string, (f: Fornecedor) => boolean]> = { '+imp': ['Com impressão aberta', (f) => abertas(f) > 0], '+bv': ['Sem BV', semBv], '+contato': ['Sem contato', semContato], '+falta': ['Incompletos', incompleto], '+ok': ['Em dia', (f) => !incompleto(f)], '+atr': ['Com impressão atrasada', (f) => atrasadas(f) > 0] };
export const passa = (f: Fornecedor, chave: string) => (!chave ? true : chave in RECORTES ? RECORTES[chave as Recorte][1](f) : f.categoria === chave);
export const nomeDoFiltro = (chave: string, categorias: Categoria[]) => (!chave ? 'Todos' : chave in RECORTES ? RECORTES[chave as Recorte][0] : categorias.find((c) => c.id === chave)?.nome || chave);
// A busca olha o nome e o contato (filtrarFornecedores, shared/comercial-calculos.js:310); a lista sai na ordem do que
// falta: sem BV, depois só sem contato, depois em dia; dentro de cada grupo, por nome.
export function listar(ativos: Fornecedor[], chave: string, busca: string): Fornecedor[] {
  const b = semAcento(busca).trim(), l = ativos.filter((f) => passa(f, chave) && (!b || semAcento(`${f.nome} ${f.contato || ''}`).includes(b))).sort((a, z) => a.nome.localeCompare(z.nome, 'pt-BR'));
  return [...l.filter(semBv), ...l.filter((f) => !semBv(f) && semContato(f)), ...l.filter((f) => !incompleto(f))];
}

// A tela inteira.
export function montar(todos: Fornecedor[], categorias: Categoria[]) {
  const ativos = todos.filter((f) => f.ativo), porCat = (id: string) => ativos.filter((f) => f.categoria === id).length, cats = categorias.filter((c) => porCat(c.id) > 0).map((c) => ({ ...c, n: porCat(c.id) }));
  const bvs = ativos.filter(semBv), cts = ativos.filter(semContato), soCt = cts.filter((f) => !semBv(f)), pede = ativos.filter(incompleto), comImp = ativos.filter((f) => abertas(f) > 0), comAtr = ativos.filter((f) => atrasadas(f) > 0);
  const nAbertas = ativos.reduce((s, f) => s + abertas(f), 0), nAtr = comAtr.reduce((s, f) => s + atrasadas(f), 0);
  return { ativos, cats, bvs, cts, soCt, pede, comImp, comAtr, nAbertas, nAtr, nomeCat: (id: string) => categorias.find((c) => c.id === id)?.nome || id,
    // Nas fichas cabem as duas categorias com mais gente; as outras ficam em "Categorias", nos atalhos.
    noTopo: [...cats].sort((a, b) => b.n - a.n).slice(0, 2).map((c) => c.id) };
}
export type Quadro = ReturnType<typeof montar>;
export const subtitulo = (Q: Quadro) => `só donos e administração · ${pl(Q.ativos.length, 'ativo', 'ativos')} · ${Q.comImp.length ? `${Q.comImp.length} com impressão em andamento` : 'nenhuma impressão em andamento'}`;
export function numeros(Q: Quadro): { rotulo: string; n: number; sub: string; tom: '' | 'perigo'; filtro: string; dica: string }[] {
  return [{ rotulo: 'Fornecedores ativos', n: Q.ativos.length, sub: Q.cats.length ? pl(Q.cats.length, 'categoria', 'categorias') : 'nenhuma categoria', tom: '', filtro: '', dica: 'Mostrar todos' },
    { rotulo: 'Sem BV', n: Q.bvs.length, sub: 'bonificação não combinada', tom: Q.bvs.length ? 'perigo' : '', filtro: '+bv', dica: 'Mostrar só quem está sem BV' },
    { rotulo: 'Sem contato', n: Q.cts.length, sub: 'não dá para pedir orçamento', tom: '', filtro: '+contato', dica: 'Mostrar só quem está sem contato' },
    { rotulo: 'Impressões abertas', n: Q.nAbertas, sub: `${Q.nAtr ? `${pl(Q.nAtr, 'atrasada', 'atrasadas')} · ` : ''}${pl(Q.comImp.length, 'fornecedor', 'fornecedores')}`, tom: '', filtro: '+imp', dica: 'Mostrar só quem tem impressão em andamento' }];
}
// "Pede ação, na ordem": o número, o que é, o porquê e o que o botão faz (abrir um fornecedor, filtrar ou ir às impressões).
export type Pedido = { n: number; titulo: string; sub: string; botao: string; abre?: string; filtro?: string; impressoesDe?: string };
export function pedeAcao(Q: Quadro): Pedido[] {
  const nB = Q.bvs.length, nC = Q.cts.length;
  return [nB ? { n: nB, titulo: `${nB === 1 ? 'Fornecedor' : 'Fornecedores'} sem BV combinado`, sub: nomes(Q.bvs), botao: 'Registrar', abre: Q.bvs[0].id } : null,
    nC ? { n: nC, titulo: `${nC === 1 ? 'Fornecedor' : 'Fornecedores'} sem contato`, sub: `${nomes(Q.cts)} · sem contato não há orçamento`, botao: 'Pôr contato', abre: Q.cts[0].id } : null,
    Q.nAtr ? { n: Q.nAtr, titulo: Q.nAtr === 1 ? 'Impressão atrasada' : 'Impressões atrasadas', sub: nomes(Q.comAtr), botao: 'Ver', filtro: '+atr', impressoesDe: Q.comAtr[0].id } : null,
    Q.pede.length > 1 ? { n: Q.pede.length, titulo: 'Cadastros incompletos', sub: 'sem BV ou sem contato, todos juntos', botao: 'Ver', filtro: '+falta' } : null].filter((x): x is NonNullable<typeof x> => Boolean(x));
}
export const NADA_FALTA = 'Nada falta nos fornecedores agora.';
// O cartão laranja do Nestor (:1903): uma coisa só, na ordem BV, contato, atraso, em dia.
export type Laranja = { numero: string; frase: string; apoio: string; botoes: { texto: string; abre?: string; filtro?: string; novo?: boolean }[] };
export function laranja(Q: Quadro): Laranja {
  const nB = Q.bvs.length, nC = Q.cts.length;
  if (!Q.ativos.length) return { numero: '', frase: 'Nenhum fornecedor ainda', apoio: 'Sem o cadastro, as Impressões não sabem a quem pedir.', botoes: [{ texto: 'Cadastrar o primeiro', novo: true }] };
  if (nB) return { numero: String(nB), frase: `${nB === 1 ? 'fornecedor' : 'fornecedores'} sem BV combinado`, apoio: `${nomes(Q.bvs)}.${Q.soCt.length ? ` ${nomes(Q.soCt)} ${Q.soCt.length === 1 ? 'está' : 'estão'} sem contato.` : ''}`, botoes: [{ texto: 'Registrar o BV', abre: Q.bvs[0].id }, ...(Q.pede.length > 1 ? [{ texto: `Ver os ${Q.pede.length}`, filtro: '+falta' }] : [])] };
  if (nC) return { numero: String(nC), frase: `${nC === 1 ? 'fornecedor' : 'fornecedores'} sem contato`, apoio: `${nomes(Q.cts)}. Sem contato não dá para pedir o orçamento.`, botoes: [{ texto: 'Pôr o contato', abre: Q.cts[0].id }, ...(nC > 1 ? [{ texto: `Ver os ${nC}`, filtro: '+contato' }] : [])] };
  if (Q.nAtr) return { numero: String(Q.nAtr), frase: Q.nAtr === 1 ? 'impressão atrasada' : 'impressões atrasadas', apoio: `${nomes(Q.comAtr)}. Cobrar a gráfica antes de furar a data.`, botoes: [{ texto: 'Ver quem', filtro: '+atr' }] };
  return { numero: '', frase: 'Todos com BV e contato', apoio: 'Nada falta para as Impressões.', botoes: [] };
}
export const porStatus = (Q: Quadro): { chave: Recorte; rotulo: string; n: number; tom: 'pronto' | 'perigo' | 'alerta' | 'info' }[] => [{ chave: '+ok', rotulo: 'Em dia', n: Q.ativos.filter((f) => !incompleto(f)).length, tom: 'pronto' }, { chave: '+bv', rotulo: 'Sem BV', n: Q.bvs.length, tom: 'perigo' },
  { chave: '+contato', rotulo: 'Sem contato', n: Q.cts.length, tom: 'alerta' }, { chave: '+imp', rotulo: 'Impressão aberta', n: Q.comImp.length, tom: 'info' }, { chave: '+atr', rotulo: 'Impressão atrasada', n: Q.comAtr.length, tom: 'perigo' }];
export const totalDeAtivos = (Q: Quadro) => pl(Q.ativos.length, 'ativo', 'ativos');
// O mês com as gráficas (:1887): o que foi pedido neste mês; o valor só vem para quem vê dinheiro.
export function noMes(Q: Quadro, impressoes: Impressao[], hoje: string, veDinheiro: boolean) {
  const mes = hoje.slice(0, 7), bvDe = new Map(Q.ativos.map((f) => [String(f.id), Number(f.bv_percentual) || 0]));
  const doMes = impressoes.filter((i) => i.fornecedor_id && i.etapa !== 'cancelado' && String(i.pedido_em || '').startsWith(mes) && i.valor != null);
  const gasto = doMes.reduce((s, i) => s + (Number(i.valor) || 0), 0), bv = doMes.reduce((s, i) => s + ((Number(i.valor) || 0) * (bvDe.get(String(i.fornecedor_id)) || 0)) / 100, 0), m = MESES[Number(mes.slice(5)) - 1];
  return { mes: `${m.charAt(0).toUpperCase()}${m.slice(1)}`, tiles: [[veDinheiro ? reais(gasto) : '—', 'gasto'], [veDinheiro ? reais(bv) : '—', 'de BV'], [String(Q.comImp.length), 'em uso']] as [string, string][] };
}

// A linha da lista e o que ela mostra aberta (:1870).
export function linha(f: Fornecedor, Q: Quadro, entrega: Entrega | null) {
  const falta = [semBv(f) ? 'sem BV' : '', semContato(f) ? 'sem contato' : ''].filter(Boolean).join(' · '), local = f.cidade ? `${f.cidade}${f.uf ? `/${f.uf}` : ''}` : '', a = abertas(f), at = atrasadas(f);
  return { titulo: `${f.nome}: ${incompleto(f) ? (semBv(f) ? 'registrar o BV' : 'pôr o contato') : 'abrir'}`, categoria: Q.nomeCat(f.categoria), falta, apoio: [semContato(f) ? '' : [f.contato, f.telefone].filter(Boolean).join(' · '), semBv(f) ? '' : `BV ${pc(f.bv_percentual)}`].filter(Boolean).join(' · '),
    numero: a, rotuloDoNumero: at ? pl(at, 'atrasada', 'atrasadas') : a === 1 ? 'aberta' : 'abertas', atraso: at > 0,
    detalhes: [['Contato', [f.contato, f.telefone, local].filter(Boolean).join(' · ') || 'não informado'], ['Impressões', `${a} em andamento${at ? `, ${pl(at, 'atrasada', 'atrasadas')}` : ''} · ${pl(entregues(f), 'entregue', 'entregues')}`],
      ['BV', semBv(f) ? 'não combinado' : pc(f.bv_percentual)], ['Entrega média', entrega ? `${pl(entrega.dias, 'dia', 'dias')} do pedido à entrega` : 'sem entrega'], ...(f.observacoes ? [['Observações', f.observacoes]] : [])] as [string, string][] };
}
export const VAZIOS = { nenhum: ['Nenhum fornecedor ainda', 'Cadastre as gráficas, os estúdios e os parceiros, com o BV e o contato.'], filtro: (busca: string) => ['Nenhum fornecedor com esse filtro', busca.trim() ? 'Confira a busca.' : 'Troque a ficha.'] };

// As gravações (POST /api/painel?area=comercial). O servidor recebe o cadastro inteiro: completar o BV ou o contato na
// linha manda o registro com o campo novo (:467).
export type Ficha = { nome: string; categoria: string; bv_percentual: string; contato: string; cidade: string; uf: string; telefone: string; observacoes: string };
export const fichaDe = (f?: Fornecedor | null): Ficha => ({ nome: f?.nome || '', categoria: f?.categoria || 'grafica', bv_percentual: f?.bv_percentual == null ? '' : String(f.bv_percentual), contato: f?.contato || '', cidade: f?.cidade || '', uf: f?.uf || '', telefone: f?.telefone || '', observacoes: f?.observacoes || '' });
const numeroDe = (t: string) => Number(String(t).replace('%', '').replace(',', '.'));
export function recusaDaFicha(x: Ficha): string {
  const bv = x.bv_percentual.trim() ? numeroDe(x.bv_percentual) : 0;
  return !x.nome.trim() ? 'Dê um nome ao fornecedor.' : x.nome.trim().length > 120 ? 'O nome passou de 120 caracteres.' : Number.isNaN(bv) || bv < 0 || bv > 100 ? 'BV: de 0 a 100 %.' : x.uf.trim() && !/^[A-Za-z]{2}$/.test(x.uf.trim()) ? 'UF: duas letras, como BA.' : '';
}
export const corpoDaFicha = (x: Ficha, id?: string) => ({ acao: 'fornecedor_salvar', ...(id ? { id } : {}), nome: x.nome.trim(), categoria: x.categoria, bv_percentual: x.bv_percentual.trim() ? numeroDe(x.bv_percentual) : '', contato: x.contato.trim(), cidade: x.cidade.trim(), uf: x.uf.trim().toUpperCase(), telefone: x.telefone.trim(), observacoes: x.observacoes.trim() });
export function recusaDoCampo(campo: 'bv' | 'contato', valor: string): string { if (!valor.trim()) return 'vazio'; if (campo !== 'bv') return ''; const n = numeroDe(valor); return n > 0 && n <= 100 ? '' : 'Informe o BV em %, maior que 0 e até 100.'; }
export const corpoDoCampo = (f: Fornecedor, campo: 'bv' | 'contato', valor: string) => ({ acao: 'fornecedor_salvar', id: f.id, nome: f.nome, categoria: f.categoria, bv_percentual: campo === 'bv' ? numeroDe(valor) : f.bv_percentual ?? '', contato: campo === 'contato' ? valor.trim() : f.contato || '', cidade: f.cidade || '', uf: f.uf || '', telefone: f.telefone || '', observacoes: f.observacoes || '' });
export const corpoDeArquivar = (id: string) => ({ acao: 'fornecedor_arquivar', id });
export const AVISO = { bv: 'BV salvo', contato: 'Contato salvo', salvo: 'Fornecedor salvo.', arquivado: 'Fornecedor arquivado.' };
export const perguntaDeArquivar = (f: Fornecedor) => ({ titulo: `Arquivar ${f.nome}?`, texto: abertas(f) ? `Ele tem ${pl(abertas(f), 'impressão em andamento', 'impressões em andamento')}. Arquivado, sai da lista e das escolhas das Impressões.` : 'Sai da lista e das escolhas das Impressões.' });
