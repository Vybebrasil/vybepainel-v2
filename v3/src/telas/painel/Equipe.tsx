// PAINEL DE TRABALHO, vista EQUIPE: a carga de cada pessoa em quatro etapas, a divisão por formato, o cartão do
// Heitor com o que está sem dono e o limite da semana de cada pessoa da criação (o mesmo da Coordenação).
// Inventário v3/inventario/painel-de-trabalho.md §1.9. Devolve a folha e a coluna (os dois filhos da grade do Painel).
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { irPara } from '../../casca/rota';
import { useClientes } from '../../dados/clientes';
import { usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { useSessao } from '../../dados/sessao';
import { chega } from '../../motor/movimento';
import { baseDaCoordenacao, cargaDoTime, timeDaCoordenacao } from '../../regras/coordenacao.ts';
import { criarCarteira } from '../../regras/demandas.ts';
import * as E from '../../regras/equipe.ts';
import { rotuloDoMes, somarMes } from '../../regras/mes.ts';
import type { Filtros } from '../../regras/painel.ts';

const iniciais = (nome: string) => nome.slice(0, 2).toUpperCase();

export function Equipe({ f, aoLinha, aoVerPessoa, aoVerSemDono }: { f: Filtros; aoLinha: (texto: string) => void; aoVerPessoa: (id: string) => void; aoVerSemDono: () => void }) {
  const { pecas, pessoas, pronto, erro } = usePecas();
  const hoje = useHoje(), clientes = useClientes();
  const { estado } = useSessao();
  const coordena = estado.fase === 'dentro' && Boolean(estado.pessoa.dono || estado.pessoa.coordenacao);
  const carteiraDe = useMemo(() => criarCarteira(clientes as { nome: string; responsavel?: string }[]), [clientes]);
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const time = useMemo(() => timeDaCoordenacao(pessoas), [pessoas]);
  const itens = useMemo(() => E.pecasDoMes(pecas, mes, f.modo, f.carteira, carteiraDe), [pecas, mes, f.modo, f.carteira, carteiraDe]);
  const carga = useMemo(() => E.cargaPorPessoa(itens, pessoas, (id) => time.find((p) => p.id === id)?.papel || ''), [itens, pessoas, time]);
  const formatos = E.porFormato(itens), laranja = E.laranja(carga, mes, coordena);
  // Os pontos da semana: as peças abertas da agência (sem solicitações), como na Coordenação.
  const limites = useMemo(() => (time.length ? E.limites(cargaDoTime(baseDaCoordenacao(pecas), time, hoje, 'semana').pessoas, (id) => pessoas.find((p) => p.id === id)?.nome || '') : []), [pecas, time, hoje, pessoas]);
  const linha = E.linhaDoTopo(carga, mes);
  useEffect(() => { aoLinha(linha); }, [aoLinha, linha]);
  const noMesAtual = mes === hoje.slice(0, 7);

  return (<>
    <motion.div className="v3-eq" variants={chega}>
      <section className="v3-folha v3-eq-folha" aria-label="Carga por pessoa">
        <div className="v3-fl-cab">
          <h2>{E.cabecaDaCarga(carga.comDono).split(' · ')[0]}<small>· {E.cabecaDaCarga(carga.comDono).split(' · ')[1]}</small></h2>
          <span className="v3-dm-mes" role="group" aria-label="Trocar de mês"><button type="button" className="v3-ficha" aria-label="Mês anterior" onClick={() => setMes(somarMes(mes, -1))}>‹</button><span className="v3-eq-mes">{rotuloDoMes(mes)}</span><button type="button" className="v3-ficha" aria-label="Próximo mês" onClick={() => setMes(somarMes(mes, 1))}>›</button>{!noMesAtual && <button type="button" className="v3-ficha" onClick={() => setMes(hoje.slice(0, 7))}>Hoje</button>}</span>
          <span className="v3-eq-legenda" aria-hidden="true">{E.ETAPAS.map(([k, nome]) => <span key={k}><i data-etapa={k} />{nome}</span>)}</span>
        </div>
        <div className="v3-eq-lista">
          {!pronto && !erro ? <div className="v3-vazio"><b>Carregando a carga…</b></div>
            : !carga.linhas.length ? <div className="v3-vazio"><b>Nenhuma peça no mês.</b><span>Quando houver, a carga de cada pessoa aparece aqui.</span></div>
            : carga.linhas.map((l) => (
              <button key={l.id} type="button" className="v3-eq-lin" data-tipo={l.tipo} title={E.dicaDaLinha(l)} onClick={() => (l.tipo === 'pessoa' ? aoVerPessoa(l.id) : l.tipo === 'sem' ? aoVerSemDono() : undefined)}>
                <i aria-hidden="true">{l.tipo === 'pessoa' ? iniciais(l.nome) : l.tipo === 'fora' ? '…' : '+'}</i>
                <span className="v3-eq-nome"><b>{l.nome}</b>{l.papel ? ` · ${l.papel}` : ''}</span>
                <span className="v3-eq-barra" role="img" aria-label={E.falaDaBarra(l)}>{E.ETAPAS.filter(([k]) => l[k]).map(([k]) => <i key={k} data-etapa={k} style={{ flexGrow: l[k] }} />)}</span>
                <span className="v3-eq-prontas v3-num">{E.prontasDaLinha(l)}</span>
                <b className="v3-num">{l.total}</b>
              </button>))}
        </div>
      </section>
      <section className="v3-folha v3-eq-folha" aria-label="Por formato">
        <div className="v3-fl-cab"><h2>{E.cabecaDoFormato(carga.total).split(' · ')[0]}<small>· {E.cabecaDoFormato(carga.total).split(' · ')[1]}</small></h2><span className="v3-dm-nota">quantidade e parte do total</span></div>
        {formatos.length ? <div className="v3-eq-cols" role="list">{formatos.map((x) => <div key={x.formato} role="listitem" aria-label={x.fala}><b className="v3-num">{x.n}</b><i aria-hidden="true" style={{ ['--k' as string]: x.altura }} /><span>{x.formato}</span><small className="v3-num">{x.pct}%</small></div>)}</div>
          : <div className="v3-vazio"><b>Nenhuma peça no mês.</b></div>}
      </section>
    </motion.div>

    <motion.aside className="v3-fl-lado v3-pn-lado" variants={chega} aria-label="Consulta da equipe">
      <div className="v3-borda-luz v3-acao" aria-label="O que pede ação agora">
        <div className="v3-borda-luz-dentro v3-guia">
          <small>{laranja.quem}</small>
          <div className="v3-guia-frase">{laranja.numero != null && <b className="v3-guia-num v3-num">{laranja.numero}</b>}<b>{laranja.titulo}</b></div>
          {laranja.apoio && <p className="v3-fl-apoio">{laranja.apoio}</p>}
          {laranja.botoes.length > 0 && <span className="v3-fl-botoes">{laranja.botoes.map(([id, texto], i) => <button key={id} type="button" className="v3-botao" data-tipo={i === 0 ? 'claro' : undefined} onClick={() => (id === 'coordenacao' ? irPara('hoje') : aoVerSemDono())}>{texto}</button>)}</span>}
        </div>
      </div>
      <section className="v3-folha v3-dm-bloco">
        <h2>Limite de cada um<small>pontos da semana / limite</small></h2>
        {limites.length ? <ul className="v3-pn-carga">{limites.map((p) => (
          <li key={p.id}><button type="button" title={p.dica} onClick={() => aoVerPessoa(p.id)}><i aria-hidden="true">{iniciais(p.nome)}</i><span>{p.nome}</span><em data-tom={p.tom || undefined} style={{ ['--v' as string]: `${Math.min(100, p.pct)}%` }} /><b className="v3-num">{p.texto}</b></button></li>))}</ul>
          : <p className="v3-dm-nota">Sem time de criação cadastrado.</p>}
      </section>
      {coordena && (
        <section className="v3-folha v3-dm-bloco">
          <h2>Abrir</h2>
          <button type="button" className="v3-ms-linha" title="Abrir a Coordenação no Hoje" onClick={() => irPara('hoje')}><b>Coordenação</b> · distribuir à mão, por pessoa ›</button>
        </section>)}
    </motion.aside>
  </>);
}
