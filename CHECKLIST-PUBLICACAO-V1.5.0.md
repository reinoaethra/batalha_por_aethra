# Checklist de publicação — v1.5.0

## Supabase
- [ ] Backup das campanhas e conferência do projeto Supabase Batalha por Aethra.
- [ ] Executar `supabase/migration-v1.5.0.sql` uma única vez após v1.4.0.
- [ ] Confirmar as tabelas `bpa_campaign_combats_v15` e `bpa_campaign_combat_events_v15` na publicação Realtime.
- [ ] Não reexecutar migrações anteriores nem enviar chaves privadas.

## GitHub Pages
- [ ] Preservar `config.js`.
- [ ] Copiar os arquivos da v1.5.0 para a raiz do repositório.
- [ ] Confirmar `assets/combat/catalog-v15.json` e `assets/js/combat-rules.js` publicados.
- [ ] Publicar commit e recarregar sem cache.

## Teste funcional
- [ ] Iniciar sessão e Mestre Virtual.
- [ ] Trocar para um mapa com encontro compatível.
- [ ] Iniciar a Emboscada na Estrada.
- [ ] Confirmar iniciativa e alternância dos turnos.
- [ ] Confirmar que jogador fora do turno não consegue agir.
- [ ] Testar ataque, defesa, habilidade ativa e poção.
- [ ] Confirmar turno automático da IA dos monstros.
- [ ] Confirmar evento ambiental em rodada programada.
- [ ] Confirmar as três fases de um chefe.
- [ ] Vencer um encontro e distribuir recompensas uma única vez.
- [ ] Reabrir campanha e confirmar persistência de PV e recursos.
