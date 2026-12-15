// A lista de Planejamentos (v3/src/regras/planejamentos.ts), regra a regra do inventário v3/inventario/planejamentos.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../v3/src/regras/planejamentos.ts';

const HOJE = '2026-12-03';
const plano = (o = {}) => ({ id: '1', mes: '2027-01-01', estado: 'revisar', versao: 1, ...o });
const posto = (cliente, planejamento = null, o = {}) => ({ cliente_id: cliente, cliente, segmento: 'Restaurante', meu: false, planejamento, alertas: null, ...o });
const POSTOS = [posto('Zeta', plano({ id: 'z', estado: 'enviado' })), posto('Alfa', plano({ id: 'a', estado: 'ajustes', versao: 2 }), { meu: true, alertas: { atrasadas: [{}], aprovar: [], sem_info: [{}, {}], atrasadas_total: 12 } }),
  posto('Beta'), posto('Café Açaí', plano({ id: 'c', estado: 'revisar' }), { segmento: 'Gastronomia' }), posto('Delta', plano({ id: 'd', estado: 'aprovado', mes: '2026-12-01' })), posto('Eco', plano({ id: 'e', estado: 'cadastrado' }))];

test('meses, o mês inicial e quem tem planejamento no mês', () => {
  assert.deepEqual([P.meses(POSTOS, HOJE), P.mesInicial(POSTOS, HOJE), P.meses([], HOJE), P.mesInicial([], HOJE), P.somarMes('2026-12', 1), P.somarMes('2026-01', -1)], [['2026-12', '2027-01'], '2027-01', ['2026-12', '2027-01'], '2027-01', '2027-01', '2025-12']);
  const dez = P.noMes(POSTOS, '2026-12');
  assert.deepEqual(dez.filter((x) => x.planejamento).map((x) => x.cliente), ['Delta']);
  assert.deepEqual([P.temMaisNovo(POSTOS[0], '2026-12'), P.temMaisNovo(POSTOS[4], '2026-12'), P.temMaisNovo(POSTOS[2], '2026-12')], [true, false, false]);
  assert.deepEqual([P.mesComAno('2027-01'), P.mesCurto('2026-12'), P.nomeDoMes('2026-03')], ['Janeiro de 2027', 'dez', 'março']);
});

test('fichas, busca, situação, ordem e os três grupos', () => {
  const jan = P.noMes(POSTOS, '2027-01'), c = P.contar(jan);
  assert.deepEqual(c, { todos: 6, meus: 1, acao: 2, sem: 2, com: 4 });
  const nomes = (f) => P.filtrar(jan, { ficha: 'todos', busca: '', situacao: '', ...f }).map((x) => x.cliente);
  assert.deepEqual([nomes({ ficha: 'meus' }), nomes({ ficha: 'acao' }), nomes({ ficha: 'sem' }), nomes({ busca: 'cafe ACAI' }), nomes({ busca: 'gastro' }), nomes({ situacao: 'enviado' }), nomes({ ficha: 'sem', situacao: 'enviado' })],
    [['Alfa'], ['Alfa', 'Café Açaí'], ['Beta', 'Delta'], ['Café Açaí'], ['Café Açaí'], ['Zeta'], []]);
  assert.deepEqual(P.ordenar(jan).map((x) => x.cliente), ['Alfa', 'Café Açaí', 'Zeta', 'Eco', 'Beta', 'Delta']);
  assert.deepEqual(P.grupos(jan).map((g) => [g.nome, g.tom, g.postos.map((x) => x.cliente)]), [['Agora', 'perigo', ['Alfa', 'Café Açaí']], ['Andando', '', ['Zeta', 'Eco']], ['Falta', 'alerta', ['Beta', 'Delta']]]);
  assert.deepEqual([P.vazioDoFiltro({ ficha: 'todos', busca: 'x', situacao: '' }).texto, P.vazioDoFiltro({ ficha: 'sem', busca: ' ', situacao: '' }).texto], ['Confira a busca.', 'Troque a ficha ou a situação.']);
  assert.deepEqual([P.subtitulo('2027-01', c, 'pronto'), P.subtitulo('2027-01', { ...c, acao: 1, todos: 1 }, 'pronto'), P.subtitulo('2027-01', { ...c, acao: 0 }, 'pronto'), P.subtitulo('2027-01', c, 'erro'), P.subtitulo('2027-01', c, 'carregando'), P.cabecaDaFolha('2027-01', c)],
    ['janeiro de 2027 · 4 de 6 clientes · 2 pedem ação', 'janeiro de 2027 · 4 de 1 cliente · 1 pede ação', 'janeiro de 2027 · 4 de 6 clientes · nada pedindo ação', 'não foi possível buscar', 'buscando os planejamentos', '· 4 de 6 com planejamento']);
});

