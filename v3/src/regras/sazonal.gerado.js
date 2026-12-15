// GERADO por v3/gerar-regras.mjs a partir de vybe-sazonal.js e vybe-clientes-cerebro.js. Não editar: mude a fonte e gere de novo.
/* eslint-disable */
const SAZONAL_FIXAS = [
  // ---- JANEIRO ----
  ['01-01', 'Confraternização Universal (Ano Novo)', 'n', 1, 1],
  ['01-01', 'Janeiro Branco — Saúde Mental', 'n', 1, 0],
  ['01-01', 'Dia Mundial da Paz', 'i', 0, 0],
  ['01-06', 'Dia de Reis', 'n', 0, 0],
  ['01-08', 'Dia do Fotógrafo', 'n', 1, 0],
  ['01-11', 'Dia Mundial do Obrigado', 'i', 0, 0],
  ['01-20', 'Dia do Farmacêutico', 'n', 0, 0],
  ['01-20', 'Dia de São Sebastião — feriado no Rio de Janeiro (RJ)', 'm', 0, 0],
  ['01-21', 'Dia Mundial da Religião', 'i', 0, 0],
  ['01-24', 'Dia Nacional do Aposentado', 'n', 0, 0],
  ['01-25', 'Aniversário de São Paulo (SP)', 'm', 0, 0],
  ['01-26', 'Dia Mundial da Educação Ambiental', 'i', 0, 0],
  ['01-27', 'Dia Internacional em Memória do Holocausto', 'i', 0, 0],
  ['01-28', 'Dia Internacional da Proteção de Dados', 'i', 0, 0],
  ['01-30', 'Dia da Saudade', 'n', 1, 0],

  // ---- FEVEREIRO ----
  ['02-01', 'Fevereiro Roxo e Laranja — Lúpus, Alzheimer e Leucemia', 'n', 0, 0],
  ['02-02', 'Dia de Iemanjá', 'e', 1, 0],
  ['02-04', 'Dia Mundial do Câncer', 'i', 1, 0],
  ['02-05', 'Dia Nacional da Mamografia', 'n', 0, 0],
  ['02-11', 'Dia Internacional das Mulheres e Meninas na Ciência', 'i', 0, 0],
  ['02-13', 'Dia Mundial do Rádio', 'i', 0, 0],
  ['02-14', "Dia dos Namorados no exterior (Valentine's Day)", 'i', 1, 0],
  ['02-17', 'Dia do Gato', 'i', 1, 0],
  ['02-19', 'Dia do Esportista', 'n', 0, 0],
  ['02-21', 'Dia Internacional da Língua Materna', 'i', 0, 0],

  // ---- MARÇO ----
  ['03-01', 'Março Lilás — Prevenção do Câncer do Colo do Útero', 'n', 0, 0],
  ['03-01', 'Aniversário do Rio de Janeiro (RJ)', 'm', 0, 0],
  ['03-03', 'Dia Mundial da Vida Selvagem', 'i', 0, 0],
  ['03-04', 'Dia Mundial da Obesidade', 'i', 0, 0],
  ['03-08', 'Dia Internacional da Mulher', 'i', 1, 0],
  ['03-14', 'Dia Nacional dos Animais', 'n', 1, 0],
  ['03-15', 'Dia Mundial do Consumidor', 'i', 1, 0],
  ['03-19', 'Dia de São José', 'n', 0, 0],
  ['03-20', 'Dia Internacional da Felicidade', 'i', 1, 0],
  ['03-21', 'Dia Internacional da Síndrome de Down', 'i', 0, 0],
  ['03-22', 'Dia Mundial da Água', 'i', 1, 0],
  ['03-24', 'Dia Mundial de Combate à Tuberculose', 'i', 0, 0],
  ['03-27', 'Dia Mundial do Teatro', 'i', 0, 0],
  ['03-30', 'Dia Mundial do Transtorno Bipolar', 'i', 0, 0],
  ['03-31', 'Dia da Saúde e Nutrição', 'n', 0, 0],

  // ---- ABRIL ----
  ['04-01', 'Dia da Mentira', 'n', 1, 0],
  ['04-01', 'Abril Azul — Conscientização do Autismo', 'n', 1, 0],
  ['04-02', 'Dia Mundial de Conscientização do Autismo', 'i', 1, 0],
  ['04-07', 'Dia Mundial da Saúde', 'i', 1, 0],
  ['04-08', 'Dia Mundial de Combate ao Câncer', 'i', 0, 0],
  ['04-13', 'Dia do Beijo', 'n', 1, 0],
  ['04-15', 'Dia Mundial do Desenhista', 'n', 1, 0],
  ['04-18', 'Dia Nacional do Livro Infantil', 'n', 0, 0],
  ['04-19', 'Dia dos Povos Indígenas', 'n', 1, 0],
  ['04-21', 'Tiradentes', 'n', 1, 1],
  ['04-22', 'Descobrimento do Brasil', 'n', 0, 0],
  ['04-22', 'Dia Mundial da Terra', 'i', 1, 0],
  ['04-23', 'Dia Mundial do Livro', 'i', 0, 0],
  ['04-28', 'Dia da Educação', 'n', 0, 0],

  // ---- MAIO ----
  ['05-01', 'Dia do Trabalho', 'n', 1, 1],
  ['05-01', 'Maio Amarelo — Segurança no Trânsito', 'n', 1, 0],
  ['05-03', 'Dia Mundial da Liberdade de Imprensa', 'i', 0, 0],
  ['05-08', 'Dia Mundial da Cruz Vermelha', 'i', 0, 0],
  ['05-12', 'Dia Internacional da Enfermagem', 'i', 0, 0],
  ['05-13', 'Dia da Abolição da Escravatura', 'n', 0, 0],
  ['05-15', 'Dia Internacional da Família', 'i', 1, 0],
  ['05-17', 'Dia Mundial da Internet', 'i', 0, 0],
  ['05-18', 'Dia Nacional de Combate ao Abuso e à Exploração Sexual de Crianças e Adolescentes', 'n', 1, 0],
  ['05-22', 'Dia Internacional da Biodiversidade', 'i', 0, 0],
  ['05-25', 'Dia do Orgulho Nerd', 'i', 1, 0],
  ['05-28', 'Dia Internacional de Luta pela Saúde da Mulher', 'i', 0, 0],
  ['05-31', 'Dia Mundial sem Tabaco', 'i', 0, 0],

  // ---- JUNHO ----
  ['06-01', 'Junho Vermelho — Doação de Sangue', 'n', 0, 0],
  ['06-05', 'Dia Mundial do Meio Ambiente', 'i', 1, 0],
  ['06-08', 'Dia Mundial dos Oceanos', 'i', 0, 0],
  ['06-12', 'Dia dos Namorados', 'n', 1, 0],
  ['06-13', 'Dia de Santo Antônio', 'n', 0, 0],
  ['06-14', 'Dia Mundial do Doador de Sangue', 'i', 0, 0],
  ['06-24', 'São João — Festa Junina', 'n', 1, 0],
  ['06-26', 'Dia Internacional de Combate às Drogas', 'i', 0, 0],
  ['06-29', 'São Pedro — encerramento dos festejos juninos', 'n', 1, 0],
  ['06-28', 'Dia Internacional do Orgulho LGBTQIA+', 'i', 1, 0],

  // ---- JULHO ----
  ['07-01', 'Julho Amarelo — Hepatites Virais', 'n', 0, 0],
  ['07-02', 'Independência da Bahia — feriado estadual', 'e', 1, 1],
  ['07-09', 'Revolução Constitucionalista — feriado em São Paulo (SP)', 'm', 0, 0],
  ['07-10', 'Dia da Pizza', 'n', 1, 0],
  ['07-13', 'Dia Mundial do Rock', 'i', 1, 0],
  ['07-14', 'Dia Mundial da Liberdade de Pensamento', 'i', 0, 0],
  ['07-20', 'Dia do Amigo', 'n', 1, 0],
  ['07-25', 'Dia do Escritor', 'n', 0, 0],
  ['07-26', 'Dia dos Avós', 'n', 1, 0],
  ['07-27', 'Dia Nacional de Prevenção de Acidentes de Trabalho', 'n', 0, 0],
  ['07-28', 'Dia do Agricultor', 'n', 1, 0],
  ['07-28', 'Dia Mundial de Combate às Hepatites Virais', 'i', 0, 0],
  ['07-30', 'Dia Internacional da Amizade', 'i', 1, 0],

  // ---- AGOSTO ----
  ['08-01', 'Agosto Dourado — Aleitamento Materno', 'n', 1, 0],
  ['08-01', 'Agosto Lilás — Enfrentamento à Violência contra a Mulher', 'n', 1, 0],
  ['08-05', 'Dia Nacional da Saúde', 'n', 0, 0],
  ['08-07', 'Dia da Lei Maria da Penha', 'n', 0, 0],
  ['08-08', 'Dia Mundial do Gato', 'i', 1, 0],
  ['08-11', 'Dia do Estudante e Dia do Advogado', 'n', 1, 0],
  ['08-12', 'Dia Internacional da Juventude', 'i', 0, 0],
  ['08-19', 'Dia Mundial da Fotografia', 'i', 1, 0],
  ['08-22', 'Dia do Folclore', 'n', 1, 0],
  ['08-25', 'Dia do Soldado', 'n', 0, 0],
  ['08-27', 'Dia do Psicólogo', 'n', 0, 0],
  ['08-31', 'Dia do Nutricionista', 'n', 0, 0],

  // ---- SETEMBRO ----
  ['09-01', 'Setembro Amarelo — Prevenção ao Suicídio', 'n', 1, 0],
  ['09-05', 'Dia da Amazônia', 'n', 0, 0],
  ['09-07', 'Independência do Brasil', 'n', 1, 1],
  ['09-08', 'Dia Mundial da Alfabetização', 'i', 0, 0],
  ['09-10', 'Dia Mundial de Prevenção ao Suicídio', 'i', 1, 0],
  ['09-15', 'Dia do Cliente', 'n', 1, 0],
  ['09-21', 'Dia da Árvore', 'n', 1, 0],
  ['09-21', 'Dia Mundial do Alzheimer', 'i', 0, 0],
  ['09-22', 'Dia Mundial sem Carro', 'i', 0, 0],
  ['09-23', 'Início da Primavera', 'n', 1, 0],
  ['09-27', 'Dia Nacional da Doação de Órgãos', 'n', 0, 0],
  ['09-29', 'Dia Mundial do Coração', 'i', 0, 0],
  ['09-30', 'Dia da Secretária', 'n', 1, 0],

  // ---- OUTUBRO ----
  ['10-01', 'Outubro Rosa — Prevenção do Câncer de Mama', 'n', 1, 0],
  ['10-01', 'Dia Internacional do Idoso', 'i', 0, 0],
  ['10-04', 'Dia Mundial dos Animais', 'i', 1, 0],
  ['10-05', 'Dia Mundial do Professor', 'i', 0, 0],
  ['10-08', 'Dia do Nordestino', 'e', 1, 0],
  ['10-10', 'Dia Mundial da Saúde Mental', 'i', 1, 0],
  ['10-12', 'Dia das Crianças', 'n', 1, 1],
  ['10-12', 'Nossa Senhora Aparecida', 'n', 1, 1],
  ['10-15', 'Dia do Professor', 'n', 1, 0],
  ['10-16', 'Dia Mundial da Alimentação', 'i', 1, 0],
  ['10-18', 'Dia do Médico', 'n', 0, 0],
  ['10-24', 'Dia das Nações Unidas', 'i', 0, 0],
  ['10-28', 'Dia do Servidor Público', 'n', 0, 0],
  ['10-31', 'Halloween — Dia das Bruxas', 'i', 1, 0],

  // ---- NOVEMBRO ----
  ['11-01', 'Novembro Azul — Saúde do Homem', 'n', 1, 0],
  ['11-01', 'Dia Mundial do Veganismo', 'i', 0, 0],
  ['11-02', 'Finados', 'n', 1, 1],
  ['11-14', 'Dia Mundial do Diabetes', 'i', 0, 0],
  ['11-15', 'Proclamação da República', 'n', 1, 1],
  ['11-19', 'Dia da Bandeira', 'n', 0, 0],
  ['11-20', 'Dia da Consciência Negra', 'n', 1, 1],
  ['11-21', 'Dia Mundial da Televisão', 'i', 0, 0],
  ['11-25', 'Dia Internacional pela Eliminação da Violência contra a Mulher', 'i', 1, 0],
  ['11-27', 'Dia Nacional de Combate ao Câncer', 'n', 0, 0],

  // ---- DEZEMBRO ----
  ['12-01', 'Dezembro Vermelho — Prevenção ao HIV e Aids', 'n', 0, 0],
  ['12-01', 'Dia Mundial de Combate à Aids', 'i', 0, 0],
  ['12-03', 'Dia Internacional da Pessoa com Deficiência', 'i', 0, 0],
  ['12-08', 'Dia da Família', 'n', 1, 0],
  ['12-10', 'Dia Internacional dos Direitos Humanos', 'i', 0, 0],
  ['12-13', 'Dia de Santa Luzia', 'n', 0, 0],
  ['12-20', 'Dia Internacional da Solidariedade Humana', 'i', 0, 0],
  ['12-21', 'Início do Verão', 'n', 1, 0],
  ['12-24', 'Véspera de Natal', 'n', 1, 0],
  ['12-25', 'Natal', 'n', 1, 1],
  ['12-31', 'Réveillon — Véspera de Ano Novo', 'n', 1, 0]
];

