// MINHA SALA (rota `minha-sala`; inventário v3/inventario/minha-sala.md): a sala da pessoa no escritório, com o quarto
// desenhado: quem está nela, a voz, o humor, o foco, a cor e o seu dia. Textos e contas em regras/minhaSala.ts.
import { motion } from 'motion/react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ZONAS_DO_PREDIO } from '../../../../mundo/planta.mjs';
import { avisar } from '../../casca/avisos';
import { abrirSazonal } from '../../casca/criarEstado';
import { datasDoAno } from '../../regras/sazonal.ts';
import { irPara } from '../../casca/rota';
import { mostrarSala, useSalaAberta } from '../../casca/salaAberta';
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
import { acharPessoa } from '../hoje/pessoaDoDia';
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
import { SuaFila, TimeAgora } from './AoLado';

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
  const cancelar = async () => { if (indo || (await perguntar({ titulo: 'Cancelar todos os convites?', texto: 'Quem entrou por eles sai da sua sala em até 5 minutos. Para chamar alguém de novo, gere um link novo.', confirmar: 'Cancelar os convites', perigo: true })) == null) return; setIndo(true); try { await pedir(`${ESCRITORIO}&acao=convite-cancelar`, { method: 'POST', body: '{}' }); avisar('Convites cancelados. Para chamar alguém de novo, gere um link novo.', { ms: 6000 }); aoFechar(); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível cancelar agora.'); } finally { setIndo(false); } };
  return (<Janela titulo="Convidar amigo" sub="um link para entrar na sua sala, vale 12 horas" largura={480} aoFechar={aoFechar} pe={<><button type="button" className="v3-botao" disabled={indo} onClick={() => void cancelar()}>Cancelar todos os convites</button><button type="button" className="v3-botao" onClick={aoFechar}>Fechar</button><button type="button" className="v3-botao" data-tipo="claro" data-foco disabled={!c} onClick={() => c && void copiar(c.link)}>Copiar link</button></>}>
    <p className="v3-cl-apoio">Quem abrir este link escreve o nome, escolhe um boneco e entra só na sua sala, sem conta. Conversa por voz com quem estiver nela. Não vê o Vybe OS nem as outras salas.</p>
    {erro ? <p className="v3-aj-erro" role="alert">{erro}</p> : !c ? <p className="v3-cq-estado" role="status">Criando o link…</p> : <><p className="v3-cl-apoio"><b>Link do convite</b> · vale até {hhmm(c.expira)}</p><code className="v3-tk-link">{c.link}</code></>}</Janela>);
}

export default function MinhaSala() {
  const hoje = useHoje(), { estado } = useSessao(), pessoa = estado.fase === 'dentro' ? estado.pessoa : null, eu = pessoa ? String(pessoa.id) : '', v = useVoz(), P = usePecas(), aprov = useAprovacoes();
  const visita = useSalaAberta();
  // Saiu da tela: da próxima vez ela abre na sala da própria pessoa.
  useEffect(() => { abrirVoz(); return () => mostrarSala(''); }, []);
  useEffect(() => { setDecorando(false); }, [visita]);
  const lida = useConsulta<S.Sala>(ROTA, { validade: 60_000 }), [local, setLocal] = useState<S.Sala | null>(null), sala = local || lida.dados || null, [gravando, setGravando] = useState(''), [convidar, setConvidar] = useState(false), [vestindo, setVestindo] = useState(false), [cena, setCena] = useState<Cena | null>(null), [decorando, setDecorando] = useState(false), [salva, setSalva] = useState<Salva | null>(null), [montada, setMontada] = useState(false);
  // Na tela estreita a sala e o painel ficam mais abaixo: decorar leva até eles.
  useEffect(() => { if (decorando && innerWidth < 1100) document.querySelector('.v3-sl-mesa')?.scrollIntoView({ block: 'start' }); }, [decorando]);
  useSegundo(Boolean(sala?.foco));
  // Nas demandas cada pessoa tem outro número: quem é quem se acha pelo nome, como em Minhas tarefas.
  const naFila = useMemo(() => acharPessoa(pessoa?.nome || '', P.pessoas), [pessoa?.nome, P.pessoas]);
  const Dia = useMemo(() => montarDia(P.pecas, naFila ? [naFila] : [], hoje), [P.pecas, naFila, hoje]), decisoes = useMemo(() => (aprov.dados ? filaDecidir(aprov.dados.pecas || [], P.pecas) : null), [aprov.dados, P.pecas]), paraAprovar = decisoes ? decisoes.length : null;
  const conectado = v.presenca.conectado, minha = v.minhaSala, id = visita || minha, visitando = Boolean(visita), nome = id ? ZONAS_DO_PREDIO[id]?.nome || '' : '', F = S.faixa({ sala: id, nome, online: conectado ? v.online : [], eu, falando: v.falando, conectado, zona: v.zona, visitando }),
    outras = S.salasParaVisitar((v.presenca.base as { salas?: { id: string; pessoa_id?: string | number | null }[] } | null)?.salas, eu, (z) => ZONAS_DO_PREDIO[z]?.nome || ''), datas = S.proximasDatas(datasDoAno, hoje), T = S.placar(Dia, paraAprovar, hoje), L = S.laranja(Dia, paraAprovar), fila = useMemo(() => S.suaFila(Dia, decisoes || [], hoje), [Dia, decisoes, hoje]), time = S.timeAgora(conectado ? v.online : [], eu, (z) => ZONAS_DO_PREDIO[z]?.nome || '');
  const erroDaLeitura = lida.erro && !sala ? S.erroDaSala(lida.erro instanceof ErroApi ? lida.erro.status : undefined, mensagemDe(lida.erro)) : '';
  const gravar = async (qual: string, corpo: object, ok: string) => { if (gravando) return; setGravando(qual); try { const r = await pedir<S.Sala>(ROTA, { method: 'POST', body: JSON.stringify(corpo) }); setLocal(r); avisar(ok, { ms: 4000 }); } catch (x) { avisar(S.erroDaSala(x instanceof ErroApi ? x.status : undefined, mensagemDe(x)), { tipo: 'erro', ms: 7000 }); } finally { setGravando(''); } };
  const cor = (sala?.cor || '').toLowerCase(), primeira = Dia.guia[0];
  // A decoração: a que acabou de ser salva aqui vale sobre a lida ao entrar no escritório.
  const B = v.presenca.base as D.Base, camada = id ? B?.mapa?.camadas?.[id] : undefined, donoDaSala = B?.salas?.find((x) => x.id === id)?.pessoa_id, perfil = B?.equipe?.find((p) => String(p.id) === String(visitando ? donoDaSala : eu))?.perfil, decoracao = (!visitando && salva?.decoracao) || D.acabamento(perfil), podeDecorar = Boolean(id) && !visitando && D.podeDecorar(B, id);
  // O balão do computador é do dono da sala: na minha, o meu dia; visitando, o dia de quem é dono dela.
  const dono = String(donoDaSala ?? ''), nomeDoDono = visitando ? (B?.equipe as { id: string | number; nome?: string }[] | undefined)?.find((p) => String(p.id) === dono)?.nome || '' : '';
  const donoNaFila = useMemo(() => (nomeDoDono ? acharPessoa(nomeDoDono, P.pessoas) : null), [nomeDoDono, P.pessoas]);
  const balao = useMemo(() => (!visitando ? S.balao(Dia, '', hoje, decisoes || []) : donoNaFila ? S.balao(montarDia(P.pecas, [donoNaFila], hoje), nomeDoDono.split(' ')[0], hoje) : null), [Dia, P.pecas, visitando, donoNaFila, nomeDoDono, hoje, decisoes]);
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
      {(outras.length > 0 || visitando) && !decorando && <select className="v3-sl-visitar" aria-label="Visitar a sala de outra pessoa" value={visita} onChange={(e) => { mostrarSala(e.target.value); }}><option value="">{visitando ? 'Voltar para a minha sala' : 'Visitar uma sala…'}</option>{outras.map((o) => <option key={o.zona} value={o.zona}>{o.nome}</option>)}</select>}
      {!visitando && !decorando && <button type="button" className="v3-botao" aria-haspopup="dialog" title="Mudar o rosto, o cabelo e a roupa do seu boneco" onClick={() => setVestindo(true)}>Seu personagem</button>}
      {id && !visitando && <button type="button" className="v3-botao" aria-haspopup="dialog" title="Mande um link para um amigo entrar só na sua sala (vale 12 horas)" onClick={() => setConvidar(true)}>Convidar amigo</button>}
      {id && (F.dentro ? <em className="v3-ta-selo" data-tom="pronto">Você está na sala</em> : <button type="button" className="v3-botao" data-tipo="claro" disabled={!conectado} title={conectado ? 'Entrar na sala: a voz passa a ser a dela' : 'O escritório ainda não conectou'} onClick={() => irParaSala(id)}>Entrar na sala</button>)}</div></motion.header>
    <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
      {!id && v.presenca.base && <p className="v3-cq-estado" role="status">{S.SEM_SALA}</p>}
      {visitando && <p className="v3-cq-estado" role="status">Você está vendo a sala de outra pessoa. O balão no computador é do dia dela; os números e a fila continuam sendo os seus. <button type="button" className="v3-dm-link" onClick={() => { mostrarSala(''); }}>Voltar para a minha sala</button></p>}
      <div className="v3-ge-agencia v3-sl-mesa" data-decorando={decorando || undefined}><div className="v3-pf-meio">
        <section className="v3-folha v3-sl-moldura" aria-label="A sala" style={!visitando && cor ? { ['--sala' as string]: cor } : undefined} data-cor={!visitando && cor ? '' : undefined}>
        {!decorando && <div className="v3-sl-placar" role="group" aria-label="Números do seu dia">{T.map((t) => <button key={t.id} type="button" data-tom={t.tom || undefined} title={t.id === 'aprovar' ? 'Aprovar as artes' : 'Abrir as suas tarefas'} onClick={() => irPara(t.id === 'aprovar' ? 'conteudo' : 'tarefas')}><small>{t.rotulo}</small><b className="v3-num">{t.valor}</b><span>{t.sub}</span></button>)}</div>}
        {id && <Suspense fallback={<p className="v3-cq-estado">Montando a sua sala…</p>}><Quarto key={id} zona={id} nome={nome} base={baseDaSala as never} perfil={perfilDaSala} decorando={decorando} aoCena={setCena} online={conectado ? v.online : []} eu={eu} conectado={conectado} minhaZona={v.zona} trancada={v.trancas.includes(id)} falando={v.falando} dia={P.pecas.length ? balao : null} /></Suspense>}
        {!visitando && !decorando && <div className="v3-sl-controles">
          <div className="v3-sl-linha"><b>Humor</b><span className="v3-seg" role="radiogroup" aria-label="Humor">{S.HUMORES.map(([k, n]) => <button key={k} type="button" role="radio" aria-checked={conectado && v.humor === k} aria-selected={conectado && v.humor === k} disabled={!conectado} title={conectado ? undefined : 'Entre no escritório para mudar o humor'} onClick={() => mudarHumor(k)}>{conectado && v.humor === k && <span className="v3-seg-marca" />}<span>{n}</span></button>)}</span>{!conectado && <small>o escritório ainda não conectou</small>}</div>
          <div className="v3-sl-linha"><b title={S.focoDeHoje(sala)}>Foco</b>{erroDaLeitura ? <small role="alert">{erroDaLeitura} <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></small> : !sala ? <small>lendo a sala…</small> : sala.foco ? <><em className="v3-ta-selo v3-num" data-tom="alerta" role="timer" aria-label="Tempo de foco">foco · {S.relogioDoFoco(sala.foco.inicio, Date.now())}</em>{sala.foco.rotulo && <small>{sala.foco.rotulo}</small>}<button type="button" className="v3-botao" disabled={Boolean(gravando)} onClick={() => void gravar('foco', { acao: 'foco_parar' }, 'Foco encerrado.')}>{gravando === 'foco' ? 'Parando…' : 'Parar o foco'}</button></>
            : <button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(gravando)} title={S.tituloDoFoco(primeira)} onClick={() => void gravar('foco', S.corpoDoFoco(primeira), primeira ? `Foco em ${primeira.d.nome}.` : 'Foco iniciado.')}>{gravando === 'foco' ? 'Iniciando…' : 'Iniciar foco'}</button>}</div>
          {sala && !erroDaLeitura && <div className="v3-sl-linha"><b>Cor</b><span className="v3-tk-cores" role="group" aria-label="Cor da sala">{S.CORES.map(([c, n]) => <button key={c} type="button" className="v3-ficha" aria-pressed={cor === c} disabled={Boolean(gravando)} title={cor === c ? `${n}: tirar a cor` : n} aria-label={n} onClick={() => void gravar('cor', S.corpoDaCor(cor, c), cor === c ? 'Cor da sala tirada.' : `Cor da sala: ${n}.`)}><i style={{ background: c }} aria-hidden="true" /></button>)}</span></div>}
          <button type="button" className="v3-dm-link" title={S.NOTA_DO_QUARTO} onClick={() => irPara('loja')}>Loja de móveis</button></div>}
        </section>
        {decorando && id && !montado && <Suspense fallback={<p className="v3-cq-estado">Abrindo os modelos…</p>}><MontarSala modelos={modelos} perfil={perfil || {}} aoMontar={aoMontar} aoSair={() => setDecorando(false)} /></Suspense>}
        {decorando && montado && cena && id && <Suspense fallback={<p className="v3-cq-estado">Abrindo o inventário…</p>}><Decorar cena={cena} zona={id} nome={nome || 'a sua sala'} inicial={inicial} economia={B?.economia} essenciais={B?.quartos?.essenciais || []} gratis={gratis} outroAndar={(B?.mapa?.camadas?.[`${id}-andar-1`]?.itens || []) as Item[]} aoSalvar={setSalva} aoSair={() => setDecorando(false)} /></Suspense>}
      </div>
      <aside className="v3-ge-consulta" aria-label="Consulta">
        <section className="v3-borda-luz v3-acao" aria-label="VYBES: seu dia"><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>VYBES · seu dia</small><p>{L.numero && <b className="v3-num">{L.numero}</b>}<span>{L.frase}</span></p>{L.apoio && <p className="v3-ge-apoio">{L.apoio}</p>}
          <div className="v3-ge-botoes">{L.botoes.map((b) => b === 'aprovar' ? <button key={b} type="button" className="v3-botao" data-tipo="claro" onClick={() => irPara('conteudo')}>Aprovar</button> : b === 'primeira' ? <button key={b} type="button" className="v3-botao" data-tipo="claro" onClick={() => abrirPeca(L.peca)}>Abrir a primeira</button> : <button key={b} type="button" className="v3-botao" onClick={() => irPara('tarefas')}>Abrir o dia</button>)}</div></div></section>
        <SuaFila linhas={fila} lendo={!P.pecas.length} />
        <TimeAgora gente={time} conectado={conectado} trancas={v.trancas} />
        <section className="v3-folha v3-cq-bloco v3-sl-datas" aria-label="Datas"><header><h2>Datas</h2><button type="button" className="v3-dm-link" onClick={() => abrirSazonal()}>calendário</button></header>{datas.vazio ? <p className="v3-cq-estado">{datas.vazio}</p> : datas.linhas.map((d) => <button key={d.id} type="button" className="v3-cq-item" onClick={() => abrirSazonal()}><span><b>{d.nome}</b></span><small>{d.quando}</small></button>)}</section>
      </aside></div>
    </motion.div>
    {convidar && <Convidar aoFechar={() => setConvidar(false)} />}
    {vestindo && <Suspense fallback={null}><Personagem aoFechar={() => setVestindo(false)} /></Suspense>}
  </motion.section>);
}
