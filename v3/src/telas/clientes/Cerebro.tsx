// A ABA CÉREBRO DA FICHA (inventário clientes-ficha.md §8.2 e §8.5): o que o VYBES sabe desta conta — o estudo de
// identidade, as regras de arte, o banco de ideias, as pendências, os aprendizados e o que a equipe registrou nos chats.
// A montagem está em regras/cerebro.ts. Regra, ideia e aprendizado novos ficam só neste navegador (a mesma chave do
// sistema atual), e a tela diz isso: o bot ainda não lê.
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirCadastro } from '../../casca/criarEstado';
import { useConsulta } from '../../dados/api';
import { useSessao } from '../../dados/sessao';
import { chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as K from '../../regras/cerebro.ts';
import * as C from '../../regras/clientes.ts';
import type { Peca } from '../../regras/fila.ts';
import * as R from '../../regras/reunioes.ts';
import { abrirPeca } from '../peca/aberta';
import { trocarAba } from './fichaAberta';
import { useReunioes } from './Reunioes';

const ler = () => { try { return K.lerGuardado(localStorage.getItem(K.CHAVE_LOCAL)); } catch { return {}; } };
const gravar = (g: ReturnType<typeof K.lerGuardado>) => { try { localStorage.setItem(K.CHAVE_LOCAL, JSON.stringify(g)); return true; } catch { return false; } };

export function Cerebro({ l, itens, hoje }: { l: C.Linha; itens: Peca[]; hoje: string }) {
  const { estado } = useSessao(), autor = estado.fase === 'dentro' ? estado.pessoa.nome : '';
  const [guardado, setGuardado] = useState(ler), [nova, setNova] = useState<K.Tipo | null>(null), [aberto, setAberto] = useState(''), [todas, setTodas] = useState(false);
  const central = useConsulta<{ fonte?: string; clientes?: K.DaCentral[] }>('/api/painel?area=vybes&etapa=cerebro', { validade: 5 * 60_000 }), registros = useConsulta<{ registros?: K.Registro[] }>(l.id ? `/api/painel?area=clientes&registros=${encodeURIComponent(l.id)}` : null, { validade: 2 * 60_000 });
  const Q = R.questionario(useReunioes(l.id).dados);
  const X = K.cerebroDe(l.nome, itens, hoje, K.notasDe(guardado, l.nome), central.dados?.fonte === 'central-vybes' ? K.daCentral(central.dados.clientes, l.nome) : null), item = [...X.regras, ...X.ideias, ...X.pendencias, ...X.aprendizados].find((i) => i.id === aberto) || null;
  const apagar = async (i: K.Item) => { if (!i.tipo || !i.nota) return; if ((await perguntar({ titulo: 'Apagar este item do cérebro?', texto: 'Ele sai do cérebro deste cliente neste navegador.', confirmar: 'Apagar', perigo: true })) === null) return; const g = K.tirarNota(ler(), l.nome, i.tipo, i.nota); if (gravar(g)) { setGuardado(g); setAberto(''); } };
  const Linha = ({ i }: { i: K.Item }) => <button type="button" className="v3-cq-item" aria-haspopup="dialog" onClick={() => (i.peca ? abrirPeca(i.peca) : setAberto(i.id))}><span><b>{i.titulo}</b></span><small>{i.sub}</small></button>;
  return (<>
    <motion.div className="v3-cl-col" variants={chega}>
      <section className="v3-folha v3-cl-bloco2" aria-label="O que o VYBES sabe desta conta">
        <div className="v3-fl-cab"><h2 title="O cérebro é um só, o do VYBES. Ele junta o cadastro, a operação, as pastas, as regras de arte e o que a equipe registra deste cliente, e mostra de onde vem cada coisa.">O que o VYBES sabe desta conta</h2></div>
        <div className="v3-cl-cer"><div><b>{X.titulo}</b>{X.segmento && <small>{X.segmento}</small>}<p className="v3-cl-apoio">{X.frase}</p>
          {X.paleta.length > 0 && <p className="v3-cl-paleta">{X.paleta.map((c) => <span key={c.hex} title={c.hex}><i style={{ background: c.hex }} />{c.nome}</span>)}</p>}</div>
          <div className="v3-fo-tiles">{X.numeros.map(([n, rotulo, tom]) => <span key={rotulo}><b className="v3-num" data-tom={tom || undefined}>{n}</b>{rotulo}</span>)}</div></div>
        {central.erro && !central.dados && <p className="v3-cl-apoio">A central do VYBES não respondeu agora: o que aparece aqui vem do painel e deste navegador.</p>}
      </section>
      <section className="v3-folha v3-cl-bloco2" aria-label="Regras de arte"><div className="v3-fl-cab"><h2>Regras de arte</h2><small>{K.notaDasRegras(X)} <button type="button" className="v3-dm-link" aria-haspopup="dialog" onClick={() => setNova('regras')}>+ regra</button></small></div>
        {!X.regras.length ? <p className="v3-cq-estado">Nenhuma regra de arte ainda. As regras ficam no cérebro do cliente; o VYBES confere cada peça com elas.</p>
          : <ul className="v3-cl-regras">{(todas ? X.regras : X.regras.slice(0, 8)).map((r) => <li key={r.id}><span>{r.detalhe}{r.origem === 'navegador' && <small> · só neste navegador</small>}</span>{r.origem === 'navegador' && <button type="button" className="v3-dm-link" onClick={() => void apagar(r)}>apagar</button>}</li>)}</ul>}
        {X.regras.length > 8 && <button type="button" className="v3-dm-link" onClick={() => setTodas((v) => !v)}>{todas ? 'mostrar menos' : `ver as ${X.regras.length}`}</button>}</section>
      <section className="v3-folha v3-cl-bloco2" aria-label="O que a equipe registrou"><div className="v3-fl-cab"><h2>O que a equipe registrou</h2><small><button type="button" className="v3-dm-link" onClick={registros.recarregar}>atualizar</button></small></div>
        {!l.id ? <p className="v3-cq-estado">Crie a ficha para guardar registros.</p> : registros.carregando && !registros.dados ? <p className="v3-cq-estado" role="status">Lendo os registros…</p> : registros.erro && !registros.dados ? <p className="v3-cq-estado">Não consegui ler os registros.</p>
          : !(registros.dados?.registros || []).length ? <p className="v3-cq-estado">Nada registrado ainda. Quando alguém fechar uma entrega deste cliente com o assistente, o que foi aprendido aparece aqui.</p>
          : registros.dados!.registros!.map((r) => { const x = K.linhaDoRegistro(r); return <details key={r.id} className="v3-cl-tirou"><summary><em>{x.tipo}</em> {x.titulo}<small> · {x.sub}</small></summary>{x.blocos.map(([nome, texto]) => <div key={nome}>{nome && <h3>{nome}</h3>}<p className="v3-cl-texto">{texto}</p></div>)}</details>; })}</section>
    </motion.div>
    <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
      <section className="v3-folha v3-cq-bloco" aria-label="Ideias no banco"><header><h2>Ideias no banco</h2><small>{X.ideias.length} <button type="button" className="v3-dm-link" aria-haspopup="dialog" onClick={() => setNova('ideias')}>+ ideia</button></small></header>
        {!X.ideias.length ? <p className="v3-cq-estado">Nenhuma ideia guardada ainda.</p> : X.ideias.slice(0, 5).map((i) => <Linha key={i.id} i={i} />)}{X.ideias.length > 5 && <IdeiasAMais itens={X.ideias.slice(5)} aoAbrir={setAberto} />}</section>
      <section className="v3-folha v3-cq-bloco" aria-label="Pendências"><header><h2>{X.pendencias.length === 1 ? 'Pendência' : 'Pendências'}</h2><small>{X.pendencias.length}</small></header>
        {!X.pendencias.length ? <p className="v3-cq-estado">Nada parado esperando o cliente.</p> : X.pendencias.slice(0, 3).map((i) => <Linha key={i.id} i={i} />)}</section>
      <section className="v3-folha v3-cq-bloco" aria-label="Aprendizados"><header><h2>Aprendizados</h2><small>{X.aprendizados.length} <button type="button" className="v3-dm-link" aria-haspopup="dialog" onClick={() => setNova('memoria')}>+ lembrança</button></small></header>
        {!X.aprendizados.length ? <p className="v3-cq-estado">Nenhum aprendizado guardado ainda.</p> : X.aprendizados.slice(0, 4).map((i) => <Linha key={i.id} i={i} />)}</section>
      {Q.total > 0 && <section className="v3-folha v3-cq-bloco" aria-label="Abrir"><header><h2>Abrir</h2></header><button type="button" className="v3-cq-item" onClick={() => trocarAba('onboarding')}><span><b>Questionário de entrada</b></span><small>{Q.feitas} de {Q.total}</small></button></section>}
    </motion.aside>
    {item && (<Janela titulo={item.titulo} sub={item.sub} largura={520} aoFechar={() => setAberto('')}>
      <div className="v3-cl-doc"><p className="v3-cl-texto">{item.detalhe || item.titulo}</p>
        <p className="v3-fo-pe">{item.tipo && item.nota && <button type="button" className="v3-botao" data-tom="perigo" onClick={() => void apagar(item)}>Apagar</button>}
          {item.brief != null && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => { setAberto(''); abrirCadastro({ board: 'producao', client: l.nome, titulo: `${item.titulo} — ${l.nome}`, brief: item.brief }); }}>Criar conteúdo no painel</button>}</p></div></Janela>)}
    {nova && <NovaNota tipo={nova} nome={l.nome} aoFechar={() => setNova(null)} aoGuardar={(n) => { const g = K.somarNota(ler(), l.nome, nova, n, autor, new Date()); if (!gravar(g)) { avisar('O navegador não deixou guardar.', { tipo: 'erro', ms: 5000 }); return; } setGuardado(g); setNova(null); avisar('Guardado no cérebro deste cliente.'); }} />}
  </>);
}

