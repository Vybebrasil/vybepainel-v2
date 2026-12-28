// EQUIPE ONLINE (rota `equipe`; inventário v3/inventario/equipe-online.md): quem está no prédio agora, as missões do
// dia e os recados. A presença (quem está online, em que sala, salas trancadas) vem do motor da voz, o mesmo da barra
// da sala. A conversa escrita é da ala onde a pessoa está. O ranking e o perfil entram nas próximas
// partes. Os textos e as contas estão em regras/equipeOnline.ts.
import { motion } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { ZONAS_DO_PREDIO } from '../../../../mundo/planta.mjs';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useConversaDaAla } from '../../dados/conversaDaAla';
import { useHoje, useMinuto } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import * as E from '../../regras/equipeOnline.ts';
import { salaDeConversa } from '../../regras/voz.ts';
import { abrirVoz, chamarPessoa, useVoz } from '../../voz/motor';
import { useEntrarNaSala } from '../../casca/salaAberta';
import { abrirPeca } from '../peca/aberta';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import '../gestao/gestao.css';
import '../pessoas/pessoas.css';
import './equipe.css';

const Personagem = lazy(() => import('../personagem/Personagem'));
const ROTA = '/api/painel?area=escritorio';
type Entrada = { equipe?: E.Pessoa[]; economia?: { disponivel?: boolean; saldo?: number } };
const zonas = { nome: (z: string) => (ZONAS_DO_PREDIO as Record<string, { nome?: string }>)[z]?.nome || z, existe: (z: string) => Boolean((ZONAS_DO_PREDIO as Record<string, unknown>)[z]) };
const lerVistos = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(E.CHAVE_DOS_VISTOS) || '{}') || {}; } catch { return {}; } };

