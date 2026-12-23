# Batalha por Aethra — v2.2.0

Plataforma de RPG cooperativo de fantasia para GitHub Pages e Supabase, conduzida por um Mestre Virtual determinístico baseado em cenas, regras, condições e eventos cadastrados.

## O que muda na v2.2.0

- Página pública com Início, Biblioteca, Campanha, Entrar, Cadastre-se e Configurações.
- Biblioteca organizada em Bestiário, NPCs, Classes, Reinos, Raças e Plataforma; os livros serão adicionados em uma etapa editorial posterior.
- Criação de campanha por **Nome da Companhia** e entrada por código.
- Sala de espera para vincular/editar/excluir fichas e marcar prontidão; o anfitrião só inicia quando todos os integrantes tiverem ficha e estiverem prontos.
- Início da sessão separado de **Iniciar Aventura**.
- Central da Sessão exclusiva ao anfitrião e Central da Companhia visível a todos.
- Narrativa dividida em trechos com confirmação coletiva para continuar.
- Votações com contagem de escolhas; empate narrativo resolvido por rolagem D20 sequencial de todos os integrantes, com nova rolagem apenas entre os empatados no maior resultado.
- Chamados especiais do Mestre para votação ou rolagem com D4, D6, D8, D10, D12, D20 e D100, incluindo atributo, perícia, dificuldade e visibilidade pública ou secreta.
- Propostas de interação em pontos do mapa: aprovação da companhia e votação da ação.
- Pedidos de ajuda durante o combate, com resposta privada do anfitrião ao jogador solicitante.
- Bloqueio de alterações de identidade da ficha depois que a campanha começa.

## Instalação

1. Faça backup do repositório e do projeto Supabase.
2. Confirme que o banco está atualizado até a v2.1.1 (incluindo migrações anteriores e o seed privado dos NPCs v1.4.0).
3. No SQL Editor do projeto **Batalha por Aethra**, execute uma única vez `supabase/migration-v2.2.0.sql`.
4. Extraia este pacote e mescle o conteúdo da pasta `Batalha-por-Aethra-v2.2.0` na raiz do repositório GitHub Pages.
5. Preserve seu `config.js` já configurado. Ele não é incluído neste pacote.
6. Publique e recarregue o site com `Ctrl + F5`.

Consulte `GUIA-DE-ATUALIZACAO-V2.2.0.md` e `CHECKLIST-PUBLICACAO-V2.2.0.md` antes de instalar.

## Requisitos e limites

- O site é estático e pode ser publicado no GitHub Pages. A autenticação, persistência, regras de autorização e sincronização dependem do Supabase.
- O Mestre Virtual **não é IA generativa**. Ele executa conteúdo narrativo e consequências estruturadas no banco de dados.
- A v2.2.0 contextualiza os pontos do mapa e mantém o tabuleiro de combate compartilhado existente. Não adiciona ainda movimentação tática em grade com coordenadas, alcance calculado por células ou linha de visão.
- A biblioteca de livros permanece organizada por categorias, com espaços reservados até a produção dos PDFs.
- A exclusão de conta depende da Edge Function segura `delete-account`, instalada na v2.1.0. Não publique credenciais administrativas.

## Testes

Execute `npm run check` em um ambiente com Node.js. Os testes locais não substituem a validação no projeto Supabase real nem os testes multiusuário no navegador.
