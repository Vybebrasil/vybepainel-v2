// SEU PERSONAGEM: a janela que monta o boneco do Habbo (rosto, cabelo, roupa, skins, objeto na mão e visuais guardados).
// Contas em regras/personagem.ts; preço, compra e o que se pode salvar são do servidor.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { lerFiguras } from '../../dados/figuras';
import { Boneco } from '../../pecas/Boneco';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as P from '../../regras/personagem.ts';
import { atualizarMeuPersonagem } from '../../voz/motor';
import './personagem.css';

const ROTA = '/api/painel?area=escritorio';
type Perfil = Record<string, unknown> & { figura?: string; mao?: string; looks?: P.Look[] };
type Entrada = { eu?: string | number; equipe?: { id: string | number; perfil?: Perfil }[]; economia?: { saldo?: number } };
const meuPerfil = (e: Entrada | null | undefined) => e?.equipe?.find((p) => String(p.id) === String(e.eu))?.perfil;

export default function Personagem({ aoFechar }: { aoFechar: () => void }) {
  const ent = useConsulta<Entrada>(`${ROTA}&acao=entrada`, { validade: 0 }), rou = useConsulta<NonNullable<P.Roupas>>(`${ROTA}&acao=roupas`, { validade: 0 });
  const [cat, setCat] = useState<P.Catalogo | null>(null), [erroCat, setErroCat] = useState(''), [f, setF] = useState<P.Figura | null>(null), [mao, setMao] = useState(''), [salvo, setSalvo] = useState<{ figura: string; mao: string } | null>(null), [looks, setLooks] = useState<P.Look[]>([]);
  const [grupo, setGrupo] = useState<P.Grupo>('cabeca'), [t, setT] = useState('hr'), [mostra, setMostra] = useState(P.POR_VEZ), [soLivres, setSoLivres] = useState(false), [todasCores, setTodasCores] = useState(false), [vira, setVira] = useState(2), [saldo, setSaldo] = useState<number | null>(null), [indo, setIndo] = useState('');
  const chaves = useRef(new Map<string, string>());
  const lerCatalogo = useCallback(() => { setErroCat(''); lerFiguras().then(setCat, (x) => setErroCat(mensagemDe(x) || 'o servidor não respondeu')); }, []);
  useEffect(lerCatalogo, [lerCatalogo]);
  const perfil = meuPerfil(ent.dados), r = rou.dados;
  // Abre com o que a pessoa já usa, uma vez: leituras seguintes não desfazem o que ela está montando.
  useEffect(() => { if (f || !cat || !perfil) return; const de = P.aparencia(perfil); setF(P.lerFigura(cat, de)); setMao(perfil.mao || ''); setLooks(perfil.looks || []); setSalvo({ figura: de, mao: perfil.mao || '' }); }, [cat, perfil, f]);
  const figura = cat && f ? P.escreverFigura(cat, f) : '', pode = useMemo(() => P.livre(r, salvo?.figura || ''), [r, salvo?.figura]), falta = useMemo(() => (f ? P.faltam(f, r, pode) : []), [f, r, pode]), total = falta.reduce((s, x) => s + x.preco, 0), tenho = saldo ?? ent.dados?.economia?.saldo ?? 0;
  const mudou = Boolean(cat && f && salvo && (figura !== P.escreverFigura(cat, P.lerFigura(cat, salvo.figura)) || mao !== salvo.mao));
  const vivo = useRef({ mudou, indo, aoFechar }); vivo.current = { mudou, indo, aoFechar };
  const fechar = useCallback(() => { void (async () => { const a = vivo.current; if (a.indo) return; if (a.mudou && (await perguntar({ titulo: 'Sair sem salvar?', texto: 'O visual que você montou não foi salvo e se perde.', confirmar: 'Sair sem salvar', perigo: true })) == null) return; vivo.current.aoFechar(); })(); }, []);

  // O perfil é gravado inteiro: lê o de agora antes, para não desfazer a sala nem os visuais guardados.
  const gravar = async (muda: { figura?: string; mao?: string; looks?: P.Look[] }) => { const lido = meuPerfil(await pedir<Entrada>(`${ROTA}&acao=entrada`)); if (!lido) throw new Error('Não achei o seu perfil no escritório.'); return (await pedir<{ perfil: Perfil }>(`${ROTA}&acao=perfil`, { method: 'POST', body: JSON.stringify(P.corpoDoPerfil(lido, muda)) })).perfil; };
  // A chave do pedido vale até dar certo: repetir depois de uma falha de rede não cobra duas vezes.
  const pagar = async (id: string, acao: string, corpo: (chave: string) => object) => { const chave = chaves.current.get(id) || crypto.randomUUID(); chaves.current.set(id, chave);
    try { const x = await pedir<{ economia?: { saldo?: number } }>(`${ROTA}&acao=${acao}`, { method: 'POST', body: JSON.stringify(corpo(chave)) }); chaves.current.delete(id); if (x.economia?.saldo != null) setSaldo(x.economia.saldo); }
    catch (x) { if (!/fetch|rede|network/i.test(mensagemDe(x) || '')) chaves.current.delete(id); throw x; } };
  const fazer = async (qual: string, f2: () => Promise<void>) => { if (indo) return; setIndo(qual); try { await f2(); } catch (x) { avisar(mensagemDe(x) || 'Não foi possível concluir agora.', { tipo: 'erro', ms: 8000 }); rou.recarregar(); } finally { setIndo(''); } };
  const salvar = async () => { if (!cat || !f || indo) return; const kit = P.kitDasFaltas(cat, r, f, falta.map((x) => x.classe)), custo = kit ? P.contaDoKit(kit, f.g).preco : total;
    if (falta.length && (await perguntar(P.perguntaDeComprar(falta.length, custo, tenho))) == null) return;
    await fazer('salvar', async () => {
      if (kit) await pagar(`kit:${kit.chave}:${f.g}`, 'comprar-kit', (chave) => ({ kit: kit.chave, chave, corpo: f.g }));
      else for (const x of falta) await pagar(x.classe, 'comprar', (chave) => ({ classe: x.classe, chave, quantidade: 1, precoEsperado: x.preco }));
      const p = await gravar({ figura, mao }); setSalvo({ figura: p.figura || figura, mao: p.mao || '' }); atualizarMeuPersonagem(); avisar('Personagem salvo.', { ms: 4000 }); vivo.current.aoFechar(); }); };
  const comprarKit = async (k: P.Kit) => { if (!cat || !f || indo) return; const c = P.contaDoKit(k, f.g); if ((await perguntar(P.perguntaDeComprar(c.faltam, c.preco, tenho))) == null) return;
    await fazer(k.chave, async () => { await pagar(`kit:${k.chave}:${f.g}`, 'comprar-kit', (chave) => ({ kit: k.chave, chave, corpo: f.g })); setF(P.comKit(cat, f, k)); rou.recarregar(); avisar(`${k.nome} é sua. Salve o personagem para vestir.`, { ms: 6000 }); }); };
  const mudarLooks = (l: P.Look[], ok: string) => fazer('looks', async () => { setLooks((await gravar({ looks: l })).looks || l); avisar(ok, { ms: 4000 }); });

  const erro = erroCat || (ent.erro && !ent.dados ? mensagemDe(ent.erro) || 'o escritório não respondeu' : rou.erro && !r ? mensagemDe(rou.erro) || 'os preços não carregaram' : ent.dados && !perfil ? 'o seu perfil do escritório não foi encontrado' : '');
  const pronto = Boolean(cat && f && r), tipos = P.TIPOS.filter((x) => x.grupo === grupo), tipo = tipos.find((x) => x.t === t) || tipos[0];
  const lista = useMemo(() => (cat && f && tipo ? P.pecasDoTipo(cat, tipo.t, f.g, pode, soLivres) : []), [cat, f, tipo, pode, soLivres]), veste = tipo && f ? f.partes[tipo.t] : undefined, cores = cat && tipo ? P.paleta(cat, tipo.t) : [];
  const abrirGrupo = (g: P.Grupo) => { setGrupo(g); setT(g === 'cabeca' ? 'hr' : P.TIPOS.find((x) => x.grupo === g)?.t || ''); setMostra(P.POR_VEZ); setTodasCores(false); };
  const cartao = (tt: string, id: number) => { const x = P.TIPOS.find((y) => y.t === tt)!, classe = P.classeDe(tt, id), livre = pode(classe), usa = f!.partes[tt]?.id === id;
    return <button key={classe} type="button" className="v3-sp-peca" data-parte={tt} data-cabeca={x.cabeca || undefined} aria-pressed={usa} aria-label={`${P.nomeDaPeca(classe)}${livre ? '' : `, ${P.preco(r, classe)} VybeCoins`}`} onClick={() => setF(P.vestir(cat!, f!, tt, id))}><Boneco url={P.imagem(P.escreverFigura(cat!, P.vestir(cat!, f!, tt, id)), { cabeca: x.cabeca })} />{!livre && <small className="v3-num">{P.preco(r, classe)}</small>}</button>; };

  return (<Janela titulo="Seu personagem" sub="é ele que aparece na sua sala e nas salas do time" largura={940} aoFechar={fechar} pe={<>
    <small role="status">{!pronto ? '' : falta.length ? `${falta.length === 1 ? '1 peça para comprar' : `${falta.length} peças para comprar`}: ${total} VybeCoins. Você tem ${tenho}.` : mudou ? 'Mudanças ainda não salvas.' : 'Está igual ao que está salvo.'}</small>
    {pronto && falta.length > 0 && <button type="button" className="v3-botao" disabled={Boolean(indo)} onClick={() => setF(P.semFaltas(cat!, f!, r, salvo?.figura || ''))}>Tirar o que é pago</button>}
    <button type="button" className="v3-botao" data-tipo="claro" disabled={!pronto || !mudou || Boolean(indo) || total > tenho && !(cat && f && P.kitDasFaltas(cat, r, f, falta.map((x) => x.classe)))} onClick={() => void salvar()}>{indo === 'salvar' ? 'Salvando…' : falta.length ? 'Comprar e salvar' : 'Salvar personagem'}</button></>}>
    {erro ? <p className="v3-cq-estado" role="alert">Não deu para abrir o personagem: {erro}. <button type="button" className="v3-dm-link" onClick={() => { lerCatalogo(); ent.recarregar(); rou.recarregar(); }}>Tentar de novo</button></p> : !pronto ? <p className="v3-cq-estado" role="status">Abrindo o guarda-roupa…</p> : <div className="v3-sp">
      <section className="v3-sp-palco" aria-label="Como está ficando"><div className="v3-sp-boneco"><Boneco preguica={false} alt="Seu personagem" url={P.imagem(figura, { direcao: vira, tamanho: 'l', mao })} /></div>
        <div className="v3-sp-lado"><div className="v3-sp-gira"><button type="button" className="v3-botao" aria-label="Girar para a esquerda" onClick={() => setVira((vira + 1) % 8)}>↶</button><button type="button" className="v3-botao" onClick={() => setF(P.sortear(cat!, f!, pode))}>Aleatório</button><button type="button" className="v3-botao" aria-label="Girar para a direita" onClick={() => setVira((vira + 7) % 8)}>↷</button></div>
          <span className="v3-seg" role="radiogroup" aria-label="Corpo">{([['M', 'Masculino'], ['F', 'Feminino']] as const).map(([g, n]) => <button key={g} type="button" role="radio" aria-checked={f!.g === g} aria-selected={f!.g === g} onClick={() => setF(P.trocarCorpo(cat!, f!, g))}>{f!.g === g && <span className="v3-seg-marca" />}<span>{n}</span></button>)}</span>
          <label className="v3-campo-f">Na mão<select value={mao} onChange={(e) => setMao(e.target.value)}>{P.MAOS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}{!P.MAOS.some(([id]) => id === mao) && <option value={mao}>Outro objeto</option>}</select></label></div></section>
      <section className="v3-sp-armario" aria-label="Guarda-roupa">
        <span className="v3-seg v3-sp-grupos" role="radiogroup" aria-label="Partes">{P.GRUPOS.map(([id, n]) => <button key={id} type="button" role="radio" aria-checked={grupo === id} aria-selected={grupo === id} onClick={() => abrirGrupo(id)}>{grupo === id && <span className="v3-seg-marca" />}<span>{n}</span></button>)}</span>
        {tipo && <><div className="v3-sp-tipos" role="group" aria-label="Peça">{tipos.map((x) => <button key={x.t} type="button" className="v3-ficha" aria-pressed={tipo.t === x.t} onClick={() => { setT(x.t); setMostra(P.POR_VEZ); setTodasCores(false); }}>{x.nome}</button>)}{r?.ativo && <button type="button" className="v3-ficha v3-sp-livres" aria-pressed={soLivres} onClick={() => setSoLivres(!soLivres)}>Só as que posso usar</button>}</div>
          {veste && cores.length > 0 && veste.cores.map((cor, i) => <div key={i} className="v3-sp-cores" role="group" aria-label={veste.cores.length > 1 ? `Cor ${i + 1}` : 'Cor'}>{(todasCores ? cores : cores.filter((c, n) => n < P.CORES_A_VISTA || c[0] === cor)).map(([id, hex]) => <button key={id} type="button" aria-label={`Cor #${hex}`} aria-pressed={cor === id} style={{ background: `#${hex}` }} onClick={() => setF(P.pintar(f!, tipo.t, i, id))} />)}{i === 0 && cores.length > P.CORES_A_VISTA && <button type="button" className="v3-dm-link" onClick={() => setTodasCores(!todasCores)}>{todasCores ? 'menos cores' : 'mais cores'}</button>}</div>)}
          <div className="v3-sp-grade">{tipo.opcional && <button type="button" className="v3-sp-peca" aria-pressed={!veste} onClick={() => setF(P.vestir(cat!, f!, tipo.t, null))}>Sem</button>}{lista.slice(0, mostra).map((p) => cartao(tipo.t, p.id))}</div>
          {!lista.length && <p className="v3-cq-estado">Nenhuma peça sua aqui ainda. Desligue "Só as que posso usar" para ver as que estão à venda.</p>}
          {lista.length > mostra && <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => setMostra(mostra + P.POR_VEZ)}>Mostrar mais ({lista.length - mostra})</button></p>}</>}
        {grupo === 'skins' && (!r?.kits?.length ? <p className="v3-cq-estado">Nenhuma skin à venda agora.</p> : <><p className="v3-cl-apoio">Skin é o visual inteiro de uma vez, mais barato que as peças soltas. O que você já tem não é cobrado.</p><div className="v3-sp-skins">{r.kits.map((k) => { const c = P.contaDoKit(k, f!.g); return <article key={k.chave} className="v3-sp-skin"><Boneco url={P.imagem(P.escreverFigura(cat!, P.comKit(cat!, f!, k)))} /><b>{k.nome.replace(/^Skin\s+/i, '')}</b><small>{c.faltam ? <>{c.cheio > c.preco && <s>{c.cheio}</s>} {c.preco} VybeCoins</> : 'é sua'}</small><p><button type="button" className="v3-botao" onClick={() => setF(P.comKit(cat!, f!, k))}>Provar</button>{c.faltam > 0 && <button type="button" className="v3-botao" data-tipo="claro" disabled={Boolean(indo) || c.preco > tenho} title={c.preco > tenho ? `Faltam ${c.preco - tenho} VybeCoins` : undefined} onClick={() => void comprarKit(k)}>{indo === k.chave ? 'Comprando…' : 'Comprar'}</button>}</p></article>; })}</div></>)}
        {grupo === 'meus' && <><div className="v3-sp-cab"><h3>Visuais guardados</h3><button type="button" className="v3-botao" disabled={Boolean(indo) || falta.length > 0} title={falta.length ? 'Compre ou tire as peças pagas antes de guardar' : `Guarda até ${P.MAX_LOOKS}; o mais antigo sai`} onClick={() => void mudarLooks(P.guardarLook(looks, { figura, mao }), 'Visual guardado.')}>Guardar o de agora</button></div>
          {!looks.length ? <p className="v3-cq-estado">Nenhum visual guardado. Dá para guardar até {P.MAX_LOOKS} e trocar com um clique.</p> : <div className="v3-sp-grade">{looks.map((l, i) => <div key={`${l.figura}${l.mao}`} className="v3-sp-look"><button type="button" className="v3-sp-peca" aria-label={`Usar o visual ${i + 1}`} aria-pressed={l.figura === figura && (l.mao || '') === mao} onClick={() => { setF(P.lerFigura(cat!, l.figura)); setMao(l.mao || ''); }}><Boneco url={P.imagem(l.figura, { mao: l.mao })} /></button><button type="button" className="v3-dm-link" disabled={Boolean(indo)} aria-label={`Tirar o visual ${i + 1}`} onClick={() => void mudarLooks(looks.filter((_, n) => n !== i), 'Visual tirado.')}>tirar</button></div>)}</div>}
          <div className="v3-sp-cab"><h3>Peças compradas</h3></div>{(() => { const m = P.minhasPecas(cat!, r, f!.g); return !m.length ? <p className="v3-cq-estado">Nenhuma peça comprada para este corpo ainda.</p> : <div className="v3-sp-grade">{m.map((p) => cartao(p.t, p.id))}</div>; })()}</>}
      </section></div>}</Janela>);
}