test('a linha: trilha, etapas, versão, peças, OK do head e os avisos', () => {
  assert.deepEqual(['revisar', 'enviado', 'ajustes', 'aprovado', 'cadastrado'].map((e) => { const t = P.trilha(e); return `${t.feitos} ${t.tom} ${t.fala}`; }),
    ['1 acao Etapa 2 de 5: Para revisar', '2 agente Etapa 3 de 5: Com o cliente', '3 perigo Etapa 4 de 5: Ajustes pedidos', '4 pronto Etapa 5 de 5: Aprovado', '4 pronto Etapa 5 de 5: Aprovado']);
  const et = (o) => P.etapas(plano(o)).map((e) => `${e.feita ? '✓' : e.daVez ? '>' : ' '}${e.nome}`);
  assert.deepEqual([et({ estado: 'revisar' }), et({ estado: 'ajustes', versao: 3 }), et({ estado: 'aprovado' })],
    [['✓Escrito', '>Revisado', ' Enviado ao cliente', ' Aprovado pelo cliente'], ['✓Escrito', '✓Revisado', '✓Enviado ao cliente', '>Ajustes da versão 3', ' Aprovado pelo cliente'], ['✓Escrito', '✓Revisado', '✓Enviado ao cliente', '✓Aprovado pelo cliente']]);
  assert.deepEqual([P.versao(plano({ versao: 2 })), P.pecasDe(plano()), P.pecasDe(plano({ revisao: { total: 1 } })), P.pecasDe(plano({ revisao: { total: 12 } })), P.pedeAcao(plano()), P.pedeAcao(plano({ estado: 'aprovado' })), P.pedeAcao(null)], ['jan · v2', '', '1 peça', '12 peças', true, false, false]);
  assert.deepEqual([P.okDoHead(posto('A', plano({ revisao: { total: 4, head_ok: 4 } }), { meu: true })), P.okDoHead(posto('A', plano({ revisao: { total: 4, head_ok: 1 } }))), P.okDoHead(posto('A', plano()))],
    [{ voce: true, conta: '4/4', dica: '4 de 4 peças com o OK do head', tudo: true }, { voce: false, conta: '1/4', dica: '1 de 4 peças com o OK do head', tudo: false }, { voce: false, conta: '', dica: '', tudo: false }]);
  assert.deepEqual([P.contasDoAlerta(POSTOS[1].alertas), P.contasDoAlerta(null), P.pilulas(POSTOS[1].alertas), P.pilulas({ aprovar_total: 1 })],
    [{ atrasadas: 12, aprovar: 0, semInfo: 2 }, { atrasadas: 0, aprovar: 0, semInfo: 0 }, [{ texto: '12 atrasadas', tom: 'perigo' }, { texto: '2 sem info', tom: '' }], [{ texto: '1 aprovar', tom: '' }]]);
  assert.deepEqual(P.deOlho(P.noMes(POSTOS, '2027-01')), [{ texto: '0 peças para aprovar', tom: '' }, { texto: '12 peças atrasadas', tom: 'perigo' }, { texto: '2 peças sem informação', tom: 'alerta' }]);
});

