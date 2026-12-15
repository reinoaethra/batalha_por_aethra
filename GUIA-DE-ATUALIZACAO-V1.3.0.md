# Guia de atualização — Batalha por Aethra v1.3.0

## O que esta versão adiciona

O primeiro Mestre Virtual jogável: início do capítulo, cenas narrativas, votação da companhia, desempate, consequências, missões e diário persistente.

## Atualização do site

1. Faça uma cópia do repositório publicado.
2. Extraia o pacote `Batalha-por-Aethra-v1.3.0.zip`.
3. Envie os arquivos do pacote para a raiz do repositório independente `batalha-por-aethra`, preservando as pastas `assets/`, `docs/`, `tests/` e `supabase/`.
4. Substitua os arquivos de aplicação presentes (`index.html`, `app.js`, `styles.css`, `dados.html`, `package.json` e os arquivos JS atualizados).
5. Preserve e confira `config.js`: ele deve continuar contendo somente URL e chave pública publishable/anon do Supabase próprio de Batalha por Aethra.
6. Faça commit e aguarde a publicação do GitHub Pages.

## Migração do Supabase

Se o banco já está na v1.2.0, execute **uma única vez**:

`supabase/migration-v1.3.0.sql`

Não execute novamente o schema v1.0, nem as migrações v1.1 ou v1.2.

Se estiver configurando do zero, execute nesta ordem:

1. `supabase/schema-v1.0.sql`
2. `supabase/migration-v1.1.0.sql`
3. `supabase/migration-v1.2.0.sql`
4. `supabase/migration-v1.3.0.sql`

A migração v1.3 cria somente tabelas e funções narrativas próprias. Não remove nem substitui fichas, campanhas, inventários, níveis ou histórico de dados.

## Primeiro teste

1. Entre como anfitrião, abra uma campanha e clique em **Abrir sessão da campanha**.
2. No painel Mestre Virtual, clique em **Iniciar Mestre Virtual**.
3. Entre na mesma campanha com um segundo usuário/dispositivo.
4. Registre votos nos dois dispositivos. O contador deve atualizar quando qualquer integrante votar.
5. Quando todos votarem, a escolha deve ser aplicada automaticamente. O anfitrião também pode encerrar uma votação antes disso. A cena escolhida deve aparecer para todos.
6. Avance as cenas pelo botão do anfitrião até o fim do capítulo.
7. Saia da sala e abra novamente. O estado narrativo deve continuar no mesmo ponto.

## Segurança

- Não coloque `service_role` ou chave `sb_secret_...` no `config.js`.
- Votos são recebidos por RPC e vinculados a `auth.uid()` e a uma associação existente na campanha.
- O banco valida a opção e a cena corrente. Não confia em valores enviados pelo navegador para decidir a consequência.
- Somente `campaigns.created_by` pode iniciar, concluir votação, desempatar e avançar cenas.
- As tabelas de voto não permitem escrita direta pelo cliente; mutações passam pelas funções `SECURITY DEFINER` com validação de identidade e campanha.

## Observações

A campanha de demonstração contém o Capítulo I — Ecos na Estrada. Todos os três caminhos iniciais convergem para Valdora, mas registram flags diferentes. A missão principal é concluída ao definir como a companhia entra na vila; a missão secundária de recuperar a carga pode permanecer aberta para continuação futura.

O teste automatizado local não substitui o teste de integração com o projeto Supabase real. Verifique também se `campaigns` e `campaign_members` seguem habilitadas no Realtime, como na configuração multiplayer anterior.
