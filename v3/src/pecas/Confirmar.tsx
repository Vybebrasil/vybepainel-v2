// A pergunta do sistema, no lugar das caixas cinzas do navegador (perguntarNoPainel, no sistema atual): título, texto,
// um campo opcional e o botão de confirmar. Devolve o texto do campo ('' quando não há campo) ou null se a pessoa desistiu.
import { AnimatePresence } from 'motion/react';
import { useState, useSyncExternalStore } from 'react';
import { Janela } from './Janela';

type Pergunta = { titulo: string; texto?: string; confirmar?: string; perigo?: boolean; campo?: { valor?: string; dica?: string }; responder: (v: string | null) => void };
let atual: Pergunta | null = null;
const ouvintes = new Set<() => void>();
const publicar = () => ouvintes.forEach((f) => f());
export function perguntar(p: Omit<Pergunta, 'responder'>): Promise<string | null> {
  return new Promise((responder) => { atual?.responder(null); atual = { ...p, responder }; publicar(); });
}

function Caixa({ p }: { p: Pergunta }) {
  const [valor, setValor] = useState(p.campo?.valor || '');
  const fim = (v: string | null) => { atual = null; publicar(); p.responder(v); };
  return (
    <Janela titulo={p.titulo} aoFechar={() => fim(null)} largura={460}
      pe={<><button type="button" className="v3-botao" onClick={() => fim(null)}>Cancelar</button><button type="button" className="v3-botao" data-tipo={p.perigo ? 'perigo' : 'tinta'} data-foco={p.campo ? undefined : ''} onClick={() => fim(valor)}>{p.confirmar || 'Confirmar'}</button></>}>
      {p.texto && <p className="v3-confirmar-texto">{p.texto}</p>}
      {p.campo && <label className="v3-campo-f"><textarea data-foco="" rows={2} value={valor} placeholder={p.campo.dica} aria-label={p.campo.dica || 'Motivo'} onChange={(e) => setValor(e.target.value)} /></label>}
    </Janela>
  );
}
export function Perguntas() {
  const p = useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => atual);
  return <AnimatePresence>{p && <Caixa key={p.titulo} p={p} />}</AnimatePresence>;
}
