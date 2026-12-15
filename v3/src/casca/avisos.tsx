// Avisos curtos no pé da tela (o toast do sistema atual), com "Desfazer" quando a ação pode ser desfeita
// (mostrarDesfazer, vybe-core.js). Um aviso de erro fica mais tempo.
import { AnimatePresence, motion } from 'motion/react';
import { useSyncExternalStore } from 'react';
import { mola } from '../motor/movimento';

type Aviso = { id: number; texto: string; tipo: 'ok' | 'erro' | 'info'; desfazer?: () => void; rotulo?: string };
let avisos: Aviso[] = [], seq = 0;
const ouvintes = new Set<() => void>();
const publicar = () => ouvintes.forEach((f) => f());
const tirar = (id: number) => { avisos = avisos.filter((a) => a.id !== id); publicar(); };

export function avisar(texto: string, o: { tipo?: Aviso['tipo']; ms?: number; desfazer?: () => void; rotulo?: string } = {}) {
  const a: Aviso = { id: ++seq, texto, tipo: o.tipo || 'ok', desfazer: o.desfazer, rotulo: o.rotulo };
  avisos = [...avisos.slice(-2), a]; publicar();
  setTimeout(() => tirar(a.id), o.ms ?? (a.tipo === 'erro' ? 8000 : 5000));
}

export function Avisos() {
  const lista = useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => avisos);
  return (
    <div className="v3-avisos" role="status" aria-live="polite">
      <AnimatePresence>
        {lista.map((a) => (
          <motion.div key={a.id} layout className="v3-aviso-linha" data-tipo={a.tipo} initial={{ opacity: 0, y: 24, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.96 }} transition={mola.assentar}>
            <span>{a.texto}</span>
            {a.desfazer && <button type="button" onClick={() => { a.desfazer?.(); tirar(a.id); }}>{a.rotulo || 'Desfazer'}</button>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
