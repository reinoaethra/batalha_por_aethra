# Guia de atualização — Batalha por Aethra v1.9.0

Pré-requisito: site e Supabase atualizados até v1.8.0.

1. Faça backup do repositório e do banco.
2. No projeto Supabase exclusivo de Batalha por Aethra, execute uma única vez `supabase/migration-v1.9.0.sql`.
3. Extraia o ZIP e mescle o conteúdo da pasta `Batalha-por-Aethra-v1.9.0` na raiz do GitHub Pages.
4. Preserve o `config.js` atual. Não copie chaves privadas nem SQL privado de NPCs.
5. Publique e recarregue com `Ctrl + F5`.
6. Abra uma campanha. O anfitrião inicia a sessão; jogadores testam o botão **Estou pronto**; anfitrião testa anotações pública/privada, pausa, retomada e encerramento.

Não execute novamente migrações anteriores. A v1.9.0 não altera XP, inventário, personagens nem catálogos das versões anteriores.

A migração tenta adicionar as três tabelas de sessão à publicação `supabase_realtime`. Confira em Database → Publications → `supabase_realtime` se `bpa_campaign_sessions_v19`, `bpa_campaign_session_members_v19` e `bpa_campaign_session_events_v19` estão habilitadas. Se a publicação não existir no projeto, crie/habilite a publicação padrão antes de testar a sincronização entre dispositivos.
