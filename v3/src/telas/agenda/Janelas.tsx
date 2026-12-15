// As janelas que gravam da AGENDA E CAPTAÇÕES (inventário agenda-e-captacoes.md §6.1, §6.2, §6.5, §6.7, §6.8): Novo na
// agenda, Marcar captação / Levar peças, Fechar gravação, Reagendar e Não gravou. O que cada uma confere, o corpo e o
// aviso estão em regras/captacoes.ts; o erro do servidor aparece dentro da janela, que fica aberta.
import { useState, type FormEvent, type ReactNode } from 'react';
import { avisar } from '../../casca/avisos';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { atualizarPecas, gravarNaPeca } from '../../dados/pecas';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import { chaveDe, destino } from '../../regras/cadastro.ts';
import * as C from '../../regras/captacoes.ts';

const CAMINHO = '/api/painel?area=captacoes';
export type Pedido = { tipo: 'novo'; dia: string; inicio?: string } | { tipo: 'montar'; cliente?: string | number; dia?: string; inicio?: string; evento?: C.Evento | null } | { tipo: 'fechar' | 'reagendar' | 'naoGravou'; evento: C.Evento };
type Comum = { D: C.Dados; hoje: string; clientes: { id: string | number; nome: string }[]; aoFechar: () => void; aoGravar: (irPara?: { dia?: string; sel?: string }) => void; aoPedir: (p: Pedido) => void; aoCadastrar: (cliente?: string) => void };
const gravar = <T = { ok: boolean; avisos?: string[] }>(corpo: Record<string, unknown>) => pedir<T>(CAMINHO, { method: 'POST', body: JSON.stringify(corpo) });
const Campo = ({ nome, children }: { nome: string; children: ReactNode }) => <label className="v3-aj-campo"><b>{nome}</b>{children}</label>;
// O envio comum: confere na tela, trava o botão, mostra o erro dentro da janela.
function useEnvio() { const [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const enviar = async (recusa: string, fazer: () => Promise<void>) => { if (indo) return; if (recusa) { setErro(recusa); return; } setErro(''); setIndo(true); try { await fazer(); } catch (x) { setErro(mensagemDe(x)); } finally { setIndo(false); } };
  return { erro, indo, enviar, setErro }; }
const Erro = ({ texto }: { texto: string }) => (texto ? <p className="v3-aj-erro" role="alert">{texto}</p> : null);

export function JanelasDaAgenda({ pedido, ...c }: { pedido: Pedido } & Comum) {
  if (pedido.tipo === 'novo') return <Novo dia={pedido.dia} inicio={pedido.inicio} {...c} />;
  if (pedido.tipo === 'montar') return <Montar pedido={pedido} {...c} />;
  if (pedido.tipo === 'fechar') return <Fechar e={pedido.evento} {...c} />;
  if (pedido.tipo === 'reagendar') return <Reagendar e={pedido.evento} {...c} />;
  return <NaoGravou e={pedido.evento} {...c} />;
}

function Novo({ dia, inicio, clientes, aoFechar, aoGravar, aoPedir }: { dia: string; inicio?: string } & Comum) {
  const [n, setN] = useState(() => C.novoInicial(dia, inicio)), E = useEnvio(), p = (x: Partial<C.Novo>) => setN((v) => ({ ...v, ...x }));
  const criar = (ev: FormEvent) => { ev.preventDefault(); void E.enviar(C.recusaDoNovo(n), async () => { const r = await gravar<{ id?: string; titulo?: string }>(C.corpoDoNovo(n)); avisar(C.avisoDoNovo(r.titulo), { ms: 5000 }); if (n.tipo === 'reuniao') avisar(C.AVISO_DA_REUNIAO, { tipo: 'info', ms: 9000 }); aoGravar({ dia: n.dia, sel: r.id }); aoFechar(); }); };
  return (
    <Janela titulo="Novo na agenda" sub="Entra no Google Agenda da Vybe" largura={520} aoFechar={aoFechar}>
      <form className="v3-aj" onSubmit={criar}>
        <input className="v3-aj-titulo" data-foco="" placeholder="Título (ex.: Reunião de pauta)" maxLength={200} aria-label="Título" value={n.titulo} onChange={(x) => p({ titulo: x.target.value })} />
        <div className="v3-rd-abas" role="group" aria-label="Tipo">{(['captacao', 'reuniao', 'outro'] as C.Tipo[]).map((t) => <button key={t} type="button" className="v3-ficha" aria-pressed={n.tipo === t} onClick={() => p({ tipo: t })}>{C.TIPOS[t]}</button>)}</div>
        <div className="v3-aj-tres"><Campo nome="Dia"><input type="date" required value={n.dia} onChange={(x) => p({ dia: x.target.value })} /></Campo><Campo nome="Começa"><input type="time" value={n.inicio} onChange={(x) => p({ inicio: x.target.value, fim: C.maisHoras(x.target.value, 1) })} /></Campo><Campo nome="Termina"><input type="time" value={n.fim} onChange={(x) => p({ fim: x.target.value })} /></Campo></div>
        <Campo nome="Cliente (opcional; obrigatório na captação)"><select value={n.cliente_id} onChange={(x) => p({ cliente_id: x.target.value })}><option value="">Sem cliente</option>{clientes.map((k) => <option key={String(k.id)} value={String(k.id)}>{k.nome}</option>)}</select></Campo>
        <Campo nome="Local (opcional)"><input maxLength={300} value={n.local} onChange={(x) => p({ local: x.target.value })} /></Campo>
        <Erro texto={E.erro} />
        <div className="v3-aj-pe"><button type="button" className="v3-dm-link" onClick={() => aoPedir({ tipo: 'montar', cliente: n.cliente_id || undefined, dia: n.dia, inicio: n.inicio })}>Captação com peças…</button><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={E.indo}>{E.indo ? 'Criando…' : 'Criar'}</button></div>
      </form>
    </Janela>);
}

function Montar({ pedido, D, hoje, clientes, aoFechar, aoGravar, aoCadastrar }: { pedido: Extract<Pedido, { tipo: 'montar' }> } & Comum) {
  const evento = pedido.evento || null, [m, setM] = useState(() => C.montarInicial(D, hoje, pedido)), E = useEnvio(), p = (x: Partial<C.Montar>) => setM((v) => ({ ...v, ...x }));
  const F = C.fila(D, hoje), nomeDe = (id: string) => clientes.find((k) => String(k.id) === id)?.nome || F.find((g) => String(g.cliente.id) === id)?.cliente.nome || '', nome = nomeDe(m.cliente_id), T = C.textosDeMontar(evento, nome);
  const daFila = C.pendentesDo(D, hoje, m.cliente_id, evento), outras = useConsulta<{ pecas?: C.PecaDaFila[] }>(m.cliente_id ? `${CAMINHO}&acao=ligaveis&cliente=${encodeURIComponent(m.cliente_id)}` : null, { validade: 30_000 });
  const mais = (outras.dados?.pecas || []).filter((x) => !daFila.some((y) => String(y.id) === String(x.id)));
  const alternar = (id: string) => p({ pecas: m.pecas.includes(id) ? m.pecas.filter((x) => x !== id) : [...m.pecas, id] });
  const trocarCliente = (id: string) => setM((v) => ({ ...v, cliente_id: id, pecas: C.pendentesDo(D, hoje, id, evento).map((x) => String(x.id)) }));
  const linha = (x: C.PecaDaFila) => <label key={x.id} className="v3-aj-peca"><input type="checkbox" checked={m.pecas.includes(String(x.id))} onChange={() => alternar(String(x.id))} /><span><b>{C.nomeDaPeca(x.titulo)}</b><small>{C.linhaDaEscolha(x, hoje)}</small></span></label>;
  const salvar = (ev: FormEvent) => { ev.preventDefault(); void E.enviar(C.recusaDeMontar(m, evento), async () => { const r = await gravar<{ id?: number; avisos?: string[] }>(C.corpoDeMontar(m, evento)); avisar(C.avisoDeMontar(evento, r.avisos), { tipo: r.avisos?.length ? 'info' : 'ok', ms: 6000 }); void atualizarPecas(); aoGravar({ dia: evento ? evento.dia : m.dia, sel: evento?.id }); aoFechar(); }); };
  const semCliente = !evento?.cliente_id && pedido.cliente == null, restantes = clientes.filter((k) => !F.some((g) => String(g.cliente.id) === String(k.id)));
  return (
    <Janela titulo={T.titulo} sub={T.sub} largura={620} aoFechar={aoFechar}>
      <form className="v3-aj" onSubmit={salvar}>
        {semCliente && <Campo nome="Cliente"><select data-foco="" value={m.cliente_id} onChange={(x) => trocarCliente(x.target.value)}><option value="">Escolha o cliente</option>{F.filter((g) => g.cliente.id !== '').map((g) => <option key={String(g.cliente.id)} value={String(g.cliente.id)}>{g.cliente.nome} ({C.pl(g.pecas.length, 'peça', 'peças')})</option>)}{restantes.map((k) => <option key={String(k.id)} value={String(k.id)}>{k.nome}</option>)}</select></Campo>}
        {m.cliente_id && (<section className="v3-aj-lista" aria-label="Peças"><b>Peças ({m.pecas.length})</b>
          {daFila.map(linha)}
          {outras.carregando && !outras.dados ? <small>Buscando as outras peças de {nome}…</small> : outras.erro && !outras.dados ? <small>Não deu para buscar as outras peças: {outras.erro.message} <button type="button" className="v3-dm-link" onClick={outras.recarregar}>Tentar de novo</button></small>
            : mais.length ? <><small>Outras peças de {nome} ainda não finalizadas. Marque as que vão nesta captação:</small>{mais.map(linha)}</> : <small>Nenhuma {daFila.length ? 'outra ' : ''}peça de {nome} por fazer. Se vai gravar algo novo, cadastre abaixo.</small>}
          <button type="button" className="v3-dm-link" onClick={() => { aoFechar(); aoCadastrar(nome); }}>+ Cadastrar peça nova de {nome}</button>
        </section>)}
        {evento ? <p className="v3-aj-nota"><b>{T.noGoogle}</b> · Já está no Google Agenda. As peças entram nessa captação, sem criar outro evento.</p> : (<>
          <div className="v3-aj-tres"><Campo nome="Dia"><input type="date" required min={hoje} value={m.dia} onChange={(x) => p({ dia: x.target.value })} /></Campo><Campo nome="Começa"><input type="time" value={m.inicio} onChange={(x) => p({ inicio: x.target.value, fim: C.maisHoras(x.target.value, 2) })} /></Campo><Campo nome="Termina"><input type="time" value={m.fim} onChange={(x) => p({ fim: x.target.value })} /></Campo></div>
          <Campo nome="Local"><input maxLength={300} placeholder="Ex.: no restaurante, estúdio da Vybe" value={m.local} onChange={(x) => p({ local: x.target.value })} /></Campo></>)}
        <Campo nome="Observação"><textarea rows={2} maxLength={2000} placeholder="O que levar, quem acompanha…" value={m.observacao} onChange={(x) => p({ observacao: x.target.value })} /></Campo>
        <Erro texto={E.erro} />
        <div className="v3-aj-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={E.indo}>{E.indo ? 'Salvando…' : T.botao}</button></div>
      </form>
    </Janela>);
}

function Reagendar({ e, aoFechar, aoGravar }: { e: C.Evento } & Comum) {
  const [x, setX] = useState(() => C.reagendarInicial(e)), E = useEnvio(), T = C.textosDeReagendar(e);
  const salvar = (ev: FormEvent) => { ev.preventDefault(); void E.enviar(C.recusaDeReagendar(x), async () => { const r = await gravar(C.corpoDeReagendar(e, x)); avisar(C.avisoDeReagendar(x, r.avisos), { tipo: r.avisos?.length ? 'info' : 'ok', ms: 6000 }); aoGravar({ dia: x.dia, sel: e.id }); aoFechar(); }); };
  return (
    <Janela titulo="Reagendar" sub={T.sub} largura={480} aoFechar={aoFechar}>
      <form className="v3-aj" onSubmit={salvar}>
        <div className="v3-aj-tres"><Campo nome="Novo dia"><input type="date" data-foco="" value={x.dia} onChange={(v) => setX({ ...x, dia: v.target.value })} /></Campo><Campo nome="Começa"><input type="time" value={x.inicio} onChange={(v) => setX({ ...x, inicio: v.target.value })} /></Campo><Campo nome="Termina"><input type="time" value={x.fim} onChange={(v) => setX({ ...x, fim: v.target.value })} /></Campo></div>
        <p className="v3-aj-nota">{T.nota}</p><Erro texto={E.erro} />
        <div className="v3-aj-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={E.indo}>{E.indo ? 'Reagendando…' : 'Reagendar'}</button></div>
      </form>
    </Janela>);
}

function NaoGravou({ e, aoFechar, aoGravar, aoPedir }: { e: C.Evento } & Comum) {
  const T = C.naoGravou(e), E = useEnvio();
  const tirar = () => void E.enviar('', async () => { const r = await gravar(C.CORPO.apagar(e)); avisar(r.avisos?.[0] || 'Tirado da agenda.', { ms: 5000 }); void atualizarPecas(); aoGravar({ sel: '' }); aoFechar(); });
  return (
    <Janela titulo={T.titulo} sub={C.partesDoTitulo(e).nome} largura={460} aoFechar={aoFechar}>
      <div className="v3-aj">
        <button type="button" className="v3-aj-opcao" data-foco="" onClick={() => aoPedir({ tipo: 'reagendar', evento: e })}><b>{T.remarcar[0]}</b><small>{T.remarcar[1]}</small></button>
        <button type="button" className="v3-aj-opcao" disabled={E.indo} onClick={tirar}><b>{T.tirar[0]}</b><small>{T.tirar[1]}</small></button>
        <Erro texto={E.erro} />
      </div>
    </Janela>);
}

function Fechar({ e, D, hoje, aoFechar, aoGravar }: { e: C.Evento } & Comum) {
  const [f, setF] = useState(() => C.fecharInicial(e)), E = useEnvio(), p = (x: Partial<C.Fechar>) => setF((v) => ({ ...v, ...x })), L = C.pecasDeFechar(e, D, hoje), cliente = e.cliente || C.partesDoTitulo(e).nome, idDoCliente = e.nossa?.cliente_id ?? e.cliente_id;
  const [verOutras, setVerOutras] = useState(false);
  const outras = useConsulta<{ pecas?: (C.PecaDaFila & { tem_material?: boolean; captacao_chave?: string })[] }>(verOutras && idDoCliente ? `${CAMINHO}&acao=outras&cliente=${encodeURIComponent(String(idDoCliente))}` : null, { validade: 30_000 });
  const conhecidas = [...L.ligadas, ...L.esperando], mais = (outras.dados?.pecas || []).filter((x) => !conhecidas.some((y) => String(y.id) === String(x.id)));
  const alternar = (id: string) => p({ gravadas: f.gravadas.includes(id) ? f.gravadas.filter((x) => x !== id) : [...f.gravadas, id] });
  const edicaoDe = (id: string) => f.edicoes.find((x) => x.id === id);
  const editar = (x: C.PecaDaCaptacao) => { const id = String(x.id); p({ edicoes: edicaoDe(id) ? f.edicoes.filter((y) => y.id !== id || y.titulo.trim() !== x.titulo || (y.veiculacao || '') !== (x.veiculacao || '')) : [...f.edicoes, { id, titulo: x.titulo, veiculacao: x.veiculacao || '' }] }); };
  const mudar = (id: string, x: Partial<C.Edicao>) => p({ edicoes: f.edicoes.map((y) => (y.id === id ? { ...y, ...x } : y)) });
  const [editando, setEditando] = useState<string[]>([]);
  const linha = (x: C.PecaDaCaptacao & { sem_material?: boolean }, travada = false, podeEditar = true) => { const id = String(x.id), ed = edicaoDe(id), aberta = editando.includes(id); return (
    <div key={id} className="v3-aj-peca" data-editando={aberta ? '' : undefined}>
      <input type="checkbox" checked={travada || f.gravadas.includes(id)} disabled={travada} aria-label={`${x.titulo}: gravada`} onChange={() => alternar(id)} />
      <span><b>{C.nomeDaPeca(ed?.titulo || x.titulo)}</b><small>{travada ? 'já marcada como gravada' : [x.formato, x.status, C.prazoDaPeca(x, hoje).texto].filter(Boolean).join(' · ')}</small></span>
      {podeEditar && <button type="button" className="v3-dm-link" title="Gravou diferente? Mude o título ou o dia de ir ao ar" onClick={() => { if (!aberta && !ed) editar(x); setEditando((l) => (aberta ? l.filter((y) => y !== id) : [...l, id])); }}>{aberta ? 'Pronto' : 'Editar'}</button>}
      {aberta && ed && <div className="v3-aj-edita"><input maxLength={200} aria-label="Título" value={ed.titulo} onChange={(v) => mudar(id, { titulo: v.target.value })} /><Campo nome="Vai ao ar"><input type="date" value={ed.veiculacao} onChange={(v) => mudar(id, { veiculacao: v.target.value })} /></Campo></div>}
    </div>); };
  const nova = (i: number, x: Partial<C.Nova>) => p({ novas: f.novas.map((n, k) => (k === i ? { ...n, ...x } : n)) });
  const destinoDe = (formato: string) => { const d = destino('producao', formato, true, true); return { grupo_id: d.grupo, status: chaveDe(d.status), responsaveis: d.equipe.map(String) }; };
  const fechar = (ev: FormEvent) => { ev.preventDefault(); void E.enviar(C.recusaDeFechar(f), async () => {
    if (!f.drive.trim() && (await perguntar({ titulo: C.PERGUNTA_SEM_DRIVE.titulo, texto: C.PERGUNTA_SEM_DRIVE.texto, confirmar: 'Fechar sem o Drive' })) === null) return;
    const r = await gravar<{ gravadas?: number; novas?: number; soltas?: number; com_drive?: number; avisos?: string[] }>(C.corpoDeFechar(e, f, destinoDe));
    // As edições de título e de dia saem depois, uma a uma; a gravação já está fechada se alguma falhar.
    const falhas: string[] = []; let editadas = 0;
    for (const x of f.edicoes) { const antes = conhecidas.find((y) => String(y.id) === x.id); if (!antes) continue; const corpos = C.corposDaEdicao(x, antes); if (!corpos.length) continue;
      try { for (const c of corpos) await gravarNaPeca(c); editadas += 1; } catch (erro) { falhas.push(`“${antes.titulo}”: ${mensagemDe(erro)}`); } }
    avisar(C.avisoDeFechar(r, editadas, falhas), { tipo: falhas.length || r.avisos?.length ? 'info' : 'ok', ms: 7000 }); void atualizarPecas(); aoGravar({ sel: e.id }); aoFechar(); }); };
  return (
    <Janela titulo="Fechar gravação" sub={C.subDeFechar(e)} largura={660} aoFechar={aoFechar}>
      <form className="v3-aj" onSubmit={fechar}>
        <section className="v3-aj-lista" aria-label="O que foi gravado"><b>O que foi gravado</b>
          {L.ligadas.map((x) => linha(x, Boolean(x.gravado)))}
          {L.esperando.length > 0 && <small>Também esperando captação deste cliente:</small>}{L.esperando.map((x) => linha(x))}
          {!conhecidas.length && <small>Nenhuma peça de {cliente} esperando captação.</small>}
          {!verOutras ? (idDoCliente ? <button type="button" className="v3-dm-link" onClick={() => setVerOutras(true)}>Gravou outra peça de {cliente}? Ver Reels, vídeos e fotos dele</button> : null)
            : outras.carregando && !outras.dados ? <small>Buscando as peças…</small> : outras.erro && !outras.dados ? <small>Não deu para buscar: {outras.erro.message}</small>
              : mais.length ? <><small>Outras peças do cliente (foto e vídeo ainda por fazer):</small>{mais.map((x) => linha({ ...x, status: [x.status, x.tem_material ? 'já tem material' : ''].filter(Boolean).join(' · ') }, false, false))}</> : <small>Não há outras peças de foto ou vídeo deste cliente por fazer. Se gravou algo novo, adicione abaixo.</small>}
        </section>
        <section className="v3-aj-lista" aria-label="Peças novas"><b>Gravou algo que não estava no sistema?</b>
          {f.novas.map((n, i) => <div key={i} className="v3-aj-nova"><input placeholder="Ex.: Abdominal" maxLength={200} aria-label="Título da peça nova" value={n.titulo} onChange={(v) => nova(i, { titulo: v.target.value })} /><select aria-label="Formato" value={n.formato} onChange={(v) => nova(i, { formato: v.target.value })}>{C.FORMATOS_DA_NOVA.map((x) => <option key={x}>{x}</option>)}</select>
            <input type="date" title="Vai ao ar (opcional)" aria-label="Vai ao ar (opcional)" value={n.veiculacao} onChange={(v) => nova(i, { veiculacao: v.target.value })} /><button type="button" className="v3-janela-x" aria-label="Tirar esta peça" onClick={() => p({ novas: f.novas.filter((_, k) => k !== i) })}>×</button></div>)}
          <button type="button" className="v3-dm-link" onClick={() => p({ novas: [...f.novas, { titulo: '', formato: 'Reels', veiculacao: '' }] })}>+ Adicionar peça gravada</button>
          {f.novas.length > 0 && <small>Entra no painel já gravada, com a pasta do Drive, e segue para a edição como qualquer peça cadastrada.</small>}
        </section>
        <Campo nome="Pasta do material no Drive"><input type="url" placeholder="https://drive.google.com/drive/folders/…" value={f.drive} onChange={(v) => p({ drive: v.target.value })} /><small>O link vai para cada peça marcada como material bruto, para a edição achar o arquivo.</small></Campo>
        <Campo nome="Roteiro no Google Docs"><input type="url" placeholder="https://docs.google.com/document/d/…" value={f.roteiro} onChange={(v) => p({ roteiro: v.target.value })} /><small>O link liga o roteiro às peças gravadas e entra na aba Roteiros.</small></Campo>
        <Campo nome="Observação"><textarea rows={2} maxLength={2000} placeholder="Ex.: supino gravado a mais; faltou o depoimento" value={f.observacao} onChange={(v) => p({ observacao: v.target.value })} /></Campo>
        <Erro texto={E.erro} />
        <div className="v3-aj-pe"><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="submit" className="v3-botao" data-tipo="claro" disabled={E.indo}>{E.indo ? 'Fechando…' : 'Fechar gravação'}</button></div>
      </form>
    </Janela>);
}
