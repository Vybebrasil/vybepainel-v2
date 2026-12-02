// vybe-dominio.js — leitura vinda das tabelas próprias, em vez do espelho do Monday.
//
// O /api/operational-mirror devolve 3,16 MB: a resposta do Monday inteira, com os
// column_values crus e os updates de cada item. O /api/conteudos devolve 604 KB
// já recortados, com os catálogos de status e pessoas viajando uma vez em vez de
// repetidos por item.
//
// A conversão abaixo devolve os itens ao formato do Monday e entrega ao
// processItemsAll que já existe. Reimplementar a derivação de semana, dia,
// atraso e formato de data criaria duas verdades que divergiriam com o tempo;
// assim a regra continua num lugar só.

const CONTEUDOS_API = '/api/conteudos';
const VYBE_EMERGENCY_SOURCE_KEY = 'vybe_emergency_source_v1';
const VYBE_EMERGENCY_WRITE_KEY = 'vybe_emergency_write_v1';
let CATALOGO_CAPTACAO = [];
let CATALOGO_OPCOES = [];
// A LISTA DE STATUS DAS SOLICITACOES, COMO ELA E.
//
// Ela ja vinha do servidor em toda leitura de Demandas e era jogada fora. Sem
// ela, a tela so conhecia os status que alguma solicitacao estava usando naquele
// momento, mais uma lista escrita a mao no codigo. Duas consequencias: um status
// existente mas vazio ficava invisivel — nao dava para ver nem para tirar — e um
// nome da lista escrita a mao era oferecido mesmo quando o quadro nao o tinha.
let CATALOGO_STATUS_DEMANDAS = [];
let DOMINIO_ULTIMA_RESPOSTA = null;

// O banco da Vybe é a autoridade de leitura. O espelho do Monday permanece
// disponível somente como contingência administrativa explícita durante o corte.
// Uma preferência antiga do navegador nunca pode devolver autoridade ao Monday.
// Emergência documentada (somente administradores):
//   localStorage.setItem('vybe_emergency_source_v1','espelho')
// Para voltar ao modo normal:
//   localStorage.removeItem('vybe_emergency_source_v1')
function fonteDeLeitura() { return 'dominio'; }
function espelhoSomenteObservador() { return fonteDeLeitura() === 'dominio'; }

// Leitura incompleta nao pode passar por leitura boa: sem o catalogo de status
// as pecas aparecem sem a cor da etiqueta, e quem olha conclui que o dado e
// esse. O aviso sai uma vez por tipo de falha — repetir a cada releitura viraria
// barulho que se aprende a ignorar.
const FALHAS_JA_AVISADAS = new Set();
function avisarSeVeioIncompleto(dados) {
  const faltou = Array.isArray(dados?.degradado) ? dados.degradado : [];
  if (!faltou.length || typeof showToast !== 'function') return;
  const chave = faltou.slice().sort().join(',');
  if (FALHAS_JA_AVISADAS.has(chave)) return;
  FALHAS_JA_AVISADAS.add(chave);
  const nomes = { status: 'status', captacao: 'captação', opcoes: 'formatos e etiquetas' };
  showToast(`As peças carregaram, mas ${faltou.map((f) => nomes[f] || f).join(' e ')} não. `
    + 'As cores e os nomes desses campos podem aparecer em branco até isso se resolver.', 'info', 10000);
}

async function buscarDominio() {
  const resposta = await fetch(CONTEUDOS_API, { credentials: 'same-origin', cache: 'no-store' });
  if (!resposta.ok) throw new Error(`Domínio indisponível (${resposta.status})`);
  const dados = await resposta.json();
  if (!Array.isArray(dados?.itens)) throw new Error('Resposta do domínio sem lista de itens.');
  avisarSeVeioIncompleto(dados);
  DOMINIO_ULTIMA_RESPOSTA = dados;
  return dados;
}

