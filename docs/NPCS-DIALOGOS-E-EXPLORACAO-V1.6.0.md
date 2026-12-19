# NPCs, diálogos e exploração — v1.6.0

## Fluxo durante a sessão

1. O anfitrião inicia a campanha e o Mestre Virtual.
2. O grupo explora um dos mapas. Os NPCs são apresentados conforme a localização `mapKey` de cada entrada do catálogo público.
3. Um jogador seleciona **Conversar**. O banco registra que a companhia iniciou contato com o NPC.
4. A janela apresenta o diálogo inicial, a relação atual e os dados públicos do personagem. O jogador pode consultar espécie, idade aparente, aparência, serviços e tags.
5. O jogador seleciona um dos tópicos. Se houver perícia, a conta precisa ter um personagem vinculado à campanha.
6. O Supabase valida a escolha, realiza o D20, aplica o resultado e atualiza a confiança. O navegador só apresenta o resultado devolvido pelo banco.
7. Uma pista ou pedido de missão bem-sucedido é incluído no Caderno compartilhado.

## Campos públicos

O arquivo `assets/npcs/catalogo-publico.json` contém identificação, papel, localização, facção, espécie/idade aparente, aparência, informações públicas, diálogo inicial, serviços, tags, retrato, mapa e caminho da miniatura. O arquivo não contém segredos.

O arquivo `assets/npcs/dialogos-v16.json` contém somente os tópicos que podem ser apresentados aos jogadores: chave, rótulo, prompt, perícia, CD, confiança exigida e indicadores de pista/pedido. As respostas e consequências autoritativas estão no banco.

## Confiança

- Cada NPC possui uma relação separada.
- O valor vai de -100 a +100.
- O estado é compartilhado pela campanha, não é uma pontuação pessoal do jogador.
- Algumas opções são bloqueadas até que a companhia alcance confiança mínima 8.
- Cada tópico de conversa é de uso único nesta versão. Isso impede repetir rolagens até obter um resultado favorável.

## Testes sociais e investigativos

A RPC `bpa_choose_npc_dialogue_v16` resolve o D20 no banco. O atributo-base depende da perícia; bônus de proficiência e equipamento são aplicados quando cabíveis. A rolagem é salva no histórico da ficha associada à conta do jogador. A CD fica no catálogo autoritativo no banco, nunca no payload do navegador.

## Caderno de exploração

Pistas são registradas como descobertas com nome do NPC, título, descrição e mapa onde foram obtidas. Pedidos de missão são armazenados como registros ativos com origem, título e descrição. Esta etapa registra o pedido e o acompanha no caderno; não conclui objetivos automaticamente nem paga recompensas por conta própria.

## Dados privados do Mestre

A consulta continua sendo feita pela função `bpa_get_npc_master_notes_v14`, que valida o anfitrião. A tabela `bpa_npc_private_v14` não é liberada para leitura direta pelo navegador. O seed privado da v1.4.0 deve existir antes da migração v1.6.0.

## Tabelas e RPCs

- `bpa_npc_dialogue_options_v16`: catálogo autoritativo de opções e consequências; RLS ativada e acesso direto revogado.
- `bpa_choose_npc_dialogue_v16`: valida membro da campanha, sessão ativa, mapa atual, escolha não utilizada, confiança e ficha do jogador; grava rolagem, confiança, pista, pedido e evento.
- Estado compartilhado: os campos `npc_relationships`, `npc_flags`, `npc_discoveries` e `npc_quests` são adicionados ao JSON `state` de `bpa_campaign_exploration_v14`.
- Eventos: `npc_choice_v16` é gravado em `bpa_campaign_exploration_events_v14`.

A v1.6.0 não cria uma segunda tabela de estado nem uma publicação Realtime nova. Ela usa a linha de exploração existente, que já está sincronizada pela v1.4.0.
