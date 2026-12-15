// Boas-vindas com os temas (boasVindas, vybe-mundo-tutorial.js:916): uma vez por navegador (irecity.tema.escolheu).
// Três cartões — Fumê, Claro, Escuro — cada um com o Hoje em miniatura; escolher troca o tema do painel na hora.
// "Seguir o meu computador" (Auto), "Decidir depois" e "Começar com o <tema>". Setas trocam o tema, Esc fecha.
import { useState } from 'react';
import { Janela } from '../pecas/Janela';
import { FALA_DO_AUTO, TEMAS, type Tema } from '../regras/casca.ts';
import { marcarTemaEscolhido, trocarTema, useTema } from './tema';

export function BoasVindas({ nome, aoFechar }: { nome: string; aoFechar: () => void }) {
  const atual = useTema();
  const [escolha, setEscolha] = useState<Tema>(atual);
  const escolher = (t: Tema) => { setEscolha(t); trocarTema(t); };
  const fechar = () => { marcarTemaEscolhido(); aoFechar(); };
  const ordem: Tema[] = ['fume', 'claro', 'escuro'];
  const tecla = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); const i = Math.max(0, ordem.indexOf(escolha)); escolher(ordem[(i + (e.key === 'ArrowRight' ? 1 : ordem.length - 1)) % ordem.length]);
  };
  const rotulo = escolha === 'auto' ? 'Começar seguindo o computador' : `Começar com o ${TEMAS.find((t) => t.id === escolha)?.nome}`;
  return (
    <Janela titulo={`Boas-vindas ao Vybe OS${nome ? `, ${nome.split(' ')[0]}` : ''}.`} sub="Eu sou o VYBES e fico por aqui o tempo todo. Antes de mostrar a casa, escolha a cara dela: são três temas, a tela troca na hora e a escolha vale só para este navegador." aoFechar={fechar} largura={760}
      pe={<><span className="v3-bv-nota">Para trocar depois: Conta › Aparência.</span>
        <button type="button" className="v3-botao" role="radio" aria-checked={escolha === 'auto'} title="Claro de dia e escuro de noite, como o sistema do computador" onClick={() => escolher('auto')}>Seguir o meu computador</button>
        <button type="button" className="v3-botao" title="Fica como está (Esc)" onClick={fechar}>Decidir depois</button>
        <button type="button" className="v3-botao" data-tipo="acao" onClick={fechar}>{rotulo}</button></>}>
      <div className="v3-bv-temas" role="radiogroup" aria-label="Tema do Vybe OS" onKeyDown={tecla}>
        {TEMAS.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={escolha === t.id} tabIndex={escolha === t.id || (escolha === 'auto' && t.id === 'fume') ? 0 : -1} data-foco={escolha === t.id ? '' : undefined} onClick={() => escolher(t.id)}>
            <span className="v3-bv-previa" data-tema={t.id} aria-hidden="true"><i /><i /><i /><b /><u /></span>
            <span><b>{t.nome}</b><small>{t.resumo}</small></span>
          </button>))}
      </div>
      <p className="v3-bv-fala" aria-live="polite">{escolha === 'auto' ? FALA_DO_AUTO : TEMAS.find((t) => t.id === escolha)?.fala}</p>
    </Janela>
  );
}
