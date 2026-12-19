-- BATALHA POR AETHRA · MIGRAÇÃO INCREMENTAL v1.8.0
-- Missões persistentes, progresso compartilhado, XP, níveis e recompensas.
-- Pré-requisito: banco atualizado até v1.7.0; executar uma única vez.
-- Banco exclusivo de Batalha por Aethra. Nunca executar no projeto Reino de Aethra.

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Catálogo público de missões e estado compartilhado por campanha.
-- -----------------------------------------------------------------------------
create table if not exists public.bpa_quest_catalog_v18 (
  quest_key text primary key,
  title text not null,
  description text not null default '',
  quest_type text not null check (quest_type in ('main','side','bounty')),
  source_type text not null check (source_type in ('story','npc','combat','exploration','manual')),
  source_key text not null default '',
  objective_label text not null default 'Objetivo da missão',
  objective_count integer not null default 1 check (objective_count between 1 and 20),
  xp_reward integer not null default 0 check (xp_reward between 0 and 5000),
  gold_reward integer not null default 0 check (gold_reward between 0 and 999999),
  reward_item_key text references public.character_item_catalog_v12(item_key) on delete restrict,
  reward_item_quantity integer not null default 0 check (reward_item_quantity between 0 and 20),
  sort_order integer not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((reward_item_key is null and reward_item_quantity=0) or (reward_item_key is not null and reward_item_quantity>0))
);

create table if not exists public.bpa_campaign_quests_v18 (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  quest_key text not null references public.bpa_quest_catalog_v18(quest_key) on delete restrict,
  status text not null default 'available' check (status in ('available','active','completed','claimed','failed')),
  progress_count integer not null default 0 check (progress_count between 0 and 20),
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  completed_at timestamptz,
  claimed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key(campaign_id,quest_key)
);
create index if not exists bpa_campaign_quests_campaign_status_v18
  on public.bpa_campaign_quests_v18(campaign_id,status,updated_at desc);

create table if not exists public.bpa_campaign_quest_events_v18 (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  quest_key text not null references public.bpa_quest_catalog_v18(quest_key) on delete restrict,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('accepted','progress','completed','rewarded','story_sync','npc_sync')),
  progress_before integer not null default 0,
  progress_after integer not null default 0,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists bpa_campaign_quest_events_recent_v18
  on public.bpa_campaign_quest_events_v18(campaign_id,created_at desc);

-- -----------------------------------------------------------------------------
-- 2. Catálogo do Capítulo I e pedidos dos NPCs já existentes na v1.6.
--     Os nomes/quest_keys correspondem aos nós narrativos e ao diálogo autoritativo.
-- -----------------------------------------------------------------------------
insert into public.bpa_quest_catalog_v18
(quest_key,title,description,quest_type,source_type,source_key,objective_label,objective_count,xp_reward,gold_reward,reward_item_key,reward_item_quantity,sort_order,active)
values
('trace_missing_traders','Descobrir o destino dos comerciantes','Investigue a carroça destruída, reúna pistas e apresente o que descobriu sobre a caravana desaparecida.','main','story','trace_missing_traders','Reunir pistas e esclarecer o desaparecimento',2,180,75,'potion_minor_healing',1,1,true),
('recover_wagon_goods','Recuperar a carga perdida','Procure mercadorias e pertences que sobreviveram ao ataque e descubra para onde a carga foi levada.','side','story','recover_wagon_goods','Localizar e recuperar a carga',2,100,55,'material_iron_ore',2,2,true),
('patrulha-do-norte','Patrulha do Norte','Acompanhe a guarda até o posto isolado e descubra por que a comunicação foi interrompida.','side','npc','aldren-voss','Verificar o posto e retornar com um relatório',2,160,70,'potion_minor_healing',2,10,true),
('amostra-de-ferro-sombrio','Amostra de Ferro Sombrio','Encontre uma amostra limpa do minério na Mina de Ferro Sombrio e leve-a a Maelis.','side','npc','maelis-thorn','Coletar e entregar a amostra',2,140,60,'material_arcane_crystal',1,11,true),
('recuperar-caixa-de-tovin','Recuperar a caixa de Tovin','Localize a caixa com a etiqueta de Tovin e descubra quem desviou a carga. As duas escolhas de favor de Tovin levam à mesma missão, evitando recompensas duplicadas.','side','npc','tovin-pinhafina','Rastrear a caixa e devolvê-la ao mercado',2,150,85,'material_iron_ingot',2,12,true),
('recado-de-serena','Recado de Serena','Localize o destinatário do bilhete de Serena e descubra por que ele não voltou.','side','npc','serena-vale','Encontrar o viajante e entregar o recado',2,130,65,'potion_minor_essence',2,13,true),
('coleta-de-ervas','Coleta para Ilyra','Recolha ervas raras na clareira indicada e entregue-as à curandeira.','side','npc','ilyra-nascente','Recolher e entregar as ervas',2,120,50,'material_herb_bundle',3,14,true),
('buscar-mineiros','Mineiros desaparecidos','Investigue a galeria lacrada e procure sinais dos trabalhadores desaparecidos.','side','npc','bram-cordaferro','Investigar a galeria e localizar os mineiros',3,220,110,'material_iron_ingot',3,15,true),
('escolta-da-mensageira','Entrega urgente','Escolte uma entrega de Neris até o posto do norte e descubra quem segue os mensageiros.','side','npc','neris','Escoltar a entrega e identificar o perseguidor',2,170,90,'material_beast_hide',2,16,true),
('reliquia-do-santuario','Relíquia do santuário','Recupere a relíquia escondida na sala lateral e devolva-a a Irmão Caldus.','side','npc','irmao-caldus','Localizar e devolver a relíquia',2,240,120,'material_sun_essence',1,17,true),
('rastrear-covil','Rastrear o covil','Siga a trilha marcada por Vexa e descubra de onde as criaturas estão saindo.','side','npc','vexa-cinzafolha','Seguir os rastros e localizar o covil',3,190,95,'material_beast_hide',3,18,true),
('informante-garruk','Garruk como informante','Decida o destino de Garruk e use sua informação para localizar a rota dos vigias.','side','npc','garruk','Firmar o acordo e confirmar a rota dos vigias',2,180,80,'material_iron_ore',3,19,true),
('carta-anonima','Carta anônima','Descubra a origem de uma carta anônima que ameaça uma família influente.','side','npc','dama-odrana','Investigar a carta e identificar sua origem',3,210,130,'material_arcane_crystal',2,20,true),
('peca-complementar-da-torre','A peça complementar','Localize a peça complementar do fragmento nas Ruínas da Torre Partida.','side','npc','edrik-sem-sombra','Explorar a torre e recuperar a peça',3,260,150,'material_void_shard',1,21,true)
on conflict(quest_key) do update set
 title=excluded.title,description=excluded.description,quest_type=excluded.quest_type,source_type=excluded.source_type,
 source_key=excluded.source_key,objective_label=excluded.objective_label,objective_count=excluded.objective_count,
 xp_reward=excluded.xp_reward,gold_reward=excluded.gold_reward,reward_item_key=excluded.reward_item_key,
 reward_item_quantity=excluded.reward_item_quantity,sort_order=excluded.sort_order,active=true;

