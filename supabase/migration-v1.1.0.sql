-- BATALHA POR AETHRA · Migração incremental v1.1.0
-- Pré-requisito: executar supabase/schema-v1.0.sql no projeto Supabase deste jogo.
-- Não executa alterações no banco do projeto Reino de Aethra.
-- Repetível: usa IF NOT EXISTS / DROP IF EXISTS e substituição de funções.

-- 1) Mais opções de classe e campos de ficha.
alter table public.characters
  add column if not exists ancestry_key text not null default 'humano',
  add column if not exists background text not null default '',
  add column if not exists derived_stats jsonb not null default '{}'::jsonb;

alter table public.characters drop constraint if exists characters_class_key_check;
alter table public.characters
  add constraint characters_class_key_check
  check (class_key in ('guardiao','arcanista','explorador','oraculo','duelista','artifice'));

alter table public.characters drop constraint if exists characters_ancestry_key_check;
alter table public.characters
  add constraint characters_ancestry_key_check
  check (ancestry_key in ('humano','elfo','anao','draconato','meio_elfo'));

alter table public.characters drop constraint if exists characters_origin_check;
alter table public.characters add constraint characters_origin_check check (char_length(origin) <= 500);

alter table public.characters drop constraint if exists characters_background_length_check;
alter table public.characters
  add constraint characters_background_length_check
  check (char_length(background) <= 180);

-- v1.0 usava seis atributos 10. Os dados antigos já somam 60; esta rotina
-- apenas normaliza registros antigos fora do orçamento antes de aplicar a regra.
create or replace function public.bpa_valid_attributes_v11(p_attributes jsonb)
returns boolean
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_item record;
  v_total integer := 0;
  v_count integer := 0;
  v_score integer;
begin
  if p_attributes is null or jsonb_typeof(p_attributes) <> 'object' then return false; end if;
  for v_item in select key, value from jsonb_each_text(p_attributes) loop
    if v_item.key not in ('forca','destreza','constituicao','inteligencia','sabedoria','carisma') then return false; end if;
    if v_item.value !~ '^[0-9]+$' then return false; end if;
    v_score := v_item.value::integer;
    if v_score < 8 or v_score > 15 then return false; end if;
    v_total := v_total + v_score;
    v_count := v_count + 1;
  end loop;
  return v_count = 6 and v_total = 60;
end;
$$;

revoke all on function public.bpa_valid_attributes_v11(jsonb) from public;
grant execute on function public.bpa_valid_attributes_v11(jsonb) to authenticated;

update public.characters
set attributes = '{"forca":10,"destreza":10,"constituicao":10,"inteligencia":10,"sabedoria":10,"carisma":10}'::jsonb
where not public.bpa_valid_attributes_v11(attributes);

alter table public.characters drop constraint if exists characters_attributes_budget_v11_check;
alter table public.characters add constraint characters_attributes_budget_v11_check
  check (public.bpa_valid_attributes_v11(attributes));

