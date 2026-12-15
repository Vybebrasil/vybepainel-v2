// A visão Criação do Hoje (pintarCriacao, vybe-mundo.js:2041; assistente, vybe-mundo-criacao.js:304; inventário
// hoje-criacao-e-coordenacao.md, parte A). As contas do assistente (perfis, delegações, cobranças, clientes, mudanças e a
// conversa) são as do sistema atual, copiadas por trecho em criacao.gerado.js; a ordem é a do guia de Minhas tarefas
// (regras/fila.ts). Aqui fica só a montagem: quem é o time, o conjunto base, as contagens e os textos da tela.
import { criarCriacao, daTacticalFormat, type Cobranca, type Delegacao, type FotoC, type PerfilC } from './criacao.gerado.js';
import { EQUIPES, PESSOAS } from './equipes.ts';
import { desatualizada, finalizada, motivoNoGuia, passosDoGuia, situacaoDaPeca, somarDias, type Entrada, type Peca } from './fila.ts';
import { quandoVeicula, type Decisao } from './portoes.ts';

const U = criarCriacao();
export const tipoDoStatus = U.tipoDoStatus;
export type { Cobranca, Delegacao, PerfilC, FotoC };

// timeDeCriacao (vybe-mundo.js:831) e os papéis (DA_CONTROLLER_ROLES, vybe-perfis.js:6).
export const TIME_DE_CRIACAO: string[] = [...EQUIPES.design, ...EQUIPES.audiovisual];
export const PAPEL: Record<string, string> = { [PESSOAS.DEIVID]: 'Direção de Arte', [PESSOAS.BEATRIZ]: 'Designer', [PESSOAS.JADY]: 'Designer Jr.', [PESSOAS.RERISTON]: 'Edição & Motion' };
const doAudiovisual = (id: string) => (EQUIPES.audiovisual as readonly string[]).includes(String(id));
// daEffortWeight e o limite de daCapacitySignal (vybe-perfis.js:200 e :217).
export function peso(d: object, u: { id: string }): number {
  const formato = String(daTacticalFormat(d)).toLowerCase();
  return doAudiovisual(u.id) ? (/reels|vídeo|video|motion/.test(formato) ? 3 : 2) : /carrossel/.test(formato) ? 2 : 1;
}
export const limite = (u: { id: string }) => (doAudiovisual(u.id) ? 24 : 14);

export type EntradaC = Entrada & { ids: string[] };
export type Pessoa = { id: string; nome: string };
const curto = (nome: string) => String(nome || '').split(' ')[0];
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

// O conjunto base e as contagens (vybe-mundo.js:2036-2052 e :2069-2071): peças abertas com alguém do time, incluindo solicitações.
export function montarCriacao(pecas: Peca[], pessoas: Pessoa[], hoje: string) {
  const membros = TIME_DE_CRIACAO.map((id) => pessoas.find((p) => String(p.id) === id)).filter((p): p is Pessoa => Boolean(p));
  const itens: EntradaC[] = pecas.filter((d) => !finalizada(d) && d.responsavel_ids.some((r) => TIME_DE_CRIACAO.includes(String(r))))
    .map((d) => { const ids = d.responsavel_ids.map(String); return { d, ref: d.prazo_iso, sit: situacaoDaPeca(d, hoje), ids, quem: membros.filter((u) => ids.includes(u.id)).map((u) => curto(u.nome)) }; });
  const ordem = passosDoGuia(itens, hoje) as EntradaC[];
  const atrasadas = itens.filter((x) => x.sit === 'atrasada' && !desatualizada(x, hoje));
  const deHoje = itens.filter((x) => x.d.veiculacao_iso === hoje && !atrasadas.includes(x));
  const aprovar = itens.filter((x) => /aprova/i.test(x.d.status || ''));
  const ajuste = itens.filter((x) => /altera|ajuste|corre/i.test(x.d.status || ''));
  const time = membros.map((u) => ({ id: u.id, name: u.nome, disciplina: doAudiovisual(u.id) ? 'audiovisual' : 'design' }));
  const perfis = U.perfis({ todas: pecas, time, hoje, peso: peso as never, limite: limite as never, finalizada: finalizada as never });
  const porPessoa = membros.map((u) => { const l = ordem.filter((x) => x.ids.includes(u.id)); return { u, l, atr: l.filter((x) => atrasadas.includes(x)).length, hj: l.filter((x) => deHoje.includes(x)).length, perfil: perfis.find((p) => p.id === u.id) }; });
  const acima = porPessoa.filter((x) => x.perfil && x.perfil.carga > x.perfil.limite).map((x) => curto(x.u.nome));
  const comAtraso = porPessoa.filter((x) => x.atr).sort((a, b) => b.atr - a.atr).map((x) => curto(x.u.nome));
  return { membros, itens, ordem, atrasadas, deHoje, aprovar, ajuste, perfis, porPessoa, acima, comAtraso, todas: pecas };
}
export type Criacao = ReturnType<typeof montarCriacao>;

