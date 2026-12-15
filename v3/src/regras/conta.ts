// GESTÃO › CONTA E EQUIPE (rota `conta`; inventário v3/inventario/gestao-ia-automacoes-conta.md §5). Nesta parte: a
// conta de cada um (foto, senha, WhatsApp, tema) e a Equipe de quem administra (cadastrar, liberar, tirar acesso,
// destravar, definir senha, subsolo). O servidor é quem decide o que cada um pode; aqui fica o que a tela mostra,
// confere antes de mandar e manda. Acidentes corrigidos (GC-n do inventário) estão marcados no ponto.
import { pl } from './clientes.ts';

export type Eu = { id: string | number; nome: string; email?: string; admin?: boolean; dono?: boolean; coordenacao?: boolean; foto_url?: string | null };
export type Pessoa = { id: string; nome: string; email: string; pode_entrar?: boolean; ativo?: boolean; bloqueado_ate?: string | null; tem_senha?: boolean; ultimo_acesso?: string | null; dono?: boolean; coordenacao?: boolean };
export type Vinculo = { disponivel?: boolean; vinculado?: boolean; pode_gerar?: boolean };
export type Codigo = { codigo: string; expiraEm: string };

// GC-17: o papel "gestão" não existe mais (administra quem é dono ou da coordenação).
export const papelDe = (p: { dono?: boolean; coordenacao?: boolean }) => (p.dono ? 'dono' : p.coordenacao ? 'coordenação' : 'time');
export const iniciais = (nome: string) => nome.trim().split(/\s+/).map((x) => x[0] || '').join('').slice(0, 2).toUpperCase();
const ativa = (p: Pessoa) => p.ativo !== false;
// GC-15: "com acesso" é quem consegue entrar de fato: liberado E com senha.
export const comAcesso = (l: Pessoa[]) => l.filter((p) => ativa(p) && p.pode_entrar && p.tem_senha !== false);
export const titulo = (admin: boolean) => (admin ? 'Conta e equipe' : 'Sua conta');
export const frase = (admin: boolean, pessoas: Pessoa[] | null) => (admin ? ['a sua conta, os acessos e a equipe', pessoas ? pl(comAcesso(pessoas).length, 'pessoa com acesso', 'pessoas com acesso') : ''].filter(Boolean).join(' · ') : 'a sua foto, a senha, o WhatsApp e o tema');
export const AJUDA = ['Nome e e-mail vêm do cadastro da equipe. A foto, a senha e o tema são seus; o tema vale só neste navegador.', '"Ver como o time vê" só esconde o que é de quem administra. Não é um modo de segurança: as permissões continuam as mesmas.'];

// ---------- a própria senha ----------
export type Senha = { atual: string; nova: string; repete: string };
export const SENHA_VAZIA: Senha = { atual: '', nova: '', repete: '' };
// GC-5: a repetição existe de verdade, e os campos têm rótulo.
export const recusaDaSenha = (s: Senha) => (!s.atual ? 'Informe a senha atual.' : s.nova.length < 8 ? 'A nova senha precisa de pelo menos 8 caracteres.' : s.nova === s.atual ? 'A nova senha é igual à atual.' : s.nova !== s.repete ? 'As duas senhas novas não são iguais.' : '');
export const corpoDaSenha = (s: Senha) => ({ senha_atual: s.atual, senha_nova: s.nova });
// GC-4: a recusa do servidor fala em "E-mail ou senha"; aqui é a senha atual, e a tela avisa da trava.
export const erroDaSenha = (msg: string) => (/e-mail ou senha/i.test(msg) ? 'A senha atual não confere.' : msg || 'Não foi possível trocar.');
export const AVISO_DA_TRAVA = 'Errar a senha atual conta como tentativa de entrada: oito erros travam a conta por 15 minutos.';

// ---------- a foto ----------
const TIPOS = ['image/png', 'image/jpeg', 'image/webp'];
export const recusaDaFoto = (f: { size: number; type: string }) => (!TIPOS.includes(f.type) ? 'Use uma imagem PNG, JPG ou WEBP.' : f.size > 2 * 1024 * 1024 ? 'Imagem grande demais; até 2 MB.' : '');
// GC-11: a tela diz que a foto fica visível para quem tiver o link.
export const NOTA_DA_FOTO = 'PNG, JPG ou WEBP, até 2 MB. A foto aparece para o time e fica aberta para quem tiver o link dela.';

