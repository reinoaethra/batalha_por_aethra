# Batalha por Aethra — v1.3.0

**Um RPG de mesa cooperativo em que a plataforma será o Mestre Virtual.**

Este é um projeto independente. Não substitui nem atualiza o repositório de **Reino de Aethra — RPG de mesa**. Apenas alguns recursos visuais foram copiados para esta base, como retratos, NPCs e dados 3D.

## Novidades da v1.3.0

- Primeiro módulo jogável do Mestre Virtual, com início do capítulo pelo anfitrião.
- Capítulo I — Ecos na Estrada, com cenas narrativas e escolhas estruturadas.
- Votação da companhia, contagem sincronizada, alteração do próprio voto e resolução automática quando todos votarem (com encerramento antecipado pelo anfitrião).
- Rodada adicional de desempate e decisão final do anfitrião se o empate persistir.
- Consequências estruturadas: flags narrativas, missões, próxima cena e resultado exibido à companhia.
- Diário append-only de decisões e acontecimentos, com retomada do estado salvo.
- Painel de missões e crônica da companhia integrados à sala.
- Novas RPCs protegidas e tabelas próprias para catálogo narrativo, votos e eventos.

## Novidades da v1.2.0

- Progressão por experiência com nível máximo 50 e pontos de talento.
- Concessão de XP pelo anfitrião de uma campanha ativa ou pausada da qual o personagem participe.
- Árvore de habilidades com quatro opções por classe (passivas, ativas, magias e suporte), com requisitos de nível e pontos.
- Inventário inicial automático, moedas, compra, venda e uso de consumíveis.
- Equipamentos de arma, armadura e acessório, com bônus de ataque, defesa e atributos.
- Poções restauram vida e/ou recurso de classe, respeitando os valores máximos.
- Registros de XP e mutações protegidas por funções RPC e políticas RLS.

## Novidades da v1.1.0

- Seis classes: Guardião, Arcanista, Explorador, Oráculo, Duelista e Artífice.
- Cinco ancestralidades narrativas, sem modificadores mecânicos nesta versão.
- Criador de ficha ampliado, com distribuição de 12 pontos entre seis atributos (total final 60, cada um entre 8 e 15).
- Recursos derivados: vida, defesa, iniciativa e recurso próprio da classe.
- Ficha detalhada, edição de personagem e apresentação de perícias proficientes.
- Rolagens D20 normais, com vantagem ou desvantagem, CD, bônus e críticos.
- Dados 3D e seis temas visuais; histórico pessoal de rolagens.
- Motor de regras isolado e testes automatizados.

## O que está pronto nesta fundação

- Progressão com XP, nível máximo 50 e pontos de talento por nível.
- Árvore inicial com quatro habilidades por classe e uma habilidade inicial gratuita.
- Inventário inicial, catálogo de itens, moedas, compra, venda, equipamentos e poções.
- Bônus de equipamento integrados aos testes de atributos e defesa.
- Concessão de XP validada no banco para o anfitrião da campanha.
- Mestre Virtual com capítulo narrativo, votações, desempate, ramificações, flags, missões e diário persistente.


- Interface responsiva com identidade medieval: dourado, bronze, pergaminho e madeira escura.
- Cadastro e login por e-mail e senha com Supabase Auth.
- Criação, edição e persistência de fichas completas com atributos e recursos derivados.
- Criação de campanhas com código de convite `BPA-XXXXXXXX`.
- Entrada em campanhas por código, com limite inicial de seis participantes.
- Sala compartilhada com integrantes e personagens da companhia.
- Presença em tempo real e atualização da sala por Supabase Realtime.
- Controle do anfitrião sobre o estado básico da campanha.
- Laboratório separado para testar os modelos e seis temas dos dados 3D reaproveitados.
- Estrutura e políticas RLS próprias, sem reutilizar tabelas do projeto Reino de Aethra.

