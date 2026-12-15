// A versão publicada e os links que chegam de fora.
// 1. Toda aba confere /versao.json ao voltar para ela e a cada 3 minutos (vybe-versao.js). Saiu outra: recarrega sozinha
//    se a aba está escondida ou ninguém está no meio de algo; senão avisa, com o botão Atualizar.
// 2. Um pedaço da tela que não existe mais no servidor (a aba ficou aberta durante uma publicação) recarrega uma vez.
// 3. /?atividade=<id> (o link que o VYBES manda no WhatsApp) e /?vybe_item=<id> (o copiado antes da troca): abre a peça (abrirAtividadeDoLink, vybe-init.js).
import { avisar } from './avisos';

export const ANTERIOR = '/anterior'; // a versão de antes do v3, inteira

export function ocupado(): boolean {
  if (document.querySelector('.v3-janela-fundo, .v3-gv-fundo, .v3-popover, [data-v3-chamada], .v3-gravando')) return true;
  const f = document.activeElement as HTMLInputElement | null;
  return Boolean(f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && f.value);
}

let avisou = false;
async function conferir(minha: string) {
  try {
    const r = await fetch(`/versao.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) return;
    const { versao } = await r.json() as { versao?: string };
    if (!versao || versao === minha || avisou) return;
    if (!ocupado()) { location.reload(); return; }
    avisou = true; avisar('Saiu uma versão nova do Vybe OS.', { tipo: 'info', ms: 10 * 60_000, desfazer: () => location.reload(), rotulo: 'Atualizar' });
  } catch { /* sem rede: tenta de novo depois */ }
}

export function vigiarVersao() {
  addEventListener('vite:preloadError', (e) => {
    try { if (Date.now() - Number(sessionStorage.getItem('vybe.recarregou') || 0) < 60_000) return; sessionStorage.setItem('vybe.recarregou', String(Date.now())); } catch { return; }
    e.preventDefault(); location.reload();
  });
  const minha = document.querySelector<HTMLMetaElement>('meta[name="vybe-versao"]')?.content; if (!minha) return; // ambiente local, sem build
  const volta = () => { if (!document.hidden) void conferir(minha); setTimeout(volta, 3 * 60_000); };
  setTimeout(volta, 15_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void conferir(minha); });
}

// Lê e limpa o endereço: recarregar a página depois não reabre a peça.
export function atividadeDoLink(): string {
  const u = new URL(location.href), id = u.searchParams.get('atividade') || u.searchParams.get('vybe_item') || ''; if (!id) return '';
  history.replaceState(null, '', u.pathname); return id;
}
