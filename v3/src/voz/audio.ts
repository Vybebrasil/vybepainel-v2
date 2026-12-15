// OS AJUSTES DE ÁUDIO no navegador (inventário escritorio-voz-e-barra.md §3.9 a §3.11): o microfone e a saída
// escolhidos, o filtro de voz (passa-alta, passa-baixa e o portão de ruído) e o medidor de quem fala. As contas são de
// regras/voz.ts; aqui estão só os nós de áudio e os dispositivos.
import { CHAVE_DO_AUDIO, FALANDO_ACIMA_DE, MEDIR_A_CADA_MS, PORTAO, SEM_SOM_ABAIXO_DE, SEM_SOM_POR_MS, lerPrefsDeAudio, limiteDoFiltro, nivelCru, nivelDoSom, passoDoPortao, type PrefsDeAudio } from '../regras/voz.ts';
import type { Reuniao } from './chamada';

export const prefs = (): PrefsDeAudio => { try { return lerPrefsDeAudio(localStorage.getItem(CHAVE_DO_AUDIO)); } catch { return {}; } };
export function salvarPrefs(mudanca: PrefsDeAudio) { try { localStorage.setItem(CHAVE_DO_AUDIO, JSON.stringify({ ...prefs(), ...mudanca })); } catch { /* vale só nesta abertura */ } }

// O FILTRO DE VOZ: quatro passos em série antes de a voz sair. Cada filtro aplicado aposenta o anterior.
const filtro = { limite: 0.022, geracao: 0 };
export const atualizarLimiteDoFiltro = () => { filtro.limite = limiteDoFiltro(prefs()); };
function passosDoFiltro(): ((ctx: AudioContext) => Promise<AudioNode>)[] {
  const geracao = filtro.geracao; let medidor: AnalyserNode | null = null;
  return [
    async (ctx) => { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = PORTAO.passaAlta; f.Q.value = PORTAO.q; return f; },
    async (ctx) => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = PORTAO.passaBaixa; return f; },
    async (ctx) => { medidor = ctx.createAnalyser(); medidor.fftSize = 512; return medidor; },
    async (ctx) => {
      const g = ctx.createGain(), dados = new Uint8Array(512); let aberto = 0, ganho = -1;
      const medir = () => {
        if (!medidor || ctx.state === 'closed' || geracao !== filtro.geracao) return;
        medidor.getByteTimeDomainData(dados);
        const p = passoDoPortao(aberto, nivelCru(dados), filtro.limite); aberto = p.aberto;
        // Só agenda a rampa quando o portão muda: abre rápido, fecha devagar.
        if (p.ganho !== ganho) { ganho = p.ganho; g.gain.setTargetAtTime(ganho, ctx.currentTime, ganho === 1 ? PORTAO.rampaAbre : PORTAO.rampaFecha); }
        setTimeout(medir, PORTAO.cadaMs);
      };
      medir(); return g;
    },
  ];
}
export async function aplicarFiltro(m: Reuniao | null): Promise<void> {
  const eu = m?.self; if (!eu?.addAudioMiddleware) return;
  atualizarLimiteDoFiltro(); filtro.geracao += 1;
  try { await eu.removeAllAudioMiddlewares?.(); } catch { /* nada a remover */ }
  if (prefs().filtro === false) return;
  try { for (const passo of passosDoFiltro()) await eu.addAudioMiddleware(passo); } catch { /* sem filtro: a voz sai como veio */ }
}
export const aposentarFiltro = () => { filtro.geracao += 1; };

