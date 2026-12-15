// O MAPA 3D DO CENTRO: o mesmo motor do sistema atual (mundo/mundo-3d.mjs, com three.js), montado num canvas do v3.
// O laço de desenho, a câmera e a pausa são do motor; aqui fica só montar, repassar os dados e desmontar.
import { useEffect, useRef, useState } from 'react';
import * as C from '../../regras/centro.ts';

type Alvo = { tipo: string; nome?: string; andar?: string; setor?: string; zona?: string } | null;
type Mundo = { definirClientes: (l: object[], o: { aoClicar: (a: Alvo) => void }) => void; aoClicar: (f: (a: Alvo) => void) => void; presenca: (l: object[]) => void; verCidade: () => void; focarCliente: (nome: string) => void; zoom: (f: number) => void; girar90: () => void; pausar: (s: boolean) => void; definirHora: (h: number | null) => void; alertaVybes: (s: boolean) => void; destruir: () => void; aoPassar: (f: (a: Alvo, e: { clientX: number; clientY: number }) => void) => void; definirCaptacoes: (l: object[]) => void; verPredio: () => void; focarAndar: (n: number | null) => void; atividadeAgentes: (a: object[], ok: boolean) => void; situacaoDosAndares: (m: Record<string, string>) => void };
export type Props = { lojas: object[]; assinatura: string; presenca: object[]; alerta: boolean; foco: string; cheio: boolean; aoAbrir: (nome: string) => void; aoMudarCheio: (v: boolean) => void;
  // Só o Prédio manda: a vista no prédio, o andar em foco, a leitura dos agentes, a cor da faixa de cada andar e os cliques no prédio.
  vista?: 'cidade' | 'predio'; andar?: number | null; agentes?: object[] | null; central?: boolean; cores?: Record<string, string>; aoAlvo?: (a: Alvo) => void;
  // As vans de captação do dia (Centro) e o cartão ao passar o mouse (o que dizer de cada alvo).
  captacoes?: object[]; dica?: (a: NonNullable<Alvo>) => { titulo: string; linhas: string[] } | null };
const temWebgl = () => { try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };
const lerHora = () => { try { return C.horaDoMundo(localStorage.getItem(C.CHAVE_DA_HORA)); } catch { return null; } };