test('a coluna: o cartão do Augusto nos três casos e o mês em números', () => {
  const jan = P.noMes(POSTOS, '2027-01'), c = P.cartao(jan, '2027-01');
  assert.deepEqual([c.caso, c.rotulo, c.frase, c.apoio, c.botao, c.segundo, c.posto.cliente], ['acao', 'Augusto · o que trava janeiro', 'Alfa pediu ajustes na versão 2', '12 peças atrasadas · 2 sem informação.', 'Abrir a versão 2', 'Ver os ajustes', 'Alfa']);
  const rev = P.cartao([posto('Rev', plano())], '2027-01');
  assert.deepEqual([rev.frase, rev.apoio, rev.segundo], ['Rev espera a revisão', 'Revise peça a peça e mande ao cliente.', 'Editar e revisar']);
  assert.equal(P.cartao([posto('Aj', plano({ estado: 'ajustes' }))], '2027-01').apoio, 'O cliente devolveu: ajuste e mande de novo.');
  const sem = P.cartao([posto('A'), posto('B'), posto('C', plano({ estado: 'enviado' }))], '2027-01'), um = P.cartao([posto('A')], '2027-01'), emDia = P.cartao([posto('C', plano({ estado: 'enviado' }))], '2027-01');
  assert.deepEqual([sem.caso, sem.frase, sem.botao, um.frase, um.botao, emDia.caso, emDia.frase, emDia.apoio, emDia.botao],
    ['sem', '2 clientes sem planejamento de janeiro', 'Ver os 2', '1 cliente sem planejamento de janeiro', 'Começar', 'emDia', 'Todos com planejamento de janeiro', 'Nada esperando revisão nem ajuste.', '']);
  assert.deepEqual(P.numerosDoMes(jan).map((l) => `${l.nome} ${l.n}/${l.total}`), ['Aprovados 0/6', 'Peças cadastradas 1/6', 'Com o cliente 1/6', 'Para revisar 1/6', 'Ajustes pedidos 1/6']);
  assert.equal(P.numerosDoMes([posto('A')]).some((l) => l.estado === 'cadastrado'), false);
  assert.deepEqual([P.criarOQueFalta(1), P.criarOQueFalta(4)], ['Criar o que falta', 'Criar os 4 que faltam']);
});

test('criar, apagar e os documentos do mês: corpos e textos', () => {
  assert.deepEqual([P.conteudoColado('  '), P.conteudoColado('```json\n{"conteudo":{"pecas":[]}}\n```'), P.conteudoColado('{"pecas":[1]}'), P.conteudoColado('não é json')],
    [{}, { conteudo: { pecas: [] } }, { conteudo: { pecas: [1] } }, { erro: 'O conteúdo colado não é um JSON válido. Copie de novo a resposta do agente.' }]);
  assert.deepEqual([P.corpoDeCriar('12', '2027-01', ' ', undefined), P.corpoDeCriar('12', '2027-01', 'Mês de verão', { pecas: [] })], [{ acao: 'criar', cliente_id: '12', mes: '2027-01', titulo: 'Planejamento de conteúdo' }, { acao: 'criar', cliente_id: '12', mes: '2027-01', titulo: 'Mês de verão', conteudo: { pecas: [] } }]);
  const perg = (e) => P.perguntaDeApagar('VOA', plano({ estado: e }));
  assert.deepEqual(perg('revisar'), { titulo: 'Apagar o planejamento de VOA de janeiro?', texto: 'Ele sai da lista e o mês fica livre para começar outro. Os documentos do mês ficam.', confirmar: 'Apagar planejamento' });
  assert.match(perg('enviado').texto, /O link que o cliente recebeu deixa de abrir\./); assert.match(perg('aprovado').texto, /O cliente já aprovou/); assert.match(perg('cadastrado').texto, /continuam na Produção/);
  assert.deepEqual([P.corpoDeApagar('9'), P.corpoDoLink('12', '2027-01', ' https://x ', ' Doc '), P.corpoDoArquivo('12', '2027-01', 'a.pdf', 'application/pdf', 'QQ==')],
    [{ acao: 'estado', id: '9', estado: 'arquivado' }, { acao: 'documento_link', cliente_id: '12', mes: '2027-01', url: 'https://x', nome: 'Doc' }, { acao: 'documento_arquivo', cliente_id: '12', mes: '2027-01', nome: 'a.pdf', mime: 'application/pdf', conteudo: 'QQ==' }]);
  assert.deepEqual([P.recusaDoArquivo({ name: 'a.pdf', size: 10 }), P.recusaDoArquivo({ name: 'b.pdf', size: 4 * 1024 * 1024 }), P.dicaDoClipe(0), P.dicaDoClipe(1), P.dicaDoClipe(3), P.dicaDoDoc({ id: 1, nome: 'Doc', url: 'x', tipo: 'arquivo', autor: 'Bia' }), P.dicaDoDoc({ id: 1, nome: 'Doc', url: 'x' }), P.semDocumentos('2027-01')],
    ['', 'b.pdf: acima de 3 MB. Suba no Drive e cole o link.', 'Juntar documentos do mês', '1 documento do mês', '3 documentos do mês', 'Doc · por Bia · no Drive', 'Doc', 'Nada guardado para janeiro. Doc de conteúdos, roteiros, briefing do cliente…']);
});

