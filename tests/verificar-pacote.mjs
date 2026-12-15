import { readFile, access, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve(new URL('..', import.meta.url).pathname);
const required = [
  'index.html', 'app.js', 'styles.css', 'config.js', 'dados.html',
  'supabase/schema-v1.0.sql', 'supabase/migration-v1.1.0.sql',
  'assets/js/character-rules.js', 'assets/js/aethra-dice-3d.js',
  'assets/js/aethra-number-scripts.js', 'assets/dice/d20_ixalan.stl',
  'assets/dice/d6_ixalan.stl', 'assets/dice/d10_pentagonal_bipyramid.stl',
  'assets/dice/d12_dodecahedron.stl', 'assets/portraits/hero-navigator.webp',
  'assets/portraits/npc-asha.webp', 'tests/character-rules.test.mjs'
];
for (const file of required) await access(join(root, file));
const app = await readFile(join(root, 'app.js'), 'utf8');
const sql = await readFile(join(root, 'supabase/schema-v1.0.sql'), 'utf8');
const migration = await readFile(join(root, 'supabase/migration-v1.1.0.sql'), 'utf8');
const readme = await readFile(join(root, 'README.md'), 'utf8');
const html = await readFile(join(root, 'index.html'), 'utf8');
assert.match(app, /save_character_v11/);
assert.match(app, /character_rolls/);
assert.match(app, /data-attribute-change/);
assert.match(app, /data-character-class/);
assert.match(app, /mode: result\.mode/);
assert.match(app, /aethra-dice-3d\.js\?v=1\.1\.0/);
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
assert.match(readme, /v1\.1\.0/i);
assert.match(readme, /biblioteca de livros/i);
assert.match(html, /v1\.1\.0/);
assert.doesNotMatch(app + sql + migration, /service_role\s*[:=]/i);
const stl = (await readdir(join(root, 'assets/dice'))).filter(file => file.endsWith('.stl'));
assert.equal(stl.length, 4, 'A biblioteca deve conter os quatro modelos STL herdados.');
console.log(`OK: ${required.length} arquivos obrigatórios, ${stl.length} modelos STL, fichas v1.1, D20 e políticas RLS.`);
