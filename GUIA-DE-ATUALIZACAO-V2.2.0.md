# Guia de atualização — Batalha por Aethra v2.2.0

Esta atualização reorganiza a experiência do site e da campanha. Ela é incremental sobre a **v2.1.1**.

## 1. Antes de atualizar

1. Faça uma cópia do repositório GitHub Pages.
2. Faça backup das campanhas e, se possível, exporte um snapshot pelo sistema da v2.0.0.
3. Confirme que o banco está atualizado até a v2.1.1 e que o seed privado de NPCs da v1.4.0 foi aplicado.
4. Confirme que está no projeto Supabase exclusivo de **Batalha por Aethra**.
5. Preserve `config.js`: este arquivo contém a URL e a chave pública do seu projeto e não vem no ZIP.

## 2. Supabase

1. Abra o Dashboard do Supabase e selecione o projeto de Batalha por Aethra.
2. Abra **SQL Editor → New query**.
3. Abra `supabase/migration-v2.2.0.sql` no pacote.
4. Copie o arquivo inteiro, cole no editor e clique em **Run**.
5. Execute uma única vez. Se houver erro, guarde a mensagem completa e não tente executar trechos aleatórios.
6. A migração usa a tabela `campaigns` para incrementar `revision`, o que já aciona a sincronização existente. Não é criada uma publicação Realtime separada nesta versão.

Não execute novamente os schemas nem as migrações v1.1 até v2.1.1.

## 3. GitHub Pages

1. Extraia `Batalha-por-Aethra-v2.2.0.zip`.
2. Abra a pasta `Batalha-por-Aethra-v2.2.0`.
3. Copie o conteúdo dessa pasta para a raiz do repositório.
4. Mescle pastas e substitua arquivos correspondentes.
5. **Não substitua nem apague `config.js`.**
6. Faça commit e aguarde a publicação do GitHub Pages.
7. No computador, recarregue com `Ctrl + F5`; no celular, feche a aba antiga e reabra o endereço.

## 4. Primeira validação

1. Entre em uma conta anfitriã e crie uma companhia usando somente o nome da companhia.
2. Entre com outras contas pelo código e confirme que todos chegam à sala de espera.
3. Crie uma ficha para cada integrante, edite se necessário e marque **Pronto**.
4. Confirme que o anfitrião não inicia enquanto houver alguém sem ficha ou sem prontidão.
5. Inicie a campanha. Confirme que a Central da Sessão (anfitrião) e a Central da Companhia aparecem.
6. Clique em **Iniciar Aventura** e confira a primeira janela narrativa.
7. Confirme o avanço com todos os integrantes e confira o contador de confirmações.
8. Teste votação com contagem por opção. Para testar empate, use contas de teste e confirme a rolagem sequencial do D20.
9. Durante uma solicitação privada, confirme que apenas o destinatário vê o conteúdo e que o aviso **SEGREDO** aparece.
10. Durante o combate, teste **Solicitar Ajuda ao Mestre** e responda como anfitrião; confirme que a resposta aparece apenas para quem pediu.
11. No mapa, proponha uma interação e confira a etapa de aprovação seguida pela votação da ação.
12. Teste Configurações → Conexão e Dados. Teste exclusão de conta somente com conta descartável e com a Edge Function `delete-account` já publicada.

## 5. O que preservar e o que ainda não está incluído

- As classes, miniaturas PNG, NPCs, monstros, economia, missões, experiência e salvamentos anteriores são preservados.
- O Mestre Virtual é determinístico: executa cenas, opções, condições e consequências cadastradas no banco. Não é uma IA generativa.
- A Biblioteca apresenta as categorias previstas; os livros PDF serão publicados posteriormente.
- O tabuleiro de combate continua sendo a janela compartilhada existente com as miniaturas. Movimentação livre por células, alcance geométrico e linha de visão ainda não fazem parte da v2.2.0.
- Para a votação de ações do mapa, se a votação terminar empatada, o anfitrião decide entre as ações empatadas. O desempate D20 sequencial foi implementado para a votação narrativa principal.

## 6. Se aparecer `Failed to fetch`

Verifique a conexão com a internet, a URL e a chave pública no `config.js`, o estado do projeto Supabase e a aba Network do navegador. Não repita a migração só por uma falha de rede; primeiro confirme no SQL Editor se ela terminou com sucesso.
