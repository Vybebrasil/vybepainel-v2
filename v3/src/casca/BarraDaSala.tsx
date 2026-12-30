// A BARRA DA SALA (dockSalasHtml, vybe-mundo.js:3498; inventário escritorio-voz-e-barra.md §4 e §5): a peça da voz (quem
// está na minha sala, onde estou e o botão da fase), microfone, ouvir, câmera, tela, a minha sala e o painel Salas (quem
// está em cada sala, entrar, ir até alguém, chamar). Não existe "Sair da chamada": quem não quer falar fica mudo.
// Tudo lê de um estado só (voz/motor.ts); o "Entrar" só aparece na fase "fora".
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { PLANTA, SALAS_DO_TIME, ZONAS_DO_PREDIO, nomeDoNivel } from '../../../mundo/planta.mjs';
import { mola } from '../motor/movimento';
import { Janela } from '../pecas/Janela';
import { ehSalaDePessoa } from '../regras/minhaSala.ts';
import { botaoDaVoz, canalDaZona, cartaoForaDasSalas, estadoDaVozNoPainel, fraseDaFase, textoDaPecaDaVoz } from '../regras/voz.ts';
import { PainelDeAudio } from './PainelDeAudio';
import { Palco } from './Palco';
import { useEntrarNaSala, verSala } from './salaAberta';
import { abrirVoz, aceitarConvite, alternarMidia, alternarSurdo, chamarPessoa, entrarNaVoz, liberarMicrofone, liberarSom, recusarConvite, useVoz } from '../voz/motor';

const Icone = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;
const IC = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', micOff: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/>',
  som: '<path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9a4 4 0 0 1 0 6"/>', semSom: '<path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9l5 6M21 9l-5 6"/>',
  camera: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3z"/>', tela: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6M12 17v4"/>',
  casa: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>', salas: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  porta: '<path d="M14 4H6v16h8"/><path d="M10 12h10M17 9l3 3-3 3"/>',
  ajustes: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  cadeado: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const iniciais = (nome: string) => nome.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';
const primeiro = (nome: string) => nome.trim().split(/\s+/)[0] || '';
const nomeDaZona = (z: string) => ZONAS_DO_PREDIO[z]?.nome || (z ? z : 'Fora das salas');
const andarDaZona = (z: string) => { const a = ZONAS_DO_PREDIO[z]?.andar; if (!a) return { nivel: -1, rotulo: 'Outras salas' }; if (a === SALAS_DO_TIME) return { nivel: 0.5, rotulo: 'Salas do time' }; const p = PLANTA.find((x) => x.id === a); return p ? { nivel: p.nivel, rotulo: nomeDoNivel(p) } : { nivel: -1, rotulo: 'Outras salas' }; };

