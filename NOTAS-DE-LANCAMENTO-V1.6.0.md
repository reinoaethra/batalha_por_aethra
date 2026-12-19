# Notas de lançamento — v1.6.0

## NPCs mais interativos

Os doze NPCs presentes nos dez cenários passam a oferecer quatro tópicos de conversa cada. As opções podem envolver perguntas, apresentação de evidências, negociação, investigação ou aceitação de um pedido.

## Confiança e consequências

A relação com cada NPC é persistida no estado da campanha. Conversas bem-sucedidas podem aumentar a confiança; falhas ou abordagens inadequadas podem reduzi-la. Assuntos reservados exigem confiança mínima.

## Testes D20

Quando uma conversa pede perícia, o Supabase calcula o D20, atributo, proficiência de classe e bônus de equipamento. A rolagem também é gravada em `character_rolls`.

## Caderno da companhia

Pistas descobertas e pedidos de NPCs passam a integrar o Caderno de descobertas e pedidos. Pedidos começam em estado “Em andamento”; o sistema de conclusão e recompensa será desenvolvido posteriormente.

## Proteção das informações

As informações públicas de NPCs e as opções de diálogo são entregues pelo catálogo do site. Segredos, motivações e orientações reservadas permanecem na tabela privada da v1.4.0 e só podem ser consultados pelo anfitrião.

## Compatibilidade e banco

A v1.6.0 é incremental sobre a v1.5.0. Requer a migração anterior e os registros do seed privado de NPCs da v1.4.0. Inclui uma única migração adicional: `supabase/migration-v1.6.0.sql`.
