// APROVAÇÃO, aba "Equilíbrio do mês" (inventário aprovacao-de-conteudo.md §2.4, §2.5, §5.1): o mix de atração,
// educação e conversão de cada cliente no mês, o calendário do cliente com um ponto por peça e a prévia, onde se troca
// o objetivo (tocar marca; tocar no marcado tira). As contas são as de vybe-conteudo-equilibrio.js.
import { motion } from 'motion/react';
import { useMemo, useState, type CSSProperties } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirCadastro } from '../../casca/criarEstado';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { usePrevias } from '../../dados/aprovacoes';
import { gravarNaPeca } from '../../dados/pecas';
import { chega } from '../../motor/movimento';
import { Logo } from '../../pecas/Logo';
import * as A from '../../regras/aprovacao.ts';
import type { Peca } from '../../regras/fila.ts';
import { corpoObjetivo } from '../../regras/peca.ts';
import { abrirPeca } from '../peca/aberta';

const cor = (c: string): CSSProperties => ({ ['--cor' as string]: c });

export function Equilibrio({ dados, pecas, modulo, mes, hoje, aoGravar, aberto, setAberto }: { dados: A.DadosDoMes; pecas: Peca[]; modulo: A.Modulo; mes: string; hoje: string; aoGravar: () => void; aberto: string; setAberto: (c: string) => void }) {
  const [pecaId, setPecaId] = useState(''), [otimista, setOtimista] = useState<Record<string, string>>({});
  // O objetivo muda na tela na hora e volta se o servidor recusar.
  const moduloAgora = useMemo<A.Modulo>(() => ({ ...modulo, objetivos: { ...(modulo.objetivos || {}), ...otimista } }), [modulo, otimista]);
  const cal = useMemo(() => (aberto ? A.calendarioDoCliente(pecas, moduloAgora, aberto, mes, hoje) : null), [aberto, pecas, moduloAgora, mes, hoje]);
  const escolhida = cal?.dias.flatMap((d) => d.pontos).find((p) => p.d.id === pecaId) || null;
  const previa = usePrevias(escolhida ? [escolhida.d.id] : []), arquivo = escolhida ? previa.dados?.itens?.[escolhida.d.id] : undefined;
  const { atual, anterior } = dados, mix = A.cartaoDoMix(dados), maior = Math.max(1, ...A.OBJETIVOS.flatMap((o) => [atual.geral[o], anterior.geral[o]]));
  const abrir = (c: string) => { setPecaId(''); setAberto(aberto === c ? '' : c); };
  async function marcar(d: Peca, o: string) {
    const antes = moduloAgora.objetivos?.[d.id] || '', corpo = corpoObjetivo(d.id, antes, o);
    setOtimista((x) => ({ ...x, [d.id]: corpo.objetivo }));
    try { await gravarNaPeca(corpo); avisar(A.avisoDoObjetivo(corpo.objetivo), { ms: 3000 }); aoGravar(); }
    catch (e) { setOtimista((x) => ({ ...x, [d.id]: antes })); avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); }
  }

  if (!dados.temPecas) return <motion.div className="v3-folha v3-ap-vazio" variants={chega}><b>As peças ainda estão carregando.</b><p>Assim que o painel trouxer a produção, o equilíbrio aparece aqui.</p></motion.div>;
  return (
    <div className="v3-ap-dois">
      <motion.section className="v3-folha v3-ap-mix" variants={chega} aria-label="O mix de cada cliente">
        <div className="v3-fl-cab"><h2>O mix de cada cliente<small>{A.tituloDoMix(dados, mes)}</small></h2>
          <span className="v3-ap-legenda">{A.OBJETIVOS.map((o) => <span key={o}><i style={cor(`var(--ob-${o})`)} />{A.ROTULO[o].toLowerCase()}</span>)}<span><i style={cor('var(--ob-sem)')} />sem objetivo</span></span></div>
        {!atual.clientes.length ? <div className="v3-ap-vazio"><b>Nenhuma peça com data em {A.mesPorExtenso(mes).replace(/^./, (c) => c.toUpperCase())}.</b><p>Cadastre os conteúdos do mês e marque o objetivo de cada um.</p><button type="button" className="v3-botao" data-tipo="tinta" onClick={() => abrirCadastro({ board: 'producao' })}>Novo conteúdo</button></div> : (<>
          <div className="v3-ap-mix-cab" aria-hidden="true"><span>Cliente</span><span>Atração, educação e conversão</span><span>Peças</span><span>O que falta</span></div>
          <div className="v3-ap-mix-lista" role="list">
            {atual.clientes.map((c) => { const r = A.resumoCurto(c), on = aberto === c.cliente; return (
              <div key={c.cliente} role="listitem">
                <button type="button" className="v3-ap-mix-lin" aria-expanded={on} title={`${c.frase}. ${on ? 'Fechar o calendário' : 'Ver o calendário do cliente'}`} onClick={() => abrir(c.cliente)}>
                  <span className="v3-ap-mix-cli"><Logo nome={c.cliente} /><b>{c.cliente}</b></span>
                  <span className="v3-ap-barra">{A.OBJETIVOS.filter((o) => c[o] > 0).map((o) => <i key={o} style={{ ...cor(`var(--ob-${o})`), flexGrow: c[o] }} />)}{c.sem > 0 && <i style={{ ...cor('var(--ob-sem)'), flexGrow: c.sem }} />}</span>
                  <span className="v3-num">{c.total}</span><em data-tom={r.tom}>{r.texto}</em>
                </button>
                {on && cal && (
                  <div className="v3-ap-cal">
                    <div className="v3-ap-cal-grade"><p>{c.frase}</p>
                      <div className="v3-ap-cal-dias">{A.SEMANA.map((s) => <small key={s}>{s}</small>)}{Array.from({ length: cal.vazios }, (_, k) => <span key={`v${k}`} />)}
                        {cal.dias.map((dia) => <span key={dia.iso} data-hoje={dia.hoje ? '' : undefined}><b className="v3-num">{dia.n}</b>{dia.pontos.map((p) => <button key={p.d.id} type="button" className="v3-ap-ponto" data-etapa={p.etapa || undefined} aria-pressed={pecaId === p.d.id} aria-label={p.dica} title={p.dica} style={cor(`var(--ob-${p.objetivo || 'sem'})`)} onClick={() => setPecaId(pecaId === p.d.id ? '' : p.d.id)} />)}</span>)}</div>
                      <div className="v3-ap-legenda">{A.ETAPAS.map(([k, nome]) => <span key={k}><i className="v3-ap-ponto" data-etapa={k} style={cor('var(--ob-sem)')} />{nome}</span>)}</div>
                    </div>
                    <div className="v3-ap-previa">
                      {!escolhida ? <p className="v3-dm-nota">Escolha uma peça no calendário.</p> : (<>
                        <header><b>{escolhida.d.nome}</b><button type="button" className="v3-janela-x" aria-label="Fechar prévia" onClick={() => setPecaId('')}>×</button></header>
                        {arquivo?.thumb ? (arquivo.abrir ? <a href={arquivo.abrir} target="_blank" rel="noopener noreferrer" className="v3-ap-previa-arte"><img src={arquivo.thumb} alt="" /></a> : <span className="v3-ap-previa-arte"><img src={arquivo.thumb} alt="" /></span>) : <span className="v3-ap-previa-arte"><small>{previa.carregando && !previa.dados ? 'Buscando a prévia…' : 'Sem arquivo anexado'}</small></span>}
                        <dl className="v3-ap-det">{A.fichaDaPrevia(escolhida.d, moduloAgora).map((l) => <div key={l.rotulo}><dt>{l.rotulo}</dt><dd>{l.valor}</dd></div>)}</dl>
                        <div className="v3-ap-objetivo" role="radiogroup" aria-label="Objetivo da peça">{modulo.pronto === false ? <small title={A.TEXTOS_DOS_LINKS.ligando}>Ainda indisponível</small>
                          : A.OBJETIVOS.map((o) => { const marcado = moduloAgora.objetivos?.[escolhida.d.id] === o; return <button key={o} type="button" role="radio" className="v3-ficha" aria-checked={marcado} aria-pressed={marcado} title={marcado ? 'Tirar o objetivo' : `Marcar como ${A.ROTULO[o]}`} onClick={() => void marcar(escolhida.d, o)}><i style={cor(`var(--ob-${o})`)} />{A.ROTULO[o]}</button>; })}</div>
                        <button type="button" className="v3-botao" onClick={() => abrirPeca(escolhida.d.id)}>Abrir peça</button>
                      </>)}
                    </div>
                  </div>)}
              </div>); })}
          </div>
          <p className="v3-ap-mix-pe">No mês{A.OBJETIVOS.map((o) => <span key={o}><b className="v3-num">{atual.geral[o]}</b> {A.ROTULO[o].toLowerCase()}</span>)}<span data-tom={atual.geral.sem ? 'alerta' : undefined}><b className="v3-num">{atual.geral.sem}</b> sem objetivo</span></p>
        </>)}
      </motion.section>
      <motion.aside className="v3-ap-carta" variants={chega} aria-label="Consulta">
        {mix && <div className="v3-borda-luz v3-acao"><div className="v3-borda-luz-dentro v3-guia"><small>{mix.rotulo}</small><div className="v3-guia-frase"><b className="v3-guia-num v3-num">{mix.numero}</b><b>{mix.titulo}</b></div><p className="v3-fl-apoio">{mix.apoio}</p>
          <span className="v3-fl-botoes"><button type="button" className="v3-botao" data-tipo="claro" onClick={() => { setPecaId(''); setAberto(mix.primeiro); }}>{mix.botao}</button><button type="button" className="v3-botao" onClick={() => abrirCadastro({ board: 'producao', client: aberto || undefined })}>Novo conteúdo</button></span></div></div>}
        <section className="v3-folha v3-dm-bloco"><h2>Contra {A.nomeDoMes(A.mesAnterior(mes))}<small>peças</small></h2>
          {A.OBJETIVOS.map((o) => <div key={o} className="v3-ap-contra"><span>{A.ROTULO[o]}</span><i><b style={{ width: `${(atual.geral[o] / maior) * 100}%`, ...cor(`var(--ob-${o})`) }} /></i><em className="v3-num">{A.diferenca(atual.geral[o], anterior.geral[o])}</em></div>)}</section>
        <section className="v3-folha v3-dm-bloco"><h2>Aprovadas pelo cliente<small className="v3-num">{dados.aprovadasAgora} de {atual.geral.total}</small></h2>
          <div className="v3-ap-contra" data-uma=""><i><b style={{ width: `${atual.geral.total ? (dados.aprovadasAgora / atual.geral.total) * 100 : 0}%` }} /></i></div><p className="v3-dm-nota">{A.contraOMes(dados.aprovadasAgora, dados.aprovadasAntes, A.mesAnterior(mes))}</p></section>
        <section className="v3-folha v3-dm-bloco"><h2>Abrir</h2><button type="button" className="v3-dm-link" onClick={() => irPara('planejamentos')}><b>Planejamentos</b> · o mix nasce lá</button></section>
      </motion.aside>
    </div>
  );
}
