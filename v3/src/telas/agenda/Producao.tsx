// FEED e CALENDÁRIO DAS PEÇAS (rotas `feed` e `calendario-pecas`, dentro de Agenda e captações; production_governed_v2.js):
// as peças de captação e audiovisual nos próximos sete dias. Feed: o trilho de datas e as peças do dia em foco.
// Calendário: sete colunas, arrastar a peça muda a data de referência e o "+" cria um agendamento no dia. A ficha
// "Roteiro e ficha técnica" abre de qualquer peça. As contas estão em regras/producao.ts.
import { motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara, useRota } from '../../casca/rota';
import { mensagemDe, mudarData } from '../../dados/acoes';
import { useConsulta } from '../../dados/api';
import { useClientes } from '../../dados/clientes';
import { atualizarPecas, gravarNaPeca, usePecas } from '../../dados/pecas';
import { useHoje } from '../../dados/relogio';
import { cascata, chega, mola } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import { QUADROS } from '../../regras/cadastro.ts';
import { semGrito, type Peca } from '../../regras/fila.ts';
import * as P from '../../regras/producao.ts';
import { abrirPeca, usePecaAberta } from '../peca/aberta';
import '../telas.css';
import '../demandas/demandas.css';
import './agenda.css';

const MODOS: [P.Modo, string][] = [['prazo', 'Prazo'], ['veiculacao', 'Veiculação']];
const cliente = (d: Peca) => (d.cliente || '').split(',')[0].trim() || 'Sem cliente';

