// O PALCO DOS VÍDEOS (section.vv-palco, vybe-mundo.js:6091): só aparece quando alguém está com a câmera ou mostrando a
// tela. Um vídeo por pessoa, com o nome; "Parar de mostrar" quando a tela é minha, "Ampliar" (tela cheia) e recolher.
// Quem mostra a tela escolhe a qualidade (vale para todos); quem assiste pede outra qualidade a quem mostra.
// Pode ser arrastado; o duplo clique no topo volta ao canto. A posição fica guardada neste navegador.
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { mola } from '../motor/movimento';
import { NIVEIS_DA_TELA, NOTA_DA_QUALIDADE, detalheDaTela, fraseDoPedidoDeTela, nomeCurtoDaTela, type NivelDaTela } from '../regras/voz.ts';
import { alternarMidia, dispensarPedidoDeTela, mudarQualidadeDaTela, pedirQualidadeDaTela, useVoz } from '../voz/motor';
import { avisar } from './avisos';

const CHAVE = 'vybe.v3.palco';
function Video({ faixa, rotulo, destaque, aoPedir }: { faixa: unknown; rotulo: string; destaque: boolean; aoPedir?: (n: NivelDaTela) => void }) {
  const el = useRef<HTMLVideoElement>(null);
  useEffect(() => { const v = el.current; if (!v) return; v.srcObject = new MediaStream([faixa as MediaStreamTrack]); void v.play().catch(() => {}); return () => { v.srcObject = null; }; }, [faixa]);
  const ampliar = () => { const v = el.current; if (!v) return; if (v.requestFullscreen) v.requestFullscreen().catch(() => avisar('Não foi possível ampliar o vídeo. Tente pelo controle do vídeo.', { tipo: 'info' })); else avisar('Use o controle do vídeo para ampliar a tela.', { tipo: 'info' }); };
  return <figure data-destaque={destaque ? '' : undefined}><video ref={el} autoPlay muted playsInline onDoubleClick={ampliar} /><figcaption>{rotulo}{aoPedir && <select aria-label={`Pedir outra qualidade da tela de ${rotulo}`} title="Quem mostra a tela decide se muda; a qualidade é a mesma para todos" value="" onChange={(e) => { if (e.target.value) aoPedir(e.target.value as NivelDaTela); }}><option value="">Pedir qualidade…</option>{NIVEIS_DA_TELA.map((n) => <option key={n} value={n}>{nomeCurtoDaTela(n)}</option>)}</select>}<button type="button" onClick={ampliar}>Ampliar</button></figcaption></figure>;
}

export function Palco() {
  const v = useVoz();
  const [recolhido, setRecolhido] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => { try { const p = JSON.parse(localStorage.getItem(CHAVE) || 'null'); return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : { x: 0, y: 0 }; } catch { return { x: 0, y: 0 }; } });
  if (!v.videos.length) return null;
  const guardar = (p: { x: number; y: number }) => { setPos(p); try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch { /* vale só nesta abertura */ } };
  const minhaTela = v.videos.some((x) => x.meu && x.tipo === 'tela');
  const telas = v.videos.filter((x) => x.tipo === 'tela'), temTela = telas.length > 0;
  return (
    <motion.section className="v3-vidro v3-palco-videos" data-forte="" data-recolhido={recolhido ? '' : undefined} aria-label="Na chamada" drag dragMomentum={false} style={{ x: pos.x, y: pos.y }} onDragEnd={(_e, info) => guardar({ x: pos.x + info.offset.x, y: pos.y + info.offset.y })}
      initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={mola.assentar}>
      <header onDoubleClick={() => guardar({ x: 0, y: 0 })} title="Arraste para mover; duplo clique volta ao canto">
        <b>Na chamada</b><small>{v.videos.length === 1 ? '1 vídeo' : `${v.videos.length} vídeos`}</small>
        {minhaTela && <button type="button" className="v3-ficha" onPointerDown={(e) => e.stopPropagation()} onClick={() => void alternarMidia('screen')}>Parar de mostrar</button>}
        <button type="button" className="v3-ficha" aria-label={recolhido ? 'Abrir os vídeos' : 'Recolher os vídeos'} onPointerDown={(e) => e.stopPropagation()} onClick={() => setRecolhido((x) => !x)}>{recolhido ? '+' : '–'}</button>
      </header>
      {!recolhido && minhaTela && <div className="v3-palco-qualidade" onPointerDown={(e) => e.stopPropagation()}>
        <p><small>Qualidade da sua tela</small><span role="radiogroup" aria-label="Qualidade da sua tela">{NIVEIS_DA_TELA.map((n) => <button key={n} type="button" role="radio" className="v3-ficha" aria-checked={v.qualidadeDaTela === n} aria-pressed={v.qualidadeDaTela === n} title={detalheDaTela(n)} onClick={() => void mudarQualidadeDaTela(n)}>{nomeCurtoDaTela(n)}</button>)}</span></p>
        <small>{NOTA_DA_QUALIDADE}</small>
        {v.pedidoDeTela && <p role="status"><span>{fraseDoPedidoDeTela(v.pedidoDeTela, v.qualidadeDaTela)}</span>{v.pedidoDeTela.nivel !== v.qualidadeDaTela && <button type="button" className="v3-ficha" aria-pressed="true" onClick={() => void mudarQualidadeDaTela(v.pedidoDeTela!.nivel)}>Aplicar</button>}<button type="button" className="v3-ficha" onClick={dispensarPedidoDeTela}>{v.pedidoDeTela.nivel === v.qualidadeDaTela ? 'Entendi' : 'Agora não'}</button></p>}
      </div>}
      {!recolhido && <div className="v3-palco-grade" data-com-tela={temTela ? '' : undefined} onPointerDown={(e) => e.stopPropagation()}>
        {v.videos.map((x) => <Video key={x.chave} faixa={x.faixa} destaque={x.tipo === 'tela'} rotulo={`${x.nome || 'Alguém'}${x.tipo === 'tela' ? ' · tela' : ''}`} aoPedir={x.tipo === 'tela' && !x.meu && x.pessoa ? (n) => pedirQualidadeDaTela(x.pessoa, x.nome, n) : undefined} />)}
      </div>}
    </motion.section>
  );
}
