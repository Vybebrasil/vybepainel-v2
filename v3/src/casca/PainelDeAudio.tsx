// O PAINEL DE ÁUDIO (painel Som › aba Áudio; escritorioSomAudioHtml, ESC:5239): o microfone com as barras do nível, a
// saída com "Testar", o filtro de ruído em três passos e, em "Mais ajustes", o filtro de voz, a sensibilidade, a
// redução de ruído, o cancelamento de eco e o ganho automático. Os ajustes já valem na conversa.
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { mola } from '../motor/movimento';
import { FORCAS_DO_FILTRO, forcaDoFiltro, fraseDoFiltro, rotuloDaSensibilidade, sensibilidadeDe } from '../regras/voz.ts';
import { dispositivosDeAudio, mudarFiltroDeVoz, mudarForcaDoFiltro, mudarProcessamento, mudarSensibilidade, testarSaidaDeSom, trocarDispositivoDeAudio, useVoz } from '../voz/motor';

type Lista = Awaited<ReturnType<typeof dispositivosDeAudio>>;
function Chave({ ligado, aoMudar, titulo, frase }: { ligado: boolean; aoMudar: (v: boolean) => void; titulo: string; frase: string }) {
  return <label className="v3-pa-chave"><input type="checkbox" role="switch" checked={ligado} onChange={(e) => aoMudar(e.target.checked)} /><span><b>{titulo}</b><small>{frase}</small></span></label>;
}

export function PainelDeAudio({ aoFechar }: { aoFechar: () => void }) {
  const v = useVoz(), dentro = v.chamada.naChamada, p = v.audio;
  const [lista, setLista] = useState<Lista | null>(null);
  const [mais, setMais] = useState(false);
  // A lista de microfones e saídas vem do motor de chamadas: só existe dentro de uma sala.
  useEffect(() => { let vivo = true; if (!dentro) { setLista(null); return; } void dispositivosDeAudio().then((l) => { if (vivo) setLista(l); }); return () => { vivo = false; }; }, [dentro, p.microfone, p.saida]);
  const forca = forcaDoFiltro(p), sens = sensibilidadeDe(p), barras = Math.round(v.meuNivel * 6);
  return (
    <motion.section className="v3-vidro v3-bs-painel v3-pa" data-forte="" role="dialog" aria-label="Som: áudio" initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, transition: { duration: 0.12 } }} transition={mola.assentar}>
      <header><div><b>Som</b><small>Áudio</small></div><button type="button" className="v3-janela-x" aria-label="Fechar" title="Fechar (Esc)" onClick={aoFechar}>×</button></header>
      <div className="v3-folha v3-pa-corpo">
        <label className="v3-pa-linha"><span>Microfone</span>
          <select aria-label="Microfone" disabled={!dentro || !lista?.microfones.length} value={lista?.atual.microfone || ''} onChange={(e) => void trocarDispositivoDeAudio('audioinput', e.target.value)}>
            {!dentro ? <option value="">Padrão do sistema</option> : !lista?.microfones.length ? <option value="">Nenhum microfone encontrado</option> : lista.microfones.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || 'Microfone'}</option>)}
          </select>
          <span className="v3-pa-nivel" data-parado={dentro && v.chamada.audio ? undefined : ''} role="img" aria-label="Nível do microfone">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} data-on={i < barras ? '' : undefined} />)}</span>
        </label>
        <label className="v3-pa-linha"><span>Saída</span>
          <select aria-label="Saída de som" disabled={!dentro || !lista?.saidas.length} value={lista?.atual.saida || ''} onChange={(e) => void trocarDispositivoDeAudio('audiooutput', e.target.value)}>
            {!dentro || !lista?.saidas.length ? <option value="">Padrão do sistema</option> : lista.saidas.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || 'Saída'}</option>)}
          </select>
          <button type="button" className="v3-ficha" onClick={testarSaidaDeSom}>Testar</button>
        </label>
        {!dentro ? <p className="v3-pa-nota">Entre numa sala para escolher o microfone e a saída.</p> : !lista?.saidas.length && lista ? <p className="v3-pa-nota">Este navegador não deixa escolher a saída; use a do sistema.</p> : null}
        <div className="v3-pa-linha"><span>Filtro de ruído</span>
          <span className="v3-seg" role="group" aria-label="Filtro de ruído">{FORCAS_DO_FILTRO.map(([nome]) => <button key={nome} type="button" aria-pressed={forca === nome} onClick={() => void mudarForcaDoFiltro(nome)}>{forca === nome && <motion.span layoutId="pa-forca" className="v3-seg-marca" transition={mola.deslizar} />}<span>{nome}</span></button>)}</span>
        </div>
        <p className="v3-pa-nota">{fraseDoFiltro(p)}</p>
        <button type="button" className="v3-ficha" aria-expanded={mais} onClick={() => setMais((x) => !x)}>{mais ? 'Menos ajustes' : 'Mais ajustes'}</button>
        {mais && (<>
          <Chave ligado={p.filtro !== false} aoMudar={(x) => void mudarFiltroDeVoz(x)} titulo="Filtro de voz (recomendado)" frase="Fecha o microfone quando não é você falando: corta barulho da casa, ventilador e teclado." />
          <label className="v3-pa-regua"><span>Sensibilidade · {rotuloDaSensibilidade(sens)}</span><input type="range" min={1} max={10} step={1} value={sens} disabled={p.filtro === false} onChange={(e) => mudarSensibilidade(Number(e.target.value))} /></label>
          <Chave ligado={p.ruido !== false} aoMudar={(x) => void mudarProcessamento({ ruido: x })} titulo="Redução de ruído" frase="Corta barulho de fundo constante." />
          <Chave ligado={p.eco !== false} aoMudar={(x) => void mudarProcessamento({ eco: x })} titulo="Cancelamento de eco" frase="Evita que sua caixa de som volte no microfone." />
          <Chave ligado={p.ganho !== false} aoMudar={(x) => void mudarProcessamento({ ganho: x })} titulo="Ganho automático" frase="Ajusta a sensibilidade do microfone sozinho. Desligue se sua voz ficar baixa ou estourando." />
        </>)}
        <p className="v3-pa-nota">Os ajustes já valem na conversa.</p>
      </div>
    </motion.section>
  );
}
