// CONVERSAS (rota `conversas`; inventário v3/inventario/comercial.md §8): o WhatsApp da Vybe, só leitura. A lista dos
// grupos (não lidas primeiro), as menções à pessoa, a conversa aberta com os separadores de dia e de novas, e a consulta
// com o cartão do VYBES e os clientes esperando. As contas estão em regras/conversas.ts; a leitura e a memória de não
// lidas, em dados/conversas.ts. Nada é enviado por aqui: para responder, a pessoa usa o próprio WhatsApp.
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useClientes } from '../../dados/clientes';
import { useCaixa, useConversa, useMemoria } from '../../dados/conversas';
import { useHoje } from '../../dados/relogio';
import { cascata, chega, mola } from '../../motor/movimento';
import { pl } from '../../regras/clientes.ts';
import * as C from '../../regras/conversas.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import './comercial.css';

type Visao = 'conversas' | 'mencoes';

export default function Conversas() {
  const hoje = useHoje(), { caixa, erro, recarregar } = useCaixa(), { memoria, mudar } = useMemoria(caixa);
  const [visao, setVisao] = useState<Visao>('conversas'), [ficha, setFicha] = useState('todos'), [busca, setBusca] = useState(''), [todas, setTodas] = useState(false), [aberta, setAberta] = useState<{ id: string; lida: number; alvo: number } | null>(null), [lupa, setLupa] = useState(false), [termo, setTermo] = useState(''), [vistas, setVistas] = useState(0), clientes = useClientes(), [perm, setPerm] = useState(() => (typeof Notification === 'undefined' ? 'fora' : Notification.permission));
  const daLista = caixa?.conversas.find((c) => c.id === aberta?.id), conv = useConversa(aberta?.id || '', daLista?.ultima?.seq || 0), rolo = useRef<HTMLDivElement>(null), ultima = conv.aberta?.mensagens.length ? conv.aberta.mensagens[conv.aberta.mensagens.length - 1].seq : 0;
  // Ao chegar a conversa (ou mensagem nova nela): marca como lida e rola para o fim, ou até a mensagem da menção.
  useEffect(() => {
    if (!aberta || !ultima || conv.aberta?.id !== aberta.id) return;
    if (!document.hidden) mudar((m) => C.marcarConversa(m, aberta.id, ultima));
    const el = rolo.current; if (!el) return; const alvo = aberta.alvo ? el.querySelector<HTMLElement>(`[data-seq="${aberta.alvo}"]`) : null;
    if (alvo) alvo.scrollIntoView({ block: 'center' }); else el.scrollTop = el.scrollHeight;
  }, [aberta?.id, aberta?.alvo, ultima, conv.aberta?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!caixa || !memoria) return (<section className="v3-fo v3-ca v3-fu v3-cv" aria-label="Conversas"><header className="v3-hoje-topo"><div><h1>Conversas</h1><small>{C.frase(null, null, erro)}</small></div></header>
    <div className="v3-folha v3-fo-estado">{!erro ? <p className="v3-cq-estado" role="status">Carregando as conversas…</p> : <div className="v3-falha" role="alert">{erro} Tento de novo sozinho em instantes.<button type="button" className="v3-botao" onClick={recarregar}>Tentar agora</button></div>}</div></section>);

  const abrir = (id: string, alvo = 0) => { setAberta({ id, lida: memoria.conv[id] ?? memoria.inicio, alvo }); setLupa(false); setTermo(''); };
  const irMencoes = () => { setVistas(memoria.mencoes); setVisao('mencoes'); mudar((m) => C.marcarMencoes(m, caixa.seq)); };
  const L = C.listar(caixa, memoria, ficha, busca, todas), novasMencoes = C.mencoesNovas(caixa, memoria).length, Z = C.laranja(caixa, memoria, Date.now()), esperando = C.clientesEsperando(caixa, memoria), vazio = C.vazioDaLista(caixa, visao, ficha, busca);
  const A = conv.aberta && aberta && conv.aberta.id === aberta.id ? conv.aberta : null, R = A ? C.linhas(A, aberta!.lida, termo, hoje) : null, nomeAberta = A ? C.nomeDe(A) : daLista ? C.nomeDe(daLista) : '', link = C.linkDoWhatsapp(A?.cliente || daLista?.cliente, clientes as Parameters<typeof C.linkDoWhatsapp>[1]), noGrupo = link !== C.LINK_DO_WHATSAPP, AV = C.AVISOS[perm] || C.AVISOS.fora;

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-cv" data-aberta={aberta ? '' : undefined} variants={cascata()} initial="fora" animate="dentro" aria-label="Conversas">
      <motion.header className="v3-hoje-topo" variants={chega}><div><h1>Conversas</h1><small>{C.frase(caixa, memoria, erro)}</small></div>
        <div className="v3-hoje-topo-lado"><div className="v3-seg v3-im-seg" role="radiogroup" aria-label="Visão"><button type="button" role="radio" aria-checked={visao === 'conversas'} aria-pressed={visao === 'conversas'} onClick={() => setVisao('conversas')}>{visao === 'conversas' && <motion.span layoutId="cv-visao" className="v3-seg-marca" transition={mola.deslizar} />}<span>Conversas</span></button>
          <button type="button" role="radio" aria-checked={visao === 'mencoes'} aria-pressed={visao === 'mencoes'} aria-label="Menções a você" onClick={irMencoes}>{visao === 'mencoes' && <motion.span layoutId="cv-visao" className="v3-seg-marca" transition={mola.deslizar} />}<span>Menções{novasMencoes > 0 && <b className="v3-num"> {C.selo(novasMencoes)}</b>}</span></button></div>
          {visao === 'conversas' && <input type="search" className="v3-fo-busca" placeholder="Buscar grupo ou cliente" aria-label="Buscar grupo ou cliente" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} />}</div></motion.header>

      <motion.div className="v3-ca-main v3-cv-main" variants={chega}>
        <section className="v3-folha v3-ca-folha v3-cv-lista" aria-label={visao === 'mencoes' ? 'Menções a você' : 'Grupos'}>
          {visao === 'conversas' ? <p className="v3-fo-fichas" role="radiogroup" aria-label="Filtrar">{C.fichas(caixa, memoria).map((f) => <button key={f.id} type="button" role="radio" className="v3-ficha" aria-checked={ficha === f.id} onClick={() => setFicha(f.id)}>{f.nome}{f.n && <b className="v3-num"> {f.n}</b>}</button>)}</p> : <div className="v3-fl-cab"><h2>Menções a você</h2></div>}
          <div className="v3-ca-lista" role="listbox" aria-label={visao === 'mencoes' ? 'Menções' : 'Conversas'}>
            {visao === 'conversas' && L.itens.map((c) => { const x = C.item(c, caixa, memoria, hoje), sel = aberta?.id === c.id; return (
              <button key={c.id} type="button" role="option" className="v3-cv-item" aria-selected={sel} title={`${x.grupo}${sel ? ' (aberta)' : ''}`} onClick={() => abrir(c.id)}><i aria-hidden="true">{x.iniciais}</i><span><b>{x.nome}</b><small>{x.texto}</small></span><span><small>{x.hora}</small><em>{x.mencao && <i title="Menção a você">@</i>}{x.novas && <b className="v3-num" title={x.dica}>{x.novas}</b>}</em></span></button>); })}
            {visao === 'conversas' && L.escondidas > 0 && <button type="button" className="v3-dm-link" onClick={() => setTodas(true)}>mais {pl(L.escondidas, 'grupo', 'grupos')}</button>}
            {visao === 'mencoes' && caixa.mencoes.map((mc) => { const x = C.itemDaMencao(mc, { ...memoria, mencoes: vistas }, hoje); return (
              <button key={`${mc.conversa}:${mc.seq}`} type="button" role="option" className="v3-cv-item" aria-selected={aberta?.id === mc.conversa && aberta.alvo === mc.seq} onClick={() => abrir(mc.conversa, mc.seq)}><i aria-hidden="true">@</i><span><b>{x.grupo}</b><small>{x.texto}</small></span><span><small>{x.hora}</small><em>{x.nova && <b className="v3-num">1</b>}</em></span></button>); })}
            {((visao === 'conversas' && !L.itens.length) || (visao === 'mencoes' && !caixa.mencoes.length)) && <div className="v3-vazio"><b>{vazio.titulo}</b>{vazio.texto && <p>{vazio.texto}</p>}</div>}
          </div></section>

        <section className="v3-folha v3-ca-folha v3-cv-folha" aria-label={nomeAberta || 'Conversa'}>
          {!aberta ? <div className="v3-vazio"><b>Escolha uma conversa</b><p>Aqui é só leitura: para responder, use o seu WhatsApp.</p></div> : <>
            <div className="v3-fl-cab v3-cv-cab"><button type="button" className="v3-ficha v3-cv-voltar" onClick={() => setAberta(null)}>‹ Voltar para a lista</button><h2>{nomeAberta}{A && <small> · {C.cabeca(A)}</small>}</h2>
              <span className="v3-cv-ferr"><em title="Nada é enviado por aqui">só leitura</em>{A && A.mensagens.length > 0 && <button type="button" className="v3-ficha" aria-pressed={lupa} onClick={() => { setLupa(!lupa); setTermo(''); }}>Buscar na conversa</button>}<a className="v3-ficha" href={link} target="_blank" rel="noreferrer" title={noGrupo ? 'Abre o grupo deste cliente' : 'Abre o WhatsApp Web'}>abrir no WhatsApp</a></span></div>
            {lupa && A && R && <p className="v3-fm-link"><input type="search" autoFocus maxLength={60} placeholder="Buscar nesta conversa" aria-label="Buscar nesta conversa" value={termo} onChange={(e) => setTermo(e.target.value)} /><small>{C.contagemDaBusca(R.achadas, R.total, termo)}</small></p>}
            <div className="v3-cv-msgs" ref={rolo} role="log" aria-label={`Mensagens de ${nomeAberta}`}>
              {conv.carregando && <p className="v3-cq-estado" role="status">Carregando as mensagens…</p>}{conv.erro && !A && <div className="v3-falha" role="alert">{conv.erro}</div>}
              {A && R && (C.vazioDaConversa(A, termo, R.achadas) ? <p className="v3-cq-estado">{C.vazioDaConversa(A, termo, R.achadas)}</p> : R.linhas.map((l) => l.tipo !== 'msg' ? <p key={l.chave} className="v3-cv-sep" data-tipo={l.tipo}>{l.texto}</p> : (
                <article key={l.chave} className="v3-cv-msg" data-lado={l.lado} data-seq={l.seq} data-para-voce={l.paraVoce || undefined} data-alvo={aberta.alvo === l.seq || undefined}>{l.lado !== 'eu' && <i aria-hidden="true">{l.iniciais}</i>}<div><header><b>{l.quem}</b>{l.paraVoce && <em>marcou você</em>}<small>{l.hora}</small></header>{l.citada && <q>{l.citada}</q>}<p data-apagada={l.apagada || undefined}>{l.texto}</p></div></article>)))}
            </div>
            <p className="v3-cv-pe"><span>Aqui é só leitura. A resposta sai pelo seu WhatsApp.</span><a className="v3-botao" href={link} target="_blank" rel="noreferrer">{noGrupo ? 'Responder no grupo' : 'Responder no WhatsApp'}</a></p></>}
        </section>
      </motion.div>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        <div className="v3-borda-luz v3-acao" role="status" aria-label="O que pede você agora"><div className="v3-borda-luz-dentro v3-guia"><small>VYBES · {Z.assunto}</small><div className="v3-guia-frase">{Z.numero && <b className="v3-guia-num v3-num">{Z.numero}</b>}<b>{Z.titulo}</b></div><p className="v3-fl-apoio">{Z.apoio}</p>
          <span className="v3-fl-botoes">{Z.caso === 'mencao' && <><button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrir(Z.conversa!, Z.seq)}>Abrir a conversa</button><button type="button" className="v3-botao" onClick={() => mudar((m) => C.marcarMencoes(m, caixa.seq))}>Já vi</button></>}
            {Z.caso === 'novas' && <><button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrir(Z.conversa!)}>{Z.botao}</button><button type="button" className="v3-botao" onClick={() => { setVisao('conversas'); setFicha('novas'); }}>Ver as não lidas</button></>}</span></div></div>
        <section className="v3-folha v3-cq-bloco" aria-label="Clientes esperando" title="Grupos de cliente com mensagem que você ainda não leu"><header><h2>Clientes esperando</h2><small>{esperando.length || ''}</small></header>
          {!esperando.length ? <p className="v3-cq-estado">Nenhum grupo de cliente com mensagem nova.</p> : esperando.slice(0, 2).map((c) => <button key={c.id} type="button" className="v3-cq-item" onClick={() => abrir(c.id)}><span><b>{C.nomeDe(c)}</b></span><small>{C.item(c, caixa, memoria, hoje).dica}</small></button>)}
          {esperando.length > 2 && <button type="button" className="v3-dm-link" onClick={() => { setVisao('conversas'); setFicha('novas'); }}>ver os {esperando.length}</button>}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Avisos"><header><h2>Avisos</h2><small>{AV.estado}</small></header><p className="v3-cl-apoio">{AV.texto}</p>
          {AV.botao && <button type="button" className="v3-cq-item" onClick={() => { void Notification.requestPermission().then((p) => setPerm(p)); }}><span><b>{AV.botao}</b></span><small>quando chamarem você</small></button>}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Quem lê"><header><h2>Quem lê</h2></header><p className="v3-cl-apoio">{C.quemLe(caixa.eu)}</p></section>
      </motion.aside>
    </motion.section>
  );
}
