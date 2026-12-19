import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { questProgressPercent, questStatusLabel, levelMilestoneStatus, LEVEL_MILESTONE_LEVELS } from '../assets/js/adventure-rules.js';
const root = resolve(new URL('..', import.meta.url).pathname);
const sql = await readFile(join(root,'supabase/migration-v1.8.0.sql'),'utf8');
const dialogs = JSON.parse(await readFile(join(root,'assets/npcs/dialogos-v16.json'),'utf8'));
const story = await readFile(join(root,'supabase/migration-v1.3.0.sql'),'utf8');

test('catálogo v1.8 contempla as duas missões de história e os 13 pedidos dos NPCs',()=>{
  for (const key of ['trace_missing_traders','recover_wagon_goods']) assert.ok(sql.includes(`('${key}'`));
  const questChoiceCount = dialogs.npcs.flatMap(n=>n.options).filter(o=>o.hasQuest).length;
  assert.equal(questChoiceCount,13);
  for (const key of ['patrulha-do-norte','amostra-de-ferro-sombrio','recuperar-caixa-de-tovin','recado-de-serena','coleta-de-ervas','buscar-mineiros','escolta-da-mensageira','reliquia-do-santuario','rastrear-covil','informante-garruk','carta-anonima','peca-complementar-da-torre']) assert.ok(sql.includes(`'${key}'`));
  assert.match(sql,/v_entry\.key='caixa-desviada'.*recuperar-caixa-de-tovin/s);
  assert.match(sql,/cat\.source_type<>'npc' or state\.quest_key is not null/i);
  assert.match(sql,/jsonb_agg\(to_jsonb\(recent\)/);
  assert.match(sql,/Reunir pistas e esclarecer o desaparecimento',2,/);
});
test('sincronização usa a estrutura narrativa e os pedidos NPC já persistidos',()=>{
  assert.match(sql,/game_state#>'\{narrative,missions\}'/);
  assert.match(sql,/v_exp\.state->'npc_quests'/);
  assert.match(sql,/bpa_v18_sync_campaign_quests\(p_campaign_id\)/);
  assert.match(story,/\'missions\',v_missions/);
});
test('sincronização de pedidos NPC não atribui a aceitação ao membro que apenas consulta',()=>{
  assert.match(sql,/values\(p_campaign_id,v_sync_key,'active',0,null,coalesce\(/);
});
test('distribuição de missão é única e aplica XP, moedas e itens',()=>{
  assert.match(sql,/unique\(campaign_id,quest_key,character_id\)/i);
  assert.match(sql,/public\.bpa_v18_award_campaign_xp\(p_campaign_id,v_member\.character_id/);
  assert.match(sql,/v_gold:=greatest\(0,least\(v_cat\.gold_reward,999999-coalesce\(v_progress\.gold,0\)\)\)/);
  assert.match(sql,/v_item_quantity:=greatest\(0,least\(v_cat\.reward_item_quantity,99-v_existing_quantity\)\)/);
  assert.match(sql,/As recompensas desta missão já foram distribuídas/);
});
test('marcos de nível cobrem 5 a 50 em intervalos de cinco',()=>{
  assert.deepEqual(LEVEL_MILESTONE_LEVELS,[5,10,15,20,25,30,35,40,45,50]);
  assert.match(sql,/bpa_v18_claim_level_reward/);
  assert.match(sql,/Esta recompensa de nível já foi resgatada/);
});
test('regras de progresso e status são limitadas',()=>{
  assert.equal(questProgressPercent(1,2),50);
  assert.equal(questProgressPercent(9,2),100);
  assert.equal(questStatusLabel('claimed'),'Recompensa distribuída');
  assert.equal(levelMilestoneStatus({level_required:10,status:'claimed'},50),'claimed');
  assert.equal(levelMilestoneStatus({level_required:10,status:'locked'},9),'locked');
  assert.equal(levelMilestoneStatus({level_required:10,status:'locked'},10),'claimable');
});
test('RPCs são protegidas e tabelas RLS',()=>{
  for (const table of ['bpa_campaign_quests_v18','bpa_campaign_quest_events_v18','bpa_campaign_quest_rewards_v18','character_level_milestone_claims_v18']) assert.match(sql,new RegExp(`alter table public\\.${table} enable row level security`,'i'));
  for (const fn of ['bpa_v18_award_campaign_xp','bpa_v18_get_quest_status','bpa_v18_activate_quest','bpa_v18_advance_quest','bpa_v18_claim_quest_rewards','bpa_v18_get_level_rewards','bpa_v18_claim_level_reward']) assert.ok(sql.includes(`function public.${fn}`));
});
