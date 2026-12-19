# Checklist de publicação — Batalha por Aethra v1.6.0

## Banco Supabase
- [ ] Backup do banco concluído.
- [ ] Confirmado que o banco é exclusivo de Batalha por Aethra.
- [ ] Migrações v1.0.0 a v1.5.0 já aplicadas.
- [ ] Seed privado de 12 NPCs da v1.4.0 aplicado (se ainda não estava no banco).
- [ ] `supabase/migration-v1.6.0.sql` executada uma vez sem erro.
- [ ] Não foram reexecutadas migrações antigas.
- [ ] Nenhum SQL com segredos foi publicado no GitHub.

## GitHub Pages
- [ ] Backup do repositório concluído.
- [ ] Arquivos da v1.6.0 copiados para a raiz do repositório.
- [ ] `config.js` preservado.
- [ ] Diretórios `assets/`, `docs/`, `supabase/` e `tests/` mesclados sem apagar recursos próprios.
- [ ] Commit publicado.
- [ ] Cache atualizado no computador e no celular.

## Testes de NPCs e exploração
- [ ] Início de sessão e Mestre Virtual.
- [ ] NPC exibido no mapa correspondente.
- [ ] Retrato/miniatura, diálogo inicial e dados públicos visíveis.
- [ ] Serviços e tags exibidos em “Conheça melhor este personagem”.
- [ ] Opções de diálogo disponíveis e opção com confiança bloqueada até cumprir requisito.
- [ ] Teste D20 social realizado com personagem da conta.
- [ ] Resultado e rolagem inseridos no histórico da ficha.
- [ ] Confiança atualizada.
- [ ] Pista inserida no caderno.
- [ ] Pedido de missão secundária inserido no caderno.
- [ ] Escolha utilizada não pode ser repetida.
- [ ] Conversas e caderno sincronizados em outro dispositivo.
- [ ] Notas do Mestre visíveis somente ao anfitrião.
