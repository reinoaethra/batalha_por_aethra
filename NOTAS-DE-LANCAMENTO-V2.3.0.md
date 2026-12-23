# Batalha por Aethra — Notas de lançamento v2.3.0

## Novidades

- Catálogo de itens com quatro raridades oficiais: Comum, Raro, Épico e Lendário.
- Itens de loja e receitas de forja somente aparecem quando o nível do personagem alcança o requisito cadastrado; o Supabase continua validando a compra/fabricação no servidor.
- Itens raros, épicos e lendários adicionados a Mercado, Forja, Boticário, Entreposto e Coleção de Relíquias.
- Três segmentos de prólogo para novas campanhas: guerra dos cinco reinos, chamado dos escolhidos e viagem até a estrada de Eldoria.
- O prólogo conduz automaticamente ao primeiro ponto de decisão já existente, sem alterar campanhas que já iniciaram a narrativa.
- Dado 3D exibido em camada flutuante transparente acima das janelas da plataforma, sem mesa ou base visual sólida.
- D100 animado com dois D10 e resultado percentual apresentado na tela.
- Temas Runas de Aethra e Numerais Élficos mantidos disponíveis nas configurações e no pedido de rolagem.
- Correção do modal Configurações: Conexão, Dados e Conta em uma única janela organizada; removida a opção de imagens personalizadas das classes.
- Sala de espera com miniaturas pequenas, nome, classe, nível e estado Preparando/Pronto; ações agrupadas lado a lado.
- Central da Companhia com cartões compactos para cada aventureiro.
- Alto contraste das opções de votação e destaque evidente da escolha selecionada.
- Quem propõe acessar um ponto de interesse já conta como voto Concordo e não recebe a janela para aprovar a própria proposta.
- Botão Excluir campanha disponível também na Central da Sessão/Central da Campanha para o anfitrião.

## Compatibilidade

- Atualização incremental sobre a v2.2.0.
- Chaves internas das classes e personagens preservadas.
- Os registros antigos com raridade `uncommon` são convertidos para `common`; nenhum item é removido.
- Campanhas cuja narrativa já foi iniciada permanecem no nó atual. O prólogo será aplicado às campanhas em que a aventura ainda não foi iniciada.
- Não substitua `config.js`.

## Supabase

Execute `supabase/migration-v2.3.0.sql` uma única vez, no banco exclusivo de Batalha por Aethra, depois de fazer backup. Não é necessário criar uma nova publicação Realtime.