// ── ler só o que mudou ────────────────────────────────────────────────────────
//
// O painel perguntava "mudou alguma coisa?" baixando o quadro inteiro — 604 KB,
// ~1.850 peças — de quinze em quinze segundos. São 145 MB por hora e por aba, e
// foi isso que estourou a cota do banco e derrubou o sistema inteiro.
//
// Agora a pergunta tem o tamanho de uma pergunta. O servidor devolve as peças
// carimbadas depois da última leitura e a assinatura do conjunto; quando nada
// mudou, a resposta são algumas centenas de bytes e a tela nem redesenha.
//
// A ASSINATURA É O QUE RESPONDE PELO QUE SUMIU. "Só o que mudou" nunca fala de
// quem deixou de existir: peça apagada, ou de cliente que foi desativado, não
// tem estado novo para mandar. Enquanto a assinatura não muda, ninguém entrou
// nem saiu; quando muda, a lista de ids vem junto e diz quem ficou.
function ordemDoRecorte(a, b) {
  // A mesma ordem da leitura inteira — veiculação, nulos no fim, depois o id.
  // Sem isto, a peça remendada saltaria de lugar na lista a cada alteração.
  const va = a.veiculacao_iso || '';
  const vb = b.veiculacao_iso || '';
  if (va !== vb) { if (!va) return 1; if (!vb) return -1; return va < vb ? -1 : 1; }
  return String(a.id) < String(b.id) ? -1 : 1;
}

// Os dois quadros têm a mesma leitura incremental no servidor (/api/conteudos e
// /api/conteudos?board=demandas). As solicitações eram lidas uma vez e nunca
// mais: a peça que alguém cadastrava no quadro de Demandas só aparecia nas
// tarefas de quem faz depois de um F5 (Reriston, 02/12/2026).
let DEMANDAS_ULTIMA_RESPOSTA = null;
const LEITURA_DO_QUADRO = {
  producao: { qs: '', ler: () => DOMINIO_ULTIMA_RESPOSTA, guardar: (d) => { DOMINIO_ULTIMA_RESPOSTA = d; }, inteira: () => buscarDominio() },
  demandas: { qs: 'board=demandas&', ler: () => DEMANDAS_ULTIMA_RESPOSTA, guardar: (d) => { DEMANDAS_ULTIMA_RESPOSTA = d; }, inteira: () => buscarDemandas() },
};

async function buscarMudancas(quadro = 'producao') {
  const L = LEITURA_DO_QUADRO[quadro] || LEITURA_DO_QUADRO.producao;
  const anterior = L.ler();
  // Sem base anterior não há o que remendar: a primeira leitura é inteira.
  if (!anterior?.gerado_em || !Array.isArray(anterior.itens)) return { dados: await L.inteira(), mudou: true };

  const url = `${CONTEUDOS_API}?${L.qs}desde=${encodeURIComponent(anterior.gerado_em)}`
    + `&assinatura=${encodeURIComponent(anterior.assinatura || '')}`;
  const resposta = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  if (!resposta.ok) throw new Error(`Domínio indisponível (${resposta.status})`);
  const novo = await resposta.json();
  // Resposta que não é incremental é leitura inteira: vale como base nova.
  if (!novo?.incremental) {
    if (!Array.isArray(novo?.itens)) throw new Error('Resposta do domínio sem lista de itens.');
    avisarSeVeioIncompleto(novo);
    L.guardar(novo);
    return { dados: novo, mudou: true };
  }

  const mudadas = new Map((novo.itens || []).map((i) => [String(i.id), i]));
  if (!mudadas.size && !novo.ids && novo.assinatura === anterior.assinatura) {
    // Nada mudou. Guarda só o relógio, para a próxima pergunta ser sobre o
    // intervalo certo, e devolve sem mexer em peça nenhuma.
    const mesmo = { ...anterior, gerado_em: novo.gerado_em };
    L.guardar(mesmo);
    return { dados: mesmo, mudou: false };
  }

  const porId = new Map(anterior.itens.map((i) => [String(i.id), i]));
  for (const [id, item] of mudadas) porId.set(id, item);
  if (Array.isArray(novo.ids)) {
    const ficaram = new Set(novo.ids.map(String));
    for (const id of [...porId.keys()]) if (!ficaram.has(id)) porId.delete(id);
    // REDE DE SEGURANÇA. Se o servidor diz que uma peça está no recorte e a tela
    // não tem nem recebeu ela, alguma mudança não foi carimbada — e a tela
    // passaria a mostrar uma lista incompleta sem nenhum sinal. Nesse caso ela
    // desiste do remendo e lê tudo de novo: custa 604 KB uma vez, e é o que
    // impede um furo de virar dado errado na tela de todo mundo.
    if ([...ficaram].some((id) => !porId.has(id))) {
      console.warn('Leitura incremental incompleta; relendo o quadro inteiro.');
      return { dados: await L.inteira(), mudou: true };
    }
  }

  const dados = {
    ...anterior,
    ...(novo.status ? { status: novo.status, captacao: novo.captacao,
      opcoes: novo.opcoes, pessoas: novo.pessoas } : {}),
    itens: [...porId.values()].sort(ordemDoRecorte),
    gerado_em: novo.gerado_em,
    assinatura: novo.assinatura,
    total: novo.total_no_recorte,
  };
  if (novo.status) avisarSeVeioIncompleto(novo);
  L.guardar(dados);
  return { dados, mudou: true };
}

