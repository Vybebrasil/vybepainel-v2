export function daTacticalFormat(item: object): string;
export function statusEmFrase(status: string, inicio?: boolean): string;
export type PerfilC = { id: string; nome: string; disciplina: string; carga: number; limite: number; abertas: number; entregues: number; porFormato: Record<string, number>; porCliente: Record<string, number>; dias: number | null };
export type Delegacao = { chave: string; id: string; nome: string; cliente: string; formato: string; de: { id: string; nome: string }; para: { id: string; nome: string }; porque: string; vaiAoAr: string };
export type Cobranca = { chave: string; id: string; nome: string; cliente: string; quem: string[]; para: string[]; oque: string; quando: string; destravar: string; parado: number | null; por: string; vaiAoAr: string; mensagem: string };
export type ClienteCS = { cliente: string; confirmadas: { id: string; nome: string; status: string }[]; sugestoes: { origem: 'regra' | 'danilo'; texto: string; ref?: string; chave?: string }[] };
export type FotoC = { primeira: string; pecas: Record<string, [number, number, string]> };
export function criarCriacao(): {
  tipoDoStatus: (st: string) => 'ajuste' | 'aprovar' | 'esperando' | 'fazendo' | 'naoComecou' | 'outro';
  perfis: (o: { todas: object[]; time: object[]; hoje: string; peso: (d: never, u: never) => number; limite: (u: never) => number; finalizada: (d: never) => boolean }) => PerfilC[];
  sugerirDelegacoes: (o: { itens: object[]; perfis: PerfilC[]; hoje: string; peso: (d: never, u: never) => number; deivid: string; max?: number }) => Delegacao[];
  sugerirCobrancas: (o: { itens: object[]; hoje: string; agora?: Date; max?: number }) => Cobranca[];
  clientesConfirmadoSugestao: (o: { itens: object[]; todas: object[]; achados: object[]; hoje: string; finalizada: (d: never) => boolean }) => ClienteCS[];
  foto: (ordem: object[]) => FotoC;
  mudancas: (antes: FotoC | null, agora: FotoC) => { novasAtrasadas: { id: string; nome: string }[]; novosAjustes: { id: string; nome: string }[]; novaPrimeira: string };
  frasesDoDia: (o: object) => string[];
};
