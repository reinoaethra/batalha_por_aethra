# Guia de atualização — Batalha por Aethra v1.8.0

Esta atualização é incremental sobre a v1.7.0.

## Antes de atualizar

1. Faça backup do repositório GitHub Pages.
2. Exporte cópias das campanhas importantes.
3. Confirme que o Supabase está atualizado até a v1.7.0.
4. Preserve `config.js` e não misture este banco com o projeto Reino de Aethra.

## 1. Supabase

1. Abra o projeto **Batalha por Aethra** no Supabase.
2. Acesse SQL Editor → New query.
3. Execute uma única vez `supabase/migration-v1.8.0.sql`.
4. Confirme que não houve erro.
5. Em Database → Publications → `supabase_realtime`, confirme `bpa_campaign_quests_v18` e `bpa_campaign_quest_events_v18`. A migração tenta adicioná-las automaticamente.

Não execute novamente schema v1.0 nem migrações v1.1 a v1.7. A v1.8 usa o sistema de XP existente. O seed privado de NPCs da v1.4.0 deve estar instalado, pois é pré-requisito das etapas de NPC e lojas anteriores.

## 2. GitHub Pages

1. Extraia o ZIP `Batalha-por-Aethra-v1.8.0.zip`.
2. Copie o conteúdo da pasta `Batalha-por-Aethra-v1.8.0` para a raiz do repositório, mesclando as pastas e substituindo arquivos correspondentes.
3. Preserve o `config.js` que já está configurado com a URL e chave pública do Supabase.
4. Publique o commit.
5. No computador, recarregue com Ctrl + F5; no celular, feche a aba antiga e abra novamente.

## 3. Teste de missões

1. Entre como anfitrião em uma campanha ativa.
2. Inicie ou abra o Mestre Virtual; o Diário de missões aparece abaixo da narrativa.
3. Confira as missões principais do Capítulo I.
4. Converse com um NPC e aceite um pedido com uma escolha bem-sucedida. O pedido deve aparecer no diário compartilhado.
5. Como anfitrião, registre cada etapa com **Registrar objetivo +1**.
6. Ao atingir a quantidade necessária, a missão muda para concluída.
7. Clique em **Distribuir recompensas**. Todos os personagens membros recebem XP, moedas e o item indicado.
8. Tente distribuir a mesma recompensa novamente: o Supabase deve recusar.

## 4. Teste de níveis

1. Abra a ficha de um personagem.
2. Acesse **Habilidades e inventário → Habilidades**.
3. Confira o XP, nível e pontos de talento já existentes.
4. Quando o personagem alcançar um marco (5, 10, 15…50), a recompensa correspondente ficará disponível.
5. Resgate o marco e confirme moedas e item no inventário.
6. Tente resgatar o mesmo marco novamente: o Supabase deve recusar.

## Segurança

O ZIP público não contém `config.js`, chaves administrativas nem o seed privado de NPCs. Toda concessão de XP e moeda é validada no banco.
