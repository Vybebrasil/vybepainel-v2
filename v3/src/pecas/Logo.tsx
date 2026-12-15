// A logo do cliente no quadradinho da linha: tenta as fontes na ordem e, se nenhuma responder, mostra as iniciais.
// A fonte que falhou não é pedida de novo nesta abertura.
import { useState } from 'react';
import { fontesDaLogo, useClientes } from '../dados/clientes';

const falhou = new Set<string>();
export function Logo({ nome, className = 'v3-tf-foto' }: { nome: string; className?: string }) {
  const clientes = useClientes();
  const [, repintar] = useState(0);
  const fonte = fontesDaLogo(nome, clientes).find((u) => !falhou.has(u));
  const iniciais = String(nome || '?').trim().slice(0, 2).toUpperCase();
  if (!fonte) return <i className={className} aria-hidden="true">{iniciais}</i>;
  return <img className={className} src={fonte} alt="" width={28} height={28} loading="lazy" decoding="async" onError={() => { falhou.add(fonte); repintar((n) => n + 1); }} />;
}
