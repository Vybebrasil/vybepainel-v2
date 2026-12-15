// A casca do Vybe OS v3: ambiente de luz, trilho, janela de vidro e o palco onde cada tela entra.
import { BarraDeGravacao } from './Gravacao';
import { VigiaDasConversas } from './VigiaDasConversas';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Suspense, lazy, useEffect, useMemo, useState, type ComponentType } from 'react';
import { usePecas } from '../dados/pecas';
import { consumirEntrada, useSessao } from '../dados/sessao';
import { useVerComo } from '../dados/verComo';
import { mola, tela } from '../motor/movimento';
import { Vidro } from '../pecas/Vidro';
import { Perguntas } from '../pecas/Confirmar';
import { EQUIPES } from '../regras/equipes.ts';
import { avisoDaTranca, menuVisivel, rotaTrancada } from '../regras/casca.ts';
import { relatorioDaRota } from '../regras/relatorios.ts';
import { useRelatorioDoMes } from './relatorioDoMesEstado';
import { chaveDoContinuar } from '../regras/entrada.ts';
import { usePortao } from '../dados/acoes';
import { abrirPeca, usePecaAberta } from '../telas/peca/aberta';
import { atividadeDoLink } from './versao';
import { Avisos } from './avisos';
import { abrirCriar, abrirSazonal, fecharCadastro, useCadastroAberto, useCriarAberto, useSazonalAberto } from './criarEstado';
import { BarraDaSala } from './BarraDaSala';
import { MENU } from './menu';
import { jaEscolheuTema } from './tema';
import { Entrada } from './Entrada';
import { Topo } from './Topo';
import { Trilho } from './Trilho';
import { irPara, useRota } from './rota';
import './casca.css';