test('a janela: etapas, placar, ações de cada estado, mandar, aprovar e o histórico', () => {
  const det = (o = {}) => ({ id: '9', cliente_id: '1', cliente: 'VOA', mes: '2027-01-01', estado: 'revisar', versao: 3, pode_editar: true, revisao: { total: 6, head_ok: 3, head_ajustar: 1, cliente_aprovadas: 0, cliente_ajustes: 0 }, conteudo: { pecas: [{ formato: 'Card', tema: 'A', data: '2027-01-05' }, { formato: 'Reels', tema: 'B', data: '2027-01-12', conteudo_id: 77 }] }, ...o });
  const et = (e) => P.ETAPAS_DA_JANELA(e).map((x) => `${x.feita ? '✓' : x.daVez ? '>' : ' '}${x.nome}`).join(' ');
  assert.deepEqual([et('revisar'), et('ajustes'), et('enviado'), et('aprovado'), et('cadastrado')], ['>Revisar  Com o cliente  Aprovado  Cadastrado', '>Ajustar  Com o cliente  Aprovado  Cadastrado', '✓Revisar >Com o cliente  Aprovado  Cadastrado', '✓Revisar ✓Com o cliente >Aprovado  Cadastrado', '✓Revisar ✓Com o cliente ✓Aprovado >Cadastrado']);
  assert.deepEqual([P.placar('revisar', det().revisao), P.placar('enviado', { total: 6, cliente_aprovadas: 2, cliente_ajustes: 1 }), P.placar('ajustes', { total: 6, head_ok: 6, cliente_aprovadas: 5, cliente_ajustes: 1 }), P.placar('enviado', { total: 6 }), P.placar('revisar', {})],
    [['Sua revisão: 3 de 6 OK · 1 para ajustar'], ['Cliente: 2 aprovadas · 1 com ajuste · 3 sem resposta'], ['Sua revisão: 6 de 6 OK', 'Cliente: 5 aprovadas · 1 com ajuste'], [], []]);
  const ac = (o) => P.acoes(det(o)).map((a) => `${a.principal ? '*' : ''}${a.texto}`);
  assert.deepEqual([ac({}), ac({ identidade: { nao_aprova: true } }), ac({ estado: 'enviado' }), ac({ estado: 'aprovado' }), ac({ estado: 'cadastrado' }), ac({ pode_editar: false })],
    [['Aprovar sem o cliente', '*Mandar para o cliente →'], ['Mandar para o cliente', '*Aprovar e cadastrar →'], ['Reabrir para editar', '*Gerar um link novo'], ['Reabrir para editar', 'Já cadastrei à mão', '*Cadastrar as 1 peça →'], [], []]);
  assert.deepEqual([P.avisoAntesDeMandar(det().revisao), P.avisoAntesDeMandar({ total: 6, head_ok: 4 }), P.avisoAntesDeMandar({ total: 6, head_ok: 6 })], ['1 peça marcada para ajustar. Dá para mandar assim mesmo.', '2 peças sem o seu OK. Dá para mandar assim mesmo.', '']);
  assert.deepEqual(P.perguntaDeAprovar(det()), { titulo: 'Aprovar o planejamento de VOA sem mandar ao cliente?', texto: '1 peça está marcada para ajustar. Fica registrado no histórico como aprovado pelo head.', confirmar: 'Aprovar' });
  assert.deepEqual([P.corpos.revisar('9', { assinatura: 'abc', estado: 'ok' }), P.corpos.enviar('9', true), P.corpos.aprovar('9', 3), P.corpos.estado('9', 'cadastrado'), P.corpos.comentar('9', ' oi ')],
    [{ acao: 'revisar_peca', id: '9', assinatura: 'abc', estado: 'ok', nota: '' }, { acao: 'enviar', id: '9', email: true }, { acao: 'aprovar_head', id: '9', versao: 3 }, { acao: 'estado', id: '9', estado: 'cadastrado' }, { acao: 'comentar', id: '9', texto: 'oi' }]);
  assert.deepEqual([P.textoDoWhatsapp('2027-01', 'https://x', false), P.nomeDoEvento('ajustes'), P.nomeDoEvento('outro'), P.linhaDoEvento({ tipo: 'editado', versao: 2, autor: 'Bia', em: '2026-12-03T15:04:00' }), P.linkDoDrive(det({ drive_doc_id: 'D', drive_pdf_id: 'P' }))],
    ['Olá! O planejamento de conteúdo de janeiro de 2027 está pronto para você aprovar peça por peça: https://x', 'Cliente pediu ajustes', 'outro', '03/12 15:04 · Bia · versão 2', { doc: 'https://docs.google.com/document/d/D/edit', pdf: 'https://drive.google.com/file/d/P/view' }]);
});

