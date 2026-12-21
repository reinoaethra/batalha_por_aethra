# Guia de atualização — Batalha por Aethra v2.1.0

Esta atualização é incremental sobre a v2.0.0. Ela simplifica as classes, acrescenta imagens personalizadas, melhora a sala de espera, apresenta votações e rolagens direcionadas em janelas modais, reforça as regras do Clérigo e disponibiliza a exclusão segura da conta.

## 1. Antes de atualizar

1. Faça uma cópia do repositório publicado e um backup do Supabase.
2. Confirme que o banco de **Batalha por Aethra** está atualizado até v2.0.0.
3. Não utilize o banco do projeto Reino de Aethra.
4. Não substitua nem publique `config.js`; mantenha nele apenas a URL e a chave pública `publishable`/`anon` do projeto Batalha por Aethra.

## 2. Migração do Supabase

No projeto Batalha por Aethra, abra **SQL Editor → New query** e execute uma única vez o arquivo:

`supabase/migration-v2.1.0.sql`

A migração:

- mantém as chaves internas das classes antigas para preservar personagens existentes, mas apresenta os nomes Guerreiro, Paladino, Arcano, Patrulheiro, Assassino, Clérigo, Invocador e Druida;
- permite criar uma campanha antes de o anfitrião ter ficha, completando a ficha na sala de espera;
- cria o catálogo de imagens das classes e o bucket público `bpa-class-art-v21` com regras de gravação limitadas ao proprietário;
- aplica a cura própria básica aos Clérigos já existentes e protege as regras de cura e ressurreição no combate;
- usa contador de turnos próprios para controlar a recarga de cinco turnos das habilidades ativas;
- mantém as tabelas de prontidão, votações e rolagens direcionadas da sala.

Não execute novamente as migrações v1.9.0, v2.0.0 nem as anteriores.

## 3. Publicar o site no GitHub Pages

1. Extraia `Batalha-por-Aethra-v2.1.0.zip`.
2. Copie o conteúdo da pasta `Batalha-por-Aethra-v2.1.0` para a raiz do repositório, mesclando as pastas e substituindo os arquivos correspondentes.
3. Preserve seu `config.js` atual. Ele não está no ZIP por conter os dados de conexão do seu projeto.
4. Publique o commit.
5. No computador, atualize com `Ctrl + F5`; no celular, feche a aba antiga e abra novamente.

## 4. Publicar a Edge Function de exclusão de conta

A exclusão de conta exige uma função segura no Supabase. O código está incluído em:

`supabase/functions/delete-account/index.ts`

Como o site usa GitHub Pages e não precisa de Node.js local, publique pelo painel do Supabase:

1. Abra o projeto Batalha por Aethra.
2. Entre em **Edge Functions**.
3. Escolha **Deploy a new function** e depois **Via Editor**.
4. Dê exatamente o nome `delete-account`.
5. Abra o `index.ts` incluído no pacote, copie todo o conteúdo e cole no editor da função.
6. Clique em **Deploy function**.

A função verifica o token do usuário e usa o cliente administrativo somente no ambiente seguro da Edge Function. Ela lê `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` das variáveis de ambiente do Supabase. A chave `service_role` nunca deve ser colocada em `app.js`, `config.js`, no código do navegador ou em um repositório público. Se a variável administrativa não estiver disponível no ambiente da função, configure-a em **Edge Function Secrets** no painel do Supabase; não a envie nesta conversa.

A exclusão remove as campanhas criadas pela conta, suas participações em outras campanhas, seus personagens e recursos vinculados, e imagens de classe enviadas por ela. A ação é permanente.

## 5. Conexão e reconexão

Em **Configurações → Conexão**, use **Testar conexão** para verificar se o endpoint do Supabase está acessível. Se o navegador já estiver autenticado no mesmo projeto, o teste também consulta a tabela de campanhas com a sessão atual. Ao salvar novamente a mesma URL do projeto, a plataforma recria o cliente e tenta manter a sessão existente; se a URL apontar para outro projeto Supabase, será necessário entrar novamente nesse projeto. A opção de reconexão não executa nem repete migrações SQL.

## 6. Configurar imagens das classes

