# Guia de atualização — Batalha por Aethra v1.7.0

Esta atualização é incremental sobre a v1.6.0.

## 1. Antes de atualizar

1. Faça backup do repositório GitHub Pages.
2. Faça backup do banco Supabase.
3. Confirme que o banco já recebeu as migrações até v1.6.0.
4. Confirme que o seed privado `Batalha-por-Aethra-v1.4.0-SEED-PRIVADO-NPCs.sql` já foi executado. A v1.7.0 depende dos NPCs privados para associar cada loja ao comerciante correto.
5. Não altere seu `config.js`.

## 2. Atualizar o Supabase

1. Abra o projeto Supabase exclusivo de Batalha por Aethra.
2. Entre em **SQL Editor → New query**.
3. Copie todo o conteúdo de `supabase/migration-v1.7.0.sql`.
4. Execute uma única vez.
5. Confirme que terminou sem erros. Não repita as migrações v1.0 a v1.6.

A migração adiciona o campo `upgrade_level` ao inventário, cria lojas/estoques/receitas e publica RPCs seguras para compra, venda, fabricação e aprimoramento. Não é necessária uma nova migração Realtime.

## 3. Atualizar o GitHub Pages

1. Extraia `Batalha-por-Aethra-v1.7.0.zip`.
2. Copie o conteúdo da pasta do pacote para a raiz do repositório, mesclando as pastas e substituindo arquivos correspondentes.
3. Preserve o `config.js` configurado.
4. Faça commit e aguarde a publicação.
5. Atualize a página com `Ctrl + F5`.

## 4. Como utilizar

1. Entre em uma campanha e abra a sessão.
2. Inicie o Mestre Virtual e a exploração.
3. Viaje até a localização de um comerciante.
4. No cartão do NPC, clique no botão do estabelecimento.
5. Compre, venda ou, na Forja de Maelis, produza e aprimore equipamentos.
6. Abra a ficha → **Habilidades** → **Inventário e equipamentos** para conferir itens, melhorias e bônus.

## 5. Testes recomendados

- Compre um item básico com saldo suficiente e confirme a redução do ouro.
- Tente comprar sem saldo e confirme que o banco rejeita.
- Tente comprar em mapa diferente do comerciante e confirme que o banco rejeita.
- Venda um material e confirme o valor calculado pela taxa daquele estabelecimento.
- Tente vender item equipado e confirme que o banco rejeita.
- Na forja, faça uma receita com materiais suficientes e confira o item resultante.
- Tente forjar sem materiais ou ouro e confirme que nada é consumido.
- Aprimore uma arma equipada até +1 e confirme +1 ataque na ficha; teste armadura e acessório da mesma forma.
- Abra a campanha em outro dispositivo e confira que inventário, saldo e equipamento persistem.
