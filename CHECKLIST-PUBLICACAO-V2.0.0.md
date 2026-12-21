# Checklist de publicação — v2.0.0

- [ ] Backup do repositório e do Supabase.
- [ ] Supabase já contém migrações v1.0–v1.9.
- [ ] Executar `migration-v2.0.0.sql` uma vez.
- [ ] Atualizar GitHub Pages e preservar `config.js`.
- [ ] Central da Campanha mostra narrativa, mapa, combate, missões e sessões.
- [ ] Criar salvamento manual e baixar JSON.
- [ ] Confirmar que o anfitrião lista e exporta backups.
- [ ] Restaurar um snapshot e confirmar pausa automática.
- [ ] Importar o JSON para a mesma campanha.
- [ ] Recusar JSON com campaign_id diferente ou formato inválido.
- [ ] Conferir personagem, XP, moedas, inventário, equipamentos, habilidades e marcos.
- [ ] Confirmar que logs de auditoria permanecem.
- [ ] Encerrar sessão, concluir campanha e reabrir.
- [ ] Testar acesso de jogador: não pode criar/restaurar backups ou concluir campanha.
- [ ] Testar dois dispositivos e retomada após logout/login.
