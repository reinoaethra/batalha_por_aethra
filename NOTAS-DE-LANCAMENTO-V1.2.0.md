# Notas de lançamento — Batalha por Aethra v1.2.0

## Novidades

- Progressão por XP com níveis até 50 e um ponto de talento por nível conquistado.
- Concessão de XP controlada pelo anfitrião de campanha ativa/pausada e registrada em histórico.
- Quatro habilidades por classe, em catálogo com nível requerido, custo de talento/recurso, recarga e efeitos estruturados.
- Habilidade inicial gratuita específica da classe automaticamente desbloqueada.
- Inventário inicial criado automaticamente para personagens novos e existentes na migração.
- Catálogo de armas, armaduras, acessórios e consumíveis com raridades, preços e valores de venda.
- Compra, venda, equipar/desequipar e consumo de poções via RPCs validadas no banco.
- Bloqueios de linha seguem uma ordem consistente entre operações de personagem, progressão e inventário; consumo de poções também atualiza o resumo compartilhado da campanha.
- Bônus de atributos de equipamento aplicados aos testes D20; bônus de ataque e defesa visíveis no inventário/ficha.
- Melhorias de interface responsiva para a árvore de habilidades e inventário.

## Segurança e integridade

- RLS habilitada em tabelas de progressão, inventário, catálogos, habilidades desbloqueadas e histórico de XP.
- Mutações privadas executadas por funções `SECURITY DEFINER` com verificação de `auth.uid()` e propriedade da ficha.
- A RPC de XP exige que o usuário seja anfitrião de uma campanha ativa ou pausada que contenha o personagem.
- Jogadores não conseguem atualizar diretamente XP, ouro, recursos, inventário ou habilidades desbloqueadas.
- Compra, venda, uso de consumíveis e equipamento são limitados e validados no banco.
- Recompensas concorrentes de XP bloqueiam a ficha antes da progressão para manter nível e pontos de talento consistentes.

## Compatibilidade

- Mantém schema v1.0 e migration v1.1; adiciona somente `migration-v1.2.0.sql`.
- Não altera nem utiliza o Supabase de Reino de Aethra.
- Mantém os quatro modelos STL e o motor de dados 3D herdados.
- Mantém as seis classes e o cálculo D20 da v1.1.

## Limites

- Habilidades ainda não executam ações durante combate; os efeitos ficam estruturados para a futura integração com o motor de batalha.
- Não há ainda mercadores narrativos por local, loja de NPC ou forja.
- Bônus de arma são armazenados e apresentados; sua aplicação a ataques será conectada ao sistema de combate.
- A concessão de XP requer campanha ativa ou pausada e vínculo do personagem com ela.
- A integração Supabase real e testes multiplayer dependem do projeto e das contas do usuário.
