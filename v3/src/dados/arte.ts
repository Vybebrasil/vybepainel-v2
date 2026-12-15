// Os arquivos das linhas à vista e a arte de uma peça. area=arquivos responde por todas num pedido só; as que não têm
// anexo mas já passaram da produção procuram o link de entrega, três por vez (cada uma é uma leitura do Drive).
import { useEffect, useMemo, useState } from 'react';
import { avisar } from '../casca/avisos';
import { arteDaPeca, linkValido, resumoDaLinha, type PreviaDaEntrega } from '../regras/arte.ts';
import type { Peca } from '../regras/fila.ts';
import { ARQUIVOS_POR_PEDIDO, andamentoDoEnvio, avisoDaFalhaDoEnvio, avisoDoEnvio, type ArquivoDaLinha } from '../regras/grupos.ts';
import { corpoLinkDeEntrega, type Detalhe } from '../regras/peca.ts';
import { mensagemDe } from './acoes';
import { buscar, pedir, useConsulta } from './api';
import { enviarArquivo, recusaDoEnvio } from './arquivos';
import { gravarNaPeca } from './pecas';

type Entrega = { previa?: PreviaDaEntrega | null };
const urlDaEntrega = (id: string) => `/api/painel?area=previa_entrega&todos=1&item=${encodeURIComponent(id)}`;
const urlDaPeca = (id: string) => `/api/painel?area=peca&item=${encodeURIComponent(id)}`;

// Guardadas por dez minutos, como no servidor; null é "procurei e não tem".
const entregas = new Map<string, { previa: PreviaDaEntrega | null; em: number }>(), VALIDADE = 10 * 60_000;
const entregaGuardada = (id: string) => { const e = entregas.get(id); return e && Date.now() - e.em < VALIDADE ? e : undefined; };
const nenhuma = () => false;
const ENTREGAS_POR_LISTA = 40; // cada uma é uma leitura do Drive; as outras aparecem no olhinho

export function useArquivosDasLinhas(linhas: Peca[], comEntrega: (d: Peca) => boolean = nenhuma, ligado = true) {
  const ids = ligado ? linhas.slice(0, ARQUIVOS_POR_PEDIDO).map((d) => d.id).join(',') : '';
  const c = useConsulta<{ itens?: Record<string, ArquivoDaLinha> }>(ids ? `/api/painel?area=arquivos&itens=${encodeURIComponent(ids)}` : null, { validade: 5 * 60_000 });
  const [, repintar] = useState(0), [enviando, setEnviando] = useState<Record<string, string>>({});
  const faltam = ids && c.dados ? linhas.filter((d) => !c.dados!.itens?.[d.id] && comEntrega(d)).slice(0, ENTREGAS_POR_LISTA).map((d) => d.id).join(',') : '';
  useEffect(() => {
    const fila = faltam.split(',').filter((id) => id && !entregaGuardada(id)); if (!fila.length) return;
    let vivo = true;
    const andar = async () => {
      for (let id = fila.shift(); id && vivo; id = fila.shift()) {
        try { entregas.set(id, { previa: (await pedir<Entrega>(urlDaEntrega(id))).previa || null, em: Date.now() }); } catch { /* a linha segue com "Enviar" */ }
        if (vivo) repintar((n) => n + 1);
      }
    };
    void Promise.all([andar(), andar(), andar()]);
    return () => { vivo = false; };
  }, [faltam]);

  const atualizar = (id: string) => { entregas.delete(id); c.recarregar(); void buscar(urlDaPeca(id)); repintar((n) => n + 1); };
  const enviar = async (d: Peca, arquivos: File[]) => {
    if (!arquivos.length || enviando[d.id]) return;
    const foram: string[] = [], falhas: { nome: string; motivo: string }[] = [];
    for (const [i, a] of arquivos.entries()) {
      const recusa = recusaDoEnvio(a); if (recusa) { falhas.push({ nome: a.name, motivo: recusa }); continue; }
      setEnviando((x) => ({ ...x, [d.id]: andamentoDoEnvio(i, arquivos.length) }));
      try { await enviarArquivo(d.id, a, (pct) => setEnviando((x) => ({ ...x, [d.id]: andamentoDoEnvio(i, arquivos.length, pct) }))); foram.push(a.name); }
      catch (e) { falhas.push({ nome: a.name, motivo: mensagemDe(e) }); }
    }
    setEnviando((x) => { const y = { ...x }; delete y[d.id]; return y; });
    if (foram.length) { avisar(avisoDoEnvio(foram), { ms: 6000 }); atualizar(d.id); }
    if (falhas.length) avisar(avisoDaFalhaDoEnvio(falhas), { tipo: 'erro', ms: 10000 });
  };
  // O vídeo quase sempre passa do que o envio aceita: entra pelo link de entrega, a mesma nota que a gaveta grava.
  const registrarLink = async (d: Peca, link: string): Promise<boolean> => {
    if (!linkValido(link)) { avisar('Cole um link começando com https://', { tipo: 'info' }); return false; }
    try {
      await gravarNaPeca(corpoLinkDeEntrega(d.id, link)); avisar('✓ Link de entrega registrado no Vybe OS');
      // Já aparece na linha com o link; a prévia do Drive chega na leitura seguinte.
      atualizar(d.id);
      try { entregas.set(d.id, { previa: (await pedir<Entrega>(urlDaEntrega(d.id), { cache: 'reload' })).previa || null, em: Date.now() }); } catch { entregas.set(d.id, { previa: { link: link.trim(), abrir: link.trim() }, em: Date.now() }); }
      void buscar(urlDaEntrega(d.id)); repintar((n) => n + 1); return true;
    } catch (e) { avisar(`Não foi possível registrar o link: ${mensagemDe(e)}`, { tipo: 'erro' }); return false; }
  };
  const escolher = (d: Peca) => {
    const campo = document.createElement('input'); campo.type = 'file'; campo.multiple = true; campo.hidden = true; campo.accept = 'image/png,image/jpeg,image/webp,application/pdf';
    campo.onchange = () => { void enviar(d, [...(campo.files || [])]); campo.remove(); }; document.body.appendChild(campo); campo.click();
  };
  return { sabe: Boolean(c.dados) || Boolean(c.erro), resumo: (id: string) => resumoDaLinha(c.dados?.itens?.[id], entregaGuardada(id)?.previa), enviando, enviar, escolher, registrarLink };
}
export type ArquivosDasLinhas = ReturnType<typeof useArquivosDasLinhas>;

export function useArteDaPeca(id: string, formato: string) {
  const peca = useConsulta<Detalhe>(id ? urlDaPeca(id) : null, { validade: 20_000 }), entrega = useConsulta<Entrega>(id ? urlDaEntrega(id) : null, { validade: VALIDADE });
  const arte = useMemo(() => arteDaPeca(peca.dados?.assets, entrega.dados?.previa, formato), [peca.dados, entrega.dados, formato]);
  // Mostra o que já chegou; "sem material" só depois das duas respostas.
  const carregando = !arte.itens.length && ((!peca.dados && !peca.erro) || (!entrega.dados && !entrega.erro));
  return { arte, carregando, erro: arte.itens.length ? undefined : peca.erro, recarregar: () => { peca.recarregar(); entrega.recarregar(); } };
}
