-- BATALHA POR AETHRA · Migração incremental v1.7.0
-- Lojas por localização, estoque, venda, forja, receitas e aprimoramento de equipamentos.
-- Pré-requisito: banco atualizado até v1.6.0, incluindo seed privado dos NPCs da v1.4.0.
-- Execute UMA VEZ no Supabase exclusivo de Batalha por Aethra. Não execute no banco do Reino de Aethra.
-- Use somente a chave pública publishable/anon no navegador. Nunca publique chaves administrativas.

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Campos de aprimoramento no inventário existente.
-- -----------------------------------------------------------------------------
alter table public.character_item_inventory_v12
  add column if not exists upgrade_level smallint not null default 0
  check (upgrade_level between 0 and 5);

-- -----------------------------------------------------------------------------
-- 2. Catálogo de lojas, estoque e receitas.
-- -----------------------------------------------------------------------------
create table if not exists public.bpa_shops_v17 (
  shop_key text primary key,
  npc_key text not null references public.bpa_npc_private_v14(npc_key) on delete restrict,
  map_key text not null references public.bpa_exploration_maps_v14(map_key) on delete restrict,
  name text not null,
  description text not null default '',
  shop_type text not null check (shop_type in ('market','forge','apothecary','relic','mining')),
  sell_rate numeric(4,2) not null default 0.50 check (sell_rate between 0.10 and 1.00),
  buys_items boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bpa_shop_stock_v17 (
  shop_key text not null references public.bpa_shops_v17(shop_key) on delete cascade,
  item_key text not null references public.character_item_catalog_v12(item_key) on delete restrict,
  unit_price integer not null check (unit_price >= 0),
  stock_quantity integer check (stock_quantity is null or stock_quantity between 0 and 9999),
  min_level integer not null default 1 check (min_level between 1 and 50),
  active boolean not null default true,
  primary key (shop_key,item_key)
);

create table if not exists public.bpa_forge_recipes_v17 (
  recipe_key text primary key,
  shop_key text not null references public.bpa_shops_v17(shop_key) on delete cascade,
  name text not null,
  description text not null default '',
  result_item_key text not null references public.character_item_catalog_v12(item_key) on delete restrict,
  result_quantity integer not null default 1 check (result_quantity between 1 and 20),
  gold_cost integer not null default 0 check (gold_cost between 0 and 999999),
  required_materials jsonb not null default '{}'::jsonb check (jsonb_typeof(required_materials)='object'),
  min_level integer not null default 1 check (min_level between 1 and 50),
  sort_order integer not null default 100,
  active boolean not null default true
);

create index if not exists bpa_shop_stock_shop_active_v17 on public.bpa_shop_stock_v17(shop_key,active);
create index if not exists bpa_forge_recipes_shop_active_v17 on public.bpa_forge_recipes_v17(shop_key,active,sort_order);

-- -----------------------------------------------------------------------------
-- 3. Novos materiais, equipamentos e consumíveis.
--    Os itens continuam no catálogo já utilizado pelo inventário v1.2.
-- -----------------------------------------------------------------------------
insert into public.character_item_catalog_v12
(item_key,name,description,item_type,rarity,slot_key,cost,sell_value,attack_bonus,armor_bonus,attribute_bonus,heal_amount,resource_restore,class_key,starter_quantity,active)
values
('material_iron_ore','Minério de ferro','Minério bruto extraído das galerias de Valdora. Usado em receitas de metalurgia.','material','common',null,8,3,0,0,'{}',0,0,null,0,true),
('material_iron_ingot','Barra de ferro','Ferro purificado e moldado em barras para armas e armaduras.','material','common',null,18,7,0,0,'{}',0,0,null,0,true),
('material_arcane_crystal','Cristal arcano','Fragmento mineral que retém energia mágica.','material','uncommon',null,32,12,0,0,'{}',0,0,null,0,true),
('material_beast_hide','Couro de fera','Couro resistente preparado para reforçar equipamentos.','material','common',null,12,4,0,0,'{}',0,0,null,0,true),
('material_herb_bundle','Ervas medicinais','Ervas colhidas em locais silvestres, usadas em compostos.','material','common',null,7,2,0,0,'{}',0,0,null,0,true),
('material_sun_essence','Essência solar','Resíduo concentrado de energia luminosa.','material','rare',null,55,20,0,0,'{}',0,0,null,0,true),
('material_void_shard','Estilhaço do vazio','Fragmento instável encontrado em ruínas corrompidas.','material','epic',null,85,30,0,0,'{}',0,0,null,0,true),
('weapon_valdor_steel','Lâmina de aço de Valdora','Espada reforçada na forja de Maelis. Equilibrada para golpes firmes.','weapon','uncommon','weapon',145,52,2,0,'{}',0,0,null,0,true),
('weapon_arcane_scepter','Cetro de cristal','Foco arcano lapidado para canalizar magia com precisão.','weapon','rare','weapon',310,112,3,0,'{"inteligencia":2}',0,0,'arcanista',0,true),
('weapon_hunter_recurve','Arco recurvo de caça','Arco reforçado com madeira flexível e tendões tratados.','weapon','rare','weapon',285,102,3,0,'{"destreza":1}',0,0,'explorador',0,true),
('armor_iron_guard','Couraça do guardião','Armadura de placas feita para resistir a impactos pesados.','armor','rare','armor',295,105,0,3,'{}',0,0,'guardiao',0,true),
('armor_forest_woven','Malha de casca viva','Proteção flexível tecida com fibras e couro do bosque.','armor','uncommon','armor',138,49,0,2,'{"destreza":1}',0,0,null,0,true),
('accessory_sun_charm','Talismã solar','Amuleto que fortalece a clareza e a determinação.','accessory','rare','accessory',245,88,0,0,'{"sabedoria":2}',0,0,null,0,true),
('accessory_void_lens','Lente do vazio','Relíquia que amplia a percepção de padrões arcanos.','accessory','epic','accessory',420,150,0,0,'{"inteligencia":2,"sabedoria":1}',0,0,null,0,true),
('potion_antidote','Antídoto de campo','Neutraliza venenos comuns e auxilia contra toxinas naturais.','consumable','common',null,20,7,0,0,'{}',0,0,null,0,true),
('potion_greater_essence','Elixir de essência','Recupera uma quantidade maior do recurso de classe.','consumable','uncommon',null,38,14,0,0,'{}',0,18,null,0,true),
('potion_field_mend','Unguento restaurador','Preparado concentrado que restaura ferimentos.','consumable','uncommon',null,42,15,0,0,'{}',18,0,null,0,true)
on conflict (item_key) do update set
  name=excluded.name,description=excluded.description,item_type=excluded.item_type,rarity=excluded.rarity,slot_key=excluded.slot_key,
  cost=excluded.cost,sell_value=excluded.sell_value,attack_bonus=excluded.attack_bonus,armor_bonus=excluded.armor_bonus,
  attribute_bonus=excluded.attribute_bonus,heal_amount=excluded.heal_amount,resource_restore=excluded.resource_restore,
  class_key=excluded.class_key,active=true;

-- O catálogo privado é necessário para vincular cada comerciante ao NPC correto.
do $$
begin
  if (select count(*) from public.bpa_npc_private_v14 where active=true) < 12 then
    raise exception 'Cadastre primeiro os 12 NPCs privados: execute Batalha-por-Aethra-v1.4.0-SEED-PRIVADO-NPCs.sql no SQL Editor.';
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 4. Lojas ligadas aos NPCs e aos mapas onde podem ser visitadas.
-- -----------------------------------------------------------------------------
insert into public.bpa_shops_v17(shop_key,npc_key,map_key,name,description,shop_type,sell_rate,buys_items,active) values
('tovin-market','tovin-pinhafina','praca-do-mercado-de-valdora','Mercado de Tovin','Suprimentos de viagem, ferramentas, equipamentos básicos e poções. Tovin também compra mercadorias em bom estado.','market',0.55,true,true),
('maelis-forge','maelis-thorn','forja-de-valdora','Forja de Maelis','Armas, armaduras, receitas de metalurgia e aprimoramento de equipamentos.','forge',0.65,true,true),
('ilyra-apothecary','ilyra-nascente','bosque-das-vozes','Banca de Ilyra','Poções, antídotos, ervas e compostos preparados pela curandeira.','apothecary',0.50,true,true),
('bram-mining','bram-cordaferro','mina-de-ferro-sombrio','Entreposto de Bram','Minérios, barras de ferro e materiais encontrados nas galerias.','mining',0.60,true,true),
('edrik-relics','edrik-sem-sombra','ruinas-da-torre-partida','Coleção de Edrik','Relíquias, acessórios raros e artigos de procedência incomum.','relic',0.70,true,true)
on conflict (shop_key) do update set npc_key=excluded.npc_key,map_key=excluded.map_key,name=excluded.name,
 description=excluded.description,shop_type=excluded.shop_type,sell_rate=excluded.sell_rate,buys_items=excluded.buys_items,active=true;

insert into public.bpa_shop_stock_v17(shop_key,item_key,unit_price,stock_quantity,min_level,active) values
('tovin-market','potion_minor_healing',14,null,1,true),
('tovin-market','potion_minor_essence',18,null,1,true),
('tovin-market','potion_greater_healing',36,12,3,true),
('tovin-market','potion_antidote',22,15,1,true),
('tovin-market','armor_traveler_coat',28,4,1,true),
('tovin-market','weapon_guardian_sword',32,3,1,true),
('tovin-market','weapon_arcane_wand',34,3,1,true),
('tovin-market','weapon_hunter_bow',30,3,1,true),
('tovin-market','weapon_oracle_mace',29,3,1,true),
('tovin-market','weapon_duelist_blades',34,3,1,true),
('tovin-market','weapon_artificer_hammer',32,3,1,true),
('tovin-market','material_herb_bundle',8,null,1,true),
('tovin-market','material_beast_hide',14,8,1,true),
('maelis-forge','weapon_valdor_steel',155,3,4,true),
('maelis-forge','armor_guardian_mail',92,2,4,true),
('maelis-forge','armor_iron_guard',315,2,8,true),
('maelis-forge','armor_forest_woven',148,3,4,true),
('maelis-forge','material_iron_ingot',20,null,1,true),
('maelis-forge','material_iron_ore',9,null,1,true),
('maelis-forge','material_arcane_crystal',36,8,5,true),
('ilyra-apothecary','potion_minor_healing',13,null,1,true),
('ilyra-apothecary','potion_minor_essence',17,null,1,true),
('ilyra-apothecary','potion_greater_healing',34,10,3,true),
('ilyra-apothecary','potion_greater_essence',42,8,4,true),
('ilyra-apothecary','potion_antidote',18,null,1,true),
('ilyra-apothecary','potion_field_mend',46,6,4,true),
('ilyra-apothecary','material_herb_bundle',6,null,1,true),
('bram-mining','material_iron_ore',7,null,1,true),
('bram-mining','material_iron_ingot',17,20,2,true),
('bram-mining','material_beast_hide',13,10,1,true),
('bram-mining','material_arcane_crystal',30,4,6,true),
('edrik-relics','accessory_sun_charm',260,2,8,true),
('edrik-relics','accessory_void_lens',450,1,15,true),
('edrik-relics','weapon_arcane_scepter',335,1,10,true),
('edrik-relics','material_sun_essence',62,3,10,true),
('edrik-relics','material_void_shard',95,2,15,true)
on conflict (shop_key,item_key) do update set unit_price=excluded.unit_price,stock_quantity=excluded.stock_quantity,min_level=excluded.min_level,active=true;

insert into public.bpa_forge_recipes_v17(recipe_key,shop_key,name,description,result_item_key,result_quantity,gold_cost,required_materials,min_level,sort_order,active) values
('forge_valdor_steel','maelis-forge','Forjar lâmina de aço','Transforma minério e barras de ferro em uma arma resistente.','weapon_valdor_steel',1,55,'{"material_iron_ingot":3,"material_iron_ore":2}',3,10,true),
('forge_forest_armor','maelis-forge','Tecer malha de casca','Prepara uma proteção flexível com couro e fibras resistentes.','armor_forest_woven',1,48,'{"material_beast_hide":3,"material_iron_ingot":1}',3,20,true),
('forge_arcane_focus','maelis-forge','Lapidar foco arcano','Lapida cristais para formar um condutor de energia mágica.','weapon_arcane_scepter',1,90,'{"material_arcane_crystal":3,"material_iron_ingot":1}',7,30,true),
('forge_sun_charm','maelis-forge','Gravar talismã solar','Grava um símbolo protetor em metal purificado.','accessory_sun_charm',1,85,'{"material_iron_ingot":2,"material_sun_essence":1}',8,40,true),
('forge_field_mend','maelis-forge','Preparar unguento restaurador','Mistura ervas e essência para produzir um unguento de campo.','potion_field_mend',2,18,'{"material_herb_bundle":3,"material_sun_essence":1}',4,50,true)
on conflict (recipe_key) do update set shop_key=excluded.shop_key,name=excluded.name,description=excluded.description,
 result_item_key=excluded.result_item_key,result_quantity=excluded.result_quantity,gold_cost=excluded.gold_cost,
 required_materials=excluded.required_materials,min_level=excluded.min_level,sort_order=excluded.sort_order,active=true;

-- -----------------------------------------------------------------------------
-- 5. RLS: catálogos são públicos apenas para usuários autenticados; estoque e
--    receitas não concedem permissão para alterar valores diretamente.
-- -----------------------------------------------------------------------------
alter table public.bpa_shops_v17 enable row level security;
alter table public.bpa_shop_stock_v17 enable row level security;
alter table public.bpa_forge_recipes_v17 enable row level security;

drop policy if exists bpa_shops_read_v17 on public.bpa_shops_v17;
create policy bpa_shops_read_v17 on public.bpa_shops_v17 for select to authenticated using (active=true);
drop policy if exists bpa_shop_stock_read_v17 on public.bpa_shop_stock_v17;
create policy bpa_shop_stock_read_v17 on public.bpa_shop_stock_v17 for select to authenticated using (active=true);
drop policy if exists bpa_forge_recipes_read_v17 on public.bpa_forge_recipes_v17;
create policy bpa_forge_recipes_read_v17 on public.bpa_forge_recipes_v17 for select to authenticated using (active=true);
revoke insert,update,delete on public.bpa_shops_v17,public.bpa_shop_stock_v17,public.bpa_forge_recipes_v17 from public,anon,authenticated;
grant select on public.bpa_shops_v17,public.bpa_shop_stock_v17,public.bpa_forge_recipes_v17 to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Validação comum: personagem próprio, membro da campanha, sessão aberta,
--    NPC/loja no mapa atual e estação apropriada.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_v17_require_shop(
  p_campaign_id uuid,p_character_id uuid,p_shop_key text,p_required_type text default null
)
returns public.bpa_shops_v17
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_shop public.bpa_shops_v17%rowtype; v_status text; v_map_key text;
begin
  if auth.uid() is null then raise exception 'Faça login para realizar esta operação.'; end if;
  select status into v_status from public.campaigns where id=p_campaign_id;
  if not found or v_status<>'active' then raise exception 'A sessão precisa estar aberta para negociar.'; end if;
  if not exists(select 1 from public.campaign_members where campaign_id=p_campaign_id and user_id=auth.uid() and character_id=p_character_id) then
    raise exception 'Este personagem não pertence à sua participação nesta companhia.';
  end if;
  if not exists(select 1 from public.characters where id=p_character_id and owner_id=auth.uid()) then
    raise exception 'Personagem não encontrado ou não pertence à sua conta.';
  end if;
  select active_map_key into v_map_key from public.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id;
  if not found then raise exception 'A exploração da campanha ainda não foi iniciada.'; end if;
  select * into v_shop from public.bpa_shops_v17 where shop_key=p_shop_key and active=true;
  if not found then raise exception 'Esta loja não está disponível.'; end if;
  if v_shop.map_key<>v_map_key then raise exception 'A companhia precisa estar no cenário deste comerciante.'; end if;
  if p_required_type is not null and v_shop.shop_type<>p_required_type then raise exception 'Esta operação não pode ser realizada neste estabelecimento.'; end if;
  return v_shop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Comprar no estoque do comerciante.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_purchase_from_shop_v17(
  p_campaign_id uuid,p_character_id uuid,p_shop_key text,p_item_key text,p_quantity integer default 1
)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_shop public.bpa_shops_v17%rowtype; v_stock public.bpa_shop_stock_v17%rowtype;
  v_item public.character_item_catalog_v12%rowtype; v_progress public.character_progression_v12%rowtype;
  v_owned integer; v_total integer; v_character_class text; v_character_level integer;
begin
  if p_quantity is null or p_quantity not between 1 and 20 then raise exception 'Quantidade inválida.'; end if;
  v_shop:=public.bpa_v17_require_shop(p_campaign_id,p_character_id,p_shop_key,null);
  select * into v_stock from public.bpa_shop_stock_v17 where shop_key=p_shop_key and item_key=p_item_key and active=true for update;
  if not found then raise exception 'Este item não faz parte do estoque deste comerciante.'; end if;
  if v_stock.stock_quantity is not null and v_stock.stock_quantity<p_quantity then raise exception 'Estoque insuficiente para esta quantidade.'; end if;
  select class_key,level into v_character_class,v_character_level from public.characters where id=p_character_id and owner_id=auth.uid();
  if v_character_level<v_stock.min_level then raise exception 'Este item requer nível %.',v_stock.min_level; end if;
  select * into v_item from public.character_item_catalog_v12 where item_key=p_item_key and active=true;
  if not found or v_item.item_type='quest' then raise exception 'Item indisponível para compra.'; end if;
  if v_item.class_key is not null and v_item.class_key<>v_character_class then
    raise exception 'Este equipamento não é compatível com a classe do personagem.';
  end if;
  if v_item.slot_key is not null and p_quantity<>1 then raise exception 'Equipamentos devem ser comprados individualmente.'; end if;
  select * into v_progress from public.character_progression_v12 where character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Progressão do personagem não encontrada.'; end if;
  v_total:=v_stock.unit_price*p_quantity;
  if v_progress.gold<v_total then raise exception 'Moedas insuficientes. Esta compra custa % moedas.',v_total; end if;
  select coalesce(quantity,0) into v_owned from public.character_item_inventory_v12 where character_id=p_character_id and item_key=p_item_key for update;
  if v_item.slot_key is not null and v_owned is not null then raise exception 'O personagem já possui este equipamento.'; end if;
  if coalesce(v_owned,0)+p_quantity>99 then raise exception 'O inventário já possui a quantidade máxima deste item.'; end if;
  update public.character_progression_v12 set gold=gold-v_total,updated_at=now() where character_id=p_character_id;
  if v_stock.stock_quantity is not null then
    update public.bpa_shop_stock_v17 set stock_quantity=stock_quantity-p_quantity where shop_key=p_shop_key and item_key=p_item_key;
  end if;
  insert into public.character_item_inventory_v12(character_id,owner_id,item_key,slot_key,quantity,is_equipped,upgrade_level)
  values(p_character_id,auth.uid(),p_item_key,v_item.slot_key,p_quantity,false,0)
  on conflict(character_id,item_key) do update set quantity=public.character_item_inventory_v12.quantity+excluded.quantity;
  insert into public.bpa_campaign_exploration_events_v14(campaign_id,actor_id,event_type,map_key,point_key,payload)
  values(p_campaign_id,auth.uid(),'shop_purchase_v17',v_shop.map_key,v_shop.npc_key,
    jsonb_build_object('shop_key',p_shop_key,'shop_name',v_shop.name,'item_key',p_item_key,'item_name',v_item.name,'quantity',p_quantity,'total',v_total));
  return jsonb_build_object('item_key',p_item_key,'item_name',v_item.name,'quantity',p_quantity,'spent',v_total,'gold_remaining',v_progress.gold-v_total);
end;
$$;

-- -----------------------------------------------------------------------------
-- 8. Vender mercadorias para o estabelecimento atual.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_sell_to_shop_v17(
  p_campaign_id uuid,p_character_id uuid,p_shop_key text,p_inventory_id uuid,p_quantity integer default 1
)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_shop public.bpa_shops_v17%rowtype; v_inv public.character_item_inventory_v12%rowtype;
  v_item public.character_item_catalog_v12%rowtype; v_progress public.character_progression_v12%rowtype;
  v_unit integer; v_total integer; v_gold integer;
begin
  if p_quantity is null or p_quantity not between 1 and 99 then raise exception 'Quantidade inválida.'; end if;
  v_shop:=public.bpa_v17_require_shop(p_campaign_id,p_character_id,p_shop_key,null);
  if not v_shop.buys_items then raise exception 'Este comerciante não compra mercadorias.'; end if;
  select * into v_inv from public.character_item_inventory_v12 where id=p_inventory_id and character_id=p_character_id and owner_id=auth.uid() for update;
  if not found or v_inv.is_equipped then raise exception 'Item indisponível para venda ou ainda equipado.'; end if;
  if p_quantity>v_inv.quantity then raise exception 'Quantidade maior que a disponível.'; end if;
  select * into v_item from public.character_item_catalog_v12 where item_key=v_inv.item_key and active=true;
  if not found or v_item.item_type='quest' or v_item.sell_value<=0 then raise exception 'Este item não pode ser vendido.'; end if;
  v_unit:=greatest(1,floor(v_item.sell_value*v_shop.sell_rate)::integer);
  v_total:=v_unit*p_quantity;
  select * into v_progress from public.character_progression_v12 where character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Progressão do personagem não encontrada.'; end if;
  if v_progress.gold+v_total>999999 then raise exception 'A venda ultrapassaria o limite de moedas do personagem. Venda uma quantidade menor.'; end if;
  if v_inv.quantity=p_quantity then delete from public.character_item_inventory_v12 where id=p_inventory_id;
  else update public.character_item_inventory_v12 set quantity=quantity-p_quantity where id=p_inventory_id; end if;
  update public.character_progression_v12 set gold=gold+v_total,updated_at=now() where character_id=p_character_id returning gold into v_gold;
  insert into public.bpa_campaign_exploration_events_v14(campaign_id,actor_id,event_type,map_key,point_key,payload)
  values(p_campaign_id,auth.uid(),'shop_sale_v17',v_shop.map_key,v_shop.npc_key,
    jsonb_build_object('shop_key',p_shop_key,'shop_name',v_shop.name,'item_key',v_item.item_key,'item_name',v_item.name,'quantity',p_quantity,'total',v_total));
  return jsonb_build_object('sold',p_quantity,'item_name',v_item.name,'gold_received',v_total,'gold_remaining',v_gold);
end;
$$;

-- -----------------------------------------------------------------------------
-- 9. Criar equipamentos e consumíveis na forja a partir de receitas.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_forge_craft_v17(
  p_campaign_id uuid,p_character_id uuid,p_shop_key text,p_recipe_key text
)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_shop public.bpa_shops_v17%rowtype; v_recipe public.bpa_forge_recipes_v17%rowtype;
  v_progress public.character_progression_v12%rowtype; v_result public.character_item_catalog_v12%rowtype;
  v_requirement record; v_material public.character_item_inventory_v12%rowtype; v_character_level integer;
begin
  v_shop:=public.bpa_v17_require_shop(p_campaign_id,p_character_id,p_shop_key,'forge');
  select * into v_recipe from public.bpa_forge_recipes_v17 where recipe_key=p_recipe_key and shop_key=p_shop_key and active=true;
  if not found then raise exception 'Receita indisponível nesta forja.'; end if;
  select level into v_character_level from public.characters where id=p_character_id;
  if v_character_level<v_recipe.min_level then raise exception 'Esta receita requer nível %.',v_recipe.min_level; end if;
  select * into v_result from public.character_item_catalog_v12 where item_key=v_recipe.result_item_key and active=true;
  if not found then raise exception 'O item produzido pela receita não está disponível.'; end if;
  select * into v_progress from public.character_progression_v12 where character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Progressão do personagem não encontrada.'; end if;
  if v_progress.gold<v_recipe.gold_cost then raise exception 'Moedas insuficientes. A receita custa % moedas.',v_recipe.gold_cost; end if;
  if v_result.class_key is not null and v_result.class_key<>(select class_key from public.characters where id=p_character_id) then
    raise exception 'O resultado desta receita não é compatível com a classe do personagem.';
  end if;
  if v_result.slot_key is not null and exists(select 1 from public.character_item_inventory_v12 where character_id=p_character_id and item_key=v_result.item_key) then
    raise exception 'O personagem já possui este equipamento.';
  end if;
  for v_requirement in select key,item_value::integer as qty from jsonb_each_text(v_recipe.required_materials) as req(key,item_value) loop
    select * into v_material from public.character_item_inventory_v12 where character_id=p_character_id and owner_id=auth.uid() and item_key=v_requirement.key for update;
    if not found or v_material.quantity<v_requirement.qty then raise exception 'Materiais insuficientes: % (necessário: %).',v_requirement.key,v_requirement.qty; end if;
  end loop;
  for v_requirement in select key,item_value::integer as qty from jsonb_each_text(v_recipe.required_materials) as req(key,item_value) loop
    select * into v_material from public.character_item_inventory_v12 where character_id=p_character_id and owner_id=auth.uid() and item_key=v_requirement.key for update;
    if v_material.quantity=v_requirement.qty then delete from public.character_item_inventory_v12 where id=v_material.id;
    else update public.character_item_inventory_v12 set quantity=quantity-v_requirement.qty where id=v_material.id; end if;
  end loop;
  update public.character_progression_v12 set gold=gold-v_recipe.gold_cost,updated_at=now() where character_id=p_character_id;
  insert into public.character_item_inventory_v12(character_id,owner_id,item_key,slot_key,quantity,is_equipped,upgrade_level)
  values(p_character_id,auth.uid(),v_result.item_key,v_result.slot_key,v_recipe.result_quantity,false,0)
  on conflict(character_id,item_key) do update set quantity=public.character_item_inventory_v12.quantity+excluded.quantity;
  insert into public.bpa_campaign_exploration_events_v14(campaign_id,actor_id,event_type,map_key,point_key,payload)
  values(p_campaign_id,auth.uid(),'forge_craft_v17',v_shop.map_key,v_shop.npc_key,
    jsonb_build_object('shop_key',p_shop_key,'recipe_key',p_recipe_key,'recipe_name',v_recipe.name,'result_item',v_result.name,'quantity',v_recipe.result_quantity));
  return jsonb_build_object('recipe_key',p_recipe_key,'item_name',v_result.name,'quantity',v_recipe.result_quantity,'gold_spent',v_recipe.gold_cost);
end;
$$;

-- -----------------------------------------------------------------------------
-- 10. Aprimoramento progressivo de um item equipado (+1 a +5).
--     Cada nível melhora ataque, defesa ou atributo conforme o tipo do item.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_upgrade_equipment_v17(
  p_campaign_id uuid,p_character_id uuid,p_shop_key text,p_inventory_id uuid
)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_shop public.bpa_shops_v17%rowtype; v_inv public.character_item_inventory_v12%rowtype;
  v_item public.character_item_catalog_v12%rowtype; v_progress public.character_progression_v12%rowtype;
  v_next smallint; v_gold_cost integer; v_materials jsonb; v_requirement record;
  v_material public.character_item_inventory_v12%rowtype;
begin
  v_shop:=public.bpa_v17_require_shop(p_campaign_id,p_character_id,p_shop_key,'forge');
  select * into v_inv from public.character_item_inventory_v12 where id=p_inventory_id and character_id=p_character_id and owner_id=auth.uid() for update;
  if not found or not v_inv.is_equipped or v_inv.slot_key is null then raise exception 'Equipe o item antes de aprimorá-lo na forja.'; end if;
  if v_inv.upgrade_level>=5 then raise exception 'Este equipamento já alcançou o aprimoramento máximo (+5).'; end if;
  select * into v_item from public.character_item_catalog_v12 where item_key=v_inv.item_key and active=true;
  if not found then raise exception 'Equipamento não encontrado no catálogo.'; end if;
  v_next:=v_inv.upgrade_level+1;
  v_gold_cost:=case v_next when 1 then 65 when 2 then 125 when 3 then 220 when 4 then 360 else 560 end;
  v_materials:=case v_next
    when 1 then '{"material_iron_ingot":2}'::jsonb
    when 2 then '{"material_iron_ingot":3,"material_arcane_crystal":1}'::jsonb
    when 3 then '{"material_iron_ingot":4,"material_arcane_crystal":2}'::jsonb
    when 4 then '{"material_arcane_crystal":3,"material_sun_essence":2}'::jsonb
    else '{"material_arcane_crystal":4,"material_sun_essence":3,"material_void_shard":2}'::jsonb end;
  select * into v_progress from public.character_progression_v12 where character_id=p_character_id and owner_id=auth.uid() for update;
  if not found then raise exception 'Progressão do personagem não encontrada.'; end if;
  if v_progress.gold<v_gold_cost then raise exception 'Moedas insuficientes. O aprimoramento custa % moedas.',v_gold_cost; end if;
  for v_requirement in select key,item_value::integer as qty from jsonb_each_text(v_materials) as req(key,item_value) loop
    select * into v_material from public.character_item_inventory_v12 where character_id=p_character_id and owner_id=auth.uid() and item_key=v_requirement.key for update;
    if not found or v_material.quantity<v_requirement.qty then raise exception 'Materiais insuficientes: % (necessário: %).',v_requirement.key,v_requirement.qty; end if;
  end loop;
  for v_requirement in select key,item_value::integer as qty from jsonb_each_text(v_materials) as req(key,item_value) loop
    select * into v_material from public.character_item_inventory_v12 where character_id=p_character_id and owner_id=auth.uid() and item_key=v_requirement.key for update;
    if v_material.quantity=v_requirement.qty then delete from public.character_item_inventory_v12 where id=v_material.id;
    else update public.character_item_inventory_v12 set quantity=quantity-v_requirement.qty where id=v_material.id; end if;
  end loop;
  update public.character_progression_v12 set gold=gold-v_gold_cost,updated_at=now() where character_id=p_character_id;
  update public.character_item_inventory_v12 set upgrade_level=v_next where id=p_inventory_id;
  insert into public.bpa_campaign_exploration_events_v14(campaign_id,actor_id,event_type,map_key,point_key,payload)
  values(p_campaign_id,auth.uid(),'forge_upgrade_v17',v_shop.map_key,v_shop.npc_key,
    jsonb_build_object('shop_key',p_shop_key,'item_key',v_item.item_key,'item_name',v_item.name,'upgrade_level',v_next,'gold_spent',v_gold_cost));
  return jsonb_build_object('item_name',v_item.name,'upgrade_level',v_next,'gold_spent',v_gold_cost);
end;
$$;

-- -----------------------------------------------------------------------------
-- 11. Permissões: todas as alterações passam pelas RPCs SECURITY DEFINER.
-- -----------------------------------------------------------------------------
revoke all on function public.bpa_v17_require_shop(uuid,uuid,text,text) from public,anon,authenticated;
revoke all on function public.bpa_purchase_from_shop_v17(uuid,uuid,text,text,integer) from public,anon;
revoke all on function public.bpa_sell_to_shop_v17(uuid,uuid,text,uuid,integer) from public,anon;
revoke all on function public.bpa_forge_craft_v17(uuid,uuid,text,text) from public,anon;
revoke all on function public.bpa_upgrade_equipment_v17(uuid,uuid,text,uuid) from public,anon;
grant execute on function public.bpa_purchase_from_shop_v17(uuid,uuid,text,text,integer) to authenticated;
grant execute on function public.bpa_sell_to_shop_v17(uuid,uuid,text,uuid,integer) to authenticated;
grant execute on function public.bpa_forge_craft_v17(uuid,uuid,text,text) to authenticated;
grant execute on function public.bpa_upgrade_equipment_v17(uuid,uuid,text,uuid) to authenticated;

comment on table public.bpa_shops_v17 is 'Estabelecimentos de Aethra vinculados a NPCs e mapas da campanha.';
comment on table public.bpa_shop_stock_v17 is 'Estoque e preços autoritativos por estabelecimento; estoque NULL significa ilimitado.';
comment on table public.bpa_forge_recipes_v17 is 'Receitas de produção da forja, validadas no Supabase.';
comment on function public.bpa_purchase_from_shop_v17(uuid,uuid,text,text,integer) is 'Compra segura de item em comerciante no mapa atual da campanha.';
comment on function public.bpa_sell_to_shop_v17(uuid,uuid,text,uuid,integer) is 'Venda de item não equipado ao comerciante da localização atual.';
comment on function public.bpa_forge_craft_v17(uuid,uuid,text,text) is 'Consome materiais e moedas para criar um item por receita da forja.';
comment on function public.bpa_upgrade_equipment_v17(uuid,uuid,text,uuid) is 'Aprimora equipamento equipado em até cinco níveis, consumindo materiais e moedas.';
