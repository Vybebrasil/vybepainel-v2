// O RELATÓRIO DO MÊS DO CLIENTE (inventário v3/inventario/relatorios.md §5.3): as entregas do mês (conta oficial), o
// que o head escreve (fica guardado neste aparelho, por cliente e mês) e o documento para imprimir ou salvar em PDF.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useConsulta } from '../dados/api';
import { usePecas } from '../dados/pecas';
import { useHoje } from '../dados/relogio';
import { Janela } from '../pecas/Janela';
import * as R from '../regras/relatorioDoMes.ts';
import { fecharRelatorioDoMes } from './relatorioDoMesEstado';

const ler = (chave: string) => { try { return R.lerRascunho(localStorage.getItem(chave)); } catch { return {}; } };
export function RelatorioDoMes({ cliente, mesPedido }: { cliente: string; mesPedido: string }) {
  const hoje = useHoje(), P = usePecas(), padrao = R.mesPadrao(hoje), [mes, setMes] = useState(mesPedido || padrao), chave = R.chaveDoRascunho(cliente, mes);
  const [rascunho, setRascunho] = useState<R.Rascunho>(() => ler(chave)), [vendo, setVendo] = useState(false), folha = useRef<HTMLIFrameElement>(null), [semGuardar, setSemGuardar] = useState(false);
  useEffect(() => { setRascunho(ler(chave)); }, [chave]);
  const objetivos = useConsulta<{ objetivos?: Record<string, string> }>('/api/painel?area=conteudo_modulo&acao=objetivos', { validade: 5 * 60_000 }).dados?.objetivos;
  const r = useMemo(() => R.resumo(P.pecas, cliente, mes, hoje, objetivos), [P.pecas, cliente, mes, hoje, objetivos]), F = useMemo(() => R.folha(r), [r]);
  const escrever = (campo: string, valor: string) => { const novo = { ...rascunho, [campo]: valor }; setRascunho(novo);
    try { const t = R.paraGuardar(novo); if (t) localStorage.setItem(chave, t); else localStorage.removeItem(chave); setSemGuardar(false); } catch { setSemGuardar(true); } };
  const imprimir = () => { const w = folha.current?.contentWindow; if (w) { w.focus(); w.print(); } };
  return (<Janela titulo={`Relatório do mês · ${cliente}`} sub={`${R.nomeDoMes(mes)}${!mesPedido && mes === padrao && mes !== hoje.slice(0, 7) ? ' · até o dia 10 abre o mês passado' : ''}`} largura={vendo ? 980 : 760} aoFechar={fecharRelatorioDoMes}
    pe={vendo ? <><button type="button" className="v3-botao" onClick={() => setVendo(false)}>Voltar a escrever</button><button type="button" className="v3-botao" data-tipo="claro" data-foco onClick={imprimir}>Imprimir ou salvar PDF</button></> : <><button type="button" className="v3-botao" onClick={fecharRelatorioDoMes}>Fechar</button><button type="button" className="v3-botao" data-tipo="claro" data-foco disabled={!P.pronto} onClick={() => setVendo(true)}>{P.pronto ? 'Ver o documento' : 'Lendo as peças…'}</button></>}>
    {vendo ? <iframe ref={folha} className="v3-rel-folha" title={`Relatório de ${cliente}, ${R.nomeDoMes(mes)}: o documento`} srcDoc={R.documento(r, cliente, rascunho, hoje)} sandbox="allow-same-origin allow-modals" /> : <div className="v3-rm">
      <div className="v3-rm-mes" role="group" aria-label="Mês do relatório"><button type="button" className="v3-botao" aria-label="Mês anterior" onClick={() => setMes(R.outroMes(mes, -1))}>‹</button><input type="month" aria-label="Mês" value={mes} onChange={(e) => { if (/^\d{4}-\d{2}$/.test(e.target.value)) setMes(e.target.value); }} /><button type="button" className="v3-botao" aria-label="Mês seguinte" onClick={() => setMes(R.outroMes(mes, 1))}>›</button></div>
      <section aria-label="Entregas do mês"><h3>Entregas do mês</h3><div className="v3-rm-nums">{F.numeros.map((n) => <p key={n.rotulo}><b>{n.valor}</b><span>{n.rotulo}</span></p>)}</div>{F.notaDoPrazo && <p className="v3-cl-apoio">{F.notaDoPrazo}</p>}
        {F.formatos.length > 0 && <table className="v3-rm-tabela"><thead><tr><th>Formato</th><th>Peças</th><th>Entregues</th></tr></thead><tbody>{F.formatos.map((l) => <tr key={l[0]}>{l.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody></table>}</section>
      {F.equilibrio && <section aria-label="Equilíbrio do conteúdo"><h3>Equilíbrio do conteúdo</h3><div className="v3-rm-barra" aria-hidden="true">{F.equilibrio.itens.map((i) => <i key={i.texto} style={{ width: `${i.pct}%`, background: i.cor }} />)}</div><p className="v3-cl-apoio">{F.equilibrio.itens.map((i) => i.texto).join(' · ')}{F.equilibrio.semObjetivo ? ` · ${F.equilibrio.semObjetivo}` : ''}</p></section>}
      <section aria-label="Anúncios"><h3>Anúncios</h3><p className="v3-cl-apoio">Opcional: cole os números do mês do VybeHub ou do Gerenciador de Anúncios. Campo em branco não sai no documento.</p><div className="v3-rm-campos">{R.ANUNCIOS.map(([k, n]) => <label key={k}><b>{n}</b><input type="text" maxLength={40} value={rascunho[k] || ''} onChange={(e) => escrever(k, e.target.value)} /></label>)}</div></section>
      {R.TEXTOS.map(([k, t, dica]) => <section key={k} aria-label={t}><h3>{t}</h3><textarea rows={3} maxLength={4000} aria-label={t} placeholder={dica} value={rascunho[k] || ''} onChange={(e) => escrever(k, e.target.value)} /></section>)}
      <p className="v3-cl-apoio" role={semGuardar ? 'alert' : undefined}>{semGuardar ? 'Este navegador não deixou guardar o que você escreveu: salve o PDF antes de fechar.' : 'O que você escreve fica guardado só neste aparelho, para este cliente e este mês.'}</p>
      <section aria-label="Peças do mês"><h3>Peças do mês</h3>{F.vazio ? <p className="v3-cq-estado" role="status">{F.vazio}</p> : <table className="v3-rm-tabela"><thead><tr><th>Data</th><th>Peça</th><th>Formato</th>{F.comObjetivo && <th>Objetivo</th>}<th>Situação</th></tr></thead><tbody>{F.pecas.map((p) => <tr key={p.id}><td>{p.data}</td><td>{p.nome}</td><td>{p.formato}</td>{F.comObjetivo && <td>{p.objetivo}</td>}<td>{p.situacao}</td></tr>)}</tbody></table>}</section>
    </div>}
  </Janela>);
}
