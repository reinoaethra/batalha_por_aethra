import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const sql = await readFile(join(root, 'supabase/migration-v1.5.0.sql'), 'utf8');

test('ações nulas ou desconhecidas são rejeitadas no banco', () => {
  assert.match(sql, /p_action is null or p_action not in \('attack','defend','ability','potion','pass'\)/i);
});

test('eventos ambientais são aplicados nas duas rotas de avanço de rodada', () => {
  assert.match(sql, /create or replace function public\.bpa_combat_apply_field_events_v15/i);
  assert.equal((sql.match(/bpa_combat_apply_field_events_v15\(v_state,v_round\)/g) || []).length, 2);
  assert.match(sql, /'participants',v_players,'enemies',v_enemies,'round',v_round[\s\S]{0,180}bpa_combat_apply_field_events_v15/);
});

test('perfis da IA possuem prioridades de alvo diferenciadas', () => {
  for (const profile of ['aggressive','hunter','ambusher','caster','guardian','brute','boss']) {
    assert.ok(sql.includes(`'${profile}'`), `Perfil ${profile} ausente`);
  }
  assert.match(sql, /ai_profile'='ambusher'[\s\S]*ai_profile'='caster'[\s\S]*ai_profile'='guardian'[\s\S]*ai_profile'='brute'[\s\S]*ai_profile'='boss'[\s\S]*ai_profile'='hunter'[\s\S]*ai_profile'='aggressive'/);
});
