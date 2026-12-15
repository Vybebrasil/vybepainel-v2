// AS ABAS ECOSSISTEMA E FINANCEIRO DA FICHA (inventário clientes-ficha.md §6 e §9). Ecossistema: onde o cliente existe
// (Vybe OS, cérebro, bots, Drive, Hub), o que falta em cada um e o botão que resolve. Financeiro (só donos): contrato,
// custo do pacote e margem; nada se edita aqui, os botões levam às telas de Contratos e de Finanças.
import { motion } from 'motion/react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { useConsulta } from '../../dados/api';
import { chega } from '../../motor/movimento';
import * as C from '../../regras/clientes.ts';
import * as F from '../../regras/fichaCliente.ts';
import { trocarAba } from './fichaAberta';

type DoEco = { l: C.Linha; admin: boolean; aoCadastrar: () => void; aoEditar: (secao?: string) => void; aoSituacao: () => void; aoDocumento: () => void };
export function Ecossistema({ l, admin, aoCadastrar, aoEditar, aoSituacao, aoDocumento }: DoEco) {
  const lido = useConsulta<{ sistemas?: F.Sistema[] }>(l.id ? `/api/painel?area=clientes&ecossistema=${encodeURIComponent(l.id)}` : null, { validade: 60_000 });
  if (!l.id) return <section className="v3-folha v3-cl-leitura"><div className="v3-vazio"><b>Sem cadastro próprio</b><span>Este nome aparece na operação, mas ainda não tem ficha.</span>{admin && <button type="button" className="v3-botao" onClick={aoCadastrar}>Criar a ficha</button>}</div></section>;
  if (!lido.dados) return <section className="v3-folha v3-cl-leitura">{lido.erro ? <div className="v3-falha" role="alert">{lido.erro.message || 'Não consegui conferir.'}<button type="button" className="v3-botao" onClick={lido.recarregar}>Conferir de novo</button></div> : <p className="v3-cq-estado" role="status">Conferindo os sistemas…</p>}</section>;
  const E = F.ecossistema(lido.dados.sistemas, l, admin), drive = String(l.acesso?.drive || ''), link = String(l.acesso?.link || '');
  const agir = (x: { acao?: string }) => { if (x.acao === 'cadastro') aoEditar(); else if (x.acao === 'grupo' || x.acao === 'drive') aoEditar('canais'); else if (x.acao === 'reativar') aoSituacao(); else if (x.acao === 'cerebro') trocarAba('cerebro'); };
  const Botao = ({ x, claro }: { x: (typeof E.linhas)[number]; claro?: boolean }) => (!x.botao ? null : x.botao === 'Abrir' ? <a className="v3-ficha" href={x.link} target="_blank" rel="noopener noreferrer">Abrir ↗</a> : <button type="button" className={claro ? 'v3-botao' : 'v3-ficha'} data-tipo={claro ? 'claro' : undefined} onClick={() => agir(x)}>{x.botao}</button>);
  return (<>
    <motion.section className="v3-folha v3-cl-leitura" variants={chega} aria-label="Ecossistema">
      <div className="v3-fl-cab"><h2>{E.titulo}</h2><small>{lido.carregando ? 'conferindo…' : 'conferido ao abrir'} <button type="button" className="v3-dm-link" onClick={lido.recarregar}>conferir de novo</button></small></div>
      {!E.linhas.length ? <div className="v3-vazio"><b>Nenhum sistema na resposta</b><span>Confira de novo em instantes.</span></div> : (<div className="v3-cl-eco" role="table" aria-label="Sistemas">
        <div className="v3-cl-ecolin v3-cl-opcab" aria-hidden="true"><span /><span>Sistema</span><span>Situação</span><span>O que falta ou o que há</span><span /></div>
        {E.linhas.map((x) => <div key={x.id} className="v3-cl-ecolin" role="row"><i data-tom={x.tom} aria-hidden="true">{x.estado === 'ok' ? '✓' : '!'}</i><span><b>{x.nome}</b><small>{x.sub}</small></span><em data-tom={x.tom}>{x.situacao}</em><span>{x.detalhe}</span><Botao x={x} /></div>)}</div>)}
      <p className="v3-cl-pe"><b>Resumo</b>{E.resumo.map((r, k) => <span key={r} data-tom={k === E.resumo.length - 1 && E.links ? 'alerta' : undefined}>{r}</span>)}</p>
    </motion.section>
    <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
      {E.laranja.primeiro || E.laranja.numero ? <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>Mateus · falta ligar</small><div className="v3-guia-frase"><b className="v3-guia-num v3-num">{E.laranja.numero}</b><b>{E.laranja.titulo}</b></div><p className="v3-fl-apoio">{E.laranja.apoio}</p>
        <span className="v3-fl-botoes">{E.laranja.primeiro && <Botao x={E.laranja.primeiro} claro />}<button type="button" className="v3-botao" onClick={() => trocarAba('cadastro')}>Ver o cadastro</button></span></div></div>
        : <section className="v3-folha v3-cq-bloco"><header><h2>{E.laranja.titulo}</h2></header><p className="v3-cq-estado">{E.laranja.apoio}</p></section>}
      <section className="v3-folha v3-cq-bloco" aria-label="Dados e acessos"><header><h2>Dados e acessos</h2><small>senhas só para quem administra</small></header>
        <div className="v3-cq-item"><span><b>Drive do cliente</b></span>{C.linkValido(drive) ? <a href={drive} target="_blank" rel="noopener noreferrer">abrir ↗</a> : <><small data-tom="alerta">falta</small><button type="button" className="v3-dm-link" onClick={() => (admin ? aoEditar('canais') : trocarAba('resumo'))}>{admin ? 'ligar a pasta' : 'ver'}</button></>}</div>
        {(l.acesso || admin) && <div className="v3-cq-item"><span><b>Documento de acessos</b></span>{admin ? <button type="button" className="v3-dm-link" aria-haspopup="dialog" onClick={aoDocumento}>{l.acesso?.documento ? 'abrir' : 'escrever'}</button> : <small>{l.acesso?.documento ? 'guardado' : 'falta'}</small>}</div>}
        <div className="v3-cq-item"><span><b>{F.ehManus(l) ? 'Manus' : 'Link do projeto'}</b></span>{C.linkValido(link) ? <a href={link} target="_blank" rel="noopener noreferrer">abrir ↗</a> : <><small data-tom="alerta">falta</small><button type="button" className="v3-dm-link" onClick={() => trocarAba('resumo')}>colar no Resumo</button></>}</div></section>
      <section className="v3-folha v3-cq-bloco"><header><h2>Um cadastro só</h2></header><p className="v3-cq-estado">O que for preenchido no cadastro vale no Vybe OS, no cérebro, nos bots e no Hub. Cada sistema lê daqui.</p></section>
    </motion.aside>
  </>);
}

