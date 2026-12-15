// A janela "Criar" (criarPainelHtml e abrirCriar, vybe-mundo.js:2730-2819): o que entra na Vybe começa aqui. Demanda
// abre no lugar (onde entra, o cliente e como chega na equipe) e segue para o cadastro completo; Planejamento, Conteúdo
// e Reunião abrem as telas deles. "Continuar" e "Conteúdo" abrem o cadastro completo (Cadastro.tsx).
import { useState } from 'react';
import { useClientes } from '../dados/clientes';
import { Janela } from '../pecas/Janela';
import { abrirCadastro } from './criarEstado';
import { irPara } from './rota';

const ONDE = [['producao', 'Produção de conteúdo', 'o que a Vybe produz e publica'], ['demandas', 'Solicitação de demanda', 'pedido que chega e passa por triagem']] as const;
const TIPOS = [['planejamento', 'Planejamento', 'o mês de um cliente, peça a peça', 'abre Planejamentos', 'planejamentos'], ['conteudo', 'Conteúdo', 'uma peça avulsa, já no cadastro da produção', 'abre o cadastro completo', ''], ['reuniao', 'Reunião', 'grava, transcreve e sugere demandas', 'abre Reuniões', 'reunioes']] as const;

export function Criar({ aoFechar }: { aoFechar: () => void }) {
  const clientes = useClientes();
  const [aberta, setAberta] = useState(true);
  const [onde, setOnde] = useState<(typeof ONDE)[number][0]>('producao');
  const [cliente, setCliente] = useState('');
  const nomes = clientes.map((c) => c.nome).filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const solicitacao = onde === 'demandas';
  return (
    <Janela titulo="Criar" sub="o que entra na Vybe começa aqui" aoFechar={aoFechar} largura={640}>
      <div className="v3-criar">
        <button type="button" className="v3-criar-lin" aria-expanded={aberta} onClick={() => setAberta((v) => !v)}><span><b>Demanda</b><small>conteúdo que a Vybe produz ou pedido que chega</small></span><em>1 de 3 · o quê</em></button>
        {aberta && (
          <div className="v3-criar-det">
            <div>
              <div className="v3-criar-ops" role="radiogroup" aria-label="Onde a demanda entra" onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); setOnde(onde === 'producao' ? 'demandas' : 'producao'); } }}>
                {ONDE.map(([id, nome, sub]) => <button key={id} type="button" role="radio" aria-checked={onde === id} tabIndex={onde === id ? 0 : -1} data-foco={onde === id ? '' : undefined} onClick={() => setOnde(id)}><i aria-hidden="true" /><b>{nome}</b><small>{sub}</small></button>)}
              </div>
              <label className="v3-criar-cli"><span>Cliente</span>
                <select value={cliente} onChange={(e) => setCliente(e.target.value)} aria-label="Cliente da demanda"><option value="">Escolher cliente</option>{nomes.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
            </div>
            <div className="v3-criar-prev">
              <b>Como chega na equipe</b>
              <span><small>Formato e título</small>a escolher</span>
              <span><small>Cliente</small>{cliente || 'no próximo passo'}</span>
              <span><small>Grupo</small>{solicitacao ? 'Solicitações, pela triagem' : 'pela regra de entrada'}</span>
              <span><small>Prazos</small>calculados no passo 3</span>
              <span><small>Equipe</small>{solicitacao ? 'definida na triagem' : 'pela regra de entrada'}</span>
            </div>
            <div className="v3-criar-acoes">
              <small>Os passos 2 e 3 (o que é, datas e quem faz) vêm a seguir.</small>
              <button type="button" className="v3-ficha" onClick={aoFechar}>Fechar</button>
              <button type="button" className="v3-botao" data-tipo="acao" onClick={() => abrirCadastro({ board: onde, client: cliente || undefined })}>Continuar</button>
            </div>
          </div>
        )}
        <div className="v3-criar-tipos">
          {TIPOS.map(([id, nome, sub, abre, rota]) => rota
            ? <button key={id} type="button" onClick={() => { aoFechar(); irPara(rota); }}><b>{nome}</b><small>{sub}</small><em>{abre} ›</em></button>
            : <button key={id} type="button" onClick={() => abrirCadastro({ board: 'producao' })}><b>{nome}</b><small>{sub}</small><em>{abre} ›</em></button>)}
        </div>
      </div>
    </Janela>
  );
}