// As 20 cidades do Territorio de Identidade Irece. Todos sao feriados
// municipais, conferidos um a um em iferiados.com.br em 03/09/2026.
const SAZONAL_CIDADES = [
  ['01-20', 'São Sebastião — Mulungu do Morro', 'm', 0, 1, ''],
  ['01-31', 'Senhor do Bonfim — Ibititá', 'm', 0, 1, ''],
  ['02-24', 'Aniversário de Itaguaçu da Bahia', 'm', 1, 1, ''],
  ['02-25', 'Aniversário de América Dourada', 'm', 1, 1, ''],
  ['02-25', 'Aniversário de São Gabriel', 'm', 1, 1, ''],
  ['03-19', 'São José — João Dourado', 'm', 0, 1, ''],
  ['04-07', 'Aniversário de Cafarnaum', 'm', 1, 1, ''],
  ['04-12', 'Aniversário de Presidente Dutra', 'm', 1, 1, ''],
  ['05-09', 'Aniversário de Barro Alto', 'm', 1, 1, ''],
  ['05-09', 'Aniversário de Lapão', 'm', 1, 1, ''],
  ['05-09', 'Emancipação de João Dourado', 'm', 1, 1, ''],
  ['05-31', 'Emancipação Política de Irecê (1933) — aniversário da cidade', 'm', 1, 1, ''],
  ['06-13', 'Aniversário de Mulungu do Morro', 'm', 1, 1, ''],
  ['06-13', 'Aniversário de Xique-Xique', 'm', 1, 1, ''],
  ['06-24', 'São João Batista — Cafarnaum', 'm', 0, 1, ''],
  ['06-24', 'São João Batista — Gentio do Ouro', 'm', 0, 1, ''],
  ['06-24', 'São João Batista — Ibititá', 'm', 0, 1, ''],
  ['06-24', 'São João Batista — Uibaí', 'm', 0, 1, ''],
  ['06-24', 'São João Batista — Xique-Xique', 'm', 0, 1, ''],
  ['06-29', 'São Pedro — Mulungu do Morro', 'm', 0, 1, ''],
  ['07-09', 'Aniversário de Gentio do Ouro', 'm', 1, 1, ''],
  ['07-16', 'Aniversário de Canarana', 'm', 1, 1, ''],
  ['07-27', 'Aniversário de Jussara', 'm', 1, 1, ''],
  ['08-04', 'São Domingos de Gusmão — padroeiro de Irecê', 'm', 1, 1, ''],
  ['08-09', 'Aniversário de Ipupiara', 'm', 1, 1, ''],
  ['08-12', 'Emancipação de Central', 'm', 1, 1, ''],
  ['08-14', 'Aniversário de Barra do Mendes', 'm', 1, 1, ''],
  ['09-08', 'Nossa Senhora do Perpétuo Socorro — Presidente Dutra', 'm', 0, 1, ''],
  ['09-17', 'Homenagem a Lamarca e Zequinha — Ipupiara', 'm', 0, 1, ''],
  ['09-19', 'Aniversário de Ibipeba', 'm', 1, 1, ''],
  ['09-22', 'Aniversário de Uibaí', 'm', 1, 1, ''],
  ['10-17', 'Aniversário de Ibititá', 'm', 1, 1, ''],
  ['10-31', 'Dia do Evangélico — João Dourado', 'm', 0, 1, ''],
  ['12-08', 'Imaculada Conceição — Mulungu do Morro', 'm', 0, 1, ''],
];

