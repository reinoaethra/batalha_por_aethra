-- BATALHA POR AETHRA · MIGRAÇÃO INCREMENTAL v1.9.0
-- Gestão de sessões, presença, prontidão, atas e notas do anfitrião.
-- Pré-requisito: banco atualizado até v1.8.0. Execute uma única vez.
-- Banco exclusivo de Batalha por Aethra; não executar no projeto Reino de Aethra.

create extension if not exists pgcrypto;

create table if not exists public.bpa_campaign_sessions_v19 (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  session_no integer not null check (session_no between 1 and 10000),
  title text not null default 'Sessão de Aethra' check (char_length(title) between 1 and 100),
  status text not null default 'active' check (status in ('active','paused','completed')),
  opened_by uuid references auth.users(id) on delete set null,
  opened_at timestamptz not null default now(),
  paused_at timestamptz,
  ended_at timestamptz,
  summary text not null default '' check (char_length(summary) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(campaign_id,session_no)
);
create index if not exists bpa_campaign_sessions_recent_v19
  on public.bpa_campaign_sessions_v19(campaign_id,session_no desc);

create table if not exists public.bpa_campaign_session_members_v19 (
  session_id uuid not null references public.bpa_campaign_sessions_v19(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete restrict,
  present boolean not null default true,
  ready boolean not null default false,
  ready_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key(session_id,user_id)
);
create index if not exists bpa_session_members_campaign_v19
  on public.bpa_campaign_session_members_v19(campaign_id,session_id);

create table if not exists public.bpa_campaign_session_events_v19 (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  session_id uuid not null references public.bpa_campaign_sessions_v19(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('session_started','session_paused','session_resumed','session_ended','ready_changed','attendance_changed','note')),
  visibility text not null default 'public' check (visibility in ('public','host')),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload)='object'),
  created_at timestamptz not null default now()
);
create index if not exists bpa_session_events_recent_v19
  on public.bpa_campaign_session_events_v19(campaign_id,created_at desc);

alter table public.bpa_campaign_sessions_v19 enable row level security;
alter table public.bpa_campaign_session_members_v19 enable row level security;
alter table public.bpa_campaign_session_events_v19 enable row level security;

drop policy if exists bpa_sessions_read_v19 on public.bpa_campaign_sessions_v19;
create policy bpa_sessions_read_v19 on public.bpa_campaign_sessions_v19
  for select to authenticated using (public.is_campaign_member(campaign_id));
drop policy if exists bpa_session_members_read_v19 on public.bpa_campaign_session_members_v19;
create policy bpa_session_members_read_v19 on public.bpa_campaign_session_members_v19
  for select to authenticated using (public.is_campaign_member(campaign_id));
drop policy if exists bpa_session_events_read_v19 on public.bpa_campaign_session_events_v19;
create policy bpa_session_events_read_v19 on public.bpa_campaign_session_events_v19
  for select to authenticated using (
    public.is_campaign_member(campaign_id) and
    (visibility='public' or exists(select 1 from public.campaigns c where c.id=campaign_id and c.created_by=auth.uid()))
  );
revoke all on public.bpa_campaign_sessions_v19,public.bpa_campaign_session_members_v19,public.bpa_campaign_session_events_v19 from public,anon,authenticated;
grant select on public.bpa_campaign_sessions_v19,public.bpa_campaign_session_members_v19,public.bpa_campaign_session_events_v19 to authenticated;

create or replace function public.bpa_v19_get_session_status(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  v_host boolean;
  v_session jsonb;
  v_members jsonb;
  v_events jsonb;
  v_history jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then
    raise exception 'Acesso restrito aos integrantes da companhia.';
  end if;
  select (created_by=auth.uid()) into v_host from public.campaigns where id=p_campaign_id;
  select to_jsonb(s) into v_session
  from public.bpa_campaign_sessions_v19 s
  where s.campaign_id=p_campaign_id order by s.session_no desc limit 1;
  if v_session is null then
    return jsonb_build_object('started',false,'is_host',coalesce(v_host,false),'current_session',null,'members','[]'::jsonb,'events','[]'::jsonb,'history','[]'::jsonb);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'user_id',cm.user_id,'character_id',cm.character_id,'role',cm.role,
      'character_name',coalesce(cm.character_summary->>'name','Aventureiro'),
      'level',coalesce((cm.character_summary->>'level')::integer,1),
      'present',coalesce(sm.present,false),'ready',coalesce(sm.ready,false),'ready_at',sm.ready_at
    ) order by cm.joined_at),'[]'::jsonb)
  into v_members
  from public.campaign_members cm
  left join public.bpa_campaign_session_members_v19 sm
    on sm.session_id=(v_session->>'id')::uuid and sm.user_id=cm.user_id
  where cm.campaign_id=p_campaign_id;
  select coalesce(jsonb_agg(to_jsonb(e) order by e.created_at desc),'[]'::jsonb) into v_events
  from (select * from public.bpa_campaign_session_events_v19 e
        where e.campaign_id=p_campaign_id and e.session_id=(v_session->>'id')::uuid
          and (e.visibility='public' or coalesce(v_host,false))
        order by e.created_at desc limit 20) e;
  select coalesce(jsonb_agg(jsonb_build_object('session_no',h.session_no,'title',h.title,'status',h.status,'opened_at',h.opened_at,'ended_at',h.ended_at,'summary',h.summary) order by h.session_no desc),'[]'::jsonb)
  into v_history
  from (select * from public.bpa_campaign_sessions_v19 where campaign_id=p_campaign_id order by session_no desc limit 8) h;
  return jsonb_build_object('started',true,'is_host',coalesce(v_host,false),'current_session',v_session,
    'members',v_members,'events',v_events,'history',v_history,
    'ready_count',(select count(*) from public.bpa_campaign_session_members_v19 where session_id=(v_session->>'id')::uuid and ready=true),
    'member_count',(select count(*) from public.campaign_members where campaign_id=p_campaign_id));
