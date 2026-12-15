// A visão Agência no v3 (v3/src/regras/agencia.ts): o que a tela faz com as contas do motor oficial (VybeDono.calcular).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { numerosDaAgencia, alertasDaTela, tituloDoAlerta, partesDoTitulo, alertaCurto, pecasDoAlerta, linhasDePedeAcao, quandoDaLinha, cartaoLaranja, fichasDeOlho, clientesDeOlho, listaRapida, minisDaAgencia } from '../v3/src/regras/agencia.ts';

import { gerarRisco, DESTINO } from '../v3/gerar-regras.mjs';
import { comRisco } from '../v3/src/regras/risco.ts';

const AGORA = new Date(2026, 11, 3, 12), HOJE = '2026-12-03';
let n = 0;
const peca = (o = {}) => ({ id: `vybe:${++n}`, nome: `Peça ${n}`, cliente: 'Alfa', clientes: ['Alfa'], formato: 'Card', grupo: 'Criação', status: 'Pode Fazer', status_chave: 'pode_fazer', status_color: '',
  prazo_iso: '', veiculacao_iso: '', responsavel_ids: ['10'], responsaveis: ['Bia Souza'], tem_briefing: null, origem: 'conteudo', ...o });
const PECAS = [
  peca({ id: 'vybe:f1', nome: 'Card furou', veiculacao_iso: '2026-12-01', prazo_iso: '2026-11-28' }), peca({ id: 'vybe:f2', nome: 'Reels furou', cliente: 'Beta', clientes: ['Beta'], veiculacao_iso: '2026-11-30' }),
  peca({ id: 'vybe:h1', nome: 'Story de hoje', veiculacao_iso: HOJE, status: 'Em andamento' }), peca({ id: 'vybe:h2', nome: 'Feed de hoje', veiculacao_iso: HOJE, status: 'Finalizado' }),
  peca({ id: 'vybe:x1', nome: 'Card longe', veiculacao_iso: '2026-12-20' }),
];
const N = numerosDaAgencia(PECAS, [], [{ id: '10', nome: 'Bia Souza' }], AGORA);

test('as contas vêm do motor oficial e a tela só escolhe e ordena', () => {
  assert.equal(numerosDaAgencia([], [], [], AGORA), null);
  assert.equal(N.hoje.atrasadas, 2); assert.equal(N.hoje.furosProducao, 2);
  assert.equal(N.hoje.previstas, 2); assert.equal(N.hoje.previstasFeitas, 1); // "pronta" de hoje é só Finalizado
  const a = alertasDaTela(N);
  assert.ok(a.length >= 2 && a.every((x) => x.nivel <= 3) && a[0].nivel === 1);
  assert.match(tituloDoAlerta(a[0]), /^2 peças furando a data do cliente \(veiculação vencida\)$/);
  assert.deepEqual(pecasDoAlerta(a[0], PECAS).map((d) => d.id), ['vybe:f2', 'vybe:f1']); // as mais antigas primeiro
});

test('Pede ação: o primeiro alerta com até 3 peças (Agora), o segundo com até 2 (Depois)', () => {
  const l = linhasDePedeAcao(N, PECAS);
  assert.deepEqual(l.filter((x) => x.quando === 'Agora').map((x) => x.peca.id), ['vybe:f2', 'vybe:f1']);
  assert.deepEqual(l.filter((x) => x.quando === 'Agora').map((x) => x.primeira), [true, false]);
  assert.ok(l.some((x) => x.quando === 'Depois'));
  assert.ok(l.length <= 5);
  assert.deepEqual(quandoDaLinha({ veiculacao_iso: '2026-12-01' }, HOJE), ['venceu 01/12', 'perigo']);
  assert.deepEqual(quandoDaLinha({ veiculacao_iso: HOJE }, HOJE), ['hoje', 'ajuste']);
  assert.deepEqual(quandoDaLinha({ prazo_iso: '2026-12-04' }, HOJE), ['amanhã', '']);
  assert.deepEqual(quandoDaLinha({ veiculacao_iso: '2026-12-08' }, HOJE), ['ter 08/12', '']);
  assert.deepEqual(quandoDaLinha({ veiculacao_iso: '2026-12-20' }, HOJE), ['20/12', '']);
  assert.deepEqual(quandoDaLinha({}, HOJE), ['sem data', '']);
});

