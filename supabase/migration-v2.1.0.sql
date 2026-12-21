-- BATALHA POR AETHRA · MIGRAÇÃO v2.1.0
-- Classes simplificadas, artes das classes, sala de espera, votações/testes direcionados,
-- recarga de habilidades por 5 turnos e permissões necessárias.
-- Executar UMA vez depois de migration-v2.0.0.sql no banco exclusivo de Batalha por Aethra.
-- Nunca execute este arquivo no projeto Reino de Aethra.

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Oito classes com chaves internas estáveis para preservar fichas existentes.
-- guardiao=Guerreiro; arcanista=Arcano; explorador=Patrulheiro;
-- duelista=Assassino; oraculo=Clérigo; artifice=Invocador.
-- -----------------------------------------------------------------------------
alter table public.characters drop constraint if exists characters_class_key_check;
alter table public.characters add constraint characters_class_key_check
  check (class_key in ('guardiao','paladino','arcanista','explorador','duelista','oraculo','artifice','druida'));

alter table public.character_item_catalog_v12 drop constraint if exists character_item_catalog_v12_class_key_check;
alter table public.character_item_catalog_v12 add constraint character_item_catalog_v12_class_key_check
  check (class_key is null or class_key in ('guardiao','paladino','arcanista','explorador','duelista','oraculo','artifice','druida'));

alter table public.character_ability_catalog_v12 drop constraint if exists character_ability_catalog_v12_class_key_check;
alter table public.character_ability_catalog_v12 add constraint character_ability_catalog_v12_class_key_check
  check (class_key in ('guardiao','paladino','arcanista','explorador','duelista','oraculo','artifice','druida'));

create or replace function public.bpa_derive_character_stats_v11(p_class_key text, p_attributes jsonb)
returns jsonb language plpgsql immutable set search_path=public,pg_temp as $$
declare
  v_con integer := floor(((p_attributes->>'constituicao')::numeric - 10) / 2)::integer;
  v_dex integer := floor(((p_attributes->>'destreza')::numeric - 10) / 2)::integer;
  v_resource_attribute text; v_resource_base integer; v_resource_multiplier integer := 1;
  v_base_hp integer; v_base_ac integer; v_resource_mod integer; v_hp integer; v_ac integer; v_resource integer;
  v_resource_name text; v_saves jsonb;
begin
  if not public.bpa_valid_attributes_v11(p_attributes) then raise exception 'A distribuição de atributos não é válida.'; end if;
  case p_class_key
    when 'guardiao' then v_base_hp:=14; v_base_ac:=14; v_resource_name:='Vigor'; v_resource_base:=4; v_resource_attribute:='forca'; v_saves:='["forca","constituicao"]'::jsonb;
    when 'paladino' then v_base_hp:=13; v_base_ac:=13; v_resource_name:='Fé'; v_resource_base:=5; v_resource_attribute:='carisma'; v_saves:='["forca","carisma"]'::jsonb;
    when 'arcanista' then v_base_hp:=10; v_base_ac:=10; v_resource_name:='Essência'; v_resource_base:=6; v_resource_attribute:='inteligencia'; v_resource_multiplier:=2; v_saves:='["inteligencia","sabedoria"]'::jsonb;
    when 'explorador' then v_base_hp:=12; v_base_ac:=12; v_resource_name:='Foco'; v_resource_base:=4; v_resource_attribute:='destreza'; v_saves:='["destreza","sabedoria"]'::jsonb;
    when 'oraculo' then v_base_hp:=12; v_base_ac:=11; v_resource_name:='Fé'; v_resource_base:=6; v_resource_attribute:='sabedoria'; v_resource_multiplier:=2; v_saves:='["sabedoria","carisma"]'::jsonb;
    when 'duelista' then v_base_hp:=11; v_base_ac:=12; v_resource_name:='Ímpeto'; v_resource_base:=4; v_resource_attribute:='destreza'; v_saves:='["forca","destreza"]'::jsonb;
    when 'artifice' then v_base_hp:=11; v_base_ac:=11; v_resource_name:='Essência'; v_resource_base:=6; v_resource_attribute:='inteligencia'; v_resource_multiplier:=2; v_saves:='["constituicao","inteligencia"]'::jsonb;
    when 'druida' then v_base_hp:=11; v_base_ac:=11; v_resource_name:='Essência'; v_resource_base:=6; v_resource_attribute:='sabedoria'; v_resource_multiplier:=2; v_saves:='["sabedoria","inteligencia"]'::jsonb;
    else raise exception 'Classe desconhecida.';
  end case;
  v_resource_mod:=floor(((p_attributes->>v_resource_attribute)::numeric-10)/2)::integer;
  v_hp:=greatest(1,v_base_hp+v_con*2);
  v_ac:=greatest(v_base_ac-1,least(v_base_ac+3,v_base_ac+v_dex));
  v_resource:=greatest(1,v_resource_base+v_resource_mod*v_resource_multiplier);
  return jsonb_build_object('hp_max',v_hp,'hp_current',v_hp,'armor_class',v_ac,'initiative',v_dex,'speed',9,
    'resource_name',v_resource_name,'resource_max',v_resource,'resource_current',v_resource,'proficiency_bonus',2,'saving_throws',v_saves);
