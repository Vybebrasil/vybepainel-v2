// Janela: a camada que abre por cima da tela (portões, confirmações). Vidro, mola na entrada, Esc e clique fora
// fecham, o foco entra nela e volta para onde estava. Fica dentro do sistema: o trilho e o topo continuam à vista.
import { motion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { mola } from '../motor/movimento';
import './pecas.css';

export function Janela({ titulo, sub, aoFechar, children, pe, largura = 560 }: { titulo: string; sub?: string; aoFechar: () => void; children: ReactNode; pe?: ReactNode; largura?: number }) {
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); aoFechar(); } };
    addEventListener('keydown', tecla);
    caixa.current?.querySelector<HTMLElement>('[data-foco], input, textarea, button:not([data-fechar])')?.focus();
    return () => { removeEventListener('keydown', tecla); antes?.focus?.(); };
  }, [aoFechar]);
  return createPortal(
    <motion.div className="v3-janela-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onPointerDown={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <motion.div ref={caixa} className="v3-vidro v3-janela-caixa" data-forte="" role="dialog" aria-modal="true" aria-label={titulo} style={{ width: `min(${largura}px, 100%)` }}
        initial={{ opacity: 0, y: 28, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.97, transition: { duration: 0.14 } }} transition={mola.assentar}>
        <header className="v3-janela-topo"><div><h2>{titulo}</h2>{sub && <small>{sub}</small>}</div><button type="button" data-fechar="" className="v3-janela-x" aria-label="Fechar" onClick={aoFechar}>×</button></header>
        <div className="v3-folha v3-janela-corpo">{children}</div>
        {pe && <footer className="v3-janela-pe">{pe}</footer>}
      </motion.div>
    </motion.div>, document.getElementById('raiz') || document.body);
}