// ---------- o WhatsApp ----------
export type EstadoDoVinculo = { situacao: string; explica: string; botao: '' | 'Tentar de novo' | 'Conferir' | 'Desconectar' | 'Conectar'; desligado?: boolean; pendente: boolean };
export function vinculo(v: Vinculo | undefined, carregando: boolean, erro: string): EstadoDoVinculo {
  if (carregando && !v) return { situacao: 'conferindo…', explica: 'Lendo se o seu número já está ligado ao VYBES.', botao: '', pendente: false };
  if (erro && !v) return { situacao: 'não conferido', explica: erro, botao: 'Tentar de novo', pendente: false };
  if (!v?.disponivel) return { situacao: 'indisponível aqui', explica: 'Conexão ainda não disponível neste ambiente. Nenhuma alteração foi feita na sua conta.', botao: 'Conferir', pendente: false };
  if (v.vinculado) return { situacao: 'conectado', explica: 'Você consulta pelo WhatsApp as demandas permitidas para você. O vínculo não dá acesso administrativo.', botao: 'Desconectar', pendente: false };
  return { situacao: 'não conectado', explica: v.pode_gerar ? 'Ligue o VYBES ao seu número para consultar as demandas permitidas para você. O vínculo não dá acesso administrativo.' : 'A conexão não está liberada para esta conta ou ambiente.', botao: 'Conectar', desligado: !v.pode_gerar, pendente: Boolean(v.pode_gerar) }; }
export const codigoValido = (c: Partial<Codigo> | null | undefined, agora: number): c is Codigo => Boolean(c && /^[0-9a-f]{20}$/i.test(String(c.codigo || '')) && Date.parse(String(c.expiraEm || '')) > agora);
export const notaDoCodigo = (c: Codigo) => `Válido até ${new Date(c.expiraEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Uso único. Envie este código somente na conversa privada com o WhatsApp do VYBES.`;
// GC-13: desconectar pergunta antes.
export const PERGUNTA_DE_DESCONECTAR = { titulo: 'Desconectar o WhatsApp?', texto: 'O VYBES deixa de reconhecer o seu número, e códigos pendentes são invalidados. Dá para conectar de novo depois.', confirmar: 'Desconectar', perigo: true };

// ---------- a fala do VYBES ----------
export function fala(eu: Eu, v: EstadoDoVinculo, vendoComoTime: boolean) { const sr = eu.dono ? ', senhor' : '', faltas = [v.pendente ? 'Seu WhatsApp não está ligado a mim' : '', !eu.foto_url ? (v.pendente ? 'falta sua foto' : 'Falta sua foto') : ''].filter(Boolean);
  if (vendoComoTime) return { laranja: true, numero: '', frase: `Você vê o painel como o time${sr}.`, apoio: 'Só esconde o que é de quem administra; as permissões continuam as mesmas.', acoes: ['Voltar'] };
  if (v.situacao === 'conferindo…') return { laranja: false, numero: '', frase: `Conferindo sua conta${sr}.`, apoio: '', acoes: [] as string[] };
  if (!faltas.length) return { laranja: false, numero: '', frase: `Conta em ordem${sr}.`, apoio: v.situacao === 'conectado' ? 'WhatsApp conferido.' : '', acoes: [] as string[] };
  return { laranja: true, numero: String(faltas.length), frase: faltas.length === 1 ? 'coisa falta na sua conta' : 'coisas faltam na sua conta', apoio: `${faltas.join(`${sr} e `)}${faltas.length === 1 ? sr : ''}.`, acoes: [v.pendente ? 'Conectar' : '', !eu.foto_url ? 'Escolher a foto' : ''].filter(Boolean) }; }