// Datas de profissao. Sao muitas de proposito: o filtro "Profissoes" isola
// elas, e "So as principais" tira as que quase nunca viram post.
const SAZONAL_PROFISSOES = [
  ['01-02', 'Dia do Sanitarista', 'n', 0, 0, 'profissao'],
  ['01-03', 'Dia do Juiz de Menores', 'n', 0, 0, 'profissao'],
  ['01-08', 'Dia Nacional do Fotógrafo', 'n', 1, 0, 'profissao'],
  ['01-09', 'Dia do Astronauta', 'n', 0, 0, 'profissao'],
  ['01-14', 'Dia do Treinador de Futebol', 'n', 0, 0, 'profissao'],
  ['01-15', 'Dia do Cobrador de Ônibus', 'n', 0, 0, 'profissao'],
  ['01-15', 'Dia do Compositor', 'n', 0, 0, 'profissao'],
  ['01-18', 'Dia da Manicure', 'n', 1, 0, 'profissao'],
  ['01-18', 'Dia do Esteticista', 'n', 1, 0, 'profissao'],
  ['01-19', 'Dia do Cabeleireiro', 'n', 1, 0, 'profissao'],
  ['01-20', 'Dia Nacional da Parteira Tradicional', 'n', 0, 0, 'profissao'],
  ['01-20', 'Dia do Farmacêutico e do Bioquímico', 'n', 0, 0, 'profissao'],
  ['01-25', 'Dia do Carteiro', 'n', 0, 0, 'profissao'],
  ['01-27', 'Dia do Orador', 'n', 0, 0, 'profissao'],
  ['01-28', 'Dia Nacional do Auditor Fiscal do Trabalho', 'n', 0, 0, 'profissao'],
  ['01-28', 'Dia do Portuário', 'n', 0, 0, 'profissao'],
  ['01-31', 'Dia do Engenheiro Ambiental', 'n', 0, 0, 'profissao'],
  ['01-31', 'Dia do Mágico', 'n', 0, 0, 'profissao'],
  ['02-01', 'Dia do Publicitário', 'n', 1, 0, 'profissao'],
  ['02-02', 'Dia do Agente Fiscal', 'n', 0, 0, 'profissao'],
  ['02-05', 'Dia do Datiloscopista', 'n', 0, 0, 'profissao'],
  ['02-05', 'Dia do Dermatologista', 'n', 0, 0, 'profissao'],
  ['02-06', 'Dia do Agente de Defesa Ambiental', 'n', 0, 0, 'profissao'],
  ['02-07', 'Dia do Gráfico', 'n', 0, 0, 'profissao'],
  ['02-10', 'Dia do Atleta Profissional', 'n', 0, 0, 'profissao'],
  ['02-11', 'Dia do Zelador', 'n', 0, 0, 'profissao'],
  ['02-16', 'Dia do Repórter', 'n', 0, 0, 'profissao'],
  ['02-26', 'Dia do Comediante', 'n', 0, 0, 'profissao'],
  ['02-27', 'Dia do Agente Fiscal da Receita Federal', 'n', 0, 0, 'profissao'],
  ['03-03', 'Dia do Seringueiro', 'n', 0, 0, 'profissao'],
  ['03-07', 'Dia do Fuzileiro Naval', 'n', 0, 0, 'profissao'],
  ['03-07', 'Dia do Paleontólogo', 'n', 0, 0, 'profissao'],
  ['03-09', 'Dia Mundial do DJ', 'i', 0, 0, 'profissao'],
  ['03-12', 'Dia do Bibliotecário', 'n', 0, 0, 'profissao'],
  ['03-14', 'Dia do Vendedor de Livros', 'n', 0, 0, 'profissao'],
  ['03-16', 'Dia Nacional do Ouvidor', 'n', 0, 0, 'profissao'],
  ['03-16', 'Dia do Agente Penitenciário Federal', 'n', 0, 0, 'profissao'],
  ['03-19', 'Dia Nacional do Artesão', 'n', 0, 0, 'profissao'],
  ['03-19', 'Dia do Carpinteiro e do Marceneiro', 'n', 0, 0, 'profissao'],
  ['03-19', 'Dia do Consertador', 'n', 0, 0, 'profissao'],
  ['03-19', 'Dia do Funcionário Público Municipal', 'n', 0, 0, 'profissao'],
  ['03-23', 'Dia do Meteorologista', 'n', 0, 0, 'profissao'],
  ['03-23', 'Dia do Optometrista', 'n', 0, 0, 'profissao'],
  ['03-25', 'Dia do Especialista de Aeronáutica', 'n', 0, 0, 'profissao'],
  ['03-27', 'Dia do Artista Circense', 'n', 0, 0, 'profissao'],
  ['03-28', 'Dia do Diagramador', 'n', 0, 0, 'profissao'],
  ['03-28', 'Dia do Revisor', 'n', 0, 0, 'profissao'],
  ['04-05', 'Dia do Propagandista Farmacêutico', 'n', 0, 0, 'profissao'],
  ['04-07', 'Dia do Corretor', 'n', 0, 0, 'profissao'],
  ['04-07', 'Dia do Jornalista', 'n', 1, 0, 'profissao'],
  ['04-07', 'Dia do Médico Legista', 'n', 0, 0, 'profissao'],
  ['04-10', 'Dia do Engenheiro Metalurgista', 'n', 0, 0, 'profissao'],
  ['04-11', 'Dia do Infectologista', 'n', 0, 0, 'profissao'],
  ['04-12', 'Dia do Humorista', 'n', 0, 0, 'profissao'],
  ['04-12', 'Dia do Médico Obstetra', 'n', 0, 0, 'profissao'],
  ['04-13', 'Dia do Office Boy', 'n', 0, 0, 'profissao'],
  ['04-14', 'Dia do Neurocirurgião', 'n', 0, 0, 'profissao'],
  ['04-14', 'Dia do Técnico em Serviço de Saúde', 'n', 0, 0, 'profissao'],
  ['04-18', 'Dia Mundial do Radioamador', 'i', 0, 0, 'profissao'],
  ['04-20', 'Dia do Diplomata', 'n', 0, 0, 'profissao'],
  ['04-21', 'Dia do Metalúrgico', 'n', 0, 0, 'profissao'],
  ['04-21', 'Dia do Policial Civil e Militar', 'n', 0, 0, 'profissao'],
  ['04-21', 'Dia do Têxtil', 'n', 0, 0, 'profissao'],
  ['04-22', 'Dia do Agente de Viagem', 'n', 0, 0, 'profissao'],
  ['04-23', 'Dia do Serralheiro', 'n', 0, 0, 'profissao'],
  ['04-25', 'Dia do Despachante Aduaneiro', 'n', 0, 0, 'profissao'],
  ['04-25', 'Dia do Profissional da Contabilidade', 'n', 0, 0, 'profissao'],
  ['04-26', 'Dia do Engraxate', 'n', 0, 0, 'profissao'],
  ['04-26', 'Dia do Goleiro', 'n', 0, 0, 'profissao'],
  ['04-26', 'Dia do Juiz da Justiça do Trabalho', 'n', 0, 0, 'profissao'],
  ['04-27', 'Dia da Empregada Doméstica', 'n', 0, 0, 'profissao'],
  ['04-30', 'Dia do Ferroviário', 'n', 0, 0, 'profissao'],
  ['05-03', 'Dia do Taquígrafo', 'n', 0, 0, 'profissao'],
  ['05-05', 'Dia Internacional da Parteira', 'i', 0, 0, 'profissao'],
  ['05-06', 'Dia do Cartógrafo', 'n', 0, 0, 'profissao'],
  ['05-06', 'Dia do Psicanalista', 'n', 0, 0, 'profissao'],
  ['05-07', 'Dia do Oftalmologista', 'n', 0, 0, 'profissao'],
  ['05-08', 'Dia do Artista Plástico', 'n', 0, 0, 'profissao'],
  ['05-08', 'Dia do Profissional de Marketing', 'n', 1, 0, 'profissao'],
  ['05-10', 'Dia da Cozinheira', 'n', 0, 0, 'profissao'],
  ['05-10', 'Dia do Guia de Turismo', 'n', 0, 0, 'profissao'],
  ['05-12', 'Dia do Engenheiro Militar', 'n', 0, 0, 'profissao'],
  ['05-13', 'Dia Nacional do Chefe de Cozinha', 'n', 1, 0, 'profissao'],
  ['05-13', 'Dia do Zootecnista', 'n', 0, 0, 'profissao'],
  ['05-15', 'Dia do Assistente Social', 'n', 0, 0, 'profissao'],
  ['05-15', 'Dia do Gerente Bancário', 'n', 0, 0, 'profissao'],
  ['05-16', 'Dia do Gari', 'n', 0, 0, 'profissao'],
  ['05-18', 'Dia dos Vidraceiros', 'n', 0, 0, 'profissao'],
  ['05-19', 'Dia do Defensor Público', 'n', 0, 0, 'profissao'],
  ['05-19', 'Dia do Físico', 'n', 0, 0, 'profissao'],
  ['05-20', 'Dia Internacional dos Recursos Humanos', 'i', 0, 0, 'profissao'],
  ['05-20', 'Dia Nacional do Técnico e Auxiliar de Enfermagem', 'n', 0, 0, 'profissao'],
  ['05-20', 'Dia do Pedagogo', 'n', 0, 0, 'profissao'],
  ['05-22', 'Dia do Apicultor', 'n', 0, 0, 'profissao'],
  ['05-24', 'Dia do Digitador', 'n', 0, 0, 'profissao'],
  ['05-25', 'Dia da Costureira', 'n', 1, 0, 'profissao'],
  ['05-25', 'Dia do Massagista', 'n', 0, 0, 'profissao'],
  ['05-25', 'Dia do Trabalhador Rural', 'n', 0, 0, 'profissao'],
  ['05-26', 'Dia do Revendedor Lotérico', 'n', 0, 0, 'profissao'],
  ['05-27', 'Dia do Profissional Liberal', 'n', 0, 0, 'profissao'],
  ['05-28', 'Dia do Ceramista', 'n', 0, 0, 'profissao'],
  ['05-29', 'Dia do Estatístico', 'n', 0, 0, 'profissao'],
  ['05-29', 'Dia do Geógrafo', 'n', 0, 0, 'profissao'],
  ['05-30', 'Dia do Decorador', 'n', 0, 0, 'profissao'],
  ['05-30', 'Dia do Geólogo', 'n', 0, 0, 'profissao'],
  ['05-31', 'Dia do Comissário de Bordo', 'n', 0, 0, 'profissao'],
  ['06-03', 'Dia do Profissional de Recursos Humanos', 'n', 0, 0, 'profissao'],
  ['06-04', 'Dia do Engenheiro Agrimensor', 'n', 0, 0, 'profissao'],
  ['06-08', 'Dia do Citricultor', 'n', 0, 0, 'profissao'],
  ['06-08', 'Dia do Oceanógrafo', 'n', 0, 0, 'profissao'],
  ['06-09', 'Dia do Porteiro', 'n', 0, 0, 'profissao'],
  ['06-11', 'Dia do Educador Sanitário', 'n', 0, 0, 'profissao'],
  ['06-17', 'Dia do Servidor Público Aposentado', 'n', 0, 0, 'profissao'],
  ['06-18', 'Dia do Químico', 'n', 0, 0, 'profissao'],
  ['06-20', 'Dia do Advogado Trabalhista', 'n', 0, 0, 'profissao'],
  ['06-20', 'Dia do Vigilante', 'n', 0, 0, 'profissao'],
  ['06-21', 'Dia do Profissional de Mídia', 'n', 0, 0, 'profissao'],
  ['06-22', 'Dia do Aeroviário', 'n', 0, 0, 'profissao'],
  ['06-23', 'Dia Internacional das Mulheres na Engenharia', 'i', 0, 0, 'profissao'],
  ['06-23', 'Dia Nacional do Agente Marítimo', 'n', 0, 0, 'profissao'],
  ['06-23', 'Dia do Lavrador', 'n', 0, 0, 'profissao'],
  ['06-24', 'Dia Nacional do Policial e do Bombeiro Militares', 'n', 0, 0, 'profissao'],
  ['06-27', 'Dia Nacional do Quadrilheiro Junino', 'n', 0, 0, 'profissao'],
  ['06-29', 'Dia do Dublador', 'n', 0, 0, 'profissao'],
  ['06-29', 'Dia do Engenheiro de Petróleo', 'n', 0, 0, 'profissao'],
  ['06-29', 'Dia do Pescador', 'n', 0, 0, 'profissao'],
  ['06-29', 'Dia do Telefonista', 'n', 0, 0, 'profissao'],
  ['06-30', 'Dia Nacional do Fiscal Federal Agropecuário', 'n', 0, 0, 'profissao'],
  ['07-02', 'Dia do Bombeiro Brasileiro', 'n', 0, 0, 'profissao'],
  ['07-04', 'Dia do Operador de Telemarketing', 'n', 0, 0, 'profissao'],
  ['07-08', 'Dia Nacional do Pesquisador Científico', 'n', 0, 0, 'profissao'],
  ['07-08', 'Dia do Panificador', 'n', 0, 0, 'profissao'],
  ['07-10', 'Dia do Engenheiro de Minas', 'n', 0, 0, 'profissao'],
  ['07-12', 'Dia do Engenheiro Florestal', 'n', 0, 0, 'profissao'],
  ['07-13', 'Dia do Cantor', 'n', 0, 0, 'profissao'],
  ['07-13', 'Dia do Engenheiro de Saneamento', 'n', 0, 0, 'profissao'],
  ['07-13', 'Dia dos Compositores e Cantores Sertanejos', 'n', 0, 0, 'profissao'],
  ['07-14', 'Dia do Propagandista de Laboratório', 'n', 0, 0, 'profissao'],
  ['07-15', 'Dia Nacional do Pecuarista', 'n', 0, 0, 'profissao'],
  ['07-16', 'Dia do Comerciante', 'n', 1, 0, 'profissao'],
  ['07-20', 'Dia Pan-americano do Engenheiro', 'i', 0, 0, 'profissao'],
  ['07-21', 'Dia Nacional do Garimpeiro', 'n', 0, 0, 'profissao'],
  ['07-23', 'Dia do Guarda Rodoviário', 'n', 0, 0, 'profissao'],
  ['07-24', 'Dia Nacional do Suinocultor', 'n', 0, 0, 'profissao'],
  ['07-25', 'Dia do Motorista', 'n', 1, 0, 'profissao'],
  ['07-26', 'Dia Nacional do Arqueólogo', 'n', 0, 0, 'profissao'],
  ['07-27', 'Dia do Motociclista', 'n', 0, 0, 'profissao'],
  ['07-27', 'Dia do Médico Pediatra', 'n', 0, 0, 'profissao'],
  ['07-31', 'Dia Mundial do Guarda Florestal', 'i', 0, 0, 'profissao'],
  ['08-01', 'Dia do Cerealista', 'n', 0, 0, 'profissao'],
  ['08-03', 'Dia do Tintureiro', 'n', 0, 0, 'profissao'],
  ['08-06', 'Dia Nacional dos Profissionais da Educação', 'n', 0, 0, 'profissao'],
  ['08-11', 'Dia do Advogado', 'n', 1, 0, 'profissao'],
  ['08-11', 'Dia do Garçom e da Garçonete', 'n', 1, 0, 'profissao'],
  ['08-11', 'Dia do Magistrado', 'n', 0, 0, 'profissao'],
  ['08-13', 'Dia do Economista', 'n', 0, 0, 'profissao'],
  ['08-14', 'Dia do Cardiologista', 'n', 0, 0, 'profissao'],
  ['08-15', 'Dia do Analista de Sistemas', 'n', 0, 0, 'profissao'],
  ['08-16', 'Dia do Filósofo', 'n', 0, 0, 'profissao'],
  ['08-19', 'Dia do Artista de Teatro', 'n', 0, 0, 'profissao'],
  ['08-19', 'Dia do Historiador', 'n', 0, 0, 'profissao'],
  ['08-22', 'Dia do Supervisor Escolar', 'n', 0, 0, 'profissao'],
  ['08-24', 'Dia do Artista', 'n', 0, 0, 'profissao'],
  ['08-25', 'Dia do Feirante', 'n', 1, 0, 'profissao'],
  ['08-27', 'Dia do Corretor de Imóveis', 'n', 1, 0, 'profissao'],
  ['08-28', 'Dia dos Bancários', 'n', 0, 0, 'profissao'],
  ['08-30', 'Dia do Vendedor Lojista', 'n', 0, 0, 'profissao'],
  ['09-01', 'Dia do Profissional de Educação Física', 'n', 0, 0, 'profissao'],
  ['09-02', 'Dia do Florista', 'n', 0, 0, 'profissao'],
  ['09-02', 'Dia do Repórter Fotográfico', 'n', 0, 0, 'profissao'],
  ['09-03', 'Dia do Biólogo', 'n', 0, 0, 'profissao'],
  ['09-03', 'Dia do Guarda Civil', 'n', 0, 0, 'profissao'],
  ['09-06', 'Dia do Alfaiate', 'n', 0, 0, 'profissao'],
  ['09-08', 'Dia Internacional do Jornalista', 'i', 0, 0, 'profissao'],
  ['09-09', 'Dia do Administrador', 'n', 1, 0, 'profissao'],
  ['09-09', 'Dia do Médico Veterinário', 'n', 1, 0, 'profissao'],
  ['09-11', 'Dia do Árbitro Esportivo', 'n', 0, 0, 'profissao'],
  ['09-13', 'Dia do Agrônomo', 'n', 0, 0, 'profissao'],
  ['09-16', 'Dia do Caminhoneiro', 'n', 1, 0, 'profissao'],
  ['09-19', 'Dia Nacional do Educador Social', 'n', 0, 0, 'profissao'],
  ['09-19', 'Dia do Ortopedista', 'n', 0, 0, 'profissao'],
  ['09-20', 'Dia do Engenheiro Químico', 'n', 0, 0, 'profissao'],
  ['09-20', 'Dia do Funcionário Municipal', 'n', 0, 0, 'profissao'],
  ['09-21', 'Dia Internacional do Freelancer', 'i', 0, 0, 'profissao'],
  ['09-21', 'Dia do Fazendeiro', 'n', 0, 0, 'profissao'],
  ['09-22', 'Dia do Contador', 'n', 1, 0, 'profissao'],
  ['09-23', 'Dia Nacional dos Profissionais de Nível Técnico', 'n', 0, 0, 'profissao'],
  ['09-23', 'Dia do Fiscal de Trânsito', 'n', 0, 0, 'profissao'],
  ['09-23', 'Dia do Soldador', 'n', 0, 0, 'profissao'],
  ['09-23', 'Dia do Técnico em Edificações', 'n', 0, 0, 'profissao'],
  ['09-25', 'Dia Internacional do Farmacêutico', 'i', 0, 0, 'profissao'],
  ['09-27', 'Dia Nacional do Turismólogo', 'n', 0, 0, 'profissao'],
  ['09-27', 'Dia do Encanador', 'n', 0, 0, 'profissao'],
  ['09-30', 'Dia Mundial do Tradutor', 'i', 0, 0, 'profissao'],
  ['09-30', 'Dia Nacional do Jornaleiro', 'n', 0, 0, 'profissao'],
  ['09-30', 'Dia dos Profissionais Administrativos', 'n', 0, 0, 'profissao'],
  ['10-01', 'Dia do Representante Comercial', 'n', 0, 0, 'profissao'],
  ['10-01', 'Dia do Vendedor', 'n', 0, 0, 'profissao'],
  ['10-01', 'Dia do Vereador', 'n', 0, 0, 'profissao'],
  ['10-04', 'Dia do Agente Comunitário de Saúde', 'n', 0, 0, 'profissao'],
  ['10-04', 'Dia do Barman', 'n', 0, 0, 'profissao'],
  ['10-04', 'Dia do Médico do Trabalho', 'n', 0, 0, 'profissao'],
  ['10-05', 'Dia do Empreendedor', 'n', 1, 0, 'profissao'],
  ['10-07', 'Dia do Compositor Brasileiro', 'n', 0, 0, 'profissao'],
  ['10-10', 'Dia do Empresário Brasileiro', 'n', 1, 0, 'profissao'],
  ['10-12', 'Dia do Corretor de Seguros', 'n', 0, 0, 'profissao'],
  ['10-12', 'Dia do Engenheiro Agrônomo', 'n', 0, 0, 'profissao'],
  ['10-13', 'Dia Nacional do Fisioterapeuta e do Terapeuta Ocupacional', 'n', 0, 0, 'profissao'],
  ['10-15', 'Dia do Auxiliar Administrativo', 'n', 0, 0, 'profissao'],
  ['10-15', 'Dia do Educador Ambiental', 'n', 0, 0, 'profissao'],
  ['10-16', 'Dia do Anestesiologista', 'n', 0, 0, 'profissao'],
  ['10-16', 'Dia do Chefe', 'n', 0, 0, 'profissao'],
  ['10-16', 'Dia do Engenheiro de Alimentos', 'n', 0, 0, 'profissao'],
  ['10-17', 'Dia do Eletricista e do Eletrotécnico', 'n', 0, 0, 'profissao'],
  ['10-17', 'Dia do Profissional da Propaganda', 'n', 0, 0, 'profissao'],
  ['10-18', 'Dia do Estivador', 'n', 0, 0, 'profissao'],
  ['10-18', 'Dia do Pintor', 'n', 0, 0, 'profissao'],
  ['10-18', 'Dia do Securitário', 'n', 0, 0, 'profissao'],
  ['10-19', 'Dia do Profissional de Tecnologia da Informação', 'n', 0, 0, 'profissao'],
  ['10-20', 'Dia do Arquivista', 'n', 0, 0, 'profissao'],
  ['10-20', 'Dia do Maquinista', 'n', 0, 0, 'profissao'],
  ['10-20', 'Dia do Poeta', 'n', 0, 0, 'profissao'],
  ['10-21', 'Dia do Coletor de Lixo', 'n', 0, 0, 'profissao'],
  ['10-22', 'Dia do Enólogo', 'n', 0, 0, 'profissao'],
  ['10-22', 'Dia do Paraquedista', 'n', 0, 0, 'profissao'],
  ['10-23', 'Dia do Aviador', 'n', 0, 0, 'profissao'],
  ['10-25', 'Dia do Dentista', 'n', 1, 0, 'profissao'],
  ['10-25', 'Dia do Engenheiro Civil', 'n', 0, 0, 'profissao'],
  ['10-25', 'Dia do Sapateiro', 'n', 0, 0, 'profissao'],
  ['10-26', 'Dia do Trabalhador da Construção Civil', 'n', 0, 0, 'profissao'],
  ['10-27', 'Dia do Engenheiro Agrícola', 'n', 0, 0, 'profissao'],
  ['10-30', 'Dia da Merendeira Escolar', 'n', 0, 0, 'profissao'],
  ['10-30', 'Dia do Balconista', 'n', 0, 0, 'profissao'],
  ['10-30', 'Dia do Comerciário', 'n', 0, 0, 'profissao'],
  ['10-30', 'Dia do Ginecologista', 'n', 0, 0, 'profissao'],
  ['10-31', 'Dia da Dona de Casa', 'n', 0, 0, 'profissao'],
  ['11-05', 'Dia do Designer Gráfico', 'n', 1, 0, 'profissao'],
  ['11-05', 'Dia do Protético', 'n', 0, 0, 'profissao'],
  ['11-05', 'Dia do Técnico Agrícola', 'n', 0, 0, 'profissao'],
  ['11-05', 'Dia do Técnico em Eletrônica', 'n', 0, 0, 'profissao'],
  ['11-07', 'Dia do Radialista', 'n', 0, 0, 'profissao'],
  ['11-08', 'Dia do Radiologista', 'n', 0, 0, 'profissao'],
  ['11-09', 'Dia do Hoteleiro', 'n', 0, 0, 'profissao'],
  ['11-12', 'Dia Nacional do Inventor', 'n', 0, 0, 'profissao'],
  ['11-12', 'Dia do Diretor de Escola', 'n', 0, 0, 'profissao'],
  ['11-12', 'Dia do Psicopedagogo', 'n', 0, 0, 'profissao'],
  ['11-14', 'Dia do Vendedor Ambulante', 'n', 0, 0, 'profissao'],
  ['11-15', 'Dia do Joalheiro', 'n', 0, 0, 'profissao'],
  ['11-18', 'Dia Nacional do Notário e do Registrador', 'n', 0, 0, 'profissao'],
  ['11-18', 'Dia do Conselheiro Tutelar', 'n', 0, 0, 'profissao'],
  ['11-20', 'Dia do Auditor Interno', 'n', 0, 0, 'profissao'],
  ['11-20', 'Dia do Biomédico', 'n', 0, 0, 'profissao'],
  ['11-20', 'Dia do Técnico em Contabilidade', 'n', 0, 0, 'profissao'],
  ['11-22', 'Dia do Músico', 'n', 0, 0, 'profissao'],
  ['11-23', 'Dia do Engenheiro Eletricista', 'n', 0, 0, 'profissao'],
  ['11-25', 'Dia da Baiana de Acarajé', 'n', 0, 0, 'profissao'],
  ['11-27', 'Dia do Técnico de Segurança no Trabalho', 'n', 0, 0, 'profissao'],
  ['12-02', 'Dia Nacional das Relações Públicas', 'n', 0, 0, 'profissao'],
  ['12-03', 'Dia do Delegado de Polícia', 'n', 0, 0, 'profissao'],
  ['12-04', 'Dia do Orientador Profissional', 'n', 0, 0, 'profissao'],
  ['12-04', 'Dia do Perito Criminal Oficial', 'n', 0, 0, 'profissao'],
  ['12-05', 'Dia do Médico de Família e Comunidade', 'n', 0, 0, 'profissao'],
  ['12-08', 'Dia do Colunista Social', 'n', 0, 0, 'profissao'],
  ['12-09', 'Dia do Fonoaudiólogo', 'n', 0, 0, 'profissao'],
  ['12-10', 'Dia Universal do Palhaço', 'i', 0, 0, 'profissao'],
  ['12-11', 'Dia do Engenheiro', 'n', 1, 0, 'profissao'],
  ['12-13', 'Dia do Marinheiro', 'n', 0, 0, 'profissao'],
  ['12-13', 'Dia do Pedreiro', 'n', 1, 0, 'profissao'],
  ['12-13', 'Dia do Ótico', 'n', 0, 0, 'profissao'],
  ['12-14', 'Dia do Engenheiro de Pesca', 'n', 0, 0, 'profissao'],
  ['12-15', 'Dia do Arquiteto e Urbanista', 'n', 1, 0, 'profissao'],
  ['12-15', 'Dia do Jardineiro', 'n', 0, 0, 'profissao'],
  ['12-17', 'Dia do Engenheiro de Produção', 'n', 0, 0, 'profissao'],
  ['12-18', 'Dia do Museólogo', 'n', 0, 0, 'profissao'],
  ['12-20', 'Dia do Mecânico', 'n', 0, 0, 'profissao'],
  ['12-28', 'Dia do Salva-vidas', 'n', 0, 0, 'profissao'],
];

