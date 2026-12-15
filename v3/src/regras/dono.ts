// As regras oficiais do Vybe OS (atrasada, entregue, semana) moram em vybe-dono-metricas.js, um módulo puro que o
// sistema atual e os testes já usam. O v3 usa o MESMO arquivo: nenhuma regra é reescrita aqui.
import '../../../vybe-dono-metricas.js';

export type SituacaoOficial = { situacao: string; atrasada: boolean; emRisco: boolean; furo?: boolean; prazoVencido?: boolean; entregue?: boolean; pausada?: boolean; esquecida?: boolean };
export type DiaDaPrevia<T> = { dia: string; total: number; prontas: number; finalizadas: number; paraAgendar: number; agendadas: number; emProducao: number; atrasadas: number; itens: T[] };
export type PreviaSemana<T> = Omit<DiaDaPrevia<T>, 'dia' | 'itens'> & { porDia: DiaDaPrevia<T>[] };
// O que VybeDono.calcular devolve e a Agência usa (o motor devolve mais: time, heads, histórico, projeção).
export type PecaDaLista = { id: string; nome: string; cliente?: string; status?: string; veiculacao_iso?: string; prazo_iso?: string; responsavel?: string; furando?: boolean };
export type Alerta = { nivel: number; texto: string; ref?: { tipo: 'pecas' | 'clientes' | 'status' | 'semana'; ids?: string[]; nomes?: string[]; status?: string } };
export type ClienteDoDono = { cliente: string; saude: 'ok' | 'atencao' | 'critico'; motivos: string[]; abertas: number; atrasadas: number; lista?: { atrasadas?: PecaDaLista[]; emRisco?: PecaDaLista[] } };
export type NumerosDoDono = {
  hoje: { dia: string; previstas: number; previstasFeitas: number; atrasadas: number; furosProducao: number; lista: { faltam: PecaDaLista[]; prontas: PecaDaLista[]; atrasadas: PecaDaLista[]; emRisco: PecaDaLista[] } };
  cobertura: { meta: number; sem3: { cliente: string; qtd: number }[] };
  clientes: ClienteDoDono[]; alertas: Alerta[];
};
type Dono = {
  calcular: (o: { demandas: object[]; clientes: object[]; pessoas?: Record<string, string>; hoje: Date }) => NumerosDoDono;
  util: {
    situacaoDaPeca: (d: object, o: { hoje: string }) => SituacaoOficial;
    finalizado: (status: unknown) => boolean;
    inicioDaSemana: (iso: string) => string;
    faseDaPronta: (x: object | string) => '' | 'finalizado' | 'paraAgendar' | 'agendado';
    previaDaSemana: <T>(o: { itens: T[]; dias: string[]; dataDe: (x: T) => string; hoje: string; concluida?: (x: T) => boolean; faseDe?: (x: T) => string }) => PreviaSemana<T>;
  };
};
export const VybeDono = (globalThis as unknown as { VybeDono: Dono }).VybeDono;