function IdeiasAMais({ itens, aoAbrir }: { itens: K.Item[]; aoAbrir: (id: string) => void }) {
  const [abertas, setAbertas] = useState(false);
  return abertas ? <>{itens.map((i) => <button key={i.id} type="button" className="v3-cq-item" onClick={() => aoAbrir(i.id)}><span><b>{i.titulo}</b></span><small>{i.sub}</small></button>)}</> : <button type="button" className="v3-dm-link" onClick={() => setAbertas(true)}>Mais {itens.length}</button>;
}

function NovaNota({ tipo, nome, aoFechar, aoGuardar }: { tipo: K.Tipo; nome: string; aoFechar: () => void; aoGuardar: (n: K.NovaNota) => void }) {
  const J = K.JANELA[tipo], [n, setN] = useState<K.NovaNota>(K.NOTA_VAZIA), [erro, setErro] = useState(''), p = (v: Partial<K.NovaNota>) => setN((x) => ({ ...x, ...v }));
  const guardar = (e: FormEvent) => { e.preventDefault(); const r = K.recusaDaNota(tipo, n); if (r) { setErro(r); return; } aoGuardar(n); };
  return (
    <Janela titulo={J.titulo} sub={`Cérebro do VYBES · ${nome}`} largura={520} aoFechar={aoFechar}>
      <form className="v3-fo-form" onSubmit={guardar}>
        <p className="v3-cl-apoio">{K.AVISO_DO_NAVEGADOR}</p>
        {tipo === 'ideias' ? (<><label><b>{J.rotulo}</b><input data-foco="" maxLength={140} placeholder={J.dica} value={n.titulo} onChange={(e) => p({ titulo: e.target.value })} /></label>
          <label><b>Formato</b><input maxLength={80} placeholder="Reels, carrossel, foto…" value={n.formato} onChange={(e) => p({ formato: e.target.value })} /></label>
          <label><b>Estrutura e gancho</b><textarea rows={3} placeholder="Abertura, desenvolvimento e chamada final" value={n.gancho} onChange={(e) => p({ gancho: e.target.value })} /></label>
          <label><b>Legenda (opcional)</b><textarea rows={2} value={n.legenda} onChange={(e) => p({ legenda: e.target.value })} /></label><label><b>Por que funciona para este cliente</b><textarea rows={2} value={n.porque} onChange={(e) => p({ porque: e.target.value })} /></label></>)
          : <label><b>{J.rotulo}</b><textarea data-foco="" rows={4} placeholder={J.dica} value={n.texto} onChange={(e) => p({ texto: e.target.value })} /></label>}
        {erro && <p className="v3-aj-erro" role="alert">{erro}</p>}
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro">Guardar</button></p>
      </form>
    </Janela>);
}