const SAZONAL_SABORES = [
  ['01-02', 'Dia do Confeiteiro', 'n', 1, 0, 'sabor'],
  ['01-16', 'Dia Internacional da Comida Picante', 'i', 0, 0, 'sabor'],
  ['01-20', 'Dia Mundial do Queijo', 'i', 1, 0, 'sabor'],
  ['01-26', 'Dia da Gula', 'n', 0, 0, 'sabor'],
  ['01-27', 'Dia Mundial do Bolo de Chocolate', 'i', 0, 0, 'sabor'],
  ['01-30', 'Dia Mundial do Croissant', 'i', 0, 0, 'sabor'],
  ['02-01', 'Dia do Tomate', 'n', 0, 0, 'sabor'],
  ['02-07', 'Dia do Fettuccine Alfredo', 'n', 0, 0, 'sabor'],
  ['02-10', 'Dia Mundial das Leguminosas', 'i', 0, 0, 'sabor'],
  ['02-18', 'Dia Mundial do Vinho', 'i', 1, 0, 'sabor'],
  ['02-20', 'Dia do Muffin', 'n', 0, 0, 'sabor'],
  ['03-11', 'Dia da Pipoca', 'n', 1, 0, 'sabor'],
  ['03-20', 'Dia Mundial sem Carne', 'i', 0, 0, 'sabor'],
  ['03-21', 'Dia do Pão Francês', 'n', 0, 0, 'sabor'],
  ['03-21', 'Dia do Tiramisù', 'n', 0, 0, 'sabor'],
  ['03-25', 'Dia do Waffle', 'n', 0, 0, 'sabor'],
  ['03-26', 'Dia do Chocolate', 'n', 1, 0, 'sabor'],
  ['04-11', 'Dia do Fondue de Queijo', 'n', 0, 0, 'sabor'],
  ['04-14', 'Dia Mundial do Café', 'i', 1, 0, 'sabor'],
  ['04-22', 'Dia da Mandioca', 'n', 0, 0, 'sabor'],
  ['04-24', 'Dia Internacional do Milho', 'i', 0, 0, 'sabor'],
  ['04-24', 'Dia do Chimarrão', 'n', 0, 0, 'sabor'],
  ['04-24', 'Dia do Churrasco', 'n', 1, 0, 'sabor'],
  ['05-02', 'Dia Mundial do Atum', 'i', 0, 0, 'sabor'],
  ['05-13', 'Dia Mundial do Coquetel', 'i', 0, 0, 'sabor'],
  ['05-17', 'Dia Mundial da Pastelaria', 'i', 0, 0, 'sabor'],
  ['05-18', 'Dia Nacional do Coquetel', 'n', 0, 0, 'sabor'],
  ['05-21', 'Dia Internacional do Chá', 'i', 0, 0, 'sabor'],
  ['05-24', 'Dia Nacional do Café', 'n', 1, 0, 'sabor'],
  ['05-24', 'Dia Nacional do Milho', 'n', 0, 0, 'sabor'],
  ['05-28', 'Dia Internacional do Hambúrguer', 'i', 1, 0, 'sabor'],
  ['05-30', 'Dia Mundial da Batata Frita', 'i', 1, 0, 'sabor'],
  ['06-01', 'Dia Mundial do Leite', 'i', 0, 0, 'sabor'],
  ['06-18', 'Dia da Gastronomia Sustentável', 'n', 0, 0, 'sabor'],
  ['06-28', 'Dia do Ceviche', 'n', 0, 0, 'sabor'],
  ['07-06', 'Dia da Gastronomia Mineira', 'n', 0, 0, 'sabor'],
  ['07-07', 'Dia Mundial do Chocolate', 'i', 1, 0, 'sabor'],
  ['07-07', 'Dia do Milk Shake Brasileiro', 'n', 0, 0, 'sabor'],
  ['07-14', 'Dia do Macarrão com Queijo', 'n', 0, 0, 'sabor'],
  ['07-20', 'Dia Nacional do Biscoito', 'n', 0, 0, 'sabor'],
  ['07-24', 'Dia Internacional da Tequila', 'i', 0, 0, 'sabor'],
  ['07-29', 'Dia da Lasanha', 'n', 0, 0, 'sabor'],
  ['08-05', 'Dia Mundial da Ostra', 'i', 0, 0, 'sabor'],
  ['08-17', 'Dia do Pão de Queijo', 'n', 1, 0, 'sabor'],
  ['08-26', 'Dia Mundial do Cachorro', 'i', 1, 0, 'sabor'],
  ['08-29', 'Dia da Pimenta-do-Reino', 'n', 0, 0, 'sabor'],
  ['08-31', 'Dia do Bacon', 'n', 1, 0, 'sabor'],
  ['09-09', 'Dia Nacional da Esfirra', 'n', 0, 0, 'sabor'],
  ['09-09', 'Dia do Cachorro-Quente', 'n', 1, 0, 'sabor'],
  ['09-10', 'Dia do Milk Shake', 'n', 0, 0, 'sabor'],
  ['09-13', 'Dia Nacional da Cachaça', 'n', 1, 0, 'sabor'],
  ['09-22', 'Dia da Banana', 'n', 0, 0, 'sabor'],
  ['09-23', 'Dia do Sorvete', 'n', 1, 0, 'sabor'],
  ['09-29', 'Dia Internacional de Conscientização sobre Perda e Desperdício de Alimentos', 'i', 0, 0, 'sabor'],
  ['10-01', 'Dia Mundial do Vegetarianismo', 'i', 0, 0, 'sabor'],
  ['10-09', 'Dia da Sobremesa', 'n', 0, 0, 'sabor'],
  ['10-16', 'Dia Mundial do Pão', 'i', 0, 0, 'sabor'],
  ['10-20', 'Dia Internacional do Chef de Cozinha', 'i', 0, 0, 'sabor'],
  ['10-21', 'Dia Internacional da Maçã', 'i', 0, 0, 'sabor'],
  ['10-21', 'Dia Internacional do Nacho', 'i', 0, 0, 'sabor'],
  ['10-21', 'Dia Nacional da Alimentação na Escola', 'n', 0, 0, 'sabor'],
  ['10-25', 'Dia Mundial do Cheesecake', 'i', 0, 0, 'sabor'],
  ['10-25', 'Dia Mundial do Macarrão', 'i', 0, 0, 'sabor'],
  ['11-01', 'Dia do Sushi', 'n', 1, 0, 'sabor'],
  ['11-03', 'Dia do Sanduíche', 'n', 0, 0, 'sabor'],
  ['11-10', 'Dia do Trigo', 'n', 0, 0, 'sabor'],
  ['12-09', 'Dia do Profissional de Culinária', 'n', 0, 0, 'sabor'],
];

