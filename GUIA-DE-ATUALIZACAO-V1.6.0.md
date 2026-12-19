# Guia de atualização — Batalha por Aethra v1.6.0

Esta atualização é incremental sobre a v1.5.0. Ela acrescenta diálogos ramificados, confiança, pistas e pedidos de NPCs à exploração compartilhada.

## 1. Antes de começar

- Faça backup do repositório GitHub Pages e do banco Supabase.
- Confirme que está no projeto Supabase exclusivo de **Batalha por Aethra**.
- Preserve o arquivo `config.js` atual.
- Confirme que as migrações v1.0.0 a v1.5.0 já foram executadas.

## 2. Verifique o seed privado da v1.4.0

A v1.6.0 utiliza os 12 registros de `bpa_npc_private_v14` para validar nome e localização dos NPCs no banco. Se o arquivo `Batalha-por-Aethra-v1.4.0-SEED-PRIVADO-NPCs.sql` ainda não foi aplicado, execute-o agora no SQL Editor.

Esse arquivo contém informações secretas. Não o publique no GitHub Pages nem o envie aos jogadores.

## 3. Atualize o Supabase

1. Abra o Supabase Dashboard do projeto Batalha por Aethra.
2. Abra **SQL Editor → New query**.
3. Abra `supabase/migration-v1.6.0.sql` no pacote.
4. Copie todo o arquivo e cole na consulta.
5. Clique em **Run**.
6. Confirme que a migração terminou sem erro.

Execute a migração v1.6.0 apenas uma vez. Não reexecute as versões anteriores. Se a mensagem informar que o seed privado está incompleto, aplique o arquivo privado da v1.4.0 e depois execute novamente a migração v1.6.0.

Não é necessário criar uma publicação Realtime adicional: o módulo atualiza o registro de exploração compartilhado e reutiliza o fluxo de eventos já habilitado pela v1.4.0.

## 4. Publique o site

1. Extraia `Batalha-por-Aethra-v1.6.0.zip`.
2. Copie o conteúdo da pasta para a raiz do repositório publicado no GitHub Pages.
3. Mescle as pastas `assets/`, `docs/`, `supabase/` e `tests/`; substitua os arquivos correspondentes.
4. Não substitua nem apague `config.js`.
5. Faça commit e aguarde o GitHub Pages publicar.
6. Atualize o site com `Ctrl + F5` no computador ou feche e reabra a aba no celular.

## 5. Teste funcional recomendado

- Inicie uma campanha com anfitrião e ao menos um jogador com ficha vinculada.
- Abra o Mestre Virtual e vá até um mapa que tenha NPC.
- Converse com o NPC, confira informações públicas e abra um tópico de diálogo.
- Faça pelo menos um teste social D20 e confirme o lançamento no histórico da ficha.
- Confira mudança na confiança, pista registrada e pedido de missão no caderno.
- Abra o mesmo painel em outro dispositivo e verifique a sincronização.
- Entre como anfitrião e confirme que **Notas do Mestre** continuam disponíveis apenas para ele.
- Tente selecionar novamente uma opção já utilizada e confirme que ela aparece bloqueada.

## 6. Se houver erro

- `Seed privado de NPCs incompleto`: execute o seed privado da v1.4.0 no Supabase.
- `personagem ... não pertence a você`: selecione a ficha vinculada à conta que está conversando.
- `assunto já abordado`: cada escolha é de uso único por companhia nesta versão.
- `NPC não está no cenário atual`: o anfitrião precisa trocar para o mapa em que esse NPC está cadastrado.
- Erros de função inexistente: confirme que `migration-v1.6.0.sql` foi executada no banco correto.

Não execute novamente as migrações anteriores para tentar corrigir esses erros.
