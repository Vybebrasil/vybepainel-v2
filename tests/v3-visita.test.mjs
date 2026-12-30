// O link de "Convidar amigo" (Paulo, 30/12/2026: "só ver a minha sala mesmo"): quem abre vê só a sala de quem convidou.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conviteDoEndereco, ehVisita, primeiroNome, semFolego, situacao } from '../v3/src/regras/visita.ts';

const ler = (p) => readFileSync(new URL(`../v3/src/${p}`, import.meta.url), 'utf8');

test('o endereço do convite abre a visita; os do sistema, não', () => {
  const t = 'abcdefghijklmnopqrstuvwxyz.ABC-_123';
  assert.equal(conviteDoEndereco(`#convite=${t}`), t);
  assert.equal(conviteDoEndereco('#convite=curto'), '');
  for (const h of [`#convite=${t}`, '#convite=', '#visita']) assert.ok(ehVisita(h), h);
  for (const h of ['', '#/hoje', '#/minha-sala', '#/visita']) assert.ok(!ehVisita(h), h);
});

test('a página da visita é um pacote à parte, sem o sistema', () => {
  const principal = ler('main.tsx'), visita = ler('visita/Visita.tsx');
  assert.doesNotMatch(principal, /^import .*(Casca|ProvedorSessao|sistema)/m);
  assert.match(principal, /visita = ehVisita\(location\.hash\)/);
  assert.doesNotMatch(visita, /casca\/(Casca|Trilho|Topo|menu|rota)|dados\/(pecas|sessao|acoes)/);
  assert.match(visita, /<BarraDaSala visita=/);
});

test('na visita a barra não tem salas nem chamados, e a voz fica presa à sala', () => {
  const barra = ler('casca/BarraDaSala.tsx'), motor = ler('voz/motor.ts');
  assert.match(barra, /visita \? item\(\{ chave: 'sair'/);
  assert.match(barra, /salas && !visita/);
  assert.match(motor, /if \(visita && novaZona !== salaDaVisita\(\)\) return/);
  assert.match(motor, /!estouNaSala\(\)\) return/);
});

test('o que o convidado lê sobre a sala', () => {
  const o = { conectado: true, naSala: true, trancada: false, anfitriao: 'Rui', presente: true, outros: 1 };
  assert.equal(situacao(o), 'Rui está na sala com você.');
  assert.equal(situacao({ ...o, outros: 3 }), 'Rui e mais 2 na sala com você.');
  assert.equal(situacao({ ...o, presente: false, outros: 0 }), 'Rui não está na sala agora. Você pode esperar aqui.');
  assert.match(situacao({ ...o, naSala: false, trancada: true }), /trancada/);
  assert.equal(situacao({ ...o, conectado: false }), 'Entrando na sala…');
  assert.equal(primeiroNome('Rui da Silva'), 'Rui');
});

test('a sala não trava o computador do convidado: sem desfoque e, sem fôlego, com os móveis parados', () => {
  assert.match(ler('visita/visita.css'), /\.v3-vi\.v3-vidro, :root \.v3-vi \.v3-folha \{[^}]*backdrop-filter: none/);
  assert.match(ler('visita/Visita.tsx'), /vigiarFolego\(\)/);
  assert.ok(semFolego(30, 3000)); assert.ok(!semFolego(90, 3000)); assert.ok(!semFolego(0, 0));
});
