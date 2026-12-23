import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const classes = [
  ['guardiao', 'Guerreiro', 'masculina'],
  ['paladino', 'Paladino', 'masculina'],
  ['arcanista', 'Arcano', 'masculina'],
  ['explorador', 'Patrulheiro', 'feminina'],
  ['duelista', 'Assassino', 'feminina'],
  ['oraculo', 'Clérigo', 'feminina'],
  ['artifice', 'Invocador', 'masculina'],
  ['druida', 'Druida', 'feminina']
];

const manifest = JSON.parse(await readFile(join(root, 'assets/classes/manifest.json'), 'utf8'));
const catalog = JSON.parse(await readFile(join(root, 'assets/miniatures/catalogo-miniaturas.json'), 'utf8'));
const app = await readFile(join(root, 'app.js'), 'utf8');
const css = await readFile(join(root, 'styles.css'), 'utf8');
const html = await readFile(join(root, 'index.html'), 'utf8');

test('manifesto contém as oito classes com nomes e apresentação definidos', () => {
  assert.equal(manifest.class_count, 8);
  assert.equal(manifest.classes.length, 8);
  for (const [key, name, gender] of classes) {
    const item = manifest.classes.find(entry => entry.class_key === key);
    assert.ok(item, `Classe ausente: ${key}`);
    assert.equal(item.display_name, name);
    assert.equal(item.presentation_gender, gender);
  }
});

test('todos os 16 arquivos de imagem existem nos caminhos declarados', async () => {
  for (const item of manifest.classes) {
    await access(join(root, item.profile_path));
    await access(join(root, item.miniature_path));
  }
});

test('arquivos físicos possuem assinaturas, dimensões e canal alfa esperados', async () => {
  for (const item of manifest.classes) {
    const profile = await readFile(join(root, item.profile_path));
    assert.equal(profile[0], 0xff);
    assert.equal(profile[1], 0xd8);
    const miniature = await readFile(join(root, item.miniature_path));
    assert.deepEqual([...miniature.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(miniature.readUInt32BE(16), 768);
    assert.equal(miniature.readUInt32BE(20), 1024);
    assert.equal(miniature[25], 6, 'PNG deve ser RGBA para preservar transparência.');
  }
});

test('retratos declaram JPEG 1024x1024 e miniaturas PNG RGBA 768x1024', () => {
  for (const item of manifest.classes) {
    assert.deepEqual([item.profile.format, item.profile.width, item.profile.height], ['image/jpeg', 1024, 1024]);
    assert.deepEqual([item.miniature.format, item.miniature.width, item.miniature.height], ['image/png', 768, 1024]);
    assert.equal(item.miniature.transparent_background, true);
  }
});

test('catálogo geral inclui as oito miniaturas oficiais', () => {
  assert.equal(catalog.class_art_v211.length, 8);
  for (const [key, name, gender] of classes) {
    const item = catalog.class_art_v211.find(entry => entry.class_key === key);
    assert.ok(item, `Miniatura ausente do catálogo: ${key}`);
    assert.equal(item.display_name, name);
    assert.equal(item.presentation_gender, gender);
    assert.ok(item.miniature.endsWith(`/classes/${key}/miniature.png`));
  }
});

test('resolvedor padrão aponta para o novo diretório local de classes', () => {
  assert.match(app, /const CLASS_ART_DEFAULTS = Object\.fromEntries\(CLASS_OPTIONS\.map/);
  assert.match(app, /\.\/assets\/classes\/\$\{item\.id\}\/profile\.jpg/);
  assert.match(app, /\.\/assets\/classes\/\$\{item\.id\}\/miniature\.png/);
});

test('painel de combate renderiza miniatura individual por classe', () => {
  assert.match(app, /class="combat-player-miniature" src="\$\{esc\(miniatureFor\(player\.class_key\)\)\}"/);
  assert.match(app, /combat-player-figure/);
  assert.match(css, /\.combat-player-miniature\{[^}]*object-fit:contain/s);
  assert.match(css, /\.combat-player-figure\{[^}]*align-items:flex-end/s);
});

test('novas imagens oficiais são padrão e substituições do Storage são opcionais', () => {
  assert.match(app, /localStorage\.getItem\('bpa\.class-art\.use-custom\.v211'\) === 'true'/);
  assert.match(app, /<input id="settings-class-art-use-custom" type="checkbox"/);
  assert.match(app, /localStorage\.setItem\('bpa\.class-art\.use-custom\.v211', 'true'\)/);
  assert.match(app, /Imagens oficiais das classes ativadas/);
});

test('miniaturas v2.1.1 permanecem compatíveis na versão publicada v2.2.0', () => {
  assert.match(html, /v2\.2\.0/);
  assert.match(html, /styles\.css\?v=2\.2\.0/);
  assert.match(html, /app\.js\?v=2\.2\.0/);
});
