// A FICHA DO CLIENTE (inventários clientes-gestao.md §7 e clientes-ficha.md): a cabeça com os dados que se editam no
// lugar, a aba Resumo (próximas entregas, o que pede ação, o cartão do Mateus, as vencidas e a coluna de consulta) e a
// aba Cadastro (leitura por seção). As contas estão em regras/fichaCliente.ts. As outras abas da tela atual (Demandas,
// Conteúdo, Reuniões, Onboarding, Financeiro, Ecossistema e Cérebro) ainda não foram refeitas.
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirCadastro } from '../../casca/criarEstado';
import { abrirRelatorioDoMes } from '../../casca/relatorioDoMesEstado';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { cascata, chega, mola } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import * as C from '../../regras/clientes.ts';
import * as F from '../../regras/fichaCliente.ts';
import type { Peca } from '../../regras/fila.ts';
import { abrirPeca } from '../peca/aberta';
import { fecharFicha, trocarAba, type Aba } from './fichaAberta';
import { Cerebro } from './Cerebro';
import { Operacao } from './Operacao';
import { Ecossistema, Financeiro } from './Sistemas';
import { Onboarding, Reunioes, useReunioes } from './Reunioes';
import * as RE from '../../regras/reunioes.ts';

type Resposta = { ok: boolean };
export type Fazer = (corpo: Record<string, unknown>, aviso: string | ((r: Resposta) => string), caminho?: string) => Promise<Resposta | null>;
type DaCarteira = { clima?: { disponivel?: boolean; porCliente?: Record<string, { pontos?: number; motivo?: string }> } | null; onboarding?: { disponivel?: boolean; clientes?: { cliente_id: string | number; situacao?: { etapas?: { total: number; feitos: number }[]; concluido?: boolean; atual?: { nome?: string } } }[] } | null } | null | undefined;
type Props = { l: C.Linha; d: C.Dados; pecas: Peca[]; hoje: string; admin: boolean; dono: boolean; aba: Aba; carteira: DaCarteira; fazer: Fazer; recarregar: () => void; aoSegmento: () => void; aoSituacao: () => void; aoCadastrar: () => void; aoEditar: (secao?: string) => void };
const ACESSOS = '/api/painel?area=acessos';
const ABAS: [Aba, string][] = [['resumo', 'Resumo'], ['demandas', 'Demandas'], ['conteudo', 'Conteúdo'], ['reunioes', 'Reuniões'], ['onboarding', 'Onboarding'], ['financeiro', 'Financeiro'], ['ecossistema', 'Ecossistema'], ['cerebro', 'Cérebro'], ['cadastro', 'Cadastro']];

