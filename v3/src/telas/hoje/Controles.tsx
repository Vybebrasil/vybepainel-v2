// Os controles da linha da tarefa: o status (menu curto ou a lista inteira), o prazo e a veiculação (toca e muda no
// lugar) e quem faz (menu com busca, a disciplina primeiro e o resto do time a um clique).
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { iniciais } from '../../casca/Topo';
import { avisar } from '../../casca/avisos';
import { mensagemDe, mudarData, pedirStatus, salvarResponsaveis } from '../../dados/acoes';
import { buscar, pedir, useConsulta } from '../../dados/api';
import { ajustarPeca, atualizarPecas, gravarNaPeca, usePecas, type Catalogo, type Pessoa } from '../../dados/pecas';
import { useSessao } from '../../dados/sessao';
import { Janela } from '../../pecas/Janela';
import { MODOS_DO_FLUXO, corpoDaCaptacao, corpoDoFluxo } from '../../regras/peca.ts';
import { mola } from '../../motor/movimento';
import { Popover } from '../../pecas/Popover';
import { disciplinaDe } from '../../regras/equipes.ts';
import { diaMes, finalizada, somarDias, type Peca } from '../../regras/fila.ts';
import { chaveDeStatus, menuCurto, proximoStatus, type Fluxo } from '../../regras/portoes.ts';

const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const CHAVE_DO_FLUXO = '/api/painel?area=opcoes&fluxo=1';
export const useFluxos = () => useConsulta<{ fluxo?: { boards?: Record<string, Fluxo> } }>(CHAVE_DO_FLUXO, { validade: 10 * 60_000 });

// "Ordem e próximo passo" (abrirFluxoDoStatus, vybe-status.js:780): como o botão principal da peça escolhe o próximo
// status. Vale para todo mundo; só quem administra grava (o servidor confere).
function FluxoDoStatus({ origem, catalogo, fluxo, board, aoFechar }: { origem: Peca['origem']; catalogo: Catalogo[]; fluxo: Fluxo; board: string; aoFechar: () => void }) {
  const ativos = catalogo.filter((o) => o.ativa !== false);
  const [modo, setModo] = useState<string>(['ordem', 'proprio', 'perguntar'].includes(fluxo?.modo || '') ? fluxo!.modo! : 'ordem');
  const [proximo, setProximo] = useState<Record<string, string>>(fluxo?.proximo || {});
  const [indo, setIndo] = useState(false);
  const salvar = async () => {
    setIndo(true);
    try {
      await pedir(`/api/painel?area=opcoes`, { method: 'POST', body: JSON.stringify(corpoDoFluxo(board, modo, proximo)) });
      avisar('✓ Próximo passo salvo · vale para todo mundo'); void buscar(CHAVE_DO_FLUXO); aoFechar();
    } catch (e) { setIndo(false); avisar(`Não foi possível salvar: ${mensagemDe(e)}`, { tipo: 'erro' }); }
  };
  return (
    <Janela titulo="Ordem e próximo passo" sub={`Status · ${origem === 'solicitacao' ? 'Solicitações' : 'Produção'} · vale para todos`} aoFechar={aoFechar} largura={560}
      pe={<><small>O botão principal da peça segue esta ordem.</small><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="tinta" disabled={indo} onClick={() => void salvar()}>{indo ? 'Salvando…' : 'Salvar'}</button></>}>
      <div className="v3-fluxo-modos" role="radiogroup" aria-label="Como escolher o próximo status">
        {MODOS_DO_FLUXO.map(([id, nome, dica]) => <button key={id} type="button" role="radio" aria-checked={modo === id} onClick={() => setModo(id)}><b>{nome}</b><small>{dica}</small></button>)}
      </div>
      <h3 className="v3-fluxo-h">Depois de cada status</h3>
      <ol className="v3-fluxo-lista">
        {ativos.map((o, i) => {
          const seguinte = ativos[i + 1];
          return (
            <li key={o.chave}><small className="v3-num">{i + 1}</small><span className="v3-selo" style={cor(o.cor)}><i aria-hidden="true" />{o.rotulo}</span><em aria-hidden="true">→</em>
              {modo === 'perguntar' ? <span>abre o menu</span> : modo === 'proprio' ? (
                <select aria-label={`Depois de ${o.rotulo}`} value={proximo[o.chave] || ''} onChange={(e) => setProximo((p) => ({ ...p, [o.chave]: e.target.value }))}>
                  <option value="">Seguinte · {seguinte ? seguinte.rotulo : 'abre o menu'}</option>
                  {ativos.filter((x) => x.chave !== o.chave).map((x) => <option key={x.chave} value={x.chave}>{x.rotulo}</option>)}
                  <option value="-">Perguntar</option>
                </select>
              ) : <span>{proximoStatus(o.rotulo, catalogo, { modo: 'ordem' })?.rotulo || 'abre o menu'}</span>}
            </li>
          );
        })}
      </ol>
    </Janela>
  );
}

