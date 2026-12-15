// GESTÃO › CONTA E EQUIPE (rota `conta`; inventário v3/inventario/gestao-ia-automacoes-conta.md §5). Nesta parte: a
// conta de cada um (foto, senha, WhatsApp, tema, sair) e, para quem administra, a Equipe (cadastrar, liberar, tirar
// acesso, destravar, definir senha, subsolo, reativar). As outras partes da Operação (Clientes, Opções das fichas,
// Credenciais, Manutenção) estão em ./ContaOperacao.tsx. As contas e os textos estão em regras/conta.ts.
import { motion } from 'motion/react';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { avisar } from '../../casca/avisos';
import { trocarTema, useTema } from '../../casca/tema';
import { mensagemDe } from '../../dados/acoes';
import { pedir, useConsulta } from '../../dados/api';
import { useSessao } from '../../dados/sessao';
import { cascata, chega } from '../../motor/movimento';
import { perguntar } from '../../pecas/Confirmar';
import { Janela } from '../../pecas/Janela';
import * as C from '../../regras/conta.ts';
import '../telas.css';
import '../demandas/demandas.css';
import '../fornecedores/fornecedores.css';
import '../clientes/clientes.css';
import '../carteira/carteira.css';
import '../comercial/comercial.css';
import '../financas/financas.css';
import './gestao.css';
import { Operacao } from './ContaOperacao';
import { PARTES, TITULO, type Parte } from '../../regras/contaOperacao.ts';

const ROTA = '/api/painel?area=conta', PESSOAS = '/api/painel?area=pessoas', VINCULO = '/api/painel?area=assistente&consulta=';
const postar = <T = Record<string, unknown>,>(rota: string, corpo: object) => pedir<T>(rota, { method: 'POST', body: JSON.stringify(corpo) });
const TEMAS = [['fume', 'Fumê'], ['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Auto']] as const;
const emBase64 = (f: File) => new Promise<string>((ok, falha) => { const l = new FileReader(); l.onload = () => ok(String(l.result).split(',')[1] || ''); l.onerror = () => falha(new Error('Não deu para ler a imagem.')); l.readAsDataURL(f); });

