// CREATORS (Produção; creatorsM em vybe-mundo-comercial.js:1932-2015, lido por inteiro; servidor em server/comercial.js
// :308-316 e :403-419; inventário v3/inventario/creators.md): os influenciadores de Irecê e região, com o @, os
// seguidores, o engajamento, o contato e as campanhas. Filtros, os quatro números, "Pede ação", o cartão do mais grave,
// "Por status", "Por nicho" e os corpos das gravações. Módulo puro.
export type Campanha = { id: string; creator_id?: string; cliente_nome: string; inicio: string; fim?: string | null; status: 'planejada' | 'ativa' | 'encerrada' | string; em_campanha?: boolean };
export type Creator = { id: string; nome: string; arroba?: string | null; seguidores?: number | null; engajamento?: number | null; nicho?: string | null; cidade?: string | null; contato?: string | null; observacoes?: string | null; campanhas?: Campanha[]; em_campanha?: boolean };
export type Dados = { creators: Creator[]; opcoes?: { nichos?: string[]; cidades?: string[] }; campanhas_disponivel?: boolean; pode?: { editar_comercial?: boolean } };

const pl = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const norm = (t: unknown) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const igual = (a: unknown, b: unknown) => norm(a) === norm(b);
export const pc = (v?: number | null) => (v == null ? '—' : `${String(v).replace('.', ',')}%`);
export const dm = (iso?: string | null) => (iso ? `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}` : '');
// 12.400 → "12,4 mil"; 1.250.000 → "1,3 mi" (curto, :892).
export function curto(v?: number | null): string { const n = Number(v) || 0, f = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 }); return n >= 1e6 ? `${f(n / 1e6)} mi` : n >= 1e3 ? `${f(n / 1e3)} mil` : f(Math.round(n)); }
export const iniciais = (nome: string) => nome.trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase();
export const nomes = (l: { nome: string }[]) => { const n = l.slice(0, 2).map((x) => x.nome); return l.length > 2 ? `${n.join(', ')} e mais ${l.length - 2}` : n.join(' e '); };

export const deIrece = (c: Creator) => igual(c.cidade, 'Irecê');
export const semContato = (c: Creator) => !String(c.contato || '').trim();
export const semNicho = (c: Creator) => !String(c.nicho || '').trim();
export const emCampanha = (c: Creator) => Boolean(c.em_campanha);
// Os recortes: '' = todos; "c:<cidade>" = uma cidade da região.
export const RECORTES: Record<string, [string, (c: Creator) => boolean]> = { irece: ['Irecê', deIrece], regiao: ['Região', (c) => !deIrece(c)], campanha: ['Em campanha', emCampanha], sem: ['Sem contato', semContato], com: ['Com contato', (c) => !semContato(c)], semnicho: ['Sem nicho', semNicho] };
export const passa = (c: Creator, chave: string) => (!chave ? true : chave.startsWith('c:') ? igual(c.cidade, chave.slice(2)) : RECORTES[chave] ? RECORTES[chave][1](c) : true);
export const nomeDoRecorte = (chave: string) => (!chave ? 'Todos' : chave.startsWith('c:') ? chave.slice(2) : RECORTES[chave]?.[0] || chave);
export type Filtro = { chave: string; nicho: string; busca: string; porEngajamento: boolean };
export const FILTRO_INICIAL: Filtro = { chave: '', nicho: '', busca: '', porEngajamento: false };
// A busca olha o nome e o @ (filtrarCreators, shared/comercial-calculos.js:185); a ordem é a dos seguidores, ou a do engajamento.
export function listar(todos: Creator[], f: Filtro): Creator[] {
  const b = norm(f.busca).replace(/^@/, ''), n = norm(f.nicho);
  const l = todos.filter((c) => passa(c, f.chave) && (!n || norm(c.nicho) === n) && (!b || `${norm(c.nome)} ${norm(c.arroba).replace(/^@/, '')}`.includes(b))).sort((a, z) => (Number(z.seguidores) || 0) - (Number(a.seguidores) || 0) || a.nome.localeCompare(z.nome, 'pt-BR'));
  return f.porEngajamento ? [...l].sort((a, z) => (Number(z.engajamento) || 0) - (Number(a.engajamento) || 0)) : l;
}