export function Ficha({ l, d, pecas, hoje, admin, dono, aba, carteira, fazer, recarregar, aoSegmento, aoSituacao, aoCadastrar, aoEditar }: Props) {
  const itens = F.doCliente(l.nome, d.clientes || [], pecas), M = F.metadados(l), edita = admin && Boolean(l.id), N = F.contadores(itens), reu = useReunioes(l.id).dados, QO = RE.questionario(reu);
  // Onboarding só aparece para quem está ou esteve em onboarding (ou enquanto a aba está aberta).
  const abas = ABAS.filter(([id]) => (id !== 'onboarding' || aba === 'onboarding' || RE.temOnboarding(reu)) && (id !== 'financeiro' || dono));
  const [campo, setCampo] = useState(''), [heads, setHeads] = useState(false), [documento, setDocumento] = useState(false), [apagar, setApagar] = useState(false);
  const gravarCampo = async (qual: 'plano' | 'proxima_reuniao', valor: string, antes: string) => { setCampo(''); if (valor === antes || (qual === 'proxima_reuniao' && !valor)) return; await fazer(C.CORPO.ficha(l.id, { [qual]: valor }), C.AVISO.atualizado); };
  const gravarLink = async (qual: 'pasta_drive' | 'link', valor: string, antes: string) => { setCampo(''); const v = valor.trim(); if (v === antes) return; if (v && !C.linkValido(v)) { avisar(C.AVISO.enderecoRuim, { tipo: 'erro', ms: 5000 }); return; } await fazer(l.acesso ? { id: l.acesso.id, [qual]: v } : { cliente: l.id, [qual]: v }, C.AVISO.endereco, ACESSOS); };
  const Editor = ({ qual, valor, tipo }: { qual: 'plano' | 'proxima_reuniao' | 'pasta_drive' | 'link'; valor: string; tipo: string }) => (
    <input className="v3-cl-campo" type={tipo} defaultValue={valor} autoFocus placeholder={tipo === 'url' ? 'https://...' : undefined} aria-label={qual === 'plano' ? 'Plano' : qual === 'proxima_reuniao' ? 'Próxima reunião' : qual === 'pasta_drive' ? 'Pasta do Drive' : 'Link do projeto'}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setCampo(''); } }} onBlur={(e) => { if (campo !== qual) return; void (qual === 'plano' || qual === 'proxima_reuniao' ? gravarCampo(qual, e.currentTarget.value.trim(), valor) : gravarLink(qual, e.currentTarget.value, valor)); }} />);

  return (
    <motion.div className="v3-cl-ficha" variants={cascata()} initial="fora" animate="dentro" data-aba={aba}>
      <motion.header className="v3-folha v3-cl-fcab" variants={chega}>
        <button type="button" className="v3-cl-voltar" aria-label="Voltar para Clientes" title="Voltar para Clientes" onClick={fecharFicha}>‹</button><Logo nome={l.nome} className="v3-cl-foto" />
        <div><h1>{l.nome}</h1><p>
          {edita ? <button type="button" className="v3-cl-edita" title="Trocar o segmento" aria-haspopup="dialog" onClick={aoSegmento}>{M.segmento}</button> : <span>{M.segmento}</span>} ·{' '}
          {campo === 'plano' ? Editor({ qual: 'plano', valor: l.plano, tipo: 'text' }) : edita ? <button type="button" className="v3-cl-edita" title="Editar o plano" onClick={() => setCampo('plano')}>{M.plano}</button> : <span>{M.plano}</span>} ·{' '}
          {edita ? <button type="button" className="v3-cl-edita" title="Escolher o head" aria-haspopup="dialog" onClick={() => setHeads(true)}>{M.head}</button> : <span>{M.head}</span>} ·{' '}
          {admin ? <button type="button" className="v3-selo v3-cl-sit" data-sit={l.situacao} title={l.situacao === 'sem' ? 'Clique para cadastrar e deixar ativo' : 'Clique para trocar'} onClick={l.situacao === 'sem' ? aoCadastrar : aoSituacao}>{C.NOME_DA_SITUACAO[l.situacao]}</button> : <span className="v3-selo v3-cl-sit" data-sit={l.situacao}>{C.NOME_DA_SITUACAO[l.situacao]}</span>}</p></div>
        <div className="v3-seg v3-im-seg" role="radiogroup" aria-label="Ficha do cliente">{abas.map(([id, nome]) => { const n = id === 'demandas' ? N.demandas : id === 'conteudo' ? N.conteudo : id === 'reunioes' ? (reu?.reunioes || []).length : id === 'onboarding' && QO.total ? `${QO.feitas} de ${QO.total}` : 0; return <button key={id} type="button" role="radio" aria-checked={aba === id} aria-pressed={aba === id} onClick={() => trocarAba(id)}>{aba === id && <motion.span layoutId="cl-aba" className="v3-seg-marca" transition={mola.deslizar} />}<span title={id === 'financeiro' ? 'Só os donos veem' : undefined}>{nome}{Boolean(n) && <b className="v3-num"> {n}</b>}</span></button>; })}</div>
        {edita && <button type="button" className="v3-botao" title="Editar cadastro" aria-haspopup="dialog" onClick={() => aoEditar()}>Editar</button>}
        <button type="button" className="v3-botao" aria-haspopup="dialog" title="As entregas do mês, para salvar em PDF" onClick={() => abrirRelatorioDoMes(l.nome)}>Relatório do mês</button>
        <button type="button" className="v3-botao" data-tipo="claro" onClick={() => abrirCadastro({ board: 'demandas', client: l.nome })}>Nova demanda</button>
      </motion.header>

      {aba === 'conteudo' || aba === 'demandas' ? <Operacao l={l} itens={itens} hoje={hoje} qual={aba} /> : aba === 'reunioes' ? <Reunioes l={l} hoje={hoje} aoMarcar={() => { trocarAba('resumo'); setCampo('proxima_reuniao'); }} /> : aba === 'onboarding' ? <Onboarding l={l} aoCadastro={() => aoEditar()} /> : aba === 'ecossistema' ? <Ecossistema l={l} admin={admin} aoCadastrar={aoCadastrar} aoEditar={aoEditar} aoSituacao={aoSituacao} aoDocumento={() => setDocumento(true)} /> : aba === 'cerebro' ? <Cerebro l={l} itens={itens} hoje={hoje} /> : aba === 'financeiro' ? <Financeiro l={l} dono={dono} carteira={carteira as never} /> : aba === 'cadastro' ? <LeituraDoCadastro l={l} d={d} admin={admin} aoCadastrar={aoCadastrar} aoEditar={aoEditar} /> : <Resumo l={l} itens={itens} hoje={hoje} admin={admin} edita={edita} carteira={carteira} campo={campo} setCampo={setCampo} Editor={Editor} fazer={fazer} aoCadastrar={aoCadastrar} aoEditar={aoEditar} aoSituacao={aoSituacao} aoDocumento={() => setDocumento(true)} aoApagar={() => setApagar(true)} />}

      {heads && <Heads l={l} d={d} aoFechar={() => setHeads(false)} fazer={fazer} />}
      {documento && <Documento l={l} admin={admin} aoFechar={() => setDocumento(false)} aoGravar={recarregar} />}
      {apagar && <Apagar l={l} aoFechar={() => setApagar(false)} aoApagar={() => { recarregar(); fecharFicha(); }} />}
    </motion.div>);
}