// O assistente (vybe-mundo-criacao.js:304-359): a fila do Danilo, a conversa, o que mudou e os clientes.
export type Achado = { chave?: string; cliente?: string; fato?: string; sugestao?: string; ref?: string };
export function assistente(C: Criacao, o: { hoje: string; agora?: Date; fora?: Set<string>; achados?: Achado[]; eu?: string; visto?: FotoC | null }) {
  const { hoje } = o, deivid = PESSOAS.DEIVID, visivel = (s: { chave: string }) => !o.fora?.has(s.chave);
  const delegacoes = U.sugerirDelegacoes({ itens: C.itens, perfis: C.perfis, hoje, peso: peso as never, deivid }).filter(visivel);
  // O Deivid não cobra a si mesmo: o que é só dele fica em "na sua mesa".
  const nomeDeivid = curto(C.membros.find((u) => u.id === deivid)?.nome || '');
  const cobrancas = U.sugerirCobrancas({ agora: o.agora, hoje, itens: C.itens.map((x) => ({ ...x, quem: x.quem.filter((n) => !nomeDeivid || n !== nomeDeivid), para: C.membros.map((u) => u.id).filter((id) => id !== deivid && x.ids.includes(id)) })) }).filter(visivel);
  const minhas = C.ordem.filter((x) => x.ids.includes(deivid));
  const antecipar = C.ordem.find((x) => tipoDoStatus(x.d.status) === 'naoComecou' && x.d.veiculacao_iso >= somarDias(hoje, 2) && x.d.veiculacao_iso <= somarDias(hoje, 5)) || null;
  const frases = U.frasesDoDia({ ordem: C.ordem, motivo: (x: EntradaC) => motivoNoGuia(x, hoje), aprovar: C.aprovar, delegacoes, cobrancas, minhas, antecipar, deHoje: C.deHoje.length, atrasadas: C.atrasadas.length, souDeivid: String(o.eu || '') === deivid, hoje });
  const foto = U.foto(C.ordem), mud = U.mudancas(o.visto || null, foto);
  const nomeDe = (id: string) => foto.pecas[id]?.[2] || 'Peça';
  // Cada aviso é [o que vem em negrito, o resto] para a tela não montar HTML.
  const avisos: { antes: string; forte: string; depois: string }[] = [
    ...(mud.novaPrimeira ? [{ antes: '', forte: nomeDe(mud.novaPrimeira), depois: ' passou para o 1º lugar' }] : []),
    ...mud.novosAjustes.map((p) => ({ antes: 'entrou ajuste em ', forte: p.nome, depois: '' })),
    ...mud.novasAtrasadas.map((p) => ({ antes: '', forte: p.nome, depois: ' atrasou' })),
  ];
  const lotados = C.perfis.filter((p) => p.carga > p.limite);
  const semPara = lotados.filter((p) => !delegacoes.some((d) => d.de.id === p.id) && !C.perfis.some((q) => q.disciplina === p.disciplina && q.id !== p.id && q.id !== deivid && q.carga < q.limite));
  const clientes = U.clientesConfirmadoSugestao({ itens: C.itens, todas: C.todas, achados: o.achados || [], hoje, finalizada: finalizada as never });
  const vazio = lotados.length ? 'Nada parado com a data chegando.' : 'Nada para delegar nem cobrar agora: ninguém acima do limite e nada parado com a data chegando.';
  return { delegacoes, cobrancas, frases, foto, avisos, semPara, clientes, vazio };
}
export type Assistente = ReturnType<typeof assistente>;