// Acrescentadas na revisão de 08/11/2026 (Paulo: "melhora pra ver se falta algo"): datas que rendem post e não estavam.
const SAZONAL_REVISAO = [
  ['03-22', 'Dia Mundial da Água', 'i', 1, 0],
  ['04-01', 'Abril Verde — Segurança e Saúde no Trabalho', 'n', 0, 0],
  ['04-22', 'Dia da Terra', 'i', 0, 0],
  ['04-23', 'Dia Mundial do Livro', 'i', 0, 0],
  ['05-22', 'Dia do Abraço', 'n', 0, 0],
  ['06-05', 'Dia Mundial do Meio Ambiente', 'i', 1, 0],
  ['06-30', 'Dia do Social Media', 'i', 1, 0, 'profissao'],
  ['07-13', 'Dia Mundial do Rock', 'i', 1, 0],
  ['10-01', 'Dia Nacional do Idoso', 'n', 1, 0],
  ['10-31', 'Dia do Saci', 'n', 0, 0],
  ['11-13', 'Dia Mundial da Gentileza', 'i', 0, 0],
  ['11-19', 'Dia da Mulher Empreendedora', 'i', 1, 0],
];

const SAZONAL_ESCOPOS = {
  n: { nome: 'Nacional',      cor: '#00c875' },
  i: { nome: 'Internacional', cor: '#579bfc' },
  e: { nome: 'Bahia',         cor: '#a25ddc' },
  m: { nome: 'Municipal',     cor: '#ff9f43' }
};

