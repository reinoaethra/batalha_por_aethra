-- BATALHA POR AETHRA · Migração v1.3.0
-- Mestre Virtual: capítulos, cenas, escolhas, votos, consequências, missões e diário narrativo.
-- Execute depois de schema-v1.0.sql, migration-v1.1.0.sql e migration-v1.2.0.sql.
-- Não execute no projeto/banco do Reino de Aethra. Use apenas chave pública no navegador.

create extension if not exists pgcrypto;

-- Configure a identidade de replicação antes de qualquer operação de dados.
alter table public.campaigns replica identity full;

-- ---------------------------------------------------------------------------
-- 1. Catálogo narrativo: conteúdo predefinido, versionável e sem IA externa.
-- ---------------------------------------------------------------------------
create table if not exists public.bpa_story_chapters_v13 (
  chapter_key text primary key,
  title text not null,
  subtitle text not null default '',
  sort_order integer not null default 1,
  start_node_key text not null,
  active boolean not null default true
);

create table if not exists public.bpa_story_nodes_v13 (
  node_key text primary key,
  chapter_key text not null references public.bpa_story_chapters_v13(chapter_key) on delete cascade,
  title text not null,
  location text not null default '',
  narration text not null,
  prompt text not null default '',
  scene_type text not null check (scene_type in ('choice','scene')),
  next_node_key text references public.bpa_story_nodes_v13(node_key) deferrable initially deferred,
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options)='array'),
  sort_order integer not null default 1,
  active boolean not null default true
);

create table if not exists public.bpa_story_missions_v13 (
  mission_key text primary key,
  chapter_key text not null references public.bpa_story_chapters_v13(chapter_key) on delete cascade,
  title text not null,
  description text not null,
  mission_type text not null default 'main' check (mission_type in ('main','side')),
  sort_order integer not null default 1,
  active boolean not null default true
);

-- ---------------------------------------------------------------------------
-- 2. Estado de votação e diário append-only por campanha.
-- ---------------------------------------------------------------------------
create table if not exists public.bpa_story_votes_v13 (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  chapter_key text not null references public.bpa_story_chapters_v13(chapter_key),
  node_key text not null references public.bpa_story_nodes_v13(node_key),
  vote_round integer not null default 1 check (vote_round between 1 and 5),
  voter_id uuid not null references auth.users(id) on delete cascade,
  option_key text not null,
  created_at timestamptz not null default now(),
  unique(campaign_id,node_key,vote_round,voter_id)
);
create index if not exists bpa_story_votes_campaign_round_v13
  on public.bpa_story_votes_v13(campaign_id,node_key,vote_round);

create table if not exists public.bpa_campaign_narrative_events_v13 (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('story_started','vote_cast','vote_tie','vote_resolved','tie_resolved','scene_advanced','chapter_completed')),
  chapter_key text,
  node_key text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists bpa_campaign_narrative_events_recent_v13
  on public.bpa_campaign_narrative_events_v13(campaign_id,created_at desc);

-- Ative RLS antes de inserir capítulos, missões e cenas.
-- bpa_story_nodes_v13 possui uma FK autorreferente DEFERRABLE INITIALLY DEFERRED.
-- Fazer ALTER TABLE após os INSERTs pode causar o erro 55006 (pending trigger events).
alter table public.bpa_story_chapters_v13 enable row level security;
alter table public.bpa_story_nodes_v13 enable row level security;
alter table public.bpa_story_missions_v13 enable row level security;
alter table public.bpa_story_votes_v13 enable row level security;
alter table public.bpa_campaign_narrative_events_v13 enable row level security;

-- ---------------------------------------------------------------------------
-- 3. Conteúdo inicial: Capítulo I — Ecos na Estrada.
-- Todos os caminhos iniciais convergem para a chegada a Valdora.
-- ---------------------------------------------------------------------------
insert into public.bpa_story_chapters_v13(chapter_key,title,subtitle,sort_order,start_node_key,active)
values ('chapter_01','Capítulo I — Ecos na Estrada','Pegadas, sobreviventes e os primeiros sinais de uma ameaça.',1,'roadside_wreck',true)
on conflict(chapter_key) do update set title=excluded.title,subtitle=excluded.subtitle,sort_order=excluded.sort_order,start_node_key=excluded.start_node_key,active=true;

