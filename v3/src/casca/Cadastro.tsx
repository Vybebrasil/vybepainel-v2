// O CADASTRO COMPLETO (inventário v3/inventario/cadastro.md): quatro etapas para criar conteúdo de Produção ou
// solicitação de Demandas, uma ou várias de uma vez. As regras estão em regras/cadastro.ts; a gravação, em
// dados/cadastro.ts. Qualquer tela abre com abrirCadastro({ board, client, veic, ... }).
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { mensagemDe } from '../dados/acoes';
import { useConsulta } from '../dados/api';
import { recusaDoEnvio } from '../dados/arquivos';
import { TITULO_DA_OPCAO, cadastrar, cadastroEmAndamento, criarOpcao, recusaDaOpcao, type TipoDeOpcao } from '../dados/cadastro';
import { useClientes } from '../dados/clientes';
import { usePecas } from '../dados/pecas';
import { useHoje } from '../dados/relogio';
import { useSessao } from '../dados/sessao';
import { perguntar } from '../pecas/Confirmar';
import { Janela } from '../pecas/Janela';
import * as C from '../regras/cadastro.ts';
import { criarCarteira } from '../regras/demandas.ts';
import { TIPOS_DE_ARQUIVO } from '../regras/peca.ts';
import { avisoDeEntrada } from '../regras/sazonal.ts';
import { avisar } from './avisos';
import { abrirSazonal, ouvirSazonal } from './criarEstado';

const iniciais = (nome: string) => C.sigla(nome);