// Os textos de cada linha da fila (vybe-mundo-criacao.js:331-339).
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export function textoDaDelegacao(s: Delegacao, perfis: PerfilC[], hoje: string) {
  const para = perfis.find((p) => p.id === s.para.id), pct = para && para.limite ? Math.round((para.carga / para.limite) * 100) : null;
  return { botao: `→ ${curto(s.para.nome)}${pct != null ? ` ${pct}%` : ''}`, confirmar: `Tirar ${curto(s.de.nome)} e pôr ${curto(s.para.nome)} na peça?`,
    detalhe: `${s.porque} · ${s.vaiAoAr ? (s.vaiAoAr < hoje ? `Ia ao ar ${dm(s.vaiAoAr)} (já passou).` : `Vai ao ar ${s.vaiAoAr === hoje ? 'hoje' : dm(s.vaiAoAr)}.`) : 'Sem data do cliente.'}` };
}
export function textoDaCobranca(s: Cobranca, hoje: string) {
  const pilula: [string, 'perigo' | 'ajuste'] = s.parado != null && s.parado >= 2 ? [`Parada ${plural(s.parado, 'dia', 'dias')}`, 'perigo'] : s.vaiAoAr === hoje ? ['Hoje', 'ajuste'] : ['Cobrar', 'ajuste'];
  return { botao: 'Cobrar', confirmar: `Mandar a cobrança no WhatsApp de ${s.quem.join(' e ')} e deixar no histórico da peça?`, detalhe: `${s.por}. Cobrar ${s.quando}. · ${s.destravar}`, pilula, quem: s.quem.join(' e ') };
}
// A nota que fica no histórico da peça cobrada (executar, vybe-mundo-criacao.js:386).
export const notaDaCobranca = (c: Cobranca, agentes: string) => `[Vybe OS · Cobrança da Direção de Arte]\nPara: ${c.quem.join(', ')}\nO quê: ${c.oque} (${c.quando})\nPor quê: ${c.por}\nComo destravar: ${c.destravar}\nEnvio: pedido ao VYBES pelo WhatsApp (${agentes})`;
// O estado de cada envio pelo WhatsApp (linhaDaCobranca, :207).
export type Envio = { id: string | number; ref?: string; conteudo_id?: string | number; pessoa?: string; agente?: string; estado: string; motivo?: string; texto?: string; resolvido_em?: string };
export const enviosDaPeca = (lista: Envio[], id: string) => lista.filter((r) => r.ref === id || String(r.conteudo_id) === id || `vybe:${r.conteudo_id}` === id);
export const esperandoEnvio = (r: Envio) => r.estado === 'pedido' || r.estado === 'enviando';
export function linhaDoEnvio(r: Envio): { texto: string; tom: '' | 'erro' | 'espera' } {
  const d = r.resolvido_em ? new Date(r.resolvido_em) : null, hora = d && Number.isFinite(d.getTime()) ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Bahia' }) : '';
  return r.estado === 'enviado' ? { tom: '', texto: `${r.agente} mandou para ${curto(r.pessoa || '')} no WhatsApp${hora ? ` às ${hora}` : ''}.` }
    : r.estado === 'falhou' ? { tom: 'erro', texto: `Não foi para ${curto(r.pessoa || '')}: ${r.motivo || 'o bot não conseguiu enviar.'}` }
    : { tom: 'espera', texto: `${r.agente} vai mandar para ${curto(r.pessoa || '')} no WhatsApp. Aguardando o bot…` };
}
// As prontas para o lote: todas as delegações e as cobranças sem envio hoje ou com algum envio falho (:345).
export const prontasDoLote = (A: Pick<Assistente, 'delegacoes' | 'cobrancas'>, envios: Envio[]) => [...A.delegacoes.map((s) => s.chave), ...A.cobrancas.filter((s) => { const e = enviosDaPeca(envios, s.id); return !e.length || e.some((r) => r.estado === 'falhou'); }).map((s) => s.chave)];
export function perguntaDoLote(chaves: string[]): string {
  const nd = chaves.filter((c) => c.startsWith('delegar')).length, nc = chaves.length - nd;
  const frase = [nd ? `passar ${plural(nd, 'peça', 'peças')}` : '', nc ? `mandar ${plural(nc, 'cobrança', 'cobranças')} no WhatsApp` : ''].filter(Boolean).join(' e ');
  return `${frase.charAt(0).toUpperCase()}${frase.slice(1)}, uma por vez?`;
}
// Os novos responsáveis de uma delegação: sai quem passa, entra quem recebe (executar, :373).
export const responsaveisDaDelegacao = (d: Peca, s: Delegacao) => [...new Set([...d.responsavel_ids.map(String).filter((i) => i !== s.de.id), s.para.id])];

