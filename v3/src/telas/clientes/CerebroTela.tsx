// A TELA CÉREBRO (a terceira vista de Clientes; inventário clientes-ficha.md §8.3): o que o VYBES sabe de cada conta.
// À esquerda os clientes com quantas regras de arte cada um tem; no meio as nove áreas do cliente (Cliente), tudo o que
// entrou por último (Atividade) e o estudo que o Alex faz à noite (Sinapses); ao lado, quem está sem regra e a central.
// A montagem está em regras/cerebro.ts. Os dois mapas desenhados da tela atual ainda não foram refeitos.
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { abrirCadastro } from '../../casca/criarEstado';
import { useConsulta } from '../../dados/api';
import { chega } from '../../motor/movimento';
import { Janela } from '../../pecas/Janela';
import { Logo } from '../../pecas/Logo';
import * as K from '../../regras/cerebro.ts';
import * as C from '../../regras/clientes.ts';
import * as F from '../../regras/fichaCliente.ts';
import type { Peca } from '../../regras/fila.ts';
import { abrirPeca } from '../peca/aberta';
import { abrirFicha } from './fichaAberta';

type Aba = 'cliente' | 'atividade' | 'sinapses';
const ler = () => { try { return K.lerGuardado(localStorage.getItem(K.CHAVE_LOCAL)); } catch { return {}; } };

