// O CÉREBRO DO CLIENTE na ficha (inventário v3/inventario/clientes-ficha.md §8.1, §8.2 e §8.5): o que o VYBES sabe da
// conta, montado no navegador com quatro origens — o estudo transcrito no painel (cerebro.gerado.js), a operação (as
// peças), as notas deste navegador (a mesma chave do sistema atual) e o estudo da central, quando ela responde.
import { VYBES_CEREBRO_BASE, type BaseDoCerebro } from './cerebro.gerado.js';
import type { Peca } from './fila.ts';
import { pl } from './clientes.ts';

export const chaveDoCerebro = (t: unknown) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
// O estudo de um cliente: pelo nome ou por um apelido (o apelido precisa de 4 letras para casar por pedaço).
export function estudoDe(nome: string, base: BaseDoCerebro[] = VYBES_CEREBRO_BASE): BaseDoCerebro | null {
  const q = chaveDoCerebro(nome); if (!q) return null;
  return base.find((b) => chaveDoCerebro(b.nome) === q || b.apelidos.some((a) => q === a || (q.length >= 4 && ` ${q} `.includes(` ${a} `)) || (a.length >= 4 && a.startsWith(q)))) || null;
}
// O título curto de uma regra ou data longa (rotuloConcisoSinapse, vybe-clientes-cerebro.js:866).
export function curto(texto: string): string {
  const limpo = String(texto || '').replace(/^REGRA CRÍTICA[^:]*:\s*/i, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  if (limpo.length <= 30) return limpo;
  let acc = ''; for (const p of limpo.split(' ')) { if (`${acc} ${p}`.trim().length > 28) break; acc = `${acc} ${p}`.trim(); }
  return `${acc || limpo.slice(0, 27)}…`;
}

// ── as notas deste navegador (localStorage 'vybe_cerebro_custom_v1': a mesma chave e o mesmo formato do sistema atual) ──
export const CHAVE_LOCAL = 'vybe_cerebro_custom_v1';
export type Nota = { id: string; autor?: string; em?: string; texto?: string; titulo?: string; formato?: string; gancho?: string; legenda?: string; porque?: string };
export type Tipo = 'regras' | 'ideias' | 'memoria';
export type Notas = Record<Tipo, Nota[]>;
type Guardado = Record<string, Partial<Notas>>;
export const lerGuardado = (cru: string | null): Guardado => { try { const v = JSON.parse(cru || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
export const notasDe = (g: Guardado, nome: string): Notas => { const e = g[chaveDoCerebro(estudoDe(nome)?.nome || nome)] || {}; return { regras: e.regras || [], ideias: e.ideias || [], memoria: e.memoria || [] }; };
export type NovaNota = { texto: string; titulo: string; formato: string; gancho: string; legenda: string; porque: string };
export const NOTA_VAZIA: NovaNota = { texto: '', titulo: '', formato: '', gancho: '', legenda: '', porque: '' };
export const recusaDaNota = (tipo: Tipo, n: NovaNota) => (tipo === 'ideias' ? (n.titulo.trim() ? '' : 'Escreva o título da ideia.') : n.texto.trim() ? '' : 'Escreva o texto antes de guardar.');
export function somarNota(g: Guardado, nome: string, tipo: Tipo, n: NovaNota, autor: string, agora: Date): Guardado {
  const k = chaveDoCerebro(estudoDe(nome)?.nome || nome), base = { id: `x${agora.getTime().toString(36)}`, autor: autor || 'Painel', em: agora.toISOString() };
  const nova: Nota = tipo === 'ideias' ? { ...base, titulo: n.titulo.trim(), formato: n.formato.trim(), gancho: n.gancho.trim(), legenda: n.legenda.trim(), porque: n.porque.trim() } : { ...base, texto: n.texto.trim() };
  return { ...g, [k]: { ...(g[k] || {}), [tipo]: [...((g[k] || {})[tipo] || []), nova] } };
}
export const tirarNota = (g: Guardado, nome: string, tipo: Tipo, id: string): Guardado => { const k = chaveDoCerebro(estudoDe(nome)?.nome || nome); return { ...g, [k]: { ...(g[k] || {}), [tipo]: ((g[k] || {})[tipo] || []).filter((x) => x.id !== id) } }; };
export const JANELA: Record<Tipo, { titulo: string; rotulo: string; dica: string }> = { regras: { titulo: 'Nova regra de direção de arte', rotulo: 'A regra, do jeito que o Deivid precisa ler', dica: 'Ex.: Nunca usar preço sobreposto no vídeo' },
  memoria: { titulo: 'Novo aprendizado', rotulo: 'O que aprendemos', dica: 'Ex.: Reels com o chef falando para a câmera rendem 3x mais' }, ideias: { titulo: 'Nova ideia no banco', rotulo: 'Título da ideia', dica: 'Ex.: Bastidor do chef montando o prato da sexta' } };
export const AVISO_DO_NAVEGADOR = 'Fica guardado neste navegador e aparece no cérebro na hora. O VYBES no WhatsApp ainda não lê o que é escrito aqui: para valer no bot, também precisa entrar no dossiê do cliente.';

// ── a operação: atrasado e pendente, pela régua do cérebro (o prazo vem antes da veiculação) ──
const CONCLUIDO = ['feito', 'finalizado', 'concluidas', 'concluida', 'concluído', 'concluídas', 'publicado'];
const concluido = (p: Peca) => CONCLUIDO.includes(chaveDoCerebro(p.status).replace(/ /g, '')) || CONCLUIDO.includes(String(p.status || '').toLowerCase());
const iso = (v: unknown) => { const s = String(v || '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };
const prazoDe = (p: Peca) => iso(p.prazo_iso) || iso(p.veiculacao_iso);
export const atrasado = (p: Peca, hoje: string) => !concluido(p) && Boolean(prazoDe(p)) && prazoDe(p) < hoje;
export const pendente = (p: Peca) => !concluido(p) && /altera|ag\.?\s*info|falta\s*info|aguardando|cliente/i.test(String(p.status || ''));

export type DaCentral = { cliente?: string; ideias?: { titulo?: string; formato?: string; briefing?: string; porque?: string }[]; oportunidades?: { texto?: string }[]; aprendizados?: { texto?: string; salvo?: boolean }[]; pendencias?: string[] };
export const daCentral = (clientes: DaCentral[] | undefined, nome: string) => (clientes || []).find((c) => chaveDoCerebro(estudoDe(c.cliente || '')?.nome || c.cliente) === chaveDoCerebro(estudoDe(nome)?.nome || nome)) || null;
export type Item = { id: string; titulo: string; sub: string; detalhe: string; origem: 'referencia' | 'operacao' | 'navegador' | 'central'; tipo?: Tipo; nota?: string; peca?: string; brief?: string; link?: string; cor?: string; quando?: string; falta?: boolean };
const ddmm = (v?: string) => { const d = iso(v); return d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : ''; };
const assinatura = (n: Nota) => `Acrescentada no painel por ${n.autor || 'alguém'}${ddmm(n.em) ? ` em ${ddmm(n.em)}` : ''} · guardada neste navegador (o bot ainda não lê)`;

// O cérebro de um cliente, para a aba da ficha: a cabeça, os quatro números, as regras, as ideias e as pendências.
export function cerebroDe(nome: string, itens: Peca[], hoje: string, notas: Notas, central: DaCentral | null) {
  const b = estudoDe(nome), fonte = 'Estudo do VYBES transcrito no painel';
  const regras: Item[] = [...(b?.regras || []).map((r, k): Item => ({ id: `ref:${k}`, titulo: curto(r), sub: fonte, detalhe: r, origem: 'referencia' })), ...notas.regras.map((n): Item => ({ id: n.id, titulo: curto(n.texto || ''), sub: assinatura(n), detalhe: n.texto || '', origem: 'navegador', tipo: 'regras', nota: n.id }))];
  const formatos = b?.formatos || [], linhas = b?.linhaEditorial || [];
  const ideias: Item[] = [
    ...(b?.datas || []).map((dt, k): Item => { const formato = formatos.length ? formatos[k % formatos.length] : 'Formato a definir', linha = linhas.length ? linhas[k % linhas.length] : '';
      return { id: `data:${k}`, titulo: curto(dt), sub: 'Data ou série da conta', detalhe: `${dt}\n\nFormato sugerido: ${formato}${linha ? `\nLinha editorial: ${linha}` : ''}`, origem: 'referencia',
        brief: `Gancho: ${dt}\nFormato sugerido: ${formato}${linha ? `\nLinha editorial: ${linha}` : ''}\n\nObjetivo:\nEstrutura:\nLegenda:\n\nCuidados (regras da conta):\n${(b?.regras || []).slice(0, 3).map((r) => `- ${r}`).join('\n')}` }; }),
    ...notas.ideias.map((n): Item => ({ id: n.id, titulo: n.titulo || 'Ideia', sub: n.formato || 'Ideia registrada', detalhe: [n.titulo, n.formato ? `Formato: ${n.formato}` : '', n.gancho ? `Estrutura: ${n.gancho}` : '', n.legenda ? `Legenda: ${n.legenda}` : ''].filter(Boolean).join('\n'), origem: 'navegador', tipo: 'ideias', nota: n.id,
      brief: `Formato: ${n.formato || '—'}\n\nEstrutura / gancho:\n${n.gancho || '—'}\n\nLegenda:\n${n.legenda || '—'}\n\nPor que funciona:\n${n.porque || '—'}` })),
    ...(central?.ideias || []).map((i, k): Item => ({ id: `central:ideia:${k}`, titulo: i.titulo || 'Sugestão', sub: i.formato || 'Sugestão do VYBES', detalhe: i.briefing || i.porque || '', origem: 'central', brief: i.briefing || '' })),
    ...(central?.oportunidades || []).map((i, k): Item => ({ id: `central:oportunidade:${k}`, titulo: curto(i.texto || ''), sub: 'Oportunidade identificada', detalhe: i.texto || '', origem: 'central' }))];
  const atras = itens.filter((p) => atrasado(p, hoje)), pend = itens.filter((p) => !atrasado(p, hoje) && pendente(p));
  const daOperacao = (p: Peca, sub: string): Item => ({ id: p.id, titulo: p.nome, sub, detalhe: p.status, origem: 'operacao', peca: p.id });
  const pendencias: Item[] = [...pend.map((p) => daOperacao(p, p.status)), ...(central?.pendencias || []).map((t, k): Item => ({ id: `central:pendencia:${k}`, titulo: curto(t), sub: 'Pendência da ficha', detalhe: t, origem: 'central' }))];
  const aprendizados: Item[] = [...(b?.aprendizados || []).map((t, k): Item => ({ id: `apr:${k}`, titulo: curto(t), sub: fonte, detalhe: t, origem: 'referencia' })), ...notas.memoria.map((n): Item => ({ id: n.id, titulo: curto(n.texto || ''), sub: assinatura(n), detalhe: n.texto || '', origem: 'navegador', tipo: 'memoria', nota: n.id })),
    ...(central?.aprendizados || []).map((a, k): Item => ({ id: `central:apr:${k}`, titulo: curto(a.texto || ''), sub: a.salvo ? 'Já consta na ficha' : 'Candidato a aprendizado', detalhe: a.texto || '', origem: 'central' }))];
  return { estudo: b, titulo: b?.instagram || nome, segmento: b?.segmento || '', frase: b ? 'É com isto que ele revisa as peças e sugere as pautas.' : 'Ainda sem estudo de identidade no VYBES. O cérebro mostra a operação, as pastas e o que a equipe registrar.', paleta: (b?.paleta || []).slice(0, 4),
    numeros: [[atras.length, atras.length === 1 ? 'atrasado' : 'atrasados', atras.length ? 'perigo' : ''], [pendencias.length, pendencias.length === 1 ? 'pendência' : 'pendências', pendencias.length ? 'alerta' : ''], [ideias.length, ideias.length === 1 ? 'ideia no banco' : 'ideias no banco', ''], [regras.length, regras.length === 1 ? 'regra de arte' : 'regras de arte', '']] as [number, string, string][],
    regras, ideias, pendencias, aprendizados, atrasados: atras.map((p) => daOperacao(p, `era ${ddmm(prazoDe(p))}`)), regrasQueOBotLe: regras.filter((r) => r.origem !== 'navegador').length };
}
// A nota ao lado de "Regras de arte": só as que o VYBES de fato lê entram em "confere em cada peça".
export const notaDasRegras = (C: ReturnType<typeof cerebroDe>) => { const so = C.regras.length - C.regrasQueOBotLe; return !C.regras.length ? '' : `${C.regrasQueOBotLe} · o VYBES confere em cada peça${so ? ` · ${pl(so, 'só neste navegador', 'só neste navegador')}` : ''}`; };

// ── o que a equipe registrou nos chats (GET area=clientes&registros=<id>) ──
export type Registro = { id: string | number; tipo?: string; titulo?: string; status?: string; resumo?: string; decisoes?: string | null; proximos?: string | null; conteudo?: string | null; origem?: string; drive_erro?: string | null; criado_em?: string };
const NOME_DO_TIPO: Record<string, string> = { conteudo: 'Conteúdo', planejamento: 'Planejamento', roteiro: 'Roteiro', decisao: 'Decisão', regra_de_marca: 'Regra de marca', aprendizado: 'Aprendizado' };
export const linhaDoRegistro = (r: Registro) => ({ tipo: NOME_DO_TIPO[String(r.tipo)] || 'Registro', titulo: r.titulo || 'Sem título', sub: [iso(r.criado_em) ? `${iso(r.criado_em).slice(8, 10)}/${iso(r.criado_em).slice(5, 7)}/${iso(r.criado_em).slice(0, 4)}` : '', String(r.status || '').replace(/_/g, ' '), r.origem || '', r.drive_erro ? 'cópia no Drive falhou' : ''].filter(Boolean).join(' · '),
  blocos: [['', r.resumo], ['Decisões e regras novas', r.decisoes], ['Próximos passos', r.proximos], ['Conteúdo', r.conteudo]].filter(([, v]) => v) as [string, string][] });

// ── a tela Cérebro: as nove áreas de um cliente, a atividade e a lista de clientes (inventário clientes-ficha.md §8.3) ──
export type Area = { id: string; nome: string; cor: string; porque: string; fonte: string; agente: string; lugar: string; nova?: Tipo; itens: Item[] };
const AREAS: Omit<Area, 'itens'>[] = [
  { id: 'identidade', nome: 'Identidade e paleta', cor: '#e879a6', agente: 'Diretor de Arte', lugar: '2º andar · Criação', fonte: 'Estudo do VYBES sobre o perfil e o material da marca', porque: 'É a régua visual. Antes de aprovar ou sugerir ajuste numa peça, o VYBES compara cores, tipografia, estética e tom de voz com isto.' },
  { id: 'regras', nome: 'Regras da direção de arte', cor: '#a78bfa', agente: 'Diretor de Arte', lugar: '2º andar · Criação', nova: 'regras', fonte: 'Diretrizes do cliente estudadas pelo VYBES', porque: 'É o filtro do Diretor de Arte do VYBES. Peça ou legenda que quebra uma destas regras vira sugestão de correção para o Deivid e para o grupo dos donos.' },
  { id: 'instagram', nome: 'Instagram e formatos', cor: '#2dd4bf', agente: 'Analista de Dados', lugar: '5º andar · Estratégia', fonte: 'Auditoria do perfil do cliente no Instagram', porque: 'Diz o que a conta publica e o que mais funciona nela. O VYBES usa para escolher o formato das sugestões e manter os 3 conteúdos por semana.' },
  { id: 'ideias', nome: 'Banco de ideias e datas', cor: '#a3e635', agente: 'Redator', lugar: '2º andar · Criação', nova: 'ideias', fonte: 'Calendário sazonal + formatos campeões + ideias registradas aqui', porque: 'São as pautas prontas para encaixar na semana. Aprovada a ideia, o VYBES cadastra a demanda com prazo, responsável e briefing.' },
  { id: 'atrasados', nome: 'Atrasados e pendências', cor: '#ff6b5a', agente: 'VYBES', lugar: 'Térreo · Recepção', fonte: 'Quadros de Produção e Solicitações do Vybe OS', porque: 'É o que está travando a conta: prazo vencido, alteração, ou esperando informação do cliente. O VYBES cobra isso primeiro nas rotinas do dia.' },
  { id: 'producao', nome: 'Conteúdos em produção', cor: '#fdba74', agente: 'VYBES', lugar: 'Térreo · Recepção', fonte: 'Quadro de Produção do Vybe OS', porque: 'Mostra se a semana do cliente está coberta. Com menos de 3 conteúdos previstos, o VYBES manda sugestão de pauta ao head e ao grupo dos donos.' },
  { id: 'solicitacoes', nome: 'Solicitações da conta', cor: '#e7e5e4', agente: 'Atendimento', lugar: '1º andar · Comercial', fonte: 'Quadro de Solicitações do Vybe OS', porque: 'Pedidos avulsos e captações. Quando o cliente pede uma data de captação, o VYBES confere a agenda e pergunta aos donos antes de marcar.' },
  { id: 'arquivos', nome: 'Pastas, documentos e acessos', cor: '#d4a373', agente: 'Atendimento', lugar: '1º andar · Comercial', fonte: 'Cadastro, documento de acessos e arquivos do VYBES', porque: 'Onde estão as fontes da conta: Drive, planejamento, acessos e atas. Endereço que falta aparece aqui para ser guardado.' },
  { id: 'aprendizados', nome: 'Memória e aprendizados', cor: '#67e8f9', agente: 'Analista de Dados', lugar: '5º andar · Estratégia', nova: 'memoria', fonte: 'Resultados do perfil e aprovações da equipe', porque: 'O que deu certo ou errado de verdade nesta conta. Pesa mais que regra genérica quando o VYBES monta uma sugestão nova.' }];
export type Pastas = { drive?: string; planejamento?: string; link?: string; manus?: boolean; documento?: boolean; atas?: number; temFicha?: boolean };
const ehLink = (v?: string) => /^https?:\/\/[^\s]+\.[^\s]+/i.test(String(v || '').trim());
export function areasDe(nome: string, itens: Peca[], hoje: string, notas: Notas, central: DaCentral | null, pastas: Pastas): Area[] {
  const C = cerebroDe(nome, itens, hoje, notas, central), b = C.estudo, fonte = 'Estudo do VYBES transcrito no painel', insta = b?.instagram ? `https://www.instagram.com/${b.instagram.replace(/^@/, '')}/` : '';
  const ref = (id: string, titulo: string, sub: string, detalhe: string, mais: Partial<Item> = {}): Item => ({ id, titulo, sub, detalhe, origem: 'referencia', ...mais });
  const porta = (id: string, titulo: string, url: string | undefined, falta: string): Item => (ehLink(url) ? ref(id, titulo, 'Abre em outra aba', String(url), { link: String(url).trim() }) : ref(id, titulo, 'Sem endereço guardado', falta, { falta: true }));
  const aberta = (p: Peca) => !atrasado(p, hoje) && !pendente(p) && !/^(feito|finalizado|conclu[ií]d[ao]s?|publicado)$/i.test(String(p.status || '').trim());
  const daOp = (p: Peca): Item => ({ id: p.id, titulo: p.nome, sub: p.status, detalhe: p.status, origem: 'operacao', peca: p.id, quando: iso(p.veiculacao_iso) || iso(p.prazo_iso) });
  const por: Record<string, Item[]> = {
    identidade: !b ? [] : [...(b.paleta || []).map((c, k) => ref(`cor:${k}`, c.nome, c.hex, `${c.nome} · ${c.hex}`, { cor: c.hex })), ...(b.tipografia ? [ref('tipografia', 'Tipografia', fonte, b.tipografia)] : []), ...(b.estetica ? [ref('estetica', 'Estética e fotografia', fonte, b.estetica)] : []), ...(b.tom ? [ref('tom', 'Tom de voz', fonte, b.tom)] : [])],
    regras: C.regras,
    instagram: [...(b?.linhaEditorial || []).map((l, k) => ref(`linha:${k}`, curto(l), 'Linha editorial', l, { link: insta || undefined })), ...(b?.formatos || []).map((f, k) => ref(`formato:${k}`, curto(f), 'Formato que mais funciona', f, { link: insta || undefined }))],
    ideias: C.ideias,
    atrasados: [...C.atrasados.map((i) => ({ ...i, quando: iso(itens.find((p) => p.id === i.peca)?.prazo_iso) || iso(itens.find((p) => p.id === i.peca)?.veiculacao_iso) })), ...C.pendencias],
    producao: itens.filter((p) => p.origem !== 'solicitacao' && aberta(p)).map(daOp),
    solicitacoes: itens.filter((p) => p.origem === 'solicitacao' && aberta(p)).map(daOp),
    arquivos: [porta('drive', 'Pasta no Drive', pastas.drive, 'Ninguém guardou o endereço da pasta deste cliente ainda.'), porta('planejamento', 'Planejamento', pastas.planejamento, 'Sem link do planejamento no cadastro.'),
      ...(pastas.link || pastas.manus ? [porta('link', /manus\.im/i.test(String(pastas.link)) ? 'Projeto no Manus' : 'Link externo', pastas.link, 'Marcado como tendo projeto no Manus, mas sem endereço.')] : []),
      ref('documento', 'Documento de acessos', pastas.documento ? 'Logins e senhas da conta' : 'Ainda sem documento', pastas.documento ? 'Logins, senhas e telefones da conta. Só abre para quem administra, na ficha do cliente.' : 'Este cliente ainda não tem documento de acessos. Escreva o primeiro na ficha do cliente.', { falta: !pastas.documento }),
      ...(pastas.temFicha ? [ref('atas', 'Reuniões e atas', pastas.atas ? pl(pastas.atas, 'reunião registrada', 'reuniões registradas') : 'Nenhuma reunião registrada', 'O que ficou combinado nas reuniões com o cliente, com data e autor. Fica na ficha do cliente, na aba Reuniões.')] : []),
      ...(insta ? [ref('insta', 'Perfil no Instagram', b!.instagram!, insta, { link: insta })] : [])],
    aprendizados: C.aprendizados };
  return AREAS.map((a) => ({ ...a, itens: por[a.id] || [] }));
}
export const NOME_DA_ORIGEM: Record<Item['origem'], string> = { central: 'Central', operacao: 'Operação', referencia: 'Referências', navegador: 'Notas' };
// A atividade de um cliente: tudo o que entrou, do mais novo para o mais velho (sem data por último).
export function atividade(areas: Area[], origem: Item['origem'] | '') {
  return areas.flatMap((a) => a.itens.map((i) => ({ area: a.nome, cor: a.cor, i }))).filter((x) => !origem || x.i.origem === origem).sort((a, b) => (b.i.quando || '').localeCompare(a.i.quando || '') || a.i.titulo.localeCompare(b.i.titulo, 'pt-BR'));
}
export const contagemPorOrigem = (areas: Area[]) => { const c: Record<Item['origem'], number> = { central: 0, operacao: 0, referencia: 0, navegador: 0 }; for (const a of areas) for (const i of a.itens) c[i.origem] += 1; return c; };
// Os clientes do cérebro: os ativos do cadastro e os que têm estudo, por nome, com quantas regras de arte cada um tem.
export function clientesDoCerebro(ativos: string[], guardado: Record<string, Partial<Notas>>, base: BaseDoCerebro[] = VYBES_CEREBRO_BASE) {
  const nomes = new Map<string, string>();
  for (const n of ativos) nomes.set(chaveDoCerebro(estudoDe(n, base)?.nome || n), n);
  for (const b of base) if (!nomes.has(chaveDoCerebro(b.nome))) nomes.set(chaveDoCerebro(b.nome), b.nome);
  return [...nomes.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((nome) => ({ nome, regras: (estudoDe(nome, base)?.regras || []).length + notasDe(guardado, nome).regras.length, noCadastro: ativos.includes(nome) }));
}
// ── o estudo da central (GET area=vybes&etapa=estudo&cliente=…) ──
export type Achado = { nome?: string; texto?: string; observacao?: string; prova?: string; porque?: string; titulo?: string; formato?: string };
export type Estudo = { ultimo?: { em?: string; setor?: string; posicionamento?: string; concorrentes?: Achado[]; ameacas?: Achado[]; oportunidades?: Achado[]; ideias?: Achado[]; confirmar?: string[]; fontes?: { ficha?: boolean; instagram?: boolean; noticiasCliente?: number; noticiasSetor?: number; licoes?: number } } | null };
const ETIQUETAS: [RegExp, string][] = [[/\[FICHA\]/g, 'ficha do cliente'], [/\[INSTAGRAM\]/g, 'Instagram'], [/\[NOTICIA_CLIENTE\]/g, 'notícia do cliente'], [/\[NOTICIA_SETOR\]/g, 'notícia do setor'], [/\[LICAO\]/g, 'lição da equipe']];
export const semEtiqueta = (t?: string) => ETIQUETAS.reduce((s, [re, nome]) => s.replace(re, nome), String(t || '')).trim();
export function sinapses(e: Estudo | undefined) {
  const u = e?.ultimo; if (!u) return null;
  const f = u.fontes || {}, fontes = [f.ficha ? 'Ficha do cliente' : '', f.instagram ? 'Instagram' : '', f.noticiasCliente ? `Notícias do cliente (${f.noticiasCliente})` : '', f.noticiasSetor ? `Notícias do setor (${f.noticiasSetor})` : '', f.licoes ? `Lições da equipe (${f.licoes})` : ''].filter(Boolean);
  const lista = (l: Achado[] | undefined, vazio: string) => ({ vazio, itens: (l || []).slice(0, 3).map((x) => ({ texto: semEtiqueta(x.titulo ? `${x.formato ? `${x.formato}: ` : ''}${x.titulo}` : x.nome || x.texto), prova: semEtiqueta(x.prova || x.observacao || x.porque) })) });
  return { cabeca: `${ddmm(u.em)} · ${pl(fontes.length, 'fonte', 'fontes')} · feito pelo Alex com o Qwen`, setor: u.setor || '', posicionamento: u.posicionamento || '', fontes,
    areas: [['Oportunidades', lista(u.oportunidades, 'Nenhuma com prova.')], ['Ameaças', lista(u.ameacas, 'Nenhuma com prova.')], ['Concorrentes', lista(u.concorrentes, 'Nenhum citado nas fontes.')], ['Ideias', lista(u.ideias, 'Nenhuma.')]] as [string, ReturnType<typeof lista>][], confirmar: (u.confirmar || []).map(semEtiqueta) };
}
export const SEM_ESTUDO = 'Ainda não estudado. O Alex estuda 2 clientes por noite, de domingo a quinta, às 22h.';
