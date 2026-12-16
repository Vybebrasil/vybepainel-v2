// Minhas tarefas (desenho A do inventário hoje-minhas-tarefas.md §1.2): os números, a lista com filtros, busca e
// "Por status", a linha que abre no lugar, "De olho", clientes de olho e o guia do dia. As regras vêm de regras/fila.ts.
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { irPara } from '../../casca/rota';
import { useAprovacoes } from '../../dados/aprovacoes';
import { useRoteiros } from '../../dados/clientes';
import { Logo } from '../../pecas/Logo';
import { precisaDeBruto, rotuloDaEntrega, rotuloDoBriefing, rotuloDoBruto } from '../../regras/peca.ts';
import { usePecas, type Pessoa } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { useVerComo } from '../../dados/verComo';
import { chega, mola } from '../../motor/movimento';
import { Numero } from '../../pecas/Numero';
import { BrutoDaLinha } from '../../pecas/BrutoDaLinha';
import { useColunaDeArquivo } from '../../pecas/useColunaDeArquivo';
import { ETAPAS, bate, desatualizada, diaMes, etapaDe, grupoDaFolha, grupoDe, montarDia, motivoNoGuia, naOrdemDaFolha, quandoFazer, rankStatus, semFormato, semGrito, voltouComAjuste, type Entrada, type Filtro } from '../../regras/fila.ts';
import { filaDecidir } from '../../regras/portoes.ts';
import { pedirStatus } from '../../dados/acoes';
import { avisar } from '../../casca/avisos';
import { agenteDoGuia } from '../../regras/equipes.ts';
import { statusQueConclui } from '../../regras/portoes.ts';
import { abrirPeca } from '../peca/aberta';
import { Baralho } from './Baralho';
import { Consulta } from './Consulta';
import { DataDaLinha, DonoDaLinha, StatusDaLinha, useFluxos } from './Controles';
import { Semana } from './Semana';
import { acharPessoa, gravarPessoasDoDia, lerPessoasDoDia, pessoasDaFila } from './pessoaDoDia';

const FILTROS: { id: Filtro; nome: string; legenda: string; vazio: string }[] = [
  { id: 'hoje', nome: 'Hoje', legenda: 'Hoje, na ordem', vazio: 'Nada para hoje.' },
  { id: 'semana', nome: 'Semana', legenda: 'A semana, na ordem', vazio: 'Nada nesta semana.' },
  { id: 'todas', nome: 'Todas', legenda: 'Todas, na ordem', vazio: 'Nada aberto.' },
  { id: 'atrasadas', nome: 'Atrasadas', legenda: 'Atrasadas, da mais antiga', vazio: 'Nada atrasado.' },
  { id: 'feitas', nome: 'Feitas', legenda: 'Feitas na semana', vazio: 'Nada concluído nesta semana.' },
];
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const CHAVE_STATUS = 'vybe.hoje.todas'; // "Por status": '0' desliga; ligado por padrão (a mesma chave do sistema atual)

function Anel({ parte, total }: { parte: number; total: number }) {
  const r = 15, c = 2 * Math.PI * r, f = total > 0 ? Math.min(1, parte / total) : 0;
  return (
    <svg className="v3-anel" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r={r} fill="none" stroke="var(--d3-veu-forte)" strokeWidth="5" />
      <motion.circle cx="20" cy="20" r={r} fill="none" stroke="var(--cor, var(--d3-pronto))" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 20 20)"
        strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - f) }} transition={mola.calma} />
    </svg>
  );
}

// Os botões da linha aberta (botaoDeBriefingHtml, botaoDeMaterialBrutoHtml, botaoDeEntregaHtml e o Roteiro): cada um
// leva direto ao lugar na gaveta; o bruto e o roteiro com link abrem em outra aba.
function BotoesDaPeca({ d, roteiro }: { d: Entrada['d']; roteiro?: { link: string; titulo: string } }) {
  const bruto = d.material_bruto;
  return (<>
    <button type="button" className="v3-ficha" data-tom={d.tem_briefing === false ? 'ajuste' : undefined} title={d.tem_briefing === false ? 'Adicionar o briefing desta atividade' : 'Consultar o briefing desta atividade'} onClick={() => abrirPeca(d.id, 'briefing')}>{rotuloDoBriefing(d.tem_briefing)}</button>
    {precisaDeBruto(d.formato) && (bruto
      ? <a className="v3-ficha" href={bruto} target="_blank" rel="noopener" title="Abrir a pasta do material bruto">{rotuloDoBruto(bruto)} ↗</a>
      : <button type="button" className="v3-ficha" data-tom={bruto === '' ? 'ajuste' : undefined} title="Registrar o link do material bruto" onClick={() => abrirPeca(d.id, 'bruto')}>{rotuloDoBruto(bruto)}</button>)}
    <button type="button" className="v3-ficha" title={rotuloDaEntrega(d.status) === 'Prévia' ? 'Ver o material entregue' : 'Enviar arquivo ou colar o link'} onClick={() => abrirPeca(d.id, 'arquivos')}>{rotuloDaEntrega(d.status)}</button>
    {roteiro && <a className="v3-ficha" href={roteiro.link} target="_blank" rel="noopener" title={roteiro.titulo}>Roteiro ↗</a>}
  </>);
}

