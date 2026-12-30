// O QUARTO DA MINHA SALA com o desenho original do Habbo (habbo/cena.ts, o mesmo motor 2D do Escritório).
// Anda-se por ladrilho: clique no piso (o caminho contorna os móveis), num sofá ou cadeira para sentar, ou W A S D e as
// setas. O relógio dos passos está em voz/andar.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { avisar } from '../../casca/avisos';
import type { Cena } from '../../habbo/cena';
import * as Q from '../../regras/quarto.ts';
import { andar, chegar, useMeuLugar } from '../../voz/andar';
import { irParaSala } from '../../voz/motor';
import type { Balao } from '../../regras/minhaSala.ts';
import { BalaoDoDia } from './BalaoDoDia';

export type { Cena } from '../../habbo/cena';
export type Props = { zona: string; nome: string; base: Q.Base; perfil: Record<string, unknown>; online: Q.NaSala[]; eu: string; conectado: boolean; minhaZona: string; trancada: boolean; falando: string[]; dia?: Balao | null; decorando?: boolean; aoCena?: (c: Cena | null) => void };

export default function Quarto({ zona, nome, base, perfil, online, eu, conectado, minhaZona, trancada, falando, dia, decorando = false, aoCena }: Props) {
  const quadro = useRef<HTMLElement>(null), palco = useRef<HTMLDivElement>(null), cena = useRef<Cena | null>(null), [fase, setFase] = useState<'montando' | 'pronto' | 'erro'>('montando'), [tentativa, setTentativa] = useState(0), [medida, setMedida] = useState({ w: Q.LADO, h: Q.LADO });
  const lugar = useMeuLugar(), naSala = conectado ? minhaZona === zona : true, // sem conexão com o escritório dá para andar na própria sala, só que ninguém vê
     meu = naSala && lugar?.zona === zona ? { x: lugar.x, y: lugar.y } : null, meuPerfil = conectado ? undefined : perfil;
  const gente = useMemo(() => Q.gente(conectado ? online : [{ id: eu, nome: 'Você', zona, perfil: meuPerfil }], zona, eu, meu, medida.w, medida.h), [conectado, online, zona, eu, meu?.x, meu?.y, medida.w, medida.h, meuPerfil]); // eslint-disable-line react-hooks/exhaustive-deps
  const vivo = useRef({ gente, naSala, meu, trancada, decorando, base, perfil, falando }); vivo.current = { gente, naSala, meu, trancada, decorando, base, perfil, falando };

  // Entrar na sala é aparecer na porta; com alguém parado nela, no ladrilho livre ao lado.
  const naPorta = () => { const c = cena.current, e = c?.entrada || Q.entrada(); if (!c || !Q.ocupados(vivo.current.gente).has(`${e.x},${e.y}`)) return e; for (const [x, y] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const n = c.passo(e, x, y); if (n) return n; } return e; };
  useEffect(() => { if (fase === 'pronto' && naSala && lugar?.zona !== zona) chegar(zona, naPorta()); }, [fase, naSala, zona, lugar?.zona]);
  useEffect(() => { let ligado = true; setFase('montando');
    void (async () => { try { const { abrirSala } = await import('../../habbo/cena'); if (!ligado || !palco.current) return;
      const c = await abrirSala(palco.current, { zona, nome, base: vivo.current.base as never, perfil: vivo.current.perfil, eu }); if (!ligado) { c.destruir(); return; }
      cena.current = c; setMedida({ w: c.W, h: c.D }); aoCena?.(c); c.pessoas(vivo.current.gente, vivo.current.falando);
      c.aoClicarPiso((p) => { const s = vivo.current; if (s.decorando) return; // decorando, o clique no chão é do Decorar
        if (!s.naSala) { if (s.trancada) avisar('A sala está trancada.', { tipo: 'info' }); else irParaSala(zona); return; }
        const r = c.caminho(s.meu || c.entrada, p); if (r.aviso) avisar(r.aviso, { tipo: 'info', ms: 4000 }); else andar(r.passos); });
      setFase('pronto');
    } catch (e) { console.error('[quarto]', e); if (ligado) setFase('erro'); } })();
    return () => { ligado = false; aoCena?.(null); cena.current?.destruir(); cena.current = null; }; }, [zona, tentativa]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fase === 'pronto') cena.current?.pessoas(gente, falando); }, [JSON.stringify(gente), falando.join(','), fase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const c = cena.current; if (fase !== 'pronto' || !c || decorando) return; c.atualizar(base as never, perfil); setMedida((m) => (m.w === c.W && m.h === c.D ? m : { w: c.W, h: c.D })); }, [base, perfil, decorando, fase]);
  // W A S D e as setas: um ladrilho por toque (segurar repete), Shift corre. Fora de campo de texto e sem janela aberta.
  useEffect(() => { if (!naSala || fase !== 'pronto' || decorando) return; const f = (e: KeyboardEvent) => { const d = Q.direcaoDaTecla(e.key); if (!d || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target as HTMLElement | null; if (t?.closest?.('input, textarea, select, [contenteditable=true], [role=dialog], [role=alertdialog]') || document.querySelector('[role=dialog], [role=alertdialog]')) return;
      const s = vivo.current; if (!s.meu) return; e.preventDefault(); const n = cena.current?.passo(s.meu, d[0], d[1]); if (n) andar([n], e.shiftKey); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [naSala, fase, decorando]);

  return (<div className="v3-sl-caixa"><section ref={quadro} className="v3-ce-mapa v3-pd-dentro v3-sl-3d" data-fase={fase} aria-label="O quarto">
    <div className="v3-sl-palco" ref={palco} role="group" aria-label={`${nome || 'Sala'}. Arraste para mover a vista, use a roda para aproximar e ande clicando no piso ou com W A S D.`} />
    {fase === 'montando' && <p className="v3-ce-aviso" role="status">Montando a sala…</p>}
    {fase === 'erro' && <p className="v3-ce-aviso" role="alert"><b>Não deu para abrir a sala.</b> O desenho não carregou. <button type="button" className="v3-dm-link" onClick={() => setTentativa(tentativa + 1)}>Tentar de novo</button></p>}
    {fase === 'pronto' && <div className="v3-ce-controles"><button type="button" className="v3-botao" onClick={() => cena.current?.verTudo()}>Ver a sala toda</button></div>}
    {fase === 'pronto' && !decorando && dia && cena.current && <BalaoDoDia lugar={cena.current.balao} quadro={quadro} dia={dia} />}
  </section>
    {fase === 'pronto' && !decorando && <p title={Q.AJUDA}>{!naSala ? 'Clique no piso para entrar na sala.' : `${Q.AJUDA}${conectado ? '' : ' Sem conexão com o escritório: só você se vê andando.'}`}</p>}
  </div>);
}