type DoResumo = { l: C.Linha; itens: Peca[]; hoje: string; admin: boolean; edita: boolean; carteira: DaCarteira; campo: string; setCampo: (c: string) => void; Editor: (p: { qual: 'plano' | 'proxima_reuniao' | 'pasta_drive' | 'link'; valor: string; tipo: string }) => React.ReactNode; fazer: Fazer;
  aoCadastrar: () => void; aoEditar: (secao?: string) => void; aoSituacao: () => void; aoDocumento: () => void; aoApagar: () => void };
function Resumo({ l, itens, hoje, admin, edita, carteira, campo, setCampo, Editor, fazer, aoCadastrar, aoEditar, aoSituacao, aoDocumento, aoApagar }: DoResumo) {
  const reunioes = useConsulta<{ reunioes?: F.Reuniao[] }>(l.id ? `/api/painel?area=reunioes&cliente=${encodeURIComponent(l.id)}` : null, { validade: 2 * 60_000 });
  const planos = useConsulta<{ planejamentos?: F.Plano[] }>(l.id ? `/api/painel?area=planejamentos&cliente_id=${encodeURIComponent(l.id)}` : null, { validade: 2 * 60_000 });
  const P = F.proximas(itens, hoje), V = F.vencidasDaConta(itens, hoje), A = F.pedeAcao(l, planos.dados?.planejamentos || [], hoje, admin), M = F.mateus(l, V, hoje), S = F.saude(l), U = F.ultimaReuniao(reunioes.dados?.reunioes);
  const acessos = useRef<HTMLElement>(null), drive = String(l.acesso?.drive || ''), link = String(l.acesso?.link || ''), painel = String(l.ficha?.dashboard || ''), plano = String((l.ficha?.planejamento_url as string) || '');
  const clima = carteira?.clima?.disponivel && l.id ? carteira.clima.porCliente?.[l.id] : null, onb = carteira?.onboarding?.disponivel ? carteira.onboarding.clientes?.find((c) => String(c.cliente_id) === l.id)?.situacao : null;
  const onbTotal = (onb?.etapas || []).reduce((t, e) => t + e.total, 0), onbFeitos = (onb?.etapas || []).reduce((t, e) => t + e.feitos, 0);
  const agir = (p: F.Pedido) => { if (p.acao === 'criar') aoCadastrar(); else if (p.acao === 'plano') irPara('planejamentos'); else if (p.acao === 'reuniao') setCampo('proxima_reuniao'); else if (p.acao === 'cadastro') { if (admin) aoEditar(); else trocarAba('cadastro'); } else acessos.current?.scrollIntoView({ block: 'nearest' }); };
  const abertas = F.conteudos(itens).filter(C.emAberto).length;
  return (<>
    <motion.div className="v3-cl-col" variants={chega}>
      <section className="v3-folha v3-cl-bloco2" aria-label="Próximas entregas"><div className="v3-fl-cab"><h2>Próximas entregas</h2><small>{abertas} em aberto{l.pedidos ? ` · ${C.pl(l.pedidos, 'pedido', 'pedidos')}` : ''} <button type="button" className="v3-dm-link" onClick={() => trocarAba('conteudo')}>ver na aba Conteúdo</button></small></div>
        {!P.lista.length ? <p className="v3-cq-estado">{P.vazio}</p> : <div className="v3-cl-entregas">{P.lista.map((e) => <button key={e.id} type="button" title="Abrir a peça" onClick={() => abrirPeca(e.id)}><small>{e.tipo} · {e.quando}</small><b>{e.titulo}</b><span data-tom={e.tom || undefined}>{e.status}</span></button>)}</div>}</section>
      <section className="v3-folha v3-cl-bloco2" aria-label="Pede ação"><div className="v3-fl-cab"><h2>{V.length ? 'Depois das vencidas' : 'Pede ação'}</h2><small>{A.length ? `${C.pl(A.length, 'coisa', 'coisas')}, na ordem` : 'nada agora'}</small></div>
        {!A.length ? <p className="v3-cq-estado">Nada pede ação neste cliente agora.</p> : <ol className="v3-cl-pede">{A.map((p) => <li key={p.rotulo + p.forte}><small>{p.rotulo}</small><span><b>{p.forte}</b> · {p.acao === 'reuniao' && campo === 'proxima_reuniao' ? Editor({ qual: 'proxima_reuniao', valor: '', tipo: 'date' }) : p.texto}</span>{p.botao && <button type="button" className="v3-ficha" onClick={() => agir(p)}>{p.botao}</button>}</li>)}</ol>}</section>
    </motion.div>
    <motion.div className="v3-cl-col" variants={chega}>
      {M.caso === 'ordem' ? <section className="v3-folha v3-cl-bloco2" aria-label="A conta"><div className="v3-fl-cab"><h2>{M.titulo}</h2></div><p className="v3-fl-apoio">{M.apoio}</p><span className="v3-fl-botoes"><button type="button" className="v3-botao" onClick={() => irPara('carteira')}>Ver a conta</button></span></section> : (
        <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>Mateus · {M.rotulo}</small><div className="v3-guia-frase">{M.numero && <b className="v3-guia-num v3-num">{M.numero}</b>}<b>{M.titulo}</b></div><p className="v3-fl-apoio">{M.apoio}</p>
          <span className="v3-fl-botoes">{M.caso === 'sem' ? admin && <button type="button" className="v3-botao" data-tipo="claro" onClick={aoCadastrar}>Criar a ficha</button> : <>{M.caso === 'vencidas' && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => trocarAba('conteudo')}>{V.length === 1 ? 'Reagendar' : `Reagendar as ${V.length}`}</button>}{M.caso === 'reuniao' && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => trocarAba('reunioes')}>Nova reunião</button>}<button type="button" className="v3-botao" onClick={() => irPara('carteira')}>Ver a conta</button></>}</span></div></div>)}
      <section className="v3-folha v3-cl-bloco2" aria-label="As vencidas"><div className="v3-fl-cab"><h2>As vencidas</h2><small>{V.length ? 'mais antiga primeiro' : ''}{V.length > 0 && <> <button type="button" className="v3-dm-link" onClick={() => trocarAba('conteudo')}>{V.length === 1 ? 'ver a peça' : `ver as ${V.length}`}</button></>}</small></div>
        {!V.length ? <p className="v3-cq-estado">Nenhuma peça vencida. As entregas com data ficam em Próximas entregas.</p> : <><ul className="v3-cl-venc">{V.map((v) => <li key={v.id}><button type="button" title="Abrir a peça" onClick={() => abrirPeca(v.id)}><i data-tom={v.espera ? 'alerta' : 'perigo'} aria-hidden="true" /><span><b>{v.tipo}</b> · {v.titulo}</span><small>era {v.era}</small>{v.quem && <em>{v.quem}</em>}</button></li>)}</ul>
          {V.some((v) => v.espera) && <p className="v3-cl-apoio"><i data-tom="alerta" aria-hidden="true" /> espera informação do cliente</p>}</>}</section>
    </motion.div>
    <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
      <section className="v3-folha v3-cq-bloco" aria-label="Saúde"><header><h2>Saúde</h2><small>{S.lado}</small></header>
        <button type="button" className="v3-cq-item v3-cl-saude" title="Abrir a Saúde da carteira" onClick={() => irPara('carteira')}><b className="v3-num" data-tom={C.tomDaNota(l) || 'cinza'}>{S.nota}</b><span>{S.motivos.map((m) => <small key={m}>{m}</small>)}</span></button></section>
      <section className="v3-folha v3-cq-bloco" aria-label="Última reunião"><header><h2>Última reunião</h2><small>{U?.lado || ''}</small></header>
        {!l.id ? <p className="v3-cq-estado">Crie a ficha para registrar reuniões.</p> : reunioes.carregando && !reunioes.dados ? <p className="v3-cq-estado" role="status">Lendo as reuniões…</p> : reunioes.erro && !reunioes.dados ? <p className="v3-cq-estado">Não consegui ler as reuniões.</p>
          : !U ? <><p className="v3-cq-estado">Nenhuma reunião registrada ainda.</p><button type="button" className="v3-cq-item" onClick={() => trocarAba('reunioes')}><span><b>Nova reunião</b></span><small>registrar a conversa</small></button></> : <button type="button" className="v3-cq-item" title="Abrir as reuniões" onClick={() => trocarAba('reunioes')}><span><b>{U.titulo}</b>{U.quem ? ` · ${U.quem}` : ''}</span><small>{U.tem}</small></button>}
        {l.id && (campo === 'proxima_reuniao' && l.proxima ? Editor({ qual: 'proxima_reuniao', valor: l.proxima, tipo: 'date' }) : l.proxima && <div className="v3-cq-item"><span><b>Próxima</b> · {F.ddmmaaaa(l.proxima)}</span>{edita && <button type="button" className="v3-dm-link" onClick={() => setCampo('proxima_reuniao')}>trocar a data</button>}</div>)}</section>
      <section ref={acessos} className="v3-folha v3-cq-bloco" aria-label="Dados e acessos"><header><h2>Dados e acessos</h2><small>senhas só para quem administra</small></header>
        <div className="v3-cq-item"><span><b>Drive do cliente</b></span>{campo === 'pasta_drive' ? Editor({ qual: 'pasta_drive', valor: drive, tipo: 'url' }) : <>{C.linkValido(drive) ? <a href={drive} target="_blank" rel="noopener noreferrer">abrir ↗</a> : <small data-tom="alerta">falta</small>}{edita && <button type="button" className="v3-dm-link" onClick={() => setCampo('pasta_drive')}>{C.linkValido(drive) ? 'trocar' : 'colar o link'}</button>}</>}</div>
        <div className="v3-cq-item"><span><b>Documento de acessos</b></span>{!l.acesso?.documento && <small data-tom="alerta">falta</small>}{admin && l.id && <button type="button" className="v3-dm-link" aria-haspopup="dialog" onClick={aoDocumento}>{l.acesso?.documento ? 'abrir' : 'escrever'}</button>}</div>
        <div className="v3-cq-item"><span><b>{F.ehManus(l) ? 'Manus' : 'Link do projeto'}</b></span>{campo === 'link' ? Editor({ qual: 'link', valor: link, tipo: 'url' }) : <>{C.linkValido(link) ? <a href={link} target="_blank" rel="noopener noreferrer">abrir ↗</a> : <small data-tom="alerta">falta</small>}{edita && <button type="button" className="v3-dm-link" onClick={() => setCampo('link')}>{C.linkValido(link) ? 'trocar' : 'colar o link'}</button>}</>}</div>
        <div className="v3-cq-item"><span><b>Planejamento</b></span>{C.linkValido(plano) ? <a href={plano} target="_blank" rel="noopener noreferrer">abrir ↗</a> : <small>falta</small>}</div>
        <div className="v3-cq-item"><span><b>Painel do cliente</b></span>{edita ? <select className="v3-fo-sel" aria-label="Painel do cliente" value={!painel.trim() ? '' : C.painelEmDia(painel) ? 'Atualizado' : 'Desatualizado'} onChange={(e) => void fazer(C.CORPO.ficha(l.id, { dashboard: e.target.value }), C.AVISO.atualizado)}><option value="">sem informação</option><option>Atualizado</option><option>Desatualizado</option></select> : <small>{!painel.trim() ? '—' : C.painelEmDia(painel) ? 'Atualizado' : 'Desatualizado'}</small>}</div></section>
      <section className="v3-folha v3-cq-bloco" aria-label="Planejamentos"><header><h2>Planejamentos</h2></header>
        {planos.carregando && !planos.dados ? <p className="v3-cq-estado" role="status">Buscando os planejamentos…</p> : !(planos.dados?.planejamentos || []).length ? <p className="v3-cq-estado">{planos.erro ? planos.erro.message : 'Nenhum planejamento ainda.'}</p>
          : planos.dados!.planejamentos!.slice(0, 4).map((p) => { const [forte, estado] = F.linhaDoPlano(p); return <button key={p.id} type="button" className="v3-cq-item" onClick={() => irPara('planejamentos')}><span><b>{forte}</b></span><small>{estado}</small></button>; })}</section>
      {clima && <section className="v3-folha v3-cq-bloco" aria-label="Clima do grupo"><header><h2>Clima do grupo</h2><small>{Number(clima.pontos) > 0 ? '+' : ''}{clima.pontos} pts</small></header><p className="v3-cq-estado">{clima.motivo || 'Leitura do grupo pelo VYBES.'}</p></section>}
      {onb && <section className="v3-folha v3-cq-bloco" aria-label="Onboarding"><header><h2>Onboarding</h2><small>{onb.concluido ? 'concluído' : 'em andamento'}</small></header><div className="v3-cq-item" role="button" tabIndex={0} onClick={() => trocarAba('onboarding')} onKeyDown={(e) => { if (e.key === 'Enter') trocarAba('onboarding'); }}><span><b>{onbFeitos} de {onbTotal}</b>{onb.atual?.nome ? ` · ${onb.atual.nome}` : ''}</span></div></section>}
      {edita && l.situacao !== 'sem' && <section className="v3-folha v3-cq-bloco" aria-label="Situação"><header><h2>Situação</h2><small>{C.NOME_DA_SITUACAO[l.situacao]}</small></header>
        <button type="button" className="v3-cq-item" onClick={aoSituacao}><span><b>{l.situacao === 'ativos' ? 'Desativar' : 'Reativar'}</b></span><small>{l.situacao === 'ativos' ? 'vai para Inativos; o histórico fica' : 'volta para os ativos'}</small></button>
        <button type="button" className="v3-cq-item" data-tom="perigo" disabled={l.situacao !== 'inativos'} title="Apaga o cadastro, as senhas e acessos e as pessoas ligadas. Não tem volta." aria-haspopup="dialog" onClick={aoApagar}><span><b>Apagar para sempre</b></span><small>{l.situacao === 'inativos' ? 'não tem volta' : 'desative antes de apagar'}</small></button></section>}
    </motion.aside>
  </>);
}

