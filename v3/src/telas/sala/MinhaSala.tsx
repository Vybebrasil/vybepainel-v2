// MINHA SALA (rota `minha-sala`; inventário v3/inventario/minha-sala.md): a sala da pessoa no escritório, com o quarto
// desenhado: quem está nela, a voz, o humor, o foco, a cor e o seu dia. Textos e contas em regras/minhaSala.ts.
import { motion } from 'motion/react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ZONAS_DO_PREDIO } from '../../../../mundo/planta.mjs';
import { avisar } from '../../casca/avisos';
import { abrirSazonal } from '../../casca/criarEstado';
import { datasDoAno } from '../../regras/sazonal.ts';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { ErroApi, pedir, useConsulta } from '../../dados/api';
import { useAprovacoes } from '../../dados/aprovacoes';
import { usePecas } from '../../dados/pecas';
import { useHoje, useSegundo } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { cascata, chega } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { perguntar } from '../../pecas/Confirmar';
import { montarDia } from '../../regras/fila.ts';
import * as D from '../../regras/decorar.ts';
import * as S from '../../regras/minhaSala.ts';
import type { Item } from '../../regras/quarto.ts';
import { filaDecidir } from '../../regras/portoes.ts';
import { abrirVoz, irParaSala, mudarHumor, useVoz } from '../../voz/motor';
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
import '../toolkit/toolkit.css';
import '../agentes/agentes.css';
import '../centro/centro.css';
import './sala.css';

const Quarto = lazy(() => import('./Quarto'));
const Personagem = lazy(() => import('../personagem/Personagem'));
const Decorar = lazy(() => import('./Decorar')), MontarSala = lazy(() => import('./MontarSala'));
import type { Salva } from './Decorar';
import type { Modelo, Montada } from './MontarSala';
import type { Cena } from './Quarto';

const ROTA = '/api/painel?area=minha_sala', ESCRITORIO = '/api/painel?area=escritorio';
const hhmm = (iso: string) => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''; };