// Devolve os itens ao formato que o processItemsAll espera.
function dominioComoItensDoMonday(dados) {
  const status = new Map((dados.status || []).map((s) => [s.chave, s]));
  const pessoas = new Map((dados.pessoas || []).map((p) => [String(p.id), p.nome]));
  aplicarFotosDoBanco(dados.pessoas);
  const captacao = new Map((dados.captacao || []).map((c) => [c.chave, c.rotulo]));
  // Tipo de conteúdo, OFF/áudio e prioridade existiam no banco e paravam aqui:
  // a ponte emitia sete colunas e essas três não estavam entre elas, então
  // nenhuma tela tinha como mostrar.
  const porColuna = (colunaId) => new Map((dados.opcoes || [])
    .filter((o) => o.coluna_id === colunaId).map((o) => [o.chave, o]));
  const catTipo = porColuna('lista_suspensa__1');
  const catOff = porColuna('color_mkynd7j8');
  const catPrio = porColuna('color_mm164yv8');
  // O catálogo era lido e jogado fora. A tabela por grupo precisa dele para
  // oferecer as opções de captação sem uma segunda ida ao servidor.
  CATALOGO_OPCOES = dados.opcoes || [];
  CATALOGO_CAPTACAO = (dados.captacao || []).map((c) => ({
    chave: c.chave, rotulo: c.rotulo, cor: c.cor || '', borda: c.borda || '', ativa: c.ativa !== false,
  }));
  const C = COLUNAS.producao;

  return (dados.itens || []).map((item) => {
    const st = status.get(item.status_chave) || {};
    const clientes = item.clientes && item.clientes.length ? item.clientes : [item.cliente].filter(Boolean);
    const ids = item.responsavel_ids || [];

    return {
      id: item.id, clientes,
      name: item.nome || '',
      updated_at: item.updated_at || '',
      group: { id: item.grupo_id || '', title: item.grupo || '' },
      updates: item.contexto_status ? [item.contexto_status] : [],
      // Nao e coluna do Monday: la o campo nao existe. Viaja solto no item e o
      // processItems o copia — e o unico jeito de o CARTAO saber que a peca ja
      // tem material sem abrir a peca.
      material_bruto: typeof item.material_bruto === 'string' ? item.material_bruto : null,
      tem_briefing: typeof item.tem_briefing === 'boolean' ? item.tem_briefing : null,
      // Quando e por quem foi cadastrada: também não são colunas do Monday.
      criado_em: item.criado_em || '', cadastrado_por: item.cadastrado_por || '',
      column_values: [
        { id: C.cliente, text: clientes.join(', '), value: null },
        { id: C.formato, text: item.formato || '', value: null },
        {
          id: C.status,
          text: st.rotulo || '',
          index: st.indice ?? null,
          label_style: { color: st.cor || '', border: st.borda || '' },
          updated_at: item.status_updated_at || '',
          value: null,
        },
        { id: C.captacao, text: captacao.get(item.captacao_chave) || '', value: null },
        { id: C.etapa, text: item.tipo_conteudo
            || (item.tipo_conteudo_chaves || []).map((k) => catTipo.get(k)?.rotulo).filter(Boolean).join(', '),
          value: null },
        { id: 'color_mkynd7j8', text: catOff.get(item.off_audio_chave)?.rotulo || '',
          label_style: { color: catOff.get(item.off_audio_chave)?.cor || '',
                         border: catOff.get(item.off_audio_chave)?.borda || '' }, value: null },
        { id: 'color_mm164yv8', text: catPrio.get(item.prioridade_chave)?.rotulo || '',
          label_style: { color: catPrio.get(item.prioridade_chave)?.cor || '',
                         border: catPrio.get(item.prioridade_chave)?.borda || '' }, value: null },
        { id: C.prazo, text: item.prazo_iso || '', value: null },
        { id: C.veiculacao, text: item.veiculacao_iso || '', value: null },
        {
          id: C.responsavel,
          // O processItems monta o campo 'responsavel' a partir do TEXTO desta
          // coluna, não do value. Mandar vazio apagaria o nome de quem responde
          // pela peça na tela inteira.
          text: ids.map((i) => pessoas.get(String(i))).filter(Boolean).join(', '),
          value: ids.length
            ? JSON.stringify({ personsAndTeams: ids.map((id) => ({ id: Number(id), kind: 'person' })) })
            : null,
        },
      ],
    };
  });
}