// A captação da peça, pela linha ou pelo menu do status (escolherValor, vybe-agenda.js:2097); a automação avisa o que rodou.
async function trocarCaptacao(d: Peca, chave: string) {
  if (chave === d.captacao_chave) return;
  try {
    const r = await gravarNaPeca<{ ok: boolean; automacoes?: { nome: string }[] }>(corpoDaCaptacao(d.id, chave));
    ajustarPeca(d.id, { captacao_chave: chave }); avisar('✓ Captação atualizada', { ms: 3500 });
    avisar(r.automacoes?.length ? `Automação: ${r.automacoes.map((a) => a.nome).join(' · ')}` : 'Nenhuma automação se aplicou a essa mudança.', { tipo: 'info', ms: 7000 });
    void atualizarPecas();
  } catch (e) { avisar(`Não foi possível salvar: ${mensagemDe(e)}`, { tipo: 'erro' }); }
}

// CAPTAÇÃO com a mesma cara do status: a bolinha da cor dela, o nome inteiro e o menu (Paulo, 16/12/2026).
export function CaptacaoDaLinha({ d }: { d: Peca }) {
  const botao = useRef<HTMLButtonElement>(null), [aberto, setAberto] = useState(false), { captacaoDe } = usePecas();
  const atual = captacaoDe.find((o) => o.chave === d.captacao_chave);
  return (<>
    <button ref={botao} type="button" className="v3-tf-status" aria-haspopup="dialog" aria-expanded={aberto} title="Trocar a captação" onClick={() => setAberto((v) => !v)}><span className="v3-selo" style={cor(atual?.cor)}><i aria-hidden="true" />{d.captacao || '—'}</span><b aria-hidden="true">▾</b></button>
    <AnimatePresence>{aberto && botao.current && (
      <Popover ancora={botao.current} aoFechar={() => setAberto(false)} rotulo="Captação" largura={230}>
        <h3>Captação<small>agora: {d.captacao || '—'}</small></h3>
        {captacaoDe.filter((o) => o.ativa !== false || o.chave === d.captacao_chave).map((o) => <button key={o.chave} type="button" className="v3-popover-item" aria-current={o.chave === d.captacao_chave} style={cor(o.cor)} onClick={() => { setAberto(false); void trocarCaptacao(d, o.chave); }}><i aria-hidden="true" />{o.rotulo}<em>{o.chave === d.captacao_chave ? '✓' : ''}</em></button>)}
      </Popover>)}</AnimatePresence>
  </>);
}

