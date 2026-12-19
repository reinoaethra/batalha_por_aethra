# Comércio, forja, inventário e equipamentos — v1.7.0

## Estabelecimentos

| NPC | Local | Estabelecimento | Serviços |
|---|---|---|---|
| Tovin Pinhafina | Praça do Mercado de Valdora | Mercado | Armas básicas, proteção, poções, materiais e compra de itens |
| Maelis Thorn | Forja de Valdora | Forja | Equipamentos, receitas e aprimoramentos até +5 |
| Ilyra Nascente | Bosque das Vozes | Boticário | Poções, antídotos, ervas e unguentos |
| Bram Cordaferro | Mina de Ferro Sombrio | Entreposto | Minérios, barras, couro e cristais |
| Edrik Sem-Sombra | Ruínas da Torre Partida | Coleção | Relíquias, acessórios e materiais raros |

## Regras de comércio

- Só é possível visitar o estabelecimento do NPC que está no mapa atual.
- Compras e vendas exigem campanha aberta e personagem próprio vinculado à companhia.
- O preço e a disponibilidade vêm do estoque no Supabase; os valores exibidos no navegador são apenas informativos.
- Equipamentos são comprados individualmente; itens de pilha podem ser comprados em quantidades de 1 a 20.
- A compra respeita saldo, compatibilidade de classe, nível mínimo e estoque.
- A venda exige item no inventário, quantidade disponível, item não equipado e item que não seja de missão.
- A taxa de recompra varia por estabelecimento.

## Receitas da forja

As receitas consomem os materiais e moedas descritos no catálogo do banco. A criação do resultado é feita dentro da mesma operação transacional, de modo que um erro de materiais, classe, nível ou saldo não gera um item parcial.

- Lâmina de aço de Valdora: barras e minério de ferro.
- Malha de casca viva: couro de fera e barra de ferro.
- Cetro de cristal: cristais arcanos e barra de ferro.
- Talismã solar: barra de ferro e essência solar.
- Unguento restaurador: ervas e essência solar.

## Aprimoramento de equipamentos

Aprimore apenas uma arma, armadura ou acessório equipado. Existem cinco níveis. Cada nível custa ouro e materiais. A operação consome os reagentes e aumenta `upgrade_level` no inventário.

- Armas: +1 ataque por nível.
- Armaduras: +1 defesa por nível.
- Acessórios: +1 ao atributo principal a cada dois níveis.

O bônus é calculado pelo módulo de regras de equipamento, e não é escrito diretamente na ficha pelo navegador.

## Segurança e persistência

As tabelas `bpa_shops_v17`, `bpa_shop_stock_v17` e `bpa_forge_recipes_v17` são catálogos de leitura. O cliente não recebe permissão para alterar estoque, ouro, inventário, materiais ou aprimoramentos diretamente. As RPCs `bpa_purchase_from_shop_v17`, `bpa_sell_to_shop_v17`, `bpa_forge_craft_v17` e `bpa_upgrade_equipment_v17` validam identidade, campanha, personagem, localização, disponibilidade e custos no banco.

Eventos de compra, venda, fabricação e aprimoramento são incluídos no histórico de exploração da campanha.
