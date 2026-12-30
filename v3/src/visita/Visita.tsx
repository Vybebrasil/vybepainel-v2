// A PÁGINA DE QUEM FOI CONVIDADO (Paulo, 30/12/2026: "só ver a minha sala mesmo"). Sem conta: escreve o nome, escolhe um
// boneco e entra só na sala de quem mandou o link. Não carrega nada do Vybe OS (main.tsx) e as travas de verdade estão no
// servidor (server/escritorio-convite.js): fora da sala, o cookie do convidado não abre nada.
import { MotionConfig, motion } from 'motion/react';
import { Suspense, lazy, useEffect, useState, type FormEvent } from 'react';
import { Avisos } from '../casca/avisos';
import { BarraDaSala } from '../casca/BarraDaSala';
import { ErroApi, pedir } from '../dados/api';
import { mola } from '../motor/movimento';
import { Perguntas } from '../pecas/Confirmar';
import { Vidro } from '../pecas/Vidro';
import { conviteDoEndereco, primeiroNome, situacao } from '../regras/visita.ts';
import { abrirVisita, encerrarVisita, useVoz } from '../voz/motor';
import { vigiarFolego } from './folego';
import '../casca/casca.css';
import '../telas/centro/centro.css';
import '../telas/sala/sala.css';
import './visita.css';

const Quarto = lazy(() => import('../telas/sala/Quarto'));
const ROTA = '/api/painel?area=convite';
type Boneco = { rotulo: string; figura: string };
type Convite = { anfitriao: { nome: string }; bonecos: Boneco[]; expira: string };
type Base = { eu: string; convidado: { nome: string; anfitriao: { id: string; nome: string }; salaAnfitriao: string }; equipe: { id: string; perfil: Record<string, unknown> }[] };
type Fase = { qual: 'abrindo' } | { qual: 'conta' } | { qual: 'convite'; token: string; c: Convite } | { qual: 'sala'; base: Base } | { qual: 'fim'; titulo: string; texto: string };

const mandar = <T,>(acao: string, corpo: object) => pedir<T>(`${ROTA}&acao=${acao}`, { method: 'POST', cache: 'no-store', body: JSON.stringify({ ...corpo, acao }) });
const mensagem = (e: unknown) => (e instanceof ErroApi ? e.message : 'Não deu para entrar agora.');
const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const retrato = (figura: string) => `https://www.habbo.com/habbo-imaging/avatarimage?${new URLSearchParams({ figure: figura, direction: '2', head_direction: '2', action: 'std', gesture: 'sml', size: 'n' })}`;

