# Batalha por Aethra — v2.3.0

Plataforma de RPG cooperativo de fantasia para GitHub Pages e Supabase, conduzida por um Mestre Virtual determinístico baseado em cenas, regras, condições e eventos cadastrados.

## O que muda na v2.3.0

- Catálogo organizado em quatro raridades: Comum, Raro, Épico e Lendário. Registros antigos `uncommon` são migrados para `common` sem remover itens do inventário.
- Novos equipamentos, materiais e consumíveis raros, épicos e lendários, com desbloqueio progressivo por nível nas lojas e receitas de forja.
- O nível mínimo é filtrado na interface e validado novamente pelas funções de compra e fabricação no Supabase.
- Prólogo do Capítulo I: a guerra entre a divindade e o dragão ancestral, o chamado dos escolhidos nos cinco reinos e a viagem da companhia até a Estrada de Eldoria. A sequência leva ao primeiro ponto de votação já existente.
- Dado 3D em sobreposição transparente, acima das janelas e sem mesa/base visual; o resultado aparece depois que a animação termina.
- D100 animado por dois D10. Os temas Runas de Aethra e Numerais Élficos continuam disponíveis.
- Ajustes de configuração, sala de espera, miniaturas, contraste das votações, aprovação automática do proponente do mapa e botão de excluir campanha.

## Instalação

1. Faça backup do banco e do repositório.
2. Confirme que o banco está atualizado até a v2.2.0.
3. No SQL Editor do projeto **Batalha por Aethra**, execute uma única vez `supabase/migration-v2.3.0.sql`.
4. Extraia este pacote e mescle o conteúdo da pasta `Batalha-por-Aethra-v2.3.0` na raiz do repositório GitHub Pages.
5. Preserve seu `config.js`; ele não é incluído no pacote.
6. Publique e atualize o navegador com `Ctrl + F5`.

Consulte `GUIA-DE-ATUALIZACAO-V2.3.0.md` e `CHECKLIST-PUBLICACAO-V2.3.0.md` para as etapas detalhadas.

## Compatibilidade e limites

- Atualização incremental sobre a v2.2.0. Não execute novamente migrações anteriores.
- Campanhas que já iniciaram a narrativa permanecem no nó atual. O prólogo atualizado é utilizado por novas campanhas e campanhas cuja aventura ainda não foi iniciada.
- O site é estático e pode ser publicado no GitHub Pages. Autenticação, persistência, validação e sincronização dependem do Supabase.
- O Mestre Virtual não é IA generativa: ele executa cenas, escolhas e consequências estruturadas no banco.
- O tabuleiro compartilhado permanece disponível, mas esta versão não acrescenta movimentação tática livre por células, alcance geométrico ou linha de visão.
- A biblioteca de livros continua organizada por categorias; os livros PDF serão produzidos em etapa editorial posterior.

## Testes

Execute `npm run check` em um ambiente com Node.js. Os testes locais não substituem a execução da migração no Supabase nem os testes multiusuário no navegador.
