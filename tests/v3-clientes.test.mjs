// Gestão de clientes no v3 (v3/src/regras/clientes.ts e saude.ts): quem é cada linha, situação, filtros, ordem e frases.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v3/src/regras/clientes.ts';
import { saudeDaCarteira } from '../v3/src/regras/saude.ts';

const HOJE = '2026-12-10';
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'Alfa', clientes: ['Alfa'], formato: 'Card', grupo: 'Criação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '',
  prazo_iso: '', veiculacao_iso: '', responsavel_ids: [], responsaveis: [], tem_briefing: true, origem: 'conteudo', ...o });
const CAMPOS = [{ chave: 'cnpj', rotulo: 'CNPJ', coluna: 'cnpj', obrigatorio: true }, { chave: 'cidade', rotulo: 'Cidade', obrigatorio: true }, { chave: 'site', rotulo: 'Site' }];
const ficha = (id, nome, o = {}) => ({ id, nome, ativo: true, status: 'Ativo', heads: '', ...o });
const DADOS = { cadastro_def: { campos: CAMPOS }, acessos: [{ id: 'a1', nome: 'Dados & Acessos - Alfa', cliente: 'Alfa', drive: 'https://drive.google.com/x' }], clientes: [
  ficha(1, 'Alfa', { responsavel: 'Vinícius', heads: 'Bia Souza, Caio Lima', segmento: 'Academia', cnpj: '1', cadastro: { cidade: 'Irecê' }, proxima_reuniao: '2026-12-14', ultima_reuniao: '2026-11-01', nps: 9 }),
  ficha(2, 'Restaurante Brussolo', { responsavel: 'Ewerton', heads: 'Bia Souza', segmento: 'Restaurante', nps: 5, dashboard: 'Dasatualizado' }),
  ficha(3, 'DiaCenter', { status: 'Inativo', ativo: false }),
  ficha(4, 'Importado', { status: '', ativo: true }),
  ficha(5, 'Antigo', { status: '', ativo: false })] };
const PECAS = [peca({ veiculacao_iso: '2026-12-01' }), peca({ veiculacao_iso: '2026-12-20' }), peca({ status: 'Finalizado', veiculacao_iso: '2026-12-01' }), peca({ origem: 'solicitacao' }),
  peca({ cliente: 'Brussolo', clientes: ['Brussolo', 'Alfa'], prazo_iso: '2026-12-02' }), peca({ cliente: 'ACE', clientes: ['ACE'] }), peca({ cliente: 'copirece', clientes: ['copirece'] })];
const nota = (cliente, clienteId, score, o = {}) => ({ cliente, clienteId: String(clienteId), score, risco: score < 40 ? 'alto' : 'medio', precisa: score < 52, vencidas: 0, motivos: ['2 peças com a veiculação vencida', 'sem reunião', 'outro'], head: '', ...o });
const Q = C.montar(DADOS, PECAS, [nota('Alfa', 1, 44), nota('Restaurante Brussolo', 2, 80)], null, HOJE);
const de = (nome) => Q.linhas.find((l) => l.nome === nome);

test('clientes: uma linha por nome, com apelido, aproximação entre nomes longos e quem só está na operação', () => {
  assert.deepEqual(Q.linhas.map((l) => l.nome), ['ACE', 'Alfa', 'Antigo', 'Copirecê', 'DiaCenter', 'Importado', 'Restaurante Brussolo']);
  assert.equal(de('ACE').situacao, 'sem'); // "ACE" não cai em "DiaCenter"
  assert.deepEqual([de('Alfa').situacao, de('DiaCenter').situacao, de('Importado').situacao, de('Antigo').situacao], ['ativos', 'inativos', 'sem', 'inativos']);
  assert.deepEqual([de('Alfa').pecas, de('Alfa').vencidas, de('Alfa').pedidos], [3, 2, 1]);
  assert.deepEqual([de('Restaurante Brussolo').pecas, de('Restaurante Brussolo').vencidas], [1, 1]);
  assert.deepEqual([de('Alfa').carteira, de('Restaurante Brussolo').carteira, de('Copirecê').carteira, de('ACE').carteira], ['vinicius', 'ewerton', 'vinicius', '']);
  assert.deepEqual(de('Alfa').cadastro, { feitos: 2, total: 2, faltam: [], tem: ['CNPJ', 'Cidade'] });
  assert.deepEqual(de('Restaurante Brussolo').cadastro.faltam, ['CNPJ', 'Cidade']);
  assert.equal(de('ACE').cadastro, null);
  assert.equal(de('Alfa').acesso.id, 'a1');
  assert.equal(de('Alfa').precisa, true); assert.equal(de('Importado').nota, null);
});

