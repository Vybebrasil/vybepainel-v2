// Centro no v3 (v3/src/regras/centro.ts): as lojas, a mais apertada, as contagens e a placa.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../v3/src/regras/centro.ts';

const HOJE = '2026-12-10'; // quinta; a semana vai de 07/12 a 13/12
let n = 0;
const peca = (cliente, o = {}) => ({ id: `p${++n}`, nome: `Peça ${n}`, cliente, clientes: [cliente], formato: 'Card', grupo: 'Criação', status: 'Pode Fazer', status_chave: '', status_color: '', prazo_iso: '', veiculacao_iso: '', responsavel_ids: [], responsaveis: [], tem_briefing: null, origem: 'conteudo', ...o });
const clientes = [{ id: 1, nome: 'Hellen Modas', status: 'Ativo', segmento: 'Moda', responsavel: 'Vinícius' }, { id: 2, nome: 'Bar do Zé', status: 'Ativo', responsavel: 'Ewerton' }, { id: 3, nome: 'Copirecê', status: 'Ativo' }, { id: 4, nome: 'Antigo', status: 'Inativo' }, { id: 5, nome: 'Fornecedor', nao_e_cliente: true }, { id: 6, nome: 'Zeta', ativo_de_verdade: true, status: 'Inativo' }, { id: 7, nome: 'Alfa', ativo_de_verdade: false, status: 'Ativo' }];
const pecas = [peca('Hellen Modas', { veiculacao_iso: '2026-12-01', responsaveis: ['Bia Souza'] }), peca('Hellen Modas', { veiculacao_iso: '2026-12-03', responsaveis: ['Rui Lima'] }), peca('HELLEN MODAS', { status: 'Para aprovação', veiculacao_iso: '2026-12-12' }), peca('Hellen Modas', { status: 'Finalizado', veiculacao_iso: '2026-12-08' }), peca('Hellen Modas', { veiculacao_iso: '2026-12-20', origem: 'solicitacao' }),
  peca('Bar do Zé', { veiculacao_iso: '2026-12-02' }), peca('Bar do Zé', { status: 'Alteração', veiculacao_iso: '2026-12-15' }), peca('Copirecê', { veiculacao_iso: HOJE }), peca('Antigo', { veiculacao_iso: '2026-12-01' }), peca('Zeta', { veiculacao_iso: '2026-12-30' })];
const L = C.lojas(clientes, pecas, HOJE), de = (nome) => L.find((l) => l.nome === nome);
const zonas = { existe: (z) => ['criacao', 'reuniao', 'recepcao', 'foco'].includes(z), nome: (z) => ({ criacao: 'Criação', reuniao: 'Reunião', recepcao: 'Recepção', foco: 'Foco' })[z] || z, todas: ['recepcao', 'criacao', 'reuniao', 'foco'] };

test('centro: uma loja por cliente ativo, com a pior situação das peças em aberto', () => {
  assert.deepEqual(L.map((l) => l.nome), ['Bar do Zé', 'Copirecê', 'Hellen Modas', 'Zeta'], 'inativo, não cliente e ativo_de_verdade=false ficam fora; ordem alfabética');
  const h = de('Hellen Modas'); assert.equal(h.total, 4, 'CE-1: produção e solicitações, sem a finalizada'); assert.equal(h.por.atrasada, 2); assert.equal(h.por.aprovar, 1); assert.equal(h.situacao, 'atrasada'); assert.equal(h.grupo, 'atraso'); assert.equal(h.carteira, 'vinicius'); assert.equal(h.todas.length, 5);
  assert.deepEqual(h.abertas.map((x) => x.d.veiculacao_iso), ['2026-12-01', '2026-12-03', '2026-12-12', '2026-12-20'], 'atrasadas primeiro, depois pela data');
  assert.equal(de('Copirecê').situacao, 'hoje'); assert.equal(de('Copirecê').grupo, 'atencao'); assert.equal(de('Zeta').grupo, 'dia');
  assert.deepEqual(C.contagem(L), { total: 4, atraso: 2, atencao: 1, dia: 1, pecas: 8 }); assert.equal(C.subtitulo(L), 'centro comercial · a Vybe no meio e os 4 clientes ao redor'); assert.equal(C.subtitulo(L.slice(0, 1)), 'centro comercial · a Vybe no meio e o cliente ao redor');
  assert.equal(C.maisApertada(L).nome, 'Hellen Modas'); const O = C.laranja(L, false); assert.equal(O.numero, '2'); assert.equal(O.frase, 'peças atrasadas na Hellen Modas'); assert.equal(O.apoio, '2 lojas têm atraso. Esta é a pior.'); assert.equal(O.ver, 'Ver as 2');
  const semAtraso = L.filter((l) => l.grupo !== 'atraso'); assert.equal(C.laranja(semAtraso, false).frase, 'loja pede atenção hoje'); assert.equal(C.laranja([de('Zeta')], false).frase, 'loja em dia'); assert.equal(C.laranja([], true).frase, 'Os clientes aparecem assim que a produção carregar.'); assert.equal(C.laranja([], false).frase, 'Nenhum cliente ativo no cadastro.'); assert.equal(C.laranja([de('Bar do Zé')], false).apoio, 'Só esta loja tem atraso.');
});