export default function MinhasTarefas({ ladoDoTopo, subDoTopo, desenho = 'hoje' }: { ladoDoTopo: HTMLElement | null; subDoTopo?: HTMLElement | null; desenho?: 'hoje' | 'folha' }) {
  const { estado } = useSessao();
  const sessao = estado.fase === 'dentro' ? estado.pessoa : null;
  // "Ver como": a fila é a da pessoa vista; somem o que é pessoal de quem olha (decidir, aprovações, WhatsApp, Dia de).
  const verComo = useVerComo(), vendo = Boolean(verComo && (sessao?.dono || sessao?.admin));
  const { pecas, pessoas, statusDe, quadroDe, pronto, erro, recarregar } = usePecas();
  const aprovacoes = useAprovacoes();
  const decidir = useMemo(() => (vendo ? [] : filaDecidir(aprovacoes.dados?.pecas || [], pecas)), [vendo, aprovacoes.dados, pecas]);
  const maisParada = Math.max(0, ...decidir.map((x) => x.a.horas || 0));
  const fluxos = useFluxos();
  const roteiros = useRoteiros();
  // Concluir (a bolinha): o status final do quadro da peça, pelos portões de sempre (acaoDoHoje 'concluir').
  const concluir = (d: Entrada['d']) => { const fim = statusQueConclui(statusDe[d.origem]); if (fim) pedirStatus(d, fim); else avisar('Não achei o status de concluída no quadro desta peça. Troque pelo status da linha.', { tipo: 'info', ms: 7000 }); };
  const dono = Boolean(sessao?.dono) && !vendo;
  const [escolha, setEscolha] = useState<string[]>(lerPessoasDoDia);
  const identificada = useMemo(() => (sessao ? acharPessoa(sessao.nome, pessoas) : null), [sessao, pessoas]);
  const doDia = useMemo(() => (vendo ? pessoas.filter((p) => p.id === verComo) : pessoasDaFila(escolha, identificada, dono, pessoas)), [vendo, verComo, escolha, identificada, dono, pessoas]);
  const definir = (ids: string[]) => { setEscolha(ids); gravarPessoasDoDia(ids); };

  const hoje = useHoje();

  const dia = useMemo(() => montarDia(pecas, doDia, hoje), [pecas, doDia, hoje]);
  const [filtro, setFiltro] = useState<Filtro>('hoje');
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState('');
  const [inteira, setInteira] = useState(false);
  const [porStatus, setPorStatus] = useState(() => { try { return localStorage.getItem(CHAVE_STATUS) !== '0'; } catch { return true; } });
  const trocarFiltro = (f: Filtro) => { setFiltro(f); setAberta(''); setInteira(false); };
  const alternarStatus = () => setPorStatus((v) => { try { localStorage.setItem(CHAVE_STATUS, v ? '0' : '1'); } catch { /* só nesta abertura */ } return !v; });

  // O corte da lista pela altura da janela (vybe-mundo.js:2246): 14, 11 ou 8 linhas; "+ N · mostrar" libera tudo.
  const [altura, setAltura] = useState(() => innerHeight);
  useEffect(() => { const f = () => setAltura(innerHeight); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const corte = (altura >= 1000 ? 4 : altura >= 760 ? 3 : 2) * 3 + 2;

  const base = dia.listas[filtro].filter((x) => bate(x, busca));
  const agrupar = porStatus && filtro !== 'feitas';
  const grupos = useMemo(() => {
    const m = new Map<string, Entrada[]>();
    for (const x of base) { const k = agrupar ? x.d.status || 'Sem status' : grupoDe(x, dia); const l = m.get(k); if (l) l.push(x); else m.set(k, [x]); }
    const lista = [...m.entries()].map(([nome, itens]) => ({ nome, itens }));
    return agrupar ? lista.sort((a, b) => rankStatus(a.nome) - rankStatus(b.nome)) : lista;
  }, [base, agrupar, dia]);
  const mostrarTudo = inteira || Boolean(busca);
  let sobra = mostrarTudo ? Infinity : corte;
  const visiveis = grupos.map((g) => { const itens = g.itens.slice(0, Math.max(0, sobra)); sobra -= itens.length; return { ...g, total: g.itens.length, itens }; }).filter((g) => g.itens.length);
  const escondidas = base.length - visiveis.reduce((n, g) => n + g.itens.length, 0);
  // O olhinho e o arquivo em cada linha à vista, na ordem da tela.
  const arquivo = useColunaDeArquivo((desenho === 'folha' ? base : visiveis.flatMap((g) => g.itens)).map((x) => x.d), { ordem: desenho === 'folha' ? () => [...document.querySelectorAll<HTMLElement>('.v3-fl-linha[data-peca]')].map((e) => e.dataset.peca!) : undefined });
  const naSemanaFora = filtro === 'hoje' ? dia.semana.filter((x) => !dia.listas.hoje.includes(x)).length : 0;
  const info = FILTROS.find((f) => f.id === filtro)!;
  const legenda = filtro === 'hoje' && dia.adiantar.length ? (dia.hojeP.length ? 'Hoje e as próximas, na ordem' : 'Nada para hoje · as próximas, para adiantar') : info.legenda;

  // Clientes de olho (vybe-mundo.js:1327): até 3 clientes da fila; mais atrasadas, depois mais "hoje", depois mais peças.
  const clientes = useMemo(() => {
    const m = new Map<string, { nome: string; atrasadas: number; hoje: number; total: number }>();
    for (const x of dia.naFila) {
      const c = m.get(x.d.cliente) || { nome: x.d.cliente, atrasadas: 0, hoje: 0, total: 0 };
      c.total++; if (dia.atrasadas.includes(x)) c.atrasadas++; if (dia.deHoje.includes(x)) c.hoje++; m.set(x.d.cliente, c);
    }
    return [...m.values()].filter((c) => c.nome).sort((a, b) => b.atrasadas - a.atrasadas || b.hoje - a.hoje || b.total - a.total).slice(0, 3);
  }, [dia]);

  const passos = dia.guia.slice(0, 3);
  const suas = doDia.length > 1 ? '' : 'suas ';
  const fraseGuia = !dia.abertas.length ? 'Fila limpa.'
    : dia.deHoje.length ? `${dia.deHoje.length} ${dia.deHoje.length === 1 ? `peça ${suas.replace('suas', 'sua')}vai` : `peças ${suas}vão`} ao ar hoje.`
    : dia.atrasadas.length ? `${plural(dia.atrasadas.length, `peça ${suas.replace('suas', 'sua')}atrasada`, `peças ${suas}atrasadas`)}.`
    : `Comece por ${semGrito(dia.guia[0].d.nome)}.`;
  const numeroGuia = /^\d+/.exec(fraseGuia)?.[0];

  const diaDe = dono && ladoDoTopo && doDia.length > 0 ? createPortal(
    <details className="v3-diade">
      <summary>Dia de {doDia.map((p) => (doDia.length > 1 && p.id === identificada?.id ? 'você' : p.nome.split(' ')[0])).join(', ')}</summary>
      <div className="v3-diade-caixa v3-folha">
        <b>Ver o dia de</b>
        <div className="v3-diade-fichas">
          {doDia.map((p) => <button key={p.id} type="button" className="v3-ficha" disabled={doDia.length === 1} onClick={() => definir(doDia.filter((q) => q.id !== p.id).map((q) => q.id))} aria-label={`Tirar ${p.nome}`}>{p.nome.split(' ')[0]} ×</button>)}
        </div>
        <select aria-label="Adicionar pessoa ao dia" value="" onChange={(e) => { if (e.target.value) definir([...doDia.map((p) => p.id), e.target.value]); }}>
          <option value="">+ Adicionar</option>
          {pessoas.filter((p) => !doDia.some((q) => q.id === p.id)).sort((a, b) => a.nome.localeCompare(b.nome)).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        {identificada && (doDia.length > 1 || doDia[0].id !== identificada.id) && <button type="button" className="v3-ficha" onClick={() => definir([])}>Só eu</button>}
      </div>
    </details>, ladoDoTopo) : !dono && !identificada && doDia.length > 0 && ladoDoTopo ? createPortal(
      <button type="button" className="v3-ficha v3-ficha-vidro" onClick={() => definir([])}>Dia de {doDia[0].nome.split(' ')[0]}</button>, ladoDoTopo) : null;

  if (!pronto) return erro
    ? <div className="v3-falha" role="alert">Não deu para ler as peças: {erro.message}<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>
    : <div className="v3-tf" aria-busy="true"><div className="v3-esqueleto" style={{ height: 96 }} /><div className="v3-esqueleto" style={{ height: 96 }} /><div className="v3-esqueleto" style={{ height: 320, gridColumn: '1 / -1' }} /></div>;

  // Sem fila: "De quem é este dia?" (uma escolha, guardada neste navegador).
  if (!doDia.length) return (
    <motion.div className="v3-borda-luz v3-acao v3-quem" variants={chega}>
      <div className="v3-borda-luz-dentro">
        <div className="v3-acao-texto"><small>VYBES · antes de começar</small><b>De quem é este dia?</b><span>Não achei sua fila pelo seu usuário. Escolha uma vez; fica guardado neste navegador.</span></div>
        <div className="v3-quem-lista">
          {pessoas.length ? [...pessoas].sort((a, b) => a.nome.localeCompare(b.nome)).map((p: Pessoa) => {
            const repetido = pessoas.filter((q) => q.nome.split(' ')[0] === p.nome.split(' ')[0]).length > 1;
            return <button key={p.id} type="button" className="v3-botao" data-tipo="claro" onClick={() => definir([p.id])}>{repetido ? p.nome.split(' ').slice(0, 2).join(' ') : p.nome.split(' ')[0]}</button>;
          }) : <span>Sem a lista da equipe.</span>}
        </div>
      </div>
    </motion.div>
  );

  // O SEGUNDO DESENHO (o módulo que abre pelo menu; vybe-mundo.js:2407): só a fila em uma folha, com colunas, e ao lado a
  // primeira da fila, o que voltou com ajuste, os compromissos e o WhatsApp.
  if (desenho === 'folha') {
    const varios = doDia.length > 1, agente = agenteDoGuia(doDia.map((p) => p.id));
    const ordenada = filtro === 'feitas' ? base : naOrdemDaFolha(base, dia.guia, hoje);
    const primeira = naOrdemDaFolha(dia.naFila, dia.guia, hoje)[0] || null;
    const voltaram = naOrdemDaFolha(dia.naFila, dia.guia, hoje).filter(voltouComAjuste);
    const porStatusB = agrupar ? [...ordenada.reduce((m, x) => { const k = (x.d.status || 'Sem status').trim() || 'Sem status'; (m.get(k) || m.set(k, []).get(k)!).push(x); return m; }, new Map<string, Entrada[]>()).entries()].sort((a, b) => rankStatus(a[0]) - rankStatus(b[0])) : null;
    const etapaDaPrimeira = primeira ? etapaDe(primeira.d) : 0;
    const linhaB = (x: Entrada, rot: [string, string] | null) => {
      const esta = aberta === x.d.id, feita = x.sit === 'concluida', n = etapaDe(x.d), cliente = (x.d.cliente || '').split(',')[0].trim();
      return (
        <motion.li key={x.d.id} layout="position" className="v3-tf-linha v3-fl-linha" data-peca={x.d.id} data-aberta={esta ? '' : undefined} data-feita={feita ? '' : undefined} transition={mola.assentar}>
          <div className="v3-fl-lin">
            <span className="v3-tf-quando" data-tom={rot?.[1] || undefined}>{rot?.[0] || ''}</span>
            <Logo nome={cliente} />
            <button type="button" className="v3-tf-nome" aria-expanded={esta} title={`${x.d.nome}${cliente ? ` · ${cliente}` : ''}`} onClick={() => setAberta(esta ? '' : x.d.id)}>
              {cliente ? <><b>{cliente}</b> · {x.d.formato ? `${x.d.formato}, ` : ''}{semFormato(x.d)}</> : <b>{x.d.formato ? `${x.d.formato}, ` : ''}{semFormato(x.d)}</b>}{varios && x.quem.length ? <em> · {x.quem.join(', ')}</em> : null}
            </button>
            <span className="v3-fl-trilha" role="img" aria-label={n >= 5 ? 'Publicada' : `Etapa de agora: ${ETAPAS[n]}`} title={`${n >= 5 ? 'Publicada' : `Etapa de agora: ${ETAPAS[n]}`} (pelo status da peça)`}>{ETAPAS.map((e, k) => <i key={e} data-ok={k < n ? '' : undefined} data-vez={k === n ? '' : undefined} />)}</span>
            <BrutoDaLinha d={x.d} />
            {arquivo.celula(x.d)}
            <StatusDaLinha d={x.d} catalogo={statusDe[x.d.origem]} fluxo={fluxos.dados?.fluxo?.boards?.[quadroDe[x.d.origem]]} somente={feita} />
            <span className="v3-tf-datas"><DataDaLinha d={x.d} campo="prazo" hoje={hoje} somente={feita} /><DataDaLinha d={x.d} campo="veiculacao" hoje={hoje} somente={feita} /></span>
            <DonoDaLinha d={x.d} pessoas={pessoas} somente={feita} />
          </div>
          <AnimatePresence initial={false}>
            {esta && (
              <motion.div key="mais" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={mola.assentar} style={{ overflow: 'hidden' }}>
                <div className="v3-tf-mais">
                  <ol className="v3-etapas" title="Pelo status da peça">{ETAPAS.map((e, k) => <li key={e} data-feita={k < n ? '' : undefined} data-agora={k === n ? '' : undefined}>{e}</li>)}</ol>
                  <p>{feita ? 'Concluída' : motivoNoGuia(x, hoje)}{!feita && desatualizada(x, hoje) ? ' · prazo desatualizado' : ''}</p>
                  <span className="v3-tf-mais-acoes">
                    <BotoesDaPeca d={x.d} roteiro={roteiros.get(x.d.id)} />
                    {!feita && <button type="button" className="v3-ficha" aria-label={`Marcar pronta: ${x.d.nome}`} onClick={() => concluir(x.d)}>Marcar pronta</button>}
                    {!feita && <button type="button" className="v3-ficha" onClick={(e) => e.currentTarget.closest('.v3-fl-linha')?.querySelector<HTMLElement>('.v3-tf-status')?.click()}>Passar bastão</button>}
                    <button type="button" className="v3-ficha" aria-pressed="true" onClick={() => abrirPeca(x.d.id)}>Abrir a peça</button>
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.li>
      );
    };
    let anterior = '';
    return (
      <div className="v3-fl">
        {diaDe}{arquivo.janela}
        {subDoTopo && createPortal(<> · {dia.hojeP.length} para hoje{dia.atrasadas.length ? `, ${plural(dia.atrasadas.length, 'atrasada', 'atrasadas')}` : ''}</>, subDoTopo)}
        {erro && <div className="v3-falha" role="alert">Não deu para atualizar: {erro.message} Mostrando a última leitura.<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>}
        <motion.section className="v3-folha v3-fl-folha" variants={chega} aria-label={varios ? 'Tarefas do dia' : 'Minhas tarefas'}>
          <div className="v3-fl-cab">
            <h2>Na ordem do dia<small>{varios ? `de ${doDia.length} pessoas, ` : ''}pela data do cliente</small></h2>
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" aria-label="Buscar nas minhas tarefas" />
            <div className="v3-seg v3-tf-filtros" role="radiogroup" aria-label="Filtrar a lista">
              {FILTROS.map((f) => (
                <button key={f.id} type="button" role="radio" aria-checked={filtro === f.id} aria-selected={filtro === f.id} data-alerta={f.id === 'atrasadas' && dia.contagens.atrasadas ? '' : undefined} onClick={() => trocarFiltro(f.id)}>
                  {filtro === f.id && <motion.span layoutId="fl-filtro" className="v3-seg-marca" transition={mola.deslizar} />}<span>{f.nome}<b className="v3-num">{dia.contagens[f.id]}</b></span>
                </button>))}
            </div>
            <button type="button" className="v3-ficha" role="switch" aria-checked={porStatus} aria-pressed={porStatus} title="Agrupar a lista por status" onClick={alternarStatus}>Por status</button>
          </div>
          <div className="v3-fl-cols" aria-hidden="true"><span /><span /><span>Cliente e peça</span><span>Briefing até publicar</span><span>Bruto</span><span>Arquivo</span><span>Status</span><span>Prazo · veic.</span><span>Quem</span></div>
          <div className="v3-fl-lista" aria-label="Minha fila">
            {!ordenada.length ? <div className="v3-vazio"><b>{busca ? 'Nada com esse texto neste filtro.' : info.vazio}</b>{!busca && <span>{filtro === 'hoje' && dia.semana.length ? 'O que vem na semana está em Semana.' : 'Quando uma peça entrar na sua fila, ela aparece aqui na ordem do dia.'}</span>}</div>
              : porStatusB ? porStatusB.map(([st, l]) => <section key={st} className="v3-tf-grupo"><h3 style={cor(l[0].d.status_color)}><i aria-hidden="true" />{st}<span className="v3-num">{l.length}</span></h3><ul>{l.map((x) => linhaB(x, null))}</ul></section>)
              : <ul>{ordenada.map((x) => { const r: [string, string] = x === primeira && !busca ? ['Agora', 'perigo'] : grupoDaFolha(x, hoje), rep = r[0] === anterior; anterior = r[0]; return linhaB(x, rep ? null : r); })}</ul>}
          </div>
          <div className="v3-fl-pe">
            <span>De olho</span>
            <button type="button" onClick={() => trocarFiltro('hoje')}><b className="v3-num">{dia.hojeP.length}</b>para hoje</button>
            <button type="button" data-tom={dia.atrasadas.length ? 'perigo' : undefined} onClick={() => trocarFiltro('atrasadas')}><b className="v3-num">{dia.atrasadas.length}</b>{dia.atrasadas.length === 1 ? 'atrasada' : 'atrasadas'}</button>
            <button type="button" data-tom={dia.feitas.length ? 'pronto' : undefined} onClick={() => trocarFiltro('feitas')}><b className="v3-num">{dia.feitas.length}</b>{dia.feitas.length === 1 ? 'feita na semana' : 'feitas na semana'}</button>
            <button type="button" onClick={() => trocarFiltro('todas')}><b className="v3-num">{dia.naFila.length}</b>{dia.naFila.length === 1 ? 'aberta' : 'abertas'}</button>
            <button type="button" className="v3-ficha" title="Abrir as Demandas, fora da sua fila" onClick={() => irPara('demandas')}>todas as demandas</button>
          </div>
        </motion.section>
        <motion.aside className="v3-fl-lado" variants={chega} aria-label="Consulta">
          <div className="v3-borda-luz v3-acao">
            <div className="v3-borda-luz-dentro v3-guia">
              <small>{agente} · {primeira ? (varios ? 'a primeira do dia' : 'a sua primeira agora') : 'guia do dia'}</small>
              {primeira ? (<>
                <div className="v3-guia-frase"><b>{primeira.d.formato || 'Peça'}{primeira.d.cliente ? ` de ${primeira.d.cliente.split(',')[0].trim()}` : ''}, {semFormato(primeira.d)}</b></div>
                <p className="v3-fl-apoio">{motivoNoGuia(primeira, hoje)}. {etapaDaPrimeira >= 5 ? 'Já publicada.' : `Etapa de agora: ${ETAPAS[etapaDaPrimeira].toLowerCase()}.`}</p>
                <span className="v3-fl-botoes"><motion.button type="button" className="v3-botao" data-tipo="claro" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => abrirPeca(primeira.d.id)}>Abrir a peça</motion.button><button type="button" className="v3-botao" onClick={() => concluir(primeira.d)}>Marcar pronta</button></span>
              </>) : (<>
                <div className="v3-guia-frase"><b>Fila limpa.</b></div>
                <p className="v3-fl-apoio">{dia.feitas.length ? `${plural(dia.feitas.length, 'feita', 'feitas')} nesta semana.` : 'Nada aberto na sua fila agora.'}</p>
                <span className="v3-fl-botoes">{dia.feitas.length ? <button type="button" className="v3-botao" data-tipo="claro" onClick={() => trocarFiltro('feitas')}>Ver as feitas</button> : <button type="button" className="v3-botao" data-tipo="claro" onClick={() => irPara('demandas')}>Todas as demandas</button>}</span>
              </>)}
            </div>
          </div>
          <section className="v3-folha v3-cq-bloco" aria-label="Voltaram para você">
            <header><h2>{varios ? 'Voltaram com ajuste' : 'Voltaram para você'}</h2><span className="v3-cq-aux">{voltaram.length ? plural(voltaram.length, 'alteração', 'alterações') : ''}</span></header>
            {voltaram.length ? voltaram.slice(0, 2).map((x) => <button key={x.d.id} type="button" className="v3-cq-item" title={`${x.d.nome} · ${x.d.status}`} onClick={() => abrirPeca(x.d.id)}><span>{x.d.cliente ? <><b>{x.d.cliente.split(',')[0].trim()}</b> · </> : null}{semFormato(x.d)}</span><small>›</small></button>) : <p className="v3-cq-estado">Nada voltou com ajuste.</p>}
            {voltaram.length > 2 && <button type="button" className="v3-cq-item" onClick={() => trocarFiltro('todas')}><span>+ {voltaram.length - 2}</span></button>}
          </section>
          <Consulta so="compromissos-e-whatsapp" hoje={hoje} nome={doDia[0]?.nome || sessao?.nome || ''} time={pessoas.map((p) => p.nome)} minis={{ hoje: dia.hojeP.length, amanha: dia.amanha.length, semana: dia.semana.length }} aoFiltrar={trocarFiltro} aprovacoes={aprovacoes} semPessoais={vendo} />
          <section className="v3-folha v3-cq-bloco" aria-label="A ordem"><header><h2>A ordem</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('agentes')}><span><b>Como o VYBES montou esta ordem</b></span><small>›</small></button></section>
        </motion.aside>
      </div>
    );
  }

  return (
    <div className="v3-tf">
      {diaDe}
      {erro && <div className="v3-falha" role="alert">Não deu para atualizar: {erro.message} Mostrando a última leitura.<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>}

      <motion.div className="v3-nums" variants={chega}>
        <div className="v3-num-cartao v3-folha" style={cor('var(--d3-info)')}>
          <small>Para hoje</small>
          <b><Numero valor={dia.deHoje.length} /><em> · {plural(dia.feitasHoje, 'feita', 'feitas')}</em></b>
          <span>{dia.amanha.length} amanhã</span>
          <Anel parte={dia.feitasHoje} total={dia.deHoje.length + dia.feitasHoje} />
        </div>
        <motion.button type="button" className="v3-num-cartao v3-folha" style={cor('var(--d3-perigo)')} data-alerta={dia.atrasadas.length ? '' : undefined} whileTap={{ scale: 0.98 }} transition={mola.toque} onClick={() => trocarFiltro('atrasadas')}>
          <small>Atrasadas</small>
          <b><Numero valor={dia.atrasadas.length} /></b>
          <span>{dia.atrasadas.length ? (dia.maisAntiga ? `a mais antiga · ${diaMes(dia.maisAntiga)}` : 'sem data') : 'nada atrasado'}</span>
        </motion.button>
        <motion.button type="button" className="v3-num-cartao v3-folha" style={cor('var(--d3-pronto)')} whileTap={{ scale: 0.98 }} transition={mola.toque} onClick={() => trocarFiltro('feitas')}>
          <small>Feitas na semana</small>
          <b><Numero valor={dia.feitas.length} /><em> / {dia.daSemana}</em></b>
          <span>só Finalizado conta como feita</span>
          <Anel parte={dia.feitas.length} total={dia.daSemana} />
        </motion.button>
        {!vendo && <motion.button type="button" className="v3-num-cartao v3-folha" style={cor('var(--d3-agente-texto)')} whileTap={{ scale: 0.98 }} transition={mola.toque} onClick={() => irPara('conteudo')}>
          <small>Para você decidir</small>
          <b>{aprovacoes.dados ? <Numero valor={decidir.length} /> : '—'}</b>
          <span>{aprovacoes.erro && !aprovacoes.dados ? 'não consegui ler as aprovações' : !aprovacoes.dados ? 'lendo as aprovações' : !decidir.length ? 'nada esperando' : maisParada < 1 ? 'chegou agora' : `a mais antiga · ${maisParada < 48 ? `${Math.round(maisParada)} h` : `${Math.round(maisParada / 24)} d`}`}</span>
        </motion.button>}
      </motion.div>

      <motion.div className="v3-folha v3-tf-lista" variants={chega}>
        <div className="v3-tf-cab">
          <h2>{doDia.length > 1 ? 'Tarefas do dia' : 'Minhas tarefas'}<small>{legenda.toLowerCase()}{agrupar ? ' · por status' : ''}</small></h2>
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nas minhas tarefas" aria-label="Buscar nas minhas tarefas" />
          <button type="button" className="v3-ficha" aria-pressed={porStatus} onClick={alternarStatus}>Por status</button>
        </div>
        <div className="v3-seg v3-tf-filtros" role="tablist" aria-label="Filtro da fila">
          {FILTROS.map((f) => (
            <button key={f.id} type="button" role="tab" aria-selected={filtro === f.id} data-alerta={f.id === 'atrasadas' && dia.contagens.atrasadas ? '' : undefined} onClick={() => trocarFiltro(f.id)}>
              {filtro === f.id && <motion.span layoutId="tf-filtro" className="v3-seg-marca" transition={mola.deslizar} />}
              <span>{f.nome}<b className="v3-num">{dia.contagens[f.id]}</b></span>
            </button>
          ))}
        </div>
        <div className="v3-tf-corpo" role="tabpanel">
          {!base.length ? (
            <div className="v3-vazio"><b>{busca ? 'Nada com esse texto neste filtro.' : info.vazio}</b>{!busca && <span>Quando uma peça entrar na sua fila, ela aparece aqui na ordem do dia.</span>}</div>
          ) : (
            <LayoutGroup>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={filtro + (agrupar ? 's' : 'd')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={mola.assentar}>
                  {visiveis.map((g) => (
                    <section key={g.nome} className="v3-tf-grupo">
                      <h3 style={cor(agrupar ? g.itens[0].d.status_color : undefined)}>{agrupar && <i aria-hidden="true" />}{g.nome}<span className="v3-num">{g.total}</span></h3>
                      <ul>
                        {g.itens.map((x, i) => {
                          const esta = aberta === x.d.id, feita = x.sit === 'concluida', q = quandoFazer(x, hoje);
                          const rep = i === 0 || quandoFazer(g.itens[i - 1], hoje) !== q, etapa = etapaDe(x.d);
                          return (
                            <motion.li key={x.d.id} layout="position" className="v3-tf-linha" data-aberta={esta ? '' : undefined} data-feita={feita ? '' : undefined} transition={mola.assentar}>
                              <div className="v3-tf-linha-botao">
                                <span className="v3-tf-quando" data-q={q}>{rep ? q : ''}</span>
                                <button type="button" className="v3-tf-bolinha" disabled={feita} data-ok={feita ? '' : undefined} aria-label={`Concluir: ${x.d.nome}`} title={feita ? 'Concluída' : 'Concluir'} onClick={() => concluir(x.d)} />
                                <Logo nome={x.d.cliente} />
                                <button type="button" className="v3-tf-nome" aria-expanded={esta} onClick={() => setAberta(esta ? '' : x.d.id)}><b>{x.d.cliente || 'Sem cliente'}</b> · {semGrito(x.d.nome)}{doDia.length > 1 && x.quem.length ? <em> · {x.quem.join(', ')}</em> : null}</button>
                                <BrutoDaLinha d={x.d} />
                                {arquivo.celula(x.d)}
                                <StatusDaLinha d={x.d} catalogo={statusDe[x.d.origem]} fluxo={fluxos.dados?.fluxo?.boards?.[quadroDe[x.d.origem]]} somente={feita} />
                                <span className="v3-tf-datas"><DataDaLinha d={x.d} campo="prazo" hoje={hoje} somente={feita} /><DataDaLinha d={x.d} campo="veiculacao" hoje={hoje} somente={feita} /></span>
                                <DonoDaLinha d={x.d} pessoas={pessoas} somente={feita} />
                                <button type="button" className="v3-tf-seta" aria-label={esta ? 'Fechar a linha' : 'Abrir a linha'} aria-expanded={esta} onClick={() => setAberta(esta ? '' : x.d.id)}>›</button>
                              </div>
                              <AnimatePresence initial={false}>
                                {esta && (
                                  <motion.div key="mais" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={mola.assentar} style={{ overflow: 'hidden' }}>
                                    <div className="v3-tf-mais">
                                      <ol className="v3-etapas" title="Pelo status da peça" aria-label={`Etapa de agora: ${etapa >= 5 ? 'tudo feito' : ETAPAS[etapa]}`}>
                                        {ETAPAS.map((e, k) => <li key={e} data-feita={k < etapa ? '' : undefined} data-agora={k === etapa ? '' : undefined}>{e}</li>)}
                                      </ol>
                                      <p>{feita ? 'Concluída' : motivoNoGuia(x, hoje)}{!feita && desatualizada(x, hoje) ? ' · prazo desatualizado' : ''}{x.d.grupo ? ` · ${x.d.grupo}` : ''}{x.d.formato ? ` · ${x.d.formato}` : ''}</p>
                                      <span className="v3-tf-mais-acoes">
                                        <BotoesDaPeca d={x.d} roteiro={roteiros.get(x.d.id)} />
                                        {!feita && <button type="button" className="v3-ficha" onClick={(e) => e.currentTarget.closest('.v3-tf-linha')?.querySelector<HTMLElement>('.v3-tf-status')?.click()}>Passar bastão</button>}
                                        <button type="button" className="v3-ficha" aria-pressed="true" onClick={() => abrirPeca(x.d.id)}>Abrir</button>
                                      </span>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </motion.li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </motion.div>
              </AnimatePresence>
            </LayoutGroup>
          )}
        </div>
        <div className="v3-tf-pe">
          {escondidas > 0 && <button type="button" className="v3-ficha" onClick={() => setInteira(true)}>+ {escondidas} · mostrar</button>}
          {!escondidas && naSemanaFora > 0 && <button type="button" className="v3-ficha" onClick={() => trocarFiltro('semana')}>+ {naSemanaFora} na semana · mostrar</button>}
          <span className="v3-tf-deolho">
            {dia.atrasadas.length > 0 && <button type="button" className="v3-ficha" data-tom="perigo" onClick={() => trocarFiltro('atrasadas')}>{plural(dia.atrasadas.length, 'atrasada', 'atrasadas')}</button>}
            {dia.amanha.length > 0 && <button type="button" className="v3-ficha" onClick={() => trocarFiltro('semana')}>{plural(dia.amanha.length, 'vence amanhã', 'vencem amanhã')}</button>}
            {dia.desatualizadas.length > 0 && <span className="v3-ficha" data-tom="ajuste" title="O prazo interno já passou, mas a veiculação ainda vem. A fila segue a veiculação; atualize o prazo.">{plural(dia.desatualizadas.length, 'prazo desatualizado', 'prazos desatualizados')}</span>}
          </span>
          <button type="button" className="v3-ficha" onClick={() => irPara('demandas')}>todas as demandas</button>
        </div>
      </motion.div>

      <motion.div className="v3-tf-direita" variants={chega}>
      <aside className="v3-tf-lado">
        <div className="v3-borda-luz v3-acao">
          {decidir.length > 0 ? <Baralho fila={decidir} statusDe={statusDe} quadroDe={quadroDe} hoje={hoje} /> : (
          <div className="v3-borda-luz-dentro v3-guia">
            <small>{agenteDoGuia(doDia.map((p) => p.id))} · guia do dia</small>
            <div className="v3-guia-frase">{numeroGuia && <b className="v3-guia-num"><Numero valor={Number(numeroGuia)} /></b>}<b>{numeroGuia ? fraseGuia.slice(numeroGuia.length).trim() : fraseGuia}</b></div>
            {passos.length > 0 && (
              <ol aria-label="Na ordem">
                {passos.map((x, i) => <li key={x.d.id}><button type="button" title={motivoNoGuia(x, hoje)} onClick={() => abrirPeca(x.d.id)}><i>{i + 1}</i><span>{semGrito(x.d.nome)} · {x.d.cliente}</span></button></li>)}
              </ol>
            )}
            {passos.length > 0 && <motion.button type="button" className="v3-botao" data-tipo="claro" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => abrirPeca(passos[0].d.id)}>Começar</motion.button>}
          </div>)}
        </div>
        <Semana todas={pecas} daFila={[...dia.fila, ...dia.feitas].map((x) => x.d)} hoje={hoje} dono={dono} variasPessoas={doDia.length > 1} />
        <div className="v3-folha v3-cli">
          <div className="v3-cli-cab"><h2>Clientes de olho</h2><button type="button" className="v3-ficha" onClick={() => { setBusca(''); trocarFiltro('todas'); }}>ver todas</button></div>
          {clientes.length ? clientes.map((c) => (
            <button key={c.nome} type="button" className="v3-cli-linha" onClick={() => { setBusca(c.nome); setFiltro('todas'); setAberta(''); }}>
              <Logo nome={c.nome} />
              <span><b>{c.nome}</b><small>{c.atrasadas || c.hoje ? [c.atrasadas && plural(c.atrasadas, 'atrasada', 'atrasadas'), c.hoje && `${c.hoje} hoje`].filter(Boolean).join(' · ') : plural(c.total, 'peça aberta', 'peças abertas')}</small></span>
              <em data-tom={c.atrasadas ? 'perigo' : c.hoje ? 'ajuste' : 'pronto'}>{c.atrasadas ? 'em atraso' : c.hoje ? 'vai ao ar hoje' : 'em dia'}</em>
            </button>
          )) : <div className="v3-vazio"><span>Nenhum cliente na sua fila agora.</span></div>}
        </div>
      </aside>
      <Consulta hoje={hoje} nome={doDia[0]?.nome || sessao?.nome || ''} time={pessoas.map((p) => p.nome)} minis={{ hoje: dia.hojeP.length, amanha: dia.amanha.length, semana: dia.semana.length }} aoFiltrar={trocarFiltro} aprovacoes={aprovacoes} semPessoais={vendo} />
      </motion.div>
      {arquivo.janela}
    </div>
  );
}
