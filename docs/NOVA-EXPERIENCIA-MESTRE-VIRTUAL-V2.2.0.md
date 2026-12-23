# Nova experiência do Mestre Virtual — v2.2.0

## Princípios

A interface deve mostrar apenas o controle necessário ao jogador naquele momento. O anfitrião administra a campanha; o Mestre Virtual conduz as cenas, pedidos de ação, rolagens e consequências a partir de conteúdo estruturado no banco.

## Navegação

- Início: sinopse e chamada para criar conta/entrar.
- Biblioteca: Bestiário, NPCs, Classes, Reinos, Raças e Plataforma, inicialmente com estado “Em preparação”.
- Campanha: área para criar uma companhia ou entrar por código.
- Entrar/Cadastre-se: autenticação Supabase.
- Configurações: conexão, tema pessoal dos dados e exclusão de conta.

## Sala de espera

Cada participante cria/seleciona ficha, pode editar ou excluir enquanto `campaigns.status='lobby'` e marca prontidão. O RPC de início exige ficha vinculada e `lobby_ready=true` para todos. A ficha é protegida por trigger quando a campanha sai da sala de espera. O início da sessão não começa a narrativa; o anfitrião aciona “Iniciar Aventura” separadamente.

## Narrativa segmentada

O texto de uma cena é dividido em trechos médios no cliente. Para avançar, cada membro confirma o trecho atual. O banco registra confirmação única por usuário, cena e índice. Quando todos confirmam, o índice avança; o anfitrião pode usar avanço forçado quando um jogador está desconectado.

## Votação e desempate

A votação da cena continua usando o sistema narrativo v1.3. Contagens são apresentadas em cada opção. Em empate, todos os participantes rolam D20 sequencialmente. A rolagem vencedora representa a opção que aquele usuário escolheu originalmente; se vários obtiverem o maior número, somente eles rolam novamente.

## Pedidos direcionados

O anfitrião pode criar voto ou rolagem, selecionar a companhia ou um usuário, definir visibilidade e, em testes, definir dado, dificuldade, atributo e perícia. O banco devolve somente solicitações públicas ou destinadas ao usuário autenticado. Solicitações secretas exigem alvo específico. O aviso de segredo é renderizado antes do texto.

## Combate

O jogador no próprio turno pode solicitar ajuda. O anfitrião vê a fila. A resposta fica visível ao anfitrião e ao usuário que pediu, sendo filtrada pelo RPC. O tabuleiro existente permanece compartilhado; esta versão não introduz coordenadas de movimentação livre.

## Exploração contextual

Ao propor interação em um ponto, abre-se uma votação de aprovação. A maioria simples aprova; em seguida, todos escolhem uma ação do ponto. A ação é aplicada pelo RPC de exploração existente. Empates na segunda votação são resolvidos pelo anfitrião.

## Persistência e segurança

As mutações são executadas por RPCs `SECURITY DEFINER` com validação de identidade, membership e papel do anfitrião. As atualizações incrementam `campaigns.revision` para utilizar a publicação Realtime já existente. O acesso a notas privadas, solicitações secretas e respostas de ajuda é controlado pelo Supabase, não apenas por ocultação visual.
