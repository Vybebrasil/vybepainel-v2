// A logo do cliente no quadradinho da linha: tenta as fontes na ordem e, se nenhuma responder, mostra as iniciais.
// A fonte que falhou não é pedida de novo nesta abertura. O fundo da logo é sempre branco (jeitoDaLogo, regras/logo.ts).
import { useState } from 'react';
import { fontesDaLogo, useClientes } from '../dados/clientes';
import { jeitoDaLogo, type JeitoDaLogo } from '../regras/logo.ts';

const falhou = new Set<string>(), jeitos = new Map<string, JeitoDaLogo>();
function medir(img: HTMLImageElement): JeitoDaLogo {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0, 32, 32);
    return jeitoDaLogo(img.naturalWidth, img.naturalHeight, g.getImageData(0, 0, 32, 32).data);
  } catch { return 'solta'; }
}
export function Logo({ nome, className = 'v3-tf-foto' }: { nome: string; className?: string }) {
  const clientes = useClientes();
  const [, repintar] = useState(0);
  const fonte = fontesDaLogo(nome, clientes).find((u) => !falhou.has(u));
  const iniciais = String(nome || '?').trim().slice(0, 2).toUpperCase();
  if (!fonte) return <i className={className} aria-hidden="true">{iniciais}</i>;
  return <img className={`${className} v3-logo`} data-jeito={jeitos.get(fonte) || 'solta'} src={fonte} alt="" width={28} height={28} loading="lazy" decoding="async" onLoad={(e) => { if (!jeitos.has(fonte)) jeitos.set(fonte, medir(e.currentTarget)); if (e.currentTarget.dataset.jeito !== jeitos.get(fonte)) repintar((n) => n + 1); }} onError={() => { falhou.add(fonte); repintar((n) => n + 1); }} />;
}
