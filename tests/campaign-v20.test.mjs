import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const sql=await readFile(new URL('../supabase/migration-v2.0.0.sql',import.meta.url),'utf8');
const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
test('v2.0 cria snapshot privado e indexado por campanha',()=>{
 assert.match(sql,/create table if not exists public\.bpa_campaign_backups_v20/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/bpa_campaign_backups_host_read_v20/);
});
test('v2.0 tem criar/listar/exportar/restaurar/importar backups',()=>{
 for(const f of ['bpa_v20_create_backup','bpa_v20_list_backups','bpa_v20_export_backup','bpa_v20_restore_backup','bpa_v20_import_backup']) assert.match(sql,new RegExp(`create or replace function public\\.${f}`));
});
test('snapshot cobre campanha, exploração, combate, missões e dados pessoais da companhia',()=>{
 for(const field of ["'campaign'","'exploration'","'combat'","'quests'","'quest_rewards'","'story_votes'","'characters'","'inventory'","'abilities'","'milestones'"]) assert.ok(sql.includes(field),field);
});
test('restauração exige campanha original e proprietário atual do personagem',()=>{
 assert.match(sql,/snapshot->>'campaign_id'\)::uuid is distinct from p_campaign_id/);
 assert.match(sql,/ch\.owner_id=\(v_character->>'owner_id'\)::uuid/);
});
test('aplicação oferece central de campanha, exportação e importação JSON',()=>{
 for(const s of ['renderCampaignControlPanel','campaign-create-backup','campaign-backups','campaign-restore-backup','backup-import-file','importCampaignBackup','downloadCampaignJson','bpa_v20_import_backup']) assert.ok(app.includes(s),s);
});
test('campanha só conclui sem combate/sessão ativa e pode ser reaberta',()=>{
 assert.match(sql,/bpa_v20_complete_campaign/); assert.match(sql,/bpa_v20_reopen_campaign/);
 assert.match(sql,/Finalize ou encerre o combate/); assert.match(sql,/Encerre ou pause a sessão/);
});
test('botões de exportar e restaurar da janela de backups estão ligados ao tratamento de ações modal',()=>{
 assert.ok(app.includes("'campaign-export-backup'")); assert.ok(app.includes("'campaign-restore-backup'"));
});
test('restauração valida a estrutura do snapshot, limpa exploração ausente e cria continuação pausada',()=>{
 assert.match(sql,/jsonb_typeof\(coalesce\(p_snapshot->'characters'/);
 assert.match(sql,/delete from public\.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id/);
 assert.match(sql,/continuação restaurada/i);
 assert.match(sql,/status='paused'/);
});