## O que ainda não faz parte da v1.3.0

A v1.0 estabeleceu a fundação técnica e social, a v1.1 acrescentou fichas e dados e a v1.2 acrescenta progressão e equipamento. A plataforma ainda não é a campanha completa jogável. A v1.3 já oferece o primeiro capítulo do Mestre Virtual e seu motor de decisões; quando todos votam, a plataforma aplica automaticamente a opção mais votada, com encerramento antecipado disponível ao anfitrião. O motor de exploração, rolagens de perícia vinculadas à narrativa, diálogos livres, janelas de combate, tabuleiro tático, comportamento dos monstros e lojas/forjas por localização serão desenvolvidos em versões seguintes. A biblioteca de livros também ficará para depois que os módulos da plataforma estiverem concluídos, conforme a decisão do projeto.

## Estrutura do pacote

```text
Batalha-por-Aethra-v1.3.0/
├── index.html
├── app.js
├── styles.css
├── config.js
├── dados.html
├── README.md
├── supabase/
│   ├── schema-v1.0.sql
│   ├── migration-v1.1.0.sql
│   ├── migration-v1.2.0.sql
│   └── migration-v1.3.0.sql
├── assets/
│   ├── portraits/       # heróis e NPCs reaproveitados
│   ├── miniatures/      # espaço reservado para peças 3D estáticas
│   ├── dice/            # modelos STL e metadados dos dados
│   └── js/              # motor visual 3D, numerais e regras de personagem
├── docs/
│   └── MESTRE-VIRTUAL-E-NARRATIVA.md
└── tests/
```

## Atualizar do Supabase v1.2 para v1.3

Se o banco já está atualizado até a v1.2.0, execute uma única vez `supabase/migration-v1.3.0.sql`. Ela adiciona o catálogo narrativo, votos, missões iniciais, diário de campanha e RPCs de autoridade. Não execute novamente o schema inicial nem migrações anteriores.

Se estiver configurando do zero, execute nesta ordem: `schema-v1.0.sql`, `migration-v1.1.0.sql`, `migration-v1.2.0.sql` e `migration-v1.3.0.sql`.

Consulte `docs/MESTRE-VIRTUAL-E-NARRATIVA.md` para o fluxo do Mestre Virtual, regras de votação, desempate, missões e testes multi-dispositivo.

## Atualizar do Supabase v1.1 para v1.2

Se você já executou o schema v1.0 e a migração v1.1, execute uma única vez `supabase/migration-v1.2.0.sql`. Ela adiciona progressão, XP, histórico de recompensas, catálogo de habilidades, inventário, equipamentos e consumíveis. Não execute novamente o schema inicial nem as migrações anteriores.

Se estiver configurando do zero, execute nesta ordem: `schema-v1.0.sql`, `migration-v1.1.0.sql` e `migration-v1.2.0.sql`.

O banco verifica se quem concede XP é o anfitrião de uma campanha ativa ou pausada na qual o personagem seja integrante. Jogadores não podem conceder XP a si próprios por meio desta função.

## Atualizar do Supabase v1.0 para v1.1

Se você já executou `supabase/schema-v1.0.sql`, **não o execute novamente**. Abra o SQL Editor e execute uma única vez `supabase/migration-v1.1.0.sql`. A migração adiciona classes, ancestralidade, passado, recursos derivados, validação dos atributos e histórico privado D20, sem apagar contas ou campanhas existentes.

Se ainda não configurou o Supabase, execute primeiro `schema-v1.0.sql` e depois `migration-v1.1.0.sql`.

## 1. Criar o projeto Supabase

