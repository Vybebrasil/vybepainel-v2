// A leitura do briefing inteiro (abrirBriefing, vybe-briefing.js:200): seções, texto da arte como foi escrito, copiar uma
// parte ou tudo, o material bruto e o caminho para editar.
import { avisar } from '../../casca/avisos';
import { Janela } from '../../pecas/Janela';
import { briefingEmSecoes, textoDaSecao, trechos, type Linha } from '../../regras/briefing.ts';

const copiar = async (texto: string, feito: string) => { try { await navigator.clipboard.writeText(texto); avisar(feito, { ms: 2500 }); } catch { avisar('O navegador não deixou copiar. Selecione o texto na tela.', { tipo: 'info' }); } };
const Texto = ({ t }: { t?: string }) => <>{trechos(t || '').map((p, i) => (p.link ? <a key={i} href={p.link} target="_blank" rel="noopener noreferrer">{p.texto}</a> : p.texto))}</>;
function UmaLinha({ l }: { l: Linha }) {
  if (l.tipo === 'arte') return <div className="v3-br-arte"><small>texto da arte</small><pre>{l.valor}</pre></div>;
  if (l.tipo === 'subtitulo') return <h4>{l.rotulo}</h4>;
  return <p data-tipo={l.tipo}>{l.rotulo && <b>{l.rotulo}: </b>}<Texto t={l.valor} /></p>;
}

export function LerBriefing({ nome, sub, texto, bruto, aoEditar, aoFechar }: { nome: string; sub: string; texto: string; bruto?: string | null; aoEditar: () => void; aoFechar: () => void }) {
  const secoes = briefingEmSecoes(texto);
  return (
    <Janela titulo={nome} sub={['Briefing', sub].filter(Boolean).join(' · ')} aoFechar={aoFechar} largura={820}
      pe={<>{bruto && /^https?:\/\//i.test(bruto) && <a className="v3-botao" href={bruto} target="_blank" rel="noopener noreferrer">Material bruto ↗</a>}<button type="button" className="v3-botao" onClick={aoEditar}>Editar</button><button type="button" className="v3-botao" data-tipo="tinta" onClick={() => void copiar(texto, '✓ Briefing copiado')}>Copiar tudo</button></>}>
      <div className="v3-br">
        {secoes.map((s, i) => (
          <section key={i}>
            {(s.titulo || secoes.length > 1) && <header><h3>{s.titulo || 'Abertura'}</h3><button type="button" className="v3-ficha" onClick={() => void copiar(textoDaSecao(s), '✓ Parte copiada')}>Copiar</button></header>}
            {s.linhas.map((l, j) => <UmaLinha key={j} l={l} />)}
          </section>))}
      </div>
    </Janela>
  );
}
