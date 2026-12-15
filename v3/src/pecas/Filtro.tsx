// O filtro à vista (nome pequeno, escolha e seta) e a lista de opções com busca: usados em Demandas e no Painel.
import { AnimatePresence } from 'motion/react';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Popover } from './Popover';

// Um filtro à vista: o nome e a escolha; tocar abre as opções. Abrir um fecha o outro (cada um é um popover).
export function Filtro({ nome, valor, largura = 250, dica, vazio = 'todos', children }: { nome: string; valor: string; largura?: number; dica?: string; vazio?: string; children: (fechar: () => void) => ReactNode }) {
  const botao = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);
  return (<>
    <button ref={botao} type="button" className="v3-dm-filtro" data-tem={valor ? '' : undefined} aria-haspopup="dialog" aria-expanded={aberto} title={dica} onClick={() => setAberto((v) => !v)}><small>{nome}</small>{(valor || vazio) && <span>{valor || vazio}</span>}<i aria-hidden="true">▾</i></button>
    <AnimatePresence>{aberto && botao.current && <Popover ancora={botao.current} aoFechar={fechar} rotulo={nome} largura={largura}>{children(fechar)}</Popover>}</AnimatePresence>
  </>);
}
// A lista de opções com o campo "Buscar…", que só esconde opções.
export function Opcoes<T>({ itens, texto, children }: { itens: T[]; texto: (x: T) => string; children: (x: T) => ReactNode }) {
  const [busca, setBusca] = useState('');
  const limpo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const lista = busca.trim() ? itens.filter((x) => limpo(texto(x)).includes(limpo(busca.trim()))) : itens;
  return (<>
    {itens.length > 6 && <input type="search" data-foco="" placeholder="Buscar…" aria-label="Buscar opção" value={busca} onChange={(e) => setBusca(e.target.value)} />}
    {lista.map(children)}
    {!lista.length && <p>Nenhuma opção encontrada.</p>}
  </>);
}
