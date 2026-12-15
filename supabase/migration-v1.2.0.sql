-- BATALHA POR AETHRA · Migração v1.2.0
-- Progressão por XP, talentos de classe, inventário, equipamentos e consumíveis.
-- Execute depois do schema v1.0.0 e da migration v1.1.0.
-- Não execute no banco de dados do projeto Reino de Aethra.
-- Use no navegador somente a chave pública publishable/anon; nunca service_role.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Regras de progressão e tabelas de apoio
-- ---------------------------------------------------------------------------
create or replace function public.bpa_xp_for_level_v12(p_level integer)
returns integer
language sql immutable
set search_path = public, pg_temp
as $$
  select (50 * greatest(0, least(49, coalesce(p_level,1)-1)) * greatest(1, least(50, coalesce(p_level,1))))::integer;
$$;

create or replace function public.bpa_level_for_xp_v12(p_xp integer)
returns integer
language plpgsql immutable
set search_path = public, pg_temp
as $$
declare v_level integer := 1;
begin
  while v_level < 50 and greatest(0,coalesce(p_xp,0)) >= public.bpa_xp_for_level_v12(v_level+1) loop
    v_level := v_level + 1;
  end loop;
  return v_level;
end;
$$;

create table if not exists public.character_progression_v12 (
  character_id uuid primary key references public.characters(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  xp_total integer not null default 0 check (xp_total between 0 and 122500),
  gold integer not null default 25 check (gold between 0 and 999999),
  hp_current integer not null default 1 check (hp_current >= 0),
  resource_current integer not null default 1 check (resource_current >= 0),
  talent_points integer not null default 0 check (talent_points between 0 and 1000),
  updated_at timestamptz not null default now()
);

create table if not exists public.character_item_catalog_v12 (
  item_key text primary key,
  name text not null,
  description text not null default '',
  item_type text not null check (item_type in ('weapon','armor','accessory','consumable','material','quest')),
  rarity text not null default 'common' check (rarity in ('common','uncommon','rare','epic','legendary')),
  slot_key text check (slot_key is null or slot_key in ('weapon','armor','accessory')),
  cost integer not null default 0 check (cost >= 0),
  sell_value integer not null default 0 check (sell_value >= 0),
  attack_bonus integer not null default 0 check (attack_bonus between 0 and 20),
  armor_bonus integer not null default 0 check (armor_bonus between 0 and 10),
  attribute_bonus jsonb not null default '{}'::jsonb,
  heal_amount integer not null default 0 check (heal_amount between 0 and 1000),
  resource_restore integer not null default 0 check (resource_restore between 0 and 1000),
  class_key text check (class_key is null or class_key in ('guardiao','arcanista','explorador','oraculo','duelista','artifice')),
  starter_quantity integer not null default 0 check (starter_quantity between 0 and 20),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint item_catalog_slot_type_check check (
    (item_type in ('weapon','armor','accessory') and slot_key=item_type)
    or (item_type not in ('weapon','armor','accessory') and slot_key is null)
  )
);

create table if not exists public.character_item_inventory_v12 (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  item_key text not null references public.character_item_catalog_v12(item_key) on delete restrict,
  slot_key text check (slot_key is null or slot_key in ('weapon','armor','accessory')),
  quantity integer not null default 1 check (quantity between 1 and 99),
  is_equipped boolean not null default false,
  acquired_at timestamptz not null default now(),
  unique(character_id,item_key)
);

alter table public.character_item_inventory_v12 add column if not exists slot_key text;
update public.character_item_inventory_v12 inv set slot_key=cat.slot_key
from public.character_item_catalog_v12 cat where cat.item_key=inv.item_key and inv.slot_key is distinct from cat.slot_key;
drop index if exists public.character_one_equipped_item_per_slot_v12;
create unique index character_one_equipped_item_per_slot_v12
  on public.character_item_inventory_v12(character_id, slot_key)
  where is_equipped = true and slot_key is not null;

create table if not exists public.character_ability_catalog_v12 (
  ability_key text primary key,
  class_key text not null check (class_key in ('guardiao','arcanista','explorador','oraculo','duelista','artifice')),
  name text not null,
  description text not null,
  ability_type text not null check (ability_type in ('passive','active','spell','support')),
  level_required integer not null default 1 check (level_required between 1 and 50),
  point_cost integer not null default 1 check (point_cost between 0 and 20),
  resource_cost integer not null default 0 check (resource_cost between 0 and 100),
  cooldown text not null default 'Sem recarga',
  effect jsonb not null default '{}'::jsonb,
  active boolean not null default true
);

create table if not exists public.character_ability_unlocks_v12 (
  character_id uuid not null references public.characters(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  ability_key text not null references public.character_ability_catalog_v12(ability_key) on delete restrict,
  unlocked_at timestamptz not null default now(),
  primary key(character_id,ability_key)
);

create table if not exists public.character_xp_log_v12 (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  amount integer not null check (amount between 1 and 5000),
  reason text not null default '' check (char_length(reason) <= 120),
  old_level integer not null,
  new_level integer not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. Catálogo inicial de equipamentos e consumíveis
-- ---------------------------------------------------------------------------
insert into public.character_item_catalog_v12
(item_key,name,description,item_type,rarity,slot_key,cost,sell_value,attack_bonus,armor_bonus,attribute_bonus,heal_amount,resource_restore,class_key,starter_quantity)
values
('weapon_guardian_sword','Espada de guarda','Uma espada confiável, equilibrada para proteger a companhia.','weapon','common','weapon',28,10,1,0,'{}',0,0,'guardiao',1),
('weapon_arcane_wand','Condutor arcano','Um foco simples que estabiliza a energia mágica.','weapon','common','weapon',30,12,1,0,'{"inteligencia":1}',0,0,'arcanista',1),
('weapon_hunter_bow','Arco de trilha','Arco leve usado por batedores e caçadores.','weapon','common','weapon',26,10,1,0,'{"destreza":1}',0,0,'explorador',1),
('weapon_oracle_mace','Maça ritual','Uma arma cerimonial que também serve de símbolo de proteção.','weapon','common','weapon',25,9,1,0,'{"sabedoria":1}',0,0,'oraculo',1),
('weapon_duelist_blades','Lâmina de duelo','Lâmina leve para ataques rápidos e precisos.','weapon','common','weapon',30,12,1,0,'{"destreza":1}',0,0,'duelista',1),
('weapon_artificer_hammer','Martelo de artífice','Ferramenta reforçada que pode ser usada em combate.','weapon','common','weapon',28,11,1,0,'{"inteligencia":1}',0,0,'artifice',1),
('armor_traveler_coat','Casaco reforçado','Couro e tecido grosso oferecem proteção básica nas viagens.','armor','common','armor',24,9,0,1,'{}',0,0,null,1),
('armor_guardian_mail','Cota do sentinela','Cota de malha resistente, adequada a guardiões experientes.','armor','uncommon','armor',85,32,0,2,'{}',0,0,'guardiao',0),
('armor_arcane_robe','Manto de foco','Manto tratado para não atrapalhar gestos arcanos.','armor','uncommon','armor',62,24,0,1,'{"inteligencia":1}',0,0,'arcanista',0),
('armor_ranger_leathers','Couro do batedor','Armadura leve que favorece movimentos discretos.','armor','uncommon','armor',60,22,0,1,'{"destreza":1}',0,0,'explorador',0),
('armor_oracle_vestment','Veste consagrada','Veste leve bordada com símbolos de proteção.','armor','uncommon','armor',62,24,0,1,'{"sabedoria":1}',0,0,'oraculo',0),
('armor_duelist_jacket','Jaqueta do duelista','Jaqueta articulada que protege sem limitar os movimentos.','armor','uncommon','armor',62,24,0,1,'{"destreza":1}',0,0,'duelista',0),
('armor_artificer_apron','Avental laminado','Proteção de couro e placas leves para oficinas perigosas.','armor','uncommon','armor',58,21,0,1,'{"inteligencia":1}',0,0,'artifice',0),
('accessory_ring_insight','Anel da perspicácia','Um anel discreto que favorece a concentração.','accessory','uncommon','accessory',55,20,0,0,'{"sabedoria":1}',0,0,null,0),
('accessory_amber_focus','Âmbar de foco','Uma pedra âmbar lapidada para estabilizar pensamentos.','accessory','uncommon','accessory',58,22,0,0,'{"inteligencia":1}',0,0,null,0),
('accessory_silver_feather','Pena prateada','Amuleto leve associado a reflexos e agilidade.','accessory','uncommon','accessory',55,20,0,0,'{"destreza":1}',0,0,null,0),
('accessory_iron_charm','Talismã de ferro','Pequeno amuleto que reforça a determinação.','accessory','uncommon','accessory',55,20,0,0,'{"forca":1}',0,0,null,0),
('potion_minor_healing','Poção de cura','Restaura até 10 pontos de vida.','consumable','common',null,12,4,0,0,'{}',10,0,null,2),
('potion_minor_essence','Tônico de essência','Restaura até 5 pontos do recurso da classe.','consumable','common',null,16,5,0,0,'{}',0,5,null,0),
('potion_greater_healing','Poção de cura concentrada','Restaura até 22 pontos de vida.','consumable','uncommon',null,32,12,0,0,'{}',22,0,null,0)
on conflict (item_key) do update set
  name=excluded.name,description=excluded.description,item_type=excluded.item_type,rarity=excluded.rarity,slot_key=excluded.slot_key,
  cost=excluded.cost,sell_value=excluded.sell_value,attack_bonus=excluded.attack_bonus,armor_bonus=excluded.armor_bonus,
  attribute_bonus=excluded.attribute_bonus,heal_amount=excluded.heal_amount,resource_restore=excluded.resource_restore,
  class_key=excluded.class_key,starter_quantity=excluded.starter_quantity,active=true;

-- ---------------------------------------------------------------------------
-- 3. Habilidades iniciais por classe. Efeitos ficam estruturados para o futuro combate.
-- ---------------------------------------------------------------------------
insert into public.character_ability_catalog_v12
(ability_key,class_key,name,description,ability_type,level_required,point_cost,resource_cost,cooldown,effect)
values
('guardian_stance','guardiao','Postura firme','Reduz em 2 o próximo dano recebido.','passive',1,0,0,'Uma vez por cena','{"damage_reduction":2,"duration":"one_hit"}'),
('guardian_intercept','guardiao','Intercepção','Protege um aliado próximo, recebendo parte do impacto em seu lugar.','active',2,1,2,'2 turnos','{"guard_ally":true,"range":1}'),
('guardian_shield_wave','guardiao','Onda de escudos','Avança em uma linha e desestabiliza inimigos próximos.','active',4,1,3,'3 turnos','{"damage":5,"damage_type":"impact","area":"line","condition":"off_balance"}'),
('guardian_last_wall','guardiao','Última muralha','Ergue uma defesa extraordinária quando está gravemente ferido.','active',6,1,4,'Uma vez por combate','{"damage_reduction":6,"trigger":"hp_below_30_percent"}'),
('arcanist_pulse','arcanista','Pulso arcano','Concentra energia para ampliar um teste de conhecimento mágico.','passive',1,0,0,'Uma vez por cena','{"advantage_skill":"arcanismo"}'),
('arcanist_bolt','arcanista','Projétil arcano','Dispara energia concentrada contra um alvo.','spell',2,1,2,'1 turno','{"damage":7,"damage_type":"arcane","range":8}'),
('arcanist_barrier','arcanista','Barreira mística','Cria uma proteção temporária para si ou um aliado.','spell',4,1,3,'3 turnos','{"shield":6,"duration":2,"range":5}'),
('arcanist_storm','arcanista','Tempestade arcana','Libera energia em uma pequena área ao redor de um ponto escolhido.','spell',6,1,5,'Uma vez por combate','{"damage":10,"damage_type":"arcane","area":"radius_2"}'),
('explorer_eye','explorador','Olhar atento','Recebe vantagem em um teste de percepção ou sobrevivência.','passive',1,0,0,'Uma vez por cena','{"advantage_skill":"percepcao|sobrevivencia"}'),
('explorer_shot','explorador','Disparo preciso','Mira cuidadosamente para aumentar a precisão do próximo ataque à distância.','active',2,1,1,'2 turnos','{"attack_bonus":2,"range":10}'),
('explorer_trap','explorador','Armadilha de raízes','Prepara uma armadilha que pode prender um inimigo.','active',4,1,3,'3 turnos','{"damage":4,"condition":"restrained","duration":1}'),
('explorer_shadowstep','explorador','Passo silencioso','Move-se sem revelar sua posição e evita reações imediatas.','active',6,1,3,'Uma vez por combate','{"stealth":true,"ignore_reaction":true}'),
('oracle_omen','oraculo','Presságio','Pode repetir um teste de sabedoria recém-realizado.','passive',1,0,0,'Uma vez por cena','{"reroll_attribute":"sabedoria"}'),
('oracle_mending','oraculo','Palavra restauradora','Uma prece breve recupera a vitalidade de um aliado.','support',2,1,2,'2 turnos','{"healing":8,"range":6}'),
('oracle_light','oraculo','Luz protetora','Envolve um aliado em luz que reduz o próximo dano sofrido.','support',4,1,3,'3 turnos','{"damage_reduction":4,"duration":"one_hit","range":6}'),
('oracle_foresight','oraculo','Visão do porvir','Revela um perigo iminente e concede vantagem ao próximo teste defensivo.','support',6,1,4,'Uma vez por combate','{"advantage_next_defense":true}'),
('duelist_riposte','duelista','Riposta','Após evitar um golpe, prepara uma resposta rápida.','passive',1,0,0,'Uma vez por rodada','{"reaction_attack":true}'),
('duelist_quickcut','duelista','Corte veloz','Realiza um golpe rápido com bônus de precisão.','active',2,1,2,'2 turnos','{"damage":5,"attack_bonus":2,"damage_type":"slashing"}'),
('duelist_dodge','duelista','Esquiva letal','Desloca-se rapidamente e ganha proteção contra o próximo ataque.','active',4,1,3,'3 turnos','{"damage_reduction":4,"movement_bonus":3}'),
('duelist_blade_dance','duelista','Dança das lâminas','Executa uma sequência de ataques contra inimigos próximos.','active',6,1,5,'Uma vez por combate','{"damage":8,"area":"adjacent_targets","hits":2}'),
('artificer_improvise','artifice','Engenho improvisado','Improvisa uma ferramenta simples para superar um obstáculo.','passive',1,0,0,'Uma vez por cena','{"advantage_skill":"investigacao|arcanismo"}'),
('artificer_turret','artifice','Torreta portátil','Monta um dispositivo que auxilia a companhia por alguns turnos.','active',2,1,3,'Uma vez por combate','{"damage":4,"duration":2,"summon":"turret"}'),
('artificer_bomb','artifice','Bomba adesiva','Arremessa um artefato que atrasa o movimento de um alvo.','active',4,1,3,'3 turnos','{"damage":6,"condition":"slowed","duration":1}'),
('artificer_construct','artifice','Construto guardião','Ativa um pequeno construto que protege um aliado.','active',6,1,5,'Uma vez por combate','{"damage_reduction":5,"duration":2,"summon":"guardian_construct"}')
on conflict (ability_key) do update set
  class_key=excluded.class_key,name=excluded.name,description=excluded.description,ability_type=excluded.ability_type,
  level_required=excluded.level_required,point_cost=excluded.point_cost,resource_cost=excluded.resource_cost,
  cooldown=excluded.cooldown,effect=excluded.effect,active=true;

-- ---------------------------------------------------------------------------
-- 4. RLS: leitura própria; mutações apenas por RPCs validadas no servidor.
-- ---------------------------------------------------------------------------
alter table public.character_progression_v12 enable row level security;
alter table public.character_item_catalog_v12 enable row level security;
alter table public.character_item_inventory_v12 enable row level security;
alter table public.character_ability_catalog_v12 enable row level security;
alter table public.character_ability_unlocks_v12 enable row level security;
alter table public.character_xp_log_v12 enable row level security;

drop policy if exists "bpa_progression_select_own_v12" on public.character_progression_v12;
create policy "bpa_progression_select_own_v12" on public.character_progression_v12 for select to authenticated using (owner_id=auth.uid());
drop policy if exists "bpa_item_catalog_read_v12" on public.character_item_catalog_v12;
create policy "bpa_item_catalog_read_v12" on public.character_item_catalog_v12 for select to authenticated using (active=true);
drop policy if exists "bpa_inventory_select_own_v12" on public.character_item_inventory_v12;
create policy "bpa_inventory_select_own_v12" on public.character_item_inventory_v12 for select to authenticated using (owner_id=auth.uid());
drop policy if exists "bpa_ability_catalog_read_v12" on public.character_ability_catalog_v12;
create policy "bpa_ability_catalog_read_v12" on public.character_ability_catalog_v12 for select to authenticated using (active=true);
drop policy if exists "bpa_ability_unlocks_select_own_v12" on public.character_ability_unlocks_v12;
create policy "bpa_ability_unlocks_select_own_v12" on public.character_ability_unlocks_v12 for select to authenticated using (owner_id=auth.uid());
drop policy if exists "bpa_xp_log_select_own_v12" on public.character_xp_log_v12;
create policy "bpa_xp_log_select_own_v12" on public.character_xp_log_v12 for select to authenticated using (owner_id=auth.uid());

grant select on public.character_progression_v12, public.character_item_catalog_v12,
  public.character_item_inventory_v12, public.character_ability_catalog_v12,
  public.character_ability_unlocks_v12, public.character_xp_log_v12 to authenticated;
revoke insert, update, delete on public.character_progression_v12, public.character_item_inventory_v12,
  public.character_ability_unlocks_v12, public.character_xp_log_v12 from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Inicialização de ficha: kit inicial, habilidade de classe e progressão.
-- ---------------------------------------------------------------------------
create or replace function public.bpa_initialize_character_v12()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_stats jsonb; v_level integer; v_item record;
begin
  v_stats := coalesce(new.derived_stats, public.bpa_derive_character_stats_v11(new.class_key,new.attributes));
  v_level := greatest(1,least(50,new.level));
  insert into public.character_progression_v12(character_id,owner_id,xp_total,gold,hp_current,resource_current,talent_points)
  values(new.id,new.owner_id,public.bpa_xp_for_level_v12(v_level),25,
    greatest(1,coalesce((v_stats->>'hp_current')::integer,(v_stats->>'hp_max')::integer,1)),
    greatest(0,coalesce((v_stats->>'resource_current')::integer,1)),greatest(0,v_level-1))
  on conflict(character_id) do nothing;

  insert into public.character_ability_unlocks_v12(character_id,owner_id,ability_key)
  select new.id,new.owner_id,a.ability_key from public.character_ability_catalog_v12 a
  where a.class_key=new.class_key and a.level_required=1 and a.point_cost=0 and a.active=true
  on conflict(character_id,ability_key) do nothing;

  for v_item in select item_key,starter_quantity from public.character_item_catalog_v12
    where active=true and starter_quantity>0 and (class_key is null or class_key=new.class_key)
  loop
    insert into public.character_item_inventory_v12(character_id,owner_id,item_key,slot_key,quantity,is_equipped)
    values(new.id,new.owner_id,v_item.item_key,(select i.slot_key from public.character_item_catalog_v12 i where i.item_key=v_item.item_key),v_item.starter_quantity,
      exists(select 1 from public.character_item_catalog_v12 i where i.item_key=v_item.item_key and i.slot_key is not null))
    on conflict(character_id,item_key) do nothing;
  end loop;
  return new;
end;
$$;
revoke all on function public.bpa_initialize_character_v12() from public;
drop trigger if exists bpa_initialize_character_after_insert_v12 on public.characters;
create trigger bpa_initialize_character_after_insert_v12
after insert on public.characters for each row execute function public.bpa_initialize_character_v12();

-- Preenche fichas anteriores à migração (sem sobrescrever inventários já existentes).
insert into public.character_progression_v12(character_id,owner_id,xp_total,gold,hp_current,resource_current,talent_points)
select c.id,c.owner_id,public.bpa_xp_for_level_v12(c.level),25,
  greatest(1,coalesce((c.derived_stats->>'hp_current')::integer,(c.derived_stats->>'hp_max')::integer,1)),
  greatest(0,coalesce((c.derived_stats->>'resource_current')::integer,1)),greatest(0,c.level-1)
from public.characters c on conflict(character_id) do nothing;
insert into public.character_ability_unlocks_v12(character_id,owner_id,ability_key)
select c.id,c.owner_id,a.ability_key from public.characters c
join public.character_ability_catalog_v12 a on a.class_key=c.class_key and a.level_required=1 and a.point_cost=0 and a.active=true
on conflict(character_id,ability_key) do nothing;
insert into public.character_item_inventory_v12(character_id,owner_id,item_key,slot_key,quantity,is_equipped)
select c.id,c.owner_id,i.item_key,i.slot_key,i.starter_quantity,(i.slot_key is not null)
from public.characters c join public.character_item_catalog_v12 i on i.active=true and i.starter_quantity>0 and (i.class_key is null or i.class_key=c.class_key)
on conflict(character_id,item_key) do nothing;

-- ---------------------------------------------------------------------------
-- 6. RPCs
-- ---------------------------------------------------------------------------
create or replace function public.bpa_award_xp_v12(p_character_id uuid,p_amount integer,p_reason text default '')
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_character public.characters%rowtype;
  v_progress public.character_progression_v12%rowtype;
  v_campaign_id uuid;
  v_new_xp integer;
  v_old_level integer;
  v_new_level integer;
  v_levels_gained integer;
  v_base jsonb;
  v_hp_per_level integer;
  v_resource_per_level integer := 1;
  v_hp_max integer;
  v_hp_current integer;
  v_resource_max integer;
  v_resource_current integer;
  v_old_hp_max integer;
  v_old_resource_max integer;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  if p_amount is null or p_amount not between 1 and 5000 then raise exception 'A recompensa deve estar entre 1 e 5.000 XP.'; end if;
  if coalesce(char_length(p_reason),0)>120 then raise exception 'A justificativa deve ter no máximo 120 caracteres.'; end if;
  select c.* into v_character from public.characters c where c.id=p_character_id for update;
  if not found then raise exception 'Personagem não encontrado.'; end if;
  select cm.campaign_id into v_campaign_id
  from public.campaign_members cm join public.campaigns cp on cp.id=cm.campaign_id
  where cm.character_id=p_character_id and cp.created_by=auth.uid() and cp.status in ('active','paused')
  order by cp.updated_at desc limit 1;
  if v_campaign_id is null then raise exception 'Somente o anfitrião de uma campanha ativa ou pausada pode conceder XP a um personagem integrante.'; end if;

  select * into v_progress from public.character_progression_v12 where character_id=p_character_id for update;
  if not found then raise exception 'Dados de progressão não encontrados. Execute a migração v1.2.'; end if;
  v_old_level := v_character.level;
  v_new_xp := least(public.bpa_xp_for_level_v12(50),v_progress.xp_total+p_amount);
  v_new_level := public.bpa_level_for_xp_v12(v_new_xp);
  v_levels_gained := greatest(0,v_new_level-v_old_level);

  v_base := public.bpa_derive_character_stats_v11(v_character.class_key,v_character.attributes);
  v_hp_per_level := case v_character.class_key when 'guardiao' then 8 when 'arcanista' then 5 when 'duelista' then 7 else 6 end;
  v_old_hp_max := coalesce((v_character.derived_stats->>'hp_max')::integer,(v_base->>'hp_max')::integer,1);
  v_old_resource_max := coalesce((v_character.derived_stats->>'resource_max')::integer,(v_base->>'resource_max')::integer,1);
  v_hp_max := (v_base->>'hp_max')::integer + (v_new_level-1)*v_hp_per_level;
  v_resource_max := (v_base->>'resource_max')::integer + (v_new_level-1)*v_resource_per_level;
  v_hp_current := least(v_hp_max,greatest(0,v_progress.hp_current)+greatest(0,v_hp_max-v_old_hp_max));
  v_resource_current := least(v_resource_max,greatest(0,v_progress.resource_current)+greatest(0,v_resource_max-v_old_resource_max));

  update public.character_progression_v12 set xp_total=v_new_xp,hp_current=v_hp_current,
    resource_current=v_resource_current,talent_points=talent_points+v_levels_gained,updated_at=now()
  where character_id=p_character_id;
  update public.characters set level=v_new_level,
    derived_stats=v_base || jsonb_build_object('hp_max',v_hp_max,'hp_current',v_hp_current,'resource_max',v_resource_max,'resource_current',v_resource_current),
    updated_at=now() where id=p_character_id;
  update public.campaign_members cm set character_summary=coalesce(cm.character_summary,'{}'::jsonb) || jsonb_build_object(
    'level',v_new_level,'derived_stats',(select c.derived_stats from public.characters c where c.id=p_character_id)
  ) where cm.campaign_id=v_campaign_id and cm.character_id=p_character_id;
  insert into public.character_xp_log_v12(character_id,owner_id,campaign_id,amount,reason,old_level,new_level)
  values(p_character_id,v_character.owner_id,v_campaign_id,p_amount,coalesce(trim(p_reason),''),v_old_level,v_new_level);
  return jsonb_build_object('character_id',p_character_id,'xp_total',v_new_xp,'old_level',v_old_level,'new_level',v_new_level,
    'levels_gained',v_levels_gained,'talent_points_gained',v_levels_gained,'gold',v_progress.gold,'hp_current',v_hp_current,
    'hp_max',v_hp_max,'resource_current',v_resource_current,'resource_max',v_resource_max,'at_level_cap',v_new_level=50);
end;
$$;

create or replace function public.bpa_unlock_ability_v12(p_character_id uuid,p_ability_key text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_character public.characters%rowtype; v_progress public.character_progression_v12%rowtype; v_ability public.character_ability_catalog_v12%rowtype;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  select * into v_character from public.characters where id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Personagem não encontrado ou não pertence à sua conta.'; end if;
  select * into v_progress from public.character_progression_v12 where character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Progressão não encontrada.'; end if;
  select * into v_ability from public.character_ability_catalog_v12 where ability_key=p_ability_key and active=true;
  if not found or v_ability.class_key<>v_character.class_key then raise exception 'Habilidade indisponível para esta classe.'; end if;
  if exists(select 1 from public.character_ability_unlocks_v12 where character_id=p_character_id and ability_key=p_ability_key) then raise exception 'Esta habilidade já foi desbloqueada.'; end if;
  if v_character.level<v_ability.level_required then raise exception 'Seu nível ainda não permite desbloquear esta habilidade.'; end if;
  if v_progress.talent_points<v_ability.point_cost then raise exception 'Pontos de talento insuficientes.'; end if;
  update public.character_progression_v12 set talent_points=talent_points-v_ability.point_cost,updated_at=now() where character_id=p_character_id;
  insert into public.character_ability_unlocks_v12(character_id,owner_id,ability_key) values(p_character_id,auth.uid(),p_ability_key);
  return jsonb_build_object('ability_key',p_ability_key,'talent_points_remaining',v_progress.talent_points-v_ability.point_cost);
end;
$$;

create or replace function public.bpa_purchase_item_v12(p_character_id uuid,p_item_key text,p_quantity integer default 1)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_character public.characters%rowtype; v_progress public.character_progression_v12%rowtype; v_item public.character_item_catalog_v12%rowtype; v_total integer; v_existing_quantity integer;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  if p_quantity is null or p_quantity not between 1 and 20 then raise exception 'A quantidade deve ficar entre 1 e 20.'; end if;
  select * into v_character from public.characters where id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Personagem não encontrado.'; end if;
  select * into v_item from public.character_item_catalog_v12 where item_key=p_item_key and active=true;
  if not found or (v_item.class_key is not null and v_item.class_key<>v_character.class_key) or v_item.item_type='quest' then raise exception 'Este item não está disponível para seu personagem.'; end if;
  if v_item.slot_key is not null and p_quantity<>1 then raise exception 'Equipamentos devem ser comprados individualmente.'; end if;
  v_total := v_item.cost*p_quantity;
  select * into v_progress from public.character_progression_v12 where character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Progressão não encontrada.'; end if;
  if v_progress.gold<v_total then raise exception 'O personagem não possui moedas suficientes.'; end if;
  select quantity into v_existing_quantity from public.character_item_inventory_v12 where character_id=p_character_id and item_key=p_item_key for update;
  if v_item.slot_key is not null and v_existing_quantity is not null then raise exception 'O personagem já possui este equipamento.'; end if;
  if coalesce(v_existing_quantity,0)+p_quantity>99 then raise exception 'O inventário já possui a quantidade máxima deste item.'; end if;
  update public.character_progression_v12 set gold=gold-v_total,updated_at=now() where character_id=p_character_id;
  insert into public.character_item_inventory_v12(character_id,owner_id,item_key,slot_key,quantity,is_equipped)
  values(p_character_id,auth.uid(),p_item_key,v_item.slot_key,p_quantity,false)
  on conflict(character_id,item_key) do update set quantity=public.character_item_inventory_v12.quantity+excluded.quantity;
  return jsonb_build_object('item_key',p_item_key,'quantity',p_quantity,'spent',v_total,'gold_remaining',v_progress.gold-v_total);
end;
$$;

create or replace function public.bpa_equip_item_v12(p_character_id uuid,p_inventory_id uuid,p_equipped boolean)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_item record;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  perform 1 from public.characters where id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Personagem não encontrado.'; end if;
  select inv.id,inv.item_key,cat.slot_key,cat.class_key,cha.class_key as character_class
    into v_item from public.character_item_inventory_v12 inv
    join public.character_item_catalog_v12 cat on cat.item_key=inv.item_key
    join public.characters cha on cha.id=inv.character_id
    where inv.id=p_inventory_id and inv.character_id=p_character_id and inv.owner_id=auth.uid();
  if not found or v_item.slot_key is null then raise exception 'Este item não pode ser equipado.'; end if;
  if v_item.class_key is not null and v_item.class_key<>v_item.character_class then raise exception 'Este equipamento não é compatível com a classe.'; end if;
  if p_equipped then
    update public.character_item_inventory_v12 set is_equipped=false
    where character_id=p_character_id and slot_key=v_item.slot_key;
  end if;
  update public.character_item_inventory_v12 set is_equipped=p_equipped
  where id=p_inventory_id and character_id=p_character_id and owner_id=auth.uid();
  return jsonb_build_object('equipped',p_equipped,'slot',v_item.slot_key);
end;
$$;

create or replace function public.bpa_use_consumable_v12(p_character_id uuid,p_inventory_id uuid)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_inv public.character_item_inventory_v12%rowtype; v_item public.character_item_catalog_v12%rowtype; v_prog public.character_progression_v12%rowtype;
  v_hp_max integer; v_resource_max integer; v_hp_gain integer; v_resource_gain integer;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  perform 1 from public.characters where id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Personagem não encontrado.'; end if;
  select * into v_prog from public.character_progression_v12 where character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Progressão não encontrada.'; end if;
  select * into v_inv from public.character_item_inventory_v12 where id=p_inventory_id and character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Item não encontrado no inventário.'; end if;
  select * into v_item from public.character_item_catalog_v12 where item_key=v_inv.item_key;
  if v_item.item_type<>'consumable' or (v_item.heal_amount=0 and v_item.resource_restore=0) then raise exception 'Este item não pode ser consumido.'; end if;
  select (derived_stats->>'hp_max')::integer,(derived_stats->>'resource_max')::integer into v_hp_max,v_resource_max from public.characters where id=p_character_id;
  v_hp_gain := least(v_item.heal_amount,greatest(0,v_hp_max-v_prog.hp_current));
  v_resource_gain := least(v_item.resource_restore,greatest(0,v_resource_max-v_prog.resource_current));
  if v_hp_gain=0 and v_resource_gain=0 then raise exception 'Os recursos do personagem já estão completos.'; end if;
  update public.character_progression_v12 set hp_current=hp_current+v_hp_gain,resource_current=resource_current+v_resource_gain,updated_at=now() where character_id=p_character_id;
  update public.characters set derived_stats=jsonb_set(jsonb_set(derived_stats,'{hp_current}',to_jsonb(v_prog.hp_current+v_hp_gain)),'{resource_current}',to_jsonb(v_prog.resource_current+v_resource_gain)),updated_at=now() where id=p_character_id;
  update public.campaign_members cm set character_summary=coalesce(cm.character_summary,'{}'::jsonb) || jsonb_build_object(
    'derived_stats',(select c.derived_stats from public.characters c where c.id=p_character_id)
  ) where cm.character_id=p_character_id;
  if v_inv.quantity=1 then delete from public.character_item_inventory_v12 where id=p_inventory_id;
  else update public.character_item_inventory_v12 set quantity=quantity-1 where id=p_inventory_id; end if;
  return jsonb_build_object('hp_restored',v_hp_gain,'resource_restored',v_resource_gain,'quantity_remaining',greatest(0,v_inv.quantity-1));
end;
$$;

create or replace function public.bpa_sell_item_v12(p_character_id uuid,p_inventory_id uuid,p_quantity integer default 1)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_inv public.character_item_inventory_v12%rowtype; v_item public.character_item_catalog_v12%rowtype; v_gold integer; v_total integer;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar.'; end if;
  if p_quantity is null or p_quantity not between 1 and 99 then raise exception 'Quantidade inválida.'; end if;
  perform 1 from public.characters where id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Personagem não encontrado.'; end if;
  perform 1 from public.character_progression_v12 where character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Progressão não encontrada.'; end if;
  select * into v_inv from public.character_item_inventory_v12 where id=p_inventory_id and character_id=p_character_id and owner_id=auth.uid() for update;
  if not found or v_inv.is_equipped then raise exception 'Item indisponível para venda ou ainda equipado.'; end if;
  if p_quantity>v_inv.quantity then raise exception 'Quantidade maior que a disponível.'; end if;
  select * into v_item from public.character_item_catalog_v12 where item_key=v_inv.item_key;
  if v_item.item_type='quest' or v_item.sell_value<=0 then raise exception 'Este item não pode ser vendido.'; end if;
  v_total := v_item.sell_value*p_quantity;
  if p_quantity=v_inv.quantity then delete from public.character_item_inventory_v12 where id=p_inventory_id;
  else update public.character_item_inventory_v12 set quantity=quantity-p_quantity where id=p_inventory_id; end if;
  update public.character_progression_v12 set gold=least(999999,gold+v_total),updated_at=now() where character_id=p_character_id and owner_id=auth.uid() returning gold into v_gold;
  return jsonb_build_object('sold',p_quantity,'gold_received',v_total,'gold_remaining',v_gold);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Preserva progressão ao editar fichas e protege a troca de classe.
-- ---------------------------------------------------------------------------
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
  v_progress public.character_progression_v12%rowtype;
  v_portrait text;
  v_base jsonb;
  v_level integer;
  v_hp_per_level integer;
  v_hp_max integer;
  v_resource_max integer;
  v_hp_current integer;
  v_resource_current integer;
  v_class_changed boolean := false;
begin
  if auth.uid() is null then raise exception 'Faça login para salvar um personagem.'; end if;
  if p_name is null or char_length(trim(p_name)) not between 1 and 32 then raise exception 'O nome deve ter entre 1 e 32 caracteres.'; end if;
  if p_class_key not in ('guardiao','arcanista','explorador','oraculo','duelista','artifice') then raise exception 'Classe inválida.'; end if;
  if p_ancestry_key not in ('humano','elfo','anao','draconato','meio_elfo') then raise exception 'Ancestralidade inválida.'; end if;
  if coalesce(char_length(p_origin),0)>500 or coalesce(char_length(p_background),0)>180 then raise exception 'O texto de origem ou passado excede o limite permitido.'; end if;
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
    return to_jsonb(v_character);
  end if;

  select * into v_character from public.characters where id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Personagem não encontrado ou não pertence à sua conta.'; end if;
  select * into v_progress from public.character_progression_v12 where character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Progressão não encontrada. Execute a migração SQL v1.2.0.'; end if;

  v_class_changed := v_character.class_key is distinct from p_class_key;
  if v_class_changed then
    if v_character.level<>1 or v_progress.xp_total<>0 or exists(select 1 from public.campaign_members where character_id=p_character_id) then
      raise exception 'A classe só pode ser alterada no nível 1, antes de ganhar XP e antes de entrar em uma campanha.';
    end if;
    delete from public.character_ability_unlocks_v12 where character_id=p_character_id;
    delete from public.character_item_inventory_v12 inv using public.character_item_catalog_v12 cat
      where inv.character_id=p_character_id and inv.item_key=cat.item_key and cat.class_key is not null and cat.class_key<>p_class_key;
  end if;

  update public.characters set name=trim(p_name),class_key=p_class_key,ancestry_key=p_ancestry_key,
    origin=coalesce(p_origin,''),background=coalesce(p_background,''),portrait=v_portrait,
    attributes=p_attributes,updated_at=now()
  where id=p_character_id;

  if v_class_changed then
    insert into public.character_ability_unlocks_v12(character_id,owner_id,ability_key)
    select p_character_id,auth.uid(),ability_key from public.character_ability_catalog_v12
    where class_key=p_class_key and level_required=1 and point_cost=0 and active=true
    on conflict(character_id,ability_key) do nothing;
    insert into public.character_item_inventory_v12(character_id,owner_id,item_key,slot_key,quantity,is_equipped)
    select p_character_id,auth.uid(),item_key,slot_key,starter_quantity,(slot_key is not null)
    from public.character_item_catalog_v12 where active=true and starter_quantity>0 and class_key=p_class_key
    on conflict(character_id,item_key) do nothing;
  end if;

  v_base := public.bpa_derive_character_stats_v11(p_class_key,p_attributes);
  v_level := v_character.level;
  v_hp_per_level := case p_class_key when 'guardiao' then 8 when 'arcanista' then 5 when 'duelista' then 7 else 6 end;
  v_hp_max := (v_base->>'hp_max')::integer + (v_level-1)*v_hp_per_level;
  v_resource_max := (v_base->>'resource_max')::integer + (v_level-1);
  v_hp_current := least(v_hp_max,greatest(0,v_progress.hp_current));
  v_resource_current := least(v_resource_max,greatest(0,v_progress.resource_current));
  update public.character_progression_v12 set hp_current=v_hp_current,resource_current=v_resource_current,updated_at=now() where character_id=p_character_id;
  update public.characters set derived_stats=v_base || jsonb_build_object('hp_max',v_hp_max,'hp_current',v_hp_current,'resource_max',v_resource_max,'resource_current',v_resource_current),updated_at=now() where id=p_character_id;
  select * into v_character from public.characters where id=p_character_id;
  return to_jsonb(v_character);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Permissões explícitas das RPCs
-- ---------------------------------------------------------------------------
revoke all on function public.save_character_v11(uuid,text,text,text,text,text,jsonb) from public;
grant execute on function public.save_character_v11(uuid,text,text,text,text,text,jsonb) to authenticated;
revoke all on function public.bpa_xp_for_level_v12(integer) from public;
revoke all on function public.bpa_level_for_xp_v12(integer) from public;
revoke all on function public.bpa_award_xp_v12(uuid,integer,text) from public;
revoke all on function public.bpa_unlock_ability_v12(uuid,text) from public;
revoke all on function public.bpa_purchase_item_v12(uuid,text,integer) from public;
revoke all on function public.bpa_equip_item_v12(uuid,uuid,boolean) from public;
revoke all on function public.bpa_use_consumable_v12(uuid,uuid) from public;
revoke all on function public.bpa_sell_item_v12(uuid,uuid,integer) from public;
grant execute on function public.bpa_award_xp_v12(uuid,integer,text) to authenticated;
grant execute on function public.bpa_unlock_ability_v12(uuid,text) to authenticated;
grant execute on function public.bpa_purchase_item_v12(uuid,text,integer) to authenticated;
grant execute on function public.bpa_equip_item_v12(uuid,uuid,boolean) to authenticated;
grant execute on function public.bpa_use_consumable_v12(uuid,uuid) to authenticated;
grant execute on function public.bpa_sell_item_v12(uuid,uuid,integer) to authenticated;

comment on table public.character_progression_v12 is 'XP, moeda, recursos correntes e pontos de talento de Batalha por Aethra v1.2.';
comment on table public.character_item_catalog_v12 is 'Catálogo de equipamentos e consumíveis de Batalha por Aethra.';
comment on table public.character_ability_catalog_v12 is 'Árvore de habilidades por classe; efeitos estruturados para integração ao combate.';
