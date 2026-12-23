-- BATALHA POR AETHRA · MIGRAÇÃO v2.2.0
-- Nova experiência: sala da companhia, narrativa em segmentos, desempate D20
-- sequencial, propostas de interação no mapa e bloqueio de fichas após o início.
-- Executar UMA vez depois de migration-v2.1.0.sql e dos assets da v2.1.1.
-- Aplicar somente no projeto Supabase de Batalha por Aethra.

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. O início da campanha abre a sessão, mas NÃO inicia a narrativa.
-- A narrativa começa somente quando o anfitrião clica em "Iniciar Aventura".
-- -----------------------------------------------------------------------------
create or replace function public.bpa_v21_start_campaign(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_campaign public.campaigns%rowtype;
  v_missing integer;
  v_unready integer;
  v_session jsonb;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode iniciar a campanha.'; end if;
  if v_campaign.status<>'lobby' then raise exception 'A campanha não está mais na sala de espera.'; end if;
  select count(*) filter(where character_id is null),count(*) filter(where lobby_ready=false)
    into v_missing,v_unready from public.campaign_members where campaign_id=p_campaign_id;
  if not exists(select 1 from public.campaign_members where campaign_id=p_campaign_id) then
    raise exception 'A companhia precisa ter pelo menos um integrante.';
  end if;
  if v_missing>0 then raise exception 'Ainda há jogador(es) sem ficha. Todos devem criar ou selecionar um personagem.'; end if;
  if v_unready>0 then raise exception 'Aguarde todos os jogadores marcarem Pronto.'; end if;
  v_session:=public.bpa_v19_start_session(p_campaign_id,'Sessão 1');
  update public.campaign_members set lobby_ready=false where campaign_id=p_campaign_id;
  return jsonb_build_object('started',true,'session',v_session,'story_started',false,'message','Sala iniciada. O anfitrião pode apresentar a Central da Companhia e clicar em Iniciar Aventura.');
end; $$;

-- -----------------------------------------------------------------------------
-- 2. Atribuição e remoção segura de fichas na sala de espera.
-- Uma ficha não pode ser usada por duas pessoas na mesma companhia.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_v22_assign_lobby_character(p_campaign_id uuid,p_character_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_campaign public.campaigns%rowtype;
  v_character public.characters%rowtype;
  v_member public.campaign_members%rowtype;
begin
  if auth.uid() is null then raise exception 'Faça login para escolher sua ficha.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.status<>'lobby' then raise exception 'As fichas só podem ser alteradas na sala de espera.'; end if;
  select * into v_member from public.campaign_members where campaign_id=p_campaign_id and user_id=auth.uid() for update;
  if not found then raise exception 'Você não pertence a esta companhia.'; end if;
  select * into v_character from public.characters where id=p_character_id and owner_id=auth.uid();
  if not found then raise exception 'A ficha selecionada não pertence à sua conta.'; end if;
  if exists(select 1 from public.campaign_members where campaign_id=p_campaign_id and character_id=p_character_id and user_id<>auth.uid()) then
    raise exception 'Este personagem já está vinculado a outro integrante da companhia.';
  end if;
  if exists(select 1 from public.campaign_members where character_id=p_character_id and campaign_id<>p_campaign_id) then
    raise exception 'Este personagem já participa de outra campanha. Crie uma ficha própria para esta companhia.';
  end if;
  update public.campaign_members set character_id=v_character.id,lobby_ready=false,
    character_summary=jsonb_build_object('name',v_character.name,'class_key',v_character.class_key,'level',v_character.level,
      'portrait',v_character.portrait,'ancestry_key',v_character.ancestry_key,'attributes',v_character.attributes,
      'derived_stats',v_character.derived_stats)
  where id=v_member.id;
  update public.campaigns set revision=revision+1,updated_at=now() where id=p_campaign_id;
  return jsonb_build_object('assigned',true,'character_id',v_character.id,'name',v_character.name,'ready',false);
end; $$;

create or replace function public.bpa_v22_delete_lobby_character(p_campaign_id uuid,p_character_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_member public.campaign_members%rowtype; v_owner uuid;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.status<>'lobby' then raise exception 'Não é possível excluir fichas depois do início da campanha.'; end if;
  select * into v_member from public.campaign_members where campaign_id=p_campaign_id and user_id=auth.uid() for update;
  if not found or v_member.character_id is distinct from p_character_id then raise exception 'Esta ficha não está vinculada à sua participação nesta companhia.'; end if;
  select owner_id into v_owner from public.characters where id=p_character_id for update;
  if v_owner is distinct from auth.uid() then raise exception 'A ficha não pertence à sua conta.'; end if;
  update public.campaign_members set character_id=null,lobby_ready=false,
    character_summary=jsonb_build_object('name','Aventureiro sem ficha','class_key',null,'level',1)
  where id=v_member.id;
  if exists(select 1 from public.campaign_members where character_id=p_character_id) then
    raise exception 'A ficha continua vinculada a outra campanha e não pode ser excluída.';
  end if;
  delete from public.characters where id=p_character_id and owner_id=auth.uid();
  update public.campaigns set revision=revision+1,updated_at=now() where id=p_campaign_id;
  return jsonb_build_object('deleted',true,'character_id',p_character_id);
end; $$;

-- Proteção no banco: as colunas de identidade/ficha não podem ser alteradas ou
-- excluídas enquanto o personagem estiver vinculado a uma campanha iniciada.
create or replace function public.bpa_v22_guard_character_profile()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_character_id uuid; v_locked boolean;
begin
  if current_setting('bpa.allow_snapshot_restore',true)='on' then
    if tg_op='DELETE' then return old; else return new; end if;
  end if;
  v_character_id:=old.id;
  select exists(
    select 1 from public.campaign_members cm join public.campaigns c on c.id=cm.campaign_id
    where cm.character_id=v_character_id and c.status<>'lobby'
  ) into v_locked;
  if v_locked then
    if tg_op='DELETE' then
      raise exception 'Esta ficha está bloqueada porque a campanha já foi iniciada.';
    end if;
    if new.name is distinct from old.name or new.class_key is distinct from old.class_key
      or new.ancestry_key is distinct from old.ancestry_key or new.origin is distinct from old.origin
      or new.background is distinct from old.background or new.attributes is distinct from old.attributes
      or new.portrait is distinct from old.portrait then
      raise exception 'Esta ficha está bloqueada durante a campanha. Ela só pode ser editada na sala de espera.';
    end if;
  end if;
  if tg_op='DELETE' then return old; else return new; end if;
end; $$;

drop trigger if exists bpa_v22_character_profile_lock on public.characters;
create trigger bpa_v22_character_profile_lock before update or delete on public.characters
for each row execute function public.bpa_v22_guard_character_profile();

-- A restauração de um backup do anfitrião precisa poder repor os campos originais.
-- A função interna é renomeada e chamada por um wrapper que define um sinal transacional.
do $$ begin
  if to_regprocedure('public.bpa_v20_apply_snapshot_unlocked(uuid,jsonb)') is null then
    alter function public.bpa_v20_apply_snapshot(uuid,jsonb) rename to bpa_v20_apply_snapshot_unlocked;
  end if;
end $$;
create or replace function public.bpa_v20_apply_snapshot(p_campaign_id uuid,p_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_result jsonb;
begin
  perform set_config('bpa.allow_snapshot_restore','on',true);
  v_result:=public.bpa_v20_apply_snapshot_unlocked(p_campaign_id,p_snapshot);
  perform set_config('bpa.allow_snapshot_restore','off',true);
  return v_result;
exception when others then
  perform set_config('bpa.allow_snapshot_restore','off',true);
  raise;
end; $$;

-- Atualiza a regra de edição de classe: campanha em sala de espera ainda permite
-- modificar a ficha; após a sessão iniciar, o gatilho de proteção bloqueia alterações.
create or replace function public.save_character_v11(
  p_character_id uuid,p_name text,p_class_key text,p_ancestry_key text,p_origin text,p_background text,p_attributes jsonb
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_character public.characters%rowtype; v_progress public.character_progression_v12%rowtype;
  v_portrait text; v_base jsonb; v_level integer; v_hp_per_level integer; v_hp_max integer; v_resource_max integer;
  v_hp_current integer; v_resource_current integer; v_class_changed boolean:=false;
begin
  if auth.uid() is null then raise exception 'Faça login para salvar um personagem.'; end if;
  if p_name is null or char_length(trim(p_name)) not between 1 and 32 then raise exception 'O nome deve ter entre 1 e 32 caracteres.'; end if;
  if p_class_key not in ('guardiao','paladino','arcanista','explorador','duelista','oraculo','artifice','druida') then raise exception 'Classe inválida.'; end if;
  if p_ancestry_key not in ('humano','elfo','anao','draconato','meio_elfo') then raise exception 'Ancestralidade inválida.'; end if;
  if coalesce(char_length(p_origin),0)>500 or coalesce(char_length(p_background),0)>180 then raise exception 'O texto de origem ou passado excede o limite permitido.'; end if;
  if not public.bpa_valid_attributes_v11(p_attributes) then raise exception 'Distribua exatamente 12 pontos: atributos entre 8 e 15, totalizando 60.'; end if;
  v_portrait:='assets/classes/'||p_class_key||'/profile.jpg';
  if p_character_id is null then
    insert into public.characters(owner_id,name,class_key,ancestry_key,origin,background,level,portrait,attributes,derived_stats)
    values(auth.uid(),trim(p_name),p_class_key,p_ancestry_key,coalesce(p_origin,''),coalesce(p_background,''),1,v_portrait,p_attributes,public.bpa_derive_character_stats_v11(p_class_key,p_attributes))
    returning * into v_character;
    return to_jsonb(v_character);
  end if;
  select * into v_character from public.characters where id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Personagem não encontrado ou não pertence à sua conta.'; end if;
  select * into v_progress from public.character_progression_v12 where character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Progressão não encontrada. Execute a migração SQL v1.2.0.'; end if;
  v_class_changed:=v_character.class_key is distinct from p_class_key;
  if v_class_changed then
    if v_character.level<>1 or v_progress.xp_total<>0 or exists(select 1 from public.campaign_members cm join public.campaigns c on c.id=cm.campaign_id where cm.character_id=p_character_id and c.status<>'lobby') then
      raise exception 'A classe só pode ser alterada no nível 1, sem XP e enquanto todas as campanhas vinculadas ainda estiverem na sala de espera.';
    end if;
    delete from public.character_ability_unlocks_v12 where character_id=p_character_id;
    delete from public.character_item_inventory_v12 inv using public.character_item_catalog_v12 cat
      where inv.character_id=p_character_id and inv.item_key=cat.item_key and cat.class_key is not null and cat.class_key<>p_class_key;
  end if;
  update public.characters set name=trim(p_name),class_key=p_class_key,ancestry_key=p_ancestry_key,origin=coalesce(p_origin,''),
    background=coalesce(p_background,''),portrait=v_portrait,attributes=p_attributes,updated_at=now() where id=p_character_id;
  if v_class_changed then
    insert into public.character_ability_unlocks_v12(character_id,owner_id,ability_key)
    select p_character_id,auth.uid(),ability_key from public.character_ability_catalog_v12 where class_key=p_class_key and level_required=1 and point_cost=0 and active=true
    on conflict(character_id,ability_key) do nothing;
    insert into public.character_item_inventory_v12(character_id,owner_id,item_key,slot_key,quantity,is_equipped)
    select p_character_id,auth.uid(),item_key,slot_key,starter_quantity,(slot_key is not null)
    from public.character_item_catalog_v12 where active=true and starter_quantity>0 and class_key=p_class_key
    on conflict(character_id,item_key) do nothing;
  end if;
  v_base:=public.bpa_derive_character_stats_v11(p_class_key,p_attributes);
  v_level:=v_character.level;
  v_hp_per_level:=case p_class_key when 'guardiao' then 8 when 'paladino' then 7 when 'arcanista' then 5 when 'duelista' then 7 else 6 end;
  v_hp_max:=(v_base->>'hp_max')::integer+(v_level-1)*v_hp_per_level;
  v_resource_max:=(v_base->>'resource_max')::integer+(v_level-1);
  v_hp_current:=least(v_hp_max,greatest(0,v_progress.hp_current));
  v_resource_current:=least(v_resource_max,greatest(0,v_progress.resource_current));
  update public.character_progression_v12 set hp_current=v_hp_current,resource_current=v_resource_current,updated_at=now() where character_id=p_character_id;
  update public.characters set derived_stats=v_base||jsonb_build_object('hp_max',v_hp_max,'hp_current',v_hp_current,'resource_max',v_resource_max,'resource_current',v_resource_current),updated_at=now() where id=p_character_id;
  select * into v_character from public.characters where id=p_character_id;
  return to_jsonb(v_character);
end; $$;
revoke all on function public.save_character_v11(uuid,text,text,text,text,text,jsonb) from public,anon;
grant execute on function public.save_character_v11(uuid,text,text,text,text,text,jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Início explícito da aventura e reinício de segmentos ao trocar de cena.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_v22_reset_story_segments_on_node_change()
returns trigger language plpgsql set search_path=public,pg_temp as $$
declare v_old_node text; v_new_node text; v_narrative jsonb;
begin
  v_old_node:=old.game_state#>>'{narrative,node_key}';
  v_new_node:=new.game_state#>>'{narrative,node_key}';
  if v_new_node is not null and v_new_node is distinct from v_old_node then
    v_narrative:=coalesce(new.game_state->'narrative','{}'::jsonb)||jsonb_build_object(
      'segment_index',0,'segment_count',null,'segments_complete',false,
      'tie_roll_round',1,'tie_users',null
    );
    new.game_state:=coalesce(new.game_state,'{}'::jsonb)||jsonb_build_object('narrative',v_narrative);
  end if;
  return new;
end; $$;
drop trigger if exists bpa_v22_story_segment_reset on public.campaigns;
create trigger bpa_v22_story_segment_reset before update of game_state on public.campaigns
for each row execute function public.bpa_v22_reset_story_segments_on_node_change();

create or replace function public.bpa_v22_start_adventure(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_story jsonb; v_narrative jsonb;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode iniciar a aventura.'; end if;
  if v_campaign.status<>'active' then raise exception 'A sessão precisa estar ativa para iniciar a aventura.'; end if;
  if coalesce(v_campaign.game_state,'{}'::jsonb) ? 'narrative' then raise exception 'A aventura desta campanha já foi iniciada.'; end if;
  v_story:=public.bpa_start_story_v13(p_campaign_id);
  select game_state->'narrative' into v_narrative from public.campaigns where id=p_campaign_id;
  v_narrative:=coalesce(v_narrative,'{}'::jsonb)||jsonb_build_object('segment_index',0,'segment_count',null,'segments_complete',false,'tie_roll_round',1,'tie_users',null);
  update public.campaigns set game_state=jsonb_set(coalesce(game_state,'{}'::jsonb),'{narrative}',v_narrative,true),revision=revision+1,updated_at=now()
  where id=p_campaign_id;
  return jsonb_build_object('started',true,'story',public.bpa_get_story_status_v13(p_campaign_id),'message','O Mestre Virtual iniciou a aventura.');
end; $$;

create table if not exists public.bpa_campaign_story_segment_acks_v22(
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  node_key text not null references public.bpa_story_nodes_v13(node_key),
  segment_index integer not null check(segment_index between 0 and 24),
  user_id uuid not null references auth.users(id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  unique(campaign_id,node_key,segment_index,user_id)
);
create index if not exists bpa_story_segment_acks_v22_idx on public.bpa_campaign_story_segment_acks_v22(campaign_id,node_key,segment_index);
alter table public.bpa_campaign_story_segment_acks_v22 enable row level security;
revoke all on public.bpa_campaign_story_segment_acks_v22 from public,anon,authenticated;

create or replace function public.bpa_v22_get_story_segment_status(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_node text; v_index integer; v_ack integer; v_members integer; v_count integer; v_complete boolean;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito à companhia.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  v_node:=v_campaign.game_state#>>'{narrative,node_key}';
  v_index:=greatest(0,coalesce((v_campaign.game_state#>>'{narrative,segment_index}')::integer,0));
  v_count:=nullif(v_campaign.game_state#>>'{narrative,segment_count}','')::integer;
  v_complete:=coalesce((v_campaign.game_state#>>'{narrative,segments_complete}')::boolean,false);
  select count(*)::integer into v_members from public.campaign_members where campaign_id=p_campaign_id;
  select count(*)::integer into v_ack from public.bpa_campaign_story_segment_acks_v22 where campaign_id=p_campaign_id and node_key=v_node and segment_index=v_index;
  return jsonb_build_object('node_key',v_node,'segment_index',v_index,'segment_count',v_count,'segments_complete',v_complete,
    'ack_count',v_ack,'member_count',v_members,'my_ack',exists(select 1 from public.bpa_campaign_story_segment_acks_v22 where campaign_id=p_campaign_id and node_key=v_node and segment_index=v_index and user_id=auth.uid()));
end; $$;

create or replace function public.bpa_v22_ack_story_segment(p_campaign_id uuid,p_segment_index integer,p_segment_count integer)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_narrative jsonb; v_node text; v_index integer; v_count integer; v_ack integer; v_members integer;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito à companhia.'; end if;
  if p_segment_count not between 1 and 25 or p_segment_index<0 or p_segment_index>=p_segment_count then raise exception 'Segmento narrativo inválido.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if v_campaign.status<>'active' then raise exception 'A sessão está pausada.'; end if;
  v_narrative:=coalesce(v_campaign.game_state->'narrative','{}'::jsonb); v_node:=v_narrative->>'node_key';
  if v_node is null or coalesce(v_narrative->>'stage','') not in ('scene','voting') then raise exception 'Não há segmento narrativo aguardando confirmação.'; end if;
  v_index:=greatest(0,coalesce((v_narrative->>'segment_index')::integer,0));
  if p_segment_index<>v_index then raise exception 'A narrativa já avançou. Atualize a janela.'; end if;
  v_count:=nullif(v_narrative->>'segment_count','')::integer;
  if v_count is not null and v_count<>p_segment_count then raise exception 'A divisão do texto mudou. Atualize a campanha antes de continuar.'; end if;
  v_narrative:=v_narrative||jsonb_build_object('segment_count',p_segment_count);
  insert into public.bpa_campaign_story_segment_acks_v22(campaign_id,node_key,segment_index,user_id)
  values(p_campaign_id,v_node,v_index,auth.uid()) on conflict(campaign_id,node_key,segment_index,user_id) do nothing;
  select count(*)::integer into v_ack from public.bpa_campaign_story_segment_acks_v22 where campaign_id=p_campaign_id and node_key=v_node and segment_index=v_index;
  select count(*)::integer into v_members from public.campaign_members where campaign_id=p_campaign_id;
  if v_members>0 and v_ack>=v_members then
    if v_index+1>=p_segment_count then
      v_narrative:=v_narrative||jsonb_build_object('segments_complete',true);
    else
      v_narrative:=v_narrative||jsonb_build_object('segment_index',v_index+1,'segments_complete',false);
    end if;
  end if;
  update public.campaigns set game_state=jsonb_set(coalesce(game_state,'{}'::jsonb),'{narrative}',v_narrative,true),revision=revision+1,updated_at=now() where id=p_campaign_id;
  return public.bpa_v22_get_story_segment_status(p_campaign_id);
end; $$;

create or replace function public.bpa_v22_host_skip_story_segment(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_narrative jsonb; v_index integer; v_count integer;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode avançar sem todas as confirmações.'; end if;
  if v_campaign.status<>'active' then raise exception 'A sessão está pausada.'; end if;
  v_narrative:=coalesce(v_campaign.game_state->'narrative','{}'::jsonb);
  if coalesce(v_narrative->>'stage','') not in ('scene','voting') then raise exception 'Não há segmento narrativo para avançar.'; end if;
  v_index:=greatest(0,coalesce((v_narrative->>'segment_index')::integer,0));
  v_count:=greatest(1,coalesce((v_narrative->>'segment_count')::integer,1));
  if v_index+1>=v_count then v_narrative:=v_narrative||jsonb_build_object('segments_complete',true);
  else v_narrative:=v_narrative||jsonb_build_object('segment_index',v_index+1,'segments_complete',false); end if;
  update public.campaigns set game_state=jsonb_set(coalesce(game_state,'{}'::jsonb),'{narrative}',v_narrative,true),revision=revision+1,updated_at=now() where id=p_campaign_id;
  return public.bpa_v22_get_story_segment_status(p_campaign_id);
end; $$;

-- -----------------------------------------------------------------------------
-- 4. Desempate D20 sequencial. O maior resultado escolhe a opção que aquele
-- jogador havia votado originalmente. Apenas os empatados no maior repetem.
-- -----------------------------------------------------------------------------
create table if not exists public.bpa_campaign_tiebreak_rolls_v22(
  id uuid primary key default gen_random_uuid(),campaign_id uuid not null references public.campaigns(id) on delete cascade,
  node_key text not null references public.bpa_story_nodes_v13(node_key),tie_round integer not null default 1,
  user_id uuid not null references auth.users(id) on delete cascade,option_key text not null,
  die_sides integer not null default 20 check(die_sides=20),roll_value integer not null check(roll_value between 1 and 20),
  rolled_at timestamptz not null default now(),unique(campaign_id,node_key,tie_round,user_id)
);
create index if not exists bpa_tiebreak_v22_idx on public.bpa_campaign_tiebreak_rolls_v22(campaign_id,node_key,tie_round,rolled_at);
alter table public.bpa_campaign_tiebreak_rolls_v22 enable row level security;
revoke all on public.bpa_campaign_tiebreak_rolls_v22 from public,anon,authenticated;

create or replace function public.bpa_v22_get_tiebreak_status(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_narrative jsonb; v_node text; v_round integer; v_users jsonb; v_rolls jsonb; v_next uuid; v_member_count integer;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito à companhia.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  v_narrative:=coalesce(v_campaign.game_state->'narrative','{}'::jsonb); v_node:=v_narrative->>'node_key';
  if coalesce(v_narrative->>'stage','')<>'tie_break' then return jsonb_build_object('active',false,'rolls','[]'::jsonb); end if;
  v_round:=greatest(1,coalesce((v_narrative->>'tie_roll_round')::integer,1));
  select coalesce(jsonb_agg(jsonb_build_object('user_id',cm.user_id,'name',coalesce(cm.character_summary->>'name','Aventureiro'),'option_key',sv.option_key) order by cm.joined_at),'[]'::jsonb),count(*)::integer
    into v_users,v_member_count
    from public.campaign_members cm
    left join public.bpa_story_votes_v13 sv on sv.campaign_id=p_campaign_id and sv.node_key=v_node and sv.vote_round=greatest(1,coalesce((v_narrative->>'vote_round')::integer,2)-1) and sv.voter_id=cm.user_id
    where v_narrative->'tie_users' is null or v_narrative->'tie_users'='null'::jsonb or (v_narrative->'tie_users' ? cm.user_id::text);
  v_member_count:=jsonb_array_length(v_users);
  select coalesce(jsonb_agg(jsonb_build_object('user_id',r.user_id,'name',coalesce(cm.character_summary->>'name','Aventureiro'),'option_key',r.option_key,'roll',r.roll_value,'round',r.tie_round) order by r.tie_round,cm.joined_at),'[]'::jsonb)
    into v_rolls from public.bpa_campaign_tiebreak_rolls_v22 r join public.campaign_members cm on cm.campaign_id=r.campaign_id and cm.user_id=r.user_id
    where r.campaign_id=p_campaign_id and r.node_key=v_node;
  select cm.user_id into v_next from public.campaign_members cm
    where cm.campaign_id=p_campaign_id and (v_narrative->'tie_users' is null or v_narrative->'tie_users'='null'::jsonb or (v_narrative->'tie_users' ? cm.user_id::text))
      and not exists(select 1 from public.bpa_campaign_tiebreak_rolls_v22 r where r.campaign_id=p_campaign_id and r.node_key=v_node and r.tie_round=v_round and r.user_id=cm.user_id)
    order by cm.joined_at limit 1;
  return jsonb_build_object('active',true,'die_sides',20,'tie_round',v_round,'member_count',v_member_count,
    'users',v_users,'rolls',v_rolls,'next_user_id',v_next,'is_my_turn',v_next=auth.uid());
end; $$;

create or replace function public.bpa_v22_record_tiebreak_roll(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_campaign public.campaigns%rowtype; v_narrative jsonb; v_node text; v_round integer; v_original_round integer;
  v_option text; v_users uuid[]; v_expected uuid; v_total integer; v_roll integer; v_max integer; v_winners uuid[];
  v_winner uuid; v_winner_option text; v_votes integer; v_story jsonb; v_tie_users jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito à companhia.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if v_campaign.status<>'active' then raise exception 'A sessão está pausada.'; end if;
  v_narrative:=coalesce(v_campaign.game_state->'narrative','{}'::jsonb); v_node:=v_narrative->>'node_key';
  if coalesce(v_narrative->>'stage','')<>'tie_break' then raise exception 'Não há desempate D20 ativo.'; end if;
  v_round:=greatest(1,coalesce((v_narrative->>'tie_roll_round')::integer,1));
  v_original_round:=greatest(1,coalesce((v_narrative->>'vote_round')::integer,2)-1);
  select option_key into v_option from public.bpa_story_votes_v13 where campaign_id=p_campaign_id and node_key=v_node and vote_round=v_original_round and voter_id=auth.uid();
  if v_option is null then raise exception 'Não foi encontrado seu voto original para definir o resultado do desempate.'; end if;
  if v_narrative->'tie_users' is null or v_narrative->'tie_users'='null'::jsonb then
    select array_agg(user_id order by joined_at) into v_users from public.campaign_members where campaign_id=p_campaign_id;
  else
    select array_agg(value::uuid) into v_users from jsonb_array_elements_text(v_narrative->'tie_users');
  end if;
  if not (auth.uid()=any(v_users)) then raise exception 'Você não participa desta rodada de desempate.'; end if;
  select user_id into v_expected from public.campaign_members cm where cm.campaign_id=p_campaign_id and cm.user_id=any(v_users)
    and not exists(select 1 from public.bpa_campaign_tiebreak_rolls_v22 r where r.campaign_id=p_campaign_id and r.node_key=v_node and r.tie_round=v_round and r.user_id=cm.user_id)
    order by cm.joined_at limit 1;
  if v_expected is distinct from auth.uid() then raise exception 'Aguarde sua vez. As rolagens acontecem uma por vez, na ordem da companhia.'; end if;
  v_roll:=floor(random()*20)::integer+1;
  insert into public.bpa_campaign_tiebreak_rolls_v22(campaign_id,node_key,tie_round,user_id,option_key,roll_value)
  values(p_campaign_id,v_node,v_round,auth.uid(),v_option,v_roll);
  select count(*)::integer into v_total from public.bpa_campaign_tiebreak_rolls_v22 where campaign_id=p_campaign_id and node_key=v_node and tie_round=v_round and user_id=any(v_users);
  if v_total<cardinality(v_users) then
    update public.campaigns set revision=revision+1,updated_at=now() where id=p_campaign_id;
    return jsonb_build_object('status','waiting','roll',v_roll,'tie_break',public.bpa_v22_get_tiebreak_status(p_campaign_id));
  end if;
  select max(roll_value) into v_max from public.bpa_campaign_tiebreak_rolls_v22 where campaign_id=p_campaign_id and node_key=v_node and tie_round=v_round and user_id=any(v_users);
  select array_agg(user_id order by user_id) into v_winners from public.bpa_campaign_tiebreak_rolls_v22 where campaign_id=p_campaign_id and node_key=v_node and tie_round=v_round and user_id=any(v_users) and roll_value=v_max;
  if cardinality(v_winners)>1 then
    v_tie_users:=to_jsonb(v_winners);
    v_narrative:=v_narrative||jsonb_build_object('tie_roll_round',v_round+1,'tie_users',v_tie_users);
    update public.campaigns set game_state=jsonb_set(coalesce(game_state,'{}'::jsonb),'{narrative}',v_narrative,true),revision=revision+1,updated_at=now() where id=p_campaign_id;
    return jsonb_build_object('status','reroll','roll',v_roll,'maximum',v_max,'tie_break',public.bpa_v22_get_tiebreak_status(p_campaign_id));
  end if;
  v_winner:=v_winners[1];
  select option_key into v_winner_option from public.bpa_story_votes_v13 where campaign_id=p_campaign_id and node_key=v_node and vote_round=v_original_round and voter_id=v_winner;
  select count(*)::integer into v_votes from public.bpa_story_votes_v13 where campaign_id=p_campaign_id and node_key=v_node and vote_round=v_original_round and option_key=v_winner_option;
  v_story:=public.bpa_commit_story_option_v13(p_campaign_id,v_winner_option,v_votes,'tie_resolved');
  return jsonb_build_object('status','resolved','roll',v_roll,'winner_user_id',v_winner,'winning_option',v_winner_option,'maximum',v_max,'story',v_story);
end; $$;

-- -----------------------------------------------------------------------------
-- 5. Propostas de interação no mapa: consentimento da companhia, depois ação.
-- A ação é executada com a ficha do jogador que registra o último voto, para
-- que os testes continuem vinculados a um personagem pertencente ao usuário.
-- -----------------------------------------------------------------------------
create table if not exists public.bpa_campaign_map_proposals_v22(
  id uuid primary key default gen_random_uuid(),campaign_id uuid not null references public.campaigns(id) on delete cascade,
  map_key text not null references public.bpa_exploration_maps_v14(map_key),point_key text not null references public.bpa_exploration_points_v14(point_key),
  point_title text not null,proposer_id uuid not null references auth.users(id),status text not null default 'approval'
    check(status in ('approval','action_vote','action_tie','rejected','resolved')),
  action_options jsonb not null default '[]'::jsonb,result_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index if not exists bpa_map_proposals_v22_campaign_idx on public.bpa_campaign_map_proposals_v22(campaign_id,created_at desc);
create table if not exists public.bpa_campaign_map_votes_v22(
  id uuid primary key default gen_random_uuid(),proposal_id uuid not null references public.bpa_campaign_map_proposals_v22(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,
  vote_kind text not null check(vote_kind in ('approval','action')),vote_value text not null,created_at timestamptz not null default now(),
  unique(proposal_id,user_id,vote_kind)
);
create index if not exists bpa_map_votes_v22_proposal_idx on public.bpa_campaign_map_votes_v22(proposal_id,vote_kind);
alter table public.bpa_campaign_map_proposals_v22 enable row level security;
alter table public.bpa_campaign_map_votes_v22 enable row level security;
revoke all on public.bpa_campaign_map_proposals_v22,public.bpa_campaign_map_votes_v22 from public,anon,authenticated;

create or replace function public.bpa_v22_create_map_proposal(p_campaign_id uuid,p_map_key text,p_point_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_exp public.bpa_campaign_exploration_v14%rowtype; v_point public.bpa_exploration_points_v14%rowtype; v_options jsonb; v_id uuid;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito à companhia.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if v_campaign.status<>'active' then raise exception 'A sessão está pausada.'; end if;
  select * into v_exp from public.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id;
  if not found or v_exp.active_map_key<>p_map_key then raise exception 'O mapa mudou. Atualize a companhia e tente novamente.'; end if;
  select * into v_point from public.bpa_exploration_points_v14 where point_key=p_point_key and map_key=p_map_key and active=true
    and (is_hidden=false or coalesce(v_exp.state->'discovered_points','[]'::jsonb) @> jsonb_build_array(point_key));
  if not found then raise exception 'Este ponto ainda não está disponível para a companhia.'; end if;
  if exists(select 1 from public.bpa_campaign_map_proposals_v22 where campaign_id=p_campaign_id and status in ('approval','action_vote','action_tie')) then
    raise exception 'Já existe uma proposta de interação em andamento. Aguarde sua conclusão.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('key',keys.action_key,'label',case keys.action_key when 'observar' then 'Observar' when 'examinar' then 'Examinar' when 'procurar' then 'Procurar' when 'interagir' then 'Interagir' else initcap(replace(keys.action_key,'_',' ')) end) order by case keys.action_key when 'observar' then 1 when 'examinar' then 2 when 'procurar' then 3 else 4 end),'[]'::jsonb)
    into v_options from jsonb_object_keys(coalesce(v_point.checks,'{}'::jsonb)) as keys(action_key);
  if jsonb_array_length(v_options)=0 then raise exception 'Este ponto não possui ações de exploração cadastradas.'; end if;
  insert into public.bpa_campaign_map_proposals_v22(campaign_id,map_key,point_key,point_title,proposer_id,action_options)
  values(p_campaign_id,p_map_key,p_point_key,v_point.title,auth.uid(),v_options) returning id into v_id;
  update public.campaigns set revision=revision+1,updated_at=now() where id=p_campaign_id;
  return jsonb_build_object('id',v_id,'status','approval','point_title',v_point.title,'action_options',v_options);
end; $$;

create or replace function public.bpa_v22_get_map_proposal(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_p public.bpa_campaign_map_proposals_v22%rowtype; v_proposer text; v_member_count integer; v_approval jsonb; v_actions jsonb; v_my_approval text; v_my_action text;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito à companhia.'; end if;
  select * into v_p from public.bpa_campaign_map_proposals_v22 where campaign_id=p_campaign_id order by created_at desc limit 1;
  if not found then return jsonb_build_object('proposal',null); end if;
  select coalesce(character_summary->>'name','Aventureiro') into v_proposer from public.campaign_members where campaign_id=p_campaign_id and user_id=v_p.proposer_id;
  select count(*)::integer into v_member_count from public.campaign_members where campaign_id=p_campaign_id;
  select coalesce(jsonb_object_agg(vote_value,n),'{}'::jsonb) into v_approval from (select vote_value,count(*)::integer n from public.bpa_campaign_map_votes_v22 where proposal_id=v_p.id and vote_kind='approval' group by vote_value) q;
  select coalesce(jsonb_object_agg(vote_value,n),'{}'::jsonb) into v_actions from (select vote_value,count(*)::integer n from public.bpa_campaign_map_votes_v22 where proposal_id=v_p.id and vote_kind='action' group by vote_value) q;
  select vote_value into v_my_approval from public.bpa_campaign_map_votes_v22 where proposal_id=v_p.id and vote_kind='approval' and user_id=auth.uid();
  select vote_value into v_my_action from public.bpa_campaign_map_votes_v22 where proposal_id=v_p.id and vote_kind='action' and user_id=auth.uid();
  return jsonb_build_object('proposal',jsonb_build_object('id',v_p.id,'map_key',v_p.map_key,'point_key',v_p.point_key,'point_title',v_p.point_title,
    'proposer_id',v_p.proposer_id,'proposer_name',v_proposer,'status',v_p.status,'action_options',v_p.action_options,'result',v_p.result_json,'created_at',v_p.created_at),
    'member_count',v_member_count,'approval_counts',v_approval,'action_counts',v_actions,'my_approval',v_my_approval,'my_action',v_my_action);
end; $$;

create or replace function public.bpa_v22_vote_map_proposal(p_proposal_id uuid,p_vote_kind text,p_vote_value text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_p public.bpa_campaign_map_proposals_v22%rowtype; v_campaign public.campaigns%rowtype; v_member_count integer; v_total integer; v_yes integer; v_no integer;
  v_top integer; v_winners text[]; v_character uuid; v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_p from public.bpa_campaign_map_proposals_v22 where id=p_proposal_id for update;
  if not found or not public.is_campaign_member(v_p.campaign_id) then raise exception 'Proposta de interação não encontrada.'; end if;
  select * into v_campaign from public.campaigns where id=v_p.campaign_id for update;
  if v_campaign.status<>'active' then raise exception 'A sessão está pausada.'; end if;
  select count(*)::integer into v_member_count from public.campaign_members where campaign_id=v_p.campaign_id;
  if p_vote_kind='approval' then
    if v_p.status<>'approval' or p_vote_value not in ('approve','deny') then raise exception 'Esta proposta não está recebendo votos de aprovação.'; end if;
    insert into public.bpa_campaign_map_votes_v22(proposal_id,campaign_id,user_id,vote_kind,vote_value)
    values(p_proposal_id,v_p.campaign_id,auth.uid(),'approval',p_vote_value)
    on conflict(proposal_id,user_id,vote_kind) do update set vote_value=excluded.vote_value,created_at=now();
    select count(*)::integer into v_total from public.bpa_campaign_map_votes_v22 where proposal_id=p_proposal_id and vote_kind='approval';
    select count(*)::integer into v_yes from public.bpa_campaign_map_votes_v22 where proposal_id=p_proposal_id and vote_kind='approval' and vote_value='approve';
    v_no:=v_total-v_yes;
    if v_yes>v_member_count/2 then update public.bpa_campaign_map_proposals_v22 set status='action_vote',updated_at=now() where id=p_proposal_id;
    elsif v_no>v_member_count/2 or v_total>=v_member_count then update public.bpa_campaign_map_proposals_v22 set status='rejected',result_json=jsonb_build_object('message','A companhia decidiu não acessar este ponto.'),updated_at=now() where id=p_proposal_id;
    end if;
  elsif p_vote_kind='action' then
    if v_p.status<>'action_vote' then raise exception 'A proposta ainda não foi aprovada ou já foi encerrada.'; end if;
    if not exists(select 1 from jsonb_array_elements(v_p.action_options) as q(opt) where opt->>'key'=p_vote_value) then raise exception 'Ação indisponível neste ponto.'; end if;
    insert into public.bpa_campaign_map_votes_v22(proposal_id,campaign_id,user_id,vote_kind,vote_value)
    values(p_proposal_id,v_p.campaign_id,auth.uid(),'action',p_vote_value)
    on conflict(proposal_id,user_id,vote_kind) do update set vote_value=excluded.vote_value,created_at=now();
    select count(*)::integer into v_total from public.bpa_campaign_map_votes_v22 where proposal_id=p_proposal_id and vote_kind='action';
    if v_total>=v_member_count then
      select max(n) into v_top from (select count(*)::integer n from public.bpa_campaign_map_votes_v22 where proposal_id=p_proposal_id and vote_kind='action' group by vote_value) q;
      select array_agg(vote_value order by vote_value) into v_winners from (select vote_value from public.bpa_campaign_map_votes_v22 where proposal_id=p_proposal_id and vote_kind='action' group by vote_value having count(*)=v_top) q;
      if cardinality(v_winners)>1 then
        update public.bpa_campaign_map_proposals_v22 set status='action_tie',updated_at=now() where id=p_proposal_id;
      else
        select character_id into v_character from public.campaign_members where campaign_id=v_p.campaign_id and user_id=auth.uid();
        v_result:=public.bpa_explore_action_v14(v_p.campaign_id,v_p.map_key,v_p.point_key,v_winners[1],v_character);
        update public.bpa_campaign_map_proposals_v22 set status='resolved',result_json=v_result,updated_at=now() where id=p_proposal_id;
      end if;
    end if;
  else raise exception 'Tipo de voto inválido.';
  end if;
  update public.campaigns set revision=revision+1,updated_at=now() where id=v_p.campaign_id;
  return public.bpa_v22_get_map_proposal(v_p.campaign_id);
end; $$;

create or replace function public.bpa_v22_resolve_map_action_tie(p_proposal_id uuid,p_action_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_p public.bpa_campaign_map_proposals_v22%rowtype; v_campaign public.campaigns%rowtype; v_max integer; v_count integer; v_character uuid; v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_p from public.bpa_campaign_map_proposals_v22 where id=p_proposal_id for update;
  if not found then raise exception 'Proposta não encontrada.'; end if;
  select * into v_campaign from public.campaigns where id=v_p.campaign_id for update;
  if v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode resolver o empate.'; end if;
  if v_p.status<>'action_tie' then raise exception 'Não existe empate aguardando decisão.'; end if;
  select max(n) into v_max from (select count(*)::integer n from public.bpa_campaign_map_votes_v22 where proposal_id=p_proposal_id and vote_kind='action' group by vote_value) q;
  select count(*)::integer into v_count from public.bpa_campaign_map_votes_v22 where proposal_id=p_proposal_id and vote_kind='action' and vote_value=p_action_key;
  if v_count<>v_max then raise exception 'Escolha uma das ações empatadas.'; end if;
  select character_id into v_character from public.campaign_members where campaign_id=v_p.campaign_id and user_id=auth.uid();
  v_result:=public.bpa_explore_action_v14(v_p.campaign_id,v_p.map_key,v_p.point_key,p_action_key,v_character);
  update public.bpa_campaign_map_proposals_v22 set status='resolved',result_json=v_result,updated_at=now() where id=p_proposal_id;
  update public.campaigns set revision=revision+1,updated_at=now() where id=v_p.campaign_id;
  return public.bpa_v22_get_map_proposal(v_p.campaign_id);
end; $$;


-- -----------------------------------------------------------------------------
-- 6. Solicitar ajuda ao Mestre durante o combate, com resposta privada ao autor.
-- -----------------------------------------------------------------------------
create table if not exists public.bpa_campaign_combat_help_v22(
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  request_text text not null check(char_length(request_text) between 4 and 400),
  status text not null default 'open' check(status in ('open','answered','dismissed')),
  response_text text,
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index if not exists bpa_combat_help_campaign_v22_idx on public.bpa_campaign_combat_help_v22(campaign_id,status,created_at desc);
alter table public.bpa_campaign_combat_help_v22 enable row level security;
revoke all on public.bpa_campaign_combat_help_v22 from public,anon,authenticated;

create or replace function public.bpa_v22_request_combat_help(p_campaign_id uuid,p_message text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_character uuid; v_id uuid;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito à companhia.'; end if;
  if p_message is null or char_length(trim(p_message)) not between 4 and 400 then raise exception 'Explique sua dúvida em 4 a 400 caracteres.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if v_campaign.status<>'active' then raise exception 'A sessão precisa estar ativa para solicitar ajuda.'; end if;
  select character_id into v_character from public.campaign_members where campaign_id=p_campaign_id and user_id=auth.uid();
  if v_character is null then raise exception 'Vincule um personagem à companhia antes de solicitar ajuda.'; end if;
  if not exists(select 1 from public.bpa_campaign_combats_v15 where campaign_id=p_campaign_id and status='active') then raise exception 'Solicitações de ajuda estão disponíveis durante o combate.'; end if;
  if exists(select 1 from public.bpa_campaign_combat_help_v22 where campaign_id=p_campaign_id and requester_id=auth.uid() and status='open') then
    raise exception 'Você já possui uma solicitação aguardando o Mestre.';
  end if;
  insert into public.bpa_campaign_combat_help_v22(campaign_id,requester_id,character_id,request_text)
  values(p_campaign_id,auth.uid(),v_character,trim(p_message)) returning id into v_id;
  update public.campaigns set revision=revision+1,updated_at=now() where id=p_campaign_id;
  return jsonb_build_object('id',v_id,'status','open');
end; $$;

create or replace function public.bpa_v22_get_combat_help_requests(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_host boolean; v_rows jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito à companhia.'; end if;
  select (created_by=auth.uid()) into v_host from public.campaigns where id=p_campaign_id;
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'requester_id',r.requester_id,'character_id',r.character_id,
    'character_name',c.name,'request_text',r.request_text,'status',r.status,
    'response_text',case when v_host or r.requester_id=auth.uid() then r.response_text else null end,
    'created_at',r.created_at,'answered_at',r.answered_at) order by r.created_at desc),'[]'::jsonb)
    into v_rows
    from public.bpa_campaign_combat_help_v22 r
    join public.characters c on c.id=r.character_id
    where r.campaign_id=p_campaign_id and (v_host or r.requester_id=auth.uid()) and r.created_at>now()-interval '48 hours';
  return v_rows;
end; $$;

create or replace function public.bpa_v22_respond_combat_help(p_request_id uuid,p_response text,p_dismiss boolean default false)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_request public.bpa_campaign_combat_help_v22%rowtype; v_campaign public.campaigns%rowtype;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  if not p_dismiss and (p_response is null or char_length(trim(p_response)) not between 2 and 800) then raise exception 'A resposta deve ter entre 2 e 800 caracteres.'; end if;
  select * into v_request from public.bpa_campaign_combat_help_v22 where id=p_request_id for update;
  if not found then raise exception 'Solicitação não encontrada.'; end if;
  select * into v_campaign from public.campaigns where id=v_request.campaign_id for update;
  if v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode responder a esta solicitação.'; end if;
  if v_request.status<>'open' then raise exception 'Esta solicitação já foi respondida.'; end if;
  update public.bpa_campaign_combat_help_v22 set status=case when p_dismiss then 'dismissed' else 'answered' end,
    response_text=case when p_dismiss then null else trim(p_response) end,answered_at=now() where id=p_request_id;
  update public.campaigns set revision=revision+1,updated_at=now() where id=v_request.campaign_id;
  return jsonb_build_object('status',case when p_dismiss then 'dismissed' else 'answered' end,'id',p_request_id);
end; $$;

-- -----------------------------------------------------------------------------
-- 6A. Metadados de rolagem e consulta segura de prompts para os pop-ups.
-- -----------------------------------------------------------------------------
alter table public.bpa_campaign_prompts_v21 add column if not exists attribute_label text;
alter table public.bpa_campaign_prompts_v21 add column if not exists skill_label text;

create or replace function public.bpa_v22_create_prompt(
  p_campaign_id uuid,p_event_type text,p_visibility text,p_target_user_id uuid,p_prompt text,
  p_options jsonb default '[]'::jsonb,p_die_sides integer default 20,p_difficulty integer default 10,
  p_attribute_label text default null,p_skill_label text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_created jsonb; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  if p_attribute_label is not null and char_length(p_attribute_label)>40 then raise exception 'Nome de atributo inválido.'; end if;
  if p_skill_label is not null and char_length(p_skill_label)>50 then raise exception 'Nome de perícia inválido.'; end if;
  v_created:=public.bpa_v21_create_prompt(p_campaign_id,p_event_type,p_visibility,p_target_user_id,p_prompt,p_options,p_die_sides,p_difficulty);
  v_id:=(v_created->>'id')::uuid;
  update public.bpa_campaign_prompts_v21 set attribute_label=coalesce(nullif(trim(p_attribute_label),''),'Atributo'),
    skill_label=nullif(trim(p_skill_label),'') where id=v_id;
  update public.campaigns set revision=revision+1,updated_at=now() where id=p_campaign_id;
  return v_created||jsonb_build_object('attribute_label',coalesce(nullif(trim(p_attribute_label),''),'Atributo'),'skill_label',nullif(trim(p_skill_label),''));
end; $$;

create or replace function public.bpa_v22_get_prompts(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_base jsonb; v_result jsonb:='[]'::jsonb; v_row jsonb; v_id uuid; v_attr text; v_skill text; v_counts jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito à companhia.'; end if;
  v_base:=public.bpa_v21_get_prompts(p_campaign_id);
  for v_row in select value from jsonb_array_elements(coalesce(v_base,'[]'::jsonb)) loop
    v_id:=(v_row->>'id')::uuid;
    select attribute_label,skill_label into v_attr,v_skill from public.bpa_campaign_prompts_v21 where id=v_id;
    select coalesce(jsonb_object_agg(option_key,n),'{}'::jsonb) into v_counts
      from (select r.option_key,count(*)::integer n from public.bpa_campaign_prompt_responses_v21 r
        where r.prompt_id=v_id and r.option_key is not null group by r.option_key) q;
    v_row:=v_row||jsonb_build_object('attribute_label',coalesce(v_attr,'Atributo'),'skill_label',v_skill,'vote_counts',v_counts);
    v_result:=v_result||jsonb_build_array(v_row);
  end loop;
  return v_result;
end; $$;

-- Resposta ao pedido de ajuda e eventual rolagem secreta numa única transação.
create or replace function public.bpa_v22_respond_combat_help_full(
  p_request_id uuid,p_response text,p_roll_instruction text default null,
  p_die_sides integer default 20,p_difficulty integer default 10,
  p_attribute_label text default 'Sorte',p_skill_label text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_request public.bpa_campaign_combat_help_v22%rowtype; v_campaign public.campaigns%rowtype; v_prompt jsonb;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  if p_response is null or char_length(trim(p_response)) not between 2 and 800 then raise exception 'A resposta deve ter entre 2 e 800 caracteres.'; end if;
  select * into v_request from public.bpa_campaign_combat_help_v22 where id=p_request_id for update;
  if not found then raise exception 'Solicitação não encontrada.'; end if;
  select * into v_campaign from public.campaigns where id=v_request.campaign_id for update;
  if v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode responder a esta solicitação.'; end if;
  if v_request.status<>'open' then raise exception 'Esta solicitação já foi respondida.'; end if;
  if nullif(trim(p_roll_instruction),'') is not null then
    v_prompt:=public.bpa_v22_create_prompt(v_request.campaign_id,'roll','secret',v_request.requester_id,trim(p_roll_instruction),'[]'::jsonb,p_die_sides,p_difficulty,p_attribute_label,p_skill_label);
  end if;
  update public.bpa_campaign_combat_help_v22 set status='answered',response_text=trim(p_response),answered_at=now() where id=p_request_id;
  update public.campaigns set revision=revision+1,updated_at=now() where id=v_request.campaign_id;
  return jsonb_build_object('status','answered','id',p_request_id,'roll_prompt',v_prompt);
end; $$;

-- -----------------------------------------------------------------------------
-- 7. Privilégios explícitos: somente RPCs SECURITY DEFINER são mutáveis.
-- -----------------------------------------------------------------------------
revoke all on function public.bpa_v22_assign_lobby_character(uuid,uuid) from public,anon;
revoke all on function public.bpa_v22_delete_lobby_character(uuid,uuid) from public,anon;
revoke all on function public.bpa_v22_start_adventure(uuid) from public,anon;
revoke all on function public.bpa_v22_get_story_segment_status(uuid) from public,anon;
revoke all on function public.bpa_v22_ack_story_segment(uuid,integer,integer) from public,anon;
revoke all on function public.bpa_v22_host_skip_story_segment(uuid) from public,anon;
revoke all on function public.bpa_v22_get_tiebreak_status(uuid) from public,anon;
revoke all on function public.bpa_v22_record_tiebreak_roll(uuid) from public,anon;
revoke all on function public.bpa_v22_create_map_proposal(uuid,text,text) from public,anon;
revoke all on function public.bpa_v22_get_map_proposal(uuid) from public,anon;
revoke all on function public.bpa_v22_vote_map_proposal(uuid,text,text) from public,anon;
revoke all on function public.bpa_v22_resolve_map_action_tie(uuid,text) from public,anon;
revoke all on function public.bpa_v20_apply_snapshot(uuid,jsonb) from public,anon,authenticated;
revoke all on function public.bpa_v20_apply_snapshot_unlocked(uuid,jsonb) from public,anon,authenticated;

grant execute on function public.bpa_v22_assign_lobby_character(uuid,uuid) to authenticated;
grant execute on function public.bpa_v22_delete_lobby_character(uuid,uuid) to authenticated;
grant execute on function public.bpa_v22_start_adventure(uuid) to authenticated;
grant execute on function public.bpa_v22_get_story_segment_status(uuid) to authenticated;
grant execute on function public.bpa_v22_ack_story_segment(uuid,integer,integer) to authenticated;
grant execute on function public.bpa_v22_host_skip_story_segment(uuid) to authenticated;
grant execute on function public.bpa_v22_get_tiebreak_status(uuid) to authenticated;
grant execute on function public.bpa_v22_record_tiebreak_roll(uuid) to authenticated;
grant execute on function public.bpa_v22_create_map_proposal(uuid,text,text) to authenticated;
grant execute on function public.bpa_v22_get_map_proposal(uuid) to authenticated;
grant execute on function public.bpa_v22_vote_map_proposal(uuid,text,text) to authenticated;
grant execute on function public.bpa_v22_resolve_map_action_tie(uuid,text) to authenticated;
grant execute on function public.bpa_v20_apply_snapshot(uuid,jsonb) to authenticated;

revoke all on function public.bpa_v22_request_combat_help(uuid,text) from public,anon;
revoke all on function public.bpa_v22_get_combat_help_requests(uuid) from public,anon;
revoke all on function public.bpa_v22_respond_combat_help(uuid,text,boolean) from public,anon;
revoke all on function public.bpa_v22_respond_combat_help_full(uuid,text,text,integer,integer,text,text) from public,anon;
grant execute on function public.bpa_v22_request_combat_help(uuid,text) to authenticated;
grant execute on function public.bpa_v22_get_combat_help_requests(uuid) to authenticated;
grant execute on function public.bpa_v22_respond_combat_help(uuid,text,boolean) to authenticated;
grant execute on function public.bpa_v22_respond_combat_help_full(uuid,text,text,integer,integer,text,text) to authenticated;
revoke all on function public.bpa_v22_create_prompt(uuid,text,text,uuid,text,jsonb,integer,integer,text,text) from public,anon;
revoke all on function public.bpa_v22_get_prompts(uuid) from public,anon;
grant execute on function public.bpa_v22_create_prompt(uuid,text,text,uuid,text,jsonb,integer,integer,text,text) to authenticated;
grant execute on function public.bpa_v22_get_prompts(uuid) to authenticated;

-- Incrementar revision da campanha também notifica clientes para leituras/ack/votos,
-- sem exigir uma nova tabela na publicação supabase_realtime.
