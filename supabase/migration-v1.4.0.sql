-- BATALHA POR AETHRA · Migração incremental v1.4.0
-- Exploração, investigação D20, interações e estado compartilhado.
-- Pré-requisito: banco já atualizado até v1.3.0 (incluindo a migração 1.3.0 corrigida).
-- Execute UMA VEZ no Supabase exclusivo do Batalha por Aethra. Não execute os SQLs do Reino de Aethra.
-- O seed com segredos dos NPCs é fornecido em arquivo separado e NÃO deve ser publicado no GitHub Pages.

create extension if not exists pgcrypto;

create table if not exists public.bpa_exploration_maps_v14 (
  map_key text primary key,
  title text not null,
  category text not null check (category in ('Exploração','Interior','Combate','Masmorra','Cidade')),
  description text not null default '',
  active boolean not null default true
);

create table if not exists public.bpa_exploration_points_v14 (
  point_key text primary key,
  map_key text not null references public.bpa_exploration_maps_v14(map_key) on delete cascade,
  title text not null,
  kind text not null default 'interesse',
  icon text not null default '⌕',
  x_pct numeric(5,2) not null check (x_pct between 0 and 100),
  y_pct numeric(5,2) not null check (y_pct between 0 and 100),
  public_hint text not null default '',
  is_hidden boolean not null default false,
  checks jsonb not null default '{}'::jsonb check (jsonb_typeof(checks)='object'),
  flag_key text,
  mission_key text,
  mission_progress_delta integer not null default 0,
  sort_order integer not null default 100,
  active boolean not null default true
);

