// O MOTOR DOS RELATÓRIOS: o do sistema atual (vybe-relatorio.js, os gráficos e 13 dos 15 módulos), baixado só quando
// alguém pede um relatório; a Mídia e o RH são os do v3 (relatorios/midia.js e rh.js). Os do sistema atual entram sem alteração: eles se registram em window ao serem
// importados, na ordem certa (o motor antes dos módulos; Produção antes dos que usam as contas dela).
// O motor do sistema atual liga, ao ser carregado, um intervalo de 700 ms que procura o cabeçalho da tela antiga para
// pôr o botão dele. No v3 o botão é da casca, então o intervalo não é ligado (o motor usa `vbIntervalo` quando existe).
import '../regras/dono.ts';
import '../regras/performance.ts';
import '../regras/saude.ts';
import { EQUIPES } from '../regras/equipes.ts';
import { fichaGuardada } from './midia';

export type Motor = { documento: (modulo: string, opcoes: object) => Promise<string>; modulos: () => { id: string }[] };
type Janela = { VybeRelatorio?: Motor; vbIntervalo?: unknown; EQUIPES?: unknown; vybeFichaDaMidia?: typeof fichaGuardada; vybeAndamentoDoRelatorio?: ((feitos: number, total: number) => void) | null };
// O relatório da Mídia avisa quantas fichas já leu: a janela mostra enquanto monta.
export function ouvirAndamento(f: ((feitos: number, total: number) => void) | null) { (globalThis as unknown as Janela).vybeAndamentoDoRelatorio = f; }
let motor: Promise<Motor> | null = null;
// Os módulos que dependem só do motor e das contas da Produção (a ordem entre eles não importa).
const MODULOS: (() => Promise<unknown>)[] = [
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-demandas.js'),
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-equipe.js'),
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-performance.js'),
  // @ts-ignore: a Mídia é a do v3 (partiu da do sistema atual, com os erros do inventário corrigidos)
  () => import('../relatorios/midia.js'),
  // @ts-ignore: o RH é o do v3 (partiu do do sistema atual, com os erros do inventário corrigidos)
  () => import('../relatorios/rh.js'),
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-comercial.js'),
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-ranking.js'),
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-impressoes.js'),
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-agenda.js'),
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-aprovacao.js'),
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-direcao.js'),
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-clientes.js'),
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-gestao.js'),
  // @ts-ignore: arquivo do sistema atual, sem tipos
  () => import('../../../vybe-relatorio-financas-abas.js'),
];
export function carregarMotor(): Promise<Motor> { return (motor ||= (async () => { const G = globalThis as unknown as Janela, tinha = 'vbIntervalo' in G;
  if (!tinha) G.vbIntervalo = () => undefined; G.EQUIPES ||= EQUIPES; G.vybeFichaDaMidia = fichaGuardada; // a Direção de arte conta pelo time de design
  try {
    // @ts-ignore: arquivo do sistema atual, sem tipos
    await import('../../../vybe-relatorio-graficos.js');
    // @ts-ignore: arquivo do sistema atual, sem tipos
    await import('../../../vybe-relatorio.js');
  } finally { if (!tinha) delete G.vbIntervalo; }
  // @ts-ignore: arquivo do sistema atual, sem tipos
  await import('../../../vybe-relatorio-producao.js');
  await Promise.all(MODULOS.map((f) => f()));
  // @ts-ignore: arquivo do sistema atual, sem tipos
  await import('../../../vybe-relatorio-financas.js');
  if (!G.VybeRelatorio) throw new Error('o motor dos relatórios não carregou'); return G.VybeRelatorio; })().catch((e) => { motor = null; throw e; })); }
