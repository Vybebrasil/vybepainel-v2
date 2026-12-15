// A troca de 15/12/2026: "/" abre o v3 e a versão anterior fica em /anterior. O que estas provas seguram: os endereços que
// já estão na rua (link do WhatsApp, convite de visitante, favorito do Instagram) e a versão única das duas páginas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('convite, favorito do Instagram e ?legado=1 vão para a versão anterior; o resto fica no v3', () => {
  const script = /<script>\s*(if \(\/\(\^#[\s\S]*?)<\/script>/.exec(ler('v3/index.html'))[1];
  const vai = (search, hash = '') => { let para = ''; vm.runInNewContext(script, { location: { search, hash, replace: (u) => { para = u; } } }); return para; };
  assert.equal(vai('', '#convite=abcdefghijklmnopqrstuvwxyz'), '/anterior#convite=abcdefghijklmnopqrstuvwxyz');
  assert.equal(vai('?vfd-receber=1'), '/anterior?vfd-receber=1');
  assert.equal(vai('?legado=1'), '/anterior?legado=1');
  for (const [s, h] of [['', ''], ['?atividade=vybe:10', ''], ['', '#/hoje'], ['', '#/jogos']]) assert.equal(vai(s, h), '');
});

test('a Vercel serve /anterior e o pacote passa pela troca', () => {
  const v = JSON.parse(ler('vercel.json'));
  assert.ok(v.rewrites.some((r) => r.source === '/anterior' && r.destination === '/anterior.html'));
  assert.match(JSON.parse(ler('package.json')).scripts.build, /build\.mjs && vite build .* && node scripts\/entrada\.mjs$/);
});

test('o v3 não manda ninguém para "/" achando que é a versão anterior', () => {
  for (const f of ['telas/EmMigracao.tsx', 'telas/hoje/Hoje.tsx', 'telas/painel/Mes.tsx', 'telas/equipe/Equipe.tsx', 'casca/Topo.tsx'])
    assert.doesNotMatch(ler(`v3/src/${f}`), /href="\/"|\? '\/' :/, f);
});
