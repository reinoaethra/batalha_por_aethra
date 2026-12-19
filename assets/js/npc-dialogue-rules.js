/* Batalha por Aethra · regras de diálogo e diário v1.6.0 */
export function clampNpcTrust(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(-100, Math.min(100, Math.trunc(number)));
}

export function getNpcRelationship(explorationState, npcKey) {
  const relation = explorationState?.npc_relationships?.[npcKey] || {};
  return {
    trust: clampNpcTrust(relation.trust),
    usedChoices: Array.isArray(relation.used_choices) ? relation.used_choices : [],
    conversationCount: Math.max(0, Number(relation.conversation_count) || 0)
  };
}

export function getDialogueOptionStatus(option, relationship) {
  const used = relationship?.usedChoices || [];
  if (option.requiredTrust > (relationship?.trust || 0)) {
    return { available: false, reason: `Exige confiança ${option.requiredTrust}` };
  }
  if (used.includes(option.key)) return { available: false, reason: 'Assunto já abordado' };
  return { available: true, reason: '' };
}

export function buildNpcJournal(explorationState) {
  const quests = Object.values(explorationState?.npc_quests || {}).sort((a,b) => String(b.created_at||'').localeCompare(String(a.created_at||'')));
  const discoveries = [...(explorationState?.npc_discoveries || [])].sort((a,b) => String(b.created_at||'').localeCompare(String(a.created_at||'')));
  return { quests, discoveries, activeQuestCount: quests.filter(item => item.status === 'active').length };
}
