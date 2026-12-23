# Guia de atualização — Batalha por Aethra v2.3.0

Esta versão atualiza a experiência de lojas, narrativa e interface. Ela parte do banco v2.2.0.

## 1. Backup

1. No site, entre como anfitrião e crie um salvamento da campanha.
2. Baixe o JSON exportado e guarde uma cópia do repositório GitHub.
3. Não altere nem substitua seu `config.js`.

## 2. Atualizar o Supabase

1. Abra o projeto **Batalha por Aethra** no Supabase.
2. Entre em **SQL Editor → New query**.
3. Abra `supabase/migration-v2.3.0.sql`.
4. Copie o conteúdo integral e cole na consulta.
5. Clique em **Run** uma única vez.
6. Confirme que a execução terminou sem erro.

A migração transforma `uncommon` em `common`, limita o catálogo às quatro raridades, adiciona itens e estoque por nível, cria receitas avançadas e define o prólogo para novas campanhas que ainda não iniciaram a aventura. Também atualiza a função de criação de propostas de mapa para registrar o voto de aprovação do próprio proponente.

Não execute novamente as migrações v1.0 a v2.2.0. Não é necessária uma nova publicação Realtime.

## 3. Atualizar o GitHub Pages

1. Baixe e extraia `Batalha-por-Aethra-v2.3.0.zip`.
2. Abra a pasta `Batalha-por-Aethra-v2.3.0`.
3. Copie seu conteúdo para a raiz do repositório GitHub Pages, mesclando as pastas e substituindo os arquivos correspondentes.
4. Preserve o `config.js` que já está configurado.
5. Faça commit e publique.
6. No computador, atualize com `Ctrl + F5`; no celular, feche a aba e abra novamente.

## 4. Como testar

### Lojas e raridades

- Abra a Praça do Mercado com um personagem de nível 1. Os itens de nível superior não devem aparecer.
- Aumente o nível do personagem para 5, 12 e 25 e confira o desbloqueio de itens raros, épicos e lendários.
- Tente comprar um item acima do nível por uma operação direta: o Supabase deve recusar a compra.
- Visite a Forja e teste as receitas avançadas com e sem os materiais necessários.

### Prólogo

- Crie uma nova campanha e inicie a sessão.
- Clique em **Iniciar Aventura**.
- Confira as três partes de introdução antes da votação da carroça.
- Confirme que campanhas com narrativa já iniciada continuam no ponto anterior.

### Dados e interface

- Abra Configurações e confira somente Conexão, Dados e Conta.
- Selecione Runas de Aethra e depois Numerais Élficos.
- Faça rolagens D6, D20 e D100. O dado deve aparecer acima da janela atual, com fundo transparente, rolar e mostrar o resultado final.
- Confira a sala de espera e a Central da Companhia com miniaturas pequenas.
- Abra uma votação e verifique o contraste dos botões.
- Peça para um jogador propor um ponto do mapa: ele não deve receber o próprio pop-up de Concordo/Nego; os demais devem recebê-lo.
- Confira o botão Excluir campanha na área do anfitrião usando uma campanha descartável.

## 5. Observações

O dado é renderizado em WebGL transparente acima dos modais. Se o navegador não oferecer WebGL, a interface apresenta o resultado numérico alternativo. A animação visual D100 utiliza dois D10; o total verdadeiro continua sendo calculado pelo sistema de regras.
