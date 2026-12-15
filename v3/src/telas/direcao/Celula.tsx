// A segunda metade do RADAR DAS PEÇAS (inventário direcao-de-arte.md §6.7, §6.9, §7.3, §7.4 e §8.2): o controle de
// execução (check-in deste navegador), a saúde da célula com o detalhamento e as datas em lote, e a atividade da célula
// com "O time fez hoje". As contas estão em regras/celula.ts.
import { useMemo, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { useConsulta } from '../../dados/api';
import { ajustarPeca, atualizarPecas, gravarNaPeca } from '../../dados/pecas';
import { useMinuto } from '../../dados/relogio';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as C from '../../regras/celula.ts';
import { corpoComentario } from '../../regras/corpos.ts';
import { semGrito, type Peca } from '../../regras/fila.ts';
import * as R from '../../regras/radar.ts';
import { DataDaLinha } from '../hoje/Controles';
import { abrirPeca, usePecaAberta } from '../peca/aberta';

const iniciais = (nome: string) => R.primeiro(nome).slice(0, 2).toUpperCase();
const cliente = (d: Peca) => (d.cliente || '').split(',')[0].trim() || 'Sem cliente';
const lerCaderno = () => { try { return C.lerCaderno(localStorage.getItem(C.CHAVE_DO_CHECKIN)); } catch { return C.lerCaderno(null); } };

// CONTROLE DE EXECUÇÃO: as peças do dia em foco com o check-in de cada uma. Só hoje aceita registro novo; nos outros
// dias mostra o que este navegador guardou (no sistema atual os botões olhavam o dia de outro bloco, acidente 16).
export function Execucao({ Q, hoje }: { Q: R.Quadro; hoje: string }) {
  const [caderno, setCaderno] = useState(lerCaderno);
  useMinuto();
  const T = C.textosDaExecucao(Q.dia, hoje, Q.doDia.length), agora = Date.now();
  const registrar = (d: Peca, acao: C.Acao) => {
    const r = C.registrar(lerCaderno(), d, R.donoDe(d, Q.time), acao, Q.dia, hoje, new Date().toISOString());
    if (!r.ok || !r.caderno) { avisar(r.aviso, { tipo: 'info' }); return; }
    try { localStorage.setItem(C.CHAVE_DO_CHECKIN, JSON.stringify(r.caderno)); } catch { avisar(C.SEM_ESPACO, { tipo: 'erro' }); return; }
    setCaderno(r.caderno); avisar(r.aviso);
  };
  return (<>
    <p className="v3-rd-nota"><b>{T.titulo}</b> · {T.total}. {T.nota}</p>
    {!Q.doDia.length ? <p className="v3-cq-estado">{R.VAZIO_DA_FILA}</p> : <ul className="v3-rd-linhas">{Q.doDia.map((d) => { const dono = R.donoDe(d, Q.time), reg = C.registroDe(caderno, d.id, Q.dia), estado = C.estadoDoCheckin(reg); return (
      <li key={d.id}>
        <i className="v3-rd-cara" title={`Responsável: ${dono?.nome || 'Equipe'}`}>{dono ? iniciais(dono.nome) : '–'}</i>
        <button type="button" className="v3-rd-nome" onClick={() => abrirPeca(d.id)}><b>{semGrito(d.nome)}</b><small>{cliente(d)} · {dono ? R.primeiro(dono.nome) : 'Equipe'}</small></button>
        <span className="v3-rd-check" data-estado={estado}><em>{C.rotuloDoCheckin(reg, Q.dia, hoje, agora)}</em>
          {Q.dia === hoje ? C.BOTOES_DO_CHECKIN[estado].map(([acao, nome]) => <button key={acao} type="button" className="v3-ficha" onClick={() => registrar(d, acao)}>{nome}</button>) : <small>Registro deste navegador</small>}</span>
      </li>); })}</ul>}
  </>);
}

// SAÚDE DA CÉLULA: um cartão por disciplina; cada um abre o detalhamento, de onde saem as datas em lote.
export function Saude({ Q, e, hoje }: { Q: R.Quadro; e: R.Estado; hoje: string }) {
  const [aberta, setAberta] = useState<C.Disciplina | ''>('');
  return (<>
    <div className="v3-rd-saude">{C.saude(Q).map((s) => (
      <button key={s.nome} type="button" className="v3-rd-disc" aria-haspopup="dialog" title={s.dica} onClick={() => setAberta(s.nome)}>
        <b>{s.nome}</b><span>{s.linha}</span><small>{s.acao}</small><em>Detalhar →</em>
      </button>))}</div>
    {aberta && <Detalhamento Q={Q} e={e} hoje={hoje} disciplina={aberta} aoFechar={() => setAberta('')} />}
  </>);
}

function Detalhamento({ Q, e, hoje, disciplina, aoFechar }: { Q: R.Quadro; e: R.Estado; hoje: string; disciplina: C.Disciplina; aoFechar: () => void }) {
  const D = useMemo(() => C.detalhe(Q, disciplina, e, hoje), [Q, disciplina, e, hoje]), pecaAberta = usePecaAberta();
  const [aba, setAba] = useState<C.Aba>('overview');
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [lote, setLote] = useState(false);
  const [campo, setCampo] = useState<R.Referencia>(e.ref);
  const [data, setData] = useState('');
  const [indo, setIndo] = useState('');
  const visiveis = C.aVista(D, aba), todasMarcadas = visiveis.length > 0 && visiveis.every((d) => marcadas.includes(d.id));
  // A seleção vale só para o que ainda está no detalhamento (uma peça que saiu da lista sai da seleção).
  const escolhidas = C.todasDoDetalhe(D).filter((d) => marcadas.includes(d.id)), B = C.barraDoLote(escolhidas.length, visiveis.length, todasMarcadas), previa = C.previaDoLote(escolhidas, campo, data), T = C.TEXTOS_DO_LOTE;
  const marcar = (id: string, sim: boolean) => setMarcadas((m) => (sim ? [...new Set([...m, id])] : m.filter((x) => x !== id)));
  const alternarVisiveis = () => { const ids = visiveis.map((d) => d.id); setMarcadas((m) => (todasMarcadas ? m.filter((x) => !ids.includes(x)) : [...new Set([...m, ...ids])])); };
  // Uma peça de cada vez, com confirmação antes (no sistema atual iam todas juntas, sem perguntar: acidente 23).
  const aplicar = async () => {
    if (!data) { avisar(T.semData, { tipo: 'info' }); return; }
    if (C.avaliarLote(escolhidas, campo, data).invalidas) { avisar(T.barrado, { tipo: 'info', ms: 7000 }); return; }
    if ((await perguntar({ titulo: T.pergunta(escolhidas.length, campo, data), texto: 'Cada peça recebe a data e uma nota no histórico. Não há desfazer em lote.', confirmar: 'Aplicar' })) === null) return;
    let ok = 0; const falhas: string[] = [];
    for (const d of escolhidas) {
      setIndo(`Aplicando ${ok + falhas.length + 1} de ${escolhidas.length}…`);
      try {
        await gravarNaPeca(C.corpoDoLote(d, campo, data));
        ajustarPeca(d.id, d.origem === 'solicitacao' && campo === 'veiculacao' ? { conclusao_iso: data, veiculacao_iso: data } : campo === 'prazo' ? { prazo_iso: data } : { veiculacao_iso: data });
        void gravarNaPeca(corpoComentario(d.id, C.notaDoLote(d, campo, data))).catch(() => undefined);
        ok += 1; setMarcadas((m) => m.filter((x) => x !== d.id));
      } catch (erro) { falhas.push(mensagemDe(erro)); }
    }
    setIndo(''); void atualizarPecas();
    avisar(T.fim(ok, falhas.length, campo) + (falhas.length ? ` ${falhas[0]}` : ''), { tipo: falhas.length ? 'erro' : 'ok', ms: 7000 });
    if (!falhas.length) { setLote(false); setData(''); }
  };
  if (pecaAberta) return null;
  if (lote) return (
    <Janela titulo={T.titulo(escolhidas.length)} sub="Vybe OS · Planejamento em lote" largura={560} aoFechar={() => setLote(false)}
      pe={<><button type="button" className="v3-botao" disabled={Boolean(indo)} onClick={() => setLote(false)}>Voltar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(indo) || !escolhidas.length} onClick={() => void aplicar()}>{indo || T.aplicar(escolhidas.length)}</button></>}>
      <p className="v3-rd-texto">{T.sub}</p>
      <p className="v3-rd-nota"><b>Seleção ativa:</b> {C.selecaoDoLote(escolhidas)}</p>
      <div className="v3-rd-campos">
        <label><b>Campo a alterar</b><select value={campo} onChange={(ev) => setCampo(ev.target.value as R.Referencia)}><option value="prazo">Prazo</option><option value="veiculacao">Veiculação</option></select></label>
        <label><b>Nova data</b><input type="date" value={data} onChange={(ev) => setData(ev.target.value)} /></label>
      </div>
      <p className="v3-rd-previa" data-tom={previa.tom || undefined} role="status">{previa.texto}</p>
      <p className="v3-rd-nota">{T.regra}</p>
    </Janela>);
  return (
    <Janela titulo={disciplina} sub={`Detalhamento · ${D.nota}`} largura={780} aoFechar={aoFechar} pe={<button type="button" className="v3-botao" onClick={aoFechar}>Fechar</button>}>
      <div className="v3-rd-tres">{D.resumo.map(([n, rotulo]) => <span key={rotulo}><b className="v3-num">{n}</b>{rotulo}</span>)}</div>
      <div className="v3-rd-abas" role="tablist">{D.abas.map(([id, nome]) => <button key={id} type="button" role="tab" className="v3-ficha" aria-selected={aba === id} onClick={() => setAba(id)}>{nome}</button>)}</div>
      <div className="v3-rd-lote"><span><b>{B.titulo}</b><small>{B.sub}</small></span>
        <button type="button" className="v3-ficha" disabled={!visiveis.length} onClick={alternarVisiveis}>{B.visiveis}</button>
        {escolhidas.length > 0 && <button type="button" className="v3-ficha" onClick={() => setMarcadas([])}>Limpar seleção</button>}
        <button type="button" className="v3-botao" data-tipo="claro" disabled={!escolhidas.length} onClick={() => { setCampo(e.ref); setLote(true); }}>{B.ajustar}</button></div>
      <div className="v3-rd-secoes">{C.secoesDaAba(aba).map((tipo) => (
        <section key={tipo} aria-label={C.SECAO[tipo].titulo}>
          <header><b>{C.SECAO[tipo].titulo}</b><small>{C.SECAO[tipo].total(D)}</small></header>
          {!D[tipo].length ? <p className="v3-cq-estado">✓ {C.SECAO[tipo].vazio}</p> : <ul className="v3-rd-linhas" data-janela="">{D[tipo].map((x) => (
            <li key={`${x.u.id}:${x.d.id}`}>
              <label className="v3-rd-marca" title="Selecionar para alteração em lote"><input type="checkbox" checked={marcadas.includes(x.d.id)} onChange={(ev) => marcar(x.d.id, ev.target.checked)} /><i aria-hidden="true">{iniciais(x.u.nome)}</i></label>
              <button type="button" className="v3-rd-nome" onClick={() => abrirPeca(x.d.id)}><b>{semGrito(x.d.nome)}</b><small>{cliente(x.d)} · {R.primeiro(x.u.nome)} · {C.referenciaDe(x.d, e.ref)}</small></button>
              <span className="v3-rd-selos"><em>{C.contextoDe(x, e.ref)}</em><em>{R.formatoDe(x.d)}</em><em>{x.d.status}</em></span>
              <span className="v3-rd-data" title="Editar a data · Prazo de Ouro: 7 dias antes da veiculação"><DataDaLinha d={x.d} campo={e.ref} hoje={hoje} /></span>
            </li>))}</ul>}
        </section>))}</div>
    </Janela>);
}

