// O que uma lista de peças precisa para ter o olhinho e o arquivo em cada linha: a célula, e a janela que mostra a arte.
// `linhas` são as que estão à vista, na ordem da tela (é por ela que ↑ ↓ passam de peça dentro da janela).
import { AnimatePresence } from 'motion/react';
import { useCallback, useState } from 'react';
import { useArquivosDasLinhas } from '../dados/arte';
import { usePecas } from '../dados/pecas';
import type { Peca } from '../regras/fila.ts';
import { concluida, etapaDaVez } from '../regras/painel.ts';
import { ArquivoDaLinha } from './ArquivoDaLinha';
import { VerPeca } from './VerPeca';

// Sem anexo, só quem já passou da produção (aprovação em diante) procura o link de entrega.
const podeTerEntrega = (d: Peca) => etapaDaVez(d) >= 3 || concluida(d);

export function useColunaDeArquivo(linhas: Peca[], { ligado = true, ordem }: { ligado?: boolean; ordem?: () => string[] } = {}) {
  const A = useArquivosDasLinhas(linhas, podeTerEntrega, ligado), { pecas } = usePecas();
  const [vendo, setVendo] = useState<{ id: string; ids: string[] } | null>(null);
  const fechar = useCallback(() => setVendo(null), []), d = vendo ? pecas.find((p) => p.id === vendo.id) : undefined;
  const ver = (id: string) => setVendo({ id, ids: ordem ? ordem() : linhas.map((p) => p.id) });
  return {
    ver,
    celula: (p: Peca, sempreMais = false) => <ArquivoDaLinha d={p} A={A} aoVer={ver} sempreMais={sempreMais} />,
    janela: <AnimatePresence>{vendo && d && <VerPeca key="ver" d={d} ids={vendo.ids} aoTrocar={(id) => setVendo((v) => v && { ...v, id })} aoFechar={fechar} aoEnviar={A.escolher} />}</AnimatePresence>,
  };
}
