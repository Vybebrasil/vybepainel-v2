// A imagem grande dos visualizadores (Paulo, 15/12/2026: "tá meio demorando quando passa o carrossel"). Cada página vem do
// Drive e leva um tempo: as outras são buscadas assim que a janela abre, começando pelas vizinhas, e enquanto a grande não
// chega aparece a miniatura, que a tela já tem.
import { useEffect, useRef, useState } from 'react';
import { ordemDeBusca } from '../regras/arte.ts';

const JUNTAS = 3;
const prontas = new Set<string>();

// Busca as imagens da lista, três por vez, a partir da que está à vista. As que já chegaram ficam presas enquanto a janela
// estiver aberta, para voltar uma página ser na hora.
export function useAdiantar(urls: string[], vez: number) {
  const guardadas = useRef(new Map<string, HTMLImageElement>()), chave = urls.join('\n');
  useEffect(() => {
    const fila = ordemDeBusca(chave.split('\n'), vez).filter((u) => !guardadas.current.has(u)); let vivo = true;
    const proxima = () => {
      const u = vivo ? fila.shift() : undefined; if (!u) return;
      const img = new Image(); guardadas.current.set(u, img);
      img.onload = () => { prontas.add(u); proxima(); }; img.onerror = () => { guardadas.current.delete(u); proxima(); }; img.src = u;
    };
    for (let i = 0; i < JUNTAS; i++) proxima();
    return () => { vivo = false; };
  }, [chave, vez]);
}

export function ImagemGrande({ src, mini, nome }: { src: string; mini?: string; nome: string }) {
  const [chegou, setChegou] = useState(prontas.has(src)), [falhou, setFalhou] = useState(false);
  if (falhou) return <p>Prévia indisponível. Abra o arquivo para conferir.</p>;
  return (<>
    {!chegou && mini && mini !== src && <img src={mini} alt="" aria-hidden="true" />}
    <img src={src} alt={nome} data-chegando={chegou ? undefined : ''} onLoad={() => { prontas.add(src); setChegou(true); }} onError={() => setFalhou(true)} />
    {!chegou && <small role="status">Carregando…</small>}
  </>);
}
