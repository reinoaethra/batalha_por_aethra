-- BATALHA POR AETHRA · Migração incremental v2.3.0
-- Itens por raridade e nível, prólogo narrativo e aprovação automática do proponente no mapa.
-- Pré-requisito: banco atualizado até v2.2.0.
-- Execute UMA VEZ no projeto Supabase exclusivo de Batalha por Aethra.
-- Não execute no banco de Reino de Aethra. Preserve config.js no GitHub Pages.

begin;

-- -----------------------------------------------------------------------------
-- 1. Quatro raridades oficiais. Itens antigos 'uncommon' são preservados como
--    comuns para que nenhum inventário ou compra antiga seja invalidado.
-- -----------------------------------------------------------------------------
alter table public.character_item_catalog_v12
  drop constraint if exists character_item_catalog_v12_rarity_check;

update public.character_item_catalog_v12
set rarity='common'
where rarity='uncommon';

alter table public.character_item_catalog_v12
  add constraint character_item_catalog_v12_rarity_check
  check (rarity in ('common','rare','epic','legendary'));

-- -----------------------------------------------------------------------------
-- 2. Novos itens do catálogo. O desbloqueio de cada mercadoria é definido em
--    bpa_shop_stock_v17.min_level e também validado pela RPC de compra existente.
-- -----------------------------------------------------------------------------
insert into public.character_item_catalog_v12
(item_key,name,description,item_type,rarity,slot_key,cost,sell_value,attack_bonus,armor_bonus,attribute_bonus,heal_amount,resource_restore,class_key,starter_quantity,active)
values
('weapon_sabre_aurora','Sabre da Aurora','Lâmina leve com um fio dourado. É valorizada por aventureiros que combinam precisão e disciplina.','weapon','rare','weapon',420,154,4,0,'{"destreza":1}',0,0,null,0,true),
('armor_warden_starlight','Couraça da Vigília','Armadura articulada com placas reforçadas e inscrições protetoras.','armor','rare','armor',465,170,0,4,'{"constituicao":1}',0,0,null,0,true),
('weapon_storm_lance','Lança do Trovão','Uma lança de metal azul que conduz energia durante o impacto.','weapon','epic','weapon',980,360,6,0,'{"forca":1,"destreza":1}',0,0,null,0,true),
('accessory_dragon_eye','Olho do Dragão','Relíquia que pulsa diante de magia antiga e amplia a percepção do portador.','accessory','epic','accessory',1120,410,0,0,'{"inteligencia":2,"sabedoria":2}',0,0,null,0,true),
('material_star_iron','Ferro estelar','Metal raro encontrado em veios profundos. Necessário para receitas avançadas.','material','rare',null,120,42,0,0,'{}',0,0,null,0,true),
('material_dragon_scale','Escama de dragão','Escama resistente que conserva parte da energia da criatura de origem.','material','epic',null,310,110,0,0,'{}',0,0,null,0,true),
('material_ancient_heart','Núcleo ancestral','Fragmento de essência primordial usado nas forjas lendárias.','material','legendary',null,760,270,0,0,'{}',0,0,null,0,true),
('weapon_blade_aethra','Lâmina de Aethra','Relíquia lendária forjada para enfrentar forças que ameaçam os reinos.','weapon','legendary','weapon',2900,1080,8,0,'{"forca":2,"carisma":1}',0,0,null,0,true),
('armor_dawn_aegis','Égide da Aurora','Armadura lendária cuja superfície reluz quando seu portador protege um aliado.','armor','legendary','armor',2750,1010,0,7,'{"constituicao":2}',0,0,null,0,true),
('accessory_heart_aethra','Coração de Aethra','Artefato lendário que ressoa com a energia vital dos antigos reinos.','accessory','legendary','accessory',3100,1140,0,0,'{"sabedoria":2,"constituicao":2,"carisma":1}',0,0,null,0,true),
('potion_phoenix_tears','Lágrimas da Fênix','Elixir extraordinário que restaura ferimentos e parte da energia de classe.','consumable','legendary',null,720,260,0,0,'{}',65,30,null,0,true)
on conflict(item_key) do update set
  name=excluded.name,description=excluded.description,item_type=excluded.item_type,rarity=excluded.rarity,slot_key=excluded.slot_key,
  cost=excluded.cost,sell_value=excluded.sell_value,attack_bonus=excluded.attack_bonus,armor_bonus=excluded.armor_bonus,
  attribute_bonus=excluded.attribute_bonus,heal_amount=excluded.heal_amount,resource_restore=excluded.resource_restore,
  class_key=excluded.class_key,starter_quantity=excluded.starter_quantity,active=true;