function LeituraDoCadastro({ l, d, admin, aoCadastrar, aoEditar }: { l: C.Linha; d: C.Dados; admin: boolean; aoCadastrar: () => void; aoEditar: (secao?: string) => void }) {
  const campos = (d.cadastro_def?.campos || []) as F.CampoCheio[], secoes = ((d.cadastro_def as { secoes?: F.Secao[] } | null)?.secoes || []), c = l.cadastro;
  if (!l.ficha) return <section className="v3-folha v3-cl-leitura"><div className="v3-vazio"><b>Sem cadastro próprio</b><span>Este nome aparece na operação, mas ainda não tem ficha.</span>{admin && <button type="button" className="v3-botao" onClick={aoCadastrar}>Criar a ficha</button>}</div></section>;
  return (
    <motion.section className="v3-folha v3-cl-leitura" variants={chega} aria-label="Cadastro">
      <div className="v3-fl-cab"><h2>Cadastro de {l.nome}</h2>{admin && <button type="button" className="v3-botao" onClick={() => aoEditar()}>Editar cadastro</button>}</div>
      {c && <><div className="v3-cl-barra" role="progressbar" aria-label="Cadastro completo" aria-valuemin={0} aria-valuemax={c.total} aria-valuenow={c.feitos}><i style={{ width: `${c.total ? (c.feitos / c.total) * 100 : 0}%` }} /></div><p className="v3-cl-apoio">{F.fraseDoCadastro(c.feitos, c.total)}</p></>}
      <div className="v3-cl-secoes">{secoes.map((s) => (<section key={s.id} aria-label={s.titulo}><header><h3>{s.titulo}</h3>{admin && <button type="button" className="v3-dm-link" onClick={() => aoEditar(s.id)}>Editar</button>}</header>
        <dl>{F.camposDa(campos, s.id).map((x) => { const v = F.leitura(l.ficha!, x); return <div key={x.chave} data-largo={x.largo || undefined}><dt>{x.rotulo}</dt><dd data-tom={v.falta ? 'alerta' : undefined}>{v.link ? <a href={v.link} target="_blank" rel="noopener noreferrer">{v.texto}</a> : v.texto}</dd></div>; })}</dl></section>))}</div>
    </motion.section>);
}