const SAZONAL_TEMAS = {
  profissao: { nome: 'Profissão',       cor: '#00d2b8' },
  sabor:     { nome: 'Comida e bebida', cor: '#ff7a9c' }
};

const SAZONAL_MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
                       'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

/* ---------------------------------------------------------------------------
   As datas que andam
   Pascoa manda em Carnaval, Sexta-feira Santa e Corpus Christi. O resto e
   "enesimo dia da semana tal do mes tal". Calcular custa dez linhas e vale por
   nao ter que reescrever a lista todo ano.
   ------------------------------------------------------------------------- */

// Computo eclesiastico (algoritmo de Meeus/Jones/Butcher) — devolve a Pascoa.
function sazonalPascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}

function sazonalIso(data) { return data.toISOString().slice(0, 10); }

function sazonalSomarDias(data, dias) {
  const nova = new Date(data.getTime());
  nova.setUTCDate(nova.getUTCDate() + dias);
  return nova;
}

// Ex.: 2o domingo de maio = sazonalEnesimoDiaDaSemana(ano, 4, 0, 2)
function sazonalEnesimoDiaDaSemana(ano, mesZeroBase, diaDaSemana, enesimo) {
  const primeiro = new Date(Date.UTC(ano, mesZeroBase, 1));
  const desloca = (diaDaSemana - primeiro.getUTCDay() + 7) % 7;
  return new Date(Date.UTC(ano, mesZeroBase, 1 + desloca + (enesimo - 1) * 7));
}

