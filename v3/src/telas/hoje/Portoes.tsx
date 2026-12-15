// Os dois portões do baralho, como no sistema atual:
// · Checklist de qualidade (openQualityGate, vybe-portoes.js:424): a prévia e as caixas; só continua com tudo marcado;
//   grava a nota no histórico e depois o status.
// · Pedir alteração (openStatusContextGate, vybe-status.js:612): em etapas (Motivo, Origem, Quem faz, Referência,
//   Revisão); grava a nota, o status e, se mudou, os responsáveis. Nada muda até confirmar.
import { motion } from 'motion/react';
import { useState } from 'react';
import { iniciais } from '../../casca/Topo';
import { AnimatePresence } from 'motion/react';
import { avisar } from '../../casca/avisos';
import { abrirPortao, anotarNaPeca, mudarStatus, trocarResponsaveis, usePortao } from '../../dados/acoes';
import { usePrevias } from '../../dados/aprovacoes';
import { useConsulta } from '../../dados/api';
import { ajustarPeca, gravarNaPeca, usePecas } from '../../dados/pecas';
import { GRUPOS_DA_PRODUCAO, corpoGrupo, grupoSugerido, type Detalhe } from '../../regras/peca.ts';
import { useSessao } from '../../dados/sessao';
import type { Pessoa } from '../../dados/pecas';
import { mola } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { semGrito, type Peca } from '../../regras/fila.ts';
import { CANAIS, SUGESTOES_DE_MOTIVO, conferenciaDe, linkValido, notaDoBastao, notaDoContexto, pedeBastao, regraDeContexto, type Conferencia } from '../../regras/portoes.ts';

function PecaNoAlto({ d, destino }: { d: Peca; destino: string }) {
  return (
    <div className="v3-portao-peca">
      <i className="v3-tf-foto" aria-hidden="true">{iniciais(d.cliente || '?')}</i>
      <span><small>{[d.cliente, d.formato].filter(Boolean).join(' · ')}</small><b>{semGrito(d.nome)}</b></span>
      <em>{d.status}{destino ? <> → <b>{destino}</b></> : ' · próxima pessoa ou etapa'}</em>
    </div>
  );
}

