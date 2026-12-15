// A barra da gravação em curso: fica no pé da tela em qualquer módulo, com o tempo e "Parar e salvar".
import { pararGravacao, useGravacao } from '../dados/gravacao';
import { relogio } from '../regras/reunioes.ts';

export function BarraDeGravacao() {
  const g = useGravacao();
  if (!g) return null;
  return (<div className="v3-gravando" role="status"><i aria-hidden="true" /><span><b>Gravando</b> · {g.titulo || 'reunião'} · {relogio(g.segundos)}{g.enviando ? ` · ${g.enviando}` : ''}</span>
    <button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(g.enviando)} onClick={() => void pararGravacao()}>Parar e salvar</button></div>);
}