// Mesmo contrato do applyMirrorSnapshot: monta DADOS e entrega ao painel.
async function puxarDominio() {
  const { dados, mudou } = await buscarMudancas();
  if (!mudou) {
    // Nada mudou: não redesenha. Além do tráfego, isto tira do caminho uma
    // reconstrução completa da tela a cada quinze segundos — que era o motivo de
    // a lista piscar e de um menu aberto se fechar sozinho.
    setSyncHealth('healthy', `Lendo do banco da Vybe às ${new Date().toLocaleTimeString('pt-BR')}`);
    return true;
  }
  const brutos = dominioComoItensDoMonday(dados);
  const meta = calcWeeks();
  const todos = processItemsAll(brutos, meta);
  // Uma lista vazia confirmada é válida; não ressuscitar o cache nem recorrer
  // ao Monday quando o último conteúdo foi removido ou saiu do recorte.

  const opcoes = (dados.status || []).map((s) => ({
    index: s.indice, label: s.rotulo, color: s.cor, border: s.borda,
  }));
  applyCachedProductionDataset(todos, opcoes);
  saveProductionCache();
  cacheSyncLabel(`Banco próprio · ${todos.length} ${todos.length === 1 ? 'conteúdo' : 'conteúdos'} · ${dados.total} no recorte`);
  setSyncHealth('healthy', `Lendo do banco da Vybe às ${new Date().toLocaleTimeString('pt-BR')}`);
  return true;
}

// Compara as duas fontes item a item, sem alterar a tela. É o que decide se dá
// para trocar: enquanto houver divergência, o espelho continua mandando.
async function compararFontes() {
  const [espelho, dominio] = await Promise.all([mirrorRequest(), buscarDominio()]);
  const meta = calcWeeks();
  const a = processItemsAll(Array.isArray(espelho?.items) ? espelho.items : [], meta);
  const b = processItemsAll(dominioComoItensDoMonday(dominio), meta);

  const chave = (d) => [d.cliente, d.nome, d.status, d.formato, d.prazo_iso, d.veiculacao_iso,
                        (d.responsavel_ids || []).join('+'), d.semana, d.grupo].join('~');
  const mapaA = new Map(a.map((d) => [String(d.id), d]));
  const mapaB = new Map(b.map((d) => [String(d.id), d]));

  const soEspelho = [...mapaA.keys()].filter((id) => !mapaB.has(id));
  const soDominio = [...mapaB.keys()].filter((id) => !mapaA.has(id));
  const divergentes = [];
  for (const [id, d] of mapaA) {
    const o = mapaB.get(id);
    if (o && chave(d) !== chave(o)) {
      const campos = ['cliente','nome','status','formato','prazo_iso','veiculacao_iso','semana','grupo']
        .filter((c) => String(d[c] ?? '') !== String(o[c] ?? ''));
      divergentes.push({ id, campos, espelho: campos.map((c) => d[c]), dominio: campos.map((c) => o[c]) });
    }
  }
  return {
    espelho: a.length, dominio: b.length,
    so_no_espelho: soEspelho.length, so_no_dominio: soDominio.length,
    divergentes: divergentes.length,
    exemplos: divergentes.slice(0, 5),
    identico: !soEspelho.length && !soDominio.length && !divergentes.length,
  };
}

