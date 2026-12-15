// A grade manual da Coordenação (manualHtml, vybe-mundo-coordenacao.js:391-521): as fichas "De quem", o período
// mostrado (‹ Atual ›), a data da grade (Prazo | Veiculação), o resumo de avisos, os filtros, a grade pessoa × dia
// (Hoje e Semana) ou o calendário (Mês), o cartão da peça com o menu, "Passar para…", arrastar e a barra "Mover".
// Nada grava no arrastar: o pedido aparece na célula de destino e só "Mover" grava (com Desfazer).
import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { mola } from '../../motor/movimento';
import { Popover } from '../../pecas/Popover';
import { DOW_CURTO, diaDaSemana, disciplinaDe, faixaDaGrade, formatoChave, montarPedido, perguntaDoPedido, resumoTexto, type Celula, type Grade, type Indicadores, type LinhaDaGrade, type Membro, type Pedido } from '../../regras/coordenacao.ts';
import type { Peca } from '../../regras/fila.ts';
import { abrirPeca } from '../peca/aberta';
import { DataDaLinha } from './Controles';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const curto = (nome: string) => String(nome || '').split(' ')[0];
const PLURAL_FMT: Record<string, string> = { carrossel: 'carrosséis', card: 'cards', story: 'stories', reels: 'reels', feed: 'feeds', motion: 'motions', fotografia: 'fotografias' };
export type Filtro = { cliente: string; formato: string; setor: string };