-- -----------------------------------------------------------------------------
-- 3. Estoque escalonado por nível e receitas raras/épicas/lendárias.
-- -----------------------------------------------------------------------------
insert into public.bpa_shop_stock_v17(shop_key,item_key,unit_price,stock_quantity,min_level,active) values
('maelis-forge','weapon_sabre_aurora',440,3,5,true),
('maelis-forge','armor_warden_starlight',480,2,5,true),
('maelis-forge','weapon_storm_lance',1020,2,12,true),
('maelis-forge','weapon_blade_aethra',3050,1,25,true),
('maelis-forge','armor_dawn_aegis',2880,1,25,true),
('edrik-relics','accessory_dragon_eye',1160,2,12,true),
('edrik-relics','accessory_heart_aethra',3250,1,25,true),
('ilyra-apothecary','potion_phoenix_tears',760,2,20,true),
('bram-mining','material_star_iron',128,6,8,true),
('bram-mining','material_dragon_scale',330,3,15,true),
('bram-mining','material_ancient_heart',790,1,25,true),
('maelis-forge','material_star_iron',132,5,8,true),
('maelis-forge','material_dragon_scale',345,2,15,true),
('maelis-forge','material_ancient_heart',820,1,25,true)
on conflict(shop_key,item_key) do update set
  unit_price=excluded.unit_price,stock_quantity=excluded.stock_quantity,min_level=excluded.min_level,active=true;

insert into public.bpa_forge_recipes_v17
(recipe_key,shop_key,name,description,result_item_key,result_quantity,gold_cost,required_materials,min_level,sort_order,active)
values
('forge_storm_lance_v23','maelis-forge','Forjar Lança do Trovão','Combina ferro estelar e escamas de dragão para criar uma arma de grande impacto.','weapon_storm_lance',1,260,'{"material_star_iron":3,"material_dragon_scale":1,"material_iron_ingot":2}',12,65,true),
('forge_aethra_blade_v23','maelis-forge','Forjar Lâmina de Aethra','Uma receita lendária que exige um núcleo ancestral e materiais de origem dracônica.','weapon_blade_aethra',1,900,'{"material_star_iron":5,"material_dragon_scale":3,"material_ancient_heart":1,"material_iron_ingot":5}',25,90,true),
('forge_dawn_aegis_v23','maelis-forge','Forjar Égide da Aurora','Placas de proteção lendária consagradas com essência solar e um núcleo ancestral.','armor_dawn_aegis',1,860,'{"material_star_iron":4,"material_dragon_scale":2,"material_ancient_heart":1,"material_sun_essence":3}',25,95,true)
on conflict(recipe_key) do update set
  shop_key=excluded.shop_key,name=excluded.name,description=excluded.description,result_item_key=excluded.result_item_key,
  result_quantity=excluded.result_quantity,gold_cost=excluded.gold_cost,required_materials=excluded.required_materials,
  min_level=excluded.min_level,sort_order=excluded.sort_order,active=true;