// A conferência do Aprovar: o checklist de qualidade ou a conferência do material (conferenciaDe decide). As duas são a
// mesma janela: a peça no alto, a prévia ao lado e as caixas com a conta "x de N"; só confirma com tudo marcado.
export function PortaoConferencia({ d, destino, forcar, aoFechar }: { d: Peca; destino: string; forcar?: 'qualidade'; aoFechar: () => void }) {
  // "Aprovar" do baralho abre sempre o checklist de qualidade (ou a conferência do material, se o destino pedir).
  const [fase, setFase] = useState<Conferencia>(() => { const c = conferenciaDe(d, destino); return forcar && c.tipo === 'visual' ? conferenciaDe({ ...d, status: '' }, destino) : c; });
  const arquivo = usePrevias([d.id]).dados?.itens?.[d.id];
  // A mesa (Paulo, 25/11/2026: "deixa a publicação com a legenda e o briefing"): o que se confere fica ao lado das caixas.
  const detalhe = useConsulta<Detalhe & { planejamento?: { legenda?: string } | null }>(`/api/painel?area=peca&item=${encodeURIComponent(d.id)}`, { validade: 20_000 }).dados;
  const legenda = detalhe?.planejamento?.legenda || '', briefing = detalhe?.briefing || '';
  const copiar = async (texto: string) => { try { await navigator.clipboard.writeText(texto); avisar('Legenda copiada'); } catch { avisar('Não deu para copiar neste navegador.', { tipo: 'info' }); } };
  const caixas = fase.caixas;
  const [marcadas, setMarcadas] = useState<boolean[]>(() => caixas.map(() => false));
  const [indo, setIndo] = useState(false);
  const feitas = marcadas.filter(Boolean).length, tudo = feitas === caixas.length;
  const confirmar = async () => {
    if (!tudo || indo) return; setIndo(true);
    await anotarNaPeca(d, fase.nota(caixas));
    // Depois do checklist, destino que pede a conferência do material abre a segunda janela (vybe-portoes.js:435).
    if (fase.tipo === 'qualidade' && fase.depoisMaterial) {
      const material = conferenciaDe({ ...d, grupo_id: '' }, destino);
      setFase(material); setMarcadas(material.caixas.map(() => false)); setIndo(false); return;
    }
    const ok = await mudarStatus(d, destino);
    if (ok) aoFechar(); else setIndo(false);
  };
  return (
    <Janela titulo={fase.titulo} sub={fase.sub} aoFechar={aoFechar} largura={720}
      pe={<><small>{fase.rodape}</small><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="tinta" disabled={!tudo || indo} onClick={() => void confirmar()}>{indo ? 'Registrando…' : fase.acao}</button></>}>
      <PecaNoAlto d={d} destino={destino} />
      <div className="v3-portao-mesa">
        <div className="v3-portao-previa">
          {arquivo?.thumb ? <img src={arquivo.thumb} alt={`Prévia: ${arquivo.nome || 'material'}`} /> : <div><b>Sem arquivo anexado</b><span>Confira o material pelo link de entrega antes de confirmar.</span></div>}
          {arquivo?.abrir && <a className="v3-ficha" href={arquivo.abrir} target="_blank" rel="noopener">Abrir</a>}
        </div>
        <div key={fase.tipo}>
          <div className="v3-portao-conta"><b>{fase.cab}</b>{caixas.length > 0 && <><span className="v3-num">{feitas} de {caixas.length}</span><i><motion.u animate={{ width: `${(feitas / caixas.length) * 100}%` }} transition={mola.deslizar} /></i></>}</div>
          {!caixas.length && <p className="v3-portao-livre">Olhe a arte ao lado. Se estiver certa, confirme.</p>}
          {caixas.map((c, i) => (
            <label key={c} className="v3-portao-caixa" data-feita={marcadas[i] ? '' : undefined}>
              <input type="checkbox" data-foco={i === 0 ? '' : undefined} checked={marcadas[i]} onChange={(e) => setMarcadas((m) => m.map((v, k) => (k === i ? e.target.checked : v)))} />
              <span>{c}</span>
            </label>
          ))}
        </div>
      </div>
      {(legenda || briefing) && (
        <div className="v3-portao-textos">
          {legenda && <section><header><b>Legenda</b><button type="button" className="v3-ficha" onClick={() => void copiar(legenda)}>Copiar</button></header><p>{legenda}</p></section>}
          {briefing && <section><header><b>Briefing</b></header><p>{briefing}</p></section>}
        </div>
      )}
    </Janela>
  );
}

const ETAPAS = ['Motivo', 'Concluído', 'Origem', 'Quem faz', 'Referência', 'Revisão'] as const;

