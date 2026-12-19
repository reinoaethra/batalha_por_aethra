# Guia de atualização — Batalha por Aethra v1.5.0

Esta atualização é incremental sobre a v1.4.0 corrigida. Ela acrescenta o módulo de combate, catálogos de monstros e encontros, chefes por fases, IA de combate e eventos ambientais.

## 1. Backup e preparação

1. Faça uma cópia do repositório GitHub Pages.
2. Confirme que o projeto aberto no Supabase é **Batalha por Aethra**, não Reino de Aethra.
3. Preserve `config.js`, que contém sua URL e chave pública Supabase.
4. Não exclua nem recrie tabelas das versões anteriores.

## 2. Atualizar o Supabase

1. Abra Supabase Dashboard → SQL Editor no projeto Batalha por Aethra.
2. Crie uma nova consulta.
3. Abra `supabase/migration-v1.5.0.sql` no pacote.
4. Copie o arquivo inteiro e execute uma única vez.
5. Confirme que a consulta terminou sem erro.
6. Em Database → Publications → `supabase_realtime`, confirme que `bpa_campaign_combats_v15` e `bpa_campaign_combat_events_v15` estão habilitadas. A migração tenta adicioná-las automaticamente; se a publicação não existir, habilite as tabelas manualmente.

**Não execute novamente** schema v1.0 nem migrações v1.1, v1.2, v1.3 ou v1.4. A migração v1.5.0 não exige arquivo de seed privado separado.

## 3. Atualizar o GitHub Pages

1. Extraia `Batalha-por-Aethra-v1.5.0.zip`.
2. Copie o conteúdo da pasta do projeto para a raiz do repositório, mesclando as pastas e substituindo arquivos correspondentes.
3. Preserve seu `config.js` já configurado.
4. Publique o commit na branch usada pelo GitHub Pages.
5. Recarregue com `Ctrl + F5` no computador; no celular, feche a aba e abra novamente.

## 4. Primeiro teste de combate

1. Entre na campanha com duas ou mais contas, cada uma associada a um personagem.
2. Como anfitrião, abra a sessão e inicie o Mestre Virtual.
3. Troque a exploração para **Estrada de Eldoria**.
4. Abra **Confrontos de Aethra → Preparar encontro → Emboscada na Estrada**.
5. Confirme que a iniciativa define o turno, o anfitrião e jogadores veem o mesmo estado e a IA executa os ataques dos monstros.
6. Faça um ataque e uma defesa; em outro turno, use uma habilidade ativa desbloqueada e uma poção, se houver no inventário.
7. Para testar eventos ambientais, use um encontro que possua evento na rodada 2 ou superior.
8. Após vencer, confira que o anfitrião consegue distribuir XP e moedas apenas uma vez.
9. Feche e reabra a sala; o estado do combate deve permanecer salvo.

## 5. Como funciona o módulo

- O anfitrião inicia o encontro e escolhe um encontro compatível com o mapa atual.
- O banco rola iniciativa D20 para aventureiros e monstros.
- Somente o usuário do personagem cujo turno está ativo consegue enviar uma ação.
- Ataque, habilidade, poção, defesa e encerramento de turno são validados no Supabase.
- A IA escolhe alvos com base no perfil da criatura e resolve os turnos inimigos automaticamente.
- Chefes possuem três fases e ataques especiais; os limites de fase são armazenados no catálogo do monstro.
- Eventos ambientais são disparados quando a rodada configurada começa; nesta versão eles aplicam dano de campo ou registram uma mensagem narrativa.
- PV e recursos dos personagens são persistidos na progressão da ficha.
- Após vitória, somente o anfitrião pode distribuir XP e ouro; a operação é protegida contra duplicidade.

## 6. Limites conhecidos

- Ações ativas desbloqueadas têm limite de um uso por combate nesta versão. Algumas propriedades avançadas do catálogo de habilidades (área, condição, invocação e vantagem futura) não são resolvidas mecanicamente nesta etapa.
- Efeitos de área são resolvidos como um ataque concentrado contra o alvo selecionado nesta versão. O tabuleiro tático com movimentação por células fica para uma etapa posterior.
- Se todos os personagens forem derrotados, o encontro é encerrado como derrota. A recuperação deve ser feita por poções durante o combate ou por uma atualização futura de descanso/recuperação.