// STATUS: a pílula abre o menu (openStatusEditor, vybe-status.js:124).
export function StatusDaLinha({ d, catalogo, fluxo, somente }: { d: Peca; catalogo: Catalogo[]; fluxo: Fluxo; somente?: boolean }) {
  const botao = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const [todos, setTodos] = useState(false);
  const [verFluxo, setVerFluxo] = useState(false);
  const { captacaoDe, quadroDe } = usePecas();
  const { estado } = useSessao();
  const admin = estado.fase === 'dentro' && Boolean(estado.pessoa.admin);
  const aoTrocarCaptacao = (chave: string) => { setAberto(false); void trocarCaptacao(d, chave); };
  const selo = <span className="v3-selo" style={cor(d.status_color)}><i aria-hidden="true" />{d.status || 'Sem status'}</span>;
  if (somente) return selo;
  const curto = menuCurto(d.status, catalogo, fluxo), ativos = catalogo.filter((o) => o.ativa !== false);
  const escolher = (rotulo: string) => { setAberto(false); setTodos(false); pedirStatus(d, rotulo); };
  const item = (o: Catalogo, dica = '') => (
    <button key={o.chave} type="button" className="v3-popover-item" aria-current={chaveDeStatus(o.rotulo) === chaveDeStatus(d.status)} style={cor(o.cor)} onClick={() => escolher(o.rotulo)}>
      <i aria-hidden="true" />{o.rotulo}{o.ativa === false && ' (desligada)'}<em>{chaveDeStatus(o.rotulo) === chaveDeStatus(d.status) ? '✓' : dica}</em>
    </button>
  );
  return (<>
    <button ref={botao} type="button" className="v3-tf-status" aria-haspopup="dialog" aria-expanded={aberto} title="Trocar o status" onClick={() => { setAberto((v) => !v); setTodos(false); }}>{selo}<b aria-hidden="true">▾</b></button>
    <AnimatePresence>
      {aberto && botao.current && (
        <Popover ancora={botao.current} aoFechar={() => setAberto(false)} rotulo="Status" largura={250}>
          {curto && !todos ? (<>
            <h3>Status<small>agora: {d.status}</small></h3>
            {curto.frente.map((o, i) => item(o, i === 0 ? 'próximo' : ''))}
            {curto.atras && <><hr />{item(curto.atras, 'voltar')}</>}
            <hr />
            <button type="button" className="v3-popover-item" onClick={() => setTodos(true)}>Todos os {ativos.length} status</button>
          </>) : (<>
            <h3>Todos · {catalogo.length}<small>{d.origem === 'solicitacao' ? 'Solicitações' : 'Produção'}</small></h3>
            {catalogo.map((o) => item(o))}
          </>)}
          {admin && <><hr /><button type="button" className="v3-popover-item" onClick={() => { setAberto(false); setVerFluxo(true); }}>Ordem e próximo passo</button></>}
          {d.origem === 'conteudo' && d.captacao_chave && captacaoDe.length > 0 && (<>
            <hr /><h3>Captação<small>agora: {d.captacao || '—'}</small></h3>
            {captacaoDe.filter((o) => o.ativa !== false || o.chave === d.captacao_chave).map((o) => <button key={o.chave} type="button" className="v3-popover-item" aria-current={o.chave === d.captacao_chave} style={cor(o.cor)} onClick={() => aoTrocarCaptacao(o.chave)}><i aria-hidden="true" />{o.rotulo}<em>{o.chave === d.captacao_chave ? '✓' : ''}</em></button>)}
          </>)}
        </Popover>
      )}
      {verFluxo && <FluxoDoStatus key="fluxo" origem={d.origem} catalogo={catalogo} fluxo={fluxo} board={quadroDe[d.origem]} aoFechar={() => setVerFluxo(false)} />}
    </AnimatePresence>
  </>);
}

// DATA: o chip vira um campo de data; Enter ou sair grava, Esc cancela (vbEditarDataNoLugar, vybe-core.js:1457).
export function DataDaLinha({ d, campo, hoje, somente, semRotulo }: { d: Peca; campo: 'prazo' | 'veiculacao'; hoje: string; somente?: boolean; semRotulo?: boolean }) {
  const valor = campo === 'prazo' ? d.prazo_iso : d.veiculacao_iso;
  const [editando, setEditando] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState('');
  const rotulo = !valor ? '—' : valor === hoje ? 'hoje' : valor === somarDias(hoje, 1) ? 'amanhã' : diaMes(valor);
  // Peça concluída não tem data vencida: a cor de alerta é só para o que ainda está aberto.
  const tom = somente || !valor || finalizada(d) ? undefined : valor < hoje ? 'perigo' : valor === hoje ? 'ajuste' : undefined;
  const nome = campo === 'prazo' ? 'Prazo interno' : d.origem === 'solicitacao' ? 'Conclusão' : 'Veiculação';
  // semRotulo: a coluna já diz qual data é (Demandas); sem data, o chip diz "sem prazo".
  const curto = semRotulo ? '' : campo === 'prazo' ? 'prazo' : d.origem === 'solicitacao' ? 'concl.' : 'veic.';
  if (somente) return <span title={nome}>{curto} {rotulo}</span>;
  const gravar = async (iso: string) => {
    setEditando(false); if (!iso || iso === valor) return;
    setGravando(true);
    const falha = await mudarData(d, campo, iso);
    setGravando(false);
    if (falha) { setErro(`Não gravou: ${falha}`); setTimeout(() => setErro(''), 4000); }
  };
  if (editando) return <input type="date" className="v3-tf-data-campo" autoFocus defaultValue={valor} aria-label={nome}
    onBlur={(e) => void gravar(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = valor; setEditando(false); } }} />;
  return <button type="button" data-tom={erro ? 'perigo' : tom} disabled={gravando} title={`${nome}. Tocar para mudar`} onClick={() => setEditando(true)}>{erro || `${curto} ${gravando ? '…' : semRotulo && !valor ? (campo === 'prazo' && d.origem === 'solicitacao' ? 'sem prazo' : 'sem data') : rotulo}`.trim()}</button>;
}

