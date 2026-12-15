// GESTÃO › AUTOMAÇÕES: o construtor "Nova regra / Editar regra" (inventário §4.4). Monta a regra em frase, em quatro
// passos; nada roda antes de salvar. As validações, a frase e o ensaio estão em regras/automacoes.ts.
import { useCallback, useRef, useState } from 'react';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as A from '../../regras/automacoes.ts';

const ROTA = '/api/painel?area=automacoes';
type Item = { chave: string; rotulo: string };

function Marcar({ itens, marcados, aoTocar, nada = 'nada cadastrado', rotulo }: { itens: Item[]; marcados: string[]; aoTocar: (chave: string) => void; nada?: string; rotulo: string }) {
  return itens.length ? <span className="v3-fo-fichas v3-au-marcar" role="group" aria-label={rotulo}>{itens.map((x) => <button key={x.chave} type="button" className="v3-ficha" aria-pressed={marcados.includes(x.chave)} onClick={() => aoTocar(x.chave)}>{x.rotulo}</button>)}</span> : <small>{nada}</small>;
}

export function Construtor({ regra, C, aoFechar, aoSalvar }: { regra: A.Regra | null; C: A.Catalogos; aoFechar: () => void; aoSalvar: () => void }) {
  const [inicial] = useState(() => (regra ? A.rascunhoDe(regra) : A.rascunhoNovo())), [r, setR] = useState(inicial), [mais, setMais] = useState(() => A.temMais(inicial)), [teste, setTeste] = useState(''), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const perguntando = useRef(false), atual = useRef(r); atual.current = r;
  const mudar = (novo: A.Rascunho) => { setR(novo); setTeste(''); setErro(''); };
  // Fechar com alteração pergunta antes (Esc, clique fora, Cancelar e o ×).
  const fechar = useCallback(async () => { if (perguntando.current) return; if (!A.mexeu(atual.current, inicial)) return aoFechar(); perguntando.current = true; const ok = await perguntar(A.PERGUNTA_DE_DESCARTAR); perguntando.current = false; if (ok != null) aoFechar(); }, [aoFechar, inicial]);
  const g = r.gatilho, problema = A.problemaDoRascunho(r), F = A.fraseDoRascunho(r, C), cat = g.tipo === 'captacao' ? C.captacao || [] : C.status || [], oQue = g.tipo === 'captacao' ? 'captação' : 'status';
  const salvar = async () => { if (problema || indo) return; setIndo(true); setErro(''); try { await pedir(ROTA, { method: 'POST', body: JSON.stringify(A.corpoDeSalvar(r)) }); aoSalvar(); } catch (x) { setErro(A.erroDeSalvar(mensagemDe(x) || 'não foi possível gravar')); setIndo(false); } };

  return (
    <Janela titulo={regra ? 'Editar regra' : 'Nova regra'} sub={`monta em frase · nada roda antes de ${regra ? 'salvar' : 'criar'}`} aoFechar={() => void fechar()} largura={760}
      pe={<><button type="button" className="v3-botao" onClick={() => setTeste(A.ensaio(r, C))}>Testar numa peça</button><button type="button" className="v3-botao" onClick={() => void fechar()}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(problema) || indo} onClick={() => void salvar()}>{indo ? 'Salvando…' : regra ? 'Salvar alterações' : 'Criar regra'}</button></>}>
      <div className="v3-fo-form v3-au-form">
        <fieldset><legend><b>1</b> Quando isto acontecer</legend>
          <span className="v3-fo-fichas" role="radiogroup" aria-label="Tipo de gatilho">{A.TIPOS_DE_GATILHO.map(([tipo, nome]) => <button key={tipo} type="button" role="radio" className="v3-ficha" aria-checked={g.tipo === tipo} aria-pressed={g.tipo === tipo} onClick={() => mudar(A.comTipo(r, tipo))}>{nome}</button>)}</span>
          {g.tipo === 'data' ? <div><label><b>Qual data</b><select value={g.campo || 'prazo'} onChange={(e) => mudar({ ...r, gatilho: { ...g, campo: e.target.value as 'prazo' | 'veiculacao' } })}><option value="prazo">o prazo de produção</option><option value="veiculacao">a veiculação</option></select></label>
            <label><b>Momento</b><select value={String(g.dias ?? -1)} onChange={(e) => mudar({ ...r, gatilho: { ...g, dias: Number(e.target.value) } })}>{A.momentos(g.dias).map(([n, nome]) => <option key={n} value={n}>{nome}</option>)}</select></label></div>
          : <div><label><b>Virar qual {oQue}?</b><select data-foco="" value={g.para || ''} onChange={(e) => mudar({ ...r, gatilho: { ...g, para: e.target.value } })}><option value="">{cat.length ? 'escolha' : 'nada cadastrado'}</option>{cat.map((x) => <option key={x.chave} value={x.chave}>{x.rotulo}</option>)}</select></label>
            <label><b>Vindo de qual? <small>opcional</small></b><select value={g.de || ''} onChange={(e) => mudar({ ...r, gatilho: { ...g, de: e.target.value || undefined } })}><option value="">qualquer um</option>{cat.map((x) => <option key={x.chave} value={x.chave}>{x.rotulo}</option>)}</select></label></div>}
          {g.tipo === 'data' && <small>Regras por data rodam numa varredura por dia, de madrugada{g.hora ? `; a hora ${g.hora} que veio do Monday fica guardada, mas nada a usa` : ''}.</small>}</fieldset>
        <fieldset><legend><b>2</b> Só se… <small>opcional</small></legend>
          {A.CONDICOES.filter((c) => !c.mais || mais).map((c) => <p key={c.campo} className="v3-au-cond"><span><b>{c.rotulo}</b> <small>{A.resumoDaCondicao(r, c.campo, C, c.vazio)}</small></span><Marcar rotulo={c.rotulo} itens={C[c.catalogo] || []} marcados={r.condicao?.[c.campo] || []} aoTocar={(k) => mudar(A.comCondicao(r, c.campo, k))} /></p>)}
          {mais && (r.condicao?.board_em || []).length > 0 && <p className="v3-au-cond"><span><b>A peça for do quadro</b> <small>{r.condicao!.board_em!.join(' ou ')} (veio do Monday)</small></span><button type="button" className="v3-dm-link" onClick={() => mudar(A.comCondicao(r, 'board_em', null))}>tirar esta condição</button></p>}
          {!mais && <button type="button" className="v3-dm-link" onClick={() => setMais(true)}>mais condições: formato só ou fora, captação, status</button>}</fieldset>
        <fieldset><legend><b>3</b> Faça isto</legend>
          {!r.acoes.length && <small>Nenhuma ação ainda. Escolha a primeira abaixo.</small>}
          {r.acoes.map((a, i) => { const m = A.modeloDe(a), itens = m.catalogo ? C[m.catalogo] || [] : []; return (<p key={`${a.tipo}:${a.modo || ''}`} className="v3-au-cond"><span><b>{m.rotulo}</b> <button type="button" className="v3-dm-link" aria-label={`Tirar: ${m.rotulo}`} onClick={() => mudar(A.semAcao(r, i))}>tirar</button></span>
            {a.tipo === 'responsaveis' ? <Marcar rotulo="Quem" itens={itens} marcados={a.pessoas || []} nada="ninguém cadastrado" aoTocar={(k) => mudar(A.comPessoa(r, i, k))} />
            : a.tipo === 'update' || a.tipo === 'notificar' ? <textarea rows={2} maxLength={500} aria-label={m.rotulo} placeholder={m.dica} value={a.texto || ''} onChange={(e) => mudar(A.comAcao(r, i, { texto: e.target.value }))} />
            : <select aria-label={m.rotulo} value={a.para || ''} onChange={(e) => mudar(A.comAcao(r, i, { para: e.target.value }))}><option value="">{itens.length ? 'escolha para onde' : 'nada cadastrado'}</option>{itens.map((x) => <option key={x.chave} value={x.chave}>{x.rotulo}</option>)}</select>}</p>); })}
          <span className="v3-fo-fichas v3-au-marcar" aria-label="Somar uma ação">{A.ACOES_DISPONIVEIS.map((m, i) => A.podeSomar(r, i) && <button key={m.rotulo} type="button" className="v3-ficha" onClick={() => mudar(A.somarAcao(r, i))}>+ {m.rotulo}</button>)}</span></fieldset>
        <fieldset><legend><b>4</b> Como ela vai se chamar</legend>
          <label><b>Nome</b><input type="text" maxLength={120} placeholder="Ex.: agendou, vai ao Danilo" value={r.nome} onChange={(e) => mudar({ ...r, nome: e.target.value })} /></label>
          <div><label><b>Ordem <small>menor roda primeiro</small></b><input type="number" min={1} max={999} value={r.ordem} onChange={(e) => mudar({ ...r, ordem: e.target.value === '' ? '' : Number(e.target.value) })} /></label>
            <label><b>Ligada</b><select value={r.ativa ? 's' : 'n'} onChange={(e) => mudar({ ...r, ativa: e.target.value === 's' })}><option value="s">sim, vale assim que {regra ? 'salvar' : 'criar'}</option><option value="n">não, fica desligada</option></select></label></div></fieldset>
        <div className="v3-au-frase" aria-live="polite"><small>A regra vai ficar assim</small><p>{F ? <>Quando <b>{F.quando}</b>{F.meio}<b>{F.primeira}</b>{F.resto}</> : 'Escolha o gatilho e pelo menos uma ação para ver a frase.'}</p>{problema && <em>{problema}</em>}{teste && <p role="status">{teste}</p>}</div>
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
      </div>
    </Janela>
  );
}
