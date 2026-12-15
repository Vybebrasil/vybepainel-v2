// O ANDAR POR DENTRO: as salas e as mesas dos agentes em voxel, com o mesmo motor do sistema atual
// (mundo/sala.mjs, abrirAndar). Aqui fica só montar no canvas, repassar gente e estados, e desmontar.
import { useEffect, useRef, useState } from 'react';

type Cena = { pessoas: (l: object[], minha: string) => void; agentes: (m: object) => void; aoClicarSala: (f: (zona: string, fx: number, fz: number, jogo?: string) => void) => void; aoClicarAgente: (f: (setor: string) => void) => void; aoClicarMesaLivre: (f: () => void) => void; verAndar: () => void; destruir: () => void };
export type Props = { andar: { id: string; nome: string; cor: string; zonas: object[]; agentes: object[]; mesasLivres: number }; gente: object[]; minhaZona: string; estados: object; aoSala: (zona: string, jogo?: string) => void; aoAgente: (setor: string) => void; aoMesaLivre: () => void };
const temWebgl = () => { try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };

export default function Andar({ andar, gente, minhaZona, estados, aoSala, aoAgente, aoMesaLivre }: Props) {
  const tela = useRef<HTMLCanvasElement>(null), cena = useRef<Cena | null>(null), cb = useRef({ aoSala, aoAgente, aoMesaLivre }), dados = useRef({ gente, minhaZona, estados }), [fase, setFase] = useState<'montando' | 'pronto' | 'erro' | 'sem3d'>('montando'), [tentativa, setTentativa] = useState(0);
  cb.current = { aoSala, aoAgente, aoMesaLivre }; dados.current = { gente, minhaZona, estados };
  useEffect(() => { if (!temWebgl()) { setFase('sem3d'); return; } let vivo = true; setFase('montando');
    void (async () => { try { const { abrirAndar } = await import('../../../../mundo/mundo-3d.mjs'); if (!vivo || !tela.current) return;
      const c = abrirAndar(tela.current, { zonas: andar.zonas, titulo: andar.nome, agentes: andar.agentes, cor: andar.cor, mesasLivres: andar.mesasLivres }) as Cena; if (!vivo) { c.destruir(); return; }
      cena.current = c; c.aoClicarSala((zona, _fx, _fz, jogo) => cb.current.aoSala(zona, jogo)); c.aoClicarAgente((s) => cb.current.aoAgente(s)); c.aoClicarMesaLivre(() => cb.current.aoMesaLivre()); c.pessoas(dados.current.gente, dados.current.minhaZona); c.agentes(dados.current.estados); setFase('pronto');
    } catch (e) { console.error('[andar]', e); if (vivo) setFase('erro'); } })();
    return () => { vivo = false; cena.current?.destruir(); cena.current = null; }; }, [andar.id, tentativa]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fase === 'pronto') cena.current?.pessoas(gente, minhaZona); }, [JSON.stringify(gente), minhaZona, fase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fase === 'pronto') cena.current?.agentes(estados); }, [JSON.stringify(estados), fase]); // eslint-disable-line react-hooks/exhaustive-deps
  return (<section className="v3-ce-mapa v3-pd-dentro" data-fase={fase} aria-label={`${andar.nome} por dentro`}>
    <div className="v3-ce-palco"><canvas ref={tela} role="img" aria-label={`${andar.nome} por dentro, em 3D. As salas e os agentes estão na lista abaixo.`} /></div>
    {fase === 'montando' && <p className="v3-ce-aviso" role="status">Montando o andar…</p>}
    {(fase === 'erro' || fase === 'sem3d') && <p className="v3-ce-aviso" role="alert">{fase === 'sem3d' ? 'Este navegador está sem aceleração 3D (WebGL): o andar por dentro não abre aqui.' : 'Não foi possível montar o andar por dentro.'} As salas e os agentes continuam na lista abaixo.{fase === 'erro' && <> <button type="button" className="v3-dm-link" onClick={() => setTentativa(tentativa + 1)}>Tentar de novo</button></>}</p>}
    {fase === 'pronto' && <div className="v3-ce-controles"><button type="button" className="v3-botao" onClick={() => cena.current?.verAndar()}>Ver o andar todo</button></div>}
  </section>);
}
