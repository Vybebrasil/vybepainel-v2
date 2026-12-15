// Os corpos dos POST /api/conteudo que o v3 manda. Ficam aqui, puros, para que a tela (dados/acoes.ts) e o teste de
// gravação em banco (tests/v3-gravacao.test.mjs) usem exatamente o mesmo pedido.
import { chaveDeStatus } from './portoes.ts';

export const corpoStatus = (item: string, destino: string) => ({ acao: 'status', item: String(item), para: chaveDeStatus(destino) });
export const corpoComentario = (item: string, texto: string) => ({ acao: 'comentario', item: String(item), texto: String(texto) });
export const corpoData = (item: string, campo: 'prazo' | 'veiculacao', iso: string) => ({ acao: campo, item: String(item), data: iso });
export const corpoResponsaveis = (item: string, ids: string[]) => ({ acao: 'responsaveis', item: String(item), pessoas: [...new Set(ids.map(String))] });