// Na visita (o link de "Convidar amigo") a barra só tem a voz e "Sair": nem Minha sala, nem Salas, nem chamados.
export function BarraDaSala({ visita }: { visita?: { sala: string; aoSair: () => void } } = {}) {
  const v = useVoz();
  useEffect(() => { if (!visita) abrirVoz(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [salas, setSalas] = useState(false);
  const [audio, setAudio] = useState(false);
  useEffect(() => {
    if (!salas && !audio) return;
    const fora = (e: PointerEvent) => { if (!(e.target as Element).closest?.('.v3-bs, .v3-bs-painel, .v3-avisos')) { setSalas(false); setAudio(false); } };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSalas(false); setAudio(false); } };
    addEventListener('pointerdown', fora); addEventListener('keydown', tecla);
    return () => { removeEventListener('pointerdown', fora); removeEventListener('keydown', tecla); };
  }, [salas, audio]);

  const f = v.fase, md = v.midia, bt = botaoDaVoz(f), dentro = f.fase === 'na-sala', esperando = f.fase === 'conectando' || f.fase === 'reconectando';
  const naZona = v.zona ? v.online.filter((p) => p.zona === v.zona) : [];
  const nomeDe = (id: string) => (id === v.eu ? 'Você' : primeiro(v.online.find((p) => p.id === id)?.nome || v.chamada.outros.find((o) => o.pessoa === id)?.nome || ''));
  const texto = textoDaPecaDaVoz({ nomeDaSala: visita ? visita.sala : v.zona ? nomeDaZona(v.zona) : '', fase: f.fase, naZona: naZona.length, naTela: md.transmitindo.map(nomeDe).filter(Boolean) });
  const entrar = useEntrarNaSala();
  const item = (o: { chave: string; rotulo: string; icone: string; dica: string; aoClicar?: () => void; desligado?: boolean; tom?: 'ligado' | 'mudo' | 'bloqueado' | 'surdo'; aberto?: boolean; conta?: number }) => (
    <motion.button key={o.chave} type="button" className="v3-bs-item" data-tom={o.tom} data-aberto={o.aberto ? '' : undefined} aria-expanded={o.aberto} title={o.dica} aria-label={o.dica} disabled={o.desligado} whileTap={o.desligado ? undefined : { scale: 0.94 }} transition={mola.toque} onClick={o.aoClicar}>
      <Icone d={o.icone} /><span>{o.rotulo}</span>{o.conta ? <b>{o.conta}</b> : null}
    </motion.button>);
  const microfone = md.mic === 'bloqueado'
    ? item({ chave: 'mic', rotulo: 'Bloqueado', icone: IC.micOff, tom: 'bloqueado', dica: `${v.chamada.erroMic || 'O navegador bloqueou o microfone'}. Clique para tentar de novo.`, aoClicar: () => void liberarMicrofone() })
    : md.mic === 'ligado' ? item({ chave: 'mic', rotulo: 'Microfone', icone: IC.mic, tom: 'ligado', dica: 'Microfone ligado: clique para silenciar', aoClicar: () => void alternarMidia('audio') })
    : md.mic === 'mudo' ? item({ chave: 'mic', rotulo: 'Mudo', icone: IC.micOff, tom: 'mudo', dica: 'Você está mudo: ninguém te ouve. Clique para falar', aoClicar: () => void alternarMidia('audio') })
    : item({ chave: 'mic', rotulo: 'Microfone', icone: IC.micOff, desligado: true, dica: esperando ? 'O microfone liga quando a voz conectar' : 'Liga dentro de uma sala' });
  const ouvir = md.som === 'bloqueado' ? item({ chave: 'ouvir', rotulo: 'Ativar som', icone: IC.semSom, tom: 'bloqueado', dica: 'O navegador bloqueou o som da chamada: clique para ouvir', aoClicar: () => void liberarSom() })
    : v.surdo ? item({ chave: 'ouvir', rotulo: 'Sem som', icone: IC.semSom, tom: 'surdo', dica: 'Você não está ouvindo ninguém: clique para voltar a ouvir', aoClicar: alternarSurdo })
    : item({ chave: 'ouvir', rotulo: 'Ouvir', icone: IC.som, dica: 'Silenciar as vozes só para você', aoClicar: alternarSurdo });
  const camera = md.camera === 'bloqueada' ? item({ chave: 'camera', rotulo: 'Bloqueada', icone: IC.camera, tom: 'bloqueado', dica: `${v.chamada.erroCamera || 'O navegador bloqueou a câmera'}. Clique para tentar de novo.`, aoClicar: () => void alternarMidia('video') })
    : md.camera === 'ligada' ? item({ chave: 'camera', rotulo: 'Câmera', icone: IC.camera, tom: 'ligado', dica: 'Câmera ligada: clique para desligar', aoClicar: () => void alternarMidia('video') })
    : item({ chave: 'camera', rotulo: 'Câmera', icone: IC.camera, desligado: !dentro, dica: dentro ? 'Ligar a câmera' : 'Entre numa sala com voz para usar a câmera', aoClicar: () => void alternarMidia('video') });
  const tela = md.tela === 'sem-suporte' ? item({ chave: 'tela', rotulo: 'Tela', icone: IC.tela, desligado: true, dica: 'Este navegador não transmite a tela (iPhone e iPad não deixam)' })
    : md.tela === 'transmitindo' ? item({ chave: 'tela', rotulo: 'Mostrando', icone: IC.tela, tom: 'ligado', dica: 'Você está mostrando a tela: clique para parar', aoClicar: () => void alternarMidia('screen') })
    : item({ chave: 'tela', rotulo: 'Tela', icone: IC.tela, desligado: !dentro, dica: dentro ? 'Mostrar minha tela para a sala' : 'Entre numa sala com voz para mostrar a tela', aoClicar: () => void alternarMidia('screen') });

  // O painel Salas.
  const porZona = new Map<string, typeof v.online>();
  for (const p of v.online) if (p.zona && ZONAS_DO_PREDIO[p.zona]) porZona.set(p.zona, [...(porZona.get(p.zona) || []), p]);
  const todas = Object.keys(ZONAS_DO_PREDIO).map((id) => ({ id, gente: porZona.get(id) || [], ...andarDaZona(id) }));
  const comGente = todas.filter((s) => s.gente.length).sort((a, b) => b.nivel - a.nivel), vazias = todas.filter((s) => !s.gente.length && s.id !== 'foco');
  const mudoDe = (id: string) => (id === v.eu ? !v.chamada.audio && dentro : v.chamada.outros.some((o) => o.pessoa === id && !o.audio));
  const outros = v.online.filter((p) => p.id !== v.eu && p.zona !== v.zona);
  const naReuniao = v.chamada.outros.filter((o) => naZona.some((p) => p.id === o.pessoa));
  const estado = estadoDaVozNoPainel({ fase: f, pausadaComCanal: v.chamada.pausada && Boolean(canalDaZona(v.zona, { trancas: v.trancas, online: v.online, convidado: false })), naChamada: naReuniao.map((o) => ({ nome: primeiro(o.nome) || nomeDe(o.pessoa), mudo: !o.audio })),
    foraDaChamada: naZona.filter((p) => p.id !== v.eu && !v.chamada.outros.some((o) => o.pessoa === p.id)).map((p) => primeiro(p.nome)) });
  const fora = cartaoForaDasSalas(f);
  const sala = (s: (typeof todas)[number]) => { const aqui = s.id === v.zona, trancada = v.trancas.includes(s.id), gente = [...s.gente].sort((a, b) => Number(b.id === v.eu) - Number(a.id === v.eu));
    return (
      <button key={s.id} type="button" className="v3-bs-sala" data-gente={gente.length ? '' : undefined} aria-current={aqui ? 'true' : undefined} title={aqui ? 'Você está nesta sala' : 'Entrar nesta sala e na conversa dela'} onClick={() => { entrar(s.id); if (ehSalaDePessoa(s.id)) setSalas(false); }}>
        <Icone d={trancada ? IC.cadeado : IC.som} />
        <span><b>{nomeDaZona(s.id)}{trancada && <small> trancada</small>}</b>
          <small>{gente.length ? gente.map((p, i) => <span key={p.id} title={`${p.id === v.eu ? 'Você' : p.nome}${mudoDe(p.id) ? ' (mudo)' : ''}${md.transmitindo.includes(p.id) ? ' (mostrando a tela)' : ''}`}>{i > 0 && ', '}{p.id === v.eu ? 'Você' : primeiro(p.nome)}{aqui && mudoDe(p.id) ? ' · mudo' : ''}{md.transmitindo.includes(p.id) ? ' · tela' : ''}</span>) : s.rotulo}</small></span>
        <span className="v3-bs-rostos">{gente.slice(0, 3).map((p) => <i key={p.id}>{p.id === v.eu ? 'Eu' : iniciais(p.nome)}</i>)}</span>
        <em>{aqui ? 'Dentro' : 'Entrar'}</em>
      </button>);
  };

  return (
    <div className="v3-bs" data-v3-chamada={v.chamada.naChamada || v.chamada.entrando ? "" : undefined} role="navigation" aria-label={visita ? 'A conversa da sala' : 'Salas: voz, quem está em cada uma e a minha sala'}>
      <span className="v3-bs-voz" data-fase={f.fase} title={`${texto} · ${fraseDaFase(f)}`}>
        <span className="v3-bs-rostos">{naZona.slice(0, 3).map((p) => <i key={p.id} data-fala={v.falando.includes(p.id) ? '' : undefined} data-tela={md.transmitindo.includes(p.id) ? '' : undefined}>{p.id === v.eu ? 'Eu' : iniciais(p.nome)}</i>)}</span>
        <span>{texto}</span>
        {bt.rotulo && <motion.button type="button" className="v3-botao" data-tipo={bt.acao === 'entrar' || bt.acao === 'usar-aqui' ? 'acao' : bt.acao === 'tentar' ? 'perigo' : undefined} disabled={!bt.acao} aria-busy={bt.girando || undefined} title={bt.dica} whileTap={bt.acao ? { scale: 0.96 } : undefined} transition={mola.toque} onClick={entrarNaVoz}>{bt.girando && <i className="v3-bs-gira" aria-hidden="true" />}{bt.rotulo}</motion.button>}
      </span>
      <i className="v3-bs-div" aria-hidden="true" />
      {microfone}{ouvir}{camera}{tela}
      {item({ chave: 'audio', rotulo: 'Áudio', icone: IC.ajustes, aberto: audio, dica: 'Ajustes de áudio: microfone, saída, ruído e teste', aoClicar: () => { setAudio((x) => !x); setSalas(false); } })}
      <i className="v3-bs-div" aria-hidden="true" />
      {visita ? item({ chave: 'sair', rotulo: 'Sair', icone: IC.porta, dica: 'Sair da sala', aoClicar: visita.aoSair }) : <>
      {item({ chave: 'minha', rotulo: 'Minha sala', icone: IC.casa, desligado: !v.minhaSala, tom: v.minhaSala && v.zona === v.minhaSala ? 'ligado' : undefined, dica: !v.minhaSala ? 'Você ainda não tem uma sala no Escritório' : 'Abrir a minha sala (e entrar na voz dela)', aoClicar: () => entrar(v.minhaSala) })}
      {item({ chave: 'salas', rotulo: 'Salas', icone: IC.salas, aberto: salas, conta: v.online.length, dica: 'Todas as salas de voz: quem está em cada uma, entrar, ir até alguém ou chamar', aoClicar: () => { setSalas((x) => !x); setAudio(false); } })}</>}

      <AnimatePresence>{salas && !visita && (
        <motion.div className="v3-vidro v3-bs-painel" data-forte="" role="region" aria-label="Chamada da sala" initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, transition: { duration: 0.12 } }} transition={mola.assentar}>
          {!v.presenca.conectado ? (
            <div className="v3-bs-fora" data-fase={f.fase}><b>{fora.girando && <i className="v3-bs-gira" aria-hidden="true" />}{fora.titulo}</b><p>{fora.frase}</p>{fora.botao && <button type="button" className="v3-botao" data-tipo="acao" onClick={entrarNaVoz}>{fora.botao}</button>}</div>
          ) : (<>
            <header><div><b>Salas</b><small>{estado}</small></div><span className="v3-ficha">{v.online.length === 1 ? '1 pessoa ao vivo' : `${v.online.length} pessoas ao vivo`}</span><button type="button" className="v3-janela-x" aria-label="Fechar" onClick={() => setSalas(false)}>×</button></header>
            <div className="v3-folha v3-bs-lista">
              {!comGente.length && <p className="v3-bs-nota">Ninguém nas salas agora.</p>}
              {comGente.map(sala)}
              {vazias.length > 0 && <h3>Vazias agora · {vazias.length}</h3>}
              {vazias.map(sala)}
              {outros.length > 0 && (
                <details><summary>Chamar alguém <b>{outros.length}</b></summary>
                  {outros.map((p) => <div key={p.id} className="v3-bs-pessoa"><i>{iniciais(p.nome)}</i><span><b>{p.nome}</b><small>{p.zona ? nomeDaZona(p.zona) : 'Na recepção ou fora das salas'}</small></span>
                    {p.zona && <button type="button" className="v3-ficha" onClick={() => { entrar(p.zona!); if (ehSalaDePessoa(p.zona!)) setSalas(false); }}>Ir até</button>}
                    <button type="button" className="v3-ficha" onClick={() => chamarPessoa(p.id, primeiro(p.nome), nomeDaZona(v.zona))}>Chamar</button></div>)}
                </details>)}
              {v.online.filter((p) => !p.zona).length > 0 && <p className="v3-bs-nota">{v.online.filter((p) => !p.zona).length} na recepção ou fora das salas.</p>}
              <p className="v3-bs-nota">Entrou, o microfone, a câmera e a tela ligam na barra.</p>
            </div>
          </>)}
        </motion.div>)}</AnimatePresence>

      <AnimatePresence>{audio && <PainelDeAudio key="audio" aoFechar={() => setAudio(false)} />}</AnimatePresence>
      <Palco />

      <AnimatePresence>{!visita && v.convite?.chamado && (
        <Janela key="convite" titulo={`${v.convite.nome} chamou você`} sub="Conversa da equipe" aoFechar={recusarConvite} largura={440}
          pe={<><button type="button" className="v3-botao" onClick={recusarConvite}>Agora não</button><button type="button" className="v3-botao" data-tipo="acao" data-foco="" onClick={() => { const zona = v.convite?.zona; aceitarConvite(); if (zona && ehSalaDePessoa(zona)) verSala(zona === v.minhaSala ? '' : zona); }}>Ir até a conversa</button></>}>
          <p>A conversa é em {nomeDaZona(v.convite.zona)}. Ao chegar, você entra na conversa com o microfone ligado.</p>
        </Janela>)}</AnimatePresence>
    </div>
  );
}