// Os heads do cliente: vale mais de uma pessoa, na ordem do clique.
function Heads({ l, d, aoFechar, fazer }: { l: C.Linha; d: C.Dados; aoFechar: () => void; fazer: Fazer }) {
  const [escolhidos, setEscolhidos] = useState<string[]>(() => (l.ficha?.heads_ids || []).map(String)), [indo, setIndo] = useState(false), pessoas = d.pessoas || [];
  const salvar = async () => { setIndo(true); const r = await fazer(F.CORPO_FICHA.heads(l.id, escolhidos), 'Head do cliente salvo.'); setIndo(false); if (r) aoFechar(); };
  return (
    <Janela titulo={`Head de ${l.nome}`} sub="Cadastro de clientes" largura={460} aoFechar={aoFechar} pe={<><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={indo} onClick={() => void salvar()}>{indo ? 'Salvando…' : 'Salvar head'}</button></>}>
      <div className="v3-cl-seg"><p className="v3-cl-apoio">Clique para somar ou tirar. Vale mais de uma pessoa; a ordem do clique é a ordem que aparece na lista. Ewerton como único head define a carteira azul; Vinícius define a laranja. Com vários heads ou outra pessoa, a carteira atual é mantida.</p>
        {!pessoas.length ? <p className="v3-cq-estado">A equipe ainda não chegou. Recarregue a página.</p> : <ul>{pessoas.map((p) => { const id = String(p.id), k = escolhidos.indexOf(id); return <li key={id}><button type="button" aria-pressed={k >= 0} onClick={() => setEscolhidos((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]))}><b>{p.nome}</b><small>{k >= 0 ? `✓ ${k + 1}º` : ''}</small></button></li>; })}</ul>}</div>
    </Janela>);
}

