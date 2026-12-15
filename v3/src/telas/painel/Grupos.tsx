// PAINEL DE TRABALHO, vista GRUPOS: a tabela crua de um grupo por vez, para conferir e corrigir em lote.
// Inventário v3/inventario/painel-de-trabalho.md §1.8, §2.2 e §4. Devolve a folha e a coluna (os dois filhos da grade
// do Painel). A coluna Arquivo, a edição de clientes e de formato na célula ainda não existem aqui (estão na gaveta).
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirCadastro } from '../../casca/criarEstado';
import { mensagemDe } from '../../dados/acoes';
import { useConsulta } from '../../dados/api';
import { enviarArquivo, recusaDoEnvio } from '../../dados/arquivos';
import { useClientes } from '../../dados/clientes';
import { ajustarPeca, atualizarPecas, gravarNaPeca, usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { chega } from '../../motor/movimento';
import { Filtro, Opcoes } from '../../pecas/Filtro';
import { Logo } from '../../pecas/Logo';
import { ROTULO_CARTEIRA, criarCarteira, marcarIntervalo, type Carteira } from '../../regras/demandas.ts';
import type { Peca } from '../../regras/fila.ts';
import * as G from '../../regras/grupos.ts';
import { corpoDaCaptacao } from '../../regras/peca.ts';
import { Lote } from '../demandas/Lote';
import { DataDaLinha, DonoDaLinha, StatusDaLinha, useFluxos } from '../hoje/Controles';
import { abrirPeca } from '../peca/aberta';

const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const iniciais = (nome: string) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export function Grupos({ aoLinha }: { aoLinha: (texto: string) => void }) {
  const { pecas, pessoas, statusDe, quadroDe, captacaoDe, opcoesDe, pronto, erro } = usePecas();
  const hoje = useHoje(), clientes = useClientes(), fluxos = useFluxos();
  const { estado } = useSessao();
  const chave = G.chaveDasPreferencias(estado.fase === 'dentro' ? estado.pessoa.id : undefined);
  const carteiraDe = useMemo(() => criarCarteira(clientes as { nome: string; responsavel?: string }[]), [clientes]);
  const [prefs, setPrefs] = useState<G.Preferencias>(() => { try { return G.lerPreferencias(localStorage.getItem(chave)); } catch { return G.PREFERENCIAS_PADRAO; } });
  useEffect(() => { try { localStorage.setItem(chave, G.guardarPreferencias(prefs)); } catch { /* vale só nesta abertura */ } }, [chave, prefs]);
  const f = prefs.filtros, ordem = prefs.ordem, colunas = prefs.colunas;
  const filtrarPor = (muda: (f: G.Filtros) => G.Filtros) => setPrefs((p) => ({ ...p, filtros: muda(p.filtros) }));
  // Só na memória: o grupo, o recorte, "mostrar as outras" e a seleção.
  const [escolhido, setEscolhido] = useState('');
  const [recorte, setRecorte] = useState<G.Recorte>('todos');
  const [inteiro, setInteiro] = useState(false);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const ultima = useRef('');

  const catalogos = useMemo(() => ({ status: statusDe.conteudo, captacao: captacaoDe }), [statusDe.conteudo, captacaoDe]);
  const semFiltro = useMemo(() => pecas.filter((d) => d.origem === 'conteudo'), [pecas]);
  const filtrados = useMemo(() => G.filtrar(pecas, { ...f, status: '' }, hoje, carteiraDe), [pecas, f, hoje, carteiraDe]);
  const grupos = useMemo(() => G.porGrupo(filtrados, ordem, catalogos), [filtrados, ordem, catalogos]);
  const g = G.grupoEscolhido(grupos, escolhido), contas = G.contasDoRecorte(g?.itens || [], hoje);
  const doRecorte = useMemo(() => G.recortar(g?.itens || [], recorte, '', hoje), [g, recorte, hoje]);
  const status = G.statusDoGrupo(doRecorte), statusValido = status.some((s) => s.status === f.status) ? f.status : '';
  const lista = statusValido ? doRecorte.filter((d) => (d.status || G.SEM_STATUS) === statusValido) : doRecorte;
  const aVista = inteiro ? lista : lista.slice(0, G.LINHAS_POR_GRUPO);
  const doGrupoSemFiltro = semFiltro.filter((d) => String(d.grupo_id || '') === (g?.id ?? '')).length;
  const nomeDe = (id: string) => pessoas.find((p) => p.id === id)?.nome || '';
  const ativos = G.chips({ ...f, status: statusValido }, nomeDe, (c) => ROTULO_CARTEIRA[c]);
  const comPecas = grupos.filter((x) => x.itens.length).length;
  useEffect(() => { aoLinha(G.linhaDoTopo(filtrados.length, comPecas)); }, [aoLinha, filtrados.length, comPecas]);
  useEffect(() => { setInteiro(false); }, [g?.id, recorte, statusValido]);

  const base = (menos: G.Menu) => G.filtrar(pecas, { ...f, status: '' }, hoje, carteiraDe, menos).filter((d) => String(d.grupo_id || '') === (g?.id ?? ''));
  const selecionadas = useMemo(() => semFiltro.filter((d) => marcadas.includes(d.id)), [semFiltro, marcadas]);
  useEffect(() => {
    if (!marcadas.length) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.v3-popover, .v3-janela-fundo, .v3-gv-fundo')) setMarcadas([]); };
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla);
  }, [marcadas.length]);
  const ordemVisivel = aVista.map((d) => d.id);
  const marcar = (id: string, ligar: boolean, comShift: boolean) => {
    const antes = ultima.current; ultima.current = id;
    setMarcadas((m) => (comShift && antes ? marcarIntervalo(ordemVisivel, m, antes, id, ligar) : ligar ? [...new Set([...m, id])] : m.filter((x) => x !== id)));
  };
  // A caixa do cabeçalho e "Marcar as N" valem para o recorte inteiro, não só para as linhas à mostra.
  const todasMarcadas = lista.length > 0 && lista.every((d) => marcadas.includes(d.id));
  const marcarRecorte = () => setMarcadas((m) => (todasMarcadas ? m.filter((id) => !lista.some((d) => d.id === id)) : [...new Set([...m, ...lista.map((d) => d.id)])]));
  const exportar = () => {
    if (!lista.length || !g) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([G.csv(lista)], { type: 'text/csv;charset=utf-8' })); a.download = G.nomeDoArquivo(g.nome);
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const trocarCaptacao = async (d: Peca, c: string) => {
    try { await gravarNaPeca(corpoDaCaptacao(d.id, c)); ajustarPeca(d.id, { captacao_chave: c }); avisar('✓ Captação atualizada', { ms: 3500 }); void atualizarPecas(); }
    catch (e) { avisar(`Não foi possível salvar: ${mensagemDe(e)}`, { tipo: 'erro' }); }
  };
  // A coluna Arquivo: as miniaturas das linhas à vista num pedido só; enviar pelo "+" ou soltando o arquivo na célula.
  const idsDosArquivos = colunas.arquivo ? aVista.slice(0, G.ARQUIVOS_POR_PEDIDO).map((d) => d.id).join(',') : '';
  const consultaDosArquivos = useConsulta<{ itens?: Record<string, G.ArquivoDaLinha> }>(idsDosArquivos ? `/api/painel?area=arquivos&itens=${encodeURIComponent(idsDosArquivos)}` : null, { validade: 5 * 60_000 });
  const [enviando, setEnviando] = useState<Record<string, string>>({}), [soltando, setSoltando] = useState('');
  const enviarPara = async (d: Peca, arquivos: File[]) => {
    if (!arquivos.length || enviando[d.id]) return;
    const foram: string[] = [], falhas: { nome: string; motivo: string }[] = [];
    for (const [i, a] of arquivos.entries()) {
      const recusa = recusaDoEnvio(a); if (recusa) { falhas.push({ nome: a.name, motivo: recusa }); continue; }
      setEnviando((x) => ({ ...x, [d.id]: G.andamentoDoEnvio(i, arquivos.length) }));
      try { await enviarArquivo(d.id, a, (pct) => setEnviando((x) => ({ ...x, [d.id]: G.andamentoDoEnvio(i, arquivos.length, pct) }))); foram.push(a.name); }
      catch (e) { falhas.push({ nome: a.name, motivo: mensagemDe(e) }); }
    }
    setEnviando((x) => { const y = { ...x }; delete y[d.id]; return y; });
    if (foram.length) { avisar(G.avisoDoEnvio(foram), { ms: 6000 }); consultaDosArquivos.recarregar(); }
    if (falhas.length) avisar(G.avisoDaFalhaDoEnvio(falhas), { tipo: 'erro', ms: 10000 });
  };
  const escolherArquivo = (d: Peca) => { const campo = document.createElement('input'); campo.type = 'file'; campo.multiple = true; campo.hidden = true; campo.accept = 'image/png,image/jpeg,image/webp,application/pdf'; campo.onchange = () => { void enviarPara(d, [...(campo.files || [])]); campo.remove(); }; document.body.appendChild(campo); campo.click(); };
  const copiarId = (id: string) => { void navigator.clipboard?.writeText(id).then(() => avisar(`ID ${id} copiado`, { ms: 2500 })).catch(() => avisar('Não deu para copiar o ID.', { tipo: 'erro' })); };

  // As colunas da tabela, na ordem; a largura de cada uma monta a grade das linhas.
  const cols: [string, string][] = [['marcar', '22px'], ...(colunas.id ? [['id', '62px'] as [string, string]] : []), ['nome', 'minmax(160px, 1.6fr)'], ['cliente', 'minmax(120px, 1fr)'], ...(colunas.formato ? [['formato', '86px'] as [string, string]] : []), ['status', '168px'],
    ...(colunas.captacao ? [['captacao', '128px'] as [string, string]] : []), ...(colunas.arquivo ? [['arquivo', '64px'] as [string, string]] : []), ['prazo_iso', '78px'], ['veiculacao_iso', '82px'], ['responsavel', '96px'], ...(colunas.extras ? [['prioridade', '84px'], ['cadastrado_por', '110px'], ['criado_em', '116px']] as [string, string][] : [])];
  const grade = { gridTemplateColumns: cols.map(([, w]) => w).join(' ') };
  // A largura mínima da tabela: com todas as colunas ligadas ela passa da folha e rola de lado, cabeçalho e linhas juntos.
  const larguraMinima = cols.reduce((t, [, w]) => t + (Number(/(\d+)px/.exec(w)?.[1]) || 0), 0) + (cols.length - 1) * 10 + 12;
  const cabecalho = (id: string) => (id === 'marcar'
    ? <span key={id}><input type="checkbox" checked={todasMarcadas} aria-label="Marcar todas deste recorte" title="Marcar o recorte inteiro, não só as linhas à mostra" onChange={marcarRecorte} /></span>
    : id === 'arquivo' ? <span key={id} role="columnheader" className="v3-gr-cab-txt" title={G.DICA_DA_COLUNA}>Arquivo</span>
    : <button key={id} type="button" role="columnheader" aria-sort={ordem.campo === id ? (ordem.desc ? 'descending' : 'ascending') : 'none'} title={G.dicaDaOrdem(id, ordem)} onClick={() => setPrefs((p) => ({ ...p, ordem: G.tocarNaOrdem(p.ordem, id) }))}>{G.CABECALHOS[id]}{ordem.campo === id ? (ordem.desc ? ' ↓' : ' ↑') : ''}</button>);
  const celula = (d: Peca, id: string) => {
    const marcada = marcadas.includes(d.id);
    if (id === 'marcar') return <span key={id}><input type="checkbox" checked={marcada} aria-label={`Selecionar ${d.nome}`} onChange={() => undefined} onClick={(e) => marcar(d.id, !marcada, e.shiftKey)} /></span>;
    if (id === 'id') return <button key={id} type="button" className="v3-gr-id" title={`${d.id} · clique para copiar o ID`} onClick={() => copiarId(d.id)}>{d.id.replace(/^vybe:/, '')}</button>;
    if (id === 'nome') { const [a, b] = G.partesDoNome(d.nome); return <button key={id} type="button" className="v3-gr-nome" title={`Abrir ${d.nome} · ${d.id}`} onClick={() => abrirPeca(d.id)}>{b ? <><b>{a}</b> · {b}</> : <b>{a}</b>}</button>; }
    if (id === 'cliente') return <span key={id} className="v3-gr-cli" title={d.clientes.join(', ') || 'Sem cliente'}><Logo nome={d.clientes[0] || '?'} /><span>{d.clientes[0] || 'Sem cliente'}{d.clientes.length > 1 ? ` +${d.clientes.length - 1}` : ''}</span></span>;
    if (id === 'formato') return <span key={id} className="v3-gr-txt">{d.formato || '—'}</span>;
    if (id === 'status') return <span key={id}><StatusDaLinha d={d} catalogo={statusDe.conteudo} fluxo={fluxos.dados?.fluxo?.boards?.[quadroDe.conteudo]} /></span>;
    if (id === 'captacao') return (
      <span key={id}><Filtro nome="" valor={d.captacao || ''} vazio="—" largura={230} dica="Trocar captação">
        {(fechar) => (<><h3>Captação<small>agora: {d.captacao || '—'}</small></h3>{captacaoDe.filter((o) => o.ativa !== false || o.chave === d.captacao_chave).map((o) => <button key={o.chave} type="button" className="v3-popover-item" style={cor(o.cor)} aria-current={o.chave === d.captacao_chave} onClick={() => { fechar(); void trocarCaptacao(d, o.chave); }}><i aria-hidden="true" />{o.rotulo}<em>{o.chave === d.captacao_chave ? '✓' : ''}</em></button>)}{!captacaoDe.length && <p>Nenhuma captação no catálogo.</p>}</>)}
      </Filtro></span>);
    if (id === 'arquivo') {
      const info = consultaDosArquivos.dados?.itens?.[d.id], sabe = Boolean(consultaDosArquivos.dados) || Boolean(consultaDosArquivos.erro), q = Number(info?.total) || 1;
      return (
        <span key={id} className="v3-gr-arq" data-soltando={soltando === d.id ? '' : undefined}
          onDragOver={(e) => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); if (soltando !== d.id) setSoltando(d.id); }} onDragLeave={() => setSoltando((v) => (v === d.id ? '' : v))}
          onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setSoltando(''); void enviarPara(d, [...e.dataTransfer.files]); }}>
          {enviando[d.id] ? <em title="Enviando…">{enviando[d.id]}</em> : !sabe ? <em title="Conferindo os arquivos…">·</em> : (<>
            {info && (info.thumb
              ? <a href={String(info.abrir || info.thumb)} target="_blank" rel="noopener noreferrer" title={G.dicaDoArquivo(info)}><img src={String(info.thumb)} alt="" loading="lazy" />{q > 1 && <i>{q}</i>}</a>
              : <button type="button" className="v3-gr-arq-sem" title={G.dicaDoArquivo(info)} onClick={() => abrirPeca(d.id)}>{q}</button>)}
            <button type="button" className="v3-gr-arq-mais" aria-label="Enviar arquivo" title={G.DICA_DE_ENVIAR} onClick={() => escolherArquivo(d)}>+</button>
          </>)}
        </span>);
    }
    if (id === 'prazo_iso' || id === 'veiculacao_iso') return <span key={id} className="v3-tf-datas"><DataDaLinha d={d} campo={id === 'prazo_iso' ? 'prazo' : 'veiculacao'} hoje={hoje} semRotulo /></span>;
    if (id === 'responsavel') return <span key={id}><DonoDaLinha d={d} pessoas={pessoas} /></span>;
    return <span key={id} className="v3-gr-txt">{id === 'prioridade' ? d.prioridade || '—' : id === 'cadastrado_por' ? d.cadastrado_por || '—' : G.quandoCadastrou(d.criado_em) || '—'}</span>;
  };
  const [v1, v2] = G.vazio({ doGrupo: g?.itens.length || 0, busca: f.busca, filtrando: ativos.length > 0, recorte, status: statusValido });
  const multi = (campo: 'clientes' | 'formatos' | 'captacoes', v: string) => filtrarPor((x) => ({ ...x, [campo]: G.alternar(x[campo], v) }));
  const tem = (l: string[], v: string) => l.some((c) => c.toLowerCase() === v.toLowerCase());

  return (<>
    <motion.section className="v3-folha v3-gr-folha" variants={chega} aria-label="Tabela do grupo">
      <div className="v3-fl-cab">
        <h2>{g?.nome || 'Grupos'}<small>· {G.contaDoGrupo(g?.itens.length || 0)}</small></h2>
        <button type="button" className="v3-ficha" aria-label={`Adicionar conteúdo em ${g?.nome || 'grupo'}`} title="Novo conteúdo neste grupo" onClick={() => abrirCadastro({ board: 'producao', grupo_id: g?.id })}>+</button>
        <div className="v3-pn-abas" role="group" aria-label="Recorte do grupo">
          {([['todos', 'Todos'], ['sem', 'Sem responsável'], ['vencidas', 'Vencidas']] as const).map(([id, nome]) => <button key={id} type="button" className="v3-ficha" aria-pressed={recorte === id} onClick={() => setRecorte(id)}>{nome} <b className="v3-num">{contas[id]}</b></button>)}
        </div>
        <Filtro nome="Colunas" valor="" vazio="" largura={280} dica="Escolher as colunas da tabela">
          {() => (<><h3>Colunas</h3>{G.MENU_DE_COLUNAS.map(([k, nome]) => <label key={k} className="v3-popover-item"><input type="checkbox" checked={colunas[k]} onChange={(e) => setPrefs((p) => ({ ...p, colunas: { ...p.colunas, [k]: e.target.checked } }))} />{nome}</label>)}</>)}
        </Filtro>
        <button type="button" className="v3-ficha" role="switch" aria-checked={ordem.campo === 'status'} aria-pressed={ordem.campo === 'status'} title="Ordenar a lista pelo status" onClick={() => setPrefs((p) => ({ ...p, ordem: p.ordem.campo === 'status' ? G.ORDEM_PADRAO : { campo: 'status', desc: false } }))}>Por status</button>
      </div>
      <div className="v3-dm-filtros" role="group" aria-label="Filtros da folha">
        <Filtro nome="Status" valor={statusValido}>
          {(fechar) => (<><button type="button" className="v3-popover-item" aria-current={!statusValido} onClick={() => { filtrarPor((x) => ({ ...x, status: '' })); fechar(); }}>Todos os status<em>{doRecorte.length}</em></button>
            {status.map((s) => <button key={s.status} type="button" className="v3-popover-item" style={cor(s.cor)} aria-current={statusValido === s.status} onClick={() => { filtrarPor((x) => ({ ...x, status: x.status === s.status ? '' : s.status })); fechar(); }}><i aria-hidden="true" />{s.status}<em>{statusValido === s.status ? '✓' : s.n}</em></button>)}</>)}
        </Filtro>
        <Filtro nome="Cliente" valor={f.clientes.length ? G.rotuloDoBotao.clientes(f) : ''} largura={280}>
          {() => (<><h3>Cliente<small>{f.clientes.length ? `${f.clientes.length} ${f.clientes.length === 1 ? 'escolhido' : 'escolhidos'}` : 'escolha um ou mais'}</small></h3>
            <Opcoes itens={G.opcoesDe(base('clientes'), G.valores.clientes, f.clientes)} texto={(o) => o.nome}>{(o) => <button key={o.nome} type="button" className="v3-popover-item" role="checkbox" aria-checked={tem(f.clientes, o.nome)} onClick={() => multi('clientes', o.nome)}><Logo nome={o.nome} />{o.nome}<em>{tem(f.clientes, o.nome) ? '✓' : o.n}</em></button>}</Opcoes>
            {!base('clientes').length && <p>Nenhum cliente nas peças deste recorte.</p>}
            {f.clientes.length > 0 && <><hr /><button type="button" className="v3-popover-item" onClick={() => filtrarPor((x) => ({ ...x, clientes: [] }))}>Tirar o filtro de cliente</button></>}</>)}
        </Filtro>
        <Filtro nome="Pessoa" valor={f.pessoas.length ? G.rotuloDoBotao.pessoas(f, nomeDe) : ''} largura={260}>
          {() => { const b = base('pessoas'), gente = pessoas.filter((p) => b.some((d) => d.responsavel_ids.includes(p.id)) || f.pessoas.includes(p.id)); return (<><h3>Pessoa</h3>
            <Opcoes itens={gente} texto={(p) => p.nome}>{(p) => <button key={p.id} type="button" className="v3-popover-item" role="checkbox" aria-checked={f.pessoas.includes(p.id)} onClick={() => filtrarPor((x) => ({ ...x, pessoas: x.pessoas.includes(p.id) ? x.pessoas.filter((y) => y !== p.id) : [...x.pessoas, p.id] }))}><span className="v3-tf-foto" aria-hidden="true">{iniciais(p.nome)}</span>{p.nome}<em>{f.pessoas.includes(p.id) ? '✓' : b.filter((d) => d.responsavel_ids.includes(p.id)).length}</em></button>}</Opcoes>
            {!gente.length && <p>Ninguém responde pelas peças deste recorte.</p>}
            {f.pessoas.length > 0 && <><hr /><button type="button" className="v3-popover-item" onClick={() => filtrarPor((x) => ({ ...x, pessoas: [] }))}>Tirar o filtro de pessoa</button></>}</>); }}
        </Filtro>
        <Filtro nome="Formato" valor={f.formatos.length ? G.rotuloDoBotao.formatos(f) : ''} largura={250}>
          {() => (<><h3>Formato</h3>
            <Opcoes itens={G.opcoesDe(base('formatos'), G.valores.formatos, f.formatos, G.SEM_FORMATO)} texto={(o) => o.nome}>{(o) => <button key={o.nome} type="button" className="v3-popover-item" role="checkbox" aria-checked={f.formatos.includes(o.nome)} onClick={() => multi('formatos', o.nome)}>{o.nome}<em>{f.formatos.includes(o.nome) ? '✓' : o.n}</em></button>}</Opcoes>
            {!base('formatos').length && <p>Nenhum formato nas peças deste recorte.</p>}
            {f.formatos.length > 0 && <><hr /><button type="button" className="v3-popover-item" onClick={() => filtrarPor((x) => ({ ...x, formatos: [] }))}>Tirar o filtro de formato</button></>}</>)}
        </Filtro>
        <Filtro nome="Data" valor={G.dataLigada(f.data) ? G.rotuloDaData(f.data) : ''} largura={260}>
          {(fechar) => (<><h3>Data<small>uma escolha</small></h3>
            <div className="v3-dm-modo" role="radiogroup" aria-label="Qual data">{(['veiculacao_iso', 'prazo_iso'] as const).map((c) => <button key={c} type="button" className="v3-ficha" role="radio" aria-checked={f.data.campo === c} aria-pressed={f.data.campo === c} onClick={() => filtrarPor((x) => ({ ...x, data: { ...x.data, campo: c } }))}>{G.NOME_DO_CAMPO[c]}</button>)}</div>
            {G.RECORTES_DE_DATA.map(([k, nome]) => <button key={k || 'qualquer'} type="button" className="v3-popover-item" aria-current={f.data.recorte === k} onClick={() => { filtrarPor((x) => ({ ...x, data: { ...x.data, recorte: k } })); if (k !== 'intervalo') fechar(); }}>{nome}<em>{f.data.recorte === k ? '✓' : ''}</em></button>)}
            {f.data.recorte === 'intervalo' && <div className="v3-gr-intervalo"><label>De<input type="date" value={f.data.de} onChange={(e) => filtrarPor((x) => ({ ...x, data: { ...x.data, de: e.target.value } }))} /></label><label>Até<input type="date" value={f.data.ate} onChange={(e) => filtrarPor((x) => ({ ...x, data: { ...x.data, ate: e.target.value } }))} /></label></div>}</>)}
        </Filtro>
        <Filtro nome="+ Filtros" vazio="" valor={[f.carteira !== 'all' ? ROTULO_CARTEIRA[f.carteira] : '', f.captacoes.length ? `${f.captacoes.length} ${f.captacoes.length === 1 ? 'captação' : 'captações'}` : ''].filter(Boolean).join(' · ')} largura={270} dica="Mais filtros: carteira e captação">
          {() => (<><h3>Carteira<small>uma escolha</small></h3>
            {(['all', 'vinicius', 'ewerton'] as Carteira[]).map((c) => <button key={c} type="button" className="v3-popover-item" aria-current={f.carteira === c} onClick={() => filtrarPor((x) => ({ ...x, carteira: c }))}>{c === 'all' ? 'Todas as carteiras' : ROTULO_CARTEIRA[c]}<em>{f.carteira === c ? '✓' : ''}</em></button>)}
            <hr /><h3>Captação</h3>
            {G.opcoesDe(base('captacoes'), G.valores.captacoes, f.captacoes, G.SEM_CAPTACAO).map((o) => <button key={o.nome} type="button" className="v3-popover-item" role="checkbox" aria-checked={f.captacoes.includes(o.nome)} onClick={() => multi('captacoes', o.nome)}>{o.nome}<em>{f.captacoes.includes(o.nome) ? '✓' : o.n}</em></button>)}</>)}
        </Filtro>
      </div>
      {ativos.length > 0 && (
        <div className="v3-dm-ativos" aria-live="polite">
          <b className="v3-num">{lista.length} de {doGrupoSemFiltro}</b><span>filtrando por</span>
          {ativos.map((c) => <span key={c.id} className="v3-ficha v3-dm-chip">{c.rotulo}<button type="button" title="Tirar este filtro" aria-label={`Tirar o filtro ${c.rotulo}`} onClick={() => filtrarPor(c.tira)}>×</button></span>)}
          <button type="button" className="v3-dm-link" title="Tirar todos os filtros e voltar ao grupo inteiro" onClick={() => filtrarPor(G.limpar)}>Limpar filtros</button>
        </div>)}
      <div className="v3-gr-tabela" role="table" aria-label={`Peças de ${g?.nome || 'grupo'}`}>
        <div className="v3-gr-cab" role="row" style={{ ...grade, minWidth: larguraMinima }}>{cols.map(([id]) => cabecalho(id))}</div>
        <div className="v3-gr-corpo" style={{ minWidth: larguraMinima }}>
          {!pronto && !erro ? <div className="v3-vazio"><b>Carregando as peças…</b></div>
            : !lista.length ? <div className="v3-vazio"><b>{v1}</b>{v2 && <span>{v2}</span>}</div>
            : aVista.map((d) => <div key={d.id} className="v3-gr-lin" role="row" style={grade} data-marcada={marcadas.includes(d.id) ? '' : undefined}>{cols.map(([id]) => celula(d, id))}</div>)}
        </div>
      </div>
      {selecionadas.length > 0
        ? <Lote quadro="conteudo" itens={selecionadas} catalogo={statusDe.conteudo} pessoas={pessoas} opcoes={opcoesDe.conteudo} grupos={G.ORDEM_DOS_GRUPOS} captacoes={captacaoDe} aoLimpar={() => setMarcadas([])} />
        : <div className="v3-fl-pe v3-dm-pe"><span>Tabela · {G.peDaTabela(aVista.length, lista.length)}</span>{lista.length > aVista.length && <button type="button" className="v3-dm-link" onClick={() => setInteiro(true)}>{G.mostrarMais(lista.length - aVista.length)}</button>}<span>{G.colunasEscondidas(colunas)}</span></div>}
    </motion.section>

    <motion.aside className="v3-fl-lado v3-pn-lado" variants={chega} aria-label="Grupos e opções">
      <section className="v3-folha v3-dm-bloco">
        <h2>Grupos<small>{G.contaDoGrupo(filtrados.length)}</small></h2>
        <ul className="v3-gr-grupos">{grupos.map((x) => <li key={x.id}><button type="button" aria-pressed={x.id === g?.id} onClick={() => { setEscolhido(x.id); setRecorte('todos'); }}><span>{x.nome}</span><b className="v3-num">{x.itens.length}</b></button></li>)}</ul>
      </section>
      <section className="v3-folha v3-dm-bloco">
        <h2>Buscar</h2>
        <span className="v3-gr-busca"><input type="search" value={f.busca} placeholder="Cliente, conteúdo ou ID" aria-label="Buscar por cliente, conteúdo ou ID" onChange={(e) => filtrarPor((x) => ({ ...x, busca: e.target.value }))} /></span>
        <p className="v3-dm-nota"><b>Esta aba é a tabela crua.</b> Serve para conferir e corrigir em lote. Para trabalhar o dia, a Semana mostra só o que publica.</p>
      </section>
      <section className="v3-folha v3-dm-bloco">
        <h2>Em lote<small>{marcadas.length} {marcadas.length === 1 ? 'marcada' : 'marcadas'}</small></h2>
        <button type="button" className="v3-ficha" disabled={!lista.length} title="A barra de baixo muda status, responsável, prazo e veiculação de todas de uma vez" onClick={marcarRecorte}>{G.marcarOuDesmarcar(todasMarcadas, lista.length, ativos.length > 0 || recorte !== 'todos')}</button>
        {marcadas.length > 0 && <button type="button" className="v3-ficha" title="Desmarcar todas (Esc)" onClick={() => setMarcadas([])}>Limpar a seleção · {marcadas.length} {marcadas.length === 1 ? 'marcada' : 'marcadas'}</button>}
        <button type="button" className="v3-ficha" disabled={!lista.length} title="Baixar a lista deste grupo em planilha (CSV)" onClick={exportar}>Exportar a tabela</button>
      </section>
    </motion.aside>
  </>);
}
