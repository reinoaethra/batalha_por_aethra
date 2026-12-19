# Missões, experiência, níveis e recompensas — v1.8.0

## Escopo

A v1.8.0 transforma os objetivos da narrativa e os pedidos aceitos dos NPCs em missões persistentes e compartilhadas pela campanha. O banco continua usando `character_progression_v12` e a mesma curva de experiência da v1.2.0; a v1.8.0 usa uma rotina interna que vincula o registro de XP à campanha correta. Não existe uma segunda barra de XP. O limite permanece no nível 50.

## Missões

- Missões principais do Capítulo I são sincronizadas automaticamente a partir de `campaigns.game_state.narrative.missions`.
- Pedidos secundários aceitos em diálogos são sincronizados a partir de `bpa_campaign_exploration_v14.state.npc_quests`.
- O diário da campanha mostra missão principal, missões secundárias, objetivos, progresso e recompensas.
- O anfitrião aceita missões disponíveis, registra etapas de objetivo e distribui recompensas após concluir.
- As recompensas são aplicadas uma única vez a todos os personagens integrantes da campanha: XP, moedas e item quando definido no catálogo.

## Progressão

- XP usa o cálculo e a função de nível existentes na v1.2.0, com limite de 50.
- Cada nível mantém o ponto de talento já previsto pelo sistema e aumenta os recursos derivados conforme a classe.
- Marcos adicionais nos níveis 5, 10, 15, 20, 25, 30, 35, 40, 45 e 50 liberam moedas e itens.
- O dono da ficha resgata cada marco uma única vez na aba Habilidades e Inventário.
- O diário exibe o histórico compartilhado das últimas oito atualizações de missão.

## Segurança e idempotência

- O anfitrião controla aceitação, avanço manual dos objetivos e distribuição de recompensas de campanha.
- A distribuição usa transação do PostgreSQL, bloqueia a missão e registra cada personagem em `bpa_campaign_quest_rewards_v18`.
- O banco impede duas distribuições da mesma missão.
- O dono da ficha só pode resgatar seus próprios marcos de nível.
- Tabelas são protegidas por RLS; alterações são realizadas por RPCs `SECURITY DEFINER`.
- Nenhum segredo privado dos NPCs é enviado ao catálogo de missão ou ao navegador.

## Limite funcional desta etapa

O progresso narrativo e a aceitação de pedidos por NPC são sincronizados automaticamente. Para etapas que dependem de ações amplas do grupo no mundo, o anfitrião registra o avanço após confirmar a conclusão na sessão. Conclusão automática por geolocalização de miniaturas/objetos, ou reconhecimento automático de todos os eventos de cenário, não faz parte desta etapa.