export function Cadastro({ inicial, aoFechar }: { inicial: C.Inicial; aoFechar: () => void }) {
  const { pecas, pessoas, statusDe, captacaoDe, opcoesDe, recarregar } = usePecas();
  const cadastro = useClientes(), hoje = useHoje(), { estado: sessao } = useSessao();
  const administra = sessao.fase === 'dentro' && Boolean(sessao.pessoa.admin);
  const gruposDoBanco = useConsulta<{ grupos?: { board_id?: number | string; grupo_id: string; titulo: string }[] }>('/api/painel?area=grupos', { validade: 5 * 60_000 });
  const consultaDeClientes = useConsulta<unknown>('/api/painel?area=clientes', { validade: 10 * 60_000 });
  // O que foi criado por "nova opção" entra na lista na hora, antes de a leitura voltar.
  const [novas, setNovas] = useState<Record<string, string[]>>({}), [gruposNovos, setGruposNovos] = useState<C.Grupo[]>([]);
  const mais = (lista: string[], chave: string) => [...lista, ...(novas[chave] || []).filter((x) => !lista.includes(x))];
  const clientes = useMemo(() => {
    const ativos = (cadastro as { nome: string; ativo?: boolean }[]).filter((c) => c.ativo !== false).map((c) => c.nome);
    const dasPecas = pecas.flatMap((d) => d.clientes).filter((c) => c && c !== 'Sem cliente');
    return [...new Set([...ativos, ...dasPecas, ...(novas.cliente || [])])].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [cadastro, pecas, novas.cliente]);
  const carteiraDe = useMemo(() => criarCarteira(cadastro as { nome: string; responsavel?: string }[]), [cadastro]);
  const formatosDe = useCallback((q: C.Quadro) => C.formatosDe(q, opcoesDe[C.QUADROS[q].origem]), [opcoesDe]);
  const gruposDe = useCallback((q: C.Quadro) => C.gruposDe(q, gruposDoBanco.dados?.grupos || []), [gruposDoBanco.dados]);

  const [e, setE] = useState<C.Estado>(() => C.estadoInicial(inicial, hoje, clientes, formatosDe, gruposDe));
  const [onde] = useState(() => C.etapaDeAbertura(e, inicial, hoje));
  const [etapa, setEtapa] = useState(onde.etapa), [cobrar, setCobrar] = useState(false);
  const [busca, setBusca] = useState(''), [todosOsClientes, setTodosOsClientes] = useState(false), [pessoasAbertas, setPessoasAbertas] = useState(false), [maisCampos, setMaisCampos] = useState(false);
  const [outraData, setOutraData] = useState(false), [soltando, setSoltando] = useState(false), [enviando, setEnviando] = useState('');
  const [escala, setEscala] = useState<{ q: string; primeira: string; cada: string } | null>(null);
  const [opcao, setOpcao] = useState<{ tipo: TipoDeOpcao; nome: string; erro: string; salvando: boolean } | null>(null);
  const assinaturaInicial = useRef(C.assinatura(e)), perguntando = useRef(false), corpo = useRef<HTMLDivElement>(null);
  // Os clientes do cadastro chegam depois de a janela abrir: o cliente pedido por quem abriu entra quando a lista chega.
  useEffect(() => {
    if (!inicial.client || e.clientes.length) return;
    const novo = C.estadoInicial(inicial, hoje, clientes, formatosDe, gruposDe);
    if (novo.clientes.length) { setE((x) => (x.clientes.length ? x : { ...x, clientes: novo.clientes })); assinaturaInicial.current = C.assinatura({ ...e, clientes: novo.clientes }); }
  }, [clientes]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (onde.item) setE((x) => ({ ...x, aberto: onde.item })); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const q = C.QUADROS[e.quadro], producao = e.quadro === 'producao', item = e.itens[e.aberto] || e.itens[0], lote = e.itens.length > 1;
  const d = useMemo(() => C.destino(e.quadro, e.formato, e.briefingPronto, e.materialPronto), [e.quadro, e.formato, e.briefingPronto, e.materialPronto]);
  const formatos = mais(formatosDe(e.quadro), `formato:${e.quadro}`), grupos = useMemo(() => [...gruposDe(e.quadro), ...gruposNovos.filter((g) => g.id.startsWith(`${e.quadro}:`)).map((g) => ({ id: g.id.split(':')[1], nome: g.nome }))], [gruposDe, e.quadro, gruposNovos]);
  const status = mais(C.rotulosDe(statusDe[q.origem], q.status), `status:${e.quadro}`), captacoes = mais(C.rotulosDe(captacaoDe, C.CAPTACOES), 'captacao'), prioridades = mais(C.prioridadesDe(opcoesDe.solicitacao), 'prioridade');
  const nomeDe = useCallback((id: string) => pessoas.find((p) => p.id === id)?.nome || '', [pessoas]);
  const equipe = C.equipeFinal(e, d), faltas = cobrar ? C.faltasDaEtapa(e, etapa, hoje) : [];
  const erroDe = (campo: C.Falta['campo']) => faltas.find((f) => f.campo === campo)?.texto;
  const noItem = (mudanca: Partial<C.Item>) => setE((x) => ({ ...x, itens: x.itens.map((it, i) => (i === x.aberto ? { ...it, ...mudanca } : it)) }));
  const irPara = (n: number, i = e.aberto) => { setE((x) => ({ ...x, aberto: Math.min(i, x.itens.length - 1) })); setEtapa(n); setCobrar(false); corpo.current?.closest('.v3-janela-corpo')?.scrollTo({ top: 0 }); };
  useEffect(() => { const alvo = corpo.current?.querySelector<HTMLElement>('[data-entra]'); alvo?.focus(); }, [etapa, e.aberto]);

  const fechar = useCallback(() => {
    if (cadastroEmAndamento() || perguntando.current || document.querySelector('.v3-popover, .v3-sz')) return;
    if (C.assinatura(e) === assinaturaInicial.current) { aoFechar(); return; }
    perguntando.current = true;
    void perguntar({ ...C.FECHAR, perigo: true }).then((r) => { setTimeout(() => { perguntando.current = false; }, 0); if (r !== null) aoFechar(); });
  }, [e, aoFechar]);
  const fecharRef = useRef(fechar); fecharRef.current = fechar;
  // A data escolhida no calendário sazonal entra neste cadastro e a janela vai para a etapa do que falta.
  const estadoRef = useRef(e); estadoRef.current = e;
  useEffect(() => {
    ouvirSazonal((dados) => {
      const novo = C.comDataDoCalendario(estadoRef.current, dados, hoje); if (!novo) return;
      const falta = C.primeiraFalta(novo, hoje);
      setE(falta ? { ...novo, aberto: falta.item } : novo); setEtapa(falta ? falta.etapa : 3); setCobrar(false);
      avisar(avisoDeEntrada(String(dados.titulo || ''), String(dados.veic)), { ms: 5000 });
    });
    return () => ouvirSazonal(null);
  }, [hoje]);
  const fecharEstavel = useCallback(() => fecharRef.current(), []);

  async function gravar() {
    if (enviando) return;
    const falta = C.primeiraFalta(e, hoje);
    if (falta) { irPara(falta.etapa, falta.item); setCobrar(true); return; }
    setEnviando(C.andamento.clientes);
    const r = await cadastrar(e, d, grupos, status, setEnviando);
    setEnviando('');
    r.avisos.forEach((a) => avisar(a, { ms: 8000 }));
    if (r.arquivos.length) avisar(C.avisoDeArquivos(e.quadro, r.arquivos), { tipo: 'erro', ms: 12000 });
    if (r.falharam.length) { setE((x) => ({ ...x, itens: r.falharam, aberto: 0 })); setEtapa(3); avisar(C.avisoDeFalha(r.criados, r.total, r.erro), { tipo: 'erro', ms: 10000 }); return; }
    avisar(C.avisoDeSucesso(e.quadro, r.criados), { ms: 5000 }); aoFechar();
  }
  function avancar() {
    if (etapa === 3) { void gravar(); return; }
    if (C.faltasDaEtapa(e, etapa, hoje).length) { setCobrar(true); corpo.current?.querySelector<HTMLElement>('[data-falta]')?.focus(); return; }
    irPara(etapa + 1);
  }
  // ACIDENTE CORRIGIDO (2): Enter num campo da última etapa cadastrava; lá só o botão e Ctrl+Enter gravam.
  function tecla(ev: KeyboardEvent) {
    if (opcao || ev.key !== 'Enter' || ev.shiftKey) return;
    if (ev.ctrlKey || ev.metaKey) { ev.preventDefault(); void gravar(); return; }
    const alvo = ev.target as HTMLElement;
    if (alvo.tagName === 'INPUT' && etapa < 3 && (alvo as HTMLInputElement).type !== 'file') { ev.preventDefault(); avancar(); }
  }

  // Arquivos de referência: por item, só na memória até a peça existir.
  function juntar(arquivos: File[]) {
    const bons: File[] = [], recusas: string[] = [];
    for (const a of arquivos) { const r = recusaDoEnvio(a); if (r) recusas.push(`${a.name}: ${r}`); else bons.push(a); }
    if (recusas.length) avisar(recusas.join(' · '), { tipo: 'erro', ms: 8000 });
    if (bons.length) { noItem({ arquivos: [...item.arquivos, ...bons] }); avisar(C.avisoDeReferencias(e.quadro, bons.map((a) => a.name)), { ms: 4000 }); }
  }
  const escolherArquivos = () => { const campo = document.createElement('input'); campo.type = 'file'; campo.multiple = true; campo.accept = TIPOS_DE_ARQUIVO.join(','); campo.onchange = () => juntar([...(campo.files || [])]); campo.click(); };
  const soltar = (ev: DragEvent) => { ev.preventDefault(); setSoltando(false); if (ev.dataTransfer.files.length) { juntar([...ev.dataTransfer.files]); if (etapa !== 1) irPara(1); } };

  // Lote.
  const dadosDaEscala = escala ? C.datasEmEscala(escala.primeira, Number(escala.q), Number(escala.cada), hoje) : null;
  async function gerarEscala() {
    if (!dadosDaEscala) return; if (dadosDaEscala.erro) { avisar(dadosDaEscala.erro, { ms: 5000 }); return; }
    const p = C.perguntaDaEscala(e, dadosDaEscala.itens.length); if (p && (await perguntar(p)) === null) return;
    setE((x) => ({ ...x, itens: dadosDaEscala.itens, aberto: 0 })); setEscala(null); setEtapa(1); setCobrar(false);
    avisar(`✓ ${dadosDaEscala.itens.length} cartões com as datas. Agora é colar título e briefing.`, { ms: 5000 });
  }
  async function colar() {
    const texto = await perguntar({ titulo: 'Colar títulos', texto: `Um título por linha, na ordem dos cartões (${e.itens.length}). Numeração e marcadores saem sozinhos.`, confirmar: 'Preencher', campo: { dica: 'Um título por linha' } });
    if (!texto?.trim()) return; const r = C.colarTitulos(e, texto); setE(r.estado); avisar(r.aviso, { ms: 5000 });
  }

  // Criar opção nova (só quem administra).
  const existentesDe = (tipo: TipoDeOpcao) => ({ cliente: clientes, formato: formatos, status, captacao: captacoes, prioridade: prioridades, grupo: grupos.map((g) => g.nome) })[tipo];
  async function salvarOpcao() {
    if (!opcao || opcao.salvando) return;
    const recusa = recusaDaOpcao(opcao.tipo, opcao.nome, existentesDe(opcao.tipo), administra);
    if (recusa) { setOpcao({ ...opcao, erro: recusa }); return; }
    setOpcao({ ...opcao, salvando: true, erro: '' });
    try {
      const r = await criarOpcao(opcao.tipo, e.quadro, opcao.nome), t = opcao.tipo;
      if (t === 'grupo') { setGruposNovos((g) => [...g, { id: `${e.quadro}:${r.id}`, nome: r.rotulo }]); setE((x) => ({ ...x, grupo: r.id || '' })); gruposDoBanco.recarregar(); }
      else {
        const chave = t === 'formato' || t === 'status' ? `${t}:${e.quadro}` : t;
        setNovas((n) => ({ ...n, [chave]: [...(n[chave] || []), r.rotulo] }));
        setE((x) => (t === 'cliente' ? { ...x, clientes: [...new Set([...x.clientes, r.rotulo])] } : t === 'formato' ? { ...x, formato: r.rotulo } : t === 'status' ? { ...x, status: r.rotulo } : t === 'captacao' ? { ...x, captacao: r.rotulo } : { ...x, prioridade: r.rotulo }));
        if (t === 'cliente') { consultaDeClientes.recarregar(); avisar('Cliente criado só com o nome. Depois, complete a ficha em Clientes → Cadastro.', { ms: 7000 }); } else recarregar();
      }
      setOpcao(null); avisar('Opção salva e selecionada. Você pode continuar.', { ms: 4000 });
    } catch (erro) { setOpcao((o) => (o ? { ...o, salvando: false, erro: mensagemDe(erro) || 'Não foi possível salvar. Tente novamente.' } : o)); }
  }
  const botaoDeOpcao = (tipo: TipoDeOpcao) => administra && <button type="button" className="v3-ficha v3-cd-nova" onClick={() => setOpcao({ tipo, nome: '', erro: '', salvando: false })}>+ {TITULO_DA_OPCAO(tipo, e.quadro)}</button>;

  const lista = C.clientesDaLista(clientes, e.clientes, busca, todosOsClientes), dias = C.diasSugeridos(hoje), sugerido = dias.some((x) => x.iso === item.veic);
  const carga = etapa === 2 ? C.cargaDoDia(e, d, pecas, pessoas, item.veic) : [], regua = C.reguaDe(e.formato), previa = C.comoChega(e, d, grupos, status, nomeDe);
  const deN = lote ? ` ${e.aberto + 1} de ${e.itens.length}` : '', erroDasDatas = erroDe('datas');
  const linha = (rotulo: string, valor: string, falta: boolean, n: number) => <button key={rotulo} type="button" className="v3-cd-res-lin" data-falta={falta ? '' : undefined} aria-label={`${rotulo}: voltar para ${C.ETAPAS[n]}`} onClick={() => irPara(n)}><small>{rotulo}</small><span>{valor}</span><em>alterar</em></button>;
  const emLote = (v: (i: C.Item) => string, falta: string) => (e.itens.some((i) => !v(i)) ? falta : e.itens.map(v).join(' · '));

  return (
    <Janela titulo={q.titulo} sub={C.trilha(etapa)} aoFechar={fecharEstavel} largura={820}
      pe={<>
        <button type="button" className="v3-dm-link v3-cd-sazonal" disabled={Boolean(enviando)} onClick={() => abrirSazonal()}>Começar pelo calendário sazonal</button>
        <small className="v3-cd-nota">{enviando ? 'Não feche a janela enquanto envia.' : C.notaDoTeclado(etapa)}</small>
        <button type="button" className="v3-botao" disabled={Boolean(enviando)} onClick={() => (etapa === 0 ? fechar() : irPara(etapa - 1))}>{etapa === 0 ? 'Cancelar' : 'Voltar'}</button>
        <button type="button" className="v3-botao" data-tipo="acao" data-entra={etapa === 3 ? '' : undefined} disabled={Boolean(enviando)} aria-busy={Boolean(enviando)} onClick={avancar}>{enviando || C.botaoPrincipal(e, etapa)}</button>
      </>}>
      <div ref={corpo} className="v3-cd" onKeyDown={tecla} inert={Boolean(enviando) || undefined} onDragOver={(ev) => { if ([...ev.dataTransfer.types].includes('Files')) { ev.preventDefault(); setSoltando(true); } }} onDragLeave={() => setSoltando(false)} onDrop={soltar}>
        <div className="v3-cd-barra" role="progressbar" aria-label="Etapas do cadastro" aria-valuemin={1} aria-valuemax={4} aria-valuenow={etapa + 1} aria-valuetext={`${etapa + 1} de 4: ${C.ETAPAS[etapa]}`}>{C.ETAPAS.map((n, i) => <i key={n} data-on={i <= etapa ? '' : undefined} />)}</div>
        <header className="v3-cd-cab"><h3>{C.PERGUNTAS[etapa]}{etapa > 0 && etapa < 3 && deN && <em>item{deN}</em>}</h3><small>{C.APOIOS[etapa]}</small></header>

        {etapa === 0 && (<>
          <div className="v3-criar-ops v3-cd-onde" role="radiogroup" aria-label="Onde entra">
            {(['producao', 'demandas'] as const).map((id) => <button key={id} type="button" role="radio" aria-checked={e.quadro === id} data-entra={e.quadro === id && e.formato && e.clientes.length ? '' : undefined} onClick={() => setE((x) => C.trocarQuadro(x, id))}><i aria-hidden="true" /><b>{C.QUADROS[id].nome}</b><small>{C.QUADROS[id].sub}</small></button>)}
          </div>
          <section className="v3-cd-campo" aria-label={q.rotuloDoFormato}>
            <h4>{q.rotuloDoFormato}{erroDe('formato') && <em role="alert">{producao ? 'Escolha o formato.' : 'Escolha o tipo de demanda.'}</em>}</h4>
            <div className="v3-cd-fichas" role="radiogroup" aria-label={q.rotuloDoFormato}>
              {formatos.map((f, i) => <button key={f} type="button" role="radio" className="v3-ficha" aria-checked={e.formato === f} aria-pressed={e.formato === f} data-entra={!e.formato && i === 0 ? '' : undefined} data-falta={erroDe('formato') && i === 0 ? '' : undefined} onClick={() => setE((x) => ({ ...x, formato: f }))}>{f}</button>)}
              {botaoDeOpcao('formato')}
            </div>
          </section>
          <section className="v3-cd-campo" aria-label="Cliente">
            <h4>Cliente<small>pode marcar mais de um: vira uma peça só, com todos</small>{erroDe('cliente') && <em role="alert">Escolha o cliente.</em>}</h4>
            <input type="search" className="v3-cd-busca" placeholder="Buscar cliente" aria-label="Buscar cliente" value={busca} data-entra={e.formato && !e.clientes.length ? '' : undefined} data-falta={erroDe('cliente') ? '' : undefined} onChange={(ev) => setBusca(ev.target.value)} />
            <div className="v3-cd-fichas">
              {lista.aVista.map((c) => <button key={c} type="button" role="checkbox" className="v3-ficha v3-cd-cli" aria-checked={e.clientes.includes(c)} aria-pressed={e.clientes.includes(c)} data-carteira={carteiraDe(c) || undefined} onClick={() => setE((x) => ({ ...x, clientes: x.clientes.includes(c) ? x.clientes.filter((y) => y !== c) : [...x.clientes, c] }))}><i aria-hidden="true">{iniciais(c)}</i>{c}</button>)}
              {lista.mais > 0 && <button type="button" className="v3-ficha" onClick={() => setTodosOsClientes(true)}>+ {lista.mais}</button>}
              {lista.nenhum && <span className="v3-dm-nota">Nenhum cliente com “{busca.trim()}”.</span>}
              {botaoDeOpcao('cliente')}
            </div>
          </section>
        </>)}

        {etapa === 1 && (<>
          <label className="v3-campo-f">Título{deN}{erroDe('titulo') && <em role="alert">Escreva o título.</em>}
            <input id="v3-cd-titulo" type="text" value={item.titulo} placeholder="Ex.: Promoção de sábado" maxLength={140} data-entra={!item.titulo.trim() || item.brief.trim() ? '' : undefined} data-falta={erroDe('titulo') ? '' : undefined} onChange={(ev) => noItem({ titulo: ev.target.value })} /></label>
          <label className="v3-campo-f">Briefing{deN}<em>obrigatório</em>{erroDe('brief') && <em role="alert">Falta o briefing.</em>}
            <textarea rows={5} value={item.brief} placeholder="O que a peça precisa: objetivo, mensagem, referência, contexto..." data-entra={item.titulo.trim() && !item.brief.trim() ? '' : undefined} data-falta={!erroDe('titulo') && erroDe('brief') ? '' : undefined} onChange={(ev) => noItem({ brief: ev.target.value })} /></label>
          {producao && <section className="v3-cd-campo"><h4>Objetivo da peça<small>opcional · vale para todos os conteúdos</small></h4>
            <div className="v3-cd-fichas">{C.OBJETIVOS.map(([k, nome, dica]) => <button key={k} type="button" className="v3-ficha" data-objetivo={k} aria-pressed={e.objetivo === k} title={dica} onClick={() => setE((x) => ({ ...x, objetivo: x.objetivo === k ? '' : k }))}>{nome}</button>)}</div></section>}
          <section className="v3-cd-campo"><h4>Arquivos de referência{deN}<small>opcional · PNG, JPG, WEBP ou PDF</small></h4>
            <button type="button" className="v3-cd-solta" data-soltando={soltando ? '' : undefined} onClick={escolherArquivos}>{item.arquivos.length ? 'Adicionar mais referências' : 'Arraste referências aqui ou clique para escolher'}</button>
            {item.arquivos.length > 0 && <div className="v3-cd-fichas">{item.arquivos.map((a, i) => <span key={`${a.name}${i}`} className="v3-ficha">{a.name}<small>{C.tamanho(a.size)}</small><button type="button" aria-label={`Tirar ${a.name}`} title="Tirar este arquivo" onClick={() => noItem({ arquivos: item.arquivos.filter((_, k) => k !== i) })}>×</button></span>)}</div>}
          </section>
        </>)}

        {etapa === 2 && (
          <div className="v3-cd-quando">
            <section className="v3-cd-campo">
              <h4>{q.rotuloDaData}{deN}<small>{producao ? 'conteúdo usa a data de veiculação' : 'demanda usa a data de conclusão'}</small>{erroDe('data') && <em role="alert">Escolha a data.</em>}</h4>
              <div className="v3-cd-dias" role="radiogroup" aria-label={q.rotuloDaData}>
                {dias.map((x, i) => <button key={x.iso} type="button" role="radio" aria-checked={item.veic === x.iso && !outraData} data-entra={(item.veic === x.iso && !outraData) || (!item.veic && i === 0) ? '' : undefined} data-falta={erroDe('data') && i === 0 ? '' : undefined} onClick={() => { setOutraData(false); noItem(C.comData(item, x.iso, hoje)); }}><small>{x.dia}</small><b>{x.n}</b></button>)}
                <button type="button" role="radio" aria-checked={outraData || (Boolean(item.veic) && !sugerido)} onClick={() => setOutraData(true)}><small>outra</small><b>···</b></button>
              </div>
              {(outraData || (item.veic && !sugerido)) && <label className="v3-campo-f">{q.rotuloDaData}<input type="date" value={item.veic} onChange={(ev) => noItem(C.comData(item, ev.target.value, hoje))} /></label>}
              <div className="v3-cd-trilho">
                <label><small>Prazo interno · pela regra, 7 dias antes</small><b>{C.dataCurta(item.prazo)}</b><input type="date" value={item.prazo} aria-label="Prazo interno" title="Prazo de entrega interno · pode mudar" onChange={(ev) => noItem({ prazo: ev.target.value })} /></label>
                <span><small>{q.noAr}</small><b>{item.veic ? C.dataCurta(item.veic) : 'sem data'}</b></span>
              </div>
              {erroDasDatas && <p className="v3-cd-erro" role="alert">{erroDasDatas}</p>}
              {item.veic && <div className="v3-cd-carga"><h4>Carga em {C.dataCurta(item.veic)}<small>{regua.texto}</small></h4>
                {carga.length ? carga.map((p) => <div key={p.id} data-passou={p.passou ? '' : undefined}><span>{p.nome}</span><i role="img" aria-label={`${p.nome}: ${p.n} de ${p.limite}`}><b style={{ width: `${Math.min(100, (p.n / p.limite) * 100)}%` }} /></i><em className="v3-num">{p.n}/{p.limite}</em></div>) : <p className="v3-dm-nota">Ninguém com peça nesse dia.</p>}</div>}
            </section>
            <section className="v3-cd-campo">
              <h4>Responsável<small>opcional</small></h4>
              {d.aguardando ? <p className="v3-cd-regra" title={d.porque}>Impresso · quem decide <b>o {d.aguardando}</b>, pelas regras de Impressos</p>
                : d.equipe.length ? <div className="v3-cd-regra" title="É quem a regra do formato escolhe"><p>{d.porque}</p><span><b>{C.nomes(d.equipe, nomeDe) || `${d.equipe.length} da equipe`}</b>
                  <button type="button" className="v3-ficha" aria-pressed={C.regraAceita(e, d)} title={C.regraAceita(e, d) ? 'Clique para tirar da demanda' : 'Clique para pôr na demanda'} onClick={() => setE((x) => C.aceitarRegra(x, d, !C.regraAceita(x, d)))}>{C.regraAceita(e, d) ? '✓ Aceito' : 'Aceitar'}</button></span></div>
                  : <p className="v3-cd-regra">{e.formato ? d.porque : 'escolha o formato'}</p>}
              {producao && <div className="v3-cd-caixas">
                <label><input type="checkbox" checked={e.briefingPronto} onChange={(ev) => setE((x) => ({ ...x, briefingPronto: ev.target.checked }))} /><span>Os briefings já estão prontos<small>pula a Redação</small></span></label>
                <label><input type="checkbox" checked={e.materialPronto} onChange={(ev) => setE((x) => ({ ...x, materialPronto: ev.target.checked }))} /><span>O material bruto já foi fornecido<small>ignora a Captação</small></span></label>
                {e.materialPronto && <label className="v3-campo-f">Link da pasta do material bruto<input type="url" value={e.material} placeholder="https://drive.google.com/drive/folders/…" onChange={(ev) => setE((x) => ({ ...x, material: ev.target.value }))} /><p>O link aparece na tela de briefing, onde quem edita procura os arquivos.</p></label>}
              </div>}
              <p className="v3-cd-quem"><b>{C.quemFaz(e, d, nomeDe)}</b><button type="button" className="v3-dm-link" aria-expanded={pessoasAbertas} onClick={() => setPessoasAbertas((v) => !v)}>escolher outra pessoa</button></p>
              {pessoasAbertas && <div className="v3-cd-fichas">{pessoas.map((p) => { const dentro = equipe.includes(p.id), daRegra = d.equipe.includes(p.id); return (
                <button key={p.id} type="button" role="checkbox" className="v3-ficha" aria-checked={dentro} aria-pressed={dentro} title={dentro ? `Clique para tirar ${p.nome}` : `Clique para somar ${p.nome}`} onClick={() => setE((x) => C.alternarPessoa(x, d, p.id))}>{p.nome.split(' ')[0]}{daRegra && <small>{dentro ? 'regra' : 'tirado'}</small>}</button>); })}</div>}
            </section>
          </div>
        )}

        {etapa === 3 && (<>
          <div className="v3-cd-resumo">
            <section><h4>1 · Cliente e formato</h4>{linha('Onde entra', q.nome, false, 0)}{linha(q.rotuloDoFormato, e.formato || 'falta escolher', !e.formato, 0)}{linha(e.clientes.length > 1 ? 'Clientes' : 'Cliente', e.clientes.join(', ') || 'falta escolher', !e.clientes.length, 0)}</section>
            <section><h4>2 · O que é</h4>
              {linha(lote ? 'Títulos' : 'Título', lote ? `${e.itens.length} · ${e.itens.map((i) => i.titulo.trim().slice(0, 40) || 'sem título').join(', ')}` : item.titulo.trim().slice(0, 90) || 'falta o título', e.itens.some((i) => !i.titulo.trim()), 1)}
              {linha('Briefing', e.itens.some((i) => !i.brief.trim()) ? (lote ? 'falta briefing em algum' : 'falta o briefing') : e.itens[0].brief.trim().slice(0, 120), e.itens.some((i) => !i.brief.trim()), 1)}
              {producao && linha('Objetivo', C.OBJETIVOS.find(([k]) => k === e.objetivo)?.[1] || 'nenhum', false, 1)}
              {linha('Referências', (() => { const n = e.itens.reduce((s, i) => s + i.arquivos.length, 0); return n ? `${n} ${n === 1 ? 'arquivo' : 'arquivos'}` : 'nenhuma'; })(), false, 1)}</section>
            <section><h4>3 · Datas e responsável</h4>
              {linha(q.rotuloDaData, emLote((i) => (i.veic ? C.dataCurta(i.veic) : ''), 'falta a data'), e.itens.some((i) => !i.veic), 2)}
              {linha('Prazo interno', emLote((i) => (i.prazo ? C.dataCurta(i.prazo) : ''), 'falta o prazo'), e.itens.some((i) => !i.prazo), 2)}
              {linha('Responsável', C.quemFaz(e, d, nomeDe), false, 2)}</section>
          </div>
          <div className="v3-cd-chega">
            <div><small>Como chega na equipe</small><b>{previa.titulo}</b><span>{previa.clientes}</span><span>{previa.linha}</span></div>
            <div><span className="v3-ficha">{previa.status}</span>{previa.captacao && <span className="v3-ficha">Captação: {previa.captacao}</span>}<button type="button" className="v3-ficha" aria-expanded={maisCampos} onClick={() => setMaisCampos((v) => !v)}>Mais campos</button></div>
          </div>
          {maisCampos && (
            <div className="v3-cd-mais">
              <label className="v3-campo-f">Grupo / Destino<select value={C.grupoFinal(e, d, grupos).id} onChange={(ev) => setE((x) => ({ ...x, grupo: ev.target.value }))}>{grupos.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}</select>{botaoDeOpcao('grupo')}</label>
              <label className="v3-campo-f">Status inicial<select value={C.statusFinal(e, d, status)} onChange={(ev) => setE((x) => ({ ...x, status: ev.target.value }))}>{status.map((s) => <option key={s}>{s}</option>)}</select>{botaoDeOpcao('status')}</label>
              {producao ? <label className="v3-campo-f">Captação externa<select value={C.captacaoFinal(e, d)} onChange={(ev) => setE((x) => ({ ...x, captacao: ev.target.value }))}><option value="">- Nenhuma -</option>{captacoes.map((s) => <option key={s}>{s}</option>)}</select>{botaoDeOpcao('captacao')}</label>
                : <label className="v3-campo-f">Prioridade<select value={e.prioridade} onChange={(ev) => setE((x) => ({ ...x, prioridade: ev.target.value }))}><option value="">- Nenhuma -</option>{prioridades.map((s) => <option key={s}>{s}</option>)}</select>{botaoDeOpcao('prioridade')}</label>}
            </div>
          )}
          <section className="v3-cd-lote" aria-label="Lote">
            <h4>{lote ? 'Lote' : 'Mais de um de uma vez'}{lote && <small>{e.itens.filter(C.itemPronto).length} de {e.itens.length} prontos{C.faltamTexto(e) && ` · ${C.faltamTexto(e)}`}</small>}</h4>
            {lote && <ol>{e.itens.map((it, i) => <li key={i}><button type="button" aria-current={i === e.aberto ? 'true' : undefined} title="Abrir este item" onClick={() => irPara(1, i)}><i aria-hidden="true">{C.itemPronto(it) ? '✓' : '●'}</i><small>{it.veic ? C.dataCurta(it.veic) : 'sem data'}</small><span>{it.titulo.trim() || 'sem título'}</span></button>
              <button type="button" className="v3-cd-tirar" aria-label={`Tirar o item ${i + 1} da lista`} title="Tirar este da lista" onClick={() => setE((x) => C.tirarItem(x, i))}>×</button></li>)}</ol>}
            <div className="v3-cd-fichas">
              <button type="button" className="v3-ficha" onClick={() => { setE((x) => C.maisUm(x, hoje)); setEtapa(1); setCobrar(false); }}>{q.outro}</button>
              <button type="button" className="v3-ficha" aria-expanded={Boolean(escala)} onClick={() => setEscala(escala ? null : { q: '', primeira: e.itens.find((i) => i.veic)?.veic || '', cada: '' })}>Criar em escala</button>
              {lote && <button type="button" className="v3-ficha" onClick={() => void colar()}>Colar títulos</button>}
              {lote && <button type="button" className="v3-ficha" onClick={() => { const r = C.deSeteEmSete(e, hoje); if (r) setE(r); else avisar(C.SEM_DATA_PARA_ESCALONAR, { ms: 5000 }); }}>Datas de sete em sete dias</button>}
              {lote && <button type="button" className="v3-ficha" disabled={C.proximoQueFalta(e) < 0} onClick={() => { const i = C.proximoQueFalta(e); if (i >= 0) { const f = C.faltasDaEtapa(e, 1, hoje, e.itens[i]).length ? 1 : 2; irPara(f, i); } }}>Próximo que falta</button>}
            </div>
            {escala && (
              <div className="v3-cd-escala">
                <p>{e.formato || 'O formato'} para {e.clientes.join(', ') || 'o cliente'}. Os cartões nascem com as datas; depois você cola título e briefing em cada um.</p>
                <label className="v3-campo-f">Quantidade<input type="number" min={1} max={C.ESCALA_MAX} placeholder="Ex.: 10" value={escala.q} onChange={(ev) => setEscala({ ...escala, q: ev.target.value })} /></label>
                <label className="v3-campo-f">Primeira {q.rotuloDaData.toLowerCase()}<input type="date" value={escala.primeira} onChange={(ev) => setEscala({ ...escala, primeira: ev.target.value })} /></label>
                <label className="v3-campo-f">A cada quantos dias<input type="number" min={1} max={365} placeholder="Ex.: 3" value={escala.cada} onChange={(ev) => setEscala({ ...escala, cada: ev.target.value })} /></label>
                <div><small>{dadosDaEscala?.erro || (dadosDaEscala ? C.previaDaEscala(dadosDaEscala.itens, e.quadro) : '')}</small><button type="button" className="v3-ficha" onClick={() => setEscala(null)}>Cancelar</button><button type="button" className="v3-botao" data-tipo="tinta" onClick={() => void gerarEscala()}>Gerar cartões</button></div>
              </div>
            )}
          </section>
        </>)}

        {opcao && (
          <div className="v3-cd-opcao" role="group" aria-label={TITULO_DA_OPCAO(opcao.tipo, e.quadro)} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); void salvarOpcao(); } if (ev.key === 'Escape') { ev.stopPropagation(); ev.nativeEvent.stopImmediatePropagation(); setOpcao(null); } }}>
            <b>{TITULO_DA_OPCAO(opcao.tipo, e.quadro)}</b><small>Fica disponível para toda a equipe, mesmo se você cancelar este cadastro.</small>
            <input type="text" autoFocus placeholder="Nome da opção" aria-label="Nome da opção" maxLength={opcao.tipo === 'cliente' ? 120 : 40} value={opcao.nome} disabled={opcao.salvando} onChange={(ev) => setOpcao({ ...opcao, nome: ev.target.value, erro: '' })} />
            {opcao.erro && <p className="v3-cd-erro" role="alert">{opcao.erro}</p>}
            <div><button type="button" className="v3-ficha" disabled={opcao.salvando} onClick={() => setOpcao(null)}>Cancelar</button><button type="button" className="v3-botao" data-tipo="tinta" disabled={opcao.salvando} onClick={() => void salvarOpcao()}>{opcao.salvando ? 'Salvando…' : 'Salvar e selecionar'}</button></div>
          </div>
        )}
      </div>
    </Janela>
  );
}
