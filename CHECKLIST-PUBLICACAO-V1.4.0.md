# Checklist de publicação — v1.4.0

## Supabase
- [ ] Backup do projeto Batalha por Aethra.
- [ ] Executar `supabase/migration-v1.4.0.sql` uma vez.
- [ ] Executar o arquivo separado `Batalha-por-Aethra-v1.4.0-SEED-PRIVADO-NPCs.sql` uma vez no SQL Editor.
- [ ] Confirmar que o SQL privado separado NÃO será publicado no GitHub Pages.
- [ ] Confirmar Realtime para `bpa_campaign_exploration_v14` e `bpa_campaign_exploration_events_v14`.
- [ ] Não repetir as migrações v1.0.0 a v1.3.0.

## Arquivos do site
- [ ] Substituir `index.html`, `app.js`, `styles.css` e `dados.html`.
- [ ] Adicionar `assets/exploration/maps.json`.
- [ ] Adicionar as 10 imagens em `assets/maps/imagens/`.
- [ ] Adicionar `assets/npcs/catalogo-publico.json` e os 12 retratos.
- [ ] Preservar `config.js` e os assets antigos de regras e dados 3D.
- [ ] Não publicar `Batalha-por-Aethra-v1.4.0-SEED-PRIVADO-NPCs.sql`.

## Testes da campanha
- [ ] Abrir uma campanha v1.3 existente.
- [ ] Iniciar o Mestre Virtual e confirmar o painel de exploração.
- [ ] Confirmar Estrada de Eldoria como cenário inicial.
- [ ] Testar observar, examinar, procurar e interagir.
- [ ] Confirmar resultado D20, bônus, CD e gravação em `character_rolls`.
- [ ] Confirmar que uma busca bem-sucedida revela um marcador oculto.
- [ ] Confirmar que missões recebem flags/progresso após descobertas.
- [ ] Trocar de mapa como anfitrião e conferir a sincronização em outra conta.
- [ ] Conversar com um NPC e conferir o diálogo público.
- [ ] Como anfitrião, abrir Notas do Mestre e confirmar os segredos.
- [ ] Entrar como jogador e confirmar que não existe acesso às Notas do Mestre.
- [ ] Testar computador e celular.
