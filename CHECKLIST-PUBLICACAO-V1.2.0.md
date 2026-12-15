# Checklist de publicação — v1.2.0

- [ ] Fazer backup do repositório e do projeto Supabase de Batalha por Aethra.
- [ ] Atualizar `index.html`, `app.js`, `styles.css`, `README.md` e `package.json`.
- [ ] Adicionar `assets/js/adventure-rules.js`.
- [ ] Atualizar `tests/verificar-pacote.mjs` e adicionar `tests/adventure-rules.test.mjs`.
- [ ] Preservar `config.js`, todos os assets e as migrações anteriores.
- [ ] Executar `supabase/migration-v1.2.0.sql` no banco de Batalha por Aethra (uma vez).
- [ ] Confirmar que as tabelas `character_progression_v12`, `character_item_catalog_v12`, `character_item_inventory_v12`, `character_ability_catalog_v12`, `character_ability_unlocks_v12` e `character_xp_log_v12` existem.
- [ ] Criar novo personagem e confirmar o kit inicial e habilidade gratuita.
- [ ] Testar desbloqueio de habilidade com pontos e nível suficientes/insuficientes.
- [ ] Testar compra, venda, equipar, desequipar e consumo de poções.
- [ ] Testar os bônus de equipamento em testes D20.
- [ ] Testar concessão de XP por anfitrião e recusa a jogador comum.
- [ ] Verificar XP, nível, pontos de talento, vida, recurso e moedas após recarregar a página.
- [ ] Testar em computador e celular.

A etapa só deve ser considerada validada após a conferência real no Supabase e no GitHub Pages publicados.
