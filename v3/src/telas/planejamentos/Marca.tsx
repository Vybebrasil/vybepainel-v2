// A MARCA DO CLIENTE (pljIdentidadeHtml, vybe-planejamentos.js:705; inventário planejamentos.md §5.5 e §6.8): o logo
// que entra na capa do documento (endereço https ou um dos logos achados no Drive), o tom de voz que o agente segue e
// "este cliente não aprova o planejamento". Só o head do cliente e quem administra mudam.
import { useState } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import * as P from '../../regras/planejamentos.ts';

const ROTA = '/api/painel?area=planejamentos';
type LogoDoDrive = { id: string; nome?: string; miniatura?: string };

export function Marca({ d, aoSalvar }: { d: P.Detalhe; aoSalvar: (voltar: boolean) => void }) {
  const i = (d.identidade || {}) as P.Identidade;
  const [logo, setLogo] = useState(i.logo || ''), [tom, setTom] = useState(i.tom || ''), [naoAprova, setNaoAprova] = useState(i.nao_aprova === true), [ocupado, setOcupado] = useState(false), [quebrou, setQuebrou] = useState('');
  const logos = useConsulta<{ logos?: LogoDoDrive[]; aviso?: string }>(`${ROTA}&acao=logos&cliente_id=${encodeURIComponent(d.cliente_id)}`, { validade: 5 * 60_000 });
  async function gravar(corpo: ReturnType<typeof P.corpoDaMarca>, aviso: string, voltar: boolean) {
    setOcupado(true);
    try { await pedir(`${ROTA}&acao=identidade`, { method: 'POST', body: JSON.stringify(corpo) }); avisar(aviso, { ms: 5000 }); aoSalvar(voltar); }
    catch (e) { avisar(mensagemDe(e), { tipo: 'erro', ms: 7000 }); } finally { setOcupado(false); }
  }
  const previa = P.logoValido(logo) ? logo : !logo && i.logo_drive ? `/api/painel?area=logo&c=${encodeURIComponent(d.cliente_id)}&v=${encodeURIComponent(i.logo_drive)}` : '';
  return (
    <div className="v3-mc">
      <p className="v3-dm-nota">{P.TEXTOS_DA_MARCA.intro}</p>
      <label className="v3-campo-f">Logo do cliente (endereço https da imagem)<input type="url" value={logo} placeholder="https://…/logo.png" onChange={(e) => { setLogo(e.target.value); setQuebrou(''); }} /></label>
      <div className="v3-mc-previa">{previa && quebrou !== previa ? <img src={previa} alt="Logo do cliente" onError={() => setQuebrou(previa)} /> : <small>{previa ? P.TEXTOS_DA_MARCA.naoAbriu : P.TEXTOS_DA_MARCA.semLogo}</small>}</div>
      <div className="v3-mc-drive">
        {logos.erro && !logos.dados ? <small>Não deu para procurar no Drive: {logos.erro.message}</small> : !logos.dados ? <small>Procurando os logos no Drive…</small>
          : logos.dados.logos?.length ? <><span>Logos no Drive (clique para usar):</span><div>{logos.dados.logos.map((l) => <button key={l.id} type="button" title={l.nome} aria-label={`Usar o logo ${l.nome || l.id}`} aria-pressed={l.id === i.logo_drive} disabled={ocupado} onClick={() => void gravar(P.corpoDaMarca(d, { logo: '', logo_drive: l.id, tom, nao_aprova: i.nao_aprova === true }), P.TEXTOS_DA_MARCA.logoEscolhido, false)}>{l.miniatura ? <img src={l.miniatura} alt="" /> : <small>{l.nome || 'logo'}</small>}</button>)}</div></>
          : <small>{logos.dados.aviso || P.TEXTOS_DA_MARCA.semLogosNoDrive}</small>}
      </div>
      <label className="v3-campo-f">Tom de voz (para o agente)<textarea rows={3} maxLength={400} value={tom} onChange={(e) => setTom(e.target.value)} /></label>
      <label className="v3-pl-caixa v3-mc-caixa"><input type="checkbox" checked={naoAprova} onChange={(e) => setNaoAprova(e.target.checked)} /><span><b>Este cliente não aprova o planejamento</b><small>{P.TEXTOS_DA_MARCA.naoAprova}</small></span></label>
      <span className="v3-mc-pe"><button type="button" className="v3-botao" data-tipo="acao" disabled={ocupado} onClick={() => void gravar(P.corpoDaMarca(d, { logo, logo_drive: logo ? '' : i.logo_drive || '', tom, nao_aprova: naoAprova }), P.TEXTOS_DA_MARCA.salvo, true)}>{ocupado ? 'Salvando…' : 'Salvar marca'}</button></span>
    </div>
  );
}
