// A JANELA DO PLANEJAMENTO (inventário planejamentos.md §5, §6, §9): o documento que o servidor monta (com a revisão
// do head peça a peça, que conversa com esta janela por mensagens), as etapas e o placar, o histórico com comentário e
// as ações de cada estado: aprovar sem o cliente, mandar para o cliente (link), reabrir, cadastrar as peças.
// "Editar o mês" é o editor (Editor.tsx), sobre o mesmo rascunho; "Marca do cliente" está em Marca.tsx.
import { useEffect, useRef, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { atualizarPecas, usePecas } from '../../dados/pecas';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as P from '../../regras/planejamentos.ts';
import { Editor } from './Editor';
import { Marca } from './Marca';
import { abrirPeca, usePecaAberta } from '../peca/aberta';

const ROTA = '/api/painel?area=planejamentos';
const postar = <T,>(corpo: { acao: string } & Record<string, unknown>) => pedir<T>(`${ROTA}&acao=${corpo.acao}`, { method: 'POST', body: JSON.stringify(corpo) });
type Mensagem = { vybe?: string; id?: unknown; dados?: { acao?: string; indice?: unknown; assinatura?: string; estado?: string; nota?: string; peca?: P.PecaDoPlano; soDatas?: boolean; modo?: string } };
export type AbaDoPlano = 'documento' | 'historico' | 'editar' | 'marca';

export function Plano({ id, cliente, abaInicial = 'documento', aoFechar, aoMudar }: { id: string; cliente: string; abaInicial?: AbaDoPlano; aoFechar: () => void; aoMudar: () => void }) {
  const detalhe = useConsulta<{ planejamento?: P.Detalhe }>(`${ROTA}&acao=detalhe&id=${encodeURIComponent(id)}`, { validade: 30_000 });
  const d = detalhe.dados?.planejamento, { pessoas } = usePecas(), pecaAberta = usePecaAberta();
  const [aba, setAbaCrua] = useState<AbaDoPlano>(abaInicial), [passo, setPasso] = useState<'' | 'mandar' | 'cadastro'>(''), [ocupado, setOcupado] = useState(''), [email, setEmail] = useState(true);
  const [link, setLink] = useState<{ link: string; avisos: string[] } | null>(null), [resumo, setResumo] = useState<P.Revisao | null>(null), [comentario, setComentario] = useState('');
  const [html, setHtml] = useState(''), [erroDoDoc, setErroDoDoc] = useState(''), quadro = useRef<HTMLIFrameElement>(null);
  // O rascunho: a edição de uma peça pelo documento fica aqui até "Salvar alterações".
  const [rascunho, setRascunho] = useState<P.Conteudo | null>(null), rascunhoRef = useRef<P.Conteudo | null>(null), detalheRef = useRef<P.Detalhe | undefined>(undefined), irPara = useRef<{ n: number; modo: string } | null>(null), ultimo = useRef<{ indice: number; modo: string } | null>(null);
  rascunhoRef.current = rascunho; detalheRef.current = d;
  const [tituloNovo, setTituloNovo] = useState<string | null>(null), tituloRef = useRef<string | null>(null); tituloRef.current = tituloNovo;
  const sujo = rascunho !== null || tituloNovo !== null, [semente, setSemente] = useState(0);
  const edita = Boolean(d?.pode_editar) && !['aprovado', 'cadastrado', 'arquivado'].includes(d?.estado || '');
  // Sair do editor com alteração pendente pergunta; do documento para o editor, o rascunho vai junto.
  async function setAba(nova: AbaDoPlano) {
    if (nova === aba) return;
    if (aba === 'editar' && (rascunhoRef.current || tituloRef.current !== null)) { if ((await perguntar({ ...P.SAIR_SEM_SALVAR, perigo: true })) === null) return; ultimo.current = null; setRascunho(null); setTituloNovo(null); setSemente((n) => n + 1); }
    setAbaCrua((nova === 'editar' && !edita) || (nova === 'marca' && !d?.pode_editar) ? 'documento' : nova);
  }
  const setAbaRef = useRef(setAba); setAbaRef.current = setAba;
  const versao = d?.versao, revisao = (rascunho ? P.resumoDoRascunho(rascunho.pecas) : null) || resumo || d?.revisao, nomeDe = (p: string) => pessoas.find((x) => x.id === p)?.nome || '';
  // O documento: o HTML do servidor, posto num quadro isolado.
  useEffect(() => {
    if (!versao) return; let vivo = true; setHtml(''); setErroDoDoc('');
    fetch(`${ROTA}&acao=previa&id=${encodeURIComponent(id)}&v=${versao}`, { credentials: 'same-origin' })
      .then(async (r) => { const t = await r.text(); if (!r.ok) throw new Error((() => { try { return JSON.parse(t).error; } catch { return ''; } })() || `O servidor respondeu ${r.status}.`); return t; })
      .then((t) => { if (vivo) setHtml(t); }).catch((e: Error) => { if (vivo) setErroDoDoc(e.message || 'Não foi possível montar o documento.'); });
    return () => { vivo = false; };
  }, [id, versao, d?.estado]);
  // A conversa com o documento: a revisão do head (Peça OK, Ajustar, Desfazer) grava daqui; a edição ainda não.
  useEffect(() => {
    const ouvir = (e: MessageEvent) => {
      if (!quadro.current || e.source !== quadro.current.contentWindow) return;
      const m = (e.data || {}) as Mensagem, responder = (ok: boolean, erro = '') => quadro.current?.contentWindow?.postMessage({ vybe: 'planejamento-head-resposta', id: m.id, ok, ...(ok ? {} : { erro }) }, '*');
      if (m.vybe === 'planejamento-esc') { if (document.querySelectorAll('[role="dialog"]').length <= 1) void fecharRef.current(); return; }
      if (m.vybe === 'planejamento-head-editar') { void setAbaRef.current('editar'); return; }
      if (m.vybe === 'planejamento-head-salvar') { if (rascunhoRef.current || tituloRef.current !== null) void salvarRef.current(); return; }
      if (m.vybe !== 'planejamento-head' || !m.dados) return;
      const det = detalheRef.current, base = rascunhoRef.current || (JSON.parse(JSON.stringify(det?.conteudo || {})) as P.Conteudo);
      if (m.dados.acao === 'editar') {
        const r = P.editarNoRascunho(base, m.dados.indice, m.dados.peca || {}, m.dados.soDatas === true);
        if (r.erro || !r.conteudo) { responder(false, r.erro || 'Não foi possível editar a peça.'); return; }
        ultimo.current = { indice: m.dados.indice as number, modo: m.dados.modo || 'doc' }; setRascunho(r.conteudo); responder(true); return;
      }
      // A revisão de uma peça que mudou no rascunho fica no rascunho e vai junto no próximo Salvar.
      const i = P.acharNoRascunho(base.pecas, m.dados.indice, m.dados.assinatura), orig = Number.isInteger(m.dados.indice) ? det?.conteudo?.pecas?.[i] : det?.conteudo?.pecas?.find((x) => x.assinatura === m.dados!.assinatura);
      if (rascunhoRef.current && i >= 0 && P.mudouNoRascunho(base.pecas?.[i], orig)) { setRascunho(P.revisarNoRascunho(base, i, m.dados.estado || '', m.dados.nota || '')); responder(true); return; }
      postar<{ resumo?: P.Revisao }>(P.corpos.revisar(id, m.dados)).then((r) => { if (r.resumo) setResumo(r.resumo); responder(true); aoMudar(); }).catch((erro) => responder(false, mensagemDe(erro)));
    };
    addEventListener('message', ouvir); return () => removeEventListener('message', ouvir);
  }, [id, aoFechar, aoMudar]);

  const recarregar = () => { setResumo(null); detalhe.recarregar(); aoMudar(); };
  // Salvar alterações: grava a versão nova e, em seguida, as revisões do head que ficaram pendentes no rascunho.
  async function salvar() {
    const det = detalheRef.current, conteudo = rascunhoRef.current || (det?.conteudo as P.Conteudo | undefined); if (!det || !conteudo || ocupado || (!rascunhoRef.current && tituloRef.current === null)) return;
    if (det.estado === 'enviado' && (await perguntar(P.PERGUNTA_DE_SALVAR_ENVIADO)) === null) return;
    setOcupado('salvar');
    try {
      const r = await postar<{ planejamento?: P.Detalhe; avisos?: string[] }>(P.corpoDeSalvar({ ...det, titulo: tituloRef.current ?? det.titulo }, conteudo)), pendentes = P.revisoesPendentes(conteudo.pecas);
      if (pendentes.length && r.planejamento && ['revisar', 'ajustes'].includes(r.planejamento.estado)) {
        const novo = (await pedir<{ planejamento?: P.Detalhe }>(`${ROTA}&acao=detalhe&id=${encodeURIComponent(det.id)}`)).planejamento, pecas = novo?.conteudo?.pecas || [];
        if (pecas.length === (conteudo.pecas || []).length) for (const x of pendentes) { const assinatura = pecas[x.posicao]?.assinatura; if (assinatura) await postar(P.corpos.revisar(det.id, { assinatura, estado: x.estado, nota: x.nota })).catch(() => undefined); }
      }
      if (ultimo.current) { const ordenadas = [...(conteudo.pecas || [])].sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999')); irPara.current = { n: ordenadas.indexOf(conteudo.pecas![ultimo.current.indice]) + 1, modo: ultimo.current.modo }; }
      avisar(P.avisoDeSalvo(det.estado), { ms: 4000 }); (r.avisos || []).forEach((a) => avisar(a, { tipo: 'info', ms: 9000 }));
      ultimo.current = null; setRascunho(null); setTituloNovo(null); recarregar();
    } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 8000 }); } finally { setOcupado(''); }
  }
  const salvarRef = useRef(salvar); salvarRef.current = salvar;
  useEffect(() => { const tecla = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void salvarRef.current(); } }; addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla); }, []);
  const fecharRef = useRef<() => Promise<void>>(async () => undefined);
  const descartar = () => { ultimo.current = null; setRascunho(null); setTituloNovo(null); setSemente((n) => n + 1); };
  async function fechar() { if (document.querySelector('.v3-popover')) return; if ((rascunhoRef.current || tituloRef.current !== null) && (await perguntar({ ...P.SAIR_SEM_SALVAR, perigo: true })) === null) return; aoFechar(); }
  async function fazer(rotulo: string, corpo: { acao: string } & Record<string, unknown>, aviso: string) {
    setOcupado(rotulo);
    try { await postar(corpo); avisar(aviso, { ms: 5000 }); recarregar(); return true; } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 8000 }); return false; } finally { setOcupado(''); }
  }
  async function acionar(a: P.Acao) {
    if (!d) return;
    if (a === 'mandar' || a === 'link_novo') { setLink(null); setPasso('mandar'); return; }
    if (a === 'cadastrar') { setPasso('cadastro'); return; }
    if (a === 'aprovar' || a === 'aprovar_cadastrar') { if ((await perguntar(P.perguntaDeAprovar(d))) === null) return; if ((await fazer('aprovar', P.corpos.aprovar(d.id, d.versao), 'Planejamento aprovado.')) && a === 'aprovar_cadastrar') setPasso('cadastro'); return; }
    if (a === 'reabrir') { if (d.estado === 'enviado' && (await perguntar(P.PERGUNTA_DE_REABRIR)) === null) return; await fazer('reabrir', P.corpos.estado(d.id, 'revisar'), 'Reaberto para edição.'); return; }
    if (a === 'ja_cadastrei') await fazer('ja_cadastrei', P.corpos.estado(d.id, 'cadastrado'), 'Marcado como cadastrado.');
  }
  async function mandar() {
    if (!d) return; setOcupado('mandar');
    try { const r = await postar<{ link?: string; avisos?: string[] }>(P.corpos.enviar(d.id, email)); setLink({ link: r.link || '', avisos: r.avisos || [] }); setPasso(''); recarregar(); }
    catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 8000 }); } finally { setOcupado(''); }
  }
  async function cadastrar() {
    if (!d) return; const r = P.resumoDoCadastro(d, nomeDe); setOcupado('cadastrar');
    try { const resp = await postar<{ criadas?: unknown[] }>(P.corpos.cadastrar(d.id, d.versao, r.destinos)); avisar(P.avisoDoCadastro(resp.criadas?.length ?? r.n, d.cliente), { ms: 6000 }); setPasso(''); void atualizarPecas().catch(() => undefined); recarregar(); }
    catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); } finally { setOcupado(''); }
  }
  async function comentar() { if (!d || !comentario.trim()) return; if (await fazer('comentar', P.corpos.comentar(d.id, comentario), 'Comentário registrado.')) setComentario(''); }
  const copiar = (texto: string) => { if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(texto).then(() => avisar('Copiado.', { ms: 3000 })).catch(() => avisar('Não deu para copiar; selecione o link e copie.', { tipo: 'erro' })); else avisar('Não deu para copiar; selecione o link e copie.', { tipo: 'erro' }); };

  fecharRef.current = fechar;
  if (pecaAberta) return null; // a peça criada abre por cima; a janela volta quando ela fecha
  const drive = d ? P.linkDoDrive(d) : { doc: '', pdf: '' }, criadas = d ? P.demandasCriadas(d) : { titulo: '', itens: [] }, lista = d ? P.acoes(d) : [], cad = d && passo === 'cadastro' ? P.resumoDoCadastro(d, nomeDe) : null;
  return (
    <Janela titulo={`Planejamento · ${d?.cliente || cliente}`} sub={d ? `${P.mesComAno(P.mesDe(d))} · versão ${d.versao} · ${P.ondeDe(d.estado).nome}` : 'abrindo o planejamento'} aoFechar={() => void fechar()} largura={1180}
      pe={d && !passo && aba !== 'marca' ? (!d.pode_editar ? <small>{P.SO_HEAD}</small> : sujo ? <>
        <small aria-live="polite">Alterações não salvas · Ctrl+S salva</small><button type="button" className="v3-botao" disabled={Boolean(ocupado)} onClick={descartar}>Descartar</button>
        <button type="button" className="v3-botao" data-tipo="acao" disabled={Boolean(ocupado)} onClick={() => void salvar()}>{ocupado === 'salvar' ? 'Salvando…' : 'Salvar alterações'}</button></> : <>
        <small>{['revisar', 'ajustes'].includes(d.estado) ? P.DICA_DA_REVISAO : P.fraseDoEstado(d.estado)}</small>
        {lista.map((a) => <button key={a.id} type="button" className="v3-botao" data-tipo={a.principal ? 'acao' : undefined} disabled={Boolean(ocupado)} onClick={() => void acionar(a.id)}>{ocupado === a.id ? 'Aguarde…' : a.texto}</button>)}</>) : undefined}>
      {!d ? <div className="v3-ap-vazio" role={detalhe.erro ? 'alert' : 'status'}>{detalhe.erro ? <><b>Não foi possível abrir</b><p>{detalhe.erro.message}</p></> : <p>Abrindo o planejamento…</p>}</div> : (
        <div className="v3-pl">
          <div className="v3-pl-topo">
            <div className="v3-pj-etapas">{P.ETAPAS_DA_JANELA(d.estado).map((e) => <span key={e.nome} data-feita={e.feita ? '' : undefined} data-vez={e.daVez ? '' : undefined}>{e.feita ? '✓ ' : ''}{e.nome}</span>)}{P.placar(d.estado, revisao).map((t) => <em key={t}>{t}</em>)}</div>
            <div className="v3-pn-abas" role="tablist" aria-label="Partes do planejamento">
              <button type="button" role="tab" className="v3-ficha" aria-selected={aba === 'documento'} aria-pressed={aba === 'documento'} onClick={() => void setAba('documento')}>Documento</button>
              <button type="button" role="tab" className="v3-ficha" aria-selected={aba === 'historico'} aria-pressed={aba === 'historico'} onClick={() => void setAba('historico')}>Histórico</button>
              {edita && <button type="button" role="tab" className="v3-ficha" aria-selected={aba === 'editar'} aria-pressed={aba === 'editar'} onClick={() => void setAba('editar')}>Editar o mês</button>}
              {d.pode_editar && <button type="button" role="tab" className="v3-ficha" aria-selected={aba === 'marca'} aria-pressed={aba === 'marca'} onClick={() => void setAba('marca')}>Marca do cliente</button>}
              {drive.doc && <a className="v3-ficha" href={drive.doc} target="_blank" rel="noopener noreferrer">Documento no Drive ↗</a>}{drive.pdf && <a className="v3-ficha" href={drive.pdf} target="_blank" rel="noopener noreferrer">PDF ↗</a>}
            </div>
          </div>
          {d.resposta_texto && d.estado === 'ajustes' && <p className="v3-pl-pedido"><b>{d.resposta_nome || 'O cliente'} pediu ajustes</b> “{d.resposta_texto}”</p>}
          {link && <div className="v3-ap-pronto v3-pl-link"><b>Pronto. Mande para o cliente no WhatsApp:</b>
            <span><input readOnly value={link.link} aria-label="Link do planejamento para o cliente" onFocus={(e) => e.target.select()} /><button type="button" className="v3-botao" data-tipo="tinta" onClick={() => copiar(link.link)}>Copiar</button>
              <a className="v3-botao" href={`https://wa.me/?text=${encodeURIComponent(P.textoDoWhatsapp(P.mesDe(d), link.link, false))}`} target="_blank" rel="noopener noreferrer">Abrir no WhatsApp ↗</a></span>
            <small>Link direto, sem login (vale 30 dias). {P.NOTA_DO_LINK}</small>{link.avisos.map((a) => <small key={a} data-tom="alerta">{a}</small>)}</div>}
          {criadas.titulo && <details className="v3-pl-criadas"><summary>{criadas.titulo}</summary><div>{criadas.itens.map((i) => <button key={i.id} type="button" className="v3-dm-link" onClick={() => abrirPeca(i.id)}>{i.nome} · {i.quando}</button>)}</div></details>}

          {passo === 'mandar' ? (
            <div className="v3-pl-passo">
              <b>Mandar para o cliente</b>
              {P.avisoAntesDeMandar(revisao) && <p className="v3-pj-aviso">{P.avisoAntesDeMandar(revisao)}</p>}
              <label className="v3-pl-caixa"><input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} />Mandar cópia para o e-mail do cliente{d.cliente_email ? ` (${d.cliente_email})` : ''}</label>
              <p className="v3-dm-nota">Gera o link do cliente (vale 30 dias) e salva o documento e o PDF no Drive. {P.NOTA_DO_LINK}</p>
              <span><button type="button" className="v3-botao" disabled={Boolean(ocupado)} onClick={() => setPasso('')}>Voltar</button><button type="button" className="v3-botao" data-tipo="acao" disabled={Boolean(ocupado)} onClick={() => void mandar()}>{ocupado === 'mandar' ? 'Gerando…' : 'Gerar link e salvar no Drive →'}</button></span>
            </div>
          ) : cad ? (
            <div className="v3-pl-passo">
              <b>{cad.titulo}</b>{cad.texto.map((t) => <p key={t.slice(0, 20)} className="v3-dm-nota">{t}</p>)}
              <ul className="v3-pl-destinos">{cad.linhas.map((l) => <li key={l.formato}><b>{l.formato}</b><span className="v3-ficha">{l.status}</span>{l.captacao && <span className="v3-ficha">{l.captacao}</span>}<em>{l.destino}</em><p>{l.quem}</p><small>{l.dias}</small></li>)}</ul>
              <span><button type="button" className="v3-botao" disabled={Boolean(ocupado)} onClick={() => setPasso('')}>Voltar</button><button type="button" className="v3-botao" data-tipo="acao" disabled={Boolean(ocupado) || !cad.n} onClick={() => void cadastrar()}>{ocupado === 'cadastrar' ? 'Cadastrando…' : 'Cadastrar agora'}</button></span>
            </div>
          ) : aba === 'editar' && edita ? (
            <Editor conteudo={(rascunho || d.conteudo || {}) as P.ConteudoDoMes} titulo={tituloNovo ?? d.titulo ?? ''} mes={d.mes} aoMudar={(c) => setRascunho(c)} aoTitulo={setTituloNovo} />
          ) : aba === 'marca' && d.pode_editar ? (
            <Marca d={d} aoSalvar={(voltar) => { recarregar(); setSemente((n) => n + 1); if (voltar) setAbaCrua('documento'); }} />
          ) : aba === 'historico' ? (
            <div className="v3-pl-historico">
              <div className="v3-pl-comentar"><textarea rows={2} maxLength={4000} value={comentario} aria-label="Comentário para a equipe" placeholder="Escreva para a equipe (o agente também lê). Ex.: trocar a peça do dia 12 por um Reels" onChange={(e) => setComentario(e.target.value)} /><button type="button" className="v3-botao" data-tipo="tinta" disabled={Boolean(ocupado) || !comentario.trim()} onClick={() => void comentar()}>Comentar</button></div>
              {d.eventos?.length ? <ol>{d.eventos.map((e, i) => <li key={`${e.em}${i}`}><b>{P.nomeDoEvento(e.tipo)}</b><small>{P.linhaDoEvento(e)}</small>{e.texto && <p>{e.texto}</p>}</li>)}</ol> : <p className="v3-dm-nota">Sem histórico ainda.</p>}
            </div>
          ) : erroDoDoc ? <div className="v3-ap-vazio" role="alert"><b>Não foi possível montar o documento</b><p>{erroDoDoc}</p></div>
            : !html ? <div className="v3-ap-vazio" role="status"><p>Abrindo o documento…</p></div>
            : <iframe key={semente} ref={quadro} className="v3-pj-doc" title="Documento do planejamento" onLoad={() => { if (irPara.current) { quadro.current?.contentWindow?.postMessage({ vybe: 'planejamento-ir', ...irPara.current }, '*'); irPara.current = null; } }} sandbox="allow-scripts allow-forms allow-popups allow-modals" srcDoc={html} />}
        </div>)}
    </Janela>
  );
}
