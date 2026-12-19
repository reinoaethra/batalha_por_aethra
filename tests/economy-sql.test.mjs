import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const sql = await readFile(new URL('../supabase/migration-v1.7.0.sql', import.meta.url), 'utf8');
const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const shops = JSON.parse(await readFile(new URL('../assets/economy/shops-v17.json', import.meta.url), 'utf8'));

test('migração v1.7 define tabelas e RPCs de economia', () => {
  for (const name of ['bpa_shops_v17','bpa_shop_stock_v17','bpa_forge_recipes_v17']) assert.match(sql, new RegExp(`create table if not exists public\\.${name}`, 'i'));
  for (const fn of ['bpa_purchase_from_shop_v17','bpa_sell_to_shop_v17','bpa_forge_craft_v17','bpa_upgrade_equipment_v17']) assert.match(sql, new RegExp(`create or replace function public\\.${fn}`, 'i'));
  assert.match(sql, /bpa_v17_require_shop[\s\S]*?active_map_key/);
  assert.match(sql, /from public,anon,authenticated/i);
});

test('lojas públicas correspondem a NPCs e cenários existentes', async () => {
  const npcs = JSON.parse(await readFile(new URL('../assets/npcs/catalogo-publico.json', import.meta.url), 'utf8')).npcs;
  const maps = JSON.parse(await readFile(new URL('../assets/exploration/maps.json', import.meta.url), 'utf8')).maps;
  assert.equal(shops.version, '1.7.0');
  assert.equal(shops.shops.length, 5);
  for (const shop of shops.shops) {
    assert.ok(npcs.some(npc => npc.key === shop.npcKey), `NPC não encontrado: ${shop.npcKey}`);
    assert.ok(maps.some(map => map.key === shop.mapKey), `Mapa não encontrado: ${shop.mapKey}`);
    assert.ok(sql.includes(`'${shop.shopKey}'`), `Loja não incluída no SQL: ${shop.shopKey}`);
  }
  assert.match(app, /bpa_purchase_from_shop_v17/);
  assert.match(app, /bpa_sell_to_shop_v17/);
  assert.match(app, /bpa_forge_craft_v17/);
  assert.match(app, /bpa_upgrade_equipment_v17/);
});

test('vendas rejeitam exceder o limite de moedas sem consumir itens', () => {
  assert.match(sql, /v_progress\.gold\+v_total>999999/);
  assert.match(sql, /update public\.character_progression_v12 set gold=gold\+v_total/);
});
