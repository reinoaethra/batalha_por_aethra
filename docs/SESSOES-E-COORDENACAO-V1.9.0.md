# Central da Sessão — v1.9.0

A v1.9.0 acrescenta gestão explícita de sessões por campanha, prontidão dos integrantes, histórico de sessões e anotações públicas/privadas do anfitrião.

## Fluxo do anfitrião
1. Abra a campanha e use **Iniciar sessão** na Central da Sessão.
2. Aguarde os integrantes marcarem **Estou pronto**.
3. Use **Pausar sessão** para interrupções sem encerrar a campanha.
4. Use **Retomar sessão** para continuar do estado persistido.
5. Use **Registrar anotação** para salvar um lembrete público ou privado.
6. Use **Encerrar sessão** ao terminar o encontro. Isso encerra somente a sessão corrente; a campanha permanece pausada e pode receber uma nova sessão.

## Fluxo dos jogadores
- Cada integrante registra ou remove sua própria prontidão.
- A lista de presença e o diário atualizam por Supabase Realtime.
- Notas privadas do anfitrião não são retornadas aos jogadores e também são protegidas por RLS.

## Banco
Execute `supabase/migration-v1.9.0.sql` uma vez sobre o banco v1.8.0. As tabelas graváveis usam RPCs `SECURITY DEFINER` com validação de autoria e associação à campanha. Se `supabase_realtime` não estiver disponível, habilite as três tabelas `bpa_campaign_sessions_v19`, `bpa_campaign_session_members_v19` e `bpa_campaign_session_events_v19` manualmente.
