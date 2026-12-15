// PAINEL DE TRABALHO, os MODOS que decidem: a MESA DE COMANDO (o que resolver hoje, o que trava, o que depende do
// cliente, o ajuste interno e a capacidade) e o MODO REUNIÃO (a operação numa folha, para conduzir a reunião).
// Inventário v3/inventario/mesa-e-reuniao.md. Nenhum dos dois grava: "Copiar" põe o lembrete na área de transferência.
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { usePecas } from '../../dados/pecas';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import * as M from '../../regras/mesa.ts';
import { StatusDaLinha, useFluxos } from '../hoje/Controles';
import { abrirPeca, usePecaAberta } from '../peca/aberta';

// Copia pelo navegador e, se ele recusar, pelo campo escondido (como copyPendingFollowUp, vybe-agenda.js:28).
function copiar(texto: string, ok: string, semTexto: string) {
  if (!texto) { avisar(semTexto, { tipo: 'erro' }); return; }
  const peloCampo = () => {
    const campo = document.createElement('textarea'); campo.value = texto; campo.setAttribute('readonly', ''); campo.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.appendChild(campo); campo.select();
    let foi = false; try { foi = document.execCommand('copy'); } catch { foi = false; }
    campo.remove(); if (foi) avisar(ok, { ms: 4000 }); else avisar('O navegador não deixou copiar. Clique na janela e tente de novo.', { tipo: 'erro' });
  };
  if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(texto).then(() => avisar(ok, { ms: 4000 })).catch(peloCampo); else peloCampo();
}
const semFechar = (aoFechar: () => void) => () => { if (!document.querySelector('.v3-popover')) aoFechar(); };

function Linha({ e }: { e: M.Entrada }) {
  const { statusDe, quadroDe, pessoas } = usePecas();
  const fluxos = useFluxos(), d = e.d, nomeDe = (id: string) => pessoas.find((p) => p.id === id)?.nome || '';
  const selo = M.selo(d), acao = M.acaoDaLinha(d, nomeDe), quem = d.responsaveis.map((n) => n.split(' ')[0]).join(', ');
  return (
    <li className="v3-ms-lin" title={e.proximo}>
      <Logo nome={d.clientes[0] || '?'} />
      <button type="button" className="v3-pn-nome" title={`Abrir ${d.nome}`} onClick={() => abrirPeca(d.id)}>
        <b>{d.nome}</b><span>{[d.cliente || 'Sem cliente', M.prazoDaLinha(d), quem || (d.responsavel_ids.length ? 'responsável fora da equipe' : '⚑ Sem responsável')].filter(Boolean).join(' · ')}</span>
      </button>
      <span className="v3-ms-acao" title={acao.dica}>{selo && <em data-tom={selo.tom || undefined} title={selo.motivo}>{selo.sinal} {selo.texto}</em>}<span>{acao.texto}</span></span>
      <StatusDaLinha d={d} catalogo={statusDe.conteudo} fluxo={fluxos.dados?.fluxo?.boards?.[quadroDe.conteudo]} />
      {e.copia && <button type="button" className="v3-ficha v3-ms-copiar" title="Copiar o lembrete para enviar ao cliente. Nada é enviado daqui." onClick={() => copiar(M.lembrete(d), M.AVISO_DO_LEMBRETE, M.SEM_LEMBRETE)}>Copiar</button>}
    </li>
  );
}

export function Mesa({ dados, capacidade, ctx, pessoasNoFiltro, aoPessoa, aoFechar }: { dados: M.Mesa; capacidade: ReturnType<typeof M.capacidadeDaEquipe>; ctx: string; pessoasNoFiltro: string[]; aoPessoa: (id: string) => void; aoFechar: () => void }) {
  const [aba, setAba] = useState<M.Aba>('critical'), [sinal, setSinal] = useState<M.Sinal | null>(null), [inteiras, setInteiras] = useState<Record<string, boolean>>({});
  const pecaAberta = usePecaAberta();
  if (pecaAberta) return null; // a gaveta da peça passa na frente; a Mesa volta, como estava, quando ela fecha
  const chave = sinal ? `sinal:${sinal}` : aba, grupo = sinal ? M.GRUPO_DO_SINAL[sinal] : aba !== 'capacity' ? M.GRUPO[aba] : null;
  const lista = sinal ? dados.listasDosSinais[sinal] : aba !== 'capacity' ? dados.listas[aba] : [];
  const { aVista, botao } = M.cortar(lista, Boolean(inteiras[chave])), p = dados.prioridade;
  return (
    <Janela titulo="Mesa de comando" sub={`${ctx} · não grava nada`} aoFechar={semFechar(aoFechar)} largura={720}>
      <div className="v3-ms">
        <section className="v3-ms-decisao" data-estavel={p ? undefined : ''}>
          {p ? (<>
            <div><small>Decisão prioritária agora</small><b>{p.d.cliente || 'Sem cliente'} · {p.d.nome}</b><span>{p.proximo}</span></div>
            <button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrirPeca(p.d.id)}>Abrir prioridade →</button>
          </>) : <div><small>{M.ESTAVEL.titulo}</small><span>{M.ESTAVEL.texto}</span></div>}
        </section>
        <div className="v3-ms-abas" role="group" aria-label="Seções da Mesa de comando">
          {M.ABAS.map(([id, nome]) => <button key={id} type="button" className="v3-ficha" aria-pressed={!sinal && aba === id} onClick={() => { setAba(id); setSinal(null); }}>{nome}{dados.contagem[id] > 0 && <b className="v3-num">{dados.contagem[id]}</b>}</button>)}
        </div>
        <section className="v3-ms-leitura" aria-label="Leitura proativa">
          <h3>Leitura proativa<small>atualiza a cada leitura do painel</small></h3>
          {dados.sinais.length ? <div>{dados.sinais.map((s) => <button key={s.chave} type="button" className="v3-ficha" aria-pressed={sinal === s.chave} title={`${s.detalhe} · ver as peças deste sinal`} onClick={() => { setSinal(s.chave); setAba(s.aba); }}><b className="v3-num">{s.n}</b> {s.rotulo}</button>)}</div>
            : <p className="v3-dm-nota">{M.SEM_SINAIS}</p>}
        </section>
        {grupo ? (
          <section className="v3-ms-grupo" data-tom={grupo.tom}>
            <p className="v3-ms-nota">{grupo.nota}</p>
            {lista.length ? <ul className="v3-ms-lista">{aVista.map((e) => <Linha key={e.d.id} e={e} />)}</ul> : <p className="v3-dm-nota">{grupo.vazio}</p>}
            {botao && <button type="button" className="v3-ficha" aria-expanded={Boolean(inteiras[chave])} onClick={() => setInteiras((x) => ({ ...x, [chave]: !x[chave] }))}>{botao}</button>}
          </section>
        ) : (
          <section className="v3-ms-grupo">
            <p className="v3-ms-nota">{M.NOTA_DA_CAPACIDADE}</p>
            <h3>Capacidade da equipe<small>priorizada por alerta operacional</small></h3>
            <div className="v3-ms-chips">{capacidade.map((c) => <button key={c.id} type="button" className="v3-ficha" data-sinal={c.sinal.tom} aria-pressed={pessoasNoFiltro.includes(c.id)} title={`${c.nome} · ${c.sinal.texto} · filtrar a semana por esta pessoa`} onClick={() => aoPessoa(c.id)}>{c.nome.split(' ')[0]} <em>{c.sinal.texto}</em></button>)}</div>
          </section>
        )}
      </div>
    </Janela>
  );
}