test('centro: a vitrine, as tiras, a presença e a placa', () => {
  assert.deepEqual(C.vitrine(L, { grupo: '', busca: '', ordem: 'atraso' }).map((x) => [x.nome, x.selo, x.pct, x.tom]), [['Hellen Modas', '2 atrasadas', 100, 'perigo'], ['Bar do Zé', '1 atrasada', 50, 'perigo'], ['Copirecê', 'sai hoje', 0, 'alerta'], ['Zeta', 'em dia', 0, 'pronto']]);
  assert.deepEqual(C.vitrine(L, { grupo: 'atraso', busca: '', ordem: 'nome' }).map((x) => x.nome), ['Bar do Zé', 'Hellen Modas'], 'CE-2: filtrar não reordena'); assert.deepEqual(C.vitrine(L, { grupo: '', busca: 'copirece', ordem: 'nome' }).map((x) => x.nome), ['Copirecê']);
  assert.equal(C.vazioDaVitrine(L, { grupo: '', busca: 'zzz' }, false), 'Nenhuma loja com esse nome.', 'CE-6'); assert.equal(C.vazioDaVitrine(L, { grupo: 'dia', busca: '' }, false), 'Nenhuma loja em dia agora.'); assert.equal(C.vazioDaVitrine([], { grupo: '', busca: '' }, true), 'Carregando as lojas…');
  const online = [{ id: '1', nome: 'Paulo Martins', zona: 'criacao' }, { id: '2', nome: 'Bia Souza', zona: 'criacao' }, { id: '3', nome: 'Rui Lima', zona: 'recepcao' }, { id: '4', nome: 'Ana Reis' }, { id: '5', nome: 'Visita', zona: 'x' }];
  assert.deepEqual(C.tiras(L, online, 8, true, zonas).map((t) => [t.valor, t.sub]), [['2', 'de 4'], ['8', '4 clientes'], ['5', 'de 8'], ['2', 'Criação']]); assert.deepEqual(C.tiras(L, [], 8, false, zonas).slice(2).map((t) => [t.valor, t.sub]), [['—', 'sem presença agora'], ['—', 'sem presença agora']], 'CE-3');
  const Q = C.quemEstaOnline(online, '1', ['2'], ['Deivid Souza', 'Ewerton'], zonas, true); assert.equal(Q.lado, '5 de 7'); assert.deepEqual(Q.linhas.map((p) => [p.letras, p.nome, p.onde]), [['Eu', 'Você', 'Criação'], ['BS', 'Bia Souza · falando', 'Criação'], ['RL', 'Rui Lima', 'Recepção']]); assert.equal(Q.mais, 'Mais 2 online');
  assert.equal(C.quemEstaOnline([], '1', [], ['Deivid Souza', 'Ewerton'], zonas, true).vazio, 'Ninguém online. Fora: Deivid, Ewerton.'); assert.match(C.quemEstaOnline([], '1', [], [], zonas, false).vazio, /^Sem presença agora/);
  const S = C.salas(online, 'criacao', ['reuniao'], zonas); assert.equal(S.lado, '3, 1 com gente'); assert.deepEqual(S.linhas.map((s) => [s.texto, s.sub, s.dentro, s.trancada]), [['Criação', '2 pessoas', true, false], ['Foco', 'vazia', false, false], ['Reunião', 'vazia', false, true]]); assert.equal(C.salas([], '', [], zonas).lado, '3, todas vazias');
  const P = C.placa(de('Hellen Modas'), HOJE, false); assert.deepEqual(P.pilulas, ['Moda', 'carteira Vinícius']); assert.deepEqual(P.ladrilhos.map((x) => x.valor), [2, 1, 1]); assert.equal(P.cabeca, '4 em aberto'); assert.equal(P.pecas.length, 3); assert.deepEqual(P.pecas.map((x) => [x.lado, x.tom]), [['01/12', 'perigo'], ['03/12', 'perigo'], ['Para aprovação', '']]); assert.equal(P.mais, '+ 1');
  assert.equal(C.placa(de('Hellen Modas'), HOJE, true).pecas.length, 4); assert.deepEqual(P.semana, { texto: '1 / 2 prontas', pct: 50 }); assert.equal(P.quem, 'Bia, Rui na loja');
  const Z = C.placa(de('Bar do Zé'), HOJE, false); assert.equal(Z.extras, '1 em ajuste'); assert.equal(Z.pilulas[0], 'Cliente ativo'); assert.equal(Z.quem, 'ninguém com peça aberta');
});

