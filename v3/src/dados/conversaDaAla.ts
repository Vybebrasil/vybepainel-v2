// A conversa escrita de uma ala: lê as últimas mensagens e relê de tempos em tempos enquanto a janela está aberta e a
// aba do navegador à vista (o mesmo ritmo do sistema atual quando não há tempo real). Sem laço solto: o relógio para
// quando a janela fecha.
import { useCallback, useEffect, useState } from 'react';
import { RELER_A_CADA_MS, type Mensagem } from '../regras/equipeOnline.ts';
import { mensagemDe } from './acoes';
import { pedir } from './api';

export function useConversaDaAla(sala: string) {
  const [estado, setEstado] = useState<{ sala: string; mensagens: Mensagem[] | null; erro: string }>({ sala, mensagens: null, erro: '' });
  const ler = useCallback(async () => { try { const r = await pedir<{ mensagens?: Mensagem[] }>(`/api/painel?area=escritorio&acao=mensagens&sala=${encodeURIComponent(sala)}`); setEstado({ sala, mensagens: r.mensagens || [], erro: '' }); } catch (x) { setEstado((e) => ({ sala, mensagens: e.sala === sala ? e.mensagens : null, erro: mensagemDe(x) || 'Não deu para carregar.' })); } }, [sala]);
  useEffect(() => { let vivo = true, relogio: ReturnType<typeof setTimeout>; const volta = async () => { if (!vivo) return; if (!document.hidden) await ler(); if (vivo) relogio = setTimeout(volta, RELER_A_CADA_MS); }; void volta(); return () => { vivo = false; clearTimeout(relogio); }; }, [ler]);
  return { mensagens: estado.sala === sala ? estado.mensagens : null, erro: estado.erro, recarregar: ler };
}