insert into public.bpa_story_missions_v13(mission_key,chapter_key,title,description,mission_type,sort_order,active) values
('trace_missing_traders','chapter_01','Descobrir o destino dos comerciantes','Investigue a carroça destruída e descubra o que aconteceu com a caravana desaparecida.','main',1,true),
('recover_wagon_goods','chapter_01','Recuperar a carga perdida','Procure mercadorias e pertences que possam ter sobrevivido ao ataque.','side',2,true)
on conflict(mission_key) do update set title=excluded.title,description=excluded.description,mission_type=excluded.mission_type,sort_order=excluded.sort_order,active=true;

insert into public.bpa_story_nodes_v13(node_key,chapter_key,title,location,narration,prompt,scene_type,next_node_key,options,sort_order,active) values
('roadside_wreck','chapter_01','A carroça sob a chuva','Estrada esquecida de Eldoria',
'A chuva cai sobre a estrada de Eldoria. Uma carroça mercante está tombada junto ao caminho, com uma roda partida e marcas de arrasto na lama. Há sangue próximo à traseira. Ao longe, uma voz pede socorro. A companhia percebe três pistas que podem revelar o destino dos viajantes.',
'O que a companhia decide fazer primeiro?','choice',null,
'[
 {"key":"investigate_tracks","label":"Investigar as pegadas","description":"Examinar as marcas na lama e descobrir para onde os atacantes seguiram.","next_node_key":"tracks_scene","result_text":"As pegadas revelam que parte dos atacantes seguiu em direção às colinas.","set_flags":["tracks_examined"],"mission_updates":[{"mission_key":"trace_missing_traders","status":"active","progress_delta":1}]},
 {"key":"follow_voice","label":"Seguir a voz de socorro","description":"Afastar-se da carroça e procurar quem está pedindo ajuda.","next_node_key":"survivor_scene","result_text":"A companhia encontra um sobrevivente ferido, escondido entre as pedras.","set_flags":["survivor_found"],"mission_updates":[{"mission_key":"trace_missing_traders","status":"active","progress_delta":1}]},
 {"key":"search_wagon","label":"Examinar a carroça","description":"Vasculhar os destroços em busca de objetos, documentos e mercadorias.","next_node_key":"wagon_scene","result_text":"Entre os destroços, a companhia encontra um manifesto de carga parcialmente molhado.","set_flags":["wagon_searched","cargo_manifest_found"],"mission_updates":[{"mission_key":"trace_missing_traders","status":"active","progress_delta":1},{"mission_key":"recover_wagon_goods","status":"active","progress_delta":1}]}
]'::jsonb,1,true),
('tracks_scene','chapter_01','Marcas na lama','Estrada esquecida de Eldoria — margem norte',
'As pegadas são recentes. Algumas pertencem a botas pequenas e outras a criaturas que caminham com os pés descalços. Todas seguem para uma elevação rochosa ao norte. Entre as marcas, vocês encontram um pedaço de tecido escuro preso a um espinho.',
'A pista indica uma direção, mas a companhia ainda precisa decidir como agir na vila.','scene','valdor_approach','[]'::jsonb,2,true),
('survivor_scene','chapter_01','A testemunha escondida','Pedras da estrada de Eldoria',
'Um mercador chamado Tomas está ferido, mas consciente. Ele conta que figuras encapuzadas atacaram a caravana e levaram dois viajantes para as colinas. Antes de perder as forças, entrega à companhia um pequeno medalhão com o símbolo de uma torre partida.',
'O sobrevivente precisa de ajuda, e a informação pode ser importante para a investigação.','scene','valdor_approach','[]'::jsonb,3,true),
('wagon_scene','chapter_01','O manifesto molhado','Estrada esquecida de Eldoria — carroça destruída',
'O manifesto registra ferramentas, alimentos e três caixas destinadas a Valdora. Uma anotação recente menciona uma entrega extra para a antiga torre de vigia. A carga de maior valor não aparece na lista original.',
'A companhia guarda o documento. A antiga torre pode estar ligada ao desaparecimento.','scene','valdor_approach','[]'::jsonb,4,true),
('valdor_approach','chapter_01','Os portões de Valdora','Vila de Valdora — portão principal',
'No fim da estrada, as muralhas baixas de Valdora surgem atrás da neblina. Dois guardas observam a companhia com cautela. O símbolo da torre partida aparece gravado em uma placa antiga junto ao portão. A vila parece inquieta: comerciantes fecham suas bancas antes do anoitecer.',
'Como a companhia pretende entrar e apresentar o que descobriu?','choice',null,
'[
 {"key":"tell_guard_truth","label":"Contar tudo aos guardas","description":"Relatar a carroça, as pistas e qualquer testemunho encontrado.","next_node_key":"valdor_gate_scene","result_text":"Os guardas reconhecem a gravidade do relato e permitem que a companhia entre. A capitã deseja conversar com vocês.","set_flags":["guards_informed","captain_meeting_unlocked"],"mission_updates":[{"mission_key":"trace_missing_traders","status":"completed","progress_delta":1}]},
 {"key":"hide_evidence","label":"Ocultar as pistas e entrar discretamente","description":"Evitar perguntas e procurar informações por conta própria.","next_node_key":"valdor_gate_scene","result_text":"A companhia entra sem revelar tudo. Um guarda desconfiado passa a observar seus passos.","set_flags":["evidence_hidden","guard_suspicion"],"mission_updates":[{"mission_key":"trace_missing_traders","status":"completed","progress_delta":1}]},
 {"key":"ask_symbol","label":"Perguntar sobre a torre partida","description":"Mostrar o símbolo e perguntar o que os guardas sabem sobre ele.","next_node_key":"valdor_gate_scene","result_text":"Ao ver o símbolo, um dos guardas empalidece. Ele menciona uma torre abandonada ao norte da vila.","set_flags":["broken_tower_known","guard_symbol_reaction"],"mission_updates":[{"mission_key":"trace_missing_traders","status":"completed","progress_delta":1}]}
]'::jsonb,5,true),
('valdor_gate_scene','chapter_01','Uma vila em alerta','Vila de Valdora',
'As portas de Valdora se fecham atrás da companhia. O sino da praça toca uma vez, anunciando o anoitecer. A capitã da guarda foi avisada sobre a chegada de aventureiros e aguarda notícias na sede local. Por enquanto, a companhia está segura dentro das muralhas. O símbolo da torre partida e os desaparecimentos apontam para uma investigação maior.',
'A primeira etapa da jornada chegou ao fim. A companhia pode encerrar este capítulo e preservar seu progresso.','scene',null,'[]'::jsonb,6,true)
on conflict(node_key) do update set title=excluded.title,location=excluded.location,narration=excluded.narration,prompt=excluded.prompt,scene_type=excluded.scene_type,next_node_key=excluded.next_node_key,options=excluded.options,sort_order=excluded.sort_order,active=true;

