// O trilho: o menu lateral em vidro (TRILHO, vybe-mundo.js:135; inventário hoje-agencia-e-casca.md §3.1). Dois jeitos,
// guardados no navegador (vybe.dock): ÍCONES, com a lista do setor abrindo ao lado, e LARGO, com nomes, grupos e os
// submenus abrindo para baixo (só acima de 900 px). Em cima ficam Criar e Hoje; logo abaixo, os favoritos de cada
// pessoa (a estrela de cada item, até 12); no pé, o VYBES. Área que a pessoa não abre nem aparece.
// No celular (até 600 px) vira a barra de baixo: Hoje, Produção, Criar, Conversas e Mais.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { pedir } from '../dados/api';
import { cascata, mola } from '../motor/movimento';
import { Janela } from '../pecas/Janela';
import { Vidro } from '../pecas/Vidro';
import { alternarFavorito, chaveDosFavoritos, favoritosVisiveis, lerFavoritos, menuVisivel, type Acesso } from '../regras/casca.ts';
import { avisar } from './avisos';
import { COR_DO_GRUPO, MENU, acharRota, type Item, type Sub } from './menu';
import { irPara } from './rota';
import { useNaoLidas } from '../dados/conversas';
import { seloDoMenu } from '../regras/conversas.ts';
import { seloDaFila } from '../regras/agentesMais.ts';
import { useFilaDosAgentes } from '../dados/agentes';

// Quantas mensagens do WhatsApp da Vybe a pessoa ainda não leu neste aparelho (ou `@N`, se a marcaram).
function SeloDosAgentes() { const { F } = useFilaDosAgentes(), x = seloDaFila(F.decidir.length); return x.texto ? <b className="v3-trilho-selo v3-num" title={x.dica} aria-label={x.dica}>{x.texto}</b> : null; }
function SeloDasConversas() { const n = useNaoLidas(), x = seloDoMenu(n.total, n.mencoes); return x.texto ? <b className="v3-trilho-selo v3-num" title={x.dica} aria-label={x.dica}>{x.texto}</b> : null; }