export function montar(d: Dados, hoje: string) {
  const todos = d.creators || [], nichos = (d.opcoes?.nichos || []).filter(Boolean), cidades = (d.opcoes?.cidades || []).filter((x) => x && !igual(x, 'Irecê')), temCampanhas = d.campanhas_disponivel !== false;
  const emDias = (iso: string) => Math.round((Date.parse(`${String(iso).slice(0, 10)}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 864e5), camps = todos.flatMap((c) => (c.campanhas || []).map((k) => ({ c, k })));
  const comEng = todos.filter((c) => Number(c.engajamento) > 0), pede = todos.filter(semContato), semN = todos.filter(semNicho);
  return { todos, nichos, cidades, temCampanhas, edita: Boolean(d.pode?.editar_comercial), pede, semN, nCamp: todos.filter(emCampanha).length, alcance: todos.reduce((s, c) => s + (Number(c.seguidores) || 0), 0),
    engMedio: comEng.length ? Math.round((comEng.reduce((s, c) => s + Number(c.engajamento), 0) / comEng.length) * 10) / 10 : null,
    // As campanhas que pedem olho: as em andamento que acabam em até 7 dias e as planejadas que começam em até 7 dias.
    acabando: camps.filter(({ k }) => k.em_campanha && k.fim && emDias(k.fim) >= 0 && emDias(k.fim) <= 7), comecando: camps.filter(({ k }) => !k.em_campanha && k.status !== 'encerrada' && k.inicio && emDias(k.inicio) >= 0 && emDias(k.inicio) <= 7),
    clientesEmCampanha: [...new Set(camps.filter(({ k }) => k.status !== 'encerrada').map(({ k }) => k.cliente_nome).filter(Boolean))],
    porNicho: nichos.map((n) => ({ nicho: n, n: todos.filter((c) => igual(c.nicho, n)).length })).sort((a, b) => b.n - a.n) };
}
export type Quadro = ReturnType<typeof montar>;
const nomesK = (l: { c: Creator; k: Campanha }[]) => { const n = l.slice(0, 2).map(({ c, k }) => `${c.nome} (${k.cliente_nome})`); return l.length > 2 ? `${n.join(', ')} e mais ${l.length - 2}` : n.join(' e '); };
export const subtitulo = (Q: Quadro) => `influenciadores de Irecê e região · ${pl(Q.todos.length, 'cadastrado', 'cadastrados')} · ${pl(Q.nichos.length, 'nicho', 'nichos')}`;
export function numeros(Q: Quadro): { rotulo: string; valor: string; sub: string; tom: '' | 'perigo'; filtro: string | null; dica: string }[] {
  return [{ rotulo: 'Creators', valor: String(Q.todos.length), sub: `${pl(Q.nichos.length, 'nicho', 'nichos')} · ${Q.todos.filter(deIrece).length} em Irecê`, tom: '', filtro: '', dica: 'Mostrar todos' },
    { rotulo: 'Sem contato', valor: String(Q.pede.length), sub: 'não dá para chamar', tom: Q.pede.length ? 'perigo' : '', filtro: 'sem', dica: 'Mostrar só quem está sem contato' },
    { rotulo: 'Em campanha', valor: Q.temCampanhas ? String(Q.nCamp) : '—', sub: Q.temCampanhas ? (Q.clientesEmCampanha.length ? pl(Q.clientesEmCampanha.length, 'cliente', 'clientes') : 'nenhuma agora') : 'campanhas indisponíveis', tom: '', filtro: Q.temCampanhas ? 'campanha' : null, dica: 'Mostrar só quem está em campanha' },
    { rotulo: 'Alcance', valor: curto(Q.alcance), sub: `seguidores · ${Q.engMedio != null ? pc(Q.engMedio) : '—'} de engajamento`, tom: '', filtro: null, dica: 'Seguidores somados e engajamento médio' }];
}
export type Pedido = { n: number; titulo: string; sub: string; botao: string; abre?: string; filtro?: string; edita?: string };
export function pedeAcao(Q: Quadro): Pedido[] {
  const p = Q.pede.length, a = Q.acabando.length, c = Q.comecando.length, s = Q.semN.length;
  return [p ? { n: p, titulo: `${p === 1 ? 'Creator' : 'Creators'} sem contato`, sub: `${nomes(Q.pede)} · não dá para chamar na campanha`, ...(Q.edita ? { botao: 'Completar', abre: Q.pede[0].id } : { botao: 'Ver', filtro: 'sem' }) } : null,
    a ? { n: a, titulo: `${a === 1 ? 'Campanha acaba' : 'Campanhas acabam'} em até 7 dias`, sub: nomesK(Q.acabando), botao: 'Ver', abre: Q.acabando[0].c.id } : null,
    c ? { n: c, titulo: `${c === 1 ? 'Campanha começa' : 'Campanhas começam'} em até 7 dias`, sub: nomesK(Q.comecando), botao: 'Ver', abre: Q.comecando[0].c.id } : null,
    s ? { n: s, titulo: `${s === 1 ? 'Creator' : 'Creators'} sem nicho`, sub: `${nomes(Q.semN)} · não aparece no filtro de nicho`, ...(Q.edita ? { botao: 'Completar', edita: Q.semN[0].id } : { botao: 'Ver', filtro: 'semnicho' }) } : null].filter((x): x is NonNullable<typeof x> => Boolean(x));
}
export const NADA_PEDE = 'Nada pedindo ação nos creators agora.';
// O cartão laranja não tem agente: é o número mais grave do setor (:1987).
export type Laranja = { numero: string; frase: string; apoio: string; botoes: { texto: string; abre?: string; filtro?: string; novo?: boolean }[] };
export function laranja(Q: Quadro): Laranja {
  const p = Q.pede.length, a = Q.acabando.length;
  if (!Q.todos.length) return { numero: '', frase: 'Nenhum creator cadastrado', apoio: 'Sem o cadastro não há quem chamar para a campanha.', botoes: Q.edita ? [{ texto: 'Cadastrar o primeiro', novo: true }] : [] };
  if (p) return { numero: String(p), frase: `${p === 1 ? 'creator' : 'creators'} sem contato`, apoio: `${nomes(Q.pede)}. Sem contato não dá para chamar na campanha.`, botoes: [...(Q.edita ? [{ texto: 'Completar', abre: Q.pede[0].id }] : []), ...(p > 1 || !Q.edita ? [{ texto: p === 1 ? 'Ver quem é' : `Ver os ${p}`, filtro: 'sem' }] : [])] };
  if (a) return { numero: String(a), frase: `${a === 1 ? 'campanha acaba' : 'campanhas acabam'} em até 7 dias`, apoio: `${nomesK(Q.acabando)}.`, botoes: [{ texto: 'Ver', abre: Q.acabando[0].c.id }] };
  return { numero: '', frase: 'Todos com contato', apoio: Q.nCamp ? `${pl(Q.nCamp, 'creator', 'creators')} em campanha agora.` : 'Dá para chamar qualquer um para a campanha.', botoes: [] };
}
export const porStatus = (Q: Quadro): { chave: string; rotulo: string; n: number; tom: 'roxo' | 'pronto' | 'perigo' | 'alerta' }[] => [...(Q.temCampanhas ? [{ chave: 'campanha', rotulo: 'Em campanha', n: Q.nCamp, tom: 'roxo' as const }] : []), { chave: 'com', rotulo: 'Com contato', n: Q.todos.length - Q.pede.length, tom: 'pronto' },
  { chave: 'sem', rotulo: 'Sem contato', n: Q.pede.length, tom: 'perigo' }, { chave: 'semnicho', rotulo: 'Sem nicho', n: Q.semN.length, tom: 'alerta' }];
export const totalDeCreators = (Q: Quadro) => pl(Q.todos.length, 'creator', 'creators');
export const totalDeNichos = (Q: Quadro) => pl(Q.nichos.length, 'nicho', 'nichos');

// A linha e o que ela mostra aberta (:1950).
export const estadoDaCampanha = (k: Campanha) => (k.em_campanha ? 'em campanha' : k.status === 'encerrada' ? 'encerrada' : 'planejada');
export const linhaDaCampanha = (k: Campanha) => `${k.cliente_nome} · ${dm(k.inicio)}${k.fim ? ` a ${dm(k.fim)}` : ''}`;
export function linha(c: Creator) {
  const ativa = (c.campanhas || []).find((k) => k.em_campanha), eng = Number(c.engajamento) > 0, seg = Number(c.seguidores) > 0 ? curto(c.seguidores) : '—';
  return { apoio: [c.arroba ? `@${c.arroba}` : 'sem @', c.nicho || '', c.cidade || ''].filter(Boolean).join(' · '), sinal: semContato(c) ? { texto: 'sem contato', tom: 'alerta' as const } : ativa ? { texto: `em campanha · ${ativa.cliente_nome}`, tom: 'pronto' as const } : null,
    numero: seg, rotuloDoNumero: eng ? `${pc(c.engajamento)} eng.` : 'seguidores', detalhes: [['Contato', semContato(c) ? 'não informado' : String(c.contato)], ['Seguidores', seg], ['Engajamento', eng ? pc(c.engajamento) : '—'], ...(c.observacoes ? [['Observações', c.observacoes]] : [])] as [string, string][],
    campanhas: (c.campanhas || []).slice(0, 4) };
}
export const VAZIOS = { nenhum: ['Nenhum creator cadastrado', 'Os influenciadores de Irecê e região aparecem aqui, com o @, os seguidores e o contato.'], filtro: (busca: string) => ['Nenhum creator com esse filtro', busca.trim() ? 'Confira a busca.' : 'Troque a ficha ou o nicho.'] };

// As gravações (POST /api/painel?area=comercial).
export type Ficha = { nome: string; arroba: string; seguidores: string; engajamento: string; nicho: string; cidade: string; contato: string; observacoes: string };
export const fichaDe = (c?: Creator | null): Ficha => ({ nome: c?.nome || '', arroba: c?.arroba ? `@${c.arroba}` : '', seguidores: c?.seguidores == null ? '' : String(c.seguidores), engajamento: c?.engajamento == null ? '' : String(c.engajamento), nicho: c?.nicho || '', cidade: c ? c.cidade || '' : 'Irecê', contato: c?.contato || '', observacoes: c?.observacoes || '' });
const num = (t: string) => Number(String(t).replace('%', '').replace(',', '.'));
export function recusaDaFicha(x: Ficha): string {
  const s = x.seguidores.trim() ? num(x.seguidores) : 0, e = x.engajamento.trim() ? num(x.engajamento) : 0;
  return !x.nome.trim() ? 'Dê um nome ao creator.' : x.nome.trim().length > 120 ? 'O nome passou de 120 caracteres.' : Number.isNaN(s) || s < 0 || !Number.isInteger(s) ? 'Seguidores: um número inteiro.' : Number.isNaN(e) || e < 0 || e > 100 ? 'Engajamento: de 0 a 100 %.' : '';
}
export const corpoDaFicha = (x: Ficha, id?: string) => ({ acao: 'creator_salvar', ...(id ? { id } : {}), nome: x.nome.trim(), arroba: x.arroba.trim(), seguidores: x.seguidores.trim() ? num(x.seguidores) : '', engajamento: x.engajamento.trim() ? num(x.engajamento) : '', nicho: x.nicho.trim(), cidade: x.cidade.trim(), contato: x.contato.trim(), observacoes: x.observacoes.trim() });
// Completar o contato na linha manda o cadastro inteiro com o campo novo (:476).
export const corpoDoContato = (c: Creator, contato: string) => ({ acao: 'creator_salvar', id: c.id, nome: c.nome, arroba: c.arroba ? `@${c.arroba}` : '', seguidores: c.seguidores ?? '', engajamento: c.engajamento ?? '', nicho: c.nicho || '', cidade: c.cidade || '', contato: contato.trim(), observacoes: c.observacoes || '' });
export type NovaCampanha = { cliente_nome: string; inicio: string; fim: string; status: 'planejada' | 'ativa'; observacao: string };
export const campanhaInicial = (hoje: string): NovaCampanha => ({ cliente_nome: '', inicio: hoje, fim: '', status: 'ativa', observacao: '' });
export const recusaDaCampanha = (k: NovaCampanha) => (!k.cliente_nome.trim() ? 'Diga de qual cliente é a campanha.' : !k.inicio ? 'Escolha o início.' : k.fim && k.fim < k.inicio ? 'O fim precisa ser depois do início.' : '');
export const corpoDaCampanha = (creator_id: string, k: NovaCampanha) => ({ acao: 'creator_campanha_salvar', creator_id, cliente_nome: k.cliente_nome.trim(), inicio: k.inicio, fim: k.fim, status: k.status, observacao: k.observacao.trim() });
export const corpoDeEncerrar = (id: string) => ({ acao: 'creator_campanha_status', id, status: 'encerrada' });
export const corpoDeArquivar = (id: string) => ({ acao: 'creator_arquivar', id });
export const AVISO = { contato: 'Contato salvo', salvo: 'Creator salvo.', campanha: 'Campanha salva.', encerrada: 'Campanha encerrada.', arquivado: 'Creator arquivado.' };
export const perguntaDeArquivar = (c: Creator) => ({ titulo: `Arquivar ${c.nome}?`, texto: emCampanha(c) ? 'Ele está em campanha agora. Arquivado, sai da lista.' : 'Sai da lista de creators.' });