export function Reuniao({ dados, ctx, abertas, aoFechar }: { dados: ReturnType<typeof M.reuniao>; ctx: string; abertas: number; aoFechar: () => void }) {
  const { statusDe, quadroDe, pessoas } = usePecas();
  const fluxos = useFluxos(), pecaAberta = usePecaAberta(), nomeDe = (id: string) => pessoas.find((p) => p.id === id)?.nome || '';
  if (pecaAberta) return null; // a peça abre por cima; a reunião volta quando ela fecha
  const T = M.TEXTOS_DA_REUNIAO, p = dados.principal;
  return (
    <Janela titulo={T.titulo} sub={`${T.sobre} · ${M.cabecaDaReuniao(ctx, abertas)}`} aoFechar={semFechar(aoFechar)} largura={1240} pe={<small className="v3-dm-nota">{T.pe}</small>}>
      <div className="v3-re">
        <section className="v3-ms-decisao" data-estavel={p ? undefined : ''}>
          {p ? (<>
            <div><small>Decisão principal</small><b>{p.d.nome}</b><span>{p.frase}</span></div>
            <button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrirPeca(p.d.id)}>Abrir contexto →</button>
          </>) : <div><small>{T.estavel}</small><span>{T.semEscalacao}</span></div>}
        </section>
        <div className="v3-re-topo">
        <div className="v3-re-metricas">{dados.metricas.map(([n, rotulo]) => <span key={rotulo}><b className="v3-num">{n}</b>{rotulo}</span>)}</div>
        <section className="v3-re-capacidade" aria-label="Capacidade da célula criativa">
          <h3>{T.capacidade}<small>{dados.semana}</small></h3>
          {dados.capacidade.length ? <ul>{dados.capacidade.map((c) => (
            <li key={c.id}><span><b>{c.nome}</b><small>{c.disciplina}</small></span><span className="v3-num">{c.pontos} pts</span><span>{c.composicao}</span><em data-estado={c.estado}>{c.estado}</em></li>))}</ul>
            : <p className="v3-dm-nota">Ninguém da célula criativa nesta lista de pessoas.</p>}
        </section>
        </div>
        <div className="v3-re-colunas">
          {dados.colunas.map((col) => { const { aVista, mais } = M.cortarDaReuniao(col.itens); return (
            <section key={col.titulo}>
              <h3>{col.titulo}<b className="v3-num">{col.itens.length}</b></h3>
              {!col.itens.length ? <p className="v3-dm-nota">{col.vazio}</p> : <ul className="v3-re-lista">{aVista.map((d) => { const a = M.donoDaAcao(d, nomeDe); return (
                <li key={d.id}>
                  <button type="button" className="v3-pn-nome" title={`Abrir ${d.nome}`} onClick={() => abrirPeca(d.id)}><b>{d.nome}</b><span>{d.cliente || 'Sem cliente'} · {a.dono}: {a.acao}</span></button>
                  <button type="button" className="v3-re-id" title={`ID da atividade ${d.id} · clique para copiar`} aria-label={`Copiar o ID ${d.id}`} onClick={() => copiar(d.id, `ID ${d.id} copiado`, 'Não deu para copiar o ID.')}>#</button>
                  <StatusDaLinha d={d} catalogo={statusDe.conteudo} fluxo={fluxos.dados?.fluxo?.boards?.[quadroDe.conteudo]} />
                </li>); })}</ul>}
              {mais && <p className="v3-dm-nota">{mais}</p>}
            </section>); })}
        </div>
      </div>
    </Janela>
  );
}
