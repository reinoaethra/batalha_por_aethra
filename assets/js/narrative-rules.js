/**
 * Regras puras de apresentação do Mestre Virtual.
 * A autoridade e a resolução real dos votos permanecem nas RPCs do Supabase.
 */
export const STORY_STAGES = Object.freeze({
  VOTING: 'voting',
  SCENE: 'scene',
  TIE_BREAK: 'tie_break',
  HOST_TIEBREAK: 'host_tiebreak',
  CHAPTER_COMPLETE: 'chapter_complete'
});

export function availableStoryOptions(options, stage, tieOptions = []) {
  const safeOptions = Array.isArray(options) ? options : [];
  if (stage !== STORY_STAGES.TIE_BREAK && stage !== STORY_STAGES.HOST_TIEBREAK) return safeOptions;
  const allowed = new Set(Array.isArray(tieOptions) ? tieOptions : []);
  return safeOptions.filter(option => option && allowed.has(option.key));
}

export function tallyStoryVotes(options, votes) {
  const safeOptions = Array.isArray(options) ? options : [];
  const counts = Object.fromEntries(safeOptions.map(option => [option.key, 0]));
  for (const vote of Array.isArray(votes) ? votes : []) {
    if (vote && Object.hasOwn(counts, vote.option_key)) counts[vote.option_key] += 1;
  }
  const total = Object.values(counts).reduce((sum, amount) => sum + amount, 0);
  const highest = Math.max(0, ...Object.values(counts));
  const leaders = highest > 0
    ? Object.keys(counts).filter(key => counts[key] === highest).sort()
    : [];
  return {
    counts,
    total,
    highest,
    leaders,
    outcome: total === 0 ? 'empty' : leaders.length === 1 ? 'winner' : 'tie',
    winner: leaders.length === 1 ? leaders[0] : null
  };
}

export function canResolveStoryVote({ isHost, campaignStatus, stage, voteCount }) {
  return Boolean(isHost)
    && campaignStatus === 'active'
    && [STORY_STAGES.VOTING, STORY_STAGES.TIE_BREAK].includes(stage)
    && Number(voteCount) > 0;
}
