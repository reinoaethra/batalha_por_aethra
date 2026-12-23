import { readFile, access, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve(new URL('..', import.meta.url).pathname);
const required = [
  'index.html', 'app.js', 'styles.css', 'dados.html',
  'supabase/schema-v1.0.sql', 'supabase/migration-v1.1.0.sql',
  'assets/js/character-rules.js', 'assets/js/adventure-rules.js', 'assets/js/aethra-dice-3d.js',
  'assets/js/aethra-number-scripts.js', 'assets/dice/d20_ixalan.stl',
  'assets/dice/d6_ixalan.stl', 'assets/dice/d10_pentagonal_bipyramid.stl',
  'assets/dice/d12_dodecahedron.stl', 'assets/portraits/hero-navigator.webp',
  'assets/portraits/npc-asha.webp', 'tests/character-rules.test.mjs', 'tests/adventure-rules.test.mjs', 'supabase/migration-v1.2.0.sql', 'supabase/migration-v1.3.0.sql',
  'assets/js/narrative-rules.js', 'tests/narrative-rules.test.mjs',
  'supabase/migration-v1.4.0.sql', 'assets/exploration/maps.json', 'assets/npcs/catalogo-publico.json',
  'tests/exploration-assets.test.mjs',
  'supabase/migration-v1.5.0.sql', 'assets/combat/catalog-v15.json',
  'supabase/migration-v1.6.0.sql', 'assets/npcs/dialogos-v16.json', 'assets/js/npc-dialogue-rules.js',
  'tests/npc-dialogue.test.mjs', 'GUIA-DE-ATUALIZACAO-V1.6.0.md', 'CHECKLIST-PUBLICACAO-V1.6.0.md',
  'NOTAS-DE-LANCAMENTO-V1.6.0.md', 'docs/NPCS-DIALOGOS-E-EXPLORACAO-V1.6.0.md',
  'assets/js/combat-rules.js', 'tests/combat-rules.test.mjs', 'tests/combat-assets.test.mjs', 'tests/combat-sql.test.mjs',
  'GUIA-DE-ATUALIZACAO-V1.5.0.md', 'CHECKLIST-PUBLICACAO-V1.5.0.md',
  'NOTAS-DE-LANCAMENTO-V1.5.0.md', 'docs/COMBATE-E-INTELIGENCIA-V1.5.0.md',
  'assets/miniatures/catalogo-miniaturas.json',
  'assets/miniatures/npcs/npc-aldren-voss.png',
  'assets/miniatures/classes/warrior.png',
  'assets/miniatures/monsters/monster-vharzun.png',
  'assets/miniatures/bosses/boss-dragon.svg',
  'supabase/migration-v1.7.0.sql', 'supabase/migration-v2.0.0.sql',
  'GUIA-DE-ATUALIZACAO-V1.7.0.md', 'CHECKLIST-PUBLICACAO-V1.7.0.md',
  'GUIA-DE-ATUALIZACAO-V2.0.0.md', 'CHECKLIST-PUBLICACAO-V2.0.0.md',
  'NOTAS-DE-LANCAMENTO-V2.0.0.md', 'docs/MISSOES-EXPERIENCIA-NIVEIS-E-RECOMPENSAS-V1.8.0.md',
  'supabase/migration-v1.8.0.sql', 'supabase/migration-v1.9.0.sql', 'GUIA-DE-ATUALIZACAO-V1.9.0.md', 'CHECKLIST-PUBLICACAO-V1.9.0.md', 'NOTAS-DE-LANCAMENTO-V1.9.0.md', 'docs/SESSOES-E-COORDENACAO-V1.9.0.md',
  'GUIA-DE-ATUALIZACAO-V2.0.0.md', 'CHECKLIST-PUBLICACAO-V2.0.0.md', 'NOTAS-DE-LANCAMENTO-V2.0.0.md', 'docs/CAMPANHA-SALVAMENTO-E-INTEGRACAO-V2.0.0.md',
  'supabase/migration-v2.1.0.sql', 'supabase/functions/delete-account/index.ts',
  'GUIA-DE-ATUALIZACAO-V2.1.0.md', 'CHECKLIST-PUBLICACAO-V2.1.0.md', 'NOTAS-DE-LANCAMENTO-V2.1.0.md',
  'docs/CLASSES-E-IMAGENS-V2.1.0.md',
  'docs/prompts/Batalha-por-Aethra-Prompts-IA-Perfis-das-Classes-v2.1.0.pdf',
  'docs/prompts/Batalha-por-Aethra-Prompts-IA-Miniaturas-3D-das-Classes-v2.1.0.pdf',
  'tests/v21-onboarding.test.mjs',
  'assets/classes/manifest.json', 'assets/classes/guardiao/profile.jpg', 'assets/classes/guardiao/miniature.png',
  'assets/classes/paladino/profile.jpg', 'assets/classes/paladino/miniature.png',
  'assets/classes/arcanista/profile.jpg', 'assets/classes/arcanista/miniature.png',
  'assets/classes/explorador/profile.jpg', 'assets/classes/explorador/miniature.png',
  'assets/classes/duelista/profile.jpg', 'assets/classes/duelista/miniature.png',
  'assets/classes/oraculo/profile.jpg', 'assets/classes/oraculo/miniature.png',
  'assets/classes/artifice/profile.jpg', 'assets/classes/artifice/miniature.png',
  'assets/classes/druida/profile.jpg', 'assets/classes/druida/miniature.png',
  'GUIA-DE-ATUALIZACAO-V2.1.1.md', 'CHECKLIST-PUBLICACAO-V2.1.1.md',
  'NOTAS-DE-LANCAMENTO-V2.1.1.md', 'docs/INTEGRACAO-MINIATURAS-CLASSES-V2.1.1.md',
  'tests/class-miniatures-v211.test.mjs',
  'supabase/migration-v2.2.0.sql', 'GUIA-DE-ATUALIZACAO-V2.2.0.md', 'CHECKLIST-PUBLICACAO-V2.2.0.md',
  'NOTAS-DE-LANCAMENTO-V2.2.0.md', 'docs/NOVA-EXPERIENCIA-MESTRE-VIRTUAL-V2.2.0.md', 'tests/v22-experience.test.mjs',
  'supabase/migration-v2.3.0.sql', 'GUIA-DE-ATUALIZACAO-V2.3.0.md', 'CHECKLIST-PUBLICACAO-V2.3.0.md',
  'NOTAS-DE-LANCAMENTO-V2.3.0.md', 'docs/ITENS-PROLOGO-DADOS-E-INTERFACE-V2.3.0.md', 'tests/v23-update.test.mjs'
];
for (const file of required) await access(join(root, file));
const app = await readFile(join(root, 'app.js'), 'utf8');
const sql = await readFile(join(root, 'supabase/schema-v1.0.sql'), 'utf8');
const migration = await readFile(join(root, 'supabase/migration-v1.1.0.sql'), 'utf8');
const readme = await readFile(join(root, 'README.md'), 'utf8');
const adventureRules = await readFile(join(root, 'assets/js/adventure-rules.js'), 'utf8');
const html = await readFile(join(root, 'index.html'), 'utf8');
assert.match(app, /save_character_v11/);
assert.match(app, /character_rolls/);
assert.match(app, /data-attribute-change/);
assert.match(app, /data-character-class/);
assert.match(app, /mode: result\.mode/);
assert.match(app, /aethra-dice-3d\.js\?v=2\.3\.0/);
assert.match(app, /bpa_award_xp_v12/);
assert.match(app, /bpa_unlock_ability_v12/);
assert.match(app, /bpa_purchase_item_v12/);
assert.match(app, /bpa_equip_item_v12/);
assert.match(adventureRules, /export function xpForLevel/);
assert.match(sql, /enable row level security/i);
assert.match(sql, /create policy "bpa_members_read_presence"/i);
assert.match(sql, /revoke update on table public\.campaigns from public, anon, authenticated/i);
assert.doesNotMatch(sql, /is_campaign_member\([^)]*,/i);
assert.doesNotMatch(sql, /can_access_bpa_topic\([^)]*,/i);
assert.match(migration, /create or replace function public\.save_character_v11/i);
assert.match(migration, /characters_attributes_budget_v11_check/i);
assert.match(migration, /character_rolls_select_own/i);
assert.match(migration, /character_rolls_insert_own/i);
assert.match(migration, /create or replace function public\.join_campaign/i);
assert.match(migration, /duelista.*artifice/s);
assert.match(readme, /v2\.3\.0/i);
assert.match(readme, /biblioteca de livros/i);
assert.match(readme, /biblioteca de livros/i);
assert.match(html, /v2\.3\.0/);
assert.doesNotMatch(app + sql + migration, /service_role\s*[:=]/i);
const stl = (await readdir(join(root, 'assets/dice'))).filter(file => file.endsWith('.stl'));
assert.equal(stl.length, 4, 'A biblioteca deve conter os quatro modelos STL herdados.');
const progressionSql = await readFile(join(root, 'supabase/migration-v1.2.0.sql'), 'utf8');
const narrativeSql = await readFile(join(root, 'supabase/migration-v1.3.0.sql'), 'utf8');
assert.match(progressionSql, /bpa_award_xp_v12/);
assert.match(progressionSql, /bpa_unlock_ability_v12/);
assert.match(progressionSql, /bpa_purchase_item_v12/);
assert.match(progressionSql, /bpa_equip_item_v12/);
assert.match(progressionSql, /from public\.characters c where c\.id=p_character_id for update/i);
assert.match(progressionSql, /bpa_use_consumable_v12[\s\S]*?character_summary/i);
assert.match(progressionSql, /security definer/i);
assert.match(app, /bpa_v22_start_adventure/);
assert.match(app, /bpa_vote_story_option_v13/);
assert.match(app, /bpa_resolve_story_vote_v13/);
assert.match(app, /bpa_advance_story_scene_v13/);
assert.match(narrativeSql, /create or replace function public\.bpa_start_story_v13/i);
assert.match(narrativeSql, /create or replace function public\.bpa_vote_story_option_v13/i);
assert.match(narrativeSql, /create or replace function public\.bpa_resolve_story_vote_v13/i);
assert.match(narrativeSql, /create or replace function public\.bpa_advance_story_scene_v13/i);
assert.match(await readFile(join(root, 'supabase/migration-v2.2.0.sql'), 'utf8'), /bpa_start_story_v13/);
assert.match(narrativeSql, /security definer/i);
assert.match(narrativeSql, /from public,anon,authenticated/i);
assert.match(narrativeSql, /auto_resolved/);
assert.match(narrativeSql, /roadside_wreck/);
assert.match(narrativeSql, /valdor_approach/);
const explorationSql = await readFile(join(root, 'supabase/migration-v1.4.0.sql'), 'utf8');
assert.match(explorationSql, /bpa_explore_action_v14/);
assert.match(explorationSql, /bpa_npc_private_v14/);
const combatSql = await readFile(join(root, 'supabase/migration-v1.5.0.sql'), 'utf8');
assert.match(combatSql, /bpa_start_combat_v15/);
assert.match(combatSql, /bpa_combat_player_action_v15/);
assert.match(combatSql, /bpa_combat_resolve_enemy_turns_v15/);
assert.match(combatSql, /bpa_claim_combat_rewards_v15/);
assert.match(combatSql, /bpa_campaign_combat_events_v15/);
assert.match(combatSql, /bpa_combat_apply_field_events_v15/);
assert.match(combatSql, /p_action is null or p_action not in/);
for (const profile of ['aggressive','hunter','ambusher','caster','guardian','brute','boss']) {
  assert.ok(combatSql.includes(`'${profile}'`), `Perfil de IA ausente: ${profile}`);
}
assert.match(combatSql, /'participants',v_players,'enemies',v_enemies,'round',v_round/);
assert.match(combatSql, /if v_idx=0 then[\s\S]{0,180}bpa_combat_apply_field_events_v15/);
assert.match(app, /bpa_start_combat_v15/);
assert.match(app, /bpa_combat_player_action_v15/);
assert.match(app, /bpa_get_combat_status_v15/);
const combatCatalog = JSON.parse(await readFile(join(root, 'assets/combat/catalog-v15.json'), 'utf8'));
assert.equal(combatCatalog.monsters.length, 32, 'O catálogo de combate deve conter 32 criaturas.');
assert.equal(combatCatalog.encounters.length, 7, 'O catálogo de combate deve conter 7 encontros.');
for (const item of combatCatalog.monsters) {
  const relative = item.miniature.replace(/^\.\//, '');
  await access(join(root, relative));
  assert.match(combatSql, new RegExp(`\\('${item.key}'`), `O monstro ${item.key} deve existir no seed SQL.`);
}
const mapCatalog = JSON.parse(await readFile(join(root, 'assets/exploration/maps.json'), 'utf8'));
const mapKeys = new Set(mapCatalog.maps.map(item => item.key));
for (const encounter of combatCatalog.encounters) {
  assert.ok(mapKeys.has(encounter.mapKey), `Mapa do encontro ${encounter.key} deve existir.`);
  assert.ok(combatSql.includes(`('${encounter.key}'`), `O encontro ${encounter.key} deve existir no seed SQL.`);
}
const miniCatalog = JSON.parse(await readFile(join(root, 'assets/miniatures/catalogo-miniaturas.json'), 'utf8'));
assert.equal(miniCatalog.classes.length, 9, 'Devem existir 9 miniaturas de classes.');
assert.equal(miniCatalog.monsters_png.length, 32, 'Devem existir 32 miniaturas PNG de monstros.');
assert.equal(miniCatalog.npcs.length, 12, 'Devem existir miniaturas/tokens para os 12 NPCs.');
const classArtManifest = JSON.parse(await readFile(join(root, 'assets/classes/manifest.json'), 'utf8'));
assert.equal(classArtManifest.class_count, 8);
assert.equal(classArtManifest.image_count, 16);
assert.equal(classArtManifest.compatible_app_version, '2.1.1+');
assert.equal(miniCatalog.class_art_v211.length, 8);
assert.match(app, /assets\/classes\/\$\{item\.id\}\/miniature\.png/);
assert.match(app, /combat-player-miniature/);
assert.doesNotMatch(app, /settings-class-art-use-custom|data-class-art-upload|Imagens personalizadas das classes/);
assert.match(app, /CLASS_ART_DEFAULTS/);
console.log(`OK: ${required.length} arquivos obrigatórios, ${stl.length} modelos STL, 32 criaturas, 7 encontros e módulos v1.2 a v1.5 presentes.`);

const npcSql = await readFile(join(root, 'supabase/migration-v1.6.0.sql'), 'utf8');
const npcDialogue = JSON.parse(await readFile(join(root, 'assets/npcs/dialogos-v16.json'), 'utf8'));
assert.match(app, /bpa_choose_npc_dialogue_v16/);
assert.match(app, /npc-choice/);
assert.match(app, /buildNpcJournal/);
assert.match(npcSql, /bpa_choose_npc_dialogue_v16/);
assert.equal(npcDialogue.npcs.length, 12);
assert.equal(npcDialogue.npcs.reduce((sum, npc) => sum + npc.options.length, 0), 48);
console.log('OK: diálogos v1.6.0, 12 NPCs e 48 opções conferidos.');

const economySql = await readFile(join(root, 'supabase/migration-v1.7.0.sql'), 'utf8');
const economyRules = await readFile(join(root, 'assets/js/economy-rules.js'), 'utf8');
const economyCatalog = JSON.parse(await readFile(join(root, 'assets/economy/shops-v17.json'), 'utf8'));
assert.match(economySql, /bpa_purchase_from_shop_v17/);
assert.match(economySql, /bpa_sell_to_shop_v17/);
assert.match(economySql, /bpa_forge_craft_v17/);
assert.match(economySql, /bpa_upgrade_equipment_v17/);
assert.match(economyRules, /getEquipmentUpgradePlan/);
assert.equal(economyCatalog.shops.length, 5);
assert.match(app, /data-action=\"visit-shop\"/);
assert.match(app, /data-form=\"shop-purchase\"/);
console.log('OK: comércio v1.7.0, cinco lojas, estoque, forja, receitas e aprimoramentos conferidos.');

const questSql = await readFile(join(root, 'supabase/migration-v1.8.0.sql'), 'utf8');
assert.match(app, /bpa_v18_get_quest_status/);
assert.match(app, /bpa_v18_claim_quest_rewards/);
assert.match(questSql, /bpa_v18_award_campaign_xp/);
assert.match(questSql, /character_level_milestone_claims_v18/);
console.log('OK: missões v1.8.0, XP específico da campanha, recompensas idempotentes e marcos de nível conferidos.');

const sessionSql = await readFile(join(root, 'supabase/migration-v1.9.0.sql'), 'utf8');
const backupSql = await readFile(join(root, 'supabase/migration-v2.0.0.sql'), 'utf8');
for (const fn of ['bpa_v19_get_session_status','bpa_v19_start_session','bpa_v19_control_session','bpa_v19_set_ready']) assert.match(sessionSql,new RegExp(`create or replace function public\\.${fn}`));
for (const fn of ['bpa_v20_create_backup','bpa_v20_list_backups','bpa_v20_export_backup','bpa_v20_restore_backup','bpa_v20_import_backup','bpa_v20_get_campaign_overview','bpa_v20_complete_campaign','bpa_v20_reopen_campaign']) assert.match(backupSql,new RegExp(`create or replace function public\\.${fn}`));
for (const field of ["'campaign'","'exploration'","'combat'","'quests'","'quest_rewards'","'story_votes'","'current_session'","'characters'","'inventory'","'abilities'","'milestones'"]) assert.ok(backupSql.includes(field),field);
assert.match(app,/renderCampaignControlPanel/); assert.match(app,/campaign-create-backup/); assert.match(app,/campaign-restore-backup/); assert.match(app,/backup-import-file/);
assert.match(backupSql,/snapshot->>'campaign_id'\)::uuid is distinct from p_campaign_id/);
assert.match(backupSql,/v_new_session/); assert.match(backupSql,/jsonb_typeof\(p_snapshot->'campaign'\)/);
console.log('OK: Central da Campanha v2.0.0, snapshots, exportação, importação e restauração conferidos.');
const v22Sql = await readFile(join(root, 'supabase/migration-v2.2.0.sql'), 'utf8');
for (const fn of ['bpa_v22_assign_lobby_character','bpa_v22_delete_lobby_character','bpa_v22_start_adventure','bpa_v22_ack_story_segment','bpa_v22_record_tiebreak_roll','bpa_v22_create_map_proposal','bpa_v22_vote_map_proposal','bpa_v22_request_combat_help','bpa_v22_respond_combat_help','bpa_v22_respond_combat_help_full','bpa_v22_create_prompt','bpa_v22_get_prompts']) assert.ok(v22Sql.includes('create or replace function public.' + fn), 'RPC v2.2 ausente: ' + fn);
for (const action of ['start-story','story-segment-ack','story-tiebreak-roll','map-proposal-vote','combat-help','prompt-roll-open']) assert.ok(app.includes("'" + action + "'"), 'Ação v2.2 ausente: ' + action);
assert.match(app,/renderLanding\(\)/); assert.match(app,/renderLibrary\(\)/); assert.match(app,/Central da Sessão/); assert.match(app,/Central da Companhia/);
console.log('OK: nova experiência v2.2.0, narrativa segmentada, desempate D20, mapa contextual e solicitações do Mestre conferidos.');
