// APROVAÇÃO, abas "Com o cliente" e "Links" (a mesma tela; inventário aprovacao-de-conteudo.md §2.3, §5.4, §5.5): uma
// folha por cliente com o link de aprovação, a validade, gerar e desligar, e as peças que estão com ele. O endereço do
// link só existe na resposta de gerar: aparece uma vez, para copiar. A tela não manda o link a ninguém.
import { motion } from 'motion/react';
import { useRef, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { usePrevias } from '../../dados/aprovacoes';
import { chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Logo } from '../../pecas/Logo';
import * as A from '../../regras/aprovacao.ts';
import type { PecaParaDecidir } from '../../regras/portoes.ts';

type Links = { pronto?: boolean; aviso?: string; clientes?: A.ClienteDosLinks[] };
const CHAVE = '/api/painel?area=conteudo_modulo&acao=aprovacao';
export const useLinks = () => useConsulta<Links>(CHAVE, { validade: 60_000 });

export function ComCliente({ comO, mes, aprovadas, hoje }: { comO: PecaParaDecidir[]; mes: string; aprovadas: number; hoje: string }) {
  const links = useLinks(), clientes = links.dados?.clientes || [], ligando = links.dados?.pronto === false;
  const [validade, setValidade] = useState<Record<string, number>>({}), [gerando, setGerando] = useState(false), [novo, setNovo] = useState<{ cliente: string; link: string } | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const previas = usePrevias(comO.slice(0, 24).map((p) => String(p.ref || p.id))), arquivoDe = (p: PecaParaDecidir) => previas.dados?.itens?.[String(p.ref || p.id)];
  const { comAlgo, semNada, semLink } = A.clientesDosLinks(clientes, comO), cartao = A.cartaoDoCliente(comO, clientes);

  async function gerar(c: A.ClienteDosLinks) {
    if (gerando) return; setGerando(true);
    try {
      const r = await pedir<{ link?: string }>('/api/painel?area=conteudo_modulo&acao=gerar_link', { method: 'POST', body: JSON.stringify({ acao: 'gerar_link', cliente_id: String(c.id), dias: validade[String(c.id)] || A.VALIDADE_PADRAO }) });
      if (r.link) setNovo({ cliente: String(c.id), link: r.link });
      links.recarregar();
    } catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 8000 }); } finally { setGerando(false); }
  }
  async function desligar(l: A.Link) {
    if ((await perguntar({ titulo: A.TEXTOS_DOS_LINKS.desligar, texto: A.TEXTOS_DOS_LINKS.desligarTexto, confirmar: 'Desligar', perigo: true })) === null) return;
    try { await pedir('/api/painel?area=conteudo_modulo&acao=revogar_link', { method: 'POST', body: JSON.stringify({ acao: 'revogar_link', id: String(l.id) }) }); avisar(A.TEXTOS_DOS_LINKS.desligado, { ms: 4000 }); }
    catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 8000 }); } finally { links.recarregar(); }
  }
  const copiar = () => { if (!novo) return; const selecionar = () => { campo.current?.select(); avisar(A.TEXTOS_DOS_LINKS.selecionado, { ms: 6000 }); };
    if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(novo.link).then(() => avisar(A.TEXTOS_DOS_LINKS.copiado, { ms: 3000 })).catch(selecionar); else selecionar(); };

  const peca = (p: PecaParaDecidir, comNome = false) => { const a = arquivoDe(p); return (
    <li key={p.id}><i className="v3-ap-mini">{a?.thumb ? <img src={a.thumb} alt="" /> : <span className="v3-ap-sem">{(p.formato || p.titulo).slice(0, 2).toUpperCase()}</span>}</i>
      <span><b>{comNome ? `${A.primeiroCliente(p) || 'Sem cliente'} · ` : ''}{A.tituloSemFormato(p)}</b><small>{p.formato || 'peça'} · {p.horas != null && p.horas >= 1 ? `esperando há ${A.esperaHa(p.horas)}` : A.quando(p, hoje).texto}</small></span></li>); };
  const gerador = (c: A.ClienteDosLinks, forte: boolean) => (<>
    <label className="v3-ap-validade">Validade<select value={validade[String(c.id)] || A.VALIDADE_PADRAO} onChange={(e) => setValidade((v) => ({ ...v, [String(c.id)]: Number(e.target.value) }))}>{A.VALIDADES.map((d) => <option key={d} value={d}>{d} dias</option>)}</select></label>
    <button type="button" className="v3-botao" data-tipo={forte ? 'tinta' : undefined} disabled={ligando || gerando} onClick={() => void gerar(c)}>{gerando ? 'Gerando…' : 'Gerar link'}</button>
  </>);

  return (
    <div className="v3-ap-dois">
      <motion.div className="v3-ap-coluna" variants={chega}>
        {links.erro && !links.dados ? <div className="v3-folha v3-ap-vazio"><b>{links.erro.message}</b><button type="button" className="v3-botao" onClick={() => links.recarregar()}>Tentar de novo</button></div>
          : !links.dados ? <div className="v3-folha v3-ap-vazio"><b>Carregando os clientes…</b></div> : (<>
            {ligando && <p className="v3-folha v3-ap-aviso">{A.TEXTOS_DOS_LINKS.ligando}{links.dados.aviso && <small>{links.dados.aviso}</small>}</p>}
            {comAlgo.map(({ c, pecas }) => (
              <section key={c.id} className="v3-folha v3-ap-cliente" aria-label={c.nome}>
                <header><Logo nome={c.nome} /><div><b>{c.nome}</b><small>{A.linhaDaFolha(c)}</small></div><div className="v3-ap-gerar">{gerador(c, !c.links?.length)}</div></header>
                {(c.links?.length ? c.links : [undefined]).map((l, k) => { const e = A.estadoDoLink(l); return (
                  <p key={l ? String(l.id) : 'sem'} className="v3-ap-estado" data-tom={e.tom || undefined}><i aria-hidden="true" />{e.texto}{l && <small>vale até {A.dataEHora(l.expira_em)}</small>}
                    {l && <button type="button" className="v3-dm-link" title={`Desligar o link (vale até ${A.dataEHora(l.expira_em)})`} onClick={() => void desligar(l)}>{(c.links?.length || 0) > 1 ? `Desligar ${k + 1}` : 'Desligar'}</button>}</p>); })}
                {novo?.cliente === String(c.id) && <div className="v3-ap-pronto"><b>{A.TEXTOS_DOS_LINKS.pronto}</b><small>{A.TEXTOS_DOS_LINKS.copie}</small><span><input ref={campo} readOnly value={novo.link} aria-label="Link de aprovação" onFocus={(e) => e.target.select()} /><button type="button" className="v3-botao" data-tipo="tinta" onClick={copiar}>Copiar o link</button></span></div>}
                {pecas.length > 0 && <ul className="v3-ap-pecas">{pecas.map((p) => peca(p))}</ul>}
              </section>))}
            {semLink.length > 0 && <section className="v3-folha v3-ap-cliente"><header><div><b>Com o cliente</b><small>· {semLink.length} {semLink.length === 1 ? 'peça' : 'peças'} de cliente em que você não gera link</small></div></header><ul className="v3-ap-pecas">{semLink.map((p) => peca(p, true))}</ul></section>}
            {semNada.length > 0 && <section className="v3-folha v3-ap-cliente"><header><div><b>Mandar mais peças ao cliente</b><small>· o link reúne o que estiver em aprovação do cliente</small></div></header>
              <ul className="v3-ap-outros">{semNada.map((c) => <li key={c.id}><Logo nome={c.nome} /><b>{c.nome}</b>{gerador(c, false)}</li>)}</ul></section>}
            {!comAlgo.length && !semLink.length && !semNada.length && <div className="v3-folha v3-ap-vazio"><b>{A.TEXTOS_DOS_LINKS.semHead}</b><p>{A.TEXTOS_DOS_LINKS.semHeadTexto}</p></div>}
          </>)}
      </motion.div>
      <motion.aside className="v3-ap-carta" variants={chega} aria-label="Consulta">
        {cartao && <div className="v3-borda-luz v3-acao"><div className="v3-borda-luz-dentro v3-guia"><small>{cartao.rotulo}</small><div className="v3-guia-frase"><b className="v3-guia-num v3-num">{cartao.numero}</b><b>{cartao.titulo}</b></div><p className="v3-fl-apoio">{cartao.apoio}</p>
          {cartao.cliente && <span className="v3-fl-botoes"><button type="button" className="v3-botao" data-tipo="claro" disabled={ligando || gerando} onClick={() => void gerar(cartao.cliente!)}>{cartao.botao}</button></span>}</div></div>}
        <section className="v3-folha v3-dm-bloco"><h2>{A.nomeDoMes(mes).replace(/^./, (c) => c.toUpperCase())}<small>com o cliente</small></h2>
          <div className="v3-ap-numeros"><span><b className="v3-num">{comO.length}</b>esperando</span><span><b className="v3-num">{aprovadas}</b>aprovadas</span><span><b className="v3-num">{A.linksAtivos(clientes)}</b>{A.linksAtivos(clientes) === 1 ? 'link ativo' : 'links ativos'}</span></div></section>
        {[A.TEXTOS_DOS_LINKS.notaUm, A.TEXTOS_DOS_LINKS.notaDois].map(([t, x]) => <section key={t} className="v3-folha v3-dm-bloco"><h2>{t}</h2><p className="v3-dm-nota">{x}</p></section>)}
      </motion.aside>
    </div>
  );
}
