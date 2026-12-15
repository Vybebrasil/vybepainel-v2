// Vidro: o painel translúcido do v3. Com `reflexo`, a luz segue o ponteiro (só escreve duas variáveis de CSS; quem
// pinta é o navegador, sem novo desenho do React).
import { motion, type HTMLMotionProps } from 'motion/react';
import { useCallback, type PointerEvent } from 'react';
import './pecas.css';

type Props = HTMLMotionProps<'div'> & { reflexo?: boolean; forte?: boolean };

export function Vidro({ reflexo, forte, className = '', onPointerMove, ...resto }: Props) {
  const mover = useCallback((e: PointerEvent<HTMLDivElement>) => {
    if (reflexo) {
      const el = e.currentTarget, r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`);
    }
    onPointerMove?.(e);
  }, [reflexo, onPointerMove]);
  return <motion.div className={`v3-vidro ${className}`} data-reflexo={reflexo ? '' : undefined} data-forte={forte ? '' : undefined}
    onPointerMove={reflexo ? mover : onPointerMove} {...resto} />;
}
