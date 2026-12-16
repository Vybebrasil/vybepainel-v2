// A gaveta da peça (renderWorkspaceDrawer, vybe-gaveta.js:484; inventário hoje-minhas-tarefas.md §5): cabeçalho com o
// título que se renomeia no lugar, status, datas e responsável; quatro abas (Resumo, Arquivos, Conversa, Histórico); e o
// pé com o recado rápido, "Passar bastão" e o botão de mandar para o próximo status. Nada é otimista: a tela relê a peça
// depois de cada gravação.
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { avisar } from '../../casca/avisos';
import { iniciais } from '../../casca/Topo';
import { abrirPortao, mensagemDe, pedirStatus } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { enviarArquivo, recusaDoEnvio } from '../../dados/arquivos';
import { ajustarPeca, atualizarPecas, gravarNaPeca, tirarDaLista, usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { mola } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { ImagemGrande, useAdiantar } from '../../pecas/ImagemGrande';
import { Janela } from '../../pecas/Janela';
import '../../pecas/arquivos.css';
import { Popover } from '../../pecas/Popover';
import { semGrito, type Peca } from '../../regras/fila.ts';
import { CAMPOS_QUE_DISPARAM_AUTOMACAO, DIAS_NO_ARQUIVO, PRAZO_OURO, camposDaFicha, corpoArquivar, corpoCampoDaFicha, corpoDatas, corpoRestaurar, leituraDoPrazoDeOuro, notaDoPlanejamento, prazoDeOuroDe } from '../../regras/peca.ts';
import { corpoComentario } from '../../regras/corpos.ts';
import { OBJETIVOS, corpoClientes, corpoClientesOpcoes, corpoDoItem, corpoObjetivo } from '../../regras/peca.ts';
import { ETAPAS_DA_PECA, contextoDaEtapa, corpoApagar, corpoBriefing, corpoBruto, corpoCorrigir, corpoDaAtualizacao, corpoLinkDeEntrega, corpoRecado, corpoSubitem, corpoTitulo, destinoDoBastao, doSistema, duracao, etapaDaPeca, possoMexer, precisaDeBruto, seloDeAtraso, subitemFeito, tempoPorEtapa, tipoDaAtualizacao, type Atualizacao, type Detalhe } from '../../regras/peca.ts';
import { linkValido, proximoStatus } from '../../regras/portoes.ts';
import { DonoDaLinha, StatusDaLinha, useFluxos } from '../hoje/Controles';
import './gaveta.css';
import { LerBriefing } from './LerBriefing';

import { abrirPeca, focoDaPeca, usePecaAberta, type FocoDaPeca } from './aberta';

const ABAS = ['Resumo', 'Arquivos', 'Conversa', 'Histórico'] as const;
type Aba = (typeof ABAS)[number];
const quando = (iso?: string) => { if (!iso) return ''; const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
type LogDaPeca = { itens?: { tipo: string; de?: string; para?: string; texto?: string; em: string; autor?: string }[] };

function Bloco({ titulo, lado, children }: { titulo: string; lado?: ReactNode; children: ReactNode }) {
  return <section className="v3-gv-bloco"><header><h3>{titulo}</h3>{lado}</header>{children}</section>;
}

// O editor de datas (openPlanningEditor, vybe-datas.js:81): prazo e veiculação juntos, com a leitura do Prazo de Ouro.
// Fora do padrão, pede o motivo. Grava as duas datas num pedido só e registra a nota no histórico.
function EditorDeDatas({ d, aoFechar, aoGravar }: { d: Peca; aoFechar: () => void; aoGravar: () => void }) {
  const [prazo, setPrazo] = useState(d.prazo_iso);
  const [veic, setVeic] = useState(d.veiculacao_iso);
  const [motivo, setMotivo] = useState('');
  const [indo, setIndo] = useState(false);
  const leitura = leituraDoPrazoDeOuro(prazo, veic), fora = leitura.estado === 'risco' || leitura.estado === 'folga';
  const salvar = async () => {
    if (!prazo || !veic) return avisar('Preencha Prazo e Veiculação para manter o planejamento completo.', { tipo: 'info' });
    if (prazo !== prazoDeOuroDe(veic) && !motivo.trim()) return avisar(`O Prazo de Ouro é ${PRAZO_OURO} dias antes da veiculação. Aplique o padrão ou registre o motivo da exceção.`, { tipo: 'info', ms: 7000 });
    if (prazo === d.prazo_iso && veic === d.veiculacao_iso) return aoFechar();
    setIndo(true);
    try {
      await gravarNaPeca(corpoDatas(d.id, prazo, veic));
      ajustarPeca(d.id, d.origem === 'solicitacao' ? { prazo_iso: prazo, conclusao_iso: veic, veiculacao_iso: veic } : { prazo_iso: prazo, veiculacao_iso: veic });
      void gravarNaPeca(corpoComentario(d.id, notaDoPlanejamento({ prazoAntes: d.prazo_iso, prazo, veicAntes: d.veiculacao_iso, veiculacao: veic, motivo: motivo.trim(), quando: new Date().toLocaleString('pt-BR') }))).catch(() => {});
      avisar(prazo > veic ? '✓ Planejamento atualizado · atenção: o prazo ficou DEPOIS da veiculação' : '✓ Planejamento atualizado no Vybe OS', prazo > veic ? { tipo: 'info', ms: 8000 } : {});
      aoGravar(); aoFechar();
    } catch (e) { setIndo(false); avisar(`Não foi possível atualizar o planejamento: ${mensagemDe(e)}`, { tipo: 'erro' }); }
  };
  return (
    <Janela titulo={semGrito(d.nome) || 'Sem título'} sub={[d.cliente || 'Sem cliente', d.status].filter(Boolean).join(' · ')} aoFechar={aoFechar} largura={520}
      pe={<><small>Prazo de Ouro · {PRAZO_OURO} dias antes do ar</small><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="tinta" disabled={indo} onClick={() => void salvar()}>{indo ? 'Salvando…' : 'Salvar'}</button></>}>
      <div className="v3-gv-datas">
        <label className="v3-campo-f">Prazo de produção<input data-foco="" type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} /></label>
        <span aria-hidden="true">→</span>
        <label className="v3-campo-f">{d.origem === 'solicitacao' ? 'Conclusão · data do cliente' : 'Veiculação · data do cliente'}<input type="date" value={veic} onChange={(e) => setVeic(e.target.value)} /></label>
      </div>
      <div className="v3-gv-ouro" data-estado={leitura.estado} role="status">
        <span><b>{leitura.titulo}</b><small>{leitura.texto}</small></span>
        {leitura.alvo && leitura.estado !== 'ok' && <button type="button" className="v3-ficha" onClick={() => setPrazo(leitura.alvo)}>Usar {leitura.alvo.slice(8, 10)}/{leitura.alvo.slice(5, 7)}</button>}
      </div>
      {fora && <label className="v3-campo-f">Por que fora do padrão? · fica no histórico da peça<textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: urgência aprovada; o cliente mudou a campanha." /></label>}
    </Janela>
  );
}

function Conteudo({ id, fechar }: { id: string; fechar: () => void }) {
  const { pecas, pessoas, statusDe, quadroDe } = usePecas();
  const { estado } = useSessao();
  const eu = estado.fase === 'dentro' ? estado.pessoa : null;
  const hoje = useHoje();
  const fluxos = useFluxos();
  const chave = `/api/painel?area=peca&item=${encodeURIComponent(id)}`;
  const consulta = useConsulta<Detalhe>(chave, { validade: 20_000 });
  const det = consulta.dados;
  // A peça da lista dá o status, as datas e os responsáveis vivos; fora da lista, abre com o mínimo do detalhe.
  const daLista = pecas.find((p) => p.id === id);
  const d: Peca | null = daLista || (det ? {
    id, nome: det.name || '', cliente: [det.ficha?.cliente].flat().filter(Boolean)[0] || '', clientes: [det.ficha?.cliente].flat().filter(Boolean) as string[], formato: det.ficha?.formato || '', grupo: det.ficha?.grupo || '',
    grupo_id: det.ficha?.grupo_id || '', status: det.ficha?.status || '', status_chave: '', status_color: '', prazo_iso: String(det.ficha?.prazo || '').slice(0, 10), veiculacao_iso: String(det.ficha?.veiculacao || '').slice(0, 10),
    responsavel_ids: [], responsaveis: det.ficha?.responsaveis ? det.ficha.responsaveis.split(', ') : [], tem_briefing: det.tem_briefing ?? null, origem: 'conteudo' } : null);
  const [aba, setAba] = useState<Aba>(focoDaPeca() === 'arquivos' ? 'Arquivos' : 'Resumo');
  const [ocupado, setOcupado] = useState(false);
  const [recado, setRecado] = useState('');
  const [editando, setEditando] = useState<'' | 'titulo' | 'briefing' | 'bruto'>('');
  const [focoPendente, setFocoPendente] = useState<FocoDaPeca>(focoDaPeca());
  const [previa, setPrevia] = useState(-1);
  const [lendo, setLendo] = useState(false);
  // Com a prévia aberta, as outras páginas já vêm buscadas.
  useAdiantar(previa >= 0 ? (det?.assets || []).map((a) => a.public_url || a.url || '') : [], previa);
  const [progresso, setProgresso] = useState('');
  const [clientesMenu, setClientesMenu] = useState<{ ancora: HTMLElement; opcoes: { id: string; nome: string; selecionado: boolean }[] } | null>(null);
  // O objetivo de cada peça vem do módulo Conteúdo (GET /api/painel?area=conteudo_modulo).
  const modulo = useConsulta<{ objetivos?: Record<string, string> }>('/api/painel?area=conteudo_modulo&acao=objetivos', { validade: 5 * 60_000 });
  const [menuDoItem, setMenuDoItem] = useState<{ ref: string; tipo: 'status' | 'quem'; ancora: HTMLElement } | null>(null);
  const [rascunho, setRascunho] = useState('');
  const [link, setLink] = useState('');
  const [novoItem, setNovoItem] = useState('');
  const [corrigindo, setCorrigindo] = useState<{ id: string; texto: string } | null>(null);
  const [verLog, setVerLog] = useState(false);
  const [datas, setDatas] = useState(false);
  const [mais, setMais] = useState(false);
  const [renomeando, setRenomeando] = useState<{ ref: string; titulo: string } | null>(null);
  const botaoMais = useRef<HTMLButtonElement>(null), campoArquivo = useRef<HTMLInputElement>(null);
  const log = useConsulta<LogDaPeca>(verLog ? `${chave}&log=1` : null, { validade: 60_000 });

  const fecharLeitura = useCallback(() => setLendo(false), []);
  // Toda gravação da gaveta: manda, avisa, relê a peça e a lista. Devolve true quando gravou.
  const gravar = useCallback(async (corpo: Record<string, unknown>, feito: string, falha: string): Promise<boolean> => {
    if (ocupado) return false; setOcupado(true);
    try { await gravarNaPeca(corpo); avisar(feito); consulta.recarregar(); void atualizarPecas(); return true; }
    catch (e) { avisar(`${falha}: ${mensagemDe(e)}`, { tipo: 'erro' }); return false; }
    finally { setOcupado(false); }
  }, [ocupado, consulta]);

  // O botão da linha pediu o briefing ou o bruto: com briefing, abre a leitura; sem conteúdo ainda, a gaveta já abre editando (como abrirBriefing).
  useEffect(() => {
    if (!det || !focoPendente) return;
    if (focoPendente === 'briefing') { if (det.briefing) setLendo(true); else { setRascunho(''); setEditando('briefing'); } }
    if (focoPendente === 'bruto' && !det.material_bruto) { setRascunho(''); setEditando('bruto'); }
    setFocoPendente('');
  }, [det, focoPendente]);

  if (!d) return consulta.erro
    ? <div className="v3-gv-estado" role="alert"><b>Não foi possível carregar a peça.</b><span>{consulta.erro.message}</span><button type="button" className="v3-botao" onClick={consulta.recarregar}>Tentar de novo</button><button type="button" className="v3-botao" onClick={fechar}>Fechar</button></div>
    : <div className="v3-gv-estado" aria-busy="true"><div className="v3-esqueleto" style={{ height: 28, width: '70%' }} /><div className="v3-esqueleto" style={{ height: 16, width: '45%' }} /><div className="v3-esqueleto" style={{ height: 220, width: '100%' }} /><span>Carregando a peça</span></div>;

  const catalogo = statusDe[d.origem], fluxo = fluxos.dados?.fluxo?.boards?.[quadroDe[d.origem]];
  const proximo = proximoStatus(d.status, catalogo, fluxo);
  const etapa = etapaDaPeca(d.status), atraso = seloDeAtraso(d.prazo_iso, d.status, hoje);
  const updates = det?.updates || [], conversa = updates.filter((u) => !String(u.body || '').includes('Vybe OS · Contexto de status'));
  const contexto = contextoDaEtapa(updates), anexos = det?.assets || [], subitens = det?.subitens || [], tempos = tempoPorEtapa(det?.activity_logs);
  const contagem: Partial<Record<Aba, number>> = { Arquivos: anexos.length, Conversa: updates.length };
  const salvarTitulo = async () => { const t = rascunho.trim(); setEditando(''); if (t && t !== d.nome) await gravar(corpoTitulo(id, t), '✓ Título atualizado', 'Não foi possível renomear'); };
  const editarBriefing = () => { setLendo(false); setAba('Resumo'); setRascunho(det?.briefing || ''); setEditando('briefing'); };
  const salvarBriefing = async () => { if (await gravar(corpoBriefing(id, rascunho), rascunho.trim() ? '✓ Briefing salvo' : '✓ Briefing apagado', 'Não foi possível salvar o briefing')) setEditando(''); };
  const salvarBruto = async () => { const l = rascunho.trim(); if (!linkValido(l)) return avisar('Use um link válido começando com https:// ou deixe o campo em branco.', { tipo: 'info' }); if (await gravar(corpoBruto(id, l), l ? '✓ Material bruto registrado' : '✓ Link do material bruto removido', 'Não foi possível registrar o material bruto')) setEditando(''); };
  const registrarLink = async (e: FormEvent) => { e.preventDefault(); const l = link.trim(); if (!/^https?:\/\//i.test(l)) return avisar('Cole um link começando com https://', { tipo: 'info' }); if (await gravar(corpoLinkDeEntrega(id, l), '✓ Link de entrega registrado no Vybe OS', 'Não foi possível registrar o link')) setLink(''); };
  const comentar = async (e: FormEvent) => { e.preventDefault(); if (!recado.trim()) return avisar('Escreva uma atualização antes de enviar.', { tipo: 'info' }); const texto = recado; if (await gravar(corpoRecado(id, texto), '✓ Atualização registrada no Vybe OS', 'Não foi possível registrar')) setRecado((r) => (r === texto ? '' : r)); };
  const copiarLink = async () => { try { await navigator.clipboard.writeText(`${location.origin}/?atividade=${encodeURIComponent(id)}`); avisar('Link da atividade copiado'); } catch { avisar('Não deu para copiar o link neste navegador.', { tipo: 'info' }); } };
  const rotuloData = (iso: string) => (!iso ? '—' : iso === hoje ? 'hoje' : `${iso.slice(8, 10)}/${iso.slice(5, 7)}`);
  // Arquivar: sai das listas e fica no arquivo, de onde volta pelo Desfazer (removerPeca, vybe-peca.js:112).
  const arquivar = async () => {
    setMais(false);
    const motivo = await perguntar({ titulo: `Arquivar “${d.nome}”?`, texto: `Ela sai das listas e fica no arquivo por ${DIAS_NO_ARQUIVO} dias, de onde volta com um clique.`, confirmar: 'Arquivar', perigo: true, campo: { dica: 'Por que está arquivando? (opcional, fica no histórico)' } });
    if (motivo === null) return;
    try {
      await gravarNaPeca(corpoArquivar(id, motivo)); tirarDaLista(id); fechar();
      avisar(`“${d.nome}” foi para o arquivo`, { ms: 9000, desfazer: () => { void gravarNaPeca(corpoRestaurar(id)).then(() => { avisar('✓ Atividade restaurada'); void atualizarPecas(); }).catch((e) => avisar(`Não foi possível restaurar: ${mensagemDe(e)}`, { tipo: 'erro' })); } });
    } catch (e) { avisar(`Não foi possível arquivar: ${mensagemDe(e)}`, { tipo: 'erro' }); }
  };
  // Um campo da ficha: grava, avisa a automação que rodou (ou que nenhuma se aplicou, na captação) e relê.
  const salvarCampo = async (campo: Parameters<typeof corpoCampoDaFicha>[1], valor: string) => {
    if (ocupado) return; setOcupado(true);
    try {
      const r = await gravarNaPeca<{ ok: boolean; automacoes?: { nome: string }[] }>(corpoCampoDaFicha(id, campo, valor));
      avisar(`✓ ${campo.replace('_', ' ')} atualizado`, { ms: 3500 });
      if (r.automacoes?.length) avisar(`Automação: ${r.automacoes.map((a) => a.nome).join(' · ')}`, { tipo: 'info', ms: 7000 });
      else if (CAMPOS_QUE_DISPARAM_AUTOMACAO.includes(campo)) avisar('Nenhuma automação se aplicou a essa mudança.', { tipo: 'info', ms: 7000 });
      void atualizarPecas();
    } catch (e) { avisar(`Não foi possível salvar: ${mensagemDe(e)}`, { tipo: 'erro' }); }
    finally { setOcupado(false); consulta.recarregar(); }
  };
  // Enviar arquivo de até 3 MB (um pedido só, em base64, como enviarArquivoDaPeca) e remover (vai para a lixeira do Drive).
  const enviarArquivos = async (lista: FileList | null) => {
    const arquivos = [...(lista || [])]; if (!arquivos.length || ocupado) return;
    setOcupado(true); let feitos = 0;
    for (const a of arquivos) {
      const recusa = recusaDoEnvio(a); if (recusa) { avisar(`${a.name}: ${recusa}`, { tipo: 'info', ms: 8000 }); continue; }
      try { setProgresso(`Enviando ${a.name}…`); await enviarArquivo(id, a, (pct) => setProgresso(`Enviando ${a.name} · ${pct}%`)); feitos++; }
      catch (e) { avisar(`${a.name}: ${mensagemDe(e)}`, { tipo: 'erro' }); }
    }
    if (feitos) avisar(feitos === 1 ? '✓ Arquivo anexado no Drive da Vybe' : `✓ ${feitos} arquivos anexados no Drive da Vybe`);
    setProgresso(''); setOcupado(false); consulta.recarregar(); if (campoArquivo.current) campoArquivo.current.value = '';
  };
  // O objetivo: tocar marca; tocar no marcado tira.
  const objetivoAtual = modulo.dados?.objetivos?.[id] || '';
  const trocarObjetivo = async (o: string) => {
    if (ocupado) return; setOcupado(true);
    try { await gravarNaPeca(corpoObjetivo(id, objetivoAtual, o)); avisar('✓ Objetivo atualizado', { ms: 3000 }); modulo.recarregar(); }
    catch (e) { avisar(`Não foi possível salvar o objetivo: ${mensagemDe(e)}`, { tipo: 'erro' }); }
    finally { setOcupado(false); }
  };
  // Os clientes da peça: o servidor diz quais existem e quais estão marcados; salvar manda a lista inteira.
  const abrirClientes = async (ancora: HTMLElement) => {
    try { const r = await gravarNaPeca<{ ok: boolean; clientes?: { id: string; nome: string; selecionado: boolean }[] }>(corpoClientesOpcoes(id)); setClientesMenu({ ancora, opcoes: r.clientes || [] }); }
    catch (e) { avisar(`Não foi possível ler os clientes: ${mensagemDe(e)}`, { tipo: 'erro' }); }
  };
  const salvarClientes = async () => {
    if (!clientesMenu) return; const ids = clientesMenu.opcoes.filter((c) => c.selecionado).map((c) => c.id);
    if (!ids.length) return avisar('A peça precisa de pelo menos um cliente.', { tipo: 'info' });
    if (await gravar(corpoClientes(id, ids), '✓ Clientes atualizados', 'Não foi possível salvar os clientes')) setClientesMenu(null);
  };
  const removerArquivo = async (a: { local_id?: number; name?: string }) => {
    if ((await perguntar({ titulo: 'Remover este arquivo?', texto: `${a.name || 'O arquivo'} vai para a lixeira do Drive.`, confirmar: 'Remover', perigo: true })) === null) return;
    try { await pedir('/api/painel?area=peca', { method: 'DELETE', body: JSON.stringify({ item: id, arquivo_id: a.local_id }) }); avisar('✓ Arquivo movido para a lixeira do Drive'); consulta.recarregar(); }
    catch (e) { avisar(`Não foi possível remover: ${mensagemDe(e)}`, { tipo: 'erro' }); }
  };
  const ferramentas = (u: Atualizacao) => possoMexer(u, eu) && (
    <span className="v3-gv-ferr">
      {corpoDaAtualizacao(u).length >= 40 && <button type="button" onClick={() => void gravar(corpoBriefing(id, corpoDaAtualizacao(u)), '✓ Briefing salvo', 'Não foi possível salvar o briefing')}>Usar como briefing</button>}
      <button type="button" onClick={() => setCorrigindo({ id: u.update_id!, texto: corpoDaAtualizacao(u) })}>Corrigir</button>
      <button type="button" onClick={async () => { if ((await perguntar({ titulo: 'Apagar esta atualização?', texto: 'Ela sai do histórico da peça.', confirmar: 'Apagar', perigo: true })) !== null) void gravar(corpoApagar(id, u.update_id!), '✓ Atualização apagada', 'Não foi possível apagar'); }}>Apagar</button>
    </span>
  );
  const atualizacao = (u: Atualizacao, i: number) => (
    <li key={u.update_id || i} className="v3-gv-fala" data-sistema={doSistema(u) ? '' : undefined}>
      <header><i aria-hidden="true">{iniciais(u.creator?.name || 'VO')}</i><b>{u.creator?.name || 'Vybe OS'}</b><small>{tipoDaAtualizacao(u)} · {quando(u.created_at)}{u.editado_em ? ' · editado' : ''}</small>{ferramentas(u)}</header>
      {corrigindo?.id === u.update_id ? (
        <form onSubmit={async (e) => { e.preventDefault(); if (await gravar(corpoCorrigir(id, corrigindo!.id, corrigindo!.texto), '✓ Atualização corrigida', 'Não foi possível corrigir')) setCorrigindo(null); }}>
          <textarea autoFocus rows={3} value={corrigindo!.texto} onChange={(e) => setCorrigindo({ id: corrigindo!.id, texto: e.target.value })} />
          <span><button type="button" className="v3-ficha" onClick={() => setCorrigindo(null)}>Cancelar</button><button type="submit" className="v3-ficha" aria-pressed="true">Salvar</button></span>
        </form>
      ) : <p>{corpoDaAtualizacao(u)}</p>}
    </li>
  );

  return (<>
    <header className="v3-gv-topo">
      <div className="v3-gv-linha1">
        <small>{d.origem === 'solicitacao' ? 'Solicitação' : 'Conteúdo'} · nº {id.replace(/^vybe:/, '')}</small>
        <button type="button" className="v3-ficha v3-ficha-vidro" onClick={() => void copiarLink()}>Copiar link</button>
        <button ref={botaoMais} type="button" className="v3-ficha v3-ficha-vidro" aria-haspopup="dialog" aria-expanded={mais} aria-label="Mais ações" onClick={() => setMais((v) => !v)}>Mais ▾</button>
        <AnimatePresence>{mais && botaoMais.current && (
          <Popover ancora={botaoMais.current} aoFechar={() => setMais(false)} rotulo="Mais ações" largura={220}>
            <button type="button" className="v3-popover-item" onClick={() => { setMais(false); void copiarLink(); }}>Copiar link</button>
            <button type="button" className="v3-popover-item" onClick={() => { setMais(false); setAba('Histórico'); setVerLog(true); }}>Log de atividade</button>
            <hr />
            <button type="button" className="v3-popover-item" style={{ color: 'var(--d3-perigo)' }} onClick={() => void arquivar()}>Arquivar atividade</button>
          </Popover>)}</AnimatePresence>
        <button type="button" className="v3-janela-x" aria-label="Fechar a peça" onClick={fechar}>×</button>
      </div>
      {editando === 'titulo'
        ? <input className="v3-gv-titulo-campo" autoFocus value={rascunho} aria-label="Título da peça" onChange={(e) => setRascunho(e.target.value)} onBlur={() => void salvarTitulo()} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setEditando(''); } }} />
        : <h2><button type="button" title="Renomear" onClick={() => { setRascunho(d.nome); setEditando('titulo'); }}>{semGrito(d.nome) || 'Sem título'}</button></h2>}
      <p className="v3-gv-clientes">
        <button type="button" title="Trocar os clientes desta peça" onClick={(e) => void abrirClientes(e.currentTarget)}>{d.clientes.length ? d.clientes.join(' · ') : 'Sem cliente'}</button>{d.formato ? ` · ${d.formato}` : ''}
        {d.origem === 'conteudo' && <span className="v3-gv-objetivo" role="radiogroup" aria-label="Objetivo da peça">{OBJETIVOS.map(([o, nome]) => <button key={o} type="button" role="radio" aria-checked={objetivoAtual === o} disabled={ocupado} title={objetivoAtual === o ? 'Tirar o objetivo' : `Marcar como ${nome}`} onClick={() => void trocarObjetivo(o)}>{nome}</button>)}</span>}
      </p>
      <AnimatePresence>{clientesMenu && (
        <Popover ancora={clientesMenu.ancora} aoFechar={() => setClientesMenu(null)} rotulo="Clientes da peça" largura={270}>
          <h3>Clientes da peça</h3>
          {clientesMenu.opcoes.map((c) => <button key={c.id} type="button" className="v3-popover-item" role="checkbox" aria-checked={c.selecionado} onClick={() => setClientesMenu({ ...clientesMenu, opcoes: clientesMenu.opcoes.map((x) => (x.id === c.id ? { ...x, selecionado: !x.selecionado } : x)) })}>{c.nome}<em>{c.selecionado ? '✓' : ''}</em></button>)}
          {!clientesMenu.opcoes.length && <p>Nenhum cliente ativo no cadastro.</p>}
          <div className="v3-popover-pe"><span /><button type="button" className="v3-botao" disabled={ocupado} onClick={() => void salvarClientes()}>Salvar</button></div>
        </Popover>)}</AnimatePresence>
      <div className="v3-folha v3-gv-ficha">
        <StatusDaLinha d={d} catalogo={catalogo} fluxo={fluxo} />
        {atraso && <span className="v3-ficha" data-tom="perigo">{atraso}</span>}
        <span className="v3-tf-datas">
          <button type="button" data-tom={d.prazo_iso && etapa < 3 && d.prazo_iso < hoje ? 'perigo' : undefined} title="Prazo interno. Abrir o planejamento das datas" onClick={() => setDatas(true)}>prazo {rotuloData(d.prazo_iso)}</button>
          <button type="button" title={`${d.origem === 'solicitacao' ? 'Conclusão' : 'Veiculação'}. Abrir o planejamento das datas`} onClick={() => setDatas(true)}>{d.origem === 'solicitacao' ? 'concl.' : 'veic.'} {rotuloData(d.veiculacao_iso)}</button>
        </span>
        <AnimatePresence>{lendo && det?.briefing && <LerBriefing key="briefing" nome={semGrito(d.nome) || 'Sem título'} sub={[d.cliente, d.formato].filter(Boolean).join(' · ')} texto={det.briefing} bruto={det.material_bruto} aoEditar={editarBriefing} aoFechar={fecharLeitura} />}</AnimatePresence>
        <AnimatePresence>{datas && <EditorDeDatas key="datas" d={d} aoFechar={() => setDatas(false)} aoGravar={() => { consulta.recarregar(); void atualizarPecas(); }} />}</AnimatePresence>
        <DonoDaLinha d={d} pessoas={pessoas} />
        <ol className="v3-etapas" aria-label={`Etapa: ${ETAPAS_DA_PECA[etapa]}`}>{ETAPAS_DA_PECA.map((e, i) => <li key={e} data-feita={i < etapa ? '' : undefined} data-agora={i === etapa ? '' : undefined}>{e}</li>)}</ol>
      </div>
      <div className="v3-seg v3-gv-abas" role="tablist" aria-label="Partes da peça" onKeyDown={(e) => { const p = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (p) setAba(ABAS[(ABAS.indexOf(aba) + p + ABAS.length) % ABAS.length]); }}>
        {ABAS.map((a) => <button key={a} type="button" role="tab" aria-selected={aba === a} tabIndex={aba === a ? 0 : -1} onClick={() => setAba(a)}>{aba === a && <motion.span layoutId="gv-aba" className="v3-seg-marca" transition={mola.deslizar} />}<span>{a}{contagem[a] ? <b className="v3-num">{contagem[a]}</b> : null}</span></button>)}
      </div>
    </header>

    <div className="v3-folha v3-gv-corpo" role="tabpanel" aria-busy={consulta.carregando && !det}>
      {consulta.erro && !det && <div className="v3-gv-estado" role="alert"><b>Não foi possível carregar o detalhe.</b><span>{consulta.erro.message}</span><button type="button" className="v3-ficha" onClick={consulta.recarregar}>Tentar de novo</button></div>}
      {!det && !consulta.erro && <div className="v3-esqueleto" style={{ height: 240 }} />}
      {det && <motion.div key={aba} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={mola.assentar}>
        {aba === 'Resumo' && (<div className="v3-gv-resumo">
          <Bloco titulo="Briefing" lado={editando !== 'briefing' && <button type="button" className="v3-ficha" onClick={editarBriefing}>{det.briefing ? 'editar' : '+ adicionar'}</button>}>
            {editando === 'briefing' ? (<>
              <textarea autoFocus rows={8} value={rascunho} onChange={(e) => setRascunho(e.target.value)} aria-label="Briefing" />
              <p className="v3-gv-nota">Fica no histórico: quem salvou e quando.</p>
              <span className="v3-gv-acoes"><button type="button" className="v3-ficha" onClick={() => setEditando('')}>Cancelar</button><button type="button" className="v3-ficha" aria-pressed="true" disabled={ocupado} onClick={() => void salvarBriefing()}>Salvar</button></span>
            </>) : det.briefing ? (<>
              <button type="button" className="v3-gv-texto v3-gv-brief" title="Abrir o briefing inteiro" onClick={() => setLendo(true)}>{det.briefing.length > 260 ? `${det.briefing.slice(0, 260)}…` : det.briefing}</button>
              <button type="button" className="v3-botao v3-gv-brief-abrir" data-tipo="tinta" onClick={() => setLendo(true)}>Abrir briefing</button>
            </>) : <p className="v3-gv-vazio">Sem briefing.</p>}
          </Bloco>
          {contexto && <Bloco titulo="Contexto da etapa atual" lado={<small>{contexto.quem} · {quando(contexto.quando)}</small>}><p className="v3-gv-texto"><b>{contexto.destino}</b> · {contexto.motivo}</p>{contexto.quemFaz && <p className="v3-gv-nota">Próximo: {contexto.quemFaz}</p>}</Bloco>}
          {(precisaDeBruto(d.formato) || det.material_bruto) && <Bloco titulo="Material bruto" lado={editando !== 'bruto' && <button type="button" className="v3-ficha" onClick={() => { setRascunho(det.material_bruto || ''); setEditando('bruto'); }}>{det.material_bruto ? 'Trocar' : 'Registrar link'}</button>}>
            {editando === 'bruto' ? <span className="v3-gv-novo"><input autoFocus type="url" value={rascunho} onChange={(e) => setRascunho(e.target.value)} placeholder="Link do material bruto" aria-label="Link do material bruto" /><button type="button" className="v3-ficha" onClick={() => setEditando('')}>Cancelar</button><button type="button" className="v3-ficha" aria-pressed="true" disabled={ocupado} onClick={() => void salvarBruto()}>Salvar</button></span>
              : det.material_bruto ? <a className="v3-botao" style={{ justifySelf: 'start' }} href={det.material_bruto} target="_blank" rel="noopener noreferrer">Abrir material bruto ↗</a> : <p className="v3-gv-vazio">Sem pasta.</p>}
          </Bloco>}
          <Bloco titulo="Checklist" lado={subitens.length > 0 && <small className="v3-num">{subitens.filter(subitemFeito).length} de {subitens.length}</small>}>
            <ul className="v3-gv-check">
              {subitens.map((s) => (
                <li key={s.id} data-feito={subitemFeito(s) ? '' : undefined}><i style={{ ['--cor' as string]: s.status_cor || undefined }} aria-hidden="true" />
                  {renomeando?.ref === s.ref
                    ? <input autoFocus value={renomeando.titulo} aria-label="Nome do item" onChange={(e) => setRenomeando({ ref: s.ref, titulo: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setRenomeando(null); } }}
                        onBlur={async () => { const t = renomeando.titulo.trim(); setRenomeando(null); if (t && t !== s.titulo) await gravar(corpoSubitem.titulo(s.ref, t), '✓ Item renomeado', 'Não foi possível salvar a subdemanda'); }} />
                    : <button type="button" className="v3-gv-check-nome" title="Renomear" onClick={() => setRenomeando({ ref: s.ref, titulo: s.titulo })}>{s.titulo}</button>}
                  <span className="v3-gv-check-acoes">
                    <button type="button" className="v3-ficha" title="Status da tarefa" onClick={(e) => setMenuDoItem({ ref: s.ref, tipo: 'status', ancora: e.currentTarget })}>{s.status || 'sem status'}</button>
                    <input type="date" aria-label={`Prazo de ${s.titulo}`} title="Prazo" defaultValue={String(s.prazo || '').slice(0, 10)} onChange={(e) => { if (e.target.value) void gravar(corpoDoItem.prazo(s.ref, e.target.value), '✓ Prazo do item atualizado', 'Não foi possível salvar a subdemanda'); }} />
                    <button type="button" className="v3-ficha" title="Responsáveis" onClick={(e) => setMenuDoItem({ ref: s.ref, tipo: 'quem', ancora: e.currentTarget })}>{s.responsaveis ? s.responsaveis.split(', ').map((n) => n.split(' ')[0]).join(', ') : 'ninguém'}</button>
                  </span>
                  <button type="button" aria-label={`Remover ${s.titulo}`} onClick={async () => { if ((await perguntar({ titulo: `Remover “${s.titulo}”?`, confirmar: 'Remover', perigo: true })) !== null) void gravar(corpoSubitem.remover(s.ref), '✓ Item removido', 'Não foi possível salvar a subdemanda'); }}>×</button></li>
              ))}
            </ul>
            <AnimatePresence>{menuDoItem && (() => {
              const item = subitens.find((x) => x.ref === menuDoItem.ref); if (!item) return null;
              return (
                <Popover key={menuDoItem.ref + menuDoItem.tipo} ancora={menuDoItem.ancora} aoFechar={() => setMenuDoItem(null)} rotulo={menuDoItem.tipo === 'status' ? 'Status da tarefa' : 'Responsáveis'} largura={230}>
                  {menuDoItem.tipo === 'status' ? (<>
                    <h3>Status da tarefa</h3>
                    {statusDe.solicitacao.filter((o) => o.ativa !== false).map((o) => <button key={o.chave} type="button" className="v3-popover-item" aria-current={o.rotulo === item.status} style={{ ['--cor' as string]: o.cor || undefined }}
                      onClick={() => { setMenuDoItem(null); void gravar(corpoDoItem.status(item.ref, o.chave), '✓ Status do item atualizado', 'Não foi possível salvar a subdemanda'); }}><i aria-hidden="true" />{o.rotulo}<em>{o.rotulo === item.status ? '✓' : ''}</em></button>)}
                    {!statusDe.solicitacao.length && <p>Sem a lista de status das solicitações.</p>}
                  </>) : (<>
                    <h3>Responsáveis</h3>
                    {[...pessoas].sort((a, b) => a.nome.localeCompare(b.nome)).map((p) => { const tem = (item.responsavel_ids || []).includes(p.id);
                      return <button key={p.id} type="button" className="v3-popover-item" role="checkbox" aria-checked={tem}
                        onClick={() => { setMenuDoItem(null); void gravar(corpoDoItem.responsaveis(item.ref, tem ? (item.responsavel_ids || []).filter((x) => x !== p.id) : [...(item.responsavel_ids || []), p.id]), '✓ Responsáveis do item atualizados', 'Não foi possível salvar a subdemanda'); }}>{p.nome}<em>{tem ? '✓' : ''}</em></button>; })}
                  </>)}
                </Popover>);
            })()}</AnimatePresence>
            <form className="v3-gv-novo" onSubmit={async (e) => { e.preventDefault(); if (novoItem.trim() && await gravar(corpoSubitem.criar(id, novoItem), '✓ Item adicionado', 'Não foi possível salvar a subdemanda')) setNovoItem(''); }}>
              <input value={novoItem} onChange={(e) => setNovoItem(e.target.value)} placeholder="Novo item…" aria-label="Novo item do checklist" /><button type="submit" className="v3-ficha" disabled={!novoItem.trim() || ocupado}>Adicionar</button>
            </form>
          </Bloco>
          <Bloco titulo="Ficha da peça">
            {d.origem === 'conteudo' ? (
              <div className="v3-gv-campos">
                {camposDaFicha(det.ficha as Record<string, unknown>, (det as { catalogos?: Parameters<typeof camposDaFicha>[1] }).catalogos).map((c) => (
                  <label key={c.campo}>{c.rotulo}
                    <select value={c.atual} disabled={ocupado} onChange={(e) => void salvarCampo(c.campo, e.target.value)}>
                      <option value="">—</option>
                      {c.opcoes.map(([v, r, ativa]) => <option key={v} value={v}>{r}{ativa === false ? ' (desativada)' : ''}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            ) : null}
            <dl className="v3-gv-dl">
              {[...(d.origem === 'conteudo' ? [] : [['Grupo', det.ficha?.grupo], ['Formato', det.ficha?.formato], ['Prioridade', det.ficha?.prioridade]]), ['Editor / Designer', det.ficha?.editores], ['Cadastrado por', det.ficha?.cadastrado_por], ['Criado em', quando(det.ficha?.criado_em)]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          </Bloco>
          <Bloco titulo="Arquivos" lado={anexos.length > 0 && <button type="button" className="v3-ficha" onClick={() => setAba('Arquivos')}>ver {anexos.length}</button>}>
            {anexos.length ? <div className="v3-gv-minis">{anexos.slice(0, 2).map((a, i) => <button key={a.id} type="button" title="Ver grande" onClick={() => setPrevia(i)}>{a.url_thumbnail ? <img src={a.url_thumbnail} alt={a.name || 'arquivo'} /> : <span />}<small>v{i + 1} · {a.file_extension || 'arquivo'}</small></button>)}</div> : <p className="v3-gv-vazio">Nenhum arquivo anexado ainda.</p>}
          </Bloco>
          <Bloco titulo="Conversa" lado={conversa.length > 3 && <button type="button" className="v3-ficha" onClick={() => setAba('Conversa')}>ver {updates.length}</button>}>
            {conversa.length ? <ul className="v3-gv-falas">{conversa.slice(0, 3).map(atualizacao)}</ul> : <p className="v3-gv-vazio">Sem conversa ainda.</p>}
          </Bloco>
        </div>)}
        {aba === 'Arquivos' && (<>
          <Bloco titulo="Link do material">
            <form className="v3-gv-novo" onSubmit={registrarLink}><input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://drive.google.com/…" aria-label="Link do material" /><button type="submit" className="v3-ficha" disabled={ocupado}>Registrar link</button></form>
            <input ref={campoArquivo} type="file" hidden multiple accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(e) => void enviarArquivos(e.target.files)} />
            <button type="button" className="v3-gv-soltar" disabled={ocupado} onClick={() => campoArquivo.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void enviarArquivos(e.dataTransfer.files); }}>
              <b>{progresso || 'Arraste o arquivo aqui ou clique'}</b><span>PNG, JPG, WEBP ou PDF · até 200 MB · vai para a pasta do cliente no Drive da Vybe</span>
            </button>
            <p className="v3-gv-nota">Arquivo acima de 3 MB vai em partes. Se a rede cair no meio, envie de novo.</p>
          </Bloco>
          <Bloco titulo={`Arquivos${anexos.length ? ` · ${anexos.length}` : ''}`}>
            {anexos.length ? <ul className="v3-gv-arquivos">{anexos.map((a) => <li key={a.id}>{a.url_thumbnail ? <button type="button" title="Ver grande" onClick={() => setPrevia(anexos.indexOf(a))}><img src={a.url_thumbnail} alt={`Ver ${a.name || 'arquivo'} grande`} /></button> : <span />}<div><b>{a.name || 'arquivo'}</b><small>{a.file_size ? `${Math.round(a.file_size / 1024)} KB` : a.file_extension || ''}</small></div><span className="v3-gv-arq-acoes"><a className="v3-ficha" href={a.public_url || a.url || '#'} target="_blank" rel="noopener">ABRIR ↗</a>{a.removable && a.local_id != null && <button type="button" className="v3-ficha" onClick={() => void removerArquivo(a)}>Remover</button>}</span></li>)}</ul> : <p className="v3-gv-vazio">Nenhum arquivo anexado ainda.</p>}
          </Bloco>
        </>)}
        {aba === 'Conversa' && (updates.length ? <ul className="v3-gv-falas">{updates.map(atualizacao)}</ul> : <p className="v3-gv-vazio">Sem atualizações ainda. Escreva a primeira no campo aqui embaixo.</p>)}
        {aba === 'Histórico' && (<>
          <Bloco titulo="Tempo em cada etapa">
            {tempos.length ? <ul className="v3-gv-tempos">{tempos.map((t, i) => <li key={i}><b>{t.status}</b><small>{t.ate ? `${quando(new Date(t.desde).toISOString())} · ${duracao(t.ms)}` : `agora · desde ${quando(new Date(t.desde).toISOString())} · ${duracao(t.ms)}`}{t.autor ? ` · ${t.autor}` : ''}</small></li>)}</ul> : <p className="v3-gv-vazio">Sem troca de etapa ainda.</p>}
          </Bloco>
          <Bloco titulo="Log de atividade" lado={!verLog && <button type="button" className="v3-ficha" onClick={() => setVerLog(true)}>abrir o log</button>}>
            {!verLog ? <p className="v3-gv-nota">Quem fez o quê nesta peça, com dia e hora.</p>
              : log.erro && !log.dados ? <p className="v3-gv-vazio" role="alert">Não foi possível ler o log: {log.erro.message}</p>
              : !log.dados ? <div className="v3-esqueleto" style={{ height: 80 }} />
              : <ul className="v3-gv-tempos">{(log.dados.itens || []).map((l, i) => <li key={i}><b>{l.tipo}{l.de || l.para ? ` · ${[l.de, l.para].filter(Boolean).join(' → ')}` : ''}</b><small>{l.texto ? `${l.texto} · ` : ''}{quando(l.em)}{l.autor ? ` · ${l.autor}` : ''}</small></li>)}</ul>}
          </Bloco>
        </>)}
      </motion.div>}
    </div>

    <AnimatePresence>{previa >= 0 && anexos[previa] && (
      <Janela key="previa" titulo={anexos[previa].name || 'Prévia'} sub={`${previa + 1} de ${anexos.length}`} aoFechar={() => setPrevia(-1)} largura={860}
        pe={<><small>← → passam os arquivos</small><button type="button" className="v3-botao" disabled={previa === 0} onClick={() => setPrevia(previa - 1)}>‹ Anterior</button><button type="button" className="v3-botao" disabled={previa >= anexos.length - 1} onClick={() => setPrevia(previa + 1)}>Próximo ›</button><a className="v3-botao" data-tipo="tinta" href={anexos[previa].public_url || anexos[previa].url || '#'} target="_blank" rel="noopener">Abrir ↗</a></>}>
        <div className="v3-ver-midia" data-so="" tabIndex={0} data-foco="" onKeyDown={(e) => { if (e.key === 'ArrowLeft' && previa > 0) setPrevia(previa - 1); if (e.key === 'ArrowRight' && previa < anexos.length - 1) setPrevia(previa + 1); }}>
          {anexos[previa].public_url || anexos[previa].url ? <ImagemGrande key={anexos[previa].id} src={anexos[previa].public_url || anexos[previa].url || ''} mini={anexos[previa].url_thumbnail || ''} nome={anexos[previa].name || 'arquivo'} /> : <p>Prévia indisponível. Abra o arquivo para conferir.</p>}
        </div>
      </Janela>)}</AnimatePresence>
    <footer className="v3-gv-pe">
      <form onSubmit={comentar}><input value={recado} onChange={(e) => setRecado(e.target.value)} placeholder="Atualização rápida para a equipe" aria-label="Atualização rápida para a equipe" /><button type="submit" className="v3-botao" disabled={ocupado}>Comentar</button></form>
      <span>
        <button type="button" className="v3-botao" onClick={() => abrirPortao({ tipo: 'bastao', d, destino: destinoDoBastao(d.status, catalogo) })}>Passar bastão</button>
        {proximo ? <motion.button type="button" className="v3-botao" data-tipo="acao" whileTap={{ scale: 0.97 }} transition={mola.toque} onClick={() => pedirStatus(d, proximo.rotulo)}>Enviar para {proximo.rotulo}</motion.button>
          : <button type="button" className="v3-botao" data-tipo="tinta" onClick={() => document.querySelector<HTMLElement>('.v3-gv .v3-tf-status')?.click()}>Trocar status</button>}
      </span>
    </footer>
  </>);
}

export function GavetaDaPeca() {
  const id = usePecaAberta();
  const fechar = useCallback(() => abrirPeca(''), []);
  // Esc fecha a gaveta, depois dos menus e dos portões (eles param o evento antes).
  useEffect(() => {
    if (!id) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.v3-janela-fundo, .v3-popover')) fechar(); };
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla);
  }, [id, fechar]);
  return createPortal(
    <AnimatePresence>
      {id && (
        <motion.div key="fundo" className="v3-gv-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onPointerDown={(e) => { if (e.target === e.currentTarget) fechar(); }}>
          <motion.aside className="v3-vidro v3-gv" data-forte="" role="dialog" aria-label="Peça" initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0, transition: { duration: 0.16 } }} transition={mola.assentar}>
            <Conteudo key={id} id={id} fechar={fechar} />
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>, document.getElementById('raiz') || document.body);
}