function sazonalMoveis(ano) {
  const pascoa = sazonalPascoa(ano);
  const nasMaes = sazonalEnesimoDiaDaSemana(ano, 4, 0, 2);   // 2o domingo de maio
  const nosPais = sazonalEnesimoDiaDaSemana(ano, 7, 0, 2);   // 2o domingo de agosto
  // Black Friday e a sexta seguinte a 4a quinta de novembro (Thanksgiving).
  const blackFriday = sazonalSomarDias(sazonalEnesimoDiaDaSemana(ano, 10, 4, 4), 1);

  return [
    { iso: sazonalIso(sazonalSomarDias(pascoa, -48)), nome: 'Segunda-feira de Carnaval', escopo: 'n', destaque: 1, feriado: 0 },
    { iso: sazonalIso(sazonalSomarDias(pascoa, -47)), nome: 'Carnaval',                   escopo: 'n', destaque: 1, feriado: 1 },
    { iso: sazonalIso(sazonalSomarDias(pascoa, -46)), nome: 'Quarta-feira de Cinzas',     escopo: 'n', destaque: 0, feriado: 0 },
    { iso: sazonalIso(sazonalSomarDias(pascoa,  -2)), nome: 'Sexta-feira Santa',          escopo: 'n', destaque: 1, feriado: 1 },
    { iso: sazonalIso(pascoa),                        nome: 'Páscoa',                     escopo: 'n', destaque: 1, feriado: 0 },
    { iso: sazonalIso(sazonalSomarDias(pascoa,  60)), nome: 'Corpus Christi',             escopo: 'n', destaque: 1, feriado: 1 },
    { iso: sazonalIso(nasMaes),                       nome: 'Dia das Mães',               escopo: 'n', destaque: 1, feriado: 0 },
    { iso: sazonalIso(nosPais),                       nome: 'Dia dos Pais',               escopo: 'n', destaque: 1, feriado: 0 },
    { iso: sazonalIso(blackFriday),                   nome: 'Black Friday',               escopo: 'i', destaque: 1, feriado: 0 },
    { iso: sazonalIso(sazonalSomarDias(blackFriday, 3)), nome: 'Cyber Monday',            escopo: 'i', destaque: 1, feriado: 0 },

    // Datas de comida que tambem andam. Ficaram de fora da lista escrita pelo
    // mesmo motivo do Carnaval: sao regra de dia da semana, nao dia do mes.
    { iso: sazonalIso(sazonalEnesimoDiaDaSemana(ano, 7, 5, 1)), nome: 'Dia Internacional da Cerveja',
      escopo: 'i', destaque: 1, feriado: 0, tema: 'sabor' },   // 1a sexta de agosto
    { iso: sazonalIso(sazonalEnesimoDiaDaSemana(ano, 4, 6, 3)), nome: 'Dia Mundial do Whisky',
      escopo: 'i', destaque: 0, feriado: 0, tema: 'sabor' },   // 3o sabado de maio
    { iso: sazonalIso(sazonalEnesimoDiaDaSemana(ano, 5, 0, 1)), nome: 'Dia Nacional do Vinho',
      escopo: 'n', destaque: 1, feriado: 0, tema: 'sabor' },   // 1o domingo de junho
    { iso: sazonalIso(sazonalEnesimoDiaDaSemana(ano, 9, 5, 2)), nome: 'Dia Mundial do Ovo',
      escopo: 'i', destaque: 0, feriado: 0, tema: 'sabor' }    // 2a sexta de outubro
  ];
}

