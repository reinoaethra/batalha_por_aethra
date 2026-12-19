export function clampPercent(current, maximum) {
  const max = Math.max(1, Number(maximum) || 1);
  return Math.max(0, Math.min(100, (Number(current) || 0) / max * 100));
}

export function getActiveCombatActor(combatState) {
  if (!combatState || combatState.status !== 'active') return null;
  const order = Array.isArray(combatState.turn_order) ? combatState.turn_order : [];
  if (!order.length) return null;
  const index = Math.max(0, Math.min(order.length - 1, Number(combatState.active_index) || 0));
  return order[index] || null;
}

export function actorIsCurrentPlayer(combatState, userId) {
  const actor = getActiveCombatActor(combatState);
  return Boolean(actor && actor.kind === 'player' && actor.user_id === userId);
}

export function livingEntries(entries = []) {
  return entries.filter(entry => Number(entry.hp_current) > 0 && entry.alive !== false);
}

export function bossPhase(enemy) {
  const hp = Math.max(0, Number(enemy?.hp_current) || 0);
  const max = Math.max(1, Number(enemy?.hp_max) || 1);
  const pct = hp / max * 100;
  if (pct <= Number(enemy?.phase_three_threshold ?? 30)) return 3;
  if (pct <= Number(enemy?.phase_two_threshold ?? 65)) return 2;
  return 1;
}

export function threatLabel(threat) {
  return ({ baixa: 'Baixa', moderada: 'Moderada', alta: 'Alta', chefe: 'Chefe', lendaria: 'Lendária' })[threat] || 'Moderada';
}

export function summarizeCombatLog(log = [], limit = 8) {
  return [...log].slice(-limit).reverse();
}
