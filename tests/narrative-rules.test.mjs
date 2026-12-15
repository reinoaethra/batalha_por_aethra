import test from 'node:test';
import assert from 'node:assert/strict';
import { availableStoryOptions, tallyStoryVotes, canResolveStoryVote, STORY_STAGES } from '../assets/js/narrative-rules.js';

const options = [
  { key: 'tracks', label: 'Investigar pegadas' },
  { key: 'voice', label: 'Seguir a voz' },
  { key: 'wagon', label: 'Examinar carroça' }
];

test('votação conta votos e identifica uma opção vencedora', () => {
  const result = tallyStoryVotes(options, [
    { option_key: 'tracks' }, { option_key: 'tracks' }, { option_key: 'voice' },
    { option_key: 'invalid' }
  ]);
  assert.equal(result.total, 3);
  assert.equal(result.outcome, 'winner');
  assert.equal(result.winner, 'tracks');
  assert.deepEqual(result.counts, { tracks: 2, voice: 1, wagon: 0 });
});

test('empate preserva todas as opções com maior votação', () => {
  const result = tallyStoryVotes(options, [
    { option_key: 'tracks' }, { option_key: 'voice' }, { option_key: 'wagon' }
  ]);
  assert.equal(result.outcome, 'tie');
  assert.deepEqual(result.leaders, ['tracks', 'voice', 'wagon']);
});

test('votação vazia não declara vencedor', () => {
  const result = tallyStoryVotes(options, []);
  assert.equal(result.outcome, 'empty');
  assert.equal(result.winner, null);
});

test('rodada de desempate mostra somente as opções empatadas', () => {
  assert.deepEqual(
    availableStoryOptions(options, STORY_STAGES.TIE_BREAK, ['voice', 'wagon']).map(item => item.key),
    ['voice', 'wagon']
  );
  assert.deepEqual(availableStoryOptions(options, STORY_STAGES.VOTING).map(item => item.key), ['tracks', 'voice', 'wagon']);
});

test('somente o anfitrião em sessão ativa pode encerrar votação com votos', () => {
  assert.equal(canResolveStoryVote({ isHost: true, campaignStatus: 'active', stage: 'voting', voteCount: 2 }), true);
  assert.equal(canResolveStoryVote({ isHost: false, campaignStatus: 'active', stage: 'voting', voteCount: 2 }), false);
  assert.equal(canResolveStoryVote({ isHost: true, campaignStatus: 'paused', stage: 'voting', voteCount: 2 }), false);
  assert.equal(canResolveStoryVote({ isHost: true, campaignStatus: 'active', stage: 'scene', voteCount: 2 }), false);
  assert.equal(canResolveStoryVote({ isHost: true, campaignStatus: 'active', stage: 'voting', voteCount: 0 }), false);
});
