-- BATALHA POR AETHRA · MIGRAÇÃO INCREMENTAL v2.0.0
-- Continuidade integral da campanha, snapshots, exportação, restauração e encerramento.
-- Pré-requisito: banco atualizado até v1.9.0 (incluindo a migração v1.9.0).
-- Execute uma única vez no banco exclusivo Batalha por Aethra.

create extension if not exists pgcrypto;

create table if not exists public.bpa_campaign_backups_v20 (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  label text not null default 'Salvamento manual' check (char_length(label) between 1 and 100),
  snapshot_version integer not null default 1 check (snapshot_version=1),
  snapshot jsonb not null check (jsonb_typeof(snapshot)='object'),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  byte_size integer not null default 0 check (byte_size between 1 and 8388608)
);
create index if not exists bpa_campaign_backups_recent_v20
  on public.bpa_campaign_backups_v20(campaign_id,created_at desc);

alter table public.bpa_campaign_backups_v20 enable row level security;
drop policy if exists bpa_campaign_backups_host_read_v20 on public.bpa_campaign_backups_v20;
create policy bpa_campaign_backups_host_read_v20 on public.bpa_campaign_backups_v20
  for select to authenticated using (exists(select 1 from public.campaigns c where c.id=campaign_id and c.created_by=auth.uid()));
revoke all on public.bpa_campaign_backups_v20 from public,anon,authenticated;
grant select on public.bpa_campaign_backups_v20 to authenticated;

create or replace function public.bpa_v20_build_snapshot(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_snapshot jsonb;
begin
  if auth.uid() is null or not exists(select 1 from public.campaigns c where c.id=p_campaign_id and c.created_by=auth.uid()) then
    raise exception 'Somente o anfitrião pode criar ou exportar cópias de segurança.';
  end if;
  select jsonb_build_object(
    'snapshot_version',1,
    'application','Batalha por Aethra',
    'campaign_id',p_campaign_id,
    'saved_at',now(),
    'campaign',(select to_jsonb(c) from public.campaigns c where c.id=p_campaign_id),
    'members',(select coalesce(jsonb_agg(to_jsonb(cm) order by cm.joined_at),'[]'::jsonb) from public.campaign_members cm where cm.campaign_id=p_campaign_id),
    'story_votes',(select coalesce(jsonb_agg(to_jsonb(v) order by v.created_at),'[]'::jsonb) from public.bpa_story_votes_v13 v where v.campaign_id=p_campaign_id),
    'exploration',(select to_jsonb(e) from public.bpa_campaign_exploration_v14 e where e.campaign_id=p_campaign_id),
    'combat',(select to_jsonb(b) from public.bpa_campaign_combats_v15 b where b.campaign_id=p_campaign_id),
    'quests',(select coalesce(jsonb_agg(to_jsonb(q) order by q.quest_key),'[]'::jsonb) from public.bpa_campaign_quests_v18 q where q.campaign_id=p_campaign_id),
    'quest_rewards',(select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at),'[]'::jsonb) from public.bpa_campaign_quest_rewards_v18 r where r.campaign_id=p_campaign_id),
    'current_session',(select to_jsonb(s) from public.bpa_campaign_sessions_v19 s where s.campaign_id=p_campaign_id order by s.session_no desc limit 1),
    'characters',(
      select coalesce(jsonb_agg(jsonb_build_object(
        'character',to_jsonb(ch),
        'progression',(select to_jsonb(pr) from public.character_progression_v12 pr where pr.character_id=ch.id),
        'inventory',(select coalesce(jsonb_agg(to_jsonb(i) order by i.acquired_at,i.item_key),'[]'::jsonb) from public.character_item_inventory_v12 i where i.character_id=ch.id),
        'abilities',(select coalesce(jsonb_agg(to_jsonb(a) order by a.ability_key),'[]'::jsonb) from public.character_ability_unlocks_v12 a where a.character_id=ch.id),
        'milestones',(select coalesce(jsonb_agg(to_jsonb(m) order by m.level_required),'[]'::jsonb) from public.character_level_milestone_claims_v18 m where m.character_id=ch.id)
      ) order by ch.name),'[]'::jsonb)
      from public.campaign_members cm join public.characters ch on ch.id=cm.character_id
      where cm.campaign_id=p_campaign_id
    )
  ) into v_snapshot;
  return v_snapshot;