// Duas listas escritas por fontes diferentes chamam a mesma data de "Dia do
// Fotografo" e "Dia Nacional do Fotografo". Sem isto o calendario mostraria as
// duas, uma embaixo da outra, e pareceria erro de quem montou.
function sazonalChave(iso, nome) {
  const vazias = new Set(['dia','do','da','de','dos','das','e','o','a','nacional','mundial','internacional']);
  const limpo = String(nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t && !vazias.has(t)).sort().join('-');
  return `${iso}|${limpo}`;
}

// Todas as datas de um ano, ja ordenadas por dia.
function datasSazonaisDoAno(ano) {
  const daLista = (lista) => lista.map(([dia, nome, escopo, destaque, feriado, tema]) => ({
    iso: `${ano}-${dia}`, nome, escopo, destaque, feriado, tema: tema || '', movel: 0
  }));
  const tudo = daLista(SAZONAL_FIXAS)
    .concat(daLista(SAZONAL_CIDADES))
    .concat(daLista(SAZONAL_PROFISSOES))
    .concat(daLista(SAZONAL_SABORES))
    .concat(daLista(SAZONAL_REVISAO))
    .concat(sazonalMoveis(ano).map((d) => ({ ...d, tema: d.tema || '', movel: 1 })));

  // A primeira ganha: a lista curada vem antes das importadas, entao o nome que
  // fica e o que foi escrito pensando em quem le.
  const vistas = new Set();
  const unicas = tudo.filter((d) => {
    const chave = sazonalChave(d.iso, d.nome);
    if (vistas.has(chave)) return false;
    vistas.add(chave);
    return true;
  });
  return unicas.sort((a, b) => a.iso.localeCompare(b.iso)
    || (b.destaque - a.destaque) || a.nome.localeCompare(b.nome));
}
export { datasSazonaisDoAno };
export const INSTAGRAM_DO_CEREBRO = [{"nome":"Brussolo Ristorante","apelidos":["brussolo","brussolo ristorante","restaurante brussolo"],"instagram":"@brussoloristorante"},{"nome":"Gonzalez Gastronomia","apelidos":["gonzalez","gonzalez gastronomia","restaurante gonzalez"],"instagram":"@gonzalezgastronomia"},{"nome":"VÖA Sportswear","apelidos":["voa","voa sportswear","vöa","vöa sportswear"],"instagram":"@voasportswear"},{"nome":"Academia Lions Top","apelidos":["academia lions","academia lions top","lions","lions top"],"instagram":"@academialionstop"},{"nome":"Antonov Center","apelidos":["antonov","antonov academia","antonov center"],"instagram":"@antonovcenter"},{"nome":"Hebravet","apelidos":["hebravet","clinica hebravet","hebravet clinica veterinaria"],"instagram":"@hebravetoficial"},{"nome":"DiaCenter","apelidos":["diacenter","clinica diacenter"],"instagram":"@diacenterbahia"},{"nome":"DiaLab","apelidos":["dialab","diacenter laboratorio prime","laboratorio prime","labdiacenter"],"instagram":"@labdiacenter"},{"nome":"Hellen Rocha Advocacia","apelidos":["hellen rocha","hellen rocha advocacia","dra hellen rocha","hellen"],"instagram":"@hellenrochax"},{"nome":"Copirecê","apelidos":["copirece","cooperativa copirece","puro milho"],"instagram":"@copirece"},{"nome":"Serra Grande Bebidas","apelidos":["serra grande","serra grande bebidas","grupo serra grande","sergranbel"],"instagram":"@gruposerragrandeoficial"},{"nome":"ConectaSim","apelidos":["conectasim","conecta sim","conectasim provedor"],"instagram":"@conectasimprovedor"},{"nome":"Alpha1","apelidos":["alpha1","alpha 1","alpha1 consultoria"],"instagram":"@alpha1consultoria_"},{"nome":"Experimente Papelaria","apelidos":["experimente","experimente papelaria"],"instagram":"@experimentepapelaria"},{"nome":"João Bacelar","apelidos":["joao bacelar","deputado joao bacelar","campanha 2288"],"instagram":"@deputadojoaobacelar"},{"nome":"DeBull Restaurante","apelidos":["debull","de bull","debull restaurante"],"instagram":"@debullrestaurante"},{"nome":"Irecê Modas","apelidos":["irece modas","irecemodas"],"instagram":"@irecemodas"},{"nome":"Acquaville Park Show","apelidos":["acquaville","acquavile","acquaville park show"],"instagram":"@acquavilleirece"},{"nome":"Feijão Panela de Ouro","apelidos":["feijao panela de ouro","panela de ouro"],"instagram":"@feijaopaneladeouro"}];
