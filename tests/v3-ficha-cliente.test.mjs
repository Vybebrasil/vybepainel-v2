// A ficha do cliente no v3 (v3/src/regras/fichaCliente.ts): o Resumo e o Cadastro.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v3/src/regras/clientes.ts';
import * as F from '../v3/src/regras/fichaCliente.ts';

const HOJE = '2026-12-10';
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Card - Peça ${n}`, cliente: 'Alfa', clientes: ['Alfa'], formato: 'Card', grupo: 'Criação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '',
  prazo_iso: '', veiculacao_iso: '', responsavel_ids: [], responsaveis: ['Bia Souza'], tem_briefing: true, origem: 'conteudo', ...o });
const CAMPOS = [{ chave: 'cnpj', rotulo: 'CNPJ ou CPF', secao: 'empresa', tipo: 'documento', coluna: 'cnpj', obrigatorio: true }, { chave: 'cidade', rotulo: 'Cidade', secao: 'empresa', tipo: 'texto', obrigatorio: true },
  { chave: 'contato_whatsapp', rotulo: 'WhatsApp do responsável', secao: 'responsavel', tipo: 'telefone', obrigatorio: true }, { chave: 'contrato_inicio', rotulo: 'Início do contrato', secao: 'contrato', tipo: 'data', obrigatorio: true },
  { chave: 'contrato_fim', rotulo: 'Fim previsto', secao: 'contrato', tipo: 'data' }, { chave: 'valor', rotulo: 'Valor mensal (R$)', secao: 'contrato', tipo: 'dinheiro', coluna: 'valor' }, { chave: 'site', rotulo: 'Site', secao: 'canais', tipo: 'url' }];
const ALFA = { id: 1, nome: 'Alfa', ativo: true, status: 'Ativo', heads: 'Bia Souza, Caio Lima', segmento: 'Academia', plano: 'Plus', cnpj: '12.345.678/0001-10', valor: '1500', cadastro: { contrato_inicio: '2026-02-01T00:00:00Z', site: 'alfa.com.br' }, ultima_reuniao: '2026-11-01' };
const DADOS = { cadastro_def: { campos: CAMPOS }, clientes: [ALFA, { id: 2, nome: 'Beta', ativo: true, status: 'Ativo', proxima_reuniao: '2026-12-12', ultima_reuniao: '2026-12-05' }], acessos: [{ id: 'a1', cliente: 'Alfa', drive: 'https://drive.google.com/x', documento: false, link: '' }] };
const PECAS = [peca({ veiculacao_iso: '2026-12-01', status: 'Ag. Informação' }), peca({ veiculacao_iso: '2026-11-20' }), peca({ veiculacao_iso: HOJE }), peca({ prazo_iso: '2026-12-20', status: 'Em Alteração' }), peca({ nome: 'Solto' }),
  peca({ status: 'Finalizado', veiculacao_iso: '2026-12-25' }), peca({ origem: 'solicitacao', veiculacao_iso: '2026-12-15' }), peca({ cliente: 'Beta', clientes: ['Beta'] })];
const Q = C.montar(DADOS, PECAS, [{ cliente: 'Alfa', clienteId: '1', score: 40, risco: 'alto', precisa: true, vencidas: 2, motivos: ['a', 'b'], head: '', perdas: [{ texto: '2 peças com a veiculação vencida', pontos: -20 }, { texto: 'grupo: reclamou', pontos: -5 }] }], null, HOJE);
const alfa = Q.linhas.find((l) => l.nome === 'Alfa'), beta = Q.linhas.find((l) => l.nome === 'Beta'), itens = F.doCliente('Alfa', DADOS.clientes, PECAS);

test('ficha: próximas entregas, vencidas e o cartão do Mateus', () => {
  assert.equal(itens.length, 7);
  const P = F.proximas(itens, HOJE);
  assert.deepEqual(P.lista.map((e) => [e.tipo, e.quando, e.tom]), [['Card', 'hoje', ''], ['Card', '20/12', 'ajuste'], ['Card', 'sem data', '']]);
  assert.deepEqual(F.partir(peca({ nome: 'Solto', formato: '' })), ['Peça', 'Solto']);
  assert.equal(F.proximas([peca({ veiculacao_iso: '2026-12-01' })], HOJE).vazio, 'Nenhuma entrega com data pela frente.');
  assert.equal(F.proximas([], HOJE).vazio, 'Nenhum conteúdo em aberto.');
  const V = F.vencidasDaConta(itens, HOJE);
  assert.deepEqual(V.map((v) => [v.era, v.quem, v.espera]), [['20/11', 'BS', false], ['01/12', 'BS', true]]);
  assert.deepEqual(F.mateus(alfa, V, HOJE), { caso: 'vencidas', rotulo: 'o mais grave da conta', numero: '2', titulo: 'peças passaram da veiculação', apoio: 'A mais antiga era para 20/11. Uma espera informação do cliente.' });
  assert.deepEqual([F.mateus(alfa, [], HOJE).numero, F.mateus(alfa, [], HOJE).titulo], ['39', 'dias sem reunião']);
  assert.equal(F.mateus(beta, [], HOJE).apoio, 'Nenhuma peça vencida e a última reunião foi há 5 dias.');
  assert.equal(F.mateus({ ...alfa, ficha: null }, [], HOJE).caso, 'sem');
});

test('ficha: o que pede ação, a saúde, a reunião e os dados da cabeça', () => {
  const planos = [{ id: 7, mes: '2027-01-01', titulo: 'Planejamento de conteúdo', versao: 2, estado: 'ajustes' }, { id: 8, mes: '2026-12-01', estado: 'aprovado' }];
  const A = F.pedeAcao(alfa, planos, HOJE, true);
  assert.deepEqual(A.map((p) => [p.rotulo, p.forte, p.botao]), [['Ajustes pedidos', 'Planejamento de janeiro', 'Abrir'], ['Sem data', 'Próxima reunião', 'Marcar reunião'], ['2 de 4', 'Cadastro', 'Completar'], ['Faltam 2', 'Documento de acessos, link do projeto', 'Colar os links']]);
  assert.equal(A[1].texto, 'a última foi há 39 dias'); assert.equal(A[2].texto, 'faltam Cidade, WhatsApp do responsável');
  assert.deepEqual(F.pedeAcao(alfa, [], HOJE, false).map((p) => p.botao), ['', 'Ver', '']);
  assert.deepEqual(F.pedeAcao({ ...alfa, ficha: null }, [], HOJE, true).map((p) => p.botao), ['Criar a ficha']);
  assert.deepEqual(F.linhaDoPlano(planos[0]), ['Janeiro, versão 2', 'ajustes pedidos']);
  assert.deepEqual(F.saude(alfa), { lado: 'risco alto', nota: '40', motivos: ['−20 2 peças com a veiculação vencida', '−5 clima do grupo'] });
  assert.deepEqual(F.saude(beta), { lado: 'sem nota', nota: '–', motivos: ['cliente inativo ou sem peças para medir'] });
  assert.deepEqual(F.ultimaReuniao([{ id: '1', data: '2026-11-03', titulo: 'Rotina', participantes: 'Paulo, Carla, Bia', ata: 'x', gravacao: { id: 'd' } }]), { lado: '3 de novembro · gravada', quem: 'Paulo, Carla', titulo: 'Rotina', tem: 'ata' });
  assert.equal(F.ultimaReuniao([]), null);
  assert.deepEqual(F.metadados(alfa), { segmento: 'Academia', plano: 'Plus', head: 'head Bia, Caio' });
  assert.deepEqual(F.linksQueFaltam(alfa), ['documento de acessos', 'link do projeto']);
});

test('ficha: o cadastro em leitura, por etapa e o pedido', () => {
  const de = (k) => CAMPOS.find((c) => c.chave === k);
  assert.deepEqual(F.leitura(ALFA, de('contrato_inicio')), { texto: '01/02/2026', falta: false });
  assert.deepEqual(F.leitura(ALFA, de('site')), { texto: 'Abrir ↗', link: 'https://alfa.com.br', falta: false });
  assert.equal(F.leitura(ALFA, de('valor')).texto.replace(/\s/g, ' '), 'R$ 1.500,00');
  assert.deepEqual(F.leitura(ALFA, de('cidade')), { texto: '—', falta: true }); assert.deepEqual(F.leitura(ALFA, de('contrato_fim')), { texto: '—', falta: false });
  const v = F.valoresDe(ALFA, CAMPOS);
  assert.equal(v.contrato_inicio, '2026-02-01');
  assert.deepEqual(['empresa', 'responsavel', 'contrato', 'canais'].map((s) => F.estadoDaEtapa(F.faltamNa(CAMPOS, s, v))), ['falta 1', 'falta 1', 'completo', 'completo']);
  assert.equal(F.subtituloDoCadastro(false, F.faltamNoTodo(CAMPOS, v)), 'cadastro do cliente · faltam 2 coisas para fechar a ficha');
  assert.equal(F.fraseDoCadastro(2, 4), '2 de 4 itens essenciais preenchidos. Os que faltam estão marcados.');
  assert.equal(F.recusa(false, 'Alfa', '', CAMPOS, v), null);
  assert.deepEqual(F.recusa(true, ' ', '', CAMPOS, v), { erro: 'Escreva o nome do cliente.', secao: 'empresa' });
  assert.deepEqual(F.recusa(false, 'Alfa', 'drive', CAMPOS, v), { erro: 'A pasta do Drive precisa ser um endereço (https://…).', secao: 'canais' });
  assert.equal(F.recusa(false, 'Alfa', '', CAMPOS, { ...v, cnpj: '123' }).erro, 'CNPJ precisa de 14 números (ou CPF, 11).');
  assert.deepEqual(F.recusa(false, 'Alfa', '', CAMPOS, { ...v, contato_whatsapp: '9999' }), { erro: 'WhatsApp do responsável: use DDD e número, como (74) 99999-9999.', secao: 'responsavel' });
  assert.equal(F.recusa(false, 'Alfa', '', CAMPOS, { ...v, contrato_fim: '2026-01-01' }).erro, 'O fim previsto do contrato vem antes do início.');
  const corpo = F.corpoDoCadastro('1', 'Alfa', CAMPOS, { ...v, cidade: ' Irecê ' });
  assert.equal(corpo.acao, 'cadastro'); assert.equal(corpo.campos.cidade, 'Irecê'); assert.equal(corpo.campos.contrato_fim, ''); assert.equal(Object.keys(corpo.campos).length, CAMPOS.length);
  assert.deepEqual([F.corpoDoCadastro('', ' Nova ', CAMPOS, v).acao, F.corpoDoCadastro('', ' Nova ', CAMPOS, v).nome], ['criar', 'Nova']);
  assert.equal(F.avisoDoCadastro(true, 'Nova', {}), 'Nova cadastrado.'); assert.equal(F.avisoDoCadastro(true, 'Nova', { reativado: true }), 'Nova voltou para o painel.'); assert.equal(F.avisoDoCadastro(false, 'Alfa', {}), 'Cadastro salvo.');
});

test('ficha: as abas Conteúdo e Demandas', () => {
  const A = F.abaConteudo(itens, HOJE, 'todas', false);
  assert.equal(A.titulo, '5 conteúdos em aberto · a veiculação mais antiga primeiro');
  assert.deepEqual(A.lista.map((p) => p.veiculacao_iso || p.prazo_iso || ''), ['2026-11-20', '2026-12-01', HOJE, '2026-12-20', '']);
  assert.deepEqual(A.fichas.map((f) => f[2]), [5, 2, 1, 0]); assert.equal(A.vencidas.length, 2);
  assert.deepEqual(A.barras.map((b) => [b.status, b.n, b.pct]), [['Pode Fazer', 3, 100], ['Ag. Informação', 1, 33], ['Em Alteração', 1, 33]]);
  assert.deepEqual(F.abaConteudo(itens, HOJE, 'vencidas', false).lista.length, 2);
  assert.deepEqual(F.abaConteudo(itens, HOJE, 'status:Em Alteração', false).lista.map((p) => p.status), ['Em Alteração']);
  assert.deepEqual(F.abaConteudo(itens, HOJE, 'todas', true).lista.map((p) => p.status), ['Ag. Informação', 'Em Alteração', 'Pode Fazer', 'Pode Fazer', 'Pode Fazer']);
  assert.equal(F.abaConteudo(itens, HOJE, 'todas', true).titulo, '5 conteúdos em aberto · juntos por status');
  assert.deepEqual(F.abaConteudo(itens, HOJE, 'aprovacao', false).vazio, ['Nenhum conteúdo neste recorte', '']);
  assert.equal(F.abaConteudo([], HOJE, 'todas', false).vazio[0], 'Nenhum conteúdo em aberto');
  const D = F.abaDemandas([...itens, peca({ origem: 'solicitacao', status: 'concluída', prazo_iso: '2026-11-02' }), peca({ origem: 'solicitacao', status: 'Feito', prazo_iso: '2026-12-02' })], 'Alfa', false);
  assert.deepEqual([D.abertos, D.concluidos, D.lista.length, D.titulo], [1, 2, 1, 'Pedidos em aberto · fora do conteúdo mensal']);
  const C2 = F.abaDemandas([...itens, peca({ origem: 'solicitacao', status: 'concluída', prazo_iso: '2026-11-02' }), peca({ origem: 'solicitacao', status: 'Feito', prazo_iso: '2026-12-02' })], 'Alfa', true);
  assert.deepEqual(C2.lista.map((p) => p.prazo_iso), ['2026-12-02', '2026-11-02']);
  assert.equal(F.abaDemandas([], 'Alfa', false).vazio[1], 'Banner, site, evento, vídeo: o que Alfa pedir fora do mensal aparece aqui, com o dono e o prazo.');
  assert.deepEqual(F.contadores(itens), { conteudo: 5, demandas: 1 });
});

test('ficha: Ecossistema e Financeiro', () => {
  const sis = [{ id: 'vybe_os', nome: 'Vybe OS', estado: 'ok', detalhe: 'Ativo.', acao: 'cadastro' }, { id: 'bots', nome: 'Bots e WhatsApp', estado: 'falta', detalhe: 'falta o grupo', acao: 'grupo' }, { id: 'drive', nome: 'Google Drive', estado: 'falta', detalhe: 'sem pasta', acao: 'drive' },
    { id: 'hub', nome: 'Vybe Hub', estado: 'conferir', detalhe: 'O Hub lista…', acao: 'abrir_hub', link: 'https://hub.example.test/admin' }];
  const E = F.ecossistema(sis, alfa, true);
  assert.equal(E.titulo, 'Onde Alfa existe · 4 sistemas, um cadastro só');
  assert.deepEqual(E.linhas.map((x) => [x.situacao, x.botao, x.sub]), [['tudo certo', 'Completar cadastro', 'operação e painel'], ['falta ligar', 'Informar o grupo', 'o grupo do cliente'], ['falta ligar', 'Ligar a pasta', 'a pasta do cliente'], ['para conferir', 'Abrir', 'o portal do cliente']]);
  assert.deepEqual(E.resumo, ['1 de 4 sistemas completos', '2 de 4 campos do cadastro', '2 links faltando']);
  assert.deepEqual([E.laranja.numero, E.laranja.titulo, E.laranja.apoio, E.laranja.primeiro.id], ['2', 'sistemas ainda sem este cliente', 'Bots e WhatsApp e Google Drive. O cadastro é um só e vale em todos.', 'bots']);
  assert.deepEqual(F.ecossistema(sis, alfa, false).linhas.map((x) => x.botao), ['', '', '', 'Abrir']);
  const ok = F.ecossistema([sis[0], sis[3]], alfa, true).laranja;
  assert.deepEqual([ok.titulo, ok.apoio], ['Tudo ligado.', 'Vybe Hub fica para conferir à mão. Os sistemas leem o mesmo cadastro deste cliente.']); // o Hub não segura mais o laranja
  const C1 = { cliente_id: 1, valor_mensal: 4500, inicio: '2026-02-01', renovacao: '2027-02-01', status: 'ativo' }, F1 = { cliente_id: 1, valor_mensal: 4000, custo: 2790, margem_percentual: 38.2, zona_critica: false, status_pagamento: 'em_dia', pacote_nome: 'Plus' };
  const A = F.financeiro(C1, F1);
  assert.deepEqual(A.cartoes.map((c) => [c.numero.replace(/\s/g, ' '), c.botao]), [['R$ 4.500', 'Editar em Contratos'], ['R$ 2.790', 'Trocar o pacote'], ['38%', 'Como é calculada']]);
  assert.equal(A.cartoes[0].frase, 'por mês · desde 01/02/2026 · renova em 01/02/2027'); assert.equal(A.laranja, null); assert.equal(A.calmo.replace(/\s/g, ' '), 'Contrato de R$ 4.500 por mês, com 38% de margem.');
  assert.deepEqual(A.linhas.map((x) => x[1]), ['em dia', '01/02/2026', '01/02/2027', 'ativo']);
  const vazio = F.financeiro(null, null);
  assert.deepEqual(vazio.cartoes.map((c) => c.numero), ['sem valor', 'sem pacote', 'sem dado']); assert.equal(vazio.laranja.rotulo, 'falta o contrato'); assert.equal(vazio.origem, 'informado à mão, sem contrato'); assert.equal(vazio.semMargem, true);
  assert.equal(F.financeiro(C1, { ...F1, status_pagamento: 'atrasado' }).laranja.titulo, 'O pagamento desta conta está em atraso');
  assert.equal(F.financeiro(C1, { ...F1, pacote_nome: null, custo: null }).laranja.rotulo, 'falta o pacote');
  const critica = F.financeiro(C1, { ...F1, margem_percentual: 12, zona_critica: true });
  assert.deepEqual([critica.laranja.numero, critica.cartoes[2].tom, critica.cartoes[2].frase], ['12%', 'perigo', 'na zona crítica: o custo come quase todo o contrato']);
  assert.equal(F.financeiro(null, F1).cartoes[0].numero.replace(/\s/g, ' '), 'R$ 4.000'); // sem contrato, vale o de Finanças
});
