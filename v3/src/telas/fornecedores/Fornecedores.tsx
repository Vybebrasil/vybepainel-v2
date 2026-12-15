// FORNECEDORES (rota `fornecedores`; inventário v3/inventario/fornecedores.md): gráficas, estúdios e parceiros com o BV e o
// contato. À esquerda os quatro números, "Pede ação, na ordem" e a lista com a carga de impressões de cada um (a linha
// abre no lugar, com o campo do que falta); à direita o cartão do Nestor, "Por status", o mês com as gráficas e os
// atalhos. As contas estão em regras/fornecedores.ts. Só donos e administração (o servidor recusa os demais).
import { motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useHoje } from '../../dados/relogio';
import { cascata, chega, mola } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as F from '../../regras/fornecedores.ts';
import { pedidoDeImpressoes } from './pedidoDeImpressoes';
import '../telas.css';
import '../demandas/demandas.css';
import './fornecedores.css';

const CAMINHO = '/api/painel?area=comercial';
const gravar = (corpo: Record<string, unknown>) => pedir<{ ok: boolean }>(CAMINHO, { method: 'POST', body: JSON.stringify(corpo) });
type Impressoes = { ranking?: { fornecedor_id: string | number; prazo_medio_dias?: number | null; entregues?: number }[]; resumo?: { abertas?: number }; gestao?: boolean; impressoes?: F.Impressao[] };