-- 2) Cálculo oficial dos recursos iniciais no banco, sem confiar em valores enviados pelo navegador.
create or replace function public.bpa_derive_character_stats_v11(p_class_key text, p_attributes jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_con integer := floor(((p_attributes->>'constituicao')::numeric - 10) / 2)::integer;
  v_dex integer := floor(((p_attributes->>'destreza')::numeric - 10) / 2)::integer;
  v_resource_attribute text;
  v_resource_base integer;
  v_resource_multiplier integer := 1;
  v_base_hp integer;
  v_base_ac integer;
  v_resource_mod integer;
  v_hp integer;
  v_ac integer;
  v_resource integer;
  v_resource_name text;
  v_saves jsonb;
begin
  if not public.bpa_valid_attributes_v11(p_attributes) then raise exception 'A distribuição de atributos não é válida.'; end if;
  case p_class_key
    when 'guardiao' then v_base_hp:=14; v_base_ac:=14; v_resource_name:='Vigor'; v_resource_base:=4; v_resource_attribute:='forca'; v_saves:='["forca","constituicao"]'::jsonb;
    when 'arcanista' then v_base_hp:=10; v_base_ac:=10; v_resource_name:='Essência'; v_resource_base:=6; v_resource_attribute:='inteligencia'; v_resource_multiplier:=2; v_saves:='["inteligencia","sabedoria"]'::jsonb;
    when 'explorador' then v_base_hp:=12; v_base_ac:=12; v_resource_name:='Foco'; v_resource_base:=4; v_resource_attribute:='destreza'; v_saves:='["destreza","sabedoria"]'::jsonb;
    when 'oraculo' then v_base_hp:=11; v_base_ac:=11; v_resource_name:='Essência'; v_resource_base:=6; v_resource_attribute:='sabedoria'; v_resource_multiplier:=2; v_saves:='["sabedoria","carisma"]'::jsonb;
    when 'duelista' then v_base_hp:=12; v_base_ac:=12; v_resource_name:='Ímpeto'; v_resource_base:=4; v_resource_attribute:='destreza'; v_saves:='["forca","destreza"]'::jsonb;
    when 'artifice' then v_base_hp:=11; v_base_ac:=11; v_resource_name:='Engenho'; v_resource_base:=6; v_resource_attribute:='inteligencia'; v_resource_multiplier:=2; v_saves:='["constituicao","inteligencia"]'::jsonb;
    else raise exception 'Classe desconhecida.';
  end case;
  v_resource_mod := floor(((p_attributes->>v_resource_attribute)::numeric - 10) / 2)::integer;
  v_hp := greatest(1, v_base_hp + v_con * 2);
  v_ac := greatest(v_base_ac - 1, least(v_base_ac + 3, v_base_ac + v_dex));
  v_resource := greatest(1, v_resource_base + v_resource_mod * v_resource_multiplier);
  return jsonb_build_object(
    'hp_max',v_hp,'hp_current',v_hp,'armor_class',v_ac,
    'initiative',v_dex,'speed',9,'resource_name',v_resource_name,
    'resource_max',v_resource,'resource_current',v_resource,
    'proficiency_bonus',2,'saving_throws',v_saves
  );
end;
$$;

revoke all on function public.bpa_derive_character_stats_v11(text,jsonb) from public;

-- Preenche recursos derivados das fichas antigas já existentes na v1.0.
update public.characters
set derived_stats = public.bpa_derive_character_stats_v11(class_key, attributes), updated_at = now();

-- 3) Uma única RPC valida a ficha e impede que o navegador altere owner_id ou recursos calculados.
create or replace function public.save_character_v11(
  p_character_id uuid,
  p_name text,
  p_class_key text,
  p_ancestry_key text,
  p_origin text,
  p_background text,
  p_attributes jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_character public.characters%rowtype;
  v_portrait text;
begin
  if auth.uid() is null then raise exception 'Faça login para salvar um personagem.'; end if;
  if p_name is null or char_length(trim(p_name)) not between 1 and 32 then raise exception 'O nome deve ter entre 1 e 32 caracteres.'; end if;
  if p_class_key not in ('guardiao','arcanista','explorador','oraculo','duelista','artifice') then raise exception 'Classe inválida.'; end if;
  if p_ancestry_key not in ('humano','elfo','anao','draconato','meio_elfo') then raise exception 'Ancestralidade inválida.'; end if;
  if coalesce(char_length(p_origin),0) > 500 or coalesce(char_length(p_background),0) > 180 then raise exception 'O texto de origem ou passado excede o limite permitido.'; end if;
  if not public.bpa_valid_attributes_v11(p_attributes) then raise exception 'Distribua exatamente 12 pontos: atributos entre 8 e 15, totalizando 60.'; end if;

  v_portrait := case p_class_key
    when 'arcanista' then 'assets/portraits/hero-arcanist.webp'
    when 'oraculo' then 'assets/portraits/hero-oracle.webp'
    when 'explorador' then 'assets/portraits/hero-navigator.webp'
    when 'duelista' then 'assets/portraits/hero-navigator.webp'
    else 'assets/portraits/hero-forgemaster.webp'
  end;

  if p_character_id is null then
    insert into public.characters(owner_id,name,class_key,ancestry_key,origin,background,level,portrait,attributes,derived_stats)
    values(auth.uid(),trim(p_name),p_class_key,p_ancestry_key,coalesce(p_origin,''),coalesce(p_background,''),1,v_portrait,p_attributes,public.bpa_derive_character_stats_v11(p_class_key,p_attributes))
    returning * into v_character;
  else
    update public.characters
    set name=trim(p_name),class_key=p_class_key,ancestry_key=p_ancestry_key,
        origin=coalesce(p_origin,''),background=coalesce(p_background,''),portrait=v_portrait,
        attributes=p_attributes,derived_stats=public.bpa_derive_character_stats_v11(p_class_key,p_attributes),
        updated_at=now()
    where id=p_character_id and owner_id=auth.uid()
    returning * into v_character;
    if not found then raise exception 'Personagem não encontrado ou não pertence à sua conta.'; end if;
  end if;
  return to_jsonb(v_character);
end;
$$;

revoke all on function public.save_character_v11(uuid,text,text,text,text,text,jsonb) from public;
grant execute on function public.save_character_v11(uuid,text,text,text,text,text,jsonb) to authenticated;

-- 4) Histórico pessoal de testes D20. Cada jogador lê apenas as próprias rolagens.
create table if not exists public.character_rolls (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  attribute_key text not null check (attribute_key in ('forca','destreza','constituicao','inteligencia','sabedoria','carisma')),
  skill_key text check (skill_key is null or skill_key in ('acrobacia','arcanismo','atletismo','atuacao','enganacao','furtividade','historia','intimidacao','intuicao','investigacao','medicina','natureza','percepcao','persuasao','prestidigitacao','sobrevivencia')),
  rolls integer[] not null check (cardinality(rolls) between 1 and 2 and array_position(rolls, null) is null and 1 <= all(rolls) and 20 >= all(rolls)),
  natural_result integer not null check (natural_result between 1 and 20),
  bonus integer not null default 0 check (bonus between -10 and 20),
  total integer not null,
  dc integer not null check (dc between 1 and 40),
  success boolean not null,
  critical text check (critical in ('success','failure') or critical is null),
  mode text not null check (mode in ('normal','advantage','disadvantage')),
  context text not null default '' check (char_length(context) <= 120),
  created_at timestamptz not null default now(),
  constraint character_rolls_mode_roll_count_check check ((mode='normal' and cardinality(rolls)=1) or (mode in ('advantage','disadvantage') and cardinality(rolls)=2)),
  constraint character_rolls_kept_die_check check (natural_result = case mode when 'normal' then rolls[1] when 'advantage' then greatest(rolls[1],rolls[2]) else least(rolls[1],rolls[2]) end),
  constraint character_rolls_total_check check (total = natural_result + bonus),
  constraint character_rolls_outcome_check check (success = (critical='success' or (critical is null and natural_result<>1 and total>=dc))),
  constraint character_rolls_critical_check check (critical is not distinct from case when natural_result=20 then 'success' when natural_result=1 then 'failure' else null end)
);