export default function Mapa({ lojas, assinatura, presenca, alerta, foco, cheio, aoAbrir, aoMudarCheio, vista = 'cidade', andar = null, agentes = null, central = false, cores, aoAlvo, captacoes, dica }: Props) {
  const tela = useRef<HTMLCanvasElement>(null), mundo = useRef<Mundo | null>(null), abrir = useRef(aoAbrir), alvo = useRef(aoAlvo), dados = useRef({ lojas, presenca, alerta, andar }), [fase, setFase] = useState<'montando' | 'pronto' | 'erro' | 'sem3d'>('montando'), [tentativa, setTentativa] = useState(0), [hora, setHora] = useState(lerHora), [cartao, setCartao] = useState<{ x: number; y: number; titulo: string; linhas: string[] } | null>(null), caixa = useRef<HTMLElement>(null), dizer = useRef(dica);
  abrir.current = aoAbrir; alvo.current = aoAlvo; dizer.current = dica; dados.current = { lojas, presenca, alerta, andar };
  const enquadrar = () => { const m = mundo.current; if (!m) return; if (vista === 'predio') { if (dados.current.andar == null) m.verPredio(); else m.focarAndar(dados.current.andar); } else m.verCidade(); };
  const clicar = (a: Alvo) => { if (a?.tipo === 'cliente' && a.nome) abrir.current(a.nome); else if (a) alvo.current?.(a); };
  const mandarLojas = () => { const m = mundo.current; if (!m) return; m.definirClientes(dados.current.lojas, { aoClicar: clicar }); m.alertaVybes(dados.current.alerta); };

  // Monta uma vez (e a cada "Tentar de novo"); ao sair da tela o motor é destruído e o contexto 3D é solto (CE-16).
  useEffect(() => { if (!temWebgl()) { setFase('sem3d'); return; } let vivo = true; setFase('montando');
    void (async () => { try { const { iniciarMundo } = await import('../../../../mundo/mundo-3d.mjs'); if (!vivo || !tela.current) return;
      const m = await iniciarMundo(tela.current, { reduzirMovimento: matchMedia('(prefers-reduced-motion: reduce)').matches, quantos: dados.current.lojas.length }) as Mundo; if (!vivo) { m.destruir(); return; }
      mundo.current = m; m.aoClicar(clicar); m.aoPassar((a, e) => { const d = a && dizer.current?.(a), r = caixa.current?.getBoundingClientRect(); setCartao((antes) => (d && r ? { x: Math.round(e.clientX - r.left), y: Math.round(e.clientY - r.top), ...d } : antes ? null : antes)); }); m.definirHora(lerHora()); mandarLojas(); m.presenca(dados.current.presenca); enquadrar(); setFase('pronto');
    } catch (e) { console.error('[mundo]', e); if (vivo) setFase('erro'); } })();
    return () => { vivo = false; mundo.current?.destruir(); mundo.current = null; }; }, [tentativa]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fase === 'pronto') mandarLojas(); }, [assinatura, alerta, fase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fase === 'pronto') mundo.current?.presenca(presenca); }, [JSON.stringify(presenca), fase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fase === 'pronto' && foco) mundo.current?.focarCliente(foco); }, [foco, fase]);
  useEffect(() => { if (fase === 'pronto' && captacoes) mundo.current?.definirCaptacoes(captacoes); }, [JSON.stringify(captacoes || []), fase]); // eslint-disable-line react-hooks/exhaustive-deps
  // O Prédio: o andar em foco (fechar o painel desfaz o foco, PR-3), a atividade dos agentes e a cor de cada andar.
  useEffect(() => { if (fase !== 'pronto' || vista !== 'predio') return; const m = mundo.current; if (!m) return; if (andar == null) { m.focarAndar(null); m.verPredio(); } else m.focarAndar(andar); }, [andar, vista, fase]);
  useEffect(() => { if (fase === 'pronto' && agentes) mundo.current?.atividadeAgentes(agentes, central); }, [agentes, central, fase]);
  useEffect(() => { if (fase === 'pronto' && cores) mundo.current?.situacaoDosAndares(cores); }, [JSON.stringify(cores || {}), fase]); // eslint-disable-line react-hooks/exhaustive-deps
  // Trocar painel e tela cheia muda o tamanho do canvas: a câmera reenquadra logo depois.
  useEffect(() => { if (fase !== 'pronto') return; const t = setTimeout(enquadrar, 160); return () => clearTimeout(t); }, [cheio, fase]);
  // CE-13: Esc sai da tela cheia.
  useEffect(() => { if (!cheio) return; const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[role=dialog],[role=alertdialog]')) aoMudarCheio(false); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [cheio, aoMudarCheio]);
  const mudarHora = (id: string) => { const h = C.horaDoMundo(id); setHora(h); try { localStorage.setItem(C.CHAVE_DA_HORA, id); } catch { /* sem disco: vale até recarregar */ } mundo.current?.definirHora(h); };
  const m = () => mundo.current, pronto = fase === 'pronto';

  return (<section ref={caixa} className="v3-ce-mapa" data-fase={fase} data-vista={vista} onPointerLeave={() => setCartao(null)} aria-label={vista === 'predio' ? 'Prédio da Vybe em 3D' : 'Mapa do centro'}>
    <div className="v3-ce-palco"><canvas ref={tela} role="img" aria-label={vista === 'predio' ? 'Prédio da Vybe em 3D: os andares, os agentes e as salas. A lista ao lado traz as mesmas informações.' : 'Mapa 3D da Vybelândia: o prédio da Vybe no meio e uma loja por cliente ao redor'} /></div>
    {fase === 'montando' && <p className="v3-ce-aviso" role="status">{vista === 'predio' ? 'Montando o prédio…' : 'Montando o Centro…'}</p>}
    {(fase === 'erro' || fase === 'sem3d') && <p className="v3-ce-aviso" role="alert">{vista === 'predio' ? C.erroDoMapa(fase === 'sem3d').replace('As lojas continuam na lista abaixo.', 'O elevador ao lado continua funcionando.') : C.erroDoMapa(fase === 'sem3d')}{fase === 'erro' && <> <button type="button" className="v3-dm-link" onClick={() => setTentativa(tentativa + 1)}>Tentar de novo</button></>}</p>}
    {pronto && cartao && <div className="v3-ce-cartao" role="tooltip" style={{ left: Math.min(cartao.x + 14, (caixa.current?.clientWidth || 600) - 250), top: Math.min(cartao.y + 14, (caixa.current?.clientHeight || 400) - 90) }}><b>{cartao.titulo}</b>{cartao.linhas.map((t) => <small key={t}>{t}</small>)}</div>}
    {pronto && <div className="v3-ce-controles" role="group" aria-label="Controles do mapa"><button type="button" className="v3-botao" aria-label="Aproximar" title="Aproximar" onClick={() => m()?.zoom(0.8)}>+</button><button type="button" className="v3-botao" aria-label="Afastar" title="Afastar" onClick={() => m()?.zoom(1.25)}>−</button><button type="button" className="v3-botao" title="Girar 90 graus" onClick={() => m()?.girar90()}>Girar</button><button type="button" className="v3-botao" title={vista === 'predio' ? 'Ver o prédio todo' : 'Ver o centro todo'} onClick={() => (vista === 'predio' ? m()?.verPredio() : m()?.verCidade())}>Ver tudo</button>
      <select aria-label="Hora do dia no mundo" title="Hora do dia no mundo (só neste navegador)" value={hora == null ? 'auto' : String(hora)} onChange={(e) => mudarHora(e.target.value)}>{C.opcoesDeHora(hora).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></div>}
    {pronto && <button type="button" className="v3-botao v3-ce-entrar" data-tipo="claro" onClick={() => aoMudarCheio(!cheio)}>{cheio ? 'Voltar ao painel' : vista === 'predio' ? 'Tela cheia' : 'Entrar no mapa'}</button>}
    {pronto && cheio && <p className="v3-ce-ajuda">{vista === 'predio' ? 'Arraste para andar · botão direito ou Shift para girar · clique num andar ou numa mesa para abrir' : C.AJUDA_DO_MAPA} · Esc volta ao painel</p>}
  </section>);
}