export default function Conta() {
  const { estado, sair } = useSessao(), sessao = estado.fase === 'dentro' ? estado.pessoa : null, perfil = useConsulta<{ pessoa?: C.Eu }>(ROTA, { validade: 60_000 }), eu: C.Eu | null = perfil.dados?.pessoa || (sessao as C.Eu | null);
  const [comoTime, setComoTime] = useState(false), [parte, setParte] = useState<'inicio' | 'equipe' | Parte>('inicio'), [ajuda, setAjuda] = useState(false), admin = Boolean(eu?.admin) && !comoTime;
  const equipe = useConsulta<{ pessoas?: C.Pessoa[] }>(admin ? PESSOAS : null, { validade: 60_000 }), zap = useConsulta<C.Vinculo>(`${VINCULO}vinculacao_status`, { validade: 60_000 });
  const [codigo, setCodigo] = useState<C.Codigo | null>(null), [zapIndo, setZapIndo] = useState(false), [zapErro, setZapErro] = useState(''), arquivo = useRef<HTMLInputElement>(null), [fotoIndo, setFotoIndo] = useState(false);
  if (!eu) return <section className="v3-fo v3-ca"><p className="v3-cq-estado">Carregando a conta…</p></section>;

  const V = C.vinculo(zap.dados, zap.carregando, zap.erro ? mensagemDe(zap.erro) : ''), F = C.fala(eu, V, comoTime), pessoas = equipe.dados?.pessoas || null;
  const conectar = async () => { if (zapIndo) return; setZapErro(''); setZapIndo(true); try { const r = await postar<Partial<C.Codigo>>(`${VINCULO}vinculacao_iniciar`, {}); if (!C.codigoValido(r, Date.now())) throw new Error('Código recebido inválido. Tente novamente.'); setCodigo(r); avisar('Código gerado. Depois de enviar para o VYBES, toque em "Já enviei o código".', { ms: 7000 }); } catch (x) { setZapErro(mensagemDe(x)); } finally { setZapIndo(false); } };
  const desconectar = async (perguntarAntes: boolean) => { if (zapIndo || (perguntarAntes && (await perguntar(C.PERGUNTA_DE_DESCONECTAR)) == null)) return; setZapErro(''); setZapIndo(true); try { await postar(`${VINCULO}vinculacao_revogar`, {}); setCodigo(null); avisar('Vínculos revogados e códigos pendentes invalidados.'); zap.recarregar(); } catch (x) { setZapErro(mensagemDe(x)); } finally { setZapIndo(false); } };
  const copiar = async () => { if (!codigo) return; try { await navigator.clipboard.writeText(codigo.codigo); avisar('Código copiado.'); } catch { avisar('Selecione o código e copie com o teclado.'); } };
  const acaoDoZap = () => (V.botao === 'Conectar' ? void conectar() : V.botao === 'Desconectar' ? void desconectar(true) : zap.recarregar());
  const escolher = async (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f || fotoIndo) return; const r = C.recusaDaFoto(f); if (r) { avisar(r, { tipo: 'erro' }); return; } setFotoIndo(true);
    try { await postar(ROTA, { foto: await emBase64(f), nome: f.name }); avisar('Foto atualizada. Ela aparece para o time no próximo carregamento.'); perfil.recarregar(); } catch (x) { avisar(`Não foi possível enviar: ${mensagemDe(x)}`, { tipo: 'erro' }); } finally { setFotoIndo(false); } };
  const acaoDaFala = (a: string) => (a === 'Voltar' ? setComoTime(false) : a === 'Conectar' ? void conectar() : arquivo.current?.click());

  return (
    <motion.section className="v3-fo v3-ca v3-fu v3-fn v3-an v3-ge v3-co" variants={cascata()} initial="fora" animate="dentro" aria-label={`Gestão: ${C.titulo(admin)}`}>
      <motion.header className="v3-hoje-topo v3-fn-topo" variants={chega}><div><h1>{parte === 'equipe' ? 'Equipe' : parte === 'inicio' ? C.titulo(admin) : TITULO[parte]}</h1><p>{parte === 'equipe' ? 'quem entra no painel e com que acesso' : parte === 'inicio' ? C.frase(admin, pessoas) : 'Operação · quem administra'}</p></div>
        <div className="v3-hoje-topo-lado">{parte !== 'inicio' && <button type="button" className="v3-botao" onClick={() => setParte('inicio')}>‹ Conta e equipe</button>}{eu.admin && parte === 'inicio' && <button type="button" className="v3-botao" aria-pressed={comoTime} onClick={() => setComoTime(!comoTime)}>{comoTime ? 'Voltar à minha visão' : 'Ver como o time vê'}</button>}<button type="button" className="v3-botao" aria-expanded={ajuda} onClick={() => setAjuda(!ajuda)}>Como funciona</button></div></motion.header>
      <motion.div className="v3-ca-main v3-fn-main v3-an-main" variants={chega}>
        {ajuda && <div className="v3-folha v3-ca-ajuda" role="note"><b>Como funciona</b><p>{C.AJUDA[0]}</p>{eu.admin && <p>{C.AJUDA[1]}</p>}</div>}
        {parte === 'equipe' && admin ? <Equipe eu={eu} lida={equipe} /> : parte !== 'inicio' && parte !== 'equipe' && admin ? <Operacao parte={parte} />
        : <div className="v3-ge-agencia"><div className="v3-co-meio" data-admin={admin || undefined}>
          <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Perfil"><div className="v3-co-quem">{eu.foto_url ? <img src={eu.foto_url} alt="" /> : <i aria-hidden="true">{C.iniciais(eu.nome)}</i>}<p title="Nome e e-mail vêm do cadastro da equipe"><b>{eu.nome}</b><small>{eu.email}</small></p><em className="v3-ta-selo">{C.papelDe(eu)}</em></div>
            <div className="v3-co-lin"><p><b>Foto</b><small>{C.NOTA_DA_FOTO}</small></p><span>{!eu.foto_url && <em className="v3-ta-selo" data-tom="alerta">sem foto</em>}<button type="button" className="v3-botao" disabled={fotoIndo} onClick={() => arquivo.current?.click()}>{fotoIndo ? 'Enviando…' : 'Escolher'}</button><input ref={arquivo} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label="Escolher a foto" onChange={(e) => void escolher(e)} /></span></div>
            <MinhaSenha />
            <div className="v3-co-lin"><p><b>WhatsApp</b><small>o vínculo com o seu número · {V.explica}</small></p><span><em className="v3-ta-selo" data-tom={V.situacao === 'conectado' ? 'pronto' : V.pendente ? 'alerta' : undefined}>{V.situacao}</em>{!codigo && V.botao && <button type="button" className="v3-botao" disabled={zapIndo || V.desligado} onClick={acaoDoZap}>{zapIndo ? 'Aguarde…' : V.botao}</button>}</span></div>
            {codigo && <div className="v3-co-codigo"><label><b>Seu código temporário</b><input readOnly value={codigo.codigo} onFocus={(e) => e.target.select()} /></label><p className="v3-cl-apoio">{C.notaDoCodigo(codigo)}</p><p className="v3-co-acoes"><button type="button" className="v3-botao" onClick={() => void copiar()}>Copiar código</button><button type="button" className="v3-botao" data-tipo="claro" onClick={() => { setCodigo(null); zap.recarregar(); }}>Já enviei o código</button><button type="button" className="v3-botao" disabled={zapIndo} onClick={() => void desconectar(false)}>Cancelar o código</button></p></div>}
            {zapErro && <p className="v3-aj-erro" role="alert">{zapErro}</p>}
            <div className="v3-co-lin"><p><b>Tema</b><small>só para você, neste navegador</small></p><Tema /></div></section>
          {admin && <>
            <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Equipe"><header><h2>Equipe</h2><button type="button" className="v3-dm-link" onClick={() => setParte('equipe')}>abrir a equipe</button></header>
              {equipe.erro && !pessoas ? <p className="v3-cq-estado">A equipe não carregou. Nada foi alterado. <button type="button" className="v3-dm-link" onClick={equipe.recarregar}>Tentar de novo</button></p> : !pessoas ? <p className="v3-cq-estado">Lendo a equipe…</p> : <ResumoDaEquipe l={pessoas} euId={String(eu.id)} abrir={() => setParte('equipe')} />}</section>
            <section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Operação"><header><h2>Operação</h2><small>quem administra</small></header>
              <button type="button" className="v3-cq-item" onClick={() => setParte('equipe')}><span><b>Equipe</b></span><small>acessos, senhas e subsolo</small></button>{PARTES.map((x) => <button key={x.id} type="button" className="v3-cq-item" onClick={() => setParte(x.id)}><span><b>{x.nome}</b></span><small>{x.sub}</small></button>)}</section></>}
        </div>
        <aside className="v3-ge-consulta" aria-label="Consulta">
          {F.laranja ? <section className="v3-borda-luz v3-acao" aria-label="VYBES: a sua conta"><div className="v3-borda-luz-dentro v3-guia v3-ge-laranja"><small>VYBES · a sua conta</small><p>{F.numero && <b className="v3-num">{F.numero}</b>}<span>{F.frase}</span></p><p className="v3-ge-apoio">{F.apoio}</p><p className="v3-ge-botoes">{F.acoes.map((a) => <button key={a} type="button" className="v3-botao" data-tipo="claro" disabled={a === 'Conectar' && zapIndo} onClick={() => acaoDaFala(a)}>{a}</button>)}</p></div></section>
          : <section className="v3-folha v3-cq-bloco" aria-label="VYBES: a sua conta"><header><h2>VYBES · a sua conta</h2></header><p className="v3-cl-apoio"><b>{F.frase}</b> {F.apoio}</p></section>}
          <section className="v3-folha v3-cq-bloco" aria-label="Por que conferir o WhatsApp"><header><h2>Por que conferir o WhatsApp</h2></header><p className="v3-cl-apoio">É pelo número que o VYBES sabe que é você no grupo e libera o que só você pode pedir.</p></section>
          <section className="v3-folha v3-cq-bloco" aria-label="Atalhos"><header><h2>Atalhos</h2></header><button type="button" className="v3-cq-item" onClick={() => void sair()}><span><b>Sair da conta</b></span><small>neste navegador</small></button></section>
        </aside></div>}
      </motion.div>
    </motion.section>
  );
}

