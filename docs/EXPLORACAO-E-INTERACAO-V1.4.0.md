# Sistema de exploração e interação — v1.4.0

## Fluxo da cena

A exploração é liberada quando o Mestre Virtual já iniciou a narrativa. O primeiro cenário é Estrada de Eldoria. O anfitrião controla a troca de cenário; os participantes veem o mesmo mapa, os mesmos marcadores descobertos e o mesmo registro de acontecimentos.

## Marcadores fixos e descobertas

Os marcadores públicos correspondem a referências existentes no mapa: portas, entradas, pontos de interesse, pistas, perigos e objetivos. Eles são elementos de navegação, não miniaturas de criaturas. O Mestre Virtual registra descobertas ocultas no banco e as revela no mapa somente depois de um teste bem-sucedido.

## Testes D20

Cada ação configurada pode definir uma perícia, uma CD e um texto de sucesso/falha. O Supabase executa a rolagem e calcula:

`resultado = D20 + modificador do atributo + proficiência (quando aplicável) + bônus dos equipamentos equipados`.

As classes usam as perícias proficientes estabelecidas na v1.1.0. Resultados naturais 20 e 1 preservam as regras de sucesso e falha crítica. A rolagem é registrada em `character_rolls` para o histórico do personagem.

## NPCs

O arquivo `assets/npcs/catalogo-publico.json` contém apenas dados de apresentação aos jogadores: nome, função, localização, facção, espécie, aparência, informação pública, diálogo inicial, serviços e tags. Personalidade, voz, motivação, segredo e instruções para conquistar confiança ficam em `bpa_npc_private_v14` e são devolvidos apenas pela RPC de notas reservadas ao anfitrião.

O diálogo inicial é uma abertura de conversa, não um menu de opções rígido. Os serviços são referências para as próximas interações: comércio, cura, reparo, pistas, autorização, escolta ou investigação. A execução completa de lojas/forjas com transações e inventário continua sendo uma etapa posterior.

## Consequências e missões

Quando uma pista configurada é descoberta, a RPC grava uma flag em `bpa_campaign_exploration_v14` e, quando aplicável, atualiza o bloco de missões da narrativa v1.3 no estado da campanha. A descoberta permanece associada à campanha mesmo após fechar o navegador.

## Limite de sigilo

Nunca adicione `secret`, `goal`, `trust`, `personality` ou `voice` ao catálogo JSON público. Não coloque esses dados em `campaigns.game_state`, porque esse estado é compartilhado com os participantes. A tabela privada e a RPC de anfitrião são a separação de segurança desta versão.
