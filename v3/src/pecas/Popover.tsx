// Popover: o menu pequeno ancorado no botão que o abriu (status, quem faz). Abre com mola a partir do botão, fecha
// no Esc e no clique fora, devolve o foco e nunca sai da tela.
import { motion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { mola } from '../motor/movimento';
import './pecas.css';

export function Popover({ ancora, aoFechar, children, largura = 260, rotulo }: { ancora: HTMLElement; aoFechar: () => void; children: ReactNode; largura?: number; rotulo: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; origem: string } | null>(null);
  useLayoutEffect(() => {
    const r = ancora.getBoundingClientRect(), a = caixa.current?.offsetHeight || 240;
    const left = Math.max(10, Math.min(r.left, innerWidth - largura - 10));
    const abaixo = r.bottom + 6 + a <= innerHeight - 10;
    setPos({ left, top: abaixo ? r.bottom + 6 : Math.max(10, r.top - 6 - a), origem: `${Math.round(r.left - left + 20)}px ${abaixo ? 'top' : 'bottom'}` });
  }, [ancora, largura]);
  useEffect(() => {
    const fora = (e: PointerEvent) => { const t = e.target as Node; if (!caixa.current?.contains(t) && !ancora.contains(t)) aoFechar(); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); aoFechar(); ancora.focus(); } };
    addEventListener('pointerdown', fora, true); addEventListener('keydown', tecla, true);
    caixa.current?.querySelector<HTMLElement>('[data-foco], input, button')?.focus();
    return () => { removeEventListener('pointerdown', fora, true); removeEventListener('keydown', tecla, true); };
  }, [ancora, aoFechar]);
  return createPortal(
    <motion.div ref={caixa} className="v3-folha v3-popover" role="dialog" aria-label={rotulo} style={{ width: largura, left: pos?.left ?? -9999, top: pos?.top ?? 0, transformOrigin: pos?.origem }}
      initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: pos ? 1 : 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.1 } }} transition={mola.assentar}>
      {children}
    </motion.div>, document.getElementById('raiz') || document.body);
}
