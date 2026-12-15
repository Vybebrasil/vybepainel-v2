// Número vivo: os dígitos rolam até o valor (NumberFlow). Chega em 0 e sobe ao valor na primeira vez em que aparece.
import NumberFlow, { type Format } from '@number-flow/react';
import { useEffect, useState } from 'react';

export function Numero({ valor, formato, prefixo, sufixo, className = '' }: { valor: number; formato?: Format; prefixo?: string; sufixo?: string; className?: string }) {
  const [mostrado, setMostrado] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => setMostrado(valor)); return () => cancelAnimationFrame(t); }, [valor]);
  return <NumberFlow className={`v3-num ${className}`} value={mostrado} format={formato} prefix={prefixo} suffix={sufixo} locales="pt-BR"
    transformTiming={{ duration: 900, easing: 'cubic-bezier(.32,.72,0,1)' }} spinTiming={{ duration: 900, easing: 'cubic-bezier(.32,.72,0,1)' }} />;
}
