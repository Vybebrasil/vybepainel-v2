// A barra de lote das demandas (inventário demandas.md §4.1): Status, Responsável, Prazo, Conclusão, Mais (Grupo, Tipo,
// Prioridade), Arquivar e ✕. Cada ação pergunta antes; a seleção continua depois (menos no arquivar).
import { AnimatePresence } from 'motion/react';
import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { pedirStatus } from '../../dados/acoes';
import { avisar } from '../../casca/avisos';
import { arquivarEmLote, loteDeCaptacao, loteDeData, loteDeGrupo, loteDePrioridade, loteDeResponsaveis, loteDeStatus, loteDeTipo } from '../../dados/demandas';
import type { Catalogo, OpcaoDoQuadro, Pessoa } from '../../dados/pecas';
import { perguntar } from '../../pecas/Confirmar';
import { Popover } from '../../pecas/Popover';
import type { Peca } from '../../regras/fila.ts';
import * as R from '../../regras/demandas.ts';
import { bloqueioDoLote } from '../../regras/grupos.ts';

const cor = (c?: string): CSSProperties => ({ ['--cor' as string]: c || undefined });
function Botao({ nome, largura = 250, children }: { nome: string; largura?: number; children: (fechar: () => void) => ReactNode }) {
  const botao = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const fechar = useCallback(() => setAberto(false), []);
  return (<>
    <button ref={botao} type="button" className="v3-ficha" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>{nome}</button>
    <AnimatePresence>{aberto && botao.current && <Popover ancora={botao.current} aoFechar={fechar} rotulo={nome} largura={largura}>{children(fechar)}</Popover>}</AnimatePresence>
  </>);
}