export default function Fornecedores() {
  const hoje = useHoje();
  const consulta = useConsulta<{ fornecedores?: F.Fornecedor[]; categorias?: F.Categoria[] }>(`${CAMINHO}&aba=fornecedores`, { validade: 60_000 }), imp = useConsulta<Impressoes>('/api/painel?area=impressoes', { validade: 5 * 60_000 });
  const [filtro, setFiltro] = useState(''), [busca, setBusca] = useState(''), [aberta, setAberta] = useState(''), [ficha, setFicha] = useState<F.Fornecedor | 'novo' | null>(null), [verCats, setVerCats] = useState(false);
  const categorias = consulta.dados?.categorias || [], Q = useMemo(() => F.montar(consulta.dados?.fornecedores || [], consulta.dados?.categorias || []), [consulta.dados]);
  const lista = useMemo(() => F.listar(Q.ativos, filtro, busca), [Q, filtro, busca]);
  const entregas = useMemo(() => new Map((imp.dados?.ranking || []).filter((x) => x.prazo_medio_dias != null).map((x) => [String(x.fornecedor_id), { dias: Number(x.prazo_medio_dias), entregues: Number(x.entregues) || 0 }])), [imp.dados]);
  const carregou = Boolean(consulta.dados), L = F.laranja(Q), M = F.noMes(Q, imp.dados?.impressoes || [], hoje, Boolean(imp.dados?.gestao));
  const escolher = (chave: string) => setFiltro((v) => (v === chave ? '' : chave));
  const abrirUm = (id: string) => { setFiltro(''); setBusca(''); setAberta(id); };
  // A linha aberta vem para a vista (quando "Registrar" ou "Pôr contato" abrem um fornecedor que está fora dela).
  useEffect(() => { if (aberta) document.querySelector(`[data-fornecedor="${CSS.escape(aberta)}"]`)?.scrollIntoView({ block: 'nearest' }); }, [aberta]);
  const agir = (b: { abre?: string; filtro?: string; novo?: boolean }) => { if (b.novo) setFicha('novo'); else if (b.abre) abrirUm(b.abre); else if (b.filtro) setFiltro(b.filtro); };
  const arquivar = async (f: F.Fornecedor) => { const p = F.perguntaDeArquivar(f); if ((await perguntar({ titulo: p.titulo, texto: p.texto, confirmar: 'Arquivar', perigo: true })) === null) return;
    try { await gravar(F.corpoDeArquivar(f.id)); avisar(F.AVISO.arquivado); setAberta(''); consulta.recarregar(); } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); } };
  const fichas = ['', ...Q.cats.map((c) => c.id).filter((id) => Q.noTopo.includes(id) || id === filtro), ...(filtro.startsWith('+') ? [filtro] : [])];

  if (consulta.erro && !carregou) return <section className="v3-fo" aria-label="Fornecedores"><header className="v3-hoje-topo"><div><h1>Fornecedores</h1></div></header><div className="v3-folha v3-fo-estado"><div className="v3-falha" role="alert">{consulta.erro.status === 403 ? consulta.erro.message : `Não deu para abrir os fornecedores: ${consulta.erro.message}`}{consulta.erro.status !== 403 && <button type="button" className="v3-botao" onClick={consulta.recarregar}>Tentar de novo</button>}</div></div></section>;

  return (
    <motion.section className="v3-fo" variants={cascata()} initial="fora" animate="dentro" aria-label="Fornecedores">
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div><h1>Fornecedores</h1><small>{carregou ? F.subtitulo(Q) : 'gráficas, estúdios e parceiros'}</small></div>
        <div className="v3-hoje-topo-lado">
          <input type="search" className="v3-fo-busca" placeholder="Buscar fornecedor ou contato" aria-label="Buscar fornecedor ou contato" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <button type="button" className="v3-botao" data-tipo="claro" aria-haspopup="dialog" onClick={() => setFicha('novo')}>Novo fornecedor</button>
        </div>
      </motion.header>

      <motion.div className="v3-fo-main" variants={chega}>
        <div className="v3-fo-nums">{F.numeros(Q).map((x) => <button key={x.rotulo} type="button" className="v3-folha v3-fo-num" aria-pressed={x.filtro !== '' && filtro === x.filtro} title={x.dica} onClick={() => (x.filtro ? escolher(x.filtro) : setFiltro(''))}><small>{x.rotulo}</small><b className="v3-num" data-tom={x.tom || undefined}>{x.n}</b><span>{x.sub}</span></button>)}</div>
        <section className="v3-folha v3-fo-pede" aria-label="Pede ação, na ordem"><div className="v3-fl-cab"><h2>Pede ação<small>· na ordem</small></h2></div>
          {!carregou ? <p className="v3-cq-estado">Lendo os fornecedores</p> : !F.pedeAcao(Q).length ? <p className="v3-cq-estado">{F.NADA_FALTA}</p> : <ol>{F.pedeAcao(Q).map((p) => <li key={p.titulo}><b className="v3-num">{p.n}</b><span><b>{p.titulo}</b><small>{p.sub}</small></span><button type="button" className="v3-ficha" onClick={() => agir(p)}>{p.botao}</button></li>)}</ol>}
        </section>
        <section className="v3-folha v3-fo-lista" aria-label="Fornecedores"><div className="v3-fl-cab"><h2>Fornecedores · uso<small>· impressões abertas</small></h2>
          {Q.ativos.length > 0 && <div className="v3-fo-fichas" role="radiogroup" aria-label="Mostrar">{[...new Set(fichas)].map((k) => <button key={k || 'todos'} type="button" role="radio" className="v3-ficha" aria-checked={filtro === k} onClick={() => setFiltro(k)}>{F.nomeDoFiltro(k, categorias)} <b className="v3-num">{Q.ativos.filter((f) => F.passa(f, k)).length}</b></button>)}</div>}</div>
          {!carregou ? <p className="v3-cq-estado">Lendo os fornecedores</p> : !Q.ativos.length ? <div className="v3-vazio"><b>{F.VAZIOS.nenhum[0]}</b><span>{F.VAZIOS.nenhum[1]}</span><button type="button" className="v3-botao" onClick={() => setFicha('novo')}>Cadastrar o primeiro</button></div>
            : !lista.length ? <div className="v3-vazio"><b>{F.VAZIOS.filtro(busca)[0]}</b><span>{F.VAZIOS.filtro(busca)[1]}</span></div>
            : <ul>{lista.map((f) => { const l = F.linha(f, Q, entregas.get(String(f.id)) || null), ab = aberta === f.id; return (
              <li key={f.id} data-fornecedor={f.id} data-aberta={ab ? '' : undefined}>
                <button type="button" className="v3-fo-lin" aria-expanded={ab} title={l.titulo} onClick={() => setAberta(ab ? '' : f.id)}>
                  <i aria-hidden="true">{F.iniciais(f.nome)}</i><span><b>{f.nome} <small>· {l.categoria}</small></b><small>{l.falta && <em data-tom="alerta">{l.falta}</em>}{l.falta && l.apoio ? ' · ' : ''}{l.apoio}</small></span>
                  <span className="v3-fo-n"><b className="v3-num" data-tom={l.atraso ? 'perigo' : undefined}>{l.numero}</b><small>{l.rotuloDoNumero}</small></span></button>
                {ab && <Detalhe f={f} detalhes={l.detalhes} aoGravar={consulta.recarregar} aoEditar={() => setFicha(f)} aoArquivar={() => void arquivar(f)} />}
              </li>); })}</ul>}
        </section>
      </motion.div>

      <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
        {carregou && (<>
          <div className="v3-borda-luz v3-acao"><div className="v3-borda-luz-dentro v3-guia"><small>Nestor · Compras</small><div className="v3-guia-frase">{L.numero && <b className="v3-guia-num v3-num">{L.numero}</b>}<b>{L.frase}</b></div><p className="v3-fl-apoio">{L.apoio}</p>
            {L.botoes.length > 0 && <span className="v3-fl-botoes">{L.botoes.map((b, i) => <motion.button key={b.texto} type="button" className="v3-botao" data-tipo={i === 0 ? 'claro' : undefined} whileTap={{ scale: 0.96 }} transition={mola.toque} onClick={() => agir(b)}>{b.texto}</motion.button>)}</span>}</div></div>
          <section className="v3-folha v3-cq-bloco" aria-label="Por status"><header><h2>Por status</h2><small>{F.totalDeAtivos(Q)}</small></header>
            {F.porStatus(Q).map((s) => <button key={s.chave} type="button" className="v3-cq-item v3-fo-st" role="switch" aria-checked={filtro === s.chave} data-tom={s.tom} onClick={() => escolher(s.chave)}><span><i aria-hidden="true" />{s.rotulo}</span><small>{filtro === s.chave ? '✓ ' : ''}{s.n}</small></button>)}
          </section>
          <section className="v3-folha v3-cq-bloco" aria-label={`${M.mes} com as gráficas`}><header><h2>{M.mes}</h2><small>com as gráficas</small></header>
            <div className="v3-fo-tiles">{M.tiles.map(([valor, rotulo]) => <span key={rotulo}><b className="v3-num">{valor}</b>{rotulo}</span>)}</div>
          </section>
          <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header>
            <button type="button" className="v3-cq-item" onClick={() => irPara('impressoes')}><span><b>Impressões</b>{imp.dados?.resumo ? ` · ${Number(imp.dados.resumo.abertas) || 0} ${Number(imp.dados.resumo.abertas) === 1 ? 'aberta' : 'abertas'}` : ''}</span></button>
            {Q.cats.length > 0 && <button type="button" className="v3-cq-item" aria-expanded={verCats} onClick={() => setVerCats((v) => !v)}><span><b>Categorias</b> · {Q.cats.length}</span></button>}
            {verCats && <div className="v3-fo-cats">{Q.cats.map((c) => <button key={c.id} type="button" className="v3-ficha" role="switch" aria-checked={filtro === c.id} onClick={() => escolher(c.id)}>{c.nome} <b className="v3-num">{c.n}</b></button>)}</div>}
            <button type="button" className="v3-cq-item" onClick={() => irPara('creators')}><span><b>Creators</b> · influenciadores da região</span></button>
          </section>
        </>)}
      </motion.aside>

      {ficha && <Ficha f={ficha === 'novo' ? null : ficha} categorias={categorias} aoFechar={() => setFicha(null)} aoGravar={consulta.recarregar} />}
    </motion.section>
  );
}