// QUEM FAZ: openOwnerEditor (vybe-gestor.js:391).
export function DonoDaLinha({ d, pessoas, somente }: { d: Peca; pessoas: Pessoa[]; somente?: boolean }) {
  const botao = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const [marcados, setMarcados] = useState<string[]>(d.responsavel_ids);
  const [busca, setBusca] = useState('');
  const [timeTodo, setTimeTodo] = useState(false);
  const [semDono, setSemDono] = useState(false);
  const [aviso, setAviso] = useState('');
  const [indo, setIndo] = useState(false);
  const regra = useMemo(() => disciplinaDe(d), [d]);
  const cara = d.responsaveis.length ? <><i aria-hidden="true">{iniciais(d.responsaveis[0])}</i>{d.responsaveis[0].split(' ')[0]}{d.responsaveis.length > 1 ? ` +${d.responsaveis.length - 1}` : ''}</> : 'ninguém';
  if (somente) return <span className="v3-tf-quem">{cara}</span>;
  const limpo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const naPeca = pessoas.filter((p) => d.responsavel_ids.includes(p.id)), daRegra = pessoas.filter((p) => regra.ids.includes(p.id) && !d.responsavel_ids.includes(p.id));
  const base = [...naPeca, ...daRegra], fora = pessoas.filter((p) => !base.some((b) => b.id === p.id)).sort((a, b) => a.nome.localeCompare(b.nome));
  // Buscando, vale o time inteiro; sem disciplina definida, também.
  const lista = busca.trim() ? pessoas.filter((p) => limpo(p.nome).includes(limpo(busca.trim()))) : timeTodo || !regra.ids.length ? [...base, ...fora] : base;
  const alternar = (id: string) => { setAviso(''); setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id])); };
  const abrir = () => { setMarcados(d.responsavel_ids); setBusca(''); setTimeTodo(false); setSemDono(false); setAviso(''); setAberto((v) => !v); };
  const salvar = async () => {
    if (!marcados.length && !semDono) { setAviso('Escolha um responsável ou confirme que a atividade ficará sem responsável.'); return; }
    setIndo(true); const ok = await salvarResponsaveis(d, marcados, pessoas); setIndo(false);
    if (ok) setAberto(false);
  };
  return (<>
    <button ref={botao} type="button" className="v3-tf-quem" aria-haspopup="dialog" aria-expanded={aberto} title={d.responsaveis.length ? `Responsável: ${d.responsaveis.join(', ')}. Trocar` : 'Sem responsável. Escolher'} onClick={abrir}>{cara}</button>
    <AnimatePresence>
      {aberto && botao.current && (
        <Popover ancora={botao.current} aoFechar={() => setAberto(false)} rotulo="Quem faz" largura={290}>
          <h3>{regra.rotulo}</h3>
          <p>{regra.regra}</p>
          <input type="search" data-foco="" placeholder="Buscar pessoa" aria-label="Buscar pessoa" value={busca} onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && lista.length === 1) { e.preventDefault(); alternar(lista[0].id); setBusca(''); } }} />
          {lista.map((p) => (
            <motion.button key={p.id} type="button" className="v3-popover-item" role="checkbox" aria-checked={marcados.includes(p.id)} whileTap={{ scale: 0.98 }} transition={mola.toque} onClick={() => alternar(p.id)}>
              <span className="v3-tf-foto" aria-hidden="true">{iniciais(p.nome)}</span>{p.nome}<em>{marcados.includes(p.id) ? '✓' : regra.ids.length && !regra.ids.includes(p.id) ? 'fora da disciplina' : ''}</em>
            </motion.button>
          ))}
          {!lista.length && <p>Ninguém com esse nome.</p>}
          {!busca.trim() && regra.ids.length > 0 && fora.length > 0 && <button type="button" className="v3-popover-item" onClick={() => setTimeTodo((v) => !v)}>{timeTodo ? 'Só a disciplina' : `+ ${fora.length} fora da disciplina`}</button>}
          <hr />
          <label className="v3-popover-item"><input type="checkbox" checked={semDono} onChange={(e) => { setSemDono(e.target.checked); setAviso(''); }} />Pode ficar sem responsável</label>
          {aviso && <p role="alert" style={{ color: 'var(--d3-perigo)' }}>{aviso}</p>}
          <div className="v3-popover-pe"><span /><button type="button" className="v3-botao" disabled={indo} onClick={() => void salvar()}>{indo ? 'Salvando…' : 'Salvar'}</button></div>
        </Popover>
      )}
    </AnimatePresence>
  </>);
}