create table if not exists public.bpa_campaign_exploration_v14 (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  active_map_key text not null references public.bpa_exploration_maps_v14(map_key),
  state jsonb not null default '{"discovered_points":[],"npc_talked":[],"flags":{}}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.bpa_campaign_exploration_events_v14 (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  map_key text not null,
  point_key text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists bpa_exploration_events_campaign_recent_v14
  on public.bpa_campaign_exploration_events_v14(campaign_id, created_at desc);

-- Private NPC notes are intentionally separated from all player-readable campaign state.
create table if not exists public.bpa_npc_private_v14 (
  npc_key text primary key,
  display_name text not null,
  map_key text not null references public.bpa_exploration_maps_v14(map_key),
  personality text not null default '',
  voice text not null default '',
  goal text not null default '',
  secret text not null default '',
  trust_guide text not null default '',
  active boolean not null default true
);

alter table public.bpa_exploration_maps_v14 enable row level security;
alter table public.bpa_exploration_points_v14 enable row level security;
alter table public.bpa_campaign_exploration_v14 enable row level security;
alter table public.bpa_campaign_exploration_events_v14 enable row level security;
alter table public.bpa_npc_private_v14 enable row level security;

drop policy if exists bpa_exploration_campaign_read_v14 on public.bpa_campaign_exploration_v14;
create policy bpa_exploration_campaign_read_v14 on public.bpa_campaign_exploration_v14
  for select to authenticated using (public.is_campaign_member(campaign_id));
drop policy if exists bpa_exploration_events_read_v14 on public.bpa_campaign_exploration_events_v14;
create policy bpa_exploration_events_read_v14 on public.bpa_campaign_exploration_events_v14
  for select to authenticated using (public.is_campaign_member(campaign_id));

revoke all on public.bpa_exploration_maps_v14, public.bpa_exploration_points_v14,
  public.bpa_campaign_exploration_v14, public.bpa_campaign_exploration_events_v14,
  public.bpa_npc_private_v14 from public, anon, authenticated;
grant select on public.bpa_campaign_exploration_v14, public.bpa_campaign_exploration_events_v14 to authenticated;

-- Sincroniza atualizações de mapa e registros de exploração entre os participantes.
do $$
begin
  begin alter publication supabase_realtime add table public.bpa_campaign_exploration_v14;
  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.bpa_campaign_exploration_events_v14;
  exception when duplicate_object then null; end;
exception when undefined_object then
  raise notice 'Publicação supabase_realtime não encontrada; habilite as duas tabelas pelo painel Realtime do Supabase.';
end $$;

insert into public.bpa_exploration_maps_v14(map_key,title,category,description,active) values
('acampamento-dos-saqueadores','Acampamento dos Saqueadores','Exploração','Uma clareira irregular interrompe a floresta. Tendas improvisadas cercam uma fogueira apagada; carroças desmontadas, barris, caixas e estacas ocupam as bordas. A vegetação densa limita a visibilidade e deixa poucas rotas de entrada. O centro permanece relativamente livre, enquanto tendas e depósito oferecem cobertura, esconderijos e possíveis pistas sobre os ataques na estrada.',true),
('bosque-das-vozes','Bosque das Vozes','Exploração','Um trecho antigo da floresta, marcado por árvores enormes, raízes expostas, pedras cobertas de musgo e um riacho raso. Uma trilha sinuosa liga pequenas clareiras. O som da água e do vento dificulta distinguir passos e vozes. As raízes formam obstáculos naturais, mas também escondem passagens discretas e sinais de que alguém atravessa a mata com frequência.',true),
('estrada-de-eldoria','Estrada de Eldoria','Exploração','Uma estrada antiga atravessa uma floresta úmida. Uma carroça mercante tombou junto ao caminho; caixas ficaram espalhadas e marcas de arrasto cortam a lama. Ao norte, trilhas desaparecem entre árvores fechadas; a leste, uma elevação rochosa oferece visão do caminho. A chuva recente torna o terreno escorregadio e apaga parte dos rastros. A estrada permite investigar o ataque, procurar sobreviventes e seguir sinais em direção às colinas.',true),
('forja-de-valdora','Forja de Valdora','Interior','A oficina de Maelis reúne fornalha, bigorna, bancada de ferramentas, prateleiras de armas, barris de água e carvão. A área central permite circular ao redor da bigorna; o calor da fornalha torna o canto de trabalho intenso e iluminado. Ferramentas, ligas metálicas e peças em reparo revelam os serviços realizados e podem indicar materiais necessários para melhorias.',true),
('mina-de-ferro-sombrio','Mina de Ferro Sombrio','Masmorra','Túneis escavados atravessam a rocha e se abrem em câmaras sustentadas por pilares de madeira. Trilhos e carrinhos facilitam o transporte de minério, enquanto poças e depósitos minerais tornam o piso irregular. A galeria principal é larga, mas passagens laterais estreitas podem esconder veios raros e áreas instáveis. O eco dos golpes e desabamentos torna difícil localizar a origem de ruídos.',true),
('portao-de-valdora','Portão de Valdora','Exploração','A entrada fortificada de Valdora é formada por muralhas de pedra, torres de guarda e um portão de madeira reforçado. A estrada de pedra conduz ao posto de inspeção, onde carroças de mercadores aguardam autorização. Próximo ao portão há abrigos de carroça, pequenas bancas e pontos de observação usados pelos guardas para controlar quem entra e sai da cidade.',true),
('praca-do-mercado-de-valdora','Praça do Mercado de Valdora','Cidade','A praça central de Valdora é movimentada por barracas com toldos, carrinhos, cestos e fachadas de lojas. Uma fonte e um poço ocupam a área central, enquanto ruas conectam a praça aos bairros. Comerciantes, guardas e viajantes formam uma rede de rumores e contatos. As bancas oferecem suprimentos e notícias, mas conversas discretas exigem atenção ao movimento ao redor.',true),
('ruinas-da-torre-partida','Ruínas da Torre Partida','Exploração','As ruínas de uma antiga torre de vigia se espalham sobre fundações de pedra. Salas sem teto cercam um pátio central; uma escadaria quebrada, colunas caídas e entulho indicam o colapso parcial. A vegetação tomou as frestas e alguns corredores parecem terminar em paredes de pedra. Uma passagem estreita pode conduzir a níveis inferiores.',true),
('santuario-submerso','Santuário Submerso','Masmorra','Um templo antigo parcialmente inundado ocupa uma câmara subterrânea. Plataformas de pedra, canais de água, pilares e mosaicos gastos conduzem até um altar central. Pontes estreitas ligam áreas secas, enquanto trechos de água profunda impedem a passagem. Duas salas laterais guardam vestígios de rituais e inscrições antigas que podem revelar a função do santuário.',true),
('taverna-javali-dourado','Taverna Javali Dourado','Interior','O interior da taverna reúne salão de refeições, balcão, lareira, escada, cozinha parcial e porta dos fundos. Mesas e bancos ocupam o centro, deixando corredores entre áreas de circulação. O balcão organiza o atendimento e oferece visão do salão, enquanto cozinha e depósito guardam suprimentos. A estalagem funciona como ponto de descanso, encontro e circulação de rumores.',true)
on conflict(map_key) do update set title=excluded.title,category=excluded.category,description=excluded.description,active=true;

insert into public.bpa_exploration_points_v14(point_key,map_key,title,kind,icon,x_pct,y_pct,public_hint,is_hidden,checks,flag_key,mission_key,mission_progress_delta,sort_order,active) values
('fogueira-acampamento','acampamento-dos-saqueadores','Fogueira apagada','interesse','♨',47,39,'Cinzas recentes e restos de uma refeição.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"As cinzas ainda guardam calor e indicam que o acampamento foi usado há pouco.","failure_text":"O vento espalhou as cinzas e apagou os sinais mais leves."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"As cinzas ainda guardam calor e indicam que o acampamento foi usado há pouco.","failure_text":"O vento espalhou as cinzas e apagou os sinais mais leves."},"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Entre as cinzas há um fragmento de papel com uma marca de pagamento.","failure_text":"O vento espalhou as cinzas e apagou os sinais mais leves."}}'::jsonb,'point_fogueira_acampamento_examined',null,0,1,true),
('tendas-acampamento','acampamento-dos-saqueadores','Tendas dos saqueadores','interesse','⌂',25,17,'Abrigos improvisados com pertences espalhados.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"Você encontra sinais de que os saqueadores partiram às pressas.","failure_text":"Os pertences foram revirados e pouco pode ser identificado."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Você encontra sinais de que os saqueadores partiram às pressas.","failure_text":"Os pertences foram revirados e pouco pode ser identificado."},"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Um mapa tosco mostra a rota usada pelos vigias.","failure_text":"Os pertences foram revirados e pouco pode ser identificado."},"interagir":{"dc":null,"success_text":"Tendas dos saqueadores: Abrigos improvisados com pertences espalhados. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_tendas_acampamento_examined',null,0,2,true),
('deposito-acampamento','acampamento-dos-saqueadores','Depósito de caixas','objetivo','▣',82,72,'Caixas, sacos e mercadorias reunidas no limite da clareira.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"As caixas contêm mercadorias retiradas de carroças atacadas.","failure_text":"Há caixas vazias e marcas confusas pelo chão."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"As caixas contêm mercadorias retiradas de carroças atacadas.","failure_text":"Há caixas vazias e marcas confusas pelo chão."},"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Uma caixa tem o selo de um comerciante de Valdora.","failure_text":"Há caixas vazias e marcas confusas pelo chão."}}'::jsonb,'point_deposito_acampamento_examined','recover_wagon_goods',1,3,true),
('riacho-bosque','bosque-das-vozes','Riacho raso','interesse','≈',54,50,'Água clara passa entre pedras e raízes.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"Você encontra pegadas recentes na margem oposta.","failure_text":"A água apaga a maior parte dos rastros."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Você encontra pegadas recentes na margem oposta.","failure_text":"A água apaga a maior parte dos rastros."},"interagir":{"dc":null,"success_text":"Riacho raso: Água clara passa entre pedras e raízes. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_riacho_bosque_examined',null,0,4,true),
('clareira-bosque','bosque-das-vozes','Clareira silenciosa','interesse','✧',23,62,'Um espaço aberto cercado por árvores antigas.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"Você percebe que a vegetação foi afastada por alguém que conhece a mata.","failure_text":"O vento e os sons da floresta confundem sua observação."},"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Uma pequena fogueira apagada indica que alguém descansou aqui.","failure_text":"O vento e os sons da floresta confundem sua observação."}}'::jsonb,'point_clareira_bosque_examined',null,0,5,true),
('pedras-musgo','bosque-das-vozes','Pedras cobertas de musgo','pista','◇',82,26,'Marcas quase apagadas aparecem na superfície.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"As marcas nas pedras parecem formar um sinal de orientação antigo.","failure_text":"O musgo cobre quase todos os sulcos."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"As marcas nas pedras parecem formar um sinal de orientação antigo.","failure_text":"O musgo cobre quase todos os sulcos."},"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Um símbolo aponta para uma passagem entre raízes.","failure_text":"O musgo cobre quase todos os sulcos."}}'::jsonb,'point_pedras_musgo_examined',null,0,6,true),
('carroca-tombada','estrada-de-eldoria','Carroça tombada','interesse','🛒',42,58,'Madeira partida, caixas abertas e marcas de arrasto.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"A madeira partida e os sulcos mostram que a carroça foi arrastada alguns metros antes de tombar.","failure_text":"A chuva e os destroços dificultam distinguir os sinais."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"A madeira partida e os sulcos mostram que a carroça foi arrastada alguns metros antes de tombar.","failure_text":"A chuva e os destroços dificultam distinguir os sinais."},"procurar":{"skill_key":"investigacao","dc":12,"success_text":"O manifesto molhado está preso sob o banco do condutor.","failure_text":"A chuva e os destroços dificultam distinguir os sinais."},"interagir":{"dc":null,"success_text":"Carroça tombada: Madeira partida, caixas abertas e marcas de arrasto. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_carroca_tombada_examined','recover_wagon_goods',1,7,true),
('trilha-norte','estrada-de-eldoria','Trilha entre as árvores','entrada','↗',74,23,'Uma passagem estreita segue para a mata e para as colinas.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"Você identifica pegadas recentes seguindo para as colinas.","failure_text":"A trilha se mistura com marcas antigas e raízes."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Você identifica pegadas recentes seguindo para as colinas.","failure_text":"A trilha se mistura com marcas antigas e raízes."},"interagir":{"dc":null,"success_text":"Trilha entre as árvores: Uma passagem estreita segue para a mata e para as colinas. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_trilha_norte_examined',null,0,8,true),
('marcas-lama','estrada-de-eldoria','Pegadas na lama','pista','⌕',56,69,'Marcas recentes se cruzam perto da carroça.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"As pegadas pertencem a mais de um tipo de criatura e seguem na direção das colinas.","failure_text":"A lama já está deformada pela chuva."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"As pegadas pertencem a mais de um tipo de criatura e seguem na direção das colinas.","failure_text":"A lama já está deformada pela chuva."},"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Um pedaço de tecido escuro ficou preso num espinho.","failure_text":"A lama já está deformada pela chuva."}}'::jsonb,'point_marcas_lama_examined','trace_missing_traders',1,9,true),
('fornalha-forja','forja-de-valdora','Fornalha','interesse','♨',12,18,'O fogo mantém o metal aquecido.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"O fogo está regulado para trabalhar um metal mais resistente que ferro comum.","failure_text":"O calor e a fumaça impedem uma análise cuidadosa."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"O fogo está regulado para trabalhar um metal mais resistente que ferro comum.","failure_text":"O calor e a fumaça impedem uma análise cuidadosa."},"interagir":{"dc":null,"success_text":"Fornalha: O fogo mantém o metal aquecido. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_fornalha_forja_examined',null,0,10,true),
('bigorna-forja','forja-de-valdora','Bigorna de trabalho','npc','⚒',45,54,'A superfície traz marcas de uso e reparos antigos.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"Você nota marcas gravadas sob a camada de fuligem.","failure_text":"As marcas estão gastas e difíceis de distinguir."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Você nota marcas gravadas sob a camada de fuligem.","failure_text":"As marcas estão gastas e difíceis de distinguir."},"interagir":{"dc":null,"success_text":"Bigorna de trabalho: A superfície traz marcas de uso e reparos antigos. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_bigorna_forja_examined',null,0,11,true),
('prateleiras-forja','forja-de-valdora','Prateleiras de armas','objetivo','⚔',81,34,'Equipamentos aguardam manutenção ou retirada.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"As peças estão organizadas por tipo de reparo e qualidade.","failure_text":"O inventário da oficina não está atualizado."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"As peças estão organizadas por tipo de reparo e qualidade.","failure_text":"O inventário da oficina não está atualizado."},"interagir":{"dc":null,"success_text":"Prateleiras de armas: Equipamentos aguardam manutenção ou retirada. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_prateleiras_forja_examined',null,0,12,true),
('trilhos-mina','mina-de-ferro-sombrio','Trilhos e carrinho','interesse','⚒',26,53,'O carrinho está parado sobre trilhos enferrujados.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"Os trilhos mostram que um carrinho pesado passou recentemente.","failure_text":"A poeira e a água confundem a direção."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Os trilhos mostram que um carrinho pesado passou recentemente.","failure_text":"A poeira e a água confundem a direção."},"interagir":{"dc":null,"success_text":"Trilhos e carrinho: O carrinho está parado sobre trilhos enferrujados. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_trilhos_mina_examined',null,0,13,true),
('camara-mina','mina-de-ferro-sombrio','Câmara principal','objetivo','▣',55,40,'A galeria se alarga junto aos pilares de sustentação.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"Você percebe que um dos pilares está cedendo e precisa ser evitado.","failure_text":"O eco impede localizar a origem do ruído."},"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Há marcas recentes de mineração em uma parede lateral.","failure_text":"O eco impede localizar a origem do ruído."}}'::jsonb,'point_camara_mina_examined',null,0,14,true),
('poça-mina','mina-de-ferro-sombrio','Poça na galeria','perigo','≈',84,76,'A água cobre parte do piso e reflete uma luz azulada.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"A água é rasa, mas há uma corrente que segue por baixo da rocha.","failure_text":"O reflexo impede ver o fundo."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"A água é rasa, mas há uma corrente que segue por baixo da rocha.","failure_text":"O reflexo impede ver o fundo."}}'::jsonb,'point_poça_mina_examined',null,0,15,true),
('portao-principal','portao-de-valdora','Portão principal','entrada','⇧',50,21,'A passagem entre as muralhas é vigiada.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"A estrutura está firme, mas há marcas recentes de reparo.","failure_text":"O movimento de carroças atrapalha a observação."},"interagir":{"dc":null,"success_text":"Portão principal: A passagem entre as muralhas é vigiada. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_portao_principal_examined',null,0,16,true),
('posto-guarda','portao-de-valdora','Posto de inspeção','npc','⚑',45,56,'Guardas verificam documentos e cargas.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"Você observa posto de inspeção e percebe detalhes úteis para a companhia.","failure_text":"Sua análise de posto de inspeção não encontra sinais conclusivos."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Você observa posto de inspeção e percebe detalhes úteis para a companhia.","failure_text":"Sua análise de posto de inspeção não encontra sinais conclusivos."},"interagir":{"dc":null,"success_text":"Posto de inspeção: Guardas verificam documentos e cargas. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_posto_guarda_examined',null,0,17,true),
('carrocas-portao','portao-de-valdora','Carroças de mercadores','interesse','🛒',80,73,'Mercadorias aguardam inspeção.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"Uma das carroças transporta caixas semelhantes às encontradas na estrada.","failure_text":"As cargas estão cobertas e não é possível confirmar a origem."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Uma das carroças transporta caixas semelhantes às encontradas na estrada.","failure_text":"As cargas estão cobertas e não é possível confirmar a origem."},"interagir":{"dc":null,"success_text":"Carroças de mercadores: Mercadorias aguardam inspeção. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_carrocas_portao_examined',null,0,18,true),
('fonte-praca','praca-do-mercado-de-valdora','Fonte central','interesse','♧',49,50,'Moradores se reúnem ao redor da água.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"Você percebe uma conversa interrompida quando o símbolo da torre é mencionado.","failure_text":"O burburinho da praça encobre as palavras."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Você percebe uma conversa interrompida quando o símbolo da torre é mencionado.","failure_text":"O burburinho da praça encobre as palavras."},"interagir":{"dc":null,"success_text":"Fonte central: Moradores se reúnem ao redor da água. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_fonte_praca_examined',null,0,19,true),
('bancas-praca','praca-do-mercado-de-valdora','Bancas do mercado','npc','▤',21,30,'Mercadores expõem alimentos, ferramentas e mercadorias.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"Alguns comerciantes relatam atrasos e cargas desaparecidas.","failure_text":"Os vendedores estão ocupados e não oferecem detalhes."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Alguns comerciantes relatam atrasos e cargas desaparecidas.","failure_text":"Os vendedores estão ocupados e não oferecem detalhes."},"interagir":{"dc":null,"success_text":"Bancas do mercado: Mercadores expõem alimentos, ferramentas e mercadorias. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_bancas_praca_examined',null,0,20,true),
('rua-norte-praca','praca-do-mercado-de-valdora','Rua da sede da guarda','entrada','↗',77,15,'Uma rua segue para os edifícios administrativos.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"Você reconhece o caminho para a sede da guarda.","failure_text":"O fluxo de pessoas confunde a direção."},"interagir":{"dc":null,"success_text":"Rua da sede da guarda: Uma rua segue para os edifícios administrativos. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_rua_norte_praca_examined',null,0,21,true),
('patio-ruinas','ruinas-da-torre-partida','Pátio central','interesse','◇',49,49,'O pátio está tomado por pedras e vegetação.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"As pedras mostram marcas de arrasto que conduzem à parte norte das ruínas.","failure_text":"O entulho encobre os sinais no chão."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"As pedras mostram marcas de arrasto que conduzem à parte norte das ruínas.","failure_text":"O entulho encobre os sinais no chão."},"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Uma peça de metal com o emblema da torre está entre as pedras.","failure_text":"O entulho encobre os sinais no chão."}}'::jsonb,'point_patio_ruinas_examined',null,0,22,true),
('escada-ruinas','ruinas-da-torre-partida','Escadaria quebrada','perigo','⇧',72,23,'Degraus partidos sobem até uma seção desabada.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"Você identifica os degraus que ainda suportam peso.","failure_text":"A estrutura range e não parece segura para subir."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Você identifica os degraus que ainda suportam peso.","failure_text":"A estrutura range e não parece segura para subir."},"interagir":{"dc":null,"success_text":"Escadaria quebrada: Degraus partidos sobem até uma seção desabada. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_escada_ruinas_examined',null,0,23,true),
('sala-leste-ruinas','ruinas-da-torre-partida','Sala lateral','interesse','⌂',80,55,'Uma sala sem teto conserva fragmentos de mobiliário.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"Há restos de um antigo posto de vigia.","failure_text":"A vegetação e os escombros escondem o que havia no local."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Há restos de um antigo posto de vigia.","failure_text":"A vegetação e os escombros escondem o que havia no local."},"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Um documento parcialmente preservado cita uma câmara inferior.","failure_text":"A vegetação e os escombros escondem o que havia no local."}}'::jsonb,'point_sala_leste_ruinas_examined',null,0,24,true),
('altar-santuario','santuario-submerso','Altar central','objetivo','✦',51,49,'O altar domina a câmara principal.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"O altar apresenta marcas de uso ritual e sinais de que foi protegido por muito tempo.","failure_text":"A água e os mosaicos gastos dificultam a leitura."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"O altar apresenta marcas de uso ritual e sinais de que foi protegido por muito tempo.","failure_text":"A água e os mosaicos gastos dificultam a leitura."},"interagir":{"dc":null,"success_text":"Altar central: O altar domina a câmara principal. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_altar_santuario_examined',null,0,25,true),
('ponte-santuario','santuario-submerso','Ponte de pedra','entrada','⇢',51,79,'Uma ponte estreita liga a plataforma de entrada.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"A ponte é estreita, mas permite atravessar com cuidado.","failure_text":"Algumas pedras estão soltas e a passagem exige cautela."},"interagir":{"dc":null,"success_text":"Ponte de pedra: Uma ponte estreita liga a plataforma de entrada. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_ponte_santuario_examined',null,0,26,true),
('mosaico-santuario','santuario-submerso','Mosaico antigo','pista','▦',19,36,'As pedras formam símbolos parcialmente gastos.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"Você reconhece um padrão que se repete nas inscrições do altar.","failure_text":"As peças estão gastas e faltam partes do desenho."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Você reconhece um padrão que se repete nas inscrições do altar.","failure_text":"As peças estão gastas e faltam partes do desenho."},"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Um fragmento do mosaico indica uma sequência de símbolos.","failure_text":"As peças estão gastas e faltam partes do desenho."}}'::jsonb,'point_mosaico_santuario_examined',null,0,27,true),
('balcao-taverna','taverna-javali-dourado','Balcão da taverna','npc','▰',55,18,'O atendimento e as conversas passam pelo balcão.',false,'{"observar":{"skill_key":"percepcao","dc":10,"success_text":"Serena atende os viajantes e mantém atenção às conversas do salão.","failure_text":"O movimento do salão impede perceber conversas específicas."},"interagir":{"dc":null,"success_text":"Balcão da taverna: O atendimento e as conversas passam pelo balcão. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_balcao_taverna_examined',null,0,28,true),
('lareira-taverna','taverna-javali-dourado','Lareira','interesse','♨',12,23,'O fogo aquece o salão e ilumina as mesas próximas.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"Há marcas de fuligem recentes acima da pedra lateral.","failure_text":"O calor e a fumaça não deixam observar os detalhes."},"examinar":{"skill_key":"investigacao","dc":11,"success_text":"Há marcas de fuligem recentes acima da pedra lateral.","failure_text":"O calor e a fumaça não deixam observar os detalhes."}}'::jsonb,'point_lareira_taverna_examined',null,0,29,true),
('porta-fundos-taverna','taverna-javali-dourado','Porta dos fundos','entrada','⇢',94,55,'Uma saída discreta dá acesso ao pátio.',false,'{"observar":{"skill_key":"percepcao","dc":9,"success_text":"A porta leva a um pátio estreito e permite sair sem atravessar o salão.","failure_text":"A fechadura está emperrada e não cede facilmente."},"interagir":{"dc":null,"success_text":"Porta dos fundos: Uma saída discreta dá acesso ao pátio. A companhia pode continuar a interação a partir dessa descoberta.","failure_text":""}}'::jsonb,'point_porta_fundos_taverna_examined',null,0,30,true),
('segredo-carroca','estrada-de-eldoria','Bolsa escondida entre as rochas','tesouro','✦',66,72,'Ponto ainda não identificado.',true,'{"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Uma bolsa com o selo de um dos comerciantes foi encontrada. Ela contém uma nota que liga a carga desaparecida à torre.","failure_text":"Você procura com cuidado, mas não encontra nada conclusivo neste trecho. Tente observar o local por outro ângulo depois de uma nova descoberta."},"observar":{"skill_key":"percepcao","dc":10,"success_text":"Uma bolsa com o selo de um dos comerciantes foi encontrada. Ela contém uma nota que liga a carga desaparecida à torre.","failure_text":"O ponto recém-descoberto ainda exige uma análise mais cuidadosa."},"examinar":{"skill_key":"investigacao","dc":12,"success_text":"Uma bolsa com o selo de um dos comerciantes foi encontrada. Ela contém uma nota que liga a carga desaparecida à torre.","failure_text":"Os detalhes não se encaixam; será necessário tentar outra abordagem."},"interagir":{"dc":null,"success_text":"Uma bolsa com o selo de um dos comerciantes foi encontrada. Ela contém uma nota que liga a carga desaparecida à torre.","failure_text":""}}'::jsonb,'cargo_pouch_found','recover_wagon_goods',1,31,true),
('registro-saqueadores','acampamento-dos-saqueadores','Registro dos pagamentos','pista','✦',76,61,'Ponto ainda não identificado.',true,'{"procurar":{"skill_key":"investigacao","dc":13,"success_text":"Um registro revela que os saqueadores recebiam pagamento para vigiar a estrada e recolher objetos com o símbolo da torre.","failure_text":"Você procura com cuidado, mas não encontra nada conclusivo neste trecho. Tente observar o local por outro ângulo depois de uma nova descoberta."},"observar":{"skill_key":"percepcao","dc":11,"success_text":"Um registro revela que os saqueadores recebiam pagamento para vigiar a estrada e recolher objetos com o símbolo da torre.","failure_text":"O ponto recém-descoberto ainda exige uma análise mais cuidadosa."},"examinar":{"skill_key":"investigacao","dc":13,"success_text":"Um registro revela que os saqueadores recebiam pagamento para vigiar a estrada e recolher objetos com o símbolo da torre.","failure_text":"Os detalhes não se encaixam; será necessário tentar outra abordagem."},"interagir":{"dc":null,"success_text":"Um registro revela que os saqueadores recebiam pagamento para vigiar a estrada e recolher objetos com o símbolo da torre.","failure_text":""}}'::jsonb,'raider_payments_found','trace_missing_traders',1,32,true),
('trilha-elfica','bosque-das-vozes','Passagem entre raízes','segredo','✦',89,38,'Ponto ainda não identificado.',true,'{"procurar":{"skill_key":"percepcao","dc":13,"success_text":"Uma passagem discreta atravessa as raízes e permite chegar a uma clareira escondida.","failure_text":"Você procura com cuidado, mas não encontra nada conclusivo neste trecho. Tente observar o local por outro ângulo depois de uma nova descoberta."},"observar":{"skill_key":"percepcao","dc":11,"success_text":"Uma passagem discreta atravessa as raízes e permite chegar a uma clareira escondida.","failure_text":"O ponto recém-descoberto ainda exige uma análise mais cuidadosa."},"examinar":{"skill_key":"investigacao","dc":13,"success_text":"Uma passagem discreta atravessa as raízes e permite chegar a uma clareira escondida.","failure_text":"Os detalhes não se encaixam; será necessário tentar outra abordagem."},"interagir":{"dc":null,"success_text":"Uma passagem discreta atravessa as raízes e permite chegar a uma clareira escondida.","failure_text":""}}'::jsonb,'hidden_forest_path_found',null,0,33,true),
('marca-bigorna','forja-de-valdora','Gravação antiga na bigorna','pista','✦',48,58,'Ponto ainda não identificado.',true,'{"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Sob a bigorna há um símbolo correspondente a uma antiga liga metálica. Maelis poderá explicar sua origem quando a confiança for conquistada.","failure_text":"Você procura com cuidado, mas não encontra nada conclusivo neste trecho. Tente observar o local por outro ângulo depois de uma nova descoberta."},"observar":{"skill_key":"percepcao","dc":10,"success_text":"Sob a bigorna há um símbolo correspondente a uma antiga liga metálica. Maelis poderá explicar sua origem quando a confiança for conquistada.","failure_text":"O ponto recém-descoberto ainda exige uma análise mais cuidadosa."},"examinar":{"skill_key":"investigacao","dc":12,"success_text":"Sob a bigorna há um símbolo correspondente a uma antiga liga metálica. Maelis poderá explicar sua origem quando a confiança for conquistada.","failure_text":"Os detalhes não se encaixam; será necessário tentar outra abordagem."},"interagir":{"dc":null,"success_text":"Sob a bigorna há um símbolo correspondente a uma antiga liga metálica. Maelis poderá explicar sua origem quando a confiança for conquistada.","failure_text":""}}'::jsonb,'ancient_forge_mark_found',null,0,34,true),
('veio-raro','mina-de-ferro-sombrio','Veio de minério raro','tesouro','✦',91,23,'Ponto ainda não identificado.',true,'{"procurar":{"skill_key":"natureza","dc":14,"success_text":"Um veio de minério raro está escondido atrás de uma coluna de sustentação.","failure_text":"Você procura com cuidado, mas não encontra nada conclusivo neste trecho. Tente observar o local por outro ângulo depois de uma nova descoberta."},"observar":{"skill_key":"percepcao","dc":12,"success_text":"Um veio de minério raro está escondido atrás de uma coluna de sustentação.","failure_text":"O ponto recém-descoberto ainda exige uma análise mais cuidadosa."},"examinar":{"skill_key":"investigacao","dc":14,"success_text":"Um veio de minério raro está escondido atrás de uma coluna de sustentação.","failure_text":"Os detalhes não se encaixam; será necessário tentar outra abordagem."},"interagir":{"dc":null,"success_text":"Um veio de minério raro está escondido atrás de uma coluna de sustentação.","failure_text":""}}'::jsonb,'rare_ore_found',null,0,35,true),
('registro-patrulha','portao-de-valdora','Anotação de patrulha','documento','✦',18,77,'Ponto ainda não identificado.',true,'{"procurar":{"skill_key":"investigacao","dc":12,"success_text":"Uma anotação menciona uma carroça que entrou vazia e saiu carregada durante a madrugada.","failure_text":"Você procura com cuidado, mas não encontra nada conclusivo neste trecho. Tente observar o local por outro ângulo depois de uma nova descoberta."},"observar":{"skill_key":"percepcao","dc":10,"success_text":"Uma anotação menciona uma carroça que entrou vazia e saiu carregada durante a madrugada.","failure_text":"O ponto recém-descoberto ainda exige uma análise mais cuidadosa."},"examinar":{"skill_key":"investigacao","dc":12,"success_text":"Uma anotação menciona uma carroça que entrou vazia e saiu carregada durante a madrugada.","failure_text":"Os detalhes não se encaixam; será necessário tentar outra abordagem."},"interagir":{"dc":null,"success_text":"Uma anotação menciona uma carroça que entrou vazia e saiu carregada durante a madrugada.","failure_text":""}}'::jsonb,'night_patrol_note_found','trace_missing_traders',1,36,true),
('bilhete-interceptado','praca-do-mercado-de-valdora','Bilhete interceptado','documento','✦',33,80,'Ponto ainda não identificado.',true,'{"procurar":{"skill_key":"percepcao","dc":13,"success_text":"O bilhete contém uma ordem para interceptar mensagens entre Valdora e os postos do norte.","failure_text":"Você procura com cuidado, mas não encontra nada conclusivo neste trecho. Tente observar o local por outro ângulo depois de uma nova descoberta."},"observar":{"skill_key":"percepcao","dc":11,"success_text":"O bilhete contém uma ordem para interceptar mensagens entre Valdora e os postos do norte.","failure_text":"O ponto recém-descoberto ainda exige uma análise mais cuidadosa."},"examinar":{"skill_key":"investigacao","dc":13,"success_text":"O bilhete contém uma ordem para interceptar mensagens entre Valdora e os postos do norte.","failure_text":"Os detalhes não se encaixam; será necessário tentar outra abordagem."},"interagir":{"dc":null,"success_text":"O bilhete contém uma ordem para interceptar mensagens entre Valdora e os postos do norte.","failure_text":""}}'::jsonb,'intercepted_message_found',null,0,37,true),
('passagem-torre','ruinas-da-torre-partida','Passagem subterrânea','segredo','✦',50,78,'Ponto ainda não identificado.',true,'{"procurar":{"skill_key":"investigacao","dc":14,"success_text":"Uma passagem estreita conduz a uma câmara sob a Torre Partida.","failure_text":"Você procura com cuidado, mas não encontra nada conclusivo neste trecho. Tente observar o local por outro ângulo depois de uma nova descoberta."},"observar":{"skill_key":"percepcao","dc":12,"success_text":"Uma passagem estreita conduz a uma câmara sob a Torre Partida.","failure_text":"O ponto recém-descoberto ainda exige uma análise mais cuidadosa."},"examinar":{"skill_key":"investigacao","dc":14,"success_text":"Uma passagem estreita conduz a uma câmara sob a Torre Partida.","failure_text":"Os detalhes não se encaixam; será necessário tentar outra abordagem."},"interagir":{"dc":null,"success_text":"Uma passagem estreita conduz a uma câmara sob a Torre Partida.","failure_text":""}}'::jsonb,'tower_passage_found',null,0,38,true),
('inscricao-selada','santuario-submerso','Inscrição selada','documento','✦',18,24,'Ponto ainda não identificado.',true,'{"procurar":{"skill_key":"arcanismo","dc":15,"success_text":"A inscrição descreve um selo antigo e alerta para não romper sua proteção.","failure_text":"Você procura com cuidado, mas não encontra nada conclusivo neste trecho. Tente observar o local por outro ângulo depois de uma nova descoberta."},"observar":{"skill_key":"percepcao","dc":13,"success_text":"A inscrição descreve um selo antigo e alerta para não romper sua proteção.","failure_text":"O ponto recém-descoberto ainda exige uma análise mais cuidadosa."},"examinar":{"skill_key":"investigacao","dc":15,"success_text":"A inscrição descreve um selo antigo e alerta para não romper sua proteção.","failure_text":"Os detalhes não se encaixam; será necessário tentar outra abordagem."},"interagir":{"dc":null,"success_text":"A inscrição descreve um selo antigo e alerta para não romper sua proteção.","failure_text":""}}'::jsonb,'sealed_inscription_found',null,0,39,true),
('recado-serena','taverna-javali-dourado','Recado escondido','documento','✦',68,76,'Ponto ainda não identificado.',true,'{"procurar":{"skill_key":"percepcao","dc":12,"success_text":"Um recado menciona encontros discretos nas proximidades da velha torre.","failure_text":"Você procura com cuidado, mas não encontra nada conclusivo neste trecho. Tente observar o local por outro ângulo depois de uma nova descoberta."},"observar":{"skill_key":"percepcao","dc":10,"success_text":"Um recado menciona encontros discretos nas proximidades da velha torre.","failure_text":"O ponto recém-descoberto ainda exige uma análise mais cuidadosa."},"examinar":{"skill_key":"investigacao","dc":12,"success_text":"Um recado menciona encontros discretos nas proximidades da velha torre.","failure_text":"Os detalhes não se encaixam; será necessário tentar outra abordagem."},"interagir":{"dc":null,"success_text":"Um recado menciona encontros discretos nas proximidades da velha torre.","failure_text":""}}'::jsonb,'inn_note_found',null,0,40,true)
on conflict(point_key) do update set map_key=excluded.map_key,title=excluded.title,kind=excluded.kind,icon=excluded.icon,x_pct=excluded.x_pct,y_pct=excluded.y_pct,public_hint=excluded.public_hint,is_hidden=excluded.is_hidden,checks=excluded.checks,flag_key=excluded.flag_key,mission_key=excluded.mission_key,mission_progress_delta=excluded.mission_progress_delta,sort_order=excluded.sort_order,active=true;

create or replace function public.bpa_get_exploration_status_v14(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_exp public.bpa_campaign_exploration_v14%rowtype; v_events jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito aos integrantes da companhia.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  if not found then raise exception 'Campanha não encontrada.'; end if;
  if coalesce(v_campaign.game_state->'narrative','null'::jsonb)='null'::jsonb then
    return jsonb_build_object('started',false,'campaign_status',v_campaign.status);
  end if;
  insert into public.bpa_campaign_exploration_v14(campaign_id,active_map_key)
  values(p_campaign_id,'estrada-de-eldoria') on conflict(campaign_id) do nothing;
  select * into v_exp from public.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id;
  select coalesce(jsonb_agg(to_jsonb(e) order by e.created_at desc),'[]'::jsonb) into v_events
  from (select event_type,map_key,point_key,payload,created_at from public.bpa_campaign_exploration_events_v14 where campaign_id=p_campaign_id order by created_at desc limit 8) e;
  return jsonb_build_object('started',true,'campaign_status',v_campaign.status,'active_map_key',v_exp.active_map_key,
    'state',v_exp.state,'events',v_events,'is_host',v_campaign.created_by=auth.uid());
end; $$;

create or replace function public.bpa_set_exploration_map_v14(p_campaign_id uuid,p_map_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_map public.bpa_exploration_maps_v14%rowtype; v_state jsonb;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode mudar o cenário.'; end if;
  if v_campaign.status<>'active' then raise exception 'Abra ou retome a sessão antes de alterar o cenário.'; end if;
  select * into v_map from public.bpa_exploration_maps_v14 where map_key=p_map_key and active=true;
  if not found then raise exception 'Mapa não encontrado ou indisponível.'; end if;
  insert into public.bpa_campaign_exploration_v14(campaign_id,active_map_key) values(p_campaign_id,p_map_key)
  on conflict(campaign_id) do update set active_map_key=excluded.active_map_key,updated_at=now();
  insert into public.bpa_campaign_exploration_events_v14(campaign_id,actor_id,event_type,map_key,payload)
  values(p_campaign_id,auth.uid(),'map_changed',p_map_key,jsonb_build_object('title',v_map.title));
  return public.bpa_get_exploration_status_v14(p_campaign_id);
end; $$;

create or replace function public.bpa_record_npc_talk_v14(p_campaign_id uuid,p_npc_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_exp public.bpa_campaign_exploration_v14%rowtype; v_npc public.bpa_npc_private_v14%rowtype; v_talked jsonb;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito aos integrantes da companhia.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  if v_campaign.status<>'active' then raise exception 'A sessão precisa estar ativa para conversar com NPCs.'; end if;
  select * into v_exp from public.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id for update;
  if not found then raise exception 'O cenário de exploração ainda não foi iniciado.'; end if;
  select * into v_npc from public.bpa_npc_private_v14 where npc_key=p_npc_key and active=true;
  if not found then raise exception 'NPC não encontrado.'; end if;
  if v_npc.map_key<>v_exp.active_map_key then raise exception 'Este NPC não está neste cenário.'; end if;
  v_talked:=coalesce(v_exp.state->'npc_talked','[]'::jsonb);
  if not (v_talked @> jsonb_build_array(p_npc_key)) then v_talked:=v_talked||jsonb_build_array(p_npc_key); end if;
  update public.bpa_campaign_exploration_v14 set state=jsonb_set(coalesce(state,'{}'::jsonb),'{npc_talked}',v_talked,true),updated_at=now() where campaign_id=p_campaign_id;
  insert into public.bpa_campaign_exploration_events_v14(campaign_id,actor_id,event_type,map_key,point_key,payload)
  values(p_campaign_id,auth.uid(),'npc_dialogue',v_exp.active_map_key,p_npc_key,jsonb_build_object('npc_key',p_npc_key));
  return jsonb_build_object('ok',true,'npc_key',p_npc_key,'met_before',coalesce(v_exp.state->'npc_talked','[]'::jsonb) @> jsonb_build_array(p_npc_key));
end; $$;

create or replace function public.bpa_get_npc_master_notes_v14(p_campaign_id uuid,p_npc_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_campaign public.campaigns%rowtype; v_npc public.bpa_npc_private_v14%rowtype;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id;
  if not found or v_campaign.created_by<>auth.uid() then raise exception 'Somente o anfitrião pode consultar notas reservadas.'; end if;
  select * into v_npc from public.bpa_npc_private_v14 where npc_key=p_npc_key and active=true;
  if not found then raise exception 'Notas reservadas deste NPC ainda não foram cadastradas. Execute o seed privado da v1.4.0.'; end if;
  return jsonb_build_object('name',v_npc.display_name,'personality',v_npc.personality,'voice',v_npc.voice,'goal',v_npc.goal,'secret',v_npc.secret,'trust_guide',v_npc.trust_guide);
end; $$;
create or replace function public.bpa_explore_action_v14(
  p_campaign_id uuid,p_map_key text,p_point_key text,p_action_key text,p_character_id uuid
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_campaign public.campaigns%rowtype; v_exp public.bpa_campaign_exploration_v14%rowtype;
  v_point public.bpa_exploration_points_v14%rowtype; v_check jsonb; v_state jsonb;
  v_character public.characters%rowtype; v_skill text; v_attribute text; v_action_key text; v_bonus integer:=0; v_gear integer:=0;
  v_roll integer; v_total integer; v_dc integer; v_success boolean; v_critical text; v_message text;
  v_hidden_search boolean:=false; v_revealed jsonb:='null'::jsonb; v_discovered jsonb; v_game jsonb; v_narrative jsonb; v_flags jsonb; v_missions jsonb; v_mission jsonb;
  v_progress integer; v_roll_json jsonb:='null'::jsonb; v_already boolean;
begin
  if auth.uid() is null or not public.is_campaign_member(p_campaign_id) then raise exception 'Acesso restrito aos integrantes da companhia.'; end if;
  select * into v_campaign from public.campaigns where id=p_campaign_id for update;
  if not found or v_campaign.status<>'active' then raise exception 'A sessão precisa estar ativa para explorar.'; end if;
  select * into v_exp from public.bpa_campaign_exploration_v14 where campaign_id=p_campaign_id for update;
  if not found then raise exception 'O cenário de exploração ainda não foi iniciado.'; end if;
  if v_exp.active_map_key<>p_map_key then raise exception 'O cenário mudou. Atualize a sala e tente novamente.'; end if;

  if p_point_key='__area_search__' then
    v_hidden_search:=true;
    select * into v_point from public.bpa_exploration_points_v14 p
    where p.map_key=p_map_key and p.is_hidden=true and p.active=true
      and not (coalesce(v_exp.state->'discovered_points','[]'::jsonb) @> jsonb_build_array(p.point_key))
    order by p.sort_order limit 1;
    if not found then return jsonb_build_object('ok',true,'found',false,'message','A companhia procura com cuidado, mas não encontra outra pista oculta neste cenário.'); end if;
    v_action_key:='procurar';
  else
    v_action_key:=p_action_key;
    select * into v_point from public.bpa_exploration_points_v14 p
    where p.point_key=p_point_key and p.map_key=p_map_key and p.active=true
      and (p.is_hidden=false or coalesce(v_exp.state->'discovered_points','[]'::jsonb) @> jsonb_build_array(p.point_key));
    if not found then raise exception 'Ponto de interesse ainda não descoberto ou indisponível.'; end if;
    if not (v_point.checks ? p_action_key) then raise exception 'Ação não disponível neste ponto.'; end if;
  end if;

  v_check:=v_point.checks->v_action_key;
  if v_check is null then raise exception 'Esta ação não está configurada para o ponto.'; end if;
  v_dc:=nullif(v_check->>'dc','')::integer;
  v_message:=coalesce(v_check->>'success_text','A companhia interage com o local.');
  v_success:=true;

  if v_dc is not null then
    if p_character_id is null then raise exception 'Selecione um personagem da companhia para realizar o teste.'; end if;
    select c.* into v_character from public.characters c
    join public.campaign_members cm on cm.character_id=c.id
    where cm.campaign_id=p_campaign_id and cm.user_id=auth.uid() and cm.character_id=p_character_id and c.owner_id=auth.uid();
    if not found then raise exception 'O personagem selecionado não pertence a você nesta companhia.'; end if;
    v_skill:=v_check->>'skill_key';
    v_attribute:=case v_skill
      when 'atletismo' then 'forca'
      when 'acrobacia' then 'destreza' when 'furtividade' then 'destreza' when 'prestidigitacao' then 'destreza'
      when 'arcanismo' then 'inteligencia' when 'historia' then 'inteligencia' when 'investigacao' then 'inteligencia' when 'natureza' then 'inteligencia'
      when 'medicina' then 'sabedoria' when 'percepcao' then 'sabedoria' when 'intuicao' then 'sabedoria' when 'sobrevivencia' then 'sabedoria'
      when 'atuacao' then 'carisma' when 'enganacao' then 'carisma' when 'intimidacao' then 'carisma' when 'persuasao' then 'carisma'
      else 'sabedoria' end;
    v_bonus:=floor(((v_character.attributes->>v_attribute)::numeric-10)/2)::integer;
    if
      (v_character.class_key='guardiao' and v_skill in ('atletismo','intimidacao'))
      or (v_character.class_key='arcanista' and v_skill in ('arcanismo','historia','investigacao'))
      or (v_character.class_key='explorador' and v_skill in ('furtividade','investigacao','percepcao','sobrevivencia'))
      or (v_character.class_key='oraculo' and v_skill in ('intuicao','medicina','percepcao','persuasao'))
      or (v_character.class_key='duelista' and v_skill in ('acrobacia','atletismo','enganacao'))
      or (v_character.class_key='artifice' and v_skill in ('arcanismo','investigacao','natureza','prestidigitacao'))
    then
      v_bonus:=v_bonus+2;
    end if;
    begin
      select coalesce(sum(coalesce((cat.attribute_bonus->>v_attribute)::integer,0)),0)::integer into v_gear
      from public.character_item_inventory_v12 inv
      join public.character_item_catalog_v12 cat on cat.item_key=inv.item_key
      where inv.character_id=p_character_id and inv.owner_id=auth.uid() and inv.is_equipped=true;
    exception when undefined_table then v_gear:=0; end;
    v_bonus:=greatest(-10,least(20,v_bonus+coalesce(v_gear,0)));
    v_roll:=floor(random()*20)::integer+1;
    v_total:=v_roll+v_bonus;
    v_success:=(v_roll=20) or (v_roll<>1 and v_total>=v_dc);
    v_critical:=case when v_roll=20 then 'success' when v_roll=1 then 'failure' else null end;
    v_message:=case when v_success then coalesce(v_check->>'success_text','Você encontra sinais úteis.') else coalesce(v_check->>'failure_text','Você não consegue encontrar detalhes conclusivos.') end;
    insert into public.character_rolls(character_id,user_id,attribute_key,skill_key,rolls,natural_result,bonus,total,dc,success,critical,mode,context)
    values(p_character_id,auth.uid(),v_attribute,v_skill,array[v_roll],v_roll,v_bonus,v_total,v_dc,v_success,v_critical,'normal',left('Exploração: '||v_point.title||' / '||v_action_key,120));
    v_roll_json:=jsonb_build_object('natural',v_roll,'bonus',v_bonus,'total',v_total,'dc',v_dc,'skill_key',v_skill,'attribute_key',v_attribute,'success',v_success,'critical',v_critical,'character_name',v_character.name);
  end if;

  v_state:=coalesce(v_exp.state,'{}'::jsonb);
  if v_success then
    v_discovered:=coalesce(v_state->'discovered_points','[]'::jsonb);
    v_already:=(v_discovered @> jsonb_build_array(v_point.point_key));
    if not v_already then v_discovered:=v_discovered||jsonb_build_array(v_point.point_key); end if;
    v_state:=jsonb_set(v_state,'{discovered_points}',v_discovered,true);
    if v_point.flag_key is not null then
      v_state:=jsonb_set(v_state,'{flags}',coalesce(v_state->'flags','{}'::jsonb)||jsonb_build_object(v_point.flag_key,true),true);
    end if;
    if v_hidden_search then
      v_revealed:=jsonb_build_object('key',v_point.point_key,'title',v_point.title,'kind',v_point.kind,'icon',v_point.icon,'x',v_point.x_pct,'y',v_point.y_pct,'hint',v_message,'actions',jsonb_build_array('observar','examinar','interagir'));
      v_state:=jsonb_set(v_state,'{revealed_markers}',coalesce(v_state->'revealed_markers','[]'::jsonb)||jsonb_build_array(v_revealed),true);
    end if;
    if not v_already and v_point.mission_key is not null and coalesce(v_campaign.game_state->'narrative','null'::jsonb)<>'null'::jsonb then
      v_narrative:=v_campaign.game_state->'narrative';
      v_missions:=coalesce(v_narrative->'missions','{}'::jsonb);
      v_mission:=coalesce(v_missions->v_point.mission_key,'{}'::jsonb);
      v_progress:=greatest(0,coalesce((v_mission->>'progress')::integer,0)+v_point.mission_progress_delta);
      v_mission:=v_mission||jsonb_build_object('progress',v_progress,'status',case when coalesce(v_mission->>'status','available')='completed' then 'completed' else 'active' end);
      v_missions:=jsonb_set(v_missions,array[v_point.mission_key],v_mission,true);
      v_narrative:=v_narrative||jsonb_build_object('missions',v_missions,'flags',coalesce(v_narrative->'flags','{}'::jsonb)||jsonb_build_object(coalesce(v_point.flag_key,v_point.point_key),true));
      v_game:=coalesce(v_campaign.game_state,'{}'::jsonb)||jsonb_build_object('narrative',v_narrative);
      update public.campaigns set game_state=v_game,revision=revision+1,updated_at=now() where id=p_campaign_id;
    end if;
  end if;
  update public.bpa_campaign_exploration_v14 set state=v_state,updated_at=now() where campaign_id=p_campaign_id;
  insert into public.bpa_campaign_exploration_events_v14(campaign_id,actor_id,event_type,map_key,point_key,payload)
  values(p_campaign_id,auth.uid(),case when v_success then 'exploration_success' else 'exploration_failed' end,p_map_key,v_point.point_key,
    jsonb_build_object('action',v_action_key,'success',v_success,'message',v_message,'roll',v_roll_json,'hidden',v_hidden_search));
  return jsonb_build_object('ok',true,'found',true,'point_key',v_point.point_key,'title',v_point.title,'action',v_action_key,
    'success',v_success,'message',v_message,'roll',v_roll_json,'revealed_marker',v_revealed);
end; $$;

revoke all on function public.bpa_get_exploration_status_v14(uuid) from public,anon;
revoke all on function public.bpa_set_exploration_map_v14(uuid,text) from public,anon;
revoke all on function public.bpa_record_npc_talk_v14(uuid,text) from public,anon;
revoke all on function public.bpa_get_npc_master_notes_v14(uuid,text) from public,anon;
revoke all on function public.bpa_explore_action_v14(uuid,text,text,text,uuid) from public,anon;
grant execute on function public.bpa_get_exploration_status_v14(uuid) to authenticated;
grant execute on function public.bpa_set_exploration_map_v14(uuid,text) to authenticated;
grant execute on function public.bpa_record_npc_talk_v14(uuid,text) to authenticated;
grant execute on function public.bpa_get_npc_master_notes_v14(uuid,text) to authenticated;
grant execute on function public.bpa_explore_action_v14(uuid,text,text,text,uuid) to authenticated;