1. Crie um projeto Supabase novo para **Batalha por Aethra**. Não use o projeto de banco de dados do Reino de Aethra.
2. Abra **SQL Editor → New query**.
3. Abra `supabase/schema-v1.0.sql`, copie todo o conteúdo e execute uma vez.
4. Abra `supabase/migration-v1.1.0.sql` e execute uma vez.
5. Abra `supabase/migration-v1.2.0.sql` e execute uma vez.
6. Abra `supabase/migration-v1.3.0.sql` e execute uma vez.
7. Em **Authentication → Providers**, mantenha Email habilitado.
8. Em **Realtime → Settings**, desative **Allow public access** para exigir a autorização das salas privadas implementada no SQL.
9. Em **Authentication → URL Configuration**, adicione o endereço do GitHub Pages em `Site URL` e em `Redirect URLs` quando for usar confirmação de e-mail.
10. Em **Project Settings → API**, copie a Project URL e a chave pública `publishable` (ou a `anon` legada).

O SQL cria as tabelas `characters`, `campaigns` e `campaign_members`, funções RPC, políticas RLS e regras de presença para salas privadas. A migração v1.2 acrescenta progressão, habilidades, inventário, catálogo e histórico de XP. A migração v1.3 acrescenta capítulos, cenas, votos, missões e diário narrativo. Confirme também que o schema `public` e as funções necessárias estão expostos na Data API do projeto. Não execute SQL do Reino de Aethra neste banco.

## 2. Configurar a conexão pública

Abra `config.js` e preencha:

```js
export const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co';
export const SUPABASE_ANON_KEY = 'SUA_CHAVE_PUBLICA_PUBLISHABLE_OU_ANON';
```

A chave publishable/anon é destinada ao navegador. **Nunca** coloque `service_role`, `sb_secret_...` ou outra chave privada nesse arquivo. A proteção dos dados depende das políticas RLS criadas pelo SQL.

O formulário de configurações também permite testar os dados de conexão salvos localmente no navegador, mas para que todos os jogadores usem a mesma publicação é recomendável preencher `config.js` e publicar a alteração.

## 3. Publicar no GitHub Pages

1. Crie um repositório GitHub independente, por exemplo `batalha-por-aethra`.
2. Envie o conteúdo desta pasta para a raiz do repositório, preservando as pastas `assets/` e `supabase/`.
3. Abra **Settings → Pages**.
4. Em **Build and deployment**, selecione **Deploy from a branch**.
5. Selecione a branch principal (`main`) e a pasta `/ (root)` e salve.
6. Aguarde o GitHub Pages publicar e abra o endereço indicado nessa tela.

Não é necessário Node.js, etapa de build ou servidor web próprio. O navegador carrega o cliente Supabase e a biblioteca 3D por módulos ES.

## 4. Teste inicial

1. Acesse a publicação e crie uma conta.
2. Confirme o e-mail, caso a confirmação esteja habilitada no Supabase.
3. Entre e crie um personagem, distribuindo os atributos.
4. Abra a ficha, confira vida/defesa/recurso e realize um teste D20 normal, com vantagem e com desvantagem.
5. Reabra a ficha e confira o histórico das rolagens, progressão, árvore de habilidades e inventário inicial.
6. Crie uma campanha, escolha o personagem e copie o código `BPA-XXXXXXXX`.
7. Em outro navegador/dispositivo, crie outra conta, um personagem e entre com o código.
8. Abra a mesma campanha nos dois dispositivos. A lista de integrantes e o estado da sala devem ser sincronizados.
9. Abra `dados.html` para testar os dados 3D e os seis temas visuais.
10. Na ficha, abra **Habilidades e inventário**, confira o kit inicial, compre um item, equipe-o, teste uma poção e verifique os bônus na rolagem D20.
11. Como anfitrião, abra uma campanha ativa ou pausada, acesse a ficha de um personagem integrante e conceda XP; confira a evolução e os pontos de talento.
12. Com a campanha ativa, inicie o Mestre Virtual e teste as decisões em dois dispositivos, incluindo empate, desempate, avanço de cenas e retomada depois de reabrir a sala.

## 5. Modelo de sessão e limites de rede