end; $$;

create or replace function public.bpa_v20_create_backup(p_campaign_id uuid,p_label text default 'Salvamento manual')
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_snapshot jsonb; v_id uuid; v_size integer; v_label text;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  v_label:=coalesce(nullif(trim(p_label),''),'Salvamento manual');
  if char_length(v_label)>100 then raise exception 'O nome do salvamento deve ter até 100 caracteres.'; end if;
  v_snapshot:=public.bpa_v20_build_snapshot(p_campaign_id);
  v_size:=pg_column_size(v_snapshot);
  if v_size>8388608 then raise exception 'A cópia ultrapassa o limite de 8 MB. Exporte os dados e histórico em partes.'; end if;
  insert into public.bpa_campaign_backups_v20(campaign_id,label,snapshot,created_by,byte_size)
  values(p_campaign_id,v_label,v_snapshot,auth.uid(),greatest(v_size,1)) returning id into v_id;
  -- Retenção: mantém os 30 backups mais recentes da campanha.
  delete from public.bpa_campaign_backups_v20 b
  where b.campaign_id=p_campaign_id and b.id in (
    select id from public.bpa_campaign_backups_v20 where campaign_id=p_campaign_id
    order by created_at desc offset 30
  );
  return jsonb_build_object('id',v_id,'label',v_label,'created_at',now(),'byte_size',v_size,'snapshot',v_snapshot);
end; $$;

