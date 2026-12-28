// O boneco do Habbo, pelo gerador oficial; se ele falhar, pelo espelho; se os dois falharem, um aviso discreto no lugar.
import { useEffect, useState } from 'react';
import { reserva } from '../regras/personagem.ts';

export function Boneco({ url, alt = '', preguica = true }: { url: string; alt?: string; preguica?: boolean }) {
  const [falhou, setFalhou] = useState(0);
  useEffect(() => { setFalhou(0); }, [url]);
  if (falhou > 1) return <span className="v3-sp-sem" role={alt ? 'img' : undefined} aria-label={alt || undefined}>sem imagem</span>;
  return <img src={falhou ? reserva(url) : url} alt={alt} draggable={false} loading={preguica ? 'lazy' : undefined} referrerPolicy="no-referrer" onError={() => setFalhou((n) => (n || reserva(url) ? n + 1 : 2))} />;
}
