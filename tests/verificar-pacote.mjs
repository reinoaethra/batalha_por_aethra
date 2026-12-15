import { readFile, access, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve(new URL('..', import.meta.url).pathname);
const required = [
  'index.html', 'app.js', 'styles.css', 'config.js', 'dados.html',
  'supabase/schema-v1.0.sql', 'assets/js/aethra-dice-3d.js',
  'assets/js/aethra-number-scripts.js', 'assets/dice/d20_ixalan.stl',
  'assets/dice/d6_ixalan.stl', 'assets/dice/d10_pentagonal_bipyramid.stl',
  'assets/dice/d12_dodecahedron.stl', 'assets/portraits/hero-navigator.webp',
  'assets/portraits/npc-asha.webp'
];
for (const file of required) await access(join(root, file));
const app = await readFile(join(root, 'app.js'), 'utf8');
const sql = await readFile(join(root, 'supabase/schema-v1.0.sql'), 'utf8');
const readme = await readFile(join(root, 'README.md'), 'utf8');
assert.match(app, /update_campaign_state/);
assert.match(app, /private: true/);
assert.match(sql, /enable row level security/i);
assert.match(sql, /create policy "bpa_members_read_presence"/i);
assert.match(sql, /revoke update on table public\.campaigns from public, anon, authenticated/i);
assert.doesNotMatch(sql, /is_campaign_member\([^)]*,/i);
assert.doesNotMatch(sql, /can_access_bpa_topic\([^)]*,/i);
assert.match(sql, /create or replace function public\.join_campaign/i);
assert.match(readme, /projeto independente/i);
assert.match(readme, /biblioteca de livros/i);
const stl = (await readdir(join(root, 'assets/dice'))).filter(file => file.endsWith('.stl'));
assert.equal(stl.length, 4, 'A biblioteca deve conter os quatro modelos STL herdados.');
console.log(`OK: ${required.length} arquivos obrigatórios, ${stl.length} modelos STL e verificações de RLS/multiplayer.`);