-- -----------------------------------------------------------------------------
-- 3. Histórico individual de distribuição de recompensas de missão.
-- -----------------------------------------------------------------------------
create table if not exists public.bpa_campaign_quest_rewards_v18 (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  quest_key text not null references public.bpa_quest_catalog_v18(quest_key) on delete restrict,
  character_id uuid not null references public.characters(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  xp_amount integer not null default 0,
  gold_amount integer not null default 0,
  reward_item_key text references public.character_item_catalog_v12(item_key) on delete restrict,
  reward_item_quantity integer not null default 0,
  created_at timestamptz not null default now(),
  unique(campaign_id,quest_key,character_id)
);

-- -----------------------------------------------------------------------------
-- 4. Recompensas de marcos de nível (5 a 50). A progressão principal continua
--     usando bpa_award_xp_v12: +1 ponto de talento por nível e cap 50.
-- -----------------------------------------------------------------------------
create table if not exists public.bpa_level_milestones_v18 (
  level_required integer primary key check (level_required in (5,10,15,20,25,30,35,40,45,50)),
  title text not null,
  description text not null,
  gold_reward integer not null default 0 check (gold_reward between 0 and 999999),
  reward_item_key text references public.character_item_catalog_v12(item_key) on delete restrict,
  reward_item_quantity integer not null default 0 check (reward_item_quantity between 0 and 20),
  sort_order integer not null,
  active boolean not null default true,
  check ((reward_item_key is null and reward_item_quantity=0) or (reward_item_key is not null and reward_item_quantity>0))
);

create table if not exists public.character_level_milestone_claims_v18 (
  character_id uuid not null references public.characters(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  level_required integer not null references public.bpa_level_milestones_v18(level_required) on delete restrict,
  gold_received integer not null default 0,
  reward_item_key text references public.character_item_catalog_v12(item_key) on delete restrict,
  reward_item_quantity integer not null default 0,
  claimed_at timestamptz not null default now(),
  primary key(character_id,level_required)
);

insert into public.bpa_level_milestones_v18(level_required,title,description,gold_reward,reward_item_key,reward_item_quantity,sort_order,active) values
(5,'Primeiro marco','O aventureiro já provou seu valor em diversas jornadas.',40,'potion_minor_healing',2,5,true),
(10,'Veterano de Aethra','Sua experiência permite reconhecer materiais raros.',80,'material_arcane_crystal',1,10,true),
(15,'Explorador experiente','O caminho já não intimida quem conhece tantos perigos.',120,'material_sun_essence',1,15,true),
(20,'Herói reconhecido','Seu nome começa a ser conhecido além de Valdora.',180,'material_void_shard',1,20,true),
(25,'Mestre de combate','Técnica e disciplina transformaram o aventureiro.',250,'potion_greater_healing',2,25,true),
(30,'Campeão regional','Aliados e comerciantes reconhecem seus feitos.',320,'material_arcane_crystal',3,30,true),
(35,'Guardião da companhia','Sua trajetória inspira os demais aventureiros.',400,'material_sun_essence',3,35,true),
(40,'Lenda viva','Poucos chegam tão longe e continuam de pé.',500,'material_void_shard',2,40,true),
(45,'Lenda de Aethra','A companhia confia a você as jornadas mais perigosas.',650,'potion_greater_essence',3,45,true),
(50,'Auge do aventureiro','O nível máximo foi alcançado. Seu legado permanece.',1000,'material_void_shard',5,50,true)
on conflict(level_required) do update set title=excluded.title,description=excluded.description,gold_reward=excluded.gold_reward,
 reward_item_key=excluded.reward_item_key,reward_item_quantity=excluded.reward_item_quantity,sort_order=excluded.sort_order,active=true;

-- -----------------------------------------------------------------------------
-- 5. RLS e grants: leitura para membros/usuário próprio; toda escrita por RPC.
-- -----------------------------------------------------------------------------
alter table public.bpa_quest_catalog_v18 enable row level security;
alter table public.bpa_campaign_quests_v18 enable row level security;
alter table public.bpa_campaign_quest_events_v18 enable row level security;
alter table public.bpa_campaign_quest_rewards_v18 enable row level security;
alter table public.bpa_level_milestones_v18 enable row level security;
alter table public.character_level_milestone_claims_v18 enable row level security;

drop policy if exists bpa_quest_catalog_read_v18 on public.bpa_quest_catalog_v18;
create policy bpa_quest_catalog_read_v18 on public.bpa_quest_catalog_v18 for select to authenticated using (active=true);
drop policy if exists bpa_campaign_quests_read_v18 on public.bpa_campaign_quests_v18;
create policy bpa_campaign_quests_read_v18 on public.bpa_campaign_quests_v18 for select to authenticated using (public.is_campaign_member(campaign_id));
drop policy if exists bpa_campaign_quest_events_read_v18 on public.bpa_campaign_quest_events_v18;
create policy bpa_campaign_quest_events_read_v18 on public.bpa_campaign_quest_events_v18 for select to authenticated using (public.is_campaign_member(campaign_id));
drop policy if exists bpa_campaign_quest_rewards_read_v18 on public.bpa_campaign_quest_rewards_v18;
create policy bpa_campaign_quest_rewards_read_v18 on public.bpa_campaign_quest_rewards_v18 for select to authenticated using (owner_id=auth.uid());
drop policy if exists bpa_level_milestones_read_v18 on public.bpa_level_milestones_v18;
create policy bpa_level_milestones_read_v18 on public.bpa_level_milestones_v18 for select to authenticated using (active=true);
drop policy if exists character_level_milestone_claims_read_v18 on public.character_level_milestone_claims_v18;
create policy character_level_milestone_claims_read_v18 on public.character_level_milestone_claims_v18 for select to authenticated using (owner_id=auth.uid());

revoke insert,update,delete on public.bpa_quest_catalog_v18,public.bpa_campaign_quests_v18,public.bpa_campaign_quest_events_v18,
 public.bpa_campaign_quest_rewards_v18,public.bpa_level_milestones_v18,public.character_level_milestone_claims_v18 from public,anon,authenticated;
grant select on public.bpa_quest_catalog_v18,public.bpa_campaign_quests_v18,public.bpa_campaign_quest_events_v18,
 public.bpa_campaign_quest_rewards_v18,public.bpa_level_milestones_v18,public.character_level_milestone_claims_v18 to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Sincronização automática das missões já registradas pela narrativa (v1.3)
--     e dos pedidos aceitos nos diálogos de NPC (v1.6).
-- -----------------------------------------------------------------------------
create or replace function public.bpa_v18_sync_campaign_quests(p_campaign_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_campaign public.campaigns%rowtype;
  v_exp public.bpa_campaign_exploration_v14%rowtype;
  v_entry record;
  v_catalog public.bpa_quest_catalog_v18%rowtype;
  v_status text;
  v_progress integer;
  v_sync_key text;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then
    raise exception 'Acesso restrito aos integrantes da companhia.';
  end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  if not found then raise exception 'Campanha não encontrada.'; end if;

  for v_entry in select key,value from jsonb_each(coalesce(v_campaign.game_state#>'{narrative,missions}','{}'::jsonb)) loop
    select * into v_catalog from public.bpa_quest_catalog_v18 where quest_key=v_entry.key and source_type='story' and active=true;
    if found then
      v_status:=case when v_entry.value->>'status'='completed' then 'completed'
        when v_entry.value->>'status'='active' then 'active' when v_entry.value->>'status'='failed' then 'failed' else 'available' end;
      v_progress:=greatest(0,coalesce((v_entry.value->>'progress')::integer,0));
      if v_status='completed' then v_progress:=v_catalog.objective_count; end if;
      insert into public.bpa_campaign_quests_v18(campaign_id,quest_key,status,progress_count,accepted_at,completed_at)
      values(p_campaign_id,v_entry.key,v_status,least(v_catalog.objective_count,v_progress),
        case when v_status in ('active','completed') then now() else null end,
        case when v_status='completed' then now() else null end)
      on conflict(campaign_id,quest_key) do update set
        progress_count=greatest(public.bpa_campaign_quests_v18.progress_count,excluded.progress_count),
        status=case when public.bpa_campaign_quests_v18.status in ('claimed','completed','failed') then public.bpa_campaign_quests_v18.status
          when excluded.status='completed' then 'completed'
          when public.bpa_campaign_quests_v18.status='active' and excluded.status='available' then 'active'
          else excluded.status end,
        completed_at=case when public.bpa_campaign_quests_v18.status in ('claimed','completed') then public.bpa_campaign_quests_v18.completed_at
          when excluded.status='completed' then coalesce(public.bpa_campaign_quests_v18.completed_at,now()) else public.bpa_campaign_quests_v18.completed_at end,
        updated_at=now();
    end if;
  end loop;

  select * into v_exp from public.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id;
  if found then
    for v_entry in select key,value from jsonb_each(coalesce(v_exp.state->'npc_quests','{}'::jsonb)) loop
      -- As duas escolhas de Tovin representam a mesma encomenda. Unifique a chave
      -- para que a companhia não receba duas cópias da mesma missão/recompensa.
      v_sync_key:=case when v_entry.key='caixa-desviada' then 'recuperar-caixa-de-tovin' else v_entry.key end;
      select * into v_catalog from public.bpa_quest_catalog_v18 where quest_key=v_sync_key and source_type='npc' and active=true;
      if found then
        insert into public.bpa_campaign_quests_v18(campaign_id,quest_key,status,progress_count,accepted_by,accepted_at)
        values(p_campaign_id,v_sync_key,'active',0,null,coalesce((v_entry.value->>'created_at')::timestamptz,now()))
        on conflict(campaign_id,quest_key) do update set
          status=case when public.bpa_campaign_quests_v18.status='available' then 'active' else public.bpa_campaign_quests_v18.status end,
          accepted_at=coalesce(public.bpa_campaign_quests_v18.accepted_at,excluded.accepted_at),
          updated_at=now();
      end if;
    end loop;
  end if;
end; $$;

-- -----------------------------------------------------------------------------
-- 7. Consulta compartilhada de missões.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_v18_get_quest_status(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_is_host boolean; v_missions jsonb; v_events jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito aos integrantes da companhia.'; end if;
  perform public.bpa_v18_sync_campaign_quests(p_campaign_id);
  select (created_by=auth.uid()) into v_is_host from public.campaigns where id=p_campaign_id;
  select coalesce(jsonb_agg(
    to_jsonb(cat) || jsonb_build_object(
      'status',coalesce(state.status,'available'),
      'progress_count',coalesce(state.progress_count,0),
      'accepted_at',state.accepted_at,'completed_at',state.completed_at,'claimed_at',state.claimed_at,
      'can_claim',coalesce(state.status,'available')='completed'
    ) order by cat.sort_order,cat.title
  ),'[]'::jsonb) into v_missions
  from public.bpa_quest_catalog_v18 cat
  left join public.bpa_campaign_quests_v18 state on state.campaign_id=p_campaign_id and state.quest_key=cat.quest_key
  where cat.active=true
    and (cat.source_type<>'npc' or state.quest_key is not null)
    and (state.status is distinct from 'failed');
  select coalesce(jsonb_agg(to_jsonb(recent) order by recent.created_at desc),'[]'::jsonb) into v_events
  from (
    select e.id,e.quest_key,c.title as quest_title,e.event_type,e.progress_before,e.progress_after,e.created_at
    from public.bpa_campaign_quest_events_v18 e
    join public.bpa_quest_catalog_v18 c on c.quest_key=e.quest_key
    where e.campaign_id=p_campaign_id
    order by e.created_at desc
    limit 8
  ) recent;
  return jsonb_build_object('started',true,'is_host',coalesce(v_is_host,false),'missions',v_missions,'events',v_events,
    'main_count',(select count(*) from public.bpa_campaign_quests_v18 q join public.bpa_quest_catalog_v18 c using(quest_key) where q.campaign_id=p_campaign_id and c.quest_type='main' and q.status in ('active','completed','claimed')),
    'side_count',(select count(*) from public.bpa_campaign_quests_v18 q join public.bpa_quest_catalog_v18 c using(quest_key) where q.campaign_id=p_campaign_id and c.quest_type='side' and q.status in ('active','completed','claimed')),
    'completed_count',(select count(*) from public.bpa_campaign_quests_v18 where campaign_id=p_campaign_id and status in ('completed','claimed')),
    'claimed_count',(select count(*) from public.bpa_campaign_quests_v18 where campaign_id=p_campaign_id and status='claimed'));
end; $$;

-- -----------------------------------------------------------------------------
-- 8. Aceitar missão disponível e registrar etapas do objetivo (somente anfitrião).
-- -----------------------------------------------------------------------------
create or replace function public.bpa_v18_activate_quest(p_campaign_id uuid,p_quest_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_cat public.bpa_quest_catalog_v18%rowtype; v_state public.bpa_campaign_quests_v18%rowtype;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode aceitar uma missão para a companhia.'; end if;
  if v_campaign.status not in ('active','paused') then raise exception 'Abra a sessão da campanha antes de aceitar missões.'; end if;
  select * into v_cat from public.bpa_quest_catalog_v18 where quest_key=p_quest_key and active=true;
  if not found then raise exception 'Missão não encontrada.'; end if;
  if v_cat.source_type='npc' and not exists(
    select 1 from public.bpa_campaign_exploration_v14 e
    where e.campaign_id=p_campaign_id and (
      coalesce(e.state->'npc_quests','{}'::jsonb) ? p_quest_key
      or (p_quest_key='recuperar-caixa-de-tovin' and coalesce(e.state->'npc_quests','{}'::jsonb) ? 'caixa-desviada')
    )
  ) then
    raise exception 'Esta missão só pode ser aceita depois de recebida no diálogo com o NPC.';
  end if;
  insert into public.bpa_campaign_quests_v18(campaign_id,quest_key,status,accepted_by,accepted_at)
  values(p_campaign_id,p_quest_key,'active',auth.uid(),now())
  on conflict(campaign_id,quest_key) do update set status='active',accepted_by=auth.uid(),accepted_at=coalesce(public.bpa_campaign_quests_v18.accepted_at,now()),updated_at=now()
    where public.bpa_campaign_quests_v18.status='available'
  returning * into v_state;
  if not found then raise exception 'Esta missão já foi aceita, concluída ou teve a recompensa distribuída.'; end if;
  insert into public.bpa_campaign_quest_events_v18(campaign_id,quest_key,actor_id,event_type,progress_before,progress_after,payload)
  values(p_campaign_id,p_quest_key,auth.uid(),'accepted',0,0,jsonb_build_object('title',v_cat.title));
  return jsonb_build_object('quest_key',p_quest_key,'status',v_state.status,'objective_count',v_cat.objective_count);
end; $$;

create or replace function public.bpa_v18_advance_quest(p_campaign_id uuid,p_quest_key text,p_delta integer default 1)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_cat public.bpa_quest_catalog_v18%rowtype; v_state public.bpa_campaign_quests_v18%rowtype;
  v_before integer; v_after integer; v_status text;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  if p_delta is null or p_delta not between 1 and 5 then raise exception 'O avanço deve ser de 1 a 5 etapas.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode registrar o progresso das missões.'; end if;
  if v_campaign.status not in ('active','paused') then raise exception 'A sessão precisa estar ativa ou pausada.'; end if;
  select * into v_cat from public.bpa_quest_catalog_v18 where quest_key=p_quest_key and active=true;
  if not found then raise exception 'Missão não encontrada.'; end if;
  select * into v_state from public.bpa_campaign_quests_v18 where campaign_id=p_campaign_id and quest_key=p_quest_key for update;
  if not found or v_state.status<>'active' then raise exception 'A missão precisa estar em andamento para avançar.'; end if;
  v_before:=v_state.progress_count;
  v_after:=least(v_cat.objective_count,v_before+p_delta);
  v_status:=case when v_after>=v_cat.objective_count then 'completed' else 'active' end;
  update public.bpa_campaign_quests_v18 set progress_count=v_after,status=v_status,
    completed_at=case when v_status='completed' then now() else null end,updated_at=now()
  where campaign_id=p_campaign_id and quest_key=p_quest_key;
  insert into public.bpa_campaign_quest_events_v18(campaign_id,quest_key,actor_id,event_type,progress_before,progress_after,payload)
  values(p_campaign_id,p_quest_key,auth.uid(),case when v_status='completed' then 'completed' else 'progress' end,
    v_before,v_after,jsonb_build_object('title',v_cat.title,'objective_count',v_cat.objective_count));
  return jsonb_build_object('quest_key',p_quest_key,'status',v_status,'progress_count',v_after,'objective_count',v_cat.objective_count,'xp_reward',v_cat.xp_reward,'gold_reward',v_cat.gold_reward);
end; $$;

-- -----------------------------------------------------------------------------
-- 9. Concessão de XP vinculada à campanha específica que concluiu a missão.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_v18_award_campaign_xp(
  p_campaign_id uuid,p_character_id uuid,p_amount integer,p_reason text default ''
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_character public.characters%rowtype;
  v_progress public.character_progression_v12%rowtype;
  v_new_xp integer; v_old_level integer; v_new_level integer; v_levels_gained integer;
  v_base jsonb; v_hp_per_level integer; v_resource_per_level integer:=1;
  v_hp_max integer; v_hp_current integer; v_resource_max integer; v_resource_current integer;
  v_old_hp_max integer; v_old_resource_max integer;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  if p_amount is null or p_amount not between 1 and 5000 then raise exception 'A recompensa deve estar entre 1 e 5.000 XP.'; end if;
  if coalesce(char_length(p_reason),0)>120 then raise exception 'A justificativa deve ter no máximo 120 caracteres.'; end if;
  if not exists(select 1 from public.campaigns cp where cp.id=p_campaign_id and cp.created_by=auth.uid() and cp.status in ('active','paused')) then
    raise exception 'Somente o anfitrião da campanha ativa ou pausada pode conceder esta recompensa.';
  end if;
  if not exists(select 1 from public.campaign_members cm where cm.campaign_id=p_campaign_id and cm.character_id=p_character_id) then
    raise exception 'O personagem não integra esta campanha.';
  end if;
  select * into v_character from public.characters where id=p_character_id for update;
  if not found then raise exception 'Personagem não encontrado.'; end if;
  select * into v_progress from public.character_progression_v12 where character_id=p_character_id for update;
  if not found then raise exception 'Dados de progressão não encontrados. Execute a migração v1.2.'; end if;
  v_old_level:=v_character.level;
  v_new_xp:=least(public.bpa_xp_for_level_v12(50),v_progress.xp_total+p_amount);
  v_new_level:=public.bpa_level_for_xp_v12(v_new_xp);
  v_levels_gained:=greatest(0,v_new_level-v_old_level);
  v_base:=public.bpa_derive_character_stats_v11(v_character.class_key,v_character.attributes);
  v_hp_per_level:=case v_character.class_key when 'guardiao' then 8 when 'arcanista' then 5 when 'duelista' then 7 else 6 end;
  v_old_hp_max:=coalesce((v_character.derived_stats->>'hp_max')::integer,(v_base->>'hp_max')::integer,1);
  v_old_resource_max:=coalesce((v_character.derived_stats->>'resource_max')::integer,(v_base->>'resource_max')::integer,1);
  v_hp_max:=(v_base->>'hp_max')::integer+(v_new_level-1)*v_hp_per_level;
  v_resource_max:=(v_base->>'resource_max')::integer+(v_new_level-1)*v_resource_per_level;
  v_hp_current:=least(v_hp_max,greatest(0,v_progress.hp_current)+greatest(0,v_hp_max-v_old_hp_max));
  v_resource_current:=least(v_resource_max,greatest(0,v_progress.resource_current)+greatest(0,v_resource_max-v_old_resource_max));
  update public.character_progression_v12 set xp_total=v_new_xp,hp_current=v_hp_current,resource_current=v_resource_current,
    talent_points=talent_points+v_levels_gained,updated_at=now() where character_id=p_character_id;
  update public.characters set level=v_new_level,
    derived_stats=v_base||jsonb_build_object('hp_max',v_hp_max,'hp_current',v_hp_current,'resource_max',v_resource_max,'resource_current',v_resource_current),
    updated_at=now() where id=p_character_id;
  update public.campaign_members set character_summary=coalesce(character_summary,'{}'::jsonb)||jsonb_build_object(
    'level',v_new_level,'derived_stats',(select c.derived_stats from public.characters c where c.id=p_character_id)
  ) where campaign_id=p_campaign_id and character_id=p_character_id;
  insert into public.character_xp_log_v12(character_id,owner_id,campaign_id,amount,reason,old_level,new_level)
  values(p_character_id,v_character.owner_id,p_campaign_id,p_amount,coalesce(trim(p_reason),''),v_old_level,v_new_level);
  return jsonb_build_object('character_id',p_character_id,'xp_total',v_new_xp,'old_level',v_old_level,'new_level',v_new_level,
    'levels_gained',v_levels_gained,'talent_points_gained',v_levels_gained,'gold',v_progress.gold,'hp_current',v_hp_current,
    'hp_max',v_hp_max,'resource_current',v_resource_current,'resource_max',v_resource_max,'at_level_cap',v_new_level=50);
end; $$;

-- -----------------------------------------------------------------------------
-- 10. Distribuição atômica de XP, moedas e item a todos os personagens.

--     A recompensa só pode ser reivindicada uma vez por campanha/missão.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_v18_claim_quest_rewards(p_campaign_id uuid,p_quest_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_campaign public.campaigns%rowtype; v_cat public.bpa_quest_catalog_v18%rowtype; v_state public.bpa_campaign_quests_v18%rowtype;
  v_member record; v_progress public.character_progression_v12%rowtype; v_item public.character_item_catalog_v12%rowtype;
  v_xp_outcome jsonb; v_characters integer:=0; v_levels integer:=0; v_results jsonb:='[]'::jsonb;
  v_gold integer; v_item_quantity integer; v_existing_quantity integer;
begin
  if auth.uid() is null then raise exception 'Faça login para distribuir recompensas.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode distribuir recompensas.'; end if;
  if v_campaign.status not in ('active','paused') then raise exception 'A campanha precisa estar ativa ou pausada para distribuir recompensas.'; end if;
  select * into v_cat from public.bpa_quest_catalog_v18 where quest_key=p_quest_key and active=true;
  if not found then raise exception 'Missão não encontrada.'; end if;
  select * into v_state from public.bpa_campaign_quests_v18 where campaign_id=p_campaign_id and quest_key=p_quest_key for update;
  if not found or v_state.status<>'completed' then raise exception 'A missão precisa estar concluída antes de distribuir recompensas.'; end if;
  if exists(select 1 from public.bpa_campaign_quest_rewards_v18 where campaign_id=p_campaign_id and quest_key=p_quest_key) then
    raise exception 'As recompensas desta missão já foram distribuídas.';
  end if;
  select * into v_item from public.character_item_catalog_v12 where item_key=v_cat.reward_item_key and active=true;
  if v_cat.reward_item_key is not null and not found then raise exception 'O item de recompensa não está disponível no catálogo.'; end if;

  for v_member in
    select c.id as character_id,c.owner_id,c.name
    from public.campaign_members cm join public.characters c on c.id=cm.character_id
    join public.character_progression_v12 p on p.character_id=c.id
    where cm.campaign_id=p_campaign_id order by c.name,c.id
  loop
    v_xp_outcome:='{}'::jsonb;
    if v_cat.xp_reward>0 then
      v_xp_outcome:=public.bpa_v18_award_campaign_xp(p_campaign_id,v_member.character_id,v_cat.xp_reward,'Missão: '||left(v_cat.title,100));
      v_levels:=v_levels+coalesce((v_xp_outcome->>'levels_gained')::integer,0);
    end if;
    select * into v_progress from public.character_progression_v12 where character_id=v_member.character_id and owner_id=v_member.owner_id for update;
    v_gold:=greatest(0,least(v_cat.gold_reward,999999-coalesce(v_progress.gold,0)));
    update public.character_progression_v12 set gold=gold+v_gold,updated_at=now() where character_id=v_member.character_id;
    v_item_quantity:=0;
    if v_cat.reward_item_key is not null and v_cat.reward_item_quantity>0 then
      select quantity into v_existing_quantity from public.character_item_inventory_v12
      where character_id=v_member.character_id and item_key=v_cat.reward_item_key for update;
      if found then
        v_item_quantity:=greatest(0,least(v_cat.reward_item_quantity,99-v_existing_quantity));
        if v_item_quantity>0 then
          update public.character_item_inventory_v12 set quantity=quantity+v_item_quantity
          where character_id=v_member.character_id and item_key=v_cat.reward_item_key;
        end if;
      else
        v_item_quantity:=least(99,v_cat.reward_item_quantity);
        if v_item_quantity>0 then
          insert into public.character_item_inventory_v12(character_id,owner_id,item_key,slot_key,quantity,is_equipped,upgrade_level)
          values(v_member.character_id,v_member.owner_id,v_cat.reward_item_key,v_item.slot_key,v_item_quantity,false,0);
        end if;
      end if;
    end if;
    insert into public.bpa_campaign_quest_rewards_v18(campaign_id,quest_key,character_id,owner_id,xp_amount,gold_amount,reward_item_key,reward_item_quantity)
    values(p_campaign_id,p_quest_key,v_member.character_id,v_member.owner_id,v_cat.xp_reward,v_gold,v_cat.reward_item_key,v_item_quantity);
    v_characters:=v_characters+1;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('character_id',v_member.character_id,'character_name',v_member.name,'xp',v_cat.xp_reward,'gold',v_gold,'item_quantity',v_item_quantity,'level_outcome',v_xp_outcome));
  end loop;
  if v_characters=0 then raise exception 'A campanha não possui personagens com progressão para receber a recompensa.'; end if;
  update public.bpa_campaign_quests_v18 set status='claimed',claimed_at=now(),updated_at=now()
  where campaign_id=p_campaign_id and quest_key=p_quest_key;
  insert into public.bpa_campaign_quest_events_v18(campaign_id,quest_key,actor_id,event_type,progress_before,progress_after,payload)
  values(p_campaign_id,p_quest_key,auth.uid(),'rewarded',v_state.progress_count,v_state.progress_count,
    jsonb_build_object('characters',v_characters,'xp_per_character',v_cat.xp_reward,'gold_per_character',v_cat.gold_reward,'item_key',v_cat.reward_item_key,'item_quantity',v_cat.reward_item_quantity));
  return jsonb_build_object('claimed',true,'quest_key',p_quest_key,'quest_title',v_cat.title,'characters',v_characters,
    'xp_per_character',v_cat.xp_reward,'gold_per_character',v_cat.gold_reward,'total_levels_gained',v_levels,'rewards',v_results);
end; $$;

-- -----------------------------------------------------------------------------
-- 11. Consulta e resgate dos marcos de nível pelo próprio dono da ficha.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_v18_get_level_rewards(p_character_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_character public.characters%rowtype; v_rewards jsonb;
begin
  if auth.uid() is null then raise exception 'Faça login para consultar os marcos.'; end if;
  select * into v_character from public.characters where id=p_character_id and owner_id=auth.uid();
  if not found then raise exception 'A ficha não pertence à sua conta.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'level_required',m.level_required,'title',m.title,'description',m.description,'gold_reward',m.gold_reward,
    'reward_item_key',m.reward_item_key,'reward_item_quantity',m.reward_item_quantity,'item_name',i.name,
    'status',case when cl.character_id is not null then 'claimed' when v_character.level>=m.level_required then 'claimable' else 'locked' end
  ) order by m.sort_order),'[]'::jsonb) into v_rewards
  from public.bpa_level_milestones_v18 m
  left join public.character_level_milestone_claims_v18 cl on cl.character_id=p_character_id and cl.level_required=m.level_required
  left join public.character_item_catalog_v12 i on i.item_key=m.reward_item_key
  where m.active=true;
  return jsonb_build_object('character_level',v_character.level,'milestones',v_rewards);
end; $$;

create or replace function public.bpa_v18_claim_level_reward(p_character_id uuid,p_level_required integer)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_character public.characters%rowtype; v_progress public.character_progression_v12%rowtype;
  v_milestone public.bpa_level_milestones_v18%rowtype; v_item public.character_item_catalog_v12%rowtype;
  v_gold integer; v_item_quantity integer; v_existing_quantity integer;
begin
  if auth.uid() is null then raise exception 'Faça login para resgatar a recompensa.'; end if;
  select * into v_character from public.characters where id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'A ficha não pertence à sua conta.'; end if;
  select * into v_milestone from public.bpa_level_milestones_v18 where level_required=p_level_required and active=true;
  if not found then raise exception 'Marco de nível não encontrado.'; end if;
  if v_character.level<p_level_required then raise exception 'Você ainda precisa alcançar o nível %.',p_level_required; end if;
  if exists(select 1 from public.character_level_milestone_claims_v18 where character_id=p_character_id and level_required=p_level_required) then
    raise exception 'Esta recompensa de nível já foi resgatada.';
  end if;
  select * into v_progress from public.character_progression_v12 where character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Progressão da ficha não encontrada.'; end if;
  v_gold:=greatest(0,least(v_milestone.gold_reward,999999-coalesce(v_progress.gold,0)));
  v_item_quantity:=0;
  if v_milestone.reward_item_key is not null then
    select * into v_item from public.character_item_catalog_v12 where item_key=v_milestone.reward_item_key and active=true;
    if not found then raise exception 'O item do marco não está disponível.'; end if;
    select quantity into v_existing_quantity from public.character_item_inventory_v12
    where character_id=p_character_id and item_key=v_milestone.reward_item_key for update;
    if found then
      v_item_quantity:=greatest(0,least(v_milestone.reward_item_quantity,99-v_existing_quantity));
      if v_item_quantity>0 then
        update public.character_item_inventory_v12 set quantity=quantity+v_item_quantity
        where character_id=p_character_id and item_key=v_milestone.reward_item_key;
      end if;
    else
      v_item_quantity:=least(99,v_milestone.reward_item_quantity);
      if v_item_quantity>0 then
        insert into public.character_item_inventory_v12(character_id,owner_id,item_key,slot_key,quantity,is_equipped,upgrade_level)
        values(p_character_id,auth.uid(),v_milestone.reward_item_key,v_item.slot_key,v_item_quantity,false,0);
      end if;
    end if;
  end if;
  update public.character_progression_v12 set gold=gold+v_gold,updated_at=now() where character_id=p_character_id;
  insert into public.character_level_milestone_claims_v18(character_id,owner_id,level_required,gold_received,reward_item_key,reward_item_quantity)
  values(p_character_id,auth.uid(),p_level_required,v_gold,v_milestone.reward_item_key,v_item_quantity);
  return jsonb_build_object('claimed',true,'level_required',p_level_required,'title',v_milestone.title,
    'gold_received',v_gold,'item_key',v_milestone.reward_item_key,'item_quantity',v_item_quantity);
end; $$;

-- -----------------------------------------------------------------------------
-- 12. Permissões das RPCs e Realtime.
-- -----------------------------------------------------------------------------
revoke all on function public.bpa_v18_sync_campaign_quests(uuid) from public,anon,authenticated;
revoke all on function public.bpa_v18_award_campaign_xp(uuid,uuid,integer,text) from public,anon,authenticated;
revoke all on function public.bpa_v18_get_quest_status(uuid) from public,anon;
revoke all on function public.bpa_v18_activate_quest(uuid,text) from public,anon;
revoke all on function public.bpa_v18_advance_quest(uuid,text,integer) from public,anon;
revoke all on function public.bpa_v18_claim_quest_rewards(uuid,text) from public,anon;
revoke all on function public.bpa_v18_get_level_rewards(uuid) from public,anon;
revoke all on function public.bpa_v18_claim_level_reward(uuid,integer) from public,anon;
grant execute on function public.bpa_v18_get_quest_status(uuid) to authenticated;
grant execute on function public.bpa_v18_activate_quest(uuid,text) to authenticated;
grant execute on function public.bpa_v18_advance_quest(uuid,text,integer) to authenticated;
grant execute on function public.bpa_v18_claim_quest_rewards(uuid,text) to authenticated;
grant execute on function public.bpa_v18_get_level_rewards(uuid) to authenticated;
grant execute on function public.bpa_v18_claim_level_reward(uuid,integer) to authenticated;

do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='bpa_campaign_quests_v18') then
      alter publication supabase_realtime add table public.bpa_campaign_quests_v18;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='bpa_campaign_quest_events_v18') then
      alter publication supabase_realtime add table public.bpa_campaign_quest_events_v18;
    end if;
  end if;
end $$;

comment on table public.bpa_campaign_quests_v18 is 'Estado persistente e compartilhado das missões por campanha v1.8.0.';
comment on table public.bpa_campaign_quest_rewards_v18 is 'Registro idempotente da distribuição de recompensas de missão por personagem.';
comment on table public.character_level_milestone_claims_v18 is 'Resgate único de recompensas pelos marcos de nível do personagem.';
comment on function public.bpa_v18_award_campaign_xp(uuid,uuid,integer,text) is 'Concede XP ao personagem da campanha específica e atualiza nível, recursos e histórico.';
comment on function public.bpa_v18_claim_quest_rewards(uuid,text) is 'Distribui XP, moedas e itens uma única vez a todos os personagens participantes.';
