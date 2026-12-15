// DECORAR A MINHA SALA: o painel. Mexer nas peças dentro do 3D é do motor do quarto (iniciarEdicao: arrastar, R gira,
// Delete guarda, setas empurram, G liga a grade); aqui ficam o inventário, o piso e a parede, o desfazer e o salvar.
// Textos e contas em regras/decorar.ts. Nada vale até salvar.
import { useEffect, useRef, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { ErroApi, pedir } from '../../dados/api';
import { lerFisica } from '../../dados/moveis';
import { perguntar } from '../../pecas/Confirmar';
import * as D from '../../regras/decorar.ts';
import * as Q from '../../regras/quarto.ts';
import type { Cena } from './Quarto';

export type Salva = { itens: Q.Item[]; versao: number; decoracao: D.Decoracao };
type Props = { cena: Cena; zona: string; nome: string; inicial: Salva; economia: D.Economia | null | undefined; essenciais: string[]; outroAndar: Q.Item[]; aoSalvar: (s: Salva) => void; aoSair: () => void };
type Modulos = { nome: (classe: string) => string; por: (itens: Q.Item[], classe: string, parede: boolean) => Q.Item[]; fisica: Q.Fisica };

export default function Decorar({ cena, zona, nome, inicial, economia, essenciais, outroAndar, aoSalvar, aoSair }: Props) {
  const [r, setR] = useState(() => D.abrirRascunho({ itens: inicial.itens, decoracao: inicial.decoracao })), [versao, setVersao] = useState(inicial.versao), [aba, setAba] = useState<'itens' | 'piso' | 'parede'>('itens'), [sel, setSel] = useState<number | null>(null), [naMao, setNaMao] = useState<string | null>(null), [aviso, setAviso] = useState(''), [erro, setErro] = useState(''), [salvando, setSalvando] = useState(false), [M, setM] = useState<Modulos | null>(null), [falhou, setFalhou] = useState('');
  const vivo = useRef({ r, M, salvando }); vivo.current = { r, M, salvando };
  const aplicar = (f: D.Foto) => { cena.definirItens(f.itens.map((i) => [...i] as Q.Item)); cena.definirAcabamento(zona, Q.acabamentoDaSala(zona, f.decoracao as Q.Acabamento)); };
  const sair = async () => { const s = vivo.current; if (s.salvando) return; if (D.mudou(s.r)) { if ((await perguntar(D.PERGUNTA_DE_SAIR)) == null) return; aplicar(JSON.parse(s.r.inicial) as D.Foto); } aoSair(); };

  // Liga a edição no 3D depois de ler a ficha dos móveis e os nomes; desliga ao sair.
  useEffect(() => { let ok = true; void Promise.all([lerFisica(), import('../../../../mundo/mundo-3d.mjs'), import('../../../../mundo/sala.mjs')]).then(([fisica, m3, sl]) => { if (!ok) return;
      const mod: Modulos = { fisica, nome: (c) => { try { return m3.pecaDaClasse(c)?.nome || c; } catch { return c; } }, por: (itens, classe, parede) => sl.porItem(itens, classe, parede ? 3 : Math.floor(Q.LADO / 2), parede ? 0 : Math.floor(Q.LADO / 2), 4, { parede }) as Q.Item[] }; setM(mod);
      const ligou = cena.iniciarEdicao({ sala: zona, itens: D.agora(vivo.current.r).itens.map((i) => [...i]),
        aoMudar: (itens: Q.Item[], info?: { tipo?: string; classe?: string; item?: Q.Item }) => { setErro(''); setR((x) => D.registrar(x, { itens, decoracao: D.agora(x).decoracao })); const c = info?.classe || info?.item?.[0]; setAviso(c ? D.avisoDaMudanca(info?.tipo, mod.nome(c)) : ''); },
        aoSelecionar: (i: number | null) => setSel(i), aoSegurar: (c: string | null) => setNaMao(c), aoAviso: (t: string) => setAviso(t), aoSair: () => void sair(),
        tipoDeParede: (c: string) => D.tipoDeParede(c, fisica), lugarParede: (x: number, y: number, fx: number, fy: number) => D.lugarParede(x, y, fx, fy, Q.LADO, Q.LADO) });
      if (!ligou) setFalhou('Esta sala não abriu para decorar. Saia e entre de novo.'); }, () => { if (ok) setFalhou('Não foi possível ler o inventário.'); });
    return () => { ok = false; try { cena.pararEdicao(); } catch { /* a cena já fechou */ } }; }, [cena, zona]); // eslint-disable-line react-hooks/exhaustive-deps
  // MS-14: fechar a aba com mudança pede confirmação do navegador.
  const sujo = D.mudou(r); useEffect(() => { if (!sujo) return; const f = (e: BeforeUnloadEvent) => { e.preventDefault(); }; addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [sujo]);

  const ir = (novo: D.Rascunho, texto: string) => { if (novo === r) return; setR(novo); aplicar(D.agora(novo)); setAviso(texto); setErro(''); };
  const salvar = async () => { if (salvando || !D.mudou(r)) return; setSalvando(true); setErro(''); const f = D.agora(r);
    try { const resp = await pedir<{ versao: number; itens?: Q.Item[] }>('/api/painel?area=escritorio&acao=mapa', { method: 'POST', body: JSON.stringify(D.corpoDeSalvar(zona, f, versao)) }); const itens = resp.itens || f.itens; setVersao(resp.versao); setR(D.abrirRascunho({ itens, decoracao: f.decoracao })); aoSalvar({ itens, versao: resp.versao, decoracao: f.decoracao }); avisar(`Mudanças salvas em ${nome}.`, { ms: 5000 }); setAviso(''); }
    catch (x) { setErro(D.erroDeSalvar(x instanceof ErroApi ? x.status : undefined, mensagemDe(x))); } finally { setSalvando(false); } };
  const acoes = useRef({ salvar, ir }); acoes.current = { salvar, ir };
  // Ctrl+Z desfaz, Ctrl+Y ou Ctrl+Shift+Z refaz, Ctrl+S salva.
  useEffect(() => { const f = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || document.querySelector('[role=alertdialog]')) return; const k = e.key.toLowerCase(), x = vivo.current.r; if (k === 's') { e.preventDefault(); void acoes.current.salvar(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); acoes.current.ir(D.refazer(x), 'Refeito.'); } else if (k === 'z') { e.preventDefault(); acoes.current.ir(D.desfazer(x), 'Desfeito.'); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);

  const f = D.agora(r), nomeDe = M?.nome || ((c: string) => c), G = D.guardados(economia, essenciais, f.itens, outroAndar, nomeDe), S = D.naSala(f.itens, nomeDe), item = sel != null ? f.itens[sel] : null, tipoSel = item && M ? D.tipoDeParede(item[0], M.fisica) : '';
  const pegar = (classe: string, livres: number) => { if (naMao === classe) { cena.segurar(null); return; } if (!livres) { setAviso(D.SEM_UNIDADE); return; } cena.segurar(classe); setAviso(D.avisoDeSegurar(M ? D.tipoDeParede(classe, M.fisica) : '')); };
  // MS-11: dá para pôr sem mouse: a peça vai para o meio da sala (ou para a parede do fundo) e depois as setas ajustam.
  const porNoMeio = () => { if (!naMao || !M) return; const parede = D.tipoDeParede(naMao, M.fisica) === 'parede', itens = M.por(f.itens, naMao, parede), novo = D.registrar(r, { itens, decoracao: f.decoracao }); cena.segurar(null); ir(novo, `${M.nome(naMao)} na sala. Selecione e use as setas para ajustar; R gira.`); cena.selecionar(itens.length - 1); };
  const acabar = (d: D.Decoracao, texto: string) => ir(D.registrar(r, { itens: f.itens, decoracao: d }), texto);

  return (<section className="v3-folha v3-cq-bloco v3-ge-bloco v3-sl-decorar" aria-label={`Decorar ${nome}`}><header><h2>Decorar · {nome}</h2><small role="status">{D.estado(r, salvando)}</small></header>
    {falhou ? <p className="v3-aj-erro" role="alert"><b>A decoração não abriu.</b> {falhou}</p> : !M ? <p className="v3-cq-estado" role="status">Abrindo o inventário…</p> : <>
      <p className="v3-cl-apoio">{D.DICA}</p>
      <span className="v3-seg" role="radiogroup" aria-label="O que decorar">{([['itens', `Meus itens · ${G.length}`], ['piso', 'Piso'], ['parede', 'Parede']] as const).map(([id, n]) => <button key={id} type="button" role="radio" aria-checked={aba === id} aria-selected={aba === id} onClick={() => setAba(id)}>{aba === id && <span className="v3-seg-marca" />}<span>{n}</span></button>)}</span>
      <div className="v3-sl-barra">{naMao ? <><b>Na mão</b><span>{nomeDe(naMao)} · clique no chão da sala para pôr · R gira · Esc larga</span><button type="button" className="v3-botao" onClick={porNoMeio}>Pôr no meio da sala</button><button type="button" className="v3-botao" onClick={() => cena.segurar(null)}>Largar</button></>
        : item ? <><b>Selecionada</b><span>{tipoSel === 'imagem' ? 'Imagem da equipe: fica onde está' : `${nomeDe(item[0])}${tipoSel === 'parede' ? ' · peça de parede: arraste para outro trecho' : ' · setas empurram um ladrilho'}`}</span><button type="button" className="v3-botao" disabled={Boolean(tipoSel)} onClick={() => cena.girar()}>Girar</button><button type="button" className="v3-botao" onClick={() => cena.guardar()}>Guardar</button></>
        : <span>Arraste um móvel para mudar de lugar · R gira · Delete guarda · G liga a grade</span>}</div>
      {aba === 'itens' && <>
        <h3 className="v3-ag-secao">Guardados <small>o que você tem e ainda não está na sala</small></h3>
        {!G.length ? <p className="v3-cq-estado"><b>{D.vazioDosGuardados(economia)[0]}.</b> {D.vazioDosGuardados(economia)[1]} <button type="button" className="v3-dm-link" onClick={() => irPara('loja')}>Abrir a Loja</button></p> : <div className="v3-sl-pecas">{G.map((g) => <button key={g.classe} type="button" className="v3-ficha" aria-pressed={naMao === g.classe} aria-disabled={!g.livres} title={g.livres ? `Pegar ${g.nome}` : D.SEM_UNIDADE} onClick={() => pegar(g.classe, g.livres)}><b>{g.nome}</b><small>{g.rotulo}</small></button>)}</div>}
        <h3 className="v3-ag-secao">Na sala <small>{S.length}</small></h3>
        {!S.length ? <p className="v3-cq-estado">A sala está vazia. Escolha um móvel guardado e clique no chão.</p> : <div className="v3-sl-pecas">{S.map((x) => <button key={x.i} type="button" className="v3-ficha" aria-pressed={sel === x.i} onClick={() => cena.selecionar(sel === x.i ? null : x.i)}>{x.nome}</button>)}</div>}</>}
      {aba === 'piso' && <><p className="v3-cl-apoio">{D.NOTA_DO_PISO}</p><div className="v3-tk-cores" role="group" aria-label="Piso da sala">{D.PISOS.map(([id, n]) => <button key={id || 'padrao'} type="button" className="v3-ficha" aria-pressed={(f.decoracao.sala_piso || '') === id} onClick={() => acabar(D.comPiso(f.decoracao, id), `Piso: ${n}. Salve para ficar.`)}><i style={{ background: D.corDoPiso(id) || 'transparent' }} aria-hidden="true" />{n}</button>)}</div></>}
      {aba === 'parede' && <><p className="v3-cl-apoio">{D.NOTA_DA_PAREDE}</p><div className="v3-tk-cores" role="group" aria-label="Cor da parede">{D.PAREDES.map(([c, n]) => <button key={c || 'padrao'} type="button" className="v3-ficha" aria-pressed={(f.decoracao.sala_parede || '') === c} onClick={() => acabar(D.comParede(f.decoracao, c), `Parede: ${n}. Salve para ficar.`)}><i style={{ background: c || 'transparent' }} aria-hidden="true" />{n}</button>)}</div></>}
      {aviso && <p className="v3-cl-apoio" role="status" aria-live="polite">{aviso}</p>}</>}
    {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
    <p className="v3-fo-pe"><button type="button" className="v3-botao" disabled={r.passos.length < 2 || salvando} title="Desfazer (Ctrl+Z)" onClick={() => ir(D.desfazer(r), 'Desfeito.')}>Desfazer</button><button type="button" className="v3-botao" disabled={!r.futuro.length || salvando} title="Refazer (Ctrl+Y)" onClick={() => ir(D.refazer(r), 'Refeito.')}>Refazer</button><button type="button" className="v3-botao" disabled={salvando} title="Sair (Esc)" onClick={() => void sair()}>Sair</button><button type="button" className="v3-botao" data-tipo="claro" disabled={salvando || !sujo} title={sujo ? 'Salvar (Ctrl+S)' : 'Nada para salvar'} onClick={() => void salvar()}>{salvando ? 'Salvando…' : 'Salvar a sala'}</button></p>
  </section>);
}