// Cada módulo é um pedaço à parte: só baixa quando a pessoa abre (o sistema atual carrega tudo de uma vez).
const Hoje = lazy(() => import('../telas/hoje/Hoje'));
// "Minhas tarefas" do menu abre o mesmo Hoje, já na fila (como no sistema atual).
const Demandas = lazy(() => import('../telas/demandas/Demandas'));
const Painel = lazy(() => import('../telas/painel/Painel'));
const Aprovacao = lazy(() => import('../telas/aprovacao/Aprovacao'));
const Planejamentos = lazy(() => import('../telas/planejamentos/Planejamentos'));
const Projetos = lazy(() => import('../telas/projetos/Projetos'));
const Direcao = lazy(() => import('../telas/direcao/Direcao'));
const Radar = lazy(() => import('../telas/direcao/Radar'));
const Agenda = lazy(() => import('../telas/agenda/Agenda'));
const Roteiros = lazy(() => import('../telas/agenda/Roteiros'));
const Producao = lazy(() => import('../telas/agenda/Producao'));
const Fornecedores = lazy(() => import('../telas/fornecedores/Fornecedores'));
const Creators = lazy(() => import('../telas/fornecedores/Creators'));
const Impressoes = lazy(() => import('../telas/fornecedores/Impressoes'));
const Clientes = lazy(() => import('../telas/clientes/Clientes'));
const Saude = lazy(() => import('../telas/carteira/Saude'));
const Onboarding = lazy(() => import('../telas/carteira/Onboarding'));
const ReunioesTela = lazy(() => import('../telas/clientes/ReunioesTela'));
const Contratos = lazy(() => import('../telas/carteira/Contratos'));
const Churn = lazy(() => import('../telas/carteira/Churn'));
const Funil = lazy(() => import('../telas/comercial/Funil'));
const Pacotes = lazy(() => import('../telas/comercial/Pacotes'));
const Orcamentos = lazy(() => import('../telas/comercial/Orcamentos'));
const Conversas = lazy(() => import('../telas/comercial/Conversas'));
const FinHoje = lazy(() => import('../telas/financas/Hoje'));
const FinMovimento = lazy(() => import('../telas/financas/Movimento'));
const FinClientes = lazy(() => import('../telas/financas/Clientes'));
const FinPessoas = lazy(() => import('../telas/financas/Pessoas'));
const FinAssinaturas = lazy(() => import('../telas/financas/Assinaturas'));
const FinAnalise = lazy(() => import('../telas/financas/Analise'));
const FinProjecao = lazy(() => import('../telas/financas/Projecao'));
const FinFechamento = lazy(() => import('../telas/financas/Fechamento'));
const Gestao = lazy(() => import('../telas/gestao/Gestao'));
const Performance = lazy(() => import('../telas/gestao/Performance'));
const Diario = lazy(() => import('../telas/gestao/Diario'));
const Conta = lazy(() => import('../telas/gestao/Conta'));
const Automacoes = lazy(() => import('../telas/gestao/Automacoes'));
const IaCustos = lazy(() => import('../telas/gestao/IaCustos'));
const Midia = lazy(() => import('../telas/midia/Midia'));
const Produtividade = lazy(() => import('../telas/pessoas/Produtividade'));
const PedidosRh = lazy(() => import('../telas/pessoas/Pedidos'));
const Recrutamento = lazy(() => import('../telas/pessoas/Recrutamento'));
const DocumentosRh = lazy(() => import('../telas/pessoas/Documentos'));
const EquipeOnline = lazy(() => import('../telas/equipe/Equipe'));
const Academy = lazy(() => import('../telas/pessoas/Academy'));
const Agentes = lazy(() => import('../telas/agentes/Agentes'));
const Toolkit = lazy(() => import('../telas/toolkit/Toolkit'));
const Centro = lazy(() => import('../telas/centro/Centro'));
const Predio = lazy(() => import('../telas/predio/Predio'));
const MinhaSala = lazy(() => import('../telas/sala/MinhaSala'));
const Loja = lazy(() => import('../telas/loja/Loja'));
const TELAS: Record<string, ComponentType> = { hoje: Hoje, tarefas: Hoje, demandas: Demandas, gestor: Painel, conteudo: Aprovacao, planejamentos: Planejamentos, projetos: Projetos, direcao: Direcao, radar: Radar, agenda: Agenda, roteiros: Roteiros, feed: Producao, 'calendario-pecas': Producao, fornecedores: Fornecedores, creators: Creators, impressoes: Impressoes, clientes: Clientes, carteira: Saude, onboarding: Onboarding, reunioes: ReunioesTela, contratos: Contratos, churn: Churn, funil: Funil, pacotes: Pacotes, orcamentos: Orcamentos, conversas: Conversas, fin_hoje: FinHoje, fin_movimento: FinMovimento, fin_clientes: FinClientes, fin_pessoas: FinPessoas, fin_assinaturas: FinAssinaturas, fin_analise: FinAnalise, fin_projecao: FinProjecao, fin_fechamento: FinFechamento, gestao: Gestao, performance: Performance, diario: Diario, conta: Conta, automacoes: Automacoes, 'ai-usage': IaCustos, midia: Midia, produtividade: Produtividade, rh: PedidosRh, recrutamento: Recrutamento, documentos: DocumentosRh, equipe: EquipeOnline, academy: Academy, agentes: Agentes, toolkit: Toolkit, qr: Toolkit, 'whatsapp-link': Toolkit, roi: Toolkit, centro: Centro, predio: Predio, 'minha-sala': MinhaSala, loja: Loja };
const EmMigracao = lazy(() => import('../telas/EmMigracao'));
const RelatorioDoMes = lazy(() => import('./RelatorioDoMes').then((m) => ({ default: m.RelatorioDoMes })));
const Relatorio = lazy(() => import('./Relatorio').then((m) => ({ default: m.Relatorio })));
// O que só aparece de vez em quando baixa na hora em que é pedido: a gaveta da peça, os portões, a janela Criar, as
// boas-vindas, a entrada do dia e o passeio (com os textos de todos os roteiros). O primeiro desenho fica leve.
const GavetaDaPeca = lazy(() => import('../telas/peca/Gaveta').then((m) => ({ default: m.GavetaDaPeca })));
const PortaoDaVez = lazy(() => import('../telas/hoje/Portoes').then((m) => ({ default: m.PortaoDaVez })));
const Criar = lazy(() => import('./Criar').then((m) => ({ default: m.Criar })));
const Cadastro = lazy(() => import('./Cadastro').then((m) => ({ default: m.Cadastro })));
const Sazonal = lazy(() => import('./Sazonal').then((m) => ({ default: m.Sazonal })));
const BoasVindas = lazy(() => import('./BoasVindas').then((m) => ({ default: m.BoasVindas })));
const EntradaDoDia = lazy(() => import('./EntradaDoDia').then((m) => ({ default: m.EntradaDoDia })));
const Passeios = lazy(() => import('./Passeio').then((m) => ({ default: m.Passeios })));