function Convidar({ aoFechar }: { aoFechar: () => void }) {
  const [c, setC] = useState<{ link: string; expira: string } | null>(null), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const copiar = async (link: string) => { try { await navigator.clipboard.writeText(link); avisar('Link copiado. Mande pelo WhatsApp ou e-mail.', { ms: 5000 }); } catch { avisar('Não deu para copiar sozinho: selecione o link e copie.', { tipo: 'erro', ms: 6000 }); } };
  useEffect(() => { let vivo = true; void pedir<{ link: string; expira: string }>(`${ESCRITORIO}&acao=convite`, { method: 'POST', body: '{}' }).then((r) => { if (vivo) setC(r); }, (x) => { if (vivo) setErro(mensagemDe(x) || 'Não foi possível criar o convite agora.'); }); return () => { vivo = false; }; }, []);
  const cancelar = async () => { if (indo || (await perguntar({ titulo: 'Cancelar todos os convites?', texto: 'Quem entrou por eles sai do escritório. Para chamar alguém de novo, gere um link novo.', confirmar: 'Cancelar os convites', perigo: true })) == null) return; setIndo(true); try { await pedir(`${ESCRITORIO}&acao=convite-cancelar`, { method: 'POST', body: '{}' }); avisar('Convites cancelados. Para chamar alguém de novo, gere um link novo.', { ms: 6000 }); aoFechar(); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível cancelar agora.'); } finally { setIndo(false); } };
  return (<Janela titulo="Convidar para a sua sala" sub="link para alguém de fora, vale 12 horas" largura={480} aoFechar={aoFechar} pe={<><button type="button" className="v3-botao" disabled={indo} onClick={() => void cancelar()}>Cancelar todos os convites</button><button type="button" className="v3-botao" onClick={aoFechar}>Fechar</button><button type="button" className="v3-botao" data-tipo="claro" data-foco disabled={!c} onClick={() => c && void copiar(c.link)}>Copiar link</button></>}>
    <p className="v3-cl-apoio">Quem abrir este link entra como convidado: escolhe um boneco, chega onde você estiver e conversa por voz com quem estiver na mesma sala. Não vê nada do painel.</p>
    {erro ? <p className="v3-aj-erro" role="alert">{erro}</p> : !c ? <p className="v3-cq-estado" role="status">Criando o link…</p> : <><p className="v3-cl-apoio"><b>Link do convite</b> · vale até {hhmm(c.expira)}</p><code className="v3-tk-link">{c.link}</code></>}</Janela>);
}

export default function MinhaSala() {
  const hoje = useHoje(), { estado } = useSessao(), pessoa = estado.fase === 'dentro' ? estado.pessoa : null, eu = pessoa ? String(pessoa.id) : '', v = useVoz(), P = usePecas(), aprov = useAprovacoes();
  useEffect(() => { abrirVoz(); }, []);
  const lida = useConsulta<S.Sala>(ROTA, { validade: 60_000 }), [local, setLocal] = useState<S.Sala | null>(null), sala = local || lida.dados || null, [gravando, setGravando] = useState(''), [convidar, setConvidar] = useState(false), [vestindo, setVestindo] = useState(false), [cena, setCena] = useState<Cena | null>(null), [decorando, setDecorando] = useState(false), [salva, setSalva] = useState<Salva | null>(null), [visita, setVisita] = useState(''), [montada, setMontada] = useState(false);
  // Na tela estreita a sala e o painel ficam mais abaixo: decorar leva até eles.
  useEffect(() => { if (decorando && innerWidth < 1100) document.querySelector('.v3-sl-mesa')?.scrollIntoView({ block: 'start' }); }, [decorando]);
  useSegundo(Boolean(sala?.foco));
  const Dia = useMemo(() => montarDia(P.pecas, pessoa ? [{ id: eu, nome: pessoa.nome }] : [], hoje), [P.pecas, eu, hoje]), paraAprovar = aprov.dados ? filaDecidir(aprov.dados.pecas || [], P.pecas).length : null; // eslint-disable-line react-hooks/exhaustive-deps
  const conectado = v.presenca.conectado, minha = v.minhaSala, id = visita || minha, visitando = Boolean(visita), nome = id ? ZONAS_DO_PREDIO[id]?.nome || '' : '', F = S.faixa({ sala: id, nome, online: conectado ? v.online : [], eu, falando: v.falando, conectado, zona: v.zona, visitando }),
    outras = S.salasParaVisitar((v.presenca.base as { salas?: { id: string; pessoa_id?: string | number | null }[] } | null)?.salas, eu, (z) => ZONAS_DO_PREDIO[z]?.nome || ''), datas = S.proximasDatas(datasDoAno, hoje), T = S.tiras(Dia, paraAprovar, hoje), L = S.laranja(Dia, paraAprovar), W = S.semana(Dia);
  const erroDaLeitura = lida.erro && !sala ? S.erroDaSala(lida.erro instanceof ErroApi ? lida.erro.status : undefined, mensagemDe(lida.erro)) : '';
  const gravar = async (qual: string, corpo: object, ok: string) => { if (gravando) return; setGravando(qual); try { const r = await pedir<S.Sala>(ROTA, { method: 'POST', body: JSON.stringify(corpo) }); setLocal(r); avisar(ok, { ms: 4000 }); } catch (x) { avisar(S.erroDaSala(x instanceof ErroApi ? x.status : undefined, mensagemDe(x)), { tipo: 'erro', ms: 7000 }); } finally { setGravando(''); } };
  const cor = (sala?.cor || '').toLowerCase(), primeira = Dia.guia[0];
  // A decoração: a que acabou de ser salva aqui vale sobre a lida ao entrar no escritório.
  const B = v.presenca.base as D.Base, camada = id ? B?.mapa?.camadas?.[id] : undefined, donoDaSala = B?.salas?.find((x) => x.id === id)?.pessoa_id, perfil = B?.equipe?.find((p) => String(p.id) === String(visitando ? donoDaSala : eu))?.perfil, decoracao = (!visitando && salva?.decoracao) || D.acabamento(perfil), podeDecorar = Boolean(id) && !visitando && D.podeDecorar(B, id);
  const baseDaSala = useMemo(() => (salva && id && !visitando ? { ...(B || {}), mapa: { ...(B?.mapa || {}), camadas: { ...(B?.mapa?.camadas || {}), [id]: { itens: salva.itens, versao: salva.versao, em: new Date().toISOString() } } } } : B), [B, salva, id, visitando]);
  // Quem nunca montou o quarto começa por um modelo; a sala troca antes de a edição abrir.
  const montado = montada || perfil?.quarto_configurado === true, modelos = ((B as { quartos?: { modelos?: Modelo[] } } | null)?.quartos?.modelos || []);
  // Os móveis dos modelos são os gratuitos do dia a dia: dá para pôr quantos quiser.
  const gratis = [...new Set(modelos.flatMap((m) => (m.itens || []).map((i) => i[0])))];
  const aoMontar = (m: Montada) => { const d = D.acabamento(m.perfil), em = new Date().toISOString(); cena?.atualizar({ ...(B || {}), mapa: { ...(B?.mapa || {}), camadas: { ...(B?.mapa?.camadas || {}), [id]: { itens: m.mapa.itens, versao: m.mapa.versao, em } } } } as never, { ...m.perfil, ...d }); setSalva({ itens: m.mapa.itens, versao: m.mapa.versao, decoracao: d }); setMontada(true); };
  const perfilDaSala = useMemo(() => ({ ...(perfil || {}), ...decoracao }), [perfil, salva, visitando]); // eslint-disable-line react-hooks/exhaustive-deps
  const inicial: Salva = { itens: salva?.itens || cena?.itensDaSala() || [], versao: salva?.versao ?? camada?.versao ?? 0, decoracao };

  return (<motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-pp v3-sl" variants={cascata()} initial="fora" animate="dentro" aria-label="Minha sala">
    <motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>{id ? F.titulo : 'Minha sala'}</h1><p>{id ? F.sub : v.presenca.base ? 'sem sala vinculada' : 'lendo o escritório…'}</p></div><div className="v3-hoje-topo-lado">
      {F.rostos.length > 0 && <span className="v3-sl-rostos" aria-hidden="true">{F.rostos.map((r) => <i key={r.id} data-fala={r.fala || undefined} title={r.nome}>{r.letras}</i>)}{F.mais && <i>{F.mais}</i>}</span>}
      {podeDecorar && !decorando && <button type="button" className="v3-botao" disabled={!cena} title={cena ? 'Decorar: mudar móveis de lugar, girar, guardar e pôr do inventário' : 'A sala ainda não abriu'} onClick={() => setDecorando(true)}>Decorar</button>}
      {(outras.length > 0 || visitando) && !decorando && <select className="v3-sl-visitar" aria-label="Visitar a sala de outra pessoa" value={visita} onChange={(e) => { setVisita(e.target.value); setCena(null); }}><option value="">{visitando ? 'Voltar para a minha sala' : 'Visitar uma sala…'}</option>{outras.map((o) => <option key={o.zona} value={o.zona}>{o.nome}</option>)}</select>}
      {!visitando && !decorando && <button type="button" className="v3-botao" aria-haspopup="dialog" title="Mudar o rosto, o cabelo e a roupa do seu boneco" onClick={() => setVestindo(true)}>Seu personagem</button>}
      {id && !visitando && <button type="button" className="v3-botao" aria-haspopup="dialog" title="Mande um link para alguém de fora entrar na sua sala (vale 12 horas)" onClick={() => setConvidar(true)}>Convidar</button>}
      {id && (F.dentro ? <em className="v3-ta-selo" data-tom="pronto">Você está na sala</em> : <button type="button" className="v3-botao" data-tipo="claro" disabled={!conectado} title={conectado ? 'Entrar na sala: a voz passa a ser a dela' : 'O escritório ainda não conectou'} onClick={() => irParaSala(id)}>Entrar na sala</button>)}</div></motion.header>
    <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
      {!id && v.presenca.base && <p className="v3-cq-estado" role="status">{S.SEM_SALA}</p>}
      {visitando && <p className="v3-cq-estado" role="status">Você está vendo a sala de outra pessoa. Os números e o laranja continuam sendo do seu dia. <button type="button" className="v3-dm-link" onClick={() => { setVisita(''); setCena(null); }}>Voltar para a minha sala</button></p>}
      <div className="v3-fo-nums v3-ge-nums" role="group" aria-label="Números do seu dia" style={{ ['--n' as string]: 4 }}>{T.map((t) => <button key={t.id} type="button" className="v3-fo-num v3-sl-tira" data-tom={t.tom || undefined} title={t.id === 'aprovar' ? 'Aprovar as artes' : 'Abrir as suas tarefas'} onClick={() => irPara(t.id === 'aprovar' ? 'conteudo' : 'tarefas')}><small>{t.rotulo}</small><b className="v3-num">{t.valor}</b><span>{t.sub}</span></button>)}</div>
      <div className="v3-ge-agencia v3-sl-mesa" data-decorando={decorando || undefined}><div className="v3-pf-meio">
        {id && <Suspense fallback={<p className="v3-cq-estado">Montando a sua sala…</p>}><Quarto key={id} zona={id} nome={nome} base={baseDaSala as never} perfil={perfilDaSala} decorando={decorando} aoCena={setCena} online={conectado ? v.online : []} eu={eu} conectado={conectado} minhaZona={v.zona} trancada={v.trancas.includes(id)} falando={v.falando} /></Suspense>}
        {decorando && id && !montado && <Suspense fallback={<p className="v3-cq-estado">Abrindo os modelos…</p>}><MontarSala modelos={modelos} perfil={perfil || {}} aoMontar={aoMontar} aoSair={() => setDecorando(false)} /></Suspense>}
        {decorando && montado && cena && id && <Suspense fallback={<p className="v3-cq-estado">Abrindo o inventário…</p>}><Decorar cena={cena} zona={id} nome={nome || 'a sua sala'} inicial={inicial} economia={B?.economia} essenciais={B?.quartos?.essenciais || []} gratis={gratis} outroAndar={(B?.mapa?.camadas?.[`${id}-andar-1`]?.itens || []) as Item[]} aoSalvar={setSalva} aoSair={() => setDecorando(false)} /></Suspense>}
        {!visitando && <section className="v3-folha v3-cq-bloco v3-ge-bloco v3-sl-quarto" aria-label="A sala" style={cor ? { ['--sala' as string]: cor } : undefined} data-cor={cor ? '' : undefined}><header><h2>A sala</h2><small>{S.focoDeHoje(sala)}</small></header>
          <div className="v3-sl-linha"><b>Humor</b><span className="v3-seg" role="radiogroup" aria-label="Humor">{S.HUMORES.map(([k, n]) => <button key={k} type="button" role="radio" aria-checked={conectado && v.humor === k} aria-selected={conectado && v.humor === k} disabled={!conectado} title={conectado ? undefined : 'Entre no escritório para mudar o humor'} onClick={() => mudarHumor(k)}>{conectado && v.humor === k && <span className="v3-seg-marca" />}<span>{n}</span></button>)}</span>{!conectado && <small>o escritório ainda não conectou</small>}</div>
          <div className="v3-sl-linha"><b>Foco</b>{erroDaLeitura ? <small role="alert">{erroDaLeitura} <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></small> : !sala ? <small>lendo a sala…</small> : sala.foco ? <><em className="v3-ta-selo v3-num" data-tom="alerta" role="timer" aria-label="Tempo de foco">foco · {S.relogioDoFoco(sala.foco.inicio, Date.now())}</em>{sala.foco.rotulo && <small>{sala.foco.rotulo}</small>}<button type="button" className="v3-botao" disabled={Boolean(gravando)} onClick={() => void gravar('foco', { acao: 'foco_parar' }, 'Foco encerrado.')}>{gravando === 'foco' ? 'Parando…' : 'Parar o foco'}</button></>
            : <button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(gravando)} title={S.tituloDoFoco(primeira)} onClick={() => void gravar('foco', S.corpoDoFoco(primeira), primeira ? `Foco em ${primeira.d.nome}.` : 'Foco iniciado.')}>{gravando === 'foco' ? 'Iniciando…' : 'Iniciar foco'}</button>}</div>
          {sala && !erroDaLeitura && <div className="v3-sl-linha"><b>Cor da sala</b><span className="v3-tk-cores" role="group" aria-label="Cor da sala">{S.CORES.map(([c, n]) => <button key={c} type="button" className="v3-ficha" aria-pressed={cor === c} disabled={Boolean(gravando)} title={cor === c ? 'Tirar a cor' : undefined} onClick={() => void gravar('cor', S.corpoDaCor(cor, c), cor === c ? 'Cor da sala tirada.' : `Cor da sala: ${n}.`)}><i style={{ background: c }} aria-hidden="true" />{n}</button>)}</span></div>}
          <p className="v3-cl-apoio">{S.NOTA_DO_QUARTO}</p></section>}
        <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Sua semana"><header><h2>Sua semana</h2><small>prontas e previstas</small></header><div className="v3-fo-nums v3-ge-nums" style={{ ['--n' as string]: 3 }}>{W.map((x) => <button key={x.rotulo} type="button" className="v3-fo-num v3-sl-tira" data-tom={x.tom || undefined} onClick={() => irPara('tarefas')}><b className="v3-num">{x.valor}</b><span>{x.rotulo}</span></button>)}</div><p className="v3-cl-apoio">Acima de {S.LIMITE_DO_DIA} peças num dia, o número fica em vermelho.</p></section>
      </div>
      <aside className="v3-ge-consulta" aria-label="Consulta">
        <section className="v3-borda-luz v3-acao" aria-label="VYBES: seu dia"><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>VYBES · seu dia</small><p>{L.numero && <b className="v3-num">{L.numero}</b>}<span>{L.frase}</span></p>{L.apoio && <p className="v3-ge-apoio">{L.apoio}</p>}
          <div className="v3-ge-botoes">{L.botoes.map((b) => b === 'aprovar' ? <button key={b} type="button" className="v3-botao" data-tipo="claro" onClick={() => irPara('conteudo')}>Aprovar</button> : b === 'primeira' ? <button key={b} type="button" className="v3-botao" data-tipo="claro" onClick={() => abrirPeca(L.peca)}>Abrir a primeira</button> : <button key={b} type="button" className="v3-botao" onClick={() => irPara('tarefas')}>Abrir o dia</button>)}</div></div></section>
        <section className="v3-folha v3-cq-bloco" aria-label="Datas"><header><h2>Datas</h2><button type="button" className="v3-dm-link" onClick={() => abrirSazonal()}>calendário</button></header>{datas.vazio ? <p className="v3-cq-estado">{datas.vazio}</p> : datas.linhas.map((d) => <button key={d.id} type="button" className="v3-cq-item" onClick={() => abrirSazonal()}><span><b>{d.nome}</b></span><small>{d.quando}</small></button>)}</section>
        <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('equipe')}><span><b>Equipe online</b> · quem está e as salas</span></button><button type="button" className="v3-cq-item" onClick={() => irPara('predio')}><span><b>Prédio</b> · os andares e as salas do time</span></button><button type="button" className="v3-cq-item" onClick={() => irPara('loja')}><span><b>Loja</b> · móveis e roupas</span></button></section>
      </aside></div>
    </motion.div>
    {convidar && <Convidar aoFechar={() => setConvidar(false)} />}
    {vestindo && <Suspense fallback={null}><Personagem aoFechar={() => setVestindo(false)} /></Suspense>}
  </motion.section>);
}
