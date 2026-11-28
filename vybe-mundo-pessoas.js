// vybe-mundo-pessoas.js — o setor de Pessoas no Irecity (Paulo, 07/11/2026; inspirado no AgencyFlow).
//
//   VybePessoas.abrir(aba = 'produtividade' | 'rh' | 'projetos' | 'academy' | 'recrutamento' | 'documentos')  → Promise
//   VybePessoas.fechar()
//   VybePessoas.aberto()                                                       → boolean
//   VybePessoas.carga(semana?)  → Promise<{ semana, fim, capacidade, pessoas: [{ id, nome, pecas, atrasadas, etapas, total, pct, nivel }] }>
//                                 a carga atual por pessoa (demandas abertas do painel + etapas de projetos
//                                 da semana), para o Comercial cruzar capacidade × vendas.
//   VybePessoas.novoPedido()    → Promise  abre o RH já no formulário "Nova solicitação ao RH" (atalho do Hoje).
//   window.VybeEspiarProvedores.pessoas    os números da fila do RH (abertos, fora, respondidos) e o
//                                 histórico do clima no mini painel (data-espiar="pessoas:…").
//
// Os dados e as regras de acesso são do servidor (server/pessoas.js, GET/POST
// /api/painel?area=setor_pessoas); as contas são as de shared/pessoas-calculos.js. A tela só
// mostra o que o servidor mandou: quem não é dono nem administra não recebe ranking, pesos,
// metas, resultado do clima, recrutamento nem documentos — então nem há o que esconder aqui.
// O score sai 100% do que já passa pelo painel (prazo, volume, ajustes, atrasos): ninguém preenche nada.
// Celular primeiro: uma coluna, abas que rolam de lado, kanban e linha do tempo com rolagem própria.
(function () {
  'use strict';
  const ABAS = [['produtividade', 'Produtividade'], ['rh', 'Pedidos e calendário'], ['projetos', 'Projetos pontuais'], ['academy', 'Academy'], ['recrutamento', 'Recrutamento'], ['documentos', 'Documentos']];
  // A frase do cabeçalho de cada aba (Padrão Vybe: título, uma frase do que a tela faz e a ação à direita).
  const FRASE = {
    produtividade: 'Entregas no prazo, volume e ritmo de cada pessoa, direto das demandas do painel.',
    rh: 'Pedidos ao RH com prazo de resposta, o calendário do time e a pesquisa de clima.',
    projetos: 'Projetos fora do mensal, com etapas, responsáveis e datas.',
    academy: 'Trilhas de treinamento para quem entra na Vybe.',
    recrutamento: 'Vagas abertas e os candidatos em cada etapa.',
    documentos: 'Contratos e documentos de cada colaborador, com o aviso de renovação.',
  };
  const SO_GESTAO = new Set(['recrutamento', 'documentos']);
  const ACIMA = '#cartao-rapido, #workflow-modal, #workspace-drawer, .brief-overlay, .etq-overlay, dialog[open], #login-gate, .vv-espiar';
  const URL_API = '/api/painel?area=setor_pessoas';
  const AJUDA = {
    produtividade: 'O score de 0 a 100 sai das demandas do painel, sem nada para preencher: entregas no prazo (a data do cliente manda), volume do mês contra a meta do cargo, peças que voltaram para ajuste e o que está atrasado na fila. Cada pessoa vê só o próprio detalhe; o ranking, a carga da semana, os pesos e as metas são dos donos. A carga da semana soma as demandas abertas do painel e as etapas de projeto de cada pessoa contra a capacidade semanal.',
    rh: 'Pedidos ao RH (férias ou folga, documento, reembolso, equipamento) com prazo de resposta em dias úteis por tipo, que os donos ajustam; fora do prazo fica em vermelho. O calendário do time mostra os aniversários (só dia e mês) e as férias e folgas aprovadas. A pesquisa de clima é aberta pelos donos com período e é anônima de verdade: a resposta não guarda quem respondeu nem a hora, e o resultado só aparece somado, com 3 respostas ou mais.',
    projetos: 'Projetos fora do mensal (evento, lançamento, site) com etapas, responsáveis e datas, na linha do tempo.',
    academy: 'Trilhas de treinamento para quem entra na Vybe. Cada aula é um link de vídeo ou documento; marque a aula como feita quando terminar. Os donos montam as trilhas e atribuem a cada pessoa.',
    recrutamento: 'Vagas abertas e os candidatos em cada etapa. As etapas são configuráveis; mover para Aprovado (ou Contratado) conta no tempo médio de contratação. Só os donos e quem administra veem.',
    documentos: 'Contratos e documentos de cada colaborador, com o aviso de renovação nos próximos 30 dias. Sem assinatura eletrônica: o link aponta para o arquivo no Drive. Só os donos e quem administra veem.',
  };
  const NIVEL = { sobrecarregada: ['Sobrecarregada', 'u2'], cheia: ['Cheia', 'u4'], ok: ['Em dia', 'u6'], leve: ['Folga', 'u5'] };
  const SLA = { atrasado: ['Fora do prazo', 'u1'], vence_hoje: ['Vence hoje', 'u2'], no_prazo: ['No prazo', 'u6'], encerrado: ['Encerrado', 'u5'], sem_prazo: ['Sem prazo', 'u5'] };
  const TIPOS_PROJETO = { evento: 'Evento', lancamento: 'Lançamento', site: 'Site', campanha: 'Campanha', outro: 'Outro' };
  const STATUS_PROJETO = { planejado: 'Planejado', andamento: 'Em andamento', concluido: 'Concluído', cancelado: 'Cancelado' };

  const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bahia' }).format(new Date());
  const estado = { raiz: null, janela: null, antes: null, aba: 'produtividade', dados: {}, carregando: false, erro: '', aviso: '', ajuda: false, form: '', editar: null,
    mes: '', pessoa: '', periodo: 'mensal', ref: '', semana: '', vaga: '', tipoPedido: '', filtroPedidos: '', pesquisaVer: '', calMes: '' };
  // O que as telas do padrão v2 guardam enquanto a aba está aberta: busca, ficha do filtro, linha aberta, cartão do baralho.
  const v2Novo = () => ({ busca: '', filtro: '', tipo: '', filtros: false, aberta: '', mostrar: {}, carta: 0, recusando: '', ver: '' });
  estado.v2 = v2Novo();

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
  const br = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '—');
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  // Cabeçalho único da janela (vbCabecalhoHtml e vbFecharHtml, vybe-core.js). Sem o vybe-core (testes), só o título e as ações.
  const cabecalho = (o) => (typeof window !== 'undefined' && typeof window.vbCabecalhoHtml === 'function' ? window.vbCabecalhoHtml(o) : `<h2${o.id ? ` id="${o.id}"` : ''}>${esc(o.titulo)}</h2>${o.texto ? `<p>${esc(o.texto)}</p>` : ''}${o.acoes || ''}`);
  const botaoX = (attr, classe = '') => (typeof window !== 'undefined' && typeof window.vbFecharHtml === 'function' ? window.vbFecharHtml(attr, classe) : `<button type="button" class="vb-janela-x ${classe}" ${attr} aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`);
  const opcoes = (mapa, atual) => Object.entries(mapa).map(([v, r]) => `<option value="${esc(v)}"${String(v) === String(atual ?? '') ? ' selected' : ''}>${esc(r)}</option>`).join('');
  const pessoasOpcoes = (lista, atual, vazio = 'Sem responsável') => `<option value="">${esc(vazio)}</option>` + (lista || []).map((p) => `<option value="${esc(p.id)}"${String(p.id) === String(atual ?? '') ? ' selected' : ''}>${esc(p.nome)}</option>`).join('');
  const chip = ([texto, cls]) => `<span class="vp-chip ${cls}">${esc(texto)}</span>`;
  const somarDias = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

  // Gestão: o servidor diz (campo `gestao`); antes da primeira resposta, o palpite pelo nome.
  function gestao() {
    for (const d of Object.values(estado.dados)) if (d && typeof d.gestao === 'boolean') return d.gestao;
    if (typeof souAdmin === 'function' && souAdmin()) return true;
    // Palpite pela sessão (dono decidido no servidor, server/donos.js), nunca pelo primeiro nome.
    try { return typeof souDonoDaSessao === 'function' && souDonoDaSessao(); } catch { return false; }
  }

  // ---------- rede ----------
  async function pedir(metodo, consulta, corpo) {
    const qs = Object.entries(consulta || {}).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
    const r = await fetch(URL_API + qs, { method: metodo, credentials: 'same-origin', cache: 'no-store', vbGuardar: metodo === 'GET',
      headers: corpo ? { 'Content-Type': 'application/json' } : undefined, body: corpo ? JSON.stringify(corpo) : undefined });
    let d = {}; try { d = await r.json(); } catch { /* resposta sem corpo */ }
    if (!r.ok) throw Object.assign(new Error(d.error || 'Não foi possível falar com o servidor.'), { status: r.status });
    return d;
  }
  function consultaDa(aba) {
    if (aba === 'produtividade') return { aba, mes: estado.mes, pessoa: estado.pessoa };
    if (aba === 'rh' || aba === 'recrutamento') return { aba, periodo: estado.periodo, ref: estado.ref };
    if (aba === 'projetos') return { aba, semana: estado.semana };
    return { aba };
  }
  // quieto: dado novo chegando por trás do guardado (vybe-cache-local.js): sem "Carregando…", só o que mudou repinta.
  async function carregar(aba = estado.aba, { quieto = false } = {}) {
    if (!quieto) { estado.carregando = true; estado.erro = ''; pintar(); }
    try { estado.dados[aba] = await pedir('GET', consultaDa(aba)); }
    catch (e) { estado.erro = e.message; if (e.status === 403 && SO_GESTAO.has(aba)) estado.dados[aba] = { proibido: true }; }
    finally { estado.carregando = false; pintar(); }
    // Folha pelo extrato do banco (só leitura, só donos; o servidor recusa os outros): chega depois e repinta.
    // Carga da semana (auditoria 09/11: saiu de Projetos pontuais e veio para a Produtividade, que é dos donos).
    if (aba === 'produtividade' && estado.dados.produtividade?.gestao) await carregarCarga();
    if (aba === 'rh' && gestao() && window.VybeFinancas?.carregar) await window.VybeFinancas.carregar('rh', mesFolha()).then(() => { if (estado.aba === 'rh') pintar(); });
  }
  globalThis.vbCacheLocal?.aoMudar?.('setor_pessoas', () => { const j = estado.janela; if (j && !j.hidden && j.isConnected !== false && estado.dados[estado.aba]) carregar(estado.aba, { quieto: true }); });
  async function carregarCarga() {
    try { const c = await pedir('GET', { aba: 'projetos', semana: estado.semanaCarga || '' }); if (estado.dados.produtividade) estado.dados.produtividade.cargaSemana = c; }
    catch { if (estado.dados.produtividade) estado.dados.produtividade.cargaSemana = { erro: true }; }
    if (estado.aba === 'produtividade') pintar();
  }
  async function gravar(corpo, sucesso) {
    estado.aviso = 'Salvando…'; avisar();
    try {
      const r = await pedir('POST', {}, corpo);
      // Projeto com cliente: as etapas abertas viram demandas na esteira (servidor, PR #542); o aviso diz quantas.
      const n = Array.isArray(r?.demandas) ? r.demandas.length : 0;
      estado.aviso = n ? `${sucesso} ${n === 1 ? '1 etapa foi' : n + ' etapas foram'} para a esteira como demanda.` : sucesso;
      estado.form = ''; estado.editar = null;
      await carregar();
    } catch (e) { estado.aviso = e.message; avisar(); }
  }

  // Etapa que virou demanda na esteira (projeto com cliente): o status na cor do quadro e o clique abre a peça.
  const demandaDaEtapa = (e) => (e?.demanda_id
    ? `<button type="button" class="vp-etapa-demanda" data-vp-demanda="${esc(e.demanda_id)}" title="Abrir a demanda desta etapa">${typeof statusCor === 'function' ? statusCor({ status: e.demanda_status || 'Na esteira' }) : esc(e.demanda_status || 'Na esteira')}</button>`
    : '');

  // ---------- pedaços comuns ----------
  const vazio = (titulo, texto, botao = '') => `<div class="vp-vazio"><b>${esc(titulo)}</b>${texto ? `<p>${esc(texto)}</p>` : ''}${botao}</div>`;
  const acao = (texto, attrs) => `<button type="button" class="vp-acao" ${attrs}>${esc(texto)}</button>`;
  const sec = (texto, attrs) => `<button type="button" class="vp-sec" ${attrs}>${esc(texto)}</button>`;
  // Escolha em chip do sistema (vbEscolhaHtml, vybe-core.js) no lugar do select nativo (quadros 21 e 61, 10/11/2026).
  // Sem o vybe-core (testes), só o campo escondido com o valor.
  const escolha = (o) => (typeof window.vbEscolhaHtml === 'function' ? window.vbEscolhaHtml(o) : `<input type="hidden" ${o.campo || ''} value="${esc(o.valor ?? '')}">`);
  // A ação principal de cada aba fica no cabeçalho da janela, uma vez só (quadros 21, 40 e 61): o vazio não repete o botão.
  function acaoDoTopo(d) {
    if (!d || d.proibido) return '';
    const a = estado.aba, f = estado.form;
    if (a === 'rh' && f !== 'pedido') return acao('Nova solicitação', 'data-vp-abrir-form="pedido"');
    if (a === 'recrutamento' && f !== 'vaga') return acao('Nova vaga', 'data-vp-abrir-form="vaga"');
    if (a === 'documentos' && f !== 'documento') return acao('Novo documento', 'data-vp-abrir-form="documento"');
    // Sem nenhum projeto, a ação mora no bloco laranja do vazio ("Criar o primeiro projeto"), não no topo.
    if (a === 'projetos' && d.gestao && f !== 'projeto' && projetosVisiveis(d).length) return acao('Novo projeto', 'data-vp-abrir-form="projeto"');
    if (a === 'academy' && d.gestao && d.provisionado !== false && f !== 'trilha') return acao('Nova trilha', 'data-vp-abrir-form="trilha"');
    // Quem não monta trilhas pede uma ao RH (quadro da Academy): abre a solicitação já com o assunto.
    if (a === 'academy' && d.gestao === false) return acao('Pedir uma trilha', 'data-v2p-pedir-trilha');
    return '';
  }
  const semMigracao = (d) => (d?.provisionado === false ? '<p class="vp-nota">Esta parte ainda não está disponível por completo: o que você vê é o começo. Os donos já sabem o que falta.</p>' : '');
  function versus(v, { menorMelhor = false, unidade = '' } = {}) {
    if (!v || v.delta == null) return '<small class="vp-vs">sem base no período anterior</small>';
    if (v.delta === 0) return '<small class="vp-vs">igual ao período anterior</small>';
    const bom = menorMelhor ? v.delta < 0 : v.delta > 0;
    return `<small class="vp-vs ${bom ? 'bom' : 'ruim'}">${v.delta > 0 ? '▲' : '▼'} ${esc(Math.abs(v.delta))}${unidade} vs ${estado.periodo === 'anual' ? 'ano' : 'mês'} anterior</small>`;
  }
  const kpi = (rotulo, valor, extra = '') => `<div class="vp-kpi"><span>${esc(rotulo)}</span><b>${esc(valor ?? '—')}</b>${extra}</div>`;
  // Mês no seletor de período do padrão (vbMesHtml, vybe-core.js): ‹ novembro de 2026 ›, não um campo de texto
  // (quadro 30 do moodboard). Sem o vybe-core (testes) devolve vazio e quem chama mantém o campo.
  const mesHtml = (mes, attr, ano = false) => (typeof window !== 'undefined' && typeof window.vbMesHtml === 'function' ? window.vbMesHtml({ mes, max: hoje().slice(0, 7), attr, ano }) : '');
  function seletorPeriodo() {
    const ref = estado.ref || hoje().slice(0, 7);
    return `<div class="vp-periodo"><div class="vp-seg" role="group" aria-label="Período">
        <button type="button" data-vp-periodo="mensal" aria-pressed="${estado.periodo !== 'anual'}">Mensal</button>
        <button type="button" data-vp-periodo="anual" aria-pressed="${estado.periodo === 'anual'}">Anual</button></div>
      ${mesHtml(ref, 'data-vp-ref-ir', estado.periodo === 'anual') || `<label class="vp-campo-inline"><span class="vp-sr">Mês de referência</span><input type="month" data-vp-ref value="${esc(ref)}" max="${esc(hoje().slice(0, 7))}"></label>`}</div>`;
  }

  // ---------- Padrão v2 (moodboard aprovado em 12/11/2026) ----------
  // Produtividade, Pedidos e calendário, Recrutamento, Documentos e Academy seguem os quadros "Depois": título com a ação, a fala do
  // VYBES, três números, uma barra de filtro, "Pede ação" antes da lista e a linha que abre no lugar. As peças abaixo
  // são as do quadro (cartão, pílula, botão de 38 e de 30, ficha preta quando escolhida); o CSS fica em padrao-v2/pessoas.css.
  const V2 = new Set(['produtividade', 'rh', 'projetos', 'recrutamento', 'documentos', 'academy']);
  const NOME_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
  const SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const diaIso = (v) => String(v || '').slice(0, 10);
  const entre = (a, b) => Math.round((Date.parse(diaIso(b) + 'T12:00:00Z') - Date.parse(diaIso(a) + 'T12:00:00Z')) / 864e5);
  // "hoje", "amanhã", "sexta" (ou "na sexta") e, mais longe, "20/11" (ou "em 20/11").
  function dataFalada(iso, h, prep = false) {
    if (!/^\d{4}-\d{2}-\d{2}/.test(iso || '')) return '';
    const n = entre(h, iso), w = new Date(diaIso(iso) + 'T12:00:00Z').getUTCDay();
    if (n === 0) return 'hoje';
    if (n === 1) return 'amanhã';
    if (n > 1 && n < 7) return (prep ? (w === 0 || w === 6 ? 'no ' : 'na ') : '') + NOME_DIA[w];
    return (prep ? 'em ' : '') + br(iso);
  }
  const iniciais = (n) => (primeiroNome(n).slice(0, 2) || '?').toUpperCase();
  const av = (nome, cls = '') => `<span class="v2p-av${cls ? ' ' + cls : ''}" aria-hidden="true">${esc(iniciais(nome))}</span>`;
  const pilula = (texto, tom = 'n', attrs = '') => `<span class="v2p-pill ${tom}"${attrs ? ' ' + attrs : ''}>${esc(texto)}</span>`;
  const botao = (texto, attrs, cls = '') => `<button type="button" class="v2p-btn${cls ? ' ' + cls : ''}" ${attrs}>${esc(texto)}</button>`;
  const elo = (texto, attrs) => `<button type="button" class="v2p-link" ${attrs}>${esc(texto)}</button>`;
  const cabeca = (titulo, sub = '') => `<div class="v2p-cab"><h3>${esc(titulo)}</h3>${sub ? `<small>${sub}</small>` : ''}</div>`;
  // Direção 3: a fala vira o bloco de ação laranja (o único laranja cheio da tela), com o avatar do agente que pulsa,
  // quem fala em cima e a frase; o botão vem branco à direita.
  // Laranja só com ação (acabamento 15/11): sem botão (extra vazio), a mesma frase vai na nota branca (.d3-nota).
  const falaHtml = (papel, frase, extra = '', quem = 'VYBES') => !extra ? `<section class="v2p-fala d3-nota" role="status" aria-label="${esc(quem)}, ${esc(papel)}"><span class="d3-nota-av" aria-hidden="true">${esc(quem.charAt(0))}</span><p class="d3-nota-frase"><small>${esc(quem)} · ${esc(papel)}</small>${frase}</p></section>` : `<section class="v2p-fala d3-acao d3p-acao" aria-label="${esc(quem)}, ${esc(papel)}"><span class="v2p-ag d3-acao-av" aria-hidden="true">${esc(quem.charAt(0))}</span><p class="d3-acao-frase"><span class="v2p-quem">${esc(quem)} · ${esc(papel)}</span>${frase}</p>${extra}</section>`;
  // Números no alto (Direção 3: rótulo curto, número que chega e, se houver, a barra que cresce ou a linha que se
  // desenha). itens: [{ rotulo, valor, de (o "/ 18" ao lado), sub (HTML), tom: 'ruim' | 'atencao' | 'bom' | '', barra: 0 a 100, serie, attrs }].
  const TOM_D3 = { ruim: 'r', atencao: 'a', bom: 'g' };
  const tresHtml = (itens) => `<div class="v2p-tres" style="--n:${itens.length}">${itens.map((k) => `<div class="v2p-card v2p-kpi d3-num${k.tom ? ' ' + k.tom + ' ' + (TOM_D3[k.tom] || '') : ''}"${k.attrs ? ' ' + k.attrs : ''}><small class="d3-num-rot">${esc(k.rotulo)}</small>`
    + `<span class="d3p-num-linha"><b class="d3-num-v">${esc(k.valor ?? 0)}${k.de ? `<span class="d3p-de">${esc(k.de)}</span>` : ''}</b>${Array.isArray(k.serie) && typeof d3LinhaSvg === 'function' ? d3LinhaSvg(k.serie, { largura: 90, altura: 28 }) : ''}</span>`
    + `${k.barra == null ? '' : `<span class="d3-barra"><i style="--v:${Math.max(0, Math.min(100, Math.round(k.barra)))}%"></i></span>`}${k.sub ? `<small class="d3p-num-sub">${k.sub}</small>` : ''}</div>`).join('')}</div>`;
  // Fichas do filtro: [[valor, rótulo, quantos]]; a escolhida fica preta.
  const fichasHtml = (lista, atual, attr = 'data-v2p-filtro') => lista.map(([k, r, n]) => `<button type="button" class="v2p-chip" aria-pressed="${k === atual}" ${attr}="${esc(k)}">${esc(r)}${n == null ? '' : ` <b>${esc(n)}</b>`}</button>`).join('');
  const buscaHtml = (rotulo) => `<input type="search" class="v2p-busca" data-v2p-busca placeholder="${esc(rotulo)}" aria-label="${esc(rotulo)}" value="${esc(estado.v2.busca)}">`;
  const bate = (...textos) => { const t = estado.v2.busca.trim().toLowerCase(); return !t || textos.join(' ').toLowerCase().includes(t); };
  // Linha que abre no lugar (.v2-abre de vybe-mundo.css): o nome e a seta abrem; `meio` são as pílulas entre os dois.
  function linhaAbre(id, nomeHtml, meio, detalhe, rotulo) {
    const aberta = estado.v2.aberta === String(id);
    return `<div class="v2-abre v2p-linha" data-linha="${esc(id)}" aria-expanded="${aberta}"><div class="v2p-lin">
        <button type="button" class="v2p-nome" data-v2p-abre="${esc(id)}">${nomeHtml}</button>${meio}
        <button type="button" class="v2p-seta" data-v2p-abre="${esc(id)}" aria-expanded="${aberta}" aria-label="${aberta ? 'Fechar' : 'Abrir'} ${esc(rotulo)}">${SETA}</button></div>
      <div class="v2-mais"><div>${detalhe}</div></div></div>`;
  }
  const recolhe = (lista, chave, max) => (estado.v2.mostrar[chave] ? lista : lista.slice(0, max));
  const restoHtml = (n, chave, texto) => (n > 0 && !estado.v2.mostrar[chave] ? `<p class="v2p-sub v2p-resto">+ ${n} ${esc(texto)} · ${elo('mostrar', `data-v2p-mostrar="${chave}"`)}</p>` : '');

  // ---------- Produtividade ----------
  // Pelo quadro: a fala do Alex, três números, "Pede ação", as conquistas e "O mês de cada um" com a linha que abre no
  // lugar. O painel mede uma meta por pessoa (as entregas do cargo no mês); o detalhe mostra os componentes do score.
  // A carga da semana, os pesos e as metas por cargo (só dos donos) ficam a um clique, em "Também aqui".
  const COR_SCORE = (s) => (s == null ? '#C9C2B6' : s >= 70 ? '#11613A' : '#9A5B00');
  const subDoMes = (p) => [p.meta ? `${p.entregues ?? 0} de ${p.meta} entregas` : plural(p.entregues ?? 0, 'entrega', 'entregas'), (p.conquistas || []).length ? plural(p.conquistas.length, 'conquista', 'conquistas') : 'sem conquista ainda'].join(' · ');
  function detalheDoMes(p, comps) {
    return `<div class="v2p-det v2p-det-mes"><div>${comps.map((c) => { const v = p.componentes?.[c.id], pct = v == null ? null : Math.round(v * 100);
      return `<p class="v2p-meta"><i class="v2p-cx${pct != null && pct >= 80 ? ' ok' : ''}" aria-hidden="true">${CHECK}</i><span>${esc(c.nome)}</span><b>${pct == null ? 'sem dado' : pct + '%'}</b></p>`; }).join('')}
        ${(p.frases || []).length ? `<p class="v2p-sub">${esc(p.frases.join(' · '))}</p>` : ''}</div>
      <div><p class="v2p-sub v2p-det-t">Conquistas</p>${(p.conquistas || []).length ? `<p class="v2p-pills v2p-pills-e">${p.conquistas.map((c) => pilula(c.titulo, 'g', c.texto ? `title="${esc(c.texto)}"` : '')).join('')}</p>` : '<p class="v2p-sub">As conquistas do mês aparecem aqui quando chegarem.</p>'}</div></div>`;
  }
  function linhaDoMes(p, comps, fixa = false) {
    // Direção 3: colunas Pessoa · Metas · Conquistas · Score (barra e número); o texto longo fica no detalhe.
    const nome = `${av(p.nome)}<span><b>${esc(primeiroNome(p.nome))}</b><span class="vp-sr"> · ${esc(subDoMes(p))}</span></span>`;
    const bateu = p.meta > 0 && (p.entregues || 0) >= p.meta, baixo = p.score != null && p.score < 70;
    const meio = `<span class="d3p-col-meta${bateu ? ' g' : baixo ? ' a' : ''}">${p.meta ? `${p.entregues ?? 0}/${p.meta}` : esc(String(p.entregues ?? 0))}</span><span class="d3p-col-conq">${(p.conquistas || []).length || '—'}</span>`
      + `<span class="d3-barra v2p-barra-lin${baixo ? ' a' : ''}"><i style="--v:${p.score ?? 0}%"></i></span><b class="v2p-sc${baixo ? ' a' : ''}">${p.score ?? '–'}</b>`;
    if (fixa) return `<div class="v2p-linha" aria-expanded="true"><div class="v2p-lin"><div class="v2p-nome">${nome}</div>${meio}</div>${detalheDoMes(p, comps)}</div>`;
    return linhaAbre(p.id, nome, meio, detalheDoMes(p, comps), `o mês de ${p.nome}`);
  }
  function tambemProdutividade(d) {
    if (!d.gestao) return '';
    const v = estado.v2.ver, pesos = d.pesos || {};
    const corpo = v === 'carga' ? htmlCarga(d.cargaSemana)
      : v === 'pesos' ? `<h3 class="vp-titulo">Pesos do score</h3><form data-vp-form="pesos" class="vp-form vp-grade">${(d.componentes || []).map((c) => `<label><span>${esc(c.nome)}</span><input type="number" name="${esc(c.id)}" min="0" max="100" step="1" value="${esc(pesos[c.id])}" inputmode="numeric" required></label>`).join('')}
          <p class="vp-nota">O score é a média ponderada: o peso conta em relação aos outros (não precisa somar 100).</p><div class="vp-botoes"><button type="submit" class="vp-acao">Salvar pesos</button></div></form>`
        : v === 'metas' ? `<h3 class="vp-titulo">Metas de entregas por cargo <small>no mês</small></h3><form data-vp-form="metas" class="vp-form vp-grade">${Object.entries(d.cargos || {}).map(([k, nome]) => `<label><span>${esc(nome)}</span><input type="number" name="${esc(k)}" min="0" max="1000" step="1" value="${esc(d.metas?.[k] ?? 0)}" inputmode="numeric" required></label>`).join('')}
          <p class="vp-nota">No mês corrente a meta vale proporcional aos dias que já passaram.</p><div class="vp-botoes"><button type="submit" class="vp-acao">Salvar metas</button></div></form>` : '';
    return `<div class="v2p-tambem"><span class="v2p-sub">Também aqui, só para os donos:</span>${fichasHtml([['carga', 'Carga da semana'], ['pesos', 'Pesos do score'], ['metas', 'Metas por cargo']], v, 'data-v2p-ver')}</div>
      ${corpo ? `<section class="v2p-card v2p-secao" data-v2p-secao>${corpo}<div class="vp-botoes">${botao('Fechar', 'data-v2p-ver=""', 's')}</div></section>` : ''}`;
  }
  // "Score por semana" (quadro D3-Produtividade, coluna da esquerda): o score guardado a cada semana (server/series-historicas.js,
  // série score_semana, a mesma conta do mês com a meta proporcional à semana). Gestão: a média do time ('equipe'); os
  // outros: o próprio. As semanas do mês escolhido em linha cheia; as do mês anterior, tracejadas. Sem duas semanas, o vazio.
  const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function semanasDoScore(d) {
    const S = typeof d3Series === 'function' ? d3Series('pessoas', () => pintar()) : null;
    if (!S) return null;
    const pontos = ((d.gestao ? S.score?.equipe : S.score?.[String(S.eu || d.detalhe?.id || '')])?.pontos || []).filter((p) => p.valor != null);
    const mes = estado.mes || d.mes || hoje().slice(0, 7), ant = (() => { const [a, m] = mes.split('-').map(Number); return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`; })();
    return { deste: pontos.filter((p) => p.dia.slice(0, 7) === mes), anterior: pontos.filter((p) => p.dia.slice(0, 7) === ant), todos: pontos, mes, ant };
  }
  function scorePorSemana(d = {}) {
    const s = semanasDoScore(d), vazio = `<section class="v2p-card v2p-semana" aria-label="Score por semana">${cabeca('Score por semana', '')}<p class="v2p-frase v2p-vazio-curto">Sem histórico por semana ainda.</p></section>`;
    if (!s || typeof d3LinhaSvg !== 'function') return vazio;
    // Com só uma semana no mês, a linha usa as últimas semanas guardadas (o mês anterior junto).
    const linha = s.deste.length >= 2 ? s.deste : s.todos.slice(-6);
    if (linha.length < 2) return vazio;
    const meta = s.deste.length >= 2 && s.anterior.length >= 2 ? s.anterior.map((p) => p.valor).slice(0, linha.length) : null;
    const nomeMes = (m) => MES3[Number(m.slice(5, 7)) - 1] || '';
    const leg = `<small class="d3p-leg"><span>— ${esc(nomeMes(s.deste.length >= 2 ? s.mes : linha.at(-1).dia.slice(0, 7)))}</span>${meta ? `<span>- - ${esc(nomeMes(s.ant))}</span>` : ''}</small>`;
    const rot = (p, i) => `<span${i === linha.length - 1 ? ' class="agora"' : ''}>${i === linha.length - 1 ? `<b>sem ${i + 1} · ${Math.round(p.valor)}</b>` : `sem ${i + 1}`}</span>`;
    return `<section class="v2p-card v2p-semana" aria-label="Score por semana">${cabeca('Score por semana', leg)}
      <div class="d3p-semana-g">${d3LinhaSvg(linha.map((p) => p.valor), { meta, largura: 520, altura: 96, rotulo: `Score ${d.gestao ? 'do time' : 'seu'} por semana: ${linha.map((p) => `${p.dia.slice(8, 10)}/${p.dia.slice(5, 7)} ${Math.round(p.valor)}`).join(', ')}` })}</div>
      <div class="d3p-semana-x" aria-hidden="true">${linha.map(rot).join('')}</div></section>`;
  }
  function htmlProdutividade(d) {
    const comps = d.componentes || [], eu = d.detalhe, mes = estado.mes || d.mes || hoje().slice(0, 7), nomeMes = MESES_RH[Number(mes.slice(5, 7)) - 1] || 'mês';
    const time = d.gestao ? (d.ranking || []) : eu ? [eu] : [], comScore = time.filter((p) => p.score != null);
    const como = `<button type="button" class="v2p-btn s" data-vp-ajuda aria-expanded="${estado.ajuda}">Como o score é feito</button>`;
    const conquistas = time.flatMap((p) => (p.conquistas || []).map((c) => ({ c, p })));
    let frase, numeros, acaoLinhas = [];
    if (d.gestao) {
      const ordem = [...comScore].sort((a, b) => b.score - a.score), topo = ordem[0], fim = ordem.length > 1 ? ordem[ordem.length - 1] : null;
      const comMeta = time.filter((p) => p.meta > 0), bateram = comMeta.filter((p) => (p.entregues || 0) >= p.meta).length;
      const media = comScore.length ? Math.round(comScore.reduce((s, p) => s + p.score, 0) / comScore.length) : null;
      frase = !topo ? `<b>Ainda sem dado em ${esc(nomeMes)}.</b> Quando as demandas do painel andarem, o mês de cada um aparece aqui.`
        // Direção 3: uma frase só; quem pede conversa vem primeiro, senão quem lidera.
        : fim && fim.score < 70 ? `<b>${esc(primeiroNome(fim.nome))} está com ${fim.score}</b>${fim.meta ? `, ${fim.entregues ?? 0} de ${fim.meta} entregas` : ''}.`
          : `<b>${esc(primeiroNome(topo.nome))} lidera ${esc(nomeMes)} com score ${topo.score}</b>${(topo.conquistas || []).length ? ` e ${plural(topo.conquistas.length, 'conquista', 'conquistas')}` : ''}.`;
      // Direção 3: quatro números. "No prazo do cliente" é a média do componente de prazo de quem tem score.
      const comPrazo = comScore.filter((p) => p.componentes?.prazo != null);
      const prazoPct = comPrazo.length ? Math.round(comPrazo.reduce((s, p) => s + p.componentes.prazo, 0) / comPrazo.length * 100) : null;
      const ultima = conquistas[0];
      numeros = tresHtml([
        { rotulo: 'Score do time', valor: media ?? '–', serie: (() => { const s = semanasDoScore(d); const v = s ? s.todos.slice(-8).map((p) => p.valor) : []; return v.length >= 2 ? v : null; })(), sub: comScore.length ? plural(comScore.length, 'pessoa', 'pessoas') : 'sem entrega' },
        { rotulo: 'Metas batidas', valor: comMeta.length ? bateram : '–', de: comMeta.length ? ` / ${comMeta.length}` : '', barra: comMeta.length ? bateram / comMeta.length * 100 : null, sub: comMeta.length ? '' : 'sem meta' },
        { rotulo: 'No prazo do cliente', valor: prazoPct == null ? '–' : prazoPct, de: prazoPct == null ? '' : '%', barra: prazoPct, sub: prazoPct == null ? 'sem dado' : '' },
        { rotulo: 'Conquistas', valor: conquistas.length, sub: ultima ? `última · ${esc(primeiroNome(ultima.p.nome))}` : 'nenhuma' },
      ]);
      const baixo = [...comScore].filter((p) => p.score < 70).sort((a, b) => a.score - b.score).slice(0, 2), alto = topo && topo.score >= 85 && !baixo.includes(topo) ? [topo] : [];
      acaoLinhas = [...baixo, ...alto].map((p) => `<div class="v2p-lin">${pilula(p.meta ? `${p.entregues ?? 0} de ${p.meta} entregas` : `Score ${p.score}`, p.score < 70 ? 'a' : 'g')}<p><b>${esc(primeiroNome(p.nome))}</b> · ${esc(p.score < 70 ? (p.atrasadas ? plural(p.atrasadas, 'peça aberta atrasada', 'peças abertas atrasadas') : `score ${p.score}`) : `score ${p.score}, na frente do time`)}</p>${botao('Ver o mês', `data-v2p-abre="${esc(p.id)}" data-abrir="1"`, 's')}</div>`);
    } else {
      const c0 = comps[0], v0 = c0 && eu?.componentes?.[c0.id];
      frase = !eu || eu.score == null ? `<b>Ainda sem dado em ${esc(nomeMes)}.</b> Quando as demandas do painel com você andarem, o seu mês aparece aqui.`
        : `<b>O seu score de ${esc(nomeMes)} é ${eu.score}.</b> ${esc((eu.frases || []).slice(0, 2).join(' e '))}.`;
      numeros = tresHtml([
        { rotulo: 'O seu score', valor: eu?.score ?? '–', barra: eu?.score ?? null, sub: eu?.score == null ? 'sem dado' : '' },
        { rotulo: c0 ? c0.nome : 'Entregas no prazo', valor: v0 == null ? '–' : Math.round(v0 * 100), de: v0 == null ? '' : '%', barra: v0 == null ? null : v0 * 100, sub: v0 == null ? 'sem dado' : esc((eu?.frases || [])[0] || '') },
        { rotulo: 'Conquistas', valor: conquistas.length, sub: conquistas.length ? '' : 'nenhuma' },
      ]);
    }
    const conqLinhas = conquistas.map(({ c, p }) => `<div class="v2p-lin">${av(p.nome)}<p><b>${esc(c.titulo)}</b> <span class="v2p-sub">· ${esc(primeiroNome(p.nome))}${c.texto ? ` · ${esc(c.texto)}` : ''}</span></p></div>`);
    const semDado = `<div class="v2p-lin v2p-lin-fim">${pilula('Sem dado')}<p class="v2p-sub"><b>Ainda sem dado neste mês.</b></p></div>`;
    return `<div class="v2p v2p-produtividade">${falaHtml('Análise e números', frase, como, 'Alex')}${numeros}
      <div class="v2p-grade v2p-grade-12">
        <div class="v2p-col">${d.gestao ? `<section class="v2p-card" aria-label="Pede ação">${cabeca('Pede ação', acaoLinhas.length ? `${plural(acaoLinhas.length, 'coisa', 'coisas')}, na ordem` : '')}${acaoLinhas.join('') || '<p class="v2p-frase">Ninguém pedindo atenção neste mês.</p>'}</section>` : ''}
          ${scorePorSemana(d)}
          <section class="v2p-card" aria-label="Conquistas do mês">${cabeca('Conquistas do mês', conquistas.length ? `${conquistas.length} ${d.gestao ? 'no time' : 'suas'}${conquistas.length > 3 && !estado.v2.mostrar.conq ? ` · ${elo('ver todas', 'data-v2p-mostrar="conq"')}` : ''}` : '')}
            ${conqLinhas.length ? recolhe(conqLinhas, 'conq', 3).join('') : comScore.length ? '<p class="v2p-frase">As conquistas do mês aparecem aqui quando chegarem.</p>' : ''}${comScore.length ? '' : semDado}</section></div>
        <section class="v2p-card v2p-lista" data-v2p-lista aria-label="${d.gestao ? 'O mês de cada um' : 'O seu mês'}">${cabeca(d.gestao ? 'O mês de cada um' : 'O seu mês', 'score 0–100')}
          ${time.length ? `<div class="d3p-th" aria-hidden="true"><span>Pessoa</span><span>Metas</span><span>Conquistas</span><span>Score</span></div>` : ''}
          ${time.length ? time.map((p) => linhaDoMes(p, comps, !d.gestao)).join('') : `<p class="v2p-frase">${d.gestao ? 'Ninguém na equipe ainda. Quem pode entrar no painel aparece aqui.' : 'Ainda sem dado neste mês.'}</p>`}
          <p class="v2p-sub v2p-pe v2p-pe-card">Da operação ${pilula('Performance · Gestão')}${d.fonte?.ajustes ? ` · ${esc(d.fonte.ajustes)}` : ''}</p></section>
      </div>
      ${tambemProdutividade(d)}</div>`;
  }

  // ---------- RH ----------
  function proximosAniversarios(lista) {
    const h = hoje(), md = h.slice(5);
    return [...(lista || [])].map((a) => ({ ...a, ordem: a.dia >= md ? a.dia : '13-' + a.dia })).sort((a, b) => a.ordem.localeCompare(b.ordem)).slice(0, 8);
  }
  const nomeTipo = (d, id) => (d.tipos || []).find((t) => t.id === id)?.nome || id;
  const ha = (n) => (n == null ? '' : n === 0 ? 'aberto hoje' : n === 1 ? 'aberto ontem' : `aberto há ${n} dias`);
  const decimal = (v) => String(v).replace('.', ',');
  // Filtros dos números da fila (o mini painel e a lista usam os mesmos).
  const FILTROS_PEDIDO = {
    abertos: ['Pedidos abertos', (p) => p.sla !== 'encerrado', '', 'Nenhum pedido aberto.'],
    fora: ['Fora do prazo', (p) => p.sla === 'atrasado', 'u1', 'Nada fora do prazo.'],
    respondidos: ['Respondidos', (p) => ['resolvido', 'recusado'].includes(p.status) && p.respondido_dia, '', 'Nenhum pedido respondido ainda.'],
  };
  function kpiEspiar(rotulo, valor, chave, { cls = '', extra = '' } = {}) {
    return `<div class="vp-kpi espiavel${cls ? ' ' + cls : ''}" data-espiar="pessoas:${esc(chave)}" role="button" tabindex="0" title="Ver a lista"><span>${esc(rotulo)}</span><b>${esc(valor ?? '—')}</b>${extra}</div>`;
  }
  function kpisPedidos(d) {
    const i = d.indicadores || {};
    const tempo = i.tempoMedioDias == null ? '—' : `${decimal(i.tempoMedioDias)} ${i.tempoMedioDias === 1 ? 'dia útil' : 'dias úteis'}`;
    return `<div class="vp-kpis vp-kpis-3">${kpiEspiar('Abertos', i.abertos ?? 0, 'abertos')}
      ${kpiEspiar('Fora do prazo', i.foraDoPrazo ?? 0, 'fora', { cls: i.foraDoPrazo ? 'u1' : '' })}
      ${kpiEspiar('Tempo médio de resposta', tempo, 'respondidos', { extra: i.noPrazoPct == null ? '<small class="vp-vs">nenhum respondido ainda</small>' : `<small class="vp-vs">${esc(i.noPrazoPct)}% respondidos no prazo</small>` })}</div>`;
  }
  function linhaPedido(p, d) {
    const encerrado = p.sla === 'encerrado', [, cls] = SLA[p.sla] || SLA.sem_prazo;
    const status = (d.status || {})[p.status] || p.status, proprio = p.pessoa_id === d.eu?.id;
    const datas = p.inicio ? (p.inicio === p.fim ? br(p.inicio) : `${br(p.inicio)} a ${br(p.fim)}`) : p.data_desejada ? `para ${br(p.data_desejada)}` : '';
    const linha = [d.gestao ? p.pessoa_nome : '', nomeTipo(d, p.tipo), datas, ha(p.idadeDias), `prazo ${br(p.prazo)}`].filter(Boolean).join(' · ');
    const sla = p.sla === 'atrasado' && p.atrasoUteis ? ['Fora do prazo há ' + plural(p.atrasoUteis, 'dia útil', 'dias úteis'), 'u1'] : SLA[p.sla] || SLA.sem_prazo;
    const final = p.tipo === 'ferias' && p.status === 'resolvido' ? 'Aprovado' : status;
    let botoes = '';
    if (d.gestao && !encerrado) {
      botoes = `<details class="vp-det vp-responder"><summary>Responder</summary><form data-vp-form="responder" data-id="${esc(p.id)}" class="vp-form">
        <label><span>Resposta para ${esc(String(p.pessoa_nome || '').split(' ')[0] || 'quem pediu')}</span><textarea name="resposta" maxlength="2000" rows="2" placeholder="Obrigatória para recusar"></textarea></label>
        <div class="vp-botoes">${p.status === 'aberto' ? '<button type="submit" class="vp-sec" name="status" value="andamento">Em andamento</button>' : ''}
        <button type="submit" class="vp-sec" name="status" value="recusado">Recusar</button><button type="submit" class="vp-acao" name="status" value="resolvido">${p.tipo === 'ferias' ? 'Aprovar' : 'Resolver'}</button></div></form></details>`;
    } else if (proprio && p.status === 'aberto') botoes = `<div class="vp-botoes">${sec('Cancelar pedido', `data-vp-pedido="${esc(p.id)}" data-status="cancelado"`)}</div>`;
    return `<li class="vp-item ${cls}"><div class="vp-meio"><b>${esc(p.titulo)}</b>
      <small>${esc(linha)}</small>
      ${p.descricao ? `<small class="vp-desc">${esc(p.descricao)}</small>` : ''}
      ${p.resposta ? `<small class="vp-resposta"><b>Resposta do RH:</b> ${esc(p.resposta)}</small>` : ''}</div>
      <div class="vp-lado">${encerrado ? chip([final, p.status === 'recusado' ? 'u2' : 'u5']) : chip(sla)}${encerrado ? '' : `<small>${esc(status)}</small>`}</div>
      ${botoes}</li>`;
  }
  function formPedido(d) {
    // Sem a lista do servidor (versão antiga ou resposta parcial), usa os tipos padrão: o formulário nunca abre sem tipo.
    const padrao = [['ferias', 'Férias ou folga', 5], ['documento', 'Documento ou declaração', 2], ['reembolso', 'Reembolso', 3], ['equipamento', 'Equipamento', 3], ['outro', 'Outro assunto', 3]].map(([id, nome, dias]) => ({ id, nome, dias }));
    const tipos = ((d.tipos || []).length ? d.tipos : padrao).filter((t) => t.formulario !== false), atual = estado.tipoPedido && tipos.some((t) => t.id === estado.tipoPedido) ? estado.tipoPedido : tipos[0]?.id;
    const ferias = atual === 'ferias';
    return `<form data-vp-form="pedido" class="vp-cartao vp-form">
      <h3 class="vp-titulo">Nova solicitação ao RH</h3>
      <label><span>Tipo</span><select name="tipo" data-vp-tipo-pedido>${tipos.map((t) => `<option value="${esc(t.id)}"${t.id === atual ? ' selected' : ''}>${esc(t.nome)} (resposta em ${esc(plural(t.dias, 'dia útil', 'dias úteis'))})</option>`).join('')}</select></label>
      <label><span>Assunto</span><input name="titulo" maxlength="200" required placeholder="Ex.: declaração de vínculo" value="${esc(estado.pedidoTitulo || '')}"></label>
      <label><span>Descrição</span><textarea name="descricao" maxlength="2000" rows="3" placeholder="Conte o que precisa"></textarea></label>
      <div class="vp-grade vp-ferias"${ferias ? '' : ' hidden'}><label><span>Primeiro dia</span><input type="date" name="inicio"${ferias ? ' required' : ''}></label><label><span>Último dia</span><input type="date" name="fim"${ferias ? ' required' : ''}></label>
        <p class="vp-nota">Folga de um dia: repita a mesma data.</p></div>
      <div class="vp-grade vp-desejada"${ferias ? ' hidden' : ''}><label><span>Data desejada (opcional)</span><input type="date" name="data_desejada" min="${esc(hoje())}"></label></div>
      ${d.rhPronto === false ? `<p class="vp-nota">Reembolso e prazos ajustados pelos donos ainda não estão disponíveis.</p>` : ''}
      <div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Enviar ao RH</button></div></form>`;
  }
  function formPrazos(d) {
    const tipos = (d.tipos || []).filter((t) => t.formulario !== false);
    return `<details class="vp-cartao vp-det"${estado.form === 'prazos' ? ' open' : ''}><summary>Prazos de resposta por tipo</summary>
      <form data-vp-form="prazos" class="vp-form vp-grade">${tipos.map((t) => `<label><span>${esc(t.nome)} (dias úteis)</span><input type="number" name="${esc(t.id)}" min="1" max="30" step="1" value="${esc(t.dias)}" inputmode="numeric" required></label>`).join('')}
      <p class="vp-nota">Conta só dias úteis (segunda a sexta). Vale para os pedidos novos; quem já pediu mantém o prazo que recebeu.</p>
      <div class="vp-botoes"><button type="submit" class="vp-acao"${d.rhPronto === false ? ' disabled' : ''}>Salvar prazos</button></div></form></details>`;
  }
  function htmlPedidos(d) {
    const todos = d.pedidos || [], f = FILTROS_PEDIDO[estado.filtroPedidos];
    let html = `<div class="vp-linha-topo"><h3 class="vp-titulo">${d.gestao ? 'Pedidos ao RH' : 'Seus pedidos ao RH'}</h3></div>`;
    if (todos.length || d.gestao) html += kpisPedidos(d);
    if (f) {
      const lista = todos.filter(f[1]);
      html += `<p class="vp-nota">Mostrando: <b>${esc(f[0])}</b> (${lista.length}) · <button type="button" class="vp-link" data-vp-filtro-pedidos="">Mostrar todos</button></p>`;
      return html + (lista.length ? `<ul class="vp-lista">${lista.map((p) => linhaPedido(p, d)).join('')}</ul>` : vazio(f[3], ''));
    }
    const abertos = todos.filter((p) => p.sla !== 'encerrado');
    html += todos.length ? `<ul class="vp-lista">${[...abertos, ...todos.filter((p) => p.sla === 'encerrado').slice(0, 10)].map((p) => linhaPedido(p, d)).join('')}</ul>`
      : vazio('Nenhum pedido por aqui', 'Precisa de uma declaração, de férias, de um reembolso ou de algo do RH? Use "Nova solicitação", no alto, e acompanhe o prazo.');
    return html + (d.gestao ? formPrazos(d) : '');
  }

  // Pesquisa de clima com período (08/11/2026): os donos abrem; cada um responde uma vez, sem nome.
  const escala = (nome, de, ate) => `<div class="vp-escala" role="radiogroup">${Array.from({ length: ate - de + 1 }, (_, i) => de + i).map((n) => `<label><input type="radio" name="${nome}" value="${n}" required><span>${n}</span></label>`).join('')}</div>`;
  function formResponderPesquisa(c) {
    return `<form data-vp-form="pesquisa" data-id="${esc(c.atual.id)}" class="vp-cartao vp-form">
      <fieldset><legend>De 0 a 10, você recomendaria a Vybe como lugar para trabalhar? <small>0 = de jeito nenhum · 10 = com certeza</small></legend>${escala('enps', 0, 10)}</fieldset>
      ${(c.dimensoes || []).map((x) => `<fieldset><legend>${esc(x.nome)} <small>1 = muito ruim · 5 = ótimo</small></legend>${escala(x.id, 1, 5)}</fieldset>`).join('')}
      <label><span>Quer dizer mais alguma coisa? (opcional)</span><textarea name="comentario" maxlength="1000" rows="3"></textarea></label>
      <p class="vp-nota">Ninguém vê a sua resposta, nem os donos: ela entra sem nome e sem hora, e o resultado só aparece somado, com ${esc(c.minimo || 3)} respostas ou mais. Evite escrever algo que identifique você no comentário.</p>
      <div class="vp-botoes">${sec('Agora não', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Enviar anônimo</button></div></form>`;
  }
  function formAbrirPesquisa() {
    return `<form data-vp-form="pesquisa-abrir" class="vp-cartao vp-form"><h3 class="vp-titulo">Iniciar pesquisa de clima</h3><div class="vp-grade">
      <label><span>Nome</span><input name="titulo" maxlength="120" required value="Clima ${esc(hoje().slice(5, 7))}/${esc(hoje().slice(0, 4))}"></label>
      <label><span>Abre em</span><input type="date" name="abre" required value="${esc(hoje())}" min="${esc(hoje())}"></label>
      <label><span>Fecha em</span><input type="date" name="fecha" required value="${esc(somarDias(hoje(), 7))}" min="${esc(hoje())}"></label></div>
      <p class="vp-nota">Todos da equipe respondem uma vez: recomendação (eNPS) e cinco notas de 1 a 5. Uma pesquisa por vez; fica aberta no máximo 60 dias.</p>
      <div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Abrir pesquisa</button></div></form>`;
  }
  function deltaDim(v) {
    if (v == null) return '';
    if (v === 0) return '<small class="vp-vs">=</small>';
    return `<small class="vp-vs ${v > 0 ? 'bom' : 'ruim'}">${v > 0 ? '▲' : '▼'} ${esc(decimal(Math.abs(v)))}</small>`;
  }
  function vsEnps(vs) {
    if (!vs || vs.delta == null) return '<small class="vp-vs">sem pesquisa anterior para comparar</small>';
    if (vs.delta === 0) return '<small class="vp-vs">igual à pesquisa anterior</small>';
    return `<small class="vp-vs ${vs.delta > 0 ? 'bom' : 'ruim'}">${vs.delta > 0 ? '▲' : '▼'} ${esc(plural(Math.abs(vs.delta), 'ponto', 'pontos'))} vs anterior</small>`;
  }
  const SITUACAO_PESQUISA = { aberta: ['Aberta', 'u6'], agendada: ['Agendada', 'u4'], encerrada: ['Encerrada', 'u5'] };
  function resultadoPesquisa(p, c) {
    const r = p.resultado || {}, de = `${br(p.abre)} a ${br(p.fecha)}`;
    let html = `<div class="vp-cartao"><div class="vp-linha-topo"><div><span class="vp-kicker">Resultado · ${esc(de)}</span><h3>${esc(p.titulo)}</h3></div>${chip(SITUACAO_PESQUISA[p.situacao] || SITUACAO_PESQUISA.encerrada)}</div>`;
    if (!r.liberado) return html + `<p class="vp-nota">${esc(plural(r.respostas || 0, 'resposta', 'respostas'))}${c.equipe ? ` de ${esc(plural(c.equipe, 'pessoa', 'pessoas'))}` : ''}. O resultado aparece com ${esc(r.minimo || c.minimo || 3)} ou mais, para ninguém ser identificado.</p></div>`;
    html += `<div class="vp-kpis">${kpi('eNPS', r.enps, vsEnps(p.vs))}${kpi('Respostas', c.equipe ? `${r.respostas} de ${c.equipe}` : r.respostas)}${kpi('Promotores (9–10)', r.promotores)}${kpi('Detratores (0–6)', r.detratores)}</div>
      <ul class="vp-comps">${(r.dimensoes || []).map((x) => `<li><span>${esc(x.nome)}</span><span class="vp-barra" aria-hidden="true"><i style="width:${(x.media || 0) / 5 * 100}%"></i></span><b>${x.media == null ? '—' : esc(decimal(x.media))}</b>${deltaDim(p.vsDimensoes?.[x.id])}</li>`).join('')}</ul>
      <p class="vp-nota">eNPS = % de promotores − % de detratores (de −100 a 100). Médias de 1 a 5.</p>
      ${r.comentarios?.length ? `<ul class="vp-comentarios">${r.comentarios.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`;
    return html + '</div>';
  }
  function htmlClima(d) {
    const c = d.pesquisa || {}, atual = c.atual;
    let html = `<div class="vp-linha-topo"><h3 class="vp-titulo">Pesquisa de clima <small>anônima</small></h3>
      ${d.gestao && atual ? sec('Encerrar agora', `data-vp-encerrar-pesquisa="${esc(atual.id)}"`) : ''}${d.gestao && !atual && d.rhPronto !== false && estado.form !== 'pesquisa-abrir' ? acao('Iniciar pesquisa', 'data-vp-abrir-form="pesquisa-abrir"') : ''}</div>`;
    if (d.rhPronto === false) html += `<p class="vp-nota">A pesquisa de clima com período ainda não está disponível. Os donos já sabem o que falta.</p>`;
    if (estado.form === 'pesquisa-abrir') html += formAbrirPesquisa();
    if (atual?.situacao === 'aberta') {
      if (atual.respondeu) html += vazio('Obrigado por responder', `A sua resposta entrou sem nome nem hora. "${atual.titulo}" fica aberta até ${br(atual.fecha)}.`);
      else if (estado.form === 'pesquisa') html += formResponderPesquisa(c);
      else html += vazio(atual.titulo, `Aberta até ${br(atual.fecha)}. Seis perguntas rápidas, sem nome: ninguém vê a sua resposta, nem os donos.`, acao('Responder a pesquisa', 'data-vp-abrir-form="pesquisa"'));
    } else if (atual?.situacao === 'agendada') html += vazio('Pesquisa agendada', `"${atual.titulo}" abre em ${br(atual.abre)} e fica até ${br(atual.fecha)}.`);
    else if (d.rhPronto !== false && estado.form !== 'pesquisa-abrir') html += vazio('Nenhuma pesquisa aberta agora', d.gestao ? 'Abra uma pesquisa com período: cada pessoa responde uma vez, sem nome.' : 'Quando os donos abrirem uma pesquisa, ela aparece aqui.');
    if (!d.gestao) return html;
    const hist = c.historico || [];
    if (hist.length) {
      const escolhida = hist.find((p) => p.id === estado.pesquisaVer) || hist[0];
      html += resultadoPesquisa(escolhida, c);
      if (hist.length > 1) html += `<span class="vp-kicker">Pesquisas anteriores</span><ul class="vp-lista">${hist.map((p) => `<li><button type="button" class="vp-linha${p.id === escolhida.id ? ' ativo' : ''}" data-vp-ver-pesquisa="${esc(p.id)}" aria-pressed="${p.id === escolhida.id}"><span class="vp-meio"><b>${esc(p.titulo)}</b><small>${br(p.abre)} a ${br(p.fecha)} · ${esc(plural(p.resultado?.respostas || 0, 'resposta', 'respostas'))}</small>
        ${p.resultado?.liberado ? vsEnps(p.vs) : '<small class="vp-vs">abaixo do mínimo de respostas</small>'}</span><span class="vp-nota-n" title="eNPS">${p.resultado?.liberado ? esc(p.resultado.enps) : '—'}</span></button></li>`).join('')}</ul>`;
    }
    // A pesquisa trimestral antiga (07/11), se alguém chegou a responder.
    const antiga = d.climaResultado;
    if (antiga && antiga.respostas > 0) html += `<p class="vp-nota">Pesquisa trimestral antiga (${esc(antiga.trimestre)}): ${esc(plural(antiga.respostas, 'resposta', 'respostas'))}${antiga.liberado ? `, eNPS ${esc(antiga.enps)}` : ', abaixo do mínimo'}.</p>`;
    return html;
  }
  const mesFolha = () => estado.ref || hoje().slice(0, 7);
  const MESES_RH = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const din = (v) => (v == null ? '—' : BRL.format(Number(v) || 0));
  const pct = (v) => (v == null ? '' : `${v > 0 ? '▲' : v < 0 ? '▼' : '='} ${String(Math.abs(v)).replace('.', ',')}%`);
  function htmlFolha() {
    const e = window.VybeFinancas?.estado?.('rh', mesFolha());
    if (!e || e.status === 403) return '';
    const titulo = '<h3 class="vp-titulo">Folha <small>só os donos veem · fonte: extrato do banco</small></h3>';
    if (e.carregando && !e.dados) return titulo + '<p class="vp-nota">Lendo o extrato…</p>';
    if (e.erro) return titulo + `<p class="vp-nota">Extrato: ${esc(e.erro)}</p>`;
    const d = e.dados; if (!d) return '';
    if (!d.conectado) return d.passos ? titulo + `<div class="vp-cartao"><span class="vp-kicker">${esc(d.motivo)}</span><p class="vp-nota">Com o extrato importado, aparece aqui o que saiu como salário e pró-labore no mês, por pessoa, com o dia e a variação.</p>
      <ol class="vp-simples">${d.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></div>` : '';
    const f = d.folha; if (!f) return '';
    // Vale (14/11/2026): o que a pessoa recebeu acima do combinado, acumulado; abre a conta dela em Finanças › Pessoas e vales.
    const valeDe = (p) => (p.pessoa_id && /^[A-Za-z0-9_-]{1,40}$/.test(String(p.pessoa_id)) ? `<button type="button" class="vp-link" onclick="window.VybeFinanceiro?.abrirPessoa?.('${esc(p.pessoa_id)}')">${p.vale ? 'vale ' + esc(din(p.vale)) : 'sem vale'}</button>` : '');
    const vs = (v, p) => (v ? `<small class="vp-vs ${v > 0 ? 'ruim' : 'bom'}">${esc(pct(p))} (${esc(din(v))}) vs mês anterior</small>` : '<small class="vp-vs">igual ao mês anterior</small>');
    return titulo + `<div class="vp-kpis">
        <div class="vp-kpi espiavel" data-espiar="financas:rh:folha" role="button" tabindex="0" title="Ver a lista"><span>Total de ${esc(MESES_RH[Number(f.mes.slice(5)) - 1])}</span><b>${esc(din(f.total))}</b>${vs(f.variacao, f.variacao_percentual)}</div>
        ${kpi('Pessoas pagas', f.quantidade)}${kpi('Mês anterior', din(f.total_anterior))}</div>
      ${f.funcionarios.length ? `<ul class="vp-lista">${f.funcionarios.map((p) => `<li class="vp-item"><div class="vp-meio"><b>${esc(p.nome)}</b>
        <small>${esc([p.cargo, p.combinado ? 'combinado ' + din(p.combinado) : '', p.bonus ? 'bônus ' + din(p.bonus) : '', p.dia_pagamento ? 'saiu dia ' + p.dia_pagamento : '', p.vigente_desde ? 'valor desde ' + p.vigente_desde.slice(5) + '/' + p.vigente_desde.slice(0, 4) : ''].filter(Boolean).join(' · '))}</small></div>
        <div class="vp-lado"><b>${esc(din(p.total))}</b>${p.variacao ? chip([pct(p.variacao_percentual) || (p.variacao > 0 ? 'subiu' : 'caiu'), p.variacao > 0 ? 'u2' : 'u4']) : ''}${valeDe(p)}</div></li>`).join('')}</ul>`
        : vazio('Nenhum salário no extrato do mês', 'Classifique no Extrato as saídas de salário e pró-labore, com quem recebeu.')}
      <p class="vp-nota">O que saiu no extrato como salário e pró-labore no mês (pelo dia em que saiu), por quem recebeu. Variação contra o mês anterior. Para corrigir, reclassifique no Extrato.</p>`;
  }
  // ---------- Calendário do time (quadro 61 do moodboard) ----------
  // Aniversários (só dia e mês) e férias e folgas aprovadas num mês de verdade, com as listas dos próximos ao lado para
  // nada sair da tela. As férias vêm do servidor a partir de 31 dias atrás (rota rh): meses mais antigos ficam vazios.
  const SEMANA_RH = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const primeiroNome = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const diasNoMes = (ano, mes) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // Mês "AAAA-MM" andando n meses, sem fuso.
  function andarMes(ym, n) { const [a, m] = ym.split('-').map(Number), t = a * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; }
  // O que cai em cada dia do mês: { 'AAAA-MM-DD': [{ tipo: 'aniv' | 'ferias', nome }] }. Puro, para o teste.
  function eventosDoMes(ym, aniversarios = [], ferias = []) {
    const [ano, mes] = ym.split('-').map(Number), n = diasNoMes(ano, mes), por = {};
    const pos = (iso, ev) => { (por[iso] ||= []).push(ev); };
    for (const a of aniversarios || []) {
      const [m, d] = String(a.dia || '').split('-').map(Number);
      if (m !== mes || !d) continue;
      // 29/02 num ano sem ele aparece no dia 28, para ninguém passar o ano sem parabéns.
      pos(`${ym}-${String(Math.min(d, n)).padStart(2, '0')}`, { tipo: 'aniv', nome: a.nome });
    }
    const ini = `${ym}-01`, fim = `${ym}-${String(n).padStart(2, '0')}`;
    for (const f of ferias || []) {
      if (!f?.inicio) continue;
      const de = f.inicio > ini ? f.inicio : ini, ultimo = f.fim || f.inicio, ate = ultimo < fim ? ultimo : fim;
      if (de > ate) continue;
      for (let d = Number(de.slice(8, 10)); d <= Number(ate.slice(8, 10)); d++) pos(`${ym}-${String(d).padStart(2, '0')}`, { tipo: 'ferias', nome: f.nome });
    }
    return por;
  }
  // Calendário do time pelo quadro: mês em grade de 7, cada dia com a pílula de quem (verde = férias ou folga aprovada,
  // rosa = aniversário, tracejada = pedido de férias que ainda espera resposta) e, ao lado, as listas dos próximos.
  const TOM_CAL = { aniv: 'an', ferias: 'g', pend: 'pd' };
  const FALA_CAL = { aniv: (n) => `aniversário de ${n}`, ferias: (n) => `${n} de férias ou folga`, pend: (n) => `${n} pediu férias ou folga e espera resposta` };
  const pedidosAbertos = (d) => (d.pedidos || []).filter((p) => p.sla !== 'encerrado');
  function htmlCalendario(d) {
    const h = d.hoje || hoje(), ym = /^\d{4}-\d{2}$/.test(estado.calMes) ? estado.calMes : h.slice(0, 7), [ano, mes] = ym.split('-').map(Number);
    const pend = pedidosAbertos(d).filter((p) => p.tipo === 'ferias' && p.inicio).map((p) => ({ nome: p.pessoa_nome || d.eu?.nome || 'Você', inicio: p.inicio, fim: p.fim || p.inicio }));
    const por = eventosDoMes(ym, d.aniversarios, d.ferias), porPend = eventosDoMes(ym, [], pend);
    // A semana começa na segunda, como na Agenda (acabamento 15/11).
    const n = diasNoMes(ano, mes), vazios = (new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay() + 6) % 7, nomeMes = MESES_RH[mes - 1], celulas = [];
    const mini = (e) => pilula(iniciais(e.nome), `mi ${TOM_CAL[e.tipo]}`, `title="${esc(maiuscula(FALA_CAL[e.tipo](e.nome)))}"`);
    for (let i = 0; i < vazios; i++) celulas.push('<span class="v2p-dia fora" aria-hidden="true"></span>');
    for (let dia = 1; dia <= n; dia++) {
      const iso = `${ym}-${String(dia).padStart(2, '0')}`, evs = [...(por[iso] || []), ...(porPend[iso] || []).map((e) => ({ ...e, tipo: 'pend' }))];
      const fala = evs.map((e) => FALA_CAL[e.tipo](e.nome)).join('; ');
      celulas.push(`<span class="v2p-dia${iso === h ? ' hoje' : ''}" role="listitem" aria-label="${esc(`${dia} de ${nomeMes}${iso === h ? ', hoje' : ''}${fala ? ': ' + fala : ''}`)}"><b aria-hidden="true">${dia}</b>`
        + (evs.length ? `<span class="v2p-dia-evs" aria-hidden="true">${mini(evs[0])}${evs.length > 1 ? pilula('+' + (evs.length - 1), 'mi n', `title="${esc(evs.slice(1).map((e) => maiuscula(FALA_CAL[e.tipo](e.nome))).join('; '))}"`) : ''}</span>` : '') + '</span>');
    }
    const curto = (iso) => (iso.slice(0, 7) === h.slice(0, 7) ? String(Number(iso.slice(8, 10))) : br(iso));
    // Próximos aniversários: o dia da semana em que cai a próxima vez.
    const aniv = proximosAniversarios(d.aniversarios).map((a) => {
      const [m, dd] = a.dia.split('-').map(Number), anoDele = a.dia >= h.slice(5) ? Number(h.slice(0, 4)) : Number(h.slice(0, 4)) + 1;
      const w = new Date(Date.UTC(anoDele, m - 1, dd)).getUTCDay();
      return `<p class="v2p-leg">${pilula(iniciais(a.nome), 'mi an')}<span><b>${esc(primeiroNome(a.nome))}</b> · ${NOME_DIA[w]}, ${m === Number(h.slice(5, 7)) ? dd : `${String(dd).padStart(2, '0')}/${String(m).padStart(2, '0')}`}</span></p>`;
    });
    const meu = d.meuPerfil?.nascimento || '';
    const ferias = (d.ferias || []).filter((f) => (f.fim || f.inicio) >= h).map((f) => `<p class="v2p-leg">${pilula(iniciais(f.nome), 'mi g')}<span><b>${esc(primeiroNome(f.nome))}</b> · ${f.inicio === f.fim || !f.fim ? `folga dia ${curto(f.inicio)}` : `férias ${curto(f.inicio)} a ${curto(f.fim)}`}</span></p>`);
    const passadas = (d.ferias || []).filter((f) => (f.fim || f.inicio) < h).map((f) => `<p class="v2p-leg">${pilula(iniciais(f.nome), 'mi n')}<span><b>${esc(primeiroNome(f.nome))}</b> · ${f.inicio === f.fim || !f.fim ? br(f.inicio) : `${br(f.inicio)} a ${br(f.fim)}`}</span></p>`);
    const seta = (dd) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${dd}"/></svg>`;
    return `<section class="v2p-card v2p-calcard" aria-label="Calendário do time">
      <div class="v2p-cab v2p-cab-meio"><h3>Calendário do time</h3>${ym === h.slice(0, 7) ? '' : botao('Este mês', 'data-vp-cal="0"', 's')}
        <span class="v2p-mes" role="group" aria-label="Mês"><button type="button" data-vp-cal="-1" aria-label="Mês anterior" title="Mês anterior">${seta('M15 6l-6 6 6 6')}</button><b aria-live="polite">${esc(maiuscula(nomeMes))} de ${ano}</b><button type="button" data-vp-cal="1" aria-label="Próximo mês" title="Próximo mês">${seta('M9 6l6 6-6 6')}</button></span></div>
      <div class="v2p-cal-duas">
        <div class="v2p-cal" role="list" aria-label="${esc(`Calendário do time, ${nomeMes} de ${ano}`)}">${[...SEMANA_RH.slice(1), SEMANA_RH[0]].map((s) => `<span class="v2p-ds" aria-hidden="true">${s}</span>`).join('')}${celulas.join('')}</div>
        <div class="v2p-cal-lado">
          <p class="v2p-sub v2p-leg-t"><b>Aniversários</b> <span>só dia e mês</span></p>
          ${aniv.length ? recolhe(aniv, 'aniv', 3).join('') + restoHtml(aniv.length - 3, 'aniv', aniv.length - 3 === 1 ? 'aniversário' : 'aniversários') : '<p class="v2p-sub">Ninguém cadastrou o aniversário ainda.</p>'}
          <p class="v2p-sub v2p-meu">O seu: ${elo(/^\d{4}-\d{2}-\d{2}/.test(meu) ? `${meu.slice(8, 10)}/${meu.slice(5, 7)} · alterar` : 'cadastrar dia e mês', 'data-v2p-mostrar="meuAniv"')}</p>
          ${estado.v2.mostrar.meuAniv ? `<form data-vp-form="meu-aniversario" class="vp-form vp-inline v2p-meu-form">${campoAniversario(meu, 'Seu aniversário')}<button type="submit" class="v2p-btn s k">Salvar</button></form>` : ''}
          <p class="v2p-sub v2p-leg-t"><b>Férias e folgas</b></p>
          ${ferias.length ? recolhe(ferias, 'ferias', 3).join('') + restoHtml(ferias.length - 3, 'ferias', 'no calendário') : '<p class="v2p-sub">Nenhuma férias ou folga marcada para os próximos dias.</p>'}
          ${passadas.length ? (estado.v2.mostrar.passadas ? passadas.join('') : restoHtml(passadas.length, 'passadas', passadas.length === 1 ? 'que já passou' : 'que já passaram')) : ''}
          ${pend.length ? `<p class="v2p-leg v2p-leg-fim">${[...new Set(pend.map((p) => p.nome))].slice(0, 4).map((nome) => pilula(iniciais(nome), 'mi pd', `title="${esc(nome)}"`)).join('')}<span class="v2p-sub">${pend.length === 1 ? 'espera' : 'esperam'} resposta</span></p>` : ''}
          <p class="d3p-legenda" aria-hidden="true"><span><i class="g"></i>aprovado</span><span><i class="pd"></i>espera</span><span><i class="an"></i>aniversário</span></p>
        </div>
      </div></section>`;
  }
  // Aniversário só com dia e mês (os seletores do painel). O ano já guardado, se houver, segue escondido e não muda.
  function campoAniversario(iso, rotulo) {
    const ok = /^\d{4}-\d{2}-\d{2}/.test(iso || ''), ano = ok ? iso.slice(0, 4) : '', mes = ok ? Number(iso.slice(5, 7)) : 0, dia = ok ? Number(iso.slice(8, 10)) : 0;
    return `<fieldset class="vp-aniv"><legend>${esc(rotulo)}</legend><input type="hidden" name="nasc_ano" value="${esc(ano)}">
      <div class="vp-aniv-campos">${escolha({ rotulo: 'Dia', valor: dia ? String(dia) : '', vazio: '—', campo: 'name="nasc_dia"', grade: 7, opcoes: Array.from({ length: 31 }, (_, i) => ({ valor: String(i + 1), nome: String(i + 1) })) })}
      ${escolha({ rotulo: 'Mês', valor: mes ? String(mes) : '', vazio: '—', campo: 'name="nasc_mes"', opcoes: MESES_RH.map((m, i) => ({ valor: String(i + 1), nome: maiuscula(m) })) })}</div></fieldset>`;
  }
  // { valor: 'AAAA-MM-DD' | null } ou { erro }. Sem ano guardado vai 2000 (bissexto: aceita 29 de fevereiro); o servidor
  // só mostra o dia e o mês.
  function nascimentoDoForm(f) {
    const dia = Number(f.nasc_dia) || 0, mes = Number(f.nasc_mes) || 0;
    if (!dia && !mes) return { valor: null };
    if (!dia || !mes) return { erro: 'Escolha o dia e o mês do aniversário.' };
    if (dia > diasNoMes(2000, mes)) return { erro: `${maiuscula(MESES_RH[mes - 1])} não tem dia ${dia}.` };
    let ano = /^\d{4}$/.test(f.nasc_ano || '') ? Number(f.nasc_ano) : 2000;
    if (dia > diasNoMes(ano, mes)) ano = 2000;
    return { valor: `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}` };
  }

  // Baralho de decisão (quadro "Pedidos e calendário"): um pedido por vez na frente, os próximos atrás; decidir tira o
  // da frente pela esquerda. Para quem pediu, o baralho mostra os próprios pedidos que ainda esperam o RH.
  const posDaCarta = (k, i) => (k < i ? 'fora' : k - i <= 2 ? String(k - i) : null);
  function cartaPedido(p, d, pos) {
    const h = d.hoje || hoje(), nome = primeiroNome(p.pessoa_nome) || 'quem pediu';
    const datas = p.inicio ? (p.inicio === p.fim || !p.fim ? `dia ${br(p.inicio)}` : `${br(p.inicio)} a ${br(p.fim)}`) : p.data_desejada ? `para ${br(p.data_desejada)}` : '';
    const selo = p.sla === 'atrasado' ? pilula('Fora do prazo' + (p.atrasoUteis ? ' há ' + plural(p.atrasoUteis, 'dia útil', 'dias úteis') : ''), 'r')
      : p.prazo ? pilula(`${d.gestao ? 'Responder' : 'Resposta'} até ${dataFalada(p.prazo, h)}`, entre(h, p.prazo) <= 1 ? 'a' : 'b') : pilula('Sem prazo');
    const efeito = !d.gestao ? 'O RH responde por aqui e a resposta aparece neste pedido.'
      : p.tipo === 'ferias' ? `Aprovando, entra no calendário do time e ${nome} vê a resposta.` : `Resolvendo, ${nome} vê a resposta no pedido.`;
    return `<article class="v2-carta v2p-carta"${pos == null ? '' : ` data-pos="${pos}"`} data-carta="${esc(p.id)}">
      <p class="v2p-quemp">${av(d.gestao ? p.pessoa_nome : d.eu?.nome || p.pessoa_nome)}<b>${esc(d.gestao ? nome : 'O seu pedido')}</b>${selo}</p>
      <p class="v2p-tit">${esc(p.titulo)}</p>
      <p class="v2p-sub v2p-tit-sub">${esc([nomeTipo(d, p.tipo), datas, ha(p.idadeDias), p.status === 'andamento' ? 'em andamento' : ''].filter(Boolean).join(' · '))}</p>
      ${p.descricao ? `<p class="v2p-prova">“${esc(p.descricao)}”</p>` : ''}
      <p class="v2p-sub v2p-efeito">${esc(efeito)}</p></article>`;
  }
  function decideHtml(d) {
    const lista = pedidosAbertos(d), i = Math.min(estado.v2.carta, Math.max(0, lista.length - 1)), p = lista[i];
    if (!p) return '';
    let botoes;
    if (!d.gestao) botoes = p.status === 'aberto' ? botao('Cancelar pedido', `data-vp-pedido="${esc(p.id)}" data-status="cancelado"`) : '<span class="v2p-sub">O RH já está cuidando deste pedido.</span>';
    else if (estado.v2.recusando === p.id) botoes = `<form data-vp-form="responder" data-id="${esc(p.id)}" class="v2p-recusa"><input name="resposta" maxlength="2000" required placeholder="Motivo da recusa, para quem pediu" aria-label="Motivo da recusa">
        ${botao('Voltar', 'data-v2p-recusar=""')}<button type="submit" class="v2p-btn k" name="status" value="recusado">Recusar</button></form>`;
    else botoes = `${botao('Recusar', `data-v2p-recusar="${esc(p.id)}"`)}<button type="button" class="v2p-btn k v2-estado v2p-aprovar" data-v2p-decidir="${esc(p.id)}" data-feito="${p.tipo === 'ferias' ? 'Aprovado' : 'Resolvido'}">${p.tipo === 'ferias' ? 'Aprovar' : 'Resolver'}</button>`;
    return `<div class="v2p-decide-botoes">${botoes}</div>
      <div class="v2p-decide-pe"><span class="v2-pontos v2p-pontos">${lista.slice(0, 9).map((x, k) => `<button type="button" class="v2p-ponto${k === i ? ' on' : ''}" data-v2p-carta="${k}" aria-label="Pedido ${k + 1} de ${lista.length}"${k === i ? ' aria-current="true"' : ''}><i></i></button>`).join('')}</span>
      <span class="v2p-sub">${i + 1} de ${lista.length} · seta para os lados passa · ${elo('ver em lista', 'data-v2p-ver="lista"')}</span></div>`;
  }
  function moverBaralho(k) {
    const d = estado.dados.rh, lista = d ? pedidosAbertos(d) : [];
    if (!lista.length) return;
    estado.v2.carta = Math.max(0, Math.min(lista.length - 1, k)); estado.v2.recusando = '';
    const j = estado.janela;
    [...(j?.querySelectorAll?.('.v2p-carta') || [])].forEach((c, n) => { const pos = posDaCarta(n, estado.v2.carta); if (pos == null) c.removeAttribute('data-pos'); else c.setAttribute('data-pos', pos); });
    const alvo = j?.querySelector?.('[data-v2p-decide]');
    if (alvo) alvo.innerHTML = decideHtml(d); else pintar();
  }
  // Aprovar (ou resolver) pelo baralho: o botão gira, fica verde e o cartão sai; se o servidor recusar, tudo volta.
  async function decidir(b) {
    const id = b.dataset.v2pDecidir, d = estado.dados.rh, p = (d?.pedidos || []).find((x) => String(x.id) === String(id));
    const carta = [...(estado.janela?.querySelectorAll?.('.v2p-carta') || [])].find((x) => x.dataset.carta === String(id));
    b.dataset.estado = 'indo';
    try {
      await pedir('POST', {}, { acao: 'pedido_status', id, status: 'resolvido', resposta: '' });
      b.dataset.estado = 'feito'; b.textContent = b.dataset.feito || 'Feito';
      if (carta) carta.dataset.pos = 'fora';
      if (p) { p.status = 'resolvido'; p.sla = 'encerrado'; }
      estado.aviso = 'Resposta enviada.';
      (typeof setTimeout === 'function' ? setTimeout : (f) => f())(() => { if (estado.aba === 'rh' && estado.raiz) carregar('rh'); }, 600);
    } catch (e) { delete b.dataset.estado; estado.aviso = e.message; avisar(); }
  }
  // O que saiu do alto da tela continua a um clique, na fileira "Também no RH".
  function visaoGeralHtml(d) {
    const v = d.visao, a = v.atual;
    return `<h3 class="vp-titulo">Visão geral</h3>${seletorPeriodo()}<div class="vp-kpis">
      ${kpi('Headcount', a.headcount, versus(v.vs.headcount))}${kpi('Admissões', a.admissoes, versus(v.vs.admissoes))}
      ${kpi('Desligamentos', a.desligamentos, versus(v.vs.desligamentos, { menorMelhor: true }))}
      ${kpi('Tempo médio de casa', a.tempoMedioMeses == null ? '—' : String(a.tempoMedioMeses).replace('.', ',') + ' meses', versus(v.vs.tempoMedioMeses, { unidade: ' meses' }))}</div>
      ${v.semEntrada ? `<p class="vp-nota">${plural(v.semEntrada, 'pessoa está', 'pessoas estão')} sem data de entrada: o tempo de casa não conta ${v.semEntrada === 1 ? 'ela' : 'elas'}. Preencha em Datas de RH.</p>` : ''}`;
  }
  function datasRhHtml(d) {
    return `<h3 class="vp-titulo">Datas de RH <small>entrada, saída e aniversário</small></h3>
      <form data-vp-form="perfil" class="vp-form vp-grade"><label><span>Pessoa</span><select name="pessoa_id" required data-vp-perfil-pessoa>${pessoasOpcoes(d.pessoas || [], '', 'Escolha')}</select></label>
      ${campoAniversario('', 'Aniversário')}<label><span>Entrada na Vybe</span><input type="date" name="entrada"></label><label><span>Saída</span><input type="date" name="saida"></label>
      <div class="vp-botoes"><button type="submit" class="vp-acao">Salvar datas</button></div></form>`;
  }
  // Direção 3 (quadro D3-RhPedidos): as fichas do "Também" ficam no pé do cartão "Seus pedidos"; o que elas abrem entra
  // embaixo da grade, inteiro.
  function tambemRh(d, { soFichas = false, soCorpo = false } = {}) {
    const itens = [['lista', 'Pedidos em lista'], ['clima', 'Pesquisa de clima'], ...(d.gestao ? [['prazos', 'Prazos de resposta'], d.visao ? ['visao', 'Visão geral'] : null, ['datas', 'Datas de RH'], htmlFolha() ? ['folha', 'Folha'] : null] : [])].filter(Boolean);
    const v = estado.v2.ver;
    const corpo = v === 'lista' ? htmlPedidos(d) : v === 'clima' ? htmlClima(d) : !d.gestao ? '' : v === 'prazos' ? formPrazos(d) : v === 'visao' && d.visao ? visaoGeralHtml(d) : v === 'datas' ? datasRhHtml(d) : v === 'folha' ? htmlFolha() : '';
    const fichas = `<div class="v2p-tambem"><span class="v2p-sub">Também</span>${fichasHtml(itens, v, 'data-v2p-ver')}</div>`;
    const secao = corpo ? `<section class="v2p-card v2p-secao" data-v2p-secao>${corpo}<div class="vp-botoes">${botao('Fechar', 'data-v2p-ver=""', 's')}</div></section>` : '';
    return soFichas ? fichas : soCorpo ? secao : fichas + secao;
  }
  function htmlRh(d) {
    const h = d.hoje || hoje(), abertos = pedidosAbertos(d), ind = d.indicadores || {}, c = d.pesquisa || {}, atual = c.atual;
    const primeiro = abertos.filter((p) => p.prazo).sort((a, b) => a.prazo.localeCompare(b.prazo))[0];
    const fora = ind.foraDoPrazo ?? abertos.filter((p) => p.sla === 'atrasado').length, nAbertos = ind.abertos ?? abertos.length;
    // A fala: quantos esperam, qual vence primeiro e quem sai de férias nos próximos 14 dias.
    const saida = (d.ferias || []).find((f) => f.inicio > h && entre(h, f.inicio) <= 14), fora7 = (d.ferias || []).find((f) => f.inicio <= h && (f.fim || f.inicio) >= h);
    const fraseFerias = fora7 ? ` ${esc(primeiroNome(fora7.nome))} está fora até ${br(fora7.fim || fora7.inicio)}.`
      : saida ? ` ${esc(primeiroNome(saida.nome))} ${saida.inicio === saida.fim || !saida.fim ? `folga ${dataFalada(saida.inicio, h, true)}` : `sai de férias de ${br(saida.inicio)} a ${br(saida.fim)}`}.` : '';
    const vence = primeiro ? (primeiro.sla === 'atrasado' ? 'já passou do prazo' : `vence ${dataFalada(primeiro.prazo, h, true)}`) : '';
    const frase = (!abertos.length ? `<b>${d.gestao ? 'Nenhum pedido esperando resposta.' : 'Nada seu esperando o RH.'}</b>`
      : d.gestao ? `<b>${plural(abertos.length, 'pedido espera', 'pedidos esperam')} resposta</b>${primeiro ? ` e o de ${esc(primeiroNome(primeiro.pessoa_nome))} ${vence}` : ''}.`
        : `<b>${plural(abertos.length, 'pedido seu espera', 'pedidos seus esperam')} o RH</b>${primeiro ? `, com resposta até ${dataFalada(primeiro.prazo, h)}` : ''}.`) + fraseFerias;
    const verTodos = abertos.length ? botao(abertos.length === 1 ? 'Ver o pedido' : `Ver os ${abertos.length}`, 'data-v2p-ver="lista" data-filtro="abertos"', 's') : '';
    // Três números: a fila, o que foi respondido no prazo e a pesquisa de clima.
    const noPrazo = ind.noPrazoPct == null ? null : Math.round(ind.noPrazoPct * (ind.respondidos || 0) / 100);
    const tempo = ind.tempoMedioDias == null ? '' : `tempo médio de ${decimal(ind.tempoMedioDias)} ${ind.tempoMedioDias === 1 ? 'dia útil' : 'dias úteis'}`;
    const doHist = atual && (c.historico || []).find((x) => x.id === atual.id), respostas = doHist?.resultado?.respostas;
    const responder = atual?.situacao === 'aberta' && !atual.respondeu ? ` · ${elo('responder', 'data-v2p-ver="clima" data-form="pesquisa"')}` : atual?.respondeu ? ' · você já respondeu' : '';
    const clima = atual?.situacao === 'aberta'
      ? (respostas != null && c.equipe ? { valor: respostas, de: ` / ${c.equipe} · fecha ${dataFalada(atual.fecha, h)}`, barra: respostas / c.equipe * 100, sub: responder.replace(/^ · /, '') }
        : { valor: atual.respondeu ? 'Respondida' : 'Aberta', sub: `fecha ${dataFalada(atual.fecha, h, true)}${responder}` })
      : atual?.situacao === 'agendada' ? { valor: 'Agendada', sub: `abre ${dataFalada(atual.abre, h, true)} · ${elo('ver', 'data-v2p-ver="clima"')}` }
        : { valor: '–', sub: d.gestao && d.rhPronto !== false ? `nenhuma · ${elo('iniciar', 'data-v2p-ver="clima" data-form="pesquisa-abrir"')}` : `nenhuma · ${elo('ver', 'data-v2p-ver="clima"')}` };
    // Direção 3: rótulos curtos; a fila com o 1º que vence (vermelho só no que venceu), o prazo com a barra e o clima.
    const numeros = tresHtml([
      { rotulo: d.gestao ? 'Esperando resposta' : 'Seus pedidos abertos', valor: nAbertos, attrs: 'data-espiar="pessoas:abertos" role="button" tabindex="0" title="Ver a lista"',
        sub: fora ? `<span class="v2p-ruim" data-espiar="pessoas:fora" role="button" tabindex="0">${fora} fora do prazo</span>` : primeiro ? `<span class="d3p-aviso">1º ${esc(vence)}</span>` : 'fila vazia' },
      { rotulo: 'No prazo', valor: noPrazo == null ? '–' : noPrazo, de: noPrazo == null ? '' : ` / ${ind.respondidos}`, barra: noPrazo == null ? null : ind.noPrazoPct, attrs: 'data-espiar="pessoas:respondidos" role="button" tabindex="0" title="Ver a lista"', sub: noPrazo == null ? 'nenhum respondido' : tempo },
      { rotulo: 'Clima · anônima', ...clima, ...(d.gestao && (c.historico || []).length ? { attrs: 'data-espiar="pessoas:clima" role="button" tabindex="0" title="Ver as pesquisas"' } : {}) },
    ]);
    const i = Math.min(estado.v2.carta, Math.max(0, abertos.length - 1));
    const esquerda = estado.form === 'pedido' ? formPedido(d)
      : abertos.length ? `<div class="v2-baralho v2p-baralho" role="group" aria-label="${d.gestao ? 'Pedidos para decidir' : 'Seus pedidos'}">${abertos.map((p, k) => cartaPedido(p, d, posDaCarta(k, i))).join('')}</div><div class="v2p-decide" data-v2p-decide>${decideHtml(d)}</div>`
        : `<div class="v2p-card v2p-sem"><p><b>${d.gestao ? 'Nenhum pedido esperando resposta.' : 'Nenhum pedido por aqui.'}</b></p><p class="v2p-sub">${d.gestao ? 'Quando alguém pedir férias, folga, documento ou reembolso, o pedido aparece aqui para decidir.' : 'Precisa de férias, de uma declaração ou de um reembolso? Peça em “Nova solicitação”, no alto, e acompanhe o prazo.'}</p></div>`;
    // "Seus pedidos" (quadro D3-RhPedidos, embaixo do Pede ação): os pedidos de quem está olhando, mesmo na gestão, os
    // que esperam e os já respondidos, com as fichas do "Também" no pé.
    const respondido = (p) => ['resolvido', 'recusado'].includes(p.status);
    const meus = (d.pedidos || []).filter((p) => !d.gestao || String(p.pessoa_id) === String(d.eu?.id))
      .sort((a, b) => Number(respondido(a)) - Number(respondido(b)) || String(b.respondido_dia || b.prazo || '').localeCompare(String(a.respondido_dia || a.prazo || '')));
    const linhaMeu = (p) => (respondido(p)
      ? `<div class="v2p-lin">${pilula(p.status === 'recusado' ? 'Recusado' : p.tipo === 'ferias' ? 'Aprovado' : 'Respondido', p.status === 'recusado' ? 'r' : 'g')}<p><b>${esc(p.titulo)}</b>${p.respondido_dia ? ` <span class="v2p-sub">· ${br(p.respondido_dia)}</span>` : ''}${p.resposta ? `<br><span class="v2p-sub">${esc(p.resposta)}</span>` : ''}</p>${botao('Ver', 'data-v2p-ver="lista" data-filtro="respondidos"', 's')}</div>`
      : `<div class="v2p-lin">${pilula('Esperando', 'b')}<p><b>${esc(p.titulo)}</b></p>${p.prazo ? `<span class="v2p-sub">até ${br(p.prazo)}</span>` : ''}</div>`);
    const meusHtml = meus.length ? recolhe(meus.map(linhaMeu), 'meus', 3).join('') + restoHtml(meus.length - 3, 'meus', meus.length - 3 === 1 ? 'pedido' : 'pedidos')
      : `<div class="v2p-lin">${pilula('Sem pedido')}<p class="v2p-sub"><b>Nenhum pedido seu por aqui.</b></p></div>`;
    const seusPedidos = `<section class="v2p-card v2p-meus" aria-label="Seus pedidos">${cabeca('Seus pedidos', 'férias · folga · documento · reembolso')}${meusHtml}<div class="v2p-meus-pe">${tambemRh(d, { soFichas: true })}</div></section>`;
    return `${semMigracao(d)}<div class="v2p v2p-rh">${falaHtml('Recursos Humanos', frase, verTodos)}${numeros}
      <div class="v2p-grade v2p-grade-rh">
        <div class="v2p-col v2p-col-esq"><div class="v2p-col-baralho">${cabeca(d.gestao ? 'Pede ação' : 'Esperando o RH', 'férias, folga, documento e reembolso')}${esquerda}</div>${seusPedidos}</div>
        <div class="v2p-col">${htmlCalendario(d)}</div>
      </div>
      ${tambemRh(d, { soCorpo: true })}</div>`;
  }

  // Mini painel dos números da fila e do clima (data-espiar="pessoas:…", desenhado por vybe-mundo.js).
  (window.VybeEspiarProvedores = window.VybeEspiarProvedores || {}).pessoas = (resto) => {
    const d = estado.dados.rh; if (!d) return null;
    if (resto === 'clima') {
      const hist = d.pesquisa?.historico || [];
      return { titulo: 'Pesquisas de clima', cls: '', vazio: 'Nenhuma pesquisa ainda.', rodape: 'Clique para ver o resultado',
        itens: hist.map((p) => ({ id: p.id, nome: p.titulo, sub: `${br(p.abre)} a ${br(p.fecha)} · ${plural(p.resultado?.respostas || 0, 'resposta', 'respostas')}`, dir: p.resultado?.liberado ? `eNPS ${p.resultado.enps}` : 'abaixo do mínimo' })),
        clicar: (it) => { estado.pesquisaVer = it.id; estado.v2.ver = 'clima'; pintar(); } };
    }
    const f = FILTROS_PEDIDO[resto]; if (!f) return null;
    const lista = (d.pedidos || []).filter(f[1]);
    return { titulo: f[0], cls: f[2], vazio: f[3], rodape: 'Clique para filtrar a lista',
      itens: lista.map((p) => ({ id: p.id, nome: p.titulo, sub: [d.gestao ? p.pessoa_nome : '', nomeTipo(d, p.tipo), ha(p.idadeDias)].filter(Boolean).join(' · '),
        dir: p.sla === 'atrasado' ? `${plural(p.atrasoUteis || 0, 'dia útil', 'dias úteis')} fora` : p.respondido_dia ? `respondido ${br(p.respondido_dia)}` : `prazo ${br(p.prazo)}`, cls: p.sla === 'atrasado' ? 'u1' : '' })),
      clicar: () => { estado.filtroPedidos = resto; estado.form = ''; estado.v2.ver = 'lista'; pintar(); } };
  };

  // ---------- Projetos ----------
  function htmlCarga(d) {
    if (!d) return `<h3 class="vp-titulo">Carga da semana</h3>${typeof vbEstadoHtml === 'function' ? vbEstadoHtml({ tipo: 'carregando', titulo: 'Carregando a carga' }) : ''}`;
    if (d.erro) return `<h3 class="vp-titulo">Carga da semana</h3><p class="vp-nota">Não deu para ler a carga agora. ${sec('Tentar de novo', 'data-vp-carga-semana="0"')}</p>`;
    const semana = d.semana || '';
    return `<div class="vp-linha-topo"><h3 class="vp-titulo">Carga da semana <small>${br(semana)} a ${br(d.fim)} · capacidade ${esc(plural(d.capacidade, 'item', 'itens'))}</small></h3>
      <div class="vp-nav">${sec('‹', 'data-vp-carga-semana="-7" aria-label="Semana anterior"')}${sec('Hoje', 'data-vp-carga-semana="0"')}${sec('›', 'data-vp-carga-semana="7" aria-label="Próxima semana"')}</div></div>
      ${(d.carga || []).length ? `<ul class="vp-lista vp-carga">${d.carga.map((c) => `<li class="vp-item"><div class="vp-meio"><b>${esc(c.nome)}</b>
        <small>${plural(c.pecas, 'demanda', 'demandas')}${c.atrasadas ? ` · ${c.atrasadas} atrasada${c.atrasadas === 1 ? '' : 's'}` : ''}${c.etapas ? ` · ${plural(c.etapas, 'ponto', 'pontos')} de projeto` : ''}</small>
        <span class="vp-barra larga ${NIVEL[c.nivel][1]}" aria-hidden="true"><i style="width:${Math.min(100, c.pct)}%"></i></span></div>
        <div class="vp-lado">${chip(NIVEL[c.nivel])}<small>${esc(c.pct)}%</small></div></li>`).join('')}</ul>` : vazio('Ninguém na equipe ainda', '')}`;
  }
  function htmlGantt(d) {
    let l = d.linha || {};
    if (!(l.projetos || []).length) return '<p class="v2p-frase">Nenhum projeto com datas para pôr na linha do tempo.</p>';
    const PX = { dia: 46, semana: 16, mes: 6 }[estado.projZoom || 'semana'];
    const largura = Math.max(560, (l.dias || (l.semanas || []).length * 7) * PX);
    const sel = estado.projSel || '';
    l = { ...l, projetos: (l.projetos || []).filter((p) => !sel || p.id === sel) };
    return `<div class="vp-gantt" role="region" aria-label="Linha do tempo dos projetos" tabindex="0"><div class="vp-gantt-in" style="min-width:${largura}px">
      <div class="vp-gantt-semanas">${l.semanas.map((s) => `<span style="left:${s.esq}%">${br(s.inicio)}</span>`).join('')}</div>
      ${l.hoje != null ? `<div class="vp-gantt-agora" aria-hidden="true"><i style="left:${l.hoje}%"></i></div>` : ''}
      ${l.projetos.map((p) => `<div class="vp-gantt-proj"><div class="vp-gantt-nome"><b>${esc(p.nome)}</b><small>${esc(TIPOS_PROJETO[p.tipo] || '')}${p.cliente ? ' · ' + (typeof cliCor === 'function' ? cliCor(p.cliente) : esc(p.cliente)) : ''} · ${esc(STATUS_PROJETO[p.status] || '')}</small>
          ${d.gestao ? `<button type="button" class="vp-link" data-vp-editar-projeto="${esc(p.id)}">Editar</button>` : ''}</div>
        ${p.pos ? `<div class="vp-gantt-trilho"><span class="vp-gantt-barra proj" style="left:${p.pos.esq}%;width:${p.pos.larg}%"></span></div>` : ''}
        ${p.etapas.map((e) => {
          const pode = d.gestao || e.responsavel === d.eu?.id;
          return `<div class="vp-gantt-etapa"><label class="vp-gantt-rotulo"><input type="checkbox" data-vp-etapa="${esc(e.id)}"${e.feita ? ' checked' : ''}${pode ? '' : ' disabled'}><span>${esc(e.nome)}<small>${esc(e.responsavel_nome || 'sem responsável')} · ${br(e.inicio)}–${br(e.fim)}</small>${demandaDaEtapa(e)}</span></label>
            <div class="vp-gantt-trilho">${e.pos ? `<span class="vp-gantt-barra${e.feita ? ' feita' : e.atrasada ? ' atrasada' : ''}" style="left:${e.pos.esq}%;width:${e.pos.larg}%"></span>` : ''}</div></div>`;
        }).join('')}</div>`).join('')}</div></div>`;
  }
  function linhaEtapa(e, pessoas) {
    return `<div class="vp-etapa-form"><input type="hidden" name="e_id" value="${esc(e.id || '')}"><input type="hidden" name="e_feita" value="${e.feita ? '1' : ''}">
      <label><span>Etapa</span><input name="e_nome" maxlength="200" required value="${esc(e.nome || '')}"></label>
      <label><span>Responsável</span><select name="e_responsavel">${pessoasOpcoes(pessoas, e.responsavel)}</select></label>
      <label><span>Início</span><input type="date" name="e_inicio" required value="${esc(e.inicio || '')}"></label>
      <label><span>Fim</span><input type="date" name="e_fim" required value="${esc(e.fim || '')}"></label>
      <label><span>Esforço</span><select name="e_esforco">${opcoes({ 1: 'Leve', 2: 'Médio', 3: 'Pesado' }, e.esforco || 1)}</select></label>
      <button type="button" class="vp-link perigo" data-vp-remover-linha>Remover</button></div>`;
  }
  function formProjeto(d) {
    const p = estado.editar || { etapas: [] };
    return `<form data-vp-form="projeto" class="vp-cartao vp-form v2pj-form" aria-label="${p.id ? 'Editar projeto' : 'Novo projeto'}"><input type="hidden" name="id" value="${esc(p.id || '')}">
      <h3 class="vp-titulo">${p.id ? 'Editar projeto' : 'Novo projeto'}</h3>
      <div class="vp-grade"><label><span>Nome</span><input name="nome" maxlength="200" required value="${esc(p.nome || '')}"></label>
      <label><span>Tipo</span><select name="tipo">${opcoes(TIPOS_PROJETO, p.tipo || 'evento')}</select></label>
      ${(d?.clientes || []).length
        // Cliente pela lista oficial (auditoria 09/11, A2: o servidor grava cliente_id e o nome do cadastro). Projeto antigo
        // com o cliente em texto continua com ele até alguém escolher da lista.
        ? `<label><span>Cliente</span><select name="cliente_id"><option value="">${esc(p.cliente && !p.cliente_id ? p.cliente + ' (texto antigo)' : 'Projeto interno (sem cliente)')}</option>${d.clientes.map((c) => `<option value="${esc(c.id)}"${String(c.id) === String(p.cliente_id || '') ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select><input type="hidden" name="cliente" value="${esc(p.cliente_id ? '' : p.cliente || '')}"></label>`
        : `<label><span>Cliente</span><input name="cliente" maxlength="200" value="${esc(p.cliente || '')}"></label>`}
      <label><span>Status</span><select name="status">${opcoes(STATUS_PROJETO, p.status || 'planejado')}</select></label>
      <label><span>Início</span><input type="date" name="inicio" required value="${esc(p.inicio || '')}"></label>
      <label><span>Fim</span><input type="date" name="fim" required value="${esc(p.fim || '')}"></label></div>
      <label><span>Descrição</span><textarea name="descricao" maxlength="2000" rows="2">${esc(p.descricao || '')}</textarea></label>
      <span class="vp-kicker">Etapas</span><div class="vp-etapas" data-vp-etapas>${(p.etapas || []).map((e) => linhaEtapa(e, d.pessoas)).join('')}</div>
      ${sec('Adicionar etapa', 'data-vp-nova-etapa')}
      <div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Salvar projeto</button></div></form>`;
  }
  // Pelo quadro (Projetos, padrão v2): título com Cartões ou Linha do tempo, a fala do Heitor, a barra de filtro e, lado a
  // lado, os cartões dos projetos e o projeto escolhido aberto com as etapas. O Gantt e a semana ficam em "Linha do tempo".
  // O que é enviado ao servidor não muda: o formulário é o mesmo e marcar uma etapa é o mesmo "etapa_feita".
  const PONTOS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
  const dm = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || '') ? `${Number(iso.slice(8, 10))}/${iso.slice(5, 7)}` : '—');
  const corCli = (nome) => (nome && typeof corDoClienteV2 === 'function' ? corDoClienteV2(nome) : '#6B665E');
  const cliProj = (p) => `<span class="v2pj-cli" style="--c:${corCli(p.cliente)}">${esc(p.cliente || 'Projeto interno')}</span>`;
  const etapasDe = (p) => p.etapas || [];
  const vencidasDe = (p, h) => (p.status === 'concluido' ? [] : etapasDe(p).filter((e) => !e.feita && e.fim && e.fim < h).sort((a, b) => (a.fim < b.fim ? -1 : 1)));
  const proximaDe = (p) => etapasDe(p).find((e) => !e.feita) || null;
  const pessoasDe = (p) => [...new Map(etapasDe(p).filter((e) => e.responsavel && e.responsavel_nome).map((e) => [String(e.responsavel), e.responsavel_nome])).values()];
  const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);
  const avsProj = (nomes, max = 4) => (nomes.length ? `<span class="v2p-avs">${nomes.slice(0, max).map((n) => av(n)).join('')}${nomes.length > max ? `<span class="v2p-av" aria-hidden="true">+${nomes.length - max}</span>` : ''}</span>` : '');
  const contaEtapas = (es) => (es.length ? `${es.filter((e) => e.feita).length} de ${plural(es.length, 'etapa', 'etapas')}` : 'sem etapas');
  const pctEtapas = (es) => (es.length ? Math.round(es.filter((e) => e.feita).length / es.length * 100) : 0);
  function situacaoProj(p, h) {
    if (p.status === 'concluido') return ['Concluído', 'g'];
    if (vencidasDe(p, h).length) return ['Etapa vencida', 'r'];
    if (p.fim && p.fim < h) return ['Passou do fim', 'r'];
    if (p.status === 'planejado') return ['Planejado', 'n'];
    return ['No prazo', 'g'];
  }
  // "3/11" para o que já foi, "hoje", "sáb 21/11" para o que vem e "era 10/11" para o que venceu.
  function quandoEtapa(e, h) {
    if (e.feita) return dm(e.fim);
    if (!e.fim) return 'sem data';
    if (e.fim === h) return 'hoje';
    if (e.fim < h) return `era ${dm(e.fim)}`;
    return `${SEMANA_RH[new Date(e.fim + 'T12:00:00Z').getUTCDay()]} ${dm(e.fim)}`;
  }
  function periodoProj(p) {
    if (!/^\d{4}-\d{2}-\d{2}/.test(p.inicio || '') || !/^\d{4}-\d{2}-\d{2}/.test(p.fim || '')) return '';
    const [ai, mi, di] = p.inicio.split('-').map(Number), [af, mf, df] = p.fim.split('-').map(Number), mes = (m) => MESES_RH[m - 1];
    if (ai === af && mi === mf) return `De ${di} a ${df} de ${mes(mf)}`;
    if (ai === af) return `De ${di} de ${mes(mi)} a ${df} de ${mes(mf)}`;
    return `De ${di} de ${mes(mi)} de ${ai} a ${df} de ${mes(mf)} de ${af}`;
  }
  const projetosVisiveis = (d) => (d.projetos || []).filter((p) => p.status !== 'cancelado');
  function projetosFiltrados(d) {
    const v = estado.v2, f = v.filtro || 'abertos';
    return projetosVisiveis(d).filter((p) => (f === 'concluidos' ? p.status === 'concluido' : p.status !== 'concluido')
      && (!v.cliente || (p.cliente || '') === v.cliente) && (!v.resp || etapasDe(p).some((e) => String(e.responsavel) === v.resp)) && (!v.tipo || p.tipo === v.tipo)
      && bate(p.nome, p.cliente || '', TIPOS_PROJETO[p.tipo] || '', p.descricao || '', ...etapasDe(p).map((e) => `${e.nome} ${e.responsavel_nome || ''}`)));
  }
  // O aberto: o escolhido ou, sem escolha, o primeiro da lista; "Fechar" guarda '' e a lista ocupa a largura toda.
  function projetoAberto(d, lista) {
    if (estado.v2.proj === '') return null;
    return projetosVisiveis(d).find((p) => p.id === estado.v2.proj) || lista[0] || null;
  }
  // Direção 3 (quadro D3-Projetos): a frase do Heitor vira o bloco de ação laranja, com uma coisa só e o botão que a abre.
  // Fora do painel (testes), o mesmo bloco montado aqui.
  const acaoD3 = (frase, botaoTxt = '', attrs = '') => {
    const corpo = `<small class="d3pj-quem">Heitor · Coordenação</small><span>${frase}</span>`;
    // Laranja só com ação (acabamento 15/11): sem botão, a frase vai na nota branca.
    if (!botaoTxt) return typeof window.d3NotaHtml === 'function' ? window.d3NotaHtml({ agente: 'H', frase: corpo }) : `<section class="d3-nota" role="status"><span class="d3-nota-av" aria-hidden="true">H</span><span class="d3-nota-frase">${corpo}</span></section>`;
    if (typeof window.d3AcaoHtml === 'function') return window.d3AcaoHtml({ agente: 'H', frase: corpo, botao: botaoTxt, attrs });
    return `<section class="d3-acao" aria-label="O que pede ação agora"><span class="d3-acao-av" aria-hidden="true">H</span><span class="d3-acao-frase">${corpo}</span>${botaoTxt ? `<button type="button" class="d3-acao-btn" ${attrs}>${esc(botaoTxt)}</button>` : ''}</section>`;
  };
  function falaProjetos(d, ps) {
    const h = d.hoje || hoje(), abertos = ps.filter((p) => p.status !== 'concluido'), com = abertos.filter((p) => vencidasDe(p, h).length);
    const em7 = somarDias(h, 7), vencendo = abertos.flatMap((p) => etapasDe(p).filter((e) => !e.feita && e.fim && e.fim >= h && e.fim <= em7)).length;
    if (!abertos.length) return acaoD3('Nenhum projeto andando agora.');
    if (!com.length) return acaoD3(`${plural(abertos.length, 'projeto andando', 'projetos andando')}, nenhuma etapa vencida${vencendo ? ` · ${plural(vencendo, 'vence', 'vencem')} em 7 dias` : ''}.`);
    const pior = com.map((p) => ({ p, e: vencidasDe(p, h)[0] })).sort((a, b) => (a.e.fim < b.e.fim ? -1 : 1))[0];
    const dias = entre(pior.e.fim, h), desde = dias === 1 ? 'desde ontem' : `há ${dias} dias`;
    const frase = com.length === 1 ? `${esc(pior.p.nome)}${pior.p.cliente ? ` da ${esc(pior.p.cliente)}` : ''} com etapa vencida ${desde}.` : `${com.length} projetos com etapa vencida · a mais antiga ${desde}.`;
    return acaoD3(frase, 'Ver a etapa', `data-v2pj-abre="${esc(pior.p.id)}" data-forcar="1"`);
  }
  // Quatro números: em andamento, etapas vencidas, etapas feitas e a próxima entrega.
  function numerosProjetos(d, ps) {
    const h = d.hoje || hoje(), abertos = ps.filter((p) => p.status !== 'concluido'), mes = h.slice(0, 7);
    // Fora do painel (testes), o mesmo cartão montado aqui, sem a mini linha.
    const base = typeof window.d3NumHtml === 'function' ? window.d3NumHtml : (o) => { const tag = o.attrs ? 'button' : 'div';
      return `<${tag}${o.attrs ? ` type="button" ${o.attrs}` : ''} class="d3-num${o.tom ? ' ' + o.tom : ''}"><span class="d3-num-rot">${esc(o.rotulo)}</span><b class="d3-num-v">${o.valor}</b>${o.barra != null ? `<span class="d3-barra" style="--v:${Math.round(o.barra)}%"><i></i></span>` : ''}</${tag}>`; };
    const num = (o, pe = '') => base(o).replace(/<\/(div|button)>$/, `${pe ? `<span class="d3pj-pe">${pe}</span>` : ''}</$1>`);
    const venc = abertos.flatMap((p) => vencidasDe(p, h).map((e) => ({ p, e }))).sort((a, b) => (a.e.fim < b.e.fim ? -1 : 1));
    const es = abertos.flatMap(etapasDe), feitas = es.filter((e) => e.feita).length;
    const prox = abertos.flatMap((p) => etapasDe(p).filter((e) => !e.feita && e.fim && e.fim >= h).map((e) => ({ p, e }))).sort((a, b) => (a.e.fim < b.e.fim ? -1 : 1))[0];
    const novos = abertos.filter((p) => String(p.inicio || '').slice(0, 7) === mes).length;
    const dia = (iso) => `${SEMANA_RH[new Date(iso + 'T12:00:00Z').getUTCDay()]} ${Number(iso.slice(8, 10))}`;
    return `<div class="d3pj-nums">
      ${num({ rotulo: 'Em andamento', valor: String(abertos.length), attrs: 'data-v2p-filtro="abertos"' }, novos ? `+${novos} no mês` : '')}
      ${num({ rotulo: 'Etapas vencidas', valor: String(venc.length), tom: venc.length ? 'r' : '' }, venc[0] ? `${esc(venc[0].p.cliente || venc[0].p.nome)} · era ${esc(dm(venc[0].e.fim))}` : 'nenhuma')}
      ${num({ rotulo: 'Etapas feitas', valor: `${feitas}<small> / ${es.length}</small>`, barra: es.length ? feitas / es.length * 100 : 0 })}
      ${num({ rotulo: 'Próxima entrega', valor: prox ? esc(dia(prox.e.fim)) : '—', attrs: prox ? `data-v2pj-abre="${esc(prox.p.id)}" data-forcar="1"` : '' }, prox ? `${esc(prox.e.nome)}${prox.p.cliente ? ` · ${esc(prox.p.cliente)}` : ''}` : 'sem data')}</div>`;
  }
  function barraProjetos(d, ps) {
    const v = estado.v2, ab = ps.filter((p) => p.status !== 'concluido').length, painel = v.painel || '';
    const clientes = [...new Set(ps.map((p) => p.cliente).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const pessoas = [...new Map(ps.flatMap(etapasDe).filter((e) => e.responsavel).map((e) => [String(e.responsavel), e.responsavel_nome || 'Sem nome'])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
    const nomeResp = v.resp ? primeiroNome((pessoas.find(([id]) => id === v.resp) || [])[1] || '') : '';
    const abre = (k, rot, val) => `<button type="button" class="v2p-chip" data-v2pj-painel="${k}" aria-pressed="${Boolean(val) || painel === k}" aria-expanded="${painel === k}">${esc(val ? `${rot}: ${val}` : rot)}</button>`;
    const escolhas = (campo, lista) => lista.map(([val, rot]) => `<button type="button" class="v2p-chip" data-v2pj-campo="${campo}" data-valor="${esc(val)}" aria-pressed="${v[campo] === val}">${esc(rot)}</button>`).join('');
    const mais = painel === 'cliente' ? ['Cliente:', escolhas('cliente', clientes.map((c) => [c, c]))]
      : painel === 'resp' ? ['Responsável por etapa:', escolhas('resp', pessoas)]
        : painel === 'tipo' ? ['Tipo:', escolhas('tipo', Object.entries(TIPOS_PROJETO).filter(([k]) => ps.some((p) => p.tipo === k)))] : null;
    return `<div class="v2p-barra-f">${buscaHtml('Buscar projeto')}${fichasHtml([['abertos', 'Em andamento', ab], ['concluidos', 'Concluídos', ps.length - ab]], v.filtro || 'abertos')}
        ${clientes.length ? abre('cliente', 'Cliente', v.cliente) : ''}${pessoas.length ? abre('resp', 'Responsável', nomeResp) : ''}
        <button type="button" class="v2p-btn s" data-v2pj-painel="tipo" aria-pressed="${Boolean(v.tipo) || painel === 'tipo'}" aria-expanded="${painel === 'tipo'}">${v.tipo ? `Tipo: ${esc(TIPOS_PROJETO[v.tipo] || v.tipo)}` : 'Filtros'}</button></div>
      ${mais ? `<div class="v2p-barra-f v2p-barra-mais v2-chegou"><span class="v2p-sub">${mais[0]}</span>${mais[1] || '<span class="v2p-sub">nada para escolher</span>'}</div>` : ''}`;
  }
  function cartaoProj(p, d, on) {
    const h = d.hoje || hoje(), es = etapasDe(p), [sit, tom] = situacaoProj(p, h), venc = vencidasDe(p, h)[0], prox = venc || proximaDe(p), cor = corCli(p.cliente);
    const pe = prox ? `<span class="v2p-sub v2pj-prox${venc ? ' ruim' : ''}">${esc(prox.nome)} · ${esc(quandoEtapa(prox, h))}</span>`
      : `<span class="v2p-sub v2pj-prox">${es.length ? 'Todas as etapas feitas' : 'Sem etapas ainda'}</span>`;
    return `<button type="button" class="v2p-card v2pj-card" data-v2pj-abre="${esc(p.id)}" aria-pressed="${on}" style="--c:${cor}">
      <span class="v2pj-topo">${cliProj(p)}${pilula(sit, tom)}</span><b class="v2pj-tit">${esc(p.nome)}</b>
      <span class="v2pj-prog"><span class="v2-barra"><i style="--v:${pctEtapas(es)}%;--c:${cor}"></i></span><span class="v2p-sub">${contaEtapas(es)}</span></span>
      <span class="v2pj-pe">${avsProj(pessoasDe(p), 3)}${pe}</span></button>`;
  }
  function listaProjetos(d) {
    const lista = projetosFiltrados(d), form = estado.form === 'projeto', aberto = form ? null : projetoAberto(d, lista);
    const mostra = recolhe(lista, 'proj', aberto || form ? 3 : 6), resto = lista.slice(mostra.length), cls = [...new Set(resto.map((p) => p.cliente || ''))];
    const de = cls.length > 1 ? `de ${plural(cls.length, 'cliente', 'clientes')}` : cls[0] ? `do cliente ${cliProj(resto[0])}` : 'interno';
    return `<div class="v2pj-lista" data-v2p-lista role="group" aria-label="Projetos">${mostra.map((p) => cartaoProj(p, d, aberto?.id === p.id)).join('') || '<p class="v2p-card v2p-frase">Nenhum projeto neste filtro.</p>'}
      ${resto.length ? `<p class="v2p-sub v2pj-resto">+ ${plural(resto.length, 'projeto', 'projetos')} ${de} · ${elo('mostrar', 'data-v2p-mostrar="proj"')}</p>` : ''}</div>`;
  }
  // Direção 3 (quadro D3-Projetos): a linha do tempo do projeto com os marcos. Cada etapa é um ponto na data em que
  // termina (cheio se feita, anel grande na próxima, vermelho se venceu), a linha escura vai até onde o trabalho chegou e
  // o tracejado marca hoje. Sem datas para medir, volta a barra simples.
  function marcosProj(p, es, h, prox) {
    const ok = (iso) => /^\d{4}-\d{2}-\d{2}/.test(iso || '');
    const datas = es.filter((e) => ok(e.fim)).map((e) => e.fim.slice(0, 10));
    const ini = ok(p.inicio) ? p.inicio.slice(0, 10) : [...datas, ...es.filter((e) => ok(e.inicio)).map((e) => e.inicio.slice(0, 10))].sort()[0];
    const fim = ok(p.fim) ? p.fim.slice(0, 10) : datas.slice().sort().pop();
    if (!datas.length || !ini || !fim || fim <= ini) return '';
    const t = (iso) => Date.parse(iso + 'T12:00:00Z'), total = t(fim) - t(ini);
    const x = (iso) => Math.max(0, Math.min(100, Math.round(((t(iso) - t(ini)) / total) * 1000) / 10));
    const marcos = es.filter((e) => ok(e.fim)).map((e) => {
      const f = e.fim.slice(0, 10), venc = !e.feita && f < h, eh = prox && e.id === prox.id;
      return { x: x(f), f, nome: e.nome, cls: e.feita ? 'ok' : eh ? 'at' : venc ? 'venc' : '' };
    });
    const feitos = marcos.filter((m) => m.cls === 'ok').map((m) => m.x), xHoje = h >= ini && h <= fim ? x(h) : null;
    const xAt = marcos.find((m) => m.cls === 'at')?.x;
    const ate = Math.max(feitos.length ? Math.max(...feitos) : 0, xAt != null && xHoje != null ? Math.min(xAt, xHoje) : 0);
    // Rótulos embaixo: início, cada marco, hoje e fim, sem dois colados (o mais perto do anterior sai).
    const rotulos = [{ x: 0, r: dm(ini) }, ...marcos.map((m) => ({ x: m.x, r: dm(m.f) })), ...(xHoje != null ? [{ x: xHoje, r: 'hoje', hoje: true }] : []), { x: 100, r: dm(fim) }]
      .sort((a, b) => a.x - b.x || (b.hoje ? 1 : 0) - (a.hoje ? 1 : 0));
    const vistos = []; for (const r of rotulos) { const ant = vistos[vistos.length - 1]; if (!ant || r.x - ant.x >= 7 || r.hoje) { if (ant && r.hoje && r.x - ant.x < 7) vistos.pop(); vistos.push(r); } }
    const desc = marcos.map((m) => `${m.nome} ${m.cls === 'ok' ? 'feita' : m.cls === 'venc' ? 'vencida' : ''} ${dm(m.f)}`.replace(/\s+/g, ' ').trim()).join('; ');
    return `<div class="d3pj-marcos" role="img" aria-label="Linha do tempo: ${esc(desc)}"><div class="d3pj-trilho"><i class="d3pj-feito" style="--x:${ate}%"></i>
        ${marcos.map((m) => `<span class="d3pj-ponto${m.cls ? ' ' + m.cls : ''}" style="--x:${m.x}%" title="${esc(m.nome)} · ${esc(dm(m.f))}"></span>`).join('')}
        ${xHoje != null ? `<span class="d3pj-hoje" style="--x:${xHoje}%"></span>` : ''}</div>
      <div class="d3pj-datas" aria-hidden="true">${vistos.map((r) => `<span class="${r.hoje ? 'hoje' : ''}" style="--x:${r.x}%">${esc(r.r)}</span>`).join('')}</div></div>`;
  }
  function paginaProj(p, d) {
    const h = d.hoje || hoje(), es = etapasDe(p), pct = pctEtapas(es), [sit, tom] = situacaoProj(p, h), cor = corCli(p.cliente), prox = proximaDe(p), nomes = pessoasDe(p);
    const pode = (e) => Boolean(d.gestao || (e.responsavel && String(e.responsavel) === String(d.eu?.id)));
    const linhas = es.map((e) => {
      const ok = Boolean(e.feita), venc = !ok && e.fim && e.fim < h, eh = prox && e.id === prox.id;
      const nome = `<span class="v2-risca${ok ? ' feita' : ''}">${esc(e.nome)}</span>`;
      return `<div class="v2p-lin v2pj-etapa"><button type="button" class="v2p-cx${ok ? ' ok' : ''}" data-v2pj-etapa="${esc(e.id)}" aria-pressed="${ok}" aria-label="${ok ? 'Reabrir' : 'Marcar como feita'}: ${esc(e.nome)}"${pode(e) ? '' : ' disabled title="Só quem cuida da etapa ou da gestão marca"'}>${CHECK}</button>
        <p>${eh ? `<b>${nome}</b> ${pilula(venc ? 'vencida' : 'próxima', venc ? 'r' : 'b')}` : nome + (venc ? ` ${pilula('vencida', 'r')}` : '')}</p>
        <span class="v2p-sub v2pj-quando${venc ? ' ruim' : ''}">${esc(quandoEtapa(e, h))}</span>${e.responsavel_nome ? av(e.responsavel_nome) : '<span class="v2p-av" aria-hidden="true">?</span>'}</div>`;
    }).join('');
    // As etapas que viraram demanda na esteira (projeto com cliente): quantas, se alguma passou do prazo, e abre a próxima.
    const dem = es.filter((e) => e.demanda_id), venceu = (e) => !e.demanda_final && (e.demanda_prazo || e.fim) && (e.demanda_prazo || e.fim) < h;
    const atr = dem.filter(venceu).length, alvo = dem.find((e) => !e.demanda_final) || dem[0];
    const demandas = dem.length ? `<div class="v2p-lin">${pilula(plural(dem.length, 'demanda', 'demandas'))}<p>${dem.length === 1 ? 'ligada' : 'ligadas'} ao projeto · ${atr ? `<b class="v2pj-ruim">${plural(atr, 'atrasada', 'atrasadas')}</b>` : dem.length === 1 ? 'não está atrasada' : 'nenhuma atrasada'}</p>${botao('Abrir', `data-vp-demanda="${esc(alvo.demanda_id)}" title="Abrir a demanda da etapa ${esc(alvo.nome)}"`, 's')}</div>` : '';
    const mais = estado.v2.mais === p.id;
    return `<section class="v2p-card v2pj-pag${estado.v2.vira ? ' v2pj-vira' : ''}" data-v2pj-pag aria-label="Projeto ${esc(p.nome)}">
      <div class="v2pj-pag-topo">${cliProj(p)}${pilula(sit, tom)}${pilula(TIPOS_PROJETO[p.tipo] || 'Outro')}<span class="v2pj-esp"></span>
        ${d.gestao ? botao('Editar', `data-vp-editar-projeto="${esc(p.id)}"`, 's') : ''}
        <span class="v2pj-mais"><button type="button" class="v2p-btn s" data-v2pj-mais="${esc(p.id)}" aria-expanded="${mais}" aria-label="Mais opções">${PONTOS}</button>
          ${mais ? `<span class="v2pj-menu v2-pop" role="menu"><button type="button" role="menuitem" data-v2pj-tempo="${esc(p.id)}">Ver na linha do tempo</button></span>` : ''}</span>
        ${botao('Fechar', 'data-v2pj-abre=""', 's')}</div>
      <div class="d3pj-tit-linha"><span><h3 class="v2pj-pag-tit">${esc(p.nome)}</h3>
      <p class="v2p-sub v2pj-quem">${esc([periodoProj(p), nomes.length ? `com ${juntar(nomes.map(primeiroNome))}` : ''].filter(Boolean).join(' · '))}</p></span>
      <span class="d3pj-pct"><b>${pct}%</b><span class="v2p-sub">${contaEtapas(es)}</span></span></div>
      ${p.descricao ? `<p class="v2p-sub v2pj-desc">${esc(p.descricao)}</p>` : ''}
      ${marcosProj(p, es, h, prox) || `<div class="v2pj-prog v2pj-prog-g"><span class="v2-barra"><i style="--v:${pct}%;--c:${cor}"></i></span></div>`}
      <div class="v2pj-etapas">${linhas || '<p class="v2p-frase">Nenhuma etapa ainda.</p>'}${demandas}</div>
      <div class="v2pj-rodape">${avsProj(nomes)}<p class="v2p-sub">${nomes.length ? `${plural(nomes.length, 'pessoa', 'pessoas')} nas etapas` : 'Ninguém nas etapas ainda'}</p>
        ${d.gestao ? botao('Nova etapa', `data-v2pj-nova-etapa="${esc(p.id)}"`, 's') : ''}
        ${prox && pode(prox) ? `<button type="button" class="v2p-btn s v2-estado" data-v2pj-concluir="${esc(prox.id)}" title="Marca como feita: ${esc(prox.nome)}">Concluir etapa</button>` : ''}</div></section>`;
  }
  // Linha do tempo: o Gantt (um projeto ou todos, com zoom) e as etapas de cada dia da semana (todos ou só as minhas).
  function tempoProjetos(d, ps) {
    const hj = d.hoje || hoje(), zoom = estado.projZoom || 'semana';
    const seg = (rot, lista, atual, attr) => `<span class="v2pj-seg" role="group" aria-label="${rot}">${lista.map(([k, r]) => `<button type="button" ${attr}="${k}" aria-pressed="${atual === k}">${r}</button>`).join('')}</span>`;
    const gantt = `<section class="v2p-card v2pj-tempo" aria-label="Linha do tempo dos projetos"><div class="v2p-cab v2pj-cab"><h3>Linha do tempo</h3>
        <div class="v2pj-ctl"><label class="vp-sr-pai"><span class="vp-sr">Projeto</span><select class="v2pj-sel" data-vp-proj-sel><option value="">Todos os projetos</option>${ps.map((p) => `<option value="${esc(p.id)}"${p.id === estado.projSel ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label>
        ${seg('Zoom', [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']], zoom, 'data-vp-proj-zoom')}</div></div>${htmlGantt(d)}</section>`;
    const ini = d.semana || hj, dias = Array.from({ length: 7 }, (_, i) => somarDias(ini, i));
    const eu = d.eu?.id || (d.pessoas || []).find((x) => String(x.nome || '').split(' ')[0].toLowerCase() === String((typeof operadorDoTopo === 'function' ? (operadorDoTopo()?.name || operadorDoTopo()?.nome) : '') || '').split(' ')[0].toLowerCase())?.id;
    const meus = estado.projFiltro === 'meus';
    const etapasDia = (dia) => ps.flatMap((p) => etapasDe(p).filter((e) => e.inicio && e.fim && e.inicio <= dia && e.fim >= dia && (!meus || String(e.responsavel) === String(eu))).map((e) => ({ e, p })));
    const semana = `<section class="v2p-card v2pj-tempo" aria-label="A semana"><div class="v2p-cab v2pj-cab"><h3>A semana</h3><small>${br(ini)} a ${br(somarDias(ini, 6))}</small>
        <div class="v2pj-ctl">${seg('De quem', [['todos', 'Todos'], ['meus', 'Meus projetos']], estado.projFiltro || 'todos', 'data-vp-proj-filtro')}
        <div class="vp-nav">${sec('‹', 'data-vp-semana="-7" aria-label="Semana anterior"')}${sec('Hoje', 'data-vp-semana="0"')}${sec('›', 'data-vp-semana="7" aria-label="Próxima semana"')}</div></div></div>
      <div class="vp-semana7">${dias.map((dia) => { const l = etapasDia(dia); return `<div class="vp-dia${dia === hj ? ' hoje' : ''}"><small>${SEMANA_RH[new Date(dia + 'T12:00:00Z').getUTCDay()]}</small><b>${br(dia).slice(0, 5)}</b>
        ${l.length ? l.map(({ e, p }) => `<span class="vp-etapa-dia${e.feita ? ' feita' : e.fim < hj ? ' atrasada' : ''}" title="${esc(p.nome)} · ${esc(e.responsavel_nome || 'sem responsável')}"><b>${esc(e.nome)}</b><small>${esc(p.nome)}</small></span>`).join('') : '<span class="vp-dia-vazio">—</span>'}</div>`; }).join('')}</div></section>`;
    return gantt + semana;
  }
  function htmlProjetos(d) {
    const ps = projetosVisiveis(d), form = estado.form === 'projeto';
    // Sem nenhum projeto: só a fala com o que é a tela; "Novo projeto" fica no alto para quem cria.
    if (!ps.length) {
      const texto = 'Evento, lançamento ou site fora do mensal: crie o projeto com as etapas e veja tudo na linha do tempo.' + (d.gestao ? '' : ' Quem cuida da gestão cria os projetos.');
      return `${semMigracao(d)}<div class="v2p v2p-proj">${d.gestao && !form ? acaoD3('Nenhum projeto pontual ainda.', 'Criar o primeiro projeto', 'data-vp-abrir-form="projeto"') : acaoD3('Nenhum projeto pontual ainda.')}<p class="v2p-sub d3pj-vazio">${esc(texto)}</p>${form ? formProjeto(d) : ''}</div>`;
    }
    if (estado.v2.vista === 'tempo') return `${semMigracao(d)}<div class="v2p v2p-proj">${falaProjetos(d, ps)}${numerosProjetos(d, ps)}${form ? formProjeto(d) : ''}${tempoProjetos(d, ps)}</div>`;
    const aberto = form ? null : projetoAberto(d, projetosFiltrados(d)), lado = form ? formProjeto(d) : aberto ? paginaProj(aberto, d) : '';
    return `${semMigracao(d)}<div class="v2p v2p-proj">${falaProjetos(d, ps)}${numerosProjetos(d, ps)}${barraProjetos(d, ps)}
      <div class="v2pj-grade${lado ? '' : ' so-lista'}">${listaProjetos(d)}${lado}</div></div>`;
  }
  // ─── Direção V2 · Projetos pontuais na prancha V2-M-Projetos (16/11/2026) ────────────────────
  // A janela vira vidro fumê e abre na linha do tempo: uma folha com cada projeto e as etapas em barras (feita, em curso,
  // atrasada e a fazer; a linha vermelha é hoje) e, à direita, no vidro, o cartão laranja do Heitor, a carga de quem está
  // nos projetos e os atalhos. Os cartões continuam como aba (a lista e a página do projeto de sempre, numa folha).
  // Escolher um projeto ou uma etapa abre a página dele ao lado (paginaProj), onde se marca a etapa; o formulário é o
  // mesmo. Só no computador e só na aba Projetos; no celular e nas outras abas de Pessoas fica a tela de antes.
  const v2pj = () => estado.aba === 'projetos' && typeof window.matchMedia === 'function' && !window.matchMedia('(max-width: 700px)').matches;
  const ICJ = { mais: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', lupa: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/></svg>',
    seta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>', baixo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    pontos: '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-width="3" d="M6 12h.01M12 12h.01M18 12h.01"/></svg>', x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' };
  const fotoPj = (nome) => (nome && typeof pv2Foto === 'function' ? pv2Foto(nome) : `<i class="d3v-foto" aria-hidden="true">${esc(iniciais(nome || 'Vybe'))}</i>`);
  // A etapa na linha do tempo: feita, atrasada (passou do fim sem ser feita), em curso (já começou) ou a fazer.
  const tomEtapaPj = (e, h) => (e.feita ? 'ok' : e.fim && e.fim < h ? 'r' : e.inicio && e.inicio <= h ? 'b' : '');
  function tempoPj2(d, ps) {
    const h = d.hoje || hoje(), l = d.linha || {}, ids = new Set(projetosFiltrados(d).map((p) => p.id));
    const lista = (l.projetos || []).filter((p) => ids.has(p.id));
    if (!lista.length) return `<p class="d3v-estado"><b>${ps.length ? 'Nenhum projeto neste filtro' : 'Nenhum projeto pontual ainda'}</b>${ps.length ? 'Troque a busca ou o filtro.' : 'Evento, lançamento ou site fora do mensal: crie o projeto com as etapas e veja tudo aqui.'}${!ps.length && d.gestao ? '<button type="button" class="d3v-btn" data-vp-abrir-form="projeto">Criar o primeiro projeto</button>' : ''}</p>`;
    const regua = (l.semanas || []).map((s) => `<span style="left:${s.esq}%">${esc(dm(s.inicio))}</span>`).join('');
    const quando = (p) => (p.fim ? `${p.tipo === 'evento' ? 'evento em' : p.tipo === 'lancamento' ? 'no ar em' : 'entrega em'} ${esc(dm(p.fim))}` : 'sem data de entrega');
    const proj = (p) => `<section class="pj2-proj" aria-label="${esc(p.nome)}"><div class="pj2-cab">${fotoPj(p.cliente)}<button type="button" class="pj2-nome" data-v2pj-abre="${esc(p.id)}" title="Abrir o projeto ao lado">${esc(p.nome)}</button>
        <span class="pj2-cli">${p.cliente ? `· ${esc(p.cliente)}` : '· interno'}</span><span class="pj2-quando">${quando(p)}</span></div>
      ${(p.etapas || []).map((e) => { const tom = tomEtapaPj(e, h);
        return `<div class="pj2-etapa"><button type="button" class="pj2-et" data-v2pj-abre="${esc(p.id)}" title="${esc(e.responsavel_nome || 'sem responsável')} · ${esc(dm(e.inicio))} a ${esc(dm(e.fim))}${e.feita ? ' · feita' : tom === 'r' ? ' · atrasada' : ''}">${av(e.responsavel_nome || '?')}<span>${esc(e.nome)}</span></button>
          <div class="pj2-trilho">${e.pos ? `<i class="pj2-barra ${tom}" style="left:${e.pos.esq}%;width:${e.pos.larg}%"></i>` : ''}</div></div>`; }).join('') || '<p class="pj2-sem">Sem etapas ainda.</p>'}</section>`;
    return `<div class="pj2-regua" aria-hidden="true"><span></span><div>${regua}</div></div>
      <div class="pj2-rola" role="region" aria-label="Linha do tempo dos projetos" tabindex="0"><div class="pj2-corpo">${l.hoje != null ? `<div class="pj2-hoje" aria-hidden="true"><i style="left:${l.hoje}%"></i></div>` : ''}
        <div class="pj2-grade" aria-hidden="true"><span></span><div>${(l.semanas || []).map((s) => `<i style="left:${s.esq}%"></i>`).join('')}</div></div>${lista.map(proj).join('')}</div></div>`;
  }
  function laranjaPj2(d, ps) {
    const h = d.hoje || hoje(), abertos = ps.filter((p) => p.status !== 'concluido'), bt = (txt, attrs, sec) => `<button type="button" class="d3m-btn l${sec ? ' s' : ''}" ${attrs}>${txt}</button>`;
    const pior = abertos.flatMap((p) => vencidasDe(p, h).map((e) => ({ p, e }))).sort((a, b) => (a.e.fim < b.e.fim ? -1 : 1))[0];
    const prox = abertos.flatMap((p) => etapasDe(p).filter((e) => !e.feita && e.fim && e.fim >= h).map((e) => ({ p, e }))).sort((a, b) => (a.e.fim < b.e.fim ? -1 : 1))[0];
    const c = pior ? { rot: 'etapa atrasada', num: plural(entre(pior.e.fim, h), 'dia', 'dias'), frase: `de atraso em ${esc(pior.e.nome)}, de ${esc(pior.p.nome)}`, sub: `${pior.e.responsavel_nome ? `Está com ${esc(primeiroNome(pior.e.responsavel_nome))}.` : 'Sem responsável.'} Era para ${esc(dm(pior.e.fim))}.`,
        bts: bt('Abrir a etapa', `data-v2pj-abre="${esc(pior.p.id)}" data-forcar="1"`) + (d.gestao ? bt('Trocar o dono', `data-vp-editar-projeto="${esc(pior.p.id)}"`, true) : '') }
      : prox ? { rot: 'próxima entrega', num: esc(dm(prox.e.fim)), frase: `${esc(prox.e.nome)}, de ${esc(prox.p.nome)}`, sub: `${prox.e.responsavel_nome ? `Com ${esc(primeiroNome(prox.e.responsavel_nome))}. ` : ''}Nenhuma etapa atrasada.`, bts: bt('Abrir o projeto', `data-v2pj-abre="${esc(prox.p.id)}" data-forcar="1"`) }
      : { rot: 'projetos em dia', num: '', frase: abertos.length ? `${plural(abertos.length, 'projeto andando', 'projetos andando')}, nenhuma etapa com data` : 'Nenhum projeto andando agora', sub: 'Evento, lançamento ou site fora do mensal entram aqui.', bts: d.gestao ? bt('Novo projeto', 'data-vp-abrir-form="projeto"') : '' };
    return `<section class="d3m-laranja pj2-laranja" aria-label="O que pede você agora"><span class="d3m-lar-rot"><span class="d3-acao-av" aria-hidden="true">H</span>Heitor · ${c.rot}</span>
      <div class="d3m-lar-txt">${c.num ? `<b class="d3m-lar-num">${c.num}</b>` : ''}<b class="d3-acao-frase">${c.frase}</b><small class="d3m-c-s">${c.sub}</small></div>${c.bts ? `<div class="d3m-lar-bts">${c.bts}</div>` : ''}</section>`;
  }
  function ladoPj2(d, ps) {
    const fechados = ps.filter((p) => p.status === 'concluido').length, cap = Number(d.capacidade) || 0;
    const carga = (d.carga || []).filter((c) => c.etapas).sort((a, b) => b.pct - a.pct).slice(0, 5);
    const cargaHtml = `<div class="d3m-cons"><div class="d3m-cons-cab"><b>Carga com os projetos</b><span>abertas / limite</span></div>
      ${carga.map((c) => `<div class="d3m-vlin pj2-carga" title="${esc(c.nome)}: ${plural(c.pecas, 'demanda', 'demandas')}${c.etapas ? ` e ${plural(c.etapas, 'ponto', 'pontos')} de projeto` : ''}">${av(c.nome)}<span class="d3m-vnome">${esc(primeiroNome(c.nome))}</span><span class="d3m-vbarra${c.pct >= 100 ? ' r' : c.pct >= 75 ? ' a' : ''}"><i style="--v:${Math.min(100, c.pct)}%"></i></span><span class="d3m-vn"><b>${esc(c.pecas + c.etapas)}</b>${cap ? ` / ${esc(cap)}` : ''}</span></div>`).join('') || '<p class="d3m-vvazio">Ninguém com etapa de projeto nesta semana.</p>'}</div>`;
    const abrir = `<div class="d3m-cons"><div class="d3m-cons-cab"><b>Abrir</b></div>
      <button type="button" class="d3m-vlin" data-v2pj-vista="cartoes"><span class="d3m-vnome"><b>Cartões</b> · um por projeto</span>${ICJ.seta}</button>
      <button type="button" class="d3m-vlin" data-v2pj-encerrados><span class="d3m-vnome"><b>Encerrados</b> · ${esc(fechados)}</span>${ICJ.seta}</button>
      <button type="button" class="d3m-vlin" data-pj2-ajuda><span class="d3m-vnome"><b>Como funciona</b> · as etapas viram demandas na esteira</span>${ICJ.seta}</button></div>`;
    return `<aside class="d3m-lado" aria-label="Consulta">${laranjaPj2(d, ps)}${cargaHtml}${abrir}${estado.ajuda ? `<p class="pj2-ajuda" role="note">${esc(AJUDA.projetos)}</p>` : ''}</aside>`;
  }
  function corpoPj2(d) {
    if (!d) return estado.erro ? `<div class="d3m-c-folha d3v-estado erro" role="alert"><b>Não deu para abrir agora</b>${esc(estado.erro)}<button type="button" class="d3v-btn sec" data-vp-recarregar>Tentar de novo</button></div>` : '<div class="d3m-c-folha d3v-estado" role="status"><b>Carregando os projetos</b></div>';
    const ps = projetosVisiveis(d), h = d.hoje || hoje(), abertos = ps.filter((p) => p.status !== 'concluido'), form = estado.form === 'projeto', vista = estado.v2.vista || 'tempo';
    const escolhido = !form && estado.v2.proj ? ps.find((p) => p.id === estado.v2.proj) : null;
    const lado = form ? `<div class="d3m-c-folha pj2-painel"><div class="v2p v2p-proj">${formProjeto(d)}</div></div>` : escolhido && vista === 'tempo' ? `<div class="d3m-c-folha pj2-painel"><div class="v2p v2p-proj">${paginaProj(escolhido, d)}</div></div>` : ladoPj2(d, ps);
    const erro = estado.erro ? `<p class="pj2-erro" role="alert">Não foi possível atualizar: ${esc(estado.erro)} <button type="button" class="d3v-btn sec s" data-vp-recarregar>Tentar de novo</button></p>` : '';
    if (vista !== 'tempo') {
      const aberto = form ? null : projetoAberto(d, projetosFiltrados(d));
      return `<div class="d3m-c-corpo pj2${form ? ' com-painel' : ' um'}"><section class="d3m-c-folha pj2-folha pj2-cartoes" aria-label="Projetos em cartões">${erro}${semMigracao(d)}<div class="v2p v2p-proj">${barraProjetos(d, ps)}<div class="v2pj-grade${aberto ? '' : ' so-lista'}">${listaProjetos(d)}${aberto ? paginaProj(aberto, d) : ''}</div></div></section>${form ? lado : ''}</div>`;
    }
    const es = abertos.flatMap((p) => etapasDe(p).map((e) => tomEtapaPj(e, h))), conta = (t) => es.filter((x) => x === t).length;
    const prox = abertos.flatMap((p) => etapasDe(p).filter((e) => !e.feita && e.fim && e.fim >= h).map((e) => e.fim)).sort()[0];
    const olho = `<span class="${conta('r') ? 'r' : ''}"><b>${conta('r')}</b> ${conta('r') === 1 ? 'etapa atrasada' : 'etapas atrasadas'}</span><span><b>${conta('b')}</b> em curso</span><span><b>${conta('')}</b> a fazer</span>${prox ? `<span><b>${esc(dm(prox))}</b> a próxima entrega</span>` : ''}`;
    const legenda = [['ok', 'feita'], ['b', 'em curso'], ['r', 'atrasada'], ['', 'a fazer']].map(([t, n]) => `<span><i class="pj2-barra ${t}"></i>${n}</span>`).join('');
    const filtro = estado.v2.filtro === 'concluidos';
    return `<div class="d3m-c-corpo pj2${lado.startsWith('<div') ? ' com-painel' : ''}"><section class="d3m-c-folha pj2-folha" aria-label="Linha do tempo dos projetos"><div class="d3m-c-folha-cab"><b class="d3m-c-h3" role="heading" aria-level="3">${filtro ? plural(ps.length - abertos.length, 'projeto encerrado', 'projetos encerrados') : plural(abertos.length, 'projeto em curso', 'projetos em curso')} <span>· fora do mensal</span></b><span class="pj2-legenda" aria-label="Legenda">${legenda}</span></div>
        ${erro}${semMigracao(d)}${tempoPj2(d, ps)}${ps.length ? `<div class="pj2-pe"><span class="pj2-pe-rot">De olho</span>${olho}</div>` : ''}</section>${lado}</div>`;
  }
  function painelPj2() {
    const d = estado.dados.projetos, ps = d ? projetosVisiveis(d) : [], abertos = ps.filter((p) => p.status !== 'concluido'), vista = estado.v2.vista || 'tempo', v = estado.v2;
    const g = gestao(), abas = ABAS.filter(([k]) => (g || !SO_GESTAO.has(k)) && (!estado.soAbas || estado.soAbas.has(k)));
    // Com outras abas de Pessoas na mesma janela, a seta do título troca de aba; aberta pelo dock (só Projetos), troca de tela.
    const titulo = abas.length > 1 ? `<details class="d3m-c-troca"><summary title="Outras partes de Pessoas"><b class="d3m-c-h" id="vp-titulo" role="heading" aria-level="2">Projetos pontuais</b>${ICJ.baixo}</summary><div class="d3m-c-pop" role="menu" aria-label="Partes do setor de Pessoas">${abas.map(([k, r]) => `<button type="button" role="menuitemradio" aria-checked="${k === estado.aba}" data-vp-aba="${k}">${esc(r)}</button>`).join('')}</div></details>`
      : typeof window.d3mcTrocaHtml === 'function' ? window.d3mcTrocaHtml('Projetos pontuais', 'producao', 'projetos').replace('class="d3m-c-h"', 'class="d3m-c-h" id="vp-titulo"') : '<b class="d3m-c-h" id="vp-titulo" role="heading" aria-level="2">Projetos pontuais</b>';
    const sub = !d ? (estado.erro ? 'não deu para abrir' : 'carregando') : `evento, lançamento e site · ${abertos.length} em curso${vista === 'tempo' ? ' · a linha vermelha é hoje' : ''}`;
    const seg = `<span class="d3m-c-seg" role="radiogroup" aria-label="Como ver os projetos">${[['tempo', 'Linha do tempo'], ['cartoes', 'Cartões']].map(([k, r]) => `<button type="button" role="radio" data-v2pj-vista="${k}" aria-checked="${vista === k}">${r}</button>`).join('')}</span>`;
    const sw = (attrs, on, t) => `<button type="button" role="menuitemradio" aria-checked="${on}" ${attrs}>${t}</button>`, zoom = estado.projZoom || 'semana';
    const filtrado = v.filtro === 'concluidos' || Boolean(v.cliente || v.resp || v.tipo);
    const mais = `<details class="d3m-c-menu"><summary class="d3m-c-ico${filtrado ? ' on' : ''}" aria-label="Filtros dos projetos" title="Filtros">${ICJ.pontos}</summary><div class="d3m-c-pop dir" role="menu" aria-label="Filtros dos projetos">
        <span class="d3m-c-pop-rot">Mostrar</span>${sw('data-v2p-filtro="abertos"', v.filtro !== 'concluidos', `Em andamento <small class="d3m-c-s">${abertos.length}</small>`)}${sw('data-v2p-filtro="concluidos"', v.filtro === 'concluidos', `Concluídos <small class="d3m-c-s">${ps.length - abertos.length}</small>`)}
        <span class="d3m-c-pop-rot">Tipo</span>${sw('data-v2pj-campo="tipo" data-valor=""', !v.tipo, 'Todos')}${Object.entries(TIPOS_PROJETO).filter(([k]) => ps.some((p) => p.tipo === k)).map(([k, r]) => sw(`data-v2pj-campo="tipo" data-valor="${esc(k)}"`, v.tipo === k, esc(r))).join('')}</div></details>`;
    return `<div class="d3m-c-topo"><div class="d3m-c-tit">${titulo}<span class="d3m-c-sub">${esc(sub)}</span></div>${d && ps.length ? seg : ''}
        <label class="d3m-c-busca" title="Buscar projeto">${ICJ.lupa}<input type="search" id="pj2-busca" data-v2p-busca aria-label="Buscar projeto" autocomplete="off" placeholder="Buscar projeto" value="${esc(v.busca)}"></label>${d && ps.length ? mais : ''}
        ${d?.gestao ? `<button type="button" class="d3m-c-btn" data-vp-abrir-form="projeto">${ICJ.mais}Novo projeto</button>` : ''}<button type="button" class="d3m-c-ico" data-vp-fechar aria-label="Fechar" title="Fechar">${ICJ.x}</button></div>
      <p class="vp-aviso pj2-aviso" role="status" aria-live="polite">${esc(estado.aviso)}</p>
      <div class="pj2-tela" aria-busy="${estado.carregando}">${corpoPj2(d)}</div>`;
  }
  // Escolher um projeto: o cartão fica marcado e a página dele abre ao lado. `forcar` (da fala) limpa os filtros.
  function abrirProjeto(id, forcar = false) {
    if (forcar) Object.assign(estado.v2, { filtro: '', busca: '', cliente: '', resp: '', tipo: '', painel: '', vista: 'cartoes' });
    Object.assign(estado.v2, { proj: id, mais: '', vira: Boolean(id) });
    if (estado.form === 'projeto') { estado.form = ''; estado.editar = null; }
    pintar(); estado.v2.vira = false;
    if (id) estado.janela?.querySelector?.('[data-v2pj-pag]')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }
  function marcarEtapa(b) {
    if (b.disabled) return;
    const feita = b.getAttribute('aria-pressed') !== 'true';
    b.classList?.toggle('ok', feita); b.setAttribute?.('aria-pressed', String(feita));
    b.parentElement?.querySelector?.('.v2-risca')?.classList?.toggle('feita', feita);
    gravar({ acao: 'etapa_feita', id: b.dataset.v2pjEtapa, feita }, feita ? 'Etapa feita.' : 'Etapa reaberta.');
  }
  // "Concluir etapa": o botão gira, fica verde e a etapa é riscada; se o servidor recusar, tudo volta.
  async function concluirEtapa(b) {
    const id = b.dataset.v2pjConcluir, caixa = [...(estado.janela?.querySelectorAll?.('[data-v2pj-etapa]') || [])].find((x) => x.dataset.v2pjEtapa === id);
    b.dataset.estado = 'indo';
    try {
      await pedir('POST', {}, { acao: 'etapa_feita', id, feita: true });
      b.dataset.estado = 'feito'; b.textContent = 'Concluída';
      if (caixa) { caixa.classList?.add('ok'); caixa.setAttribute?.('aria-pressed', 'true'); caixa.parentElement?.querySelector?.('.v2-risca')?.classList?.add('feita'); }
      estado.aviso = 'Etapa feita.'; avisar();
      (typeof setTimeout === 'function' ? setTimeout : (f) => f())(() => { if (estado.aba === 'projetos' && estado.raiz) carregar('projetos'); }, 700);
    } catch (e) { delete b.dataset.estado; estado.aviso = e.message; avisar(); }
  }
  // "Nova etapa": abre o mesmo formulário de editar, com uma etapa em branco no fim.
  function novaEtapa(id, d) {
    const p = (d.projetos || []).find((x) => x.id === id); if (!p) return;
    const ultimo = etapasDe(p).map((e) => e.fim).filter(Boolean).sort().pop(), ini = ultimo && ultimo > hoje() ? ultimo : hoje();
    abrirForm('projeto', { ...p, etapas: [...etapasDe(p), { inicio: ini, fim: somarDias(ini, 3) }] });
    const nomes = estado.janela?.querySelectorAll?.('[data-vp-form="projeto"] [name="e_nome"]');
    nomes?.[nomes.length - 1]?.focus?.();
  }

  // ---------- Academy ----------
  function linhaAula(a, i) {
    return `<div class="vp-aula-form"><input type="hidden" name="a_id" value="${esc(a.id || '')}">
      <label><span>Aula ${i + 1}</span><input name="a_titulo" maxlength="200" required value="${esc(a.titulo || '')}"></label>
      <label><span>Tipo</span><select name="a_tipo">${opcoes({ video: 'Vídeo', doc: 'Documento' }, a.tipo || 'video')}</select></label>
      <label><span>Link (https://)</span><input type="url" name="a_link" maxlength="1000" placeholder="https://" value="${esc(a.link || '')}"></label>
      <label><span>Minutos</span><input type="number" name="a_minutos" min="1" max="600" value="${esc(a.minutos || 10)}" inputmode="numeric"></label>
      <button type="button" class="vp-link perigo" data-vp-remover-linha>Remover</button></div>`;
  }
  function formTrilha() {
    const t = estado.editar || { aulas: [] };
    return `<form data-vp-form="trilha" class="vp-cartao vp-form"><input type="hidden" name="id" value="${esc(t.id || '')}">
      <h3 class="vp-titulo">${t.id ? 'Editar trilha' : 'Nova trilha'}</h3>
      <label><span>Nome</span><input name="nome" maxlength="200" required value="${esc(t.nome || '')}"></label>
      <label><span>Descrição</span><textarea name="descricao" maxlength="2000" rows="2">${esc(t.descricao || '')}</textarea></label>
      <div class="vp-etapas" data-vp-aulas>${(t.aulas || []).map(linhaAula).join('')}</div>${sec('Adicionar aula', 'data-vp-nova-aula')}
      <div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Salvar trilha</button></div></form>`;
  }
  const contaAulas = (aulas) => { const docs = (aulas || []).filter((a) => a.tipo === 'doc').length; return { videos: (aulas || []).length - docs, docs }; };
  const aulasTexto = (aulas) => { const { videos, docs } = contaAulas(aulas); return [videos ? plural(videos, 'vídeo', 'vídeos') : '', docs ? plural(docs, 'documento', 'documentos') : ''].filter(Boolean).join(' · ') || 'sem aulas ainda'; };
  const progressoDe = (t) => t.progresso || { pct: 0, concluidas: 0, total: (t.aulas || []).length };
  // As trilhas da tela: as do servidor (a minha primeiro) ou, antes da ativação, o modelo só para ver.
  function trilhasDaTela(d) {
    const lista = [...(d.trilhas || [])].sort((a, b) => Number(b.minha) - Number(a.minha));
    if (lista.length || !d.modelo) return lista;
    return [{ ...d.modelo, id: 'modelo', modelo: true, aulas: d.modelo.aulas.map((a, i) => ({ ...a, id: 'm' + i })) }];
  }
  function trilhasFiltradas(d) {
    const f = estado.v2.filtro || 'ar', t2 = estado.v2.tipo;
    return trilhasDaTela(d).filter((t) => { const pr = progressoDe(t);
      return (f !== 'minhas' || t.minha) && (!t2 || (t2 === 'andamento' ? pr.pct > 0 && pr.pct < 100 : t2 === 'feitas' ? pr.total > 0 && pr.pct >= 100 : pr.pct === 0))
        && bate(t.nome, t.descricao || '', ...(t.aulas || []).map((a) => a.titulo)); });
  }
  function detalheTrilha(t, d) {
    const feitas = new Set((d.feitas || []).map(String)), aulas = t.aulas || [];
    const lista = aulas.map((a, i) => { const ok = feitas.has(String(a.id)), nome = `${i + 1} · ${esc(a.titulo)}`;
      return `<p class="v2p-aula"><button type="button" class="v2p-cx${ok ? ' ok' : ''}" data-v2p-aula="${esc(a.id || '')}" aria-pressed="${ok}" aria-label="${ok ? 'Desmarcar' : 'Marcar como feita'}: ${esc(a.titulo)}"${t.modelo ? ' disabled' : ''}>${CHECK}</button>
        ${a.link ? `<a class="v2p-aula-nome${ok ? ' feita' : ''}" href="${esc(a.link)}" target="_blank" rel="noopener noreferrer" title="Abrir ${a.tipo === 'doc' ? 'o documento' : 'o vídeo'}">${nome}</a>` : `<span class="v2p-aula-nome${ok ? ' feita' : ''}" title="Link a definir">${nome}</span>`}
        <small>${a.tipo === 'doc' ? 'doc' : 'vídeo'} · ${esc(a.minutos)} min${a.link ? '' : ' · sem link'}</small></p>`; }).join('');
    const gestao = d.gestao && !t.modelo ? `<div class="v2p-det-acoes">${botao('Editar trilha', `data-vp-editar-trilha="${esc(t.id)}"`, 's')}
        <details class="vp-det v2p-atribuir"><summary class="v2p-btn s">Atribuir e acompanhar</summary>
        <form data-vp-form="atribuir" class="vp-form vp-inline"><input type="hidden" name="trilha_id" value="${esc(t.id)}"><label><span>Pessoa</span><select name="pessoa_id" required>${pessoasOpcoes(d.pessoas, '', 'Escolha')}</select></label>
        <label><span>Prazo</span><input type="date" name="prazo"></label><button type="submit" class="vp-acao">Atribuir</button></form>
        ${(t.atribuidas || []).length ? `<ul class="vp-simples">${t.atribuidas.map((a) => `<li><b>${esc(a.progresso.pct)}%</b> ${esc(a.nome)}${a.prazo ? ` · até ${br(a.prazo)}` : ''}</li>`).join('')}</ul>` : '<p class="vp-nota">Ninguém com esta trilha ainda.</p>'}</details></div>` : '';
    return `<div class="v2p-det">${t.descricao ? `<p class="v2p-sub">${esc(t.descricao)}</p>` : ''}${aulas.length ? `<div class="v2p-aulas" style="--linhas:${Math.ceil(aulas.length / 2)}">${lista}</div>` : '<p class="v2p-sub">Esta trilha ainda não tem aulas.</p>'}${gestao}</div>`;
  }
  function listaAcademy(d) {
    const todas = trilhasDaTela(d), lista = trilhasFiltradas(d);
    const linhas = lista.map((t) => { const pr = progressoDe(t), at = t.atribuidas || [], fim = at.filter((a) => a.progresso?.pct >= 100).length;
      const doTime = d.gestao && !t.modelo, pct = doTime ? (at.length ? fim / at.length * 100 : 0) : pr.pct;
      const texto = doTime ? (at.length ? `${fim} de ${at.length} ${fim === 1 ? 'terminou' : 'terminaram'}` : 'ninguém atribuído') : `${pr.concluidas} de ${plural(pr.total, 'aula', 'aulas')}`;
      // Coluna "Para" do quadro D3-Academy: a quem a trilha foi atribuída (as iniciais); sem ninguém, "–".
      const para = at.length ? `<span class="d3p-para" title="${esc(at.map((a) => a.nome).join(', '))}">${at.slice(0, 3).map((a) => `<span class="d3p-para-av">${esc(iniciais(a.nome))}</span>`).join('')}${at.length > 3 ? `<small>+${at.length - 3}</small>` : ''}</span>` : '<span class="d3p-para v2p-sub">–</span>';
      const conta = doTime && at.length ? `${fim}/${at.length}` : texto;
      return linhaAbre(t.id, `<b>${esc(t.nome)}</b><br><span class="v2p-sub">${esc(aulasTexto(t.aulas))}${t.minha ? ' · atribuída a você' : t.modelo ? ' · modelo' : ''}</span>`,
        `${para}<div class="v2-barra v2p-barra-lin"><i style="--v:${Math.round(pct)}%;--c:${pct >= 60 ? '#11613A' : '#9A5B00'}"></i></div><span class="v2p-conta" title="${esc(texto)}">${esc(conta)}</span>`, detalheTrilha(t, d), `a trilha ${t.nome}`); }).join('');
    const vazioHtml = `<div class="v2p-lin v2p-lin-fim">${pilula('Sem trilha')}<p class="v2p-sub"><b>Nenhuma trilha ainda.</b>${d.gestao ? ' Monte a primeira com os vídeos e documentos que todo mundo que chega precisa ver.' : ''}</p>${d.gestao ? acao('Montar a primeira trilha', 'data-vp-trilha-modelo') : ''}</div>${d.gestao ? '' : '<p class="vp-nota">Quem monta as trilhas são os donos e o RH: peça a eles a sua.</p>'}`;
    return `<section class="v2p-card v2p-lista d3p-trilhas" data-v2p-lista aria-label="Trilhas">${cabeca(estado.v2.filtro === 'minhas' ? 'Minhas trilhas' : 'Trilhas no ar', String(lista.length))}
      ${linhas ? `<div class="d3p-th d3p-th-tr" aria-hidden="true"><span>Trilha</span><span>Para</span><span>${d.gestao ? 'Terminaram' : 'O seu avanço'}</span></div>` : ''}
      ${linhas || (todas.length ? '<p class="v2p-frase">Nenhuma trilha neste filtro.</p>' : estado.form === 'trilha' ? '' : vazioHtml)}</section>`;
  }
  function htmlAcademy(d) {
    const h = d.hoje || hoje(), todas = trilhasDaTela(d), reais = todas.filter((t) => !t.modelo), feitas = new Set((d.feitas || []).map(String));
    const minha = todas.find((t) => t.minha && progressoDe(t).pct < 100) || todas.find((t) => t.minha), prM = minha ? progressoDe(minha) : null;
    const proxima = minha ? (minha.aulas || []).findIndex((a) => !feitas.has(String(a.id))) : -1, faltam = prM ? prM.total - prM.concluidas : 0;
    const total = contaAulas(todas.flatMap((t) => t.aulas || []));
    // Gestão: quem recebeu trilha e ainda não terminou, da mais urgente (prazo vencido) para a menos.
    const pendentes = d.gestao ? reais.flatMap((t) => (t.atribuidas || []).filter((a) => (a.progresso?.pct || 0) < 100).map((a) => ({ a, t, atraso: a.prazo && a.prazo < h ? entre(a.prazo, h) : 0 })))
      .sort((x, y) => y.atraso - x.atraso || (x.a.progresso?.pct || 0) - (y.a.progresso?.pct || 0)) : [];
    const principal = d.gestao ? [...reais].sort((x, y) => (y.atribuidas || []).length - (x.atribuidas || []).length)[0] : null;
    const atP = principal?.atribuidas || [], fimP = atP.filter((a) => a.progresso?.pct >= 100).length, faltamP = atP.length - fimP;
    let frase, extra = '';
    if (!todas.length) frase = `<b>Nenhuma trilha ainda.</b> ${d.gestao ? 'Monte a primeira com os vídeos e documentos que todo mundo que chega precisa ver.' : 'Quando os donos montarem uma trilha, ela aparece aqui.'}`;
    else if (d.gestao && reais.length) {
      frase = `<b>${plural(reais.length, 'trilha no ar', 'trilhas no ar')}.</b> ${!atP.length ? 'Ninguém recebeu trilha ainda: abra uma e atribua.' : faltamP ? `${plural(faltamP, 'pessoa ainda não terminou', 'pessoas ainda não terminaram')} a ${esc(principal.nome)}.` : `Quem recebeu a ${esc(principal.nome)} já terminou.`}`;
      if (faltamP) extra = botao(faltamP === 1 ? 'Ver quem falta' : `Ver as ${faltamP}`, `data-v2p-abre="${esc(principal.id)}" data-abrir="1"`, 's');
    } else if (minha && faltam) { frase = `<b>${plural(faltam, 'aula falta', 'aulas faltam')}</b> para você terminar a ${esc(minha.nome)}.`; extra = botao('Continuar', `data-v2p-abre="${esc(minha.id)}" data-abrir="1"`, 's'); }
    else frase = `<b>${plural(todas.length, 'trilha no ar', 'trilhas no ar')}.</b> ${minha ? 'Você terminou a sua.' : 'Nenhuma atribuída a você ainda.'}`;
    const minhasAulas = todas.filter((t) => t.minha).map(progressoDe);
    // Direção 3 (quadro D3-Academy): quatro números na gestão; "Aulas feitas" soma as aulas concluídas por quem recebeu
    // trilha (o painel não guarda a data de cada aula feita, então a conta é do time, não do mês).
    const feitasTime = reais.reduce((s, t) => s + (t.atribuidas || []).reduce((x, a) => x + (Number(a.progresso?.concluidas) || 0), 0), 0);
    const aulasTime = reais.reduce((s, t) => s + (t.atribuidas || []).reduce((x, a) => x + (Number(a.progresso?.total) || 0), 0), 0);
    const numeros = tresHtml([
      { rotulo: 'Trilhas no ar', valor: todas.length, sub: todas.length ? `${plural(total.videos, 'vídeo', 'vídeos')} · ${total.docs} ${total.docs === 1 ? 'doc' : 'docs'}` : 'nenhuma' },
      ...(d.gestao ? [{ rotulo: 'Aulas feitas', valor: aulasTime ? feitasTime : '–', de: aulasTime ? ` / ${aulasTime}` : '', barra: aulasTime ? feitasTime / aulasTime * 100 : null, sub: aulasTime ? 'do time' : 'ninguém atribuído' }] : []),
      d.gestao ?{ rotulo: principal && atP.length ? `${principal.nome} feita` : 'Trilha feita', valor: atP.length ? fimP : '–', de: atP.length ? ` / ${atP.length}` : '', barra: atP.length ? fimP / atP.length * 100 : null, sub: atP.length ? '' : 'ninguém atribuído' }
        : (() => { const f = minhasAulas.reduce((s, p) => s + p.concluidas, 0), t = minhasAulas.reduce((s, p) => s + p.total, 0);
          return { rotulo: 'Aulas feitas', valor: minhasAulas.length ? f : '–', de: minhasAulas.length ? ` / ${t}` : '', barra: t ? f / t * 100 : null, sub: minhasAulas.length ? '' : 'sem trilha' }; })(),
      { rotulo: 'A sua trilha', valor: prM ? prM.pct : '–', de: prM ? '%' : '', barra: prM ? prM.pct : null, sub: !minha ? 'nenhuma' : faltam ? `${faltam === 1 ? 'falta 1' : `faltam ${faltam}`} · ${elo('continuar', `data-v2p-abre="${esc(minha.id)}" data-abrir="1"`)}` : 'concluída' },
    ]);
    const meu = (k) => { const pr = todas.filter((t) => { const p = progressoDe(t); return k === 'andamento' ? p.pct > 0 && p.pct < 100 : k === 'feitas' ? p.total > 0 && p.pct >= 100 : p.pct === 0; }); return pr.length; };
    const barra = `<div class="v2p-barra-f">${buscaHtml('Buscar trilha, vídeo ou documento')}${fichasHtml([['ar', 'No ar', todas.length], ['minhas', 'Minhas', todas.filter((t) => t.minha).length]], estado.v2.filtro || 'ar')}
      <button type="button" class="v2p-btn s" data-v2p-filtros aria-pressed="${estado.v2.filtros}">Filtros</button></div>
      ${estado.v2.filtros ? `<div class="v2p-barra-f v2p-barra-mais"><span class="v2p-sub">O seu avanço:</span>${fichasHtml([['andamento', 'Em andamento', meu('andamento')], ['feitas', 'Terminei', meu('feitas')], ['zero', 'Não comecei', meu('zero')]], estado.v2.tipo, 'data-v2p-tipo')}</div>` : ''}`;
    const acaoLinhas = d.gestao ? pendentes.map(({ a, t, atraso }) => { const pr = a.progresso || { pct: 0, concluidas: 0, total: 0 };
      return `<div class="v2p-lin">${atraso ? pilula(`Atrasada há ${plural(atraso, 'dia', 'dias')}`, 'r') : pr.pct ? pilula('Em andamento', 'b') : pilula('Não começou', 'a')}<p><b>${esc(primeiroNome(a.nome))}</b> · ${esc(t.nome)}<br><span class="v2p-sub">${pr.pct ? `parou na aula ${pr.concluidas} de ${pr.total}` : 'ainda não abriu'}${a.prazo ? ` · prazo ${br(a.prazo)}` : ''}</span></p>${botao('Abrir', `data-v2p-abre="${esc(t.id)}" data-abrir="1"`, 's')}</div>`; })
      : todas.filter((t) => t.minha && progressoDe(t).pct < 100).map((t) => { const pr = progressoDe(t);
        return `<div class="v2p-lin">${pilula(pr.pct ? 'Em andamento' : 'Não começou', pr.pct ? 'b' : 'a')}<p><b>${esc(t.nome)}</b><br><span class="v2p-sub">${pr.concluidas} de ${plural(pr.total, 'aula', 'aulas')}</span></p>${botao('Continuar', `data-v2p-abre="${esc(t.id)}" data-abrir="1"`, 's')}</div>`; });
    const aula = proxima >= 0 ? minha.aulas[proxima] : null;
    const suaTrilha = `<section class="v2p-card v2p-sua" aria-label="A sua trilha">${cabeca('A sua trilha', minha ? `${esc(minha.nome)} · ${prM.concluidas} de ${plural(prM.total, 'aula', 'aulas')}` : '')}
      ${!minha ? '<p class="v2p-frase">Nenhuma trilha atribuída a você.</p>' : !aula ? '<p class="v2p-frase">Você terminou esta trilha.</p>'
        // Quadro D3-Academy: a miniatura da aula (com o play e os minutos) ao lado do nome e do Continuar; embaixo, um
        // traço por aula (feita, a da vez, as que faltam).
        : `<div class="v2p-sua-aula"><span class="v2p-mini" aria-hidden="true"><span class="v2p-play"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></span><small>${esc(Number(aula.minutos) || 0)} min</small></span>
          <div class="v2p-sua-txt"><p class="v2p-sub">${aula.tipo === 'doc' ? 'Documento' : 'Vídeo'} ${proxima + 1}</p><b>${esc(aula.titulo)}</b><p class="v2p-sub">${faltam > 1 ? `depois ${faltam - 1 === 1 ? 'falta 1' : `faltam ${faltam - 1}`}` : 'é a última'}</p>
          ${aula.link ? `<a class="v2p-btn s k" href="${esc(aula.link)}" target="_blank" rel="noopener noreferrer">Continuar</a>` : botao('Continuar', `data-v2p-abre="${esc(minha.id)}" data-abrir="1"`, 's k')}</div></div>`}
      ${minha ? `<span class="v2p-tracos" role="img" aria-label="${prM.concluidas} de ${prM.total} aulas">${(minha.aulas || []).map((a, k) => `<i class="${feitas.has(String(a.id)) ? 'ok' : k === proxima ? 'at' : ''}"></i>`).join('')}</span>` : ''}</section>`;
    return `${semMigracao(d)}<div class="v2p v2p-academy">${falaHtml('Treinamento', frase, extra)}${numeros}${barra}${estado.form === 'trilha' ? formTrilha() : ''}
      <div class="v2p-grade v2p-grade-13">
        <div class="v2p-col"><section class="v2p-card" aria-label="Pede ação">${cabeca('Pede ação', acaoLinhas.length ? `${plural(acaoLinhas.length, 'coisa', 'coisas')}, na ordem` : '')}
          ${acaoLinhas.length ? recolhe(acaoLinhas, 'acao', 3).join('') + restoHtml(acaoLinhas.length - 3, 'acao', 'na fila') : '<p class="v2p-frase">Nada pendente nas trilhas.</p>'}</section>${suaTrilha}</div>
        ${listaAcademy(d)}
      </div>
      <p class="v2p-sub v2p-pe">monta: donos e RH</p></div>`;
  }

  // ---------- Recrutamento ----------
  const TOM_ETAPA = ['n', 'a', 'b', 'g'], COR_ETAPA = ['#4A463F', '#9A5B00', '#3B5BA9', '#11613A'];
  const DIAS_RETORNO = 5;
  function contaRecrutamento(d) {
    const h = d.hoje || hoje(), etapas = d.etapas || [], vagas = d.vagas || [], abertasIds = new Set(vagas.filter((v) => v.status === 'aberta').map((v) => v.id));
    const final = (e) => /^(aprovad|contratad|reprovad)/i.test(e || '') || (etapas.length > 1 && e === etapas[etapas.length - 1]);
    const idade = (c) => (c.criado_em ? Math.max(0, entre(c.criado_em, h)) : 0);
    // Sem retorno: em vaga aberta, fora das etapas finais e há mais de 5 dias no funil (o painel guarda a entrada, não a troca de etapa).
    const pendentes = (d.candidatos || []).filter((c) => abertasIds.has(c.vaga_id) && !final(c.etapa) && idade(c) > DIAS_RETORNO).sort((a, b) => idade(b) - idade(a));
    return { h, etapas, vagas, abertasIds, idade, pendentes, pendIds: new Set(pendentes.map((c) => c.id)) };
  }
  const tomEtapa = (e, i) => (/^reprovad/i.test(e) ? 'r' : TOM_ETAPA[i % 4]);
  function moverHtml(c, etapas) {
    return `<label class="v2p-btn s v2p-mover"><span aria-hidden="true">Mover de etapa</span><span class="vp-sr">Mover ${esc(c.nome)} para</span><select data-vp-mover="${esc(c.id)}">${etapas.map((x) => `<option${x === c.etapa ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  }
  function listaRecrutamento(d) {
    const { h, etapas, vagas, pendIds } = contaRecrutamento(d), f = estado.v2.filtro || 'abertas', cands = d.candidatos || [];
    const daVaga = (v) => cands.filter((c) => c.vaga_id === v.id);
    const lista = vagas.filter((v) => (f === 'fechadas' ? v.status !== 'aberta' : v.status === 'aberta') && (f !== 'pendente' || daVaga(v).some((c) => pendIds.has(c.id)))
      && (!estado.vaga || v.id === estado.vaga) && bate(v.titulo, v.cargo || '', ...daVaga(v).map((c) => c.nome)));
    const fechadas = vagas.filter((v) => v.status !== 'aberta').length;
    const linhas = lista.map((v) => { const cs = daVaga(v), comGente = etapas.map((e, i) => [e, i, cs.filter((c) => c.etapa === e)]).filter(([, , l]) => l.length);
      const ha2 = v.aberta_em ? `aberta há ${plural(Math.max(0, entre(v.aberta_em, h)), 'dia', 'dias')}` : '';
      const sub = [v.status === 'aberta' ? ha2 : v.status === 'pausada' ? 'pausada' : `fechada${v.fechada_em ? ' em ' + br(v.fechada_em) : ''}`, v.cargo || ''].filter(Boolean).join(' · ');
      // Ao abrir a vaga, um cartão por etapa com o nome de cada candidato (quadro D3-Recrutamento); o nome abre o candidato.
      const detalhe = `<div class="v2p-det">${comGente.length ? `<div class="v2p-etp">${comGente.map(([e, , l]) => `<div class="v2p-etp-card"><p class="v2p-sub">${esc(e)}${l.some((c) => pendIds.has(c.id)) ? ' · <span class="v2p-ruim">sem retorno</span>' : ''}</p>${l.map((c) => `<button type="button" class="v2p-etp-nome${pendIds.has(c.id) ? ' at' : ''}" data-vp-editar-candidato="${esc(c.id)}" title="${esc(c.nome)}: abrir e mover de etapa" aria-label="${esc(c.nome)}, em ${esc(e)}: abrir">${esc(c.nome)}</button>`).join('')}</div>`).join('')}</div>` : '<p class="v2p-sub">Nenhum candidato nesta vaga ainda.</p>'}
        ${v.descricao ? `<p class="v2p-sub">${esc(v.descricao)}</p>` : ''}
        <div class="v2p-det-acoes">${botao('Novo candidato', `data-vp-abrir-form="candidato" data-vaga="${esc(v.id)}"`, 's')}${botao('Editar vaga', `data-vp-editar-vaga="${esc(v.id)}"`, 's')}</div></div>`;
      // Colunas do quadro: Vaga · candidatos, Aberta (dias), Conduz e Etapas. A vaga não guarda quem conduz: "–".
      const dias = v.aberta_em ? Math.max(0, entre(v.aberta_em, h)) : null;
      const aberta = v.status === 'aberta' ? (dias == null ? '–' : plural(dias, 'dia', 'dias')) : v.status === 'pausada' ? 'pausada' : 'fechada';
      return linhaAbre(v.id, `<b>${esc(v.titulo)}</b> <span class="v2p-sub">· ${cs.length}</span>${v.cargo ? `<span class="vp-sr"> · ${esc(v.cargo)}</span>` : ''}<span class="vp-sr"> · ${esc(sub)}</span>`,
        `<span class="d3p-vg-aberta${dias != null && dias > 30 && v.status === 'aberta' ? ' r' : ''}" title="${esc(sub)}">${esc(aberta)}</span><span class="d3p-vg-conduz v2p-sub" title="A vaga não registra quem conduz">–</span><span class="v2p-pills">${comGente.map(([e, i, l]) => pilula(`${e} ${l.length}`, tomEtapa(e, i))).join('')}</span>`, detalhe, `a vaga ${v.titulo}`); }).join('');
    const titulo = f === 'fechadas' ? 'Vagas fechadas' : f === 'pendente' ? 'Com retorno pendente' : 'Vagas abertas';
    const semVaga = `<div class="v2p-lin v2p-lin-fim">${pilula('Sem vaga')}<p class="v2p-sub"><b>Nenhuma vaga aberta.</b></p>${estado.form === 'vaga' ? '' : botao('Nova vaga', 'data-vp-abrir-form="vaga"', 's')}</div>`;
    return `<section class="v2p-card v2p-lista d3p-vagas" data-v2p-lista aria-label="${titulo}">${cabeca(titulo, String(lista.length))}
      ${linhas ? '<div class="d3p-th d3p-th-vg" aria-hidden="true"><span>Vaga</span><span>Aberta</span><span>Conduz</span><span>Etapas</span></div>' : ''}
      ${linhas || (vagas.some((v) => v.status === 'aberta') || f === 'fechadas' ? `<p class="v2p-frase">${f === 'fechadas' ? 'Nenhuma vaga fechada.' : 'Nenhuma vaga neste filtro.'}</p>` : '')}
      ${f !== 'fechadas' && fechadas ? `<p class="v2p-sub v2p-resto">+ ${plural(fechadas, 'vaga fechada recolhida', 'vagas fechadas recolhidas')} · ${elo('mostrar', 'data-v2p-filtro="fechadas"')}</p>` : ''}
      ${vagas.some((v) => v.status === 'aberta') ? '' : semVaga}</section>`;
  }
  function htmlRecrutamento(d) {
    if (d.proibido) return vazio('Recrutamento é dos donos', 'Esta aba é só para os donos e quem administra.');
    const ind = d.indicadores || {}, R = contaRecrutamento(d), { h, etapas, vagas, pendentes } = R, todos = d.candidatos || [];
    const abertas = vagas.filter((v) => v.status === 'aberta'), fechadas = vagas.length - abertas.length, nomeVaga = Object.fromEntries(vagas.map((v) => [v.id, v.titulo]));
    const nCand = (id) => todos.filter((c) => c.vaga_id === id).length, noFunil = todos.filter((c) => R.abertasIds.has(c.vaga_id) && (!estado.vaga || c.vaga_id === estado.vaga));
    const anual = estado.periodo === 'anual', ref = estado.ref || h.slice(0, 7), corte = anual ? ref.slice(0, 4) : ref;
    const entraram = todos.filter((c) => diaIso(c.criado_em).startsWith(corte)).length;
    const antiga = abertas.map((v) => v.aberta_em).filter(Boolean).sort()[0];
    const frase = !vagas.length ? '<b>Nenhuma vaga aberta.</b> Abra a primeira para começar a receber candidatos no funil.'
      : `<b>${plural(ind.abertas ?? abertas.length, 'vaga aberta', 'vagas abertas')}, ${plural(ind.candidatos ?? todos.length, 'candidato', 'candidatos')}.</b> ${pendentes.length ? `${plural(pendentes.length, 'espera', 'esperam')} retorno há mais de ${DIAS_RETORNO} dias${pendentes[0] ? `, a começar por ${esc(primeiroNome(pendentes[0].nome))} (${esc(nomeVaga[pendentes[0].vaga_id] || '')})` : ''}.` : 'Ninguém parado no funil há mais de 5 dias.'}`;
    const tm = ind.tempoMedio || {}, vs = versus(ind.vs, { menorMelhor: true, unidade: ' dias' }).replace(/<(\/?)small/g, '<$1span');
    const numeros = tresHtml([
      { rotulo: 'Vagas abertas', valor: ind.abertas ?? abertas.length, sub: antiga ? `mais antiga · ${plural(Math.max(0, entre(antiga, h)), 'dia', 'dias')}` : fechadas ? `${plural(fechadas, 'fechada', 'fechadas')}` : 'nenhuma' },
      { rotulo: 'Candidatos', valor: ind.candidatos ?? todos.length, sub: `+${entraram} no ${anual ? 'ano' : 'mês'}` },
      { rotulo: 'Tempo até contratar', valor: tm.dias == null ? '–' : tm.dias, de: tm.dias == null ? '' : (tm.dias === 1 ? ' dia' : ' dias'), sub: `${tm.contratacoes ? plural(tm.contratacoes, 'contratação', 'contratações') : 'sem contratação'}${tm.dias == null ? '' : ' · ' + vs}` },
    ]);
    const f = estado.v2.filtro || 'abertas';
    let html = `${semMigracao(d)}<div class="v2p v2p-recrutamento">${falaHtml('Recursos Humanos', frase, pendentes.length ? botao(pendentes.length === 1 ? 'Ver quem espera' : `Ver os ${pendentes.length}`, 'data-v2p-filtro="pendente"', 's') : '')}${numeros}
      <div class="v2p-barra-f">${buscaHtml('Buscar vaga ou candidato')}${fichasHtml([['abertas', 'Abertas', abertas.length], ['pendente', 'Retorno pendente', pendentes.length], ['fechadas', 'Fechadas', fechadas]], f)}
        <button type="button" class="v2p-btn s" data-v2p-filtros aria-pressed="${estado.v2.filtros || Boolean(estado.vaga)}">Filtros</button>${botao('Etapas', 'data-vp-abrir-form="etapas"', 's')}${seletorPeriodo()}</div>
      ${(estado.v2.filtros || estado.vaga) && vagas.length ? `<div class="v2p-barra-f v2p-barra-mais">${escolha({ rotulo: 'Vaga', valor: estado.vaga || '', vazio: 'Todas', campo: 'data-vp-vaga', opcoes: vagas.map((v) => ({ valor: v.id, nome: v.titulo + (v.status !== 'aberta' ? ` (${v.status})` : ''), n: nCand(v.id) })) })}</div>` : ''}`;
    if (estado.form === 'vaga') {
      const v = estado.editar || {};
      html += `<form data-vp-form="vaga" class="vp-cartao vp-form"><input type="hidden" name="id" value="${esc(v.id || '')}"><h3 class="vp-titulo">${v.id ? 'Editar vaga' : 'Nova vaga'}</h3><div class="vp-grade">
        <label><span>Título</span><input name="titulo" maxlength="200" required value="${esc(v.titulo || '')}"></label><label><span>Cargo</span><input name="cargo" maxlength="100" value="${esc(v.cargo || '')}"></label>
        <label><span>Status</span><select name="status">${opcoes({ aberta: 'Aberta', pausada: 'Pausada', fechada: 'Fechada' }, v.status || 'aberta')}</select></label></div>
        <label><span>Descrição</span><textarea name="descricao" rows="2" maxlength="2000">${esc(v.descricao || '')}</textarea></label>
        <div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Salvar vaga</button></div></form>`;
    }
    if (estado.form === 'candidato') {
      const c = estado.editar || {};
      html += `<form data-vp-form="candidato" class="vp-cartao vp-form"><input type="hidden" name="id" value="${esc(c.id || '')}"><h3 class="vp-titulo">${c.id ? 'Candidato' : 'Novo candidato'}</h3><div class="vp-grade">
        <label><span>Nome</span><input name="nome" maxlength="200" required value="${esc(c.nome || '')}"></label><label><span>Contato</span><input name="contato" maxlength="200" value="${esc(c.contato || '')}"></label>
        <label><span>Vaga</span><select name="vaga_id" required>${vagas.map((v) => `<option value="${esc(v.id)}"${v.id === (c.vaga_id || estado.vaga) ? ' selected' : ''}>${esc(v.titulo)}</option>`).join('')}</select></label>
        <label><span>Etapa</span><select name="etapa">${etapas.map((e) => `<option${e === (c.etapa || etapas[0]) ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select></label></div>
        <label><span>Observação</span><textarea name="observacao" rows="2" maxlength="2000">${esc(c.observacao || '')}</textarea></label>
        ${c.id ? `<p class="vp-nota">No funil desde ${br(diaIso(c.criado_em))}${c.contratado_em ? ` · contratado em ${br(diaIso(c.contratado_em))}` : ''}.</p>` : ''}
        <div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Salvar candidato</button></div></form>`;
    }
    if (estado.form === 'etapas') html += `<form data-vp-form="etapas" class="vp-cartao vp-form"><label><span>Etapas do funil (uma por linha, na ordem)</span><textarea name="etapas" rows="5">${esc(etapas.join('\n'))}</textarea></label>
      <p class="vp-nota">A etapa chamada Aprovado (ou Contratado) conta como contratação; a última é a de saída.</p><div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Salvar etapas</button></div></form>`;
    const maior = Math.max(1, ...etapas.map((e) => noFunil.filter((c) => c.etapa === e).length));
    const acaoLinhas = pendentes.map((c) => `<div class="v2p-lin">${pilula(plural(R.idade(c), 'dia', 'dias'), R.idade(c) > DIAS_RETORNO + 2 ? 'r' : 'a')}<p><b>${esc(c.nome)}</b> · ${esc(nomeVaga[c.vaga_id] || '')}<br><span class="v2p-sub">em ${esc(c.etapa)} · no funil desde ${br(diaIso(c.criado_em))}</span></p>${moverHtml(c, etapas)}</div>`);
    return html + `<div class="v2p-grade v2p-grade-125">
        <div class="v2p-col"><section class="v2p-card" aria-label="Pede ação">${cabeca('Pede ação', pendentes.length ? `${plural(pendentes.length, 'coisa', 'coisas')}, na ordem` : '')}
            ${acaoLinhas.length ? recolhe(acaoLinhas, 'acao', 3).join('') + restoHtml(acaoLinhas.length - 3, 'acao', 'esperando retorno') : '<p class="v2p-frase">Ninguém esperando retorno.</p>'}</section>
          <section class="v2p-card v2p-funil" aria-label="Funil">${cabeca(`Funil de ${MESES_RH[Number(h.slice(5, 7)) - 1]}`, `${plural(noFunil.length, 'candidato', 'candidatos')} ${estado.vaga ? 'nesta vaga' : abertas.length === 1 ? 'na vaga aberta' : `nas ${abertas.length} vagas`}`)}
            ${noFunil.length ? '' : '<p class="v2p-frase">Nenhum candidato no funil.</p>'}${etapas.map((e, i) => { const n = noFunil.filter((c) => c.etapa === e).length; return !n ? '' : `<div class="v2p-fun"><span>${esc(e)}</span><div class="v2-barra"><i style="--v:${Math.round(n / maior * 100)}%;--c:${/^reprovad/i.test(e) ? '#B42318' : /^(aprovad|contratad|proposta)/i.test(e) ? '#11613A' : '#1F1D1A'}"></i></div><b>${n}</b></div>`; }).join('')}</section></div>
        ${listaRecrutamento(d)}
      </div></div>`;
  }

  // ---------- Documentos ----------
  const SELO_DOC = { vencido: (x) => [`Venceu em ${br(x.renovacao)}`, 'r'], renovar: (x) => [`Vence em ${br(x.renovacao)}`, 'a'], em_dia: (x) => [`Em dia até ${br(x.renovacao)}`, 'g'], sem_renovacao: () => ['Sem validade', 'n'], encerrado: () => ['Encerrado', 'n'] };
  const seloDoc = (x) => pilula(...(SELO_DOC[x.situacao] || SELO_DOC.sem_renovacao)(x));
  function listaDocumentos(d) {
    const f = estado.v2.filtro || 'todos', t2 = estado.v2.tipo, docs = d.documentos || [];
    const passa = (x) => (t2 === 'encerrado' ? x.situacao === 'encerrado' : x.situacao !== 'encerrado' && (!t2 || x.tipo === t2))
      && (f === 'todos' || (f === 'renovar' ? x.situacao === 'renovar' : f === 'vencidos' ? x.situacao === 'vencido' : x.situacao === 'sem_renovacao'))
      && bate(x.titulo, x.pessoa_nome || '', (d.tipos || {})[x.tipo] || '');
    const por = new Map();
    for (const x of docs.filter(passa)) { const k = String(x.pessoa_id ?? x.pessoa_nome); if (!por.has(k)) por.set(k, { id: k, nome: x.pessoa_nome || 'Sem nome', docs: [] }); por.get(k).docs.push(x); }
    const peso = (g) => (g.docs.some((x) => x.situacao === 'vencido') ? 0 : g.docs.some((x) => x.situacao === 'renovar') ? 1 : 2);
    const primeira = (g) => g.docs.filter((x) => ['vencido', 'renovar'].includes(x.situacao)).map((x) => x.renovacao).sort()[0] || '';
    const grupos = [...por.values()].sort((a, b) => peso(a) - peso(b) || primeira(a).localeCompare(primeira(b)) || a.nome.localeCompare(b.nome, 'pt-BR'));
    // Com alguém pedindo atenção, quem está com tudo em dia fica recolhido (a um clique).
    const recolher = f === 'todos' && !t2 && !estado.v2.busca.trim() && !estado.v2.mostrar.emDia && grupos.some((g) => peso(g) < 2);
    const visiveis = recolher ? grupos.filter((g) => peso(g) < 2) : grupos, emDia = grupos.length - visiveis.length;
    const linhas = visiveis.map((g) => { const v = g.docs.filter((x) => x.situacao === 'vencido'), r = g.docs.filter((x) => x.situacao === 'renovar');
      const selo = v.length ? pilula(v.length === 1 ? `1 venceu em ${br(v[0].renovacao)}` : `${v.length} vencidos`, 'r') : r.length ? pilula(r.length === 1 ? `1 vence em ${br(r[0].renovacao)}` : `${r.length} a vencer`, 'a') : pilula('Em dia', 'g');
      const detalhe = `<div class="v2p-docs">${g.docs.map((x) => `<p class="v2p-doc"><span class="v2p-doc-nome" title="${esc([(d.tipos || {})[x.tipo] || x.tipo || '', x.inicio ? `desde ${br(x.inicio)}` : ''].filter(Boolean).join(' · '))}">${esc(x.titulo)}</span>${seloDoc(x)}
        ${x.link ? `<a class="v2p-link" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">Abrir</a>` : ''}${elo('Editar', `data-vp-editar-documento="${esc(x.id)}"`)}</p>`).join('')}</div>`;
      return linhaAbre(g.id, `${av(g.nome)}<span><b>${esc(primeiroNome(g.nome))}</b><span class="vp-sr"> · ${esc(g.docs.map((x) => x.titulo).join(', '))}</span></span>`, `<span class="d3p-col-docs">${g.docs.length}</span><span class="d3p-col-sit">${selo}</span>`, detalhe, `os documentos de ${g.nome}`); }).join('');
    return `<section class="v2p-card v2p-lista" data-v2p-lista aria-label="Por colaborador">${cabeca('Por colaborador', String(visiveis.length))}
      ${linhas ? '<div class="d3p-th d3p-th-docs" aria-hidden="true"><span>Pessoa</span><span>Docs</span><span>Situação</span></div>' : ''}
      ${linhas || `<p class="v2p-frase">${docs.length ? 'Nenhum documento neste filtro.' : 'Nenhum documento cadastrado.'}</p>`}
      ${emDia ? `<p class="v2p-sub v2p-resto">+ ${plural(emDia, 'colaborador com tudo em dia recolhido', 'colaboradores com tudo em dia recolhidos')} · ${elo('mostrar', 'data-v2p-mostrar="emDia"')}</p>` : ''}</section>`;
  }
  function htmlDocumentos(d) {
    if (d.proibido) return vazio('Documentos são dos donos', 'Esta aba é só para os donos e quem administra.');
    const h = d.hoje || hoje(), docs = d.documentos || [], ativos = docs.filter((x) => x.situacao !== 'encerrado'), dias = d.avisoDias || 30;
    const venc = ativos.filter((x) => x.situacao === 'vencido').sort((a, b) => a.renovacao.localeCompare(b.renovacao)), renovar = ativos.filter((x) => x.situacao === 'renovar').sort((a, b) => a.renovacao.localeCompare(b.renovacao));
    const semVal = ativos.filter((x) => x.situacao === 'sem_renovacao').length, emDia = ativos.length - venc.length - renovar.length, pedem = [...venc, ...renovar];
    const gente = new Set(ativos.map((x) => String(x.pessoa_id ?? x.pessoa_nome))).size, encerrados = docs.length - ativos.length;
    const frase = !docs.length ? '<b>Nenhum documento cadastrado.</b> Registre contratos e documentos da equipe para ser avisado antes de vencer.'
      : pedem.length ? `<b>${[venc.length ? plural(venc.length, 'documento venceu', 'documentos venceram') : '', renovar.length ? `${plural(renovar.length, 'vence', 'vencem')} em até ${dias} dias` : ''].filter(Boolean).join(' e ')}.</b> ${emDia === 1 ? 'O outro documento do time está em dia.' : emDia ? `Os outros ${emDia} documentos do time estão em dia.` : ''}`
        : `<b>Nenhuma renovação nos próximos dias.</b> ${plural(ativos.length, 'documento do time está', 'documentos do time estão')} em dia.`;
    const tipos = Object.entries(d.tipos || {}).map(([k, nome]) => [k, nome, ativos.filter((x) => x.tipo === k).length]).filter(([, , n]) => n);
    const numeros = tresHtml([
      { rotulo: 'Documentos do time', valor: ativos.length, de: ` · ${emDia} em dia`, barra: ativos.length ? emDia / ativos.length * 100 : 0, sub: plural(gente, 'pessoa', 'pessoas') },
      { rotulo: `Vencem em ${dias} dias`, valor: renovar.length, tom: renovar.length ? 'atencao' : '', sub: renovar.length ? `1º em ${plural(Math.max(0, entre(h, renovar[0].renovacao)), 'dia', 'dias')}` : 'nenhum' },
      { rotulo: 'Vencidos', valor: venc.length, tom: venc.length ? 'ruim' : '', sub: venc.length ? `<span class="v2p-ruim">há ${plural(Math.max(1, entre(venc[0].renovacao, h)), 'dia', 'dias')}</span>` : 'nenhum' },
    ]);
    // Vencimentos (Direção 3): a linha do tempo de 15 dias atrás até o aviso, com um ponto por renovação e o "hoje".
    const ini = somarDias(h, -15), fimT = somarDias(h, Math.max(dias, 30)), span = Math.max(1, entre(ini, fimT));
    const posT = (iso) => Math.max(0, Math.min(100, entre(ini, iso) / span * 100));
    const naLinha = pedem.filter((x) => x.renovacao >= ini && x.renovacao <= fimT).slice(0, 8);
    const vencimentos = `<section class="v2p-card d3p-venc" aria-label="Vencimentos">${cabeca('Vencimentos', `aviso ${dias} dias antes`)}
      <div class="d3p-tl" role="list"><span class="d3p-tl-hoje" style="left:${posT(h).toFixed(1)}%"><b>hoje</b></span>${naLinha.map((x) => `<span class="d3p-tl-pt ${x.situacao === 'vencido' ? 'r' : 'a'}" role="listitem" style="left:${posT(x.renovacao).toFixed(1)}%" title="${esc(x.titulo)}"><i></i><small>${esc(iniciais(x.pessoa_nome))} · ${br(x.renovacao)}</small></span>`).join('')}</div>
      <p class="d3p-tl-eixo" aria-hidden="true"><span>${br(ini)}</span><span>${br(somarDias(ini, Math.round(span / 3)))}</span><span>${br(somarDias(ini, Math.round(span * 2 / 3)))}</span><span>${br(fimT)}</span></p>
      ${tipos.length ? `<p class="d3p-tipos"><span class="v2p-sub">Tipos</span>${tipos.map(([k, nome, n]) => `<button type="button" class="v2p-chip" data-v2p-tipo="${esc(k)}" aria-pressed="${estado.v2.tipo === k}">${esc(nome)} <b>${n}</b></button>`).join('')}</p>` : ''}</section>`;
    const barra = `<div class="v2p-barra-f">${buscaHtml('Buscar colaborador ou documento')}${fichasHtml([['todos', 'Todos', ativos.length], ['renovar', 'A vencer', renovar.length], ['vencidos', 'Vencidos', venc.length], ['sem', 'Sem validade', semVal]], estado.v2.filtro || 'todos')}
      <button type="button" class="v2p-btn s" data-v2p-filtros aria-pressed="${estado.v2.filtros}">Filtros</button></div>
      ${estado.v2.filtros ? `<div class="v2p-barra-f v2p-barra-mais"><span class="v2p-sub">Tipo:</span>${fichasHtml([...tipos, ...(encerrados ? [['encerrado', 'Encerrados', encerrados]] : [])], estado.v2.tipo, 'data-v2p-tipo')}</div>` : ''}`;
    let form = '';
    if (estado.form === 'documento') {
      const x = estado.editar || {};
      form = `<form data-vp-form="documento" class="vp-cartao vp-form"><input type="hidden" name="id" value="${esc(x.id || '')}"><h3 class="vp-titulo">${x.id ? 'Editar documento' : 'Novo documento'}</h3><div class="vp-grade">
        <label><span>Colaborador</span><select name="pessoa_id" required>${pessoasOpcoes(d.pessoas, x.pessoa_id, 'Escolha')}</select></label>
        <label><span>Tipo</span><select name="tipo">${opcoes(d.tipos || {}, x.tipo || 'contrato')}</select></label>
        <label><span>Título</span><input name="titulo" maxlength="200" required value="${esc(x.titulo || '')}"></label>
        <label><span>Status</span><select name="status">${opcoes({ ativo: 'Ativo', encerrado: 'Encerrado' }, x.status || 'ativo')}</select></label>
        <label><span>Início</span><input type="date" name="inicio" value="${esc(x.inicio || '')}"></label><label><span>Renovação</span><input type="date" name="renovacao" value="${esc(x.renovacao || '')}"></label></div>
        <label><span>Link do arquivo (https://)</span><input type="url" name="link" maxlength="1000" value="${esc(x.link || '')}"></label>
        <label><span>Observação</span><textarea name="observacao" rows="2" maxlength="2000">${esc(x.observacao || '')}</textarea></label>
        <div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Salvar documento</button></div></form>`;
    }
    const renovarBtn = (x) => botao('Renovar', `data-vp-editar-documento="${esc(x.id)}" data-foco="renovacao"`, 's');
    const acaoLinhas = pedem.map((x, i) => { const n = x.situacao === 'vencido' ? Math.max(1, entre(x.renovacao, h)) : Math.max(0, entre(h, x.renovacao));
      const selo = x.situacao === 'vencido' ? pilula(`Venceu há ${plural(n, 'dia', 'dias')}`, 'r') : pilula(n ? `Vence em ${plural(n, 'dia', 'dias')}` : 'Vence hoje', 'a');
      return i === 0 && x.situacao === 'vencido' ? `<div class="v2p-lin dest"><p>${selo}<br><b>${esc(x.titulo)}</b><br><span class="v2p-sub">${esc(primeiroNome(x.pessoa_nome))} · venceu em ${br(x.renovacao)}</span></p>${renovarBtn(x)}</div>`
        : `<div class="v2p-lin">${selo}<p><b>${esc(x.titulo)}</b> · ${esc(primeiroNome(x.pessoa_nome))}</p>${renovarBtn(x)}</div>`; });
    return `${semMigracao(d)}<div class="v2p v2p-documentos">${falaHtml('Recursos Humanos', frase, pedem.length ? botao(pedem.length === 1 ? 'Ver o documento' : `Ver os ${pedem.length}`, 'data-v2p-mostrar="acao"', 's') : '')}${numeros}${barra}${form}
      <div class="v2p-grade v2p-grade-115">
        <div class="v2p-col"><section class="v2p-card v2p-acao" aria-label="Pede ação">${cabeca('Pede ação', pedem.length ? plural(pedem.length, 'renovação', 'renovações') : '')}
          ${acaoLinhas.length ? recolhe(acaoLinhas, 'acao', 4).join('') + restoHtml(acaoLinhas.length - 4, 'acao', 'para renovar') : docs.length ? '<p class="v2p-frase">Nenhuma renovação nos próximos dias.</p>' : ''}
          ${docs.length ? '' : `<div class="v2p-lin v2p-lin-fim">${pilula('Sem documento')}<p class="v2p-sub"><b>Nenhum documento cadastrado.</b></p>${estado.form === 'documento' ? '' : botao('Novo documento', 'data-vp-abrir-form="documento"', 's')}</div>`}</section>
        ${docs.length ? vencimentos : ''}</div>
        ${listaDocumentos(d)}
      </div></div>`;
  }

  // ---------- desenho ----------
  const DESENHO = { produtividade: htmlProdutividade, rh: htmlRh, projetos: htmlProjetos, academy: htmlAcademy, recrutamento: htmlRecrutamento, documentos: htmlDocumentos };
  const LISTA_V2 = { produtividade: listaMesE, rh: listaPedidosE, academy: listaTrilhasE, recrutamento: listaVagasE, documentos: listaDocsE, projetos: listaProjetos };
  // ---------- V2 · grupo E (pranchas V2-M-RH-*, V2-M-Academy, aprovadas pelo Paulo em 16/11/2026) ----------
  // O esqueleto novo das telas do RH: a janela de vidro fumê, o título no vidro (com a seta que troca de tela do setor),
  // a coluna de trabalho em folhas claras e a coluna de consulta de 316 direto no vidro. As peças .d3m-e-* são as da
  // casca do grupo (padrao-v2/zm-e-casca.css); as locais desta janela ficam em padrao-v2/zm-e-pessoas.css. Cada tela
  // devolve { sub, acoes, main, lado }; as funções, os data-* e os formulários de antes seguem os mesmos.
  const E = new Set(['produtividade', 'rh', 'recrutamento', 'documentos', 'academy']);
  const IC_E = { lupa: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>', ajuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', mais: '<path d="M12 5v14M5 12h14"/>',
    depois: '<path d="M9 6l6 6-6 6"/>', antes: '<path d="M15 6l-6 6 6 6"/>', baixo: '<path d="M6 9l6 6 6-6"/>', alta: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>', certo: '<path d="M5 12l4 4 10-10"/>', fora: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>' };
  const icE = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC_E[n] || ''}</svg>`;
  // Estado de uma área (vazio, erro, carregando): a peça do grupo (d3mEEstado, vybe-core.js); sem ela (testes), o mesmo texto.
  const estadoE = (o) => (typeof d3mEEstado === 'function' ? d3mEEstado(o)
    : `<div class="d3m-e-estado d3m-e-estado-${o.tipo === 'erro' ? 'erro' : 'vazio'}${o.grande ? ' grande' : ''}" role="status">${o.titulo ? `<b>${esc(o.titulo)}</b>` : ''}${o.texto ? `<span>${esc(o.texto)}</span>` : ''}${o.acao || ''}</div>`);
  const btnEstadoE = (rotulo, attrs, sec = false) => `<button type="button" class="d3m-e-estado-btn${sec ? ' sec' : ''}" ${attrs}>${esc(rotulo)}</button>`;
  // A folha clara: cabeça de 44 (título, apoio e o que vai à direita), o corpo e, se houver, o pé.
  const folhaE = ({ titulo, apoio = '', dir = '', corpo = '', pe = '', cls = '', rotulo = '', attrs = '' }) => `<section class="d3m-e-folha${cls ? ' ' + cls : ''}" aria-label="${esc(rotulo || titulo)}"${attrs ? ' ' + attrs : ''}>`
    + `<div class="d3m-e-cab"><b>${esc(titulo)}${apoio ? ` <span>· ${esc(apoio)}</span>` : ''}</b>${dir ? `<span class="d3m-e-cab-dir">${dir}</span>` : ''}</div>${corpo}${pe ? `<div class="d3m-e-pe">${pe}</div>` : ''}</section>`;
  // A consulta no vidro: um bloco com título (e o apoio à direita) e as linhas de 36 que levam a outro lugar.
  const consE = (titulo, corpo, apoio = '') => `<div class="d3m-cons"><div class="d3m-cons-cab"><b>${esc(titulo)}</b>${apoio ? `<span>${esc(apoio)}</span>` : ''}</div>${corpo}</div>`;
  const vlinE = (nome, texto, attrs) => `<button type="button" class="d3m-vlin" ${attrs}><span><b>${esc(nome)}</b>${texto ? ` · ${esc(texto)}` : ''}</span>${icE('depois')}</button>`;
  const txtE = (t) => `<p class="d3m-e-lado-txt">${t}</p>`;
  // Leva a outra tela pelo próprio menu lateral (o mesmo clique de quem usa o menu).
  function irPeloMenu(id) {
    const item = document.querySelector?.(`.vv-trilho [data-trilho="${id}"], .vv-trilho [data-submodulo="${id}"]`);
    if (item) { fechar(); item.click(); }
  }
  const NOME_E = { produtividade: 'Produtividade', rh: 'Pedidos e calendário', recrutamento: 'Recrutamento', documentos: 'Documentos', academy: 'Academy' };
  function htmlPainelE() {
    const a = estado.aba, d = estado.dados[a], g = gestao();
    const abas = ABAS.filter(([k]) => (g || !SO_GESTAO.has(k)) && (!estado.soAbas || estado.soAbas.has(k)));
    // As abas de antes seguem no DOM para o teclado e os leitores; trocar de tela é a seta do título (o submenu do setor).
    const abasHtml = `<div class="vp-abas" role="tablist" aria-label="Partes do setor de Pessoas" hidden>${abas.map(([k, r]) => `<button type="button" role="tab" id="vp-aba-${k}" aria-controls="vp-corpo" aria-selected="${k === a}" data-vp-aba="${k}" tabindex="-1">${esc(r)}</button>`).join('')}</div>`;
    let p = null;
    if (d && !d.proibido) p = DESENHO_E[a](d);
    // A Academy não é do RH: a linha de apoio dela é só a dela (prancha V2-M-Academy).
    const sub = a === 'academy' ? p?.sub || 'trilhas de treinamento da Vybe' : `Recursos Humanos${p?.sub ? ` · ${p.sub}` : ''}`;
    const ajuda = `<details class="d3m-e-troca d3m-e-ajuda"><summary class="d3m-e-ico" aria-label="Como funciona" title="Como funciona">${icE('ajuda')}</summary><div class="d3m-e-pop d3m-e-ajuda-pop" role="note" aria-label="Como funciona"><b class="d3m-e-ajuda-t">Como funciona</b><p class="d3m-e-ajuda-p">${esc(AJUDA[a])}</p></div></details>`;
    const fechar = `<button type="button" class="d3m-e-ico" data-vp-fechar aria-label="Fechar" title="Fechar">${icE('x')}</button>`;
    const h = `<span class="d3m-e-h" id="vp-titulo" role="heading" aria-level="2">${esc(NOME_E[a])}</span>`;
    const setor = a === 'academy' ? '' : 'pessoas';
    const tit = setor ? `<details class="d3m-e-troca" ontoggle="if(this.open&&typeof d3mETroca==='function')d3mETroca(this,'${setor}','${a}')"><summary title="Trocar de tela">${h}${icE('baixo')}</summary><div class="d3m-e-pop" role="group" aria-label="Outras telas"></div></details>` : h;
    const topo = `<div class="d3m-e-topo"><div class="d3m-e-tit">${tit}<span class="d3m-e-sub">${esc(sub)}</span></div><div class="d3m-e-acoes">${p?.acoes || ''}${ajuda}${p?.acao || ''}${fechar}</div></div>`;
    const corpo = p ? `${p.main}${p.lado ? `<aside class="d3m-lado" aria-label="Consulta">${p.lado}</aside>` : ''}`
      : `<div class="d3m-e-main"><section class="d3m-e-folha cresce" aria-label="${esc(NOME_E[a])}">${d?.proibido ? estadoE({ tipo: 'vazio', grande: true, titulo: 'Só para os donos e quem administra', texto: 'Esta parte do RH não abre para você.' })
        : estado.erro ? estadoE({ tipo: 'erro', grande: true, titulo: 'Não deu para abrir agora', texto: estado.erro, acao: btnEstadoE('Tentar de novo', 'data-vp-recarregar', true) })
          : estadoE({ tipo: 'carregando', forma: 'lista', linhas: 6, titulo: `Carregando ${NOME_E[a]}` })}</section></div>`;
    const erroTopo = p && estado.erro ? `<p class="d3m-e-pes-erro" role="alert">Não foi possível atualizar: ${esc(estado.erro)} <button type="button" class="d3m-e-elo" data-vp-recarregar>Tentar de novo</button></p>` : '';
    return `<div class="d3m-e-tela d3m-e-pes d3m-e-pes-${a}">${topo}${abasHtml}${erroTopo}
      <p class="vp-aviso d3m-e-pes-aviso" role="status" aria-live="polite">${esc(estado.aviso)}</p>
      <div class="vp-corpo d3m-e-corpo${p && !p.lado ? ' um' : ''}" id="vp-corpo" role="tabpanel" aria-labelledby="vp-aba-${a}" aria-busy="${estado.carregando}">${corpo}</div></div>`;
  }
  const mesNomeE = (ym) => MESES_RH[Number(String(ym).slice(5, 7)) - 1] || 'mês';
  // ‹ novembro de 2026 › dentro da cabeça da folha: as mesmas setas de antes (data-vp-mes-ir), sem passar do mês de hoje.
  function mesNavE(mes, attr) {
    const max = hoje().slice(0, 7), prox = andarMes(mes, 1);
    return `<span class="d3m-e-pes-mes"><button type="button" class="d3m-e-pes-seta" ${attr}="${esc(andarMes(mes, -1))}" aria-label="Mês anterior">${icE('antes')}</button>`
      + `<span>${esc(mesNomeE(mes))} de ${esc(mes.slice(0, 4))}</span><button type="button" class="d3m-e-pes-seta" ${attr}="${esc(prox)}" aria-label="Próximo mês"${prox > max ? ' disabled' : ''}>${icE('depois')}</button></span>`;
  }
  // O anel do score (0 a 100): o número no meio e a palavra embaixo; sem dado, o traço.
  function anelE(score, rotulo) {
    const v = score == null ? null : Math.max(0, Math.min(100, Math.round(score))), c = 2 * Math.PI * 52;
    return `<div class="d3m-e-pes-anel${v == null ? ' sem' : v < 70 ? ' a' : ''}" role="img" aria-label="${esc(v == null ? 'Score sem dado' : `Score ${v} de 100`)}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/>`
      + `${v == null ? '<circle class="ponto" cx="112" cy="60" r="5"/>' : `<circle class="v" cx="60" cy="60" r="52" stroke-dasharray="${(c * v / 100).toFixed(1)} ${c.toFixed(1)}"/>`}</svg><span><b>${v == null ? '–' : v}</b><small class="d3m-e-pes-anel-r">${esc(rotulo)}</small></span></div>`;
  }

  // ---------- Produtividade (prancha V2-M-RH-Produtividade) ----------
  // A folha do mês (o anel do score e os quatro componentes), o score por semana e as conquistas. Quem administra vê o
  // time: o anel é a média, os componentes são a média de quem tem score, e embaixo "O mês de cada um" com a linha que
  // abre no lugar. A carga, os pesos e as metas (só donos) abrem pela consulta, numa folha no lugar do mês de cada um.
  const COMPS_E = [['prazo', 'Entregas no prazo', 'a data do cliente manda'], ['volume', 'Volume do mês', 'contra a meta do cargo'], ['ajustes', 'Peças que voltaram', 'para ajuste'], ['atrasos', 'Atrasado na fila', 'o que está vencido com você']];
  function compsE(d) {
    const doServidor = (d.componentes || []).map((c) => c.id);
    const lista = COMPS_E.filter(([id]) => !doServidor.length || doServidor.includes(id));
    for (const c of d.componentes || []) if (!COMPS_E.some(([id]) => id === c.id)) lista.push([c.id, c.nome, '']);
    return lista;
  }
  function semanaE(d) {
    const s = semanasDoScore(d);
    const vazio = estadoE({ tipo: 'vazio', icone: 'alta', titulo: 'Sem histórico por semana ainda', texto: d.gestao ? 'Quando as demandas do painel andarem, o score do time aparece aqui, semana a semana.' : 'Quando as demandas do painel com você andarem, o seu mês aparece aqui, semana a semana.' });
    if (!s || typeof d3LinhaSvg !== 'function') return `<div class="d3m-e-rola">${vazio}</div>`;
    const linha = s.deste.length >= 2 ? s.deste : s.todos.slice(-6);
    if (linha.length < 2) return `<div class="d3m-e-rola">${vazio}</div>`;
    const meta = s.deste.length >= 2 && s.anterior.length >= 2 ? s.anterior.map((p) => p.valor).slice(0, linha.length) : null;
    return `<div class="d3m-e-rola d3m-e-pes-semana"><div class="d3m-e-pes-semana-g">${d3LinhaSvg(linha.map((p) => p.valor), { meta, largura: 520, altura: 140, rotulo: `Score ${d.gestao ? 'do time' : 'seu'} por semana: ${linha.map((p) => `${p.dia.slice(8, 10)}/${p.dia.slice(5, 7)} ${Math.round(p.valor)}`).join(', ')}` })}</div>`
      + `<div class="d3m-e-pes-semana-x" aria-hidden="true">${linha.map((p, i) => `<span${i === linha.length - 1 ? ' class="agora"' : ''}>sem ${i + 1}${i === linha.length - 1 ? ` · ${Math.round(p.valor)}` : ''}</span>`).join('')}</div>`
      + `${meta ? `<p class="d3m-e-pes-leg">tracejado: ${esc(mesNomeE(s.ant))}</p>` : ''}</div>`;
  }
  function conquistasE(d, conquistas, nomeMes) {
    if (!conquistas.length) return `<div class="d3m-e-rola">${estadoE({ tipo: 'vazio', icone: 'certo', titulo: `Nenhuma conquista em ${nomeMes}`, texto: 'As conquistas saem das entregas. O score não precisa de nada preenchido à mão.' })}</div>`;
    return `<div class="d3m-e-rola d3m-e-pes-lista">${conquistas.map(({ c, p }) => `<div class="d3m-e-pes-lin">${av(p.nome)}<span class="d3m-e-pes-lin-t"><b>${esc(c.titulo)}</b><small class="d3m-e-pes-lin-s">${esc(primeiroNome(p.nome))}${c.texto ? ` · ${esc(c.texto)}` : ''}</small></span></div>`).join('')}</div>`;
  }
  function listaMesE(d) {
    const time = d.ranking || [], lista = time.filter((p) => bate(p.nome));
    return `<div class="d3m-e-rola d3m-e-pes-lista" data-v2p-lista>${lista.length ? lista.map((p) => linhaDoMes(p, d.componentes || [])).join('')
      : estadoE({ tipo: 'vazio', icone: 'pessoas', titulo: time.length ? 'Ninguém com esse nome' : 'Ninguém na equipe ainda', texto: time.length ? 'Confira a busca.' : 'Quem pode entrar no painel aparece aqui.' })}</div>`;
  }
  function produtividadeE(d) {
    const mes = estado.mes || d.mes || hoje().slice(0, 7), nomeMes = mesNomeE(mes), eu = d.detalhe;
    const time = d.gestao ? (d.ranking || []) : eu ? [eu] : [], comScore = time.filter((p) => p.score != null);
    const conquistas = time.flatMap((p) => (p.conquistas || []).map((c) => ({ c, p })));
    const media = (lista, f) => (lista.length ? lista.reduce((s, p) => s + f(p), 0) / lista.length : null);
    const score = d.gestao ? media(comScore, (p) => p.score) : eu?.score ?? null;
    const tiles = compsE(d).map(([id, nome, apoio]) => {
      const com = time.filter((p) => p.componentes?.[id] != null), v = d.gestao ? media(com, (p) => p.componentes[id]) : eu?.componentes?.[id];
      const pct = v == null ? null : Math.round(v * 100), vol = id === 'volume' && !d.gestao && eu?.meta ? `${eu.entregues ?? 0} de ${eu.meta} entregas` : '';
      return `<div class="d3m-e-pes-comp${pct == null ? '' : pct >= 80 ? ' g' : pct < 60 ? ' a' : ''}"><b>${esc(nome)}</b><small class="d3m-e-pes-comp-a">${esc(d.gestao && id === 'atrasos' ? 'o que está vencido no time' : apoio)}</small>`
        + `<small class="d3m-e-pes-comp-v">${pct == null ? `sem dado em ${esc(nomeMes)}` : `<span>${pct}%</span>${vol ? ` · ${esc(vol)}` : ''}`}</small></div>`;
    }).join('');
    const mesFolha = folhaE({ titulo: d.gestao ? 'O mês do time' : 'O seu mês', apoio: 'score de 0 a 100', dir: mesNavE(mes, 'data-vp-mes-ir'), cls: 'd3m-e-pes-mesf',
      corpo: `<div class="d3m-e-pes-mesc">${anelE(score, score == null ? 'sem dado' : d.gestao ? `média de ${plural(comScore.length, 'pessoa', 'pessoas')}` : 'o seu score')}<div class="d3m-e-pes-comps">${tiles}</div></div>` });
    // Embaixo: quem administra vê o mês de cada um (ou a parte dos donos que abriu) e, ao lado, Por semana | Conquistas.
    const v = estado.v2.ver, partes = { carga: 'Carga da semana', pesos: 'Pesos do score', metas: 'Metas por cargo' };
    let esquerda;
    if (d.gestao && partes[v]) {
      const pesos = d.pesos || {};
      const corpo = v === 'carga' ? htmlCarga(d.cargaSemana)
        : v === 'pesos' ? `<form data-vp-form="pesos" class="vp-form vp-grade">${(d.componentes || []).map((c) => `<label><span>${esc(c.nome)}</span><input type="number" name="${esc(c.id)}" min="0" max="100" step="1" value="${esc(pesos[c.id])}" inputmode="numeric" required></label>`).join('')}
          <p class="vp-nota">O score é a média ponderada: o peso conta em relação aos outros (não precisa somar 100).</p><div class="vp-botoes"><button type="submit" class="vp-acao">Salvar pesos</button></div></form>`
          : `<form data-vp-form="metas" class="vp-form vp-grade">${Object.entries(d.cargos || {}).map(([k, nome]) => `<label><span>${esc(nome)}</span><input type="number" name="${esc(k)}" min="0" max="1000" step="1" value="${esc(d.metas?.[k] ?? 0)}" inputmode="numeric" required></label>`).join('')}
          <p class="vp-nota">No mês corrente a meta vale proporcional aos dias que já passaram.</p><div class="vp-botoes"><button type="submit" class="vp-acao">Salvar metas</button></div></form>`;
      esquerda = folhaE({ titulo: partes[v], apoio: 'só os donos', cls: 'cresce', dir: `<button type="button" class="d3m-e-elo" data-v2p-ver="">Fechar</button>`, corpo: `<div class="d3m-e-rola d3m-e-pes-form" data-v2p-secao>${corpo}</div>` });
    } else if (d.gestao) {
      esquerda = folhaE({ titulo: 'O mês de cada um', apoio: plural(time.length, 'pessoa', 'pessoas'), cls: 'cresce', dir: 'metas · score', corpo: listaMesE(d) });
    } else {
      esquerda = folhaE({ titulo: 'Score por semana', dir: esc(nomeMes), cls: 'cresce', corpo: semanaE(d) });
    }
    let direita;
    if (d.gestao) {
      const aba = estado.v2.filtro === 'semana' ? 'semana' : 'conq';
      const seg = `<span class="d3m-e-seg" role="radiogroup" aria-label="O que ver"><button type="button" role="radio" data-v2p-filtro="conq" aria-checked="${aba === 'conq'}">Conquistas ${conquistas.length}</button><button type="button" role="radio" data-v2p-filtro="semana" aria-checked="${aba === 'semana'}">Por semana</button></span>`;
      direita = `<section class="d3m-e-folha cresce" aria-label="${aba === 'semana' ? 'Score por semana' : 'Conquistas do mês'}"><div class="d3m-e-cab"><b>${aba === 'semana' ? 'Score do time' : 'Conquistas do mês'}</b>${seg}</div>${aba === 'semana' ? semanaE(d) : conquistasE(d, conquistas, nomeMes)}</section>`;
    } else {
      direita = folhaE({ titulo: 'Conquistas do mês', dir: String(conquistas.length), cls: 'cresce', corpo: conquistasE(d, conquistas, nomeMes) });
    }
    const main = `<div class="d3m-e-main">${mesFolha}<div class="d3m-e-pes-duas">${esquerda}${direita}</div></div>`;
    // A consulta: como o score é feito, quem pede atenção (time), o que é dos donos e a Performance da operação.
    const baixo = d.gestao ? [...comScore].filter((p) => p.score < 70).sort((a, b) => a.score - b.score).slice(0, 3) : [];
    const lado = consE('Como o score é feito', txtE('Sai das demandas do painel, sem nada para preencher: prazo, volume contra a meta do cargo, retrabalho e o que está atrasado.'))
      + (baixo.length ? consE('Pede atenção', baixo.map((p) => vlinE(primeiroNome(p.nome), `score ${p.score}${p.atrasadas ? `, ${plural(p.atrasadas, 'atrasada', 'atrasadas')}` : ''}`, `data-v2p-abre="${esc(p.id)}" data-abrir="1"`)).join(''), plural(baixo.length, 'pessoa', 'pessoas')) : '')
      + consE('Do time', d.gestao ? Object.entries(partes).map(([k, r]) => vlinE(r, k === 'carga' ? 'peças e etapas' : 'só os donos', `data-v2p-ver="${k}"`)).join('') : vlinE('Ranking da semana', 'XP e superação', 'data-vp-ir="ranking"'))
      + consE('Da operação', vlinE('Performance', 'fica em Gestão', 'data-vp-ir="performance"'));
    const subTexto = `${nomeMes} de ${mes.slice(0, 4)} · ${score == null ? (d.gestao ? 'ainda sem dado no time' : 'ainda sem dado no seu mês') : d.gestao ? `score do time ${Math.round(score)}` : `o seu score é ${Math.round(score)}`}`;
    const busca = d.gestao && time.length ? `<input type="search" class="d3m-e-pes-busca" data-v2p-busca placeholder="Buscar pessoa" aria-label="Buscar pessoa" value="${esc(estado.v2.busca)}">` : '';
    return { sub: subTexto, acoes: busca, main, lado };
  }
  // ---------- Pedidos e calendário (prancha V2-M-RH-Pedidos) ----------
  // À esquerda, a folha dos pedidos (Abertos | Respondidos): quem administra decide na própria linha (Aprovar ou Resolver
  // e Recusar com o motivo, os mesmos caminhos de antes); quem pediu acompanha e cancela. No meio, o calendário do time
  // em grade de mês, com os feriados nacionais, os aniversários, as férias aprovadas e o pedido de férias que espera
  // (tracejado). Na consulta, o que dá para pedir, o clima, o mês no calendário e o que é só da gestão. A lista
  // completa, o clima, os prazos, a visão geral, as datas de RH e a folha abrem na folha da esquerda, com Fechar.
  const FERIADOS_FIXOS = { '01-01': 'Confraternização', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho', '09-07': 'Independência', '10-12': 'Aparecida', '11-02': 'Finados', '11-15': 'República', '11-20': 'Consc. Negra', '12-25': 'Natal' };
  // Feriados nacionais do mês: os fixos e a Sexta-feira Santa (Páscoa pelo cálculo de Meeus).
  function feriadosDoMes(ym) {
    const [ano, mes] = ym.split('-').map(Number), out = {};
    for (const [md, nome] of Object.entries(FERIADOS_FIXOS)) if (Number(md.slice(0, 2)) === mes) out[`${ym}-${md.slice(3)}`] = nome;
    const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const pascoa = Date.UTC(ano, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1), santa = new Date(pascoa - 2 * 864e5).toISOString().slice(0, 10);
    if (santa.slice(0, 7) === ym) out[santa] = 'Sexta Santa';
    return out;
  }
  const respondidoE = (p) => ['resolvido', 'recusado'].includes(p.status) || p.sla === 'encerrado';
  function linhaPedidoE(p, d) {
    const h = d.hoje || hoje(), aberto = !respondidoE(p), nome = primeiroNome(p.pessoa_nome) || 'quem pediu';
    const datas = p.inicio ? (p.inicio === p.fim || !p.fim ? `dia ${br(p.inicio)}` : `${br(p.inicio)} a ${br(p.fim)}`) : p.data_desejada ? `para ${br(p.data_desejada)}` : '';
    const apoio = [d.gestao ? nome : '', nomeTipo(d, p.tipo), datas, aberto ? ha(p.idadeDias) : p.respondido_dia ? `respondido ${br(p.respondido_dia)}` : ''].filter(Boolean).join(' · ');
    const selo = aberto ? (p.sla === 'atrasado' ? ['Fora do prazo', 'r'] : p.prazo ? [`até ${dataFalada(p.prazo, h)}`, entre(h, p.prazo) <= 1 ? 'a' : ''] : ['Sem prazo', ''])
      : [p.status === 'recusado' ? 'Recusado' : p.tipo === 'ferias' && p.status === 'resolvido' ? 'Aprovado' : p.status === 'cancelado' ? 'Cancelado' : 'Respondido', p.status === 'recusado' ? 'r' : 'g'];
    let acoes = '';
    if (aberto && d.gestao) {
      acoes = estado.v2.recusando === String(p.id)
        ? `<form data-vp-form="responder" data-id="${esc(p.id)}" class="d3m-e-pes-recusa"><input name="resposta" maxlength="2000" required placeholder="Motivo da recusa, para quem pediu" aria-label="Motivo da recusa"><button type="button" class="d3v-btn d3m-e-fio" data-v2p-recusar="">Voltar</button><button type="submit" class="d3v-btn" name="status" value="recusado">Recusar</button></form>`
        : `<span class="d3m-e-pes-bts"><button type="button" class="d3v-btn d3m-e-fio" data-v2p-recusar="${esc(p.id)}">Recusar</button><button type="button" class="d3v-btn v2-estado" data-v2p-decidir="${esc(p.id)}" data-feito="${p.tipo === 'ferias' ? 'Aprovado' : 'Resolvido'}">${p.tipo === 'ferias' ? 'Aprovar' : 'Resolver'}</button></span>`;
    } else if (aberto && p.status === 'aberto' && String(p.pessoa_id) === String(d.eu?.id)) acoes = `<span class="d3m-e-pes-bts"><button type="button" class="d3v-btn d3m-e-fio" data-vp-pedido="${esc(p.id)}" data-status="cancelado">Cancelar pedido</button></span>`;
    return `<div class="d3m-e-pes-ped${p.sla === 'atrasado' && aberto ? ' r' : ''}" data-carta="${esc(p.id)}">${d.gestao ? av(p.pessoa_nome) : ''}<span class="d3m-e-pes-lin-t"><b>${esc(p.titulo)}</b><small class="d3m-e-pes-lin-s">${esc(apoio)}</small>`
      + `${p.descricao && aberto ? `<small class="d3m-e-pes-lin-s d3m-e-pes-cita">“${esc(p.descricao)}”</small>` : ''}${p.resposta ? `<small class="d3m-e-pes-lin-s">Resposta do RH: ${esc(p.resposta)}</small>` : ''}</span>`
      + `<span class="d3m-e-pes-selo${selo[1] ? ' ' + selo[1] : ''}">${esc(selo[0])}</span>${acoes}</div>`;
  }
  const filtroPedidosE = () => (estado.v2.filtro ? (estado.v2.filtro === 'respondidos' ? 'respondidos' : 'abertos') : estado.filtroPedidos === 'respondidos' ? 'respondidos' : 'abertos');
  function listaPedidosE(d) {
    const todos = d.pedidos || [], abertos = todos.filter((p) => !respondidoE(p)), resp = todos.filter(respondidoE), filtro = filtroPedidosE();
    const lista = (filtro === 'abertos' ? abertos.filter((p) => estado.filtroPedidos !== 'fora' || p.sla === 'atrasado') : resp).filter((p) => bate(p.titulo, p.pessoa_nome, nomeTipo(d, p.tipo)));
    const vazioTxt = filtro === 'respondidos' ? ['Nenhum pedido respondido ainda', 'O que o RH responder fica guardado aqui.']
      : d.gestao ? ['Nenhum pedido esperando resposta', 'Quando alguém pedir férias, folga, documento ou reembolso, o pedido aparece aqui para decidir.']
        : ['Nenhum pedido por aqui', 'Férias, folga, documento ou reembolso: peça aqui e acompanhe a resposta.'];
    return `<div class="d3m-e-rola d3m-e-pes-lista" data-v2p-lista>${lista.length ? lista.map((p) => linhaPedidoE(p, d)).join('')
      : estadoE({ tipo: 'vazio', icone: 'certo', grande: true, titulo: estado.v2.busca ? 'Nenhum pedido com essa busca' : vazioTxt[0], texto: estado.v2.busca ? 'Confira o que foi digitado.' : vazioTxt[1], acao: filtro === 'abertos' && !estado.v2.busca ? btnEstadoE('Nova solicitação', 'data-vp-abrir-form="pedido"') : '' })}</div>`;
  }
  function pedidosFolhaE(d) {
    const todos = d.pedidos || [], abertos = todos.filter((p) => !respondidoE(p)), resp = todos.filter(respondidoE);
    const v = estado.v2.ver, h = d.hoje || hoje();
    const partes = { lista: 'Pedidos em lista', clima: 'Pesquisa de clima', prazos: 'Prazos de resposta', visao: 'Visão geral', datas: 'Datas de RH', folha: 'Folha', aniv: 'O seu aniversário' };
    if (estado.form === 'pedido') return folhaE({ titulo: 'Nova solicitação ao RH', cls: 'cresce d3m-e-pes-esq', dir: '<button type="button" class="d3m-e-elo" data-vp-fechar-form>Fechar</button>', corpo: `<div class="d3m-e-rola d3m-e-pes-form">${formPedido(d)}</div>` });
    if (partes[v] && (d.gestao || ['lista', 'clima', 'aniv'].includes(v))) {
      const meu = d.meuPerfil?.nascimento || '';
      const corpo = v === 'lista' ? htmlPedidos(d) : v === 'clima' ? htmlClima(d) : v === 'prazos' ? formPrazos(d) : v === 'visao' && d.visao ? visaoGeralHtml(d) : v === 'datas' ? datasRhHtml(d) : v === 'folha' ? htmlFolha()
        : v === 'aniv' ? `<form data-vp-form="meu-aniversario" class="vp-form">${campoAniversario(meu, 'Seu aniversário')}<p class="vp-nota">Só o dia e o mês aparecem no calendário do time.</p><div class="vp-botoes"><button type="submit" class="vp-acao">Salvar</button></div></form>` : '';
      return folhaE({ titulo: partes[v], cls: 'cresce d3m-e-pes-esq', dir: '<button type="button" class="d3m-e-elo" data-v2p-ver="">Fechar</button>', corpo: `<div class="d3m-e-rola d3m-e-pes-form" data-v2p-secao>${corpo || estadoE({ tipo: 'vazio', titulo: 'Nada para mostrar aqui ainda' })}</div>` });
    }
    const filtro = filtroPedidosE(), seg = `<span class="d3m-e-seg" role="radiogroup" aria-label="Quais pedidos"><button type="button" role="radio" data-v2p-filtro="abertos" aria-checked="${filtro === 'abertos'}">Abertos <span class="d3m-e-pes-n">${abertos.length}</span></button><button type="button" role="radio" data-v2p-filtro="respondidos" aria-checked="${filtro === 'respondidos'}">Respondidos <span class="d3m-e-pes-n">${resp.length}</span></button></span>`;
    const fora = abertos.filter((p) => p.sla === 'atrasado').length;
    const pe = d.gestao && fora && filtro === 'abertos' ? `<span class="d3m-e-pes-pe-r">${plural(fora, 'pedido fora do prazo', 'pedidos fora do prazo')}</span><button type="button" class="d3m-e-elo" data-vp-filtro-pedidos="${estado.filtroPedidos === 'fora' ? '' : 'fora'}">${estado.filtroPedidos === 'fora' ? 'mostrar todos' : 'ver só esses'}</button>` : '';
    return folhaE({ titulo: d.gestao ? 'Pedidos ao RH' : 'Seus pedidos ao RH', cls: 'cresce d3m-e-pes-esq', dir: seg, pe,
      corpo: listaPedidosE(d) });
  }
  function calendarioE(d) {
    const h = d.hoje || hoje(), ym = /^\d{4}-\d{2}$/.test(estado.calMes) ? estado.calMes : h.slice(0, 7), [ano, mes] = ym.split('-').map(Number);
    const pend = pedidosAbertos(d).filter((p) => p.tipo === 'ferias' && p.inicio).map((p) => ({ nome: p.pessoa_nome || d.eu?.nome || 'Você', inicio: p.inicio, fim: p.fim || p.inicio }));
    const por = eventosDoMes(ym, d.aniversarios, d.ferias), porPend = eventosDoMes(ym, [], pend), fer = feriadosDoMes(ym);
    const n = diasNoMes(ano, mes), vazios = (new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay() + 6) % 7, nomeMes = MESES_RH[mes - 1], celulas = [];
    const semanas = Math.ceil((vazios + n) / 7);
    for (let i = 0; i < vazios; i++) celulas.push('<span class="d3m-e-pes-dia fora" aria-hidden="true"></span>');
    for (let dia = 1; dia <= n; dia++) {
      const iso = `${ym}-${String(dia).padStart(2, '0')}`, evs = [...(por[iso] || []), ...(porPend[iso] || []).map((e) => ({ ...e, tipo: 'pend' }))];
      const fala = [fer[iso] ? `feriado: ${fer[iso]}` : '', ...evs.map((e) => FALA_CAL[e.tipo](e.nome))].filter(Boolean).join('; ');
      celulas.push(`<span class="d3m-e-pes-dia${iso === h ? ' hoje' : ''}" role="listitem" aria-label="${esc(`${dia} de ${nomeMes}${iso === h ? ', hoje' : ''}${fala ? ': ' + fala : ''}`)}"><b aria-hidden="true">${dia}</b>`
        + `${fer[iso] ? `<small class="d3m-e-pes-fer" aria-hidden="true">${esc(fer[iso])}</small>` : ''}`
        + (evs.length ? `<span class="d3m-e-pes-evs" aria-hidden="true">${evs.slice(0, 2).map((e) => `<i class="d3m-e-pes-ev ${e.tipo}" title="${esc(maiuscula(FALA_CAL[e.tipo](e.nome)))}">${esc(primeiroNome(e.nome))}</i>`).join('')}${evs.length > 2 ? `<i class="d3m-e-pes-ev mais">+${evs.length - 2}</i>` : ''}</span>` : '') + '</span>');
    }
    while (celulas.length < semanas * 7) celulas.push('<span class="d3m-e-pes-dia fora" aria-hidden="true"></span>');
    const nav = `<span class="d3m-e-pes-mes"><button type="button" class="d3m-e-pes-seta" data-vp-cal="-1" aria-label="Mês anterior">${icE('antes')}</button><button type="button" class="d3m-e-pes-seta" data-vp-cal="1" aria-label="Próximo mês">${icE('depois')}</button>${ym === h.slice(0, 7) ? '' : '<button type="button" class="d3m-e-elo" data-vp-cal="0">este mês</button>'}</span>`;
    return `<section class="d3m-e-folha cresce d3m-e-pes-cal" aria-label="Calendário do time"><div class="d3m-e-cab"><b>Calendário do time <span>· ${esc(nomeMes)} de ${ano}</span></b><span class="d3m-e-cab-dir">${nav}</span></div>`
      + `<div class="d3m-e-pes-grade" role="list" aria-label="${esc(`Calendário do time, ${nomeMes} de ${ano}`)}" style="--sem:${semanas}">${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((s) => `<span class="d3m-e-pes-ds" aria-hidden="true">${s}</span>`).join('')}${celulas.join('')}</div></section>`;
  }
  function rhE(d) {
    const h = d.hoje || hoje(), abertos = pedidosAbertos(d), c = d.pesquisa || {}, atual = c.atual;
    const ym = /^\d{4}-\d{2}$/.test(estado.calMes) ? estado.calMes : h.slice(0, 7), nomeMes = MESES_RH[Number(ym.slice(5, 7)) - 1];
    const nFer = Object.keys(feriadosDoMes(ym)).length;
    const sub = `${abertos.length ? plural(abertos.length, d.gestao ? 'pedido esperando resposta' : 'pedido seu esperando o RH', d.gestao ? 'pedidos esperando resposta' : 'pedidos seus esperando o RH') : d.gestao ? 'nenhum pedido esperando resposta' : 'nada esperando o RH'}${nFer ? ` · ${plural(nFer, 'feriado', 'feriados')} em ${nomeMes}` : ''}`;
    const main = `<div class="d3m-e-main"><div class="d3m-e-pes-rhg">${pedidosFolhaE(d)}${calendarioE(d)}</div></div>`;
    // A consulta.
    const tipos = (d.tipos || []).filter((t) => t.formulario !== false);
    const pedir = consE('O que dá para pedir', (tipos.length ? tipos : [{ id: 'ferias', nome: 'Férias ou folga' }, { id: 'documento', nome: 'Documento' }, { id: 'reembolso', nome: 'Reembolso' }])
      .slice(0, 5).map((t) => vlinE(t.nome, t.dias ? `resposta em ${plural(t.dias, 'dia útil', 'dias úteis')}` : '', `data-vp-abrir-form="pedido" data-tipo="${esc(t.id)}"`)).join(''));
    const doHist = atual && (c.historico || []).find((x) => x.id === atual.id), respostas = doHist?.resultado?.respostas;
    const climaTxt = atual?.situacao === 'aberta' ? (atual.respondeu ? `Você já respondeu "${esc(atual.titulo)}". Fica aberta até ${br(atual.fecha)}.` : `"${esc(atual.titulo)}" está aberta até ${br(atual.fecha)}: seis perguntas, sem nome.`)
      + (respostas != null && c.equipe ? ` ${respostas} de ${c.equipe} responderam.` : '')
      : atual?.situacao === 'agendada' ? `"${esc(atual.titulo)}" abre em ${br(atual.abre)}.` : 'A pesquisa de clima é anônima. Nenhuma pesquisa aberta agora.';
    const climaBt = atual?.situacao === 'aberta' && !atual.respondeu ? vlinE('Responder a pesquisa', 'anônima', 'data-v2p-ver="clima" data-form="pesquisa"')
      : d.gestao && !atual && d.rhPronto !== false ? vlinE('Iniciar pesquisa', 'com período', 'data-v2p-ver="clima" data-form="pesquisa-abrir"')
        : d.gestao && (c.historico || []).length ? vlinE('Ver as pesquisas', 'resultado somado', 'data-v2p-ver="clima"') : '';
    const doMes = (lista) => lista.length;
    const anivMes = (d.aniversarios || []).filter((a) => Number(String(a.dia).slice(0, 2)) === Number(ym.slice(5, 7)));
    const feriasMes = (d.ferias || []).filter((f) => f.inicio?.slice(0, 7) <= ym && (f.fim || f.inicio).slice(0, 7) >= ym);
    const calTxt = doMes(anivMes) || doMes(feriasMes)
      ? [anivMes.length ? `${anivMes.map((a) => `${esc(primeiroNome(a.nome))} faz aniversário dia ${Number(String(a.dia).slice(3))}`).slice(0, 3).join(', ')}.` : '', feriasMes.length ? `${feriasMes.map((f) => `${esc(primeiroNome(f.nome))} de férias ${br(f.inicio)} a ${br(f.fim || f.inicio)}`).slice(0, 3).join(', ')}.` : ''].filter(Boolean).join(' ')
      : `Nenhum aniversário, férias ou folga cadastrados.${nFer ? ` ${nFer === 1 ? 'O feriado já aparece' : `Os ${nFer === 2 ? 'dois' : nFer === 3 ? 'três' : nFer} feriados já aparecem`}.` : ''}`;
    const meu = d.meuPerfil?.nascimento || '';
    // Só da gestão: em grade de dois, curtos, para a consulta caber em 1366 × 768 sem rolar.
    const gestaoCons = d.gestao ? consE('Só da gestão', `<div class="d3m-e-pes-vgrade">${[['lista', 'Em lista'], ['prazos', 'Prazos'], d.visao ? ['visao', 'Visão geral'] : null, ['datas', 'Datas de RH'], htmlFolha() ? ['folha', 'Folha'] : null]
      .filter(Boolean).map(([k, r]) => vlinE(r, '', `data-v2p-ver="${k}"`)).join('')}</div>`) : '';
    const lado = pedir + consE('Clima', txtE(climaTxt) + climaBt, 'anônimo')
      + consE('No calendário', `<span class="d3m-e-pes-leg-c" aria-hidden="true"><span><i class="aniv"></i>aniversário</span><span><i class="ferias"></i>férias</span><span><i class="pend"></i>espera resposta</span></span>` + txtE(calTxt) + vlinE('O seu aniversário', /^\d{4}-\d{2}-\d{2}/.test(meu) ? `${meu.slice(8, 10)}/${meu.slice(5, 7)} · alterar` : 'cadastrar dia e mês', 'data-v2p-ver="aniv"'), nomeMes) + gestaoCons;
    const busca = (d.pedidos || []).length ? `<input type="search" class="d3m-e-pes-busca" data-v2p-busca placeholder="Buscar pedido" aria-label="Buscar pedido" value="${esc(estado.v2.busca)}">` : '';
    const acao = estado.form === 'pedido' ? '' : `<button type="button" class="d3v-btn d3m-e-claro" data-vp-abrir-form="pedido">${icE('mais')}Nova solicitação</button>`;
    return { sub, acoes: busca, acao, main, lado };
  }
  // ---------- Recrutamento (prancha V2-M-RH-Recrutamento) ----------
  // Três cartões de número, a folha do funil do mês (Abertas | Retorno pendente | Fechadas) com a vaga que abre no lugar
  // e, sem vaga, os três passos. Os formulários de vaga, candidato e etapas abrem na própria folha. Na consulta: quem vê,
  // quem espera retorno (abre o candidato para mover de etapa) e os atalhos.
  const kpiE = (o) => (typeof d3mEKpi === 'function' ? d3mEKpi(o)
    : `<${o.attrs ? `button type="button" ${o.attrs}` : 'div'} class="d3m-e-kpi${o.tom ? ' ' + o.tom : ''}"><span class="d3m-e-kpi-topo"><span>${esc(o.rotulo)}</span></span><span class="d3m-e-kpi-baixo"><span class="d3m-e-kpi-txt"><b class="d3m-e-kpi-v">${o.valor}${o.de ? `<small class="d3m-e-kpi-de">${o.de}</small>` : ''}</b><small class="d3m-e-kpi-sub">${o.sub || ''}</small></span></span></${o.attrs ? 'button' : 'div'}>`);
  const passosE = (lista) => `<div class="d3m-e-pes-passos" role="list">${lista.map(([t, x], i) => `<div class="d3m-e-pes-passo" role="listitem"><i aria-hidden="true">${i + 1}</i><b>${esc(t)}</b><span>${esc(x)}</span></div>`).join('')}</div>`;
  function listaVagasE(d) {
    const { h, etapas, vagas, pendIds } = contaRecrutamento(d), f = estado.v2.filtro || 'abertas', cands = d.candidatos || [];
    const daVaga = (v) => cands.filter((c) => c.vaga_id === v.id);
    const lista = vagas.filter((v) => (f === 'fechadas' ? v.status !== 'aberta' : v.status === 'aberta') && (f !== 'pendente' || daVaga(v).some((c) => pendIds.has(c.id)))
      && (!estado.vaga || v.id === estado.vaga) && bate(v.titulo, v.cargo || '', ...daVaga(v).map((c) => c.nome)));
    const linhas = lista.map((v) => {
      const cs = daVaga(v), comGente = etapas.map((e, i) => [e, i, cs.filter((c) => c.etapa === e)]).filter(([, , l]) => l.length);
      const dias = v.aberta_em ? Math.max(0, entre(v.aberta_em, h)) : null;
      const sub = [v.status === 'aberta' ? (dias == null ? '' : `aberta há ${plural(dias, 'dia', 'dias')}`) : v.status === 'pausada' ? 'pausada' : `fechada${v.fechada_em ? ' em ' + br(v.fechada_em) : ''}`, v.cargo || ''].filter(Boolean).join(' · ');
      const detalhe = `<div class="v2p-det">${comGente.length ? `<div class="v2p-etp">${comGente.map(([e, , l]) => `<div class="v2p-etp-card"><p class="v2p-sub">${esc(e)}${l.some((c) => pendIds.has(c.id)) ? ' · <span class="v2p-ruim">sem retorno</span>' : ''}</p>${l.map((c) => `<button type="button" class="v2p-etp-nome${pendIds.has(c.id) ? ' at' : ''}" data-vp-editar-candidato="${esc(c.id)}" title="${esc(c.nome)}: abrir e mover de etapa" aria-label="${esc(c.nome)}, em ${esc(e)}: abrir">${esc(c.nome)}</button>`).join('')}</div>`).join('')}</div>` : '<p class="v2p-sub">Nenhum candidato nesta vaga ainda.</p>'}
        ${v.descricao ? `<p class="v2p-sub">${esc(v.descricao)}</p>` : ''}
        <div class="v2p-det-acoes"><button type="button" class="d3v-btn d3m-e-fio" data-vp-abrir-form="candidato" data-vaga="${esc(v.id)}">Novo candidato</button><button type="button" class="d3v-btn d3m-e-fio" data-vp-editar-vaga="${esc(v.id)}">Editar vaga</button></div></div>`;
      return linhaAbre(v.id, `<span class="d3m-e-pes-lin-t"><b>${esc(v.titulo)} <span class="d3m-e-pes-n">${cs.length}</span></b><small class="d3m-e-pes-lin-s">${esc(sub || 'vaga')}</small></span>`,
        `<span class="d3m-e-pes-etps">${comGente.map(([e, i, l]) => `<span class="d3m-e-pes-selo${/^reprovad/i.test(e) ? ' r' : /^(aprovad|contratad)/i.test(e) ? ' g' : ''}">${esc(e)} ${l.length}</span>`).join('')}</span>`, detalhe, `a vaga ${v.titulo}`);
    }).join('');
    const vazioF = f === 'fechadas' ? ['Nenhuma vaga fechada', 'As vagas fechadas ficam guardadas aqui.'] : f === 'pendente' ? ['Ninguém esperando retorno', `Ninguém parado no funil há mais de ${DIAS_RETORNO} dias.`] : ['Nenhuma vaga com essa busca', 'Confira o que foi digitado.'];
    return `<div class="d3m-e-rola d3m-e-pes-lista" data-v2p-lista>${linhas || estadoE({ tipo: 'vazio', icone: 'pessoas', titulo: vazioF[0], texto: vazioF[1] })}</div>`;
  }
  function recrutamentoE(d) {
    const ind = d.indicadores || {}, R = contaRecrutamento(d), { h, etapas, vagas, pendentes } = R, todos = d.candidatos || [];
    const abertas = vagas.filter((v) => v.status === 'aberta'), fechadas = vagas.length - abertas.length, nomeVaga = Object.fromEntries(vagas.map((v) => [v.id, v.titulo]));
    const anual = estado.periodo === 'anual', ref = estado.ref || h.slice(0, 7), corte = anual ? ref.slice(0, 4) : ref;
    const entraram = todos.filter((c) => diaIso(c.criado_em).startsWith(corte)).length, antiga = abertas.map((v) => v.aberta_em).filter(Boolean).sort()[0];
    const tm = ind.tempoMedio || {}, vs = ind.vs?.delta == null ? '' : ind.vs.delta === 0 ? ' · igual ao anterior' : ` · ${ind.vs.delta > 0 ? '▲' : '▼'} ${Math.abs(ind.vs.delta)} dias`;
    const nAb = ind.abertas ?? abertas.length;
    const kpis = `<div class="d3m-e-kpis" style="--n:3">${kpiE({ rotulo: 'Vagas abertas', valor: String(nAb), icone: 'pessoas', selo: 't', sub: antiga ? `mais antiga · ${plural(Math.max(0, entre(antiga, h)), 'dia', 'dias')}` : fechadas ? plural(fechadas, 'fechada', 'fechadas') : 'nenhuma' })}`
      + `${kpiE({ rotulo: 'Candidatos', valor: String(ind.candidatos ?? todos.length), icone: 'alta', selo: 'roxo', sub: entraram ? `+${entraram} no ${anual ? 'ano' : 'mês'}` : `nenhum no ${anual ? 'ano' : 'mês'}` })}`
      + `${kpiE({ rotulo: 'Tempo até contratar', valor: tm.dias == null ? '<span class="d3m-e-pes-sem">sem dado</span>' : String(tm.dias), de: tm.dias == null ? '' : tm.dias === 1 ? ' dia' : ' dias', icone: 'relogio', selo: 'i', sub: `${tm.contratacoes ? plural(tm.contratacoes, 'contratação', 'contratações') : 'sem contratação ainda'}${tm.dias == null ? '' : vs}` })}</div>`;
    const f = estado.v2.filtro || 'abertas', fechar = '<button type="button" class="d3m-e-elo" data-vp-fechar-form>Fechar</button>';
    let folha;
    if (estado.form === 'vaga') {
      const v = estado.editar || {};
      folha = folhaE({ titulo: v.id ? 'Editar vaga' : 'Nova vaga', cls: 'cresce', dir: fechar, corpo: `<div class="d3m-e-rola d3m-e-pes-form"><form data-vp-form="vaga" class="vp-form"><input type="hidden" name="id" value="${esc(v.id || '')}"><div class="vp-grade">
        <label><span>Título</span><input name="titulo" maxlength="200" required value="${esc(v.titulo || '')}"></label><label><span>Cargo</span><input name="cargo" maxlength="100" value="${esc(v.cargo || '')}"></label>
        <label><span>Status</span><select name="status">${opcoes({ aberta: 'Aberta', pausada: 'Pausada', fechada: 'Fechada' }, v.status || 'aberta')}</select></label></div>
        <label><span>Descrição</span><textarea name="descricao" rows="2" maxlength="2000">${esc(v.descricao || '')}</textarea></label>
        <div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Salvar vaga</button></div></form></div>` });
    } else if (estado.form === 'candidato') {
      const c = estado.editar || {};
      folha = folhaE({ titulo: c.id ? c.nome || 'Candidato' : 'Novo candidato', cls: 'cresce', dir: fechar, corpo: `<div class="d3m-e-rola d3m-e-pes-form"><form data-vp-form="candidato" class="vp-form"><input type="hidden" name="id" value="${esc(c.id || '')}"><div class="vp-grade">
        <label><span>Nome</span><input name="nome" maxlength="200" required value="${esc(c.nome || '')}"></label><label><span>Contato</span><input name="contato" maxlength="200" value="${esc(c.contato || '')}"></label>
        <label><span>Vaga</span><select name="vaga_id" required>${vagas.map((v) => `<option value="${esc(v.id)}"${v.id === (c.vaga_id || estado.vaga) ? ' selected' : ''}>${esc(v.titulo)}</option>`).join('')}</select></label>
        <label><span>Etapa</span><select name="etapa">${etapas.map((e) => `<option${e === (c.etapa || etapas[0]) ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select></label></div>
        <label><span>Observação</span><textarea name="observacao" rows="2" maxlength="2000">${esc(c.observacao || '')}</textarea></label>
        ${c.id ? `<p class="vp-nota">No funil desde ${br(diaIso(c.criado_em))}${c.contratado_em ? ` · contratado em ${br(diaIso(c.contratado_em))}` : ''}.</p>` : ''}
        <div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Salvar candidato</button></div></form></div>` });
    } else if (estado.form === 'etapas') {
      folha = folhaE({ titulo: 'Etapas do funil', cls: 'cresce', dir: fechar, corpo: `<div class="d3m-e-rola d3m-e-pes-form"><form data-vp-form="etapas" class="vp-form"><label><span>Etapas do funil (uma por linha, na ordem)</span><textarea name="etapas" rows="5">${esc(etapas.join('\n'))}</textarea></label>
        <p class="vp-nota">A etapa chamada Aprovado (ou Contratado) conta como contratação; a última é a de saída.</p><div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Salvar etapas</button></div></form></div>` });
    } else {
      const seg = `<span class="d3m-e-seg" role="radiogroup" aria-label="Quais vagas">${[['abertas', 'Abertas', abertas.length], ['pendente', 'Retorno pendente', pendentes.length], ['fechadas', 'Fechadas', fechadas]].map(([k, r, n]) => `<button type="button" role="radio" data-v2p-filtro="${k}" aria-checked="${f === k}">${r} <span class="d3m-e-pes-n">${n}</span></button>`).join('')}</span>`;
      const noFunil = todos.filter((c) => R.abertasIds.has(c.vaga_id)), maior = Math.max(1, ...etapas.map((e) => noFunil.filter((c) => c.etapa === e).length));
      const funil = noFunil.length ? `<div class="d3m-e-pes-funil" role="list" aria-label="Candidatos por etapa">${etapas.map((e) => { const n = noFunil.filter((c) => c.etapa === e).length; return `<span class="d3m-e-pes-fun${/^reprovad/i.test(e) ? ' r' : /^(aprovad|contratad)/i.test(e) ? ' g' : ''}" role="listitem"><small class="d3m-e-pes-lin-s">${esc(e)}</small><b>${n}</b><i style="--v:${Math.round(n / maior * 100)}%"></i></span>`; }).join('')}</div>` : '';
      const corpo = !vagas.length
        ? `<div class="d3m-e-rola">${estadoE({ tipo: 'vazio', icone: 'pessoas', grande: true, titulo: 'Nenhuma vaga aberta', texto: 'Abra a primeira para começar a receber candidatos no funil.', acao: btnEstadoE('Nova vaga', 'data-vp-abrir-form="vaga"') })}</div>`
          + passosE([['A vaga', 'Cargo, descrição e o que se espera.'], ['As etapas', 'São configuráveis; cada candidato anda por elas.'], ['Aprovado ou contratado', 'Conta no tempo médio de contratação.']])
        : funil + listaVagasE(d);
      folha = `<section class="d3m-e-folha cresce" aria-label="Funil"><div class="d3m-e-cab"><b>Funil de ${esc(anual ? ref.slice(0, 4) : mesNomeE(ref))}</b><span class="d3m-e-cab-dir">${mesNavE(ref, 'data-vp-ref-ir')}${seg}</span></div>${corpo}</section>`;
    }
    const main = `<div class="d3m-e-main">${kpis}${folha}</div>`;
    const lado = consE('Quem vê', txtE('Só os donos e quem administra. A equipe não vê as vagas nem os candidatos.'))
      + (pendentes.length ? consE('Esperando retorno', pendentes.slice(0, 5).map((c) => vlinE(c.nome, `${nomeVaga[c.vaga_id] || ''} · ${plural(R.idade(c), 'dia', 'dias')}`, `data-vp-editar-candidato="${esc(c.id)}"`)).join(''), `há mais de ${DIAS_RETORNO} dias`) : '')
      // Com mais de uma vaga, escolher uma só (antes, a escolha "Vaga" dos Filtros): o funil e a lista ficam nela.
      + (vagas.length > 1 ? consE('Por vaga', [['', 'Todas as vagas', todos.length], ...vagas.filter((v) => v.status === 'aberta' || v.id === estado.vaga).map((v) => [v.id, v.titulo, todos.filter((c) => c.vaga_id === v.id).length])]
        .map(([id, nome, n]) => `<button type="button" class="d3m-vlin${(estado.vaga || '') === id ? ' on' : ''}" data-vp-vaga-ir="${esc(id)}" aria-pressed="${(estado.vaga || '') === id}"><span><b>${esc(nome)}</b> · ${plural(n, 'candidato', 'candidatos')}</span>${icE((estado.vaga || '') === id ? 'certo' : 'depois')}</button>`).join('')) : '')
      + consE('Abrir', vlinE('Configurar as etapas', etapas.length ? plural(etapas.length, 'etapa', 'etapas') : '', 'data-vp-abrir-form="etapas"') + vlinE('Documentos do time', '', 'data-vp-aba="documentos"'));
    const per = `<span class="d3m-e-per" role="group" aria-label="Período"><button type="button" data-vp-periodo="mensal" aria-pressed="${!anual}">Mensal</button><button type="button" data-vp-periodo="anual" aria-pressed="${anual}">Anual</button></span>`;
    const busca = vagas.length ? `<input type="search" class="d3m-e-pes-busca" data-v2p-busca placeholder="Buscar vaga ou candidato" aria-label="Buscar vaga ou candidato" value="${esc(estado.v2.busca)}">` : '';
    const acao = estado.form === 'vaga' ? '' : `<button type="button" class="d3v-btn d3m-e-claro" data-vp-abrir-form="vaga">${icE('mais')}Nova vaga</button>`;
    const sub = `só os donos e quem administra · ${nAb ? plural(nAb, 'vaga aberta', 'vagas abertas') : 'nenhuma vaga aberta'}${pendentes.length ? ` · ${plural(pendentes.length, 'espera', 'esperam')} retorno` : ''}`;
    return { sub, acoes: per + busca, acao, main, lado };
  }
  // ---------- Documentos (prancha V2-M-RH-Documentos) ----------
  // Três cartões de número e a folha "Por colaborador" (Todos | A vencer | Vencidos | Sem validade) com a pessoa que abre no
  // lugar. Quem pede renovação vai para a consulta (Renovar abre o documento no campo da data), com os tipos e os atalhos.
  function listaDocsE(d) {
    const f = estado.v2.filtro || 'todos', t2 = estado.v2.tipo, docs = d.documentos || [];
    const passa = (x) => (t2 === 'encerrado' ? x.situacao === 'encerrado' : x.situacao !== 'encerrado' && (!t2 || x.tipo === t2))
      && (f === 'todos' || (f === 'renovar' ? x.situacao === 'renovar' : f === 'vencidos' ? x.situacao === 'vencido' : x.situacao === 'sem_renovacao'))
      && bate(x.titulo, x.pessoa_nome || '', (d.tipos || {})[x.tipo] || '');
    const por = new Map();
    for (const x of docs.filter(passa)) { const k = String(x.pessoa_id ?? x.pessoa_nome); if (!por.has(k)) por.set(k, { id: k, nome: x.pessoa_nome || 'Sem nome', docs: [] }); por.get(k).docs.push(x); }
    const peso = (g) => (g.docs.some((x) => x.situacao === 'vencido') ? 0 : g.docs.some((x) => x.situacao === 'renovar') ? 1 : 2);
    const primeira = (g) => g.docs.filter((x) => ['vencido', 'renovar'].includes(x.situacao)).map((x) => x.renovacao).sort()[0] || '';
    const grupos = [...por.values()].sort((a, b) => peso(a) - peso(b) || primeira(a).localeCompare(primeira(b)) || a.nome.localeCompare(b.nome, 'pt-BR'));
    const selo = (t, k) => `<span class="d3m-e-pes-selo${k ? ' ' + k : ''}">${esc(t)}</span>`;
    const linhas = grupos.map((g) => {
      const v = g.docs.filter((x) => x.situacao === 'vencido'), r = g.docs.filter((x) => x.situacao === 'renovar');
      const s = v.length ? selo(v.length === 1 ? `1 venceu em ${br(v[0].renovacao)}` : `${v.length} vencidos`, 'r') : r.length ? selo(r.length === 1 ? `1 vence em ${br(r[0].renovacao)}` : `${r.length} a vencer`, 'a') : selo('Em dia', 'g');
      const detalhe = `<div class="v2p-docs">${g.docs.map((x) => { const [t, k] = (SELO_DOC[x.situacao] || SELO_DOC.sem_renovacao)(x); return `<p class="v2p-doc"><span class="v2p-doc-nome" title="${esc([(d.tipos || {})[x.tipo] || x.tipo || '', x.inicio ? `desde ${br(x.inicio)}` : ''].filter(Boolean).join(' · '))}">${esc(x.titulo)}</span>${selo(t, k === 'n' ? '' : k)}
        ${x.link ? `<a class="d3m-e-elo" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">Abrir</a>` : ''}<button type="button" class="d3m-e-elo" data-vp-editar-documento="${esc(x.id)}">Editar</button></p>`; }).join('')}</div>`;
      return linhaAbre(g.id, `${av(g.nome)}<span class="d3m-e-pes-lin-t"><b>${esc(g.nome)}</b><small class="d3m-e-pes-lin-s">${esc(g.docs.map((x) => x.titulo).join(', '))}</small></span>`, s, detalhe, `os documentos de ${g.nome}`);
    }).join('');
    return `<div class="d3m-e-rola d3m-e-pes-lista" data-v2p-lista>${linhas || (docs.length ? estadoE({ tipo: 'vazio', icone: 'lapis', titulo: 'Nenhum documento neste filtro', texto: 'Troque o filtro ou a busca.' })
      : estadoE({ tipo: 'vazio', icone: 'lapis', grande: true, titulo: 'Nenhum documento cadastrado', texto: 'Registre contratos e documentos da equipe para ser avisado antes de vencer.', acao: estado.form === 'documento' ? '' : btnEstadoE('Novo documento', 'data-vp-abrir-form="documento"') }))}</div>`;
  }
  function documentosE(d) {
    const h = d.hoje || hoje(), docs = d.documentos || [], ativos = docs.filter((x) => x.situacao !== 'encerrado'), dias = d.avisoDias || 30;
    const venc = ativos.filter((x) => x.situacao === 'vencido').sort((a, b) => a.renovacao.localeCompare(b.renovacao)), renovar = ativos.filter((x) => x.situacao === 'renovar').sort((a, b) => a.renovacao.localeCompare(b.renovacao));
    const semVal = ativos.filter((x) => x.situacao === 'sem_renovacao').length, emDia = ativos.length - venc.length - renovar.length, pedem = [...venc, ...renovar];
    const gente = new Set(ativos.map((x) => String(x.pessoa_id ?? x.pessoa_nome))).size, encerrados = docs.length - ativos.length;
    const kpis = `<div class="d3m-e-kpis" style="--n:3">${kpiE({ rotulo: 'Documentos do time', valor: String(ativos.length), icone: 'lapis', selo: 't', sub: ativos.length ? `${emDia} em dia · ${plural(gente, 'pessoa', 'pessoas')}` : 'nenhuma pessoa' })}`
      + `${kpiE({ rotulo: `Vencem em ${dias} dias`, valor: String(renovar.length), icone: 'relogio', selo: 'a', tom: renovar.length ? 'a' : '', sub: renovar.length ? `1º em ${plural(Math.max(0, entre(h, renovar[0].renovacao)), 'dia', 'dias')}` : 'nenhum' })}`
      + `${kpiE({ rotulo: 'Vencidos', valor: String(venc.length), icone: 'alerta', selo: 'r', tom: venc.length ? 'r' : '', sub: venc.length ? `o mais antigo há ${plural(Math.max(1, entre(venc[0].renovacao, h)), 'dia', 'dias')}` : 'nenhum' })}</div>`;
    let folha;
    if (estado.form === 'documento') {
      const x = estado.editar || {};
      folha = folhaE({ titulo: x.id ? 'Editar documento' : 'Novo documento', cls: 'cresce', dir: '<button type="button" class="d3m-e-elo" data-vp-fechar-form>Fechar</button>', corpo: `<div class="d3m-e-rola d3m-e-pes-form"><form data-vp-form="documento" class="vp-form"><input type="hidden" name="id" value="${esc(x.id || '')}"><div class="vp-grade">
        <label><span>Colaborador</span><select name="pessoa_id" required>${pessoasOpcoes(d.pessoas, x.pessoa_id, 'Escolha')}</select></label>
        <label><span>Tipo</span><select name="tipo">${opcoes(d.tipos || {}, x.tipo || 'contrato')}</select></label>
        <label><span>Título</span><input name="titulo" maxlength="200" required value="${esc(x.titulo || '')}"></label>
        <label><span>Status</span><select name="status">${opcoes({ ativo: 'Ativo', encerrado: 'Encerrado' }, x.status || 'ativo')}</select></label>
        <label><span>Início</span><input type="date" name="inicio" value="${esc(x.inicio || '')}"></label><label><span>Renovação</span><input type="date" name="renovacao" value="${esc(x.renovacao || '')}"></label></div>
        <label><span>Link do arquivo (https://)</span><input type="url" name="link" maxlength="1000" value="${esc(x.link || '')}"></label>
        <label><span>Observação</span><textarea name="observacao" rows="2" maxlength="2000">${esc(x.observacao || '')}</textarea></label>
        <div class="vp-botoes">${sec('Cancelar', 'data-vp-fechar-form')}<button type="submit" class="vp-acao">Salvar documento</button></div></form></div>` });
    } else {
      const f = estado.v2.filtro || 'todos';
      const seg = `<span class="d3m-e-seg" role="radiogroup" aria-label="Quais documentos">${[['todos', 'Todos', ativos.length], ['renovar', 'A vencer', renovar.length], ['vencidos', 'Vencidos', venc.length], ['sem', 'Sem validade', semVal]].map(([k, r, n]) => `<button type="button" role="radio" data-v2p-filtro="${k}" aria-checked="${f === k}">${r} <span class="d3m-e-pes-n">${n}</span></button>`).join('')}</span>`;
      folha = `<section class="d3m-e-folha cresce" aria-label="Por colaborador"><div class="d3m-e-cab"><b>Por colaborador</b><span class="d3m-e-cab-dir">${seg}</span></div>${listaDocsE(d)}</section>`;
    }
    const tipos = Object.entries(d.tipos || {}).map(([k, nome]) => [k, nome, ativos.filter((x) => x.tipo === k).length]).filter(([, , n]) => n);
    const lado = consE('O aviso', txtE(`${dias === 30 ? 'Trinta' : dias} dias antes de um documento vencer, o RH é avisado. Vencido, ele sobe para o topo da lista.`))
      + (pedem.length ? consE('Para renovar', pedem.slice(0, 5).map((x) => vlinE('Renovar', `${x.titulo} · ${primeiroNome(x.pessoa_nome)} · ${x.situacao === 'vencido' ? 'venceu' : 'vence'} ${br(x.renovacao)}`, `data-vp-editar-documento="${esc(x.id)}" data-foco="renovacao"`)).join(''), plural(pedem.length, 'documento', 'documentos')) : '')
      + (tipos.length || encerrados ? consE('Tipos', [...tipos, ...(encerrados ? [['encerrado', 'Encerrados', encerrados]] : [])].map(([k, nome, n]) => `<button type="button" class="d3m-vlin${estado.v2.tipo === k ? ' on' : ''}" data-v2p-tipo="${esc(k)}" aria-pressed="${estado.v2.tipo === k}"><span><b>${esc(nome)}</b> · ${n}</span>${icE(estado.v2.tipo === k ? 'certo' : 'depois')}</button>`).join('')) : '')
      + consE('Abrir', vlinE('Pedidos ao RH', '', 'data-vp-aba="rh"') + vlinE('Recrutamento', '', 'data-vp-aba="recrutamento"'));
    const busca = docs.length ? `<input type="search" class="d3m-e-pes-busca" data-v2p-busca placeholder="Buscar pessoa ou documento" aria-label="Buscar pessoa ou documento" value="${esc(estado.v2.busca)}">` : '';
    const acao = estado.form === 'documento' ? '' : `<button type="button" class="d3v-btn d3m-e-claro" data-vp-abrir-form="documento">${icE('mais')}Novo documento</button>`;
    const sub = `contratos e documentos do time · ${!docs.length ? 'nenhum cadastrado' : venc.length ? plural(venc.length, 'vencido', 'vencidos') : renovar.length ? `${renovar.length} a vencer` : 'tudo em dia'}`;
    return { sub, acoes: busca, acao, main: `<div class="d3m-e-main">${kpis}${folha}</div>`, lado };
  }
  // ---------- Academy (prancha V2-M-Academy) ----------
  // Três cartões de número, a folha "Trilhas no ar" (No ar | Minhas) com a trilha que abre no lugar (as aulas que se
  // marcam ali mesmo, e quem administra edita e atribui) e, sem trilha, os três passos. A busca e quem monta ficam na
  // consulta; quem não monta pede uma trilha ao RH por lá.
  function listaTrilhasE(d) {
    const todas = trilhasDaTela(d), lista = trilhasFiltradas(d);
    const linhas = lista.map((t) => {
      const pr = progressoDe(t), at = t.atribuidas || [], fim = at.filter((a) => a.progresso?.pct >= 100).length;
      const doTime = d.gestao && !t.modelo, pct = Math.round(doTime ? (at.length ? fim / at.length * 100 : 0) : pr.pct);
      const texto = doTime ? (at.length ? `${fim} de ${at.length} ${fim === 1 ? 'terminou' : 'terminaram'}` : 'ninguém atribuído') : `${pr.concluidas} de ${plural(pr.total, 'aula', 'aulas')}`;
      return linhaAbre(t.id, `<span class="d3m-e-pes-lin-t"><b>${esc(t.nome)}</b><small class="d3m-e-pes-lin-s">${esc(aulasTexto(t.aulas))}${t.minha ? ' · atribuída a você' : t.modelo ? ' · modelo' : ''}</small></span>`,
        `<span class="d3m-e-pes-prog${pct >= 60 ? ' g' : ''}" style="--v:${pct}%" aria-hidden="true"></span><span class="d3m-e-pes-conta" title="${esc(texto)}">${esc(texto)}</span>`, detalheTrilha(t, d), `a trilha ${t.nome}`);
    }).join('');
    const vazio = todas.length ? estadoE({ tipo: 'vazio', icone: 'vazio', titulo: 'Nenhuma trilha neste filtro', texto: 'Troque o filtro ou a busca.' }) : '';
    return `<div class="d3m-e-rola d3m-e-pes-lista" data-v2p-lista>${linhas || vazio}</div>`;
  }
  function academyE(d) {
    const h = d.hoje || hoje(), todas = trilhasDaTela(d), reais = todas.filter((t) => !t.modelo), feitas = new Set((d.feitas || []).map(String));
    const minha = todas.find((t) => t.minha && progressoDe(t).pct < 100) || todas.find((t) => t.minha), prM = minha ? progressoDe(minha) : null;
    const faltam = prM ? prM.total - prM.concluidas : 0, total = contaAulas(todas.flatMap((t) => t.aulas || []));
    const pendentes = d.gestao ? reais.flatMap((t) => (t.atribuidas || []).filter((a) => (a.progresso?.pct || 0) < 100).map((a) => ({ a, t, atraso: a.prazo && a.prazo < h ? entre(a.prazo, h) : 0 })))
      .sort((x, y) => y.atraso - x.atraso || (x.a.progresso?.pct || 0) - (y.a.progresso?.pct || 0)) : [];
    // Aulas feitas: as do time (quem recebeu trilha) para quem administra; as suas para os outros.
    const minhas = todas.filter((t) => t.minha).map(progressoDe);
    const [fe, to] = d.gestao ? [reais.reduce((s, t) => s + (t.atribuidas || []).reduce((x, a) => x + (Number(a.progresso?.concluidas) || 0), 0), 0), reais.reduce((s, t) => s + (t.atribuidas || []).reduce((x, a) => x + (Number(a.progresso?.total) || 0), 0), 0)]
      : [minhas.reduce((s, p) => s + p.concluidas, 0), minhas.reduce((s, p) => s + p.total, 0)];
    const sem = (t) => `<span class="d3m-e-pes-sem">${t}</span>`;
    const kpis = `<div class="d3m-e-kpis" style="--n:3">${kpiE({ rotulo: 'Trilhas no ar', valor: String(todas.length), icone: 'agenda', selo: 't', sub: todas.length ? `${plural(total.videos, 'vídeo', 'vídeos')} · ${total.docs} ${total.docs === 1 ? 'doc' : 'docs'}` : 'nenhuma' })}`
      + `${kpiE({ rotulo: 'Aulas feitas', valor: to ? String(fe) : sem('sem dado'), de: to ? ` / ${to}` : '', icone: 'certo', selo: 'g', anel: to ? fe / to * 100 : null, sub: to ? (d.gestao ? 'do time' : 'suas') : d.gestao ? 'ninguém atribuído' : 'sem trilha' })}`
      + `${kpiE({ rotulo: 'A sua trilha', valor: prM ? String(prM.pct) : sem('nenhuma'), de: prM ? '%' : '', icone: 'alta', selo: 'roxo', sub: !minha ? 'nada atribuído a você' : faltam ? `${esc(minha.nome)} · ${faltam === 1 ? 'falta 1 aula' : `faltam ${faltam} aulas`}` : `${esc(minha.nome)} · concluída`, attrs: minha && faltam ? `data-v2p-abre="${esc(minha.id)}" data-abrir="1" title="Continuar a ${esc(minha.nome)}"` : '' })}</div>`;
    let folha;
    if (estado.form === 'trilha') folha = folhaE({ titulo: estado.editar?.id ? 'Editar trilha' : 'Nova trilha', cls: 'cresce', dir: '<button type="button" class="d3m-e-elo" data-vp-fechar-form>Fechar</button>', corpo: `<div class="d3m-e-rola d3m-e-pes-form">${formTrilha()}</div>` });
    else {
      const f = estado.v2.filtro === 'minhas' ? 'minhas' : 'ar';
      const seg = `<span class="d3m-e-seg" role="radiogroup" aria-label="Quais trilhas">${[['ar', 'No ar', todas.length], ['minhas', 'Minhas', todas.filter((t) => t.minha).length]].map(([k, r, n]) => `<button type="button" role="radio" data-v2p-filtro="${k}" aria-checked="${f === k}">${r} <span class="d3m-e-pes-n">${n}</span></button>`).join('')}</span>`;
      const corpo = todas.length ? listaTrilhasE(d)
        : `<div class="d3m-e-rola">${estadoE({ tipo: 'vazio', icone: 'agenda', grande: true, titulo: 'Nenhuma trilha ainda', texto: d.gestao ? 'Monte a primeira com os vídeos e documentos que todo mundo que chega precisa ver.' : 'Quando os donos montarem uma trilha, ela aparece aqui, com as aulas e o seu progresso.', acao: d.gestao && d.provisionado !== false ? btnEstadoE('Montar a primeira trilha', 'data-vp-trilha-modelo') : '' })}</div>`
          + passosE([['A trilha', 'Um assunto, com aulas em vídeo ou documento.'], ['A sua trilha', 'A que foi atribuída a você, com prazo.'], ['O progresso', 'Quantas aulas você viu e o que falta.']]);
      folha = `<section class="d3m-e-folha cresce" aria-label="Trilhas"><div class="d3m-e-cab"><b>${f === 'minhas' ? 'Minhas trilhas' : 'Trilhas no ar'}</b><span class="d3m-e-cab-dir">${seg}</span></div>${corpo}</section>`;
    }
    const lado = consE('Quem monta', txtE('Os donos montam as trilhas. Quem está entrando recebe a sua pelo onboarding do time.') + (d.gestao === false ? vlinE('Pedir uma trilha', 'ao RH', 'data-v2p-pedir-trilha') : ''))
      + (pendentes.length ? consE('Pede atenção', pendentes.slice(0, 4).map(({ a, t, atraso }) => vlinE(primeiroNome(a.nome), `${t.nome} · ${atraso ? `atrasada há ${plural(atraso, 'dia', 'dias')}` : a.progresso?.pct ? `aula ${a.progresso.concluidas} de ${a.progresso.total}` : 'não começou'}`, `data-v2p-abre="${esc(t.id)}" data-abrir="1"`)).join(''), plural(pendentes.length, 'pessoa', 'pessoas')) : '')
      + consE('Buscar', `<input type="search" class="d3m-e-pes-busca" data-v2p-busca placeholder="trilha, vídeo ou documento" aria-label="Buscar trilha, vídeo ou documento" value="${esc(estado.v2.busca)}">`)
      + semMigracao(d).replace('class="vp-nota"', 'class="d3m-e-lado-txt"');
    const acao = d.gestao && d.provisionado !== false && estado.form !== 'trilha' && todas.length ? `<button type="button" class="d3v-btn d3m-e-claro" data-vp-abrir-form="trilha">${icE('mais')}Nova trilha</button>` : '';
    const sub = `trilhas de treinamento da Vybe · ${todas.length ? plural(reais.length || todas.length, 'trilha no ar', 'trilhas no ar') : 'nenhuma trilha no ar'}${minha && faltam ? ` · ${faltam === 1 ? 'falta 1 aula' : `faltam ${faltam} aulas`} na sua` : ''}`;
    return { sub, acao, main: `<div class="d3m-e-main">${kpis}${folha}</div>`, lado };
  }
  const DESENHO_E = { produtividade: produtividadeE, rh: rhE, recrutamento: recrutamentoE, documentos: documentosE, academy: academyE };

  function htmlCorpo() {
    const d = estado.dados[estado.aba];
    if (!d) return estado.erro ? vazio('Não deu para abrir agora', estado.erro, acao('Tentar de novo', 'data-vp-recarregar')) : '<p class="vp-carregando" role="status">Carregando…</p>';
    return (estado.erro ? `<p class="vp-erro">Não foi possível atualizar: ${esc(estado.erro)} <button type="button" class="vp-link" data-vp-recarregar>Tentar de novo</button></p>` : '') + DESENHO[estado.aba](d);
  }
  function htmlPainel() {
    if (E.has(estado.aba)) return htmlPainelE();
    // Aberto pelo dock, a janela mostra só as abas daquele item (opções { abas, rotulo }); com uma aba só, sem barra de abas.
    const g = gestao(), abas = ABAS.filter(([k]) => (g || !SO_GESTAO.has(k)) && (!estado.soAbas || estado.soAbas.has(k)));
    // Direção 3: o período do Recrutamento fica na barra de filtro; no cabeçalho só as abas, a ajuda e a ação.
    const dAba = estado.dados[estado.aba], periodo = estado.aba === 'projetos' && dAba && projetosVisiveis(dAba).length ? `<div class="vp-periodo"><span class="vp-seg" role="group" aria-label="Como ver os projetos">${[['cartoes', 'Cartões'], ['tempo', 'Linha do tempo']].map(([k, r]) => `<button type="button" data-v2pj-vista="${k}" aria-pressed="${(estado.v2.vista || 'cartoes') === k}">${r}</button>`).join('')}</span></div>`
      : estado.aba === 'produtividade' && dAba ? `<div class="vp-periodo">${mesHtml(estado.mes || dAba.mes || hoje().slice(0, 7), 'data-vp-mes-ir') || `<label class="vp-campo-inline"><span class="vp-sr">Mês</span><input type="month" data-vp-mes value="${esc(estado.mes || dAba.mes || hoje().slice(0, 7))}" max="${esc(hoje().slice(0, 7))}"></label>`}</div>` : '';
    // Direção 3: no cabeçalho, as abas em pílula (a escolhida preta), o período, a ajuda e a ação em botão branco com "+".
    const d3 = V2.has(estado.aba);
    const abasHtml = `<div class="${d3 ? 'd3p-abas' : 'vp-abas'}" role="tablist" aria-label="Partes do setor de Pessoas"${abas.length > 1 ? '' : ' hidden'}>${abas.map(([k, r]) => `<button type="button" role="tab" id="vp-aba-${k}" aria-controls="vp-corpo" aria-selected="${k === estado.aba}" data-vp-aba="${k}">${esc(k === 'rh' ? 'Pedidos' : k === 'projetos' ? 'Projetos' : r)}</button>`).join('')}</div>`;
    const botoes = `<div class="vp-topo-botoes">${d3 ? abasHtml : ''}${acaoDoTopo(estado.dados[estado.aba])}${periodo}<button type="button" class="vp-ajuda-btn" data-vp-ajuda aria-expanded="${estado.ajuda}">Como funciona</button>
        ${botaoX('data-vp-fechar', 'vp-x')}</div>`;
    const dia = (() => { try { return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Bahia', weekday: 'long', day: 'numeric', month: 'short' }).format(new Date()).replace('-feira', '').replace(/\.$/, '').replace(/ de /g, ' '); } catch { return ''; } })();
    return `<div class="vp-topo vb-janela-topo">${cabecalho({ id: 'vp-titulo', titulo: estado.aba === 'projetos' ? 'Projetos' : (ABAS.find(([k]) => k === estado.aba) || ABAS[0])[1], texto: d3 ? dia : FRASE[estado.aba] || '', acoes: botoes })}</div>
      ${estado.ajuda ? `<p class="vp-ajuda" role="note">${esc(AJUDA[estado.aba])}</p>` : ''}
      ${d3 ? '' : abasHtml}
      <p class="vp-aviso" role="status" aria-live="polite">${esc(estado.aviso)}</p>
      <div class="vp-corpo" id="vp-corpo" role="tabpanel" aria-labelledby="vp-aba-${estado.aba}" aria-busy="${estado.carregando}">${htmlCorpo()}</div>`;
  }
  function pintar() {
    const janela = estado.janela; if (!janela) return;
    const corpo = janela.querySelector?.('.vp-corpo'), rolagem = corpo?.scrollTop || 0;
    // Direção V2 (prancha V2-M-Projetos): no computador, a aba Projetos tem o esqueleto novo (painelPj2);
    // as outras abas do RH e a Academy vão para o esqueleto E (htmlPainelE, pelo htmlPainel).
    const pj2 = v2pj(), foco = pj2 && document.activeElement?.id === 'pj2-busca';
    janela.className = 'vp-janela' + (pj2 ? ' v2p-janela d3m-c-janela' : E.has(estado.aba) ? ' d3m-e-pes-janela' : V2.has(estado.aba) ? ' v2p-janela' : '');
    (globalThis.vbTrocarConteudo || ((e, h) => { e.innerHTML = h; }))(janela, pj2 ? painelPj2() : htmlPainel()); // só o que mudou (vybe-core.js)
    if (foco) { const b = janela.querySelector('#pj2-busca'); b?.focus(); try { b?.setSelectionRange(b.value.length, b.value.length); } catch { /* campo sem seleção */ } }
    const novo = janela.querySelector?.('.vp-corpo'); if (novo) novo.scrollTop = rolagem;
  }
  function avisar() { const el = estado.raiz?.querySelector?.('.vp-aviso'); if (el) el.textContent = estado.aviso; }

  // ---------- formulários ----------
  const num = (v) => (v === '' || v == null ? null : Number(v));
  const linhas = (form, sel) => [...form.querySelectorAll(sel)].map((el) => Object.fromEntries([...el.querySelectorAll('input,select,textarea')].map((i) => [i.name, i.value])));
  function enviar(form, botao) {
    const f = Object.fromEntries(new FormData(form).entries()), nome = form.dataset.vpForm, d = estado.dados[estado.aba] || {};
    if (nome === 'pesos') return gravar({ acao: 'pesos', pesos: Object.fromEntries((d.componentes || []).map((c) => [c.id, num(f[c.id])])) }, 'Pesos salvos. O ranking já usa os novos.');
    if (nome === 'metas') return gravar({ acao: 'metas', metas: Object.fromEntries(Object.keys(d.cargos || {}).map((k) => [k, num(f[k])])) }, 'Metas salvas.');
    if (nome === 'pedido') {
      const dias = (d.tipos || []).find((t) => t.id === f.tipo)?.dias;
      return gravar({ acao: 'pedido_criar', tipo: f.tipo, titulo: f.titulo, descricao: f.descricao, inicio: f.tipo === 'ferias' ? f.inicio : null, fim: f.tipo === 'ferias' ? f.fim : null,
        data_desejada: f.tipo === 'ferias' ? null : f.data_desejada || null }, dias ? `Pedido enviado ao RH. Resposta em até ${plural(dias, 'dia útil', 'dias úteis')}.` : 'Pedido enviado ao RH.');
    }
    if (nome === 'responder') {
      const status = botao?.value || 'resolvido', resposta = String(f.resposta || '').trim();
      if (status === 'recusado' && !resposta) { estado.aviso = 'Escreva o motivo da recusa para quem pediu.'; avisar(); return null; }
      return gravar({ acao: 'pedido_status', id: form.dataset.id, status, resposta }, status === 'andamento' ? 'Pedido em andamento.' : 'Resposta enviada.');
    }
    if (nome === 'prazos') return gravar({ acao: 'prazos_rh', prazos: Object.fromEntries((d.tipos || []).filter((t) => t.formulario !== false).map((t) => [t.id, num(f[t.id])])) }, 'Prazos salvos. Valem para os pedidos novos.');
    if (nome === 'pesquisa-abrir') return gravar({ acao: 'pesquisa_abrir', titulo: f.titulo, abre: f.abre, fecha: f.fecha }, 'Pesquisa aberta. A equipe já pode responder.');
    if (nome === 'pesquisa') {
      const r = { acao: 'pesquisa_responder', pesquisa_id: form.dataset.id, enps: num(f.enps), comentario: f.comentario || '' };
      for (const x of d.pesquisa?.dimensoes || []) r[x.id] = num(f[x.id]);
      return gravar(r, 'Resposta enviada sem nome. Obrigado!');
    }
    if (nome === 'meu-aniversario' || nome === 'perfil') {
      const n = nascimentoDoForm(f);
      if (n.erro) { estado.aviso = n.erro; avisar(); return null; }
      if (nome === 'meu-aniversario') return gravar({ acao: 'perfil', nascimento: n.valor }, n.valor ? 'Aniversário salvo.' : 'Aniversário apagado.');
      return gravar({ acao: 'perfil', pessoa_id: f.pessoa_id, nascimento: n.valor, entrada: f.entrada || null, saida: f.saida || null }, 'Datas salvas.');
    }
    if (nome === 'projeto') {
      const etapas = linhas(form, '.vp-etapa-form').map((e) => ({ id: e.e_id || null, nome: e.e_nome, responsavel: e.e_responsavel || null, inicio: e.e_inicio, fim: e.e_fim, esforco: num(e.e_esforco) || 1, feita: e.e_feita === '1' }));
      return gravar({ acao: 'projeto_salvar', id: f.id || null, nome: f.nome, tipo: f.tipo, cliente_id: f.cliente_id || null, cliente: f.cliente_id ? '' : f.cliente || '', status: f.status, inicio: f.inicio, fim: f.fim, descricao: f.descricao, etapas }, 'Projeto salvo.');
    }
    if (nome === 'trilha') {
      const aulas = linhas(form, '.vp-aula-form').map((a) => ({ id: a.a_id || null, titulo: a.a_titulo, tipo: a.a_tipo, link: a.a_link, minutos: num(a.a_minutos) || 10 }));
      return gravar({ acao: 'trilha_salvar', id: f.id || null, nome: f.nome, descricao: f.descricao, aulas }, 'Trilha salva.');
    }
    if (nome === 'atribuir') return gravar({ acao: 'trilha_atribuir', trilha_id: f.trilha_id, pessoa_id: f.pessoa_id, prazo: f.prazo || null }, 'Trilha atribuída.');
    if (nome === 'vaga') return gravar({ acao: 'vaga_salvar', id: f.id || null, titulo: f.titulo, cargo: f.cargo, status: f.status, descricao: f.descricao }, 'Vaga salva.');
    if (nome === 'candidato') return gravar({ acao: 'candidato_salvar', id: f.id || null, vaga_id: f.vaga_id, nome: f.nome, contato: f.contato, etapa: f.etapa, observacao: f.observacao }, 'Candidato salvo.');
    if (nome === 'etapas') return gravar({ acao: 'etapas_recrutamento', etapas: String(f.etapas || '').split('\n').map((s) => s.trim()).filter(Boolean) }, 'Etapas salvas.');
    if (nome === 'documento') return gravar({ acao: 'documento_salvar', id: f.id || null, pessoa_id: f.pessoa_id, tipo: f.tipo, titulo: f.titulo, status: f.status, inicio: f.inicio || null, renovacao: f.renovacao || null, link: f.link, observacao: f.observacao }, 'Documento salvo.');
    return null;
  }
  function abrirForm(nome, editar = null) { estado.form = nome; estado.editar = editar; estado.aviso = ''; pintar(); estado.janela?.querySelector?.(`[data-vp-form="${nome}"] input:not([type=hidden]), [data-vp-form="${nome}"] select`)?.focus?.(); }
  function acrescentar(seletor, html) {
    const alvo = estado.janela?.querySelector?.(seletor); if (!alvo) return;
    alvo.insertAdjacentHTML('beforeend', html); alvo.lastElementChild?.querySelector?.('input:not([type=hidden])')?.focus?.();
  }

  // ---------- eventos ----------
  function trocarAba(aba) {
    if (!DESENHO[aba] || (SO_GESTAO.has(aba) && !gestao())) aba = 'produtividade';
    estado.aba = aba; estado.form = ''; estado.editar = null; estado.aviso = ''; estado.erro = ''; estado.filtroPedidos = ''; estado.v2 = v2Novo(); estado.pedidoTitulo = '';
    pintar(); window.VybeTutorial?.dica?.('pessoas');
    return carregar(aba);
  }
  function aoClicar(e) {
    const t = e.target, perto = (s) => t?.closest?.(s), d = estado.dados[estado.aba] || {};
    if (t === estado.raiz) { fechar(); return; }
    let b;
    if ((b = perto('[data-vp-ir]'))) irPeloMenu(b.dataset.vpIr);
    else if ((b = perto('[data-vp-vaga-ir]'))) { estado.vaga = b.dataset.vpVagaIr || ''; estado.v2.aberta = ''; pintar(); }
    else if ((b = perto('[data-v2p-abre]'))) abrirLinha(b.dataset.v2pAbre, b.dataset.abrir === '1');
    else if ((b = perto('[data-v2p-carta]'))) moverBaralho(Number(b.dataset.v2pCarta));
    else if ((b = perto('[data-v2p-decidir]'))) decidir(b);
    else if ((b = perto('[data-v2p-recusar]'))) {
      estado.v2.recusando = b.dataset.v2pRecusar;
      const alvo = estado.janela?.querySelector?.('[data-v2p-decide]');
      if (alvo) { alvo.innerHTML = decideHtml(d); alvo.querySelector('input')?.focus?.(); } else pintar();
    }
    else if ((b = perto('[data-v2p-ver]'))) verNoRh(b.dataset.v2pVer, b.dataset);
    else if ((b = perto('[data-v2p-filtro]'))) { estado.v2.filtro = b.dataset.v2pFiltro; estado.v2.aberta = ''; pintar(); }
    else if ((b = perto('[data-v2p-tipo]'))) { estado.v2.tipo = estado.v2.tipo === b.dataset.v2pTipo ? '' : b.dataset.v2pTipo; pintar(); }
    else if (perto('[data-v2p-filtros]')) { estado.v2.filtros = !(estado.v2.filtros || estado.vaga); if (!estado.v2.filtros) { estado.v2.tipo = ''; estado.vaga = ''; } pintar(); }
    else if ((b = perto('[data-v2p-mostrar]'))) { const k = b.dataset.v2pMostrar; estado.v2.mostrar[k] = k === 'meuAniv' ? !estado.v2.mostrar[k] : true; pintar(); }
    else if ((b = perto('[data-v2p-aula]'))) { const feita = b.getAttribute('aria-pressed') !== 'true'; b.classList?.toggle('ok', feita); gravar({ acao: 'aula_feita', aula_id: b.dataset.v2pAula, feita }, feita ? 'Aula concluída.' : 'Aula desmarcada.'); }
    else if (perto('[data-v2p-pedir-trilha]')) pedirTrilha();
    else if ((b = perto('[data-v2pj-abre]'))) abrirProjeto(b.dataset.v2pjAbre, b.dataset.forcar === '1');
    else if ((b = perto('[data-v2pj-vista]'))) { estado.v2.vista = b.dataset.v2pjVista; estado.v2.mais = ''; pintar(); }
    else if (perto('[data-v2pj-encerrados]')) { Object.assign(estado.v2, { filtro: 'concluidos', vista: 'cartoes', mais: '' }); pintar(); }
    else if (perto('[data-pj2-ajuda]')) { estado.ajuda = !estado.ajuda; pintar(); }
    else if ((b = perto('[data-v2pj-painel]'))) { const k = b.dataset.v2pjPainel; estado.v2.painel = estado.v2.painel === k ? '' : k; pintar(); }
    else if ((b = perto('[data-v2pj-campo]'))) { const k = b.dataset.v2pjCampo, v = b.dataset.valor || ''; estado.v2[k] = estado.v2[k] === v ? '' : v; pintar(); }
    else if ((b = perto('[data-v2pj-mais]'))) { estado.v2.mais = estado.v2.mais === b.dataset.v2pjMais ? '' : b.dataset.v2pjMais; pintar(); }
    else if ((b = perto('[data-v2pj-tempo]'))) { Object.assign(estado.v2, { vista: 'tempo', mais: '' }); estado.projSel = b.dataset.v2pjTempo; pintar(); }
    else if ((b = perto('[data-v2pj-etapa]'))) marcarEtapa(b);
    else if ((b = perto('[data-v2pj-concluir]'))) concluirEtapa(b);
    else if ((b = perto('[data-v2pj-nova-etapa]'))) novaEtapa(b.dataset.v2pjNovaEtapa, d);
    else if (perto('[data-vp-fechar]')) fechar();
    else if (perto('[data-vp-ajuda]')) { estado.ajuda = !estado.ajuda; pintar(); }
    else if ((b = perto('[data-vp-aba]'))) trocarAba(b.dataset.vpAba);
    else if (perto('[data-vp-recarregar]')) carregar();
    else if ((b = perto('[data-vp-proj-zoom]'))) { estado.projZoom = b.dataset.vpProjZoom; pintar(); }
    else if ((b = perto('[data-vp-proj-filtro]'))) { estado.projFiltro = b.dataset.vpProjFiltro; pintar(); }
    else if ((b = perto('[data-vp-abrir-form]'))) {
      if (b.dataset.tipo) estado.tipoPedido = b.dataset.tipo; // "O que dá para pedir": o formulário já no tipo escolhido
      abrirForm(b.dataset.vpAbrirForm, b.dataset.vpAbrirForm === 'projeto' ? { inicio: hoje(), fim: somarDias(hoje(), 14), etapas: [{}] } : b.dataset.vpAbrirForm === 'trilha' ? { aulas: [{}] } : b.dataset.vpAbrirForm === 'candidato' && b.dataset.vaga ? { vaga_id: b.dataset.vaga } : null);
    }
    else if (perto('[data-vp-fechar-form]')) { estado.form = ''; estado.editar = null; pintar(); }
    else if ((b = perto('[data-vp-pessoa]'))) { estado.pessoa = b.dataset.vpPessoa; carregar(); }
    else if ((b = perto('[data-vp-periodo]'))) { estado.periodo = b.dataset.vpPeriodo; carregar(); }
    else if ((b = perto('[data-vp-ref-ir]'))) { estado.ref = b.dataset.vpRefIr; carregar(); }
    else if ((b = perto('[data-vp-mes-ir]'))) { estado.mes = b.dataset.vpMesIr; carregar(); }
    else if ((b = perto('[data-vp-carga-semana]'))) { const n = Number(b.dataset.vpCargaSemana), base = d.cargaSemana?.semana || hoje(); estado.semanaCarga = n ? somarDias(base, n) : ''; d.cargaSemana = null; pintar(); carregarCarga(); }
    else if ((b = perto('[data-vp-semana]'))) { const n = Number(b.dataset.vpSemana); estado.semana = n ? somarDias(d.semana || hoje(), n) : ''; carregar(); }
    else if ((b = perto('[data-vp-pedido]'))) gravar({ acao: 'pedido_status', id: b.dataset.vpPedido, status: b.dataset.status }, 'Pedido atualizado.');
    else if ((b = perto('[data-vp-demanda]'))) {
      // A demanda vive no quadro de Solicitações com o id "vybe:<id>" (contrato do servidor, PR #542).
      const bruto = String(b.dataset.vpDemanda), lista = typeof DADOS_DEMANDAS !== 'undefined' && Array.isArray(DADOS_DEMANDAS) ? DADOS_DEMANDAS : [];
      const id = lista.some((x) => String(x.id) === bruto) ? bruto : bruto.startsWith('vybe:') ? bruto : 'vybe:' + bruto;
      if (typeof window.openItemWorkspace === 'function') window.openItemWorkspace(id);
    }
    else if ((b = perto('[data-vp-filtro-pedidos]'))) { estado.filtroPedidos = b.dataset.vpFiltroPedidos; pintar(); }
    else if ((b = perto('[data-vp-cal]'))) { const n = Number(b.dataset.vpCal), base = /^\d{4}-\d{2}$/.test(estado.calMes) ? estado.calMes : hoje().slice(0, 7); estado.calMes = n ? andarMes(base, n) : ''; pintar(); }
    else if ((b = perto('[data-vp-ver-pesquisa]'))) { estado.pesquisaVer = b.dataset.vpVerPesquisa; pintar(); }
    else if ((b = perto('[data-vp-encerrar-pesquisa]'))) {
      if (typeof confirm === 'function' && !confirm('Encerrar a pesquisa agora? Ninguém mais consegue responder.')) return;
      gravar({ acao: 'pesquisa_encerrar', id: b.dataset.vpEncerrarPesquisa }, 'Pesquisa encerrada.');
    }
    else if ((b = perto('[data-vp-editar-projeto]'))) abrirForm('projeto', (d.projetos || []).find((p) => p.id === b.dataset.vpEditarProjeto));
    else if ((b = perto('[data-vp-editar-trilha]'))) abrirForm('trilha', (d.trilhas || []).find((x) => x.id === b.dataset.vpEditarTrilha));
    else if ((b = perto('[data-vp-editar-vaga]'))) abrirForm('vaga', (d.vagas || []).find((x) => x.id === b.dataset.vpEditarVaga));
    else if ((b = perto('[data-vp-editar-candidato]'))) abrirForm('candidato', (d.candidatos || []).find((x) => x.id === b.dataset.vpEditarCandidato));
    else if ((b = perto('[data-vp-editar-documento]'))) { abrirForm('documento', (d.documentos || []).find((x) => x.id === b.dataset.vpEditarDocumento)); if (b.dataset.foco) estado.janela?.querySelector?.(`[data-vp-form="documento"] [name="${b.dataset.foco}"]`)?.focus?.(); }
    else if (perto('[data-vp-nova-etapa]')) acrescentar('[data-vp-etapas]', linhaEtapa({ inicio: hoje(), fim: somarDias(hoje(), 3) }, d.pessoas));
    else if (perto('[data-vp-trilha-modelo]')) { const m = window.VybePessoasCalculos?.TRILHA_PADRAO; abrirForm('trilha', m ? { nome: m.nome, descricao: m.descricao, aulas: m.aulas.map((x) => ({ ...x })) } : { aulas: [{}] }); }
    else if (perto('[data-vp-nova-aula]')) acrescentar('[data-vp-aulas]', linhaAula({}, estado.janela.querySelectorAll('.vp-aula-form').length));
    else if ((b = perto('[data-vp-remover-linha]'))) b.parentElement?.remove?.();
  }
  // Linha que abre no lugar: troca só o atributo, para a abertura animar. `forcar` (vindo da fala ou de "Pede ação")
  // abre mesmo que um filtro esteja escondendo a linha.
  function abrirLinha(id, forcar = false) {
    estado.v2.aberta = !forcar && estado.v2.aberta === String(id) ? '' : String(id);
    const linhas = () => [...(estado.janela?.querySelectorAll?.('.v2p-linha') || [])];
    if (forcar && !linhas().some((l) => l.dataset.linha === estado.v2.aberta)) { Object.assign(estado.v2, { filtro: '', tipo: '', busca: '' }); pintar(); }
    for (const l of linhas()) {
      const ab = l.dataset.linha === estado.v2.aberta;
      l.setAttribute('aria-expanded', String(ab));
      const seta = l.querySelector('.v2p-seta');
      if (seta) { seta.setAttribute('aria-expanded', String(ab)); seta.setAttribute('aria-label', String(seta.getAttribute('aria-label') || '').replace(/^(Abrir|Fechar)/, ab ? 'Fechar' : 'Abrir')); }
      if (ab && forcar) l.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    }
  }
  // "Também no RH": abre (ou fecha) uma das partes que saíram do alto da tela.
  function verNoRh(v, ds = {}) {
    estado.v2.ver = v && estado.v2.ver === v && ds.filtro == null && !ds.form ? '' : v;
    if (ds.filtro != null) estado.filtroPedidos = ds.filtro;
    estado.form = ds.form || (estado.v2.ver === 'prazos' ? 'prazos' : estado.form === 'pedido' ? 'pedido' : '');
    pintar();
    estado.janela?.querySelector?.('[data-v2p-secao]')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }
  function pedirTrilha() {
    const leitura = trocarAba('rh');
    Object.assign(estado, { form: 'pedido', editar: null, tipoPedido: 'outro', pedidoTitulo: 'Trilha na Academy: ' });
    pintar();
    return leitura;
  }
  // Busca: redesenha só a lista, para o campo não perder o foco enquanto a pessoa digita.
  function aoDigitar(e) {
    const t = e.target; if (!t?.dataset || !('v2pBusca' in t.dataset)) return;
    estado.v2.busca = t.value; estado.v2.aberta = '';
    const alvo = estado.janela?.querySelector?.('[data-v2p-lista]'), d = estado.dados[estado.aba], f = LISTA_V2[estado.aba];
    if (alvo && d && f) alvo.outerHTML = f(d); else pintar();
  }
  function aoMudar(e) {
    const t = e.target, ds = t?.dataset || {};
    if ('vpMes' in ds) { estado.mes = t.value; carregar(); }
    else if ('vpProjSel' in ds) { estado.projSel = t.value; pintar(); }
    else if ('vpRef' in ds) { estado.ref = t.value; carregar(); }
    else if ('vpVaga' in ds) { estado.vaga = t.value; pintar(); }
    else if (ds.vpMover) gravar({ acao: 'candidato_mover', id: ds.vpMover, etapa: t.value }, 'Candidato movido.');
    else if (ds.vpEtapa) gravar({ acao: 'etapa_feita', id: ds.vpEtapa, feita: t.checked }, t.checked ? 'Etapa feita.' : 'Etapa reaberta.');
    else if (ds.vpAula) gravar({ acao: 'aula_feita', aula_id: ds.vpAula, feita: t.checked }, t.checked ? 'Aula concluída.' : 'Aula desmarcada.');
    else if ('vpPerfilPessoa' in ds) {
      // Preenche com o que já está salvo, para o Salvar não apagar uma data sem querer.
      const p = (estado.dados.rh?.perfis || []).find((x) => x.pessoa_id === t.value) || {}, form = t.closest('form');
      for (const k of ['entrada', 'saida']) { const i = form?.querySelector(`[name="${k}"]`); if (i) i.value = p[k] || ''; }
      const nasc = /^\d{4}-\d{2}-\d{2}/.test(p.nascimento || '') ? p.nascimento : '', poe = (k, v) => { const i = form?.querySelector(`[name="${k}"]`); if (i) i.value = v; };
      const caixa = form?.querySelector('.vp-aniv'); if (caixa) caixa.outerHTML = campoAniversario(nasc, 'Aniversário');
      else { poe('nasc_ano', nasc.slice(0, 4)); poe('nasc_dia', nasc ? String(Number(nasc.slice(8, 10))) : ''); poe('nasc_mes', nasc ? String(Number(nasc.slice(5, 7))) : ''); }
    }
    else if ('vpTipoPedido' in ds) {
      // Férias ou folga: primeiro e último dia (obrigatórios); os outros tipos: data desejada.
      estado.tipoPedido = t.value;
      const form = t.closest('form'), ferias = t.value === 'ferias', f = form?.querySelector('.vp-ferias'), dz = form?.querySelector('.vp-desejada');
      if (f) { f.hidden = !ferias; for (const i of f.querySelectorAll('input')) i.required = ferias; }
      if (dz) dz.hidden = ferias;
    }
  }
  function aoEnviar(e) { const form = e.target?.closest?.('form[data-vp-form]'); if (!form) return; e.preventDefault(); enviar(form, e.submitter); }
  const visivel = (el) => Boolean(el.getClientRects?.().length);
  function aoTeclar(e) {
    // Baralho do RH: as setas passam de um pedido para o outro (fora de campo de texto).
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && estado.raiz && estado.aba === 'rh' && !e.defaultPrevented && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') && estado.janela?.querySelector?.('.v2p-baralho')
      && ![...document.querySelectorAll(ACIMA)].some((el) => !estado.raiz.contains?.(el) && visivel(el))) { e.preventDefault(); moverBaralho(estado.v2.carta + (e.key === 'ArrowRight' ? 1 : -1)); return; }
    if (e.key !== 'Escape' || !estado.raiz || e.defaultPrevented) return;
    if ([...document.querySelectorAll(ACIMA)].some((el) => !estado.raiz.contains?.(el) && visivel(el))) return;
    e.preventDefault(); e.stopPropagation();
    if (estado.form) { estado.form = ''; estado.editar = null; pintar(); return; }
    if (estado.ajuda) { estado.ajuda = false; pintar(); return; }
    fechar();
  }

  // ---------- API ----------
  function abrir(aba = 'produtividade', opcoes = {}) {
    estado.soAbas = Array.isArray(opcoes.abas) && opcoes.abas.length ? new Set(opcoes.abas) : null; estado.rotulo = opcoes.rotulo || '';
    if (!estado.raiz) {
      estado.antes = document.activeElement || null;
      const raiz = document.createElement('div'), janela = document.createElement('section');
      raiz.className = 'vp-camada';
      janela.id = 'vv-pessoas'; janela.className = 'vp-janela';
      janela.setAttribute('role', 'dialog'); janela.setAttribute('aria-modal', 'true'); janela.setAttribute('aria-labelledby', 'vp-titulo');
      raiz.append(janela);
      raiz.addEventListener('click', aoClicar); raiz.addEventListener('change', aoMudar); raiz.addEventListener('input', aoDigitar); raiz.addEventListener('submit', aoEnviar);
      document.body.append(raiz);
      Object.assign(estado, { raiz, janela });
    }
    const leitura = trocarAba(String(aba || 'produtividade'));
    estado.janela.querySelector?.('[role="tab"][aria-selected="true"]')?.focus?.();
    return leitura;
  }
  function fechar() {
    const { raiz, antes } = estado; if (!raiz) return;
    Object.assign(estado, { raiz: null, janela: null, antes: null, form: '', editar: null, ajuda: false });
    raiz.remove();
    if (antes?.isConnected) antes.focus?.();
  }
  const aberto = () => Boolean(estado.raiz);
  async function carga(semana) {
    const d = await pedir('GET', { aba: 'projetos', semana: semana || '' });
    return { semana: d.semana, fim: d.fim, capacidade: d.capacidade, pessoas: d.carga || [] };
  }

  // Atalho "Nova solicitação ao RH" do Hoje: abre o RH já com o formulário (o form sobrevive à leitura).
  function novoPedido() {
    const leitura = abrir('rh');
    estado.form = 'pedido'; estado.editar = null;
    return Promise.resolve(leitura).then(() => { estado.janela?.querySelector?.('[data-vp-form="pedido"] select')?.focus?.(); });
  }

  window.addEventListener('keydown', aoTeclar, true);
  window.VybePessoas = { abrir, fechar, aberto, carga, novoPedido, _teste: { eventosDoMes, nascimentoDoForm, andarMes, dataFalada, ver: verNoRh, v2: (m) => { Object.assign(estado.v2, m); pintar(); } } };
})();
