// O passeio de boas-vindas, o roteiro de cada tela e a Ajuda do VYBES (vybe-mundo-tutorial.js). Cada passo tem o fundo
// que segura os cliques, o recorte de luz em volta do alvo e o balão com título, a fala, "N de M", Pular, Voltar e
// Próximo/Concluir. Esc e as setas funcionam. O passeio abre uma vez, depois das boas-vindas; o roteiro de cada tela
// abre na primeira vez dela, depois do passeio; a Ajuda (o "?" do topo) refaz qualquer um.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { mola } from '../motor/movimento';
import { Janela } from '../pecas/Janela';
import { PASSEIO, ROTEIROS_DO_V3, telaDoPasseio, abreSozinho, passeioDaTela, passosDoPasseio, resumoDoRoteiro, roteiroDaTela, type Passo } from '../regras/passeio.ts';
import { guardarVisto, lerVistosDe, useTelaDoPasseio } from './passeioEstado';

const existe = (seletor: string) => { try { const e = document.querySelector<HTMLElement>(seletor); return Boolean(e && e.offsetParent !== null && e.getClientRects().length); } catch { return false; } };
const MARGEM = 12, VAO = 14, FOLGA = 8; // px: borda da tela, balão ↔ alvo, recorte em volta do alvo
type Caixa = { x: number; y: number; l: number; a: number };

function Balao({ passos, aoFechar }: { passos: Passo[]; aoFechar: (concluiu: boolean) => void }) {
  const [i, setI] = useState(0);
  const passo = passos[Math.min(i, passos.length - 1)], ultimo = i >= passos.length - 1;
  const balao = useRef<HTMLDivElement>(null);
  const [alvo, setAlvo] = useState<Caixa | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  // Mede o alvo e põe o balão do lado pedido; se não couber, do lado que couber; sempre dentro da tela.
  useLayoutEffect(() => {
    const medir = () => {
      const el = passo.alvo ? document.querySelector<HTMLElement>(passo.alvo) : null, b = balao.current; if (!b) return;
      const bl = b.offsetWidth, ba = b.offsetHeight;
      if (!el) { setAlvo(null); setPos({ x: Math.round((innerWidth - bl) / 2), y: Math.round((innerHeight - ba) / 2) }); return; }
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = el.getBoundingClientRect(), c: Caixa = { x: Math.max(4, r.left - FOLGA), y: Math.max(4, r.top - FOLGA), l: Math.min(innerWidth - 8, r.width + 2 * FOLGA), a: Math.min(innerHeight - 8, r.height + 2 * FOLGA) };
      const lados = { direita: { x: c.x + c.l + VAO, y: c.y }, esquerda: { x: c.x - bl - VAO, y: c.y }, baixo: { x: c.x, y: c.y + c.a + VAO }, cima: { x: c.x, y: c.y - ba - VAO } };
      const cabe = (p: { x: number; y: number }) => p.x >= MARGEM && p.y >= MARGEM && p.x + bl <= innerWidth - MARGEM && p.y + ba <= innerHeight - MARGEM;
      const ordem = [passo.lado, 'direita', 'baixo', 'esquerda', 'cima'] as const, lado = ordem.find((l) => cabe(lados[l]));
      // Alvo que toma a tela inteira: o balão fica por cima dele, no canto de baixo.
      const p = lado ? lados[lado] : { x: innerWidth - bl - 24, y: innerHeight - ba - 24 };
      setAlvo(c); setPos({ x: Math.max(MARGEM, Math.min(p.x, innerWidth - bl - MARGEM)), y: Math.max(MARGEM, Math.min(p.y, innerHeight - ba - MARGEM)) });
    };
    medir(); addEventListener('resize', medir); addEventListener('scroll', medir, true);
    return () => { removeEventListener('resize', medir); removeEventListener('scroll', medir, true); };
  }, [passo]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); aoFechar(false); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (ultimo) aoFechar(true); else setI((n) => n + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setI((n) => Math.max(0, n - 1)); }
    };
    addEventListener('keydown', tecla, true); return () => removeEventListener('keydown', tecla, true);
  }, [ultimo, aoFechar]);
  useEffect(() => { balao.current?.querySelector<HTMLElement>('[data-principal]')?.focus(); }, [i]);
  return createPortal(
    <motion.div className="v3-passeio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
      {alvo ? <motion.div className="v3-passeio-luz" aria-hidden="true" initial={false} animate={{ left: alvo.x, top: alvo.y, width: alvo.l, height: alvo.a }} transition={mola.assentar} /> : <div className="v3-passeio-fundo" aria-hidden="true" />}
      <motion.div ref={balao} className="v3-vidro v3-passeio-balao" data-forte="" role="dialog" aria-modal="true" aria-label={passo.titulo} initial={false} animate={pos ? { left: pos.x, top: pos.y, opacity: 1 } : { opacity: 0 }} transition={mola.assentar}>
        <div className="v3-passeio-cab"><i aria-hidden="true">V</i><b>{passo.titulo}</b><small>{i + 1} de {passos.length}</small></div>
        <p aria-live="polite">{passo.texto}</p>
        <div className="v3-passeio-pe">
          {!ultimo && <button type="button" className="v3-passeio-pular" onClick={() => aoFechar(false)}>Pular</button>}
          {i > 0 && <button type="button" className="v3-botao" onClick={() => setI(i - 1)}>Voltar</button>}
          <button type="button" className="v3-botao" data-tipo="acao" data-principal="" onClick={() => (ultimo ? aoFechar(true) : setI(i + 1))}>{ultimo ? 'Concluir' : 'Próximo'}</button>
        </div>
      </motion.div>
    </motion.div>, document.body);
}

