// Buscar em tudo (⌘K / Ctrl+K; vybe-spotlight.js): procura só no que o painel já tem na memória — peças e solicitações
// de qualquer semana, clientes, pessoas e os módulos do menu. Em andamento em cima, encerradas embaixo; cliente e pessoa
// são atalhos de filtro. Setas escolhem, Enter abre, Esc fecha.
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePecas } from '../dados/pecas';
import { useHoje } from '../dados/relogio';
import { mola } from '../motor/movimento';
import { buscar, type Escopo } from '../regras/casca.ts';
import { diaMes, semGrito, type Peca } from '../regras/fila.ts';
import { abrirPeca } from '../telas/peca/aberta';
import type { Item } from './menu';
import { irPara } from './rota';

type Linha = { chave: string; grupo: string; titulo: string; sub: string; fazer: () => void };

export function Busca({ menu, aoFechar }: { menu: Item[]; aoFechar: () => void }) {
  const { pecas, pessoas, pronto } = usePecas();
  const hoje = useHoje();
  const [texto, setTexto] = useState('');
  const [escopo, setEscopo] = useState<Escopo>(null);
  const [pos, setPos] = useState(0);
  const campo = useRef<HTMLInputElement>(null);
  const r = useMemo(() => buscar(texto, { pecas, pessoas, hoje, escopo, menu }), [texto, pecas, pessoas, hoje, escopo, menu]);
  const peca = (grupo: string) => (d: Peca): Linha => ({ chave: `p${d.id}`, grupo, titulo: semGrito(d.nome), sub: [d.cliente, d.status, d.veiculacao_iso || d.prazo_iso ? diaMes(d.veiculacao_iso || d.prazo_iso) : '', d.origem === 'solicitacao' ? 'solicitação' : ''].filter(Boolean).join(' · '), fazer: () => { aoFechar(); abrirPeca(d.id); } });
  const linhas: Linha[] = [
    ...r.modulos.map((m): Linha => ({ chave: `m${m.id}`, grupo: 'Abrir', titulo: m.nome, sub: m.de || 'módulo', fazer: () => { aoFechar(); if (m.url) window.open(m.url, '_blank', 'noopener'); else irPara(m.id); } })),
    ...r.clientes.map((c): Linha => ({ chave: `c${c.nome}`, grupo: 'Clientes', titulo: c.nome, sub: `${c.ativas} em andamento · ${c.total} no total`, fazer: () => { setEscopo({ tipo: 'cliente', valor: c.nome, rotulo: c.nome }); setTexto(''); campo.current?.focus(); } })),
    ...r.pessoas.map((p): Linha => ({ chave: `e${p.id}`, grupo: 'Pessoas', titulo: p.nome, sub: `${p.ativas} em andamento`, fazer: () => { setEscopo({ tipo: 'pessoa', valor: p.id, rotulo: p.nome }); setTexto(''); campo.current?.focus(); } })),
    ...r.andamento.map(peca('Em andamento')), ...r.encerradas.map(peca('Finalizadas ou antigas')),
  ];
  useEffect(() => { setPos(0); }, [texto, escopo]);
  useEffect(() => { campo.current?.focus(); }, []);
  const i = Math.min(pos, Math.max(0, linhas.length - 1));
  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (escopo) setEscopo(null); else aoFechar(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setPos(Math.min(linhas.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setPos(Math.max(0, i - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); linhas[i]?.fazer(); }
    else if (e.key === 'Backspace' && !texto && escopo) setEscopo(null);
  };
  let grupo = '';
  return createPortal(
    <motion.div className="v3-janela-fundo v3-busca-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} onPointerDown={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <motion.div className="v3-vidro v3-busca" data-forte="" role="dialog" aria-modal="true" aria-label="Buscar em tudo" initial={{ opacity: 0, y: -18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }} transition={mola.assentar} onKeyDown={tecla}>
        <div className="v3-busca-campo">
          {escopo && <button type="button" className="v3-ficha" title="Tirar o filtro" onClick={() => { setEscopo(null); campo.current?.focus(); }}>{escopo.rotulo} ×</button>}
          <input ref={campo} type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={escopo ? `Buscar em ${escopo.rotulo}` : 'Buscar peça, cliente ou pessoa'} aria-label="Buscar peça, cliente ou pessoa" aria-controls="v3-busca-lista" autoComplete="off" />
          <kbd>Esc</kbd>
        </div>
        <div className="v3-folha v3-busca-lista" id="v3-busca-lista" role="listbox" aria-label="Resultados">
          {!pronto ? <p className="v3-busca-nota">Lendo as peças…</p>
            : !escopo && texto.trim().length < 2 ? <p className="v3-busca-nota">Digite pelo menos duas letras. A busca olha peças e solicitações de qualquer semana, clientes, pessoas e os módulos.</p>
            : r.vazio ? <p className="v3-busca-nota">Nada encontrado para “{texto.trim() || escopo?.rotulo}”.</p>
            : linhas.map((l, k) => { const cab = l.grupo !== grupo; grupo = l.grupo; return (
              <div key={l.chave}>
                {cab && <h3>{l.grupo}</h3>}
                <button type="button" role="option" aria-selected={k === i} data-ativo={k === i ? '' : undefined} ref={k === i ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined} onPointerEnter={() => setPos(k)} onClick={l.fazer}><b>{l.titulo}</b><small>{l.sub}</small></button>
              </div>); })}
          {(r.maisEmAndamento > 0 || r.maisEncerradas > 0) && <p className="v3-busca-nota">{[r.maisEmAndamento ? `+ ${r.maisEmAndamento} em andamento` : '', r.maisEncerradas ? `+ ${r.maisEncerradas} finalizadas ou antigas` : ''].filter(Boolean).join(' · ')}. Refine a busca ou filtre por cliente.</p>}
        </div>
      </motion.div>
    </motion.div>, document.getElementById('raiz') || document.body);
}