end; $$;

-- Substitui a RPC para aceitar Paladino e Druida, preservando a progressão existente.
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
  v_portrait:=case p_class_key
    when 'arcanista' then 'assets/portraits/hero-arcanist.webp'
    when 'oraculo' then 'assets/portraits/hero-oracle.webp'
    when 'explorador' then 'assets/portraits/hero-navigator.webp'
    when 'duelista' then 'assets/miniatures/classes/assassin.png'
    when 'paladino' then 'assets/miniatures/classes/paladin.png'
    when 'artifice' then 'assets/miniatures/classes/summoner.png'
    when 'druida' then 'assets/miniatures/classes/druid.png'
    else 'assets/miniatures/classes/warrior.png' end;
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
    if v_character.level<>1 or v_progress.xp_total<>0 or exists(select 1 from public.campaign_members where character_id=p_character_id) then
      raise exception 'A classe só pode ser alterada no nível 1, antes de ganhar XP e antes de entrar em uma campanha.';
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

-- Novos equipamentos iniciais e habilidades simples para as classes novas.
insert into public.character_item_catalog_v12(item_key,name,description,item_type,rarity,slot_key,cost,sell_value,attack_bonus,armor_bonus,attribute_bonus,heal_amount,resource_restore,class_key,starter_quantity)
values
('weapon_paladin_mace','Maça do juramento','Arma equilibrada com um símbolo de proteção.','weapon','common','weapon',30,12,1,0,'{"carisma":1}',0,0,'paladino',1),
('armor_paladin_mail','Cota do juramento','Armadura resistente de placas e couro.','armor','uncommon','armor',80,30,0,2,'{}',0,0,'paladino',0),
('weapon_druid_staff','Cajado vivo','Cajado de madeira ancestral, bom para canalizar natureza.','weapon','common','weapon',25,10,1,0,'{"sabedoria":1}',0,0,'druida',1),
('armor_druid_hide','Manto de casca','Proteção flexível de couro e fibras naturais.','armor','uncommon','armor',58,22,0,1,'{"sabedoria":1}',0,0,'druida',0)
on conflict(item_key) do update set name=excluded.name,description=excluded.description,cost=excluded.cost,sell_value=excluded.sell_value,
  attack_bonus=excluded.attack_bonus,armor_bonus=excluded.armor_bonus,attribute_bonus=excluded.attribute_bonus,class_key=excluded.class_key,starter_quantity=excluded.starter_quantity,active=true;

insert into public.character_ability_catalog_v12(ability_key,class_key,name,description,ability_type,level_required,point_cost,resource_cost,cooldown,effect)
values
('paladin_oath_guard','paladino','Juramento protetor','Reduz o próximo dano recebido por um aliado.','passive',1,0,0,'Sempre ativo','{"damage_reduction":2}'),
('paladin_smite','paladino','Golpe sagrado','Um golpe reforçado por energia sagrada.','active',2,1,2,'5 turnos','{"damage":8,"damage_type":"radiant"}'),
('paladin_aura','paladino','Aura de amparo','Protege um aliado contra o próximo impacto.','support',4,1,3,'5 turnos','{"shield":5,"range":6}'),
('paladin_vow','paladino','Voto inabalável','Fortalece a defesa quando está ferido.','active',6,1,4,'5 turnos','{"damage_reduction":6,"trigger":"hp_below_30_percent"}'),
('druid_nature_sense','druida','Sentido da natureza','Reconhece sinais naturais e perigos próximos.','passive',1,0,0,'Sempre ativo','{"advantage_skill":"natureza|sobrevivencia"}'),
('druid_thorn','druida','Espinhos despertos','Raízes e espinhos atingem um inimigo.','active',2,1,2,'5 turnos','{"damage":7,"damage_type":"nature"}'),
('druid_bloom','druida','Florescer vital','Energia natural recupera a vida de um aliado.','support',4,1,3,'5 turnos','{"healing":9,"range":6}'),
('druid_roots','druida','Raízes guardiãs','Raízes protegem um aliado de um golpe.','support',6,1,4,'5 turnos','{"damage_reduction":5,"range":6}'),
('oracle_self_mending','oraculo','Prece de si mesmo','O Clérigo restaura a própria vitalidade.','support',1,0,1,'5 turnos','{"healing":8,"self_only":true}'),
('oracle_resurrection','oraculo','Ressurreição','Ergue um aliado caído com 8 pontos de vida. Requer nível 10.','support',10,2,6,'5 turnos','{"healing":8,"revive":true,"range":6}')
on conflict(ability_key) do update set class_key=excluded.class_key,name=excluded.name,description=excluded.description,ability_type=excluded.ability_type,
  level_required=excluded.level_required,point_cost=excluded.point_cost,resource_cost=excluded.resource_cost,cooldown=excluded.cooldown,effect=excluded.effect,active=true;