-- -----------------------------------------------------------------------------
-- 4. Prólogo do Capítulo I. Novas campanhas começam pela história de Aethra,
--    passam pelo chamado dos heróis e pela viagem até Eldoria, só então chegam
--    ao primeiro ponto de decisão já existente: roadside_wreck.
-- -----------------------------------------------------------------------------
insert into public.bpa_story_nodes_v13
(node_key,chapter_key,title,location,narration,prompt,scene_type,next_node_key,options,sort_order,active)
values
('intro_01_war','chapter_01','A guerra que feriu o céu','Aethra — os cinco reinos',
'Aethra nem sempre foi um mundo dividido pelo medo. Durante eras, os cinco reinos prosperaram sob a proteção de uma antiga divindade, guardiã do equilíbrio entre a vida, a magia e as forças da natureza. Essa paz terminou quando um dragão ancestral despertou e iniciou uma guerra contra os reinos. Exércitos foram derrotados, fortalezas caíram e o céu foi tomado por tempestades de fogo. No confronto final, a divindade foi capturada. Desde então, sua luz enfraquece, e antigas ameaças voltam a despertar nas terras de Aethra.',
'A história de vocês começa muito depois do primeiro grande confronto.',
'scene','intro_02_call','[]'::jsonb,0,true),
('intro_02_call','chapter_01','O chamado dos escolhidos','Os cinco reinos — visões e presságios',
'Quando a esperança parecia perdida, fragmentos da luz da divindade atravessaram os cinco reinos. Cada fragmento encontrou alguém disposto a enfrentar o perigo: guerreiros, protetores, estudiosos da magia, patrulheiros e outros aventureiros. Vocês receberam o mesmo sinal em sonhos diferentes: uma estrela dourada sobre uma estrada cercada por árvores. Ao despertar, cada um encontrou um pequeno símbolo luminoso junto aos seus pertences. O chamado não explicou como libertar a divindade, mas apontou para o primeiro passo: reunir pessoas capazes de agir juntas.',
'Vocês atenderam ao chamado e seguiram as pistas até o ponto de encontro.',
'scene','intro_03_caravan','[]'::jsonb,0,true),
('intro_03_caravan','chapter_01','A viagem até Eldoria','Estrada de Eldoria — carroça mercante',
'Guiados pelo mesmo símbolo, vocês se encontraram em uma pequena hospedaria próxima às rotas comerciais. Um mensageiro entregou a cada um uma mensagem idêntica: uma companhia deveria seguir até Valdora, onde poderia encontrar respostas sobre os sinais que estavam surgindo nos reinos. Sem conhecer ainda as verdadeiras intenções uns dos outros, vocês aceitaram viajar juntos em uma caravana mercante que seguia pela estrada de Eldoria. A jornada foi tranquila até a chuva engrossar e os animais começarem a se agitar. Agora, a carroça à frente diminui a velocidade. Algo bloqueia o caminho.',
'A companhia chegou ao lugar onde a primeira decisão mudará o rumo da aventura.',
'scene','roadside_wreck','[]'::jsonb,0,true)
on conflict(node_key) do update set
  chapter_key=excluded.chapter_key,title=excluded.title,location=excluded.location,narration=excluded.narration,
  prompt=excluded.prompt,scene_type=excluded.scene_type,next_node_key=excluded.next_node_key,
  options=excluded.options,sort_order=excluded.sort_order,active=true;

update public.bpa_story_chapters_v13
set start_node_key='intro_01_war',
    subtitle='A guerra antiga, o chamado dos escolhidos e os primeiros sinais de uma ameaça.',
    active=true
where chapter_key='chapter_01';

