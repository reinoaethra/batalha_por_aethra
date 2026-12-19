/* Batalha por Aethra v1.7.0 — regras puras de comércio e aprimoramento. */
export const EQUIPMENT_UPGRADE_PLANS = Object.freeze([
  { level: 1, gold: 65, materials: Object.freeze({ material_iron_ingot: 2 }) },
  { level: 2, gold: 125, materials: Object.freeze({ material_iron_ingot: 3, material_arcane_crystal: 1 }) },
  { level: 3, gold: 220, materials: Object.freeze({ material_iron_ingot: 4, material_arcane_crystal: 2 }) },
  { level: 4, gold: 360, materials: Object.freeze({ material_arcane_crystal: 3, material_sun_essence: 2 }) },
  { level: 5, gold: 560, materials: Object.freeze({ material_arcane_crystal: 4, material_sun_essence: 3, material_void_shard: 2 }) }
]);

export function getEquipmentUpgradePlan(currentLevel) {
  const level = Math.max(0, Math.min(5, Math.floor(Number(currentLevel) || 0)));
  return EQUIPMENT_UPGRADE_PLANS[level] || null;
}

export function calculateShopSalePrice(itemSellValue, shopSellRate) {
  const value = Math.max(0, Math.floor(Number(itemSellValue) || 0));
  const rate = Math.max(0.1, Math.min(1, Number(shopSellRate) || 0.5));
  return value > 0 ? Math.max(1, Math.floor(value * rate)) : 0;
}

export function canAfford(gold, cost) {
  return Number.isFinite(Number(gold)) && Number(gold) >= Math.max(0, Number(cost) || 0);
}

export function hasRequiredMaterials(requirements, inventory) {
  const quantities = new Map((inventory || []).map(row => [row.item_key, Math.max(0, Number(row.quantity) || 0)]));
  return Object.entries(requirements || {}).every(([key, amount]) => quantities.get(key) >= Math.max(0, Number(amount) || 0));
}

export function equipmentUpgradeBonus(itemType, upgradeLevel) {
  const level = Math.max(0, Math.min(5, Math.floor(Number(upgradeLevel) || 0)));
  if (itemType === 'weapon') return { attack: level, armor: 0, attribute: Math.floor(level / 2) };
  if (itemType === 'armor') return { attack: 0, armor: level, attribute: Math.floor(level / 2) };
  if (itemType === 'accessory') return { attack: 0, armor: 0, attribute: Math.floor(level / 2) };
  return { attack: 0, armor: 0, attribute: 0 };
}