-- Garante a cura própria básica a todos os Clérigos já existentes; novas fichas
-- recebem a habilidade pela rotina save_character_v11.
insert into public.character_ability_unlocks_v12(character_id,owner_id,ability_key)
select c.id,c.owner_id,'oracle_self_mending' from public.characters c
where c.class_key='oraculo'
on conflict(character_id,ability_key) do nothing;

-- O efeito de cura do combate existente já coloca alive=true, inclusive se PV estavam em zero.
-- Para a habilidade do Clérigo, o alvo precisa estar caído e recebe exatamente a cura definida.

-- -----------------------------------------------------------------------------
-- 2. Recarga de 5 turnos próprios por habilidade ativa (compatível com o motor v1.5).
-- O legado já controla ataque/defesa/efeitos; o wrapper administra recarga e contador.
-- -----------------------------------------------------------------------------
do $$ begin
  if to_regprocedure('public.bpa_combat_player_action_v15(uuid,text,text,text)') is not null
     and to_regprocedure('public.bpa_combat_player_action_v15_legacy(uuid,text,text,text)') is null then
    alter function public.bpa_combat_player_action_v15(uuid,text,text,text) rename to bpa_combat_player_action_v15_legacy;
  end if;
end $$;

create or replace function public.bpa_combat_player_action_v15(p_campaign_id uuid,p_action text,p_target_id text default null,p_ability_key text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_row public.bpa_campaign_combats_v15%rowtype; v_state jsonb; v_order jsonb; v_players jsonb; v_actor jsonb; v_player jsonb; v_ability jsonb;
  v_idx integer; v_player_idx integer; v_turn integer; v_ready integer; v_cooldowns jsonb; v_result jsonb; v_player_after jsonb;
begin
  if auth.uid() is null then raise exception 'Faça login para agir no combate.'; end if;
  select * into v_row from public.bpa_campaign_combats_v15 where campaign_id=p_campaign_id for update;
  if not found or v_row.status<>'active' then raise exception 'Nenhum combate ativo.'; end if;
  v_state:=v_row.state; v_order:=v_state->'turn_order'; v_players:=v_state->'participants'; v_idx:=coalesce((v_state->>'active_index')::integer,0); v_actor:=v_order->v_idx;
  if v_actor->>'kind'<>'player' or v_actor->>'user_id'<>auth.uid()::text then raise exception 'Ainda não é o seu turno.'; end if;
  select (p.ordinality-1)::integer,p.value into v_player_idx,v_player
  from jsonb_array_elements(v_players) with ordinality p(value,ordinality)
  where p.value->>'character_id'=v_actor->>'actor_id' and p.value->>'user_id'=auth.uid()::text limit 1;
  if v_player is null then raise exception 'Personagem ativo não encontrado.'; end if;
  v_turn:=coalesce((v_player->>'turn_count')::integer,0);
  v_cooldowns:=coalesce(v_player->'ability_cooldowns','{}'::jsonb);
  if p_action='ability' then
    select a.value into v_ability from jsonb_array_elements(coalesce(v_player->'abilities','[]'::jsonb)) a(value)
      where a.value->>'ability_key'=p_ability_key limit 1;
    if v_ability is null then raise exception 'Habilidade não desbloqueada ou indisponível.'; end if;
    if coalesce((v_ability->'effect'->>'self_only')::boolean,false) then
      p_target_id:=v_player->>'character_id';
    elsif coalesce((v_ability->'effect'->>'revive')::boolean,false) then
      if p_target_id is null or p_target_id=v_player->>'character_id' then raise exception 'Escolha um aliado caído para ressuscitar.'; end if;
      if not exists(select 1 from jsonb_array_elements(v_players) a(value) where a.value->>'character_id'=p_target_id and coalesce((a.value->>'hp_current')::integer,0)<=0) then
        raise exception 'Ressurreição só pode ser usada em um aliado caído.';
      end if;
    elsif coalesce((v_ability->'effect'->>'healing')::integer,coalesce((v_ability->'effect'->>'heal')::integer,0))>0 then
      if p_target_id is not null and not exists(select 1 from jsonb_array_elements(v_players) a(value) where a.value->>'character_id'=p_target_id and coalesce((a.value->>'hp_current')::integer,0)>0) then
        raise exception 'A cura comum só pode ser usada em um aliado que ainda esteja consciente. Use Ressurreição em um aliado caído.';
      end if;
    end if;
    v_ready:=coalesce((v_cooldowns->>p_ability_key)::integer,0);
    if v_turn < v_ready then raise exception 'Esta habilidade ficará pronta após mais % turno(s) seu(s).',v_ready-v_turn; end if;
    -- Libera o marcador legado; a recarga efetiva passa a ser controlada por ability_cooldowns.
    v_player:=jsonb_set(v_player,'{used_abilities}','[]'::jsonb,true);
    v_players:=jsonb_set(v_players,array[v_player_idx::text],v_player,false);
    v_state:=jsonb_set(v_state,'{participants}',v_players,true);
    update public.bpa_campaign_combats_v15 set state=v_state,updated_at=now() where campaign_id=p_campaign_id;
  end if;
  v_result:=public.bpa_combat_player_action_v15_legacy(p_campaign_id,p_action,p_target_id,p_ability_key);
  if p_action in ('attack','defend','ability','potion','pass') then
    select * into v_row from public.bpa_campaign_combats_v15 where campaign_id=p_campaign_id for update;
    v_state:=v_row.state; v_players:=v_state->'participants';
    select (p.ordinality-1)::integer,p.value into v_player_idx,v_player
    from jsonb_array_elements(v_players) with ordinality p(value,ordinality)
    where p.value->>'character_id'=v_actor->>'actor_id' and p.value->>'user_id'=auth.uid()::text limit 1;
    if v_player is not null then
      v_turn:=coalesce((v_player->>'turn_count')::integer,0)+1;
      v_player:=jsonb_set(v_player,'{turn_count}',to_jsonb(v_turn),true);
      v_cooldowns:=coalesce(v_player->'ability_cooldowns','{}'::jsonb);
      if p_action='ability' then v_cooldowns:=jsonb_set(v_cooldowns,array[p_ability_key],to_jsonb(v_turn+5),true); end if;
      v_player:=jsonb_set(v_player,'{ability_cooldowns}',v_cooldowns,true);
      v_player:=jsonb_set(v_player,'{used_abilities}','[]'::jsonb,true);
      v_players:=jsonb_set(v_players,array[v_player_idx::text],v_player,false);
      v_state:=jsonb_set(v_state,'{participants}',v_players,true);
      update public.bpa_campaign_combats_v15 set state=v_state,updated_at=now() where campaign_id=p_campaign_id;
    end if;
  end if;
  return v_result;
end; $$;
revoke all on function public.bpa_combat_player_action_v15(uuid,text,text,text) from public,anon;
grant execute on function public.bpa_combat_player_action_v15(uuid,text,text,text) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Arte das oito classes em Storage. Cada usuário gerencia seus próprios arquivos;
-- a arte do anfitrião fica visível aos participantes da campanha.
-- -----------------------------------------------------------------------------
create table if not exists public.bpa_class_art_v21(
  owner_id uuid not null references auth.users(id) on delete cascade,
  class_key text not null check(class_key in ('guardiao','paladino','arcanista','explorador','duelista','oraculo','artifice','druida')),
  profile_path text,
  miniature_path text,
  updated_at timestamptz not null default now(),
  primary key(owner_id,class_key)
);
alter table public.bpa_class_art_v21 enable row level security;
drop policy if exists bpa_class_art_read_v21 on public.bpa_class_art_v21;
create policy bpa_class_art_read_v21 on public.bpa_class_art_v21 for select to authenticated using (
  owner_id=auth.uid() or exists(select 1 from public.campaign_members cm join public.campaigns c on c.id=cm.campaign_id
    where cm.user_id=auth.uid() and c.created_by=bpa_class_art_v21.owner_id)
);
drop policy if exists bpa_class_art_insert_v21 on public.bpa_class_art_v21;
create policy bpa_class_art_insert_v21 on public.bpa_class_art_v21 for insert to authenticated with check(owner_id=auth.uid());
drop policy if exists bpa_class_art_update_v21 on public.bpa_class_art_v21;
create policy bpa_class_art_update_v21 on public.bpa_class_art_v21 for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists bpa_class_art_delete_v21 on public.bpa_class_art_v21;
create policy bpa_class_art_delete_v21 on public.bpa_class_art_v21 for delete to authenticated using(owner_id=auth.uid());
grant select,insert,update,delete on public.bpa_class_art_v21 to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('bpa-class-art-v21','bpa-class-art-v21',true,4194304,array['image/png','image/jpeg','image/webp'])
on conflict(id) do update set public=true,file_size_limit=4194304,allowed_mime_types=array['image/png','image/jpeg','image/webp'];
drop policy if exists bpa_class_art_storage_read_v21 on storage.objects;
create policy bpa_class_art_storage_read_v21 on storage.objects for select to authenticated using(bucket_id='bpa-class-art-v21');
drop policy if exists bpa_class_art_storage_insert_v21 on storage.objects;
create policy bpa_class_art_storage_insert_v21 on storage.objects for insert to authenticated with check(bucket_id='bpa-class-art-v21' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists bpa_class_art_storage_update_v21 on storage.objects;
create policy bpa_class_art_storage_update_v21 on storage.objects for update to authenticated using(bucket_id='bpa-class-art-v21' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='bpa-class-art-v21' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists bpa_class_art_storage_delete_v21 on storage.objects;
create policy bpa_class_art_storage_delete_v21 on storage.objects for delete to authenticated using(bucket_id='bpa-class-art-v21' and (storage.foldername(name))[1]=auth.uid()::text);

-- Permite criar a sala antes da ficha do anfitrião. Todos os integrantes, inclusive o host,
-- vinculam personagem e marcam Pronto na sala de espera.
create or replace function public.create_campaign(p_title text, p_character_id uuid default null)
returns table(campaign_id uuid, invite_code text)
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign_id uuid; v_code text; v_character public.characters%rowtype; v_summary jsonb;
begin
  if auth.uid() is null then raise exception 'Faça login antes de criar uma campanha.'; end if;
  if p_title is null or char_length(trim(p_title)) not between 1 and 48 then raise exception 'O nome da campanha deve ter entre 1 e 48 caracteres.'; end if;
  if p_character_id is not null then
    select * into v_character from public.characters where id=p_character_id and owner_id=auth.uid();
    if not found then raise exception 'O personagem selecionado não pertence à sua conta.'; end if;
    v_summary:=jsonb_build_object('name',v_character.name,'class_key',v_character.class_key,'level',v_character.level,'portrait',v_character.portrait,
      'ancestry_key',v_character.ancestry_key,'attributes',v_character.attributes,'derived_stats',v_character.derived_stats);
  else
    v_summary:=jsonb_build_object('name','Anfitrião sem ficha','class_key',null,'level',1);
  end if;
  loop
    v_code:='BPA-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
    exit when not exists(select 1 from public.campaigns c where c.code=v_code);
  end loop;
  insert into public.campaigns(code,title,created_by) values(v_code,trim(p_title),auth.uid()) returning id into v_campaign_id;
  insert into public.campaign_members(campaign_id,user_id,character_id,character_summary,role,lobby_ready)
  values(v_campaign_id,auth.uid(),p_character_id,v_summary,'host',false);
  return query select v_campaign_id,v_code;
end; $$;
revoke all on function public.create_campaign(text,uuid) from public,anon;
grant execute on function public.create_campaign(text,uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Sala de espera com ficha opcional ao entrar. O anfitrião só inicia quando
-- todos os membros possuem personagem e marcaram Pronto.
-- -----------------------------------------------------------------------------
alter table public.campaign_members alter column character_id drop not null;
alter table public.campaign_members add column if not exists lobby_ready boolean not null default false;

create or replace function public.bpa_v21_join_campaign_waiting(p_code text)
returns table(campaign_id uuid,invite_code text)
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_count integer;
begin
  if auth.uid() is null then raise exception 'Faça login para entrar na campanha.'; end if;
  select * into v_campaign from public.campaigns where code=upper(trim(p_code));
  if not found then raise exception 'Código de campanha não encontrado.'; end if;
  if v_campaign.status<>'lobby' then raise exception 'A campanha já começou e não aceita novos jogadores.'; end if;
  if exists(select 1 from public.campaign_members where campaign_id=v_campaign.id and user_id=auth.uid()) then
    return query select v_campaign.id,v_campaign.code; return;
  end if;
  select count(*) into v_count from public.campaign_members where campaign_id=v_campaign.id;
  if v_count>=6 then raise exception 'A companhia já atingiu o limite de seis integrantes.'; end if;
  insert into public.campaign_members(campaign_id,user_id,character_id,character_summary,role,lobby_ready)
  values(v_campaign.id,auth.uid(),null,jsonb_build_object('name','Aventureiro sem ficha','class_key',null,'level',1),'player',false);
  return query select v_campaign.id,v_campaign.code;
end; $$;

create or replace function public.bpa_v21_assign_lobby_character(p_campaign_id uuid,p_character_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_character public.characters%rowtype; v_member public.campaign_members%rowtype;
begin
  if auth.uid() is null then raise exception 'Faça login para escolher sua ficha.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  if not found or v_campaign.status<>'lobby' then raise exception 'A ficha só pode ser escolhida na sala de espera.'; end if;
  select * into v_member from public.campaign_members where campaign_id=p_campaign_id and user_id=auth.uid() for update;
  if not found then raise exception 'Você não pertence a esta companhia.'; end if;
  select * into v_character from public.characters where id=p_character_id and owner_id=auth.uid();
  if not found then raise exception 'A ficha selecionada não pertence à sua conta.'; end if;
  update public.campaign_members set character_id=v_character.id,lobby_ready=false,
    character_summary=jsonb_build_object('name',v_character.name,'class_key',v_character.class_key,'level',v_character.level,'portrait',v_character.portrait,
      'ancestry_key',v_character.ancestry_key,'attributes',v_character.attributes,'derived_stats',v_character.derived_stats)
  where id=v_member.id;
  return jsonb_build_object('assigned',true,'character_id',v_character.id,'name',v_character.name);
end; $$;

create or replace function public.bpa_v21_set_lobby_ready(p_campaign_id uuid,p_ready boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_member public.campaign_members%rowtype;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  if not found or v_campaign.status<>'lobby' then raise exception 'A prontidão só pode ser alterada na sala de espera.'; end if;
  select * into v_member from public.campaign_members where campaign_id=p_campaign_id and user_id=auth.uid() for update;
  if not found then raise exception 'Integrante não encontrado.'; end if;
  if coalesce(p_ready,false) and v_member.character_id is null then raise exception 'Crie ou selecione sua ficha antes de marcar Pronto.'; end if;
  update public.campaign_members set lobby_ready=coalesce(p_ready,false) where id=v_member.id;
  return public.bpa_v21_get_lobby_status(p_campaign_id);
end; $$;

create or replace function public.bpa_v21_get_lobby_status(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_host boolean; v_members jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito à companhia.'; end if;
  select (created_by=auth.uid()) into v_host from public.campaigns where id=p_campaign_id;
  select coalesce(jsonb_agg(jsonb_build_object('user_id',cm.user_id,'role',cm.role,'character_id',cm.character_id,
    'character_summary',cm.character_summary,'lobby_ready',cm.lobby_ready,'joined_at',cm.joined_at) order by cm.joined_at),'[]'::jsonb)
  into v_members from public.campaign_members cm where cm.campaign_id=p_campaign_id;
  return jsonb_build_object('is_host',coalesce(v_host,false),'members',v_members,
    'ready_count',(select count(*) from public.campaign_members where campaign_id=p_campaign_id and lobby_ready=true and character_id is not null),
    'member_count',(select count(*) from public.campaign_members where campaign_id=p_campaign_id),
    'assigned_count',(select count(*) from public.campaign_members where campaign_id=p_campaign_id and character_id is not null));
end; $$;

create or replace function public.bpa_v21_start_campaign(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_missing integer; v_unready integer; v_session jsonb; v_story jsonb;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode iniciar a campanha.'; end if;
  if v_campaign.status<>'lobby' then raise exception 'A campanha não está mais na sala de espera.'; end if;
  select count(*) filter(where character_id is null),count(*) filter(where lobby_ready=false) into v_missing,v_unready
    from public.campaign_members where campaign_id=p_campaign_id;
  if v_missing>0 then raise exception 'Ainda há jogador(es) sem ficha. Todos devem criar ou selecionar um personagem.'; end if;
  if v_unready>0 then raise exception 'Aguarde todos os jogadores marcarem Pronto.'; end if;
  v_session:=public.bpa_v19_start_session(p_campaign_id,'Sessão 1');
  v_story:=public.bpa_start_story_v13(p_campaign_id);
  return jsonb_build_object('started',true,'session',v_session,'story',v_story);
end; $$;

-- -----------------------------------------------------------------------------
-- 5. Votações e testes direcionados, públicos ou secretos.
-- -----------------------------------------------------------------------------
create table if not exists public.bpa_campaign_prompts_v21(
  id uuid primary key default gen_random_uuid(),campaign_id uuid not null references public.campaigns(id) on delete cascade,
  created_by uuid not null references auth.users(id),target_user_id uuid references auth.users(id) on delete cascade,
  event_type text not null check(event_type in ('vote','roll')),
  visibility text not null default 'public' check(visibility in ('public','secret')),
  prompt text not null check(char_length(trim(prompt)) between 1 and 500),
  options jsonb not null default '[]'::jsonb,
  die_sides integer not null default 20 check(die_sides in (4,6,8,10,12,20,100)),
  difficulty integer not null default 10 check(difficulty between 1 and 100),
  status text not null default 'open' check(status in ('open','resolved','tie')),
  result_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),resolved_at timestamptz
);
create table if not exists public.bpa_campaign_prompt_responses_v21(
  id uuid primary key default gen_random_uuid(),prompt_id uuid not null references public.bpa_campaign_prompts_v21(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,option_key text,roll_value integer,total integer,success boolean,created_at timestamptz not null default now(),
  unique(prompt_id,user_id)
);
create index if not exists bpa_prompt_campaign_v21_idx on public.bpa_campaign_prompts_v21(campaign_id,created_at desc);
alter table public.bpa_campaign_prompts_v21 enable row level security;
alter table public.bpa_campaign_prompt_responses_v21 enable row level security;
revoke all on public.bpa_campaign_prompts_v21,public.bpa_campaign_prompt_responses_v21 from public,anon,authenticated;

grant execute on function public.bpa_v21_join_campaign_waiting(text) to authenticated;
grant execute on function public.bpa_v21_assign_lobby_character(uuid,uuid) to authenticated;
grant execute on function public.bpa_v21_set_lobby_ready(uuid,boolean) to authenticated;
grant execute on function public.bpa_v21_get_lobby_status(uuid) to authenticated;
grant execute on function public.bpa_v21_start_campaign(uuid) to authenticated;

create or replace function public.bpa_v21_create_prompt(
  p_campaign_id uuid,p_event_type text,p_visibility text,p_target_user_id uuid,p_prompt text,
  p_options jsonb default '[]'::jsonb,p_die_sides integer default 20,p_difficulty integer default 10
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode solicitar votações ou testes.'; end if;
  if v_campaign.status<>'active' then raise exception 'A campanha precisa estar ativa.'; end if;
  if p_event_type not in ('vote','roll') or p_visibility not in ('public','secret') then raise exception 'Tipo ou visibilidade inválida.'; end if;
  if coalesce(char_length(trim(p_prompt)),0) not between 1 and 500 then raise exception 'A instrução deve conter de 1 a 500 caracteres.'; end if;
  if p_target_user_id is not null and not exists(select 1 from public.campaign_members where campaign_id=p_campaign_id and user_id=p_target_user_id) then raise exception 'O jogador selecionado não pertence à companhia.'; end if;
  if p_visibility='secret' and p_target_user_id is null then raise exception 'Uma informação secreta precisa de um jogador específico.'; end if;
  if p_event_type='vote' then
    if jsonb_typeof(p_options)<>'array' or jsonb_array_length(p_options) not between 2 and 5 then raise exception 'A votação precisa ter de duas a cinco opções.'; end if;
  else
    if p_die_sides not in (4,6,8,10,12,20,100) then raise exception 'Dado não permitido.'; end if;
    if p_difficulty<1 or p_difficulty>p_die_sides then raise exception 'A dificuldade deve estar entre 1 e o número de faces do dado.'; end if;
    p_options:='[]'::jsonb;
  end if;
  insert into public.bpa_campaign_prompts_v21(campaign_id,created_by,target_user_id,event_type,visibility,prompt,options,die_sides,difficulty)
  values(p_campaign_id,auth.uid(),p_target_user_id,p_event_type,p_visibility,trim(p_prompt),coalesce(p_options,'[]'::jsonb),p_die_sides,p_difficulty) returning id into v_id;
  return jsonb_build_object('id',v_id,'created',true);
end; $$;

create or replace function public.bpa_v21_get_prompts(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_rows jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito à companhia.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'event_type',p.event_type,'visibility',p.visibility,'target_user_id',p.target_user_id,
    'prompt',p.prompt,'options',p.options,'die_sides',p.die_sides,'difficulty',p.difficulty,'status',p.status,'created_at',p.created_at,
    'my_response',r.id is not null,'my_option_key',r.option_key,'my_roll_value',r.roll_value,
    'result_json',case when p.visibility='public' or p.target_user_id=auth.uid() then p.result_json else '{}'::jsonb end)
    order by p.created_at desc),'[]'::jsonb) into v_rows
  from public.bpa_campaign_prompts_v21 p
  left join public.bpa_campaign_prompt_responses_v21 r on r.prompt_id=p.id and r.user_id=auth.uid()
  where p.campaign_id=p_campaign_id and (p.visibility='public' or p.target_user_id=auth.uid())
    and p.created_at>now()-interval '7 days';
  return v_rows;
end; $$;

create or replace function public.bpa_v21_respond_to_prompt(p_prompt_id uuid,p_option_key text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_prompt public.bpa_campaign_prompts_v21%rowtype; v_expected integer; v_count integer; v_roll integer; v_success boolean;
  v_counts jsonb; v_top integer; v_winners jsonb; v_result jsonb; v_visibility text;
begin
  if auth.uid() is null then raise exception 'Faça login para responder.'; end if;
  select * into v_prompt from public.bpa_campaign_prompts_v21 where id=p_prompt_id for update;
  if not found or not public.is_campaign_member(v_prompt.campaign_id) then raise exception 'Solicitação não encontrada.'; end if;
  if v_prompt.visibility='secret' and v_prompt.target_user_id<>auth.uid() then raise exception 'Esta é uma informação secreta destinada a outro jogador.'; end if;
  if v_prompt.target_user_id is not null and v_prompt.target_user_id<>auth.uid() then raise exception 'Somente o jogador escolhido pode responder.'; end if;
  if v_prompt.status<>'open' then raise exception 'Esta solicitação já foi encerrada.'; end if;
  if exists(select 1 from public.bpa_campaign_prompt_responses_v21 where prompt_id=p_prompt_id and user_id=auth.uid()) then raise exception 'Sua resposta já foi registrada.'; end if;
  if v_prompt.event_type='vote' then
    if not exists(select 1 from jsonb_array_elements(v_prompt.options) o(value) where o.value->>'key'=p_option_key) then raise exception 'Opção de votação inválida.'; end if;
    insert into public.bpa_campaign_prompt_responses_v21(prompt_id,user_id,option_key) values(p_prompt_id,auth.uid(),p_option_key);
  else
    v_roll:=1+floor(random()*v_prompt.die_sides)::integer;
    v_success:=v_roll>=v_prompt.difficulty;
    insert into public.bpa_campaign_prompt_responses_v21(prompt_id,user_id,roll_value,total,success)
    values(p_prompt_id,auth.uid(),v_roll,v_roll,v_success);
  end if;
  v_expected:=case when v_prompt.target_user_id is not null then 1 else (select count(*) from public.campaign_members where campaign_id=v_prompt.campaign_id) end;
  select count(*) into v_count from public.bpa_campaign_prompt_responses_v21 where prompt_id=p_prompt_id;
  if v_count>=v_expected then
    if v_prompt.event_type='vote' then
      select coalesce(max(cnt),0) into v_top from (select count(*) cnt from public.bpa_campaign_prompt_responses_v21 where prompt_id=p_prompt_id group by option_key) s;
      select coalesce(jsonb_agg(jsonb_build_object('key',option_key,'votes',cnt) order by option_key),'[]'::jsonb) into v_counts
      from (select option_key,count(*) cnt from public.bpa_campaign_prompt_responses_v21 where prompt_id=p_prompt_id group by option_key) s;
      select coalesce(jsonb_agg(option_key order by option_key),'[]'::jsonb) into v_winners
      from (select option_key,count(*) cnt from public.bpa_campaign_prompt_responses_v21 where prompt_id=p_prompt_id group by option_key having count(*)=v_top) s;
      update public.bpa_campaign_prompts_v21 set status=case when jsonb_array_length(v_winners)=1 then 'resolved' else 'tie' end,
        result_json=jsonb_build_object('counts',v_counts,'winners',v_winners,'winner',case when jsonb_array_length(v_winners)=1 then v_winners->>0 else null end),resolved_at=now()
      where id=p_prompt_id returning result_json into v_result;
    else
      select coalesce(jsonb_agg(jsonb_build_object('user_id',user_id,'roll',roll_value,'success',success) order by created_at),'[]'::jsonb) into v_result
      from public.bpa_campaign_prompt_responses_v21 where prompt_id=p_prompt_id;
      update public.bpa_campaign_prompts_v21 set status='resolved',result_json=jsonb_build_object('rolls',v_result),resolved_at=now() where id=p_prompt_id;
    end if;
  end if;
  select * into v_prompt from public.bpa_campaign_prompts_v21 where id=p_prompt_id;
  return jsonb_build_object('submitted',true,'status',v_prompt.status,'my_roll',v_roll,'success',v_success,
    'result_json',case when v_prompt.visibility='public' or v_prompt.target_user_id=auth.uid() then v_prompt.result_json else '{}'::jsonb end,
    'visibility',v_prompt.visibility);
end; $$;

revoke all on function public.bpa_v21_create_prompt(uuid,text,text,uuid,text,jsonb,integer,integer) from public,anon;
revoke all on function public.bpa_v21_get_prompts(uuid) from public,anon;
revoke all on function public.bpa_v21_respond_to_prompt(uuid,text) from public,anon;
grant execute on function public.bpa_v21_create_prompt(uuid,text,text,uuid,text,jsonb,integer,integer) to authenticated;
grant execute on function public.bpa_v21_get_prompts(uuid) to authenticated;
grant execute on function public.bpa_v21_respond_to_prompt(uuid,text) to authenticated;

-- Publicação Realtime dos novos elementos da sala de espera e dos eventos direcionados.
do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    begin alter publication supabase_realtime add table public.campaign_members; exception when duplicate_object then null; when undefined_object then null; end;
    begin alter publication supabase_realtime add table public.bpa_campaign_prompts_v21; exception when duplicate_object then null; when undefined_object then null; end;
    begin alter publication supabase_realtime add table public.bpa_campaign_prompt_responses_v21; exception when duplicate_object then null; when undefined_object then null; end;
  end if;
end $$;

comment on table public.bpa_class_art_v21 is 'Imagens de perfil e miniaturas próprias das oito classes; coleção do anfitrião compartilhada na campanha.';
comment on table public.bpa_campaign_prompts_v21 is 'Votações e testes de dados públicos ou direcionados com visibilidade controlada pelo banco.';