end; $$;

create or replace function public.bpa_v19_start_session(p_campaign_id uuid,p_title text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_campaign public.campaigns%rowtype;
  v_session public.bpa_campaign_sessions_v19%rowtype;
  v_next integer;
  v_event text;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode abrir uma sessão.'; end if;
  if v_campaign.status='completed' then raise exception 'Esta campanha foi encerrada. Reabra-a pela Central da Campanha antes de iniciar outra sessão.'; end if;
  select * into v_session from public.bpa_campaign_sessions_v19 where campaign_id=p_campaign_id order by session_no desc limit 1 for update;
  if found and v_session.status='active' then
    return public.bpa_v19_get_session_status(p_campaign_id);
  elsif found and v_session.status='paused' then
    update public.bpa_campaign_sessions_v19 set status='active',paused_at=null,updated_at=now() where id=v_session.id;
    v_event:='session_resumed';
  else
    select coalesce(max(session_no),0)+1 into v_next from public.bpa_campaign_sessions_v19 where campaign_id=p_campaign_id;
    insert into public.bpa_campaign_sessions_v19(campaign_id,session_no,title,status,opened_by)
    values(p_campaign_id,v_next,coalesce(nullif(trim(p_title),''),'Sessão '||v_next),'active',auth.uid()) returning * into v_session;
    insert into public.bpa_campaign_session_members_v19(session_id,campaign_id,user_id,character_id,present,ready)
    select v_session.id,p_campaign_id,cm.user_id,cm.character_id,true,false
    from public.campaign_members cm where cm.campaign_id=p_campaign_id
    on conflict(session_id,user_id) do update set present=true,ready=false,ready_at=null,updated_at=now();
    v_event:='session_started';
  end if;
  update public.campaigns set status='active',game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('phase','session_open','last_status_change',now()),revision=revision+1,updated_at=now() where id=p_campaign_id;
  insert into public.bpa_campaign_session_events_v19(campaign_id,session_id,actor_id,event_type,payload)
  values(p_campaign_id,v_session.id,auth.uid(),v_event,jsonb_build_object('title',v_session.title));
  return public.bpa_v19_get_session_status(p_campaign_id);
end; $$;

create or replace function public.bpa_v19_control_session(p_campaign_id uuid,p_action text,p_summary text default '')
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_session public.bpa_campaign_sessions_v19%rowtype; v_event text;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  if p_action not in ('pause','resume','end') then raise exception 'Ação de sessão inválida.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode controlar a sessão.'; end if;
  select * into v_session from public.bpa_campaign_sessions_v19 where campaign_id=p_campaign_id order by session_no desc limit 1 for update;
  if not found then raise exception 'Nenhuma sessão foi iniciada.'; end if;
  if p_action='pause' then
    if v_session.status<>'active' then raise exception 'A sessão não está ativa.'; end if;
    update public.bpa_campaign_sessions_v19 set status='paused',paused_at=now(),updated_at=now() where id=v_session.id;
    update public.campaigns set status='paused',game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('phase','session_paused','last_status_change',now()),revision=revision+1,updated_at=now() where id=p_campaign_id;
    v_event:='session_paused';
  elsif p_action='resume' then
    if v_session.status<>'paused' then raise exception 'A sessão não está pausada.'; end if;
    update public.bpa_campaign_sessions_v19 set status='active',paused_at=null,updated_at=now() where id=v_session.id;
    update public.campaigns set status='active',game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('phase','session_open','last_status_change',now()),revision=revision+1,updated_at=now() where id=p_campaign_id;
    v_event:='session_resumed';
  else
    if v_session.status not in ('active','paused') then raise exception 'A sessão já foi encerrada.'; end if;
    update public.bpa_campaign_sessions_v19 set status='completed',ended_at=now(),summary=left(coalesce(p_summary,''),4000),updated_at=now() where id=v_session.id;
    update public.campaigns set status='paused',game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('phase','session_closed','last_status_change',now()),revision=revision+1,updated_at=now() where id=p_campaign_id;
    v_event:='session_ended';
  end if;
  insert into public.bpa_campaign_session_events_v19(campaign_id,session_id,actor_id,event_type,payload)
  values(p_campaign_id,v_session.id,auth.uid(),v_event,jsonb_build_object('summary',left(coalesce(p_summary,''),4000)));
  return public.bpa_v19_get_session_status(p_campaign_id);
end; $$;

create or replace function public.bpa_v19_set_ready(p_campaign_id uuid,p_ready boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_session public.bpa_campaign_sessions_v19%rowtype; v_member public.campaign_members%rowtype;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito aos integrantes da companhia.'; end if;
  select * into v_session from public.bpa_campaign_sessions_v19 where campaign_id=p_campaign_id order by session_no desc limit 1;
  if not found or v_session.status<>'active' then raise exception 'A sessão precisa estar aberta para registrar prontidão.'; end if;
  select * into v_member from public.campaign_members where campaign_id=p_campaign_id and user_id=auth.uid();
  if not found then raise exception 'Integrante não encontrado.'; end if;
  insert into public.bpa_campaign_session_members_v19(session_id,campaign_id,user_id,character_id,present,ready,ready_at)
  values(v_session.id,p_campaign_id,auth.uid(),v_member.character_id,true,coalesce(p_ready,false),case when p_ready then now() else null end)
  on conflict(session_id,user_id) do update set present=true,ready=excluded.ready,ready_at=excluded.ready_at,updated_at=now();
  insert into public.bpa_campaign_session_events_v19(campaign_id,session_id,actor_id,event_type,payload)
  values(p_campaign_id,v_session.id,auth.uid(),'ready_changed',jsonb_build_object('ready',coalesce(p_ready,false),'character_name',coalesce(v_member.character_summary->>'name','Aventureiro')));
  return public.bpa_v19_get_session_status(p_campaign_id);
end; $$;

create or replace function public.bpa_v19_add_session_note(p_campaign_id uuid,p_title text,p_body text,p_visibility text default 'public')
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_session public.bpa_campaign_sessions_v19%rowtype; v_campaign public.campaigns%rowtype;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  if p_visibility not in ('public','host') then raise exception 'Visibilidade inválida.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode registrar notas da sessão.'; end if;
  select * into v_session from public.bpa_campaign_sessions_v19 where campaign_id=p_campaign_id order by session_no desc limit 1;
  if not found or v_session.status='completed' then raise exception 'Não existe sessão aberta para receber uma nota.'; end if;
  if coalesce(char_length(trim(p_title)),0) not between 1 and 100 then raise exception 'O título deve ter de 1 a 100 caracteres.'; end if;
  if coalesce(char_length(trim(p_body)),0) not between 1 and 4000 then raise exception 'A nota deve ter de 1 a 4.000 caracteres.'; end if;
  insert into public.bpa_campaign_session_events_v19(campaign_id,session_id,actor_id,event_type,visibility,payload)
  values(p_campaign_id,v_session.id,auth.uid(),'note',p_visibility,jsonb_build_object('title',trim(p_title),'body',trim(p_body)));
  return public.bpa_v19_get_session_status(p_campaign_id);
end; $$;

revoke all on function public.bpa_v19_get_session_status(uuid) from public,anon;
revoke all on function public.bpa_v19_start_session(uuid,text) from public,anon;
revoke all on function public.bpa_v19_control_session(uuid,text,text) from public,anon;
revoke all on function public.bpa_v19_set_ready(uuid,boolean) from public,anon;
revoke all on function public.bpa_v19_add_session_note(uuid,text,text,text) from public,anon;
grant execute on function public.bpa_v19_get_session_status(uuid) to authenticated;
grant execute on function public.bpa_v19_start_session(uuid,text) to authenticated;
grant execute on function public.bpa_v19_control_session(uuid,text,text) to authenticated;
grant execute on function public.bpa_v19_set_ready(uuid,boolean) to authenticated;
grant execute on function public.bpa_v19_add_session_note(uuid,text,text,text) to authenticated;

alter table public.bpa_campaign_sessions_v19 replica identity full;
alter table public.bpa_campaign_session_members_v19 replica identity full;
alter table public.bpa_campaign_session_events_v19 replica identity full;
do $$ begin
  begin alter publication supabase_realtime add table public.bpa_campaign_sessions_v19; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.bpa_campaign_session_members_v19; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.bpa_campaign_session_events_v19; exception when duplicate_object then null; end;
exception when undefined_object then
  raise notice 'Publicação supabase_realtime não encontrada; habilite as três tabelas de sessão manualmente.';
end $$;

comment on table public.bpa_campaign_sessions_v19 is 'Histórico das sessões de jogo da campanha Batalha por Aethra.';
comment on table public.bpa_campaign_session_events_v19 is 'Diário público e notas reservadas do anfitrião; acesso filtrado por RPC e RLS.';
