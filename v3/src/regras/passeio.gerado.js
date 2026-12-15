// GERADO por v3/gerar-regras.mjs a partir de vybe-mundo-tutorial.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
export const PASSOS_DO_PASSEIO = [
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
];
