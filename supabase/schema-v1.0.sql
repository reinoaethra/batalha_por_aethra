-- BATALHA POR AETHRA · Esquema inicial v1.0.0
-- Execute uma única vez no SQL Editor do Supabase.
-- Este projeto é independente do banco de dados de Reino de Aethra.
-- Use no site somente a chave pública publishable/anon. Nunca use service_role.

create extension if not exists pgcrypto;

create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(trim(name)) between 1 and 32),
  class_key text not null check (class_key in ('guardiao','arcanista','explorador','oraculo')),
  origin text not null default '' check (char_length(origin) <= 240),
  level integer not null default 1 check (level between 1 and 50),
  portrait text not null default 'assets/portraits/hero-navigator.webp',
  attributes jsonb not null default '{"forca":10,"destreza":10,"constituicao":10,"inteligencia":10,"sabedoria":10,"carisma":10}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null check (char_length(trim(title)) between 1 and 48),
  created_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'lobby' check (status in ('lobby','active','paused','completed')),
  game_state jsonb not null default '{"phase":"lobby","chapter_id":null}'::jsonb,
  revision bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaign_members (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete restrict,
  character_summary jsonb not null default '{}'::jsonb,
  role text not null default 'player' check (role in ('host','player')),
  joined_at timestamptz not null default now(),
  unique (campaign_id, user_id)
);

create index if not exists campaign_members_user_idx on public.campaign_members(user_id);
create index if not exists campaign_members_campaign_idx on public.campaign_members(campaign_id);
create index if not exists characters_owner_idx on public.characters(owner_id);

create or replace function public.is_campaign_member(p_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.campaign_members cm
    where cm.campaign_id = p_campaign_id and cm.user_id = auth.uid()
  );
$$;

-- Autoriza apenas os participantes do tópico privado correspondente à campanha.
create or replace function public.can_access_bpa_topic(p_topic text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.campaign_members cm
    where cm.user_id = auth.uid()
      and p_topic = 'bpa-campaign-' || cm.campaign_id::text
  );
$$;

alter table public.characters enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_members enable row level security;

-- Personagens: cada jogador controla as próprias fichas.
drop policy if exists "characters_select_own" on public.characters;
create policy "characters_select_own" on public.characters for select to authenticated
  using (owner_id = auth.uid());
drop policy if exists "characters_insert_own" on public.characters;
create policy "characters_insert_own" on public.characters for insert to authenticated
  with check (owner_id = auth.uid());
drop policy if exists "characters_update_own" on public.characters;
create policy "characters_update_own" on public.characters for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "characters_delete_own" on public.characters;
create policy "characters_delete_own" on public.characters for delete to authenticated
  using (owner_id = auth.uid());

-- Campanhas: leitura somente para participantes; somente o anfitrião altera o estado.
drop policy if exists "campaigns_select_members" on public.campaigns;
create policy "campaigns_select_members" on public.campaigns for select to authenticated
  using (public.is_campaign_member(id));
drop policy if exists "campaigns_delete_host" on public.campaigns;
create policy "campaigns_delete_host" on public.campaigns for delete to authenticated
  using (created_by = auth.uid());

-- Os integrantes são consultáveis pelos membros da mesma campanha.
-- Inserções e remoções passam pelas funções RPC abaixo.
drop policy if exists "members_select_campaign" on public.campaign_members;
create policy "members_select_campaign" on public.campaign_members for select to authenticated
  using (public.is_campaign_member(campaign_id));

-- Presença em tempo real apenas para quem já integra a campanha.
-- Não habilite canais públicos para estas salas.
drop policy if exists "bpa_members_read_presence" on realtime.messages;
create policy "bpa_members_read_presence" on realtime.messages for select to authenticated
  using (
    extension = 'presence'
    and public.can_access_bpa_topic((select realtime.topic()))
  );
drop policy if exists "bpa_members_write_presence" on realtime.messages;
create policy "bpa_members_write_presence" on realtime.messages for insert to authenticated
  with check (
    extension = 'presence'
    and public.can_access_bpa_topic((select realtime.topic()))
  );