test('clientes: filtros, recortes e contagens', () => {
  const f = C.FILTRO_INICIAL;
  assert.deepEqual(C.visiveis(Q, f).map((l) => l.nome), ['Alfa', 'Restaurante Brussolo']);
  assert.deepEqual([C.contagem(Q, f, 'ativos'), C.contagem(Q, f, 'inativos'), C.contagem(Q, f, 'sem')], [2, 2, 3]);
  assert.deepEqual(C.visiveis(Q, { ...f, busca: 'copirece', situacao: '' }).map((l) => l.nome), ['Copirecê']); // sem acento
  assert.deepEqual(C.visiveis(Q, { ...f, busca: 'restaur' }).map((l) => l.nome), ['Restaurante Brussolo']);
  assert.deepEqual(C.visiveis(Q, { ...f, busca: 'caio' }).map((l) => l.nome), ['Alfa']); // pelo head
  assert.deepEqual(C.visiveis(Q, { ...f, carteira: 'ewerton' }).map((l) => l.nome), ['Restaurante Brussolo']);
  assert.deepEqual(C.visiveis(Q, { ...f, head: 'caio' }).map((l) => l.nome), ['Alfa']);
  assert.deepEqual(C.visiveis(Q, { ...f, segmento: 'academia' }).map((l) => l.nome), ['Alfa']);
  assert.deepEqual(C.FOCOS.map(([k]) => C.doFoco(Q, f, k)), [1, 1, 1, 1, 1, 2, 1, 1]);
  assert.deepEqual(C.visiveis(Q, { ...f, foco: 'sem-contato' }).map((l) => l.nome), ['Alfa']); // 39 dias
  assert.deepEqual(C.visiveis(Q, { ...f, foco: 'painel-velho' }).map((l) => l.nome), ['Restaurante Brussolo']); // "Dasatualizado"
  assert.equal(C.painelEmDia('Atualizado'), true); assert.equal(C.painelEmDia('Dasatualizado'), false); assert.equal(C.painelEmDia('em dia'), true);
  assert.deepEqual(C.opcoesDeCarteira(Q, f).map((o) => o.n), [1, 1, 0]); // só os da situação escolhida
  assert.deepEqual(C.opcoesDeHead(Q, f), [{ id: 'bia', nome: 'Bia', n: 2 }, { id: 'caio', nome: 'Caio', n: 1 }]);
  assert.deepEqual(C.opcoesDeSegmento(Q.linhas).map((s) => s.nome), ['Academia', 'Restaurante']);
  assert.deepEqual(C.filtrosLigados({ ...f, segmento: 'academia', foco: 'detratores', situacao: 'sem' }, Q), ['Segmento: Academia', 'Detratores', 'Só na operação']);
});