create index if not exists character_rolls_owner_recent_idx on public.character_rolls(user_id, created_at desc);
create index if not exists character_rolls_character_recent_idx on public.character_rolls(character_id, created_at desc);
alter table public.character_rolls enable row level security;
drop policy if exists "character_rolls_select_own" on public.character_rolls;
create policy "character_rolls_select_own" on public.character_rolls for select to authenticated using (user_id=auth.uid());
drop policy if exists "character_rolls_insert_own" on public.character_rolls;
create policy "character_rolls_insert_own" on public.character_rolls for insert to authenticated
  with check (user_id=auth.uid() and exists(select 1 from public.characters c where c.id=character_id and c.owner_id=auth.uid()));
grant select, insert on public.character_rolls to authenticated;

-- 5) Novos retratos/atributos fazem parte do resumo compartilhado da campanha.
create or replace function public.create_campaign(p_title text, p_character_id uuid)
returns table(campaign_id uuid, invite_code text)
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_campaign_id uuid; v_code text; v_character public.characters%rowtype;
begin
  if auth.uid() is null then raise exception 'Faça login antes de criar uma campanha.'; end if;
  if p_title is null or char_length(trim(p_title)) < 1 or char_length(trim(p_title)) > 48 then raise exception 'O nome da campanha deve ter entre 1 e 48 caracteres.'; end if;
  select * into v_character from public.characters where id=p_character_id and owner_id=auth.uid();
  if not found then raise exception 'O personagem selecionado não pertence à sua conta.'; end if;
  loop
    v_code := 'BPA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists(select 1 from public.campaigns c where c.code=v_code);
  end loop;
  insert into public.campaigns(code,title,created_by) values(v_code,trim(p_title),auth.uid()) returning id into v_campaign_id;
  insert into public.campaign_members(campaign_id,user_id,character_id,character_summary,role)
  values(v_campaign_id,auth.uid(),v_character.id,jsonb_build_object(
    'name',v_character.name,'class_key',v_character.class_key,'level',v_character.level,'portrait',v_character.portrait,
    'ancestry_key',v_character.ancestry_key,'attributes',v_character.attributes,'derived_stats',v_character.derived_stats
  ),'host');
  return query select v_campaign_id,v_code;