-- -----------------------------------------------------------------------------
-- 5. Quem propõe acessar um ponto de interesse já conta como voto "concordo".
--    Isso elimina a janela redundante para o próprio proponente. Os demais
--    integrantes continuam votando normalmente; a aprovação exige maioria.
-- -----------------------------------------------------------------------------
create or replace function public.bpa_v22_create_map_proposal(p_campaign_id uuid,p_map_key text,p_point_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_campaign public.campaigns%rowtype;
  v_exp public.bpa_campaign_exploration_v14%rowtype;
  v_point public.bpa_exploration_points_v14%rowtype;
  v_options jsonb;
  v_id uuid;
  v_member_count integer;
  v_yes integer;
  v_no integer;
  v_status text := 'approval';
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then
    raise exception 'Acesso restrito à companhia.';
  end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.status<>'active' then raise exception 'A sessão está pausada.'; end if;
  select * into v_exp from public.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id;
  if not found or v_exp.active_map_key<>p_map_key then raise exception 'O mapa mudou. Atualize a companhia e tente novamente.'; end if;
  select * into v_point from public.bpa_exploration_points_v14 where point_key=p_point_key and map_key=p_map_key and active=true
    and (is_hidden=false or coalesce(v_exp.state->'discovered_points','[]'::jsonb) @> jsonb_build_array(point_key));
  if not found then raise exception 'Este ponto ainda não está disponível para a companhia.'; end if;
  if exists(select 1 from public.bpa_campaign_map_proposals_v22 where campaign_id=p_campaign_id and status in ('approval','action_vote','action_tie')) then
    raise exception 'Já existe uma proposta de interação em andamento. Aguarde sua conclusão.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('key',keys.action_key,'label',case keys.action_key
    when 'observar' then 'Observar' when 'examinar' then 'Examinar' when 'procurar' then 'Procurar' when 'interagir' then 'Interagir'
    else initcap(replace(keys.action_key,'_',' ')) end)
    order by case keys.action_key when 'observar' then 1 when 'examinar' then 2 when 'procurar' then 3 else 4 end),'[]'::jsonb)
    into v_options from jsonb_object_keys(coalesce(v_point.checks,'{}'::jsonb)) as keys(action_key);
  if jsonb_array_length(v_options)=0 then raise exception 'Este ponto não possui ações de exploração cadastradas.'; end if;
  select count(*)::integer into v_member_count from public.campaign_members where campaign_id=p_campaign_id;
  if v_member_count<1 then raise exception 'A companhia não possui integrantes ativos.'; end if;
  insert into public.bpa_campaign_map_proposals_v22(campaign_id,map_key,point_key,point_title,proposer_id,action_options)
  values(p_campaign_id,p_map_key,p_point_key,v_point.title,auth.uid(),v_options) returning id into v_id;
  insert into public.bpa_campaign_map_votes_v22(proposal_id,campaign_id,user_id,vote_kind,vote_value)
  values(v_id,p_campaign_id,auth.uid(),'approval','approve')
  on conflict(proposal_id,user_id,vote_kind) do update set vote_value=excluded.vote_value,created_at=now();
  select count(*)::integer into v_yes from public.bpa_campaign_map_votes_v22 where proposal_id=v_id and vote_kind='approval' and vote_value='approve';
  select count(*)::integer into v_no from public.bpa_campaign_map_votes_v22 where proposal_id=v_id and vote_kind='approval' and vote_value='deny';
  if v_yes>v_member_count/2 then
    v_status:='action_vote';
    update public.bpa_campaign_map_proposals_v22 set status=v_status,updated_at=now() where id=v_id;
  elsif v_no>v_member_count/2 then
    v_status:='rejected';
    update public.bpa_campaign_map_proposals_v22 set status=v_status,result_json=jsonb_build_object('message','A companhia decidiu não acessar este ponto.'),updated_at=now() where id=v_id;
  end if;
  update public.campaigns set revision=revision+1,updated_at=now() where id=p_campaign_id;
  return jsonb_build_object('id',v_id,'status',v_status,'point_title',v_point.title,'action_options',v_options,
    'approval_counts',jsonb_build_object('approve',v_yes,'deny',v_no),'my_approval','approve');
end; $$;

revoke all on function public.bpa_v22_create_map_proposal(uuid,text,text) from public,anon;
grant execute on function public.bpa_v22_create_map_proposal(uuid,text,text) to authenticated;

comment on table public.character_item_catalog_v12 is 'Catálogo de itens de Batalha por Aethra com raridades comum, rara, épica e lendária.';
comment on function public.bpa_v22_create_map_proposal(uuid,text,text) is 'Cria proposta de ponto de interesse e registra automaticamente o voto de aprovação do proponente.';

commit;
