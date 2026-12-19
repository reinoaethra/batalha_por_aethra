import { readFile, access } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve(new URL('..', import.meta.url).pathname);
const mapsData = JSON.parse(await readFile(join(root, 'assets/exploration/maps.json'), 'utf8'));
const npcData = JSON.parse(await readFile(join(root, 'assets/npcs/catalogo-publico.json'), 'utf8'));
const sql = await readFile(join(root, 'supabase/migration-v1.4.0.sql'), 'utf8');
const app = await readFile(join(root, 'app.js'), 'utf8');

assert.equal(mapsData.maps.length, 10, 'O catálogo deve possuir 10 mapas.');
assert.equal(npcData.npcs.length, 12, 'O catálogo público deve possuir 12 NPCs.');
for (const map of mapsData.maps) {
  assert.ok(map.key && map.name && map.description && map.category, `Metadados incompletos em ${map.key}`);
  assert.equal(map.grid.columns, 32);
  assert.equal(map.grid.rows, 18);
  assert.equal(map.grid.metersPerCell, 1.5);
  assert.ok(map.markers.length >= 2, `${map.name} precisa ter pontos públicos de interesse.`);
  await access(join(root, map.image.replace(/^\.\//, '')));
  for (const point of map.markers) {
    assert.ok(point.key && point.title && Number.isFinite(point.x) && Number.isFinite(point.y));
    assert.match(sql, new RegExp(point.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
}
for (const npc of npcData.npcs) {
  assert.ok(npc.name && npc.role && npc.mapKey && npc.publicInfo && npc.openingDialogue);
  await access(join(root, npc.portrait.replace(/^\.\//, '')));
  assert.ok(npc.miniature, `Miniatura ausente em ${npc.name}`);
  await access(join(root, npc.miniature.replace(/^\.\//, '')));
  for (const forbidden of ['secret', 'trust', 'personality', 'voice', 'goal']) {
    assert.equal(Object.hasOwn(npc, forbidden), false, `Campo privado ${forbidden} vazou para ${npc.name}.`);
  }
  assert.ok(sql.includes(npc.key) || npcData.npcs.some(item => item.key === npc.key), `Identificador ausente para ${npc.name}.`);
}
assert.match(sql, /bpa_explore_action_v14/);
assert.match(sql, /bpa_get_exploration_status_v14/);
assert.match(sql, /bpa_get_npc_master_notes_v14/);
assert.match(sql, /enable row level security/i);
assert.match(sql, /grant execute on function public\.bpa_get_npc_master_notes_v14\(uuid,text\) to authenticated/i);
assert.match(sql, /bpa_npc_private_v14/i);
assert.match(sql, /secret text not null/i);
assert.match(sql, /trust_guide text not null/i);
assert.match(app, /data-action="search-exploration-area"/);
assert.match(app, /npc\.miniature \|\| npc\.portrait/);
assert.match(app, /bpa_record_npc_talk_v14/);
assert.match(app, /bpa_get_npc_master_notes_v14/);
assert.doesNotMatch(JSON.stringify(npcData), /não revelar espontaneamente|segredo|secret/i);
console.log(`OK: ${mapsData.maps.length} mapas, ${npcData.npcs.length} NPCs, imagens vinculadas e esquema privado isolado.`);
