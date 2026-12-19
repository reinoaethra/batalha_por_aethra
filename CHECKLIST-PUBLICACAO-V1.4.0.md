# Checklist de publicação — v1.4.0

## Supabase
- [ ] Backup do projeto Batalha por Aethra.
- [x] Executar a migração `v1.4.0` corrigida (já confirmada pelo usuário). Não executar novamente.
- [ ] Executar o arquivo separado `Batalha-por-Aethra-v1.4.0-SEED-PRIVADO-NPCs.sql` apenas se ainda não tiver sido aplicado.
- [ ] Confirmar que o SQL privado separado NÃO será publicado no GitHub Pages.
- [ ] Confirmar Realtime para `bpa_campaign_exploration_v14` e `bpa_campaign_exploration_events_v14`.
- [ ] Não repetir as migrações v1.0.0 a v1.3.0.

## Arquivos do site
- [ ] Substituir `index.html`, `app.js`, `styles.css` e `dados.html`.
- [ ] Adicionar `assets/exploration/maps.json`.
- [ ] Adicionar as 10 imagens em `assets/maps/imagens/`.
- [ ] Adicionar `assets/npcs/catalogo-publico.json` e os 12 retratos.
- [ ] Adicionar `assets/miniatures/` completo (9 classes, 32 monstros, SVGs de monstros/chefes e 12 tokens de NPC).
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
- [ ] Conversar com um NPC e conferir o diálogo público e sua miniatura.
- [ ] Como anfitrião, abrir Notas do Mestre e confirmar os segredos.
- [ ] Entrar como jogador e confirmar que não existe acesso às Notas do Mestre.
- [ ] Testar computador e celular.
