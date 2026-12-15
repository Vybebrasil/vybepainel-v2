// DIREÇÃO DE ARTE (rota `direcao`; inventário v3/inventario/direcao-de-arte.md): a Criação do Hoje no desenho do dock —
// o que espera o parecer, quem pediu ajuste, o time em tabela e, ao lado, a primeira da fila, a Fila do Danilo e os
// atalhos. As contas, a fila e as gravações são as da Criação (telas/hoje/Criacao.tsx). O Radar das peças (o painel
// antigo) ainda abre no sistema atual.
import { irPara } from '../../casca/rota';
import Criacao from '../hoje/Criacao';
import { gravarPessoasDoDia } from '../hoje/pessoaDoDia';
import '../telas.css';
import '../demandas/demandas.css';
import './direcao.css';

export default function Direcao() {
  return <Criacao desenho="dock" ladoDoTopo={null} subDoTopo={null} aoVerDia={(ids) => { gravarPessoasDoDia(ids); irPara('tarefas'); }} aoVerAgencia={() => irPara('hoje')} />;
}
