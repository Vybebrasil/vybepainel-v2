// A foto de um móvel: o desenho original dele, tirado da arte guardada no painel. Só dos que têm arte aqui (mundo/
// artes-locais.json); os outros viriam de fora, um pedido por móvel, e ficam com as iniciais.
import * as motor from 'virtual:motor-habbo';
import type { Motor } from '../regras/salaHabbo.ts';
import locais from '../../../mundo/artes-locais.json';

const M = motor as unknown as Motor, tem = new Set<string>(locais as string[]), fotos = new Map<string, Promise<string>>();
export const temFoto = (classe: string) => tem.has(classe);
export function fotoDoMovel(classe: string): Promise<string> { if (!temFoto(classe)) return Promise.resolve(''); let f = fotos.get(classe);
  if (!f) { f = M.mapaCarregarMovel(classe).then((m) => M.mapaDesenharMovel(m, M.mapaDirecaoValida(m.dados, 2), 0, 0)?.canvas.toDataURL() || '').catch(() => { fotos.delete(classe); return ''; }); fotos.set(classe, f); }
  return f; }
