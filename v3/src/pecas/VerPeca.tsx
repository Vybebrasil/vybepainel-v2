// O OLHINHO: a peça pronta em tamanho grande, sem abrir a gaveta. ← → passam os arquivos da peça (carrossel) e ↑ ↓ passam
// a peça da lista de onde ela foi aberta, para conferir o dia inteiro sem fechar.
import { useEffect, useRef, useState } from 'react';
import { useArteDaPeca } from '../dados/arte';
import type { Peca } from '../regras/fila.ts';
import { abrirPeca } from '../telas/peca/aberta';
import { ImagemGrande, useAdiantar } from './ImagemGrande';
import { Janela } from './Janela';
import './arquivos.css';

export function VerPeca({ d, ids, aoTrocar, aoFechar, aoEnviar }: { d: Peca; ids: string[]; aoTrocar: (id: string) => void; aoFechar: () => void; aoEnviar: (d: Peca) => void }) {
  const { arte, carregando, erro, recarregar } = useArteDaPeca(d.id, d.formato || d.nome);
  const [k, setK] = useState(0), toque = useRef<number | null>(null); // no celular, arrastar para o lado passa a página
  useEffect(() => setK(0), [d.id]);
  const n = arte.itens.length, vez = Math.min(k, Math.max(0, n - 1)), m = arte.itens[vez], i = ids.indexOf(d.id), varias = ids.length > 1 && i >= 0;
  // As páginas desta peça e a primeira da próxima já vêm buscadas: passar é na hora.
  const seguinte = useArteDaPeca(varias && !carregando ? ids[i + 1] || '' : '', '');
  useAdiantar([...arte.itens, ...seguinte.arte.itens.slice(0, 1)].map((x) => (x.tipo === 'imagem' ? x.src : '')), vez);
  const arquivo = (p: number) => setK(Math.max(0, Math.min(n - 1, vez + p))), peca = (p: number) => { const id = ids[i + p]; if (varias && id) aoTrocar(id); };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.matches?.('input, textarea, video')) return;
      const passo = ({ ArrowLeft: () => arquivo(-1), ArrowRight: () => arquivo(1), ArrowUp: () => peca(-1), ArrowDown: () => peca(1) } as Record<string, () => void>)[e.key];
      if (passo) { e.preventDefault(); passo(); }
    };
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla);
  });
  const abrir = m?.abrir || arte.abrir;
  const vazio = carregando ? <b>Buscando a arte…</b>
    : erro ? <><b>Não foi possível abrir a arte.</b><p>{erro.message}</p><button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></>
    : arte.abrir ? <><b>O material desta peça é um link.</b><p>Ele não pode ser mostrado aqui. Abra numa aba nova.</p></>
    : <><b>Ainda sem material.</b><p>Quando a arte ficar pronta, envie o arquivo ou registre o link de entrega para ela aparecer aqui.</p></>;
  return (
    <Janela titulo={d.nome} sub={[d.clientes.join(', ') || 'Sem cliente', d.status].filter(Boolean).join(' · ')} aoFechar={aoFechar} largura={920}
      pe={<div className="v3-ver-pe">
        <small>{[n > 1 ? '← → passam os arquivos' : '', varias ? '↑ ↓ passam a peça' : ''].filter(Boolean).join(' · ')}</small>
        <button type="button" className="v3-botao" onClick={() => aoEnviar(d)}>Enviar arquivo</button>
        <button type="button" className="v3-botao" onClick={() => { aoFechar(); abrirPeca(d.id); }}>Abrir a peça</button>
        {m?.baixar && <a className="v3-botao" href={m.baixar} download={m.nome}>Baixar</a>}
        {abrir && <a className="v3-botao" data-tipo="tinta" href={abrir} target="_blank" rel="noopener noreferrer">Abrir o arquivo</a>}
      </div>}>
      <div className="v3-ver" tabIndex={0} data-foco="">
        <div className="v3-ver-pecas">
          {varias ? <button type="button" className="v3-ficha" disabled={i <= 0} onClick={() => peca(-1)}>‹ Peça anterior</button> : <i />}
          <span aria-live="polite">{[m?.nome, n > 1 ? `arquivo ${vez + 1} de ${n}` : '', varias ? `peça ${i + 1} de ${ids.length}` : ''].filter(Boolean).join(' · ')}</span>
          {varias ? <button type="button" className="v3-ficha" disabled={i >= ids.length - 1} onClick={() => peca(1)}>Próxima peça ›</button> : <i />}
        </div>
        <div className="v3-ver-palco">
          <button type="button" aria-label="Arquivo anterior" disabled={vez <= 0} onClick={() => arquivo(-1)}>‹</button>
          <div className="v3-ver-midia" onTouchStart={(e) => { toque.current = e.touches.length === 1 ? e.touches[0].clientX : null; }}
            onTouchEnd={(e) => { const de = toque.current; toque.current = null; if (de === null) return; const andou = e.changedTouches[0].clientX - de; if (Math.abs(andou) > 45) arquivo(andou < 0 ? 1 : -1); }}>
            {!m ? <div className="v3-ver-vazio">{vazio}</div>
              : m.tipo === 'imagem' ? <ImagemGrande key={m.src} src={m.src} mini={m.mini} nome={m.nome} />
              : m.src ? <video key={m.src} src={m.src} poster={m.mini || undefined} controls playsInline preload="metadata" />
              : <iframe key={m.player} src={m.player} title={m.nome} allow="fullscreen" allowFullScreen />}
            {m?.capa && <em>Capa</em>}
          </div>
          <button type="button" aria-label="Próximo arquivo" disabled={vez >= n - 1} onClick={() => arquivo(1)}>›</button>
        </div>
        {n > 1 && <div className="v3-ver-fita" role="group" aria-label="Arquivos da peça">
          {arte.itens.map((x, j) => <button key={`${j}:${x.nome}`} type="button" aria-current={j === vez ? 'true' : undefined} aria-label={`${j + 1}: ${x.nome}`} title={x.nome} onClick={() => setK(j)}>{x.mini ? <img src={x.mini} alt="" loading="lazy" /> : x.tipo === 'video' ? '▶' : j + 1}</button>)}
        </div>}
      </div>
    </Janela>);
}
