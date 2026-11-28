// vybe-mundo-tutorial.js — o VYBES apresenta o Vybe OS (Irecity) para quem chega. Ninguém fica perdido.
//
// Cinco peças, todas faladas pelo VYBES (a bolinha lilás-laranja):
//   · Boas-vindas com os três temas (boasVindas): antes de tudo, a pessoa escolhe a cara do Vybe OS (vybe-tema.js).
//   · Tutorial de cada tela (registrarTelas, tela): o roteiro da tela, na primeira vez que ela abre. Os roteiros
//     moram em vybe-mundo-tutorial-roteiros.js; o mecanismo é o do passeio.
//   · Passeio de boas-vindas (iniciar): escurece a tela, acende um recorte em volta de cada parte do HUD
//     e explica em uma ou duas frases. Só na primeira vez de cada pessoa; { forcar: true } refaz.
//   · Dica de primeira vez (dica(id)): balão curto ancorado no que acabou de abrir, com "Entendi",
//     "Ver de novo depois" e "Não mostrar mais dicas". Já vista, não aparece; { forcar: true } mostra sempre.
//     Só começam depois do passeio (visto, pulado ou fechado com Esc); pedidas juntas, entram em fila.
//   · Ajuda do VYBES (ajuda()): reabre o tutorial da tela atual; sem roteiro na tela, abre a janela para rever o
//     passeio, os tutoriais e qualquer dica, ligar e desligar as dicas e escolher o tema de novo.
//
// O que o VYBES diz mora em VybeTutorial.CONTEUDO (logo abaixo): é o lugar de revisar e editar os textos
// e os alvos, sem mexer no resto. "{nome}" vira o primeiro nome da pessoa.
//
// Memória: só no navegador, em localStorage "vybe.tour.<id da pessoa>" (operadorDoTopo; sem ela, "anon").
// Nada vai ao servidor. O Sair do painel apaga as chaves "vybe*": quem sair e entrar de novo pode rever
// o passeio — aceito de propósito.
//
// Visual em vybe-mundo-tutorial.css (classes .vv-tour*), acima do HUD e das janelas (z-index 2000).
// O DOM é montado com createElement e textContent (nada de innerHTML): texto de conteúdo nunca vira HTML.
(() => {
  const G = typeof window !== 'undefined' ? window : globalThis;
  const doc = G.document;
  const PREFIXO = 'vybe.tour.';
  const ATRASO_DICA = 450; // ms: o módulo que acabou de abrir termina de entrar antes do balão medir o alvo
  const ESPERAS = 8; // tentativas de 750 ms esperando o operadorDoTopo depois do login (a equipe chega depois da sessão)
  const MARGEM = 12, VAO = 14, FOLGA = 8; // px: borda da tela, balão ↔ alvo, recorte em volta do alvo
  const PRIMEIRO_PASSEIO = 'boas-vindas'; // as dicas só começam depois dele (visto, pulado ou fechado com Esc)

  // ======================================================================================
  // CONTEÚDO — o que o VYBES fala. Edite aqui.
  //   alvo: seletor CSS (ou lista: vale o primeiro visível). Sem alvo, o balão fica no centro.
  //   lado: lado preferido do balão (direita, esquerda, baixo, cima); se não couber, procura outro.
  //   area: 'livre' recorta a parte do mapa que o HUD deixa livre (para o passo do mapa).
  //   variantes: [{ se: seletor, titulo, texto }] — a primeira cujo seletor está visível vence.
  //   marca: id(s) de dica que o passo já explicou (contam como vistas quando o passo aparece).
  //   so: 'dono' — a dica só aparece na lista da Ajuda para os sócios (body.eh-dono).
  // ======================================================================================
  const CONTEUDO = {
    passeios: {
      'boas-vindas': {
        titulo: 'Boas-vindas ao Vybe OS',
        resumo: 'O seu dia, o menu, as ferramentas, o Centro e onde me chamar.',
        passos: [
          { id: 'oi', alvo: null, titulo: 'Boas-vindas ao Vybe OS',
            texto: 'Oi, {nome}. Eu sou o VYBES, e vou te mostrar a casa nova: o Vybe OS abre no seu dia, e cada módulo do menu ocupa a tela inteira.' },
          { id: 'hoje', alvo: '#vv-hoje', lado: 'direita', titulo: 'Seu dia',
            texto: 'Esse é o seu dia: o que vence hoje, o que está atrasado e o que vem nos próximos dias. Quando não souber por onde começar, comece por aqui.',
            variantes: [{ se: '#vv-hoje .vv-seg', titulo: 'Seu painel',
              texto: 'Esse é o seu painel. Para os sócios ele abre em Agência, a visão de dono da produção, e no seletor aqui em cima você troca para Minhas tarefas.' }] },
          { id: 'dock', alvo: '.vv-trilho', lado: 'direita', titulo: 'O dock',
            texto: 'Essa barra é o dock. Cada botão abre uma área de trabalho, e o que está marcado é onde você está agora.' },
          { id: 'criar', alvo: '.vv-trilho-btn[data-trilho="criar"]', lado: 'direita', titulo: 'Criar',
            texto: 'Precisa cadastrar um conteúdo ou uma demanda nova? É aqui, no Criar.' },
          { id: 'ferramentas', alvo: '.vv-barra-topo .vv-ferramentas', lado: 'baixo', titulo: 'Ferramentas',
            texto: 'Aqui em cima ficam as ferramentas: buscar qualquer coisa (⌘K ou Ctrl+K), avisos, a conversa da equipe, suas notas e a sua conta, onde também se troca o tema.' },
          { id: 'vistas', alvo: '.vv-barra-topo .vv-vistas', lado: 'baixo', titulo: 'Cidade, Prédio e Cérebro',
            texto: 'Aqui você troca o que vê: a Cidade, o Prédio da Vybe, onde cada andar é um setor com os agentes dele, e o Cérebro, com tudo o que eu sei e consulto antes de agir.' },
          { id: 'mapa', alvo: ['[data-trilho="centro"]', '.vv-trilho > .sx-mais'], titulo: 'O Centro', // no tablet o Centro pode estar no "Mais" do menu (frente s-x)
            texto: 'No Centro fica o Prédio da Vybe com a loja de cada cliente em volta. As bolinhas mostram o status das peças de cada um; clique na loja para abrir o cliente.' },
          { id: 'voz', alvo: '.vv-chamada', lado: 'cima', marca: 'chamada', titulo: 'Barra de voz',
            texto: 'Essa é a barra de voz. Por ela você entra no Escritório, fala com quem está na mesma sala, põe uma música e chama alguém para perto.' },
          { id: 'vybes', alvo: '.vv-trilho-btn[data-trilho="vybes"]', lado: 'direita', titulo: 'Fale comigo',
            texto: 'Quer pedir alguma coisa? Escreva em Pergunte ao VYBES, no seu painel, ou aperte este botão: é só me chamar.' },
          { id: 'fim', alvo: null, titulo: 'Pronto',
            texto: 'Pronto, {nome}. Quando você abrir alguma coisa pela primeira vez eu apareço com uma dica curta, e qualquer dúvida é só apertar o ? no topo.' },
        ],
      },
    },
    // Ordem dos grupos na Ajuda.
    grupos: ['Dock', 'Topo', 'Mapa e prédio', 'Telas'],
    dicas: {
      'trilho:gestao': { grupo: 'Dock', so: 'dono', titulo: 'Gestão da Vybe', alvo: ['.vv-gestao .vv-g-abas', '.vv-trilho-btn[data-trilho="gestao"]'],
        texto: 'Essa é a Gestão, só para os sócios. Nas abas você vê o agora, a semana, os clientes, o time e os bots, e o histórico com a projeção das próximas semanas.' },
      'trilho:tarefas': { grupo: 'Dock', titulo: 'Minhas tarefas', alvo: '.vv-trilho-btn[data-trilho="tarefas"]',
        texto: 'Essa é a sua fila, separada pelo que fazer: o que está em execução, o que sai hoje e o que voltou com ajuste. Clique numa peça para abrir tudo dela.' },
      'trilho:gestor': { grupo: 'Dock', titulo: 'Gestor', alvo: '.vv-trilho-btn[data-trilho="gestor"]',
        texto: 'O Gestor mostra a operação inteira: prioridades, prazos e quanto cada pessoa ainda aguenta. É daqui que se distribui o trabalho.' },
      'trilho:direcao': { grupo: 'Dock', titulo: 'Direção de arte', alvo: '.vv-trilho-btn[data-trilho="direcao"]',
        texto: 'Aqui a direção de arte acompanha a régua de entregas de cada pessoa: o que vence, o que está em alerta e o que espera aprovação.' },
      'trilho:agenda': { grupo: 'Dock', titulo: 'Agenda da Produção', alvo: '.vv-trilho-btn[data-trilho="agenda"]',
        texto: 'Essa é a agenda da Produção: as captações de cada dia, com o cliente e as peças de cada gravação. Ela é a mesma agenda do Google da Vybe.' },
      'trilho:clientes': { grupo: 'Dock', titulo: 'Clientes', alvo: '.vv-trilho-btn[data-trilho="clientes"]',
        texto: 'Aqui está cada cliente ativo, com as peças em aberto, os heads e o cérebro dele. Se já sabe o nome, comece pela busca.' },
      'trilho:equipe': { grupo: 'Dock', titulo: 'Equipe', alvo: '.vv-trilho-btn[data-trilho="equipe"]',
        texto: 'Aqui você vê quem está online e em qual sala: vá até a pessoa ou chame para a sua. Conversa, recados e missões também ficam aqui; Ranking, Conquistas e Loja estão no dock.' },
      'trilho:jogos': { grupo: 'Dock', titulo: 'Jogos', alvo: '.vv-trilho-btn[data-trilho="jogos"]',
        texto: 'Para o intervalo: sinuca, xadrez, pôquer, dominó, dama, jogo da velha e truco com quem estiver online.' },
      'trilho:predio': { grupo: 'Dock', titulo: 'Prédio da Vybe', alvo: '.vv-trilho-btn[data-trilho="predio"]',
        texto: 'Esse é o Prédio da Vybe. Cada andar é um setor, com os agentes que trabalham nele e as salas da equipe.' },
      'trilho:perfil': { grupo: 'Dock', titulo: 'Seu perfil', alvo: '.vv-trilho-btn[data-trilho="perfil"]',
        texto: 'Esse é o seu perfil: nível, VybeCoins, a meta da semana, o que você ganhou, conquistas, inventário e os números do seu trabalho.' },
      'trilho:vybes': { grupo: 'Dock', titulo: 'VYBES', alvo: '.vv-trilho-btn[data-trilho="vybes"]',
        texto: 'Essa é a minha central: aqui você fala comigo por voz ou por escrito. Eu faço o que você pedir, dentro do que você tem permissão para fazer.' },
      'vista:predio': { grupo: 'Mapa e prédio', titulo: 'O Elevador', alvo: ['#vv-placa .vv-elevador-lista', '#vv-placa'], lado: 'esquerda',
        texto: 'Esse é o Elevador: cada andar aparece com a cor da situação dele. Clique para entrar no andar e passe o mouse num agente para ver o que ele está fazendo.' },
      'ferr:camadas': { grupo: 'Topo', titulo: 'Camadas do mapa', alvo: '#vv-placa', lado: 'esquerda',
        texto: 'Aqui você escolhe o que aparece no mapa. Na Prospecção entram as empresas que ainda não são clientes, filtradas pelo CRM: sem contato, em contato, disseram sim ou disseram não.' },
      'ferr:conversa': { grupo: 'Topo', titulo: 'Conversa da equipe', alvo: ['section.vv-conversa', '[data-ferr="conversa"]'], lado: 'esquerda',
        texto: 'Aqui ficam a conversa da sala em que você está e os recados que deixaram para você. Nas duas abas dá para escrever.' },
      'ferr:whatsapp': { grupo: 'Topo', titulo: 'WhatsApp da Vybe', alvo: ['#vv-whatsapp', '[data-ferr="whatsapp"]'], lado: 'esquerda',
        texto: 'Aqui estão os grupos internos e os dos clientes de que você participa, com as menções a você numa aba só, e eu aviso quando chega mensagem nova. Por enquanto é só para ler: para responder, use o seu WhatsApp.' },
      // porAba (auditoria 15/11, item 35): a dica do setor só vale com a barra de abas à vista (a janela com o setor
      // inteiro). Aberta por um item do dock (uma aba só, sem barra), vale a dica da aba que está na tela
      // ('pessoas:<aba>'); aba sem dica própria não mostra nada.
      pessoas: { grupo: 'Topo', titulo: 'Pessoas', alvo: ['#vv-pessoas .d3p-abas', '#vv-pessoas .vp-abas'], lado: 'esquerda',
        porAba: { selecionada: '#vv-pessoas [role="tab"][aria-selected="true"]', atributo: 'data-vp-aba' },
        texto: 'Aqui fica o setor de Pessoas: o seu mês de produtividade, o RH, os projetos pontuais e a Academy. O score sai das demandas do painel, sem nada para preencher, e no botão de interrogação eu explico cada aba.' },
      'pessoas:produtividade': { grupo: 'Telas', titulo: 'Produtividade', alvo: '#vv-pessoas .vp-topo', lado: 'baixo',
        texto: 'Aqui fica o seu mês de produtividade: entregas no prazo, volume contra a meta do cargo e o que está atrasado na fila. O score sai das demandas do painel, sem nada para preencher.' },
      'pessoas:rh': { grupo: 'Telas', titulo: 'Pedidos e calendário', alvo: '#vv-pessoas .vp-topo', lado: 'baixo',
        texto: 'Aqui você pede ao RH férias, folga, documento ou reembolso, com o prazo de resposta de cada tipo, e vê os aniversários e as férias do time.' },
      'pessoas:projetos': { grupo: 'Telas', titulo: 'Projetos pontuais', alvo: '#vv-pessoas .vp-topo', lado: 'baixo',
        texto: 'Aqui ficam os projetos fora do mensal (evento, lançamento, site), com etapas, responsáveis e datas. Dá para ver em cartões ou na linha do tempo.' },
      'pessoas:academy': { grupo: 'Telas', titulo: 'Academy', alvo: '#vv-pessoas .vp-topo', lado: 'baixo',
        texto: 'Aqui ficam as trilhas de aprendizado do time: as aulas de cada uma e o que foi atribuído a você.' },
      'ferr:aparencia': { grupo: 'Topo', titulo: 'Aparência', alvo: '.vv-menu-tema-linha', lado: 'esquerda',
        texto: 'Aqui você troca o tema: Fumê, Claro, Escuro ou Auto, que segue o seu computador. Em Mais ajustes dá para reduzir o movimento da tela.' },
      'ferr:conta': { grupo: 'Topo', titulo: 'Sua conta', alvo: '.vv-menu-conta:not(.vv-menu-tema)', lado: 'esquerda',
        texto: 'Aqui ficam a sua conta, com perfil e senha, o botão de atualizar os dados do painel e o Sair.' },
      chamada: { grupo: 'Mapa e prédio', titulo: 'Barra de voz', alvo: '.vv-chamada', lado: 'cima',
        texto: 'Essa é a voz, como no Discord: cada sala é uma conversa, e no botão de pessoas você vê quem está em cada sala e entra com um clique. Microfone, câmera, música e TV ficam aqui também.' },
      decorar: { grupo: 'Mapa e prédio', titulo: 'Decorar a sua sala', alvo: '#vv-decorar', lado: 'esquerda',
        texto: 'Escolha um móvel do inventário e solte na sala; arraste para mudar de lugar, R gira e Delete guarda. Nada vale até apertar Salvar.' },
      andar: { grupo: 'Mapa e prédio', titulo: 'Dentro do andar', alvo: '#mundo-andar .andar-topo', lado: 'baixo',
        texto: 'Aqui dentro você vê todo mundo que está no andar. Clique numa sala para entrar: a voz liga só com quem estiver na mesma sala.' },
      cliente: { grupo: 'Mapa e prédio', titulo: 'Ficha do cliente', alvo: '#vv-placa', lado: 'esquerda',
        texto: 'Essa é a ficha do cliente: onde ele fica, o que está em aberto e o que está atrasado. Em Abrir o cliente você vê tudo dele.' },
      'cerebro-cliente': { grupo: 'Telas', titulo: 'Cérebro do cliente', alvo: null,
        texto: 'Esse é o cérebro do cliente: tudo o que eu sei dele, em nove áreas, cada uma com o agente que cuida dela. Clique numa área para ver de onde veio cada informação.' },
      // evitar: a ação principal do cabeçalho da tela ("Marcar captação" na Agenda, "+ Nova demanda" nas Demandas, "Novo
      // cliente" nos Clientes) fica logo à esquerda do alvo; o balão não pode abrir em cima dela (re-auditoria de 10/11/2026).
      // Terceira rodada: nem em cima de nenhum outro controle da tela ("Completar" nos Clientes, o menu da Conta no
      // celular), do dock lateral ou da barra de baixo; sem lado livre, o balão vai para a vaga livre mais perto do alvo.
      // O seletor que começa com "body.mundo-modulo" é o dos controles comuns da tela: sem vaga nenhuma (tela cheia de
      // botões), o balão fica onde cobre menos deles, e nunca sobre os demais (ação do cabeçalho, docks).
      // Quarta rodada (11/11/2026): mesmo assim, em tela cheia de botões (Painel, Demandas, Agenda, Clientes, Conta no
      // celular) o balão de 320×245 cobria algum. `compacta`: título e "Entendi" numa linha, a frase curta em até duas e
      // os outros dois botões numa linha pequena; o lugar é uma vaga sem controle nenhum, a mais perto do alvo, e sem
      // vaga, o cabeçalho da janela, em cima do título (texto, nunca controle); sem isso também (um menu cheio por cima),
      // espera escondida até ter lugar. Ver colocarCompacta.
      modulo: { grupo: 'Telas', titulo: 'Tela de trabalho', alvo: '.vv-canto-modulo', lado: 'esquerda', compacta: true,
        textoCurto: 'Ela ocupa a tela toda. Esc ou o × voltam para o seu dia.',
        evitar: ['.p-head-acoes', '.vb-cabecalho-acoes', '.client-module-actions', '.quadro-novo', '.vb-botao.principal', '.workspace-heading :is(button, summary, a)', '.prod-v2-head :is(button, summary, a)', '.cli-aviso-acao', '.conta-barra :is(button, a)',
          'body.mundo-modulo :is(.container, [id^="painel-"]) :is(button, a[href], summary, input, select, textarea, [role="button"])', '.vv-trilho', '.vv-dock-salas'],
        texto: 'Você abriu uma tela de trabalho: ela ocupa a tela toda. Esc ou o × voltam para o seu dia.' },
    },
  };

  // ---------- quem é a pessoa e o que ela já viu ----------
  function quem() {
    let p = null, s = null;
    try { p = typeof operadorDoTopo === 'function' ? operadorDoTopo() : null; } catch { p = null; }
    try { s = typeof pessoaLogada === 'function' ? pessoaLogada() : null; } catch { s = null; }
    const id = p && p.id != null && String(p.id) !== '' ? String(p.id) : 'anon';
    const nome = String(p?.name || p?.nome || s?.nome || s?.name || '').trim().split(/\s+/)[0] || '';
    // Paulo, 03/11/2026: o VYBES trata os quatro donos por "senhor"; o resto da equipe, pelo nome.
    const DONOS = ['paulo', 'vinicius', 'ewerton', 'deivid'];
    const chave = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (DONOS.includes(chave)) return { id, nome: 'senhor', esperando: !p && Boolean(s) };
    return { id, nome, esperando: !p && Boolean(s) };
  }
  const vazio = () => ({ v: 1, passeios: {}, dicas: {}, semDicas: false });
  function ler(id = quem().id) {
    try {
      const e = JSON.parse(G.localStorage?.getItem(PREFIXO + id) || 'null');
      if (e && typeof e === 'object') return { ...vazio(), ...e, passeios: { ...(e.passeios || {}) }, dicas: { ...(e.dicas || {}) }, semDicas: e.semDicas === true };
    } catch { /* armazenamento ilegível: começa do zero */ }
    return vazio();
  }
  function mudar(fn, id = quem().id) {
    const e = ler(id); fn(e);
    try { G.localStorage?.setItem(PREFIXO + id, JSON.stringify(e)); } catch { /* navegador sem armazenamento: vale só nesta abertura */ }
    return e;
  }
  const agora = () => new Date().toISOString();
  // "Oi, {nome}." vira "Oi, Paulo." ou, sem nome, "Oi."
  const comNome = (t, nome) => String(t || '').replace(/(,\s*)?\{nome\}/g, (_, v) => (nome ? (v || '') + nome : ''));

  // ---------- DOM ----------
  function h(tag, props = {}, ...filhos) {
    const el = doc.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const f of filhos.flat(Infinity)) if (f != null && f !== false) el.append(f);
    return el;
  }
  const botao = (cls, rotulo, acao, extra = {}) => h('button', { type: 'button', class: cls, onclick: acao, ...extra }, rotulo);
  const cabeca = (sub) => h('div', { class: 'vv-tour-cabeca' },
    h('span', { class: 'vv-tour-avatar', 'aria-hidden': 'true' }, h('i')),
    h('span', { class: 'vv-tour-quem' }, h('b', {}, 'VYBES'), sub ? h('small', {}, sub) : null));

  let raiz = null;
  function raizDoTutorial() {
    if (!raiz || raiz.isConnected === false) { raiz = h('div', { class: 'vv-tour-raiz' }); doc.body.append(raiz); }
    raiz.classList.toggle('vv-tour-quieto', quieto());
    return raiz;
  }
  // "Reduzir movimento": o do sistema, o da Aparência do painel (body[data-motion=reduce]) ou a classe.
  function quieto() {
    const b = doc.body;
    if (b?.dataset?.motion === 'reduce' || b?.classList?.contains('reduzir-movimento')) return true;
    try { return Boolean(G.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches); } catch { return false; }
  }

  // ---------- alvos ----------
  function visivel(el) {
    if (!el || el.isConnected === false) return false;
    if (el.closest?.('[hidden]')) return false;
    if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect?.();
    if (!r || r.width < 2 || r.height < 2) return false;
    const W = G.innerWidth || 0, H = G.innerHeight || 0;
    const dir = r.right ?? r.left + r.width, baixo = r.bottom ?? r.top + r.height;
    if (dir <= 0 || baixo <= 0 || r.left >= W || r.top >= H) return false;
    try {
      const cs = G.getComputedStyle?.(el);
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05)) return false;
    } catch { /* sem estilo calculado: vale o retângulo */ }
    return true;
  }
  function acharAlvo(alvo) {
    for (const sel of [].concat(alvo || [])) {
      let lista = [];
      try { lista = [...doc.querySelectorAll(sel)]; } catch { lista = []; }
      const el = lista.find((x) => !x.closest?.('.vv-tour-raiz') && visivel(x));
      if (el) return el;
    }
    return null;
  }
  const px = (n) => Math.round(n) + 'px';
  const lim = (v, a, z) => Math.max(a, Math.min(z, v));
  function estilo(el, s) { for (const [k, v] of Object.entries(s)) if (el.style[k] !== v) el.style[k] = v; }
  function caixaDe(el, p = {}) {
    const W = G.innerWidth || 0, H = G.innerHeight || 0;
    if (p.area === 'livre') {
      let esq = 0, dir = 0;
      try { const cs = G.getComputedStyle(doc.body); esq = parseFloat(cs.getPropertyValue('--vv-livre-esq')) || 0; dir = parseFloat(cs.getPropertyValue('--vv-livre-dir')) || 0; } catch { /* sem área livre medida */ }
      const l = esq + 24, t = 84, r = W - dir - 24, b = H - 110;
      if (r - l >= 200 && b - t >= 160) return { left: l, top: t, width: r - l, height: b - t };
      return { left: W * 0.15, top: H * 0.2, width: W * 0.7, height: H * 0.5 };
    }
    const r = el.getBoundingClientRect();
    const l = Math.max(4, r.left - FOLGA), t = Math.max(4, r.top - FOLGA);
    const dir = Math.min(W - 4, (r.right ?? r.left + r.width) + FOLGA), baixo = Math.min(H - 4, (r.bottom ?? r.top + r.height) + FOLGA);
    return { left: l, top: t, width: Math.max(0, dir - l), height: Math.max(0, baixo - t) };
  }
  // O que o balão não pode cobrir (`evitar` da dica: seletores): só o que está visível na tela agora.
  function caixasAEvitar(seletores) {
    const fora = [];
    for (const sel of [].concat(seletores || [])) {
      let lista = [];
      try { lista = [...doc.querySelectorAll(sel)]; } catch { lista = []; }
      for (const el of lista) {
        if (el.closest?.('.vv-tour-raiz') || !visivel(el)) continue;
        const r = el.getBoundingClientRect();
        // fora da tela não atrapalha; do tamanho da tela é região, não botão
        const W = G.innerWidth || 0, H = G.innerHeight || 0;
        if (W && H && (r.top >= H || r.left >= W || (r.bottom ?? r.top + r.height) <= 0 || r.width * r.height > W * H * 0.35) && !el.matches?.('.vv-trilho')) continue;
        fora.push({ left: r.left, top: r.top, right: r.right ?? r.left + r.width, bottom: r.bottom ?? r.top + r.height, peso: String(sel).startsWith('body.mundo-modulo') ? 1 : 1000 });
      }
    }
    return fora;
  }
  // Balão ao lado do alvo: o lado pedido, senão direita, baixo, esquerda, cima; nada cabendo, dentro do recorte.
  // `evitar` (caixas): um lado que cobriria uma delas perde a vez; se todo lado que cabe cobre, o balão desce até
  // passar da caixa, embaixo do alvo.
  function colocarBalao(b, c, preferido, evitar = []) {
    const W = G.innerWidth || 0, H = G.innerHeight || 0;
    const bw = b.offsetWidth || 320, bh = b.offsetHeight || 180;
    let x, y, lado = 'centro', bico = 0;
    if (!c) { x = (W - bw) / 2; y = (H - bh) / 2; }
    else {
      const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
      const yLado = lim(cy - bh / 2, MARGEM, H - bh - MARGEM), xLado = lim(cx - bw / 2, MARGEM, W - bw - MARGEM);
      const lugares = {
        direita: [c.left + c.width + VAO, yLado, c.left + c.width + VAO + bw <= W - MARGEM],
        esquerda: [c.left - VAO - bw, yLado, c.left - VAO - bw >= MARGEM],
        baixo: [xLado, c.top + c.height + VAO, c.top + c.height + VAO + bh <= H - MARGEM],
        cima: [xLado, c.top - VAO - bh, c.top - VAO - bh >= MARGEM],
      };
      const sobre = (o, bx, by) => bx < o.right + 4 && bx + bw > o.left - 4 && by < o.bottom + 4 && by + bh > o.top - 4;
      const cobre = (bx, by) => evitar.some((o) => sobre(o, bx, by));
      const ordem = [preferido, 'direita', 'baixo', 'esquerda', 'cima'];
      lado = ordem.find((l) => lugares[l]?.[2] && !cobre(lugares[l][0], lugares[l][1])) || ordem.find((l) => lugares[l]?.[2]) || 'dentro';
      if (lado === 'dentro') { x = xLado; y = lim(c.top + c.height - bh - 16, MARGEM, H - bh - MARGEM); }
      else {
        [x, y] = lugares[lado];
        if (cobre(x, y)) {
          const livre = Math.max(c.top + c.height, ...evitar.filter((o) => sobre(o, xLado, o.top)).map((o) => o.bottom)) + VAO;
          if (livre + bh <= H - MARGEM) { lado = 'baixo'; x = xLado; y = livre; }
        }
        // Ainda em cima de algum controle: a vaga livre mais perto do alvo, na tela toda; sem vaga, onde cobre menos.
        if (cobre(x, y)) {
          const quantos = (bx, by) => evitar.reduce((n, o) => n + (sobre(o, bx, by) ? o.peso || 1 : 0), 0);
          let melhor = { x, y, n: quantos(x, y), d: 0 };
          for (let by = MARGEM; by <= H - bh - MARGEM; by += 12) for (let bx = MARGEM; bx <= W - bw - MARGEM; bx += 12) {
            const d = Math.abs(bx + bw / 2 - cx) + Math.abs(by + bh / 2 - cy);
            if (!melhor.n && d >= melhor.d && melhor.d) continue;
            const n = quantos(bx, by);
            if (n < melhor.n || (n === melhor.n && melhor.d && d < melhor.d) || (n === melhor.n && !melhor.d && n === 0)) melhor = { x: bx, y: by, n, d };
          }
          if (melhor.d) { x = melhor.x; y = melhor.y; lado = y >= c.top + c.height ? 'baixo' : x + bw <= c.left ? 'esquerda' : y + bh <= c.top ? 'cima' : 'dentro'; }
        }
      }
      bico = lado === 'direita' || lado === 'esquerda' ? lim(cy - y, 22, bh - 22) : lim(cx - x, 22, bw - 22);
    }
    estilo(b, { left: px(x), top: px(y) });
    b.style.setProperty?.('--bico', px(bico));
    if (b.getAttribute('data-lado') !== lado) b.setAttribute('data-lado', lado);
  }

  // ---------- teclado, redimensionar e o relógio de reposicionar (só enquanto algo está aberto) ----------
  let ouvindo = false, relogio = null, quadro = false;
  function atualizarOuvidos() {
    const sim = Boolean(passeio || dicaAtual || ajudaAtual || boasVindasAtual);
    if (sim && !ouvindo) {
      G.addEventListener?.('keydown', aoTeclar, true); G.addEventListener?.('resize', aoMudarTela);
      relogio = G.setInterval?.(reposicionar, 400); ouvindo = true;
    } else if (!sim && ouvindo) {
      G.removeEventListener?.('keydown', aoTeclar, true); G.removeEventListener?.('resize', aoMudarTela);
      G.clearInterval?.(relogio); relogio = null; ouvindo = false;
    }
  }
  function aoMudarTela() {
    if (quadro) return; quadro = true;
    const prox = G.requestAnimationFrame ? (f) => G.requestAnimationFrame(f) : (f) => G.setTimeout(f, 16);
    prox(() => { quadro = false; reposicionar(true); });
  }
  // A dica que espera escondida (sem vaga, coberta ou com a gaveta aberta) confere a cada 2 s, não a cada 400 ms: cada
  // conferência mede todos os controles da tela e mostra e esconde o balão para medir. Parado na Agenda com a dica
  // esperando, eram 1.780 ms de recálculo de estilo em 10 s contra 127 ms sem ela (auditoria 15/11/2026). Mudar o
  // tamanho da tela confere na hora.
  let tique = 0;
  function reposicionar(agora) {
    if (doc?.hidden) return; // aba escondida: ninguém vê o balão; a volta repõe no tique seguinte (frente portras)
    tique++;
    if (passeio) posicionarPasseio();
    if (dicaAtual && (agora === true || !dicaAtual.balao.hidden || tique % 5 === 0)) posicionarDica();
  }
  const engolir = (e) => { e.preventDefault?.(); e.stopPropagation?.(); e.stopImmediatePropagation?.(); };
  const ehCampo = (el) => Boolean(el?.closest?.('input, textarea, select, [contenteditable="true"]'));
  function prenderFoco(e, lista) {
    const f = lista.filter((x) => x && !x.disabled && !x.hidden && x.isConnected !== false);
    if (!f.length) return;
    const i = f.indexOf(doc.activeElement);
    const alvo = e.shiftKey ? (i <= 0 ? f[f.length - 1] : f[i - 1]) : (i < 0 || i === f.length - 1 ? f[0] : f[i + 1]);
    engolir(e); alvo.focus?.({ preventScroll: true });
  }
  // O Esc é de quem está por cima (ajuda → passeio → dica) e não chega ao mapa nem ao módulo.
  function aoTeclar(e) {
    const k = e.key;
    if (boasVindasAtual) { teclaNasBoasVindas(e); return; }
    if (ajudaAtual) {
      // Painel, não janela por cima de tudo: o Tab sai dele normalmente; o Esc fecha.
      if (k === 'Escape') { engolir(e); fecharAjuda(); }
      return;
    }
    if (passeio) {
      if (k === 'Escape') { engolir(e); fecharPasseio(true); }
      else if (k === 'Tab') prenderFoco(e, [passeio.el.pular, passeio.el.voltar, passeio.el.proximo, passeio.el.maisAjuda]);
      else if (!ehCampo(e.target) && k === 'ArrowRight') { engolir(e); proximo(); }
      else if (!ehCampo(e.target) && k === 'ArrowLeft') { engolir(e); voltar(); }
      return;
    }
    if (dicaAtual && k === 'Escape') { engolir(e); fecharDica('entendi'); }
  }

  // ======================================================================================
  // PASSEIO
  // ======================================================================================
  let passeio = null, tentativas = 0, esperando = null;
  function iniciar({ forcar = false, passeio: qual = 'boas-vindas', daAjuda = false } = {}) {
    const def = CONTEUDO.passeios[qual];
    if (!def || passeio || boasVindasAtual || !doc?.body) return false;
    if (doc.body.classList?.contains('auth-pending')) return false;
    const eu = quem();
    // Logou mas a equipe ainda não chegou: espera um pouco para não guardar como "anon".
    // (O roteiro de tela não espera: ele só é conferido depois do passeio, quando a espera do login já passou.)
    if (eu.esperando && !forcar && !def.tela && tentativas < ESPERAS) {
      tentativas++; G.clearTimeout?.(esperando);
      esperando = G.setTimeout?.(() => { esperando = null; iniciar({ forcar, passeio: qual }); }, 750);
      return false;
    }
    tentativas = 0;
    // Primeiro a escolha do tema (uma vez por navegador); ao fechar, ela chama o passeio de novo.
    if (!forcar && qual === PRIMEIRO_PASSEIO && precisaBoasVindas() && boasVindas()) return true;
    // Já viu o passeio: confere se a tela que está aberta tem tutorial para mostrar.
    if (!forcar && ler(eu.id).passeios[qual]) { if (qual === PRIMEIRO_PASSEIO) agendarConferir(400); return false; }
    // Roteiro de tela: sem nenhuma parte dela à vista (ainda desenhando), não abre nem conta como visto.
    if (def.tela && !def.passos.some((p) => p.alvo && acharAlvo(p.alvo))) return false;
    cancelarDica(); fecharDica('depois'); fecharAjuda(false);

    const el = {};
    el.titulo = h('h2', { class: 'vv-tour-titulo', id: 'vv-tour-titulo' });
    el.texto = h('p', { class: 'vv-tour-texto', id: 'vv-tour-texto' });
    el.conta = h('span', { class: 'vv-tour-conta' });
    el.anuncio = h('p', { class: 'vv-tour-so-leitor', 'aria-live': 'polite', 'aria-atomic': 'true' });
    el.pular = botao('vv-tour-pular', 'Pular', () => fecharPasseio(true), { 'data-tour': 'pular' });
    el.voltar = botao('vv-tour-sec', 'Voltar', () => voltar(), { 'data-tour': 'voltar' });
    el.proximo = botao('vv-tour-principal', 'Próximo', () => proximo(), { 'data-tour': 'proximo' });
    // Aberto pela Ajuda: um caminho para a janela com todo o resto (outros tutoriais, dicas, tema).
    el.maisAjuda = daAjuda ? botao('vv-tour-link', 'Ver toda a ajuda', () => { fecharPasseio(false); ajuda({ painel: true }); }, { 'data-tour': 'toda-ajuda' }) : null;
    el.luz = h('div', { class: 'vv-tour-luz vazia', 'aria-hidden': 'true' });
    el.balao = h('section', { class: 'vv-tour-balao', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'vv-tour-titulo', 'aria-describedby': 'vv-tour-texto', tabindex: '-1' },
      h('span', { class: 'vv-tour-bico', 'aria-hidden': 'true' }),
      cabeca(def.titulo), el.titulo, el.texto,
      h('div', { class: 'vv-tour-rodape' },
        h('span', { class: 'vv-tour-esq' }, el.conta, el.pular),
        h('span', { class: 'vv-tour-acoes' }, el.voltar, el.proximo)),
      el.maisAjuda ? h('div', { class: 'vv-tour-mais' }, el.maisAjuda) : null,
      el.anuncio);
    // O fundo segura os cliques: durante o passeio nada abre por baixo sem querer.
    el.tela = h('div', { class: 'vv-tour', 'data-modo': 'passeio' }, h('div', { class: 'vv-tour-fundo' }), el.luz, el.balao);
    // O clique no passeio não chega à página: um menu aberto (Conta, Avisos, Chat) não fecha por "clique fora" enquanto
    // o VYBES explica as partes dele.
    for (const tipo of ['click', 'pointerdown', 'mousedown', 'touchstart']) el.tela.addEventListener?.(tipo, (ev) => ev.stopPropagation?.());
    raizDoTutorial().append(el.tela);
    // O roteiro da tela já explica algumas dicas de primeira vez: contam como vistas.
    const cobre = def.tela ? (TELAS.find((t) => t.id === def.tela)?.cobre || []) : [];
    if (cobre.length) mudar((e) => { for (const id of cobre) e.dicas[id] ||= agora(); }, eu.id);
    passeio = { qual, def, i: -1, eu, el, focoAntes: doc.activeElement };
    atualizarOuvidos();
    irPara(0, 1);
    if (passeio) G.setTimeout?.(() => passeio?.el.tela.classList.add('vv-tour-anda'), 30); // transições só depois do 1º lugar
    return true;
  }
  const passoValido = (p) => !p.alvo || Boolean(acharAlvo(p.alvo));
  // Procura, na direção pedida, o próximo passo cujo alvo está na tela. Passou do último: concluiu.
  function irPara(i, dir) {
    const passos = passeio.def.passos;
    for (; i >= 0 && i < passos.length; i += dir) if (passoValido(passos[i])) { passeio.i = i; pintarPasso(); return true; }
    if (dir > 0) fecharPasseio(true);
    return false;
  }
  function proximo() { if (passeio) irPara(passeio.i + 1, 1); }
  function voltar() { if (passeio && passeio.i > 0) irPara(passeio.i - 1, -1); }
  function variante(p) {
    for (const v of p.variantes || []) if (v.se && acharAlvo(v.se)) return { titulo: v.titulo || p.titulo, texto: v.texto || p.texto };
    return { titulo: p.titulo, texto: p.texto };
  }
  function pintarPasso() {
    const { def, i, eu, el } = passeio;
    const v = variante(def.passos[i]);
    const validos = def.passos.map((p, j) => (passoValido(p) || j === i ? j : -1)).filter((j) => j >= 0);
    const n = validos.indexOf(i) + 1, total = validos.length;
    const primeiro = validos[0] === i, ultimo = validos[validos.length - 1] === i;
    const texto = comNome(v.texto, eu.nome);
    el.titulo.textContent = v.titulo;
    el.texto.textContent = texto;
    el.conta.textContent = `${n} de ${total}`;
    el.voltar.hidden = primeiro;
    el.pular.hidden = ultimo;
    el.proximo.textContent = ultimo ? 'Concluir' : 'Próximo';
    el.anuncio.textContent = `Passo ${n} de ${total}. ${v.titulo}. ${texto}`;
    el.balao.setAttribute('data-passo', def.passos[i].id || String(i));
    // O passo que já explicou uma coisa conta como a dica dela (a barra de voz não ganha dica repetida).
    const marca = [].concat(def.passos[i].marca || []);
    if (marca.length) mudar((e) => { for (const id of marca) e.dicas[id] ||= agora(); }, eu.id);
    posicionarPasseio();
    el.proximo.focus?.({ preventScroll: true });
  }
  function posicionarPasseio() {
    const { def, i, el } = passeio; const p = def.passos[i];
    const alvo = p.alvo ? acharAlvo(p.alvo) : null;
    const c = alvo ? caixaDe(alvo, p) : null; // alvo sumiu no meio do passo: balão no centro, sem pular sozinho
    const W = G.innerWidth || 0, H = G.innerHeight || 0;
    const luz = c || { left: W / 2, top: H / 2, width: 0, height: 0 };
    estilo(el.luz, { left: px(luz.left), top: px(luz.top), width: px(luz.width), height: px(luz.height) });
    el.luz.classList.toggle('vazia', !c);
    colocarBalao(el.balao, c, p.lado);
  }
  // Concluir, Pular e Esc marcam como visto: dá para rever pela Ajuda.
  function fecharPasseio(marcar) {
    if (!passeio) return;
    const { qual, eu, el, focoAntes } = passeio;
    passeio = null;
    if (marcar) mudar((e) => { e.passeios[qual] = agora(); }, eu.id);
    // Acabou o passeio de boas-vindas: a tela que está aberta não emenda outro tutorial agora.
    if (qual === PRIMEIRO_PASSEIO) { const t = telaAtual(); if (t) telasAdiadas.add(t); }
    el.tela.remove();
    atualizarOuvidos();
    if (focoAntes && focoAntes.isConnected !== false) focoAntes.focus?.({ preventScroll: true });
  }

  // ======================================================================================
  // DICAS
  // ======================================================================================
  let dicaAtual = null, dicaPendente = null, pendenteId = '';
  const adiadas = new Set(); // "Ver de novo depois": volta na próxima abertura do painel
  // Dicas pedidas juntas (ex.: o botão do dock e o "módulo aberto") entram em fila: uma de cada vez.
  const fila = [];
  function cancelarPendente() { if (dicaPendente) G.clearTimeout?.(dicaPendente); dicaPendente = null; pendenteId = ''; }
  function cancelarDica() { cancelarPendente(); fila.length = 0; }
  // Primeiro o passeio: antes de a pessoa ver (ou pular) as boas-vindas, nenhuma dica aparece por cima dele.
  function podeMostrar(id) {
    const e = ler();
    if (CONTEUDO.passeios[PRIMEIRO_PASSEIO] && !e.passeios[PRIMEIRO_PASSEIO]) return false;
    return !(e.semDicas || e.dicas[id] || adiadas.has(id));
  }
  function podeMostrarAlguma() {
    const e = ler();
    return !(CONTEUDO.passeios[PRIMEIRO_PASSEIO] && !e.passeios[PRIMEIRO_PASSEIO]) && !e.semDicas;
  }
  let forcarPendente = false;
  function agendar(id, ms, forcar = false) {
    cancelarPendente(); pendenteId = id; forcarPendente = forcar;
    dicaPendente = G.setTimeout?.(() => { dicaPendente = null; pendenteId = ''; mostrarDica(id, forcarPendente); }, ms);
  }
  function proximaDaFila() { while (fila.length) { const id = fila.shift(); if (podeMostrar(id)) { agendar(id, 300); return; } } }
  // Dica com porAba: a barra de abas à vista vale a dica do setor (id); sem ela, a da aba selecionada ('id:aba'), se
  // existir. Devolve o id que vale ou '' (nenhuma dica para esta tela).
  function dicaDaAba(id) {
    const d = CONTEUDO.dicas[id];
    if (!d?.porAba) return id;
    if (d.alvo && acharAlvo(d.alvo)) return id;
    let el = null;
    try { el = doc.querySelector(d.porAba.selecionada); } catch { el = null; }
    const aba = el?.getAttribute?.(d.porAba.atributo) || '';
    return aba && CONTEUDO.dicas[`${id}:${aba}`] ? `${id}:${aba}` : '';
  }
  function dica(id, { forcar = false } = {}) {
    const d = CONTEUDO.dicas[id];
    if (!d || passeio || ajudaAtual || boasVindasAtual || !doc?.body) return false;
    if (!forcar) {
      if (dicaAtual?.id === id || pendenteId === id || fila.includes(id)) return true;
      // Com porAba, a que já foi vista é decidida na hora de mostrar (a da aba pode ser outra).
      if (!(d.porAba ? podeMostrarAlguma() : podeMostrar(id))) return false;
      if (dicaAtual || pendenteId) { fila.push(id); return true; }
    }
    agendar(id, forcar ? 0 : ATRASO_DICA, forcar);
    return true;
  }
  function mostrarDica(id, forcar = false) {
    let d = CONTEUDO.dicas[id];
    if (!d || passeio || ajudaAtual || boasVindasAtual) return;
    // A tela aberta tem tutorial ainda não visto: ele explica; a dica não aparece por cima (um tutorial de cada vez).
    if (!forcar && roteiroPendente()) { agendarConferir(60); return; }
    if (d.porAba) {
      // A aba à vista decide (item 35). Pedida pela Ajuda (forcar) sem a tela aberta, vale a do setor.
      const qual = dicaDaAba(id);
      if (!qual && !forcar) { proximaDaFila(); return; }
      if (qual && qual !== id) {
        if (!forcar && !podeMostrar(qual)) { proximaDaFila(); return; }
        id = qual; d = CONTEUDO.dicas[id];
      } else if (qual === id && !forcar && !podeMostrar(id)) { proximaDaFila(); return; }
    }
    fecharDica('depois', false);
    const eu = quem();
    const alvo = d.alvo ? acharAlvo(d.alvo) : null;
    const anel = alvo ? h('div', { class: 'vv-tour-anel', 'aria-hidden': 'true' }) : null;
    const entendi = botao('vv-tour-principal', 'Entendi', () => fecharDica('entendi'), { 'data-tour': 'entendi' });
    const depois = botao('vv-tour-sec', 'Ver de novo depois', () => fecharDica('depois'), { 'data-tour': 'depois' });
    const nunca = botao('vv-tour-link', 'Não mostrar mais dicas', () => { fecharDica(null); desligarDicas(true); }, { 'data-tour': 'sem-dicas' });
    const balao = d.compacta ? h('section', { class: 'vv-tour-balao vv-tour-dica vv-tour-compacta', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'vv-tour-dica-titulo', 'aria-describedby': 'vv-tour-dica-texto', tabindex: '-1', 'data-dica': id },
      h('div', { class: 'vv-tour-compacta-topo' },
        h('span', { class: 'vv-tour-avatar', 'aria-hidden': 'true' }, h('i')),
        h('h2', { class: 'vv-tour-titulo', id: 'vv-tour-dica-titulo' }, d.titulo),
        entendi),
      h('p', { class: 'vv-tour-texto', id: 'vv-tour-dica-texto', 'aria-live': 'polite' }, comNome(d.textoCurto || d.texto, eu.nome)),
      h('div', { class: 'vv-tour-mais' }, depois, nunca)) : h('section', { class: 'vv-tour-balao vv-tour-dica', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'vv-tour-dica-titulo', 'aria-describedby': 'vv-tour-dica-texto', tabindex: '-1', 'data-dica': id },
      h('span', { class: 'vv-tour-bico', 'aria-hidden': 'true' }),
      cabeca('Dica'),
      h('h2', { class: 'vv-tour-titulo', id: 'vv-tour-dica-titulo' }, d.titulo),
      h('p', { class: 'vv-tour-texto', id: 'vv-tour-dica-texto', 'aria-live': 'polite' }, comNome(d.texto, eu.nome)),
      h('div', { class: 'vv-tour-rodape' }, h('span', { class: 'vv-tour-acoes' }, depois, entendi)),
      h('div', { class: 'vv-tour-mais' }, nunca));
    const r = raizDoTutorial();
    if (anel) r.append(anel);
    r.append(balao);
    dicaAtual = { id, eu, anel, balao, temAlvo: Boolean(alvo), focoAntes: doc.activeElement };
    posicionarDica();
    atualizarOuvidos();
    // Não tira o foco de quem está digitando (busca do módulo que acabou de abrir): o aria-live avisa.
    if (!ehCampo(doc.activeElement)) balao.focus?.({ preventScroll: true });
  }
  // Só escreve hidden quando muda: escrever o mesmo valor a cada conferência também invalida o estilo.
  function esconderDica(d, sim) { if (d.balao.hidden !== sim) d.balao.hidden = sim; if (d.anel && d.anel.hidden !== sim) d.anel.hidden = sim; }
  function posicionarDica() {
    const d = dicaAtual; const def = CONTEUDO.dicas[d.id];
    const alvo = def?.alvo ? acharAlvo(def.alvo) : null;
    if (d.temAlvo && !alvo) { fecharDica('depois'); return; } // o que ela explicava fechou: volta outro dia
    // A gaveta da peça aberta é o que a pessoa está fazendo: a dica não fica por cima dela. Espera escondida e volta
    // quando a gaveta fecha (o relógio de reposicionar passa aqui a cada 400 ms).
    const gaveta = doc.getElementById?.('workspace-drawer');
    const comGaveta = Boolean(gaveta && gaveta.getClientRects?.().length);
    esconderDica(d, comGaveta);
    if (comGaveta) return;
    const c = alvo ? caixaDe(alvo) : null;
    if (d.anel && c) estilo(d.anel, { left: px(c.left), top: px(c.top), width: px(c.width), height: px(c.height) });
    // A compacta explica a tela de trás: com outra janela, menu ou modal por cima da caixa dela, o balão espera escondido.
    if (def?.compacta) {
      const ra = alvo ? alvo.getBoundingClientRect() : null;
      const coberto = Boolean(ra) && !soOsDaFrente([{ left: ra.left, top: ra.top, right: ra.right ?? ra.left + ra.width, bottom: ra.bottom ?? ra.top + ra.height, el: alvo }]).length;
      esconderDica(d, coberto);
      if (!coberto && colocarCompacta(d.balao, c, alvo, c && def?.evitar ? caixasAEvitar(def.evitar) : []) === 'espera') esconderDica(d, true);
    }
    else {
      // Auditoria de 14/11/2026 ("nada cobre"): a dica grande também não fica sobre controle (a busca e os cabeçalhos
      // dos Clientes, o formulário das Automações). Cobrindo algum, ela procura vaga como a compacta e, sem vaga, espera
      // escondida até ter lugar; depois de achar vaga, segue por esse caminho (não pula a cada 400 ms).
      const evitar = c && def?.evitar ? caixasAEvitar(def.evitar) : [];
      if (!d.balao.hasAttribute?.('data-posto')) {
        colocarBalao(d.balao, c, def?.lado, evitar);
        const q = d.balao.getBoundingClientRect?.(); if (!q) return;
        const embaixo = controlesNaTela().filter((o) => o.left < q.right + 4 && o.right > q.left - 4 && o.top < q.bottom + 4 && o.bottom > q.top - 4);
        if (!embaixo.length || !soOsDaFrente(embaixo).length) return;
      }
      const posto = colocarCompacta(d.balao, c, alvo, evitar);
      esconderDica(d, posto === 'espera');
    }
  }
  // ---------- dica compacta: nunca em cima de controle ----------
  // Todo controle à vista conta (botão, link, campo, aba, linha clicável), não só os do `evitar`. Região do tamanho de
  // meia tela (o fundo clicável de uma lista, o mapa) não é controle. Controle de uma tela que ficou por trás de outra
  // janela (a Agenda debaixo do Conteúdo) também não: com o tutorial escondido, nenhum ponto dele fica por cima.
  const CONTROLES = 'button, a[href], summary, input:not([type="hidden"]), select, textarea, [role="button"], [role="tab"], [onclick], [tabindex="0"]';
  // Os controles à vista, só pelo retângulo (barato): { left, top, right, bottom, el }.
  function controlesNaTela() {
    const W = G.innerWidth || 0, H = G.innerHeight || 0, fora = [];
    for (const el of doc.querySelectorAll(CONTROLES)) {
      if (el.closest?.('.vv-tour-raiz')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 3 || r.height < 3 || r.bottom <= 0 || r.right <= 0 || r.top >= H || r.left >= W || r.width * r.height > W * H * 0.35) continue;
      if (!visivel(el)) continue;
      fora.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, el });
    }
    return fora;
  }
  // Fica só o que está por cima de verdade: com o tutorial escondido, algum ponto de uma grade 3×3 dentro do controle é
  // ele mesmo (canto arredondado e rodapé fixo da janela por cima do meio não enganam).
  function soOsDaFrente(lista) {
    if (typeof doc.elementFromPoint !== 'function' || !lista.length) return lista;
    const W = G.innerWidth || 0, H = G.innerHeight || 0;
    const r0 = raiz && raiz.style ? raiz : null, antes = r0 ? r0.style.visibility : '';
    if (r0) r0.style.visibility = 'hidden';
    try {
      return lista.filter((o) => {
        if (!o.el) return true;
        const l = Math.max(0, o.left), t = Math.max(0, o.top), dir = Math.min(W - 1, o.right), bx = Math.min(H - 1, o.bottom);
        for (const fx of [0.15, 0.5, 0.85]) for (const fy of [0.2, 0.5, 0.8]) {
          const e = doc.elementFromPoint(l + (dir - l) * fx, t + (bx - t) * fy);
          if (e && (e === o.el || o.el.contains?.(e))) return true;
        }
        return false;
      });
    } finally { if (r0) r0.style.visibility = antes; }
  }
  // O título da janela aberta: o maior título à vista no alto da tela, à esquerda da caixa de tela cheia/fechar.
  function tituloDaJanela(caixa) {
    const H = G.innerHeight || 0;
    let melhor = null, tam = 0;
    for (const el of doc.querySelectorAll('h1, h2, h3')) {
      if (el.closest?.('.vv-tour-raiz, .vv-trilho') || !visivel(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.top > Math.min(220, H * 0.3) || (caixa && r.left >= caixa.left)) continue;
      const t = parseFloat(G.getComputedStyle(el).fontSize) || 1;
      if (t > tam) { tam = t; melhor = r; }
    }
    return melhor;
  }
  function colocarCompacta(b, c, alvo, evitar = []) {
    const W = G.innerWidth || 0, H = G.innerHeight || 0;
    const todos = controlesNaTela();
    let bw = b.offsetWidth || 360, bh = b.offsetHeight || 110;
    let obst = null; // os da frente, medidos só quando precisa procurar lugar
    const daFrente = () => (obst ||= soOsDaFrente(todos).concat(evitar));
    const sobre = (o, bx, by) => bx < o.right + 4 && bx + bw > o.left - 4 && by < o.bottom + 4 && by + bh > o.top - 4;
    const dentro = (bx, by) => bx >= MARGEM - 0.5 && by >= 3.5 && bx + bw <= W - MARGEM + 0.5 && by + bh <= H - MARGEM + 0.5;
    const cx = c ? c.left + c.width / 2 : W / 2, cy = c ? c.top + c.height / 2 : H / 2;
    // Onde já está continua valendo enquanto nada novo aparecer embaixo (o balão não pula a cada 400 ms).
    const x0 = parseFloat(b.style.left), y0 = parseFloat(b.style.top);
    const assinatura = [W, H, todos.length, Math.round(cx), Math.round(cy)].join(':');
    const postoAntes = b.getAttribute('data-posto');
    if (postoAntes && postoAntes !== 'espera' && Number.isFinite(x0) && Number.isFinite(y0) && dentro(x0, y0) && ((postoAntes !== 'vaga' && b.getAttribute('data-assinatura') === assinatura) || !soOsDaFrente(todos.filter((o) => sobre(o, x0, y0))).concat(evitar).some((o) => sobre(o, x0, y0)))) return postoAntes;
    // Procura de novo com a largura do padrão (a do cabeçalho é estreitada só lá).
    if (b.style.width) { b.style.width = ''; bw = b.offsetWidth || 360; bh = b.offsetHeight || 110; }
    let x = null, y = null, d = Infinity, posto = 'vaga';
    for (let by = MARGEM; by <= H - bh - MARGEM; by += 8) {
      for (let bx = MARGEM; bx <= W - bw - MARGEM; bx += 8) {
        const dist = Math.abs(bx + bw / 2 - cx) + Math.abs(by + bh / 2 - cy);
        if (dist >= d || daFrente().some((o) => sobre(o, bx, by))) continue;
        x = bx; y = by; d = dist;
      }
    }
    // Sem vaga: o cabeçalho da janela, em cima do título e da frase dele (texto, não controle), à esquerda da caixa.
    // No celular a caixa estreita o cabeçalho: o balão fica da largura que sobra à esquerda dela, no alto da janela.
    if (x == null) {
      const caixa = alvo?.getBoundingClientRect?.() || null;
      const t = tituloDaJanela(caixa);
      if (t) {
        const tx = lim(t.left - 10, MARGEM, W - MARGEM - 240);
        const largura = Math.min(bw, (caixa ? caixa.left - 6 : W - MARGEM) - tx);
        if (largura >= 240) {
          b.style.width = px(largura);
          const ah = b.offsetHeight || bh;
          const cobreAqui = (by) => daFrente().reduce((n, o) => n + (tx < o.right + 2 && tx + largura > o.left - 2 && by < o.bottom + 2 && by + ah > o.top - 2 ? 1 : 0), 0);
          let melhor = null;
          for (let by = Math.max(4, Math.min(t.top - 10, H - ah - MARGEM)); by >= 4; by -= 2) {
            const n = cobreAqui(by);
            if (!melhor || n < melhor.n) melhor = { n, by };
            if (!n) break;
          }
          if (melhor && !melhor.n) { x = tx; y = melhor.by; posto = 'cabecalho'; }
          else b.style.width = '';
        }
      }
    }
    // Nem isso (um menu ou outra janela cheia de botões por cima da tela): o balão espera escondido, sem cobrir nada, e
    // volta assim que houver lugar. A dica continua sem marcar como vista.
    if (x == null) { b.setAttribute('data-posto', 'espera'); b.removeAttribute('data-assinatura'); return 'espera'; }
    estilo(b, { left: px(x), top: px(y) });
    b.setAttribute('data-posto', posto); b.setAttribute('data-assinatura', assinatura);
    if (b.getAttribute('data-lado') !== 'centro') b.setAttribute('data-lado', 'centro');
    return posto;
  }
  // motivo: 'entendi' marca como vista; 'depois' guarda para a próxima abertura; null só fecha.
  // seguir: chama a próxima da fila (não quando outra dica já vai tomar o lugar).
  function fecharDica(motivo, seguir = true) {
    const d = dicaAtual; if (!d) return;
    dicaAtual = null;
    d.anel?.remove(); d.balao.remove();
    if (motivo === 'entendi') mudar((e) => { e.dicas[d.id] = agora(); }, d.eu.id);
    else if (motivo === 'depois') adiadas.add(d.id);
    atualizarOuvidos();
    const foco = doc.activeElement;
    if ((!foco || foco === doc.body || foco === d.balao || d.balao.contains?.(foco)) && d.focoAntes && d.focoAntes.isConnected !== false) d.focoAntes.focus?.({ preventScroll: true });
    if (seguir && motivo) proximaDaFila();
  }
  function desligarDicas(sim = true) {
    const e = mudar((x) => { x.semDicas = Boolean(sim); });
    if (sim) { cancelarDica(); fecharDica(null); }
    return e.semDicas;
  }

  // ======================================================================================
  // AJUDA DO VYBES
  // ======================================================================================
  let ajudaAtual = null;
  function ajuda({ painel = false } = {}) {
    if (!doc?.body || boasVindasAtual) return false;
    if (passeio) fecharPasseio(false);
    cancelarDica(); fecharDica('depois');
    if (ajudaAtual) fecharAjuda(false);
    // A Ajuda reabre o tutorial da tela atual (Paulo, 16/11/2026); sem roteiro na tela, ou pedida pelo "Ver toda a
    // ajuda" do próprio tutorial, abre a janela com tudo.
    if (!painel && reverTela()) return true;
    const eu = quem(), e = ler(eu.id), dono = Boolean(doc.body.classList?.contains('eh-dono'));
    const focaveis = [];
    const guardar = (el) => { focaveis.push(el); return el; };
    const linha = (titulo, sub, visto, acao, extra, [sim, nao] = ['Vista', 'Nova']) => guardar(h('button', { type: 'button', class: 'vv-tour-linha', onclick: acao, ...extra },
      h('b', {}, titulo), h('small', {}, sub), h('em', { class: visto ? 'vista' : 'nova' }, visto ? sim : nao)));

    const fechar = guardar(botao('vv-tour-x', '×', () => fecharAjuda(), { 'aria-label': 'Fechar a ajuda', title: 'Fechar (Esc)', 'data-tour': 'fechar-ajuda' }));
    const refazer = guardar(botao('vv-tour-principal', 'Refazer o passeio', () => { fecharAjuda(false); iniciar({ forcar: true }); }, { 'data-tour': 'refazer' }));
    const linhaDoPasseio = ([id, p]) =>
      linha(p.titulo, p.resumo || '', Boolean(e.passeios[id]), () => { fecharAjuda(false); iniciar({ forcar: true, passeio: id }); }, { 'data-tour-passeio': id }, ['Visto', 'Novo']);
    const passeios = Object.entries(CONTEUDO.passeios).filter(([, p]) => !p.tela).map(linhaDoPasseio);
    // Os tutoriais das telas: abrem na hora se a tela estiver aberta; senão, o passo que não acha a parte é pulado.
    const telasDaAjuda = Object.entries(CONTEUDO.passeios).filter(([, p]) => p.tela).map(linhaDoPasseio);
    const tema = G.VybeTema ? guardar(botao('vv-tour-link', 'Escolher o tema', () => { fecharAjuda(false); boasVindas({ forcar: true }); }, { 'data-tour': 'escolher-tema' })) : null;
    const ids = Object.keys(CONTEUDO.dicas).filter((id) => CONTEUDO.dicas[id].so !== 'dono' || dono);
    const grupos = [...new Set([...(CONTEUDO.grupos || []), ...ids.map((id) => CONTEUDO.dicas[id].grupo || 'Outras')])]
      .map((g) => [g, ids.filter((id) => (CONTEUDO.dicas[id].grupo || 'Outras') === g)]).filter(([, l]) => l.length)
      .map(([g, l]) => [h('h4', { class: 'vv-tour-grupo' }, 'Dicas · ' + g), h('div', { class: 'vv-tour-lista' },
        l.map((id) => linha(CONTEUDO.dicas[id].titulo, comNome(CONTEUDO.dicas[id].texto, eu.nome), Boolean(e.dicas[id]), () => { fecharAjuda(false); dica(id, { forcar: true }); }, { 'data-tour-dica': id })))]);
    const chave = guardar(h('input', { type: 'checkbox', 'data-tour': 'chave-dicas', checked: !e.semDicas, onchange: (ev) => desligarDicas(!ev.target.checked) }));
    const zerar = guardar(botao('vv-tour-link', 'Zerar o que já vi', () => { fecharAjuda(false); reset(); ajuda(); }, { 'data-tour': 'zerar' }));
    const novas = Object.keys(CONTEUDO.passeios).filter((id) => !e.passeios[id]).length + ids.filter((id) => !e.dicas[id]).length;

    // Quadro "Janelas do topo" (12/11/2026): a mesma janela da Busca e dos Avisos, embaixo do ícone (o "Mais"), com o
    // nome, a etiqueta e o X no cabeçalho, as dicas em linhas e o pé com "Zerar" e "Refazer o passeio". Sem véu.
    const janela = h('section', { class: 'vv-tour-janela v2aj', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'vv-tour-ajuda-titulo', 'aria-describedby': 'vv-tour-ajuda-texto', tabindex: '-1' },
      h('header', { class: 'vv-tour-janela-topo' },
        h('h2', { class: 'vv-tour-titulo', id: 'vv-tour-ajuda-titulo' }, 'Ajuda'),
        h('span', { class: 'v2aj-etiqueta' + (novas ? ' nova' : '') }, novas ? `${novas} ${novas === 1 ? 'nova' : 'novas'}` : 'tudo visto'),
        fechar),
      h('div', { class: 'v2aj-corpo' },
        h('p', { class: 'vv-tour-texto vv-tour-so-leitor', id: 'vv-tour-ajuda-texto' }, comNome('Oi, {nome}. Aqui você revê o passeio e qualquer dica, quando quiser.', eu.nome)),
        h('label', { class: 'vv-tour-chave' }, chave, h('span', {}, 'Mostrar uma dica quando eu abrir algo pela primeira vez')),
        h('h3', { class: 'vv-tour-secao' }, 'Passeios'), h('div', { class: 'vv-tour-lista' }, passeios),
        telasDaAjuda.length ? [h('h3', { class: 'vv-tour-secao' }, 'Tutorial de cada tela'), h('div', { class: 'vv-tour-lista' }, telasDaAjuda)] : null,
        grupos),
      h('div', { class: 'vv-tour-janela-pe' }, zerar, tema, refazer));
    const tela = h('div', { class: 'vv-tour vv-tour-ajuda', 'data-modo': 'ajuda' }, janela);
    raizDoTutorial().append(tela);
    G.colocarJanelaDoTopo?.(janela, '[data-ferr="ajuda"]');
    doc.addEventListener?.('pointerdown', foraDaAjuda, true);
    ajudaAtual = { tela, janela, focaveis, focoAntes: doc.activeElement };
    atualizarOuvidos();
    janela.focus?.({ preventScroll: true });
    return true;
  }
  // Como as outras janelas do topo, clicar fora fecha (o ícone do "Mais" e a própria janela não contam).
  function foraDaAjuda(ev) {
    if (!ajudaAtual) return;
    if (ev?.target?.closest?.('.vv-tour-ajuda, .vv-mais-menu, [data-ferr="ajuda"], .vv-cel-mais')) return;
    fecharAjuda(false);
  }
  G.addEventListener?.('resize', () => { if (ajudaAtual) G.colocarJanelaDoTopo?.(ajudaAtual.janela, '[data-ferr="ajuda"]'); });
  function fecharAjuda(devolverFoco = true) {
    const a = ajudaAtual; if (!a) return;
    ajudaAtual = null;
    doc.removeEventListener?.('pointerdown', foraDaAjuda, true);
    a.tela.remove();
    atualizarOuvidos();
    if (devolverFoco && a.focoAntes && a.focoAntes.isConnected !== false) a.focoAntes.focus?.({ preventScroll: true });
  }

  // ======================================================================================
  // TUTORIAL DE CADA TELA (Paulo, 16/11/2026: "na primeira vez que a pessoa abre cada tela, o VYBES explica o que é
  // cada coisa ali, apontando para cada parte, em passos curtos"). É o mesmo passeio de cima (recorte, Pular, Voltar,
  // Próximo, Esc e setas), com um roteiro por tela. Os roteiros moram em vybe-mundo-tutorial-roteiros.js e entram por
  // registrarTelas([{ id, nome, se, cobre, passos }]):
  //   se: seletor (ou lista) que só está à vista quando a tela está aberta; a primeira tela da lista que casa vence.
  //   passos: [{ alvo, titulo, texto, lado }], como os do passeio. Passo cujo alvo não está na tela é pulado, sem erro.
  //   cobre: dicas de primeira vez que o roteiro já explica (contam como vistas; não aparecem depois dele).
  // Aparece só na primeira abertura de cada tela, por pessoa (a mesma memória do passeio: passeios["tela:<id>"]).
  // "Não mostrar mais dicas" também desliga os roteiros; a Ajuda do VYBES reabre o da tela atual quando a pessoa quiser.
  // ======================================================================================
  const TELAS = [];
  const passeioDaTela = (id) => 'tela:' + id;
  function registrarTelas(lista) {
    for (const t of [].concat(lista || [])) {
      if (!t || !t.id || !Array.isArray(t.passos)) continue;
      const tela = { id: String(t.id), nome: t.nome || String(t.id), se: t.se, cobre: [].concat(t.cobre || []) };
      const i = TELAS.findIndex((x) => x.id === tela.id);
      if (i >= 0) TELAS[i] = tela; else TELAS.push(tela);
      CONTEUDO.passeios[passeioDaTela(tela.id)] = { tela: tela.id, titulo: tela.nome, resumo: t.resumo || '', passos: t.passos };
    }
    return TELAS.length;
  }
  // A tela que a pessoa está vendo agora ('' quando nenhuma das registradas está à vista).
  function telaAtual() { for (const t of TELAS) if (t.se && acharAlvo(t.se)) return t.id; return ''; }
  // A tela à vista tem roteiro que a pessoa ainda não viu? Enquanto tiver, a dica de primeira vez dá a vez a ele.
  function roteiroPendente() {
    if (!TELAS.length) return '';
    const e = ler();
    if (e.semDicas || (CONTEUDO.passeios[PRIMEIRO_PASSEIO] && !e.passeios[PRIMEIRO_PASSEIO])) return '';
    const id = telaAtual();
    return id && !e.passeios[passeioDaTela(id)] && !telasAdiadas.has(id) ? id : '';
  }
  // A tela em que a pessoa estava quando o passeio de boas-vindas acabou não emenda outro tutorial: fica para a próxima
  // abertura do painel.
  const telasAdiadas = new Set();
  let conferePendente = null, confereTentativas = 0;
  function agendarConferir(ms = 700) {
    if (!TELAS.length) return;
    if (conferePendente) G.clearTimeout?.(conferePendente);
    conferePendente = G.setTimeout?.(() => { conferePendente = null; conferirTela(); }, ms);
  }
  // Quem está no meio de uma ação (o menu de status ou de responsável, a caixa da troca de status, a gaveta da peça) não
  // ganha o roteiro por cima. O fundo do passeio é transparente e segura os cliques: o roteiro abria 700 ms depois do
  // clique que abriu o menu e a escolha seguinte caía no fundo, sem efeito (Reriston, 16/11/2026: "não conseguiu nem
  // mudar o responsável nem o status"). O roteiro espera a janela fechar e entra depois.
  // V2-S (19/11/2026): a pergunta do painel (#cli-pergunta) e a prévia grande (#previa-grande) também são ação em curso.
  const EM_ACAO = ['#status-editor', '#dono-editor', '.status-editor', '#workflow-modal', '#workspace-drawer', '#cartao-rapido', 'dialog[open]', '#cli-pergunta', '#previa-grande'];
  const pessoaEmAcao = () => Boolean(acharAlvo(EM_ACAO));
  // Chamado depois de cada clique (a tela pode ter mudado) e quando o painel abre. Barato: só procura os seletores `se`.
  function conferirTela() {
    if (!doc?.body || passeio || ajudaAtual || boasVindasAtual || !TELAS.length) return false;
    if (doc.body.classList?.contains('auth-pending')) return false;
    const id = roteiroPendente();
    if (!id) { confereTentativas = 0; return false; }
    if (pessoaEmAcao()) { agendarConferir(1200); return false; }
    if (iniciar({ passeio: passeioDaTela(id) })) { confereTentativas = 0; return true; }
    // A tela abriu mas ainda não desenhou as partes: confere de novo, até três vezes.
    if (!passeio && confereTentativas < 3) { confereTentativas++; agendarConferir(900); } else confereTentativas = 0;
    return false;
  }
  doc?.addEventListener?.('click', (ev) => { if (TELAS.length && !passeio && !ev?.target?.closest?.('.vv-tour-raiz')) { confereTentativas = 0; agendarConferir(700); } }, true);
  // Rever o tutorial da tela atual (a Ajuda do VYBES, no menu da Conta). Devolve false quando a tela não tem roteiro.
  function reverTela({ forcar = true } = {}) {
    const id = telaAtual();
    return Boolean(id) && iniciar({ forcar, passeio: passeioDaTela(id), daAjuda: forcar });
  }

  // ======================================================================================
  // BOAS-VINDAS: O VYBES RECEBE QUEM CHEGA E MOSTRA OS TRÊS TEMAS (Paulo, 16/11/2026). Uma tela só, antes do passeio:
  // três cartões com o Hoje em miniatura em cada tema (as mesmas peças, com os tokens do tema: .d3-previa[data-d3-tema]).
  // Passar o mouse acorda a prévia; escolher troca o tema do painel na hora. Aparece uma vez por navegador
  // (VybeTema.jaEscolheu); a Ajuda do VYBES abre de novo. Os temas e a guarda moram em vybe-tema.js.
  // ======================================================================================
  let boasVindasAtual = null;
  const FALA_DO_TEMA = {
    fume: 'Fumê, o padrão da casa: vidro escuro com uma luz quente por trás.',
    claro: 'Claro, então: tudo leve, bom para sala bem iluminada.',
    escuro: 'Escuro: descansa a vista, e de noite ninguém reclama do brilho.',
    auto: 'Sigo o seu computador: claro de dia e escuro quando ele escurecer.',
  };
  const precisaBoasVindas = () => Boolean(G.VybeTema && typeof G.VybeTema.jaEscolheu === 'function' && !G.VybeTema.jaEscolheu());
  // O Hoje em miniatura: menu, janela com saudação e abas, os quatro números, a fila, o laranja, a coluna de consulta
  // e a barra de voz. Só caixas e os números; as cores saem dos tokens do tema da própria prévia.
  function previaDoTema(id) {
    const i = (cls, ...f) => h('i', { class: cls }, f);
    const num = (v, k) => h('span', { class: 'vp-num' + (k ? ' ' + k : '') }, i('vp-rot'), h('b', {}, v), h('span', { class: 'vp-barras' }, i(''), i(''), i(''), i(''), i('')));
    const linha = (k) => h('span', { class: 'vp-lin' }, i('vp-foto'), i('vp-nome'), i('vp-st' + (k ? ' ' + k : '')));
    return h('span', { class: 'd3-previa', 'data-d3-tema': id, 'aria-hidden': 'true' },
      h('span', { class: 'vp-menu' }, i('on'), i(''), i(''), i(''), i(''), i('')),
      h('span', { class: 'vp-jan' },
        h('span', { class: 'vp-topo' }, h('span', { class: 'vp-ola' }, i('vp-t1'), i('vp-t2')), h('span', { class: 'vp-abas' }, i('on'), i(''), i(''))),
        h('span', { class: 'vp-nums' }, num('141', 'r'), num('0'), num('11', 'g'), num('2')),
        h('span', { class: 'vp-meio' },
          h('span', { class: 'vp-folha' }, i('vp-cab'), linha('r'), linha('a'), linha(''), linha('g')),
          h('span', { class: 'vp-laranja' }, i('vp-lr'), h('b', {}, '125'), i('vp-lf'), i('vp-lf c'), h('span', { class: 'vp-lbts' }, i('k'), i('')))),
        h('span', { class: 'vp-lado' }, i('vp-mes'), i('vp-tira'), i('vp-tira'), i('vp-tira'))),
      h('span', { class: 'vp-voz' }, i('k'), i(''), i(''), i(''), i('')));
  }
  function boasVindas({ forcar = false, depois = null } = {}) {
    const VT = G.VybeTema;
    if (!VT || !doc?.body || boasVindasAtual) return false;
    if (!forcar && VT.jaEscolheu()) return false;
    if (doc.body.classList?.contains('auth-pending')) return false;
    cancelarDica(); fecharDica('depois'); fecharAjuda(false);
    if (passeio) fecharPasseio(false);
    const eu = quem();
    let escolha = VT.escolhido();
    const fala = h('p', { class: 'vt-fala', id: 'vt-bv-fala', 'aria-live': 'polite' });
    const cartoes = VT.TEMAS.map((t) => h('button', { type: 'button', class: 'vt-tema', role: 'radio', 'data-tema': t.id, 'data-tour': 'tema-' + t.id, 'aria-checked': 'false', onclick: () => escolher(t.id) },
      previaDoTema(t.id),
      h('span', { class: 'vt-tema-pe' }, h('b', {}, t.nome), h('small', {}, t.resumo)),
      h('i', { class: 'vt-tema-ok', 'aria-hidden': 'true' })));
    const auto = botao('vt-auto', 'Seguir o meu computador', () => escolher('auto'), { role: 'radio', 'aria-checked': 'false', 'data-tema': 'auto', 'data-tour': 'tema-auto', title: 'Claro de dia e escuro de noite, como o sistema do computador' });
    const comecar = botao('vt-principal', 'Começar', () => fecharBoasVindas(true), { 'data-tour': 'comecar' });
    const pular = botao('vt-pular', 'Decidir depois', () => fecharBoasVindas(true), { 'data-tour': 'pular-temas', title: 'Fica como está (Esc)' });
    const nomeDe = (id) => (VT.ROTULOS && VT.ROTULOS[id]) || id;
    function pintar() {
      for (const b of [...cartoes, auto]) b.setAttribute('aria-checked', String(b.getAttribute('data-tema') === escolha));
      fala.textContent = FALA_DO_TEMA[escolha] || '';
      comecar.textContent = escolha === 'auto' ? 'Começar seguindo o computador' : `Começar com o ${nomeDe(escolha)}`;
    }
    function escolher(id) { escolha = id; VT.trocar(id); pintar(); }
    const caixa = h('section', { class: 'vt-caixa', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'vt-bv-titulo', 'aria-describedby': 'vt-bv-texto', tabindex: '-1' },
      h('div', { class: 'vt-cab' },
        h('span', { class: 'vv-tour-avatar vt-avatar', 'aria-hidden': 'true' }, h('i')),
        h('div', { class: 'vt-cab-txt' },
          h('h2', { class: 'vt-titulo', id: 'vt-bv-titulo' }, comNome('Boas-vindas ao Vybe OS, {nome}.', eu.nome)),
          h('p', { class: 'vt-texto', id: 'vt-bv-texto' }, 'Eu sou o VYBES e fico por aqui o tempo todo. Antes de mostrar a casa, escolha a cara dela: são três temas, a tela troca na hora e a escolha vale só para este navegador.'))),
      h('div', { class: 'vt-temas', role: 'radiogroup', 'aria-label': 'Tema do Vybe OS' }, cartoes),
      h('div', { class: 'vt-pe' },
        h('div', { class: 'vt-pe-esq' }, fala, h('small', { class: 'vt-nota' }, 'Para trocar depois: Conta › Aparência.')),
        h('div', { class: 'vt-pe-dir' }, auto, pular, comecar)));
    const telaBv = h('div', { class: 'vv-tour vt-bv', 'data-modo': 'boas-vindas' }, h('div', { class: 'vt-bv-fundo', 'aria-hidden': 'true' }), caixa);
    raizDoTutorial().append(telaBv);
    boasVindasAtual = { tela: telaBv, cartoes, auto, comecar, pular, forcar, depois, escolher, escolhida: () => escolha, focoAntes: doc.activeElement };
    pintar();
    atualizarOuvidos();
    comecar.focus?.({ preventScroll: true });
    return true;
  }
  // Fechar marca que a pessoa já passou pela escolha (Começar, Decidir depois e Esc): não volta a cada entrada.
  function fecharBoasVindas(seguir) {
    const a = boasVindasAtual; if (!a) return;
    boasVindasAtual = null;
    G.VybeTema?.marcarEscolheu?.();
    a.tela.remove();
    atualizarOuvidos();
    if (a.focoAntes && a.focoAntes.isConnected !== false) a.focoAntes.focus?.({ preventScroll: true });
    if (typeof a.depois === 'function') a.depois();
    else if (seguir && !a.forcar) iniciar();
  }
  function teclaNasBoasVindas(e) {
    const a = boasVindasAtual, k = e.key;
    if (k === 'Escape') { engolir(e); fecharBoasVindas(true); return; }
    if (k === 'Tab') { prenderFoco(e, [...a.cartoes, a.auto, a.pular, a.comecar]); return; }
    if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'ArrowDown' || k === 'ArrowUp') {
      const ids = a.cartoes.map((b) => b.getAttribute('data-tema'));
      const i = Math.max(0, ids.indexOf(a.escolhida()));
      const j = (i + (k === 'ArrowRight' || k === 'ArrowDown' ? 1 : ids.length - 1)) % ids.length;
      engolir(e); a.escolher(ids[j]); a.cartoes[j].focus?.({ preventScroll: true });
    }
  }

  // ---------- zerar e fechar ----------
  // Esquece o que a pessoa já viu (passeio, dicas e "não mostrar dicas") neste navegador.
  function reset() {
    const eu = quem();
    try { G.localStorage?.removeItem(PREFIXO + eu.id); } catch { /* sem armazenamento */ }
    adiadas.clear(); telasAdiadas.clear(); cancelarDica(); fecharDica(null);
    if (passeio) fecharPasseio(false);
    return true;
  }
  function fechar() { cancelarDica(); fecharDica(null); fecharAjuda(); if (passeio) fecharPasseio(false); if (boasVindasAtual) fecharBoasVindas(false); }
  function estado() { const eu = quem(); return { pessoa: eu.id, ...ler(eu.id), adiadas: [...adiadas], aberto: boasVindasAtual ? 'boas-vindas' : passeio ? 'passeio' : ajudaAtual ? 'ajuda' : dicaAtual ? 'dica:' + dicaAtual.id : '', passeio: passeio ? passeio.qual : '', tela: telaAtual() }; }

  G.VybeTutorial = { iniciar, dica, ajuda, desligarDicas, reset, fechar, estado, CONTEUDO, registrarTelas, telaAtual, tela: reverTela, conferirTela, boasVindas };
})();