// Os recados: a lista de pessoas e, escolhida uma, a conversa com ela. Abrir a conversa marca como lido o que era para mim.
function Recados({ equipe, eu, resumo, com, hoje, aoMudar, aoFechar }: { equipe: E.Pessoa[]; eu: string; resumo: E.Resumo | undefined; com: string; hoje: string; aoMudar: () => void; aoFechar: () => void }) {
  const [pessoa, setPessoa] = useState(com), [busca, setBusca] = useState(''), [texto, setTexto] = useState(''), [indo, setIndo] = useState(false), [erro, setErro] = useState(''), [marcado, setMarcado] = useState('');
  const q = useConsulta<{ recados?: E.Recado[] }>(pessoa ? `${ROTA}&acao=recados&com=${encodeURIComponent(pessoa)}` : null, { validade: 0 }), nome = equipe.find((p) => String(p.id) === pessoa)?.nome || '', l = q.dados?.recados;
  const vz = useVoz(); useEffect(() => { if (vz.recado.n && vz.recado.de === pessoa) q.recarregar(); }, [vz.recado.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!pessoa || !l || marcado === pessoa || !E.temNaoLidoParaMim(l, eu)) return; setMarcado(pessoa); void pedir(`${ROTA}&acao=recados-lidos`, { method: 'POST', body: JSON.stringify({ acao: 'recados-lidos', com: pessoa }) }).then(aoMudar, () => {}); }, [pessoa, l, marcado, eu, aoMudar]);
  const enviar = async (e: React.FormEvent) => { e.preventDefault(); const p = E.problemaDoRecado(texto); if (p) { setErro(p); return; } if (indo) return; setIndo(true); setErro(''); try { await pedir(`${ROTA}&acao=recado`, { method: 'POST', body: JSON.stringify(E.corpoDoRecado(pessoa, texto, crypto.randomUUID())) }); setTexto(''); q.recarregar(); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível enviar o recado.'); } finally { setIndo(false); } };
  if (!pessoa || !nome) { const P = E.pessoasParaRecado(equipe, eu, resumo, busca); return (<Janela titulo="Recados" sub={E.NOTA_DOS_RECADOS} aoFechar={aoFechar} largura={460}>
    <input type="search" className="v3-fo-busca v3-eq-busca" placeholder="Buscar pessoa" aria-label="Buscar pessoa" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} />
    {!P.length ? <p className="v3-cq-estado">{busca.trim() ? 'Ninguém com esse nome.' : 'Ninguém da equipe por aqui ainda.'}</p> : <div role="list" aria-label="Pessoas da equipe">{P.map((p) => <button key={p.id} type="button" role="listitem" className="v3-cq-item" onClick={() => { setPessoa(p.id); setErro(''); setTexto(''); }}><span><b>{p.nome}</b></span>{p.n > 0 && <em className="v3-ta-selo" data-tom="alerta">{p.n} sem ler</em>}</button>)}</div>}</Janela>); }
  const B = E.bolhas(l || [], eu, nome, hoje);
  return (<Janela titulo={nome} sub="Recado só para esta pessoa" aoFechar={aoFechar} largura={460} pe={<form className="v3-eq-enviar" onSubmit={enviar}><input type="text" data-foco="" maxLength={2000} placeholder={`Recado para ${nome.split(' ')[0]}`} aria-label={`Recado para ${nome}`} value={texto} onChange={(e) => { setTexto(e.target.value); setErro(''); }} /><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Enviando…' : 'Enviar'}</button></form>}>
    <p><button type="button" className="v3-dm-link" aria-label="Voltar para a lista de recados" onClick={() => { setPessoa(''); setErro(''); }}>‹ Recados</button></p>
    {!l ? <p className="v3-cq-estado">{q.erro ? <>Não deu para carregar. {mensagemDe(q.erro)} <button type="button" className="v3-dm-link" onClick={q.recarregar}>Tentar de novo</button></> : 'Carregando recados…'}</p> : !B.linhas.length ? <p className="v3-cq-estado">Nenhum recado ainda. Escreva o primeiro: {nome.split(' ')[0]} vê quando abrir o painel.</p>
      : <div className="v3-eq-bolhas" role="log" aria-live="polite" aria-label={`Recados com ${nome}`}>{B.cortada && <small>{B.cortada}</small>}{B.linhas.map((b) => <p key={b.id} data-minha={b.minha || undefined}><small>{b.quem} · {b.hora}</small><span>{b.texto}</span></p>)}</div>}
    {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}</Janela>);
}

// A conversa da ala: quem está nas salas desta ala lê. A tela relê sozinha a cada 10 segundos enquanto está aberta.
function Conversa({ zona, eu, hoje, aoFechar }: { zona: string; eu: string; hoje: string; aoFechar: () => void }) {
  const ala = zona ? salaDeConversa(zona) : 'convivencia', C = useConversaDaAla(ala), [texto, setTexto] = useState(''), [indo, setIndo] = useState(false), [erro, setErro] = useState('');
  const enviar = async (e: React.FormEvent) => { e.preventDefault(); const p = E.problemaDaMensagem(texto); if (p) { setErro(p); return; } if (indo) return; setIndo(true); setErro(''); try { await pedir(`${ROTA}&acao=mensagem`, { method: 'POST', body: JSON.stringify(E.corpoDaMensagem(ala, texto, crypto.randomUUID())) }); setTexto(''); await C.recarregar(); } catch (x) { setErro(E.erroDaConversa(mensagemDe(x))); } finally { setIndo(false); } };
  const B = E.bolhasDaConversa(C.mensagens || [], eu, hoje);
  return (<Janela titulo={`Conversa · ${E.nomeDaAla(ala)}`} sub={E.notaDaAla(ala, zona, zona ? zonas.nome(zona) : '')} aoFechar={aoFechar} largura={460} pe={<form className="v3-eq-enviar" onSubmit={enviar}><input type="text" data-foco="" maxLength={2000} placeholder={`Mensagem para ${E.nomeDaAla(ala)}`} aria-label="Mensagem para esta conversa" value={texto} onChange={(e) => { setTexto(e.target.value); setErro(''); }} /><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Enviando…' : 'Enviar'}</button></form>}>
    {!C.mensagens ? <p className="v3-cq-estado">{C.erro ? <>Não deu para carregar. {E.erroDaConversa(C.erro)} <button type="button" className="v3-dm-link" onClick={() => void C.recarregar()}>Tentar de novo</button></> : 'Carregando mensagens…'}</p> : !B.linhas.length ? <p className="v3-cq-estado">{E.CONVERSA_VAZIA}</p>
      : <div className="v3-eq-bolhas" role="log" aria-live="polite" aria-label="Mensagens da conversa">{B.cortada && <small>{B.cortada}</small>}{C.erro && <small role="alert">Não deu para atualizar agora: {E.erroDaConversa(C.erro)}</small>}{B.linhas.map((b) => <p key={b.id} data-minha={b.minha || undefined}><small>{b.quem ? `${b.quem} · ` : ''}{b.hora}</small><span>{b.texto}</span></p>)}</div>}
    {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}</Janela>);
}

export default function Equipe() {
  const v = useVoz(), entrarNaSala = useEntrarNaSala(), hoje = useHoje(), { estado } = useSessao(), eu = estado.fase === 'dentro' ? String(estado.pessoa.id) : ''; useMinuto();
  useEffect(() => { abrirVoz(); }, []);
  const ent = useConsulta<Entrada>(`${ROTA}&acao=entrada`, { validade: 300_000 }), mis = useConsulta<E.Missoes>(`${ROTA}&acao=missoes`, { validade: 60_000 }), res = useConsulta<{ resumo?: E.Resumo }>(`${ROTA}&acao=recados-resumo`, { validade: 30_000 });
  const [filtro, setFiltro] = useState('todos'), [busca, setBusca] = useState(''), [abertas, setAbertas] = useState<string[]>([]), [recados, setRecados] = useState<{ com: string } | null>(null), [vistos, setVistos] = useState(lerVistos), [maisMissoes, setMaisMissoes] = useState(false), [conversa, setConversa] = useState(false), [vestindo, setVestindo] = useState(false);
  // Chegou recado pelo escritório: a contagem e a conversa aberta são relidas na hora.
  useEffect(() => { if (v.recado.n) res.recarregar(); }, [v.recado.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const idsOnline = v.online.map((p) => p.id).sort().join(',');
  // A marca de "visto" só é regravada quando muda quem está online.
  useEffect(() => { if (!idsOnline) return; const novo = E.marcarVistos(lerVistos(), v.online, Date.now()); setVistos(novo); try { localStorage.setItem(E.CHAVE_DOS_VISTOS, JSON.stringify(novo)); } catch { /* sem disco: fica só na memória */ } }, [idsOnline]); // eslint-disable-line react-hooks/exhaustive-deps

  const equipe = ent.dados?.equipe || (v.presenca.base?.equipe as E.Pessoa[] | undefined) || [], conectado = v.presenca.conectado, Q = E.quadro(equipe, conectado ? v.online : []), resumo = res.dados?.resumo, total = E.naoLidos(resumo), saldo = ent.dados?.economia?.saldo;
  const topo = (<motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>Equipe online</h1><p>{E.subtitulo(hoje, Q, total, conectado)}</p></div><div className="v3-hoje-topo-lado">
    <input type="search" className="v3-fo-busca" placeholder="Pessoa ou sala" aria-label="Buscar pessoa ou sala" maxLength={60} value={busca} onChange={(e) => setBusca(e.target.value)} />{saldo != null && <span className="v3-eq-saldo" title="Seu saldo de VybeCoins"><b className="v3-num">{saldo.toLocaleString('pt-BR')}</b> VybeCoins</span>}<button type="button" className="v3-botao" onClick={() => setRecados({ com: '' })}>Recados</button><button type="button" className="v3-botao" data-tipo="claro" onClick={() => setConversa(true)}>Conversa da equipe</button></div></motion.header>);
  const casca = (dentro: React.ReactNode) => (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-pp v3-eq" variants={cascata()} initial="fora" animate="dentro" aria-label="Equipe online">{topo}<motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>{dentro}</motion.div></motion.section>);
  if (!equipe.length && !ent.dados) return casca(<p className="v3-cq-estado">{ent.erro ? <>Não deu para ler a equipe. {mensagemDe(ent.erro)} <button type="button" className="v3-dm-link" onClick={ent.recarregar}>Tentar de novo</button></> : 'Carregando a equipe…'}</p>);

  const F = E.fichas(Q, { eu, filtro, busca, vistos, agora: Date.now(), zonas }), S = filtro === 'fora' ? [] : E.salas(conectado ? v.online : [], { eu, minhaZona: v.zona, trancas: v.trancas, busca, zonas }), M = E.missoes(mis.dados, mis.erro && !mis.dados ? mensagemDe(mis.erro) || 'o servidor não respondeu' : ''), B = E.blocoDeRecados(resumo, equipe);
  const L = E.laranja(M, B, total, Q.online.length, conectado), aviso = E.avisoDaPresenca({ conectado, conectando: v.presenca.conectando, erro: v.presenca.erroConexao }), minhaSalaNome = v.zona ? zonas.nome(v.zona) : 'a sua sala', cont = { todos: Q.todos.length, online: Q.online.length, fora: Q.fora.length } as Record<string, number>;
  const chamar = (id: string, nome: string) => chamarPessoa(id, nome.split(' ')[0], minhaSalaNome), linhasDeMissao = maisMissoes ? M.linhas : M.linhas.slice(0, 3);
  const acaoDaPessoa = (p: { id: string; nome: string; eu?: boolean }) => (p.eu ? <small>é você</small> : <button type="button" className="v3-botao" aria-label={`Chamar ${p.nome.split(' ')[0]} para a minha sala`} onClick={() => chamar(p.id, p.nome)}>Chamar</button>);

  return casca(<><div className="v3-ge-agencia"><div className="v3-pf-meio">
    <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="No prédio agora"><header><h2>No prédio agora{conectado && <small> · {Q.online.length} de {Q.todos.length} online</small>}</h2><span className="v3-fo-fichas" role="group" aria-label="Quem mostrar">{E.FILTROS.map(([id, nome]) => <button key={id} type="button" className="v3-ficha" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{nome} <b className="v3-num">{cont[id]}</b></button>)}</span></header>
      {aviso && <p className="v3-cl-apoio" role="status">{aviso}</p>}
      {!F.length && !S.length ? <p className="v3-cq-estado">{E.vazio(Q, filtro, busca, conectado)}</p> : <div className="v3-eq-pessoas">{F.map((f) => <article key={f.id} data-on={f.online || undefined}><i aria-hidden="true">{f.iniciais}</i><p><b>{f.nome}</b>{f.titulo && <small>{f.titulo}</small>}<small data-estado="">{f.estado}</small></p>
        {f.acao === 'voce' ? <small>é você</small> : f.acao === 'chamar' ? <button type="button" className="v3-botao" aria-label={`Chamar ${f.nomeReal.split(' ')[0]} para a minha sala`} onClick={() => chamar(f.id, f.nomeReal)}>Chamar</button> : f.acao === 'recado' ? <button type="button" className="v3-botao" aria-label={`Deixar recado para ${f.nomeReal.split(' ')[0]}`} onClick={() => setRecados({ com: f.id })}>Deixar recado</button> : null}</article>)}</div>}
      {S.length > 0 && <><p className="v3-ia-cab"><b>Salas com gente</b></p><div className="v3-eq-salas">{S.map((g) => { const varias = g.pessoas.length > 1, ab = !varias || abertas.includes(g.zona) || Boolean(busca.trim()); return (<div key={g.zona || 'fora'}>
        <p><em className="v3-ta-selo">{g.nome}</em>{varias ? <button type="button" className="v3-dm-link" aria-expanded={ab} onClick={() => setAbertas(abertas.includes(g.zona) ? abertas.filter((z) => z !== g.zona) : [...abertas, g.zona])}>{g.nomes}</button> : <span><b>{g.pessoas[0].nome}</b></span>}<small>{g.estado}</small>
          {g.aqui ? <em className="v3-ta-selo" data-tom="pronto">Você está aqui</em> : g.podeIr && <button type="button" className="v3-botao" onClick={() => entrarNaSala(g.zona)}>{varias ? 'Entrar na sala' : 'Ir até lá'}</button>}{!varias && acaoDaPessoa(g.pessoas[0])}</p>
        {varias && ab && g.pessoas.map((p) => <p key={p.id} className="v3-eq-dentro"><span>{p.nome}</span>{acaoDaPessoa(p)}</p>)}</div>); })}</div></>}
    </section>
    <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Missões do dia"><header><h2>{M.titulo}</h2>{M.vale && <small>{M.vale}</small>}</header>
      {M.estado ? <p className="v3-cq-estado">{M.estado}{mis.erro && !mis.dados && <> <button type="button" className="v3-dm-link" onClick={mis.recarregar}>Tentar de novo</button></>}</p> : <div className="v3-eq-missoes" role="list">{linhasDeMissao.map((m, i) => <button key={`${m.ref}:${i}`} type="button" role="listitem" title="Abrir a demanda" onClick={() => abrirPeca(m.ref)}><span><b>{m.titulo}</b>{m.cliente && <small> · {m.cliente}</small>}</span><em data-tom={m.tom || undefined}>{m.quando}</em><small className="v3-num">{m.vale}</small></button>)}
        {M.linhas.length > 3 && <button type="button" className="v3-dm-link" onClick={() => setMaisMissoes(!maisMissoes)}>{maisMissoes ? 'recolher' : `+ ${M.linhas.length - 3} do dia · mostrar`}</button>}</div>}
      {M.depois && <p className="v3-cl-apoio">{M.depois}</p>}</section></div>
    <aside className="v3-ge-consulta" aria-label="Consulta">
      <section className="v3-borda-luz v3-acao" aria-label="VYBES sobre a equipe"><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>VYBES · {L.rotulo}</small><p><span>{L.frase}</span></p>{L.apoio && <p className="v3-ge-apoio">{L.apoio}</p>}
        {L.botao && <p className="v3-ge-botoes">{L.botao === 'missao' ? <button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrirPeca(M.doDia[0].ref)}>Abrir a missão</button> : <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setRecados({ com: B.find((x) => x.podeResponder)?.id || '' })}>Responder</button>}</p>}</div></section>
      <section className="v3-folha v3-cq-bloco" aria-label="Recados"><header><h2>Recados</h2><small>{total == null ? (res.erro ? 'não respondeu' : 'lendo') : `${total} sem ler`}</small></header>
        {res.erro && !res.dados ? <p className="v3-cl-apoio">Não deu para ler os recados. <button type="button" className="v3-dm-link" onClick={res.recarregar}>Tentar de novo</button></p> : !B.length ? <p className="v3-cl-apoio">Nenhum recado sem resposta. Dá para deixar recado para quem está fora.</p> : B.slice(0, 3).map((x) => x.podeResponder ? <button key={x.id} type="button" className="v3-cq-item" onClick={() => setRecados({ com: x.id })}><span><b>{x.texto}</b><small>{x.sub}</small></span><small>Responder</small></button> : <p key={x.id} className="v3-cl-apoio">{x.texto} · {x.sub}. Não dá para responder a quem saiu.</p>)}
        {B.length > 3 && <p className="v3-cl-apoio">e mais {B.length - 3}</p>}<button type="button" className="v3-cq-item" onClick={() => setRecados({ com: '' })}><span><b>Abrir os recados</b></span></button></section>
      <section className="v3-folha v3-cq-bloco" aria-label="Seu personagem"><header><h2>Seu personagem</h2></header><button type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => setVestindo(true)}><span><b>Mudar o visual</b> · rosto, cabelo e roupa</span></button></section>
      <section className="v3-folha v3-cq-bloco" aria-label="Ainda na versão anterior"><header><h2>Ainda na versão anterior</h2></header><p className="v3-cl-apoio">O ranking e o perfil de cada pessoa ainda não foram refeitos: <a className="v3-dm-link" href="/anterior">abrir a versão anterior</a>. As salas abrem pelo botão "Salas" da barra de baixo.</p></section>
    </aside></div>
    {vestindo && <Suspense fallback={null}><Personagem aoFechar={() => setVestindo(false)} /></Suspense>}
    {conversa && <Conversa zona={v.zona} eu={eu} hoje={hoje} aoFechar={() => setConversa(false)} />}
    {recados && <Recados key={recados.com} equipe={equipe} eu={eu} resumo={resumo} com={recados.com} hoje={hoje} aoMudar={res.recarregar} aoFechar={() => { setRecados(null); res.recarregar(); }} />}</>);
}
