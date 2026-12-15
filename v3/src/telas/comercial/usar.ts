// "Usar em orçamento": o pacote escolhido na esteira espera aqui até a tela Orçamentos abrir o formulário com ele.
import { irPara } from '../../casca/rota';

let pendente = '';
export function usarEmOrcamento(id: string) { pendente = String(id); irPara('orcamentos'); }
export function tomarPacote(): string { const p = pendente; pendente = ''; return p; }

// "Ver os negócios": o funil abre já na fase pedida (Ganho).
let fase = '';
export function verFaseDoFunil(id: string) { fase = id; irPara('funil'); }
export function tomarFase(): string { const f = fase; fase = ''; return f; }
