// A visão Agência do Hoje (pintarAgencia, vybe-mundo.js:1540; inventário hoje-agencia-e-casca.md §1): os quatro números,
// "Pede ação" com o "De olho", o cartão laranja do mais grave, o baralho "Para você decidir" (ou a Semana, quando não há
// nada para decidir), os clientes de olho, a lista rápida e a coluna de consulta. As contas são as do motor oficial
// (regras/agencia.ts sobre VybeDono.calcular); aqui só se desenha.
// Acidentes do sistema atual corrigidos aqui: tocar num cliente de olho abre aquele cliente (antes abria a lista geral);
// o alerta "Próxima semana" leva à Semana da Gestão (antes não abria nada).
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState, type CSSProperties } from 'react';
import { irPara } from '../../casca/rota';
import { useConsulta } from '../../dados/api';
import { useAprovacoes } from '../../dados/aprovacoes';
import { useClientes } from '../../dados/clientes';
import { usePendencias } from '../../dados/consultas';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { chega, mola } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import { Numero } from '../../pecas/Numero';
import { numerosDaAgencia, alertasDaTela, cartaoLaranja, clientesDeOlho, fichasDeOlho, linhasDePedeAcao, listaRapida, minisDaAgencia, quandoDaLinha, tituloDoAlerta, type ItemRapido } from '../../regras/agencia.ts';
import type { DadosDeAprovacao } from '../../regras/consulta.ts';
import { VybeDono, type NumerosDoDono } from '../../regras/dono.ts';
import { diaMes, finalizada, semGrito, somarDias, type Peca } from '../../regras/fila.ts';
import { filaDecidir } from '../../regras/portoes.ts';
import { abrirPeca } from '../peca/aberta';
import { Baralho } from './Baralho';
import { Consulta } from './Consulta';
import { Semana } from './Semana';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
const tempo = (h: number) => (h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} d`);
const iniciais = (nome?: string) => (nome ? nome.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() : '?');

// A linha fina da série histórica (uma leitura por dia), que se desenha uma vez.
function Fio({ valores }: { valores: number[] }) {
  if (valores.length < 2) return null;
  const max = Math.max(1, ...valores), min = Math.min(...valores), vao = Math.max(1, max - min);
  const d = valores.map((v, i) => `${i ? 'L' : 'M'}${((i / (valores.length - 1)) * 96 + 2).toFixed(1)},${(30 - ((v - min) / vao) * 26).toFixed(1)}`).join(' ');
  return <svg className="v3-ag-fio" viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><motion.path d={d} fill="none" stroke="var(--cor)" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: [0.32, 0.72, 0, 1] }} /></svg>;
}
function Barras({ alturas }: { alturas: number[] }) {
  return <span className="v3-ag-barras" aria-hidden="true">{alturas.map((a, i) => <motion.i key={i} data-acesa={a > 0 ? '' : undefined} initial={{ scaleY: 0.2 }} animate={{ scaleY: 1 }} transition={{ ...mola.assentar, delay: i * 0.03 }} style={{ height: `${Math.max(18, Math.round(a * 100))}%` }} />)}</span>;
}
export function Anel({ parte, total }: { parte: number; total: number }) {
  const r = 15, c = 2 * Math.PI * r, f = total > 0 ? Math.min(1, parte / total) : 0;
  return (
    <svg className="v3-anel" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r={r} fill="none" stroke="var(--d3-veu-forte)" strokeWidth="5" />
      <motion.circle cx="20" cy="20" r={r} fill="none" stroke="var(--cor, var(--d3-pronto))" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 20 20)" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - f) }} transition={mola.calma} />
    </svg>
  );
}

// A lista rápida: o que abre ao tocar num número, num alerta ou num cliente. Peça abre a gaveta; cliente abre as pendências dele.
function Rapida({ chave, N, conteudos, hoje, aoTrocar, aoFechar }: { chave: string; N: NumerosDoDono; conteudos: Peca[]; hoje: string; aoTrocar: (c: string) => void; aoFechar: () => void }) {
  const lista = useMemo(() => listaRapida(chave, N, conteudos), [chave, N, conteudos]);
  const [aba, setAba] = useState(0);
  if (!lista) return null;
  const itens: ItemRapido[] = lista.abas ? lista.abas[Math.min(aba, lista.abas.length - 1)].itens : lista.itens || [];
  const total = lista.abas ? lista.abas.reduce((n, a) => n + a.itens.length, 0) : itens.length;
  const doCliente = chave.startsWith('cliente:'), gestao = chave === 'atencao' || chave === 'sem3' || doCliente ? 'clientes' : 'semana';
  const data = (p: NonNullable<ItemRapido['peca']>) => {
    const v = p.veiculacao_iso || '';
    return <small>{p.prazo_iso ? `prazo ${diaMes(p.prazo_iso)}` : ''}{p.prazo_iso && v ? ' · ' : ''}{v ? <em data-tom={v < hoje ? 'perigo' : undefined}>{v === hoje ? 'no ar hoje' : `no ar ${diaMes(v)}`}</em> : null}{!p.prazo_iso && !v ? 'sem data' : ''}</small>;
  };
  return (
    <Janela titulo={lista.titulo} sub={lista.apoio || undefined} aoFechar={aoFechar} largura={572}
      pe={<><span className="v3-ag-rapida-conta">{lista.abas ? `${itens.length} de ${total}` : plural(total, 'item', 'itens')}{lista.ordem ? ` · ${lista.ordem}` : ''}</span>
        {doCliente && <button type="button" className="v3-botao" data-tipo="acao" onClick={() => { aoFechar(); irPara('clientes'); }}>Abrir o cliente</button>}
        <button type="button" className="v3-botao" data-tipo={doCliente ? undefined : 'acao'} onClick={() => { aoFechar(); irPara(gestao === 'clientes' ? 'clientes' : 'gestao'); }}>{gestao === 'clientes' ? 'Ver todos os clientes' : 'Ver todas na Gestão'}</button></>}>
      {lista.abas && (
        <div className="v3-seg v3-ag-abas" role="tablist" aria-label="Recorte da lista">
          {lista.abas.map((a, i) => <button key={a.nome} type="button" role="tab" aria-selected={aba === i} onClick={() => setAba(i)}>{aba === i && <motion.span layoutId="ag-rapida-aba" className="v3-seg-marca" transition={mola.deslizar} />}<span>{a.nome}<b className="v3-num">{a.itens.length}</b></span></button>)}
        </div>
      )}
      {!itens.length ? <div className="v3-vazio"><span>Nada aqui agora.</span></div> : (
        <ul className="v3-ag-rapida">
          {itens.map((x, i) => x.peca ? (
            <li key={x.peca.id}><button type="button" data-foco={i === 0 ? '' : undefined} onClick={() => { aoFechar(); abrirPeca(x.peca!.id); }}>
              <Logo nome={(x.peca.cliente || '').split(',')[0].trim()} />
              <span><b>{semGrito(x.peca.nome)}</b><small>{[x.peca.cliente, x.peca.status, x.peca.responsavel].filter(Boolean).join(' · ')}</small></span>
              {data(x.peca)}
            </button></li>
          ) : (
            <li key={x.cliente}><button type="button" data-foco={i === 0 ? '' : undefined} onClick={() => (N.clientes.some((c) => c.cliente === x.cliente) ? aoTrocar(`cliente:${x.cliente}`) : (aoFechar(), irPara('clientes')))}>
              <Logo nome={x.cliente || ''} />
              <span><b>{x.cliente}</b>{x.sub && <small>{x.sub}</small>}</span>
              {x.direita && <small><em data-tom={x.tom}>{x.direita}</em></small>}
            </button></li>
          ))}
        </ul>
      )}
    </Janela>
  );
}

export default function Agencia() {
  const { pecas, pessoas, statusDe, quadroDe, pronto, erro, recarregar } = usePecas();
  const cadastro = useClientes();
  const aprovacoes = useAprovacoes();
  const pend = usePendencias();
  const serie = useConsulta<{ atrasadas?: { pontos?: { valor: number }[] } }>('/api/painel?area=series&para=setor', { validade: 5 * 60_000 });
  const hoje = useHoje();
  const [espiar, setEspiar] = useState('');

  const conteudos = useMemo(() => pecas.filter((d) => d.origem === 'conteudo'), [pecas]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const N = useMemo(() => { try { return numerosDaAgencia(conteudos, cadastro, pessoas); } catch (e) { console.error(e); return null; } }, [conteudos, cadastro, pessoas, hoje]);
  const decidir = useMemo(() => filaDecidir(aprovacoes.dados?.pecas || [], pecas), [aprovacoes.dados, pecas]);
  const esperando = pend.dados?.atendimento?.clientesEsperando || [];
  // Prontas da semana: a mesma conta do cartão Semana (conteúdos e solicitações, pela data do cliente).
  const semana = useMemo(() => {
    const ini = VybeDono.util.inicioDaSemana(hoje);
    return VybeDono.util.previaDaSemana<Peca>({ itens: pecas, dias: Array.from({ length: 7 }, (_, i) => somarDias(ini, i)), hoje, dataDe: (d) => d.veiculacao_iso, concluida: finalizada, faseDe: (d) => (d.origem === 'solicitacao' ? '' : VybeDono.util.faseDaPronta(d)) });
  }, [pecas, hoje]);

  if (!pronto || !N) return erro && !pronto
    ? <div className="v3-falha" role="alert">Não deu para ler as peças: {erro.message}<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>
    : pronto && !conteudos.length ? <div className="v3-vazio"><b>Sem peças na Produção agora.</b><span>Quando houver peças, os números da agência aparecem aqui.</span></div>
    : <div className="v3-ag" aria-busy="true"><span className="v3-so-leitor">Juntando os números da agência.</span><div className="v3-nums">{[0, 1, 2, 3].map((i) => <div key={i} className="v3-esqueleto" style={{ height: 92 }} />)}</div><div className="v3-esqueleto" style={{ minHeight: 280 }} /><div className="v3-esqueleto" style={{ minHeight: 280 }} /><div className="v3-esqueleto" style={{ minHeight: 280 }} /></div>;

  const H = N.hoje, alertas = alertasDaTela(N), linhas = linhasDePedeAcao(N, conteudos), deOlho = fichasDeOlho(N), olho = clientesDeOlho(N);
  const laranja = cartaoLaranja(N, conteudos, esperando);
  const minis = minisDaAgencia(N, [...((aprovacoes.dados as DadosDeAprovacao | undefined)?.planejamentos || []), ...((aprovacoes.dados as DadosDeAprovacao | undefined)?.pecas || [])], esperando);
  const maisParada = Math.max(0, ...decidir.map((x) => x.a.horas || 0));
  const segHoje = Math.min(H.previstas, 12), acesasHoje = H.previstas ? Math.round((H.previstasFeitas / H.previstas) * segHoje) : 0;
  const pct = semana.total ? Math.round((semana.prontas / semana.total) * 100) : 0;
  // O alerta da semana que vem não tem lista: leva à Semana da Gestão.
  const abrirAlerta = (indice: number) => (N.alertas[indice]?.ref?.tipo === 'semana' ? irPara('gestao') : setEspiar(`alerta:${indice}`));

  return (
    <div className="v3-ag">
      {erro && <div className="v3-falha" role="alert">Não deu para atualizar: {erro.message} Mostrando a última leitura.<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>}

      <motion.div className="v3-nums" variants={chega}>
        <motion.button type="button" className="v3-num-cartao v3-folha" style={cor('var(--d3-perigo)')} data-alerta={H.atrasadas ? '' : undefined} whileTap={{ scale: 0.98 }} transition={mola.toque} onClick={() => setEspiar('atrasadas')}>
          <small>Atrasadas</small>
          <b><Numero valor={H.atrasadas} /></b>
          <span>{H.atrasadas ? `${H.furosProducao} furando a data` : 'nada atrasado'}</span>
          <Fio valores={(serie.dados?.atrasadas?.pontos || []).map((p) => Number(p.valor) || 0)} />
        </motion.button>
        <motion.button type="button" className="v3-num-cartao v3-folha" style={cor('var(--d3-info)')} whileTap={{ scale: 0.98 }} transition={mola.toque} onClick={() => setEspiar('faltam')}>
          <small>Vão ao ar hoje</small>
          <b><Numero valor={H.previstasFeitas} />{H.previstas > 0 && <em> / {H.previstas}</em>}</b>
          <span>{H.previstas ? 'prontas até agora' : 'nada previsto'}</span>
          {segHoje > 0 && <Barras alturas={Array.from({ length: segHoje }, (_, i) => (i < acesasHoje ? 1 : 0))} />}
        </motion.button>
        <motion.button type="button" className="v3-num-cartao v3-folha" style={cor('var(--d3-pronto)')} whileTap={{ scale: 0.98 }} transition={mola.toque} onClick={() => irPara('gestao')}
          title={`${pct}% da semana: ${plural(semana.finalizadas, 'finalizada', 'finalizadas')} · ${semana.paraAgendar} para agendar · ${plural(semana.agendadas, 'agendada', 'agendadas')}. Pronta na semana é Finalizado, Para agendar ou Agendado. Conteúdos e solicitações, pela data do cliente.`}>
          <small>Prontas da semana</small>
          <b><Numero valor={semana.prontas} /><em> / {semana.total}</em></b>
          <span>{semana.total ? plural(semana.finalizadas, 'finalizada', 'finalizadas') : 'nada previsto'}</span>
          <Anel parte={semana.prontas} total={semana.total} />
        </motion.button>
        <motion.button type="button" className="v3-num-cartao v3-folha" style={cor('var(--d3-agente-texto)')} whileTap={{ scale: 0.98 }} transition={mola.toque} onClick={() => irPara('conteudo')}>
          <small>Para você decidir</small>
          <b>{aprovacoes.dados ? <Numero valor={decidir.length} /> : '—'}</b>
          <span>{aprovacoes.erro && !aprovacoes.dados ? 'não consegui ler as aprovações' : !aprovacoes.dados ? 'lendo as aprovações' : !decidir.length ? 'nada esperando' : maisParada < 1 ? 'chegou agora' : `a mais antiga há ${tempo(maisParada)}`}</span>
          {decidir.length > 0 && <Barras alturas={decidir.slice(0, 6).map((x) => Math.max(0.2, (x.a.horas || 0) / Math.max(1, maisParada)))} />}
        </motion.button>
      </motion.div>

      <motion.div className="v3-ag-esq" variants={chega}>
        <section className="v3-folha v3-ag-pede" aria-label="Pede ação">
          <header className="v3-tf-cab"><h2>Pede ação<small>na ordem de urgência</small></h2></header>
          {!alertas.length ? <div className="v3-vazio"><b>Nada urgente agora</b><span>O que pedir ação aparece aqui, na ordem.</span></div> : (
            <ul className="v3-ag-linhas">
              {linhas.map((l) => l.peca ? (() => {
                const d = l.peca, [quando, tom] = quandoDaLinha(d, hoje), cliente = (d.cliente || '').split(',')[0].trim();
                return (
                  <li key={`${l.quando}${d.id}`}><button type="button" title={`${l.quando} · ${d.nome} · ${d.cliente}`} onClick={() => abrirPeca(d.id)}>
                    <span className="v3-tf-quando" data-q={l.quando}>{l.primeira ? l.quando : ''}</span>
                    <Logo nome={cliente} />
                    <span className="v3-tf-nome">{cliente && <><b>{cliente}</b> · </>}{semGrito(d.nome)}</span>
                    <span className="v3-selo" style={cor(d.status_color)}><i aria-hidden="true" />{d.status}</span>
                    <span className="v3-ag-quando" data-tom={tom || undefined}>{quando}</span>
                    <i className="v3-ag-quem" title={d.responsaveis.join(', ') || 'Sem responsável'}>{iniciais(d.responsaveis[0])}</i>
                  </button></li>
                );
              })() : (
                <li key={`a${l.indice}`}><button type="button" onClick={() => abrirAlerta(l.indice)}>
                  <span className="v3-tf-quando" data-q={l.quando}>{l.quando}</span>
                  <i className="v3-tf-foto" aria-hidden="true">!</i>
                  <span className="v3-tf-nome"><b>{tituloDoAlerta(l.alerta!)}</b></span>
                  <span /><span className="v3-ag-quando">abrir</span><span />
                </button></li>
              ))}
            </ul>
          )}
          {deOlho.length > 0 && (
            <footer className="v3-fl-pe v3-ag-deolho">
              <span>De olho</span>
              {deOlho.map((f) => { const m = /^(\d[\d.]*)\s+(.*)$/.exec(f.texto); return <button key={f.indice} type="button" title={f.inteiro} data-tom={f.tom || undefined} onClick={() => abrirAlerta(f.indice)}>{m ? <><b className="v3-num">{m[1]}</b>{m[2]}</> : f.texto}</button>; })}
            </footer>
          )}
        </section>

        {aprovacoes.dados && !decidir.length
          ? <Semana todas={pecas} daFila={pecas} hoje={hoje} dono={false} variasPessoas={false} aoAbrir={() => irPara('gestao')} />
          : decidir.length ? <Baralho fila={decidir} statusDe={statusDe} quadroDe={quadroDe} hoje={hoje} titulo="Para você decidir" naFolha />
          : <section className="v3-folha v3-cq-bloco"><header><h2>Para você decidir</h2></header><p className="v3-cq-estado">{aprovacoes.erro ? aprovacoes.erro.message || 'Não consegui ler as aprovações.' : 'Lendo as aprovações'}</p></section>}
      </motion.div>

      <motion.div className="v3-ag-meio" variants={chega}>
        <div className="v3-borda-luz v3-acao">
          <div className="v3-borda-luz-dentro v3-guia">
            <small>{laranja.rotulo}</small>
            <div className="v3-guia-frase">{laranja.numero && <b className="v3-guia-num"><Numero valor={Number(laranja.numero.replace(/\./g, ''))} /></b>}<b>{laranja.frase}</b></div>
            {laranja.apoio && <p className="v3-fl-apoio">{laranja.apoio}</p>}
            <span className="v3-fl-botoes">
              {laranja.tipo === 'alerta' && <motion.button type="button" className="v3-botao" data-tipo="claro" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => abrirAlerta(laranja.indice)}>{laranja.botao}</motion.button>}
              {laranja.tipo === 'whatsapp' && <motion.button type="button" className="v3-botao" data-tipo="claro" whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => irPara('conversas')}>{laranja.botao}</motion.button>}
              <button type="button" className="v3-botao" data-tipo={laranja.tipo === 'nada' ? 'claro' : undefined} onClick={() => irPara('gestao')}>Ver a semana</button>
            </span>
          </div>
        </div>

        {olho.length > 0 && (
          <section className="v3-folha v3-cli" aria-label="Clientes de olho">
            <div className="v3-cli-cab"><h2>Clientes de olho</h2>{olho.length > 3 && <button type="button" className="v3-ficha" onClick={() => setEspiar('atencao')}>ver os {olho.length}</button>}</div>
            {olho.slice(0, 3).map((c) => (
              <button key={c.cliente} type="button" className="v3-cli-linha" title={c.motivos.join(' · ')} onClick={() => setEspiar(`cliente:${c.cliente}`)}>
                <Logo nome={c.cliente} />
                <span><b>{c.cliente}</b><small>{c.motivos[0] || ''}</small></span>
                <em data-tom={c.saude === 'critico' ? 'perigo' : 'ajuste'}>{c.saude === 'critico' ? 'crítico' : 'atenção'}</em>
              </button>
            ))}
          </section>
        )}
      </motion.div>

      <motion.div className="v3-ag-dir" variants={chega}>
        <Consulta hoje={hoje} nome="" time={pessoas.map((p) => p.nome)} minis={{ hoje: 0, amanha: 0, semana: 0 }} aoFiltrar={() => {}} aprovacoes={aprovacoes}
          agencia={{ ...minis, aoAbrir: (c) => (c === 'paradas' ? irPara('conteudo') : setEspiar(c)) }} />
      </motion.div>

      <AnimatePresence>{espiar && <Rapida key={espiar} chave={espiar} N={N} conteudos={conteudos} hoje={hoje} aoTrocar={setEspiar} aoFechar={() => setEspiar('')} />}</AnimatePresence>
    </div>
  );
}
