// O topo da janela (barra de ferramentas e menu da Conta; inventário hoje-agencia-e-casca.md §3.2): onde a pessoa
// está, Buscar em tudo (⌘K / Ctrl+K), o tema, o sino dos avisos, a faixa "Vendo como" e a Conta (minha conta, atualizar
// dados, ver como, aparência com Auto e sair).
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { esquecerTudo } from '../dados/api';
import { atualizarPecas, usePecas } from '../dados/pecas';
import { useSessao, type Pessoa } from '../dados/sessao';
import { definirVerComo, useVerComo } from '../dados/verComo';
import { mola } from '../motor/movimento';
import { Popover } from '../pecas/Popover';
import { TEMAS, type Tema } from '../regras/casca.ts';
import { avisar } from './avisos';
import { AgendaDoTopo } from './AgendaDoTopo';
import { Busca } from './Busca';
import { acharRota, type Item } from './menu';
import { irPara } from './rota';
import { Sino } from './Sino';
import { trocarTema, useTema } from './tema';

export const iniciais = (nome: string) => { const p = nome.trim().split(/\s+/).filter(Boolean); return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); };
const IC_BUSCA = '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.3-4.3"/>';
const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');

export function Topo({ rota, pessoa, menu, aoAjuda, relatorio = '', aoRelatorio }: { rota: string; pessoa: Pessoa; menu: Item[]; aoAjuda: () => void; relatorio?: string; aoRelatorio?: () => void }) {
  const { sair } = useSessao();
  const tema = useTema();
  const onde = acharRota(rota);
  // "Ver como": só donos e quem administra; a lista da equipe fica no menu da conta, como no sistema atual.
  const podeVerComo = Boolean(pessoa.dono || pessoa.admin);
  const verComo = useVerComo(), { pessoas } = usePecas();
  const vista = podeVerComo && verComo ? pessoas.find((p) => p.id === verComo) : null;
  const botaoConta = useRef<HTMLButtonElement>(null);
  const [menuDaConta, setMenuDaConta] = useState<'' | 'conta' | 'vercomo'>('');
  const [busca, setBusca] = useState(false);
  // ⌘K / Ctrl+K abre a busca de qualquer tela.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBusca((v) => !v); } };
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla);
  }, []);
  // Atualizar dados: esquece o que está na memória e relê as peças e as consultas abertas (refreshData).
  const atualizar = () => { setMenuDaConta(''); esquecerTudo(); void atualizarPecas().then(() => avisar('Dados atualizados.'), () => avisar('Não deu para atualizar agora.', { tipo: 'erro' })); };
  const opcoesDeTema: [Tema, string][] = [...TEMAS.map((t): [Tema, string] => [t.id, t.nome]), ['auto', 'Auto']];

  return (
    <header className="v3-topo">
      <div className="v3-topo-onde">
        {onde?.sub && <span>{onde.item.nome} /</span>}
        <b>{onde ? (onde.sub?.nome ?? onde.item.nome) : 'Vybe OS'}</b>
      </div>
      <div className="v3-topo-lado">
        <button type="button" className="v3-topo-busca" aria-haspopup="dialog" aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'} onClick={() => setBusca(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IC_BUSCA }} /><span>Buscar em tudo</span><kbd>{mac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <div className="v3-seg v3-topo-tema" role="group" aria-label="Tema">
          {TEMAS.map((t) => (
            <button key={t.id} type="button" aria-pressed={tema === t.id} onClick={() => trocarTema(t.id)}>
              {tema === t.id && <motion.span layoutId="tema-marca" className="v3-seg-marca" transition={mola.deslizar} />}
              <span>{t.nome}</span>
            </button>
          ))}
        </div>
        <AgendaDoTopo />
        {relatorio && <button type="button" className="v3-topo-ferr v3-topo-rel" aria-haspopup="dialog" aria-label={`Gerar o relatório de ${relatorio}`} title={`Relatório de ${relatorio}: ver e salvar em PDF`} onClick={aoRelatorio}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h6" /></svg></button>}
        <Sino />
        <button type="button" className="v3-topo-ferr" aria-haspopup="dialog" aria-label="Ajuda do VYBES" title="Ajuda do VYBES" onClick={aoAjuda}>?</button>
        {vista && <span className="v3-vendo-como" role="status">Vendo como <b>{vista.nome}</b> · equipe<button type="button" onClick={() => definirVerComo('')}>Voltar para mim</button></span>}
        <button ref={botaoConta} type="button" className="v3-conta" aria-haspopup="dialog" aria-expanded={Boolean(menuDaConta)} onClick={() => setMenuDaConta(menuDaConta ? '' : 'conta')}><i aria-hidden="true">{iniciais(pessoa.nome)}</i>{pessoa.nome.split(' ')[0]}</button>
        <AnimatePresence>{menuDaConta && botaoConta.current && (
          <Popover ancora={botaoConta.current} aoFechar={() => setMenuDaConta('')} rotulo="Conta" largura={280}>
            {menuDaConta === 'conta' ? (<>
              <div className="v3-conta-quem"><i aria-hidden="true">{iniciais(pessoa.nome)}</i><span><b>{pessoa.nome}</b><small>{pessoa.dono || pessoa.coordenacao ? 'Gestão' : 'Equipe'}</small></span></div>
              <button type="button" className="v3-popover-item" onClick={() => { setMenuDaConta(''); irPara('conta'); }}>Minha conta<em>senha, acessos e a equipe</em></button>
              <button type="button" className="v3-popover-item" onClick={atualizar}>Atualizar dados<em>relê as peças agora</em></button>
              {podeVerComo && <button type="button" className="v3-popover-item" onClick={() => setMenuDaConta('vercomo')}>{verComo ? 'Ver como outra pessoa' : 'Ver como…'}<em>{vista ? `agora: ${vista.nome.split(' ')[0]}` : 'a tela de outra pessoa'}</em></button>}
              <h3>Aparência</h3>
              <div className="v3-conta-temas" role="group" aria-label="Aparência">
                {opcoesDeTema.map(([id, nome]) => <button key={id} type="button" className="v3-ficha" aria-pressed={tema === id} title={id === 'auto' ? 'Claro de dia e escuro de noite, como o sistema do computador' : undefined} onClick={() => trocarTema(id)}>{nome}</button>)}
              </div>
              <button type="button" className="v3-popover-item" onClick={() => { setMenuDaConta(''); aoAjuda(); }}>Ajuda do VYBES<em>passeios e o tutorial de cada tela</em></button>
              <a className="v3-popover-item" href="/anterior">Usar a versão anterior<em>os dados são os mesmos</em></a>
              <button type="button" className="v3-popover-item" onClick={() => { setMenuDaConta(''); void sair(); }}>Sair</button>
            </>) : (<>
              <h3>Ver como</h3>
              <button type="button" className="v3-popover-item" aria-current={!verComo} onClick={() => { definirVerComo(''); setMenuDaConta(''); }}>Eu<em>{!verComo ? 'atual' : 'a minha tela'}</em></button>
              {[...pessoas].sort((a, b) => a.nome.localeCompare(b.nome)).map((p) => <button key={p.id} type="button" className="v3-popover-item" aria-current={verComo === p.id} onClick={() => { definirVerComo(p.id); setMenuDaConta(''); location.hash = '/hoje'; }}>{p.nome}<em>{verComo === p.id ? 'atual' : ''}</em></button>)}
              {!pessoas.length && <p>A lista da equipe chega com as peças.</p>}
            </>)}
          </Popover>)}</AnimatePresence>
      </div>
      <AnimatePresence>{busca && <Busca menu={menu} aoFechar={() => setBusca(false)} />}</AnimatePresence>
    </header>
  );
}
