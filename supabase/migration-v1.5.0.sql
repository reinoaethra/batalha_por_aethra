-- BATALHA POR AETHRA · MIGRAÇÃO v1.5.0
-- Monstros, chefes, inteligência de combate e eventos de campo.
-- Pré-requisito: migrações v1.0 a v1.4.0 já aplicadas no projeto exclusivo Batalha por Aethra.
-- Execute UMA VEZ. Não execute SQL do projeto Reino de Aethra.

create extension if not exists pgcrypto;

create table if not exists public.bpa_combat_monsters_v15 (
  monster_key text primary key,
  display_name text not null,
  tier integer not null default 1 check (tier between 1 and 10),
  size_key text not null default 'medium' check (size_key in ('small','medium','large','huge','gargantuan')),
  hp_max integer not null check (hp_max between 1 and 5000),
  armor_class integer not null check (armor_class between 5 and 35),
  attack_bonus integer not null check (attack_bonus between 0 and 30),
  damage_min integer not null check (damage_min between 0 and 500),
  damage_max integer not null check (damage_max between damage_min and 700),
  initiative_bonus integer not null default 0 check (initiative_bonus between -5 and 20),
  xp_reward integer not null default 10 check (xp_reward between 0 and 50000),
  ai_profile text not null default 'aggressive' check (ai_profile in ('aggressive','hunter','ambusher','caster','guardian','brute','boss')),
  is_boss boolean not null default false,
  special_name text not null default '',
  special_damage integer not null default 0 check (special_damage between 0 and 500),
  special_every_round integer not null default 0 check (special_every_round between 0 and 20),
  phase_two_threshold integer not null default 65 check (phase_two_threshold between 1 and 99),
  phase_three_threshold integer not null default 30 check (phase_three_threshold between 1 and 98),
  miniature_path text not null default '',
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.bpa_combat_encounters_v15 (
  encounter_key text primary key,
  title text not null,
  description text not null default '',
  map_key text not null references public.bpa_exploration_maps_v14(map_key),
  threat text not null default 'moderada' check (threat in ('baixa','moderada','alta','chefe','lendaria')),
  monster_roster jsonb not null check (jsonb_typeof(monster_roster)='array'),
  hazard_events jsonb not null default '[]'::jsonb check (jsonb_typeof(hazard_events)='array'),
  xp_reward integer not null default 50 check (xp_reward between 0 and 50000),
  gold_reward integer not null default 0 check (gold_reward between 0 and 50000),
  active boolean not null default true,
  sort_order integer not null default 100
);

create table if not exists public.bpa_campaign_combats_v15 (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  encounter_key text not null references public.bpa_combat_encounters_v15(encounter_key),
  status text not null default 'active' check (status in ('active','won','lost','abandoned')),
  state jsonb not null default '{}'::jsonb check (jsonb_typeof(state)='object'),
  started_by uuid references auth.users(id) on delete set null,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists public.bpa_campaign_combat_events_v15 (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists bpa_combat_events_campaign_recent_v15
  on public.bpa_campaign_combat_events_v15(campaign_id, created_at desc);

alter table public.bpa_combat_monsters_v15 enable row level security;
alter table public.bpa_combat_encounters_v15 enable row level security;
alter table public.bpa_campaign_combats_v15 enable row level security;
alter table public.bpa_campaign_combat_events_v15 enable row level security;

drop policy if exists bpa_campaign_combat_read_v15 on public.bpa_campaign_combats_v15;
create policy bpa_campaign_combat_read_v15 on public.bpa_campaign_combats_v15
  for select to authenticated using (public.is_campaign_member(campaign_id));
drop policy if exists bpa_campaign_combat_events_read_v15 on public.bpa_campaign_combat_events_v15;
create policy bpa_campaign_combat_events_read_v15 on public.bpa_campaign_combat_events_v15
  for select to authenticated using (public.is_campaign_member(campaign_id));
revoke all on public.bpa_combat_monsters_v15,public.bpa_combat_encounters_v15,
  public.bpa_campaign_combats_v15,public.bpa_campaign_combat_events_v15 from public,anon,authenticated;
grant select on public.bpa_campaign_combats_v15,public.bpa_campaign_combat_events_v15 to authenticated;

do $$
begin
  begin alter publication supabase_realtime add table public.bpa_campaign_combats_v15;
  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.bpa_campaign_combat_events_v15;
  exception when duplicate_object then null; end;
exception when undefined_object then
  raise notice 'Publicação supabase_realtime não encontrada; habilite as duas tabelas de combate manualmente.';
end $$;

-- Catálogo de monstros: as miniaturas PNG são arquivos locais do site; os atributos ficam no banco.
insert into public.bpa_combat_monsters_v15
(monster_key,display_name,tier,size_key,hp_max,armor_class,attack_bonus,damage_min,damage_max,initiative_bonus,xp_reward,ai_profile,is_boss,special_name,special_damage,special_every_round,phase_two_threshold,phase_three_threshold,miniature_path)
values
('goblin','Goblin das Cinzas',1,'small',18,12,3,3,6,3,18,'ambusher',false,'Ataque oportunista',2,0,65,30,'./assets/miniatures/monsters/monster-goblin.png'),
('lobo-cinzento','Lobo Cinzento',1,'medium',22,13,4,4,7,4,22,'hunter',false,'Mordida de caça',2,0,65,30,'./assets/miniatures/monsters/monster-lobo-cinzento.png'),
('aranha-umbrafunda','Aranha Umbrafunda',2,'large',34,14,4,4,8,2,38,'ambusher',false,'Veneno debilitante',3,0,65,30,'./assets/miniatures/monsters/monster-aranha-umbrafunda.png'),
('cultista-cinzento','Cultista Cinzento',2,'medium',30,13,4,4,8,1,35,'caster',false,'Rajada profana',4,2,65,30,'./assets/miniatures/monsters/monster-cultista-cinzento.png'),
('drakthar','Drakthar',3,'large',52,15,6,6,11,1,65,'brute',false,'Investida brutal',4,0,65,30,'./assets/miniatures/monsters/monster-drakthar.png'),
('campeao-orc','Campeão Orc',3,'medium',58,15,6,6,12,0,70,'brute',false,'Golpe demolidor',5,0,65,30,'./assets/miniatures/monsters/monster-campeao-orc.png'),
('cavaleiro-solar','Cavaleiro Solar',4,'medium',64,17,7,7,12,1,85,'guardian',false,'Contra-ataque radiante',5,2,65,30,'./assets/miniatures/monsters/monster-cavaleiro-solar.png'),
('espectro-ruptura','Espectro da Ruptura',3,'medium',46,15,6,5,10,4,72,'caster',false,'Toque espectral',4,2,65,30,'./assets/miniatures/monsters/monster-espectro-ruptura.png'),
('golem-basalto','Golem de Basalto',4,'large',92,17,7,8,14,-1,110,'brute',false,'Abalo sísmico',6,3,65,30,'./assets/miniatures/monsters/monster-golem-basalto.png'),
('sereia-abissal','Sereia Abissal',4,'medium',60,15,7,6,11,3,105,'caster',false,'Canto de vertigem',5,2,65,30,'./assets/miniatures/monsters/monster-sereia-abissal.png'),
('acolito-solar','Acólito Solar',3,'medium',48,14,6,5,10,2,78,'caster',false,'Lança de luz',5,2,65,30,'./assets/miniatures/monsters/monster-acolito-solar.png'),
('arauto-vazio','Arauto do Vazio',5,'medium',76,16,8,7,13,3,145,'caster',false,'Fenda do vazio',7,2,65,30,'./assets/miniatures/monsters/monster-arauto-vazio.png'),
('arconte-solar','Arconte Solar',6,'large',118,18,9,9,16,2,210,'guardian',false,'Explosão solar',8,2,65,30,'./assets/miniatures/monsters/monster-arconte-solar.png'),
('caranguejo-coral','Caranguejo de Coral',2,'large',42,16,5,5,9,-1,48,'guardian',false,'Pinças esmagadoras',3,0,65,30,'./assets/miniatures/monsters/monster-caranguejo-coral.png'),
('colosso-sal','Colosso de Sal',6,'huge',150,18,9,10,18,-2,260,'brute',false,'Onda de sal',9,3,65,30,'./assets/miniatures/monsters/monster-colosso-sal.png'),
('colosso-umbra','Colosso da Umbra',7,'huge',178,19,10,11,20,0,320,'brute',false,'Esmagamento sombrio',10,2,65,30,'./assets/miniatures/monsters/monster-colosso-umbra.png'),
('devorador-mare','Devorador da Maré',5,'large',104,16,8,8,15,1,190,'hunter',false,'Maré de impacto',7,2,65,30,'./assets/miniatures/monsters/monster-devorador-mare.png'),
('draco-niveriano','Draco Niveriano',6,'large',126,18,9,9,17,3,240,'brute',false,'Sopro niveriano',9,2,65,30,'./assets/miniatures/monsters/monster-draco-niveriano.png'),
('escorpiao-solar','Escorpião Solar',4,'large',72,16,7,7,12,2,112,'ambusher',false,'Ferrão incandescente',6,0,65,30,'./assets/miniatures/monsters/monster-escorpiao-solar.png'),
('general-cinzas','General das Cinzas',7,'medium',164,19,10,10,18,2,360,'boss',true,'Comando da cinza',9,2,66,33,'./assets/miniatures/monsters/monster-general-cinzas.png'),
('guardiao-raiz','Guardião das Raízes',5,'large',112,17,8,8,15,0,205,'guardian',false,'Raízes aprisionadoras',7,2,65,30,'./assets/miniatures/monsters/monster-guardiao-raiz.png'),
('mariposa-veu','Mariposa do Véu',3,'medium',44,15,6,5,9,5,80,'ambusher',false,'Pó do véu',4,2,65,30,'./assets/miniatures/monsters/monster-mariposa-veu.png'),
('quimera-carmesim','Quimera Carmesim',8,'huge',210,19,11,12,22,2,480,'boss',true,'Sopro de três naturezas',12,2,66,33,'./assets/miniatures/monsters/monster-quimera-carmesim.png'),
('rainha-cristal','Rainha de Cristal',8,'large',196,20,11,11,21,2,460,'boss',true,'Lança prismática',12,2,66,33,'./assets/miniatures/monsters/monster-rainha-cristal.png'),
('revenante-geada','Revenante da Geada',5,'medium',98,17,8,8,14,1,180,'hunter',false,'Lâmina congelante',7,2,65,30,'./assets/miniatures/monsters/monster-revenante-geada.png'),
('sabueso-brasas','Sabueso das Brasas',4,'large',76,15,7,7,13,4,125,'hunter',false,'Mordida em chamas',6,0,65,30,'./assets/miniatures/monsters/monster-sabueso-brasas.png'),
('saqueador-afogado','Saqueador Afogado',2,'medium',36,13,5,4,8,1,42,'aggressive',false,'Gancho enferrujado',3,0,65,30,'./assets/miniatures/monsters/monster-saqueador-afogado.png'),
('sentinela-cristal','Sentinela de Cristal',5,'large',106,18,8,8,15,0,195,'guardian',false,'Estilhaços defensivos',7,2,65,30,'./assets/miniatures/monsters/monster-sentinela-cristal.png'),
('serpe-tempestade','Serpe da Tempestade',7,'huge',168,18,10,10,19,4,330,'hunter',false,'Descarga tempestuosa',10,2,65,30,'./assets/miniatures/monsters/monster-serpe-tempestade.png'),
('tita-primordial','Titã Primordial',9,'gargantuan',260,20,12,13,24,0,650,'boss',true,'Ruptura primordial',15,2,66,33,'./assets/miniatures/monsters/monster-tita-primordial.png'),
('vharzun','Vharzun, o Ancião',10,'gargantuan',320,22,13,14,26,3,900,'boss',true,'Devorar a essência',17,2,66,33,'./assets/miniatures/monsters/monster-vharzun.png'),
('vigia-ruinas','Vigia das Ruínas',4,'medium',68,16,7,6,11,2,105,'ambusher',false,'Disparo de emboscada',5,0,65,30,'./assets/miniatures/monsters/monster-vigia-ruinas.png')
on conflict(monster_key) do update set display_name=excluded.display_name,tier=excluded.tier,size_key=excluded.size_key,hp_max=excluded.hp_max,
 armor_class=excluded.armor_class,attack_bonus=excluded.attack_bonus,damage_min=excluded.damage_min,damage_max=excluded.damage_max,
 initiative_bonus=excluded.initiative_bonus,xp_reward=excluded.xp_reward,ai_profile=excluded.ai_profile,is_boss=excluded.is_boss,
 special_name=excluded.special_name,special_damage=excluded.special_damage,special_every_round=excluded.special_every_round,
 phase_two_threshold=excluded.phase_two_threshold,phase_three_threshold=excluded.phase_three_threshold,miniature_path=excluded.miniature_path,active=true,updated_at=now();

-- Encontros iniciais. Os eventos ambientais são disparados no começo da rodada indicada.
insert into public.bpa_combat_encounters_v15
(encounter_key,title,description,map_key,threat,monster_roster,hazard_events,xp_reward,gold_reward,sort_order)
values
('emboscada-estrada','Emboscada na Estrada','Um grupo de saqueadores e predadores fecha a passagem. A lama dificulta reposicionamentos e a companhia precisa abrir caminho.','estrada-de-eldoria','baixa','[{"monster_key":"goblin","quantity":2},{"monster_key":"lobo-cinzento","quantity":1}]'::jsonb,'[{"key":"lama-rodada-2","round":2,"damage":0,"message":"A chuva engrossa e a lama torna a passagem escorregadia. Até o fim da rodada, os ataques de emboscada recebem vantagem narrativa."}]'::jsonb,90,18,1),
('acampamento-saqueadores','O Acampamento dos Saqueadores','Os saqueadores tentam proteger o depósito de mercadorias. Um braseiro instável ameaça a área central.','acampamento-dos-saqueadores','moderada','[{"monster_key":"goblin","quantity":2},{"monster_key":"saqueador-afogado","quantity":1},{"monster_key":"campeao-orc","quantity":1}]'::jsonb,'[{"key":"braseiro-rodada-2","round":2,"damage":3,"message":"O braseiro explode. Cada aventureiro sofre 3 pontos de dano de fogo, reduzidos em 2 por uma guarda ativa."}]'::jsonb,180,35,2),
('cacada-bosque','Caçada no Bosque das Vozes','Predadores cercam a trilha enquanto raízes antigas se movem sob o solo.','bosque-das-vozes','alta','[{"monster_key":"lobo-cinzento","quantity":2},{"monster_key":"aranha-umbrafunda","quantity":1},{"monster_key":"guardiao-raiz","quantity":1}]'::jsonb,'[{"key":"raizes-rodada-3","round":3,"damage":4,"message":"Raízes irrompem do chão e golpeiam cada aventureiro por 4 pontos de dano."}]'::jsonb,260,48,3),
('mina-colosso','O Guardião da Mina','Um construto colossal protege a galeria de minério. O teto instável ameaça desabar.','mina-de-ferro-sombrio','chefe','[{"monster_key":"golem-basalto","quantity":1},{"monster_key":"campeao-orc","quantity":1},{"monster_key":"colosso-sal","quantity":1}]'::jsonb,'[{"key":"desabamento-rodada-2","round":2,"damage":5,"message":"Pedras despencam do teto. Cada aventureiro sofre 5 pontos de dano, reduzidos em 2 por uma guarda ativa."}]'::jsonb,420,85,4),
('torre-general','O General das Cinzas','O comandante das forças cinzentas defende as ruínas da torre partida. Os espectros enfraquecem a coragem da companhia.','ruinas-da-torre-partida','chefe','[{"monster_key":"espectro-ruptura","quantity":2},{"monster_key":"vigia-ruinas","quantity":1},{"monster_key":"general-cinzas","quantity":1}]'::jsonb,'[{"key":"eco-ruptura-rodada-3","round":3,"damage":4,"message":"Um eco da ruptura atravessa as ruínas. Todos os aventureiros sofrem 4 pontos de dano arcano."}]'::jsonb,560,110,5),
('santuario-rainha','A Rainha do Santuário','A Rainha de Cristal desperta sentinelas e transforma os corredores em um labirinto de estilhaços.','santuario-submerso','lendaria','[{"monster_key":"sentinela-cristal","quantity":2},{"monster_key":"rainha-cristal","quantity":1}]'::jsonb,'[{"key":"estilhacos-rodada-2","round":2,"damage":6,"message":"Lanças de cristal atravessam o piso. Cada aventureiro sofre 6 pontos de dano."}]'::jsonb,720,150,6),
('vharzun-derradeiro','O Despertar de Vharzun','O Ancião emerge do vazio. A realidade se rompe a cada nova fase de sua existência.','ruinas-da-torre-partida','lendaria','[{"monster_key":"arauto-vazio","quantity":2},{"monster_key":"vharzun","quantity":1}]'::jsonb,'[{"key":"fenda-vazia-rodada-2","round":2,"damage":7,"message":"Uma fenda devora a luz das ruínas. Cada aventureiro sofre 7 pontos de dano de vazio."},{"key":"fenda-vazia-rodada-4","round":4,"damage":9,"message":"A fenda se expande e descarrega energia. Cada aventureiro sofre 9 pontos de dano de vazio."}]'::jsonb,1200,300,7)
on conflict(encounter_key) do update set title=excluded.title,description=excluded.description,map_key=excluded.map_key,threat=excluded.threat,
 monster_roster=excluded.monster_roster,hazard_events=excluded.hazard_events,xp_reward=excluded.xp_reward,gold_reward=excluded.gold_reward,active=true,sort_order=excluded.sort_order;

-- Helper privado: registra um evento curto no histórico da batalha.
create or replace function public.bpa_combat_log_v15(p_state jsonb,p_type text,p_message text)
returns jsonb language sql volatile set search_path=public,pg_temp as $$
  select jsonb_set(coalesce(p_state,'{}'::jsonb),'{log}',
    (case when jsonb_typeof(p_state->'log')='array' then p_state->'log' else '[]'::jsonb end)
    || jsonb_build_array(jsonb_build_object('type',p_type,'message',p_message,'round',coalesce((p_state->>'round')::integer,1),'at',now())),true)
$$;
revoke all on function public.bpa_combat_log_v15(jsonb,text,text) from public,anon,authenticated;

-- Aplica eventos de campo exatamente quando uma nova rodada começa, independentemente
-- de o avanço ter ocorrido após turno de jogador ou turno de monstro.
create or replace function public.bpa_combat_apply_field_events_v15(p_state jsonb,p_round integer)
returns jsonb language plpgsql volatile security definer set search_path=public,pg_temp as $$
declare
  v_state jsonb:=coalesce(p_state,'{}'::jsonb); v_players jsonb; v_resolved jsonb; v_hazard jsonb;
  v_hazard_key text; v_target jsonb; v_target_idx integer; v_guard integer; v_damage integer; v_new_hp integer;
begin
  v_players:=coalesce(v_state->'participants','[]'::jsonb);
  v_resolved:=coalesce(v_state->'resolved_hazards','[]'::jsonb);
  v_state:=jsonb_set(v_state,'{round}',to_jsonb(greatest(1,p_round)),true);
  for v_hazard in select value from jsonb_array_elements(coalesce(v_state->'hazard_events','[]'::jsonb)) as x(value) loop
    v_hazard_key:=coalesce(v_hazard->>'key','evento-'||coalesce(v_hazard->>'round','0'));
    if coalesce((v_hazard->>'round')::integer,0)=p_round and not (v_resolved ? v_hazard_key) then
      if coalesce((v_hazard->>'damage')::integer,0)>0 and jsonb_array_length(v_players)>0 then
        for v_target_idx in 0..jsonb_array_length(v_players)-1 loop
          v_target:=v_players->v_target_idx;
          if coalesce((v_target->>'hp_current')::integer,0)>0 then
            v_guard:=coalesce((v_target->>'guard_value')::integer,case when coalesce((v_target->>'guard')::boolean,false) then 3 else 0 end);
            v_damage:=greatest(0,(v_hazard->>'damage')::integer-v_guard);
            v_new_hp:=greatest(0,(v_target->>'hp_current')::integer-v_damage);
            v_target:=jsonb_set(jsonb_set(jsonb_set(v_target,'{hp_current}',to_jsonb(v_new_hp),true),'{guard}','false'::jsonb,true),'{guard_value}','0'::jsonb,true);
            if v_new_hp=0 then v_target:=jsonb_set(v_target,'{alive}','false'::jsonb,true); end if;
            v_players:=jsonb_set(v_players,array[v_target_idx::text],v_target,false);
          end if;
        end loop;
      end if;
      v_state:=public.bpa_combat_log_v15(v_state,'field_event',coalesce(v_hazard->>'message','O campo de batalha muda.'));
      v_resolved:=v_resolved||jsonb_build_array(v_hazard_key);
    end if;
  end loop;
  v_state:=jsonb_set(v_state,'{participants}',v_players,true);
  v_state:=jsonb_set(v_state,'{resolved_hazards}',v_resolved,true);
  return v_state;
end $$;
revoke all on function public.bpa_combat_apply_field_events_v15(jsonb,integer) from public,anon,authenticated;

-- Resolve automaticamente turnos dos monstros até o próximo aventureiro ativo.
create or replace function public.bpa_combat_resolve_enemy_turns_v15(p_state jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_state jsonb:=p_state; v_players jsonb; v_enemies jsonb; v_order jsonb; v_actor jsonb; v_enemy jsonb; v_target jsonb;
  v_enemy_idx integer; v_target_idx integer; v_idx integer; v_order_len integer; v_steps integer:=0;
  v_roll integer; v_total integer; v_damage integer; v_guard integer; v_new_hp integer; v_phase integer; v_bonus integer;
  v_hp_pct numeric; v_alive boolean; v_hazard jsonb; v_hazard_key text; v_resolved jsonb; v_round integer;
begin
  v_players:=coalesce(v_state->'participants','[]'::jsonb); v_enemies:=coalesce(v_state->'enemies','[]'::jsonb);
  v_order:=coalesce(v_state->'turn_order','[]'::jsonb); v_order_len:=jsonb_array_length(v_order);
  if v_order_len=0 then return v_state || jsonb_build_object('status','lost'); end if;
  v_idx:=coalesce((v_state->>'active_index')::integer,0); v_round:=coalesce((v_state->>'round')::integer,1);
  if not exists(select 1 from jsonb_array_elements(v_enemies) e where coalesce((e->>'hp_current')::integer,0)>0) then
    v_state:=v_state||jsonb_build_object('status','won','ended_at',now());
    v_state:=public.bpa_combat_log_v15(v_state,'victory','Todos os inimigos foram derrotados. A companhia venceu o encontro.');
    return v_state;
  end if;
  if not exists(select 1 from jsonb_array_elements(v_players) p where coalesce((p->>'hp_current')::integer,0)>0) then
    v_state:=v_state||jsonb_build_object('status','lost','ended_at',now());
    v_state:=public.bpa_combat_log_v15(v_state,'defeat','A companhia inteira foi derrotada. O encontro terminou.');
    return v_state;
  end if;
  while v_steps < greatest(12,v_order_len*3) loop
    v_steps:=v_steps+1;
    v_actor:=v_order->v_idx;
    if v_actor->>'kind'='player' then
      select (p.ordinality-1)::integer,p.value into v_target_idx,v_target
      from jsonb_array_elements(v_players) with ordinality as p(value,ordinality)
      where p.value->>'character_id'=v_actor->>'actor_id' limit 1;
      if coalesce((v_target->>'alive')::boolean,false) and coalesce((v_target->>'hp_current')::integer,0)>0 then
        exit;
      end if;
      v_state:=public.bpa_combat_log_v15(v_state,'turn_skipped',coalesce(v_target->>'name','Aventureiro')||' está fora de combate e perde o turno.');
    elsif v_actor->>'kind'='monster' then
      select (e.ordinality-1)::integer,e.value into v_enemy_idx,v_enemy
      from jsonb_array_elements(v_enemies) with ordinality as e(value,ordinality)
      where e.value->>'id'=v_actor->>'actor_id' limit 1;
      if coalesce((v_enemy->>'hp_current')::integer,0)<=0 then
        v_state:=public.bpa_combat_log_v15(v_state,'enemy_defeated',coalesce(v_enemy->>'name','Criatura')||' já foi derrotado.');
      else
        select (p.ordinality-1)::integer,p.value into v_target_idx,v_target
        from jsonb_array_elements(v_players) with ordinality as p(value,ordinality)
        where coalesce((p.value->>'hp_current')::integer,0)>0 and coalesce((p.value->>'alive')::boolean,true)
        order by
          case when v_enemy->>'ai_profile'='ambusher' then (p.value->>'armor_class')::integer end asc nulls last,
          case when v_enemy->>'ai_profile'='caster' then (p.value->>'resource_current')::integer end desc nulls last,
          case when v_enemy->>'ai_profile'='guardian' then (p.value->>'attack_bonus')::integer end desc nulls last,
          case when v_enemy->>'ai_profile'='brute' then (p.value->>'armor_class')::integer end desc nulls last,
          case when v_enemy->>'ai_profile'='boss' then (p.value->>'attack_bonus')::integer end desc nulls last,
          case when v_enemy->>'ai_profile'='hunter' then (p.value->>'hp_current')::integer end asc nulls last,
          case when v_enemy->>'ai_profile'='aggressive' then (p.value->>'hp_current')::numeric / greatest(1,(p.value->>'hp_max')::numeric) end asc nulls last,
          (p.value->>'hp_current')::numeric / greatest(1,(p.value->>'hp_max')::numeric) asc,
          (p.value->>'armor_class')::integer desc
        limit 1;
        if v_target is null then
          v_state:=v_state || jsonb_build_object('status','lost','active_index',v_idx,'ended_at',now());
          v_state:=public.bpa_combat_log_v15(v_state,'defeat','A companhia inteira foi derrotada. O encontro terminou.');
          exit;
        end if;
        v_hp_pct:=100.0*coalesce((v_enemy->>'hp_current')::numeric,0)/greatest(1,(v_enemy->>'hp_max')::numeric);
        v_phase:=case when coalesce((v_enemy->>'is_boss')::boolean,false) and v_hp_pct <= coalesce((v_enemy->>'phase_three_threshold')::numeric,30) then 3
                      when coalesce((v_enemy->>'is_boss')::boolean,false) and v_hp_pct <= coalesce((v_enemy->>'phase_two_threshold')::numeric,65) then 2 else 1 end;
        v_bonus:=case when coalesce((v_enemy->>'is_boss')::boolean,false) and v_phase=3 then coalesce((v_enemy->>'special_damage')::integer,0)*2
                      when coalesce((v_enemy->>'is_boss')::boolean,false) and v_phase=2 then coalesce((v_enemy->>'special_damage')::integer,0)
                      when coalesce((v_enemy->>'special_every_round')::integer,0)>0 and v_round % nullif((v_enemy->>'special_every_round')::integer,0)=0 then coalesce((v_enemy->>'special_damage')::integer,0)
                      else 0 end;
        v_roll:=1+floor(random()*20)::integer;
        v_total:=v_roll+coalesce((v_enemy->>'attack_bonus')::integer,0);
        if v_roll<>1 and (v_total >= coalesce((v_target->>'armor_class')::integer,10) or v_roll=20) then
          v_damage:=coalesce((v_enemy->>'damage_min')::integer,2)+floor(random()*(coalesce((v_enemy->>'damage_max')::integer,5)-coalesce((v_enemy->>'damage_min')::integer,2)+1))::integer+v_bonus;
          if v_roll=20 then v_damage:=v_damage*2; end if;
          v_guard:=coalesce((v_target->>'guard_value')::integer,case when coalesce((v_target->>'guard')::boolean,false) then 3 else 0 end);
          v_damage:=greatest(0,v_damage-v_guard);
          v_new_hp:=greatest(0,(v_target->>'hp_current')::integer-v_damage);
          v_target:=jsonb_set(jsonb_set(jsonb_set(v_target,'{hp_current}',to_jsonb(v_new_hp),true),'{guard}','false'::jsonb,true),'{guard_value}','0'::jsonb,true);
          if v_new_hp=0 then v_target:=jsonb_set(v_target,'{alive}','false'::jsonb,true); end if;
          v_players:=jsonb_set(v_players,array[v_target_idx::text],v_target,false);
          v_state:=public.bpa_combat_log_v15(v_state,'monster_hit',coalesce((v_enemy->>'name'),'Monstro')||' atingiu '||coalesce((v_target->>'name'),'aventureiro')||' e causou '||v_damage||' de dano'||case when v_roll=20 then ' (acerto crítico).' else '.' end||case when v_guard>0 then ' A guarda reduziu o impacto.' else '' end);
        else
          v_state:=public.bpa_combat_log_v15(v_state,'monster_miss',coalesce((v_enemy->>'name'),'Monstro')||' errou o ataque contra '||coalesce((v_target->>'name'),'aventureiro')||'.');
        end if;
        if coalesce((v_enemy->>'is_boss')::boolean,false) and v_phase > coalesce((v_enemy->>'phase')::integer,1) then
          v_enemy:=jsonb_set(v_enemy,'{phase}',to_jsonb(v_phase),true);
          v_state:=public.bpa_combat_log_v15(v_state,'boss_phase',coalesce((v_enemy->>'name'),'Chefe')||' entrou na fase '||v_phase||' e liberou '||coalesce((v_enemy->>'special_name'),'uma habilidade especial')||'.');
        end if;
        v_enemies:=jsonb_set(v_enemies,array[v_enemy_idx::text],v_enemy,false);
      end if;
    end if;

    v_idx:=(v_idx+1)%v_order_len;
    if v_idx=0 then
      v_round:=v_round+1;
      v_state:=jsonb_set(v_state,'{round}',to_jsonb(v_round),true);
      v_state:=v_state||jsonb_build_object('participants',v_players,'enemies',v_enemies,'round',v_round);
      v_state:=public.bpa_combat_apply_field_events_v15(v_state,v_round);
      v_players:=coalesce(v_state->'participants','[]'::jsonb);
    end if;

    if not exists(select 1 from jsonb_array_elements(v_enemies) e where coalesce((e->>'hp_current')::integer,0)>0) then
      v_state:=v_state || jsonb_build_object('status','won','ended_at',now());
      v_state:=public.bpa_combat_log_v15(v_state,'victory','Todos os inimigos foram derrotados. A companhia venceu o encontro.');
      exit;
    end if;
    if not exists(select 1 from jsonb_array_elements(v_players) p where coalesce((p->>'hp_current')::integer,0)>0) then
      v_state:=v_state || jsonb_build_object('status','lost','ended_at',now());
      v_state:=public.bpa_combat_log_v15(v_state,'defeat','A companhia inteira foi derrotada. O encontro terminou.');
      exit;
    end if;
    v_actor:=v_order->v_idx;
    if v_actor->>'kind'='player' then
      select p.value into v_target from jsonb_array_elements(v_players) p(value) where p.value->>'character_id'=v_actor->>'actor_id' limit 1;
      if coalesce((v_target->>'alive')::boolean,false) and coalesce((v_target->>'hp_current')::integer,0)>0 then exit; end if;
    end if;
  end loop;
  v_state:=v_state||jsonb_build_object('participants',v_players,'enemies',v_enemies,'active_index',v_idx,'round',v_round);
  return v_state;
end $$;
revoke all on function public.bpa_combat_resolve_enemy_turns_v15(jsonb) from public,anon,authenticated;

create or replace function public.bpa_get_combat_status_v15(p_campaign_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_row public.bpa_campaign_combats_v15%rowtype; v_events jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito aos integrantes da companhia.'; end if;
  select * into v_row from public.bpa_campaign_combats_v15 where campaign_id=p_campaign_id;
  if not found then return jsonb_build_object('started',false,'status','none'); end if;
  select coalesce(jsonb_agg(to_jsonb(e) order by e.created_at desc),'[]'::jsonb) into v_events
  from (select * from public.bpa_campaign_combat_events_v15 where campaign_id=p_campaign_id order by created_at desc limit 12) e;
  return jsonb_build_object('started',true,'status',v_row.status,'encounter_key',v_row.encounter_key,'state',v_row.state,'events',v_events,
    'is_host',exists(select 1 from public.campaigns c where c.id=p_campaign_id and c.created_by=auth.uid()));
end $$;

create or replace function public.bpa_start_combat_v15(p_campaign_id uuid,p_encounter_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_campaign public.campaigns%rowtype; v_exploration public.bpa_campaign_exploration_v14%rowtype;
  v_encounter public.bpa_combat_encounters_v15%rowtype; v_roster jsonb; v_item jsonb; v_monster public.bpa_combat_monsters_v15%rowtype;
  v_enemies jsonb:='[]'::jsonb; v_participants jsonb; v_order jsonb; v_state jsonb; v_n integer; v_counter integer:=0;
begin
  if auth.uid() is null then raise exception 'Faça login para iniciar um encontro.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode iniciar um combate.'; end if;
  if v_campaign.status<>'active' then raise exception 'Abra a sessão da campanha antes de iniciar o combate.'; end if;
  if not (v_campaign.game_state ? 'narrative') then raise exception 'Inicie o Mestre Virtual antes de preparar um combate.'; end if;
  select * into v_exploration from public.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id;
  if not found then raise exception 'A exploração ainda não foi iniciada.'; end if;
  select * into v_encounter from public.bpa_combat_encounters_v15 where encounter_key=p_encounter_key and active=true;
  if not found then raise exception 'Encontro não encontrado ou indisponível.'; end if;
  if v_exploration.active_map_key<>v_encounter.map_key then raise exception 'Troque para o mapa indicado pelo encontro antes de iniciá-lo.'; end if;
  if exists(select 1 from public.bpa_campaign_combats_v15 where campaign_id=p_campaign_id and status='active') then raise exception 'Já existe um combate em andamento nesta campanha.'; end if;
  if exists(select 1 from public.bpa_campaign_combats_v15 where campaign_id=p_campaign_id and status='won' and not coalesce((state->>'reward_claimed')::boolean,false)) then
    raise exception 'Distribua as recompensas do encontro anterior antes de preparar outro combate.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'character_id',c.id,'user_id',cm.user_id,'name',c.name,'class_key',c.class_key,'level',c.level,'attributes',c.attributes,
    'hp_current',least(coalesce(p.hp_current,(c.derived_stats->>'hp_current')::integer,(c.derived_stats->>'hp_max')::integer,1),coalesce((c.derived_stats->>'hp_max')::integer,1)),
    'hp_max',greatest(1,coalesce((c.derived_stats->>'hp_max')::integer,1)),
    'resource_current',least(coalesce(p.resource_current,(c.derived_stats->>'resource_current')::integer,0),coalesce((c.derived_stats->>'resource_max')::integer,0)),
    'resource_max',coalesce((c.derived_stats->>'resource_max')::integer,0),
    'armor_class',coalesce((c.derived_stats->>'armor_class')::integer,10)+coalesce(eq.armor_bonus,0),
    'attack_bonus',2+greatest(-1,floor(((case c.class_key when 'guardiao' then (c.attributes->>'forca')::numeric when 'arcanista' then (c.attributes->>'inteligencia')::numeric when 'artifice' then (c.attributes->>'inteligencia')::numeric when 'oraculo' then (c.attributes->>'sabedoria')::numeric else (c.attributes->>'destreza')::numeric end)-10)/2)::integer)+coalesce(eq.attack_bonus,0),
    'damage_bonus',greatest(-1,floor(((case c.class_key when 'guardiao' then (c.attributes->>'forca')::numeric when 'arcanista' then (c.attributes->>'inteligencia')::numeric when 'artifice' then (c.attributes->>'inteligencia')::numeric when 'oraculo' then (c.attributes->>'sabedoria')::numeric else (c.attributes->>'destreza')::numeric end)-10)/2)::integer),
    'initiative',floor(random()*20)::integer+1+greatest(-1,floor(((c.attributes->>'destreza')::numeric-10)/2)::integer),
    'guard',false,'guard_value',0,'alive',coalesce(p.hp_current,(c.derived_stats->>'hp_current')::integer,(c.derived_stats->>'hp_max')::integer,1)>0,
    'conditions','[]'::jsonb,'used_abilities','[]'::jsonb,
    'abilities',coalesce(ab.abilities,'[]'::jsonb)
  ) order by cm.joined_at),'[]'::jsonb) into v_participants
  from public.campaign_members cm
  join public.characters c on c.id=cm.character_id and c.owner_id=cm.user_id
  left join public.character_progression_v12 p on p.character_id=c.id
  left join lateral (select coalesce(sum(cat.attack_bonus) filter(where inv.slot_key='weapon'),0)::integer attack_bonus,
                    coalesce(sum(cat.armor_bonus) filter(where inv.slot_key='armor'),0)::integer armor_bonus
    from public.character_item_inventory_v12 inv join public.character_item_catalog_v12 cat on cat.item_key=inv.item_key
    where inv.character_id=c.id and inv.is_equipped=true) eq on true
  left join lateral (select jsonb_agg(jsonb_build_object('ability_key',a.ability_key,'name',a.name,'description',a.description,
      'ability_type',a.ability_type,'resource_cost',a.resource_cost,'effect',a.effect,'cooldown',a.cooldown) order by a.level_required,a.name) abilities
    from public.character_ability_unlocks_v12 u join public.character_ability_catalog_v12 a on a.ability_key=u.ability_key and a.active=true
    where u.character_id=c.id and a.ability_type in ('active','spell','support')) ab on true
  where cm.campaign_id=p_campaign_id;
  if jsonb_array_length(v_participants)=0 then raise exception 'A companhia não possui personagens válidos.'; end if;
  if not exists(select 1 from jsonb_array_elements(v_participants) p where coalesce((p->>'hp_current')::integer,0)>0) then
    raise exception 'Todos os personagens estão sem pontos de vida. Descanse ou recupere a companhia antes do combate.';
  end if;

  v_roster:=v_encounter.monster_roster;
  for v_item in select value from jsonb_array_elements(v_roster) as r(value) loop
    select * into v_monster from public.bpa_combat_monsters_v15 where monster_key=v_item->>'monster_key' and active=true;
    if not found then raise exception 'O catálogo de monstros não contém %.',v_item->>'monster_key'; end if;
    for v_n in 1..greatest(1,least(8,coalesce((v_item->>'quantity')::integer,1))) loop
      v_counter:=v_counter+1;
      v_enemies:=v_enemies||jsonb_build_array(jsonb_build_object(
        'id',v_monster.monster_key||'-'||v_counter,'monster_key',v_monster.monster_key,'name',v_monster.display_name,'tier',v_monster.tier,
        'size_key',v_monster.size_key,'hp_current',v_monster.hp_max,'hp_max',v_monster.hp_max,'armor_class',v_monster.armor_class,
        'attack_bonus',v_monster.attack_bonus,'damage_min',v_monster.damage_min,'damage_max',v_monster.damage_max,
        'initiative',floor(random()*20)::integer+1+v_monster.initiative_bonus,'xp_reward',v_monster.xp_reward,
        'ai_profile',v_monster.ai_profile,'is_boss',v_monster.is_boss,'special_name',v_monster.special_name,'special_damage',v_monster.special_damage,
        'special_every_round',v_monster.special_every_round,'phase_two_threshold',v_monster.phase_two_threshold,'phase_three_threshold',v_monster.phase_three_threshold,
        'phase',1,'miniature',v_monster.miniature_path,'guard',false,'guard_value',0,'conditions','[]'::jsonb));
    end loop;
  end loop;
  select coalesce(jsonb_agg(actor order by initiative desc,kind_order,actor_id),'[]'::jsonb) into v_order from (
    select jsonb_build_object('kind','player','actor_id',p.value->>'character_id','user_id',p.value->>'user_id','initiative',(p.value->>'initiative')::integer) actor,
      (p.value->>'initiative')::integer initiative,1 kind_order,p.value->>'character_id' actor_id
    from jsonb_array_elements(v_participants) p(value)
    union all
    select jsonb_build_object('kind','monster','actor_id',e.value->>'id','initiative',(e.value->>'initiative')::integer) actor,
      (e.value->>'initiative')::integer initiative,2 kind_order,e.value->>'id' actor_id
    from jsonb_array_elements(v_enemies) e(value)
  ) q;
  v_state:=jsonb_build_object('status','active','encounter_key',v_encounter.encounter_key,'encounter_title',v_encounter.title,
    'description',v_encounter.description,'map_key',v_encounter.map_key,'threat',v_encounter.threat,'round',1,'active_index',0,
    'participants',v_participants,'enemies',v_enemies,'turn_order',v_order,'hazard_events',v_encounter.hazard_events,
    'resolved_hazards','[]'::jsonb,'log','[]'::jsonb,'xp_reward',v_encounter.xp_reward,'gold_reward',v_encounter.gold_reward,'reward_claimed',false,
    'started_at',now(),'ended_at',null);
  v_state:=public.bpa_combat_log_v15(v_state,'combat_started','O encontro "'||v_encounter.title||'" começou.');
  v_state:=public.bpa_combat_resolve_enemy_turns_v15(v_state);
  for v_item in select value from jsonb_array_elements(coalesce(v_state->'participants','[]'::jsonb)) as p(value) loop
    update public.character_progression_v12 set hp_current=greatest(0,(v_item->>'hp_current')::integer),
      resource_current=greatest(0,(v_item->>'resource_current')::integer),updated_at=now()
    where character_id=(v_item->>'character_id')::uuid;
  end loop;
  insert into public.bpa_campaign_combats_v15(campaign_id,encounter_key,status,state,started_by,started_at,updated_at,ended_at)
  values(p_campaign_id,p_encounter_key,coalesce(v_state->>'status','active'),v_state,auth.uid(),now(),now(),case when v_state->>'status' in ('won','lost') then now() else null end)
  on conflict(campaign_id) do update set encounter_key=excluded.encounter_key,status=excluded.status,state=excluded.state,started_by=excluded.started_by,started_at=now(),updated_at=now(),ended_at=excluded.ended_at;
  insert into public.bpa_campaign_combat_events_v15(campaign_id,actor_id,event_type,payload)
  values(p_campaign_id,auth.uid(),'combat_started',jsonb_build_object('encounter_key',p_encounter_key,'title',v_encounter.title));
  return jsonb_build_object('started',true,'status',v_state->>'status','encounter_key',p_encounter_key,'state',v_state);
end $$;

create or replace function public.bpa_combat_player_action_v15(
  p_campaign_id uuid,p_action text,p_target_id text default null,p_ability_key text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_row public.bpa_campaign_combats_v15%rowtype; v_state jsonb; v_players jsonb; v_enemies jsonb; v_order jsonb;
  v_actor jsonb; v_player jsonb; v_target jsonb; v_ability jsonb; v_effect jsonb; v_inventory public.character_item_inventory_v12%rowtype;
  v_catalog public.character_item_catalog_v12%rowtype; v_idx integer; v_player_idx integer; v_target_idx integer; v_enemy_idx integer;
  v_roll integer; v_total integer; v_damage integer; v_hp integer; v_resource integer; v_heal integer; v_shield integer;
  v_char_id uuid; v_item_id uuid; v_used jsonb; v_ability_key text; v_status text; v_actor_name text; v_round integer;
begin
  if auth.uid() is null then raise exception 'Faça login para agir no combate.'; end if;
  if p_action is null or p_action not in ('attack','defend','ability','potion','pass') then raise exception 'Ação de combate inválida.'; end if;
  select * into v_row from public.bpa_campaign_combats_v15 where campaign_id=p_campaign_id for update;
  if not found then raise exception 'Nenhum combate foi iniciado.'; end if;
  if v_row.status<>'active' then raise exception 'Este combate já foi encerrado.'; end if;
  if not public.is_campaign_member(p_campaign_id) then raise exception 'Você não pertence a esta companhia.'; end if;
  v_state:=v_row.state; v_players:=v_state->'participants'; v_enemies:=v_state->'enemies'; v_order:=v_state->'turn_order';
  v_idx:=coalesce((v_state->>'active_index')::integer,0); v_actor:=v_order->v_idx;
  if v_actor->>'kind'<>'player' or v_actor->>'user_id'<>auth.uid()::text then raise exception 'Ainda não é o seu turno. Aguarde a ação do aventureiro ativo.'; end if;
  select (p.ordinality-1)::integer,p.value into v_player_idx,v_player from jsonb_array_elements(v_players) with ordinality p(value,ordinality)
    where p.value->>'character_id'=v_actor->>'actor_id' and p.value->>'user_id'=auth.uid()::text limit 1;
  if v_player is null or coalesce((v_player->>'hp_current')::integer,0)<=0 then raise exception 'Este personagem está fora de combate.'; end if;
  v_char_id:=(v_player->>'character_id')::uuid;
  v_actor_name:=coalesce(v_player->>'name','Aventureiro');

  if p_action='attack' then
    select (e.ordinality-1)::integer,e.value into v_enemy_idx,v_target from jsonb_array_elements(v_enemies) with ordinality e(value,ordinality)
      where e.value->>'id'=p_target_id and coalesce((e.value->>'hp_current')::integer,0)>0 limit 1;
    if v_target is null then raise exception 'Selecione um inimigo ainda ativo.'; end if;
    v_roll:=1+floor(random()*20)::integer; v_total:=v_roll+coalesce((v_player->>'attack_bonus')::integer,0)+coalesce((v_player->>'attack_bonus_temp')::integer,0);
    v_player:=jsonb_set(v_player,'{attack_bonus_temp}','0'::jsonb,true);
    if v_roll<>1 and (v_total>=coalesce((v_target->>'armor_class')::integer,10) or v_roll=20) then
      v_damage:=3+floor(random()*6)::integer+coalesce((v_player->>'damage_bonus')::integer,0);
      if v_roll=20 then v_damage:=v_damage*2; end if;
      v_hp:=greatest(0,(v_target->>'hp_current')::integer+(-v_damage));
      v_target:=jsonb_set(v_target,'{hp_current}',to_jsonb(v_hp),true);
      v_enemies:=jsonb_set(v_enemies,array[v_enemy_idx::text],v_target,false);
      v_state:=public.bpa_combat_log_v15(v_state,'player_hit',(v_player->>'name')||' acertou '||(v_target->>'name')||' e causou '||v_damage||' de dano'||case when v_roll=20 then ' (acerto crítico).' else '.' end);
    else
      v_state:=public.bpa_combat_log_v15(v_state,'player_miss',(v_player->>'name')||' tentou atacar '||(v_target->>'name')||', mas errou.');
    end if;
  elsif p_action='defend' then
    v_player:=jsonb_set(jsonb_set(v_player,'{guard}','true'::jsonb,true),'{guard_value}','3'::jsonb,true);
    v_state:=public.bpa_combat_log_v15(v_state,'player_defend',(v_player->>'name')||' assumiu uma postura defensiva. O próximo impacto será reduzido.');
  elsif p_action='ability' then
    select a.value into v_ability from jsonb_array_elements(coalesce(v_player->'abilities','[]'::jsonb)) a(value) where a.value->>'ability_key'=p_ability_key limit 1;
    if v_ability is null then raise exception 'Habilidade não desbloqueada ou indisponível.'; end if;
    if coalesce(v_ability->>'ability_type','')='passive' then raise exception 'Habilidades passivas não são ativadas durante o turno.'; end if;
    v_used:=coalesce(v_player->'used_abilities','[]'::jsonb);
    if v_used ? p_ability_key then raise exception 'Esta habilidade já foi utilizada neste combate.'; end if;
    v_resource:=coalesce((v_player->>'resource_current')::integer,0);
    if v_resource<coalesce((v_ability->>'resource_cost')::integer,0) then raise exception 'Recurso de classe insuficiente.'; end if;
    v_effect:=coalesce(v_ability->'effect','{}'::jsonb);
    v_resource:=v_resource-coalesce((v_ability->>'resource_cost')::integer,0);
    v_player:=jsonb_set(v_player,'{resource_current}',to_jsonb(v_resource),true);
    if coalesce((v_effect->>'damage')::integer,0)>0 then
      select (e.ordinality-1)::integer,e.value into v_enemy_idx,v_target from jsonb_array_elements(v_enemies) with ordinality e(value,ordinality)
        where e.value->>'id'=p_target_id and coalesce((e.value->>'hp_current')::integer,0)>0 limit 1;
      if v_target is null then raise exception 'Selecione um inimigo ativo para a habilidade.'; end if;
      v_roll:=1+floor(random()*20)::integer; v_total:=v_roll+coalesce((v_player->>'attack_bonus')::integer,0)+coalesce((v_effect->>'attack_bonus')::integer,0);
      if v_roll<>1 and (v_total>=coalesce((v_target->>'armor_class')::integer,10) or v_roll=20) then
        v_damage:=greatest(1,(v_effect->>'damage')::integer+coalesce((v_player->>'damage_bonus')::integer,0));
        if v_roll=20 then v_damage:=v_damage*2; end if;
        v_hp:=greatest(0,(v_target->>'hp_current')::integer-v_damage);
        v_target:=jsonb_set(v_target,'{hp_current}',to_jsonb(v_hp),true);
        v_enemies:=jsonb_set(v_enemies,array[v_enemy_idx::text],v_target,false);
        v_state:=public.bpa_combat_log_v15(v_state,'ability_hit',(v_player->>'name')||' usou '||(v_ability->>'name')||' e causou '||v_damage||' de dano.');
      else v_state:=public.bpa_combat_log_v15(v_state,'ability_miss',(v_player->>'name')||' usou '||(v_ability->>'name')||', mas o efeito errou o alvo.'); end if;
    elsif coalesce((v_effect->>'shield')::integer,0)>0 or coalesce((v_effect->>'damage_reduction')::integer,0)>0 or coalesce((v_effect->>'guard_ally')::boolean,false) or coalesce((v_effect->>'advantage_next_defense')::boolean,false) then
      v_target_idx:=v_player_idx;
      if p_target_id is not null then
        select (p.ordinality-1)::integer into v_target_idx from jsonb_array_elements(v_players) with ordinality p(value,ordinality)
        where p.value->>'character_id'=p_target_id limit 1;
      end if;
      if v_target_idx is null then raise exception 'Selecione um aliado válido para proteger.'; end if;
      if coalesce(v_effect->>'trigger','')='hp_below_30_percent' and (v_player->>'hp_current')::numeric > (v_player->>'hp_max')::numeric*0.30 then
        raise exception 'Esta habilidade só pode ser usada quando sua vida estiver abaixo de 30%%.';
      end if;
      v_target:=v_players->v_target_idx;
      v_shield:=greatest(coalesce((v_effect->>'shield')::integer,0),coalesce((v_effect->>'damage_reduction')::integer,0),case when coalesce((v_effect->>'guard_ally')::boolean,false) or coalesce((v_effect->>'advantage_next_defense')::boolean,false) then 3 else 0 end);
      v_target:=jsonb_set(jsonb_set(v_target,'{guard}','true'::jsonb,true),'{guard_value}',to_jsonb(v_shield),true);
      v_players:=jsonb_set(v_players,array[v_target_idx::text],v_target,false);
      if v_target_idx=v_player_idx then v_player:=v_target; end if;
      v_state:=public.bpa_combat_log_v15(v_state,'ability_guard',(v_player->>'name')||' ativou '||(v_ability->>'name')||' e reforçou a defesa de '||(v_target->>'name')||'.');
    elsif coalesce((v_effect->>'heal')::integer,coalesce((v_effect->>'healing')::integer,0))>0 then
      v_target_idx:=v_player_idx;
      if p_target_id is not null then
        select (p.ordinality-1)::integer into v_target_idx from jsonb_array_elements(v_players) with ordinality p(value,ordinality)
        where p.value->>'character_id'=p_target_id limit 1;
      end if;
      if v_target_idx is null then raise exception 'Selecione um aliado válido para receber a cura.'; end if;
      v_target:=v_players->v_target_idx; v_heal:=coalesce((v_effect->>'heal')::integer,(v_effect->>'healing')::integer,0);
      v_hp:=least((v_target->>'hp_max')::integer,(v_target->>'hp_current')::integer+v_heal);
      v_target:=jsonb_set(jsonb_set(v_target,'{hp_current}',to_jsonb(v_hp),true),'{alive}','true'::jsonb,true);
      v_players:=jsonb_set(v_players,array[v_target_idx::text],v_target,false);
      v_state:=public.bpa_combat_log_v15(v_state,'ability_heal',(v_player->>'name')||' usou '||(v_ability->>'name')||' e restaurou '||v_heal||' PV.');
    elsif coalesce((v_effect->>'attack_bonus')::integer,0)>0 then
      v_player:=jsonb_set(v_player,'{attack_bonus_temp}',to_jsonb((v_effect->>'attack_bonus')::integer),true);
      v_state:=public.bpa_combat_log_v15(v_state,'ability_aim',(v_player->>'name')||' ativou '||(v_ability->>'name')||' e preparou um ataque mais preciso.');
    else raise exception 'Esta habilidade ainda não possui um efeito de combate compatível.'; end if;
    if coalesce((v_effect->>'heal')::integer,coalesce((v_effect->>'healing')::integer,0))>0 and v_target_idx=v_player_idx then
      v_player:=v_players->v_player_idx;
    end if;
    v_player:=jsonb_set(v_player,'{resource_current}',to_jsonb(v_resource),true);
    v_used:=coalesce(v_player->'used_abilities','[]'::jsonb)||jsonb_build_array(p_ability_key);
    v_player:=jsonb_set(v_player,'{used_abilities}',v_used,true);
  elsif p_action='potion' then
    if p_target_id is null then raise exception 'Selecione um aliado para receber a poção.'; end if;
    select (p.ordinality-1)::integer,p.value into v_target_idx,v_target from jsonb_array_elements(v_players) with ordinality p(value,ordinality)
      where p.value->>'character_id'=p_target_id limit 1;
    if v_target is null then raise exception 'Alvo não pertence à companhia.'; end if;
    select * into v_inventory from public.character_item_inventory_v12 where character_id=v_char_id and owner_id=auth.uid() and quantity>0
      and item_key in (select item_key from public.character_item_catalog_v12 where item_type='consumable' and heal_amount>0) order by acquired_at limit 1 for update;
    if not found then raise exception 'Você não possui poção de cura disponível.'; end if;
    select * into v_catalog from public.character_item_catalog_v12 where item_key=v_inventory.item_key;
    v_heal:=greatest(0,v_catalog.heal_amount);
    v_hp:=least((v_target->>'hp_max')::integer,greatest(0,(v_target->>'hp_current')::integer)+v_heal);
    v_target:=jsonb_set(jsonb_set(v_target,'{hp_current}',to_jsonb(v_hp),true),'{alive}','true'::jsonb,true);
    v_players:=jsonb_set(v_players,array[v_target_idx::text],v_target,false);
    if v_inventory.quantity=1 then delete from public.character_item_inventory_v12 where id=v_inventory.id;
    else update public.character_item_inventory_v12 set quantity=quantity-1 where id=v_inventory.id; end if;
    v_state:=public.bpa_combat_log_v15(v_state,'potion',(v_player->>'name')||' usou '||v_catalog.name||' em '||(v_target->>'name')||' e restaurou '||v_heal||' PV.');
  else
    v_state:=public.bpa_combat_log_v15(v_state,'player_pass',(v_player->>'name')||' encerrou o turno sem outra ação.');
  end if;

  if p_action='potion' and v_target_idx=v_player_idx then v_player:=v_players->v_player_idx; end if;
  if p_action='attack' then v_player:=jsonb_set(v_player,'{attack_bonus_temp}','0'::jsonb,true); end if;
  v_players:=jsonb_set(v_players,array[v_player_idx::text],v_player,false);
  v_state:=v_state||jsonb_build_object('participants',v_players,'enemies',v_enemies);
  v_idx:=(v_idx+1)%jsonb_array_length(v_order);
  v_state:=jsonb_set(v_state,'{active_index}',to_jsonb(v_idx),true);
  if v_idx=0 then
    v_round:=coalesce((v_state->>'round')::integer,1)+1;
    v_state:=public.bpa_combat_apply_field_events_v15(v_state,v_round);
  end if;
  v_state:=public.bpa_combat_resolve_enemy_turns_v15(v_state);
  v_status:=coalesce(v_state->>'status','active');

  -- Persiste PV e recurso dos personagens para que o resultado do encontro sobreviva à saída da sala.
  for v_player in select value from jsonb_array_elements(coalesce(v_state->'participants','[]'::jsonb)) as p(value) loop
    update public.character_progression_v12 set hp_current=greatest(0,(v_player->>'hp_current')::integer),
      resource_current=greatest(0,(v_player->>'resource_current')::integer),updated_at=now()
    where character_id=(v_player->>'character_id')::uuid;
  end loop;
  update public.bpa_campaign_combats_v15 set state=v_state,status=v_status,updated_at=now(),ended_at=case when v_status in ('won','lost') then now() else null end
    where campaign_id=p_campaign_id;
  insert into public.bpa_campaign_combat_events_v15(campaign_id,actor_id,event_type,payload)
  values(p_campaign_id,auth.uid(),p_action,jsonb_build_object('actor',v_actor_name,'round',v_state->>'round','status',v_status));
  return jsonb_build_object('started',true,'status',v_status,'encounter_key',v_row.encounter_key,'state',v_state);
end $$;

create or replace function public.bpa_claim_combat_rewards_v15(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_row public.bpa_campaign_combats_v15%rowtype; v_player jsonb; v_xp integer; v_gold integer; v_count integer:=0;
begin
  if auth.uid() is null then raise exception 'Faça login para receber recompensas.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode distribuir as recompensas.'; end if;
  select * into v_row from public.bpa_campaign_combats_v15 where campaign_id=p_campaign_id for update;
  if not found or v_row.status<>'won' then raise exception 'As recompensas só podem ser distribuídas após uma vitória.'; end if;
  if coalesce((v_row.state->>'reward_claimed')::boolean,false) then raise exception 'As recompensas deste encontro já foram distribuídas.'; end if;
  v_xp:=greatest(0,coalesce((v_row.state->>'xp_reward')::integer,0));
  v_gold:=greatest(0,coalesce((v_row.state->>'gold_reward')::integer,0));
  for v_player in select value from jsonb_array_elements(v_row.state->'participants') as p(value) loop
    if exists(select 1 from public.campaign_members cm where cm.campaign_id=p_campaign_id and cm.character_id=(v_player->>'character_id')::uuid) then
      if v_xp>0 then perform public.bpa_award_xp_v12((v_player->>'character_id')::uuid,least(v_xp,5000),'Vitória: '||left(v_row.state->>'encounter_title',95)); end if;
      update public.character_progression_v12 set gold=least(999999,gold+v_gold),updated_at=now()
        where character_id=(v_player->>'character_id')::uuid;
      v_count:=v_count+1;
    end if;
  end loop;
  update public.bpa_campaign_combats_v15 set state=jsonb_set(state,'{reward_claimed}','true'::jsonb,true),updated_at=now() where campaign_id=p_campaign_id;
  insert into public.bpa_campaign_combat_events_v15(campaign_id,actor_id,event_type,payload)
  values(p_campaign_id,auth.uid(),'rewards_claimed',jsonb_build_object('xp_per_character',v_xp,'gold_per_character',v_gold,'characters',v_count));
  return jsonb_build_object('claimed',true,'xp_per_character',v_xp,'gold_per_character',v_gold,'characters',v_count);
end $$;

revoke all on function public.bpa_get_combat_status_v15(uuid) from public,anon;
revoke all on function public.bpa_start_combat_v15(uuid,text) from public,anon,authenticated;
revoke all on function public.bpa_combat_player_action_v15(uuid,text,text,text) from public,anon,authenticated;
revoke all on function public.bpa_claim_combat_rewards_v15(uuid) from public,anon,authenticated;
grant execute on function public.bpa_get_combat_status_v15(uuid) to authenticated;
grant execute on function public.bpa_start_combat_v15(uuid,text) to authenticated;
grant execute on function public.bpa_combat_player_action_v15(uuid,text,text,text) to authenticated;
grant execute on function public.bpa_claim_combat_rewards_v15(uuid) to authenticated;

-- A equipe de combate deve conseguir consultar apenas o próprio estado compartilhado via RPC.
comment on table public.bpa_combat_monsters_v15 is 'Catálogo privado de atributos e comportamento dos monstros v1.5.0.';
comment on table public.bpa_combat_encounters_v15 is 'Encontros e eventos ambientais preparados para Batalha por Aethra v1.5.0.';
comment on table public.bpa_campaign_combats_v15 is 'Estado persistente do combate por campanha; escrita exclusiva por RPC SECURITY DEFINER.';