export function CerebroTela({ Q, d, pecas, hoje }: { Q: C.Quadro; d: C.Dados; pecas: Peca[]; hoje: string }) {
  const guardado = useMemo(ler, []), ativos = useMemo(() => Q.linhas.filter((l) => l.situacao === 'ativos'), [Q]);
  const clientes = useMemo(() => K.clientesDoCerebro(ativos.map((l) => l.nome), guardado), [ativos, guardado]);
  const [foco, setFoco] = useState(''), [aba, setAba] = useState<Aba>('cliente'), [soSem, setSoSem] = useState(false), [origem, setOrigem] = useState<K.Item['origem'] | ''>(''), [aberto, setAberto] = useState<{ area: string; item?: string } | null>(null), [quantos, setQuantos] = useState(10);
  const nome = foco || clientes[0]?.nome || '', l = Q.linhas.find((x) => x.nome === nome) || null;
  const central = useConsulta<{ fonte?: string; lidoEm?: number; clientes?: K.DaCentral[] }>('/api/painel?area=vybes&etapa=cerebro', { validade: 5 * 60_000 }), ligada = central.dados?.fonte === 'central-vybes';
  const estudo = useConsulta<K.Estudo>(aba === 'sinapses' && nome ? `/api/painel?area=vybes&etapa=estudo&cliente=${encodeURIComponent(nome)}` : null, { validade: 5 * 60_000 });
  const areas = useMemo(() => (nome ? K.areasDe(nome, F.doCliente(nome, d.clientes || [], pecas), hoje, K.notasDe(guardado, nome), ligada ? K.daCentral(central.dados!.clientes, nome) : null,
    { drive: String(l?.acesso?.drive || ''), planejamento: String((l?.ficha?.planejamento_url as string) || ''), link: String(l?.acesso?.link || ''), documento: Boolean(l?.acesso?.documento), atas: Number(l?.ficha?.atas) || 0, temFicha: Boolean(l?.id) }) : []), [nome, d, pecas, hoje, guardado, ligada, central.dados, l]);
  const semRegra = clientes.filter((c) => !c.regras), lista = soSem ? semRegra : clientes, T = K.atividade(areas, origem), cont = K.contagemPorOrigem(areas), S = K.sinapses(estudo.dados);
  const area = aberto ? areas.find((a) => a.id === aberto.area) || null : null, item = area && aberto?.item ? area.itens.find((i) => i.id === aberto.item) || null : null;
  const escolher = (n: string) => { setFoco(n); setQuantos(10); setAberto(null); };
  const irParaFicha = (aba2: 'cerebro' | 'resumo' = 'cerebro') => { if (l) abrirFicha(nome, aba2); else avisar(`${nome} tem estudo no cérebro, mas ainda não está no cadastro de clientes.`, { tipo: 'info', ms: 6000 }); };
  return (<>
    <motion.div className="v3-ce" variants={chega}>
      <aside className="v3-folha v3-ce-lista" aria-label="Clientes do cérebro"><div className="v3-fl-cab"><h2>{C.pl(lista.length, 'cliente', 'clientes')}</h2><button type="button" className="v3-ficha" role="switch" aria-checked={soSem} onClick={() => setSoSem((v) => !v)}>{soSem ? 'só os sem regra' : 'regras de arte'}</button></div>
        {!lista.length ? <p className="v3-cq-estado">{soSem ? 'Todo cliente tem regra de arte.' : 'Nenhum cliente ativo no cadastro.'}</p> : <div>{lista.map((c) => <button key={c.nome} type="button" className="v3-cq-item" aria-current={c.nome === nome || undefined} title={c.regras ? `${c.nome}: ${C.pl(c.regras, 'regra de arte', 'regras de arte')}` : `${c.nome}: nenhuma regra de arte`} onClick={() => escolher(c.nome)}><Logo nome={c.nome} className="v3-cl-foto" /><span><b>{c.nome}</b></span><small data-tom={c.regras ? undefined : 'ajuste'}>{c.regras || 'nada'}</small></button>)}</div>}</aside>

      <section className="v3-folha v3-ce-folha" aria-label="O que o VYBES sabe">
        <div className="v3-fl-cab"><h2>{nome || 'Cérebro'} <small>· o que o VYBES sabe</small></h2><div className="v3-fo-fichas"><span role="radiogroup" aria-label="Ver" className="v3-fo-fichas">{([['cliente', 'Cliente'], ['atividade', 'Atividade'], ['sinapses', 'Sinapses']] as [Aba, string][]).map(([k, n]) => <button key={k} type="button" role="radio" className="v3-ficha" aria-checked={aba === k} onClick={() => setAba(k)}>{n}</button>)}</span>
          <button type="button" className="v3-ficha" onClick={() => irParaFicha()}>Abrir a ficha</button></div></div>
        {!nome ? <p className="v3-cq-estado">Escolha um cliente na lista.</p> : aba === 'cliente' ? (
          <div className="v3-ce-areas">{areas.map((a) => (<section key={a.id} style={{ ['--cor' as string]: a.cor }} aria-label={a.nome}>
            <header><button type="button" aria-haspopup="dialog" onClick={() => setAberto({ area: a.id })}><b>{a.nome}</b></button><small className="v3-num">{a.itens.length || 'nada'}</small></header>
            {a.id === 'identidade' && a.itens.some((i) => i.cor) && <p className="v3-cl-paleta">{a.itens.filter((i) => i.cor).slice(0, 6).map((i) => <span key={i.id} title={`${i.titulo} · ${i.cor}`}><i style={{ background: i.cor }} /></span>)}</p>}
            {!a.itens.length ? <p className="v3-cl-apoio">{a.id === 'atrasados' ? 'Nada atrasado nem parado.' : 'Nada aqui ainda.'}</p> : a.itens.filter((i) => !i.cor).slice(0, a.id === 'identidade' ? 2 : 3).map((i) => <button key={i.id} type="button" className="v3-ce-item" data-falta={i.falta || undefined} aria-haspopup="dialog" onClick={() => (i.peca ? abrirPeca(i.peca) : setAberto({ area: a.id, item: i.id }))}>{i.titulo}</button>)}
            <footer><small title={a.porque}>{a.agente}</small>{a.itens.length > 3 && <button type="button" className="v3-dm-link" onClick={() => setAberto({ area: a.id })}>ver os {a.itens.length}</button>}</footer></section>))}</div>
        ) : aba === 'atividade' ? (<div className="v3-ce-ativ">
          <p className="v3-fo-fichas" role="radiogroup" aria-label="Origem">{([['', 'Todas'], ['operacao', 'Operação'], ['referencia', 'Referências'], ['navegador', 'Notas'], ['central', 'Central']] as [K.Item['origem'] | '', string][]).map(([k, n]) => <button key={k} type="button" role="radio" className="v3-ficha" aria-checked={origem === k} onClick={() => { setOrigem(k); setQuantos(10); }}>{n}{k && <b className="v3-num"> {cont[k]}</b>}</button>)}</p>
          {!T.length ? <p className="v3-cq-estado">Nada entrou no cérebro de {nome} neste recorte. Isso não significa ausência de conhecimento: mude a origem ou veja a aba Cliente.</p> : (<>
            <div className="v3-ca-lista" role="table" aria-label="Atividade"><div className="v3-ce-lin v3-ca-cab" aria-hidden="true"><span>Origem</span><span>Área</span><span>O que entrou</span><span>Quando</span></div>
              {T.slice(0, quantos).map((x) => <button key={`${x.area}:${x.i.id}`} type="button" className="v3-ce-lin" onClick={() => (x.i.peca ? abrirPeca(x.i.peca) : setAberto({ area: areas.find((a) => a.nome === x.area)!.id, item: x.i.id }))}><small>{K.NOME_DA_ORIGEM[x.i.origem]}</small><span><i style={{ background: x.cor }} aria-hidden="true" />{x.area}</span><b>{x.i.titulo}</b><span className="v3-num">{x.i.quando ? `${x.i.quando.slice(8, 10)}/${x.i.quando.slice(5, 7)}` : '—'}</span></button>)}</div>
            <p className="v3-cl-pe"><span>mostrando {Math.min(quantos, T.length)} de {T.length}</span>{T.length > quantos && <button type="button" onClick={() => setQuantos((n) => n + 10)}>mais 10</button>}</p></>)}</div>
        ) : (<div className="v3-ce-sin">
          {estudo.carregando && !estudo.dados ? <p className="v3-cq-estado" role="status">Consultando a central…</p> : estudo.erro && !estudo.dados ? <div className="v3-falha" role="alert">Sem estudo da central agora: {estudo.erro.message}<button type="button" className="v3-botao" onClick={estudo.recarregar}>Consultar de novo</button></div>
            : !S ? <p className="v3-cq-estado">{K.SEM_ESTUDO}</p> : (<>
              <p className="v3-cl-apoio"><b>Estudo de {nome}</b> · {S.cabeca} <button type="button" className="v3-dm-link" onClick={estudo.recarregar}>Consultar de novo</button></p>
              {(S.setor || S.posicionamento) && <dl className="v3-cl-findl">{S.setor && <div><dt>Setor</dt><dd>{S.setor}</dd></div>}{S.posicionamento && <div><dt>Posicionamento</dt><dd>{S.posicionamento}</dd></div>}</dl>}
              <div className="v3-ce-quatro">{S.areas.map(([titulo, x]) => <section key={titulo} aria-label={titulo}><h3>{titulo}</h3>{!x.itens.length ? <p className="v3-cl-apoio">{x.vazio}</p> : x.itens.map((i, k) => <p key={k}><b>{i.texto}</b>{i.prova && <small>{i.prova}</small>}</p>)}</section>)}</div>
              {S.confirmar.length > 0 && <section className="v3-ce-conf" aria-label="Para confirmar"><h3>Para confirmar {S.confirmar.length} · sem prova firme</h3><ul>{S.confirmar.map((t) => <li key={t}>{t}</li>)}</ul></section>}
              <p className="v3-cl-apoio">Cada item traz a prova; o que não tem prova espera o sim de alguém.</p></>)}</div>)}
      </section>
    </motion.div>

    <motion.aside className="v3-fo-lado" variants={chega} aria-label="Consulta">
      {semRegra.length > 0 && <div className="v3-borda-luz v3-acao" role="status"><div className="v3-borda-luz-dentro v3-guia"><small>VYBES · conta sem regra</small><div className="v3-guia-frase"><b className="v3-guia-num v3-num">{semRegra.length}</b><b>{semRegra.length === 1 ? 'cliente sem regra de arte' : 'clientes sem regra de arte'}</b></div><p className="v3-fl-apoio">Sem regra, a revisão das peças {semRegra.length === 1 ? 'dele' : 'deles'} é só pelo olho.</p>
        <span className="v3-fl-botoes"><button type="button" className="v3-botao" data-tipo="claro" onClick={() => { const c = semRegra[0]; const x = Q.linhas.find((y) => y.nome === c.nome); if (x) abrirFicha(c.nome, 'cerebro'); else escolher(c.nome); }}>Escrever a primeira</button><button type="button" className="v3-botao" role="switch" aria-checked={soSem} onClick={() => setSoSem((v) => !v)}>{soSem ? 'Ver todos' : semRegra.length === 1 ? 'Ver quem é' : `Ver os ${semRegra.length}`}</button></span></div></div>}
      <section className="v3-folha v3-cq-bloco"><header><h2>É com isto que ele trabalha</h2></header><p className="v3-cq-estado">O VYBES revisa peças e sugere pautas com o que está aqui. O que a equipe fecha com o assistente entra sozinho.</p></section>
      <section className="v3-folha v3-cq-bloco" aria-label="Central"><header><h2>Central</h2></header><div className="v3-cq-item"><span><b>{central.carregando && !central.dados ? 'Consultando' : ligada ? 'Ligada' : 'Indisponível'}</b></span><small>{central.carregando && !central.dados ? 'aguardando a central' : ligada ? C.pl((central.dados?.clientes || []).length, 'conta lida', 'contas lidas') : 'a operação do painel segue valendo'}</small></div>
        <button type="button" className="v3-cq-item" onClick={central.recarregar}><span><b>Atualizar a central</b></span></button></section>
      {aba === 'sinapses' && <section className="v3-folha v3-cq-bloco" aria-label="De onde vem cada coisa"><header><h2>De onde vem cada coisa</h2></header>{!S ? <p className="v3-cq-estado">{estudo.dados ? 'O estudo não registrou fonte.' : 'O estudo ainda não chegou.'}</p> : S.fontes.map((x) => <div key={x} className="v3-cq-item"><span>{x}</span></div>)}
        <p className="v3-cq-estado">Como o Alex estuda: dois clientes por noite, de domingo a quinta, às 22h, com as fontes acima. Quando falha, o motivo aparece em Agentes.</p></section>}
      {aba !== 'sinapses' && nome && <section className="v3-folha v3-cq-bloco" aria-label="No cérebro"><header><h2>No cérebro</h2><small>{nome}</small></header><div className="v3-fo-tiles"><span><b className="v3-num">{cont.operacao}</b>da operação</span><span><b className="v3-num">{cont.referencia}</b>referências</span><span><b className="v3-num">{cont.navegador + cont.central}</b>notas e central</span></div></section>}
    </motion.aside>

    {area && !item && (<Janela titulo={area.nome} sub={`${nome} · ${C.pl(area.itens.length, 'registro', 'registros')}`} largura={560} aoFechar={() => setAberto(null)}>
      <div className="v3-cl-doc"><p className="v3-cl-apoio">{area.porque}</p><p className="v3-cl-apoio"><b>Quem cuida</b> · {area.agente} · {area.lugar}. <b>De onde vem</b> · {area.fonte}.</p>
        {!area.itens.length ? <p className="v3-cq-estado">Nenhum registro nesta área.</p> : <ul className="v3-cl-venc">{area.itens.map((i) => <li key={i.id}><button type="button" onClick={() => (i.peca ? (setAberto(null), abrirPeca(i.peca)) : setAberto({ area: area.id, item: i.id }))}><i style={{ background: i.cor || area.cor }} aria-hidden="true" /><span><b>{i.titulo}</b> · {i.sub}</span><small data-tom="cinza">{K.NOME_DA_ORIGEM[i.origem]}</small></button></li>)}</ul>}
        <p className="v3-fo-pe">{area.nova && <button type="button" className="v3-botao" onClick={() => { setAberto(null); irParaFicha(); }}>{area.nova === 'regras' ? '+ regra' : area.nova === 'ideias' ? '+ ideia' : '+ lembrança'} (na ficha)</button>}<button type="button" className="v3-botao" onClick={() => setAberto(null)}>Fechar</button></p></div></Janela>)}
    {area && item && (<Janela titulo={item.titulo} sub={`${area.nome} · ${K.NOME_DA_ORIGEM[item.origem]}`} largura={520} aoFechar={() => setAberto(null)}>
      <div className="v3-cl-doc">{item.cor && <p className="v3-cl-paleta"><span><i style={{ background: item.cor }} />{item.cor}</span></p>}<p className="v3-cl-texto">{item.detalhe || item.titulo}</p><p className="v3-cl-apoio">{item.sub}. {area.porque}</p>
        <p className="v3-fo-pe"><button type="button" className="v3-botao" onClick={() => setAberto({ area: area.id })}>Voltar à área</button>{item.cor && <button type="button" className="v3-botao" onClick={() => { void navigator.clipboard?.writeText(item.cor!).then(() => avisar(`${item.cor} copiado.`)).catch(() => avisar('Não consegui copiar.', { tipo: 'info' })); }}>Copiar {item.cor}</button>}
          {item.link && <a className="v3-botao" href={item.link} target="_blank" rel="noopener noreferrer">Abrir ↗</a>}{item.falta && <button type="button" className="v3-botao" onClick={() => { setAberto(null); irParaFicha('resumo'); }}>Guardar na ficha</button>}
          {item.brief != null && <button type="button" className="v3-botao" data-tipo="claro" onClick={() => { setAberto(null); abrirCadastro({ board: 'producao', client: nome, titulo: `${item.titulo} — ${nome}`, brief: item.brief }); }}>Criar conteúdo no painel</button>}</p></div></Janela>)}
  </>);
}
