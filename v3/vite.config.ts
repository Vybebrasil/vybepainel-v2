// Vybe OS v3: o front novo em React (decisão do Paulo, 03/12/2026). Mora em v3/, sai em dist/v3/ e abre em /v3/.
// A API é a mesma do sistema atual (/api/*): no desenvolvimento, o Vite repassa para o servidor local (V3_API).
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
// @ts-ignore: módulo de montagem, sem tipos
import { codigoDoMotor, FONTES } from './motor-habbo.mjs';

const AQUI = fileURLToPath(new URL('.', import.meta.url));
const FONTE_TOKENS = resolve(AQUI, '../padrao-v2/0-d3-base.css');

// Os tokens --d3-* têm uma fonte só (padrao-v2/0-d3-base.css, a mesma do sistema atual). Daqui saem apenas os blocos
// :root e [data-d3-tema="…"] e a folha escura: as regras de tela daquele arquivo (body.mundo …) não entram no v3.
export function extrairTokens(css: string): string {
  const semComentario = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const blocos: string[] = [];
  let i = 0;
  while (i < semComentario.length) {
    const abre = semComentario.indexOf('{', i);
    if (abre < 0) break;
    let nivel = 1, j = abre + 1;
    while (j < semComentario.length && nivel > 0) { const c = semComentario[j++]; if (c === '{') nivel++; else if (c === '}') nivel--; }
    const seletor = semComentario.slice(i, abre).trim();
    const corpo = semComentario.slice(abre + 1, j - 1).trim();
    if (seletor === ':root' || /^\[data-d3-tema="[a-z]+"\]$/.test(seletor)) blocos.push(`${seletor}{${corpo}}`);
    // A folha escura: no sistema atual, o cartão escuro do tema Escuro vale numa lista de telas e em toda raiz com a
    // classe d3-tema. No v3 a raiz leva a classe, e o Fumê usa a mesma folha escura (Paulo, 03/12/2026: cartão branco é
    // só do tema Claro); o tom fumê do cartão entra por cima, em estilo/base.css.
    else if (seletor.startsWith('[data-d3-tema="escuro"] :is(') && seletor.includes('.d3-tema'))
      blocos.push(`[data-d3-tema="escuro"] .d3-tema,[data-d3-tema="fume"] .d3-tema{${corpo}}`);
    i = j;
  }
  return `@layer tokens{\n${blocos.join('\n')}\n}\n`;
}

function tokensD3(): Plugin {
  return {
    name: 'vybe-tokens-d3', enforce: 'pre',
    transform(_codigo, id) {
      if (!id.split(String.fromCharCode(92)).join('/').endsWith('/estilo/tokens.gerado.css')) return null;
      this.addWatchFile(FONTE_TOKENS);
      return { code: extrairTokens(readFileSync(FONTE_TOKENS, 'utf8')), map: null };
    },
  };
}

// O motor 2D das salas (arte original do Habbo), montado de vybe-escritorio-planta.js e vybe-escritorio-mapa.js.
function motorHabbo(): Plugin {
  return { name: 'vybe-motor-habbo', resolveId: (id) => (id === 'virtual:motor-habbo' ? `\0${id}` : null),
    load(id) { if (id !== '\0virtual:motor-habbo') return null; for (const f of FONTES) this.addWatchFile(f); return codigoDoMotor(); } };
}

const api = process.env.V3_API || 'http://127.0.0.1:4321';
export default defineConfig({
  root: AQUI,
  base: '/v3/',
  plugins: [tokensD3(), motorHabbo(), react()],
  build: { outDir: resolve(AQUI, '../dist/v3'), emptyOutDir: true, target: 'es2022' },
  server: { proxy: { '/api': { target: api, changeOrigin: true }, '/assets': { target: api, changeOrigin: true } } },
});
