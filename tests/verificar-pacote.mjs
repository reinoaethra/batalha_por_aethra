import { readFile, access, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve(new URL('..', import.meta.url).pathname);
const required = [
  'index.html', 'app.js', 'styles.css', 'dados.html',
  'supabase/schema-v1.0.sql', 'supabase/migration-v1.1.0.sql',
  'assets/js/character-rules.js', 'assets/js/adventure-rules.js', 'assets/js/aethra-dice-3d.js',
  'assets/js/aethra-number-scripts.js', 'assets/dice/d20_ixalan.stl',
  'assets/dice/d6_ixalan.stl', 'assets/dice/d10_pentagonal_bipyramid.stl',
  'assets/dice/d12_dodecahedron.stl', 'assets/portraits/hero-navigator.webp',
  'assets/portraits/npc-asha.webp', 'tests/character-rules.test.mjs', 'tests/adventure-rules.test.mjs', 'supabase/migration-v1.2.0.sql', 'supabase/migration-v1.3.0.sql',
  'assets/js/narrative-rules.js', 'tests/narrative-rules.test.mjs',
  'supabase/migration-v1.4.0.sql', 'assets/exploration/maps.json', 'assets/npcs/catalogo-publico.json',
  'tests/exploration-assets.test.mjs',
  'assets/miniatures/catalogo-miniaturas.json',
  'assets/miniatures/npcs/npc-aldren-voss.png',
  'assets/miniatures/classes/warrior.png',
  'assets/miniatures/monsters/monster-vharzun.png',
  'assets/miniatures/bosses/boss-dragon.svg'
];
for (const file of required) await access(join(root, file));
const app = await readFile(join(root, 'app.js'), 'utf8');
const sql = await readFile(join(root, 'supabase/schema-v1.0.sql'), 'utf8');
const migration = await readFile(join(root, 'supabase/migration-v1.1.0.sql'), 'utf8');
const readme = await readFile(join(root, 'README.md'), 'utf8');
const adventureRules = await readFile(join(root, 'assets/js/adventure-rules.js'), 'utf8');
const html = await readFile(join(root, 'index.html'), 'utf8');
assert.match(app, /save_character_v11/);
assert.match(app, /character_rolls/);
assert.match(app, /data-attribute-change/);
assert.match(app, /data-character-class/);
assert.match(app, /mode: result\.mode/);
assert.match(app, /aethra-dice-3d\.js\?v=1\.4\.0/);
assert.match(app, /bpa_award_xp_v12/);
assert.match(app, /bpa_unlock_ability_v12/);
assert.match(app, /bpa_purchase_item_v12/);
assert.match(app, /bpa_equip_item_v12/);
assert.match(adventureRules, /export function xpForLevel/);
assert.match(sql, /enable row level security/i);
assert.match(sql, /create policy "bpa_members_read_presence"/i);
assert.match(sql, /revoke update on table public\.campaigns from public, anon, authenticated/i);
assert.doesNotMatch(sql, /is_campaign_member\([^)]*,/i);
assert.doesNotMatch(sql, /can_access_bpa_topic\([^)]*,/i);
assert.match(migration, /create or replace function public\.save_character_v11/i);
assert.match(migration, /characters_attributes_budget_v11_check/i);
assert.match(migration, /character_rolls_select_own/i);
assert.match(migration, /character_rolls_insert_own/i);
assert.match(migration, /create or replace function public\.join_campaign/i);
assert.match(migration, /duelista.*artifice/s);
assert.match(readme, /v1\.3\.0/i);
assert.match(readme, /biblioteca de livros/i);
assert.match(html, /v1\.4\.0/);
assert.doesNotMatch(app + sql + migration, /service_role\s*[:=]/i);
const stl = (await readdir(join(root, 'assets/dice'))).filter(file => file.endsWith('.stl'));
assert.equal(stl.length, 4, 'A biblioteca deve conter os quatro modelos STL herdados.');
const progressionSql = await readFile(join(root, 'supabase/migration-v1.2.0.sql'), 'utf8');
const narrativeSql = await readFile(join(root, 'supabase/migration-v1.3.0.sql'), 'utf8');
assert.match(progressionSql, /bpa_award_xp_v12/);
assert.match(progressionSql, /bpa_unlock_ability_v12/);
assert.match(progressionSql, /bpa_purchase_item_v12/);
assert.match(progressionSql, /bpa_equip_item_v12/);
assert.match(progressionSql, /from public\.characters c where c\.id=p_character_id for update/i);
assert.match(progressionSql, /bpa_use_consumable_v12[\s\S]*?character_summary/i);
assert.match(progressionSql, /security definer/i);
assert.match(app, /bpa_start_story_v13/);
assert.match(app, /bpa_vote_story_option_v13/);
assert.match(app, /bpa_resolve_story_vote_v13/);
assert.match(app, /bpa_advance_story_scene_v13/);
assert.match(narrativeSql, /create or replace function public\.bpa_start_story_v13/i);
assert.match(narrativeSql, /create or replace function public\.bpa_vote_story_option_v13/i);
assert.match(narrativeSql, /create or replace function public\.bpa_resolve_story_vote_v13/i);
assert.match(narrativeSql, /create or replace function public\.bpa_advance_story_scene_v13/i);
assert.match(narrativeSql, /security definer/i);
assert.match(narrativeSql, /from public,anon,authenticated/i);
assert.match(narrativeSql, /auto_resolved/);
assert.match(narrativeSql, /roadside_wreck/);
assert.match(narrativeSql, /valdor_approach/);
const explorationSql = await readFile(join(root, 'supabase/migration-v1.4.0.sql'), 'utf8');
assert.match(explorationSql, /bpa_explore_action_v14/);
assert.match(explorationSql, /bpa_npc_private_v14/);
const miniCatalog = JSON.parse(await readFile(join(root, 'assets/miniatures/catalogo-miniaturas.json'), 'utf8'));
assert.equal(miniCatalog.classes.length, 9, 'Devem existir 9 miniaturas de classes.');
assert.equal(miniCatalog.monsters_png.length, 32, 'Devem existir 32 miniaturas PNG de monstros.');
assert.equal(miniCatalog.npcs.length, 12, 'Devem existir miniaturas/tokens para os 12 NPCs.');
console.log(`OK: ${required.length} arquivos obrigatórios, ${stl.length} modelos STL e módulos v1.2, v1.3 e v1.4 presentes.`);
