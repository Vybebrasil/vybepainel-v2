// GESTÃO › CONTA E EQUIPE, as partes da OPERAÇÃO (inventário gestao-ia-automacoes-conta.md §5.3 e §5.4), só de quem
// administra: Clientes, Opções das fichas, Credenciais e Manutenção. Os textos e as conferências estão em
// regras/contaOperacao.ts; o servidor é quem decide o que cada um pode.
import { useEffect, useState } from 'react';
import { avisar } from '../../casca/avisos';
import { irPara } from '../../casca/rota';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { perguntar } from '../../pecas/Confirmar';
import * as O from '../../regras/contaOperacao.ts';

const rota = (area: string) => `/api/painel?area=${area}`;
const postar = <T = Record<string, unknown>,>(caminho: string, corpo: object) => pedir<T>(caminho, { method: 'POST', body: JSON.stringify(corpo) });
const Estado = ({ lida, oQue }: { lida: { erro?: Error | null; recarregar: () => void }; oQue: string }) => (lida.erro ? <p className="v3-cq-estado">{oQue} não carregou. Nada foi alterado. <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></p> : <p className="v3-cq-estado">Lendo…</p>);
function useGravar(recarregar: () => void) { const [indo, setIndo] = useState('');
  const gravar = async (chave: string, caminho: string, corpo: object, aviso: string | ((r: Record<string, unknown>) => string)) => { if (indo) return; setIndo(chave); try { const r = await postar(caminho, corpo); avisar(typeof aviso === 'string' ? aviso : aviso(r), { ms: 6000 }); recarregar(); } catch (x) { avisar(mensagemDe(x) || 'Não foi possível gravar.', { tipo: 'erro', ms: 6000 }); } finally { setIndo(''); } };
  return { indo, gravar }; }

export function Operacao({ parte }: { parte: O.Parte }) { return parte === 'clientes' ? <Clientes /> : parte === 'opcoes' ? <Opcoes /> : parte === 'credenciais' ? <Credenciais /> : <Manutencao />; }

function Clientes() {
  const lida = useConsulta<{ clientes?: O.Cliente[] }>(rota('clientes'), { validade: 60_000 }), l = lida.dados?.clientes || [], g = useGravar(lida.recarregar), C = O.clientes(l);
  const renomear = async (id: string, nome: string) => { const novo = await perguntar({ titulo: 'Novo nome do cliente', texto: 'O nome muda em todas as telas. O histórico não guarda o nome antigo.', confirmar: 'Renomear', campo: { valor: nome, dica: 'Nome do cliente' } }); if (novo == null) return; const r = O.recusaDoNome(l, id, novo); if (r) { avisar(r, { tipo: 'erro' }); return; } void g.gravar(`r:${id}`, rota('clientes'), O.corpoDeRenomear(id, novo), 'Cliente renomeado.'); };
  const ciclo = async (id: string, nome: string, volta: boolean) => { if (!volta && (await perguntar(O.perguntaDeTirar(nome))) == null) return; void g.gravar(`c:${id}`, rota('clientes'), O.corpoDoCiclo(id, volta), O.avisoDoCiclo(nome, volta)); };
  return (<section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Clientes"><header><h2>Clientes</h2><button type="button" className="v3-botao" data-tipo="claro" onClick={() => irPara('clientes')}>+ Novo cliente</button></header><p className="v3-cl-apoio">{O.TEXTO_DOS_CLIENTES} O cadastro de cliente novo é na Gestão de clientes.</p>
    {!lida.dados ? <Estado lida={lida} oQue="A lista de clientes" /> : !l.length ? <p className="v3-cq-estado">Nenhum cliente cadastrado.</p> : <><p className="v3-cl-apoio">{C.resumo}</p><div className="v3-co-equipe" role="list">{C.linhas.map((c) => <div key={c.id} role="listitem" data-fora={!c.ativo || undefined}><i aria-hidden="true">{c.nome.slice(0, 2).toUpperCase()}</i><p><b>{c.nome}</b><small>{c.sub}</small></p>
      <span><button type="button" className="v3-botao" disabled={Boolean(g.indo)} onClick={() => void renomear(c.id, c.nome)}>Renomear</button><button type="button" className="v3-botao" data-tom={c.ativo ? 'perigo' : undefined} disabled={Boolean(g.indo)} onClick={() => void ciclo(c.id, c.nome, !c.ativo)}>{g.indo === `c:${c.id}` ? 'Aguarde…' : c.ativo ? 'Tirar do painel' : 'Trazer de volta'}</button></span></div>)}</div></>}</section>);
}

