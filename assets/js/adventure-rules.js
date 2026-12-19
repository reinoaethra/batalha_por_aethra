/* Batalha por Aethra v1.2.0 — progressão e equipamento.
 * Funções puras compartilhadas pela interface e pelos testes automatizados.
 */
export const MAX_LEVEL = 50;
export const MAX_XP_REWARD = 5000;

/** XP total necessário para alcançar o nível informado. */
export function xpForLevel(level) {
  const n = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
  return 50 * (n - 1) * n;
}

/** Determina o nível atual a partir do XP acumulado. */
export function levelForXp(totalXp) {
  const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level += 1;
  return level;
}

export function xpProgress(totalXp) {
  const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  const level = levelForXp(xp);
  const currentFloor = xpForLevel(level);
  const nextFloor = level >= MAX_LEVEL ? currentFloor : xpForLevel(level + 1);
  return {
    level,
    currentXp: xp,
    currentLevelXp: xp - currentFloor,
    xpToNext: Math.max(0, nextFloor - xp),
    nextLevelXp: nextFloor,
    progress: level >= MAX_LEVEL ? 100 : Math.max(0, Math.min(100, ((xp - currentFloor) / (nextFloor - currentFloor)) * 100))
  };
}

export function summarizeLoadout(inventory, catalog) {
  const byKey = new Map((catalog || []).map(item => [item.item_key, item]));
  const equipped = (inventory || []).filter(row => row.is_equipped).map(row => {
    const item = byKey.get(row.item_key);
    return item ? { ...item, upgrade_level: Math.max(0, Math.min(5, Number(row.upgrade_level || 0))) } : null;
  }).filter(Boolean);
  const attributeBonus = { forca: 0, destreza: 0, constituicao: 0, inteligencia: 0, sabedoria: 0, carisma: 0 };
  let attackBonus = 0;
  let armorBonus = 0;
  for (const item of equipped) {
    const upgrade = Number(item.upgrade_level || 0);
    attackBonus += Number(item.attack_bonus || 0) + (item.item_type === 'weapon' ? upgrade : 0);
    armorBonus += Number(item.armor_bonus || 0) + (item.item_type === 'armor' ? upgrade : 0);
    for (const [key, value] of Object.entries(item.attribute_bonus || {})) {
      if (Object.hasOwn(attributeBonus, key)) attributeBonus[key] += Number(value || 0);
    }
    if (item.item_type === 'accessory' && upgrade >= 2) {
      const firstAttribute = Object.keys(item.attribute_bonus || {}).find(key => Object.hasOwn(attributeBonus, key));
      if (firstAttribute) attributeBonus[firstAttribute] += Math.floor(upgrade / 2);
    }
  }
  return { equipped, attackBonus, armorBonus, attributeBonus };
}

export function equipmentAttributeBonus(loadout, attributeKey) {
  return Number(loadout?.attributeBonus?.[attributeKey] || 0);
}

export function formatXp(value) {
  return new Intl.NumberFormat('pt-BR').format(Math.max(0, Number(value) || 0));
}


/** Marcos fixos de evolução da campanha v1.8.0. */
export const LEVEL_MILESTONE_LEVELS = Object.freeze([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
export function levelMilestoneStatus(milestone, characterLevel) {
  if (milestone?.status === 'claimed') return 'claimed';
  return Number(characterLevel || 1) >= Number(milestone?.level_required || 0) ? 'claimable' : 'locked';
}
export function questProgressPercent(progress, target) {
  const max = Math.max(1, Math.floor(Number(target) || 1));
  const value = Math.max(0, Math.min(max, Math.floor(Number(progress) || 0)));
  return Math.round((value / max) * 100);
}
export function questStatusLabel(status) {
  return ({ available: 'Disponível', active: 'Em andamento', completed: 'Concluída · aguardando recompensa', claimed: 'Recompensa distribuída', failed: 'Falhou' })[status] || 'Disponível';
}
