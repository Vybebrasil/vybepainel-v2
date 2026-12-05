// A lista "Atividades arquivadas" voltava 400 "Informe o item." (Paulo, 05/12/2026): a tela pede o arquivo sem item,
// como deve, e o servidor exigia item de toda ação que não fosse criar/subitem. Sem a lista, a peça removida não tinha
// por onde voltar pela tela. SAFE: só lê os fontes, sem rede nem banco.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const ler = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

test('servidor: "arquivadas" não exige item; as outras ações seguem exigindo', () => {
  const api = ler('api/conteudo.js');
  const m = api.match(/const SEM_ITEM = new Set\(\[([^\]]*)\]\);\n\s*if \(!SEM_ITEM\.has\(acao\) && !item\)/);
  assert.ok(m, 'a checagem de item usa a lista SEM_ITEM');
  const sem = m[1].split(',').map((s) => s.trim().replace(/'/g, ''));
  assert.deepEqual(sem.sort(), ['arquivadas', 'criar', 'subitem']);
  // A checagem vem antes de qualquer ação ser tratada, então a lista decide sozinha.
  assert.ok(api.indexOf('SEM_ITEM.has') < api.indexOf("acao === 'arquivadas'"));
});

test('tela: a lista do arquivo pede "arquivadas" sem item', () => {
  const agenda = ler('vybe-agenda.js');
  assert.match(agenda, /body: JSON\.stringify\(\{ acao: 'arquivadas' \}\)/);
});