end;
$$;

create or replace function public.join_campaign(p_code text, p_character_id uuid)
returns table(campaign_id uuid, invite_code text)
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_campaign public.campaigns%rowtype; v_character public.characters%rowtype; v_member_count integer;
begin
  if auth.uid() is null then raise exception 'Faça login antes de entrar em uma campanha.'; end if;
  select * into v_campaign from public.campaigns c where c.code=upper(trim(p_code));
  if not found then raise exception 'Código de campanha não encontrado.'; end if;
  if exists(select 1 from public.campaign_members cm where cm.campaign_id=v_campaign.id and cm.user_id=auth.uid()) then
    return query select v_campaign.id,v_campaign.code; return;
  end if;
  if v_campaign.status <> 'lobby' then raise exception 'Esta campanha já foi iniciada e não aceita novos integrantes.'; end if;
  select * into v_character from public.characters where id=p_character_id and owner_id=auth.uid();
  if not found then raise exception 'O personagem selecionado não pertence à sua conta.'; end if;
  select count(*) into v_member_count from public.campaign_members cm where cm.campaign_id=v_campaign.id;
  if v_member_count >= 6 then raise exception 'A companhia já atingiu o limite de 6 participantes.'; end if;
  insert into public.campaign_members(campaign_id,user_id,character_id,character_summary,role)
  values(v_campaign.id,auth.uid(),v_character.id,jsonb_build_object(
    'name',v_character.name,'class_key',v_character.class_key,'level',v_character.level,'portrait',v_character.portrait,
    'ancestry_key',v_character.ancestry_key,'attributes',v_character.attributes,'derived_stats',v_character.derived_stats
  ),'player');
  return query select v_campaign.id,v_campaign.code;
end;
$$;

revoke all on function public.create_campaign(text,uuid) from public;
grant execute on function public.create_campaign(text,uuid) to authenticated;
revoke all on function public.join_campaign(text,uuid) from public;
grant execute on function public.join_campaign(text,uuid) to authenticated;

-- Não é necessário alterar a política de update de campanhas; o estado permanece sob o anfitrião.
