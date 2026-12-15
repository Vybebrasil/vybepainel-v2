// O olhinho e a coluna Arquivo (v3/src/regras/arte.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { arteDaPeca, dicaDoResumo, linkValido, ordemDeBusca, resumoDaLinha } from '../v3/src/regras/arte.ts';

const img = (n, id = n) => ({ id, local_id: 7, name: n, url_thumbnail: `/m/${id}`, public_url: `/g/${id}`, file_extension: '.png', link_drive: `https://drive.google.com/file/d/${id}/view` });

test('carrossel: anexos e pasta de entrega juntos, sem repetir e na ordem do número', () => {
  const previa = { tipo: 'imagem', link: 'https://drive.google.com/drive/folders/pasta', itens: [
    { id: 'x1', tipo: 'imagem', nome: '01.png', thumb: '/t/1', grande: '/G/1' }, { id: 'x3', tipo: 'imagem', nome: '03.png', thumb: '/t/3', grande: '/G/3' }, { id: 'x2', tipo: 'imagem', nome: '02.png', thumb: '/t/2', grande: '/G/2' }] };
  const { itens, abrir } = arteDaPeca([img('01.png', 'a1')], previa, 'Carrossel');
  assert.deepEqual(itens.map((m) => m.src), ['/g/a1', '/G/2', '/G/3']);
  assert.equal(abrir, 'https://drive.google.com/drive/folders/pasta');
});

test('reels: o vídeo vem primeiro e a imagem é a capa', () => {
  const previa = { tipo: 'video', nome: 'final.mp4', quadro: '/v/1', thumb: '/t?sz=480&e=x', abrir: 'https://drive.google.com/file/d/v/view' };
  const { itens } = arteDaPeca([img('capa.png')], previa, 'Reels');
  assert.deepEqual(itens.map((m) => [m.tipo, m.capa || false]), [['video', false], ['imagem', true]]);
});

test('vídeo anexado toca aqui até 60 MB; maior vai pelo player do Drive', () => {
  const v = (file_size) => arteDaPeca([{ id: 'drive-1', local_id: 5, name: 'v.mp4', file_extension: 'mp4', file_size }], null, 'Reels').itens[0];
  assert.equal(v(1000).src, '/api/painel?area=baixar&arquivo=5');
  assert.equal(v(90 * 1024 * 1024).src, ''); assert.match(v(90 * 1024 * 1024).player, /drive-1\/preview$/);
});

test('imagem única da entrega abre no tamanho grande; link sem prévia vira só o link; nada é vazio', () => {
  assert.equal(arteDaPeca([], { tipo: 'imagem', thumb: '/api?sz=480&e=abc', abrir: 'https://x.com/a' }).itens[0].src, '/api?sz=1600&e=abc');
  assert.deepEqual(arteDaPeca([], { tipo: 'link', thumb: null, abrir: 'https://x.com/a' }), { itens: [], abrir: 'https://x.com/a' });
  assert.deepEqual(arteDaPeca([], null), { itens: [], abrir: '' });
});

test('a coluna: o anexo manda, depois o link de entrega; sem nenhum, a linha oferece enviar', () => {
  assert.equal(resumoDaLinha(null, null), null);
  assert.equal(resumoDaLinha(undefined, { abrir: 'javascript:alert(1)' }), null);
  const a = resumoDaLinha({ thumb: '/t', abrir: 'https://drive/x', nome: 'a.png', total: 3 }, { abrir: 'https://outro' });
  assert.equal(a.abrir, 'https://drive/x'); assert.equal(dicaDoResumo(a), 'a.png · 3 arquivos · abrir no Drive');
  assert.equal(resumoDaLinha(null, { link: 'https://pasta.x', abrir: 'https://arq.x', tipo: 'video' }).abrir, 'https://pasta.x');
});

test('o link de entrega precisa ser um endereço', () => {
  assert.ok(linkValido(' https://drive.google.com/x ')); assert.ok(!linkValido('drive.google.com')); assert.ok(!linkValido('javascript:x'));
});

test('as páginas do carrossel são adiantadas a partir da que está à vista', () => {
  assert.deepEqual(ordemDeBusca(['a', 'b', '', 'c', 'd'], 1), ['b', 'a', 'c', 'd']);
  assert.deepEqual(ordemDeBusca([''], 0), []);
});