test('cadastrar as peças: os destinos pela regra de entrada e o resumo da confirmação', () => {
  const pecas = [{ formato: 'Card', tema: 'A', data: '2027-01-05' }, { formato: 'Card', tema: 'B', data: '2027-01-07' }, { formato: 'Reels', tema: 'C', data: '2027-01-12' }, { formato: 'Fotografia', tema: 'D', data: '' }, { formato: 'Stories', tema: 'E', data: '2027-01-20' }, { formato: 'Outro', tema: 'F', data: '2027-01-22' }, { formato: 'Card', tema: 'G', data: '2027-01-25', conteudo_id: 5 }];
  const d = { id: '9', cliente_id: '1', cliente: 'VOA', mes: '2027-01-01', estado: 'aprovado', versao: 3, pode_editar: true, conteudo: { pecas } };
  const destinos = P.destinosDoPlano(P.pecasPorCadastrar(d));
  assert.deepEqual(Object.keys(destinos).sort(), ['Card', 'Fotografia', 'Reels', 'Stories']);
  assert.deepEqual([destinos.Card.grupo_id, destinos.Card.status, destinos.Card.responsaveis.length, destinos.Reels.grupo_id, destinos.Reels.status, destinos.Reels.captacao, destinos.Reels.responsaveis, destinos.Fotografia.status, destinos.Fotografia.captacao, destinos.Stories.statusRotulo],
    ['novo_grupo__1', 'pode_fazer', 3, 'novo_grupo57911__1', 'a_fazer', 'Agendar Captação', [], 'pode_fazer', '', 'Pode Fazer']);
  const r = P.resumoDoCadastro(d, (id) => `Pessoa${id.slice(-2)} Silva`);
  assert.deepEqual([r.n, r.titulo, r.linhas.map((l) => `${l.formato} | ${l.status} | ${l.captacao} | ${l.destino} | ${l.dias}`)],
    [6, 'Cadastrar 6 peças', ['2 Card | Pode Fazer |  | Design & Edição | 05/01 · 07/01', '1 Reels | A Fazer | Agendar Captação | Produção (Foto e Vídeo) | 12/01', '1 Fotografia | Pode Fazer |  | Design & Edição | sem dia', '1 Story | Pode Fazer |  | Design & Edição | 20/01', '1 Avulso | Nova demanda |  | Solicitações de demanda | 22/01']]);
  assert.match(r.linhas[0].quem, /^Uma por pessoa da equipe \(.+\), para quem tem menos peças até a veiculação \(no empate, quem mais fez peças de VOA\)\.$/);
  assert.deepEqual([r.linhas[1].quem, r.linhas[4].quem, P.avisoDoCadastro(1, 'VOA'), P.avisoDoCadastro(6, 'VOA')], ['Fila de Produção, para a captação.', 'Sem responsável: quem faz a triagem distribui.', '1 demanda criada para VOA.', '6 demandas criadas para VOA.']);
  assert.deepEqual(P.demandasCriadas(d), { titulo: '1 demanda criada a partir deste planejamento', itens: [{ id: 'vybe:5', nome: 'Card - G', quando: 'veicula 25/01' }] });
  assert.deepEqual(P.corpos.cadastrar('9', 3, destinos).acao, 'cadastrar');
});

