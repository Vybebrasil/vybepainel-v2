// COMPUTADOR SEM FÔLEGO (Paulo, 30/12/2026: "travava tudo pra pessoa quando abria a sala"). Com a sala aberta, conta os quadros
// por três segundos, uma vez; se a máquina do convidado não acompanha, os móveis param de se mexer (o motor da sala
// pergunta por escritorioAnimacoesLeves). Quem anda continua andando.
import { semFolego } from '../regras/visita.ts';

const ESPERA_MS = 4000, AMOSTRA_MS = 3000;
type Janela = Window & { escritorioAnimacoesLeves?: () => boolean };

export function vigiarFolego(): () => void {
  let quadro = 0;
  const espera = setTimeout(() => { let n = 0; const ini = performance.now();
    const contar = () => { n++; const ms = performance.now() - ini; if (document.hidden) return; // aba escondida não conta quadros
      if (ms < AMOSTRA_MS) quadro = requestAnimationFrame(contar); else if (semFolego(n, ms)) (window as Janela).escritorioAnimacoesLeves = () => true; };
    quadro = requestAnimationFrame(contar); }, ESPERA_MS);
  return () => { clearTimeout(espera); cancelAnimationFrame(quadro); delete (window as Janela).escritorioAnimacoesLeves; };
}