// ATIVIDADE DA CÉLULA: o que mudou de status em cada um dos últimos sete dias, por quem tinha a peça na hora.
export function Atividade({ Q, pecas, pessoas, hoje }: { Q: R.Quadro; pecas: Peca[]; pessoas: R.Pessoa[]; hoje: string }) {
  const [dia, setDia] = useState(hoje);
  const [aberta, setAberta] = useState(false);
  const historico = useConsulta<{ logs?: C.Historico }>('/api/painel?area=historico&dias=90', { validade: 2 * 60_000 }), pecaAberta = usePecaAberta();
  const nomeDe = (id: string) => pessoas.find((p) => String(p.id) === id)?.nome || '';
  // Todas as peças do time, as já finalizadas incluídas: quem finalizou hoje também fez.
  const doTime = useMemo(() => pecas.filter((d) => d.responsavel_ids.some((r) => Q.time.some((u) => u.id === String(r)))), [pecas, Q.time]);
  const A = useMemo(() => C.atividade(doTime, Q.time, historico.dados?.logs, dia, nomeDe), [doTime, Q.time, historico.dados, dia]); // eslint-disable-line react-hooks/exhaustive-deps
  const T = C.textosDaAtividade(dia, hoje);
  return (<>
    <p className="v3-rd-nota"><b>{T.titulo}</b> · {R.diaCurto(dia)}. {T.sub}</p>
    <div className="v3-rd-abas" role="group" aria-label="Dia da atividade">{C.seteDias(hoje).map((x) => <button key={x} type="button" className="v3-ficha" aria-pressed={x === dia} onClick={() => setDia(x)}>{C.fichaDoDia(x, hoje)}</button>)}</div>
    {historico.erro && !historico.dados ? <p className="v3-cq-estado">Não consegui ler o histórico: {historico.erro.message} <button type="button" className="v3-dm-link" onClick={historico.recarregar}>Tentar de novo</button></p> : !historico.dados ? <p className="v3-cq-estado">Lendo o histórico de status</p> : (<>
      <div className="v3-rd-tres">{A.numeros.map(([n, rotulo]) => <span key={rotulo} data-tom={rotulo === 'bloqueios' && n ? 'perigo' : undefined}><b className="v3-num">{n}</b>{rotulo}</span>)}</div>
      {!A.porPessoa.length ? <p className="v3-cq-estado">{T.vazio}</p> : <div className="v3-rd-quem">{A.porPessoa.map((x) => <span key={x.u.id} title={`${x.u.nome} · ${x.n} ${x.n === 1 ? 'entrega avançada' : 'entregas avançadas'} na data selecionada`}><i aria-hidden="true">{iniciais(x.u.nome)}</i><b>{R.primeiro(x.u.nome)}</b><small>{x.texto}</small></span>)}</div>}
      <button type="button" className="v3-dm-link v3-rd-ver" aria-haspopup="dialog" onClick={() => setAberta(true)}>Ver movimentações →</button>
    </>)}
    {aberta && !pecaAberta && (
      <Janela titulo={T.titulo} sub={`${R.diaCurto(dia)} · Entregas da célula: executor, status e horário.`} largura={720} aoFechar={() => setAberta(false)} pe={<button type="button" className="v3-botao" onClick={() => setAberta(false)}>Fechar</button>}>
        <div className="v3-rd-tres">{A.tres.map(([n, rotulo]) => <span key={rotulo}><b className="v3-num">{n}</b>{rotulo}</span>)}</div>
        {!A.movimentos.length ? <div className="v3-vazio"><b>{T.semMovimento[0]}</b><span>{T.semMovimento[1]}</span></div> : <ul className="v3-rd-linhas" data-janela="">{A.movimentos.map((m) => (
          <li key={m.d.id}>
            <span className="v3-rd-hora"><b className="v3-num">{C.horaDe(m.ts)}</b><i aria-hidden="true">{iniciais(m.executor.nome)}</i></span>
            <button type="button" className="v3-rd-nome" onClick={() => abrirPeca(m.d.id)}><b>{semGrito(m.d.nome)}</b><small>{cliente(m.d)} · entrega de {R.primeiro(m.executor.nome)} · status atualizado por {R.primeiro(m.autor)}</small></button>
            <span className="v3-rd-selos"><em>{R.formatoDe(m.d)}</em><em>{m.status}</em></span>
            <ol className="v3-rd-trilha">{C.trilha(m, nomeDe).map((t, i) => <li key={i}><b>{t.texto}</b><small>{t.quem}</small></li>)}</ol>
          </li>))}</ul>}
      </Janela>)}
  </>);
}
