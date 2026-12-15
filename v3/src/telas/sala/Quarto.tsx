// O QUARTO DA MINHA SALA em voxel: o mesmo motor do sistema atual (mundo/quarto.mjs, abrirQuarto) num canvas do v3.
// Anda-se por ladrilho: clique no piso (o caminho contorna os móveis) ou W A S D e as setas. As contas estão em
// regras/quarto.ts e o relógio dos passos em voz/andar.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { lerFisica } from '../../dados/moveis';
import * as Q from '../../regras/quarto.ts';
import { andar, chegar, useMeuLugar } from '../../voz/andar';
import { irParaSala } from '../../voz/motor';

export type Cena = { iniciarEdicao: (o: object) => boolean; pararEdicao: () => void; selecionar: (i: number | null) => void; segurar: (classe: string | null) => void; girar: () => void; guardar: () => void; definirItens: (itens: Q.Item[]) => void; definirAcabamento: (sala: string, a: { piso: [string, string] | null; parede: string | null }) => void; W: number; D: number; pessoas: (l: object[], zona: string) => void; aoClicarPiso: (f: (x: number, y: number) => void) => void; itens: (l: Q.Item[]) => void; verTudo: () => void; destruir: () => void };
export type Props = { zona: string; nome: string; base: Q.Base; online: Q.NaSala[]; eu: string; conectado: boolean; minhaZona: string; trancada: boolean; falando: string[]; decoracao?: Q.Acabamento; decorando?: boolean; aoCena?: (c: Cena | null) => void };
const temWebgl = () => { try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };
// O motor do quarto lê do navegador duas coisas que no sistema atual vêm do Escritório antigo: a ficha de cada móvel
// (o que é assento, cama ou não se pisa) e quem está falando. O v3 entrega as duas sem trazer o Escritório antigo.
let falandoAgora: string[] = [];
const G = globalThis as unknown as { mapaCarregarFisica?: () => Promise<Q.Fisica>; escritorioPessoasFalando?: () => string[] };

