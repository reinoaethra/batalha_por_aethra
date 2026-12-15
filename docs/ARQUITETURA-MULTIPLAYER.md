# Arquitetura multiplayer — Batalha por Aethra

## Princípio

A campanha usa autoridade do anfitrião: o navegador que criou a sala é a fonte autorizada para publicar o estado compartilhado. Os demais participantes enviam suas ações e recebem a visão sincronizada da sessão.

## Camada atual (v1.0)

- Supabase Auth: identidade dos participantes.
- Postgres + RLS: contas de personagens, campanhas, membros e estado persistente.
- Supabase Realtime: presença privada da sala e entrega das mudanças de campanha. A presença é limitada aos usuários que aparecem em `campaign_members`.
- Cliente web estático: publicado em GitHub Pages.

A função `update_campaign_state` verifica `auth.uid()` contra `campaigns.created_by`. Jogadores comuns não podem alterar o estado da campanha. Criação e entrada usam funções RPC com `SECURITY DEFINER`, validação de propriedade do personagem, código de convite e limite de seis integrantes.

## Próxima camada: WebRTC

A conexão direta entre o navegador anfitrião e os demais será adicionada depois de a camada de ações e eventos estar definida. Supabase Realtime pode continuar servindo para sinalização, presença e recuperação; um canal WebRTC DataChannel pode transportar ações em tempo real entre o anfitrião e os jogadores. TURN poderá ser necessário para redes que não aceitam conexão direta. A plataforma deverá manter um modo de retransmissão via Realtime quando a conexão direta não for possível.

## Garantias de autoridade

- O cliente de jogador não calcula nem confirma dano final.
- Resultados de dados que afetam a campanha devem ser confirmados pela autoridade da sessão.
- Ações de combate serão validadas contra turno, alcance, estado, recursos e regras vigentes.
- O estado persistido deve conter revisão incremental para evitar sobrescritas silenciosas.
- Se o anfitrião desconectar, a sessão deve ser pausada, não transferida silenciosamente para outro jogador.

## Persistência

O anfitrião é responsável por publicar o estado atualizado. O banco mantém o último estado aceito, revisão e membros. Futuramente, um registro append-only de eventos poderá permitir reconstrução e auditoria da campanha.

## Configuração no dashboard

Para restringir Presence a membros, mantenha as políticas SQL e desative `Allow public access` em Realtime → Settings. O cliente cria os canais da campanha com `config.private: true`. A documentação atual do Supabase orienta controlar Broadcast e Presence por políticas RLS em `realtime.messages`.