const Icone = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;
const IC = {
  criar: '<path d="M12 5v14M5 12h14"/>', resto: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  vybes: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>', largo: '<path d="M9 6l6 6-6 6"/>', icones: '<path d="M15 6l-6 6 6 6"/>',
  conversas: '<path d="M4 5h16v11H9l-5 4z"/>', mais: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
const RESTO = ['predio', 'jogos', 'loja', 'ranking', 'conquistas']; // ficam atrás do "…" (vybe-mundo.js:2893)
const useMidia = (consulta: string) => useSyncExternalStore((f) => { const m = matchMedia(consulta); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, () => matchMedia(consulta).matches);
const ir = (it: { id: string; url?: string; sub?: Sub[] }) => { if (it.url) window.open(it.url, '_blank', 'noopener'); else irPara(it.sub?.[0]?.id ?? it.id); };

// O VYBES abre a central em outra janela, com o crachá de quem está logado (chooseVybesMode, vybe-vybes.js).
let vybesAbrindo = false;
async function abrirVybes() {
  if (vybesAbrindo) return; vybesAbrindo = true;
  const janela = window.open('', 'vybes'); // abre já no clique, senão o navegador bloqueia
  try {
    const d = await pedir<{ url?: string }>('/api/painel?area=vybes', { method: 'POST', body: JSON.stringify({ etapa: 'entrar' }) });
    if (!d.url) throw new Error('Não foi possível abrir o VYBES agora.');
    if (janela) janela.location.href = d.url; else location.href = d.url;
  } catch (e) { janela?.close(); avisar((e as Error).message || 'Não foi possível abrir o VYBES agora.', { tipo: 'erro', ms: 6000 }); }
  finally { vybesAbrindo = false; }
}

export function Trilho({ rota, acesso, pessoaId, aoCriar }: { rota: string; acesso: Acesso; pessoaId: string | number; aoCriar: () => void }) {
  const menu = useMemo(() => menuVisivel(MENU, acesso), [acesso]);
  const cabeLargo = useMidia('(min-width: 901px)'), celular = useMidia('(max-width: 600px)');
  const [querLargo, setQuerLargo] = useState(() => { try { return localStorage.getItem('vybe.dock') === 'largo'; } catch { return false; } });
  const largo = querLargo && cabeLargo && !celular;
  useEffect(() => { document.documentElement.setAttribute('data-v3-dock', celular ? 'celular' : largo ? 'largo' : 'icones'); }, [largo, celular]);
  const alternarDock = () => setQuerLargo((v) => { try { localStorage.setItem('vybe.dock', v ? 'icones' : 'largo'); } catch { /* vale só nesta abertura */ } return !v; });

  const chaveFav = chaveDosFavoritos(pessoaId);
  const [favIds, setFavIds] = useState<string[]>(() => { try { return lerFavoritos(localStorage.getItem(chaveFav)); } catch { return []; } });
  useEffect(() => { try { setFavIds(lerFavoritos(localStorage.getItem(chaveFav))); } catch { setFavIds([]); } }, [chaveFav]);
  const favoritos = favoritosVisiveis(favIds, menu, acesso);
  const favoritar = (id: string) => {
    const r = alternarFavorito(favIds, id);
    if (r.aviso) { avisar(r.aviso, { tipo: 'info', ms: 3500 }); return; }
    try { localStorage.setItem(chaveFav, JSON.stringify(r.lista)); } catch { avisar('Este navegador não deixou guardar o favorito.', { tipo: 'info', ms: 3500 }); return; }
    setFavIds(r.lista);
  };
  const Estrela = ({ id, nome }: { id: string; nome: string }) => { const on = favIds.includes(id); return (
    <span role="button" tabIndex={0} className="v3-estrela" data-on={on ? '' : undefined} aria-pressed={on} aria-label={`${on ? 'Tirar dos favoritos' : 'Pôr nos favoritos'}: ${nome}`} title={on ? 'Tirar dos favoritos' : 'Pôr nos favoritos'}
      onClick={(e) => { e.stopPropagation(); favoritar(id); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); favoritar(id); } }}>★</span>); };

  const onde = acharRota(rota), setorAtual = onde?.sub ? onde.item.id : '';
  const [expandidos, setExpandidos] = useState<string[]>(() => (setorAtual ? [setorAtual] : []));
  useEffect(() => { if (setorAtual) setExpandidos((l) => (l.includes(setorAtual) ? l : [...l, setorAtual])); }, [setorAtual]);
  const [resto, setResto] = useState(() => RESTO.includes(rota));
  const [aberto, setAberto] = useState<{ item: Item; topo: number } | null>(null);
  const [foco, setFoco] = useState('');
  const [maisCel, setMaisCel] = useState(false);
  useEffect(() => { setAberto(null); setMaisCel(false); }, [rota]);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!(e.target as Element).closest?.('.v3-trilho, .v3-folheto')) setAberto(null); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(null); };
    addEventListener('pointerdown', fora); addEventListener('keydown', tecla);
    return () => { removeEventListener('pointerdown', fora); removeEventListener('keydown', tecla); };
  }, [aberto]);

  const doGrupo = (g: string) => menu.filter((m) => m.grupo === g && (g !== 'Vybe' || resto || !RESTO.includes(m.id)));
  const ativo = (m: Item) => rota === m.id || Boolean(m.sub?.some((s) => s.id === rota));
  const tocar = (m: Item, el: HTMLElement) => {
    if (!m.sub) { ir(m); setAberto(null); return; }
    if (largo) { setExpandidos((l) => (l.includes(m.id) ? l.filter((x) => x !== m.id) : [...l, m.id])); return; }
    const r = el.getBoundingClientRect();
    setAberto((a) => (a?.item.id === m.id ? null : { item: m, topo: Math.max(12, Math.min(r.top - 12, innerHeight - 440)) }));
  };
  const botao = (m: Item, cor?: string) => {
    const on = ativo(m), exp = m.sub ? (largo ? expandidos.includes(m.id) : aberto?.item.id === m.id) : undefined;
    return (
      <div key={m.id} className="v3-trilho-linha">
        <button type="button" className="v3-trilho-item" data-trilho={m.id} style={{ ['--cor' as string]: cor }} title={largo ? m.dica : m.nome} aria-label={`${m.nome}: ${m.dica}`} aria-current={on ? 'page' : undefined} aria-expanded={exp}
          data-ativo={on ? '' : undefined} data-aberto={exp ? '' : undefined} onPointerEnter={() => setFoco(m.id)} onClick={(e) => tocar(m, e.currentTarget)}>
          {on && <motion.span layoutId="trilho-marcador" className="v3-trilho-marcador" transition={mola.deslizar} />}
          {m.id === 'setor:comercial' && !(largo && exp) && <SeloDasConversas />}{m.id === 'agentes' && !on && <SeloDosAgentes />}
          {foco === m.id && !on && <motion.span layoutId="trilho-foco" className="v3-trilho-foco" transition={mola.deslizar} />}
          <motion.span style={{ display: 'grid' }} whileTap={{ scale: 0.86 }} transition={mola.toque}><Icone d={m.icone} /></motion.span>
          {largo && <span className="v3-trilho-nome">{m.nome}{m.url && <i aria-hidden="true"> ↗</i>}</span>}
          {largo && m.sub && <i className="v3-trilho-seta" aria-hidden="true">›</i>}
          {largo && !m.sub && m.id !== 'hoje' && <Estrela id={m.id} nome={m.nome} />}
        </button>
        {largo && m.sub && (
          <AnimatePresence initial={false}>{exp && (
            <motion.div className="v3-trilho-subs" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={mola.assentar}>
              {m.sub.map((s) => <button key={s.id} type="button" className="v3-trilho-sub" title={s.dica} aria-current={rota === s.id ? 'page' : undefined} data-ativo={rota === s.id ? '' : undefined} onClick={() => irPara(s.id)}><span>{s.nome}</span>{s.id === 'conversas' && <SeloDasConversas />}<Estrela id={s.id} nome={s.nome} /></button>)}
            </motion.div>)}</AnimatePresence>
        )}
      </div>
    );
  };
  const fixo = (chave: string, nome: string, dica: string, icone: string, aoClicar: () => void, extra?: { expandido?: boolean; classe?: string }) => (
    <div key={chave} className="v3-trilho-linha">
      <button type="button" className={`v3-trilho-item ${extra?.classe || ''}`} data-trilho={chave} title={largo ? dica : nome} aria-label={`${nome}: ${dica}`} aria-expanded={extra?.expandido} onPointerEnter={() => setFoco(chave)} onClick={aoClicar}>
        {foco === chave && <motion.span layoutId="trilho-foco" className="v3-trilho-foco" transition={mola.deslizar} />}
        <motion.span style={{ display: 'grid' }} whileTap={{ scale: 0.86 }} transition={mola.toque}><Icone d={icone} /></motion.span>
        {largo && <span className="v3-trilho-nome">{nome}</span>}
      </button>
    </div>
  );

  // CELULAR: a barra de baixo com cinco lugares; "Mais" abre a folha com favoritos e setores.
  if (celular) {
    const producao = menu.find((m) => m.id === 'setor:producao'), conversas = menu.find((m) => m.id === 'setor:comercial');
    const lugar = (chave: string, nome: string, icone: string, aoClicar: () => void, on = false) => <button key={chave} type="button" className="v3-cel-item" aria-current={on ? 'page' : undefined} data-ativo={on ? '' : undefined} onClick={aoClicar}><Icone d={icone} /><span>{nome}</span></button>;
    return (<>
      <Vidro className="v3-trilho v3-cel" role="navigation" aria-label="Módulos">
        {lugar('hoje', 'Hoje', MENU[0].icone, () => irPara('hoje'), rota === 'hoje' || rota === 'tarefas')}
        {producao && lugar('producao', 'Produção', producao.icone, () => setAberto((a) => (a ? null : { item: producao, topo: 0 })), Boolean(producao.sub?.some((s) => s.id === rota)) && rota !== 'tarefas')}
        {lugar('criar', 'Criar', IC.criar, aoCriar)}
        {conversas && lugar('conversas', 'Conversas', IC.conversas, () => irPara('conversas'), rota === 'conversas')}
        {lugar('mais', 'Mais', IC.mais, () => setMaisCel(true))}
      </Vidro>
      <AnimatePresence>{aberto && <FolhetoDoSetor key="f" item={aberto.item} topo={aberto.topo} rota={rota} Estrela={Estrela} />}</AnimatePresence>
      <AnimatePresence>{maisCel && (
        <Janela titulo="Mais" sub="Favoritos e setores" aoFechar={() => setMaisCel(false)} largura={520}>
          <div className="v3-cel-mais">
            {favoritos.length > 0 && <section><h3>Favoritos</h3>{favoritos.map((f) => <button key={f.id} type="button" className="v3-folheto-sub" onClick={() => ir(f)}>{f.nome}{f.de && <small>{f.de}</small>}</button>)}</section>}
            {(['Operação', 'Negócio', 'Time', 'Vybe'] as const).map((g) => { const itens = menu.filter((m) => m.grupo === g); return itens.length ? (
              <section key={g}><h3>{g}</h3>{itens.map((m) => (m.sub ? <div key={m.id}><b>{m.nome}</b>{m.sub.map((s) => <button key={s.id} type="button" className="v3-folheto-sub" data-ativo={rota === s.id ? '' : undefined} onClick={() => irPara(s.id)}>{s.nome}<Estrela id={s.id} nome={s.nome} /></button>)}</div>
                : <button key={m.id} type="button" className="v3-folheto-sub" data-ativo={rota === m.id ? '' : undefined} onClick={() => ir(m)}>{m.nome}<Estrela id={m.id} nome={m.nome} /></button>))}</section>) : null; })}
            <section><button type="button" className="v3-folheto-sub" onClick={() => void abrirVybes()}>VYBES<small>abre a central em outra janela</small></button></section>
          </div>
        </Janela>)}</AnimatePresence>
    </>);
  }

  return (
    <>
      <Vidro className="v3-trilho" data-modo={largo ? 'largo' : 'icones'} role="navigation" aria-label="Módulos" onPointerLeave={() => setFoco('')}>
        <div className="v3-trilho-cab">
          <div className="v3-trilho-marca" aria-hidden="true">V</div>
          {largo && <b>Vybe OS</b>}
          {cabeLargo && <button type="button" className="v3-trilho-recolher" aria-pressed={largo} aria-label={largo ? 'Recolher o menu para ícones' : 'Abrir o menu com os nomes'} title={largo ? 'Recolher' : 'Expandir'} onClick={alternarDock}><Icone d={largo ? IC.icones : IC.largo} /></button>}
        </div>
        <div className="v3-trilho-rola">
          {fixo('criar', 'Criar', 'Demanda, planejamento, conteúdo ou reunião', IC.criar, aoCriar, { classe: 'v3-trilho-criar' })}
          {menu.filter((m) => !m.grupo).map((m) => botao(m))}
          {favoritos.length > 0 && (
            <div className="v3-trilho-favs" role="group" aria-label="Favoritos">
              {largo ? <span className="v3-trilho-grupo">Favoritos</span> : <hr />}
              {favoritos.map((f) => (
                <div key={f.id} className="v3-trilho-linha">
                  <button type="button" className="v3-trilho-item" title={f.de ? `${f.de}: ${f.nome}` : f.nome} aria-label={f.de ? `${f.de}: ${f.nome}` : f.nome} data-ativo={rota === f.id ? '' : undefined} aria-current={rota === f.id ? 'page' : undefined} onPointerEnter={() => setFoco(`fav:${f.id}`)} onClick={() => ir(f)}>
                    {foco === `fav:${f.id}` && <motion.span layoutId="trilho-foco" className="v3-trilho-foco" transition={mola.deslizar} />}
                    <span style={{ display: 'grid' }}><Icone d={f.icone} /></span>
                    {largo && <span className="v3-trilho-nome">{f.nome}{f.de && <small>{f.de}</small>}</span>}
                    {!largo && <i className="v3-trilho-fav-marca" aria-hidden="true">★</i>}
                  </button>
                </div>))}
            </div>
          )}
          {(['Operação', 'Negócio', 'Time', 'Vybe'] as const).map((g) => { const itens = doGrupo(g); if (!itens.length) return null; return (
            <div key={g} className="v3-trilho-bloco" role="group" aria-label={g}>
              {largo ? <span className="v3-trilho-grupo">{g}</span> : <hr />}
              {itens.map((m) => botao(m, COR_DO_GRUPO[g]))}
              {g === 'Vybe' && fixo('resto', resto ? 'Menos' : 'Prédio, Jogos, Loja…', 'Prédio, Jogos, Loja, Ranking e Conquistas', IC.resto, () => setResto((v) => !v), { expandido: resto })}
            </div>); })}
        </div>
        <div className="v3-trilho-pe">{fixo('vybes', 'VYBES', 'Abre a central do VYBES em outra janela', IC.vybes, () => void abrirVybes())}</div>
      </Vidro>
      <AnimatePresence>{aberto && <FolhetoDoSetor key={aberto.item.id} item={aberto.item} topo={aberto.topo} rota={rota} Estrela={Estrela} />}</AnimatePresence>
    </>
  );
}

// A lista do setor ao lado do ícone (dock de ícones e celular).
function FolhetoDoSetor({ item, topo, rota, Estrela }: { item: Item; topo: number; rota: string; Estrela: (p: { id: string; nome: string }) => React.ReactNode }) {
  return (
    <Vidro forte className="v3-folheto" style={{ top: topo || undefined }} role="menu" aria-label={item.nome}
      initial={{ opacity: 0, x: -10, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: -6, scale: 0.98, transition: { duration: 0.12 } }} transition={mola.assentar}>
      <div className="v3-folheto-topo"><b>{item.nome}</b><span>{item.dica}</span></div>
      <motion.div variants={cascata(0.022, 0.02)} initial="fora" animate="dentro">
        {(item.sub ?? []).map((s) => (
          <motion.button key={s.id} type="button" role="menuitem" className="v3-folheto-sub" data-ativo={rota === s.id ? '' : undefined} title={s.dica}
            variants={{ fora: { opacity: 0, x: -8 }, dentro: { opacity: 1, x: 0, transition: mola.assentar } }} onClick={() => irPara(s.id)}>
            {s.nome}<Estrela id={s.id} nome={s.nome} />
          </motion.button>
        ))}
      </motion.div>
    </Vidro>
  );
}