// A linha aberta: o que se sabe do fornecedor, o campo do que falta (BV ou contato) e os botões.
function Detalhe({ f, detalhes, aoGravar, aoEditar, aoArquivar }: { f: F.Fornecedor; detalhes: [string, string][]; aoGravar: () => void; aoEditar: () => void; aoArquivar: () => void }) {
  const [valor, setValor] = useState<Record<string, string>>({}), [indo, setIndo] = useState(''), [erro, setErro] = useState('');
  const salvar = async (e: FormEvent, campo: 'bv' | 'contato') => { e.preventDefault(); const v = valor[campo] || '', recusa = F.recusaDoCampo(campo, v); if (recusa === 'vazio') return; if (recusa) { setErro(recusa); return; } setErro(''); setIndo(campo);
    try { await gravar(F.corpoDoCampo(f, campo, v)); avisar(F.AVISO[campo]); aoGravar(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(''); } };
  return (
    <div className="v3-fo-det">
      <dl>{detalhes.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {F.semBv(f) && <form onSubmit={(e) => void salvar(e, 'bv')}><label htmlFor={`bv-${f.id}`}><b>BV combinado</b>, em %</label><input id={`bv-${f.id}`} inputMode="decimal" placeholder="Ex.: 10" value={valor.bv || ''} onChange={(e) => setValor((x) => ({ ...x, bv: e.target.value }))} /><button type="submit" className="v3-ficha" disabled={indo === 'bv'}>{indo === 'bv' ? 'Salvando…' : 'Salvar BV'}</button></form>}
      {F.semContato(f) && <form onSubmit={(e) => void salvar(e, 'contato')}><label htmlFor={`ct-${f.id}`}><b>Contato</b> de {f.nome}</label><input id={`ct-${f.id}`} maxLength={200} placeholder="Nome, WhatsApp ou e-mail" value={valor.contato || ''} onChange={(e) => setValor((x) => ({ ...x, contato: e.target.value }))} /><button type="submit" className="v3-ficha" disabled={indo === 'contato'}>{indo === 'contato' ? 'Salvando…' : 'Salvar contato'}</button></form>}
      {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
      <p className="v3-fo-acoes">{(F.abertas(f) > 0 || F.entregues(f) > 0) && <button type="button" className="v3-ficha" onClick={() => { pedidoDeImpressoes.pedir(f.id); irPara('impressoes'); }}>Ver impressões</button>}<button type="button" className="v3-ficha" aria-haspopup="dialog" onClick={aoEditar}>Editar</button><button type="button" className="v3-ficha" data-tom="perigo" onClick={aoArquivar}>Arquivar</button></p>
    </div>);
}

function Ficha({ f, categorias, aoFechar, aoGravar }: { f: F.Fornecedor | null; categorias: F.Categoria[]; aoFechar: () => void; aoGravar: () => void }) {
  const [x, setX] = useState(() => F.fichaDe(f)), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), p = (v: Partial<F.Ficha>) => setX((a) => ({ ...a, ...v }));
  const salvar = async (e: FormEvent) => { e.preventDefault(); const recusa = F.recusaDaFicha(x); if (recusa) { setErro(recusa); return; } setErro(''); setIndo(true);
    try { await gravar(F.corpoDaFicha(x, f?.id)); avisar(F.AVISO.salvo); aoGravar(); aoFechar(); } catch (v) { setErro(mensagemDe(v)); } finally { setIndo(false); } };
  return (
    <Janela titulo={f ? 'Editar fornecedor' : 'Novo fornecedor'} sub="Produção · fornecedores" largura={540} aoFechar={aoFechar}>
      <form className="v3-fo-form" onSubmit={salvar}>
        <label><b>Nome</b><input data-foco="" maxLength={120} value={x.nome} onChange={(e) => p({ nome: e.target.value })} /></label>
        <div><label><b>Categoria</b><select value={x.categoria} onChange={(e) => p({ categoria: e.target.value })}>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label><label><b>BV (%)</b><input inputMode="decimal" value={x.bv_percentual} onChange={(e) => p({ bv_percentual: e.target.value })} /></label></div>
        <label><b>Contato</b><input maxLength={200} value={x.contato} onChange={(e) => p({ contato: e.target.value })} /></label>
        <div><label><b>Cidade</b><input maxLength={80} value={x.cidade} onChange={(e) => p({ cidade: e.target.value })} /></label><label><b>UF</b><input maxLength={2} value={x.uf} onChange={(e) => p({ uf: e.target.value })} /></label></div>
        <label><b>Telefone</b><input type="tel" maxLength={20} value={x.telefone} onChange={(e) => p({ telefone: e.target.value })} /></label>
        <label><b>Observações</b><textarea rows={3} maxLength={2000} value={x.observacoes} onChange={(e) => p({ observacoes: e.target.value })} /></label>
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar'}</button></p>
      </form>
    </Janela>);
}
