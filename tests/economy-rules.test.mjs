import test from 'node:test';
import assert from 'node:assert/strict';
import { getEquipmentUpgradePlan, calculateShopSalePrice, canAfford, hasRequiredMaterials } from '../assets/js/economy-rules.js';

test('planos de aprimoramento sobem até +5 com custos crescentes', () => {
  assert.equal(getEquipmentUpgradePlan(0).level, 1);
  assert.equal(getEquipmentUpgradePlan(1).gold, 125);
  assert.equal(getEquipmentUpgradePlan(4).level, 5);
  assert.equal(getEquipmentUpgradePlan(5), null);
  assert.equal(getEquipmentUpgradePlan(99), null);
});

test('preço de venda respeita taxa do comerciante e piso mínimo', () => {
  assert.equal(calculateShopSalePrice(20, 0.5), 10);
  assert.equal(calculateShopSalePrice(7, 0.55), 3);
  assert.equal(calculateShopSalePrice(0, 0.7), 0);
});

test('compras exigem saldo suficiente', () => {
  assert.equal(canAfford(50, 50), true);
  assert.equal(canAfford(49, 50), false);
});

test('receita exige quantidades completas de todos os materiais', () => {
  const inventory = [{ item_key: 'iron', quantity: 3 }, { item_key: 'crystal', quantity: 1 }];
  assert.equal(hasRequiredMaterials({ iron: 2, crystal: 1 }, inventory), true);
  assert.equal(hasRequiredMaterials({ iron: 4, crystal: 1 }, inventory), false);
  assert.equal(hasRequiredMaterials({ iron: 2, sun: 1 }, inventory), false);
});
