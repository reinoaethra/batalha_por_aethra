# Checklist de publicação — v2.4.0

## Supabase
- [ ] Backup criado.
- [ ] Projeto correto: Batalha por Aethra (não Reino de Aethra).
- [ ] `Batalha-por-Aethra-migration-v2.4.0.sql` executado integralmente uma vez.
- [ ] Execução sem erro.
- [ ] Tabela `character_rolls` disponível.
- [ ] Tabela privada `bpa_story_node_event_configs_v24` criada com RLS e sem privilégios diretos para `anon`/`authenticated`.
- [ ] Não publicar o SQL de migração em repositório público.

## GitHub Pages
- [ ] Backup do repositório criado.
- [ ] ZIP delta extraído e mesclado na raiz.
- [ ] `config.js` preservado.
- [ ] Seis PDFs em `assets/library/` publicados.
- [ ] Publicação concluída e cache atualizado.

## Testes funcionais
- [ ] Configurações laterais: Conexão, Dados, Conta.
- [ ] Tema de dados salva e prévia atualiza.
- [ ] Modal do Mestre pode ser fechado e reaberto.
- [ ] Em pausa, janelas não reaparecem até Retomar.
- [ ] Exclusão de ficha na sala de espera sincroniza a companhia.
- [ ] Ponto de interesse executa teste e registra o histórico.
- [ ] Votação mostra contador circular e avança após o último voto.
- [ ] Prólogo é lido em segmentos confirmados por todos.
- [ ] Teste D6 público do Capítulo I funciona.
- [ ] Testes públicos e secretos dos capítulos II a V são exibidos no momento certo.
- [ ] Encontros dos capítulos II, III, IV e V abrem o tabuleiro compartilhado.
- [ ] Próximo capítulo pode ser iniciado pelo anfitrião.
- [ ] Os seis livros abrem corretamente.

## Segurança
- [ ] Segredos de NPCs e configurações privadas de eventos não aparecem nos PDFs públicos.
- [ ] Caderno do Mestre permanece privado.
- [ ] Nenhuma chave privada ou `service_role` foi publicada.
