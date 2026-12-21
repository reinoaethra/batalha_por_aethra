# Checklist de publicação — Batalha por Aethra v2.1.0

## Preparação
- [ ] Fazer backup do repositório GitHub Pages.
- [ ] Fazer backup do projeto Supabase Batalha por Aethra.
- [ ] Confirmar que o banco está em v2.0.0.
- [ ] Preservar `config.js` com URL e chave pública publishable/anon.
- [ ] Confirmar que nenhum segredo ou service_role foi colocado no repositório.

## Supabase
- [ ] Executar `supabase/migration-v2.1.0.sql` uma única vez.
- [ ] Confirmar que a execução terminou sem erro.
- [ ] Conferir o bucket Storage `bpa-class-art-v21`.
- [ ] Publicar a Edge Function `delete-account` pelo painel, usando `supabase/functions/delete-account/index.ts`.
- [ ] Confirmar que a função utiliza somente variáveis de ambiente administrativas e que nenhum segredo foi exposto no site.

## GitHub Pages
- [ ] Copiar o conteúdo do pacote v2.1.0 para a raiz do repositório.
- [ ] Mesclar/substituir arquivos e pastas correspondentes.
- [ ] Preservar `config.js`.
- [ ] Confirmar que os dois PDFs estão em `docs/prompts/`.
- [ ] Publicar e atualizar o navegador sem cache.

## Classes e imagens
- [ ] Confirmar as oito classes: Guerreiro, Paladino, Arcano, Patrulheiro, Assassino, Clérigo, Invocador e Druida.
- [ ] Criar uma ficha de teste para cada classe.
- [ ] Enviar imagem de perfil e miniatura separadas para pelo menos duas classes.
- [ ] Confirmar que a imagem do anfitrião aparece para os participantes da campanha.
- [ ] Confirmar que o tema de dados escolhido por um jogador não altera o tema dos demais.

## Sala de espera e Mestre Virtual
- [ ] Criar uma campanha sem selecionar ficha de anfitrião.
- [ ] Entrar com uma segunda conta sem ficha.
- [ ] Criar/vincular as fichas na sala de espera.
- [ ] Marcar Pronto com todos os integrantes.
- [ ] Confirmar que o anfitrião não inicia enquanto alguém estiver sem ficha ou sem prontidão.
- [ ] Iniciar e conferir a janela de narrativa do Mestre Virtual.
- [ ] Testar votação coletiva e votação direcionada pública.
- [ ] Testar informação secreta direcionada e confirmar que os demais não a recebem.
- [ ] Testar rolagem D6 e D20 direcionada, com dificuldade visível.

## Combate e Clérigo
- [ ] Usar habilidade ativa e conferir recarga após cinco turnos próprios.
- [ ] Clérigo cura a si mesmo.
- [ ] Clérigo cura aliado consciente.
- [ ] Clérigo ressuscita aliado caído com a habilidade correspondente.
- [ ] Confirmar que a cura comum não ressuscita personagem caído.

## Conta
- [ ] Em uma conta de teste, confirmar que a função `delete-account` conclui a exclusão.
- [ ] Não testar exclusão na conta que possui campanhas e personagens importantes.

## Validação
- [ ] Testar dois navegadores/dispositivos na mesma campanha.
- [ ] Conferir narrativa, votação, combate, missões, inventário, lojas, backups e retomada.
