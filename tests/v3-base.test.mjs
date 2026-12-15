// Guardas do Vybe OS v3 (front novo em React, v3/). O que estas provas seguram:
// 1. o menu do v3 tem os mesmos módulos e nomes do trilho do sistema atual, enquanto os dois existirem;
// 2. o CSS do v3 não usa !important e vive em camadas;
// 3. tela nenhuma cria laço próprio de animação nem escreve duração de mola fora do motor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const ler = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');
async function arquivos(dir, fim) {
  const out = [];
  for (const e of await readdir(new URL(`../${dir}/`, import.meta.url), { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...await arquivos(`${dir}/${e.name}`, fim));
    else if (fim.some((f) => e.name.endsWith(f))) out.push(`${dir}/${e.name}`);
  }
  return out;
}
// Pares id → nome de uma lista de objetos { id: '…', nome: '…' } escrita em código.
const pares = (texto) => new Map([...texto.matchAll(/\{\s*id:\s*'([^']+)',(?:\s*grupo:\s*'[^']+',)?\s*nome:\s*'([^']+)'/g)].map((m) => [m[1], m[2]]));

test('v3: o menu tem os mesmos módulos e nomes do trilho do sistema atual', async () => {
  const mundo = await ler('vybe-mundo.js');
  const inicio = mundo.indexOf('const TRILHO = ['), fim = mundo.indexOf('const SUBMODULOS', inicio);
  assert.ok(inicio > 0 && fim > inicio, 'TRILHO não encontrado em vybe-mundo.js');
  const atual = pares(mundo.slice(inicio, fim));
  // Criar (ação de cadastro) e VYBES (o ser) não são módulos de tela: entram no v3 quando forem refeitos.
  for (const fora of ['criar', 'vybes']) atual.delete(fora);
  const novo = pares(await ler('v3/src/casca/menu.ts'));
  assert.deepEqual([...novo.keys()].sort(), [...atual.keys()].sort(), 'os ids do menu do v3 e do TRILHO divergem');
  for (const [id, nome] of atual) assert.equal(novo.get(id), nome, `nome diferente no módulo ${id}`);
});

test('v3: CSS em camadas, sem !important', async () => {
  const folhas = (await arquivos('v3/src', ['.css'])).filter((f) => !f.endsWith('tokens.gerado.css'));
  assert.ok(folhas.length >= 4);
  for (const f of folhas) {
    const css = (await ler(f)).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!css.includes('!important'), `${f} usa !important`);
    assert.match(css, /@layer (base|pecas|casca|telas)\b/, `${f} não está numa camada`);
  }
});

test('v3: tela sem laço próprio de animação e sem mola escrita na mão', async () => {
  for (const f of await arquivos('v3/src/telas', ['.tsx'])) {
    const codigo = await ler(f);
    assert.ok(!/requestAnimationFrame|setInterval\(/.test(codigo), `${f} cria laço próprio`);
    assert.ok(!/stiffness|damping/.test(codigo), `${f} escreve mola fora de motor/movimento.ts`);
  }
});

test('v3: os tokens saem de padrao-v2/0-d3-base.css, só :root e os temas', async () => {
  const base = await ler('padrao-v2/0-d3-base.css');
  for (const t of ['fume', 'claro', 'escuro']) assert.ok(base.includes(`[data-d3-tema="${t}"]{`), `tema ${t} sem bloco próprio na base`);
  const config = await ler('v3/vite.config.ts');
  assert.ok(config.includes("padrao-v2/0-d3-base.css") && config.includes('extrairTokens'));
});