// ---------- a Equipe ----------
export function resumoDaEquipe(l: Pessoa[], euId: string) { const dentro = comAcesso(l), ordem = (p: Pessoa) => (p.dono ? 0 : p.coordenacao ? 1 : 2), semSenha = l.filter((p) => ativa(p) && p.pode_entrar && p.tem_senha === false).length;
  return { cabeca: [`${dentro.length} com acesso`, pl(dentro.filter((p) => p.dono).length, 'dono', 'donos'), `${dentro.filter((p) => p.coordenacao && !p.dono).length} coordenação`, semSenha ? `${semSenha} sem senha ainda` : ''].filter(Boolean).join(' · '),
    linhas: [...dentro].sort((a, b) => ordem(a) - ordem(b) || a.nome.localeCompare(b.nome, 'pt-BR')).map((p) => ({ id: String(p.id), nome: p.nome, iniciais: iniciais(p.nome), papel: p.dono || p.coordenacao ? papelDe(p) : '', voce: String(p.id) === euId })),
    // GC-9: o vazio não promete convite nem cargo.
    vazio: dentro.length <= 1 ? { titulo: dentro.length ? 'Só você por aqui' : 'Ninguém com acesso ainda', texto: 'Cadastre a pessoa e defina a senha dela: ela passa a entrar no painel.' } : null }; }
const entrou = (p: Pessoa, agora: number) => { if (p.tem_senha === false) return 'sem senha definida'; if (!p.ultimo_acesso) return 'nunca entrou'; const d = Math.floor((agora - Date.parse(p.ultimo_acesso)) / 864e5); return d <= 0 ? 'entrou hoje' : d === 1 ? 'entrou ontem' : `entrou há ${d} dias`; };
export type Acao = 'destravar' | 'liberar' | 'senha' | 'bloquear' | 'subsolo' | 'reativar';
const NOME_DA_ACAO: Record<Acao, string> = { destravar: 'Destravar', liberar: 'Liberar acesso', senha: 'Definir senha', bloquear: 'Tirar acesso', subsolo: 'Mandar para o subsolo', reativar: 'Reativar' };
export function linhaDaPessoa(p: Pessoa, eu: Eu, agora: number) { const voce = String(p.id) === String(eu.id), travada = Boolean(p.bloqueado_ate && Date.parse(p.bloqueado_ate) > agora), podeMexer = !p.dono || Boolean(eu.dono);
  if (!ativa(p)) return { id: String(p.id), nome: p.nome, email: p.email, iniciais: iniciais(p.nome), etiquetas: [] as string[], situacao: 'desativado · sem login · no subsolo do Escritório', travada: false, fora: true, principal: podeMexer ? ('reativar' as Acao) : null, mais: [] as Acao[], aviso: podeMexer ? '' : 'só um dono mexe no acesso de outro dono' };
  // GC-6: a própria senha se troca no perfil (com a senha atual); aqui não há "Definir senha" na própria linha.
  const todas: Acao[] = [travada ? 'destravar' : null, !p.pode_entrar ? 'liberar' : null, voce ? null : 'senha', p.pode_entrar && !voce ? 'bloquear' : null, voce ? null : 'subsolo'].filter((x): x is Acao => x != null), principal = podeMexer ? (travada ? 'destravar' : !p.pode_entrar ? 'liberar' : voce ? null : 'senha') : null;
  return { id: String(p.id), nome: p.nome, email: p.email, iniciais: iniciais(p.nome), etiquetas: [p.dono ? 'dono' : p.coordenacao ? 'coordenação' : '', voce ? 'você' : ''].filter(Boolean), situacao: `${p.pode_entrar ? 'liberado' : 'sem acesso'} · ${entrou(p, agora)}`, travada, fora: false, principal: principal as Acao | null, mais: podeMexer ? todas.filter((a) => a !== principal) : [], aviso: podeMexer ? (voce ? 'a sua senha se troca no perfil' : '') : 'só um dono mexe no acesso de outro dono' }; }
