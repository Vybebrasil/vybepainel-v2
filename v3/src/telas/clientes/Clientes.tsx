// GESTÃO DE CLIENTES (rota `clientes`; inventário v3/inventario/clientes-gestao.md): a lista (a linha abre no lugar) e os
// cartões, com a nota de saúde, o que está em aberto, a reunião e o cadastro de cada cliente; ao lado, o que o Mateus
// pede, a carteira e os heads. As contas estão em regras/clientes.ts e a nota em regras/saude.ts (o motor oficial).
// Quem administra edita a reunião, o plano, o segmento, o Drive e a situação, um a um ou em lote.
import { motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirCadastro } from '../../casca/criarEstado';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega, mola } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Filtro } from '../../pecas/Filtro';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import * as C from '../../regras/clientes.ts';
import { saudeDaCarteira, type Carteira } from '../../regras/saude.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import { Cadastro } from './Cadastro';
import { CerebroTela } from './CerebroTela';
import { Ficha } from './Ficha';
import { abrirFicha as abrirAFicha, useFichaAberta } from './fichaAberta';
import './clientes.css';

const CAMINHO = '/api/painel?area=clientes';
type Resposta = { ok: boolean; clientes?: number; ja_existia?: boolean; reativado?: boolean };
const gravar = (corpo: Record<string, unknown>, caminho = CAMINHO) => pedir<Resposta>(caminho, { method: 'POST', body: JSON.stringify(corpo) });
type Vista = 'lista' | 'fichas' | 'cerebro';
type Extras = { plano: boolean; segmento: boolean; pedidos: boolean; status: boolean; drive: boolean; marcar: boolean };
const EXTRAS: [keyof Extras, string][] = [['plano', 'Plano'], ['segmento', 'Segmento'], ['pedidos', 'Pedidos em aberto'], ['status', 'Status (ativo ou inativo)'], ['drive', 'Drive'], ['marcar', 'Selecionar vários (ações em lote)']];
const SEM_EXTRAS: Extras = { plano: false, segmento: false, pedidos: false, status: false, drive: false, marcar: false };
const lerVista = (): Vista => { try { const v = localStorage.getItem('vybe_clientes_visao'); return v === 'fichas' ? 'fichas' : v === 'sinapses' ? 'cerebro' : 'lista'; } catch { return 'lista'; } };
const lerExtras = (): Extras => { try { return { ...SEM_EXTRAS, ...JSON.parse(localStorage.getItem('vybe_clientes_colunas_v2') || '{}') }; } catch { return SEM_EXTRAS; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem memória local */ } };
const COLUNAS: [C.Coluna, string, string][] = [['cliente', 'Cliente', ''], ['head', 'Head', ''], ['saude', 'Saúde', 'Nota de 0 a 100 da Saúde da carteira'], ['abertos', 'Em aberto', ''], ['reuniao', 'Reunião', 'Próxima reunião marcada'], ['cadastro', 'Cadastro', 'Itens essenciais do cadastro preenchidos']];