test('o rascunho: editar pelo documento, a revisão que fica pendente e o corpo de salvar', () => {
  const base = { resumo: 'x', pecas: [{ data: '2027-01-12', formato: 'Card', tema: 'B', assinatura: 'b', revisao_head: { estado: 'ajustar', nota: 'n' } }, { data: '2027-01-05', formato: 'Reels', tema: 'A', assinatura: 'a' }] };
  assert.deepEqual([P.validarDatasDaPeca({ data: '2027-01-05' }), P.validarDatasDaPeca({ data: '2027-02-30', tema: 'X' }), P.validarDatasDaPeca({ prazo: 'ontem', tema: 'Y' }), P.validarDatasDaPeca({ data: '2027-01-05', prazo: '2027-01-06' })],
    ['', 'Informe uma data válida para veiculação da peça "X".', 'Informe uma data válida para prazo da peça "Y".', 'O prazo da peça não pode ser depois da veiculação.']);
  const editada = P.editarNoRascunho(base, 1, { tema: 'A2', prazo: '' }, false).conteudo;
  assert.deepEqual([editada.pecas[1], editada.pecas[0] === base.pecas[0], editada.resumo, base.pecas[1].tema], [{ data: '2027-01-05', formato: 'Reels', tema: 'A2', assinatura: 'a', revisao_head: { estado: 'ok', nota: '' }, _ok_head: true }, true, 'x', 'A']);
  const soDatas = P.editarNoRascunho(base, 0, { data: '2027-01-14' }, true).conteudo;
  assert.deepEqual(soDatas.pecas[0], { data: '2027-01-14', formato: 'Card', tema: 'B', assinatura: 'b' });
  assert.deepEqual([P.editarNoRascunho(base, 9, {}, false).erro, P.editarNoRascunho(base, 'x', {}, false).erro, P.editarNoRascunho(base, 0, { prazo: '2027-02-01' }, false).erro], ['Peça não encontrada. Recarregue o planejamento.', 'Peça não encontrada. Recarregue o planejamento.', 'O prazo da peça não pode ser depois da veiculação.']);
  assert.deepEqual([P.mudouNoRascunho(editada.pecas[1], base.pecas[1]), P.mudouNoRascunho(base.pecas[0], base.pecas[0]), P.mudouNoRascunho(base.pecas[0], undefined), P.acharNoRascunho(base.pecas, 1), P.acharNoRascunho(base.pecas, undefined, 'a'), P.acharNoRascunho(base.pecas, undefined, 'z')], [true, false, true, 1, 1, -1]);
  const revista = P.revisarNoRascunho(editada, 1, 'ajustar', 'trocar a foto'), limpa = P.revisarNoRascunho(revista, 1, 'limpar', '');
  assert.deepEqual([revista.pecas[1].revisao_head, revista.pecas[1]._revisao_head_pendente, '_ok_head' in revista.pecas[1], limpa.pecas[1].revisao_head, limpa.pecas[1]._revisao_head_pendente], [{ estado: 'ajustar', nota: 'trocar a foto' }, { estado: 'ajustar', nota: 'trocar a foto' }, false, null, null]);
  assert.deepEqual([P.resumoDoRascunho(editada.pecas), P.revisoesPendentes(editada.pecas), P.revisoesPendentes(revista.pecas), P.revisoesPendentes(base.pecas)],
    [{ total: 2, head_ok: 1, head_ajustar: 1, cliente_aprovadas: 0, cliente_ajustes: 0 }, [{ posicao: 0, estado: 'ok', nota: '' }], [{ posicao: 0, estado: 'ajustar', nota: 'trocar a foto' }], []]);
  assert.deepEqual([P.corpoDeSalvar({ id: '9', versao: 3, titulo: 'T' }, editada).acao, P.corpoDeSalvar({ id: '9', versao: 3, titulo: 'T' }, editada).versao, P.avisoDeSalvo('enviado'), P.avisoDeSalvo('revisar')], ['editar', 3, 'Salvo. O link antigo deixou de valer; mande de novo quando quiser.', 'Planejamento salvo.']);
});

