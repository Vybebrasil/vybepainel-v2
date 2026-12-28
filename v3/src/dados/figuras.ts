// O catálogo oficial de roupas (figuras.json, o mesmo da versão anterior). Lido uma vez por sessão; se falhar, tenta de novo na próxima.
import type { Catalogo } from '../regras/personagem.ts';
import { pedir } from './api';

let figuras: Promise<Catalogo> | null = null;
export const lerFiguras = () => (figuras ||= pedir<Catalogo>('/api/painel?area=escritorio&acao=arte&arquivo=figuras.json').then((c) => { if (!c?.tipos || !c.pal) throw new Error('O catálogo de roupas veio vazio.'); return c; }).catch((x) => { figuras = null; throw x; }));