test('cartão laranja: o mais grave com número, frase, apoio e o botão; sem alerta, o WhatsApp; sem nada, nada urgente', () => {
  assert.deepEqual(partesDoTitulo('17 peças furando a data do cliente (veiculação vencida)'), { n: '17', frase: 'peças furando a data do cliente', apoio: 'veiculação vencida' });
  assert.deepEqual(partesDoTitulo('Gargalo: 4 peças em Alteração'), { n: '', frase: 'Gargalo: 4 peças em Alteração', apoio: '' });
  const c = cartaoLaranja(N, PECAS);
  assert.deepEqual([c.tipo, c.rotulo, c.numero, c.frase, c.botao], ['alerta', 'VYBES · o mais grave agora', '2', 'peças furando a data do cliente', 'Ver as 2']);
  assert.equal(c.apoio, 'Veiculação vencida. A mais antiga é de 30/11, em 2 clientes.');
  const calmo = numerosDaAgencia([peca({ veiculacao_iso: '2026-12-20', status: 'Em andamento' })], [], [], AGORA);
  // Sem nenhum alerta de nível até 3: vale o cliente que espera há mais tempo (2 h ou mais) e, sem ele, "Nada urgente agora".
  if (!alertasDaTela(calmo).length) {
    const w = cartaoLaranja(calmo, [], [{ cliente: 'Padaria', minutos: 60 }, { cliente: 'Loja', minutos: 200 }, { cliente: 'Bar', minutos: 150 }]);
    assert.deepEqual([w.tipo, w.frase, w.apoio, w.botao], ['whatsapp', 'Loja espera resposta', 'Há 3 h sem retorno.', 'Responder']);
    assert.deepEqual([cartaoLaranja(calmo, [], [{ cliente: 'Padaria', minutos: 60 }]).tipo, cartaoLaranja(calmo, []).frase], ['nada', 'Nada urgente agora']);
  }
});

test('De olho: os textos curtos são os do sistema atual', () => {
  const mundo = readFileSync('vybe-mundo.js', 'utf8');
  for (const [inteiro, curto] of [['16 peças agendadas com a data passada e sem Finalizado (conferir se saiu)', '16 agendadas a conferir'], ['1 cliente sem nenhum conteúdo nesta semana: DiaLab', '1 sem conteúdo na semana'],
    ['16 peças travadas na janela de produção (Alteração 16)', '16 travadas na produção'], ['17 peças com risco de furo nos próximos 2 dias', '17 com risco de furo'], ['3 peças em Para agendar com a veiculação vencida (não foi postada)', '3 para agendar vencidas']]) {
    assert.equal(alertaCurto(inteiro), curto);
    assert.ok(mundo.includes(`'${curto.replace(/^\d+ /, '')}'`), curto);
  }
  assert.equal(alertaCurto('11 peças vão ao ar hoje sem estar prontas'), '11 vão ao ar hoje'); // sem versão escrita: até quatro palavras, sem palavra solta no fim
  const f = fichasDeOlho(N);
  assert.ok(f.every((x) => x.indice >= 0 && x.texto && x.inteiro));
  assert.ok(!f.some((x) => x.indice === N.alertas.indexOf(alertasDaTela(N)[0])), 'o primeiro alerta fica só no cartão laranja');
});

test('clientes de olho e as listas rápidas', () => {
  const olho = clientesDeOlho(N);
  assert.ok(olho.length >= 1 && olho.every((c) => c.saude !== 'ok') && olho[0].motivos.length >= 1);
  const atr = listaRapida('atrasadas', N, PECAS);
  assert.equal(atr.titulo, 'Atrasadas'); assert.deepEqual((atr.itens || atr.abas.flatMap((a) => a.itens)).map((i) => i.peca.id), ['vybe:f2', 'vybe:f1']);
  const hoje = listaRapida('faltam', N, PECAS);
  assert.deepEqual(hoje.abas.map((a) => [a.nome, a.itens.length]), [['Ainda não prontas', 1], ['Prontas', 1]]);
  assert.equal(listaRapida('atencao', N, PECAS).titulo, 'Clientes que pedem atenção');
  const doCliente = listaRapida(`cliente:${olho[0].cliente}`, N, PECAS);
  assert.equal(doCliente.titulo, olho[0].cliente); assert.ok(doCliente.apoio.length > 0);
  const i0 = N.alertas.indexOf(alertasDaTela(N)[0]);
  assert.equal(listaRapida(`alerta:${i0}`, N, PECAS).itens.length, 2);
  assert.equal(listaRapida('alerta:999', N, PECAS), null); assert.equal(listaRapida('cliente:Ninguém', N, PECAS), null);
  assert.deepEqual(minisDaAgencia(N, [{ etapa: 'interna', horas: 30 }, { etapa: 'cliente', horas: 30 }, { etapa: 'cliente', horas: 50 }, { etapa: 'cadastrar', horas: null }], [{ minutos: 130 }, { minutos: 20 }]),
    { paradas: 2, whatsapp: 1, abaixoDe3: N.cobertura.sem3.length });
});

test('o risco operacional é o do sistema atual (trecho copiado, em dia com a fonte) e entra nas contas', () => {
  assert.equal(readFileSync(DESTINO, 'utf8').split(String.fromCharCode(13)).join(''), gerarRisco(), 'vybe-risco.js mudou: rode node v3/gerar-regras.mjs');
  const [hojeAberta, pronta, vencida] = comRisco([peca({ prazo_iso: HOJE }), peca({ prazo_iso: HOJE, status: 'Finalizado' }), peca({ prazo_iso: '2026-12-01' })], HOJE);
  assert.deepEqual([hojeAberta.operational_risk.level, pronta.operational_risk.level, vencida.operational_risk.level], ['high', 'safe', 'critical']);
  // "Em risco": data entre hoje e daqui a 2 dias com risco alto. Sem o risco, a peça de hoje não contaria.
  const n = numerosDaAgencia([peca({ id: 'vybe:r1', veiculacao_iso: '2026-12-04', prazo_iso: HOJE })], [], [], AGORA);
  assert.deepEqual(n.hoje.lista.emRisco.map((p) => p.id), ['vybe:r1']);
});