function Opcoes() {
  const lida = useConsulta<O.Opcoes>(rota('opcoes'), { validade: 60_000 }), g = useGravar(lida.recarregar), G = lida.dados ? O.opcoes(lida.dados) : [];
  const alternar = async (coluna: string, o: { chave: string; rotulo: string; ativa: boolean }) => { if (o.ativa && (await perguntar(O.perguntaDeDesligar(o.rotulo))) == null) return; void g.gravar(`${coluna}:${o.chave}`, rota('opcoes'), O.corpoDeAlternar(coluna, o.chave), O.avisoDeAlternar(o.rotulo, !o.ativa)); };
  const criar = async (grupo: (typeof G)[number]) => { const nome = await perguntar({ titulo: `Nova opção para "${grupo.titulo}"`, texto: 'Entra nos seletores de todo mundo na hora.', confirmar: 'Criar', campo: { dica: 'Nome da opção (até 40 letras)' } }); if (nome == null) return; const r = O.recusaDaOpcao(grupo.itens, nome); if (r) { avisar(r, { tipo: 'erro' }); return; } void g.gravar(`n:${grupo.coluna}`, rota('opcoes'), O.corpoDeCriar(grupo.coluna, nome), (x) => String(x.aviso || 'Opção criada.')); };
  return (<section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Opções das fichas"><header><h2>Opções das fichas</h2></header><p className="v3-cl-apoio">{O.TEXTO_DAS_OPCOES}</p>
    {!lida.dados ? <Estado lida={lida} oQue="A lista de opções" /> : !G.length ? <p className="v3-cq-estado">Nenhuma lista de opções.</p> : G.map((grupo) => <div key={grupo.coluna} className="v3-co-grupo"><p><b>{grupo.titulo}</b>{grupo.podeCriar ? <button type="button" className="v3-dm-link" disabled={Boolean(g.indo)} onClick={() => void criar(grupo)}>+ nova opção</button> : <small>{grupo.nota}</small>}</p>
      <p className="v3-fo-fichas">{grupo.itens.map((o) => <button key={o.chave} type="button" className="v3-ficha" role="switch" aria-checked={o.ativa} title={o.ativa ? 'Toque para desligar' : 'Toque para ligar'} disabled={Boolean(g.indo)} onClick={() => void alternar(grupo.coluna, o)}>{o.rotulo}{o.soVybe && <small> · só Vybe</small>}</button>)}{!grupo.itens.length && <small>nenhuma opção</small>}</p></div>)}</section>);
}

