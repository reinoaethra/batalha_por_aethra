# Guia de atualização — Batalha por Aethra v2.4.0

Atualização incremental sobre a v2.3.0. O ZIP de atualização contém somente os arquivos novos ou alterados para o GitHub Pages, incluindo os seis PDFs da Biblioteca. Não substitua arquivos que não estejam no pacote.

## 1. Antes de atualizar

1. Faça uma cópia do repositório GitHub Pages.
2. Faça um backup da campanha e do projeto Supabase.
3. Confirme que o projeto aberto é o banco exclusivo de **Batalha por Aethra**.
4. Preserve o `config.js` existente: ele não está incluído no pacote.

## 2. Migração do Supabase

1. Abra o Supabase Dashboard do Batalha por Aethra.
2. Acesse **SQL Editor → New query**.
3. Abra o arquivo separado `Batalha-por-Aethra-migration-v2.4.0.sql`.
4. Copie o conteúdo integral, cole no editor e clique em **Run** uma única vez.
5. Confirme que a execução terminou sem erro.

**Privacidade:** a migração contém a configuração privada de testes e revelações do Mestre Virtual. Execute-a no SQL Editor e não publique esse SQL em repositório público nem na Biblioteca do jogo. As configurações privadas são transferidas para uma tabela com RLS e sem acesso direto dos jogadores.

A migração também repara, de forma idempotente, a tabela `public.character_rolls`, utilizada pelo histórico de rolagens e por ações de exploração. Ela não apaga registros existentes.

## 3. Atualizar o GitHub Pages

1. Baixe `Batalha-por-Aethra-v2.4.0-ARQUIVOS-ATUALIZACAO.zip`.
2. Extraia o conteúdo.
3. Copie as pastas e arquivos extraídos para a raiz do repositório, permitindo mesclar/substituir os itens correspondentes.
4. Preserve `config.js`, as pastas de miniaturas e qualquer recurso personalizado que não esteja no pacote.
5. Faça commit e publique.
6. No computador, atualize com `Ctrl + F5`; no celular, feche a aba antiga e abra novamente.

## 4. O que testar

- Configurações: selecionar Conexão, Dados e Conta; confirmar que apenas o painel selecionado aparece.
- Dados: trocar tema e conferir a prévia.
- Campanha pausada: fechar uma janela do Mestre; a janela não deve reaparecer até o anfitrião clicar em Retomar.
- Fichas: excluir um personagem da sala de espera e confirmar que ele deixa de constar na companhia.
- Pontos de interesse: abrir um ponto, executar um teste e confirmar que o histórico não retorna `relation public.character_rolls does not exist`.
- Votação: votar, conferir o contador em círculo e aguardar a transição para a próxima etapa.
- História: iniciar campanha nova e acompanhar o prólogo, os cinco capítulos, os testes, os segredos direcionados e os encontros automáticos.
- Biblioteca: abrir os seis PDFs e confirmar leitura em computador e celular.

## 5. Conteúdo da campanha

A migração prepara os capítulos I a V e seus eventos. O anfitrião inicia cada capítulo concluído pelo botão **Iniciar próximo capítulo**. Prompts públicos e secretos, testes e combates associados aos nós são disparados quando todos confirmam a leitura do segmento correspondente. Se a campanha estiver pausada, nenhum evento narrativo é ativado.

O PDF `Caderno-do-Mestre-Campanha-Completa-Aethra-v2.4.0.pdf` é reservado ao anfitrião e deve permanecer fora da Biblioteca pública e do repositório GitHub.
