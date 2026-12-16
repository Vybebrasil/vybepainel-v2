// A coluna Bruto de uma linha (Paulo, 16/12/2026): com a pasta, "Abrir" leva direto ao material e o "⋯" troca, copia ou
// tira o link; sem ela, "Sem bruto" avisa nas peças de vídeo e foto que ainda vão ser produzidas, e o "+" serve às outras.
import { AnimatePresence } from 'motion/react';
import { useCallback, useRef, useState } from 'react';
import { avisar } from '../casca/avisos';
import { registrarBruto } from '../dados/bruto';
import { linkSeguro } from '../regras/arte.ts';
import type { Peca } from '../regras/fila.ts';
import { situacaoDoBruto } from '../regras/peca.ts';
import { Popover } from './Popover';
import './arquivos.css';

export function BrutoDaLinha({ d }: { d: Peca }) {
  const botao = useRef<HTMLButtonElement>(null), [aberto, setAberto] = useState(false), [link, setLink] = useState(''), [gravando, setGravando] = useState(false);
  const fechar = useCallback(() => setAberto(false), []), sit = situacaoDoBruto(d), atual = String(d.material_bruto || ''), pasta = linkSeguro(atual);
  const gravar = async (novo: string) => { setGravando(true); const ok = await registrarBruto(d, novo); setGravando(false); if (ok) fechar(); };
  const copiar = () => { void navigator.clipboard?.writeText(atual).then(() => { avisar('Link do material bruto copiado', { ms: 2500 }); fechar(); }).catch(() => avisar('Não deu para copiar o link.', { tipo: 'erro' })); };
  return (
    <span className="v3-bru">
      {pasta && <a className="v3-bru-abrir" href={pasta} target="_blank" rel="noopener noreferrer" draggable={false} aria-label={`Abrir o material bruto de ${d.nome}`} title="Abrir a pasta do material bruto">Abrir ↗</a>}
      <button ref={botao} type="button" className="v3-arq-enviar" data-so-mais={sit === 'falta' ? undefined : ''} data-falta={sit === 'falta' ? '' : undefined} aria-haspopup="dialog" aria-expanded={aberto}
        aria-label={`${sit === 'tem' ? 'Trocar' : 'Colocar'} o material bruto de ${d.nome}`} title={sit === 'tem' ? 'Trocar, copiar ou tirar o link' : 'Colocar o link do material bruto'}
        onClick={() => { setLink(atual); setAberto((v) => !v); }}>{sit === 'tem' ? '⋯' : sit === 'falta' ? 'Sem bruto' : '+'}</button>
      <AnimatePresence>{aberto && botao.current && (
        <Popover ancora={botao.current} aoFechar={fechar} rotulo="Material bruto" largura={290}>
          <h3>Material bruto<small>pasta da gravação ou das fotos</small></h3>
          <form className="v3-arq-form" onSubmit={(e) => { e.preventDefault(); void gravar(link); }}>
            <input data-foco="" type="text" inputMode="url" value={link} placeholder="https://drive.google.com/…" aria-label="Link do material bruto" onChange={(e) => setLink(e.target.value)} />
            <button type="submit" className="v3-botao" disabled={gravando || !link.trim() || link.trim() === atual}>{gravando ? 'Salvando…' : 'Salvar o link'}</button>
          </form>
          {atual && <><hr /><button type="button" className="v3-popover-item" onClick={copiar}>Copiar o link</button><button type="button" className="v3-popover-item" disabled={gravando} onClick={() => void gravar('')}>Tirar o link</button></>}
        </Popover>)}</AnimatePresence>
    </span>);
}