create or replace function public.bpa_v20_list_backups(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_rows jsonb;
begin
  if auth.uid() is null or not exists(select 1 from public.campaigns c where c.id=p_campaign_id and c.created_by=auth.uid()) then
    raise exception 'Somente o anfitrião pode consultar os salvamentos.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'label',b.label,'snapshot_version',b.snapshot_version,'created_at',b.created_at,'byte_size',b.byte_size) order by b.created_at desc),'[]'::jsonb)
    into v_rows from (select * from public.bpa_campaign_backups_v20 where campaign_id=p_campaign_id order by created_at desc limit 30) b;
  return v_rows;
end; $$;

create or replace function public.bpa_v20_export_backup(p_campaign_id uuid,p_backup_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_snapshot jsonb;
begin
  if auth.uid() is null or not exists(select 1 from public.campaigns c where c.id=p_campaign_id and c.created_by=auth.uid()) then raise exception 'Somente o anfitrião pode exportar salvamentos.'; end if;
  select snapshot into v_snapshot from public.bpa_campaign_backups_v20 where id=p_backup_id and campaign_id=p_campaign_id;
  if not found then raise exception 'Salvamento não encontrado nesta campanha.'; end if;
  return v_snapshot;
end; $$;

create or replace function public.bpa_v20_apply_snapshot(p_campaign_id uuid,p_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_campaign public.campaigns%rowtype;
  v_item jsonb;
  v_character jsonb;
  v_progress jsonb;
  v_inventory public.character_item_inventory_v12%rowtype;
  v_ability public.character_ability_unlocks_v12%rowtype;
  v_milestone public.character_level_milestone_claims_v18%rowtype;
  v_quest public.bpa_campaign_quests_v18%rowtype;
  v_reward public.bpa_campaign_quest_rewards_v18%rowtype;
  v_exp public.bpa_campaign_exploration_v14%rowtype;
  v_combat public.bpa_campaign_combats_v15%rowtype;
  v_campaign_state jsonb;
  v_saved_session public.bpa_campaign_sessions_v19%rowtype;
  v_new_session public.bpa_campaign_sessions_v19%rowtype;
  v_status text;
  v_restored_chars integer:=0;
  v_restored_quests integer:=0;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode restaurar uma campanha.'; end if;
  if jsonb_typeof(p_snapshot)<>'object' or coalesce((p_snapshot->>'snapshot_version')::integer,0)<>1 then raise exception 'Formato de salvamento não reconhecido.'; end if;
  if nullif(p_snapshot->>'campaign_id','') is null then raise exception 'O salvamento não informa a campanha de origem.'; end if;
  if (p_snapshot->>'campaign_id')::uuid is distinct from p_campaign_id then raise exception 'Este arquivo pertence a outra campanha. A restauração só é permitida na campanha original.'; end if;
  if jsonb_typeof(p_snapshot->'campaign')<>'object' or (p_snapshot#>>'{campaign,id}')::uuid is distinct from p_campaign_id then raise exception 'O salvamento não contém o registro correto da campanha.'; end if;
  if jsonb_typeof(coalesce(p_snapshot->'characters','[]'::jsonb))<>'array'
     or jsonb_typeof(coalesce(p_snapshot->'quests','[]'::jsonb))<>'array'
     or jsonb_typeof(coalesce(p_snapshot->'quest_rewards','[]'::jsonb))<>'array'
     or jsonb_typeof(coalesce(p_snapshot->'story_votes','[]'::jsonb))<>'array' then
    raise exception 'O salvamento possui uma estrutura de listas inválida.';
  end if;
  if pg_column_size(p_snapshot)>8388608 then raise exception 'Arquivo de salvamento excede o limite de 8 MB.'; end if;

  v_campaign_state:=coalesce(p_snapshot#>'{campaign,game_state}','{}'::jsonb);
  -- A restauração sempre deixa a campanha pausada para o anfitrião conferir o estado antes de retomá-la.
  update public.campaigns set game_state=v_campaign_state||jsonb_build_object('phase','session_paused','restored_at',now()),status='paused',revision=revision+1,updated_at=now()
  where id=p_campaign_id;

  if p_snapshot->'exploration' is not null and p_snapshot->'exploration'<>'null'::jsonb then
    if jsonb_typeof(p_snapshot->'exploration')<>'object' then raise exception 'Estado de exploração inválido no salvamento.'; end if;
    v_exp:=jsonb_populate_record(null::public.bpa_campaign_exploration_v14,p_snapshot->'exploration');
    insert into public.bpa_campaign_exploration_v14(campaign_id,active_map_key,state,updated_at)
    values(p_campaign_id,v_exp.active_map_key,coalesce(v_exp.state,'{}'::jsonb),now())
    on conflict(campaign_id) do update set active_map_key=excluded.active_map_key,state=excluded.state,updated_at=now();
  else
    delete from public.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id;
  end if;

  if p_snapshot->'combat' is not null and p_snapshot->'combat'<>'null'::jsonb then
    if jsonb_typeof(p_snapshot->'combat')<>'object' then raise exception 'Estado de combate inválido no salvamento.'; end if;
    v_combat:=jsonb_populate_record(null::public.bpa_campaign_combats_v15,p_snapshot->'combat');
    insert into public.bpa_campaign_combats_v15(campaign_id,encounter_key,status,state,started_by,started_at,updated_at,ended_at)
    values(p_campaign_id,v_combat.encounter_key,v_combat.status,v_combat.state,v_combat.started_by,v_combat.started_at,now(),v_combat.ended_at)
    on conflict(campaign_id) do update set encounter_key=excluded.encounter_key,status=excluded.status,state=excluded.state,started_by=excluded.started_by,started_at=excluded.started_at,updated_at=now(),ended_at=excluded.ended_at;
  else
    delete from public.bpa_campaign_combats_v15 where campaign_id=p_campaign_id;
  end if;

  delete from public.bpa_campaign_quests_v18 where campaign_id=p_campaign_id;
  for v_item in select value from jsonb_array_elements(coalesce(p_snapshot->'quests','[]'::jsonb)) loop
    v_quest:=jsonb_populate_record(null::public.bpa_campaign_quests_v18,v_item);
    if v_quest.quest_key is not null then
      insert into public.bpa_campaign_quests_v18(campaign_id,quest_key,status,progress_count,accepted_by,accepted_at,completed_at,claimed_at,updated_at)
      values(p_campaign_id,v_quest.quest_key,v_quest.status,v_quest.progress_count,v_quest.accepted_by,v_quest.accepted_at,v_quest.completed_at,v_quest.claimed_at,now());
      v_restored_quests:=v_restored_quests+1;
    end if;
  end loop;

  delete from public.bpa_campaign_quest_rewards_v18 where campaign_id=p_campaign_id;
  for v_item in select value from jsonb_array_elements(coalesce(p_snapshot->'quest_rewards','[]'::jsonb)) loop
    v_reward:=jsonb_populate_record(null::public.bpa_campaign_quest_rewards_v18,v_item);
    if v_reward.quest_key is not null then
      insert into public.bpa_campaign_quest_rewards_v18(id,campaign_id,quest_key,character_id,owner_id,xp_amount,gold_amount,reward_item_key,reward_item_quantity,created_at)
      values(coalesce(v_reward.id,gen_random_uuid()),p_campaign_id,v_reward.quest_key,v_reward.character_id,v_reward.owner_id,v_reward.xp_amount,v_reward.gold_amount,v_reward.reward_item_key,v_reward.reward_item_quantity,coalesce(v_reward.created_at,now()));
    end if;
  end loop;

  -- Restaura votos pendentes; os diários de eventos são append-only e permanecem como trilha de auditoria.
  delete from public.bpa_story_votes_v13 where campaign_id=p_campaign_id;
  for v_item in select value from jsonb_array_elements(coalesce(p_snapshot->'story_votes','[]'::jsonb)) loop
    insert into public.bpa_story_votes_v13(campaign_id,chapter_key,node_key,vote_round,voter_id,option_key,created_at)
    values(p_campaign_id,v_item->>'chapter_key',v_item->>'node_key',coalesce((v_item->>'vote_round')::integer,1),(v_item->>'voter_id')::uuid,v_item->>'option_key',coalesce((v_item->>'created_at')::timestamptz,now()))
    on conflict(campaign_id,node_key,vote_round,voter_id) do update set option_key=excluded.option_key,created_at=excluded.created_at;
  end loop;

  for v_item in select value from jsonb_array_elements(coalesce(p_snapshot->'characters','[]'::jsonb)) loop
    v_character:=coalesce(v_item->'character','{}'::jsonb);
    v_progress:=coalesce(v_item->'progression','{}'::jsonb);
    if nullif(v_character->>'id','') is not null and exists(
      select 1 from public.campaign_members cm join public.characters ch on ch.id=cm.character_id
      where cm.campaign_id=p_campaign_id and cm.character_id=(v_character->>'id')::uuid and ch.owner_id=(v_character->>'owner_id')::uuid
    ) then
      update public.characters set
        name=v_character->>'name',class_key=v_character->>'class_key',ancestry_key=coalesce(v_character->>'ancestry_key','humano'),
        origin=coalesce(v_character->>'origin',''),background=coalesce(v_character->>'background',''),level=greatest(1,least(50,coalesce((v_character->>'level')::integer,1))),
        portrait=coalesce(v_character->>'portrait','assets/portraits/hero-navigator.webp'),attributes=coalesce(v_character->'attributes','{}'::jsonb),
        derived_stats=coalesce(v_character->'derived_stats','{}'::jsonb),updated_at=now()
      where id=(v_character->>'id')::uuid and owner_id=(v_character->>'owner_id')::uuid;
      update public.character_progression_v12 set
        xp_total=greatest(0,least(122500,coalesce((v_progress->>'xp_total')::integer,0))),
        gold=greatest(0,least(999999,coalesce((v_progress->>'gold')::integer,0))),
        hp_current=greatest(0,coalesce((v_progress->>'hp_current')::integer,0)),
        resource_current=greatest(0,coalesce((v_progress->>'resource_current')::integer,0)),
        talent_points=greatest(0,least(1000,coalesce((v_progress->>'talent_points')::integer,0))),updated_at=now()
      where character_id=(v_character->>'id')::uuid and owner_id=(v_character->>'owner_id')::uuid;

      delete from public.character_item_inventory_v12 where character_id=(v_character->>'id')::uuid;
      for v_inventory in select (jsonb_populate_record(null::public.character_item_inventory_v12,value)).* from jsonb_array_elements(coalesce(v_item->'inventory','[]'::jsonb)) as t(value) loop
        insert into public.character_item_inventory_v12(id,character_id,owner_id,item_key,slot_key,quantity,is_equipped,upgrade_level,acquired_at)
        values(coalesce(v_inventory.id,gen_random_uuid()),(v_character->>'id')::uuid,(v_character->>'owner_id')::uuid,v_inventory.item_key,v_inventory.slot_key,greatest(1,least(99,v_inventory.quantity)),v_inventory.is_equipped,greatest(0,least(5,coalesce(v_inventory.upgrade_level,0))),coalesce(v_inventory.acquired_at,now()));
      end loop;

      delete from public.character_ability_unlocks_v12 where character_id=(v_character->>'id')::uuid;
      for v_ability in select (jsonb_populate_record(null::public.character_ability_unlocks_v12,value)).* from jsonb_array_elements(coalesce(v_item->'abilities','[]'::jsonb)) as t(value) loop
        insert into public.character_ability_unlocks_v12(character_id,owner_id,ability_key,unlocked_at)
        values((v_character->>'id')::uuid,(v_character->>'owner_id')::uuid,v_ability.ability_key,coalesce(v_ability.unlocked_at,now())) on conflict(character_id,ability_key) do nothing;
      end loop;

      delete from public.character_level_milestone_claims_v18 where character_id=(v_character->>'id')::uuid;
      for v_milestone in select (jsonb_populate_record(null::public.character_level_milestone_claims_v18,value)).* from jsonb_array_elements(coalesce(v_item->'milestones','[]'::jsonb)) as t(value) loop
        insert into public.character_level_milestone_claims_v18(character_id,owner_id,level_required,gold_received,reward_item_key,reward_item_quantity,claimed_at)
        values((v_character->>'id')::uuid,(v_character->>'owner_id')::uuid,v_milestone.level_required,v_milestone.gold_received,v_milestone.reward_item_key,v_milestone.reward_item_quantity,coalesce(v_milestone.claimed_at,now())) on conflict(character_id,level_required) do nothing;
      end loop;

      update public.campaign_members set character_summary=coalesce(character_summary,'{}'::jsonb)||jsonb_build_object('name',v_character->>'name','level',greatest(1,least(50,coalesce((v_character->>'level')::integer,1))),'class_key',v_character->>'class_key','portrait',v_character->>'portrait','derived_stats',v_character->'derived_stats')
      where campaign_id=p_campaign_id and character_id=(v_character->>'id')::uuid;
      v_restored_chars:=v_restored_chars+1;
    end if;
  end loop;

  -- Mantém o histórico de sessões/events. Se o snapshot foi salvo durante uma sessão aberta,
  -- fecha sessões abertas posteriores e cria uma continuação pausada com o título/resumo do ponto salvo.
  if p_snapshot->'current_session' is not null and p_snapshot->'current_session'<>'null'::jsonb then
    if jsonb_typeof(p_snapshot->'current_session')<>'object' then raise exception 'Dados da sessão inválidos no salvamento.'; end if;
    v_saved_session:=jsonb_populate_record(null::public.bpa_campaign_sessions_v19,p_snapshot->'current_session');
    if v_saved_session.campaign_id is distinct from p_campaign_id or v_saved_session.id is null then raise exception 'A sessão do salvamento não pertence a esta campanha.'; end if;
  end if;

  update public.bpa_campaign_sessions_v19 set status='completed',ended_at=coalesce(ended_at,now()),
    summary=left(coalesce(summary,'')||case when coalesce(summary,'')='' then '' else E'\n' end||'Encerrada durante restauração de um ponto anterior.',4000),updated_at=now()
  where campaign_id=p_campaign_id and status in ('active','paused');
  update public.bpa_campaign_session_members_v19 set ready=false,ready_at=null,updated_at=now()
  where campaign_id=p_campaign_id;

  if v_saved_session.id is not null and v_saved_session.status in ('active','paused') then
    insert into public.bpa_campaign_sessions_v19(campaign_id,session_no,title,status,opened_by,opened_at,paused_at,summary)
    select p_campaign_id,coalesce(max(session_no),0)+1,
      left(coalesce(nullif(v_saved_session.title,''),'Sessão restaurada')||' (continuação restaurada)',100),
      'paused',v_saved_session.opened_by,coalesce(v_saved_session.opened_at,now()),now(),
      left('Continuação restaurada do salvamento de '||coalesce(v_saved_session.title,'Sessão de Aethra')||'. '||coalesce(v_saved_session.summary,''),4000)
    from public.bpa_campaign_sessions_v19 where campaign_id=p_campaign_id
    returning * into v_new_session;

    insert into public.bpa_campaign_session_members_v19(session_id,campaign_id,user_id,character_id,present,ready)
    select v_new_session.id,p_campaign_id,cm.user_id,cm.character_id,true,false
    from public.campaign_members cm where cm.campaign_id=p_campaign_id
    on conflict(session_id,user_id) do update set present=true,ready=false,ready_at=null,updated_at=now();

    insert into public.bpa_campaign_session_events_v19(campaign_id,session_id,actor_id,event_type,visibility,payload)
    values(p_campaign_id,v_new_session.id,auth.uid(),'session_paused','public',jsonb_build_object('restored_from_session',v_saved_session.id,'reason','Continuação criada pela restauração de um salvamento.'));
  end if;

  -- Os logs append-only de XP e eventos continuam preservados como trilha histórica.
  return jsonb_build_object('ok',true,'campaign_id',p_campaign_id,'restored_characters',v_restored_chars,'restored_quests',v_restored_quests,'campaign_status','paused','restored_session',v_new_session.id,'message','Cópia restaurada. A campanha foi pausada para conferência; os históricos de auditoria foram preservados.');
end; $$;

create or replace function public.bpa_v20_restore_backup(p_campaign_id uuid,p_backup_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_snapshot jsonb;
begin
  if auth.uid() is null or not exists(select 1 from public.campaigns c where c.id=p_campaign_id and c.created_by=auth.uid()) then raise exception 'Somente o anfitrião pode restaurar salvamentos.'; end if;
  select snapshot into v_snapshot from public.bpa_campaign_backups_v20 where id=p_backup_id and campaign_id=p_campaign_id;
  if not found then raise exception 'Salvamento não encontrado nesta campanha.'; end if;
  return public.bpa_v20_apply_snapshot(p_campaign_id,v_snapshot);
end; $$;

create or replace function public.bpa_v20_import_backup(p_campaign_id uuid,p_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null or not exists(select 1 from public.campaigns c where c.id=p_campaign_id and c.created_by=auth.uid()) then raise exception 'Somente o anfitrião pode importar salvamentos.'; end if;
  return public.bpa_v20_apply_snapshot(p_campaign_id,p_snapshot);
end; $$;

create or replace function public.bpa_v20_get_campaign_overview(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_host boolean; v_backup jsonb; v_map text; v_combat text; v_session jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito aos integrantes da companhia.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  select (v_campaign.created_by=auth.uid()) into v_host;
  select jsonb_build_object('label',b.label,'created_at',b.created_at,'byte_size',b.byte_size) into v_backup
    from public.bpa_campaign_backups_v20 b where b.campaign_id=p_campaign_id order by b.created_at desc limit 1;
  select active_map_key into v_map from public.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id;
  select status into v_combat from public.bpa_campaign_combats_v15 where campaign_id=p_campaign_id;
  select to_jsonb(s) into v_session from public.bpa_campaign_sessions_v19 s where s.campaign_id=p_campaign_id order by s.session_no desc limit 1;
  return jsonb_build_object(
    'campaign_id',p_campaign_id,'title',v_campaign.title,'status',v_campaign.status,'revision',v_campaign.revision,
    'member_count',(select count(*) from public.campaign_members where campaign_id=p_campaign_id),
    'story_started',(v_campaign.game_state ? 'narrative'),
    'active_map_key',v_map,'combat_status',coalesce(v_combat,'none'),
    'active_quests',(select count(*) from public.bpa_campaign_quests_v18 where campaign_id=p_campaign_id and status='active'),
    'completed_quests',(select count(*) from public.bpa_campaign_quests_v18 where campaign_id=p_campaign_id and status in ('completed','claimed')),
    'session_count',(select count(*) from public.bpa_campaign_sessions_v19 where campaign_id=p_campaign_id),
    'current_session',v_session,'latest_backup',case when coalesce(v_host,false) then v_backup else null end,
    'backup_tools_available',coalesce(v_host,false)
  );
end; $$;

create or replace function public.bpa_v20_complete_campaign(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode concluir a campanha.'; end if;
  if exists(select 1 from public.bpa_campaign_combats_v15 where campaign_id=p_campaign_id and status='active') then raise exception 'Finalize ou encerre o combate antes de concluir a campanha.'; end if;
  if exists(select 1 from public.bpa_campaign_sessions_v19 where campaign_id=p_campaign_id and status='active') then raise exception 'Encerre ou pause a sessão antes de concluir a campanha.'; end if;
  update public.campaigns set status='completed',game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('phase','campaign_completed','completed_at',now()),revision=revision+1,updated_at=now() where id=p_campaign_id;
  return jsonb_build_object('ok',true,'status','completed','campaign_id',p_campaign_id);
end; $$;

create or replace function public.bpa_v20_reopen_campaign(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null or not exists(select 1 from public.campaigns where id=p_campaign_id and created_by=auth.uid()) then raise exception 'Somente o anfitrião pode reabrir a campanha.'; end if;
  update public.campaigns set status='paused',game_state=jsonb_set(coalesce(game_state,'{}'::jsonb),'{phase}','"session_paused"'::jsonb,true)||jsonb_build_object('reopened_at',now()),revision=revision+1,updated_at=now() where id=p_campaign_id;
  return jsonb_build_object('ok',true,'status','paused','campaign_id',p_campaign_id);
end; $$;

revoke all on function public.bpa_v20_build_snapshot(uuid) from public,anon,authenticated;
revoke all on function public.bpa_v20_apply_snapshot(uuid,jsonb) from public,anon,authenticated;
revoke all on function public.bpa_v20_create_backup(uuid,text) from public,anon;
revoke all on function public.bpa_v20_list_backups(uuid) from public,anon;
revoke all on function public.bpa_v20_export_backup(uuid,uuid) from public,anon;
revoke all on function public.bpa_v20_restore_backup(uuid,uuid) from public,anon;
revoke all on function public.bpa_v20_import_backup(uuid,jsonb) from public,anon;
revoke all on function public.bpa_v20_get_campaign_overview(uuid) from public,anon;
revoke all on function public.bpa_v20_complete_campaign(uuid) from public,anon;
revoke all on function public.bpa_v20_reopen_campaign(uuid) from public,anon;
grant execute on function public.bpa_v20_create_backup(uuid,text) to authenticated;
grant execute on function public.bpa_v20_list_backups(uuid) to authenticated;
grant execute on function public.bpa_v20_export_backup(uuid,uuid) to authenticated;
grant execute on function public.bpa_v20_restore_backup(uuid,uuid) to authenticated;
grant execute on function public.bpa_v20_import_backup(uuid,jsonb) to authenticated;
grant execute on function public.bpa_v20_get_campaign_overview(uuid) to authenticated;
grant execute on function public.bpa_v20_complete_campaign(uuid) to authenticated;
grant execute on function public.bpa_v20_reopen_campaign(uuid) to authenticated;

alter table public.bpa_campaign_backups_v20 replica identity full;
do $$ begin
  begin alter publication supabase_realtime add table public.bpa_campaign_backups_v20; exception when duplicate_object then null; end;
exception when undefined_object then
  raise notice 'Publicação supabase_realtime não encontrada; habilite bpa_campaign_backups_v20 manualmente se desejar notificações de salvamento.';
end $$;

comment on table public.bpa_campaign_backups_v20 is 'Snapshots completos e versionados da campanha Batalha por Aethra; acesso exclusivo ao anfitrião.';