export default function Quarto({ zona, nome, base, online, eu, conectado, minhaZona, trancada, falando, decoracao, decorando = false, aoCena }: Props) {
  const tela = useRef<HTMLCanvasElement>(null), cena = useRef<Cena | null>(null), [fase, setFase] = useState<'montando' | 'pronto' | 'erro' | 'sem3d'>('montando'), [tentativa, setTentativa] = useState(0), [bloqueado, setBloqueado] = useState<Set<string>>(() => new Set());
  const quarto = useMemo(() => Q.quartoDe(base, zona, nome, decoracao), [base, zona, nome, decoracao?.sala_piso, decoracao?.sala_parede]), // eslint-disable-line react-hooks/exhaustive-deps
     itens = JSON.stringify(quarto.itens), lugar = useMeuLugar(), naSala = conectado ? minhaZona === zona : true, // sem conexão com o escritório dá para andar na própria sala, só que ninguém vê
     meu = naSala && lugar?.zona === zona ? { x: lugar.x, y: lugar.y } : null;
  const gente = useMemo(() => Q.gente(conectado ? online : [{ id: eu, nome: 'Você', zona }], zona, eu, meu, quarto.w, quarto.h), [conectado, online, zona, eu, meu?.x, meu?.y, quarto.w, quarto.h]); // eslint-disable-line react-hooks/exhaustive-deps
  const vivo = useRef({ gente, naSala, meu, bloqueado, conectado, trancada, decorando }); vivo.current = { gente, naSala, meu, bloqueado, conectado, trancada, decorando }; falandoAgora = falando;
  const chao = (): Q.Chao => ({ w: quarto.w, h: quarto.h, bloqueado: vivo.current.bloqueado, ocupado: Q.ocupados(vivo.current.gente) });

  // Entrar na sala é aparecer na porta.
  useEffect(() => { if (naSala && lugar?.zona !== zona) chegar(zona, Q.entrada(quarto.w, quarto.h)); }, [naSala, zona, lugar?.zona, quarto.w, quarto.h]);
  // O que os móveis bloqueiam, pela ficha de cada um e pelo tamanho no chão.
  useEffect(() => { let ok = true; void Promise.all([lerFisica(), import('../../../../mundo/sala.mjs')]).then(([f, m]) => { if (ok) setBloqueado(Q.bloqueados(JSON.parse(itens) as Q.Item[], f, m.pegada)); }, () => undefined); return () => { ok = false; }; }, [itens]);

  useEffect(() => { if (!temWebgl()) { setFase('sem3d'); return; } let ligado = true; setFase('montando'); G.mapaCarregarFisica ||= lerFisica; G.escritorioPessoasFalando ||= () => falandoAgora;
    void (async () => { try { const { abrirQuarto } = await import('../../../../mundo/mundo-3d.mjs'); if (!ligado || !tela.current) return;
      const c = abrirQuarto(tela.current, { quarto: { ...quarto, itens: JSON.parse(itens), ehDeParede: (classe: string) => /^vybeimg_/.test(classe) } }) as Cena; if (!ligado) { c.destruir(); return; }
      cena.current = c; aoCena?.(c); c.pessoas(vivo.current.gente, zona);
      c.aoClicarPiso((x, y) => { const s = vivo.current; if (s.decorando) return; // decorando, o clique no chão é do Decorar
        if (!s.naSala) { if (s.trancada) avisar('A sala está trancada.', { tipo: 'info' }); else irParaSala(zona); return; }
        const r = Q.caminho(s.meu || Q.entrada(quarto.w, quarto.h), { x, y }, chao()); if (r.aviso) avisar(r.aviso, { tipo: 'info', ms: 4000 }); else andar(r.passos); });
      setFase('pronto');
    } catch (e) { console.error('[quarto]', e); if (ligado) setFase('erro'); } })();
    return () => { ligado = false; aoCena?.(null); cena.current?.destruir(); cena.current = null; }; }, [zona, tentativa]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fase === 'pronto') cena.current?.pessoas(gente, zona); }, [JSON.stringify(gente), falando.join(','), fase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fase === 'pronto') cena.current?.itens(JSON.parse(itens) as Q.Item[]); }, [itens]); // eslint-disable-line react-hooks/exhaustive-deps
  // W A S D e as setas: um ladrilho por toque (segurar repete), Shift corre. Fora de campo de texto e sem janela aberta.
  useEffect(() => { if (!naSala || fase !== 'pronto' || decorando) return; const f = (e: KeyboardEvent) => { if (!Q.ehTeclaDeAndar(e.key) || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target as HTMLElement | null; if (t?.closest?.('input, textarea, select, [contenteditable=true], [role=dialog], [role=alertdialog]') || document.querySelector('[role=dialog], [role=alertdialog]')) return;
      const s = vivo.current; if (!s.meu) return; e.preventDefault(); const n = Q.passoDaTecla(e.key, s.meu, chao()); if (n) andar([n], e.shiftKey); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [naSala, fase, decorando]); // eslint-disable-line react-hooks/exhaustive-deps

  return (<section className="v3-ce-mapa v3-pd-dentro v3-sl-3d" data-fase={fase} aria-label="O quarto">
    <div className="v3-ce-palco"><canvas ref={tela} role="img" aria-label={`Minha sala: ${quarto.nome}. Arraste para mover a vista, use a roda para aproximar e ande clicando no piso ou com W A S D.`} /></div>
    {fase === 'montando' && <p className="v3-ce-aviso" role="status">Montando a sua sala…</p>}
    {(fase === 'erro' || fase === 'sem3d') && <p className="v3-ce-aviso" role="alert"><b>Não deu para abrir a sala em 3D.</b> {fase === 'sem3d' ? 'Este navegador está sem aceleração 3D (WebGL).' : 'O desenho não carregou.'} Os cartões ao lado continuam valendo.{fase === 'erro' && <> <button type="button" className="v3-dm-link" onClick={() => setTentativa(tentativa + 1)}>Tentar de novo</button></>}</p>}
    {fase === 'pronto' && <div className="v3-ce-controles"><button type="button" className="v3-botao" onClick={() => cena.current?.verTudo()}>Ver a sala toda</button></div>}
    {fase === 'pronto' && !decorando && <p className="v3-ce-ajuda">{!naSala ? 'Clique no piso para entrar na sala.' : `${Q.AJUDA}${conectado ? '' : ' Sem conexão com o escritório: só você se vê andando.'}`}{quarto.nota ? ` ${quarto.nota}` : ''}</p>}
  </section>);
}