// O cartão laranja sem o baralho (vybe-mundo.js:2074-2078).
export type Faixa = { frase: string; botao: string; acao: 'revisar' | 'lista' | 'agencia' | 'comecar' | 'demandas'; ref?: string };
export function faixaDaCriacao(C: Criacao, artes: Decisao[], hoje: string): Faixa {
  const a = artes[0];
  if (a) return { frase: `${plural(artes.length, 'arte espera', 'artes esperam')} o seu parecer.${a.d.cliente ? ` 1ª: ${a.d.cliente}, ${quandoVeicula(a.d, hoje, somarDias(hoje, 1))}.` : ''}`, botao: 'Revisar a 1ª', acao: a.carregada && a.d.origem !== 'solicitacao' ? 'revisar' : 'lista', ref: a.d.id };
  if (!C.itens.length) return { frase: 'O time está sem peças em aberto.', botao: 'Ver a agência', acao: 'agencia' };
  return { frase: `${C.atrasadas.length ? `${plural(C.atrasadas.length, 'atrasada', 'atrasadas')} no time` : `${plural(C.deHoje.length, 'peça vai', 'peças vão')} ao ar hoje`}.${C.acima.length ? ` ${C.acima.join(' e ')} acima do limite.` : ''}`, botao: 'Começar', acao: C.ordem[0] ? 'comecar' : 'demandas', ref: C.ordem[0]?.d.id };
}
// Os quatro números (vybe-mundo.js:2083-2088).
export function numerosDaCriacao(C: Criacao, artes: Decisao[]) {
  const antiga = artes.length ? Math.max(...artes.map((x) => x.a.horas ?? 0)) : 0;
  return {
    revisao: { n: artes.length, sub: artes.length && antiga >= 1 ? `a mais antiga · ${antiga < 48 ? `${Math.round(antiga)} h` : `${Math.round(antiga / 24)} d`}` : artes.length ? 'chegou agora' : 'nada esperando' },
    ajuste: { n: C.ajuste.length, sub: C.ajuste.length ? [...new Set(C.ajuste.map((x) => x.d.clientes[0] || x.d.cliente).filter(Boolean))].slice(0, 2).join(', ') : 'nenhum' },
    venceram: { n: C.atrasadas.length, sub: C.comAtraso.length ? C.comAtraso.join(', ') : 'nada atrasado' },
    aprovacao: { n: C.aprovar.length, total: C.itens.length },
  };
}
