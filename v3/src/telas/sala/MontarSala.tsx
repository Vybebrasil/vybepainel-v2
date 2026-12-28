// O COMEÇO DA SALA: quem nunca montou o quarto escolhe um modelo pronto (grátis) antes de decorar. O servidor só aceita
// decoração de quarto montado, então a escolha vem primeiro, e não na hora de salvar.
import { useState } from 'react';
import { mensagemDe } from '../../dados/acoes';
import { pedir } from '../../dados/api';
import { FotoDoMovel } from '../../pecas/FotoDoMovel';
import type { Item } from '../../regras/quarto.ts';

export type Modelo = { id: string; nome: string; dica?: string; itens?: Item[] };
export type Montada = { perfil: Record<string, unknown>; mapa: { itens: Item[]; versao: number } };
export default function MontarSala({ modelos, perfil, aoMontar, aoSair }: { modelos: Modelo[]; perfil: Record<string, unknown>; aoMontar: (m: Montada) => void; aoSair: () => void }) {
  const [indo, setIndo] = useState(''), [erro, setErro] = useState('');
  const montar = async (m: Modelo) => { if (indo) return; setIndo(m.id); setErro(''); try { aoMontar(await pedir<Montada>('/api/painel?area=escritorio&acao=quarto', { method: 'POST', body: JSON.stringify({ perfil, planta: perfil.sala_planta || 'amplo', modelo: m.id, preservar: true }) })); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível montar a sala agora. Tente de novo.'); setIndo(''); } };
  return (<section className="v3-folha v3-cq-bloco v3-ge-bloco v3-sl-decorar" aria-label="Montar a sala"><header><h2>Monte a sua sala</h2><small role="status">{indo ? 'montando…' : 'é a primeira vez'}</small></header>
    <p className="v3-cl-apoio">Escolha por onde começar. É grátis, e depois dá para mudar tudo.</p>
    <div className="v3-sl-corpo v3-sl-modelos">{modelos.map((m) => <button key={m.id} type="button" className="v3-sl-modelo" disabled={Boolean(indo)} onClick={() => void montar(m)}><b>{m.nome}</b><small>{m.dica}</small>{(m.itens?.length || 0) > 0 && <span>{[...new Set(m.itens!.map((i) => i[0]))].slice(0, 6).map((c) => <FotoDoMovel key={c} classe={c} nome="" />)}</span>}</button>)}</div>
    {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
    <p className="v3-fo-pe"><button type="button" className="v3-botao" disabled={Boolean(indo)} onClick={aoSair}>Sair</button></p>
  </section>);
}
