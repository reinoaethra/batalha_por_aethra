# Guia de atualização — Batalha por Aethra v2.0.0

## Pré-requisitos

- Site e Supabase atualizados até a v1.8.0.
- Seed privado dos NPCs da v1.4.0 já aplicado.
- Backup recente do repositório e do banco.

## Atualização do banco — ordem obrigatória

No projeto Supabase exclusivo de Batalha por Aethra, abra SQL Editor e execute:

1. `supabase/migration-v1.9.0.sql` — Central da Sessão.
2. `supabase/migration-v2.0.0.sql` — Central da Campanha, snapshots e restauração.

Execute a segunda migração somente depois que a primeira terminar sem erro. Cada arquivo deve ser executado uma única vez. Não repita schema inicial nem migrações anteriores. A v1.9.0 tenta publicar as três tabelas de sessão em `supabase_realtime`; confirme a publicação antes dos testes de sincronização entre dispositivos. A v2.0.0 não exige uma publicação adicional para os backups, pois o painel consulta as operações por RPC.

## Atualização do GitHub Pages

1. Faça cópia do repositório.
2. Extraia o ZIP v2.0.0 e mescle o conteúdo da pasta `Batalha-por-Aethra-v2.0.0` na raiz do repositório.
3. Preserve `config.js` com a URL e a chave pública do Supabase de Batalha por Aethra.
4. Não publique o seed privado de NPCs nem qualquer chave administrativa.
5. Publique e faça recarga forçada com `Ctrl + F5`.

## Testes recomendados após as duas etapas

1. Abra uma campanha existente e confira Central da Sessão e Central da Campanha.
2. Abra uma sessão, marque prontidão como jogador, pause e encerre como anfitrião.
3. Crie um salvamento manual e guarde também o JSON exportado.
4. Faça alterações reversíveis (por exemplo: aceitar uma missão, avançar objetivo ou adquirir item) e crie outro salvamento.
5. Restaure o primeiro ponto e confira narrativa, mapa, combate, missões, XP, nível, moedas, habilidades, equipamentos e inventário.
6. Confirme que a campanha fica pausada após restauração e que é possível retomá-la pela Central da Sessão.
7. Teste a importação do JSON na mesma campanha e confirme que um JSON de outra campanha é recusado.
8. Conclua a campanha depois de encerrar sessão e combate; reabra-a e inicie nova sessão.
9. Repita os testes com anfitrião e jogador em dispositivos distintos.

## O que o backup cobre e o que preserva

O snapshot cobre estado narrativo da campanha, exploração, combate, missões/recompensas, votos pendentes, sessão corrente e ficha/progressão/inventário/equipamentos dos personagens que ainda pertencem à campanha. A restauração não muda a lista de integrantes. Logs de auditoria, eventos append-only e histórico de XP são preservados, mesmo quando os valores atuais retornam a um ponto anterior. O estoque global dos catálogos não é revertido.

A restauração cria uma sessão de continuação pausada quando o snapshot foi salvo durante uma sessão ativa ou pausada. Isso mantém a sequência da sessão utilizável após o rollback sem apagar o histórico posterior.

## Limites conhecidos

Esta versão integra os módulos e a persistência da campanha; o conteúdo narrativo entregue inclui o Capítulo I e os encontros cadastrados. Novos capítulos e o tabuleiro tático com movimentação livre por células continuam sendo expansões posteriores.