function Credenciais() {
  const lida = useConsulta<{ acessos?: O.Acesso[] }>(rota('acessos'), { validade: 60_000 }), K = O.credenciais(lida.dados?.acessos || []);
  const [aberta, setAberta] = useState<{ id: string; texto?: string; erro?: string } | null>(null);
  // O documento não fica esquecido na tela: some sozinho depois de dois minutos.
  useEffect(() => { if (!aberta?.texto) return; const t = setTimeout(() => setAberta(null), O.TEMPO_DA_CREDENCIAL); return () => clearTimeout(t); }, [aberta]);
  const ver = async (id: string) => { setAberta({ id }); try { const r = await pedir<{ acesso?: { doc_conteudo?: string } }>(`${rota('acessos')}&id=${encodeURIComponent(id)}`); setAberta({ id, texto: r.acesso?.doc_conteudo || '(documento vazio)' }); } catch (x) { setAberta({ id, erro: mensagemDe(x) || 'Não foi possível abrir.' }); } };
  const copiar = async () => { if (!aberta?.texto) return; try { await navigator.clipboard.writeText(aberta.texto); avisar('Credenciais copiadas.'); } catch { avisar('Não consegui copiar; selecione o texto na tela.', { tipo: 'erro' }); } };
  return (<section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Credenciais dos clientes"><header><h2>Credenciais dos clientes</h2></header><p className="v3-cl-apoio">{K.texto}</p>
    {!lida.dados ? <Estado lida={lida} oQue="A lista de credenciais" /> : !K.linhas.length ? <p className="v3-cq-estado">Nenhum acesso cadastrado.</p> : <div className="v3-co-equipe" role="list">{K.linhas.map((a) => <div key={a.id} role="listitem"><i aria-hidden="true">{a.nome.slice(0, 2).toUpperCase()}</i><p><b>{a.nome}</b><small>{a.sub}</small></p>
      <span>{a.temDocumento && <button type="button" className="v3-botao" aria-expanded={aberta?.id === a.id} onClick={() => (aberta?.id === a.id ? setAberta(null) : void ver(a.id))}>{aberta?.id === a.id ? 'Fechar' : 'Ver credenciais'}</button>}{a.drive && <a className="v3-botao" href={a.drive} target="_blank" rel="noopener noreferrer">Drive ↗</a>}{a.link && <a className="v3-botao" href={a.link} target="_blank" rel="noopener noreferrer">Link ↗</a>}</span>
      {aberta?.id === a.id && <div className="v3-co-doc">{aberta.erro ? <p className="v3-aj-erro" role="alert">Não foi possível abrir. {aberta.erro}</p> : aberta.texto == null ? <p className="v3-cl-apoio">Buscando…</p> : <><pre>{aberta.texto}</pre><p className="v3-co-acoes"><button type="button" className="v3-botao" onClick={() => void copiar()}>Copiar</button><button type="button" className="v3-botao" onClick={() => setAberta(null)}>Fechar</button></p></>}</div>}</div>)}</div>}</section>);
}

function Manutencao() {
  const [previas, setPrevias] = useState<O.Previas | null>(null), [indo, setIndo] = useState('');
  // Em lotes: cada volta libera até 40 arquivos; para quando não falta mais, quando um lote não liberou nada ou no limite.
  const liberar = async () => { if (indo) return; setIndo('previas'); let p = O.PREVIAS_INICIO; setPrevias(p);
    try { for (;;) { const r = await postar<O.Lote>('/api/painel?area=peca&acao=liberar-previas&limite=40', {}); p = O.somarLote(p, r); setPrevias(p); if (!O.continuar(p, r)) break; } avisar(O.avisoDasPrevias(p), { ms: 8000 }); } catch (x) { avisar(`Não foi possível liberar as prévias: ${mensagemDe(x)}`, { tipo: 'erro', ms: 6000 }); } finally { setIndo(''); } };
  const estrutura = async () => { if (indo || (await perguntar(O.perguntaDaEstrutura)) == null) return; setIndo('estrutura'); try { await postar('/api/dominio?action=schema', {}); avisar(O.AVISO_DA_ESTRUTURA, { ms: 6000 }); } catch (x) { avisar(`Não foi possível conferir: ${mensagemDe(x)}`, { tipo: 'erro', ms: 6000 }); } finally { setIndo(''); } };
  return (<section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Manutenção"><header><h2>Manutenção</h2></header><p className="v3-cl-apoio">{O.TEXTO_DA_MANUTENCAO}</p>
    <div className="v3-co-lin"><p><b>Prévias dos arquivos</b><small>Conserta o acervo inteiro de uma vez, em lotes.{previas && indo !== 'previas' ? ` ${O.avisoDasPrevias(previas)}` : ''}</small></p><span><button type="button" className="v3-botao" disabled={Boolean(indo)} onClick={() => void liberar()}>{indo === 'previas' ? `Liberando… ${previas?.liberados || 0} prontas` : 'Liberar prévias antigas'}</button></span></div>
    <div className="v3-co-lin"><p><b>Estrutura do banco</b><small>Cria o que falta de estrutura nova. Não apaga nem altera nada do que já existe.</small></p><span><button type="button" className="v3-botao" disabled={Boolean(indo)} onClick={() => void estrutura()}>{indo === 'estrutura' ? 'Conferindo…' : 'Conferir estrutura do banco'}</button></span></div></section>);
}
