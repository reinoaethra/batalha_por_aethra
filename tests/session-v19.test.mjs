import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const sql=await readFile(new URL('../supabase/migration-v1.9.0.sql',import.meta.url),'utf8');
const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
test('v1.9 cria as três tabelas de sessão com RLS e realtime',()=>{
 for(const n of ['bpa_campaign_sessions_v19','bpa_campaign_session_members_v19','bpa_campaign_session_events_v19']){
  assert.match(sql,new RegExp(`create table if not exists public\\.${n}`));
  assert.match(sql,new RegExp(`alter table public\\.${n} enable row level security`));
  assert.match(sql,new RegExp(`alter publication supabase_realtime add table public\\.${n}`));
 }
});
test('v1.9 publica funções de prontidão, controle e notas com grants autenticados',()=>{
 for(const f of ['bpa_v19_get_session_status','bpa_v19_start_session','bpa_v19_control_session','bpa_v19_set_ready','bpa_v19_add_session_note']){
  assert.match(sql,new RegExp(`create or replace function public\\.${f}`));
  assert.match(sql,new RegExp(`grant execute on function public\\.${f}`));
 }
});
test('app usa Central da Sessão, prontidão e nota do Mestre',()=>{
 for(const s of ['renderSessionPanel','session-ready','session-note','bpa_v19_get_session_status','bpa_v19_set_ready','bpa_v19_control_session']) assert.ok(app.includes(s),s);
});
test('notas privadas são filtradas no RPC e protegidas por RLS',()=>{
 assert.match(sql,/e\.visibility='public' or coalesce\(v_host,false\)/);
 assert.match(sql,/visibility='public' or exists\(select 1 from public\.campaigns/);
});
