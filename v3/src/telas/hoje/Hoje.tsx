// Hoje: a saudação e as visões (Agência, Criação, Coordenação, Minhas tarefas), como no sistema atual
// (inventário hoje-agencia-e-casca.md §2): dono e coordenação têm as quatro abas e abrem em Agência; os demais não têm
// abas, e o Hoje deles é a própria fila. A aba fica guardada na mesma chave (vybe.mundo.visaoHoje).
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { avisarTela } from '../../casca/passeioEstado';
import { useRota } from '../../casca/rota';
import { useSessao } from '../../dados/sessao';
import { useVerComo } from '../../dados/verComo';
import { EQUIPES } from '../../regras/equipes.ts';
import { cascata, chega, mola } from '../../motor/movimento';
import Agencia from './Agencia';
import Coordenacao from './Coordenacao';
import Criacao from './Criacao';
import { gravarPessoasDoDia } from './pessoaDoDia';
import MinhasTarefas from './MinhasTarefas';
import '../../pecas/pecas.css';
import '../telas.css';

const VISOES = [['agencia', 'Agência'], ['criacao', 'Criação'], ['coordenacao', 'Coordenação'], ['tarefas', 'Minhas tarefas']] as const;
type Visao = (typeof VISOES)[number][0];
const CHAVE = 'vybe.mundo.visaoHoje';
const guardada = (): Visao => { try { const v = localStorage.getItem(CHAVE); return VISOES.some(([id]) => id === v) ? (v as Visao) : 'agencia'; } catch { return 'agencia'; } };
const saudacao = (h = new Date().getHours()) => (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');

export default function Hoje() {
  const { estado } = useSessao();
  const rota = useRota();
  const pessoa = estado.fase === 'dentro' ? estado.pessoa : null;
  // Vendo como outra pessoa, valem as abas dela: só a coordenação tem (como no sistema atual, ninguém mais do time é dono).
  const verComo = useVerComo(), vendo = Boolean(verComo && (pessoa?.dono || pessoa?.admin));
  const comAbas = vendo ? (EQUIPES.coordenacao as readonly string[]).includes(verComo) : Boolean(pessoa?.dono || pessoa?.coordenacao);
  const [escolhida, setEscolhida] = useState<Visao>(guardada);
  // O item "Minhas tarefas" do menu abre o mesmo Hoje, já na fila.
  const visao: Visao = !comAbas || rota === 'tarefas' ? 'tarefas' : escolhida;
  const trocar = (v: Visao) => { setEscolhida(v); try { localStorage.setItem(CHAVE, v); } catch { /* só nesta abertura */ } if (rota === 'tarefas') location.hash = '/hoje'; };
  // O passeio sabe qual roteiro vale pela aba aberta.
  useEffect(() => { avisarTela(`hoje-${visao}`); return () => avisarTela(''); }, [visao]);
  const [ladoDoTopo, setLadoDoTopo] = useState<HTMLElement | null>(null);
  const [subDoTopo, setSubDoTopo] = useState<HTMLElement | null>(null);

  return (
    <motion.section className="v3-hoje" variants={cascata(0.05, 0.02)} initial="fora" animate="dentro">
      <motion.header className="v3-hoje-topo" variants={chega}>
        <div>
          <h1>{saudacao()}{pessoa ? `, ${pessoa.nome.split(' ')[0]}` : ''}</h1>
          <small>{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}<span ref={setSubDoTopo} /></small>
        </div>
        <div className="v3-hoje-topo-lado">
          <div ref={setLadoDoTopo} />
          {comAbas && (
            <div className="v3-seg" role="tablist" aria-label="Visão do Hoje">
              {VISOES.map(([id, nome]) => (
                <button key={id} type="button" role="tab" aria-selected={visao === id} onClick={() => trocar(id)}>
                  {visao === id && <motion.span layoutId="hoje-visao" className="v3-seg-marca" transition={mola.deslizar} />}
                  <span>{nome}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </motion.header>
      {visao === 'tarefas' ? <MinhasTarefas ladoDoTopo={ladoDoTopo} subDoTopo={subDoTopo} desenho={rota === 'tarefas' ? 'folha' : 'hoje'} /> : visao === 'agencia' ? <Agencia />
        : visao === 'criacao' && !vendo ? <Criacao ladoDoTopo={ladoDoTopo} subDoTopo={subDoTopo} aoVerDia={(ids) => { gravarPessoasDoDia(ids); trocar('tarefas'); }} aoVerAgencia={() => trocar('agencia')} />
        : visao === 'coordenacao' && !vendo ? <Coordenacao ladoDoTopo={ladoDoTopo} subDoTopo={subDoTopo} /> : (
        <motion.div className="v3-migracao" variants={chega}>
          <div className="v3-migracao-cartao">
            <small>Em migração</small>
            <h1>{VISOES.find(([id]) => id === visao)?.[1]}</h1>
            <p>Esta visão do Hoje ainda não foi refeita no padrão novo. Ela continua completa na versão anterior, e só entra aqui quando tiver todas as funções.</p>
            <a className="v3-botao" href="/anterior">Abrir na versão anterior</a>
          </div>
        </motion.div>
      )}
    </motion.section>
  );
}