export default function Producao() {
  const vista = useRota() === 'calendario-pecas' ? 'calendario' : 'feed';
  const { pecas, pronto, erro, recarregar } = usePecas(), hoje = useHoje(), pecaAberta = usePecaAberta();
  const [modo, setModo] = useState<P.Modo>('prazo');
  const [foco, setFoco] = useState('');
  const [ficha, setFicha] = useState('');
  const [novo, setNovo] = useState('');
  const [sobre, setSobre] = useState('');
  const S = useMemo(() => P.semana(pecas, modo, hoje, foco), [pecas, modo, hoje, foco]), fora = P.notaDeFora(S.fora), daFicha = S.todas.find((d) => d.id === ficha) || null;
  // Soltar numa coluna: muda a data de referência pelo caminho normal da peça (com o aviso e o Desfazer); soltar no mesmo
  // dia não grava, e o erro não deixa a peça no dia errado (no sistema atual gravava de novo e não desfazia).
  const soltar = async (id: string, iso: string) => { setSobre(''); const d = S.todas.find((x) => x.id === id); if (!d || P.referencia(d, modo) === iso) return;
    const falha = await mudarData(d, P.campoDoModo(modo), iso); if (falha) avisar(`Não foi possível mudar a data: ${falha}`, { tipo: 'erro', ms: 7000 }); };
  const Cartao = ({ d, arrasta }: { d: Peca; arrasta?: boolean }) => { const pr = P.prontidao(d), t = P.tipoDe(d); return (
    <button type="button" className="v3-pd-cartao" data-tom={pr.tom} data-captacao={t.captacao || undefined} draggable={arrasta || undefined} aria-haspopup="dialog" title={`${d.nome} · ${pr.rotulo}`}
      onDragStart={arrasta ? (e) => { e.dataTransfer.setData('text/plain', d.id); e.dataTransfer.effectAllowed = 'move'; } : undefined} onClick={() => setFicha(d.id)}>
      <span className="v3-pd-tit"><b>{semGrito(d.nome)}</b><small><Logo nome={cliente(d)} />{cliente(d)}{arrasta ? '' : ` · ${P.donoDe(d)}`}</small>{!arrasta && <small>{pr.frase}</small>}</span>
      <span className="v3-pd-selos">{t.captacao && <em>Gravação</em>}<em data-tom={pr.tom}>{pr.rotulo.toLowerCase()}</em></span>
    </button>); };

  return (
    <motion.section className="v3-ac v3-pd" variants={cascata()} initial="fora" animate="dentro" aria-label={vista === 'feed' ? 'Feed dos clientes' : 'Calendário das peças'} data-vista={vista}>
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div><h1>{vista === 'feed' ? 'Feed dos clientes' : 'Calendário das peças'}</h1><small>{P.subtitulo(vista, S)}</small></div>
        <div className="v3-hoje-topo-lado">
          <div className="v3-seg v3-ac-seg" role="group" aria-label="O que ver">{([['feed', 'Feed'], ['calendario-pecas', 'Calendário']] as const).map(([id, nome]) => { const ativa = (id === 'feed') === (vista === 'feed'); return <button key={id} type="button" aria-pressed={ativa} onClick={() => irPara(id)}>{ativa && <motion.span layoutId="pd-vista" className="v3-seg-marca" transition={mola.deslizar} />}<span>{nome}</span></button>; })}</div>
          <div className="v3-seg v3-ac-seg" role="group" aria-label="Data de referência">{MODOS.map(([id, nome]) => <button key={id} type="button" aria-pressed={modo === id} onClick={() => { setModo(id); setFoco(''); }}>{modo === id && <motion.span layoutId="pd-modo" className="v3-seg-marca" transition={mola.deslizar} />}<span>{nome}</span></button>)}</div>
          <button type="button" className="v3-ficha" title="Voltar para a agenda da semana" onClick={() => irPara('agenda')}>Agenda</button>
        </div>
      </motion.header>

      <motion.div className="v3-pd-main" variants={chega}>
        {erro && <div className="v3-falha" role="alert">Não deu para atualizar: {erro.message}<button type="button" className="v3-botao" onClick={recarregar}>Tentar de novo</button></div>}
        {fora && <p className="v3-ac-aviso" role="status">Fora destes sete dias: {fora}. Elas não aparecem aqui; veja no Painel de trabalho. <button type="button" className="v3-dm-link" onClick={() => irPara('gestor')}>Abrir o Painel</button></p>}
        {vista === 'feed' ? (<>
          <nav className="v3-pd-trilho" aria-label="Os próximos sete dias">{S.dias.map((x) => <button key={x.iso} type="button" aria-pressed={x.ativo} data-hoje={x.hoje || undefined} onClick={() => setFoco(x.iso)}><small>{x.dia}{x.hoje ? ' · hoje' : ''}</small><b className="v3-num">{x.data}</b><span><b className="v3-num">{x.itens.length}</b>{x.captacoes > 0 && <em>{x.captacoes} captação</em>}</span></button>)}</nav>
          <section className="v3-folha v3-pd-feed" aria-label={`Peças de ${P.ddmm(S.foco)}`}>{!pronto ? <p className="v3-cq-estado">Lendo as peças</p> : !S.focadas.length ? <p className="v3-cq-estado">{P.VAZIO_DO_FEED}</p> : S.focadas.map((d) => <Cartao key={d.id} d={d} />)}</section>
        </>) : (
          <div className="v3-pd-grade" aria-label="Sete dias">{S.dias.map((x) => (
            <section key={x.iso} className="v3-folha v3-pd-col" data-hoje={x.hoje || undefined} data-sobre={sobre === x.iso ? '' : undefined} aria-label={`${x.dia} ${x.data}`}
              onDragOver={(e) => { e.preventDefault(); if (sobre !== x.iso) setSobre(x.iso); }} onDragLeave={() => setSobre((v) => (v === x.iso ? '' : v))} onDrop={(e) => { e.preventDefault(); void soltar(e.dataTransfer.getData('text/plain'), x.iso); }}>
              <header><span><b>{x.dia}</b><small className="v3-num">{x.data}</small></span><button type="button" className="v3-ficha" title="Novo agendamento neste dia" aria-label={`Novo agendamento em ${x.data}`} aria-haspopup="dialog" onClick={() => setNovo(x.iso)}>+</button></header>
              <div>{x.itens.map((d) => <Cartao key={d.id} d={d} arrasta />)}</div>
            </section>))}</div>)}
      </motion.div>

      {daFicha && !pecaAberta && <Ficha d={daFicha} modo={modo} aoFechar={() => setFicha('')} />}
      {novo && <Novo iso={novo} aoFechar={() => setNovo('')} />}
    </motion.section>
  );
}

