// Avisa quando chega mensagem no WhatsApp da Vybe ou marcam a pessoa (inventário v3/inventario/comercial.md §8.7):
// notificação do sistema, se ela ativou os avisos e a aba está escondida ou sem foco; aviso na tela, se está em outra
// tela do Vybe OS. Não desenha nada. O que avisar está em regras/conversas.ts (`novidades`).
import { useEffect, useRef } from 'react';
import { useCaixaDeFundo } from '../dados/conversas';
import { novidades, type Caixa } from '../regras/conversas.ts';
import { avisar } from './avisos';
import { irPara, useRota } from './rota';

export function VigiaDasConversas() {
  const caixa = useCaixaDeFundo(), rota = useRota(), antes = useRef<Caixa | null>(null), naTela = String(rota).replace(/^\//, '') === 'conversas';
  useEffect(() => {
    if (!caixa) return; const a = antes.current; antes.current = caixa; if (!a || !(caixa.seq > a.seq)) return;
    const fora = document.hidden || !document.hasFocus(), podeNotificar = 'Notification' in window && Notification.permission === 'granted';
    for (const n of novidades(a, caixa)) {
      if (fora && podeNotificar) { try { const nt = new Notification(n.titulo, { body: n.texto.slice(0, 180), tag: `vybe-wa-${n.conversa || 'varias'}`, icon: '/assets/app/cor/os-192.png' }); nt.onclick = () => { window.focus(); irPara('conversas'); nt.close(); }; } catch { /* navegador sem notificação por construtor */ } }
      else if (!naTela && !document.hidden) avisar(`${n.titulo} · ${n.texto}`, { ms: n.mencao ? 12_000 : 7_000 });
    }
  }, [caixa, naTela]);
  return null;
}
