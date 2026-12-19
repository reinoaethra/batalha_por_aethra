import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const catalog = JSON.parse(await readFile(join(root, 'assets/combat/catalog-v15.json'), 'utf8'));
const maps = JSON.parse(await readFile(join(root, 'assets/exploration/maps.json'), 'utf8'));
const sql = await readFile(join(root, 'supabase/migration-v1.5.0.sql'), 'utf8');

test('catálogo possui 32 criaturas e miniatura para cada uma', async () => {
  assert.equal(catalog.monsters.length, 32);
  for (const monster of catalog.monsters) {
    assert.ok(monster.key && monster.name && monster.miniature, `Registro incompleto: ${monster.key}`);
    await access(join(root, monster.miniature.replace(/^\.\//, '')));
    assert.ok(sql.includes(`('${monster.key}'`), `Seed SQL ausente: ${monster.key}`);
  }
});

test('sete encontros referenciam mapas existentes e sementes SQL', () => {
  assert.equal(catalog.encounters.length, 7);
  const keys = new Set(maps.maps.map(map => map.key));
  for (const encounter of catalog.encounters) {
    assert.ok(keys.has(encounter.mapKey), `Mapa inexistente para ${encounter.key}`);
    assert.ok(sql.includes(`('${encounter.key}'`), `Seed SQL ausente: ${encounter.key}`);
  }
});

test('catálogo de chefes contém pelo menos três criaturas de chefe', () => {
  assert.ok(catalog.monsters.filter(monster => monster.boss).length >= 3);
});