1. Entre na plataforma com uma conta autenticada.
2. Abra **Configurações → Imagens das classes**.
3. Para cada classe, selecione separadamente uma imagem de perfil e uma miniatura de corpo inteiro.
4. Use PNG, JPG ou WebP, até 4 MB por arquivo.
5. Se o anfitrião enviar as imagens, elas serão compartilhadas com os integrantes daquela campanha; as imagens pessoais podem servir como alternativa quando a coleção do anfitrião ainda não possuir aquele arquivo.

Os dois PDFs de prompts ficam em `docs/prompts/` e também são acessíveis pela própria janela de Configurações:

- `Batalha-por-Aethra-Prompts-IA-Perfis-das-Classes-v2.1.0.pdf`
- `Batalha-por-Aethra-Prompts-IA-Miniaturas-3D-das-Classes-v2.1.0.pdf`

O segundo PDF gera imagens de corpo inteiro como referência visual. Uma imagem não é um arquivo 3D editável: para obter STL/OBJ/GLB é necessário passar a imagem por um conversor de imagem-para-3D e revisar a malha antes de usá-la como modelo físico ou digital.

## 7. Fluxo recomendado para a primeira campanha

1. O anfitrião cria a campanha; escolher um personagem nesse momento é opcional.
2. Compartilha o código BPA com os jogadores.
3. Todos entram na sala de espera, criam ou vinculam uma ficha e conferem a classe.
4. Cada integrante marca **Estou pronto**.
5. Quando todos estiverem com ficha e prontos, o anfitrião clica em **Iniciar campanha**.
6. O Mestre Virtual abre a primeira cena em uma janela modal. As decisões da companhia aparecem com as opções de votação.
7. O anfitrião pode criar votações ou testes direcionados em **Chamados da aventura**. Um teste informa dado, dificuldade e resultado mínimo. Solicitações privadas aparecem apenas ao jogador selecionado, com aviso de segredo.
8. Durante o combate, habilidades ativas ficam sujeitas à recarga de cinco turnos do próprio personagem.

## 8. Testes recomendados

- Criar campanha sem ficha para o anfitrião; criar ficha na sala de espera; vincular e marcar Pronto.
- Entrar com uma segunda conta sem ficha; criar ficha, vincular e marcar Pronto.
- Confirmar que o anfitrião não consegue iniciar enquanto houver jogador sem ficha ou sem prontidão.
- Criar uma ficha de cada uma das oito classes e confirmar imagens, atributos e recursos.
- Como Clérigo, curar a si mesmo, curar um aliado consciente e ressuscitar um aliado caído; confirmar que uma cura comum não ressuscita.
- Enviar imagens de perfil e miniaturas para duas classes e conferir fichas, sala e combate.
- Abrir uma votação coletiva e confirmar que todos podem votar.
- Criar uma votação pública direcionada: todos visualizam, mas apenas o alvo vota.
- Criar uma informação secreta: somente o jogador escolhido deve recebê-la.
- Criar testes direcionados com D6 e D20 e conferir dificuldade, aviso de segredo e visibilidade.
- Ativar uma habilidade de combate e confirmar que ela só volta a ficar disponível após cinco turnos próprios.
- Testar conexão nas Configurações, trocar tema dos dados e conferir que a escolha afeta somente o próprio jogador/dispositivo.
- Testar a exclusão com uma conta descartável, nunca com a conta que guarda a campanha principal.

## 9. Limites conhecidos desta versão

- O Mestre Virtual usa a narrativa, as cenas e os resultados programados no catálogo e nos RPCs. As solicitações direcionadas podem ser criadas pelo anfitrião; não é um modelo de IA generativa autônomo com conversa livre.
- O tema dos dados é guardado localmente neste navegador. Se o jogador usar outro dispositivo, precisará escolher novamente o tema.
- Os arquivos de perfil e miniatura são imagens estáticas; o envio de imagens não converte automaticamente imagens em malhas 3D.
- A Edge Function precisa ser publicada pelo painel do Supabase para que o botão de exclusão funcione.
- O pacote foi validado localmente. A migração real, Edge Function, Storage e sincronização entre contas precisam ser confirmadas no projeto Supabase do usuário.