create or replace function public.create_campaign(p_title text, p_character_id uuid)
returns table(campaign_id uuid, invite_code text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_campaign_id uuid;
  v_code text;
  v_character record;
begin
  if auth.uid() is null then raise exception 'Faça login antes de criar uma campanha.'; end if;
  if p_title is null or char_length(trim(p_title)) < 1 or char_length(trim(p_title)) > 48 then
    raise exception 'O nome da campanha deve ter entre 1 e 48 caracteres.';
  end if;
  select id, name, class_key, level, portrait into v_character
  from public.characters where id = p_character_id and owner_id = auth.uid();
  if not found then raise exception 'O personagem selecionado não pertence à sua conta.'; end if;

  loop
    v_code := 'BPA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.campaigns c where c.code = v_code);
  end loop;

  insert into public.campaigns(code, title, created_by)
  values (v_code, trim(p_title), auth.uid())
  returning id into v_campaign_id;

  insert into public.campaign_members(campaign_id, user_id, character_id, character_summary, role)
  values (
    v_campaign_id, auth.uid(), v_character.id,
    jsonb_build_object('name',v_character.name,'class_key',v_character.class_key,'level',v_character.level,'portrait',v_character.portrait),
    'host'
  );

  return query select v_campaign_id, v_code;
end;
$$;

create or replace function public.join_campaign(p_code text, p_character_id uuid)
returns table(campaign_id uuid, invite_code text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_campaign public.campaigns%rowtype;
  v_character record;
  v_member_count integer;
begin
  if auth.uid() is null then raise exception 'Faça login antes de entrar em uma campanha.'; end if;
  select * into v_campaign from public.campaigns c where c.code = upper(trim(p_code));
  if not found then raise exception 'Código de campanha não encontrado.'; end if;

  if exists (select 1 from public.campaign_members cm where cm.campaign_id = v_campaign.id and cm.user_id = auth.uid()) then
    return query select v_campaign.id, v_campaign.code;
    return;
  end if;
  if v_campaign.status <> 'lobby' then raise exception 'Esta campanha já foi iniciada e não aceita novos integrantes.'; end if;

  select id, name, class_key, level, portrait into v_character
  from public.characters where id = p_character_id and owner_id = auth.uid();
  if not found then raise exception 'O personagem selecionado não pertence à sua conta.'; end if;

  select count(*) into v_member_count from public.campaign_members cm where cm.campaign_id = v_campaign.id;
  if v_member_count >= 6 then raise exception 'A companhia já atingiu o limite de 6 participantes.'; end if;

  insert into public.campaign_members(campaign_id, user_id, character_id, character_summary, role)
  values (
    v_campaign.id, auth.uid(), v_character.id,
    jsonb_build_object('name',v_character.name,'class_key',v_character.class_key,'level',v_character.level,'portrait',v_character.portrait),
    'player'
  );

  return query select v_campaign.id, v_campaign.code;
end;
$$;

create or replace function public.update_campaign_state(p_campaign_id uuid, p_game_state jsonb, p_status text default null)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_revision bigint;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  if p_game_state is null or pg_column_size(p_game_state) > 200000 then raise exception 'Estado da campanha inválido ou muito grande.'; end if;
  if p_status is not null and p_status not in ('lobby','active','paused','completed') then raise exception 'Status inválido.'; end if;

  update public.campaigns c
  set game_state = p_game_state,
      status = coalesce(p_status, c.status),
      revision = c.revision + 1,
      updated_at = now()
  where c.id = p_campaign_id and c.created_by = auth.uid()
  returning c.revision into v_revision;

  if v_revision is null then raise exception 'Somente o anfitrião pode atualizar esta campanha.'; end if;
  return v_revision;
end;
$$;

create or replace function public.leave_campaign(p_campaign_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_role text;
begin
  select role into v_role from public.campaign_members
  where campaign_id = p_campaign_id and user_id = auth.uid();
  if not found then raise exception 'Você não participa desta campanha.'; end if;
  if v_role = 'host' then raise exception 'O anfitrião não pode sair. Exclua a campanha ou transfira a função em uma versão futura.'; end if;
  delete from public.campaign_members where campaign_id = p_campaign_id and user_id = auth.uid();
end;
$$;

create or replace function public.delete_campaign(p_campaign_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.campaigns where id = p_campaign_id and created_by = auth.uid();
  if not found then raise exception 'Somente o anfitrião pode excluir esta campanha.'; end if;
end;
$$;

revoke all on function public.is_campaign_member(uuid) from public;
grant execute on function public.is_campaign_member(uuid) to authenticated;
revoke all on function public.can_access_bpa_topic(text) from public;
grant execute on function public.can_access_bpa_topic(text) to authenticated;
revoke all on function public.create_campaign(text, uuid) from public;
grant execute on function public.create_campaign(text, uuid) to authenticated;
revoke all on function public.join_campaign(text, uuid) from public;
grant execute on function public.join_campaign(text, uuid) to authenticated;
revoke all on function public.update_campaign_state(uuid, jsonb, text) from public;
grant execute on function public.update_campaign_state(uuid, jsonb, text) to authenticated;
revoke all on function public.leave_campaign(uuid) from public;
grant execute on function public.leave_campaign(uuid) to authenticated;
revoke all on function public.delete_campaign(uuid) from public;
grant execute on function public.delete_campaign(uuid) to authenticated;

-- Ativa os eventos Postgres Changes no Supabase Realtime, sem duplicar tabelas na publicação.
alter table public.campaigns replica identity full;
alter table public.campaign_members replica identity full;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'campaigns') then
      alter publication supabase_realtime add table public.campaigns;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'campaign_members') then
      alter publication supabase_realtime add table public.campaign_members;
    end if;
  end if;
end $$;

-- A chave pública do cliente só é segura com estas políticas RLS ativas.

grant select, insert, update, delete on table public.characters to authenticated;
grant select, delete on table public.campaigns to authenticated;
grant select on table public.campaign_members to authenticated;

-- O estado só pode ser alterado pela RPC update_campaign_state, que valida o anfitrião.
revoke update on table public.campaigns from public, anon, authenticated;
