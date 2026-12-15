// QUAL VERSÃO ABRE EM "/" (Paulo, 15/12/2026): o Vybe OS v3 é a entrada; a versão anterior fica inteira em /anterior.
// Roda depois de build.mjs e do vite, só sobre o pacote pronto (dist/). Para voltar atrás, ENTRADA = 'anterior'.
// As duas páginas levam a MESMA versão, a de /versao.json: é por ela que toda aba aberta descobre que saiu outra e se
// atualiza. Com versões diferentes, a página anterior recarregaria sem parar.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const ENTRADA = 'v3';
const META = /<meta name="vybe-versao" content="[a-f0-9]+">/;
const anterior = await readFile('dist/index.html', 'utf8'), agenda = await readFile('dist/agenda.html', 'utf8'), v3 = await readFile('dist/v3/index.html', 'utf8');
if (!META.test(anterior) || !META.test(agenda)) throw new Error('Entrada: a página anterior veio sem a versão (rode scripts/build.mjs antes).');
if (META.test(v3) || !v3.includes('</head>')) throw new Error('Entrada: dist/v3 não é um pacote novo do vite (rode npm run build inteiro).');

const versao = createHash('sha256').update(anterior).update(v3).digest('hex').slice(0, 12);
const meta = `<meta name="vybe-versao" content="${versao}">`;
const paginaAnterior = anterior.replace(META, meta), paginaV3 = v3.replace('</head>', `  ${meta}\n</head>`);
await writeFile('dist/versao.json', JSON.stringify({ versao }));
await writeFile('dist/agenda.html', agenda.replace(META, meta));
await writeFile('dist/anterior.html', paginaAnterior);
await writeFile('dist/v3/index.html', paginaV3);
await writeFile('dist/index.html', ENTRADA === 'v3' ? paginaV3 : paginaAnterior);
console.log(`Entrada: / abre ${ENTRADA === 'v3' ? 'o v3' : 'a versão anterior'} · versão ${versao}`);