export function Casca() {
  const { estado } = useSessao();
  const rota = useRota();
  const verComo = useVerComo();

  // Aba em segundo plano: as animações em laço param (a luz da borda, a deriva do ambiente).
  useEffect(() => {
    const marcar = () => document.documentElement.toggleAttribute('data-v3-oculto', document.hidden);
    marcar(); document.addEventListener('visibilitychange', marcar);
    return () => document.removeEventListener('visibilitychange', marcar);
  }, []);

  // Quem vê o quê: donos e coordenação veem a gestão; só os donos veem o dinheiro. Vendo como outra pessoa, vale o
  // acesso dela (da equipe, só a coordenação tem a gestão).
  const pessoa = estado.fase === 'dentro' ? estado.pessoa : null;
  const vendo = Boolean(verComo && (pessoa?.dono || pessoa?.admin));
  const acesso = useMemo(() => (vendo ? { dono: false, amplo: (EQUIPES.coordenacao as readonly string[]).includes(verComo) } : { dono: Boolean(pessoa?.dono), amplo: Boolean(pessoa?.dono || pessoa?.coordenacao) }), [vendo, verComo, pessoa]);
  const menu = useMemo(() => menuVisivel(MENU, acesso), [acesso]);
  const criar = useCriarAberto(), setCriar = abrirCriar, cadastro = useCadastroAberto(), sazonal = useSazonalAberto();
  // As boas-vindas com os temas aparecem uma vez por navegador, depois de entrar.
  const [boasVindas, setBoasVindas] = useState(() => !jaEscolheuTema());
  // A entrada do dia aparece uma vez, para quem acabou de entrar pelo login; as boas-vindas e o passeio esperam ela fechar.
  const [entradaDoDia, setEntradaDoDia] = useState(false);
  useEffect(() => { if (estado.fase === 'dentro' && consumirEntrada()) setEntradaDoDia(true); }, [estado.fase]);
  const [ajuda, setAjuda] = useState(false);
  // Quem chega pelo link de uma peça (o VYBES manda no WhatsApp) cai nela, depois de entrar.
  useEffect(() => { if (estado.fase === 'dentro') { const id = atividadeDoLink(); if (id) abrirPeca(id); } }, [estado.fase]);
  // "Continuar": anota a última peça aberta, por pessoa, neste navegador (a mesma chave do sistema atual).
  const aberta = usePecaAberta(), { pecas } = usePecas(), portao = usePortao();
  // A gaveta e os portões baixam na primeira vez e depois ficam montados (o fechamento tem animação própria).
  const [usouGaveta, setUsouGaveta] = useState(false), [usouPortao, setUsouPortao] = useState(false);
  useEffect(() => { if (aberta) setUsouGaveta(true); }, [aberta]);
  useEffect(() => { if (portao) setUsouPortao(true); }, [portao]);
  useEffect(() => {
    const d = aberta && pessoa ? pecas.find((p) => p.id === aberta) : null; if (!d || !pessoa) return;
    try { localStorage.setItem(chaveDoContinuar(pessoa.id), JSON.stringify({ tipo: d.origem === 'solicitacao' ? 'demanda' : 'peca', alvo: d.id, rotulo: d.nome, cliente: d.cliente, sub: d.status, quando: new Date().toISOString() })); } catch { /* sem guardar: o cartão só não aparece */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta]);

  const Tela = TELAS[rota], tranca = rotaTrancada(rota, acesso, MENU), [relatorio, setRelatorio] = useState(false), doMes = useRelatorioDoMes(), doRelatorio = tranca || !Tela ? null : relatorioDaRota(rota, MENU.find((m) => m.sub?.some((s) => s.id === rota))?.id || '', acesso);
  return (
    <MotionConfig reducedMotion="user">
      <div className="v3-ambiente" aria-hidden="true"><i /><i /><i /></div>
      {estado.fase === 'vendo' ? null : estado.fase === 'fora' ? <Entrada aviso={estado.aviso} /> : (
        <div className="v3-casca">
          <Trilho rota={rota} acesso={acesso} pessoaId={estado.pessoa.id} aoCriar={() => setCriar(true)} />
          <Vidro className="v3-janela" initial={{ opacity: 0, scale: 0.975, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={mola.calma}>
            <Topo rota={rota} pessoa={estado.pessoa} menu={menu} aoAjuda={() => setAjuda(true)} relatorio={doRelatorio?.nome || ''} aoRelatorio={() => setRelatorio(true)} />
            <main className="v3-palco">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={rota === 'tarefas' ? 'hoje' : rota} variants={tela} initial="fora" animate="dentro" exit="saiu" style={{ height: '100%' }}>
                  <Suspense fallback={null}>
                    {tranca ? <section className="v3-fo" aria-label="Área restrita"><p className="v3-cq-estado" role="status"><b>{avisoDaTranca(tranca)}</b> Ela não aparece no seu menu. <button type="button" className="v3-dm-link" onClick={() => irPara('hoje')}>Ir para o Hoje</button></p></section> : Tela ? <Tela /> : <EmMigracao />}
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </main>
            <BarraDaSala />
          </Vidro>
          <Suspense fallback={null}>
            {(aberta || usouGaveta) && <GavetaDaPeca />}
            {(portao || usouPortao) && <PortaoDaVez />}
          <AnimatePresence>{relatorio && doRelatorio && <Relatorio key="relatorio" modulo={doRelatorio} rota={rota} pessoa={acesso} nome={estado.pessoa.nome} aoFechar={() => setRelatorio(false)} />}</AnimatePresence>
          <AnimatePresence>{doMes && <RelatorioDoMes key={`mes-${doMes.cliente}`} cliente={doMes.cliente} mesPedido={doMes.mes} />}</AnimatePresence>
          <AnimatePresence>{criar && <Criar key="criar" aoFechar={() => setCriar(false)} />}</AnimatePresence>
          <AnimatePresence>{cadastro && <Cadastro key="cadastro" inicial={cadastro} aoFechar={fecharCadastro} />}</AnimatePresence>
          <AnimatePresence>{sazonal && <Sazonal key="sazonal" aoFechar={() => abrirSazonal(false)} />}</AnimatePresence>
          <AnimatePresence>{boasVindas && !entradaDoDia && <BoasVindas key="bv" nome={estado.pessoa.nome} aoFechar={() => setBoasVindas(false)} />}</AnimatePresence>
          <AnimatePresence>{entradaDoDia && <EntradaDoDia key="eb" pessoa={estado.pessoa} dono={acesso.amplo} aoFechar={() => setEntradaDoDia(false)} />}</AnimatePresence>
          <Passeios rota={tranca ? '' : rota} pessoaId={estado.pessoa.id} nome={estado.pessoa.nome} livre={!boasVindas && !entradaDoDia && !criar} ajuda={ajuda} aoFecharAjuda={() => setAjuda(false)} />
          </Suspense>
        </div>
      )}
      <BarraDeGravacao />
      <VigiaDasConversas />
      <Perguntas />
      <Avisos />
    </MotionConfig>
  );
}