// A barra de confirmação do pedido (confirmar, :425-433).
export function BarraMover({ pedido, nome, gravando, aoMover, aoCancelar }: { pedido: Pedido; nome: (id: string) => string; gravando: boolean; aoMover: () => void; aoCancelar: () => void }) {
  if (gravando) return <div className="v3-co-conf" role="status"><em>Gravando…</em></div>;
  return (
    <motion.div className="v3-co-conf" role="group" aria-label="Confirmar a mudança" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={mola.assentar}>
      <b>{pedido.nome}: {perguntaDoPedido(pedido, nome)}</b>
      {pedido.avisos.length > 0 && <span className="v3-co-avisos">{pedido.avisos.map((a) => <span key={a.t} className="v3-co-aviso" data-tom={a.r ? 'perigo' : undefined}><i aria-hidden="true" />{a.t}</span>)}</span>}
      <span className="v3-co-conf-bt"><button type="button" className="v3-ficha" onClick={aoCancelar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="acao" data-foco="" onClick={aoMover}>Mover</button></span>
    </motion.div>
  );
}

export function CoordGrade({ g, I, time, hoje, eu, pecas, pessoa, aoPessoa, desloca, aoAndar, aoRef, filtro, aoFiltro, busca, aoBusca, passando, aoPassar, pedido, aoPedido, gravando, aoMover, msg }: {
  g: Grade; I: Indicadores; time: Membro[]; hoje: string; eu: string; pecas: Peca[];
  pessoa: string; aoPessoa: (id: string) => void; desloca: number; aoAndar: (n: number) => void; aoRef: (r: 'prazo' | 'veiculacao') => void;
  filtro: Filtro; aoFiltro: (f: Filtro) => void; busca: string; aoBusca: (t: string) => void;
  passando: string; aoPassar: (chave: string) => void; pedido: Pedido | null; aoPedido: (p: Pedido | null) => void; gravando: boolean; aoMover: () => void; msg: string;
}) {
  const nome = (id: string) => time.find((p) => p.id === id)?.nome || '', quem = (id: string) => (id ? curto(nome(id)) : 'Sem ninguém');
  const [menu, setMenu] = useState<{ d: Peca; de: string; ancora: HTMLElement } | null>(null);
  const arrasto = useRef<{ id: string; de: string } | null>(null);
  const [sobre, setSobre] = useState('');
  const pedir = (d: Peca, de: string, para: string, col: number) => { const p = montarPedido(g, d, { de, para, col }); aoPedido(p); aoPassar(''); };
  const soltar = (e: DragEvent, para: string, col: number, manter: boolean) => {
    e.preventDefault(); setSobre('');
    const a = arrasto.current, d = a && pecas.find((p) => p.id === a.id); arrasto.current = null;
    if (a && d) pedir(d, a.de, manter ? a.de : para, col);
  };
  const alvo = (id: string, ci: number) => Boolean(pedido && pedido.para === id && pedido.col === ci);
  const ehHoje = (iso: string) => iso === hoje;
  const barra = pedido ? <BarraMover pedido={pedido} nome={nome} gravando={gravando} aoMover={aoMover} aoCancelar={() => aoPedido(null)} /> : null;

  const conta = (l: LinhaDaGrade, cel: Celula) => (l.id && cel.limite ? <span className="v3-co-conta" data-tom={cel.passou ? 'perigo' : cel.cheia ? 'cheia' : undefined} title={`${plural(cel.n, 'peça', 'peças')} de ${cel.limite} no dia${cel.passou ? ': passou do limite' : ''}`}>{cel.n}<small>/{cel.limite}</small></span> : cel.n ? <span className="v3-co-conta">{cel.n}</span> : null);
  const repetidos = (lista: { cliente: string; n: number }[]) => lista.map((x) => <span key={x.cliente} className="v3-co-aviso" title={`${x.cliente} ${x.n} vezes`}><i aria-hidden="true" />{curto(x.cliente)} ×{x.n}</span>);
  const formatos = (lista: { formato: string; n: number }[]) => lista.map((x) => <span key={x.formato} className="v3-co-aviso" data-tom="formato" title={`${x.n} ${PLURAL_FMT[x.formato.toLowerCase()] || x.formato.toLowerCase()}`}><i aria-hidden="true" />{x.formato} ×{x.n}</span>);
  const filtradas = (cel: { n?: number; pecas: Peca[]; visiveis: Peca[] }) => (cel.pecas.length > cel.visiveis.length ? <small className="v3-co-filtradas">+{cel.pecas.length - cel.visiveis.length} fora do filtro</small> : null);

  // O cartão da peça (pecaHtml, :434-437).
  const cartao = (d: Peca, de: string, ci: number, comQuem = false) => {
    const chave = `${d.id}|${de}`, movendo = Boolean(pedido && pedido.id === d.id && pedido.de === de), cliente = (d.cliente || '').split(',')[0].trim();
    return (
      <div key={`${d.id}${de}`} className="v3-co-peca" data-passando={passando === chave ? '' : undefined} data-movendo={movendo ? '' : undefined} draggable title={String(d.nome || 'Peça').trim()} aria-label={`${String(d.nome || 'Peça').trim()} · ${cliente || 'sem cliente'} · ${d.status || 'Sem status'}`}
        onDragStart={(e) => { arrasto.current = { id: d.id, de }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', d.id); }} onDragEnd={() => { arrasto.current = null; setSobre(''); }}>
        <span className="v3-co-peca-top"><b>{cliente || <i>sem cliente</i>}</b><button type="button" className="v3-co-mais" aria-label="Mais opções da peça" aria-haspopup="menu" onClick={(e) => setMenu({ d, de, ancora: e.currentTarget })}>⋯</button></span>
        <button type="button" className="v3-co-peca-nome" onClick={() => abrirPeca(d.id)}>{String(d.nome || 'Peça').trim()}</button>
        <span className="v3-co-peca-meio">{comQuem && <em>{quem(de)}</em>}{formatoChave(d) && <span>{formatoChave(d)}</span>}<span className="v3-selo" style={cor(d.status_color)}><i aria-hidden="true" />{d.status || 'Sem status'}</span></span>
        <span className="v3-tf-datas"><DataDaLinha d={d} campo="prazo" hoje={hoje} /><DataDaLinha d={d} campo="veiculacao" hoje={hoje} /></span>
        {passando === chave && (
          <span className="v3-co-para" role="group" aria-label="Passar para">
            {g.todas.filter((l) => l.id !== de).map((l) => { const c = ci >= 0 ? l.celulas[ci] : null, depois = c ? c.n + 1 : 0;
              return <button key={l.id} type="button" className="v3-ficha" data-fora={l.disciplina === disciplinaDe(d) ? undefined : ''} data-tom={c && depois > c.limite ? 'ajuste' : undefined} onClick={() => pedir(d, de, l.id, ci)}>{quem(l.id)}{c && <small> {depois}/{c.limite}</small>}</button>; })}
            <button type="button" className="v3-ficha" onClick={() => aoPassar('')}>Cancelar</button>
          </span>
        )}
      </div>
    );
  };
  const solta = (id: string, ci: number, manter = false) => ({
    'data-sobre': sobre === `${id}|${ci}` ? '' : undefined,
    onDragOver: (e: DragEvent) => { if (arrasto.current) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (sobre !== `${id}|${ci}`) setSobre(`${id}|${ci}`); } },
    onDrop: (e: DragEvent) => soltar(e, id, ci, manter),
  });

  const linhas = [...g.linhas, ...(g.ninguem ? [g.ninguem] : [])], temAntes = g.antes > 0, resumo = resumoTexto(g);
  const filtrado = Boolean(filtro.cliente || filtro.formato || filtro.setor || busca);
  const fichas = [...g.todas].sort((a, b) => Number(b.id === eu) - Number(a.id === eu));
  const escolha = (rotulo: string, chave: keyof Filtro, opcoes: { valor: string; nome: string }[]) => (
    <label className="v3-co-sel"><span>{rotulo}</span><select value={filtro[chave]} onChange={(e) => aoFiltro({ ...filtro, [chave]: e.target.value })}><option value="">Todos</option>{opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.nome}</option>)}</select></label>
  );
  const celula = (l: LinhaDaGrade, cel: Celula, ci: number) => (
    <div key={ci} className="v3-co-cel" role="gridcell" data-passou={cel.passou ? '' : undefined} data-antes={ci === -1 ? '' : undefined} data-alvo={alvo(l.id, ci) ? '' : undefined} {...(ci >= 0 && l.id ? solta(l.id, ci) : {})}>
      {(cel.n > 0 || l.id) && <span className="v3-co-cel-top">{conta(l, cel)}{repetidos(cel.repetidos)}</span>}
      {alvo(l.id, ci) && barra}{cel.visiveis.map((d) => cartao(d, l.id, ci))}{filtradas(cel)}
    </div>
  );
  const uma = linhas.length === 1 ? linhas[0] : null;

  return (
    <div className="v3-co-semana" role="tabpanel" aria-label={`Grade ${g.periodo === 'dia' ? 'Hoje' : g.periodo === 'mes' ? 'Mês' : 'Semana'}`}>
      <div className="v3-co-linha">
        <div className="v3-co-fichas" role="group" aria-label="De quem">
          {fichas.map((l) => <button key={l.id} type="button" className="v3-ficha" aria-pressed={pessoa === l.id} onClick={() => aoPessoa(l.id)}>{quem(l.id)}<small>{I.porPessoa[l.id] || 0}</small></button>)}
          <button type="button" className="v3-ficha" aria-pressed={pessoa === 'ninguem'} onClick={() => aoPessoa('ninguem')}>Sem ninguém<small data-tom={I.ninguem ? 'ajuste' : undefined}>{I.ninguem}</small></button>
          <button type="button" className="v3-ficha" aria-pressed={pessoa === 'todos'} onClick={() => aoPessoa('todos')}>Todos<small>{I.total}</small></button>
        </div>
        <span className="v3-co-anda">
          <b>{faixaDaGrade(g)}</b>
          <button type="button" className="v3-ficha" aria-label="Período anterior" onClick={() => aoAndar(-1)}>‹</button>
          {desloca !== 0 && <button type="button" className="v3-ficha" onClick={() => aoAndar(0)}>Atual</button>}
          <button type="button" className="v3-ficha" aria-label="Próximo período" onClick={() => aoAndar(1)}>›</button>
          <span className="v3-seg" role="tablist" aria-label="Data da grade">
            {([['prazo', 'Prazo'], ['veiculacao', 'Veiculação']] as const).map(([k, r]) => <button key={k} type="button" role="tab" aria-selected={g.ref === k} onClick={() => aoRef(k)}>{g.ref === k && <motion.span layoutId="co-ref" className="v3-seg-marca" transition={mola.deslizar} />}<span>{r}</span></button>)}
          </span>
        </span>
      </div>
      <div className="v3-co-linha">
        <p className="v3-co-resumo" role="status">
          {resumo.length ? resumo.map((t, i) => <span key={t} className="v3-co-aviso" data-tom={i === 0 && g.resumo.diasAcima ? 'perigo' : undefined}><i aria-hidden="true" />{t}</span>) : <span className="v3-co-aviso" data-tom="pronto"><i aria-hidden="true" />Tudo equilibrado</span>}
          {g.semData > 0 && <small>{g.semData} sem {g.ref === 'prazo' ? 'prazo' : 'veiculação'} fora da grade</small>}
        </p>
        <div className="v3-co-filtros">
          {escolha('Cliente', 'cliente', g.opcoes.clientes.map((c) => ({ valor: c, nome: c })))}
          {escolha('Formato', 'formato', g.opcoes.formatos.map((c) => ({ valor: c, nome: c })))}
          {escolha('Setor', 'setor', [{ valor: 'design', nome: 'Design' }, { valor: 'audiovisual', nome: 'Audiovisual' }, ...g.opcoes.grupos.map((x) => ({ valor: `g:${x}`, nome: x }))])}
          <input type="search" value={busca} onChange={(e) => aoBusca(e.target.value)} placeholder="Buscar" aria-label="Buscar peça, cliente ou formato" />
          {filtrado && <button type="button" className="v3-ficha" onClick={() => { aoFiltro({ cliente: '', formato: '', setor: '' }); aoBusca(''); }}>Limpar</button>}
        </div>
      </div>
      {msg && <p className="v3-co-msg" role="status">{msg}</p>}

      {g.periodo !== 'mes' ? (
        <div className="v3-co-grade" role="grid" aria-label="Peças por pessoa e dia" style={{ ['--cols' as string]: `${temAntes ? 'minmax(112px, .8fr) ' : ''}repeat(${g.cols.length}, minmax(0, 1fr))` }}>
          <div className="v3-co-row" role="row" data-cab="">
            <div />
            {temAntes && <div className="v3-co-dia" data-antes=""><b>Antes</b><small>vencidas</small></div>}
            {g.cols.map((c, ci) => { const a = g.agencia[ci]; return (
              <div key={c.inicio} className="v3-co-dia" role="columnheader" data-hoje={ehHoje(c.inicio) ? '' : undefined}>
                <b>{diaDaSemana(c.inicio)} {c.inicio.slice(8, 10)}</b><small>{plural(a.pecas.length, 'peça', 'peças')}</small>
                {(a.formatos.length > 0 || a.repetidos.length > 0) && <span className="v3-co-avisos">{formatos(a.formatos)}{repetidos(a.repetidos)}</span>}
              </div>); })}
          </div>
          {linhas.map((l) => { const p = time.find((t) => t.id === l.id); return (
            <div key={l.id || 'ninguem'} className="v3-co-row" role="row" data-ninguem={l.id ? undefined : ''}>
              <div className="v3-co-quem" role="rowheader">{l.id ? <><b>{quem(l.id)}</b><small>{p?.papel || (l.disciplina === 'audiovisual' ? 'Audiovisual' : 'Design')}</small><small>{plural(I.porPessoa[l.id] || 0, 'aberta', 'abertas')} · {l.limite}/dia</small></> : <><b>Sem ninguém</b><small>arraste para alguém</small></>}</div>
              {temAntes && celula(l, l.antes, -1)}
              {l.celulas.map((c, ci) => celula(l, c, ci))}
            </div>); })}
        </div>
      ) : (
        <div className="v3-co-cal" role="grid" aria-label="Calendário do mês">
          {[1, 2, 3, 4, 5, 6, 0].map((w) => <span key={w} className="v3-co-cal-dow">{DOW_CURTO[w]}</span>)}
          {g.cols.map((c, ci) => {
            const a = g.agencia[ci], cel = uma ? uma.celulas[ci] : null, acima = uma ? [] : g.linhas.filter((l) => l.celulas[ci].passou), souAlvo = Boolean(pedido && pedido.col === ci);
            const donos = (d: Peca) => d.responsavel_ids.map(String).filter((i) => g.todas.some((l) => l.id === i));
            return (
              <div key={c.inicio} className="v3-co-cal-dia" role="gridcell" data-fora={c.fora ? '' : undefined} data-hoje={ehHoje(c.inicio) ? '' : undefined} data-passou={(cel ? cel.passou : acima.length > 0) ? '' : undefined} data-alvo={souAlvo ? '' : undefined} {...solta(uma ? uma.id : '', ci, true)}>
                <span className="v3-co-cel-top"><b>{c.inicio.slice(8, 10)}</b>{uma && cel ? conta(uma, cel) : a.pecas.length ? <span className="v3-co-conta">{a.pecas.length}</span> : null}
                  {acima.map((l) => <span key={l.id} className="v3-co-aviso" data-tom="perigo"><i aria-hidden="true" />{quem(l.id)} {l.celulas[ci].n}/{l.celulas[ci].limite}</span>)}{cel && repetidos(cel.repetidos)}{formatos(a.formatos)}{repetidos(a.repetidos)}</span>
                {souAlvo && barra}
                {uma && cel ? cel.visiveis.map((d) => cartao(d, uma.id, ci)) : a.visiveis.map((d) => cartao(d, donos(d)[0] || '', ci, true))}
                {filtradas(cel || a)}
              </div>);
          })}
        </div>
      )}

      <AnimatePresence>{menu && (
        <Popover ancora={menu.ancora} aoFechar={() => setMenu(null)} rotulo="Mais opções da peça" largura={200}>
          <button type="button" className="v3-popover-item" onClick={() => { aoPassar(`${menu.d.id}|${menu.de}`); aoPedido(null); setMenu(null); }}>Passar para…</button>
          {(['prazo', 'veiculacao'] as const).map((campo, i) => <button key={campo} type="button" className="v3-popover-item" onClick={() => { const b = menu.ancora.closest('.v3-co-peca')?.querySelectorAll<HTMLElement>('.v3-tf-datas button')[i]; setMenu(null); setTimeout(() => b?.click(), 0); }}>{campo === 'prazo' ? 'Mudar prazo' : 'Mudar veiculação'}</button>)}
          <button type="button" className="v3-popover-item" onClick={() => { abrirPeca(menu.d.id); setMenu(null); }}>Abrir a peça</button>
        </Popover>)}</AnimatePresence>
    </div>
  );
}
