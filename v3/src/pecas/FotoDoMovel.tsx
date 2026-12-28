// O móvel como ele é (desenho original), carregado só quando chega perto da tela. Primeiro o desenho guardado aqui;
// sem ele, a miniatura pronta que a versão anterior já usava; sem as duas, as iniciais.
import { useEffect, useRef, useState } from 'react';
import './fotoDoMovel.css';

const deFora = (classe: string) => (/^[a-z0-9_.*-]+$/i.test(classe) ? `https://www.habboassets.com/imaging/furniture/${encodeURIComponent(classe)}.png?size=64` : '');
export function FotoDoMovel({ classe, nome }: { classe: string; nome: string }) {
  const alvo = useRef<HTMLElement>(null), [foto, setFoto] = useState('');
  useEffect(() => { let vivo = true; setFoto(''); const el = alvo.current; if (!el) return; const o = new IntersectionObserver((v) => { if (!v.some((x) => x.isIntersecting)) return; o.disconnect(); void import('../habbo/foto.ts').then((m) => m.fotoDoMovel(classe)).then((f) => { if (vivo) setFoto(f || deFora(classe)); }, () => undefined); }, { rootMargin: '200px' }); o.observe(el); return () => { vivo = false; o.disconnect(); }; }, [classe]);
  return <i ref={alvo} className="v3-hb-foto" data-foto={foto ? '' : undefined} aria-hidden="true">{foto ? <img src={foto} alt="" draggable={false} referrerPolicy="no-referrer" onError={() => setFoto('')} /> : nome.slice(0, 2)}</i>;
}