export default function Clientes() {
  const { estado } = useSessao(), admin = estado.fase === 'dentro' && Boolean(estado.pessoa.admin), dono = estado.fase === 'dentro' && Boolean(estado.pessoa.dono), hoje = useHoje();
  const consulta = useConsulta<C.Dados>(CAMINHO, { validade: 10 * 60_000 }), carteira = useConsulta<Carteira>('/api/painel?area=carteira', { validade: 2 * 60_000 }).dados;
  const { pecas, pronto } = usePecas(), d = consulta.dados;
  const [vista, setVista] = useState<Vista>(lerVista), [extras, setExtras] = useState<Extras>(lerExtras), [f, setF] = useState<C.Filtro>(C.FILTRO_INICIAL), [ordem, setOrdem] = useState<C.Ordem>(C.ORDEM_INICIAL);
  const [abertas, setAbertas] = useState<Set<string>>(new Set()), [marcados, setMarcados] = useState<Set<string>>(new Set()), [editando, setEditando] = useState(''), [segmentoDe, setSegmentoDe] = useState(''), [cad, setCad] = useState<{ nome: string; secao?: string } | null>(null), [indo, setIndo] = useState('');
  const saude = useMemo(() => saudeDaCarteira(pecas, d?.clientes || [], carteira, hoje), [pecas, d, carteira, hoje]);
  const Q = useMemo(() => (d ? C.montar(d, pecas, saude.notas, saude.resumo, hoje) : null), [d, pecas, saude, hoje]);
  const lista = useMemo(() => (Q ? C.ordenar(C.visiveis(Q, f), vista === 'fichas' ? C.ORDEM_INICIAL : ordem) : []), [Q, f, ordem, vista]);
  useEffect(() => { guardar('vybe_clientes_visao', vista === 'fichas' ? 'fichas' : vista === 'cerebro' ? 'sinapses' : 'tabela'); }, [vista]);
  useEffect(() => { guardar('vybe_clientes_colunas_v2', JSON.stringify(extras)); if (!extras.marcar) setMarcados(new Set()); }, [extras]);
  const recarregar = consulta.recarregar;
  const fazer = async (corpo: Record<string, unknown>, aviso: string | ((r: Resposta) => string), caminho?: string) => { try { const r = await gravar(corpo, caminho); avisar(typeof aviso === 'function' ? aviso(r) : aviso, { ms: 5000 }); recarregar(); return r; } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); return null; } };
  const focar = (foco: C.Foco) => setF((x) => ({ ...x, foco: x.foco === foco ? '' : foco }));
  const limpar = () => setF(C.FILTRO_INICIAL);
  const podeEditar = (l: C.Linha) => { if (!admin) { avisar(C.AVISO.soAdmin, { tipo: 'info' }); return false; } if (!l.id) { avisar(C.AVISO.semFicha, { tipo: 'info', ms: 5000 }); return false; } return true; };
  const aberta = useFichaAberta(), abrirFicha = (l: C.Linha) => abrirAFicha(l.nome);
  const trocarSituacao = async (l: C.Linha) => {
    if (!admin) return;
    if (l.situacao === 'sem') { void cadastrar(l); return; }
    if (l.situacao === 'ativos') { if ((await perguntar({ titulo: `Tirar "${l.nome}" do painel?`, texto: 'O histórico continua guardado; ele só deixa de aparecer nas telas e não recebe conteúdo novo.', confirmar: 'Tirar do painel', perigo: true })) === null) return; void fazer(C.CORPO.desativar(l.id), C.AVISO.fora); return; }
    if ((await perguntar({ titulo: `Voltar "${l.nome}" ao painel?`, texto: 'Volta para os ativos: listas, metas e saúde da carteira.', confirmar: 'Reativar' })) === null) return;
    void fazer(C.CORPO.reativar(l), C.AVISO.volta);
  };
  const cadastrar = async (l: C.Linha) => {
    if (!admin) { avisar('Só quem administra cria cliente.', { tipo: 'info' }); return; }
    if ((await perguntar({ titulo: `Criar a ficha de "${l.nome}"?`, texto: 'Ele sai de "Só na operação" e passa a contar como cliente ativo.', confirmar: 'Criar ficha' })) === null) return;
    if (await fazer(C.CORPO.criar(l.nome), `${C.AVISO.entrou(l.nome)} Complete a ficha agora.`)) setCad({ nome: l.nome });
  };
  const gravarCampo = async (l: C.Linha, campo: 'proxima_reuniao' | 'plano', valor: string, antes: string) => { setEditando(''); if (valor === antes || (campo === 'proxima_reuniao' && !valor)) return; await fazer(C.CORPO.ficha(l.id, { [campo]: valor }), C.AVISO.atualizado); };
  const gravarDrive = async (l: C.Linha, valor: string) => { setEditando(''); const v = valor.trim(), antes = String(l.acesso?.drive || ''); if (v === antes) return; if (v && !C.linkValido(v)) { avisar(C.AVISO.enderecoRuim, { tipo: 'erro', ms: 5000 }); return; }
    await fazer(l.acesso ? { id: l.acesso.id, pasta_drive: v } : { cliente: l.id, pasta_drive: v }, C.AVISO.endereco, '/api/painel?area=acessos'); };
  const rodarLote = async (x: ReturnType<typeof C.lote>[number]) => {
    if ((await perguntar({ titulo: x.titulo, texto: x.apoio, confirmar: x.verbo, perigo: 'perigo' in x && Boolean(x.perigo) })) === null) return;
    let ok = 0; const falhas: string[] = [];
    for (const [k, l] of x.alvo.entries()) { setIndo(`${k + 1} de ${x.alvo.length}`); try { await gravar(C.corpoDoLote(x.acao, l)); ok += 1; } catch { falhas.push(l.nome); } }
    setIndo(''); setMarcados(new Set()); avisar(C.fimDoLote(ok, falhas), { tipo: falhas.length ? 'info' : undefined, ms: 7000 }); recarregar();
  };

  if (!d || !Q) return (
    <section className="v3-fo v3-cl" aria-label="Clientes"><header className="v3-hoje-topo"><div><h1>Clientes</h1><small>{consulta.erro ? 'não deu para abrir' : 'carregando o cadastro'}</small></div></header>
      <div className="v3-folha v3-fo-estado">{consulta.erro ? <div className="v3-falha" role="alert">Cadastro indisponível: {consulta.erro.message}<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div> : <p className="v3-cq-estado" role="status">Carregando o cadastro: heads, planos, segmentos e acessos</p>}</div></section>);

  const L = C.laranja(Q, f), [carteiraForte, carteiraApoio] = C.aCarteira(Q), media = Q.resumo?.media ?? C.mediaDe(Q.linhas.filter((l) => l.situacao === 'ativos')), ligados = C.filtrosLigados(f, Q), segmentos = C.opcoesDeSegmento(Q.linhas);
  const daLista = lista.filter((l) => marcados.has(l.nome)), marcadosTodos = Q.linhas.filter((l) => marcados.has(l.nome)), comMarca = admin && extras.marcar && vista === 'lista';
  const daFicha = aberta.nome ? Q.linhas.find((l) => l.nome === aberta.nome) || null : null;
  const semOperacao = Q.linhas.filter((l) => l.situacao === 'sem').length;
  const Nota = ({ l }: { l: C.Linha }) => (l.nota ? <span className="v3-cl-nota" data-tom={C.tomDaNota(l)} title={`Nota ${l.nota.score} de 100`}><b className="v3-num">{l.nota.score}</b><i style={{ ['--v' as string]: `${l.nota.score}%` }} /></span> : <span className="v3-cl-nota" data-tom="cinza">—</span>);
  const Situacao = ({ l }: { l: C.Linha }) => (admin ? <button type="button" className="v3-selo v3-cl-sit" data-sit={l.situacao} title={l.situacao === 'sem' ? 'Clique para cadastrar e deixar ativo' : 'Clique para trocar'} onClick={(e) => { e.stopPropagation(); void trocarSituacao(l); }}>{C.NOME_DA_SITUACAO[l.situacao]}</button> : <span className="v3-selo v3-cl-sit" data-sit={l.situacao}>{C.NOME_DA_SITUACAO[l.situacao]}</span>);
  const Heads = ({ l }: { l: C.Linha }) => (l.heads.length ? <span className="v3-cl-head" title={l.heads.join(', ')}><i aria-hidden="true">{C.iniciais(l.heads[0])}</i>{l.heads.map(C.primeiroNome).join(', ')}</span> : <span data-tom="cinza">sem head</span>);
  const Campo = ({ l, campo, valor, tipo }: { l: C.Linha; campo: 'proxima_reuniao' | 'plano' | 'drive'; valor: string; tipo: string }) => (
    <input className="v3-cl-campo" type={tipo} defaultValue={valor} autoFocus aria-label={campo === 'proxima_reuniao' ? `Próxima reunião de ${l.nome}` : campo === 'plano' ? `Plano de ${l.nome}` : `Pasta do Drive de ${l.nome}`} placeholder={campo === 'drive' ? 'https://...' : undefined} onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setEditando(''); } }} onBlur={(e) => { if (editando !== `${campo}:${l.nome}`) return; void (campo === 'drive' ? gravarDrive(l, e.currentTarget.value) : gravarCampo(l, campo, e.currentTarget.value.trim(), valor)); }} />);
  const editar = (l: C.Linha, campo: string) => (e: { stopPropagation: () => void }) => { e.stopPropagation(); if (podeEditar(l)) setEditando(`${campo}:${l.nome}`); };

  return (
    <motion.section className="v3-fo v3-cl" variants={cascata()} initial="fora" animate="dentro" aria-label="Clientes" data-vista={vista} data-ficha={daFicha ? aberta.aba : undefined} data-extras={Object.values(extras).some(Boolean) || undefined}>
      {daFicha ? <Ficha l={daFicha} d={d} pecas={pecas} hoje={hoje} admin={admin} dono={dono} aba={aberta.aba} carteira={carteira as never} fazer={fazer} recarregar={recarregar} aoSegmento={() => setSegmentoDe(daFicha.nome)} aoSituacao={() => void trocarSituacao(daFicha)} aoCadastrar={() => void cadastrar(daFicha)} aoEditar={(secao) => setCad({ nome: daFicha.nome, secao })} /> : (<>
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div><h1>Clientes</h1><small>{vista === 'cerebro' ? 'cérebro do VYBES · conhecimento, contexto e atividade de cada conta' : C.frase(Q)}</small></div>
        <div className="v3-hoje-topo-lado">
          <div className="v3-seg v3-im-seg" role="radiogroup" aria-label="Como ver os clientes">{(['lista', 'fichas', 'cerebro'] as Vista[]).map((id) => <button key={id} type="button" role="radio" aria-checked={vista === id} aria-pressed={vista === id} title={id === 'cerebro' ? 'Cérebro VYBES' : undefined} onClick={() => setVista(id)}>{vista === id && <motion.span layoutId="cl-vista" className="v3-seg-marca" transition={mola.deslizar} />}<span>{id === 'lista' ? 'Lista' : id === 'fichas' ? 'Fichas' : 'Cérebro'}</span></button>)}</div>
          {vista !== 'cerebro' && <input type="search" className="v3-fo-busca" placeholder="Buscar cliente" aria-label="Buscar cliente" value={f.busca} onChange={(e) => setF((x) => ({ ...x, busca: e.target.value }))} />}
          {admin && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setCad({ nome: '' })}>Novo cliente</button>}
        </div>
      </motion.header>

      {vista === 'cerebro' ? <CerebroTela Q={Q} d={d} pecas={pecas} hoje={hoje} /> : (<>
      <motion.section className="v3-folha v3-cl-folha" variants={chega} aria-label="Clientes">
        <div className="v3-fl-cab"><h2>{C.cabeca(lista.length, f, vista, ordem)}</h2>
          <div className="v3-fo-fichas">
            {(['ativos', 'inativos'] as C.Situacao[]).map((s) => <button key={s} type="button" className="v3-ficha" role="switch" aria-checked={f.situacao === s} title={`Mostrar só os ${s}`} onClick={() => setF((x) => ({ ...x, situacao: x.situacao === s ? '' : s }))}>{s === 'ativos' ? 'Ativos' : 'Inativos'} <b className="v3-num">{C.contagem(Q, f, s)}</b></button>)}
            <Filtro nome="Carteira" valor={f.carteira == null ? '' : C.NOME_DA_CARTEIRA[f.carteira]} vazio="todas" largura={230} dica="Filtrar por carteira">{(fechar) => (<><button type="button" className="v3-popover-item" aria-current={f.carteira == null} onClick={() => { setF((x) => ({ ...x, carteira: null })); fechar(); }}>Todas as carteiras</button>
              {C.opcoesDeCarteira(Q, f).map((o) => <button key={o.id} type="button" className="v3-popover-item" aria-current={f.carteira === o.id} onClick={() => { setF((x) => ({ ...x, carteira: o.id })); fechar(); }}>{o.nome} ({o.n})<em>{f.carteira === o.id ? '✓' : ''}</em></button>)}</>)}</Filtro>
            <Filtro nome="Head" valor={f.head ? C.opcoesDeHead(Q, f).find((o) => o.id === f.head)?.nome || f.head : ''} largura={230} dica="Filtrar por head">{(fechar) => (<><button type="button" className="v3-popover-item" aria-current={!f.head} onClick={() => { setF((x) => ({ ...x, head: '' })); fechar(); }}>Todos os heads</button>
              {C.opcoesDeHead(Q, f).map((o) => <button key={o.id} type="button" className="v3-popover-item" aria-current={f.head === o.id} onClick={() => { setF((x) => ({ ...x, head: o.id })); fechar(); }}>{o.nome} ({o.n})<em>{f.head === o.id ? '✓' : ''}</em></button>)}</>)}</Filtro>
            <Filtro nome="Filtros" valor={ligados.join(', ')} vazio="" largura={280} dica="Segmento, sem contato, detratores, painel a atualizar e quem está só na operação">{(fechar) => (<>
              <h3>Recortes (um por vez)</h3>{C.FOCOS.map(([k, nome]) => <button key={k} type="button" className="v3-popover-item" role="switch" aria-checked={f.foco === k} onClick={() => { focar(k); fechar(); }}>{nome} ({C.doFoco(Q, f, k)})<em>{f.foco === k ? '✓' : ''}</em></button>)}
              <button type="button" className="v3-popover-item" role="switch" aria-checked={f.situacao === 'sem'} onClick={() => { setF((x) => ({ ...x, situacao: x.situacao === 'sem' ? 'ativos' : 'sem' })); fechar(); }}>Só na operação, sem ficha ({C.contagem(Q, f, 'sem')})<em>{f.situacao === 'sem' ? '✓' : ''}</em></button>
              {segmentos.length > 0 && <><h3>Segmento</h3><button type="button" className="v3-popover-item" aria-current={!f.segmento} onClick={() => { setF((x) => ({ ...x, segmento: '' })); fechar(); }}>Todos os segmentos</button>
                {segmentos.map((s) => <button key={s.id} type="button" className="v3-popover-item" aria-current={f.segmento === s.id} onClick={() => { setF((x) => ({ ...x, segmento: s.id })); fechar(); }}>{s.nome} ({s.n})<em>{f.segmento === s.id ? '✓' : ''}</em></button>)}</>}
              <button type="button" className="v3-popover-item" onClick={() => { limpar(); fechar(); }}>Limpar filtros</button></>)}</Filtro>
            {vista === 'lista' && <Filtro nome="Colunas" valor="" vazio="" largura={260} dica="Escolher as colunas da lista">{() => (<><h3>Colunas da tabela</h3>{EXTRAS.filter(([k]) => k !== 'marcar' || admin).map(([k, nome]) => <button key={k} type="button" className="v3-popover-item" role="switch" aria-checked={extras[k]} onClick={() => setExtras((x) => ({ ...x, [k]: !x[k] }))}>{nome}<em>{extras[k] ? '✓' : ''}</em></button>)}</>)}</Filtro>}
          </div>
        </div>

        {!lista.length ? <div className="v3-vazio"><b>{!pronto && f.situacao === 'sem' ? 'Carregando as peças da operação' : C.VAZIO}</b><button type="button" className="v3-botao" onClick={limpar}>Limpar filtros</button></div> : vista === 'fichas' ? (
          <div className="v3-cl-cartoes">{lista.map((l) => (
            <button key={l.nome} type="button" className="v3-cl-cartao" title={`Abrir a ficha de ${l.nome}`} onClick={() => abrirFicha(l)}>
              <span><Logo nome={l.nome} className="v3-cl-foto" />{l.nota ? <Nota l={l} /> : <small>sem nota</small>}</span><b>{l.nome}</b><small>{l.segmento || ' '}</small>
              <small>{C.pl(l.pecas, 'aberta', 'abertas')}{l.vencidas > 0 && <em data-tom="perigo"> · {C.pl(l.vencidas, 'vencida', 'vencidas')}</em>}</small><Heads l={l} />
            </button>))}</div>
        ) : (
          <div className="v3-cl-lista" role="table" aria-label="Clientes">
            <div className="v3-cl-lin v3-cl-cab" role="row"><span />{comMarca && <input type="checkbox" aria-label="Marcar todos da lista" checked={daLista.length === lista.length} onChange={(e) => setMarcados(e.target.checked ? new Set(lista.map((l) => l.nome)) : new Set())} />}<span />
              {COLUNAS.map(([k, nome, dica]) => <button key={k} type="button" role="columnheader" data-col={k} title={dica || undefined} aria-sort={ordem.coluna === k ? (ordem.sentido === 1 ? 'ascending' : 'descending') : 'none'} onClick={() => setOrdem((o) => C.trocarOrdem(o, k))}>{nome}{ordem.coluna === k ? (ordem.sentido === 1 ? ' ↑' : ' ↓') : ''}</button>)}
              {extras.plano && <span data-extra="">Plano</span>}{extras.segmento && <span data-extra="">Segmento</span>}{extras.pedidos && <span data-extra="">Pedidos</span>}{extras.status && <span data-extra="">Status</span>}{extras.drive && <span data-extra="">Drive</span>}<span /></div>
            {lista.map((l, k) => { const margem = C.rotuloDaMargem(lista, k, ordem), aberta = abertas.has(l.nome), D = aberta ? C.detalhe(l) : null, drive = String(l.acesso?.drive || ''); return (
              <div key={l.nome} className="v3-cl-bloco" data-aberta={aberta || undefined}>
                <div className="v3-cl-lin" role="row" onClick={() => setAbertas((s) => { const n = new Set(s); if (!n.delete(l.nome)) n.add(l.nome); return n; })}>
                  <span className="v3-cl-margem" data-tom={margem === 'Agora' ? 'perigo' : undefined}>{margem}</span>
                  {comMarca && <input type="checkbox" aria-label={`Marcar ${l.nome}`} checked={marcados.has(l.nome)} onClick={(e) => e.stopPropagation()} onChange={() => setMarcados((s) => { const n = new Set(s); if (!n.delete(l.nome)) n.add(l.nome); return n; })} />}
                  <Logo nome={l.nome} className="v3-cl-foto" />
                  <span className="v3-cl-nome" data-col="cliente"><b>{l.nome}</b>{l.segmento && <small> · {l.segmento}</small>}{l.situacao !== 'ativos' && !extras.status && <em className="v3-selo v3-cl-sit" data-sit={l.situacao}>{C.NOME_DA_SITUACAO[l.situacao]}</em>}</span>
                  <span data-col="head"><Heads l={l} /></span><span data-col="saude"><Nota l={l} /></span>
                  <span data-col="abertos">{C.pl(l.pecas, 'peça', 'peças')}{l.vencidas > 0 && <em data-tom="perigo"> · {C.pl(l.vencidas, 'vencida', 'vencidas')}</em>}</span>
                  <span data-col="reuniao">{editando === `proxima_reuniao:${l.nome}` ? Campo({ l, campo: 'proxima_reuniao', valor: l.proxima, tipo: 'date' }) : admin && l.id ? <button type="button" className="v3-cl-edita" data-tom={l.proxima ? undefined : 'cinza'} title="Próxima reunião: clique para mudar a data" onClick={editar(l, 'proxima_reuniao')}>{C.reuniaoCurta(l.proxima)}</button> : <span data-tom={l.proxima ? undefined : 'cinza'}>{C.reuniaoCurta(l.proxima)}</span>}</span>
                  <span data-col="cadastro" data-tom={!l.cadastro ? 'cinza' : l.cadastro.feitos === l.cadastro.total ? 'pronto' : undefined} title={!l.cadastro ? undefined : l.cadastro.faltam.length ? `Faltam: ${l.cadastro.faltam.join(', ')}` : 'Cadastro completo'}>{l.cadastro ? `${l.cadastro.feitos}/${l.cadastro.total}` : l.ficha ? '—' : 'sem ficha'}</span>
                  {extras.plano && <span data-extra="">{editando === `plano:${l.nome}` ? Campo({ l, campo: 'plano', valor: l.plano, tipo: 'text' }) : admin && l.id ? <button type="button" className="v3-cl-edita" title="Clique para editar" onClick={editar(l, 'plano')}>{l.plano || '—'}</button> : l.plano || '—'}</span>}
                  {extras.segmento && <span data-extra="">{admin && l.id ? <button type="button" className="v3-cl-edita" title="Clique para escolher a etiqueta" aria-haspopup="dialog" onClick={(e) => { e.stopPropagation(); setSegmentoDe(l.nome); }}>{l.segmento || '—'}</button> : l.segmento || '—'}</span>}
                  {extras.pedidos && <span data-extra="">{l.pedidos ? C.pl(l.pedidos, 'pedido', 'pedidos') : 'nenhum pedido'}</span>}
                  {extras.status && <span data-extra=""><Situacao l={l} /></span>}
                  {extras.drive && <span data-extra="">{editando === `drive:${l.nome}` ? Campo({ l, campo: 'drive', valor: drive, tipo: 'url' }) : C.linkValido(drive) ? <a href={drive} target="_blank" rel="noopener noreferrer" title={drive} onClick={(e) => e.stopPropagation()}>Abrir ↗</a> : admin && l.id ? <button type="button" className="v3-cl-edita" onClick={editar(l, 'drive')}>Colar o link</button> : '—'}</span>}
                  <button type="button" className="v3-cl-seta" aria-label={`Abrir a linha de ${l.nome}`} aria-expanded={aberta}>›</button>
                </div>
                {D && (<div className="v3-cl-det">
                  <p><b>{D.saude[0]}</b> · {D.saude[1]}</p><p><b>Em aberto</b> · {D.aberto}</p>
                  <p><b>{D.cadastro.titulo}</b>{D.cadastro.tem.map((t) => <span key={t} data-tom="pronto"> ✓ {t}</span>)}{D.cadastro.falta.map((t) => <span key={t} data-tom="alerta"> · falta {t}</span>)}{D.cadastro.resto > 0 && <span> · + {D.cadastro.resto}</span>}{'sem' in D.cadastro && D.cadastro.sem ? ` · ${D.cadastro.sem}` : ''}</p>
                  <span className="v3-fl-botoes">{admin && !l.ficha && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => void cadastrar(l)}>Cadastrar</button>}{admin && l.ficha && l.cadastro && l.cadastro.feitos < l.cadastro.total && <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setCad({ nome: l.nome })}>Completar cadastro</button>}
                    {admin && l.ficha && extras.status === false && <button type="button" className="v3-botao" onClick={() => void trocarSituacao(l)}>{l.situacao === 'ativos' ? 'Tirar do painel' : l.situacao === 'inativos' ? 'Voltar ao painel' : 'Cadastrar e deixar ativo'}</button>}
                    <button type="button" className="v3-botao" onClick={() => abrirCadastro({ board: 'demandas', client: l.nome })}>Nova demanda</button><button type="button" className="v3-botao" onClick={() => abrirFicha(l)}>Abrir a ficha</button></span>
                </div>)}
              </div>); })}
          </div>)}

        {marcadosTodos.length > 0 ? (<div className="v3-dm-lote" role="toolbar" aria-label="Ações em lote"><b>{indo ? `Gravando ${indo}…` : C.pl(marcadosTodos.length, 'marcado', 'marcados')}</b>
          {C.lote(marcadosTodos).map((x) => <button key={x.acao} type="button" className="v3-ficha" disabled={Boolean(indo)} onClick={() => void rodarLote(x)}>{x.texto}</button>)}<button type="button" className="v3-ficha" title="Desmarcar todos" aria-label="Desmarcar todos" onClick={() => setMarcados(new Set())}>✕</button></div>)
          : vista === 'lista' && (<p className="v3-cl-pe" role="group" aria-label="De olho"><b>De olho</b>{C.deOlho(Q, f).map((x) => ('foco' in x
            ? <button key={x.texto} type="button" role="switch" aria-checked={f.foco === x.foco} data-tom={x.tom || undefined} onClick={() => focar(x.foco)}>{x.n} {x.texto}</button>
            : <button key={x.texto} type="button" title="Ordenar por quem tem mais vencidas" data-tom={x.tom || undefined} onClick={() => setOrdem({ coluna: 'abertos', sentido: 1 })}>{x.n} {x.texto}</button>))}</p>)}
      </motion.section>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        {L && (<div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia">
          <small>Mateus · {L.rotulo}</small><div className="v3-guia-frase"><b className="v3-guia-num v3-num">{L.numero}</b><b>{L.titulo}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
          <span className="v3-fl-botoes">{L.abrir && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => { const l = Q.linhas.find((x) => x.nome === L.abrir); if (l) { setVista('lista'); setAbertas((s) => new Set(s).add(l.nome)); } }}>Ver {L.abrir}</button>}
            {L.ligar && <button type="button" className="v3-botao" data-tipo={L.abrir ? undefined : 'claro'} role="switch" aria-checked={f.foco === L.foco} onClick={() => focar(L.foco)}>{f.foco === L.foco ? 'Ver todos' : L.ligar}</button>}</span></div></div>)}
        <section className="v3-folha v3-cq-bloco" aria-label="A carteira"><header><h2>A carteira</h2><small>{media == null ? 'sem nota' : `nota média ${media}`}</small></header>
          <button type="button" className="v3-cq-item v3-cl-carteira" title="Abrir a Saúde da carteira" onClick={() => irPara('carteira')}><span><b>{carteiraForte}</b><small>{carteiraApoio}</small></span></button></section>
        <section className="v3-folha v3-cq-bloco" aria-label="Por head"><header><h2>Por head</h2><small>clientes · nota</small></header>
          {!C.porHead(Q).length ? <p className="v3-cq-estado">Nenhum cliente ativo com head.</p> : C.porHead(Q).map((h) => <button key={h.id} type="button" className="v3-cq-item" role="switch" aria-checked={f.head === h.id} title={`Ver só os clientes de ${h.nome}`} onClick={() => setF((x) => ({ ...x, head: x.head === h.id ? '' : h.id }))}><span><b>{h.nome}</b> · {C.pl(h.n, 'cliente', 'clientes')}</span><small>{f.head === h.id ? '✓ ' : ''}{h.media ?? '–'}</small></button>)}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>
          <button type="button" className="v3-cq-item" onClick={() => setVista(vista === 'lista' ? 'fichas' : 'lista')}><span><b>{vista === 'lista' ? 'Fichas' : 'Lista'}</b></span><small>{vista === 'lista' ? 'em cartões, com a foto' : 'a pior nota primeiro, em linhas'}</small></button>
          <button type="button" className="v3-cq-item" onClick={() => setVista('cerebro')}><span><b>Cérebro</b></span><small>o que o VYBES sabe de cada um</small></button>
          <button type="button" className="v3-cq-item" role="switch" aria-checked={f.situacao === 'sem'} onClick={() => setF((x) => ({ ...x, situacao: x.situacao === 'sem' ? 'ativos' : 'sem' }))}><span><b>Só na operação</b></span><small>{semOperacao ? `${semOperacao} sem ficha` : 'todos com ficha no cadastro'}</small></button>
          <button type="button" className="v3-cq-item" onClick={() => irPara('carteira')}><span><b>Saúde mês a mês</b></span><small>como a nota é feita</small></button></section>
      </motion.aside>
      </>)}
      </>)}

      {segmentoDe && Q.linhas.some((l) => l.nome === segmentoDe) && <Segmento l={Q.linhas.find((l) => l.nome === segmentoDe)!} Q={Q} aoFechar={() => setSegmentoDe('')} aoFazer={fazer} />}
      {cad && <Cadastro key={cad.nome} l={cad.nome ? Q.linhas.find((l) => l.nome === cad.nome) || null : null} d={d} secaoInicial={cad.secao} aoFechar={() => setCad(null)} aoGravar={(nome) => { recarregar(); if (!cad.nome && nome) abrirAFicha(nome); }} />}
    </motion.section>
  );
}