test('o editor do mês: filtros, a linha da peça e cada mudança no rascunho', () => {
  const c = { resumo: 'r', linhas: [{ titulo: 'L1', texto: 't' }], datas: [], pecas: [
    { data: '2027-01-05', formato: 'Card', tema: '01 · Abertura', assinatura: 'a', revisao_head: { estado: 'ok', por: 'Bia' }, telas: ['um', 'dois', 'três'] },
    { data: '', formato: 'Reels', tema: '', ajuste_cliente: 'trocar a música' },
    { data: '2027-01-20', formato: 'Carrossel', tema: 'C', revisao_cliente: { estado: 'ajuste', nota: 'mudar a capa', nome: 'Ana' }, revisao_head: { estado: 'ajustar', nota: 'x' }, conteudo_id: 9 }] };
  assert.deepEqual([P.contasDoFiltro(c.pecas), c.pecas.map((x) => P.passaNoFiltro(x, 'pedido')), c.pecas.map((x) => P.passaNoFiltro(x, 'sem-ok')), c.pecas.map((x) => P.pedidoDaPeca(x)), c.pecas.map((x) => P.situacaoDaPeca(x))],
    [{ todas: 3, pedido: 2, 'sem-ok': 1 }, [false, true, true], [false, true, false], ['', 'trocar a música', 'mudar a capa'], ['bom', '', 'ruim']]);
  assert.deepEqual([P.linhaDaPeca(c.pecas[0], 0), P.linhaDaPeca(c.pecas[1], 1).tema, P.linhaDaPeca(c.pecas[1], 1).sub, P.semNumero('3) Dica'), P.semNumero('Dica 3')],
    [{ n: '01', tema: 'Abertura', sub: 'Card · 05/01', pedido: '', situacao: 'bom', cor: '#d9534f' }, 'Sem tema', 'Reels · sem dia', 'Dica', 'Dica 3']);
  assert.deepEqual([P.temTelas(c.pecas[0]), P.temTelas({ formato: 'Reels' }), P.temTelas({ formato: 'Reels', telas: ['x'] }), P.ehRoteiro({ formato: 'Vídeo' }), P.ehRoteiro({ formato: 'Card' }), P.telasDe({ telas: 'a\n\nb' })], [true, false, true, true, false, ['a', 'b']]);
  assert.deepEqual(P.situacaoPorExtenso(c.pecas[2]), [{ texto: 'Cliente pediu ajuste · Ana', nota: 'mudar a capa', tom: 'ruim' }, { texto: 'Ajustar', nota: 'x', tom: 'ruim' }]);
  const E = P.edicao;
  assert.deepEqual([E.campo(c, 'resumo', 'novo').resumo, c.resumo, E.peca(c, 1, { tema: 'T', prazo: '' }).pecas[1], E.peca(c, 1, { tema: 'T' }).pecas[0] === c.pecas[0]], ['novo', 'r', { data: '', formato: 'Reels', tema: 'T', ajuste_cliente: 'trocar a música' }, true]);
  const nova = E.novaPeca(c, '2027-01-01');
  assert.deepEqual([nova.pecas.length, nova.pecas[3], E.novaPeca({}, '2027-02').pecas[0].data], [4, { data: '2027-01-01', formato: 'Card', tema: '', linha: '', objetivo: '', telas: [], legenda: '', referencia: '', observacao: '' }, '2027-02-01']);
  const dup = E.duplicar(c, 2);
  assert.deepEqual([dup.pecas.length, dup.pecas[3], dup.pecas[2] === c.pecas[2]], [4, { data: '2027-01-20', formato: 'Carrossel', tema: 'C' }, true]);
  assert.deepEqual([E.tirarPeca(c, 0).pecas.map((p) => p.formato), P.depoisDeTirar(2, 2), P.depoisDeTirar(0, 2), P.depoisDeTirar(0, 0)], [['Reels', 'Carrossel'], 'peca:1', 'peca:0', 'mes']);
  assert.deepEqual([E.tela(c, 0, 0, 1).pecas[0].telas, E.tela(c, 0, 2, -1).pecas[0].telas, E.tela(c, 0, 2, 1).pecas[0].telas, E.tela(c, 0, 1, 0).pecas[0].telas, E.tela(c, 0, 0, 'nova').pecas[0].telas, E.tela(c, 0, 1, { texto: 'DOIS' }).pecas[0].telas],
    [['dois', 'um', 'três'], ['um', 'três', 'dois'], ['um', 'dois', 'três'], ['um', 'três'], ['um', 'dois', 'três', ''], ['um', 'DOIS', 'três']]);
  assert.deepEqual([E.linha(c, 0, { titulo: 'X' }).linhas, E.novaLinha(c).linhas.length, E.tirarLinha(c, 0).linhas, E.novaData(c).datas, E.data(E.novaData(c), 0, { nome: 'Natal' }).datas, E.tirarData(E.novaData(c), 0).datas],
    [[{ titulo: 'X', texto: 't' }], 2, [], [{ data: '', nome: '', texto: '' }], [{ data: '', nome: 'Natal', texto: '' }], []]);
  assert.deepEqual([P.perguntaDeTirar('peca', 2).titulo, P.perguntaDeTirar('linha', 0).titulo, P.perguntaDeTirar('data', 0).titulo, P.cabecaDaPeca(c.pecas[1]), P.cabecaDaPeca(c.pecas[0]).titulo, P.origemDoPlano({ versao: 2, origem: 'agente' }), P.origemDoPlano({ versao: 1, origem: 'painel' })],
    ['Tirar a peça 03?', 'Tirar esta linha?', 'Tirar esta data?', { titulo: 'Peça sem tema', sub: 'Reels · sem dia' }, 'Abertura', 'versão 2 · publicado pelo agente', 'versão 1 · feito no painel']);
});

test('a marca do cliente: o corpo guarda cor, cor de apoio e fonte como estavam', () => {
  const d = { cliente_id: '7', identidade: { logo: 'https://x/l.png', cor: '#2f7d5b', cor_apoio: '#1d2227', fonte: 'Montserrat', nao_aprova: false } };
  assert.deepEqual(P.corpoDaMarca(d, { logo: ' https://y/n.png ', logo_drive: '', tom: 'leve', nao_aprova: true }), { acao: 'identidade', cliente_id: '7', logo: 'https://y/n.png', logo_drive: '', tom: 'leve', nao_aprova: true, cor: '#2f7d5b', cor_apoio: '#1d2227', fonte: 'Montserrat' });
  assert.deepEqual(P.corpoDaMarca({ cliente_id: '7', identidade: null }, { logo: '', logo_drive: 'abc', tom: '', nao_aprova: false }), { acao: 'identidade', cliente_id: '7', logo: '', logo_drive: 'abc', tom: '', nao_aprova: false, cor: null, cor_apoio: null, fonte: null });
  assert.deepEqual([P.logoValido('https://x/logo.png'), P.logoValido('http://x/logo.png'), P.logoValido('https://x'), P.logoValido('')], [true, false, false, false]);
});