// Quem decide quando o passeio abre. `livre` = nada por cima (entrada, boas-vindas, janelas); `ajuda` = o "?" foi tocado.
export function Passeios({ rota, pessoaId, nome, livre, ajuda, aoFecharAjuda }: { rota: string; pessoaId: string | number; nome: string; livre: boolean; ajuda: boolean; aoFecharAjuda: () => void }) {
  const tela = telaDoPasseio(rota, useTelaDoPasseio());
  const [aberto, setAberto] = useState<{ chave: string; passos: Passo[] } | null>(null);
  const primeiro = nome.trim().split(/\s+/)[0] || '';
  const abrir = (chave: string) => {
    const passos = chave === PASSEIO ? passosDoPasseio(primeiro, existe) : roteiroDaTela(chave.replace(/^tela:/, ''), primeiro, existe)?.passos || [];
    if (passos.length) setAberto({ chave, passos }); else guardarVisto(pessoaId, chave);
  };
  // O passeio de boas-vindas abre uma vez, 1,2 s depois de a tela aparecer; o roteiro de cada tela, na primeira vez
  // dela e só depois do passeio. Nada abre por cima de quem está no meio de uma ação (janela, gaveta, menu).
  useEffect(() => {
    if (!livre || aberto || ajuda) return;
    const t = setTimeout(() => {
      if (document.querySelector('.v3-janela-fundo, .v3-popover, [role="dialog"]')) return;
      const v = lerVistosDe(pessoaId);
      if (!v.passeios[PASSEIO]) abrir(PASSEIO);
      else if (tela && abreSozinho(v, tela)) abrir(passeioDaTela(tela));
    }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [livre, aberto, ajuda, tela, pessoaId]);
  const vistos = ajuda ? lerVistosDe(pessoaId) : null;
  const daqui = tela ? resumoDoRoteiro(tela) : null;
  return (<>
    <AnimatePresence>{aberto && <Balao key={aberto.chave} passos={aberto.passos} aoFechar={() => { guardarVisto(pessoaId, aberto.chave); setAberto(null); }} />}</AnimatePresence>
    <AnimatePresence>{ajuda && vistos && !aberto && (
      <Janela key="ajuda" titulo="Ajuda do VYBES" sub="Os passeios e o tutorial de cada tela. Tudo fica só neste navegador." aoFechar={aoFecharAjuda} largura={520}>
        <div className="v3-ajuda">
          {daqui && <button type="button" data-foco="" onClick={() => { aoFecharAjuda(); abrir(passeioDaTela(daqui.id)); }}><span><b>Tutorial desta tela</b><small>{daqui.nome}: {daqui.resumo}</small></span><em>Abrir</em></button>}
          <button type="button" onClick={() => { aoFecharAjuda(); abrir(PASSEIO); }}><span><b>Refazer o passeio</b><small>O seu dia, o menu, as ferramentas, o Centro e onde me chamar.</small></span><em data-visto={vistos.passeios[PASSEIO] ? '' : undefined}>{vistos.passeios[PASSEIO] ? 'Visto' : 'Novo'}</em></button>
          <h3>Telas</h3>
          {ROTEIROS_DO_V3.map((id) => { const r = resumoDoRoteiro(id), visto = Boolean(vistos.passeios[passeioDaTela(id)]); return r ? (
            <button key={id} type="button" disabled={id !== tela} title={id !== tela ? 'Abra esta tela para ver o tutorial dela' : undefined} onClick={() => { aoFecharAjuda(); abrir(passeioDaTela(id)); }}><span><b>{r.nome}</b><small>{r.resumo}</small></span><em data-visto={visto ? '' : undefined}>{visto ? 'Visto' : 'Novo'}</em></button>) : null; })}
          <p>Cada tela tem o tutorial dela: abra a tela e toque em "Tutorial desta tela".</p>
        </div>
      </Janela>)}</AnimatePresence>
  </>);
}
