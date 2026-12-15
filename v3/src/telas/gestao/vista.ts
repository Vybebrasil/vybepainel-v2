// A vista da Visão geral pedida por outra tela (a Performance leva a "Agora", "Semana"…): quem pede guarda aqui, e a
// Visão geral toma ao abrir.
import { irPara } from '../../casca/rota';

let pedida = '';
export function irParaVista(vista: string) { pedida = vista; irPara('gestao'); }
export const tomarVista = () => { const v = pedida; pedida = ''; return v; };
