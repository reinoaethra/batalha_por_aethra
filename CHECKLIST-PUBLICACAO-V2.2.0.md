# Checklist de publicação — v2.2.0

## Backup e preparação
- [ ] Repositório GitHub Pages copiado.
- [ ] Backup/exportação da campanha realizado.
- [ ] Projeto Supabase correto: Batalha por Aethra (não Reino de Aethra).
- [ ] Banco confirmado na v2.1.1.
- [ ] Seed privado dos NPCs v1.4.0 presente.
- [ ] `config.js` preservado.

## Supabase
- [ ] Executado `supabase/migration-v2.2.0.sql` uma única vez.
- [ ] SQL Editor confirmou execução sem erros.
- [ ] Não foram repetidas migrações anteriores.

## GitHub Pages
- [ ] Conteúdo do ZIP v2.2.0 copiado para a raiz.
- [ ] Pastas `assets/`, `supabase/`, `docs/` e `tests/` mescladas sem apagar recursos.
- [ ] `config.js` antigo preservado.
- [ ] Publicação concluída e navegador recarregado sem cache.

## Teste de sala de espera
- [ ] Criar campanha usando Nome da Companhia.
- [ ] Entrar pelo código com duas ou mais contas.
- [ ] Todos conseguem criar ou selecionar ficha.
- [ ] Edição/exclusão de ficha funciona antes de iniciar.
- [ ] Fichas ficam bloqueadas depois do início.
- [ ] Anfitrião não inicia antes de todos estarem prontos.

## Teste do Mestre Virtual
- [ ] Iniciar campanha abre a área dedicada sem iniciar narrativa.
- [ ] Iniciar Aventura abre a primeira narrativa.
- [ ] Segmentos médios e botão Continuar são exibidos.
- [ ] Contador de confirmações sincroniza.
- [ ] Votos mostram contagem por opção.
- [ ] Empate narrativo inicia rolagens D20 sequenciais.
- [ ] Maior resultado define a opção original do jogador vencedor.
- [ ] Empate no maior resultado solicita nova rolagem apenas dos empatados.
- [ ] Solicitação pública direcionada permite resposta apenas ao alvo.
- [ ] Solicitação secreta não é exposta aos demais jogadores.
- [ ] Atributo, perícia, dado, CD e mínimo aparecem na instrução.

## Combate e mapa
- [ ] Tabuleiro compartilhado abre para os integrantes.
- [ ] Ações do turno aparecem para o jogador correto.
- [ ] Pedido de ajuda chega à Central do Mestre.
- [ ] Resposta é exibida somente ao autor do pedido.
- [ ] Proposta no mapa solicita aprovação da companhia.
- [ ] Após aprovada, votação de ação é aberta.

## Configurações e fechamento
- [ ] Conexão pode ser testada e reconectada.
- [ ] Tema de dados é individual.
- [ ] Edge Function `delete-account` publicada e testada com conta descartável.
- [ ] Salvamento, importação e restauração v2.0 continuam disponíveis.
- [ ] Testes feitos em computador e celular.