-- ---------------------------------------------------------------------------
-- 4. RLS e permissões: catálogo legível; votos e eventos só por RPC.
-- ---------------------------------------------------------------------------

drop policy if exists bpa_story_chapters_read_v13 on public.bpa_story_chapters_v13;
create policy bpa_story_chapters_read_v13 on public.bpa_story_chapters_v13 for select to authenticated using (active=true);
drop policy if exists bpa_story_nodes_read_v13 on public.bpa_story_nodes_v13;
create policy bpa_story_nodes_read_v13 on public.bpa_story_nodes_v13 for select to authenticated using (active=true);
drop policy if exists bpa_story_missions_read_v13 on public.bpa_story_missions_v13;
create policy bpa_story_missions_read_v13 on public.bpa_story_missions_v13 for select to authenticated using (active=true);
drop policy if exists bpa_story_events_read_v13 on public.bpa_campaign_narrative_events_v13;
create policy bpa_story_events_read_v13 on public.bpa_campaign_narrative_events_v13 for select to authenticated using (public.is_campaign_member(campaign_id));

revoke all on public.bpa_story_chapters_v13,public.bpa_story_nodes_v13,public.bpa_story_missions_v13,
  public.bpa_story_votes_v13,public.bpa_campaign_narrative_events_v13 from public,anon,authenticated;
-- O catálogo completo não é consultável diretamente para evitar spoilers de cenas futuras.
-- A RPC de snapshot devolve somente a cena corrente aos integrantes.
-- O diário também é entregue pelo snapshot; não há leitura direta necessária.

