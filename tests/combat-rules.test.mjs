import test from 'node:test';
import assert from 'node:assert/strict';
import { clampPercent, getActiveCombatActor, actorIsCurrentPlayer, livingEntries, bossPhase, threatLabel, summarizeCombatLog } from '../assets/js/combat-rules.js';

test('vida é apresentada em percentual limitado', () => {
  assert.equal(clampPercent(25, 100), 25);
  assert.equal(clampPercent(120, 100), 100);
  assert.equal(clampPercent(-2, 100), 0);
  assert.equal(clampPercent(1, 0), 100);
});

test('identifica o ator atual e respeita o turno do usuário', () => {
  const state = { status: 'active', active_index: 1, turn_order: [{kind:'monster',actor_id:'g-1'},{kind:'player',user_id:'u-1',actor_id:'c-1'}] };
  assert.equal(getActiveCombatActor(state).actor_id, 'c-1');
  assert.equal(actorIsCurrentPlayer(state, 'u-1'), true);
  assert.equal(actorIsCurrentPlayer(state, 'u-2'), false);
  assert.equal(getActiveCombatActor({...state,status:'won'}), null);
});

test('filtra combatentes derrotados', () => {
  assert.deepEqual(livingEntries([{hp_current:3},{hp_current:0},{hp_current:9,alive:false}]).length, 1);
});

test('chefes mudam de fase quando perdem vida', () => {
  assert.equal(bossPhase({hp_current:80,hp_max:100}), 1);
  assert.equal(bossPhase({hp_current:60,hp_max:100}), 2);
  assert.equal(bossPhase({hp_current:20,hp_max:100}), 3);
});

test('rótulos e histórico são estáveis', () => {
  assert.equal(threatLabel('lendaria'), 'Lendária');
  assert.deepEqual(summarizeCombatLog([{message:'a'},{message:'b'}], 1).map(x=>x.message), ['b']);
});
