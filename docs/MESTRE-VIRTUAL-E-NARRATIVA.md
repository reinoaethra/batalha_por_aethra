# Mestre Virtual e motor narrativo — Batalha por Aethra v1.3.0

## Objetivo

A v1.3.0 introduz o primeiro módulo jogável do Mestre Virtual. O conteúdo do Capítulo I é previamente escrito e armazenado no Supabase. O sistema não depende de uma IA externa para decidir a sequência, inventar consequências ou resolver os votos.

## Fluxo da sessão

1. O anfitrião abre a sessão da campanha.
2. O anfitrião seleciona **Iniciar Mestre Virtual**.
3. A cena atual é exibida para todos os integrantes.
4. Quando houver uma decisão, cada integrante registra um voto. Um jogador pode alterar o próprio voto enquanto a votação estiver aberta.
5. Quando todos votam, o banco resolve automaticamente. O anfitrião também pode encerrar antecipadamente uma votação já iniciada; o banco calcula os votos e valida as opções possíveis.
6. Se houver empate, o sistema abre uma rodada adicional apenas entre as opções empatadas. Se persistir o empate, o anfitrião escolhe uma das opções empatadas.
7. A opção vencedora define a próxima cena, grava flags/consequências e atualiza as missões.
8. Em cenas narrativas sem votação, somente o anfitrião avança para a próxima cena.
9. Ao final do Capítulo I, o estado fica marcado como concluído e permanece salvo para consulta e retomada.

## Autoridade e segurança

- Os jogadores podem votar somente como usuários autenticados e membros da campanha.
- Um voto por integrante em cada rodada e cena; o integrante pode alterar seu voto antes do encerramento.
- O banco confere se a opção pertence à cena atual. Na rodada de desempate, somente as opções empatadas são permitidas.
- Somente o criador/anfitrião pode iniciar o capítulo, encerrar a votação, decidir o desempate final e avançar cenas.
- O estado narrativo é gravado em `campaigns.game_state`, usando a função protegida existente `update_campaign_state` somente para as operações anteriores ao módulo, e RPCs próprias v1.3 para as ações narrativas.
- O histórico é append-only em `bpa_campaign_narrative_events_v13`.
- O computador do anfitrião continua sendo a autoridade lógica da sessão. Supabase Auth, Postgres e Realtime sincronizam e persistem o estado.

## Capítulo incluído

**Capítulo I — Ecos na Estrada**

- A carroça sob a chuva: escolha entre investigar pegadas, seguir uma voz de socorro ou examinar a carroça.
- Marcas na lama, A testemunha escondida e O manifesto molhado: cenas de resultado específicas para a escolha inicial.
- Os portões de Valdora: nova votação para contar a verdade aos guardas, ocultar as pistas ou perguntar sobre o símbolo da torre partida.
- Uma vila em alerta: cena de encerramento do capítulo.

Os caminhos iniciais convergem para Valdora. As escolhas ainda deixam flags persistentes que poderão ser lidas por capítulos, NPCs e missões futuras.

## Missões

- **Descobrir o destino dos comerciantes** — missão principal. Avança com a investigação inicial e é concluída quando a companhia decide como lidar com os guardas de Valdora.
- **Recuperar a carga perdida** — missão secundária, ativada pela busca na carroça. Nesta versão permanece em andamento para poder continuar em conteúdo futuro.

O estado das missões (disponível, em andamento ou concluída), progresso e descrição fica no objeto `narrative.missions` dentro do estado da campanha.

## Tabelas e funções SQL

Catálogo:
- `bpa_story_chapters_v13`
- `bpa_story_nodes_v13`
- `bpa_story_missions_v13`

Estado e auditoria:
- `bpa_story_votes_v13`
- `bpa_campaign_narrative_events_v13`

RPCs:
- `bpa_get_story_status_v13`
- `bpa_start_story_v13`
- `bpa_vote_story_option_v13`
- `bpa_resolve_story_vote_v13`
- `bpa_resolve_story_tie_v13`
- `bpa_advance_story_scene_v13`

## Como testar

1. Entre como anfitrião e abra uma campanha.
2. Clique em **Abrir sessão da campanha**.
3. Clique em **Iniciar Mestre Virtual**.
4. Em outro dispositivo, entre com uma conta que seja participante da mesma campanha.
5. Cada participante vota em uma opção. Verifique se os totais e o voto pessoal são atualizados nas duas telas.
6. Quando todos votarem, a escolha deve ser aplicada automaticamente. Também teste o encerramento antecipado pelo anfitrião.
7. Teste as três opções iniciais e confirme que todas chegam à cena dos portões de Valdora.
8. Na segunda votação, teste um empate e a rodada de desempate. Para testar o desempate final, use uma companhia com número par de participantes e distribua os votos igualmente nas duas rodadas.
9. Avance a cena final e confirme que o capítulo fica concluído.
10. Feche e reabra a sala. O capítulo, a cena, as flags, as missões e o diário devem permanecer salvos.

## Limites da v1.3.0

- O conteúdo entregue é o primeiro capítulo jogável, não a campanha completa.
- As opções são estruturadas e predefinidas. Ações digitadas livremente, conversas abertas com NPCs e geração dinâmica por IA não fazem parte desta versão.
- A plataforma ainda não faz testes de perícia nem rolagens de investigação vinculadas a escolhas; isso será ligado ao motor de exploração.
- As consequências persistem em flags e missões. Integração dessas flags com diálogos, loja, combate e recompensa virá nas próximas etapas.
- O sistema usa Supabase Realtime para propagar a atualização de revisão da campanha; o usuário precisa ter as tabelas de `campaigns` e `campaign_members` habilitadas no Realtime como já exigido pela sala multiplayer.
- O banco real e a conexão entre dispositivos precisam ser validados no projeto Supabase do usuário depois de executar as migrações.