// O documento de acessos (logins e senhas): só quem administra lê e escreve; é o único lugar em que as senhas aparecem.
function Documento({ l, admin, aoFechar, aoGravar }: { l: C.Linha; admin: boolean; aoFechar: () => void; aoGravar: () => void }) {
  type Acesso = { doc_conteudo?: string | null; pasta_drive?: string | null; link?: string | null; doc_atualizado_em?: string | null };
  const lido = useConsulta<{ acesso?: Acesso }>(l.acesso ? `${ACESSOS}&id=${encodeURIComponent(String(l.acesso.id))}` : null, { validade: 0 }), a = lido.dados?.acesso;
  const [editando, setEditando] = useState(!l.acesso), [texto, setTexto] = useState(''), [pasta, setPasta] = useState(String(l.acesso?.drive || '')), [link, setLink] = useState(String(l.acesso?.link || '')), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  useEffect(() => { if (a) { setTexto(String(a.doc_conteudo || '')); setPasta(String(a.pasta_drive || '')); setLink(String(a.link || '')); } }, [a]);
  const copiar = async () => { try { await navigator.clipboard.writeText(String(a?.doc_conteudo || '')); avisar('Acessos copiados.'); } catch { avisar('Não consegui copiar; selecione o texto na tela.', { tipo: 'info' }); } };
  const salvar = async (e: FormEvent) => { e.preventDefault(); for (const [v, nome] of [[pasta, 'A pasta do Drive'], [link, 'O link']] as const) if (v.trim() && !C.linkValido(v)) { setErro(`${nome} precisa ser um endereço (https://…).`); return; } setErro(''); setIndo(true);
    try { await pedir(ACESSOS, { method: 'POST', body: JSON.stringify({ ...(l.acesso ? { id: l.acesso.id } : { cliente: l.id }), texto, pasta_drive: pasta.trim(), link: link.trim() }) }); avisar('Acessos salvos.'); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (
    <Janela titulo={l.nome} sub="Dados e acessos" largura={600} aoFechar={aoFechar}>
      {l.acesso && lido.carregando && !a ? <p className="v3-cq-estado" role="status">Buscando o documento…</p> : l.acesso && lido.erro && !a ? <div className="v3-falha" role="alert">Não foi possível abrir: {lido.erro.message}</div> : !editando ? (
        <div className="v3-cl-doc"><p className="v3-fo-acoes">{C.linkValido(a?.pasta_drive) && <a className="v3-ficha" href={String(a!.pasta_drive)} target="_blank" rel="noopener noreferrer">Drive ↗</a>}{C.linkValido(a?.link) && <a className="v3-ficha" href={String(a!.link)} target="_blank" rel="noopener noreferrer">Link ↗</a>}
          {a?.doc_atualizado_em && <small>documento de {F.ddmmaaaa(String(a.doc_atualizado_em).slice(0, 10))}</small>}</p>
          {a?.doc_conteudo ? <pre>{a.doc_conteudo}</pre> : <p className="v3-cq-estado">Sem documento guardado.{admin ? ' Use Editar para escrever o primeiro.' : ''}</p>}
          <p className="v3-fo-pe">{a?.doc_conteudo && <button type="button" className="v3-botao" onClick={() => void copiar()}>Copiar tudo</button>}{admin && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => setEditando(true)}>Editar</button>}</p></div>
      ) : (
        <form className="v3-fo-form" onSubmit={salvar}>
          <label><b>Pasta no Drive</b><input type="url" placeholder="https://drive.google.com/..." value={pasta} onChange={(e) => setPasta(e.target.value)} /></label>
          <label><b>Link (Manus, planilha, o que for)</b><input type="url" placeholder="https://..." value={link} onChange={(e) => setLink(e.target.value)} /></label>
          <label><b>Logins e senhas</b><textarea data-foco="" rows={10} placeholder="Logins, senhas, telefones: do jeito que o time escreve." value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
          {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
          <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => (l.acesso ? setEditando(false) : aoFechar())}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar documento'}</button></p>
        </form>)}
    </Janela>);
}

// Apagar para sempre: só inativo, e só digitando o nome do cliente.
function Apagar({ l, aoFechar, aoApagar }: { l: C.Linha; aoFechar: () => void; aoApagar: () => void }) {
  const [nome, setNome] = useState(''), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), confere = nome.trim().toLowerCase() === l.nome.trim().toLowerCase();
  const apagar = async (e: FormEvent) => { e.preventDefault(); if (!confere) return; setIndo(true); try { await pedir('/api/painel?area=clientes', { method: 'POST', body: JSON.stringify(F.CORPO_FICHA.apagar(l.id, nome.trim())) }); avisar(`${l.nome} foi apagado para sempre.`, { ms: 6000 }); aoFechar(); aoApagar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return (
    <Janela titulo={l.nome} sub="Apagar para sempre" largura={480} aoFechar={aoFechar}>
      <form className="v3-fo-form" onSubmit={apagar}>
        <p className="v3-cl-apoio">Some o cadastro (contato, CNPJ, contrato, identidade), as senhas e acessos das redes, as pessoas ligadas (heads) e o portal do Hub. Peças, demandas, atas e planejamentos ficam, com o nome congelado. <b>Não tem volta.</b></p>
        <label><b>Digite {l.nome} para confirmar</b><input data-foco="" autoComplete="off" value={nome} onChange={(e) => setNome(e.target.value)} /></label>
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tom="perigo" disabled={!confere || indo}>{indo ? 'Apagando…' : 'Apagar para sempre'}</button></p>
      </form>
    </Janela>);
}