-- ---------------------------------------------------------------------------
-- 5. Snapshot para todos os participantes: cena, contagem e voto do usuário.
-- ---------------------------------------------------------------------------
create or replace function public.bpa_get_story_status_v13(p_campaign_id uuid)
returns jsonb
language plpgsql stable security definer
set search_path=public,pg_temp
as $$
declare
  v_campaign public.campaigns%rowtype;
  v_narrative jsonb;
  v_node jsonb;
  v_counts jsonb;
  v_my_vote text;
  v_members integer;
  v_vote_count integer;
  v_events jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito aos integrantes da companhia.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  v_narrative:=coalesce(v_campaign.game_state->'narrative','null'::jsonb);
  if v_narrative='null'::jsonb then return jsonb_build_object('started',false,'campaign_status',v_campaign.status); end if;
  select to_jsonb(n) into v_node from public.bpa_story_nodes_v13 n where n.node_key=v_narrative->>'node_key';
  select coalesce(jsonb_object_agg(option_key,votes),'{}'::jsonb),coalesce(sum(votes),0)::integer
    into v_counts,v_vote_count
    from (select option_key,count(*)::integer as votes from public.bpa_story_votes_v13
      where campaign_id=p_campaign_id and node_key=v_narrative->>'node_key' and vote_round=coalesce((v_narrative->>'vote_round')::integer,1)
      group by option_key) q;
  select option_key into v_my_vote from public.bpa_story_votes_v13
    where campaign_id=p_campaign_id and node_key=v_narrative->>'node_key'
      and vote_round=coalesce((v_narrative->>'vote_round')::integer,1) and voter_id=auth.uid();
  select count(*)::integer into v_members from public.campaign_members where campaign_id=p_campaign_id;
  select coalesce(jsonb_agg(to_jsonb(e) order by e.created_at desc),'[]'::jsonb) into v_events
    from (select * from public.bpa_campaign_narrative_events_v13 where campaign_id=p_campaign_id order by created_at desc limit 8) e;
  return jsonb_build_object('started',true,'campaign_status',v_campaign.status,'narrative',v_narrative,'node',v_node,
    'vote_counts',v_counts,'vote_count',v_vote_count,'member_count',v_members,'my_vote',v_my_vote,'events',v_events);
end;
$$;


-- ---------------------------------------------------------------------------
-- 6. Helper interno: aplica opção, flags, missões, transição e diário.
-- ---------------------------------------------------------------------------
create or replace function public.bpa_commit_story_option_v13(
  p_campaign_id uuid,p_option_key text,p_vote_count integer,p_event_type text default 'vote_resolved'
) returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_campaign public.campaigns%rowtype;
  v_narrative jsonb;
  v_node public.bpa_story_nodes_v13%rowtype;
  v_next public.bpa_story_nodes_v13%rowtype;
  v_option jsonb;
  v_flags jsonb;
  v_missions jsonb;
  v_flag text;
  v_update jsonb;
  v_mission_key text;
  v_mission jsonb;
  v_progress integer;
  v_next_node text;
  v_next_stage text;