// "Roteiro e ficha técnica": o que o histórico da peça diz sobre o roteiro e o checklist de prontidão.
function Ficha({ d, modo, aoFechar }: { d: Peca; modo: P.Modo; aoFechar: () => void }) {
  const c = useConsulta<{ updates?: P.Atualizacao[]; item?: { updates?: P.Atualizacao[] } }>(`/api/painel?area=peca&item=${encodeURIComponent(d.id)}`, { validade: 20_000 });
  const pk = P.pacote(c.dados?.item?.updates || c.dados?.updates), pr = P.prontidao(d);
  return (
    <Janela titulo={semGrito(d.nome)} sub={`Roteiro e ficha técnica · ${cliente(d)} · ${P.donoDe(d)}`} largura={560} aoFechar={aoFechar} pe={<button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrirPeca(d.id)}>Abrir a peça</button>}>
      <div className="v3-aj v3-pd-ficha">
        <p className="v3-pd-estado"><em data-tom={pr.tom}>{pr.rotulo.toLowerCase()}</em><small>{c.dados ? P.atualizadoEm(pk.em) : ''}</small></p>
        <section className="v3-aj-lista" aria-label="Roteiro"><b>Roteiro / instruções de captação</b>
          <p>{c.erro && !c.dados ? `Não deu para ler o histórico: ${c.erro.message}` : !c.dados ? 'Carregando o roteiro…' : pk.texto || P.SEM_ROTEIRO}</p>{c.dados && <small>Fonte: {pk.fonte}</small>}</section>
        <section className="v3-aj-lista" aria-label="Checklist de prontidão"><b>Checklist de prontidão</b>
          <ul>{P.checklist(d, modo, Boolean(pk.texto)).map((x) => <li key={x.nome} data-ok={x.ok || undefined}><i aria-hidden="true">{x.ok ? '✓' : '○'}</i><span><b>{x.nome}</b><small>{x.texto}</small></span></li>)}</ul></section>
      </div>
    </Janela>);
}

function Novo({ iso, aoFechar }: { iso: string; aoFechar: () => void }) {
  const clientes = useClientes();
  const [nome, setNome] = useState(''), [cli, setCli] = useState(''), [formato, setFormato] = useState(P.FORMATOS_DO_NOVO[0]), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const criar = async (e: FormEvent) => { e.preventDefault(); const recusa = P.recusaDoNovo(nome, cli); if (recusa) { setErro(recusa); return; } setErro(''); setIndo(true);
    try { await gravarNaPeca(P.corpoDoNovo(QUADROS.producao.id, nome, cli, formato, iso)); avisar(P.AVISO_DO_NOVO); void atualizarPecas(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (
    <Janela titulo="Novo agendamento" sub={`Data: ${P.ddmmaaaa(iso)} · entra no grupo de Captação, em “Agendar Captação”`} largura={460} aoFechar={aoFechar}>
      <form className="v3-aj" onSubmit={criar}>
        <input data-foco="" placeholder="Nome do conteúdo / gravação" aria-label="Nome do conteúdo ou da gravação" maxLength={200} value={nome} onChange={(e) => setNome(e.target.value)} />
        <label className="v3-aj-campo"><b>Cliente</b><select value={cli} onChange={(e) => setCli(e.target.value)}><option value="">Escolha o cliente</option>{clientes.map((k) => <option key={k.nome}>{k.nome}</option>)}</select></label>
        <label className="v3-aj-campo"><b>Formato</b><select value={formato} onChange={(e) => setFormato(e.target.value)}>{P.FORMATOS_DO_NOVO.map((f) => <option key={f}>{f}</option>)}</select></label>
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <div className="v3-aj-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Criando…' : 'Agendar no Vybe'}</button></div>
      </form>
    </Janela>);
}
