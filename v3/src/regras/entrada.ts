// A entrada de depois do login (entradaHtml, vybe-mundo.js:2634): a frase do VYBES, as três linhas Agora / Depois /
// Seguir e os três números. Para os donos, os números são os da agência; para a equipe, os da própria fila.
import type { NumerosDoDono } from './dono.ts';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const horas = (x: number) => (x < 48 ? `${Math.round(x)} h` : `${Math.round(x / 24)} d`);
export type Acao = 'hoje' | 'tarefas' | 'aprovacoes' | 'continuar';
// O resumo do dia de quem entrou (resumoDoDia): null = ainda lendo; semFila = não achou a fila da pessoa.
export type ResumoDoDia = { semFila: boolean; atrasadas: number; paraHoje: number; feitasHoje: number; totalHoje: number } | null;
export function entradaDoDia(o: { dono: boolean; N: NumerosDoDono | null; r: ResumoDoDia; aprovacoes: number | null; falhouAprovacoes?: boolean; maisAntigaH: number; decidir: number }) {
  const { r } = o, ap = o.aprovacoes, n = r && !r.semFila ? r.atrasadas + r.paraHoje + (ap || 0) : 0;
  const frase = !r ? 'Lendo o seu dia.' : r.semFila ? 'Escolha de quem é o dia no Hoje.' : n ? `${plural(n, 'coisa pede', 'coisas pedem')} você hoje. O resto anda.` : 'Nada vence hoje na sua fila.';
  const botao: { rotulo: string; acao: Acao } = { rotulo: n > 1 ? `Ver as ${n}` : r?.semFila ? 'Escolher' : 'Abrir o dia', acao: r?.semFila ? 'hoje' : 'tarefas' };
  const antiga = o.maisAntigaH >= 1 ? `a mais antiga · ${horas(o.maisAntigaH)}` : '';
  type Linha = { q: 'Agora' | 'Depois' | 'Seguir'; forte: string; resto: string; aux: string; acao: Acao };
  const H = o.dono ? o.N?.hoje : null;
  const linhas: Linha[] = H ? [
    { q: 'Agora', forte: plural(H.atrasadas || 0, 'peça', 'peças'), resto: ' passaram da data', aux: `${H.furosProducao || 0} furando`, acao: 'hoje' },
    { q: 'Depois', forte: plural(Math.max(0, (H.previstas || 0) - (H.previstasFeitas || 0)), 'peça vai', 'peças vão'), resto: ' ao ar sem estar prontas', aux: 'hoje', acao: 'hoje' },
    { q: 'Seguir', forte: plural(o.decidir, 'peça', 'peças'), resto: ' para você decidir', aux: antiga, acao: 'aprovacoes' },
  ] : r && !r.semFila ? [
    { q: 'Agora', forte: plural(r.atrasadas, 'peça', 'peças'), resto: ' passaram da data', aux: 'atrasadas', acao: 'tarefas' },
    { q: 'Depois', forte: plural(r.paraHoje, 'peça', 'peças'), resto: ' para hoje', aux: r.feitasHoje ? `${r.feitasHoje} ${r.feitasHoje === 1 ? 'feita' : 'feitas'}` : 'hoje', acao: 'tarefas' },
    { q: 'Seguir', forte: plural(ap || 0, 'peça', 'peças'), resto: ' para você decidir', aux: antiga, acao: 'aprovacoes' },
  ] : [];
  const numeros = {
    hoje: o.dono && o.N ? { valor: String(o.N.hoje?.atrasadas || 0), sub: 'atrasadas', perigo: Boolean(o.N.hoje?.atrasadas) } : { valor: String(r && !r.semFila ? r.paraHoje : 0), sub: o.dono ? 'o dia da agência' : 'para hoje', perigo: false },
    tarefas: { valor: r && !r.semFila ? String(r.feitasHoje) : '–', de: r && !r.semFila ? `/${r.totalHoje}` : '', sub: !r ? 'lendo' : r.semFila ? 'escolha o dia' : '', barra: r && !r.semFila && r.totalHoje ? Math.round((r.feitasHoje / r.totalHoje) * 100) : null },
    aprovacoes: { valor: ap == null ? '–' : String(ap), sub: o.falhouAprovacoes ? 'abrir a lista' : ap == null ? 'lendo' : o.maisAntigaH >= 1 && ap ? antiga : ap ? 'esperam você' : 'nada esperando' },
  };
  return { frase, botao, linhas, numeros };
}

// CONTINUAR (lerContinuar e guardarContinuar, :2568): a última coisa aberta, por pessoa, neste navegador.
export type Continuar = { tipo: 'peca' | 'demanda' | 'planejamento' | 'cliente'; alvo: string; rotulo: string; cliente?: string; sub?: string; quando?: string; total?: number; feitas?: number; conta?: string };
export const TIPO_CONTINUAR: Record<Continuar['tipo'], string> = { peca: 'peça', demanda: 'demanda', planejamento: 'planejamento', cliente: 'ficha do cliente' };
export const chaveDoContinuar = (pessoaId: string | number | undefined) => `vybe.continuar.${String(pessoaId || '')}`;
export function lerContinuar(cru: string | null): Continuar | null { try { const v = JSON.parse(cru || 'null'); return v && TIPO_CONTINUAR[v.tipo as Continuar['tipo']] && v.alvo && v.rotulo ? v : null; } catch { return null; } }
export function quandoAbriu(iso: string | undefined, agora = new Date()): string {
  const d = new Date(iso || ''); if (Number.isNaN(d.getTime())) return '';
  const dia = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`, h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return dia(d) === dia(agora) ? `hoje, ${h}` : dia(d) === dia(new Date(agora.getTime() - 864e5)) ? `ontem, ${h}` : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${h}`;
}
// O estado de um compromisso de hoje: já passou ("feita"), está acontecendo ("agora") ou ainda vem.
export const estadoDoEvento = (e: { inicio?: string; fim?: string }, hm: string): '' | 'feita' | 'agora' => (e.fim && e.fim < hm ? 'feita' : e.inicio && e.inicio <= hm && (!e.fim || e.fim >= hm) ? 'agora' : '');