begin
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found then raise exception 'Campanha não encontrada.'; end if;
  v_narrative:=coalesce(v_campaign.game_state->'narrative','{}'::jsonb);
  select * into v_node from public.bpa_story_nodes_v13 where node_key=v_narrative->>'node_key' and active=true;
  if not found then raise exception 'Cena narrativa não encontrada.'; end if;
  select opt.value into v_option from jsonb_array_elements(v_node.options) as opt(value) where opt.value->>'key'=p_option_key;
  if v_option is null then raise exception 'Escolha narrativa inválida.'; end if;

  v_flags:=coalesce(v_narrative->'flags','{}'::jsonb);
  for v_flag in select jsonb_array_elements_text(coalesce(v_option->'set_flags','[]'::jsonb)) loop
    v_flags:=v_flags || jsonb_build_object(v_flag,true);
  end loop;

  v_missions:=coalesce(v_narrative->'missions','{}'::jsonb);
  for v_update in select update_item.value from jsonb_array_elements(coalesce(v_option->'mission_updates','[]'::jsonb)) as update_item(value) loop
    v_mission_key:=v_update->>'mission_key';
    if v_mission_key is not null then
      v_mission:=coalesce(v_missions->v_mission_key,'{}'::jsonb);
      v_progress:=greatest(0,coalesce((v_mission->>'progress')::integer,0)+coalesce((v_update->>'progress_delta')::integer,0));
      v_mission:=v_mission || jsonb_build_object('progress',v_progress,'status',coalesce(v_update->>'status',v_mission->>'status','active'));
      v_missions:=jsonb_set(v_missions,array[v_mission_key],v_mission,true);
    end if;
  end loop;

  v_next_node:=v_option->>'next_node_key';
  if v_next_node is null then raise exception 'A opção não possui uma próxima cena configurada.'; end if;
  select * into v_next from public.bpa_story_nodes_v13 where node_key=v_next_node and active=true;
  if not found then raise exception 'A próxima cena ainda não está disponível.'; end if;
  v_next_stage:=case when v_next.scene_type='choice' then 'voting' else 'scene' end;

  v_narrative:=v_narrative || jsonb_build_object(
    'node_key',v_next_node,'stage',v_next_stage,'vote_round',1,'tie_options','[]'::jsonb,
    'flags',v_flags,'missions',v_missions,
    'last_choice',jsonb_build_object('option_key',p_option_key,'label',v_option->>'label','result_text',v_option->>'result_text','votes',p_vote_count,'resolved_at',now())
  );
  update public.campaigns set game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('phase','story','narrative',v_narrative),revision=revision+1,updated_at=now()
  where id=p_campaign_id;
  insert into public.bpa_campaign_narrative_events_v13(campaign_id,actor_id,event_type,chapter_key,node_key,payload)
  values(p_campaign_id,auth.uid(),p_event_type,v_narrative->>'chapter_key',v_node.node_key,
    jsonb_build_object('option_key',p_option_key,'label',v_option->>'label','result_text',v_option->>'result_text','votes',p_vote_count,'next_node_key',v_next_node));
  return public.bpa_get_story_status_v13(p_campaign_id);
end;
$$;
revoke all on function public.bpa_commit_story_option_v13(uuid,text,integer,text) from public,anon,authenticated;