type Fazer = (corpo: Record<string, unknown>, aviso: string | ((r: Resposta) => string)) => Promise<Resposta | null>;

// A etiqueta de segmento de um cliente: aplicar, criar, renomear em todos e apagar de todos.
function Segmento({ l, Q, aoFechar, aoFazer }: { l: C.Linha; Q: C.Quadro; aoFechar: () => void; aoFazer: Fazer }) {
  const [nova, setNova] = useState(''), [erro, setErro] = useState(''), etiquetas = C.opcoesDeSegmento(Q.linhas);
  const aplicar = async (rotulo: string) => { if (await aoFazer(C.CORPO.ficha(l.id, { segmento: rotulo }), rotulo ? C.AVISO.segmento(rotulo) : C.AVISO.semSegmento)) aoFechar(); };
  const criar = (e: FormEvent) => { e.preventDefault(); if (!nova.trim()) { setErro('Escreva o nome da etiqueta.'); return; } void aplicar(nova.trim()); };
  const renomear = async (de: string) => { const para = await perguntar({ titulo: `Renomear "${de}"`, texto: 'O novo nome vale para todos os clientes que usam esta etiqueta, inclusive os inativos.', confirmar: 'Renomear', campo: { valor: de, dica: 'Novo nome da etiqueta' } }); if (!para?.trim() || para.trim() === de) return; void aoFazer(C.CORPO.renomearSegmento(de, para), (r) => C.AVISO.renomeada(r.clientes || 0)); };
  const apagar = async (de: string) => { if ((await perguntar({ titulo: `Apagar a etiqueta "${de}"?`, texto: 'Ela sai de todos os clientes que a usam, inclusive os inativos. Os clientes continuam; só ficam sem segmento.', confirmar: 'Apagar etiqueta', perigo: true })) === null) return; void aoFazer(C.CORPO.apagarSegmento(de), (r) => C.AVISO.apagada(r.clientes || 0)); };
  return (
    <Janela titulo="Segmento" sub={`${l.nome} · uma etiqueta por cliente`} largura={460} aoFechar={aoFechar}>
      <div className="v3-cl-seg">
        {!etiquetas.length ? <p className="v3-cq-estado">Nenhuma etiqueta ainda. Crie a primeira abaixo.</p> : <ul role="radiogroup" aria-label={`Segmento de ${l.nome}`}>{etiquetas.map((s) => { const atual = s.id === C.opcoesDeSegmento([l])[0]?.id; return (
          <li key={s.id}><button type="button" role="radio" aria-checked={atual} title={atual ? 'É o segmento de agora' : `Aplicar em ${l.nome}`} onClick={() => void aplicar(s.nome)}><b>{s.nome}</b><small>{atual ? '✓ ' : ''}{s.n === 1 ? '1 cliente usa' : `${s.n} clientes usam`}</small></button>
            <button type="button" className="v3-dm-link" title="Renomear em todos os clientes" onClick={() => void renomear(s.nome)}>Renomear</button><button type="button" className="v3-dm-link" data-tom="perigo" title="Apagar de todos os clientes" onClick={() => void apagar(s.nome)}>Apagar</button></li>); })}</ul>}
        <form onSubmit={criar}><label><b>Criar etiqueta nova</b><input data-foco="" maxLength={80} placeholder="Ex.: Odontologia" value={nova} onChange={(e) => setNova(e.target.value)} /></label><button type="submit" className="v3-botao" data-tipo="claro">Criar e aplicar</button></form>
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe">{l.segmento && <button type="button" className="v3-botao" onClick={() => void aplicar('')}>Deixar sem segmento</button>}<button type="button" className="v3-botao" onClick={aoFechar}>Fechar</button></p>
      </div>
    </Janela>);
}