// quadro 'conteudo': a barra das peças da Produção (Veiculação no lugar de Conclusão, Captação no "Mais", os grupos da
// Produção e o bloqueio de prazo depois da veiculação).
export function Lote({ itens, catalogo, pessoas, opcoes, aoLimpar, quadro = 'solicitacao', grupos = R.GRUPOS_DE_DEMANDAS, captacoes = [] }: { itens: Peca[]; catalogo: Catalogo[]; pessoas: Pessoa[]; opcoes: OpcaoDoQuadro[]; aoLimpar: () => void; quadro?: 'solicitacao' | 'conteudo'; grupos?: [string, string][]; captacoes?: Catalogo[] }) {
  const n = itens.length, peca = quadro === 'conteudo', nome = peca ? R.PECA : R.DEMANDA, quantas = `${n} ${n === 1 ? nome.um : nome.varios}`;
  const [andamento, setAndamento] = useState('');
  const [modo, setModo] = useState<R.ModoDeResponsavel>('adicionar');
  const [busca, setBusca] = useState('');
  const [data, setData] = useState('');
  const andar = (acao: string) => (k: number, t: number) => setAndamento(k < t ? `${acao} · ${k} de ${t} · faltam ${t - k}` : '');
  const confirmar = async (p: { titulo: string; texto: string; botao: string }, perigo = false) => (await perguntar({ titulo: p.titulo, texto: p.texto, confirmar: p.botao, perigo })) !== null;
  const tipos = opcoes.filter((o) => o.coluna_id === R.TIPO_DE_DEMANDA_COLUNA && o.ativa !== false), prioridades = opcoes.filter((o) => o.coluna_id === R.PRIORIDADE_COLUNA && o.ativa !== false);
  const limpo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const gente = busca.trim() ? pessoas.filter((p) => limpo(p.nome).includes(limpo(busca.trim()))) : pessoas;

  const status = async (o: Catalogo, fechar: () => void) => {
    fechar();
    // Uma só marcada segue o caminho normal, com os portões, e sai da seleção.
    if (n === 1) { pedirStatus(itens[0], o.rotulo); aoLimpar(); return; }
    if (await confirmar(R.perguntaDoLote('status', o.rotulo, n, nome))) await loteDeStatus(itens, o.rotulo, o.chave, andar('status'));
  };
  const responsavel = async (p: Pessoa, fechar: () => void) => {
    fechar();
    if (await confirmar({ titulo: R.perguntaDeResponsavel(p.nome.split(' ')[0], modo, n, nome), texto: 'A alteração vale para todas as marcadas.', botao: `Alterar ${quantas}` })) await loteDeResponsaveis(itens, (d) => R.responsaveisDoLote(d.responsavel_ids, p.id, modo), andar('responsável'));
  };
  const aplicarData = async (campo: 'prazo' | 'conclusao', fechar: () => void) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return;
    fechar();
    const bloqueio = peca ? bloqueioDoLote(itens, campo === 'prazo' ? 'prazo' : 'veiculacao', data) : '';
    if (bloqueio) { avisar(bloqueio, { tipo: 'erro', ms: 9000 }); return; }
    if (await confirmar(R.perguntaDoLote(campo === 'prazo' ? 'prazo' : peca ? 'veiculacao' : 'conclusao', data, n, nome))) await loteDeData(itens, campo === 'prazo' ? 'prazo' : 'veiculacao', data, andar(campo === 'prazo' ? 'prazo' : peca ? 'veiculação' : 'conclusão'));
  };
  const arquivar = async () => {
    const p = R.perguntaDeArquivar(n, nome);
    const motivo = await perguntar({ titulo: p.titulo, texto: p.texto, confirmar: p.botao, perigo: true, campo: { dica: 'Por que está arquivando? (opcional, fica no histórico)' } });
    if (motivo === null) return;
    const feitas = await arquivarEmLote(itens, motivo.trim(), andar('Arquivando'));
    if (feitas) aoLimpar();
  };
  const campoDeData = (campo: 'prazo' | 'conclusao') => (fechar: () => void) => (<>
    <h3>{campo === 'prazo' ? 'Novo prazo' : peca ? 'Nova veiculação' : 'Nova conclusão'}<small>{n} {n === 1 ? 'marcada' : 'marcadas'}</small></h3>
    <input type="date" data-foco="" className="v3-dm-lote-data" value={data} aria-label={campo === 'prazo' ? 'Novo prazo' : peca ? 'Nova veiculação' : 'Nova conclusão'} onChange={(e) => setData(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void aplicarData(campo, fechar); }} />
    <div className="v3-popover-pe"><button type="button" className="v3-ficha" onClick={fechar}>Cancelar</button><button type="button" className="v3-botao" disabled={!data} onClick={() => void aplicarData(campo, fechar)}>Aplicar</button></div>
  </>);
  const escolha = (acao: 'grupo' | 'tipo' | 'prioridade' | 'captação', rotulo: string, fazer: () => Promise<unknown>, fechar: () => void) => async () => { fechar(); if (await confirmar(R.perguntaDoLote(acao, rotulo, n, nome))) await fazer(); };

  return (
    <div className="v3-dm-lote" role="toolbar" aria-label="Ações em lote">
      <b>{andamento || R.tituloDoLote(n, nome)}</b>
      <Botao nome="Status" largura={260}>{(fechar) => (<>
        <h3>{n === 1 ? 'Status desta atividade' : `Status para ${n} atividades`}</h3>
        {R.statusComuns(catalogo).map((o) => <button key={o.chave} type="button" className="v3-popover-item" style={cor(o.cor)} onClick={() => void status(o, fechar)}><i aria-hidden="true" />{o.rotulo}</button>)}
        {!catalogo.length && <p>Os status ainda estão carregando.</p>}
      </>)}</Botao>
      <Botao nome="Responsável" largura={290}>{(fechar) => (<>
        <h3>Responsável<small>{n} {n === 1 ? 'marcada' : 'marcadas'}</small></h3>
        <div className="v3-dm-modo" role="radiogroup" aria-label="O que fazer">{R.MODOS_DE_RESPONSAVEL.map(([m, nome]) => <button key={m} type="button" className="v3-ficha" role="radio" aria-checked={modo === m} aria-pressed={modo === m} onClick={() => setModo(m)}>{nome}</button>)}</div>
        <input type="search" data-foco="" placeholder="Buscar pessoa" aria-label="Buscar pessoa" value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && gente.length === 1) void responsavel(gente[0], fechar); }} />
        {gente.map((p) => <button key={p.id} type="button" className="v3-popover-item" onClick={() => void responsavel(p, fechar)}>{p.nome}</button>)}
        {!gente.length && <p>Ninguém com esse nome.</p>}
      </>)}</Botao>
      <Botao nome="Prazo" largura={240}>{campoDeData('prazo')}</Botao>
      <Botao nome={peca ? 'Veiculação' : 'Conclusão'} largura={240}>{campoDeData('conclusao')}</Botao>
      <Botao nome="Mais" largura={270}>{(fechar) => (<>
        <h3>Grupo<small>mover todas para</small></h3>
        {grupos.map(([id, g]) => <button key={id} type="button" className="v3-popover-item" onClick={escolha('grupo', g, () => loteDeGrupo(itens, id, g, andar('grupo')), fechar)}>{g}</button>)}
        {!peca && (<>
          <hr /><h3>Tipo</h3>
          {tipos.map((o) => <button key={o.chave} type="button" className="v3-popover-item" onClick={escolha('tipo', o.rotulo, () => loteDeTipo(itens, o.chave, o.rotulo, andar('tipo')), fechar)}>{o.rotulo}</button>)}
          {!tipos.length && <p>As opções de tipo ainda estão carregando.</p>}
        </>)}
        {peca && (<>
          <hr /><h3>Captação</h3>
          {captacoes.filter((o) => o.ativa !== false).map((o) => <button key={o.chave} type="button" className="v3-popover-item" style={cor(o.cor)} onClick={escolha('captação', o.rotulo, () => loteDeCaptacao(itens, o.chave, andar('captação')), fechar)}><i aria-hidden="true" />{o.rotulo}</button>)}
          {!captacoes.length && <p>Nenhuma captação no catálogo.</p>}
        </>)}
        <hr /><h3>Prioridade</h3>
        {prioridades.map((o) => <button key={o.chave} type="button" className="v3-popover-item" style={cor(o.cor)} onClick={escolha('prioridade', o.rotulo, () => loteDePrioridade(itens, o.chave, andar('prioridade')), fechar)}><i aria-hidden="true" />{o.rotulo}</button>)}
        {!prioridades.length && <p>As opções de prioridade ainda estão carregando.</p>}
      </>)}</Botao>
      <button type="button" className="v3-ficha" data-tom="perigo" title="Tirar as marcadas das listas — voltam do Arquivo por 15 dias" onClick={() => void arquivar()}>Arquivar</button>
      <button type="button" className="v3-ficha" aria-label="Limpar a seleção" title="Limpar a seleção (Esc)" onClick={aoLimpar}>✕</button>
    </div>
  );
}