-- ---------------------------------------------------------------------------
-- 7. Iniciar capítulo (somente anfitrião, campanha ativa).
-- ---------------------------------------------------------------------------
create or replace function public.bpa_start_story_v13(p_campaign_id uuid)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_campaign public.campaigns%rowtype;
  v_chapter public.bpa_story_chapters_v13%rowtype;
  v_node public.bpa_story_nodes_v13%rowtype;
  v_missions jsonb:='{}'::jsonb;
  v_mission record;
  v_narrative jsonb;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode iniciar a narrativa.'; end if;
  if v_campaign.status<>'active' then raise exception 'Abra a sessão antes de iniciar a narrativa.'; end if;
  if v_campaign.game_state ? 'narrative' then return public.bpa_get_story_status_v13(p_campaign_id); end if;
  select * into v_chapter from public.bpa_story_chapters_v13 where active=true order by sort_order limit 1;
  if not found then raise exception 'Nenhum capítulo narrativo foi publicado.'; end if;
  select * into v_node from public.bpa_story_nodes_v13 where node_key=v_chapter.start_node_key and active=true;
  if not found then raise exception 'A cena inicial do capítulo não foi encontrada.'; end if;
  for v_mission in select * from public.bpa_story_missions_v13 where chapter_key=v_chapter.chapter_key and active=true order by sort_order loop
    v_missions:=v_missions||jsonb_build_object(v_mission.mission_key,jsonb_build_object('title',v_mission.title,'description',v_mission.description,'type',v_mission.mission_type,'status','available','progress',0));
  end loop;
  v_narrative:=jsonb_build_object('chapter_key',v_chapter.chapter_key,'chapter_title',v_chapter.title,'chapter_subtitle',v_chapter.subtitle,
    'node_key',v_node.node_key,'stage',case when v_node.scene_type='choice' then 'voting' else 'scene' end,
    'vote_round',1,'tie_options','[]'::jsonb,'flags','{}'::jsonb,'missions',v_missions,'started_at',now());
  update public.campaigns set game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('phase','story','narrative',v_narrative),revision=revision+1,updated_at=now()
    where id=p_campaign_id;
  insert into public.bpa_campaign_narrative_events_v13(campaign_id,actor_id,event_type,chapter_key,node_key,payload)
  values(p_campaign_id,auth.uid(),'story_started',v_chapter.chapter_key,v_node.node_key,jsonb_build_object('chapter_title',v_chapter.title));
  return public.bpa_get_story_status_v13(p_campaign_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Votar, resolver, desempatar e avançar cenas.
-- ---------------------------------------------------------------------------
create or replace function public.bpa_vote_story_option_v13(p_campaign_id uuid,p_option_key text)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_campaign public.campaigns%rowtype;
  v_narrative jsonb;
  v_node public.bpa_story_nodes_v13%rowtype;
  v_allowed boolean:=false;
  v_tie_options jsonb;
  v_member_total integer;
  v_vote_total integer;
  v_max_votes integer;
  v_winners text[];
  v_round integer;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Somente integrantes podem votar.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if v_campaign.status<>'active' then raise exception 'A campanha não está em sessão ativa.'; end if;
  v_narrative:=v_campaign.game_state->'narrative';
  if coalesce(v_narrative->>'stage','') not in ('voting','tie_break') then raise exception 'A cena atual não está recebendo votos.'; end if;
  select * into v_node from public.bpa_story_nodes_v13 where node_key=v_narrative->>'node_key' and active=true;
  v_tie_options:=coalesce(v_narrative->'tie_options','[]'::jsonb);
  v_round:=coalesce((v_narrative->>'vote_round')::integer,1);
  select exists(select 1 from jsonb_array_elements(v_node.options) as option_item(value) where option_item.value->>'key'=p_option_key
    and (v_narrative->>'stage'<>'tie_break' or v_tie_options ? p_option_key)) into v_allowed;
  if not v_allowed then raise exception 'Esta opção não está disponível nesta votação.'; end if;
  insert into public.bpa_story_votes_v13(campaign_id,chapter_key,node_key,vote_round,voter_id,option_key)
  values(p_campaign_id,v_narrative->>'chapter_key',v_node.node_key,v_round,auth.uid(),p_option_key)
  on conflict(campaign_id,node_key,vote_round,voter_id) do update set option_key=excluded.option_key,created_at=now();
  update public.campaigns set revision=revision+1,updated_at=now() where id=p_campaign_id;
  insert into public.bpa_campaign_narrative_events_v13(campaign_id,actor_id,event_type,chapter_key,node_key,payload)
  values(p_campaign_id,auth.uid(),'vote_cast',v_narrative->>'chapter_key',v_node.node_key,jsonb_build_object('round',v_round));

  -- Quando todos os integrantes votarem, o Mestre Virtual resolve sem clique adicional.
  select count(*)::integer into v_member_total from public.campaign_members where campaign_id=p_campaign_id;
  select count(*)::integer,max(votes)::integer into v_vote_total,v_max_votes from (
    select option_key,count(*)::integer votes from public.bpa_story_votes_v13
    where campaign_id=p_campaign_id and node_key=v_node.node_key and vote_round=v_round group by option_key
  ) q;
  if v_member_total>0 and v_vote_total>=v_member_total then
    select array_agg(option_key order by option_key) into v_winners from (
      select option_key,count(*)::integer votes from public.bpa_story_votes_v13
      where campaign_id=p_campaign_id and node_key=v_node.node_key and vote_round=v_round group by option_key having count(*)=v_max_votes
    ) q;
    if cardinality(v_winners)=1 then
      return jsonb_build_object('status','auto_resolved','story',public.bpa_commit_story_option_v13(p_campaign_id,v_winners[1],v_max_votes,'vote_resolved'));
    end if;
    if v_narrative->>'stage'='voting' then
      v_narrative:=v_narrative||jsonb_build_object('stage','tie_break','vote_round',v_round+1,'tie_options',to_jsonb(v_winners));
      update public.campaigns set game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('narrative',v_narrative),revision=revision+1,updated_at=now() where id=p_campaign_id;
      insert into public.bpa_campaign_narrative_events_v13(campaign_id,actor_id,event_type,chapter_key,node_key,payload)
      values(p_campaign_id,auth.uid(),'vote_tie',v_narrative->>'chapter_key',v_node.node_key,jsonb_build_object('tied_options',to_jsonb(v_winners),'next_round',v_round+1,'automatic',true));
      return jsonb_build_object('status','tie_break','story',public.bpa_get_story_status_v13(p_campaign_id));
    else
      v_narrative:=v_narrative||jsonb_build_object('stage','host_tiebreak','tie_options',to_jsonb(v_winners));
      update public.campaigns set game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('narrative',v_narrative),revision=revision+1,updated_at=now() where id=p_campaign_id;
      insert into public.bpa_campaign_narrative_events_v13(campaign_id,actor_id,event_type,chapter_key,node_key,payload)
      values(p_campaign_id,auth.uid(),'vote_tie',v_narrative->>'chapter_key',v_node.node_key,jsonb_build_object('tied_options',to_jsonb(v_winners),'host_tiebreak',true));
      return jsonb_build_object('status','host_tiebreak','story',public.bpa_get_story_status_v13(p_campaign_id));
    end if;
  end if;
  return jsonb_build_object('status','recorded','story',public.bpa_get_story_status_v13(p_campaign_id));
end;
$$;

create or replace function public.bpa_resolve_story_vote_v13(p_campaign_id uuid)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_campaign public.campaigns%rowtype;
  v_narrative jsonb;
  v_node public.bpa_story_nodes_v13%rowtype;
  v_max integer;
  v_total integer;
  v_winners text[];
  v_options jsonb;
  v_round integer;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode encerrar a votação.'; end if;
  if v_campaign.status<>'active' then raise exception 'A campanha não está ativa.'; end if;
  v_narrative:=v_campaign.game_state->'narrative';
  if coalesce(v_narrative->>'stage','') not in ('voting','tie_break') then raise exception 'Não existe votação aberta.'; end if;
  select * into v_node from public.bpa_story_nodes_v13 where node_key=v_narrative->>'node_key';
  v_round:=coalesce((v_narrative->>'vote_round')::integer,1);
  select max(votes),sum(votes)::integer into v_max,v_total from (
    select option_key,count(*)::integer votes from public.bpa_story_votes_v13
    where campaign_id=p_campaign_id and node_key=v_node.node_key and vote_round=v_round group by option_key
  ) q;
  if coalesce(v_total,0)=0 then raise exception 'Ainda não há votos registrados.'; end if;
  select array_agg(option_key order by option_key) into v_winners from (
    select option_key,count(*)::integer votes from public.bpa_story_votes_v13
    where campaign_id=p_campaign_id and node_key=v_node.node_key and vote_round=v_round group by option_key having count(*)=v_max
  ) q;
  if cardinality(v_winners)>1 then
    if v_narrative->>'stage'='voting' then
      v_narrative:=v_narrative||jsonb_build_object('stage','tie_break','vote_round',v_round+1,'tie_options',to_jsonb(v_winners));
      update public.campaigns set game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('narrative',v_narrative),revision=revision+1,updated_at=now() where id=p_campaign_id;
      insert into public.bpa_campaign_narrative_events_v13(campaign_id,actor_id,event_type,chapter_key,node_key,payload)
      values(p_campaign_id,auth.uid(),'vote_tie',v_narrative->>'chapter_key',v_node.node_key,jsonb_build_object('tied_options',to_jsonb(v_winners),'next_round',v_round+1));
      return jsonb_build_object('status','tie_break','story',public.bpa_get_story_status_v13(p_campaign_id));
    else
      v_narrative:=v_narrative||jsonb_build_object('stage','host_tiebreak','tie_options',to_jsonb(v_winners));
      update public.campaigns set game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('narrative',v_narrative),revision=revision+1,updated_at=now() where id=p_campaign_id;
      return jsonb_build_object('status','host_tiebreak','story',public.bpa_get_story_status_v13(p_campaign_id));
    end if;
  end if;
  return jsonb_build_object('status','resolved','story',public.bpa_commit_story_option_v13(p_campaign_id,v_winners[1],v_max,'vote_resolved'));
end;
$$;

create or replace function public.bpa_resolve_story_tie_v13(p_campaign_id uuid,p_option_key text)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_campaign public.campaigns%rowtype;
  v_narrative jsonb;
  v_total integer;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode decidir o desempate final.'; end if;
  if v_campaign.status<>'active' then raise exception 'A campanha não está ativa.'; end if;
  v_narrative:=v_campaign.game_state->'narrative';
  if coalesce(v_narrative->>'stage','')<>'host_tiebreak' or (coalesce(v_narrative->'tie_options','[]'::jsonb) ? p_option_key) is not true then raise exception 'Opção de desempate inválida.'; end if;
  select count(*)::integer into v_total from public.bpa_story_votes_v13 where campaign_id=p_campaign_id and node_key=v_narrative->>'node_key' and vote_round=coalesce((v_narrative->>'vote_round')::integer,1);
  return public.bpa_commit_story_option_v13(p_campaign_id,p_option_key,v_total,'tie_resolved');
end;
$$;

create or replace function public.bpa_advance_story_scene_v13(p_campaign_id uuid)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_campaign public.campaigns%rowtype;
  v_narrative jsonb;
  v_node public.bpa_story_nodes_v13%rowtype;
  v_next public.bpa_story_nodes_v13%rowtype;
  v_stage text;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode avançar a cena.'; end if;
  if v_campaign.status<>'active' then raise exception 'A campanha não está ativa.'; end if;
  v_narrative:=v_campaign.game_state->'narrative';
  if coalesce(v_narrative->>'stage','')<>'scene' then raise exception 'A cena atual não pode ser avançada.'; end if;
  select * into v_node from public.bpa_story_nodes_v13 where node_key=v_narrative->>'node_key';
  if v_node.next_node_key is null then
    v_narrative:=v_narrative||jsonb_build_object('stage','chapter_complete','completed_at',now());
    update public.campaigns set game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('phase','chapter_complete','narrative',v_narrative),revision=revision+1,updated_at=now() where id=p_campaign_id;
    insert into public.bpa_campaign_narrative_events_v13(campaign_id,actor_id,event_type,chapter_key,node_key,payload)
      values(p_campaign_id,auth.uid(),'chapter_completed',v_narrative->>'chapter_key',v_node.node_key,jsonb_build_object('chapter_title',v_narrative->>'chapter_title'));
  else
    select * into v_next from public.bpa_story_nodes_v13 where node_key=v_node.next_node_key and active=true;
    if not found then raise exception 'Próxima cena não encontrada.'; end if;
    v_stage:=case when v_next.scene_type='choice' then 'voting' else 'scene' end;
    v_narrative:=v_narrative||jsonb_build_object('node_key',v_next.node_key,'stage',v_stage,'vote_round',1,'tie_options','[]'::jsonb);
    update public.campaigns set game_state=coalesce(game_state,'{}'::jsonb)||jsonb_build_object('phase','story','narrative',v_narrative),revision=revision+1,updated_at=now() where id=p_campaign_id;
    insert into public.bpa_campaign_narrative_events_v13(campaign_id,actor_id,event_type,chapter_key,node_key,payload)
      values(p_campaign_id,auth.uid(),'scene_advanced',v_narrative->>'chapter_key',v_node.node_key,jsonb_build_object('next_node_key',v_next.node_key));
  end if;
  return public.bpa_get_story_status_v13(p_campaign_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Executar apenas funções públicas adequadas; helpers internos ficam fechados.
-- ---------------------------------------------------------------------------
revoke all on function public.bpa_get_story_status_v13(uuid) from public,anon;
revoke all on function public.bpa_start_story_v13(uuid) from public,anon;
revoke all on function public.bpa_vote_story_option_v13(uuid,text) from public,anon;
revoke all on function public.bpa_resolve_story_vote_v13(uuid) from public,anon;
revoke all on function public.bpa_resolve_story_tie_v13(uuid,text) from public,anon;
revoke all on function public.bpa_advance_story_scene_v13(uuid) from public,anon;
grant execute on function public.bpa_get_story_status_v13(uuid) to authenticated;
grant execute on function public.bpa_start_story_v13(uuid) to authenticated;
grant execute on function public.bpa_vote_story_option_v13(uuid,text) to authenticated;
grant execute on function public.bpa_resolve_story_vote_v13(uuid) to authenticated;
grant execute on function public.bpa_resolve_story_tie_v13(uuid,text) to authenticated;
grant execute on function public.bpa_advance_story_scene_v13(uuid) to authenticated;