test('centro: o que o mapa 3D recebe', () => {
  const M = C.paraOMapa(L, [{ id: 1, nome: 'Hellen Modas', tem_logo: true, personagem: 'hr-1' }, { id: 2, nome: 'Bar do Zé' }]), h = M.find((x) => x.nome === 'Hellen Modas'), z = M.find((x) => x.nome === 'Bar do Zé');
  assert.equal(h.logo, '/api/painel?area=logo&c=1'); assert.equal(z.logo, '', 'CE-12: sem logo no cadastro, não pede'); assert.equal(h.personagem, 'hr-1'); assert.equal(h.cor, '#E5484D'); assert.equal(h.peso, 8); assert.equal(h.situacao, 'atrasada');
  assert.deepEqual(h.status.map((s) => [s.nome, s.n]), [['atrasada', 2], ['para aprovar', 1], ['a fazer', 1]]); assert.equal(M.find((x) => x.nome === 'Zeta').cor, '#0D74CE');
  const a = C.assinaturaDoMapa(L); assert.equal(a, C.assinaturaDoMapa(C.lojas(clientes, pecas, HOJE)), 'mesmas peças, mesma assinatura: o mapa não reconstrói'); assert.notEqual(a, C.assinaturaDoMapa(C.lojas(clientes, pecas.slice(1), HOJE)));
  assert.equal(C.horaDoMundo('auto'), null); assert.equal(C.horaDoMundo(null), null); assert.equal(C.horaDoMundo('22'), 22); assert.equal(C.horaDoMundo('99'), null); assert.equal(C.horaDoMundo('x'), null);
  assert.deepEqual(C.opcoesDeHora(null).map((o) => o[1]), ['Automático', 'Dia', 'Noite']); assert.deepEqual(C.opcoesDeHora(18.5).map((o) => o[1]), ['Automático', 'Dia', 'Noite', '18h30']);
  assert.match(C.erroDoMapa(true), /WebGL/); assert.doesNotMatch(C.erroDoMapa(false), /conex/i, 'CE-11');
});

test('centro: as vans do dia e o cartão ao passar o mouse', () => {
  assert.deepEqual(C.vansDeHoje([{ dia: HOJE, tipo: 'captacao', cliente: 'Hellen Modas', inicio: '09:00', fim: '11:00' }, { dia: HOJE, tipo: 'reuniao', cliente: 'Bar do Zé' }, { dia: '2026-12-11', tipo: 'captacao', cliente: 'Zeta' }, { dia: HOJE, tipo: 'captacao' }], HOJE), [{ cliente: 'Hellen Modas', dia: HOJE, inicio: '09:00', fim: '11:00' }]); assert.deepEqual(C.vansDeHoje(undefined, HOJE), []);
  assert.deepEqual(C.dicaDaLoja(de('Hellen Modas')), { titulo: 'Hellen Modas', linhas: ['Moda · 4 em aberto', '2 atrasadas · 1 para aprovar · 1 a fazer', 'Clique para abrir'] }); assert.equal(C.dicaDaLoja(undefined), null);
});