export const nomeDaAcao = (a: Acao) => NOME_DA_ACAO[a];
export const TEXTO_DA_EQUIPE = 'Liberar, tirar acesso e definir senha. Oito erros de senha travam a conta por 15 minutos; aqui dá para destravar na hora. Quem sai do time vai para o subsolo do Escritório; de lá volta ou é apagado para sempre.';
export const corpoDaAcao = (a: 'destravar' | 'liberar' | 'bloquear', p: Pessoa) => ({ acao: a, email: p.email });
// GC-16: avisos com o nome da pessoa e o verbo conjugado.
export const avisoDaAcao = (a: Acao, p: { nome: string }) => ({ destravar: `Conta de ${p.nome} destravada.`, liberar: `Acesso liberado para ${p.nome}.`, bloquear: `${p.nome} não entra mais no painel.`, senha: `Senha definida para ${p.nome}. Passe para a pessoa por um canal privado.`, subsolo: `${p.nome} desceu para o subsolo.`, reativar: `${p.nome} voltou ao time.` })[a];
export const perguntaDeBloquear = (p: Pessoa) => ({ titulo: `Tirar o acesso de ${p.nome}?`, texto: 'A pessoa deixa de entrar no painel. Dá para liberar de novo depois.', confirmar: 'Tirar acesso', perigo: true });
export const perguntaDeReativar = (p: Pessoa) => ({ titulo: `Reativar ${p.nome}?`, texto: 'Volta ao time com o acesso que tinha antes de descer para o subsolo.', confirmar: 'Reativar' });

// Definir a senha de outra pessoa. GC-1: a tela diz que isso também libera o acesso. GC-2: a senha é digitada
// escondida e repetida. GC-3: o mínimo é conferido aqui (no servidor a recusa vira uma frase genérica).
export type SenhaDeOutro = { senha: string; repete: string };
export const textoDaSenhaDeOutro = (p: Pessoa) => `Mínimo de 8 caracteres. Anote antes de confirmar: depois de gravada ninguém consegue lê-la de volta.${p.pode_entrar ? '' : ` ${p.nome} está sem acesso: definir a senha também libera a entrada no painel.`} Quem estiver com o painel aberto nessa conta precisa entrar de novo.`;
export const recusaDaSenhaDeOutro = (s: SenhaDeOutro) => (s.senha.length < 8 ? 'A senha precisa de pelo menos 8 caracteres.' : s.senha !== s.repete ? 'As duas senhas não são iguais.' : '');
export const corpoDaSenhaDeOutro = (p: Pessoa, s: SenhaDeOutro) => ({ acao: 'senha', email: p.email, senha: s.senha });

export type Novo = { nome: string; email: string; papel: string };
export const NOVO_VAZIO: Novo = { nome: '', email: '', papel: '' };
export const TEXTO_DO_NOVO = 'A pessoa só entra no painel depois que você definir a senha dela na Equipe (nada é enviado por e-mail). Se o e-mail já foi de alguém do subsolo, essa pessoa volta em vez de duplicar.';
export const recusaDoNovo = (n: Novo) => (!n.nome.trim() ? 'Informe o nome do colaborador.' : n.nome.trim().length > 120 ? 'Nome: máximo de 120 caracteres.' : !n.email.trim() ? 'Informe o e-mail: é com ele que a pessoa entra no painel.' : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(n.email.trim()) ? 'E-mail inválido.' : n.papel.trim().length > 80 ? 'Papel: máximo de 80 caracteres.' : '');
export const corpoDoNovo = (n: Novo) => ({ acao: 'criar', nome: n.nome.trim(), email: n.email.trim().toLowerCase(), papel: n.papel.trim() });
export const avisoDoNovo = (nome: string, r: { ja_existia?: boolean; reativado?: boolean }) => (r.ja_existia ? `${nome} já estava ativo.` : r.reativado ? `${nome} voltou do subsolo.` : `${nome} cadastrado. Falta definir a senha.`);
export const TEXTO_DO_SUBSOLO = 'Perde o login na hora, a Vybe IA para de responder a ele no WhatsApp e a sala some do Escritório. As peças e o histórico ficam. Dá para reviver pelo subsolo.';
export const recusaDoSubsolo = (motivo: string) => (motivo.length > 300 ? 'Motivo: máximo de 300 caracteres.' : '');
export const corpoDoSubsolo = (p: Pessoa, motivo: string) => ({ acao: 'desativar', id: p.id, motivo: motivo.trim() });
export const corpoDeReativar = (p: Pessoa) => ({ acao: 'reativar', id: p.id });
// GC-10: a tela diz o que não dá para fazer por aqui.
export const NAO_DA = 'Nome, e-mail e papel de quem já está cadastrado não mudam por esta tela. Apagar para sempre é no subsolo do Escritório.';