test('clientes: ordem, rótulos da margem e frases', () => {
  const todas = C.visiveis(Q, { ...C.FILTRO_INICIAL, situacao: '' });
  assert.deepEqual(C.ordenar(todas, C.ORDEM_INICIAL).map((l) => l.nome).slice(0, 3), ['Alfa', 'Restaurante Brussolo', 'ACE']);
  // invertida: melhor nota primeiro, e quem não tem nota continua no fim, por nome
  assert.deepEqual(C.ordenar(todas, { coluna: 'saude', sentido: -1 }).map((l) => l.nome), ['Restaurante Brussolo', 'Alfa', 'ACE', 'Antigo', 'Copirecê', 'DiaCenter', 'Importado']);
  assert.deepEqual(C.ordenar(todas, { coluna: 'abertos', sentido: 1 }).map((l) => l.nome).slice(0, 2), ['Alfa', 'Restaurante Brussolo']);
  assert.deepEqual(C.ordenar(todas, { coluna: 'reuniao', sentido: -1 })[0].nome, 'Alfa');
  assert.deepEqual(C.trocarOrdem(C.ORDEM_INICIAL, 'saude'), { coluna: 'saude', sentido: -1 });
  assert.deepEqual(C.trocarOrdem(C.ORDEM_INICIAL, 'cliente'), { coluna: 'cliente', sentido: 1 });
  const padrao = C.ordenar(C.visiveis(Q, C.FILTRO_INICIAL), C.ORDEM_INICIAL);
  assert.deepEqual(padrao.map((_, k) => C.rotuloDaMargem(padrao, k, C.ORDEM_INICIAL)), ['Agora', 'Depois']);
  assert.equal(C.rotuloDaMargem(padrao, 0, { coluna: 'cliente', sentido: 1 }), '');
  assert.equal(C.frase(Q), '2 ativos · Vinícius 1, Ewerton 1 · nota média 62 de 100');
  assert.equal(C.cabeca(2, C.FILTRO_INICIAL, 'lista', C.ORDEM_INICIAL), '2 clientes ativos · pior nota primeiro');
  assert.equal(C.cabeca(1, { ...C.FILTRO_INICIAL, situacao: 'inativos' }, 'lista', { coluna: 'cliente', sentido: -1 }), '1 cliente inativo · por nome, de trás para a frente');
  assert.equal(C.reuniaoCurta('2026-12-14'), 'seg 14/12'); assert.equal(C.reuniaoCurta(''), 'sem data');
  assert.deepEqual(C.detalhe(de('Alfa')).saude, ['Saúde 44', '2 peças com a veiculação vencida · sem reunião']);
  assert.equal(C.detalhe(de('Alfa')).aberto, '3 peças, 2 com a veiculação vencida · 1 pedido');
  assert.deepEqual(C.detalhe(de('Restaurante Brussolo')).cadastro, { titulo: 'Cadastro 0 de 2', tem: [], falta: ['CNPJ'], resto: 1 });
  // a peça de dois clientes vencida conta uma vez
  assert.deepEqual(C.deOlho(Q, C.FILTRO_INICIAL).map((x) => x.n), [2, 1, 1, 2]);
  const L = C.laranja(Q, C.FILTRO_INICIAL);
  assert.deepEqual([L.rotulo, L.numero, L.titulo, L.abrir, L.ligar], ['quem precisa de você', 1, 'cliente com nota abaixo de 52', 'Alfa', '']);
  assert.equal(L.apoio, 'A pior nota é de Alfa: 44, com 2 vencidas.');
  const semNota = C.montar(DADOS, PECAS, [], null, HOJE);
  assert.deepEqual([C.laranja(semNota, C.FILTRO_INICIAL).rotulo, C.laranja(semNota, C.FILTRO_INICIAL).numero], ['o que falta registrar', 1]);
  assert.deepEqual(C.aCarteira(Q), ['Nota média 62', 'a conta da saúde ainda não carregou nesta tela']);
  assert.deepEqual(C.aCarteira({ ...Q, resumo: { media: 70, total: 4, limite: 52, precisam: 1, vencidas: 3, causa: 'atraso de veiculação', deAtraso: true, clientesDaCausa: 2, semEla: 84, tira: 20, tiraIgual: false } }), ['Resolvidas as vencidas, vai a 84', 'hoje são elas que tiram até 20 pontos de 2 clientes']);
  assert.deepEqual(C.porHead(Q), [{ id: 'bia', nome: 'Bia', n: 2, media: 62 }, { id: 'caio', nome: 'Caio', n: 1, media: 44 }]);
  assert.equal(C.linkValido('https://drive.google.com/x'), true); assert.equal(C.linkValido('drive.google.com'), false);
});

test('clientes: pedidos, lote e a nota pelo motor oficial', () => {
  assert.deepEqual(C.CORPO.reativar(de('DiaCenter')), { acao: 'ativar', id: '3' });
  assert.deepEqual(C.CORPO.reativar({ ...de('DiaCenter'), ficha: { ...de('DiaCenter').ficha, nao_e_cliente: true } }), { acao: 'reconhecer', id: '3' });
  const marcados = [de('Alfa'), de('DiaCenter'), de('ACE')], L = C.lote(marcados);
  assert.deepEqual(L.map((x) => x.texto), ['Cadastrar 1', 'Painel atualizado', 'Painel desatualizado', 'Desativar (1)', 'Reativar (1)']);
  assert.deepEqual(L[0].alvo.map((l) => l.nome), ['ACE']); // cadastrar não reativa quem está inativo
  assert.deepEqual(L[1].alvo.map((l) => l.nome), ['Alfa', 'DiaCenter']);
  assert.deepEqual(C.corpoDoLote('desatualizado', de('Alfa')), { acao: 'ficha', id: '1', campos: { dashboard: 'Desatualizado' } });
  assert.deepEqual(C.corpoDoLote('cadastrar', de('ACE')), { acao: 'criar', nome: 'ACE' });
  assert.equal(C.fimDoLote(2, ['ACE']), '2 feitos · não deu em: ACE'); assert.equal(C.fimDoLote(1, []), '1 cliente atualizado');
  const s = saudeDaCarteira(PECAS.filter((p) => p.origem === 'conteudo'), DADOS.clientes, null, HOJE), alfa = s.notas.find((x) => x.cliente === 'Alfa');
  assert.ok(alfa && alfa.score < 100 && alfa.score >= 0, 'a Alfa tem nota e perdeu ponto pelas vencidas');
  assert.equal(alfa.clienteId, '1'); assert.ok(alfa.motivos.length > 0);
  assert.equal(s.resumo.limite, 52); assert.equal(typeof s.resumo.media, 'number');
});
