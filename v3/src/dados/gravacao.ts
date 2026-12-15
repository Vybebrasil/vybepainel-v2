// A GRAVAÇÃO DO ÁUDIO DA REUNIÃO (inventário clientes-ficha.md §7.5; portada de vybe-clientes-reunioes.js:245-302, sem
// mudar o caminho): uma por vez, 32 kbps, guardada na memória até parar; ao parar sobe ao Drive em partes de 2 MiB
// (abrir → parte… → registrar). Se qualquer passo falha, o arquivo é baixado para o computador: a reunião não se perde.
import { useSyncExternalStore } from 'react';
import { avisar } from '../casca/avisos';
import { nomeDoAudio } from '../regras/reunioes.ts';
import { buscar, pedir } from './api';
import { mensagemDe } from './acoes';

type Gravando = { clienteId: string; reuniaoId: string; titulo: string; rec: MediaRecorder; partes: Blob[]; inicio: number; stream: MediaStream; tipo: string };
export type Estado = { clienteId: string; reuniaoId: string; titulo: string; segundos: number; enviando: string } | null;
let g: Gravando | null = null, estado: Estado = null, relogio: ReturnType<typeof setInterval> | null = null, enviando = '';
const ouvintes = new Set<() => void>();
const publicar = () => { estado = g ? { clienteId: g.clienteId, reuniaoId: g.reuniaoId, titulo: g.titulo, segundos: Math.floor((Date.now() - g.inicio) / 1000), enviando } : null; ouvintes.forEach((f) => f()); };
export const useGravacao = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => estado);
const avisoSair = (ev: BeforeUnloadEvent) => { if (g) { ev.preventDefault(); ev.returnValue = ''; } };
const REUNIOES = '/api/painel?area=reunioes';
const postar = <T>(corpo: Record<string, unknown>) => pedir<T>(REUNIOES, { method: 'POST', body: JSON.stringify(corpo) });
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const soltar = () => { if (relogio) clearInterval(relogio); relogio = null; g = null; enviando = ''; removeEventListener('beforeunload', avisoSair); publicar(); };

export async function gravarReuniao(clienteId: string, reuniaoId: string, titulo: string): Promise<void> {
  if (g) { avisar('Já tem uma gravação em andamento.', { tipo: 'info', ms: 4000 }); return; }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { avisar('Este navegador não grava áudio. Use o Chrome ou o Safari atualizado.', { tipo: 'erro', ms: 6000 }); return; }
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { avisar('Sem permissão para usar o microfone.', { tipo: 'erro', ms: 6000 }); return; }
  const tipo = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, { ...(tipo ? { mimeType: tipo } : {}), audioBitsPerSecond: 32000 });
  const esta: Gravando = { clienteId: String(clienteId), reuniaoId: String(reuniaoId), titulo, rec, partes: [], inicio: Date.now(), stream, tipo: rec.mimeType || tipo || 'audio/webm' };
  g = esta;
  rec.ondataavailable = (ev) => { if (ev.data?.size) esta.partes.push(ev.data); };
  rec.start(10000);
  relogio = setInterval(publicar, 1000);
  addEventListener('beforeunload', avisoSair);
  publicar();
}

export async function pararGravacao(): Promise<void> {
  const esta = g; if (!esta || enviando) return; // o segundo toque em "Parar e salvar" não faz nada
  enviando = 'enviando 0%'; if (relogio) clearInterval(relogio); relogio = null; publicar();
  await new Promise<void>((ok) => { esta.rec.onstop = () => ok(); if (esta.rec.state === 'inactive') ok(); else esta.rec.stop(); });
  esta.stream.getTracks().forEach((t) => t.stop());
  const blob = new Blob(esta.partes, { type: esta.tipo }), nome = nomeDoAudio(hojeIso(), esta.titulo, esta.tipo);
  try {
    const ab = await postar<{ contexto: string }>({ acao: 'gravacao', etapa: 'abrir', id: esta.reuniaoId, nome, mime: esta.tipo.split(';')[0], bytes: blob.size });
    const PARTE = 2 * 1024 * 1024; let fim: { id?: string } | null = null;
    for (let inicio = 0; inicio < blob.size; inicio += PARTE) {
      const pedaco = new Uint8Array(await blob.slice(inicio, inicio + PARTE).arrayBuffer());
      let bin = ''; for (let i = 0; i < pedaco.length; i += 0x8000) bin += String.fromCharCode(...pedaco.subarray(i, i + 0x8000));
      const r = await postar<{ concluido?: boolean; id?: string }>({ acao: 'gravacao', etapa: 'parte', id: esta.reuniaoId, contexto: ab.contexto, conteudo: btoa(bin), inicio });
      if (r.concluido) fim = r;
      enviando = `enviando ${Math.min(100, Math.round(((inicio + pedaco.length) / blob.size) * 100))}%`; publicar();
    }
    if (!fim?.id) throw new Error('O Drive não confirmou o arquivo.');
    await postar({ acao: 'gravacao', etapa: 'registrar', id: esta.reuniaoId, drive_file_id: fim.id, bytes: blob.size });
    avisar('Gravação salva na pasta Reuniões do cliente no Drive.', { ms: 5000 });
    soltar(); void buscar(`${REUNIOES}&cliente=${encodeURIComponent(esta.clienteId)}`);
  } catch (e) {
    // Não perde o áudio: baixa o arquivo para o computador.
    avisar(`A gravação não subiu (${mensagemDe(e)}). Baixe o arquivo para não perder.`, { tipo: 'erro', ms: 12000 });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click();
    soltar();
  }
}
