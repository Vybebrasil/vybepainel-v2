// O baralho "Para aprovar agora" (decidirHtml, vybe-mundo.js:1010): uma carta por vez, com a arte, o cliente, o título,
// status e grupo, quando veicula, o head e há quanto tempo está parada. Aprovar e Pedir alteração passam pelos portões.
// Setas na tela e no teclado passam as cartas; clicar numa vizinha leva a ela.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirPortao } from '../../dados/acoes';
import { irPara } from '../../casca/rota';
import { usePrevias } from '../../dados/aprovacoes';
import type { Catalogo } from '../../dados/pecas';
import { mola } from '../../motor/movimento';
import { semGrito, somarDias, type Peca } from '../../regras/fila.ts';
import { conferenciaDe, destinosDaDecisao, paradaHa, quandoVeicula, type Decisao } from '../../regras/portoes.ts';
import { MOTIVOS, avisoDeAbrir } from '../../regras/aprovacao.ts';
import { abrirPeca } from '../peca/aberta';
import { useFluxos } from './Controles';

export function Baralho({ fila, statusDe, quadroDe, hoje, titulo = 'Para aprovar agora', naFolha }: { fila: Decisao[]; statusDe: Record<Peca['origem'], Catalogo[]>; quadroDe: Record<Peca['origem'], string>; hoje: string; titulo?: string; naFolha?: boolean }) {
  const fluxos = useFluxos();
  const [pos, setPos] = useState(0);
  const i = Math.min(pos, fila.length - 1);
  useEffect(() => { if (pos > fila.length - 1) setPos(Math.max(0, fila.length - 1)); }, [pos, fila.length]);
  // Só as três cartas da vez pedem a prévia.
  const daVez = fila.slice(i, i + 3);
  const previas = usePrevias(daVez.map((x) => x.d.id));
  const arquivoDe = (id: string) => previas.dados?.itens?.[id];
  const passar = (n: number) => setPos((p) => Math.max(0, Math.min(fila.length - 1, p + n)));
  const decidir = (tipo: 'aprovar' | 'alterar') => {
    const d = fila[i].d;
    const abrir = (motivo: string) => { avisar(avisoDeAbrir(motivo), { tipo: 'info', ms: 7000 }); abrirPeca(d.id); };
    if (!fila[i].carregada) { abrir(MOTIVOS.semPeca); return; }
    const destinos = destinosDaDecisao(d.status, statusDe[d.origem], fluxos.dados?.fluxo?.boards?.[quadroDe[d.origem]]);
    const destino = tipo === 'aprovar' ? destinos.aprovar : destinos.alterar;
    if (!destino) { abrir(tipo === 'aprovar' ? MOTIVOS.semAprovar : MOTIVOS.semAlterar); return; }
    if (tipo === 'aprovar' && conferenciaDe(d, destino).tipo === 'bastao') { abrir(MOTIVOS.bastao); return; }
    // Aprovar abre sempre a conferência (qualidade ou material); Pedir alteração, o formulário de contexto.
    abrirPortao({ tipo: tipo === 'alterar' ? 'contexto' : conferenciaDe(d, destino).tipo === 'material' ? 'material' : 'qualidade', d, destino });
  };
  if (!fila.length) return null;
  const x = fila[i];

  return (
    <div className={naFolha ? 'v3-folha v3-baralho' : 'v3-borda-luz-dentro v3-baralho'} data-folha={naFolha ? '' : undefined} tabIndex={0} aria-label={`${titulo}. Use as setas para passar as cartas.`}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') passar(-1); if (e.key === 'ArrowRight') passar(1); }}>
      <div className="v3-baralho-cab"><small>{titulo}</small><span className="v3-num">{i + 1} de {fila.length}</span><button type="button" onClick={() => irPara('conteudo')}>lista</button></div>
      <div className="v3-baralho-palco">
        <AnimatePresence initial={false} mode="popLayout">
          {daVez.map((c, k) => {
            const a = arquivoDe(c.d.id), video = /^(mp4|mov|webm)$/i.test(a?.extensao || '');
            return (
              <motion.button key={c.d.id} type="button" className="v3-carta" data-frente={k === 0 ? '' : undefined} tabIndex={k === 0 ? -1 : 0} aria-label={k === 0 ? `Arte de ${c.d.nome}` : `Ir para ${c.d.nome}`}
                style={{ zIndex: 3 - k }} initial={{ opacity: 0, x: 60, scale: 0.9 }} animate={{ opacity: 1 - k * 0.3, x: k * 18, y: k * -6, scale: 1 - k * 0.07, rotate: k * 2.5 }} exit={{ opacity: 0, x: -70, rotate: -8, scale: 0.92 }} transition={mola.assentar}
                onClick={() => { if (k) passar(k); }}>
                {a?.thumb ? <img src={a.thumb} alt="" /> : <span className="v3-carta-vazia">{c.d.formato || 'Peça'}</span>}
                <em>{c.d.formato}{previas.carregando && !previas.dados ? ' · buscando' : !a ? ' · sem arquivo' : ''}{video ? ' ▶' : ''}{a?.total && a.total > 1 ? ` · 1/${a.total}` : ''}</em>
              </motion.button>
            );
          })}
        </AnimatePresence>
        <motion.div key={x.d.id} className="v3-baralho-texto" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={mola.assentar}>
          <span>{x.d.cliente}</span>
          <b>{semGrito(x.d.nome)}</b>
          <p><i>{x.d.status}</i>{x.d.grupo && <i>{x.d.grupo}</i>}</p>
          <small>{[quandoVeicula(x.d, hoje, somarDias(hoje, 1)), x.a.heads?.length ? `head ${x.a.heads.map((h) => h.nome).join(', ')}` : '', paradaHa(x.a.horas)].filter(Boolean).join(' · ')}</small>
        </motion.div>
      </div>
      <div className="v3-baralho-acoes">
        <motion.button type="button" className="v3-botao" data-tipo={naFolha ? 'acao' : 'claro'} whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => decidir('aprovar')}>Aprovar</motion.button>
        <motion.button type="button" className="v3-botao" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => decidir('alterar')}>Pedir alteração</motion.button>
        <span>
          <button type="button" className="v3-botao" aria-label="Carta anterior" disabled={i === 0} onClick={() => passar(-1)}>‹</button>
          <button type="button" className="v3-botao" aria-label="Próxima carta" disabled={i >= fila.length - 1} onClick={() => passar(1)}>›</button>
        </span>
      </div>
    </div>
  );
}