export function PortaoContexto({ d, destino, pessoas, eu, aoFechar }: { d: Peca; destino: string; pessoas: Pessoa[]; eu: string; aoFechar: () => void }) {
  const regra = regraDeContexto(destino), bastao = pedeBastao(d, destino);
  const sugestoes = SUGESTOES_DE_MOTIVO[destino.trim().toLowerCase()] || [];
  // "Concluído" entra quando a regra exige ou o destino pede bastão; "Origem", quando a regra pede quem solicitou ou o canal.
  const etapas = ETAPAS.filter((e) => (e !== 'Origem' || regra.solicitante || regra.origem) && (e !== 'Concluído' || regra.concluido || bastao));
  const [concluido, setConcluido] = useState('');
  const [passo, setPasso] = useState(0);
  const [motivo, setMotivo] = useState('');
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [solicitante, setSolicitante] = useState(eu); // quem está com o painel aberto é, quase sempre, quem pede
  const [canal, setCanal] = useState<string>(CANAIS[0]);
  const [quem, setQuem] = useState<string[]>(d.responsavel_ids);
  // O grupo em que a peça fica depois: o atual, ou Design & Edição quando ela volta para alteração (só Produção).
  const temGrupo = d.origem === 'conteudo', sugerido = grupoSugerido(d.grupo_id || '', destino);
  const [grupo, setGrupo] = useState(sugerido);
  const [link, setLink] = useState('');
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  // Quem já está com a peça vem primeiro e marcado; depois, o resto da equipe.
  const ordem = [...pessoas.filter((p) => d.responsavel_ids.includes(p.id)), ...pessoas.filter((p) => !d.responsavel_ids.includes(p.id)).sort((a, b) => a.nome.localeCompare(b.nome))];
  const nomes = quem.map((id) => pessoas.find((p) => p.id === id)?.nome || '').filter(Boolean);
  const etapa = etapas[passo];

  const falta = () => (etapa === 'Motivo' && !motivo.trim() ? 'Descreva o motivo para continuar.'
    : etapa === 'Concluído' && regra.concluido && !concluido.trim() ? 'Diga o que já foi concluído.'
    : etapa === 'Origem' && regra.solicitante && !solicitante.trim() ? 'Diga quem pediu.'
    : etapa === 'Quem faz' && !quem.length ? 'Selecione quem executará a próxima ação.'
    : etapa === 'Referência' && !linkValido(link.trim()) ? 'Use um link válido começando com https:// ou deixe o campo em branco.' : '');
  const avancar = async () => {
    const f = falta(); if (f) { setErro(f); return; } setErro('');
    if (passo < etapas.length - 1) { setPasso(passo + 1); return; }
    setIndo(true);
    await anotarNaPeca(d, notaDoContexto({ de: d.status, para: destino, motivo: motivo.trim(), concluido: concluido.trim(), solicitante: regra.solicitante ? solicitante.trim() : '', origem: regra.origem ? canal : '', quemFaz: nomes, link: link.trim() }));
    const ok = await mudarStatus(d, destino);
    if (!ok) { setIndo(false); return; }
    const mudou = quem.length !== d.responsavel_ids.length || quem.some((id) => !d.responsavel_ids.includes(id));
    if (mudou) await trocarResponsaveis(d, quem);
    if (temGrupo && grupo && grupo !== (d.grupo_id || '')) {
      try { await gravarNaPeca(corpoGrupo(d.id, grupo)); ajustarPeca(d.id, { grupo: GRUPOS_DA_PRODUCAO.find(([id]) => id === grupo)?.[1] }); }
      catch (e) { avisar(`Status atualizado, mas o grupo não foi aplicado: ${e instanceof Error ? e.message : e}`, { tipo: 'erro', ms: 9000 }); }
    }
    aoFechar();
  };
  const alternarSugestao = (s: string) => { const n = marcadas.includes(s) ? marcadas.filter((x) => x !== s) : [...marcadas, s]; setMarcadas(n); setMotivo(n.join(' · ')); };

  return (
    <Janela titulo={destino.trim().toLowerCase() === 'alteração' ? 'Pedir alteração' : destino} sub={`${passo + 1} de ${etapas.length} · ${etapa.toLowerCase()}`} aoFechar={aoFechar}
      pe={<><small>Nada muda até você confirmar.</small>{passo > 0 && <button type="button" className="v3-botao" onClick={() => { setErro(''); setPasso(passo - 1); }}>Voltar</button>}
        <button type="button" className="v3-botao" data-tipo="tinta" disabled={indo} onClick={() => void avancar()}>{indo ? 'Registrando…' : passo < etapas.length - 1 ? 'Continuar' : 'Registrar e atualizar'}</button></>}>
      <PecaNoAlto d={d} destino={destino} />
      <ol className="v3-portao-etapas">{etapas.map((e, i) => <li key={e} data-feita={i < passo ? '' : undefined} data-agora={i === passo ? '' : undefined} aria-current={i === passo ? 'step' : undefined}>{e}</li>)}</ol>
      <motion.div key={etapa} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={mola.assentar} className="v3-portao-passo">
        {etapa === 'Motivo' && (
          <label className="v3-campo-f"><span>{regra.pergunta}<em>obrigatório</em></span><p>{regra.ajuda}</p>
            {sugestoes.length > 0 && <span className="v3-portao-sugestoes">{sugestoes.map((s) => <button key={s} type="button" className="v3-ficha" aria-pressed={marcadas.includes(s)} onClick={() => alternarSugestao(s)}>{s}</button>)}</span>}
            <textarea data-foco="" rows={4} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Descreva o que falta ou o motivo da mudança." />
          </label>
        )}
        {etapa === 'Concluído' && <label className="v3-campo-f"><span>O que já foi concluído?{regra.concluido && <em>obrigatório</em>}</span><textarea data-foco="" rows={3} value={concluido} onChange={(e) => setConcluido(e.target.value)} placeholder="Ex.: Versão final revisada, arquivo anexado e copy conferida." /></label>}
        {etapa === 'Origem' && (<>
          {regra.solicitante && <label className="v3-campo-f"><span>Quem pediu?<em>obrigatório</em></span><input data-foco="" value={solicitante} onChange={(e) => setSolicitante(e.target.value)} /></label>}
          {regra.origem && <label className="v3-campo-f">Canal da referência<select value={canal} onChange={(e) => setCanal(e.target.value)}>{CANAIS.map((c) => <option key={c}>{c}</option>)}</select></label>}
        </>)}
        {etapa === 'Quem faz' && (
          <div className="v3-campo-f" role="group" aria-label="Quem faz a próxima ação"><span>Quem faz a próxima ação<em>obrigatório</em></span><p>Selecione uma ou mais pessoas. Elas serão atribuídas à atividade.</p>
            <span className="v3-portao-donos">{ordem.map((p) => (
              <button key={p.id} type="button" className="v3-portao-dono" aria-pressed={quem.includes(p.id)} onClick={() => setQuem((q) => (q.includes(p.id) ? q.filter((x) => x !== p.id) : [...q, p.id]))}>
                <i aria-hidden="true">{iniciais(p.nome)}</i><span><b>{p.nome}</b><small>{d.responsavel_ids.includes(p.id) ? 'Está com a peça' : 'Equipe'}</small></span>
              </button>))}</span>
            {temGrupo && (<>
              <label className="v3-campo-f" style={{ marginTop: 10 }}>Grupo de destino
                <select value={grupo} onChange={(e) => setGrupo(e.target.value)}>{GRUPOS_DA_PRODUCAO.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}{!GRUPOS_DA_PRODUCAO.some(([id]) => id === grupo) && <option value={grupo}>{d.grupo || 'Grupo atual'}</option>}</select>
              </label>
              {sugerido !== (d.grupo_id || '') && grupo === sugerido && <p>Estava em {d.grupo || 'sem grupo'}; voltar para alteração devolve a peça ao design.</p>}
            </>)}
          </div>
        )}
        {etapa === 'Referência' && <label className="v3-campo-f">Quer incluir um link de referência?<input data-foco="" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://drive.google.com/…" /><p>Se não precisar, continue sem preencher.</p></label>}
        {etapa === 'Revisão' && (
          <dl className="v3-portao-revisao">
            <dt>Etapa</dt><dd>{d.status} → {destino}</dd>
            <dt>Motivo</dt><dd>{motivo.trim()}</dd>
            {concluido.trim() && <><dt>Concluído</dt><dd>{concluido.trim()}</dd></>}
            {regra.solicitante && <><dt>Quem pediu</dt><dd>{solicitante.trim()}{regra.origem ? ` · ${canal}` : ''}</dd></>}
            <dt>Quem faz</dt><dd>{nomes.join(', ')}</dd>
            {temGrupo && grupo !== (d.grupo_id || '') && <><dt>Grupo</dt><dd>{GRUPOS_DA_PRODUCAO.find(([id]) => id === grupo)?.[1] || grupo}</dd></>}
            {link.trim() && <><dt>Referência</dt><dd>{link.trim()}</dd></>}
          </dl>
        )}
      </motion.div>
      {erro && <p className="v3-portao-erro" role="alert">{erro}</p>}
    </Janela>
  );
}

// Passar o bastão (openHandoffGate, vybe-portoes.js:952): o que ficou pronto e o que precisa acontecer agora.
export function PortaoBastao({ d, destino, aoFechar }: { d: Peca; destino: string; aoFechar: () => void }) {
  const [passo, setPasso] = useState(0);
  const [pronto, setPronto] = useState('');
  const [link, setLink] = useState('');
  const [proximo, setProximo] = useState('');
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const avancar = async () => {
    if (passo === 0) { if (!pronto.trim()) return setErro('Diga o que você deixou pronto.'); if (!linkValido(link.trim())) return setErro('Use um link válido começando com https:// ou deixe o campo em branco.'); setErro(''); setPasso(1); return; }
    if (!proximo.trim()) return setErro('Diga o que precisa acontecer agora.');
    setErro(''); setIndo(true);
    await anotarNaPeca(d, notaDoBastao({ de: d.status, para: destino, concluido: pronto.trim(), proximo: proximo.trim(), link: link.trim() }));
    // Sem destino (bastão manual sem próxima etapa sugerida), só o registro: o status fica como está.
    if (!destino) { avisar('Passagem de bastão registrada no Vybe OS'); aoFechar(); return; }
    if (await mudarStatus(d, destino)) aoFechar(); else setIndo(false);
  };
  return (
    <Janela titulo="Passar o bastão" sub={`${passo + 1} de 2 · ${passo ? 'próximo passo' : 'o que ficou pronto'}`} aoFechar={aoFechar}
      pe={<><small>Nada muda até você confirmar.</small>{passo > 0 && <button type="button" className="v3-botao" onClick={() => { setErro(''); setPasso(0); }}>Voltar</button>}
        <button type="button" className="v3-botao" data-tipo="tinta" disabled={indo} onClick={() => void avancar()}>{indo ? 'Registrando…' : passo ? 'Passar o bastão' : 'Continuar'}</button></>}>
      <PecaNoAlto d={d} destino={destino} />
      <motion.div key={passo} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={mola.assentar} className="v3-portao-passo">
        {passo === 0 ? (<>
          <label className="v3-campo-f">O que você deixou pronto?<textarea data-foco="" rows={3} value={pronto} onChange={(e) => setPronto(e.target.value)} placeholder="Ex.: Arte revisada, versão final aprovada internamente e arquivo anexado." /></label>
          <label className="v3-campo-f">Link ou arquivo de referência (opcional)<input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://drive.google.com/... ou link do arquivo" /></label>
        </>) : <label className="v3-campo-f">O que precisa acontecer agora?<p>O próximo passo, para quem pega</p><textarea data-foco="" rows={3} value={proximo} onChange={(e) => setProximo(e.target.value)} placeholder="Ex.: Tainara deve conferir a legenda e agendar para segunda-feira." /></label>}
      </motion.div>
      {erro && <p className="v3-portao-erro" role="alert">{erro}</p>}
    </Janela>
  );
}

// O portão da vez: escuta pedirStatus (dados/acoes.ts) e abre a janela certa. Fica montado uma vez, no Hoje.
export function PortaoDaVez() {
  const p = usePortao();
  const { pessoas } = usePecas();
  const { estado } = useSessao();
  const fechar = () => abrirPortao(null);
  return (
    <AnimatePresence>
      {p && (p.tipo === 'contexto' ? <PortaoContexto key={`c${p.d.id}`} d={p.d} destino={p.destino} pessoas={pessoas} eu={estado.fase === 'dentro' ? estado.pessoa.nome : ''} aoFechar={fechar} />
        : p.tipo === 'bastao' ? <PortaoBastao key={`b${p.d.id}`} d={p.d} destino={p.destino} aoFechar={fechar} />
        : <PortaoConferencia key={`q${p.d.id}${p.tipo}`} d={p.d} destino={p.destino} forcar={p.tipo === 'qualidade' ? 'qualidade' : undefined} aoFechar={fechar} />)}
    </AnimatePresence>
  );
}