// ── escrita ───────────────────────────────────────────────────────────────────
// Grava pelo /api/conteudo, que escreve no banco e replica no Monday. Só vale
// para o board de Produção: itens do board de Demandas não estão no domínio e
// continuam pelo caminho antigo.
//
// A gravação própria é obrigatória. A contingência de escrita direta no Monday
// só pode ser ativada conscientemente por um administrador durante incidente:
//   localStorage.setItem('vybe_emergency_write_v1','monday')
// Para voltar ao modo normal:
//   localStorage.removeItem('vybe_emergency_write_v1')
function escritaDupla() { return true; }

// Mesma regra do servidor, para o rótulo virar chave.
function chaveDeStatus(rotulo) {
  return String(rotulo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

async function gravarNoDominio(corpo) {
  const resposta = await fetch('/api/conteudo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(corpo),
  });
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados?.error || `Falha ao gravar (${resposta.status})`);
  return dados;
}

// true quando a escrita dupla atendeu; false quando o chamador deve seguir pelo
// caminho antigo. Com _devolve, entrega a resposta inteira: quem cria precisa do
// id que o Monday acabou de dar.
async function tentarEscritaDupla(item, corpo) {
  if (!escritaDupla()) return false;
  // Item de Demandas costumava cair fora daqui porque aquele board não existia no
  // nosso banco. Existe agora, com as mesmas tabelas — e o servidor sabe qual
  // coluna usar em cada um.
  const devolve = corpo?._devolve;
  if (devolve) { corpo = { ...corpo }; delete corpo._devolve; }
  try {
    const r = await gravarNoDominio(corpo);
    if (String(r.replica_monday || '').startsWith('pendente')) {
      console.warn('Gravado no banco; réplica do Monday entrou na fila:', r.replica_monday);
      showToast('✓ Salvo no Vybe · cópia de contingência enfileirada', 'info', 6000);
    }
    // O servidor deixou de RECUSAR combinações estranhas de data e passou a
    // devolver um aviso. Ele aparece aqui, num lugar só — quem grava não
    // precisa saber que existe.
    if (r?.aviso) showToast(`Salvo · atenção: ${r.aviso}`, 'info', 8000);
    return devolve ? r : true;
  } catch (erro) {
    console.error('Escrita no banco Vybe falhou; o Monday não receberá uma gravação paralela.', erro);
    showToast(`Não foi possível salvar no banco Vybe: ${erro.message}`, 'error', 7000);
    // Quem chamou não repete o aviso (a troca de status tinha um segundo, logo em seguida).
    try { erro.vbAvisado = true; } catch { /* erro congelado: segue sem a marca */ }
    throw erro;
  }
}

// ── demandas ──────────────────────────────────────────────────────────────────
//
// Mesma ideia da produção: converte a resposta do banco de volta ao formato do
// Monday e entrega ao processDemandas que já existe. Reimplementar a derivação
// criaria duas verdades sobre os mesmos números.

async function buscarDemandas() {
  const resposta = await fetch(`${CONTEUDOS_API}?board=demandas`, { credentials: 'same-origin', cache: 'no-store' });
  if (!resposta.ok) throw new Error(`Demandas indisponíveis (${resposta.status})`);
  const dados = await resposta.json();
  if (!dados?.itens) throw new Error('Resposta de demandas sem itens.');
  // Base da próxima pergunta "o que mudou?" (buscarMudancas('demandas')).
  DEMANDAS_ULTIMA_RESPOSTA = dados;
  return dados;
}

