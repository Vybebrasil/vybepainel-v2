// A coluna Arquivo de uma linha (Paulo, 15/12/2026): o olhinho que mostra a peça pronta, a miniatura que abre o arquivo no
// Drive e, sem arquivo, "Enviar". Usada na Semana do Painel e na tabela dos Grupos (Painel e Coordenação).
import { AnimatePresence } from 'motion/react';
import { useCallback, useRef, useState } from 'react';
import type { ArquivosDasLinhas } from '../dados/arte';
import { dicaDoResumo } from '../regras/arte.ts';
import type { Peca } from '../regras/fila.ts';
import { Popover } from './Popover';
import './arquivos.css';

function Enviar({ d, A, soMais }: { d: Peca; A: ArquivosDasLinhas; soMais: boolean }) {
  const botao = useRef<HTMLButtonElement>(null), [aberto, setAberto] = useState(false), [link, setLink] = useState('');
  const fechar = useCallback(() => setAberto(false), []);
  return (<>
    <button ref={botao} type="button" className="v3-arq-enviar" data-so-mais={soMais ? '' : undefined} aria-label={soMais ? 'Enviar outro arquivo' : 'Enviar arquivo'} aria-haspopup="dialog" aria-expanded={aberto}
      title="Enviar arquivo ou colar o link de entrega. Também dá para arrastar o arquivo para cá" onClick={() => setAberto((v) => !v)}>{soMais ? '+' : 'Enviar'}</button>
    <AnimatePresence>{aberto && botao.current && (
      <Popover ancora={botao.current} aoFechar={fechar} rotulo="Enviar arquivo" largura={290}>
        <h3>Enviar arquivo</h3>
        <button type="button" data-foco="" className="v3-popover-item" onClick={() => { fechar(); A.escolher(d); }}>Escolher no computador<em>imagem ou PDF</em></button>
        <hr /><h3>Link de entrega<small>vídeo ou pasta</small></h3>
        <form className="v3-arq-form" onSubmit={(e) => { e.preventDefault(); void A.registrarLink(d, link).then((ok) => { if (ok) { setLink(''); fechar(); } }); }}>
          <input type="text" inputMode="url" value={link} placeholder="https://drive.google.com/…" aria-label="Link de entrega" onChange={(e) => setLink(e.target.value)} />
          <button type="submit" className="v3-botao" disabled={!link.trim()}>Salvar o link</button>
        </form>
      </Popover>)}</AnimatePresence>
  </>);
}

export function ArquivoDaLinha({ d, A, aoVer, sempreMais }: { d: Peca; A: ArquivosDasLinhas; aoVer: (id: string) => void; sempreMais?: boolean }) {
  const [soltando, setSoltando] = useState(false), r = A.resumo(d.id), andamento = A.enviando[d.id];
  return (
    <span className="v3-arq" data-soltando={soltando ? '' : undefined}
      onDragOver={(e) => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); e.stopPropagation(); setSoltando(true); }} onDragLeave={() => setSoltando(false)}
      onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); setSoltando(false); void A.enviar(d, [...e.dataTransfer.files]); }}>
      <button type="button" className="v3-arq-olho" data-tem={r ? '' : undefined} aria-label={`Ver a arte de ${d.nome}`} title="Ver a peça pronta" onClick={() => aoVer(d.id)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></svg>
      </button>
      {andamento ? <em title="Enviando…">{andamento}</em> : !A.sabe ? <em title="Conferindo os arquivos…">·</em> : (<>
        {r && <a className="v3-arq-link" href={r.abrir || undefined} target="_blank" rel="noopener noreferrer" draggable={false} aria-label={`Abrir o arquivo de ${d.nome}`} title={dicaDoResumo(r)}>
          {r.video ? '▶' : '↗'}{r.mini && <img key={r.mini} src={r.mini} alt="" loading="lazy" draggable={false} onError={(e) => { e.currentTarget.hidden = true; }} />}{r.total > 1 && <i>{r.total}</i>}</a>}
        {(!r || sempreMais) && <Enviar d={d} A={A} soMais={Boolean(r)} />}
      </>)}
    </span>);
}
