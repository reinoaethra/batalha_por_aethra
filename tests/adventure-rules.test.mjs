import test from 'node:test';
import assert from 'node:assert/strict';
import { xpForLevel, levelForXp, xpProgress, summarizeLoadout, equipmentAttributeBonus, MAX_LEVEL } from '../assets/js/adventure-rules.js';

test('limiares de experiência crescem até o nível máximo', () => {
  assert.equal(xpForLevel(1), 0);
  assert.equal(xpForLevel(2), 100);
  assert.equal(xpForLevel(3), 300);
  assert.equal(xpForLevel(4), 600);
  assert.equal(xpForLevel(999), xpForLevel(MAX_LEVEL));
});

test('nível é calculado sem ultrapassar o limite', () => {
  assert.equal(levelForXp(0), 1);
  assert.equal(levelForXp(99), 1);
  assert.equal(levelForXp(100), 2);
  assert.equal(levelForXp(599), 3);
  assert.equal(levelForXp(600), 4);
  assert.equal(levelForXp(99999999), MAX_LEVEL);
});

test('progresso de XP tem limites e trata nível máximo', () => {
  assert.equal(xpProgress(150).progress, 25);
  assert.equal(xpProgress(150).xpToNext, 150);
  assert.equal(xpProgress(xpForLevel(MAX_LEVEL) + 1000).progress, 100);
});

test('equipamento soma bônus apenas de itens equipados', () => {
  const catalog = [
    { item_key: 'blade', attack_bonus: 2, armor_bonus: 0, attribute_bonus: { forca: 1 } },
    { item_key: 'coat', attack_bonus: 0, armor_bonus: 2, attribute_bonus: {} },
    { item_key: 'potion', attack_bonus: 0, armor_bonus: 0, attribute_bonus: {} }
  ];
  const inventory = [
    { item_key: 'blade', is_equipped: true },
    { item_key: 'coat', is_equipped: true },
    { item_key: 'potion', is_equipped: false }
  ];
  const loadout = summarizeLoadout(inventory, catalog);
  assert.equal(loadout.attackBonus, 2);
  assert.equal(loadout.armorBonus, 2);
  assert.equal(equipmentAttributeBonus(loadout, 'forca'), 1);
  assert.equal(equipmentAttributeBonus(loadout, 'destreza'), 0);
});

test('aprimoramentos de equipamentos somam bônus aos itens equipados', () => {
  const inventory = [{ item_key: 'blade', is_equipped: true, upgrade_level: 3 }, { item_key: 'coat', is_equipped: true, upgrade_level: 2 }, { item_key: 'ring', is_equipped: true, upgrade_level: 4 }];
  const catalog = [
    { item_key: 'blade', item_type: 'weapon', attack_bonus: 1, armor_bonus: 0, attribute_bonus: {} },
    { item_key: 'coat', item_type: 'armor', attack_bonus: 0, armor_bonus: 1, attribute_bonus: {} },
    { item_key: 'ring', item_type: 'accessory', attack_bonus: 0, armor_bonus: 0, attribute_bonus: { sabedoria: 1 } }
  ];
  const loadout = summarizeLoadout(inventory, catalog);
  assert.equal(loadout.attackBonus, 4);
  assert.equal(loadout.armorBonus, 3);
  assert.equal(loadout.attributeBonus.sabedoria, 3);
});