// OS DISPOSITIVOS: o microfone e a saída guardados valem a cada entrada.
export async function listarDispositivos(m: Reuniao | null): Promise<{ microfones: MediaDeviceInfo[]; saidas: MediaDeviceInfo[]; atual: { microfone: string; saida: string } }> {
  const eu = m?.self; if (!eu?.getAudioDevices) return { microfones: [], saidas: [], atual: { microfone: '', saida: '' } };
  const [microfones, saidas] = await Promise.all([eu.getAudioDevices().catch(() => []), eu.getSpeakerDevices?.().catch(() => []) ?? Promise.resolve([])]);
  const c = eu.getCurrentDevices?.() || {};
  return { microfones, saidas, atual: { microfone: c.audio?.deviceId || prefs().microfone || '', saida: c.speaker?.deviceId || prefs().saida || '' } };
}
export async function aplicarDispositivos(m: Reuniao | null): Promise<void> {
  const eu = m?.self, p = prefs(); if (!eu?.setDevice || (!p.microfone && !p.saida)) return;
  const d = await listarDispositivos(m);
  const mic = d.microfones.find((x) => x.deviceId === p.microfone), saida = d.saidas.find((x) => x.deviceId === p.saida);
  try { if (mic && d.atual.microfone !== mic.deviceId) await eu.setDevice(mic); if (saida) await eu.setDevice(saida); } catch { /* fica o padrão do sistema */ }
}
// Trocar o microfone ou a saída: devolve o aviso a mostrar.
export async function trocarDispositivo(m: Reuniao | null, tipo: 'audioinput' | 'audiooutput', id: string, sons: Iterable<HTMLAudioElement>): Promise<{ texto: string; erro: boolean }> {
  const eu = m?.self; if (!eu?.setDevice) return { texto: 'Entre numa sala para escolher o microfone e a saída.', erro: false };
  try {
    const d = await listarDispositivos(m), alvo = (tipo === 'audioinput' ? d.microfones : d.saidas).find((x) => x.deviceId === id);
    if (!alvo) return { texto: 'Não foi possível trocar: dispositivo não encontrado', erro: true };
    await eu.setDevice(alvo);
    salvarPrefs(tipo === 'audioinput' ? { microfone: id } : { saida: id });
    if (tipo === 'audiooutput') for (const el of sons) await (el as HTMLAudioElement & { setSinkId?: (i: string) => Promise<void> }).setSinkId?.(id).catch(() => {});
    return { texto: tipo === 'audioinput' ? 'Microfone trocado. Fale algo e veja a barra.' : 'Saída de som trocada.', erro: false };
  } catch (e) { return { texto: `Não foi possível trocar: ${(e as Error)?.message || e}`, erro: true }; }
}
// "Testar" a saída: dois bipes (660 Hz e 880 Hz).
export function testarSaida() {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!Ctx) return;
  const ctx = new Ctx();
  [660, 880].forEach((hz, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.value = 0.08; o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + i * 0.22); o.stop(ctx.currentTime + i * 0.22 + 0.16); });
  setTimeout(() => { void ctx.close(); }, 900);
}

// O MEDIDOR: quem está falando (para acender o rosto) e o nível do meu microfone (antes do filtro), a cada 100 ms.
export type Medicao = { falando: string[]; meuNivel: number; semSom: boolean };
export function criarMedidor(aoMedir: (m: Medicao) => void) {
  let ctx: AudioContext | null = null, relogio: ReturnType<typeof setInterval> | null = null, mudoDesde = 0, avisou = false, anterior = '';
  const nos = new Map<string, { faixa: unknown; fonte: MediaStreamAudioSourceNode; analisador: AnalyserNode }>(), dados = new Uint8Array(512);
  const tirar = (id: string) => { const n = nos.get(id); if (n) { try { n.fonte.disconnect(); } catch { /* já solto */ } nos.delete(id); } };
  // faixas: a chave é o id da pessoa ("eu" para o meu microfone).
  function ouvir(faixas: Map<string, unknown>, meuMicLigado: boolean) {
    if (!faixas.size) { parar(); return; }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!Ctx) return;
    ctx ||= new Ctx();
    for (const id of [...nos.keys()]) if (faixas.get(id) !== nos.get(id)!.faixa) tirar(id);
    for (const [id, faixa] of faixas) if (!nos.has(id) && faixa) { try { const fonte = ctx.createMediaStreamSource(new MediaStream([faixa as MediaStreamTrack])), analisador = ctx.createAnalyser(); analisador.fftSize = 512; fonte.connect(analisador); nos.set(id, { faixa, fonte, analisador }); } catch { /* faixa que não abre fica fora do medidor */ } }
    relogio ||= setInterval(() => {
      const falando: string[] = []; let meuNivel = 0;
      for (const [id, n] of nos) { n.analisador.getByteTimeDomainData(dados); const nivel = nivelDoSom(dados); if (id === 'eu') meuNivel = nivel; if (nivel > FALANDO_ACIMA_DE) falando.push(id); }
      // Microfone ligado e sem captar som por 8 s: avisa uma vez.
      const agora = Date.now(); if (!meuMicLigado || meuNivel > SEM_SOM_ABAIXO_DE) { mudoDesde = 0; avisou = false; } else if (!mudoDesde) mudoDesde = agora;
      const semSom = Boolean(mudoDesde && agora - mudoDesde > SEM_SOM_POR_MS && !avisou); if (semSom) avisou = true;
      const chave = `${falando.join()}|${Math.round(meuNivel * 12)}|${semSom}`; if (chave !== anterior) { anterior = chave; aoMedir({ falando, meuNivel, semSom }); }
    }, MEDIR_A_CADA_MS);
  }
  function parar() { if (relogio) clearInterval(relogio); relogio = null; for (const id of [...nos.keys()]) tirar(id); anterior = ''; }
  const retomar = () => { void ctx?.resume().catch(() => {}); };
  return { ouvir, parar, retomar };
}