type DaCarteira = { contratos?: { lista?: F.Contrato[] } | null } | null | undefined;
export function Financeiro({ l, dono, carteira }: { l: C.Linha; dono: boolean; carteira: DaCarteira }) {
  const fin = useConsulta<{ clientes?: F.DaFinanca[] }>(dono && l.id ? '/api/painel?area=comercial&aba=financas' : null, { validade: 2 * 60_000 });
  if (!dono) return <section className="v3-folha v3-cl-leitura"><p className="v3-cq-estado">Só os donos veem o financeiro do cliente.</p></section>;
  if (!l.id) return <section className="v3-folha v3-cl-leitura"><div className="v3-vazio"><b>Sem ficha no cadastro</b><span>O contrato aparece aqui depois de criar a ficha.</span></div></section>;
  if (fin.carregando && !fin.dados) return <section className="v3-folha v3-cl-leitura"><p className="v3-cq-estado" role="status">Lendo a conta do cliente…</p></section>;
  const X = F.financeiro(carteira?.contratos?.lista?.find((c) => String(c.cliente_id) === l.id) || null, fin.dados?.clientes?.find((c) => String(c.cliente_id) === l.id) || null);
  const abrir = (rota: string) => (rota ? irPara(rota) : avisar(F.COMO_A_MARGEM, { tipo: 'info', ms: 9000 }));
  return (<>
    <motion.div className="v3-cl-col" variants={chega}>
      {fin.erro && !fin.dados && <div className="v3-falha" role="alert">Não deu para ler Finanças: {fin.erro.message}. O custo e a margem abaixo podem estar faltando por isso.<button type="button" className="v3-botao" onClick={fin.recarregar}>Tentar de novo</button></div>}
      <div className="v3-cl-fin">{X.cartoes.map((c) => <section key={c.nome} className="v3-folha v3-cl-bloco2" aria-label={c.nome}><small>{c.nome}</small><b className="v3-num" data-tom={c.tom || undefined}>{c.numero}</b><p className="v3-cl-apoio">{c.frase}</p><button type="button" className="v3-ficha" onClick={() => abrir(c.rota)}>{c.botao}</button></section>)}</div>
      <section className="v3-folha v3-cl-bloco2" aria-label="Pagamento e contrato"><div className="v3-fl-cab"><h2>Pagamento e contrato</h2><small>{X.origem} <button type="button" className="v3-dm-link" onClick={() => irPara('fin_movimento')}>ver os recebimentos</button></small></div>
        <dl className="v3-cl-findl">{X.linhas.map(([k, v, tom]) => <div key={k}><dt>{k}</dt><dd data-tom={tom || undefined}>{v}</dd></div>)}</dl>
        {X.semMargem && <p className="v3-cl-apoio"><b>A margem aparece quando houver contrato e pacote.</b> Com o valor mensal e o pacote da conta, o Vorcaro calcula o custo em horas e a margem.</p>}</section>
    </motion.div>
    <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
      {X.laranja ? <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>Vorcaro · {X.laranja.rotulo}</small><div className="v3-guia-frase">{X.laranja.numero && <b className="v3-guia-num v3-num">{X.laranja.numero}</b>}<b>{X.laranja.titulo}</b></div><p className="v3-fl-apoio">{X.laranja.apoio}</p>
        <span className="v3-fl-botoes"><button type="button" className="v3-botao" data-tipo="claro" onClick={() => irPara(X.laranja!.rota)}>{X.laranja.botao}</button></span></div></div>
        : <section className="v3-folha v3-cq-bloco"><header><h2>A conta fecha.</h2></header><p className="v3-cq-estado">{X.calmo}</p></section>}
      <section className="v3-folha v3-cq-bloco"><header><h2>Só donos</h2></header><p className="v3-cq-estado">Contrato, custo, margem e pagamento desta conta. A equipe não vê esta aba.</p></section>
      <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => irPara('fin_clientes')}><span><b>Finanças por cliente</b></span><small>todas as contas</small></button>
        <button type="button" className="v3-cq-item" onClick={() => irPara('contratos')}><span><b>Contratos</b></span><small>início e renovação</small></button><button type="button" className="v3-cq-item" onClick={() => irPara('fin_movimento')}><span><b>Recebimentos</b></span><small>a receber e recebido</small></button></section>
    </motion.aside>
  </>);
}