function demandasComoItensDoMonday(dados) {
  const status = new Map((dados.status || []).map((s) => [s.chave, s]));
  CATALOGO_STATUS_DEMANDAS = (dados.status || []).map((s) => ({
    chave: s.chave, rotulo: s.rotulo, indice: s.indice ?? null,
    cor: s.cor || '', borda: s.borda || s.cor || '',
  }));
  const pessoas = new Map((dados.pessoas || []).map((p) => [String(p.id), p.nome]));
  const prioridades = new Map((dados.opcoes || [])
    .filter((o) => o.coluna_id === 'color_mkwtgakv').map((o) => [o.chave, o]));
  const C = COLUNAS.demandas;

  return (dados.itens || []).map((item) => {
    const st = status.get(item.status_chave) || {};
    const pr = prioridades.get(item.prioridade_chave) || {};
    const clientes = item.clientes && item.clientes.length ? item.clientes : [item.cliente].filter(Boolean);
    const ids = item.responsavel_ids || [];

    return {
      id: item.id, clientes,
      name: item.nome || '',
      updated_at: item.updated_at || '',
      group: { id: item.grupo_id || '', title: item.grupo || '' },
      updates: [],
      material_bruto: typeof item.material_bruto === 'string' ? item.material_bruto : null,
      tem_briefing: typeof item.tem_briefing === 'boolean' ? item.tem_briefing : null,
      // Andamento das tarefas: viaja fora das colunas porque não é coluna do
      // Monday — é contagem nossa, para a fila mostrar 3/12 sem abrir a peça.
      tarefas: item.tarefas || 0,
      tarefas_feitas: item.tarefas_feitas || 0,
      criado_em: item.criado_em || '', cadastrado_por: item.cadastrado_por || '',
      column_values: [
        { id: C.cliente, text: clientes.join(', '), value: null },
        { id: C.formato, text: item.formato || '', value: null },
        { id: C.prioridade, text: pr.rotulo || '',
          label_style: { color: pr.cor || '', border: pr.borda || '' }, value: null },
        { id: C.prazo, text: item.prazo_iso || '', value: null },
        { id: C.veiculacao, text: item.veiculacao_iso || '', value: null },
        { id: C.status, text: st.rotulo || '', index: st.indice ?? null,
          label_style: { color: st.cor || '', border: st.borda || '' },
          updated_at: item.status_updated_at || '', value: null },
        { id: C.responsavel,
          text: ids.map((i) => pessoas.get(String(i))).filter(Boolean).join(', '),
          value: ids.length
            ? JSON.stringify({ personsAndTeams: ids.map((id) => ({ id: Number(id), kind: 'person' })) })
            : null },
      ],
    };
  });
}

// As fotos do time estavam escritas no código, apontando para files.monday.com —
// no dia em que o Monday sair, todo avatar quebra. Quem já trocou a própria foto
// passa a ser servido pelo Drive da Vybe; quem não trocou continua com a antiga
// até trocar.
//
// Desde 20/10/2026 (Paulo) a fotinha de quem tem personagem no Escritório é a
// cabeça dele (mapaCabecaUrl), em todas as telas que leem user.photo; a foto
// do Drive fica em user.fotoReal. O endereço sai do visual, então trocar o
// personagem troca a fotinha na próxima leitura, sem gerar nada à mão.
function aplicarFotosDoBanco(pessoas) {
  if (!Array.isArray(pessoas) || typeof TEAM_USERS === 'undefined') return;
  const porId = new Map(pessoas.map((p) => [String(p.id), p]));
  TEAM_USERS.forEach((u) => {
    const p = porId.get(String(u.id));
    if (!p) return;
    if (p.foto_url) u.fotoReal = p.foto_url;
    // Quem é dono vem do servidor (ehDonoPessoa, PR #544): o "ver como" do mundo usa para mostrar a tela de outro dono.
    if (typeof p.dono === 'boolean') u.dono = p.dono;
    const cabeca = p.personagem && typeof mapaCabecaUrl === 'function' ? mapaCabecaUrl(p.personagem) : null;
    u.photo = cabeca || u.fotoReal || u.photo;
  });
}