function Tema() { const tema = useTema(); return <span className="v3-seg" role="radiogroup" aria-label="Tema">{TEMAS.map(([id, nome]) => <button key={id} type="button" role="radio" aria-checked={tema === id} aria-pressed={tema === id} onClick={() => trocarTema(id)}>{tema === id && <span className="v3-seg-marca" />}<span>{nome}</span></button>)}</span>; }

// A própria senha: atual, nova e a repetição, com rótulo. Errar a atual conta como tentativa de entrada (a tela avisa).
function MinhaSenha() {
  const [aberta, setAberta] = useState(false), [s, setS] = useState<C.Senha>(C.SENHA_VAZIA), [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const salvar = async (e: FormEvent) => { e.preventDefault(); const r = C.recusaDaSenha(s); if (r) { setErro(r); return; } if (indo) return; setErro(''); setIndo(true);
    try { await postar(ROTA, C.corpoDaSenha(s)); avisar('Senha trocada.'); setS(C.SENHA_VAZIA); setAberta(false); } catch (x) { setErro(C.erroDaSenha(mensagemDe(x))); } finally { setIndo(false); } };
  return (<><div className="v3-co-lin"><p><b>Senha</b><small>só você troca</small></p><span><button type="button" className="v3-botao" aria-expanded={aberta} onClick={() => { setAberta(!aberta); setErro(''); setS(C.SENHA_VAZIA); }}>{aberta ? 'Cancelar' : 'Trocar'}</button></span></div>
    {aberta && <form className="v3-fo-form v3-mv-form v3-co-senha" onSubmit={(e) => void salvar(e)} aria-label="Trocar a senha"><label><b>Senha atual</b><input type="password" autoComplete="current-password" value={s.atual} onChange={(e) => setS({ ...s, atual: e.target.value })} /></label>
      <div className="v3-fu-par"><label><b>Nova senha</b><input type="password" autoComplete="new-password" placeholder="mínimo de 8 caracteres" value={s.nova} onChange={(e) => setS({ ...s, nova: e.target.value })} /></label><label><b>Repita a nova</b><input type="password" autoComplete="new-password" value={s.repete} onChange={(e) => setS({ ...s, repete: e.target.value })} /></label></div>
      <p className="v3-cl-apoio">{C.AVISO_DA_TRAVA}</p>{erro && <p className="v3-aj-erro" role="alert">{erro}</p>}<p className="v3-fo-pe"><button type="submit" className="v3-botao" data-tipo="claro" disabled={indo}>{indo ? 'Salvando…' : 'Salvar a senha'}</button></p></form>}</>);
}

function ResumoDaEquipe({ l, euId, abrir }: { l: C.Pessoa[]; euId: string; abrir: () => void }) {
  const R = C.resumoDaEquipe(l, euId);
  return (<><p className="v3-cl-apoio">{R.cabeca}</p>{R.vazio ? <p className="v3-cq-estado"><b>{R.vazio.titulo}.</b> {R.vazio.texto} <button type="button" className="v3-dm-link" onClick={abrir}>Novo colaborador</button></p>
    : <div className="v3-co-gente">{R.linhas.map((p) => <p key={p.id}><i aria-hidden="true">{p.iniciais}</i><span>{p.nome}</span>{p.papel && <em className="v3-ta-selo">{p.papel}</em>}{p.voce && <small>você</small>}</p>)}</div>}</>);
}

type Aberta = { tipo: 'novo' } | { tipo: 'senha' | 'subsolo'; p: C.Pessoa } | null;
function Equipe({ eu, lida }: { eu: C.Eu; lida: { dados?: { pessoas?: C.Pessoa[] }; erro?: Error | null; carregando: boolean; recarregar: () => void } }) {
  const [aberta, setAberta] = useState<Aberta>(null), [indo, setIndo] = useState(''), [mais, setMais] = useState(''), l = lida.dados?.pessoas || [], agora = Date.now();
  const rodar = async (chave: string, corpo: object, aviso: string) => { if (indo) return; setIndo(chave); try { await postar(PESSOAS, corpo); avisar(aviso); setMais(''); lida.recarregar(); } catch (x) { avisar(mensagemDe(x) || 'Não foi possível gravar.', { tipo: 'erro', ms: 6000 }); } finally { setIndo(''); } };
  const fazer = async (a: C.Acao, p: C.Pessoa) => { if (a === 'senha' || a === 'subsolo') { setAberta({ tipo: a, p }); return; }
    if (a === 'bloquear' && (await perguntar(C.perguntaDeBloquear(p))) == null) return; if (a === 'reativar' && (await perguntar(C.perguntaDeReativar(p))) == null) return;
    void rodar(`${a}:${p.id}`, a === 'reativar' ? C.corpoDeReativar(p) : C.corpoDaAcao(a as 'destravar' | 'liberar' | 'bloquear', p), C.avisoDaAcao(a, p)); };
  return (<><section className="v3-folha v3-cq-bloco v3-ge-bloco" aria-label="Equipe"><header><h2>Equipe</h2><button type="button" className="v3-botao" data-tipo="claro" onClick={() => setAberta({ tipo: 'novo' })}>Novo colaborador</button></header><p className="v3-cl-apoio">{C.TEXTO_DA_EQUIPE}</p>
    {lida.erro && !lida.dados ? <p className="v3-cq-estado">A equipe não carregou. Nada foi alterado. <button type="button" className="v3-dm-link" onClick={lida.recarregar}>Tentar de novo</button></p> : !lida.dados ? <p className="v3-cq-estado">Lendo a equipe…</p> : !l.length ? <p className="v3-cq-estado">Nenhuma pessoa cadastrada.</p>
    : <div className="v3-co-equipe" role="list">{l.map((p) => { const x = C.linhaDaPessoa(p, eu, agora); return (<div key={x.id} role="listitem" data-fora={x.fora || undefined}><i aria-hidden="true">{x.iniciais}</i>
      <p><b>{x.nome}{x.etiquetas.map((e) => <em key={e} className="v3-ta-selo">{e}</em>)}</b><small>{x.email}</small><small>{x.situacao}{x.travada && <strong> · travado por erro de senha</strong>}{x.aviso && ` · ${x.aviso}`}</small></p>
      <span>{x.principal && <button type="button" className="v3-botao" disabled={Boolean(indo)} onClick={() => void fazer(x.principal!, p)}>{indo === `${x.principal}:${x.id}` ? 'Aguarde…' : C.nomeDaAcao(x.principal)}</button>}
        {x.mais.length > 0 && <button type="button" className="v3-botao" aria-expanded={mais === x.id} onClick={() => setMais(mais === x.id ? '' : x.id)}>Mais</button>}</span>
      {mais === x.id && <p className="v3-co-mais">{x.mais.map((a) => <button key={a} type="button" className="v3-botao" data-tom={a === 'subsolo' || a === 'bloquear' ? 'perigo' : undefined} disabled={Boolean(indo)} onClick={() => void fazer(a, p)}>{C.nomeDaAcao(a)}</button>)}</p>}</div>); })}</div>}
    <p className="v3-cl-apoio">{C.NAO_DA}</p></section>
    {aberta?.tipo === 'novo' && <NovoColaborador aoFechar={() => setAberta(null)} aoGravar={lida.recarregar} />}
    {aberta?.tipo === 'senha' && <SenhaDeOutro p={aberta.p} aoFechar={() => setAberta(null)} aoGravar={lida.recarregar} />}
    {aberta?.tipo === 'subsolo' && <Subsolo p={aberta.p} aoFechar={() => setAberta(null)} aoGravar={lida.recarregar} />}</>);
}

function useEnvio(aoGravar: () => void, aoFechar: () => void) { const [erro, setErro] = useState(''), [indo, setIndo] = useState(false);
  const enviar = async <T,>(recusa: string, corpo: object, aviso: (r: T) => string) => { if (recusa) { setErro(recusa); return; } if (indo) return; setErro(''); setIndo(true); try { const r = await postar<T>(PESSOAS, corpo); avisar(aviso(r), { ms: 6000 }); aoGravar(); aoFechar(); } catch (x) { setErro(mensagemDe(x) || 'Não foi possível gravar.'); } finally { setIndo(false); } };
  return { erro, indo, enviar }; }

function NovoColaborador({ aoFechar, aoGravar }: { aoFechar: () => void; aoGravar: () => void }) {
  const [n, setN] = useState<C.Novo>(C.NOVO_VAZIO), e = useEnvio(aoGravar, aoFechar), mandar = () => void e.enviar<{ ja_existia?: boolean; reativado?: boolean }>(C.recusaDoNovo(n), C.corpoDoNovo(n), (r) => C.avisoDoNovo(n.nome.trim(), r));
  return (<Janela titulo="Novo colaborador" sub="Quem chega no time?" aoFechar={aoFechar} pe={<><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={e.indo} onClick={mandar}>{e.indo ? 'Cadastrando…' : 'Cadastrar'}</button></>}>
    <form className="v3-fo-form v3-mv-form" onSubmit={(x) => { x.preventDefault(); mandar(); }} aria-label="Novo colaborador"><p className="v3-cl-apoio">{C.TEXTO_DO_NOVO}</p>
      <label><b>Nome</b><input data-foco="" maxLength={120} value={n.nome} onChange={(x) => setN({ ...n, nome: x.target.value })} /></label><label><b>E-mail (é o login)</b><input type="email" autoComplete="off" value={n.email} onChange={(x) => setN({ ...n, email: x.target.value })} /></label>
      <label><b>Papel</b><input maxLength={80} placeholder="Design, Vídeo, Atendimento…" value={n.papel} onChange={(x) => setN({ ...n, papel: x.target.value })} /></label>{e.erro && <p className="v3-aj-erro" role="alert">{e.erro}</p>}</form></Janela>);
}
function SenhaDeOutro({ p, aoFechar, aoGravar }: { p: C.Pessoa; aoFechar: () => void; aoGravar: () => void }) {
  const [s, setS] = useState<C.SenhaDeOutro>({ senha: '', repete: '' }), e = useEnvio(aoGravar, aoFechar), mandar = () => void e.enviar(C.recusaDaSenhaDeOutro(s), C.corpoDaSenhaDeOutro(p, s), () => C.avisoDaAcao('senha', p));
  return (<Janela titulo={`Nova senha para ${p.nome}`} sub={p.email} aoFechar={aoFechar} pe={<><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="button" className="v3-botao" data-tipo="claro" disabled={e.indo} onClick={mandar}>{e.indo ? 'Salvando…' : 'Salvar a senha'}</button></>}>
    <form className="v3-fo-form v3-mv-form" onSubmit={(x) => { x.preventDefault(); mandar(); }} aria-label="Definir senha"><p className="v3-cl-apoio">{C.textoDaSenhaDeOutro(p)}</p>
      <div className="v3-fu-par"><label><b>Nova senha</b><input data-foco="" type="password" autoComplete="new-password" value={s.senha} onChange={(x) => setS({ ...s, senha: x.target.value })} /></label><label><b>Repita</b><input type="password" autoComplete="new-password" value={s.repete} onChange={(x) => setS({ ...s, repete: x.target.value })} /></label></div>{e.erro && <p className="v3-aj-erro" role="alert">{e.erro}</p>}</form></Janela>);
}
function Subsolo({ p, aoFechar, aoGravar }: { p: C.Pessoa; aoFechar: () => void; aoGravar: () => void }) {
  const [motivo, setMotivo] = useState(''), e = useEnvio(aoGravar, aoFechar), mandar = () => void e.enviar(C.recusaDoSubsolo(motivo), C.corpoDoSubsolo(p, motivo), () => C.avisoDaAcao('subsolo', p));
  return (<Janela titulo="Mandar para o subsolo" sub={p.nome} aoFechar={aoFechar} pe={<><button type="button" className="v3-botao" onClick={aoFechar}>Cancelar</button><button type="button" className="v3-botao" data-tom="perigo" disabled={e.indo} onClick={mandar}>{e.indo ? 'Enviando…' : 'Mandar para o subsolo'}</button></>}>
    <form className="v3-fo-form v3-mv-form" onSubmit={(x) => { x.preventDefault(); mandar(); }} aria-label="Mandar para o subsolo"><p className="v3-cl-apoio">{C.TEXTO_DO_SUBSOLO}</p><label><b>Motivo (fica na lápide e na história)</b><input data-foco="" maxLength={300} placeholder="Saiu da agência" value={motivo} onChange={(x) => setMotivo(x.target.value)} /></label>{e.erro && <p className="v3-aj-erro" role="alert">{e.erro}</p>}</form></Janela>);
}
