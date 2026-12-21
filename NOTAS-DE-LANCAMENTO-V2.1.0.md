# Notas de lançamento — Batalha por Aethra v2.1.0

## Objetivo

Reduzir a dificuldade de entrada para novos jogadores e completar os fluxos de ficha, sala de espera, Mestre Virtual, imagens de classe e configurações.

## O que mudou

- Interface mostra oito classes com nomes simplificados, preservando as chaves internas já usadas nos personagens existentes.
- Clérigo recebe cura própria básica e possui habilidades para cura de aliados e ressurreição de aliados caídos. O banco valida o tipo de alvo.
- O anfitrião pode criar uma campanha sem ficha e concluir sua ficha na sala de espera.
- Imagens de perfil e miniaturas podem ser enviadas separadamente para cada classe, com Storage e RLS.
- Incluídos dois PDFs de prompts de IA: perfis de classe e imagens de corpo inteiro para referência de miniaturas 3D.
- Votações e solicitações direcionadas são integradas às janelas modais; ações de votação dentro do popup são encaminhadas para o mesmo controlador do jogo.
- Recarga de habilidades ativas controlada por cinco turnos próprios.
- Configurações incluem teste de conectividade/reconexão que preserva a sessão no mesmo projeto, tema local dos dados e botão de exclusão de conta.
- A interface de combate diferencia a cura própria, a cura de aliados conscientes e a Ressurreição de aliados caídos, evitando oferecer alvos incompatíveis.
- Incluída a Edge Function segura `delete-account`; sua publicação pelo painel Supabase é necessária para ativar a exclusão.

## Compatibilidade

As chaves internas (`guardiao`, `paladino`, `arcanista`, `explorador`, `duelista`, `oraculo`, `artifice`, `druida`) são mantidas para não invalidar fichas e dados já armazenados. Os nomes apresentados na interface passam a ser Guerreiro, Paladino, Arcano, Patrulheiro, Assassino, Clérigo, Invocador e Druida.

## Instalação

- Executar `supabase/migration-v2.1.0.sql` uma vez em um banco já atualizado até v2.0.0.
- Publicar a função `delete-account` em Supabase → Edge Functions usando `supabase/functions/delete-account/index.ts`.
- Atualizar GitHub Pages com o conteúdo do ZIP e preservar `config.js`.

## Limites

A narrativa é estruturada por cenas e regras do Mestre Virtual; não há geração autônoma livre por IA. O PDF de miniaturas fornece referências de imagem para conversão image-to-3D, mas não cria automaticamente STL/OBJ/GLB. A validação real no Supabase deve ser realizada após a instalação.