O anfitrião é a autoridade lógica da campanha: somente ele pode alterar o estado e o status da sala pelas funções protegidas. Na v1.0 a v1.3, o Supabase Realtime faz o transporte das atualizações e o banco guarda as campanhas. O computador do anfitrião precisa permanecer conectado para conduzir a sessão. As salas usam canais privados: só integrantes cadastrados na campanha podem publicar ou receber presença. A documentação do Supabase exige `private: true` no cliente e políticas em `realtime.messages` para esse controle.

Esta fundação ainda não implementa o transporte direto jogador-a-jogador via WebRTC. Essa camada será desenvolvida e testada separadamente antes de ser considerada substituta do transporte Realtime. Mesmo usando WebRTC no futuro, Supabase continuará útil para login, descoberta de salas e salvamento entre sessões. Não há servidor de jogo dedicado ou processo próprio para manter ligado 24 horas, mas o serviço Supabase continua sendo uma dependência online.

## Identidade visual

- Fundo carvão e madeira escura.
- Molduras, ornamentos e destaques em ouro envelhecido e bronze.
- Títulos em Cinzel e interface em Manrope.
- Painéis com textura visual de metal e pergaminho, sem excesso de brilho.
- Layout responsivo para computador, tablet e celular.
- O futuro tabuleiro de combate será um pop-up de grande formato: no desktop, quase toda a área útil da tela; em celulares, ocupará a tela praticamente inteira.

## Recursos reaproveitados

- Quatro retratos de heróis recortados da arte de quatro quadrantes existente.
- Pasta `assets/miniatures/` reservada para peças 3D estáticas; a biblioteca de miniaturas ainda não estava presente no pacote de recursos reutilizáveis localizado.
- Retratos de NPCs Vaelis, Brann, Asha e Maera.
- Motor de dados 3D, numerais e modelos STL disponíveis (D6, D10, D12 e D20), com geometrias geradas de reserva para D4 e D8.
- Temas de dados Ixalan bronze, Ouro de Aethra, Obsidiana, Prata glacial, Runas de Aethra e Numerais Élficos.

Os recursos foram copiados para esta pasta. Nenhum arquivo principal, banco de dados ou versão do Reino de Aethra foi modificado.


## Progressão e equipamentos

A v1.2 usa XP cumulativo: nível 2 a partir de 100 XP, nível 3 a partir de 300 XP, nível 4 a partir de 600 XP e assim por diante, até o nível 50. Cada nível ganho concede um ponto de talento. O anfitrião da campanha concede XP pela ficha de um personagem integrante. Equipamentos podem adicionar bônus a atributos, ataque e defesa; bônus de atributos são aplicados aos testes D20.

Consulte `supabase/migration-v1.2.0.sql` para as regras validadas no banco e `assets/js/adventure-rules.js` para os cálculos puros utilizados na interface.

## Regras de personagens e D20

Consulte `docs/REGRAS-PERSONAGENS-E-D20.md` para a lista de atributos, classes, perícias, modificadores, CDs e comportamento de vantagem/desvantagem. O motor de regras está em `assets/js/character-rules.js`. Os testes podem ser executados localmente com Node.js 20 ou superior usando `npm run check`; Node não é necessário para publicar o site.

## Compatibilidade e limites da v1.3.0

A campanha, a sala multiplayer, as fichas e o histórico D20 das versões anteriores continuam compatíveis. O XP, o inventário e os pontos de talento ficam vinculados à ficha; as decisões narrativas da v1.3 são sincronizadas e persistidas, enquanto rolagens de perícias integradas às cenas serão conectadas ao módulo de exploração depois. Os efeitos das habilidades estão catalogados, mas ainda não são executados durante combate porque o motor de combate será desenvolvido em etapa posterior. A loja desta versão permite compras e vendas por catálogo; mercadores por localização e forjas virão depois. A biblioteca de livros continua adiada até a conclusão da plataforma.
