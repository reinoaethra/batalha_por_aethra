import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const app = await readFile(join(root, 'app.js'), 'utf8');
const sql = await readFile(join(root, 'supabase/migration-v2.3.0.sql'), 'utf8');
const shopSql = await readFile(join(root, 'supabase/migration-v1.7.0.sql'), 'utf8');
const narrativeSql = await readFile(join(root, 'supabase/migration-v1.3.0.sql'), 'utf8');
const dice = await readFile(join(root, 'assets/js/aethra-dice-3d.js'), 'utf8');
const css = await readFile(join(root, 'styles.css'), 'utf8');
const html = await readFile(join(root, 'index.html'), 'utf8');
const readme = await readFile(join(root, 'README.md'), 'utf8');

test('catálogo oficial usa somente as quatro raridades solicitadas', () => {
  assert.match(sql, /rarity in \('common','rare','epic','legendary'\)/);
  assert.match(sql, /set rarity='common'\s+where rarity='uncommon'/);
  assert.match(app, /const RARITY_LABELS\s*=\s*\{\s*common:/);
  assert.match(app, /rare:\s*'Raro'/);
  assert.match(app, /epic:\s*'Épico'/);
  assert.match(app, /legendary:\s*'Lendário'/);
});

test('novos itens raros, épicos e lendários têm estoque por nível', () => {
  for (const rarity of ['rare', 'epic', 'legendary']) assert.match(sql, new RegExp(`'${rarity}'`));
  for (const item of ['weapon_sabre_aurora','weapon_storm_lance','weapon_blade_aethra','armor_dawn_aegis','potion_phoenix_tears']) {
    assert.match(sql, new RegExp(`'${item}'`));
  }
  assert.match(sql, /insert into public\.bpa_shop_stock_v17[\s\S]*?min_level/);
  assert.match(app, /\.lte\('min_level', characterLevel\)/);
  assert.match(shopSql, /if v_character_level<v_stock\.min_level then raise exception/);
  assert.match(shopSql, /if v_character_level<v_recipe\.min_level then raise exception/);
});

test('catálogo e receitas preservam o inventário e atualizam por chave sem duplicar', () => {
  assert.match(sql, /on conflict\(item_key\) do update/);
  assert.match(sql, /on conflict\(shop_key,item_key\) do update/);
  assert.match(sql, /on conflict\(recipe_key\) do update/);
  assert.match(sql, /bpa_forge_recipes_v17/);
  assert.doesNotMatch(sql, /delete\s+from\s+public\.character_item_inventory_v12/i);
});

test('prólogo apresenta a guerra, o chamado e a viagem antes do primeiro ponto de decisão', () => {
  assert.match(sql, /intro_01_war/);
  assert.match(sql, /intro_02_call/);
  assert.match(sql, /intro_03_caravan/);
  assert.match(sql, /start_node_key='intro_01_war'/);
  assert.match(sql, /'intro_03_caravan'[\s\S]*?'roadside_wreck'/);
  assert.match(narrativeSql, /where node_key=v_chapter\.start_node_key/);
});

test('votos em ponto de interesse contam automaticamente a aprovação de quem propôs', () => {
  assert.match(sql, /bpa_v22_create_map_proposal/);
  assert.match(sql, /values\(v_id,p_campaign_id,auth\.uid\(\),'approval','approve'\)/);
  assert.match(sql, /'my_approval','approve'/);
  assert.match(app, /p\.proposer_id===state\.user\?\.id/);
});

test('dado 3D é apresentado em sobreposição transparente acima de modais', () => {
  assert.match(app, /className = 'dice-overlay'/);
  assert.match(app, /document\.body\.append\(overlay\)/);
  assert.match(css, /\.dice-overlay\{[^}]*position:fixed[^}]*z-index:100000/s);
  assert.match(css, /\.dice-overlay[^\n]*background:transparent!important/);
  assert.match(dice, /renderer\.setClearColor\(0x05080d,0\)/);
  assert.doesNotMatch(dice, /new THREE\.Mesh\(new THREE\.PlaneGeometry\(20,12\).*table/i);
});

test('D100 usa dois D10 e os temas de Runas e Numerais Élficos permanecem', () => {
  assert.match(app, /sides: 10, value: Math\.floor\(\(rolledValue - 1\) \/ 10\) \+ 1/);
  assert.match(app, /sides: 10, value: \(\(rolledValue - 1\) % 10\) \+ 1/);
  assert.match(dice, /runes: \{ label: 'Runas de Aethra'/);
  assert.match(dice, /elvish: \{ label: 'Numerais Élficos'/);
  assert.match(dice, /theme\.script === 'runes' \|\| theme\.script === 'elvish'/);
});

test('configurações não oferecem imagens personalizadas das classes', () => {
  const modal = app.match(/function settingsModal\(\)[\s\S]*?function createCharacterModal/);
  assert.ok(modal);
  assert.match(modal[0], /1\. Conexão/);
  assert.match(modal[0], /2\. Dados/);
  assert.match(modal[0], /3\. Conta/);
  assert.doesNotMatch(modal[0], /Imagens personalizadas|settings-class-art|data-class-art-upload/);
  assert.doesNotMatch(app, /settings-class-art-use-custom|data-class-art-upload/);
});

test('versão e cache do site apontam para v2.3.0', () => {
  assert.match(html, /v2\.3\.0/);
  assert.match(readme, /v2\.3\.0/);
  assert.match(html, /styles\.css\?v=2\.3\.0/);
  assert.match(html, /app\.js\?v=2\.3\.0/);
});
