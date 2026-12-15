// O sino (avisosHtml e abrirAvisos, vybe-mundo.js:4842-4940): pede ação (planejamentos esperando), nos seus clientes
// (peças muito atrasadas, para aprovar, sem informação) e as notificações, com "Marcar como lidos". Sem nada novo, o
// último aviso fica no alto. O selo soma o que há para ver ("99+" acima de 99).
import { AnimatePresence } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { pedir, useConsulta } from '../dados/api';
import { useMinuto } from '../dados/relogio';
import { Popover } from '../pecas/Popover';
import { painelDeAvisos, quandoFoi, rotuloDoSelo, type AlertaDeCliente, type Notificacao, type PlanoPendente } from '../regras/casca.ts';
import { abrirPeca } from '../telas/peca/aberta';
import { avisar } from './avisos';
import { irPara } from './rota';

const NOTIFICACOES = '/api/painel?area=notificacoes', PENDENTES = '/api/painel?area=planejamentos&acao=pendentes';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesPorExtenso = (iso?: string) => (iso && /^\d{4}-\d{2}/.test(iso) ? `${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}` : iso || '');
const IC_SINO = '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>';

export function Sino() {
  const notif = useConsulta<{ notificacoes?: Notificacao[]; nao_lidas?: number }>(NOTIFICACOES, { validade: 5 * 60_000 });
  const plj = useConsulta<{ pendentes?: PlanoPendente[]; alertas?: AlertaDeCliente[] }>(PENDENTES, { validade: 3 * 60_000 });
  // Relê de tempo em tempo como o sistema atual: notificações a cada 5 minutos, planejamentos a cada 3.
  const minuto = useMinuto();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!minuto || document.hidden) return; if (minuto % 5 === 0) notif.recarregar(); if (minuto % 3 === 0) plj.recarregar(); }, [minuto]);
  const [lidasAqui, setLidasAqui] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const [grupos, setGrupos] = useState<string[]>([]);
  const lista = (notif.dados?.notificacoes || []).map((n) => (lidasAqui ? { ...n, lida_em: n.lida_em || 'agora' } : n));
  const P = painelDeAvisos({ notificacoes: lista, naoLidas: lidasAqui ? 0 : Number(notif.dados?.nao_lidas || 0), pendentes: plj.dados?.pendentes || [], alertas: plj.dados?.alertas || [] });
  useEffect(() => { setLidasAqui(false); }, [notif.dados]);

  async function marcarLidos() {
    try { await pedir(NOTIFICACOES, { method: 'POST' }); setLidasAqui(true); notif.recarregar(); }
    catch (e) { avisar(`Não deu para marcar como lidos: ${(e as Error).message}`, { tipo: 'erro' }); }
  }
  function abrirDaNotificacao(n: Notificacao) {
    setAberto(false);
    void pedir(`${NOTIFICACOES}&id=${encodeURIComponent(String(n.id))}`, { method: 'POST' }).then(() => notif.recarregar(), () => { /* abre a peça mesmo sem marcar */ });
    abrirPeca(`vybe:${n.conteudo_id}`);
  }
  const linhaDaNotificacao = (n: Notificacao) => (
    <li key={String(n.id)} data-novo={n.lida_em ? undefined : ''}>
      <div><b>{!n.lida_em && <em>Novo</em>}{n.texto || 'Aviso'}</b><small>{[n.conteudo_nome, quandoFoi(n.criada_em)].filter(Boolean).join(' · ')}</small></div>
      {n.conteudo_id != null && <button type="button" className="v3-ficha" onClick={() => abrirDaNotificacao(n)}>Abrir a peça</button>}
    </li>);

  return (<>
    <button ref={botao} type="button" className="v3-topo-ferr" aria-haspopup="dialog" aria-expanded={aberto} aria-label={P.selo ? `Avisos · ${P.selo} para ver` : 'Avisos'} title="Avisos" onClick={() => setAberto((v) => !v)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IC_SINO }} />
      {P.selo > 0 && <i className="v3-selo-n">{rotuloDoSelo(P.selo)}</i>}
    </button>
    <AnimatePresence>{aberto && botao.current && (
      <Popover ancora={botao.current} aoFechar={() => setAberto(false)} rotulo="Avisos" largura={400}>
        <div className="v3-sino">
          <header><div><h3>Avisos</h3><small>{notif.erro && !notif.dados ? 'sem leitura das notificações' : P.resumo}</small></div>
            {!P.vazio && <button type="button" className="v3-ficha" disabled={!notif.dados?.nao_lidas || lidasAqui} title={notif.dados?.nao_lidas && !lidasAqui ? undefined : 'Tudo já foi lido'} onClick={() => void marcarLidos()}>Marcar como lidos</button>}
          </header>
          <div className="v3-sino-corpo">
            {P.vazio ? <div className="v3-sino-vazio"><b>Nada novo</b><p>Quando uma entrega sua estiver perto do prazo, um planejamento esperar você ou alguém mencionar você, o aviso aparece aqui.</p></div> : (<>
              {P.ultimo && <><div className="v3-sino-vazio"><b>Nada novo</b><p>O último aviso foi este:</p></div><ul>{linhaDaNotificacao(P.ultimo)}</ul></>}
              {P.pendentes.length > 0 && <><h4>Pede ação</h4><ul>{P.pendentes.map((p) => (
                <li key={String(p.id)}><div><b>Planejamento de {mesPorExtenso(p.mes)}</b><small>{[p.cliente, p.titulo, p.estado].filter(Boolean).join(' · ')}</small></div><button type="button" className="v3-ficha" onClick={() => { setAberto(false); irPara('planejamentos'); }}>Abrir</button></li>))}</ul></>}
              {P.doCliente.length > 0 && <><h4>Nos seus clientes</h4><ul>{P.doCliente.map((g) => { const ab = grupos.includes(g.chave); return (
                <li key={g.chave} data-urgente={g.urgente ? '' : undefined} data-bloco="">
                  <div><b>{g.titulo}</b><small>{g.cliente}</small></div>
                  {g.pecas.length > 0 && <button type="button" className="v3-ficha" aria-expanded={ab} onClick={() => setGrupos((l) => (ab ? l.filter((x) => x !== g.chave) : [...l, g.chave]))}>{ab ? 'Fechar' : 'Ver'}</button>}
                  {ab && <ul>{g.pecas.map((x) => <li key={x.ref}><div><b>{x.titulo}</b><small>{x.sub}</small></div><button type="button" className="v3-ficha" onClick={() => { setAberto(false); abrirPeca(x.ref); }}>Abrir a peça</button></li>)}{g.total > g.pecas.length && <li><small>e mais {g.total - g.pecas.length} no painel</small></li>}</ul>}
                </li>); })}</ul></>}
              {P.anteriores.length > 0 && <><h4>{P.tituloDasNotificacoes}</h4><ul>{P.anteriores.map(linhaDaNotificacao)}</ul></>}
            </>)}
          </div>
        </div>
      </Popover>)}</AnimatePresence>
  </>);
}
