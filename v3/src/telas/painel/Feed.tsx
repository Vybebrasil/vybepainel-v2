// PAINEL DE TRABALHO, vista FEED: a grade do Instagram de cada cliente. Três colunas próprias: os clientes (com quantos
// posts faltam), a grade (o que vai sair, os X onde falta post pela regra do cliente, e o que já está no ar) e a
// consulta (o cartão do VYBES, as semanas e os atalhos). Arrastar uma peça sobre outra troca as datas das duas; sobre
// um X, move. Inventário v3/inventario/painel-de-trabalho.md §1.7 e §3.9.
// "Intercalar formatos" mostra a prévia na grade antes de aplicar; a regra do feed de cada cliente se edita aqui.
// Ainda não existem: preencher em lote (depende do cadastro) e "Atualizar o Instagram".
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirCadastro } from '../../casca/criarEstado';
import { mensagemDe } from '../../dados/acoes';
import { buscar, pedir, useConsulta } from '../../dados/api';
import { useClientes } from '../../dados/clientes';
import { ajustarPeca, atualizarPecas, gravarNaPeca, usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { Janela } from '../../pecas/Janela';
import { chega } from '../../motor/movimento';
import { Logo } from '../../pecas/Logo';
import { criarCarteira } from '../../regras/demandas.ts';
import * as F from '../../regras/feed.ts';
import { semFormato } from '../../regras/fila.ts';
import { CARTEIRAS_DA_AGENDA } from '../../regras/mes.ts';
import { abrirPeca } from '../peca/aberta';

const TIPO = 'application/x-vybe-feed';
// A imagem do Instagram passa pelo servidor (o endereço do CDN nem sempre abre direto no navegador).
const fotoDoIg = (url?: string) => (!url ? '' : /^data:image\//.test(url) || url.startsWith('/api/painel?area=feed_instagram&captura=') ? url : `/api/painel?area=feed_instagram&foto=${encodeURIComponent(url)}`);

// A regra do feed do cliente: posts por semana, os dias em que pode sair post e "sem buraco".
function RegraDoFeed({ cli, pode, aoFechar }: { cli: F.ClienteDoFeed; pode: boolean; aoFechar: () => void }) {
  const [e, setE] = useState<F.RegraEmEdicao>({ porSemana: cli.regra.porSemana, dias: cli.regra.dias, semBuraco: cli.regra.semBuraco });
  const [indo, setIndo] = useState(false), [erro, setErro] = useState('');
  const edita = pode && cli.id != null, porque = F.porQueNaoEdita(pode, cli.id);
  const salvar = async (padrao: boolean) => {
    if (!edita || indo) return;
    setIndo(true); setErro('');
    try {
      const r = await pedir<{ feed?: unknown }>('/api/painel?area=clientes', { method: 'POST', body: JSON.stringify(F.corpoDaRegra(cli.id as string | number, padrao ? null : e)) });
      await buscar('/api/painel?area=clientes');
      avisar(F.avisoDaRegraSalva(cli.nome, r.feed || e, padrao), { ms: 4000 });
      aoFechar();
    } catch (falha) { setErro(mensagemDe(falha) || 'Não foi possível salvar a regra.'); } finally { setIndo(false); }
  };
  return (
    <Janela titulo="Regra do feed" sub={F.subDaRegra(cli.nome, cli.regra.gravada)} aoFechar={aoFechar} largura={460}
      pe={<>{edita && cli.regra.gravada && <button type="button" className="v3-botao" disabled={indo} title="Apaga a regra deste cliente e volta a de sempre: 3 por semana, qualquer dia" onClick={() => void salvar(true)}>Voltar ao padrão</button>}<button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="tinta" disabled={!edita || indo} onClick={() => void salvar(false)}>{indo ? 'Salvando…' : 'Salvar'}</button></>}>
      <div className="v3-fd-regra">
        <div className="v3-fd-regra-lin"><span id="fd-regra-n">Posts por semana</span>
          <span role="group" aria-labelledby="fd-regra-n"><button type="button" className="v3-ficha" aria-label="Um post a menos" disabled={!edita || e.porSemana <= 0 || e.semBuraco} onClick={() => setE((x) => F.mudarRegra.posts(x, -1))}>−</button><b className="v3-num" aria-live="polite">{e.semBuraco ? '–' : e.porSemana}</b><button type="button" className="v3-ficha" aria-label="Um post a mais" disabled={!edita || e.porSemana >= 7 || e.semBuraco} onClick={() => setE((x) => F.mudarRegra.posts(x, 1))}>+</button></span>
        </div>
        <div><span id="fd-regra-d">Dias em que pode sair post</span>
          <div className="v3-dm-modo" role="group" aria-labelledby="fd-regra-d">{F.DIAS_DA_REGRA.map((rot, d) => <button key={rot} type="button" className="v3-ficha" role="checkbox" aria-checked={e.dias.includes(d)} aria-pressed={e.dias.includes(d)} disabled={!edita} onClick={() => setE((x) => F.mudarRegra.dia(x, d))}>{rot}</button>)}</div>
        </div>
        <label className="v3-dm-chave"><input type="checkbox" role="switch" checked={e.semBuraco} disabled={!edita} onChange={() => setE(F.mudarRegra.semBuraco)} /><span><b>Sem buraco</b> · sem meta fixa: mostra só o que existe</span></label>
        <p className="v3-dm-nota">{F.avisoDaRegra(e)}</p>
        {porque && <p className="v3-portao-erro">{porque}</p>}
        {erro && <p className="v3-portao-erro" role="alert">{erro}</p>}
      </div>
    </Janela>
  );
}

export function Feed({ aoLinha }: { aoLinha: (texto: string) => void }) {
  const { pecas, pronto, erro } = usePecas();
  const hoje = useHoje(), cadastro = useClientes();
  const carteiraDe = useMemo(() => criarCarteira(cadastro as { nome: string; responsavel?: string }[]), [cadastro]);
  // A carteira e o head do Feed são só do Feed (não mexem no resto do painel), como no sistema atual.
  const [carteira, setCarteira] = useState('all'), [head, setHead] = useState('all');
  const [vista, setVista] = useState<'semanas' | 'mes'>('semanas'), [mes, setMes] = useState(hoje.slice(0, 7));
  const [foco, setFoco] = useState('');
  const [noArMax, setNoArMax] = useState(F.NO_AR_POR_VEZ);
  const [arrastando, setArrastando] = useState(''), [sobre, setSobre] = useState(''), [salvando, setSalvando] = useState(false);
  // A prévia do "Intercalar formatos" (as datas mudam só na tela até aplicar) e a janela da regra do cliente.
  const [troca, setTroca] = useState<{ cliente: string; moves: F.Troca[] } | null>(null), [regraAberta, setRegraAberta] = useState(false);
  const { estado } = useSessao();
  const podeEditar = estado.fase === 'dentro' && Boolean(estado.pessoa.admin || estado.pessoa.dono);

  const todos = useMemo(() => F.clientesDoFeed(cadastro as F.ClienteDoCadastro[], carteiraDe), [cadastro, carteiraDe]);
  const jan = useMemo(() => F.janela(vista, mes, hoje), [vista, mes, hoje]);
  const [lote, setLote] = useState<{ fmt: F.FormatoDoLote; qtd: number; datas: string[] | null } | null>(null);
  const filtrados = useMemo(() => F.filtrarClientes(todos, carteira, head), [todos, carteira, head]);
  const comBuracos = useMemo(() => F.ordenarPorBuracos(filtrados.map((c) => ({ ...c, buracos: F.montar(c, pecas, jan).buracos.length }))), [filtrados, pecas, jan]);
  const i = Math.max(0, comBuracos.findIndex((c) => c.nome === foco)), cli = comBuracos[i] || null;
  const previa = troca && cli && troca.cliente === cli.nome ? troca.moves : null;
  const g = useMemo(() => (cli ? F.montar(cli, pecas, jan, previa ? new Map(previa.map((m) => [m.id, m.para])) : undefined) : null), [cli, pecas, jan, previa]);
  const heads = useMemo(() => [...new Set(todos.flatMap((c) => c.heads))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [todos]);
  // O perfil do Instagram dos clientes à vista, numa chamada só (até 40).
  const usuarios = useMemo(() => comBuracos.map((c) => c.usuario).filter(Boolean).slice(0, 40).join(','), [comBuracos]);
  const perfis = useConsulta<{ perfis?: Record<string, F.Perfil> }>(usuarios ? `/api/painel?area=feed_instagram&usuarios=${encodeURIComponent(usuarios)}` : null, { validade: 10 * 60_000 });
  const perfil = cli?.usuario ? perfis.dados?.perfis?.[cli.usuario] || (perfis.erro ? { erro: 'O Instagram não respondeu agora.' } : null) : null;
  const linha = F.linhaDoTopo(comBuracos, i, jan.rotulo);
  useEffect(() => { aoLinha(linha); }, [aoLinha, linha]);
  useEffect(() => { setNoArMax(F.NO_AR_POR_VEZ); }, [cli?.nome]);
  const passo = (d: number) => { if (comBuracos.length) setFoco(comBuracos[(i + d + comBuracos.length) % comBuracos.length].nome); };
  // ← e → trocam de cliente, fora de campo de texto e sem janela na frente.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) || document.querySelector('.v3-popover, .v3-janela-fundo, .v3-gv-fundo')) return;
      e.preventDefault(); passo(e.key === 'ArrowLeft' ? -1 : 1);
    };
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla);
  });

  const quadros = g?.grade || [], doNoAr = g ? F.noAr(g.publicadas, perfil?.erro ? null : perfil) : [];
  // As artes das peças à vista (a sair e, sem os posts do Instagram, as já veiculadas), num pedido só.
  const idsDasArtes = useMemo(() => F.idsDasArtes([...quadros.filter((x): x is F.Quadro => 'item' in x), ...doNoAr.slice(0, noArMax).filter((x): x is F.Quadro => 'item' in x)]).join(','), [quadros, doNoAr, noArMax]);
  const artes = useConsulta<{ itens?: Record<string, F.Arte> }>(idsDasArtes ? `/api/painel?area=arquivos&capa=1&itens=${encodeURIComponent(idsDasArtes)}` : null, { validade: 5 * 60_000 }).dados?.itens;
  const semArte = g ? F.semArte(g.futuras, artes) : 0;
  const intercalar = () => {
    if (!cli || !g) return;
    if (previa) { setTroca(null); return; }
    const moves = F.proporIntercalar(g.futuras);
    if (!moves.length) { avisar(F.JA_INTERCALADOS, { tipo: 'info' }); return; }
    setTroca({ cliente: cli.nome, moves });
  };
  // Aplicar: uma gravação por peça, em série; para no primeiro erro.
  const aplicarIntercalar = async () => {
    if (!previa || salvando) return;
    setSalvando(true);
    let feitas = 0, erroDaVez = '';
    for (const m of previa) { try { await gravarNaPeca({ acao: 'veiculacao', item: m.id, data: m.para }); ajustarPeca(m.id, { veiculacao_iso: m.para }); feitas += 1; } catch (falha) { erroDaVez = mensagemDe(falha); break; } }
    setSalvando(false); setTroca(null);
    avisar(F.fimDoIntercalar(feitas, erroDaVez), { tipo: erroDaVez ? 'erro' : 'ok', ms: erroDaVez ? 8000 : 5000 });
    void atualizarPecas();
  };
  const chave = (x: F.Quadro | F.Buraco) => ('item' in x ? x.item.id : `x:${x.iso}`);
  // Soltar: troca as datas (duas gravações; se a segunda falha, desfaz a primeira) ou move para o dia livre.
  const soltar = async (e: DragEvent, alvo: F.Quadro | F.Buraco) => {
    e.preventDefault(); setSobre('');
    const origem = quadros.find((x): x is F.Quadro => 'item' in x && x.item.id === (e.dataTransfer.getData(TIPO) || arrastando));
    setArrastando('');
    if (!origem || origem.request || ('item' in alvo && alvo.request) || salvando) return;
    const mov = F.movimentos(origem, alvo); if (!mov.length) return;
    setSalvando(true);
    const feitos: { item: string; volta: string }[] = [];
    try {
      for (const m of mov) { await gravarNaPeca({ acao: 'veiculacao', item: m.item, data: m.data }); feitos.push({ item: m.item, volta: m.item === origem.item.id ? origem.iso : alvo.iso }); ajustarPeca(m.item, { veiculacao_iso: m.data }); }
      avisar(F.avisoDoArrasto(origem, alvo), { ms: 6000 });
    } catch (falha) {
      for (const f of feitos) { try { await gravarNaPeca({ acao: 'veiculacao', item: f.item, data: f.volta }); ajustarPeca(f.item, { veiculacao_iso: f.volta }); } catch { /* a leitura seguinte mostra onde ficou */ } }
      avisar(`Não foi possível mover a data: ${mensagemDe(falha)}`, { tipo: 'erro' });
    } finally { setSalvando(false); void atualizarPecas(); }
  };
  const alvoDeSoltar = (x: F.Quadro | F.Buraco) => ({ 'data-sobre': sobre === chave(x) ? '' : undefined,
    onDragOver: (e: DragEvent) => { if (!arrastando) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (sobre !== chave(x)) setSobre(chave(x)); },
    onDragLeave: () => setSobre((v) => (v === chave(x) ? '' : v)), onDrop: (e: DragEvent) => void soltar(e, x) });
  const laranja = cli && g ? F.laranja(cli, g, jan, semArte) : null;
  const [cabN, cabB] = F.cabecaDaLista(comBuracos.length, comBuracos.reduce((t, c) => t + c.buracos, 0));

  return (
    <motion.div className="v3-fd" variants={chega} aria-busy={salvando}>
      <section className="v3-folha v3-fd-lista" aria-label="Clientes">
        <header><b>{cabN}</b><small>{cabB}</small></header>
        <div className="v3-pn-abas" role="radiogroup" aria-label="Carteira">
          {[['all', 'Todos'], ...CARTEIRAS_DA_AGENDA.map((c) => [c.id, c.apelido])].map(([id, nome]) => <button key={id} type="button" className="v3-ficha" role="radio" aria-checked={carteira === id} aria-pressed={carteira === id} onClick={() => setCarteira(id)}>{nome}</button>)}
        </div>
        {heads.length > 1 && <label className="v3-fd-head">Head<select value={head} onChange={(e) => setHead(e.target.value)}><option value="all">Todos</option>{heads.map((h) => <option key={h}>{h}</option>)}</select></label>}
        <ul>{comBuracos.map((c) => (
          <li key={c.nome}><button type="button" aria-current={c.nome === cli?.nome} title={c.buracos ? `${c.buracos} ${c.buracos === 1 ? 'post faltando' : 'posts faltando'} ${jan.rotulo}` : `Sem buraco ${jan.rotulo}`} onClick={() => setFoco(c.nome)}>
            <Logo nome={c.nome} /><span>{c.nome}</span>{c.buracos ? <b className="v3-num" data-tom="perigo">{c.buracos}</b> : <i aria-label="sem buraco">✓</i>}
          </button></li>))}</ul>
        {!comBuracos.length && <p className="v3-dm-nota">Nenhum cliente neste filtro.</p>}
      </section>

      <section className="v3-folha v3-fd-grade" aria-label={cli ? `Feed de ${cli.nome}` : 'Feed'}>
        {!pronto && !erro ? <div className="v3-vazio"><b>Carregando o feed…</b></div> : !cli || !g ? <div className="v3-vazio"><b>Nenhum cliente neste filtro.</b><span>Troque a carteira ou o head para ver os feeds.</span></div> : (<>
          <header className="v3-fd-perfil">
            {perfil?.foto ? <img src={fotoDoIg(perfil.foto)} alt="" width={44} height={44} /> : <Logo nome={cli.nome} />}
            <div>
              {cli.usuario ? <a href={`https://www.instagram.com/${cli.usuario}/`} target="_blank" rel="noopener noreferrer"><b>@{cli.usuario}</b></a> : <b>{cli.nome}</b>}
              <small>{!cli.usuario ? 'sem Instagram no cadastro' : perfis.carregando && !perfil ? 'lendo o Instagram…' : perfil?.erro ? perfil.erro : `${F.numeroDoInstagram(perfil?.total_posts)} posts · ${F.numeroDoInstagram(perfil?.seguidores)} seguidores`}</small>
              {(perfil?.bio || cli.bio) && <p>{String(perfil?.bio || cli.bio).split('\n')[0]}</p>}
            </div>
            <span className="v3-dm-mes" role="group" aria-label="Trocar de cliente">
              <button type="button" className="v3-ficha" aria-label="Cliente anterior" title={`Cliente anterior: ${comBuracos[(i - 1 + comBuracos.length) % comBuracos.length].nome} (seta para a esquerda)`} onClick={() => passo(-1)}>‹</button>
              <button type="button" className="v3-ficha" aria-label="Próximo cliente" title={`Próximo cliente: ${comBuracos[(i + 1) % comBuracos.length].nome} (seta para a direita)`} onClick={() => passo(1)}>›</button>
            </span>
          </header>
          <div className="v3-fd-rotulo"><span>a sair, o mais novo em cima</span><b>{F.resumoDoSair(g, jan.fim)}</b></div>
          <div className="v3-fd-rola">
            {!quadros.length && !doNoAr.length ? <div className="v3-vazio"><b>Nada programado {jan.rotulo} nem no ar.</b></div> : (
              <div className="v3-fd-quadros">
                {quadros.map((x) => ('item' in x ? (
                  <button key={x.item.id} type="button" className="v3-fd-q" data-tipo="peca" data-fmt={x.fmt.chave} data-atrasada={F.atrasada(x, hoje) ? '' : undefined} data-trocada={x.trocada ? '' : undefined} data-arte={F.miniatura(artes?.[x.item.id]) ? '' : undefined} draggable={!x.request && !previa} title={F.dicaDaPeca(x, hoje)}
                    onDragStart={(e) => { e.dataTransfer.setData(TIPO, x.item.id); e.dataTransfer.effectAllowed = 'move'; setArrastando(x.item.id); }} onDragEnd={() => { setArrastando(''); setSobre(''); }} {...alvoDeSoltar(x)} onClick={() => abrirPeca(x.item.id)}>
                    {F.miniatura(artes?.[x.item.id]) && <img src={F.miniatura(artes?.[x.item.id])} alt="" loading="lazy" />}<em>{x.item.status}</em><b>{x.fmt.nome}</b><small>{semFormato(x.item)}</small><span>{F.quando(x.iso)}</span>
                  </button>) : (
                  <button key={`x${x.iso}`} type="button" className="v3-fd-q" data-tipo="buraco" title={F.dicaDoBuraco(x.iso, x.sazonal)} aria-label={`Cadastrar post de ${cli.nome} para ${F.quando(x.iso)}`} {...alvoDeSoltar(x)} onClick={() => abrirCadastro({ board: 'producao', client: cli.nome, veic: x.iso, ...(x.sazonal ? { titulo: x.sazonal, brief: `Data comemorativa: ${x.sazonal}.` } : {}) })}>
                    <i aria-hidden="true">+</i><b>sem post</b>{x.sazonal && <small>{x.sazonal}</small>}<span>{F.quando(x.iso)}</span>
                  </button>)))}
                {doNoAr.slice(0, noArMax).map((t, k) => ('ig' in t ? (
                  <a key={`ig${t.ig.codigo || k}`} className="v3-fd-q" data-tipo="ig" href={t.ig.link} target="_blank" rel="noopener noreferrer" title={F.dicaDoInstagram(t.ig)}>
                    {t.ig.imagem && <img src={fotoDoIg(t.ig.imagem)} alt="" loading="lazy" />}{t.ig.tipo && t.ig.tipo !== 'foto' && <i aria-label={t.ig.tipo === 'video' ? 'Vídeo' : 'Carrossel'}>{t.ig.tipo === 'video' ? '▶' : '❐'}</i>}{k === 0 && <em title={`Daqui para trás, o que já saiu (${F.origemDoNoAr(perfil)})`}>no ar</em>}
                  </a>) : (
                  <div key={t.item.id} className="v3-fd-q" data-tipo="passado" data-fmt={t.fmt.chave} data-arte={F.miniatura(artes?.[t.item.id]) ? '' : undefined} title={F.dicaDaPublicada(t)}>{F.miniatura(artes?.[t.item.id]) && <img src={F.miniatura(artes?.[t.item.id])} alt="" loading="lazy" />}{k === 0 && <em title={`Daqui para trás, o que já saiu (${F.origemDoNoAr(perfil)})`}>no ar</em>}<b>{t.fmt.nome}</b><small>{semFormato(t.item)}</small></div>)))}
              </div>)}
            {doNoAr.length > noArMax && <button type="button" className="v3-dm-link" onClick={() => setNoArMax((v) => v + F.NO_AR_POR_VEZ)}>Mostrar mais {Math.min(F.NO_AR_POR_VEZ, doNoAr.length - noArMax)} do que já saiu</button>}
          </div>
        </>)}
      </section>

      <aside className="v3-fl-lado v3-pn-lado v3-fd-lado" aria-label="Consulta do feed">
        {laranja && g && (<>
          <div className="v3-borda-luz v3-acao" aria-label="O feed do cliente">
            <div className="v3-borda-luz-dentro v3-guia">
              <small>{laranja.quem}</small>
              <div className="v3-guia-frase"><b className="v3-guia-num v3-num">{laranja.numero}</b><b>{laranja.titulo}</b></div>
              {laranja.apoio && <p className="v3-fl-apoio">{laranja.apoio}</p>}
              <span className="v3-fl-botoes"><button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrirCadastro({ board: 'producao', client: cli?.nome })}>Novo post</button><button type="button" className="v3-botao" aria-pressed={Boolean(previa)} title="Troca as datas das peças entre si para não sair o mesmo formato seguido" onClick={intercalar}>Intercalar formatos</button></span>
            </div>
          </div>
          {previa && (
            <section className="v3-folha v3-dm-bloco" role="group" aria-label={`Intercalar formatos de ${cli!.nome}`}>
              <h2>{F.tituloDoIntercalar(previa.length)}</h2>
              <ul className="v3-fd-trocas">{previa.map((m) => <li key={m.id}><b>{m.fmt}</b> {F.linhaDaTroca(m)}</li>)}</ul>
              <p className="v3-dm-nota">A grade já mostra como fica (as peças que mudam estão marcadas). Aplicar muda a veiculação no calendário.</p>
              <span className="v3-fl-botoes"><button type="button" className="v3-ficha" onClick={() => setTroca(null)}>Cancelar</button><button type="button" className="v3-botao" data-tipo="acao" disabled={salvando} onClick={() => void aplicarIntercalar()}>{salvando ? 'Aplicando…' : 'Aplicar'}</button></span>
            </section>)}
          <section className="v3-folha v3-dm-bloco">
            <h2>{F.tituloDasSemanas(jan)}</h2>
            <button type="button" className="v3-ms-linha" aria-haspopup="dialog" title="Mudar a regra do feed deste cliente" onClick={() => setRegraAberta(true)}><b>{F.textoDaRegra(g.regra)}</b> ›</button>
            <div className="v3-pn-abas" role="radiogroup" aria-label="Período do feed">
              {([['semanas', '4 semanas'], ['mes', 'Mês']] as const).map(([id, nome]) => <button key={id} type="button" className="v3-ficha" role="radio" aria-checked={vista === id} aria-pressed={vista === id} onClick={() => setVista(id)}>{nome}</button>)}
              {vista === 'mes' && <><button type="button" className="v3-ficha" aria-label="Mês anterior" onClick={() => setMes(F.somarMes(jan.mes, -1))}>‹</button><button type="button" className="v3-ficha" aria-label="Próximo mês" onClick={() => setMes(F.somarMes(jan.mes, 1))}>›</button></>}
            </div>
            <ul className="v3-fd-semanas">{g.semanas.map((s) => (
              <li key={s.ini}><span>{s.rotulo}</span><span className="v3-fd-dias" aria-hidden="true">{s.dias.map((d) => <i key={d.iso} data-n={d.n ? '' : undefined} data-buraco={d.buraco ? '' : undefined} data-fora={d.fora ? '' : undefined} data-hoje={d.iso === hoje ? '' : undefined} title={`${F.quando(d.iso)}${d.n ? ` · ${d.n} ${d.n === 1 ? 'post' : 'posts'}` : d.buraco ? ' · sem post' : ''}`} />)}</span><b className="v3-num" data-tom={s.n < s.meta ? 'perigo' : undefined}>{s.n} de {s.meta}</b></li>))}</ul>
          </section>
          <section className="v3-folha v3-dm-bloco">
            <h2>Atalhos</h2>
            <p className="v3-dm-nota"><b>Arrastar troca as datas</b> · e o calendário do cliente muda junto.</p>
            <button type="button" className="v3-ficha" aria-expanded={Boolean(lote)} title="Marca as próximas datas livres e abre o cadastro com uma peça por data" onClick={() => setLote(lote ? null : { fmt: 'reels', qtd: 3, datas: null })}>Preencher em lote</button>
            {lote && cli && (
              <Janela titulo="Preencher em lote" sub={`${cli.nome} · datas livres ${jan.rotulo}`} aoFechar={() => setLote(null)} largura={440}><div className="v3-fd-lote">
                <small>Formato</small>
                <div className="v3-cd-fichas">{F.FORMATOS_DO_LOTE.map(([k, nome]) => <button key={k} type="button" className="v3-ficha" aria-pressed={lote.fmt === k} onClick={() => setLote({ ...lote, fmt: k })}>{nome}</button>)}</div>
                {!lote.datas ? (<>
                  <small>Quantas peças</small>
                  <div className="v3-fd-qtd"><button type="button" className="v3-ficha" aria-label="Menos uma" onClick={() => setLote({ ...lote, qtd: Math.max(1, lote.qtd - 1) })}>−</button><b className="v3-num">{lote.qtd}</b><button type="button" className="v3-ficha" aria-label="Mais uma" onClick={() => setLote({ ...lote, qtd: Math.min(F.LOTE_MAX, lote.qtd + 1) })}>+</button></div>
                  <p className="v3-dm-nota">Marca as próximas datas livres {jan.rotulo} (os X primeiro). Depois dá para tirar datas antes de cadastrar.</p>
                  <button type="button" className="v3-botao" data-tipo="tinta" onClick={() => { const r = F.encaixarLote(cli, pecas, jan, lote.qtd); if (r.aviso) avisar(r.aviso, { ms: 6000 }); if (r.datas.length) setLote({ ...lote, datas: r.datas }); }}>Marcar {lote.qtd} {lote.qtd === 1 ? 'data' : 'datas'}</button>
                </>) : (<>
                  <small>{F.tituloDasMarcadas(lote.datas)}</small>
                  <div className="v3-cd-fichas">{lote.datas.map((iso) => <span key={iso} className="v3-ficha">{F.quando(iso)}<button type="button" aria-label={`Tirar ${F.quando(iso)}`} onClick={() => { const datas = lote.datas!.filter((x) => x !== iso); setLote(datas.length ? { ...lote, datas } : { ...lote, datas: null }); }}>×</button></span>)}</div>
                  <p className="v3-dm-nota">{F.NOTA_DO_LOTE}</p>
                  <span className="v3-fd-lote-pe"><button type="button" className="v3-ficha" onClick={() => setLote({ ...lote, datas: null })}>Limpar</button>
                    <button type="button" className="v3-botao" data-tipo="tinta" onClick={() => { abrirCadastro({ board: 'producao', client: cli.nome, format: F.formatoDoCadastro(lote.fmt), itens: F.itensDoLote(lote.datas!) }); setLote(null); }}>{F.botaoDoLote(lote.datas.length, lote.fmt)}</button></span>
                </>)}
              </div></Janela>)}
          </section>
        </>)}
      </aside>
      <AnimatePresence>{regraAberta && cli && <RegraDoFeed key={cli.nome} cli={cli} pode={podeEditar} aoFechar={() => setRegraAberta(false)} />}</AnimatePresence>
    </motion.div>
  );
}