export function Visita() {
  const [fase, setFase] = useState<Fase>({ qual: 'abrindo' });
  useEffect(() => { document.title = 'Convite · Vybe'; let vivo = true;
    void (async () => { const token = conviteDoEndereco(location.hash);
      // Quem é da equipe já tem a própria entrada: como convidado, só em janela anônima.
      const daCasa = await pedir('/api/sessao').then(() => true, () => false); if (!vivo) return; if (daCasa) { setFase({ qual: 'conta' }); return; }
      try { const f: Fase = token ? { qual: 'convite', token, c: await mandar<Convite>('abrir', { token }) } : { qual: 'sala', base: await pedir<Base>(`${ROTA}&acao=entrada`, { cache: 'no-store' }) }; if (vivo) setFase(f); }
      catch (e) { if (vivo) setFase({ qual: 'fim', titulo: 'Este convite não abre mais', texto: mensagem(e) }); }
    })(); return () => { vivo = false; }; }, []);
  const entrou = (base: Base) => { history.replaceState(null, '', `${location.pathname}#visita`); setFase({ qual: 'sala', base }); };
  const sair = async () => { encerrarVisita(); await mandar('sair', {}).catch(() => {}); setFase({ qual: 'fim', titulo: 'Você saiu da sala', texto: 'Para voltar, abra o link do convite de novo.' }); };
  return (<MotionConfig reducedMotion="user">
    <div className="v3-ambiente" aria-hidden="true"><i /><i /><i /></div>
    {fase.qual === 'sala' ? <Sala base={fase.base} aoSair={() => void sair()} aoAcabar={(texto) => setFase({ qual: 'fim', titulo: 'O convite acabou', texto })} />
      : <main className="v3-entrada"><Vidro className="v3-entrada-cartao v3-vi-cartao" initial={{ opacity: 0, y: 26, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={mola.assentar}>
        {fase.qual === 'abrindo' ? <p role="status">Abrindo o convite…</p>
          : fase.qual === 'conta' ? <><h1>Você já está no Vybe OS</h1><p>Este link é para quem não tem conta. Para ver a sala como o seu convidado vê, abra o link numa janela anônima.</p><a className="v3-botao" data-tipo="acao" href="/">Ir para o Vybe OS</a></>
          : fase.qual === 'fim' ? <div role="status"><h1>{fase.titulo}</h1><p>{fase.texto}</p></div>
          : <Chegada token={fase.token} c={fase.c} aoEntrar={entrou} />}
      </Vidro></main>}
    <Perguntas />
    <Avisos />
  </MotionConfig>);
}

function Chegada({ token, c, aoEntrar }: { token: string; c: Convite; aoEntrar: (b: Base) => void }) {
  const [nome, setNome] = useState(''), [boneco, setBoneco] = useState(0), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), quem = primeiroNome(c.anfitriao.nome);
  const enviar = async (e: FormEvent) => { e.preventDefault(); if (indo) return; if (nome.trim().length < 2) { setErro('Escreva o seu nome para entrar.'); return; }
    setIndo(true); setErro(''); try { aoEntrar(await mandar<Base>('entrar', { token, nome, boneco })); } catch (x) { setErro(mensagem(x)); setIndo(false); } };
  return (<form onSubmit={(e) => void enviar(e)}>
    <h1>{quem} chamou você para a sala</h1>
    <p>Escreva o seu nome e escolha como quer aparecer.</p>
    <label className="v3-campo"><span>Seu nome</span><input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} autoComplete="given-name" autoFocus /></label>
    <fieldset className="v3-vi-bonecos"><legend>Seu boneco</legend>{c.bonecos.map((b, i) => <label key={b.figura}><input type="radio" name="boneco" checked={boneco === i} onChange={() => setBoneco(i)} /><img src={retrato(b.figura)} width={64} height={110} alt="" referrerPolicy="no-referrer" /><span>{b.rotulo}</span></label>)}</fieldset>
    {erro && <p className="v3-aviso" role="alert">{erro}</p>}
    <button type="submit" className="v3-botao" data-tipo="acao" disabled={indo}>{indo ? 'Entrando…' : 'Entrar na sala'}</button>
    <p className="v3-vi-nota">O convite vale até {hora(c.expira)}. O microfone começa desligado.</p>
  </form>);
}

function Sala({ base, aoSair, aoAcabar }: { base: Base; aoSair: () => void; aoAcabar: (motivo: string) => void }) {
  const v = useVoz(), { anfitriao, salaAnfitriao: id } = base.convidado, quem = primeiroNome(anfitriao.nome), conectado = v.presenca.conectado;
  useEffect(() => { abrirVisita(aoAcabar); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => vigiarFolego(), []);
  const naSala = v.online.some((p) => p.id === base.eu), atual = (v.presenca.base as unknown as Base | null)?.equipe ? v.presenca.base as unknown as Base : base, perfil = atual.equipe.find((p) => p.id === anfitriao.id)?.perfil || {};
  const outros = v.online.filter((p) => p.id !== base.eu), frase = v.presenca.erroConexao && !conectado ? `Sem conexão com a sala: ${v.presenca.erroConexao}.` : situacao({ conectado, naSala, trancada: v.trancas.includes(id), anfitriao: quem, presente: outros.some((p) => p.id === anfitriao.id), outros: outros.length });
  return (<Vidro className="v3-vi" initial={{ opacity: 0, scale: 0.975, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={mola.calma}>
    <header><h1>Sala de {quem}</h1><p role="status">{frase}</p></header>
    <main className="v3-folha"><motion.div className="v3-vi-sala" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><Suspense fallback={<p className="v3-ce-aviso" role="status">Montando a sala…</p>}>
      <Quarto zona={id} nome={`Sala de ${quem}`} base={atual as never} perfil={perfil} online={v.online} eu={base.eu} conectado={conectado} minhaZona={naSala ? id : ''} trancada={v.trancas.includes(id)} falando={v.falando} />
    </Suspense></motion.div></main>
    <BarraDaSala visita={{ sala: `Sala de ${quem}`, aoSair }} />
  </Vidro>);
}
